import { useEffect, useMemo, useState } from 'react'
import { Shell } from '../Shell'
import { MemoryDb } from './memory'
import { COACH_CODE, PEOPLE, seed } from './seed'
import { Wait } from '../ui/kit'
import { localDay } from '../training/strength'

const KEY = 'training-app-demo-2'

/** A try-it version with made-up people. Changes stay in this browser. */
export function DemoApp() {
  const [db, setDb] = useState<MemoryDb>()
  const [who, setWho] = useState(PEOPLE[0].id)
  useEffect(() => {
    const d = new MemoryDb()
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ day: localDay(new Date()), docs: [...d.docs] })) } catch { /* storage blocked: the demo lasts until reload */ } }
    void (async () => {
      try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (s?.day === localDay(new Date())) d.docs = new Map(s.docs) } catch { /* start fresh */ }
      if (!d.docs.size) { await seed(d); save() }
      d.onChange = save
      setDb(d)
    })()
  }, [])
  const store = useMemo(() => db?.store(who), [db, who])
  const swap = (id: string) => { location.hash = ''; window.scrollTo(0, 0); setWho(id) }
  if (!store) return <Wait />
  return <>
    <div className="demo"><div className="in"><label htmlFor="who">Demo as</label>
      <select id="who" value={who} onChange={e => swap(e.target.value)}>{PEOPLE.map(p => <option key={p.id} value={p.id}>{p.role}: {p.name}</option>)}</select>
      <button className="btn small" onClick={() => { try { localStorage.removeItem(KEY) } catch { /* blocked */ } location.hash = ''; location.reload() }}>Start over</button></div>
      {who === 'sam' && <div className="in small soft">The coach's code is {COACH_CODE}. After setup, switch to the coach to accept Sam.</div>}</div>
    <Shell key={who} store={store} suggestedName="" signOut={() => { throw new Error('This is a demo, so there is nothing to sign out of. Use the menu at the top to switch people.') }} />
  </>
}
