// Built into dist/sw.js by vite.config.ts, which fills in the two placeholders.
// Every GitHub Pages site on one account shares an origin, so this worker
// touches only its own folder and only caches that carry its own prefix.
const PREFIX = 'cubelab-trainer-'
const CACHE = PREFIX + __VERSION__
const FILES = __FILES__
const scope = new URL(self.registration.scope)

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(new URL(f, scope), { cache: 'reload' })))))
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

// A new version waits until the user agrees to reload.
self.addEventListener('message', (e) => {
  if (e.data === 'update') self.skipWaiting()
})

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return
  const path = url.pathname.slice(scope.pathname.length)
  const file = path === '' ? 'index.html' : path
  if (!FILES.includes(file)) return
  e.respondWith(
    caches.open(CACHE)
      .then((c) => c.match(new URL(file, scope), { ignoreVary: true }))
      .then((hit) => hit ?? fetch(e.request)),
  )
})
