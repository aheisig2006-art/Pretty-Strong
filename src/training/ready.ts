import { generatePlan } from './generate'
import type { AthleteInfo, Equip, Plan } from './types'

const gym: Equip[] = ['barbell', 'dumbbell', 'bench', 'machine', 'cable', 'band', 'pullupbar', 'dipbars']
const make = (info: AthleteInfo) => (): Plan => generatePlan({ info: { equipment: gym, minutes: 60, ...info }, style: 'hypertrophy' })

/** Complete programs a coach can hand to anyone. Each use makes a new, separate copy. */
export const READY: { id: string; name: string; about: string; plan: () => Plan }[] = [
  { id: 'hypertrophy3', name: 'Hypertrophy, 3 Days', about: 'Full body. A good first muscle program.', plan: make({ experience: 'beginner', daysPerWeek: 3 }) },
  { id: 'hypertrophy4', name: 'Hypertrophy, 4 Days', about: 'Upper and lower body, extra glutes. For trained lifters, with an easier fifth week.', plan: make({ experience: 'intermediate', daysPerWeek: 4 }) },
]
