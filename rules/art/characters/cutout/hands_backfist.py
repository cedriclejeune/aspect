"""Cut the back-of-hand fists (hand_backfist_r/_l) from CHAR/parts/hands-backfist.png into CHAR/pieces/.

    .venv/bin/python rules/art/characters/cutout/hands_backfist.py [chadbjorn] [goblin]

Each sheet holds two fists seen from the back, wrist down. Anatomy decides the side: his RIGHT fist seen from the
back has the thumb on the image LEFT (the outer side), so the sheet's right-hand drawing is hand_backfist_r.
Each piece is keyed, cropped, padded 2 px and scaled to the height of that character's hand_fist_r.png.
Prints each piece's size and wrist point (centre of the cut edge, and the joints()-style "bottom" point that
prep_*.py would write), in piece pixels from the top-left. Does not touch pieces.json.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[3] / "tools"))
from cutout_extract import key  # noqa: E402

CAP = 0.08  # as in prep_chadbjorn.py


def wrist(im):
    a = np.asarray(im)[..., 3]
    rows = np.nonzero(a.max(axis=1) > 128)[0]
    top, bot = rows[0], rows[-1]
    xs = np.nonzero(a[bot - 3:bot + 1].max(axis=0) > 128)[0]
    edge = ((xs[0] + xs[-1]) / 2, float(bot))
    c = int(CAP * (bot - top))
    ys, xs = np.nonzero(a[bot - 2 * c:bot] > 128)
    return edge, (float(xs.mean()), float(bot - 2 * c + ys.mean()))


def cut(char):
    rgb, alpha = key(np.asarray(Image.open(HERE / char / "parts" / "hands-backfist.png").convert("RGB")))
    solid = ndimage.binary_closing(alpha > 0.5, iterations=6)
    labels, n = ndimage.label(solid)
    areas = ndimage.sum(solid, labels, range(1, n + 1))
    big = [i + 1 for i in np.argsort(areas)[::-1][:2]]
    boxes = sorted(((ndimage.find_objects(labels)[i - 1], i) for i in big), key=lambda b: b[0][1].start)
    target = Image.open(HERE / char / "pieces" / "hand_fist_r.png").height
    for side, (sl, i) in zip(("l", "r"), boxes):  # image left = his left fist, image right = his right fist
        m = 2
        y0, y1, x0, x1 = sl[0].start, sl[0].stop, sl[1].start, sl[1].stop
        mask = ndimage.binary_dilation(labels[y0:y1, x0:x1] == i, iterations=2)
        al = (alpha[y0:y1, x0:x1] * mask * 255).astype(np.uint8)
        piece = Image.fromarray(np.dstack([rgb[y0:y1, x0:x1], al]), "RGBA")
        s = (target - 2 * m) / piece.height
        piece = piece.resize((round(piece.width * s), target - 2 * m), Image.LANCZOS)
        out = Image.new("RGBA", (piece.width + 2 * m, target))
        out.paste(piece, (m, m))
        name = f"hand_backfist_{side}"
        out.save(HERE / char / "pieces" / f"{name}.png")
        edge, bottom = wrist(out)
        print(f"{char}/{name}: size {out.size}, wrist edge centre ({edge[0]:.1f}, {edge[1]:.1f}), "
              f"joints bottom ({bottom[0]:.1f}, {bottom[1]:.1f}), scale {s:.3f}")


if __name__ == "__main__":
    for c in sys.argv[1:] or ["chadbjorn", "goblin"]:
        cut(c)
