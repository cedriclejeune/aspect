"""Shot 14b, side view, straight on from 14: Hilda is still watching W2 sit up when W6 and W3 come at her. W6 hops over W2 and slashes:
she gets her sling arm up, the blade opens it. W3's axe comes down, a natural 20: it bites into her side, she is thrown back and drops to a
knee. She gets up, a hand on the wound, and glares; they cackle.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/shot_14b.py   -> shot-14b.blend
    ./render_r2.sh 14b                                                                  -> render/shot-14b.mp4
"""
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
NAME, SRC, AT, F0, END_T = "Shot 14b", "shot-14.blend", 2316, 2954, 104
exec(compile((HERE / "r2.py").read_text(), "r2.py", "exec"))
drop("fx.")
T_GO, T_S1, T_C, T_KNEE, T_UP = 6, 26, 50, 62, 80
GST, GLU = ((16, -18, 0), (-16, -14, 14)), ((46, -40, 0), (-36, -10, 26))
GBK = ((10, -30, 10), (-30, -20, 20))
RUN = (((40, -50, 10), (-30, -20, 20)), ((-30, -20, 20), (40, -50, 10)))

# ------------------------------------------------------------------ Hilda
hil = OB["Hilda_side.rig"]
HX = hil.location.copy()
hk, hdone = poser(hil, "hilda", "hilda_14b")
W14, THRUST = ((20, -14, -4), (-20, -10, 18)), ((34, -42, 10), (-30, -8, 10))
BACK = ((-20, -10, 10), (30, -40, 20))
KNEE = ((104, -150, 46), (20, -120, 90))


def hp(t, near, far, spine=0, head=0, sling=0.0, legs=W14, **f):
    hk(max(1, t), (*near, *legs[0]), (*far, *legs[1]), spine=spine, neck=0, head=head, sling=sling - (spine + sum(near)), props=[("hand.R", "sling", 1), *face(f)])


for n, t in enumerate(range(1, T_GO + 8, 6)):
    hp(t, (40, 30 + 8 * (n % 2), 0), (20, 60, 0), -4 + 3 * (n % 2), 8 - 4 * (n % 2), sling=14 * (-1) ** n, eyes=1, brows=1, mouth=1, nh=1, fh=0)
hp(T_GO + 10, (40, 30, 0), (20, 60, 0), 4, 12, eyes=3, brows=0, mouth=4)                       # !
hp(T_S1 - 6, (60, 40, 0), (40, 80, 0), -6, 6, eyes=4, brows=4, mouth=3)
hp(T_S1 - 1, (118, 2, 0), (40, 90, 0), -12, -8, legs=BACK, eyes=2, brows=2, mouth=3)         # arm up
hp(T_S1 + 2, (104, 20, 0), (30, 90, 0), -18, -12, legs=BACK, eyes=2, brows=2, mouth=2)       # the blade opens it
hp(T_S1 + 8, (60, 80, 0), (20, 70, 0), -10, -4, legs=BACK, eyes=2, mouth=3)
hp(T_C - 8, (70, 60, 0), (40, 80, 0), -4, 8, eyes=3, brows=0, mouth=4)                        # sees the axe go up
hp(T_C - 2, (110, 40, 0), (80, 80, 0), -8, 12, legs=BACK, eyes=3, brows=0, mouth=4)
hp(T_C + 1, (40, 70, 0), (-40, 60, 0), -34, -20, legs=BACK, eyes=2, brows=2, mouth=2)         # struck
hp(T_C + 5, (20, 80, 0), (-60, 60, 0), -40, -24, legs=BACK, eyes=2, mouth=2)
hp(T_KNEE, (30, 90, 0), (60, 110, 0), 30, -14, legs=KNEE, eyes=2, brows=2, mouth=3)           # a knee; her hand to her side
for n, t in enumerate(range(T_KNEE + 4, T_UP, 4)):
    hp(t, (30 + 4 * (n % 2), 90, 0), (60, 110, 0), 30 - 4 * (n % 2), -16 + 4 * (n % 2), legs=KNEE, eyes=2, brows=2, mouth=3 if n % 2 else 5)
hp(T_UP + 8, (40, 60, 0), (60, 110, 0), 8, 0, legs=BACK, eyes=4, brows=4, mouth=5)            # up
hp(T_UP + 14, (50, 50, 0), (60, 110, 0), -2, 8, eyes=4, brows=4, mouth=3)
hp(END_T - 4, (56, 46, 0), (60, 110, 0), -4, 10, eyes=4, brows=4, mouth=5)
hdone(0, END_T)


def h_at(t):
    u = smooth((t - T_C) / 8) if t > T_C else 0
    s = smooth((t - T_S1) / 6) if t > T_S1 else 0
    return (HX.x - 0.25 * s - 0.75 * u, HX.y, HX.z)


place(hil, h_at)
hilda_wound(hil, T_C + 1)

# ------------------------------------------------------------------ W6 (sword) and W3 (axe)
w6, w3 = OB["W6"], OB["W3"]
X6, X3 = w6.location.copy(), w3.location.copy()
k6, d6 = poser(w6, "goblin", "W6_14b")
k3, d3 = poser(w3, "goblin", "W3_14b")


def g(k, t, near, far_, spine=0, head=0, legs=GST, ear=0, **f):
    k(max(1, t), (*near, *legs[0]), (*far_, *legs[1]), spine=spine, neck=0, head=head, **{"ear.R": ear, "ear.L": ear}, props=face(f))


g(k6, 1, (60, 70, -30), (40, 70, 0), -6, 4, eyes=4, brows=4, mouth=3, nh=4, fh=1)
for n, t in enumerate(range(T_GO, T_S1 - 8, 3)):
    g(k6, t, (80, 60, -20), (30, 70, 0), -14, 10, RUN[n % 2], ear=16 - 20 * (n % 2), mouth=2)
g(k6, T_S1 - 6, (140, 40, 10), (30, 60, 0), 14, 8, GBK, ear=-10, mouth=2)
g(k6, T_S1 - 2, (146, 44, 14), (30, 60, 0), 16, 6, GBK)
g(k6, T_S1, (102, 10, -44), (0, 50, 0), -20, 10, GLU, ear=26, mouth=2)                       # slash
g(k6, T_S1 + 4, (96, 14, -40), (0, 50, 0), -16, 8, GLU, mouth=1)
g(k6, T_C - 6, (80, 40, -20), (30, 60, 0), -4, 10, GST, eyes=1, brows=1, mouth=1)
for n, t in enumerate(range(T_C + 4, END_T, 5)):                                              # cackles
    g(k6, t, (110 + 8 * (n % 2), 30, 0), (50, 60, 0), 8 if n % 2 else 2, 14 if n % 2 else 2, GST, ear=14 if n % 2 else -10, eyes=1, brows=1, mouth=2 if n % 2 else 1)
d6(0, END_T)
g(k3, 1, (60, 70, -30), (40, 70, 0), -6, 4, eyes=4, brows=4, mouth=3, nh=4, fh=1)
for n, t in enumerate(range(T_GO + 4, T_C - 14, 3)):
    g(k3, t, (70, 60, -20), (30, 70, 0), -14, 10, RUN[n % 2], ear=16 - 20 * (n % 2), mouth=2)
g(k3, T_C - 12, (150, 50, 20), (30, 60, 0), 20, 14, GBK, ear=-14, eyes=1, brows=1, mouth=1)     # the axe right up
g(k3, T_C - 4, (160, 54, 24), (30, 60, 0), 22, 10, GBK, ear=-18, eyes=3, mouth=2)
g(k3, T_C, (96, 4, -50), (-10, 50, 0), -26, 12, GLU, ear=30, eyes=2, mouth=2)                   # down: 20
for t in (T_C + 1, T_C + 2, T_C + 3):
    g(k3, t, (94, 4, -50), (-10, 50, 0), -26, 12, GLU, ear=30)
g(k3, T_C + 8, (100, 10, -40), (0, 50, 0), -16, 8, GLU, eyes=1, brows=1, mouth=1)
for n, t in enumerate(range(T_C + 14, END_T, 5)):
    g(k3, t, (120 - 8 * (n % 2), 30, 0), (50, 60, 0), 2 if n % 2 else 8, 2 if n % 2 else 14, GST, ear=-10 if n % 2 else 14, eyes=1, brows=1, mouth=1 if n % 2 else 2)
d3(0, END_T)
E6, E3 = HX.x + 1.45, HX.x + 1.75


def w6_at(t):
    u = smooth((t - T_GO) / (T_S1 - 8 - T_GO)) if t > T_GO else 0
    hop = 0.75 * math.sin(min(max((t - T_GO - 3) / 9, 0), 1) * math.pi)
    lunge = -0.3 * smooth((t - T_S1 + 4) / 4) * (1 - smooth((t - T_S1 - 6) / 8)) if t > T_S1 - 4 else 0
    return (X6.x + (E6 - X6.x) * u + lunge, X6.y, X6.z + hop + 0.06 * abs(math.sin(t * 0.7)) * (T_GO < t < T_S1 - 8))


def w3_at(t):
    u = smooth((t - T_GO - 4) / (T_C - 14 - T_GO - 4)) if t > T_GO + 4 else 0
    lunge = -0.45 * smooth((t - T_C + 4) / 4) * (1 - smooth((t - T_C - 8) / 10)) if t > T_C - 4 else 0
    follow = -0.5 * smooth((t - T_C - 6) / 14) if t > T_C + 6 else 0
    return (X3.x + (E3 - X3.x) * u + lunge + follow, X3.y, X3.z + 0.07 * abs(math.sin(t * 0.7)) * (T_GO + 4 < t < T_C - 14))


place(w6, w6_at)
place(w3, w3_at)
OB.remove(OB["W6.sword"], do_unlink=True)
sword("W6.sword", w6, lambda t: lerp1([(0, 110), (T_GO, 120), (T_S1 - 6, 196), (T_S1 - 2, 204), (T_S1, 112), (T_S1 + 4, 104), (T_C, 110), (END_T, 115)], t))

# ------------------------------------------------------------------ W2 stays down, seeing stars
w2 = OB["W2"]
layer(w2, "goblin", "W2_14b", [(t, {"head": 6 if k % 2 else -10}, {"eyes": 1 if k % 2 else 2, "mouth": 4 if k % 2 else 3}) for k, t in enumerate(range(1, END_T, 6))])
WHD = track(w2, "head", 0.8)
for n in range(4):
    ob = spr(f"fx.star{n}", "spark", 0.24)
    anim(ob, lambda t, n=n: (WHD[t].x + 0.55 * math.cos(t * 0.28 + n * math.pi / 2), w2.location.y - 0.3 + 0.35 * -math.sin(t * 0.28 + n * math.pi / 2), WHD[t].z + 0.28 + 0.13 * math.sin(t * 0.28 + n * math.pi / 2), 6 * t, 1))

# ------------------------------------------------------------------ the hits
scene.frame_set(F0 + T_S1 + 1)
ARM = bone_at(hil, "forearm.R", 0.5)
ARM.y = 0
scene.frame_set(F0 + T_C + 1)
SIDE = bone_at(hil, "spine", 0.45)
SIDE.y = 0
flash("fx.cut1", "fx-burst", 0.8, ARM, 20, T_S1 + 1, (0.6, 1.0, 0.8, 0.5), -1.7)
drops("fx.bl1", ["blood-drop1", "blood-drop2"], 8, 3, T_S1 + 1, 0, ARM, (-0.06, 0.03), (0.02, 0.10), y=-1.7, size=(0.06, 0.11), life=16)
flash("fx.rays", "rays", 4.2, SIDE, 0, T_C, (0.6, 1.0, 1.2, 1.2, 1.0, 0.7, 0.4), -1.72, "BLENDED")
flash("fx.burst", "fx-burst", 1.8, SIDE, 0, T_C, (0.8, 1.2, 1.2, 1.0, 0.8, 0.5), -1.74)
flash("fx.spray", "blood-spray2", 2.0, SIDE + Vector((-0.5, 0, 0.1)), 160, T_C + 1, (0.5, 0.8, 1.0, 1.05, 1.0, 0.9, 0.7, 0.4), -1.73)
drops("fx.bl2", ["blood-drop1", "blood-drop2", "blood-drop3"], 18, 7, T_C + 1, 0.3, SIDE, (-0.14, -0.02), (0.02, 0.14), y=-1.7, size=(0.07, 0.15), life=18)
drops("fx.peb", ["fx-pebble1", "fx-pebble2"], 12, 5, T_KNEE, 0.2, Vector((HX.x - 0.4, 0, HX.z + 0.1)), (-0.07, 0.07), (0.03, 0.09), g=0.011, size=(0.06, 0.12), life=12, y=-1.4, spin=24)


def cam_at(t):
    x, z, o = lerp_keys([(0, 50.8, 1.45, 6.6), (T_GO + 2, 50.6, 1.5, 6.8), (T_S1 - 4, 49.0, 1.65, 7.4), (T_C - 6, 48.9, 1.7, 7.0), (T_C, 48.5, 1.55, 5.8), (T_C + 4, 48.4, 1.55, 5.7),
                         (T_KNEE + 6, 47.7, 1.3, 6.4), (T_UP, 47.7, 1.3, 6.4), (END_T, 47.9, 1.5, 7.0)], t)
    for t0, amp in ((T_S1, 0.06), (T_C, 0.2)):
        k = t - t0
        if 0 <= k < 10:
            x += amp * (1 - k / 10) * (-1) ** t
            z += 0.5 * amp * (1 - k / 10) * (-1) ** (t + 1)
    return x, z, o


shoot(cam_at)
save()
