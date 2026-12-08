/* PMKN 파일을 수정해서 다시 올릴 때는 이 버전 문자열을 바꿔야 폰에 새 버전이 반영됨 */
const CACHE_NAME = 'qr-scanner-v4';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './pako.min.js',
  './jsQR.js',
  './icon-192.png',
  './icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.filter((name) => name !== CACHE_NAME).map((name) => caches.delete(name))))
      .then(() => self.clients.claim())
  );
});

/* NOTE 캐시 우선 + 뒤에서 조용히 최신본 갱신 — 인터넷이 없어도 열리고, 있으면 다음 실행 때 최신본 */
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(event.request, { ignoreSearch: true });
      const refresh = fetch(event.request)
        .then((response) => {
          if (response && response.ok && new URL(event.request.url).origin === self.location.origin) {
            cache.put(event.request, response.clone());
          }
          return response;
        })
        .catch(() => cached);
      return cached || refresh;
    })
  );
});
