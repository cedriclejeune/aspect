"""Render frames of one action to PNGs.

    flatpak run org.blender.Blender --gpu-backend opengl -b CHAR/CHAR-cutout.blend --python render_clip.py -- ACTION OUT_DIR F1 [F2 ...]
    (absolute paths; F can be a range like 1-8)
"""
import sys
from pathlib import Path

import bpy

args = sys.argv[sys.argv.index("--") + 1:]
name, out, frames = args[0], Path(args[1]), []
for a in args[2:]:
    lo, _, hi = a.partition("-")
    frames += range(int(lo), int(hi or lo) + 1)
s = bpy.context.scene
next(o for o in bpy.data.objects if o.type == "ARMATURE").animation_data.action = bpy.data.actions[name]
s.render.image_settings.media_type = "IMAGE"
s.render.image_settings.file_format = "PNG"
out.mkdir(parents=True, exist_ok=True)
for f in frames:
    s.frame_set(f)
    s.render.filepath = str(out / f"{name}-{f:04d}.png")
    bpy.ops.render.render(write_still=True)
