"""The cast's heights, in feet, and the scale each puppet needs to stand at its height next to the others.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python <abs>/rules/art/characters/cutout/cast.py
        -> measures every puppet and writes cutout/heights.json (rerun after rebuilding a rig)

In a shot or the lineup: scale = cast.scale("zug") (1.0 for Chadbjorn). Heights are measured at eye level (eyes at
about 93 % of the height), so hats, hoods and hair do not count.
"""
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
HEIGHT_FT = {"zug": 6.5, "far-reacher": 6.0, "chadbjorn": 5.5, "hilda": 5.0, "kramus": 5.0, "goblin": 4.5}
REF = "chadbjorn"


def scale(char):
    eye = json.loads((HERE / "heights.json").read_text())
    return (HEIGHT_FT[char] / HEIGHT_FT[REF]) * (eye[REF] / eye[char])


if __name__ == "__main__":
    import bpy

    eye = {}
    for c in HEIGHT_FT:
        bpy.ops.wm.open_mainfile(filepath=str(HERE / c / f"{c}-cutout.blend"))
        rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
        rig.animation_data.action = None
        for pb in rig.pose.bones:
            pb.rotation_euler = (0, 0, 0)
            pb.scale = (1, 1, 1)
            pb.location = (0, 0, 0)
        bpy.context.view_layer.update()
        zs = [o.matrix_world.translation.z for o in bpy.data.objects if o.name.startswith(("eyes.R.", "eyes.L."))]
        eye[c] = max(zs) / rig.matrix_world.to_scale()[2]
    (HERE / "heights.json").write_text(json.dumps(eye, indent=1))
    for c in HEIGHT_FT:
        print("HEIGHT", c, round(eye[c], 3), "scale", round(scale(c), 3))
