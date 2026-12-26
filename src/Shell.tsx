import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createApi } from './api/client'
import type { Store } from './api/store'
import type { Me } from './api/types'
import { localDay } from './training/strength'
import { Ctx, Icon, Wait, go, message, useRoute } from './ui/kit'
import { AthleteApp } from './athlete/AthleteApp'
import { applyColor } from './ui/look'
import { Mark, Wordmark } from './ui/Logo'
import { InstallPopup } from './ui/Options'
import { Onboarding } from './athlete/Onboarding'
import { CoachApp } from './coach/CoachApp'

const ATHLETE_TABS = [['today', 'Today'], ['training', 'Training'], ['progress', 'Progress'], ['recovery', 'Recovery'], ['profile', 'Profile']]
const COACH_TABS = [['athletes', 'Athletes'], ['programs', 'Programs'], ['settings', 'Settings']]
const COACH_SCREENS = ['athletes', 'athlete', 'programs', 'program', 'settings', 'edit']

/** The signed-in app: loads who this is, then shows the coach or athlete side. */
export function Shell({ store, suggestedName, signOut }: { store: Store; suggestedName: string; signOut: () => void | Promise<void> }) {
  const api = useMemo(() => createApi(store), [store])
  const route = useRoute()
  const [me, setMe] = useState<Me>(), [error, setError] = useState<string>()
  const [toast, setToast] = useState(''), [pending, setPending] = useState(0), [online, setOnline] = useState(navigator.onLine)
  const [today, setToday] = useState(() => localDay(new Date()))
  const timer = useRef(0)
  const say = useCallback((t: string) => { setToast(t); clearTimeout(timer.current); timer.current = window.setTimeout(() => setToast(''), 4500) }, [])
  const reloadMe = useCallback(async () => { try { setMe(await api.me()) } catch (e) { setError(message(e)) } }, [api])
  useEffect(() => { void reloadMe() }, [reloadMe])
  useEffect(() => { if (me) applyColor(me.info.color) }, [me])
  useEffect(() => api.onPending(setPending), [api])
  useEffect(() => api.onSaveError(e => say(`That did not save. ${message(e)}`)), [api, say])
  useEffect(() => {
    const f = () => { setOnline(navigator.onLine); setToday(localDay(new Date())) }
    const events = ['online', 'offline', 'focus']
    events.forEach(e => addEventListener(e, f)); document.addEventListener('visibilitychange', f)
    return () => { events.forEach(e => removeEventListener(e, f)); document.removeEventListener('visibilitychange', f) }
  }, [])

  if (!me) return <Wait error={error} />
  const canCoach = me.isCoach || me.isOwner
  const screen = route.split('-')[0]
  const coaching = canCoach && (COACH_SCREENS.includes(screen) || !route || screen === 'join')
  const leave = async () => { try { await signOut() } catch (e) { say(message(e)) } }
  const state = { api, me, reloadMe, say, signOut: leave, today }

  const header = <header className="top"><div className="in"><span className="row grow"><Mark size={22} /><Wordmark /></span>
      {!online ? <span className="small">Offline. Still saving.</span> : pending > 0 && <span className="small">Saving…</span>}
      {canCoach && !coaching && <button onClick={() => go('athletes')}>Coaching</button>}</div></header>
  if (!coaching && !me.onboarded) return (
    <Ctx.Provider value={state}>{header}
      <Onboarding suggestedName={suggestedName} />{toast && <div className="toast" role="status">{toast}</div>}</Ctx.Provider>
  )
  const tabs = coaching ? COACH_TABS : ATHLETE_TABS
  const current = { athlete: 'athletes', edit: 'athletes', program: 'programs', workout: 'today', view: 'training', join: tabs[0][0], '': tabs[0][0] }[screen] ?? screen
  const full = screen === 'workout'
  return (
    <Ctx.Provider value={state}>
      {header}
      {coaching ? <CoachApp route={!route || screen === 'join' ? 'athletes' : route} /> : <AthleteApp route={route || 'today'} />}
      {!full && <nav className="nav" aria-label="Main"><div className="in">{tabs.map(([id, text]) => <a key={id} href={'#' + id} onClick={() => window.scrollTo(0, 0)} aria-current={current === id ? 'page' : undefined}><Icon name={id} />{text}</a>)}</div></nav>}
      {!full && <InstallPopup />}
      {toast && <div className="toast" role="status">{toast}</div>}
    </Ctx.Provider>
  )
}
