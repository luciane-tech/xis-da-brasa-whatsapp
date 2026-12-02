const version = 'brasa-whatsapp-v1'
const catalogSnapshot = '/offline-catalog-snapshot'
const publicAssets = [
  '/offline.html', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png',
  '/hero.webp'
]
self.addEventListener('install', event => {
  event.waitUntil(caches.open(version).then(cache => cache.addAll(publicAssets)))
})
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys.filter(key => key.startsWith('brasa-') && key !== version).map(key => caches.delete(key)))
    await self.clients.claim()
  })())
})
self.addEventListener('fetch', event => {
  const req = event.request
  const url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== self.location.origin) return
  if (url.pathname === '/' && req.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(version)
      try {
        const response = await fetch(req)
        if (response.ok && response.headers.get('content-type')?.includes('text/html')) {
          await cache.put(catalogSnapshot, response.clone()).catch(() => {})
        }
        return response
      } catch {
        return (await cache.match(catalogSnapshot)) ?? (await cache.match('/offline.html'))
      }
    })())
    return
  }
  if (req.destination === 'image' && !publicAssets.includes(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(version)
      try {
        const response = await fetch(req)
        if (response.ok) await cache.put(req, response.clone()).catch(() => {})
        return response
      } catch {
        return (await cache.match(req)) ?? Response.error()
      }
    })())
    return
  }
  if (!url.pathname.startsWith('/_next/static/') && !publicAssets.includes(url.pathname)) return
  event.respondWith(caches.open(version).then(async cache => {
    const cached = await cache.match(req)
    if (cached) return cached
    const response = await fetch(req)
    if (response.ok && (publicAssets.includes(url.pathname) || response.headers.get('cache-control')?.includes('immutable'))) await cache.put(req, response.clone()).catch(() => {})
    return response
  }))
})
