"""Shot 09, Hilda heals Chadbjorn: weary, she lowers the pan, reaches out a hand and speaks the words; a golden light leaves it,
the camera follows it over the goblins' heads to the boy on the shingle; his hand twitches, his eyes open.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/shot_09.py   -> shot-09.blend
    ./render_09.sh                                                                    -> render/shot-09.mp4

Opens shot-07.blend (Hilda's and the goblins' last pose) and takes Chadbjorn and the archers' rock from shot-02.blend.
His faces: chad_head_ko.py. Times are frames into the shot; frames go on from shot 08's.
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
F7, F0 = 1344, 1520                    # shot 07's and shot 08's last frames
END_T = 168
T_REACH, T_GO, T_AT = 22, 58, 86       # her hand goes out; the light leaves it; it reaches him
T_EYES = 116
CX7 = 47.75


def take(path, names, consts=()):
    for node in ast.parse((HERE / path).read_text()).body:
        if isinstance(node, ast.FunctionDef) and node.name in names:
            exec(compile(ast.Module([node], []), path, "exec"), globals())
        if isinstance(node, ast.Assign) and {n.id for n in ast.walk(node.targets[0]) if isinstance(n, ast.Name)} & set(consts):
            exec(compile(ast.Module([node], []), path, "exec"), globals())


take("shot_01_test.py", ("image_mat", "plane", "hold_keys"))
take("shot_02.py", ("smooth", "key_loc", "finish", "clip", "poser", "key_all", "fade_node"), ("LIMB",))
take("shot_05.py", ("spr", "lerp_keys"))
take("shot_07.py", ("hpose", "kpose", "lerp1"), ("FACE", "WIDE", "TIRED", "PAN_W", "PAN_H", "KY", "KNEEL"))
bpy.ops.wm.open_mainfile(filepath=str(HERE / "shot-07.blend"))
scene = bpy.context.scene
scene.name = "Shot 09"
OB = bpy.data.objects
scene.frame_set(F7)
face = lambda f: [(*FACE[k], v) for k, v in f.items() if k in FACE]  # noqa: E731, F821
for ob in list(OB):
    if ob.name.startswith("fx."):
        OB.remove(ob, do_unlink=True)
# Chadbjorn, his head, the rock, as shot 02 has them in its wide view
with bpy.data.libraries.load(str(HERE / "shot-02.blend"), link=False) as (src, dst):
    dst.objects = [n for n in src.objects if n in ("Chadbjorn_side.rig", "cut.chad-head-ko", "archers.rock") or n.startswith("side.")]
for ob in dst.objects:
    if ob.name not in scene.collection.all_objects:
        scene.collection.objects.link(ob)
chad, ko, rock = OB["Chadbjorn_side.rig"], OB["cut.chad-head-ko"], OB["archers.rock"]
scene.frame_set(264 + 110)
at_chad, at_ko, at_rock = chad.location.copy(), ko.location.copy(), rock.location.copy()
rot_ko = ko.rotation_euler.y
for ob, at in ((chad, at_chad), (ko, at_ko), (rock, at_rock)):
    rot = ob.rotation_euler.copy()
    ob.animation_data_clear()
    ob.location, ob.rotation_euler = at, rot
DZ = -0.30                            # down the shingle a little, clear of the rock
for ob in (chad, ko, rock):
    ob.location.x += 1.0                 # clear of the goblins
    ob.location.z += DZ if ob is not rock else 0
print("CHAD", chad.location, ko.location, "rock", rock.location, rock.dimensions)
scene.frame_set(F7)

scene.frame_start, scene.frame_end = F0 + 1, F0 + END_T
cam = scene.camera
CAM7, ORTHO7 = cam.location.copy(), cam.data.ortho_scale
LAYERS = {n: OB[n].location.copy() for n in ("bg01.sky", "bg01.cliff", "bg01.front")}
for ob in (cam, cam.data):
    ob.animation_data_clear()
#        t, x, z, width
CAMK = [(0, CAM7.x, CAM7.z, ORTHO7), (T_REACH + 14, 47.75, 1.85, 5.6), (T_GO + 1, 47.95, 1.88, 5.3), (T_AT + 2, 55.75, 1.05, 5.8), (T_AT + 14, 55.7, 1.05, 5.6),
        (T_EYES + 8, 55.35, 0.98, 4.3), (END_T, 55.3, 0.98, 4.0)]
for t in range(0, END_T + 1):
    x, z, o = lerp_keys(CAMK, t)  # noqa: F821
    key_loc(cam, t, (x, -20, z))  # noqa: F821
    cam.data.ortho_scale = o
    cam.data.keyframe_insert("ortho_scale", frame=F0 + t)
    for n, at in LAYERS.items():
        key_loc(OB[n], t, (at.x + (x - CX7) * OB[n]["follow"], at.y, at.z))  # noqa: F821
for ob in (cam, cam.data, *(OB[n] for n in LAYERS)):
    finish(ob)  # noqa: F821

# ------------------------------------------------------------------ Hilda
hil = OB["Hilda_side.rig"]
hk, hdone = poser(hil, "hilda", "hilda_side_heal")  # noqa: F821
hpose(1, (84, 30, 0), (10, 60, 0), 2, 8, WIDE, eyes=1, brows=1, mouth=1, nh=1, fh=1)  # noqa: F821
hpose(5, (70, 34, 0), (10, 60, 0), -2, 2, WIDE, eyes=0, brows=0, mouth=5)                 # sees the boy, over there  # noqa: F821
hpose(10, (44, 30, 0), (14, 50, 0), -14, -10, WIDE, eyes=2, brows=2, mouth=4)             # weary: "half dead myself"  # noqa: F821
hpose(16, (30, 30, 0), (14, 50, 0), -18, -14, WIDE, mouth=5)  # noqa: F821
hpose(T_REACH, (20, 34, 0), (30, 60, 0), -10, 0, WIDE, eyes=0, brows=0, mouth=3)  # noqa: F821
hpose(T_REACH + 6, (14, 34, 0), (84, 34, 0), -8, 6, WIDE, eyes=4, brows=0, mouth=5, fh=0)   # the hand out, open  # noqa: F821
for n, t in enumerate(range(T_REACH + 10, T_GO - 4, 3)):                                    # the words
    hpose(t, (14, 34, 0), (88 + 2 * (n % 2), 26, 0), -8, 8 - 2 * (n % 2), WIDE, eyes=2 if n % 6 > 3 else 0, mouth=(1, 4, 5, 2)[n % 4] if n % 4 != 3 else 4)  # noqa: F821
hpose(T_GO - 4, (10, 34, 0), (70, 60, 0), 0, 8, WIDE, eyes=2, mouth=5)  # noqa: F821
hpose(T_GO, (0, 30, 0), (100, 6, 0), -14, 14, WIDE, eyes=0, mouth=4)                        # sent  # noqa: F821
hpose(T_GO + 6, (4, 30, 0), (98, 10, 0), -12, 12, WIDE, eyes=0, mouth=5)  # noqa: F821
hdone(0, END_T)
# the pan hangs in her near fist
pan = OB["pan"]
pan.animation_data_clear()
hand_mesh = OB["hilda_side.hand.R.fist"]
PANK = [(0, 76), (5, 70), (16, -20), (T_REACH + 6, -58), (T_GO - 4, -60), (T_GO, -76), (END_T, -70)]
FIST = {}
for t in range(0, END_T + 1):
    scene.frame_set(F0 + t)
    b = hil.pose.bones["hand.R"]
    p = (hil.matrix_world @ b.head).lerp(hil.matrix_world @ b.tail, 0.6)
    key_all(pan, t, (p.x, hand_mesh.matrix_world.translation.y + 0.003, p.z), lerp1(PANK, t) + 90, 1)  # noqa: F821
    b = hil.pose.bones["hand.L"]
    FIST[t] = (hil.matrix_world @ b.head).lerp(hil.matrix_world @ b.tail, 0.8)
finish(pan)  # noqa: F821

# ------------------------------------------------------------------ Kramus behind her: breathes, looks from her to the boy
kra = OB["Kramus_side.rig"]
spear = kra.pose.bones["spear"]
kk, kdone = poser(kra, "kramus", "kramus_side_watch")  # noqa: F821
for n, t in enumerate(range(1, 70, 9)):
    kpose(t, TIRED, (20, 50, 0), -12 + 2 * (n % 2), 10 - 4 * (n % 2), 2, KNEEL, eyes=0, brows=2 if n > 2 else 0, mouth=4 if n % 2 else 1, nh=2, fh=0)  # noqa: F821
kdone(0, END_T)
# the goblins turn their heads after the light as it goes over
for name, beat in (("W2", 0), ("W6", 3), ("W3", 6)):
    rg = OB[name]
    ax = json.loads((CUT / "goblin-side/pieces/axes.json").read_text())
    i_, sg = ax["head"]
    act = bpy.data.actions.new(f"{name}_look")
    ad = rg.animation_data
    tracks, old = list(ad.nla_tracks), ad.action
    ad.action = act
    hd = rg.pose.bones["head"]
    for t, a, e, m in ((1, 0, 3, 3), (T_GO, 0, 3, 3), (T_GO + 5 + beat // 2, 24, 3, 4), (T_GO + 14 + beat // 2, 34, 3, 2), (T_GO + 24, 26, 3, 4)):
        hd.rotation_euler[i_] = math.radians(a) * sg
        hd.keyframe_insert("rotation_euler", index=i_, frame=t)
        for p, v in (("eyes", e), ("brows", 2), ("mouth", m)):
            hd[p] = v
            hd.keyframe_insert(f'["{p}"]', frame=t)
    ad.action = old
    clip(rg, act, 0, 1, T_GO + 24)  # noqa: F821
    at = rg.location.copy()
    for t in range(0, END_T + 1):
        t2 = t - t % 2
        key_loc(rg, t, (at.x, at.y, at.z + 0.02 * math.sin((t2 + 4 * beat) * 0.4) + (0.10 * math.sin(min(max((t2 - T_GO - 5) / 8, 0), 1) * math.pi))))  # noqa: F821
    finish(rg)  # noqa: F821

# ------------------------------------------------------------------ Chadbjorn
axc = json.loads((CUT / "chadbjorn-side/pieces/axes.json").read_text())
TW = [(0, 0, 0, 0), (T_AT + 10, 0, 0, 0), (T_AT + 12, 0, 8, 26), (T_AT + 14, 0, 2, -8), (T_AT + 16, 0, 0, 0), (T_AT + 22, 0, 0, 0), (T_AT + 24, 3, 14, 34),
      (T_AT + 27, 0, 4, 4), (T_AT + 30, 2, 8, 18), (T_AT + 34, 0, 4, 6), (T_EYES + 16, 0, 4, 6), (T_EYES + 26, 14, 26, 10), (END_T, 14, 24, 10)]
for t in range(0, END_T + 1, 2):
    ua, fa, ha = lerp_keys(TW, t)  # noqa: F821
    for bn, a in (("upper_arm.R", ua), ("forearm.R", fa), ("hand.R", ha)):
        i_, sg = axc[bn]
        chad.pose.bones[bn].rotation_euler[i_] = math.radians(a) * sg
        chad.pose.bones[bn].keyframe_insert("rotation_euler", index=i_, frame=F0 + t)
    chad.pose.bones["hand.R"]["pose"] = 0 if t >= T_AT + 12 else 1
    chad.pose.bones["hand.R"].keyframe_insert('["pose"]', frame=F0 + t)
for t in range(0, END_T + 1):      # he breathes again
    key_loc(chad, t, chad.location)  # noqa: F821
    s = 1 + (0.025 * math.sin((t - T_AT) * 0.28) if t > T_AT + 14 else 0)
    chad.scale = (-1, 1, s)
    chad.scale = (-s, 1, 1)
    chad.keyframe_insert("scale", frame=F0 + t)
finish(chad)  # noqa: F821
W_, KOL = 1.4567, ko.location.copy()
A_KO = -math.degrees(rot_ko)
ko.hide_render = ko.hide_viewport = True
hinge = Vector((0.42, 0, 0))          # the back of the neck, from the head's middle: it lifts from there
FACES = [(0, "ko"), (T_AT + 12, "ko2"), (T_EYES, "half"), (T_EYES + 4, "ko2"), (T_EYES + 10, "half"), (T_EYES + 13, "ko2"), (T_EYES + 16, "half"), (T_EYES + 22, "open"),
         (T_EYES + 30, "ko2"), (T_EYES + 32, "open"), (T_EYES + 40, "smile")]
NOD = [(0, 0), (T_AT + 4, 0), (T_AT + 8, 2), (T_AT + 14, 0), (T_EYES - 4, 0), (T_EYES + 4, -3), (T_EYES + 14, 0), (T_EYES + 22, -8), (T_EYES + 34, -6), (END_T, -7)]
for n in ("ko", "ko2", "half", "open", "smile"):
    ob = spr(f"chad.head.{n}", f"chad-head-front-{n}", W_, 0.5, 0.5)  # noqa: F821
    for t in range(0, END_T + 1):
        now = [f for t0, f in FACES if t >= t0][-1]
        a = lerp1(NOD, t)  # noqa: F821
        r_ = math.radians(a)
        off = hinge - Vector((hinge.x * math.cos(r_), 0, hinge.x * math.sin(r_)))
        key_all(ob, t, KOL + off, A_KO + a, 1 if n == now else 0)  # noqa: F821
    finish(ob)  # noqa: F821


# ------------------------------------------------------------------ the light
def soft(name, img, w, method="BLENDED"):
    ob = spr(name, img, w, 0.5, 0.5, 0, None, method)  # noqa: F821
    m, nt = fade_node(ob)  # noqa: F821
    return ob, m, nt


def show(o, t, loc, deg, sc, al):
    ob, m, nt = o
    key_all(ob, t, loc, deg, sc if al > 0 else 0.001)  # noqa: F821
    m.inputs[1].default_value = max(al, 0)
    m.inputs[1].keyframe_insert("default_value", frame=F0 + t)


S0, S3 = FIST[T_GO], Vector((55.75, 0, 0.75))
S1, S2 = S0 + Vector((1.6, 0, 1.5)), Vector((53.6, 0, 3.7))


def path(u):
    v = 1 - u
    return S0 * v ** 3 + S1 * (3 * v * v * u) + S2 * (3 * v * u * u) + S3 * u ** 3


def light_at(t):
    return path(smooth((t - T_GO) / (T_AT - T_GO)) if t < T_AT else 1.0) if t >= T_GO else FIST[t]  # noqa: F821


glow, rays = soft("fx.glow", "glow-smooth", 1.6), soft("fx.rays", "rays", 1.8)
warm, warm2 = soft("fx.warm", "glow-smooth", 4.6, "DITHERED"), soft("fx.warm2", "glow-smooth", 3.6)
ring = soft("fx.ring", "ring", 1.6)
BODY = Vector((55.75, 0, 0.75))
for t in range(0, END_T + 1):
    p = light_at(t)
    grow = smooth((t - T_REACH - 8) / 22) if t > T_REACH + 8 else 0  # noqa: F821
    k = t - T_AT
    al = grow * (1 if k < 0 else max(0, 1 - k / 10))
    pulse = 1 + 0.10 * math.sin(t * 1.2)
    boost = 1 + 0.5 * max(0, 1 - abs(t - T_GO) / 6)
    show(glow, t, (p.x, -0.8, p.z), 0, (0.35 + 0.65 * grow) * pulse * boost, al)
    show(rays, t, (p.x, -0.81, p.z), 4 * t, (0.3 + 0.6 * grow) * pulse * boost, al * 0.9)
    wa = 0 if k < 0 else min(1, k / 6) * (1 - 0.75 * smooth(max(0, k - 24) / 30))  # noqa: F821
    show(warm, t, (BODY.x, 1.6, BODY.z + 0.1), 0, (0.9 + 0.3 * min(1, max(k, 0) / 10)) * pulse ** 0.4, 0.9 * wa)
    show(warm2, t, (BODY.x - 0.1, -0.5, BODY.z), 0, pulse ** 0.4, 0.38 * wa)
    show(ring, t, (BODY.x, -0.6, BODY.z), 0, 0.2 + 0.24 * max(k, 0), 0.9 * max(0, 1 - k / 14) if k >= 0 else 0)
for o in (glow, rays, warm, warm2, ring):
    finish(o[0])  # noqa: F821
    finish(o[2])  # noqa: F821
R = random.Random(9)
for n in range(70):                    # its trail, then what rises off him
    ob = spr(f"fx.mote{n}", "spark", R.uniform(0.10, 0.24))  # noqa: F821
    if n < 14:
        t0 = R.randint(T_REACH + 12, T_GO)
    elif n < 46:
        t0 = R.randint(T_GO, T_AT - 1)
    else:
        t0 = R.randint(T_AT, T_AT + 46)
    org = light_at(t0) if n < 46 else BODY + Vector((R.uniform(-1.6, 1.5), 0, R.uniform(-0.3, 0.4)))
    vx, vz, life = R.uniform(-0.02, 0.02), R.uniform(-0.012, 0.02) if n < 46 else R.uniform(0.012, 0.035), R.randint(14, 28)
    org = org + Vector((R.uniform(-0.15, 0.15), 0, R.uniform(-0.15, 0.15)))
    for t in range(0, END_T + 1):
        k = t - t0
        key_all(ob, t, (org.x + vx * k, -0.9 - 0.01 * n, org.z + vz * k), 8 * k, (1 - k / life) * (0.75 + 0.25 * math.sin(k * 1.4)) if 0 <= k < life else 0)  # noqa: F821
    finish(ob)  # noqa: F821

scene.frame_set(F0 + 1)
bpy.ops.wm.save_as_mainfile(filepath=str(HERE / "shot-09.blend"), compress=True)
print(f"shot 09: frames {F0 + 1}-{F0 + END_T}")
