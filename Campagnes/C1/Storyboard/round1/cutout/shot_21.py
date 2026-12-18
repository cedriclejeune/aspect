"""Shot 21: Far Reacher, still on one knee, opens his hand toward the dead W2, closes it and lifts: a violet wisp leaves his fist (whip pan
across the beach); dead hands push up out of the shingle under W2, and he comes up in jerks, grey-green, his eyes violet. W6 and W3
jump back from their friend; Hilda stares.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/shot_21.py   -> shot-21.blend
    ./render_r2.sh 21                                                                  -> render/shot-21.mp4
"""
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
NAME, SRC, AT, F0, END_T = "Shot 21", "shot-17.blend", 3390, 3714, 120
exec(compile((HERE / "r2.py").read_text(), "r2.py", "exec"))
drop("fx.")
T_OPEN, T_LIFT, T_WHIP, T_HANDS, T_UP, T_STAND = 6, 20, 26, 36, 46, 72
far = next(o for o in OB if o.type == "ARMATURE" and o.name.startswith("FarReacher"))
w2, w6, w3, hil = OB["W2"], OB["W6"], OB["W3"], OB["Hilda_side.rig"]

# ------------------------------------------------------------------ him: hand out, open; closes it; lifts
N = {"upper_arm.L": None, "forearm.L": None, "hand.L": None, "head": None}
layer(far, "far-reacher", "far_21", [
    (1, N, {"eyes": 4, "brows": 4, "mouth": 3}),
    (T_OPEN, {"upper_arm.L": 90, "forearm.L": 20, "hand.L": 0, "head": 4}, {"fh": 0, "mouth": 3}),
    (T_LIFT - 4, {"upper_arm.L": 96, "forearm.L": 14, "hand.L": 0, "head": 6}, {"fh": 1, "mouth": 5}),       # closes it
    (T_LIFT, {"upper_arm.L": 140, "forearm.L": 20, "hand.L": 0, "head": 18}, {"mouth": 2}),                   # lifts
    (END_T, {"upper_arm.L": 140, "forearm.L": 20, "hand.L": 0, "head": 18}, {})])
HF = track(far, "hand.L", 0.8)
flash("fx.fr", "rays-violet", 1.4, HF[T_LIFT] + Vector((0.5, 0, 0.2)), 0, T_LIFT, (0.5, 0.9, 1.1, 1.0, 0.8, 0.5, 0.3), -1.2, "BLENDED")
gl = soft("fx.frg", "glow-smooth-violet", 1.4)
anim_soft(gl, lambda t: (HF[t].x, -1.1, HF[t].z, 0, 1, lerp1([(0, 0), (T_OPEN, 0.3), (T_LIFT - 4, 0.6), (T_LIFT, 1), (T_WHIP + 4, 0.6), (END_T, 0.4)], t)))

# ------------------------------------------------------------------ W2: dead hands push him up; up he comes, in jerks
scene.frame_set(F0)
WL, WR = w2.location.copy(), -math.degrees(w2.rotation_euler.y)
STAND_Z = WL.z - 0.34
gk, gdone = poser(w2, "goblin", "W2_21")
DEAD = ((74, -14, 0), (60, -30, 0))
GST = ((16, -18, 0), (-16, -14, 14))


def gp(t, near, far_, spine=0, head=0, legs=GST, ear=0, **f):
    gk(max(1, t), (*near, *legs[0]), (*far_, *legs[1]), spine=spine, neck=0, head=head, **{"ear.R": ear, "ear.L": ear}, props=face(f))


gp(1, (96, 4, 0), (100, 4, 0), 2, 4, DEAD, ear=-34, eyes=2, brows=0, mouth=4)
gp(T_UP, (96, 4, 0), (100, 4, 0), 2, 4, DEAD, ear=-34)
gp(T_UP + 3, (40, 10, 0), (30, 10, 0), 30, 50, ((60, -40, 10), (40, -50, 10)), ear=-20)                  # jerk: the back
gp(T_UP + 9, (20, 10, 0), (20, 10, 0), 20, 40, ((40, -40, 10), (30, -40, 10)), ear=-10)                   # jerk: sits
gp(T_UP + 15, (60, 0, 0), (50, 0, 0), 14, -30, ((20, -30, 0), (10, -30, 10)), ear=10)                      # jerk: knees
gp(T_STAND, (90, 0, 0), (84, 0, 0), 6, -24, GST, ear=20, eyes=2, brows=0, mouth=3)                         # up: arms out, head lolling
for n, t in enumerate(range(T_STAND + 6, END_T, 6)):
    gp(t, (90 + 6 * (n % 2), 0, 0), (84 - 6 * (n % 2), 0, 0), 6, -24 + 14 * (n % 2), GST, ear=20 - 10 * (n % 2), mouth=3 if n % 2 else 2)
gdone(0, END_T)


def w2_at(t):
    if t < T_UP:
        return (WL.x, WL.y, WL.z + 0.03 * math.sin(t * 2.1) * (t > T_HANDS), WR)
    u = min((t - T_UP) / (T_STAND - T_UP), 1)
    u = (u * 4 // 1 + smooth((u * 4) % 1) ** 3) / 4       # in jerks
    return (WL.x - 0.1 * u, WL.y, WL.z + (STAND_Z - WL.z) * u, WR * (1 - u))


place(w2, w2_at)
tint(w2, (0.47, 0.53, 0.46), [(T_HANDS, 0), (T_STAND, 0.9)])
WH = track(w2, "head", 0.55)
for n in range(2):                                                                                      # violet eyes
    e = soft(f"fx.eye{n}", "glow-smooth-violet", 0.32)
    anim_soft(e, lambda t, n=n: (WH[t].x - 0.20 - 0.10 * n, WL.y - 0.4, WH[t].z + 0.02, 0, 1, lerp1([(0, 0), (T_STAND - 4, 0), (T_STAND, 1.2), (T_STAND + 6, 1)], t)))
    sp = spr(f"fx.eyes{n}", "spark-violet", 0.16)
    anim(sp, lambda t, n=n: (WH[t].x - 0.20 - 0.10 * n, WL.y - 0.42, WH[t].z + 0.02, 15 * t, 1 if t >= T_STAND - 2 else 0))
for n, (dx, deg) in enumerate(((-0.6, 10), (0.4, -12), (1.1, 6))):
    h = spr(f"fx.hand{n}", "necro-hand", 0.8, 0.5, 0.0, 0, None, "BLENDED")
    anim(h, lambda t, n=n, dx=dx, deg=deg: (WL.x + dx, WL.y - 0.3 + 0.05 * n, STAND_Z - 0.6 + 0.6 * smooth((t - T_HANDS - 2 * n) / 8) - 0.7 * smooth((t - T_STAND) / 10),
                                            deg + 6 * math.sin(t * 0.5 + n), 1 if T_HANDS + 2 * n <= t < T_STAND + 10 else 0))
for n in range(5):
    fl = spr(f"fx.flame{n}", ("necro-flame1", "necro-flame2")[n % 2], 0.6 + 0.12 * (n % 3), 0.5, 0.0, 0, None, "BLENDED")
    anim(fl, lambda t, n=n: (WL.x - 1.2 + 0.6 * n, WL.y - 0.5 - 0.02 * n, STAND_Z - 0.25, 4 * math.sin(t * 0.6 + n),
                             (lambda s: ((-1) ** ((t // 3 + n) % 2) * s, s * (0.9 + 0.2 * math.sin(t * 0.8 + n))))(max(0.001, lerp1([(0, 0), (T_HANDS - 2, 0), (T_HANDS + 6, 1), (T_STAND, 1), (T_STAND + 12, 0)], t)))))
flash("fx.ring", "ring-violet", 3.6, Vector((WL.x, 0, STAND_Z + 0.4)), 0, T_HANDS - 2, (0.4, 0.7, 0.9, 1.0, 1.05, 1.1, 1.1, 1.05, 1.0, 0.9, 0.7, 0.4), WL.y - 0.6, "BLENDED")
flash("fx.rays", "rays-violet", 4.0, Vector((WL.x, 0, STAND_Z + 0.9)), 0, T_STAND, (0.5, 0.9, 1.1, 1.0, 0.8, 0.5, 0.3), WL.y - 0.65, "BLENDED")
drops("fx.peb", ["fx-pebble1", "fx-pebble2"], 18, 3, T_HANDS, 0.4, Vector((WL.x, 0, STAND_Z - 0.1)), (-0.08, 0.08), (0.04, 0.12), g=0.012, size=(0.06, 0.12), life=12, y=WL.y - 0.7, spin=24)
# the wisp, across the beach
wp = soft("fx.wisp", "necro-wisp1", 1.2)
anim_soft(wp, lambda t: (lambda u: (HF[T_LIFT].x + (WL.x - HF[T_LIFT].x) * u, -1.0, HF[T_LIFT].z + (STAND_Z + 1.0 - HF[T_LIFT].z) * u + 1.2 * math.sin(u * math.pi), 180 if u > 0 else 0, 1.2,
                                     1 if 0 < u < 1 else 0))(min(max((t - T_LIFT) / (T_HANDS - T_LIFT), 0), 1)))

# ------------------------------------------------------------------ W6 and W3 jump back from him; Hilda stares
for n, g in enumerate((w6, w3)):
    at = g.location.copy()
    layer(g, "goblin", f"{g.name}_21", [(1, {"head": None, "spine": None}, {"eyes": 1, "brows": 1, "mouth": 1}),
                                         (T_UP + 4 + 3 * n, {"head": -10, "spine": 10}, {"eyes": 3, "brows": 0, "mouth": 4}),
                                         (T_STAND + 2, {"head": 20, "spine": 24}, {"eyes": 3, "brows": 0, "mouth": 2}),
                                         (END_T, {"head": 14, "spine": 20}, {"eyes": 3, "brows": 0, "mouth": 4})])
    place(g, lambda t, at=at, n=n: (at.x + (0.5 + 0.3 * n) * smooth((t - T_STAND - n * 2) / 8) * (t > T_STAND), at.y, at.z + 0.35 * math.sin(min(max((t - T_STAND - 2 * n) / 7, 0), 1) * math.pi)))
OB.remove(OB["W6.sword"], do_unlink=True)
sword("W6.sword", w6, lambda t: lerp1([(0, 150), (T_STAND, 150), (T_STAND + 4, 175), (END_T, 165)], t))
layer(hil, "hilda", "hilda_21", [(1, {"head": None, "spine": None}, {}), (T_UP + 6, {"head": 10, "spine": -6}, {"eyes": 3, "brows": 0, "mouth": 4}), (END_T, {"head": 12, "spine": -8}, {"eyes": 3, "brows": 0, "mouth": 2})])

# ------------------------------------------------------------------ the light dims
me = bpy.data.meshes.new("veil")
me.from_pydata([(-40, 0, -14), (40, 0, -14), (40, 0, 14), (-40, 0, 14)], [], [(0, 1, 2, 3)])
take("shot_16.py", ("veil",))
DK = [(0, 0.1), (T_LIFT, 0.4), (T_HANDS, 0.6), (T_STAND + 6, 0.6), (END_T, 0.25)]
veil("fx.veil", (0.020, 0.006, 0.05), 2.4, lambda t: 0.8 * lerp1(DK, t))


def cam_at(t):
    if t < T_WHIP:
        return lerp_keys([(0, 61.6, 2.2, 5.4), (T_LIFT, 61.6, 2.4, 5.0), (T_WHIP, 61.4, 2.4, 5.0)], t)
    return lerp_keys([(T_WHIP, 61.4, 2.4, 5.0), (T_HANDS - 2, WL.x + 0.2, 1.7, 7.2), (T_STAND, WL.x + 0.3, 1.8, 7.4), (END_T, WL.x + 0.4, 1.8, 6.6)], t)


shoot(cam_at)
save()
