const CACHE_NAME = 'checklist-viaggi-v22';
const APP_FILES = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];
const INDEX_URL = new URL('index.html', self.registration.scope).href;

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys
        .filter(key => key.startsWith('checklist-viaggi-') && key !== CACHE_NAME)
        .map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Le pagine HTML vengono sempre richieste alla rete senza riutilizzare
  // la cache HTTP; la copia locale serve solo se il dispositivo è offline.
  if (event.request.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname === new URL(self.registration.scope).pathname) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const freshRequest = new Request(event.request, { cache: 'no-store' });
        const response = await fetch(freshRequest);
        if (response && response.ok) {
          await cache.put(INDEX_URL, response.clone());
          return response;
        }
      } catch (e) { /* offline: usa la pagina salvata */ }
      return (await cache.match(INDEX_URL)) || (await cache.match('./')) || Response.error();
    })());
    return;
  }

  event.respondWith((async () => {
    const cached = await caches.match(event.request);
    if (cached) return cached;
    const response = await fetch(event.request);
    if (response && response.ok) {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(event.request, response.clone());
    }
    return response;
  })());
});
