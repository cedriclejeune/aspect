"""Shot 25, close on W3: he looks down at W6, flat on the shingle; round at the grey thing that was W2, its eyes burning violet at his
shoulder; he gulps, sweat flies, his ears go down. Then he shakes it off, bares his teeth and gets his axe up: he stays.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/shot_25.py   -> shot-25.blend
    ./render_r2.sh 25                                                                  -> render/shot-25.mp4
"""
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
NAME, SRC, AT, F0, END_T = "Shot 25", "shot-22.blend", 3954, 4134, 76
exec(compile((HERE / "r2.py").read_text(), "r2.py", "exec"))
drop("fx.", "pan")
T_DOWN, T_BACK, T_GULP, T_SHAKE, T_SNARL = 6, 20, 30, 46, 58
w3, w2 = OB["W3"], OB["W2"]
X3 = w3.location.copy()
E = lambda a: {"ear.R": a, "ear.L": a}  # noqa: E731
layer(w3, "goblin", "W3_25", [
    (1, {"head": 14, "spine": 10, "upper_arm.R": None, **E(0)}, {"eyes": 3, "brows": 2, "mouth": 3}),
    (T_DOWN, {"head": 40, "spine": 16, "upper_arm.R": None, **E(-10)}, {"eyes": 3, "brows": 0, "mouth": 4}),        # down at W6
    (T_BACK, {"head": -36, "spine": 4, "upper_arm.R": None, **E(10)}, {"eyes": 3, "brows": 0, "mouth": 4}),          # round at W2
    (T_GULP, {"head": -30, "spine": 2, "upper_arm.R": None, **E(-30)}, {"eyes": 3, "brows": 0, "mouth": 5}),         # gulp
    (T_GULP + 6, {"head": -26, "spine": 2, "upper_arm.R": None, **E(-40)}, {"eyes": 3, "brows": 0, "mouth": 4}),
    *[(T_SHAKE + 2 * k, {"head": (-14, 14)[k % 2], "spine": 4, "upper_arm.R": None, **E((20, -20)[k % 2])}, {"eyes": 2, "brows": 2, "mouth": 3}) for k in range(5)],
    (T_SNARL, {"head": 6, "spine": -6, "upper_arm.R": 150, **E(20)}, {"eyes": 4, "brows": 4, "mouth": 2}),            # snarls, axe up
    (END_T, {"head": 8, "spine": -8, "upper_arm.R": 156, **E(24)}, {"eyes": 4, "brows": 4, "mouth": 2})])
place(w3, lambda t: (X3.x, X3.y, X3.z - 0.05 * smooth((t - T_GULP) / 3) * (t > T_GULP) * (t < T_SHAKE)))
X2 = w2.location.copy()
place(w2, lambda t: (X2.x + 0.15, 0.95, X2.z + 0.05))          # (just behind him, for this close shot)
zombie_eyes(w2)
layer(w2, "goblin", "W2_25", [(1, {"head": None}, {}), (T_BACK, {"head": -14}, {"mouth": 2}), (END_T, {"head": -18}, {"mouth": 3})])
HD = track(w3, "head", 0.6)
drops("fx.sweat", ["fx-sweat1", "fx-sweat2", "fx-sweat3"], 12, 4, T_GULP - 2, 1.2, lambda n, t: HD[min(t, END_T)] + Vector((0.2 * (n % 3 - 1), 0, 0.35)), (-0.07, 0.07), (0.04, 0.10), g=0.008, size=(0.08, 0.15), life=12, y=X3.y - 0.4)


def cam_at(t):
    x, z, o = lerp_keys([(0, X3.x - 0.3, 2.2, 4.0), (T_DOWN, X3.x - 0.5, 1.8, 4.6), (T_BACK, X3.x + 0.1, 2.3, 3.8), (T_GULP + 8, X3.x, 2.35, 3.4), (T_SNARL, X3.x - 0.1, 2.3, 3.8), (END_T, X3.x - 0.1, 2.3, 3.6)], t)
    return x, z, o


shoot(cam_at)
save()
