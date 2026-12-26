import { useState } from 'react'
import type { AthleteInfo, Equip, Experience, Goal, Health, HealthItem } from '../training/types'
import { EQUIPMENT } from '../training/library'
import { Chips, Field, Pick, Sheet, WEEKDAYS, useAction, useApp } from '../ui/kit'

export const EXPERIENCE: [Experience, string, string][] = [
  ['none', 'Complete beginner', 'Little or no strength training'],
  ['some', 'Some experience', 'Familiar with exercises from school, sports, camps or occasional gym visits'],
  ['beginner', 'Beginner lifter', 'Some lifting, but not on a steady plan'],
  ['intermediate', 'Intermediate lifter', 'Consistently followed structured programs'],
  ['advanced', 'Advanced lifter', 'Long experience with programming, progression and technique'],
]
/** Five to choose from. The rest are only here to name goals picked before the list was shortened. */
export const GOALS: [Goal, string][] = [
  ['strength', 'Get stronger'], ['muscle', 'Build muscle'], ['general', 'Get fit and feel better'], ['independence', 'Stay strong and steady as I age'], ['athletic', 'Get better at a sport'],
]
const OLDER: Partial<Record<Goal, string>> = { physique: 'Muscle definition', longevity: 'Healthy aging', balance: 'Balance', mobility: 'Mobility', bodyweight: 'Bodyweight strength', confidence: 'Confidence in the gym' }
export const goalLabel = (g: Goal) => GOALS.find(x => x[0] === g)?.[1] ?? OLDER[g] ?? g
export const BENCHMARKS: [string, string, boolean][] = [['squat', 'Squat', true], ['bench', 'Bench press', true], ['deadlift', 'Deadlift', true], ['ohp', 'Overhead press', true], ['pullup', 'Pull-ups', false], ['pushup', 'Push-ups', false], ['dip', 'Dips', false]]
export const HEALTH: [string, string, HealthItem['kind'], string][] = [
  ['pots', 'POTS', 'diagnosed', 'Diagnosed by a doctor'], ['anemia', 'Low iron or anemia', 'diagnosed', 'Diagnosed by a doctor'],
  ['dizziness', 'Dizziness or lightheadedness', 'symptom', 'Something I notice'], ['heart_rate', 'Heart-rate sensitivity', 'symptom', 'Something I notice'],
  ['injury', 'Previous injury', 'limitation', 'Add details below'], ['joint_pain', 'Joint pain or limited movement', 'limitation', 'Add details below'],
  ['restriction', 'Exercises I was told to avoid', 'limitation', 'Add details below'], ['other', 'Something else', 'limitation', 'Add details below'],
]
export const KIND = { diagnosed: 'Diagnosed', symptom: 'Self-reported', limitation: 'Limitation' }
export const healthLabel = (k: string) => HEALTH.find(h => h[0] === k)?.[1] ?? k

type Set = (patch: Partial<AthleteInfo>) => void
const num = (s: string) => { const n = parseInt(s.replace(/\D/g, ''), 10); return isFinite(n) ? n : undefined }

export const AgeField = ({ info, set }: { info: AthleteInfo; set: Set }) => <Field label="Age (optional)"><input inputMode="numeric" value={info.age ?? ''} onChange={e => set({ age: num(e.target.value) })} /></Field>
export function Basics({ info, set }: { info: AthleteInfo; set: Set }) {
  const ft = info.heightIn !== undefined ? Math.floor(info.heightIn / 12) : undefined, inch = info.heightIn !== undefined ? info.heightIn % 12 : undefined
  return <>
    <AgeField info={info} set={set} />
    <fieldset><legend>Height (optional)</legend><div className="two">
      <select aria-label="Feet" value={ft ?? ''} onChange={e => set({ heightIn: e.target.value ? +e.target.value * 12 + (inch ?? 0) : undefined })}><option value="">Feet</option>{[3, 4, 5, 6, 7].map(n => <option key={n} value={n}>{n} ft</option>)}</select>
      <select aria-label="Inches" disabled={ft === undefined} value={inch ?? ''} onChange={e => set({ heightIn: (ft ?? 5) * 12 + +e.target.value })}><option value="">Inches</option>{Array.from({ length: 12 }, (_, n) => <option key={n} value={n}>{n} in</option>)}</select>
    </div></fieldset>
    <Field label="Bodyweight in pounds (optional)"><input inputMode="numeric" value={info.bodyweight ?? ''} onChange={e => set({ bodyweight: num(e.target.value) })} /></Field>
  </>
}
export const PROTEIN: [NonNullable<AthleteInfo['protein']>, string][] = [['yes', 'Most days'], ['sometimes', 'Some days'], ['no', 'Not really'], ['unsure', 'Not sure']]
export const FOOD: [NonNullable<AthleteInfo['foodTracking']>, string][] = [['yes', 'Yes'], ['sometimes', 'Sometimes'], ['no', 'No']]
export const FoodFields = ({ info, set }: { info: AthleteInfo; set: Set }) => <>
  <Chips label="Do you eat protein at most meals?" options={PROTEIN} value={info.protein ? [info.protein] : []} onChange={([protein]) => set({ protein })} />
  <Chips label="Do you track your food?" options={FOOD} value={info.foodTracking ? [info.foodTracking] : []} onChange={([foodTracking]) => set({ foodTracking })} />
</>
export const WhoSees = ({ coach }: { coach?: string }) => <p className="soft">All optional. {coach ? `${coach} can see these answers.` : 'If you join a coach, they can see these answers.'}</p>

/** For people who signed up before these questions existed, or skipped them. */
export function DetailsCard() {
  const { api, me, reloadMe } = useApp()
  const { busy, run } = useAction()
  const [open, setOpen] = useState(false), [info, setInfo] = useState(me.info)
  const save = (i: AthleteInfo) => run(async () => { await api.saveInfo(me, { ...i, askedDetails: true }); await reloadMe() })
  return <div className="card stack"><h2>A Few Details</h2><p>Height, weight and how you eat. {me.coaching ? `It helps ${me.coaching.coachName} plan for you.` : 'Handy to have in one place.'}</p>
    <div className="row"><button className="btn" disabled={busy} onClick={() => save(me.info)}>No thanks</button><button className="btn main grow" onClick={() => setOpen(true)}>Add them</button></div>
    {open && <Sheet title="A Few Details" onClose={() => setOpen(false)}><WhoSees coach={me.coaching?.coachName} /><Basics info={info} set={p => setInfo(i => ({ ...i, ...p }))} /><FoodFields info={info} set={p => setInfo(i => ({ ...i, ...p }))} />
      <button className="btn main big full" disabled={busy} onClick={() => save(info)}>Save</button></Sheet>}</div>
}
export const ExperienceField = ({ info, set }: { info: AthleteInfo; set: Set }) =>
  <div className="stack" role="radiogroup" aria-label="Experience">{EXPERIENCE.map(([v, t, s]) => <Pick key={v} one on={info.experience === v} onClick={() => set({ experience: v })} title={t} sub={s} />)}</div>
export function GoalsField({ info, set }: { info: AthleteInfo; set: Set }) {
  const g = info.goals ?? []
  return <div className="stack">{GOALS.map(([v, t]) => <Pick key={v} on={g.includes(v)} onClick={() => set({ goals: g.includes(v) ? g.filter(x => x !== v) : [...g, v] })} title={t} />)}
    <Field label="Something else? (optional)"><input value={info.otherGoal ?? ''} onChange={e => set({ otherGoal: e.target.value })} /></Field></div>
}
export const ScheduleFields = ({ info, set }: { info: AthleteInfo; set: Set }) => <>
  <Chips label="How many days a week?" options={[1, 2, 3, 4, 5].map(n => [n, String(n)])} value={[info.daysPerWeek ?? 3]} onChange={([n]) => set({ daysPerWeek: n })} />
  <Chips label="How long can each workout be?" options={[20, 30, 45, 60, 90].map(n => [n, `${n} min`])} value={[info.minutes ?? 45]} onChange={([n]) => set({ minutes: n })} />
  <Chips many label="Which days suit you? (optional)" options={WEEKDAYS.map((d, i) => [i, d])} value={info.weekdays ?? []} onChange={v => set({ weekdays: v })} />
</>
const PLACES: [string, string, Equip[]][] = [
  ['At a gym', 'Machines, dumbbells and barbells', Object.keys(EQUIPMENT) as Equip[]], ['At home with dumbbells', '', ['dumbbell']], ['At home with no equipment', '', []],
]
/** One tap for most people. The full list is there for anyone it does not fit. */
export function EquipmentQuick({ info, set }: { info: AthleteInfo; set: Set }) {
  const [own, setOwn] = useState(false)
  const same = (e: Equip[]) => !own && info.equipment?.length === e.length && e.every(x => info.equipment!.includes(x))
  return <div className="stack"><div className="stack" role="radiogroup" aria-label="Where will you train?">
    {PLACES.map(([t, s, e]) => <Pick key={t} one on={same(e)} title={t} sub={s} onClick={() => { setOwn(false); set({ equipment: e }) }} />)}
    <Pick one on={own} title="Something else" sub="Choose what you have" onClick={() => { setOwn(true); set({ equipment: info.equipment ?? [] }) }} /></div>
    {own && <EquipmentFields info={info} set={set} />}</div>
}
export const EquipmentFields = ({ info, set }: { info: AthleteInfo; set: Set }) => {
  const e = info.equipment ?? [], all = Object.keys(EQUIPMENT) as Equip[]
  return <>
    <div className="row wrap"><button type="button" className="btn small" onClick={() => set({ equipment: all })}>I use a full gym</button><button type="button" className="btn small" onClick={() => set({ equipment: [] })}>I have no equipment</button></div>
    <div className="stack">{all.map(k => <Pick key={k} on={e.includes(k)} onClick={() => set({ equipment: e.includes(k) ? e.filter(x => x !== k) : [...e, k] })} title={EQUIPMENT[k]} />)}</div>
    <Field label="Exercises you love or dislike (optional)"><textarea value={info.preferences ?? ''} onChange={x => set({ preferences: x.target.value })} /></Field>
  </>
}
export const BenchmarkFields = ({ info, set }: { info: AthleteInfo; set: Set }) => {
  const b = info.benchmarks ?? {}
  const put = (k: string, patch: { weight?: number; reps?: number }) => {
    const next = { ...b, [k]: { ...b[k], ...patch } as { weight?: number; reps: number } }
    if (!next[k].weight && !next[k].reps) delete next[k]
    set({ benchmarks: next })
  }
  return <div className="stack">{BENCHMARKS.map(([k, t, w]) => <div className="card stack tight" key={k}><h3>{t}</h3><div className="two">
    {w && <Field label="Pounds"><input inputMode="numeric" placeholder="Not sure" value={b[k]?.weight ?? ''} onChange={e => put(k, { weight: num(e.target.value) })} /></Field>}
    <Field label="Reps"><input inputMode="numeric" placeholder="Not sure" value={b[k]?.reps ?? ''} onChange={e => put(k, { reps: num(e.target.value) })} /></Field></div></div>)}</div>
}
export function HealthFields({ health, set }: { health: Health; set: (h: Health) => void }) {
  const has = (k: string) => health.items.some(i => i.key === k)
  return <>
    <div className="stack">{HEALTH.map(([k, t, kind, sub]) => <Pick key={k} on={has(k)} title={t} sub={sub} onClick={() => set({ ...health, items: has(k) ? health.items.filter(i => i.key !== k) : [...health.items, { key: k, kind }] })} />)}
      <Pick on={!health.items.length && !health.notes} title="None" onClick={() => set({ items: [], notes: '' })} /></div>
    <Field label="Details (optional)" hint="For example: left knee aches on stairs, or my doctor said no jumping."><textarea value={health.notes} onChange={e => set({ ...health, notes: e.target.value })} /></Field>
  </>
}
export const Sharing = ({ coach, recovery, health, onChange }: { coach: string; recovery: boolean; health: boolean; onChange: (recovery: boolean, health: boolean) => void }) => <div className="stack">
  <p>{coach} will see your workouts, results, goals and basic details. You choose the rest, and can change it any time.</p>
  <Pick on={recovery} onClick={() => onChange(!recovery, health)} title="Share my check-ins" sub="Sleep, energy, soreness, stress, whether you have eaten and any symptoms you report before a workout" />
  <Pick on={health} onClick={() => onChange(recovery, !health)} title="Share my health information" sub="Conditions, symptoms and injuries, so your program can account for them" />
</div>
