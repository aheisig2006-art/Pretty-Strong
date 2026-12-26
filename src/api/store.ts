import type { Firestore } from 'firebase/firestore'

export type Data = Record<string, unknown>
export type Op =
  | { type: 'set'; path: string; data: Data }
  /** Keys may be dotted ("logs.abc") to change one entry. A value of `REMOVE` deletes it. */
  | { type: 'update'; path: string; data: Data }
  | { type: 'delete'; path: string }
export type Where = [field: string, op: '==' | '>=' | '<=' | 'in', value: unknown]
export const REMOVE = Symbol('remove')

/** The few things the app needs from a database. Firestore provides them live; the demo keeps them in memory. */
export interface Store {
  uid: string
  get(path: string): Promise<Data | null>
  list(path: string, where?: Where[]): Promise<Data[]>
  commit(ops: Op[]): Promise<void>
  watch(path: string, cb: (docs: Data[]) => void, fail: (e: Error) => void): () => void
}

export async function firestoreStore(db: Firestore, uid: string): Promise<Store> {
  const f = await import('firebase/firestore')
  const out = (v: unknown): unknown => {
    if (v instanceof f.Timestamp) return v.toDate().toISOString()
    return v
  }
  const read = (d: { id: string; data(): Data | undefined }) => ({ ...Object.fromEntries(Object.entries(d.data() ?? {}).map(([k, v]) => [k, out(v)])), id: d.id })
  const put = (data: Data) => Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v === REMOVE ? f.deleteField() : v]))
  return {
    uid,
    async get(path) {
      const ref = f.doc(db, path)
      // With no signal, getDoc fails for anything known not to exist, such as the coach of someone without one.
      // The saved copy remembers that, and still fails for what this device has never looked up.
      const d = await f.getDoc(ref).catch(e => { if (e?.code === 'unavailable') return f.getDocFromCache(ref); throw e })
      return d.exists() ? read(d) : null
    },
    async list(path, where = []) {
      return (await f.getDocs(f.query(f.collection(db, path), ...where.map(w => f.where(...w))))).docs.map(read)
    },
    async commit(ops) {
      // Firestore accepts up to 500 changes at once.
      for (let i = 0; i < ops.length; i += 400) {
        const b = f.writeBatch(db)
        for (const o of ops.slice(i, i + 400)) {
          const ref = f.doc(db, o.path)
          if (o.type === 'set') b.set(ref, put(o.data)); else if (o.type === 'update') b.update(ref, put(o.data)); else b.delete(ref)
        }
        await b.commit()
      }
    },
    watch(path, cb, fail) { return f.onSnapshot(f.collection(db, path), s => cb(s.docs.map(read)), fail) },
  }
}
