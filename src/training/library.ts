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

const CORE: Exercise[] = [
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

/**
 * The fuller list. Coaches pick from these, and the hypertrophy program uses them by name.
 * The general program maker sticks to the list above, so it stays simple for new lifters.
 */
const MORE: Exercise[] = [
  // Squat
  ex('high_bar_squat', 'High bar squat', 'squat', 'quads', ['barbell'], 'Rest the bar on top of your upper back. Stay tall, let your knees travel forward, and sit as deep as you can control.', { ...C, level: 2, also: ['glutes'], stress: ['knee', 'back', 'standing'] }),
  ex('low_bar_squat', 'Low bar squat', 'squat', 'quads', ['barbell'], 'Rest the bar a little lower, across the back of your shoulders. Lean forward slightly, sit your hips back and down, then drive up.', { ...C, level: 3, also: ['glutes', 'hamstrings'], stress: ['knee', 'back', 'standing', 'shoulder'] }),
  ex('pause_squat', 'Pause squat', 'squat', 'quads', ['barbell'], 'Squat down and hold still at the bottom for two seconds. Stay tight, then stand up.', { ...C, level: 3, also: ['glutes'], stress: ['knee', 'back', 'standing'] }),
  ex('tempo_squat', 'Tempo squat', 'squat', 'quads', ['barbell'], 'Take three seconds to go down, then stand up at a normal speed. Use less weight than usual.', { ...C, level: 2, also: ['glutes'], stress: ['knee', 'back', 'standing'] }),
  ex('pin_squat', 'Pin squat', 'squat', 'quads', ['barbell'], 'Set the safety bars at your bottom position. Lower the bar until it rests on them, stay tight, then stand up.', { ...C, level: 3, also: ['glutes'], stress: ['knee', 'back', 'standing'] }),
  ex('box_squat', 'Barbell box squat', 'squat', 'quads', ['barbell'], 'Sit back onto a box under control. Stay tight, pause, then stand up. Do not drop onto it.', { ...C, level: 2, also: ['glutes', 'hamstrings'], stress: ['back', 'standing'] }),
  ex('smith_squat', 'Smith machine squat', 'squat', 'quads', ['machine'], 'Set your feet slightly in front of the bar. Sit straight down, then press through your whole foot.', { ...C, also: ['glutes'], stress: ['knee', 'standing'] }),
  ex('belt_squat', 'Belt squat', 'squat', 'quads', ['machine'], 'Wear the belt low on your hips. Stay tall, sit down deep, then stand up.', { ...C, also: ['glutes'], stress: ['knee', 'standing'] }),
  ex('pendulum_squat', 'Pendulum squat', 'squat', 'quads', ['machine'], 'Keep your back flat on the pad. Sink as deep as you can control, then press up.', { ...C, level: 2, also: ['glutes'], stress: ['knee', 'standing'] }),
  ex('heel_goblet_squat', 'Heel-elevated goblet squat', 'squat', 'quads', ['dumbbell'], 'Stand with your heels on small plates and a dumbbell at your chest. Sit straight down, then stand up.', { ...C, also: ['glutes'], stress: ['knee', 'standing'] }),
  ex('sumo_squat', 'Dumbbell sumo squat', 'squat', 'glutes', ['dumbbell'], 'Take a wide stance with toes turned out and hold one dumbbell between your legs. Sit down, then stand and squeeze.', { ...C, also: ['quads'], stress: ['knee', 'standing'] }),
  // Single leg
  ex('bulgarian_split_squat', 'Bulgarian split squat', 'lunge', 'quads', ['dumbbell', 'bench'], 'Rest your back foot on a bench. Lower your back knee toward the floor, then push up through your front foot.', { ...C, perSide: true, level: 2, also: ['glutes'], stress: ['knee', 'standing'] }),
  ex('smith_split_squat', 'Smith machine split squat', 'lunge', 'quads', ['machine'], 'Take a long step under the bar. Lower your back knee toward the floor, then push up. Finish one side, then switch.', { ...C, perSide: true, also: ['glutes'], stress: ['knee', 'standing'] }),
  ex('walking_lunge', 'Dumbbell walking lunge', 'lunge', 'glutes', ['dumbbell'], 'Step forward, lower your back knee toward the floor, then step through into the next one.', { ...C, perSide: true, level: 2, also: ['quads'], stress: ['knee', 'standing'] }),
  ex('db_reverse_lunge', 'Dumbbell reverse lunge', 'lunge', 'glutes', ['dumbbell'], 'Step back and lower your back knee toward the floor. Push through your front foot to stand.', { ...C, perSide: true, level: 2, also: ['quads'], stress: ['knee', 'standing'] }),
  ex('deficit_reverse_lunge', 'Deficit reverse lunge', 'lunge', 'glutes', ['dumbbell'], 'Stand on a low plate or step. Step back and down for a deeper stretch, then return to standing.', { ...C, perSide: true, level: 3, also: ['quads'], stress: ['knee', 'standing'] }),
  ex('db_step_up', 'Dumbbell step-up', 'lunge', 'glutes', ['dumbbell'], 'Put your whole foot on a sturdy step. Lean forward slightly, stand up with that leg, then lower slowly.', { ...C, perSide: true, also: ['quads'], stress: ['knee', 'standing'] }),
  ex('single_leg_press', 'Single-leg press', 'lunge', 'quads', ['machine'], 'Press with one foot in the middle of the platform. Lower as far as you can control without your hips lifting.', { ...C, perSide: true, also: ['glutes'], stress: ['knee'] }),
  // Hinge
  ex('sumo_deadlift', 'Sumo deadlift', 'hinge', 'glutes', ['barbell'], 'Take a wide stance with toes out and grip inside your knees. Push the floor apart and stand tall.', { ...C, level: 3, also: ['hamstrings', 'quads', 'back'], stress: ['back', 'standing'] }),
  ex('trap_bar_deadlift', 'Trap bar deadlift', 'hinge', 'glutes', ['barbell'], 'Stand in the middle of the bar and grip the handles. Push the floor away and stand tall.', { ...C, level: 2, also: ['quads', 'hamstrings', 'back'], stress: ['back', 'standing'] }),
  ex('pause_deadlift', 'Pause deadlift', 'hinge', 'hamstrings', ['barbell'], 'Lift the bar just off the floor and hold for two seconds. Then finish standing up.', { ...C, level: 3, also: ['glutes', 'back'], stress: ['back', 'standing'] }),
  ex('deficit_deadlift', 'Deficit deadlift', 'hinge', 'hamstrings', ['barbell'], 'Stand on a low plate so the bar starts lower. Keep your back flat and push the floor away.', { ...C, level: 3, also: ['glutes', 'back'], stress: ['back', 'standing'] }),
  ex('rack_pull', 'Rack pull', 'hinge', 'glutes', ['barbell'], 'Set the bar on safety bars just below your knees. Tighten your trunk, then stand tall.', { ...C, level: 2, also: ['hamstrings', 'back'], stress: ['back', 'standing'] }),
  ex('stiff_leg_deadlift', 'Stiff-legged deadlift', 'hinge', 'hamstrings', ['barbell'], 'Keep your knees almost straight. Push your hips back and lower the bar until you feel a deep stretch, then stand up.', { ...C, level: 3, also: ['glutes'], stress: ['back', 'standing'] }),
  ex('single_leg_rdl', 'Single-leg Romanian deadlift', 'hinge', 'hamstrings', ['dumbbell'], 'Balance on one leg and push your hips back as the other leg reaches behind you. Hold a rail if you need to.', { ...C, perSide: true, level: 3, also: ['glutes'], stress: ['back', 'standing'] }),
  ex('good_morning', 'Barbell good morning', 'hinge', 'hamstrings', ['barbell'], 'With the bar on your upper back and soft knees, push your hips back until you feel a stretch, then stand up. Start light.', { ...C, level: 3, also: ['glutes'], stress: ['back', 'standing'] }),
  ex('back_extension_45', '45-degree back extension', 'hinge', 'hamstrings', ['machine'], 'Set the pad just below your hips. Fold forward, then squeeze your glutes to come up. Hold a weight when it gets easy.', { ...C, ...BW, also: ['glutes'], stress: ['back'] }),
  ex('kb_swing', 'Kettlebell swing', 'hinge', 'glutes', ['dumbbell'], 'Push your hips back, then snap them forward so the weight floats to chest height. Your arms only guide it.', { ...C, level: 2, also: ['hamstrings'], stress: ['back', 'standing'] }),
  // Hamstring curl
  ex('seated_leg_curl', 'Seated leg curl', 'hamcurl', 'hamstrings', ['machine'], 'Lock the pad snugly over your thighs and lean forward slightly. Curl your heels under you, then return slowly.'),
  ex('lying_leg_curl', 'Lying leg curl', 'hamcurl', 'hamstrings', ['machine'], 'Keep your hips pressed into the pad. Curl your heels toward you, then lower slowly.'),
  ex('nordic_curl', 'Nordic curl', 'hamcurl', 'hamstrings', [], 'Kneel with your heels held down. Lower your body forward as slowly as you can, then push off your hands to return.', { ...BW, level: 3, stress: ['knee', 'floor'] }),
  // Glutes
  ex('machine_hip_thrust', 'Machine hip thrust', 'glute', 'glutes', ['machine'], 'Set the pad across your hips. Drive up until your body is flat, squeeze for a second, then lower.', { ...C, also: ['hamstrings'] }),
  ex('single_leg_hip_thrust', 'Single-leg hip thrust', 'glute', 'glutes', ['bench'], 'Rest your upper back on a bench with one foot down. Drive your hips up, squeeze, then lower.', { ...C, ...BW, perSide: true, level: 2, also: ['hamstrings'] }),
  ex('barbell_glute_bridge', 'Barbell glute bridge', 'glute', 'glutes', ['barbell'], 'Lie on the floor with a padded bar across your hips. Drive your hips up, squeeze, then lower.', { ...C, also: ['hamstrings'], stress: ['floor'] }),
  ex('cable_kickback', 'Cable glute kickback', 'glute', 'glutes', ['cable'], 'Strap one ankle to a low cable and lean forward. Push your leg back and up, squeeze, then return slowly.', { perSide: true, stress: ['standing'] }),
  ex('machine_kickback', 'Machine glute kickback', 'glute', 'glutes', ['machine'], 'Press the plate back with one foot until your hip is straight. Squeeze, then return slowly.', { perSide: true }),
  ex('cable_abduction', 'Cable hip abduction', 'glute', 'glutes', ['cable'], 'Strap your outside ankle to a low cable. Lift that leg out to the side, then return slowly.', { perSide: true, stress: ['standing'] }),
  // Quad isolation and inner thigh
  ex('single_leg_extension', 'Single-leg extension', 'quadiso', 'quads', ['machine'], 'Straighten one knee until your leg is level, pause, then lower slowly.', { perSide: true, stress: ['knee'] }),
  ex('sissy_squat', 'Sissy squat', 'quadiso', 'quads', [], 'Hold something steady. Lean back in one line from knees to shoulders as your knees travel forward, then return.', { ...BW, level: 3, stress: ['knee', 'standing'] }),
  // Calves
  ex('seated_calf_raise', 'Seated calf raise', 'calf', 'calves', ['machine'], 'With the pad on your knees, let your heels sink for a long stretch, then rise as high as you can.'),
  ex('leg_press_calf', 'Leg press calf raise', 'calf', 'calves', ['machine'], 'Put the balls of your feet on the bottom of the platform with straight legs. Stretch, then push through your toes.'),
  ex('smith_calf', 'Smith machine calf raise', 'calf', 'calves', ['machine'], 'Stand on a step with the bar on your upper back. Let your heels sink for a stretch, then rise.', { stress: ['standing'] }),
  // Chest
  ex('pause_bench', 'Pause bench press', 'hpush', 'chest', ['barbell', 'bench'], 'Lower the bar to your chest and hold it still for a second or two. Then press up.', { ...C, level: 3, also: ['triceps', 'shoulders'], stress: ['shoulder', 'wrist'] }),
  ex('close_grip_bench', 'Close-grip bench press', 'hpush', 'triceps', ['barbell', 'bench'], 'Grip the bar about shoulder-width. Keep your elbows close, lower to your lower chest, then press up.', { ...C, level: 2, also: ['chest', 'shoulders'], stress: ['shoulder', 'wrist'] }),
  ex('incline_bench', 'Incline barbell bench press', 'hpush', 'chest', ['barbell', 'bench'], 'Set the bench to a low incline. Lower the bar to your upper chest, then press up.', { ...C, level: 2, also: ['shoulders', 'triceps'], stress: ['shoulder', 'wrist'] }),
  ex('floor_press', 'Barbell floor press', 'hpush', 'chest', ['barbell'], 'Lie on the floor. Lower until your upper arms touch, pause, then press up.', { ...C, level: 2, also: ['triceps'], stress: ['wrist', 'floor'] }),
  ex('smith_incline', 'Smith machine incline press', 'hpush', 'chest', ['machine', 'bench'], 'Set a low incline bench under the bar. Lower to your upper chest, then press up.', { ...C, also: ['shoulders', 'triceps'], stress: ['shoulder'] }),
  ex('incline_machine_press', 'Incline chest press machine', 'hpush', 'chest', ['machine'], 'Set the handles at your upper chest. Press up and forward, then return until you feel a stretch.', { ...C, also: ['shoulders', 'triceps'] }),
  ex('deficit_pushup', 'Deficit push-up', 'hpush', 'chest', [], 'Put your hands on two sturdy blocks or handles so your chest can go lower. Lower slowly, then press up.', { ...C, ...BW, level: 3, also: ['triceps', 'shoulders'], stress: ['wrist', 'floor', 'shoulder'] }),
  ex('incline_db_fly', 'Incline dumbbell fly', 'chestiso', 'chest', ['dumbbell', 'bench'], 'On a low incline with soft elbows, open your arms until you feel a stretch, then bring them together.', { stress: ['shoulder'] }),
  // Shoulders
  ex('push_press', 'Push press', 'vpush', 'shoulders', ['barbell'], 'Dip your knees a little, then drive the bar overhead with your legs and arms together.', { ...C, level: 3, also: ['triceps', 'quads'], stress: ['overhead', 'shoulder', 'standing', 'back'] }),
  ex('seated_bb_press', 'Seated barbell shoulder press', 'vpush', 'shoulders', ['barbell', 'bench'], 'Sit against an upright bench. Press the bar from your collarbones to overhead, then lower with control.', { ...C, level: 2, also: ['triceps'], stress: ['overhead', 'shoulder'] }),
  ex('arnold_press', 'Arnold press', 'vpush', 'shoulders', ['dumbbell'], 'Start with palms facing you at your chin. Turn your palms forward as you press up, then reverse it.', { ...C, level: 2, also: ['triceps'], stress: ['overhead', 'shoulder'] }),
  ex('landmine_press', 'Landmine press', 'vpush', 'shoulders', ['barbell'], 'Wedge one end of a bar in a corner. Press the other end up and forward from your shoulder.', { ...C, perSide: true, level: 2, also: ['chest', 'triceps'], stress: ['standing'] }),
  ex('machine_lateral', 'Machine lateral raise', 'side', 'shoulders', ['machine'], 'Push out through your elbows until they reach shoulder height, then lower slowly.'),
  ex('leaning_cable_lateral', 'Leaning cable lateral raise', 'side', 'shoulders', ['cable'], 'Hold the machine and lean away from it. Raise the far arm to shoulder height, then lower slowly.', { perSide: true, level: 2, stress: ['standing'] }),
  ex('cable_upright_row', 'Cable upright row', 'side', 'shoulders', ['cable'], 'Hold a wide grip on a low bar. Lead with your elbows to chest height, then lower. Stop if it pinches.', { ...C, level: 2, stress: ['shoulder', 'standing'] }),
  ex('cable_rear_fly', 'Cable rear delt fly', 'rear', 'shoulders', ['cable'], 'Hold the left cable in your right hand and the right in your left. Open your arms wide, then return slowly.', { also: ['back'], stress: ['standing'] }),
  // Vertical pull
  ex('assisted_pullup', 'Assisted pull-up machine', 'vpull', 'back', ['machine'], 'Kneel on the pad. Pull your chest toward the bar, then lower all the way. Log the help you used in the notes.', { ...C, ...BW, also: ['biceps'], stress: ['overhead'] }),
  ex('band_pullup', 'Band-assisted pull-up', 'vpull', 'back', ['pullupbar', 'band'], 'Loop a band over the bar and put a knee or foot in it. Pull your chest up, then lower all the way.', { ...C, ...BW, level: 2, also: ['biceps'], stress: ['overhead'] }),
  ex('weighted_pullup', 'Weighted pull-up', 'vpull', 'back', ['pullupbar'], 'Add weight with a belt or a dumbbell between your feet. Pull your chest toward the bar, then lower all the way.', { ...C, level: 3, also: ['biceps'], stress: ['overhead', 'shoulder'] }),
  ex('close_grip_pulldown', 'Close-grip lat pulldown', 'vpull', 'back', ['cable'], 'Use a close handle with palms facing each other. Pull to your upper chest, then let it rise for a full stretch.', { ...C, also: ['biceps'], stress: ['overhead'] }),
  ex('underhand_pulldown', 'Underhand lat pulldown', 'vpull', 'back', ['cable'], 'Grip the bar with palms facing you. Pull your elbows down to your sides, then let it rise slowly.', { ...C, also: ['biceps'], stress: ['overhead'] }),
  ex('straight_arm_pulldown', 'Straight-arm pulldown', 'vpull', 'back', ['cable'], 'Lean forward with nearly straight arms. Sweep the bar down to your thighs, then return for a stretch.', { stress: ['overhead', 'standing'] }),
  ex('db_pullover', 'Dumbbell pullover', 'vpull', 'back', ['dumbbell', 'bench'], 'Lie on a bench holding one dumbbell over your chest. Lower it behind your head with soft elbows, then return.', { also: ['chest'], stress: ['overhead', 'shoulder'] }),
  // Horizontal pull
  ex('pendlay_row', 'Pendlay row', 'hpull', 'back', ['barbell'], 'Start each rep with the bar on the floor and your back flat. Pull it fast to your lower chest, then set it down.', { ...C, level: 3, also: ['biceps'], stress: ['back', 'standing'] }),
  ex('tbar_row', 'T-bar row', 'hpull', 'back', ['machine'], 'Lean forward with a flat back, or rest your chest on the pad. Pull the handles to your ribs, then lower.', { ...C, level: 2, also: ['biceps'], stress: ['back', 'standing'] }),
  ex('cs_machine_row', 'Chest-supported machine row', 'hpull', 'back', ['machine'], 'Keep your chest on the pad. Let your shoulders stretch forward, then pull your elbows back.', { ...C, also: ['biceps'] }),
  ex('single_arm_cable_row', 'Single-arm cable row', 'hpull', 'back', ['cable'], 'Let your shoulder reach forward for a stretch. Pull your elbow to your hip, then return slowly.', { ...C, perSide: true, also: ['biceps'] }),
  ex('inverted_row', 'Inverted row', 'hpull', 'back', ['barbell'], 'Hang under a bar set at waist height with your body straight. Pull your chest to the bar, then lower.', { ...C, ...BW, level: 2, also: ['biceps'] }),
  ex('db_shrug', 'Dumbbell shrug', 'hpull', 'back', ['dumbbell'], 'Hold heavy dumbbells by your sides. Lift your shoulders toward your ears, pause, then lower for a stretch.', { stress: ['standing'] }),
  // Biceps
  ex('hammer_curl', 'Hammer curl', 'bicep', 'biceps', ['dumbbell'], 'Keep your thumbs up and elbows still. Curl up, then lower slowly.'),
  ex('incline_curl', 'Incline dumbbell curl', 'bicep', 'biceps', ['dumbbell', 'bench'], 'Lie back on an incline bench with arms hanging. Curl up without moving your elbows, then lower to a full stretch.', { level: 2 }),
  ex('ez_curl', 'EZ bar curl', 'bicep', 'biceps', ['barbell'], 'Hold the angled part of the bar. Curl up with still elbows, then lower slowly.', { stress: ['standing'] }),
  ex('preacher_curl', 'Machine preacher curl', 'bicep', 'biceps', ['machine'], 'Keep the backs of your arms on the pad. Curl up, then lower almost all the way.'),
  ex('rope_curl', 'Cable rope curl', 'bicep', 'biceps', ['cable'], 'Hold the rope with thumbs up. Curl up, then lower slowly.', { stress: ['standing'] }),
  // Triceps
  ex('rope_pushdown', 'Rope pushdown', 'tricep', 'triceps', ['cable'], 'Keep your elbows by your sides. Push down and pull the rope apart at the bottom, then return slowly.', { stress: ['standing'] }),
  ex('rope_overhead_ext', 'Overhead rope extension', 'tricep', 'triceps', ['cable'], 'Face away from the cable with your hands behind your head. Straighten your arms, then bend for a full stretch.', { stress: ['overhead', 'shoulder', 'standing'] }),
  ex('skullcrusher', 'EZ bar skullcrusher', 'tricep', 'triceps', ['barbell', 'bench'], 'Lie back with the bar over your forehead. Bend only your elbows to lower it, then straighten.', { level: 2, stress: ['wrist'] }),
  ex('assisted_dip', 'Assisted dip machine', 'tricep', 'triceps', ['machine'], 'Kneel on the pad and stay upright. Lower until your elbows are well bent, then press up.', { ...C, ...BW, also: ['chest'], stress: ['shoulder'] }),
  // Core
  ex('side_plank', 'Side plank', 'core', 'core', [], 'Rest on one forearm with your body in one line. Keep your hips up and keep breathing.', { ...BW, timed: true, perSide: true, stress: ['floor', 'shoulder'] }),
  ex('hanging_knee_raise', 'Hanging knee raise', 'core', 'core', ['pullupbar'], 'Hang from a bar. Curl your knees toward your chest without swinging, then lower slowly.', { ...BW, level: 2, stress: ['overhead'] }),
  ex('hanging_leg_raise', 'Hanging leg raise', 'core', 'core', ['pullupbar'], 'Hang from a bar with straight legs. Raise them to hip height without swinging, then lower slowly.', { ...BW, level: 3, stress: ['overhead'] }),
  ex('ab_wheel', 'Ab wheel rollout', 'core', 'core', [], 'Kneel and roll the wheel forward only as far as you can keep your back flat, then pull back.', { ...BW, level: 3, stress: ['floor', 'back', 'knee', 'shoulder'] }),
  ex('farmer_carry', "Farmer's carry", 'core', 'core', ['dumbbell'], 'Hold a heavy dumbbell in each hand and walk tall with short, steady steps.', { timed: true, stress: ['standing'] }),
  ex('suitcase_carry', 'Suitcase carry', 'core', 'core', ['dumbbell'], 'Hold one heavy dumbbell at your side. Walk tall without leaning, then switch hands.', { timed: true, perSide: true, stress: ['standing'] }),
].map(e => ({ ...e, extra: true }))

const APART = (e: Exercise) => e.pattern === 'balance' || e.pattern === 'mobility'
/** Balance and mobility come last, because they are their own thing. */
export const LIBRARY: Exercise[] = [...CORE.filter(e => !APART(e)), ...MORE, ...CORE.filter(APART)]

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
