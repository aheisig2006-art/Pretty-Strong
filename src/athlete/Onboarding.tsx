import { useState } from 'react'
import type { AthleteInfo, Health } from '../training/types'
import { cleanCode } from '../api/client'
import { Field, go, useAction, useApp, useRoute } from '../ui/kit'
import { Basics, BenchmarkFields, EquipmentFields, ExperienceField, GoalsField, HealthFields, ScheduleFields, Sharing } from './fields'

type Step = 'start' | 'basics' | 'experience' | 'goals' | 'schedule' | 'equipment' | 'strength' | 'health' | 'coach'

export function Onboarding({ suggestedName }: { suggestedName: string }) {
  const { api, me, reloadMe, signOut } = useApp()
  const route = useRoute()
  const { busy, run } = useAction()
  const [name, setName] = useState(me.name || suggestedName)
  const [code, setCode] = useState(route.startsWith('join-') ? route.slice(5) : '')
  const [coach, setCoach] = useState('')
  const [info, setInfo] = useState<AthleteInfo>({ daysPerWeek: 3, minutes: 45, ...me.info })
  const [health, setHealth] = useState<Health>(me.health ?? { items: [], notes: '' })
  const [share, setShare] = useState({ recovery: false, health: false })
  const [step, setStep] = useState<Step>('start')
  const set = (p: Partial<AthleteInfo>) => setInfo(i => ({ ...i, ...p }))

  const steps: Step[] = ['start', 'basics', 'experience', 'goals', 'schedule', 'equipment', ...(info.experience === 'none' ? [] : ['strength' as Step]), 'health', ...(coach ? ['coach' as Step] : [])]
  const at = steps.indexOf(step), last = at === steps.length - 1
  const move = (s: Step) => { setStep(s); window.scrollTo(0, 0) }

  const begin = () => run(async () => {
    if (!name.trim()) throw new Error('Please enter your name.')
    if (cleanCode(code) && !me.coaching) {
      const inv = await api.previewInvite(code)
      if (inv.kind === 'coach') {
        await api.acceptInvite(code, name.trim(), false, false)
        await api.saveProfile({ ...me, isCoach: true }, name, {}, null, false)
        await reloadMe(); go('athletes'); return
      }
      setCoach(inv.from || 'Your coach')
    } else setCoach('')
    move('basics')
  })
  const finish = () => run(async () => {
    await api.saveProfile(me, name, info, health.items.length || health.notes ? health : null)
    if (coach && !me.coaching) await api.acceptInvite(code, name.trim(), share.recovery, share.health)
    go('today'); await reloadMe()
  })
  const next = () => (step === 'start' ? begin() : last ? finish() : move(steps[at + 1]))

  const body: Record<Step, [string, string, React.ReactNode]> = {
    start: ['Welcome', 'A few quick questions, then you are ready to train. You can skip anything marked optional.', <>
      <Field label="What should we call you?"><input autoComplete="name" value={name} onChange={e => setName(e.target.value)} /></Field>
      {!me.coaching && <Field label="Invitation code (optional)" hint="From your coach. You can also add it later."><input autoCapitalize="characters" autoComplete="off" value={code} onChange={e => setCode(e.target.value)} /></Field>}</>],
    basics: ['About you', 'This helps set sensible starting points.', <Basics info={info} set={set} />],
    experience: ['How much strength training have you done?', 'Pick the closest match. There is no wrong answer.', <ExperienceField info={info} set={set} />],
    goals: ['What would you like from training?', 'Choose as many as you like.', <GoalsField info={info} set={set} />],
    schedule: ['When can you train?', '', <ScheduleFields info={info} set={set} />],
    equipment: ['What can you use?', 'Choose everything you have at home or at your gym.', <EquipmentFields info={info} set={set} />],
    strength: ['Do you know any of your numbers?', 'Any recent set counts, such as 95 lb for 8 reps. Leave the rest empty. Please do not test a maximum for this.', <BenchmarkFields info={info} set={set} />],
    health: ['Anything we should know about your health?', 'Optional and private. Your coach sees it only if you choose to share it. This app does not diagnose or treat anything, so check with a doctor if you are unsure about exercising.', <HealthFields health={health} set={setHealth} />],
    coach: [`Train with ${coach}`, '', <Sharing coach={coach} {...share} onChange={(recovery, h) => setShare({ recovery, health: h })} />],
  }
  const [title, text, fields] = body[step]
  const ready = step !== 'experience' || !!info.experience
  return (
    <main className="stack wide">
      <div className="bar" role="progressbar" aria-label="Setup" aria-valuenow={at + 1} aria-valuemin={1} aria-valuemax={steps.length} style={{ background: '#414b50' }}><i style={{ width: `${((at + 1) / steps.length) * 100}%`, background: 'var(--accent-text)' }} /></div>
      <div className="stack tight"><h1>{title}</h1>{text && <p className="soft">{text}</p>}</div>
      {fields}
      <div className="row">{at > 0 ? <button className="btn" onClick={() => move(steps[at - 1])}>Back</button> : <button className="btn plain" onClick={signOut}>Sign out</button>}
        <button className="btn main big grow" disabled={busy || !ready} onClick={next}>{step === 'coach' ? `Agree and start` : last ? 'Finish' : 'Next'}</button></div>
    </main>
  )
}
