/* global self, caches, fetch, Request, Response, URL, PRECACHE, REVISION */

// Prefix with the full scope and an unambiguous separator: never touch another app's caches.
const scope = new URL(self.registration.scope)
const prefix = `island-post-precache|${encodeURIComponent(scope.href)}|`
const name = prefix + REVISION
const shell = new URL('index.html', scope).href
const urls = new Set(PRECACHE.map(file => new URL(file, scope).href))

async function precache() {
  const cache = await caches.open(name)
  try {
    await Promise.all([...urls].map(async url => {
      const request = new Request(url, { credentials: 'omit', redirect: 'error', cache: 'reload' })
      const response = await fetch(request)
      if (!response.ok || response.url !== url || response.type !== 'basic') {
        throw new Error(`Invalid precache response for ${url}`)
      }
      // A host's HTML fallback is not the requested static file.
      const contentType = response.headers.get('content-type')?.toLowerCase() ?? ''
      if (url !== shell && contentType.startsWith('text/html')) {
        throw new Error(`Unexpected HTML while precaching ${url}`)
      }
      await cache.put(url, response)
    }))
  } catch (error) {
    await caches.delete(name)
    throw error
  }
}

self.addEventListener('install', event => {
  // Do not skip waiting: keep the current shell/asset version intact for open lessons.
  event.waitUntil(precache())
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys
      .filter(key => key.startsWith(prefix) && key !== name)
      .map(key => caches.delete(key)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET' || request.headers.has('authorization')) return
  const url = new URL(request.url)
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return

  // The app has no path routes. Only the canonical start page and index.html use the shell.
  if (request.mode === 'navigate') {
    if (url.pathname !== scope.pathname && url.pathname !== new URL(shell).pathname) return
    event.respondWith((async () => {
      const cached = await caches.match(shell, { cacheName: name })
      if (cached) return cached
      try {
        return await fetch(request)
      } catch {
        return new Response('Нет сети. Откройте «Почту островов ветра» с интернетом, чтобы снова сохранить уроки.', {
          status: 503,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        })
      }
    })())
    return
  }

  if (!urls.has(url.href) || request.headers.has('range')) return
  event.respondWith((async () => {
    const cached = await caches.match(url.href, { cacheName: name })
    return cached ?? fetch(request)
  })())
})
