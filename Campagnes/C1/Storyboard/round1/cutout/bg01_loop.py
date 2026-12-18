"""Shot 01 background, looping layers (a flat side view, no end to the cliff): replaces the long bg01 plate.

    .venv/bin/python Campagnes/C1/Storyboard/round1/cutout/bg01_loop.py

Images (Qwen, prompts in prompts/bg01-loop-*.txt):
  art/bg01-loop-cliffb-1.png   cliff face + pines, its top sloping a little to the right
  art/bg01-loop-groundb-1.png  shingle (only its bottom band is used: the rock row above it shrinks to the right)
  art/bg01-loop-rocks-{1,2}.png  16 separate rocks
Out (assets/):
  bg01-loop-cliff.png   RGBA, the top levelled, the ends joined (tiles left to right without a seam)
  bg01-loop-ground.png  RGBA, shingle band + a row of rocks along its back edge, also tiling
  rocks/NAME.png        each rock alone (the foreground rocks of the shot)
  render/bg01-loop-preview.jpg  two tiles of each layer
"""
import random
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

CLIFF_FOOT = 1329        # cliff image row of the foot (level)
LOOP_OVERLAP = 360       # columns shared by a tile's end and its start (joined along the seam of least difference)
SHINGLE_ROW = 1110       # ground image: the shingle band starts here (the rock row above is not used)
GROUND_H = 1100          # ground tile height; the shingle band sits at its bottom
ROW_BOTTOM = 0.10        # base rocks: their bottoms this fraction of the shingle band below its top edge
ROW_SCALE = (0.32, 0.50) # base rocks: scale range against the sheet
ROW_GAP = (-110, -15)     # base rocks: px between neighbours (negative = overlapping)
SEED = 3
ROCK_NAMES = ["boulder", "rock-tall", "slab", "rocks-pair", "rock-seaweed", "rock-round", "rock-cracked", "stones-heap"]


def rgba(name):
    im = np.asarray(Image.open(ART / name).convert("RGB"))
    rgb, al = key(im)
    return np.dstack([rgb.astype(np.float32), al.astype(np.float32) * 255])


def cliff_top(img):
    """Per column, the first row of a run of 30 grey (rock) rows; a straight line fitted through them, outliers out."""
    r, g, b, a = (img[..., i] for i in range(4))
    grey = (a > 230) & (np.abs(r - b) < 40) & (g < r + 25) & (r > 110)
    run = ndimage.minimum_filter1d(grey.astype(np.uint8), 30, axis=0, origin=-15)
    xs, ys = [], []
    for x in range(0, img.shape[1], 8):
        hit = np.where(run[:CLIFF_FOOT - 200, x])[0]
        if len(hit):
            xs.append(x)
            ys.append(hit[0])
    xs, ys = np.array(xs), np.array(ys)
    keep = np.ones(len(xs), bool)
    for _ in range(4):
        fit = np.polyfit(xs[keep], ys[keep], 1)
        res = ys - np.polyval(fit, xs)
        keep = np.abs(res) < max(25, 2 * res[keep].std())
    return fit


def level(img, fit):
    """Stretch each column between the foot and the fitted top so the top is level (at its left-edge height); the
    pines and grass above ride along unstretched."""
    target = np.polyval(fit, 0)
    h = img.shape[0]
    rows = np.arange(h, dtype=np.float32)
    out = img.copy()
    for x in range(img.shape[1]):
        top = np.polyval(fit, x)
        k = (CLIFF_FOOT - top) / (CLIFF_FOOT - target)
        src = np.where(rows >= CLIFF_FOOT, rows,
                       np.where(rows >= target, CLIFF_FOOT - (CLIFF_FOOT - rows) * k, top - (target - rows)))
        src = np.clip(src, 0, h - 1)
        for c in range(4):
            out[:, x, c] = np.interp(src, rows, img[:, x, c])
    return out


def loop(img, w=LOOP_OVERLAP):
    """A tile whose right edge runs on into its left edge: the last w columns and the first w overlap, cut along the
    vertical seam of least difference, blended 8 px either side of it."""
    right, left = img[:, -w:], img[:, :w]
    cost = np.abs(right - left).sum(2)
    cost[:, :30] += 1e6
    cost[:, -30:] += 1e6
    acc = cost.copy()
    for y in range(1, acc.shape[0]):
        p = acc[y - 1]
        acc[y] += np.minimum(p, np.minimum(np.r_[1e12, p[:-1]], np.r_[p[1:], 1e12]))
    path = np.empty(acc.shape[0], int)
    path[-1] = int(np.argmin(acc[-1]))
    for y in range(acc.shape[0] - 2, -1, -1):
        c = path[y + 1]
        lo, hi = max(c - 1, 0), min(c + 2, w)
        path[y] = lo + int(np.argmin(acc[y, lo:hi]))
    t = np.clip((np.arange(w)[None, :] - path[:, None] + 8) / 16, 0, 1)[..., None]  # 0 = right end, 1 = left start
    join = right * (1 - t) + left * t
    return np.concatenate([img[:, w:-w], join], axis=1)


def cut_rocks(name, suffix):
    img = rgba(name)
    solid = img[..., 3] > 128
    lab, n = ndimage.label(ndimage.binary_dilation(solid, iterations=12))
    boxes = ndimage.find_objects(lab)
    big = [(i + 1, s) for i, s in enumerate(boxes) if (lab[s] == i + 1).sum() > 20000]
    if len(big) != len(ROCK_NAMES):
        raise SystemExit(f"{name}: {len(big)} rocks, expected {len(ROCK_NAMES)}")
    mid = img.shape[0] / 2
    big.sort(key=lambda b: ((b[1][0].start + b[1][0].stop) / 2 > mid, b[1][1].start))
    out = {}
    for (i, s), nm in zip(big, ROCK_NAMES):
        piece = img[s].copy()
        piece[..., 3] *= lab[s] == i
        ys = np.where(piece[..., 3].max(1) > 20)[0]  # trim to the drawing (the dilation added a margin)
        xs = np.where(piece[..., 3].max(0) > 20)[0]
        piece = piece[ys[0]:ys[-1] + 1, xs[0]:xs[-1] + 1]
        out[f"{nm}{suffix}"] = piece
    return out


def paste(canvas, piece, x, bottom):
    """Alpha-over PIECE onto CANVAS with its bottom-left at (x, bottom); wraps round the canvas width."""
    h, w = piece.shape[:2]
    W = canvas.shape[1]
    y0 = bottom - h
    for dx in (0, -W, W):
        x0 = x + dx
        a0, a1 = max(x0, 0), min(x0 + w, W)
        if a0 >= a1:
            continue
        src = piece[max(0, -y0):, a0 - x0:a1 - x0]
        dst = canvas[max(y0, 0):max(y0, 0) + src.shape[0], a0:a1]
        al = src[..., 3:4] / 255
        dst[..., :3] = src[..., :3] * al + dst[..., :3] * (1 - al)
        dst[..., 3:4] = 255 * (al + dst[..., 3:4] / 255 * (1 - al))


def scaled(piece, s):
    im = Image.fromarray(piece.clip(0, 255).astype(np.uint8), "RGBA")
    return np.asarray(im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)).astype(np.float32)


def save(arr, path):
    a = arr.clip(0, 255).astype(np.uint8)
    # soft edges take the colour of the nearest solid pixel (the keyed fringe stays olive otherwise)
    solid = a[..., 3] > 247
    iy, ix = ndimage.distance_transform_edt(~solid, return_distances=False, return_indices=True)
    edge = (a[..., 3] > 0) & ~solid
    a[edge, :3] = a[iy[edge], ix[edge], :3]
    Image.fromarray(a, "RGBA").save(path)
    return a


def main():
    # cliff
    cliff = rgba("bg01-loop-cliffb-1.png")
    fit = cliff_top(cliff)
    cliff = loop(level(cliff, fit))
    cliff_px = save(cliff, OUT / "bg01-loop-cliff.png")

    # rocks
    rocks = {**cut_rocks("bg01-loop-rocks-1.png", ""), **cut_rocks("bg01-loop-rocks-2.png", "-b")}
    (OUT / "rocks").mkdir(exist_ok=True)
    for nm, p in rocks.items():
        save(p, OUT / "rocks" / f"{nm}.png")

    # ground: the shingle band looped, then a row of rocks along its back edge, wrapping round the tile
    shingle = loop(rgba("bg01-loop-groundb-1.png")[SHINGLE_ROW:])
    shingle[..., 3] = 255
    W = shingle.shape[1]
    ground = np.zeros((GROUND_H, W, 4), np.float32)
    band_top = GROUND_H - shingle.shape[0]
    ground[band_top:] = shingle
    rng = random.Random(SEED)
    names = sorted(rocks)
    x, row = 0, []
    while x < W:
        p = scaled(rocks[rng.choice(names)], rng.uniform(*ROW_SCALE))
        row.append((x, p))
        x += p.shape[1] + rng.randint(*ROW_GAP)
    # the last rock must not run into the first one past the wrap: squeeze the row to the tile width
    k = W / x
    bottom = band_top + int(shingle.shape[0] * ROW_BOTTOM)
    for (x0, p) in sorted(row, key=lambda r: r[1].shape[0], reverse=True):  # big ones behind, small ones in front
        paste(ground, p, int(x0 * k), bottom + rng.randint(-6, 6))
    ground_px = save(ground, OUT / "bg01-loop-ground.png")

    # preview: two tiles of each, the ground at the cliff's scale x 1.6 (as in the shot)
    c = Image.fromarray(np.concatenate([cliff_px, cliff_px], 1), "RGBA")
    g = Image.fromarray(np.concatenate([ground_px, ground_px], 1), "RGBA")
    pv = Image.new("RGB", (c.width, c.height + 300), (200, 215, 230))
    pv.paste(c, (0, 0), c)
    pv.paste(g, (0, pv.height - g.height), g)
    pv.resize((pv.width // 4, pv.height // 4), Image.LANCZOS).save(HERE / "render" / "bg01-loop-preview.jpg", quality=88)
    print("cliff", cliff_px.shape[1::-1], "top fit", fit, "| ground", ground_px.shape[1::-1], "band top", band_top,
          "| rocks", len(rocks))


if __name__ == "__main__":
    main()
