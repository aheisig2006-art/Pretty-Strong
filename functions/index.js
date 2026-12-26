import { initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { getMessaging } from 'firebase-admin/messaging'
import { setGlobalOptions } from 'firebase-functions/v2'
import { onDocumentCreated } from 'firebase-functions/v2/firestore'
import { onSchedule } from 'firebase-functions/v2/scheduler'
import { deliver, remind, wordsFor } from './push.js'

initializeApp()
const db = getFirestore()

// Same region as the database. Keeps costs down: one small copy of each at a time, short runs, no retries.
// Nothing here ever creates a document, so no function can set off another one.
setGlobalOptions({ region: 'us-west1', maxInstances: 1, memory: '256MiB', timeoutSeconds: 30 })

/** Every notice in the app's bell also goes to the person's phone. */
export const sendNotice = onDocumentCreated('users/{uid}/inbox/{id}', async event => {
  const message = event.data && wordsFor(event.data.data())
  if (message) await deliver(db, getMessaging(), event.params.uid, message)
})

/** Tells the owner that someone asked to be a coach. */
export const coachAsked = onDocumentCreated('coachRequests/{uid}', async event => {
  if (!event.data) return
  const message = { title: `${event.data.get('name') || 'Someone'} wants to be a coach`, body: 'Open the app to answer.', screen: 'athletes', tag: 'coach-' + event.params.uid }
  const owners = await db.collection('roles').where('owner', '==', true).get()
  await Promise.all(owners.docs.map(o => deliver(db, getMessaging(), o.id, message)))
})

/** Mornings at 9, Pacific time. */
export const morningReminder = onSchedule({ schedule: '0 9 * * *', timeZone: 'America/Los_Angeles', timeoutSeconds: 120 }, () =>
  remind(db, getMessaging(), new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(new Date())))
