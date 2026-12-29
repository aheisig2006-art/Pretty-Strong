import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createApi } from './api/client'
import type { Store } from './api/store'
import type { Me } from './api/types'
import { localDay } from './training/strength'
import { Ctx, Icon, Wait, go, message, useApp, useRoute } from './ui/kit'
import { AthleteApp } from './athlete/AthleteApp'
import { applyColor } from './ui/look'
import { Mark, Wordmark } from './ui/Logo'
import { InstallPopup, PushPopup } from './ui/Options'
import { UpdatePopup } from './ui/Update'
import { turnOffPush, useKeepPush } from './ui/push'
import { Bell, NoticesPage, useNotices } from './ui/Notices'
import { Onboarding } from './athlete/Onboarding'
import { CoachApp } from './coach/CoachApp'

const ATHLETE_TABS = [['today', 'Today'], ['training', 'Training'], ['progress', 'Progress'], ['recovery', 'Recovery'], ['profile', 'Profile']]
const COACH_TABS = [['athletes', 'Athletes'], ['programs', 'Programs'], ['settings', 'Settings']]
const COACH_SCREENS = ['athletes', 'athlete', 'programs', 'program', 'settings', 'edit', 'copy', 'weights']

const SIDE = 'pretty-strong-side'
/** A coach who also trains comes back to whichever side they used last. */
const lastSide = () => { try { return localStorage.getItem(SIDE) } catch { return null } }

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
  useEffect(() => { if (me) api.refreshCycle(me, today) }, [api, me, today])
  useKeepPush(api)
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
  // Notices belong to both sides, so a coach stays on the coach side while reading them.
  // A coach who looked at their own training but never set it up still starts on the coach side.
  const trains = lastSide() === 'train' && me.onboarded
  const coaching = canCoach && (COACH_SCREENS.includes(screen) || (!route && !trains) || screen === 'join' || (screen === 'notices' && !trains))
  const leave = async () => { try { await turnOffPush(api).catch(() => {}); await signOut() } catch (e) { say(message(e)) } }
  const state = { api, me, reloadMe, say, signOut: leave, today }

  return <Ctx.Provider value={state}><Screens {...{ route, screen, coaching, canCoach, online, pending, toast, suggestedName }} /></Ctx.Provider>
}

function Screens({ route, screen, coaching, canCoach, online, pending, toast, suggestedName }: { route: string; screen: string; coaching: boolean; canCoach: boolean; online: boolean; pending: number; toast: string; suggestedName: string }) {
  const { me } = useApp()
  const settled = coaching || me.onboarded
  useEffect(() => { if (screen && screen !== 'join' && screen !== 'notices') try { localStorage.setItem(SIDE, coaching ? 'coach' : 'train') } catch { /* storage blocked: coaches start on the coach side */ } }, [screen, coaching])
  const { list, unread } = useNotices(settled)
  const header = <header className="top"><div className="in"><span className="row grow"><Mark size={22} /><Wordmark /></span>
      {!online ? <span className="small">Offline. Still saving.</span> : pending > 0 && <span className="small">Saving…</span>}
      {canCoach && !coaching && <button onClick={() => go('athletes')}>Coaching</button>}
      {settled && <Bell unread={unread} />}</div></header>
  if (!settled) return <>{header}<Onboarding suggestedName={suggestedName} />{toast && <div className="toast" role="status">{toast}</div>}</>
  const tabs = coaching ? COACH_TABS : ATHLETE_TABS
  const current = { athlete: 'athletes', edit: 'athletes', program: 'programs', copy: 'programs', weights: 'athletes', workout: 'today', view: 'training', plan: 'training', change: 'training', join: tabs[0][0], '': tabs[0][0] }[screen] ?? screen
  const full = screen === 'workout'
  return (
    <>
      {header}
      {screen === 'notices' ? <NoticesPage list={list} /> : coaching ? <CoachApp route={!route || screen === 'join' ? 'athletes' : route} /> : <AthleteApp route={route || 'today'} />}
      {!full && <nav className="nav" aria-label="Main"><div className="in">{tabs.map(([id, text]) => <a key={id} href={'#' + id} onClick={() => window.scrollTo(0, 0)} aria-current={current === id ? 'page' : undefined}><Icon name={id} />{text}</a>)}</div></nav>}
      <UpdatePopup screen={screen} />
      {!full && <InstallPopup />}
      {!full && <PushPopup />}
      {toast && <div className="toast" role="status">{toast}</div>}
    </>
  )
}
