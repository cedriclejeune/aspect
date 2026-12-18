"""Build Kramus's PROFILE cutout rig and its clips into kramus-side/kramus-side-cutout.blend.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/kramus-side/build_side_rig.py

Reads kramus-side/pieces/ (from prep_side.py: every piece's "at" is its top-left in layout rig px, y down).
He faces screen RIGHT (+X). Same conventions as ../chadbjorn-side: image planes in the XZ plane, a 2D armature whose
bones' local Z points at the camera, 0.0015 units per rig px, feet on z = 0.

Near/far: ".R" = near (his right side, toward the camera), ".L" = far (behind the body, darker).
Extra bones: "beard" (child of head, swings), "grip.R" (child of hand.R, the centre of the fist), "spear" (child of
root; a Copy Location constraint "grip" pins its head to grip.R, so the spear follows the fist but keeps its own angle:
key the spear's rotation for its tilt; set the constraint's influence to 0 to free it, as in the puff).

Controls (custom properties, constant keys):
  head:   eyes 0 open, 1 smug, 2 closed, 3 scared, 4 angry; brows 0 neutral, 1 vain, 2 scared, 3 frown, 4 none;
          mouth 0 pout, 1 smirk, 2 scream, 3 gritted, 4 oh, 5 flat (9 hides any of them)
  hand.R / hand.L: pose 0 open, 1 fist, 2 grip (holds the spear), 3 flat, 4 inside (palm side of the fist: curled fingers, thumb across)
Angles (degrees, seen from the camera, + = counter-clockwise): thigh / upper arm + swings forward, shin - bends the
knee, forearm + bends the elbow, spine - leans forward, foot + lifts the toe, head + tips the chin up,
beard + swings it back toward the chest, spear + tilts its blade back (toward -X).
Actions (posed on 2s, keys on odd frames): kramus_side_run 1-12, kramus_side_idle 1-72, kramus_side_hide 1-48,
kramus_side_puff 1-48 (all loops).
"""
import json
import math
from pathlib import Path

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
__import__("sys").path.insert(0, str(HERE.parent))
import adjust  # noqa: E402  hand adjustments from the live view (live.py): HERE/adjust.json
PIECES = HERE / "pieces"
BLEND = HERE / "kramus-side-cutout.blend"
META = json.loads((PIECES / "pieces.json").read_text())
JT = META["_joints"]
GROUND = META["_ground"]
P = "kramus_side"  # object / material prefix
S = 0.0015

EYES = ["open", "smug", "closed", "scared", "angry"]
BROWS = ["neutral", "vain", "scared", "frown"]
MOUTHS = ["pout", "smirk", "scream", "gritted", "oh", "flat"]
HANDS = ["open", "fist", "grip", "flat", "inside"]

LAYER = {"hand.R": 0, "spear": 1, "arm.R": 2, "face": 3, "beard": 4, "head": 5, "torso": 6, "neck": 7,
         "shoe.R": 8, "leg.R": 9, "shoe.L": 10, "leg.L": 11, "hand.L": 12, "arm.L": 13, "pack": 14}
FAR_BACK = (-18.0, 0.0)  # far limbs sit this many rig px behind the near ones


def add(a, b):
    return (a[0] + b[0], a[1] + b[1])


def W(pt):
    return Vector((pt[0] * S, 0.0, -(pt[1] - GROUND) * S))


def j(name, side="R"):
    p = tuple(JT[name])
    return add(p, FAR_BACK) if side == "L" else p


# ---------------------------------------------------------------- scene
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.name = "Kramus side"
r = scene.render
r.resolution_x, r.resolution_y, r.resolution_percentage = 1920, 1080, 100
r.fps, scene.frame_start, scene.frame_end = 24, 1, 12
r.engine = "BLENDER_EEVEE"
scene.view_settings.view_transform = "Standard"
world = bpy.data.worlds.new("Flat")
world.color = (1, 1, 1)
scene.world = world
rig_coll, parts_coll = bpy.data.collections.new("kramus Side Rig"), bpy.data.collections.new("kramus Side Parts")
scene.collection.children.link(rig_coll)
scene.collection.children.link(parts_coll)
cam_data = bpy.data.cameras.new("Camera")
cam_data.type = "ORTHO"
cam = bpy.data.objects.new("Camera", cam_data)
cam.rotation_euler = (math.pi / 2, 0, 0)
scene.collection.objects.link(cam)
scene.camera = cam

arm_data = bpy.data.armatures.new("Kramus side")
arm = bpy.data.objects.new("Kramus_side.rig", arm_data)
rig_coll.objects.link(arm)
arm.show_in_front = True
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode="EDIT")
eb = arm_data.edit_bones


def bone(name, head, tail, parent=None, connect=False):
    b = eb.new(name)
    b.head, b.tail = head, tail
    if parent:
        b.parent = eb[parent]
        b.use_connect = connect
    return b


bone("root", Vector((0, 0, 0)), Vector((0, 0, 0.4)))
bone("hips", W(j("hip")), W(add(j("hip"), (0, -150))), "root")
bone("spine", W(j("hip")), W(j("neck_base")), "hips")
bone("neck", W(j("neck_base")), W(j("head_pivot")), "spine")
bone("head", W(j("head_pivot")), W(j("head_top")), "neck")
bone("beard", W(j("beard_root")), W(j("beard_tip")), "head")
for s in "RL":
    bone(f"upper_arm.{s}", W(j("shoulder", s)), W(j("elbow", s)), "spine")
    bone(f"forearm.{s}", W(j("elbow", s)), W(j("wrist", s)), f"upper_arm.{s}", True)
    bone(f"hand.{s}", W(j("wrist", s)), W(add(j("wrist", s), (0, 180))), f"forearm.{s}", True)
    bone(f"thigh.{s}", W(j("hip", s)), W(j("knee", s)), "hips")
    bone(f"shin.{s}", W(j("knee", s)), W(j("ankle", s)), f"thigh.{s}", True)
    bone(f"foot.{s}", W(j("ankle", s)), W(j("toe", s)), f"shin.{s}", True)
bone("grip.R", W(j("grip")), W(add(j("grip"), (0, -60))), "hand.R")
bone("spear", W(j("grip")), W(j("spear_tip")), "root")
for b in eb:
    b.align_roll(Vector((0, -1, 0)))
bpy.ops.object.mode_set(mode="POSE")

AXIS = {}
for pb in arm.pose.bones:
    local_y = pb.bone.matrix_local.to_3x3().inverted() @ Vector((0, -1, 0))
    i = max(range(3), key=lambda k: abs(local_y[k]))
    AXIS[pb.name] = (i, 1 if local_y[i] > 0 else -1)
    pb.rotation_mode = "XYZ"
    pb.lock_rotation = [k != i for k in range(3)]
    pb.lock_location = [k == i for k in range(3)]
    pb.lock_scale = [k == i for k in range(3)]
    if pb.name.startswith(("upper_arm", "forearm")):
        pb.bone.bbone_segments = 6
    if pb.name in ("neck", "upper_arm.R", "upper_arm.L"):
        pb.bone.inherit_scale = "NONE"
con = arm.pose.bones["spear"].constraints.new("COPY_LOCATION")
con.name = "grip"
con.target, con.subtarget = arm, "grip.R"
bpy.ops.object.mode_set(mode="OBJECT")

# ---------------------------------------------------------------- pieces
SWITCH = {}


def material(img_name):
    mat = bpy.data.materials.get(f"{P}_{img_name}")
    if mat:
        return mat
    img = bpy.data.images.load(str(PIECES / f"{img_name}.png"), check_existing=True)
    img.name = f"{P}_{img_name}.png"
    img.pack()
    mat = bpy.data.materials.new(f"{P}_{img_name}")
    mat.surface_render_method = "DITHERED"
    nt = mat.node_tree
    nt.nodes.clear()
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image, tex.interpolation = img, "Cubic"
    em, tr = nt.nodes.new("ShaderNodeEmission"), nt.nodes.new("ShaderNodeBsdfTransparent")
    mix, out = nt.nodes.new("ShaderNodeMixShader"), nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(tex.outputs["Color"], em.inputs["Color"])
    nt.links.new(tex.outputs["Alpha"], mix.inputs["Fac"])
    nt.links.new(tr.outputs[0], mix.inputs[1])
    nt.links.new(em.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs["Surface"])
    return mat


def smooth(t):
    t = min(max(t, 0.0), 1.0)
    return t * t * (3 - 2 * t)


def piece(name, img_name, bone_name, layer, offset=(0, 0), centre=None, blend=None, radius=60):
    """IMG_NAME at its prep position (+ OFFSET px), deformed by BONE_NAME, or by BLEND = (upper, lower, joint y)."""
    w, h = META[img_name]["size"]
    at = add(tuple(META[img_name]["at"]), offset)
    nx, ny = (4, 32) if blend else (1, 1)
    grid = [(i / nx, k / ny) for k in range(ny + 1) for i in range(nx + 1)]
    pts = [(at[0] + u * w, at[1] + v * h) for u, v in grid]
    verts = [W(p) for p in pts]
    if blend:  # folded limb: lower part 0.001 u nearer the camera, or EEVEE draws black where the grid overlaps itself
        verts = [v + Vector((0, -0.001 * smooth((p[1] - (blend[2] - radius)) / (2 * radius)), 0)) for v, p in zip(verts, pts)]
    c = sum(verts, Vector()) / len(verts) if centre is None else W(centre)
    faces = [(k * (nx + 1) + i, k * (nx + 1) + i + 1, (k + 1) * (nx + 1) + i + 1, (k + 1) * (nx + 1) + i)
             for k in range(ny) for i in range(nx)]
    name = f"{P}.{name}"
    me = bpy.data.meshes.new(name)
    me.from_pydata([v - c for v in verts], [], faces)
    uv = me.uv_layers.new()
    for poly in me.polygons:
        for li in poly.loop_indices:
            u, v = grid[me.loops[li].vertex_index]
            uv.data[li].uv = (u, 1 - v)
    me.materials.append(material(img_name))
    ob = bpy.data.objects.new(name, me)
    ob.location = c + Vector((0, 0.002 * LAYER[layer], 0))
    parts_coll.objects.link(ob)
    if blend:
        upper, lower, jy = blend
        gu, gl = ob.vertex_groups.new(name=upper), ob.vertex_groups.new(name=lower)
        for k, (x, y) in enumerate(pts):
            t = smooth((y - (jy - radius)) / (2 * radius))
            gu.add([k], 1 - t, "REPLACE")
            gl.add([k], t, "REPLACE")
    else:
        ob.vertex_groups.new(name=bone_name).add(list(range(len(verts))), 1.0, "REPLACE")
    mod = ob.modifiers.new("Armature", "ARMATURE")
    mod.object = arm
    ob.parent = arm
    return ob


piece("pack", "pack", "spine", "pack")
piece("torso", "torso", None, "torso", blend=("spine", "hips", j("waist")[1]), radius=90)
piece("neck", "neck", "neck", "neck")
piece("head", "head", "head", "head")
piece("beard", "beard", "beard", "beard", centre=j("beard_root"))
piece("spear", "spear", "spear", "spear", centre=j("grip"))
for s in "RL":
    far, off = ("_far", FAR_BACK) if s == "L" else ("", (0, 0))
    piece(f"arm.{s}", f"arm{far}", None, f"arm.{s}", off, blend=(f"upper_arm.{s}", f"forearm.{s}", j("elbow", s)[1]))
    piece(f"leg.{s}", f"leg{far}", None, f"leg.{s}", off, blend=(f"thigh.{s}", f"shin.{s}", j("knee", s)[1]),
          radius=110)
    piece(f"shoe.{s}", f"shoe{far}", f"foot.{s}", f"shoe.{s}", off, centre=j("ankle", s))
    for k, state in enumerate(HANDS):
        ob = piece(f"hand.{s}.{state}", f"hand_{state}{far}", f"hand.{s}", f"hand.{s}", off, centre=j("wrist", s))
        SWITCH[ob.name] = (f"hand.{s}", "pose", k)
for kind, states, prop in (("eyes", EYES, "eyes"), ("brows", BROWS, "brows"), ("mouth", MOUTHS, "mouth")):
    for k, st in enumerate(states):
        ob = piece(f"{kind}.{st}", f"{kind}_{st}", "head", "face")
        SWITCH[ob.name] = ("head", prop, k)
        for v in ob.data.vertices:  # eyes over brows over mouth: coplanar pieces render black where they overlap
            v.co.y += {"eyes": 0.0, "brows": 0.0005, "mouth": 0.0010}[kind]
        ob.data["face_gap"] = True

for bn, prop, default in (("head", "eyes", 0), ("head", "brows", 0), ("head", "mouth", 5),
                          ("hand.R", "pose", 2), ("hand.L", "pose", 0)):
    pb = arm.pose.bones[bn]
    pb[prop] = default
    pb.id_properties_ui(prop).update(min=0, max={"eyes": 9, "brows": 9, "mouth": 9, "pose": 4}[prop])
for name, (bn, prop, value) in SWITCH.items():
    ob = bpy.data.objects[name]
    for i in range(3):
        d = ob.driver_add("scale", i).driver
        d.type = "SCRIPTED"
        v = d.variables.new()
        v.name = "c"
        v.targets[0].id = arm
        v.targets[0].data_path = f'pose.bones["{bn}"]["{prop}"]'
        d.expression = f"c == {value}"

# ---------------------------------------------------------------- compositor (preview background)
scene.render.film_transparent = True
scene.eevee.taa_render_samples = 16
tree = bpy.data.node_groups.new("Preview background", "CompositorNodeTree")
scene.compositing_node_group = tree
n = tree.nodes
rl = n.new("CompositorNodeRLayers")
# no sticker border (dropped 2026-11-29, never used): the puppet over a flat pale sky, for previews only
tree.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
over = n.new("CompositorNodeAlphaOver")
go = n.new("NodeGroupOutput")
over.inputs["Background"].default_value = (0.55, 0.78, 0.92, 1)
tree.links.new(rl.outputs["Image"], over.inputs["Foreground"])
tree.links.new(over.outputs[0], go.inputs[0])

# ---------------------------------------------------------------- posing helpers
from bpy_extras import anim_utils  # noqa: E402

PB = arm.pose.bones
arm.animation_data_create()
LIMBS = ("upper_arm", "forearm", "hand", "thigh", "shin", "foot")


def setrot(bn, deg):
    i, sign = AXIS[bn]
    PB[bn].rotation_euler[i] = math.radians(deg) * sign


def getrot(bn):
    i, sign = AXIS[bn]
    return math.degrees(PB[bn].rotation_euler[i]) * sign


def keyrot(bn, f):
    PB[bn].keyframe_insert("rotation_euler", index=AXIS[bn][0], frame=f)


def setloc(bn, x, z):
    """Pose location of BN so it moves by (x, z) world units (its parent unrotated: root, spear)."""
    PB[bn].location = PB[bn].bone.matrix_local.to_3x3().inverted() @ Vector((x, 0, z))


def ctl(bn, prop, value, f):
    PB[bn][prop] = value
    PB[bn].keyframe_insert(f'["{prop}"]', frame=f)


def face(f, eyes=None, brows=None, mouth=None, near=None, far=None):
    for prop, v in (("eyes", eyes), ("brows", brows), ("mouth", mouth)):
        if v is not None:
            ctl("head", prop, v, f)
    if near is not None:
        ctl("hand.R", "pose", near, f)
    if far is not None:
        ctl("hand.L", "pose", far, f)


def upd():
    bpy.context.view_layer.update()


def head_xz(bn, tail=False):
    v = PB[bn].tail if tail else PB[bn].head
    return Vector((v.x, v.z))


def world_angle(bn):
    """Angle (deg, CCW) of the bone now, minus its rest angle."""
    def ang(m):
        y = m.to_3x3() @ Vector((0, 1, 0))
        return math.degrees(math.atan2(y.z, y.x))
    return ang(PB[bn].matrix) - ang(PB[bn].bone.matrix_local)


def reach(side, target, bend=1):
    """Two-bone IK: turn upper_arm/forearm.SIDE so the wrist lands on TARGET (x, z world). BEND +1: elbow back."""
    upd()
    sh = head_xz(f"upper_arm.{side}")
    l1 = (head_xz(f"forearm.{side}") - sh).length
    l2 = (head_xz(f"forearm.{side}", True) - head_xz(f"forearm.{side}")).length
    d = Vector(target) - sh
    dist = min(d.length, (l1 + l2) * 0.999)
    a = math.degrees(math.atan2(d.x, -d.y))            # direction to target, from "down", CCW
    cos_b = (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist)
    b = math.degrees(math.acos(max(-1, min(1, cos_b))))
    a1 = a - bend * b                                   # elbow behind the line when bend = +1
    cos_e = (l1 * l1 + l2 * l2 - dist * dist) / (2 * l1 * l2)
    e = 180 - math.degrees(math.acos(max(-1, min(1, cos_e))))
    parent = world_angle("spine")
    setrot(f"upper_arm.{side}", a1 - parent)
    setrot(f"forearm.{side}", bend * e)


def pose(near=None, far=None, spine=None, neck=None, head=None, beard=None, spear=None):
    for s, angles in (("R", near), ("L", far)):
        if angles:
            for bn, a in zip(LIMBS, angles):
                if a is not None:
                    setrot(f"{bn}.{s}", a)
    for bn, a in (("spine", spine), ("neck", neck), ("head", head), ("beard", beard), ("spear", spear)):
        if a is not None:
            setrot(bn, a)


def sole_z():
    """Lowest point of the two boots now (world z)."""
    upd()
    dg = bpy.context.evaluated_depsgraph_get()
    lo = 1e9
    for s in "RL":
        ob = bpy.data.objects[f"{P}.shoe.{s}"].evaluated_get(dg)
        me = ob.to_mesh()
        lo = min(lo, min((ob.matrix_world @ v.co).z for v in me.vertices))
        ob.to_mesh_clear()
    return lo


def ground(lift=0.0, x=0.0):
    """Move the root so the lowest sole sits LIFT above z = 0 (the boot planes' corners stand for the sole)."""
    setloc("root", x, 0)
    z = sole_z()
    setloc("root", x, -z + lift)


def keyall(f, extra=()):
    for bn in ("spine", "neck", "head", "beard", "spear") + tuple(f"{b}.{s}" for b in LIMBS for s in "RL") + extra:
        keyrot(bn, f)
    PB["root"].keyframe_insert("location", frame=f)
    PB["spear"].keyframe_insert("location", frame=f)


def influence(v, f):
    c = PB["spear"].constraints["grip"]
    c.influence = v
    c.keyframe_insert("influence", frame=f)


def action(name, end, keys):
    arm.animation_data.action = None
    for pb in PB:
        pb.rotation_euler = (0, 0, 0)
        pb.location = (0, 0, 0)
        pb.scale = (1, 1, 1)
    PB["spear"].constraints["grip"].influence = 1
    keys()
    act = arm.animation_data.action
    act.name, act.use_fake_user = name, True
    adjust.poses(arm, HERE)  # pose tweaks saved in the live view
    act.frame_range = (1, end)
    act.use_cyclic = True
    bag = anim_utils.action_get_channelbag_for_slot(act, arm.animation_data.action_slot)
    for fc in bag.fcurves:
        const = "][" in fc.data_path or "influence" in fc.data_path
        for k in fc.keyframe_points:
            k.interpolation = "CONSTANT" if const else "LINEAR"
        if not const:
            m = fc.modifiers.new("STEPPED")
            m.frame_step, m.frame_offset = 2, 1
        fc.update()
    return act


# the spear arm: upper arm a little forward, forearm forward, the fist in line with it: its fingers square to the upright
# shaft (always perpendicular to what they hold)
SPEAR_ARM = (22, 60, 4)


# ---------------------------------------------------------------- run: a heavy rolling trot, 6 drawings on 2s
# (thigh, shin, foot) per leg; arms: near holds the spear, far pumps
RUN = [  # name, near leg, far leg, far arm (upper, fore), spine, lift, spear tilt, beard, near-arm bob
    ("contact", (28, -8, -12), (-22, -45, -5), (-30, 70), -6, 0.0, -4, 4, 0),
    ("down", (10, -38, 22), (12, -70, 0), (-12, 75), -9, 0.0, -7, -6, 4),
    ("up", (-14, -12, 6), (34, -60, -8), (18, 75), -5, 0.06, -3, 8, -3),
]


def run():
    seq = RUN + [(n, fl, nl, (-a[0], a[1]), sp, lift, tilt, bd, bob) for n, nl, fl, a, sp, lift, tilt, bd, bob in RUN]
    for k, (nm, nl, fl, farm, sp, lift, tilt, bd, bob) in enumerate(seq + seq[:1]):
        f = 1 + 2 * k
        near = (SPEAR_ARM[0] + bob, SPEAR_ARM[1] - bob, SPEAR_ARM[2]) + nl
        far = (farm[0], farm[1], 0) + fl
        pose(near, far, spine=sp, neck=2, head=-sp * 0.5 + (2 if nm == "up" else 0), beard=bd, spear=tilt)
        ground(lift)
        keyall(f)
    face(1, eyes=4, brows=4, mouth=3, near=2, far=1)
    influence(1, 1)


def idle():
    """3 s: breathe twice, a stern look, a blink, the beard settling."""
    for f, up in ((1, 0), (19, 1), (37, 0), (55, 1), (73, 0)):
        pose((SPEAR_ARM[0] + up, SPEAR_ARM[1] - up, SPEAR_ARM[2]) + (0, 0, 0), (-4, 8 + 2 * up, 0, 0, 0, 0),
             spine=1.2 * up, neck=0, head=1.5 * up, beard=-1.5 * up, spear=-2)
        ground(0.004 * up)
        keyall(f)
    face(1, eyes=0, brows=0, mouth=5, near=2, far=0)
    face(25, eyes=4, brows=4)
    face(37, eyes=0, brows=3)
    face(47, eyes=2)
    face(51, eyes=0, brows=0)
    face(61, mouth=1)
    face(69, mouth=5)
    influence(1, 1)


def hide():
    """2 s: back flat against a wall on screen LEFT (the pack touches it), spear held upright close to the chest.
    Holds his breath, swallows, a glance up and out, a blink."""
    keys = [  # frame, spine, head, neck, breath (0..1), far hand pressed
        (1, 3, 2, 0, 0), (9, 3.5, 3, 0, 1), (17, 3.5, 6, 1, 1), (25, 3, 6, 1, 0.5), (33, 2.5, -2, 2, 0),
        (41, 3, 1, 0, 0), (49, 3, 2, 0, 0)]
    for f, sp, hd, nk, br in keys:
        pose((6 + br, 82, 0, 0, 0, 0), (-14, 12, -8, 2, -3, 0), spine=sp + 0.8 * br, neck=nk, head=hd,
             beard=-hd * 0.4, spear=1)
        ground(0.003 * br)
        keyall(f)
    face(1, eyes=3, brows=2, mouth=5, near=2, far=3)
    face(9, mouth=3)
    face(21, eyes=2)
    face(23, eyes=3)
    face(33, mouth=4, brows=2)
    face(41, mouth=5)
    influence(1, 1)


def puff():
    """2 s: stopped, bent over, hands on his knees, the spear leaning on his near shoulder, puffing hard:
    four breaths, mouth open on the gasp, shoulders heaving."""
    lean = 22  # the spear leans back over his shoulder, its butt on the ground ahead of him
    for k in range(5):
        f = 1 + 12 * k
        for half, (sp, nk, hd, mouth) in enumerate(((-50, 30, 16, 4), (-56, 34, 10, 5))):
            ff = f + 6 * half
            if ff > 49:
                break
            legs = (32, -52, 20)
            pose((0, 0, 0) + legs, (0, 0, 0) + legs, spine=sp, neck=nk, head=hd, beard=8 if half else -6)
            ground(0)
            for s in "RL":  # hands on the knees: the wrist just above and in front of the knee
                upd()
                knee = head_xz(f"shin.{s}")
                reach(s, (knee.x + 0.06, knee.y + 0.13), bend=1)
                setrot(f"hand.{s}", 10)
            upd()
            sh = head_xz("upper_arm.R")
            t = math.radians(lean)
            d = Vector((-math.sin(t), math.cos(t)))          # the shaft's direction, butt to blade
            rt = PB["root"].matrix.translation
            touch = sh + Vector((0.06, 0.03))                # the shaft rests on the front of the shoulder
            butt = touch - d * ((touch.y - 0.01) / d.y)      # butt just on the ground
            g0 = W(JT["grip"])
            grip = butt + d * (640 * S)  # prep: the fist holds the shaft 640 rig px above the butt
            setrot("spear", lean)
            setloc("spear", grip.x - g0.x - rt.x, grip.y - g0.z - rt.z)
            keyall(ff)
            if mouth == 4:
                face(ff, mouth=4, eyes=2 if k % 2 else 0)
            else:
                face(ff, mouth=5)
    face(1, eyes=0, brows=2, near=0, far=0)
    influence(0, 1)


action("kramus_side_idle", 72, idle)
action("kramus_side_hide", 48, hide)
action("kramus_side_puff", 48, puff)
arm.animation_data.action = action("kramus_side_run", 12, run)
scene.frame_set(1)

top = W(JT["spear_tip"]).z
cam.location = (W(JT["hip"]).x, -10, top * 0.5)
cam_data.ortho_scale = top * 1.22 * 16 / 9

adjust.pieces(bpy.data.objects, HERE)  # piece placements saved in the live view
bpy.ops.wm.save_as_mainfile(filepath=str(BLEND), compress=True)
json.dump(AXIS, open(PIECES / "axes.json", "w"))
print("rig built:", len(arm.pose.bones), "bones,", len(parts_coll.objects), "pieces; head top",
      round(W(JT["head_top"]).z, 3), "spear tip", round(top, 3))
