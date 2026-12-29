import { describe, expect, it } from 'vitest'
import { createApi } from '../src/api/client'
import { MemoryDb } from '../src/demo/memory'
import { weightRows, withWeights } from '../src/coach/CopyProgram'
import { newWeight, nextTarget } from '../src/training/strength'
import type { SetLog } from '../src/training/types'
import { parseProgram } from '../src/training/importer'

const plan = parseProgram('Mon: A\nLeg Press 3x10 at 90 lb\nPlank 3x30s\nBench Press 3x8 at 65 lb\n\nThu: B\nLeg Press 3x10 at 90 lb\nBench Press 3x5 at 75 lb').plan

describe('copying a program with new weights', () => {
  it('lists each weighted exercise once, unless it is planned differently', () => {
    expect(weightRows(plan).map(r => [r.p.name, r.p.weight, r.days])).toEqual([['Leg Press', 90, [1, 4]], ['Barbell Bench Press', 65, [1]], ['Barbell Bench Press', 75, [4]]])
  })
  it('sets every matching day, leaves blanks for the athlete, and never changes the original', () => {
    const before = structuredClone(plan), [press, bench] = weightRows(plan)
    const copy = withWeights(plan, { [press.id]: '45', [bench.id]: '' })
    expect(copy.days.map(d => d.exercises.map(e => e.weight))).toEqual([[45, null, null], [45, null]])
    expect(plan).toEqual(before)
    copy.days[0].exercises[0].sets = 9
    expect(plan).toEqual(before)
  })
  it('gives two athletes separate programs and leaves the first one, and its workouts, alone', async () => {
    const db = new MemoryDb(), c = createApi(db.store('c')), p = (id: string) => ({ id, name: 'P', status: 'draft' as const, startDate: null, createdAt: '2026-01-01', plan })
    for (const id of ['f', 't', 'b']) db.docs.set(`coaching/${id}`, { coachId: 'c', coachName: 'C', athleteId: id, athleteName: id, shareHealth: false, shareRecovery: false, extraRest: 0, adjustMode: 'athlete' })
    db.docs.set('roles/c', { coach: true, name: 'C' })
    await c.assign('f', p('p1'), '2026-01-05', '2026-01-05')
    const mine = () => JSON.stringify([...db.docs].filter(([k]) => k.startsWith('users/f/')))
    const before = mine(), id = weightRows(plan)[0].id
    await c.assign('t', { ...p('p2'), plan: withWeights(plan, { [id]: '40' }) }, '2026-01-05', '2026-01-05')
    await c.assign('b', { ...p('p3'), plan: withWeights(plan, { [id]: '55' }) }, '2026-01-05', '2026-01-05')
    const first = async (a: string) => (await c.athlete(a))!.programs[0].plan.days[0].exercises[0].weight
    expect([await first('f'), await first('t'), await first('b')]).toEqual([90, 40, 55])
    expect(mine()).toBe(before)
  })
  it('fills in a weight the coach changed, and otherwise keeps what she lifted last time', () => {
    const p = plan.days[0].exercises[0]
    const l: SetLog = { workoutId: 'w1', key: p.key, kind: 'work', setNo: 1, exId: p.exId, name: p.name, weight: 100, reps: 10, seconds: null, rir: 3, status: 'done', reason: '', at: '2026-01-05T10:00:00Z' }
    const past = [{ prescription: [p], logs: { a: l } }]
    const fill = (q: typeof p) => nextTarget(q, [l], false, newWeight(q, past))[0].weight
    expect([fill(p), fill({ ...p, weight: 70 }), fill({ ...p, weight: null }), fill({ ...p, key: 'new' })]).toEqual([100, 70, 100, 90])
  })
})
