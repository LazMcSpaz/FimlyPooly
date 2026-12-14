# render a dumped map: biome colour blended with height tint, lit relief, coastline, rivers, markers, scale bar
import json, sys, math
from PIL import Image, ImageDraw, ImageFont, ImageFilter
d = json.load(open(sys.argv[1])); N = d['N']; S = max(1, 1024 // N); W = N * S
COL = {'sea': (34, 58, 88), 'shallows': (58, 92, 120), 'islet': (118, 112, 96), 'lake': (66, 112, 150), 'plains': (138, 162, 98), 'forest': (60, 98, 58),
       'hills': (126, 130, 92), 'rocky': (128, 118, 104), 'mountain': (118, 110, 104), 'snow': (236, 238, 242), 'bog': (98, 108, 82)}
e = d['elev']; B = d['B']
def h(x, y):
    x = min(N - 1, max(0, x)); y = min(N - 1, max(0, y)); return max(0, e[y * N + x])
base = Image.new('RGB', (N, N)); bp = base.load()
snow_lo = min([e[c] for c in range(N * N) if B[c] == 'snow'] or [1])
for y in range(N):
    for x in range(N):
        c = y * N + x; b = B[c]; r, g, bl = COL[b]
        if b == 'sea':  # deeper water further out
            k = max(0, min(1, -e[c] * 4)); r, g, bl = int(r * (1 - .25 * k)), int(g * (1 - .25 * k)), int(bl * (1 - .15 * k))
        elif b not in ('shallows', 'lake'):
            # height tint: lowlands richer, uplands paler and greyer
            t = min(1, e[c] * 1.3); r, g, bl = int(r * (1 - t * .25) + 150 * t * .25), int(g * (1 - t * .3) + 140 * t * .3), int(bl * (1 - t * .2) + 120 * t * .2)
            # light from the north-west, from the local surface normal
            dx = (h(x + 1, y) - h(x - 1, y)) * N / 128 * 4; dy = (h(x, y + 1) - h(x, y - 1)) * N / 128 * 4
            nx, ny, nzv = -dx, -dy, 1 / 6; L = math.sqrt(nx * nx + ny * ny + nzv * nzv)
            lit = (nx * -0.6 + ny * -0.6 + nzv * 0.53) / L
            k = max(.72, min(1.22, .78 + lit * 1.2)); r, g, bl = int(min(255, r * k)), int(min(255, g * k)), int(min(255, bl * k))
        if b == 'snow':  # snow fades in toward the summit instead of a hard white edge
            top = max(e); t = max(0, min(1, (e[c] - snow_lo) / max(1e-6, top - snow_lo) * 3 + .45)); m = (112, 106, 102)
            r, g, bl = int(m[0] + (r - m[0]) * t), int(m[1] + (g - m[1]) * t), int(m[2] + (bl - m[2]) * t)
        if d['og'][c]: r, g, bl = int(r * .5 + 40), int(g * .5 + 105), int(bl * .5 + 35)
        bp[x, y] = (r, g, bl)
# smooth coastline: land colours are spread a little into the sea, then the land/sea edge is cut from the
# smoothly interpolated height at full picture resolution, so the shore follows the terrain instead of cell steps
import numpy as np
arr = np.array(base, dtype=np.float32); E = np.array(e, dtype=np.float32).reshape(N, N)
isl = np.array([B[c] == 'islet' for c in range(N * N)]).reshape(N, N)
landm = (E > 0) | isl
fillc = arr.copy(); known = landm.copy()
for _ in range(3):  # carry land colour out three cells so the cut edge never shows sea colour on land
    acc = np.zeros_like(fillc); cnt = np.zeros((N, N, 1), np.float32)
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        sh = np.roll(np.roll(fillc * known[..., None], dy, 0), dx, 1); kn = np.roll(np.roll(known, dy, 0), dx, 1)
        acc += sh; cnt += kn[..., None]
    newk = (~known) & (cnt[..., 0] > 0)
    fillc[newk] = acc[newk] / cnt[newk]; known = known | newk
land_img = Image.fromarray(fillc.clip(0, 255).astype(np.uint8)).resize((W, W), Image.BICUBIC).filter(ImageFilter.GaussianBlur(S * .45))
seaarr = np.array(base, dtype=np.float32); shal = np.array([B[c] == 'shallows' for c in range(N * N)]).reshape(N, N)
seaarr[shal] = COL['sea']  # shallows are drawn below from the smooth height instead of by square
sea_img = Image.fromarray(seaarr.astype(np.uint8)).resize((W, W), Image.BICUBIC).filter(ImageFilter.GaussianBlur(S * .3))
Es = np.where(isl, 0.03, E).astype(np.float32); Es = np.clip(Es, -0.08, 0.12)  # only the shoreline matters here; clipping stops cliffs dragging the edge
for _ in range(2): Es = (Es + np.roll(Es, 1, 0) + np.roll(Es, -1, 0) + np.roll(Es, 1, 1) + np.roll(Es, -1, 1)) / 5  # round off cell corners
hm = Image.fromarray(((Es + 0.2) * 1000).clip(0, 65535).astype(np.float32), mode='F').resize((W, W), Image.BILINEAR)
mask = Image.fromarray(((np.array(hm) > 200) * 255).astype(np.uint8))
img = Image.composite(land_img, sea_img, mask)
hma = np.array(hm); band = np.clip((hma - 168) / 32, 0, 1) * (hma <= 200)  # shallow water fades in toward the shore
shallow_layer = Image.new('RGB', (W, W), COL['shallows'])
img = Image.composite(shallow_layer, img, Image.fromarray((band * 200).astype(np.uint8)))
shore = Image.fromarray(((hma > 190) & (hma <= 200)).astype(np.uint8) * 255)  # a thin pale surf line
img = Image.composite(Image.new('RGB', (W, W), (76, 110, 136)), img, shore)
canvas = Image.new('RGB', (W, W + 44), (18, 22, 28)); canvas.paste(img, (0, 0)); dr = ImageDraw.Draw(canvas)
rv = d['river']; dn = d['down']; fl = d['flow']; fmax = max(fl)
up = {}
for c in range(N * N):
    if rv[c] and dn[c] >= 0: up.setdefault(dn[c], []).append(c)
def chaikin(p, it=3):
    for _ in range(it):
        q = [p[0]]
        for a, b in zip(p, p[1:]): q += [(a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25), (a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75)]
        q.append(p[-1]); p = q
    return p
drawn = set()
for c in sorted([c for c in range(N * N) if rv[c]], key=lambda c: -fl[c]):
    if c in drawn: continue
    path = [c]; k = c
    while True:
        ups = [u for u in up.get(k, []) if u not in drawn]
        if not ups: break
        k = max(ups, key=lambda u: fl[u]); path.append(k)
    path.reverse(); q = path[-1]
    if dn[q] >= 0: path.append(dn[q])
    for p in path: drawn.add(p)
    if len(path) < 2: continue
    # drawn channel: split where it passes through a lake (no line across open water); keep every third cell,
    # bend it with a slow wave along its length, then smooth. The routed data path is unchanged.
    lake = d.get('lake') or [0] * (N * N)
    segs, cur = [], []
    for p in path:
        if lake[p]:
            if len(cur) > 1: segs.append(cur)
            cur = []
        else: cur.append(p)
    if len(cur) > 1: segs.append(cur)
    mf = max(fl[p] for p in path) / fmax
    w = 1 if mf < .06 else 2 if mf < .2 else 3 + int(3 * mf)
    for seg in segs:
        key = seg[0] * 7919 % 1000
        keep = seg[::3] + ([seg[-1]] if (len(seg) - 1) % 3 else [])
        pts = []
        for i, p in enumerate(keep):
            x0, y0 = (p % N) * S + S / 2, (p // N) * S + S / 2
            if 0 < i < len(keep) - 1:
                q, o = keep[i - 1], keep[i + 1]; dx, dy = (o % N) - (q % N), (o // N) - (q // N); L = math.hypot(dx, dy) or 1
                amp = S * 1.3 * math.sin(i * 1.7 + key) * math.sin(i * .63 + key * .3)
                x0 += -dy / L * amp; y0 += dx / L * amp
            pts.append((x0, y0))
        if len(pts) > 1: dr.line(chaikin(pts, 3), fill=(72, 128, 182) if mf >= .06 else (96, 136, 168), width=w, joint='curve')
    continue
    mf = max(fl[p] for p in path) / fmax
    w = 1 if mf < .06 else 2 if mf < .2 else 3 + int(3 * mf)
    dr.line(pts, fill=(72, 128, 182) if mf >= .06 else (96, 136, 168), width=w, joint='curve')
for c in d['falls']:
    x, y = c % N, c // N; dr.rectangle([x * S - 2, y * S - 2, x * S + S + 1, y * S + S + 1], outline=(255, 255, 255))
import os
cr = d['crossings'][0]; x, y = cr['c'] % N, cr['c'] // N
if not os.environ.get('NORING'): dr.ellipse([x * S - 9, y * S - 9, x * S + S + 9, y * S + S + 9], outline=(255, 210, 60), width=3)
for hb in d['harbors'][:5]:
    x, y = hb['c'] % N, hb['c'] // N; dr.polygon([(x * S + S / 2, y * S - 6), (x * S - 4, y * S + 7), (x * S + S + 4, y * S + 7)], outline=(255, 255, 255))
f = ImageFont.truetype('DejaVuSans.ttf', 14); fs = ImageFont.truetype('DejaVuSans.ttf', 12)
mi = 50 / d['cell'] * S
dr.rectangle([14, W + 16, 14 + mi, W + 22], fill=(230, 230, 230)); dr.text((22 + mi, W + 11), '50 miles', fill=(230, 230, 230), font=f)
dr.text((110 + mi, W + 13), f"{d['check']['acrossMiles']} mi across. Gold ring: the great river crossing. Triangles: harbours. White squares: waterfalls. Bright green: the Overgrowth.", fill=(200, 200, 200), font=fs)
canvas.save(sys.argv[2])
