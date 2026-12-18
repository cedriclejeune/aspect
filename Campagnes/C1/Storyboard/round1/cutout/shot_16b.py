"""Shot 16b: Far Reacher, on one knee in his blood where B's blow left him. An arrow from the right hisses past and sticks in the shingle
behind him; the next takes him in the shoulder; the third in the thigh. He folds over his sword hilt, head down. (Shot 16, his spell,
starts from here: the two arrows are still in him.)

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/shot_16b.py   -> shot-16b.blend
    ./render_r2.sh 16b                                                                  -> render/shot-16b.mp4
"""
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
NAME, SRC, AT, F0, END_T = "Shot 16b", "shot-08.blend", 1520, 3390, 76
exec(compile((HERE / "r2.py").read_text(), "r2.py", "exec"))
drop("fx.dark", "fx.red", "fx.white", "fx.rays", "fx.burst", "fx.bl", "fx.dr", "fx.glint", "B.front", "fly.")
T1, T2, T3 = 12, 30, 46
far, bg = OB["FarReacher_side.rig"], OB["B"]
FX = far.location.copy()
FY = min(o.matrix_world.translation.y for o in far.children_recursive if o.type == "MESH") - 0.05
print("FAR", FX, FY, CAM0, ORTHO0)

# ------------------------------------------------------------------ him: jolts at each hit, then folds over the hilt
N = {"spine": None, "head": None}
layer(far, "far-reacher", "far_16b", [
    (1, N, {"eyes": 4, "brows": 4, "mouth": 3}),
    (T1, N, {}),
    (T1 + 2, {"spine": None, "head": 12}, {"eyes": 3, "brows": 2, "mouth": 4}),             # it hisses past
    (T2 - 2, {"spine": None, "head": 8}, {"eyes": 4, "brows": 4, "mouth": 3}),
    (T2, {"spine": -12, "head": 22}, {"eyes": 2, "brows": 2, "mouth": 2}),                   # shoulder
    (T2 + 5, {"spine": 4, "head": -4}, {"mouth": 3}),
    (T3, {"spine": -10, "head": 18}, {"eyes": 2, "mouth": 2}),                              # thigh
    (T3 + 6, {"spine": 14, "head": -18}, {"eyes": 2, "brows": 2, "mouth": 3}),
    (T3 + 14, {"spine": 18, "head": -24}, {"eyes": 0, "brows": 2, "mouth": 5}),               # over the hilt
    *[(t, {"spine": 18 - 2 * (k % 2), "head": -24 + 2 * (k % 2)}, {"mouth": (5, 3)[k % 2]}) for k, t in enumerate(range(T3 + 20, END_T, 6))]])
place(far, lambda t: (FX.x + (0.06 if T2 <= t < T2 + 3 or T3 <= t < T3 + 3 else 0) * -1, FX.y, FX.z))

# ------------------------------------------------------------------ B: grins, then steps back out of the line of fire
B0 = bg.location.copy()
layer(bg, "goblin", "B_16b", [(t, {"head": 10 if k % 2 else 0, "spine": 6 if k % 2 else 0}, {"eyes": 1, "brows": 1, "mouth": 1 if k % 2 else 2}) for k, t in enumerate(range(1, END_T, 6))])
place(bg, lambda t: (B0.x + 0.5 * smooth(max(0, t - T1) / 10), B0.y, B0.z + 0.12 * math.sin(min(max((t - T1) / 6, 0), 1) * math.pi)))
OB.remove(OB["B.sword"], do_unlink=True)
sword("B.sword", bg, lambda t: lerp1([(0, 100), (T1, 100), (T1 + 8, 120), (END_T, 115)], t))

# ------------------------------------------------------------------ the arrows, from the archers' rock off to the right
def flying(name, t0, hit, deg, fly=8, miss=False):
    ob = spr(name, "zug-arrow", 1.5, 1.0, 0.5)
    d = Vector((math.cos(math.radians(deg)), 0, math.sin(math.radians(deg))))

    def fn(t):
        k = t - t0
        if -fly <= k < 0:
            p = hit - d * (1.3 * -k)
            return (p.x, FY + (0.6 if miss else -0.02), p.z, deg, (1, -1))
        if miss and k >= 0:
            return (hit.x, FY + 0.6, hit.z, deg + 6 * math.exp(-k / 4) * (-1) ** k, (1, -1))
        return (0, 0, -90, 0, 0)
    anim(ob, fn)


scene.frame_set(F0 + T2)
SH = bone_at(far, "spine", 0.9)
scene.frame_set(F0 + T3)
TH = bone_at(far, "thigh.R", 0.55)
MISS = Vector((FX.x - 1.5, 0, FX.z - 0.3))
flying("fx.a1", T1, MISS, 218, fly=10, miss=True)
flying("fx.a2", T2, SH + Vector((0.25, 0, 0)), 204)
flying("fx.a3", T3, TH + Vector((0.3, 0, 0)), 198)
A2 = stuck_arrow("f.arrow1", far, "spine", 0.9, (0.25, 0), 204, FY - 0.02, T2)
A3 = stuck_arrow("f.arrow2", far, "thigh.R", 0.55, (0.3, 0), 198, FY - 0.02, T3)
drops("fx.peb", ["fx-pebble1", "fx-pebble2"], 10, 5, T1, 0, MISS, (-0.07, 0.07), (0.04, 0.11), g=0.012, size=(0.06, 0.12), life=12, y=FY - 0.1, spin=24)
for n, (t0, p) in enumerate(((T2, SH), (T3, TH))):
    flash(f"fx.hit{n}", "fx-burst", 0.9, p, 0, t0, (0.7, 1.1, 0.9, 0.5), FY - 0.08)
    flash(f"fx.sp{n}", "blood-spray1", 1.1, p, 160, t0 + 1, (0.5, 0.8, 1.0, 0.9, 0.6, 0.3), FY - 0.07)
    drops(f"fx.bl{n}", ["blood-drop1", "blood-drop2"], 8, 3 + n, t0, 0, p, (-0.06, 0.02), (0.02, 0.10), y=FY - 0.09, size=(0.06, 0.12), life=16)


def cam_at(t):
    x, z, o = lerp_keys([(0, CAM0.x + 0.3, CAM0.z + 0.1, ORTHO0 * 0.95), (T2 - 2, CAM0.x + 0.2, CAM0.z, ORTHO0 * 0.9), (T3 + 4, CAM0.x, CAM0.z, ORTHO0 * 0.82), (END_T, CAM0.x - 0.1, CAM0.z - 0.1, ORTHO0 * 0.78)], t)
    for t0 in (T2, T3):
        k = t - t0
        if 0 <= k < 8:
            x += 0.08 * (1 - k / 8) * (-1) ** t
    return x, z, o


shoot(cam_at)
save()
