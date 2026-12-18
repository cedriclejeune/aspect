"""Gather Zug's cutout pieces into zug/pieces/ with their joints, for build_rig.py -- zug.

    .venv/bin/python tools/cutout_extract.py rules/art/characters/cutout/zug/parts/parts-body-2.png build/zug/cut-body2
    .venv/bin/python tools/cutout_extract.py rules/art/characters/cutout/zug/parts/parts-face-hands-1.png build/zug/cut-face
    .venv/bin/python tools/cutout_extract.py rules/art/characters/cutout/zug/parts/parts-eyes-mouths-1.png build/zug/cut-em
    .venv/bin/python rules/art/characters/cutout/hands_backfist.py zug
    .venv/bin/python rules/art/characters/cutout/prep_zug.py

Same scheme as prep_goblin.py: whole arm and whole leg (boot drawn in the leg, foot_in_leg), each described twice for
the rig (upper/lower halves in one image frame). The head piece carries his hair and the two braids; the chin is set
by hand as its "bottom" joint (the braids hang lower). Extras: the moustache (slot "hat", over the mouth), the bow and
quiver on his back (one composed image, slot "back"), the pouch and compass on his belt (one image, slot "belt_gear").
Face sheet: Qwen drew every open eye with its eyebrow and a skin patch fused on (3 tries); the brow band is erased
from open / smug / scared, the angry eyes keep theirs (brows control "none" for angry, as for every character).
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageOps
from scipy import ndimage

from prep_chadbjorn import joints, scaled

sys.path.insert(0, str(Path(__file__).resolve().parents[4] / "tools"))
from cutout_extract import key, name_pieces  # noqa: E402

ROOT = Path(__file__).resolve().parents[4]
HERE = Path(__file__).resolve().parent
ZUG = HERE / "zug"
PARTS = ZUG / "parts"
PROPS = HERE / "props" / "pieces"
BUILD = ROOT / "build" / "zug"
OUT = ZUG / "pieces"

HEAD = 1.35          # head (with hair) a bit too big
FACE_SCALE = 0.21 * HEAD   # face sheet -> body sheet
HAND_SCALE = 0.34
TORSO_SCALE = 0.52   # torso-sleeveless-2.png is the 800x810 sheet crop redrawn at 1536x1536
NECK_SCALE = 0.8
G = 1.3             # whole puppet, applied last: his head top a bit above Chadbjorn's
EAR = 0.75           # the sheet's ear is too big for him
ARM = (1.05, 1.25)   # (width, height): longer arms and legs, he is tall and lanky
LEG = (1.15, 1.45)

EYES = ["open", "smug", "closed", "scared", "angry"]
TRIM_BROW = {"open", "smug", "scared"}
BROWS = ["neutral", "vain", "scared", "frown"]
MOUTHS = {"pout": "cut-em", "smirk": "cut-em", "scream": "cut-em", "gritted": "cut-em",
          "flat": "cut-em"}   # state -> the sheet whose mouth is kept; "oh" = the scream, shrunk (no sheet drew a usable one)
HANDS = ["open", "fist", "grip", "flat"]
_EYE_NAMES = [f"eyes_{st}_{s}" for st in EYES for s in "rl"]
# each cut folder's pieces in cutout_extract's reading order: name_pieces() renames 01.png... to these
NAMES = {
    "cut-body2": ["head", "head_2", "ear", "ear_2", "moustache", "neck", "hips", "arm", "arm_2", "torso", "leg",
                  "leg_2"],
    "cut-em": _EYE_NAMES + ["mouth_pout", "mouth_smirk", "mouth_scream", "mouth_gritted", "mouth_flat", "mouth_flat_2",
                            "sketch_1", "mouth_oh_sketch", "sketch_2"],
    "cut-face": _EYE_NAMES + ["brows_neutral_r", "brows_neutral_l", "brows_vain_r", "brows_vain_l", "brows_scared_r",
                              "brows_scared_l", "brows_spare_r", "brows_spare_l", "brows_frown_r", "brows_frown_l",
                              "mouth_pout", "mouth_smirk", "mouth_scream", "mouth_gritted", "mouth_flat"]
                + [f"hand_{st}" for st in HANDS],
}

# head-piece pixels (after HEAD): chin, face spots, ear bases, under the nose
CHIN = (167, 358)
FACE = {"eye_r": (115, 165), "eye_l": (210, 165), "brow_r": (113, 142), "brow_l": (212, 142), "mouth": (167, 305),
        "ear_r": (80, 180), "ear_l": (252, 180)}
NOSE = (166, 256)


def load(folder, name):
    return Image.open(BUILD / folder / f"{name}.png")


def keyed(path):
    rgb, al = key(np.asarray(Image.open(path).convert("RGB")))
    im = Image.fromarray(np.dstack([rgb, (al * 255).astype(np.uint8)]), "RGBA")
    return im.crop(im.split()[3].point(lambda v: 255 if v > 128 else 0).getbbox())


def trim_brow(im):
    """Erase the dark brow band on top of an eye piece: rows from the top while most opaque pixels are dark."""
    a = np.asarray(im).copy()
    al = a[..., 3] > 128
    rows = np.nonzero(al.any(axis=1))[0]
    y = rows[0]
    while y < rows[-1]:
        px = a[y][al[y]]
        if len(px) and (px[:, :3].astype(int).sum(1) < 250).mean() < 0.5:
            break
        y += 1
    a[:y + 3, :, 3] = 0
    out = Image.fromarray(a, "RGBA")
    return out.crop(out.split()[3].getbbox())


def bare_eye(im):
    """Keep only the eye itself (whites, iris, lid lines): drop the skin patch Qwen drew round it, and green spill."""
    a = np.asarray(im).copy()
    r, g, b = (a[..., i].astype(int) for i in range(3))
    keep = (a[..., 3] > 128) & ~(((r - b > 55) & (r > 120)) | (g > r + 5))
    keep = ndimage.binary_opening(keep, iterations=1)
    lab, k = ndimage.label(keep)
    sizes = ndimage.sum(keep, lab, range(1, k + 1))
    keep = np.isin(lab, [i + 1 for i, v in enumerate(sizes) if v > 60])
    a[..., 3] = np.where(keep, a[..., 3], 0)
    out = Image.fromarray(a, "RGBA")
    return pad(out.crop(out.split()[3].getbbox()), 4)


def stretched(im, sx, sy):
    return im.resize((round(im.width * sx), round(im.height * sy)), Image.LANCZOS)


def pad(im, m=8):
    out = Image.new("RGBA", (im.width + 2 * m, im.height + 2 * m))
    out.paste(im, (m, m))
    return out


def rotated(im, deg):
    return im.rotate(deg, resample=Image.BICUBIC, expand=True)


def grow(meta, g):
    """Scale the whole puppet by G: every piece image and every pixel coordinate (he stands a bit taller than
    Chadbjorn)."""
    for name, m in meta.items():
        if name == "_config":
            continue
        f = OUT / f"{name}.png"
        if f.exists():
            im = Image.open(f)
            im.resize((round(im.width * g), round(im.height * g)), Image.LANCZOS).save(f)
        for k, v in m.items():
            m[k] = [x * g for x in v] if isinstance(v, (list, tuple)) else v * g
    c = meta["_config"]
    c["face"] = {k: [x * g for x in v] for k, v in c["face"].items()}
    c["leg_top"] *= g
    for ex in c["extras"]:
        ex["at"] = [x * g for x in ex["at"]]
        ex["anchor"] = [x * g for x in ex["anchor"]]


def main():
    for folder, names in NAMES.items():
        name_pieces(BUILD / folder, names)
    OUT.mkdir(parents=True, exist_ok=True)
    for f in (f for f in OUT.glob("*.png") if "backfist" not in f.name):  # back-fists come from hands_backfist.py
        f.unlink()
    meta = {}

    def save(name, im, extra=None):
        im.save(OUT / f"{name}.png")
        with np.errstate(all="ignore"):
            j = joints(im)
        j = {k: v if np.isfinite(v).all() else (im.width / 2, im.height / 2) for k, v in j.items()}  # thin mouths
        meta[name] = {"size": im.size, **j, **(extra or {})}

    # ---- body
    save("head", scaled(load("cut-body2", "head"), HEAD), {"bottom": CHIN})
    save("ear", scaled(load("cut-body2", "ear"), EAR))       # tip up and out to the image right: his left ear
    save("neck", scaled(load("cut-body2", "neck"), NECK_SCALE))
    save("hips", load("cut-body2", "hips"))
    save("arm", stretched(load("cut-body2", "arm"), *ARM))                      # his right arm; the left is mirrored
    torso = pad(scaled(keyed(PARTS / "torso-sleeveless-2.png"), TORSO_SCALE))
    t = np.asarray(torso).astype(int)
    al = t[..., 3] > 128
    rows = np.nonzero(al.any(axis=1))[0]
    # the belt: the rows where brown (r > b) dominates
    brown = [((t[y][al[y]][:, 0] > t[y][al[y]][:, 2] + 20).mean() if al[y].any() else 0) for y in range(t.shape[0])]
    belt = [y for y in rows if brown[y] > 0.6]
    waist_y = belt[-1]
    xs = np.nonzero(al[waist_y])[0]
    save("torso", torso, {"bottom": (float((xs[0] + xs[-1]) / 2), float(waist_y))})

    # leg with the boot drawn in: the ankle is the narrowest row in the boot shaft's lower part
    leg = stretched(load("cut-body2", "leg"), *LEG)
    a = np.asarray(leg)[..., 3] > 128
    rows = np.nonzero(a.any(axis=1))[0]
    top, bot = rows[0], rows[-1]
    h = bot - top
    lo, hi = int(top + 0.72 * h), int(top + 0.86 * h)
    ankle = lo + int(np.argmin([a[y].sum() for y in range(lo, hi)]))
    ax = float(np.nonzero(a[ankle])[0].mean())
    lj = joints(leg)
    save("leg", leg, {"top": lj["top"], "bottom": (ax, float(ankle)), "ankle_y": float(ankle)})
    # foot: not drawn (foot_in_leg), but the rig places the ground and the toe from it: the boot below the ankle
    foot = leg.crop((0, ankle, leg.width, bot + 1))
    meta["foot"] = {"size": (foot.width, foot.height + 12), "top": (ax, 0.0), "bottom": (ax, float(foot.height))}

    # ear base: the lowest, innermost part
    e = np.asarray(Image.open(OUT / "ear.png"))[..., 3] > 128
    ys, xs = np.nonzero(e)
    base = ys > ys.max() - 0.2 * (ys.max() - ys.min())
    meta["ear"]["base"] = (float(xs[base].mean()), float(ys[base].mean()) - 10)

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
    y = int(rows[0] + 0.13 * (rows[-1] - rows[0]))
    xs = np.nonzero(t[y] > 128)[0]
    inset = 0.04 * (xs[-1] - xs[0])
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
            im = load("cut-face", f"eyes_{state}_{side}")
            if state in TRIM_BROW:
                im = trim_brow(im)
            im = bare_eye(im)
            save(f"eyes_{state}_{side}", scaled(im, FACE_SCALE))
    for state in BROWS:
        for side in "rl":
            save(f"brows_{state}_{side}", scaled(load("cut-face", f"brows_{state}_{side}"), FACE_SCALE))
    for state, folder in MOUTHS.items():
        save(f"mouth_{state}", scaled(load(folder, f"mouth_{state}"), FACE_SCALE))
    scream = load("cut-em", "mouth_scream")
    save("mouth_oh", scaled(scream.resize((int(scream.width * 0.5), int(scream.height * 0.8)), Image.LANCZOS),
                            FACE_SCALE))
    for state in HANDS:
        im = scaled(load("cut-face", f"hand_{state}"), HAND_SCALE)
        save(f"hand_{state}_r", im)
        save(f"hand_{state}_l", ImageOps.mirror(im))
    for side in "rl":
        f = OUT / f"hand_backfist_{side}.png"
        if f.exists():  # hands_backfist.py sized it to hand_fist_r; resize from it again so reruns don't compound
            bf = Image.open(f)
            fh = meta["hand_fist_r"]["size"][1]
            save(f"hand_backfist_{side}", bf.resize((round(bf.width * fh / bf.height), fh), Image.LANCZOS))

    # ---- extras
    must = scaled(load("cut-body2", "moustache"), 0.66)  # drawn too big on the sheet
    save("moustache", must)
    head_h = meta["head"]["size"][1]
    # bow (library, upright) tilted along his back, quiver over his right shoulder: one image, slot "back"
    bow = Image.open(PROPS / "bow.png")
    bow = rotated(bow.resize((int(bow.width * 1.55), int(bow.height * 1.55)), Image.LANCZOS), -14)
    quiver = rotated(scaled(Image.open(PROPS / "quiver.png"), 0.85), 28)
    back = Image.new("RGBA", (max(bow.width, quiver.width) + 300, bow.height))
    back.alpha_composite(bow, (back.width - bow.width, 0))
    back.alpha_composite(quiver, (0, 120))
    back = back.crop(back.getbbox())
    save("back_gear", back)
    # pouch (library) and the brass compass (cut from the design figure) on a thong: one image, slot "belt_gear"
    fig = Image.open(ZUG / "proposals" / "figure-2.png").convert("RGBA")
    cx, cy, r = 933, 1395, 58
    comp = fig.crop((cx - r, cy - r, cx + r, cy + r))
    mask = Image.new("L", comp.size, 0)
    ImageDraw.Draw(mask).ellipse((2, 2, 2 * r - 2, 2 * r - 2), fill=255)
    comp.putalpha(mask)
    ImageDraw.Draw(comp).ellipse((2, 2, 2 * r - 2, 2 * r - 2), outline=(25, 20, 15, 255), width=4)
    comp = scaled(comp, 0.95)
    pouch = scaled(Image.open(PROPS / "pouch.png"), 0.3)
    gear = Image.new("RGBA", (pouch.width + comp.width + 10, 30 + max(pouch.height, comp.height + 90)))
    d = ImageDraw.Draw(gear)
    tx = comp.width // 2
    d.line((tx, 0, tx, 92), fill=(70, 45, 25, 255), width=5)          # the thong
    gear.alpha_composite(comp, (0, 88))
    gear.alpha_composite(pouch, (comp.width - 20, 4))
    gear = gear.crop(gear.getbbox())
    save("belt_gear", gear)

    tj = meta["torso"]
    belt_x = tj["bottom"][0] + 0.16 * tj["size"][0]
    extras = [
        {"name": "moustache", "img": "moustache", "bone": "head", "slot": "hat", "parent": "head",
         "at": list(NOSE), "anchor": [must.width / 2, 10]},
        {"name": "back_gear", "img": "back_gear", "bone": "spine", "slot": "back", "parent": "torso",
         "at": [tj["size"][0] * 0.5, tj["shoulder_r"][1] + 40], "anchor": [back.width * 0.55, back.height * 0.42]},
        {"name": "belt_gear", "img": "belt_gear", "bone": "spine", "slot": "belt_gear", "parent": "torso",
         "at": [belt_x, tj["bottom"][1] - 15], "anchor": [comp.width / 2, 0]},
    ]
    meta["_config"] = {"name": "Zug", "head_scale": HEAD, "face": FACE, "ears": True, "leg_top": 15,
                       "foot_in_leg": True, "extras": extras}
    grow(meta, G)
    (OUT / "pieces.json").write_text(json.dumps(meta, indent=1, default=float))
    print(len(meta), "pieces in", OUT, "head", meta["head"]["size"], "ankle", ankle, "waist", waist_y)


if __name__ == "__main__":
    main()
