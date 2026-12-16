// Service worker: lưu giao diện để app mở nhanh và mở được khi sóng yếu.
// Dữ liệu (Apps Script) không bao giờ được lưu tạm ở đây.
const CACHE = 'tk7-v1.0.0';
const SHELL = ['./', './index.html', './app.css', './app.js', './mock.js', './config.js', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/logo-k.jpg', './icons/favicon.png',
  './vendor/html5-qrcode.min.js', './vendor/qrcode-generator.js'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  // Mạng trước, mất mạng thì dùng bản đã lưu.
  e.respondWith(
    fetch(e.request).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request).then((r) => r || caches.match('./index.html')))
  );
});
