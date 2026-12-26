import { useState } from 'react'
import type { Invite, Program } from '../api/types'
import { Confirm, Field, Page, Section, Sheet, Wait, day, go, plural, useAction, useApp, useLoad } from '../ui/kit'
import { ColorChoice, Install } from '../ui/Options'
import { AthletePage } from './AthletePage'
import { ProgramEditor, WorkoutEditor } from './ProgramEditor'

export function CoachApp({ route }: { route: string }) {
  const [screen, a, ...rest] = route.split('-')
  if (screen === 'athlete') return <AthletePage key={a} id={a} />
  if (screen === 'program') return <ProgramEditor key={route} athleteId={a} programId={rest.join('-')} />
  if (screen === 'edit') return <WorkoutEditor key={route} athleteId={a} workoutId={rest.join('-')} />
  if (screen === 'programs') return <Programs />
  if (screen === 'settings') return <Settings />
  return <Athletes />
}

function Athletes() {
  const { api, me, today } = useApp()
  const { data, error } = useLoad(() => api.athletes(today), [api, today])
  const invites = useLoad(() => api.invites(), [api])
  const [inviting, setInviting] = useState(false)
  if (!me.isCoach) return <Page title="Athletes"><p className="card">You manage this app but are not set up as a coach. You can invite coaches under Settings.</p></Page>
  if (!data) return <Wait error={error} />
  const waiting = invites.data?.filter(i => i.kind === 'athlete') ?? []
  return <Page title="Athletes">
    {data.length ? <div className="list">{data.map(a => <a key={a.id} href={`#athlete-${a.id}`} onClick={() => window.scrollTo(0, 0)}>
      <span className="grow"><span className="strong" style={{ fontSize: 19 }}>{a.name}</span><br /><span className="soft">{a.next ? `Next workout ${a.next === today ? 'today' : day(a.next)}` : 'Nothing planned'}{a.lastDone && `. Last trained ${day(a.lastDone)}`}</span></span>
      {a.pending > 0 ? <span className="tag warn">Needs an answer</span> : a.missed > 1 ? <span className="tag warn">{a.missed} missed</span> : !a.next && <span className="tag">Needs a plan</span>}<span className="chev">›</span></a>)}</div>
      : <div className="card stack tight"><h2>Invite your first athlete</h2><p>They sign in, enter your code and agree to train with you. Then you can build their program here.</p></div>}
    <button className="btn main big full" onClick={() => setInviting(true)}>Invite an athlete</button>
    <OpenInvites list={waiting} reload={invites.reload} />
    {inviting && <InviteSheet kind="athlete" onClose={() => { setInviting(false); void invites.reload() }} />}
  </Page>
}

function OpenInvites({ list, reload }: { list: Invite[]; reload: () => void }) {
  const { api } = useApp()
  const { run } = useAction()
  if (!list.length) return null
  return <Section title="Waiting to join"><div className="list">{list.map(i => <div key={i.code}><span className="grow"><span className="strong">{i.label || 'Someone new'}</span><br /><span className="soft">Code <b className="num">{i.code}</b>, works until {day(i.expiresAt)}</span></span>
    <button className="btn small" onClick={() => run(async () => { await api.cancelInvite(i.code); reload() }, 'Invitation cancelled')}>Cancel</button></div>)}</div></Section>
}

function InviteSheet({ kind, onClose }: { kind: 'athlete' | 'coach'; onClose: () => void }) {
  const { api, me, say } = useApp()
  const { busy, run } = useAction()
  const [label, setLabel] = useState(''), [code, setCode] = useState('')
  const link = `${location.origin}${location.pathname}#join-${code}`
  const text = kind === 'athlete' ? `${me.name} invited you to train together. Open ${link} and create an account. If it asks for a code, enter ${code}. The code works once, for 14 days.` : `${me.name} invited you to coach on Training and Coaching. Open ${link} and create an account. If it asks for a code, enter ${code}. The code works once, for 14 days.`
  return <Sheet title={kind === 'athlete' ? 'Invite an athlete' : 'Invite a coach'} onClose={onClose}>
    {!code ? <><Field label="Their name" hint="Only you see this. It helps you remember who the code is for."><input value={label} onChange={e => setLabel(e.target.value)} /></Field>
      <button className="btn main big full" disabled={busy} onClick={() => run(async () => setCode(await api.createInvite(kind, label, me.name)))}>Create code</button></>
      : <><p>Send this message to {label || 'them'}:</p><p className="note" style={{ overflowWrap: 'anywhere', userSelect: 'all' }}>{text}</p>
        <button className="btn main big full" onClick={() => navigator.clipboard.writeText(text).then(() => say('Message copied'), () => say('Press and hold the message to copy it'))}>Copy message</button>
        {kind === 'coach' && <p className="soft">Coaches see only the athletes who accept their own invitations.</p>}</>}
  </Sheet>
}

function Programs() {
  const { api, today } = useApp()
  const { data, error } = useLoad(async () => {
    const list = await api.athletes(today)
    return Promise.all(list.map(async a => ({ ...a, programs: (await api.athlete(a.id))?.programs ?? [] })))
  }, [api, today])
  const [copying, setCopying] = useState<Program>()
  if (!data) return <Wait error={error} />
  const any = data.some(a => a.programs.length)
  return <Page title="Programs">
    {!any && <p className="card">Programs you build will be listed here. Open an athlete to create the first one.</p>}
    {data.filter(a => a.programs.length).map(a => <Section key={a.id} title={a.name}><div className="list">{a.programs.map(p => <div key={p.id} style={{ flexWrap: 'wrap' }}>
      <span className="most"><span className="strong">{p.name}</span><br /><span className="soft">{plural(p.plan.days.length, 'day')} a week, {plural(p.plan.weeks.length, 'week')}</span></span>
      <span className={'tag' + (p.status === 'active' ? ' good' : '')}>{{ active: 'Active', draft: 'Draft', archived: 'Past' }[p.status]}</span>
      <span className="row"><button className="btn small" onClick={() => go(`program-${a.id}-${p.id}`)}>Open</button><button className="btn small" onClick={() => setCopying(p)}>Copy to…</button></span></div>)}</div></Section>)}
    {copying && <Sheet title={`Use “${copying.name}” for`} onClose={() => setCopying(undefined)}><p className="soft">You get a separate copy to adjust. The original does not change.</p>
      <div className="list">{data.map(a => <button key={a.id} onClick={() => go(`program-${a.id}-copy-${copying.id}-${data.find(x => x.programs.includes(copying))!.id}`)}><span className="grow strong">{a.name}</span><span className="chev">›</span></button>)}</div></Sheet>}
  </Page>
}

function Settings() {
  const { api, me, reloadMe, signOut } = useApp()
  const { busy, run } = useAction()
  const [name, setName] = useState(me.name), [inviting, setInviting] = useState(false), [removing, setRemoving] = useState<{ id: string; name: string }>()
  const coaches = useLoad(async () => (me.isOwner ? api.coaches() : []), [api, me.isOwner])
  const invites = useLoad(() => api.invites(), [api])
  return <Page title="Settings">
    <div className="card stack"><Field label="Your name" hint="Athletes see this when you invite them."><input value={name} onChange={e => setName(e.target.value)} /></Field>
      <button className="btn" disabled={busy || !name.trim() || name === me.name} onClick={() => run(async () => { await api.saveProfile(me, name, me.info, null, me.onboarded); await reloadMe() }, 'Saved')}>Save name</button></div>
    {me.isOwner && <>
      <Section title="Coaches"><p className="soft">You manage who can coach. That does not let you see other coaches' athletes or anyone's health information.</p>
        {coaches.error && <p className="note stop">{coaches.error}</p>}
        <div className="list">{(coaches.data ?? []).map(c => <div key={c.id}><span className="grow strong">{c.name || 'Coach'}{c.id === me.id && ' (you)'}</span>{c.id !== me.id && <button className="btn small danger" onClick={() => setRemoving(c)}>Remove</button>}</div>)}</div>
        <button className="btn main full" onClick={() => setInviting(true)}>Invite a coach</button></Section>
      <OpenInvites list={invites.data?.filter(i => i.kind === 'coach') ?? []} reload={invites.reload} /></>}
    <ColorChoice />
    <Install />
    <button className="btn full" onClick={signOut}>Sign out</button>
    {inviting && <InviteSheet kind="coach" onClose={() => { setInviting(false); void invites.reload() }} />}
    {removing && <Confirm title={`Remove ${removing.name}?`} text="They will lose access to all of their athletes right away. The athletes keep their accounts, workouts and history." action="Remove coach" onClose={() => setRemoving(undefined)} onYes={() => run(async () => { await api.removeCoach(removing.id); await coaches.reload() }, 'Coach removed')} />}
  </Page>
}
