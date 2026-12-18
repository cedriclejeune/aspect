"""Hand adjustments made in the live view (live.py), kept across rebuilds in CHAR-side/adjust.json.

    pieces: {piece object: {"x", "z": offset in Blender units, "y": depth (- = nearer the camera: in front), "rot": degrees (+ = counter-clockwise on screen),
                            "sx", "sz": scale}}
            set as the piece's delta transform: it sits there at rest and follows its bone.
    poses:  {action: {"bone|rotation_euler|i" or "bone|location|i": {frame: change}}}   (rotations in degrees)
            added to whatever the builder's code keys at that frame (a key is made there if the code has none).

A builder calls poses(arm, HERE) in action() right after naming the action, and pieces(bpy.data.objects, HERE)
just before saving. Not in CHAR-side/pieces/: prep_side.py empties that folder.
"""
import json
import math
import re
from pathlib import Path

PATH_RE = re.compile(r'pose\.bones\["(.+)"\]\.(rotation_euler|location)$')


def load(char_dir):
    p = Path(char_dir) / "adjust.json"
    data = json.loads(p.read_text()) if p.exists() else {}
    data.setdefault("pieces", {})
    data.setdefault("poses", {})
    return data


def save(char_dir, data):
    data["poses"] = {a: t for a, t in data["poses"].items() if t}
    (Path(char_dir) / "adjust.json").write_text(json.dumps(data, indent=1, sort_keys=True) + "\n")


def key_value(points, f):
    """What straight lines between keys POINTS [(frame, value)] give at frame F (held past the ends; 0 if none)."""
    pts = sorted(points)
    if not pts:
        return 0.0
    if f <= pts[0][0]:
        return pts[0][1]
    for (f0, v0), (f1, v1) in zip(pts, pts[1:]):
        if f <= f1:
            return v0 + (v1 - v0) * (f - f0) / (f1 - f0)
    return pts[-1][1]


def is_rotation(key):
    return key.split("|")[1].startswith("rotation")


def channelbag(arm):
    from bpy_extras import anim_utils
    ad = arm.animation_data
    return anim_utils.action_get_channelbag_for_slot(ad.action, ad.action_slot)


def poses(arm, char_dir):
    """Add the saved tweaks of the armature's current action to its keys."""
    tweaks = load(char_dir)["poses"].get(arm.animation_data.action.name, {})
    bag = channelbag(arm)
    for key, frames in tweaks.items():
        bone, prop, i = key.split("|")
        path = f'pose.bones["{bone}"].{prop}'
        fc = bag.fcurves.find(path, index=int(i)) or bag.fcurves.new(path, index=int(i), group_name=bone)
        pts = [(k.co.x, k.co.y) for k in fc.keyframe_points]
        conv = math.radians if is_rotation(key) else float
        new = [(int(f), key_value(pts, int(f)) + conv(d)) for f, d in frames.items()]  # read all before writing any
        for f, v in new:
            fc.keyframe_points.insert(f, v, options={"FAST"})
        fc.update()


def pieces(objects, char_dir):
    """Set each adjusted piece's delta transform."""
    for name, a in load(char_dir)["pieces"].items():
        ob = objects.get(name)
        if ob is None:
            print("adjust.json: no piece", name)
            continue
        ob.delta_location = (a.get("x", 0.0), a.get("y", 0.0), a.get("z", 0.0))
        ob.delta_rotation_euler = (0.0, -math.radians(a.get("rot", 0.0)), 0.0)  # +Y turns clockwise seen from the camera
        ob.delta_scale = (a.get("sx", 1.0), 1.0, a.get("sz", 1.0))

