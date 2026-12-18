"""Gather Kramus's PROFILE cutout pieces into kramus-side/pieces/ with the layout, for build_side_rig.py.

    .venv/bin/python rules/art/characters/cutout/kramus-side/prep_side.py

He faces image right (+x); "near" = his right side (the eye we see; the patch is on his far, left eye).
The Model Studio budget ran out after the figure, head and body sheets, so the profile set mixes three sources:
  - parts/parts-head-1.png  (cut in build/kramus-side/cut-parts-head-1): head, beard, neck, pack
  - parts/parts-body-1.png  (cut-parts-body-1): robe (torso), trouser leg, boot
  - proposals/figure-1.png: the open profile hand, cut out of the figure by its skin colour
  - parts/hand-fist-inside-1.png: the inside of the fist (palm side)
  - ../kramus/pieces/ (the front puppet, already at rig scale): arm, fist/grip/flat hands, eyes, brows, mouths, spear
Every piece is placed in FIGURE pixels on proposals/figure-1.png (the design of record), then the whole layout is
scaled by FS so that head top to sole = the front puppet's 2.431 units (1620.7 rig px; 1 px = 0.0015 units).
pieces.json: per piece "size" and "at" (top-left, layout rig px, y down); "_joints" (layout rig px); "_ground".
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
FRONT = HERE.parent / "kramus" / "pieces"
BUILD, OUT = ROOT / "build" / "kramus-side", HERE / "pieces"
SHEETS = ["parts-head-1", "parts-body-1"]
FIGURE = HERE / "proposals" / "figure-1.png"
FAR_SHADE = (0.70, 0.70, 0.78)
HEIGHT_PX = 2.431 / 0.0015  # front puppet: head bone tail z 2.431, feet on 0

# ---- placements, figure px (figure-1.png is 1728x2368; he stands with the sole on y = SOLE)
SOLE = 2190
HEAD_S, HEAD_NOSE_SRC, HEAD_NOSE_FIG = 0.85, (600, 320), (1185, 470)
HEAD_BROW_ERASE = (140, 215, 300, 282)   # x0, y0, x1, y1 in the head sheet: a stray dark brow above the ear
FACE_SRC = {"eye": (468, 262), "brow": (462, 226)}  # in the head sheet's pixels
MOUTH_FIG = (1168, 598)                  # the lips' front, under the moustache
BOOT_S, BOOT_HEEL_X = 1.25, 790
BEARD_S, BEARD_MOUSTACHE_SRC, BEARD_MOUSTACHE_FIG = (0.82, 0.68), (320, 50), (1150, 492)
TORSO_BOX = (520, 598, 1290, 2010)       # the robe's bounding box in the figure
PACK_S, PACK_AT = 1.25, (330, 268)
NECK_BOX = (850, 560, 990, 690)
SHOULDER, ARM_LEN, ARM_W = (780, 740), 700, 185
HIP_Y = 1150
LEG_W = 190
HAND_FIG = (735, 1475, 1055, 1725)       # box round the near hand in the figure
EYE_BOX = (993, 369, 1084, 412)          # the profile eye in the figure (open, stern)
EYE_SQUASH = 0.8
BROW_SCALE = 1.1
SPEAR_GRIP_FROM_BUTT = 640               # rig px from the butt to where the fist holds it
INSIDE_FIST = "hand-fist-inside-1.png"   # parts/: the inside of the fist (NEW_CHARACTER.md 2.4b), try 1 of 2


# each sheet's pieces in cutout_extract's reading order: cut() names the files after these
NAMES = {"parts-head-1": ["head", "beard", "neck", "pack"],
         "parts-body-1": ["robe", "robe_2", "leg", "leg_2", "boot", "boot_2", "boot_3"]}


def cut():
    """Cut each sheet once into build/kramus-side/cut-SHEET/, its pieces named after NAMES (retouched files are kept)."""
    sys.path.insert(0, str(ROOT / "tools"))
    from cutout_extract import name_pieces
    for sheet in SHEETS:
        d = BUILD / f"cut-{sheet}"
        if not (d / f"{NAMES[sheet][0]}.png").exists() and not (d / "01.png").exists():
            subprocess.run([sys.executable, str(ROOT / "tools" / "cutout_extract.py"), str(HERE / "parts" / f"{sheet}.png"),
                            str(d)], check=True, stdout=subprocess.DEVNULL)
        name_pieces(d, NAMES[sheet])


def load(sheet, name):
    return Image.open(BUILD / f"cut-{sheet}" / f"{name}.png").convert("RGBA")


def front(name):
    return Image.open(FRONT / f"{name}.png").convert("RGBA")


def scaled(im, sx, sy=None):
    sy = sx if sy is None else sy
    return im.resize((max(1, round(im.width * sx)), max(1, round(im.height * sy))), Image.LANCZOS)


def bbox(im):
    a = np.asarray(im)[..., 3]
    ys, xs = np.nonzero(a > 128)
    return xs.min(), ys.min(), xs.max(), ys.max()


def band_centre(im, y0, y1):
    a = np.asarray(im)[..., 3]
    ys, xs = np.nonzero(a[int(y0):int(y1)] > 128)
    return float(xs.mean()), float(y0 + ys.mean())


def shade(im, k):
    a = np.asarray(im).astype(float)
    a[..., :3] *= np.array(k)
    return Image.fromarray(a.clip(0, 255).astype(np.uint8), "RGBA")


def keep_largest(a):
    lab, n = ndimage.label(a[..., 3] > 128)
    if n > 1:
        sizes = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1))
        a[..., 3] = np.where(lab == 1 + int(np.argmax(sizes)), a[..., 3], 0)
    return a


def profile_eyes():
    """The profile eye cut from the figure (EYE_BOX), and the other states made from it by redrawing the lid.
    Closed is the front puppet's closed eye (a curve). Returned at figure scale."""
    x0, y0, x1, y1 = EYE_BOX
    a = np.array(Image.open(FIGURE).convert("RGBA")).astype(int)[y0:y1, x0:x1]
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    skin = (r > 150) & (r - b > 40) & ~((r > 215) & (g > 205) & (b > 190))
    m = ndimage.binary_dilation(~skin, iterations=1)
    m = ndimage.binary_fill_holes(m)
    lab, n = ndimage.label(m)
    m = lab == 1 + int(np.argmax(ndimage.sum(np.ones_like(lab), lab, range(1, n + 1))))
    a[..., 3] = np.where(m, 255, 0)
    ink = (40, 26, 24, 255)
    ys, xs = np.nonzero(m)
    top, bot, left, right = ys.min(), ys.max(), xs.min(), xs.max()
    out = {"open": a.copy()}

    def lid(arr, y_back, y_front):
        """Lower the upper lid to a line from (left, y_back) to (right, y_front): above it is cleared, the line inked."""
        arr = arr.copy()
        for x in range(arr.shape[1]):
            t = (x - left) / max(1, right - left)
            yl = int(round(y_back + t * (y_front - y_back)))
            arr[:max(0, yl - 2), x, 3] = 0
            if m[:, x].any():
                arr[max(0, yl - 2):yl + 3, x] = ink
        return arr

    h = bot - top
    out["smug"] = lid(a, top + 0.50 * h, top + 0.45 * h)
    out["angry"] = lid(a, top + 0.22 * h, top + 0.55 * h)
    sc = a.copy()
    iris = (sc[..., :3].sum(axis=2) < 200) & m
    inner = ndimage.binary_erosion(m, iterations=4)
    inner[:int(top + 0.35 * (bot - top))] = False  # keep the upper lid's line
    sc[iris & inner, :3] = (238, 232, 222)
    cy, cx = (top + bot) / 2, left + 0.78 * (right - left)
    yy, xx = np.mgrid[:sc.shape[0], :sc.shape[1]]
    sc[((yy - cy) ** 2 + (xx - cx) ** 2 < 25) & m] = ink
    out["scared"] = sc
    out = {k: Image.fromarray(v.astype(np.uint8), "RGBA") for k, v in out.items()}
    cl = front("eyes_closed_r")
    out["closed"] = cl.resize((round(cl.width * 1.4 * EYE_SQUASH / 0.8165), round(cl.height * 1.4 / 0.8165)), Image.LANCZOS)
    return out


def main():
    cut()
    OUT.mkdir(parents=True, exist_ok=True)
    for f in OUT.glob("*.png"):
        f.unlink()
    fig = {}  # name -> (image at figure scale, top-left in figure px)
    J = {}    # joints, figure px

    # ---- head: bald, strap across the dome; the stray brow stroke painted over with skin
    head = np.array(load("parts-head-1", "head"))
    x0, y0, x1, y1 = HEAD_BROW_ERASE
    reg = head[y0:y1, x0:x1].astype(int)
    skin = np.median(head[300:340, 380:460][..., :3].reshape(-1, 3), axis=0)
    dark = (reg[..., :3].sum(axis=2) < 330) & (reg[..., 3] > 128)
    dark = ndimage.binary_dilation(dark, iterations=3) & (reg[..., 3] > 128)
    reg[dark, :3] = skin
    head[y0:y1, x0:x1] = reg
    head = scaled(Image.fromarray(head, "RGBA"), HEAD_S)
    at = (HEAD_NOSE_FIG[0] - HEAD_NOSE_SRC[0] * HEAD_S, HEAD_NOSE_FIG[1] - HEAD_NOSE_SRC[1] * HEAD_S)
    fig["head"] = (head, at)
    head_top = at[1] + bbox(head)[1]
    for k, (sx, sy) in FACE_SRC.items():
        J[f"face_{k}"] = (at[0] + sx * HEAD_S, at[1] + sy * HEAD_S)
    J["face_mouth"] = MOUTH_FIG
    J["head_pivot"] = (960, 585)
    J["head_top"] = (960, head_top)
    fs = HEIGHT_PX / (SOLE - head_top)

    # ---- beard (moustache + beard + beaded braids); the bit of chin skin on its top is dropped
    b = np.array(load("parts-head-1", "beard")).astype(int)
    rgb = b[..., :3]
    skinish = (rgb[..., 0] > 150) & (rgb[..., 0] - rgb[..., 2] > 45)
    b[skinish, 3] = 0
    b = keep_largest(b.astype(np.uint8))
    beard = scaled(Image.fromarray(b, "RGBA"), *BEARD_S)
    at = (BEARD_MOUSTACHE_FIG[0] - BEARD_MOUSTACHE_SRC[0] * BEARD_S[0],
          BEARD_MOUSTACHE_FIG[1] - BEARD_MOUSTACHE_SRC[1] * BEARD_S[1])
    fig["beard"] = (beard, at)
    J["beard_root"] = (1060, 470)
    J["beard_tip"] = (1090, at[1] + bbox(beard)[3])

    # ---- neck (hidden by the beard)
    neck = load("parts-head-1", "neck")
    x0, y0, x1, y1 = NECK_BOX
    fig["neck"] = (neck.resize((x1 - x0, y1 - y0), Image.LANCZOS), (x0, y0))
    J["neck_base"] = (930, 650)

    # ---- robe = torso: shoulders to the hem, sash, knot, scale apron, sash ends drawn in; the armhole filled navy
    t = np.array(load("parts-body-1", "robe"))
    solid = ndimage.binary_fill_holes(t[..., 3] > 128)
    hole = solid & (t[..., 3] <= 128)
    body = (t[..., 3] > 200) & (t[..., 2] > t[..., 0] + 25) & (t[..., :3].sum(axis=2) > 120)  # robe navy, no outline
    navy = np.median(t[body][:, :3], axis=0)
    t[hole, :3], t[hole, 3] = navy, 255
    ring = ndimage.binary_dilation(hole, iterations=9) & ~hole & (t[..., :3].sum(axis=2) < 160)  # its outline too
    t[ring, :3] = navy
    torso = Image.fromarray(t, "RGBA")
    bx0, by0, bx1, by1 = bbox(torso)
    torso = torso.crop((bx0, by0, bx1 + 1, by1 + 1))
    x0, y0, x1, y1 = TORSO_BOX
    J["waist"] = (900, 1185)  # the sash: the robe bends here (spine above, hips below)
    fig["torso"] = (torso.resize((x1 - x0, y1 - y0), Image.LANCZOS), (x0, y0))

    # ---- pack frame with the parchment roll (behind everything)
    fig["pack"] = (scaled(load("parts-head-1", "pack"), PACK_S), PACK_AT)

    # ---- boot (profile, toe right) and trouser leg; far copies are the same drawings, darker
    boot = scaled(load("parts-body-1", "boot"), BOOT_S)
    bx0, by0, bx1, by1 = bbox(boot)
    at = (BOOT_HEEL_X - bx0, SOLE - by1)
    al = np.asarray(boot)[..., 3]
    yk = int(by0 + 0.62 * (by1 - by0))
    xs = np.nonzero(al[yk] > 128)[0]
    ankle = (at[0] + xs.mean(), at[1] + by0 + 0.80 * (by1 - by0))
    fig["shoe"] = (boot, at)
    J["ankle"], J["toe"], J["sole"] = ankle, (at[0] + bx1 - 30, SOLE - 20), (ankle[0], SOLE)
    J["hip"] = (ankle[0], HIP_Y)
    J["knee"] = (ankle[0], HIP_Y + 0.5 * (ankle[1] - HIP_Y))
    leg = load("parts-body-1", "leg")
    lx0, ly0, lx1, ly1 = bbox(leg)
    leg = leg.crop((lx0, ly0, lx1 + 1, ly1 + 1))
    top, bot = HIP_Y - 70, ankle[1] + 30
    leg = leg.resize((LEG_W, round(bot - top)), Image.LANCZOS)
    fig["leg"] = (leg, (ankle[0] - LEG_W / 2, top))

    # ---- arm: the front puppet's navy sleeve, shoulder to cuff (rig px -> figure px), stretched to the profile length
    arm = front("arm")
    ax0, ay0, ax1, ay1 = bbox(arm)
    arm = arm.crop((ax0, ay0, ax1 + 1, ay1 + 1))
    total = ARM_LEN / 0.90  # the shoulder joint sits 7 % down, the wrist 3 % up
    arm = arm.resize((ARM_W, round(total)), Image.LANCZOS)
    at = (SHOULDER[0] - ARM_W / 2, SHOULDER[1] - 0.07 * total)
    fig["arm"] = (arm, at)
    J["shoulder"] = SHOULDER
    J["wrist"] = (SHOULDER[0], SHOULDER[1] + ARM_LEN)
    J["elbow"] = (SHOULDER[0], SHOULDER[1] + ARM_LEN / 2)

    # ---- hands: wrist at the TOP, fingers down, thumb forward (right). All drawn at rig scale -> /fs to figure px
    hands = {}
    f1 = np.array(Image.open(FIGURE).convert("RGBA")).astype(int)
    x0, y0, x1, y1 = HAND_FIG
    crop = f1[y0:y1, x0:x1].copy()
    r, g, bb = crop[..., 0], crop[..., 1], crop[..., 2]
    sk = (r > 150) & (r - bb > 40) & (g > 100)
    sk = ndimage.binary_opening(sk, iterations=2)
    lab, n = ndimage.label(sk)
    sk = lab == 1 + int(np.argmax(ndimage.sum(np.ones_like(lab), lab, range(1, n + 1))))
    sk = ndimage.binary_fill_holes(ndimage.binary_closing(sk, iterations=4))
    outline = ndimage.binary_dilation(sk, iterations=5) & ~sk
    m = sk | outline
    out = crop.copy()
    out[outline & (crop[..., :3].sum(axis=2) > 200), :3] = (35, 28, 30)  # robe pixels round the hand -> outline
    out[..., 3] = np.where(m, 255, 0)
    # the top edge (cuff) is a straight wrist cut: keep it, the sleeve covers it
    hands["open"] = Image.fromarray(out.astype(np.uint8), "RGBA")
    hands["fist"] = scaled(front("hand_fist_r").rotate(180).transpose(Image.FLIP_LEFT_RIGHT), 1.15 / fs)
    hands["grip"] = scaled(front("hand_backfist_r").rotate(180), 1.15 / fs)
    hands["flat"] = scaled(front("hand_flat_r").rotate(180).transpose(Image.FLIP_LEFT_RIGHT), 1.15 / fs)
    # inside of the fist (palm side: curled fingers, the thumb across them), wrist up, thumb forward; as tall as the fist
    sys.path.insert(0, str(ROOT / "tools"))
    from cutout_extract import key
    rgb, al = key(np.asarray(Image.open(HERE / "parts" / INSIDE_FIST).convert("RGB")))
    lab, n = ndimage.label(al > 0.5)
    big = np.argmax(ndimage.sum(al > 0.5, lab, range(1, n + 1))) + 1
    al = np.where(ndimage.binary_dilation(lab == big, iterations=3), al, 0)
    im = Image.fromarray(np.dstack([rgb, (al * 255).astype(np.uint8)]), "RGBA")
    im = im.crop(im.getbbox())
    hands["inside"] = scaled(im, hands["fist"].height / im.height)
    for st, im in hands.items():
        x0, y0, x1, y1 = bbox(im)
        im = im.crop((x0, y0, x1 + 1, y1 + 1))
        wx = band_centre(im, 0, 25)[0] if st != "open" else 0.30 * im.width
        fig[f"hand_{st}"] = (im, (J["wrist"][0] - wx, J["wrist"][1] - 10))
        if st == "grip":
            J["grip"] = (J["wrist"][0] - wx + im.width / 2, J["wrist"][1] - 10 + 0.55 * im.height)

    # ---- face (front pieces, rig px -> figure px)
    for st, im in profile_eyes().items():
        fig[f"eyes_{st}"] = (im, (J["face_eye"][0] - im.width / 2, J["face_eye"][1] - im.height / 2))
    for st in ("neutral", "vain", "scared", "frown"):
        im = scaled(front(f"brows_{st}_r"), BROW_SCALE / fs)
        fig[f"brows_{st}"] = (im, (J["face_brow"][0] - im.width / 2, J["face_brow"][1] - im.height / 2))
    for st in ("pout", "smirk", "scream", "gritted", "oh", "flat"):
        im = front(f"mouth_{st}")
        im = im.crop((0, 0, im.width // 2 + 4, im.height))  # the left half: the lips' middle becomes the profile edge
        im = scaled(im, 0.85 / fs, 1.0 / fs)
        x0, y0, x1, y1 = bbox(im)
        fig[f"mouth_{st}"] = (im, (MOUTH_FIG[0] - x1, MOUTH_FIG[1] - 0.45 * im.height))

    # ---- spear (front puppet's, rig px): blade up, butt down; the grip joint is on the shaft
    sp = front("spear")
    x0, y0, x1, y1 = bbox(sp)
    sp = scaled(sp.crop((x0, y0, x1 + 1, y1 + 1)), 1 / fs)
    shaft_x = band_centre(sp, sp.height * 0.6, sp.height * 0.7)[0]
    grip_y = sp.height - SPEAR_GRIP_FROM_BUTT / fs
    fig["spear"] = (sp, (J["grip"][0] - shaft_x, J["grip"][1] - grip_y))
    J["spear_tip"] = (J["grip"][0], J["grip"][1] - grip_y)

    # ---- far copies
    for nm in ["arm", "leg", "shoe"] + [f"hand_{s}" for s in hands]:
        im, at = fig[nm]
        fig[f"{nm}_far"] = (shade(im, FAR_SHADE), at)

    # ---- to rig pixels
    meta = {}
    for nm, (im, at) in fig.items():
        im = im.resize((max(1, round(im.width * fs)), max(1, round(im.height * fs))), Image.LANCZOS)
        im.save(OUT / f"{nm}.png")
        meta[nm] = {"size": list(im.size), "at": [at[0] * fs, at[1] * fs]}
    meta["_joints"] = {k: [v[0] * fs, v[1] * fs] for k, v in J.items()}
    meta["_ground"] = SOLE * fs
    meta["_fs"] = fs
    (OUT / "pieces.json").write_text(json.dumps(meta, indent=1, default=float))

    # ---- preview: the layout at rest next to the figure
    order = ["pack", "arm_far", "hand_open_far", "leg_far", "shoe_far", "leg", "shoe", "neck", "torso", "head",
             "beard", "eyes_open", "brows_neutral", "mouth_flat", "arm", "spear", "hand_grip"]
    W, H = 1728, 2368
    can = Image.new("RGBA", (W * 2, H), (60, 200, 60, 255))
    can.paste(Image.open(FIGURE).convert("RGBA"), (W, 0))
    for nm in order:
        im, at = fig[nm]
        dx = -20 if nm.endswith("_far") else 0
        can.alpha_composite(im, (int(at[0]) + dx, int(at[1])))
    can.convert("RGB").resize((W, H // 2)).save(BUILD / "layout.png")
    print(len(meta) - 3, "pieces in", OUT, "fs", round(fs, 4))


if __name__ == "__main__":
    main()
