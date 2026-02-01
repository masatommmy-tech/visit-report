/**
 * 訪問先報告アプリ - Service Worker
 * PWA用オフラインキャッシュ
 */

const CACHE_NAME = 'visit-report-v1';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './app.js',
  './setup-guide.html'
];

// インストール時: アセットをキャッシュ（アイコンは任意）
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.allSettled(ASSETS.map((url) => cache.add(url))))
      .then(() => self.skipWaiting())
      .catch((err) => console.warn('SW install failed:', err))
  );
});

// アクティベート時: 古いキャッシュを削除
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

// フェッチ時: ネットワーク優先、フォールバックでキャッシュ
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  // Google Apps Scriptへのリクエストはキャッシュしない
  if (url.hostname.includes('script.google.com')) {
    return;
  }
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const clone = response.clone();
        caches.open(CACHE_NAME).then((cache) => {
          if (event.request.method === 'GET') {
            cache.put(event.request, clone);
          }
        });
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
