"""Gather Kramus's cutout pieces into kramus/pieces/ with their joints, for build_rig.py -- kramus.

    .venv/bin/python tools/cutout_extract.py kramus/parts/parts-body-1.png build/kramus/cut-body-1
    .venv/bin/python tools/cutout_extract.py kramus/parts/parts-body-2.png build/kramus/cut-body-2
    .venv/bin/python tools/cutout_extract.py kramus/parts/parts-head-1.png build/kramus/cut-head-1
    .venv/bin/python tools/cutout_extract.py kramus/parts/parts-face-hands-1.png build/kramus/cut-face-hands-1
    .venv/bin/python tools/cutout_extract.py kramus/parts/parts-face-hands-2.png build/kramus/cut-face-hands-2
    .venv/bin/python rules/art/characters/cutout/prep_kramus.py
    .venv/bin/python rules/art/characters/cutout/hands_backfist.py kramus
    .venv/bin/python rules/art/characters/cutout/prep_kramus.py      (again, to add the back-fists to pieces.json)

All pieces end at body-sheet scale (parts-body-2.png). Kramus is a dwarf in a long robe:
- the TORSO is the whole robe, shoulders to hem (sash, knot and scale apron drawn in, sleeve stubs removed by an edit,
  parts/edit-torso.png). Its "bottom" joint (the waist the rig hangs everything from) is set by hand at the sash, not
  at the hem. The robe rides on the spine bone, so it stays rigid while the legs move under it;
- the LEGS are a navy trouser leg tucked into a boot, one drawing hip to toe (foot_in_leg). They hang behind the robe
  (draw order: torso over legs), so only the boots show below the hem until the legs spread on a jump;
- the HIPS fill the crotch behind the legs, as for the others; hidden under the robe;
- he has ONE eye. The eye patch and its strap are drawn on the head piece (over the eye on the image RIGHT, as on the
  turnaround, i.e. anatomically his LEFT eye). The rig's eye_l spot gets empty eye pieces, so only the eye at the
  image left (eyes_*_r) swaps. The brows stay a pair (one rides above the patch);
- extras (_config "extras"): beard + moustache with the four beaded braids (slot "beard", on the head bone), pack frame
  with the parchment roll (slot "back", on the spine), the hanging sash ends (slot "belt_gear", on the spine);
- the spear (pieces/spear.png) is a prop, not rigged (build_rig.py's extras only pin to torso/head/neck/hips).
State names follow Chadbjorn's so the clips drive every rig.
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps

from prep_chadbjorn import joints as _joints, scaled

sys.path.insert(0, str(Path(__file__).resolve().parents[4] / "tools"))
from cutout_extract import key, name_pieces  # noqa: E402

ROOT = Path(__file__).resolve().parents[4]
HERE = Path(__file__).resolve().parent / "kramus"
PARTS = HERE / "parts"
BUILD = ROOT / "build" / "kramus"
OUT = HERE / "pieces"

HEAD = 0.9           # head sheet -> body sheet (head a bit too big, as for the others)
ARM = 0.8            # the sheet's sleeves are long for a dwarf
PACK = 1.25          # the head sheet drew the pack frame small
SASH = 0.75
NECK_H = 110         # a dwarf has hardly any neck: the beard hides it
EYE_SCALE = 0.21     # face sheet -> body sheet (build_rig still grows eyes x1.75)
BROW_SCALE = 0.42
MOUTH_SCALE = 0.42
HAND_SCALE = 0.6
TORSO_SIZE = (730, 1090)
K = 0.88             # whole puppet, last: about 3/4 of Chadbjorn's height (head top to sole, as build_rig frames it)

EYES = ["open", "smug", "closed", "scared", "angry"]   # parts-face-hands-2, single eyes
BROWS = ["neutral", "vain", "scared", "frown"]          # frown: a touching pair (brows_frown_pair), split below
MOUTHS = ["pout", "smirk", "scream", "gritted", "oh", "flat"]
HANDS = ["open", "fist", "grip", "flat"]                # parts-face-hands-1
# each cut folder's pieces in cutout_extract's reading order: name_pieces() renames 01.png... to these
NAMES = {
    "cut-body-1": ["torso", "arm", "arm_2", "sash", "leg", "leg_2", "hips"],
    "cut-body-2": ["torso", "arm", "arm_2", "hips", "leg", "leg_2", "sash"],
    "cut-face-hands-1": ["eyes_open", "eyes_smug", "eyes_closed", "eyes_scared_pair", "eyes_angry", "eye_brow_a",
                         "eye_brow_b", "eye_brow_c", "brows_a", "brows_pair", "brows_b", "brows_c", "sketch"]
                        + [f"mouth_{st}" for st in MOUTHS]
                        + ["hand_open", "hand_fist", "hand_fist_2", "hand_fist_3", "hand_grip", "hand_flat"],
    "cut-face-hands-2": ["eyes_scared", "eyes_scared_2", "eyes_open", "eyes_smug", "eyes_closed", "eyes_angry",
                         "brows_neutral_r", "brows_neutral_l", "brows_vain_r", "brows_vain_l", "brows_scared_r",
                         "brows_scared_l", "brows_frown_pair"] + [f"mouth_{st}" for st in MOUTHS]
                        + ["hand_open", "hand_fist", "hand_grip", "hand_flat"],
    "cut-head-1": ["head", "neck", "beard", "pack", "spear"],
}

# head-piece pixels at sheet scale (multiplied by HEAD below): the one eye, the brows, the mouth under the moustache,
# and where the beard's moustache centre goes (just under the nose)
FACE_SHEET = {"eye_r": (178, 300), "eye_l": (420, 300), "brow_r": (178, 250), "brow_l": (420, 222),
              "mouth": (300, 548)}
BEARD_AT, BEARD_ANCHOR = (300, 500), (240, 140)     # head px / beard px (sheet scale)


def joints(im):
    """prep_chadbjorn.joints, with a centre fallback for pieces too thin for its end bands (the closed eye)."""
    a = np.asarray(im)[..., 3]
    rows = np.nonzero(a.max(axis=1) > 128)[0]
    if len(rows) < 30:
        ys, xs = np.nonzero(a > 128)
        c = (float(xs.mean()), float(ys.mean()))
        return {"top": c, "bottom": c}
    return _joints(im)


def load(folder, name):
    return Image.open(BUILD / folder / f"{name}.png")


def keyed(path):
    rgb, al = key(np.asarray(Image.open(path).convert("RGB")))
    im = Image.fromarray(np.dstack([rgb, (al * 255).astype(np.uint8)]), "RGBA")
    return im.crop(im.split()[3].point(lambda v: 255 if v > 128 else 0).getbbox())


def pad(im, m=8):
    out = Image.new("RGBA", (im.width + 2 * m, im.height + 2 * m))
    out.paste(im, (m, m))
    return out


def split_pair(im):
    """Two brows that touch: cut at the emptiest column of the middle third."""
    a = np.asarray(im)[..., 3] > 128
    w = a.shape[1]
    cols = a[:, w // 3: 2 * w // 3].sum(axis=0)
    x = w // 3 + int(np.argmin(cols))
    return im.crop((0, 0, x, im.height)), im.crop((x, 0, w, im.height))


def shrink(meta, k):
    """Scale every piece image and every pixel coordinate by K. The back-fists (cut by hands_backfist.py to the
    height of hand_fist_r.png) are fitted to the final fist height instead, so running the prep twice is safe."""
    def mul(v):
        return [mul(x) for x in v] if isinstance(v, (list, tuple)) else v * k
    fist_h = None
    for name in sorted(meta, key=lambda n: n.startswith("hand_backfist")):
        if name == "_config":
            continue
        m = meta[name]
        f = OUT / f"{name}.png"
        if name.startswith("hand_backfist"):
            im = Image.open(f)
            s = fist_h / im.height
        else:
            im, s = (Image.open(f) if f.exists() else None), k
        if im is not None and im.width > 16 and abs(s - 1) > 1e-3:
            im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
            im.save(f)
        for key_, v in list(m.items()):
            if key_ != "size":
                m[key_] = [x * s for x in v] if isinstance(v, (list, tuple)) else v * s
        m["size"] = list(im.size) if (im is not None and im.width > 16) else [round(x * s) for x in m["size"]]
        if name == "hand_fist_r":
            fist_h = im.height
    for sub in ("upper_arm", "forearm", "thigh", "shin", "foot"):  # share their limb's image: sizes follow it
        if sub != "foot":
            meta[sub]["size"] = meta["arm" if sub in ("upper_arm", "forearm") else "leg"]["size"]
    cfg = meta["_config"]
    cfg["face"] = {n: mul(v) for n, v in cfg["face"].items()}
    cfg["leg_top"] *= k
    for ex in cfg["extras"]:
        ex["at"], ex["anchor"] = mul(ex["at"]), mul(ex["anchor"])
    # build_rig hangs the hips 40 px (unscaled) above the waist: put the hip joints back on leg_top exactly
    hips_off_y = -40 - meta["hips"]["top"][1]
    for side in ("leg_r", "leg_l"):
        meta["hips"][side][1] = cfg["leg_top"] - hips_off_y


def main():
    for folder, names in NAMES.items():
        name_pieces(BUILD / folder, names)
    OUT.mkdir(parents=True, exist_ok=True)
    meta = {}

    def save(name, im, extra=None):
        im.save(OUT / f"{name}.png")
        meta[name] = {"size": im.size, **joints(im), **(extra or {})}

    # ---- body
    torso = pad(keyed(PARTS / "edit-torso.png").resize(TORSO_SIZE, Image.LANCZOS))
    save("torso", torso)
    tw = torso.width
    meta["torso"]["bottom"] = (tw / 2, 8 + 490)                      # the waist: middle of the sash
    meta["torso"]["shoulder_r"] = (8 + 95.0, 8 + 190.0)              # image left = his right
    meta["torso"]["shoulder_l"] = (8 + TORSO_SIZE[0] - 95.0, 8 + 190.0)
    hem = 8 + TORSO_SIZE[1] - meta["torso"]["bottom"][1]            # hem, below the waist

    save("arm", scaled(load("cut-body-2", "arm"), ARM))
    save("head", scaled(load("cut-head-1", "head"), HEAD))
    neck = load("cut-head-1", "neck")
    save("neck", neck.resize((round(neck.width * HEAD), NECK_H), Image.LANCZOS))
    save("hips", load("cut-body-2", "hips"))

    # leg + boot, one drawing; the ankle = narrowest row in the boot's upper part
    leg = load("cut-body-2", "leg")
    a = np.asarray(leg)[..., 3] > 128
    rows = np.nonzero(a.any(axis=1))[0]
    top, sole = rows[0], rows[-1]
    h = sole - top
    lo, hi = int(top + 0.72 * h), int(top + 0.86 * h)
    ankle_y = lo + int(np.argmin([a[y].sum() for y in range(lo, hi)]))
    xs = np.nonzero(a[ankle_y])[0]
    save("leg", leg)
    meta["leg"]["bottom"] = ((xs[0] + xs[-1]) / 2, float(ankle_y))
    meta["leg"]["ankle_y"] = float(ankle_y)
    # "foot": the boot below the ankle (not drawn: foot_in_leg), sized so build_rig's ground is the sole
    boot = leg.crop((0, ankle_y, leg.width, sole + 1))
    boot.save(OUT / "foot.png")
    bx = meta["leg"]["bottom"][0]
    meta["foot"] = {"size": (leg.width, int(sole - ankle_y + 12)), "top": (bx, 0.0),
                    "bottom": (bx, float(sole - ankle_y))}

    # where the legs hang: boots show about 420 px below the hem, so the hip sits sole - leg height below the waist
    leg_top_px = meta["leg"]["top"][1]
    hip_y = hem + 420 - (sole - leg_top_px)                           # layout y of the hip joint (waist = 0)
    hips_off_y = -40 - meta["hips"]["top"][1]                          # as build_rig.py lays the hips
    hx = meta["hips"]["top"][0]
    meta["hips"]["leg_r"] = (hx - 150.0, hip_y - hips_off_y)
    meta["hips"]["leg_l"] = (hx + 150.0, hip_y - hips_off_y)

    # whole limbs split at mid-length for the rig (as prep_goblin.py)
    for limb, upper, lower in (("arm", "upper_arm", "forearm"), ("leg", "thigh", "shin")):
        m = meta[limb]
        (tx, ty), (bx_, by) = m["top"], m["bottom"]
        mid = ((tx + bx_) / 2, ty + 0.5 * (by - ty))
        meta[upper] = {"size": m["size"], "top": m["top"], "bottom": mid}
        lower_top = (mid[0], mid[1] - 30) if limb == "leg" else mid
        meta[lower] = {"size": m["size"], "top": lower_top, "bottom": m["bottom"]}
        m.update({"upper_at": (0, 0), "upper_size": m["size"], "joint_y": mid[1]})

    # ---- extras
    beard = scaled(load("cut-head-1", "beard"), HEAD)
    beard.save(OUT / "beard.png")
    meta["beard"] = {"size": beard.size, **joints(beard)}
    pack = scaled(load("cut-head-1", "pack"), PACK)
    pack.save(OUT / "pack.png")
    meta["pack"] = {"size": pack.size, **joints(pack)}
    sash = scaled(load("cut-body-1", "sash"), SASH)
    sash.save(OUT / "sash_ends.png")
    meta["sash_ends"] = {"size": sash.size, **joints(sash)}
    spear = scaled(load("cut-head-1", "spear").rotate(90, expand=True), K)   # upright, blade up (a prop, not rigged)
    spear.save(OUT / "spear.png")                                      # final scale already: not in pieces.json

    torso_top = meta["torso"]["top"]
    extras = [
        {"name": "beard", "img": "beard", "bone": "head", "slot": "beard", "parent": "head",
         "at": [BEARD_AT[0] * HEAD, BEARD_AT[1] * HEAD], "anchor": [BEARD_ANCHOR[0] * HEAD, BEARD_ANCHOR[1] * HEAD]},
        # the parchment roll's centre (pack px 386, 241 at sheet scale) rides 170 px above the robe's top
        {"name": "pack", "img": "pack", "bone": "spine", "slot": "back", "parent": "torso",
         "at": [torso_top[0], torso_top[1] - 170], "anchor": [386 * PACK, 241 * PACK]},
        # the knot of the hanging ends on the robe's knot
        {"name": "sash_ends", "img": "sash_ends", "bone": "spine", "slot": "belt_gear", "parent": "torso",
         "at": [8 + 405, 8 + 575], "anchor": [sash.width / 2, 30 * SASH + 8]},
    ]

    # ---- face: one eye (the other side empty), two brows, mouths
    blank = Image.new("RGBA", (8, 8))
    for state in EYES:
        eye = scaled(load("cut-face-hands-2", f"eyes_{state}"), EYE_SCALE)
        if state == "scared":  # the sheet drew a pair: keep the left one
            eye = split_pair(eye)[0]
        save(f"eyes_{state}_r", eye)
        blank.save(OUT / f"eyes_{state}_l.png")                        # under the patch: nothing
        meta[f"eyes_{state}_l"] = {"size": (8, 8), "top": (4.0, 0.0), "bottom": (4.0, 8.0)}
    for state in BROWS:
        if state != "frown":
            r, l = (load("cut-face-hands-2", f"brows_{state}_{side}") for side in "rl")
        else:
            r, l = split_pair(load("cut-face-hands-2", "brows_frown_pair"))
        save(f"brows_{state}_r", scaled(r, BROW_SCALE))
        save(f"brows_{state}_l", scaled(l, BROW_SCALE))
    for state in MOUTHS:
        save(f"mouth_{state}", scaled(load("cut-face-hands-2", f"mouth_{state}"), MOUTH_SCALE))
    for state in HANDS:
        im = scaled(load("cut-face-hands-1", f"hand_{state}"), HAND_SCALE)
        save(f"hand_{state}_r", im)
        save(f"hand_{state}_l", ImageOps.mirror(im))
    for side in "rl":  # back of the fist: cut by hands_backfist.py from parts/hands-backfist.png
        f = OUT / f"hand_backfist_{side}.png"
        if f.exists():
            save(f"hand_backfist_{side}", Image.open(f))

    face = {k: (x * HEAD, y * HEAD) for k, (x, y) in FACE_SHEET.items()}
    meta["_config"] = {"name": "Kramus", "head_scale": HEAD, "face": face, "ears": False,
                       "leg_top": hip_y, "foot_in_leg": True, "extras": extras}
    shrink(meta, K)
    (OUT / "pieces.json").write_text(json.dumps(meta, indent=1))
    print(len(meta), "pieces in", OUT, "| hip y", hip_y, "hem", hem)


if __name__ == "__main__":
    main()
