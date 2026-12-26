// Keeps a copy of the app itself, so it opens without signal. Training data is handled by Firestore, not here.
const CACHE = 'training-and-coaching-1'
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('training-and-coaching-') && k !== CACHE) await caches.delete(k)
  await self.clients.claim()
})()))
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return
  const hashed = url.pathname.includes('/assets/') // these names change whenever their contents do
  e.respondWith((async () => {
    const cache = await caches.open(CACHE)
    const saved = await cache.match(e.request, { ignoreSearch: true })
    if (hashed && saved) return saved
    try {
      const fresh = await fetch(e.request)
      if (fresh.ok) await cache.put(e.request, fresh.clone())
      return fresh
    } catch (err) { if (saved) return saved; throw err }
  })())
})
