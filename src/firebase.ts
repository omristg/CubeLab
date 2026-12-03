/** Loaded only when an account is used. The configuration is public; firestore.rules protects the data. */
import { initializeApp } from 'firebase/app'
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check'
import {
  browserLocalPersistence, browserPopupRedirectResolver, deleteUser, GoogleAuthProvider, indexedDBLocalPersistence,
  initializeAuth, onAuthStateChanged, reauthenticateWithPopup, signInWithPopup, signOut, type User,
} from 'firebase/auth'
import { collection, deleteDoc, doc, getDocs, getFirestore, runTransaction, serverTimestamp } from 'firebase/firestore/lite'

/** Both are public, from the Firebase console. App Check starts once they are filled in. */
const APP_ID: string = '1:374496016984:web:6a12151e676a31af47682d'
const RECAPTCHA_KEY: string = '6LcbqT4uAAAAAHXsuYgBOBueOkFtDoUh1SF9DQSL'

const app = initializeApp({
  apiKey: 'AIzaSyDJYFmWzQBJSV9OYAMlWnIv_QYZKKn-B-o',
  authDomain: 'cubelab-53853.firebaseapp.com',
  projectId: 'cubelab-53853',
  ...(APP_ID ? { appId: APP_ID } : {}),
})
if (APP_ID && RECAPTCHA_KEY && location.hostname !== 'localhost') {
  initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(RECAPTCHA_KEY), isTokenAutoRefreshEnabled: true })
}
const auth = initializeAuth(app, {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence],
  popupRedirectResolver: browserPopupRedirectResolver,
})
const db = getFirestore(app)

const google = () => {
  const p = new GoogleAuthProvider()
  p.setCustomParameters({ prompt: 'select_account' })
  return p
}
export const onUser = (fn: (u: User | null) => void) => onAuthStateChanged(auth, fn)
export const signIn = () => signInWithPopup(auth, google())
export const leave = () => signOut(auth)

export interface Remote {
  list(): Promise<Record<string, unknown>>
  /** Replaces one shard, atomically, with the result of fn over what is stored now. */
  merge(shard: string, fn: (stored: unknown) => string): Promise<void>
}
export function remoteOf(uid: string): Remote {
  const shards = collection(db, 'users', uid, 'shards')
  return {
    async list() {
      const out: Record<string, unknown> = {}
      for (const d of (await getDocs(shards)).docs) out[d.id] = d.data().data
      return out
    },
    merge: (shard, fn) =>
      runTransaction(db, async (tx) => {
        const ref = doc(shards, shard)
        const stored = await tx.get(ref)
        tx.set(ref, { data: fn(stored.exists() ? stored.data().data : undefined), at: serverTimestamp() })
      }),
  }
}

/** Confirms the person again first, so the deletion cannot stop halfway for that reason. */
export async function confirmIdentity() {
  if (auth.currentUser) await reauthenticateWithPopup(auth.currentUser, google())
}
export async function eraseAccount() {
  const user = auth.currentUser
  if (!user) return
  const { docs } = await getDocs(collection(db, 'users', user.uid, 'shards'))
  for (const d of docs) await deleteDoc(d.ref)
  await deleteUser(user)
}
