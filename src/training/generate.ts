import type { AthleteInfo, Avoid, Equip, Exercise, Experience, Goal, Health, Pattern, Plan, Prescribed, ProgramDay, ProgramWeek, Style } from './types'
import { HYPERTROPHY, HYPERTROPHY_DAYS, type Slot } from './hypertrophy'
import { BY_ID, LIBRARY, usable } from './library'
import { addDays, weightFor } from './strength'

/*
 * Where the numbers come from (see docs/training-sources.md for links):
 * - Effort falls from more reps in reserve to fewer across a block, then a
 *   recovery week when fatigue has built up (RP Strength). Barbell Medicine keeps
 *   most strength work at RPE 6 to 8, which is 4 to 2 reps in reserve.
 *   This app never programs 0.
 * - Beginners get a small, repeatable amount of work and progress often.
 * - Strength work for healthy older adults is essentially the same, so age alone
 *   does not make a plan lighter. From 65 the plan adds balance work.
 * - With POTS or dizziness, start seated or reclined and be careful overhead
 *   (Dysautonomia International). The extra rest is this app's own cautious default.
 */

export interface GenOptions {
  info: AthleteInfo
  health?: Health | null
  avoid?: Avoid[]
  weeks?: number
  /** Made by the person themselves, with no coach to look it over. */
  self?: boolean
  /** Strength and hypertrophy are built differently. General follows the person's goals. */
  style?: Style
}

const SPLITS: Record<string, { title: string; slots: Pattern[] }> = {
  fullA: { title: 'Full Body A', slots: ['squat', 'hpush', 'hpull', 'hamcurl', 'core', 'side'] },
  fullB: { title: 'Full Body B', slots: ['hinge', 'vpush', 'vpull', 'lunge', 'core', 'bicep', 'tricep'] },
  fullC: { title: 'Full Body C', slots: ['squat', 'hpull', 'hpush', 'glute', 'calf', 'rear'] },
  upperA: { title: 'Upper Body A', slots: ['hpush', 'hpull', 'vpush', 'vpull', 'bicep', 'tricep', 'side'] },
  lowerA: { title: 'Lower Body A', slots: ['squat', 'hinge', 'quadiso', 'hamcurl', 'calf', 'core'] },
  upperB: { title: 'Upper Body B', slots: ['vpull', 'hpush', 'hpull', 'side', 'rear', 'tricep', 'bicep'] },
  lowerB: { title: 'Lower Body B', slots: ['hinge', 'squat', 'glute', 'lunge', 'calf', 'core'] },
}
const BY_DAYS: Record<number, string[]> = {
  1: ['fullA'], 2: ['fullA', 'fullB'], 3: ['fullA', 'fullB', 'fullC'], 4: ['upperA', 'lowerA', 'upperB', 'lowerB'], 5: ['upperA', 'lowerA', 'upperB', 'lowerB', 'fullC'],
}
const DEFAULT_WEEKDAYS: Record<number, number[]> = { 1: [3], 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 4, 5] }
const FALLBACK: Partial<Record<Pattern, Pattern>> = { vpull: 'hpull', vpush: 'hpush', hamcurl: 'glute', chestiso: 'hpush', side: 'rear', rear: 'hpull', quadiso: 'lunge', bicep: 'hpull', tricep: 'hpush' }

const LEVEL: Record<Experience, number> = { none: 1, some: 1, beginner: 2, intermediate: 3, advanced: 3 }
export const isNew = (e: Experience) => e === 'none' || e === 'some'

/** Health answers that change how a plan is built. Only used if the athlete shares them. */
export function healthEffects(health?: Health | null) {
  const has = (k: string) => !!health?.items.some(i => i.key === k)
  const upright = has('pots') || has('dizziness')
  return { seated: upright, moreRest: upright || has('heart_rate') || has('anemia'), joints: has('joint_pain') || has('injury') || has('restriction') }
}

function pick(pattern: Pattern, used: Set<string>, today: Set<string>, equip: Equip[], exp: Experience, avoid: Avoid[], goals: Goal[]): Exercise | null {
  const ok = LIBRARY.filter(e => !e.extra && e.pattern === pattern && usable(e, equip) && e.level <= LEVEL[exp] && !today.has(e.id) && !e.stress.some(s => avoid.includes(s)))
  if (!ok.length) return null
  const score = (e: Exercise) => {
    let s = 0
    if (used.has(e.id)) s -= isNew(exp) ? 2 : 6 // newer lifters practise the same few exercises
    if (e.bodyweight && e.needs.length === 0 && equip.length > 0 && !goals.includes('bodyweight')) s -= 8
    if (e.bodyweight && goals.includes('bodyweight')) s += 6
    if (goals.includes('strength') && e.needs.includes('barbell') && e.compound) s += 8
    if (isNew(exp) && e.needs.includes('machine')) s += 3
    if (!isNew(exp)) s += e.level * 2
    if (e.stress.includes('overhead') && pattern !== 'vpush' && pattern !== 'vpull') s -= 1
    return s
  }
  return ok.sort((a, b) => score(b) - score(a))[0]
}

function repsFor(e: Exercise, goals: Goal[], exp: Experience, main: boolean): [number, number] {
  if (e.pattern === 'balance') return [10, 20]
  if (e.bodyweight) return [6, 15]
  if (!e.compound) return [10, 15]
  const strength = goals.includes('strength') || goals.includes('athletic')
  if (main && strength && !isNew(exp)) return [4, 6]
  if (main && strength) return [6, 8]
  return [8, 12]
}

export const restFor = (e: Exercise, repHi: number) =>
  e.pattern === 'balance' || e.pattern === 'mobility' ? 30 : e.compound ? (repHi <= 6 ? 180 : repHi <= 8 ? 150 : 120) : 75

export function makeExercise(e: Exercise, o: { sets: number; repLo: number; repHi: number; rir: number; rest: number; weight?: number | null; warmups?: number }): Prescribed {
  return {
    key: Math.random().toString(36).slice(2, 10), exId: e.id, name: e.name, muscles: e.muscles, sets: o.sets, warmups: o.warmups ?? 0, repLo: o.repLo, repHi: o.repHi,
    seconds: e.timed ? 20 : undefined, perSide: e.perSide, bodyweight: e.bodyweight, weight: o.weight ?? null, rir: o.rir, rest: o.rest, how: e.how, notes: '',
  }
}

/** Roughly how long a day takes, in minutes. */
export function estimateMinutes(list: Prescribed[], extraRest = 0) {
  const secs = list.reduce((t, p) => {
    const work = (p.seconds ?? p.repHi * 3.5) * (p.perSide ? 2 : 1)
    return t + p.sets * (work + p.rest + extraRest) + p.warmups * 75 + 60
  }, 0)
  return Math.round(secs / 60)
}

export function blockWeeks(exp: Experience, weeks: number): ProgramWeek[] {
  const n = Math.max(1, Math.min(12, weeks))
  if (isNew(exp) || exp === 'beginner') {
    // Newer lifters progress week to week. A recovery week is the coach's call.
    return Array.from({ length: n }, (_, i) => ({ label: i === 0 ? 'Learn the Exercises' : 'Build', rir: i === 0 ? 4 : i < 3 ? 3 : 2, setChange: 0 }))
  }
  const build = [4, 3, 2, 1]
  return Array.from({ length: n }, (_, i) => {
    const pos = i % 5
    return pos === 4
      ? { label: 'Recovery Week', rir: 5, setChange: -1, recovery: true }
      : { label: pos === 0 ? 'Start of Block' : 'Build', rir: build[pos], setChange: pos >= 2 ? 1 : 0 }
  })
}

/** Below an empty 45 lb bar there is nothing useful to suggest for barbell lifts. */
function startWeight(e: Exercise, max: number, reps: number, rir: number) {
  if (!max) return null
  const w = weightFor(max, reps, rir)
  return e.needs.includes('barbell') && w < 45 ? null : w
}

const BENCH_FOR: Record<string, string> = { back_squat: 'squat', bench_press: 'bench', deadlift: 'deadlift', ohp: 'ohp' }

export function generatePlan({ info, health, avoid = [], weeks, self, style = 'general' }: GenOptions): Plan {
  const exp = info.experience ?? 'none'
  const goals: Goal[] = [...(info.goals ?? []).filter(g => style !== 'hypertrophy' || (g !== 'strength' && g !== 'athletic')), ...(style === 'strength' ? ['strength' as const] : [])]
  const muscle = style === 'hypertrophy'
  const equip = info.equipment ?? []
  const nDays = Math.max(1, Math.min(5, info.daysPerWeek ?? 3))
  const minutes = info.minutes ?? 45
  const h = healthEffects(health)
  const avoidAll = [...new Set<Avoid>([...avoid, ...(h.seated ? (['overhead', 'standing'] as Avoid[]) : [])])]
  const extraRest = h.moreRest ? 60 : 0
  const summary: string[] = []
  const wantBalance = goals.includes('balance') || goals.includes('independence') || (info.age ?? 0) >= 65
  const block = blockWeeks(exp, weeks ?? (isNew(exp) || exp === 'beginner' ? 6 : 5))
    // With nobody watching their form, the hardest weeks stay a little easier.
    .map(w => (self ? { ...w, rir: Math.max(2, w.rir) } : w))
  const baseSets = isNew(exp) ? 2 : 3

  const weekdays = info.weekdays && info.weekdays.length >= nDays ? [...info.weekdays].sort().slice(0, nDays) : DEFAULT_WEEKDAYS[nDays]
  const used = new Set<string>()

  const days: ProgramDay[] = (muscle ? HYPERTROPHY_DAYS : BY_DAYS)[nDays].map((k, di) => {
    const today = new Set<string>()
    const list: Prescribed[] = []
    const add = (pattern: Pattern, main: boolean, slot?: Slot) => {
      const fits = (id: string) => usable(BY_ID[id], equip) && BY_ID[id].level <= LEVEL[exp] && !today.has(id) && !BY_ID[id].stress.some(s => avoidAll.includes(s))
      const first = slot?.ids.find(fits)
      let e = first ? BY_ID[first] : pick(pattern, used, today, equip, exp, avoidAll, goals)
      if (!e && FALLBACK[pattern]) e = pick(FALLBACK[pattern]!, used, today, equip, exp, avoidAll, goals)
      if (!e) return
      today.add(e.id)
      const [repLo, repHi] = slot && !e.bodyweight ? slot.reps : repsFor(e, goals, exp, main)
      const bm = info.benchmarks?.[BENCH_FOR[e.id]]
      const max = bm?.weight ? bm.weight * (bm.reps > 1 ? 1 + bm.reps / 30 : 1) : 0
      const skill = e.pattern === 'balance'
      list.push(makeExercise(e, {
        sets: skill ? 2 : slot ? Math.min(slot.sets, baseSets) : main && !isNew(exp) ? baseSets + (goals.includes('strength') ? 1 : 0) : baseSets, repLo, repHi, rir: block[0].rir, rest: restFor(e, repHi) + (skill ? 0 : extraRest),
        weight: startWeight(e, max, repHi, block[0].rir), warmups: main && !e.bodyweight ? 2 : 0,
      }))
    }
    if (wantBalance && !avoidAll.includes('standing')) add('balance', false)
    const isMain = (i: number) => i === 0 || (i === 1 && !isNew(exp))
    if (muscle) HYPERTROPHY[k].slots.forEach((s, i) => add(s.pattern, isMain(i), s))
    else SPLITS[k].slots.forEach((s, i) => add(s, isMain(i)))
    // Trim from the end until it fits the time available, keeping at least three exercises.
    while (list.length > 3 && estimateMinutes(list) > minutes) list.pop()
    list.forEach(p => used.add(p.exId))
    return { id: `d${di + 1}`, title: (muscle ? HYPERTROPHY : SPLITS)[k].title, weekday: weekdays[di], notes: '', exercises: list }
  })

  summary.push(`${nDays} ${nDays === 1 ? 'day' : 'days'} a week, up to ${minutes} minutes each.`)
  if (muscle) summary.push('Built for muscle, following RP Strength\'s public guides: mostly 8 to 20 reps, most muscles worked at least twice a week, and harder sets as the weeks go on. The exercise choices and extra glute work are ours.')
  if (isNew(exp)) summary.push('Two working sets per exercise to start, using simple exercises, so there is time to learn them well.')
  if (block.some(w => w.recovery)) summary.push('Effort builds for four weeks, then week 5 is lighter so fatigue can drop.')
  else summary.push(self ? 'No lighter week is planned, because newer lifters rarely need one. If you have a rough day, the check-in can make that workout easier.' : 'No lighter week is planned. Newer lifters rarely need one on a schedule; add one if they look worn down.')
  if (wantBalance && !avoidAll.includes('standing')) summary.push('Balance practice is included at the start of each day.')
  if (h.seated) summary.push(self ? 'Because of the dizziness or POTS you told us about, this uses seated and supported exercises, avoids overhead work and adds a minute of rest.' : 'Dizziness or POTS was shared, so the plan uses seated and supported exercises, avoids overhead work and adds a minute of rest. Check that they are cleared by their doctor to exercise.')
  else if (h.moreRest) summary.push(`A minute of extra rest was added because of the health information ${self ? 'you' : 'they'} shared.`)
  if (h.joints) summary.push(self ? (avoid.length ? 'Exercises that load the areas you picked were left out. If anything still hurts, skip it and swap it for something else.' : 'Nothing was left out, because you said nothing bothers you. If an exercise hurts, skip it and swap it for something else.') : 'An injury, joint problem or restriction was shared. Read the details and check each exercise before you assign this.')
  return { days, weeks: block, autoProgress: true, summary }
}

/** Turns a program into dated workouts. */
export function schedule(plan: Plan, start: string) {
  const startDow = new Date(start + 'T12:00:00').getDay()
  return plan.weeks.flatMap((w, wi) =>
    plan.days.map(d => ({
      week: wi + 1, dayId: d.id, date: addDays(start, wi * 7 + ((d.weekday - startDow + 7) % 7)), title: d.title, notes: d.notes,
      prescription: d.exercises.map(p => forWeek(p, w, plan.weeks[0].rir)),
    })))
}

/** The week sets the overall effort; an exercise the coach made easier or harder keeps that difference. */
export function forWeek(p: Prescribed, w: ProgramWeek, firstRir: number): Prescribed {
  return { ...p, sets: Math.max(1, p.sets + w.setChange), rir: Math.max(0, Math.min(5, w.rir + (p.rir - firstRir))) }
}
