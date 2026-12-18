"""Build the empty cutout project: CHAR/CHAR-cutout.blend (CHAR: chadbjorn, goblin).

    flatpak run org.blender.Blender -b --python rules/art/characters/cutout/setup_project.py -- CHAR   (absolute path)

1920x1080, 24 fps, 3 s idle loop (frames 1-72), orthographic camera, unlit (emission) materials so the drawings keep
their colours, Standard view transform. The three proposals sit in a "Reference" collection, hidden from render.
The rig and parts collections wait for the parts sheet.
"""
import sys
from pathlib import Path

import bpy

CHAR = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "chadbjorn"
HERE = Path(__file__).resolve().parent / CHAR
BLEND = HERE / f"{CHAR}-cutout.blend"

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.name = CHAR.capitalize()
r = scene.render
r.resolution_x, r.resolution_y, r.resolution_percentage = 1920, 1080, 100
r.fps, scene.frame_start, scene.frame_end = 24, 1, 72
r.engine = "BLENDER_EEVEE"
r.film_transparent = False  # tick for a transparent background
scene.view_settings.view_transform = "Standard"
r.image_settings.media_type = "VIDEO"  # Blender 5: video is a media type
r.image_settings.file_format = "FFMPEG"
r.ffmpeg.format, r.ffmpeg.codec = "MPEG4", "H264"
r.filepath = "//render/idle-"

world = bpy.data.worlds.new("Flat")
world.color = (1, 1, 1)
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1)
scene.world = world


def collection(name, hide_render=False):
    c = bpy.data.collections.new(name)
    scene.collection.children.link(c)
    c.hide_render = hide_render
    return c


rig, parts, ref = collection("Rig"), collection("Parts"), collection("Reference", hide_render=True)

cam_data = bpy.data.cameras.new("Camera")
cam_data.type, cam_data.ortho_scale = "ORTHO", 6.0
cam = bpy.data.objects.new("Camera", cam_data)
cam.location, cam.rotation_euler = (0, -10, 1.55), (1.5707963, 0, 0)  # looks along +Y; the drawings stand in the XZ plane
scene.collection.objects.link(cam)
scene.camera = cam


def image_plane(path, height, coll, x=0.0):
    """A plane HEIGHT tall standing in the XZ plane, feet at z=0, showing PATH unlit."""
    img = bpy.data.images.load(str(path))
    img.pack()
    w = height * img.size[0] / img.size[1]
    me = bpy.data.meshes.new(path.stem)
    me.from_pydata([(-w / 2, 0, 0), (w / 2, 0, 0), (w / 2, 0, height), (-w / 2, 0, height)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new()
    for loop, co in zip(uv.data, [(0, 0), (1, 0), (1, 1), (0, 1)]):
        loop.uv = co
    mat = bpy.data.materials.new(path.stem)
    nt = mat.node_tree
    nt.nodes.clear()
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    em = nt.nodes.new("ShaderNodeEmission")
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    mix = nt.nodes.new("ShaderNodeMixShader")
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(tex.outputs["Color"], em.inputs["Color"])
    nt.links.new(tex.outputs["Alpha"], mix.inputs["Fac"])
    nt.links.new(tr.outputs[0], mix.inputs[1])
    nt.links.new(em.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs["Surface"])
    me.materials.append(mat)
    ob = bpy.data.objects.new(path.stem, me)
    ob.location.x = x
    coll.objects.link(ob)
    return ob


refs = sorted((HERE / "proposals").glob("*border.png")) or sorted((HERE / "proposals").glob("*.png"))
for i, f in enumerate(refs):
    image_plane(f, 3.0, ref, x=(i - (len(refs) - 1) / 2) * 2.4)

bpy.ops.wm.save_as_mainfile(filepath=str(BLEND), compress=True)
print("saved", BLEND)
