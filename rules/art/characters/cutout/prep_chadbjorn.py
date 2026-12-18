"""Gather Chadbjorn's cutout pieces into chadbjorn/pieces/ with their joints, for build_rig.py.

    .venv/bin/python tools/cutout_extract.py chadbjorn/parts/parts-body-2.png build/cut-body
    .venv/bin/python tools/cutout_extract.py chadbjorn/parts/parts-face-hands-1.png build/cut-face
    .venv/bin/python tools/cutout_extract.py build/edit-torso-1.png build/cut-torso --min-area 20000
    .venv/bin/python tools/cutout_extract.py build/edit-hips-2.png build/cut-hips --min-area 20000
    .venv/bin/python rules/art/characters/cutout/prep_chadbjorn.py

All pieces end at body-sheet scale (pixels of parts-body-2.png). Joints are in piece pixels, origin top-left:
"top" is where the piece hangs from its parent, "bottom" where its child hangs, found from the alpha.
"""
import json
from pathlib import Path

import numpy as np
import sys
from PIL import Image, ImageOps

sys.path.insert(0, str(Path(__file__).resolve().parents[4] / "tools"))
from cutout_extract import key, name_pieces  # noqa: E402

ROOT = Path(__file__).resolve().parents[4]
PARTS = Path(__file__).resolve().parent / "chadbjorn" / "parts"
BUILD = ROOT / "build"
OUT = Path(__file__).resolve().parent / "chadbjorn" / "pieces"
HEAD = 1.45         # head and face pieces a bit too big
FACE_SCALE = 0.25 * HEAD  # face/hand sheet -> body sheet
HAND_SCALE = 0.5
BODY_SCALE = {"head": HEAD, "hair": HEAD}  # head a bit big, legs full length
CAP = 0.08          # joints sit this far (of the piece height) inside each end, so the caps overlap

# each cut folder's pieces in cutout_extract's reading order: name_pieces() renames 01.png... to these
NAMES = {
    "cut-body": ["head", "hair", "neck", "torso", "upper_arm", "upper_arm_2", "hips", "forearm", "forearm_2", "thigh",
                 "thigh_2", "shin", "thigh_3", "shin_2", "foot", "foot_2"],
    "cut-face": ["eyes_open_r", "line_1", "line_2", "eyes_angry_l", "eyes_open_l", "eyes_smug_r", "eyes_smug_l",
                 "eyes_closed_r", "eyes_closed_l", "eyes_scared_r", "eyes_scared_l", "eyes_angry_r",
                 "brows_neutral_r", "brows_neutral_l", "brows_vain_r", "brows_vain_l", "brows_scared_r",
                 "brows_scared_l", "brows_frown_r", "brows_frown_l", "mouth_pout", "mouth_smirk", "mouth_scream",
                 "mouth_gritted", "mouth_oh", "mouth_flat", "hand_open", "hand_fist", "hand_grip", "hand_flat",
                 "hand_cupped", "hand_fist_2", "hand_open_2"],
    "cut-torso": ["torso"],
    "cut-hips": ["hips"],
}
BODY = ["head", "hair", "neck", "upper_arm", "forearm", "thigh", "shin", "foot"]
EYES = ["open", "smug", "closed", "scared", "angry"]
BROWS = ["neutral", "vain", "scared", "frown"]
MOUTHS = ["pout", "smirk", "scream", "gritted", "oh", "flat"]
HANDS = ["open", "fist", "grip", "flat"]


def load(folder, name):
    return Image.open(BUILD / folder / f"{name}.png")


def scaled(im, s):
    return im if s == 1 else im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)


def band_centre(a, y0, y1):
    ys, xs = np.nonzero(a[y0:y1] > 128)
    return float(xs.mean()), float(y0 + ys.mean())


def joints(im):
    a = np.asarray(im)[..., 3]
    rows = np.nonzero(a.max(axis=1) > 128)[0]
    top, bot = rows[0], rows[-1]
    h = bot - top
    c = int(CAP * h)
    return {"top": band_centre(a, top, top + 2 * c), "bottom": band_centre(a, bot - 2 * c, bot)}


def main():
    for folder, names in NAMES.items():
        name_pieces(BUILD / folder, names)
    OUT.mkdir(parents=True, exist_ok=True)
    meta = {}

    def save(name, im, extra=None):
        im.save(OUT / f"{name}.png")
        meta[name] = {"size": im.size, **joints(im), **(extra or {})}

    for name in BODY:
        save(name, scaled(load("cut-body", name), BODY_SCALE.get(name, 1)))
    # shoe seen from the front (the sheet's shoe is in profile): parts/shoe-front.png, keyed, as tall as the old one
    rgb, al = key(np.asarray(Image.open(PARTS / "shoe-front.png").convert("RGB")))
    shoe = Image.fromarray(np.dstack([rgb, (al * 255).astype(np.uint8)]), "RGBA")
    shoe = shoe.crop(shoe.split()[3].point(lambda v: 255 if v > 128 else 0).getbbox())
    pad = Image.new("RGBA", (shoe.width + 16, shoe.height + 16))
    pad.paste(shoe, (8, 8))
    save("foot", scaled(pad, 175 / pad.height))
    save("torso", scaled(load("cut-torso", "torso"), 800 / 1600))
    save("hips", scaled(load("cut-hips", "hips"), 640 / 1536))

    # torso: shoulders = outer edges a little below the top; hips hang from the bottom centre
    t = np.asarray(Image.open(OUT / "torso.png"))[..., 3]
    rows = np.nonzero(t.max(axis=1) > 128)[0]
    y = int(rows[0] + 0.17 * (rows[-1] - rows[0]))
    xs = np.nonzero(t[y] > 128)[0]
    inset = 0.03 * (xs[-1] - xs[0])
    meta["torso"]["shoulder_r"] = (float(xs[0] + inset), float(y))   # image left = his right
    meta["torso"]["shoulder_l"] = (float(xs[-1] - inset), float(y))
    # hips: the two leg openings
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
                save(f"{kind}_{state}_{side}", scaled(load("cut-face", f"{kind}_{state}_{side}"), FACE_SCALE))
    for state in MOUTHS:
        save(f"mouth_{state}", scaled(load("cut-face", f"mouth_{state}"), FACE_SCALE))
    for state in HANDS:
        im = scaled(load("cut-face", f"hand_{state}"), HAND_SCALE)
        save(f"hand_{state}_r", im)
        save(f"hand_{state}_l", ImageOps.mirror(im))

    # whole limbs: upper + lower piece assembled at rest, redrawn by Qwen as one seamless drawing (parts/limb-*.png),
    # keyed and fitted back onto the assembly's silhouette
    for limb, a, b, a_front, overlap in (("arm", "upper_arm", "forearm", True, 0), ("leg", "thigh", "shin", False, -30)):
        A, B = Image.open(OUT / f"{a}.png"), Image.open(OUT / f"{b}.png")
        ab, bt = meta[a]["bottom"], meta[b]["top"]
        bx, by = ab[0] - bt[0], ab[1] + overlap - bt[1]
        pad = 60
        x0 = min(0, bx)
        size = (int(max(A.width, bx + B.width) - x0) + 2 * pad, int(by + B.height) + 2 * pad)
        ox, oy = pad - x0, pad
        asm = Image.new("RGBA", size)
        for im, (x, y) in ([(B, (bx, by)), (A, (0, 0))] if a_front else [(A, (0, 0)), (B, (bx, by))]):
            asm.alpha_composite(im, (int(ox + x), int(oy + y)))
        rgb, al = key(np.asarray(Image.open(PARTS / f"limb-{limb}.png").convert("RGB")))
        drawn = Image.fromarray(np.dstack([rgb, (al * 255).astype(np.uint8)]), "RGBA")
        drawn = drawn.crop(drawn.split()[3].point(lambda v: 255 if v > 128 else 0).getbbox())
        box = asm.split()[3].point(lambda v: 255 if v > 128 else 0).getbbox()
        out = Image.new("RGBA", size)
        out.paste(drawn.resize((box[2] - box[0], box[3] - box[1]), Image.LANCZOS), box[:2])
        out.save(OUT / f"{limb}.png")
        meta[limb] = {"size": size, "upper_at": (ox, oy), "upper_size": A.size, "joint_y": oy + ab[1] + overlap / 2}

    for side in "rl":  # back of the fist (knuckles to us): cut by hands_backfist.py from parts/hands-backfist.png
        f = OUT / f"hand_backfist_{side}.png"
        if f.exists():
            save(f"hand_backfist_{side}", Image.open(f))

    (OUT / "pieces.json").write_text(json.dumps(meta, indent=1))
    print(len(meta), "pieces in", OUT)


if __name__ == "__main__":
    main()
