# Adds the dot-below letters the people's names use (ḍ Ḍ ṭ Ṭ), and ʻ where missing, to the game's two pixel fonts.
# Each letter is drawn from the font's own d/t/D/T plus its own full stop, set under the letter.
import re, base64, io, sys
from fontTools.ttLib import TTFont
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.transformPen import TransformPen
P = sys.argv[1]; s = open(P).read()
faces = list(re.finditer(r"(@font-face\{font-family:'([^']+)'[^}]*?url\(data:font/woff2;base64,)([A-Za-z0-9+/=]+)(\))", s))
fams = {}
for m in faces: fams.setdefault(m.group(2), []).append(m)
NEW = {0x1E0D: 'd', 0x1E0C: 'D', 0x1E6D: 't', 0x1E6C: 'T'}
out = s
for fam, (basic, ext) in fams.items():
    fb = TTFont(io.BytesIO(base64.b64decode(basic.group(3)))); fe = TTFont(io.BytesIO(base64.b64decode(ext.group(3))))
    gsb = fb.getGlyphSet(); cmb = fb.getBestCmap(); glb = fb['glyf']
    per = glb['period']; per.recalcBounds(glb); gap = round(fb['head'].unitsPerEm * .04)
    def build(base):
        g = glb[base]; g.recalcBounds(glb); pen = TTGlyphPen(None); gsb[base].draw(pen)
        dx = round((g.xMin + g.xMax) / 2 - (per.xMin + per.xMax) / 2); dy = -(per.yMax + gap)
        gsb['period'].draw(TransformPen(pen, (1, 0, 0, 1, dx, dy))); return pen.glyph(), fb['hmtx'][base]
    # the ext subset covers U+1E00-1E9F, so the new letters go there
    order = fe.getGlyphOrder()[:]; changed = False
    for cp, base in NEW.items():
        if cp in fe.getBestCmap(): continue
        name = 'uni%04X' % cp; gly, mtx = build(base); fe['glyf'][name] = gly; fe['hmtx'][name] = mtx; order.append(name)
        for t in fe['cmap'].tables:
            if t.isUnicode(): t.cmap[cp] = name
        changed = True
    if changed:
        fe.setGlyphOrder(order); fe['maxp'].numGlyphs = len(order)
        for tag in ('hdmx', 'LTSH', 'VDMX'):
            if tag in fe: del fe[tag]
        b = io.BytesIO(); fe.flavor = 'woff2'; fe.save(b); out = out.replace(ext.group(3), base64.b64encode(b.getvalue()).decode(), 1)
    if 0x2BB not in cmb and 'quoteleft' in fb.getGlyphOrder():
        order = fb.getGlyphOrder()[:]; pen = TTGlyphPen(None); gsb['quoteleft'].draw(pen); fb['glyf']['uni02BB'] = pen.glyph(); fb['hmtx']['uni02BB'] = fb['hmtx']['quoteleft']; order.append('uni02BB')
        for t in fb['cmap'].tables:
            if t.isUnicode(): t.cmap[0x2BB] = 'uni02BB'
        fb.setGlyphOrder(order); fb['maxp'].numGlyphs = len(order)
        for tag in ('hdmx', 'LTSH', 'VDMX'):
            if tag in fb: del fb[tag]
        b = io.BytesIO(); fb.flavor = 'woff2'; fb.save(b); out = out.replace(basic.group(3), base64.b64encode(b.getvalue()).decode(), 1)
    print(fam, 'done')
open(P, 'w').write(out)
