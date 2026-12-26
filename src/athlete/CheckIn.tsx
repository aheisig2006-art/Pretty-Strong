import { useMemo, useState } from 'react'
import type { FullWorkout } from '../api/client'
import type { Workout } from '../training/types'
import { addDays } from '../training/strength'
import { SYMPTOMS, advise, describeChange, isSlipping, type Advice, type Answers, type Symptom } from '../training/readiness'
import { PHASES, cycleDay } from '../training/cycle'
import { Chips, Pick, Sheet, go, useApp, useLoad } from '../ui/kit'

/** A few taps before training. It can be skipped, and it never makes a workout harder. */
export function CheckIn({ workout, all, onClose }: { workout: Workout; all: FullWorkout[]; onClose: () => void }) {
  const { api, me, today, say } = useApp()
  const { data: recent } = useLoad(() => api.checkins(), [api])
  const [a, setA] = useState<Answers>({ symptoms: [] })
  const cycle = me.cycle?.on ? cycleDay(me.cycle, today, today) : null, rough = cycle && ['pms', 'due', 'period'].includes(cycle.phase)
  const [unwell, setUnwell] = useState(false)
  const [advice, setAdvice] = useState<Advice>()
  const slipping = useMemo(() => isSlipping(all, all.flatMap(w => Object.values(w.logs))), [all])
  const start = () => { onClose(); go('workout-' + workout.id) }
  const submit = (given: Answers = a) => {
    const r = advise(given, (recent ?? []).map(c => c.answers), slipping)
    // Check-ins can be shared, so the cycle is only mentioned there if she shares that too.
    const { pms, ...rest } = given
    api.saveCheckin(workout, today, me.cycle?.share === 'none' ? rest : { ...rest, pms }, r.level === 'lighter' ? r.change : null)
    if (r.level === 'stop' || r.level === 'urgent') api.tellCoach(me, 'unwell')
    if (r.level === 'go') start(); else setAdvice(r)
  }
  const choose = (use: boolean) => {
    const next = api.answerSuggestion(workout.id, use, me.coaching?.adjustMode ?? 'athlete')
    if (use) api.tellCoach(me, next === 'pending' ? 'approval' : 'lighter', workout.title)
    if (next === 'pending') say(`Sent to ${me.coaching!.coachName}. You can still do less at any time.`)
    start()
  }

  if (advice && advice.level !== 'go') return (
    <Sheet title={advice.title} onClose={onClose}>
      <p className={'note' + (advice.level === 'lighter' ? '' : ' stop')}>{advice.text}</p>
      {advice.level === 'lighter' ? <>
        <ul style={{ margin: 0, paddingInlineStart: 22 }}>{describeChange(advice.change).map(t => <li key={t}>{t[0].toUpperCase() + t.slice(1)}</li>)}</ul>
        <button className="btn main big full" onClick={() => choose(true)}>{me.coaching?.adjustMode === 'coach' ? 'Ask my coach for the lighter version' : 'Use the lighter version'}</button>
        <button className="btn full" onClick={() => choose(false)}>Keep the plan</button>
      </> : <>
        {me.coaching && !me.coaching.shareRecovery && <p className="small soft">Your check-ins are private, so {me.coaching.coachName} will only see that the workout moved. Tell them if you would like their help.</p>}
        <button className="btn main big full" onClick={() => { api.moveWorkout(workout.id, addDays(today, 1)); say('Moved to tomorrow. You can move it again under Training.'); onClose() }}>Move to tomorrow</button>
        <button className="btn full" onClick={onClose}>Close</button>
      </>}
    </Sheet>
  )
  return (
    <Sheet title="Quick Check-In" onClose={onClose}>
      {me.cycle?.on && <div className="stack tight">{cycle && <p><i className={'ph ' + cycle.phase} /> <b>{PHASES[cycle.phase]}</b>, day {cycle.day}{!cycle.logged && ' (estimated)'}</p>}
        <Pick on={!!a.pms} onClick={() => setA({ ...a, pms: !a.pms })} title={cycle?.phase === 'period' ? 'My period is hitting me today' : rough ? "Yep, I'm PMSing" : 'My cycle is getting in the way today'} sub="You will get an easier version of this workout" /></div>}
      <Chips label="Sleep last night" options={[['under5', 'Under 5 h'], ['5to7', '5 to 7 h'], ['over7', 'Over 7 h']]} value={a.sleep ? [a.sleep] : []} onChange={([v]) => setA({ ...a, sleep: v as Answers['sleep'] })} />
      <Chips label="Energy" options={[['low', 'Low'], ['ok', 'Okay'], ['good', 'Good']]} value={a.energy ? [a.energy] : []} onChange={([v]) => setA({ ...a, energy: v as Answers['energy'] })} />
      <Chips label="Eaten today?" options={[['yes', 'Yes'], ['little', 'A little'], ['no', 'Not yet']]} value={a.eaten ? [a.eaten] : []} onChange={([v]) => setA({ ...a, eaten: v as Answers['eaten'] })} />
      <Chips label="Muscle soreness" options={[['none', 'None'], ['some', 'Some'], ['a_lot', 'A lot']]} value={a.soreness ? [a.soreness] : []} onChange={([v]) => setA({ ...a, soreness: v as Answers['soreness'] })} />
      <Chips label="Stress" options={[['low', 'Low'], ['some', 'Some'], ['high', 'High']]} value={a.stress ? [a.stress] : []} onChange={([v]) => setA({ ...a, stress: v as Answers['stress'] })} />
      <Pick on={unwell} onClick={() => { setUnwell(!unwell); setA({ ...a, symptoms: [] }) }} title="Something feels wrong today" sub="Dizziness, pain, sickness or anything unusual" />
      {unwell && <Chips<Symptom> many label="What are you noticing?" options={Object.entries(SYMPTOMS) as [Symptom, string][]} value={a.symptoms} onChange={symptoms => setA({ ...a, symptoms })} />}
      <button className="btn main big full" disabled={unwell && !a.symptoms.length} onClick={() => submit()}>Continue</button>
      {!unwell && <><button className="btn full" onClick={() => submit({ ...a, lowDay: true })}>Make it a low recovery day</button><button className="btn plain" onClick={start}>Skip check-in</button></>}
    </Sheet>
  )
}
