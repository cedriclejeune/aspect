"""Gather the goblin's cutout pieces into goblin/pieces/ with their joints, for build_rig.py -- goblin.

    .venv/bin/python tools/cutout_extract.py goblin/parts/parts-body-1.png build/gob-body1
    .venv/bin/python tools/cutout_extract.py goblin/parts/parts-body-2.png build/gob-body2
    .venv/bin/python tools/cutout_extract.py goblin/parts/parts-face-hands-1.png build/gob-face
    .venv/bin/python rules/art/characters/cutout/prep_goblin.py

The arms and legs are drawn whole on the sheet (no seams). build_rig.py expects an upper and a lower limb piece, so each
whole limb is described twice, both in the same image frame: "upper_arm" from shoulder to elbow, "forearm" from elbow to
wrist (and "thigh"/"shin" for the leg), plus "arm"/"leg" for the image itself.
State names follow Chadbjorn's so the clips drive both rigs: eyes smug = sly, angry = furious; brows vain = scheming;
mouth pout = sneer, smirk = grin.
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

from prep_chadbjorn import joints, scaled

sys.path.insert(0, str(Path(__file__).resolve().parents[4] / "tools"))
from cutout_extract import key, name_pieces  # noqa: E402

ROOT = Path(__file__).resolve().parents[4]
PARTS = Path(__file__).resolve().parent / "goblin" / "parts"
FOOT_SCALE = 0.75
BUILD = ROOT / "build"
OUT = Path(__file__).resolve().parent / "goblin" / "pieces"
FACE_SCALE = 0.36   # face sheet -> body sheet
HAND_SCALE = 0.34

# each cut folder's pieces in cutout_extract's reading order: name_pieces() renames 01.png... to these
EYES = ["open", "smug", "closed", "scared", "angry"]
BROWS = ["neutral", "vain", "scared", "frown"]
MOUTHS = ["pout", "smirk", "scream", "gritted", "oh", "flat"]
HANDS = ["open", "fist", "grip", "flat"]
NAMES = {
    "gob-body1": ["head", "ear", "ear_2", "neck", "torso", "arm", "arm_2", "arm_3", "legs", "foot", "foot_2"],
    "gob-body2": ["head", "ear", "ear_2", "neck", "torso", "hips", "arm", "arm_bent", "leg_2", "hand_big", "leg",
                  "foot", "foot_2"],
    "gob-face": [f"eyes_{st}_{s}" for st in EYES for s in "rl"]
                + ["brows_neutral_r", "brows_neutral_l", "brows_vain_r", "brows_vain_l", "brows_spare",
                   "brows_scared_r", "brows_scared_l", "brows_frown_r", "brows_frown_l"]
                + [f"mouth_{st}" for st in MOUTHS] + [f"hand_{st}" for st in HANDS],
}

# where things sit on the earless head piece (head pixels): eyes, brows, mouth, and the ears' bases
FACE = {"eye_r": (138, 338), "eye_l": (282, 338), "brow_r": (135, 296), "brow_l": (285, 296), "mouth": (212, 478),
        "ear_r": (48, 262), "ear_l": (387, 262)}


def load(folder, name):
    return Image.open(BUILD / folder / f"{name}.png")


def cut_hand(im):
    """Cut the hand off a whole arm at the wrist: the narrowest row in the bottom third."""
    a = np.asarray(im)[..., 3] > 128
    rows = np.nonzero(a.any(axis=1))[0]
    top, bot = rows[0], rows[-1]
    h = bot - top
    lo, hi = int(top + 0.62 * h), int(top + 0.85 * h)
    widths = [a[y].sum() for y in range(lo, hi)]
    wrist = lo + int(np.argmin(widths)) + 6  # a little past, so the hand covers the cut
    out = im.copy()
    px = np.asarray(out).copy()
    px[wrist:, :, 3] = 0
    return Image.fromarray(px, "RGBA").crop((0, 0, im.width, wrist + 4))


def cut_stub(im, grow=7, ink=(38, 30, 26), width=4):
    """Cut a hand stub (bare skin under the cuff or bracer) off a sleeved arm's bottom.

    The stub is the skin patch that reaches the bottom of the piece. It goes, grown by `grow` px so its ring of
    outline goes too, and a marker line `width` px wide is drawn along the new edge. Qwen draws these stubs even
    when the prompt says "no hand"."""
    from scipy import ndimage
    px = np.asarray(im.convert("RGBA")).copy()
    rgb, a = px[..., :3].astype(int), px[..., 3] > 128
    rows = np.nonzero(a.any(axis=1))[0]
    skin = a & (rgb[..., 0] > 170) & (rgb[..., 0] > rgb[..., 2] + 40) & (rgb[..., 0] >= rgb[..., 1])
    lab, _ = ndimage.label(ndimage.binary_closing(skin, iterations=2) & a)
    low = lab[int(rows[-1] - 0.12 * (rows[-1] - rows[0])):]
    stub = np.isin(lab, [i for i in np.unique(low) if i and (lab == i).sum() > 200])
    stub = ndimage.binary_fill_holes(stub)
    gone = ndimage.binary_dilation(stub, iterations=grow)
    # past the stub's sides (a cuff wider than the wrist), the cut goes on level with the stub's top corner
    cols = np.nonzero(stub.any(axis=0))[0]
    top = np.argmax(stub, axis=0)
    yy, xx = np.mgrid[:a.shape[0], :a.shape[1]]
    for side, edge in ((xx < cols[0], top[cols[0]:cols[0] + 20]), (xx > cols[-1], top[cols[-1] - 19:cols[-1] + 1])):
        gone |= side & (yy >= edge.min() - grow)  # the edge columns round off: their highest point
    keep = a & ~gone
    keep = np.where(ndimage.binary_dilation(gone, iterations=10), ndimage.binary_opening(keep, iterations=5), keep)
    lab2, n = ndimage.label(keep)
    if n > 1:  # crumbs of the stub's outline
        keep = lab2 == 1 + int(np.argmax(ndimage.sum(keep, lab2, range(1, n + 1))))
    px[keep & ndimage.binary_dilation(gone, iterations=width), :3] = ink
    px[..., 3] = np.where(keep, px[..., 3], 0)
    bottom = int(np.nonzero(keep.any(axis=1))[0][-1])
    return Image.fromarray(px, "RGBA").crop((0, 0, px.shape[1], bottom + 1))


def main():
    for folder, names in NAMES.items():
        name_pieces(BUILD / folder, names)
    OUT.mkdir(parents=True, exist_ok=True)
    meta = {}

    def save(name, im, extra=None):
        im.save(OUT / f"{name}.png")
        meta[name] = {"size": im.size, **joints(im), **(extra or {})}

    save("head", load("gob-body2", "head"))
    save("ear", load("gob-body2", "ear"))  # tip up and out to the image right: his left ear; mirrored for the right
    save("neck", load("gob-body2", "neck"))
    save("torso", load("gob-body1", "torso"))
    save("hips", load("gob-body2", "hips"))
    save("foot", scaled(load("gob-body2", "foot"), FOOT_SCALE))  # toes out to the image left: his right foot
    save("arm", cut_hand(load("gob-body2", "arm")))
    # leg and foot in one seamless drawing: the two assembled at rest (foot behind, its ankle under the shin's end),
    # redrawn by Qwen (parts/leg-foot.png), keyed and fitted back onto the assembly's silhouette
    leg, foot = load("gob-body2", "leg"), Image.open(OUT / "foot.png")
    lb, ft = joints(leg)["bottom"], joints(foot)["top"]
    fx, fy = lb[0] - ft[0], lb[1] - ft[1] + 10
    pad, x0 = 50, min(0, fx)
    size = (int(max(leg.width, fx + foot.width) - x0) + 2 * pad, int(max(leg.height, fy + foot.height)) + 2 * pad)
    ox, oy = pad - x0, pad
    asm = Image.new("RGBA", size)
    asm.alpha_composite(foot, (int(ox + fx), int(oy + fy)))
    asm.alpha_composite(leg, (int(ox), int(oy)))
    rgb, al = key(np.asarray(Image.open(PARTS / "leg-foot.png").convert("RGB")))
    drawn = Image.fromarray(np.dstack([rgb, (al * 255).astype(np.uint8)]), "RGBA")
    drawn = drawn.crop(drawn.split()[3].point(lambda v: 255 if v > 128 else 0).getbbox())
    box = asm.split()[3].point(lambda v: 255 if v > 128 else 0).getbbox()
    whole = Image.new("RGBA", size)
    whole.paste(drawn.resize((box[2] - box[0], box[3] - box[1]), Image.LANCZOS), box[:2])
    lj = joints(leg)
    save("leg", whole, {"top": (ox + lj["top"][0], oy + lj["top"][1]),
                        "bottom": (ox + lb[0], oy + lb[1]),            # the ankle
                        "ankle_y": oy + lb[1]})

    # the ear hangs from its base: the lowest, leftmost part
    e = np.asarray(Image.open(OUT / "ear.png"))[..., 3] > 128
    ys, xs = np.nonzero(e)
    base = ys > ys.max() - 0.2 * (ys.max() - ys.min())
    meta["ear"]["base"] = (float(xs[base].mean()), float(ys[base].mean()) - 20)

    # whole limbs, split for the rig at mid-length
    for limb, upper, lower in (("arm", "upper_arm", "forearm"), ("leg", "thigh", "shin")):
        m = meta[limb]
        (tx, ty), (bx, by) = m["top"], m["bottom"]
        mid = ((tx + bx) / 2, ty + 0.5 * (by - ty))
        meta[upper] = {"size": m["size"], "top": m["top"], "bottom": mid}
        lower_top = (mid[0], mid[1] - 30) if limb == "leg" else mid  # build_rig overlaps the knee by 30 px
        meta[lower] = {"size": m["size"], "top": lower_top, "bottom": m["bottom"]}
        m.update({"upper_at": (0, 0), "upper_size": m["size"], "joint_y": mid[1]})

    t = np.asarray(Image.open(OUT / "torso.png"))[..., 3]
    rows = np.nonzero(t.max(axis=1) > 128)[0]
    y = int(rows[0] + 0.17 * (rows[-1] - rows[0]))
    xs = np.nonzero(t[y] > 128)[0]
    inset = 0.06 * (xs[-1] - xs[0])
    meta["torso"]["shoulder_r"] = (float(xs[0] + inset), float(y))
    meta["torso"]["shoulder_l"] = (float(xs[-1] - inset), float(y))
    h = np.asarray(Image.open(OUT / "hips.png"))[..., 3]
    rows = np.nonzero(h.max(axis=1) > 128)[0]
    y = int(rows[-1] - 0.25 * (rows[-1] - rows[0]))
    xs = np.nonzero(h[y] > 128)[0]
    mid = (xs[0] + xs[-1]) / 2
    meta["hips"]["leg_r"] = (float(xs[xs < mid].mean()), float(y))
    meta["hips"]["leg_l"] = (float(xs[xs > mid].mean()), float(y))

    for kind, table in (("eyes", EYES), ("brows", BROWS)):
        for state in table:
            for side in "rl":
                save(f"{kind}_{state}_{side}", scaled(load("gob-face", f"{kind}_{state}_{side}"), FACE_SCALE))
    for state in MOUTHS:
        save(f"mouth_{state}", scaled(load("gob-face", f"mouth_{state}"), FACE_SCALE))
    from PIL import ImageOps
    for state in HANDS:
        im = scaled(load("gob-face", f"hand_{state}"), HAND_SCALE)
        save(f"hand_{state}_r", im)
        save(f"hand_{state}_l", ImageOps.mirror(im))

    meta["_config"] = {"name": "Goblin", "head_scale": 1.0, "face": FACE, "ears": True, "leg_top": -45, "foot_in_leg": True}
    for side in "rl":  # back of the fist (knuckles to us): cut by hands_backfist.py from parts/hands-backfist.png
        f = OUT / f"hand_backfist_{side}.png"
        if f.exists():
            save(f"hand_backfist_{side}", Image.open(f))

    (OUT / "pieces.json").write_text(json.dumps(meta, indent=1))
    print(len(meta), "pieces in", OUT)


if __name__ == "__main__":
    main()
