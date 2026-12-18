"""Shot 34, the boat's shore: W5 has his back to Zug, squaring up to Kramus. Zug goes in: the first cut, W5 ducks it and spins round.
A gold spark comes streaking in from the right (Hilda, far off up the beach); it runs down Zug's blade; the second cut goes home. W5
goes over and stays down.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/shot_34.py   -> shot-34.blend
    ./render_r2.sh 34                                                                  -> render/shot-34.mp4
"""
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
NAME, SRC, AT, F0, END_T = "Shot 34", "shot-28.blend", 4590, 4590, 84
exec(compile((HERE / "r2.py").read_text(), "r2.py", "exec"))
drop("fx.", "z.")
T_GO, T_1, T_SP, T_2 = 4, 20, 34, 46
SLOPE = math.tan(math.radians(5.0))
ground = lambda x: 0.10 + (x - 8.0) * SLOPE if x < 8 else 0.10  # noqa: E731
zug, w5 = OB["Zug"], OB["W5"]
Z0, G5 = zug.location.copy(), w5.location.copy()
ZX = G5.x - 1.6
zp, zd = actor(zug, "zug", "zug_34")
B9 = [("root", "bow", 9)]
GUARD = ((30, -30, 6), (-24, -20, 18))
LUNGE = ((50, -60, 10), (-40, -10, 30))
RUN = (((40, -50, 10), (-30, -20, 20)), ((-24, -30, 20), (36, -50, 10)))
zp(1, (40, 90, 0), (14, 112, 0), GUARD, 4, 4, True, B9, eyes=4, brows=4, mouth=5, nh=0, fh=0)
for n, t in enumerate(range(T_GO, T_1 - 6, 3)):
    zp(t, (60, 70, 0), (20, 100, 0), RUN[n % 2], -10, 6, True, B9, eyes=4, brows=4, mouth=3)
zp(T_1 - 4, (130, 40, 0), (10, 90, 0), GUARD, 10, 4, True, B9, eyes=4, brows=4, mouth=2)
zp(T_1, (80, 0, 0), (-30, 60, 0), LUNGE, -20, 10, True, B9, eyes=3, brows=4, mouth=2)                       # 1: ducked
zp(T_1 + 6, (70, 20, 0), (-10, 70, 0), LUNGE, -12, 8, True, B9, eyes=3, brows=2, mouth=3)
zp(T_SP + 2, (60, 60, 0), (20, 100, 0), GUARD, 0, -10, True, B9, eyes=3, brows=0, mouth=4)                    # the gold runs down his blade
zp(T_2 - 4, (140, 40, 0), (10, 90, 0), GUARD, 12, 4, True, B9, eyes=4, brows=4, mouth=2)
zp(T_2, (80, -10, 0), (-30, 60, 0), LUNGE, -24, 12, True, B9, eyes=4, brows=4, mouth=2)                      # 2: home
zp(T_2 + 8, (70, 10, 0), (-10, 70, 0), LUNGE, -16, 8, True, B9, eyes=4, brows=4, mouth=5)
zp(END_T, (40, 70, 0), (14, 100, 0), GUARD, 4, 6, True, B9, eyes=4, brows=4, mouth=5)
zd(0, END_T)
place(zug, lambda t: (lambda x: (x, Z0.y, ground(x) + 0.1))(Z0.x + (ZX - Z0.x) * smooth((t - T_GO) / (T_1 - 6 - T_GO)) * (t > T_GO) + 0.3 * smooth((t - T_2 + 4) / 4) * (t > T_2 - 4)))
SPK = lambda t: lerp1([(0, 0), (T_SP, 0), (T_SP + 4, 1), (T_2 + 6, 1), (T_2 + 16, 0)], t)  # noqa: E731
blade = held("z.seax", "sword", 0.95, zug, lambda t: lerp1([(0, 30), (T_1 - 4, 70), (T_1, -30), (T_1 + 8, 10), (T_SP, 30), (T_2 - 4, 80), (T_2, -40), (T_2 + 8, 10), (END_T, 30)], t))
ZH = track(zug, "hand.R", 0.6)
gl = soft("fx.zglow", "glow-smooth", 1.1)
anim_soft(gl, lambda t: (ZH[t].x + 0.3, -1.3, ZH[t].z + 0.15, 0, (1.4, 0.6), 0.8 * SPK(t)))
sp = soft("fx.gold", "glow-smooth", 0.9)
anim_soft(sp, lambda t: (lambda u: (ZH[T_SP].x + 10 * (1 - u), -1.4, ZH[T_SP].z + 4 * (1 - u), 0, (1.6, 0.5), 1 if 0 < u < 1 else 0))(min(max((t - T_SP + 10) / 10, 0), 1)))
flash("fx.gin", "rays", 2.0, ZH[T_SP], 0, T_SP, (0.6, 1.0, 1.1, 0.9, 0.6, 0.3), -1.45, "BLENDED")
gk, gdone = poser(w5, "goblin", "W5_34")
GST, GLU = ((16, -18, 0), (-16, -14, 14)), ((46, -40, 0), (-36, -10, 26))


def gp(t, near, far_, spine=0, head=0, legs=GST, ear=0, **f):
    gk(max(1, t), (*near, *legs[0]), (*far_, *legs[1]), spine=spine, neck=0, head=head, **{"ear.R": ear, "ear.L": ear}, props=face(f))


gp(1, (150, 40, 10), (40, 60, 0), 4, 10, GLU, eyes=1, brows=1, mouth=1, nh=4, fh=1)
gp(T_1, (60, 60, 0), (20, 60, 0), -50, 30, ((40, -80, 20), (-10, -70, 40)), ear=-30, eyes=3, mouth=2)       # ducks
gp(T_1 + 8, (150, 40, 10), (40, 60, 0), 6, 8, GLU, eyes=3, brows=0, mouth=4)
gp(T_2 - 2, (160, 54, 24), (30, 60, 0), 20, 10, GLU, eyes=4, brows=4, mouth=2)
gp(T_2 + 1, (40, 10, 0), (30, 10, 0), 30, 50, ((60, -40, 10), (40, -50, 10)), ear=40, eyes=2, brows=2, mouth=2)
gp(T_2 + 10, (100, 10, 0), (110, 10, 0), 4, 10, ((70, -30, 10), (50, -60, 10)), ear=-30, eyes=2, mouth=4)
gp(END_T, (96, 4, 0), (100, 4, 0), 2, 4, ((74, -14, 0), (60, -30, 0)), ear=-34, eyes=2, mouth=4)
gdone(0, END_T)
GS = abs(w5.scale.z)
for t in range(0, END_T + 1):
    w5.scale = (GS * (1 if t < T_1 + 4 else -1), GS, GS)                                                       # spins round to face Zug
    w5.keyframe_insert("scale", frame=F0 + t)
fall_dead(w5, T_2 + 1, back=0.6)
scene.frame_set(F0 + T_2 + 1)
P = bone_at(w5, "spine", 0.7)
P.y = 0
flash("fx.hit", "fx-burst", 1.1, P, 0, T_2 + 1, (0.7, 1.1, 1.0, 0.6, 0.3), -1.3)
flash("fx.sp", "blood-spray2", 1.6, P, 20, T_2 + 2, (0.5, 0.8, 1.0, 1.05, 1.0, 0.9, 0.7, 0.4), -1.25)
drops("fx.peb", ["fx-pebble1", "fx-pebble2"], 14, 5, T_2 + 10, 0.2, Vector((G5.x + 0.6, 0, 0.1)), (-0.08, 0.08), (0.04, 0.11), g=0.011, size=(0.07, 0.14), life=12, y=-0.8, spin=24)


def cam_at(t):
    x, z, o = lerp_keys([(0, 8.0, 1.9, 10.8), (T_1 - 4, 8.4, 1.8, 8.4), (T_SP, 8.2, 1.9, 8.8), (T_2 + 6, 8.4, 1.8, 8.0), (END_T, 8.8, 1.9, 9.4)], t)
    k = t - T_2
    return x + (0.08 * (1 - k / 8) * (-1) ** t if 0 <= k < 8 else 0), z, o


shoot(cam_at)
save()
