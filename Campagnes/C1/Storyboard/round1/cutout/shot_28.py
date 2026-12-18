"""Shot 28, the boat's shore, wide: W1 whirls his sling and lets fly point-blank: the stone cracks off Zug's head, he reels. Behind
the goblins Kramus comes limping in along the beach, spear first. W5 turns on him: a 1, the axe goes right round and takes W5 with it,
down on his backside. Up again, a second cut: it gets in under the spear, Kramus grunts and holds. Zug, Kramus, and between them the
two goblins; behind Zug the boy still pushing.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/shot_28.py   -> shot-28.blend
    ./render_r2.sh 28                                                                  -> render/shot-28.mp4
"""
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
NAME, SRC, AT, F0, END_T = "Shot 28", "shot-20.blend", 3714, 4458, 132
exec(compile((HERE / "r2.py").read_text(), "r2.py", "exec"))
drop("fx.", "z.")
T_SL, T_TURN, T_1, T_UP, T_2 = 16, 30, 40, 62, 76
SLOPE = math.tan(math.radians(5.0))
ground = lambda x: 0.10 + (x - 8.0) * SLOPE if x < 8 else 0.10  # noqa: E731
zug, w5, w1 = OB["Zug"], OB["W5"], OB["W1"]
Z0, G5, G1 = zug.location.copy(), w5.location.copy(), w1.location.copy()
GST, GLU = ((16, -18, 0), (-16, -14, 14)), ((46, -40, 0), (-36, -10, 26))
GBK = ((10, -30, 10), (-30, -20, 20))
SIT = ((90, -20, 0), (80, -10, 0))

# ------------------------------------------------------------------ Kramus comes in from the right, behind the goblins
kra, _ = puppet("kramus", "Kramus.shore", cast.scale("kramus"), flip=True)
spear = kra.pose.bones["spear"]
kk, kdone = poser(kra, "kramus", "kramus_28")
RUN = (((40, -50, 10), (-30, -20, 20)), ((-24, -30, 20), (36, -50, 10)))
STAND = ((20, -20, 6), (-14, -16, 18))
LEVEL = ((30, -30, 6), (-24, -18, 20))
T_IN = 26
for n, t in enumerate(range(1, T_IN, 4)):
    kpose(t, TIRED, (30 + 30 * (n % 2), 50, 0), -16, 4, -24 + 6 * (n % 2), RUN[n % 2], eyes=4, brows=4, mouth=3 if n % 2 else 5, nh=2, fh=0)
kpose(T_IN + 2, (80, 6, 0), (20, 40, 0), -16, 10, -62, LEVEL, eyes=4, brows=4, mouth=3)                    # spear levelled
kpose(T_1 + 2, (80, 6, 0), (20, 40, 0), -10, 16, -60, LEVEL, eyes=1, brows=4, mouth=1)                      # the whiff: a snort
kpose(T_2 - 2, (80, 6, 0), (20, 40, 0), -16, 10, -62, LEVEL, eyes=4, brows=4, mouth=3)
kpose(T_2 + 1, (70, 20, 0), (10, 50, 0), -2, -6, -50, LEVEL, eyes=2, brows=2, mouth=2)                      # hit: grunts
kpose(T_2 + 8, (80, 6, 0), (20, 40, 0), -14, 8, -62, LEVEL, eyes=4, brows=4, mouth=5)                       # holds
for n, t in enumerate(range(T_2 + 14, END_T, 6)):
    kpose(t, (80 + 3 * (n % 2), 6, 0), (20, 40, 0), -14, 8 - 3 * (n % 2), -62 + 2 * (n % 2), LEVEL, eyes=4, brows=4, mouth=5 if n % 2 else 3)
kdone(0, END_T)
KX = G5.x + 3.6
place(kra, lambda t: (lambda x: (x, -0.05, ground(x) + (0.08 * abs(math.sin(t * math.pi / 4)) if t < T_IN else 0)))(KX + 4.5 * (1 - smooth(t / T_IN)) if t < T_IN else KX))
KY = min(o.matrix_world.translation.y for o in kra.children_recursive if o.type == "MESH") - 0.04
stuck_arrow("k.arrow2", kra, "spine", 0.75, (-0.1, 0), -24, KY, 0, length=1.3)        # (his arrow from round 1, feathers to the front)

# ------------------------------------------------------------------ W1: the sling, point-blank at Zug
g1, d1 = actor(w1, "goblin", "W1_28")
for k, t in enumerate(range(1, T_SL - 1, 2)):
    g1(t, (120 + 40 * math.sin(k * 1.4), 30 + 30 * math.cos(k * 1.4), 0), (40, 60, 0), GLU, 2, 8, eyes=4, brows=4, mouth=2, nh=4, fh=1)
g1(T_SL, (60, 10, 0), (40, 60, 0), GLU, -16, 10, eyes=4, brows=4, mouth=2)                                  # lets fly
g1(T_SL + 6, (80, 20, 0), (40, 60, 0), GST, 4, 8, eyes=1, brows=1, mouth=1)
for k, t in enumerate(range(T_SL + 12, END_T, 4)):
    g1(t, (120 + 30 * math.sin(k * 1.6), 30 + 20 * math.cos(k * 1.6), 0), (40, 60, 0), GLU, 2, 8, eyes=1, brows=1, mouth=2 if k % 2 else 1)
d1(0, END_T)
scene.frame_set(F0 + T_SL)
S0 = bone_at(w1, "hand.R", 0.8)
scene.frame_set(F0 + T_SL + 4)
ZH = bone_at(zug, "head", 0.6)
st = spr("fx.stone", "fx-stone", 0.22)
anim(st, lambda t: (lambda k: ((S0.x + (ZH.x + 0.2 - S0.x) * k / 4, -1.2, S0.z + (ZH.z - S0.z) * k / 4, 40 * t, 1) if 0 <= k <= 4 else
                               (ZH.x + 0.2 + 0.08 * (k - 4), -1.2, ZH.z + 0.14 * (k - 4) - 0.02 * (k - 4) ** 2, 40 * t, 1) if 4 < k < 18 else (0, 0, -90, 0, 0)))(t - T_SL))
flash("fx.crack", "fx-burst", 0.9, ZH + Vector((0.2, 0, 0)), 0, T_SL + 4, (0.7, 1.1, 0.9, 0.5), -1.25)

# ------------------------------------------------------------------ Zug: the stone, reels, shakes his head, guard again
zp, zd = actor(zug, "zug", "zug_28")
B9 = [("root", "bow", 9)]
GUARD = ((30, -30, 6), (-24, -20, 18))
BACKL = ((-10, -20, 10), (40, -40, 10))
zp(1, (40, 90, 0), (14, 112, 0), GUARD, 4, 4, True, B9, eyes=4, brows=4, mouth=5, nh=0, fh=0)
zp(T_SL + 4, (40, 90, 0), (14, 112, 0), GUARD, 4, 4, True, B9, eyes=4, brows=4, mouth=5)
zp(T_SL + 6, (60, 40, 0), (60, 60, 0), BACKL, 20, 30, True, B9, eyes=2, brows=2, mouth=2)                    # cracked on the head
for n, t in enumerate(range(T_SL + 12, T_SL + 28, 3)):
    zp(t, (50, 50, 0), (40, 70, 0), GUARD, 8, (-16, 16)[n % 2], True, B9, eyes=2, brows=2, mouth=3)            # shakes it off
zp(T_SL + 32, (40, 90, 0), (14, 112, 0), GUARD, 4, 4, True, B9, eyes=4, brows=4, mouth=5)
for n, t in enumerate(range(T_SL + 38, END_T, 6)):
    zp(t, (40 + 6 * (n % 2), 90, 0), (14, 112, 0), GUARD, 4 - 2 * (n % 2), 4, True, B9, eyes=4, brows=4, mouth=5 if n % 2 else 3)
zd(0, END_T)
place(zug, lambda t: (Z0.x - 0.35 * smooth((t - T_SL - 4) / 6) * (t > T_SL + 4), Z0.y, Z0.z))
held("z.seax", "sword", 0.95, zug, lambda t: lerp1([(0, 30), (T_SL + 4, 30), (T_SL + 6, 70), (T_SL + 32, 30), (END_T, 30)], t))
ZHD = track(zug, "head", 0.8)
for n in range(3):
    ob = spr(f"fx.star{n}", "spark", 0.2)
    anim(ob, lambda t, n=n: (ZHD[t].x + 0.45 * math.cos(t * 0.3 + n * 2.1), -1.3, ZHD[t].z + 0.25 + 0.1 * math.sin(t * 0.3 + n * 2.1), 6 * t, 1 if T_SL + 6 <= t < T_SL + 34 else 0))

# ------------------------------------------------------------------ W5: turns on Kramus; the 1 (round he goes, down); up; the second lands
g5, d5 = actor(w5, "goblin", "W5_28")
g5(1, (150, 40, 10), (40, 60, 0), GLU, 4, 10, ear_R=-10, ear_L=-10, eyes=1, brows=1, mouth=1, nh=4, fh=1)
g5(T_TURN - 4, (150, 40, 10), (40, 60, 0), GLU, 4, -10, ear_R=20, ear_L=20, eyes=3, brows=0, mouth=4)           # hears him
g5(T_TURN + 2, (160, 54, 24), (30, 60, 0), GBK, 22, 10, ear_R=-18, ear_L=-18, eyes=4, brows=4, mouth=2)
g5(T_1, (40, 0, -40), (-20, 40, 0), GLU, -30, 10, ear_R=30, ear_L=30, eyes=2, brows=2, mouth=2)                  # the 1: round it goes
g5(T_1 + 6, (-40, 0, -20), (80, 60, 0), GBK, 30, 20, ear_R=40, ear_L=40, eyes=2, brows=2, mouth=4)
g5(T_1 + 12, (60, 40, 0), (60, 60, 0), SIT, 20, 10, ear_R=-20, ear_L=-20, eyes=2, brows=2, mouth=3)               # on his backside
g5(T_UP - 4, (60, 40, 0), (60, 60, 0), SIT, 10, -6, eyes=3, brows=0, mouth=4)
g5(T_UP + 4, (150, 40, 10), (40, 60, 0), GLU, 4, 10, eyes=4, brows=4, mouth=2)
g5(T_2 - 4, (166, 56, 26), (30, 60, 0), GBK, 26, 8, ear_R=-20, ear_L=-20, mouth=2)
g5(T_2, (96, 4, -50), (-10, 50, 0), GLU, -26, 12, ear_R=30, ear_L=30, eyes=2, mouth=2)                           # in under the spear
g5(T_2 + 6, (100, 10, -40), (0, 50, 0), GLU, -16, 8, eyes=1, brows=1, mouth=1)
for n, t in enumerate(range(T_2 + 12, END_T, 5)):
    g5(t, (150 + 6 * (n % 2), 40, 10), (40, 60, 0), GLU, 4 + 3 * (n % 2), 10 - 6 * (n % 2), ear_R=-10 + 14 * (n % 2), ear_L=-10 + 14 * (n % 2), eyes=1, brows=1, mouth=1 if n % 2 else 2)
d5(0, END_T)
GS = abs(w5.scale.z)
SPIN = {T_1 + 2: 1, T_1 + 4: -1, T_1 + 6: 1}
for t in range(0, END_T + 1):
    face_right = t >= T_TURN
    if T_1 + 2 <= t < T_1 + 8:
        face_right = (t // 2) % 2 == 0
    w5.scale = (GS * (1 if face_right else -1), GS, GS)
    w5.keyframe_insert("scale", frame=F0 + t)


def w5_at(t):
    x = G5.x + 0.5 * smooth((t - T_TURN) / 8) * (t > T_TURN) + 1.3 * smooth((t - T_2 + 6) / 6) * (t > T_2 - 6) - 0.9 * smooth((t - T_2 - 10) / 10) * (t > T_2 + 10)
    z = G5.z - 0.45 * smooth((t - T_1 - 8) / 4) * (t > T_1 + 8) * (t < T_UP) - 0.45 * (1 - smooth((t - T_UP) / 4)) * (T_UP <= t < T_UP + 4)
    return (x, G5.y, z)


place(w5, w5_at)
scene.frame_set(F0 + T_2 + 1)
KH = bone_at(kra, "thigh.L", 0.4)
KH.y = 0
flash("fx.khit", "fx-burst", 0.9, KH, 0, T_2 + 1, (0.7, 1.1, 0.9, 0.5), -1.25)
flash("fx.ksp", "blood-spray1", 1.0, KH, 20, T_2 + 2, (0.5, 0.8, 1.0, 0.9, 0.6, 0.3), -1.2)
drops("fx.bl", ["blood-drop1", "blood-drop2"], 7, 4, T_2 + 1, 0, KH, (0.0, 0.07), (0.02, 0.09), y=-1.25, size=(0.06, 0.11), life=16)
drops("fx.peb", ["fx-pebble1", "fx-pebble2"], 14, 6, T_1 + 12, 0.2, Vector((G5.x + 0.5, 0, 0.1)), (-0.08, 0.08), (0.04, 0.11), g=0.011, size=(0.07, 0.14), life=12, y=-0.8, spin=24)
W5H = track(w5, "head", 0.8)
for n in range(3):
    ob = spr(f"fx.wstar{n}", "spark", 0.2)
    anim(ob, lambda t, n=n: (W5H[t].x + 0.45 * math.cos(t * 0.3 + n * 2.1), -0.6, W5H[t].z + 0.25 + 0.1 * math.sin(t * 0.3 + n * 2.1), 6 * t, 1 if T_1 + 12 <= t < T_UP else 0))
drops("fx.kpeb", ["fx-pebble1", "fx-pebble2"], 16, 9, 2, 1.4, lambda n, t: Vector((KX + 4.5 * (1 - smooth(min(t, T_IN) / T_IN)) + 0.6, 0, 0.0)), (0.0, 0.07), (0.03, 0.08), g=0.011, size=(0.06, 0.12), life=10, y=-0.2, spin=24)


def cam_at(t):
    x, z, o = lerp_keys([(0, 6.8, 1.75, 9.0), (T_SL + 6, 7.4, 1.8, 9.6), (T_IN, 8.2, 1.9, 10.6), (T_1, 8.6, 1.8, 9.6), (T_2, 8.8, 1.8, 9.0), (END_T, 8.0, 1.9, 10.8)], t)
    for t0, a in ((T_SL + 4, 0.06), (T_2, 0.08)):
        k = t - t0
        if 0 <= k < 8:
            x += a * (1 - k / 8) * (-1) ** t
    return x, z, o


shoot(cam_at)
save()
