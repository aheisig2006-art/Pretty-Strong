import type { Avoid, Equip, Exercise, Muscle, Pattern } from './types'
import { titleCase } from './title'

// The exercise list started from The System's library and was extended with
// bands, balance, mobility and short plain-language instructions.

type Opt = Partial<Pick<Exercise, 'timed' | 'perSide' | 'bodyweight' | 'level' | 'compound'>> & { also?: Muscle[]; stress?: Avoid[] }
const ex = (id: string, name: string, pattern: Pattern, main: Muscle, needs: Equip[], how: string, o: Opt = {}): Exercise => ({
  id, name: titleCase(name), pattern, muscles: [main, ...(o.also ?? [])], needs, level: o.level ?? 1, compound: o.compound ?? false,
  timed: o.timed, perSide: o.perSide, bodyweight: o.bodyweight, stress: o.stress ?? [], how,
})
const C = { compound: true }
const BW = { bodyweight: true }

export const LIBRARY: Exercise[] = [
  // Squat
  ex('back_squat', 'Barbell back squat', 'squat', 'quads', ['barbell'], 'Rest the bar across your upper back. Sit down between your hips, keep your whole foot on the floor, then stand up.', { ...C, level: 2, also: ['glutes'], stress: ['knee', 'back', 'standing'] }),
  ex('front_squat', 'Barbell front squat', 'squat', 'quads', ['barbell'], 'Hold the bar on the front of your shoulders with elbows high. Sit straight down and stand up.', { ...C, level: 3, also: ['glutes'], stress: ['knee', 'wrist', 'standing'] }),
  ex('goblet_squat', 'Goblet squat', 'squat', 'quads', ['dumbbell'], 'Hold one dumbbell upright against your chest. Sit down as low as is comfortable, then stand up.', { ...C, also: ['glutes'], stress: ['knee', 'standing'] }),
  ex('leg_press', 'Leg press', 'squat', 'quads', ['machine'], 'Sit back with feet shoulder-width on the platform. Lower until your knees are well bent, then press without locking them hard.', { ...C, also: ['glutes'], stress: ['knee'] }),
  ex('hack_squat', 'Hack squat machine', 'squat', 'quads', ['machine'], 'Keep your back flat on the pad. Lower under control, then press through your whole foot.', { ...C, level: 2, also: ['glutes'], stress: ['knee', 'standing'] }),
  ex('box_squat_bw', 'Sit to stand', 'squat', 'quads', [], 'Sit on a chair. Lean forward slightly and stand up without using your hands if you can. Sit back down slowly.', { ...C, ...BW, also: ['glutes'], stress: ['standing'] }),
  ex('bw_squat', 'Slow bodyweight squat', 'squat', 'quads', [], 'Take three seconds to sit down, then stand up. Hold something steady if you need to.', { ...C, ...BW, also: ['glutes'], stress: ['knee', 'standing'] }),
  ex('band_squat', 'Band squat', 'squat', 'quads', ['band'], 'Stand on the band and hold the ends at your shoulders. Sit down, then stand up against the band.', { ...C, ...BW, also: ['glutes'], stress: ['knee', 'standing'] }),
  // Single leg
  ex('db_split_squat', 'Dumbbell split squat', 'lunge', 'quads', ['dumbbell'], 'Take a long step and stay there. Lower your back knee toward the floor, then push up. Finish one side, then switch.', { ...C, perSide: true, level: 2, also: ['glutes'], stress: ['knee', 'standing'] }),
  ex('step_up', 'Step-up', 'lunge', 'quads', [], 'Step onto a low, steady step with your whole foot. Stand tall, then step down slowly. Hold a rail if you need to.', { ...C, ...BW, perSide: true, also: ['glutes'], stress: ['standing', 'knee'] }),
  ex('reverse_lunge', 'Reverse lunge', 'lunge', 'quads', [], 'Step back, lower your back knee toward the floor, then return to standing.', { ...C, ...BW, perSide: true, level: 2, also: ['glutes'], stress: ['knee', 'standing'] }),
  // Hinge
  ex('deadlift', 'Barbell deadlift', 'hinge', 'hamstrings', ['barbell'], 'Stand with the bar over the middle of your feet. Grip it, tighten your trunk, push the floor away and stand tall.', { ...C, level: 2, also: ['glutes', 'back'], stress: ['back', 'standing'] }),
  ex('bb_rdl', 'Barbell Romanian deadlift', 'hinge', 'hamstrings', ['barbell'], 'With soft knees, push your hips back and slide the bar down your thighs until you feel a stretch. Stand up tall.', { ...C, level: 2, also: ['glutes'], stress: ['back', 'standing'] }),
  ex('db_rdl', 'Dumbbell Romanian deadlift', 'hinge', 'hamstrings', ['dumbbell'], 'Hold dumbbells in front of your thighs. Push your hips back until you feel a stretch, then stand up.', { ...C, also: ['glutes'], stress: ['back', 'standing'] }),
  ex('cable_pullthrough', 'Cable pull-through', 'hinge', 'glutes', ['cable'], 'Face away from a low cable with the rope between your legs. Push your hips back, then stand tall and squeeze.', { ...C, also: ['hamstrings'], stress: ['standing'] }),
  ex('band_rdl', 'Band Romanian deadlift', 'hinge', 'hamstrings', ['band'], 'Stand on the band and hold the ends. Push your hips back, then stand up against the band.', { ...C, ...BW, also: ['glutes'], stress: ['standing'] }),
  ex('hip_hinge_bw', 'Hip hinge practice', 'hinge', 'hamstrings', [], 'Stand a foot from a wall. Push your hips back to touch it with soft knees, then stand tall.', { ...C, ...BW, also: ['glutes'], stress: ['standing'] }),
  // Hamstring curl
  ex('leg_curl', 'Leg curl machine', 'hamcurl', 'hamstrings', ['machine'], 'Line your knees up with the pivot. Curl the pad toward you, then return slowly.'),
  ex('band_leg_curl', 'Seated band leg curl', 'hamcurl', 'hamstrings', ['band'], 'Anchor a band in front of your chair and loop it behind your heel. Pull your heel under the chair, then return slowly.', { ...BW, perSide: true }),
  ex('slider_curl', 'Sliding leg curl', 'hamcurl', 'hamstrings', [], 'Lie on your back with heels on a towel. Lift your hips, slide your heels away, then pull them back.', { ...BW, level: 2, stress: ['floor'] }),
  // Glutes
  ex('hip_thrust', 'Barbell hip thrust', 'glute', 'glutes', ['barbell', 'bench'], 'Rest your upper back on a bench with a padded bar across your hips. Drive your hips up and squeeze.', { ...C, also: ['hamstrings'] }),
  ex('hip_abduction', 'Hip abduction machine', 'glute', 'glutes', ['machine'], 'Sit tall and push your knees apart, then return slowly.'),
  ex('glute_bridge', 'Glute bridge', 'glute', 'glutes', [], 'Lie on your back with knees bent. Push through your heels to lift your hips, squeeze, then lower.', { ...BW, stress: ['floor'] }),
  ex('band_abduction', 'Seated band knee press-out', 'glute', 'glutes', ['band'], 'Sit tall with a band around your thighs. Push your knees apart, then return slowly.', BW),
  // Quad isolation
  ex('leg_extension', 'Leg extension machine', 'quadiso', 'quads', ['machine'], 'Sit back and straighten your knees until your legs are level. Lower slowly.', { stress: ['knee'] }),
  ex('seated_knee_ext', 'Seated knee extension', 'quadiso', 'quads', [], 'Sit tall on a chair. Straighten one knee, tighten your thigh for two seconds, then lower.', { ...BW, perSide: true }),
  // Calves
  ex('calf_machine', 'Calf raise machine', 'calf', 'calves', ['machine'], 'Let your heels drop for a stretch, then rise as high as you can.'),
  ex('calf_raise', 'Standing calf raise', 'calf', 'calves', [], 'Hold something steady. Rise onto your toes, pause, then lower slowly.', { ...BW, stress: ['standing'] }),
  // Horizontal push
  ex('bench_press', 'Barbell bench press', 'hpush', 'chest', ['barbell', 'bench'], 'Lie with eyes under the bar and feet flat. Lower the bar to your lower chest, then press up. Use a spotter or safety bars.', { ...C, level: 2, also: ['triceps', 'shoulders'], stress: ['shoulder'] }),
  ex('db_bench', 'Dumbbell bench press', 'hpush', 'chest', ['dumbbell', 'bench'], 'Lie back with a dumbbell in each hand at chest level. Press up, then lower with control.', { ...C, also: ['triceps', 'shoulders'], stress: ['shoulder'] }),
  ex('db_incline', 'Incline dumbbell press', 'hpush', 'chest', ['dumbbell', 'bench'], 'Set the bench to a low incline. Press the dumbbells up from chest level, then lower with control.', { ...C, also: ['shoulders', 'triceps'], stress: ['shoulder'] }),
  ex('chest_press', 'Chest press machine', 'hpush', 'chest', ['machine'], 'Set the handles at mid-chest. Press forward, then return until you feel a light stretch.', { ...C, also: ['triceps', 'shoulders'] }),
  ex('band_press', 'Band chest press', 'hpush', 'chest', ['band'], 'Anchor the band behind you at chest height. Press forward, then return slowly. You can do this seated.', { ...C, ...BW, also: ['triceps', 'shoulders'] }),
  ex('pushup', 'Push-up', 'hpush', 'chest', [], 'Hands slightly wider than your shoulders, body in one line. Lower your chest toward the floor, then press up.', { ...C, ...BW, level: 2, also: ['triceps', 'shoulders'], stress: ['wrist', 'floor'] }),
  ex('incline_pushup', 'Push-up on a counter or wall', 'hpush', 'chest', [], 'Put your hands on a wall or sturdy counter. Lower your chest toward it, then press away. A lower surface is harder.', { ...C, ...BW, also: ['triceps', 'shoulders'], stress: ['standing'] }),
  ex('dip', 'Dip', 'hpush', 'chest', ['dipbars'], 'Support yourself on the bars. Lower until your elbows are bent to about 90 degrees, then press up.', { ...C, ...BW, level: 3, also: ['triceps'], stress: ['shoulder'] }),
  // Chest isolation
  ex('cable_fly', 'Cable fly', 'chestiso', 'chest', ['cable'], 'With soft elbows, bring your hands together in front of your chest, then open slowly.', { stress: ['standing'] }),
  ex('pec_deck', 'Chest fly machine', 'chestiso', 'chest', ['machine'], 'Sit tall and bring the handles together in front of you, then open slowly.'),
  ex('db_fly', 'Dumbbell fly', 'chestiso', 'chest', ['dumbbell', 'bench'], 'Lie back with soft elbows. Open your arms until you feel a stretch, then bring them together.', { stress: ['shoulder'] }),
  // Vertical push
  ex('ohp', 'Barbell overhead press', 'vpush', 'shoulders', ['barbell'], 'Start with the bar at your collarbones. Press it straight up overhead, then lower with control.', { ...C, level: 2, also: ['triceps'], stress: ['overhead', 'shoulder', 'standing', 'back'] }),
  ex('db_shoulder_press', 'Seated dumbbell shoulder press', 'vpush', 'shoulders', ['dumbbell', 'bench'], 'Sit tall with dumbbells at shoulder height. Press up, then lower with control.', { ...C, also: ['triceps'], stress: ['overhead', 'shoulder'] }),
  ex('shoulder_press_machine', 'Shoulder press machine', 'vpush', 'shoulders', ['machine'], 'Sit back and press the handles up, then lower with control.', { ...C, also: ['triceps'], stress: ['overhead'] }),
  ex('band_shoulder_press', 'Seated band shoulder press', 'vpush', 'shoulders', ['band'], 'Sit on the band and hold the ends at your shoulders. Press up, then lower slowly.', { ...C, ...BW, also: ['triceps'], stress: ['overhead'] }),
  ex('pike_pushup', 'Pike push-up', 'vpush', 'shoulders', [], 'Start in a push-up with hips high. Lower the top of your head toward the floor, then press up.', { ...C, ...BW, level: 3, also: ['triceps'], stress: ['overhead', 'wrist', 'floor', 'shoulder'] }),
  // Side and rear shoulders
  ex('db_lateral', 'Dumbbell lateral raise', 'side', 'shoulders', ['dumbbell'], 'Raise your arms out to the sides to shoulder height, then lower slowly.', { stress: ['shoulder', 'standing'] }),
  ex('cable_lateral', 'Cable lateral raise', 'side', 'shoulders', ['cable'], 'Stand beside a low cable. Raise your arm out to shoulder height, then lower slowly.', { perSide: true, stress: ['standing'] }),
  ex('band_lateral', 'Band lateral raise', 'side', 'shoulders', ['band'], 'Stand or sit on the band. Raise your arms out to shoulder height, then lower slowly.', BW),
  ex('face_pull', 'Cable face pull', 'rear', 'shoulders', ['cable'], 'Set the rope at face height. Pull it toward your face with elbows wide, then return slowly.', { also: ['back'], stress: ['standing'] }),
  ex('rear_fly', 'Dumbbell rear shoulder fly', 'rear', 'shoulders', ['dumbbell'], 'Lean forward with a flat back. Raise your arms out to the sides, then lower slowly.', { also: ['back'], stress: ['back', 'standing'] }),
  ex('reverse_pec_deck', 'Reverse fly machine', 'rear', 'shoulders', ['machine'], 'Face the pad and open your arms out wide, then return slowly.', { also: ['back'] }),
  ex('band_pull_apart', 'Band pull-apart', 'rear', 'shoulders', ['band'], 'Hold a band in front of you at shoulder height. Pull your hands apart until it touches your chest.', { ...BW, also: ['back'] }),
  // Vertical pull
  ex('pullup', 'Pull-up', 'vpull', 'back', ['pullupbar'], 'Hang with palms facing away. Pull your chest toward the bar, then lower all the way.', { ...C, ...BW, level: 3, also: ['biceps'], stress: ['overhead', 'shoulder'] }),
  ex('chinup', 'Chin-up', 'vpull', 'back', ['pullupbar'], 'Hang with palms facing you. Pull your chest toward the bar, then lower all the way.', { ...C, ...BW, level: 3, also: ['biceps'], stress: ['overhead'] }),
  ex('negative_pullup', 'Slow-lowering pull-up', 'vpull', 'back', ['pullupbar'], 'Step up so your chin is over the bar. Take about five seconds to lower yourself.', { ...C, ...BW, level: 2, also: ['biceps'], stress: ['overhead', 'shoulder'] }),
  ex('lat_pulldown', 'Lat pulldown', 'vpull', 'back', ['cable'], 'Sit with thighs under the pad. Pull the bar to your upper chest, then let it rise slowly.', { ...C, also: ['biceps'], stress: ['overhead'] }),
  ex('band_pulldown', 'Band pulldown', 'vpull', 'back', ['band'], 'Anchor the band high. Pull your elbows down to your sides, then return slowly.', { ...C, ...BW, also: ['biceps'], stress: ['overhead'] }),
  // Horizontal pull
  ex('bb_row', 'Barbell row', 'hpull', 'back', ['barbell'], 'Lean forward with a flat back. Pull the bar to your lower ribs, then lower with control.', { ...C, level: 2, also: ['biceps'], stress: ['back', 'standing'] }),
  ex('db_row', 'One-arm dumbbell row', 'hpull', 'back', ['dumbbell'], 'Support yourself with one hand on a bench or chair. Pull the dumbbell to your hip, then lower.', { ...C, perSide: true, also: ['biceps'] }),
  ex('chest_supported_row', 'Chest-supported dumbbell row', 'hpull', 'back', ['dumbbell', 'bench'], 'Lie face down on a low incline bench. Pull the dumbbells to your ribs, then lower.', { ...C, also: ['biceps'] }),
  ex('cable_row', 'Seated cable row', 'hpull', 'back', ['cable'], 'Sit tall and pull the handle to your waist. Squeeze your shoulder blades, then return slowly.', { ...C, also: ['biceps'] }),
  ex('machine_row', 'Row machine', 'hpull', 'back', ['machine'], 'Rest your chest on the pad. Pull the handles back, then return slowly.', { ...C, also: ['biceps'] }),
  ex('band_row', 'Seated band row', 'hpull', 'back', ['band'], 'Sit tall with the band around your feet or a post. Pull your elbows back, then return slowly.', { ...C, ...BW, also: ['biceps'] }),
  ex('towel_row', 'Doorway towel row', 'hpull', 'back', [], 'Loop a towel around a sturdy closed door handle. Lean back and pull your chest toward the door.', { ...C, ...BW, also: ['biceps'], stress: ['standing'] }),
  // Arms
  ex('db_curl', 'Dumbbell curl', 'bicep', 'biceps', ['dumbbell'], 'Keep your elbows by your sides. Curl up, then lower slowly. You can do this seated.'),
  ex('cable_curl', 'Cable curl', 'bicep', 'biceps', ['cable'], 'Stand facing a low cable. Curl the bar up with still elbows, then lower slowly.', { stress: ['standing'] }),
  ex('bb_curl', 'Barbell curl', 'bicep', 'biceps', ['barbell'], 'Stand tall with still elbows. Curl the bar up, then lower slowly.', { stress: ['wrist', 'standing'] }),
  ex('band_curl', 'Band curl', 'bicep', 'biceps', ['band'], 'Put the band under your feet. Curl up with still elbows, then lower slowly.', BW),
  ex('pushdown', 'Cable triceps pushdown', 'tricep', 'triceps', ['cable'], 'Keep your elbows by your sides. Push down until your arms are straight, then return slowly.', { stress: ['standing'] }),
  ex('db_overhead_ext', 'Overhead dumbbell triceps extension', 'tricep', 'triceps', ['dumbbell'], 'Hold one dumbbell overhead with both hands. Bend your elbows to lower it behind you, then straighten.', { stress: ['overhead', 'shoulder'] }),
  ex('db_lying_ext', 'Lying dumbbell triceps extension', 'tricep', 'triceps', ['dumbbell', 'bench'], 'Lie back with arms straight up. Bend only your elbows to lower the dumbbells, then straighten.'),
  ex('band_pushdown', 'Band triceps pushdown', 'tricep', 'triceps', ['band'], 'Anchor the band high. Push down until your arms are straight, then return slowly.', BW),
  // Core
  ex('plank', 'Plank', 'core', 'core', [], 'Rest on your forearms and toes, or your knees. Keep your body in one line and keep breathing.', { ...BW, timed: true, stress: ['floor'] }),
  ex('dead_bug', 'Dead bug', 'core', 'core', [], 'Lie on your back with arms up and knees bent. Lower one arm and the opposite leg, return, then switch.', { ...BW, perSide: true, stress: ['floor'] }),
  ex('pallof_press', 'Cable or band press-out', 'core', 'core', ['cable'], 'Stand sideways to the cable. Press the handle straight out and do not let it turn you.', { perSide: true, stress: ['standing'] }),
  ex('cable_crunch', 'Cable crunch', 'core', 'core', ['cable'], 'Kneel facing a high cable with the rope by your head. Curl your ribs toward your hips, then return.', { stress: ['back', 'floor', 'standing', 'knee'] }),
  ex('seated_march', 'Seated march', 'core', 'core', [], 'Sit tall away from the chair back. Lift one knee at a time without leaning back.', { ...BW, perSide: true }),
  // Balance
  ex('one_leg_stand', 'One-leg stand', 'balance', 'balance', [], 'Stand beside a counter with a hand close to it. Lift one foot and hold. Touch the counter whenever you need to.', { ...BW, timed: true, perSide: true, stress: ['standing'] }),
  ex('tandem_stand', 'Heel-to-toe stand', 'balance', 'balance', [], 'Stand beside a counter with one foot directly in front of the other. Hold steady, then switch feet.', { ...BW, timed: true, perSide: true, stress: ['standing'] }),
  ex('heel_toe_walk', 'Heel-to-toe walk', 'balance', 'balance', [], 'Walk slowly beside a wall or counter, placing your heel right in front of your toes. Count each step.', { ...BW, stress: ['standing'] }),
  // Mobility
  ex('cat_cow', 'Cat-cow', 'mobility', 'mobility', [], 'On hands and knees, slowly round your back, then gently arch it.', { ...BW, stress: ['floor', 'wrist'] }),
  ex('hip_flexor_stretch', 'Hip flexor stretch', 'mobility', 'mobility', [], 'Kneel on one knee, or stand in a long step. Tuck your hips and shift forward until you feel a gentle stretch.', { ...BW, timed: true, perSide: true, stress: ['knee'] }),
  ex('open_book', 'Lying upper-back rotation', 'mobility', 'mobility', [], 'Lie on your side with knees bent. Open your top arm toward the floor behind you, then return.', { ...BW, perSide: true, stress: ['floor'] }),
  ex('seated_rotation', 'Seated upper-back rotation', 'mobility', 'mobility', [], 'Sit tall with arms crossed. Turn slowly to one side as far as is comfortable, then the other.', { ...BW, perSide: true }),
]

export const BY_ID: Record<string, Exercise> = Object.fromEntries(LIBRARY.map(e => [e.id, e]))

export const MUSCLES: Record<Muscle, string> = {
  chest: 'Chest', back: 'Back', shoulders: 'Shoulders', biceps: 'Biceps', triceps: 'Triceps', quads: 'Quads', hamstrings: 'Hamstrings',
  glutes: 'Glutes', calves: 'Calves', core: 'Core', balance: 'Balance', mobility: 'Mobility',
}

export const EQUIPMENT: Record<Equip, string> = {
  barbell: 'Barbell and rack', dumbbell: 'Dumbbells', bench: 'Bench', machine: 'Weight machines', cable: 'Cable machine', band: 'Resistance bands',
  pullupbar: 'Pull-up bar', dipbars: 'Dip bars',
}

export function usable(e: Exercise, equipment: Equip[]) {
  return e.needs.every(n => equipment.includes(n))
}

/** Other exercises that train the same movement, ones the athlete can do first. */
export function substitutes(exId: string, equipment: Equip[]): Exercise[] {
  const cur = BY_ID[exId]
  if (!cur) return []
  return LIBRARY.filter(e => e.pattern === cur.pattern && e.id !== exId).sort((a, b) => Number(usable(b, equipment)) - Number(usable(a, equipment)))
}
