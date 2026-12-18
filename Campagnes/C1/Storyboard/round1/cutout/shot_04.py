"""Shot 04, beat 1, side view, medium full on Hilda and Kramus by the sea rock: the splash of Zug's fall; they see it;
Hilda turns to Kramus, raises a fist ("Let's go!"), a golden light bursts from it and spreads in a ring; it lights Kramus'
spear; he straightens up, roars and charges past them and behind the rock, toward the fight.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/shot_04.py   -> shot-04.blend
    ./render_04.sh                                                                    -> render/shot-04.mp4

Opens shot-03.blend and goes on after its last frame; times are frames into this shot. Light: shot04_assets.py.
"""
import ast
import json
import math
import random
import sys
from pathlib import Path

import bpy
from bpy_extras import anim_utils
from mathutils import Vector

HERE = Path(__file__).resolve().parent
ASSETS = HERE / "assets"
CUT = HERE.parents[4] / "rules/art/characters/cutout"
BLEND = HERE / "shot-04.blend"
END_T = 128
CAM, ORTHO, ORTHO2 = (31.9, 2.15), 9.8, 9.2   # frame's middle; width at the start, at the light
T_TURN = 24                                   # Hilda turns to Kramus
T_UP, T_LIGHT = 36, 46                        # fist starts up; the light
T_SPEAR = 56                                  # the ring reaches the spear
T_ROAR, T_GO = 70, 88                         # he roars; he charges
T_BACK = 98                                   # she turns back to the fight
KRA_V = 4.8 / 24


def take(path, names, consts=()):
    for node in ast.parse((HERE / path).read_text()).body:
        if isinstance(node, ast.FunctionDef) and node.name in names:
            exec(compile(ast.Module([node], []), path, "exec"), globals())
        if isinstance(node, ast.Assign) and {n.id for n in ast.walk(node.targets[0]) if isinstance(n, ast.Name)} & set(consts):
            exec(compile(ast.Module([node], []), path, "exec"), globals())


take("shot_01_test.py", ("image_mat", "plane", "hold_keys"))
take("shot_02.py", ("smooth", "key_loc", "finish", "clip", "poser", "sprite", "key_all", "fade_node"), ("WAVES", "LIMB", "F0"))
SHOT2_F0 = F0  # noqa: F821
bpy.ops.wm.open_mainfile(filepath=str(HERE / "shot-03.blend"))
scene = bpy.context.scene
F0 = scene.frame_end
scene.name = "Shot 04"
scene.frame_start, scene.frame_end = F0 + 1, F0 + END_T
cam = scene.camera
scene.frame_set(SHOT2_F0)
CAM_X0 = cam.location.x
LAYERS = {n: bpy.data.objects[n].location.x for n in ("bg01.sky", "bg01.cliff", "bg01.front")}
scene.frame_set(F0)
gone = []
for ob in bpy.data.objects:
    if ob.type == "ARMATURE" and ob.name.startswith(("shot03", "Zug")):
        gone += [ob, *ob.children_recursive]
    elif ob.name.startswith(("fx.", "blood.", "sea.splash")):
        gone.append(ob)
for ob in set(gone):
    bpy.data.objects.remove(ob, do_unlink=True)
hil, kra = (bpy.data.objects[f"{n}_side.rig"] for n in ("Hilda", "Kramus"))
hs, ks = hil.scale.x, kra.scale.x
HX, KX = hil.location.copy(), kra.location.copy()

for t in range(1, END_T + 1):
    o = ORTHO + (ORTHO2 - ORTHO) * smooth(t / T_LIGHT)  # noqa: F821
    sx = 0.05 * (T_LIGHT + 6 - t) / 6 * (-1) ** t if T_LIGHT <= t < T_LIGHT + 6 else 0
    if T_ROAR <= t < T_ROAR + 8:
        sx = 0.03 * (-1) ** t
    key_loc(cam, t, (CAM[0] + sx, -20, CAM[1]))  # noqa: F821
    cam.data.ortho_scale = o
    cam.data.keyframe_insert("ortho_scale", frame=F0 + t)
    for n, x in LAYERS.items():
        key_loc(bpy.data.objects[n], t, (x + (CAM[0] - CAM_X0) * bpy.data.objects[n]["follow"], 0, 0.5 if n == "bg01.sky" else 0))  # noqa: F821
for ob in (cam, cam.data, *(bpy.data.objects[n] for n in LAYERS)):
    finish(ob)  # noqa: F821

# ------------------------------------------------------------------ Hilda
hk, hdone = poser(hil, "hilda", "hilda_side_bless")  # noqa: F821
WIDE = ((16, -10, -4), (-16, -8, 14))
BRACE = ((24, -22, 0), (-22, -12, 16))


def hpose(t, near, far, spine=0, head=0, legs=WIDE, sling=0.0, **f):
    props = [("hand.R", "sling", f.get("sl", 0))]
    for k, (bn, pr) in {"eyes": ("head", "eyes"), "brows": ("head", "brows"), "mouth": ("head", "mouth"),
                        "nh": ("hand.R", "pose"), "fh": ("hand.L", "pose")}.items():
        if k in f:
            props.append((bn, pr, f[k]))
    hk(t, (*near, *legs[0]), (*far, *legs[1]), spine=spine, neck=0, head=head, sling=sling - (spine + sum(near)), props=props)


hpose(1, (42, 24, 0), (-30, 40, 0), spine=-12, head=6, sl=1, eyes=4, brows=4, mouth=2, nh=1, fh=1)
hpose(5, (70, 60, 0), (60, 60, 0), spine=10, head=10, sl=1, eyes=3, brows=2, mouth=4, nh=1, fh=0)      # the splash
hpose(11, (60, 70, 0), (56, 70, 0), spine=-6, head=-14, sl=1, eyes=3, brows=2, mouth=4)                 # looks down at it
hpose(19, (20, 50, 0), (20, 50, 0), spine=-10, head=-10, sl=1, eyes=4, brows=4, mouth=3, fh=1)           # sets her jaw
hpose(T_TURN, (14, 50, 0), (20, 60, 0), spine=-4, head=0, eyes=4, brows=4, mouth=3)                      # faces him
hpose(T_TURN + 6, (30, 30, 0), (20, 60, 0), spine=-8, head=4, mouth=2)
hpose(T_UP, (-30, 90, 0), (30, 60, 0), spine=-18, head=6, legs=BRACE, mouth=3, nh=1)                     # winds down...
hpose(T_LIGHT - 4, (-20, 100, 0), (34, 60, 0), spine=-20, head=8, legs=BRACE)
hpose(T_LIGHT - 2, (60, 50, 0), (-10, 40, 0), spine=-6, head=10, mouth=2)
hpose(T_LIGHT, (114, 4, 0), (-40, 30, 0), spine=-12, head=20, mouth=2, legs=BRACE)                        # out: the fist clear of their face
hpose(T_LIGHT + 4, (110, 8, 0), (-36, 34, 0), spine=-10, head=18, legs=BRACE)
hpose(T_LIGHT + 12, (113, 5, 0), (-38, 32, 0), spine=-11, head=18, legs=BRACE)
hpose(T_ROAR, (100, 20, 0), (-20, 50, 0), spine=-6, head=10, mouth=1)
hpose(T_ROAR + 8, (70, 40, 0), (-10, 60, 0), spine=-2, head=8)
hpose(T_BACK - 6, (60, 60, 0), (20, 60, 0), spine=8, head=4, mouth=4, eyes=0, brows=0)                  # he goes by
hpose(T_BACK, (60, 60, 0), (20, 60, 0), spine=-2, head=0, eyes=4, brows=4, mouth=2)                      # back to the fight
for n, t in enumerate(range(T_BACK + 6, END_T, 5)):                                                      # cheers him on
    hpose(t, (112 if n % 2 else 70, 6 if n % 2 else 60, 0), (-20, 50, 0), spine=-8 if n % 2 else 0, head=12 if n % 2 else 4, mouth=2 if n % 2 else 1)
hdone(0, END_T)
for t in range(0, END_T + 1):
    s = -1 if T_TURN <= t < T_BACK else 1
    hil.scale = (s * hs, hs, hs)
    hil.keyframe_insert("scale", frame=F0 + t)
    key_loc(hil, t, (HX.x - 0.3, HX.y, HX.z))  # noqa: F821
finish(hil)  # noqa: F821

# ------------------------------------------------------------------ Kramus
spear = kra.pose.bones["spear"]
kk, kdone = poser(kra, "kramus", "kramus_side_blessed")  # noqa: F821


def kpose(t, near, far, spine=0, head=0, tilt=0.0, legs=((4, 0, 0), (-4, 0, 0)), beard=0, **f):
    props = []
    for k, (bn, pr) in {"eyes": ("head", "eyes"), "brows": ("head", "brows"), "mouth": ("head", "mouth"),
                        "nh": ("hand.R", "pose"), "fh": ("hand.L", "pose")}.items():
        if k in f:
            props.append((bn, pr, f[k]))
    # fingers square to the shaft: the hand at 90 degrees from it, as far as the wrist goes
    near = (near[0], near[1], min(max(90 + tilt - (spine + near[0] + near[1]), -60), 60))
    kk(t, (*near, *legs[0]), (*far, *legs[1]), spine=spine, neck=2, head=head, beard=beard, spear=tilt, props=props)
    spear.location = (0, 0, 0)
    spear.keyframe_insert("location", frame=t)
    spear.constraints["grip"].influence = 1
    spear.constraints["grip"].keyframe_insert("influence", frame=t)


HOLD = (22, 60, -64)
TIRED = (30, 50, -60)
kpose(1, TIRED, (10, 30, 0), spine=-24, head=8, tilt=-4, legs=((20, -34, 14), (14, -34, 20)), eyes=2, brows=2, mouth=4, nh=2, fh=0)
kpose(5, TIRED, (10, 30, 0), spine=-14, head=10, tilt=-2, legs=((14, -24, 10), (8, -24, 16)), eyes=3, brows=2, mouth=4)      # the splash
kpose(13, TIRED, (10, 36, 0), spine=-18, head=-4, tilt=-3, legs=((14, -24, 10), (8, -24, 16)), mouth=5)
kpose(20, TIRED, (10, 36, 0), spine=-26, head=2, tilt=-4, legs=((20, -34, 14), (14, -34, 20)), eyes=2, mouth=4)               # out of breath
kpose(27, TIRED, (10, 30, 0), spine=-20, head=10, tilt=-3, legs=((16, -28, 12), (10, -28, 18)), eyes=0, brows=0, mouth=5)     # looks up at her
kpose(T_LIGHT, TIRED, (40, 60, 0), spine=-10, head=8, tilt=-2, legs=((10, -18, 8), (4, -18, 14)), eyes=3, brows=2, mouth=4)  # the light
kpose(T_SPEAR, HOLD, (50, 60, 0), spine=4, head=12, tilt=0, beard=-10)                                                       # it takes the spear
kpose(T_SPEAR + 6, HOLD, (10, 40, 0), spine=4, head=16, tilt=2, eyes=3, mouth=4, beard=-6)                                    # looks up at the blade
kpose(T_ROAR - 4, (30, 70, -70), (10, 60, 0), spine=-8, head=0, tilt=-2, legs=((16, -26, 10), (10, -26, 16)), eyes=4, brows=4, mouth=3, fh=1)
kpose(T_ROAR, (92, 40, -20), (-20, 50, 0), spine=10, head=18, tilt=4, beard=-14, mouth=2)                                    # spear to the sky
kpose(T_ROAR + 3, (97, 38, -20), (-24, 54, 0), spine=12, head=20, tilt=6, beard=-18)
kpose(T_ROAR + 6, (92, 40, -20), (-20, 50, 0), spine=10, head=18, tilt=4, beard=-12)
kpose(T_ROAR + 9, (97, 38, -20), (-24, 54, 0), spine=12, head=20, tilt=6, beard=-18)
kpose(T_GO - 5, (10, 70, -60), (30, 70, 0), spine=14, head=-6, tilt=12, legs=((34, -46, 12), (-20, -30, 20)), mouth=3)        # leans back, digs in
kpose(T_GO - 1, (6, 72, -58), (34, 72, 0), spine=16, head=-8, tilt=14, legs=((40, -52, 12), (-18, -34, 20)))
kdone(0, T_GO)
with bpy.data.libraries.load(str(CUT / "kramus-side/kramus-side-cutout.blend"), link=False) as (src_, dst_):
    dst_.actions = [a for a in src_.actions if a == "kramus_side_run"]   # (shot 01's copy has the fist along the shaft)
run = dst_.actions[0]
clip(kra, run, T_GO, 1, 13, 10, 6)  # noqa: F821
for t in range(0, END_T + 1):
    k = max(0, t - T_GO)
    key_loc(kra, t, (KX.x - 0.15 + KRA_V * k, KX.y if t < T_GO else 0.1, KX.z - 0.35 * smooth(k / 10)))  # noqa: F821
finish(kra)  # noqa: F821

# ------------------------------------------------------------------ the splash, the light
def soft(name, img, w, y):
    ob = sprite(name, img, w)  # noqa: F821
    ob.data.materials[0].surface_render_method = "BLENDED"
    m, nt = fade_node(ob)  # noqa: F821
    return ob, m, nt


def show(o, t, loc, deg, sc, al):
    ob, m, nt = o
    key_all(ob, t, loc, deg, sc if al > 0 else 0.001)  # noqa: F821
    m.inputs[1].default_value = al
    m.inputs[1].keyframe_insert("default_value", frame=F0 + t)


BIG = [(0.5, .7), (0.8, 1.2), (1.0, 1.6), (1.08, 1.8), (1.14, 1.75), (1.2, 1.5), (1.25, 1.1), (1.3, .7), (1.32, .3)]
for m_, (img, x, w) in enumerate((("sea-crash2", 32.0, 5.2), ("sea-crash1", 33.2, 3.6))):
    ob = sprite(f"sea.splash4{m_}", img, w, 0.5, 0.0)  # noqa: F821
    for t in range(0, END_T + 1):
        k = t // 2 - m_
        sx, sz = BIG[k] if 0 <= k < len(BIG) else (0, 0)
        key_all(ob, t, (x, -2.0 - 0.1 * m_, -1.6), 0, (sx, sz * 1.7))  # noqa: F821
    finish(ob)  # noqa: F821

glow, rays, ring = (soft(f"fx.{n}", n, w, 0) for n, w in (("glow-smooth", 2.0), ("rays", 5.0), ("ring", 2.0)))
sglow, srays = soft("fx.sglow", "glow-smooth", 1.8, 0), soft("fx.srays", "rays", 2.0, 0)
wash = soft("fx.wash", "glow-smooth", 22.0, 0)
for o in (wash, rays):  # behind the figures
    o[0].data.materials[0].surface_render_method = "DITHERED"
pole = next(o for o in kra.children_recursive if o.type == "MESH" and o.name.endswith(".spear"))
tips, fists = {}, {}
for t in range(1, END_T + 1):
    scene.frame_set(F0 + t)
    ev = pole.evaluated_get(bpy.context.evaluated_depsgraph_get())
    vs = [ev.matrix_world @ v.co for v in ev.to_mesh().vertices]
    top = max(v.z for v in vs)
    up = [v for v in vs if v.z > top - 0.05]
    c = sum(up, Vector()) / len(up)
    low = min(vs, key=lambda v: v.z)
    ev.to_mesh_clear()
    tips[t] = c + (Vector((low.x, 0, low.z)) - Vector((c.x, 0, c.z))).normalized() * 0.35
    fists[t] = (hil.matrix_world @ hil.pose.bones["hand.R"].head).lerp(hil.matrix_world @ hil.pose.bones["hand.R"].tail, 0.5)
f0 = fists[T_LIGHT]
for t in range(1, END_T + 1):
    k = t - T_LIGHT
    al = 0 if k < 0 else max(0, 1 - max(0, k - 20) / 14)
    pulse = 1 + 0.08 * math.sin(t * 1.3)
    fp = fists[t]
    show(glow, t, (fp.x, -0.6, fp.z), 0, pulse * min(1, 0.3 + k / 4) if k >= 0 else 0, al)
    show(rays, t, (fp.x, 1.0, fp.z), 3 * k, pulse * min(1.1, 0.4 + k / 3) if k >= 0 else 0, al * 0.9)
    rr = 0 if k < 0 else 0.3 + 0.48 * k
    show(ring, t, (f0.x, 0.9, f0.z), 0, rr, 0 if k < 0 else max(0, 0.9 - max(0, k - 8) / 14))
    show(wash, t, (f0.x, 1.2, f0.z), 0, 1, 0 if k < 0 else 0.45 * max(0, 1 - k / 26))
    j = t - T_SPEAR
    sa = 0 if j < 0 else 1.0
    tp = tips[t]
    sc = (0.6 + 1.2 * max(0, 1 - j / 8) + 0.15 * math.sin(t * 1.1) + 0.4) if j >= 0 else 0
    if 0 <= t - T_ROAR < 14:
        sc += 0.5
    show(sglow, t, (tp.x, tp.y + 0.4, tp.z), 0, sc * 0.8, sa * 0.95)
    show(srays, t, (tp.x, tp.y + 0.41, tp.z), -4 * t, sc * 0.75, sa * (0.75 if j < 34 else 0.4))
for o in (glow, rays, ring, sglow, srays, wash):
    finish(o[0])  # noqa: F821
    finish(o[2])  # noqa: F821
R = random.Random(12)
for n in range(40):
    ob = sprite(f"fx.spark{n}", "spark", R.uniform(0.12, 0.3))  # noqa: F821
    from_fist = n < 24
    a, v = R.uniform(0, 2 * math.pi), R.uniform(0.05, 0.16)
    t0 = T_LIGHT + R.randint(0, 5) if from_fist else T_SPEAR + R.randint(0, END_T - T_SPEAR - 10)
    life = R.randint(14, 26)
    org = f0 if from_fist else tips[min(t0, END_T)]
    for t in range(0, END_T + 1):
        k = t - t0
        on = 0 <= k < life
        s = (1 - k / life) * (0.7 + 0.3 * math.sin(k * 1.5)) if on else 0
        dv = v if from_fist else v * 0.35
        key_all(ob, t, (org.x + math.cos(a) * dv * k, -0.8 - 0.012 * n, org.z + math.sin(a) * dv * k - 0.0025 * k * k), 10 * k, s)  # noqa: F821
    finish(ob)  # noqa: F821

scene.eevee.taa_render_samples = 48
scene.frame_set(F0 + 1)
bpy.ops.wm.save_as_mainfile(filepath=str(BLEND), compress=True)
print(f"shot 04: frames {F0 + 1}-{F0 + END_T}")
