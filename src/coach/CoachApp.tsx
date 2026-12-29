import { useState } from 'react'
import { cleanCode } from '../api/client'
import type { Asking, CoachRow } from '../api/types'
import { Confirm, Field, Page, Section, Sheet, Wait, day, go, plural, useAction, useApp, useLoad, useWhileWaiting } from '../ui/kit'
import { ColorChoice, Install, Notifications } from '../ui/Options'
import { AthletePage } from './AthletePage'
import { CopyProgram, EditWeights } from './CopyProgram'
import { READY } from '../training/ready'
import { ProgramEditor, WorkoutEditor } from './ProgramEditor'

export function CoachApp({ route }: { route: string }) {
  const [screen, a, ...rest] = route.split('-')
  if (screen === 'athlete') return <AthletePage key={a} id={a} />
  if (screen === 'copy') return <CopyProgram key={route} athleteId={a} programId={rest.join('-')} />
  if (screen === 'weights') return <EditWeights key={route} athleteId={a} programId={rest.join('-')} />
  if (screen === 'program') return <ProgramEditor key={route} athleteId={a} programId={rest.join('-')} />
  if (screen === 'edit') return <WorkoutEditor key={route} athleteId={a} workoutId={rest.join('-')} />
  if (screen === 'programs') return <Programs />
  if (screen === 'settings') return <Settings />
  return <Athletes />
}

function Athletes() {
  const { api, me, today } = useApp()
  const { busy, run } = useAction()
  const load = useLoad(async () => {
    const [list, asking, coachesAsking] = await Promise.all([me.isCoach ? api.athletes(today) : [], me.isCoach ? api.requests() : [], me.isOwner ? api.coachRequests() : []])
    return { list, asking, coachesAsking }
  }, [api, today, me.isCoach, me.isOwner])
  const [approving, setApproving] = useState<Asking>()
  const { data, error, reload } = load
  useWhileWaiting(reload)
  if (!data) return <Wait error={error} />
  const { list, asking, coachesAsking } = data
  return <Page title="Athletes">
    {coachesAsking.map(c => <div key={c.id} className="card today stack"><h2>{c.name} wants to be a coach</h2><p className="soft">Only accept people you know. They will see their own athletes, never yours.</p>
      <div className="row"><button className="btn" disabled={busy} onClick={() => run(async () => { await api.declineCoach(c.id); await reload() }, 'Declined')}>Decline</button><button className="btn main grow" onClick={() => setApproving(c)}>Accept</button></div></div>)}
    {asking.map(a => <div key={a.id} className="card today stack"><h2>{a.name} wants to train with you</h2><p className="soft">Only accept people you know.</p>
      <div className="row"><button className="btn" disabled={busy} onClick={() => run(async () => { await api.declineAthlete(a.id); await reload() }, 'Declined')}>Decline</button>
        <button className="btn main grow" disabled={busy} onClick={() => run(async () => { await api.acceptAthlete(a.id); await reload() }, `${a.name} is now your athlete`)}>Accept</button></div></div>)}
    {list.length > 0 && <div className="list">{list.map(a => <a key={a.id} href={`#athlete-${a.id}`} onClick={() => window.scrollTo(0, 0)}>
      <span className="grow"><span className="strong" style={{ fontSize: 19 }}>{a.name}</span><br /><span className="soft">{a.next ? `Next workout ${a.next === today ? 'today' : day(a.next)}` : 'Nothing planned'}{a.lastDone && `. Last trained ${day(a.lastDone)}`}</span></span>
      {a.pending > 0 ? <span className="tag warn">Needs an answer</span> : a.missed > 1 ? <span className="tag warn">{a.missed} missed</span> : !a.next && <span className="tag">Needs a plan</span>}<span className="chev">›</span></a>)}</div>}
    {me.isCoach ? <YourCode first={!list.length} /> : <p className="card">You manage this app but are not set up as a coach.</p>}
    {approving && <CodeSheet title={`Make ${approving.name} a coach`} coach={approving} action="Accept" onClose={() => setApproving(undefined)} save={async code => { await api.approveCoach(approving, code); await reload() }} />}
  </Page>
}

/** The one thing a coach hands out. It never runs out, and nobody gets in until the coach accepts them. */
function YourCode({ first }: { first: boolean }) {
  const { api, me, say } = useApp()
  const { data: code, reload, error } = useLoad(() => api.myCode(), [api])
  const [choosing, setChoosing] = useState(false)
  if (error || code === undefined) return null
  if (!code) return me.isOwner ? <><div className="card stack"><h2>Choose Your Code</h2><p>Athletes type it to find you. Your first name works well.</p><button className="btn main full" onClick={() => setChoosing(true)}>Choose my code</button></div>
    {choosing && <CodeSheet title="Your code" coach={me} action="Use this code" onClose={() => setChoosing(false)} save={async c => { await api.setCode(me, c); await reload() }} />}</>
    : <p className="card">You do not have a code yet. Ask the app's owner to give you one.</p>
  const url = `${location.origin}${location.pathname}#join-${code}`
  const text = `Train with me on Pretty Strong. Open this link and sign up: ${url} If it asks for a code, type ${code}.`
  const send = async () => {
    if (navigator.share) { try { await navigator.share({ text }) } catch { /* they closed the share menu */ } return }
    try { await navigator.clipboard.writeText(text); say('Invitation copied. Paste it into a message.') } catch { say(`Tell them to type ${code}`) }
  }
  return <div className="card stack"><div><p className="soft">{first ? 'Add your first athlete. Give them your code:' : 'Your code'}</p><p className="code">{code}</p></div>
    <button className="btn main big full" onClick={() => void send()}>Send an invitation</button>
    <p className="soft">They sign up, and you accept them here. The same code works for everyone.</p></div>
}

function CodeSheet({ title, coach, action, save, onClose }: { title: string; coach: Asking; action: string; save: (code: string) => Promise<void>; onClose: () => void }) {
  const { busy, run } = useAction()
  const [code, setCode] = useState(() => cleanCode(coach.name.split(' ')[0]))
  return <Sheet title={title} onClose={onClose}><Field label="Code their athletes will type" hint="Letters and numbers only."><input autoCapitalize="characters" autoComplete="off" maxLength={20} value={code} onChange={e => setCode(cleanCode(e.target.value))} /></Field>
    <button className="btn main big full" disabled={busy || code.length < 3} onClick={async () => { if (await run(() => save(code), 'Done')) onClose() }}>{action}</button></Sheet>
}

function Programs() {
  const { api, today } = useApp()
  const { data, error } = useLoad(async () => {
    const list = await api.athletes(today)
    return Promise.all(list.map(async a => ({ ...a, programs: (await api.athlete(a.id))?.programs ?? [] })))
  }, [api, today])
  if (!data) return <Wait error={error} />
  const any = data.some(a => a.programs.length)
  return <Page title="Programs">
    <Section title="Ready-Made Programs"><div className="list">{READY.map(r => <button key={r.id} onClick={() => go(`copy-ready-${r.id}`)}><span className="grow"><span className="strong">{r.name}</span><br /><span className="soft">{r.about}</span></span><span className="chev">›</span></button>)}</div></Section>
    {!any && <p className="card">Programs you build will be listed here. Open an athlete to create the first one.</p>}
    {data.filter(a => a.programs.length).map(a => <Section key={a.id} title={a.name} asIs><div className="list">{a.programs.map(p => <div key={p.id} style={{ flexWrap: 'wrap' }}>
      <span className="most"><span className="strong">{p.name}</span><br /><span className="soft">{plural(p.plan.days.length, 'day')} a week, {plural(p.plan.weeks.length, 'week')}</span></span>
      <span className={'tag' + (p.status === 'active' ? ' good' : '')}>{{ active: 'Active', draft: 'Draft', archived: 'Past' }[p.status]}</span>
      <span className="row"><button className="btn small" onClick={() => go(`program-${a.id}-${p.id}`)}>Open</button><button className="btn small" onClick={() => go(`copy-${a.id}-${p.id}`)}>Copy to Others</button></span></div>)}</div></Section>)}
  </Page>
}

function Settings() {
  const { api, me, reloadMe, signOut } = useApp()
  const { busy, run } = useAction()
  const [name, setName] = useState(me.name), [removing, setRemoving] = useState<CoachRow>(), [coding, setCoding] = useState<CoachRow>()
  const coaches = useLoad(async () => (me.isOwner ? api.coaches() : []), [api, me.isOwner])
  return <Page title="Settings">
    <div className="card stack"><Field label="Your name" hint="Athletes see this."><input value={name} onChange={e => setName(e.target.value)} /></Field>
      <button className="btn" disabled={busy || !name.trim() || name === me.name} onClick={() => run(async () => { await api.saveProfile(me, name, me.info, null, me.onboarded); await reloadMe() }, 'Saved')}>Save name</button></div>
    {me.isOwner && <Section title="Coaches"><p className="soft">To add a coach, have them sign up and tap “I'm a coach”. You accept them on the Athletes page. Nobody sees another coach's athletes, including you.</p>
      {coaches.error && <p className="note stop">{coaches.error}</p>}
      <div className="list">{(coaches.data ?? []).map(c => <div key={c.id} style={{ flexWrap: 'wrap' }}><span className="most"><span className="strong">{c.name || 'Coach'}{c.id === me.id && ' (you)'}</span><br /><span className="soft">{c.code ? `Code ${c.code}` : 'No code yet'}</span></span>
        <span className="row"><button className="btn small" onClick={() => setCoding(c)}>Change code</button>{c.id !== me.id && <button className="btn small danger" onClick={() => setRemoving(c)}>Remove</button>}</span></div>)}</div></Section>}
    <Notifications />
    <ColorChoice />
    <Install />
    <button className="btn full" onClick={() => go('today')}>My own training</button>
    <button className="btn full" onClick={signOut}>Sign out</button>
    {coding && <CodeSheet title={`Code for ${coding.name}`} coach={{ id: coding.id, name: coding.code || coding.name }} action="Save" onClose={() => setCoding(undefined)} save={async c => { await api.setCode(coding, c); await coaches.reload() }} />}
    {removing && <Confirm title={`Remove ${removing.name}?`} text="They will lose access to all of their athletes right away. The athletes keep their accounts, workouts and history." action="Remove coach" onClose={() => setRemoving(undefined)} onYes={() => run(async () => { await api.removeCoach(removing.id); await coaches.reload() }, 'Coach removed')} />}
  </Page>
}
