"""Shot 29, close, the hook into round 4: W3 grins down at Hilda on her knee. Behind him the grey thing that was W2 slowly turns its
head toward him; its eyes flare violet. W3's ear twitches. Cut.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/shot_29.py   -> shot-29.blend
    ./render_r2.sh 29                                                                  -> render/shot-29.mp4
"""
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
NAME, SRC, AT, F0, END_T = "Shot 29", "shot-27.blend", 4458, 4590, 60
exec(compile((HERE / "r2.py").read_text(), "r2.py", "exec"))
drop("fx.")
T_TURN, T_FLARE, T_EAR = 10, 34, 44
w3, w2 = OB["W3"], OB["W2"]
X2, X3 = w2.location.copy(), w3.location.copy()
place(w2, lambda t: (X2.x, 0.95, X2.z))                            # (just behind him)
layer(w2, "goblin", "W2_29", [(1, {"head": -34, "spine": None}, {"mouth": 3}), (T_TURN, {"head": -34, "spine": None}, {}),
                              (T_FLARE, {"head": 2, "spine": 4}, {"mouth": 2}), (END_T, {"head": 4, "spine": 4}, {"mouth": 2})])
zombie_eyes(w2, lambda t: lerp1([(0, 0.6), (T_FLARE - 2, 0.7), (T_FLARE, 1.6), (T_FLARE + 6, 1.2), (END_T, 1.2)], t))
WH = track(w2, "head", 0.55)
flash("fx.flare", "rays-violet", 1.6, WH[T_FLARE] + Vector((-0.25, 0, 0)), 0, T_FLARE, (0.5, 0.9, 1.1, 1.0, 0.8, 0.6, 0.4, 0.2), 0.5, "BLENDED")
layer(w3, "goblin", "W3_29", [(1, {"head": None, "ear.R": None, "ear.L": None}, {"eyes": 1, "brows": 1, "mouth": 1}),
                              *[(t, {"head": 10 if k % 2 else 2, "ear.R": 0, "ear.L": 0}, {"mouth": 2 if k % 2 else 1}) for k, t in enumerate(range(4, T_EAR, 6))],
                              (T_EAR, {"head": 4, "ear.R": 40, "ear.L": 0}, {"eyes": 3, "brows": 2, "mouth": 1}),
                              (T_EAR + 3, {"head": 4, "ear.R": -10, "ear.L": 0}, {}), (T_EAR + 6, {"head": 2, "ear.R": 40, "ear.L": 30}, {"eyes": 3, "brows": 0, "mouth": 4}),
                              (END_T, {"head": 0, "ear.R": 36, "ear.L": 30}, {"eyes": 3, "brows": 0, "mouth": 4})])
me = bpy.data.meshes.new("veil")
me.from_pydata([(-40, 0, -14), (40, 0, -14), (40, 0, 14), (-40, 0, 14)], [], [(0, 1, 2, 3)])
take("shot_16.py", ("veil",))
veil("fx.veil", (0.020, 0.006, 0.05), 2.4, lambda t: 0.5 * lerp1([(0, 0), (T_TURN, 0.2), (T_FLARE, 0.8), (END_T, 0.9)], t))


def cam_at(t):
    return lerp_keys([(0, (X2.x + X3.x) / 2, 2.3, 4.4), (T_FLARE, (X2.x + X3.x) / 2 + 0.1, 2.5, 3.4), (END_T, (X2.x + X3.x) / 2 + 0.1, 2.5, 3.2)], t)


shoot(cam_at)
save()
