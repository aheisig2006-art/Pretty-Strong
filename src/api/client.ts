import type { AthleteInfo, Change, Color, Health, Plan, Prescribed, SetLog, Workout } from '../training/types'
import type { Answers } from '../training/readiness'
import { schedule } from '../training/generate'
import { addDays } from '../training/strength'
import { titleCase } from '../training/title'
import { sharedCycle, type Cycle, type SharedCycle } from '../training/cycle'
import type { Notice, NoticeKind, Asking, AthleteDetail, AthleteRow, Checkin, CoachRow, Me, Program } from './types'
import { REMOVE, type Data, type Op, type Store } from './store'

export const cleanCode = (c: string) => c.toUpperCase().replace(/[^A-Z0-9]/g, '')
export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => (b % 36).toString(36)).join('')


const named = <T extends { name: string }>(x: T): T => ({ ...x, name: titleCase(x.name) })
/** Names saved before title case, or typed in lower case, still read "Back Squat" everywhere. */
const tidyPlan = (p: Plan): Plan => ({ ...p, days: p.days.map(d => ({ ...d, title: titleCase(d.title), exercises: d.exercises.map(named) })) })
const tidyWorkout = (w: FullWorkout): FullWorkout => ({
  ...w, title: titleCase(w.title), programName: w.programName && titleCase(w.programName), prescription: w.prescription.map(named),
  logs: Object.fromEntries(Object.entries(w.logs ?? {}).map(([k, l]) => [k, named(l)])),
})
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
  const asWorkouts = (d: Data[]) => (d as unknown as FullWorkout[]).map(tidyWorkout).sort((a, b) => a.date.localeCompare(b.date) || a.week - b.week)

  /** Lets the other person know. If it cannot be sent, the thing it is about still went through. */
  const tell = (to: string | undefined, name: string, kind: NoticeKind, about = '') => {
    if (to && to !== me) void store.commit([{ type: 'set', path: `users/${to}/inbox/${newId()}`, data: { kind, from: me, name: name.slice(0, 80), about: about.slice(0, 80), at: new Date().toISOString(), read: false } }]).catch(() => {})
  }
  const myName = async () => String((await store.get('users/' + me))?.name ?? 'Your coach')
  const shareCycle = (who: Me, c: Cycle, today: string): Op => {
    const s = who.coaching && c.shareWith === who.coaching.coachId ? sharedCycle(c, today) : null
    return s ? { type: 'set', path: `users/${me}/shared/cycle`, data: clean({ ...s, coachId: who.coaching!.coachId }) } : { type: 'delete', path: `users/${me}/shared/cycle` }
  }

  const codesOf = async (coach: string) => (await store.list('codes', [['coachId', '==', coach]])).map(c => String(c.id))
  const freeCode = async (raw: string) => {
    const code = cleanCode(raw)
    if (code.length < 3 || code.length > 20) throw new Error('Use 3 to 20 letters or numbers.')
    if (await store.get(`codes/${code}`)) throw new Error('Another coach already uses that code. Try a different one.')
    return code
  }

  return {
    uid: me,
    onPending(f: (n: number) => void) { listeners.add(f); f(pending); return () => { listeners.delete(f) } },
    onSaveError(f: (e: Error) => void) { failures.add(f); return () => { failures.delete(f) } },

    async me(): Promise<Me> {
      const [u, role, link, health, asked, coachAsk, cycle] = await Promise.all(['users/' + me, 'roles/' + me, 'coaching/' + me, `users/${me}/private/health`, 'requests/' + me, 'coachRequests/' + me, `users/${me}/private/cycle`].map(p => store.get(p)))
      return {
        id: me, name: String(u?.name ?? ''), isOwner: !!role?.owner, isCoach: !!role?.coach, onboarded: !!u?.onboarded, info: (u?.info ?? {}) as AthleteInfo,
        health: health ? { items: health.items, notes: health.notes } as Health : null,
        cycle: cycle ? ({ share: 'none', ...cycle, periods: cycle.periods ?? [] } as unknown as Cycle) : null,
        coaching: link ? { coachId: String(link.coachId), coachName: String(link.coachName), shareHealth: !!link.shareHealth, shareRecovery: !!link.shareRecovery, extraRest: Number(link.extraRest), adjustMode: link.adjustMode as 'athlete' | 'coach' } : null,
        askedCoach: asked ? String(asked.coachName) : null, askedToCoach: !!coachAsk,
      }
    },

    async saveProfile(who: Me, name: string, info: AthleteInfo, health: Health | null, onboarded = true) {
      const n = name.trim().slice(0, 80)
      if (!n) throw new Error('Please enter your name.')
      const ops: Op[] = [{ type: 'set', path: `users/${me}`, data: { name: n, onboarded, info: clean({ ...info, color: who.info.color, hideStats: who.info.hideStats }) } }]
      if (health) ops.push({ type: 'set', path: `users/${me}/private/health`, data: { ...clean(health) } })
      if (who.coaching) ops.push({ type: 'update', path: `coaching/${me}`, data: { athleteName: n } })
      if (who.isCoach || who.isOwner) {
        ops.push({ type: 'update', path: `roles/${me}`, data: { name: n } })
        for (const c of await codesOf(me)) ops.push({ type: 'update', path: `codes/${c}`, data: { coachName: n } })
      }
      await store.commit(ops)
    },

    /** For one-tap choices that are saved straight away. */
    async saveInfo(who: Me, patch: Partial<AthleteInfo>) {
      await store.commit([{ type: 'set', path: `users/${me}`, data: { name: who.name, onboarded: who.onboarded, info: clean({ ...who.info, ...patch }) } }])
    },
    saveColor(who: Me, color: Color) { return this.saveInfo(who, { color }) },

    // ---- cycle. Dates stay in a private document. The coach can only read the separate shared one.
    async saveCycle(who: Me, c: Cycle, today: string) {
      const next: Cycle = { ...c, shareWith: c.share === 'none' ? null : who.coaching?.coachId ?? null }
      if (!next.shareWith) next.share = 'none'
      await store.commit([{ type: 'set', path: `users/${me}/private/cycle`, data: { ...clean(next) } }, shareCycle(who, next, today)])
    },
    /** Phases move on by themselves, so the coach's copy is brought up to date when the athlete opens the app. */
    refreshCycle(who: Me, today: string) {
      if (who.cycle?.on && who.cycle.share !== 'none' && who.coaching) void store.commit([shareCycle(who, who.cycle, today)]).catch(() => {})
    },
    deleteCycle: () => store.commit([{ type: 'delete', path: `users/${me}/shared/cycle` }, { type: 'set', path: `users/${me}/private/cycle`, data: { on: false, periods: [], share: 'none' } }]),

    // ---- notices
    watchNotices: (cb: (n: Notice[]) => void) => store.watch(`users/${me}/inbox`, d => cb((d as unknown as Notice[]).sort((a, b) => b.at.localeCompare(a.at))), () => cb([])),
    /** Marks everything seen and keeps the list short. */
    async readNotices(list: Notice[]) {
      const ops: Op[] = [...list.slice(0, 60).filter(n => !n.read).map((n): Op => ({ type: 'update', path: `users/${me}/inbox/${n.id}`, data: { read: true } })), ...list.slice(60).map((n): Op => ({ type: 'delete', path: `users/${me}/inbox/${n.id}` }))]
      if (ops.length) await store.commit(ops)
    },
    /** Lets this device get notifications, in place of its old address if that changed. */
    addDevice: (token: string, old?: string) => store.commit([
      { type: 'set', path: `users/${me}/push/${token}`, data: { at: new Date().toISOString() } }, ...(old ? [{ type: 'delete', path: `users/${me}/push/${old}` } as Op] : [])]),
    removeDevice: (token: string) => store.commit([{ type: 'delete', path: `users/${me}/push/${token}` }]),
    tellCoach(who: Me, kind: NoticeKind, about = '') {
      if (kind === 'unwell' && !who.coaching?.shareRecovery) return
      tell(who.coaching?.coachId, who.name, kind, about)
    },

    // ---- joining a coach: the athlete asks with the coach's code, then the coach accepts
    /** Shows whose code it is before anyone agrees to anything. */
    async findCoach(raw: string) {
      const code = cleanCode(raw)
      const c = code.length >= 3 ? await store.get(`codes/${code}`) : null
      if (!c) throw new Error('That code did not work. Check the spelling with your coach.')
      return { code, id: String(c.coachId), name: String(c.coachName) }
    },
    async askCoach(raw: string, myName: string, shareRecovery: boolean, shareHealth: boolean) {
      if (await store.get(`coaching/${me}`)) throw new Error('You already have a coach. Leave that coach first, then enter the new code.')
      const c = await this.findCoach(raw)
      await store.commit([{ type: 'set', path: `requests/${me}`, data: { coachId: c.id, coachName: c.name, athleteName: myName.trim().slice(0, 80), shareHealth, shareRecovery, code: c.code, createdAt: new Date() } }])
      tell(c.id, myName.trim(), 'join')
      return c.name
    },
    cancelAsk: () => store.commit([{ type: 'delete', path: `requests/${me}` }]),
    myCode: async () => (await codesOf(me))[0] ?? null,
    requests: async (): Promise<Asking[]> => (await store.list('requests', [['coachId', '==', me]])).map(r => ({ id: String(r.id), name: String(r.athleteName) })),
    async acceptAthlete(id: string) {
      const r = await store.get(`requests/${id}`)
      if (!r) throw new Error('They cancelled their request.')
      const { coachId, coachName, athleteName, shareHealth, shareRecovery } = r
      await store.commit([
        { type: 'set', path: `coaching/${id}`, data: { coachId, coachName, athleteId: id, athleteName, shareHealth, shareRecovery, extraRest: 0, adjustMode: 'athlete', startedAt: new Date() } },
        { type: 'delete', path: `requests/${id}` },
      ])
      tell(id, String(coachName), 'accepted')
    },
    declineAthlete: (id: string) => store.commit([{ type: 'delete', path: `requests/${id}` }]),
    setSharing: (shareRecovery: boolean, shareHealth: boolean) => store.commit([{ type: 'update', path: `coaching/${me}`, data: { shareRecovery, shareHealth } }]),
    async endCoaching(athlete = me) {
      // What a coach could see of the cycle goes away with the coach.
      const c = athlete === me ? await store.get(`users/${me}/private/cycle`) : null
      await store.commit([{ type: 'delete', path: `coaching/${athlete}` }, ...(c ? [{ type: 'delete', path: `users/${me}/shared/cycle` }, { type: 'update', path: `users/${me}/private/cycle`, data: { share: 'none', shareWith: null } }] as Op[] : [])])
    },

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
      const found = await store.get(`coaching/${id}`).catch(() => null)
      // Someone training on their own plans for themselves, and can see everything about themselves.
      const alone = id === me && !found
      const link: Data | null = alone ? { shareHealth: true, shareRecovery: true, extraRest: 0, adjustMode: 'athlete' } : id === me ? null : found
      if (!link) return null
      const [u, programs, notes, health, checkins, cycle] = await Promise.all([
        store.get(`users/${id}`), store.list(`users/${id}/programs`), alone ? null : store.get(`coachNotes/${me}/athletes/${id}`),
        link.shareHealth ? store.get(`users/${id}/private/health`) : null, link.shareRecovery ? this.checkins(id) : [], store.get(`users/${id}/shared/cycle`).catch(() => null),
      ])
      return {
        id, name: String(u?.name || link.athleteName || 'New athlete'), info: (u?.info ?? {}) as AthleteInfo, onboarded: !!u?.onboarded,
        health: health ? ({ items: health.items, notes: health.notes } as Health) : null, shareHealth: !!link.shareHealth, shareRecovery: !!link.shareRecovery,
        extraRest: Number(link.extraRest), adjustMode: link.adjustMode as 'athlete' | 'coach', notes: String(notes?.body ?? ''),
        programs: (programs as unknown as Program[]).map(p => ({ ...named(p), plan: tidyPlan(p.plan) })).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), checkins, cycle: cycle as unknown as SharedCycle | null,
      }
    },
    saveNote: (athlete: string, body: string) => store.commit([{ type: 'set', path: `coachNotes/${me}/athletes/${athlete}`, data: { body } }]),
    setOptions: (athlete: string, extraRest: number, adjustMode: string) => store.commit([{ type: 'update', path: `coaching/${athlete}`, data: { extraRest, adjustMode } }]),
    saveProgram: (athlete: string, p: Program) => store.commit([{ type: 'set', path: `users/${athlete}/programs/${p.id}`, data: clean({ name: titleCase(p.name), status: p.status, startDate: p.startDate, createdAt: p.createdAt, plan: tidyPlan(p.plan) }) }]),
    deleteDraft: (athlete: string, id: string) => store.commit([{ type: 'delete', path: `users/${athlete}/programs/${id}` }]),

    /**
     * Puts a program on the athlete's calendar. Anything started, finished,
     * skipped or in the past is left exactly as it was.
     */
    async assign(athlete: string, given: Program, start: string, today: string) {
      const p = { ...named(given), plan: tidyPlan(given.plan) }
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
      tell(athlete, await myName(), programs.some(x => x.id === p.id && x.status === 'active') ? 'program_updated' : 'program', p.name)
      return next.length
    },
    async updateWorkout(athlete: string, id: string, title: string, notes: string, date: string, prescription: Prescribed[]) {
      await store.commit([{ type: 'update', path: wPath(id, athlete), data: { title: titleCase(title), notes, date, prescription: clean(prescription) } }])
      tell(athlete, await myName(), 'workout_changed', titleCase(title))
    },
    async decide(athlete: string, id: string, approve: boolean, change: Change | null) {
      await store.commit([{ type: 'update', path: wPath(id, athlete), data: { suggestionStatus: approve ? 'used' : 'declined', ...(change ? { suggestion: change } : {}) } }])
      tell(athlete, await myName(), approve ? 'approved' : 'kept')
    },

    // ---- owner: approves coaches and hands out their codes
    askToCoach: (who: Me, name: string) => {
      const n = name.trim().slice(0, 80)
      if (!n) throw new Error('Please enter your name.')
      return store.commit([
        { type: 'set', path: `users/${me}`, data: { name: n, onboarded: who.onboarded, info: clean(who.info) } },
        { type: 'set', path: `coachRequests/${me}`, data: { name: n, createdAt: new Date() } },
      ])
    },
    cancelAskToCoach: () => store.commit([{ type: 'delete', path: `coachRequests/${me}` }]),
    coachRequests: async (): Promise<Asking[]> => (await store.list('coachRequests')).map(r => ({ id: String(r.id), name: String(r.name) })),
    async approveCoach(who: Asking, rawCode: string) {
      const code = await freeCode(rawCode)
      const had = (await store.list('roles')).some(r => r.id === who.id)
      await store.commit([
        had ? { type: 'update', path: `roles/${who.id}`, data: { coach: true } } : { type: 'set', path: `roles/${who.id}`, data: { coach: true, name: who.name } },
        { type: 'set', path: `codes/${code}`, data: { coachId: who.id, coachName: who.name } },
        { type: 'delete', path: `coachRequests/${who.id}` },
      ])
    },
    declineCoach: (id: string) => store.commit([{ type: 'delete', path: `coachRequests/${id}` }]),
    async coaches(): Promise<CoachRow[]> {
      const [roles, codes] = await Promise.all([store.list('roles'), store.list('codes')])
      return roles.filter(r => r.coach).map(r => ({ id: String(r.id), name: String(r.name ?? ''), isOwner: !!r.owner, code: String(codes.find(c => c.coachId === r.id)?.id ?? '') }))
    },
    /** Replaces a coach's code. Athletes who already joined are not affected. */
    async setCode(coach: { id: string; name: string }, raw: string) {
      const old = await codesOf(coach.id)
      if (old.includes(cleanCode(raw))) return
      const code = await freeCode(raw)
      await store.commit([...old.map((c): Op => ({ type: 'delete', path: `codes/${c}` })), { type: 'set', path: `codes/${code}`, data: { coachId: coach.id, coachName: coach.name } }])
    },
    async removeCoach(id: string) {
      await store.commit([{ type: 'update', path: `roles/${id}`, data: { coach: false } }, ...(await codesOf(id)).map((c): Op => ({ type: 'delete', path: `codes/${c}` }))])
    },
  }
}
export type Api = ReturnType<typeof createApi>
