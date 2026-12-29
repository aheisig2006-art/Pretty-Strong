import { describe, expect, it } from 'vitest'
import { findExercise, parseProgram, parseSystem } from '../src/training/importer'
import { schedule } from '../src/training/generate'
import { LIBRARY } from '../src/training/library'

const one = (line: string) => parseProgram(line).plan.days[0].exercises[0]

describe('reading a program someone typed or pasted', () => {
  it('understands the usual ways of writing an exercise', () => {
    expect(one('Squat 4x6-8 @ RPE 8')).toMatchObject({ exId: 'back_squat', sets: 4, repLo: 6, repHi: 8, rir: 2, weight: null })
    expect(one('- Bench press: 3 sets of 10 at 95 lb, 1 RIR')).toMatchObject({ exId: 'bench_press', sets: 3, repLo: 10, repHi: 10, rir: 1, weight: 95 })
    expect(one('1. DB RDL 3 x 8–12 @ 45')).toMatchObject({ exId: 'db_rdl', repLo: 8, repHi: 12, weight: 45 })
    expect(one('Plank 3x30s')).toMatchObject({ exId: 'plank', sets: 3, seconds: 30 })
    expect(one('Leg Curl\t3\t12\t60')).toMatchObject({ exId: 'leg_curl', sets: 3, repHi: 12, weight: 60 })
    expect(one('Deadlifts 5x5 @8')).toMatchObject({ exId: 'deadlift', rir: 2, weight: null })
    expect(one('Lateral raises 3x15 10 lbs')).toMatchObject({ exId: 'db_lateral', weight: 10 })
    expect(one('Pull-ups 3x5')).toMatchObject({ exId: 'pullup', bodyweight: true, weight: null })
  })
  it('knows every exercise in the app by its own name, and does not guess at near misses', () => {
    for (const e of LIBRARY) expect([e.name, findExercise(e.name)?.id]).toEqual([e.name, e.id])
    for (const n of ['Decline bench press', 'Banded good morning', 'Snatch-grip deadlift', 'Zercher squat']) expect(findExercise(n)).toBeUndefined()
    expect(one('Zercher split squat 3x8 each side')).toMatchObject({ name: 'Zercher Split Squat', muscles: ['quads'], perSide: true, exId: 'custom_zercher_split_squat' })
    expect(['Incline bench', 'RDL', 'Skull crushers', 'Hip thrust', 'Squat'].map(n => findExercise(n)?.id)).toEqual(['incline_bench', 'bb_rdl', 'skullcrusher', 'hip_thrust', 'back_squat'])
  })
  it('sorts lines into days, keeps named weekdays, and says what it was unsure of', () => {
    const { plan } = parseProgram('My Summer Plan\n\nThursday - Upper\nBench 3x8\nFace pulls\n\nMon: Legs\nLeg press 3x10\nRemember to breathe out on the way up.\n\nDay 3\nPlank 3x20 sec')
    expect(plan.days.map(d => [d.title, d.weekday])).toEqual([['Legs', 1], ['Day 3', 3], ['Upper', 4]])
    expect(plan.summary[0]).toContain('Face Pull'); expect(plan.summary[1]).toContain('My Summer Plan'); expect(plan.summary[1]).toContain('breathe')
    expect(schedule(plan, '2026-01-05')).toHaveLength(12)
  })
  it('explains itself when there is nothing to use', () => {
    expect(() => parseProgram('hello there')).toThrow(/No exercises/)
    expect(() => parseProgram(Array.from({ length: 8 }, (_, i) => `Day ${i + 1}\nSquat 3x5`).join('\n'))).toThrow(/more than one week/)
  })
})

describe('a backup from The System', () => {
  const at = 1
  const backup = (profile: object, weeks: object = {}) => JSON.stringify({ app: 'the-system', data: { v: 2, profile, days: {}, weeks } })
  it('brings over this week, with edits and the last weights', () => {
    const ex = (id: string, lib: string, name: string, t: string, more = {}) => ({ id, lib, name, sets: 3, reps: '6-10', rpe: '8', m: 'chest', t, prog: true, ...more })
    const plan = { v: { DAY_ORDER: ['Mon', 'Thu'], DAYS: { Mon: { title: 'Upper A', ex: [ex('a', 'bb_bench', 'Bench press', 'c'), ex('b', 'cable_fly', 'Cable fly', 'i'), ex('c', 'bb_ohp', 'Overhead press', 'c')] }, Thu: { title: 'Skills', ex: [ex('d', 'bw_l_sit', 'SKILL: L-sit (tuck → full)', 's', { reps: '10–20 s', m: 'core', bw: true })] } } }, at }
    const r = parseSystem(backup({ plan, week: { v: 4, at }, edits: { b: { swap: 'db_incline', at }, c: { removed: true, at } } }, {
      2: { sets: { 'a|0': { wt: 200, reps: 5, at } } }, 3: { sets: { 'a|0': { wt: 95, reps: 8, at }, 'a|1': { wt: 100, reps: 6, at }, 'a|2': { wt: 500, reps: 1, del: true, at }, 'b|0': { wt: 30, reps: 12, at } } },
    }))
    const [mon, thu] = r.plan.days
    expect([mon.title, mon.weekday, thu.weekday]).toEqual(['Upper A', 1, 4])
    expect(mon.exercises.map(e => [e.exId, e.sets, e.rir, e.weight])).toEqual([['bench_press', 4, 1, 100], ['db_incline', 4, 1, null]])
    expect(thu.exercises[0]).toMatchObject({ name: 'L-Sit', seconds: 20, bodyweight: true, rir: 3 })
    expect(schedule(r.plan, '2026-01-05')[0].prescription.map(p => p.rir)).toEqual([1, 1])
  })
  it('uses the built-in program when no other was made', () => {
    const { plan } = parseSystem(backup({ week: { v: 2, at } }, { 2: { sets: { 'dl|0': { wt: 225, reps: 4, at } } } }))
    expect(plan.days.map(d => d.exercises.length)).toEqual([4, 9, 6, 8, 4])
    expect(plan.days[0].exercises[0]).toMatchObject({ exId: 'deadlift', sets: 4, repLo: 3, repHi: 5, rir: 2, weight: 225 })
    expect(plan.days[4].exercises[3]).toMatchObject({ seconds: 1200 })
  })
  it('refuses anything else', () => {
    expect(() => parseSystem('{"a":1}')).toThrow(/not a backup/); expect(() => parseSystem('{nope')).toThrow(/could not be read/)
    expect(() => parseSystem(backup({ plan: { v: { DAY_ORDER: ['Mon'], DAYS: { Mon: { ex: 'x' } } }, at } }))).toThrow(/no program/)
  })
})
