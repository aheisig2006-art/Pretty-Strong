import type { AthleteInfo, Health, Plan } from '../training/types'
import type { Answers } from '../training/readiness'

export interface Me {
  id: string; name: string; isOwner: boolean; isCoach: boolean; onboarded: boolean; info: AthleteInfo; health: Health | null
  coaching: { coachName: string; shareHealth: boolean; shareRecovery: boolean; extraRest: number; adjustMode: 'athlete' | 'coach' } | null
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
}
/** Someone waiting for a yes. */
export interface Asking { id: string; name: string }
export interface CoachRow { id: string; name: string; isOwner: boolean; code: string }
