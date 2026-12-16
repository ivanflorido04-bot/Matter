/*
 * Service Worker — experiencia offline básica y segura.
 *
 * - Páginas (navegación): primero la red; si no hay conexión, la última versión guardada.
 *   Así nunca se sirve una versión antigua de la app cuando hay internet.
 * - Archivos de /assets/ (JS y CSS con hash en el nombre): primero la caché. Su nombre
 *   cambia en cada versión, así que nunca quedan desactualizados.
 * - Iconos y manifest: se sirven de caché y se actualizan en segundo plano.
 * - Solo peticiones GET del propio sitio. Nunca toca otros dominios (p. ej. Supabase).
 * - Los datos (tareas, hábitos, rachas) están en localStorage: el Service Worker no los
 *   lee ni los modifica, así que no hay riesgo de perder información.
 */
const VERSION = 'v3'
const CACHE = `todo-app-${VERSION}`
const SCOPE = self.registration.scope
const INDEX = new URL('index.html', SCOPE).href
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'logo.png', 'favicon-32.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'].map(
  (p) => new URL(p, SCOPE).href,
)

// Rutas de /assets/ que usa un index.html
const assetsIn = (html) => [...html.matchAll(/(?:src|href)="([^"]*\/assets\/[^"]+)"/g)].map((m) => new URL(m[1], SCOPE).href)

// Todos los archivos de una versión: los del index.html y los que se cargan después
// (secciones y librerías que se descargan bajo demanda), siguiendo las referencias del JS.
async function versionAssets(html) {
  const found = new Set(assetsIn(html))
  const queue = [...found].filter((u) => u.endsWith('.js'))
  const cache = await caches.open(CACHE)
  while (queue.length) {
    const url = queue.shift()
    let text = ''
    try {
      const res = (await cache.match(url)) ?? (await fetch(url))
      text = res.ok ? await res.clone().text() : ''
    } catch {
      continue
    }
    for (const m of text.matchAll(/["'`](\.\/|assets\/)([\w.-]+\.(?:js|css))["'`]/g)) {
      const ref = m[1] === './' ? new URL(m[2], url).href : new URL(m[1] + m[2], SCOPE).href
      if (!found.has(ref)) {
        found.add(ref)
        if (ref.endsWith('.js')) queue.push(ref)
      }
    }
  }
  return [...found]
}

async function precache() {
  const cache = await caches.open(CACHE)
  await cache.addAll(CORE)
  // Guarda también el JS y CSS de la versión actual (incluidas las secciones que se cargan
  // bajo demanda) para poder usar toda la app sin conexión
  const res = await cache.match(INDEX)
  if (res) await cache.addAll(await versionAssets(await res.text()))
}

// Borra de la caché los /assets/ que ya no usa la versión actual
async function pruneAssets(html) {
  const keep = new Set(await versionAssets(html))
  const cache = await caches.open(CACHE)
  for (const req of await cache.keys()) {
    if (req.url.includes('/assets/') && !keep.has(req.url)) await cache.delete(req)
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys()
      await Promise.all(names.filter((n) => n.startsWith('todo-app-') && n !== CACHE).map((n) => caches.delete(n)))
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  // Navegación: red primero, caché si no hay conexión
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(request)
          if (fresh.ok) {
            const copy = fresh.clone()
            event.waitUntil(
              (async () => {
                const cache = await caches.open(CACHE)
                await cache.put(INDEX, copy.clone())
                await pruneAssets(await copy.text())
              })(),
            )
          }
          return fresh
        } catch {
          const cached = await caches.match(INDEX)
          return cached ?? new Response('Sin conexión', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
        }
      })(),
    )
    return
  }

  // JS/CSS con hash: caché primero (son inmutables)
  if (url.pathname.includes('/assets/')) {
    event.respondWith(
      (async () => {
        const cached = await caches.match(request)
        if (cached) return cached
        const res = await fetch(request)
        if (res.ok) {
          const cache = await caches.open(CACHE)
          cache.put(request, res.clone())
        }
        return res
      })(),
    )
    return
  }

  // Resto de archivos estáticos (iconos, manifest): caché y actualización en segundo plano
  if (/\.(png|svg|ico|webmanifest|json|woff2?)$/.test(url.pathname)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE)
        const cached = await cache.match(request)
        const network = fetch(request)
          .then((res) => {
            if (res.ok) cache.put(request, res.clone())
            return res
          })
          .catch(() => cached)
        return cached ?? network
      })(),
    )
  }
})
