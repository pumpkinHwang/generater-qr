/* PMKN 파일을 수정해서 다시 올릴 때는 이 버전 문자열을 바꿔야 폰에 새 버전이 반영됨 */
const CACHE_NAME = 'qr-scanner-v5';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './pako.min.js',
  './jsQR.js',
  './icon-192.png',
  './icon-512.png',
];

/* NOTE 설치할 때 브라우저 HTTP 캐시(GitHub Pages 10분 캐시)를 건너뛰고 최신본을 받아 저장 */
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.all(
          ASSETS.map((url) => {
            const request = new Request(new URL(url, self.registration.scope).href, { cache: 'no-cache' });
            return fetch(request).then((response) => {
              if (!response || !response.ok) throw new Error('install fetch failed: ' + url);
              return cache.put(request, response);
            });
          })
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.filter((name) => name !== CACHE_NAME).map((name) => caches.delete(name))))
      .then(() => self.clients.claim())
  );
});

/* HTML(페이지 이동) 요청인지 판별 — 이 요청들만 Network-first */
function isPageRequest(request) {
  if (request.mode === 'navigate') return true;
  if (request.destination === 'document') return true;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return false;
  return url.pathname.endsWith('/') || url.pathname.endsWith('/index.html');
}

/* NOTE HTML: 온라인일 때 항상 최신본 먼저 (HTTP 캐시도 건너뜀) — 실패/오프라인일 때만 캐시 폴백 */
async function networkFirst(event) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(event.request, { cache: 'no-cache' });
    if (response && response.ok) {
      cache.put(event.request, response.clone());
      return response;
    }
    const cached = await cache.match(event.request, { ignoreSearch: true });
    return cached || response;
  } catch (error) {
    const cached = await cache.match(event.request, { ignoreSearch: true });
    if (cached) return cached;
    throw error;
  }
}

/* NOTE 그 밖의 정적 파일(jsQR.js, pako.min.js, 아이콘 등)은 캐시 우선 + 뒤에서 조용히 최신본 갱신 — 오프라인 동작 보장 */
async function cacheFirst(event) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(event.request, { ignoreSearch: true });
  const refresh = fetch(event.request, { cache: 'no-cache' })
    .then((response) => {
      if (response && response.ok && new URL(event.request.url).origin === self.location.origin) {
        cache.put(event.request, response.clone());
      }
      return response;
    })
    .catch(() => cached);
  return cached || refresh;
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(isPageRequest(event.request) ? networkFirst(event) : cacheFirst(event));
});
