"""Shot 36c: Far Reacher lifts his head and looks off at the rock.
    flatpak run ... --python ABS/shot_36c.py   -> shot-36c.blend      ./render_r2.sh 36c
"""
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
NAME, SRC, AT, F0, END_T = "Shot 36c", "shot-30.blend", 4706, 4706, 26
exec(compile((HERE / "r2.py").read_text(), "r2.py", "exec"))
drop("fx.")
far = OB["FarReacher_side.rig"]
layer(far, "far-reacher", "far_36c", [(1, {"head": None, "spine": None}, {}), (8, {"head": 10, "spine": 0}, {"eyes": 4, "brows": 4, "mouth": 3}), (END_T, {"head": 12, "spine": 0}, {"eyes": 4, "brows": 4, "mouth": 3})])
H = track(far, "head", 0.5)
shoot(lambda t: (H[0].x + 0.3, H[0].z - 0.2, 3.2 - 0.01 * t))
save()
