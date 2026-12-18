"""Shot 16a, insert: the archers on their rock. Kramus has gone to ground; they draw again, on Far Reacher this time, and loose one after
the other straight at us. Shot 05's archers' set and animation, without Kramus' back, its own camera (a slow push in, no shake).

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/shot_16a.py   -> shot-16a.blend
    ./render_r2.sh 16a                                                                  -> render/shot-16a.mp4
"""
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
F5, T_A1, T_A2, FLY = 894, 104, 128, 7
A, B = F5 + T_A1 - 30, F5 + T_A2 + FLY + 3          # from the draw to the second arrow's arrival
bpy.ops.wm.open_mainfile(filepath=str(HERE / "shot-05.blend"))
scene = bpy.context.scene
scene.name = "Shot 16a"
OB = bpy.data.objects
for o in OB["front"].children_recursive:
    o.hide_render = True
for o in OB:
    if o.name.startswith(("k.", "kramus")):
        o.hide_render = True
cam = scene.camera
scene.frame_set(F5 + T_A1)
X0, Z0, W0 = cam.location.x, cam.location.z, cam.data.ortho_scale
cam.animation_data_clear()
cam.data.animation_data_clear()
for f in range(A, B + 1):
    u = (f - A) / (B - A)
    s = u * u * (3 - 2 * u)
    cam.location = (X0 - 1.7 - 0.3 * s, -20, Z0 + 0.35 + 0.2 * s)
    cam.keyframe_insert("location", frame=f)
    cam.data.ortho_scale = W0 * (1 - 0.18 * s)
    cam.data.keyframe_insert("ortho_scale", frame=f)
scene.frame_start, scene.frame_end = A, B
scene.eevee.taa_render_samples = 48
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(HERE / "shot-16a.blend"), compress=True)
print(f"Shot 16a: frames {A}-{B}")
