// Keeps a copy of the app itself, so it opens without signal. Training data is handled by Firestore, not here.
const CACHE = 'training-and-coaching-2'
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('training-and-coaching-') && k !== CACHE) await caches.delete(k)
  await self.clients.claim()
})()))
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return
  if (e.request.cache === 'no-store') return // the app asking whether there is a new version
  const hashed = url.pathname.includes('/assets/') // these names change whenever their contents do
  e.respondWith((async () => {
    const cache = await caches.open(CACHE)
    const saved = await cache.match(e.request, { ignoreSearch: true })
    if (hashed && saved) return saved
    try {
      const fresh = await (hashed ? fetch(e.request) : fetch(e.request, { cache: 'no-cache' })) // never an old page the browser kept
      if (fresh.ok) await cache.put(e.request, fresh.clone())
      return fresh
    } catch (err) { if (saved) return saved; throw err }
  })())
})

// Notifications. iPhones require that every one that arrives is shown.
self.addEventListener('push', e => {
  let d = {}
  try { d = e.data.json().data ?? {} } catch { /* shown without details */ }
  e.waitUntil(self.registration.showNotification(d.title || 'Pretty Strong', { body: d.body || '', tag: d.tag || undefined, icon: './icon-192.png', data: { screen: d.screen || 'notices' } }))
})
self.addEventListener('notificationclick', e => {
  e.notification.close()
  const url = new URL('./#' + encodeURIComponent(e.notification.data?.screen ?? 'notices'), self.registration.scope).href
  e.waitUntil((async () => {
    const open = (await self.clients.matchAll({ type: 'window' })).find(c => c.url.startsWith(self.registration.scope) && !c.url.includes('/demo/'))
    if (!open) return self.clients.openWindow(url)
    await open.focus()
    return open.navigate(url)
  })())
})
