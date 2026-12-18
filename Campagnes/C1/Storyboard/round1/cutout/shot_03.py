"""Shot 03, side view, up at the top of the sea rock: only Zug at first, bow drawn. A goblin's head comes up from below the
frame: the first arrow misses (it ducks), the second goes through its head and it drops. The other comes up, leaps and
shoves Zug back to the steep left edge; he windmills, gets a second shove and falls; the camera goes down with him to the
water, pulling back to show the whole rock.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/shot_03.py   -> shot-03.blend
    ./render_03.sh                                                                    -> render/shot-03.mp4

Opens shot-02.blend (run shot_02.py first if it changed), keeps the set, Zug, Hilda and Kramus, and goes on after its last
frame: times are frames into this shot (0 = shot 02's last). Helpers are read out of shot_01_test.py and shot_02.py.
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
sys.path.insert(0, str(CUT))
import cast  # noqa: E402

BLEND = HERE / "shot-03.blend"
END_T = 182
CAM, ORTHO = (38.8, 6.55), 11.8         # up at the top: Zug full height, the goblins come in from below
CAM2, ORTHO2 = (36.6, 1.9), 19.5        # where the camera ends, down with Zug's fall: the waves and the whole rock
T_A = 30                                # first arrow leaves
T_B, HIT_B = 68, 71                     # second arrow leaves, goes through the head
T_LEAP, T_PUSH = 94, 102                # the other goblin leaps, hits Zug
T_EDGE, T_PUSH2, T_FALL = 110, 124, 130  # he reaches the edge; second shove; feet off the rock
ZUG_EDGE = 35.75                        # where he windmills (x)
PATH = [(44.5, -2.4), (43.9, -1.3), (43.2, -0.2), (42.2, 1.0), (41.4, 2.05), (40.6, 3.0), (39.9, 3.65), (39.2, 4.0), (38.5, 4.15)]
# goblins: (frame, how far along PATH (0-1)); straight between. The leader ducks from the first arrow
CLIMB1 = [(0, 0.06), (8, 0.14), (T_A - 4, 0.54), (T_A, 0.54), (T_A + 3, 0.45), (T_A + 10, 0.45), (HIT_B, 0.70)]
CLIMB2 = [(0, 0.0), (T_A + 10, 0.0), (HIT_B - 8, 0.34), (HIT_B, 0.44), (T_LEAP, 0.80)]
G = 0.030                               # fall, units per frame per frame


def take(path, names, consts=()):
    """Define these functions and constants of another shot's script here."""
    for node in ast.parse((HERE / path).read_text()).body:
        if isinstance(node, ast.FunctionDef) and node.name in names:
            exec(compile(ast.Module([node], []), path, "exec"), globals())
        if isinstance(node, ast.Assign) and {n.id for n in ast.walk(node.targets[0]) if isinstance(n, ast.Name)} & set(consts):
            exec(compile(ast.Module([node], []), path, "exec"), globals())


take("shot_01_test.py", ("image_mat", "plane", "hold_keys"))
take("shot_02.py", ("smooth", "key_loc", "finish", "clip", "puppet", "poser", "sprite", "key_all", "key_line", "fade_node"),
     ("WAVES", "CRASHES", "SPLASH", "LIMB", "ROCK_Z", "ROCK_H", "LIP", "F0"))
SHOT2_F0 = F0  # noqa: F821
bpy.ops.wm.open_mainfile(filepath=str(HERE / "shot-02.blend"))
scene = bpy.context.scene
F0 = scene.frame_end
scene.name = "Shot 03"
scene.frame_start, scene.frame_end = F0 + 1, F0 + END_T
scene.frame_set(F0)
scene.eevee.taa_render_samples = 16
lip = ROCK_Z + ROCK_H * LIP  # noqa: F821

# ------------------------------------------------------------------ the set: shot 02's effects, goblins and fighters go
gone = []
for ob in bpy.data.objects:
    if ob.type == "ARMATURE" and ("oblin" in ob.name or ob.name.startswith(("Chad", "FarReacher"))):
        gone += [ob, *ob.children_recursive]
    elif ob.name.startswith(("fx.", "blood.", "cut.")):
        gone.append(ob)
for ob in set(gone):
    bpy.data.objects.remove(ob, do_unlink=True)
zug, hil, kra = (bpy.data.objects[f"{n}_side.rig"] for n in ("Zug", "Hilda", "Kramus"))
zs, gs = zug.scale.x, cast.scale("goblin")
kra.animation_data.nla_tracks[-1].strips[0].repeat += 12  # goes on puffing

cam = scene.camera
scene.frame_set(SHOT2_F0)
CAM_X0 = cam.location.x


def shot_cam(t):
    q = smooth((t - T_PUSH2 - 1) / 28)  # noqa: F821
    return CAM[0] + (CAM2[0] - CAM[0]) * q, CAM[1] + (CAM2[1] - CAM[1]) * q, ORTHO + (ORTHO2 - ORTHO) * q


bases = {}
for n in ("bg01.sky", "bg01.cliff", "bg01.front"):
    bases[n] = bpy.data.objects[n].location.x
for t in range(1, END_T + 1):
    sx = 0.0
    for t0, amp in ((T_PUSH, 0.06), (T_PUSH2, 0.06)):
        if t0 <= t < t0 + 5:
            sx = amp * (t0 + 5 - t) / 5 * (-1) ** t
    cx, cz, co = shot_cam(t)
    key_loc(cam, t, (cx + sx, -20, cz))
    cam.data.ortho_scale = co
    cam.data.keyframe_insert("ortho_scale", frame=F0 + t)
    for n, x in bases.items():
        ob = bpy.data.objects[n]
        key_loc(ob, t, (x + (cx - CAM_X0) * ob["follow"], 0, 0.5 if n == "bg01.sky" else 0))
    for n, (_, z, y, k, follow, (ax, az), period, ph) in enumerate(WAVES):  # noqa: F821
        a = 2 * math.pi * ((t - t % 2) / period + ph)
        key_loc(bpy.data.objects[f"sea.wave{n}"], t, ((cx - CAM_X0) * follow + ax * math.sin(a), 0, az * math.cos(a)))
    for n, (x, z, w, t0, period) in enumerate(CRASHES):  # noqa: F821
        ob = bpy.data.objects[f"sea.crash{n}"]
        k = ((t + 30 - t0) % period) // 2
        ax, az, al = SPLASH[k] if k < len(SPLASH) else (0.01, 0.01, 0)  # noqa: F821
        ob.scale = (ax, 1, az)
        ob.keyframe_insert("scale", frame=F0 + t)
        nt = ob.data.materials[0].node_tree
        m = next(nd for nd in nt.nodes if nd.bl_idname == "ShaderNodeMath")
        m.inputs[1].default_value = al
        m.inputs[1].keyframe_insert("default_value", frame=F0 + t)
        if t == END_T:
            finish(ob)
            finish(nt)
for ob in (cam, cam.data, *(bpy.data.objects[n] for n in bases), *(bpy.data.objects[f"sea.wave{n}"] for n in range(len(WAVES)))):  # noqa: F821
    finish(ob)


def along(u):
    seg = [math.dist(a, b) for a, b in zip(PATH, PATH[1:])]
    d = u * sum(seg)
    for (a, b), s in zip(zip(PATH, PATH[1:]), seg):
        if d <= s:
            return Vector((a[0] + (b[0] - a[0]) * d / s, 0, a[1] + (b[1] - a[1]) * d / s))
        d -= s
    return Vector((PATH[-1][0], 0, PATH[-1][1]))


def ramp(keys, t):
    for (t0, v0), (t1, v1) in zip(keys, keys[1:]):
        if t <= t1:
            return v0 + (v1 - v0) * max(0, t - t0) / (t1 - t0)
    return keys[-1][1]


# ------------------------------------------------------------------ the goblins
def climber(name, hat):
    rg, _ = puppet("goblin")  # noqa: F821
    rg.name = name
    rg.scale = (-gs, gs, gs)  # faces left, up the slope
    rg.pose.bones["head"]["hat"] = hat
    rg.pose.bones["hand.R"]["weapon"] = 0  # blades in their belts: both hands on the rock
    rg.pose.bones["hand.L"]["shield"] = 0
    key, done = poser(rg, "goblin", f"{name}_climb")  # noqa: F821
    hi, lo = (150, 22, 0), (88, 70, 0)               # a hand reaching, a hand pulling
    up, dn = (104, -118, 14), (22, -40, 10)          # a knee up, a leg pushing
    f_ = (("head", "eyes", 4), ("head", "brows", 4), ("head", "mouth", 3), ("hand.R", "pose", 4), ("hand.L", "pose", 1))
    for f, (a, b, c, d, sp) in ((1, (hi, up, lo, dn, -20)), (4, ((120, 48, 0), (70, -90, 10), (120, 48, 0), (60, -80, 10), -28)),
                                (7, (lo, dn, hi, up, -20)), (10, ((120, 48, 0), (60, -80, 10), (120, 48, 0), (70, -90, 10), -28)),
                                (13, (hi, up, lo, dn, -20))):
        key(f, (*a, *b), (*c, *d), spine=sp, neck=10, head=18, props=f_, **{"ear.R": 10 if f in (4, 10) else -8, "ear.L": 8 if f in (4, 10) else -6})
    done(0, 13)
    st = rg.animation_data.nla_tracks[-1].strips[0]
    st.repeat = 12
    return rg


g1, g2 = climber("shot03.g1", 0), climber("shot03.g2", 2)  # W4 (sword), W5 (axe, red beanie)
g2.animation_data.nla_tracks[-1].strips[0].frame_start -= 5  # out of step
for rg, keys, y in ((g1, CLIMB1, -0.45), (g2, CLIMB2, -0.6)):
    for t in range(0, END_T + 1):
        t2 = t - t % 2
        p = along(ramp(keys, t2))
        key_loc(rg, t, (p.x, y, p.z))

# the first one: the arrow through the head; stiffens, topples back off the slope, rolls into the sea
k1, d1 = poser(g1, "goblin", "goblin_side_headshot")  # noqa: F821
dead = (("head", "eyes", 0), ("head", "brows", 2), ("head", "mouth", 4), ("hand.R", "pose", 0), ("hand.L", "pose", 0))
out = (("head", "eyes", 2), ("head", "brows", 0), ("head", "mouth", 4))
k1(1, (150, 30, 0, 80, -90, 10), (120, 40, 0, 22, -40, 10), spine=8, neck=12, head=30, props=dead, **{"ear.R": -30, "ear.L": -30})
k1(3, (165, 10, 0, 60, -70, 10), (150, 20, 0, 20, -36, 10), spine=16, neck=14, head=34, **{"ear.R": -36, "ear.L": -34})
k1(9, (160, 8, 10, 46, -50, 0), (148, 14, 0, 18, -30, 0), spine=20, neck=10, head=24, props=out, **{"ear.R": -10, "ear.L": -10})
k1(17, (140, 30, 10, 60, -40, 0), (170, 20, 0, 10, -60, 0), spine=10, neck=10, head=10, **{"ear.R": 24, "ear.L": 20})
k1(27, (175, 20, 10, 20, -70, 0), (120, 50, 0, 70, -50, 0), spine=-6, neck=0, head=-10, **{"ear.R": -20, "ear.L": -24})
d1(HIT_B, 60)
p0 = along(ramp(CLIMB1, HIT_B))
T_LET = HIT_B + 7                         # lets go
OFF1 = Vector((0.35, 0, 1.25))            # feet to the middle of his body
for t in range(HIT_B, END_T + 1):
    tip = math.radians(26) * smooth((t - HIT_B) / 7)
    if t < T_LET:
        pos, a = p0, tip
    else:
        k = t - t % 2 - T_LET
        c0 = p0 + Vector((OFF1.x * math.cos(tip) + OFF1.z * math.sin(tip), 0, -OFF1.x * math.sin(tip) + OFF1.z * math.cos(tip)))
        c = c0 + Vector((0.135 * k, 0, 0.02 * k - 0.5 * G * k * k))
        a = math.radians(26) + 0.13 * k
        pos = c - Vector((OFF1.x * math.cos(a) + OFF1.z * math.sin(a), 0, -OFF1.x * math.sin(a) + OFF1.z * math.cos(a)))
        if c.z < -5.5:
            pos = Vector((0, 0, -90))
        elif c.z < -2.6 and "SPLASH1" not in globals():
            SPLASH1 = (t, c.x)
    g1.rotation_euler = (0, a, 0)
    g1.keyframe_insert("rotation_euler", frame=F0 + t)
    key_loc(g1, t, (pos.x, -0.5, pos.z))
g1.rotation_euler = (0, 0, 0)
g1.keyframe_insert("rotation_euler", frame=F0)
finish(g1)

# the second: leaps from the edge, both palms into Zug, lands on top, runs at him again, shoves, then crows
k2, d2 = poser(g2, "goblin", "goblin_side_shove")  # noqa: F821
mad = (("head", "eyes", 4), ("head", "brows", 4), ("head", "mouth", 2), ("hand.R", "pose", 0), ("hand.L", "pose", 0))
grin = (("head", "eyes", 1), ("head", "brows", 1), ("head", "mouth", 1))
laugh = (("head", "eyes", 1), ("head", "brows", 1), ("head", "mouth", 4), ("hand.R", "pose", 4), ("hand.L", "pose", 1))
crouch = ((70, -120, 40), (40, -110, 40))
air = ((62, -60, -10), (-30, -50, -20))
land = ((60, -90, 30), (10, -70, 30))
stand = ((10, -14, 4), (-12, -12, 12))
K2 = T_LEAP - 4 - 1
k2(1, (40, 70, 0, *crouch[0]), (30, 70, 0, *crouch[1]), spine=-34, neck=16, head=14, props=mad, **{"ear.R": 20, "ear.L": 18})
k2(T_LEAP - K2, (70, 50, 0, *air[0]), (80, 40, 0, *air[1]), spine=-14, neck=12, head=10, **{"ear.R": -30, "ear.L": -26})
k2(T_PUSH - K2 - 2, (88, 30, 20, *air[0]), (92, 26, 20, *air[1]), spine=-18, neck=12, head=8)
k2(T_PUSH - K2, (90, 4, 40, *air[0]), (94, 2, 40, *air[1]), spine=-26, neck=14, head=12, **{"ear.R": 24, "ear.L": 20})
k2(T_PUSH - K2 + 6, (60, 40, 10, *land[0]), (66, 34, 10, *land[1]), spine=-24, neck=12, head=10, **{"ear.R": 8, "ear.L": 8})
k2(T_PUSH - K2 + 12, (30, 60, 0, *stand[0]), (30, 60, 0, *stand[1]), spine=-12, neck=8, head=8, props=grin)
k2(T_PUSH2 - K2 - 6, (20, 100, 0, 30, -40, 10), (24, 100, 0, -20, -30, 20), spine=-4, neck=6, head=6, props=mad)
k2(T_PUSH2 - K2, (88, 6, 40, 46, -40, -4), (92, 4, 40, -34, -16, 16), spine=-30, neck=14, head=14, **{"ear.R": 20, "ear.L": 18})
k2(T_PUSH2 - K2 + 8, (70, 30, 10, 30, -34, 4), (72, 30, 10, -22, -16, 14), spine=-30, neck=0, head=-14, props=grin)  # looks over
for n, f in enumerate(range(T_PUSH2 - K2 + 22, END_T - K2, 5)):      # crows, fists pumping
    hi_ = n % 2 == 0
    k2(f, (118 if hi_ else 90, 40 if hi_ else 75, 0, *(stand[0] if hi_ else land[0])),
       (128 if hi_ else 98, 36 if hi_ else 70, 0, *(stand[1] if hi_ else land[1])), spine=6 if hi_ else -8, neck=6, head=20 if hi_ else 4,
       props=laugh, **{"ear.R": -24 if hi_ else 16, "ear.L": -20 if hi_ else 14})
d2(T_LEAP - 4, END_T - K2)
pl = along(CLIMB2[-1][1])
G2X = [(T_PUSH, 39.35), (T_PUSH + 4, 39.0), (T_PUSH + 12, 38.8), (T_PUSH2 - 6, 38.2), (T_PUSH2, 37.0), (T_PUSH2 + 6, 36.75), (END_T, 36.75)]
for t in range(T_LEAP - 4, END_T + 1):
    if t < T_LEAP:
        pos = pl
    elif t < T_PUSH:
        u = (t - T_LEAP) / (T_PUSH - T_LEAP)
        pos = Vector((pl.x + (G2X[0][1] - pl.x) * u, 0, pl.z + (lip + 0.55 - pl.z) * u + 0.8 * math.sin(math.pi * u)))
    else:
        u = min((t - T_PUSH) / 5, 1)
        pos = Vector((ramp(G2X, t - t % 2 if t > T_PUSH + 6 else t), 0, lip + 0.55 * (1 - u * u)))
    key_loc(g2, t, (pos.x, -0.4, pos.z))
finish(g2)

# their blades through their belts
for rg, img, px, deg in ((g1, "weapon_sword", 0.16, -62), (g2, "weapon_axe", 0.14, -66)):
    path = CUT / "goblin-side/pieces" / f"{img}.png"
    im_ = bpy.data.images.load(str(path), check_existing=True)
    w_, h_ = im_.size[0] * 0.0015 * gs, im_.size[1] * 0.0015 * gs
    ob = plane(f"fx.belt-{img}", path, 0, 0, w_, h_, 0)  # noqa: F821
    for v in ob.data.vertices:
        v.co.x -= w_ * px
        v.co.z -= h_ / 2
    ob.data.materials[0].surface_render_method = "DITHERED"
    for t in range(0, END_T + 1):
        scene.frame_set(F0 + max(t, 1))
        hp = rg.matrix_world @ rg.pose.bones["hips"].head
        sp_ = rg.matrix_world @ rg.pose.bones["spine"].tail - rg.matrix_world @ rg.pose.bones["spine"].head
        lean = math.degrees(math.atan2(sp_.z, sp_.x)) - 90          # how far his back is tipped
        up_ = Vector((sp_.x, 0, sp_.z)).normalized()
        key_loc(ob, t, (hp.x + 0.10 * up_.x + 0.08, rg.location.y - 0.03, hp.z + 0.10 * up_.z))  # noqa: F821
        ob.rotation_euler = (0, -math.radians(deg + lean), 0)
        ob.keyframe_insert("rotation_euler", frame=F0 + t)
    finish(ob)  # noqa: F821

# ------------------------------------------------------------------ Zug
ZX = 38.3 - 0.25 * zs
zk, zdone = poser(zug, "zug", "zug_side_shot03")  # noqa: F821
STAND = ((16, -8, -8), (-14, -6, 14))
keen = (("root", "bow", 9), ("hand.R", "pose", 1), ("hand.L", "pose", 1), ("head", "eyes", 4), ("head", "brows", 4), ("head", "mouth", 5))
A = {}                                    # aim (degrees) per frame, for the bow


def shoot(f, near, aim, lean, props=keen, legs=STAND):
    # bow arm: the elbow soft (not locked straight), the shoulder lifted to keep the bow hand on the aim
    zk(f, (*near, *legs[0]), (65 + (aim + 10) - lean, 22, 0, *legs[1]), root_x=0.25, props=props, spine=lean, neck=-4, head=aim * 0.45 - 6)


def drawn(aim, lean):
    """Full draw: the elbow out behind at shoulder height, the forearm folded back along it, the fist at his jaw."""
    return (-135 + 0.5 * (aim + 10) - lean, 196, 0)


def draw(f, aim, lean, full=True):
    d = aim + 10
    near = drawn(aim, lean) if full else (-30 + d - lean, 130, 0)
    shoot(f, near, aim, lean)


AIM1, AIM2 = -34, -27
draw(1, -10, 2)                          # waiting, the bow drawn toward the fight
draw(10, -11, 2)
draw(16, -18, 0)                         # a head: the bow swings down on it
draw(21, AIM1, -4)
draw(T_A - 1, AIM1 - 1, -5)
shoot(T_A, (drawn(AIM1, -3)[0] - 16, 150, 0), AIM1, -3)              # looses: the near hand flies back
shoot(T_A + 4, (drawn(AIM1, -3)[0] - 10, 135, 0), AIM1, -3)
shoot(T_A + 8, (60, 60, 0), -20, -4)
shoot(T_A + 12, (150, 60, 0), -14, 2)                    # quiver
shoot(T_A + 15, (165, 82, 0), -14, 3)
shoot(T_A + 20, (80, 24, 0), -18, -2)                    # nocks
shoot(T_A + 24, (50, 60, 0), AIM2, -3)
draw(T_A + 28, AIM2, -4, False)
draw(T_A + 31, AIM2, -4)
draw(T_B - 1, AIM2 - 1, -5)
shoot(T_B, (drawn(AIM2, -3)[0] - 16, 150, 0), AIM2, -3)
shoot(T_B + 5, (drawn(AIM2, -3)[0] - 10, 135, 0), AIM2, -3)
grim = (("head", "mouth", 1), ("head", "brows", 1), ("head", "eyes", 1))
shoot(T_B + 9, (20, 40, 0), -24, -5, props=grim)         # a smirk at the hit
shoot(T_B + 16, (150, 60, 0), -14, 2)                    # next arrow...
shoot(T_LEAP - 2, (165, 82, 0), -14, 3)
shock = (("head", "eyes", 3), ("head", "brows", 2), ("head", "mouth", 2), ("hand.R", "pose", 0))
shoot(T_LEAP + 3, (140, 60, 0), -2, 8, props=shock)      # sees it coming
BACK = ((34, -14, 10), (6, -40, 20))
free = (("root", "bow", 9), ("hand.R", "pose", 0), ("hand.L", "pose", 0))


def reel(f, near, far_, spine, head, legs, props=free):
    zk(f, (*near, *legs[0]), (*far_, *legs[1]), root_x=0.25, props=props, spine=spine, neck=4, head=head)


reel(T_PUSH, (100, 30, 0), (110, 20, 0), 30, -18, BACK)
reel(T_PUSH + 3, (80, 20, 0), (95, 10, 0), 26, -14, ((-20, -20, 0), (36, -20, 8)))
reel(T_PUSH + 6, (110, 10, 0), (70, 10, 0), 22, -8, ((32, -20, 8), (-18, -30, 4)))
for n, f in enumerate(range(T_EDGE, T_PUSH2 - 1, 3)):     # windmills on his heels
    a = 70 + n * 72
    reel(f, (a, 10, 0), (a + 150, 10, 0), 16 if n % 2 else 6, -6 if n % 2 else 6, ((20, -16, 14), (2, -14, 12)) if n % 2 else ((10, -24, 14), (-6, -22, 18)))
reel(T_PUSH2, (95, 20, 0), (110, 10, 0), 30, -20, ((46, -20, 24), (30, -20, 24)))
reel(T_FALL, (130, 10, 0), (150, 10, 0), 22, -10, ((70, -30, 10), (40, -50, 10)))
for n, f in enumerate(range(T_FALL + 4, T_FALL + 36, 4)):  # flails all the way down
    s_ = 1 if n % 2 else -1
    reel(f, (130 + 45 * s_, 20, 0), (130 - 45 * s_, 20, 0), 10, 6, ((40 + 35 * s_, -50, 0), (40 - 35 * s_, -50, 0)))
zdone(0, T_FALL + 36)

# his path: back to the edge, tips over it, down
OFFZ = Vector((0.1, 0, 1.55))
tipmax = math.radians(-38)
rotv = lambda v, a: Vector((v.x * math.cos(a) + v.z * math.sin(a), 0, -v.x * math.sin(a) + v.z * math.cos(a)))  # noqa: E731
EX = ZUG_EDGE - 0.25 * zs
SPLASH2 = None
for t in range(1, END_T + 1):
    a = 0.0
    if t < T_PUSH:
        pos = Vector((ZX, 0, lip))
    elif t < T_PUSH2:
        u = min((t - T_PUSH) / (T_EDGE - T_PUSH), 1)
        pos = Vector((ZX + (EX - ZX) * (1 - (1 - u) ** 2), 0, lip))
        if t >= T_EDGE:
            a = math.radians(-5 - 6 * math.sin((t - T_EDGE) * 0.8))
    elif t < T_FALL:
        u = (t - T_PUSH2) / (T_FALL - T_PUSH2)
        a = math.radians(-11) + (tipmax - math.radians(-11)) * u * u
        pos = Vector((EX - 0.35 * u, 0, lip + 0.05 * u))
    else:
        k = t - T_FALL
        c0 = Vector((EX - 0.35, 0, lip + 0.05)) + rotv(OFFZ, tipmax)
        c = c0 + Vector((-0.075 * k, 0, 0.03 * k - 0.5 * G * k * k))
        a = tipmax - 0.105 * k
        pos = c - rotv(OFFZ, a)
        if c.z < -2.4 and SPLASH2 is None:
            SPLASH2 = (t, c.x)
        if c.z < -6:
            pos = Vector((0, 0, -90))
    zug.rotation_euler = (0, a, 0)
    zug.keyframe_insert("rotation_euler", frame=F0 + t)
    key_loc(zug, t, (pos.x, -0.7, pos.z))
zug.rotation_euler = (0, 0, 0)
zug.keyframe_insert("rotation_euler", frame=F0)
finish(zug)

# ------------------------------------------------------------------ the bow, its string, the arrows
BP = 0.0015 * zs
GRIP, TIPS = (265, 872), ((14, 14), (106, 1515))
bimg = bpy.data.images.load(str(ASSETS / "zug-bow.png"), check_existing=True)
bow = plane("fx.zug-bow", ASSETS / "zug-bow.png", 0, 0, bimg.size[0] * BP, bimg.size[1] * BP, 0)
for v in bow.data.vertices:
    v.co.x -= GRIP[0] * BP
    v.co.z -= (bimg.size[1] - GRIP[1]) * BP
bow.data.materials[0].surface_render_method = "DITHERED"
AL = 1.35 * zs


def new_arrow(name):
    ob = plane(name, ASSETS / "zug-arrow.png", 0, 0, AL, 0.24 * zs, 0)
    for v in ob.data.vertices:
        v.co.z -= 0.12 * zs
    ob.data.materials[0].surface_render_method = "DITHERED"
    return ob


held, arrow_a, arrow_b = (new_arrow(f"fx.arrow-{n}") for n in ("held", "a", "b"))
strings = []
for n in range(2):
    me = bpy.data.meshes.new(f"fx.string{n}")
    th = 0.015 * zs
    me.from_pydata([(0, 0, -th), (1, 0, -th), (1, 0, th), (0, 0, th)], [], [(0, 1, 2, 3)])
    mat = bpy.data.materials.new("fx.string")
    em_ = mat.node_tree.nodes.new("ShaderNodeEmission")
    em_.inputs["Color"].default_value = (0.02, 0.015, 0.012, 1)
    mat.node_tree.links.new(em_.outputs[0], mat.node_tree.nodes["Material Output"].inputs["Surface"])
    me.materials.append(mat)
    ob = bpy.data.objects.new(f"fx.string{n}", me)
    scene.collection.objects.link(ob)
    strings.append(ob)
AWAY = Vector((0, 0, -80))


def gone_now(ob, t):
    key_line(ob, t, AWAY, AWAY + Vector((1, 0, 0)), 0, False)  # noqa: F821


NOCKED = lambda t: t < T_A or T_A + 20 <= t < T_B  # noqa: E731
start = {}
bow_at = None
for t in range(0, END_T + 1):
    scene.frame_set(F0 + max(t, 1))
    pb = zug.pose.bones
    mid_ = lambda n: (zug.matrix_world @ pb[n].head).lerp(zug.matrix_world @ pb[n].tail, 0.5)  # noqa: E731
    if t < T_PUSH:
        g_, p_ = mid_("hand.L"), mid_("hand.R")
        e_ = zug.matrix_world @ pb["upper_arm.L"].head
        aim = math.atan2(g_.z - p_.z, g_.x - p_.x) if NOCKED(t) else math.atan2(g_.z - e_.z, g_.x - e_.x)
        pos, bow_at = g_, (g_.copy(), aim)
    else:  # knocked out of his hand: flies off in front of the rock, spinning
        k = t - T_PUSH
        pos = bow_at[0] + Vector((0.10 * k, 0, 0.22 * k - 0.5 * 0.022 * k * k))
        aim = bow_at[1] + 0.21 * k
        if pos.z < -3.5:
            pos = AWAY
    y = zug.location.y
    key_loc(bow, t, (pos.x, y + 0.04 if t < T_PUSH else -0.9, pos.z))
    bow.rotation_euler = (0, -aim, 0)
    bow.keyframe_insert("rotation_euler", frame=F0 + t)
    c_, s_ = math.cos(aim), math.sin(aim)
    tip = [Vector((pos.x + (tx - GRIP[0]) * BP * c_ - (GRIP[1] - ty) * BP * s_, 0, pos.z + (tx - GRIP[0]) * BP * s_ + (GRIP[1] - ty) * BP * c_))
           for tx, ty in TIPS]
    mid = p_ if t < T_PUSH and NOCKED(t) else tip[0].lerp(tip[1], 0.5)
    for ob, tp in zip(strings, tip):
        key_line(ob, t, tp, mid, y - 0.02 if t < T_PUSH else -0.91)  # noqa: F821
    if t < T_PUSH and NOCKED(t):
        key_line(held, t, p_, g_, y - 0.022, False)  # noqa: F821
        start["a" if t < T_A else "b"] = (p_.copy(), aim)
    else:
        gone_now(held, t)

# first arrow: over the leader's head, out of the frame
pa, aa = start["a"]
scene.frame_set(F0 + T_A)
hb = g1.pose.bones["head"]
over = (g1.matrix_world @ hb.tail) + Vector((0.1, 0, 0.35))     # just over its head
da = (over - pa)
da.y = 0
da.normalize()
for t in range(0, END_T + 1):
    k = t - T_A
    if 0 <= k < 9:
        a_ = pa + da * (1.5 * k)
        key_line(arrow_a, t, a_, a_ + da, -0.75, False)  # noqa: F821
    else:
        gone_now(arrow_a, t)

# second arrow: through the head, and stays there
pb0, ab = start["b"]
scene.frame_set(F0 + HIT_B)
hb = g1.pose.bones["head"]
hw = g1.matrix_world @ hb.matrix
hc = (g1.matrix_world @ hb.head).lerp(g1.matrix_world @ hb.tail, 0.5)
dirb = (hc - pb0)
dirb.y = 0
dirb.normalize()
tail_l, head_l = hw.inverted() @ (hc - dirb * AL * 0.55), hw.inverted() @ (hc + dirb * AL * 0.45)
HEAD_AT = hc.copy()
for t in range(0, END_T + 1):
    if t < T_B:
        gone_now(arrow_b, t)
    elif t < HIT_B:
        a_ = pb0.lerp(hc - dirb * AL * 0.55, (t - T_B) / (HIT_B - T_B))
        key_line(arrow_b, t, a_, a_ + dirb, -0.75, False)  # noqa: F821
    else:
        scene.frame_set(F0 + t)
        m = g1.matrix_world @ g1.pose.bones["head"].matrix
        key_line(arrow_b, t, m @ tail_l, m @ head_l, g1.location.y + 0.004 - 0.02, False)  # noqa: F821
for ob in (bow, held, arrow_a, arrow_b, *strings):
    finish(ob)

# ------------------------------------------------------------------ blood, chips, splashes
R = random.Random(7)
spurt = sprite("blood.spurt", "blood-spray2", 1.7, 0.0, 0.0)  # noqa: F821
for t in range(0, END_T + 1):
    k = t - HIT_B
    s = min(1, (k + 1) / 3) if 0 <= k < 8 else 0
    key_all(spurt, t, (HEAD_AT.x + 0.2, -0.8, HEAD_AT.z - 0.1 - 0.02 * max(k, 0) ** 1.5), -55, (s, s * (1 if k < 5 else 0.6)))  # noqa: F821
finish(spurt)
for n in range(12):
    ob = sprite(f"blood.d{n}", f"blood-drop{1 + n % 3}", R.uniform(0.07, 0.16))  # noqa: F821
    vx, vz = R.uniform(0.02, 0.2), R.uniform(-0.05, 0.2)
    for t in range(0, END_T + 1):
        k = t - HIT_B
        key_all(ob, t, (HEAD_AT.x + vx * k, -0.82, HEAD_AT.z + vz * k - 0.5 * G * k * k),  # noqa: F821
                math.degrees(math.atan2(vz - G * k, vx)) + 90, 1 if 0 <= k < 30 else 0)
    finish(ob)
burst = sprite("fx.burst", "fx-burst", 1.0)  # noqa: F821
for t in range(0, END_T + 1):
    s, p = 0, Vector((0, 0, 0))
    for t0, size, where in ((T_PUSH, 1.5, Vector((38.35, 0, lip + 1.75))), (T_PUSH2, 1.3, Vector((36.2, 0, lip + 1.7)))):
        if t0 <= t < t0 + 6:
            s, p = size * (0.6, 1.0, 0.85)[(t - t0) // 2], where
    key_all(burst, t, (p.x, -1.0, p.z), 0, s)  # noqa: F821
finish(burst)
BIG = [(0.3, .4), (0.6, .9), (0.85, 1.4), (1.0, 1.75), (1.08, 1.9), (1.14, 1.85), (1.2, 1.6), (1.25, 1.2), (1.3, .8), (1.32, .4), (1.34, .15)]
for n, (t0, x, w) in enumerate(((*SPLASH1, 3.4), (*SPLASH2, 4.6))):
    for m_, img in enumerate(("sea-crash2", "sea-crash1")):
        ob = sprite(f"sea.splash{n}{m_}", img, w * (1 if m_ == 0 else 0.7), 0.5, 0.0)  # noqa: F821
        for t in range(0, END_T + 1):
            k = (t - t0) // 2 - m_
            sx, sz = BIG[k] if 0 <= k < len(BIG) else (0, 0)
            key_all(ob, t, (x, -1.2 - 0.1 * m_, -3.3), 0, (sx, sz * (1.5 if m_ == 0 else 2.0)))  # noqa: F821
        finish(ob)

scene.frame_set(F0 + 1)
bpy.ops.wm.save_as_mainfile(filepath=str(BLEND), compress=True)
print(f"shot 03: frames {F0 + 1}-{F0 + END_T} | splashes {SPLASH1} {SPLASH2} | head {tuple(round(v, 2) for v in HEAD_AT)}")
