"""Gather Hilda's cutout pieces into hilda/pieces/ with their joints, for build_rig.py -- hilda.

    .venv/bin/python tools/cutout_extract.py hilda/parts/parts-body-1.png build/hilda/body1
    .venv/bin/python tools/cutout_extract.py hilda/parts/edit-torso-2.png build/hilda/torso --min-area 20000
    .venv/bin/python tools/cutout_extract.py hilda/parts/parts-face-hands-1.png build/hilda/face1 --min-area 300
    .venv/bin/python tools/cutout_extract.py hilda/parts/parts-face-hands-2.png build/hilda/face2 --min-area 300
    .venv/bin/python tools/cutout_extract.py hilda/parts/props-1.png build/hilda/props1
    .venv/bin/python tools/cutout_extract.py hilda/parts/props-2.png build/hilda/props2
    .venv/bin/python rules/art/characters/cutout/hands_backfist.py hilda   (after a first run: it needs hand_fist_r.png)
    .venv/bin/python rules/art/characters/cutout/prep_hilda.py

All body pieces at body-sheet scale (parts-body-1.png), then everything times SCALE so she stands about 2/3 of
Chadbjorn's height. The legs are drawn with their bare feet (foot_in_leg); the sheet draws them in pairs joined by a
thin line at the top, so the pair is split at its gap. The beanie is baked onto the head piece (build_rig frames the
camera on the head's top, so a separate hat would be cut off on the jump). Braids, pack, pouch and hip axe are
"extras" in _config. State names follow Chadbjorn's: smug = half-closed, vain = cheeky brow, pout = warm smile,
smirk = toothy grin.
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps

from prep_chadbjorn import joints, scaled
from cutout_extract import name_pieces  # noqa: E402  (prep_chadbjorn puts tools/ on the path)

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
BUILD = ROOT / "build" / "hilda"
OUT = HERE / "hilda" / "pieces"

SCALE = 1.14        # so she stands 2/3 of Chadbjorn (head top to sole, without the beanie): checked at the end
FACE_SCALE = 0.27   # face sheet 2 -> body sheet
HAND_SCALE = 0.33
PROP_SCALE = 0.68   # props sheet -> body sheet (the pouch and axe; the pack x1.3's width)

EYES = ["open", "smug", "closed", "scared", "angry"]
BROWS = ["neutral", "vain", "scared", "frown"]
MOUTHS = ["pout", "smirk", "scream", "gritted", "oh", "flat"]
HANDS = {"open": "face2", "fist": "face2", "grip": "face2", "flat": "face1"}  # state -> the sheet whose hand is kept
# each cut folder's pieces in cutout_extract's reading order: name_pieces() renames 01.png... to these
NAMES = {
    "body1": ["head", "beanie", "braid_r", "braid_l", "neck", "torso", "hips", "arm", "arm_2", "arm_3", "legs_2",
              "legs", "foot", "foot_2"],
    "face1": ["brow_a", "brow_b", "eye_open_a", "eye_open_b", "eye_smug_a", "eye_smug_b", "line_a", "line_b",
              "line_c", "eye_scared_a", "eye_scared_b", "eye_angry_a", "eye_angry_b", "brow_c", "eye_brow_a",
              "brow_d", "brow_e", "brow_f", "brow_g", "eye_open_c", "eye_scared_c", "eye_scared_d", "eye_brow_b",
              "eye_brow_c", "mouth_pout", "mouth_smirk", "mouth_scream", "mouth_gritted", "mouth_oh", "mouth_flat",
              "hand_open", "hand_fist", "hand_grip", "hand_flat"],
    "face2": [f"{k}_{st}_{s}" for k, sts in (("eyes", EYES), ("brows", BROWS)) for st in sts for s in "rl"]
             + [f"mouth_{st}" for st in MOUTHS] + ["hand_open", "hand_fist", "hand_grip", "hand_flat"],
    "props1": ["pack", "axe", "sling", "pouch"],
    "props2": ["pack", "sling", "axe", "pouch"],
    "torso": ["torso"],
}

# on the bare head piece (parts-body-1 #1, 489x403): eyes, brows, mouth; braid tops
FACE = {"eye_r": (178, 192), "eye_l": (318, 192), "brow_r": (176, 158), "brow_l": (320, 158), "mouth": (250, 302)}
BRAID_AT = {"r": (92, 250), "l": (398, 250)}  # tops tucked behind the head (slot "ear")
BEANIE_BRIM = 128   # head-piece y where the beanie's brim ends (above the brows)


def load(folder, name):
    return Image.open(BUILD / folder / f"{name}.png")


def S(im, k=1.0):
    return scaled(im, SCALE * k)


def alpha_rows(im):
    a = np.asarray(im)[..., 3] > 128
    return a, np.nonzero(a.any(axis=1))[0]


def width_at(im, frac):
    a, rows = alpha_rows(im)
    y = int(rows[0] + frac * (rows[-1] - rows[0]))
    xs = np.nonzero(a[y])[0]
    return xs[-1] - xs[0]


def main():
    for folder, names in NAMES.items():
        name_pieces(BUILD / folder, names)
    OUT.mkdir(parents=True, exist_ok=True)
    meta = {}

    def save(name, im, extra=None):
        im.save(OUT / f"{name}.png")
        meta[name] = {"size": im.size, **joints(im), **(extra or {})}

    # head + beanie in one piece: the beanie's brim bottom on BEANIE_BRIM, centred on the head
    head, beanie = load("body1", "head"), load("body1", "beanie")
    ba, brows_ = alpha_rows(beanie)
    bx = (head.width - beanie.width) // 2
    by = BEANIE_BRIM - brows_[-1]
    dy = max(0, -by)
    hb = Image.new("RGBA", (max(head.width, beanie.width), head.height + dy))
    hb.alpha_composite(head, (0, dy))
    hb.alpha_composite(beanie, (max(0, bx), by + dy))
    hb = S(hb)
    save("head", hb)
    sc = SCALE
    face = {k: ((x) * sc, (y + dy) * sc) for k, (x, y) in FACE.items()}

    save("neck", S(load("body1", "neck")))
    # torso: the edit without sleeve stubs, scaled so the tunic skirt is as wide as on the sheet
    old, new = load("body1", "torso"), load("torso", "torso")
    save("torso", S(scaled(new, width_at(old, 0.85) / width_at(new, 0.85))))
    save("hips", S(load("body1", "hips")))
    save("arm", S(load("body1", "arm")))  # the sleeve to the wrist; no hand drawn

    # leg with its foot: the left half of the middle pair (her right leg, toes out to the image left)
    pair = load("body1", "legs")
    leg = S(pair.crop((0, 0, 282, pair.height)))
    a, rows = alpha_rows(leg)
    top, bot = rows[0], rows[-1]
    lo, hi = int(top + 0.5 * (bot - top)), int(top + 0.8 * (bot - top))
    ankle = lo + int(np.argmin([a[y].sum() for y in range(lo, hi)]))
    xs = np.nonzero(a[ankle])[0]
    ax = (xs[0] + xs[-1]) / 2
    save("leg", leg, {"bottom": (float(ax), float(ankle)), "ankle_y": float(ankle)})
    # the foot below the ankle, only for the rig's layout (ground and toe): never drawn (foot_in_leg)
    foot = leg.crop((0, ankle, leg.width, leg.height))
    save("foot", foot, {"top": (float(ax), 0.0)})

    for limb, upper, lower in (("arm", "upper_arm", "forearm"), ("leg", "thigh", "shin")):
        m = meta[limb]
        (tx, ty), (bx_, by_) = m["top"], m["bottom"]
        mid = ((tx + bx_) / 2, ty + 0.5 * (by_ - ty))
        meta[upper] = {"size": m["size"], "top": m["top"], "bottom": mid}
        lower_top = (mid[0], mid[1] - 30 * sc) if limb == "leg" else mid
        meta[lower] = {"size": m["size"], "top": lower_top, "bottom": m["bottom"]}
        m.update({"upper_at": (0, 0), "upper_size": m["size"], "joint_y": mid[1]})

    t = np.asarray(Image.open(OUT / "torso.png"))[..., 3]
    rows = np.nonzero(t.max(axis=1) > 128)[0]
    y = int(rows[0] + 0.17 * (rows[-1] - rows[0]))
    xs = np.nonzero(t[y] > 128)[0]
    inset = 0.08 * (xs[-1] - xs[0])
    meta["torso"]["shoulder_r"] = (float(xs[0] + inset), float(y))
    meta["torso"]["shoulder_l"] = (float(xs[-1] - inset), float(y))
    h = np.asarray(Image.open(OUT / "hips.png"))[..., 3]
    rows = np.nonzero(h.max(axis=1) > 128)[0]
    y = int(rows[0] + 0.35 * (rows[-1] - rows[0]))
    xs = np.nonzero(h[y] > 128)[0]
    w = xs[-1] - xs[0]
    meta["hips"]["leg_r"] = (float(xs[0] + 0.27 * w), float(y))
    meta["hips"]["leg_l"] = (float(xs[-1] - 0.27 * w), float(y))

    for kind, table in (("eyes", EYES), ("brows", BROWS)):
        for state in table:
            for side in "rl":
                save(f"{kind}_{state}_{side}", S(load("face2", f"{kind}_{state}_{side}"), FACE_SCALE))
    for state in MOUTHS:
        save(f"mouth_{state}", S(load("face2", f"mouth_{state}"), FACE_SCALE))
    for state, folder in HANDS.items():
        im = load(folder, f"hand_{state}")
        if state == "flat":  # sheet 1's flat hand, at the height of sheet 2's fist relative to its width
            im = scaled(im, 0.95 * load("face2", "hand_fist").width / im.width)
        im = S(im, HAND_SCALE)
        save(f"hand_{state}_r", im)
        save(f"hand_{state}_l", ImageOps.mirror(im))
    for side in "rl":  # back of the fist: cut by hands_backfist.py from hilda/parts/hands-backfist.png
        f = OUT / f"hand_backfist_{side}.png"
        if f.exists():
            save(f"hand_backfist_{side}", Image.open(f))

    # extras: braids on the head, pack behind, pouch and axe on the belt
    def extra(name, im, bone, slot, parent, at, anchor):
        save(name, im)
        return {"name": name, "img": name, "bone": bone, "slot": slot, "parent": parent,
                "at": [float(v) for v in at], "anchor": [float(v) for v in anchor]}

    extras = []
    for side in "rl":
        br = S(load("body1", f"braid_{side}"))
        x, y = BRAID_AT[side]
        extras.append(extra(f"braid_{side}", br, "head", "ear", "head", (x * sc, (y + dy) * sc),
                            (br.width / 2, 0.04 * br.height)))

    tw, th = meta["torso"]["size"]
    tt = meta["torso"]["top"]
    # where the head's top sits in torso pixels (build_rig: neck 25 px under the torso top, chin 50 px under the neck top)
    neck_base_y = tt[1] + 25
    neck_top_y = neck_base_y - (meta["neck"]["bottom"][1] - meta["neck"]["top"][1])
    head_top_y = neck_top_y + 50 - (meta["head"]["bottom"][1] - meta["head"]["top"][1])
    pack = S(load("props1", "pack"), PROP_SCALE * 1.3)
    extras.append(extra("pack", pack, "spine", "back", "torso", (tw / 2 - 15 * sc, head_top_y - 40 * sc),
                        (pack.width * 0.55, 0)))
    # belt: the darkest brown band in the upper middle of the torso
    ta = np.asarray(Image.open(OUT / "torso.png").convert("RGBA")).astype(int)
    rows = np.nonzero(ta[..., 3].max(axis=1) > 128)[0]
    brown = (ta[..., 0] > ta[..., 1] + 25) & (ta[..., 3] > 128)
    cand = [(brown[y].sum(), y) for y in range(int(rows[0] + 0.4 * (rows[-1] - rows[0])), int(rows[-1] * 0.85))]
    belt_y = max(cand)[1]
    pouch = S(load("props1", "pouch"), PROP_SCALE * 0.75)
    extras.append(extra("pouch", pouch, "spine", "belt_gear", "torso", (tw * 0.27, belt_y - 10 * sc),
                        (pouch.width / 2, 0)))
    axe = S(load("props1", "axe"), PROP_SCALE * 0.85)
    extras.append(extra("hip_axe", axe, "spine", "belt_gear", "torso", (tw * 0.74, belt_y - 25 * sc),
                        (axe.width * 0.45, 0)))

    # her sling (not rigged: for held() in a shot), from props-2.png, at the props scale
    save("sling", S(load("props2", "sling"), PROP_SCALE))

    meta["_config"] = {"name": "Hilda", "head_scale": 1.0, "face": face, "ears": False, "leg_top": -40 * sc,
                       "foot_in_leg": True, "extras": extras}
    (OUT / "pieces.json").write_text(json.dumps(meta, indent=1))

    # height check against Chadbjorn: head top to sole, along the rig's chain
    def height(m):
        tt_, tb = m["torso"]["top"], m["torso"]["bottom"]
        neck = m["neck"]["bottom"][1] - m["neck"]["top"][1]
        head = m["head"]["bottom"][1] - m["head"]["top"][1]
        up = (tb[1] - tt_[1]) - 25 + neck - 50 + head
        hip = -40 - m["hips"]["top"][1] + m["hips"]["leg_r"][1]
        if "ankle_y" in m["leg"]:
            down = hip + (m["leg"]["ankle_y"] - m["leg"]["top"][1]) + m["foot"]["size"][1] - 12
        else:
            th_ = m["thigh"]["bottom"][1] - m["thigh"]["top"][1]
            sh = m["shin"]["bottom"][1] - m["shin"]["top"][1] - 30
            down = hip + th_ + sh + m["foot"]["size"][1] - m["foot"]["top"][1] - 12
        return up + down
    chad = json.loads((HERE / "chadbjorn" / "pieces" / "pieces.json").read_text())
    hh, hc = height(meta) - dy * sc, height(chad)  # without the beanie
    print(len(meta), "pieces in", OUT, f"| height {hh:.0f} px vs Chadbjorn {hc:.0f}: {hh / hc:.2f}",
          f"(SCALE for 2/3: {SCALE * (2 / 3) * hc / hh:.3f})")


if __name__ == "__main__":
    main()
