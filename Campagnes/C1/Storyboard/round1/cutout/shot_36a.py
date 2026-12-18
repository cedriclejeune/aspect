"""Shot 36a, the boat's shore: silence. Kramus straightens over W1; Zug lowers his blade; the boy lets go of the stern. One after the
other they turn to look up the beach, at the archers' rock.

    flatpak run ... --python ABS/shot_36a.py   -> shot-36a.blend      ./render_r2.sh 36a
"""
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
NAME, SRC, AT, F0, END_T = "Shot 36a", "shot-35.blend", 4804, 4804, 40
exec(compile((HERE / "r2.py").read_text(), "r2.py", "exec"))
drop("fx.")
kra, zug, chad = OB["Kramus.shore"], OB["Zug"], OB["Chad"]
for rg, t0 in ((kra, 6), (chad, 14)):
    s0 = abs(rg.scale.z)
    for t in range(0, END_T + 1):
        rg.scale = (s0 * (1 if t >= t0 else -1), s0, s0)
        rg.keyframe_insert("scale", frame=F0 + t)
layer(kra, "kramus", "kramus_36a", [(1, {"head": None, "spine": None}, {}), (6, {"head": 10, "spine": -6}, {"eyes": 4, "brows": 4, "mouth": 3}), (END_T, {"head": 12, "spine": -8}, {"eyes": 4, "brows": 4, "mouth": 3})])
layer(zug, "zug", "zug_36a", [(1, {"head": None, "spine": None}, {}), (10, {"head": 10, "spine": 0}, {"eyes": 4, "brows": 4, "mouth": 3}), (END_T, {"head": 12, "spine": 0}, {"eyes": 4, "brows": 4, "mouth": 3})])
layer(chad, "chadbjorn", "chad_36a", [(1, {"head": None, "spine": None}, {}), (14, {"head": 10, "spine": 6}, {"eyes": 3, "brows": 0, "mouth": 4}), (END_T, {"head": 12, "spine": 6}, {"eyes": 3, "brows": 0, "mouth": 4})])
shoot(lambda t: lerp_keys([(0, 8.4, 1.9, 10.6), (END_T, 8.5, 1.9, 10.2)], t))
save()
