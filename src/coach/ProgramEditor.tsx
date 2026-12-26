import { useEffect, useMemo, useState } from 'react'
import { newId, type FullWorkout } from '../api/client'
import type { AthleteDetail, Program } from '../api/types'
import type { AthleteInfo, Avoid, Equip, Pattern, Plan, Prescribed, ProgramDay } from '../training/types'
import { titleCase } from '../training/title'
import { BY_ID, EQUIPMENT, LIBRARY, MUSCLES, substitutes, usable } from '../training/library'
import { estimateMinutes, generatePlan, makeExercise, restFor, schedule } from '../training/generate'
import { addDays, setsPerMuscle } from '../training/strength'
import { Chips, Confirm, Field, Page, Pick, Section, Sheet, Stepper, Tabs, WEEKDAYS, Wait, day, go, planText, plural, rest, useAction, useApp, useLoad, useWorkouts } from '../ui/kit'

const AVOID: [Avoid, string][] = [['overhead', 'Overhead'], ['knee', 'Deep knee bending'], ['back', 'Lower back loading'], ['shoulder', 'Shoulder strain'], ['wrist', 'Wrist pressure'], ['floor', 'Getting on the floor'], ['standing', 'Standing for long']]

export function ProgramEditor({ athleteId, programId }: { athleteId: string; programId: string }) {
  const { api, today } = useApp()
  const { data: a, error, reload } = useLoad(() => api.athlete(athleteId), [api, athleteId])
  const { busy, run } = useAction()
  const [prog, setProg] = useState<Program>(), [tab, setTab] = useState('0'), [dirty, setDirty] = useState(false)
  const [assigning, setAssigning] = useState(false), [removing, setRemoving] = useState(false)

  useEffect(() => {
    if (!a || prog || programId === 'new') return
    if (!programId.startsWith('copy-')) { setProg(a.programs.find(p => p.id === programId)); return }
    const [, from, owner] = programId.split('-')
    void run(async () => {
      const src = (await api.athlete(owner))?.programs.find(p => p.id === from)
      if (src) { setProg({ ...src, id: newId(), status: 'draft', startDate: null, createdAt: new Date().toISOString(), plan: { ...src.plan, summary: ['Copied from another program. Check the weights: they were set for someone else.'] } }); setDirty(true) }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a, programId])
  useEffect(() => { if (!dirty) return; const f = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener('beforeunload', f); return () => removeEventListener('beforeunload', f) }, [dirty])

  if (!a) return <Wait error={error ?? (a === null ? 'You are not coaching this athlete.' : undefined)} />
  if (!prog) return programId === 'new' ? <Create a={a} onReady={(plan, name) => { setProg({ id: newId(), name, status: 'draft', startDate: null, createdAt: new Date().toISOString(), plan }); setDirty(true); window.scrollTo(0, 0) }} /> : <Wait />
  const { plan } = prog
  const edit = (p: Partial<Plan>) => { setProg({ ...prog, plan: { ...plan, ...p } }); setDirty(true) }
  const editDay = (i: number, d: Partial<ProgramDay>) => edit({ days: plan.days.map((x, k) => (k === i ? { ...x, ...d } : x)) })
  const di = Math.min(+tab || 0, plan.days.length - 1), d = plan.days[di]
  const save = () => run(async () => { await api.saveProgram(athleteId, prog); setDirty(false); await reload() }, prog.status === 'active' ? 'Saved. Assign it again to update their calendar.' : 'Draft saved')
  const equip = a.info.equipment ?? []
  const addDay = () => { const used = plan.days.map(x => x.weekday); edit({ days: [...plan.days, { id: newId(), title: `Day ${plan.days.length + 1}`, weekday: [1, 3, 5, 2, 4, 6, 0].find(x => !used.includes(x)) ?? 0, notes: '', exercises: [] }] }); setTab(String(plan.days.length)) }
  const empty = !plan.days.length || plan.days.some(x => !x.exercises.length)

  return <Page back={[`athlete-${athleteId}`, a.name]}>
    <Field label="Program name"><input value={prog.name} onChange={e => { setProg({ ...prog, name: e.target.value }); setDirty(true) }} /></Field>
    {plan.summary.length > 0 && <details className="note" open={prog.status === 'draft'}><summary>Why this program looks like this</summary><ul style={{ margin: 0, paddingInlineStart: 20 }}>{plan.summary.map(s => <li key={s}>{s}</li>)}</ul></details>}
    <Tabs value={tab} onChange={setTab} options={[...plan.days.map((x, i): [string, string] => [String(i), WEEKDAYS[x.weekday]]), ['weeks', 'Weeks']]} />
    {tab === 'weeks' ? <Weeks plan={plan} edit={edit} addDay={addDay} /> : d ? <>
      <div className="card stack"><Field label="Day name"><input value={d.title} onChange={e => editDay(di, { title: e.target.value })} /></Field>
        <Chips label="Weekday" options={WEEKDAYS.map((x, i) => [i, x])} value={[d.weekday]} onChange={([v]) => editDay(di, { weekday: v })} />
        <Field label="Note for this day (optional)"><textarea value={d.notes} onChange={e => editDay(di, { notes: e.target.value })} /></Field></div>
      <ExerciseList list={d.exercises} equip={equip} known={!!a.info.equipment} extraRest={a.extraRest} onChange={exercises => editDay(di, { exercises })} />
      {plan.days.length > 1 && <button className="btn danger" onClick={() => { edit({ days: plan.days.filter((_, i) => i !== di) }); setTab('0') }}>Remove this day</button>}
    </> : <button className="btn main" onClick={addDay}>Add a day</button>}

    <div className="stack"><button className="btn main big full" disabled={busy || empty || !prog.name.trim()} onClick={() => setAssigning(true)}>{prog.status === 'active' ? 'Update their calendar' : `Assign to ${a.name}`}</button>
      {empty && <p className="soft">Every day needs at least one exercise before you can assign this.</p>}
      <button className="btn full" disabled={busy || !dirty} onClick={save}>{dirty ? (prog.status === 'active' ? 'Save without updating the calendar' : 'Save as draft') : 'Saved'}</button>
      {prog.status === 'draft' && a.programs.some(p => p.id === prog.id) && <button className="btn plain danger" onClick={() => setRemoving(true)}>Delete draft</button>}</div>
    {assigning && <Assign prog={prog} a={a} onClose={() => setAssigning(false)} onDone={() => { setDirty(false); go(`athlete-${athleteId}`) }} today={today} />}
    {removing && <Confirm title="Delete this draft?" text="This cannot be undone." action="Delete draft" onClose={() => setRemoving(false)} onYes={() => run(async () => { await api.deleteDraft(athleteId, prog.id); go(`athlete-${athleteId}`) }, 'Draft deleted')} />}
  </Page>
}

function Assign({ prog, a, today, onClose, onDone }: { prog: Program; a: AthleteDetail; today: string; onClose: () => void; onDone: () => void }) {
  const { api } = useApp()
  const { busy, run } = useAction()
  const [start, setStart] = useState(prog.status === 'active' && prog.startDate ? prog.startDate : today)
  const n = schedule(prog.plan, start).filter(w => w.date >= today).length
  const other = a.programs.find(p => p.status === 'active' && p.id !== prog.id)
  return <Sheet title={`Assign to ${a.name}`} onClose={onClose}>
    {prog.status !== 'active' && <Field label="Start date"><input type="date" value={start} min={today} max={addDays(today, 365)} onChange={e => e.target.value && setStart(e.target.value)} /></Field>}
    <p>This puts {plural(n, 'workout')} on their calendar{n ? `, starting ${day(schedule(prog.plan, start).map(w => w.date).filter(x => x >= today).sort()[0], true)}` : ''}.</p>
    {(other || prog.status === 'active') && <p className="note">{other ? `It replaces the upcoming workouts from “${other.name}”.` : 'It replaces their upcoming workouts, including any you edited one by one.'} Everything they have already done stays in their history.</p>}
    <button className="btn main big full" disabled={busy || !n} onClick={async () => { if (await run(() => api.assign(a.id, prog, start, today), `${a.name} can see it now`)) onDone() }}>{prog.status === 'active' ? 'Update calendar' : 'Assign program'}</button></Sheet>
}

function Create({ a, onReady }: { a: AthleteDetail; onReady: (p: Plan, name: string) => void }) {
  const { say } = useApp()
  const first = a.info.experience
  const [info, setInfo] = useState<AthleteInfo>({ ...a.info, daysPerWeek: a.info.daysPerWeek ?? 3, minutes: a.info.minutes ?? 45 })
  const [avoid, setAvoid] = useState<Avoid[]>([]), [weeks, setWeeks] = useState<number | null>(first === 'intermediate' || first === 'advanced' ? 5 : 6)
  const make = () => {
    const plan = generatePlan({ info, health: a.health, avoid, weeks: weeks ?? 6 })
    if (plan.days.some(d => !d.exercises.length)) { say('No exercises fit those limits. Remove one and try again.'); return }
    onReady(plan, info.goals?.includes('strength') ? 'Strength Program' : 'Training Program')
  }
  return <Page title={`New Program for ${a.name}`} back={[`athlete-${a.id}`, a.name]}>
    {!a.onboarded && <p className="note warn">They have not finished their setup questions, so check these settings with them.</p>}
    {!a.shareHealth && <p className="note">{a.name} has not shared health information with you. Ask about injuries or conditions before you assign anything.</p>}
    <div className="card stack wide">
      <Chips label="Days a week" options={[1, 2, 3, 4, 5].map(n => [n, String(n)])} value={[info.daysPerWeek!]} onChange={([v]) => setInfo({ ...info, daysPerWeek: v })} />
      <Chips label="Time for each workout" options={[20, 30, 45, 60, 90].map(n => [n, `${n} min`])} value={[info.minutes!]} onChange={([v]) => setInfo({ ...info, minutes: v })} />
      <Chips many label="Equipment" options={Object.entries(EQUIPMENT) as [Equip, string][]} value={info.equipment ?? []} onChange={equipment => setInfo({ ...info, equipment })} />
      <Chips many label="Exercises to avoid (optional)" options={AVOID} value={avoid} onChange={setAvoid} />
      <Stepper label="Weeks" min={1} max={12} value={weeks} onChange={setWeeks} />
    </div>
    <button className="btn main big full" onClick={make}>Suggest a program</button>
    <button className="btn full" onClick={() => onReady({ days: [{ id: newId(), title: 'Day 1', weekday: 1, notes: '', exercises: [] }], weeks: Array.from({ length: weeks ?? 4 }, () => ({ label: 'Build', rir: 3, setChange: 0 })), autoProgress: true, summary: [] }, 'New Program')}>Build it myself</button>
  </Page>
}

function Weeks({ plan, edit, addDay }: { plan: Plan; edit: (p: Partial<Plan>) => void; addDay: () => void }) {
  const set = (i: number, p: Partial<Plan['weeks'][number]>) => edit({ weeks: plan.weeks.map((w, k) => (k === i ? { ...w, ...p } : w)) })
  const vol = useMemo(() => Object.entries(setsPerMuscle(plan.days.flatMap(d => d.exercises.map(e => ({ exId: e.exId, sets: e.sets }))))).filter(([m]) => m !== 'balance' && m !== 'mobility').sort((a, b) => b[1] - a[1]), [plan.days])
  const top = Math.max(1, ...vol.map(v => v[1]))
  return <>
    <Pick on={plan.autoProgress} onClick={() => edit({ autoProgress: !plan.autoProgress })} title="Suggest small increases" sub="When every set reaches its target with effort to spare, the next workout suggests one more rep, or 5 to 10 lb more. Otherwise it repeats last time." />
    <Section title="Weeks" side={<button className="btn small" disabled={plan.weeks.length >= 12} onClick={() => edit({ weeks: [...plan.weeks, { ...plan.weeks.at(-1)!, label: 'Build', recovery: false }] })}>Add week</button>}>
      <p className="soft">RIR means reps in reserve. A lower RIR means harder sets. Week 1 matches the numbers on each exercise, and later weeks shift from there.</p>
      {plan.weeks.map((w, i) => <div className="card stack" key={i}><div className="row between"><h3>Week {i + 1}: {titleCase(w.label)}</h3>{plan.weeks.length > 1 && <button className="btn small plain danger" onClick={() => edit({ weeks: plan.weeks.filter((_, k) => k !== i) })}>Remove</button>}</div>
        <div className="two"><Stepper label="RIR" max={5} value={w.rir} onChange={v => i === 0 ? edit({ weeks: plan.weeks.map((x, k) => k === 0 ? { ...x, rir: v ?? 3 } : x), days: plan.days.map(d => ({ ...d, exercises: d.exercises.map(e => ({ ...e, rir: Math.max(0, Math.min(5, e.rir + (v ?? 3) - w.rir)) })) })) }) : set(i, { rir: v ?? 3 })} />
          <SetChange value={w.setChange} onChange={v => set(i, { setChange: v })} /></div>
        <Pick on={!!w.recovery} title="Recovery week" sub="Easier effort and one less set" onClick={() => set(i, w.recovery ? { recovery: false, label: 'Build', rir: 3, setChange: 0 } : { recovery: true, label: 'Recovery Week', rir: 5, setChange: -1 })} /></div>)}</Section>
    <Section title="Weekly sets per muscle"><div className="card stack"><p className="soft small">Before weekly changes. Helper muscles count as half. RP Strength suggests about 6 to 16 a week for chest for most trained people; beginners grow on less.</p>
      {vol.map(([m, n]) => <div className="hbar" key={m}><span>{MUSCLES[m as keyof typeof MUSCLES]}</span><div><i style={{ width: `${(n / top) * 100}%` }} /></div><b className="num">{n}</b></div>)}</div></Section>
    {plan.days.length < 7 && <button className="btn" onClick={addDay}>Add a training day</button>}
  </>
}
const SetChange = ({ value, onChange }: { value: number; onChange: (v: number) => void }) => <div className="step"><span>Sets per exercise</span><div><button aria-label="Fewer sets" onClick={() => onChange(Math.max(-3, value - 1))}>−</button><input readOnly aria-label="Set change" value={value > 0 ? `+${value}` : value === 0 ? 'Same' : `−${-value}`} style={{ fontSize: 18 }} /><button aria-label="More sets" onClick={() => onChange(Math.min(3, value + 1))}>+</button></div></div>

function ExerciseList({ list, equip, known, extraRest, onChange }: { list: Prescribed[]; equip: Equip[]; known: boolean; extraRest: number; onChange: (l: Prescribed[]) => void }) {
  const [open, setOpen] = useState(''), [adding, setAdding] = useState(false), [replacing, setReplacing] = useState('')
  const set = (key: string, p: Partial<Prescribed>) => onChange(list.map(e => (e.key === key ? { ...e, ...p } : e)))
  const shift = (i: number, by: number) => { const l = [...list]; const [x] = l.splice(i, 1); l.splice(i + by, 0, x); onChange(l) }
  const base = list[0]?.rir ?? 3
  const missing = (e: Prescribed) => { const x = BY_ID[e.exId]; return known && x && !usable(x, equip) ? x.needs.filter(n => !equip.includes(n)).map(n => EQUIPMENT[n].toLowerCase()).join(' and ') : '' }
  return <Section title="Exercises" side={<span className="soft num">About {estimateMinutes(list, extraRest)} min</span>}>
    {list.map((e, i) => <div className="card stack" key={e.key}>
      <button className="back" style={{ color: 'inherit', textAlign: 'start', fontWeight: 400, padding: 0 }} aria-expanded={open === e.key} onClick={() => setOpen(open === e.key ? '' : e.key)}>
        <h3>{i + 1}. {e.name}</h3><span className="soft">{planText(e)}{e.weight ? `, ${e.weight} lb` : ''}, {e.rir} RIR, rest {rest(e.rest)}</span>{e.notes && <><br />“{e.notes}”</>}</button>
      {missing(e) && <p className="note warn small">They did not list: {missing(e)}.</p>}
      {open === e.key ? <>
        <div className="two"><Stepper label="Working sets" min={1} max={10} value={e.sets} onChange={v => set(e.key, { sets: v || 1 })} /><Stepper label="Warm-up sets" max={3} value={e.warmups} onChange={v => set(e.key, { warmups: v ?? 0 })} /></div>
        {e.seconds ? <Stepper label="Seconds" step={5} min={5} max={600} value={e.seconds} onChange={v => set(e.key, { seconds: v || 5 })} />
          : <div className="two"><Stepper label="Reps from" min={1} max={100} value={e.repLo} onChange={v => set(e.key, { repLo: v || 1, repHi: Math.max(e.repHi, v || 1) })} /><Stepper label="Reps to" min={1} max={100} value={e.repHi} onChange={v => set(e.key, { repHi: v || 1, repLo: Math.min(e.repLo, v || 1) })} /></div>}
        <div className="two">{!e.bodyweight && <Stepper label="Weight (lb)" step={5} empty="They pick" value={e.weight} onChange={v => set(e.key, { weight: v || null })} />}<Stepper label="RIR" max={5} value={e.rir} onChange={v => set(e.key, { rir: v ?? 3 })} /></div>
        <Stepper label="Rest (seconds)" step={15} max={900} value={e.rest} onChange={v => set(e.key, { rest: v ?? 60 })} />
        <Field label="Coaching note (optional)"><textarea value={e.notes} onChange={x => set(e.key, { notes: x.target.value })} /></Field>
        <Field label="Instructions"><textarea value={e.how} onChange={x => set(e.key, { how: x.target.value })} /></Field>
        <div className="row wrap"><button className="btn small" disabled={i === 0} onClick={() => shift(i, -1)}>Move up</button><button className="btn small" disabled={i === list.length - 1} onClick={() => shift(i, 1)}>Move down</button><button className="btn small" onClick={() => setReplacing(e.key)}>Replace</button><button className="btn small danger" onClick={() => onChange(list.filter(x => x.key !== e.key))}>Remove</button></div>
        <button className="btn full" onClick={() => setOpen('')}>Close</button></> : <button className="btn small" onClick={() => setOpen(e.key)}>Edit</button>}
    </div>)}
    <button className="btn full" onClick={() => setAdding(true)}>Add an exercise</button>
    {(adding || replacing) && <Library equip={equip} known={known} like={list.find(e => e.key === replacing)?.exId} onClose={() => { setAdding(false); setReplacing('') }} onPick={x => {
      const hi = x.compound ? 12 : 15, lo = x.compound ? 8 : 10
      const made = makeExercise(x, { sets: 3, repLo: lo, repHi: hi, rir: base, rest: restFor(x, hi) })
      if (replacing) onChange(list.map(e => (e.key === replacing ? { ...made, sets: e.sets, repLo: e.repLo, repHi: e.repHi, rir: e.rir, rest: e.rest, notes: e.notes, warmups: x.bodyweight ? 0 : e.warmups } : e)))
      else { onChange([...list, made]); setOpen(made.key) }
      setAdding(false); setReplacing('')
    }} />}
  </Section>
}

const GROUPS: [string, Pattern[]][] = [['Legs', ['squat', 'lunge', 'hinge', 'hamcurl', 'glute', 'quadiso', 'calf']], ['Push', ['hpush', 'chestiso', 'vpush', 'side', 'tricep']], ['Pull', ['vpull', 'hpull', 'rear', 'bicep']], ['Core', ['core']], ['Balance and mobility', ['balance', 'mobility']]]
function Library({ equip, known, like, onPick, onClose }: { equip: Equip[]; known: boolean; like?: string; onPick: (e: (typeof LIBRARY)[number]) => void; onClose: () => void }) {
  const [q, setQ] = useState(''), [group, setGroup] = useState(''), [all, setAll] = useState(false)
  const source = like && !q && !group ? substitutes(like, equip) : LIBRARY
  const list = source.filter(e => (all || !known || usable(e, equip)) && (!group || GROUPS.find(g => g[0] === group)![1].includes(e.pattern)) && (!q || (e.name + ' ' + e.muscles.map(m => MUSCLES[m]).join(' ')).toLowerCase().includes(q.toLowerCase())))
  const [custom, setCustom] = useState(false)
  if (custom) return <Custom name={q} onClose={onClose} onPick={onPick} />
  return <Sheet title={like ? `Replace ${BY_ID[like]?.name ?? 'exercise'}` : 'Add an exercise'} onClose={onClose}>
    <Field label="Search"><input value={q} onChange={e => setQ(e.target.value)} placeholder="Name or muscle" /></Field>
    <div className="chips">{GROUPS.map(([g]) => <button key={g} className="chip" aria-pressed={group === g} onClick={() => setGroup(group === g ? '' : g)}>{g}</button>)}</div>
    {known && <Pick on={all} onClick={() => setAll(!all)} title="Include equipment they do not have" />}
    {like && !q && !group && <p className="soft">These train the same movement.</p>}
    <div className="list">{list.map(e => <button key={e.id} onClick={() => onPick(e)}><span className="grow"><span className="strong">{e.name}</span><br /><span className="soft small">{e.muscles.map(m => MUSCLES[m]).join(', ')}</span></span>{known && !usable(e, equip) && <span className="tag">No equipment</span>}</button>)}
      <button onClick={() => setCustom(true)}><span className="strong">{q ? `Create “${q}”` : 'Create your own exercise'}</span></button></div>
  </Sheet>
}
function Custom({ name: start, onPick, onClose }: { name: string; onPick: (e: (typeof LIBRARY)[number]) => void; onClose: () => void }) {
  const [name, setName] = useState(start), [how, setHow] = useState(''), [kind, setKind] = useState<'weight' | 'body' | 'time'>('weight'), [side, setSide] = useState(false)
  const [muscle, setMuscle] = useState<keyof typeof MUSCLES>('core')
  // The id comes from the name, so the same custom exercise shares one history.
  const make = () => onPick({ id: 'custom_' + name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_'), name: name.trim(), pattern: 'core', muscles: [muscle], needs: [], level: 1, compound: true, timed: kind === 'time', perSide: side, bodyweight: kind !== 'weight', stress: [], how: how.trim() })
  return <Sheet title="Create an exercise" onClose={onClose}><Field label="Name"><input value={name} onChange={e => setName(e.target.value)} /></Field>
    <Chips label="How is it measured?" options={[['weight', 'Weight and reps'], ['body', 'Reps only'], ['time', 'Time']]} value={[kind]} onChange={([v]) => setKind(v)} />
    <Field label="Main muscle"><select value={muscle} onChange={e => setMuscle(e.target.value as typeof muscle)}>{Object.entries(MUSCLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
    <Pick on={side} onClick={() => setSide(!side)} title="Done one side at a time" />
    <Field label="Instructions (optional)"><textarea value={how} onChange={e => setHow(e.target.value)} /></Field>
    <button className="btn main full" disabled={!name.trim()} onClick={make}>Add exercise</button></Sheet>
}

/** Changes one upcoming workout without touching the rest of the program. */
export function WorkoutEditor({ athleteId, workoutId }: { athleteId: string; workoutId: string }) {
  const { api, today } = useApp()
  const { data: a, error } = useLoad(() => api.athlete(athleteId), [api, athleteId])
  const { list, error: e2 } = useWorkouts(athleteId)
  const { busy, run } = useAction()
  const [draft, setDraft] = useState<FullWorkout>()
  const live = list?.find(w => w.id === workoutId), w = draft ?? live
  if (!a || !list) return <Wait error={error ?? e2} />
  if (!w || live?.status !== 'scheduled') return <Page back={[`athlete-${athleteId}`, a.name]}><p className="card">This workout has been started or replaced, so it can no longer be changed.</p></Page>
  const set = (p: Partial<FullWorkout>) => setDraft({ ...w, ...p })
  return <Page title={w.title} back={[`athlete-${athleteId}`, a.name]}>
    <p className="note">Changes here affect this workout only.</p>
    <div className="card stack"><Field label="Workout name"><input value={w.title} onChange={e => set({ title: e.target.value })} /></Field><Field label="Date"><input type="date" min={today} value={w.date} onChange={e => e.target.value && set({ date: e.target.value })} /></Field>
      <Field label="Note for this workout (optional)"><textarea value={w.notes} onChange={e => set({ notes: e.target.value })} /></Field></div>
    <ExerciseList list={w.prescription} equip={a.info.equipment ?? []} known={!!a.info.equipment} extraRest={a.extraRest} onChange={prescription => set({ prescription })} />
    <button className="btn main big full" disabled={busy || !draft || !w.prescription.length} onClick={async () => { if (await run(() => api.updateWorkout(athleteId, w.id, w.title.trim() || 'Workout', w.notes, w.date, w.prescription), 'Workout updated')) go(`athlete-${athleteId}`) }}>Save this workout</button>
  </Page>
}
