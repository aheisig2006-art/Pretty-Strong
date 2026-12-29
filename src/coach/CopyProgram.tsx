import { useEffect, useMemo, useState } from 'react'
import { newId } from '../api/client'
import type { AthleteDetail, Program } from '../api/types'
import type { Plan, Prescribed } from '../training/types'
import { addDays } from '../training/strength'
import { estimateMinutes, schedule } from '../training/generate'
import { BY_ID, EQUIPMENT, usable } from '../training/library'
import { READY } from '../training/ready'
import { Field, Page, Pick, Section, WEEKDAYS, Wait, day, go, message, planText, plural, useAction, useApp, useLoad } from '../ui/kit'

/** Typed weights: athlete, then row, then the text as typed. Empty means they pick a comfortable weight. */
type Weights = Record<string, Record<string, string>>
interface Row { id: string; p: Prescribed; days: number[] }

const rowId = (p: Prescribed) => [p.exId, p.sets, p.repLo, p.repHi, p.seconds, p.rir, p.weight].join('|')
const and = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`)

/** One row for each exercise that takes a weight. An exercise planned the same way on two days is one row. */
export function weightRows(plan: Plan): Row[] {
  const rows = new Map<string, Row>()
  for (const d of plan.days) for (const p of d.exercises) {
    if (p.bodyweight) continue
    const id = rowId(p), had = rows.get(id)
    if (had) had.days.push(d.weekday); else rows.set(id, { id, p, days: [d.weekday] })
  }
  return [...rows.values()]
}

/** A separate copy of the plan with these weights in it. The one it came from is never touched. */
export function withWeights(plan: Plan, typed: Record<string, string>): Plan {
  const copy = structuredClone(plan)
  for (const d of copy.days) for (const p of d.exercises) if (!p.bodyweight) { const n = parseFloat(typed[rowId(p)] ?? ''); p.weight = n > 0 ? Math.min(n, 2000) : null }
  return copy
}

function WeightList({ rows, people, from, weights, onChange }: { rows: Row[]; people: { id: string; name: string }[]; from?: string; weights: Weights; onChange: (w: Weights) => void }) {
  return <div className="list">{rows.map(({ id, p, days }) => <div key={id} className="weights"><div><span className="strong">{p.name}</span><br />
    <span className="soft small">{days.map(d => WEEKDAYS[d]).join(', ')}: {planText(p)}{from && `. ${from}: ${p.weight ? `${p.weight} lb` : 'no weight set'}`}</span></div>
    <div className="cells">{people.map(a => <label key={a.id}><span className="small">{people.length > 1 || from ? a.name : 'Weight'} (lb)</span>
      <input inputMode="decimal" placeholder="Their pick" aria-label={`${p.name}, ${a.name}, pounds`} value={weights[a.id]?.[id] ?? ''} onFocus={e => e.target.select()}
        onChange={e => onChange({ ...weights, [a.id]: { ...weights[a.id], [id]: e.target.value.replace(/[^\d.]/g, '') } })} /></label>)}</div></div>)}</div>
}

const asTyped = (rows: Row[]) => Object.fromEntries(rows.map(r => [r.id, r.p.weight ? String(r.p.weight) : '']))
function useUnsaved(on: boolean) {
  useEffect(() => { if (!on) return; const f = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener('beforeunload', f); return () => removeEventListener('beforeunload', f) }, [on])
}

/** Equipment the program needs that they did not list. */
function lacks(a: AthleteDetail, plan: Plan) {
  const has = a.info.equipment
  if (!has) return ''
  const no = new Set(plan.days.flatMap(d => d.exercises).flatMap(e => { const x = BY_ID[e.exId]; return x && !usable(x, has) ? x.needs.filter(n => !has.includes(n)) : [] }))
  return no.size ? `did not list ${and([...no].map(n => EQUIPMENT[n].toLowerCase()))}` : ''
}

/** Gives one athlete's program, or a ready-made one (athleteId "ready"), to others, with everyone's weights on one screen. */
export function CopyProgram({ athleteId, programId }: { athleteId: string; programId: string }) {
  const { api, today, say } = useApp()
  const { data, error } = useLoad(async () => (await Promise.all((await api.athletes(today)).map(r => api.athlete(r.id)))).filter((a): a is AthleteDetail => !!a), [api, today])
  const [picked, setPicked] = useState<string[]>([]), [step, setStep] = useState<'who' | 'weights'>('who')
  const [weights, setWeights] = useState<Weights>({}), [start, setStart] = useState(today), [notes, setNotes] = useState(false)
  const [done, setDone] = useState<string[]>([]), [busy, setBusy] = useState(false), [bad, setBad] = useState('')
  // Each copy keeps its id, so trying again after a lost connection never makes a second one.
  const [ids] = useState<Record<string, string>>({})
  const [ready] = useState(() => { const r = athleteId === 'ready' && READY.find(x => x.id === programId); return r ? { name: r.name, plan: r.plan() } : undefined })
  const owner = data?.find(a => a.id === athleteId), src = ready ?? owner?.programs.find(p => p.id === programId)
  const rows = useMemo(() => (src ? weightRows(src.plan) : []), [src])
  useUnsaved(step === 'weights' && !busy)
  if (!data) return <Wait error={error} />
  if (!src) return <Page back={['programs', 'Programs']}><p className="card">That program is no longer there.</p></Page>
  const others = data.filter(a => a.id !== athleteId), people = others.filter(a => picked.includes(a.id)), left = people.filter(a => !done.includes(a.id))
  const written = src.plan.days.flatMap(d => [d.notes, ...d.exercises.map(e => e.notes)]).filter(Boolean)
  const replaced = left.filter(a => a.programs.some(p => p.status === 'active'))

  const give = async (assign: boolean) => {
    setBusy(true); setBad('')
    const names: string[] = []
    for (const a of left) {
      try {
        const plan = withWeights(src.plan, weights[a.id] ?? {})
        // The reasons behind the first plan can mention that athlete's health, so they stay behind.
        plan.summary = []
        if (!notes) for (const d of plan.days) { d.notes = ''; for (const e of d.exercises) e.notes = '' }
        const copy: Program = { id: (ids[a.id] ??= newId()), name: src.name, status: 'draft', startDate: null, createdAt: new Date().toISOString(), plan }
        if (assign) await api.assign(a.id, copy, start, today); else await api.saveProgram(a.id, copy)
        names.push(a.name); setDone(d => [...d, a.id])
      } catch (e) { setBad(`${names.length ? `${and(names)} ${names.length > 1 ? 'are' : 'is'} done. ` : ''}${a.name}'s copy did not save. ${message(e)}`); setBusy(false); return }
    }
    say(assign ? `${and(people.map(a => a.name))} can see it now` : 'Saved as drafts')
    go(people.length === 1 ? `athlete-${people[0].id}` : 'athletes')
  }

  if (step === 'who') return <Page title={owner ? 'Copy to Others' : src.name} back={owner ? [`athlete-${athleteId}`, owner.name] : ['programs', 'Programs']}>
    <p className="soft">{owner && `${owner.name}'s ${src.name}: `}{plural(src.plan.days.length, 'day')} a week, {plural(src.plan.weeks.length, 'week')}. Each person gets a separate copy{owner ? `, and ${owner.name}'s does not change` : ' you can change'}.</p>
    {!owner && src.plan.days.map(d => <details key={d.id} className="card"><summary>{d.title}, about {estimateMinutes(d.exercises)} min</summary><ul style={{ margin: 0, paddingInlineStart: 20 }}>{d.exercises.map(e => <li key={e.key}>{e.name}: {planText(e)}</li>)}</ul></details>)}
    {!owner && <h2>Who Gets It?</h2>}
    {others.length ? <div className="stack">{others.map(a => {
      const has = a.programs.find(p => p.status === 'active')
      return <Pick key={a.id} on={picked.includes(a.id)} title={a.name} onClick={() => setPicked(picked.includes(a.id) ? picked.filter(x => x !== a.id) : [...picked, a.id])}
        sub={[has ? `Now on ${has.name}` : 'No program yet', !a.shareHealth ? 'has not shared health information' : a.health?.items.length ? 'reported health information, see About' : '', lacks(a, src.plan)].filter(Boolean).join(', ')} />
    })}</div> : <p className="card">{owner ? 'You need at least one more athlete to copy this to.' : 'Add an athlete first, then you can give this to them.'}</p>}
    <button className="btn main big full" disabled={!people.length} onClick={() => { setStep('weights'); window.scrollTo(0, 0) }}>Next: Weights</button>
  </Page>

  return <Page title="Set Their Weights">
    <button className="back" disabled={busy || done.length > 0} onClick={() => setStep('who')}>‹ Change who gets it</button>
    <p className="soft">Leave a box empty and they pick a comfortable weight the first time.</p>
    {rows.some(r => r.p.weight) && <div className="row wrap">{left.map(a => <button key={a.id} className="btn small" onClick={() => setWeights({ ...weights, [a.id]: asTyped(rows) })}>{a.name}: same as {owner?.name}</button>)}</div>}
    {rows.length ? <WeightList rows={rows} people={left} from={owner?.name} weights={weights} onChange={setWeights} /> : <p className="card">Nothing in this program needs a weight.</p>}
    <div className="card stack"><Field label="Start date"><input type="date" value={start} min={today} max={addDays(today, 365)} onChange={e => e.target.value && setStart(e.target.value)} /></Field>
      <p className="soft">First workout: {day(schedule(src.plan, start).map(w => w.date).sort()[0] ?? start, true)}.</p>
      {written.length > 0 && <Pick on={notes} onClick={() => setNotes(!notes)} title="Copy my notes too" sub={`You wrote these for ${owner?.name}: ${written.slice(0, 3).map(n => `“${n.slice(0, 60)}”`).join(', ')}${written.length > 3 ? ` and ${written.length - 3} more` : ''}`} />}
      {replaced.length > 0 && <p className="note">This replaces the upcoming workouts for {and(replaced.map(a => a.name))}. What they have already done stays in their history.</p>}</div>
    {bad && <p className="note stop" role="alert">{bad}</p>}
    <button className="btn main big full" disabled={busy || !left.length} onClick={() => void give(true)}>{busy ? 'Saving…' : `Give It to ${and(left.map(a => a.name))}`}</button>
    <button className="btn full" disabled={busy || !left.length} onClick={() => void give(false)}>Save as drafts for now</button>
  </Page>
}

/** Every weight in one athlete's program, without opening each exercise. */
export function EditWeights({ athleteId, programId }: { athleteId: string; programId: string }) {
  const { api, today } = useApp()
  const { busy, run } = useAction()
  const { data: a, error } = useLoad(() => api.athlete(athleteId), [api, athleteId])
  const [typed, setTyped] = useState<Weights>()
  const prog = a?.programs.find(p => p.id === programId), rows = useMemo(() => (prog ? weightRows(prog.plan) : []), [prog])
  useUnsaved(!!typed && !busy)
  if (!a || !prog) return a === undefined ? <Wait error={error} /> : <Page back={['athletes', 'Athletes']}><p className="card">That program is no longer there.</p></Page>
  const live = prog.status === 'active' && !!prog.startDate, weights = typed ?? { [a.id]: asTyped(rows) }
  const save = async () => {
    const next = { ...prog, plan: withWeights(prog.plan, weights[a.id]) }
    if (await run(async () => { if (live) await api.assign(a.id, next, prog.startDate!, today); else await api.saveProgram(a.id, next) }, 'Weights saved')) go(`athlete-${a.id}`)
  }
  return <Page title={`${a.name}'s Weights`} back={[`athlete-${a.id}`, a.name]}>
    {rows.length ? <Section title={prog.name}><WeightList rows={rows} people={[a]} weights={weights} onChange={setTyped} /></Section> : <p className="card">Nothing in this program needs a weight.</p>}
    {live && <p className="note">This updates the workouts still to come, including any you edited one by one. Finished workouts stay as they are.</p>}
    <button className="btn main big full" disabled={busy || !typed} onClick={() => void save()}>Save Weights</button>
  </Page>
}
