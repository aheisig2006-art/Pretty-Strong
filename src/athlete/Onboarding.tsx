import { useState } from 'react'
import type { AthleteInfo, Health } from '../training/types'
import { cleanCode } from '../api/client'
import { Field, Pick, go, useAction, useApp, useRoute, useWhileWaiting } from '../ui/kit'
import { Basics, EquipmentQuick, ExperienceField, FoodFields, WhoSees, GoalsField, HealthFields, ScheduleFields, Sharing } from './fields'

type Step = 'start' | 'experience' | 'goals' | 'schedule' | 'equipment' | 'details' | 'health' | 'coach'

/** Short on purpose. Everything else (known lifts, preferences, cycle) can be added in Profile. */
export function Onboarding({ suggestedName }: { suggestedName: string }) {
  const { api, me, reloadMe, signOut } = useApp()
  const route = useRoute()
  const { busy, run } = useAction()
  const linked = route.startsWith('join-') ? route.slice(5) : ''
  const [name, setName] = useState(me.name || suggestedName)
  const [role, setRole] = useState<'train' | 'solo' | 'coach' | undefined>(linked ? 'train' : undefined)
  const [code, setCode] = useState(linked)
  const [coach, setCoach] = useState('')
  const [info, setInfo] = useState<AthleteInfo>({ daysPerWeek: 3, minutes: 45, ...me.info })
  const [health, setHealth] = useState<Health>(me.health ?? { items: [], notes: '' })
  const [share, setShare] = useState({ recovery: false, health: false })
  const [step, setStep] = useState<Step>('start')
  const set = (p: Partial<AthleteInfo>) => setInfo(i => ({ ...i, ...p }))

  if (me.askedToCoach) return <WaitingToCoach />

  const steps: Step[] = ['start', 'experience', 'goals', 'schedule', 'equipment', 'details', 'health', ...(coach ? ['coach' as Step] : [])]
  const at = steps.indexOf(step), last = at === steps.length - 1
  const move = (s: Step) => { setStep(s); window.scrollTo(0, 0) }

  const begin = () => run(async () => {
    if (!name.trim()) throw new Error('Please enter your name.')
    if (role === 'coach') { await api.askToCoach(me, name); await reloadMe(); return }
    setCoach(role === 'train' && cleanCode(code) && !me.coaching && !me.askedCoach ? (await api.findCoach(code)).name || 'Your coach' : '')
    move('experience')
  })
  const finish = () => run(async () => {
    await api.saveProfile(me, name, { ...info, askedDetails: true }, health.items.length || health.notes ? health : null)
    if (coach) await api.askCoach(code, name, share.recovery, share.health)
    // Someone on their own goes straight to getting a program.
    go(role === 'solo' && !me.coaching && !me.askedCoach ? 'plan-new' : 'today'); await reloadMe()
  })
  const next = () => (step === 'start' ? begin() : last ? finish() : move(steps[at + 1]))

  const body: Record<Step, [string, string, React.ReactNode]> = {
    start: ['Welcome', '', <>
      <Field label="What is your name?"><input autoComplete="name" value={name} onChange={e => setName(e.target.value)} /></Field>
      {!linked && <div className="stack" role="radiogroup" aria-label="How will you use the app?">
        <Pick one on={role === 'train'} onClick={() => setRole('train')} title="I have a coach" sub="You will need their code" />
        <Pick one on={role === 'solo'} onClick={() => setRole('solo')} title="I'm training on my own" sub="Get a program made for you, or build your own" />
        {!me.isCoach && !me.isOwner && <Pick one on={role === 'coach'} onClick={() => setRole('coach')} title="I'm a coach" />}</div>}
      {role === 'train' && !me.coaching && !me.askedCoach && <Field label="Your coach's code" hint="Often their first name. Don't have it yet? Leave this empty and add it later."><input autoCapitalize="characters" autoComplete="off" value={code} onChange={e => setCode(e.target.value)} /></Field>}</>],
    experience: ['How much strength training have you done?', '', <ExperienceField info={info} set={set} />],
    goals: ['What do you want most?', 'Pick one or more.', <GoalsField info={info} set={set} />],
    schedule: ['When can you train?', '', <ScheduleFields info={info} set={set} />],
    equipment: ['Where will you train?', '', <EquipmentQuick info={info} set={set} />],
    details: ['A Few Details About You', '', <><WhoSees coach={coach} /><Basics info={info} set={set} /><FoodFields info={info} set={set} /></>],
    health: ['Anything we should know about your health?', role === 'solo' ? 'Private. We use it to leave out exercises that are not right for you. If you are unsure about exercising, ask your doctor first.' : 'Optional and private. Your coach sees it only if you share it. If you are unsure about exercising, ask your doctor first.', <HealthFields health={health} set={setHealth} />],
    coach: [`Train with ${coach}`, '', <Sharing coach={coach} {...share} onChange={(recovery, h) => setShare({ recovery, health: h })} />],
  }
  const [title, text, fields] = body[step]
  const ready = step === 'start' ? !!role : step === 'experience' ? !!info.experience : step === 'equipment' ? !!info.equipment : true
  return (
    <main className="stack wide">
      {role !== 'coach' && <div className="bar" role="progressbar" aria-label="Setup" aria-valuenow={at + 1} aria-valuemin={1} aria-valuemax={steps.length} style={{ background: '#46464e' }}><i style={{ width: `${((at + 1) / steps.length) * 100}%`, background: 'var(--accent-text)' }} /></div>}
      <div className="stack tight"><h1>{title}</h1>{text && <p className="soft">{text}</p>}</div>
      {fields}
      <div className="row">{at > 0 ? <button className="btn" onClick={() => move(steps[at - 1])}>Back</button> : <button className="btn plain" onClick={signOut}>Sign out</button>}
        <button className="btn main big grow" disabled={busy || !ready} onClick={next}>{step === 'coach' ? `Ask ${coach} to coach me` : last ? 'Finish' : role === 'coach' ? 'Continue' : 'Next'}</button></div>
    </main>
  )
}

function WaitingToCoach() {
  const { api, me, reloadMe, signOut } = useApp()
  const { busy, run } = useAction()
  useWhileWaiting(reloadMe)
  return <main className="stack wide"><div className="card stack"><h1>Almost there, {me.name.split(' ')[0]}</h1>
    <p>The app's owner needs to approve you as a coach. Let them know you signed up. This screen changes by itself when they do.</p></div>
    <button className="btn full" disabled={busy} onClick={() => run(async () => { await api.cancelAskToCoach(); await reloadMe() })}>I'm not a coach, go back</button>
    <button className="btn plain" onClick={signOut}>Sign out</button></main>
}
