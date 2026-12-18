"""Eyes, brows and mouth of the side puppets were coplanar: black where they overlap. Sets the brows and the mouth a hair behind the eyes,
in a shot's .blend, in place (safe to run twice).
    flatpak run org.blender.Blender --gpu-backend opengl -b SHOT.blend --python ABS/fix_face_depth.py"""
import re

import bpy

GAP = {"brows": 0.0005, "mouth": 0.0010}
n = 0
for ob in bpy.data.objects:
    m = re.match(r".*side\.(brows|mouth)\.", ob.name)
    if ob.type != "MESH" or not m or "border" in ob.name or ob.data.get("face_gap"):
        continue
    ys = {round(v.co.y, 6) for v in ob.data.vertices}
    assert len(ys) == 1, (ob.name, ys)
    for v in ob.data.vertices:
        v.co.y += GAP[m[1]]
    ob.data["face_gap"] = GAP[m[1]]
    n += 1
print("FACE", bpy.data.filepath.split("/")[-1], n, [a.name for a in bpy.data.armatures])
bpy.ops.wm.save_mainfile(compress=True)
