import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { newId, type FullWorkout } from '../api/client'
import type { AthleteDetail, Program } from '../api/types'
import type { AthleteInfo, Avoid, Equip, Pattern, Plan, Prescribed, ProgramDay, Style } from '../training/types'
import { titleCase } from '../training/title'
import { BY_ID, EQUIPMENT, LIBRARY, MUSCLES, substitutes, usable } from '../training/library'
import { estimateMinutes, generatePlan, healthEffects, makeExercise, restFor, schedule } from '../training/generate'
import { parseFile, parseProgram, type Imported } from '../training/importer'
import { addDays, setsPerMuscle } from '../training/strength'
import { Chips, Confirm, Field, Page, Pick, Section, Sheet, Stepper, Tabs, WEEKDAYS, Wait, day, go, message, planText, plural, rest, useAction, useApp, useLoad, useWorkouts } from '../ui/kit'

const AVOID: [Avoid, string][] = [['overhead', 'Overhead'], ['knee', 'Deep knee bending'], ['back', 'Lower back loading'], ['shoulder', 'Shoulder strain'], ['wrist', 'Wrist pressure'], ['floor', 'Getting on the floor'], ['standing', 'Standing for long']]

/** Coaches use this for an athlete. Someone without a coach uses it for themselves. */
export function ProgramEditor({ athleteId, programId }: { athleteId: string; programId: string }) {
  const { api, me, today } = useApp()
  const self = athleteId === me.id
  const home = self ? 'training' : `athlete-${athleteId}`
  const { data: a, error, reload } = useLoad(() => api.athlete(athleteId), [api, athleteId])
  const { busy, run } = useAction()
  const [prog, setProg] = useState<Program>(), [tab, setTab] = useState('0'), [dirty, setDirty] = useState(false)
  const [assigning, setAssigning] = useState(false), [preview, setPreview] = useState(false), [removing, setRemoving] = useState(false)

  useEffect(() => {
    if (!a || prog || programId === 'new' || programId === 'upload') return
    if (programId === 'own') { setProg(blank(4, new Date(today + 'T12:00:00').getDay())); return }
    setProg(a.programs.find(p => p.id === programId))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a, programId])
  useEffect(() => { if (!dirty) return; const f = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener('beforeunload', f); return () => removeEventListener('beforeunload', f) }, [dirty])

  if (a === null) return <Page back={self ? ['today', 'Today'] : ['athletes', 'Athletes']}><p className="card">{self ? 'Your coach plans your training now. Ask them if you want something changed.' : 'You are not coaching this athlete.'}</p></Page>
  if (!a) return <Wait error={error} />
  const ready = (plan: Plan, name: string) => { setProg({ id: newId(), name, status: 'draft', startDate: null, createdAt: new Date().toISOString(), plan }); setDirty(true); setPreview(self); window.scrollTo(0, 0) }
  if (!prog && programId === 'upload') return <Upload a={a} self={self} onReady={ready} />
  if (!prog) return programId !== 'new' ? <Wait /> : self ? <CreateOwn a={a} onReady={ready} /> : <Create a={a} onReady={ready} />
  const assign = assigning && <Assign prog={prog} a={a} self={self} onClose={() => setAssigning(false)} onDone={() => { setDirty(false); go(self ? 'today' : home) }} today={today} />
  if (preview) return <Preview prog={prog} imported={programId === 'upload'} onStart={() => setAssigning(true)} onChange={() => { setPreview(false); window.scrollTo(0, 0) }}>{assign}</Preview>
  const { plan } = prog
  const edit = (p: Partial<Plan>) => { setProg({ ...prog, plan: { ...plan, ...p } }); setDirty(true) }
  const editDay = (i: number, d: Partial<ProgramDay>) => edit({ days: plan.days.map((x, k) => (k === i ? { ...x, ...d } : x)) })
  const di = Math.min(+tab || 0, plan.days.length - 1), d = plan.days[di]
  const save = () => run(async () => { await api.saveProgram(athleteId, prog); setDirty(false); await reload() }, prog.status === 'active' ? `Saved. ${self ? 'Your' : 'Their'} calendar has not changed yet.` : 'Draft saved')
  const equip = a.info.equipment ?? []
  const addDay = () => { const used = plan.days.map(x => x.weekday); edit({ days: [...plan.days, { id: newId(), title: `Day ${plan.days.length + 1}`, weekday: [1, 3, 5, 2, 4, 6, 0].find(x => !used.includes(x)) ?? 0, notes: '', exercises: [] }] }); setTab(String(plan.days.length)) }
  const empty = !plan.days.length || plan.days.some(x => !x.exercises.length)

  return <Page back={[home, self ? 'Training' : a.name]}>
    <Field label="Program name"><input value={prog.name} onChange={e => { setProg({ ...prog, name: e.target.value }); setDirty(true) }} /></Field>
    {plan.summary.length > 0 && <details className="note" open={prog.status === 'draft'}><summary>Why this program looks like this</summary><ul style={{ margin: 0, paddingInlineStart: 20 }}>{plan.summary.map(s => <li key={s}>{s}</li>)}</ul></details>}
    <Tabs value={tab} onChange={setTab} options={[...plan.days.map((x, i): [string, string] => [String(i), WEEKDAYS[x.weekday]]), ['weeks', 'Weeks']]} />
    {tab === 'weeks' ? <Weeks plan={plan} edit={edit} addDay={addDay} /> : d ? <>
      <div className="card stack"><Field label="Day name"><input value={d.title} onChange={e => editDay(di, { title: e.target.value })} /></Field>
        <Chips label="Weekday" options={WEEKDAYS.map((x, i) => [i, x])} value={[d.weekday]} onChange={([v]) => editDay(di, { weekday: v })} />
        <Field label="Note for this day (optional)"><textarea value={d.notes} onChange={e => editDay(di, { notes: e.target.value })} /></Field></div>
      <ExerciseList self={self} list={d.exercises} equip={equip} known={!!a.info.equipment} extraRest={a.extraRest} onChange={exercises => editDay(di, { exercises })} />
      {plan.days.length > 1 && <button className="btn danger" onClick={() => { edit({ days: plan.days.filter((_, i) => i !== di) }); setTab('0') }}>Remove this day</button>}
    </> : <button className="btn main" onClick={addDay}>Add a day</button>}

    <div className="stack"><button className="btn main big full" disabled={busy || empty || !prog.name.trim()} onClick={() => setAssigning(true)}>{prog.status === 'active' ? `Update ${self ? 'my' : 'their'} calendar` : self ? 'Start This Program' : `Assign to ${a.name}`}</button>
      {empty && <p className="soft">Every day needs at least one exercise before you can {self ? 'start' : 'assign'} this.</p>}
      <button className="btn full" disabled={busy || !dirty} onClick={save}>{dirty ? (prog.status === 'active' ? 'Save without updating the calendar' : 'Save as draft') : 'Saved'}</button>
      {prog.status === 'draft' && a.programs.some(p => p.id === prog.id) && <button className="btn plain danger" onClick={() => setRemoving(true)}>Delete draft</button>}</div>
    {assign}
    {removing && <Confirm title="Delete this draft?" text="This cannot be undone." action="Delete draft" onClose={() => setRemoving(false)} onYes={() => run(async () => { await api.deleteDraft(athleteId, prog.id); go(home) }, 'Draft deleted')} />}
  </Page>
}

function Assign({ prog, a, self, today, onClose, onDone }: { prog: Program; a: AthleteDetail; self: boolean; today: string; onClose: () => void; onDone: () => void }) {
  const { api } = useApp()
  const { busy, run } = useAction()
  const [start, setStart] = useState(prog.status === 'active' && prog.startDate ? prog.startDate : today)
  const n = schedule(prog.plan, start).filter(w => w.date >= today).length
  const other = a.programs.find(p => p.status === 'active' && p.id !== prog.id)
  return <Sheet title={self ? 'Put It on My Calendar' : `Assign to ${a.name}`} onClose={onClose}>
    {prog.status !== 'active' && <Field label="Start date"><input type="date" value={start} min={today} max={addDays(today, 365)} onChange={e => e.target.value && setStart(e.target.value)} /></Field>}
    <p>This puts {plural(n, 'workout')} on {self ? 'your' : 'their'} calendar{n ? `, starting ${day(schedule(prog.plan, start).map(w => w.date).filter(x => x >= today).sort()[0], true)}` : ''}.</p>
    {(other || prog.status === 'active') && <p className="note">{other ? `It replaces the upcoming workouts from “${other.name}”.` : `It replaces ${self ? 'your' : 'their'} upcoming workouts, including any you edited one by one.`} Everything {self ? 'you' : 'they'} have already done stays in {self ? 'your' : 'their'} history.</p>}
    <button className="btn main big full" disabled={busy || !n} onClick={async () => { if (await run(() => api.assign(a.id, prog, start, today), self ? 'Your workouts are ready' : `${a.name} can see it now`)) onDone() }}>{prog.status === 'active' ? 'Update calendar' : self ? 'Start' : 'Assign program'}</button></Sheet>
}

const NOTHING_FITS = 'No exercises fit those limits. Remove one and try again.'
const STYLES: [Style, string, string, string][] = [
  ['strength', 'Strength', 'Heavier weights and fewer reps on the big lifts', 'Strength Program'],
  ['hypertrophy', 'Hypertrophy', 'Build muscle with more reps and more variety', 'Hypertrophy Program'],
  ['general', 'General Fitness', 'Simple full-body training that follows their goals', 'Training Program'],
]
const nameFor = (style: Style) => STYLES.find(s => s[0] === style)![3]
const styleFor = (info: AthleteInfo): Style => (info.goals?.some(g => g === 'strength') ? 'strength' : info.goals?.some(g => g === 'muscle' || g === 'physique') ? 'hypertrophy' : 'general')
const StyleChoice = ({ value, onChange, self }: { value: Style; onChange: (s: Style) => void; self?: boolean }) => <fieldset role="radiogroup" className="stack"><legend>What kind of program?</legend>
  {STYLES.map(([k, name, sub]) => <Pick key={k} one on={value === k} onClick={() => onChange(k)} title={name} sub={self ? sub.replace('their', 'your') : sub} />)}</fieldset>
const blank = (weeks: number, weekday: number): Program => ({
  id: newId(), name: 'My Program', status: 'draft', startDate: null, createdAt: new Date().toISOString(),
  plan: { days: [{ id: newId(), title: 'Day 1', weekday, notes: '', exercises: [] }], weeks: Array.from({ length: weeks }, () => ({ label: 'Build', rir: 3, setChange: 0 })), autoProgress: true, summary: [] },
})

const Basics = ({ info, setInfo }: { info: AthleteInfo; setInfo: (i: AthleteInfo) => void }) => <>
  <Chips label="Days a week" options={[1, 2, 3, 4, 5].map(n => [n, String(n)])} value={[info.daysPerWeek!]} onChange={([v]) => setInfo({ ...info, daysPerWeek: v })} />
  <Chips label="Time for each workout" options={[20, 30, 45, 60, 90].map(n => [n, `${n} min`])} value={[info.minutes!]} onChange={([v]) => setInfo({ ...info, minutes: v })} />
  <Chips many label="Equipment" options={Object.entries(EQUIPMENT) as [Equip, string][]} value={info.equipment ?? []} onChange={equipment => setInfo({ ...info, equipment })} />
</>

/**
 * For someone with no coach. Nobody else reads their health answers here, so the
 * two things a coach would ask first are asked out loud before a plan is made.
 */
function CreateOwn({ a, onReady }: { a: AthleteDetail; onReady: (p: Plan, name: string) => void }) {
  const { say } = useApp()
  const [info, setInfo] = useState<AthleteInfo>({ ...a.info, daysPerWeek: a.info.daysPerWeek ?? 3, minutes: a.info.minutes ?? 45 })
  const [style, setStyle] = useState(() => styleFor(a.info))
  const [changing, setChanging] = useState(false), [avoid, setAvoid] = useState<Avoid[]>([]), [fine, setFine] = useState(false), [cleared, setCleared] = useState(false)
  const has = (k: string) => !!a.health?.items.some(i => i.key === k)
  const doctor = has('pots') || has('dizziness') || has('heart_rate') || has('anemia'), body = healthEffects(a.health).joints || has('other') || !!a.health?.notes
  const ready = (!doctor || cleared) && (!body || fine || avoid.length > 0)
  const make = () => {
    const plan = generatePlan({ info, health: a.health, avoid, self: true, style })
    if (plan.days.some(d => !d.exercises.length)) say(NOTHING_FITS); else onReady(plan, nameFor(style))
  }
  return <Page title="Make My Program" back={['today', 'Today']}>
    <div className="card"><StyleChoice self value={style} onChange={setStyle} /></div>
    <div className="card stack"><p>{plural(info.daysPerWeek!, 'day')} a week, {info.minutes} minutes each, {info.equipment?.length ? `using ${info.equipment.length > 5 ? 'a full gym' : info.equipment.map(e => EQUIPMENT[e].toLowerCase()).join(', ')}` : 'with no equipment'}.</p>
      {changing ? <Basics info={info} setInfo={setInfo} /> : <button className="btn" onClick={() => setChanging(true)}>Change</button>}</div>
    <div className="card stack"><h2>Does Anything Bother You?</h2>
      <p className="soft">{body ? 'You told us about an injury, a limit or something else. The app cannot read your notes, so tap what to leave out.' : 'Tap anything that hurts or that you were told to avoid.'}</p>
      <Chips many label="Leave out" options={AVOID} value={avoid} onChange={v => { setAvoid(v); setFine(false) }} />
      {body && <Pick on={fine} onClick={() => { setFine(!fine); setAvoid([]) }} title="None of these bother me" />}</div>
    {doctor && <div className="note warn stack"><p>You told us about dizziness, your heart rate, POTS or low iron. Ask your doctor before you start.</p>
      <Pick on={cleared} onClick={() => setCleared(!cleared)} title="My doctor says strength training is OK for me" /></div>}
    <button className="btn main big full" disabled={!ready} onClick={make}>Make My Program</button>
    <button className="btn full" onClick={() => go('plan-own')}>I'll Build My Own</button>
    <button className="btn full" onClick={() => go('plan-upload')}>Upload One I've Been Doing</button>
  </Page>
}

/** What was made, in plain words, with one button to start. The full editor is a tap away. */
function Preview({ prog, imported, onStart, onChange, children }: { prog: Program; imported: boolean; onStart: () => void; onChange: () => void; children: ReactNode }) {
  const { plan } = prog
  const about = plan.summary.length > 0 && <details className="note" open={imported}><summary>{imported ? 'Good to Know' : 'Why this program looks like this'}</summary><ul style={{ margin: 0, paddingInlineStart: 20 }}>{plan.summary.map(s => <li key={s}>{s}</li>)}</ul></details>
  return <Page title={imported ? 'Does This Look Right?' : `Your ${prog.name}`} back={['today', 'Today']}>
    <p className="soft">{plural(plan.weeks.length, 'week')}, {plural(plan.days.length, 'day')} a week. You can change anything, now or later.</p>
    {imported && about}
    <button className="btn main big full" onClick={onStart}>Start This Program</button>
    <button className="btn full" onClick={onChange}>Change something</button>
    {plan.days.map(d => <Section key={d.id} title={`${WEEKDAYS[d.weekday]}: ${d.title}`} side={<span className="soft num">About {estimateMinutes(d.exercises)} min</span>}>
      <div className="list">{d.exercises.map(e => <div key={e.key}><span><span className="strong">{e.name}</span><br /><span className="soft">{planText(e)}{e.weight ? `, ${e.weight} lb` : ''}</span></span></div>)}</div></Section>)}
    {!imported && about}
    {children}
  </Page>
}

/** For a program someone already follows, typed, pasted, in a file, or from The System. */
function Upload({ a, self, onReady }: { a: AthleteDetail; self: boolean; onReady: (p: Plan, name: string) => void }) {
  const [text, setText] = useState(''), [bad, setBad] = useState(''), [reading, setReading] = useState(false)
  const read = async (get: () => Imported | Promise<Imported>) => {
    setBad(''); setReading(true)
    try { const { plan, name } = await get(); onReady(plan, name) } catch (e) { setBad(message(e)) } finally { setReading(false) }
  }
  return <Page title="Upload a Program" back={self ? ['training', 'Training'] : [`athlete-${a.id}`, a.name]}>
    <div className="card stack"><Field label="Type or paste one week"><textarea rows={9} value={text} onChange={e => setText(e.target.value)} placeholder={'Monday: Legs\nLeg Press 3x10\nLeg Curl 3x12\n\nThursday: Upper Body\nBench Press 3x8 at 65 lb'} /></Field>
      <button className="btn main big full" disabled={reading || !text.trim()} onClick={() => read(() => parseProgram(text))}>Read My Program</button></div>
    {bad && <p className="note stop" role="alert">{bad}</p>}
    <div className="card stack"><h2>Or Use a File</h2><p className="soft">A PDF, a text file, or a backup from The System. For Word or Excel, copy it and paste it above.</p>
      <label className="btn full">{reading ? 'Reading…' : 'Choose a File'}<input type="file" className="hide" accept=".pdf,.txt,.csv,.tsv,.json,.md,application/pdf,application/json,text/plain,text/csv" disabled={reading} onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void read(() => parseFile(f)) }} /></label>
      <details><summary>Using The System?</summary><p>In The System, open Profile, scroll to Backup and tap <b>Export backup</b>. Then choose that file here. It brings over this week's program and your last weights. Nothing changes in The System.</p></details></div>
  </Page>
}

function Create({ a, onReady }: { a: AthleteDetail; onReady: (p: Plan, name: string) => void }) {
  const { say } = useApp()
  const first = a.info.experience
  const [style, setStyle] = useState(() => styleFor(a.info))
  const [info, setInfo] = useState<AthleteInfo>({ ...a.info, daysPerWeek: a.info.daysPerWeek ?? 3, minutes: a.info.minutes ?? 45 })
  const [avoid, setAvoid] = useState<Avoid[]>([]), [weeks, setWeeks] = useState<number | null>(first === 'intermediate' || first === 'advanced' ? 5 : 6)
  const make = () => {
    const plan = generatePlan({ info, health: a.health, avoid, weeks: weeks ?? 6, style })
    if (plan.days.some(d => !d.exercises.length)) say(NOTHING_FITS); else onReady(plan, nameFor(style))
  }
  return <Page title={`New Program for ${a.name}`} back={[`athlete-${a.id}`, a.name]}>
    {!a.onboarded && <p className="note warn">They have not finished their setup questions, so check these settings with them.</p>}
    {!a.shareHealth && <p className="note">{a.name} has not shared health information with you. Ask about injuries or conditions before you assign anything.</p>}
    <div className="card"><StyleChoice value={style} onChange={setStyle} /></div>
    <div className="card stack wide">
      <Basics info={info} setInfo={setInfo} />
      <Chips many label="Exercises to avoid (optional)" options={AVOID} value={avoid} onChange={setAvoid} />
      <Stepper label="Weeks" min={1} max={12} value={weeks} onChange={setWeeks} />
    </div>
    <button className="btn main big full" onClick={make}>Suggest a program</button>
    <button className="btn full" onClick={() => onReady(blank(weeks ?? 4, 1).plan, 'New Program')}>Custom: Build It Myself</button>
    <button className="btn full" onClick={() => go(`program-${a.id}-upload`)}>Upload a program</button>
  </Page>
}

function Weeks({ plan, edit, addDay }: { plan: Plan; edit: (p: Partial<Plan>) => void; addDay: () => void }) {
  const set = (i: number, p: Partial<Plan['weeks'][number]>) => edit({ weeks: plan.weeks.map((w, k) => (k === i ? { ...w, ...p } : w)) })
  const vol = useMemo(() => Object.entries(setsPerMuscle(plan.days.flatMap(d => d.exercises.map(e => ({ exId: e.exId, sets: e.sets, muscles: e.muscles }))))).filter(([m]) => m !== 'balance' && m !== 'mobility').sort((a, b) => b[1] - a[1]), [plan.days])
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

function ExerciseList({ self, list, equip, known, extraRest, onChange }: { self: boolean; list: Prescribed[]; equip: Equip[]; known: boolean; extraRest: number; onChange: (l: Prescribed[]) => void }) {
  const [open, setOpen] = useState(''), [adding, setAdding] = useState(false), [replacing, setReplacing] = useState('')
  const set = (key: string, p: Partial<Prescribed>) => onChange(list.map(e => (e.key === key ? { ...e, ...p } : e)))
  const shift = (i: number, by: number) => { const l = [...list]; const [x] = l.splice(i, 1); l.splice(i + by, 0, x); onChange(l) }
  const base = list[0]?.rir ?? 3
  const missing = (e: Prescribed) => { const x = BY_ID[e.exId]; return known && x && !usable(x, equip) ? x.needs.filter(n => !equip.includes(n)).map(n => EQUIPMENT[n].toLowerCase()).join(' and ') : '' }
  return <Section title="Exercises" side={<span className="soft num">About {estimateMinutes(list, extraRest)} min</span>}>
    {list.map((e, i) => <div className="card stack" key={e.key}>
      <button className="back" style={{ color: 'inherit', textAlign: 'start', fontWeight: 400, padding: 0 }} aria-expanded={open === e.key} onClick={() => setOpen(open === e.key ? '' : e.key)}>
        <h3>{i + 1}. {e.name}</h3><span className="soft">{planText(e)}{e.weight ? `, ${e.weight} lb` : ''}, {e.rir} RIR, rest {rest(e.rest)}</span>{e.notes && <><br />“{e.notes}”</>}</button>
      {missing(e) && <p className="note warn small">{self ? 'You' : 'They'} did not list: {missing(e)}.</p>}
      {open === e.key ? <>
        <div className="two"><Stepper label="Working sets" min={1} max={10} value={e.sets} onChange={v => set(e.key, { sets: v || 1 })} /><Stepper label="Warm-up sets" max={3} value={e.warmups} onChange={v => set(e.key, { warmups: v ?? 0 })} /></div>
        {e.seconds ? <Stepper label="Seconds" step={5} min={5} max={600} value={e.seconds} onChange={v => set(e.key, { seconds: v || 5 })} />
          : <div className="two"><Stepper label="Reps from" min={1} max={100} value={e.repLo} onChange={v => set(e.key, { repLo: v || 1, repHi: Math.max(e.repHi, v || 1) })} /><Stepper label="Reps to" min={1} max={100} value={e.repHi} onChange={v => set(e.key, { repHi: v || 1, repLo: Math.min(e.repLo, v || 1) })} /></div>}
        <div className="two">{!e.bodyweight && <Stepper label="Weight (lb)" step={5} empty={self ? 'You pick' : 'They pick'} value={e.weight} onChange={v => set(e.key, { weight: v || null })} />}<Stepper label="RIR" max={5} value={e.rir} onChange={v => set(e.key, { rir: v ?? 3 })} /></div>
        <Stepper label="Rest (seconds)" step={15} max={900} value={e.rest} onChange={v => set(e.key, { rest: v ?? 60 })} />
        <Field label={self ? 'Note to yourself (optional)' : 'Coaching note (optional)'}><textarea value={e.notes} onChange={x => set(e.key, { notes: x.target.value })} /></Field>
        <Field label="Instructions"><textarea value={e.how} onChange={x => set(e.key, { how: x.target.value })} /></Field>
        <div className="row wrap"><button className="btn small" disabled={i === 0} onClick={() => shift(i, -1)}>Move up</button><button className="btn small" disabled={i === list.length - 1} onClick={() => shift(i, 1)}>Move down</button><button className="btn small" onClick={() => setReplacing(e.key)}>Replace</button><button className="btn small danger" onClick={() => onChange(list.filter(x => x.key !== e.key))}>Remove</button></div>
        <button className="btn full" onClick={() => setOpen('')}>Close</button></> : <button className="btn small" onClick={() => setOpen(e.key)}>Edit</button>}
    </div>)}
    <button className="btn full" onClick={() => setAdding(true)}>Add an exercise</button>
    {(adding || replacing) && <Library self={self} equip={equip} known={known} like={list.find(e => e.key === replacing)?.exId} onClose={() => { setAdding(false); setReplacing('') }} onPick={x => {
      const hi = x.compound ? 12 : 15, lo = x.compound ? 8 : 10
      const made = makeExercise(x, { sets: 3, repLo: lo, repHi: hi, rir: base, rest: restFor(x, hi) })
      if (replacing) onChange(list.map(e => (e.key === replacing ? { ...made, sets: e.sets, repLo: e.repLo, repHi: e.repHi, rir: e.rir, rest: e.rest, notes: e.notes, warmups: x.bodyweight ? 0 : e.warmups } : e)))
      else { onChange([...list, made]); setOpen(made.key) }
      setAdding(false); setReplacing('')
    }} />}
  </Section>
}

const GROUPS: [string, Pattern[]][] = [['Quads', ['squat', 'lunge', 'quadiso']], ['Glutes', ['glute']], ['Hamstrings', ['hinge', 'hamcurl']], ['Calves', ['calf']], ['Chest', ['hpush', 'chestiso']], ['Back', ['vpull', 'hpull']], ['Shoulders', ['vpush', 'side', 'rear']], ['Arms', ['bicep', 'tricep']], ['Core', ['core']], ['Balance', ['balance']], ['Mobility', ['mobility']]]
/** Balance and mobility stay out of the main list. They show in their own groups, or in a search. */
const apart = (p: Pattern) => p === 'balance' || p === 'mobility'
const inGroup = (e: (typeof LIBRARY)[number], g: string) => GROUPS.find(x => x[0] === g)![1].includes(e.pattern) || (g === 'Glutes' && e.muscles[0] === 'glutes') || (g === 'Arms' && e.muscles[0] === 'triceps')
function Library({ self, equip, known, like, onPick, onClose }: { self: boolean; equip: Equip[]; known: boolean; like?: string; onPick: (e: (typeof LIBRARY)[number]) => void; onClose: () => void }) {
  const [q, setQ] = useState(''), [group, setGroup] = useState(''), [all, setAll] = useState(false)
  const source = like && !q && !group ? substitutes(like, equip) : LIBRARY
  const list = source.filter(e => (all || !known || usable(e, equip)) && (group ? inGroup(e, group) : q || like || !apart(e.pattern)) && (!q || (e.name + ' ' + e.muscles.map(m => MUSCLES[m]).join(' ')).toLowerCase().includes(q.toLowerCase())))
  const [custom, setCustom] = useState(false)
  if (custom) return <Custom name={q} onClose={onClose} onPick={onPick} />
  return <Sheet title={like ? `Replace ${BY_ID[like]?.name ?? 'exercise'}` : 'Add an Exercise'} onClose={onClose}>
    <Field label="Search"><input value={q} onChange={e => setQ(e.target.value)} placeholder="Name or muscle" /></Field>
    <div className="chips">{GROUPS.map(([g]) => <button key={g} className="chip" aria-pressed={group === g} onClick={() => setGroup(group === g ? '' : g)}>{g}</button>)}</div>
    {known && <Pick on={all} onClick={() => setAll(!all)} title={`Include equipment ${self ? 'I' : 'they'} do not have`} />}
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
  const { api, me, today } = useApp()
  const self = athleteId === me.id
  const home = self ? 'training' : `athlete-${athleteId}`
  const { data: a, error } = useLoad(() => api.athlete(athleteId), [api, athleteId])
  const { list, error: e2 } = useWorkouts(athleteId)
  const { busy, run } = useAction()
  const [draft, setDraft] = useState<FullWorkout>()
  const live = list?.find(w => w.id === workoutId), w = draft ?? live
  if (a === null) return <Page back={self ? ['today', 'Today'] : ['athletes', 'Athletes']}><p className="card">{self ? 'Your coach plans your training now. Ask them if you want something changed.' : 'You are not coaching this athlete.'}</p></Page>
  if (!a || !list) return <Wait error={error ?? e2} />
  if (!w || live?.status !== 'scheduled') return <Page back={[home, self ? 'Training' : a.name]}><p className="card">This workout has been started or replaced, so it can no longer be changed.</p></Page>
  const set = (p: Partial<FullWorkout>) => setDraft({ ...w, ...p })
  return <Page title={w.title} back={[home, self ? 'Training' : a.name]}>
    <p className="note">Changes here affect this workout only.</p>
    <div className="card stack"><Field label="Workout name"><input value={w.title} onChange={e => set({ title: e.target.value })} /></Field><Field label="Date"><input type="date" min={today} value={w.date} onChange={e => e.target.value && set({ date: e.target.value })} /></Field>
      <Field label="Note for this workout (optional)"><textarea value={w.notes} onChange={e => set({ notes: e.target.value })} /></Field></div>
    <ExerciseList self={self} list={w.prescription} equip={a.info.equipment ?? []} known={!!a.info.equipment} extraRest={a.extraRest} onChange={prescription => set({ prescription })} />
    <button className="btn main big full" disabled={busy || !draft || !w.prescription.length} onClick={async () => { if (await run(() => api.updateWorkout(athleteId, w.id, w.title.trim() || 'Workout', w.notes, w.date, w.prescription), 'Workout updated')) go(home) }}>Save this workout</button>
  </Page>
}
