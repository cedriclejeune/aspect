"""Shot 07, side view: Kramus bent over his spear, spent, W2's sword coming down on him; Hilda dashes in from the left, frying pan first: CLANG.
W2 is thrown back, shaking from the blow; she grins, unhurt; Kramus looks up.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/shot_07.py   -> shot-07.blend
    ./render_07.sh                                                                    -> render/shot-07.mp4

Opens shot-04.blend for the beach and the side puppets. Times are frames into the shot; frames go on from shot 06's.
"""
import ast
import json
import math
import random
import sys
from pathlib import Path

import bpy
from bpy_extras import anim_utils  # noqa: F401
from mathutils import Vector

HERE = Path(__file__).resolve().parent
ASSETS = HERE / "assets"
CUT = HERE.parents[4] / "rules/art/characters/cutout"
F0 = 1228
END_T = 116
T_UP, T_DASH, T_HIT, T_FREE = 8, 12, 28, 38   # the sword goes up; she comes in; the clang; they spring apart
CX, CZ, ORTHO = 47.75, 2.05, 8.4
KX, HX, GX = 44.05, 47.3, 49.9               # Kramus (his body 1.3 to the right), Hilda, W2


def take(path, names, consts=()):
    for node in ast.parse((HERE / path).read_text()).body:
        if isinstance(node, ast.FunctionDef) and node.name in names:
            exec(compile(ast.Module([node], []), path, "exec"), globals())
        if isinstance(node, ast.Assign) and {n.id for n in ast.walk(node.targets[0]) if isinstance(n, ast.Name)} & set(consts):
            exec(compile(ast.Module([node], []), path, "exec"), globals())


take("shot_01_test.py", ("image_mat", "plane", "hold_keys"))
take("shot_02.py", ("smooth", "key_loc", "finish", "clip", "poser", "key_all"), ("LIMB",))
take("shot_05.py", ("spr",))
sys.path.insert(0, str(CUT))
import cast  # noqa: E402
bpy.ops.wm.open_mainfile(filepath=str(HERE / "shot-04.blend"))
scene = bpy.context.scene
scene.name = "Shot 07"
OB = bpy.data.objects
scene.frame_set(scene.frame_end)
CAM_X0 = scene.camera.location.x
LAYERS = {n: OB[n].location.x for n in ("bg01.sky", "bg01.cliff", "bg01.front")}
for ob in list(OB):
    if ob.name.startswith(("fx.", "sea.", "fly.")):
        OB.remove(ob, do_unlink=True)
scene.frame_start, scene.frame_end = F0 + 1, F0 + END_T
cam = scene.camera
for ob in (cam, cam.data, *(OB[n] for n in LAYERS)):
    ob.animation_data_clear()
for t in range(0, END_T + 1):
    k = t - T_HIT
    sx = 0.16 * (1 - k / 10) * (-1) ** t if 0 <= k < 10 else 0
    push = smooth((t - 44) / 40) if t > 44 else 0  # noqa: F821       # then slowly in on her grin
    key_loc(cam, t, (CX + 0.05 * push + sx, -20, CZ - 0.02 * push + 0.5 * sx))  # noqa: F821
    cam.data.ortho_scale = ORTHO * (1 - 0.10 * push) * (0.96 if 0 <= k < 3 else 1)
    cam.data.keyframe_insert("ortho_scale", frame=F0 + t)
for n, x in LAYERS.items():
    OB[n].location = (x + (CX - CAM_X0) * OB[n]["follow"], 0, 0.5 if n == "bg01.sky" else 0)
for ob in (cam, cam.data):
    finish(ob)  # noqa: F821

FACE = {"eyes": ("head", "eyes"), "brows": ("head", "brows"), "mouth": ("head", "mouth"), "nh": ("hand.R", "pose"), "fh": ("hand.L", "pose")}
face = lambda f: [(*FACE[k], v) for k, v in f.items() if k in FACE]  # noqa: E731

# ------------------------------------------------------------------ Kramus, spent
kra = OB["Kramus_side.rig"]
spear = kra.pose.bones["spear"]
kk, kdone = poser(kra, "kramus", "kramus_side_spent")  # noqa: F821
KNEEL = ((34, -56, 22), (28, -56, 28))


def kpose(t, near, far, spine, head, tilt, legs=KNEEL, beard=0, **f):
    near = (near[0], near[1], min(max(90 + tilt - (spine + near[0] + near[1]), -60), 60))
    kk(t, (*near, *legs[0]), (*far, *legs[1]), spine=spine, neck=2, head=head, beard=beard, spear=tilt, props=face(f))
    spear.location = (0, 0, 0)
    spear.keyframe_insert("location", frame=t)
    spear.constraints["grip"].influence = 1
    spear.constraints["grip"].keyframe_insert("influence", frame=t)


TIRED, UP = (34, 56, -60), (44, 50, -60)
kpose(1, TIRED, (10, 40, 0), -22, 2, 4, eyes=2, brows=2, mouth=3, nh=2, fh=0)
kpose(T_UP, TIRED, (10, 40, 0), -26, 0, 5, mouth=4)
kpose(T_UP + 8, UP, (60, 70, 0), -14, 18, 2, eyes=3, brows=2, mouth=4)                 # looks up: the sword
kpose(T_HIT - 5, UP, (100, 60, 0), -22, 4, 4, eyes=3, brows=2, mouth=2, fh=0)          # arm up, he shrinks from it
kpose(T_HIT - 1, UP, (108, 60, 0), -26, 2, 5, eyes=1, mouth=3)
kpose(T_HIT + 3, UP, (112, 60, 0), -28, 0, 6)
kpose(T_HIT + 16, UP, (100, 60, 0), -24, 4, 5)
kpose(T_HIT + 24, UP, (80, 60, 0), -18, 12, 3, eyes=0, brows=2, mouth=4)               # opens his eye: still alive
kpose(T_HIT + 36, TIRED, (40, 60, 0), -12, 14, 2, eyes=3, brows=0, mouth=5)            # looks at her
kpose(T_HIT + 60, TIRED, (20, 50, 0), -10, 10, 2, eyes=0, brows=0, mouth=1)
for n, t in enumerate(range(T_HIT + 66, END_T, 8)):
    kpose(t, TIRED, (20, 50, 0), -12 + 2 * (n % 2), 10, 2)
kdone(0, END_T)
KY = 0.45
for t in range(0, END_T + 1):
    key_loc(kra, t, (KX, KY, 0.45))  # noqa: F821
finish(kra)  # noqa: F821

# ------------------------------------------------------------------ Hilda and the pan
hil = OB["Hilda_side.rig"]
hs = abs(hil.scale.z)
pan_mesh = OB["hilda_side.pan"]
PAN_H = 561 / 303
for ob in (pan_mesh,):                        # off its hook, in her fist
    ob.hide_render = ob.hide_viewport = True
hk, hdone = poser(hil, "hilda", "hilda_side_pan")  # noqa: F821
WIDE = ((34, -30, 2), (-30, -14, 26))
DEEP = ((46, -46, 2), (-38, -14, 34))
hp_ = {"sl": 0}


def hpose(t, near, far, spine=0, head=0, legs=WIDE, **f):
    hk(t, (*near, *legs[0]), (*far, *legs[1]), spine=spine, neck=0, head=head, sling=0, props=[("hand.R", "sling", 0), *face(f)])


RUN = [((50, -60, 0), (-30, -20, 20)), ((-24, -40, 20), (40, -20, 0))]
hpose(1, (70, 30, 0), (-30, 40, 0), -18, 10, RUN[0], eyes=4, brows=4, mouth=2, nh=1, fh=1)
for n, t in enumerate(range(T_DASH, T_HIT - 4, 4)):
    hpose(t, (72 + 10 * (n % 2), 40, 0), (-30 + 60 * (n % 2), 40, 0), -20, 12, RUN[n % 2])
hpose(T_HIT - 3, (96, 16, 0), (-40, 30, 0), -14, 14, DEEP, mouth=3)
hpose(T_HIT, (112, 8, 0), (70, 46, 0), -12, 12, DEEP, eyes=1, brows=4, mouth=3)          # the pan up, braced with both arms
hpose(T_HIT + 3, (104, 18, 0), (64, 54, 0), -4, 2, DEEP)
hpose(T_HIT + 7, (110, 10, 0), (70, 46, 0), -10, 8, DEEP)
hpose(T_FREE, (116, 2, 0), (60, 40, 0), -16, 12, DEEP, eyes=4, mouth=2)                   # shoves it off
hpose(T_FREE + 8, (104, 14, 0), (20, 60, 0), -8, 8, WIDE, mouth=3)
hpose(T_FREE + 18, (84, 30, 0), (10, 60, 0), 0, 6, WIDE, eyes=1, brows=1, mouth=1)
hpose(T_FREE + 22, (84, 30, 0), (10, 60, 0), 2, 8, WIDE, eyes=1, brows=1, mouth=1)        # grins, unhurt
for n, t in enumerate(range(T_FREE + 28, END_T, 6)):
    hpose(t, (84 + 6 * (n % 2), 30, 0), (10, 60, 0), 2 - 3 * (n % 2), 8 - 5 * (n % 2), WIDE)
hdone(0, END_T)
hil.animation_data.action = None
for t in range(0, END_T + 1):
    u = min(max((t - T_DASH) / (T_HIT - 2 - T_DASH), 0), 1)
    x = HX - 6.8 * (1 - u) ** 1.2 - 0.28 * smooth((t - T_HIT) / 6 if t > T_HIT else 0)  # noqa: F821   # pushed back a little by the blow
    z = -0.15 + 0.14 * abs(math.sin((t - T_DASH) * math.pi / 4)) * (T_DASH <= t < T_HIT - 3)
    key_loc(hil, t, (x, 0.05, z))  # noqa: F821
    hil.scale = (hs, hs, hs)
    hil.keyframe_insert("scale", frame=F0 + t)
finish(hil)  # noqa: F821
for n in (p.name for p in hil.pose.bones["head"].bone.children):
    pass
PAN_W = 0.62
pan = spr("pan", CUT / "hilda-side/pieces/pan.png", PAN_W, 0.5, 0.90)  # noqa: F821
PANK = [(0, 20), (T_HIT - 5, 24), (T_HIT - 1, 74), (T_HIT, 80), (T_HIT + 3, 92), (T_HIT + 7, 84), (T_FREE, 66), (T_FREE + 8, 60), (T_FREE + 18, 74),
        (END_T, 76)]                          # which way the bowl points (degrees)


def lerp1(keys, t):
    for (t0, a), (t1, b) in zip(keys, keys[1:]):
        if t <= t1:
            return a + (b - a) * smooth((t - t0) / max(t1 - t0, 1))  # noqa: F821
    return keys[-1][1]


hand_mesh = OB["hilda_side.hand.R.fist"]
PAN_AT = {}
for t in range(0, END_T + 1):
    scene.frame_set(F0 + t)
    b = hil.pose.bones["hand.R"]
    p = (hil.matrix_world @ b.head).lerp(hil.matrix_world @ b.tail, 0.6)
    k = t - T_HIT
    q = 7 * (-1) ** t * (1 - k / 22) if 0 <= k < 22 else 0         # it rings
    d = lerp1(PANK, t) + q
    key_all(pan, t, (p.x, hand_mesh.matrix_world.translation.y + 0.003, p.z), d + 90, 1)  # noqa: F821
    a = math.radians(d)
    PAN_AT[t] = p + Vector((math.cos(a), 0, math.sin(a))) * PAN_W * PAN_H * 0.60
finish(pan)  # noqa: F821
P = PAN_AT[T_HIT] + Vector((0.14, 0, 0.12))                       # where the blade lands
print("PAN", P, pan.location)

# ------------------------------------------------------------------ the goblins
gs = cast.scale("goblin")


def goblin(name, weapon, shield, hat):
    with bpy.data.libraries.load(str(CUT / "goblin-side/goblin-side-cutout.blend"), link=False) as (src, dst):
        dst.collections = [c for c in src.collections if c.endswith(("Side Rig", "Side Parts"))]
        dst.actions = [a for a in src.actions if a == "goblin_side_idle"]
    rg = None
    for c in dst.collections:
        scene.collection.children.link(c)
        for ob in c.all_objects:
            if ob.type == "ARMATURE":
                rg = ob
            if ob.name.split(".0")[0].endswith("-border"):
                ob.hide_render = ob.hide_viewport = True
    rg.name = name
    rg.show_in_front = False
    rg.animation_data_clear()
    rg.animation_data_create()
    rg.scale = (-gs, gs, gs)
    rg.pose.bones["hand.R"]["weapon"] = weapon
    rg.pose.bones["hand.L"]["shield"] = shield
    rg.pose.bones["head"]["hat"] = hat
    return rg, dst.actions[0]


w2, act = goblin("W2", 0, 1, 1)
gk, gdone = poser(w2, "goblin", "goblin_side_chop")  # noqa: F821
GST, GLU = ((16, -18, 0), (-16, -14, 14)), ((44, -36, 0), (-34, -10, 26))
GBK = ((10, -30, 10), (-30, -20, 20))


def gpose(t, near, far, spine=0, head=0, legs=GST, ear=0, **f):
    gk(t, (*near, *legs[0]), (*far, *legs[1]), spine=spine, neck=0, head=head, **{"ear.R": ear, "ear.L": ear}, props=face(f))


gpose(1, (60, 70, -30), (40, 70, 0), -6, 4, eyes=4, brows=4, mouth=3, nh=4, fh=1)
gpose(T_UP, (90, 50, -20), (40, 70, 0), 0, 8, mouth=2)
gpose(T_HIT - 8, (140, 40, 10), (30, 60, 0), 14, 8, GBK, ear=-10)                         # up and back
gpose(T_HIT - 5, (146, 44, 14), (30, 60, 0), 16, 6, GBK)
gpose(T_HIT - 2, (130, 20, -30), (10, 50, 0), -6, 8, GLU, ear=20)
gpose(T_HIT, (102, 10, -44), (0, 50, 0), -20, 10, GLU, ear=26, mouth=2)                    # CLANG
gpose(T_HIT + 3, (106, 14, -40), (0, 50, 0), -16, 8, GLU, eyes=3, brows=2, mouth=3)
gpose(T_FREE - 2, (106, 14, -40), (0, 50, 0), -16, 8, GLU, eyes=3, brows=2, mouth=4)
gpose(T_FREE + 4, (140, 40, 10), (60, 40, 0), 22, 10, GBK, ear=-20, eyes=3, mouth=2)       # thrown back
gpose(T_FREE + 10, (90, 60, -10), (40, 60, 0), 10, 0, GST, ear=10, mouth=3)
for n, t in enumerate(range(T_FREE + 12, T_FREE + 40, 2)):                                 # shaking from the blow
    gpose(t, (70 + 5 * (n % 2), 60 - 6 * (n % 2), -20), (40, 60, 0), 6 + 3 * (n % 2), 3 - 6 * (n % 2), GST, ear=12 if n % 2 else -6, eyes=3, brows=2, mouth=3)
gpose(T_FREE + 42, (50, 60, -30), (50, 80, 0), 8, -6, GBK, eyes=3, brows=2, mouth=4)       # behind his shield
gpose(T_FREE + 50, (40, 60, -30), (60, 84, 0), 6, -8, GBK)
gpose(T_FREE + 62, (40, 64, -30), (62, 84, 0), 8, -6, GBK)
gdone(0, END_T)
BLADE = 1.45


def sword(name, rg, degs):
    """The sword of shots 05 and 06 in RG's near fist, its blade at DEGS(t)."""
    ob = spr(name, "sword", BLADE, 0.12, 0.5)  # noqa: F821
    held = next(o for o in rg.children_recursive if o.name.startswith("goblin_side.weapon.sword"))
    for t in range(0, END_T + 1):
        scene.frame_set(F0 + t)
        b = rg.pose.bones["hand.R"]
        p = (rg.matrix_world @ b.head).lerp(rg.matrix_world @ b.tail, 0.6)
        key_all(ob, t, (p.x, held.matrix_world.translation.y, p.z), degs(t), 1)  # noqa: F821
    finish(ob)  # noqa: F821


w2.location = (GX, 0.2, -0.05)
scene.frame_set(F0 + T_HIT)
b = w2.pose.bones["hand.R"]
hnd = (w2.matrix_world @ b.head).lerp(w2.matrix_world @ b.tail, 0.6)
REACH = BLADE * 0.66
dz = min(max((P.z - hnd.z) / REACH, -0.9), 0.9)
HIT_DEG = 180 - math.degrees(math.asin(dz))
GX += P.x + REACH * math.cos(math.asin(dz)) - hnd.x + 0.35      # (he lunges 0.35)
print("SWORD", HIT_DEG, GX)
for t in range(0, END_T + 1):
    j = t - T_FREE
    lunge = -0.35 * smooth((t - T_HIT + 6) / 6) if t > T_HIT - 6 else 0  # noqa: F821
    back = 0.75 * (1 - (1 - min(j / 12, 1)) ** 2) if j > 0 else 0
    hop = 0.18 * math.sin(min(j / 8, 1) * math.pi) if j > 0 else 0
    key_loc(w2, t, (GX + lunge + back + 0.10 * smooth((j - 42) / 10 if j > 42 else 0), 0.2, -0.05 + hop))  # noqa: F821
finish(w2)  # noqa: F821
SWK = [(0, 118), (T_UP, 112), (T_HIT - 8, 62), (T_HIT - 5, 55), (T_HIT - 2, 110), (T_HIT, HIT_DEG), (T_FREE - 1, HIT_DEG), (T_FREE + 4, 50),
       (T_FREE + 12, 105), (T_FREE + 40, 105), (T_FREE + 50, 125), (END_T, 125)]
sword("W2.sword", w2, lambda t: lerp1(SWK, t) + (6 * (-1) ** (t // 2) if T_HIT <= t < T_FREE + 40 and not T_FREE <= t < T_FREE + 12 else 0) * (0.5 if t < T_FREE else 1))
for name, weapon, shield, x, z, y, off in (("W6", 1, 0, 51.15, 0.25, 0.6, 5), ("W3", 2, 2, 52.0, 0.0, 0.5, 30)):
    rg, act_ = goblin(name, 0 if weapon == 1 else weapon, shield, 0)
    gk2, gd2 = poser(rg, "goblin", f"{name}_jeer")  # noqa: F821
    for n, t in enumerate(range(1, END_T, 7)):
        late = t > T_HIT
        gk2(t, (90 if n % 2 else 64, 60, -30, 16, -18, 0), (40, 70, 0, -16, -14, 14), spine=-2 if n % 2 else 3, neck=0, head=4 if n % 2 else -2,
            props=face({"nh": 4, "fh": 1, "eyes": 3 if late else 4, "brows": 2 if late else 4, "mouth": 4 if late else 2 if n % 2 else 1}))
    gd2(0, END_T)
    for t in range(0, END_T + 1):
        key_loc(rg, t, (x + 0.2 * smooth((t - T_FREE) / 10 if t > T_FREE else 0), y, z))  # noqa: F821
    finish(rg)  # noqa: F821
    if weapon == 1:
        sword(f"{name}.sword", rg, lambda t: 108 + 8 * math.sin(t * math.pi / 7))

# ------------------------------------------------------------------ the clang
def flash(name, img, w, at, deg, t0, scales, y, method="DITHERED"):
    ob = spr(name, img, w, 0.5, 0.5, 0, None, method)  # noqa: F821
    for t in range(0, END_T + 1):
        k = t - t0
        key_all(ob, t, (at.x, y, at.z), deg, scales[k] if 0 <= k < len(scales) else 0)  # noqa: F821
    finish(ob)  # noqa: F821


flash("fx.burst", "fx-burst", 1.3, P, 10, T_HIT, (0.8, 1.2, 1.1, 0.9, 0.7, 0.4), -0.6)
flash("fx.spark", "spark", 1.0, P, 0, T_HIT, (1.0, 1.4, 1.3, 1.0, 0.8, 0.6, 0.4), -0.65)
flash("fx.rays", "rays", 3.4, P, 0, T_HIT, (0.5, 0.9, 1.15, 1.0, 0.7, 0.4), -0.5, "BLENDED")
for m in range(3):                            # it rings: three rings one after the other
    flash(f"fx.ring{m}", "ring", 1.6, P, 0, T_HIT + 2 + 5 * m, tuple((0.4 + 0.2 * k) for k in range(6)), -0.55 - 0.01 * m, "BLENDED")
R = random.Random(7)
for n in range(26):
    ob = spr(f"fx.sp{n}", "spark", R.uniform(0.12, 0.28))  # noqa: F821
    a, v, life = R.uniform(0, 2 * math.pi), R.uniform(0.06, 0.2), R.randint(10, 20)
    for t in range(0, END_T + 1):
        k = t - T_HIT
        key_all(ob, t, (P.x + math.cos(a) * v * k, -0.7 - 0.01 * n, P.z + math.sin(a) * v * k - 0.006 * k * k), 12 * k, 1 - k / life if 0 <= k < life else 0)  # noqa: F821
    finish(ob)  # noqa: F821

# ------------------------------------------------------------------ what Kramus carries over: the arrow, the cuts, the tired glow
arrow = spr("k.arrow", "zug-arrow", 1.5, 0.80, 0.5)  # noqa: F821
for lp, uv in zip(arrow.data.loops, arrow.data.uv_layers[0].data):
    if arrow.data.vertices[lp.vertex_index].co.x > 0:
        uv.uv.x = 0.80
for v in arrow.data.vertices:
    v.co.x = min(v.co.x, 0)
cut = spr("k.cut", "blood-drop2", 0.10, 0.5, 0.75)  # noqa: F821
glow, rays = spr("k.glow", "glow-smooth", 1.3, 0.5, 0.5, 0, None, "BLENDED"), spr("k.rays", "rays", 1.4, 0.5, 0.5, 0, None, "BLENDED")  # noqa: F821
pole, body, sleeve = OB["kramus_side.spear"], OB["kramus_side.torso"], OB["kramus_side.arm.R"]
for t in range(0, END_T + 1):
    scene.frame_set(F0 + t)
    pb = kra.pose.bones
    sp = pb["spine"]
    d = (kra.matrix_world @ sp.tail) - (kra.matrix_world @ sp.head)
    lean = math.degrees(math.atan2(d.z, d.x)) - 90
    at = kra.matrix_world @ pb["upper_arm.L"].head + Vector((0.22, 0, -0.05))
    key_all(arrow, t, (at.x, body.matrix_world.translation.y + 0.012, at.z), 212 + lean, (0.8, 0.9))  # noqa: F821
    b = pb["upper_arm.R"]
    c = (kra.matrix_world @ b.head).lerp(kra.matrix_world @ b.tail, 0.55)
    key_all(cut, t, (c.x, sleeve.matrix_world.translation.y - 0.004, c.z), 0, (1.1, 1.8))  # noqa: F821
    ev = pole.evaluated_get(bpy.context.evaluated_depsgraph_get())
    vs = [ev.matrix_world @ v.co for v in ev.to_mesh().vertices]
    ev.to_mesh_clear()
    top = max(vs, key=lambda v: v.z)
    ups = [v for v in vs if v.z > top.z - 0.05]
    c = sum(ups, Vector()) / len(ups)
    low = min(vs, key=lambda v: v.z)
    tp = c + (Vector((low.x, 0, low.z)) - Vector((c.x, 0, c.z))).normalized() * 0.35
    s = 0.6 + 0.08 * math.sin(t * 1.1)
    key_all(glow, t, (tp.x, KY + 0.3, tp.z), 0, s)  # noqa: F821
    key_all(rays, t, (tp.x, KY + 0.31, tp.z), -4 * t, s * 0.8)  # noqa: F821
for o in (arrow, cut, glow, rays):
    finish(o)  # noqa: F821

scene.eevee.taa_render_samples = 48
scene.frame_set(F0 + T_HIT)
for n in ("goblin_side.weapon.sword",):
    for o in w2.children_recursive:
        if o.name.startswith(n):
            print("SWORD", [tuple(round(c, 2) for c in (o.matrix_world @ v.co)) for v in o.data.vertices][:4])
scene.frame_set(F0 + 1)
bpy.ops.wm.save_as_mainfile(filepath=str(HERE / "shot-07.blend"), compress=True)
print(f"shot 07: frames {F0 + 1}-{F0 + END_T}")
