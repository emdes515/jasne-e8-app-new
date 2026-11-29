const CACHE_PREFIX = 'jasne-e8-static-';
const STATIC_CACHE = `${CACHE_PREFIX}v2`;
const STATIC_DESTINATIONS = new Set(['font', 'image', 'script', 'style']);

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter((name) => name.startsWith(CACHE_PREFIX) && name !== STATIC_CACHE)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (request.method !== 'GET' || url.origin !== self.location.origin ||
      /^\/(?:api|__)(?:\/|$)/i.test(url.pathname) ||
      request.headers.has('Authorization') || request.headers.has('Range')) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(offlinePage));
    return;
  }

  if (!url.search && STATIC_DESTINATIONS.has(request.destination) &&
      (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/'))) {
    event.respondWith(serveStaticAsset(request));
  }
});

async function serveStaticAsset(request) {
  const cache = await caches.open(STATIC_CACHE).catch(() => undefined);
  const cached = await cache?.match(request).catch(() => undefined);
  if (cached) return cached;

  const response = await fetch(request);
  const cacheControl = response.headers.get('Cache-Control') ?? '';
  if (cache && response.status === 200 && response.type === 'basic' &&
      !response.redirected && !/\b(?:no-store|private)\b/i.test(cacheControl)) {
    await cache.put(request, response.clone()).catch(() => {});
  }
  return response;
}

function offlinePage() {
  return new Response(`<!doctype html>
<html lang="pl">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>JASNE E8 | Brak połączenia</title>
<main>
  <h1>Brak połączenia z internetem</h1>
  <p>Sprawdź połączenie i odśwież stronę, aby wrócić do JASNE E8.</p>
</main>
</html>`, {
    status: 503,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}
