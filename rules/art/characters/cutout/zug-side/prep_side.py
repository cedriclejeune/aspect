"""Gather Zug's PROFILE cutout pieces into zug-side/pieces/ with their joints, for build_side_rig.py.

    .venv/bin/python rules/art/characters/cutout/zug-side/prep_side.py

He faces image right (+x); "near" = his right side. Every piece ends at "rig pixels": 1 px = 0.0015 Blender units,
the front puppet's scale. Joints are in piece pixels, origin top-left, y down.

Sources (the Model Studio budget ran out after two calls, so only the figure and the body sheet are profile drawings):
- parts/parts-body-2.png (cut into build/zug-side/cut-body): head (blank face, ear, hair down the back), neck,
  sleeveless torso, whole leg hip -> sole with the boot in profile (piece 4, used for both legs);
- proposals/figure-2.png (the profile figure, cut whole into build/zug-side/cut-fig/figure.png): the open hand, the compass;
- ../zug/pieces (the front puppet, already in rig pixels): moustache (its left half, drooping back), arm, fist / grip / flat hands (turned fingers-down), eyes and
  brows (his right ones, cropped and squeezed into profile), mouths (the half toward the centre of the lips), a braid
  cut from the front head;
- ../props/pieces: quiver, bow (mirrored so the stave bows forward, the string toward him).
Far limbs are darkened copies (*_far.png).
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
CUT = HERE.parent
BUILD = ROOT / "build" / "zug-side"
OUT = HERE / "pieces"
FRONT = CUT / "zug" / "pieces"
PROPS = CUT / "props" / "pieces"

# targets in rig pixels, from the front puppet at rest: hair top 2369, eye 2155, chin 1904, torso top 1869,
# shoulder 1740, belt 1269, wrist 940, hip 1249, knee 790, ankle 320, sole 0
HEAD_TOP_TO_CHIN = 465
TORSO_TOP_TO_BELT = 600
LEG_LEN = 1290              # leg piece top to sole
LEG_SX = 1.25               # leg width scale (the length is stretched more: taller boots, as the front puppet's)
ARM_SX = 0.85               # the front arm, a little narrower seen from the side
FAR_SHADE = (0.70, 0.70, 0.78)

# body-sheet head (cut-body/head.png pixels)
HEAD_CHIN = (445, 445)
FACE = {"eye": (425, 222), "brow": (430, 193), "mouth": (463, 366), "moustache": (478, 318), "braid": (262, 330)}
# set by eye on the head piece: eye / brow centres, the front of the lips, under the nose, the braid's root
FIG_HAND = (330, 1290, 490, 1510)      # box around the near hand (wrist under the bracer at y ~1300)
FIG_COMPASS = (465, 1150, 600, 1330)   # box around the compass and its thong
FIG_SCALE = 1.06                       # figure px -> rig px (hair top to sole 2306 -> ~2440)

EYE_SQUEEZE, EYE_SCALE = 0.62, 1.35    # front eye -> profile eye: keep the iris and the inner corner, squeeze
MOUTH_SCALE = 1.1
MOUSTACHE_SCALE = 1.0


# each cut folder's pieces in cutout_extract's reading order: cut() names the files after these
NAMES = {"cut-body": ["head", "neck", "torso", "leg", "leg_2"], "cut-fig": ["figure"]}


def cut(sheet, name):
    """Cut SHEET once into build/zug-side/NAME/, its pieces named after NAMES (retouched files are kept)."""
    sys.path.insert(0, str(ROOT / "tools"))
    from cutout_extract import name_pieces
    d = BUILD / name
    if not (d / f"{NAMES[name][0]}.png").exists() and not (d / "01.png").exists():
        subprocess.run([sys.executable, str(ROOT / "tools" / "cutout_extract.py"), str(sheet), str(d)], check=True,
                       stdout=subprocess.DEVNULL)
    name_pieces(d, NAMES[name])
    return d


def load(p):
    return Image.open(p).convert("RGBA")


def scaled(im, sx, sy=None):
    sy = sx if sy is None else sy
    return im.resize((max(1, round(im.width * sx)), max(1, round(im.height * sy))), Image.LANCZOS)


def rows(im):
    a = np.asarray(im)[..., 3]
    r = np.nonzero(a.max(axis=1) > 128)[0]
    return a, r[0], r[-1]


def tight(im, pad=4):
    a = np.asarray(im)[..., 3]
    ys, xs = np.nonzero(a > 10)
    return im.crop((max(0, xs.min() - pad), max(0, ys.min() - pad), xs.max() + pad + 1, ys.max() + pad + 1))


def band_centre(a, y0, y1):
    ys, xs = np.nonzero(a[int(y0):int(y1)] > 128)
    return float(xs.mean()), float(y0 + ys.mean())


def shade(im, k):
    a = np.asarray(im).astype(float)
    a[..., :3] *= np.array(k)
    return Image.fromarray(a.clip(0, 255).astype(np.uint8), "RGBA")


def match_skin(im, ref_rgb):
    a = np.asarray(im).astype(float)
    rgb, al = a[..., :3], a[..., 3]
    skin = (al > 200) & (rgb[..., 0] > 170) & (rgb[..., 0] > rgb[..., 2] + 40)
    if skin.sum() > 50:
        rgb *= np.array(ref_rgb) / np.median(rgb[skin], axis=0)
    return Image.fromarray(np.dstack([rgb.clip(0, 255), al]).astype(np.uint8), "RGBA")


def largest(mask):
    lab, n = ndimage.label(mask)
    if n == 0:
        return mask
    sizes = ndimage.sum(mask, lab, range(1, n + 1))
    return lab == (1 + int(np.argmax(sizes)))


def main():
    body = cut(HERE / "parts" / "parts-body-2.png", "cut-body")
    fig_dir = cut(HERE / "proposals" / "figure-2.png", "cut-fig")
    fig = np.asarray(load(fig_dir / "figure.png")).astype(int)
    OUT.mkdir(parents=True, exist_ok=True)
    meta = {}

    def save(name, im, **extra):
        im.save(OUT / f"{name}.png")
        meta[name] = {"size": list(im.size), **{k: [float(v[0]), float(v[1])] for k, v in extra.items()}}

    # ---- head: blank profile face (the sheet drew a faint mouth line: the moustache and mouth pieces cover it)
    head = load(body / "head.png")
    _, top, _ = rows(head)
    hs = HEAD_TOP_TO_CHIN / (HEAD_CHIN[1] - top)
    head = scaled(head, hs)
    al, top, bot = rows(head)
    a = np.asarray(head).astype(float)
    sk = a[int(380 * hs):int(420 * hs), int(380 * hs):int(430 * hs)]  # the jaw, below the mouth
    skin_rgb = np.median(sk[sk[..., 3] > 250][:, :3], axis=0)
    # the mouth line on the sheet's head: paint it skin (a cut-out mouth piece sits there)
    a = np.array(head)
    y0, y1, x0, x1 = (int(v * hs) for v in (350, 382, 405, 458))
    reg = a[y0:y1, x0:x1]
    dark = (reg[..., 3] > 128) & (reg[..., :3].astype(int).sum(-1) < 400)
    reg[dark, :3] = skin_rgb.astype(np.uint8)
    head = Image.fromarray(a, "RGBA")
    neck_x = band_centre(al, int(470 * hs), int(500 * hs))[0]
    # face spots, from the figure's face mapped onto this head
    eye, brow, lips, mous, braid = ((x * hs, y * hs) for x, y in (FACE["eye"], FACE["brow"], FACE["mouth"],
                                                                  FACE["moustache"], FACE["braid"]))
    save("head", head, neck=(neck_x, HEAD_CHIN[1] * hs + 30), top=(neck_x, top), face_eye=eye, face_brow=brow,
         face_mouth=lips, face_moustache=mous, face_braid=braid)

    # ---- moustache: the left half of the front puppet's (it droops back and down past the mouth corner)
    m = load(FRONT / "moustache.png")
    m = tight(m.crop((0, 0, m.width // 2 + 6, m.height)))
    m = scaled(m, MOUSTACHE_SCALE)
    save("moustache", m, anchor=(m.width - 4, 6))

    # ---- neck
    neck = load(body / "neck.png")
    neck = scaled(neck, 0.9 * hs * 1.15, 300 / neck.height)
    al, t, b = rows(neck)
    save("neck", neck, top=band_centre(al, t, t + 20), bottom=band_centre(al, b - 20, b))

    # ---- torso: sleeveless tunic from the shoulders to the hem, belt buckled at the front
    torso = load(body / "torso.png")
    al, t, b = rows(torso)
    a = np.asarray(torso).astype(int)
    belt = [y for y in range(t, b) if (lambda row: len(row) and ((row[:, 0] < 170) & (row[:, 0] > row[:, 2] + 25)).mean()
                                       > 0.6)(a[y][a[y, :, 3] > 200])]
    belt_y = (belt[0] + belt[-1]) / 2
    ts = TORSO_TOP_TO_BELT / (belt_y - t)
    torso = scaled(torso, ts)
    al, t, b = rows(torso)
    belt_y = belt_y * ts
    xs = np.nonzero(al[int(t + 60)] > 128)[0]
    neck_base = (xs[0] + 0.62 * (xs[-1] - xs[0]), t + 40)
    y_sh = t + 0.13 * (belt_y - t)
    xs = np.nonzero(al[int(y_sh)] > 128)[0]
    shoulder = (xs[0] + 0.50 * (xs[-1] - xs[0]), y_sh)
    y_h = belt_y + 0.05 * (b - belt_y)
    xs = np.nonzero(al[int(y_h)] > 128)[0]
    hip = (xs[0] + 0.45 * (xs[-1] - xs[0]), y_h)
    xs = np.nonzero(al[int(belt_y)] > 128)[0]
    save("torso", torso, neck_base=neck_base, shoulder=shoulder, waist=(hip[0], belt_y), hip=hip,
         belt_front=(float(xs[-1]), belt_y), back=(float(xs[0]), t + 0.35 * (belt_y - t)))

    # ---- arm: the front puppet's whole arm (sleeve + bracer), shoulder cap to wrist; elbow where the bracer starts
    arm = load(FRONT / "arm.png")
    arm = scaled(arm, ARM_SX, 1.0)
    al, t, b = rows(arm)
    sh0, wr0 = band_centre(al, t + 0.04 * (b - t), t + 0.10 * (b - t)), band_centre(al, b - 30, b - 8)
    tilt = np.degrees(np.arctan2(wr0[0] - sh0[0], wr0[1] - sh0[1]))  # the front arm slants out: hang it straight
    arm = tight(arm.rotate(-tilt, expand=True, resample=Image.BICUBIC), 2)
    al, t, b = rows(arm)
    a = np.asarray(arm).astype(int)
    brown = [y for y in range(t, b) if (lambda row: len(row) and ((row[:, 0] > row[:, 2] + 20)).mean() > 0.6)(
        a[y][a[y, :, 3] > 200])]
    bracer = brown[0]
    j_sh = band_centre(al, t + 0.04 * (b - t), t + 0.10 * (b - t))
    j_wr = band_centre(al, b - 30, b - 8)
    j_el = band_centre(al, bracer - 70, bracer - 30)
    for nm, im in (("arm", arm), ("arm_far", shade(arm, FAR_SHADE))):
        save(nm, im, shoulder=j_sh, elbow=j_el, wrist=j_wr)

    # ---- leg: one whole leg, hip to sole; knee just above the boot cuff, ankle above the buckle strap
    leg = load(body / "leg.png")
    al, t, b = rows(leg)
    leg = scaled(leg, LEG_SX, LEG_LEN / (b - t))
    al, t, b = rows(leg)
    a = np.asarray(leg).astype(int)
    cuff = next(y for y in range(t, b) if (lambda row: len(row) and ((row[:, 0] > row[:, 2] + 25)).mean() > 0.6)(
        a[y][a[y, :, 3] > 200]))
    widths = np.array([(al[y] > 128).sum() for y in range(b + 1)])
    j_ank_y = next(y for y in range(int(t + 0.7 * (b - t)), b) if widths[y] > 1.35 * widths[int(t + 0.7 * (b - t))])
    j_ank_y -= 25
    cols = np.nonzero(al[int(b - 10)] > 128)[0]
    j_hip = band_centre(al, t + 0.03 * (b - t), t + 0.08 * (b - t))
    j_knee = (band_centre(al, cuff - 90, cuff - 30)[0], cuff - 60)
    j_ank = (band_centre(al, j_ank_y - 30, j_ank_y)[0], j_ank_y)
    for nm, im in (("leg", leg), ("leg_far", shade(leg, FAR_SHADE))):
        save(nm, im, hip=j_hip, knee=j_knee, ankle=j_ank, toe=(float(cols[-1]) - 20, b - 25), sole=(j_ank[0], b))

    # ---- hands, fingers down, wrist at the top. Open: the figure's relaxed profile hand. The others: the front
    # puppet's right hands turned upside down.
    x0, y0, x1, y1 = FIG_HAND
    reg = fig[y0:y1, x0:x1].copy()
    r, g, b_ = reg[..., 0], reg[..., 1], reg[..., 2]
    skin = (reg[..., 3] > 128) & (r > 150) & (r > b_ + 35)
    skin = largest(ndimage.binary_opening(skin, iterations=2))
    skin = ndimage.binary_fill_holes(ndimage.binary_closing(skin, iterations=4))
    outline = ndimage.binary_dilation(skin, iterations=5) & (r + g + b_ < 250) & ~((b_ > r + 15))
    mask = ndimage.binary_fill_holes(skin | outline)
    reg[..., 3] = np.where(mask, 255, 0)
    hand_open = tight(scaled(Image.fromarray(reg.astype(np.uint8), "RGBA"), FIG_SCALE))
    arm_skin = skin_rgb
    hands = {"open": hand_open}
    for st in ("fist", "grip", "flat"):
        hands[st] = load(FRONT / f"hand_{st}_r.png").rotate(180, expand=True)
    for st, im in hands.items():
        im = match_skin(im, arm_skin)
        al, t, b = rows(im)
        wrist = band_centre(al, t, t + 25)
        palm = band_centre(al, t + 0.35 * (b - t), t + 0.6 * (b - t))
        for nm, imm in ((f"hand_{st}", im), (f"hand_{st}_far", shade(im, FAR_SHADE))):
            save(nm, imm, wrist=wrist, tip=band_centre(al, b - 25, b), palm=palm)

    # ---- face: the front puppet's right eye and brow (on the image's left), cropped and squeezed into profile
    for st in ("open", "smug", "closed", "scared", "angry"):
        im = load(FRONT / f"eyes_{st}_r.png")
        im = im.crop((int(im.width * 0.22), 0, im.width, im.height))  # drop the outer corner: the iris sits forward
        save(f"eyes_{st}", tight(scaled(im, EYE_SQUEEZE * EYE_SCALE, EYE_SCALE)))
    for st in ("neutral", "vain", "scared", "frown"):
        im = load(FRONT / f"brows_{st}_r.png")
        save(f"brows_{st}", tight(scaled(im, 0.75 * EYE_SCALE, EYE_SCALE)))
    for st in ("pout", "smirk", "scream", "gritted", "oh", "flat"):
        im = load(FRONT / f"mouth_{st}.png")
        im = im.crop((0, 0, im.width // 2 + 2, im.height))  # the left half: corner at the left, the centre at the right
        im = tight(scaled(im, 0.9 * MOUTH_SCALE, MOUTH_SCALE))
        save(f"mouth_{st}", im, anchor=(im.width - 6, im.height * 0.35))

    # ---- braid: the right braid of the front head, below the face
    fh = load(FRONT / "head.png")
    a = np.array(fh)
    a[:, fh.width // 2:, 3] = 0
    a[:int(fh.height * 0.62), :, 3] = 0
    a[..., 3] = np.where(largest(a[..., 3] > 128), a[..., 3], 0)
    br = tight(Image.fromarray(a, "RGBA"))
    br = scaled(br, 0.9)
    al, t, b = rows(br)
    save("braid", br, root=band_centre(al, t, t + 20))

    # ---- belt gear: the figure's compass on its thong (it hangs at the front of the belt)
    x0, y0, x1, y1 = FIG_COMPASS
    reg = fig[y0:y1, x0:x1].copy()
    r, g, b_ = reg[..., 0], reg[..., 1], reg[..., 2]
    keep = (reg[..., 3] > 128) & ~(b_ > r + 10)
    keep = largest(ndimage.binary_opening(keep, iterations=1))
    keep = ndimage.binary_fill_holes(keep)
    reg[..., 3] = np.where(keep, 255, 0)
    comp = tight(scaled(Image.fromarray(reg.astype(np.uint8), "RGBA"), FIG_SCALE))
    al, t, b = rows(comp)
    save("compass", comp, top=band_centre(al, t, t + 12))

    # ---- quiver (props), turned so its mouth leans back
    q = scaled(load(PROPS / "quiver.png"), 0.85)
    q = q.rotate(16, expand=True, resample=Image.BICUBIC)
    save("quiver", tight(q))

    # ---- longbow (props), mirrored: the stave bows forward (right), the string toward him. Grip = the leather wrap.
    bow = load(PROPS / "bow.png").transpose(Image.FLIP_LEFT_RIGHT)
    bow = scaled(bow, 1.55)
    a = np.asarray(bow)
    gy = 0.57 * bow.height
    xs = np.nonzero(a[int(gy), :, 3] > 128)[0]
    grip = (float(xs[xs > bow.width * 0.6].mean()), gy)  # the stave, not the string
    save("bow", bow, grip=grip)
    save("bow_far", shade(bow, FAR_SHADE), grip=grip)

    (OUT / "pieces.json").write_text(json.dumps(meta, indent=1))
    print(len(meta), "pieces in", OUT)
    for k in ("head", "torso", "leg", "arm", "bow"):
        print(k, meta[k])


if __name__ == "__main__":
    main()
