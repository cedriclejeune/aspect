"""Shot 33, the archers' rock: Hilda's stone cracks off the standing archer (A1); a grey arrow takes him in the shoulder, the next goes
past. Then the light goes violet: a small black bell comes down out of the air over him, its runes catch, and it tolls once, deep: his
soul is pulled up out of him into the bell, and he topples off the rock. The kneeling archer (A2) stares at the empty place beside him.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/shot_33.py   -> shot-33.blend
    ./render_r2.sh 33                                                                  -> render/shot-33.mp4
"""
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
NAME, SRC, AT, F0, END_T = "Shot 33", "shot-16a.blend", 1032, 1068, 110
exec(compile((HERE / "r2.py").read_text(), "r2.py", "exec"))
T_ST, T_A1, T_A2, T_DOWN, T_TOLL, T_FALL, T_FADE = 4, 14, 22, 30, 54, 70, 86
a1, a2 = OB["archer.one"], OB["archer.two"]
scene.frame_set(F0)
A1L, A2L = a1.location.copy(), a2.location.copy()
HD1 = bone_at(a1, "head", 0.5)
CH1 = bone_at(a1, "spine", 0.7)
for o in OB:
    if o.name.startswith(("fx.arrow", "fx.streak")):
        o.hide_render = True
# A1: the stone, the arrow; at the toll he arches, then topples back off the rock
gone = lambda t: smooth((t - T_FALL) / 10) if t > T_FALL else 0  # noqa: E731
for t in range(0, END_T + 1):
    j = 0.10 * (1 - (t - T_ST) / 6) * (-1) ** t if 0 <= t - T_ST < 6 else 0
    j += 0.08 * (1 - (t - T_A1) / 6) * (-1) ** t if 0 <= t - T_A1 < 6 else 0
    arch = 0.12 * smooth((t - T_TOLL) / 6) * (t < T_FALL) if t > T_TOLL else 0
    g = gone(t)
    key_loc(a1, t, (A1L.x + j + 1.2 * g, A1L.y + 0.6 * g, A1L.z + arch - 2.4 * g * g))
    a1.rotation_euler = (0, -math.radians(70 * g), 0)
    a1.keyframe_insert("rotation_euler", frame=F0 + t)
finish(a1)
for n in ("archer.one.bow", "archer.one.string0", "archer.one.string1"):          # (the bow stays on the rock as he goes over)
    for t, v in ((0, False), (T_FALL + 2, False), (T_FALL + 3, True)):
        OB[n].hide_render = v
        OB[n].keyframe_insert("hide_render", frame=F0 + t)
for t in range(0, END_T + 1):                                                                    # A2: starts, hops round
    h = 0.14 * math.sin(min(max((t - T_FALL - 4) / 6, 0), 1) * math.pi)
    key_loc(a2, t, (A2L.x - 0.15 * smooth((t - T_FALL - 4) / 8) * (t > T_FALL + 4), A2L.y, A2L.z + h))
finish(a2)
flash("fx.st", "fx-burst", 0.8, HD1 + Vector((-0.2, 0, 0.1)), 0, T_ST, (0.7, 1.1, 0.9, 0.5), 1.4)
s = spr("fx.stone", "fx-stone", 0.2)
anim(s, lambda t: (HD1.x - 0.2 - 0.5 * (T_ST - t), 1.4, HD1.z + 0.1, 40 * t, 1) if T_ST - 6 <= t < T_ST else
     ((HD1.x - 0.3 - 0.06 * (t - T_ST), 1.4, HD1.z + 0.1 + 0.12 * (t - T_ST) - 0.02 * (t - T_ST) ** 2, 40 * t, 1) if 0 <= t - T_ST < 12 else (0, 0, -90, 0, 0)))
arw = spr("fx.ar1", "zug-arrow", 0.9, 0.95, 0.5)
anim(arw, lambda t: ((CH1.x - 0.25 - 0.8 * (T_A1 - t), 1.45, CH1.z, 8, 1) if T_A1 - 6 <= t < T_A1 else
                     ((lambda g: (CH1.x - 0.25 + 1.2 * g, 1.45 + 0.6 * g, CH1.z - 2.4 * g * g, 8 + 70 * g, 1))(gone(t)) if t >= T_A1 else (0, 0, -90, 0, 0))))
ar2 = spr("fx.ar2", "zug-arrow", 0.9, 0.95, 0.5)
anim(ar2, lambda t: (CH1.x - 4.0 + 0.8 * (t - T_A2 + 6), 1.45, CH1.z + 0.8, 8, 1) if 0 <= t - T_A2 + 6 < 14 else (0, 0, -90, 0, 0))
# the bell
me = bpy.data.meshes.new("veil")
me.from_pydata([(-40, 0, -14), (40, 0, -14), (40, 0, 14), (-40, 0, 14)], [], [(0, 1, 2, 3)])
take("shot_16.py", ("veil",))
DK = [(0, 0), (T_DOWN - 4, 0), (T_DOWN + 10, 0.6), (T_TOLL, 0.7), (T_TOLL + 2, 0.9), (T_FADE, 0.6), (END_T, 0.1)]
veil("fx.veil", (0.020, 0.006, 0.05), 3.2, lambda t: 0.8 * lerp1(DK, t))
W_ = 1.5
BZ = HD1.z + 0.55 + W_ * 1.1


def bell_z(t):
    return BZ + 6 * (1 - smooth((t - T_DOWN) / 16)) if t < T_DOWN + 16 else BZ


def swing(t):
    k = t - T_TOLL
    return 10 * math.exp(-k / 12) * math.sin(k * 0.5) if k >= 0 else 0


al = lambda t: lerp1([(0, 0), (T_DOWN, 0), (T_DOWN + 4, 1), (T_FADE, 1), (T_FADE + 12, 0)], t)  # noqa: E731
bl = soft("fx.bell", "bell", W_, 0.5, 0.965)
anim_soft(bl, lambda t: (HD1.x, 1.2, bell_z(t), swing(t), 1, al(t)))
ru = soft("fx.bellr", "bell-runes", W_, 0.5, 0.965)
anim_soft(ru, lambda t: (HD1.x, 1.19, bell_z(t), swing(t), 1, al(t) * lerp1([(0, 0), (T_DOWN + 16, 0), (T_TOLL - 4, 0.8), (T_TOLL, 1.4), (T_FADE, 0.6)], t)))
for n in range(3):
    flash(f"fx.ring{n}", "ring-violet", 2.0 + 1.4 * n, Vector((HD1.x, 0, BZ - 1.0)), 0, T_TOLL + 3 * n, (0.4, 0.7, 1.0, 1.2, 1.35, 1.45, 1.5, 1.5), 1.1, "BLENDED")
flash("fx.rays", "rays-violet", 4.0, Vector((HD1.x, 0, BZ - 0.8)), 0, T_TOLL, (0.6, 1.0, 1.2, 1.1, 0.9, 0.6, 0.3), 1.15, "BLENDED")
so = soft("fx.soul", "necro-soul", 0.7, 0.5, 0.0)
anim_soft(so, lambda t: (lambda u: (HD1.x, 1.3, HD1.z - 0.1 + (BZ - 1.2 - HD1.z) * u, 0, (0.8, 0.6 + 0.8 * u), (1 - u) if 0 < u < 1 else 0))(min(max((t - T_TOLL - 2) / 16, 0), 1)))
sm = soft("fx.smoke", "glow-smooth-violet", 3.0)
anim_soft(sm, lambda t: (HD1.x, 1.18, BZ - 0.8, 0, 1 + 0.03 * max(0, t - T_FADE), lerp1([(0, 0), (T_FADE, 0), (T_FADE + 4, 0.8), (T_FADE + 16, 0)], t)))


def cam_at(t):
    x, z, o = lerp_keys([(0, CAM0.x, CAM0.z, ORTHO0), (T_DOWN, CAM0.x + 0.2, CAM0.z + 0.8, ORTHO0 * 1.05), (T_TOLL, CAM0.x + 0.2, CAM0.z + 0.9, ORTHO0 * 0.95), (END_T, CAM0.x, CAM0.z + 0.5, ORTHO0 * 1.0)], t)
    k = t - T_TOLL
    return x + (0.12 * (1 - k / 12) * (-1) ** t if 0 <= k < 12 else 0), z, o


shoot(cam_at)
save()
