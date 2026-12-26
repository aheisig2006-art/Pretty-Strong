import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import type { Api, FullWorkout } from '../api/client'
import type { Me } from '../api/types'
import { titleCase } from '../training/title'

// ---------------------------------------------------------------- app-wide state
export interface AppState { api: Api; me: Me; reloadMe: () => Promise<void>; say: (text: string) => void; signOut: () => void; today: string }
export const Ctx = createContext<AppState>(null!)
export const useApp = () => useContext(Ctx)

/** Moves to a screen. Screens are named in the address, so the phone's Back button works. */
export const go = (to: string) => { location.hash = to; window.scrollTo(0, 0) }
export function useRoute() {
  const [r, set] = useState(() => location.hash.slice(1))
  useEffect(() => { const f = () => set(location.hash.slice(1)); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  return r
}

export function useLoad<T>(f: () => Promise<T>, deps: unknown[]) {
  const [state, set] = useState<{ data?: T; error?: string }>({})
  const latest = useRef(0)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const reload = useCallback(async () => {
    const n = ++latest.current
    try { const data = await f(); if (n === latest.current) set({ data }) } catch (e) { if (n === latest.current) set(s => ({ ...s, error: message(e) })) }
  }, deps)
  useEffect(() => { void reload() }, [reload])
  return { ...state, reload }
}
export function useWorkouts(athlete: string) {
  const { api } = useApp()
  const [s, set] = useState<{ list?: FullWorkout[]; error?: string }>({})
  useEffect(() => { set({}); return api.watchWorkouts(athlete, list => set({ list }), e => set({ error: message(e) })) }, [api, athlete])
  return s
}

/** Checks again when the person comes back to the app, and every so often while they wait on this screen. */
export function useWhileWaiting(check: () => unknown, on = true) {
  useEffect(() => {
    if (!on) return
    const f = () => { if (!document.hidden) void check() }
    const t = setInterval(f, 20000)
    document.addEventListener('visibilitychange', f)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', f) }
  }, [check, on])
}

export function message(e: unknown) {
  const code = (e as { code?: string })?.code ?? ''
  if (code.includes('permission-denied')) return 'You do not have access to do that.'
  if (code.includes('unavailable') || !navigator.onLine) return 'No connection right now. Please try again when you have signal.'
  return e instanceof Error ? e.message : 'Something went wrong. Please try again.'
}

/** Runs something, shows a problem in plain words, and stops double taps. */
export function useAction() {
  const { say } = useApp()
  const [busy, setBusy] = useState(false)
  const run = async (f: () => Promise<unknown>, done?: string) => {
    setBusy(true)
    try { await f(); if (done) say(done); return true } catch (e) { say(message(e)); return false } finally { setBusy(false) }
  }
  return { busy, run }
}

// ---------------------------------------------------------------- pieces
const PATHS: Record<string, string> = {
  check: 'M5 13l4.5 4.5L19 7', today: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', training: 'M3 9v6M6 6v12M18 6v12M21 9v6M6 12h12', progress: 'M4 20V10M10 20V4M16 20v-7M21 20H3', recovery: 'M12 20s-8-4.6-8-10.5A4.5 4.5 0 0112 7a4.5 4.5 0 018 2.5C20 15.4 12 20 12 20z',
  profile: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 20.5c1-4 4-6 8-6s7 2 8 6', athletes: 'M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2.5 20c.6-3.6 3-5.5 6.5-5.5s5.9 1.9 6.5 5.5M16 4.5a3.5 3.5 0 010 6.5M18 14.8c2 .8 3.2 2.5 3.5 5.2', programs: 'M6 4h12v16H6zM9 9h6M9 13h6', settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9.5v-5M9 19.5v-5',
}
export const Icon = ({ name }: { name: string }) => <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[name]} /></svg>

export const Page = ({ title, back, children }: { title?: string; back?: [string, string]; children: ReactNode }) => (
  <main className="stack wide">
    {(title || back) && <div>{back && <button className="back" onClick={() => go(back[0])}>‹ {back[1]}</button>}{title && <h1>{title}</h1>}</div>}
    {children}
  </main>
)
export const Wait = ({ error }: { error?: string }) => <main><p className={error ? 'note stop' : 'soft'} role="status">{error ?? 'Loading…'}</p></main>
/** Headings are in title case. Use asIs for a person's name. */
export const Section = ({ title, side, asIs, children }: { title: string; side?: ReactNode; asIs?: boolean; children: ReactNode }) => <section className="stack"><div className="row between"><h2>{asIs ? title : titleCase(title)}</h2>{side}</div>{children}</section>
export const Field = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>

export function Pick({ on, one, onClick, title, sub }: { on: boolean; one?: boolean; onClick: () => void; title: string; sub?: string }) {
  return <button type="button" role={one ? 'radio' : 'checkbox'} aria-checked={on} className={'pick' + (one ? ' one' : '')} onClick={onClick}><i><Icon name="check" /></i><span>{title}{sub && <small>{sub}</small>}</span></button>
}
export function Chips<T extends string | number>({ label, options, value, onChange, many }: { label: string; options: [T, string][]; value: T[]; onChange: (v: T[]) => void; many?: boolean }) {
  return (
    <fieldset role={many ? 'group' : 'radiogroup'}><legend>{label}</legend><div className="chips">
      {options.map(([v, text]) => { const on = value.includes(v); return <button type="button" key={v} className="chip" role={many ? 'checkbox' : 'radio'} aria-checked={on} onClick={() => onChange(many ? (on ? value.filter(x => x !== v) : [...value, v]) : [v])}>{text}</button> })}
    </div></fieldset>
  )
}
export function Tabs({ value, options, onChange }: { value: string; options: [string, string][]; onChange: (v: string) => void }) {
  return <div className="seg" role="tablist">{options.map(([v, t]) => <button key={v} role="tab" aria-selected={v === value} onClick={() => onChange(v)}>{t}</button>)}</div>
}

/** Number box with minus and plus. Typing works too. */
export function Stepper({ label, value, onChange, step = 1, min = 0, max = 2000, empty = '' }: { label: string; value: number | null; onChange: (v: number | null) => void; step?: number; min?: number; max?: number; empty?: string }) {
  const [text, setText] = useState<string | null>(null)
  const id = useId()
  const clamp = (n: number) => Math.min(max, Math.max(min, n))
  const bump = (d: number) => { setText(null); onChange(clamp(value === null ? (d > 0 ? Math.max(min, step) : min) : value + d)) }
  return (
    <div className="step"><span><label htmlFor={id}>{label}</label></span><div>
      <button type="button" onClick={() => bump(-step)} aria-label={`Less ${label.toLowerCase()}`}>−</button>
      <input id={id} inputMode="decimal" placeholder={empty} value={text ?? value ?? ''} onFocus={e => e.target.select()}
        onChange={e => { const t = e.target.value.replace(/[^\d.]/g, ''); setText(t); const n = parseFloat(t); onChange(isFinite(n) ? clamp(n) : null) }} onBlur={() => setText(null)} />
      <button type="button" onClick={() => bump(step)} aria-label={`More ${label.toLowerCase()}`}>+</button>
    </div></div>
  )
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); return () => d?.close() }, [])
  return (
    <dialog ref={ref} aria-label={title} onCancel={e => { e.preventDefault(); onClose() }} onClick={e => { if (e.target === ref.current) onClose() }}>
      <div className="in"><div className="row between"><h2>{title}</h2><button className="btn small" onClick={onClose}>Close</button></div>{children}</div>
    </dialog>
  )
}
/** For steps that cannot be undone. */
export function Confirm({ title, text, action, onYes, onClose }: { title: string; text: string; action: string; onYes: () => void; onClose: () => void }) {
  return <Sheet title={title} onClose={onClose}><p>{text}</p><button className="btn full danger" onClick={() => { onClose(); onYes() }}>{action}</button></Sheet>
}

// ---------------------------------------------------------------- wording
export const day = (iso: string, long = false) => new Date(iso.length === 10 ? iso + 'T12:00:00' : iso).toLocaleDateString('en-US', long ? { weekday: 'long', month: 'long', day: 'numeric' } : { weekday: 'short', month: 'short', day: 'numeric' })
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, '0')}`
export const rest = (s: number) => (s < 60 ? `${s} sec` : s % 60 ? `${Math.floor(s / 60)} min ${s % 60} sec` : `${s / 60} min`)
export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
export const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`
export const height = (inches?: number) => (inches ? `${Math.floor(inches / 12)} ft ${inches % 12} in` : '')

export function result(s: { weight: number | null; reps: number | null; seconds: number | null }, perSide?: boolean) {
  const n = s.seconds ? `${s.seconds} sec` : `${s.reps ?? 0} ${s.weight ? '' : 'reps'}`.trim()
  return (s.weight ? `${s.weight} lb × ${n}` : n) + (perSide ? ' each side' : '')
}
export function planText(p: { sets: number; repLo: number; repHi: number; seconds?: number; perSide?: boolean }) {
  const r = p.seconds ? `${p.seconds} seconds` : p.repLo === p.repHi ? `${p.repLo} reps` : `${p.repLo} to ${p.repHi} reps`
  return `${plural(p.sets, 'set')} of ${r}${p.perSide ? ' each side' : ''}`
}
export const RIR_HELP = 'RIR means reps in reserve: how many more good reps you could have done when you stopped. If you did 8 and could have done 11, that is 3 RIR. A lower number means a harder set. Stopping with a few in reserve keeps your form solid and still builds strength.'
