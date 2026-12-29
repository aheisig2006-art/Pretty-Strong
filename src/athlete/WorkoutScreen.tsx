import { useEffect, useMemo, useState } from 'react'
import type { FullWorkout } from '../api/client'
import type { Prescribed, SetLog } from '../training/types'
import { applyChange, lighter } from '../training/readiness'
import { findRecords, newWeight, nextTarget, previousSets, round5, type Pr } from '../training/strength'
import { Icon, Page, Pick, RIR_HELP, Sheet, Stepper, clock, go, planText, plural, rest as restText, result, useApp } from '../ui/kit'
import { PhaseLine } from './Cycle'
import { useRestTimer } from '../ui/timer'

type Draft = { weight: number | null; reps: number | null; seconds: number | null; rir: number | null }
const id = (key: string, kind: string, n: number) => `${key}_${kind}_${n}`

export function WorkoutScreen({ workout: w, all }: { workout: FullWorkout; all: FullWorkout[] }) {
  const { api, me } = useApp()
  const timer = useRestTimer()
  const extraRest = me.coaching?.extraRest ?? 0
  const change = w.suggestionStatus === 'used' ? w.suggestion : null
  const plan = useMemo(() => w.prescription.map(p => { const q = applyChange(p, change); return { ...q, rest: q.rest + extraRest } }), [w.prescription, change, extraRest])
  const past = useMemo(() => all.filter(x => x.id !== w.id).flatMap(x => Object.values(x.logs)), [all, w.id])
  const setsFor = (p: Prescribed) => { const most = Math.max(0, ...Object.values(w.logs).filter(l => l.key === p.key && l.kind === 'work').map(l => l.setNo)); return Math.max(p.sets, most) }
  const complete = (p: Prescribed) => Array.from({ length: p.sets }, (_, i) => w.logs[id(p.key, 'work', i + 1)]).every(Boolean)

  const [at, setAt] = useState(() => Math.max(0, plan.findIndex(p => !complete(p))))
  const [help, setHelp] = useState<'rir' | 'how' | 'stop' | 'finish' | 'note'>()
  const [editing, setEditing] = useState('')
  const [drafts, setDrafts] = useState<Record<string, Draft>>({})
  const wasDone = w.status === 'done'
  // Opening a workout starts it. Correcting a finished one does not change its times.
  useEffect(() => { if (w.status === 'scheduled' || w.status === 'skipped') api.startWorkout(w.id) }, [api, w.id, w.status])

  const p = plan[at]
  const prev = useMemo(() => previousSets(past, p.exId), [past, p.exId])
  const fresh = useMemo(() => newWeight(w.prescription[at], all.filter(x => x.id !== w.id)), [w, at, all])
  const targets = useMemo(() => nextTarget(p, prev, w.autoProgress, fresh).map(t => ({ ...t, weight: t.weight === null ? null : lighter(t.weight, change) })), [p, prev, w.autoProgress, fresh, change])
  const n = setsFor(p)
  const logged = (kind: 'work' | 'warmup', i: number): SetLog | undefined => w.logs[id(p.key, kind, i)]
  const earlier = (i: number) => { for (let k = i - 1; k > 0; k--) { const l = logged('work', k); if (l?.status === 'done') return l } }

  const value = (i: number): Draft => {
    const d = drafts[id(p.key, 'work', i)], l = logged('work', i)
    if (d) return d
    if (l) return { weight: l.weight, reps: l.reps, seconds: l.seconds, rir: l.rir }
    const t = targets[Math.min(i, targets.length) - 1]
    // If they changed the weight on an earlier set today, carry that on.
    const e = earlier(i), et = e && targets[Math.min(e.setNo, targets.length) - 1]
    const weight = e && et && e.weight !== et.weight ? e.weight : t.weight
    return { weight, reps: t.reps, seconds: t.seconds, rir: p.rir }
  }
  const save = (i: number, v: Draft, status?: SetLog['status'], reason = '') => {
    const low = !p.seconds && (v.reps ?? 0) < p.repLo
    api.logSet({ workoutId: w.id, key: p.key, kind: 'work', setNo: i, exId: p.exId, name: p.name, ...v, status: status ?? (low ? 'incomplete' : 'done'), reason, at: logged('work', i)?.at ?? new Date().toISOString() })
  }
  const change1 = (i: number, patch: Partial<Draft>) => {
    const v = { ...value(i), ...patch }
    if (logged('work', i)) save(i, v) // correcting a saved set saves straight away
    else setDrafts(d => ({ ...d, [id(p.key, 'work', i)]: v }))
  }
  const tick = (i: number) => {
    if (logged('work', i)) { api.unlogSet({ workoutId: w.id, key: p.key, kind: 'work', setNo: i }); setEditing(''); return }
    save(i, value(i)); setEditing('')
    if (!wasDone) timer.start(p.rest)
  }
  const active = Array.from({ length: n }, (_, i) => i + 1).find(i => !logged('work', i))
  const openSet = editing.startsWith(p.key) ? +editing.split(':')[1] : wasDone ? undefined : active
  const move = (i: number) => { setAt(i); setEditing(''); window.scrollTo(0, 0) }
  const lastOne = at === plan.length - 1
  const warm = warmups(p, value(1).weight)

  return (
    <Page>
      <div className="stack tight">
        <div className="row between"><button className="back" onClick={() => go(wasDone ? 'view-' + w.id : 'today')}>‹ {wasDone ? 'Back to results' : 'Leave and finish later'}</button>{!wasDone && w.startedAt && <Elapsed from={w.startedAt} />}</div>
        <div className="dots">{plan.map((x, i) => <button key={x.key} aria-label={`${x.name}${complete(x) ? ', finished' : ''}`} className={(i === at ? 'on' : '') + (complete(x) ? ' ok' : '')} onClick={() => move(i)}><i /></button>)}</div>
        <p className="soft">Exercise {at + 1} of {plan.length}{w.suggestionStatus === 'used' ? ', lighter day' : ''}</p>
        {at === 0 && !wasDone && <PhaseLine />}
        <h1>{p.name}</h1>
        <p>{planText(p)}. Stop at about <b>{p.rir} RIR</b>. Rest {restText(p.rest)}.</p>
        <div className="row wrap"><button className="btn small" onClick={() => setHelp('how')}>How to do it</button><button className="btn small" onClick={() => setHelp('rir')}>What's RIR?</button></div>
      </div>
      {p.notes && <p className="note"><b>{me.coaching?.coachName ?? 'Note'}:</b> {p.notes}</p>}

      {warm.length > 0 && !wasDone && <section className="stack tight"><h3>Warm-Up Sets</h3><div className="card" style={{ padding: 0 }}>{warm.map((s, i) => {
        const on = !!logged('warmup', i + 1)
        return <div className="set" key={i}><div className="line"><span className="no">W{i + 1}</span><span className="grow num">{result({ ...s, seconds: null })}</span>
          <button className="tick" aria-pressed={on} aria-label={`Warm-up ${i + 1} done`} onClick={() => { if (on) api.unlogSet({ workoutId: w.id, key: p.key, kind: 'warmup', setNo: i + 1 }); else api.logSet({ workoutId: w.id, key: p.key, kind: 'warmup', setNo: i + 1, exId: p.exId, name: p.name, weight: s.weight, reps: s.reps, seconds: null, rir: null, status: 'done', reason: '', at: new Date().toISOString() }) }}><Icon name="check" /></button></div></div>
      })}</div></section>}

      <section className="stack tight"><h3>Working Sets</h3>
        {targets[0].why && !wasDone && <p className="soft">{targets[0].why}</p>}
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>{Array.from({ length: n }, (_, k) => {
          const i = k + 1, l = logged('work', i), v = value(i), before = prev[Math.min(k, prev.length - 1)], big = openSet === i
          const need = !p.bodyweight && v.weight === null
          return <div className={'set' + (big ? ' now' : '')} key={i}>
            <div className="line"><span className="no">{i}</span>
              <button className="body" aria-expanded={big} onClick={() => setEditing(big && l ? '' : `${p.key}:${i}`)}>
                <span className="strong num" style={{ fontSize: 19 }}>{l?.status === 'skipped' ? 'Not done' : need ? 'Choose a weight' : result(v)}</span>{l && l.status !== 'skipped' && l.rir !== null && <span className="soft">, {l.rir} RIR</span>}<br />
                <span className="soft small num">{before ? `Last time ${result(before)}` : 'First time'}</span></button>
              <button className="tick" aria-pressed={!!l && l.status !== 'skipped'} disabled={!l && need} aria-label={`Set ${i} done`} onClick={() => tick(i)}><Icon name="check" /></button></div>
            {big && <>
              <div className={p.bodyweight ? '' : 'two'}>
                {!p.bodyweight && <Stepper label="Weight (lb)" step={5} value={v.weight} onChange={weight => change1(i, { weight })} />}
                {p.seconds ? <Stepper label="Seconds" step={5} max={3600} value={v.seconds} onChange={seconds => change1(i, { seconds })} /> : <Stepper label={p.perSide ? 'Reps each side' : 'Reps'} max={200} value={v.reps} onChange={x => change1(i, { reps: x === null ? null : Math.round(x) })} />}
              </div>
              {!p.seconds && <div className="step"><span>RIR (reps you had left)</span><div className="rir" role="radiogroup" aria-label="RIR" style={{ border: 0, background: 'none' }}>{[0, 1, 2, 3, 4, 5].map(r => <button key={r} role="radio" aria-checked={v.rir === r} onClick={() => change1(i, { rir: r })} style={{ width: 'auto', fontSize: 18 }}>{r === 5 ? '5+' : r}</button>)}</div></div>}
              {l && <button className="btn small" onClick={() => setEditing('')}>Done editing</button>}
            </>}
          </div>
        })}</div>
        <div className="row wrap"><button className="btn small" onClick={() => setHelp('note')}>{w.exNotes?.[p.key] ? 'Edit note' : 'Add a note'}</button>{!wasDone && active && <button className="btn small" onClick={() => setHelp('stop')}>I can't do this</button>}</div>
      </section>

      <div className="row">{at > 0 && <button className="btn big" onClick={() => move(at - 1)}>Previous</button>}
        {!lastOne ? <button className={'btn big grow' + (active ? '' : ' main')} onClick={() => move(at + 1)}>Next: {plan[at + 1].name}</button>
          : <button className={'btn big grow' + (active ? '' : ' main')} onClick={() => (wasDone ? go('view-' + w.id) : setHelp('finish'))}>{wasDone ? 'Finished correcting' : 'Finish workout'}</button>}</div>
      {!lastOne && !wasDone && <button className="btn plain" onClick={() => setHelp('finish')}>End workout early</button>}
      {timer.active && <div style={{ height: 90 }} />}

      {help === 'rir' && <Sheet title="What's RIR?" onClose={() => setHelp(undefined)}><p>{RIR_HELP}</p><p className="soft">Not sure? Take your best guess. It gets easier with practice.</p></Sheet>}
      {help === 'how' && <Sheet title={p.name} onClose={() => setHelp(undefined)}><p>{p.how}</p><p className="soft">Stop if you feel sharp pain, dizziness or chest discomfort.</p></Sheet>}
      {help === 'note' && <Note text={w.exNotes?.[p.key] ?? ''} onClose={() => setHelp(undefined)} onSave={t => { api.saveExNote(w.id, p.key, t); setHelp(undefined) }} />}
      {help === 'stop' && <CannotDo onClose={() => setHelp(undefined)} onPick={(reason, message) => {
        for (let i = 1; i <= n; i++) if (!logged('work', i)) save(i, { weight: null, reps: null, seconds: null, rir: null }, 'skipped', reason)
        if (!wasDone) api.tellCoach(me, 'stopped', p.name)
        timer.clear()
        if (!message) { setHelp(undefined); if (!lastOne) move(at + 1) }
      }} onEnd={() => setHelp('finish')} onNext={() => { setHelp(undefined); if (!lastOne) move(at + 1) }} />}
      {help === 'finish' && <Finish w={w} past={past} plan={plan} onClose={() => setHelp(undefined)} />}
      {timer.active && !help && <div className="timer"><div className="in">
        <div className="row between"><span aria-live="polite">{timer.left ? (timer.paused ? 'Rest paused' : 'Rest') : 'Rest time is up. Start your next set only when you feel ready.'}</span><time>{clock(timer.left)}</time></div>
        <div className="bar"><i style={{ width: `${timer.total ? (timer.left / timer.total) * 100 : 0}%` }} /></div>
        <div className="row">{timer.left > 0 && <button className="btn" onClick={timer.toggle}>{timer.paused ? 'Resume' : 'Pause'}</button>}<button className="btn" onClick={() => timer.add(30)}>+30 sec</button><button className="btn" onClick={timer.reset}>Restart</button><button className="btn" onClick={timer.clear}>{timer.left ? 'Skip' : 'Close'}</button></div>
      </div></div>}
    </Page>
  )
}

function warmups(p: Prescribed, weight: number | null) {
  if (!p.warmups || !weight) return []
  const floor = p.how && /bar/i.test(p.how) && p.name.startsWith('Barbell') ? 45 : 5
  const share = p.warmups === 1 ? [0.6] : p.warmups === 2 ? [0.5, 0.75] : [0.4, 0.6, 0.8]
  const list = share.map((s, i) => ({ weight: Math.max(floor, round5(weight * s)), reps: [8, 5, 3][i] }))
  return list.filter((s, i) => s.weight < weight && (i === 0 || s.weight > list[i - 1].weight))
}

function Elapsed({ from }: { from: string }) {
  const [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick(n => n + 1), 15000); return () => clearInterval(t) }, [])
  const m = Math.max(0, Math.floor((Date.now() - +new Date(from)) / 60000))
  return <span className="soft num">{m < 300 ? `${m} min` : ''}</span>
}

function Note({ text, onSave, onClose }: { text: string; onSave: (t: string) => void; onClose: () => void }) {
  const [t, set] = useState(text)
  return <Sheet title="Note for this exercise" onClose={onClose}><textarea aria-label="Note" autoFocus value={t} onChange={e => set(e.target.value)} placeholder="For example: seat on hole 4, felt easy" /><button className="btn main full" onClick={() => onSave(t.trim())}>Save note</button></Sheet>
}

const REASONS: [string, string, boolean][] = [['Pain', 'It hurts', true], ['Dizzy or unwell', 'I feel dizzy or unwell', true], ['Too hard today', 'It is too hard today', false], ['Equipment not available', 'The equipment is not available', false], ['Out of time', 'I am out of time', false], ['Other', 'Another reason', false]]
function CannotDo({ onPick, onClose, onEnd, onNext }: { onPick: (reason: string, message: boolean) => void; onClose: () => void; onEnd: () => void; onNext: () => void }) {
  const { me } = useApp()
  const [warn, setWarn] = useState('')
  if (warn) return <Sheet title="Stopping is the right call" onClose={onNext}>
    <p className="note stop">{warn === 'Pain' ? 'Do not push through sharp or unusual pain. Skip anything else that brings it on.' : 'Sit or lie down until it passes, and end the workout for today. If you have chest pain, faint, or it does not pass, get medical help. In an emergency call 911.'}</p>
    <button className="btn main big full" onClick={onEnd}>End the workout</button>{warn === 'Pain' && <button className="btn full" onClick={onNext}>Go to an exercise that does not hurt</button>}</Sheet>
  return <Sheet title="What's getting in the way?" onClose={onClose}><p className="soft">The sets you have left will be marked as not done.{me.coaching ? ' Your coach will see the reason.' : ''}</p>
    <div className="stack">{REASONS.map(([r, t, m]) => <Pick key={r} one on={false} title={t} onClick={() => { onPick(r, m); if (m) setWarn(r) }} />)}</div></Sheet>
}

function Finish({ w, past, plan, onClose }: { w: FullWorkout; past: SetLog[]; plan: Prescribed[]; onClose: () => void }) {
  const { api, me } = useApp()
  const [feel, setFeel] = useState(w.feedback?.feel ?? ''), [note, setNote] = useState(w.feedback?.note ?? '')
  const mine = Object.values(w.logs).filter(l => l.kind === 'work' && l.status !== 'skipped')
  const total = plan.reduce((t, p) => t + p.sets, 0)
  const records: Pr[] = useMemo(() => findRecords([...past, ...mine]).filter(r => mine.some(l => l.at === r.at && l.exId === r.exId)), [past, mine])
  const mins = w.startedAt ? Math.round((Date.now() - +new Date(w.startedAt)) / 60000) : 0
  return <Sheet title={mine.length >= total ? 'Workout Complete' : 'End this workout?'} onClose={onClose}>
    <p>{plural(mine.length, 'set')} done of {total}{mins > 0 && mins < 300 ? ` in ${plural(mins, 'minute')}` : ''}.{mine.length < total && ' Anything you did not log is left blank, which is fine.'}</p>
    {records.length > 0 && <div className="note stack tight"><b>New personal {records.length === 1 ? 'best' : 'bests'}</b>{records.map((r, i) => <span key={i}>{r.name}: {r.text}</span>)}</div>}
    <fieldset role="radiogroup"><legend>How did it feel?</legend><div className="chips">{[['easy', 'Too easy'], ['right', 'About right'], ['hard', 'Too hard']].map(([v, t]) => <button key={v} type="button" className="chip" role="radio" aria-checked={feel === v} onClick={() => setFeel(v)}>{t}</button>)}</div></fieldset>
    <label className="field"><span>Anything to add? (optional)</span><textarea value={note} onChange={e => setNote(e.target.value)} /><small>{me.coaching ? `${me.coaching.coachName} will see this.` : ''}</small></label>
    <button className="btn main big full" onClick={() => { api.finishWorkout(w, { feel: feel || undefined, note: note.trim() || undefined }); if (w.status !== 'done') api.tellCoach(me, mine.length < total * 0.6 ? 'short' : 'finished', w.title); go('view-' + w.id) }}>Save and finish</button>
  </Sheet>
}
