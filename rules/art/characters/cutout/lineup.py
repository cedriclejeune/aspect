"""Every cutout puppet side by side at its height (cast.py), rest pose: cutout/lineup.png.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python <abs>/rules/art/characters/cutout/lineup.py
"""
from pathlib import Path

import sys

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
import cast  # noqa: E402

HERE = Path(__file__).resolve().parent
CAST = ["kramus", "hilda", "chadbjorn", "far-reacher", "zug", "goblin"]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = "BLENDER_EEVEE"
sc.render.resolution_x, sc.render.resolution_y = 2400, 1000
sc.view_settings.view_transform = "Standard"
sc.render.film_transparent = False
w = bpy.data.worlds.new("w")
w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = (0.82, 0.88, 0.94, 1)
sc.world = w
for i, c in enumerate(CAST):
    with bpy.data.libraries.load(str(HERE / c / f"{c}-cutout.blend"), link=False) as (src, dst):
        dst.collections = ["Rig", "Parts"]
    for coll in dst.collections:
        sc.collection.children.link(coll)
    rig = next(o for o in dst.collections[0].objects if o.type == "ARMATURE")
    rig.animation_data_clear()
    rig.location.x = (i - (len(CAST) - 1) / 2) * 2.6
    rig.scale = (cast.scale(c),) * 3  # heights from cast.HEIGHT_FT
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
cam.data.type, cam.data.ortho_scale = "ORTHO", 16.5
cam.location, cam.rotation_euler = (0, -20, 2.7), (1.5708, 0, 0)
sc.collection.objects.link(cam)
sc.camera = cam
sc.render.filepath = str(HERE / "lineup.png")
bpy.ops.render.render(write_still=True)
