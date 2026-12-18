"""Cut a green-screen parts sheet into transparent PNG pieces, numbered in reading order.

    .venv/bin/python tools/cutout_extract.py SHEET.png OUT_DIR [--min-area 1500] [--rows 4]

Keys out the green (#00FF00-ish), removes green spill on the edges, splits the rest into connected pieces
(pieces closer than a few pixels are merged, so a pair of eyes stays one piece only if they touch),
and writes OUT_DIR/NN.png cropped to each piece with a small margin, plus OUT_DIR/index.png showing the numbers.
"""
import argparse
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage


def key(rgb):
    r, g, b = (rgb[..., i].astype(int) for i in range(3))
    greenness = g - np.maximum(r, b)
    alpha = np.clip((90 - greenness) / 50, 0, 1)  # >90 green = clear, <40 = solid, soft between
    out = rgb.copy()
    spill = (g > np.maximum(r, b)) & (alpha < 0.99)  # edges only: green skin keeps its colour
    out[..., 1] = np.where(spill, np.maximum(r, b), g)  # despill: green no higher than the other two
    return out, alpha


def name_pieces(folder, names):
    """Rename the numbered pieces main() wrote in FOLDER (01.png, 02.png... and any GIMP 01.xcf) to NAMES, given in
    the same reading order. Pieces already named stay as they are. Nothing stays numbered: the counts must match."""
    folder = Path(folder)
    numbered = sorted(p for p in folder.glob("[0-9][0-9].png"))
    if numbered and len(numbered) != len(names):
        raise SystemExit(f"{folder}: {len(numbered)} numbered pieces but {len(names)} names")
    for i, name in enumerate(names, 1):
        for ext in (".png", ".xcf"):
            src, dst = folder / f"{i:02d}{ext}", folder / f"{name}{ext}"
            if src.exists():
                if dst.exists():
                    raise SystemExit(f"{folder}: both {src.name} and {dst.name}: keep one")
                src.rename(dst)
    missing = [n for n in names if not (folder / f"{n}.png").exists()]
    if missing:
        raise SystemExit(f"{folder}: missing {', '.join(missing)}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("sheet")
    ap.add_argument("out")
    ap.add_argument("--min-area", type=int, default=1500)
    ap.add_argument("--gap", type=int, default=6, help="merge pieces closer than this many pixels")
    a = ap.parse_args()
    rgb = np.asarray(Image.open(a.sheet).convert("RGB"))
    rgb, alpha = key(rgb)
    solid = ndimage.binary_closing(alpha > 0.5, iterations=a.gap)
    solid = ndimage.binary_fill_holes(solid) if False else solid  # keep holes (the grip hand)
    labels, n = ndimage.label(solid)
    boxes = ndimage.find_objects(labels)
    pieces = []
    for i, sl in enumerate(boxes, 1):
        area = int((labels[sl] == i).sum())
        if area >= a.min_area:
            pieces.append((sl, i))
    # reading order: by row (centre y bucketed by piece height), then x
    h = rgb.shape[0]
    pieces.sort(key=lambda p: ((p[0][0].start + p[0][0].stop) // 2 // (h // 8), p[0][1].start))
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    index = Image.fromarray(rgb).convert("RGB")
    d = ImageDraw.Draw(index)
    m = 8
    for k, (sl, i) in enumerate(pieces, 1):
        y0, y1 = max(sl[0].start - m, 0), min(sl[0].stop + m, rgb.shape[0])
        x0, x1 = max(sl[1].start - m, 0), min(sl[1].stop + m, rgb.shape[1])
        mask = ndimage.binary_dilation(labels[y0:y1, x0:x1] == i, iterations=2)
        al = (alpha[y0:y1, x0:x1] * mask * 255).astype(np.uint8)
        Image.fromarray(np.dstack([rgb[y0:y1, x0:x1], al]), "RGBA").save(out / f"{k:02d}.png")
        d.rectangle([x0, y0, x1, y1], outline=(255, 0, 0), width=3)
        d.text((x0 + 6, y0 + 4), str(k), fill=(255, 0, 0), font_size=48)
        print(k, f"x{x0}-{x1} y{y0}-{y1}")
    index.save(out / "index.png")


if __name__ == "__main__":
    main()
