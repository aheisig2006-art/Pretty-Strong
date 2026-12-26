// What a phone notification says, and how it is sent. Kept apart from index.js so it can be tested.

/**
 * Anyone nearby can read a lock screen, so nothing here mentions recovery, symptoms or cycle.
 * "finished" is missing on purpose: good news can wait for the bell in the app.
 */
const WORDS = {
  join: n => [`${n} wants to train with you`, 'Open the app to accept.', 'athletes'],
  lighter: (n, a) => [`${n} changed today's workout`, a],
  approval: (n, a) => [`${n} needs your OK`, `It's about ${a || "today's workout"}.`],
  unwell: n => [`Check in with ${n} today`, 'Open the app to see more.'],
  skipped: (n, a) => [`${n} skipped a workout`, a],
  stopped: (n, a) => [`${n} could not finish an exercise`, a],
  short: (n, a) => [`${n} did part of a workout`, a],
  accepted: n => [`${n} is now your coach`, 'Your workouts will show up in the app.', 'today'],
  program: (n, a) => [`${n} made you a new program`, a ? `Check it out: ${a}` : 'Check it out.', 'today'],
  program_updated: (n, a) => [`${n} updated your program`, a, 'today'],
  workout_changed: (n, a) => [`${n} changed a workout`, a, 'today'],
  approved: n => [`${n} answered you`, "Today's workout is ready.", 'today'],
  kept: n => [`${n} answered you`, "Open today's workout to see it.", 'today'],
}

/** The message for a notice, or null if it should stay in the app. */
export function wordsFor(notice) {
  const words = Object.hasOwn(WORDS, notice.kind) ? WORDS[notice.kind](notice.name || 'Someone', notice.about || '') : null
  if (!words) return null
  const [title, body, screen = 'athlete-' + notice.from] = words
  // The same news twice replaces the first notification instead of stacking up.
  return { title, body, screen, tag: `${notice.kind}-${notice.from}` }
}

const GONE = ['messaging/registration-token-not-registered', 'messaging/invalid-registration-token']

/** Sends to a person's devices, newest ten at most, and forgets devices that no longer exist. */
export async function deliver(db, messaging, uid, message) {
  const devices = await db.collection(`users/${uid}/push`).orderBy('at', 'desc').limit(10).get()
  if (devices.empty) return 0
  const result = await messaging.sendEachForMulticast({
    tokens: devices.docs.map(d => d.id),
    data: message,
    webpush: { headers: { Urgency: 'high', TTL: '43200' } },
  })
  await Promise.all(result.responses.map((r, i) => (GONE.includes(r.error?.code) ? devices.docs[i].ref.delete() : null)))
  return result.successCount
}

/** One reminder for each person who has notifications on and a workout waiting today. */
export async function remind(db, messaging, today) {
  const devices = await db.collectionGroup('push').select().get()
  const people = new Set(devices.docs.map(d => d.ref.parent.parent.id))
  for (const uid of people) {
    const waiting = await db.collection(`users/${uid}/workouts`).where('date', '==', today).where('status', '==', 'scheduled').limit(1).get()
    if (waiting.empty) continue
    await deliver(db, messaging, uid, { title: 'You have a workout today', body: String(waiting.docs[0].get('title') ?? ''), screen: 'today', tag: 'reminder' })
      .catch(e => console.error('Reminder failed', e.code ?? e.message))
  }
}
