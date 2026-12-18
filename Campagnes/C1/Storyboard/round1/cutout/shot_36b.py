"""Shot 36b: Hilda lets the sling hang; beside her the grey W2 lowers its bow. Both look at the rock.
    flatpak run ... --python ABS/shot_36b.py   -> shot-36b.blend      ./render_r2.sh 36b
"""
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
NAME, SRC, AT, F0, END_T = "Shot 36b", "shot-32.blend", 4846, 4846, 30
exec(compile((HERE / "r2.py").read_text(), "r2.py", "exec"))
drop("fx.zeye", "fx.zeyes", "fx.za", "fx.stone")
hil, w2 = OB["Hilda_side.rig"], OB["W2"]
layer(hil, "hilda", "hilda_36b", [(1, {"head": None, "spine": None, "upper_arm.R": None}, {}), (8, {"head": 12, "spine": -4, "upper_arm.R": 20}, {"eyes": 4, "brows": 2, "mouth": 3}), (END_T, {"head": 14, "spine": -4, "upper_arm.R": 16}, {"eyes": 4, "brows": 2, "mouth": 3})])
layer(w2, "goblin", "W2_36b", [(1, {"head": None, "upper_arm.R": None}, {}), (12, {"head": 14, "upper_arm.R": 30}, {"mouth": 3}), (END_T, {"head": 16, "upper_arm.R": 26}, {"mouth": 3})])
zombie_eyes(w2)
shoot(lambda t: lerp_keys([(0, 49.2, 2.0, 5.6), (END_T, 49.3, 2.1, 5.2)], t))
save()
