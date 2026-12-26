import { initializeApp } from 'firebase/app'
import {
  connectAuthEmulator, createUserWithEmailAndPassword, getAuth, GoogleAuthProvider, onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, signOut, type User,
} from 'firebase/auth'
import { clearIndexedDbPersistence, connectFirestoreEmulator, initializeFirestore, persistentLocalCache, persistentMultipleTabManager, terminate, waitForPendingWrites } from 'firebase/firestore'
import { firebaseConfig, pushKey, useEmulators } from '../config'

const app = initializeApp(firebaseConfig!)
const auth = getAuth(app)
/** Keeps a copy on the phone, so workouts open and save without signal. */
export const db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) })
if (useEmulators) { connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); connectFirestoreEmulator(db, '127.0.0.1', 8787) }

export const onUser = (f: (u: User | null) => void) => onAuthStateChanged(auth, f)
export const signInGoogle = () => { const p = new GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' }); return signInWithPopup(auth, p) }
export const signInEmail = (email: string, password: string) => signInWithEmailAndPassword(auth, email, password)
export const signUpEmail = (email: string, password: string) => createUserWithEmailAndPassword(auth, email, password)
export const resetPassword = (email: string) => sendPasswordResetEmail(auth, email)

/** This device's address for notifications. */
export async function pushToken() {
  const { getMessaging, getToken } = await import('firebase/messaging')
  return getToken(getMessaging(app), { vapidKey: pushKey, serviceWorkerRegistration: await navigator.serviceWorker.ready })
}
export async function dropPushToken() {
  const { deleteToken, getMessaging } = await import('firebase/messaging')
  await deleteToken(getMessaging(app))
}

/** Signs out and wipes this phone's copy, so the next person on it sees nothing. */
export async function leave() {
  const sent = await Promise.race([waitForPendingWrites(db).then(() => true), new Promise<false>(r => setTimeout(() => r(false), 6000))])
  if (!sent) throw new Error('Some results have not been saved online yet. Connect to the internet, then sign out.')
  await signOut(auth)
  await terminate(db)
  await clearIndexedDbPersistence(db).catch(() => {})
  location.hash = ''
  location.reload()
}

export function authMessage(e: unknown) {
  const code = (e as { code?: string })?.code ?? ''
  const say: Record<string, string> = {
    'auth/invalid-credential': 'That email and password do not match. Try again, or reset your password.',
    'auth/email-already-in-use': 'There is already an account with that email. Choose "Sign in" instead.',
    'auth/weak-password': 'Please use a longer password.', 'auth/invalid-email': 'That email address does not look right.',
    'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups, or sign in with email.', 'auth/popup-closed-by-user': 'The Google window was closed before you finished.',
    'auth/network-request-failed': 'No connection right now. Please try again when you have signal.', 'auth/too-many-requests': 'Too many tries. Please wait a few minutes.',
  }
  return say[code] ?? 'That did not work. Please try again.'
}
