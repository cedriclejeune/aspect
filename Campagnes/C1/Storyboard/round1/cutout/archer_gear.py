"""The goblin archers' quiver, for the front puppet (shots 00, 05) and the side puppet (shot 02).
wear(rig, front): call it right after the puppet is loaded; works with the rig at any place, the piece rides on the spine."""
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[4] / "rules/art/characters/cutout"))
import draw_order  # noqa: E402


def mat(path):
    img = bpy.data.images.load(str(path), check_existing=True)
    m = bpy.data.materials.new(path.stem)
    m.surface_render_method = "DITHERED"
    nt = m.node_tree
    nt.nodes.clear()
    tex, em, tr = (nt.nodes.new(f"ShaderNode{n}") for n in ("TexImage", "Emission", "BsdfTransparent"))
    mix, out = nt.nodes.new("ShaderNodeMixShader"), nt.nodes.new("ShaderNodeOutputMaterial")
    tex.image = img
    for a, b in ((tex.outputs["Color"], em.inputs["Color"]), (tex.outputs["Alpha"], mix.inputs["Fac"]), (tr.outputs[0], mix.inputs[1]),
                 (em.outputs[0], mix.inputs[2]), (mix.outputs[0], out.inputs["Surface"])):
        nt.links.new(a, b)
    return m


def strip(rig, name, img, a, b, y, along):
    """IMG laid from A to B (rig units, x z), its own up (ALONG 'z') or right ('x') axis along AB; on the spine bone."""
    path = HERE / "assets" / f"{img}.png"
    im = bpy.data.images.load(str(path), check_existing=True)
    iw, ih = im.size
    d = b - a
    L = d.length
    u = d.normalized()
    s = Vector((u.y, -u.x))               # to the right of AB
    if along == "z":
        w = L * iw / ih
        pts = [a - s * w / 2, a + s * w / 2, b + s * w / 2, b - s * w / 2]
    else:
        w = L * ih / iw
        pts = [a + s * w / 2, b + s * w / 2, b - s * w / 2, a - s * w / 2]
    me = bpy.data.meshes.new(name)
    bone = rig.data.bones["spine"]
    inv = (bone.matrix_local @ Matrix.Translation((0, bone.length, 0))).inverted()   # children of a bone hang from its tail
    me.from_pydata([inv @ Vector((p.x, y, p.y)) for p in pts], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new()
    for lp, co in zip(uv.data, [(0, 0), (1, 0), (1, 1), (0, 1)]):
        lp.uv = co
    me.materials.append(mat(path))
    ob = bpy.data.objects.new(name, me)
    rig.users_collection[0].objects.link(ob)
    ob.parent, ob.parent_type, ob.parent_bone = rig, "BONE", "spine"
    return ob


def wear(rig, front=True):
    B = rig.data.bones
    xz = lambda v: Vector((v.x, v.z))  # noqa: E731
    sR, sL = xz(B["upper_arm.R"].head_local), xz(B["upper_arm.L"].head_local)
    hip = xz(B["spine"].head_local)
    if front:
        sg = 1 if sL.x > 0 else -1
        strip(rig, "quiver", "quiver", Vector((-0.16 * sg, hip.y - 0.05)), Vector((sL.x + 0.30 * sg, sL.y + 0.62)), draw_order.depth("back") + 0.004, "z")
        strip(rig, "quiver-strap", "quiver-strap", Vector((sR.x * 0.80, hip.y + 0.12)), Vector((sL.x * 0.72, sL.y + 0.03)), draw_order.depth("torso") - 0.001, "x")
    else:                                   # the side puppet faces right: on its back
        sh = sR
        strip(rig, "quiver", "quiver", Vector((hip.x - 0.36, hip.y + 0.0)), Vector((sh.x - 0.52, sh.y + 0.72)), 0.03, "z")
