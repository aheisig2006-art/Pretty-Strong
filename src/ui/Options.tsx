import { Icon, Section, useAction, useApp } from './kit'
import { COLORS, applyColor } from './look'
import { install, installed, isAndroid, isApple, useInstallPrompt } from './install'

export function ColorChoice() {
  const { api, me, reloadMe } = useApp()
  const { busy, run } = useAction()
  const now = me.info.color ?? 'green'
  return <Section title="App color"><div className="swatches" role="radiogroup" aria-label="App color">
    {COLORS.map(([id, name, hex]) => <button key={id} role="radio" aria-checked={id === now} disabled={busy} onClick={async () => {
      applyColor(id)
      if (!await run(async () => { await api.saveColor(me, id); await reloadMe() })) applyColor(now)
    }}><i style={{ background: hex }}><Icon name="check" /></i>{name}</button>)}</div></Section>
}

/** Puts the app on a home screen or desktop. Shows nothing once it is installed. */
export function Install() {
  const prompt = useInstallPrompt()
  if (__DEMO__ || installed) return null
  return <Section title="Get the app"><div className="card stack">
    {prompt ? <><p>Add it to this device so it opens like any other app.</p><button className="btn main full" onClick={() => void install()}>Install the app</button></>
      : isApple ? <><p>Open this page in Safari, then:</p><ol style={{ margin: 0, paddingInlineStart: 22 }}><li>Tap the Share button. If you do not see it, tap the three dots first.</li><li>Tap “Add to Home Screen”.</li><li>Leave “Open as Web App” on, then tap Add.</li></ol><p className="soft">You will sign in once more the first time you open it from your home screen.</p></>
        : isAndroid ? <p>Open this page in Chrome, tap the three dots, then “Add to Home screen” and “Install”.</p>
          : <p>In Chrome, open the three-dot menu, then “Cast, save, and share”, then “Install page as app”. In Safari on a Mac, choose File, then “Add to Dock”.</p>}
  </div></Section>
}
