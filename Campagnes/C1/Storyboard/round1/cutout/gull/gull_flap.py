"""A drawn seagull flight cycle for Blender: one sprite per drawing, shown one at a time, posed on 2s.

    import sys; sys.path.insert(0, "<repo>/Campagnes/C1/Storyboard/round1/cutout/gull")
    import gull_flap
    g = gull_flap.make_gull("gull.0", coll, size=0.5)       # an Empty; the gull faces +X (right)
    gull_flap.animate_flap(g, 1, 96, period=8, phase=0.3, glide=[(40, 70)])
    # the caller keys g's location / scale / rotation along its path; scale.x < 0 faces it left

The drawings (frames/, made by prep_cycle.py): flap-01 wings up, 02 sweeping down, 03 down, 04 bottom,
05 rising bent at the wrist, 06 half up, 07 nearly up, 08 up opening; glide.png wings held out.
All share one canvas, aligned on the beak, so swapping them never jumps.

Everything lies in the world XZ plane (camera looking along +Y). Hierarchy:

    ROOT  (body centre; the caller's)
    └ <name>.rig            body bob and glide sway, keyed by animate_flap
      ├ <name>.flap-01 .. <name>.flap-08, <name>.glide   sprites, all at the body centre, y = 0;
                             the one showing has scale 1, the others 0
"""
import json
import math
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
FRAMES = HERE / "frames"
DRAWINGS = [f"flap-{n:02d}" for n in range(1, 9)]
# body rise per drawing, in body lengths x BOB: up as the wings beat down, sinking as they recover
RISE = [-0.6, 0.2, 0.9, 1.0, 0.5, -0.1, -0.6, -0.9]
BOB = 0.05
SWAY = 3.0  # degrees, gliding


def _meta():
    return json.loads((FRAMES / "frames.json").read_text())


def _image_mat(name, path, method):
    mname = f"gull-{name}"
    if mname in bpy.data.materials:
        return bpy.data.materials[mname]
    img = bpy.data.images.load(str(path), check_existing=True)
    img.pack()
    mat = bpy.data.materials.new(mname)
    mat.surface_render_method = method
    nt = mat.node_tree
    nt.nodes.clear()
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    tex.extension = "CLIP"
    em, tr = nt.nodes.new("ShaderNodeEmission"), nt.nodes.new("ShaderNodeBsdfTransparent")
    mix, out = nt.nodes.new("ShaderNodeMixShader"), nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(tex.outputs["Color"], em.inputs["Color"])
    nt.links.new(tex.outputs["Alpha"], mix.inputs["Fac"])
    nt.links.new(tr.outputs[0], mix.inputs[1])
    nt.links.new(em.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs["Surface"])
    return mat


def _sprite(name, drawing, s, coll, method):
    """A plane in XZ showing DRAWING at S units per pixel, its origin at the body centre."""
    m = _meta()
    w_px, h_px = m["size"]
    px, py = m["centre"]
    x0, x1 = -px * s, (w_px - px) * s
    z0, z1 = -(h_px - py) * s, py * s
    me = bpy.data.meshes.new(name)
    me.from_pydata([(x0, 0, z0), (x1, 0, z0), (x1, 0, z1), (x0, 0, z1)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new()
    for loop, co in zip(uv.data, [(0, 0), (1, 0), (1, 1), (0, 1)]):
        loop.uv = co
    me.materials.append(_image_mat(drawing, FRAMES / f"{drawing}.png", method))
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    return ob


def _empty(name, coll, parent):
    ob = bpy.data.objects.new(name, None)
    ob.empty_display_size = 0.05
    coll.objects.link(ob)
    ob.parent = parent
    return ob


def make_gull(name, collection, size=0.5, method="BLENDED"):
    """Build a gull SIZE long (beak tip to tail, Blender units), facing +X, and return its root Empty.

    METHOD is the materials' surface_render_method ("BLENDED" for the BG layer, as in shot_00).
    Until animate_flap is called it shows flap-02 (wings level)."""
    s = size / _meta()["body_len"]
    root = _empty(name, collection, None)
    root.empty_display_size = size * 0.3
    rig = _empty(f"{name}.rig", collection, root)
    names = []
    for d in DRAWINGS + ["glide"]:
        ob = _sprite(f"{name}.{d}", d, s, collection, method)
        ob.parent = rig
        ob.scale = (1, 1, 1) if d == "flap-02" else (0, 0, 0)
        names.append(ob.name)
    root["gull"] = json.dumps({"rig": rig.name, "size": size, "sprites": names})
    return root


def drawing_at(f, f_start, period, phase):
    """Index (0-7) of the flap drawing shown at frame F."""
    u = (f - f_start) / period + phase
    return int(math.floor(u * len(DRAWINGS) + 1e-6)) % len(DRAWINGS)


def animate_flap(root, f_start, f_end, period=8, phase=0.0, glide=None, step=2, amp=1.0):
    """Key the flight cycle on ROOT's gull from F_START to F_END, a key every STEP frames, CONSTANT.

    PERIOD: frames per wingbeat. The 8 drawings are spread over it, so on 2s a period of 16 shows all 8,
    8 shows every other one (up, down, rising, half up), 12 shows 6. PHASE: 0-1 offset in the beat (desync a
    flock). GLIDE: list of (f0, f1) frame ranges showing the glide drawing, with a slow sway and float.
    AMP scales the body bob (0 = none)."""
    parts = json.loads(root["gull"])
    obs = bpy.data.objects
    rig = obs[parts["rig"]]
    sprites = [obs[n] for n in parts["sprites"]]
    size = parts["size"]
    t_glide = 0.0
    for f in range(f_start, f_end + 1, step):
        gliding = any(g0 <= f <= g1 for g0, g1 in glide or ())
        if gliding:
            t_glide += step
            show = len(DRAWINGS)
            z = 0.02 * size * math.sin(t_glide / 14.0)
            tilt = SWAY * math.sin(t_glide / 20.0)
        else:
            show = drawing_at(f, f_start, period, phase)
            z = BOB * size * amp * RISE[show]
            tilt = 0.0
        rig.location = (0, 0, z)
        rig.rotation_euler = (0, math.radians(-tilt), 0)
        rig.keyframe_insert("location", frame=f)
        rig.keyframe_insert("rotation_euler", frame=f)
        for i, ob in enumerate(sprites):
            ob.scale = (1, 1, 1) if i == show else (0, 0, 0)
            ob.keyframe_insert("scale", frame=f)
    _constant([rig] + sprites)


def _constant(objects):
    """Posed on 2s: every key holds until the next."""
    from bpy_extras import anim_utils
    for ob in objects:
        ad = ob.animation_data
        if not ad or not ad.action:
            continue
        bag = anim_utils.action_get_channelbag_for_slot(ad.action, ad.action_slot)
        for fc in bag.fcurves:
            for kp in fc.keyframe_points:
                kp.interpolation = "CONSTANT"
