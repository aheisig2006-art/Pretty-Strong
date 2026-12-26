import type { AthleteInfo, Health, Plan } from '../training/types'
import type { Answers } from '../training/readiness'
import type { Cycle, SharedCycle } from '../training/cycle'

export interface Me {
  id: string; name: string; isOwner: boolean; isCoach: boolean; onboarded: boolean; info: AthleteInfo; health: Health | null; cycle: Cycle | null
  coaching: { coachId: string; coachName: string; shareHealth: boolean; shareRecovery: boolean; extraRest: number; adjustMode: 'athlete' | 'coach' } | null
  /** The coach this person asked to join and is waiting for. */
  askedCoach: string | null
  /** Asked the owner to be made a coach, and is waiting. */
  askedToCoach: boolean
}
export interface AthleteRow { id: string; name: string; lastDone: string | null; next: string | null; missed: number; pending: number }
export interface Program { id: string; name: string; status: 'draft' | 'active' | 'archived'; startDate: string | null; createdAt: string; plan: Plan }
export interface Checkin { day: string; answers: Answers; workoutId?: string | null }
export interface AthleteDetail {
  id: string; name: string; info: AthleteInfo; onboarded: boolean; health: Health | null; shareHealth: boolean; shareRecovery: boolean
  extraRest: number; adjustMode: 'athlete' | 'coach'; notes: string; programs: Program[]; checkins: Checkin[]
  /** Only what the athlete chose to share, or null. */
  cycle: SharedCycle | null
}
/** Short news between a coach and an athlete. The wording is chosen by kind, so nothing private can slip in. */
export type NoticeKind =
  | 'join' | 'lighter' | 'approval' | 'unwell' | 'skipped' | 'stopped' | 'short' | 'finished'
  | 'accepted' | 'program' | 'program_updated' | 'workout_changed' | 'approved' | 'kept'
export interface Notice { id: string; kind: NoticeKind; from: string; name: string; about: string; at: string; read: boolean }
/** Someone waiting for a yes. */
export interface Asking { id: string; name: string }
export interface CoachRow { id: string; name: string; isOwner: boolean; code: string }
