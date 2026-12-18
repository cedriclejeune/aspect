"""Cut the archers' gear into assets/: quiver.png, quiver-strap.png (art/quiver-2.png, prompts/quiver.txt), and
archers-rock.png (rocks/slab.png without its green fringe).   .venv/bin/python ABS/archer_assets.py"""
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

H = Path(__file__).resolve().parent
a = np.asarray(Image.open(H / "art/quiver-2.png").convert("RGB")).astype(int)
m = np.minimum(a[..., 0], a[..., 2]) - a[..., 1]          # magenta-ness
al = np.clip((110 - m) / 60, 0, 1)
for c in (0, 2):                                          # despill: no magenta left anywhere
    a[..., c] -= np.maximum(m, 0)
light = a.min(axis=2) > 95                                # the feathers: whiter, they are tiny on screen
a[light] = np.clip(a[light] * 1.25, 0, 245).astype(int)
px = np.dstack([a, al * 255]).clip(0, 255).astype(np.uint8)
lab, n = ndimage.label(ndimage.binary_closing(al > .5, iterations=6))
big = sorted(range(1, n + 1), key=lambda i: -(lab == i).sum())[:2]
big.sort(key=lambda i: np.where(lab == i)[1].mean())
for i, name in zip(big, ("quiver", "quiver-strap")):
    q = px.copy()
    q[..., 3] = q[..., 3] * ndimage.binary_dilation(lab == i, iterations=2)
    ys, xs = np.where(q[..., 3] > 30)
    q = q[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    im = Image.fromarray(q)
    im = im.resize((im.width * 4 // 10, im.height * 4 // 10), Image.LANCZOS)   # seen small: no sparkle
    im.save(H / f"assets/{name}.png")
    print(name, q.shape)
s = np.asarray(Image.open(H / "assets/rocks/slab.png").convert("RGBA")).astype(int).copy()
g = np.maximum(s[..., 0], s[..., 2])
s[..., 1] = np.minimum(s[..., 1], g)
edge = ndimage.binary_erosion(s[..., 3] > 100, iterations=3)
s[..., 3] = np.where(edge, s[..., 3], 0)
Image.fromarray(s.astype(np.uint8)).save(H / "assets/archers-rock.png")
print("rock", s.shape)
