import { useState } from 'react'
import type { FullWorkout } from '../api/client'
import { addDays } from '../training/strength'
import { estimateMinutes } from '../training/generate'
import type { AthleteInfo } from '../training/types'
import type { Checkin } from '../api/types'
import { SYMPTOMS, describeChange } from '../training/readiness'
import { Page, Section, Sheet, Wait, day, go, plural, planText, result, useApp, useLoad, useWorkouts } from '../ui/kit'
import { ProgressView } from '../ui/Progress'
import { CheckIn } from './CheckIn'
import { WorkoutScreen } from './WorkoutScreen'
import { Profile, JoinCoach } from './Profile'
import { ProgramEditor, WorkoutEditor } from '../coach/ProgramEditor'
import { CycleCard, CycleOffer, PhaseLine } from './Cycle'
import { DetailsCard } from './fields'

export function AthleteApp({ route }: { route: string }) {
  const { me, today } = useApp()
  const { list, error } = useWorkouts(me.id)
  if (route === 'profile') return <Profile />
  if (!list) return <Wait error={error} />
  const cut = route.indexOf('-'), screen = cut < 0 ? route : route.slice(0, cut), id = cut < 0 ? '' : route.slice(cut + 1)
  if (screen === 'plan') return <ProgramEditor key={route} athleteId={me.id} programId={id} />
  if (screen === 'change') return <WorkoutEditor key={route} athleteId={me.id} workoutId={id} />
  if (screen === 'workout' || screen === 'view') {
    const w = list.find(x => x.id === id)
    if (!w) return <Page back={['today', 'Today']}><p className="card">This workout was changed or replaced. Go back to Today to see the latest.</p></Page>
    return screen === 'workout' ? <WorkoutScreen key={id} workout={w} all={list} /> : <WorkoutDetail w={w} />
  }
  if (screen === 'training') return <Training list={list} />
  if (screen === 'progress') return <Page title="Progress"><ProgressView workouts={list} today={today} info={me.info} mine /></Page>
  if (screen === 'recovery') return <Recovery />
  return <Today list={list} />
}

const needsDetails = (i: AthleteInfo) => !i.askedDetails && !i.protein && !i.foodTracking
const minutes = (w: FullWorkout, extra: number) => estimateMinutes(w.prescription, extra)

function Today({ list }: { list: FullWorkout[] }) {
  const { me, today, api } = useApp()
  const [checking, setChecking] = useState<FullWorkout>()
  const extra = me.coaching?.extraRest ?? 0
  const open = list.find(w => w.status === 'in_progress')
  const now = open ?? list.find(w => w.status === 'scheduled' && w.date === today)
  const doneToday = list.find(w => w.status === 'done' && w.date === today)
  const missed = list.filter(w => w.status === 'scheduled' && w.date < today && w.date >= addDays(today, -7))
  const next = list.find(w => w.status === 'scheduled' && w.date > today)
  const hour = new Date().getHours()

  return <Page>
    <div><p className="soft">{day(today, true)}</p><h1>Good {hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}, {me.name.split(' ')[0]}</h1></div>
    {now ? <div className="card today stack">
      <div className="stack tight"><p className="soft">{open ? 'In progress' : "Today's Workout"}{now.weeks ? `, week ${now.week} of ${now.weeks}` : ''}</p><h1>{now.title}</h1>
        <p className="soft">{plural(now.prescription.length, 'exercise')}, about {minutes(now, extra)} minutes</p></div>
      <PhaseLine />
      {now.notes && <p>{me.coaching?.coachName ?? 'Note'}: {now.notes}</p>}
      <button className="btn main big full" onClick={() => (open || now.suggestionStatus ? go('workout-' + now.id) : setChecking(now))}>{open ? 'Resume Workout' : 'Start Workout'}</button>
      {now.suggestionStatus === 'pending' && <p className="soft">You asked for a lighter day. {me.coaching?.coachName} has not answered yet.</p>}
      {now.suggestionStatus === 'used' && now.suggestion && <p className="soft">Lighter day: {describeChange(now.suggestion).join(', ')}.</p>}
    </div>
      : doneToday ? <div className="card stack"><h2>Done for Today</h2><p>{doneToday.title} is finished. Nice work.</p><button className="btn" onClick={() => go('view-' + doneToday.id)}>See results</button></div>
      : list.length ? <div className="card stack tight"><h2>No Workout Today</h2><p className="soft">{next ? `Next up: ${next.title} on ${day(next.date, true)}.` : `Nothing else is planned yet.${me.coaching ? ' Your coach can add more.' : ''}`}</p>{!next && !me.coaching && <button className="btn main big full" onClick={() => go('plan-new')}>Make My Next Program</button>}</div>
      : me.coaching ? <div className="card stack tight"><h2>Your Program Is on Its Way</h2><p>{me.coaching.coachName} can now see your goals and will send your first workout here.</p></div>
      : me.askedCoach ? <JoinCoach /> : <GetStarted />}
    {!now && <PhaseLine />}
    {!me.cycle && (me.info.age ?? 0) < 56 ? <CycleOffer /> : needsDetails(me.info) && <DetailsCard />}

    {now && <Section title="What you will do"><div className="list">{now.prescription.map(p => <div key={p.key}><span><span className="strong">{p.name}</span><br /><span className="soft">{planText(p)}</span></span></div>)}</div></Section>}

    {missed.length > 0 && <Section title="From earlier this week"><div className="list">{missed.map(w => <div key={w.id} style={{ flexWrap: 'wrap' }}>
      <span className="most"><span className="strong">{w.title}</span><br /><span className="soft">{day(w.date)}</span></span>
      <span className="row"><button className="btn small" onClick={() => { api.moveWorkout(w.id, today); window.scrollTo(0, 0) }}>Do today</button><button className="btn small plain" onClick={() => { api.skipWorkout(w.id, 'Skipped'); api.tellCoach(me, 'skipped', w.title) }}>Skip</button></span></div>)}</div></Section>}
    {now && next && <p className="soft">After this: {next.title}, {day(next.date, true)}.</p>}
    {checking && <CheckIn workout={checking} all={list} onClose={() => setChecking(undefined)} />}
  </Page>
}

const Ways = () => <><button className="btn main big full" onClick={() => go('plan-new')}>Make One for Me</button>
  <button className="btn full" onClick={() => go('plan-own')}>I'll Build My Own</button>
  <button className="btn full" onClick={() => go('plan-upload')}>Upload One I've Been Doing</button></>

/** For anyone without a coach: a program made for them, their own, or a coach after all. */
function GetStarted() {
  const [coach, setCoach] = useState(false)
  if (coach) return <><JoinCoach /><button className="btn plain" onClick={() => setCoach(false)}>I don't have a coach</button></>
  return <div className="card today stack"><h2>Get Your Program</h2><p>We can make one from your answers, or you can bring your own.</p>
    <Ways />
    <button className="btn plain" onClick={() => setCoach(true)}>I have a coach</button></div>
}

/** Someone without a coach looks after their own program here. */
function MyProgram() {
  const { api, me } = useApp()
  const { data, error } = useLoad(() => api.athlete(me.id), [api, me.id])
  if (!data) return error ? <p className="note stop">{error}</p> : null
  const active = data.programs.find(p => p.status === 'active'), drafts = data.programs.filter(p => p.status === 'draft')
  return <Section title="My Program"><div className="card stack">{active ? <><div><h3>{active.name}</h3><p className="soft">{plural(active.plan.days.length, 'day')} a week for {plural(active.plan.weeks.length, 'week')}</p></div>
    <button className="btn full" onClick={() => go('plan-' + active.id)}>Change My Program</button>
    <details><summary>Start a New One</summary><div className="stack"><Ways /></div></details></> : <><p>You don't have a program yet.</p><Ways /></>}</div>
    {drafts.length > 0 && <div className="list">{drafts.map(p => <a key={p.id} href={'#plan-' + p.id}><span className="grow strong">{p.name}</span><span className="tag">Not started</span><span className="chev">›</span></a>)}</div>}</Section>
}

const STATUS = { scheduled: '', in_progress: 'In progress', done: 'Done', skipped: 'Skipped' }

function Training({ list }: { list: FullWorkout[] }) {
  const { me, today } = useApp()
  const [more, setMore] = useState(false)
  const upcoming = list.filter(w => (w.status === 'scheduled' && w.date >= today) || w.status === 'in_progress')
  const past = list.filter(w => w.status === 'done' || w.status === 'skipped' || (w.status === 'scheduled' && w.date < today)).reverse()
  const Row = ({ w }: { w: FullWorkout }) => <a href={'#view-' + w.id} onClick={() => window.scrollTo(0, 0)}><span className="grow"><span className="strong">{w.title}</span><br /><span className="soft">{day(w.date)}{w.weeks ? `, week ${w.week}` : ''}</span></span>
    <span className={'tag' + (w.status === 'done' ? ' good' : '')} hidden={w.status === 'scheduled' && w.date >= today}>{STATUS[w.status] || 'Missed'}</span><span className="chev">›</span></a>
  return <Page title="Training">
    {!me.coaching && <MyProgram />}
    <Section title="Coming up">{upcoming.length ? <div className="list">{upcoming.slice(0, more ? 60 : 5).map(w => <Row key={w.id} w={w} />)}</div> : <p className="card">Nothing planned yet.</p>}
      {upcoming.length > 5 && <button className="btn plain" onClick={() => setMore(!more)}>{more ? 'Show fewer' : `Show all ${upcoming.length}`}</button>}</Section>
    <Section title="Past workouts">{past.length ? <div className="list">{past.slice(0, 40).map(w => <Row key={w.id} w={w} />)}</div> : <p className="card">Finished workouts will be kept here.</p>}</Section>
  </Page>
}

const FEEL: Record<string, string> = { easy: 'Too easy', right: 'About right', hard: 'Too hard' }

/** What was planned beside what was done. Coaches use this too. */
export function Results({ w }: { w: FullWorkout }) {
  const logs = Object.values(w.logs)
  const mins = w.startedAt && w.finishedAt ? Math.round((+new Date(w.finishedAt) - +new Date(w.startedAt)) / 60000) : 0
  return <>
    {(mins > 0 || w.feedback) && <p className="soft">{[mins > 0 && mins < 300 && `${mins} minutes`, w.feedback?.feel && `Felt: ${FEEL[w.feedback.feel]?.toLowerCase()}`].filter(Boolean).join('. ')}</p>}
    {w.feedback?.note && <p className="note">“{w.feedback.note}”</p>}
    <div className="stack">{w.prescription.map(p => {
      const sets = logs.filter(l => l.key === p.key && l.kind === 'work').sort((a, b) => a.setNo - b.setNo)
      return <div className="card stack tight" key={p.key}><h3>{p.name}</h3><p className="soft small">Planned: {planText(p)}{p.weight ? ` at ${p.weight} lb` : ''}, {p.rir} RIR</p>
        {p.notes && <p className="small">Note: {p.notes}</p>}
        {sets.map(s => <p key={s.setNo} className="num">{s.setNo}. {s.status === 'skipped' ? <span className="soft">Not done{s.reason ? `: ${s.reason.toLowerCase()}` : ''}</span> : <>{result(s, p.perSide)}{s.rir !== null && <span className="soft">, {s.rir} RIR</span>}{s.status === 'incomplete' && <span className="soft"> (below target)</span>}</>}</p>)}
        {w.exNotes?.[p.key] && <p className="note small">“{w.exNotes[p.key]}”</p>}</div>
    })}</div>
  </>
}

function WorkoutDetail({ w }: { w: FullWorkout }) {
  const { api, me, today, say } = useApp()
  const [moving, setMoving] = useState(false)
  return <Page title={w.title} back={['training', 'Training']}>
    <p className="soft">{day(w.date, true)}</p>
    {w.notes && <p className="note">{w.notes}</p>}
    <Results w={w} />
    {w.status === 'done' ? <button className="btn full" onClick={() => go('workout-' + w.id)}>Correct a result</button>
      : <div className="stack"><button className="btn main big full" onClick={() => go('workout-' + w.id)}>{w.status === 'in_progress' ? 'Resume Workout' : 'Do This Workout Now'}</button>
        {w.status === 'scheduled' && <button className="btn full" onClick={() => setMoving(true)}>Move to another day</button>}
        {w.status === 'scheduled' && !me.coaching && w.date >= today && <button className="btn full" onClick={() => go('change-' + w.id)}>Change this workout</button>}</div>}
    {moving && <Sheet title="Move to another day" onClose={() => setMoving(false)}><div className="list">{Array.from({ length: 10 }, (_, i) => addDays(today, i)).filter(d => d !== w.date).map(d =>
      <button key={d} onClick={() => { api.moveWorkout(w.id, d); setMoving(false); say(`Moved to ${day(d, true)}`) }}>{d === today ? 'Today' : day(d, true)}</button>)}</div></Sheet>}
  </Page>
}

const WORD: Record<string, string> = { under5: 'Under 5 hours', '5to7': '5 to 7 hours', over7: 'Over 7 hours', low: 'Low', ok: 'Okay', good: 'Good', none: 'None', some: 'Some', a_lot: 'A lot', high: 'High' }
const extra = ({ answers: a }: Checkin) => [...a.symptoms.map(s => SYMPTOMS[s]), a.pms && 'Cycle', a.eaten === 'no' && 'Not eaten', a.lowDay && 'Low day'].filter(Boolean) as string[]
export const CheckinList = ({ items }: { items: Checkin[] }) => <div className="card"><table><thead><tr><th>Day</th><th>Sleep</th><th>Energy</th><th>Soreness</th><th>Stress</th></tr></thead><tbody>
  {items.map((c, i) => <tr key={i}><td>{day(c.day).split(', ')[1]}{extra(c).map(t => <span key={t}><br /><span className="tag warn">{t}</span></span>)}</td>
    <td>{c.answers.sleep ? WORD[c.answers.sleep].replace(' hours', ' h') : '–'}</td><td>{WORD[c.answers.energy ?? ''] ?? '–'}</td><td>{WORD[c.answers.soreness ?? ''] ?? '–'}</td><td>{WORD[c.answers.stress ?? ''] ?? '–'}</td></tr>)}</tbody></table></div>

function Recovery() {
  const { api, me } = useApp()
  const { data, error } = useLoad(() => api.checkins(), [api])
  if (!data) return <Wait error={error} />
  return <Page title="Recovery">
    <CycleCard />
    <h2>Check-Ins</h2>
    <p className="soft">{me.coaching ? (me.coaching.shareRecovery ? `Shared with ${me.coaching.coachName}.` : `Private. ${me.coaching.coachName} cannot see these.`) : 'Only you can see these.'} {me.coaching && <a href="#profile">Change</a>}</p>
    {data.length ? <CheckinList items={data.slice(0, 20)} /> : <p className="card">Your check-ins before each workout will be listed here.</p>}
    <div className="card stack tight"><h3>How Check-Ins Are Used</h3><p>One rough night changes nothing by itself. When two or more things are off, or your cycle is getting in the way, you will be offered an easier workout. You can also ask for a low recovery day yourself. It is always your choice to do less, and you can stop at any time.</p></div>
  </Page>
}
