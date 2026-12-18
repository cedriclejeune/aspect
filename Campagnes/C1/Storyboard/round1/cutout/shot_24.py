"""Shot 24, side view: Far Reacher, still on one knee after his spell. Kramus' gold streak comes in from the left and goes into him: he
is up, two strides, the big sword round: B takes it on the shoulder, reels, keeps his feet. Far Reacher roars, the sword goes right
up and comes down: B is cut down.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/shot_24.py   -> shot-24.blend
    ./render_r2.sh 24                                                                  -> render/shot-24.mp4
"""
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
NAME, SRC, AT, F0, END_T = "Shot 24", "shot-16.blend", 2622, 4024, 110
exec(compile((HERE / "r2.py").read_text(), "r2.py", "exec"))
drop("fx.", "f.arrow")
take("shot_02.py", ("strike_pose",), ("WRIST", "TWO_HANDS", "LAST_UA"))
T_IN, T_UP, T_W1, T_ROAR, T_W2 = 6, 12, 30, 48, 62
far, bg = OB["FarReacher_side.rig"], OB["B"]
F0X, B0 = far.location.copy(), bg.location.copy()
held_sword = sword                      # (the goblins' sword sprite; strike_pose reads "sword" as his sword's number)
sword = int(far.pose.bones["hand.R"]["sword"])
fk_, fdone = poser(far, "far-reacher", "far_24")
FH = far.pose.bones["head"]


def fpose(f, *a, eyes=4, brows=4, mouth=3, **kw):
    strike_pose(max(1, f), *a, **kw)
    for p, v in (("eyes", eyes), ("brows", brows), ("mouth", mouth)):
        FH[p] = v
        FH.keyframe_insert(f'["{p}"]', frame=max(1, f))


LUNGE, GUARD = ((56, -62, 6), (-46, -8, 20)), ((30, -34, 2), (-30, -12, 16))
DROP = ((84, -92, 8), (-12, -86, 60))
RUN = (((40, -50, 10), (-30, -20, 20)), ((-24, -30, 20), (36, -50, 10)))
fpose(1, 34, 46, -78, -26, *DROP, 44, 28, neck=14, head=4, cloak=4, cloak_tip=5)
fpose(T_IN + 2, 34, 46, -70, -20, *DROP, 44, 28, neck=6, head=14, cloak=4, cloak_tip=5, eyes=3, brows=0, mouth=4)     # it goes into him
fpose(T_UP, 40, 70, 70, -4, *GUARD, 50, 50, neck=4, head=4, cloak=-4, cloak_tip=-6, eyes=4, brows=4, mouth=2)        # up
for n, t in enumerate(range(T_UP + 4, T_W1 - 6, 4)):
    fpose(t, 70, 66, 100, -8, *RUN[n % 2], 80, 50, neck=6, head=2, cloak=-10, cloak_tip=-14)
fpose(T_W1 - 5, 110, 50, 140, 10, *GUARD, 112, 46, neck=-2, head=-2, cloak=6, cloak_tip=8)                          # winds up
fpose(T_W1 - 2, 116, 48, 148, 12, *GUARD, 116, 46, neck=-2, head=-4, cloak=0, cloak_tip=0)
fpose(T_W1, 104, 14, 26, 2, *LUNGE, 90, 20, neck=8, head=2, cloak=-20, cloak_tip=-26, mouth=2)                      # 8
fpose(T_W1 + 4, 100, 14, 8, -4, *LUNGE, 70, 14, neck=12, head=4, cloak=-26, cloak_tip=-34)
fpose(T_ROAR - 6, 70, 66, 100, 4, *GUARD, 80, 50, neck=2, head=2, cloak=6, cloak_tip=4, eyes=3, brows=4, mouth=3)
fpose(T_ROAR, 70, 70, 110, -6, *GUARD, 80, 50, neck=-10, head=-14, cloak=10, cloak_tip=14, eyes=1, brows=4, mouth=2)  # roars
fpose(T_W2 - 6, 140, 30, 170, 14, *GUARD, 140, 32, neck=-4, head=-6, cloak=6, cloak_tip=2)                          # right up
fpose(T_W2 - 2, 146, 32, 176, 14, *GUARD, 146, 34, neck=-4, head=-7, cloak=2, cloak_tip=0, mouth=2)
fpose(T_W2, 100, 14, -10, -8, *LUNGE, 70, 14, neck=12, head=6, cloak=-26, cloak_tip=-34, mouth=2)                   # down: 13
fpose(T_W2 + 5, 96, 18, -20, -10, *LUNGE, 66, 16, neck=12, head=6, cloak=-14, cloak_tip=-20)
fpose(T_W2 + 20, 60, 60, 60, -4, *GUARD, 60, 50, neck=6, head=4, cloak=4, cloak_tip=4, eyes=4, brows=4, mouth=5)
for n, t in enumerate(range(T_W2 + 26, END_T, 6)):
    fpose(t, 60, 60, 60, -4 + 3 * (n % 2), *GUARD, 60, 50, neck=6, head=4 - 4 * (n % 2), cloak=4, cloak_tip=4, eyes=4, brows=4, mouth=5 if n % 2 else 3)
fdone(0, END_T, True)
place(far, lambda t: (F0X.x + 2.3 * smooth((t - T_UP) / (T_W1 - 4 - T_UP)) * (t > T_UP) + 0.4 * smooth((t - T_W2 + 4) / 6) * (t > T_W2 - 4), F0X.y,
                      F0X.z + (0.10 * abs(math.sin((t - T_UP) * math.pi / 4)) if T_UP < t < T_W1 - 4 else 0)))

# ------------------------------------------------------------------ B: comes in to meet him; takes the first; the second takes him
gk, gdone = poser(bg, "goblin", "B_24")
GST, GLU = ((16, -18, 0), (-16, -14, 14)), ((46, -40, 0), (-36, -10, 26))


def gp(t, near, far_, spine=0, head=0, legs=GST, ear=0, **f):
    gk(max(1, t), (*near, *legs[0]), (*far_, *legs[1]), spine=spine, neck=0, head=head, **{"ear.R": ear, "ear.L": ear}, props=face(f))


gp(1, (100, 90, 0), (100, 90, 0), 18, 0, ((26, -30, 10), (-20, -20, 10)), ear=-30, eyes=3, brows=2, mouth=3, nh=4, fh=1)
gp(T_UP + 2, (110, 40, 0), (60, 60, 0), -10, 10, GLU, ear=20, eyes=3, brows=2, mouth=2)
gp(T_W1 - 4, (120, 40, 0), (70, 60, 0), -14, 10, GLU, eyes=4, brows=4, mouth=2)
gp(T_W1 + 1, (60, 60, 0), (20, 40, 0), 26, 24, ((20, -30, 10), (-30, -20, 20)), ear=30, eyes=2, brows=2, mouth=2)       # hit: reels
gp(T_W1 + 10, (110, 40, 0), (60, 60, 0), 4, 6, GLU, ear=0, eyes=3, brows=2, mouth=3)
gp(T_ROAR + 2, (90, 50, 0), (50, 60, 0), 14, 4, GST, ear=-20, eyes=3, brows=0, mouth=4)                                # the roar: he wilts
gp(T_W2 + 1, (40, 10, 0), (30, 10, 0), 30, 50, ((60, -40, 10), (40, -50, 10)), ear=40, eyes=2, brows=2, mouth=2)
gp(T_W2 + 10, (100, 10, 0), (110, 10, 0), 4, 10, ((70, -30, 10), (50, -60, 10)), ear=-30, eyes=2, mouth=4)
gp(END_T, (96, 4, 0), (100, 4, 0), 2, 4, ((74, -14, 0), (60, -30, 0)), ear=-34, eyes=2, mouth=4)
gdone(0, END_T)
BX = B0.x - 1.0


def b_at(t):
    x = B0.x + (BX - B0.x) * smooth((t - T_UP) / 12) * (t > T_UP)
    x += 0.45 * smooth((t - T_W1) / 6) * (t > T_W1) - 0.2 * smooth((t - T_W1 - 10) / 10) * (t > T_W1 + 10)
    return (x, B0.y, B0.z)


place(bg, b_at)
scene.frame_set(F0)
fall_dead(bg, T_W2 + 1, back=0.6)
OB.remove(OB["B.sword"], do_unlink=True)
held_sword("B.sword", bg, lambda t: lerp1([(0, 62), (T_UP + 2, 120), (T_W1 + 1, 160), (T_W1 + 10, 120), (T_W2, 110), (T_W2 + 10, 30), (END_T, 20)], t))

# ------------------------------------------------------------------ the gold comes in; the cuts
scene.frame_set(F0 + T_IN)
CH = bone_at(far, "spine", 0.7)
CH.y = 0
g = soft("fx.streak", "glow-smooth", 0.9)
anim_soft(g, lambda t: (CH.x - 6 + 6 * min(max((t - 0) / T_IN, 0), 1), -1.45, CH.z + 0.3, 0, (1.6, 0.5), 1 if t <= T_IN else 0))
flash("fx.gin", "rays", 2.6, CH, 0, T_IN, (0.6, 1.0, 1.2, 1.1, 0.9, 0.6, 0.3), -1.5, "BLENDED")
gg = soft("fx.gglow", "glow-smooth", 2.8)
anim_soft(gg, lambda t: (CH.x, -1.2, CH.z, 0, 1, lerp1([(0, 0), (T_IN, 0), (T_IN + 2, 0.9), (T_IN + 16, 0)], t)))
for n, t0 in enumerate((T_W1, T_W2)):
    scene.frame_set(F0 + t0 + 1)
    P = bone_at(bg, "spine", 0.8)
    P.y = 0
    flash(f"fx.hit{n}", "fx-burst", 1.0 + 0.4 * n, P, 0, t0 + 1, (0.7, 1.1, 1.0, 0.6, 0.3), -1.3)
    flash(f"fx.sp{n}", "blood-spray2", 1.6 + 0.6 * n, P, 20, t0 + 2, (0.5, 0.8, 1.0, 1.05, 1.0, 0.9, 0.7, 0.4), -1.25)
    drops(f"fx.bl{n}", ["blood-drop1", "blood-drop2", "blood-drop3"], 10 + 8 * n, 4 + n, t0 + 1, 0.3, P, (0.0, 0.12), (0.02, 0.14), y=-1.3, size=(0.06, 0.13), life=16)
drops("fx.peb", ["fx-pebble1", "fx-pebble2"], 14, 6, T_W2 + 10, 0.2, Vector((BX + 1.0, 0, 0.0)), (-0.08, 0.08), (0.04, 0.11), g=0.011, size=(0.07, 0.14), life=12, y=-0.8, spin=24)


def cam_at(t):
    x, z, o = lerp_keys([(0, 48.1, 2.25, 4.6), (T_IN, 48.1, 2.2, 5.0), (T_UP + 4, 49.2, 2.2, 8.0), (T_W1, 50.0, 2.2, 8.4), (T_ROAR, 49.8, 2.4, 7.0), (T_W2, 50.0, 2.2, 8.0), (END_T, 50.0, 2.1, 8.6)], t)
    for t0, a in ((T_W1, 0.08), (T_W2, 0.16)):
        k = t - t0
        if 0 <= k < 10:
            x += a * (1 - k / 10) * (-1) ** t
    return x, z, o


shoot(cam_at)
save()
