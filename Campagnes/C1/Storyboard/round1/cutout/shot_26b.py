"""Shot 26b, side view: Hilda, pan in hand over W6, still grinning. An arrow out of the right takes her high in the shoulder: she is
knocked half round, gasps. A second hisses past behind her and sticks quivering in the shingle. She looks off at the archers, jaw set.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/shot_26b.py   -> shot-26b.blend
    ./render_r2.sh 26b                                                                  -> render/shot-26b.mp4
"""
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
NAME, SRC, AT, F0, END_T = "Shot 26b", "shot-22.blend", 3954, 4274, 64
exec(compile((HERE / "r2.py").read_text(), "r2.py", "exec"))
drop("fx.", "h.")
T1, T2 = 12, 26
hil = OB["Hilda_side.rig"]
H0 = hil.location.copy()
hk, hdone = poser(hil, "hilda", "hilda_26b")
W14 = ((20, -14, -4), (-20, -10, 18))
BACK = ((-20, -10, 10), (30, -40, 20))


def hp(t, near, far, spine=0, head=0, legs=W14, **f):
    hk(max(1, t), (*near, *legs[0]), (*far, *legs[1]), spine=spine, neck=0, head=head, sling=0, props=[("hand.R", "sling", 0), *face(f)])


hp(1, (84, 30, 0), (10, 60, 0), 0, 6, eyes=1, brows=1, mouth=1, nh=1, fh=1)
hp(T1 - 1, (84, 30, 0), (10, 60, 0), 0, 6, eyes=1, brows=1, mouth=1)
hp(T1 + 1, (60, 50, 0), (-30, 40, 0), -22, 20, BACK, eyes=2, brows=2, mouth=2)                          # hit
hp(T1 + 6, (50, 60, 0), (90, 120, 0), -14, 10, BACK, eyes=2, brows=2, mouth=3)                          # hand to it
hp(T2 - 2, (50, 60, 0), (90, 120, 0), -10, 8, BACK, eyes=2, brows=2, mouth=3)
hp(T2 + 2, (50, 60, 0), (90, 120, 0), -6, -12, BACK, eyes=3, brows=0, mouth=4)                         # the second goes by
hp(T2 + 14, (70, 40, 0), (80, 110, 0), -4, 10, W14, eyes=4, brows=4, mouth=5)                          # looks off at them
hp(END_T, (76, 36, 0), (80, 110, 0), -6, 12, W14, eyes=4, brows=4, mouth=5)
hdone(0, END_T)
place(hil, lambda t: (H0.x - 0.25 * smooth((t - T1) / 5) * (t > T1), H0.y, H0.z))
hold_pan(hil, lambda t: lerp1([(0, 70), (T1, 70), (T1 + 2, 110), (T1 + 10, 40), (END_T, 30)], t))
hilda_wound(hil, 0, drip=False, size=lambda t: 0.3)
HY = min(o.matrix_world.translation.y for o in hil.children_recursive if o.type == "MESH") - 0.04
scene.frame_set(F0 + T1)
SH = bone_at(hil, "spine", 0.72) + Vector((0.10, 0, -0.05))
flying("fx.a1", T1, SH, 200, HY, fly=9)
stuck_arrow("h.arrow", hil, "spine", 0.72, (0.10, -0.05), 200, HY, T1, length=1.3)
flash("fx.hit", "fx-burst", 0.8, SH, 0, T1, (0.7, 1.1, 0.9, 0.5), HY - 0.02)
flash("fx.sp", "blood-spray1", 0.9, SH, 160, T1 + 1, (0.5, 0.8, 1.0, 0.9, 0.6, 0.3), HY - 0.01)
drops("fx.bl", ["blood-drop1", "blood-drop2"], 6, 3, T1, 0, SH, (-0.05, 0.02), (0.02, 0.09), y=HY - 0.02, size=(0.06, 0.11), life=16)
MISS = Vector((H0.x - 1.6, 0, H0.z - 0.1))
flying("fx.a2", T2, MISS, 212, HY + 1.2, fly=10, after="stuck")
drops("fx.peb", ["fx-pebble1", "fx-pebble2"], 8, 5, T2, 0, MISS, (-0.07, 0.07), (0.04, 0.11), g=0.012, size=(0.06, 0.12), life=12, y=HY + 1.1, spin=24)


def cam_at(t):
    x, z, o = lerp_keys([(0, H0.x + 0.6, 1.4, 5.6), (T1 + 4, H0.x + 0.3, 1.35, 4.8), (T2 + 4, H0.x - 0.3, 1.3, 5.6), (END_T, H0.x + 0.2, 1.4, 4.6)], t)
    k = t - T1
    return x + (0.07 * (1 - k / 8) * (-1) ** t if 0 <= k < 8 else 0), z, o


shoot(cam_at)
save()
