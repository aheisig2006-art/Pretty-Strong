import type { AthleteInfo, Change, Color, Health, Prescribed, SetLog, Workout } from '../training/types'
import type { Answers } from '../training/readiness'
import { schedule } from '../training/generate'
import { addDays } from '../training/strength'
import type { AthleteDetail, AthleteRow, Checkin, CoachRow, Invite, Me, Program } from './types'
import { REMOVE, type Data, type Op, type Store } from './store'

const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789' // no 0/O, 1/I/L
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), b => CODE_CHARS[b % CODE_CHARS.length]).join('')
export const cleanCode = (c: string) => c.toUpperCase().replace(/[^A-Z0-9]/g, '')
export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => (b % 36).toString(36)).join('')

/** Firestore refuses undefined, so leave those out. */
const clean = <T>(v: T): T => JSON.parse(JSON.stringify(v))
const logKey = (l: Pick<SetLog, 'key' | 'kind' | 'setNo'>) => `${l.key}_${l.kind}_${l.setNo}`

export type FullWorkout = Workout & { logs: Record<string, SetLog>; exNotes: Record<string, string>; autoProgress: boolean }

export function createApi(store: Store) {
  const me = store.uid
  const listeners = new Set<(n: number) => void>()
  const failures = new Set<(e: Error) => void>()
  let pending = 0

  /**
   * For anything recorded mid-workout. The screen never waits for it: with no
   * signal the phone keeps it and sends it later, even after the app is closed.
   */
  const record = (ops: Op[]) => {
    const tell = (d: number) => { pending += d; listeners.forEach(f => f(pending)) }
    tell(1)
    void store.commit(ops).catch(e => failures.forEach(f => f(e))).finally(() => tell(-1))
  }
  const wPath = (id: string, athlete = me) => `users/${athlete}/workouts/${id}`
  const asWorkouts = (d: Data[]) => (d as unknown as FullWorkout[]).sort((a, b) => a.date.localeCompare(b.date) || a.week - b.week)

  async function openInvite(raw: string) {
    const code = cleanCode(raw)
    const inv = code.length >= 10 ? await store.get(`invites/${code}`) : null
    if (!inv || inv.usedBy || String(inv.expiresAt) < new Date().toISOString()) throw new Error('That code did not work. Check it, or ask for a new one.')
    return { code, kind: inv.kind as Invite['kind'], from: String(inv.fromName), fromId: String(inv.from) }
  }

  return {
    uid: me,
    onPending(f: (n: number) => void) { listeners.add(f); f(pending); return () => { listeners.delete(f) } },
    onSaveError(f: (e: Error) => void) { failures.add(f); return () => { failures.delete(f) } },

    async me(): Promise<Me> {
      const [u, role, link, health] = await Promise.all([store.get(`users/${me}`), store.get(`roles/${me}`), store.get(`coaching/${me}`), store.get(`users/${me}/private/health`)])
      return {
        id: me, name: String(u?.name ?? ''), isOwner: !!role?.owner, isCoach: !!role?.coach, onboarded: !!u?.onboarded, info: (u?.info ?? {}) as AthleteInfo,
        health: health ? { items: health.items, notes: health.notes } as Health : null,
        coaching: link ? { coachName: String(link.coachName), shareHealth: !!link.shareHealth, shareRecovery: !!link.shareRecovery, extraRest: Number(link.extraRest), adjustMode: link.adjustMode as 'athlete' | 'coach' } : null,
      }
    },

    async saveProfile(who: Me, name: string, info: AthleteInfo, health: Health | null, onboarded = true) {
      const n = name.trim().slice(0, 80)
      if (!n) throw new Error('Please enter your name.')
      const ops: Op[] = [{ type: 'set', path: `users/${me}`, data: { name: n, onboarded, info: clean({ ...info, color: who.info.color }) } }]
      if (health) ops.push({ type: 'set', path: `users/${me}/private/health`, data: { ...clean(health) } })
      if (who.coaching) ops.push({ type: 'update', path: `coaching/${me}`, data: { athleteName: n } })
      if (who.isCoach || who.isOwner) ops.push({ type: 'update', path: `roles/${me}`, data: { name: n } })
      await store.commit(ops)
    },

    async saveColor(who: Me, color: Color) {
      await store.commit([{ type: 'set', path: `users/${me}`, data: { name: who.name, onboarded: who.onboarded, info: clean({ ...who.info, color }) } }])
    },

    // ---- invitations and consent
    async createInvite(kind: Invite['kind'], label: string, fromName: string) {
      const code = newCode()
      const now = Date.now()
      await store.commit([{ type: 'set', path: `invites/${code}`, data: { kind, label: label.trim().slice(0, 80), from: me, fromName, createdAt: new Date(now), expiresAt: new Date(now + 14 * 864e5), usedBy: null } }])
      return code
    },
    async invites(): Promise<Invite[]> {
      const now = new Date().toISOString()
      return (await store.list('invites', [['from', '==', me]])).filter(i => !i.usedBy && String(i.expiresAt) > now)
        .map(i => ({ code: String(i.id), kind: i.kind as Invite['kind'], label: String(i.label), expiresAt: String(i.expiresAt) }))
    },
    cancelInvite: (code: string) => store.commit([{ type: 'delete', path: `invites/${code}` }]),
    /** Shows who is asking before anyone agrees to anything. */
    previewInvite: (code: string) => openInvite(code),
    async acceptInvite(raw: string, myName: string, shareRecovery: boolean, shareHealth: boolean) {
      const inv = await openInvite(raw)
      const use: Op = { type: 'update', path: `invites/${inv.code}`, data: { usedBy: me } }
      if (inv.kind === 'coach') {
        const had = await store.get(`roles/${me}`)
        await store.commit([use, { type: had ? 'update' : 'set', path: `roles/${me}`, data: { coach: true, name: myName, code: inv.code } }])
        return inv
      }
      if (await store.get(`coaching/${me}`)) throw new Error('You already have a coach. Leave that coach first, then enter the new code.')
      await store.commit([use, { type: 'set', path: `coaching/${me}`, data: { coachId: inv.fromId, coachName: inv.from, athleteId: me, athleteName: myName, shareHealth, shareRecovery, extraRest: 0, adjustMode: 'athlete', startedAt: new Date(), code: inv.code } }])
      return inv
    },
    setSharing: (shareRecovery: boolean, shareHealth: boolean) => store.commit([{ type: 'update', path: `coaching/${me}`, data: { shareRecovery, shareHealth } }]),
    endCoaching: (athlete = me) => store.commit([{ type: 'delete', path: `coaching/${athlete}` }]),

    // ---- training
    watchWorkouts: (athlete: string, cb: (w: FullWorkout[]) => void, fail: (e: Error) => void) => store.watch(`users/${athlete}/workouts`, d => cb(asWorkouts(d)), fail),

    startWorkout: (id: string) => record([{ type: 'update', path: wPath(id), data: { status: 'in_progress', startedAt: new Date().toISOString() } }]),
    finishWorkout: (w: Workout, feedback: { feel?: string; note?: string }) =>
      record([{ type: 'update', path: wPath(w.id), data: { status: 'done', finishedAt: w.finishedAt ?? new Date().toISOString(), feedback: clean(feedback) } }]),
    logSet: (l: SetLog) => record([{ type: 'update', path: wPath(l.workoutId), data: { [`logs.${logKey(l)}`]: clean(l) } }]),
    unlogSet: (l: Pick<SetLog, 'workoutId' | 'key' | 'kind' | 'setNo'>) => record([{ type: 'update', path: wPath(l.workoutId), data: { [`logs.${logKey(l)}`]: REMOVE } }]),
    saveExNote: (workout: string, key: string, body: string) => record([{ type: 'update', path: wPath(workout), data: { [`exNotes.${key}`]: body || REMOVE } }]),
    skipWorkout: (id: string, note: string) => record([{ type: 'update', path: wPath(id), data: { status: 'skipped', feedback: { note } } }]),
    moveWorkout: (id: string, date: string) => record([{ type: 'update', path: wPath(id), data: { date } }]),

    checkins: async (athlete = me): Promise<Checkin[]> =>
      ((await store.list(`users/${athlete}/checkins`)) as unknown as (Checkin & { at: string })[]).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 60),
    saveCheckin: (workout: Workout, day: string, answers: Answers, change: Change | null) => record([
      { type: 'set', path: `users/${me}/checkins/${newId()}`, data: { day, answers: clean(answers), workoutId: workout.id, at: new Date().toISOString() } },
      ...(workout.status === 'scheduled' ? [{ type: 'update', path: wPath(workout.id), data: { suggestion: change, suggestionStatus: change ? 'offered' : null } } as Op] : []),
    ]),
    answerSuggestion(workout: string, use: boolean, mode: 'athlete' | 'coach') {
      const next = !use ? 'declined' as const : mode === 'coach' ? 'pending' as const : 'used' as const
      record([{ type: 'update', path: wPath(workout), data: { suggestionStatus: next } }])
      return next
    },

    // ---- coach
    async athletes(today: string): Promise<AthleteRow[]> {
      const links = await store.list('coaching', [['coachId', '==', me]])
      const rows = await Promise.all(links.map(async l => {
        const id = String(l.id)
        const near = asWorkouts(await store.list(`users/${id}/workouts`, [['date', '>=', addDays(today, -14)], ['date', '<=', addDays(today, 14)]]))
        const done = near.filter(w => w.status === 'done').map(w => w.finishedAt ?? '').sort()
        return {
          id, name: String(l.athleteName) || 'New athlete', lastDone: done.at(-1) ?? null, next: near.find(w => w.status === 'scheduled' && w.date >= today)?.date ?? null,
          missed: near.filter(w => w.status === 'scheduled' && w.date < today).length, pending: near.filter(w => w.suggestionStatus === 'pending' && w.status !== 'done').length,
        }
      }))
      return rows.sort((a, b) => a.name.localeCompare(b.name))
    },
    async athlete(id: string): Promise<AthleteDetail | null> {
      const link = await store.get(`coaching/${id}`).catch(() => null)
      if (!link) return null
      const [u, programs, notes, health, checkins] = await Promise.all([
        store.get(`users/${id}`), store.list(`users/${id}/programs`), store.get(`coachNotes/${me}/athletes/${id}`),
        link.shareHealth ? store.get(`users/${id}/private/health`) : null, link.shareRecovery ? this.checkins(id) : [],
      ])
      return {
        id, name: String(u?.name || link.athleteName || 'New athlete'), info: (u?.info ?? {}) as AthleteInfo, onboarded: !!u?.onboarded,
        health: health ? ({ items: health.items, notes: health.notes } as Health) : null, shareHealth: !!link.shareHealth, shareRecovery: !!link.shareRecovery,
        extraRest: Number(link.extraRest), adjustMode: link.adjustMode as 'athlete' | 'coach', notes: String(notes?.body ?? ''),
        programs: (programs as unknown as (Program & { createdAt: string })[]).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), checkins,
      }
    },
    saveNote: (athlete: string, body: string) => store.commit([{ type: 'set', path: `coachNotes/${me}/athletes/${athlete}`, data: { body } }]),
    setOptions: (athlete: string, extraRest: number, adjustMode: string) => store.commit([{ type: 'update', path: `coaching/${athlete}`, data: { extraRest, adjustMode } }]),
    saveProgram: (athlete: string, p: Program) => store.commit([{ type: 'set', path: `users/${athlete}/programs/${p.id}`, data: clean({ name: p.name, status: p.status, startDate: p.startDate, createdAt: p.createdAt, plan: p.plan }) }]),
    deleteDraft: (athlete: string, id: string) => store.commit([{ type: 'delete', path: `users/${athlete}/programs/${id}` }]),

    /**
     * Puts a program on the athlete's calendar. Anything started, finished,
     * skipped or in the past is left exactly as it was.
     */
    async assign(athlete: string, p: Program, start: string, today: string) {
      const [workouts, programs] = await Promise.all([store.list(`users/${athlete}/workouts`), store.list(`users/${athlete}/programs`)])
      const old = asWorkouts(workouts)
      const keep = new Set(old.filter(w => w.status !== 'scheduled' || w.date < today).map(w => w.id))
      const next = schedule(p.plan, start).filter(w => w.date >= today).map(w => ({ ...w, id: `${p.id}_${w.week}_${w.dayId}` })).filter(w => !keep.has(w.id))
      const ids = new Set(next.map(w => w.id))
      await store.commit([
        ...old.filter(w => !keep.has(w.id) && !ids.has(w.id)).map((w): Op => ({ type: 'delete', path: wPath(w.id, athlete) })),
        ...programs.filter(x => x.status === 'active' && x.id !== p.id).map((x): Op => ({ type: 'update', path: `users/${athlete}/programs/${x.id}`, data: { status: 'archived' } })),
        { type: 'set', path: `users/${athlete}/programs/${p.id}`, data: clean({ name: p.name, status: 'active', startDate: start, createdAt: p.createdAt, plan: p.plan }) },
        ...next.map(({ id, ...w }): Op => ({
          type: 'set', path: wPath(id, athlete), data: clean({
            ...w, coachId: me, programId: p.id, programName: p.name, weeks: p.plan.weeks.length, autoProgress: p.plan.autoProgress, status: 'scheduled',
            suggestion: null, suggestionStatus: null, startedAt: null, finishedAt: null, feedback: null, logs: {}, exNotes: {},
          }),
        })),
      ])
      return next.length
    },
    updateWorkout: (athlete: string, id: string, title: string, notes: string, date: string, prescription: Prescribed[]) =>
      store.commit([{ type: 'update', path: wPath(id, athlete), data: { title, notes, date, prescription: clean(prescription) } }]),
    decide: (athlete: string, id: string, approve: boolean, change: Change | null) =>
      store.commit([{ type: 'update', path: wPath(id, athlete), data: { suggestionStatus: approve ? 'used' : 'declined', ...(change ? { suggestion: change } : {}) } }]),

    // ---- owner
    coaches: async (): Promise<CoachRow[]> => (await store.list('roles')).filter(r => r.coach).map(r => ({ id: String(r.id), name: String(r.name ?? ''), isOwner: !!r.owner })),
    removeCoach: (id: string) => store.commit([{ type: 'update', path: `roles/${id}`, data: { coach: false } }]),
  }
}
export type Api = ReturnType<typeof createApi>
