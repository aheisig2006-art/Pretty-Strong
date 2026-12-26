import type { FirebaseOptions } from 'firebase/app'

/**
 * Web app settings of the training-and-coaching-2334b Firebase project.
 * These values are public by design. What protects the data is firestore.rules.
 * Never use The System's Firebase project.
 */
const live: FirebaseOptions | null = {
  apiKey: 'AIzaSyCl4AJkftAJwC4AIjtcQ1NhfXjOVLXXS1o',
  authDomain: 'training-and-coaching-2334b.firebaseapp.com',
  projectId: 'training-and-coaching-2334b',
  storageBucket: 'training-and-coaching-2334b.firebasestorage.app',
  messagingSenderId: '360252273781',
  appId: '1:360252273781:web:7b143f4bdf76ed774af43c',
}

/** The public half of the key that signs notifications. Firebase keeps the private half. */
export const pushKey = 'BKK-pgNW9c6ExWuxMkqkyHu_mOp3-ni45tPvae048qvijWiyn5jFHQTMEyDpFtMyEbnXt5lpneQ4U3EQ5_Vdi0Q'

/** `npm run dev:emulators` uses a local stand-in for Firebase, so testing never touches real accounts. */
export const useEmulators = import.meta.env.MODE === 'emulators'
export const firebaseConfig: FirebaseOptions | null = useEmulators ? { apiKey: 'demo', projectId: 'demo-training', authDomain: 'localhost' } : live
