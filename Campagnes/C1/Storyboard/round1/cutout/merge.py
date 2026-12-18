"""Join the rendered shots (render/shot-*.mp4), in order, into render/round1-cutout.mp4 (24 fps, straight cuts).
(Their PNG frames are deleted after encoding: the disk is tight.)
    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/merge.py"""
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
SHOTS = ["shot-00-cutout-noborder", "shot-01-test", *(f"shot-{n}" for n in ("02", "03", "04", "05", "06", "07", "08", "09", "10",
                                                                     "11", "12", "13", "14", "14b", "15", "18", "16a", "16b", "16", "17", "19",
                                                                     "20", "21", "22", "23", "24", "25", "26a", "26b", "27", "28", "29",
                                                                     "30", "31", "32", "33", "34", "35", "36a", "36b", "36c", "36d", "37", "38"))]
OUT = HERE / "render/round1-cutout.mp4"
bpy.ops.wm.read_factory_settings(use_empty=True)
s = bpy.context.scene
s.sequence_editor_create()
at = 1
for n in SHOTS:
    st = s.sequence_editor.strips.new_movie(n, str(HERE / "render" / f"{n}.mp4"), channel=1, frame_start=at)
    print("MERGE", n, st.frame_final_duration, "from", at)
    at += st.frame_final_duration
s.frame_start, s.frame_end = 1, at - 1
r = s.render
r.fps, r.resolution_x, r.resolution_y = 24, 1920, 1080
r.image_settings.media_type = "VIDEO"
r.image_settings.file_format = "FFMPEG"
r.ffmpeg.format, r.ffmpeg.codec, r.ffmpeg.constant_rate_factor = "MPEG4", "H264", "HIGH"
r.filepath, r.use_file_extension = str(OUT), False
bpy.ops.render.render(animation=True)
print("MERGE total", at - 1)
