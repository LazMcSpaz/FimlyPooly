import json
from PIL import Image, ImageDraw, ImageFont
d = json.load(open('sites.json')); N = d['N']; img = Image.open('base.png').convert('RGB'); S = 1024 // N
W, H = img.size; out = Image.new('RGB', (W, H + 150), (18, 22, 28)); out.paste(img, (0, 0)); dr = ImageDraw.Draw(out)
C = {'ore': (230, 80, 60), 'valley': (250, 220, 70), 'grain': (240, 180, 110), 'fishing': (90, 220, 240), 'lakefish': (90, 220, 240), 'timber': (40, 160, 70), 'stone': (200, 200, 200),
     'pasture': (190, 140, 230), 'salt': (255, 255, 255), 'harbour': (255, 255, 255), 'crossing': (255, 170, 40), 'falls': (150, 190, 255)}
SHAPE = {'ore': 'D', 'valley': 'o', 'fishing': 'v', 'lakefish': 'v', 'timber': '^', 'stone': 's', 'pasture': 'o', 'salt': 's', 'harbour': 'H', 'crossing': 'X', 'falls': '.'}
f = ImageFont.truetype('DejaVuSans-Bold.ttf', 13); fs = ImageFont.truetype('DejaVuSans.ttf', 14)
count = {}
for s in d['sites']:
    if s['kind'] == 'falls': continue
    k = s['kind']; count[k] = count.get(k, 0) + 1; lab = {'ore': 'O', 'valley': 'V', 'grain': 'G', 'fishing': 'F', 'lakefish': 'F', 'timber': 'T', 'stone': 'Q', 'pasture': 'P', 'salt': 'S', 'harbour': 'H', 'crossing': 'X'}[k]
    x, y = s['x'] * S + S / 2, s['y'] * S + S / 2; r = 11
    dr.ellipse([x - r, y - r, x + r, y + r], fill=(20, 20, 20), outline=C[k], width=3)
    tw = dr.textlength(lab, font=f); dr.text((x - tw / 2, y - 8), lab, fill=C[k], font=f)
dr.rectangle([330, H - 40, W, H], fill=(18, 22, 28)); dr.text((340, H - 31), '191 mi across. Grey-green centre: the zone. White squares: waterfalls.', fill=(200, 200, 200), font=fs)
items = [('O', 'ore', 'ore veins (mountain foot)'), ('V', 'valley', 'fertile valleys'), ('G', 'grain', 'open grain plains'), ('F', 'fishing', 'fishing grounds'), ('T', 'timber', 'timber'), ('Q', 'stone', 'quarry stone'),
         ('P', 'pasture', 'upland grazing'), ('S', 'salt', 'salt marsh'), ('H', 'harbour', 'harbours'), ('X', 'crossing', 'great river crossing')]
for i, (lab, k, t) in enumerate(items):
    cx, cy = 30 + (i % 3) * 330, H + 22 + (i // 3) * 32; dr.ellipse([cx - 11, cy - 11, cx + 11, cy + 11], fill=(20, 20, 20), outline=C[k], width=3)
    tw = dr.textlength(lab, font=f); dr.text((cx - tw / 2, cy - 8), lab, fill=C[k], font=f); dr.text((cx + 20, cy - 9), t, fill=(220, 220, 220), font=fs)
out.save('resources.png'); print(count)
