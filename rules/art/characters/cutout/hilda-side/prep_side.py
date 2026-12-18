"""Gather Hilda's PROFILE cutout pieces into hilda-side/pieces/ with their joints, for build_side_rig.py.

    .venv/bin/python rules/art/characters/cutout/hilda-side/prep_side.py

Cuts the kept sheets into build/hilda-side/cut-* with tools/cutout_extract.py, then names, scales and tidies the
pieces. Every piece ends at "rig pixels": 1 px = 0.0015 Blender units, the front puppet's scale.
Joints are in piece pixels, origin top-left, y down. She faces image right (+x); "near" = her right side.

Kept: head + neck from parts-body-1; torso, leg (with its bare foot) from parts-body-2; arm from parts-arms-1 #1;
eyes and brows from parts-face-hands-2; hands from parts-face-hands-1. The pack and the frying pan are cut out of the
side figure (proposals/figure-1.png): the Qwen budget ran out before the gear and mouth sheets. Braids, pouch, hip axe
and sling are the front puppet's drawings (../hilda/pieces/), which read the same from the side. Mouths are built here:
a patch of the head's own lower face with the drawn mouth line erased, plus the back half of the front puppet's mouth.
Far pieces are darkened copies (*_far.png).
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from prep_goblin import cut_stub  # noqa: E402

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[4]
FRONT = HERE.parent / "hilda" / "pieces"
PARTS, BUILD, OUT = HERE / "parts", ROOT / "build" / "hilda-side", HERE / "pieces"
SHEETS = {"body1": "parts/parts-body-1", "body2": "parts/parts-body-2", "arms": "parts/parts-arms-1",
          "face1": "parts/parts-face-hands-1", "face2": "parts/parts-face-hands-2", "fig": "proposals/figure-1"}
FAR_SHADE = (0.70, 0.70, 0.78)  # far limbs: darker, a little cool

# rig pixels per sheet pixel, chosen so she matches the front puppet (eye 2.024 u, beanie top ~2.8 u, hem 0.56 u,
# shoulder 1.57 u, hip 0.70 u)
HEAD_K = 1.30
TORSO_K = 1.02
LEG_K, LEG_KX = 0.805, 0.62        # the sheet's trouser leg is wide: narrowed so it stays under the tunic
ARM_KY, ARM_KX = 0.40, 0.55        # the sheet's arm is long and thin for her
HAND_H = 165                       # open hand, wrist to fingertip
FD = 1107 / 978                    # figure px per px of the gridded preview the spots were read on
FIG_K = 0.90                       # figure px -> rig px for the pack and pan ("the BIG pack")
EYE_K = 0.16 * HEAD_K              # face sheet 2 -> rig
BRAID_K, POUCH_K, AXE_K, SLING_K = 0.95, 0.85, 0.85, 0.52   # front pieces (already rig px) -> side

# head sheet (cut-body1/head.png) spots, measured on a grid
HEAD = {"eye": (480, 376), "brow": (478, 343), "neck": (420, 585), "braid": (300, 470)}
MOUTH_LINE = (476, 503, 487, 501)  # x0, x1, y0, y1 of the drawn mouth line (erased in the patches)
MOUTH_BOX = (420, 438, 547, 565)   # the lower-face patch that every mouth piece repaints
MOUTH_AT = (481, 494)              # where the mouth's back corner sits (head sheet px)

EYES = ["open", "smug", "closed", "scared", "angry"]   # face2
BROWS = ["neutral", "vain", "scared", "frown"]          # face2
HANDS = ["open", "fist", "grip", "flat"]                # face1
MOUTHS = ["pout", "smirk", "scream", "gritted", "oh", "flat"]
# each sheet's pieces in cutout_extract's reading order: cut() names the files after these
_BODY = ["head", "neck", "torso", "leg", "leg_2", "foot", "foot_2"]
_FACE = [f"eyes_{st}" for st in EYES] + [f"brows_{st}" for st in BROWS]
NAMES = {"body1": _BODY, "body2": _BODY, "arms": ["arm", "arm_2"],
         "face1": _FACE + ["stroke"] + [f"hand_{st}" for st in HANDS],
         "face2": _FACE + [f"hand_{st}" for st in HANDS], "fig": ["figure"]}


def cut():
    """Cut each sheet once into build/hilda-side/cut-KEY/, its pieces named after NAMES (retouched files are kept)."""
    sys.path.insert(0, str(ROOT / "tools"))
    from cutout_extract import name_pieces
    for k, sheet in SHEETS.items():
        d = BUILD / f"cut-{k}"
        if not (d / f"{NAMES[k][0]}.png").exists() and not (d / "01.png").exists():
            subprocess.run([sys.executable, str(ROOT / "tools" / "cutout_extract.py"), str(HERE / f"{sheet}.png"),
                            str(d), "--min-area", "300"], check=True, stdout=subprocess.DEVNULL)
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


def match_colour(im, ref_rgb, mask_fn):
    a = np.asarray(im).astype(float)
    rgb, al = a[..., :3], a[..., 3]
    m = (al > 200) & mask_fn(rgb)
    if m.sum() > 50:
        rgb *= np.array(ref_rgb) / np.median(rgb[m], axis=0)
    return Image.fromarray(np.dstack([rgb.clip(0, 255), al]).astype(np.uint8), "RGBA")


def is_skin(rgb):
    return (rgb[..., 0] > 170) & (rgb[..., 0] > rgb[..., 2] + 40)


def is_cloth(rgb):
    return (rgb[..., 1] > 60) & (rgb[..., 0] < 200) & (rgb[..., 2] < rgb[..., 1])


def diffuse_fill(a, hole):
    """Fill HOLE pixels of RGBA array A from the nearest solid pixels, softened (a poor man's inpaint)."""
    known = ~hole & (a[..., 3] > 200)
    _, (iy, ix) = ndimage.distance_transform_edt(~known, return_indices=True)
    rgb = a[..., :3].astype(float)
    near = rgb[iy, ix]
    soft = ndimage.uniform_filter(near, size=(9, 9, 1))
    rng = np.random.default_rng(1)
    fill = soft + rng.normal(0, 6, soft.shape[:2] + (1,))  # a little grain, like the crayon around it
    rgb[hole] = fill[hole]
    a[..., :3] = rgb.clip(0, 255).astype(np.uint8)
    return a


def main():
    cut()
    OUT.mkdir(parents=True, exist_ok=True)
    for f in OUT.glob("*.png"):
        f.unlink()
    meta = {}

    def save(name, im, **joints):
        im.save(OUT / f"{name}.png")
        meta[name] = {"size": list(im.size), **{k: [float(v[0]), float(v[1])] for k, v in joints.items()}}

    def K(pt, k):
        return (pt[0] * k, pt[1] * k)

    # ---- head: beanie baked on, blank face (the drawn mouth line is erased; the mouth patches repaint it)
    head_src = np.array(load("body1", "head"))
    x0, x1, y0, y1 = MOUTH_LINE
    box = head_src[y0:y1, x0:x1]
    dark = box[..., :3].astype(int).sum(axis=2) < 330
    hole = np.zeros(head_src.shape[:2], bool)
    hole[y0:y1, x0:x1] = dark
    hole = ndimage.binary_dilation(hole, iterations=1) & (head_src[..., 3] > 200)
    hole[:, x1:] = False
    head_clean = diffuse_fill(head_src.copy(), hole)
    head = scaled(Image.fromarray(head_clean, "RGBA"), HEAD_K)
    al, top, bot = rows(head)
    sk = np.asarray(head).astype(float)
    sk = sk[int(400 * HEAD_K):int(470 * HEAD_K), int(380 * HEAD_K):int(460 * HEAD_K)]
    skin_rgb = np.median(sk[sk[..., 3] > 250][:, :3], axis=0)
    save("head", head, neck=K(HEAD["neck"], HEAD_K), top=(300 * HEAD_K, top),
         face_eye=K(HEAD["eye"], HEAD_K), face_brow=K(HEAD["brow"], HEAD_K),
         face_mouth=K(MOUTH_BOX[:2], HEAD_K), braid=K(HEAD["braid"], HEAD_K))

    # ---- mouths: the head's own lower face + the back half of the front puppet's mouth, clipped to the face
    bx0, by0, bx1, by1 = MOUTH_BOX
    patch = Image.fromarray(head_clean[by0:by1, bx0:bx1].copy(), "RGBA")
    face_alpha = head_clean[by0:by1, bx0:bx1, 3].copy()
    for st in MOUTHS:
        m = Image.open(FRONT / f"mouth_{st}.png").convert("RGBA")
        m = m.crop((0, 0, m.width // 2 + 3, m.height))  # back corner .. middle of the lips
        m = scaled(m, 0.62)  # front rig px -> head sheet px (x 1/HEAD_K, a little smaller for the profile)
        p = patch.copy()
        mx, my = MOUTH_AT[0] - bx0, MOUTH_AT[1] - by0 - m.height // 2
        layer = Image.new("RGBA", p.size)
        layer.paste(m, (mx, my))
        if st in ("scream", "oh"):  # open mouths drop the lips to the profile edge: stretch the half to the edge
            edge = np.nonzero(face_alpha[MOUTH_AT[1] - by0] > 128)[0][-1]
            m2 = m.resize((max(m.width, edge - mx + 2), m.height), Image.LANCZOS)
            layer = Image.new("RGBA", p.size)
            layer.paste(m2, (mx, my))
        la = np.array(layer)
        la[..., 3] = np.minimum(la[..., 3], face_alpha)
        p.alpha_composite(Image.fromarray(la, "RGBA"))
        p = scaled(p, HEAD_K)
        save(f"mouth_{st}", p, anchor=(0, 0))

    # ---- neck: a short skin stub under the jaw, hidden mostly by the head and the collar
    neck = scaled(load("body1", "neck"), 0.9)
    al, top, bot = rows(neck)
    save("neck", neck, top=band_centre(al, top, top + 20), bottom=band_centre(al, bot - 20, bot))

    # ---- torso: sleeveless tunic, belt, strap; arm hole drawn (the arm covers it)
    torso = scaled(load("body2", "torso"), TORSO_K)
    save("torso", torso, neck_base=K((330, 60), TORSO_K), shoulder=K((250, 205), TORSO_K),
         waist=K((280, 550), TORSO_K), hip=K((290, 680), TORSO_K), back=K((60, 300), TORSO_K),
         pouch=K((450, 600), TORSO_K), axe=K((250, 590), TORSO_K))
    cloth_rgb = np.median(np.asarray(torso).astype(float)[int(380 * TORSO_K):int(450 * TORSO_K),
                                                          int(150 * TORSO_K):int(350 * TORSO_K), :3].reshape(-1, 3), axis=0)

    # ---- leg: hip to toes in one drawing; the grid bends at the knee and the ankle
    leg = scaled(load("body2", "leg"), LEG_K * LEG_KX, LEG_K)
    kx, ky = LEG_K * LEG_KX, LEG_K
    al, top, bot = rows(leg)
    for nm, im in (("leg", leg), ("leg_far", shade(leg, FAR_SHADE))):
        save(nm, im, hip=(140 * kx, 45 * ky), knee=(140 * kx, 270 * ky), ankle=(125 * kx, 525 * ky),
             toe=(330 * kx, 600 * ky), sole=(125 * kx, bot - 4))

    # ---- arm: one whole sleeve, shoulder cap to the cuff (the drawn hand stub cut off); recoloured to the tunic's
    # green. The wrist sits just above the cuff's bottom edge, so the hand (drawn in front) starts at the sleeve.
    arm = cut_stub(match_colour(scaled(load("arms", "arm"), ARM_KX, ARM_KY), cloth_rgb, is_cloth))
    for nm, im in (("arm", arm), ("arm_far", shade(arm, FAR_SHADE))):
        save(nm, im, shoulder=(190 * ARM_KX, 150 * ARM_KY), elbow=(195 * ARM_KX, 690 * ARM_KY),
             wrist=(200 * ARM_KX, arm.height - 8))

    # ---- hands: fingers down, wrist at the top, thumb forward
    hk = HAND_H / load("face1", "hand_open").height
    for state in HANDS:
        im = match_colour(scaled(load("face1", f"hand_{state}"), hk), skin_rgb, is_skin)
        a = np.array(im)
        solid = ndimage.binary_erosion(a[..., 3] > 128, iterations=1)
        a[..., 3] = np.where(solid, a[..., 3], 0)
        im = Image.fromarray(a, "RGBA")
        al, top, bot = rows(im)
        cols = np.nonzero(al[top:top + 25].max(axis=0) > 128)[0]
        wrist = ((cols[0] + cols[-1]) / 2, top + 12)
        extra = {}
        if state == "grip":
            inside = ndimage.binary_fill_holes(al > 128) & (al < 128)
            ys, xs = np.nonzero(inside)
            extra["hole"] = (float(xs.mean()), float(ys.mean()))
        for nm, imm in ((f"hand_{state}", im), (f"hand_{state}_far", shade(im, FAR_SHADE))):
            save(nm, imm, wrist=wrist, tip=band_centre(al, bot - 25, bot), **extra)

    # ---- face (scaled with the head)
    for kind, table in (("eyes", EYES), ("brows", BROWS)):
        for state in table:
            save(f"{kind}_{state}", scaled(load("face2", f"{kind}_{state}"), EYE_K))

    # ---- pack and frying pan, cut out of the side figure (figure-1 px; the body is cut away along its back)
    fig = np.array(load("fig", "figure"))
    H, W = fig.shape[:2]
    # the pan: dark iron pixels in its box, holes filled, grown by its outline
    pb = tuple(round(v * FD) for v in (55, 545, 365, 1100))  # x0, y0, x1, y1
    sub = fig[pb[1]:pb[3], pb[0]:pb[2]].astype(int)
    lum = sub[..., :3].mean(axis=2)
    sat = sub[..., :3].max(axis=2) - sub[..., :3].min(axis=2)
    iron = (lum < 95) & (sat < 45) & (sub[..., 3] > 200)
    lab, n = ndimage.label(ndimage.binary_opening(ndimage.binary_closing(iron, iterations=3), iterations=3))
    biggest = 1 + int(np.argmax(ndimage.sum(iron, lab, range(1, n + 1))))
    pan_m = ndimage.binary_fill_holes(ndimage.binary_dilation(lab == biggest, iterations=3))
    pan_mask = np.zeros((H, W), bool)
    pan_mask[pb[1]:pb[3], pb[0]:pb[2]] = pan_m
    pan = fig.copy()
    pan[..., 3] = np.where(pan_mask, pan[..., 3], 0)
    # the pack: everything behind her back line; the pan's place is filled with the pack's brown
    back_line = [(x * FD, y * FD) for x, y in
                 [(0, 0), (415, 0), (405, 100), (425, 250), (455, 400), (470, 470), (495, 640), (480, 690), (440, 720),
                  (420, 860), (405, 1000), (400, 1150), (345, 1290), (330, 1340), (110, 1340), (93, 1200), (90, 590),
                  (0, 560)]]
    from PIL import ImageDraw
    pm = Image.new("L", (W, H), 0)
    ImageDraw.Draw(pm).polygon(back_line, fill=255)
    pack_mask = (np.asarray(pm) > 0) & (fig[..., 3] > 0)
    pack = fig.copy()
    pack[..., 3] = np.where(pack_mask, pack[..., 3], 0)
    behind = pan_mask & pack_mask  # the polygon's left edge is the pack's own outline: the pan's overhang drops out
    pack[..., 3][behind] = 255
    hole = ndimage.binary_dilation(behind, iterations=2) & pack_mask
    ring = pack_mask & ~ndimage.binary_erosion(pack_mask, iterations=6)
    ys, xs = np.nonzero(hole)
    band = np.zeros_like(hole)
    band[ys.min():ys.max(), xs.max():xs.max() + 80] = True
    lum = pack[..., :3].astype(int).mean(axis=2)
    brown = np.median(pack[band & pack_mask & (lum > 90)][:, :3], axis=0)
    rng = np.random.default_rng(1)
    grain = ndimage.gaussian_filter(rng.normal(0, 1, hole.shape), (6, 1)) * 40  # vertical crayon streaks
    fill = (brown[None, None, :] * (1 + 0.004 * grain[..., None])).clip(0, 255)
    pack[..., :3][hole] = fill[hole].astype(np.uint8)
    pack[..., :3][hole & ring] = (40, 30, 22)  # redraw the outline the pan was covering
    pack[..., 3][~pack_mask] = 0

    def crop(a):
        ys, xs = np.nonzero(a[..., 3] > 0)
        return Image.fromarray(a[ys.min():ys.max() + 1, xs.min():xs.max() + 1], "RGBA"), (xs.min(), ys.min())

    pack_im, pack_o = crop(pack)
    pan_im, pan_o = crop(pan)
    pack_im, pan_im = scaled(pack_im, FIG_K), scaled(pan_im, FIG_K)

    def F(pt, o):  # figure px -> piece px
        return ((pt[0] - o[0]) * FIG_K, (pt[1] - o[1]) * FIG_K)

    # pack: "strap" = where it rests on her back (figure: the strap top behind the shoulder), "hook" = the pan's hook
    save("pack", pack_im, back=F((420 * FD, 800 * FD), pack_o), hook=F((215 * FD, 500 * FD), pack_o))
    save("pan", pan_im, hook=F((215 * FD, 500 * FD), pan_o))

    # ---- front puppet's gear, side-on
    for nm, src, k in (("braid", "braid_r", BRAID_K), ("pouch", "pouch", POUCH_K), ("hip_axe", "hip_axe", AXE_K),
                       ("sling", "sling", SLING_K)):
        im = scaled(Image.open(FRONT / f"{src}.png").convert("RGBA"), k)
        al, top, bot = rows(im)
        cols = np.nonzero(al[top:top + 30].max(axis=0) > 128)[0]
        save(nm, im, top=((cols[0] + cols[-1]) / 2, top + 15))
        if nm in ("braid", "hip_axe"):
            save(f"{nm}_far", shade(im, FAR_SHADE), top=((cols[0] + cols[-1]) / 2, top + 15))

    (OUT / "pieces.json").write_text(json.dumps(meta, indent=1))
    print(len(meta), "pieces in", OUT)


if __name__ == "__main__":
    main()
