"""Shot 30, side view, close: Far Reacher over B, the ring still warm. He presses his hand flat to his chest; a last violet glow, the
cuts there close; he sags, breathes out. That was his last.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/shot_30.py   -> shot-30.blend
    ./render_r2.sh 30                                                                  -> render/shot-30.mp4
"""
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
NAME, SRC, AT, F0, END_T = "Shot 30", "shot-26a.blend", 4274, 4650, 56
exec(compile((HERE / "r2.py").read_text(), "r2.py", "exec"))
drop("fx.")
T_HAND, T_GLOW, T_SAG = 6, 14, 36
far = OB["FarReacher_side.rig"]
FY = min(o.matrix_world.translation.y for o in far.children_recursive if o.type == "MESH") - 0.05
layer(far, "far-reacher", "far_30", [
    (1, {"upper_arm.L": 68, "forearm.L": 60, "hand.L": 0, "head": 2, "spine": None}, {"eyes": 1, "brows": 1, "mouth": 1, "fh": 1}),
    (T_HAND, {"upper_arm.L": 30, "forearm.L": 110, "hand.L": 0, "head": -6, "spine": None}, {"eyes": 2, "brows": 2, "mouth": 3, "fh": 0}),   # hand flat on his chest
    (T_GLOW + 10, {"upper_arm.L": 30, "forearm.L": 110, "hand.L": 0, "head": -14, "spine": None}, {"eyes": 0, "brows": 2, "mouth": 5}),
    (T_SAG, {"upper_arm.L": 10, "forearm.L": 40, "hand.L": 0, "head": -20, "spine": 10}, {"eyes": 2, "brows": 1, "mouth": 3}),               # sags
    (END_T, {"upper_arm.L": 10, "forearm.L": 40, "hand.L": 0, "head": -14, "spine": 8}, {"eyes": 2, "brows": 1, "mouth": 5})])
CH = track(far, "spine", 0.7)
g = soft("fx.vg", "glow-smooth-violet", 2.0)
anim_soft(g, lambda t: (CH[t].x + 0.2, FY - 0.1, CH[t].z, 0, 1 + 0.08 * math.sin(t * 0.8), lerp1([(0, 0), (T_GLOW - 2, 0), (T_GLOW + 4, 0.9), (T_GLOW + 18, 0.7), (T_SAG, 0)], t)))
R = random.Random(7)
for n in range(8):
    sp = spr(f"fx.vs{n}", "spark-violet", 0.14 + 0.06 * R.random())
    x0, t0 = R.uniform(-0.4, 0.6), T_GLOW + 2 * n
    anim(sp, lambda t, x0=x0, t0=t0: (CH[t].x + x0, FY - 0.12, CH[t].z - 0.4 + 0.06 * (t - t0), 10 * t, 1 if 0 <= t - t0 < 14 else 0))


def cam_at(t):
    return lerp_keys([(0, CH[0].x + 0.4, CH[0].z + 0.6, 4.4), (T_GLOW, CH[0].x + 0.3, CH[0].z + 0.5, 3.6), (END_T, CH[0].x + 0.2, CH[0].z + 0.4, 3.8)], t)


shoot(cam_at)
save()
