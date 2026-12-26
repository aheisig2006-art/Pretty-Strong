import { describe, expect, it } from 'vitest'
import type { AthleteInfo, Equip, SetLog } from '../src/training/types'
import { BY_ID, LIBRARY } from '../src/training/library'
import { estimateMinutes, forWeek, generatePlan, makeExercise, schedule } from '../src/training/generate'
import { findRecords, nextTarget, previousSets, weightFor } from '../src/training/strength'
import { titleCase } from '../src/training/title'
import { advise, applyChange } from '../src/training/readiness'

const gym: Equip[] = ['barbell', 'dumbbell', 'bench', 'machine', 'cable', 'band', 'pullupbar', 'dipbars']
const plan = (info: AthleteInfo, extra = {}) => generatePlan({ info, ...extra })
const all = (p: ReturnType<typeof plan>) => p.days.flatMap(d => d.exercises)

describe('names', () => {
  it('are in title case, keeping small words and typed capitals', () => {
    expect(['barbell back squat', 'Push-up on a counter or wall', 'Full body A', 'Heel-to-toe stand', 'Barbell RDL', 'strength program', "women's day", 'day 1'].map(titleCase))
      .toEqual(['Barbell Back Squat', 'Push-Up on a Counter or Wall', 'Full Body A', 'Heel-to-Toe Stand', 'Barbell RDL', 'Strength Program', "Women's Day", 'Day 1'])
  })
})

describe('program generator', () => {
  it('never needs equipment the athlete lacks, for every setup', () => {
    for (const equipment of [[], ['band'], ['dumbbell'], ['dumbbell', 'bench'], gym] as Equip[][])
      for (const experience of ['none', 'some', 'beginner', 'intermediate', 'advanced'] as const)
        for (const daysPerWeek of [1, 2, 3, 4, 5]) for (const minutes of [20, 30, 45, 60, 90]) {
          const p = plan({ equipment, experience, daysPerWeek, minutes })
          expect(p.days).toHaveLength(daysPerWeek)
          for (const d of p.days) {
            expect(d.exercises.length).toBeGreaterThanOrEqual(2)
            expect(new Set(d.exercises.map(e => e.exId)).size).toBe(d.exercises.length)
            if (d.exercises.length > 3) expect(estimateMinutes(d.exercises)).toBeLessThanOrEqual(minutes)
            for (const e of d.exercises) expect(BY_ID[e.exId].needs.every(n => equipment.includes(n))).toBe(true)
          }
        }
  })
  it('keeps beginners on simple exercises with a small amount of work', () => {
    for (const e of all(plan({ experience: 'none', equipment: gym }))) { expect(BY_ID[e.exId].level).toBe(1); expect(e.sets).toBe(2) }
  })
  it('never programs all-out effort, and gives trained lifters a recovery week', () => {
    const p = plan({ experience: 'intermediate', equipment: gym })
    expect(p.weeks.map(w => w.rir)).toEqual([4, 3, 2, 1, 5]); expect(p.weeks[4].recovery).toBe(true)
  })
  it('adapts to POTS only when it was shared', () => {
    const info: AthleteInfo = { experience: 'some', equipment: gym }
    const p = plan(info, { health: { items: [{ key: 'pots', kind: 'diagnosed' }], notes: '' } }), base = plan(info)
    for (const e of all(p)) expect(BY_ID[e.exId].stress.some(s => s === 'standing' || s === 'overhead')).toBe(false)
    expect(all(p)[0].rest).toBe(all(base)[0].rest + 60)
  })
  it('adds balance work at 65, without lowering sets because of age', () => {
    const young = all(plan({ age: 30, experience: 'some', equipment: gym, minutes: 60 })), older = all(plan({ age: 70, experience: 'some', equipment: gym, minutes: 60 }))
    expect(older.some(e => e.muscles[0] === 'balance')).toBe(true); expect(young.some(e => e.muscles[0] === 'balance')).toBe(false)
    expect(older.find(e => e.muscles[0] === 'quads')!.sets).toBe(young.find(e => e.muscles[0] === 'quads')!.sets)
  })
  it('puts workouts on the right weekdays', () => {
    const s = schedule(plan({ daysPerWeek: 3, weekdays: [1, 3, 5], equipment: gym }), '2026-01-07') // a Wednesday
    expect(s.slice(0, 3).map(w => w.date).sort()).toEqual(['2026-01-07', '2026-01-09', '2026-01-12'])
  })
  it('keeps a coach\'s effort change through the block', () => {
    const p = { ...makeExercise(LIBRARY[0], { sets: 3, repLo: 5, repHi: 8, rir: 5, rest: 120 }) }
    expect(forWeek(p, { label: '', rir: 2, setChange: 1 }, 4)).toMatchObject({ rir: 3, sets: 4 })
  })
})

const log = (o: Partial<SetLog>): SetLog => ({ workoutId: 'w1', key: 'k', kind: 'work', setNo: 1, exId: 'bench_press', name: 'Bench', weight: 100, reps: 8, seconds: null, rir: 3, status: 'done', reason: '', at: '2026-01-01T10:00:00Z', ...o })
const rx = makeExercise(BY_ID.bench_press, { sets: 2, repLo: 8, repHi: 12, rir: 2, rest: 120 })

describe('next targets', () => {
  it('adds 5 lb when every set hit the top with effort to spare', () => {
    expect(nextTarget(rx, [log({ reps: 12 }), log({ setNo: 2, reps: 12 })], true)[0]).toMatchObject({ weight: 105, reps: 8 })
  })
  it('otherwise adds a rep, and repeats when effort ran out', () => {
    expect(nextTarget(rx, [log({ reps: 9 }), log({ setNo: 2, reps: 8 })], true).map(t => t.reps)).toEqual([10, 9])
    expect(nextTarget(rx, [log({ reps: 12, rir: 0 }), log({ setNo: 2, reps: 12, rir: 0 })], true)[0]).toMatchObject({ weight: 100, reps: 12 })
  })
  it('only repeats last time when the coach has not approved increases', () => {
    expect(nextTarget(rx, [log({ reps: 12 }), log({ setNo: 2, reps: 12 })], false)[0]).toMatchObject({ weight: 100, reps: 12 })
  })
  it('eases back after missing the range on every set', () => {
    expect(nextTarget(rx, [log({ reps: 5 }), log({ setNo: 2, reps: 5 })], true)[0].weight).toBe(95)
  })
  it('ignores the current workout and skipped sets', () => {
    const logs = [log({}), log({ workoutId: 'w2', at: '2026-01-03T10:00:00Z', status: 'skipped' }), log({ workoutId: 'w3', at: '2026-01-05T10:00:00Z' })]
    expect(previousSets(logs, 'bench_press', 'w3').map(l => l.workoutId)).toEqual(['w1'])
  })
  it('suggests a starting weight below what the estimate allows', () => { expect(weightFor(150, 8, 4)).toBe(105) })
})

describe('records', () => {
  it('a first result is not a record; beating it is, once per session', () => {
    const r = findRecords([log({}), log({ workoutId: 'w2', at: '2026-01-03T10:00:00Z', weight: 105 }), log({ workoutId: 'w2', setNo: 2, at: '2026-01-03T10:05:00Z', weight: 110 })])
    expect(r).toHaveLength(1); expect(r[0].text).toContain('110 lb')
  })
})

describe('check-in', () => {
  it('one bad signal changes nothing', () => { expect(advise({ sleep: 'under5', symptoms: [] }).level).toBe('go') })
  it('two poor signals offer an easier day', () => { expect(advise({ sleep: 'under5', energy: 'low', symptoms: [] }).level).toBe('lighter') })
  it('symptoms always stop training', () => {
    expect(advise({ energy: 'good', symptoms: ['dizzy'] }).level).toBe('stop')
    expect(advise({ energy: 'good', symptoms: ['chest_pain'] }).level).toBe('urgent')
  })
  it('never drops below one set', () => { expect(applyChange({ ...rx, sets: 1 }, { sets: -1, loadPct: -10, rir: 1, rest: 30 })).toMatchObject({ sets: 1, rir: 3, rest: 150 }) })
})
