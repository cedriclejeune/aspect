"""Shot 13, the boat's shore: Chadbjorn runs in from the right, all but flies into the boat's stern, sets his shoulder to it and pushes:
nothing; again; it grates a hand's width down the shingle toward the water.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/shot_13.py   -> shot-13.blend
    ./render_r2.sh 13                                                                  -> render/shot-13.mp4
"""
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
NAME, SRC, AT, F0, END_T = "Shot 13", "shot-04.blend", 894, 2062, 130
exec(compile((HERE / "r2.py").read_text(), "r2.py", "exec"))
exec(compile((HERE / "shore.py").read_text(), "shore.py", "exec"))
T_HIT, T_P1, T_P2, T_P3 = 34, 58, 80, 100
SHIFT = [(0, 0), (T_P1, 0), (T_P1 + 3, 0.04), (T_P1 + 8, 0), (T_P2, 0), (T_P2 + 4, 0.10), (T_P2 + 10, 0.06), (T_P3, 0.06), (T_P3 + 8, 0.45), (T_P3 + 14, 0.60), (END_T, 0.62)]
boat_moves(lambda t: lerp1(SHIFT, t), shake=((T_HIT, 1.5), (T_P1, 0.6), (T_P2, 0.9), (T_P3, 1.2)))
shoot(lambda t: lerp_keys([(0, 4.4, 2.35, 13.8), (T_HIT - 4, 4.4, 2.35, 13.8), (T_HIT + 24, 6.6, 2.0, 9.6), (T_P3, 6.5, 1.95, 9.2), (END_T, 5.0, 2.0, 11.0)], t))
chad, acts = puppet("chadbjorn", "Chad", 1.0, flip=True, acts=("side_run",))
V = 0.205
STERN = stern_x(0)
X_PUSH = STERN + 1.02
X_HIT = X_PUSH
clip(chad, acts[0], 0, 1, 13, 9, 4)
cp, cd = actor(chad, "chadbjorn", "chad_13")
L1, L2 = ((54, -60, 20), (-40, -14, 30)), ((20, -60, 20), (-52, -6, 34))
PUSH = ((92, -8, 0), (84, -4, 0))
cp(T_HIT - 4, (80, 20, 0), (70, 20, 0), ((30, -10, 0), (40, -20, 0)), 18, 10, eyes=3, brows=2, mouth=2, nh=0, fh=0)     # brakes too late
cp(T_HIT, (110, 20, 0), (110, 20, 0), ((20, -10, 0), (10, -10, 0)), -10, 20, eyes=1 if False else 2, brows=2, mouth=3)   # bump
cp(T_HIT + 4, (100, 50, 0), (100, 50, 0), ((20, -30, 10), (-10, -20, 20)), 14, 6, eyes=3, mouth=4)
cp(T_HIT + 10, (60, 60, 0), (50, 60, 0), ((14, -10, 0), (-14, -10, 14)), -4, 6, eyes=0, brows=0, mouth=4)                # pants
cp(T_HIT + 14, (60, 60, 0), (50, 60, 0), ((14, -14, 0), (-14, -14, 14)), -14, 2, mouth=5)
cp(T_HIT + 18, (60, 60, 0), (50, 60, 0), ((14, -10, 0), (-14, -10, 14)), -4, 6, eyes=3, brows=2, mouth=4)                # looks back
cp(T_P1 - 4, (70, 40, 0), (60, 40, 0), L1, -14, 6, eyes=4, brows=4, mouth=3)                                             # sets himself
for T_, deep in ((T_P1, 0), (T_P2, 6), (T_P3, 12)):
    cp(T_, (100, -4, 0), (92, 0, 0), L1, -26 - deep, 14, eyes=2, brows=2, mouth=3, nh=0, fh=0)
    for n, t in enumerate(range(T_ + 2, T_ + 12, 2)):
        cp(t, (100 + deep, -2, 0), (92 + deep, 2, 0), L2 if (n % 2 and T_ != T_P3) else L1, -32 - deep + 3 * (n % 2), 18, eyes=2 if n % 3 else 1, mouth=3 if n % 2 else 2)
    if T_ != T_P3:
        cp(T_ + 14, (80, 30, 0), (70, 40, 0), L1, -10, -6, eyes=2, brows=2, mouth=4)                                      # breath
for n, t in enumerate(range(T_P3 + 13, END_T, 4)):
    cp(t, (104, -2, 0), (96, 2, 0), (((40, -50, 10), (-40, -14, 30)), ((-36, -20, 20), (44, -50, 10)))[n % 2], -36, 16, eyes=4, brows=4, mouth=3)
cd(T_HIT - 4, END_T)


def chad_at(t):
    x = X_HIT + max(0, T_HIT - t) * V
    x -= lerp1(SHIFT, t)
    return (x, -0.55, ground(x) + (0.2 * math.sin(min(max((t - T_HIT) / 6, 0), 1) * math.pi)), 0)


place(chad, chad_at)
drops("fx.peb", ["fx-pebble1", "fx-pebble2"], 34, 3, 2, 1.0, lambda n, t: Vector((chad_at(min(t, END_T))[0] + 0.2, 0, ground(8))), (0.02, 0.09), (0.05, 0.12), g=0.011, size=(0.06, 0.13), life=10, y=-0.7, spin=24)
drops("fx.pebb", ["fx-pebble1", "fx-pebble2"], 18, 8, T_P3 + 2, 0.5, lambda n, t: Vector((stern_x(0) - 1 - 0.25 * n, 0, ground(4))), (-0.08, 0.04), (0.03, 0.09), g=0.010, size=(0.06, 0.13), life=12, y=-0.8, spin=24)
drops("fx.sweat", ["fx-sweat1", "fx-sweat2", "fx-sweat3"], 22, 6, T_P1 - 6, 3, lambda n, t: Vector((chad_at(min(t, END_T))[0] - 0.55, 0, ground(8) + 2.35)), (0.0, 0.08), (0.04, 0.09), g=0.008, size=(0.10, 0.18), life=12, y=-0.9, spin=0)
flash("fx.bump", "fx-burst", 0.9, Vector((STERN + 0.25, 0, ground(8) + 1.7)), 10, T_HIT, (0.7, 1.1, 1.0, 0.7, 0.4), -0.8)
# ------------------------------------------------------------------ far off, round the cliff's foot: W5 and W1, running this way
for n, name in enumerate(("W5", "W1")):
    runner(name, lambda t, n=n: (12.0 + 0.5 * n - 0.06 * max(0, t - 70 - 6 * n), 3.9 - 0.02 * n, 1.55 + 0.02 * n), scale=0.42, frames=7)
save()
