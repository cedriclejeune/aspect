"""Build Hilda's PROFILE cutout rig and its clips into hilda-side/hilda-side-cutout.blend.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/hilda-side/build_side_rig.py

Reads hilda-side/pieces/ (from prep_side.py; joints in piece px, y down). She faces screen RIGHT (+X). Same conventions
as ../chadbjorn-side: image planes in the XZ plane, a 2D armature whose bones' local Z points at the camera,
0.0015 units per rig px, feet on z = 0. ".R" = near (her right side, toward the camera), ".L" = far (darker).

The leg is one drawing from hip to toes (bare foot): a grid over thigh, shin and foot.
Extra bone "sling" (child of hand.R, pivot in the fist): pose() keys it so the sling keeps a set angle in the picture
(0 hangs straight down, - trails back) whatever the arm does.

Controls (custom properties, constant keys):
  head:   eyes 0 open, 1 smug, 2 closed, 3 scared, 4 angry (draws its own brow: set brows 4);
          brows 0 neutral, 1 vain, 2 scared, 3 frown, 4 none; mouth 0 pout, 1 smirk, 2 scream, 3 gritted, 4 oh, 5 flat
          (9 hides any of them)
  hand.R / hand.L: pose 0 open, 1 fist, 2 grip, 3 flat;  hand.R: sling 1 shown / 0 hidden
Angles (degrees, seen from the camera, + = counter-clockwise): thigh / upper arm + swings forward, shin - bends the
knee, forearm + bends the elbow, spine - leans forward, foot + lifts the toe, head + tips the chin up.
Actions (posed on 2s, keys on odd frames): hilda_side_run 1-12, hilda_side_idle 1-72, hilda_side_hide 1-48 (loops).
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
BLEND = HERE / "hilda-side-cutout.blend"
META = json.loads((PIECES / "pieces.json").read_text())
P = "hilda_side"  # object / material prefix
S = 0.0015
EYE_Z = 2.024  # the front puppet's eye height (units): the side head is placed to match

EYES = ["open", "smug", "closed", "scared", "angry"]
BROWS = ["neutral", "vain", "scared", "frown"]
MOUTHS = ["pout", "smirk", "scream", "gritted", "oh", "flat"]
HANDS = ["open", "fist", "grip", "flat"]

# draw order, front (low) to back (high); one step = 0.002 units away from the camera
LAYER = {"arm.R": 0, "hand.R": 1, "sling": 2,  # hands behind their sleeves
         "face": 3, "braid.R": 4, "head": 5, "pouch": 6, "hip_axe": 7,
         "torso": 8, "neck": 9, "leg.R": 10, "leg.L": 11, "braid.L": 12, "pan": 13, "pack": 14,
         "arm.L": 15, "hand.L": 16}  # the far arm behind the pack (2026-12-02)
FAR_BACK = (-16, 0)  # far limbs' joints sit this many px behind the near ones


def add(a, b):
    return (a[0] + b[0], a[1] + b[1])


def sub(a, b):
    return (a[0] - b[0], a[1] - b[1])


def J(name, key):
    return tuple(META[name][key])


# ---------------------------------------------------------------- layout in rig px (y down), origin at the waist
lay = {"torso": sub((0, 0), J("torso", "waist"))}
hip = add(lay["torso"], J("torso", "hip"))
shoulder = add(lay["torso"], J("torso", "shoulder"))
neck_base = add(lay["torso"], J("torso", "neck_base"))
joint = {}
for s, back in (("R", (0, 0)), ("L", FAR_BACK)):
    sh, hp = add(shoulder, back), add(hip, back)
    lay[f"arm.{s}"] = sub(sh, J("arm", "shoulder"))
    lay[f"leg.{s}"] = sub(hp, J("leg", "hip"))
    wrist = add(lay[f"arm.{s}"], J("arm", "wrist"))
    joint |= {f"shoulder.{s}": sh, f"elbow.{s}": add(lay[f"arm.{s}"], J("arm", "elbow")), f"wrist.{s}": wrist,
              f"fingertip.{s}": add(wrist, sub(J("hand_open", "tip"), J("hand_open", "wrist"))),
              f"hip.{s}": hp, f"knee.{s}": add(lay[f"leg.{s}"], J("leg", "knee")),
              f"ankle.{s}": add(lay[f"leg.{s}"], J("leg", "ankle")), f"toe.{s}": add(lay[f"leg.{s}"], J("leg", "toe"))}
ground = add(lay["leg.R"], J("leg", "sole"))[1]
# head: its eye at the front puppet's eye height, its neck point straight above the torso's neck base
eye_y = ground - EYE_Z / S
head_pivot = (neck_base[0], eye_y + J("head", "neck")[1] - J("head", "face_eye")[1])
lay["head"] = sub(head_pivot, J("head", "neck"))
lay["neck"] = sub(add(neck_base, (0, 40)), J("neck", "bottom"))
head_top = add(lay["head"], J("head", "top"))
# gear
lay["pack"] = sub(add(lay["torso"], J("torso", "back")), J("pack", "back"))
lay["pan"] = sub(add(lay["pack"], J("pack", "hook")), J("pan", "hook"))
braid_at = add(lay["head"], J("head", "braid"))
lay["braid.R"] = sub(braid_at, J("braid", "top"))
lay["braid.L"] = sub(add(braid_at, (-30, -10)), J("braid_far", "top"))
lay["pouch"] = sub(add(lay["torso"], J("torso", "pouch")), J("pouch", "top"))
lay["hip_axe"] = sub(add(lay["torso"], J("torso", "axe")), J("hip_axe", "top"))
fist_c = add(joint["wrist.R"], tuple(0.55 * (t - w) for t, w in zip(J("hand_fist", "tip"), J("hand_fist", "wrist"))))
lay["sling"] = sub(fist_c, J("sling", "top"))


def W(pt):
    """Layout pixel -> world, feet on z = 0."""
    return Vector((pt[0] * S, 0.0, -(pt[1] - ground) * S))


# ---------------------------------------------------------------- scene
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.name = "Hilda side"
r = scene.render
r.resolution_x, r.resolution_y, r.resolution_percentage = 1920, 1080, 100
r.fps, scene.frame_start, scene.frame_end = 24, 1, 12
r.engine = "BLENDER_EEVEE"
scene.view_settings.view_transform = "Standard"
world = bpy.data.worlds.new("Flat")
world.color = (1, 1, 1)
scene.world = world
rig_coll, parts_coll = bpy.data.collections.new("Hilda Side Rig"), bpy.data.collections.new("Hilda Side Parts")
scene.collection.children.link(rig_coll)
scene.collection.children.link(parts_coll)
cam_data = bpy.data.cameras.new("Camera")
cam_data.type = "ORTHO"
cam = bpy.data.objects.new("Camera", cam_data)
cam.rotation_euler = (math.pi / 2, 0, 0)
scene.collection.objects.link(cam)
scene.camera = cam

arm_data = bpy.data.armatures.new("Hilda side")
arm = bpy.data.objects.new("Hilda_side.rig", arm_data)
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
bone("sling", W(fist_c), W(add(fist_c, (0, 300))), "hand.R")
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


def piece(name, img_name, offset, bone_name, layer, centre=None, chain=None):
    """IMG_NAME with its top-left at layout px OFFSET, rigid on BONE_NAME, or a grid deformed by
    CHAIN = [bone0, (joint y, radius), bone1, ...] (the weight passes from each bone to the next across each joint)."""
    w, h = META[img_name]["size"]
    nx, ny = (4, 48) if chain else (1, 1)
    grid = [(i / nx, k / ny) for k in range(ny + 1) for i in range(nx + 1)]
    pts = [(offset[0] + u * w, offset[1] + v * h) for u, v in grid]
    verts = [W(p) for p in pts]
    if chain:  # folded limb: the lower end up to 0.001 u nearer the camera, or EEVEE draws black where it overlaps
        verts = [v + Vector((0, -0.001 * uv[1], 0)) for v, uv in zip(verts, grid)]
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
    if chain:
        bones, joints = chain[0::2], chain[1::2]
        groups = [ob.vertex_groups.new(name=b) for b in bones]
        for k, (x, y) in enumerate(pts):
            wts = [1.0] + [0.0] * (len(bones) - 1)
            for jn, (jy, rad) in enumerate(joints):
                t = smooth((y - (jy - rad)) / (2 * rad))
                moved = wts[jn] * t
                wts[jn] -= moved
                wts[jn + 1] += moved
            for g, wv in zip(groups, wts):
                g.add([k], wv, "REPLACE")
    else:
        ob.vertex_groups.new(name=bone_name).add(list(range(len(verts))), 1.0, "REPLACE")
    mod = ob.modifiers.new("Armature", "ARMATURE")
    mod.object = arm
    ob.parent = arm
    return ob


piece("pack", "pack", lay["pack"], "spine", "pack")
piece("pan", "pan", lay["pan"], "spine", "pan")
piece("torso", "torso", lay["torso"], "spine", "torso")
piece("pouch", "pouch", lay["pouch"], "hips", "pouch")
piece("hip_axe", "hip_axe", lay["hip_axe"], "hips", "hip_axe")
piece("neck", "neck", lay["neck"], "neck", "neck")
piece("head", "head", lay["head"], "head", "head")
piece("braid.R", "braid", lay["braid.R"], "head", "braid.R")
piece("braid.L", "braid_far", lay["braid.L"], "head", "braid.L")
SWITCH[piece("sling", "sling", lay["sling"], "sling", "sling", centre=fist_c).name] = ("hand.R", "sling", 1)
for s in "RL":
    far = "_far" if s == "L" else ""
    piece(f"arm.{s}", f"arm{far}", lay[f"arm.{s}"], None, f"arm.{s}",
          chain=[f"upper_arm.{s}", (joint[f"elbow.{s}"][1], 55), f"forearm.{s}"])
    piece(f"leg.{s}", f"leg{far}", lay[f"leg.{s}"], None, f"leg.{s}",
          chain=[f"thigh.{s}", (joint[f"knee.{s}"][1], 80), f"shin.{s}", (joint[f"ankle.{s}"][1], 25), f"foot.{s}"])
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

for bn, prop, default, hi in (("head", "eyes", 0, 9), ("head", "brows", 0, 9), ("head", "mouth", 0, 9),
                              ("hand.R", "pose", 1, 3), ("hand.L", "pose", 0, 3), ("hand.R", "sling", 1, 1)):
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


def keyrot(bn, f):
    PB[bn].keyframe_insert("rotation_euler", index=AXIS[bn][0], frame=f)


def setloc(bn, x, z):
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


def sole_z():
    """Lowest point of the two legs now (world z): the leg grid's bottom corners stand for the sole."""
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    lo = 1e9
    for s in "RL":
        ob = bpy.data.objects[f"{P}.leg.{s}"].evaluated_get(dg)
        me = ob.to_mesh()
        lo = min(lo, min((ob.matrix_world @ v.co).z for v in me.vertices))
        ob.to_mesh_clear()
    return lo


def pose(f, near, far, spine=0, neck=0, head=0, sling=0.0, lift=0.0, x=0.0):
    """NEAR / FAR = (upper arm, forearm, hand, thigh, shin, foot). The lowest sole lands LIFT above z = 0.
    SLING: the sling's angle in the picture (0 hangs straight down, - trails back)."""
    for s, angles in (("R", near), ("L", far)):
        for bn, a in zip(LIMBS, angles):
            setrot(f"{bn}.{s}", a)
    setrot("spine", spine)
    setrot("neck", neck)
    setrot("head", head)
    setrot("sling", sling - (spine + near[0] + near[1] + near[2]))
    setloc("root", x, 0)
    setloc("root", x, -sole_z() + lift)
    for bn in ("spine", "neck", "head", "sling") + tuple(f"{b}.{s}" for b in LIMBS for s in "RL"):
        keyrot(bn, f)
    PB["root"].keyframe_insert("location", frame=f)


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
        const = "][" in fc.data_path
        for k in fc.keyframe_points:
            k.interpolation = "CONSTANT" if const else "LINEAR"
        if not const:
            m = fc.modifiers.new("STEPPED")
            m.frame_step, m.frame_offset = 2, 1
        fc.update()
    return act


# ---------------------------------------------------------------- run: short quick steps, leaning forward
# near arm: the sling in the fist, elbow bent, small pump (upper, fore, hand). The far arm swings against the far leg
# (far_arm): forward while that leg trails, back behind the pack while it reaches forward
SLING_ARM = [(25, 75, -10), (32, 70, -10), (18, 80, -10)]


def far_arm(thigh):
    """Far arm (upper, fore, hand) for the far thigh's angle: the upper arm opposite the thigh, the elbow bent more
    when the arm is forward."""
    up = max(-50, min(55, -2.0 * thigh))  # forward far enough for the fist to show past her chest
    return (up, 40 + 0.6 * max(up, 0), 0)
LEGS = {"contact": ((32, -12, -10), (-26, -55, -15)),   # near heel lands, far leg trailing
        "down": ((14, -45, 25), (22, -80, -5)),          # near knee takes the weight, far knee swinging through
        "flight": ((-26, -22, -25), (40, -70, 5))}       # pushed off, far knee forward
LIFT = {"contact": 0.0, "down": 0.0, "flight": 0.04}
SLING_SWING = {"contact": -25, "down": -15, "flight": -35}


def run():
    seq = [("contact", 0), ("down", 0), ("flight", 0), ("contact", 1), ("down", 1), ("flight", 1), ("contact", 0)]
    for k, (key, swap) in enumerate(seq):
        nl, fl = LEGS[key][::-1] if swap else LEGS[key]
        pose(1 + 2 * k, SLING_ARM[k % 3] + nl, far_arm(fl[0]) + fl, spine=-18 if key != "flight" else -15,
             neck=6, head=4 if key == "down" else 2, sling=SLING_SWING[key], lift=LIFT[key])
    face(1, eyes=4, brows=4, mouth=3, near=1, far=1)  # far hand a fist: it swings now
    face(7, mouth=2)
    ctl("hand.R", "sling", 1, 1)


def idle():
    """3 s loop: the sling hanging from her near fist, the far hand on the pack strap; breathes, a blink, a grin."""
    for f in (1, 19, 37, 55, 73):
        up = f in (19, 55)
        pose(f, (4 + up, 10, 0, 2, -2, 0), (-12, 20 + 3 * up, 0, -3, -1, 0), spine=1.5 * up, head=1.5 * up,
             sling=-2 if up else 0, lift=0.005 * up)
    face(1, eyes=0, brows=0, mouth=0, near=1, far=0)
    face(25, mouth=1, eyes=1, brows=1)
    face(41, eyes=2)
    face(45, eyes=1)
    face(53, mouth=0, eyes=0, brows=0)
    ctl("hand.R", "sling", 1, 1)


def hide():
    """2 s loop: flat against a wall at her back (screen left: the pack touches it), the sling clutched to her chest,
    the far hand pressed flat back on the wall; quick breaths, a scared glance up, a gulp."""
    for f, ph in ((1, 0), (13, 1), (25, 0), (37, 1), (49, 0)):
        pose(f, (10 + 2 * ph, 115, -20, 1, 0, 0), (-25, 5, 15, -1, 0, 0), spine=3 + 1.2 * ph, neck=0,
             head=6 if f in (13, 25) else 1, sling=-5, lift=0.004 * ph)
    face(1, eyes=3, brows=2, mouth=5, near=1, far=3)
    face(13, eyes=3, mouth=4)
    face(21, eyes=2)
    face(23, eyes=3)
    face(33, mouth=3)
    face(41, mouth=5)
    ctl("hand.R", "sling", 1, 1)


action("hilda_side_idle", 72, idle)
action("hilda_side_hide", 48, hide)
arm.animation_data.action = action("hilda_side_run", 12, run)
scene.frame_set(1)

top = max(W(head_top).z, W(lay["pack"]).z)
cam.location = (0.0, -10, top * 0.5)
cam_data.ortho_scale = top * 1.25 * 16 / 9

adjust.pieces(bpy.data.objects, HERE)  # piece placements saved in the live view
bpy.ops.wm.save_as_mainfile(filepath=str(BLEND), compress=True)
json.dump(AXIS, open(PIECES / "axes.json", "w"))
print("rig built:", len(arm.pose.bones), "bones,", len(parts_coll.objects), "pieces; head top", round(W(head_top).z, 3),
      "pack top", round(W(lay["pack"]).z, 3), "eye", round(W(add(lay["head"], J("head", "face_eye"))).z, 3),
      "shoulder", round(W(shoulder).z, 3), "hip", round(W(hip).z, 3))
