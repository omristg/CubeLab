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

// Other apps on this origin may delete caches that are not theirs. The page asks
// for a check on every start, and a missing file is downloaded again.
async function repair() {
  const cache = await caches.open(CACHE)
  const urls = FILES.map((f) => new URL(f, scope).href)
  const have = new Set((await cache.keys()).map((r) => r.url))
  const missing = urls.filter((u) => !have.has(u))
  if (missing.length) await cache.addAll(missing.map((u) => new Request(u, { cache: 'reload' })))
}

// A new version waits until the page asks for it: at start, or when the user agrees to reload.
self.addEventListener('message', (e) => {
  if (e.data === 'update') self.skipWaiting()
  if (e.data === 'repair') e.waitUntil(repair().catch(() => {}))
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
