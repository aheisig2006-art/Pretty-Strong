import { useEffect, useState } from 'react'

const KEY = 'training:alerts'
export interface Alerts { sound: boolean; vibrate: boolean }
export const getAlerts = (): Alerts => { try { return { sound: true, vibrate: true, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') } } catch { return { sound: true, vibrate: true } } }
export const setAlerts = (a: Alerts) => { try { localStorage.setItem(KEY, JSON.stringify(a)) } catch { /* blocked */ } }

let audio: AudioContext | null = null
/** Phones only allow sound that was set up during a tap, so call this from one. */
export function wakeSound() { try { audio ??= new AudioContext(); void audio.resume() } catch { /* no sound here */ } }
function beep() {
  if (!audio) return
  for (const at of [0, 0.25]) {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + at
    o.frequency.value = 740; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2)
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.22)
  }
}

interface Timer { total: number; endsAt: number; pausedLeft: number | null; rang: boolean }

/** Counts by the clock, so it stays right when the phone sleeps or the app is in the background. */
export function useRestTimer() {
  const [t, setT] = useState<Timer | null>(null)
  const [, tick] = useState(0)
  useEffect(() => {
    if (!t || t.pausedLeft !== null) return
    const id = setInterval(() => {
      tick(n => n + 1)
      if (!t.rang && Date.now() >= t.endsAt) {
        const a = getAlerts()
        if (a.sound) beep()
        if (a.vibrate) navigator.vibrate?.([200, 100, 200])
        setT({ ...t, rang: true })
      }
    }, 250)
    return () => clearInterval(id)
  }, [t])
  const left = t ? Math.max(0, Math.ceil((t.pausedLeft ?? t.endsAt - Date.now()) / 1000)) : 0
  const run = (secs: number, total = secs): Timer => ({ total, endsAt: Date.now() + secs * 1000, pausedLeft: null, rang: false })
  return {
    active: !!t, left, total: t?.total ?? 0, paused: t?.pausedLeft != null,
    start: (secs: number) => { wakeSound(); setT(run(secs)) },
    toggle: () => setT(x => x && (x.pausedLeft === null ? { ...x, pausedLeft: Math.max(0, x.endsAt - Date.now()) } : run(x.pausedLeft / 1000, x.total))),
    add: (secs: number) => setT(x => x && (x.pausedLeft !== null ? { ...x, pausedLeft: x.pausedLeft + secs * 1000, total: x.total + secs } : run(Math.max(0, (x.endsAt - Date.now()) / 1000) + secs, x.total + secs))),
    reset: () => setT(x => x && run(x.total)),
    clear: () => setT(null),
  }
}
