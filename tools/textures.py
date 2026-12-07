# Ground textures for Gahturiyu Roads: calm base tiles with occasional detail tiles (the way grass works), floor wear
# variants, and edge fringes that let grass creep onto paths and paving and soften where water meets land.
# Appends to art/atlas.png / atlas.json (run after roofs.py). Palette: the game's own colours only.
import json, sys, random
from PIL import Image
ROOT = sys.argv[1]
H = lambda s: tuple(int(s[i:i + 2], 16) for i in (1, 3, 5)) + (255,)
CLEAR = (0, 0, 0, 0)
a = json.load(open(f'{ROOT}/art/atlas.json')); im = Image.open(f'{ROOT}/art/atlas.png').convert('RGBA')
for k in list(a.keys()):
    if k.startswith(('fr_moss', 'fr_sand', 'fr_dirt', 'fr_wet', 'fr_deep', 'pathflat', 'path_v', 'dirt_v', 'water_v', 'waterflat', 'deep_v', 'deepflat', 'fr_', 'floor_v', 'floorR_v', 'floorQ_v', 'floorL_v', 'dirtflat2')): del a[k]
tiles = {}
def grid(fill): return [[fill] * 8 for _ in range(8)]
def from_pat(pat, pal): return [[pal[c] if c != '.' else CLEAR for c in row] for row in pat]
def base_of(name): s = a[name]; t = im.crop((s['x'], s['y'], s['x'] + 8, s['y'] + 8)); return [[t.getpixel((x, y)) for x in range(8)] for y in range(8)]
R = random.Random(11)
# ---- path: a calm packed-earth base, details only now and then
P = {'m': H('#80542b'), 'n': H('#836043'), 'd': H('#57351f'), 'k': H('#5c4230'), 's': H('#9a7c52'), 'l': H('#c4a571'), 'g': H('#ad7d3c')}
tiles['pathflat'] = from_pat(['mmmmmmmm', 'mmmmmnmm', 'mmmmmmmm', 'mnmmmmmm', 'mmmmmmmm', 'mmmmmmnm', 'mmmmmmmm', 'mmmnmmmm'], P)
tiles['path_v1'] = from_pat(['mmmmmmmm', 'mmmmmmmm', 'mmmslmmm', 'mmdssmmm', 'mmmddmmm', 'mmmmmmnm', 'mmmmmmmm', 'mmmmmmmm'], P)  # a pebble
tiles['path_v2'] = from_pat(['mmmmmmmm', 'mmmmmmmm', 'mmmmmmmm', 'kkkmmkkk', 'mmmmmmmm', 'mmmmmmmm', 'mnmmmmmm', 'mmmmmmmm'], P)  # a cart rut
tiles['path_v3'] = from_pat(['mmmmmmmm', 'mmgmmmmm', 'mmmmmmmm', 'mmmmmsmm', 'mmmmmdmm', 'msmmmmmm', 'mdmmmmmm', 'mmmmmmmm'], P)  # grit
tiles['path_v4'] = from_pat(['mmmmmmmm', 'mmmmmmmm', 'mmmnnmmm', 'mmnnnnmm', 'mmmnnmmm', 'mmmmmmmm', 'mmmmmmmm', 'mmmmmmmm'], P)  # a worn hollow
# ---- dirt (yards, fields, pens): darker, the same idea
D = {'m': H('#57351f'), 'n': H('#5c4230'), 'd': H('#33201a'), 's': H('#836043'), 'l': H('#9a7c52'), 'k': H('#3b2a22'), 'g': H('#80542b')}
tiles['dirtflat2'] = from_pat(['mmmmmmmm', 'mmmmmnmm', 'mmmmmmmm', 'mnmmmmmm', 'mmmmmmmm', 'mmmmmmnm', 'mmmmmmmm', 'mmmnmmmm'], D)
tiles['dirt_v1'] = from_pat(['mmmmmmmm', 'mmmmmmmm', 'mmmslmmm', 'mmkssmmm', 'mmmkkmmm', 'mmmmmmnm', 'mmmmmmmm', 'mmmmmmmm'], D)
tiles['dirt_v2'] = from_pat(['mmmmmmmm', 'mngmmmmm', 'mmmmmmmm', 'mmmmmmmm', 'mmmmmnmm', 'mmmmngmm', 'mmmmmmmm', 'mmmmmmmm'], D)
tiles['dirt_v3'] = from_pat(['mmmmmmmm', 'mmmmmmmm', 'mmkmmmmm', 'mmmkmmmm', 'mmmmkmmm', 'mmmmmmmm', 'mmmmmmmm', 'mmmmmmmm'], D)
# ---- water: flat colour, an occasional ripple or glint
Wt = {'m': H('#24467a'), 'l': H('#3a72a8'), 'h': H('#73acd0'), 'd': H('#18284a')}
tiles['waterflat'] = from_pat(['mmmmmmmm'] * 8, Wt)
tiles['water_v1'] = from_pat(['mmmmmmmm', 'mmmmmmmm', 'mmmmmmmm', 'mmlllmmm', 'mmmmmmmm', 'mmmmmmmm', 'mmmmmmmm', 'mmmmmmmm'], Wt)
tiles['water_v2'] = from_pat(['mmmmmmmm', 'mmmmmmmm', 'mmmmmmmm', 'mmmmmmmm', 'mmmmmllm', 'mmmmmmmm', 'mllmmmmm', 'mmmmmmmm'], Wt)
tiles['water_v3'] = from_pat(['mmmmmmmm', 'mmmmmmmm', 'mmmhmmmm', 'mmmmmmmm', 'mmmmmmmm', 'mmmmmmmm', 'mmmmmmmm', 'mmmmmmmm'], Wt)
Dp = {'m': H('#18284a'), 'l': H('#24467a'), 'd': H('#14121b')}
tiles['deepflat'] = from_pat(['mmmmmmmm'] * 8, Dp)
tiles['deep_v1'] = from_pat(['mmmmmmmm', 'mmmmmmmm', 'mmmmmmmm', 'mmmllmmm', 'mmmmmmmm', 'mmmmmmmm', 'mmmmmmmm', 'mmmmmmmm'], Dp)
tiles['deep_v2'] = from_pat(['mmmmmmmm', 'mmmmmmmm', 'mmmmmmmm', 'mmmmmmmm', 'mmmmmmmm', 'mllmmmmm', 'mmmmmmmm', 'mmmmmmmm'], Dp)
# ---- floors: keep each floor's own pattern, add wear: a crack, moss in a joint, a worn pale stone
def wear(base, kind, seed):
    t = [row[:] for row in base]; rr = random.Random(seed)
    if kind == 'crack':
        x, y = rr.randint(1, 5), rr.randint(1, 3)
        for k in range(4):
            t[y + k][min(7, x + (k + rr.randint(0, 1)) // 2)] = H('#262833')
    elif kind == 'moss':
        for k in range(rr.randint(2, 4)): t[rr.randint(0, 7)][rr.randint(0, 7)] = H('#4a5a2a') if k else H('#7a8a3a')
    elif kind == 'worn':
        x, y = rr.randint(1, 4), rr.randint(1, 4)
        for dy in range(2):
            for dx in range(3):
                if t[y + dy][x + dx][:3] != H('#262833')[:3]: t[y + dy][x + dx] = H('#8a92a0')
    return t
for nm, key in [('floor', 'floor_v'), ('floor_roduro', 'floorR_v'), ('floor_qotiro', 'floorQ_v'), ('floor_log', 'floorL_v')]:
    b = base_of(nm)
    for i, kind in enumerate(['crack', 'moss', 'worn']): tiles[f'{key}{i + 1}'] = wear(b, kind, hash(nm) % 1000 + i)
# ---- fringes (drawn over a tile, on the side that touches grass or land): grass creeping in; a pale rim on water
G = [H('#35603a'), H('#558a45'), H('#35603a'), H('#4a5a2a')]
def fringe(seed, cols, depth=(1, 3), density=.85):
    rr = random.Random(seed); t = grid(CLEAR)
    d = [rr.randint(*depth) for _ in range(8)]
    for x in range(8):
        dd = d[x] if rr.random() < density else 0
        for y in range(dd): t[y][x] = cols[0] if y < dd - 1 else rr.choice(cols)
        if dd and rr.random() < .3 and dd < 7: t[dd][x] = cols[1]  # a blade reaching further
    return t
def rot(t, side):  # pattern is drawn on the north edge; turn it to face s/e/w
    if side == 'n': return t
    if side == 's': return [row[::-1] for row in t[::-1]]
    if side == 'w': return [[t[x][y] for x in range(8)] for y in range(8)]
    if side == 'e': return [[t[7 - x][y] for x in range(8)] for y in range(8)]
for v in range(3):
    dpf = fringe(300 + v, [H('#18284a'), H('#18284a'), H('#18284a'), H('#24467a')], (1, 3), .9)
    sdf = fringe(400 + v, [H('#c4a571'), H('#e3cc98'), H('#ad8a5f'), H('#c4a571')], (1, 3), .85)   # sand creeping onto water and paths
    drf = fringe(500 + v, [H('#57351f'), H('#5c4230'), H('#57351f'), H('#3b2a22')], (1, 3), .8)    # dirt bleeding into a path
    wet = fringe(600 + v, [H('#ad8a5f'), H('#73acd0'), H('#9a7c52'), H('#3a72a8')], (1, 2), .9)    # wet sand and foam at the waterline
    ptf = fringe(800 + v, [H('#80542b'), H('#836043'), H('#80542b'), H('#ad7d3c')], (1, 3), .8)    # a dirt path spilling onto paving
    for side in 'nsew': tiles[f'fr_path_{side}{v}'] = rot(ptf, side)
    msf = fringe(700 + v, [H('#4a5a2a'), H('#7a8a3a'), H('#4a5a2a'), H('#35603a')], (2, 4), .9)   # moss creeping over slate
    for side in 'nsew': tiles[f'fr_moss_{side}{v}'] = rot(msf, side)
    for side in 'nsew': tiles[f'fr_sand_{side}{v}'] = rot(sdf, side); tiles[f'fr_dirt_{side}{v}'] = rot(drf, side); tiles[f'fr_wet_{side}{v}'] = rot(wet, side)
    for side in 'nsew': tiles[f'fr_deep_{side}{v}'] = rot(dpf, side)
    g = fringe(100 + v, G); sh = fringe(200 + v, [H('#3a72a8'), H('#73acd0'), H('#3a72a8'), H('#3a72a8')], (1, 2), .7)
    for side in 'nsew':
        tiles[f'fr_grass_{side}{v}'] = rot(g, side); tiles[f'fr_shore_{side}{v}'] = rot(sh, side)
# ---- write
y0 = max(s['y'] + s['h'] for s in a.values()); W0 = im.size[0]; per = W0 // 8; names = list(tiles)
out = Image.new('RGBA', (W0, y0 + ((len(names) + per - 1) // per) * 8), CLEAR); out.paste(im.crop((0, 0, W0, y0)), (0, 0))
for i, n in enumerate(names):
    x, y = (i % per) * 8, y0 + (i // per) * 8
    for yy in range(8):
        for xx in range(8): out.putpixel((x + xx, y + yy), tiles[n][yy][xx])
    a[n] = {'x': x, 'y': y, 'w': 8, 'h': 8}
out.save(f'{ROOT}/art/atlas.png'); json.dump(a, open(f'{ROOT}/art/atlas.json', 'w'), separators=(',', ':'))
print('added', len(names), 'tiles; atlas', out.size)
# ---- props: a woodpile (split logs stacked against a wall)
Wd = {'d': H('#33201a'), 'm': H('#57351f'), 'l': H('#80542b'), 'r': H('#c4a571'), 'k': H('#5c4230'), '.': CLEAR}
wood = from_pat(['........', '.dmdmdm.', 'drlrlrld', 'dmkmkmkd', 'drlrlrld', 'dmkmkmkd', 'drlrlrld', '.dddddd.'], Wd)
a2 = json.load(open(f'{ROOT}/art/atlas.json')); im2 = Image.open(f'{ROOT}/art/atlas.png').convert('RGBA')
if 'woodpile' not in a2:
    y0 = max(s['y'] + s['h'] for s in a2.values()); used = [(s['x'], s['y']) for s in a2.values() if s['y'] >= y0 - 8]
    x = max([u[0] for u in used if u[1] == y0 - 8] + [-8]) + 8
    if x + 8 > im2.size[0]:
        x = 0; out2 = Image.new('RGBA', (im2.size[0], y0 + 8), CLEAR); out2.paste(im2, (0, 0)); im2 = out2; yy = y0
    else: yy = y0 - 8
    for r_ in range(8):
        for c_ in range(8): im2.putpixel((x + c_, yy + r_), wood[r_][c_])
    a2['woodpile'] = {'x': x, 'y': yy, 'w': 8, 'h': 8}
    im2.save(f'{ROOT}/art/atlas.png'); json.dump(a2, open(f'{ROOT}/art/atlas.json', 'w'), separators=(',', ':')); print('added woodpile')
# ---- more big trees (2x2): the old tree mirrored, a darker broadleaf, and a pine, so a wood is not one tree repeated
a3 = json.load(open(f'{ROOT}/art/atlas.json')); im3 = Image.open(f'{ROOT}/art/atlas.png').convert('RGBA')
def add16(name, pix):
    global im3
    if name in a3: return
    y0 = max(s['y'] + s['h'] for s in a3.values()); out = Image.new('RGBA', (im3.size[0], y0 + 16), CLEAR); out.paste(im3, (0, 0)); im3 = out
    taken = [s['x'] for s in a3.values() if s['y'] == y0]; x = 0
    for yy in range(16):
        for xx in range(16): im3.putpixel((x + xx, y0 + yy), pix[yy][xx])
    a3[name] = {'x': x, 'y': y0, 'w': 16, 'h': 16}
def add16_row(names_pix):
    global im3
    y0 = max(s['y'] + s['h'] for s in a3.values()); out = Image.new('RGBA', (im3.size[0], y0 + 16), CLEAR); out.paste(im3, (0, 0)); im3 = out
    for k, (name, pix) in enumerate(names_pix):
        for yy in range(16):
            for xx in range(16): im3.putpixel((k * 16 + xx, y0 + yy), pix[yy][xx])
        a3[name] = {'x': k * 16, 'y': y0, 'w': 16, 'h': 16}
bt = a3['bigtree']; src = im3.crop((bt['x'], bt['y'], bt['x'] + 16, bt['y'] + 16))
mir = src.transpose(Image.FLIP_LEFT_RIGHT); mirp = [[mir.getpixel((x, y)) for x in range(16)] for y in range(16)]
# a darker broadleaf: the same shape with the leaf ramp shifted one step darker
dark = {H('#86b45e')[:3]: H('#558a45'), H('#558a45')[:3]: H('#35603a'), H('#35603a')[:3]: H('#23402c'), H('#7a8a3a')[:3]: H('#4a5a2a')}
drk = [[(dark.get(src.getpixel((x, y))[:3], src.getpixel((x, y))) if src.getpixel((x, y))[3] else CLEAR) for x in range(16)] for y in range(16)]
Pn = {'.': CLEAR, 'd': H('#1e5c5c'), 'k': H('#23402c'), 'm': H('#35603a'), 'l': H('#558a45'), 't': H('#57351f'), 'T': H('#33201a')}
pine = from_pat(['.......kk.......', '......klmk......', '.....kllmdk.....', '....kllmmmdk....', '.....klmmdk.....', '....kllmmmdk....', '...kllmmmmmdk...', '..kllmmmmmmmdk..', '....kllmmmdk....', '...kllmmmmmdk...', '..kllmmmmmmmdk..', '.kllmmmmmmmmmdk.', '.kkkkkkkkkkkkkk.', '.......tT.......', '.......tT.......', '......tTTT......'], Pn)
if 'bigtree_m' not in a3:
    add16_row([('bigtree_m', mirp), ('bigtree_d', drk), ('bigpine', pine)])
    im3.save(f'{ROOT}/art/atlas.png'); json.dump(a3, open(f'{ROOT}/art/atlas.json', 'w'), separators=(',', ':')); print('added big trees')
