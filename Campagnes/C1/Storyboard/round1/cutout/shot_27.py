"""Shot 27, side view, low: W3 comes at Hilda, the arrow still in her shoulder. First cut: a 1. The axe misses her and buries itself in
the shingle; he heaves at it, heaves again, it comes free and he staggers. Second cut: a 20. Low and heavy, no flash: it lands in her
side with a thud, the pan falls, she goes down on one knee. W3 stands over her, grinning; the grey W2 looms behind him.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/shot_27.py   -> shot-27.blend
    ./render_r2.sh 27                                                                  -> render/shot-27.mp4
"""
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
NAME, SRC, AT, F0, END_T = "Shot 27", "shot-26b.blend", 4338, 4338, 120
exec(compile((HERE / "r2.py").read_text(), "r2.py", "exec"))
drop("fx.", "h.")
T_GO, T_1, T_PULL, T_FREE, T_20 = 4, 22, 30, 46, 74
hil, w3, w2 = OB["Hilda_side.rig"], OB["W3"], OB["W2"]
H0, X3 = hil.location.copy(), w3.location.copy()
EX = H0.x + 1.45

# ------------------------------------------------------------------ W3
gk, gdone = poser(w3, "goblin", "W3_27")
GST, GLU = ((16, -18, 0), (-16, -14, 14)), ((46, -40, 0), (-36, -10, 26))
GBK = ((10, -30, 10), (-30, -20, 20))
RUN = (((40, -50, 10), (-30, -20, 20)), ((-30, -20, 20), (40, -50, 10)))
DIG = ((60, -70, 10), (-20, -30, 30))


def gp(t, near, far_, spine=0, head=0, legs=GST, ear=0, **f):
    gk(max(1, t), (*near, *legs[0]), (*far_, *legs[1]), spine=spine, neck=0, head=head, **{"ear.R": ear, "ear.L": ear}, props=face(f))


gp(1, (150, 50, 20), (40, 60, 0), -6, 8, GST, ear=20, eyes=4, brows=4, mouth=2, nh=4, fh=1)
for n, t in enumerate(range(T_GO, T_1 - 8, 3)):
    gp(t, (150, 50, 20), (30, 70, 0), -14, 10, RUN[n % 2], ear=16 - 20 * (n % 2), mouth=2)
gp(T_1 - 6, (160, 54, 24), (30, 60, 0), 22, 10, GBK, ear=-18, eyes=4, brows=4, mouth=2)
gp(T_1, (60, -10, -20), (-10, 50, 0), -50, 20, DIG, ear=30, eyes=2, brows=2, mouth=2)                      # 1: into the shingle
for n, t in enumerate(range(T_PULL, T_FREE, 4)):                                                            # heaves at it
    gp(t, (60 - 10 * (n % 2), -10, -20), (0, 50, 0), -40 + 16 * (n % 2), 20, DIG, ear=20 - 30 * (n % 2), eyes=2 if n % 2 else 3, brows=2, mouth=3 if n % 2 else 5)
gp(T_FREE, (170, 40, 20), (60, 60, 0), 30, -10, GBK, ear=-30, eyes=3, brows=0, mouth=4)                       # free: staggers back
gp(T_FREE + 8, (150, 50, 20), (40, 60, 0), 6, 8, GST, ear=0, eyes=4, brows=4, mouth=2)
gp(T_20 - 8, (160, 54, 24), (30, 60, 0), 22, 10, GBK, ear=-18, eyes=4, brows=4, mouth=2)
gp(T_20 - 3, (166, 56, 26), (30, 60, 0), 26, 8, GBK, ear=-20, mouth=2)
gp(T_20, (96, 4, -50), (-10, 50, 0), -26, 12, GLU, ear=30, eyes=2, mouth=2)                                  # 20
gp(T_20 + 6, (100, 10, -40), (0, 50, 0), -16, 8, GLU, eyes=1, brows=1, mouth=1)
for n, t in enumerate(range(T_20 + 12, END_T, 5)):
    gp(t, (120 - 8 * (n % 2), 30, 0), (50, 60, 0), 2 if n % 2 else 8, 2 if n % 2 else 14, GST, ear=-10 if n % 2 else 14, eyes=1, brows=1, mouth=1 if n % 2 else 2)
gdone(0, END_T)


def w3_at(t):
    u = smooth((t - T_GO) / (T_1 - 8 - T_GO)) if t > T_GO else 0
    x = X3.x + (EX - X3.x) * u
    x += 0.35 * smooth((t - T_FREE) / 5) * (t > T_FREE) - 0.35 * smooth((t - T_20 + 6) / 6) * (t > T_20 - 6)
    return (x, X3.y, X3.z + 0.06 * abs(math.sin(t * 0.7)) * (T_GO < t < T_1 - 8))


place(w3, w3_at)
scene.frame_set(F0 + T_1)
DIGP = bone_at(w3, "hand.R", 0.8)
DIGP.z = H0.z + 0.05
drops("fx.dig", ["fx-pebble1", "fx-pebble2"], 16, 5, T_1, 0.2, DIGP, (-0.09, 0.09), (0.05, 0.13), g=0.012, size=(0.06, 0.13), life=12, y=X3.y - 0.6, spin=24)
drops("fx.dig2", ["fx-pebble1", "fx-pebble2"], 12, 6, T_FREE, 0.2, DIGP, (-0.06, 0.09), (0.05, 0.14), g=0.012, size=(0.06, 0.12), life=12, y=X3.y - 0.6, spin=24)
drops("fx.sweat", ["fx-sweat1", "fx-sweat2"], 8, 7, T_PULL, 2, lambda n, t: bone_at(w3, "head", 0.8) + Vector((0, 0, 0.2)), (-0.05, 0.05), (0.03, 0.07), g=0.007, size=(0.08, 0.14), life=10, y=X3.y - 0.7)

# ------------------------------------------------------------------ Hilda: sees it go in the ground; the 20; down on a knee
hk, hdone = poser(hil, "hilda", "hilda_27")
W14 = ((20, -14, -4), (-20, -10, 18))
BACK = ((-20, -10, 10), (30, -40, 20))
KNEE = ((104, -150, 46), (20, -120, 90))


def hp(t, near, far, spine=0, head=0, legs=W14, **f):
    hk(max(1, t), (*near, *legs[0]), (*far, *legs[1]), spine=spine, neck=0, head=head, sling=0, props=[("hand.R", "sling", 0), *face(f)])


hp(1, (76, 36, 0), (80, 110, 0), -6, 12, W14, eyes=4, brows=4, mouth=5, nh=1, fh=1)
hp(T_1 - 4, (110, 30, 0), (80, 110, 0), -12, 6, BACK, eyes=3, brows=0, mouth=4)                                 # pan up
hp(T_1 + 4, (100, 30, 0), (80, 110, 0), -6, 30, BACK, eyes=3, brows=0, mouth=4)                                 # looks down at it
hp(T_PULL + 6, (80, 30, 0), (80, 110, 0), -2, 20, W14, eyes=1, brows=1, mouth=1)                                 # a snort
hp(T_20 - 6, (110, 30, 0), (80, 110, 0), -10, 4, BACK, eyes=3, brows=0, mouth=4)
hp(T_20 + 1, (40, 70, 0), (-40, 60, 0), -34, -20, BACK, eyes=2, brows=2, mouth=2)                                 # thud
hp(T_20 + 10, (30, 90, 0), (60, 110, 0), 30, -14, KNEE, eyes=2, brows=2, mouth=3)                                 # down on a knee
for n, t in enumerate(range(T_20 + 16, END_T, 5)):
    hp(t, (30 + 4 * (n % 2), 90, 0), (60, 110, 0), 30 - 4 * (n % 2), -16 + 4 * (n % 2), KNEE, eyes=2, brows=2, mouth=3 if n % 2 else 5)
hdone(0, END_T)
place(hil, lambda t: (H0.x - 0.5 * smooth((t - T_20) / 8) * (t > T_20), H0.y, H0.z))
hilda_wound(hil, 0, drip=True, size=lambda t: 0.3 + 0.8 * smooth((t - T_20) / 6) * (t > T_20))
HY = min(o.matrix_world.translation.y for o in hil.children_recursive if o.type == "MESH") - 0.04
stuck_arrow("h.arrow", hil, "spine", 0.72, (0.10, -0.05), 200, HY, 0, length=1.3)
pan = OB["pan"]
pan.animation_data_clear()
mesh = OB["hilda_side.hand.R.fist"]
PY = mesh.matrix_world.translation.y + 0.003
for t in range(0, END_T + 1):
    scene.frame_set(F0 + t)
    if t <= T_20 + 1:
        p = bone_at(hil, "hand.R")
        key_all(pan, t, (p.x, PY, p.z), lerp1([(0, 30), (T_1 - 4, 80), (T_1 + 4, 60), (T_20 - 6, 80), (T_20 + 1, 60)], t), 1)
        last = p
    else:
        k = t - T_20 - 1
        key_all(pan, t, (last.x - 0.03 * min(k, 10), PY, max(last.z - 0.02 * k * k, H0.z + 0.05)), 60 + min(k * 12, 110), 1)
finish(pan)
scene.frame_set(F0 + T_20)
SIDE = bone_at(hil, "spine", 0.45)
SIDE.y = 0
flash("fx.spray", "blood-spray2", 1.8, SIDE + Vector((-0.4, 0, 0.1)), 160, T_20 + 1, (0.5, 0.8, 1.0, 1.05, 1.0, 0.9, 0.7, 0.4), -1.73)
drops("fx.bl", ["blood-drop1", "blood-drop2", "blood-drop3"], 14, 7, T_20 + 1, 0.3, SIDE, (-0.12, -0.02), (0.02, 0.12), y=-1.7, size=(0.07, 0.14), life=18)
drops("fx.peb", ["fx-pebble1", "fx-pebble2"], 12, 5, T_20 + 10, 0.2, Vector((H0.x - 0.8, 0, H0.z + 0.1)), (-0.07, 0.07), (0.03, 0.09), g=0.011, size=(0.06, 0.12), life=12, y=-1.4, spin=24)
zombie_eyes(w2)


def cam_at(t):
    if t < T_20 - 10:
        x, z, o = lerp_keys([(0, H0.x + 1.0, 1.6, 6.4), (T_1, H0.x + 1.2, 1.3, 6.0), (T_FREE, H0.x + 1.0, 1.4, 6.2), (T_20 - 10, H0.x + 0.8, 1.4, 6.0)], t)
    else:                                                                                                       # low and close for the 20
        x, z, o = lerp_keys([(T_20 - 10, H0.x + 0.6, 0.95, 4.8), (T_20, H0.x + 0.5, 0.9, 4.6), (END_T, H0.x + 0.3, 0.9, 5.0)], t)
    k = t - T_20
    s = 0.12 * (1 - k / 12) * (-1) ** (t // 2) if 0 <= k < 12 else 0
    return x, z + s, o


shoot(cam_at)
save()
