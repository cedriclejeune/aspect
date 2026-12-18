"""Shot 01, sound: lays Foley/ sounds under render/shot-01-test.mp4 -> render/shot-01-test-sound.mp4.

    flatpak run org.blender.Blender --gpu-backend opengl -b --factory-startup --python ABS/sound_01.py

Shot 01's parts (shot_01_test.py): 1-60 collage, 61-144 cutaway (the slinger), 145-264 the run.
Sounds: CUES (one-shots) and RUNNERS (looped footsteps). Tune the numbers by ear and run again.
"""
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
FOLEY = HERE.parents[4] / "Foley"
VIDEO = HERE / "render/shot-01-test.mp4"
OUT = HERE / "render/shot-01-test-sound.mp4"
FPS = 24

# one-shot sounds: (Foley file, first frame in the shot, frame into the sound to start from, frames to play, volume,
# fade in frames, fade out frames)
CUES = [
    # the last squat held: the fart (t_fart = 107, the cloud swells from there)
    ("body/fart.mp3", 107, 0, 45, 1.0, 0, 6),
]
# runners: the gravel walk sped up into a run and looped, one layer per runner, each its own speed, start point in
# the recording, volume and pan (-1 left, 1 right): (first frame, last frame + 1, speed, skip (frames into the
# sound), volume, pan, fade in, fade out)
# arrows: the goblin archers (to the right) shooting at the charge; each swoosh flies past right to left (the pan
# swept over its 6 loud frames): (first frame, volume, pan at the start, pan at the end)
ARROW = "weapons/arrow-swish.mp3"
ARROWS = [
    (158, 1.0, 0.8, -0.6),
    (176, 0.9, 0.6, -0.8),
    (183, 1.0, 0.9, -0.4),
    (205, 1.0, 0.7, -0.7),
    (228, 0.9, 0.8, -0.5),
    (236, 1.0, 0.5, -0.9),
]
GRAVEL = "footsteps/footsteps-crunching.mp3"
RUNNERS = [
    # the cutaway: goblins running past and round the boy
    (61, 145, 2.0, 40, 0.25, -0.3, 4, 4),
    (61, 145, 2.2, 250, 0.2, 0.3, 4, 4),
    # the run: Far Reacher, Hilda (short quick steps), Zug, Kramus (heavy, falling behind: fainter at the end)
    (145, 265, 1.9, 100, 0.45, 0.0, 2, 18),
    (145, 265, 2.3, 300, 0.35, -0.25, 2, 18),
    (145, 265, 2.0, 200, 0.35, 0.35, 2, 18),
    (145, 265, 1.7, 30, 0.3, -0.5, 2, 30),
]

bpy.ops.wm.read_factory_settings(use_empty=True)
s = bpy.context.scene
ed = s.sequence_editor_create()
s.render.fps = FPS
video = ed.strips.new_movie("video", str(VIDEO), channel=1, frame_start=1)
s.frame_start, s.frame_end = 1, video.frame_final_end - 1


def fade(st, start, end, vol, fade_in, fade_out):
    keys = [(start, 0.0 if fade_in else vol), (start + fade_in, vol), (end - fade_out, vol),
            (end, 0.0 if fade_out else vol)]
    for f, v in keys:
        st.volume = v
        st.keyframe_insert("volume", frame=f)


channel = 2
for name, start, skip, frames, vol, fade_in, fade_out in CUES:
    st = ed.strips.new_sound(f"{channel:02d} {name}", str(FOLEY / name), channel=channel, frame_start=start - skip)
    st.frame_offset_start = skip
    st.frame_final_end = min(st.frame_final_end, start + frames)
    fade(st, start, st.frame_final_end, vol, fade_in, fade_out)
    channel += 1

for start, vol, pan0, pan1 in ARROWS:
    st = ed.strips.new_sound(f"{channel:02d} arrow {start}", str(FOLEY / ARROW), channel=channel, frame_start=start)
    fade(st, start, st.frame_final_end, vol, 0, 4)
    for f, pan in ((start + 3, pan0), (start + 9, pan1)):  # the file is loudest on its frames 4-6
        st.pan = pan
        st.keyframe_insert("pan", frame=f)
    channel += 1

for start, end, speed, skip, vol, pan, fade_in, fade_out in RUNNERS:
    f, first = start, True
    while f < end:  # the sped-up recording laid end to end until the layer's last frame
        st = ed.strips.new_sound(f"{channel:02d} run {start}", str(FOLEY / GRAVEL), channel=channel, frame_start=f)
        keys = st.retiming_keys
        keys.add(timeline_frame=f + 1)
        keys[1].remove()  # one segment, start to end: a uniform speed
        keys[-1].timeline_frame = f + round(st.frame_final_duration / speed)
        cut = round(skip / speed) if first else 0
        st.frame_start = f - cut
        st.frame_offset_start = cut
        st.frame_final_end = min(st.frame_final_end, end)
        st.pan = pan
        a, b = st.frame_final_start, st.frame_final_end
        fade(st, a, b, vol, fade_in if a == start else 0, fade_out if b == end else 0)
        f, first = b, False
    channel += 1

r = s.render
r.resolution_x, r.resolution_y = 1920, 1080
r.image_settings.media_type = "VIDEO"
r.image_settings.file_format = "FFMPEG"
r.ffmpeg.format, r.ffmpeg.codec, r.ffmpeg.constant_rate_factor = "MPEG4", "H264", "HIGH"
r.ffmpeg.audio_codec, r.ffmpeg.audio_channels, r.ffmpeg.audio_bitrate = "AAC", "STEREO", 192
r.filepath = str(OUT)
r.use_file_extension = False
bpy.ops.render.render(animation=True)
print("WROTE", OUT)
