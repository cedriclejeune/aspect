"""Shot 06, still over Kramus' shoulder: the camera pans back right from the archers; W3, W6 and W2 swarm him as he backs away
step by step. W2's first blow is parried, W3's axe bites his left shoulder, W6's slash goes over his head, W2 cuts his right arm,
W6 stabs him in the side.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/shot_06.py   -> shot-06.blend
    ./render_06.sh                                                                    -> render/shot-06.mp4

Opens shot-05.blend (sets, archers, Kramus' back, the three goblins) and re-keys it. Times are frames into the shot.
"""
import ast
import json
import math
import random
from pathlib import Path

import bpy
from bpy_extras import anim_utils  # noqa: F401  (used by the borrowed functions)
from mathutils import Vector

HERE = Path(__file__).resolve().parent
ASSETS = HERE / "assets"
CUT = HERE.parents[4] / "rules/art/characters/cutout"
F5, F0 = 894, 1068
END_T = 160
T_PAN, PAN_N = 8, 24
T_PARRY, T_AXE, T_MISS, T_ARM, T_STAB = 54, 70, 88, 106, 124
SHIFT0, SHIFT1 = 4.6, 1.75            # where Kramus stands in the frame: at the end of shot 05, after the pan
BX, HZ = -16.0, 0.55
bpy.ops.wm.open_mainfile(filepath=str(HERE / "shot-05.blend"))
scene = bpy.context.scene
scene.name = "Shot 06"


def take(path, names, consts=()):
    for node in ast.parse((HERE / path).read_text()).body:
        if isinstance(node, ast.FunctionDef) and node.name in names:
            exec(compile(ast.Module([node], []), path, "exec"), globals())


take("shot_01_test.py", ("image_mat", "plane", "hold_keys"))
take("shot_02.py", ("smooth", "key_loc", "finish", "key_all", "key_line"))
take("shot_05.py", ("spr", "empty", "key_s", "key_r", "lerp_keys"))
OB = bpy.data.objects
AXF = json.loads((CUT / "goblin/pieces/axes.json").read_text())

# ------------------------------------------------------------------ what shot 05 left
scene.frame_set(F5)                   # its frame 0: Kramus in Ced's pose
kr, head, hand, fore, upper, spear, glow, rays = (OB[n] for n in ("kramus", "k.head", "k.hand", "k.fore", "k.upper", "k.spear", "k.glow", "k.rays"))
Q0 = Vector((hand.location.x, 0, hand.location.z))
HEAD = head.location.copy()
ANG0 = -spear.rotation_euler.y + math.pi / 2
L0 = max(v.co.z for v in spear.data.vertices)
DEPTH = {o.name: o.location.y for o in (hand, fore, upper, spear)}
TX, TZ = Q0.x + L0 * math.cos(ANG0), Q0.z + L0 * math.sin(ANG0)
TOP = Vector((OB["k.torso"].location.x, 0, OB["k.torso"].location.z))
TW = 1079 * 0.0042
print("KRAMUS", Q0, math.degrees(ANG0), L0, TX, TZ, OB["k.torso"].dimensions, TOP)

# the archers go on cackling while they are in frame: the last ten frames of shot 05, again and again
for ob in list(OB):
    if ob.name.startswith("archer.") and ob.animation_data and ob.animation_data.action:
        act = ob.animation_data.action
        for cb in anim_utils.action_get_channelbag_for_slot(act, ob.animation_data.action_slot).fcurves:
            vals = [cb.evaluate(F5 + 165 + (t % 10)) for t in range(0, 41)]
            for t, v in enumerate(vals):
                cb.keyframe_points.insert(F0 + t + (0 if t else 0), v)
        finish(ob)  # noqa: F821
for ob in (OB["Camera"], OB["front"], OB["setA"], kr, head, hand, fore, upper, spear, glow, rays, OB["k.shaft"]):
    ob.animation_data_clear()
OB["k.shaft"].location = (0, 0, -60)
for n in ("gob.sword", "gob.shield", "W3.weapon", "W3.shield", "W2.weapon", "W2.shield", "W2.hat"):
    OB[n].animation_data_clear()
scene.frame_start, scene.frame_end = F0 + 1, F0 + END_T
cam, front, A = OB["Camera"], OB["front"], OB["setA"]
JOLTS = ((T_PARRY, 0.05), (T_AXE, 0.14), (T_ARM, 0.12), (T_STAB, 0.15))
SH = {}                               # Kramus' place: his own x 0 in the world
CAM = {}
for t in range(0, END_T + 1):
    u = smooth((t - T_PAN) / PAN_N) if t > T_PAN else 0  # noqa: F821
    x = BX * (1 - u)
    sx = sum(a * (t0 + 6 - t) / 6 * (-1) ** t for t0, a in JOLTS if t0 <= t < t0 + 6)
    bob = 0.03 * abs(math.sin(t * math.pi / 9)) if t > T_PAN + PAN_N else 0
    key_loc(cam, t, (x + sx, -20, bob))  # noqa: F821
    SH[t] = x + SHIFT0 + (SHIFT1 - SHIFT0) * u
    CAM[t] = x
    key_loc(front, t, (SH[t], 0, 0))  # noqa: F821
    back = min(max((t - 26) / (END_T - 26), 0), 1)
    key_s(A, t, 1.32 - 0.30 * back - 0.008 * math.sin(t * math.pi / 9) * (t > 26))   # he backs away: the beach recedes, step by step  # noqa: F821
for o in (cam, front, A):
    finish(o)  # noqa: F821

# ------------------------------------------------------------------ Kramus
#        frame, arm forward, spear's tip x, z, body x, body z, head turn
E5 = (-0.06, TX + 0.26, TZ - 0.34, 0.33, -0.25, 4)
G = (0.0, TX, TZ, 0.0, 0.10, 0)       # on guard
POSE = [(0, *E5), (T_PAN - 2, *E5), (T_PAN + 4, -0.05, TX + 0.3, TZ + 0.2, 0.3, -0.12, 9), (T_PAN + PAN_N, *G),
        (38, 0.1, TX + 0.35, TZ + 0.3, 0.10, 0.1, 3), (45, -0.1, TX - 0.5, TZ + 0.1, -0.1, 0.1, -4),          # the point from one to the other
        (T_PARRY - 3, 0.05, TX - 0.2, TZ + 1.1, 0.05, 0.12, 5), (T_PARRY, 0.1, TX - 0.35, TZ + 1.5, -0.10, 0.02, 7),
        (T_PARRY + 7, 0, TX - 0.2, TZ + 0.7, 0, 0.1, 2), (T_AXE - 1, 0, TX, TZ + 0.3, 0, 0.1, 0),
        (T_AXE + 2, -0.15, TX + 0.35, TZ - 0.55, 0.35, -0.28, 13), (T_AXE + 9, -0.05, TX + 0.2, TZ - 0.1, 0.18, -0.06, 5),
        (T_MISS - 4, 0, TX, TZ, 0.05, 0.02, 2), (T_MISS - 1, -0.1, TX - 0.2, TZ - 0.5, -0.15, -0.75, -5), (T_MISS + 5, -0.1, TX - 0.2, TZ - 0.5, -0.15, -0.72, -6),
        (T_MISS + 12, 0, TX, TZ + 0.1, 0, 0.0, 0), (T_ARM - 1, 0, TX + 0.1, TZ + 0.1, 0, 0.0, 3),
        (T_ARM + 2, -0.2, TX - 0.6, TZ - 0.75, -0.40, -0.22, -12), (T_ARM + 9, -0.15, TX - 0.3, TZ - 0.6, -0.22, -0.12, -6),
        (T_STAB - 1, -0.1, TX - 0.1, TZ - 0.4, -0.12, -0.08, -2),
        (T_STAB + 2, -0.25, TX - 0.4, TZ - 1.0, -0.38, -0.40, 10), (T_STAB + 12, -0.2, TX - 0.1, TZ - 1.0, -0.2, -0.36, 8),
        (END_T, -0.2, TX - 0.1, TZ - 1.1, -0.22, -0.48, 6)]
BODY = {}
for t in range(0, END_T + 1):
    aa, tx, tz, bx, bz, ht = lerp_keys(POSE, t)  # noqa: F821
    walk = min(max((t - 28) / 8, 0), 1) * (0.55 if t > T_STAB else 1)
    bob = 0.08 * abs(math.sin(t * math.pi / 9)) * walk + 0.015 * math.sin(t * 0.35)
    sway = 0.09 * math.sin(t * math.pi / 9) * walk
    kx, kz = bx + sway, bz - bob
    BODY[t] = (SH[t] + kx, kz)
    key_loc(kr, t, (kx, 0, kz))  # noqa: F821
    key_r(kr, t, 0)  # noqa: F821
    key_loc(head, t, (HEAD.x + 0.02 * ht, HEAD.y, HEAD.z - 0.5 * bob))  # noqa: F821
    key_r(head, t, ht)  # noqa: F821
    f = Q0 + Vector((math.cos(ANG0), 0, math.sin(ANG0))) * aa
    tp = Vector((tx - bx - sway * 0.5, 0, tz - bz + bob * 0.5))
    d = tp - f
    ang = math.atan2(d.z, d.x)
    key_loc(spear, t, (f.x, DEPTH["k.spear"], f.z))  # noqa: F821
    key_r(spear, t, math.degrees(ang) - 90)  # noqa: F821
    key_s(spear, t, (1, d.length / L0))  # noqa: F821
    for ob, rot_, follow in ((hand, 1, 1.0), (fore, 1, 1.0), (upper, 0, 0.35)):
        p_ = Q0 + (f - Q0) * follow
        key_loc(ob, t, (p_.x, DEPTH[ob.name], p_.z))  # noqa: F821
        key_r(ob, t, math.degrees(ang - ANG0) * rot_)  # noqa: F821
    pulse = (0.7 + 0.1 * math.sin(t * 1.1)) * (1 - 0.35 * min(max((t - T_STAB) / 12, 0), 1))
    for o, y_, k_ in ((glow, -1.2, 1), (rays, -1.21, 0.9)):
        key_loc(o, t, (tp.x, y_, tp.z))  # noqa: F821
        key_s(o, t, pulse * k_)  # noqa: F821
    key_r(rays, t, -4 * t)  # noqa: F821
for o in (kr, head, hand, fore, upper, spear, glow, rays):
    finish(o)  # noqa: F821


def on_k(t, x, z):
    """A point of Kramus (his own frame, shot 05's coordinates) in the world at T."""
    return Vector((BODY[t][0] + x, BODY[t][1] + z))


P_AXE = on_k(T_AXE, TOP.x + 0.78, -1.72)          # the left shoulder
P_ARM = on_k(T_ARM, TOP.x + TW * 0.855, -1.80)     # the right arm
P_STAB = on_k(T_STAB, TOP.x + TW * 0.935, -2.22)   # the right side
P_PARRY = Vector((BODY[T_PARRY][0] + Q0.x * 0.45 + (TX - 0.35) * 0.55, BODY[T_PARRY][1] + Q0.z * 0.45 + (TZ + 1.4) * 0.55))
P_MISS = on_k(T_MISS - 4, HEAD.x, 1.0)

# ------------------------------------------------------------------ the three goblins
idle = next(a for a in bpy.data.actions if a.name.split(".")[0] == "idle")
H_ = lambda rg, n: rg.pose.bones[n]  # noqa: E731
wrap = lambda a: (a + 180) % 360 - 180  # noqa: E731
xz = lambda v: Vector((v.x, v.z))  # noqa: E731
ang_ = lambda v: math.degrees(math.atan2(v.y, v.x))  # noqa: E731


def swarmer(rig, y, place, wside, weapon, wlen, base, strikes, shield, hat, beat, faces, hurt=False):
    """PLACE: (t, x, size). WSIDE: the hand with the weapon ('R' is screen left). STRIKES: (t_hit, point, blade angle at the windup,
    at the hit, share of the blade's length that reaches the point, in front of Kramus?). BASE: blade angle held up."""
    rg = OB[rig]
    rg.animation_data_clear()
    rg.animation_data_create()
    for pb in rg.pose.bones:
        pb.rotation_euler = (0, 0, 0)
        pb.scale = (1, 1, 1)
    st = rg.animation_data.nla_tracks.new().strips.new("idle", F0 - 20 - beat, idle)
    st.repeat = 10
    hd = H_(rg, "head")
    for t, e, b, m in faces:
        for prop, v in (("eyes", e), ("brows", b), ("mouth", m)):
            hd[prop] = v
            hd.keyframe_insert(f'["{prop}"]', frame=F0 + t)
    for h in ("hand.R", "hand.L"):
        H_(rg, h)["pose"] = 4
        H_(rg, h).keyframe_insert('["pose"]', frame=F0)
    rest = rg.data.bones
    R0 = {f"{b}.{s}": (xz(rest[f"{b}.{s}"].head_local), xz(rest[f"{b}.{s}"].tail_local)) for b in ("upper_arm", "forearm", "hand") for s in "RL"}
    out = -1 if R0[f"upper_arm.{wside}"][0].x < 0 else 1

    def put(bn, deg, f, along=None):
        i_, sg = AXF[bn]
        H_(rg, bn).rotation_euler[i_] = math.radians(wrap(deg)) * sg
        H_(rg, bn).keyframe_insert("rotation_euler", index=i_, frame=F0 + f)
        if along is not None:
            H_(rg, bn).scale[1] = along
            H_(rg, bn).keyframe_insert("scale", index=1, frame=F0 + f)

    def reach(side, target, f):
        """The arm to TARGET (rig's own units): bent at the elbow, or straight and stretched a little when it is too far."""
        s0 = R0[f"upper_arm.{side}"][0]
        u, w = (R0[f"{b}.{side}"][1] - R0[f"{b}.{side}"][0] for b in ("upper_arm", "forearm"))
        d = target - s0
        sign = 1 if s0.x < 0 else -1
        full = u.length + w.length
        k = min(max(d.length / full, 1.0), 1.35)
        D = min(max(d.length, abs(u.length - w.length) + 0.02), full - 0.001)
        cs = math.degrees(math.acos((u.length ** 2 + D ** 2 - w.length ** 2) / (2 * u.length * D)))
        ud = ang_(d) + sign * cs
        e = s0 + Vector((math.cos(math.radians(ud)), math.sin(math.radians(ud)))) * u.length
        fd = ang_(s0 + d.normalized() * D - e)
        a, b = wrap(ud - ang_(u)), wrap(fd - ang_(w))
        put(f"upper_arm.{side}", a, f, k)
        put(f"forearm.{side}", b - a, f, 1.0)
        put(f"hand.{side}", 0, f, 1 / k)

    wpn, shd, cap = OB[weapon], OB[shield] if shield else None, OB[hat] if hat else None
    cut = None
    if hurt:
        cut = spr(f"{rig}.wound", "blood-puddle2", 0.42)  # noqa: F821
    sh = R0[f"upper_arm.{wside}"][0]
    track = []
    for t in range(0, END_T + 1):
        t2 = t - t % 2
        x, s = lerp_keys(place, t)  # noqa: F821
        tilt = hop = 0.0
        run = any(t0 <= t < t1 and abs(a1 - a0) + abs(b1 - b0) > 0.12 for (t0, a0, b0), (t1, a1, b1) in zip(place, place[1:]))
        hop = (0.16 if run else 0.05) * abs(math.sin((t2 + beat) * math.pi / (8 if run else 10)))
        tilt = (4 if run else 2) * math.sin((t2 + beat) * math.pi / (8 if run else 10))
        lean = 0.0
        for T, p, *_ in strikes:
            k = t - T
            c = -0.5 * smooth((k + 14) / 8) if -14 <= k < -4 else (-0.5 + 1.5 * ((k + 4) / 4) ** 2) if -4 <= k < 0 else 1.0 if 0 <= k < 5 else 1 - smooth((k - 5) / 9) if 5 <= k < 14 else 0  # noqa: F821
            lean += c
        toward = 1 if x < 0 else -1
        x += 0.22 * lean * toward
        s *= 1 + 0.07 * max(lean, 0) - 0.02 * max(-lean, 0)
        tilt += -7 * lean * toward
        feet = HZ - 0.15 - 2.30 * s + hop
        key_loc(rg, t, (x, y, feet))  # noqa: F821
        key_r(rg, t, tilt)  # noqa: F821
        key_s(rg, t, s)  # noqa: F821
        c_, s_ = math.cos(math.radians(tilt)), math.sin(math.radians(tilt))
        to_local = lambda p: Vector(((p.x - x) * c_ + (p.y - feet) * s_, -(p.x - x) * s_ + (p.y - feet) * c_)) / s  # noqa: E731
        shake = 0.07 * math.sin((t2 + beat) * math.pi / 6)
        tgt, deg, fore_ = sh + Vector((out * 0.42, 0.05 + shake)), base + 60 * shake, False
        for T, p, d0, d1, share, infront in strikes:
            k = t - T
            if -14 <= k < 14:
                up = sh + Vector((out * 0.30, 0.55))
                dv = Vector((math.cos(math.radians(d1)), math.sin(math.radians(d1))))
                hit = to_local(p - dv * wlen * s * share)
                if k < -4:
                    q = smooth((k + 14) / 8)  # noqa: F821
                    tgt, deg = tgt.lerp(up, q), deg + (d0 - deg) * q
                elif k < 5:
                    q = min(max((k + 4) / 4, 0), 1) ** 2
                    tgt, deg = up.lerp(hit, q), d0 + (d1 - d0) * q
                else:
                    q = smooth((k - 5) / 9)  # noqa: F821
                    tgt, deg = hit.lerp(tgt, q), d1 + (deg - d1) * q
                fore_ = infront and -1 <= k < 7
        reach(wside, tgt, t)
        track.append((x, s, deg, fore_))
        if shield:
            o2 = "L" if wside == "R" else "R"
            s2 = R0[f"upper_arm.{o2}"][0]
            reach(o2, s2 + Vector((0.30 if s2.x > 0 else -0.30, -0.42 + 0.5 * shake)), t)
    finish(rg)  # noqa: F821
    for t, (x, s, deg, fore_) in enumerate(track):
        scene.frame_set(F0 + t)
        mid = lambda n: (rg.matrix_world @ H_(rg, n).head).lerp(rg.matrix_world @ H_(rg, n).tail, 0.5)  # noqa: E731
        p = mid(f"hand.{wside}")
        key_loc(wpn, t, (p.x, -2.4 if fore_ else y - 0.11, p.z))  # noqa: F821
        key_r(wpn, t, deg - (90 if "W3" in weapon else 0))  # noqa: F821
        key_s(wpn, t, s)  # noqa: F821
        if shd:
            p = mid("hand." + ("L" if wside == "R" else "R"))
            key_loc(shd, t, (p.x - 0.05 * s, y - 0.12, p.z + 0.1 * s))  # noqa: F821
            key_s(shd, t, s)  # noqa: F821
        if cap:
            a_, b_ = rg.matrix_world @ hd.head, rg.matrix_world @ hd.tail
            d = b_ - a_
            q = a_.lerp(b_, 0.57)
            key_loc(cap, t, (q.x, y - 0.1, q.z))  # noqa: F821
            key_r(cap, t, math.degrees(math.atan2(d.z, d.x)) - 90)  # noqa: F821
            key_s(cap, t, s)  # noqa: F821
        if cut:
            sp = H_(rg, "spine")
            q = (rg.matrix_world @ sp.head).lerp(rg.matrix_world @ sp.tail, 0.62)
            key_all(cut, t, (q.x, y - 0.08, q.z), 70, (s, s * 1.1))  # noqa: F821
    for o in (wpn, shd, cap, cut):
        if o:
            finish(o)  # noqa: F821


# the eyes / brows / mouths: 4 3 3 = angry grin as in shot 05
MAD, YELL, GLEE = (4, 3, 3), (4, 3, 2), (1, 1, 1)
def faces(hits, off=0):
    out = [(0, *MAD)]
    for T in hits:
        out += [(T - 8, *YELL), (T + 6, *MAD)]
    return sorted(out + [(T_STAB + 12 + off, *GLEE)])


OB["gob.shield"].location = (0, 0, -60)           # knocked out of W6's hand in shot 05
swarmer("W3", 2.6, [(0, 1.0, 1.10), (24, 0.4, 1.12), (58, -3.35, 1.50), (T_AXE, -3.35, 1.55), (END_T, -3.2, 1.68)], "R", "W3.weapon", 0.86, 105,
        [(T_AXE, P_AXE + Vector((0, 0.18)), 120, -14, 0.92, True)], "W3.shield", None, 3, faces([T_AXE], 4))
swarmer("W2", 1.6, [(0, 3.5, 1.10), (24, 3.4, 1.15), (46, 3.85, 1.52), (T_STAB, 3.85, 1.56), (END_T, 3.8, 1.68)], "R", "W2.weapon", 1.32, 116,
        [(T_PARRY, P_PARRY, 95, 192, 0.75, False), (T_ARM, P_ARM, 90, 207, 0.90, True)], "W2.shield", "W2.hat", 6, faces([T_PARRY, T_ARM], 8))
swarmer("gob", 2.2, [(0, 2.2, 1.06), (24, 2.0, 1.10), (56, 1.5, 1.42), (T_MISS, 1.5, 1.46), (END_T, 1.45, 1.58)], "L", "gob.sword", 1.32, 70,
        [(T_MISS, P_MISS, 80, 176, 0.95, False), (T_STAB, P_STAB, 150, 216, 0.97, True)], None, None, 0, faces([T_MISS, T_STAB]), True)


# ------------------------------------------------------------------ the blows
def flash(name, img, w, at, deg, t0, scales, y, px=0.5, pz=0.5):
    ob = spr(name, img, w, px, pz)  # noqa: F821
    for t in range(0, END_T + 1):
        k = t - t0
        key_all(ob, t, (at[0], y, at[1]), deg, scales[k] if 0 <= k < len(scales) else 0)  # noqa: F821
    finish(ob)  # noqa: F821


flash("fx6.parry", "spark", 1.3, P_PARRY, 0, T_PARRY, (0.7, 1.2, 1.2, 0.8, 0.5), -2.6)
flash("fx6.parry2", "fx-burst", 1.2, P_PARRY, 20, T_PARRY, (0.8, 1.0, 0.8, 0.4), -2.55)
R = random.Random(6)
for n, (T, p, deg) in enumerate(((T_AXE, P_AXE, 100), (T_ARM, P_ARM, 20), (T_STAB, P_STAB, -10))):
    flash(f"fx6.burst{n}", "fx-burst", 1.5, p, 30 * n, T, (0.8, 1.1, 1.0, 0.8, 0.5), -2.6)
    flash(f"fx6.blood{n}", f"blood-spray{1 + n % 2}", 1.7, p, deg, T + 1, (0.5, 0.8, 1.0, 1.08, 1.08, 1.0, 0.8, 0.5), -2.65, 0.0, 0.0)
    for m in range(14):
        ob = spr(f"fx6.drop{n}.{m}", f"blood-drop{1 + m % 3}", R.uniform(0.07, 0.15))  # noqa: F821
        a, v = math.radians(R.uniform(20, 160)), R.uniform(0.05, 0.16)
        vx, vz = v * math.cos(a), v * math.sin(a) + 0.04
        for t in range(0, END_T + 1):
            k = t - T
            key_all(ob, t, (p[0] + vx * k, -2.7 - 0.01 * m, p[1] + vz * k - 0.012 * k * k), math.degrees(math.atan2(vz - 0.024 * k, vx)) + 90,  # noqa: F821
                    1 if 0 <= k < 24 else 0)
        finish(ob)  # noqa: F821
    # the cut stays, red on the robe
    at = p - Vector(BODY[T])
    ct = spr(f"k.cut{n}", "blood-drop2", 0.13, 0.5, 0.75, 0, kr)  # noqa: F821
    for t in range(0, END_T + 1):
        key_all(ct, t, (at.x - (0.10 if n == 1 else 0), -2.3, at.y), 0, (1.1, 1.4 + 0.02 * min(max(t - T, 0), 40)) if t >= T + 5 else 0)  # noqa: F821
    finish(ct)  # noqa: F821

scene.frame_set(F0 + 1)
bpy.ops.wm.save_as_mainfile(filepath=str(HERE / "shot-06.blend"), compress=True)
print(f"shot 06: frames {F0 + 1}-{F0 + END_T}")
