"""Gather Chadbjorn's PROFILE cutout pieces into chadbjorn-side/pieces/ with their joints, for build_side_rig.py.

    .venv/bin/python rules/art/characters/cutout/chadbjorn-side/prep_side.py

Cuts the kept sheets (parts/) into build/side/cut-* with tools/cutout_extract.py, then names, scales and tidies the
pieces. Every piece ends at "rig pixels": 1 px = 0.0015 Blender units, the front puppet's scale (build_rig.py S).
Joints are in piece pixels, origin top-left, y down. He faces image right (+x); "near" = his right side.

Kept: head, neck, torso, leg, shoes from parts-body-2; arm from parts-arms-1 (piece 2); eyes, brows, hands from
parts-face-hands-2; mouths from parts-mouths-1. Far limbs are darkened copies (*_far.png).
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[4]
PARTS, BUILD, OUT = HERE / "parts", ROOT / "build" / "side", HERE / "pieces"
SHEETS = {"body": "parts-body-2", "arms": "parts-arms-1", "face": "parts-face-hands-2", "mouths": "parts-mouths-1"}

# targets in rig pixels (front puppet: chin 2.246 u, head top 3.29, shoulder 2.04, wrist 1.18, hip 1.345, ankle 0.22)
HEAD_TOP_TO_CHIN = 800       # hair top to chin
ARM_LEN = 575                # shoulder joint to wrist joint
ARM_WIDEN = 1.15             # the sheet's arm is a little thin
LEG_LEN = 760                # hip joint to ankle joint
LEG_WIDTH = 300              # the baggy trouser leg, narrowed so it stays under the tunic when it swings
TORSO_TOP_TO_BELT = 540
SHOE_LEN = 330
HAND_H = 235                 # the open hand, wrist to fingertip
FAR_SHADE = (0.70, 0.70, 0.78)  # far limbs: darker, a little cool

# head piece (sheet pixels of cut-body/head.png), measured on a grid
HEAD_CHIN_Y = 455
HEAD_FACE = {"eye": (428, 262), "brow": (420, 229), "mouth": (476, 346)}  # eye/brow centres; mouth = under the nose
MOUTH_CUT = (354, 440, 445)  # rows y0..y1 of the head right of x are cleared: the mouth patch draws that profile
EYE_SCALE = 0.18             # face-sheet px -> head-sheet px
MOUTH_SCALE = 0.32           # mouth-sheet px -> head-sheet px

EYES = ["open", "smug", "closed", "scared", "angry"]
BROWS = ["neutral", "vain", "scared", "frown"]
HANDS = ["open", "fist", "grip", "flat"]
MOUTHS = ["pout", "smirk", "scream", "gritted", "oh", "flat"]
# each sheet's pieces in cutout_extract's reading order: cut() names the files after these
NAMES = {
    "body": ["head", "neck", "torso", "torso_2", "arm_2", "arm_3", "leg", "leg_2", "leg_3", "shoe", "shoe_2"],
    "arms": ["arm_pair", "arm"],
    "face": [f"eyes_{st}" for st in EYES] + [f"brows_{st}" for st in BROWS]
            + ["mouth_front_pout", "mouth_front_smirk", "mouth_front_scream", "mouth_front_gritted", "mouth_front_oh",
               "mouth_front_flat", "hand_open", "hand_fist", "hand_grip", "hand_open_2", "hand_open_3", "hand_flat"],
    "mouths": [f"mouth_{st}" for st in MOUTHS] + ["hand_extra"],
}


def cut():
    """Cut each sheet once into build/side/cut-KEY/, its pieces named after NAMES (retouched files are kept)."""
    sys.path.insert(0, str(ROOT / "tools"))
    from cutout_extract import name_pieces
    for k, sheet in SHEETS.items():
        d = BUILD / f"cut-{k}"
        if not (d / f"{NAMES[k][0]}.png").exists() and not (d / "01.png").exists():
            subprocess.run([sys.executable, str(ROOT / "tools" / "cutout_extract.py"), str(PARTS / f"{sheet}.png"),
                            str(d)], check=True, stdout=subprocess.DEVNULL)
        name_pieces(d, NAMES[k])


def load(k, name):
    return Image.open(BUILD / f"cut-{k}" / f"{name}.png").convert("RGBA")


def scaled(im, sx, sy=None):
    sy = sx if sy is None else sy
    return im.resize((max(1, round(im.width * sx)), max(1, round(im.height * sy))), Image.LANCZOS)


def rows(im):
    a = np.asarray(im)[..., 3]
    r = np.nonzero(a.max(axis=1) > 128)[0]
    return a, r[0], r[-1]


def band_centre(a, y0, y1):
    ys, xs = np.nonzero(a[int(y0):int(y1)] > 128)
    return float(xs.mean()), float(y0 + ys.mean())


def shade(im, k):
    a = np.asarray(im).astype(float)
    a[..., :3] *= np.array(k)
    return Image.fromarray(a.clip(0, 255).astype(np.uint8), "RGBA")


def match_skin(im, ref_rgb):
    """Shift the piece's skin (light, warm pixels) to the head's skin colour."""
    a = np.asarray(im).astype(float)
    rgb, al = a[..., :3], a[..., 3]
    skin = (al > 200) & (rgb[..., 0] > 170) & (rgb[..., 0] > rgb[..., 2] + 40)
    if skin.sum() > 50:
        rgb *= np.array(ref_rgb) / np.median(rgb[skin], axis=0)
    return Image.fromarray(np.dstack([rgb.clip(0, 255), al]).astype(np.uint8), "RGBA")


def fill_mouth(im):
    """The open mouths' dark insides came out greenish and half keyed: make them solid dark."""
    a = np.asarray(im).astype(int)
    al = a[..., 3]
    inside = ndimage.binary_fill_holes(al > 128)
    hole = inside & ((al < 250) | (a[..., 1] > np.maximum(a[..., 0], a[..., 2]) + 8))
    a[hole] = (45, 18, 20, 255)
    return Image.fromarray(a.astype(np.uint8), "RGBA")


def main():
    cut()
    OUT.mkdir(parents=True, exist_ok=True)
    meta = {}

    def save(name, im, **extra):
        im.save(OUT / f"{name}.png")
        meta[name] = {"size": list(im.size), **{k: [float(v[0]), float(v[1])] for k, v in extra.items()}}

    # ---- head: blank profile face, mouth area cleared for the mouth patches
    head = load("body", "head")
    a = np.array(head)
    y0, y1, x0 = MOUTH_CUT
    a[y0:y1, x0:, 3] = 0
    head = Image.fromarray(a, "RGBA")
    _, top, bot = rows(head)
    hs = HEAD_TOP_TO_CHIN / (HEAD_CHIN_Y - top)
    head = scaled(head, hs)
    al, top, bot = rows(head)
    chin_y = HEAD_CHIN_Y * hs
    neck_x = band_centre(al, bot - 40, bot)[0]  # the neck stump under the head
    face = {k: (x * hs, y * hs) for k, (x, y) in HEAD_FACE.items()}
    sk = np.asarray(head).astype(float)[int(280 * hs):int(330 * hs), int(330 * hs):int(440 * hs)]  # the cheek
    skin_rgb = np.median(sk[sk[..., 3] > 250][:, :3], axis=0)
    save("head", head, neck=(neck_x, chin_y + 20), top=(neck_x, top), **{f"face_{k}": v for k, v in face.items()})

    # ---- neck
    neck = load("body", "neck")
    neck = scaled(neck, 230 / neck.height * 1.25, 230 / neck.height)  # as wide as the head's neck stump
    al, top, bot = rows(neck)
    save("neck", neck, top=band_centre(al, top, top + 20), bottom=band_centre(al, bot - 20, bot))

    # ---- torso: tunic from the shoulders to the hem, belt knotted at the front
    torso = load("body", "torso")
    al, top, bot = rows(torso)
    belt_y = None
    a = np.asarray(torso).astype(int)
    for y in range(top + (bot - top) // 3, bot):  # first row that is mostly belt brown
        row = a[y][a[y, :, 3] > 200]
        if len(row) and ((row[:, 0] < 150) & (row[:, 0] > row[:, 2] + 30)).mean() > 0.6:
            belt_y = y
            break
    ts = TORSO_TOP_TO_BELT / (belt_y + 15 - top)
    torso = scaled(torso, ts)
    al, top, bot = rows(torso)
    belt_y = (belt_y + 15) * ts
    xs = np.nonzero(al[int(top + 40)] > 128)[0]
    neck_base = (xs[0] + 0.62 * (xs[-1] - xs[0]), top + 30)  # the neck rises toward the front of the shoulders
    y_sh = top + 0.12 * (belt_y - top)
    xs = np.nonzero(al[int(y_sh)] > 128)[0]
    shoulder = (xs[0] + 0.45 * (xs[-1] - xs[0]), y_sh)
    y_h = belt_y + 0.30 * (bot - belt_y)
    xs = np.nonzero(al[int(y_h)] > 128)[0]
    hip = (xs[0] + 0.45 * (xs[-1] - xs[0]), y_h)
    save("torso", torso, neck_base=neck_base, shoulder=shoulder, waist=(hip[0], belt_y), hip=hip)

    # ---- arm: one whole arm, shoulder cap to wrist; elbow at the rolled cuff
    arm = load("arms", "arm")
    al, top, bot = rows(arm)
    w0 = al.shape[1]
    s = ARM_LEN / ((bot - top) * 0.93)
    arm = scaled(arm, s * ARM_WIDEN, s)
    al, top, bot = rows(arm)
    a = np.asarray(arm).astype(int)
    # the cuff: lowest row where the off-white sleeve is still widest
    cuff = max(y for y in range(top, bot) if ((a[y, :, 3] > 200) & (a[y, :, 2] > 170)).sum() > 0.5 * arm.width / 2)
    j_sh = band_centre(al, top + 0.05 * (bot - top), top + 0.12 * (bot - top))
    j_wr = band_centre(al, bot - 30, bot - 8)
    j_el = band_centre(al, cuff - 60, cuff - 20)
    for nm, im in (("arm", arm), ("arm_far", shade(arm, FAR_SHADE))):
        save(nm, im, shoulder=j_sh, elbow=j_el, wrist=j_wr)

    # ---- leg: one whole leg, hip to ankle; knee at the gather
    leg = load("body", "leg")
    al, top, bot = rows(leg)
    s = LEG_LEN / ((bot - top) * 0.94)
    leg = scaled(leg, LEG_WIDTH / leg.width, s)
    al, top, bot = rows(leg)
    a = np.asarray(leg).astype(int)
    wrap = next(y for y in range(top + (bot - top) // 2, bot)  # where the pale leg wrap starts
                if ((a[y, :, 3] > 200) & (a[y, :, 0] > 175)).sum() > 0.5 * ((a[y, :, 3] > 200).sum()))
    j_hip = band_centre(al, top + 0.04 * (bot - top), top + 0.10 * (bot - top))
    j_knee = (band_centre(al, wrap - 160, wrap - 100)[0], wrap - 120)
    j_ank = band_centre(al, bot - 40, bot - 15)
    for nm, im in (("leg", leg), ("leg_far", shade(leg, FAR_SHADE))):
        save(nm, im, hip=j_hip, knee=j_knee, ankle=j_ank)

    # ---- shoe in profile, toe right; ankle above the heel opening; sole = ground
    shoe = load("body", "shoe")
    shoe = scaled(shoe, SHOE_LEN / shoe.width)
    al, top, bot = rows(shoe)
    cols = np.nonzero(al.max(axis=0) > 128)[0]
    x_ank = cols[0] + 0.30 * (cols[-1] - cols[0])
    for nm, im in (("shoe", shoe), ("shoe_far", shade(shoe, FAR_SHADE))):
        save(nm, im, ankle=(x_ank, top + 0.15 * (bot - top)), toe=(cols[-1] - 20, bot - 25), sole=(x_ank, bot - 6))

    # ---- hands: fingers down, wrist at the top, thumb forward
    hk = HAND_H / load("face", "hand_open").height
    fa = np.asarray(arm).astype(float)
    fa = fa[int(0.75 * fa.shape[0]):int(0.9 * fa.shape[0])]
    fa = fa[(fa[..., 3] > 250) & (fa[..., 0] > 170)][:, :3]
    arm_skin = np.median(fa, axis=0)  # hands take the forearm's skin, so the wrist shows no colour step
    for state in HANDS:
        im = match_skin(scaled(load("face", f"hand_{state}"), hk), arm_skin)
        a = np.array(im)
        solid = ndimage.binary_erosion(a[..., 3] > 128, iterations=2)  # crisp edge, no pale halo at the wrist
        a[..., 3] = np.where(solid, a[..., 3], 0)
        im = Image.fromarray(a, "RGBA")
        al, top, bot = rows(im)
        wrist = band_centre(al, top, top + 25)
        for nm, imm in ((f"hand_{state}", im), (f"hand_{state}_far", shade(im, FAR_SHADE))):
            save(nm, imm, wrist=wrist, tip=band_centre(al, bot - 25, bot))

    # ---- face (scaled with the head)
    for kind, table in (("eyes", EYES), ("brows", BROWS)):
        for state in table:
            save(f"{kind}_{state}", scaled(load("face", f"{kind}_{state}"), EYE_SCALE * hs))
    for state in MOUTHS:
        im = scaled(load("mouths", f"mouth_{state}"), MOUTH_SCALE * hs)
        if state in ("scream", "oh"):
            im = fill_mouth(im)
        im = match_skin(im, skin_rgb)
        a = np.array(im)
        solid = ndimage.binary_erosion(ndimage.binary_fill_holes(a[..., 3] > 128), iterations=3)
        al, top, bot = rows(Image.fromarray(np.dstack([a[..., :3], solid * 255]).astype(np.uint8), "RGBA"))
        band = solid[top:top + max(6, int(0.08 * (bot - top)))]
        xs = np.nonzero(band.max(axis=0))[0]
        # the profile (lips side) keeps a hard edge; the cheek side fades into the head's skin, so no seam shows
        left = np.where(solid.any(axis=1), solid.argmax(axis=1), 0)[:, None]  # each row's cheek-side edge
        fade = np.clip((np.arange(a.shape[1])[None, :] - left) / 14, 0, 1) * solid
        front = np.arange(a.shape[1])[None, :] > xs[-1] - 25
        a[..., 3] = np.where(front, solid * 255, fade * 255).astype(np.uint8)
        im = Image.fromarray(a, "RGBA")
        save(f"mouth_{state}", im, anchor=(float(xs[-1]), float(top)))  # top-right: under the nose

    (OUT / "pieces.json").write_text(json.dumps(meta, indent=1))
    print(len(meta), "pieces in", OUT)


if __name__ == "__main__":
    main()
