import { makeExercise, restFor } from './generate'
import { BY_ID, LIBRARY } from './library'
import { titleCase } from './title'
import type { Exercise, Muscle, Plan, Prescribed, ProgramDay } from './types'

// Turns a program someone already follows into one the app can run: typed or pasted text,
// or a backup file from The System. Adapted from The System's importer. It is plain pattern
// matching, so the result is always shown first, with anything it was unsure about.

export interface Imported { plan: Plan; name: string }

const DAY_NAMES = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']
/** Weekdays to use when the program does not name them. */
const SPREAD = [[], [1], [1, 4], [1, 3, 5], [1, 2, 4, 5], [1, 2, 3, 4, 5], [1, 2, 3, 4, 5, 6], [0, 1, 2, 3, 4, 5, 6]]
/** How long to repeat a typed program for. It can be changed before starting. */
const WEEKS = 4

/** Common names and short forms, in the simplified spelling `words` gives. */
const ALIASES: Record<string, string> = {
  squat: 'back_squat', 'back squat': 'back_squat', 'front squat': 'front_squat', 'goblet squat': 'goblet_squat', 'db goblet squat': 'goblet_squat', 'hack squat': 'hack_squat', 'leg press': 'leg_press',
  deadlift: 'deadlift', 'conventional deadlift': 'deadlift', dl: 'deadlift', rdl: 'bb_rdl', 'romanian deadlift': 'bb_rdl', 'db rdl': 'db_rdl', 'dumbbell rdl': 'db_rdl',
  bench: 'bench_press', 'bench press': 'bench_press', 'flat bench': 'bench_press', 'flat bench press': 'bench_press', 'dumbbell bench': 'db_bench', 'incline dumbbell press': 'db_incline', 'incline dumbbell bench': 'db_incline', 'incline dumbbell bench press': 'db_incline', 'dumbbell incline press': 'db_incline', 'chest press': 'chest_press',
  ohp: 'ohp', 'overhead press': 'ohp', 'military press': 'ohp', 'shoulder press': 'db_shoulder_press', 'dumbbell shoulder press': 'db_shoulder_press', 'seated dumbbell press': 'db_shoulder_press',
  'pull up': 'pullup', pullup: 'pullup', 'chin up': 'chinup', chinup: 'chinup', 'negative pull up': 'negative_pullup', pulldown: 'lat_pulldown', 'lat pull down': 'lat_pulldown',
  'bent over row': 'bb_row', 'dumbbell row': 'db_row', 'one arm row': 'db_row', 'seated row': 'cable_row', 'chest supported row': 'chest_supported_row',
  'hip thrust': 'hip_thrust', 'leg extension': 'leg_extension', 'leg curl': 'leg_curl', 'hamstring curl': 'leg_curl', 'lying leg curl': 'lying_leg_curl', 'seated leg curl': 'seated_leg_curl',
  'split squat': 'db_split_squat', 'sumo squat': 'sumo_squat', 'walking lunge': 'walking_lunge', 'step up': 'step_up', 'glute kickback': 'cable_kickback', 'back extension': 'back_extension_45', 'kickback': 'cable_kickback',
  'incline bench': 'incline_bench', 'incline bench press': 'incline_bench', 'close grip bench': 'close_grip_bench', 'cgbp': 'close_grip_bench', 'sldl': 'stiff_leg_deadlift', 'stiff leg deadlift': 'stiff_leg_deadlift', 'skull crusher': 'skullcrusher', skullcrusher: 'skullcrusher', 'ez curl': 'ez_curl', 'preacher curl': 'preacher_curl', 'tricep rope pushdown': 'rope_pushdown', 'triceps rope pushdown': 'rope_pushdown', dip: 'dip', 'push up': 'pushup', pushup: 'pushup', 'pike push up': 'pike_pushup', 'pike pushup': 'pike_pushup',
  'lateral raise': 'db_lateral', 'side raise': 'db_lateral', 'face pull': 'face_pull', 'rear delt fly': 'rear_fly', 'reverse pec deck': 'reverse_pec_deck', 'pec deck': 'pec_deck',
  curl: 'db_curl', 'bicep curl': 'db_curl', 'triceps pushdown': 'pushdown', 'tricep pushdown': 'pushdown', pushdown: 'pushdown', 'overhead dumbbell extension': 'db_overhead_ext',
  'calf raise': 'calf_raise', 'standing calf raise': 'calf_raise', 'calf raise machine': 'calf_machine', 'pallof press': 'pallof_press', 'hip abduction': 'hip_abduction',
}
/** The System's own exercise ids, where both apps have the same exercise. */
const FROM_SYSTEM: Record<string, string> = {
  bb_squat: 'back_squat', bb_front_squat: 'front_squat', db_goblet: 'goblet_squat', mach_leg_press: 'leg_press', mach_hack: 'hack_squat', bw_squat: 'bw_squat', bw_rev_lunge: 'reverse_lunge',
  bb_deadlift: 'deadlift', bb_rdl: 'bb_rdl', db_rdl: 'db_rdl', mach_leg_curl: 'leg_curl', bw_slider_curl: 'slider_curl', bb_hip_thrust: 'hip_thrust', mach_abduction: 'hip_abduction', mach_leg_ext: 'leg_extension',
  mach_calf: 'calf_machine', bb_bench: 'bench_press', db_bench: 'db_bench', db_incline: 'db_incline', mach_chest_press: 'chest_press', bar_dips: 'dip', bw_pushup: 'pushup', cable_fly: 'cable_fly', db_fly: 'db_fly', mach_pec_deck: 'pec_deck',
  bb_ohp: 'ohp', db_ohp: 'db_shoulder_press', mach_shoulder_press: 'shoulder_press_machine', bw_pike: 'pike_pushup', db_lateral: 'db_lateral', cable_lateral: 'cable_lateral', cable_facepull: 'face_pull', db_rear_fly: 'rear_fly', mach_rev_pec: 'reverse_pec_deck',
  bar_pullup: 'pullup', bar_chinup: 'chinup', bar_neg_pullup: 'negative_pullup', cable_pulldown: 'lat_pulldown', bb_row: 'bb_row', db_row: 'db_row', db_cs_row: 'chest_supported_row', cable_row: 'cable_row', mach_row: 'machine_row', bw_towel_row: 'towel_row',
  db_curl: 'db_curl', bb_curl: 'bb_curl', cable_curl: 'cable_curl', cable_pushdown: 'pushdown', db_oh_ext: 'db_overhead_ext', bw_plank: 'plank', bw_dead_bug: 'dead_bug', cable_crunch: 'cable_crunch',
}
const MUSCLE_WORDS: [Muscle, RegExp][] = [
  ['calves', /calf|calves/], ['core', /plank|\babs?\b|crunch|core|sit.?up|leg raise|knee raise|hollow|dead bug|l-sit/],
  ['glutes', /glute|hip thrust|bridge|abduct|kickback/], ['hamstrings', /rdl|romanian|hamstring|leg curl|nordic|good morning|deadlift|back extension/],
  ['quads', /squat|leg press|lunge|step.?up|leg ext|pistol|wall sit/], ['triceps', /tricep|pushdown|skull|close.grip|diamond|overhead .*extension/], ['biceps', /curl|bicep/],
  ['shoulders', /shoulder|lateral|delt|face pull|overhead press|military|arnold|pike|handstand|planche/],
  ['back', /row|pull.?up|pulldown|chin|\blats?\b|pull.?over|shrug|lever/], ['chest', /bench|chest|fly|flye|push.?up|pec|press|\bdips?\b/],
]
const BODYWEIGHT = /push.?up|pull.?up|chin.?up|\bdips?\b|bodyweight|ab roller|ab wheel|leg raise|knee raise|sit.?up|dead bug|handstand|pistol|nordic|back extension/

const words = (s: string) => s.toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/\bdb\b/g, 'dumbbell').replace(/\bbb\b/g, 'barbell').replace(/[^a-z0-9]+/g, ' ').trim()
  .split(' ').filter(Boolean).map(w => (w.length > 2 && /[^s]s$/.test(w) && w !== 'triceps' && w !== 'biceps' ? w.slice(0, -1) : w))
/** Words that do not change which exercise it is. */
const FILLER = new Set(['barbell', 'machine', 'cable', 'the', 'with', 'a', 'triceps'])

/** Only a match on every word that matters counts, so an incline press never becomes a flat one. */
export function findExercise(name: string): Exercise | undefined {
  const w = words(name), key = w.join(' '), sorted = [...w].sort().join(' ')
  const exact = LIBRARY.find(e => words(e.name).sort().join(' ') === sorted)
  if (exact) return exact
  const known = ALIASES[key] ?? ALIASES[w.filter(x => x !== 'barbell').join(' ')]
  if (known) return BY_ID[known]
  const main = (l: string[]) => l.filter(x => !FILLER.has(x)).sort().join(' ')
  const same = LIBRARY.filter(e => main(words(e.name)) === main(w))
  return same.length === 1 ? same[0] : undefined
}

interface Line { name: string; sets?: number; reps?: string; rir?: number; weight?: number | null; bodyweight?: boolean; muscle?: Muscle; exId?: string }

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))
/** "8", "7-8" or "6–7" on the 1 to 10 effort scale, as reps in reserve. */
function toRir(rpe: string | undefined) {
  const n = (rpe?.match(/\d+(\.\d+)?/g) ?? []).map(Number)
  return n.length ? clamp(Math.round(10 - n.reduce((a, b) => a + b, 0) / n.length), 0, 5) : undefined
}

function build(l: Line, unsure: Set<string>): Prescribed {
  const lib = (l.exId ? BY_ID[l.exId] : undefined) ?? findExercise(l.name)
  const name = lib?.name ?? titleCase(l.name.slice(0, 80)), lower = l.name.toLowerCase()
  const nums = (l.reps?.match(/\d+/g) ?? []).map(Number), unit = l.reps?.match(/\d\s*(s|secs?|seconds|min|mins|minutes)\b/i)?.[1]
  const seconds = unit && nums.length ? clamp(nums[nums.length - 1] * (/^m/i.test(unit) ? 60 : 1), 5, 3600) : undefined
  const muscle = l.muscle ?? MUSCLE_WORDS.find(([, r]) => r.test(lower))?.[0]
  const ex: Exercise = lib ?? {
    // The same shape of id as an exercise typed into the editor, so both share one history.
    id: 'custom_' + name.toLowerCase().replace(/[^a-z0-9]+/g, '_'), name, pattern: 'core', muscles: muscle ? [muscle] : [], needs: [], level: 1, compound: true,
    timed: !!seconds, perSide: /side|each|\/s\b|per (arm|leg)/i.test(l.reps ?? ''), bodyweight: !!seconds || (!/weighted/.test(lower) && (l.bodyweight ?? BODYWEIGHT.test(lower))), stress: [], how: '',
  }
  const lo = clamp(nums[0] ?? 8, 1, 100), hi = clamp(nums[nums.length - 1] ?? 12, lo, 100)
  if (!l.sets || !nums.length) unsure.add(name)
  const p = makeExercise(ex, { sets: clamp(l.sets ?? 3, 1, 12), repLo: seconds ? 1 : lo, repHi: seconds ? 1 : hi, rir: l.rir ?? 2, rest: restFor(ex, hi), weight: ex.bodyweight ? null : l.weight ?? null })
  return seconds ? { ...p, seconds } : ex.timed && nums.length ? { ...p, seconds: undefined } : p
}

/** Every week keeps the effort the program asked for. The app does not add its own build-up. */
function toPlan(days: ProgramDay[], weeks: number, summary: string[]): Plan {
  const rir = days[0]?.exercises[0]?.rir ?? 2
  return { days, weeks: Array.from({ length: weeks }, (_, i) => ({ label: `Week ${i + 1}`, rir, setChange: 0 })), autoProgress: true, summary }
}
const id = () => Math.random().toString(36).slice(2, 12)

// ---- typed, pasted or read from a file

function dayHeader(line: string) {
  const t = line.replace(/^[#*•\-–\s]+/, '').replace(/[*:\s]+$/, '')
  const m = t.match(/^(sun|mon|tue|wed|thu|fri|sat)(?:day|s|sday|nesday|r|rs|rsday|urday)?\.?(?:\s*[-–:|,(]\s*|\s+|$)(.*)$/i)
  if (m && !/\d\s*[x×]\s*\d/i.test(m[2])) return { weekday: DAY_NAMES.indexOf(m[1].toLowerCase()), title: m[2].replace(/\)$/, '').trim() }
  const d = t.match(/^(day|workout|session)\s*(\d+|[a-g])\b\s*[-–:|,]?\s*(.*)$/i)
  if (d) return { title: d[3].trim() || `${d[1]} ${d[2]}` }
  return /^(upper|lower|push|pull|legs?|full body|arms|chest|back|shoulders|glutes)( body)?( day)?( [a-d1-4])?$/i.test(t) ? { title: t } : null
}

/** Reads "Squat 4x6-8 @ RPE 8", "Bench 3 sets of 10 at 95 lb, 2 RIR", "Plank 3x30s" or a row copied from a spreadsheet. */
function exerciseLine(line: string): Line | null {
  const raw = line.replace(/^\s*(?:[-•*·]|\d+[.)])\s*/, '').trim()
  const rirText = raw.match(/(\d+)(?:\s*[-–]\s*(\d+))?\s*(?:RIR|reps? in reserve)|RIR\s*:?\s*(\d+)/i)
  const rpe = raw.match(/(?:@\s*rpe|rpe|@(?=\s*(?:[5-9]|10)(?:\.\d+)?(?:\s*[-–]\s*\d+(?:\.\d+)?)?\s*(?:$|[,;)])))\s*:?\s*(\d+(?:\.\d+)?(?:\s*[-–]\s*\d+(?:\.\d+)?)?)/i)?.[1]
  const rir = rirText ? clamp(Number(rirText[1] ?? rirText[3]), 0, 5) : toRir(rpe)
  const pounds = raw.match(/(\d+(?:\.\d+)?)\s*(?:lbs?|pounds|#)(?![a-z])/i)?.[1] ?? raw.match(/(?:@|\bat)\s*(\d{2,4}(?:\.\d+)?)\b(?!\s*(?:%|s\b|sec|rpe))/i)?.[1]
  const weight = pounds && Number(pounds) > 10 ? clamp(Number(pounds), 1, 1500) : pounds ? Number(pounds) : null
  const cells = raw.split(/\t|\s{3,}|\s*\|\s*|\s*,\s*/).map(c => c.trim()).filter(Boolean)
  const sx = raw.match(/(\d+)\s*(?:sets?\s*)?[x×]\s*(\d+(?:\s*[-–]\s*\d+)?\s*(?:s\b|secs?\b|seconds|mins?\b|minutes)?(?:\s*(?:reps?)?\s*(?:\/\s*side|each(?: side)?|per (?:side|arm|leg)))?)/i)
    ?? raw.match(/(\d+)\s*sets?\s*(?:of\s*)?(\d+(?:\s*[-–]\s*\d+)?\s*(?:s\b|secs?\b|seconds|mins?\b|minutes)?(?:\s*(?:reps?)?\s*(?:\/\s*side|each(?: side)?|per (?:side|arm|leg)))?)/i)
  let name = raw, sets: number | undefined, reps: string | undefined, load = weight
  if (sx) { sets = Number(sx[1]); reps = sx[2]; name = raw.slice(0, sx.index) || raw.slice(sx.index! + sx[0].length).replace(/^\s*(reps?|of)?\s*/i, '') }
  else if (cells.length >= 3 && /^\d{1,2}$/.test(cells[1]) && /^\d/.test(cells[2])) {
    // A spreadsheet row: name, sets, reps, and maybe a weight.
    name = cells[0]; sets = Number(cells[1]); reps = cells[2]
    if (load === null && /^\d{2,4}(\.\d+)?$/.test(cells[3] ?? '')) load = Number(cells[3])
  }
  name = name.replace(/(?:@|\bat\b|\brpe\b).*$/i, '').replace(/\d+(?:\.\d+)?\s*(?:lbs?|pounds|#).*$/i, '').replace(/[-–:,(|\s]+$/, '').replace(/\s{2,}/g, ' ').trim()
  if (name.length < 2 || name.length > 80 || !/[a-z]{2}/i.test(name)) return null
  return { name, sets: sets && sets <= 12 ? sets : undefined, reps, rir, weight: load }
}

export function parseProgram(text: string): Imported {
  const groups: { weekday?: number; title: string; lines: Line[] }[] = [], skipped: string[] = [], unsure = new Set<string>()
  for (const raw of text.slice(0, 60000).split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) continue
    const h = dayHeader(line)
    if (h) { groups.push({ ...h, lines: [] }); continue }
    if (/^(exercise|movement|lift|name)\b/i.test(line) && !/\d/.test(line)) continue // table heading
    const l = exerciseLine(line)
    // A title or a note has no sets and reps, and either comes before any day or reads like one.
    if (!l || (!l.sets && (!groups.length || line.length > 45 || /[.!?]$/.test(line) || /\b(program|week|phase|block|notes?|warm.?up|cool.?down|rest)\b/i.test(line)))) { skipped.push(line); continue }
    if (!groups.length) groups.push({ title: '', lines: [] })
    groups[groups.length - 1].lines.push(l)
  }
  const filled = groups.filter(g => g.lines.length)
  if (!filled.length) throw new Error('No exercises found. Put each one on its own line, like “Leg Press 3x10”.')
  if (filled.length > 7) throw new Error('That looks like more than one week. Paste one week and try again.')
  const taken = new Set<number>()
  for (const g of filled) { if (g.weekday !== undefined && taken.has(g.weekday)) g.weekday = undefined; if (g.weekday !== undefined) taken.add(g.weekday) }
  const free = [...SPREAD[filled.length], 1, 2, 3, 4, 5, 6, 0].filter((d, i, a) => !taken.has(d) && a.indexOf(d) === i)
  const days: ProgramDay[] = filled.map((g, i) => ({ id: id(), title: titleCase((g.title || `Day ${i + 1}`).slice(0, 80)), weekday: g.weekday ?? free.shift()!, notes: '', exercises: g.lines.map(l => build(l, unsure)) }))
  days.sort((a, b) => ((a.weekday + 6) % 7) - ((b.weekday + 6) % 7))
  const summary: string[] = []
  if (unsure.size) summary.push(`No sets or reps were written for ${[...unsure].join(', ')}, so we put in 3 sets or 8 to 12 reps.`)
  if (skipped.length) summary.push(`These lines were left out: ${skipped.slice(0, 6).map(s => `“${s.slice(0, 60)}”`).join(', ')}${skipped.length > 6 ? ` and ${skipped.length - 6} more` : ''}.`)
  return { plan: toPlan(days, WEEKS, summary), name: 'My Program' }
}

// ---- a backup file from The System

type J = Record<string, unknown>
const obj = (v: unknown): J => (v && typeof v === 'object' && !Array.isArray(v) ? (v as J) : {})
const str = (v: unknown) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : undefined)
const SYSTEM_MUSCLES: Record<string, Muscle> = { chest: 'chest', back: 'back', shoulders: 'shoulders', biceps: 'biceps', triceps: 'triceps', quads: 'quads', hams: 'hamstrings', glutes: 'glutes', calves: 'calves', core: 'core' }

/** The System's built-in program, used by accounts that never made their own. Day, title, then id|name|sets|reps|effort|muscle. */
const SYSTEM_DEFAULT: [string, string, string[]][] = [
  ['Mon', 'Heavy Pull + Bench', ['dl|Deadlift|4|3-5|8|back', 'bp|Bench press|4|4-6|8|chest', 'pu|Pull-ups|3|4-6|8|back', 'fp|Face pulls|3|12-15|8|shoulders']],
  ['Tue', 'Light Deadlift + Upper Volume', ['dls|Deadlift variation|3|3-5|6-7|back', 'idb|Incline dumbbell press|3|8-12|8|chest', 'cr|Chest-supported row|3|10-12|8|back', 'lr|Lateral raise|3|12-15|9|shoulders', 'tp|Triceps pushdown|3|10-15|9|triceps', 'cu|Curls|3|8-10|9|biceps', 'pk|Pike push-ups|4|5-8|7|shoulders', 'nr|Negative pull-ups|4|3-5|8|back', 'ab|Ab roller|3|6-8|8|core']],
  ['Wed', 'Heavy Squat + Lower Volume', ['sq|Squat|4|3-5|8|quads', 'rdl|Romanian deadlift|3|8-10|8|hams', 'hs|Hack squat or leg press|3|10-12|9|quads', 'lc|Lying leg curl|3|10-12|9|hams', 'be|Back extension|3|12-15|9|hams', 'cr2|Standing calf raise|3|10-15|9|calves']],
  ['Thu', 'Bench Variation + Calisthenics', ['cgb|Close-grip or paused bench|4|5-7|7-8|triceps', 'cf|Cable fly|3|12-15|9|chest', 'ap|Archer push-ups|3|4-6 /side|8|chest', 'rr|Renegade rows|3|6 /side|8|back', 'ab2|Ab roller|3|6-8|8|core', 'chu|Chin-ups|3|4-6|8|biceps', 'hc|Hammer curls|2|8-10|9|biceps', 'oe|Overhead cable extension|2|12-15|9|triceps']],
  ['Fri', 'Light Squat + Legs', ['sqv|Squat variation|3|3-5|6-7|quads', 'le|Leg extension|3|12-15|9|quads', 'lc2|Seated leg curl|2|12-15|9|hams', 'bike|Bike cardio|1|20 min|6|']],
]
const BUILT_IN = () => ({
  DAY_ORDER: SYSTEM_DEFAULT.map(d => d[0]),
  DAYS: Object.fromEntries(SYSTEM_DEFAULT.map(([d, title, list]) => [d, { title, ex: list.map(x => { const [i, name, sets, reps, rpe, m] = x.split('|'); return { id: i, name, sets: Number(sets), reps, rpe, m } }) }])),
})

/** The program as it stands this week, with the last weight logged for each exercise. */
export function parseSystem(json: string): Imported {
  let root: J
  try { root = obj(JSON.parse(json)) } catch { throw new Error('That file could not be read. Export it again and try once more.') }
  const data = obj(root.app === 'the-system' ? root.data : root)
  if (data.v !== 2) throw new Error('That is not a backup from The System.')
  const profile = obj(data.profile), weeksLogged = obj(data.weeks)
  const own = obj(obj(profile.plan).v), plan = obj(own.DAYS) && Object.keys(obj(own.DAYS)).length ? own : (BUILT_IN() as J)
  const edits = obj(profile.edits), week = Math.max(1, Number(obj(profile.week).v) || 1), inBlock = ((week - 1) % 5) + 1

  // The heaviest set from the most recent week each exercise was done, unless it was swapped since.
  const last = new Map<string, { week: number; wt: number; lib?: string }>()
  for (const [w, rec] of Object.entries(weeksLogged)) for (const [k, v] of Object.entries(obj(obj(rec).sets))) {
    const s = obj(v), ex = k.split('|')[0], wt = Number(s.wt), had = last.get(ex)
    if (s.del || s.open || k.endsWith('|pr') || !(wt > 0) || !(Number(s.reps) > 0)) continue
    if (!had || Number(w) > had.week || (Number(w) === had.week && wt > had.wt)) last.set(ex, { week: Number(w), wt, lib: str(s.lib) })
  }

  const unsure = new Set<string>(), days: ProgramDay[] = []
  let weights = 0
  const order = Array.isArray(plan.DAY_ORDER) ? plan.DAY_ORDER : Object.keys(obj(plan.DAYS))
  for (const key of order.slice(0, 7)) {
    const d = obj(obj(plan.DAYS)[String(key)]), list: Prescribed[] = []
    for (const item of (Array.isArray(d.ex) ? d.ex : []).slice(0, 30)) {
      const e = obj(item), eid = str(e.id) ?? '', ed = obj(edits[eid])
      if (ed.removed) continue
      const swap = str(ed.swap), lib = swap ?? str(e.lib)
      let sets = Number(e.sets) || 3, rpe = str(e.rpe)
      if (e.prog) {
        // The System raises sets and effort over four weeks, then rests on the fifth.
        if (inBlock === 5) sets = Math.ceil(sets / 2); else if (inBlock === 4 || (inBlock === 3 && e.t !== 'c')) sets++
        rpe = e.t === 's' ? (inBlock === 5 ? '5-6' : '7') : ['7', '7.5', '8', '9', '5-6'][inBlock - 1]
      }
      sets = Math.max(1, sets + (Number(ed.sets) || 0))
      const done = last.get(eid), weight = done && (!swap || done.lib === swap) ? done.wt : null
      const raw = (swap ? SWAP_NAMES[swap] ?? swap.replace(/^[a-z]+_/, '').replace(/_/g, ' ') : str(e.name) ?? '').replace(/^(SKILL|CALISTHENICS):\s*/i, '')
      const track = str(ed.track), reps = track === 'time' && !/\ds|\d\s*(s|sec|min)\b/i.test(str(e.reps) ?? '') ? '30-60 s' : track === 'reps' && /\d\s*(s|sec|secs|seconds)\b/i.test(str(e.reps) ?? '') ? '8-12' : str(e.reps)
      if (!raw) continue
      const p = build({ name: raw.replace(/\s*\(.*\)\s*$/, ''), sets, reps, rir: toRir(rpe), weight, bodyweight: swap ? undefined : typeof e.bw === 'boolean' ? e.bw : undefined, muscle: swap ? undefined : SYSTEM_MUSCLES[str(e.m) ?? ''], exId: lib ? FROM_SYSTEM[lib] : undefined }, unsure)
      if (p.weight) weights++
      list.push(p)
    }
    const weekday = DAY_NAMES.indexOf(String(key).slice(0, 3).toLowerCase())
    if (list.length) days.push({ id: id(), title: titleCase((str(d.title) ?? 'Workout').slice(0, 80)), weekday: weekday < 0 ? 1 : weekday, notes: '', exercises: list })
  }
  if (!days.length) throw new Error('There is no program in that backup.')
  return {
    name: 'My System Program',
    // Only this week: The System raises and lowers the work from week to week, so repeating one would be wrong.
    plan: toPlan(days, 1, [`This is week ${week} of your program in The System. To plan further ahead, tap “Change something”, then “Weeks”.`, weights ? `${weights === 1 ? '1 exercise starts' : `${weights} exercises start`} at the last weight you logged there.` : 'No logged weights were found, so pick your own the first time.', 'Your past workouts stay in The System. Only the program and weights came over.']),
  }
}
/** Names for swapped-in exercises that only The System has. */
const SWAP_NAMES: Record<string, string> = {
  db_bss: 'Dumbbell Bulgarian split squat', db_lunge: 'Walking lunge', bw_bss: 'Bulgarian split squat', bw_sl_rdl: 'Single-leg RDL', bw_sl_bridge: 'Single-leg glute bridge', bw_calf: 'Single-leg calf raise', db_calf: 'Single-leg dumbbell calf raise',
  ham_back_ext: 'Back extension', ham_nordic: 'Nordic curl', ham_ghr: 'Glute-ham raise', bw_nordic_neg: 'Nordic curl negatives', ham_hip_thrust: 'Hip thrust', ham_rev_hyper: 'Reverse hyper', cable_kickback: 'Cable glute kickback', ham_leg_ext: 'Leg extension', bw_sissy: 'Assisted sissy squat', bw_wall_sit: 'Wall sit',
  bw_shrimp: 'Shrimp squat', bw_pistol: 'Box pistol squat', bw_deficit_pushup: 'Deficit push-ups', bw_archer: 'Archer push-ups', bw_wide_pushup: 'Wide push-ups', bw_hspu: 'Wall handstand push-up', bw_lateral: 'Backpack lateral raise', bw_ytw: 'Prone Y-T-W raises',
  bar_weighted_pullup: 'Weighted pull-ups', bw_inv_row: 'Inverted row', db_hammer: 'Hammer curl', bar_chin_slow: 'Slow-lowering chin-ups', bw_table_curl: 'Bodyweight curl', cable_oh_ext: 'Overhead cable extension', bb_skull: 'Skull crushers', bw_diamond: 'Diamond push-ups', bw_bench_dip: 'Bench dips',
  bw_hollow: 'Hollow body hold', bar_knee_raise: 'Hanging knee raises', bar_leg_raise: 'Hanging leg raises', ham_ghd_situp: 'GHD sit-up', bw_wall_hs: 'Wall handstand hold', bw_planche_lean: 'Planche leans', bw_l_sit: 'L-sit', bar_tuck_lever: 'Tuck front lever hold', bar_high_pull: 'Explosive high pull-ups',
}

/** Works out what a file is and reads it. PDFs need their own reader, which only loads when someone picks one. */
export async function parseFile(file: File): Promise<Imported> {
  if (file.size > 15e6) throw new Error('That file is too big. Try copying the text and pasting it.')
  if (/\.pdf$/i.test(file.name) || file.type === 'application/pdf') {
    const { pdfText } = await import('./pdf')
    const text = await pdfText(await file.arrayBuffer()).catch(() => { throw new Error('That PDF could not be opened. Try copying the text and pasting it.') })
    if (!text.trim()) throw new Error('That PDF is a picture, so there are no words to read. Type the program in instead.')
    return parseProgram(text)
  }
  if (/\.(xlsx?|docx?|pages|numbers|png|jpe?g|heic|webp)$/i.test(file.name)) throw new Error('The app cannot read that kind of file. Open it, copy the program and paste it here.')
  const text = await file.text()
  return text.trimStart().startsWith('{') ? parseSystem(text) : parseProgram(text)
}
