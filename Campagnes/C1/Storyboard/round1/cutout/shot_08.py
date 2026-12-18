"""Shot 08, the last goblin crits Far Reacher. Side view: he stands over the goblin he cut in half; B (sword, green kite shield) runs in.
His eyes: crash zoom on B's grin. Side view: the big sword sweeps, B slips under it and runs him through; he staggers back, goes down
on his sword, half his strength gone.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/shot_08.py   -> shot-08.blend
    ./render_08.sh                                                                    -> render/shot-08.mp4

Opens shot-02.blend and goes on from its last picture. Times are frames into the shot; frames go on from shot 07's.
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
F0 = 1344
END_T = 176
T_POV, T_SIDE = 44, 78                 # cuts: side | his eyes | side
T_ZOOM = 56                            # the crash zoom
T_SWEEP, T_CRIT, T_OUT = 90, 99, 116   # the big sword passes; the point goes in; it comes out
POVX = 44.6
HIT_FAR_X = 48.5


def take(path, names, consts=()):
    for node in ast.parse((HERE / path).read_text()).body:
        if isinstance(node, ast.FunctionDef) and node.name in names:
            exec(compile(ast.Module([node], []), path, "exec"), globals())
        if isinstance(node, ast.Assign) and {n.id for n in ast.walk(node.targets[0]) if isinstance(n, ast.Name)} & set(consts):
            exec(compile(ast.Module([node], []), path, "exec"), globals())


take("shot_01_test.py", ("image_mat", "plane", "hold_keys"))
take("shot_02.py", ("smooth", "key_loc", "finish", "clip", "poser", "key_all", "strike_pose"), ("LIMB", "WRIST", "TWO_HANDS", "LAST_UA", "CUT_ANGLE"))
take("shot_05.py", ("spr", "empty", "lerp_keys"))
take("shot_07.py", ("lerp1", "goblin", "flash"))
sys.path.insert(0, str(CUT))
import cast  # noqa: E402
bpy.ops.wm.open_mainfile(filepath=str(HERE / "shot-02.blend"))
scene = bpy.context.scene
scene.name = "Shot 08"
OB = bpy.data.objects
scene.frame_set(scene.frame_end)
cam = scene.camera
CAM0, ORTHO0 = cam.location.copy(), cam.data.ortho_scale
print("CAM", CAM0, ORTHO0, "cut angle", CUT_ANGLE)  # noqa: F821
LAYERS = {n: OB[n].location.copy() for n in ("bg01.sky", "bg01.cliff", "bg01.front")}
gone = set()
for ob in OB:
    if ob.name.startswith(("fx.", "blood.drop", "blood.spray", "sea.", "archer", "bow.", "nock.", "shot.", "string.")) and not ob.name.startswith(("fx.weapon", "fx.shield")):
        gone |= {ob, *ob.children_recursive}
    if ob.type == "ARMATURE" and ob.name.startswith(("Goblin_side.rig", "Hilda", "Kramus", "Zug", "Chad")):
        gone |= {ob, *ob.children_recursive}
gone |= {o for o in OB if o.name.startswith("cut.chad")}
for ob in gone:
    OB.remove(ob, do_unlink=True)
scene.frame_start, scene.frame_end = F0 + 1, F0 + END_T
far = OB["FarReacher_side.rig"]
for ob in (cam, cam.data, *(OB[n] for n in LAYERS)):
    ob.animation_data_clear()
pov = lambda t: T_POV <= t < T_SIDE  # noqa: E731
SIDE = (50.0, 2.0, 8.0)
for t in range(0, END_T + 1):
    if pov(t):
        z = smooth((t - T_ZOOM) / 5) if t > T_ZOOM else 0  # noqa: F821
        cx, cz, o = POVX, 1.95 + 0.95 * z, 5.6 - 3.5 * z
        if z >= 1:
            o -= 0.012 * (t - T_ZOOM - 5)
        j = 0.05 * max(0, 1 - abs(t - T_ZOOM - 6) / 5) * (-1) ** t
        cx += j
    else:
        k = t - T_CRIT
        start = smooth(t / 30) if t < T_POV else 1  # noqa: F821
        cx, cz, o = (a + (b - a) * start for a, b in zip((CAM0.x, CAM0.z, ORTHO0), SIDE))
        if k >= 0:                     # in on the wound, and slowly out again
            q = smooth(k / 3) * (1 - smooth((t - T_OUT) / 24) if t > T_OUT else 1)  # noqa: F821
            o *= 1 - 0.20 * q
            cx += -0.5 * q
            cz += 0.15 * q
        if t > T_OUT:
            cx -= 0.55 * smooth((t - T_OUT) / 30)  # noqa: F821
        if 0 <= k < 12:
            cx += 0.17 * (1 - k / 12) * (-1) ** t
            cz += 0.09 * (1 - k / 12) * (-1) ** (t // 2)
    key_loc(cam, t, (cx, -20, cz))  # noqa: F821
    cam.data.ortho_scale = o
    cam.data.keyframe_insert("ortho_scale", frame=F0 + t)
    for n, at in LAYERS.items():
        key_loc(OB[n], t, (at.x + (cx - CAM0.x) * OB[n]["follow"], at.y, at.z))  # noqa: F821
for ob in (cam, cam.data, *(OB[n] for n in LAYERS)):
    finish(ob)  # noqa: F821

# ------------------------------------------------------------------ Far Reacher
sword = int(far.pose.bones["hand.R"]["sword"])      # (strike_pose reads it)
fk_, fdone = poser(far, "far-reacher", "far-reacher_side_crit")  # noqa: F821
FH = far.pose.bones["head"]


def fpose(f, *a, eyes=4, brows=4, mouth=3, **kw):
    strike_pose(f, *a, **kw)  # noqa: F821
    for p, v in (("eyes", eyes), ("brows", brows), ("mouth", mouth)):
        FH[p] = v
        FH.keyframe_insert(f'["{p}"]', frame=f)


LUNGE, GUARD = ((56, -62, 6), (-46, -8, 20)), ((30, -34, 2), (-30, -12, 16))
BACK_, DROP = ((20, -30, 8), (-40, -30, 30)), ((84, -92, 8), (-12, -86, 60))
A0 = CUT_ANGLE - 13  # noqa: F821
fpose(1, 6, 50, A0, -19, *LUNGE, 22, 14, neck=12, head=8, cloak=6, cloak_tip=4)
fpose(8, 8, 50, A0 + 2, -14, *LUNGE, 24, 14, neck=10, head=6, cloak=3, cloak_tip=2, mouth=3)          # gets his breath
fpose(16, 8, 50, A0, -18, *LUNGE, 24, 14, neck=12, head=8, cloak=6, cloak_tip=4, eyes=2, mouth=3)
fpose(22, 10, 52, A0 + 4, -10, *GUARD, 26, 16, neck=8, head=4, cloak=3, cloak_tip=2, eyes=3, brows=2, mouth=3)   # sees it coming
fpose(30, 40, 70, 70, -4, *GUARD, 50, 50, neck=4, head=4, cloak=-4, cloak_tip=-6)                      # up on guard
fpose(T_SIDE, 70, 66, 100, 4, *GUARD, 80, 50, neck=2, head=2, cloak=6, cloak_tip=4)
fpose(T_SWEEP - 8, 110, 50, 140, 10, *GUARD, 112, 46, neck=-2, head=-2, cloak=6, cloak_tip=8)          # winds up
fpose(T_SWEEP - 3, 116, 48, 148, 12, *GUARD, 116, 46, neck=-2, head=-4, cloak=0, cloak_tip=0, mouth=3)
fpose(T_SWEEP, 104, 14, 26, 2, *LUNGE, 90, 20, neck=8, head=2, cloak=-20, cloak_tip=-26, mouth=3)      # sweeps: over its head
fpose(T_SWEEP + 3, 100, 14, 8, -4, *LUNGE, 70, 14, neck=12, head=4, cloak=-26, cloak_tip=-34, mouth=3)
fpose(T_CRIT - 1, 96, 22, 20, -4, *LUNGE, 60, 14, neck=12, head=6, cloak=-10, cloak_tip=-14, eyes=3, brows=2, mouth=3)
fpose(T_CRIT, 80, 30, 58, 0, *BACK_, 62, 18, neck=-8, head=16, cloak=16, cloak_tip=26, eyes=3, brows=2, mouth=3)  # run through
fpose(T_CRIT + 4, 82, 32, 66, 4, *BACK_, 60, 20, neck=-12, head=20, cloak=10, cloak_tip=14, eyes=3, brows=2, mouth=3)
fpose(T_OUT - 2, 78, 34, 58, 0, *BACK_, 58, 20, neck=-8, head=14, cloak=4, cloak_tip=4, eyes=3, brows=2, mouth=3)
fpose(T_OUT + 2, 80, 44, 30, 14, *BACK_, 50, 30, neck=-12, head=20, cloak=-18, cloak_tip=-20, eyes=1, brows=2, mouth=3)      # out: reels
for n, t in enumerate(range(T_OUT + 7, T_OUT + 22, 5)):                                                 # three staggering steps back
    fpose(t, 24, 50, -44 - 6 * n, -2 - 8 * n, *((GUARD if n % 2 else ((-10, -30, 20), (30, -40, 6)))), 36, 26, neck=2 + 4 * n, head=8 - 4 * n,
          cloak=8 * (-1) ** n, cloak_tip=10 * (-1) ** n, eyes=2, brows=2, mouth=3)
fpose(T_OUT + 28, 30, 50, -74, -30, *DROP, 40, 30, neck=14, head=-6, cloak=14, cloak_tip=20, eyes=1, brows=2, mouth=3)        # down on his knee, on the sword
fpose(T_OUT + 36, 34, 46, -78, -26, *DROP, 44, 28, neck=10, head=-10, cloak=2, cloak_tip=4, eyes=2, brows=2, mouth=3)
fpose(T_OUT + 46, 34, 46, -78, -28, *DROP, 44, 28, neck=14, head=2, cloak=5, cloak_tip=6, eyes=4, brows=4, mouth=3)           # looks up
fpose(END_T, 34, 46, -78, -26, *DROP, 44, 28, neck=14, head=4, cloak=4, cloak_tip=5, eyes=4, brows=4, mouth=3)
fdone(0, END_T, True)
for t in range(0, END_T + 1):
    j = t - T_OUT
    x = HIT_FAR_X - 0.10 * (t >= T_CRIT)
    if j > 0:
        x -= 1.25 * smooth(min(j / 26, 1)) + 0.12 * math.sin(min(j, 24) * math.pi / 5) * (j < 24)  # noqa: F821
    key_loc(far, t, (x, 0, -60 if pov(t) else 0))  # noqa: F821
finish(far)  # noqa: F821

# ------------------------------------------------------------------ B, side puppet
FACE = {"eyes": ("head", "eyes"), "brows": ("head", "brows"), "mouth": ("head", "mouth"), "nh": ("hand.R", "pose"), "fh": ("hand.L", "pose")}
face = lambda f: [(*FACE[k], v) for k, v in f.items() if k in FACE]  # noqa: E731
gs = cast.scale("goblin")
BLADE = 1.45
b_, _ = goblin("B", 0, 3, 0)
gk, gdone = poser(b_, "goblin", "goblin_side_B")  # noqa: F821
GST, GLU = ((16, -18, 0), (-16, -14, 14)), ((52, -44, 0), (-40, -10, 28))
DUCK = ((84, -110, 26), (30, -110, 60))


def gpose(t, near, far_, spine=0, head=0, legs=GST, ear=0, **f):
    gk(t, (*near, *legs[0]), (*far_, *legs[1]), spine=spine, neck=0, head=head, **{"ear.R": ear, "ear.L": ear}, props=face(f))


RUN = [((44, -40, 0), (-30, -40, 20)), ((-26, -44, 20), (46, -36, 0))]
gpose(1, (70, 60, -20), (30, 70, 0), -14, 10, RUN[0], eyes=4, brows=4, mouth=1, nh=4, fh=1)
for n, t in enumerate(range(4, 36, 4)):
    gpose(t, (70 + 8 * (n % 2), 60, -20), (30, 70, 0), -14, 10, RUN[n % 2], ear=16 - 20 * (n % 2))
gpose(36, (60, 70, -20), (40, 70, 0), -8, 8, GLU, ear=-10, mouth=3)
gpose(40, (64, 66, -20), (40, 70, 0), -4, 8, GST)
gpose(T_SIDE, (50, 60, -20), (40, 70, 0), -14, 12, GST, mouth=1)
gpose(T_SWEEP - 6, (40, 70, -20), (40, 70, 0), -18, 14, GLU)
gpose(T_SWEEP - 2, (20, 50, -20), (20, 60, 0), -64, 40, DUCK, ear=-30, mouth=3)            # under the blade
gpose(T_SWEEP + 3, (10, 50, -20), (20, 60, 0), -68, 44, DUCK, ear=-34)
gpose(T_CRIT - 3, (0, 60, -20), (10, 60, 0), -44, 36, GLU, eyes=4, mouth=2)
gpose(T_CRIT, (74, 10, -30), (-30, 40, 0), -18, 14, GLU, ear=26, mouth=2)                  # up, and in
gpose(T_CRIT + 4, (78, 8, -30), (-34, 40, 0), -20, 16, GLU, ear=18)
gpose(T_OUT - 6, (78, 8, -30), (-34, 40, 0), -20, 16, GLU, eyes=1, brows=1, mouth=1)       # enjoys it
gpose(T_OUT - 1, (76, 10, -30), (-30, 40, 0), -18, 16, GLU)
gpose(T_OUT + 2, (30, 80, -20), (20, 60, 0), 14, 4, GST, ear=-20, mouth=2)                 # tears it out
for n, t in enumerate(range(T_OUT + 10, END_T, 4)):                                        # cackles, hopping
    gpose(t, (110 + 8 * (n % 2), 30, 0), (50, 60, 0), 8 if n % 2 else 2, 14 if n % 2 else 2, GST, ear=14 if n % 2 else -10, eyes=1, brows=1, mouth=2 if n % 2 else 1)
gdone(0, END_T)


def far_point(t, u, dx, dz):
    scene.frame_set(F0 + t)
    s = far.pose.bones["spine"]
    return (far.matrix_world @ s.head).lerp(far.matrix_world @ s.tail, u) + Vector((dx, 0, dz))


P = far_point(T_CRIT, 0.30, 0.20, 0)
b_.location = (51, 0.15, 0.0)
scene.frame_set(F0 + T_CRIT)
hb = b_.pose.bones["hand.R"]
hnd = (b_.matrix_world @ hb.head).lerp(b_.matrix_world @ hb.tail, 0.6)
REACH = BLADE * 0.62
dz = min(max((P.z - hnd.z) / REACH, -0.9), 0.9)
DEG = 180 - math.degrees(math.asin(dz))
BX_ = 51 + P.x + REACH * math.cos(math.asin(dz)) - hnd.x
print("CRIT", P, "deg", DEG, "x", BX_)
for t in range(0, END_T + 1):
    u = min(t / 36, 1)
    x = BX_ + 1.25 + 4.4 * (1 - u)
    if t >= T_SWEEP - 6:
        x = BX_ + 1.25 - 0.45 * smooth(min((t - T_SWEEP + 6) / 8, 1))  # noqa: F821
    if t >= T_CRIT - 4:
        x = BX_ + 0.80 * (1 - min((t - T_CRIT + 4) / 4, 1) ** 2)
    j = t - T_OUT
    hop = 0.16 * abs(math.sin(t * math.pi / 4)) if t < 36 else 0.0
    if j > 0:
        x += 0.75 * (1 - (1 - min(j / 10, 1)) ** 2)
        hop = 0.14 * abs(math.sin((j - 10) * math.pi / 8)) if j > 10 else 0
    key_loc(b_, t, (x, 0.15, -60 if pov(t) else 0.0 + hop))  # noqa: F821
finish(b_)  # noqa: F821
SW = [(0, 118), (36, 110), (T_SIDE, 130), (T_SWEEP - 6, 126), (T_SWEEP - 2, 150), (T_SWEEP + 3, 165), (T_CRIT - 3, 185), (T_CRIT, DEG), (T_OUT - 1, DEG),
      (T_OUT + 3, 120), (T_OUT + 12, 100), (END_T, 100)]
take("shot_07.py", ("sword",))          # (its name was borrowed above)
sword("B.sword", b_, lambda t: lerp1(SW, t) + (7 * (-1) ** (t // 4) if t > T_OUT + 12 else 0))  # noqa: F821

# ------------------------------------------------------------------ his eyes: B, front puppet, sword and kite shield
with bpy.data.libraries.load(str(CUT / "goblin/goblin-cutout.blend"), link=False) as (src, dst):
    dst.collections = [c for c in src.collections if c in ("Parts", "Rig")]
    dst.actions = [a for a in src.actions if a == "idle"]
fg = None
for c in dst.collections:
    scene.collection.children.link(c)
    for ob in c.all_objects:
        if ob.type == "ARMATURE":
            fg = ob
        if ob.name.split(".0")[0].endswith("-border"):
            ob.hide_render = ob.hide_viewport = True
fg.name = "B.front"
fg.show_in_front = False
fg.animation_data_clear()
fg.animation_data_create()
st = fg.animation_data.nla_tracks.new().strips.new("idle", F0 - 20, dst.actions[0])
st.repeat = 8
AXF = json.loads((CUT / "goblin/pieces/axes.json").read_text())
hd = fg.pose.bones["head"]
for t, e, b, m in ((0, 4, 3, 3), (T_ZOOM - 2, 4, 3, 1), (T_ZOOM + 4, 1, 1, 1), (T_SIDE - 6, 4, 3, 2)):
    for p, v in (("eyes", e), ("brows", b), ("mouth", m)):
        hd[p] = v
        hd.keyframe_insert(f'["{p}"]', frame=F0 + t)
for h in ("hand.R", "hand.L"):
    fg.pose.bones[h]["pose"] = 4
    fg.pose.bones[h].keyframe_insert('["pose"]', frame=F0)


def fb(bn, deg, t):
    i_, sg = AXF[bn]
    fg.pose.bones[bn].rotation_euler[i_] = math.radians(deg) * sg
    fg.pose.bones[bn].keyframe_insert("rotation_euler", index=i_, frame=F0 + t)


for n, t in enumerate(range(T_POV, T_SIDE, 5)):
    fb("upper_arm.R", -28 - 5 * (n % 2), t)
    fb("forearm.R", -75 - 12 * (n % 2), t)
    fb("head", 7 if n % 2 else -5, t)
for t in range(0, END_T + 1):
    s = 1.0 + 0.10 * min(max((t - T_POV) / 12, 0), 1) + (0.35 * max(0, (t - T_SIDE + 5) / 5) if pov(t) else 0)
    z = 0.05 * abs(math.sin(t * math.pi / 6))
    key_all(fg, t, (POVX, -4.0, 0.15 + z) if pov(t) else (0, 0, -60), 0, s)  # noqa: F821
finish(fg)  # noqa: F821
swf, shf = spr("B.front.sword", "sword", 1.5, 0.12, 0.5), spr("B.front.shield", "shield_kite", 0.95, 0.5, 0.5)  # noqa: F821
for t in range(0, END_T + 1):
    scene.frame_set(F0 + t)
    mid = lambda n: (fg.matrix_world @ fg.pose.bones[n].head).lerp(fg.matrix_world @ fg.pose.bones[n].tail, 0.5)  # noqa: E731
    r_, l_, s = mid("hand.R"), mid("hand.L"), fg.scale.z
    on = pov(t)
    key_all(swf, t, (r_.x, -4.11, r_.z) if on else (0, 0, -60), 104 + 5 * math.sin(t * 0.8), s)  # noqa: F821
    key_all(shf, t, (l_.x, -4.12, l_.z) if on else (0, 0, -60), 0, s)  # noqa: F821
finish(swf)  # noqa: F821
finish(shf)  # noqa: F821
scene.frame_set(F0 + T_ZOOM + 8)
teeth = (fg.matrix_world @ hd.head).lerp(fg.matrix_world @ hd.tail, 0.22)
g = Vector((teeth.x + 0.05, 0, teeth.z - 0.19))
flash("fx.glint", "spark", 0.26, g, 0, T_ZOOM + 8, (0.3, 0.7, 1.0, 1.2, 1.0, 0.7, 0.4), -4.6)  # noqa: F821


# ------------------------------------------------------------------ the crit
def solid(name, rgb, y):
    me = bpy.data.meshes.new(name)
    me.from_pydata([(-12, 0, -8), (12, 0, -8), (12, 0, 8), (-12, 0, 8)], [], [(0, 1, 2, 3)])
    m = bpy.data.materials.new(name)
    em = m.node_tree.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*rgb, 1)
    m.node_tree.links.new(em.outputs[0], m.node_tree.nodes["Material Output"].inputs["Surface"])
    me.materials.append(m)
    ob = bpy.data.objects.new(name, me)
    scene.collection.objects.link(ob)
    return ob, y


dark, red, white = solid("fx.dark", (0.010, 0.008, 0.010), 1.5), solid("fx.red", (0.42, 0.008, 0.012), 1.4), solid("fx.white", (1, 0.95, 0.85), -6)
for t in range(0, END_T + 1):
    k = t - T_CRIT
    for (ob, y), on in ((dark, 0 <= k < 2 or 4 <= k < 7), (red, 2 <= k < 4 or 7 <= k < 9), (white, t in (T_SIDE - 1,) or k == -1)):
        key_loc(ob, t, (50, y, 2) if on else (0, 0, -90))  # noqa: F821
for ob, _ in (dark, red, white):
    finish(ob)  # noqa: F821
flash("fx.rays", "rays", 5.6, P, 0, T_CRIT, (0.6, 0.9, 1.1, 1.2, 1.2, 1.1, 1.0, 0.9, 0.6), 1.0)  # noqa: F821
flash("fx.burst", "fx-burst", 2.0, P, 0, T_CRIT, (0.8, 1.2, 1.3, 1.2, 1.0, 0.8, 0.5), -0.6)  # noqa: F821
for n, (img, deg, w, t0) in enumerate((("blood-spray1", 150, 2.6, T_CRIT + 1), ("blood-spray2", 100, 2.2, T_CRIT + 2), ("blood-spray3", 30, 2.0, T_CRIT + 2),
                                       ("blood-spray2", -20, 2.4, T_OUT), ("blood-spray1", 50, 1.8, T_OUT + 1))):
    ob = spr(f"fx.bl{n}", img, w, 0.0, 0.0)  # noqa: F821
    for t in range(0, END_T + 1):
        k = t - t0
        key_all(ob, t, (P.x - 0.05, -0.65 - 0.01 * n, P.z), deg, (0.4, 0.7, 0.95, 1.05, 1.1, 1.1, 1.05, 0.95, 0.8, 0.5)[k] if 0 <= k < 10 else 0)  # noqa: F821
    finish(ob)  # noqa: F821
R = random.Random(8)
for n in range(34):
    ob = spr(f"fx.dr{n}", f"blood-drop{1 + n % 3}", R.uniform(0.08, 0.2))  # noqa: F821
    t0 = T_CRIT + 1 if n < 20 else T_OUT
    a, v = math.radians(R.uniform(10, 170)), R.uniform(0.05, 0.2)
    vx, vz = v * math.cos(a), v * math.sin(a) + 0.04
    for t in range(0, END_T + 1):
        k = t - t0
        key_all(ob, t, (P.x + vx * k, -0.7 - 0.01 * n, P.z + vz * k - 0.012 * k * k), math.degrees(math.atan2(vz - 0.024 * k, vx)) + 90, 1 if 0 <= k < 26 else 0)  # noqa: F821
    finish(ob)  # noqa: F821
# the wound on him, and what runs from it
torso = next(o for o in far.children_recursive if o.type == "MESH" and o.name.endswith(".torso"))
wound, wet = spr("f.wound", "blood-puddle2", 0.34), spr("f.wet", "blood-drop2", 0.14, 0.5, 0.8)  # noqa: F821
drops = [spr(f"f.drip{n}", "blood-drop1", 0.11) for n in range(3)]  # noqa: F821
pud = spr("f.puddle", "blood-puddle1", 1.5)  # noqa: F821
for t in range(0, END_T + 1):
    on = t >= T_CRIT + 4 and not pov(t)
    w = far_point(t, 0.30, 0, 0)
    d = far_point(t, 1.0, 0, 0) - far_point(t, 0, 0, 0)
    d.y = 0
    n_ = Vector((d.z, 0, -d.x)).normalized() * 0.14
    w += n_
    wy = torso.matrix_world.translation.y - 0.012
    key_all(wound, t, (w.x, wy, w.z), 75, (1.0, 1.1) if on else 0)  # noqa: F821
    key_all(wet, t, (w.x, wy - 0.001, w.z - 0.05), 0, (1.0, 1.2 + 0.02 * min(t - T_CRIT, 50)) if on else 0)  # noqa: F821
    for n, ob in enumerate(drops):
        k = (t - T_OUT - 4 - 6 * n) % 18
        z = w.z - 0.3 - 0.014 * k * k
        key_all(ob, t, (w.x + 0.05 * n, -0.3, z), 0, 1 if t > T_OUT + 4 + 6 * n and z > 0.05 else 0)  # noqa: F821
    key_all(pud, t, (HIT_FAR_X - 0.75, 0.3, 0.0), 0, 0.2 + 0.8 * smooth((t - T_OUT - 14) / 40) if t > T_OUT + 14 else 0)  # noqa: F821
for ob in (wound, wet, pud, *drops):
    finish(ob)  # noqa: F821

scene.eevee.taa_render_samples = 48
scene.frame_set(F0 + 1)
bpy.ops.wm.save_as_mainfile(filepath=str(HERE / "shot-08.blend"), compress=True)
print(f"shot 08: frames {F0 + 1}-{F0 + END_T}")
