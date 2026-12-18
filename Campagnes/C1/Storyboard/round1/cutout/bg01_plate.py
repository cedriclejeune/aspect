"""Shot 01 background: one long plate (cliff + beach, green keyed) stitched from three Qwen panels, and a long sky.

    .venv/bin/python Campagnes/C1/Storyboard/round1/cutout/bg01_plate.py

Panels (prompts in prompts/bg01-strip-*.txt), left to right:
  Z = art/bg01-strip-0-1.png   the hiding place: cleft, leaning boulder, rockfall
  A = art/bg01-strip-1-1.png   two dead stumps, big boulder, the cliff stepping down
  B = art/bg01-strip-2b-1.png  the cliff's end, driftwood, open beach, the waterline (sea and sun come from the sky)
Z's cliff is lower than A's where they meet: Z's last columns are stretched upward (the foot and the rockfall stay put).
Light: low sun on the right (as in shot 00), shadows to the left.
Out: assets/bg01-plate.png (RGBA), assets/bg01-sky.png (RGB, shot 00's sky lengthened leftward), render/bg01-preview.jpg
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[5]
sys.path.insert(0, str(ROOT / "tools"))
from cutout_extract import key  # noqa: E402

HERE = Path(__file__).resolve().parent
ART, OUT = HERE / "art", HERE / "assets"

FOOT = 1100            # cliff foot row, the same in Z and A
Z_TOP = (1888, 400, 2688, 500)  # Z's rock top: row 400 at x 1888, row 500 at its right edge
A_TOP = 260            # A's rock top at its left edge
KEEP = 150             # rows above the foot left unstretched (rockfall, boulders)
ZA_FADE = 400          # Z/A overlap
PINES = 440            # rows of the pines and grass at the Z/A join (cut along a seam there)
A_CUT, B_X0, AB_FADE = 2060, 704, 240  # A/B join, found by matching the cliff-top profiles


def load(name):
    return np.asarray(Image.open(ART / name).convert("RGB")).astype(np.float32)


def raise_cliff(img):
    """Stretch the cliff of Z's right end upward so its top meets A's (smoothstep over Z_TOP's span)."""
    x0, t0, x1, t1 = Z_TOP
    h = img.shape[0]
    out = img.copy()
    rows = np.arange(h, dtype=np.float32)
    for x in range(x0, img.shape[1]):
        u = (x - x0) / (x1 - x0)
        s = u * u * (3 - 2 * u)
        top = t0 + (t1 - t0) * u          # where Z's top is in this column
        target = t0 + (A_TOP - t0) * s    # where it should be
        pivot = FOOT - KEEP
        k = (pivot - top) / (pivot - target)  # source rows per destination row, above the pivot
        src = np.where(rows >= pivot, rows, np.where(rows >= target, pivot - (pivot - rows) * k, top - (target - rows)))
        for c in range(3):
            out[:, x, c] = np.interp(src, rows, img[:, x, c])
    return out


def fade(left, right, w):
    """Cross-fade the last w columns of left with the first w of right."""
    t = np.linspace(0, 1, w, dtype=np.float32)[None, :, None]
    mid = left[:, -w:] * (1 - t) + right[:, :w] * t
    return np.concatenate([left[:, :-w], mid, right[:, w:]], axis=1)


def gain(a, b):
    """Per-channel gain bringing b's non-green pixels to a's mean."""
    pa, pb = a.reshape(-1, 3), b.reshape(-1, 3)
    m = (pa[:, 1] < pa[:, 0] + 40) & (pb[:, 1] < pb[:, 0] + 40)
    return pa[m].mean(0) / pb[m].mean(0)


def main():
    Z, A, B = load("bg01-strip-0-1.png"), load("bg01-strip-1-1.png"), load("bg01-strip-2b-1.png")
    Z = raise_cliff(Z)
    Z = np.clip(Z * gain(A[:, :ZA_FADE], Z[:, -ZA_FADE:]), 0, 255)
    B = np.clip(B * gain(A[:, A_CUT:A_CUT + AB_FADE], B[:, B_X0:B_X0 + AB_FADE]), 0, 255)
    za = fade(Z, A[:, :A_CUT + AB_FADE], ZA_FADE)
    # the pines and the grass are not cross-faded (two rows of pines would ghost): they are cut along the seam of
    # least difference between Z and A, which runs between the trees; the cliff face below is cross-faded
    zo, ao = Z[:PINES, -ZA_FADE:], A[:PINES, :ZA_FADE]
    cost = np.abs(zo - ao).sum(2)
    cost[:, :40] += 1e5  # keep off the panels' own edges
    cost[:, -40:] += 1e5
    acc = cost.copy()
    for y in range(1, PINES):
        prev = acc[y - 1]
        acc[y] += np.minimum(prev, np.minimum(np.r_[1e9, prev[:-1]], np.r_[prev[1:], 1e9]))
    path = np.empty(PINES, int)
    path[-1] = int(np.argmin(acc[-1]))
    for y in range(PINES - 2, -1, -1):
        c = path[y + 1]
        lo, hi = max(c - 1, 0), min(c + 2, ZA_FADE)
        path[y] = lo + int(np.argmin(acc[y, lo:hi]))
    cut = (np.arange(ZA_FADE)[None, :] >= path[:, None])[..., None]
    seam = np.where(cut, ao, zo)
    x = Z.shape[1] - ZA_FADE
    w = np.clip((PINES - np.arange(PINES)) / 60, 0, 1)[:, None, None]  # last 60 rows: blend into the cross-fade
    za[:PINES, x:x + ZA_FADE] = seam * w + za[:PINES, x:x + ZA_FADE] * (1 - w)
    plate = fade(za, B[:, B_X0:], AB_FADE)
    b_left = plate.shape[1] - (B.shape[1] - B_X0)  # B's column B_X0 in plate coordinates

    rgb, al = key(plate.astype(np.uint8))
    # past the cliff's end B has a white glare in the sky: cut everything above the waterline there
    opaque = al > 0.5
    tops = np.array([np.argmax(opaque[:, x]) if opaque[:, x].any() else 0 for x in range(plate.shape[1])])
    xs = np.arange(b_left + 1300 - B_X0, b_left + 2100 - B_X0)  # B x 1300..2100: open beach, no glare
    fit = np.polyfit(xs, tops[xs], 1)
    for x in range(xs[0], plate.shape[1]):
        al[: int(np.polyval(fit, x)) + 6, x] = 0
    # green spill on the wet sand near the waterline (no pines down there)
    low = rgb[1000:].astype(np.int16)
    low[..., 1] = np.minimum(low[..., 1], np.maximum(low[..., 0], low[..., 2]) - 2)
    rgb = rgb.copy()
    rgb[1000:] = low.astype(np.uint8)
    # soft edges take the colour of the nearest solid pixel (the keyed fringe is olive and turns the sea green)
    _, (iy, ix) = ndimage.distance_transform_edt(al < 0.98, return_indices=True)
    rgb = rgb[iy, ix]
    # the soft edge of the key keeps an olive tint: edge pixels take the colour of the nearest opaque pixel
    solid = al > 0.97
    iy, ix = ndimage.distance_transform_edt(~solid, return_distances=False, return_indices=True)
    edge = (al > 0) & ~solid
    rgb[edge] = rgb[iy[edge], ix[edge]]
    plate_rgba = np.dstack([rgb, (np.clip(al, 0, 1) * 255).astype(np.uint8)])
    Image.fromarray(plate_rgba, "RGBA").save(OUT / "bg01-plate.png")

    # sky: shot 00's sea and sky, sun on the right; lengthened leftward with mirrored copies of its sunless left part
    sky = np.asarray(Image.open(ART / "bg-sky.png").convert("RGB")).astype(np.float32)
    part = sky[:, :1600]
    long = sky
    for k in range(3):
        piece = part[:, ::-1] if k % 2 == 0 else part
        long = fade(piece, long, 200)
    Image.fromarray(long.astype(np.uint8)).save(OUT / "bg01-sky.png")

    # preview: sky behind the plate, its horizon just above the waterline, its sun near the plate's right end
    W, H = plate.shape[1], plate.shape[0]
    sk = Image.fromarray(long.astype(np.uint8))
    sk = sk.resize((sk.width * 3 // 2, sk.height * 3 // 2), Image.LANCZOS)  # horizon row 691 -> 1036
    canvas = Image.new("RGB", (W, H))
    canvas.paste(sk, (W - sk.width + 500, 1040 - 1036))  # the sun near the plate's right end
    canvas.paste(Image.fromarray(plate_rgba, "RGBA"), (0, 0), Image.fromarray(plate_rgba, "RGBA"))
    canvas.resize((W // 4, H // 4), Image.LANCZOS).save(HERE / "render" / "bg01-preview.jpg", quality=88)
    print(W, H, "sky", sk.size)


if __name__ == "__main__":
    main()
