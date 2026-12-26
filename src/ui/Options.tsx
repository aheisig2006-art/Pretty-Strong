import { useEffect, useState } from 'react'
import { Icon, Section, Sheet, useAction, useApp } from './kit'
import { COLORS, applyColor, colorOf } from './look'
import { chromeLink, install, installed, isAndroid, isApple, isBrave, useInstallPrompt } from './install'

export function ColorChoice() {
  const { api, me, reloadMe } = useApp()
  const { busy, run } = useAction()
  const now = colorOf(me.info.color)
  return <Section title="App color"><div className="swatches" role="radiogroup" aria-label="App color">
    {COLORS.map(([id, name, hex]) => <button key={id} role="radio" aria-checked={id === now} disabled={busy} onClick={async () => {
      applyColor(id)
      if (!await run(async () => { await api.saveColor(me, id); await reloadMe() })) applyColor(now)
    }}><i style={{ background: hex }}><Icon name="check" /></i>{name}</button>)}</div></Section>
}

const Pic = ({ children }: { children: React.ReactNode }) => <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
const SHARE = <Pic><path d="M12 15V3M8 6.5L12 3l4 3.5M8 10H5.5v11h13V10H16" /></Pic>
const PLUS = <Pic><rect x="3.5" y="3.5" width="17" height="17" rx="4" /><path d="M12 8v8M8 12h8" /></Pic>
const MENU = <Pic><path d="M12 5h.01M12 12h.01M12 19h.01" strokeWidth="4" /></Pic>

const Steps = ({ list }: { list: [React.ReactNode, React.ReactNode][] }) =>
  <ol className="how">{list.map(([pic, text], i) => <li key={i}><b>{i + 1}</b><i>{pic}</i><span>{text}</span></li>)}</ol>

/** The easiest way this browser has of putting the app on the device. */
function HowToInstall({ done }: { done?: () => void }) {
  const prompt = useInstallPrompt()
  // Brave on Android can only make a shortcut with its own badge on it. Chrome makes a real app.
  if (isAndroid && isBrave) return <><p>Brave can only add a shortcut. Chrome installs the real app, and you can remove the shortcut after.</p><a className="btn main big full" href={chromeLink()} onClick={done}>Open in Chrome</a></>
  if (prompt) return <button className="btn main big full" onClick={() => { void install(); done?.() }}>Install</button>
  if (isApple) return <><Steps list={[
    [SHARE, <>Tap the <strong>Share</strong> button. No Share button? Tap the three dots first.</>],
    [PLUS, <>Scroll down and tap <strong>Add to Home Screen</strong>.</>],
    [<Icon name="check" key="c" />, <>Tap <strong>Add</strong>. Then open the app from your home screen.</>]]} />
    <p className="soft">It asks you to sign in one more time.</p></>
  if (isAndroid) return <Steps list={[[MENU, <>Tap the three dots at the top of Chrome.</>], [PLUS, <>Tap <strong>Add to Home screen</strong>, then <strong>Install</strong>.</>]]} />
  return <Steps list={[[MENU, <>In Chrome, open the three-dot menu.</>], [PLUS, <>Choose <strong>Cast, save, and share</strong>, then <strong>Install page as app</strong>.</>]]} />
}

/** Always available in Profile and Settings, until it is installed. */
export const Install = () => (__DEMO__ || installed ? null : <Section title="Get the app"><div className="card stack"><HowToInstall /></div></Section>)

const KEY = 'training-install-asked'
const askedLately = () => { try { return Date.now() - Number(localStorage.getItem(KEY) ?? 0) < 30 * 864e5 } catch { return true } }

/** Offers to install, once someone is signed in and set up. Says no more for a month after a "not now". */
export function InstallPopup() {
  const prompt = useInstallPrompt()
  const [closed, setClosed] = useState(() => __DEMO__ || installed || askedLately()), [waited, setWaited] = useState(false)
  useEffect(() => { const t = setTimeout(() => setWaited(true), 3000); return () => clearTimeout(t) }, []) // gives the browser time to offer its own one-tap install
  // On a computer, only offer it when one click does the job.
  if (closed || !(prompt || (waited && (isApple || isAndroid)))) return null
  const close = () => { setClosed(true); try { localStorage.setItem(KEY, String(Date.now())) } catch { /* storage blocked: it asks again next time */ } }
  return <Sheet title={isApple || isAndroid ? 'Put the app on your phone' : 'Install the app'} onClose={close}>
    <div className="row"><img src="./icon-192.png" alt="" width="64" height="64" style={{ borderRadius: 14 }} /><p>It gets its own icon and opens with one tap.</p></div>
    <HowToInstall done={close} /><button className="btn full" onClick={close}>Not now</button></Sheet>
}
