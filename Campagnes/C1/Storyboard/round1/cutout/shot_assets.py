"""Cut the shot-00 assets: props from goblin-weapons.png (white background, used as is), effects from art/fx.png
(green), the background layers (green keyed), and Chadbjorn's back-of-head piece (added to his pieces).

    .venv/bin/python Campagnes/C1/Storyboard/round1/cutout/shot_assets.py
"""
import json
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
CHAD = ROOT / "rules/art/characters/cutout/chadbjorn/pieces"


def rgba(rgb, alpha):
    return Image.fromarray(np.dstack([rgb, (np.clip(alpha, 0, 1) * 255).astype(np.uint8)]), "RGBA")


def pieces(img, min_area=800, close=3):
    """Connected pieces of an RGBA image, as (bbox, cropped RGBA), reading order."""
    a = np.asarray(img)[..., 3] > 128
    labels, _ = ndimage.label(ndimage.binary_closing(a, iterations=close))
    out = []
    for i, sl in enumerate(ndimage.find_objects(labels), 1):
        if (labels[sl] == i).sum() < min_area:
            continue
        y0, y1, x0, x1 = sl[0].start, sl[0].stop, sl[1].start, sl[1].stop
        mask = ndimage.binary_dilation(labels == i, iterations=2)[y0:y1, x0:x1]
        px = np.asarray(img)[y0:y1, x0:x1].copy()
        px[..., 3] = px[..., 3] * mask
        out.append(((x0, y0, x1, y1), Image.fromarray(px, "RGBA")))
    return out


def pick(found, x, y):
    """The piece whose box holds sheet point (x, y)."""
    for (x0, y0, x1, y1), im in found:
        if x0 <= x <= x1 and y0 <= y <= y1:
            return im
    raise KeyError((x, y))


def main():
    OUT.mkdir(exist_ok=True)

    # props: white background removed by flood fill from the border (the shields' off-white paint stays)
    sheet = np.asarray(Image.open(ROOT / "rules/art/characters/goblin-weapons.png").convert("RGB"))
    whiteish = sheet.min(axis=2) > 232
    labels, _ = ndimage.label(whiteish)
    border = set(np.unique(np.concatenate([labels[0], labels[-1], labels[:, 0], labels[:, -1]]))) - {0}
    bg = np.isin(labels, list(border))
    alpha = 1 - ndimage.binary_dilation(bg, iterations=1)
    found = pieces(rgba(sheet, alpha))
    for name, pt in {"axe": (400, 300), "sword": (1100, 520), "shield_red": (620, 1100), "shield_blue": (1360, 1100),
                     "shield_kite": (2215, 1150), "sling": (2160, 560)}.items():
        im = pick(found, *pt)
        if name == "sling":  # white trapped inside the cord's loops: the sling has no white paint, so clear it all
            px = np.asarray(im).copy()
            px[..., 3] = np.where(px[..., :3].min(axis=2) > 225, 0, px[..., 3])
            im = Image.fromarray(px, "RGBA")
        im.save(OUT / f"{name}.png")

    # effects
    rgb, al = key(np.asarray(Image.open(ART / "fx.png").convert("RGB")))
    for old in OUT.glob("fx-*.png"):
        old.unlink()
    found = pieces(rgba(rgb, al), 300, close=14)
    for name, pt in {"sweat1": (984, 264), "sweat2": (1152, 220), "sweat3": (1488, 220), "dust1": (768, 552),
                     "dust2": (1272, 552), "dust3": (1824, 552), "pebble1": (600, 874), "pebble2": (1080, 874),
                     "burst": (600, 1200), "trail": (1344, 1210), "stone": (2016, 1248)}.items():
        pick(found, *pt).save(OUT / f"fx-{name}.png")

    # sea: foam crests far out, splashes on the shore, a gull's two wing beats
    rgb, al = key(np.asarray(Image.open(ART / "sea-fx.png").convert("RGB")))
    found = pieces(rgba(rgb, al), 300, close=14)
    for name, pt in {"crest1": (439, 219), "crest2": (878, 260), "crest3": (1508, 233), "crest4": (2002, 233),
                     "splash1": (686, 617), "splash2": (1947, 617), "gull-up": (740, 1070),
                     "gull-down": (1810, 1124)}.items():
        pick(found, *pt).save(OUT / f"sea-{name}.png")

    rgb, al = key(np.asarray(Image.open(ART / "gull-standing-1.png").convert("RGB")))
    found = pieces(rgba(rgb, al), 2000, close=6)
    max(found, key=lambda p: p[1].size[0] * p[1].size[1])[1].save(OUT / "sea-gull-standing.png")

    # boulders fallen at the foot of the cliff
    rgb, al = key(np.asarray(Image.open(ART / "boulders-1.png").convert("RGB")))
    found = sorted(pieces(rgba(rgb, al), 20000, close=6), key=lambda p: (p[0][1] // 600, p[0][0]))
    for k, (_, im) in enumerate(found[:4], 1):
        im.save(OUT / f"boulder{k}.png")

    # two sailor beanies for the goblins (navy left, red right)
    rgb, al = key(np.asarray(Image.open(ART / "beanies-1.png").convert("RGB")))
    found = sorted(pieces(rgba(rgb, al), 2000, close=6), key=lambda p: p[0][0])
    found[0][1].save(OUT / "beanie-navy.png")
    found[1][1].save(OUT / "beanie-red.png")

    # a soft long shadow, cast toward us (the sun is low behind them): dark, fading to nothing at its far end
    w, h = 240, 720
    yy, xx = np.mgrid[0:h, 0:w]
    t = yy / h
    half = (0.5 - 0.18 * t) * w * (1 - 0.35 * t)
    centre = w / 2 - 0.12 * w * t  # leans a little to the left, the sun being on the right
    inside = np.clip((half - np.abs(xx - centre)) / 12, 0, 1)
    alpha = inside * 0.72 * (1 - t) ** 1.1
    px = np.zeros((h, w, 4), np.uint8)
    px[..., :3] = (12, 14, 26)
    px[..., 3] = (alpha * 255).astype(np.uint8)
    Image.fromarray(px, "RGBA").save(OUT / "shadow.png")

    # background layers
    Image.open(ART / "bg-sky.png").convert("RGBA").save(OUT / "bg-sky.png")
    for n in ("bg-cliff", "bg-beach"):
        rgb, al = key(np.asarray(Image.open(ART / f"{n}.png").convert("RGB")))
        rgba(rgb, al).save(OUT / f"{n}.png")

    # Chadbjorn's head from behind, fitted onto his front head's box
    rgb, al = key(np.asarray(Image.open(ART / "chad-head-back-1.png").convert("RGB")))
    back = rgba(rgb, al)
    back = back.crop(back.split()[3].point(lambda v: 255 if v > 128 else 0).getbbox())
    front = Image.open(CHAD / "head.png")
    box = front.split()[3].point(lambda v: 255 if v > 128 else 0).getbbox()
    fitted = Image.new("RGBA", front.size)
    fitted.paste(back.resize((box[2] - box[0], box[3] - box[1]), Image.LANCZOS), box[:2])
    fitted.save(CHAD / "head_back.png")
    meta = json.loads((CHAD / "pieces.json").read_text())
    meta["head_back"] = dict(meta["head"])
    (CHAD / "pieces.json").write_text(json.dumps(meta, indent=1))
    print(sorted(p.name for p in OUT.iterdir()))


if __name__ == "__main__":
    main()
