#!/usr/bin/env python3
"""Copy the built Sellswords game into the fimlypooly website as an offline-capable app.

Usage: python3 deploy_site.py [path to fimlypooly repo]
Writes public/sellswords/ (game, manifest, icons, offline worker) and turns the old
public/roads/ game into a forwarder that also clears the old game's offline copy on phones.
"""
import hashlib, json, os, shutil, sys

GAME = os.path.dirname(os.path.abspath(__file__))
SITE = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/fimlypooly'
OUT = os.path.join(SITE, 'public', 'sellswords')
ROADS = os.path.join(SITE, 'public', 'roads')
BUILD = os.path.join(GAME, 'build')
FILES = ['game.js', 'sim.bundle.js', 'sim2.bundle.js', 'sim3.bundle.js', 'sim4.bundle.js', 'sim5.bundle.js', 'sim6.bundle.js', 'sim7.bundle.js', 'worldmap.js']
BATTLE = ['battle/' + f for f in sorted(os.listdir(os.path.join(BUILD, 'battle')))]  # hex battles: rules, screen and art, all kept offline
FILES += BATTLE
ICON_SRC = os.path.join(GAME, 'site_icons')  # icon-180/192/512.png

os.makedirs(os.path.join(OUT, 'battle'), exist_ok=True)
for f in FILES:
    shutil.copy(os.path.join(BUILD, f), os.path.join(OUT, f))
for f in ['icon-180.png', 'icon-192.png', 'icon-512.png']:
    shutil.copy(os.path.join(ICON_SRC, f), os.path.join(OUT, f))

html = open(os.path.join(BUILD, 'index.html'), encoding='utf-8').read()
head = ('<link rel="manifest" href="manifest.webmanifest">\n'
        '<link rel="apple-touch-icon" href="icon-180.png">\n'
        '<meta name="theme-color" content="#17181e">\n'
        '<meta name="apple-mobile-web-app-capable" content="yes">\n'
        '<meta name="mobile-web-app-capable" content="yes">\n'
        '<script>if ("serviceWorker" in navigator) { const had = !!navigator.serviceWorker.controller; /* a new build took over: reload once so it is the one on screen */\n'
        'navigator.serviceWorker.addEventListener("controllerchange", () => { if (had && !window.__ssRe) { window.__ssRe = 1; location.reload(); } });\n'
        'addEventListener("load", () => { navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(r => r.update()).catch(() => {});\n'
        'if (window.caches) caches.keys().then(ks => { const k = ks.filter(x => x.startsWith("ss-")).pop(), el = document.getElementById("buildtag"); if (k && el) el.textContent = "Build " + k.slice(3) + (window.SellswordRules ? " · rules " + window.SellswordRules : " · old rules file"); }).catch(() => {}); }); }</script>\n')
assert html.count('</head>') == 1
html = html.replace('</head>', head + '</head>')
open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8').write(html)

json.dump({'name': 'Sellswords of Gahturiyu', 'short_name': 'Sellswords', 'start_url': './', 'scope': './',
           'display': 'standalone', 'orientation': 'portrait', 'background_color': '#17181e', 'theme_color': '#17181e',
           'icons': [{'src': 'icon-192.png', 'sizes': '192x192', 'type': 'image/png'},
                     {'src': 'icon-512.png', 'sizes': '512x512', 'type': 'image/png'},
                     {'src': 'icon-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'maskable'}]},
          open(os.path.join(OUT, 'manifest.webmanifest'), 'w'), indent=1)

assets = ['./', 'index.html', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'] + FILES
h = hashlib.sha256()
for a in assets[1:]:
    h.update(open(os.path.join(OUT, a), 'rb').read())
version = 'ss-' + h.hexdigest()[:10]
sw = """// Sellswords offline worker. Everything the game needs is stored on the phone the first time it opens,
// and after that the game opens from the phone's copy, with or without a connection.
// Each new build has a new VERSION: the phone fetches it quietly and uses it the next time the game opens.
const VERSION = '%s', ASSETS = %s;
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => Promise.all(ASSETS.map(a => fetch(a + (a.indexOf('?') < 0 ? '?' : '&') + 'v=' + VERSION, { cache: 'reload' }).then(r => { if (!r.ok) throw new Error(a); return c.put(a, r); })))).then(() => self.skipWaiting())));  /* the ?v= makes the web cache hand over this build's files, never an older copy */
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('ss-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(c => c.match(e.request, { ignoreSearch: true }).then(hit => hit
    || (e.request.mode === 'navigate' ? c.match('./') : null)
    || fetch(e.request))));
});
""" % (version, json.dumps(assets))
open(os.path.join(OUT, 'sw.js'), 'w').write(sw)

# Old game: forward to the new one, and retire its offline copy on phones that installed it.
if os.path.isdir(ROADS):
    for name in os.listdir(ROADS):
        p = os.path.join(ROADS, name)
        shutil.rmtree(p) if os.path.isdir(p) else os.remove(p)
    open(os.path.join(ROADS, 'index.html'), 'w').write(
        '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Sellswords of Gahturiyu</title>'
        '<meta http-equiv="refresh" content="0; url=/sellswords/"></head><body>'
        '<script>(async () => { try { const rs = await navigator.serviceWorker.getRegistrations(); for (const r of rs) if (r.scope.includes("/roads/")) await r.unregister(); } catch (e) {} location.replace("/sellswords/"); })();</script>'
        '<p>The game has moved: <a href="/sellswords/">Sellswords of Gahturiyu</a>.</p></body></html>')
    open(os.path.join(ROADS, 'sw.js'), 'w').write(
        "// The old Gahturiyu Roads game has been replaced. This worker clears its offline copy and steps aside.\n"
        "self.addEventListener('install', () => self.skipWaiting());\n"
        "self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('gr-')).map(k => caches.delete(k))))"
        ".then(() => self.registration.unregister()).then(() => self.clients.matchAll()).then(cs => cs.forEach(c => c.navigate('/sellswords/')))));\n")
print('deployed', version, 'to', OUT)
