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
const NAMES = ['owner', 'coach1', 'coach2', 'ann', 'bo', 'cy', 'eve'] as const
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
  for (const c of ['coach1', 'coach2'] as const) await A[c].acceptInvite(await A.owner.createInvite('coach', '', 'Owner'), c, false, false)
  for (const [c, a, share] of [['coach1', 'ann', false], ['coach2', 'bo', true]] as const) {
    await A[a].acceptInvite(await A[c].createInvite('athlete', '', c), a, share, share)
    await A[a].saveProfile(await A[a].me(), a, { age: 40 }, { items: [{ key: 'pots', kind: 'diagnosed' }], notes: 'private' })
  }
})
afterAll(() => env?.cleanup())

describe('roles and invitations', () => {
  it('nobody can give themselves a role', async () => {
    await denied(set('ann', 'roles/ann', { coach: true, name: 'x', code: 'NOTAREALCODE' }))
    await denied(set('ann', 'roles/ann', { owner: true }))
    await denied(up('coach1', 'roles/coach1', { owner: true }))
  })
  it('only the owner invites or removes coaches, and only coaches invite athletes', async () => {
    await denied(A.coach1.createInvite('coach', '', 'x'))
    await denied(A.ann.createInvite('athlete', '', 'x'))
    await denied(A.coach1.removeCoach('coach2'))
    await denied(A.coach1.coaches())
    expect((await A.owner.coaches()).map(c => c.id).sort()).toEqual(['coach1', 'coach2'])
  })
  it('an athlete invitation cannot be used to become a coach', async () => {
    const code = await A.coach1.createInvite('athlete', '', 'c')
    await denied(S.eve.commit([{ type: 'update', path: `invites/${code}`, data: { usedBy: 'eve' } }, { type: 'set', path: 'roles/eve', data: { coach: true, name: 'e', code } }]))
  })
  it('works once, and cannot be listed by others', async () => {
    const code = await A.coach1.createInvite('athlete', '', 'Coach One')
    expect((await A.cy.previewInvite(code.toLowerCase())).from).toBe('Coach One')
    await denied(S.eve.list('invites', [['from', '==', 'coach1']]))
    await A.cy.acceptInvite(code, 'cy', false, false)
    await expect(A.eve.acceptInvite(code, 'eve', false, false)).rejects.toThrow(/did not work/)
    await denied(S.eve.commit([{ type: 'update', path: `invites/${code}`, data: { usedBy: 'eve' } }]))
    await A.cy.endCoaching()
  })
  it('an athlete cannot name a coach who did not invite them, and a coach cannot add themselves', async () => {
    const code = await A.coach1.createInvite('athlete', '', 'c')
    const link = { coachId: 'coach2', coachName: '', athleteId: 'eve', athleteName: '', shareHealth: false, shareRecovery: false, extraRest: 0, adjustMode: 'athlete', startedAt: '', code }
    await denied(S.eve.commit([{ type: 'update', path: `invites/${code}`, data: { usedBy: 'eve' } }, { type: 'set', path: 'coaching/eve', data: link }]))
    await denied(set('coach1', 'coaching/eve', { ...link, coachId: 'coach1' }))
  })
  it('signed-out visitors see nothing', async () => {
    const out = await firestoreStore(env.unauthenticatedContext().firestore() as unknown as Firestore, 'ann')
    for (const p of ['users/ann', 'coaching/ann', 'roles/owner', 'invites/ABCDEFGHJK']) await denied(out.get(p))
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
  it('leaving a coach, or the owner removing one, ends access at once', async () => {
    await A.ann.endCoaching()
    await denied(S.coach1.get('users/ann')); await denied(S.coach1.list('users/ann/workouts'))
    expect(await workouts('ann')).toHaveLength(4)
    await S.coach2.get('users/bo')
    await A.owner.removeCoach('coach2')
    await denied(S.coach2.get('users/bo')); await denied(S.coach2.get('users/bo/private/health'))
  })
})
