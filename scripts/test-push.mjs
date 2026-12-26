// Sends a test notification to the owner's own devices, and says what Google answered for each.
// Run in Cloud Shell, from this folder: node scripts/test-push.mjs <project id>
import { createRequire } from 'node:module'
const load = createRequire(new URL('../functions/index.js', import.meta.url))
const { initializeApp, applicationDefault } = load('firebase-admin/app')
const { getFirestore } = load('firebase-admin/firestore')
const { getMessaging } = load('firebase-admin/messaging')

initializeApp({ credential: applicationDefault(), projectId: process.argv[2] })
const db = getFirestore()
for (const owner of (await db.collection('roles').where('owner', '==', true).get()).docs) {
  const devices = (await db.collection(`users/${owner.id}/push`).get()).docs
  console.log(`Devices signed up: ${devices.length}`)
  for (const d of devices) {
    const answer = await getMessaging().send({
      token: d.id,
      data: { title: 'Pretty Strong Test', body: 'Testing. If you see this with the app closed, notifications work.', screen: 'notices', tag: 'test' },
      webpush: { headers: { Urgency: 'high', TTL: '43200' } },
    }).then(() => 'accepted', e => `refused: ${e.code} ${e.message}`)
    console.log(`Signed up or checked ${d.get('at')}: ${answer}`)
  }
}
