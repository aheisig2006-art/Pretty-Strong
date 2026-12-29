import type { AthleteInfo, Muscle, Prescribed, SetLog, Workout } from './types'
import { BY_ID } from './library'

/** Estimated one-rep max (Epley), carried over from The System. */
export const e1rm = (weight: number, reps: number) => (reps <= 1 ? weight : weight * (1 + reps / 30))

export const round5 = (n: number) => Math.round(n / 5) * 5

/** Weight that should allow `reps` with `rir` left, given an estimated max. */
export function weightFor(max: number, reps: number, rir: number) {
  return Math.max(5, Math.floor(max / (1 + (reps + rir) / 30) / 5) * 5)
}

/** Estimates get unreliable above about 12 reps, so those sets do not count. */
export const setMax = (s: Pick<SetLog, 'weight' | 'reps' | 'status'>) =>
  s.status !== 'skipped' && s.weight && s.reps && s.reps <= 12 ? e1rm(s.weight, s.reps) : 0

export const counts = (s: SetLog) => s.kind === 'work' && s.status !== 'skipped'

/** Working sets from the most recent earlier workout that had this exercise. */
export function previousSets(logs: SetLog[], exId: string, beforeWorkout?: string): SetLog[] {
  const mine = logs.filter(l => l.exId === exId && counts(l) && l.workoutId !== beforeWorkout)
  if (!mine.length) return []
  const last = mine.reduce((a, b) => (a.at > b.at ? a : b)).workoutId
  return mine.filter(l => l.workoutId === last).sort((a, b) => a.setNo - b.setNo)
}

/**
 * True when the coach has set a different weight since she last did this exercise,
 * or it is the first time in a new program. Then the coach's weight fills in, not last time's.
 */
export function newWeight(p: Prescribed, past: { prescription: Prescribed[]; logs: Record<string, SetLog> }[]): boolean {
  if (p.bodyweight || !p.weight) return false
  let last: { at: string; weight: number | null } | undefined
  for (const w of past) for (const l of Object.values(w.logs)) {
    if (l.key !== p.key || l.exId !== p.exId || !counts(l) || (last && last.at >= l.at)) continue
    last = { at: l.at, weight: w.prescription.find(x => x.key === p.key)?.weight ?? null }
  }
  return !last || last.weight !== p.weight
}

export interface Target { weight: number | null; reps: number | null; seconds: number | null; why: string }

const lowerBody = (p: Prescribed) => ['squat', 'hinge', 'glute'].includes(BY_ID[p.exId]?.pattern ?? '')

/**
 * What to fill in for today. Repeats last time unless the coach has allowed
 * small increases and every set reached the top of the range with the planned
 * effort to spare.
 */
export function nextTarget(p: Prescribed, prev: SetLog[], autoProgress: boolean, coachSet = false): Target[] {
  const blank: Target = { weight: p.bodyweight ? null : p.weight, reps: p.seconds ? null : p.repLo, seconds: p.seconds ?? null, why: '' }
  const fill = (f: (i: number) => Target) => Array.from({ length: p.sets }, (_, i) => f(i))
  if (!prev.length) return fill(() => ({ ...blank, why: p.weight || p.bodyweight ? '' : 'Start light. Pick a weight you could clearly lift a few more times.' }))
  if (coachSet) return fill(() => ({ ...blank, why: 'New weight in your plan' }))
  const at = (i: number) => prev[Math.min(i, prev.length - 1)]
  const same = (i: number): Target => ({ weight: p.bodyweight ? null : (at(i).weight ?? p.weight), reps: p.seconds ? null : (at(i).reps ?? p.repLo), seconds: p.seconds ? (at(i).seconds ?? p.seconds) : null, why: 'Same as last time' })
  if (!autoProgress || p.seconds) return fill(same)

  const finished = prev.length >= Math.min(p.sets, 2) && prev.every(s => s.status === 'done')
  const spare = prev.every(s => s.rir === null || s.rir >= p.rir)
  const top = prev.every(s => (s.reps ?? 0) >= p.repHi)
  const struggled = prev.every(s => (s.reps ?? 0) < p.repLo) && prev.length > 1
  if (finished && spare && top && !p.bodyweight) {
    const heaviest = Math.max(...prev.map(s => s.weight ?? 0))
    // About 2.5%, in 5 lb steps, never more than 10 lb.
    const step = lowerBody(p) && heaviest >= 200 ? Math.min(10, Math.max(5, round5(heaviest * 0.025))) : 5
    if (heaviest > 0) return fill(i => ({ weight: (at(i).weight ?? heaviest) + step, reps: p.repLo, seconds: null, why: `Up ${step} lb. You reached ${p.repHi} reps on every set last time.` }))
  }
  if (finished && spare && !top && !struggled) {
    return fill(i => {
      const t = same(i)
      const reps = Math.min(p.repHi, (t.reps ?? p.repLo) + 1)
      return { ...t, reps, why: reps > (t.reps ?? 0) ? 'Try one more rep than last time' : t.why }
    })
  }
  if (struggled && !p.bodyweight) {
    return fill(i => ({ weight: at(i).weight ? Math.max(5, round5((at(i).weight ?? 0) * 0.93)) : null, reps: p.repLo, seconds: null, why: 'A little lighter, so you can finish every rep' }))
  }
  return fill(same)
}

export type Pr = { exId: string; name: string; kind: 'weight' | 'reps' | 'max' | 'time'; text: string; at: string }

/** Goes through every set in order and notes each time a previous best was beaten. A first-ever result is a starting point, not a record. */
export function findRecords(logs: SetLog[]): Pr[] {
  const best: Record<string, { weight: number; max: number; reps: number; secs: number; session: string; prs: Record<string, Pr> }> = {}
  const out: Pr[] = []
  const sorted = logs.filter(counts).sort((a, b) => a.at.localeCompare(b.at) || a.setNo - b.setNo)
  const sessions: Record<string, SetLog[]> = {}
  for (const l of sorted) (sessions[l.exId + '|' + l.workoutId] ??= []).push(l)
  // One session at a time, so a session yields at most one record of each kind.
  for (const sets of Object.values(sessions).sort((a, b) => a[0].at.localeCompare(b[0].at))) {
    const { exId, name } = sets[0]
    const top = (f: (s: SetLog) => number) => Math.max(0, ...sets.map(f))
    const now = { weight: top(s => s.weight ?? 0), max: top(setMax), reps: top(s => (s.weight ? 0 : (s.reps ?? 0))), secs: top(s => s.seconds ?? 0) }
    const b = best[exId]
    const at = sets[sets.length - 1].at
    if (b) {
      const push = (kind: Pr['kind'], text: string) => out.push({ exId, name, kind, text, at })
      if (now.weight > b.weight && b.weight > 0) push('weight', `${now.weight} lb, your heaviest yet`)
      else if (now.max > b.max + 0.5 && b.max > 0) push('max', `Estimated max up to ${Math.round(now.max)} lb`)
      if (now.reps > b.reps && b.reps > 0) push('reps', `${now.reps} reps, your most yet`)
      if (now.secs > b.secs && b.secs > 0) push('time', `${now.secs} seconds, your longest yet`)
      b.weight = Math.max(b.weight, now.weight); b.max = Math.max(b.max, now.max); b.reps = Math.max(b.reps, now.reps); b.secs = Math.max(b.secs, now.secs)
    } else best[exId] = { ...now, session: sets[0].workoutId, prs: {} }
  }
  return out
}

export interface WeekStat { start: string; sets: number; pounds: number; workouts: number }

export function weekStart(isoDay: string) {
  const d = new Date(isoDay + 'T12:00:00')
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return localDay(d)
}
export function localDay(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
export function addDays(day: string, n: number) {
  const d = new Date(day + 'T12:00:00')
  d.setDate(d.getDate() + n)
  return localDay(d)
}

export function weeklyStats(logs: SetLog[], workouts: Workout[], today: string, weeks = 8): WeekStat[] {
  const first = addDays(weekStart(today), -7 * (weeks - 1))
  const out: WeekStat[] = Array.from({ length: weeks }, (_, i) => ({ start: addDays(first, i * 7), sets: 0, pounds: 0, workouts: 0 }))
  const find = (iso: string) => out.find(w => w.start === weekStart(localDay(new Date(iso))))
  for (const l of logs.filter(counts)) {
    const w = find(l.at)
    if (w) { w.sets++; w.pounds += (l.weight ?? 0) * (l.reps ?? 0) }
  }
  for (const x of workouts) if (x.status === 'done' && x.finishedAt) { const w = find(x.finishedAt); if (w) w.workouts++ }
  return out
}

/** Hard sets per muscle. Helper muscles count as half a set. `muscles` is for exercises people typed in themselves. */
export function setsPerMuscle(items: { exId: string; sets: number; muscles?: Muscle[] }[]) {
  const out: Record<string, number> = {}
  for (const it of items) (BY_ID[it.exId]?.muscles ?? it.muscles ?? []).forEach((m, i) => { out[m] = (out[m] ?? 0) + it.sets * (i ? 0.5 : 1) })
  return out
}

// ---- weekly volume
export const VOLUME: Muscle[] = ['chest', 'back', 'quads', 'hamstrings', 'glutes', 'shoulders', 'triceps', 'biceps', 'calves', 'core']

/** Planned and finished hard sets for one week, Monday to Sunday. */
export function weekVolume(workouts: (Workout & { logs: Record<string, SetLog> })[], start: string) {
  const end = addDays(start, 6), inside = (d: string) => d >= start && d <= end
  const own = new Map(workouts.flatMap(w => w.prescription.map(p => [p.exId, p.muscles] as const)))
  const planned = setsPerMuscle(workouts.filter(w => inside(w.date)).flatMap(w => w.prescription.map(p => ({ exId: p.exId, sets: p.sets, muscles: p.muscles }))))
  const done = setsPerMuscle(workouts.flatMap(w => Object.values(w.logs)).filter(l => counts(l) && inside(localDay(new Date(l.at)))).map(l => ({ exId: l.exId, sets: 1, muscles: own.get(l.exId) })))
  return VOLUME.map(muscle => ({ muscle, planned: planned[muscle] ?? 0, done: done[muscle] ?? 0 }))
}

// ---- squat, bench and deadlift
/** What a set says about today's max, counting the reps left in the tank. Guesses above 4 left, or past 12 reps in all, are too loose to use. */
export function liftMax(s: Pick<SetLog, 'weight' | 'reps' | 'rir' | 'status'>) {
  const all = (s.reps ?? 0) + (s.rir ?? 0)
  return s.status !== 'skipped' && s.weight && s.reps && (s.rir ?? 0) <= 4 && all <= 12 ? e1rm(s.weight, all) : 0
}
export const BIG_THREE = [['squat', 'back_squat', 'Squat'], ['bench', 'bench_press', 'Bench Press'], ['deadlift', 'deadlift', 'Deadlift']] as const
export interface BigLift { key: string; name: string; max: number | null; pr: string | null; workouts: number }

/**
 * Starts from the PR they entered, then each workout moves the estimate a third
 * of the way toward its best set. It never drops below that PR or below a weight
 * they really lifted: planned training is lighter than a max on purpose, and
 * guesses about reps left tend to run low.
 */
export function bigThree(benchmarks: AthleteInfo['benchmarks'], logs: SetLog[]): BigLift[] {
  return BIG_THREE.map(([key, exId, name]) => {
    const b = benchmarks?.[key], pr = b?.weight ? e1rm(b.weight, b.reps || 1) : null
    const days = new Map<string, SetLog[]>()
    for (const l of logs) if (l.exId === exId && counts(l) && liftMax(l)) days.set(l.workoutId, [...(days.get(l.workoutId) ?? []), l])
    let max = pr
    for (const sets of [...days.values()].sort((x, y) => x[0].at.localeCompare(y[0].at))) {
      const now = Math.max(...sets.map(liftMax))
      max = Math.max(max === null ? now : max + (now - max) / 3, pr ?? 0, ...sets.map(s => s.weight ?? 0))
    }
    return { key, name, max: max === null ? null : round5(max), pr: b?.weight ? `${b.weight} lb${b.reps > 1 ? ` × ${b.reps}` : ''}` : null, workouts: days.size }
  })
}
