// The notification code against the local database, with a stand-in for the sender.
import { afterAll, beforeAll, expect, it } from 'vitest'
import { deleteApp, initializeApp, type App } from 'firebase-admin/app'
import { getFirestore, type Firestore } from 'firebase-admin/firestore'
// @ts-expect-error plain JavaScript, because it is deployed as it is
import { deliver, remind, wordsFor } from '../functions/push.js'

let app: App, db: Firestore
let sent: { tokens: string[]; data: Record<string, string> }[] = []
const sender = { sendEachForMulticast: async (m: (typeof sent)[number]) => {
  sent.push(m)
  const responses = m.tokens.map(t => (t.startsWith('old') ? { success: false, error: { code: 'messaging/registration-token-not-registered' } } : { success: true }))
  return { responses, successCount: responses.filter(r => r.success).length }
} }
const device = (uid: string, token: string, at = '2026-01-01') => db.doc(`users/${uid}/push/${token}`).set({ at })

beforeAll(() => { process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8787'; app = initializeApp({ projectId: 'demo-push' }, 'push'); db = getFirestore(app) })
afterAll(() => deleteApp(app))

it('never puts health details on a lock screen, and keeps finished workouts in the app', () => {
  for (const kind of ['join', 'lighter', 'approval', 'unwell', 'skipped', 'stopped', 'short', 'accepted', 'program', 'program_updated', 'workout_changed', 'approved', 'kept']) {
    const w = wordsFor({ kind, from: 'u1', name: 'Pat', about: 'Lower Body A' })
    expect(Object.values(w).every(v => typeof v === 'string')).toBe(true)
    expect(w.title + w.body).not.toMatch(/period|pms|cycle|phase|recover|sleep|tired|pain|dizz|symptom|rest today|lighter|unwell/i)
  }
  expect(wordsFor({ kind: 'finished', from: 'u1', name: 'Pat', about: 'A' })).toBeNull()
  expect(wordsFor({ kind: 'toString', from: 'u1', name: 'Pat', about: 'A' })).toBeNull()
})
it('sends to every device and forgets the ones that are gone', async () => {
  sent = []
  await device('p1', 'new1'); await device('p1', 'old1')
  expect(await deliver(db, sender, 'p1', { title: 'Hi' })).toBe(1)
  expect((await db.collection('users/p1/push').get()).docs.map(d => d.id)).toEqual(['new1'])
  expect(await deliver(db, sender, 'nobody', { title: 'Hi' })).toBe(0)
  expect(sent).toHaveLength(1)
})
it('reminds only people with a workout waiting today, once each', async () => {
  sent = []
  const day = '2026-01-05'
  for (const [uid, date, status] of [['r1', day, 'scheduled'], ['r2', day, 'done'], ['r3', '2026-01-06', 'scheduled']]) {
    await device(uid, uid + 'a'); await device(uid, uid + 'b')
    await db.doc(`users/${uid}/workouts/w`).set({ date, status, title: 'Lower Body A' })
  }
  await remind(db, sender, day)
  expect(sent.map(m => m.tokens.sort())).toEqual([['r1a', 'r1b']])
  expect(sent[0].data.body).toBe('Lower Body A')
})
