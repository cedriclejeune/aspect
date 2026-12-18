"""Shot 22, side view: Hilda, hand pressed to her side, says the healing words: gold light, the wound closes to a scratch, she breathes.
Behind W6 and W3 the dead W2 lurches up close, arms out: W6 looks round at it. Hilda takes the pan off her pack, two steps, and brings it
round on W6's head: BONG. He goes over and stays down.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/shot_22.py   -> shot-22.blend
    ./render_r2.sh 22                                                                  -> render/shot-22.mp4
"""
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
NAME, SRC, AT, F0, END_T = "Shot 22", "shot-21.blend", 3834, 3834, 120
exec(compile((HERE / "r2.py").read_text(), "r2.py", "exec"))
drop("fx.", "h.")
T_HEAL, T_LURCH, T_PAN, T_GO, T_HIT = 6, 36, 50, 60, 76
hil, w6, w3, w2 = OB["Hilda_side.rig"], OB["W6"], OB["W3"], OB["W2"]
H0, X6, X3, X2 = (o.location.copy() for o in (hil, w6, w3, w2))
HX = X6.x - 1.35

# ------------------------------------------------------------------ Hilda
hk, hdone = poser(hil, "hilda", "hilda_22")
W14 = ((20, -14, -4), (-20, -10, 18))
RUN = [((50, -60, 0), (-30, -20, 20)), ((-24, -40, 20), (40, -20, 0))]
DEEP = ((46, -46, 2), (-38, -14, 34))


def hp(t, near, far, spine=0, head=0, legs=W14, sling=1, **f):
    hk(max(1, t), (*near, *legs[0]), (*far, *legs[1]), spine=spine, neck=0, head=head, sling=0, props=[("hand.R", "sling", sling), *face(f)])


hp(1, (56, 46, 0), (60, 110, 0), -4, 10, eyes=4, brows=4, mouth=5, nh=1, fh=0)
hp(T_HEAL, (40, 40, 0), (70, 110, 0), 6, -6, eyes=0, brows=1, mouth=5)                                  # eyes shut, the words
for n, t in enumerate(range(T_HEAL + 4, T_HEAL + 24, 5)):
    hp(t, (40, 40, 0), (70, 110, 0), 6 - 2 * (n % 2), -6 + 4 * (n % 2), eyes=0, brows=1, mouth=2 if n % 2 else 5)
hp(T_HEAL + 28, (40, 40, 0), (40, 70, 0), -2, 8, eyes=1, brows=1, mouth=1)                              # better
hp(T_LURCH + 4, (40, 40, 0), (40, 70, 0), -4, 10, eyes=4, brows=4, mouth=3)
hp(T_PAN - 4, (-40, -20, 0), (40, 60, 0), 4, 6, sling=0)                                                # the pan off its hook
hp(T_PAN, (-60, 40, 0), (40, 60, 0), 6, 2, sling=0, mouth=5)
hp(T_PAN + 6, (60, 70, 0), (30, 60, 0), -6, 8, sling=0, eyes=4, brows=4, mouth=3)
for n, t in enumerate(range(T_GO, T_HIT - 8, 4)):
    hp(t, (70, 60, 0), (-30 + 60 * (n % 2), 40, 0), -16, 12, RUN[n % 2], sling=0, mouth=3)
hp(T_HIT - 6, (170, 40, 0), (-20, 40, 0), 10, 10, DEEP, sling=0, eyes=4, brows=4, mouth=2)               # right up and back
hp(T_HIT - 2, (176, 46, 0), (-30, 40, 0), 14, 8, DEEP, sling=0)
hp(T_HIT, (128, 0, 0), (30, 40, 0), -20, 14, DEEP, sling=0, eyes=1, brows=4, mouth=2)                    # BONG
hp(T_HIT + 4, (118, 4, 0), (30, 40, 0), -18, 12, DEEP, sling=0)
hp(T_HIT + 16, (80, 30, 0), (20, 60, 0), -4, 8, W14, sling=0, eyes=1, brows=1, mouth=1)
hp(END_T - 6, (84, 30, 0), (10, 60, 0), 0, 6, W14, sling=0, eyes=1, brows=1, mouth=1)                    # grins
hdone(0, END_T)
place(hil, lambda t: (H0.x + (HX - H0.x) * smooth((t - T_GO) / (T_HIT - 6 - T_GO)) if t > T_GO else H0.x, H0.y,
                      H0.z + (0.12 * abs(math.sin((t - T_GO) * math.pi / 4)) if T_GO < t < T_HIT - 6 else 0)))
hilda_wound(hil, 0, drip=False, size=lambda t: 1 - 0.7 * smooth((t - T_HEAL - 6) / 18) if t > T_HEAL + 6 else 1)
# the pan: off the pack, into her fist
pm = OB["hilda_side.pan"]
for t, v in ((0, False), (T_PAN - 1, False), (T_PAN, True)):
    pm.hide_render = v
    pm.keyframe_insert("hide_render", frame=F0 + t)
pan = spr("pan", CUT / "hilda-side/pieces/pan.png", 0.62, 0.5, 0.90)
mesh = OB["hilda_side.hand.R.fist"]
PANK = [(0, 20), (T_PAN, 20), (T_HIT - 6, 10), (T_HIT - 1, 74), (T_HIT, 84), (T_HIT + 4, 92), (T_HIT + 16, 60), (END_T, 70)]
for t in range(0, END_T + 1):
    scene.frame_set(F0 + t)
    p = bone_at(hil, "hand.R")
    key_all(pan, t, (p.x, mesh.matrix_world.translation.y + 0.003, p.z), lerp1(PANK, t) + (7 * (-1) ** t * (1 - (t - T_HIT) / 20) if 0 <= t - T_HIT < 20 else 0), 1 if t >= T_PAN else 0)
finish(pan)
# the gold
scene.frame_set(F0 + T_HEAL)
SIDE = bone_at(hil, "spine", 0.5)
g = soft("fx.gold", "glow-smooth", 3.2)
anim_soft(g, lambda t: (SIDE.x, H0.y - 0.3, SIDE.z + 0.3, 0, 1 + 0.06 * math.sin(t * 0.7), lerp1([(0, 0), (T_HEAL, 0), (T_HEAL + 6, 0.8), (T_HEAL + 24, 0.8), (T_HEAL + 34, 0)], t)))
flash("fx.grays", "rays", 3.0, SIDE + Vector((0, 0, 0.3)), 0, T_HEAL + 8, (0.4, 0.7, 0.9, 1.0, 1.0, 1.0, 0.9, 0.8, 0.6, 0.4, 0.2), H0.y - 0.35, "BLENDED")
R = random.Random(3)
for n in range(10):
    sp = spr(f"fx.gsp{n}", "spark", 0.16 + 0.08 * R.random())
    x0, t0 = SIDE.x + R.uniform(-0.7, 0.7), T_HEAL + 2 + 2 * n
    anim(sp, lambda t, x0=x0, t0=t0, n=n: (x0 + 0.1 * math.sin((t - t0) * 0.4 + n), H0.y - 0.4, SIDE.z - 0.6 + 0.07 * (t - t0), 12 * t, 1 if 0 <= t - t0 < 22 else 0))

# ------------------------------------------------------------------ the dead W2 lurches up behind them
layer(w2, "goblin", "W2_22", [(1, {"upper_arm.R": None, "upper_arm.L": None, "head": None}, {}),
                              (T_LURCH, {"upper_arm.R": 100, "upper_arm.L": 96, "head": -10}, {"mouth": 2}),
                              (T_LURCH + 6, {"upper_arm.R": 110, "upper_arm.L": 104, "head": -30}, {"mouth": 3}),
                              (T_HIT, {"upper_arm.R": 104, "upper_arm.L": 98, "head": -20}, {"mouth": 2}),
                              (END_T, {"upper_arm.R": 100, "upper_arm.L": 96, "head": -24}, {"mouth": 3})])
place(w2, lambda t: (X2.x - 0.9 * (lambda u: (u * 3 // 1 + smooth((u * 3) % 1) ** 3) / 3)(min(max((t - T_LURCH) / 18, 0), 1)), X2.y, X2.z))
WH = track(w2, "head", 0.55)
for n in range(2):
    e = soft(f"fx.eye{n}", "glow-smooth-violet", 0.32)
    anim_soft(e, lambda t, n=n: (WH[t].x - 0.20 - 0.10 * n, X2.y - 0.4, WH[t].z + 0.02, 0, 1, 1))
    sp = spr(f"fx.eyes{n}", "spark-violet", 0.16)
    anim(sp, lambda t, n=n: (WH[t].x - 0.20 - 0.10 * n, X2.y - 0.42, WH[t].z + 0.02, 15 * t, 1))

# ------------------------------------------------------------------ W6: looks round at it; the pan; down.  W3: backs off
k6, d6 = poser(w6, "goblin", "W6_22")
GST, GLU = ((16, -18, 0), (-16, -14, 14)), ((46, -40, 0), (-36, -10, 26))


def g(t, near, far_, spine=0, head=0, legs=GST, ear=0, **f):
    k6(max(1, t), (*near, *legs[0]), (*far_, *legs[1]), spine=spine, neck=0, head=head, **{"ear.R": ear, "ear.L": ear}, props=face(f))


g(1, (110, 30, 0), (50, 60, 0), 20, 14, eyes=3, brows=0, mouth=4, nh=4, fh=1)
g(T_LURCH + 6, (90, 40, 0), (50, 60, 0), 16, -30, ear=30, eyes=3, brows=0, mouth=2)                       # looks round at it
g(T_HIT - 8, (100, 30, 0), (50, 60, 0), 14, -34, ear=30, eyes=3, brows=0, mouth=4)
g(T_HIT - 2, (100, 30, 0), (50, 60, 0), 10, 10, ear=10, eyes=3, brows=0, mouth=2)                         # back round: too late
g(T_HIT + 1, (40, 10, 0), (30, 10, 0), 30, 50, ((60, -40, 10), (40, -50, 10)), ear=40, eyes=2, brows=2, mouth=2)
g(T_HIT + 10, (100, 10, 0), (110, 10, 0), 4, 10, ((70, -30, 10), (50, -60, 10)), ear=-30, eyes=2, mouth=4)
g(END_T, (96, 4, 0), (100, 4, 0), 2, 4, ((74, -14, 0), (60, -30, 0)), ear=-34, eyes=2, mouth=4)
d6(0, END_T)
fall_dead(w6, T_HIT + 1, back=0.7)
OB.remove(OB["W6.sword"], do_unlink=True)
sword("W6.sword", w6, lambda t: lerp1([(0, 165), (T_LURCH + 6, 150), (T_HIT, 140), (T_HIT + 10, 40), (END_T, 20)], t))
layer(w3, "goblin", "W3_22", [(1, {"head": None, "spine": None}, {}), (T_LURCH + 8, {"head": -30, "spine": 16}, {"eyes": 3, "brows": 0, "mouth": 4}),
                              (T_HIT + 2, {"head": 10, "spine": 20}, {"eyes": 3, "brows": 0, "mouth": 2}), (END_T, {"head": 14, "spine": 10}, {"eyes": 3, "brows": 2, "mouth": 3})])
place(w3, lambda t: (X3.x + 0.6 * smooth((t - T_HIT - 2) / 10) * (t > T_HIT + 2), X3.y, X3.z + 0.25 * math.sin(min(max((t - T_HIT - 2) / 7, 0), 1) * math.pi)))
scene.frame_set(F0 + T_HIT)
HD6 = bone_at(w6, "head", 0.6)
flash("fx.bong", "fx-burst", 1.6, HD6, 0, T_HIT, (0.8, 1.2, 1.2, 1.0, 0.7, 0.4), -1.6)
flash("fx.brays", "rays", 3.4, HD6, 0, T_HIT, (0.6, 1.0, 1.2, 1.1, 0.9, 0.6, 0.3), -1.55, "BLENDED")
drops("fx.peb", ["fx-pebble1", "fx-pebble2"], 14, 5, T_HIT + 9, 0.2, Vector((X6.x + 0.8, 0, X6.z - 0.2)), (-0.08, 0.08), (0.04, 0.11), g=0.011, size=(0.07, 0.14), life=12, y=-0.8, spin=24)


def cam_at(t):
    x, z, o = lerp_keys([(0, 47.6, 1.5, 6.4), (T_HEAL + 20, 47.3, 1.35, 5.4), (T_LURCH - 2, 47.6, 1.5, 6.4), (T_LURCH + 4, 48.9, 1.8, 7.6), (T_HIT - 4, 48.8, 1.7, 7.0), (T_HIT + 2, 48.7, 1.6, 6.6), (END_T, 48.6, 1.6, 7.0)], t)
    k = t - T_HIT
    s = 0.15 * (1 - k / 10) * (-1) ** t if 0 <= k < 10 else 0
    return x + s, z + 0.5 * s, o


shoot(cam_at)
save()
