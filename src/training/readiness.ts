import type { Change, Prescribed, SetLog, Workout } from './types'
import { round5 } from './strength'

export interface Answers {
  sleep?: 'under5' | '5to7' | 'over7'
  energy?: 'low' | 'ok' | 'good'
  soreness?: 'none' | 'some' | 'a_lot'
  stress?: 'low' | 'some' | 'high'
  eaten?: 'yes' | 'little' | 'no'
  /** PMS or period symptoms are getting in the way today. */
  pms?: boolean
  /** They asked for a low recovery day themselves. */
  lowDay?: boolean
  symptoms: Symptom[]
}
export type Symptom = 'chest_pain' | 'fainted' | 'breath' | 'dizzy' | 'racing_heart' | 'sick' | 'new_pain'

export const SYMPTOMS: Record<Symptom, string> = {
  dizzy: 'Dizzy or lightheaded', racing_heart: 'Racing or pounding heart', chest_pain: 'Chest pain or pressure', fainted: 'Fainted or nearly fainted',
  breath: 'Unusually short of breath', sick: 'Fever or feeling sick', new_pain: 'New or sharp pain',
}
const URGENT: Symptom[] = ['chest_pain', 'fainted', 'breath']

export type Advice =
  | { level: 'urgent' | 'stop'; title: string; text: string }
  | { level: 'lighter'; title: string; text: string; change: Change }
  | { level: 'go' }

/** How many everyday signals were poor. */
export function poorSignals(a: Answers) {
  return [a.sleep === 'under5', a.energy === 'low', a.soreness === 'a_lot', a.stress === 'high', a.eaten === 'no'].filter(Boolean).length
}

/**
 * One rough night changes nothing. It takes two poor signals today, or one
 * today on top of a poor check-in within the last two and falling results.
 */
export function advise(a: Answers, recent: Answers[] = [], slipping = false): Advice {
  if (a.symptoms.some(s => URGENT.includes(s)))
    return { level: 'urgent', title: 'Do not train today', text: 'Chest pain, fainting and trouble breathing need medical attention. If it is happening now, or it is severe, call 911. Otherwise talk to a doctor before you train again.' }
  if (a.symptoms.length)
    return { level: 'stop', title: 'Rest today', text: 'Please do not train while you have this symptom. Move the workout to another day. If the symptom is new, gets worse or keeps coming back, talk to a doctor.' }
  const poor = poorSignals(a)
  const food = a.eaten === 'no' ? ' Eat something before you lift if you can.' : ''
  const small: Change = { sets: -1, loadPct: 0, rir: 1, rest: 0 }, big: Change = { sets: -1, loadPct: -10, rir: 1, rest: 30 }
  if (a.lowDay) return { level: 'lighter', title: 'Low Recovery Day', text: 'You still train today, just with less of it.' + food, change: big }
  if (a.pms) return { level: 'lighter', title: 'A Lighter Day for Today', text: 'You said your cycle is getting in the way today, so here is an easier version. If you feel better once you warm up, keep the plan.' + food, change: poor ? big : small }
  const pattern = recent.slice(0, 2).some(r => poorSignals(r) >= 2) && slipping
  if (poor >= 3) return { level: 'lighter', title: 'Make It a Low Recovery Day?', text: 'Several things are working against you today. One less set, a little less weight and longer rests will still keep you moving forward.' + food, change: big }
  if (poor === 2 || (poor === 1 && pattern)) return { level: 'lighter', title: 'You Could Ease Off a Little', text: 'You are not quite fresh today. Doing one less set of each exercise and stopping a rep earlier is a sensible choice.' + food, change: small }
  return { level: 'go' }
}

/** True when the last finished workout fell well short of what was planned. */
export function isSlipping(workouts: Workout[], logs: SetLog[]) {
  const done = workouts.filter(w => w.status === 'done').sort((a, b) => (b.finishedAt ?? '').localeCompare(a.finishedAt ?? '')).slice(0, 2)
  if (done.length < 2) return false
  return done.every(w => {
    const sets = logs.filter(l => l.workoutId === w.id && l.kind === 'work')
    const missed = sets.filter(s => {
      const p = w.prescription.find(x => x.key === s.key)
      return s.status !== 'done' || (p && !p.seconds && (s.reps ?? 0) < p.repLo)
    }).length
    return sets.length > 0 && missed / sets.length >= 0.25
  })
}

export function applyChange(p: Prescribed, c: Change | null): Prescribed {
  if (!c) return p
  return { ...p, sets: Math.max(1, p.sets + c.sets), rir: Math.min(5, p.rir + c.rir), rest: p.rest + c.rest, weight: p.weight ? lighter(p.weight, c) : p.weight }
}
export const lighter = (w: number, c: Change | null) => (c?.loadPct ? Math.max(5, round5(w * (1 + c.loadPct / 100))) : w)

export function describeChange(c: Change) {
  const out: string[] = []
  if (c.sets) out.push(`${Math.abs(c.sets)} fewer ${Math.abs(c.sets) === 1 ? 'set' : 'sets'} of each exercise`)
  if (c.loadPct) out.push(`about ${Math.abs(c.loadPct)}% less weight`)
  if (c.rir) out.push(`stop ${c.rir} ${c.rir === 1 ? 'rep' : 'reps'} earlier`)
  if (c.rest) out.push(`${c.rest} seconds more rest`)
  return out
}
