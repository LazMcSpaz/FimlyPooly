# Remove the flat grey studio background from the unique-character sheets (the other sheets are cream; see cutbg.py).
# Flood inward from each cell's edges through low-colour pixels close to the grey read at the cell's top corners,
# allowing only small steps between neighbours, so grey skin, stone and steel inside the outline stay.
import sys, numpy as np, cv2
from PIL import Image
src, out, cols, rows = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
im = np.array(Image.open(src).convert('RGB')); H, W, _ = im.shape; alpha = np.full((H, W), 255, np.uint8)
for r in range(rows):
  for c in range(cols):
    y0, y1, x0, x1 = r * H // rows, (r + 1) * H // rows, c * W // cols, (c + 1) * W // cols
    cell = im[y0:y1, x0:x1].astype(np.int16); h, w, _ = cell.shape
    ref = np.median(np.concatenate([cell[4:20, 4:20].reshape(-1, 3), cell[4:20, -20:-4].reshape(-1, 3)]), axis=0)
    near = (np.abs(cell - ref).max(2) <= 16) & ((cell.max(2) - cell.min(2)) < 22)
    mask = np.zeros((h + 2, w + 2), np.uint8); mask[1:-1, 1:-1][~near] = 1
    img = np.ascontiguousarray(cell.astype(np.uint8)[:, :, ::-1])
    seeds = [(x, y) for y in (0, 2, h - 1, h - 3) for x in range(0, w, 3)] + [(x, y) for x in (0, 2, w - 1, w - 3) for y in range(0, h, 3)]
    for (x, y) in seeds:
      if near[y, x] and mask[y + 1, x + 1] == 0: cv2.floodFill(img, mask, (x, y), 0, (3, 3, 3), (3, 3, 3), 4 | cv2.FLOODFILL_MASK_ONLY | (2 << 8))
    bg = mask[1:-1, 1:-1] == 2
    bg = cv2.dilate(bg.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool) & near | bg
    alpha[y0:y1, x0:x1][bg] = 0
Image.fromarray(np.dstack([im, alpha])).save(out)
