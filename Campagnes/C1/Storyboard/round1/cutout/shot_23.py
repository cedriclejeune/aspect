"""Shot 23, side view, behind the boulder: Kramus' eye over the top; he rises, stabs his spear out toward Far Reacher and bellows the
order: a gold flare at its point, a streak of gold away to the right. Then he climbs out from behind the stone and limps off left,
for the boat.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/shot_23.py   -> shot-23.blend
    ./render_r2.sh 23                                                                  -> render/shot-23.mp4
"""
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
NAME, SRC, AT, F0, END_T = "Shot 23", "shot-22.blend", 3954, 3954, 70
exec(compile((HERE / "r2.py").read_text(), "r2.py", "exec"))
drop("fx.")
T_UP, T_ORDER, T_OUT, T_RUN = 8, 16, 40, 48
kra = OB["Kramus_side.rig"]
rides = kramus_rides(kra)
K0 = kra.location.copy()
spear = kra.pose.bones["spear"]
kk, kdone = poser(kra, "kramus", "kramus_23")
CROUCH = ((50, -84, 30), (40, -84, 40))
STAND = ((20, -20, 6), (-14, -16, 18))
RUN = (((40, -50, 10), (-30, -20, 20)), ((-24, -30, 20), (36, -50, 10)))
kpose(1, TIRED, (50, 80, 0), -14, 12, 0, CROUCH, eyes=4, brows=3, mouth=1, nh=2, fh=0)
kpose(T_UP, TIRED, (50, 80, 0), -6, 10, -10, STAND, eyes=4, brows=3, mouth=3)
kpose(T_ORDER - 3, (110, 40, 0), (40, 60, 0), -10, 6, -20, STAND, eyes=4, brows=4, mouth=3)                    # draws back
kpose(T_ORDER, (80, 6, 0), (20, 40, 0), -20, 14, -58, STAND, eyes=3, brows=4, mouth=2)                         # THERE! the spear out at him
for n, t in enumerate(range(T_ORDER + 3, T_ORDER + 18, 3)):
    kpose(t, (80 + 4 * (n % 2), 6, 0), (20, 40, 0), -20, 14 - 4 * (n % 2), -58 + 3 * (n % 2), STAND, eyes=3, brows=4, mouth=2 if n % 2 else 4)
kpose(T_OUT - 4, TIRED, (30, 60, 0), -6, 2, -10, STAND, eyes=4, brows=3, mouth=3)
kpose(T_OUT, TIRED, (60, 60, 0), -10, -14, -20, ((60, -40, 10), (-10, -20, 20)), eyes=4, brows=4, mouth=3)        # turns away, out
for n, t in enumerate(range(T_RUN, END_T, 4)):
    kpose(t, TIRED, (30 + 30 * (n % 2), 50, 0), -16, 4, -24 + 6 * (n % 2), RUN[n % 2], eyes=2, brows=2, mouth=3 if n % 2 else 5)
kdone(0, END_T)
KS = abs(kra.scale.z)
for t in range(0, END_T + 1):
    kra.scale = (KS * (1 if t < T_OUT else -1), KS, KS)
    kra.keyframe_insert("scale", frame=F0 + t)


def k_at(t):
    up = 0.78 * smooth((t - 2) / (T_UP - 2)) if t > 2 else 0
    x = K0.x - 0.13 * max(0, t - T_RUN) - 0.6 * smooth((t - T_OUT) / 8) * (t > T_OUT)
    y = K0.y + 0.9 * smooth((t - T_OUT) / 8) * (t > T_OUT)
    hop = 0.08 * abs(math.sin((t - T_RUN) * math.pi / 4)) if t > T_RUN else 0
    return (x, y, K0.z + up + hop)


place(kra, k_at)
rides()
scene.frame_set(F0 + T_ORDER)
TIP = bone_at(kra, "spear", 1.0)
TIP.y = 0
flash("fx.flare", "rays", 3.0, TIP, 0, T_ORDER, (0.5, 0.9, 1.2, 1.2, 1.1, 1.0, 0.8, 0.6, 0.4, 0.2), -1.5, "BLENDED")
flash("fx.fl2", "fx-burst", 0.9, TIP, 0, T_ORDER, (0.6, 1.0, 0.9, 0.6), -1.52)
g = soft("fx.streak", "glow-smooth", 0.9)
anim_soft(g, lambda t: (TIP.x + 0.55 * max(0, t - T_ORDER - 2), -1.45, TIP.z + 0.05 * max(0, t - T_ORDER - 2), 0, (1.6, 0.5), 1 if T_ORDER + 2 <= t < T_ORDER + 24 else 0))
for n in range(6):
    sp = spr(f"fx.sp{n}", "spark", 0.22)
    anim(sp, lambda t, n=n: (TIP.x + 0.55 * max(0, t - T_ORDER - 2 - 2 * n), -1.46, TIP.z + 0.05 * max(0, t - T_ORDER - 2 - 2 * n) + 0.08 * math.sin(t + n), 20 * t, 1 if T_ORDER + 2 + 2 * n <= t < T_ORDER + 24 else 0))
drops("fx.peb", ["fx-pebble1", "fx-pebble2"], 16, 4, T_RUN, 3, lambda n, t: Vector((k_at(min(t, END_T))[0] + 0.6, 0, k_at(min(t, END_T))[2] - 0.6)), (0.0, 0.07), (0.03, 0.08), g=0.011, size=(0.06, 0.12), life=10, y=0.0, spin=24)


def cam_at(t):
    return lerp_keys([(0, 39.8, 1.55, 7.2), (T_UP, 39.6, 1.8, 7.6), (T_ORDER + 2, 40.4, 1.9, 8.6), (T_OUT, 39.4, 1.8, 8.0), (END_T, 36.6, 1.8, 8.4)], t)


shoot(cam_at)
save()
