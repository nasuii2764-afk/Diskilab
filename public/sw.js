/* Diski service worker — 앱 셸 오프라인 캐시 (동일 출처 GET만) */
const CACHE = 'diski-v12';
const SHELL = ['./', './index.html', './manifest.webmanifest', './brand-mark.png', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './tutorial/coordinate-1.jpg', './tutorial/screen-share-guide.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      // 일부 자원이 403/404여도 설치 자체는 실패하지 않게 한다.
      .then((cache) => Promise.allSettled(SHELL.map((url) => cache.add(url))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // 문서 요청은 네트워크 우선(업데이트 반영), 실패 시 캐시된 셸로 오프라인 대응.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put('./index.html', copy)).catch(() => undefined);
          }
          return res;
        })
        .catch(() => caches.match('./index.html')),
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req)
        .then((res) => {
          if (res.ok && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => undefined);
          }
          return res;
        })
        // 오프라인에서 없는 파일은 HTML이 아니라 오류로 돌려준다.
        .catch(() => new Response('', { status: 504 }));
    }),
  );
});
