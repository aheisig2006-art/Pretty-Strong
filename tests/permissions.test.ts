// Runs the app's real data code against the real Firestore rules in the local emulator.
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import type { Firestore } from 'firebase/firestore'
import { firestoreStore, type Store } from '../src/api/store'
import { createApi, newId, type Api, type FullWorkout } from '../src/api/client'
import { generatePlan } from '../src/training/generate'
import type { SetLog } from '../src/training/types'

const TODAY = '2026-01-05'
const NAMES = ['owner', 'coach1', 'coach2', 'ann', 'bo', 'cy', 'eve', 'solo'] as const
type Who = (typeof NAMES)[number]
let env: RulesTestEnvironment
const S = {} as Record<Who, Store>, A = {} as Record<Who, Api>
const denied = (p: Promise<unknown>) => expect(p).rejects.toMatchObject({ code: 'permission-denied' })
const up = (w: Who, path: string, data: object) => S[w].commit([{ type: 'update', path, data: data as never }])
const set = (w: Who, path: string, data: object) => S[w].commit([{ type: 'set', path, data: data as never }])
const workouts = async (a: string, as: Who = 'ann') => (await S[as].list(`users/${a}/workouts`)) as unknown as FullWorkout[]
const program = { id: newId(), name: 'P', status: 'draft' as const, startDate: null, createdAt: '2026-01-01', plan: generatePlan({ info: { experience: 'some', equipment: ['dumbbell'], daysPerWeek: 2 }, weeks: 2 }) }

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-training', firestore: { host: '127.0.0.1', port: 8787, rules: readFileSync('firestore.rules', 'utf8') } })
  await env.clearFirestore()
  for (const n of NAMES) { S[n] = await firestoreStore(env.authenticatedContext(n).firestore() as unknown as Firestore, n); A[n] = createApi(S[n]) }
  await env.withSecurityRulesDisabled(async c => { await c.firestore().doc('roles/owner').set({ owner: true, name: 'Owner' }) })
  for (const [c, code] of [['coach1', 'alaina'], ['coach2', 'julie']] as const) {
    await A[c].askToCoach(await A[c].me(), c)
    await A.owner.approveCoach({ id: c, name: c }, code)
  }
  for (const [c, a, code, share] of [['coach1', 'ann', 'ALAINA', false], ['coach2', 'bo', 'julie ', true]] as const) {
    await A[a].askCoach(code, a, share, share)
    await A[c].acceptAthlete(a)
    await A[a].saveProfile(await A[a].me(), a, { age: 40 }, { items: [{ key: 'pots', kind: 'diagnosed' }], notes: 'private' })
  }
})
afterAll(() => env?.cleanup())

describe('roles and invitations', () => {
  const ask = (who: Who, coachId: string, coachName: string, code: string) => set(who, `requests/${who}`, { coachId, coachName, athleteName: who, shareHealth: false, shareRecovery: false, code, createdAt: new Date() })
  const link = (coachId: string, athlete: string, more = {}) => ({ coachId, coachName: coachId, athleteId: athlete, athleteName: athlete, shareHealth: false, shareRecovery: false, extraRest: 0, adjustMode: 'athlete', startedAt: new Date(), ...more })

  it('nobody can give themselves a role', async () => {
    await denied(set('ann', 'roles/ann', { coach: true, name: 'x' }))
    await denied(set('ann', 'roles/ann', { owner: true }))
    await denied(up('coach1', 'roles/coach1', { owner: true }))
  })
  it('asking to coach gives nothing until the owner approves, and only the owner can', async () => {
    await A.eve.askToCoach(await A.eve.me(), 'Eve')
    expect(await A.eve.me()).toMatchObject({ isCoach: false, askedToCoach: true })
    await denied(A.eve.requests()); await denied(A.eve.coachRequests())
    await denied(A.coach1.approveCoach({ id: 'eve', name: 'Eve' }, 'EVE'))
    await denied(set('coach1', 'codes/EVE', { coachId: 'eve', coachName: 'Eve' }))
    await A.owner.declineCoach('eve')
    await denied(set('owner', 'roles/eve', { coach: true, name: 'Eve' })) // no longer asking
    await denied(A.coach1.removeCoach('coach2'))
    await denied(A.coach1.coaches())
    expect((await A.owner.coaches()).map(c => [c.id, c.code]).sort()).toEqual([['coach1', 'ALAINA'], ['coach2', 'JULIE']])
  })
  it('a code belongs to one coach, and only the owner hands them out', async () => {
    await denied(set('coach2', 'codes/MINE', { coachId: 'coach2', coachName: 'coach2' }))
    await denied(set('coach2', 'codes/ALAINA', { coachId: 'coach2', coachName: 'coach2' }))
    await denied(up('coach2', 'codes/ALAINA', { coachName: 'x' }))
    await denied(set('owner', 'codes/ALAINA', { coachId: 'coach2', coachName: 'coach2' }))
    await expect(A.owner.setCode({ id: 'coach2', name: 'coach2' }, 'Alaina')).rejects.toThrow(/already uses/)
    await denied(S.eve.list('codes'))
  })
  it('knowing a code connects nobody until that coach accepts', async () => {
    expect((await A.cy.findCoach(' alaina')).name).toBe('coach1')
    await expect(A.cy.findCoach('NOBODY')).rejects.toThrow(/did not work/)
    await A.cy.askCoach('Alaina', 'cy', false, false)
    expect(await A.cy.me()).toMatchObject({ coaching: null, askedCoach: 'coach1' })
    await denied(S.coach1.get('users/cy'))
    expect(await A.coach1.requests()).toEqual([{ id: 'cy', name: 'cy' }])
    expect(await A.coach2.requests()).toEqual([])
    await denied(S.coach2.get('requests/cy')); await denied(A.coach2.acceptAthlete('cy'))
    await denied(set('cy', 'coaching/cy', link('coach1', 'cy')))
    await A.coach1.acceptAthlete('cy')
    expect(await A.cy.me()).toMatchObject({ coaching: { coachName: 'coach1', shareHealth: false }, askedCoach: null })
    await denied(ask('cy', 'coach2', 'coach2', 'JULIE')) // already has a coach
    await A.cy.endCoaching()
    await denied(set('coach1', 'coaching/cy', link('coach1', 'cy'))) // the old yes cannot be used again
  })
  it('a coach accepts exactly what was asked, and cannot add people who did not ask', async () => {
    await denied(set('coach1', 'coaching/eve', link('coach1', 'eve')))
    await ask('eve', 'coach1', 'coach1', 'ALAINA')
    const accept = (more: object, use = true) => S.coach1.commit([{ type: 'set', path: 'coaching/eve', data: link('coach1', 'eve', more) }, ...(use ? [{ type: 'delete' as const, path: 'requests/eve' }] : [])])
    await denied(accept({ shareHealth: true })); await denied(accept({}, false))
    await A.coach1.declineAthlete('eve')
    expect((await A.eve.me()).askedCoach).toBeNull()
    await denied(ask('eve', 'coach2', 'coach2', 'ALAINA')) // the code is not that coach's
    await denied(ask('eve', 'coach1', 'Someone famous', 'ALAINA'))
  })
  it('changing a code keeps athletes connected', async () => {
    await A.owner.setCode({ id: 'coach2', name: 'coach2' }, 'jules')
    await expect(A.eve.findCoach('julie')).rejects.toThrow(/did not work/)
    expect((await A.bo.me()).coaching?.coachName).toBe('coach2')
    await A.owner.setCode({ id: 'coach2', name: 'coach2' }, 'julie')
  })
  it('signed-out visitors see nothing', async () => {
    const out = await firestoreStore(env.unauthenticatedContext().firestore() as unknown as Firestore, 'ann')
    for (const p of ['users/ann', 'coaching/ann', 'roles/owner', 'codes/ALAINA', 'requests/ann']) await denied(out.get(p))
  })
})

describe('app color', () => {
  it('follows the account and survives later profile changes, even from a screen opened before the change', async () => {
    const before = await A.eve.me()
    await A.eve.saveColor(before, 'purple') // works before setup is finished
    expect(await A.eve.me()).toMatchObject({ onboarded: false, info: { color: 'purple' } })
    await A.eve.saveProfile(await A.eve.me(), 'Eve', { ...before.info, age: 30 }, null)
    expect((await A.eve.me()).info).toEqual({ age: 30, color: 'purple' })
  })
  it('nobody else can change it', () => denied(set('coach1', 'users/ann', { name: 'ann', onboarded: true, info: { color: 'blue' } })))
})

describe('privacy', () => {
  it('a coach sees only their own athletes', async () => {
    expect((await A.coach1.athletes(TODAY)).map(a => a.id)).toEqual(['ann'])
    expect(await A.coach1.athlete('bo')).toBeNull()
    for (const p of ['users/bo', 'users/bo/private/health']) await denied(S.coach1.get(p))
    for (const c of ['workouts', 'checkins', 'programs']) await denied(S.coach1.list(`users/bo/${c}`))
    await denied(A.coach1.saveProgram('bo', program))
  })
  it('health and check-ins stay hidden until the athlete shares them', async () => {
    await set('ann', 'users/ann/checkins/x', { day: TODAY, answers: { symptoms: [] }, at: TODAY })
    await denied(S.coach1.get('users/ann/private/health')); await denied(S.coach1.list('users/ann/checkins'))
    await A.ann.setSharing(true, true)
    const a = await A.coach1.athlete('ann')
    expect(a?.health?.items).toHaveLength(1); expect(a?.checkins).toHaveLength(1)
    await A.ann.setSharing(false, false)
    await denied(S.coach1.get('users/ann/private/health'))
    expect((await A.coach1.athlete('ann'))?.health).toBeNull()
  })
  it('cycle dates never reach a coach, who sees only what the athlete chose', async () => {
    const c = { on: true, share: 'phase' as const, periods: [{ start: '2025-12-20' }] }
    await A.ann.saveCycle(await A.ann.me(), c, TODAY)
    await denied(S.coach1.get('users/ann/private/cycle')); await denied(S.coach2.get('users/ann/shared/cycle')); await denied(S.owner.get('users/ann/shared/cycle'))
    expect((await A.coach1.athlete('ann'))?.cycle).toEqual({ id: 'cycle', coachId: 'coach1', share: 'phase', phase: 'luteal', asOf: TODAY })
    await denied(set('ann', 'users/ann/shared/cycle', { coachId: 'coach1', share: 'phase', phase: 'luteal', asOf: TODAY, starts: ['2025-12-20'] })) // a "phase" copy cannot carry dates
    await denied(set('ann', 'users/ann/shared/cycle', { coachId: 'coach2', share: 'phase', phase: 'luteal', asOf: TODAY }))
    await denied(set('coach1', 'users/ann/shared/cycle', { coachId: 'coach1', share: 'dates', phase: 'luteal', asOf: TODAY }))
    await A.ann.saveCycle(await A.ann.me(), { ...c, share: 'dates' }, TODAY)
    expect((await A.coach1.athlete('ann'))?.cycle).toMatchObject({ share: 'dates', starts: ['2025-12-20'] })
    await A.ann.saveCycle(await A.ann.me(), { ...c, share: 'none' }, TODAY)
    expect((await A.coach1.athlete('ann'))?.cycle).toBeNull()
    await A.bo.saveCycle(await A.bo.me(), c, TODAY); await A.bo.deleteCycle()
    expect((await A.bo.me()).cycle).toMatchObject({ on: false, periods: [] })
  })
  it('notices go only between an athlete and their own coach, and only the receiver reads them', async () => {
    const n = (from: string, kind: string, more = {}) => ({ kind, from, name: from, about: '', at: TODAY, read: false, ...more })
    await set('ann', 'users/coach1/inbox/a', n('ann', 'skipped')); await set('coach1', 'users/ann/inbox/a', n('coach1', 'program'))
    await denied(set('ann', 'users/coach2/inbox/a', n('ann', 'skipped'))); await denied(set('coach2', 'users/ann/inbox/b', n('coach2', 'program')))
    await denied(set('ann', 'users/coach1/inbox/b', n('bo', 'skipped'))); await denied(set('ann', 'users/coach1/inbox/b', n('ann', 'join')))
    await denied(set('ann', 'users/coach1/inbox/b', n('ann', 'program'))); await denied(set('ann', 'users/coach1/inbox/b', n('ann', 'skipped', { about: 'x'.repeat(81) })))
    await denied(set('ann', 'users/coach1/inbox/b', n('ann', 'unwell'))) // check-ins are not shared
    await set('bo', 'users/coach2/inbox/b', n('bo', 'unwell'))
    await denied(S.ann.list('users/coach1/inbox')); await denied(up('coach1', 'users/coach1/inbox/a', { name: 'x' }))
    await A.coach1.readNotices([{ id: 'a', read: false } as never])
    expect(await S.coach1.get('users/coach1/inbox/a')).toMatchObject({ read: true })
  })
  it('a coach cannot switch sharing on', () => denied(up('coach1', 'coaching/ann', { shareHealth: true })))
  it('an athlete cannot change the coach\'s settings', () => denied(up('ann', 'coaching/ann', { adjustMode: 'coach' })))
  it('the owner cannot read any athlete data', async () => {
    for (const p of ['users/ann', 'users/ann/private/health', 'coaching/ann', 'coachNotes/coach1/athletes/ann']) await denied(S.owner.get(p))
    for (const c of ['workouts', 'checkins', 'programs']) await denied(S.owner.list(`users/ann/${c}`))
  })
  it('coach notes are private to the coach', async () => {
    await A.coach1.saveNote('ann', 'secret')
    await denied(S.ann.get('coachNotes/coach1/athletes/ann'))
    await denied(A.coach1.saveNote('bo', 'x'))
  })
})

describe('training', () => {
  let first: FullWorkout, last: FullWorkout
  const log = (w: FullWorkout, x: Partial<SetLog> = {}): SetLog => ({ workoutId: w.id, key: 'a', kind: 'work', setNo: 1, exId: 'goblet_squat', name: 'Goblet squat', weight: 30, reps: 10, seconds: null, rir: 3, status: 'done', reason: '', at: TODAY, ...x })
  const write = (who: Who, w: FullWorkout, data: object) => up(who, `users/ann/workouts/${w.id}`, data)

  it('athletes see workouts once assigned, never drafts, and cannot change what is planned', async () => {
    await A.coach1.saveProgram('ann', program)
    await denied(S.ann.get(`users/ann/programs/${program.id}`))
    await A.coach1.assign('ann', program, TODAY, TODAY)
    const list = (await workouts('ann')).sort((a, b) => a.date.localeCompare(b.date))
    expect(list).toHaveLength(4); first = list[0]; last = list[3]
    for (const d of [{ prescription: [] }, { title: 'x' }, { coachId: 'ann' }, { autoProgress: false }]) await denied(write('ann', first, d))
    await denied(S.ann.commit([{ type: 'delete', path: `users/ann/workouts/${first.id}` }]))
    await denied(set('ann', 'users/ann/workouts/mine', { ...first }))
    await denied(A.ann.saveProgram('ann', program))
    await denied(write('coach2', first, { title: 'x' }))
  })
  it('sets can only be logged by the athlete, once the workout has started', async () => {
    await denied(write('ann', first, { 'logs.a_work_1': log(first) }))
    await denied(write('bo', first, { status: 'in_progress' })); await denied(write('coach1', first, { status: 'in_progress' }))
    await write('ann', first, { status: 'in_progress', startedAt: TODAY })
    await write('ann', first, { 'logs.a_work_1': log(first) })
    await write('ann', first, { 'logs.a_work_1': log(first, { reps: 11 }) })
    await denied(write('coach1', first, { 'logs.a_work_1': log(first, { reps: 99 }) }))
    const seen = (await workouts('ann', 'coach1')).find(w => w.id === first.id)!
    expect(Object.values(seen.logs).map(l => l.reps)).toEqual([11])
  })
  it('history survives when the program is changed and assigned again', async () => {
    await write('ann', first, { status: 'done', finishedAt: TODAY })
    const before = first.prescription[0].sets
    const plan = structuredClone(program.plan); plan.days.forEach(d => d.exercises.forEach(e => { e.sets = 7 }))
    await A.coach1.assign('ann', { ...program, plan }, TODAY, TODAY)
    const list = await workouts('ann')
    expect(list).toHaveLength(4)
    const kept = list.find(w => w.id === first.id)!
    expect([kept.status, kept.prescription[0].sets, Object.keys(kept.logs).length]).toEqual(['done', before, 1])
    expect(list.find(w => w.id === last.id)!.prescription[0].sets).toBe(7)
    await denied(A.coach1.updateWorkout('ann', first.id, 'x', '', TODAY, []))
    await denied(S.coach1.commit([{ type: 'delete', path: `users/ann/workouts/${first.id}` }]))
  })
  it('a suggestion can only make the day easier, and the coach can require approval', async () => {
    const easy = { sets: -1, loadPct: 0, rir: 1, rest: 0 }
    await denied(write('ann', last, { suggestion: { ...easy, sets: 2 }, suggestionStatus: 'offered' }))
    await A.coach1.setOptions('ann', 60, 'coach')
    await write('ann', last, { suggestion: easy, suggestionStatus: 'offered' })
    await denied(write('ann', last, { suggestionStatus: 'used' }))
    await write('ann', last, { suggestionStatus: 'pending' })
    await A.coach1.decide('ann', last.id, true, null)
    expect((await workouts('ann')).find(w => w.id === last.id)!.suggestionStatus).toBe('used')
  })
  it('only the person can see or change the devices they get notifications on', async () => {
    await A.ann.addDevice('t1'); await A.ann.addDevice('t2', 't1')
    expect((await S.ann.list('users/ann/push')).map(d => d.id)).toEqual(['t2'])
    for (const who of ['coach1', 'owner', 'eve'] as const) { await denied(S[who].list('users/ann/push')); await denied(set(who, 'users/ann/push/mine', { at: 'x' })) }
    await denied(set('ann', 'users/ann/push/t3', { at: 'x', more: 'y' }))
    await A.ann.removeDevice('t2'); expect(await S.ann.list('users/ann/push')).toEqual([])
  })
  it('leaving a coach, or the owner removing one, ends access at once', async () => {
    await A.ann.saveCycle(await A.ann.me(), { on: true, share: 'phase', periods: [{ start: '2025-12-20' }] }, TODAY)
    await A.ann.endCoaching()
    expect(await S.ann.get('users/ann/shared/cycle')).toBeNull(); expect((await A.ann.me()).cycle).toMatchObject({ share: 'none', on: true })
    await denied(S.coach1.get('users/ann')); await denied(S.coach1.list('users/ann/workouts'))
    expect(await workouts('ann')).toHaveLength(4)
    await S.coach2.get('users/bo')
    await A.owner.removeCoach('coach2')
    await denied(S.coach2.get('users/bo')); await denied(S.coach2.get('users/bo/private/health'))
    await expect(A.eve.findCoach('julie')).rejects.toThrow(/did not work/)
  })
})

describe('training without a coach', () => {
  const mine = (id: string) => `users/solo/workouts/${id}`
  let plan1: typeof program

  it('someone on their own can make, start and change their own plan, and nobody else can', async () => {
    await A.solo.saveProfile(await A.solo.me(), 'solo', { age: 60 }, { items: [{ key: 'joint', kind: 'symptom' }], notes: 'knee' })
    const me = (await A.solo.athlete('solo'))!
    expect(me.health?.notes).toBe('knee'); expect(me.programs).toEqual([])
    plan1 = { ...program, id: newId() }
    await A.solo.saveProgram('solo', plan1)
    await A.solo.assign('solo', plan1, TODAY, TODAY)
    const [w] = await workouts('solo', 'solo')
    await A.solo.updateWorkout('solo', w.id, 'Mine', '', w.date, w.prescription)
    expect((await S.solo.get(mine(w.id)))?.title).toBe('Mine')
    for (const who of ['coach1', 'owner', 'ann'] as const) {
      await denied(A[who].saveProgram('solo', plan1))
      await denied(S[who].get(`users/solo/programs/${plan1.id}`))
      await denied(up(who, mine(w.id), { title: 'x' }))
    }
    await denied(set('solo', 'users/ann/programs/x', { status: 'draft' }))
  })
  it('finished work cannot be rewritten or removed', async () => {
    const [w] = (await workouts('solo', 'solo')).sort((a, b) => a.date.localeCompare(b.date))
    await up('solo', mine(w.id), { status: 'in_progress', startedAt: TODAY })
    await up('solo', mine(w.id), { status: 'done', finishedAt: TODAY })
    await denied(up('solo', mine(w.id), { prescription: [] }))
    await denied(S.solo.commit([{ type: 'delete', path: mine(w.id) }]))
  })
  it('adding a coach hands the plan over, keeps history, and ending it hands the plan back', async () => {
    await A.solo.askCoach('ALAINA', 'solo', false, false)
    await A.solo.saveProgram('solo', plan1) // still theirs while the coach has not answered
    await A.coach1.acceptAthlete('solo')
    await denied(A.solo.saveProgram('solo', plan1))
    await denied(A.solo.assign('solo', plan1, TODAY, TODAY))
    expect(await A.solo.athlete('solo')).toBeNull()
    const seen = (await A.coach1.athlete('solo'))!
    expect(seen.health).toBeNull(); expect(seen.programs.map(p => p.id)).toEqual([plan1.id])
    await A.coach1.assign('solo', { ...program, id: newId() }, TODAY, TODAY)
    const list = (await workouts('solo', 'solo')) as (FullWorkout & { coachId?: string })[]
    expect(list.filter(w => w.status === 'done')).toHaveLength(1)
    expect(list.filter(w => w.status === 'scheduled').every(w => w.coachId === 'coach1')).toBe(true)
    await A.solo.endCoaching()
    await A.solo.saveProgram('solo', { ...program, id: newId() })
    await denied(A.coach1.saveProgram('solo', plan1))
  })
})
