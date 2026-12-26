import { REMOVE, type Data, type Store, type Where } from '../api/store'

type Docs = Map<string, Data>
const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v))

/**
 * The demo's database: one shared set of made-up documents in this browser.
 * It does not check permissions. Those live in firestore.rules and are tested separately.
 */
export class MemoryDb {
  docs: Docs = new Map()
  private watchers = new Set<() => void>()
  onChange = () => {}

  store(uid: string): Store {
    const list = (path: string, where: Where[] = []) => {
      const out: Data[] = []
      for (const [k, d] of this.docs) {
        const cut = k.lastIndexOf('/')
        if (k.slice(0, cut) !== path) continue
        if (where.every(([f, op, v]) => op === '==' ? d[f] === v : op === '>=' ? String(d[f]) >= String(v) : op === '<=' ? String(d[f]) <= String(v) : (v as unknown[]).includes(d[f])))
          out.push({ ...copy(d), id: k.slice(cut + 1) })
      }
      return out
    }
    return {
      uid,
      get: async path => { const d = this.docs.get(path); return d ? { ...copy(d), id: path.slice(path.lastIndexOf('/') + 1) } : null },
      list: async (path, where) => list(path, where),
      commit: async ops => {
        for (const o of ops) {
          if (o.type === 'delete') this.docs.delete(o.path)
          else if (o.type === 'set') this.docs.set(o.path, copy(o.data))
          else {
            const d = this.docs.get(o.path)
            if (!d) throw new Error('This was removed. Reload to see the latest.')
            for (const [k, v] of Object.entries(o.data)) {
              const [a, b] = k.split('.')
              const target = b ? ((d[a] ??= {}) as Data) : d
              if (v === REMOVE) delete target[b ?? a]; else target[b ?? a] = v === undefined ? null : copy(v)
            }
          }
        }
        this.watchers.forEach(w => w())
        this.onChange()
      },
      watch: (path, cb) => {
        const w = () => cb(list(path))
        this.watchers.add(w); queueMicrotask(w)
        return () => { this.watchers.delete(w) }
      },
    }
  }
}
