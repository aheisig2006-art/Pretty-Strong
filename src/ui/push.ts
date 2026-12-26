import { useEffect, useState } from 'react'
import type { Api } from '../api/client'
import { installed, isApple } from './install'

const KEY = 'pretty-strong-push'
/** The address Firebase gave this device, and when it was last confirmed. */
const saved = (): { token: string; at: number } | null => { try { return JSON.parse(localStorage.getItem(KEY) ?? 'null') } catch { return null } }

export type PushState = 'on' | 'off' | 'blocked' | 'install' | 'none'
export function pushState(): PushState {
  if (__DEMO__ || !import.meta.env.PROD) return 'none'
  // iPhones only allow notifications for apps on the home screen.
  if (isApple && !installed) return 'install'
  if (!('Notification' in window && 'PushManager' in window && 'serviceWorker' in navigator)) return 'none'
  if (Notification.permission === 'denied') return 'blocked'
  return Notification.permission === 'granted' && saved() ? 'on' : 'off'
}

async function register(api: Api) {
  const { pushToken } = await import('../api/firebase')
  const token = await pushToken(), old = saved()?.token
  await api.addDevice(token, old === token ? undefined : old)
  localStorage.setItem(KEY, JSON.stringify({ token, at: Date.now() }))
}

/** Has to start from a tap, because the browser asks for permission. */
export async function turnOnPush(api: Api) {
  if (await Notification.requestPermission() !== 'granted') throw new Error('Notifications were not allowed.')
  try { await register(api) } catch (e) { console.warn(e); throw new Error('This browser did not allow it. Try again, or use Chrome.') }
}

/** Also runs at sign-out, so the next person on this device does not get someone else's news. */
export async function turnOffPush(api: Api) {
  const s = saved()
  if (!s) return
  await api.removeDevice(s.token)
  localStorage.removeItem(KEY)
  await import('../api/firebase').then(m => m.dropPushToken()).catch(() => {})
}

/** Browsers sometimes change a device's address, so it is checked once a day. */
export function useKeepPush(api: Api) {
  useEffect(() => { if (pushState() === 'on' && Date.now() - saved()!.at > 864e5) void register(api).catch(() => {}) }, [api])
}

export function usePushState() {
  const [state, set] = useState(pushState)
  return [state, () => set(pushState())] as const
}
