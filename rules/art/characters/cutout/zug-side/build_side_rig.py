"""Build Zug's PROFILE cutout rig and its clips into zug-side/zug-side-cutout.blend.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/zug-side/build_side_rig.py

Reads zug-side/pieces/ (from prep_side.py). He faces screen RIGHT (+X). Same conventions as ../chadbjorn-side:
image planes in the XZ plane deformed by a 2D armature; every bone's local Z points at the camera, so bones turn only
about the view axis; 0.0015 Blender units per rig pixel; feet on z = 0.

Near/far: facing right, his RIGHT side is toward the camera. ".R" bones = near limbs, ".L" = far limbs (darker).

Controls (custom properties, keyed with constant steps):
  head:    eyes 0 open, 1 smug, 2 closed, 3 scared, 4 angry (draws its own brow: set brows 4)
           brows 0 neutral, 1 vain, 2 scared, 3 frown, 4 none;  mouth 0 pout, 1 smirk, 2 scream, 3 gritted, 4 oh, 5 flat
           (9 hides any of them)
  hand.R / hand.L: pose 0 open, 1 fist, 2 grip (hollow), 3 flat
  root:    bow 0 in the near hand, 1 slung on his back, 9 none
Rotation signs (degrees, as seen from the camera, + = counter-clockwise): thigh / upper arm + swings forward, shin -
bends the knee, forearm + bends the elbow, spine - leans forward, foot + lifts the toe, head + tips the chin up.
Bone "bow" (child of hand.R, pivot at the grip): its angle is keyed by pose() so the bow keeps a set angle in the
picture (default upright) whatever the arm does.
Actions (posed on 2s, keys sampled on odd frames): zug_side_run 12, zug_side_idle 72, zug_side_climb 24 (loops),
zug_side_slip 12, zug_side_top 24, zug_side_hide 48 (loop).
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
BLEND = HERE / "zug-side-cutout.blend"
META = json.loads((PIECES / "pieces.json").read_text())
CHAR = "zug"
S = 0.0015

EYES = ["open", "smug", "closed", "scared", "angry"]
BROWS = ["neutral", "vain", "scared", "frown"]
MOUTHS = ["pout", "smirk", "scream", "gritted", "oh", "flat"]
HANDS = ["open", "fist", "grip", "flat"]

# draw order, front to back; one step = 0.002 units away from the camera
ORDER = ["hand.R", "bow", "arm.R", "braid", "moustache", "face", "mouth", "head", "compass", "torso", "neck",
         "leg.R", "leg.L", "bow_back", "quiver", "hand.L", "arm.L"]
LAYER = {k: i for i, k in enumerate(ORDER)}
FAR_BACK = (-16, 0)  # far limbs' joints sit this many pixels behind the near ones


def add(a, b):
    return (a[0] + b[0], a[1] + b[1])


def sub(a, b):
    return (a[0] - b[0], a[1] - b[1])


def J(name, key):
    return tuple(META[name][key])


# ---------------------------------------------------------------- layout in rig pixels (y down), origin at the belt
lay = {}
lay["torso"] = sub((0, 0), J("torso", "waist"))
hip = add(lay["torso"], J("torso", "hip"))
shoulder = add(lay["torso"], J("torso", "shoulder"))
neck_base = add(lay["torso"], J("torso", "neck_base"))
head_pivot = add(neck_base, (6, -80))
lay["head"] = sub(head_pivot, J("head", "neck"))
lay["neck"] = sub(add(neck_base, (4, 30)), J("neck", "bottom"))
head_top = add(lay["head"], J("head", "top"))
joint = {}
for s, back in (("R", (0, 0)), ("L", FAR_BACK)):
    sh, hp = add(shoulder, back), add(hip, back)
    lay[f"arm.{s}"] = sub(sh, J("arm", "shoulder"))
    lay[f"leg.{s}"] = sub(hp, J("leg", "hip"))
    elbow, wrist = add(lay[f"arm.{s}"], J("arm", "elbow")), add(lay[f"arm.{s}"], J("arm", "wrist"))
    knee, ankle = add(lay[f"leg.{s}"], J("leg", "knee")), add(lay[f"leg.{s}"], J("leg", "ankle"))
    toe = add(lay[f"leg.{s}"], J("leg", "toe"))
    joint |= {f"shoulder.{s}": sh, f"elbow.{s}": elbow, f"wrist.{s}": wrist, f"fingertip.{s}": add(wrist, (0, 190)),
              f"hip.{s}": hp, f"knee.{s}": knee, f"ankle.{s}": ankle, f"toe.{s}": toe}
ground = add(lay["leg.R"], J("leg", "sole"))[1]
grip = add(joint["wrist.R"], sub(J("hand_fist", "palm"), J("hand_fist", "wrist")))  # bow pivot: in the near fist


def W(pt):
    """Layout pixel -> world, feet on z = 0."""
    return Vector((pt[0] * S, 0.0, -(pt[1] - ground) * S))


# ---------------------------------------------------------------- scene
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.name = "Zug side"
r = scene.render
r.resolution_x, r.resolution_y, r.resolution_percentage = 1920, 1080, 100
r.fps, scene.frame_start, scene.frame_end = 24, 1, 12
r.engine = "BLENDER_EEVEE"
scene.view_settings.view_transform = "Standard"
world = bpy.data.worlds.new("Flat")
world.color = (1, 1, 1)
scene.world = world
rig_coll, parts_coll = bpy.data.collections.new(f"{CHAR} Side Rig"), bpy.data.collections.new(f"{CHAR} Side Parts")
scene.collection.children.link(rig_coll)
scene.collection.children.link(parts_coll)
cam_data = bpy.data.cameras.new("Camera")
cam_data.type = "ORTHO"
cam = bpy.data.objects.new("Camera", cam_data)
cam.rotation_euler = (math.pi / 2, 0, 0)
scene.collection.objects.link(cam)
scene.camera = cam

arm_data = bpy.data.armatures.new("Zug side")
arm = bpy.data.objects.new("Zug_side.rig", arm_data)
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
bone("bow", W(grip), W(add(grip, (0, -300))), "hand.R")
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
bpy.ops.object.mode_set(mode="OBJECT")

# ---------------------------------------------------------------- pieces
SWITCH = {}


def material(img_name):
    mat = bpy.data.materials.get(f"{CHAR}_side_{img_name}")
    if mat:
        return mat
    img = bpy.data.images.load(str(PIECES / f"{img_name}.png"), check_existing=True)
    img.name = f"{CHAR}_side_{img_name}.png"
    img.pack()
    mat = bpy.data.materials.new(f"{CHAR}_side_{img_name}")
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


def piece(name, img_name, offset, bone_name, layer, centre=None, chain=None):
    """A plane showing IMG_NAME with its top-left corner at layout pixel OFFSET, deformed by BONE_NAME.
    CHAIN = [bone0, (joint y, radius), bone1, (joint y, radius), bone2...]: a grid whose weights pass from each bone
    to the next across each joint."""
    w, h = META[img_name]["size"]
    nx, ny = (4, 48) if chain else (1, 1)
    grid = [(i / nx, j / ny) for j in range(ny + 1) for i in range(nx + 1)]
    pts = [(offset[0] + u * w, offset[1] + v * h) for u, v in grid]
    verts = [W(p) for p in pts]
    if chain:  # folded limb: lower end up to 0.001 u nearer the camera, or EEVEE draws black where the grid overlaps itself
        verts = [v + Vector((0, -0.001 * uv[1], 0)) for v, uv in zip(verts, grid)]
    c = sum(verts, Vector()) / len(verts) if centre is None else W(centre)
    faces = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i)
             for j in range(ny) for i in range(nx)]
    name = f"{CHAR}_side.{name}"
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
    ob["layer"] = layer
    parts_coll.objects.link(ob)
    if chain:
        bones, joints = chain[0::2], chain[1::2]
        groups = [ob.vertex_groups.new(name=b) for b in bones]
        for k, (x, y) in enumerate(pts):
            wts = [1.0] + [0.0] * (len(bones) - 1)
            for j, (jy, rad) in enumerate(joints):  # each joint hands the weight over to the next bone
                t = smooth((y - (jy - rad)) / (2 * rad))
                moved = wts[j] * t
                wts[j] -= moved
                wts[j + 1] += moved
            for g, wv in zip(groups, wts):
                g.add([k], wv, "REPLACE")
    else:
        ob.vertex_groups.new(name=bone_name).add(list(range(len(verts))), 1.0, "REPLACE")
    mod = ob.modifiers.new("Armature", "ARMATURE")
    mod.object = arm
    ob.parent = arm
    return ob


piece("torso", "torso", lay["torso"], "spine", "torso")
piece("neck", "neck", lay["neck"], "neck", "neck")
piece("head", "head", lay["head"], "head", "head")
LEGS = {}
for s in "RL":
    far = "_far" if s == "L" else ""
    piece(f"arm.{s}", f"arm{far}", lay[f"arm.{s}"], None, f"arm.{s}",
          chain=[f"upper_arm.{s}", (joint[f"elbow.{s}"][1], 55), f"forearm.{s}"])
    LEGS[s] = piece(f"leg.{s}", f"leg{far}", lay[f"leg.{s}"], None, f"leg.{s}",
                    chain=[f"thigh.{s}", (joint[f"knee.{s}"][1], 130), f"shin.{s}", (joint[f"ankle.{s}"][1], 35),
                           f"foot.{s}"])
    wrist = joint[f"wrist.{s}"]
    for k, state in enumerate(HANDS):
        img = f"hand_{state}{far}"
        ob = piece(f"hand.{s}.{state}", img, sub(wrist, J(img, "wrist")), f"hand.{s}", f"hand.{s}", centre=wrist)
        SWITCH[ob.name] = (f"hand.{s}", "pose", k)

# gear
SWITCH[piece("bow", "bow", sub(grip, J("bow", "grip")), "bow", "bow", centre=grip).name] = ("root", "bow", 0)
back = add(lay["torso"], J("torso", "back"))
bw, bh = META["bow_far"]["size"]
SWITCH[piece("bow_back", "bow_far", sub(back, (bw * 0.55, bh * 0.42)), "spine", "bow_back").name] = ("root", "bow", 1)
qw, qh = META["quiver"]["size"]
piece("quiver", "quiver", sub(back, (qw * 0.62, qh * 0.62)), "spine", "quiver")
belt = add(lay["torso"], J("torso", "belt_front"))
piece("compass", "compass", sub(add(belt, (-40, 10)), J("compass", "top")), "spine", "compass")
hd = lambda key: add(lay["head"], J("head", key))  # noqa: E731
piece("braid", "braid", sub(hd("face_braid"), J("braid", "root")), "head", "braid")
piece("moustache", "moustache", sub(hd("face_moustache"), J("moustache", "anchor")), "head", "moustache")


def face_piece(name, img, spot, prop, value, anchor=None, layer="face"):
    w, h = META[img]["size"]
    at = hd(f"face_{spot}")
    off = sub(at, anchor) if anchor else sub(at, (w / 2, h / 2))
    ob = piece(name, img, off, "head", layer, centre=at)
    SWITCH[ob.name] = ("head", prop, value)
    for v in ob.data.vertices:  # eyes over brows over mouth: coplanar pieces render black where they overlap
        v.co.y += {"eyes": 0.0, "brows": 0.0005, "mouth": 0.0010}[prop]
    ob.data["face_gap"] = True


for k, st in enumerate(EYES):
    face_piece(f"eyes.{st}", f"eyes_{st}", "eye", "eyes", k)
for k, st in enumerate(BROWS):
    face_piece(f"brows.{st}", f"brows_{st}", "brow", "brows", k)
for k, st in enumerate(MOUTHS):
    face_piece(f"mouth.{st}", f"mouth_{st}", "mouth", "mouth", k, anchor=J(f"mouth_{st}", "anchor"), layer="mouth")

for bn, prop, default, hi in (("head", "eyes", 0, 9), ("head", "brows", 0, 9), ("head", "mouth", 0, 9),
                              ("hand.R", "pose", 1, 3), ("hand.L", "pose", 0, 3), ("root", "bow", 0, 9)):
    pb = arm.pose.bones[bn]
    pb[prop] = default
    pb.id_properties_ui(prop).update(min=0, max=hi)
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
LIMB = ("upper_arm", "forearm", "hand", "thigh", "shin", "foot")


def rot(bn, deg, f):
    i, sign = AXIS[bn]
    PB[bn].rotation_euler[i] = math.radians(deg) * sign
    PB[bn].keyframe_insert("rotation_euler", index=i, frame=f)


def move(x, z, f):
    PB["root"].location = PB["root"].bone.matrix_local.to_3x3().inverted() @ Vector((x, 0, z))
    PB["root"].keyframe_insert("location", frame=f)


def ctl(bn, prop, value, f):
    PB[bn][prop] = value
    PB[bn].keyframe_insert(f'["{prop}"]', frame=f)


def face(f, eyes=None, brows=None, mouth=None, near=None, far=None, bow=None):
    for prop, v in (("eyes", eyes), ("brows", brows), ("mouth", mouth)):
        if v is not None:
            ctl("head", prop, v, f)
    if near is not None:
        ctl("hand.R", "pose", near, f)
    if far is not None:
        ctl("hand.L", "pose", far, f)
    if bow is not None:
        ctl("root", "bow", bow, f)


def sole_z():
    """Lowest point of either sole (the bottom row of the leg grids, under the boot), world z."""
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    lo = 1e9
    for ob in LEGS.values():
        ev = ob.evaluated_get(dg)
        me = ev.to_mesh()
        n = len(me.vertices)
        for v in list(me.vertices)[n - 5 + 1:n - 1]:  # bottom row, inner three (the outer corners are empty)
            lo = min(lo, (ev.matrix_world @ v.co).z)
        ev.to_mesh_clear()
    return lo


def pose(f, near, far, spine=0, neck=0, head=0, z=0.0, x=0.0, ground=False, bow=0.0, hips=0.0):
    """NEAR / FAR = (upper arm, forearm, hand, thigh, shin, foot) in degrees. GROUND: z is the height of the lowest
    sole above z = 0 (the root height is solved). BOW: the bow's angle in the picture (0 upright, - leans forward)."""
    for s, angles in (("R", near), ("L", far)):
        for bn, a in zip(LIMB, angles):
            rot(f"{bn}.{s}", a, f)
    rot("hips", hips, f)
    rot("spine", spine, f)
    rot("neck", neck, f)
    rot("head", head, f)
    rot("bow", bow - (hips + spine + near[0] + near[1] + near[2]), f)
    if ground:
        move(x, 0.0, f)
        z = z - sole_z()
    move(x, z, f)


def action(name, end, keys, cyclic=True):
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
    act.use_cyclic = cyclic
    bag = anim_utils.action_get_channelbag_for_slot(act, arm.animation_data.action_slot)
    for fc in bag.fcurves:
        for k in fc.keyframe_points:
            k.interpolation = "CONSTANT" if "][" in fc.data_path else "LINEAR"
        if "][" not in fc.data_path:
            m = fc.modifiers.new("STEPPED")
            m.frame_step, m.frame_offset = 2, 1
        fc.update()
    return act


def mirror(p):
    return p[1], p[0]


# ---- run: 6 drawings held 2 frames. Long, light strides; the near arm carries the bow (elbow bent, small swing).
#        (upper arm, forearm, hand, thigh, shin, foot)
RUN = {
    "contact": (((-8, 88, 0, 48, -8, -8), (45, 70, 0, -38, -60, -20)), 0.0),
    "down": (((0, 92, 0, 26, -45, 18), (12, 80, 0, 18, -95, -5)), 0.0),
    "flight": (((14, 86, 0, -42, -30, -30), (-40, 75, 0, 62, -80, 5)), 0.10),
}


RUN_BOW = -60  # the bow carried low, top limb forward, clear of the face


def run():
    seq = ("contact", "down", "flight")
    f = 1
    for half in (0, 1):
        for key in seq:
            (near, far), lift = RUN[key]
            if half:  # the second step: legs swap, the arms swing the other way (the near arm stays on the bow)
                near, far = (-near[0],) + near[1:3] + far[3:], (-far[0],) + far[1:3] + near[3:]
            pose(f, near, far, spine=-14, neck=6, head=3 if key == "flight" else 0, z=lift, ground=True, bow=RUN_BOW)
            f += 2
    (near, far), lift = RUN["contact"]
    pose(13, near, far, spine=-14, neck=6, z=lift, ground=True, bow=RUN_BOW)
    face(1, eyes=0, brows=3, mouth=0, near=1, far=1, bow=0)


def idle():
    """3 s loop: the bow upright in his near hand, its lower tip by his toe; breath, a dry look, a blink."""
    rest = ((8, 40, 0, 4, 0, 0), (-4, 8, 0, -3, 0, 0))
    up = ((9, 42, 0, 4, 0, 0), (-2, 10, 0, -3, 0, 0))
    for f in (1, 19, 37, 55, 73):
        lift = f in (19, 55)
        pose(f, *(up if lift else rest), spine=1.5 if lift else 0, neck=0, head=-4 if f == 37 else 0,
             z=0.006 if lift else 0, ground=True, bow=-4)
    face(1, eyes=0, brows=0, mouth=0, near=1, far=0, bow=0)
    face(29, eyes=1, brows=1, mouth=1)
    face(41, eyes=2)
    face(45, eyes=1)
    face(53, eyes=0, brows=0, mouth=0)


# ---- climb: rock face on screen right, he faces it. Bow slung on his back. On the spot: the shot slides him up
#      (about 0.35 u per 12 frames).
REACH = ((168, 18, 0, 12, -25, 5), (115, 65, 0, 100, -118, 15))  # near hand high, far knee up, boot in a crack
PULL = ((140, 55, 0, 38, -60, 0), (100, 80, 0, 62, -70, 5))       # pulling and pushing up


def climb():
    seq = ((1, REACH, 0.0), (7, PULL, 0.18), (13, mirror(REACH), 0.0), (19, mirror(PULL), 0.18), (25, REACH, 0.0))
    for f, (near, far), z in seq:
        pose(f, near, far, spine=-10, neck=4, head=10 if f in (1, 13, 25) else 4, z=z, x=0.0)
    face(1, eyes=4, brows=4, mouth=3, near=0, far=1, bow=1)
    face(5, near=1)
    face(13, near=1, far=0)
    face(17, far=1)
    face(25, near=0, far=1)


def slip():
    """12 f: the near boot slips, he drops, catches himself on his near elbow (forearm up the rock, hand flat)."""
    near, far = REACH
    pose(1, near, far, spine=-10, neck=4, head=10, z=0.0)
    pose(3, (172, 12, 0, -8, -6, -25), far, spine=-6, neck=4, head=8, z=-0.06)
    pose(5, (178, 5, 0, -12, -10, -20), (160, 15, 0, 40, -30, -10), spine=-2, neck=8, head=14, z=-0.32)
    pose(7, (70, 105, -10, 25, -45, 0), (135, 40, 0, 10, -25, -10), spine=-16, neck=0, head=6, z=-0.42)
    pose(9, (72, 100, -10, 45, -75, 10), (120, 60, 0, 30, -60, 0), spine=-18, neck=0, head=4, z=-0.40)
    pose(11, (72, 100, -10, 38, -60, 5), (118, 62, 0, 60, -95, 10), spine=-18, neck=2, head=6, z=-0.38)
    pose(12, (72, 100, -10, 38, -60, 5), (118, 62, 0, 60, -95, 10), spine=-18, neck=2, head=6, z=-0.38)
    face(1, eyes=4, brows=4, mouth=3, near=0, far=1, bow=1)
    face(3, eyes=3, brows=2, mouth=4, near=0)
    face(7, near=3, mouth=2)
    face(9, eyes=4, brows=4, mouth=3)


def top():
    """24 f: from his forearms on the lip (lip at z = 0, he ends standing on it): a knee over, up, the bow from his
    back into his hand, a look down."""
    pose(1, (62, 30, 0, 12, -20, -10), (55, 38, 0, 5, -12, -15), spine=-28, neck=6, head=8, z=-1.45, x=-0.30)
    pose(5, (-40, 105, 0, 70, -95, 0), (-30, 95, 0, 8, -20, -15), spine=-30, neck=6, head=6, z=-1.20, x=-0.25)
    pose(9, (-62, 118, 0, 100, -150, 10), (-55, 110, 0, 0, -30, -20), spine=-34, neck=8, head=4, z=-0.95, x=-0.20)
    pose(13, (-20, 60, 0, 105, -125, 25), (10, 40, 0, -25, -70, -10), spine=-30, neck=4, head=0, z=-0.42, x=-0.02)
    pose(17, (175, 70, 0, 20, -20, 5), (-10, 20, 0, -10, -15, 0), spine=-8, neck=2, head=2, z=0.0, x=0.15,
         ground=True)
    pose(19, (110, 70, 0, 8, -5, 0), (-6, 12, 0, -6, -5, 0), spine=-4, neck=0, head=0, z=0.0, x=0.22, ground=True,
         bow=-20)
    pose(21, (10, 45, 0, 6, 0, 0), (-4, 10, 0, -4, 0, 0), spine=-2, neck=-4, head=-8, z=0.0, x=0.25, ground=True,
         bow=-4)
    pose(23, (10, 45, 0, 6, 0, 0), (-4, 10, 0, -4, 0, 0), spine=-8, neck=-14, head=-20, z=0.0, x=0.25, ground=True,
         bow=-4)
    pose(24, (10, 45, 0, 6, 0, 0), (-4, 10, 0, -4, 0, 0), spine=-8, neck=-14, head=-20, z=0.0, x=0.25, ground=True,
         bow=-4)
    face(1, eyes=4, brows=4, mouth=3, near=3, far=3, bow=1)
    face(13, near=1, far=3)
    face(17, eyes=0, brows=0, mouth=5, near=1, far=0)
    face(19, bow=0)
    face(23, eyes=1, brows=1, mouth=0)


def hide():
    """48 f loop: back flat against a wall (cliff on screen left), facing right; bow upright at his side.
    Breath, a peek to the right, back to the wall, a blink."""
    wall = ((-18, 25, 0, 6, -2, 0), (-28, 5, -10, -4, 0, 0))
    breathe = ((-17, 26, 0, 6, -2, 0), (-27, 6, -10, -4, 0, 0))
    peek = ((-10, 35, 0, 8, -4, 0), (-24, 8, -10, -4, 0, 0))
    for f, p, sp, nk, hd_, z in ((1, wall, 4, 3, 6, 0.0), (13, breathe, 6, 3, 7, 0.008), (25, peek, 0, -6, -2, 0.0),
                                 (31, peek, 0, -7, -2, 0.0), (37, wall, 4, 3, 6, 0.0), (49, wall, 4, 3, 6, 0.0)):
        pose(f, *p, spine=sp, neck=nk, head=hd_, z=z, ground=True, bow=0)
    face(1, eyes=3, brows=2, mouth=3, near=1, far=3, bow=0)
    face(19, eyes=2)
    face(21, eyes=3)
    face(25, eyes=0, brows=3, mouth=5)
    face(37, eyes=3, brows=2, mouth=3)
    face(43, eyes=2)
    face(45, eyes=3)


action(f"{CHAR}_side_idle", 72, idle)
action(f"{CHAR}_side_climb", 24, climb)
action(f"{CHAR}_side_slip", 12, slip, cyclic=False)
action(f"{CHAR}_side_top", 24, top, cyclic=False)
action(f"{CHAR}_side_hide", 48, hide)
arm.animation_data.action = action(f"{CHAR}_side_run", 12, run)
scene.frame_set(1)

top_z = W(head_top).z
cam.location = (0.2, -10, 1.15)
cam_data.ortho_scale = 5.9 * 16 / 9  # z -1.8 .. 4.1: room for the climb clips and the bow
adjust.pieces(bpy.data.objects, HERE)  # piece placements saved in the live view
bpy.ops.wm.save_as_mainfile(filepath=str(BLEND), compress=True)
json.dump(AXIS, open(PIECES / "axes.json", "w"))
print("rig built:", len(arm.pose.bones), "bones,", len(parts_coll.objects), "pieces; head top", round(top_z, 3),
      "eye", round(W(add(lay["head"], J("head", "face_eye"))).z, 3))
