"""Gather the goblin's PROFILE cutout pieces into goblin-side/pieces/ with their joints, for build_side_rig.py.

    .venv/bin/python rules/art/characters/cutout/goblin-side/prep_side.py

Cuts the kept sheets (parts/) into build/goblin-side/cut-* with tools/cutout_extract.py (green skin on a green
screen: the keyer only despills the edges, the skin keeps its colour), then names, scales and tidies the pieces.
Every piece ends at "rig pixels": 1 px = 0.0015 Blender units, the front puppet's scale. Joints are in piece pixels,
origin top-left, y down. He faces image right (+x); "near" = his right side.

Kept: head, ear, torso, arm from parts-body-1; leg (with the bare foot) from parts-legs-2. The Qwen budget ran out
before the profile face/hands/mouths sheets, so:
  - eyes and brows are the FRONT puppet's right-eye pieces (goblin/pieces/), squeezed sideways into profile;
  - hands are the front puppet's right hands, turned fingers-down;
  - the six mouths are cut from the profile head's own lower face (lips + chin) and redrawn in code: the jaw drops
    by rotation for shriek / oh, teeth strips for grin / gritted, a straight lip line for flat.
Weapons: sword and bearded axe are the shot-00 profile drawings (Campagnes/.../cutout/assets/); round and kite
shields are the same drawings turned to a 3/4 view in code (squeezed to a narrow oval, a wooden rim edge behind).
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[4]
PARTS, BUILD, OUT = HERE / "parts", ROOT / "build" / "goblin-side", HERE / "pieces"
FRONT = HERE.parent / "goblin" / "pieces"
ASSETS = ROOT / "Campagnes" / "C1" / "Storyboard" / "round1" / "cutout" / "assets"
SHEETS = {"body": "parts-body-1", "legs": "parts-legs-2"}

BODY = 1.04                  # body sheet px -> rig px (head top 2.95 u when the belt is at 1.30 u)
ARM_SX, ARM_SY = 0.80, 0.56  # the sheet's arm is drawn very long: shoulder->wrist 0.66 u
LEG = 0.61                   # legs sheet px -> rig px: hip->sole 800 px = 1.2 u
EAR = 0.92
HAND = 1.05                  # front hand pieces -> rig px
EYE_SX, EYE_SY = 0.95, 1.55  # front eye pieces squeezed into profile (the front rig shows eyes 1.75x)
BROW_SX, BROW_SY = 1.05, 1.35
FAR_SHADE = (0.70, 0.70, 0.78)
SWORD_LEN, AXE_LEN, SHIELD_H = 600, 560, 430

# head piece, sheet px of cut-body/head.png
HEAD_FACE = {"eye": (418, 250), "brow": (430, 212), "ear": (222, 282)}
NECK = (232, 488)            # the middle of the neck stump at the bottom of the head piece
LIP = ((380, 409), (443, 404))  # the mouth line, back corner -> front (upper lip tip)
HINGE = (345, 398)           # jaw hinge for the open mouths
MOUTH_BOX = (300, 365, 470, 520)  # x0, y0, x1, y1 of the mouth patches (head px)
# torso piece (cut-body/torso.png)
T_SHOULDER, T_NECK, T_BELT_Y, T_HIP = (178, 175), (250, 45), 620, (235, 705)
# arm (cut-body/arm.png), leg (cut-legs/leg.png), ear (cut-body/ear.png)
A_SHOULDER, A_ELBOW, A_WRIST = (75, 55), (80, 395), (62, 785)
L_HIP, L_KNEE, L_ANKLE, L_SOLE_Y, L_TOE = (170, 95), (170, 640), (140, 1225), 1405, (590, 1350)
E_BASE = (395, 340)

EYES = ["open", "smug", "closed", "scared", "angry"]
BROWS = ["neutral", "vain", "scared", "frown"]
HANDS = ["open", "fist", "grip", "flat", "backfist"]
INK = (28, 32, 22, 255)
TEETH = (232, 222, 170, 255)
MOUTH_IN = (52, 20, 18, 255)
TONGUE = (150, 60, 60, 255)


# each sheet's pieces in cutout_extract's reading order: cut() names the files after these
NAMES = {
    "body": ["head", "ear", "neck", "torso", "flap", "cap", "arm", "arm_2", "leg_2", "leg_3", "leg_4"],
    "legs": ["leg", "leg_2"],
}


def cut():
    """Cut each sheet once into build/goblin-side/cut-KEY/, its pieces named after NAMES (retouched files are kept)."""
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


def shade(im, k):
    a = np.asarray(im).astype(float)
    a[..., :3] *= np.array(k)
    return Image.fromarray(a.clip(0, 255).astype(np.uint8), "RGBA")


def sc(p, sx, sy=None):
    sy = sx if sy is None else sy
    return (p[0] * sx, p[1] * sy)


def crisp(im, it=1):
    a = np.array(im)
    solid = ndimage.binary_erosion(a[..., 3] > 128, iterations=it)
    a[..., 3] = np.where(solid, a[..., 3], 0)
    return Image.fromarray(a, "RGBA")


def marker(d, pts, width=4, fill=INK):
    """A rough marker line: the polyline drawn three times with a small jitter."""
    rng = np.random.default_rng(len(pts) * 7 + int(pts[0][0]))
    for k in range(3):
        jit = [(x + rng.normal(0, 0.5), y + rng.normal(0, 0.5)) for x, y in pts]
        d.line(jit, fill=fill, width=width - (k == 2), joint="curve")


# ---------------------------------------------------------------- mouths (head px, before scaling)
def lip_y(x):
    (x0, y0), (x1, y1) = LIP
    return y0 + (y1 - y0) * (x - x0) / (x1 - x0)


def mouth_masks(head):
    """Patch mask (the lower face under the nose) and its lower part (below the lip line: lower lip + chin)."""
    a = np.asarray(head)
    h, w = a.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w]
    x0, y0, x1, y1 = MOUTH_BOX
    solid = a[..., 3] > 128
    nose = (xx > 446) & (yy < 405)
    patch = solid & (xx >= x0) & (yy >= y0) & (yy < y1) & ~nose
    lower = patch & (yy > np.array([lip_y(x) for x in range(w)])[None, :] + 1) & (xx >= HINGE[0] + 15)
    return patch, lower


def rotate_about(im, deg, c):
    """Rotate IM clockwise on screen by DEG about point C (image px)."""
    return im.rotate(-deg, resample=Image.BICUBIC, center=c)


def mouths(head):
    a = np.array(head)
    patch, lower = mouth_masks(head)
    base = a.copy()
    base[..., 3] = np.where(patch, a[..., 3], 0)
    skin = np.median(a[patch & (a[..., 3] > 250)][:, :3], axis=0)
    out = {}

    def crop(img):
        x0, y0, x1, y1 = MOUTH_BOX
        return img.crop((x0, y0 - 5, x1, y1 + 60))

    out["pout"] = crop(Image.fromarray(base, "RGBA"))  # the head's own sly sneer

    def open_jaw(deg, teeth=True):
        up = base.copy()
        up[..., 3] = np.where(lower, 0, up[..., 3])
        low = np.zeros_like(base)
        low[lower] = base[lower]
        low_r = np.asarray(rotate_about(Image.fromarray(low, "RGBA"), deg, HINGE))
        img = Image.fromarray(up, "RGBA")
        # the hollow: from the back corner of the lips to the upper lip tip and the dropped lower lip tip
        (bx, by), (fx, fy) = LIP
        th = np.radians(deg)
        dx, dy = fx - HINGE[0], fy + 3 - HINGE[1]
        lx = HINGE[0] + dx * np.cos(th) - dy * np.sin(th)
        ly = HINGE[1] + dx * np.sin(th) + dy * np.cos(th)
        d = ImageDraw.Draw(img)
        poly = [(bx, by), (fx, fy - 1), (fx + 2, fy + 3), (lx + 1, ly), (bx + 6, by + 4)]
        d.polygon(poly, fill=MOUTH_IN)
        if teeth and deg > 10:
            d.ellipse((bx + 25, ly - 14, lx - 6, ly + 2), fill=TONGUE)
            for k in range(4):  # pointed upper teeth
                tx = bx + 22 + k * (fx - bx - 26) / 4
                ty = lip_y(tx)
                d.polygon([(tx, ty), (tx + 9, ty), (tx + 4, ty + 9)], fill=TEETH, outline=INK)
        img.alpha_composite(Image.fromarray(low_r, "RGBA"))
        if teeth and deg > 10:
            d = ImageDraw.Draw(img)
            for k in range(3):  # lower fangs, along the dropped lip
                t = 0.35 + 0.2 * k
                tx, ty = bx + (lx - bx) * t, by + (ly - by) * t
                d.polygon([(tx, ty + 1), (tx + 8, ty + 1), (tx + 4, ty - 8)], fill=TEETH, outline=INK)
        marker(ImageDraw.Draw(img), [(bx - 4, by - 2), (bx, by), (bx + 5, by + 4)], 3)
        return img

    out["scream"] = crop(open_jaw(17))
    out["oh"] = crop(open_jaw(6, teeth=False))

    def teeth_strip(t, grin):
        img = Image.fromarray(base.copy(), "RGBA")
        d = ImageDraw.Draw(img)
        (bx, by), (fx, fy) = LIP
        bx -= 8 if grin else 2
        top = [(bx, by - t / 2 - (6 if grin else 0)), (fx, fy - t / 2)]
        bot = [(fx, fy + t / 2), (bx, by + t / 2 - (6 if grin else 0))]
        d.polygon(top + bot, fill=TEETH, outline=INK)
        n = 6 if grin else 7
        for k in range(1, n):
            x = bx + k * (fx - bx) / n
            y = lip_y(min(max(x, LIP[0][0]), LIP[1][0])) - (6 if grin else 0) * (1 - k / n)
            if grin:  # small pointed teeth: zigzag
                d.line([(x - 4, y - t / 2), (x, y), (x + 4, y - t / 2)], fill=INK, width=1)
            else:
                d.line([(x, y - t / 2), (x, y + t / 2)], fill=INK, width=2)
        marker(d, top, 3)
        marker(d, bot, 3)
        if grin:  # the corner pulled up and back
            marker(d, [(bx + 2, by - 6), (bx - 10, by - 14), (bx - 16, by - 16)], 3)
        return img

    out["smirk"] = crop(teeth_strip(10, True))
    out["gritted"] = crop(teeth_strip(13, False))

    img = Image.fromarray(base.copy(), "RGBA")
    d = ImageDraw.Draw(img)
    (bx, by), (fx, fy) = LIP
    d.rectangle((bx - 30, by - 10, fx - 4, by + 9), fill=tuple(int(c) for c in skin) + (255,))
    img = Image.fromarray(np.dstack([np.asarray(img)[..., :3], base[..., 3]]), "RGBA")
    img2 = img.filter(ImageFilter.GaussianBlur(1.2))
    img = Image.fromarray(np.where(np.asarray(img)[..., 3:4] > 0, np.asarray(img2), 0).astype(np.uint8), "RGBA")
    a2 = np.array(img)
    a2[..., 3] = base[..., 3]
    img = Image.fromarray(a2, "RGBA")
    marker(ImageDraw.Draw(img), [(bx - 6, by + 1), (fx - 2, fy + 2)], 4)
    out["flat"] = crop(img)
    return out, lower


# ---------------------------------------------------------------- shields in 3/4 view
def shield_34(src, height, squeeze=0.40, rim=22):
    im = Image.open(src).convert("RGBA")
    im = im.resize((max(1, round(height * im.width / im.height * squeeze)), height), Image.LANCZOS)
    w, h = im.size
    canvas = Image.new("RGBA", (w + rim + 8, h + 8), (0, 0, 0, 0))
    al = np.asarray(im)[..., 3] > 128
    # the rim: the face's silhouette shifted left, drawn as dark wood with an outline
    edge = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    m = Image.fromarray((al * 255).astype(np.uint8))
    wood = Image.new("RGBA", im.size, (96, 64, 38, 255))
    for k in range(rim, -1, -2):
        edge.paste(wood, (4 + k * 0 + (rim - k), 4), m)
    ea = np.asarray(edge)[..., 3] > 0
    ring = ea & ~ndimage.binary_erosion(ea, iterations=3)
    e = np.array(edge)
    e[ring] = INK
    yy = np.arange(e.shape[0])[:, None]
    e[..., :3] = (e[..., :3] * (0.85 + 0.15 * np.sin(yy / 9.0))[..., None]).clip(0, 255)  # plank grain on the edge
    canvas.alpha_composite(Image.fromarray(e.astype(np.uint8), "RGBA"))
    canvas.alpha_composite(im, (4 + rim, 4))
    return canvas


def main():
    cut()
    OUT.mkdir(parents=True, exist_ok=True)
    for p in OUT.glob("*.png"):
        p.unlink()
    meta = {}

    def save(name, im, **extra):
        im.save(OUT / f"{name}.png")
        meta[name] = {"size": list(im.size), **{k: [float(v[0]), float(v[1])] for k, v in extra.items()}}

    # ---- head (mouth patches cut from it first, at sheet scale)
    head0 = load("body", "head")
    mouth_imgs, lower = mouths(head0)
    a = np.array(head0)
    a[..., 3] = np.where(lower, 0, a[..., 3])  # the jaw lives on the mouth patches
    head = scaled(Image.fromarray(a, "RGBA"), BODY)
    al = np.asarray(head)[..., 3]
    top = np.nonzero(al.max(axis=1) > 128)[0][0]
    cols = np.nonzero(al[top] > 128)[0]
    save("head", head, neck=sc(NECK, BODY), top=(float(cols.mean()), float(top)),
         **{f"face_{k}": sc(v, BODY) for k, v in HEAD_FACE.items()},
         face_mouth=sc((MOUTH_BOX[0], MOUTH_BOX[1] - 5), BODY))
    for st, im in mouth_imgs.items():
        save(f"mouth_{st}", scaled(im, BODY), anchor=(0.0, 0.0))  # top-left = face_mouth

    # ---- ear (near: on the side of the head; far: a darker copy behind it)
    ear = scaled(load("body", "ear"), EAR)
    save("ear", ear, base=sc(E_BASE, EAR), tip=sc((12, 8), EAR))
    save("ear_far", shade(ear, FAR_SHADE), base=sc(E_BASE, EAR), tip=sc((12, 8), EAR))

    # ---- torso: open vest over the pot belly, rope belt, the top of the trousers
    torso = scaled(load("body", "torso"), BODY)
    save("torso", torso, shoulder=sc(T_SHOULDER, BODY), neck_base=sc(T_NECK, BODY),
         waist=(T_HIP[0] * BODY, T_BELT_Y * BODY), hip=sc(T_HIP, BODY))

    # ---- arm: one whole sinewy arm, shoulder cap to wrist
    arm = scaled(load("body", "arm"), ARM_SX * BODY, ARM_SY * BODY)
    j = {k: sc(v, ARM_SX * BODY, ARM_SY * BODY) for k, v in
         (("shoulder", A_SHOULDER), ("elbow", A_ELBOW), ("wrist", A_WRIST))}
    save("arm", arm, **j)
    save("arm_far", shade(arm, FAR_SHADE), **j)

    # ---- leg: hip to sole, bare foot in profile, toes right
    leg = scaled(load("legs", "leg"), LEG)
    j = {k: sc(v, LEG) for k, v in (("hip", L_HIP), ("knee", L_KNEE), ("ankle", L_ANKLE), ("toe", L_TOE))}
    j["sole"] = (L_ANKLE[0] * LEG, L_SOLE_Y * LEG)
    save("leg", leg, **j)
    save("leg_far", shade(leg, FAR_SHADE), **j)

    # ---- hands: the front puppet's right hands, turned fingers-down (wrist at the top)
    for st in HANDS:
        im = Image.open(FRONT / f"hand_{st}_r.png").convert("RGBA").rotate(180)
        im = crisp(scaled(im, HAND))
        al = np.asarray(im)[..., 3]
        rows = np.nonzero(al.max(axis=1) > 128)[0]
        t, b = rows[0], rows[-1]
        ys, xs = np.nonzero(al[t:t + 25] > 128)
        wrist = (float(xs.mean()), float(t + 10))
        ys, xs = np.nonzero(al[int(t + 0.35 * (b - t)):int(t + 0.65 * (b - t))] > 128)
        palm = (float(xs.mean()), float(t + 0.35 * (b - t) + ys.mean()))  # where a haft passes through the fist
        save(f"hand_{st}", im, wrist=wrist, palm=palm)
        save(f"hand_{st}_far", shade(im, FAR_SHADE), wrist=wrist, palm=palm)

    # ---- eyes and brows: the front puppet's right ones, squeezed into profile
    for st in EYES:
        save(f"eyes_{st}", crisp(scaled(Image.open(FRONT / f"eyes_{st}_r.png").convert("RGBA"), EYE_SX, EYE_SY)))
    for st in BROWS:
        im = Image.open(FRONT / f"brows_{st}_r.png").convert("RGBA").transpose(Image.FLIP_LEFT_RIGHT)
        save(f"brows_{st}", crisp(scaled(im, BROW_SX, BROW_SY)))

    # ---- weapons (profile) and shields (3/4), grips in piece px
    sw = Image.open(ASSETS / "sword.png").convert("RGBA")
    k = SWORD_LEN / sw.width
    save("weapon_sword", scaled(sw, k), grip=(150 * k, 103 * k))
    ax = Image.open(ASSETS / "axe.png").convert("RGBA").rotate(-90, expand=True)  # haft forward, blade down
    k = AXE_LEN / ax.width
    # the upright axe's grip was (75, 720) in a 474x851 image; rotated -90: (851-1-720, 75)
    save("weapon_axe", scaled(ax, k), grip=((851 - 1 - 720) * k, 75 * k))
    for nm, src, sq in (("shield_red", "shield_red.png", 0.40), ("shield_blue", "shield_blue.png", 0.40),
                        ("shield_kite", "shield_kite.png", 0.55)):
        im = shield_34(ASSETS / src, SHIELD_H, sq)
        al = np.asarray(im)[..., 3]
        ys, xs = np.nonzero(al > 128)
        gx, gy = float(xs.mean()) + 6, float(ys.mean())  # held at the boss, from behind
        h = im.height
        # stored lying down (rim edge on top): the far hand bone points down at rest, and the shield stands upright
        # when the forearm comes up level (+90); see build_side_rig.py
        save(nm, im.rotate(-90, expand=True), grip=(h - 1 - gy, gx))

    (OUT / "pieces.json").write_text(json.dumps(meta, indent=1))
    print(len(meta), "pieces in", OUT)


if __name__ == "__main__":
    main()
