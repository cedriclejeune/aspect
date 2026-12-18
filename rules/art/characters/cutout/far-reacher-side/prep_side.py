"""Gather Far Reacher's PROFILE cutout pieces into far-reacher-side/pieces/ with their joints, for build_side_rig.py.

    .venv/bin/python rules/art/characters/cutout/far-reacher-side/prep_side.py

Cuts the kept sheets (parts/) into build/far-reacher-side/cut-* with tools/cutout_extract.py, then names, scales and
tidies the pieces. Every piece ends at "rig pixels": 1 px = 0.0015 Blender units, the front puppet's scale.
Joints are in piece pixels, origin top-left, y down. He faces image right (+x); "near" = his right side.

Kept: head (with its hair), torso, leg, boot from parts-body-2; hood, cloak, skulls from parts-gear-1; flap from
parts-gear-2; eyes, brows, hands from parts-face-hands-1; mouths (moustache drawn in) from parts-mouths-2.
The arm is the FRONT puppet's arm (../far-reacher/pieces/arm.png): the arms sheet could not be drawn (Model Studio
budget ran out); a straight hanging arm reads the same from the side. The sword is the front puppet's sword.png.
The torso sheet drew the near upper arm onto the torso: the prep paints it out (skin over its inner lines, the belt
carried on to the back). Far limbs are darkened copies (*_far.png).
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
FRONT = HERE.parent / "far-reacher" / "pieces"
PARTS, BUILD, OUT = HERE / "parts", ROOT / "build" / "far-reacher-side", HERE / "pieces"
SHEETS = {"body": "parts-body-2", "gear": "parts-gear-1", "gear2": "parts-gear-2", "face": "parts-face-hands-1",
          "mouths": "parts-mouths-2"}

# targets (front puppet at rest: eye 2.68 u, shoulder 2.156, wrist 1.533, hip 1.57, ankle 0.30, hood top 3.36)
HEAD_S = 1.06          # head sheet px -> rig px (eye to chin = 210 rig px, as the front head)
HEAD_FACE = {"eye": (398, 186), "brow": (396, 158)}   # head sheet px: eye centre, brow centre
HEAD_NOSE = (446, 258)  # head sheet px: just under the nose, where the mouth patch's top-right goes
HEAD_CHIN = 378
MOUTH_CLEAR = None  # (y0, y1, x): clear those rows of the head right of x; None keeps the jaw (the mouth patches overlap it)
EYE_SCALE = 0.13       # face sheet px -> rig px
TORSO_S = 1.03
LEG_SX, LEG_LEN = 1.12, 930   # leg: width factor; hip joint to ankle joint in rig px
BOOT_LEN = 300
HAND_FIST_H = 200      # the front puppet's fist height
HOOD_W = 760          # the pelt covers the whole back of the head and the nape
NECK_EXT = 70         # head rig px added under the neck stump
HAIR_CUT = None       # head rig px: cut the hair left of this column; None keeps the whole mane (the hood overlaps it)
CLOAK_H = 1230
MANTLE_X, MANTLE_Y = 300, 300  # cloak px: the mantle keeps the cloak left of x, above y
HIPS_W = 1.10        # the belt and hips drawn this much wider than the sheet's (a sideways stretch below the waist)
CUFF_LEN = 90   # rig px above the wrist where the cuff piece (sleeve end over the hand) starts
CUFF_FADE = 20  # rig px over which its top edge fades in
FAR_SHADE = (1.0, 1.0, 1.0)  # far limbs: not darkened (was (0.70, 0.70, 0.78): darker, a little cool)

# what each sheet holds, in the order cutout_extract.py numbers the pieces: cut() names the files after these
NAMES = {
    "body": ["head", "neck", "torso", "leg", "leg_2", "leg_wrap", "leg_wrap_2", "boot", "boot_2", "boot_3"],
    "face": ["line_1", "eyes_open", "eyes_smug", "eyes_closed", "eyes_scared", "eyes_angry", "brows_vain",
             "brows_scared", "brows_frown", "brows_neutral", "line_2", "hand_open", "hand_fist", "hand_grip",
             "hand_flat"],
    "gear": ["hood", "cloak", "flap", "skulls"],
    "gear2": ["hood", "cloak", "flap", "skulls"],
    "mouths": ["mouth_pout", "mouth_smirk", "mouth_scream", "mouth_gritted", "mouth_oh", "mouth_flat"],
}
EYES = ["open", "smug", "closed", "scared", "angry"]
BROWS = ["neutral", "vain", "scared", "frown"]
HANDS = ["open", "fist", "grip", "flat"]
INSIDE_FIST = "hand-fist-inside-2.png"  # parts/: the inside of the fist (NEW_CHARACTER.md 2.4b), try 2 of 2
OPEN_MOUTHS = ("scream", "oh")  # their jaw drops: they keep their own drawn jaw
CHIN_FADE = 10  # px over which a mouth fades into the head under its lower lip
MOUTHS = ["pout", "smirk", "scream", "gritted", "oh", "flat"]


def cut():
    """Cut each sheet once into build/far-reacher-side/cut-KEY/NAME.png (the cut pieces may be retouched in GIMP:
    a folder that already has its pieces is never cut again)."""
    sys.path.insert(0, str(ROOT / "tools"))
    from cutout_extract import name_pieces
    for k, sheet in SHEETS.items():
        d = BUILD / f"cut-{k}"
        if not (d / f"{NAMES[k][0]}.png").exists() and not (d / "01.png").exists():
            subprocess.run([sys.executable, str(ROOT / "tools" / "cutout_extract.py"), str(PARTS / f"{sheet}.png"),
                            str(d)], check=True, stdout=subprocess.DEVNULL)
        name_pieces(d, NAMES[k])  # cutout_extract numbers them: 01.png ... (and a GIMP 01.xcf)


TORSO_EDIT = PARTS / "torso-edit-b-1.png"  # Qwen redraw of the sheet torso (cut-body/torso.png) with the arm gone (edit-torso-2.txt)


def load_torso():
    """The Qwen torso, keyed and mapped back onto the sheet torso's pixel grid (ref: cut-body/torso.png padded to 730x1000 at
    (128, 175), upscaled x2, drawn at 1728x2368), so the torso anchors below still hold."""
    sys.path.insert(0, str(ROOT / "tools"))
    from cutout_extract import key
    rgb, al = key(np.asarray(Image.open(TORSO_EDIT).convert("RGB")))
    lab, n = ndimage.label(al > 0.5)
    big = np.argmax(ndimage.sum(al > 0.5, lab, range(1, n + 1))) + 1
    al = np.where(ndimage.binary_dilation(lab == big, iterations=3), al, 0)
    im = Image.fromarray(np.dstack([rgb, (al * 255).astype(np.uint8)]), "RGBA")
    k = 2 * 1728 / 1460
    x0, y0 = round(128 * k), round(175 * k)
    im = im.crop((x0, y0, x0 + round(473 * k), y0 + round(700 * k))).resize((473, 700), Image.LANCZOS)
    return despill(im)


def despill(im):
    a = np.asarray(im).astype(int)
    m = np.maximum(a[..., 0], a[..., 2])
    a[..., 1] = np.minimum(a[..., 1], m + 6)
    return Image.fromarray(a.clip(0, 255).astype(np.uint8), "RGBA")


def load(k, name):
    return despill(Image.open(BUILD / f"cut-{k}" / f"{name}.png").convert("RGBA"))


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


def widen_hips(im, cx, y0, y1, k):
    """Stretch the rows below the waist sideways about column CX: nothing at Y0, the full K from Y1 down (the belt)."""
    a = np.asarray(im).astype(float)
    out = np.zeros_like(a)
    xs = np.arange(a.shape[1], dtype=float)
    for y in range(a.shape[0]):
        f = 1 + (k - 1) * float(np.clip((y - y0) / (y1 - y0), 0, 1))
        src = cx + (xs - cx) / f
        for c in range(4):
            out[y, :, c] = np.interp(src, xs, a[y, :, c], left=0, right=0)
    return Image.fromarray(out.clip(0, 255).astype(np.uint8), "RGBA")


def crisp(im, it=2):
    a = np.array(im)
    solid = ndimage.binary_erosion(a[..., 3] > 128, iterations=it)
    a[..., 3] = np.where(solid, a[..., 3], 0)
    return Image.fromarray(a, "RGBA")


def match_skin(im, ref_rgb):
    a = np.asarray(im).astype(float)
    rgb, al = a[..., :3], a[..., 3]
    skin = (al > 200) & (rgb[..., 0] > 170) & (rgb[..., 0] > rgb[..., 2] + 40)
    if skin.sum() > 50:
        rgb *= np.array(ref_rgb) / np.median(rgb[skin], axis=0)
    return Image.fromarray(np.dstack([rgb.clip(0, 255), al]).astype(np.uint8), "RGBA")


def fill_mouth(im):
    a = np.asarray(im).astype(int)
    al = a[..., 3]
    inside = ndimage.binary_fill_holes(al > 128)
    hole = inside & (al < 250)
    a[hole] = (45, 18, 20, 255)
    return Image.fromarray(a.astype(np.uint8), "RGBA")


def fix_torso(t):
    """Paint out the near upper arm the sheet drew on the torso: skin over its inner lines, the belt carried back."""
    a = np.asarray(t).astype(float)
    h, w = a.shape[:2]
    al = a[..., 3] > 128
    yy, xx = np.mgrid[0:h, 0:w]
    divider = 265 - (yy - 140) * (60 / 380)  # the arm's front line, (265,140) -> (205,520), sheet px
    inner = ndimage.binary_erosion(al, iterations=10)
    region = inner & (yy > 150) & (yy < 534) & (xx < divider + 8) & (xx > 52)
    skin = a[(yy > 330) & (yy < 420) & (xx > 90) & (xx < 180) & al][:, :3]
    med = np.median(skin, axis=0)
    rng = np.random.default_rng(3)
    noise = ndimage.gaussian_filter(rng.normal(0, 1, (h, w)), (0.6, 2.2)) * 18
    fill = med[None, None, :] + noise[..., None]
    edge = ndimage.distance_transform_edt(al)
    fill *= np.clip(0.86 + edge / 300, 0.86, 1.0)[..., None]  # a little darker toward the back edge
    soft = ndimage.gaussian_filter(region.astype(float), 2.5)
    a[..., :3] = a[..., :3] * (1 - soft[..., None]) + fill * soft[..., None]
    # the belt runs on to the back: tile columns 165..215 of rows 515..640 leftward to the back edge
    by0, by1 = 514, 641
    src = a[by0:by1, 165:215].copy()
    x_back = int(np.nonzero(al[505])[0][0])
    for x in range(x_back, 165):
        a[by0:by1, x] = src[:, (x - x_back) % 50]
    a[by0:by1, x_back:x_back + 5, :3] = (40, 28, 22)  # the belt's end outline
    a[by1 - 4:by1, x_back:165, :3] = (40, 28, 22)
    # close the gap between the arm's bottom and the belt top
    gap = (yy > 500) & (yy < 520) & (xx >= x_back) & (xx < 170)
    a[gap & ~al, :3] = med
    a[gap, 3] = 255
    a[gap & (xx < x_back + 5), :3] = (40, 28, 22)
    return Image.fromarray(a.clip(0, 255).astype(np.uint8), "RGBA")


def main():
    cut()
    OUT.mkdir(parents=True, exist_ok=True)
    meta = {}

    def save(name, im, **extra):
        im.save(OUT / f"{name}.png")
        meta[name] = {"size": list(im.size), **{k: [float(v[0]), float(v[1])] for k, v in extra.items()}}

    # ---- head: profile, hair on, blank face; lower face cleared for the mouth patches
    head = load("body", "head")
    a = np.array(head)
    if MOUTH_CLEAR:
        y0, y1, x0 = MOUTH_CLEAR
        a[y0:y1, x0:, 3] = 0
    head = scaled(crisp(Image.fromarray(a, "RGBA")), HEAD_S)
    al, top, bot = rows(head)
    # the neck stump runs NECK_EXT px further down (its last solid row repeated), so its fade lies over the chest
    a = np.array(head)
    a = np.concatenate([a, np.zeros((NECK_EXT, a.shape[1], 4), np.uint8)])
    # rgb: the 45 drawn rows above mirror-tiled (crayon grain, no vertical streaks); alpha: row bot-45's width,
    # trimmed 4 px each side so the pale anti-aliased rim does not run down as a white streak
    band = a[bot - 90:bot - 45].copy()
    shape = a[bot - 45, :, 3].copy()
    shape = np.where(ndimage.binary_erosion(shape > 128, iterations=4), shape, 0)
    for i in range(NECK_EXT + 45):
        r = i % 90
        a[bot - 45 + i, :, :3] = band[r if r < 45 else 89 - r, :, :3]
        # the front edge tapers back so the faded end stays over the chest, not over the white outline
        trim = shape.copy()
        front = np.nonzero(shape)[0][-1] - int(0.35 * i)
        trim[front:] = 0
        a[bot - 45 + i, :, 3] = trim
    head_bot = bot
    bot = bot + NECK_EXT
    ramp = np.clip((bot - np.arange(a.shape[0])) / 60, 0, 1)[:, None]  # the cut end fades out: no line on the torso
    low = np.arange(a.shape[0])[:, None] > (HEAD_CHIN + 30) * HEAD_S
    a[..., 3] = np.where(low, a[..., 3] * ramp, a[..., 3]).astype(np.uint8)
    # the wolf hood hides the mane: cut the hair behind HAIR_CUT, with a curly (wavy) soft edge
    yy, xx = np.mgrid[:a.shape[0], :a.shape[1]]
    edge = (HAIR_CUT if HAIR_CUT is not None else -10**6) + 14 * np.sin(yy / 23.0) + 6 * np.sin(yy / 7.0)
    a[..., 3] = (a[..., 3] * np.clip((xx - edge) / 6 + 0.5, 0, 1)).astype(np.uint8)
    head = Image.fromarray(a, "RGBA")
    bot = head_bot  # joints from the drawn neck, not the extension
    neck_c = band_centre(al, bot - 40, bot)
    sk = np.asarray(head).astype(float)[int(200 * HEAD_S):int(240 * HEAD_S), int(330 * HEAD_S):int(420 * HEAD_S)]
    skin_rgb = np.median(sk[sk[..., 3] > 250][:, :3], axis=0)
    face = {k: (x * HEAD_S, y * HEAD_S) for k, (x, y) in HEAD_FACE.items()}
    save("head", head, neck=(neck_c[0], HEAD_CHIN * HEAD_S + 25), neck_base=(neck_c[0], bot - 10), top=(neck_c[0], top),
         chin=(HEAD_NOSE[0] * HEAD_S, HEAD_CHIN * HEAD_S), nose=(HEAD_NOSE[0] * HEAD_S, HEAD_NOSE[1] * HEAD_S),
         **{f"face_{k}": v for k, v in face.items()})

    # ---- hood (wolf head): anchor = the root of the upper jaw, which sits over the brow
    hood = load("gear", "hood")
    hs = HOOD_W / hood.width
    hood = scaled(crisp(hood), hs)
    save("hood", hood, anchor=(470 * hs, 380 * hs), top=(310 * hs, 10 * hs))

    # ---- torso: arm painted out, belt carried back
    torso = scaled(crisp(load_torso()), TORSO_S)  # was fix_torso(load("body", "torso")): a smeared paint-out
    s = TORSO_S
    hip_x, waist_y = 250 * s, 500 * s
    torso = widen_hips(torso, hip_x, waist_y, 550 * s, HIPS_W)

    def hx(x):  # a point below the waist moves out with the widened belt
        return hip_x + (x - hip_x) * HIPS_W
    save("torso", torso, neck_base=(185 * s, 40 * s), shoulder=(150 * s, 175 * s), hip=(hip_x, 560 * s),
         waist=(hip_x, waist_y), belt=(hx(300 * s), 610 * s), cloak=(95 * s, 95 * s), skulls=(hx(215 * s), 600 * s),
         flap=(hx(420 * s), 600 * s))

    # ---- arm: the front puppet's whole arm (already in rig px), elbow at its joint_y
    fm = json.loads((FRONT / "pieces.json").read_text())
    arm = Image.open(FRONT / "arm.png").convert("RGBA")
    arm = scaled(arm, 0.88, 1.0)  # a little narrower: the profile torso is only ~0.6 u deep
    al, top, bot = rows(arm)
    j_sh = (fm["arm"]["top"][0] * 0.88, fm["arm"]["top"][1])
    j_wr = (fm["arm"]["bottom"][0] * 0.88, fm["arm"]["bottom"][1])
    j_el = band_centre(al, fm["arm"]["joint_y"] - 15, fm["arm"]["joint_y"] + 15)
    for nm, im in (("arm", arm), ("arm_far", shade(arm, FAR_SHADE))):
        save(nm, im, shoulder=j_sh, elbow=j_el, wrist=j_wr)
    # cuff: the near arm's lower end again, drawn over the hand while the whole arm sits under the sword (same size
    # as arm.png, so the rig lays and bends it exactly like the arm; the top fades so its edge never shows)
    cuff = np.asarray(arm).copy()
    y0 = int(j_wr[1] - CUFF_LEN)
    fade = np.clip((np.arange(cuff.shape[0]) - y0) / CUFF_FADE, 0, 1)
    cuff[..., 3] = (cuff[..., 3] * fade[:, None]).astype(np.uint8)
    save("cuff", Image.fromarray(cuff), shoulder=j_sh, elbow=j_el, wrist=j_wr)

    # ---- leg: trouser + boot shaft, hip to ankle
    leg = load("body", "leg")
    al, top, bot = rows(leg)
    sy = LEG_LEN / (712 - 55)
    leg = scaled(crisp(leg), LEG_SX, sy)
    al, top, bot = rows(leg)
    j_hip = (band_centre(al, top + 40, top + 80)[0], 55 * sy)
    j_knee = (band_centre(al, 400 * sy - 20, 400 * sy + 20)[0], 400 * sy)
    j_ank = (band_centre(al, bot - 40, bot - 15)[0], 712 * sy)
    for nm, im in (("leg", leg), ("leg_far", shade(leg, FAR_SHADE))):
        save(nm, im, hip=j_hip, knee=j_knee, ankle=j_ank)

    # ---- boot foot in profile, toe right; sole = ground
    boot = load("body", "boot")
    boot = scaled(crisp(boot), BOOT_LEN / boot.width)
    al, top, bot = rows(boot)
    cols = np.nonzero(al.max(axis=0) > 128)[0]
    x_ank = cols[0] + 0.24 * (cols[-1] - cols[0])
    for nm, im in (("boot", boot), ("boot_far", shade(boot, FAR_SHADE))):
        save(nm, im, ankle=(x_ank, top + 0.18 * (bot - top)), toe=(cols[-1] - 20, bot - 25), sole=(x_ank, bot - 5),
             heel=(cols[0] + 12, bot - 5), toe_sole=(cols[-1] - 15, bot - 5))

    # ---- hands: wrist at the top, fingers down, thumb forward
    hk = HAND_FIST_H / load("face", "hand_fist").height
    fa = np.asarray(arm).astype(float)
    fa = fa[int(0.3 * fa.shape[0]):int(0.45 * fa.shape[0])]
    fa = fa[(fa[..., 3] > 250) & (fa[..., 0] > 170)][:, :3]
    arm_skin = np.median(fa, axis=0)
    for state in HANDS:
        im = crisp(match_skin(scaled(load("face", f"hand_{state}"), hk), arm_skin))
        al, top, bot = rows(im)
        wrist = band_centre(al, top, top + 25)
        centre = band_centre(al, top + 0.35 * (bot - top), top + 0.65 * (bot - top))
        for nm, imm in ((f"hand_{state}", im), (f"hand_{state}_far", shade(im, FAR_SHADE))):
            save(nm, imm, wrist=wrist, tip=band_centre(al, bot - 25, bot), grip=centre)
    # back of the fist (no fingers seen): the front puppet's hand_backfist_r turned wrist up (thumb then forward)
    im = Image.open(FRONT / "hand_backfist_r.png").convert("RGBA").rotate(180)
    im = crisp(match_skin(scaled(im, HAND_FIST_H / im.height), arm_skin))
    al, top, bot = rows(im)
    wrist = band_centre(al, top, top + 25)
    centre = band_centre(al, top + 0.35 * (bot - top), top + 0.65 * (bot - top))
    for nm, imm in (("hand_backfist", im), ("hand_backfist_far", shade(im, FAR_SHADE))):
        save(nm, imm, wrist=wrist, tip=band_centre(al, bot - 25, bot), grip=centre)
    # inside of the fist (palm side: curled fingers, the thumb across them), drawn wrist up, thumb forward
    sys.path.insert(0, str(ROOT / "tools"))
    from cutout_extract import key
    rgb, al = key(np.asarray(Image.open(PARTS / INSIDE_FIST).convert("RGB")))
    lab, n = ndimage.label(al > 0.5)
    big = np.argmax(ndimage.sum(al > 0.5, lab, range(1, n + 1))) + 1
    al = np.where(ndimage.binary_dilation(lab == big, iterations=3), al, 0)
    im = Image.fromarray(np.dstack([rgb, (al * 255).astype(np.uint8)]), "RGBA")
    x0, y0, x1, y1 = im.getbbox()
    im = despill(im.crop((x0 - 4, y0 - 4, x1 + 4, y1 + 4)))
    im = crisp(match_skin(scaled(im, HAND_FIST_H / im.height), arm_skin))
    al, top, bot = rows(im)
    wrist = band_centre(al, top, top + 25)
    centre = band_centre(al, top + 0.35 * (bot - top), top + 0.65 * (bot - top))
    for nm, imm in (("hand_inside", im), ("hand_inside_far", shade(im, FAR_SHADE))):
        save(nm, imm, wrist=wrist, tip=band_centre(al, bot - 25, bot), grip=centre)

    # ---- sword: the front puppet's, point down, pommel up; "grip" = middle of the leather grip
    sword = Image.open(FRONT / "sword.png").convert("RGBA")
    gx, gy = fm["sword"]["grip"]
    sword = sword.rotate(90, expand=True)  # point forward (+x), pommel back: the blade at right angles to the hand
    save("sword", sword, grip=(gy, fm["sword"]["size"][0] - 1 - gx))

    # ---- cloak: profile pelt down the back; "top" = where it hangs from the shoulder
    cloak = load("gear", "cloak")
    cs = CLOAK_H / cloak.height
    cloak = scaled(crisp(cloak), cs)
    al, top, bot = rows(cloak)
    save("cloak", cloak, top=band_centre(al, top + 30, top + 80), mid=band_centre(al, 0.5 * bot - 20, 0.5 * bot + 20))
    # mantle: the cloak's top, drawn IN FRONT of the near shoulder (the pelt drapes over it); same pixels, so the build
    # lays it exactly over the cloak; ragged fur fade to the right (chest side) and at the bottom
    m = np.array(cloak)
    yy, xx = np.mgrid[:m.shape[0], :m.shape[1]]
    ex = MANTLE_X + 12 * np.sin(yy / 9.0) + 7 * np.sin(yy / 3.7)
    ey = MANTLE_Y + 18 * np.sin(xx / 11.0) + 8 * np.sin(xx / 4.3)
    m[..., 3] = (m[..., 3] * np.clip((ex - xx) / 14, 0, 1) * np.clip((ey - yy) / 20, 0, 1)).astype(np.uint8)
    save("mantle", Image.fromarray(m, "RGBA"))

    # ---- skulls on the hip, flap (narrowed: seen edge-on) at the front of the belt
    sk = load("gear", "skulls")
    sk = scaled(crisp(sk), 210 / sk.width)
    al, top, bot = rows(sk)
    save("skulls", sk, hang=band_centre(al, top, top + 15))
    fl = load("gear2", "flap")
    fs = 340 / fl.height
    fl = scaled(crisp(fl), fs * 0.5, fs)
    al, top, bot = rows(fl)
    save("flap", fl, hang=band_centre(al, top, top + 15))

    # ---- face (eyes, brows at EYE_SCALE; mouths sized so moustache top -> chin = the head's nose -> chin)
    for kind, table in (("eyes", EYES), ("brows", BROWS)):
        for state in table:
            save(f"{kind}_{state}", scaled(load("face", f"{kind}_{state}"), EYE_SCALE))
    # one chin for every closed mouth: the head's. Each mouth drawing came with its own chin (round, pointed,
    # square...). A closed mouth ends under its lower lip, where its profile meets the head's, and fades into the
    # head's chin. Open mouths (OPEN_MOUTHS) keep their own dropped jaw whole.
    h_sol = np.asarray(head)[..., 3] > 128
    nose_px = (HEAD_NOSE[0] * HEAD_S, HEAD_NOSE[1] * HEAD_S)
    chin_y = HEAD_CHIN * HEAD_S

    def edge(sol, y):
        xs = np.nonzero(sol[y])[0] if 0 <= y < sol.shape[0] else []
        return int(xs.max()) if len(xs) else -1

    def head_chin(im, state, ax):
        if state in OPEN_MOUTHS:
            return im
        a = np.array(im)
        h = a.shape[0]
        sol = a[..., 3] > 128
        ox, oy = nose_px[0] - (ax - 6), nose_px[1] - 4  # the patch's top-left on the head
        cut = min(range(int(0.4 * h), min(h - 4, int(chin_y - oy))),
                  key=lambda y: edge(sol, y) + ox - edge(h_sol, int(oy + y)))
        fade = np.clip(1 - (np.arange(h) - cut) / CHIN_FADE, 0, 1)[:, None]
        a[..., 3] = (a[..., 3] * fade).astype(np.uint8)
        return Image.fromarray(a, "RGBA")

    ref = load("mouths", "mouth_pout")
    ra = np.asarray(ref).astype(int)
    moust = (ra[..., 3] > 200) & (ra[..., 0] > 130) & (ra[..., 1] < 100) & (ra[..., 2] < 70)
    m_top = int(np.nonzero(moust.sum(axis=1) > 8)[0][0])
    m_bot = rows(ref)[2]
    ms = (HEAD_CHIN - HEAD_NOSE[1]) * HEAD_S / (m_bot - m_top)
    for state in MOUTHS:
        im = load("mouths", f"mouth_{state}")
        a = np.asarray(im).astype(int)
        moust = (a[..., 3] > 200) & (a[..., 0] > 130) & (a[..., 1] < 100) & (a[..., 2] < 70)
        mt = int(np.nonzero(moust.sum(axis=1) > 8)[0][0])
        a = a[max(0, mt - 4):]  # drop the nose: the head draws its own
        im = scaled(Image.fromarray(a.astype(np.uint8), "RGBA"), ms)
        if state in ("scream", "oh"):
            im = fill_mouth(im)
        im = match_skin(im, skin_rgb)
        a = np.array(im)
        solid = ndimage.binary_erosion(ndimage.binary_fill_holes(a[..., 3] > 128), iterations=2)
        h, w = solid.shape
        ys, xs = np.nonzero(solid)
        right = xs.max()
        # fade the cheek side (left) and the top edge into the head's skin; the profile (right) stays hard
        left = np.where(solid.any(axis=1), solid.argmax(axis=1), 0)[:, None]
        fade = np.clip((np.arange(w)[None, :] - left) / 18, 0, 1)
        topfade = np.clip(np.arange(h)[:, None] / 6, 0, 1)
        prof = np.arange(w)[None, :] > right - 60
        alpha = np.where(prof, 1.0, fade) * topfade * solid
        a[..., 3] = (alpha * 255).astype(np.uint8)
        im = Image.fromarray(a, "RGBA")
        # anchor: the front-most moustache pixel in the top rows = under the nose
        top_rows = solid[: max(8, int(0.12 * h))]
        ax = float(np.nonzero(top_rows.max(axis=0))[0].max())
        im = head_chin(im, state, ax)
        save(f"mouth_{state}", im, anchor=(ax - 6, 4.0))

    (OUT / "pieces.json").write_text(json.dumps(meta, indent=1))
    print(len(meta), "pieces in", OUT, "mouth scale", round(ms, 3))


if __name__ == "__main__":
    main()
