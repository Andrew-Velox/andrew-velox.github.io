// GitHub Pages lets browsers keep files for only 10 minutes. This keeps them for longer.
// Pages themselves are never cached here, so a new deploy shows up straight away.
// To switch it off later, replace this file with one that calls self.registration.unregister().
const BUILD = 'build-v1'; // /_next/static: the name changes whenever the contents do
const IMAGES = 'images-v1';
const MAX_BUILD_FILES = 120; // old deploys' files are dropped, oldest first

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) if (key !== BUILD && key !== IMAGES) await caches.delete(key);
      await self.clients.claim();
    })(),
  );
});

async function fromCacheFirst(request) {
  const cache = await caches.open(BUILD);
  const kept = await cache.match(request);
  if (kept) return kept;
  const response = await fetch(request);
  if (response.ok) {
    await cache.put(request, response.clone());
    const keys = await cache.keys();
    await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_BUILD_FILES)).map((key) => cache.delete(key)));
  }
  return response;
}

// Answer from the cache at once, and fetch a fresh copy for next time
async function fromCacheThenRefresh(event) {
  const cache = await caches.open(IMAGES);
  const kept = await cache.match(event.request);
  const fresh = fetch(event.request).then(async (response) => {
    if (response.status === 200) await cache.put(event.request, response.clone());
    return response;
  });
  if (!kept) return fresh;
  event.waitUntil(fresh.catch(() => {}));
  return kept;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || request.headers.has('range')) return;
  if (url.pathname.startsWith('/_next/static/')) event.respondWith(fromCacheFirst(request));
  else if (url.pathname.startsWith('/images/')) event.respondWith(fromCacheThenRefresh(event));
});
