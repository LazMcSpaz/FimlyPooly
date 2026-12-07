// Gahturiyu Roads offline worker. Everything the game needs is stored on the phone at install,
// and the game always opens from that store: no waiting on the network, and it works with none.
// A new build has a new VERSION; the phone fetches it quietly in the background and uses it next open.
const VERSION = 'gr-1583f5772a', ASSETS = ["./", "index.html", "local.js", "town.js", "worldmap.js", "road.js", "world.json", "art/atlas.png", "art/atlas.json", "lines/barks.txt", "lines/objects.txt", "lines/road.txt", "lines/scenes.txt", "lines/lines.txt", "fonts.css", "fonts/im-fell-english-latin-400-italic.woff2", "fonts/im-fell-english-latin-400-normal.woff2", "fonts/pixelify-sans-latin-400-normal.woff2", "fonts/pixelify-sans-latin-600-normal.woff2", "fonts/pixelify-sans-latin-ext-400-normal.woff2", "fonts/pixelify-sans-latin-ext-600-normal.woff2", "fonts/source-sans-3-latin-400-normal.woff2", "fonts/source-sans-3-latin-600-normal.woff2", "fonts/source-sans-3-latin-700-normal.woff2", "fonts/source-sans-3-latin-ext-400-normal.woff2", "fonts/source-sans-3-latin-ext-600-normal.woff2", "fonts/source-sans-3-latin-ext-700-normal.woff2", "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png"];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(c => c.match(e.request, { ignoreSearch: true }).then(hit => hit
    || (e.request.mode === 'navigate' ? c.match('./') : null)
    || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }))));
});
