"""Shot 31: W3 still grinning down at Hilda, blood dripping from his side. His ear twitches; he turns: the grey W2 is right behind him.
The grey arms come down once, on his head. W3 drops at the feet of his dead friend W6. Hilda, on her knee, looks up at the thing; it
looks back at her, eyes burning.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/shot_31.py   -> shot-31.blend
    ./render_r2.sh 31                                                                  -> render/shot-31.mp4
"""
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
NAME, SRC, AT, F0, END_T = "Shot 31", "shot-29.blend", 4650, 4650, 96
exec(compile((HERE / "r2.py").read_text(), "r2.py", "exec"))
drop("fx.")
T_TURN, T_UP, T_HIT, T_LOOK = 8, 20, 28, 56
w3, w2, hil = OB["W3"], OB["W2"], OB["Hilda_side.rig"]
X2, X3 = w2.location.copy(), w3.location.copy()
place(w2, lambda t: (X2.x - 0.5 * smooth((t - T_UP + 6) / 6) * (t > T_UP - 6), 0.95 - 0.75 * smooth((t - T_UP + 6) / 6) * (t > T_UP - 6), X2.z))
layer(w2, "goblin", "W2_31", [(1, {"head": 4, "upper_arm.R": None, "upper_arm.L": None, "forearm.R": None}, {"mouth": 2}),
                              (T_UP, {"head": 0, "upper_arm.R": 170, "upper_arm.L": 160, "forearm.R": 10}, {"mouth": 2}),            # both arms up
                              (T_HIT, {"head": -20, "upper_arm.R": 60, "upper_arm.L": 56, "forearm.R": 0}, {"mouth": 3}),            # down
                              (T_LOOK, {"head": -14, "upper_arm.R": 80, "upper_arm.L": 76, "forearm.R": 0}, {"mouth": 3}),
                              (T_LOOK + 8, {"head": -30, "upper_arm.R": 84, "upper_arm.L": 80, "forearm.R": 0}, {"mouth": 2}),      # down at Hilda
                              (END_T, {"head": -32, "upper_arm.R": 86, "upper_arm.L": 82, "forearm.R": 0}, {"mouth": 2})])
zombie_eyes(w2, lambda t: lerp1([(0, 1.2), (T_HIT, 1.6), (T_HIT + 6, 1.0), (T_LOOK + 8, 1.5), (END_T, 1.3)], t))
gk, gdone = poser(w3, "goblin", "W3_31")
GST = ((16, -18, 0), (-16, -14, 14))


def gp(t, near, far_, spine=0, head=0, legs=GST, ear=0, **f):
    gk(max(1, t), (*near, *legs[0]), (*far_, *legs[1]), spine=spine, neck=0, head=head, **{"ear.R": ear, "ear.L": ear}, props=face(f))


gp(1, (120, 30, 0), (50, 60, 0), 8, 14, ear=30, eyes=3, brows=0, mouth=4, nh=4, fh=1)
gp(T_TURN, (110, 30, 0), (50, 60, 0), 10, -30, ear=40, eyes=3, brows=0, mouth=4)                       # turns: what?
gp(T_UP + 4, (100, 40, 0), (60, 80, 0), 14, -40, ear=-30, eyes=3, brows=0, mouth=2)                     # !
gp(T_HIT + 1, (40, 10, 0), (30, 10, 0), -20, 40, ((60, -40, 10), (40, -50, 10)), ear=40, eyes=2, brows=2, mouth=2)
gp(T_HIT + 10, (100, 10, 0), (110, 10, 0), 4, 10, ((70, -30, 10), (50, -60, 10)), ear=-30, eyes=2, mouth=4)
gp(END_T, (96, 4, 0), (100, 4, 0), 2, 4, ((74, -14, 0), (60, -30, 0)), ear=-34, eyes=2, mouth=4)
gdone(0, END_T)
scene.frame_set(F0)
L3, R3 = w3.location.copy(), -math.degrees(w3.rotation_euler.y)
fall_dead(w3, T_HIT, back=0.5)
SD = track(w3, "spine", 0.4)
for n, t0 in enumerate(range(2, T_HIT, 7)):
    d = spr(f"fx.drip{n}", "blood-drop1", 0.08)
    anim(d, lambda t, t0=t0: (SD[min(t, END_T)].x + 0.1, X3.y - 0.6, SD[t0].z - 0.03 * max(t - t0, 0) ** 1.6, 0, 1 if 0 <= t - t0 < 10 else 0))
scene.frame_set(F0 + T_HIT)
HD = bone_at(w3, "head", 0.6)
flash("fx.hit", "fx-burst", 1.2, HD, 0, T_HIT, (0.7, 1.1, 1.0, 0.6, 0.3), -0.2)
flash("fx.vr", "rays-violet", 2.6, HD, 0, T_HIT, (0.5, 0.9, 1.1, 0.9, 0.6, 0.3), -0.15, "BLENDED")
drops("fx.peb", ["fx-pebble1", "fx-pebble2"], 14, 5, T_HIT + 8, 0.2, Vector((L3.x - 0.6, 0, L3.z)), (-0.08, 0.08), (0.04, 0.11), g=0.011, size=(0.07, 0.14), life=12, y=-0.8, spin=24)
layer(hil, "hilda", "hilda_31", [(1, {"head": None, "spine": None}, {}), (T_HIT + 2, {"head": None, "spine": None}, {"eyes": 3, "brows": 0, "mouth": 4}),
                                 (T_LOOK, {"head": 20, "spine": 24}, {"eyes": 3, "brows": 0, "mouth": 2}), (END_T, {"head": 24, "spine": 26}, {"eyes": 4, "brows": 2, "mouth": 4})])


def cam_at(t):
    x, z, o = lerp_keys([(0, (X2.x + X3.x) / 2, 2.4, 3.6), (T_UP, (X2.x + X3.x) / 2 - 0.2, 2.2, 4.6), (T_HIT + 12, X3.x - 0.4, 1.7, 6.4), (T_LOOK, X3.x - 0.8, 1.6, 7.0), (END_T, X3.x - 0.8, 1.6, 6.6)], t)
    k = t - T_HIT
    return x + (0.1 * (1 - k / 8) * (-1) ** t if 0 <= k < 8 else 0), z, o


shoot(cam_at)
save()
