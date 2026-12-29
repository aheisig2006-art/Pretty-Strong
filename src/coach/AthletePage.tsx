import { useState } from 'react'
import type { FullWorkout } from '../api/client'
import type { AthleteDetail } from '../api/types'
import { describeChange } from '../training/readiness'
import { EQUIPMENT } from '../training/library'
import { CheckinList, Results } from '../athlete/AthleteApp'
import { PHASES } from '../training/cycle'
import { coachSummary } from '../training/summary'
import { EXPERIENCE, FOOD, PROTEIN, goalLabel, KIND, healthLabel } from '../athlete/fields'
import { ProgressView } from '../ui/Progress'
import { Chips, Confirm, Page, Section, Sheet, Stepper, Tabs, WEEKDAYS, Wait, day, go, height, planText, plural, useAction, useApp, useLoad, useWorkouts } from '../ui/kit'

export function AthletePage({ id }: { id: string }) {
  const { api, today } = useApp()
  const { data: a, error, reload } = useLoad(() => api.athlete(id), [api, id])
  const w = useWorkouts(id)
  const [tab, setTab] = useState('plan')
  if (a === null) return <Page back={['athletes', 'Athletes']}><p className="card">You are not coaching this athlete.</p></Page>
  if (!a || !w.list) return <Wait error={error ?? w.error} />
  const asks = w.list.filter(x => x.suggestionStatus === 'pending' && (x.status === 'scheduled' || x.status === 'in_progress'))
  return <Page title={a.name} back={['athletes', 'Athletes']}>
    {asks.map(x => <Ask key={x.id} w={x} athlete={a} />)}
    <Tabs value={tab} onChange={setTab} options={[['plan', 'Plan'], ['progress', 'Progress'], ['recovery', 'Recovery'], ['about', 'About']]} />
    {tab === 'plan' && <Plan a={a} list={w.list} />}
    {tab === 'progress' && <><ProgressView workouts={w.list} today={today} info={a.info} /><CopySummary a={a} list={w.list} /></>}
    {tab === 'recovery' && a.cycle && <div className="card stack tight"><p className="soft">Cycle</p><h3>{a.cycle.phase ? <><i className={'ph ' + a.cycle.phase} /> {PHASES[a.cycle.phase]}</> : 'No recent dates to estimate from'}</h3><p className="soft">Estimated {a.cycle.asOf === today ? 'today' : `on ${day(a.cycle.asOf)}, when ${a.name} last opened the app`}. How {a.name} feels matters more than the phase.</p>
      {a.cycle.share === 'dates' && <p>Last periods started {a.cycle.starts?.map(x => day(x).split(', ')[1]).join(', ')}.{a.cycle.next && ` Next expected around ${day(a.cycle.next).split(', ')[1]}.`}</p>}</div>}
    {tab === 'recovery' && (a.shareRecovery ? (a.checkins.length ? <CheckinList items={a.checkins.slice(0, 20)} /> : <p className="card">No check-ins yet.</p>)
      : <p className="card">{a.name} keeps check-ins private. They can change that in their profile.</p>)}
    {tab === 'about' && <About a={a} reload={reload} />}
  </Page>
}

function Ask({ w, athlete }: { w: FullWorkout; athlete: AthleteDetail }) {
  const { api } = useApp()
  const { busy, run } = useAction()
  const [c, setC] = useState(w.suggestion!), [open, setOpen] = useState(false)
  const answer = (yes: boolean) => run(() => api.decide(athlete.id, w.id, yes, yes ? c : null), yes ? 'Lighter version approved' : 'Kept as planned')
  return <div className="note warn stack"><h3>{athlete.name} asked for a lighter day</h3><p>{w.title}, {day(w.date)}: {describeChange(c).join(', ') || 'no change'}.</p>
    <div className="row wrap"><button className="btn small main" disabled={busy} onClick={() => answer(true)}>Approve</button><button className="btn small" onClick={() => setOpen(true)}>Change it</button><button className="btn small" disabled={busy} onClick={() => answer(false)}>Keep the plan</button></div>
    {open && <Sheet title="Change the suggestion" onClose={() => setOpen(false)}>
      <Stepper label="Fewer sets per exercise" value={-c.sets} max={5} onChange={v => setC({ ...c, sets: -(v ?? 0) })} /><Stepper label="Less weight (%)" step={5} max={50} value={-c.loadPct} onChange={v => setC({ ...c, loadPct: -(v ?? 0) })} />
      <Stepper label="Stop this many reps earlier" max={4} value={c.rir} onChange={v => setC({ ...c, rir: v ?? 0 })} /><Stepper label="Extra rest (seconds)" step={15} max={300} value={c.rest} onChange={v => setC({ ...c, rest: v ?? 0 })} />
      <button className="btn main full" onClick={() => { setOpen(false); void answer(true) }}>Approve with these changes</button></Sheet>}</div>
}

function Plan({ a, list }: { a: AthleteDetail; list: FullWorkout[] }) {
  const { today } = useApp()
  const [seen, setSeen] = useState<FullWorkout>(), [all, setAll] = useState(false)
  const active = a.programs.find(p => p.status === 'active'), drafts = a.programs.filter(p => p.status === 'draft')
  const coming = list.filter(w => w.status === 'scheduled' && w.date >= today)
  const past = list.filter(w => w.status !== 'scheduled' || w.date < today).reverse()
  return <>
    {active ? <div className="card stack"><div><p className="soft">Current program</p><h2>{active.name}</h2><p className="soft">{plural(active.plan.days.length, 'day')} a week for {plural(active.plan.weeks.length, 'week')}{active.startDate && `, started ${day(active.startDate)}`}</p></div>
      <div className="row wrap"><button className="btn main" onClick={() => go(`copy-${a.id}-${active.id}`)}>Copy to Others</button><button className="btn" onClick={() => go(`weights-${a.id}-${active.id}`)}>Edit weights</button><button className="btn" onClick={() => go(`program-${a.id}-${active.id}`)}>Edit program</button><button className="btn" onClick={() => go(`program-${a.id}-new`)}>Create a new one</button></div></div>
      : <div className="card stack"><h2>No Program Yet</h2><p>{a.onboarded ? 'Start from a suggested program or build one yourself. You can change everything before it is assigned.' : 'This athlete has not finished their setup questions, so a suggestion would be a guess. You can still build one.'}</p><button className="btn main big full" onClick={() => go(`program-${a.id}-new`)}>Create a program</button><button className="btn full" onClick={() => go('programs')}>Copy one from another athlete</button></div>}
    {drafts.length > 0 && <Section title="Drafts"><div className="list">{drafts.map(p => <a key={p.id} href={`#program-${a.id}-${p.id}`}><span className="grow strong">{p.name}</span><span className="tag">Not assigned</span><span className="chev">›</span></a>)}</div></Section>}
    {coming.length > 0 && <Section title="Coming up"><div className="list">{coming.slice(0, all ? 80 : 4).map(w => <button key={w.id} onClick={() => go(`edit-${a.id}-${w.id}`)}><span className="grow"><span className="strong">{w.title}</span><br /><span className="soft">{day(w.date)}, week {w.week}, {plural(w.prescription.length, 'exercise')}</span></span><span className="chev">Edit ›</span></button>)}</div>
      {coming.length > 4 && <button className="btn plain" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${coming.length}`}</button>}</Section>}
    <Section title="Training history">{past.length ? <div className="list">{past.slice(0, 30).map(w => <button key={w.id} onClick={() => setSeen(w)}><span className="grow"><span className="strong">{w.title}</span><br /><span className="soft">{day(w.date)}{w.feedback?.note && w.status === 'done' && ', left a comment'}</span></span>
      <span className={'tag' + (w.status === 'done' ? ' good' : w.status === 'scheduled' ? ' warn' : '')}>{{ done: w.feedback?.feel === 'hard' ? 'Done, felt hard' : 'Done', scheduled: 'Missed', skipped: 'Skipped', in_progress: 'Started' }[w.status]}</span><span className="chev">›</span></button>)}</div> : <p className="card">Nothing logged yet.</p>}</Section>
    {seen && <Sheet title={`${seen.title}, ${day(seen.date)}`} onClose={() => setSeen(undefined)}>{seen.status === 'scheduled' ? <><p>This workout was not done.</p>{seen.prescription.map(p => <p key={p.key}>{p.name}: {planText(p)}</p>)}</> : <Results w={seen} />}</Sheet>}
  </>
}

/** Numbers only. Names, health answers, check-ins and cycle are left out, because this is made to be pasted elsewhere. */
function CopySummary({ a, list }: { a: AthleteDetail; list: FullWorkout[] }) {
  const { say, today } = useApp()
  const copy = async () => { try { await navigator.clipboard.writeText(coachSummary(a, list, today)); say('Copied. Paste it into Claude or ChatGPT.') } catch { say('Copying did not work in this browser.') } }
  return <Section title="Get a second opinion"><div className="card stack"><p>Copies the program, sets per muscle, estimated maxes and recent results as text, ready to paste into Claude or ChatGPT. Their name, health answers, check-ins and cycle are left out.</p><button className="btn full" onClick={() => void copy()}>Copy training summary</button></div></Section>
}

function About({ a, reload }: { a: AthleteDetail; reload: () => Promise<void> }) {
  const { api } = useApp()
  const { busy, run } = useAction()
  const [notes, setNotes] = useState(a.notes), [ending, setEnding] = useState(false)
  const i = a.info
  const rows: [string, string][] = [
    ['Experience', EXPERIENCE.find(e => e[0] === i.experience)?.[1] ?? ''], ['Goals', [...(i.goals ?? []).map(goalLabel), i.otherGoal ?? ''].filter(Boolean).join(', ')],
    ['About', [i.age && `${i.age} years`, height(i.heightIn), i.bodyweight && `${i.bodyweight} lb`].filter(Boolean).join(', ')],
    ['Food', [i.protein && `Protein at most meals: ${PROTEIN.find(p => p[0] === i.protein)?.[1].toLowerCase()}`, i.foodTracking && `Tracks food: ${FOOD.find(p => p[0] === i.foodTracking)?.[1].toLowerCase()}`].filter(Boolean).join('. ')],
    ['Availability', i.daysPerWeek ? `${plural(i.daysPerWeek, 'day')} a week, ${i.minutes ?? 45} min${i.weekdays?.length ? `, prefers ${[...i.weekdays].sort().map(d => WEEKDAYS[d]).join(', ')}` : ''}` : ''],
    ['Equipment', i.equipment ? i.equipment.map(e => EQUIPMENT[e]).join(', ') || 'None' : ''], ['Likes and dislikes', i.preferences ?? ''],
  ]
  const options = (extraRest: number, mode: string) => run(async () => { await api.setOptions(a.id, extraRest, mode); await reload() }, 'Saved')
  return <>
    <div className="list">{rows.filter(r => r[1]).map(([k, v]) => <div key={k}><span><span className="soft small">{k}</span><br />{v}</span></div>)}</div>
    <Section title="Health">{a.shareHealth ? <div className="card stack tight">{a.health?.items.length ? a.health.items.map(h => <p key={h.key}><span className="strong">{healthLabel(h.key)}</span> <span className="tag">{KIND[h.kind]}</span></p>) : <p>Nothing reported.</p>}{a.health?.notes && <p>“{a.health.notes}”</p>}</div>
      : <p className="card">Not shared with you. Ask {a.name} before planning around a health concern.</p>}</Section>
    <Section title="Your private notes"><div className="card stack"><textarea aria-label="Private notes" value={notes} onChange={e => setNotes(e.target.value)} placeholder="Only you can see these" /><button className="btn" disabled={busy || notes === a.notes} onClick={() => run(async () => { await api.saveNote(a.id, notes); await reload() }, 'Notes saved')}>Save notes</button></div></Section>
    <Section title="Settings for this athlete"><div className="card stack wide">
      <Chips label="Extra rest after every set" options={[[0, 'None'], [30, '30 sec'], [60, '1 min'], [120, '2 min'], [180, '3 min']]} value={[a.extraRest]} onChange={([v]) => options(v, a.adjustMode)} />
      <Chips label="When a check-in suggests a lighter day" options={[['athlete', 'They decide'], ['coach', 'I approve first']]} value={[a.adjustMode]} onChange={([v]) => options(a.extraRest, v)} />
      <p className="soft small">They can always stop or skip an exercise.</p></div></Section>
    <button className="btn danger full" onClick={() => setEnding(true)}>Stop coaching {a.name}</button>
    {ending && <Confirm title={`Stop coaching ${a.name}?`} text="You will lose access to their workouts and history. They keep everything. To coach them again you will need to send a new invitation." action="Stop coaching" onClose={() => setEnding(false)} onYes={() => run(async () => { await api.endCoaching(a.id); go('athletes') }, 'Coaching ended')} />}
  </>
}
