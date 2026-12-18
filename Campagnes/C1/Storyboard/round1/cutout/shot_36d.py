"""Shot 36d, the archers' rock: A2, alone now. Long face; ears down. He looks at his bow, and lets it drop.
    flatpak run ... --python ABS/shot_36d.py   -> shot-36d.blend      ./render_r2.sh 36d
"""
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
NAME, SRC, AT, F0, END_T = "Shot 36d", "shot-33.blend", 1178, 1178, 56
exec(compile((HERE / "r2.py").read_text(), "r2.py", "exec"))
drop("fx.")
T_LOOK, T_DROP = 14, 30
a2 = OB["archer.two"]
L = a2.location.copy()
pb = a2.pose.bones
for t, f in ((1, dict(eyes=4, brows=4, mouth=1)), (8, dict(eyes=3, brows=0, mouth=4)), (T_LOOK, dict(eyes=2, brows=0, mouth=4)), (T_DROP + 6, dict(eyes=3, brows=0, mouth=5))):
    for p, v in f.items():
        pb["head"][p] = v
        pb["head"].keyframe_insert(f'["{p}"]', frame=F0 + t)
place(a2, lambda t: (L.x, L.y, L.z - 0.12 * smooth((t - T_LOOK) / 10) * (t > T_LOOK)))
for n in ("archer.two.bow", "archer.two.string0", "archer.two.string1"):
    ob = OB[n]
    scene.frame_set(F0)
    P0, R0, S0 = ob.location.copy(), -math.degrees(ob.rotation_euler.y), ob.scale.copy()
    ob.animation_data_clear()

    def fn(t, P0=P0, R0=R0):
        k = t - T_DROP
        if k < 0:
            return (P0.x, P0.y, P0.z, R0)
        return (P0.x + 0.03 * min(k, 10), P0.y, max(P0.z - 0.03 * k * k, L.z - 0.3), R0 + min(9 * k, 80))
    place(ob, fn)
    ob.scale = S0
shoot(lambda t: lerp_keys([(0, L.x + 0.1, L.z + 1.2, 4.2), (END_T, L.x + 0.1, L.z + 1.1, 3.4)], t))
save()
