"""Shot 20, the boat's shore, straight on from 19: Zug pulls a short blade off his belt and steps up; behind him Chadbjorn turns back to
the stern and heaves, twice: the boat grinds further into the surf. Zug goes for W5: the blade bites (W5 reels, but stays up); a second
cut, W5 ducks it. Zug backs up in front of the boy, blade out.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/shot_20.py   -> shot-20.blend
    ./render_r2.sh 20                                                                  -> render/shot-20.mp4
"""
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
NAME, SRC, AT, F0, END_T = "Shot 20", "shot-19.blend", 3590, 3590, 124
exec(compile((HERE / "r2.py").read_text(), "r2.py", "exec"))
drop("fx.")
T_DRAW, T_BACK, T_H1, T_H2, T_C1, T_C2, T_GUARD = 6, 14, 28, 46, 64, 84, 100
SLOPE = math.tan(math.radians(5.0))
ground = lambda x: 0.10 + (x - 8.0) * SLOPE if x < 8 else 0.10  # noqa: E731

# ------------------------------------------------------------------ the boat: two more heaves
boat = OB["shore.boat"]
scene.frame_set(AT)
BL, BR = boat.location.copy(), -math.degrees(boat.rotation_euler.y)
HALF = 0.5 * 11.0 * 0.97
SH = [(0, 0), (T_H1, 0), (T_H1 + 6, 0.35), (T_H2, 0.35), (T_H2 + 6, 0.75), (END_T, 0.8)]
sh = lambda t: lerp1(SH, t)  # noqa: E731
boat.animation_data_clear()
anim(boat, lambda t: (BL.x - sh(t), BL.y, BL.z - sh(t) * SLOPE + 0.05 * math.sin(t * 0.17), BR + 1.4 * math.sin(t * 0.2) + (2.0 * math.exp(-(t - T_H1) / 5) if t >= T_H1 else 0) - (2.0 * math.exp(-(t - T_H2) / 5) if t >= T_H2 else 0), 1))
STERN = lambda t: BL.x + HALF - sh(t)  # noqa: E731
BIG = [(0.3, .4), (0.6, .9), (0.85, 1.4), (1.0, 1.75), (1.08, 1.9), (1.14, 1.85), (1.2, 1.6), (1.25, 1.2), (1.3, .8), (1.32, .4)]
for n, t0 in enumerate((T_H1 + 4, T_H2 + 4)):
    ob = spr(f"fx.surf{n}", "sea-crash1", 2.8, 0.5, 0.0, 0, None, "BLENDED")
    anim(ob, lambda t, t0=t0: (BL.x - 2 * HALF - sh(t) + 1.0, -1.0, -1.0, 0, BIG[(t - t0) // 2] if 0 <= (t - t0) // 2 < len(BIG) else 0))
drops("fx.peb", ["fx-pebble1", "fx-pebble2"], 30, 8, T_H1, 0.6, lambda n, t: Vector((STERN(min(t, END_T)) - 0.3 - 0.1 * (n % 15), 0, ground(6) - 0.1)), (-0.05, 0.09), (0.03, 0.10), g=0.010, size=(0.06, 0.13), life=12, y=-0.8, spin=24)

# ------------------------------------------------------------------ Chadbjorn: back to the stern, two heaves, then a look round
chad, zug, w5, w1 = OB["Chad"], OB["Zug"], OB["W5"], OB["W1"]
C0, Z0, G5 = chad.location.copy(), zug.location.copy(), w5.location.copy()
cp, cd = actor(chad, "chadbjorn", "chad_20")
L1, L2 = ((54, -60, 20), (-40, -14, 30)), ((20, -60, 20), (-52, -6, 34))
WALK = (((40, -50, 10), (-40, -14, 30)), ((-36, -20, 20), (44, -50, 10)))
cp(1, (-30, 60, 0), (-20, 60, 0), ((14, -10, 0), (-14, -10, 10)), 10, 8, eyes=3, brows=0, mouth=4, nh=1, fh=1)
cp(T_BACK - 4, (-20, 60, 0), (-10, 60, 0), ((14, -10, 0), (-14, -10, 10)), 6, 4, eyes=3, brows=0, mouth=2)
cp(T_BACK + 4, (70, 40, 0), (60, 40, 0), L1, -14, 6, eyes=4, brows=4, mouth=3, nh=0, fh=0)               # turns back to it
for T_, e in ((T_H1, T_H2 - 4), (T_H2, T_C1)):
    cp(T_ - 4, (80, 40, 0), (70, 40, 0), L1, -10, 4, eyes=4, brows=4, mouth=3)
    cp(T_, (106, -6, 0), (98, -2, 0), L1, -40, 18, eyes=2, brows=2, mouth=3)
    for n, t in enumerate(range(T_ + 3, e, 4)):
        cp(t, (104, -2, 0), (96, 2, 0), WALK[n % 2], -38, 16, eyes=2 if n % 3 else 1, brows=2, mouth=2 if n % 2 else 3)
cp(T_C1 + 2, (100, 0, 0), (92, 4, 0), L1, -30, -30, eyes=3, brows=0, mouth=4)                          # looks round at the fight
for n, t in enumerate(range(T_C1 + 8, END_T, 5)):
    cp(t, (104, -2, 0), (96, 2, 0), WALK[n % 2], -36, -20 + 4 * (n % 2), eyes=3, brows=0, mouth=4 if n % 2 else 2)
cd(0, END_T)
CS = abs(chad.scale.z)
for t in range(0, END_T + 1):
    chad.scale = (CS * (1 if t < T_BACK else -1), CS, CS)
    chad.keyframe_insert("scale", frame=F0 + t)


def chad_at(t):
    x = STERN(t) + 1.02
    u = smooth((t - T_BACK) / 8) if t > T_BACK else 0
    x = C0.x + (x - C0.x) * u
    return (x, C0.y, ground(x) - 0.02)


place(chad, chad_at)

# ------------------------------------------------------------------ Zug: draws a short blade, two cuts at W5, backs up before the boy
zp, zd = actor(zug, "zug", "zug_20")
B9 = [("root", "bow", 9)]
GUARD = ((30, -30, 6), (-24, -20, 18))
LUNGE = ((50, -60, 10), (-40, -10, 30))
zp(1, (34, 104, 0), (14, 112, 0), GUARD, 4, 4, True, B9, eyes=4, brows=4, mouth=5, nh=0, fh=0)
zp(T_DRAW, (-20, 20, 0), (14, 112, 0), GUARD, 10, 0, True, B9, eyes=4, brows=4, mouth=3)                  # hand to his belt
zp(T_DRAW + 6, (60, 70, 0), (20, 100, 0), GUARD, 0, 6, True, B9, mouth=5)                                 # the blade out
for n, t in enumerate(range(T_DRAW + 12, T_C1 - 8, 6)):
    zp(t, (60 + 6 * (n % 2), 70, 0), (20, 100, 0), GUARD, 2 * (n % 2), 6, True, B9, eyes=4, brows=4, mouth=5 if n % 2 else 3)
zp(T_C1 - 5, (130, 40, 0), (10, 90, 0), GUARD, 10, 4, True, B9, eyes=4, brows=4, mouth=2)                  # up
zp(T_C1, (80, 0, 0), (-30, 60, 0), LUNGE, -20, 10, True, B9, eyes=3, brows=4, mouth=2)                     # cut
zp(T_C1 + 6, (70, 20, 0), (-10, 70, 0), LUNGE, -12, 8, True, B9, mouth=3)
zp(T_C2 - 5, (120, 50, 0), (10, 90, 0), GUARD, 8, 4, True, B9, eyes=4, brows=4, mouth=2)
zp(T_C2, (70, -10, 0), (-30, 60, 0), LUNGE, -26, 14, True, B9, eyes=3, brows=2, mouth=2)                    # and again: nothing
zp(T_C2 + 6, (60, 0, 0), (-20, 70, 0), LUNGE, -20, 10, True, B9, eyes=2, brows=2, mouth=3)
zp(T_GUARD, (40, 90, 0), (14, 112, 0), GUARD, 4, 4, True, B9, eyes=4, brows=4, mouth=5)                      # backs up, on guard
for n, t in enumerate(range(T_GUARD + 6, END_T, 6)):
    zp(t, (40 + 6 * (n % 2), 90, 0), (14, 112, 0), GUARD, 4 - 2 * (n % 2), 4, True, B9, eyes=4, brows=4, mouth=5 if n % 2 else 3)
zd(0, END_T)


def zug_at(t):
    x = Z0.x
    x += 0.55 * smooth((t - T_C1 + 6) / 6) if t > T_C1 - 6 else 0
    x += 0.2 * smooth((t - T_C2 + 6) / 6) if t > T_C2 - 6 else 0
    x -= 1.0 * smooth((t - T_C2 - 8) / 12) if t > T_C2 + 8 else 0
    return (x, Z0.y, ground(x) + 0.1)


place(zug, zug_at)
blade = held("z.seax", "sword", 0.95, zug, lambda t: lerp1([(0, 90), (T_DRAW + 4, 90), (T_DRAW + 8, 40), (T_C1 - 5, 70), (T_C1, -30), (T_C1 + 8, 10), (T_C2 - 5, 70), (T_C2, -40), (T_C2 + 8, 10), (T_GUARD, 30), (END_T, 30)], t),
             on=lambda t: t >= T_DRAW + 4)

# ------------------------------------------------------------------ W5: cut, reels; ducks the second; W1 jeers, the sling going round
g5, d5 = actor(w5, "goblin", "W5_20")
g1, d1 = actor(OB["W1"], "goblin", "W1_20")
GLU = ((46, -40, 0), (-36, -10, 26))
for n, t in enumerate(range(1, T_C1 - 2, 4)):
    g5(t, (150 + 6 * (n % 2), 40, 10), (40, 60, 0), GLU, 4 + 3 * (n % 2), 10 - 6 * (n % 2), ear_R=-10, ear_L=-10, eyes=1, brows=1, mouth=1 if n % 2 else 2, nh=4, fh=1)
g5(T_C1 + 1, (90, 60, 0), (20, 40, 0), ((20, -30, 10), (-30, -20, 20)), 24, 20, ear_R=30, ear_L=30, eyes=2, brows=2, mouth=2)      # hit: reels
g5(T_C1 + 8, (120, 50, 0), (40, 60, 0), GLU, 10, 4, ear_R=10, ear_L=10, eyes=3, brows=2, mouth=3)
g5(T_C2 - 2, (120, 50, 0), (40, 60, 0), GLU, 0, 4, eyes=4, brows=4, mouth=3)
g5(T_C2, (60, 60, 0), (20, 60, 0), ((40, -80, 20), (-10, -70, 40)), -50, 30, ear_R=-30, ear_L=-30, eyes=3, mouth=2)                    # ducks
g5(T_C2 + 8, (130, 40, 0), (40, 60, 0), GLU, 6, 8, eyes=1, brows=1, mouth=1)
for n, t in enumerate(range(T_C2 + 12, END_T, 5)):
    g5(t, (150 + 6 * (n % 2), 40, 10), (40, 60, 0), GLU, 4 + 3 * (n % 2), 10 - 6 * (n % 2), ear_R=-10 + 14 * (n % 2), ear_L=-10 + 14 * (n % 2), eyes=1, brows=1, mouth=1 if n % 2 else 2)
d5(0, END_T)
for k, t in enumerate(range(1, END_T, 4)):
    g1(t, (120 + 30 * math.sin(k * 1.6), 30 + 20 * math.cos(k * 1.6), 0), (40, 60, 0), GLU, 2, 8, eyes=1, brows=1, mouth=2 if k % 2 else 1, nh=4, fh=1)
d1(0, END_T)
place(w5, lambda t: (G5.x + 0.45 * smooth((t - T_C1) / 6) * (t > T_C1) - 0.25 * smooth((t - T_C2 - 10) / 10) * (t > T_C2 + 10), G5.y, G5.z - 0.25 * math.sin(min(max((t - T_C2 + 2) / 12, 0), 1) * math.pi)))
scene.frame_set(F0 + T_C1 + 1)
HIT = bone_at(w5, "spine", 0.7)
flash("fx.hit", "fx-burst", 0.9, HIT, 0, T_C1 + 1, (0.7, 1.1, 0.9, 0.5), -1.3)
flash("fx.sp", "blood-spray1", 1.0, HIT, 20, T_C1 + 2, (0.5, 0.8, 1.0, 0.9, 0.6, 0.3), -1.25)
drops("fx.bl", ["blood-drop1", "blood-drop2"], 8, 4, T_C1 + 1, 0, HIT, (0.0, 0.07), (0.02, 0.10), y=-1.3, size=(0.06, 0.12), life=16)


def cam_at(t):
    x, z, o = lerp_keys([(0, 7.1, 1.65, 8.4), (T_BACK, 6.6, 1.8, 9.6), (T_H2 + 8, 6.6, 1.8, 9.6), (T_C1 - 4, 7.3, 1.6, 7.6), (T_C2 + 8, 7.3, 1.6, 7.4), (END_T, 6.2, 1.8, 9.4)], t)
    k = t - T_C1
    s = 0.06 * (1 - k / 8) * (-1) ** t if 0 <= k < 8 else 0
    return x + s, z, o


shoot(cam_at)
save()
