"""Render the front Chadbjorn puppet's head, knocked out (eyes closed, mouth slack), to assets/chad-head-front-ko.png.

Shot 01's cutaway lays this head on the side puppet's body, turned toward the camera, cheek on the stones.

    flatpak run org.blender.Blender --gpu-backend opengl -b ABS/chadbjorn/chadbjorn-cutout.blend --python ABS/chad_head_ko.py
    ... -- NAME EYES BROWS MOUTH    the same head with another face -> assets/chad-head-front-NAME.png (shot 09: ko2, half, open, smile)
"""
import math
import sys
from pathlib import Path

import bpy
import numpy as np

HERE = Path(__file__).resolve().parent
ARG = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else ["ko", 2, 0, 4]
OUT = HERE / "assets" / f"chad-head-front-{ARG[0]}.png"
TMP = HERE / "build" / "chad-head-ko-full.png"
PX = 1024

scene = bpy.context.scene
rig = bpy.data.objects["Chadbjorn.rig"]
rig.animation_data.action = bpy.data.actions["idle"]
for prop, v in (("eyes", int(ARG[1])), ("brows", int(ARG[2])), ("mouth", int(ARG[3])), ("view", 0)):
    rig.pose.bones["head"][prop] = v
if rig.animation_data:  # the idle keys the face: mute those channels so the values above stay
    from bpy_extras import anim_utils
    for fc in anim_utils.action_get_channelbag_for_slot(rig.animation_data.action, rig.animation_data.action_slot).fcurves:
        if fc.data_path.startswith('pose.bones["head"]["'):
            fc.mute = True
for ob in bpy.data.objects:
    if ob.type == "MESH" and ob.name.endswith("-border"):
        ob.hide_render = True
    if ob.type == "MESH" and ob.name.startswith(("torso", "arm.", "hand.", "hips", "leg.", "foot.")):  # head and neck only: no sliver of the tunic's collar
        ob.hide_render = True
for c in bpy.data.collections:
    if c.name == "Reference":
        c.hide_render = True
scene.frame_set(1)

hb = rig.pose.bones["head"]
neck_top = rig.matrix_world @ hb.head
top = rig.matrix_world @ hb.tail
ln = (top - neck_top).length
cam_data = bpy.data.cameras.new("HeadCam")
cam_data.type = "ORTHO"
cam_data.ortho_scale = ln * 3.0
cam = bpy.data.objects.new("HeadCam", cam_data)
scene.collection.objects.link(cam)
cam.rotation_euler = (math.pi / 2, 0, 0)
mid = (neck_top + top) / 2
cam.location = (mid.x, mid.y - 20, mid.z)
scene.camera = cam
r = scene.render
r.resolution_x = r.resolution_y = PX
r.resolution_percentage = 100
r.film_transparent = True
if hasattr(r.image_settings, "media_type"):
    r.image_settings.media_type = "IMAGE"
r.image_settings.file_format = "PNG"
r.image_settings.color_mode = "RGBA"
if scene.compositing_node_group:  # no sticker border pass
    scene.render.use_compositing = False
r.filepath = str(TMP)
bpy.ops.render.render(write_still=True)

img = bpy.data.images.load(str(TMP))
a = np.array(img.pixels[:], dtype=np.float32).reshape(PX, PX, 4)[::-1]  # top row first
# cut below the jaw: rows under the head bone's root (the neck), with a little margin for the chin
row_neck = int(PX / 2 + (mid.z - neck_top.z) / cam_data.ortho_scale * PX) + int(0.04 * PX)
a[row_neck:] = 0
ys, xs = np.where(a[..., 3] > 0.02)
a = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
# the neck at its full width down to the cut, behind the chin (the front puppet's narrows under the tunic)
neck = np.zeros_like(a)
x0, x1, y0 = 166, 273, 388             # the picture's own pixels (409 x 422)
neck[y0:, x0:x1] = (0.80, 0.53, 0.31, 1)
neck[y0:, x0:x0 + 4] = neck[y0:, x1 - 4:x1] = (0.06, 0.07, 0.08, 1)
al = a[..., 3:4]
a = np.concatenate([np.where(al + neck[..., 3:4] > 0, (a[..., :3] * al + neck[..., :3] * neck[..., 3:4] * (1 - al)) / np.maximum(al + neck[..., 3:4] * (1 - al), 1e-6), 0),
                    al + neck[..., 3:4] * (1 - al)], axis=2).astype(np.float32)
out = bpy.data.images.new("chad-head-front-ko", a.shape[1], a.shape[0], alpha=True)
out.pixels = a[::-1].ravel()
out.filepath_raw = str(OUT)
out.file_format = "PNG"
out.save()
print("chad head ko:", a.shape[1], "x", a.shape[0], "px, head bone length", round(ln, 3))
