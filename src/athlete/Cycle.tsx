import { useState } from 'react'
import { addDays, weekStart } from '../training/strength'
import { NO_CYCLE, PHASES, bleedDays, cycleDay, cycleLength, nextPeriod, sorted, type Cycle, type CycleDay, type CycleShare, type Period, type Phase } from '../training/cycle'
import { Chips, Confirm, Field, Pick, Section, Sheet, WEEKDAYS, day, useAction, useApp } from '../ui/kit'

export const phaseText = (d: CycleDay) => `${PHASES[d.phase]}${d.logged ? '' : ' (estimated)'}`

/** One line saying where she is. Shown on today's workout. */
export function PhaseLine() {
  const { me, today } = useApp()
  const d = me.cycle && cycleDay(me.cycle, today, today)
  if (!d) return null
  return <a className="phase" href="#recovery" onClick={() => window.scrollTo(0, 0)}><i className={'ph ' + d.phase} /><span><b>{PHASES[d.phase]}</b>, day {d.day}{!d.logged && ' (estimated)'}</span></a>
}

const SHARES = (coach: string): [CycleShare, string, string][] => [
  ['phase', 'My phase only', `${coach} sees a word such as “PMS Week”. Never your dates or what day you are on.`],
  ['dates', 'My phase and dates', `${coach} also sees when your last periods started and when the next one is expected.`],
  ['none', 'Nothing', `${coach} will not know you track your cycle. They still see when you choose a lighter day.`],
]

export function CycleSheet({ onClose }: { onClose: () => void }) {
  const { api, me, reloadMe, today } = useApp()
  const { busy, run } = useAction()
  const was = me.cycle ?? NO_CYCLE, first = !was.periods.length
  const [c, setC] = useState<Cycle>(() => ({ ...was, on: true, share: me.coaching ? (was.on ? was.share : 'phase') : 'none' }))
  const [rows, setRows] = useState<Period[]>(() => (first ? [{ start: '' }, { start: '' }] : sorted(was.periods).reverse()))
  const row = (i: number, p: Partial<Period>) => setRows(r => r.map((x, k) => (k === i ? { ...x, ...p } : x)))
  const save = () => run(async () => {
    const periods = [...new Map(rows.filter(r => r.start).map(r => [r.start, { start: r.start, end: r.end || null }])).values()]
    if (!periods.length) throw new Error('Add the day your last period started. Your best guess is fine.')
    if (periods.some(p => p.start > today || (p.end && (p.end < p.start || p.end > today)))) throw new Error('Check the dates. They need to be in the past, with the end after the start.')
    if (c.length && (c.length < 18 || c.length > 45)) throw new Error('Days between periods should be from 18 to 45. Leave it empty if you are not sure.')
    await api.saveCycle(me, { ...c, periods: sorted(periods).slice(-24) }, today); await reloadMe(); onClose()
  }, 'Saved')
  const coach = me.coaching?.coachName
  return <Sheet title={first ? 'Track Your Cycle' : 'Your Cycle'} onClose={onClose}>
    {first && <p>Add when your last two periods started, and the app estimates the rest. Best guesses are fine.</p>}
    {first ? <><Field label="Last period started"><input type="date" max={today} value={rows[0].start} onChange={e => row(0, { start: e.target.value })} /></Field>
      <Field label="The one before that (optional)"><input type="date" max={today} value={rows[1].start} onChange={e => row(1, { start: e.target.value })} /></Field></>
      : <div className="stack">{rows.map((r, i) => <div className="stack tight" key={i}><div className="two"><Field label="Started"><input type="date" max={today} value={r.start} onChange={e => row(i, { start: e.target.value })} /></Field><Field label="Ended"><input type="date" max={today} value={r.end ?? ''} onChange={e => row(i, { end: e.target.value || null })} /></Field></div>
        <button className="btn small plain danger" style={{ justifySelf: 'start' }} onClick={() => setRows(x => x.filter((_, k) => k !== i))}>Remove</button></div>)}
        <button className="btn" onClick={() => setRows(r => [{ start: '' }, ...r])}>Add a period</button></div>}
    <Chips label="How many days does it usually last?" options={[3, 4, 5, 6, 7].map(n => [n, String(n)])} value={c.bleed ? [c.bleed] : []} onChange={([bleed]) => setC({ ...c, bleed })} />
    <Field label="Usual days from one period to the next (optional)" hint="Count from the first day. Leave it empty if you are not sure."><input inputMode="numeric" value={c.length ?? ''} onChange={e => setC({ ...c, length: parseInt(e.target.value.replace(/\D/g, ''), 10) || undefined })} /></Field>
    {coach ? <fieldset role="radiogroup"><legend>What can {coach} see?</legend><div className="stack">{SHARES(coach).map(([v, t, s]) => <Pick key={v} one on={c.share === v} title={t} sub={s} onClick={() => setC({ ...c, share: v })} />)}</div></fieldset>
      : <p className="soft">Only you can see this. If you join a coach, nothing is shared until you choose to.</p>}
    <button className="btn main big full" disabled={busy} onClick={save}>Save</button>
  </Sheet>
}

/** Asked once. "Not for me" is remembered. */
export function CycleOffer() {
  const { api, me, reloadMe, today } = useApp()
  const { busy, run } = useAction()
  const [open, setOpen] = useState(false)
  return <div className="card stack"><h2>Track Your Cycle?</h2><p>See your phase before each workout. On rough days, one tap gives you an easier version.</p>
    <div className="row"><button className="btn" disabled={busy} onClick={() => run(async () => { await api.saveCycle(me, NO_CYCLE, today); await reloadMe() })}>Not for me</button><button className="btn main grow" onClick={() => setOpen(true)}>Set it up</button></div>
    {open && <CycleSheet onClose={() => setOpen(false)} />}</div>
}

const LETTER: Record<Phase, string> = { period: 'P', follicular: 'F', ovulation: 'O', luteal: 'L', pms: 'PMS', due: 'Due' }

export function CycleCard() {
  const { api, me, reloadMe, today } = useApp()
  const { busy, run } = useAction()
  const [editing, setEditing] = useState(false), [off, setOff] = useState(false)
  const c = me.cycle
  if (!c?.on) return <Section title="Your cycle"><div className="card stack"><p>Optional. See your phase before each workout, and ease off on the days that need it.</p><button className="btn full" onClick={() => setEditing(true)}>Track my cycle</button></div>{editing && <CycleSheet onClose={() => setEditing(false)} />}</Section>
  const d = cycleDay(c, today, today), last = sorted(c.periods).at(-1)!, next = nextPeriod(c, today)
  const begin = weekStart(addDays(today, -7)), days = Array.from({ length: 35 }, (_, i) => addDays(begin, i))
  const save = (periods: Period[], text: string) => run(async () => { await api.saveCycle(me, { ...c, periods }, today); await reloadMe() }, text)
  const open = !last.end && last.start <= today && addDays(last.start, 12) >= today
  const coach = me.coaching?.coachName
  return <Section title="Your cycle"><div className="card stack">
    {d ? <div><h3><i className={'ph ' + d.phase} /> {phaseText(d)}</h3><p className="soft">Cycle day {d.day}{next && `. Next period expected around ${day(next).split(', ')[1]}`}</p></div>
      : <p>It has been a while since your last logged period, so there is nothing to estimate from. Log the next one when it starts.</p>}
    <div className="row wrap">{open ? <button className="btn" disabled={busy} onClick={() => save(c.periods.map(p => (p.start === last.start ? { ...p, end: today } : p)), 'Logged. You can change the date under Edit.')}>My period ended today</button>
      : <button className="btn main" disabled={busy} onClick={() => save([...c.periods, { start: today }], 'Logged. You can change the date under Edit.')}>My period started today</button>}
      <button className="btn" onClick={() => setEditing(true)}>Edit</button></div>
    <div className="cal" role="table" aria-label="Five weeks of your cycle">{[1, 2, 3, 4, 5, 6, 0].map(i => <span key={i} className="soft small">{WEEKDAYS[i]}</span>)}
      {days.map(x => { const p = cycleDay(c, x, today); return <div key={x} title={p ? phaseText(p) : ''} aria-label={`${day(x)}${p ? ', ' + phaseText(p) : ''}`} className={(p ? p.phase : '') + (p?.logged ? ' logged' : '') + (x === today ? ' now' : '')}><b>{+x.slice(8)}</b><small>{p ? LETTER[p.phase] : ''}</small></div> })}</div>
    <div className="legend">{(['period', 'follicular', 'ovulation', 'luteal', 'pms'] as Phase[]).map(p => <span key={p}><i className={'ph ' + p} />{LETTER[p]}{p === 'pms' ? '' : `: ${PHASES[p]}`}</span>)}</div>
    <p className="soft small">Filled days are ones you logged. Outlined days are estimates from a {cycleLength(c)}-day cycle and {bleedDays(c)}-day period, so they can be off. Ovulation is a guess, so do not use this for birth control or to plan a pregnancy.</p>
    {coach && <p className="small">{c.share === 'none' ? `${coach} cannot see this.` : c.share === 'phase' ? `${coach} sees only the name of your phase, never your dates.` : `${coach} sees your phase and dates.`} <button className="back" style={{ minHeight: 0 }} onClick={() => setEditing(true)}>Change</button></p>}
    <button className="btn plain danger" onClick={() => setOff(true)}>Stop tracking</button>
    {editing && <CycleSheet onClose={() => setEditing(false)} />}
    {off && <Confirm title="Stop Tracking Your Cycle?" text="Your dates will be deleted, and your coach will no longer see anything about your cycle. This cannot be undone." action="Stop and delete my dates" onClose={() => setOff(false)} onYes={() => run(async () => { await api.deleteCycle(); await reloadMe() }, 'Cycle tracking is off')} />}
  </div></Section>
}
