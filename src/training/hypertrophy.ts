import type { Pattern } from './types'

/*
 * The muscle-building split. The design follows RP Strength's public guides by
 * Dr. Mike Israetel (links in docs/training-sources.md): sets in the 5 to 30 rep range with
 * most of them at 10 to 20, each muscle trained two or more times a week, heavier work
 * before lighter, starting near the least that grows a muscle and adding from there.
 * The days, the exercise choices and the extra glute work are this app's own.
 */

/** Exercises to use, best first. If none of them fit, the pattern finds the nearest thing. */
export interface Slot { pattern: Pattern; ids: string[]; reps: [number, number]; sets: number }
const s = (pattern: Pattern, sets: number, lo: number, hi: number, ...ids: string[]): Slot => ({ pattern, sets, reps: [lo, hi], ids })

export const HYPERTROPHY: Record<string, { title: string; slots: Slot[] }> = {
  fullA: { title: 'Full Body A', slots: [
    s('squat', 3, 8, 12, 'hack_squat', 'smith_squat', 'leg_press', 'heel_goblet_squat', 'goblet_squat'), s('hpush', 3, 8, 12, 'db_incline', 'db_bench', 'incline_machine_press'),
    s('vpull', 3, 10, 15, 'lat_pulldown', 'assisted_pullup', 'band_pullup'), s('hamcurl', 3, 10, 15, 'seated_leg_curl'), s('side', 3, 12, 20, 'db_lateral', 'machine_lateral'), s('bicep', 2, 10, 15, 'incline_curl', 'db_curl')] },
  fullB: { title: 'Full Body B', slots: [
    s('hinge', 3, 6, 10, 'bb_rdl', 'db_rdl'), s('hpull', 3, 8, 12, 'cs_machine_row', 'chest_supported_row'), s('lunge', 3, 10, 15, 'bulgarian_split_squat', 'db_step_up', 'db_split_squat'),
    s('vpush', 2, 8, 12, 'db_shoulder_press', 'shoulder_press_machine'), s('tricep', 2, 10, 15, 'rope_overhead_ext', 'db_lying_ext'), s('calf', 3, 10, 15, 'leg_press_calf', 'calf_machine')] },
  fullC: { title: 'Full Body C', slots: [
    s('glute', 3, 8, 12, 'hip_thrust', 'machine_hip_thrust'), s('hpush', 3, 10, 15, 'chest_press', 'db_bench'), s('quadiso', 3, 15, 20, 'leg_extension'),
    s('vpull', 3, 10, 15, 'close_grip_pulldown', 'assisted_pullup'), s('side', 3, 15, 20, 'cable_lateral', 'machine_lateral'), s('bicep', 2, 12, 20, 'rope_curl', 'hammer_curl')] },
  lowerA: { title: 'Glutes and Quads', slots: [
    s('glute', 3, 8, 12, 'hip_thrust', 'machine_hip_thrust'), s('squat', 3, 8, 12, 'hack_squat', 'leg_press', 'heel_goblet_squat', 'goblet_squat'), s('hamcurl', 3, 10, 15, 'seated_leg_curl'),
    s('quadiso', 2, 15, 20, 'leg_extension'), s('calf', 3, 10, 15, 'leg_press_calf', 'calf_machine'), s('glute', 2, 15, 25, 'hip_abduction', 'cable_abduction')] },
  upperA: { title: 'Chest and Back', slots: [
    s('hpush', 3, 8, 12, 'db_incline', 'db_bench', 'incline_machine_press'), s('hpull', 3, 8, 12, 'cs_machine_row', 'chest_supported_row'), s('vpull', 3, 10, 15, 'lat_pulldown', 'assisted_pullup', 'band_pullup'),
    s('side', 3, 12, 20, 'db_lateral', 'machine_lateral'), s('tricep', 2, 10, 15, 'rope_overhead_ext', 'db_lying_ext'), s('bicep', 2, 10, 15, 'incline_curl', 'db_curl')] },
  lowerB: { title: 'Glutes and Hamstrings', slots: [
    s('hinge', 3, 6, 10, 'bb_rdl', 'db_rdl'), s('lunge', 3, 10, 15, 'bulgarian_split_squat', 'db_step_up', 'db_split_squat'), s('squat', 2, 10, 15, 'leg_press', 'smith_squat', 'sumo_squat'),
    s('glute', 2, 15, 20, 'cable_kickback', 'machine_kickback'), s('calf', 3, 12, 20, 'seated_calf_raise', 'calf_machine'), s('core', 2, 10, 15, 'cable_crunch', 'hanging_knee_raise')] },
  upperB: { title: 'Shoulders, Back and Arms', slots: [
    s('vpull', 3, 10, 15, 'close_grip_pulldown', 'assisted_pullup'), s('vpush', 3, 8, 12, 'db_shoulder_press', 'shoulder_press_machine'), s('hpush', 3, 10, 15, 'chest_press', 'db_bench'),
    s('side', 3, 15, 20, 'cable_lateral', 'machine_lateral'), s('hpull', 2, 10, 15, 'cable_row', 'db_row'), s('bicep', 2, 12, 20, 'rope_curl', 'hammer_curl'), s('tricep', 2, 12, 20, 'rope_pushdown', 'db_overhead_ext')] },
  extra: { title: 'Glutes and Shoulders', slots: [
    s('glute', 3, 10, 15, 'machine_hip_thrust', 'single_leg_hip_thrust', 'glute_bridge'), s('lunge', 2, 12, 20, 'walking_lunge', 'db_reverse_lunge', 'step_up'), s('side', 3, 12, 20, 'machine_lateral', 'db_lateral'),
    s('rear', 3, 12, 20, 'reverse_pec_deck', 'cable_rear_fly', 'rear_fly'), s('hamcurl', 2, 12, 20, 'lying_leg_curl')] },
}
export const HYPERTROPHY_DAYS: Record<number, string[]> = {
  1: ['fullA'], 2: ['fullA', 'fullB'], 3: ['fullA', 'fullB', 'fullC'], 4: ['lowerA', 'upperA', 'lowerB', 'upperB'], 5: ['lowerA', 'upperA', 'lowerB', 'upperB', 'extra'],
}
