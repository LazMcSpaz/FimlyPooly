# Top-down trees and tents for Gahturiyu Roads (seen from above, lit from the upper left), in the game's palette.
# Replaces 'tree' (8x8) and the big trees in place; adds tents, pavilions and small tents. Run after textures.py.
import json, sys, math, random
from PIL import Image
ROOT = sys.argv[1]
H = lambda s: tuple(int(s[i:i + 2], 16) for i in (1, 3, 5)) + (255,)
CLEAR = (0, 0, 0, 0)
a = json.load(open(f'{ROOT}/art/atlas.json')); im = Image.open(f'{ROOT}/art/atlas.png').convert('RGBA')
def canopy(size, seed, ramp, lobes=6, pine=False):
    rr = random.Random(seed); c = (size - 1) / 2; R = size * .44; px = [[None] * size for _ in range(size)]
    if pine:
        for y in range(size):
            for x in range(size):
                dx, dy = x - c, y - c; ang = math.atan2(dy, dx); rad = R * (.82 + .18 * math.cos(ang * 8 + seed))
                d = math.hypot(dx, dy)
                if d <= rad:
                    lit = -(dx + dy) / (rad * 1.5 + .01); ring = int(d / (rad / 3))
                    v = lit * .9 + (.25 if (int((ang + math.pi) / (math.pi / 4)) % 2 == 0) else -.15) - ring * .05
                    px[y][x] = ramp[3] if v > .55 else ramp[2] if v > .05 else ramp[1] if v > -.45 else ramp[0]
        px[int(c)][int(c)] = ramp[0]
    else:
        L = [(c, c, R * .78)] + [(c + math.cos(t) * R * .5, c + math.sin(t) * R * .5, R * (.42 + rr.random() * .14)) for t in [k * 2 * math.pi / lobes + rr.random() * .5 for k in range(lobes)]]
        L.sort(key=lambda l: l[0] + l[1], reverse=True)  # lobes nearer the light sit on top
        for (lx, ly, lr) in L:
            for y in range(size):
                for x in range(size):
                    dx, dy = x - lx, y - ly; d = math.hypot(dx, dy)
                    if d <= lr:
                        v = -(dx + dy) / (lr * 1.4) + (1 - d / lr) * .35
                        px[y][x] = ramp[3] if v > .5 else ramp[2] if v > .05 else ramp[1] if v > -.4 else ramp[0]
    out = [[CLEAR] * size for _ in range(size)]
    for y in range(size):
        for x in range(size):
            if px[y][x] is not None: out[y][x] = px[y][x]
            elif any(0 <= x + a2 < size and 0 <= y + b2 < size and px[y + b2][x + a2] is not None for a2, b2 in [(1, 0), (-1, 0), (0, 1), (0, -1)]):
                out[y][x] = ramp[4]  # outline
    return out
LEAF = [H('#23402c'), H('#35603a'), H('#558a45'), H('#86b45e'), H('#1b1620')]
LEAF2 = [H('#1b1620'), H('#23402c'), H('#35603a'), H('#558a45'), H('#14121b')]
AUT = [H('#5c4230'), H('#9c7418'), H('#ad7d3c'), H('#d1a62a'), H('#1b1620')]
PINE = [H('#14121b'), H('#1e5c5c'), H('#23402c'), H('#35603a'), H('#14121b')]
def tent(size, ramp, horiz=False, stripe=None):
    # a ridge tent from above: two canvas slopes meeting at a pale ridge pole that shows at both ends; the long sides sag
    # between the pegs; guy ropes run out from the corners; the door flap is a dark notch at the front end
    light, base, dark, ridge, rope, peg, door = ramp
    n = size; t = [[CLEAR] * n for _ in range(n)]
    big = n == 16; a0, a1 = (3, 12) if big else (1, 6)   # across the ridge
    l0, l1 = (2, 13) if big else (1, 6)                    # along the ridge
    mid = (a0 + a1) / 2
    for L in range(l0, l1 + 1):
        sag = 1 if big and l0 + 5 <= L <= l1 - 5 else 0
        for A in range(a0 + sag, a1 - sag + 1):
            first = A < mid
            col = light if first else base
            if stripe and (L // 2) % 2 == 0: col = stripe[0] if first else stripe[1]
            if A in (a0 + sag, a1 - sag) or L in (l0, l1): col = dark if not first or L == l1 else base
            if abs(A - mid) < .6 and L not in (l0, l1): col = ridge
            x, y = (A, L) if not horiz else (L, A); t[y][x] = col
    # the ridge pole sticks out at both ends
    for L in (l0 - 1, l1 + 1):
        x, y = (int(mid), L) if not horiz else (L, int(mid))
        if 0 <= x < n and 0 <= y < n: t[y][x] = peg
    # the door flap: a dark notch in the front end
    for k, w in enumerate([2, 1] if big else [1]):
        for d in range(-w + 1, w):
            A, L = int(mid) + d, l1 - k
            x, y = (A, L) if not horiz else (L, A); t[y][x] = door
    # guy ropes and pegs off the corners
    for (A, L, dA, dL) in [(a0, l0, -1, -1), (a1, l0, 1, -1), (a0, l1, -1, 1), (a1, l1, 1, 1)]:
        for k in range(1, 3 if big else 2):
            AA, LL = A + dA * k, L + dL * k
            x, y = (AA, LL) if not horiz else (LL, AA)
            if 0 <= x < n and 0 <= y < n: t[y][x] = peg if k == (2 if big else 1) else rope
    return t
def pavilion(ramp):
    t = [[CLEAR] * 16 for _ in range(16)]; light, base, dark, ridge, rope, peg, door = ramp
    for y in range(16):
        for x in range(16):
            dx, dy = x - 7.5, y - 7.5; d = math.hypot(dx, dy)
            if d <= 6.6:
                ang = math.atan2(dy, dx); seam = abs(((ang + math.pi) / (math.pi / 4)) % 1 - .5) < .09
                col = light if (dx + dy) < 0 else base
                if seam and d > 1.6: col = dark
                if d > 5.8: col = dark
                if d <= 1.4: col = door
                t[y][x] = col
            elif d <= 7.6 and abs(((math.atan2(dy, dx) + math.pi) / (math.pi / 4)) % 1 - .5) < .07: t[y][x] = rope
    return t
ROPE, PEG, DOOR = H('#d9d0b4'), H('#33201a'), H('#0c0a10')
TENTS = {'red': [H('#cf6340'), H('#9a3530'), H('#5c2027'), H('#d39a70')], 'ochre': [H('#d1a62a'), H('#9c7418'), H('#5c4230'), H('#fbe17a')],
         'blue': [H('#3a72a8'), H('#24467a'), H('#18284a'), H('#73acd0')], 'plain': [H('#e3cc98'), H('#c4a571'), H('#9a7c52'), H('#f3ecd6')]}
new = {}
new['bigtree'] = canopy(16, 3, LEAF); new['bigtree_m'] = canopy(16, 8, LEAF); new['bigtree_d'] = canopy(16, 21, LEAF2); new['bigpine'] = canopy(16, 2, PINE, pine=True); new['bigtree_a'] = canopy(16, 34, AUT)
new['tree'] = canopy(8, 5, LEAF, lobes=4)
new['bush'] = canopy(8, 9, [H('#23402c'), H('#4a5a2a'), H('#7a8a3a'), H('#86b45e'), H('#1b1620')], lobes=5)
for k, rp in TENTS.items():
    rmp = rp + [ROPE, PEG, DOOR]
    new[f'tentA_{k}'] = tent(16, rmp); new[f'tentB_{k}'] = tent(16, rmp, horiz=True); new[f'tentS_{k}'] = tent(8, rmp); new[f'pav_{k}'] = pavilion(rmp)
new['tentA_stripe'] = tent(16, TENTS['red'] + [ROPE, PEG, DOOR], stripe=(H('#e3cc98'), H('#c4a571')))
new['tent2'] = new['tentA_red']; new['tent'] = new['tentS_red']
def put(name, pix):
    global im
    n = len(pix)
    if name in a and a[name]['w'] == n and a[name]['h'] == n:
        s = a[name]
        for y in range(n):
            for x in range(n): im.putpixel((s['x'] + x, s['y'] + y), pix[y][x])
        return
    y0 = max(s['y'] + s['h'] for s in a.values())
    row = [s for s in a.values() if s.get('row16')]
    out = Image.new('RGBA', (im.size[0], y0 + n), CLEAR); out.paste(im, (0, 0)); im = out
    for y in range(n):
        for x in range(n): im.putpixel((x, y0 + y), pix[y][x])
    a[name] = {'x': 0, 'y': y0, 'w': n, 'h': n}
# pack the new 16s in rows of 8 to keep the atlas compact
pending = [(k, v) for k, v in new.items() if not (k in a and a[k]['w'] == len(v))]
for k, v in new.items():
    if k in a and a[k]['w'] == len(v): put(k, v)
y0 = max(s['y'] + s['h'] for s in a.values()); W0 = im.size[0]; x = 0; y = y0; rowh = 0; places = []
for k, v in pending:
    n = len(v)
    if x + n > W0: x = 0; y += rowh; rowh = 0
    places.append((k, v, x, y)); x += n; rowh = max(rowh, n)
out = Image.new('RGBA', (W0, y + rowh), CLEAR); out.paste(im, (0, 0)); im = out
for k, v, px0, py0 in places:
    for yy in range(len(v)):
        for xx in range(len(v)): im.putpixel((px0 + xx, py0 + yy), v[yy][xx])
    a[k] = {'x': px0, 'y': py0, 'w': len(v), 'h': len(v)}
im.save(f'{ROOT}/art/atlas.png'); json.dump(a, open(f'{ROOT}/art/atlas.json', 'w'), separators=(',', ':'))
prev = Image.new('RGBA', (len(new) * 68, 68), (53, 96, 58, 255))
for i, (k, v) in enumerate(new.items()):
    n = len(v); s = a[k]; t = im.crop((s['x'], s['y'], s['x'] + n, s['y'] + n)).resize((n * 4, n * 4), Image.NEAREST); prev.paste(t, (i * 68, 0), t)
prev.save('/tmp/topdown_preview.png'); print('top-down art:', len(new), 'sprites; atlas', im.size)
