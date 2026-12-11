# Remove the plain cream background from a portrait sheet so the game can paint a colour behind each face.
#  1. From the cell's edges, flood inward through pale, low-colour pixels, allowing small steps between
#     neighbours, so a background that shades from cream to grey-cream is still followed.
#  2. Measure the colours the flood found (a few tones), then also clear enclosed spots elsewhere in the
#     cell (gaps between strands of hair) that match those tones almost exactly. Eye whites and pale skin
#     highlights are enclosed too, but they don't match the background that closely, so they stay.
#  3. Eat the pale fringe where the painted edge blends into the background.
import sys, numpy as np, cv2
from PIL import Image

def cut_cell(cell):
    h, w, _ = cell.shape; c16 = cell.astype(np.int16)
    # how warm this cell's background is, read from its two top corners; steel, eye whites and silver
    # hair are cooler than a warm cream, so on warm sheets they can't be mistaken for it
    wr = c16[:, :, 0] - c16[:, :, 2]; corner = [wr[3:14, 3:14].mean(), wr[3:14, -14:-3].mean()]
    warm = wr >= min(min(corner) - 8, 10)
    pale = (c16.sum(2) > 540) & ((c16.max(2) - c16.min(2)) < 48) & warm
    mask = np.zeros((h + 2, w + 2), np.uint8); mask[1:-1, 1:-1][~pale] = 1  # walls the flood can't cross
    img = np.ascontiguousarray(cell[:, :, ::-1])
    ins = [0, 1, 4, 8, 12]  # also a little inside, in case a grid line runs along the cell edge
    seeds = [(x, y) for i in ins for y in (i, h - 1 - i) for x in range(0, w, 3)] + [(x, y) for i in ins for x in (i, w - 1 - i) for y in range(0, h, 3)]
    for (x, y) in seeds:
        if pale[y, x] and mask[y + 1, x + 1] == 0:
            cv2.floodFill(img, mask, (x, y), 0, (5, 5, 5), (5, 5, 5), 4 | cv2.FLOODFILL_MASK_ONLY | (2 << 8))
    bg = mask[1:-1, 1:-1] == 2
    if bg.sum() < 200: return np.zeros((h, w), bool)
    found = c16[bg]
    # a few tones of the found background, by brightness
    br = found.sum(1); qs = np.quantile(br, [.1, .35, .65, .9]); tones = [found[np.abs(br - q) < 12].mean(0) for q in qs if (np.abs(br - q) < 12).any()]
    d = np.min([np.abs(c16 - t).max(2) for t in tones], axis=0)
    near = (d <= 7) & pale & ~bg
    n, lab = cv2.connectedComponents(near.astype(np.uint8), connectivity=8)
    dist = cv2.distanceTransform((~bg).astype(np.uint8), cv2.DIST_L2, 3)  # how far each pixel is from the outside
    reach = .07 * w  # gaps in hair sit near the outline; pale spots deep inside the face are skin, not background
    for i in range(1, n):
        comp = lab == i
        if comp.sum() >= 4 and dist[comp].min() <= reach: bg |= comp
    k = max(2, round(w / 110))
    grown = cv2.dilate(bg.astype(np.uint8), np.ones((2 * k + 1, 2 * k + 1), np.uint8)).astype(bool)
    bg |= grown & (c16.sum(2) > 360) & ((c16.max(2) - c16.min(2)) < 70)
    return bg

def cut(src, dst, cols, rows):
    im = np.asarray(Image.open(src).convert('RGB')); H, W, _ = im.shape
    a = np.full((H, W), 255, np.uint8); cw, ch = W / cols, H / rows
    for r in range(rows):
        for c in range(cols):
            x0, x1, y0, y1 = int(c * cw), int((c + 1) * cw), int(r * ch), int((r + 1) * ch)
            a[y0:y1, x0:x1][cut_cell(im[y0:y1, x0:x1])] = 0
    Image.fromarray(np.dstack([im, a]), 'RGBA').save(dst)
    print(dst, 'clear', round((a == 0).mean() * 100, 1), '%')

if __name__ == '__main__': cut(sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]))
