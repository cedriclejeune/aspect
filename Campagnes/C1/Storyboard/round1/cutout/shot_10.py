"""Shot 10: Chadbjorn scrambles up, sees the goblins, gulps and bolts: he runs left past all three (ducks W3's axe, slips W6's grab, jumps
W2's sword), between Hilda and Kramus, who part to let him by, and out of frame.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/shot_10.py   -> shot-10.blend
    ./render_10.sh                                                                    -> render/shot-10.mp4

Opens shot-09.blend and goes on from its last picture. Times are frames into the shot; frames go on from shot 09's.
"""
import ast
import json
import math
import random
from pathlib import Path

import bpy
from bpy_extras import anim_utils  # noqa: F401
from mathutils import Vector

HERE = Path(__file__).resolve().parent
ASSETS = HERE / "assets"
CUT = HERE.parents[4] / "rules/art/characters/cutout"
F0 = 1688
END_T = 140
T_PUSH, T_STAND, T_RUN = 12, 20, 50
V = 0.205                              # how far he runs in a frame
BLADE = 1.45


def take(path, names, consts=()):
    for node in ast.parse((HERE / path).read_text()).body:
        if isinstance(node, ast.FunctionDef) and node.name in names:
            exec(compile(ast.Module([node], []), path, "exec"), globals())
        if isinstance(node, ast.Assign) and {n.id for n in ast.walk(node.targets[0]) if isinstance(n, ast.Name)} & set(consts):
            exec(compile(ast.Module([node], []), path, "exec"), globals())


take("shot_01_test.py", ("image_mat", "plane", "hold_keys"))
take("shot_02.py", ("smooth", "key_loc", "finish", "clip", "poser", "key_all"), ("LIMB",))
take("shot_05.py", ("spr", "lerp_keys"))
take("shot_07.py", ("hpose", "kpose", "lerp1", "sword"), ("FACE", "WIDE", "TIRED", "KNEEL", "KY"))
bpy.ops.wm.open_mainfile(filepath=str(HERE / "shot-09.blend"))
scene = bpy.context.scene
scene.name = "Shot 10"
OB = bpy.data.objects
scene.frame_set(F0)
face = lambda f: [(*FACE[k], v) for k, v in f.items() if k in FACE]  # noqa: E731, F821
for ob in list(OB):
    if ob.name.startswith("fx.") or ob.name in ("W2.sword", "W6.sword"):
        OB.remove(ob, do_unlink=True)
scene.frame_start, scene.frame_end = F0 + 1, F0 + END_T
cam = scene.camera
CAM9, ORTHO9 = cam.location.copy(), cam.data.ortho_scale
LAYERS = {n: OB[n].location.copy() for n in ("bg01.sky", "bg01.cliff", "bg01.front")}
for ob in (cam, cam.data, *(OB[n] for n in LAYERS)):
    ob.animation_data_clear()

# ------------------------------------------------------------------ Chadbjorn: first the body lying there, then the side puppet
lying = OB["Chadbjorn_side.rig"]
X0, Z0 = lying.location.x, lying.location.z
ROT0 = lying.rotation_euler.y
with bpy.data.libraries.load(str(CUT / "chadbjorn-side/chadbjorn-side-cutout.blend"), link=False) as (src, dst):
    dst.collections = [c for c in src.collections if c.endswith(("Rig", "Parts"))]
    dst.actions = [a for a in src.actions if a == "side_run"]
    print("CHAD", src.collections, src.actions)
ch = None
for c in dst.collections:
    scene.collection.children.link(c)
    for ob in c.all_objects:
        if ob.type == "ARMATURE":
            ch = ob
        if ob.name.split(".0")[0].endswith("-border"):
            ob.hide_render = ob.hide_viewport = True
ch.name = "Chad.run"
ch.show_in_front = False
ch.animation_data_clear()
ch.animation_data_create()
ch.scale = (-1, 1, 1)
for t in (0, T_PUSH - 1):
    key_loc(lying, t, lying.location)  # noqa: F821
key_loc(lying, T_PUSH, (0, 0, -80))  # noqa: F821
finish(lying)  # noqa: F821
for n in ("ko", "ko2", "half", "open", "smile"):
    ob = OB[f"chad.head.{n}"]
    at, ry = ob.location.copy(), ob.rotation_euler.y
    ob.animation_data_clear()
    for t in range(0, T_PUSH + 1):
        now = "smile" if t < 4 else "open"
        a = 4 * smooth(t / T_PUSH)  # noqa: F821
        key_all(ob, t, at if t < T_PUSH else (0, 0, -80), -math.degrees(ry) - a, 1 if n == now else 0)  # noqa: F821
    finish(ob)  # noqa: F821
ck, cdone = poser(ch, "chadbjorn", "chad_getup")  # noqa: F821


def lane(t):
    """0 -> 1 while Hilda and Kramus step out of his way (he is a run of T_HIL frames away from where she stood)."""
    return smooth((t - T_PART) / 12)  # noqa: F821


T_HIL = T_RUN + math.ceil((X0 - 1.1 - 47.0) / V)
T_PART = T_HIL - 19


def cpose(t, near, far_, spine=0, head=0, legs=((6, -8, 0), (-6, -6, 4)), **f):
    ck(t, (*near, *legs[0]), (*far_, *legs[1]), spine=spine, neck=0, head=head, props=face(f), ground=f.get("g", True))


CROUCH, READY = ((70, -96, 20), (40, -90, 40)), ((40, -50, 8), (-30, -30, 24))
cpose(1, (80, 30, 0), (70, 40, 0), 0, 20, ((10, -10, 0), (0, -6, 0)), eyes=0, brows=0, mouth=4, nh=3, fh=3, g=False)          # pushes off the stones
cpose(T_PUSH, (96, 10, 0), (90, 20, 0), 6, 24, ((14, -20, 0), (0, -10, 0)), eyes=0, brows=2, mouth=3, g=False)
cpose(T_PUSH + 4, (70, 40, 0), (60, 50, 0), -20, 20, CROUCH, eyes=3, mouth=3)
cpose(T_STAND + 2, (10, 20, 0), (-10, 20, 0), 10, -4, eyes=2, brows=2, mouth=4, nh=0, fh=0)                                     # up: reels
cpose(T_STAND + 6, (40, 30, 0), (-40, 30, 0), -12, 6, ((14, -10, 0), (-14, -14, 8)))
cpose(T_STAND + 10, (110, 70, 0), (0, 20, 0), 4, -8, eyes=2, brows=2, mouth=3, nh=3)                                              # his head hurts
cpose(T_STAND + 14, (112, 72, 0), (0, 20, 0), 0, -10, eyes=1, mouth=3)
cpose(T_STAND + 18, (60, 50, 0), (30, 40, 0), -6, 10, eyes=3, brows=2, mouth=4, nh=0)                                             # the goblins!
cpose(T_STAND + 21, (80, 60, 0), (70, 60, 0), 12, 8, ((-4, -10, 0), (-14, -20, 12)), eyes=3, brows=2, mouth=2, fh=0)
cpose(T_STAND + 25, (80, 64, 0), (70, 64, 0), 10, 6, ((-4, -10, 0), (-14, -20, 12)), mouth=2)
cpose(T_RUN - 4, (-40, 60, 0), (70, 60, 0), -18, 10, READY, eyes=3, mouth=3, nh=1, fh=1)                                          # winds up
cpose(T_RUN - 1, (-46, 60, 0), (76, 60, 0), -24, 14, READY)
cdone(0, T_RUN - 1)
run = dst.actions[0]
clip(ch, run, T_RUN, 1, 13, 9, 20)  # noqa: F821
# his face while he runs, and the ducks and jumps, over the run
act = bpy.data.actions.new("chad_dodge")
ad = ch.animation_data
old, ad.action = ad.action, act
ax = json.loads((CUT / "chadbjorn-side/pieces/axes.json").read_text())
xw = {}
pass_t = lambda x: T_RUN + (X0 - 1.1 - x) / V  # noqa: E731
GX = {n: OB[n].location.x for n in ("W3", "W6", "W2")}
TP = {n: int(pass_t(x)) for n, x in GX.items()}
print("CHAD passes", GX, TP, "Hilda", pass_t(OB["Hilda_side.rig"].location.x))
for t, sp, hd_, e, b, m in ((0, -14, 8, 3, 2, 2), (TP["W3"] - 7 - T_RUN, -16, 8, 3, 2, 3), (TP["W3"] - 3 - T_RUN, -52, 30, 1, 2, 3), (TP["W3"] + 2 - T_RUN, -50, 30, 1, 2, 3),
                            (TP["W6"] - T_RUN + 1, -10, 10, 3, 2, 2), (TP["W2"] - T_RUN - 2, 8, 6, 3, 2, 2), (TP["W2"] - T_RUN + 8, -14, 8, 3, 2, 2),
                            (TP["W2"] - T_RUN + 22, -14, 6, 0, 2, 4), (TP["W2"] - T_RUN + 34, -16, 6, 3, 2, 3)):
    for bn, a in (("spine", sp), ("head", hd_)):
        i_, sg = ax[bn]
        ch.pose.bones[bn].rotation_euler[i_] = math.radians(a) * sg
        ch.pose.bones[bn].keyframe_insert("rotation_euler", index=i_, frame=t + 1)
    for p, v in (("eyes", e), ("brows", b), ("mouth", m)):
        ch.pose.bones["head"][p] = v
        ch.pose.bones["head"].keyframe_insert(f'["{p}"]', frame=t + 1)
ad.action = old
clip(ch, act, T_RUN, 1, END_T - T_RUN)  # noqa: F821
CHX = {}
for t in range(0, END_T + 1):
    if t < T_PUSH:
        loc, rot = (0, 0, -80), 0
        x = X0
    else:
        u = smooth((t - T_PUSH) / (T_STAND - T_PUSH)) if t < T_STAND else 1  # noqa: F821
        x = X0 - 1.1 * u
        if t >= T_RUN:
            x -= V * (t - T_RUN)
        z = Z0 * (1 - u) + 0.15 * u + 0.35 * math.sin(u * math.pi)
        if t > T_RUN:
            z += (-0.40) * smooth((t - T_RUN) / 20) + 0.38 * smooth((t - T_HIL + 18) / 16)  # up the lane between the two  # noqa: F821
        j = t - (TP["W2"] - 6)
        if 0 <= j <= 14:
            z += 0.75 * math.sin(j / 14 * math.pi)
        if T_STAND + 18 <= t < T_STAND + 26:
            z += 0.16 * math.sin((t - T_STAND - 18) / 8 * math.pi)
        loc, rot = (x, -0.5, z), ROT0 * (1 - u)
    CHX[t] = x
    key_loc(ch, t, loc)  # noqa: F821
    ch.rotation_euler = (0, rot, 0)
    ch.keyframe_insert("rotation_euler", frame=F0 + t)
finish(ch)  # noqa: F821
at_ = lambda x: next(t for t in range(T_RUN, END_T) if CHX[t] <= x)  # noqa: E731
TP = {n: at_(x) for n, x in GX.items()}
assert T_HIL == at_(47.0)
print("CHAD now", TP, T_HIL)

# ------------------------------------------------------------------ camera
XS = {}
for t in range(0, END_T + 1):
    if t < T_RUN - 14:
        x, z, o = lerp_keys([(0, CAM9.x, CAM9.z, ORTHO9), (T_PUSH - 4, CAM9.x, CAM9.z, ORTHO9), (T_PUSH + 4, 55.3, 1.85, 6.6), (T_RUN - 14, 55.2, 1.75, 6.5)], t)  # noqa: F821
    else:                                         # follows him, the goblins ahead; stops on Hilda and lets him go
        q = smooth((t - T_RUN + 14) / 16)  # noqa: F821
        w = smooth((t - T_HIL + 34) / 22)  # noqa: F821
        z, o = 1.75 + 0.15 * q - 0.22 * w, 6.5 + 1.5 * q + 0.7 * w
        want = CHX[t] - 1.3
        x = 55.2 + (max(want, 46.3) - 55.2) * q
        if want < 46.3 + 1.6:                     # eases to a stop
            v = (46.3 + 1.6 - want) / 3.2
            x = 46.3 + 1.6 * (1 - min(v, 1)) ** 2
    XS[t] = x
for t in range(0, END_T + 1):
    near = [XS[max(0, min(END_T, t + d))] for d in range(-3, 4)] if t > 4 else [XS[t]]
    x = sum(near) / len(near)
    if t < T_RUN - 14:
        _, z, o = lerp_keys([(0, CAM9.x, CAM9.z, ORTHO9), (T_PUSH - 4, CAM9.x, CAM9.z, ORTHO9), (T_PUSH + 4, 55.3, 1.85, 6.6), (T_RUN - 14, 55.2, 1.75, 6.5)], t)  # noqa: F821
    else:
        q = smooth((t - T_RUN + 14) / 16)  # noqa: F821
        w = smooth((t - T_HIL + 34) / 22)  # noqa: F821
        z, o = 1.75 + 0.15 * q - 0.22 * w, 6.5 + 1.5 * q + 0.7 * w
    key_loc(cam, t, (x, -20, z))  # noqa: F821
    cam.data.ortho_scale = o
    cam.data.keyframe_insert("ortho_scale", frame=F0 + t)
    for n, at in LAYERS.items():
        key_loc(OB[n], t, (at.x + (x - CAM9.x) * OB[n]["follow"], at.y, at.z))  # noqa: F821
for ob in (cam, cam.data, *(OB[n] for n in LAYERS)):
    finish(ob)  # noqa: F821

# ------------------------------------------------------------------ the goblins: turn on him, strike as he passes, look after him
GST, GLU = ((16, -18, 0), (-16, -14, 14)), ((46, -40, 0), (-36, -10, 26))
for name, seen, kind in (("W3", T_STAND + 20, "axe"), ("W6", T_STAND + 24, "grab"), ("W2", T_STAND + 27, "sword")):
    rg = OB[name]
    gs = abs(rg.scale.z)
    T = TP[name]
    at = rg.location.copy()
    rg.scale = (gs, gs, gs)
    gk, gdone = poser(rg, "goblin", f"{name}_chad")  # noqa: F821

    def gp(t, near, far_, spine=0, head=0, legs=GST, ear=0, **f):
        gk(max(1, t), (*near, *legs[0]), (*far_, *legs[1]), spine=spine, neck=0, head=head, **{"ear.R": ear, "ear.L": ear}, props=face(f))

    gp(1, (50, 60, -30), (50, 80, 0), 6, 16, eyes=3, brows=2, mouth=4, nh=4, fh=1)
    gp(seen - 3, (50, 60, -30), (50, 80, 0), 4, 8, eyes=4, brows=4, mouth=4, ear=-14)
    gp(seen, (60, 60, -30), (40, 70, 0), 0, 4, eyes=3, brows=2, mouth=4, ear=20)                  # sees him: on his feet!
    gp(seen + 6, (70, 60, -20), (40, 70, 0), -6, 6, eyes=4, brows=4, mouth=1, ear=-6)
    if kind == "grab":
        gp(T - 8, (40, 60, -20), (90, 20, 0), 0, 4, GLU, mouth=2, fh=0)
        gp(T - 4, (60, 20, -20), (84, 4, 0), -22, 14, GLU, eyes=4, brows=4, mouth=2)
        gp(T, (30, 20, -10), (40, 10, 0), -56, 40, GLU, ear=26, mouth=2)                           # lunges: nothing there
        gp(T + 5, (30, 20, -10), (30, 10, 0), -60, 44, GLU, eyes=3, brows=2, mouth=4)
    else:
        gp(T - 9, (140, 40, 10), (30, 60, 0), 14, 6, GST, mouth=2, ear=-16)
        gp(T - 5, (146, 44, 14), (30, 60, 0), 16, 4, GST)
        gp(T - 1, (100, 10, -40), (0, 50, 0), -18, 12, GLU, ear=24, mouth=2)
        gp(T + 2, (60 if kind == "sword" else 84, 6, -44), (-10, 50, 0), -28, 18, GLU, ear=18)
        gp(T + 6, (50, 10, -40), (-10, 50, 0), -26, 16, GLU, eyes=3, brows=2, mouth=4)
    gp(T + 11, (60, 50, -20), (40, 60, 0), 0, 4, GST, eyes=3, brows=2, mouth=4)                    # turned round: what?
    gp(T + 16, (70, 60, -20), (40, 60, 0), -4, 8, GST, eyes=4, brows=4, mouth=2)
    for n, t in enumerate(range(T + 22, END_T, 6)):
        gp(t, (100 if n % 2 else 70, 50, -20), (40, 60, 0), 4 if n % 2 else -4, 8 if n % 2 else 2, GST, ear=12 - 20 * (n % 2), eyes=4, brows=4, mouth=2 if n % 2 else 3)
    gdone(0, END_T)
    for t in range(0, END_T + 1):
        right = seen <= t < T + 9                 # faces him coming, then spins after him
        s = -gs if not right else gs
        rg.scale = (s, gs, gs)
        rg.keyframe_insert("scale", frame=F0 + t)
        k = t - T
        dx = 0.40 * (smooth((k + 5) / 5) if -5 <= k < 0 else 1 if 0 <= k < 8 else 0.4 if k >= 8 else 0)  # noqa: F821
        hop = 0.14 * math.sin(min(max((t - seen) / 6, 0), 1) * math.pi) + 0.12 * math.sin(min(max((k - 8) / 6, 0), 1) * math.pi)
        key_loc(rg, t, (at.x + dx, at.y, at.z + hop))  # noqa: F821
    finish(rg)  # noqa: F821
    if kind != "axe":
        S, seen_, T_ = (lambda d, right: d if not right else 180 - d), seen, T
        if kind == "sword":
            K = [(0, 125), (seen, 110), (T - 9, 62), (T - 5, 55), (T - 1, 150), (T + 2, 190), (T + 6, 192), (T + 11, 110), (END_T, 100)]
        else:
            K = [(0, 108), (seen, 105), (T - 8, 120), (T, 200), (T + 5, 205), (T + 11, 112), (END_T, 104)]
        sword(f"{name}.sword", rg, lambda t, K=K, a=seen, b=T + 9: (lambda d: 180 - d if a <= t < b else d)(lerp1(K, t)))  # noqa: F821

# ------------------------------------------------------------------ Hilda waves, sees he won't stop; she and Kramus hop apart, he runs between
hil = OB["Hilda_side.rig"]
hs = abs(hil.scale.z)
HAT, STEP = hil.location.copy(), (((-30, -10, 10), (34, -30, 2)), ((30, -50, 10), (-16, -20, 14)))
hk, hdone = poser(hil, "hilda", "hilda_side_by")  # noqa: F821
hpose(1, (4, 30, 0), (98, 10, 0), -12, 12, WIDE, eyes=0, brows=0, mouth=5, nh=1, fh=0)  # noqa: F821
hpose(T_STAND, (4, 30, 0), (70, 40, 0), -6, 8, WIDE, eyes=0, brows=0, mouth=1)  # noqa: F821
hpose(T_PART - 16, (4, 30, 0), (60, 60, 0), -2, 4, WIDE, mouth=4)  # noqa: F821
hpose(T_PART - 10, (10, 30, 0), (120, 20, 0), -4, 8, WIDE, eyes=1, brows=1, mouth=2)          # waves him on  # noqa: F821
hpose(T_PART - 6, (10, 30, 0), (70, 30, 0), -2, 8, WIDE)  # noqa: F821
hpose(T_PART - 3, (10, 30, 0), (124, 20, 0), 8, 4, WIDE, eyes=3, brows=2, mouth=4)            # he's not slowing down!  # noqa: F821
hpose(T_PART + 1, (20, 40, 0), (110, 40, 0), 10, 4, STEP[0], eyes=3, brows=2, mouth=2)        # two hops, out of the way  # noqa: F821
hpose(T_PART + 6, (4, 30, 0), (60, 50, 0), 6, 6, STEP[1])  # noqa: F821
hpose(T_PART + 12, (10, 30, 0), (30, 70, 0), 12, -4, WIDE, eyes=2, brows=2, mouth=3)          # pulls in her belly  # noqa: F821
hpose(T_HIL + 3, (14, 30, 0), (40, 60, 0), 16, -8, WIDE, eyes=2, brows=2, mouth=3)            # whoosh  # noqa: F821
hpose(T_HIL + 9, (4, 30, 0), (30, 60, 0), -4, 6, WIDE, eyes=3, brows=2, mouth=4)  # noqa: F821
for n, t in enumerate(range(T_HIL + 18, END_T, 8)):
    hpose(t, (10 + 6 * (n % 2), 30, 0), (30, 60, 0), 2 - 4 * (n % 2), 6, WIDE, eyes=0, brows=0, mouth=1)  # noqa: F821
hdone(0, END_T)
hop2 = lambda t, h: h * abs(math.sin(min(max((t - T_PART) / 12, 0), 1) * 2 * math.pi))  # noqa: E731
for t in range(0, END_T + 1):
    u = lane(t)
    key_loc(hil, t, (HAT.x + 0.75 * u, HAT.y - 1.35 * u, HAT.z - 0.45 * u + hop2(t, 0.16)))  # noqa: F821
    hil.scale = (hs, hs, hs)
    hil.keyframe_insert("scale", frame=F0 + t)
finish(hil)  # noqa: F821
pan = OB["pan"]
pan.animation_data_clear()
hand_mesh = OB["hilda_side.hand.R.fist"]
for t in range(0, END_T + 1):
    scene.frame_set(F0 + t)
    b = hil.pose.bones["hand.R"]
    p = (hil.matrix_world @ b.head).lerp(hil.matrix_world @ b.tail, 0.6)
    key_all(pan, t, (p.x, hand_mesh.matrix_world.translation.y + 0.003, p.z), 20 + 5 * math.sin(t * 0.3), 1)  # noqa: F821
finish(pan)  # noqa: F821
kra = OB["Kramus_side.rig"]
spear = kra.pose.bones["spear"]
scene.frame_set(F0)
KAT = kra.location.copy()
# the arrow and cut ride on his torso, the glow on the spear's tip
bone = lambda n: kra.matrix_world @ kra.pose.bones[n].matrix  # noqa: E731
RIDE = {n: (b, bone(b).inverted() @ OB[n].matrix_world.translation, OB[n].location.y - KAT.y, math.degrees(-OB[n].rotation_euler.y),
            (OB[n].scale.x, OB[n].scale.z)) for n, b in (("k.arrow", "spine"), ("k.cut", "spine"), ("k.glow", "spear"), ("k.rays", "spear"))}
ang = lambda n: math.degrees(math.atan2(*(lambda v: (v.z, v.x))(bone(n).to_3x3().col[1])))  # noqa: E731
ANG0 = {n: ang(n) for n in ("spine", "spear")}
kk, kdone = poser(kra, "kramus", "kramus_side_by")  # noqa: F821
KS = (((50, -40, 10), (10, -50, 30)), ((10, -50, 30), (50, -40, 10)))
for n, t in enumerate(range(1, T_PART - 3, 9)):
    kpose(t, TIRED, (20, 50, 0), -12 + 2 * (n % 2), 12 - 4 * (n % 2), 2, KNEEL, eyes=0, brows=2, mouth=4 if n % 2 else 1, nh=2, fh=0)  # noqa: F821
kpose(T_PART - 2, TIRED, (70, 50, 0), -4, 6, 1, KNEEL, eyes=3, brows=2, mouth=4, nh=2, fh=0)   # hey!  # noqa: F821
kpose(T_PART + 2, TIRED, (90, 40, 0), 4, 2, 0, KS[0], mouth=2)                                 # backs out of the way  # noqa: F821
kpose(T_PART + 7, TIRED, (70, 50, 0), 2, 4, 1, KS[1])  # noqa: F821
kpose(T_PART + 12, TIRED, (40, 70, 0), 6, -2, 0, KNEEL, mouth=3)  # noqa: F821
kpose(T_HIL + 8, TIRED, (40, 70, 0), 10, -6, 0, KNEEL, eyes=2, brows=2, mouth=3)  # noqa: F821
kpose(T_HIL + 15, TIRED, (20, 50, 0), -6, 4, 1, KNEEL, eyes=3, brows=0, mouth=4)  # noqa: F821
for n, t in enumerate(range(T_HIL + 24, END_T, 9)):
    kpose(t, TIRED, (20, 50, 0), -12 + 2 * (n % 2), 8 - 4 * (n % 2), 2, KNEEL, eyes=0, brows=0, mouth=1 if n % 2 else 4)  # noqa: F821
kdone(0, END_T)
for t in range(0, END_T + 1):
    u = lane(t)
    key_loc(kra, t, (KAT.x - 0.6 * u, KAT.y + 0.5 * u, KAT.z + 0.42 * u + hop2(t, 0.10)))  # noqa: F821
finish(kra)  # noqa: F821
for n in RIDE:
    OB[n].animation_data_clear()
for t in range(0, END_T + 1):
    scene.frame_set(F0 + t)
    for n, (b, off, dy, deg, sc) in RIDE.items():
        p = bone(b) @ off
        key_all(OB[n], t, (p.x, kra.location.y + dy, p.z), deg + (ang(b) - ANG0[b] if b == "spine" else 0), sc)  # noqa: F821
for n in RIDE:
    finish(OB[n])  # noqa: F821
# ------------------------------------------------------------------ pebbles kicked up, sweat
R = random.Random(10)
for n in range(34):
    ob = spr(f"fx.peb{n}", f"fx-pebble{1 + n % 2}", R.uniform(0.07, 0.15))  # noqa: F821
    t0 = T_RUN + int(n * 2.2)
    if t0 >= END_T:
        continue
    vx, vz, z0 = R.uniform(0.02, 0.09), R.uniform(0.05, 0.12), -0.2
    for t in range(0, END_T + 1):
        k = t - t0
        key_all(ob, t, (CHX[t0] + 0.3 + vx * k, -0.6 - 0.01 * n, z0 + vz * k - 0.011 * k * k), 25 * k, 1 if 0 <= k < 11 else 0)  # noqa: F821
    finish(ob)  # noqa: F821
for n in range(22):
    ob = spr(f"fx.sweat{n}", f"fx-sweat{1 + n % 3}", R.uniform(0.10, 0.18))  # noqa: F821
    t0 = T_STAND + 18 + n * 4
    vx, vz = R.uniform(0.01, 0.06), R.uniform(0.02, 0.07)
    for t in range(0, END_T + 1):
        k = t - t0
        x0 = CHX[min(t0, END_T)] + R.uniform(0, 0)
        key_all(ob, t, (x0 + 0.1 + vx * k, -0.9, 2.5 + vz * k - 0.006 * k * k), -20, 1 if 0 <= k < 10 else 0)  # noqa: F821
    finish(ob)  # noqa: F821

scene.frame_set(F0 + 1)
bpy.ops.wm.save_as_mainfile(filepath=str(HERE / "shot-10.blend"), compress=True)
print(f"shot 10: frames {F0 + 1}-{F0 + END_T}")
