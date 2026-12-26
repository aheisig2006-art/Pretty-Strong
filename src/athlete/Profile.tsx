import { useState, type ReactNode } from 'react'
import type { AthleteInfo, Health } from '../training/types'
import { Confirm, Field, Page, Pick, RIR_HELP, Section, Sheet, height, useAction, useApp, useRoute, useWhileWaiting } from '../ui/kit'
import { ColorChoice, Install, Notifications } from '../ui/Options'
import { getAlerts, setAlerts } from '../ui/timer'
import { Basics, BenchmarkFields, EXPERIENCE, EquipmentFields, ExperienceField, FOOD, FoodFields, GoalsField, PROTEIN, goalLabel, HealthFields, ScheduleFields, Sharing, healthLabel } from './fields'

/** Enter the coach's code, see whose it is, then ask. The coach accepts on their side. */
export function JoinCoach() {
  const { api, me, reloadMe } = useApp()
  const { busy, run } = useAction()
  const route = useRoute()
  const [code, setCode] = useState(route.startsWith('join-') ? route.slice(5) : ''), [from, setFrom] = useState(''), [share, setShare] = useState({ recovery: false, health: false })
  useWhileWaiting(reloadMe, !!me.askedCoach)
  if (me.askedCoach) return <div className="card stack"><h2>Waiting for {me.askedCoach}</h2><p>{me.askedCoach} needs to accept you. Your workouts will show up here after that.</p>
    <button className="btn" disabled={busy} onClick={() => run(async () => { await api.cancelAsk(); await reloadMe() }, 'Request cancelled')}>Cancel request</button></div>
  return <div className="card stack"><h2>Join Your Coach</h2>
    <Field label="Your coach's code" hint="Often their first name."><input autoCapitalize="characters" autoComplete="off" value={code} onChange={e => setCode(e.target.value)} /></Field>
    <button className="btn main full" disabled={busy || code.trim().length < 3} onClick={() => run(async () => setFrom((await api.findCoach(code)).name || 'Your coach'))}>Continue</button>
    {from && <Sheet title={`Train with ${from}`} onClose={() => setFrom('')}><Sharing coach={from} {...share} onChange={(recovery, health) => setShare({ recovery, health })} />
      <button className="btn main big full" disabled={busy} onClick={() => run(async () => { await api.askCoach(code, me.name, share.recovery, share.health); setFrom(''); await reloadMe() }, `${from} has been asked`)}>Ask {from} to coach me</button></Sheet>}</div>
}

export function Profile() {
  const { api, me, reloadMe, signOut } = useApp()
  const { busy, run } = useAction()
  const [edit, setEdit] = useState<string>()
  const [name, setName] = useState(me.name), [info, setInfo] = useState<AthleteInfo>(me.info), [health, setHealth] = useState<Health>(me.health ?? { items: [], notes: '' })
  const [leaving, setLeaving] = useState(false), [alerts, setA] = useState(getAlerts)
  const set = (p: Partial<AthleteInfo>) => setInfo(i => ({ ...i, ...p }))
  const c = me.coaching
  const rows: [string, string, ReactNode][] = [
    ['About you', [me.info.age && `${me.info.age} years`, height(me.info.heightIn), me.info.bodyweight && `${me.info.bodyweight} lb`].filter(Boolean).join(', ') || 'Not filled in', <><Field label="Name"><input value={name} onChange={e => setName(e.target.value)} /></Field><Basics info={info} set={set} /></>],
    ['Experience', EXPERIENCE.find(e => e[0] === me.info.experience)?.[1] ?? 'Not chosen', <ExperienceField info={info} set={set} />],
    ['Goals', (me.info.goals ?? []).map(goalLabel).join(', ') || 'Not chosen', <GoalsField info={info} set={set} />],
    ['Schedule', `${me.info.daysPerWeek ?? 3} days a week, ${me.info.minutes ?? 45} minutes`, <ScheduleFields info={info} set={set} />],
    ['Equipment', me.info.equipment?.length ? `${me.info.equipment.length} types` : 'None', <EquipmentFields info={info} set={set} />],
    ['Food', [me.info.protein && `Protein: ${PROTEIN.find(p => p[0] === me.info.protein)?.[1].toLowerCase()}`, me.info.foodTracking && `Tracks food: ${FOOD.find(p => p[0] === me.info.foodTracking)?.[1].toLowerCase()}`].filter(Boolean).join(', ') || 'Not filled in', <FoodFields info={info} set={set} />],
    ['PRs and Best Lifts', Object.keys(me.info.benchmarks ?? {}).length ? 'Added' : 'Not added', <BenchmarkFields info={info} set={set} />],
    ['Health', me.health?.items.length ? me.health.items.map(i => healthLabel(i.key)).join(', ') : 'Nothing added', <HealthFields health={health} set={setHealth} />],
  ]
  const open = rows.find(r => r[0] === edit)
  const alert = (p: Partial<typeof alerts>) => { const n = { ...alerts, ...p }; setA(n); setAlerts(n) }
  return <Page title={me.name}>
    <div className="list"><a href="#recovery" onClick={() => window.scrollTo(0, 0)}><span className="grow"><span className="strong">Cycle Tracking</span><br /><span className="soft">{me.cycle?.on ? 'On' : 'Off'}</span></span><span className="chev">›</span></a>{rows.map(([t, v]) => <button key={t} onClick={() => setEdit(t)}><span className="grow"><span className="strong">{t}</span><br /><span className="soft">{v}</span></span><span className="chev">›</span></button>)}</div>
    {c ? <Section title="Your coach"><div className="card stack"><h3>{c.coachName}</h3>
      <Sharing coach={c.coachName} recovery={c.shareRecovery} health={c.shareHealth} onChange={(r, h) => run(async () => { await api.setSharing(r, h); await reloadMe() }, 'Sharing updated')} />
      <button className="btn danger" onClick={() => setLeaving(true)}>Stop training with {c.coachName}</button></div></Section> : <JoinCoach />}
    <Section title="Rest timer"><div className="stack"><Pick on={alerts.sound} onClick={() => alert({ sound: !alerts.sound })} title="Play a sound when rest ends" /><Pick on={alerts.vibrate} onClick={() => alert({ vibrate: !alerts.vibrate })} title="Vibrate when rest ends" sub="iPhones do not allow this for web apps" /></div></Section>
    <Notifications />
    <ColorChoice />
    <Install />
    <details className="card"><summary>What is “reps left”?</summary><p>{RIR_HELP}</p></details>
    <button className="btn full" onClick={signOut}>Sign out</button>
    {open && <Sheet title={open[0]} onClose={() => { setEdit(undefined); setInfo(me.info); setHealth(me.health ?? { items: [], notes: '' }); setName(me.name) }}>{open[2]}
      <button className="btn main big full" disabled={busy} onClick={async () => { if (await run(async () => { await api.saveProfile(me, name, info, edit === 'Health' ? health : null); await reloadMe() }, 'Saved')) setEdit(undefined) }}>Save</button></Sheet>}
    {leaving && c && <Confirm title={`Stop training with ${c.coachName}?`} text={`${c.coachName} will lose access to everything right away. You keep your workouts and results. To reconnect, ask again with their code.`} action="Stop training together" onClose={() => setLeaving(false)} onYes={() => run(async () => { await api.endCoaching(); await reloadMe() }, 'Your coach no longer has access')} />}
  </Page>
}
