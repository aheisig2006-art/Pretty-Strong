import { useEffect, useMemo, useRef, useState } from 'react'
import type { FullWorkout } from '../api/client'
import type { SetLog } from '../training/types'
import { BY_ID, MUSCLES } from '../training/library'
import { counts, findRecords, localDay, setMax, setsPerMuscle, weekStart, weeklyStats } from '../training/strength'
import { Field, Section, day, plural, result } from './kit'

interface Point { at: string; value: number; detail: string }

/** Everything an athlete or their coach sees about results. */
export function ProgressView({ workouts, today }: { workouts: FullWorkout[]; today: string }) {
  const logs = useMemo(() => workouts.flatMap(w => Object.values(w.logs)), [workouts])
  const work = useMemo(() => logs.filter(counts), [logs])
  const records = useMemo(() => findRecords(logs).reverse(), [logs])
  const weeks = useMemo(() => weeklyStats(logs, workouts, today), [logs, workouts, today])
  const names = useMemo(() => {
    const seen = new Map<string, { name: string; n: number }>()
    for (const l of work) seen.set(l.exId, { name: l.name, n: (seen.get(l.exId)?.n ?? 0) + (l.weight ? 1.5 : 1) })
    return [...seen].sort((a, b) => b[1].n - a[1].n)
  }, [work])
  const [chosen, choose] = useState('')
  const [all, setAll] = useState(false)
  if (!work.length) return <p className="card">Results show up here after the first logged workout.</p>
  const exId = chosen || names[0][0]
  const thisWeek = work.filter(l => weekStart(localDay(new Date(l.at))) === weekStart(today))
  const muscles = Object.entries(setsPerMuscle(thisWeek.map(l => ({ exId: l.exId, sets: 1 })))).filter(([m]) => m !== 'balance' && m !== 'mobility').sort((a, b) => b[1] - a[1])
  const most = Math.max(1, ...muscles.map(m => m[1]))
  const block = [...workouts].reverse().find(w => w.status === 'done' && w.weeks)
  const last = weeks.at(-1)!
  const planned = workouts.filter(w => w.date <= today && w.date >= weeks[4].start)
  const done = planned.filter(w => w.status === 'done').length

  return <>
    <div className="stats num">
      <div><b>{last.workouts}</b>{last.workouts === 1 ? 'workout' : 'workouts'} this week</div>
      <div><b>{done} of {planned.length}</b>planned workouts done, last 4 weeks</div>
      <div><b>{records.filter(r => r.at >= weeks[4].start).length}</b>new bests, last 4 weeks</div>
    </div>
    {block && <p className="soft">{block.programName}: week {block.week} of {block.weeks}</p>}

    <Section title="By exercise">
      <Field label="Exercise"><select value={exId} onChange={e => choose(e.target.value)}>{names.map(([id, n]) => <option key={id} value={id}>{n.name}</option>)}</select></Field>
      <ExerciseHistory logs={work.filter(l => l.exId === exId)} exId={exId} />
    </Section>

    <Section title="Personal bests">
      {records.length ? <div className="list">{records.slice(0, all ? 60 : 4).map((r, i) => <div key={i}><span className="grow"><span className="strong">{r.name}</span><br />{r.text}</span><span className="soft small">{day(r.at)}</span></div>)}</div>
        : <p className="card">Beat an earlier result and it will be listed here.</p>}
      {records.length > 4 && <button className="btn plain" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${records.length}`}</button>}
    </Section>

    <Section title="Sets per muscle this week">
      <div className="card stack">
        <p className="soft small">Helper muscles count as half a set.</p>
        {muscles.length ? muscles.map(([m, n]) => <div className="hbar" key={m}><span>{MUSCLES[m as keyof typeof MUSCLES]}</span><div><i style={{ width: `${(n / most) * 100}%` }} /></div><b className="num">{n}</b></div>) : <p>No sets logged yet this week.</p>}
      </div>
    </Section>

    <Section title="Week by week">
      <div className="card"><table className="num"><thead><tr><th>Week of</th><th>Workouts</th><th>Sets</th><th>Total lifted</th></tr></thead>
        <tbody>{[...weeks].reverse().filter(w => w.sets).map(w => <tr key={w.start}><td>{day(w.start).split(', ')[1]}</td><td>{w.workouts}</td><td>{w.sets}</td><td>{Math.round(w.pounds).toLocaleString('en-US')} lb</td></tr>)}</tbody></table></div>
    </Section>
  </>
}

function ExerciseHistory({ logs, exId }: { logs: SetLog[]; exId: string }) {
  const sessions = useMemo(() => {
    const by = new Map<string, SetLog[]>()
    for (const l of logs) by.set(l.workoutId, [...(by.get(l.workoutId) ?? []), l])
    return [...by.values()].map(s => s.sort((a, b) => a.setNo - b.setNo)).sort((a, b) => a[0].at.localeCompare(b[0].at))
  }, [logs])
  const weighted = logs.some(l => setMax(l) > 0), timed = logs.some(l => l.seconds)
  const per = BY_ID[exId]?.perSide
  const points: Point[] = sessions.map(s => {
    const score = (l: SetLog) => (weighted ? setMax(l) : timed ? (l.seconds ?? 0) : (l.reps ?? 0))
    const best = s.reduce((a, b) => (score(b) > score(a) ? b : a))
    return { at: best.at, value: Math.round(score(best)), detail: result(best, per) }
  }).filter(p => p.value > 0)
  const unit = weighted ? 'lb' : timed ? 'sec' : 'reps'
  return (
    <div className="card stack">
      <div><h3>{weighted ? 'Estimated one-rep max' : timed ? 'Longest hold' : 'Most reps in a set'}</h3>
        <p className="soft small">{weighted ? 'The most you could probably lift once, worked out from your best set each day. You never have to test it.' : 'Your best set each day.'}</p></div>
      {points.length > 1 ? <LineChart points={points} unit={unit} /> : <p>One more workout with this exercise and a graph will appear here.</p>}
      <details><summary>All results</summary><table className="num"><thead><tr><th>Date</th><th>Sets</th></tr></thead><tbody>
        {[...sessions].reverse().map(s => <tr key={s[0].workoutId}><td style={{ whiteSpace: 'nowrap' }}>{day(s[0].at)}</td><td>{s.map(l => result(l)).join(', ')}{per ? ' each side' : ''}</td></tr>)}
      </tbody></table></details>
    </div>
  )
}

function LineChart({ points, unit }: { points: Point[]; unit: string }) {
  const box = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(320)
  const [at, setAt] = useState<number | null>(null)
  useEffect(() => { const ro = new ResizeObserver(e => setW(e[0].contentRect.width)); if (box.current) ro.observe(box.current); return () => ro.disconnect() }, [])
  const H = 190, L = 40, R = 14, T = 14, B = 28
  const lo0 = Math.min(...points.map(p => p.value)), hi0 = Math.max(...points.map(p => p.value))
  const gap = [1, 2, 5, 10, 20, 25, 50, 100].find(g => (hi0 - lo0) / g <= 3) ?? 200
  const lo = Math.max(0, Math.floor(lo0 / gap) * gap - (hi0 === lo0 ? gap : 0)), hi = Math.max(lo + gap, Math.ceil(hi0 / gap) * gap)
  const t = points.map(p => new Date(p.at).getTime())
  const x = (i: number) => L + ((t[i] - t[0]) / Math.max(1, t[t.length - 1] - t[0])) * (w - L - R)
  const y = (v: number) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B)
  const show = at ?? points.length - 1
  const p = points[show]
  const near = (px: number) => { let b = 0; points.forEach((_, i) => { if (Math.abs(x(i) - px) < Math.abs(x(b) - px)) b = i }); setAt(b) }
  const ticks = []; for (let v = lo; v <= hi; v += gap) ticks.push(v)
  return (
    <div ref={box}>
      <p aria-live="polite"><b className="num" style={{ fontSize: 25 }}>{p.value} {unit}</b> <span className="soft">{day(p.at)}{p.detail !== `${p.value} ${unit}` && `, ${p.detail}`}</span></p>
      <svg width={w} height={H} role="img" tabIndex={0} aria-label={`From ${points[0].value} ${unit} on ${day(points[0].at)} to ${points.at(-1)!.value} ${unit} on ${day(points.at(-1)!.at)}, over ${plural(points.length, 'workout')}`}
        style={{ display: 'block', touchAction: 'pan-y' }} onPointerMove={e => near(e.nativeEvent.offsetX)} onPointerDown={e => near(e.nativeEvent.offsetX)} onPointerLeave={() => setAt(null)}
        onKeyDown={e => { if (e.key === 'ArrowLeft') setAt(Math.max(0, show - 1)); if (e.key === 'ArrowRight') setAt(Math.min(points.length - 1, show + 1)) }}>
        {ticks.map(v => <g key={v}><line x1={L} x2={w - R} y1={y(v)} y2={y(v)} stroke="var(--line)" /><text x={L - 8} y={y(v) + 5} textAnchor="end" fontSize="14" fill="var(--soft)">{v}</text></g>)}
        <text x={L} y={H - 6} fontSize="14" fill="var(--soft)">{day(points[0].at).split(', ')[1]}</text>
        <text x={w - R} y={H - 6} fontSize="14" fill="var(--soft)" textAnchor="end">{day(points.at(-1)!.at).split(', ')[1]}</text>
        {at !== null && <line x1={x(show)} x2={x(show)} y1={T} y2={H - B} stroke="var(--edge)" />}
        <polyline points={points.map((q, i) => `${x(i)},${y(q.value)}`).join(' ')} fill="none" stroke="var(--accent-text)" strokeWidth="2" strokeLinejoin="round" />
        <circle cx={x(show)} cy={y(p.value)} r="6" fill="var(--accent-text)" stroke="var(--card)" strokeWidth="2" />
      </svg>
    </div>
  )
}
