// Sellswords offline worker. Everything the game needs is stored on the phone the first time it opens,
// and after that the game opens from the phone's copy, with or without a connection.
// Each new build has a new VERSION: the phone fetches it quietly and uses it the next time the game opens.
const VERSION = 'ss-8ca5af0329', ASSETS = ["./", "index.html", "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png", "game.js", "sim.bundle.js", "worldmap.js"];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS.map(a => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('ss-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(c => c.match(e.request, { ignoreSearch: true }).then(hit => hit
    || (e.request.mode === 'navigate' ? c.match('./') : null)
    || fetch(e.request))));
});
