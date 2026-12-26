import { addDays } from './strength'

/*
 * Adapted from The System. Everything here except the logged dates is an
 * estimate from past dates. It never changes a workout by itself: the athlete
 * says how they feel, and that is what eases the day.
 */
export type CycleShare = 'none' | 'phase' | 'dates'
export interface Period { start: string; end?: string | null }
export interface Cycle {
  on: boolean
  periods: Period[]
  /** Typical days from one period to the next, if they know it. */
  length?: number
  /** Typical days a period lasts, if they know it. */
  bleed?: number
  share: CycleShare
  /** The coach they agreed to share with. A new coach has to be chosen again. */
  shareWith?: string | null
}
export type Phase = 'period' | 'follicular' | 'ovulation' | 'luteal' | 'pms' | 'due'
export const PHASES: Record<Phase, string> = { period: 'Period', follicular: 'Follicular Phase', ovulation: 'Ovulation Window', luteal: 'Luteal Phase', pms: 'PMS Week', due: 'Period Due' }
export const NO_CYCLE: Cycle = { on: false, periods: [], share: 'none' }

const gap = (a: string, b: string) => Math.round((+new Date(b + 'T12:00:00') - +new Date(a + 'T12:00:00')) / 864e5)
const mean = (l: number[]) => Math.round(l.reduce((a, b) => a + b, 0) / l.length)
export const sorted = (p: Period[]) => [...p].sort((a, b) => a.start.localeCompare(b.start))

export function cycleLength(c: Cycle) {
  const s = sorted(c.periods)
  const gaps = s.slice(1).map((p, i) => gap(s[i].start, p.start)).filter(g => g >= 18 && g <= 45).slice(-6)
  return gaps.length ? mean(gaps) : c.length ?? 28
}
export function bleedDays(c: Cycle) {
  const done = c.periods.filter(p => p.end).map(p => gap(p.start, p.end!) + 1).filter(n => n >= 1 && n <= 14).slice(-6)
  return done.length ? mean(done) : c.bleed ?? 5
}

export interface CycleDay { phase: Phase; day: number; /** True only for period days inside dates the person entered. */ logged: boolean }

/** Where a date falls. Null when the last logged period is too long ago to guess from. */
export function cycleDay(c: Cycle, date: string, today: string): CycleDay | null {
  if (!c.on) return null
  const all = sorted(c.periods), last = all.filter(p => p.start <= date).at(-1)
  if (!last) return null
  const length = cycleLength(c), bleed = bleedDays(c)
  let day = gap(last.start, date) + 1
  const real = day <= length || date <= today
  if (real && last.end ? date <= last.end : real && day <= bleed) return { phase: 'period', day, logged: date <= today }
  const newest = last === all.at(-1)
  // Overdue: say so for a week, then stop guessing. Future days carry on from the next expected period.
  const nowDay = newest ? gap(last.start, today) + 1 : 0
  if (newest && nowDay > length + 7) return null
  if (day > length) {
    if (date <= today) return { phase: 'due', day, logged: false }
    const start = nowDay > length ? gap(last.start, today) + 1 : length
    day = ((day - start - 1) % length) + 1
    if (day <= bleed) return { phase: 'period', day, logged: false }
  }
  const phase: Phase = day >= length - 4 ? 'pms' : day < length - 15 ? 'follicular' : day <= length - 13 ? 'ovulation' : 'luteal'
  return { phase, day, logged: false }
}
export const nextPeriod = (c: Cycle, today: string) => {
  const last = sorted(c.periods).at(-1)
  if (!c.on || !last) return null
  const next = addDays(last.start, cycleLength(c))
  return next >= today ? next : null
}

/** What a coach is allowed to read. "Phase" holds no dates of any kind except the day it was updated. */
export interface SharedCycle { share: 'phase' | 'dates'; phase: Phase | null; asOf: string; starts?: string[]; next?: string | null }
export function sharedCycle(c: Cycle, today: string): SharedCycle | null {
  if (!c.on || c.share === 'none') return null
  const base = { phase: cycleDay(c, today, today)?.phase ?? null, asOf: today }
  return c.share === 'phase' ? { share: 'phase', ...base } : { share: 'dates', ...base, starts: sorted(c.periods).slice(-3).map(p => p.start), next: nextPeriod(c, today) }
}
