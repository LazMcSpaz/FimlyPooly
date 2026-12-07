# Roof tiles for Gahturiyu Roads town maps: 8x8, seamless, lit from the top-left, drawn only in the game's palette.
# Writes them into art/atlas.png below the existing sprites and adds their names to art/atlas.json.
import json, sys
from PIL import Image
ROOT = sys.argv[1]
H = lambda s: tuple(int(s[i:i + 2], 16) for i in (1, 3, 5)) + (255,)
def tile(rows, pal): return [[pal[ch] for ch in row] for row in rows]
# each roof: a ramp (dark, mid, light, hi) and patterns drawn with those letters
RAMPS = {
  'roduro': {'d': '#23402c', 'm': '#4a5a2a', 'l': '#7a8a3a', 'h': '#86b45e', 's': '#5d6474', 't': '#8a92a0', 'k': '#262833'},  # turf over stone
  'qotiro': {'d': '#5e3a2b', 'm': '#9c6446', 'l': '#ad7d3c', 'h': '#d39a70', 's': '#83604 3'.replace(' ', ''), 't': '#cf6340', 'k': '#3b2a22'},  # fired clay tiles, red-brown, nothing like beach sand
  'qotirob': {'d': '#3b2a22', 'm': '#836043', 'l': '#9a7c52', 'h': '#c4a571', 's': '#5c4230', 't': '#ad8a5f', 'k': '#33201a'},  # brown clay
  'qotiroc': {'d': '#3e4250', 'm': '#8c86a0', 'l': '#bdb8cc', 'h': '#d9d0b4', 's': '#5e5870', 't': '#bdb8cc', 'k': '#262833'},  # grey-lilac glazed tile
  'log':    {'d': '#57351f', 'm': '#80542b', 'l': '#ad7d3c', 'h': '#c4a571', 's': '#5c4230', 't': '#9c6446', 'k': '#33201a'},  # wooden shingles
  'horaro': {'d': '#9c7418', 'm': '#c4a571', 'l': '#e3cc98', 'h': '#f1d877', 's': '#ad8a5f', 't': '#d1a62a', 'k': '#5c4230'},  # reed thatch
  'slate':  {'d': '#262833', 'm': '#5d6474', 'l': '#8a92a0', 'h': '#bdb8cc', 's': '#4a5a2a', 't': '#7a8a3a', 'k': '#3e4250'},  # stone slates with moss in the joints
  'tadoro': {'d': '#5c2027', 'm': '#9a3530', 'l': '#cf6340', 'h': '#d39a70', 's': '#9c6446', 't': '#cf6340', 'k': '#33201a'},  # oiled canvas
}
PAT = {  # base, variant (for the 1 in 4 tiles that carry detail), horizontal ridge, vertical ridge, eave (the row just above a wall)
  'roduro': ['mmlmmmlm', 'mlhlmmmm', 'mmmmdmmm', 'dmmmdddm', 'mmmlmmmm', 'mmlhlmml', 'mmmmmdmm', 'ddmmdmmd'],
  'roduro2': ['mmlmmmlm', 'mlhlmmmm', 'mmmstmmm', 'dmsstdmm', 'mmmssmmm', 'mmlmmmml', 'mmmmmdmm', 'ddmmdmmd'],
  'qotiro': ['mlmmmlmm', 'mlmdmlmd', 'kkkkkkkk', 'mmmlmmml', 'dmmlmdml', 'kkkkkkkk', 'mlmmmlmm', 'mlmdmlmd'],
  'qotiro2': ['mlmmmlmm', 'mlhdmlmd', 'kkkkkkkk', 'mmmlmmml', 'dmmlmdml', 'kkkkkkkk', 'mlmmmlmm', 'mlmdmlmd'],
  'qotirob': ['mlmmmlmm', 'mlmdmlmd', 'kkkkkkkk', 'mmmlmmml', 'dmmlmdml', 'kkkkkkkk', 'mlmmmlmm', 'mlmdmlmd'],
  'qotirob2': ['mlmmmlmm', 'mlhdmlmd', 'kkkkkkkk', 'mmmlmmml', 'dmmlmdml', 'kkkkkkkk', 'mlmmmlmm', 'mlmdmlmd'],
  'qotiroc': ['mlmmmlmm', 'mlmdmlmd', 'kkkkkkkk', 'mmmlmmml', 'dmmlmdml', 'kkkkkkkk', 'mlmmmlmm', 'mlmdmlmd'],
  'qotiroc2': ['mlmmmlmm', 'mlhdmlmd', 'kkkkkkkk', 'mmmlmmml', 'dmmlmdml', 'kkkkkkkk', 'mlmmmlmm', 'mlmdmlmd'],
  'log': ['lmmmlmmm', 'mmmdmmmd', 'mmmdmmmd', 'kkkkkkkk', 'mlmmmlmm', 'dmmmdmmm', 'dmmmdmmm', 'kkkkkkkk'],
  'log2': ['lmmmlmmm', 'mmmdmmmd', 'mtmdmmmd', 'kkkkkkkk', 'mlmmmlmm', 'dmmmdmtm', 'dmmmdmmm', 'kkkkkkkk'],
  'horaro': ['lmlmmlml', 'mmdmmmdm', 'mlmmlmmm', 'dmmdmmdm', 'lmlmmlml', 'mmdmmmdm', 'mlmmlmmm', 'dmmdmmdm'],
  'horaro2': ['lmlmmlml', 'mmdmhmdm', 'mlmmlmmm', 'dmmdmmdm', 'lmlhmlml', 'mmdmmmdm', 'mlmmlmmm', 'dmmdmmdm'],
  'slate': ['lmmmkmml', 'mmmmkmmm', 'kkkkkkkk', 'mmklmmmm', 'mmkmmmmm', 'kkkkkkkk', 'lmmmmkml', 'mmmmmkmm'],
  'slate2': ['lmmmkmml', 'mmmskmmm', 'kkkstkkk', 'mmklmmmm', 'mmkmmmmm', 'kkkkskkk', 'lmmmmkml', 'mmmmmkmm'],
  'tadoro': ['mmmlmmmm', 'mmmlmmmm', 'mmmlmmmm', 'mmmdmmmm', 'mmmlmmmm', 'mmmlmmmm', 'mmmlmmmm', 'mmmdmmmm'],
  'tadoro2': ['mmmlmmmm', 'mmmlmmmm', 'mmmlmmmm', 'mmmdmmmm', 'mmmlmmmm', 'mmmlmhmm', 'mmmlmmmm', 'mmmdmmmm'],
}
def ridgeH(base): return base[:3] + ['hlhlhlhl' if True else '', 'kdkdkdkd'] + base[5:]
def ridgeV(base): return [r[:3] + 'hk' + r[5:] for r in base]
def eave(base): return base[:5] + ['dddddddd', 'kkkkkkkk', 'kkkkkkkk']
a = json.load(open(f'{ROOT}/art/atlas.json')); im = Image.open(f'{ROOT}/art/atlas.png').convert('RGBA')
for k in list(a.keys()):
    if k.startswith('roof_'): del a[k]
y0 = max(s['y'] + s['h'] for k, s in a.items()); W0 = im.size[0]
names = []
for kind in RAMPS:
    base, var = PAT[kind], PAT[kind + '2']
    flat = False
    names += [(f'roof_{kind}', base), (f'roof_{kind}_v', var), (f'roof_{kind}_rh', base if flat else ridgeH(base)), (f'roof_{kind}_rv', base if flat else ridgeV(base)), (f'roof_{kind}_e', eave(base))]
per = W0 // 8; rows = (len(names) + per - 1) // per
out = Image.new('RGBA', (W0, y0 + rows * 8), (0, 0, 0, 0)); out.paste(im.crop((0, 0, W0, y0)), (0, 0))
for i, (n, pat) in enumerate(names):
    kind = n.split('_')[1]; pal = {ch: H(c) for ch, c in RAMPS[kind].items()}
    x, y = (i % per) * 8, y0 + (i // per) * 8
    for yy, row in enumerate(pat):
        for xx, ch in enumerate(row): out.putpixel((x + xx, y + yy), pal[ch])
    a[n] = {'x': x, 'y': y, 'w': 8, 'h': 8}
out.save(f'{ROOT}/art/atlas.png'); json.dump(a, open(f'{ROOT}/art/atlas.json', 'w'), separators=(',', ':'))
# a preview: each roof as a 6x4 patch with ridge and eave, at 4x
prev = Image.new('RGBA', (len(RAMPS) * 7 * 8 * 4, 5 * 8 * 4), (53, 96, 58, 255))
for k, kind in enumerate(RAMPS):
    for yy in range(4):
        for xx in range(6):
            n = f'roof_{kind}_e' if yy == 3 else f'roof_{kind}_rh' if yy == 1 else f'roof_{kind}_v' if (xx * 3 + yy) % 4 == 0 else f'roof_{kind}'
            s = a[n]; t = out.crop((s['x'], s['y'], s['x'] + 8, s['y'] + 8)).resize((32, 32), Image.NEAREST); prev.paste(t, ((k * 7 + xx) * 32, yy * 32 + 16))
prev.save('/tmp/roofs_preview.png'); print('added', len(names), 'tiles; atlas now', out.size)
