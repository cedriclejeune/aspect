"""Shot 35, the boat's shore: W1 turns from Zug to Kramus, sling up. Kramus' thrust lands square (the dirty 20): the shaft takes W1
off his feet, flat on his back on the shingle. A rune on the spearhead flares gold. Kramus steps up over him; then, very slowly, the
point goes down. No hurry. Chadbjorn looks away. Zug watches. W1's hand comes up, and drops.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/shot_35.py   -> shot-35.blend
    ./render_r2.sh 35                                                                  -> render/shot-35.mp4
"""
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
NAME, SRC, AT, F0, END_T = "Shot 35", "shot-34.blend", 4674, 4674, 130
exec(compile((HERE / "r2.py").read_text(), "r2.py", "exec"))
drop("fx.")
T_TURN, T_HIT, T_RUNE, T_STEP, T_SLOW, T_END = 6, 18, 30, 42, 58, 104
SLOPE = math.tan(math.radians(5.0))
ground = lambda x: 0.10 + (x - 8.0) * SLOPE if x < 8 else 0.10  # noqa: E731
kra, w1, chad = OB["Kramus.shore"], OB["W1"], OB["Chad"]
K0, G1 = kra.location.copy(), w1.location.copy()
spear = kra.pose.bones["spear"]
kk, kdone = poser(kra, "kramus", "kramus_35")
LEVEL = ((30, -30, 6), (-24, -18, 20))
STEP = (((40, -50, 10), (-30, -20, 20)), ((-24, -30, 20), (36, -50, 10)))
OVER = ((10, -20, 6), (-10, -16, 18))
kpose(1, (80, 6, 0), (20, 40, 0), -14, 8, -62, LEVEL, eyes=4, brows=4, mouth=5, nh=2, fh=0)
kpose(T_HIT - 4, (110, 30, 0), (40, 60, 0), -6, 6, -50, LEVEL, eyes=4, brows=4, mouth=3)                    # back
kpose(T_HIT, (70, 0, 0), (10, 30, 0), -24, 14, -70, LEVEL, eyes=3, brows=4, mouth=2)                         # 20
kpose(T_HIT + 6, (74, 4, 0), (16, 36, 0), -18, 10, -64, LEVEL, eyes=4, brows=4, mouth=5)
kpose(T_RUNE + 6, (74, 4, 0), (16, 36, 0), -14, 20, -64, LEVEL, eyes=0, brows=4, mouth=5)                    # looks at the rune
for n, t in enumerate(range(T_STEP - 8, T_STEP, 4)):
    kpose(t, (60, 20, 0), (20, 40, 0), -10, 10, -30, STEP[n % 2], eyes=4, brows=4, mouth=5)
kpose(T_SLOW, (40, 10, 0), (30, 20, 0), 10, 30, -170, OVER, eyes=4, brows=4, mouth=5)                        # point down, over him
kpose(T_END, (40, 40, 0), (30, 50, 0), 22, 34, -172, OVER, eyes=0, brows=3, mouth=5)                         # slowly down
kpose(END_T, (40, 40, 0), (30, 50, 0), 22, 30, -172, OVER, eyes=2, brows=3, mouth=5)
kdone(0, END_T)
KX = G1.x + 0.5
place(kra, lambda t: (K0.x + (KX - K0.x) * smooth((t - T_STEP + 8) / 8) * (t > T_STEP - 8), K0.y, ground(K0.x) - 0.25 * smooth((t - T_SLOW) / (T_END - T_SLOW)) * (t > T_SLOW)))
# W1: turns, the shaft takes him; flat on his back; the hand comes up and drops
gk, gdone = poser(w1, "goblin", "W1_35")
GST, GLU = ((16, -18, 0), (-16, -14, 14)), ((46, -40, 0), (-36, -10, 26))
FLAT = ((70, -30, 10), (50, -60, 10))


def gp(t, near, far_, spine=0, head=0, legs=GST, ear=0, **f):
    gk(max(1, t), (*near, *legs[0]), (*far_, *legs[1]), spine=spine, neck=0, head=head, **{"ear.R": ear, "ear.L": ear}, props=face(f))


gp(1, (120, 30, 0), (40, 60, 0), 2, 8, GLU, eyes=1, brows=1, mouth=1, nh=4, fh=1)
gp(T_TURN + 4, (150, 40, 0), (40, 60, 0), 6, 10, GLU, ear=20, eyes=4, brows=4, mouth=2)
gp(T_HIT + 1, (40, 10, 0), (30, 10, 0), 30, 50, ((60, -40, 10), (40, -50, 10)), ear=40, eyes=2, brows=2, mouth=2)
gp(T_HIT + 10, (100, 10, 0), (110, 10, 0), 4, 10, FLAT, ear=-30, eyes=2, brows=2, mouth=4)
gp(T_SLOW, (100, 10, 0), (110, 10, 0), 4, 14, FLAT, ear=-10, eyes=3, brows=0, mouth=4)
gp(T_SLOW + 24, (160, 20, 0), (110, 10, 0), 4, 16, FLAT, ear=-10, eyes=3, brows=0, mouth=2)                 # the hand comes up
gp(T_END, (170, 10, 0), (110, 10, 0), 2, 10, FLAT, ear=-20, eyes=2, brows=0, mouth=4)
gp(T_END + 8, (96, 4, 0), (100, 4, 0), 2, 4, ((74, -14, 0), (60, -30, 0)), ear=-34, eyes=2, mouth=4)          # and drops
gdone(0, END_T)
GS = abs(w1.scale.z)
for t in range(0, END_T + 1):
    w1.scale = (GS * (1 if t >= T_TURN else -1), GS, GS)
    w1.keyframe_insert("scale", frame=F0 + t)
fall_dead(w1, T_HIT + 1, back=-0.7, deg=78)          # (he faces Kramus now: over backwards, away from him)
scene.frame_set(F0 + T_HIT)
TIP = bone_at(kra, "spear", 1.0)
TIP.y = 0
flash("fx.hit", "fx-burst", 1.0, TIP, 0, T_HIT, (0.7, 1.1, 1.0, 0.6, 0.3), -1.3)
drops("fx.peb", ["fx-pebble1", "fx-pebble2"], 16, 5, T_HIT + 8, 0.2, Vector((G1.x - 0.5, 0, 0.1)), (-0.08, 0.08), (0.04, 0.11), g=0.011, size=(0.07, 0.14), life=12, y=-0.8, spin=24)
SP = track(kra, "spear", 0.97)
ru = soft("fx.rune", "rune-c", 0.5)
anim_soft(ru, lambda t: (SP[t].x, -1.35, SP[t].z, 0, 1 + 0.3 * max(0, 1 - abs(t - T_RUNE) / 6), lerp1([(0, 0), (T_RUNE - 2, 0), (T_RUNE, 1), (T_RUNE + 14, 0.8), (T_RUNE + 24, 0)], t)))
gg = soft("fx.rglow", "glow-smooth", 1.4)
anim_soft(gg, lambda t: (SP[t].x, -1.34, SP[t].z, 0, 1, lerp1([(0, 0), (T_RUNE - 2, 0), (T_RUNE, 0.9), (T_RUNE + 20, 0)], t)))
# Chadbjorn looks away; Zug watches
layer(chad, "chadbjorn", "chad_35", [(1, {"head": None}, {}), (T_SLOW + 10, {"head": None}, {"eyes": 3, "brows": 0, "mouth": 4}),
                                     (T_SLOW + 18, {"head": 40}, {"eyes": 0, "brows": 0, "mouth": 5}), (END_T, {"head": 44}, {"eyes": 0, "brows": 0, "mouth": 5})])


def cam_at(t):
    if t < T_SLOW - 4:
        return lerp_keys([(0, 8.8, 1.9, 9.4), (T_HIT, 9.6, 1.8, 7.6), (T_RUNE, 10.2, 2.0, 6.0), (T_SLOW - 4, 9.4, 1.8, 8.4)], t)
    return lerp_keys([(T_SLOW - 4, 9.6, 1.3, 6.6), (END_T, 9.6, 1.2, 5.8)], t)                                 # low, slow push


shoot(cam_at)
save()
