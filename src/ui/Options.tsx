import { useEffect, useState } from 'react'
import { Icon, Section, Sheet, useAction, useApp } from './kit'
import { COLORS, applyColor, colorOf } from './look'
import { chromeLink, install, installed, isAndroid, isAndroidChrome, isApple, isBrave, isEdge, isFirefox, isMacSafari, isWindows, useInstallPrompt } from './install'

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

const WINDOW = <Pic><rect x="3" y="4.5" width="18" height="15" rx="2.5" /><path d="M3 9.5h18" /></Pic>
const DONE = <Icon name="check" />

const Steps = ({ list }: { list: [React.ReactNode, React.ReactNode][] }) =>
  <ol className="how">{list.map(([pic, text], i) => <li key={i}><b>{i + 1}</b><i>{pic}</i><span>{text}</span></li>)}</ol>

// Chrome and its relatives stop offering the one-tap install once the app is on the device.
const ALREADY = <p className="soft">Already installed? Open it from its icon instead.</p>

function CopyLink() {
  const { busy, run } = useAction()
  return <button className="btn full" disabled={busy} onClick={() => run(() => navigator.clipboard.writeText(location.origin + location.pathname), 'Link copied')}>Copy the link</button>
}

/** The easiest way this browser has of putting the app on the device. */
function HowToInstall({ done }: { done?: () => void }) {
  const prompt = useInstallPrompt()
  // Brave on Android can only make a shortcut with its own badge on it. Chrome makes a real app.
  if (isAndroid && isBrave) return <><p>Brave can only add a shortcut. Chrome installs the real app, and you can remove the shortcut after.</p><a className="btn main big full" href={chromeLink()} onClick={done}>Open in Chrome</a></>
  if (prompt) return <button className="btn main big full" onClick={() => { void install(); done?.() }}>Install</button>
  if (isApple) return <><Steps list={[
    [SHARE, <>Tap the <strong>Share</strong> button. Don't see it? Open the browser's menu first.</>],
    [PLUS, <>Scroll down and tap <strong>Add to Home Screen</strong>.</>],
    [DONE, <>Tap <strong>Add</strong>. Then open the app from your home screen.</>]]} />
    <p className="soft">It asks you to sign in one more time.</p></>
  if (isAndroid) return <><Steps list={isFirefox
    ? [[MENU, <>Tap the three dots.</>], [PLUS, <>Tap <strong>Install</strong>.</>], [DONE, <>Tap <strong>Add automatically</strong>.</>]]
    : [[MENU, <>Open the browser's menu.</>], [PLUS, <>Tap <strong>Install</strong> or <strong>Add to Home screen</strong>.</>]]} />
    {isAndroidChrome ? ALREADY : <><p className="soft">Can't find it? Chrome does it in one tap.</p><a className="btn full" href={chromeLink()} onClick={done}>Open in Chrome</a></>}</>
  if (isMacSafari) return <Steps list={[
    [WINDOW, <>At the top of your screen, click <strong>File</strong>.</>],
    [PLUS, <>Choose <strong>Add to Dock</strong>.</>],
    [DONE, <>Click <strong>Add</strong>. Then open the app from your Dock.</>]]} />
  if (isFirefox && isWindows) return <><Steps list={[
    [WINDOW, <>At the right end of the address bar, click the <strong>web app</strong> button.</>],
    [DONE, <>If it asks, click <strong>Yes</strong>. Then open the app from your taskbar.</>]]} />
    <p className="soft">Don't see the button? Open this page in Chrome or Edge.</p><CopyLink /></>
  if (isFirefox) return <><p>Firefox can't install apps on this computer. Open this page in Chrome instead.</p><CopyLink /></>
  return <><Steps list={[
    [MENU, <>Open the browser's menu, at the top right.</>],
    [PLUS, isBrave ? <>Choose <strong>Save and share</strong>, then <strong>Install</strong>.</>
      : isEdge ? <>Choose <strong>More tools</strong>, then <strong>Apps</strong>, then <strong>Install this site as an app</strong>.</>
        : <>Choose <strong>Cast, save, and share</strong>, then <strong>Install page as app</strong>.</>]]} />{ALREADY}</>
}

/** Always available in Profile and Settings, until it is installed. */
export const Install = () => (__DEMO__ || installed ? null : <Section title="Get the app"><div className="card stack"><HowToInstall /></div></Section>)

const KEY = 'pretty-strong-install-asked'
const askedLately = () => { try { return Date.now() - Number(localStorage.getItem(KEY) ?? 0) < 7 * 864e5 } catch { return true } }

/** Offers to install, once someone is signed in and set up. Waits a week after a "not now". */
export function InstallPopup() {
  const prompt = useInstallPrompt()
  const [closed, setClosed] = useState(() => __DEMO__ || installed || askedLately()), [waited, setWaited] = useState(false)
  useEffect(() => { const t = setTimeout(() => setWaited(true), 3000); return () => clearTimeout(t) }, []) // gives the browser time to offer its own one-tap install
  if (closed || !(prompt || waited)) return null
  const close = () => { setClosed(true); try { localStorage.setItem(KEY, String(Date.now())) } catch { /* storage blocked: it asks again next time */ } }
  return <Sheet title={isApple || isAndroid ? 'Put the app on your phone' : 'Install the app'} onClose={close}>
    <div className="row"><img src="./icon-192.png" alt="" width="64" height="64" style={{ borderRadius: 14 }} /><p>It gets its own icon and opens with one tap.</p></div>
    <HowToInstall done={close} /><button className="btn full" onClick={close}>Not now</button></Sheet>
}
