// Service worker sederhana: jaringan dulu, cadangan dari cache (agar aplikasi tetap terbuka saat sinyal buruk).
const CACHE = 'presensi-tmi-v1.0.0';
const SHELL = ['./', 'index.html', 'style.css?v=1.0.0', 'config.js?v=1.0.0', 'app.js?v=1.0.0', 'logo.png', 'icon-192.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return; // API & CDN tidak di-cache
  e.respondWith(fetch(req).then(res => {
    const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); return res;
  }).catch(() => caches.match(req).then(r => r || caches.match('index.html'))));
});
