# Hand-clean for unique portrait cells: remove thin loose strands left outside the figure by the background cut.
# Opening the alpha mask (3x3) drops 1-2 px wide strands; the largest remaining piece is the figure; pixels more
# than 1 px outside it are cleared. Usage: python3 clean_uq.py portraits.png <groupRow> <index> [<index>...]
import sys, numpy as np, cv2
from PIL import Image
f, row0, idxs = sys.argv[1], int(sys.argv[2]), [int(x) for x in sys.argv[3:]]
im = np.array(Image.open(f).convert('RGBA')); S = 56; cols = im.shape[1] // S
for i in idxs:
    r, c = row0 + i // cols, i % cols; cell = im[r*S:(r+1)*S, c*S:(c+1)*S]
    m = (cell[:, :, 3] > 0).astype(np.uint8); op = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(op, connectivity=8)
    body = (lab == 1 + int(np.argmax(st[1:, 4]))).astype(np.uint8) if n > 1 else op
    keep = cv2.dilate(body, np.ones((3, 3), np.uint8)).astype(bool)
    cell[~keep] = 0; print('cell', i, 'cleared', int((m.astype(bool) & ~keep).sum()), 'px')
Image.fromarray(im).save(f)
