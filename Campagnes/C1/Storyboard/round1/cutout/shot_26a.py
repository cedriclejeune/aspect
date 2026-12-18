"""Shot 26a, side view: Far Reacher over B's body, getting his breath. An arrow hisses in from the right; he throws up his fist: the
ring on it flares gold, a ring of light, and the arrow glances off and spins away. He looks at the ring, then grins.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/shot_26a.py   -> shot-26a.blend
    ./render_r2.sh 26a                                                                  -> render/shot-26a.mp4
"""
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
NAME, SRC, AT, F0, END_T = "Shot 26a", "shot-24.blend", 4134, 4210, 64
exec(compile((HERE / "r2.py").read_text(), "r2.py", "exec"))
drop("fx.")
T_UP, T_HIT = 10, 16
far = OB["FarReacher_side.rig"]
FY = min(o.matrix_world.translation.y for o in far.children_recursive if o.type == "MESH") - 0.05
N = {"upper_arm.L": None, "forearm.L": None, "hand.L": None, "head": None}
layer(far, "far-reacher", "far_26a", [
    (1, N, {"eyes": 4, "brows": 4, "mouth": 5}),
    (T_UP - 3, N, {"eyes": 3, "brows": 2, "mouth": 3}),
    (T_UP, {"upper_arm.L": 96, "forearm.L": 16, "hand.L": 0, "head": 10}, {"eyes": 2, "brows": 2, "mouth": 3, "fh": 1}),      # fist up
    (T_HIT + 3, {"upper_arm.L": 104, "forearm.L": 10, "hand.L": 0, "head": 16}, {}),
    (T_HIT + 16, {"upper_arm.L": 80, "forearm.L": 50, "hand.L": 0, "head": -4}, {"eyes": 4, "brows": 0, "mouth": 3}),         # looks at the ring
    (T_HIT + 30, {"upper_arm.L": 70, "forearm.L": 60, "hand.L": 0, "head": 0}, {"eyes": 1, "brows": 1, "mouth": 1}),          # grins
    (END_T, {"upper_arm.L": 68, "forearm.L": 60, "hand.L": 0, "head": 2}, {"eyes": 1, "brows": 1, "mouth": 1})])
FIST = track(far, "hand.L", 0.7)
HIT = FIST[T_HIT].copy()
HIT.x += 0.15
flying("fx.arrow", T_HIT, HIT, 202, FY - 0.1, fly=9, after="bounce")
r = soft("fx.ring", "ring", 1.6)
anim_soft(r, lambda t: (FIST[t].x + 0.1, FY - 0.15, FIST[t].z, 0, 0.6 + 0.08 * max(0, t - T_HIT + 1), lerp1([(0, 0), (T_HIT - 1, 0), (T_HIT, 1), (T_HIT + 8, 0)], t)))
flash("fx.flare", "rays", 1.8, HIT, 0, T_HIT, (0.6, 1.0, 1.1, 0.9, 0.6, 0.3), FY - 0.16, "BLENDED")
gl = soft("fx.glint", "glow-smooth", 0.5)
anim_soft(gl, lambda t: (FIST[t].x, FY - 0.17, FIST[t].z, 0, 1, lerp1([(0, 0), (T_HIT - 1, 0), (T_HIT, 1), (T_HIT + 16, 0.6), (T_HIT + 26, 0)], t)))
sp = spr("fx.sp", "spark", 0.3)
anim(sp, lambda t: (FIST[t].x, FY - 0.18, FIST[t].z + 0.05, 20 * t, 1 if T_HIT + 14 <= t < T_HIT + 24 else 0))


def cam_at(t):
    x, z, o = lerp_keys([(0, FIST[0].x + 0.4, 2.3, 5.6), (T_HIT - 2, FIST[0].x + 0.6, 2.4, 5.4), (T_HIT + 12, FIST[T_HIT].x - 0.1, FIST[T_HIT].z + 0.1, 4.2), (END_T, FIST[T_HIT].x - 0.2, FIST[T_HIT].z + 0.1, 4.4)], t)
    k = t - T_HIT
    return x + (0.06 * (1 - k / 6) * (-1) ** t if 0 <= k < 6 else 0), z, o


shoot(cam_at)
save()
