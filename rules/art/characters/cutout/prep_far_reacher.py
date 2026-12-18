"""Gather Far Reacher's cutout pieces into far-reacher/pieces/ with their joints, for build_rig.py -- far-reacher.

    .venv/bin/python tools/cutout_extract.py far-reacher/parts/parts-body-2.png build/far-reacher/body2
    .venv/bin/python tools/cutout_extract.py far-reacher/parts/parts-face-hands-1.png build/far-reacher/face1
    .venv/bin/python tools/cutout_extract.py far-reacher/parts/parts-gear-1.png build/far-reacher/gear1 --min-area 5000
    .venv/bin/python rules/art/characters/cutout/prep_far_reacher.py
    .venv/bin/python rules/art/characters/cutout/hands_backfist.py far-reacher
    .venv/bin/python rules/art/characters/cutout/prep_far_reacher.py     (again: picks up the back-fists)

Body from parts-body-2 (head, neck, torso, hips, right arm, right leg, front boot); the torso's upper-arm stubs and the
head's ears are cut off here (Qwen edits did not remove the stubs) and a marker line is drawn along each cut.
Face and hands from parts-face-hands-1: its eyes were drawn with the brows on them, so the brows are cut off the
open and smug eyes here (angry keeps its own brows, as build_rig expects). The mouths carry the moustache drawn in,
so there is no separate moustache piece. Gear from parts-gear-1: wolf hood ("hat"), hair mass behind the head
("ear" slot: behind the face, which covers its middle), cloak ("back"), leather flap ("forearm" slot: behind the
arms, in front of the torso; free because the arms use "upper_arm.R/.L"), skulls ("belt_gear"). The sword is cut into
pieces/sword.png with its grip point in pieces.json but is not part of the rig (a prop for held() in a shot).
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps
from scipy import ndimage

from prep_chadbjorn import joints, scaled
from prep_goblin import cut_hand, cut_stub
from cutout_extract import name_pieces  # noqa: E402  (prep_chadbjorn puts tools/ on the path)

ROOT = Path(__file__).resolve().parents[4]
BUILD = ROOT / "build" / "far-reacher"
OUT = Path(__file__).resolve().parent / "far-reacher" / "pieces"

HEAD = 1.1           # head and everything on it a bit big
EYE_SCALE = 0.27 * HEAD   # face sheet -> body sheet (build_rig draws the eyes 1.75x on top)
MOUTH_SCALE = 0.36 * HEAD
HAND_SCALE = 0.40
LEG_SCALE = (1.0, 1.35)  # the sheet's legs are short for a tall man: longer, not wider
NECK_SCALE = 0.7
ARM_SCALE = 1.12
FOOT_SCALE = 1.05
HIPS_SCALE = 0.85
INK = (38, 30, 26)

EYES = ["open", "smug", "closed", "scared", "angry"]
EYE_CUT = {"eyes_open_r": 64, "eyes_open_l": 64, "eyes_smug_r": 80, "eyes_smug_l": 84}  # rows of brow drawn on the eye, cut off
BROWS = ["neutral", "vain", "scared", "frown"]  # frown: only his left was drawn; the right is mirrored
MOUTHS = ["pout", "smirk", "scream", "gritted", "oh", "flat"]
HANDS = ["open", "fist", "grip", "flat"]
# each cut folder's pieces in cutout_extract's reading order: name_pieces() renames 01.png... to these
NAMES = {
    "body2": ["head", "neck", "torso", "hips", "arm", "arm_2", "leg", "leg_2", "hat_fur", "boot_side", "foot"],
    "face1": ["eyes_open_r", "eyes_open_l", "eyes_smug_r", "eyes_smug_l", "tuft", "eyes_scared_r", "eyes_scared_l",
              "eyes_angry_r", "eyes_angry_l", "eyes_closed_r", "eyes_closed_l", "brows_neutral_r", "brows_neutral_l",
              "brows_vain_r", "brows_vain_l", "brows_scared_r", "brows_scared_l", "brows_frown_l"]
             + [f"mouth_{st}" for st in MOUTHS] + [f"hand_{st}" for st in HANDS],
    "gear1": ["hood", "hair", "cloak", "sword", "flap", "skulls"],
}

# spots on the (scaled) head piece: eyes, brows, mouth (head pixels before HEAD, scaled below)
FACE = {"eye_r": (99, 142), "eye_l": (235, 142), "brow_r": (97, 104), "brow_l": (237, 104), "mouth": (167, 250)}


def load(folder, name):
    return Image.open(BUILD / folder / f"{name}.png")


def despill(im):
    a = np.asarray(im).copy()
    r, g, b = (a[..., i].astype(int) for i in range(3))
    a[..., 1] = np.minimum(g, np.maximum(r, b)).astype(np.uint8)
    return Image.fromarray(a, "RGBA")


def crop(im, m=4):
    box = im.split()[3].point(lambda v: 255 if v > 40 else 0).getbbox()
    out = Image.new("RGBA", (box[2] - box[0] + 2 * m, box[3] - box[1] + 2 * m))
    out.paste(im.crop(box), (m, m))
    return out


def cut(im, keep, width=5):
    """Clear the pixels where KEEP (bool HxW) is False and draw a marker line along the new edge."""
    a = np.asarray(im).copy()
    was = a[..., 3] > 128
    a[~keep, 3] = 0
    gone = was & ~keep
    edge = keep & was & ndimage.binary_dilation(gone, iterations=width)
    a[edge, :3] = INK
    return Image.fromarray(a, "RGBA")


def main():
    for folder, names in NAMES.items():
        name_pieces(BUILD / folder, names)
    OUT.mkdir(parents=True, exist_ok=True)
    meta = {}

    def save(name, im, extra=None):
        im.save(OUT / f"{name}.png")
        with np.errstate(all="ignore"):
            j = joints(im) if im.height >= 40 else {}  # too thin for joints (closed eyes): only their size matters
        meta[name] = {"size": list(im.size), **j, **(extra or {})}

    # ---- body
    head = load("body2", "head")
    h, w = head.height, head.width
    yy, xx = np.mgrid[:h, :w]
    head = cut(head, ~(((xx < 44) | (xx > 290)) & (yy > 90) & (yy < 270)))  # ears off: the hair covers the sides
    save("head", scaled(head, HEAD))
    save("neck", scaled(load("body2", "neck"), NECK_SCALE))
    torso = load("body2", "torso")
    h, w = torso.height, torso.width
    yy, xx = np.mgrid[:h, :w]

    def line_x(p, q, y):
        return p[0] + (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1])
    keep = (xx >= line_x((150, 130), (200, 420), yy)) & (xx <= line_x((610, 130), (565, 420), yy))
    save("torso", cut(torso, keep))
    save("hips", scaled(load("body2", "hips"), HIPS_SCALE))
    arm = load("body2", "arm")
    save("arm", scaled(cut_stub(arm), ARM_SCALE))  # to the bracer's end: the drawn hand stub is cut off
    with np.errstate(all="ignore"):  # joints of the arm as if cut at the wrist, so the hand keeps its place
        meta["arm"].update(joints(scaled(cut_hand(arm), ARM_SCALE)))
    leg = load("body2", "leg")
    save("leg", leg.resize((round(leg.width * LEG_SCALE[0]), round(leg.height * LEG_SCALE[1])), Image.LANCZOS))
    save("foot", scaled(load("body2", "foot"), FOOT_SCALE))  # front boot, toe a little out: his right; left mirrored

    # whole limbs, split for the rig at mid-length (as prep_goblin.py)
    for limb, upper, lower in (("arm", "upper_arm", "forearm"), ("leg", "thigh", "shin")):
        m = meta[limb]
        (tx, ty), (bx, by) = m["top"], m["bottom"]
        mid = ((tx + bx) / 2, ty + 0.5 * (by - ty))
        meta[upper] = {"size": m["size"], "top": m["top"], "bottom": mid}
        lower_top = (mid[0], mid[1] - 30) if limb == "leg" else mid
        meta[lower] = {"size": m["size"], "top": lower_top, "bottom": m["bottom"]}
        m.update({"upper_at": (0, 0), "upper_size": m["size"], "joint_y": mid[1]})

    t = np.asarray(Image.open(OUT / "torso.png"))[..., 3]
    rows = np.nonzero(t.max(axis=1) > 128)[0]
    y = int(rows[0] + 0.17 * (rows[-1] - rows[0]))
    xs = np.nonzero(t[y] > 128)[0]
    inset = 0.08 * (xs[-1] - xs[0])
    meta["torso"]["shoulder_r"] = (float(xs[0] + inset), float(y))
    meta["torso"]["shoulder_l"] = (float(xs[-1] - inset), float(y))
    hp = np.asarray(Image.open(OUT / "hips.png"))[..., 3]
    rows = np.nonzero(hp.max(axis=1) > 128)[0]
    y = int(rows[-1] - 0.25 * (rows[-1] - rows[0]))
    xs = np.nonzero(hp[y] > 128)[0]
    mid = (xs[0] + xs[-1]) / 2
    meta["hips"]["leg_r"] = (float(xs[xs < mid].mean()), float(y))
    meta["hips"]["leg_l"] = (float(xs[xs > mid].mean()), float(y))

    # ---- face and hands
    for state in EYES:
        for side in "rl":
            n = f"eyes_{state}_{side}"
            im = load("face1", n)
            if n in EYE_CUT:
                a = np.asarray(im).copy()
                a[:EYE_CUT[n], :, 3] = 0
                im = Image.fromarray(a, "RGBA")
            save(f"eyes_{state}_{side}", scaled(crop(despill(im)), EYE_SCALE))
    for state in BROWS:
        lim = crop(despill(load("face1", f"brows_{state}_l")))
        r = BUILD / "face1" / f"brows_{state}_r.png"
        rim = crop(despill(load("face1", f"brows_{state}_r"))) if r.exists() else ImageOps.mirror(lim)
        save(f"brows_{state}_r", scaled(rim, EYE_SCALE))
        save(f"brows_{state}_l", scaled(lim, EYE_SCALE))
    for state in MOUTHS:
        save(f"mouth_{state}", scaled(crop(despill(load("face1", f"mouth_{state}"))), MOUTH_SCALE))
    for state in HANDS:
        im = scaled(despill(load("face1", f"hand_{state}")), HAND_SCALE)
        save(f"hand_{state}_r", im)
        save(f"hand_{state}_l", ImageOps.mirror(im))
    for side in "rl":  # back of the fist: cut by hands_backfist.py from parts/hands-backfist.png
        f = OUT / f"hand_backfist_{side}.png"
        if f.exists():
            save(f"hand_backfist_{side}", Image.open(f))

    # ---- gear (extras)
    gear = {"hood": 0.92, "hair": 0.86, "cloak": 0.9, "sword": 0.69, "flap": 0.6, "skulls": 0.62}
    for name, s in gear.items():
        save(name, scaled(crop(load("gear1", name)), s))

    def bbox(name):
        a = np.asarray(Image.open(OUT / f"{name}.png"))[..., 3] > 128
        ys, xs = np.nonzero(a)
        return xs.min(), ys.min(), xs.max(), ys.max()

    def top_centre(name):
        x0, y0, x1, y1 = bbox(name)
        return [(x0 + x1) / 2, float(y0)]

    def bottom_centre(name):
        x0, y0, x1, y1 = bbox(name)
        return [(x0 + x1) / 2, float(y1)]

    H = lambda p: [p[0] * HEAD, p[1] * HEAD]  # noqa: E731
    tw = meta["torso"]["size"][0]
    th = bbox("torso")[3]
    belt_x = (bbox("torso")[0] + bbox("torso")[2]) / 2
    extras = [
        {"name": "hood", "img": "hood", "bone": "head", "slot": "hat", "parent": "head",
         "at": H((167, 80)), "anchor": bottom_centre("hood")},        # fang tips just over the brows
        {"name": "hair", "img": "hair", "bone": "head", "slot": "ear", "parent": "head",
         "at": H((167, 25)), "anchor": top_centre("hair")},           # behind the face, to the shoulders
        {"name": "cloak", "img": "cloak", "bone": "spine", "slot": "back", "parent": "torso",
         "at": [tw / 2, -20.0], "anchor": top_centre("cloak")},
        {"name": "flap", "img": "flap", "bone": "hips", "slot": "forearm", "parent": "torso",
         "at": [belt_x + 10, th - 22.0], "anchor": top_centre("flap")},
        {"name": "skulls", "img": "skulls", "bone": "hips", "slot": "belt_gear", "parent": "torso",
         "at": [belt_x - 150, th - 30.0], "anchor": top_centre("skulls")},  # his right hip
    ]
    # the hood stands far above the skull: move the head's "top" to the hood's ears, so the head bone and the camera
    # (build_rig frames head_top x 1.42) take the whole hood in, jumps included
    hood_top = extras[0]["at"][1] - (bottom_centre("hood")[1] - bbox("hood")[1])
    meta["head"]["top"] = [meta["head"]["top"][0], float(hood_top)]
    x0, y0, x1, y1 = bbox("sword")
    meta["sword"]["grip"] = [(x0 + x1) / 2, y0 + 0.16 * (y1 - y0)]  # middle of the leather grip; point down
    meta["_config"] = {"name": "FarReacher", "head_scale": HEAD, "face": {k: H(v) for k, v in FACE.items()},
                       "ears": False, "leg_top": -20, "foot_in_leg": False, "extras": extras,
                       "props": {"sword": "pieces/sword.png, upright point down; 'grip' in its entry; not rigged"}}
    (OUT / "pieces.json").write_text(json.dumps(meta, indent=1, default=float))
    print(len(meta), "pieces in", OUT)


if __name__ == "__main__":
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    main()
