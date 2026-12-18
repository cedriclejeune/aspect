"""Test scene for gull_flap: three gulls on a pale sky, 48 frames, encoded to gull-flap-test.mp4 (looped 3 times).
Frames go to build/gull/frames/, the scene to build/gull/test-gull.blend.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python <abs>/gull/test_gull.py [-- --frames 1,5,9]

Top: a brisk flap (period 8) going right. Middle: a lazy flap (period 16) going left (mirrored root).
Bottom: flap, glide (frames 13-37), flap again (period 12). Each drifts and bobs a little along its path.
With "-- --frames 1,5,9" only those frames are rendered (for a quick look), no mp4.
"""
import math
import runpy
import sys
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import gull_flap  # noqa: E402

REPO = HERE.parents[5]
FRAMES = REPO / "build" / "gull" / "frames"
END = 48

args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
only = [int(x) for x in args[args.index("--frames") + 1].split(",")] if "--frames" in args else None

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
r = scene.render
r.resolution_x, r.resolution_y, r.fps = 1920, 1080, 24
scene.frame_start, scene.frame_end = 1, END
r.engine = "BLENDER_EEVEE"
scene.eevee.taa_render_samples = 16
scene.view_settings.view_transform = "Standard"
world = bpy.data.worlds.new("sky")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.70, 0.82, 0.92, 1)

cam_data = bpy.data.cameras.new("cam")
cam_data.type = "ORTHO"
cam_data.ortho_scale = 6.4
cam = bpy.data.objects.new("cam", cam_data)
scene.collection.objects.link(cam)
cam.location = (0, -20, 0)
cam.rotation_euler = (math.radians(90), 0, 0)
scene.camera = cam

coll = bpy.data.collections.new("Gulls")
scene.collection.children.link(coll)

# name, size, period, phase, glide, start x, drift per frame, height, facing
GULLS = [("fast", 1.2, 8, 0.0, None, -2.0, 0.02, 0.45, 1),
         ("slow", 1.4, 16, 0.4, None, 1.8, -0.012, 0.25, -1),
         ("glide", 1.3, 12, 0.0, [(13, 37)], -1.0, 0.015, -1.15, 1)]
for name, size, period, phase, glide, x0, vx, z0, way in GULLS:
    g = gull_flap.make_gull(f"gull.{name}", coll, size=size)
    gull_flap.animate_flap(g, 1, END, period=period, phase=phase, glide=glide)
    for f in range(1, END + 1, 2):
        g.location = (x0 + vx * f, 0, z0 + 0.08 * math.sin(2 * math.pi * f / END))
        g.scale = (way, 1, 1)
        g.keyframe_insert("location", frame=f)
        g.keyframe_insert("scale", frame=f)
    gull_flap._constant([g])

FRAMES.mkdir(parents=True, exist_ok=True)
for old in FRAMES.glob("*.png"):
    old.unlink()
r.image_settings.file_format = "PNG"
for f in only or range(1, END + 1):
    scene.frame_set(f)
    r.filepath = str(FRAMES / f"gull-{f:03d}.png")
    bpy.ops.render.render(write_still=True)
bpy.ops.wm.save_as_mainfile(filepath=str(REPO / "build" / "gull" / "test-gull.blend"))
if only is None:  # encode in this same Blender (encode.py resets the file, which is saved above)
    sys.argv = ["blender", "--", str(FRAMES), str(HERE / "gull-flap-test.mp4"), "24", "3"]
    runpy.run_path(str(REPO / "rules/art/characters/cutout/encode.py"))
