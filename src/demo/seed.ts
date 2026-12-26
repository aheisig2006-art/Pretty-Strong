import type { MemoryDb } from './memory'
import { createApi, newId, type FullWorkout } from '../api/client'
import type { AthleteInfo, Equip, Health } from '../training/types'
import { generatePlan } from '../training/generate'
import { addDays, localDay, nextTarget, previousSets } from '../training/strength'
import type { SetLog } from '../training/types'

// Every person and number here is made up.
export const PEOPLE = [
  { id: 'morgan', name: 'Morgan Lee', role: 'Coach', note: 'Coach and app owner' },
  { id: 'jamie', name: 'Jamie Fox', role: 'Athlete', note: 'Six weeks in, training 3 days a week' },
  { id: 'pat', name: 'Pat Rivera', role: 'Older athlete', note: 'Age 68, training 2 days a week' },
  { id: 'sam', name: 'Sam Park', role: 'New athlete', note: 'Just signed up, sees the setup steps' },
]
const [COACH, JAMIE, PAT, SAM] = PEOPLE.map(p => p.id)
export const SAM_CODE = 'DEMO12345A'

export async function seed(db: MemoryDb) {
  const as = (uid: string) => createApi(db.store(uid))
  const coach = as(COACH)
  const today = localDay(new Date())
  db.docs.set(`users/${COACH}`, { name: 'Morgan Lee', onboarded: false, info: {} })
  db.docs.set(`roles/${COACH}`, { owner: true, coach: true, name: 'Morgan Lee' })

  const join = async (who: string, name: string, info: AthleteInfo, health: Health, shareHealth: boolean) => {
    const api = as(who)
    await api.acceptInvite(await coach.createInvite('athlete', name, 'Morgan Lee'), name, true, shareHealth)
    await api.saveProfile(await api.me(), name, info, health)
  }
  const dow = new Date().getDay()
  const gym: Equip[] = ['barbell', 'dumbbell', 'bench', 'machine', 'cable', 'band']
  const jamie: AthleteInfo = {
    age: 27, heightIn: 66, bodyweight: 152, experience: 'beginner', goals: ['strength', 'muscle', 'confidence'], daysPerWeek: 3, minutes: 60,
    weekdays: [dow, (dow + 2) % 7, (dow + 4) % 7], equipment: gym, benchmarks: { squat: { weight: 115, reps: 8 }, bench: { weight: 75, reps: 8 }, deadlift: { weight: 145, reps: 6 } },
  }
  const pat: AthleteInfo = {
    age: 68, heightIn: 64, bodyweight: 158, experience: 'some', goals: ['independence', 'balance', 'longevity'], daysPerWeek: 2, minutes: 45,
    weekdays: [dow, (dow + 3) % 7], equipment: ['dumbbell', 'machine', 'cable', 'band'],
  }
  await join(JAMIE, 'Jamie Fox', jamie, { items: [], notes: '' }, false)
  await join(PAT, 'Pat Rivera', pat, { items: [{ key: 'joint_pain', kind: 'limitation' }], notes: 'Left knee aches on stairs.' }, true)
  const code = await coach.createInvite('athlete', 'Sam Park', 'Morgan Lee')
  db.docs.set(`invites/${SAM_CODE}`, db.docs.get(`invites/${code}`)!)
  db.docs.delete(`invites/${code}`)

  await train(JAMIE, 'Strength foundations', jamie, 35, 0.97)
  await train(PAT, 'Strong and steady', pat, 21, 1, true)
  await coach.saveNote(JAMIE, 'Squat depth improved a lot in week 3. Keep an eye on bar path when the bench gets heavy.')

  async function train(who: string, name: string, info: AthleteInfo, daysBack: number, luck: number, knee = false) {
    const plan = generatePlan({ info, avoid: knee ? ['knee'] : [], weeks: 8 })
    const starts: Record<string, number> = { back_squat: 75, bench_press: 50, deadlift: 95, bb_row: 50, leg_press: 90, lat_pulldown: 60, chest_press: 30, cable_row: 50, leg_curl: 40, shoulder_press_machine: 20, bb_rdl: 65, hip_thrust: 75, ohp: 45 }
    for (const d of plan.days) for (const p of d.exercises) if (!p.bodyweight) p.weight ??= starts[p.exId] ?? 15
    plan.days[0].notes = knee ? 'Take your time between exercises. Hold the counter for balance work.' : 'Film one set of squats if you can.'
    const start = addDays(today, -daysBack)
    await coach.assign(who, { id: newId(), name, status: 'draft', startDate: null, createdAt: new Date(start + 'T09:00:00').toISOString(), plan }, start, start)
    const store = db.store(who)
    const workouts = (await store.list(`users/${who}/workouts`)) as unknown as FullWorkout[]
    const past: SetLog[] = []
    let n = 0
    for (const w of workouts.sort((a, b) => a.date.localeCompare(b.date)).filter(w => w.date < today)) {
      n++
      if (n === 8) continue // one missed workout, like real life
      const t0 = new Date(w.date + 'T17:30:00').getTime()
      let at = t0
      const logs: Record<string, SetLog> = {}
      for (const p of w.prescription) {
        const target = nextTarget(p, previousSets(past, p.exId), true)
        for (let i = 0; i < p.sets; i++) {
          at += (p.rest + 45) * 1000
          const slip = i === p.sets - 1 && (n * 7 + p.exId.length) % 4 === 0 && luck < 1 ? 1 : 0
          const l: SetLog = { workoutId: w.id, key: p.key, kind: 'work', setNo: i + 1, exId: p.exId, name: p.name, weight: target[i].weight, reps: target[i].reps === null ? null : Math.max(1, target[i].reps! - slip), seconds: target[i].seconds, rir: p.rir, status: 'done', reason: '', at: new Date(at).toISOString() }
          past.push(l)
          logs[`${p.key}_work_${i + 1}`] = l
        }
      }
      await store.commit([
        { type: 'set', path: `users/${who}/checkins/${newId()}`, data: { day: w.date, workoutId: w.id, at: new Date(t0).toISOString(), answers: { sleep: n % 4 === 0 ? 'under5' : n % 3 ? 'over7' : '5to7', energy: n % 4 === 0 ? 'ok' : 'good', soreness: n % 3 === 1 ? 'some' : 'none', stress: 'some', symptoms: [] } } },
        { type: 'update', path: `users/${who}/workouts/${w.id}`, data: { status: 'done', logs, startedAt: new Date(t0).toISOString(), finishedAt: new Date(at + 120000).toISOString(), feedback: { feel: n % 5 === 0 ? 'hard' : 'right', note: n === 5 ? 'Grip gave out before my legs did.' : '' } } },
      ])
    }
  }
}
