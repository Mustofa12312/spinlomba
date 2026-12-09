const CACHE_NAME = 'panyeppen-offline-v2';
const MANIFEST_URL = new URL('sw-precache-manifest.json', self.registration.scope).href;

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const cache = await caches.open(CACHE_NAME);
        const res = await fetch(MANIFEST_URL, { cache: 'no-store' });
        if (res.ok) {
          const urls = await res.json();
          if (Array.isArray(urls) && urls.length > 0) {
            await cache.addAll(urls);
          }
        }
      } catch {
        // Abaikan jika manifest belum tersedia (misalnya mode dev)
      }
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const networkRes = await fetch(request);
          const cache = await caches.open(CACHE_NAME);
          cache.put(request, networkRes.clone()).catch(() => {});
          return networkRes;
        } catch {
          const cachedIndex =
            (await caches.match('/index.html', { ignoreSearch: true })) ||
            (await caches.match('./index.html', { ignoreSearch: true })) ||
            (await caches.match('/', { ignoreSearch: true }));
          if (cachedIndex) return cachedIndex;
          throw new Error('Halaman offline belum tersimpan di cache.');
        }
      })()
    );
    return;
  }

  event.respondWith(
    (async () => {
      const cached = await caches.match(request, { ignoreSearch: true });
      if (cached) return cached;

      const networkRes = await fetch(request);
      if (networkRes && networkRes.status === 200 && networkRes.type === 'basic') {
        const cache = await caches.open(CACHE_NAME);
        cache.put(request, networkRes.clone()).catch(() => {});
      }
      return networkRes;
    })()
  );
});
