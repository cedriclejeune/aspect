"""Build Chadbjorn's PROFILE cutout rig and its test clips into chadbjorn-side/chadbjorn-side-cutout.blend.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/chadbjorn-side/build_side_rig.py

Reads chadbjorn-side/pieces/ (from prep_side.py). He faces screen RIGHT (+X). Same conventions as the front rig
(../build_rig.py): pieces are image planes in the XZ plane, deformed by a 2D armature; every bone's local Z points at
the camera, so bones turn only about the view axis; 0.0015 Blender units per rig pixel; feet on z = 0.

Near/far: facing right, his RIGHT side is toward the camera. ".R" bones = near limbs (in front of the body),
".L" bones = far limbs (behind the body, drawn darker).

Controls (custom properties, keyed with constant steps), same numbers as the front rig:
  head bone:   eyes  0 open, 1 smug, 2 closed, 3 scared, 4 angry (angry draws its own brow: set brows to 4)
               brows 0 neutral, 1 vain, 2 scared, 3 frown, 4 none
               mouth 0 pout, 1 smirk, 2 scream, 3 gritted, 4 oh, 5 flat      (9 on any of them hides it)
  hand.R / hand.L:  pose 0 open, 1 fist, 2 grip (hollow, holds a handle), 3 flat
Rotation signs (degrees, as seen from the camera): + = counter-clockwise. Facing right that means: thigh/upper arm +
swings forward, shin - bends the knee, forearm + bends the elbow, spine - leans forward, foot + lifts the toe.
Actions: "side_run" (12 f loop, frame 13 = frame 1), "side_idle" (72 f loop). Posed on 2s (Stepped, sampled on odd frames).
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
BLEND = HERE / "chadbjorn-side-cutout.blend"
META = json.loads((PIECES / "pieces.json").read_text())
NAME = "Chadbjorn side"
S = 0.0015  # Blender units per rig pixel (the front puppet's scale)

EYES = ["open", "smug", "closed", "scared", "angry"]
BROWS = ["neutral", "vain", "scared", "frown"]
MOUTHS = ["pout", "smirk", "scream", "gritted", "oh", "flat"]
HANDS = ["open", "fist", "grip", "flat"]

# draw order, front (low) to back (high); one step = 0.002 units away from the camera
LAYER = {"hand.R": 0, "arm.R": 1, "face": 2, "head": 3, "torso": 4, "neck": 5, "shoe.R": 6, "leg.R": 7,
         "shoe.L": 8, "leg.L": 9, "hand.L": 10, "arm.L": 11}
FAR_BACK = (-14, 0)  # far limbs' joints sit this many pixels behind the near ones


def add(a, b):
    return (a[0] + b[0], a[1] + b[1])


def sub(a, b):
    return (a[0] - b[0], a[1] - b[1])


def J(name, key):
    return tuple(META[name][key])


# ---------------------------------------------------------------- layout in rig pixels (y down), origin at the belt
lay = {}  # piece -> top-left corner
lay["torso"] = sub((0, 0), J("torso", "waist"))
hip = add(lay["torso"], J("torso", "hip"))
shoulder = add(lay["torso"], J("torso", "shoulder"))
neck_base = add(lay["torso"], J("torso", "neck_base"))
head_pivot = add(neck_base, (8, -92))
lay["head"] = sub(head_pivot, J("head", "neck"))
lay["neck"] = sub(add(neck_base, (0, 20)), J("neck", "bottom"))
head_top = add(lay["head"], J("head", "top"))
joint = {}
for s, back in (("R", (0, 0)), ("L", FAR_BACK)):
    sh, hp = add(shoulder, back), add(hip, back)
    lay[f"arm.{s}"] = sub(sh, J("arm", "shoulder"))
    lay[f"leg.{s}"] = sub(hp, J("leg", "hip"))
    elbow, wrist = add(lay[f"arm.{s}"], J("arm", "elbow")), add(lay[f"arm.{s}"], J("arm", "wrist"))
    knee, ankle = add(lay[f"leg.{s}"], J("leg", "knee")), add(lay[f"leg.{s}"], J("leg", "ankle"))
    lay[f"shoe.{s}"] = sub(ankle, J("shoe", "ankle"))
    toe = add(lay[f"shoe.{s}"], J("shoe", "toe"))
    joint |= {f"shoulder.{s}": sh, f"elbow.{s}": elbow, f"wrist.{s}": wrist, f"fingertip.{s}": add(wrist, (0, 200)),
              f"hip.{s}": hp, f"knee.{s}": knee, f"ankle.{s}": ankle, f"toe.{s}": toe}
ground = add(lay["shoe.R"], J("shoe", "sole"))[1]


def W(pt):
    """Layout pixel -> world, feet on z = 0."""
    return Vector((pt[0] * S, 0.0, -(pt[1] - ground) * S))


# ---------------------------------------------------------------- scene
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.name = "Chadbjorn side"
r = scene.render
r.resolution_x, r.resolution_y, r.resolution_percentage = 1920, 1080, 100
r.fps, scene.frame_start, scene.frame_end = 24, 1, 12
r.engine = "BLENDER_EEVEE"
scene.view_settings.view_transform = "Standard"
world = bpy.data.worlds.new("Flat")
world.color = (1, 1, 1)
scene.world = world
rig_coll, parts_coll = bpy.data.collections.new("Side Rig"), bpy.data.collections.new("Side Parts")
scene.collection.children.link(rig_coll)
scene.collection.children.link(parts_coll)
cam_data = bpy.data.cameras.new("Camera")
cam_data.type = "ORTHO"
cam = bpy.data.objects.new("Camera", cam_data)
cam.rotation_euler = (math.pi / 2, 0, 0)  # looks along +Y; the drawings stand in the XZ plane
scene.collection.objects.link(cam)
scene.camera = cam

arm_data = bpy.data.armatures.new(NAME)
arm = bpy.data.objects.new("Chadbjorn_side.rig", arm_data)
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
bone("hips", W(hip), W(add(hip, (0, -150))), "root")
bone("spine", W(hip), W(neck_base), "hips")
bone("neck", W(neck_base), W(head_pivot), "spine")
bone("head", W(head_pivot), W(head_top), "neck")
for s in "RL":
    bone(f"upper_arm.{s}", W(joint[f"shoulder.{s}"]), W(joint[f"elbow.{s}"]), "spine")
    bone(f"forearm.{s}", W(joint[f"elbow.{s}"]), W(joint[f"wrist.{s}"]), f"upper_arm.{s}", True)
    bone(f"hand.{s}", W(joint[f"wrist.{s}"]), W(joint[f"fingertip.{s}"]), f"forearm.{s}", True)
    bone(f"thigh.{s}", W(joint[f"hip.{s}"]), W(joint[f"knee.{s}"]), "hips")
    bone(f"shin.{s}", W(joint[f"knee.{s}"]), W(joint[f"ankle.{s}"]), f"thigh.{s}", True)
    bone(f"foot.{s}", W(joint[f"ankle.{s}"]), W(joint[f"toe.{s}"]), f"shin.{s}", True)
for b in eb:  # each bone's local Z points exactly at the camera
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
bpy.ops.object.mode_set(mode="OBJECT")

# ---------------------------------------------------------------- pieces
SWITCH = {}


def material(img_name):
    mat = bpy.data.materials.get(f"side_{img_name}")
    if mat:
        return mat
    img = bpy.data.images.load(str(PIECES / f"{img_name}.png"), check_existing=True)
    img.pack()
    mat = bpy.data.materials.new(f"side_{img_name}")
    mat.surface_render_method = "DITHERED"  # per-pixel depth: the layer depths always win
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


BLEND_R = 55  # elbow: pixels each side of the joint where the two bones share the piece
BLEND_R_KNEE = 150  # the baggy trouser leg is wide: a longer bend keeps the inside of the knee from pinching


def smooth(t):
    t = min(max(t, 0.0), 1.0)
    return t * t * (3 - 2 * t)


def piece(name, img_name, offset, bone_name, layer, centre=None, blend=None, radius=BLEND_R):
    """A plane showing IMG_NAME with its top-left corner at layout pixel OFFSET, deformed by BONE_NAME.
    BLEND = (upper bone, lower bone, joint y): a grid whose weights pass from one bone to the next across the joint."""
    w, h = META[img_name]["size"]
    nx, ny = (4, 32) if blend else (1, 1)
    grid = [(i / nx, j / ny) for j in range(ny + 1) for i in range(nx + 1)]
    pts = [(offset[0] + u * w, offset[1] + v * h) for u, v in grid]
    verts = [W(p) for p in pts]
    c = sum(verts, Vector()) / len(verts) if centre is None else W(centre)
    faces = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i)
             for j in range(ny) for i in range(nx)]
    name = f"side.{name}"  # unique names: the front and side puppets can be appended into one shot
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


piece("torso", "torso", lay["torso"], "spine", "torso")
piece("neck", "neck", lay["neck"], "neck", "neck")
piece("head", "head", lay["head"], "head", "head")
for s in "RL":
    far = "_far" if s == "L" else ""
    piece(f"arm.{s}", f"arm{far}", lay[f"arm.{s}"], None, f"arm.{s}",
          blend=(f"upper_arm.{s}", f"forearm.{s}", joint[f"elbow.{s}"][1]))
    piece(f"leg.{s}", f"leg{far}", lay[f"leg.{s}"], None, f"leg.{s}",
          blend=(f"thigh.{s}", f"shin.{s}", joint[f"knee.{s}"][1]), radius=BLEND_R_KNEE)
    piece(f"shoe.{s}", f"shoe{far}", lay[f"shoe.{s}"], f"foot.{s}", f"shoe.{s}")
    wrist = joint[f"wrist.{s}"]
    for k, state in enumerate(HANDS):
        img = f"hand_{state}{far}"
        ob = piece(f"hand.{s}.{state}", img, sub(wrist, J(img, "wrist")), f"hand.{s}", f"hand.{s}", centre=wrist)
        SWITCH[ob.name] = (f"hand.{s}", "pose", k)


def face_piece(name, img, spot, prop, value, anchor=None):
    w, h = META[img]["size"]
    at = add(lay["head"], J("head", f"face_{spot}"))
    off = sub(at, anchor) if anchor else sub(at, (w / 2, h / 2))
    ob = piece(name, img, off, "head", "face", centre=at)
    SWITCH[ob.name] = ("head", prop, value)
    for v in ob.data.vertices:  # eyes over brows over mouth: coplanar pieces render black where they overlap
        v.co.y += {"eyes": 0.0, "brows": 0.0005, "mouth": 0.0010}[prop]
    ob.data["face_gap"] = True


for k, st in enumerate(EYES):
    face_piece(f"eyes.{st}", f"eyes_{st}", "eye", "eyes", k)
for k, st in enumerate(BROWS):
    face_piece(f"brows.{st}", f"brows_{st}", "brow", "brows", k)
for k, st in enumerate(MOUTHS):
    face_piece(f"mouth.{st}", f"mouth_{st}", "mouth", "mouth", k, anchor=J(f"mouth_{st}", "anchor"))

for bn, prop, default in (("head", "eyes", 1), ("head", "brows", 1), ("head", "mouth", 0),
                          ("hand.R", "pose", 0), ("hand.L", "pose", 0)):
    pb = arm.pose.bones[bn]
    pb[prop] = default
    pb.id_properties_ui(prop).update(min=0, max={"eyes": 9, "brows": 9, "mouth": 9, "pose": 3}[prop])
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

# ---------------------------------------------------------------- compositor (preview background), as the front rig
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

# ---------------------------------------------------------------- actions (posed on 2s)
from bpy_extras import anim_utils  # noqa: E402

PB = arm.pose.bones
arm.animation_data_create()


def rot(bn, deg, f):
    i, sign = AXIS[bn]
    PB[bn].rotation_euler[i] = math.radians(deg) * sign
    PB[bn].keyframe_insert("rotation_euler", index=i, frame=f)


def move(x, z, f):
    """Move the whole puppet by X (forward) and Z (up), world units."""
    PB["root"].location = PB["root"].bone.matrix_local.to_3x3().inverted() @ Vector((x, 0, z))
    PB["root"].keyframe_insert("location", frame=f)


def ctl(bn, prop, value, f):
    PB[bn][prop] = value
    PB[bn].keyframe_insert(f'["{prop}"]', frame=f)


def face(f, eyes=None, brows=None, mouth=None, hands=None):
    for prop, v in (("eyes", eyes), ("brows", brows), ("mouth", mouth)):
        if v is not None:
            ctl("head", prop, v, f)
    if hands is not None:
        ctl("hand.R", "pose", hands, f)
        ctl("hand.L", "pose", hands, f)


def pose(f, near, far, spine=0, neck=0, head=0, z=0.0, x=0.0):
    """NEAR / FAR = (upper arm, forearm, hand, thigh, shin, foot) in degrees (+ = counter-clockwise)."""
    for s, angles in (("R", near), ("L", far)):
        for bn, a in zip(("upper_arm", "forearm", "hand", "thigh", "shin", "foot"), angles):
            rot(f"{bn}.{s}", a, f)
    rot("spine", spine, f)
    rot("neck", neck, f)
    rot("head", head, f)
    move(x, z, f)


def action(name, end, keys):
    arm.animation_data.action = None
    for pb in PB:
        pb.rotation_euler = (0, 0, 0)
        pb.location = (0, 0, 0)
        pb.scale = (1, 1, 1)
    keys()
    act = arm.animation_data.action
    act.name, act.use_fake_user = name, True
    adjust.poses(arm, HERE)  # pose tweaks saved in the live view
    act.frame_range = (1, end)
    act.use_cyclic = True
    bag = anim_utils.action_get_channelbag_for_slot(act, arm.animation_data.action_slot)
    for fc in bag.fcurves:
        for k in fc.keyframe_points:
            k.interpolation = "CONSTANT" if "][" in fc.data_path else "LINEAR"
        if "][" not in fc.data_path:
            m = fc.modifiers.new("STEPPED")
            m.frame_step, m.frame_offset = 2, 1  # holds the keys on odd frames: 1-2, 3-4, ...
        fc.update()
    return act


# run: 6 drawings, each held 2 frames. (arm, forearm, hand, thigh, shin, foot) per side.
CONTACT = ((-45, 95, 0, 38, -12, -10), (40, 85, 0, -30, -75, -15))      # front heel strikes, far arm forward
DOWN = ((-12, 85, 0, 25, -75, 50), (12, 90, 0, 32, -88, -10))         # front knee takes the weight, shoe flat
FLIGHT = ((40, 90, 0, -40, -25, -35), (-25, 80, 0, 55, -75, 5))        # pushed off, far knee driving forward
BODY = {"contact": dict(z=-0.12), "down": dict(z=-0.23), "flight": dict(z=0.04)}  # soles touch z = 0 on contact and down


def run():
    for f, (near, far), key in ((1, CONTACT, "contact"), (3, DOWN, "down"), (5, FLIGHT, "flight"),
                                (7, CONTACT[::-1], "contact"), (9, DOWN[::-1], "down"), (11, FLIGHT[::-1], "flight"),
                                (13, CONTACT, "contact")):
        b = BODY[key]
        pose(f, near, far, spine=-12, neck=4, head=2 if key == "flight" else 0, z=b["z"])
    face(1, eyes=4, brows=4, mouth=3, hands=1)


def idle():
    """3 s loop: breathe twice, arms sway a little, smug chin lift with a smirk, a blink."""
    rest = ((3, 4, 0, 0, 0, 0), (-3, 6, 0, 0, 0, 0))
    lift = ((5, 6, 0, 0, 0, 0), (-1, 8, 0, 0, 0, 0))
    for f in (1, 19, 37, 55, 73):
        up = f in (19, 55)
        smug = f == 37
        pose(f, *(lift if up else rest), spine=1.5 if up else 0, neck=3 if smug else 0, head=5 if smug else 0,
             z=0.006 if up else 0)
    for f, hd in ((29, 5), (47, 0)):
        rot("head", hd, f)
        rot("neck", 3 if hd else 0, f)
    face(1, eyes=1, brows=1, mouth=0, hands=0)
    face(29, mouth=1)
    face(41, eyes=2)
    face(45, eyes=1)
    face(49, mouth=0)


action("side_idle", 72, idle)
arm.animation_data.action = action("side_run", 12, run)
scene.frame_set(1)

top = W(head_top).z
cam.location = (0.15, -10, top * 0.5)
cam_data.ortho_scale = top * 1.3 * 16 / 9

adjust.pieces(bpy.data.objects, HERE)  # piece placements saved in the live view
bpy.ops.wm.save_as_mainfile(filepath=str(BLEND), compress=True)
json.dump(AXIS, open(PIECES / "axes.json", "w"))
print("rig built:", len(arm.pose.bones), "bones,", len(parts_coll.objects), "pieces; head top", round(top, 3))
