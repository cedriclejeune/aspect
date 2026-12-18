"""Encode a PNG sequence into an mp4 with Blender's sequencer (no ffmpeg on this machine).

    flatpak run org.blender.Blender -b --python encode.py -- FRAMES_DIR OUT.mp4 [FPS] [LOOPS]
"""
import sys
from pathlib import Path

import bpy

args = sys.argv[sys.argv.index("--") + 1:]
src, out = Path(args[0]), Path(args[1])
fps = int(args[2]) if len(args) > 2 else 24
loops = int(args[3]) if len(args) > 3 else 1
files = sorted(src.glob("*.png"))
bpy.ops.wm.read_factory_settings(use_empty=True)
s = bpy.context.scene
s.sequence_editor_create()
n = len(files)
for k in range(loops):
    strip = s.sequence_editor.strips.new_image(f"seq{k}", str(files[0]), channel=1, frame_start=1 + k * n)
    for f in files[1:]:
        strip.elements.append(f.name)
s.frame_start, s.frame_end = 1, n * loops
s.render.fps = fps
r = s.render
r.resolution_x, r.resolution_y = 1920, 1080
r.image_settings.media_type = "VIDEO"
r.image_settings.file_format = "FFMPEG"
r.ffmpeg.format, r.ffmpeg.codec, r.ffmpeg.constant_rate_factor = "MPEG4", "H264", "HIGH"
r.filepath = str(out)
r.use_file_extension = False
bpy.ops.render.render(animation=True)
