"""Shot 15, the boat's shore: Zug swims in from the left, comes up out of the surf, shakes himself, runs dripping past the hull to the stern, sets
his hands to it beside Chadbjorn: together, heave: the boat grinds down the shingle, its bow goes into the surf.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/shot_15.py   -> shot-15.blend
    ./render_r2.sh 15                                                                  -> render/shot-15.mp4
"""
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
NAME, SRC, AT, F0, END_T = "Shot 15", "shot-04.blend", 894, 2316, 156
exec(compile((HERE / "r2.py").read_text(), "r2.py", "exec"))
exec(compile((HERE / "shore.py").read_text(), "shore.py", "exec"))
T_UP, T_RUN, T_AT, T_H1, T_H2 = 34, 56, 92, 108, 128
S0 = 0.62
SHIFT = [(0, S0), (30, S0), (34, S0 + 0.10), (80, S0 + 0.10), (T_H1, S0 + 0.10), (T_H1 + 8, S0 + 0.75), (T_H2, S0 + 0.75), (T_H2 + 10, S0 + 1.9), (END_T, S0 + 3.0)]
sh = lambda t: lerp1(SHIFT, t)  # noqa: E731
boat_moves(sh, shake=((T_H1, 1.0), (T_H2, 1.3)))
BOWX = lambda t: BOAT_X - 0.46 * BOAT_W - sh(t)  # noqa: E731
shoot(lambda t: lerp_keys([(0, -2.0, 1.35, 8.6), (T_UP + 12, -1.6, 1.45, 8.6), (T_RUN, -0.8, 1.6, 9.0), (T_AT - 2, 6.3, 2.0, 10.0), (T_H1 - 2, 6.3, 2.0, 9.6), (T_H2, 5.6, 2.0, 10.4), (END_T, 2.4, 2.1, 14.0)], t))

# ------------------------------------------------------------------ Chadbjorn pushes, looks round, cheers, pushes
chad, _ = puppet("chadbjorn", "Chad", 1.0, flip=True)
cp, cd = actor(chad, "chadbjorn", "chad_15")
L1, L2 = ((54, -60, 20), (-40, -14, 30)), ((20, -60, 20), (-52, -6, 34))
for n, t in enumerate(range(1, T_AT - 8, 5)):
    cp(t, (104, -2, 0), (96, 2, 0), (L1, L2)[n % 2], -34 + 4 * (n % 2), 16, eyes=2 if n % 3 else 1, brows=2, mouth=3 if n % 2 else 2, nh=0, fh=0)
cp(T_AT - 4, (60, 60, 0), (90, 10, 0), L1, 0, 6, eyes=3, brows=0, mouth=4)
cp(T_AT + 2, (60, 60, 0), (90, 10, 0), L1, 2, 10, eyes=0, brows=0, mouth=1)
cp(T_H1 - 4, (90, 10, 0), (84, 10, 0), L1, -14, 8, eyes=4, brows=4, mouth=3)
WALK = (((40, -50, 10), (-40, -14, 30)), ((-36, -20, 20), (44, -50, 10)))
for T_, e in ((T_H1, T_H2 - 6), (T_H2, END_T)):
    cp(T_, (106, -6, 0), (98, -2, 0), L1, -40, 18, eyes=2, brows=2, mouth=3)
    for n, t in enumerate(range(T_ + 3, e, 4)):
        cp(t, (104, -2, 0), (96, 2, 0), WALK[n % 2], -38, 16, eyes=4 if T_ == T_H2 else 2, brows=4 if T_ == T_H2 else 2, mouth=2 if T_ == T_H2 and n % 2 else 3)
cd(0, END_T)
place(chad, lambda t: (stern_x(sh(t)) + 1.02, -0.55, ground(stern_x(sh(t)) + 1.0), 0))

# ------------------------------------------------------------------ Zug
zs = cast.scale("zug")
zug, za = puppet("zug", "Zug", zs, acts=("zug_side_run",))
B9 = [("root", "bow", 9)]
zp, zd = actor(zug, "zug", "zug_15")
SW = ((10, -10, 0), (-10, -20, 0))
for n, t in enumerate(range(1, T_UP - 2, 5)):
    zp(t, (170 - 110 * (n % 2), 10, 0), (60 + 110 * (n % 2), 10, 0), SW, 0, 34, False, B9, eyes=4, brows=4, mouth=3 if n % 2 else 4, nh=3, fh=3)
zp(T_UP + 2, (100, 40, 0), (60, 60, 0), ((40, -60, 10), (10, -40, 10)), -30, 10, True, B9, eyes=3, brows=2, mouth=2, nh=0, fh=0)
zp(T_UP + 8, (60, 40, 0), (30, 50, 0), ((30, -20, 0), (-20, -20, 14)), -20, 0, True, B9, eyes=2, mouth=3)
for n, t in enumerate(range(T_UP + 11, T_RUN - 2, 2)):                                        # shakes himself like a dog
    zp(t, (40 + 40 * (n % 2), 20, 0), (80 - 40 * (n % 2), 20, 0), ((20, -14, 0), (-18, -10, 12)), -10 + 8 * (n % 2), -14 + 26 * (n % 2), True, B9, eyes=2, brows=2, mouth=4)
zp(T_RUN - 2, (60, 40, 0), (-30, 40, 0), ((20, -14, 0), (-18, -10, 12)), -8, 6, True, B9, eyes=4, brows=4, mouth=5)
# at the stern
zp(T_AT, (60, 60, 0), (50, 60, 0), ((20, -20, 6), (-14, -14, 14)), 6, 4, True, B9, eyes=0, brows=3, mouth=1)
zp(T_AT + 5, (70, 60, 0), (60, 60, 0), ((20, -20, 6), (-14, -14, 14)), -4, -10, True, B9, eyes=0, brows=3, mouth=1)     # nods
zp(T_AT + 9, (90, 20, 0), (84, 20, 0), L1, -12, 8, True, B9, eyes=4, brows=4, mouth=3)
for T_, e in ((T_H1, T_H2 - 6), (T_H2, END_T)):
    zp(T_ - 4, (80, 40, 0), (74, 40, 0), L1, -8, 4, True, B9, eyes=4, brows=4, mouth=3)
    zp(T_, (100, -4, 0), (94, 0, 0), L1, -36, 18, True, B9, mouth=3)
    for n, t in enumerate(range(T_ + 3, e, 4)):
        zp(t, (98, -2, 0), (92, 2, 0), WALK[1 - n % 2], -34, 16, True, B9, mouth=3 if n % 2 else 2)
zd(0, END_T)
clip(zug, za[0], T_RUN, 1, 13, 12, (T_AT - T_RUN) / 12).extrapolation = "NOTHING"
nb = bpy.data.actions.new("zug_nobow")        # (the run would put his bow back in his hand: it lies by the sea rock)
old, zug.animation_data.action = zug.animation_data.action, nb
zug.pose.bones["root"]["bow"] = 9
for f in (1, END_T):
    zug.pose.bones["root"].keyframe_insert('["bow"]', frame=f)
zug.animation_data.action = old
clip(zug, nb, 0, 1, END_T)
zug.scale = (zs, zs, zs)
for t in range(0, END_T + 1):
    zug.scale = (zs * (-1 if t >= T_AT else 1), zs, zs)
    zug.keyframe_insert("scale", frame=F0 + t)
XS = -2.5


def zug_at(t):
    if t < T_UP:                                   # behind the water's edge: head and arms above it
        return (-5.8 + 2.7 * t / T_UP, 5.0, -1.75 + 0.10 * math.sin(t * 0.5), -46)
    if t < T_RUN:
        u = smooth(min((t - T_UP) / 10, 1))
        return (-3.1 + (XS + 3.1) * u, -0.7, -1.3 + 0.75 * u, -46 * (1 - u))
    if t < T_AT:
        u = (t - T_RUN) / (T_AT - T_RUN)
        x1 = stern_x(sh(T_AT)) + 2.1
        x = XS + (x1 - XS) * u
        return (x, -0.9, ground(x) - 0.35 * (1 - u) ** 2 - 0.05, 0)
    x = stern_x(sh(t)) + 1.95
    return (x, -0.35, ground(x) + 0.1, 0)


place(zug, zug_at)
BIG = [(0.3, .4), (0.6, .9), (0.85, 1.4), (1.0, 1.75), (1.08, 1.9), (1.14, 1.85), (1.2, 1.6), (1.25, 1.2), (1.3, .8), (1.32, .4)]


def splash(name, t0, xf, z, y, w):
    for m_, img in enumerate(("sea-crash1",)):
        ob = spr(f"{name}{m_}", img, w * (1 - 0.3 * m_), 0.5, 0.0, 0, None, "BLENDED")

        def fn(t, m_=m_):
            k = (t - t0) // 2 - m_
            return (xf(t), y - 0.06 * m_, z, 0, BIG[k] if 0 <= k < len(BIG) else 0)
        anim(ob, fn)


for n, t0 in enumerate(range(2, T_UP, 7)):
    splash(f"fx.sw{n}", t0, lambda t, t0=t0: -5.8 + 2.7 * t0 / T_UP + 0.7, -0.42, 4.8, 1.5)
splash("fx.up", T_UP - 2, lambda t: -2.9, -0.95, -1.0, 2.6)
for n, t0 in enumerate((T_H2 + 6, T_H2 + 14, T_H2 + 21)):
    splash(f"fx.bow{n}", t0, lambda t: BOWX(t) + 0.5, -1.05 - 0.15 * n, -0.9, 2.6 + 0.5 * n)
R0 = lambda n, t: Vector((zug_at(min(t, END_T))[0] + random.Random(n).uniform(-0.3, 0.3), 0, zug_at(min(t, END_T))[2] + random.Random(n + 50).uniform(1.2, 3.2)))  # noqa: E731
drops("fx.wet", ["fx-sweat1", "fx-sweat2"], 40, 4, T_UP + 4, 0.55, R0, (-0.12, 0.12), (0.02, 0.12), size=(0.08, 0.17), life=13, y=-1.2)
drops("fx.drip", "fx-sweat1", 34, 9, T_RUN, 2, R0, (-0.05, 0.0), (0.0, 0.03), size=(0.07, 0.13), life=13, y=-1.2)
drops("fx.peb", ["fx-pebble1", "fx-pebble2"], 40, 8, T_H1, 1.1, lambda n, t: Vector((stern_x(sh(min(t, END_T))) - 0.4 - 0.1 * (n % 20), 0, ground(6) - 0.1)), (-0.05, 0.09), (0.03, 0.10), g=0.010, size=(0.06, 0.13), life=12, y=-0.8, spin=24)
drops("fx.sweat", ["fx-sweat1", "fx-sweat2", "fx-sweat3"], 14, 6, T_H1, 3, lambda n, t: Vector((stern_x(sh(min(t, END_T))) + (0.5 if n % 2 else 1.6), 0, 2.6)), (0.0, 0.08), (0.04, 0.09), g=0.008, size=(0.10, 0.18), life=12, y=-1.0)
# ------------------------------------------------------------------ W5 and W1, nearer now, still coming
for n, name in enumerate(("W5", "W1")):
    runner(name, lambda t, n=n: (13.4 + 0.7 * n - 0.075 * max(0, t - 90 - 6 * n), 3.0 - 0.05 * n, 0.95 + 0.03 * n), scale=0.62, frames=8)
save()
