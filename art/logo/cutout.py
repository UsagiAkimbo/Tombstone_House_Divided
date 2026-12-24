"""Cut the Tombstone: House Divided logo out of its black background.
Usage: python3 -I cutout.py src.png out_dir
- Background is keyed by brightness (max channel) with a soft ramp so antialiased edges and the dark-red
  drop shadow fade cleanly; colour is un-premultiplied against black so edges don't go grey on light pages.
- Dark detail *inside* the art (skull eye sockets, horn linework, distressing specks in letters) stays opaque:
  enclosed dark holes smaller than a limit are filled. Letter counters (big enclosed holes) stay see-through.
"""
import sys, os
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
im = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
H, W, _ = im.shape
mx = im.max(2)

T0, T1 = 9.0, 46.0
key = np.clip((mx - T0) / (T1 - T0), 0, 1)
key = key * key * (3 - 2 * key)  # smoothstep

fg = mx > 30
# bridge thin dark linework so it counts as enclosed
closed = ndi.binary_closing(fg, structure=np.ones((5, 5), bool), iterations=1)
holes = ndi.binary_fill_holes(closed) & ~closed
lab, n = ndi.label(holes)
areas = ndi.sum(np.ones_like(lab), lab, index=np.arange(1, n + 1))
# skull box (scaled to the source size) allows larger enclosed holes: eye sockets, nasal cavity
sx0, sx1, sy0, sy1 = int(W * .40), int(W * .62), int(H * .05), int(H * .82)
cy, cx = np.array(ndi.center_of_mass(holes, lab, np.arange(1, n + 1))).T if n else (np.array([]), np.array([]))
small_lim = 900 * (W / 2022) ** 2
skull_lim = 9000 * (W / 2022) ** 2
keep = np.zeros(n + 1, bool)
for i in range(n):
    inside_skull = sx0 <= cx[i] <= sx1 and sy0 <= cy[i] <= sy1
    keep[i + 1] = areas[i] <= (skull_lim if inside_skull else small_lim)
fill = keep[lab]
inner = ndi.binary_erosion(closed | fill, structure=np.ones((3, 3), bool), iterations=1)
alpha = key.copy()
alpha[inner | fill] = 1.0
alpha = np.clip(alpha, 0, 1)

# un-premultiply against black where alpha came from the key (edges)
rgb = im.copy()
edge = (alpha > 0.02) & (alpha < 0.999) & ~fill
rgb[edge] = np.clip(im[edge] / np.maximum(alpha[edge, None], 0.45), 0, 255)  # partial: faint edges stay dark, like a soft shadow
rgb[alpha <= 0.02] = 0

a8 = (alpha * 255 + .5).astype(np.uint8)
rgba = np.dstack([rgb.astype(np.uint8), a8])
# crop to content with a small margin
ys, xs = np.nonzero(a8 > 3)
m = 6
y0, y1, x0, x1 = max(0, ys.min() - m), min(H, ys.max() + m + 1), max(0, xs.min() - m), min(W, xs.max() + m + 1)
rgba = rgba[y0:y1, x0:x1]
full = Image.fromarray(rgba, 'RGBA')
full.save(os.path.join(out, 'Tombstone-HouseDivided-logo.png'), optimize=True)
print('crop', (x0, y0, x1, y1), 'size', full.size, 'holes kept', int(keep.sum()), 'of', n)

# checks on light and dark backgrounds
for name, col in (('check-dark', (24, 16, 10)), ('check-light', (236, 226, 204)), ('check-red', (120, 40, 20))):
    bg = Image.new('RGBA', full.size, col + (255,))
    bg.alpha_composite(full)
    bg.convert('RGB').save(os.path.join(out, name + '.jpg'), quality=88)
