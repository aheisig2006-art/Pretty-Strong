import { describe, expect, it } from 'vitest'
import type { AthleteInfo, Equip, SetLog } from '../src/training/types'
import { BY_ID, LIBRARY } from '../src/training/library'
import { READY } from '../src/training/ready'
import { estimateMinutes, forWeek, generatePlan, makeExercise, schedule } from '../src/training/generate'
import { bigThree, findRecords, nextTarget, previousSets, setsPerMuscle, weekVolume, weightFor } from '../src/training/strength'
import { cycleDay, cycleLength, nextPeriod, sharedCycle, type Cycle } from '../src/training/cycle'
import { coachSummary } from '../src/training/summary'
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
  it.each(['general', 'strength', 'hypertrophy'] as const)('never needs equipment the athlete lacks, for every setup: %s', style => {
    for (const equipment of [[], ['band'], ['dumbbell'], ['dumbbell', 'bench'], gym] as Equip[][])
      for (const experience of ['none', 'some', 'beginner', 'intermediate', 'advanced'] as const)
        for (const daysPerWeek of [1, 2, 3, 4, 5]) for (const minutes of [20, 30, 45, 60, 90]) {
          const p = plan({ equipment, experience, daysPerWeek, minutes }, { style })
          expect(p.days).toHaveLength(daysPerWeek)
          for (const d of p.days) {
            expect(d.exercises.length).toBeGreaterThanOrEqual(2)
            expect(new Set(d.exercises.map(e => e.exId)).size).toBe(d.exercises.length)
            if (d.exercises.length > 3) expect(estimateMinutes(d.exercises)).toBeLessThanOrEqual(minutes)
            for (const e of d.exercises) expect(BY_ID[e.exId].needs.every(n => equipment.includes(n))).toBe(true)
          }
        }
  })
  it('trains every muscle inside RP Strength\'s weekly ranges in the 4-day hypertrophy program, with no mobility mixed in', () => {
    const p = READY.find(r => r.id === 'hypertrophy4')!.plan(), sets = setsPerMuscle(all(p))
    const range = { chest: [4, 16], quads: [4, 14], hamstrings: [2, 8], glutes: [6, 24], shoulders: [6, 24], triceps: [4, 16], calves: [4, 16], biceps: [8, 20] }
    for (const [m, [lo, hi]] of Object.entries(range)) { expect([m, sets[m] >= lo && sets[m] <= hi]).toEqual([m, true]) }
    for (const e of all(p)) { expect(e.repLo).toBeGreaterThanOrEqual(5); expect(e.repHi).toBeLessThanOrEqual(30); expect(e.muscles[0]).not.toBe('mobility') }
  })
  it('avoids what was asked in a hypertrophy program too', () => {
    for (const avoid of ['knee', 'back', 'shoulder', 'overhead', 'standing'] as const) for (const e of all(plan({ experience: 'intermediate', equipment: gym, daysPerWeek: 4 }, { style: 'hypertrophy', avoid: [avoid] }))) expect(BY_ID[e.exId].stress).not.toContain(avoid)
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

describe('cycle', () => {
  const c: Cycle = { on: true, share: 'phase', periods: [{ start: '2026-01-01', end: '2026-01-05' }, { start: '2026-01-29' }] }
  const at = (d: string, today = d, x = c) => cycleDay(x, d, today)
  it('names each part of a 28-day cycle', () => {
    expect(cycleLength(c)).toBe(28); expect(nextPeriod(c, '2026-02-01')).toBe('2026-02-26')
    expect(['2026-01-29', '2026-02-03', '2026-02-12', '2026-02-15', '2026-02-21', '2026-02-25'].map(d => at(d)?.phase)).toEqual(['period', 'follicular', 'ovulation', 'luteal', 'pms', 'pms'])
    expect(at('2026-02-03')).toMatchObject({ day: 6 })
  })
  it('only calls period days logged, and never days still to come', () => {
    expect(at('2026-01-03')?.logged).toBe(true)
    expect(at('2026-02-26', '2026-02-20')).toMatchObject({ phase: 'period', logged: false })
    expect(at('2026-02-12')?.logged).toBe(false)
  })
  it('says a period is due for a week, then stops guessing', () => {
    expect(at('2026-02-27')?.phase).toBe('due'); expect(at('2026-03-10')).toBeNull()
    expect(at('2026-02-28', '2026-02-27')).toMatchObject({ phase: 'period', day: 1 })
  })
  it('gives nothing when off or before the first date', () => { expect(at('2026-02-01', '2026-02-01', { ...c, on: false })).toBeNull(); expect(at('2025-12-01')).toBeNull() })
  it('shares a phase without any cycle dates, unless she chose dates', () => {
    expect(sharedCycle(c, '2026-02-22')).toEqual({ share: 'phase', phase: 'pms', asOf: '2026-02-22' })
    expect(sharedCycle({ ...c, share: 'none' }, '2026-02-22')).toBeNull()
    expect(sharedCycle({ ...c, share: 'dates' }, '2026-02-22')).toMatchObject({ next: '2026-02-26', starts: ['2026-01-01', '2026-01-29'] })
  })
  it('the phase alone changes nothing; saying it is a rough day does', () => {
    expect(advise({ symptoms: [] }).level).toBe('go')
    expect(advise({ pms: true, symptoms: [] })).toMatchObject({ level: 'lighter', change: { sets: -1, loadPct: 0 } })
    expect(advise({ pms: true, sleep: 'under5', symptoms: [] })).toMatchObject({ change: { loadPct: -10 } })
    expect(advise({ pms: true, lowDay: true, symptoms: ['dizzy'] }).level).toBe('stop')
  })
  it('short sleep and no food make a low recovery day', () => { expect(advise({ sleep: 'under5', eaten: 'no', symptoms: [] }).level).toBe('lighter') })
})

describe('estimated 1RM', () => {
  const sq = (o: Partial<SetLog>) => log({ exId: 'back_squat', ...o })
  it('starts at the PR and moves toward what is lifted, counting reps left', () => {
    expect(bigThree({ squat: { weight: 200, reps: 1 } }, [])[0]).toMatchObject({ max: 200, pr: '200 lb', workouts: 0 })
    expect(bigThree({}, [sq({ weight: 150, reps: 5, rir: 1 })])[0].max).toBe(180)
    expect(bigThree({ squat: { weight: 200, reps: 1 } }, [sq({ weight: 175, reps: 5, rir: 1 })])[0]).toMatchObject({ max: 205 })
    expect(bigThree({ squat: { weight: 200, reps: 1 } }, [sq({ weight: 120, reps: 5, rir: 3 })])[0].max).toBe(200) // light training is not a lost PR
  })
  it('never sits below a weight they really lifted, and ignores sets too far from failure', () => {
    expect(bigThree({ squat: { weight: 200, reps: 1 } }, [sq({ weight: 230, reps: 1, rir: 0 })])[0].max).toBe(230)
    expect(bigThree({}, [sq({ weight: 100, reps: 10, rir: 5 }), sq({ setNo: 2, reps: 15 })])[0].max).toBeNull()
  })
})

describe('weekly volume', () => {
  const w = (id: string, date: string, logs: SetLog[] = []) => ({ id, programId: null, week: 1, dayId: 'd1', date, title: 'A', notes: '', prescription: [{ ...rx, key: 'k', sets: 3 }], status: 'scheduled' as const, suggestion: null, suggestionStatus: null, startedAt: null, finishedAt: null, feedback: { note: 'private words' }, logs: Object.fromEntries(logs.map((l, i) => [i, l])) })
  const list = [w('a', '2026-01-05', [log({ at: '2026-01-05T18:00:00Z' }), log({ setNo: 2, at: '2026-01-05T18:00:00Z' }), log({ setNo: 1, kind: 'warmup', at: '2026-01-05T18:00:00Z' })]), w('b', '2026-01-08'), w('c', '2026-01-12')]
  it('fills in as sets are done, and shows what was missed', () => {
    const v = Object.fromEntries(weekVolume(list, '2026-01-05').map(r => [r.muscle, [r.done, r.planned]]))
    expect(v).toMatchObject({ chest: [2, 6], triceps: [1, 3], back: [0, 0] })
  })
  it('the summary for an AI holds results but no private words', () => {
    const t = coachSummary({ info: { age: 30, benchmarks: { bench: { weight: 100, reps: 1 } } }, programs: [] }, list, '2026-01-09')
    expect(t).toContain('Chest 2/6'); expect(t).toContain('100 lb x 8 @3 RIR'); expect(t).not.toContain('private')
  })
})

describe('plans people make for themselves', () => {
  it('never go below 2 RIR and speak to the reader', () => {
    for (const experience of ['none', 'some', 'beginner', 'intermediate', 'advanced'] as const) {
      const p = plan({ experience, equipment: ['barbell', 'dumbbell', 'machine', 'cable'], daysPerWeek: 3, goals: ['strength'] }, { self: true, health: { items: [{ key: 'pots', kind: 'diagnosed' }, { key: 'joint', kind: 'symptom' }], notes: '' } })
      expect(Math.min(...p.weeks.map(w => w.rir))).toBeGreaterThanOrEqual(2)
      expect(p.summary.join(' ')).not.toMatch(/\b(they|their)\b/i)
    }
  })
})
