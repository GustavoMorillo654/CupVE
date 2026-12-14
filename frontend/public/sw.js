const CACHE = 'cupve-v1';
// Module scripts are requested with an Origin header; don't let `Vary: Origin` hide cached copies.
const MATCH = { ignoreVary: true };

self.addEventListener('install', (event) => {
  self.skipWaiting();
  // Precache the shell and the build assets it references, so the app boots offline after one visit.
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const response = await fetch('/');
      const html = await response.clone().text();
      await cache.put('/', response);
      const assets = [...new Set(html.match(/\/assets\/[^"'\s)]+/g) || [])];
      await cache.addAll(assets);
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const putInCache = async (request, response) => {
  if (response.ok) {
    const cache = await caches.open(CACHE);
    await cache.put(request, response.clone());
  }
  return response;
};

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  // Rates are kept by the app itself in localStorage; never cache the API here.
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => putInCache('/', response))
        .catch(() => caches.match('/', MATCH))
    );
    return;
  }

  // Hashed build assets never change: cache first.
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(request, MATCH).then((cached) => cached || fetch(request).then((r) => putInCache(request, r)))
    );
    return;
  }

  // Icons, manifest, etc.: serve cached copy and refresh it in the background.
  event.respondWith(
    caches.match(request, MATCH).then((cached) => {
      const network = fetch(request).then((r) => putInCache(request, r));
      if (!cached) return network;
      network.catch(() => undefined);
      return cached;
    })
  );
});
