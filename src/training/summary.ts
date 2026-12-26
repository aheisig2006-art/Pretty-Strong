import type { AthleteInfo, SetLog, Workout } from './types'
import type { Program } from '../api/types'
import { MUSCLES } from './library'
import { addDays, bigThree, counts, weekStart, weekVolume } from './strength'

type Full = Workout & { logs: Record<string, SetLog> }
const set = (s: SetLog) => (s.status === 'skipped' ? 'not done' : `${s.weight ? s.weight + ' lb x ' : ''}${s.seconds ? s.seconds + ' sec' : s.reps}${s.rir === null ? '' : ` @${s.rir} RIR`}`)

/** Plain text for asking an AI or another coach about a program. Holds no name and nothing about health, recovery or cycle. */
export function coachSummary(a: { info: AthleteInfo; programs: Program[] }, workouts: Full[], today: string) {
  const i = a.info, active = a.programs.find(p => p.status === 'active'), week = weekStart(today)
  const about = [i.age && `age ${i.age}`, i.heightIn && `${Math.floor(i.heightIn / 12)} ft ${i.heightIn % 12} in`, i.bodyweight && `${i.bodyweight} lb`, i.experience && `experience: ${i.experience}`, i.goals?.length && `goals: ${i.goals.join(', ')}`, i.protein && `protein at most meals: ${i.protein}`].filter(Boolean)
  const volume = (start: string) => weekVolume(workouts, start).filter(r => r.planned || r.done).map(r => `${MUSCLES[r.muscle]} ${r.done}/${r.planned}`).join(', ') || 'nothing planned'
  const lines = [
    'I coach this athlete. Look at the data below and tell me what you would change in the program, and why.', '',
    `Athlete: ${about.join('; ') || 'no details given'}`,
    `Estimated 1RM: ${bigThree(i.benchmarks, workouts.flatMap(w => Object.values(w.logs))).map(l => `${l.name} ${l.max ? l.max + ' lb' : 'unknown'}`).join(', ')}`, '',
    'Hard sets per muscle, done/planned (helper muscles count half):', ...[-14, -7, 0].map(n => `Week of ${addDays(week, n)}: ${volume(addDays(week, n))}`),
  ]
  if (active) lines.push('', `Current program: ${active.name}, ${active.plan.weeks.length} weeks`, ...active.plan.days.flatMap(d => [`${d.title}:`, ...d.exercises.map(e => `- ${e.name}: ${e.sets} x ${e.seconds ? e.seconds + ' sec' : `${e.repLo}-${e.repHi}`}, ${e.rir} RIR, rest ${e.rest} sec${e.weight ? `, ${e.weight} lb` : ''}`)]))
  const past = workouts.filter(w => w.date <= today && w.date >= addDays(today, -28) && (w.status !== 'scheduled' || w.date < today)).sort((x, y) => x.date.localeCompare(y.date))
  if (past.length) lines.push('', 'Last 4 weeks:')
  for (const w of past) {
    const logs = Object.values(w.logs).filter(l => l.kind === 'work')
    const state = w.status === 'done' ? (w.feedback?.feel ? `done, felt ${w.feedback.feel}` : 'done') : w.status === 'scheduled' ? 'missed' : w.status === 'skipped' ? 'skipped' : 'started'
    lines.push(`${w.date} ${w.title} (${state}${logs.length ? `, ${logs.filter(counts).length} of ${w.prescription.reduce((t, p) => t + p.sets, 0)} sets` : ''})`)
    for (const p of w.prescription) { const s = logs.filter(l => l.key === p.key).sort((x, y) => x.setNo - y.setNo); if (s.length) lines.push(`- ${p.name}: ${s.map(set).join(', ')}`) }
  }
  return lines.join('\n')
}
