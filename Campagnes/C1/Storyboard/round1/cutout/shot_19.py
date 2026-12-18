"""Shot 19, the boat's shore, wide: the bow is in the surf, Chadbjorn and Zug still heaving at the stern. Footsteps on the shingle: W5 and W1
run in from the right and skid to a stop a few strides off, axe up, sling whirling. Chadbjorn looks round, turns, backs against the hull;
Zug turns and puts his fists up, his bow left by the sea rock. Hold on the stand-off: everyone is low, and the boat isn't out yet.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/shot_19.py   -> shot-19.blend
    ./render_r2.sh 19                                                                  -> render/shot-19.mp4
"""
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
NAME, SRC, AT, F0, END_T = "Shot 19", "shot-15.blend", 2472, 3466, 124
exec(compile((HERE / "r2.py").read_text(), "r2.py", "exec"))
drop("fx.", "W5", "W1")
T_IN, T_LOOK, T_STOP, T_TURN, T_Z = 14, 34, 50, 56, 64
SLOPE = math.tan(math.radians(5.0))
ground = lambda x: 0.10 + (x - 8.0) * SLOPE if x < 8 else 0.10  # noqa: E731

# ------------------------------------------------------------------ the boat rocks in the surf
boat = OB["shore.boat"]
BL, BR = boat.location.copy(), -math.degrees(boat.rotation_euler.y)
boat.animation_data_clear()
anim(boat, lambda t: (BL.x, BL.y, BL.z + 0.06 * math.sin(t * 0.17), BR + 1.5 * math.sin(t * 0.2), 1))
for n, t0 in enumerate(range(6, END_T, 30)):
    ob = spr(f"fx.surf{n}", "sea-crash1", 2.4, 0.5, 0.0, 0, None, "BLENDED")
    BIG = [(0.3, .4), (0.6, .9), (0.85, 1.4), (1.0, 1.75), (1.08, 1.9), (1.14, 1.85), (1.2, 1.6), (1.25, 1.2), (1.3, .8), (1.32, .4)]
    anim(ob, lambda t, t0=t0: (BL.x - 2.6, -1.0, -0.95, 0, BIG[(t - t0) // 2] if 0 <= (t - t0) // 2 < len(BIG) else 0))

# ------------------------------------------------------------------ Chadbjorn: heaves, hears them, looks round, turns, backs against the hull
chad, zug = OB["Chad"], OB["Zug"]
C0, Z0 = chad.location.copy(), zug.location.copy()
cp, cd = actor(chad, "chadbjorn", "chad_19")
L1, L2 = ((54, -60, 20), (-40, -14, 30)), ((20, -60, 20), (-52, -6, 34))
WALK = (((40, -50, 10), (-40, -14, 30)), ((-36, -20, 20), (44, -50, 10)))
for n, t in enumerate(range(1, T_LOOK - 2, 4)):
    cp(t, (104, -2, 0), (96, 2, 0), WALK[n % 2], -38, 16, eyes=2, brows=2, mouth=3 if n % 2 else 2, nh=0, fh=0)
cp(T_LOOK, (100, 0, 0), (92, 4, 0), L1, -30, -30, eyes=3, brows=0, mouth=4)                     # looks back over his shoulder
cp(T_LOOK + 8, (100, 0, 0), (92, 4, 0), L1, -26, -34, eyes=3, brows=0, mouth=2)                 # gulps
cp(T_TURN, (20, 40, 0), (10, 40, 0), ((10, -10, 0), (-14, -10, 10)), 6, 8, eyes=3, brows=0, mouth=4)
cp(T_TURN + 6, (-30, 60, 0), (-20, 60, 0), ((14, -10, 0), (-14, -10, 10)), 10, 10, eyes=3, brows=0, mouth=4, nh=1, fh=1)   # backs against the hull
for n, t in enumerate(range(T_TURN + 12, END_T, 6)):
    cp(t, (-30 - 4 * (n % 2), 60, 0), (-20, 60, 0), ((14, -10, 0), (-14, -10, 10)), 10 + 2 * (n % 2), 8 - 4 * (n % 2), eyes=3, brows=0, mouth=4 if n % 2 else 2)
cd(0, END_T)
CS = abs(chad.scale.x)
for t in range(0, END_T + 1):
    chad.scale = (CS * (1 if t >= T_TURN else -1), CS, CS)
    chad.keyframe_insert("scale", frame=F0 + t)
place(chad, lambda t: (C0.x + 0.35 * smooth((t - T_TURN) / 8) if t > T_TURN else C0.x, C0.y, C0.z))

# ------------------------------------------------------------------ Zug: turns, fists up
zp, zd = actor(zug, "zug", "zug_19")
B9 = [("root", "bow", 9)]
for n, t in enumerate(range(1, T_Z - 6, 4)):
    zp(t, (98, -2, 0), (92, 2, 0), WALK[1 - n % 2], -34, 16, True, B9, eyes=4, brows=4, mouth=3 if n % 2 else 2, nh=0, fh=0)
zp(T_Z - 4, (90, 10, 0), (84, 10, 0), L1, -20, -24, True, B9, eyes=3, brows=2, mouth=3)            # looks round
zp(T_Z, (40, 40, 0), (30, 40, 0), ((24, -20, 0), (-20, -16, 14)), 0, 6, True, B9, eyes=4, brows=4, mouth=3)
zp(T_Z + 6, (34, 104, 0), (14, 112, 0), ((30, -30, 6), (-24, -20, 18)), 4, 4, True, B9, eyes=4, brows=4, mouth=5, nh=0, fh=0)   # fists up
for n, t in enumerate(range(T_Z + 12, END_T, 6)):
    zp(t, (34 + 6 * (n % 2), 104, 0), (14 - 6 * (n % 2), 112, 0), ((30, -30, 6), (-24, -20, 18)), 4 + 3 * (n % 2), 4, True, B9, eyes=4, brows=4, mouth=5 if n % 2 else 3)
zd(0, END_T)
ZS = abs(zug.scale.z)
for t in range(0, END_T + 1):
    zug.scale = (ZS * (1 if t >= T_Z else -1), ZS, ZS)
    zug.keyframe_insert("scale", frame=F0 + t)
place(zug, lambda t: (Z0.x + 0.3 * smooth((t - T_Z) / 8) if t > T_Z else Z0.x, Z0.y, Z0.z))

# ------------------------------------------------------------------ W5 and W1 run in, skid, square up
GX = {"W5": 8.7, "W1": 9.9}
gobs = {}
for n, name in enumerate(("W5", "W1")):
    t_in = T_IN + 5 * n
    x_in, x_end = 17.0 + 0.5 * n, GX[name]
    v = 0.2
    t_stop = t_in + (x_in - x_end) / v

    def g_at(t, x_in=x_in, x_end=x_end, t_in=t_in, t_stop=t_stop, n=n):
        if t < t_in:
            return (x_in, -0.2 - 0.25 * n, ground(x_in))
        if t < t_stop:
            x = x_in - v * (t - t_in)
            return (x, -0.2 - 0.25 * n, ground(x))
        k = min(t - t_stop, 6)
        x = x_end - 0.2 * math.sin(k / 6 * math.pi / 2)                 # the skid
        return (x, -0.2 - 0.25 * n, ground(x))
    gobs[name] = (runner(name, g_at), int(t_stop))
drops("fx.skid", ["fx-pebble1", "fx-pebble2"], 24, 9, gobs["W5"][1], 0.5, lambda n, t: Vector((GX["W5"] - 0.1 + (1.2 if n % 2 else 0), 0, 0.1)), (-0.09, 0.0), (0.03, 0.10), g=0.011, size=(0.06, 0.13), life=12, y=-1.2, spin=24)
for n, name in enumerate(("W5", "W1")):
    rg, ts = gobs[name]
    p, d = actor(rg, "goblin", f"{name}_19")
    GLU = ((46, -40, 0), (-36, -10, 26))
    q = lambda t, *a, **k: p(max(1, t - ts + 1), *a, **k)  # noqa: E731
    q(ts, (40, 60, -20), (30, 60, 0), GLU, -16, 12, ear_R=20, ear_L=20, eyes=3, brows=2, mouth=2, nh=4, fh=1)
    q(ts + 6, (150 if n == 0 else 120, 40, 10), (40, 60, 0), GLU, 4, 10, ear_R=-10, ear_L=-10, eyes=4, brows=4, mouth=3)       # weapon up
    for k, t in enumerate(range(ts + 10, END_T, 4)):
        if n == 0:
            q(t, (150 + 6 * (k % 2), 40, 10), (40, 60, 0), GLU, 4 + 3 * (k % 2), 10 - 6 * (k % 2), ear_R=-10 + 14 * (k % 2), ear_L=-10 + 14 * (k % 2), eyes=1, brows=1, mouth=1 if k % 2 else 2)
        else:                                                                                                    # the sling goes round
            q(t, (120 + 30 * math.sin(k * 1.6), 30 + 20 * math.cos(k * 1.6), 0), (40, 60, 0), GLU, 2, 8, eyes=1, brows=1, mouth=2 if k % 2 else 1)
    d(ts, END_T - ts + 1)


def cam_at(t):
    return lerp_keys([(0, 2.4, 2.1, 14.0), (T_IN, 2.6, 2.1, 14.0), (T_STOP, 5.6, 1.8, 11.0), (T_TURN + 14, 7.0, 1.7, 9.0), (END_T, 7.1, 1.65, 8.4)], t)


shoot(cam_at)
save()
