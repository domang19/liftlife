// Service worker LiftLife: simpan semua file aplikasi supaya jalan tanpa internet.
const VERSION = 'liftlife-v1.5.2';
const FILES = [
  './', './index.html', './style.css', './manifest.webmanifest',
  './js/app.js', './js/store.js', './js/calc.js', './js/csv.js', './js/ui.js', './js/data.js', './js/figure.js', './js/guides.js', './js/coach.js', './js/foods.js', './js/ai.js', './js/bodymap.js', './js/plan.js',
  './icons/icon.svg', './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Saat online: ambil versi terbaru (maks. 3 detik), simpan ke cache. Saat offline atau lambat: pakai cache.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const cached = await cache.match(req, { ignoreSearch: true }) || (req.mode === 'navigate' ? await cache.match('./index.html') : null);
    const net = fetch(req, { cache: 'no-cache' }).then(res => {
      if (res.ok) cache.put(req, res.clone());
      return res;
    });
    net.catch(() => { });
    if (!cached) return net.catch(() => Response.error());
    const timeout = new Promise(r => setTimeout(() => r(null), 3000));
    try {
      const res = await Promise.race([net, timeout]);
      return res && res.ok ? res : cached;
    } catch (err) {
      return cached;
    }
  })());
});
