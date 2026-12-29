import { useEffect, useState } from 'react'
import { Sheet } from './kit'

const files = (html: string) => (html.match(/assets\/index-[\w-]+\.(js|css)/g) ?? []).sort().join()
/** The files this copy of the app was opened with. Their names change with every version. */
const mine = files(document.head.innerHTML.replace(/<link[^>]+modulepreload[^>]*>/g, ''))

/** Whether the website has a newer version than the one that is open. */
async function newer() {
  try {
    const res = await fetch('./index.html', { cache: 'no-store' })
    const theirs = res.ok ? files((await res.text()).replace(/<link[^>]+modulepreload[^>]*>/g, '')) : ''
    return !!mine && !!theirs && mine !== theirs
  } catch { return false } // no signal: ask again next time
}

/** Screens where reloading could lose something not saved yet. */
const BUSY = ['workout', 'edit', 'program', 'plan', 'change', 'copy', 'weights']

/** Checks when the app opens and each time someone comes back to it. */
export function UpdatePopup({ screen }: { screen: string }) {
  const [ready, setReady] = useState(false), [open, setOpen] = useState(false)
  useEffect(() => {
    if (__DEMO__ || !import.meta.env.PROD) return
    const check = () => { if (document.visibilityState === 'visible') void newer().then(setReady) }
    check()
    document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  }, [])
  // If another window is open, this waits for the next screen.
  useEffect(() => { if (ready && !BUSY.includes(screen) && !document.querySelector('dialog[open]')) setOpen(true) }, [ready, screen])
  if (!open) return null
  const later = () => { setOpen(false); setReady(false) }
  return <Sheet title="Update Ready" onClose={later}><p>There is a new version of Pretty Strong. It takes a second, and nothing you logged is lost.</p>
    <button className="btn main big full" onClick={() => location.reload()}>Update Now</button>
    <button className="btn full" onClick={later}>Later</button></Sheet>
}
