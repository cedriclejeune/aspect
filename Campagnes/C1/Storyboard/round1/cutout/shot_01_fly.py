"""Shot 01's run: the goblins' arrows and sling stones come at the four from the right (archers A1, A2; slinger W1). Adds to
shot-01-test.blend, over what a former run added; run after shot_01_test.py, before shot_02.py (which inherits what is
stuck in the shingle).    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/shot_01_fly.py"""
import ast
import math
import random
from pathlib import Path

import bpy
from bpy_extras import anim_utils

HERE = Path(__file__).resolve().parent
ASSETS = HERE / "assets"
for node in ast.parse((HERE / "shot_01_test.py").read_text()).body:
    if isinstance(node, ast.FunctionDef) and node.name in ("image_mat", "plane", "hold_keys"):
        exec(compile(ast.Module([node], []), "shot_01", "exec"))
bpy.ops.wm.open_mainfile(filepath=str(HERE / "shot-01-test.blend"))
scene = bpy.context.scene
for ob in [o for o in bpy.data.objects if o.name.startswith("fly.")]:
    bpy.data.objects.remove(ob, do_unlink=True)
T0, END = 145, 264
CAM0, V = 2.0, 4.6 / 24                  # the frame's middle at T0, its speed; the frame is 15 wide, z -1.2 to 7.2
# arrows: frame it enters the picture, height there, where it ends in the frame (x from the frame's middle, z) and how:
#   "stick" in the shingle, "by" past them and out on the left; depth y (- = in front of the runners)
ARROWS = [(4, 4.6, -8.5, 2.6, "by", 0.6), (13, 5.6, 1.2, -0.35, "stick", -0.45), (22, 4.2, -8.5, 1.9, "by", -0.5),
          (27, 6.3, 4.3, 0.75, "stick", 0.6), (39, 5.0, -8.5, 3.0, "by", 0.2), (45, 6.0, -1.6, -0.6, "stick", -0.6),
          (52, 4.0, -8.5, 2.3, "by", 0.6), (61, 6.2, 5.6, -0.2, "stick", -0.2), (68, 5.2, -8.5, 2.9, "by", -0.5),
          (75, 5.6, -3.4, 0.9, "stick", 0.7), (84, 4.4, -8.5, 1.7, "by", 0.5), (92, 6.0, 2.6, -0.5, "stick", -0.5),
          (98, 4.8, -8.5, 3.1, "by", -0.5), (103, 5.8, -0.4, 1.0, "stick", 0.7)]
# sling stones: frame, height in, first bounce (x from the middle, z of the ground), depth
STONES = [(9, 3.4, 3.0, 0.4, 0.3), (33, 4.0, 0.2, -0.7, -0.6), (57, 3.2, 4.6, 0.9, 0.7), (80, 3.8, -1.0, -0.5, -0.5), (100, 3.6, 3.8, 0.2, 0.3)]
AL = 1.6                                 # an arrow's length
R = random.Random(4)


def sprite(name, img, w, px, y):
    im = bpy.data.images.load(str(ASSETS / img), check_existing=True)
    h = w * im.size[1] / im.size[0]
    ob = plane("fly." + name, ASSETS / img, 0, 0, w, h, y)  # noqa: F821
    for v in ob.data.vertices:
        v.co.x -= w * px
        v.co.z = (v.co.z - h / 2) * (2.0 if img == "zug-arrow.png" else 1)   # drawn thick: they are tiny and fast
    return ob


def put(ob, t, x, z, deg=0.0, s=1.0):
    ob.location.x, ob.location.z = x, z
    ob.rotation_euler = (0, -math.radians(deg), 0)
    ob.scale = (s, 1, s) if not isinstance(s, tuple) else (s[0], 1, s[1])
    for p in ("location", "rotation_euler", "scale"):
        ob.keyframe_insert(p, frame=T0 + t)


def mid(t):
    return CAM0 + V * t


def puff(n, t0, x, z, y):
    ob = sprite(f"puff{n}", f"fx-dust{1 + n % 3}.png", 0.75, 0.5, y - 0.05)
    put(ob, -1, 0, -90, 0, 0)
    for k in range(6):
        put(ob, t0 + 2 * k, x, z + 0.1 + 0.06 * k, 0, 0.45 + 0.13 * k)
    put(ob, t0 + 12, 0, -90, 0, 0)
    hold_keys(ob)  # noqa: F821


np_ = 0
for n, (t0, z0, x1, z1, how, y) in enumerate(ARROWS):
    ob = sprite(f"arrow{n}", "zug-arrow.png", AL, 0.97, y)     # its point is the pivot
    xa, xb = mid(t0) + 8.2, None
    fly = 14 if how == "by" else 11
    xb = mid(t0 + fly) + x1
    put(ob, -1, 0, -90)
    rise = 0.5 if how == "by" else 1.0
    for t in range(t0, t0 + fly + 1):
        u = (t - t0) / fly
        x, z = xa + (xb - xa) * u, z0 + (z1 - z0) * u + rise * 4 * u * (1 - u) * 0.5
        dx, dz = xb - xa, (z1 - z0) + rise * 2 * (1 - 2 * u)
        put(ob, t, x, z, math.degrees(math.atan2(dz, dx)))
    if how == "by":
        put(ob, t0 + fly + 1, 0, -90)
    else:                                                        # stuck, humming; a third of it in the stones
        a = math.degrees(math.atan2(dz, dx))
        a = -180 + max(28, min(58, abs(a + 180) if a < 0 else 180 - a) + 8)
        for lp, uv in zip(ob.data.loops, ob.data.uv_layers[0].data):  # the point is in the ground (cut off once stuck: a twin)
            pass
        tw = sprite(f"arrow{n}.stuck", "zug-arrow.png", AL, 0.97, y)
        w_in = AL * 0.17
        for lp, uv in zip(tw.data.loops, tw.data.uv_layers[0].data):
            if tw.data.vertices[lp.vertex_index].co.x > 0:
                uv.uv.x = 0.97 - 0.17
        for v in tw.data.vertices:
            v.co.x = min(v.co.x, -w_in) + w_in
        put(tw, -1, 0, -90)
        put(ob, t0 + fly + 1, 0, -90)
        for k in range(0, 12):
            put(tw, t0 + fly + 1 + k, xb, z1, a + 7 * math.exp(-k / 3) * math.cos(k * 2.4))
        hold_keys(tw)  # noqa: F821
        puff(np_, t0 + fly, xb, z1, y)
        np_ += 1
    hold_keys(ob)  # noqa: F821
for n, (t0, z0, x1, zg, y) in enumerate(STONES):
    ob = sprite(f"stone{n}", "fx-stone.png", 0.50, 0.5, y)
    put(ob, -1, 0, -90)
    xa, xb = mid(t0) + 8.0, mid(t0 + 9) + x1
    vx = (xb - xa) / 9
    for t in range(t0, t0 + 10):
        u = (t - t0) / 9
        put(ob, t, xa + (xb - xa) * u, z0 + (zg + 0.1 - z0) * u + 1.2 * u * (1 - u), 37 * (t - t0))
    tr = sprite(f"trail{n}", "fx-trail.png", 1.5, 0.95, y + 0.02)
    put(tr, -1, 0, -90)
    for t in range(t0, t0 + 10):
        u = (t - t0) / 9
        dx, dz = xb - xa, zg + 0.1 - z0 + 1.2 * (1 - 2 * u)
        put(tr, t, xa + (xb - xa) * u, z0 + (zg + 0.1 - z0) * u + 1.2 * u * (1 - u), math.degrees(math.atan2(dz, dx)), (1, 0.6))
    put(tr, t0 + 10, 0, -90)
    hold_keys(tr)  # noqa: F821
    puff(np_, t0 + 9, xb, zg, y)
    np_ += 1
    x, t = xb, t0 + 9
    for h, d, sl in ((1.1, 12, 0.5), (0.5, 8, 0.36), (0.15, 5, 0.25)):   # bounces on, lower and slower
        for k in range(1, d + 1):
            t += 1
            x += vx * sl
            put(ob, t, x, zg + 0.1 + h * 4 * (k / d) * (1 - k / d), 30 * t)
    hold_keys(ob)  # noqa: F821
for ob in bpy.data.objects:
    if ob.name.startswith("fly.") and "puff" not in ob.name:
        ob.data.materials[0].surface_render_method = "DITHERED"
bpy.ops.wm.save_as_mainfile(filepath=str(HERE / "shot-01-test.blend"), compress=True)
print("flying", len(ARROWS), len(STONES))
