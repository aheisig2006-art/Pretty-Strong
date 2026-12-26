import { useSyncExternalStore } from 'react'

/** Chrome and Edge hand the page an install prompt it can show later. Safari has no such thing. */
interface InstallPrompt extends Event { prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }> }

let waiting: InstallPrompt | null = null
const listeners = new Set<() => void>()
const change = (p: InstallPrompt | null) => { waiting = p; listeners.forEach(f => f()) }
// Phones may also show the browser's own install message, so it is not held back there. Computers have a button in the address bar anyway.
addEventListener('beforeinstallprompt', e => { if (!isAndroid) e.preventDefault(); change(e as InstallPrompt) })
addEventListener('appinstalled', () => change(null))

export const useInstallPrompt = () => useSyncExternalStore(f => { listeners.add(f); return () => { listeners.delete(f) } }, () => waiting)
/** A prompt can be shown once. The browser sends a new one if the person says no. */
export async function install() { const p = waiting; if (p) { change(null); await p.prompt() } }

export const installed = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
const ua = navigator.userAgent
// iPads say they are Macs, but Macs have no touch screen.
export const isApple = /iPhone|iPad|iPod/.test(ua) || (ua.includes('Mac') && navigator.maxTouchPoints > 1)
export const isAndroid = /Android/.test(ua)
export const isWindows = /Windows/.test(ua)
export const isBrave = 'brave' in navigator
export const isFirefox = /Firefox\//.test(ua)
export const isEdge = /Edg\//.test(ua)
/** Every Chrome-like browser says "Safari" too, so it only counts without "Chrome". */
export const isMacSafari = !isApple && ua.includes('Mac') && /Version\/.*Safari/.test(ua) && !/Chrome/.test(ua)
/** Plain Chrome on Android. The others there add their own name. */
export const isAndroidChrome = isAndroid && !isBrave && /Chrome\/[\d.]+ Mobile Safari\/[\d.]+$|Chrome\/[\d.]+ Safari\/[\d.]+$/.test(ua) && !/SamsungBrowser|; wv\)/.test(ua)
/** Android understands this address as "open the same page in Chrome". */
export const chromeLink = () => `intent://${location.host}${location.pathname}${location.search}#Intent;scheme=https;package=com.android.chrome;end`
