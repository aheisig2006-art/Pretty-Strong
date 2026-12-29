export type Equip = 'barbell' | 'dumbbell' | 'bench' | 'machine' | 'cable' | 'band' | 'pullupbar' | 'dipbars'
export type Pattern =
  | 'squat' | 'lunge' | 'hinge' | 'hamcurl' | 'glute' | 'quadiso' | 'calf' | 'hpush' | 'chestiso' | 'vpush' | 'side' | 'rear'
  | 'vpull' | 'hpull' | 'bicep' | 'tricep' | 'core' | 'balance' | 'mobility'
export type Muscle =
  | 'chest' | 'back' | 'shoulders' | 'biceps' | 'triceps' | 'quads' | 'hamstrings' | 'glutes' | 'calves' | 'core' | 'balance' | 'mobility'

/** Things a coach or athlete may want to avoid. */
export type Avoid = 'overhead' | 'knee' | 'back' | 'shoulder' | 'wrist' | 'floor' | 'standing'

export interface Exercise {
  id: string
  name: string
  pattern: Pattern
  /** First muscle is the main one. */
  muscles: Muscle[]
  needs: Equip[]
  /** 1 = easy to learn, 3 = needs experience. */
  level: 1 | 2 | 3
  compound: boolean
  timed?: boolean
  perSide?: boolean
  /** True when no weight is entered. */
  bodyweight?: boolean
  stress: Avoid[]
  how: string
  /** On the fuller list a coach picks from. The general program maker leaves these alone. */
  extra?: boolean
}

export interface Prescribed {
  key: string
  exId: string
  name: string
  muscles: Muscle[]
  sets: number
  warmups: number
  repLo: number
  repHi: number
  /** Set instead of reps for holds. */
  seconds?: number
  perSide?: boolean
  bodyweight?: boolean
  /** null means "the athlete picks a comfortable starting weight". */
  weight: number | null
  rir: number
  rest: number
  how: string
  notes: string
}

export interface ProgramDay {
  id: string
  title: string
  /** 0 = Sunday */
  weekday: number
  notes: string
  exercises: Prescribed[]
}

export interface ProgramWeek {
  label: string
  rir: number
  /** Added to every exercise's sets that week. Can be negative. */
  setChange: number
  recovery?: boolean
}

export interface Plan {
  days: ProgramDay[]
  weeks: ProgramWeek[]
  /** Coach has approved small automatic increases when targets are met. */
  autoProgress: boolean
  summary: string[]
}

/** The kinds of program someone can start from. */
export type Style = 'general' | 'strength' | 'hypertrophy'

export type Experience = 'none' | 'some' | 'beginner' | 'intermediate' | 'advanced'
export type Goal =
  | 'strength' | 'muscle' | 'physique' | 'general' | 'independence' | 'longevity' | 'balance' | 'mobility' | 'athletic' | 'bodyweight' | 'confidence'

export type Color = 'pink' | 'mint' | 'blue' | 'purple' | 'lilac'
export interface AthleteInfo {
  /** The person's color choice for the app. Kept here so it follows them to every device. */
  color?: Color
  age?: number
  heightIn?: number
  bodyweight?: number
  experience?: Experience
  goals?: Goal[]
  otherGoal?: string
  daysPerWeek?: number
  minutes?: number
  weekdays?: number[]
  equipment?: Equip[]
  preferences?: string
  benchmarks?: Record<string, { weight?: number; reps: number }>
  protein?: 'yes' | 'sometimes' | 'no' | 'unsure'
  foodTracking?: 'yes' | 'sometimes' | 'no'
  /** They would rather not see maxes and weekly volume. Their coach still does. */
  hideStats?: boolean
  /** Has seen the "a few details" card and dealt with it. */
  askedDetails?: boolean
}

export interface HealthItem { key: string; kind: 'diagnosed' | 'symptom' | 'limitation' }
export interface Health { items: HealthItem[]; notes: string }

export interface SetLog {
  workoutId: string
  key: string
  kind: 'warmup' | 'work'
  setNo: number
  exId: string
  name: string
  weight: number | null
  reps: number | null
  seconds: number | null
  rir: number | null
  status: 'done' | 'incomplete' | 'skipped'
  reason: string
  at: string
}

export interface Change { sets: number; loadPct: number; rir: number; rest: number }

export interface Workout {
  id: string
  programId: string | null
  week: number
  dayId: string
  date: string
  title: string
  notes: string
  prescription: Prescribed[]
  status: 'scheduled' | 'in_progress' | 'done' | 'skipped'
  suggestion: Change | null
  suggestionStatus: 'offered' | 'pending' | 'used' | 'declined' | null
  startedAt: string | null
  finishedAt: string | null
  feedback: { feel?: string; note?: string } | null
  programName?: string
  /** How many weeks the program has. */
  weeks?: number
}
