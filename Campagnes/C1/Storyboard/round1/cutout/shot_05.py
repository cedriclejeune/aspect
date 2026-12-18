"""Shot 05, over Kramus' shoulder: he charges a goblin, glowing spear pointed at it, pulls back and thrusts it into its chest (it
reels back off the point but keeps its feet); the camera pans along the beach as he turns round (one continuous set); two goblin archers (the pack's front puppet, facing us) on their rock loose at him a second apart: the first
arrow passes his ear, the second goes into his shoulder.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/shot_05.py   -> shot-05.blend
    ./render_05.sh                                                                    -> render/shot-05.mp4

Its own scene: set A (along the beach, shot 00's layers), set B (the archers' rock), stitched side by side on X;
Kramus' back (head, torso, arm, spear) is a child of the camera. Art: shot05_assets.py, shot04_assets.py.
Times are frames into the shot; its frames are numbered on from shot 04's.
"""
import ast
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
F0 = 894                              # shot 04's last frame
END_T = 174
T_UP, T_CUT = 30, 41                  # spear drawn back; the cut lands
T_PAN, PAN_N = 64, 24                 # he turns left, inland (battlemap-seance-03.blend: cliff and archers' rock on his left)
T_A1 = 104                            # first arrow leaves
T_A2 = T_A1 + 24                      # the second, one second later
FLY = 7                               # frames an arrow takes
OW = 10.0                             # frame width (5.6 high); the frame's middle is z 0
AX, BX = 0.0, -16.0                    # the sets' middles
HZ = 0.55                             # set A's horizon


def take(path, names, consts=()):
    for node in ast.parse((HERE / path).read_text()).body:
        if isinstance(node, ast.FunctionDef) and node.name in names:
            exec(compile(ast.Module([node], []), path, "exec"), globals())
        if isinstance(node, ast.Assign) and {n.id for n in ast.walk(node.targets[0]) if isinstance(n, ast.Name)} & set(consts):
            exec(compile(ast.Module([node], []), path, "exec"), globals())


take("shot_01_test.py", ("image_mat", "plane", "hold_keys"))
take("shot_02.py", ("smooth", "key_loc", "finish", "key_all", "fade_node", "key_line", "clip", "poser"), ("LIMB",))
sys.path.insert(0, str(CUT))
import cast  # noqa: E402
sys.path.insert(0, str(HERE))
import archer_gear  # noqa: E402  (the quivers)
import json  # noqa: E402
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.name = "Shot 05"
r = scene.render
r.resolution_x, r.resolution_y, r.fps = 1920, 1080, 24
r.engine = "BLENDER_EEVEE"
scene.eevee.taa_render_samples = 64
scene.view_settings.view_transform = "Standard"
scene.frame_start, scene.frame_end = F0 + 1, F0 + END_T


def spr(name, path, w, px=0.5, pz=0.5, y=0.0, parent=None, method="DITHERED"):
    """Image W units wide, pivot at (PX, PZ) of it (from its left, from its bottom)."""
    p = path if isinstance(path, Path) else ASSETS / f"{path}.png"
    im = bpy.data.images.load(str(p), check_existing=True)
    h = w * im.size[1] / im.size[0]
    ob = plane(name, p, 0, 0, w, h, y)  # noqa: F821
    for v in ob.data.vertices:
        v.co.x -= w * px
        v.co.z -= h * pz
    ob.data.materials[0].surface_render_method = method
    ob.parent = parent
    return ob


def empty(name, parent=None, loc=(0, 0, 0)):
    ob = bpy.data.objects.new(name, None)
    scene.collection.objects.link(ob)
    ob.parent, ob.location = parent, loc
    return ob


def key_s(ob, t, s):
    ob.scale = (s, 1, s) if not isinstance(s, tuple) else (s[0], 1, s[1])
    ob.keyframe_insert("scale", frame=F0 + t)


def key_r(ob, t, deg):
    ob.rotation_euler = (0, -math.radians(deg), 0)  # + = counter-clockwise
    ob.keyframe_insert("rotation_euler", frame=F0 + t)


def lerp_keys(keys, t):
    for (t0, *a), (t1, *b) in zip(keys, keys[1:]):
        if t <= t1:
            u = smooth((t - t0) / max(t1 - t0, 1)) if t > t0 else 0  # noqa: F821
            return [p + (q - p) * u for p, q in zip(a, b)]
    return list(keys[-1][1:])


# ------------------------------------------------------------------ camera
cam_data = bpy.data.cameras.new("Camera")
cam_data.type, cam_data.ortho_scale = "ORTHO", OW
cam = bpy.data.objects.new("Camera", cam_data)
scene.collection.objects.link(cam)
scene.camera = cam
cam.rotation_euler = (math.pi / 2, 0, 0)
front = empty("front")                # Kramus' back rides with the camera
SHIFT = 4.6                           # as the camera turns left he slides to the right of the frame
CAMX = {}
for t in range(0, END_T + 1):
    u = min(max((t - T_PAN) / PAN_N, 0), 1)
    x = AX + (BX - AX) * (u * u * (3 - 2 * u))
    sx = 0
    for t0, a in ((T_CUT, 0.10), (T_A2 + FLY, 0.12)):
        if t0 <= t < t0 + 6:
            sx = a * (t0 + 6 - t) / 6 * (-1) ** t
    bob = 0.07 * abs(math.sin(t * math.pi / 6)) if t < T_UP + 6 else 0
    CAMX[t] = x
    key_loc(cam, t, (x + sx, -20, bob * 0.5))  # noqa: F821
    key_loc(front, t, (x + SHIFT * (u * u * (3 - 2 * u)), 0, 0))  # noqa: F821
finish(cam)  # noqa: F821
finish(front)  # noqa: F821

# ------------------------------------------------------------------ set A: along the beach
A = empty("setA", None, (AX, 0, HZ))  # scaled about the horizon as he runs in
im = lambda n: bpy.data.images.load(str(ASSETS / f"{n}.png"), check_existing=True)  # noqa: E731
spr("A.sky", "bg-sky", 15.5, 0.5, 1 - 660 / 1536, 14.0, A, "BLENDED")
spr("A.cliff", "bg-cliff", 15.5, 0.42, 1 - 1030 / 1536, 10.0, A, "BLENDED")
spr("A.beach", "bg-beach", 15.5, 0.5, 1 - 370 / 1536, 8.0, A, "BLENDED")
for t in range(0, END_T + 1):
    s = 1 + 0.32 * smooth(t / T_CUT) if t < T_PAN + PAN_N else 1.32  # noqa: F821
    key_s(A, t, s)
finish(A)  # noqa: F821
for n in ("bg-sky", "bg-beach"):      # mirrored copies to the left: the pan starts over them
    for k in (1,):
        ob = spr(f"A.{n}.m", n, -15.5, 0.5, 1 - (660 if n == "bg-sky" else 370) / 1536, 14.1 if n == "bg-sky" else 8.1, A, "BLENDED")
        ob.location.x = -15.4
        ob.location.z = 0
        if n == "bg-sky" or n == "bg-beach":  # negative width also turned it upside down: put the height back
            for v in ob.data.vertices:
                v.co.z *= -1

# ------------------------------------------------------------------ set B: the archers' rock, the cliff flat behind
B = empty("setB", None, (BX, 0, 0))
BM = empty("setB.mirror", B)          # cliff and shingle mirrored: their seam is on the right
BM.scale = (-1, 1, 1)
gk = 13.0 / 1536
for k in (-1, 0, 1):
    g = plane(f"B.ground{k}", ASSETS / ("bg05-ground-edge.png" if k < 0 else "bg01-loop-ground.png"), k * 2328 * gk + 8, -0.15 - 426 * gk, 2328 * gk, 1100 * gk, 7.0)  # noqa: F821
    g.parent = BM
    ck = 7.5 / 1536
    c = plane(f"B.cliff{k}", ASSETS / ("bg05-cliff-edge.png" if k < 0 else "bg01-loop-cliff.png"), k * 2328 * ck + 2.6, -0.35 - (1536 - 1329) * ck, 2328 * ck, 7.5, 7.5)  # noqa: F821
    c.parent = BM
    for o_ in (g, c):
        o_.data.materials[0].surface_render_method = "DITHERED"
for n_, (img_, x_, z_, w_) in enumerate((("boulder", -8.2, -0.62, 2.6), ("rock-tall-b", -6.7, -0.5, 1.7), ("rocks-pair", -9.9, -0.75, 1.7), ("stones-heap", -7.2, -0.95, 1.5))):
    spr(f"B.seam{n_}", f"rocks/{img_}", w_, 0.5, 0.0, 0, B).location = (-x_, 6.5 - 0.1 * n_, z_)  # where the rock row starts
ROCK = Vector((-2.0, 0, -1.9))
rock = spr("B.rock", "archers-rock", 6.4, 0.5, 0.0, 3.0, B)
rock.location = (ROCK.x, 3.0, ROCK.z)
rock2 = spr("B.rock2", "rocks/boulder-b", 3.6, 0.5, 0.0, 3.2, B)
rock2.location = (ROCK.x - 0.9, 3.2, ROCK.z + 0.2)
gs = cast.scale("goblin")
BOWK = 0.0015 * gs * 0.92
GRIP, TIPS, BOW_H = (265, 872), ((14, 14), (106, 1515)), 1530
SHOT_FROM = {}


def front_goblin(name):
    with bpy.data.libraries.load(str(CUT / "goblin/goblin-cutout.blend"), link=False) as (src, dst):
        dst.collections = [c for c in src.collections if c in ("Parts", "Rig")]
        dst.actions = [a for a in src.actions if a == "idle"]
    for c in dst.collections:
        scene.collection.children.link(c)
    rg = next(o for c in dst.collections for o in c.all_objects if o.type == "ARMATURE")
    for c in dst.collections:
        for ob in c.all_objects:
            if ob.name.split(".0")[0].endswith("-border"):
                ob.hide_render = ob.hide_viewport = True
    rg.show_in_front = False
    rg.name = name
    rg.animation_data_clear()
    rg.animation_data_create()
    return rg, dst.actions[0]


AXF = json.loads((CUT / "goblin/pieces/axes.json").read_text())


def front_archer(name, x, z, y, t0, kneel):
    """A1 / A2 (no hat, bow): the front puppet facing us. Mirrored: its right fist (screen right) holds the bow out at us, the left one
    (screen left) has the string at its cheek; looses at T0, then cackles."""
    rg, _ = front_goblin(name)
    archer_gear.wear(rg)
    pb = rg.pose.bones
    sc = gs * 0.92
    rg.scale = (-sc, sc, sc)           # mirrored: the bow on screen right, toward Kramus
    rest = rg.data.bones
    xz = lambda v: Vector((v.x, v.z))  # noqa: E731
    R0 = {b: (xz(rest[b].head_local), xz(rest[b].tail_local)) for b in ("upper_arm.R", "forearm.R", "hand.R", "upper_arm.L", "forearm.L", "hand.L")}
    ang = lambda v: math.degrees(math.atan2(v.y, v.x))  # noqa: E731
    wrap = lambda a: (a + 180) % 360 - 180  # noqa: E731

    def put(bn, deg, f, along=None):
        i_, sg = AXF[bn]
        pb[bn].rotation_euler[i_] = math.radians(wrap(deg)) * sg
        pb[bn].keyframe_insert("rotation_euler", index=i_, frame=F0 + f)
        if along is not None:
            pb[bn].scale[1] = along
            pb[bn].keyframe_insert("scale", index=1, frame=F0 + f)

    def straight(side, target, f):
        """The arm straight to TARGET, shortened (it points at us)."""
        s0 = R0[f"upper_arm.{side}"][0]
        ln = [(R0[f"{b}.{side}"][1] - R0[f"{b}.{side}"][0]) for b in ("upper_arm", "forearm")]
        d = target - s0
        k = min(1.0, d.length / (ln[0].length + ln[1].length))
        tot = 0
        for b, v in zip(("upper_arm", "forearm"), ln):
            a = wrap(ang(d) - ang(v))
            put(f"{b}.{side}", a - tot, f, k if b == "upper_arm" else 1.0)
            tot = a
        put(f"hand.{side}", 0, f, 1 / k)

    def bent(side, target, f, sign):
        s0 = R0[f"upper_arm.{side}"][0]
        u, w = (R0[f"{b}.{side}"][1] - R0[f"{b}.{side}"][0] for b in ("upper_arm", "forearm"))
        d = target - s0
        D = min(max(d.length, abs(u.length - w.length) + 0.02), u.length + w.length - 0.01)
        cs = math.degrees(math.acos((u.length ** 2 + D ** 2 - w.length ** 2) / (2 * u.length * D)))
        ud = ang(d) + sign * cs
        e = s0 + Vector((math.cos(math.radians(ud)), math.sin(math.radians(ud)))) * u.length
        fd = ang(target - e)
        a, b = wrap(ud - ang(u)), wrap(fd - ang(w))
        put(f"upper_arm.{side}", a, f, 1.0)
        put(f"forearm.{side}", b - a, f, 1.0)
        put(f"hand.{side}", 0, f, 1.0)

    sh = R0["upper_arm.R"][0]
    chin = xz(rest["head"].head_local)
    bow_at = Vector((sh.x - 0.42, sh.y - 0.22))
    cheek = Vector((0.36, chin.y + 0.22))
    KL = 40 if kneel else 0
    side_ = {}
    for s_ in "RL":
        side_[s_] = -1 if R0[f"upper_arm.{s_}"][0].x < 0 else 1
    legs_ = ((0, 0, 0),) if not kneel else ()
    def stance(f, dip=0.0):
        for s_ in "RL":
            o = side_[s_]
            put(f"thigh.{s_}", o * (22 if kneel else 9), f, 0.62 if kneel else 1.0)
            put(f"shin.{s_}", -o * (22 if kneel else 9), f, 0.70 if kneel else 1.0)
        put("spine", 0, f)
    def look(f, **kw):
        for k, v in kw.items():
            bn = "hand.R" if k == "nh" else "hand.L" if k == "fh" else "head"
            pr = "pose" if k in ("nh", "fh") else k
            pb[bn][pr] = v
            pb[bn].keyframe_insert(f'["{pr}"]', frame=F0 + f)
    stance(0)
    look(0, eyes=4, brows=3, mouth=3, nh=4, fh=4)
    for n, t in enumerate(range(0, t0 - 2, 10)):
        straight("R", bow_at + Vector((0, 0.015 * (n % 2))), t)
        bent("L", cheek, t, -side_["L"] if False else (1 if side_["L"] > 0 else -1))
        put("head", 5 if n % 2 else 3, t)
    straight("R", bow_at, t0 - 1)
    bent("L", cheek, t0 - 1, 1)
    put("head", 4, t0 - 1)
    straight("R", bow_at + Vector((-0.05, 0.10)), t0)           # looses: the hand springs back, open
    bent("L", Vector((0.95, chin.y + 0.35)), t0, 1)
    put("head", -4, t0)
    look(t0, fh=0, mouth=4)
    straight("R", bow_at, t0 + 4)
    bent("L", Vector((0.88, chin.y + 0.15)), t0 + 4, 1)
    put("head", 0, t0 + 4)
    look(t0 + 8, eyes=1, brows=1, mouth=1)
    for n, t in enumerate(range(t0 + 10, END_T + 1, 5)):        # cackles
        straight("R", bow_at + Vector((0, -0.15 + 0.06 * (n % 2))), t)
        bent("L", Vector((0.80, chin.y - 0.35 + 0.3 * (n % 2))), t, 1)
        put("head", 8 if n % 2 else -6, t)
        look(t, mouth=4 if n % 2 else 1, fh=4)
    for t in range(0, END_T + 1):
        k = t - t0
        hop = 0.06 * abs(math.sin((k - 10) * math.pi / 10)) if k >= 10 else 0
        key_loc(rg, t, (BX + x, y, z - (0.40 * sc if kneel else 0) + hop))  # noqa: F821
    finish(rg)  # noqa: F821
    # the bow: seen almost from the front (narrow), canted; its string to the cheek; the arrow coming at us
    NARROW, CANT = 0.6, 14
    bow = spr(f"{name}.bow", "zug-bow", 329 * BOWK, GRIP[0] / 329, 1 - GRIP[1] / BOW_H)
    nock = spr(f"{name}.arrow", "zug-arrow", 1.0 * gs, 0.0, 0.5)
    strs = []
    for n in range(2):
        me = bpy.data.meshes.new(f"{name}.string{n}")
        me.from_pydata([(0, 0, -.011), (1, 0, -.011), (1, 0, .011), (0, 0, .011)], [], [(0, 1, 2, 3)])
        mt = bpy.data.materials.new("string")
        em = mt.node_tree.nodes.new("ShaderNodeEmission")
        em.inputs["Color"].default_value = (0.02, 0.015, 0.012, 1)
        mt.node_tree.links.new(em.outputs[0], mt.node_tree.nodes["Material Output"].inputs["Surface"])
        me.materials.append(mt)
        ob = bpy.data.objects.new(f"{name}.string{n}", me)
        scene.collection.objects.link(ob)
        strs.append(ob)
    for t in range(0, END_T + 1):
        scene.frame_set(F0 + t)
        mid = lambda n: (rg.matrix_world @ pb[n].head).lerp(rg.matrix_world @ pb[n].tail, 0.45)  # noqa: E731
        g_, p_ = mid("hand.R"), mid("hand.L")
        a = -math.radians(CANT)
        c_, s_ = math.cos(a), math.sin(a)
        key_loc(bow, t, (g_.x, y - 0.06, g_.z))  # noqa: F821
        bow.rotation_euler = (0, -a, 0)
        bow.scale = (NARROW, 1, 0.9)             # the belly and string toward its face (screen left)
        bow.keyframe_insert("rotation_euler", frame=F0 + t)
        bow.keyframe_insert("scale", frame=F0 + t)
        tip = []
        for tx, ty in TIPS:
            lx, lz = (tx - GRIP[0]) * BOWK * NARROW, (GRIP[1] - ty) * BOWK * 0.9
            tip.append(Vector((g_.x + lx * c_ - lz * s_, 0, g_.z + lx * s_ + lz * c_)))
        m = p_ if t < t0 else tip[0].lerp(tip[1], 0.5)
        for ob, tp in zip(strs, tip):
            key_line(ob, t, tp, m, y - 0.055)  # noqa: F821
        if t < t0:
            d = g_ - p_
            d.y = 0
            end = g_ + d.normalized() * 0.30
            L_ = (end - p_).length
            key_line(nock, t, p_, g_, y - 0.07, False)  # noqa: F821
            nock.scale = (L_ / (1.0 * gs), 1, 1)
            nock.keyframe_insert("scale", frame=F0 + t)
            SHOT_FROM[name] = (g_.x - BX, g_.z)
        else:
            key_line(nock, t, Vector((0, 0, -80)), Vector((1, 0, -80)), 0, False)  # noqa: F821
    for ob in (bow, nock, *strs):
        finish(ob)  # noqa: F821


front_archer("archer.one", -1.45, -0.42, 2.0, T_A1, False)
front_archer("archer.two", -3.6, -0.25, 2.4, T_A2, True)

# ------------------------------------------------------------------ the goblin he strikes: W6 (front puppet)
gob, idle = front_goblin("gob")
tr = gob.animation_data.nla_tracks.new().strips.new("idle", F0 - 20, idle)
tr.repeat = 6
arm_names = [b.name for b in gob.pose.bones]
H = lambda n: gob.pose.bones[n]  # noqa: E731
FACES = ((0, (4, 3, 3)), (14, (0, 3, 2)), (26, (3, 2, 4)), (T_CUT, (3, 2, 2)), (T_CUT + 6, (2, 2, 3)), (T_CUT + 16, (4, 3, 3)))
for t, (e, b, m) in FACES:
    for prop, v in (("eyes", e), ("brows", b), ("mouth", m)):
        H("head")[prop] = v
        H("head").keyframe_insert(f'["{prop}"]', frame=F0 + t)
for t in (0,):
    for h in ("hand.R", "hand.L"):
        H(h)["pose"] = 4
        H(h).keyframe_insert('["pose"]', frame=F0)
GX = 2.35
for t in range(0, END_T + 1):
    t2 = t - t % 2
    near = smooth(t / T_CUT)  # noqa: F821
    s = 0.62 + 0.75 * near
    x, tilt, hop = GX + 0.25 * (1 - near), 0.0, 0.0
    if t >= T_CUT:             # reels back three steps, keeps its feet
        k = max(0, t2 - T_CUT - 6)
        back = smooth(k / 18)  # noqa: F821
        s = 1.37 - 0.27 * back
        x = GX - 0.12 * back
        tilt = (-10 if t < T_CUT + 6 else -20 * math.exp(-k / 7) * math.cos(k * 0.55) - (5 if k > 12 else 0))
        hop = 0.12 * abs(math.sin(k * 0.5)) * math.exp(-k / 12)
    feet = HZ - 0.15 - 2.30 * s + hop - 0.0
    key_loc(gob, t, (AX + x, 2.0, feet) if t < T_PAN + PAN_N else (0, 0, -60))  # noqa: F821
    key_r(gob, t, tilt)
    key_s(gob, t, s * (0.95 if T_CUT <= t < T_CUT + 2 else 1))
finish(gob)  # noqa: F821
# its sword and shield, following its hands
sword = spr("gob.sword", "sword", 1.5, 0.12, 0.5, 0)
shield = spr("gob.shield", "shield_blue", 1.15, 0.5, 0.5, 0)
for t in range(0, END_T + 1):
    scene.frame_set(F0 + t)
    s = gob.scale.z
    hl = (gob.matrix_world @ H("hand.R").head).lerp(gob.matrix_world @ H("hand.R").tail, 0.5)  # W6 is left-handed: the shield on his right
    hr = (gob.matrix_world @ H("hand.L").head).lerp(gob.matrix_world @ H("hand.L").tail, 0.5)
    k = t - T_CUT
    if k < 1:
        key_loc(sword, t, (hr.x, 1.9, hr.z))  # noqa: F821
        key_r(sword, t, 152)
        key_loc(shield, t, (hl.x + 0.12 * s, 1.88, hl.z + 0.1 * s))  # noqa: F821
        key_r(shield, t, 0)
        sp, gp = hr.copy(), hl.copy()
    else:                      # the shield is knocked out of its hand
        key_loc(sword, t, (hr.x, 1.9, hr.z))  # noqa: F821
        key_r(sword, t, 152 + 40 * math.exp(-k / 8))
        key_loc(shield, t, (gp.x - 0.10 * k, 1.5, gp.z + 0.2 * k - 0.011 * k * k))  # noqa: F821
        key_r(shield, t, -22 * k)
    if t >= T_PAN + PAN_N:
        key_loc(sword, t, (0, 0, -60))  # noqa: F821
        key_loc(shield, t, (0, 0, -60))  # noqa: F821
    key_s(sword, t, s)
    key_s(shield, t, s)
finish(sword)  # noqa: F821
finish(shield)  # noqa: F821

# ------------------------------------------------------------------ W2 and W3, side by side with him in one line: they brace, flinch at the thrust, hold their place
def wallmate(name, off, y, weapon, shield_img, hat, beat):
    """OFF: its place in the line, from W6, for a goblin of size 1. The weapon up in its right hand (screen left), the shield on its left."""
    rg, act = front_goblin(name)
    st = rg.animation_data.nla_tracks.new().strips.new("idle", F0 - 20 - beat, act)
    st.repeat = 6
    hd = rg.pose.bones["head"]
    for t, (e, b, m_) in ((0, (4, 3, 3)), (T_CUT - 8 + beat % 5, (0, 3, 2)), (T_CUT + 2, (3, 2, 4)), (T_CUT + 18 + beat % 5, (4, 3, 3))):
        for prop, v in (("eyes", e), ("brows", b), ("mouth", m_)):
            hd[prop] = v
            hd.keyframe_insert(f'["{prop}"]', frame=F0 + t)
    for h in ("hand.R", "hand.L"):
        rg.pose.bones[h]["pose"] = 4
        rg.pose.bones[h].keyframe_insert('["pose"]', frame=F0)
    def arm(t, up, fa):
        for bn, d in (("upper_arm.R", up), ("forearm.R", fa)):
            i_, sg = AXF[bn]
            rg.pose.bones[bn].rotation_euler[i_] = math.radians(d) * sg
            rg.pose.bones[bn].keyframe_insert("rotation_euler", index=i_, frame=F0 + t)
    for t in range(0, T_PAN + PAN_N + 8, 8):       # the weapon shaken at him
        arm(t, -28 - 5 * ((t // 8 + beat) % 2), -75 - 14 * ((t // 8 + beat) % 2))
    arm(T_CUT, -30, -70)
    arm(T_CUT + 3, -50, -60)
    wpn = spr(f"{name}.weapon", weapon, 0.62 if weapon == "axe" else 1.5, 0.12, 0.10 if weapon == "axe" else 0.5)
    shd = spr(f"{name}.shield", shield_img, 1.15)
    cap = spr(f"{name}.hat", hat, 0.66, 0.5, 0.06) if hat else None
    for t in range(0, END_T + 1):
        t2 = t - t % 2
        sc = 0.62 + 0.75 * smooth(t / T_CUT)  # noqa: F821
        x = GX + 0.25 * (1 - smooth(t / T_CUT)) + off * sc  # noqa: F821
        k = t2 - T_CUT - 1
        hop = tilt = 0.0
        if k >= 0:                                 # startled, on the spot
            hop = 0.14 * math.sin(min(k / 8, 1) * math.pi)
            tilt = (5 if off < 0 else -5) * math.exp(-k / 8)
        feet = HZ - 0.15 - 2.30 * sc + hop
        gone = t >= T_PAN + PAN_N
        key_loc(rg, t, (AX + x, y, feet) if not gone else (0, 0, -60))  # noqa: F821
        key_r(rg, t, tilt)
        key_s(rg, t, sc)
    finish(rg)  # noqa: F821
    for t in range(0, END_T + 1):
        scene.frame_set(F0 + t)
        sc = rg.scale.z
        mid = lambda n: (rg.matrix_world @ rg.pose.bones[n].head).lerp(rg.matrix_world @ rg.pose.bones[n].tail, 0.5)  # noqa: E731
        r_, l_ = mid("hand.R"), mid("hand.L")
        wag = 5 * math.sin((t + beat) * math.pi / 8)
        key_loc(wpn, t, (r_.x, y - 0.11, r_.z))  # noqa: F821
        key_r(wpn, t, (12 if weapon == "axe" else 104) + wag)
        key_s(wpn, t, sc)
        key_loc(shd, t, (l_.x - 0.05 * sc, y - 0.12, l_.z + 0.1 * sc))  # noqa: F821
        key_s(shd, t, sc)
        if cap:
            a_, b_ = rg.matrix_world @ hd.head, rg.matrix_world @ hd.tail
            d = b_ - a_
            q = a_.lerp(b_, 0.57)
            key_loc(cap, t, (q.x, y - 0.1, q.z))  # noqa: F821
            key_r(cap, t, math.degrees(math.atan2(d.z, d.x)) - 90)
            key_s(cap, t, sc)
    for ob in (wpn, shd, cap):
        if ob:
            finish(ob)  # noqa: F821


wallmate("W3", -1.15, 2.6, "axe", "shield_blue", None, 3)
wallmate("W2", 1.13, 2.3, "sword", "shield_red", "beanie-navy", 6)

# ------------------------------------------------------------------ Kramus, from behind
kr = empty("kramus", front)
K = 0.0042
torso = spr("k.torso", "kback-torso", 1079 * K, 0.0, 1.0, 0, kr)
TOP = Vector((-5.0, 0, -0.05))       # the torso sheet's top left corner in the frame
torso.location = (TOP.x, -2.0, TOP.z)
head = spr("k.head", "kback-head", 567 * 0.0036, 0.5, 0.12, 0, kr)
HEAD = Vector((TOP.x + 1079 * K * 0.51, -1.9, TOP.z - 0.55))
SH = Vector((TOP.x + 1079 * K * 0.83, -2.1, TOP.z - 1.45))
FIST = Vector((1.20, 0, -0.42))      # the rear fist, from the shoulder
SPEAR = CUT / "kramus-side/pieces/spear.png"


# the spear, the hand and the sleeve as Ced placed them by hand (shot-05-grip.blend, frame 904): his meshes, re-centred on the
# point of the shaft inside the fist. The hand and forearm turn with the spear; the upper sleeve only follows
GRIP_OBS = ["k.spear", "k.spear.001", "k.spear.002", "k.spear.003"]
with bpy.data.libraries.load(str(HERE / "shot-05-grip.blend"), link=False) as (src, dst):
    dst.objects = list(GRIP_OBS)
baked = {}
for n, ob in zip(GRIP_OBS, dst.objects):
    ob.animation_data_clear()
    mw = ob.matrix_basis.copy()
    baked[n] = (ob, [mw @ v.co for v in ob.data.vertices])
mat_of = {n: ob.data.materials[ob.data.polygons[0].material_index].name for n, (ob, _) in baked.items()}
print("grip pieces", mat_of)
HAND = next(n for n in GRIP_OBS[1:] if "fist" in mat_of[n])
SLEEVES = sorted((n for n in GRIP_OBS[1:] if n != HAND),
                 key=lambda n: (sum(baked[n][1], Vector()) / 4 - sum(baked[HAND][1], Vector()) / 4).length)  # forearm first
sv = baked["k.spear"][1]
ring = [(sv[2 * i] + sv[2 * i + 1]) / 2 for i in range(len(sv) // 2)]
B0, T0 = ring[0], ring[-1]
axis = (T0 - B0)
axis.y = 0
axis.normalize()
hc_ = sum(baked[HAND][1], Vector()) / 4
Q0 = B0 + axis * (hc_ - B0).dot(axis)
Q0.y = 0
L0 = (Vector((T0.x, 0, T0.z)) - Q0).length
ANG0 = math.atan2(axis.z, axis.x)
side = Vector((-axis.z, 0, axis.x))
for n, (ob, pts) in baked.items():
    for v, q in zip(ob.data.vertices, pts):
        o_ = q - Q0
        if n == "k.spear":                      # its own axis along +Z, so it can be foreshortened
            v.co = (-o_.dot(side), 0, o_.dot(axis))
        else:
            v.co = (o_.x, 0, o_.z)
    ob.matrix_basis.identity()
    ob.parent, ob.hide_select, ob.lock_location, ob.lock_rotation = kr, False, (False,) * 3, (False,) * 3
    scene.collection.objects.link(ob)
    for m_ in ob.data.materials:
        m_.surface_render_method = "DITHERED"
DEPTH_Y = {n: sum(q.y for q in pts) / len(pts) for n, (ob, pts) in baked.items()}   # his stacking (torso: -2.0)
print("depths", {n: round(v, 3) for n, v in DEPTH_Y.items()})
spear = baked["k.spear"][0]
spear.name = "k.spear"
hand, fore, upper = baked[HAND][0], baked[SLEEVES[0]][0], baked[SLEEVES[1]][0]
hand.name, fore.name, upper.name = "k.hand", "k.fore", "k.upper"
shaft = spear.copy()                            # the spear without its blade, while that is in the goblin
shaft.data = spear.data.copy()
shaft.name = "k.shaft"
scene.collection.objects.link(shaft)
import bmesh  # noqa: E402
bm = bmesh.new()
bm.from_mesh(shaft.data)
zmax = max(v.co.z for v in bm.verts)
zmin = min(v.co.z for v in bm.verts)
CUT_Z = zmin + (zmax - zmin) * 0.895
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z > CUT_Z], context="VERTS")
SHAFT_L = max(v.co.z for v in bm.verts)
bm.to_mesh(shaft.data)
bm.free()
glow = spr("k.glow", "glow-smooth", 2.6, 0.5, 0.5, 0, kr, "BLENDED")
rays = spr("k.rays", "rays", 2.2, 0.5, 0.5, 0, kr, "BLENDED")
TIPL = 2187 * 0.0030 * 0.55
CHEST = (GX - 0.05, -0.62)       # where the point goes in
TX, TZ = T0.x, T0.z              # the tip in Ced's pose
#        frame, arm forward, spear's tip x, z (frame), body x, body z, head turn, thickness
POSE = [(0, 0, TX, TZ, 0, 0, 0, 1.0), (T_UP - 6, 0, TX, TZ, 0, 0, 0, 1.0),
        (T_UP + 2, -0.16, TX - 0.55, TZ - 0.12, -0.35, -0.14, -6, 1.08), (T_CUT - 4, -0.2, TX - 0.65, TZ - 0.14, -0.42, -0.18, -7, 1.1),
        (T_CUT, 0.22, *CHEST, 0.70, 0.22, 5, 0.95), (T_CUT + 5, 0.23, CHEST[0] - 0.02, CHEST[1] + 0.02, 0.75, 0.22, 5, 0.95),
        (T_CUT + 11, -0.05, TX - 0.3, TZ - 0.05, -0.1, -0.05, 0, 1.03), (T_CUT + 18, 0, TX, TZ, 0, 0, 0, 1.0),
        (T_PAN - 3, 0, TX, TZ, 0, 0, -3, 1.0), (T_PAN + 4, 0.05, TX - 0.4, TZ + 0.1, -0.4, -0.1, -10, 1.0), (T_PAN + PAN_N + 4, 0, TX, TZ, 0, 0, 0, 1.0),
        (T_A1 + 3, 0, TX, TZ, 0, 0, 0, 1.0), (T_A1 + 6, 0, TX + 0.35, TZ - 0.45, 0.35, -0.45, -12, 1.0), (T_A1 + 13, 0, TX + 0.1, TZ - 0.1, 0.1, -0.1, -4, 1.0),
        (T_A2, 0, TX, TZ, 0, 0, 0, 1.0), (T_A2 + FLY - 1, 0, TX, TZ, 0, 0, 0, 1.0),
        (T_A2 + FLY + 2, -0.12, TX + 0.2, TZ + 0.25, 0.45, -0.28, 9, 1.0), (T_A2 + FLY + 8, -0.05, TX + 0.2, TZ - 0.4, 0.3, -0.22, 6, 1.0),
        (T_A2 + FLY + 16, -0.06, TX + 0.28, TZ - 0.34, 0.35, -0.25, 4, 1.0), (END_T, -0.06, TX + 0.26, TZ - 0.34, 0.33, -0.25, 4, 1.0)]
TIP = {}
for t in range(0, END_T + 1):
    aa, tx, tz, bx, bz, ht, th = lerp_keys(POSE, t)
    if T_CUT - 4 < t < T_CUT:          # the thrust itself: straight and fast
        u = (t - T_CUT + 4) / 4
        aa, tx, tz, bx, bz, ht, th = (p + (q - p) * u * u for p, q in zip(POSE[3][1:], POSE[4][1:]))
    run = t < T_CUT - 4
    bob = 0.13 * abs(math.sin(t * math.pi / 6)) if run else 0.015 * math.sin(t * 0.35)
    sway = 0.10 * math.sin(t * math.pi / 6) if run else 0
    key_loc(kr, t, (bx + sway, 0, bz - bob))  # noqa: F821
    key_loc(head, t, (HEAD.x + 0.02 * ht, HEAD.y, HEAD.z - 0.5 * bob))  # noqa: F821
    key_r(head, t, ht + (2 * math.sin(t * math.pi / 6) if run else 0))
    f = Q0 + Vector((math.cos(ANG0), 0, math.sin(ANG0))) * aa
    tp = Vector((tx - bx - sway * 0.5, 0, tz - bz + bob * 0.5))   # the tip, in his own frame (steadier than he is)
    d = tp - f
    d.y = 0
    ang = math.atan2(d.z, d.x)
    in_ = T_CUT <= t < T_CUT + 7
    for ob, on, ln in ((spear, not in_, L0), (shaft, in_, SHAFT_L)):
        key_loc(ob, t, (f.x, DEPTH_Y["k.spear"], f.z) if on else (0, 0, -60))  # noqa: F821
        key_r(ob, t, math.degrees(ang) - 90)
        key_s(ob, t, (th, d.length / ln))
    turn_ = math.degrees(ang - ANG0)
    for ob, y_, rot_, follow in ((hand, DEPTH_Y[HAND], turn_, 1.0), (fore, DEPTH_Y[SLEEVES[0]], turn_, 1.0), (upper, DEPTH_Y[SLEEVES[1]], 0.0, 0.35)):
        p_ = Q0 + (f - Q0) * follow
        key_loc(ob, t, (p_.x, y_, p_.z))  # noqa: F821
        key_r(ob, t, rot_)
    TIP[t] = tp
    pulse = 0.7 + 0.1 * math.sin(t * 1.1) + (0.15 if T_CUT <= t < T_CUT + 6 else 0)
    key_loc(glow, t, (tp.x, -1.2, tp.z))  # noqa: F821
    key_loc(rays, t, (tp.x, -1.21, tp.z))  # noqa: F821
    key_s(glow, t, pulse)
    key_s(rays, t, pulse * 0.9)
    key_r(rays, t, -4 * t)
for ob in (kr, head, hand, fore, upper, spear, shaft, glow, rays):
    finish(ob)  # noqa: F821

# ------------------------------------------------------------------ the cut: burst, blood
def flash_sprite(name, img, w, loc, deg, t0, scales, y, method="DITHERED"):
    ob = spr(name, img, w, 0.5, 0.5, 0, None, method)
    for t in range(0, END_T + 1):
        k = t - t0
        key_all(ob, t, (loc[0], y, loc[1]), deg, scales[k] if 0 <= k < len(scales) else 0)  # noqa: F821
    finish(ob)  # noqa: F821
    return ob


flash_sprite("fx.rays", "rays", 4.5, (AX + CHEST[0], CHEST[1]), 0, T_CUT, (0.5, 0.9, 1.1, 0.9, 0.6, 0.3), 1.2)
flash_sprite("fx.burst", "fx-burst", 1.6, (AX + CHEST[0], CHEST[1]), 0, T_CUT, (0.7, 0.7, 1.1, 1.1, 0.9, 0.9), 1.1)
flash_sprite("fx.blood", "blood-spray2", 2.6, (AX + GX + 0.7, 0.05), 14, T_CUT + 1, (0.4, 0.7, 0.9, 1.0, 1.05, 1.05, 1.0, 0.9, 0.7), 1.15)
R = random.Random(5)
for n in range(22):
    ob = spr(f"fx.drop{n}", f"blood-drop{1 + n % 3}", R.uniform(0.07, 0.17))
    a, v = math.radians(R.uniform(-10, 120)), R.uniform(0.06, 0.2)
    vx, vz = v * math.cos(a), abs(v * math.sin(a)) + 0.04
    for t in range(0, END_T + 1):
        k = t - T_CUT
        key_all(ob, t, (AX + GX + vx * k, 1.0 - 0.01 * n, -0.4 + vz * k - 0.012 * k * k), math.degrees(math.atan2(vz - 0.024 * k, vx)) + 90,  # noqa: F821
                1 if 0 <= k < 26 else 0)
    finish(ob)  # noqa: F821

# ------------------------------------------------------------------ the arrows: out of the bow, straight at us
def arrow(name, t0, a, b, hit):
    """From A (the bow) to B (where it passes or lands), growing; A, B in the frame of set B."""
    ob = spr(name, "zug-arrow", 1.9, 0.97, 0.5, 0)
    st = spr(f"{name}.streak", "spark", 0.5)
    for t in range(0, END_T + 1):
        k = t - t0
        if 0 <= k <= FLY + (0 if hit else 3):
            u = k / FLY
            w = u ** 1.6               # nearer is faster
            x, z = a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w
            s = 0.5 + 1.0 * w
            deg = math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))
            key_all(ob, t, (BX + x, -2.6 if u > 0.75 else -0.4, z), deg, (s * 0.75, s))  # noqa: F821  foreshortened
        else:
            key_all(ob, t, (0, 0, -60), 0, 0)  # noqa: F821
        key_all(st, t, (BX + a[0], 1.5, a[1]), 20 * k, (0, 0.9, 1.2, 0.8, 0.4)[k] if 0 <= k < 5 else 0)  # noqa: F821
    finish(ob)  # noqa: F821
    finish(st)  # noqa: F821


arrow("fx.arrow1", T_A1, SHOT_FROM["archer.one"], (2.6, 2.2), False)
HIT = Vector((TOP.x + 0.62, 0, SH.z - 0.45))   # his left shoulder
arrow("fx.arrow2", T_A2, SHOT_FROM["archer.two"], (HIT.x + SHIFT, HIT.z), True)
T_H = T_A2 + FLY
stuck = spr("k.stuck", "zug-arrow", 2.2, 0.80, 0.5, 0, kr)       # its feathers toward the archers, its head in his shoulder
for lp, uv in zip(stuck.data.loops, stuck.data.uv_layers[0].data):   # the head is inside him: cut off at the pivot
    if stuck.data.vertices[lp.vertex_index].co.x > 0:
        uv.uv.x = 0.80
for v in stuck.data.vertices:
    v.co.x = min(v.co.x, 0)
for t in range(0, END_T + 1):
    k = t - T_H
    q = 6 * math.exp(-k / 4) * math.cos(k * 2.2) if k >= 0 else 0
    aa = lerp_keys(POSE, t)[0]
    key_all(stuck, t, (HIT.x, -2.15 if k >= 0 else -60, HIT.z), -32 + q, (0.8, 1.0) if k >= 0 else 0)  # noqa: F821
finish(stuck)  # noqa: F821
bl = spr("k.blood", "blood-spray1", 1.5, 0.0, 0.0, 0, kr)
bu = spr("k.burst", "fx-burst", 1.5, 0.5, 0.5, 0, kr)
for t in range(0, END_T + 1):
    k = t - T_H
    s = (0.5, 0.8, 1.0, 1.05, 1.0, 0.8, 0.5)[k] if 0 <= k < 7 else 0
    key_all(bl, t, (HIT.x, -2.2, HIT.z), 115, s)  # noqa: F821
    key_all(bu, t, (HIT.x, -2.18, HIT.z), 0, (0.7, 1.0, 0.8)[k // 2] if 0 <= k < 6 else 0)  # noqa: F821
finish(bl)  # noqa: F821
finish(bu)  # noqa: F821

scene.frame_set(F0 + 1)
bpy.ops.wm.save_as_mainfile(filepath=str(HERE / "shot-05.blend"), compress=True)
print(f"shot 05: frames {F0 + 1}-{F0 + END_T}")
