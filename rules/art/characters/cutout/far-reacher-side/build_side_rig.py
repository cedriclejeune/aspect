"""Build Far Reacher's PROFILE cutout rig and its clips into far-reacher-side/far-reacher-side-cutout.blend.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/far-reacher-side/build_side_rig.py

Reads far-reacher-side/pieces/ (from prep_side.py). He faces screen RIGHT (+X). Same conventions as
../chadbjorn-side/build_side_rig.py: image planes in the XZ plane, a 2D armature whose bones turn only about the view
axis, 0.0015 Blender units per rig pixel, feet on z = 0. ".R" bones = near limbs (toward the camera), ".L" = far limbs.

Extra bones: "cloak" and "cloak_tip" (the pelt down his back, a weighted grid across the two, so it bends as it
flutters; parent spine). The sword is a piece on hand.R (rest: blade at right angles to the hand, point forward), with
a "sword" control on hand.R (1 shown, 0 hidden). The far hand is posed onto the grip by a small 2D IK in this script.

Controls (custom properties, keyed with constant steps), same numbers as the front rig:
  head bone:   eyes  0 open, 1 smug, 2 closed, 3 scared, 4 angry (angry draws its own brow: set brows to 4)
               brows 0 neutral, 1 vain, 2 scared, 3 frown, 4 none
               mouth 0 pout, 1 smirk, 2 scream, 3 gritted, 4 oh, 5 flat      (9 on any of them hides it)
  hand.R / hand.L:  pose 0 open, 1 fist, 2 grip (hole faces the camera), 3 flat, 4 backfist (back of the fist, no fingers), 5 inside (palm side: curled fingers, thumb across);  hand.R: sword 1 / 0
Rotation signs (degrees, seen from the camera): + = counter-clockwise. Facing right: thigh/upper arm + swings forward,
shin - bends the knee, forearm + bends the elbow, spine - leans forward, foot + lifts the toe, head + chin up,
cloak - swings the hem back (streams behind him).
Actions: far-reacher_side_run (12 f), far-reacher_side_idle (72 f), far-reacher_side_hide (48 f),
far-reacher_side_greatsword_run (12 f: the run, both hands on the greatsword). Posed on 2s, played
on 1s: the code keys the odd frames and the even frames are in-betweens (STEP).
"""
import json
import math
from pathlib import Path

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
__import__("sys").path.insert(0, str(HERE.parent))
import adjust  # noqa: E402  hand adjustments from the live view (live.py): HERE/adjust.json
import jiggle  # noqa: E402  follow-through for the dangling pieces
PIECES = HERE / "pieces"
BLEND = HERE / "far-reacher-side-cutout.blend"
META = json.loads((PIECES / "pieces.json").read_text())
META["greatsword"] = json.loads((HERE / "greatsword.json").read_text())  # make_greatsword.py
CHAR, NAME = "far-reacher", "FarReacher"
S = 0.0015

EYES = ["open", "smug", "closed", "scared", "angry"]
BROWS = ["neutral", "vain", "scared", "frown"]
MOUTHS = ["pout", "smirk", "scream", "gritted", "oh", "flat"]
HANDS = ["open", "fist", "grip", "flat", "backfist", "inside"]

# draw order, front (low) to back (high); one step = 0.002 units away from the camera
ORDER = ["cuff.R", "hand.R", "sword", "mantle", "arm.R", "hood", "face", "head", "skulls", "torso", "boot.R", "leg.R", "flap",
         "boot.L", "leg.L", "hand.L", "arm.L", "cloak"]
LAYER = {k: i for i, k in enumerate(ORDER)}
LAYER["greatsword"] = LAYER["torso"] - 0.5  # held straight up: behind the head and hood, over the chest
ADJ = adjust.load(HERE)["pieces"]
FAR_BACK = (-16, 0)
LEG_DOWN = 25  # rig px: the legs hang this much lower under the belt than the torso sheet's hip point


def add(a, b):
    return (a[0] + b[0], a[1] + b[1])


def sub(a, b):
    return (a[0] - b[0], a[1] - b[1])


def J(name, key):
    return tuple(META[name][key])


# ---------------------------------------------------------------- layout in rig pixels (y down), origin at the torso
lay = {"torso": (0, 0)}
hip = J("torso", "hip")
shoulder = J("torso", "shoulder")
neck_base = J("torso", "neck_base")
lay["head"] = sub(add(neck_base, (5, 40)), J("head", "neck_base"))
head_pivot = add(lay["head"], J("head", "neck"))
brow = add(lay["head"], J("head", "face_brow"))
lay["hood"] = sub(add(brow, (-30, -42)), J("hood", "anchor"))
head_top = add(lay["hood"], J("hood", "top"))
CLOAK_UP = 30  # rig px: the pelt sits this much higher, closing the sky gap between the hood and the mantle
lay["cloak"] = sub(sub(J("torso", "cloak"), (0, CLOAK_UP)), J("cloak", "top"))
cloak_top, cloak_mid = J("torso", "cloak"), add(lay["cloak"], J("cloak", "mid"))
cloak_bot = (cloak_top[0], lay["cloak"][1] + META["cloak"]["size"][1])
lay["skulls"] = sub(J("torso", "skulls"), J("skulls", "hang"))
lay["flap"] = sub(J("torso", "flap"), J("flap", "hang"))
joint = {}
for s, back in (("R", (0, 0)), ("L", FAR_BACK)):
    sh, hp = add(shoulder, back), add(add(hip, back), (0, LEG_DOWN))
    lay[f"arm.{s}"] = sub(sh, J("arm", "shoulder"))
    lay[f"leg.{s}"] = sub(hp, J("leg", "hip"))
    elbow, wrist = add(lay[f"arm.{s}"], J("arm", "elbow")), add(lay[f"arm.{s}"], J("arm", "wrist"))
    knee, ankle = add(lay[f"leg.{s}"], J("leg", "knee")), add(lay[f"leg.{s}"], J("leg", "ankle"))
    lay[f"boot.{s}"] = sub(ankle, J("boot", "ankle"))
    toe = add(lay[f"boot.{s}"], J("boot", "toe"))
    joint |= {f"shoulder.{s}": sh, f"elbow.{s}": elbow, f"wrist.{s}": wrist, f"fingertip.{s}": add(wrist, (0, 200)),
              f"hip.{s}": hp, f"knee.{s}": knee, f"ankle.{s}": ankle, f"toe.{s}": toe,
              f"heel_sole.{s}": add(lay[f"boot.{s}"], J("boot", "heel")),
              f"toe_sole.{s}": add(lay[f"boot.{s}"], J("boot", "toe_sole")),
              f"grip.{s}": add(wrist, sub(J("hand_fist", "grip"), J("hand_fist", "wrist")))}
lay["sword"] = sub(joint["grip.R"], J("sword", "grip"))


def placed_grip(s, hand):
    """The fist's grip at rest where adjust.json really puts the drawing (layout px): HAND.* pieces are nudged."""
    wr = joint[f"wrist.{s}"]
    gx, gy = sub(J(f"hand_{hand}", "grip"), J(f"hand_{hand}", "wrist"))
    d = ADJ.get(f"{CHAR}_side.hand.{s}.{hand}", {})
    a = math.radians(d.get("rot", 0))
    return (wr[0] + gx * math.cos(a) + gy * math.sin(a) + d.get("x", 0) / S,
            wr[1] - gx * math.sin(a) + gy * math.cos(a) - d.get("z", 0) / S)


joint |= {"grip2.R": placed_grip("R", "fist"), "grip2.L": placed_grip("L", "inside")}
lay["greatsword"] = sub(joint["grip2.R"], J("greatsword", "grip"))
ground = add(lay["boot.R"], J("boot", "sole"))[1]


def W(pt):
    """Layout pixel -> world, feet on z = 0."""
    return Vector((pt[0] * S, 0.0, -(pt[1] - ground) * S))


def W2(pt):
    v = W(pt)
    return (v.x, v.z)


# ---------------------------------------------------------------- scene
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.name = "Far Reacher side"
r = scene.render
r.resolution_x, r.resolution_y, r.resolution_percentage = 1920, 1080, 100
r.fps, scene.frame_start, scene.frame_end = 24, 1, 12
r.engine = "BLENDER_EEVEE"
scene.view_settings.view_transform = "Standard"
world = bpy.data.worlds.new("Flat")
world.color = (1, 1, 1)
scene.world = world
rig_coll = bpy.data.collections.new(f"{CHAR} Side Rig")
parts_coll = bpy.data.collections.new(f"{CHAR} Side Parts")
scene.collection.children.link(rig_coll)
scene.collection.children.link(parts_coll)
cam_data = bpy.data.cameras.new("Camera")
cam_data.type = "ORTHO"
cam = bpy.data.objects.new("Camera", cam_data)
cam.rotation_euler = (math.pi / 2, 0, 0)
scene.collection.objects.link(cam)
scene.camera = cam

arm_data = bpy.data.armatures.new(f"{NAME} side")
arm = bpy.data.objects.new(f"{NAME}_side.rig", arm_data)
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
bone("cloak", W(cloak_top), W(cloak_mid), "spine")
bone("cloak_tip", W(cloak_mid), W(cloak_bot), "cloak", True)
# dangling pieces: each hangs from its own bone on the hips, pivoting where it hangs from the belt (jiggle.py swings it)
for dang in ("skulls", "flap"):
    hang = J("torso", dang)
    bone(dang, W(hang), W((hang[0], lay[dang][1] + META[dang]["size"][1])), "hips")
for s in "RL":
    bone(f"upper_arm.{s}", W(joint[f"shoulder.{s}"]), W(joint[f"elbow.{s}"]), "spine")
    bone(f"forearm.{s}", W(joint[f"elbow.{s}"]), W(joint[f"wrist.{s}"]), f"upper_arm.{s}", True)
    bone(f"hand.{s}", W(joint[f"wrist.{s}"]), W(joint[f"fingertip.{s}"]), f"forearm.{s}", True)
    bone(f"thigh.{s}", W(joint[f"hip.{s}"]), W(joint[f"knee.{s}"]), "hips")
    bone(f"shin.{s}", W(joint[f"knee.{s}"]), W(joint[f"ankle.{s}"]), f"thigh.{s}", True)
    bone(f"foot.{s}", W(joint[f"ankle.{s}"]), W(joint[f"toe.{s}"]), f"shin.{s}", True)
bone("greatsword", W(joint["grip2.R"]), W(add(joint["grip2.R"], (300, 0))), "hand.R")  # turns in the near fist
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
    mname = f"{CHAR}_side_{img_name}"
    mat = bpy.data.materials.get(mname)
    if mat:
        return mat
    folder = HERE if img_name == "greatsword" else PIECES
    img = bpy.data.images.load(str(folder / f"{img_name}.png"), check_existing=True)
    img.name = f"{CHAR}_side_{img_name}.png"
    img.pack()
    mat = bpy.data.materials.new(mname)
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


BLEND_R = 55
BLEND_R_KNEE = 140
BLEND_R_CLOAK = 300
BLEND_R_HIP = 30  # px each side of the hip joint: above it the trouser top stays with the hips
BLEND_R_WAIST = 30  # px each side of the waist; the belt (from about 35 px below) follows the hips only


def smooth(t):
    t = min(max(t, 0.0), 1.0)
    return t * t * (3 - 2 * t)


def piece(name, img_name, offset, bone_name, layer, centre=None, blend=None, radius=BLEND_R, pin=None):
    """PIN = (bone, y, radius): the part of a blended piece above layout row Y stays on BONE (a trouser leg's
    waistband on the hips), fading into the blend's upper bone over RADIUS px each side."""
    w, h = META[img_name]["size"]
    nx, ny = (4, 32) if blend else (1, 1)
    grid = [(i / nx, j / ny) for j in range(ny + 1) for i in range(nx + 1)]
    pts = [(offset[0] + u * w, offset[1] + v * h) for u, v in grid]
    verts = [W(p) for p in pts]
    if blend:  # folded limb: lower part 0.001 u nearer the camera, or EEVEE draws black where the grid overlaps itself
        verts = [v + Vector((0, -0.001 * smooth((p[1] - (blend[2] - radius)) / (2 * radius)), 0)) for v, p in zip(verts, pts)]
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
    parts_coll.objects.link(ob)
    if blend:
        upper, lower, jy = blend
        gu, gl = ob.vertex_groups.new(name=upper), ob.vertex_groups.new(name=lower)
        gp = ob.vertex_groups.new(name=pin[0]) if pin else None
        for k, (x, y) in enumerate(pts):
            t = smooth((y - (jy - radius)) / (2 * radius))
            tp = smooth((y - (pin[1] - pin[2])) / (2 * pin[2])) if pin else 1.0
            gu.add([k], tp * (1 - t), "REPLACE")
            gl.add([k], tp * t, "REPLACE")
            if gp:
                gp.add([k], 1 - tp, "REPLACE")
    else:
        ob.vertex_groups.new(name=bone_name).add(list(range(len(verts))), 1.0, "REPLACE")
    mod = ob.modifiers.new("Armature", "ARMATURE")
    mod.object = arm
    ob.parent = arm
    return ob


# the torso bends at the waist, above the belt: the chest leans with the spine, the belt stays with the hips
piece("torso", "torso", lay["torso"], None, "torso", blend=("spine", "hips", add(lay["torso"], J("torso", "waist"))[1]),
      radius=BLEND_R_WAIST)
piece("head", "head", lay["head"], "head", "head")
piece("hood", "hood", lay["hood"], "head", "hood")
piece("cloak", "cloak", lay["cloak"], None, "cloak", blend=("cloak", "cloak_tip", cloak_mid[1]), radius=BLEND_R_CLOAK)
piece("mantle", "mantle", lay["cloak"], "cloak", "mantle")
piece("skulls", "skulls", lay["skulls"], "skulls", "skulls")
piece("flap", "flap", lay["flap"], "flap", "flap")
ob = piece("sword", "sword", lay["sword"], "hand.R", "sword", centre=joint["grip.R"])
SWITCH[ob.name] = ("hand.R", "sword", 1)
ob = piece("greatsword_up", "greatsword", lay["greatsword"], "greatsword", "greatsword", centre=joint["grip2.R"])
SWITCH[ob.name] = ("hand.R", "sword", 2)
for s in "RL":
    far = "_far" if s == "L" else ""
    piece(f"arm.{s}", f"arm{far}", lay[f"arm.{s}"], None, f"arm.{s}",
          blend=(f"upper_arm.{s}", f"forearm.{s}", joint[f"elbow.{s}"][1]))
    if s == "R":  # the sleeve end again, over the hand: the arm itself stays under the sword
        piece("cuff.R", "cuff", lay["arm.R"], None, "cuff.R", blend=("upper_arm.R", "forearm.R", joint["elbow.R"][1]))
    piece(f"leg.{s}", f"leg{far}", lay[f"leg.{s}"], None, f"leg.{s}",
          blend=(f"thigh.{s}", f"shin.{s}", joint[f"knee.{s}"][1]), radius=BLEND_R_KNEE,
          pin=("hips", joint[f"hip.{s}"][1], BLEND_R_HIP))  # the waistband stays under the belt, the leg swings below
    piece(f"boot.{s}", f"boot{far}", lay[f"boot.{s}"], f"foot.{s}", f"boot.{s}")
    wrist = joint[f"wrist.{s}"]
    for k, state in enumerate(HANDS):
        img = f"hand_{state}{far}"
        ob = piece(f"hand.{s}.{state}", img, sub(wrist, J(img, "wrist")), f"hand.{s}", f"hand.{s}", centre=wrist)
        SWITCH[ob.name] = (f"hand.{s}", "pose", k)


def face_piece(name, img, spot, prop, value, anchor=None, at=None):
    w, h = META[img]["size"]
    at = at or add(lay["head"], J("head", f"face_{spot}"))
    off = sub(at, anchor) if anchor else sub(at, (w / 2, h / 2))
    ob = piece(name, img, off, "head", "face", centre=at)
    SWITCH[ob.name] = ("head", prop, value)
    for v in ob.data.vertices:  # eyes over brows over mouth: coplanar pieces render black where they overlap
        v.co.y += {"eyes": 0.0, "brows": 0.0005, "mouth": 0.0010}[prop]
    ob.data["face_gap"] = True


nose = add(lay["head"], J("head", "nose"))
MOUTH_UP = (0.4, -68.8)  # rig px: where the gritted mouth was placed by hand (adjust.json), for "flat"
for k, st in enumerate(EYES):
    face_piece(f"eyes.{st}", f"eyes_{st}", "eye", "eyes", k)
for k, st in enumerate(BROWS):
    face_piece(f"brows.{st}", f"brows_{st}", "brow", "brows", k)
for k, st in enumerate(MOUTHS):
    face_piece(f"mouth.{st}", f"mouth_{st}", None, "mouth", k, anchor=J(f"mouth_{st}", "anchor"), at=add(nose, MOUTH_UP) if st == "flat" else nose)

for bn, prop, default, hi in (("head", "eyes", 0, 9), ("head", "brows", 0, 9), ("head", "mouth", 0, 9),
                              ("hand.R", "pose", 1, 5), ("hand.L", "pose", 1, 5), ("hand.R", "sword", 1, 2)):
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

# ---------------------------------------------------------------- 2D kinematics (world x, z; degrees, + = CCW)


def rot2(v, deg):
    c, s_ = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    return (v[0] * c - v[1] * s_, v[0] * s_ + v[1] * c)


def vsub(a, b):
    return (a[0] - b[0], a[1] - b[1])


def vadd(a, b):
    return (a[0] + b[0], a[1] + b[1])


HIP_W = W2(hip)


def arm_fk(s, spine, ua, fa, hd, x=0.0, z=0.0):
    """World points of side S's arm: (shoulder, elbow, wrist, grip, total hand angle)."""
    base = vadd(HIP_W, (x, z))
    sh = vadd(base, rot2(vsub(W2(joint[f"shoulder.{s}"]), HIP_W), spine))
    el = vadd(sh, rot2(vsub(W2(joint[f"elbow.{s}"]), W2(joint[f"shoulder.{s}"])), spine + ua))
    wr = vadd(el, rot2(vsub(W2(joint[f"wrist.{s}"]), W2(joint[f"elbow.{s}"])), spine + ua + fa))
    gr = vadd(wr, rot2(vsub(W2(joint[f"grip.{s}"]), W2(joint[f"wrist.{s}"])), spine + ua + fa + hd))
    return sh, el, wr, gr, spine + ua + fa + hd


def arm_ik(s, spine, grip_target, total, x=0.0, z=0.0, grip="grip"):
    """Angles (ua, fa, hd) that put side S's fist grip on GRIP_TARGET with the hand at TOTAL degrees (elbow down/back)."""
    wr_t = vsub(grip_target, rot2(vsub(W2(joint[f"{grip}.{s}"]), W2(joint[f"wrist.{s}"])), total))
    sh = arm_fk(s, spine, 0, 0, 0, x, z)[0]
    a_rest = vsub(W2(joint[f"elbow.{s}"]), W2(joint[f"shoulder.{s}"]))
    b_rest = vsub(W2(joint[f"wrist.{s}"]), W2(joint[f"elbow.{s}"]))
    l1, l2 = math.hypot(*a_rest), math.hypot(*b_rest)
    d = vsub(wr_t, sh)
    dist = min(math.hypot(*d), l1 + l2 - 1e-4)
    ang_d = math.degrees(math.atan2(d[1], d[0]))
    cos_a = (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist)
    alpha = math.degrees(math.acos(max(-1, min(1, cos_a))))
    up_dir = ang_d - alpha  # elbow below the shoulder-wrist line (bends forward like a real elbow, facing right)
    elbow = vadd(sh, (l1 * math.cos(math.radians(up_dir)), l1 * math.sin(math.radians(up_dir))))
    fo_dir = math.degrees(math.atan2(wr_t[1] - elbow[1], wr_t[0] - elbow[0]))
    rest_a = math.degrees(math.atan2(a_rest[1], a_rest[0]))
    rest_b = math.degrees(math.atan2(b_rest[1], b_rest[0]))
    ua = up_dir - rest_a - spine
    fa = fo_dir - rest_b - (spine + ua)
    hd = total - spine - ua - fa
    return [((v + 180) % 360) - 180 for v in (ua, fa, hd)]


def leg_low(spine_unused, near, far, x=0.0, z=0.0):
    """Lowest sole point z of each leg for the (thigh, shin, foot) angles."""
    out = {}
    for s, (th, sh_, ft) in (("R", near), ("L", far)):
        hp = vadd(W2(joint[f"hip.{s}"]), (x, z))
        kn = vadd(hp, rot2(vsub(W2(joint[f"knee.{s}"]), W2(joint[f"hip.{s}"])), th))
        an = vadd(kn, rot2(vsub(W2(joint[f"ankle.{s}"]), W2(joint[f"knee.{s}"])), th + sh_))
        pts = [vadd(an, rot2(vsub(W2(joint[f"{k}.{s}"]), W2(joint[f"ankle.{s}"])), th + sh_ + ft))
               for k in ("heel_sole", "toe_sole")]
        out[s] = min(p[1] for p in pts)
    return out


# ---------------------------------------------------------------- actions (posed on 2s)
STEP = 1  # 1: every frame a drawing (the even frames in-between the keys), 2: each drawing held 2 frames
from bpy_extras import anim_utils  # noqa: E402

PB = arm.pose.bones
arm.animation_data_create()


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


def face(f, eyes=None, brows=None, mouth=None, hands=None):
    for prop, v in (("eyes", eyes), ("brows", brows), ("mouth", mouth)):
        if v is not None:
            ctl("head", prop, v, f)
    if hands is not None:
        ctl("hand.R", "pose", hands, f)
        ctl("hand.L", "pose", hands, f)


def hold(f, near_arm, sword_total, spine, far_slide=-85, x=0.0, z=0.0):
    """Near arm (upper arm, forearm) set by hand; the near hand turned so the blade points at SWORD_TOTAL degrees
    (0 = forward, 90 = up); the far fist placed on the grip FAR_SLIDE px toward the pommel."""
    ua, fa = near_arm
    hd = sword_total - spine - ua - fa
    gr = arm_fk("R", spine, ua, fa, hd, x, z)[3]
    tgt = vadd(gr, rot2((far_slide * S, 0), sword_total))
    fua, ffa, fhd = arm_ik("L", spine, tgt, sword_total, x, z)
    for bn, a in (("upper_arm.R", ua), ("forearm.R", fa), ("hand.R", hd),
                  ("upper_arm.L", fua), ("forearm.L", ffa), ("hand.L", fhd)):
        rot(bn, a, f)


def legs(f, near, far, z):
    for s, angles in (("R", near), ("L", far)):
        for bn, a in zip(("thigh", "shin", "foot"), angles):
            rot(f"{bn}.{s}", a, f)


def body(f, spine, neck, head, z, x=0.0):
    rot("spine", spine, f)
    rot("neck", neck, f)
    rot("head", head, f)
    move(x, z, f)


def cloak(f, a, b):
    rot("cloak", a, f)
    rot("cloak_tip", b, f)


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
        if "][" not in fc.data_path and STEP > 1:
            m = fc.modifiers.new("STEPPED")
            m.frame_step, m.frame_offset = 2, 1
        fc.update()
    swing = jiggle.jiggle(scene, arm, AXIS, JIGGLE, drag=RUN_DRAG if name.endswith("_run") else 0.0, step=STEP)
    print(name, "swing (deg, most):", swing)
    return act


# follow-through (jiggle.py): length = pivot to the weight, Blender units
RUN_DRAG = 5.0  # the air on the run: the skulls and the flap trail back about 15 degrees and bounce with the stride
JIGGLE = [
    {"bone": "skulls", "length": 0.6 * META["skulls"]["size"][1] * S, "gravity": 1, "stiff": 50, "damp": 7, "bounce": 3.5},
    {"bone": "flap", "length": 0.6 * META["flap"]["size"][1] * S, "gravity": 1, "stiff": 40, "damp": 5, "bounce": 3},
    {"bone": "cloak", "length": (cloak_mid[1] - cloak_top[1]) * S, "gravity": 0, "stiff": 80, "damp": 10, "gain": 0.6},
    {"bone": "cloak_tip", "length": (cloak_bot[1] - cloak_mid[1]) * S, "gravity": 0, "stiff": 60, "damp": 8},
]


# run: long loping strides, low and leaning forward. (thigh, shin, foot) per leg.
CONTACT = ((50, -10, -15), (-42, -70, -10))   # front heel reaches far out, back leg trailing
DOWN = ((22, -70, 40), (40, -128, 10))       # front knee sinks deep under him, back foot tucked up off the ground
FLIGHT = ((-48, -40, -35), (68, -85, 5))      # long float: pushed off, far knee driven high
LEAN = -22


def ground_z(near, far, support, lift=0.0):
    low = leg_low(None, near, far)
    return -low[support] + lift if lift == 0 else -min(low.values()) + lift


RUN_ELBOW, RUN_WRIST = 65, -8  # fixed through the run: the arm swings from the shoulder, wrist and sword ride along
# sword (near) shoulder: back (frame 1) to front (frame 7) and back in equal steps, no hold at either end
RUN_SHOULDER_BACK, RUN_SHOULDER_FRONT = -61.9, 50.0
RUN_SWORD_SWING = (0, 1 / 3, 2 / 3, 1, 2 / 3, 1 / 3, 0)  # fraction of the way to the front, keys 1, 3, ... 13


def run_arms(f, s, spine):
    """Arms swing against the legs from the shoulder only: S = +1 when the near leg is forward (near arm back, far arm
    forward), -1 the reverse. The near (sword) arm takes RUN_SWORD_SWING instead: even steps from min to max. Elbow
    bend and wrist stay fixed, so the sword in the near fist follows the arm."""
    t = RUN_SWORD_SWING[(f - 1) // 2]
    rot("upper_arm.R", RUN_SHOULDER_BACK + t * (RUN_SHOULDER_FRONT - RUN_SHOULDER_BACK), f)
    rot("forearm.R", RUN_ELBOW, f)
    rot("hand.R", RUN_WRIST, f)
    rot("upper_arm.L", 45 * s + 5, f)
    rot("forearm.L", 75, f)
    rot("hand.L", -5, f)


# the two-handed run: both fists on the grip, the arms only sway a little with the stride
GS_UPPER, GS_ELBOW, GS_WRIST = 62, 28, -8  # near arm at the middle of the sway
GS_SWAY = 6                                # degrees each way at the shoulder
GS_ANGLE, GS_TILT = 90, 2                  # the blade in the picture (0 forward, 90 up), and how much it rocks
GS_FAR = 150                               # px from the near fist to the far fist, toward the guard


def greatsword_arms(f, s, spine):
    t = 2 * RUN_SWORD_SWING[(f - 1) // 2] - 1
    ua = GS_UPPER + GS_SWAY * t
    total = spine + ua + GS_ELBOW + GS_WRIST
    wr = arm_fk("R", spine, ua, GS_ELBOW, GS_WRIST)[2]
    gr = vadd(wr, rot2(vsub(W2(joint["grip2.R"]), W2(joint["wrist.R"])), total))
    blade = GS_ANGLE + GS_TILT * t
    tgt = vadd(gr, rot2((GS_FAR * S, 0), blade))
    far_total = total
    for _ in range(30):  # the far wrist stays straight: the hand follows the forearm
        fua, ffa, _hd = arm_ik("L", spine, tgt, far_total, grip="grip2")
        far_total = spine + fua + ffa - 5
    fua, ffa, fhd = arm_ik("L", spine, tgt, far_total, grip="grip2")
    for bn, a in (("upper_arm.R", ua), ("forearm.R", GS_ELBOW), ("hand.R", GS_WRIST), ("greatsword", blade - total),
                  ("upper_arm.L", fua), ("forearm.L", ffa), ("hand.L", fhd)):
        rot(bn, a, f)


def greatsword_run():
    run(greatsword_arms)
    face(1, mouth=5)  # flat: closed and set, the gritted grin was too intense
    ctl("hand.R", "sword", 2, 1)


def run(arms=run_arms):
    seq = ((1, CONTACT, "contact", "R"), (3, DOWN, "down", "R"), (5, FLIGHT, "flight", None),
           (7, CONTACT[::-1], "contact", "L"), (9, DOWN[::-1], "down", "L"), (11, FLIGHT[::-1], "flight", None),
           (13, CONTACT, "contact", "R"))
    for f, (near, far), key, sup in seq:
        if sup:
            # the support foot's sole touches z = 0 (CONTACT: the front heel, DOWN: the bent support leg)
            sup_s = sup if key == "down" else ("R" if sup == "R" else "L")
            low = leg_low(None, near, far)
            z = -low[sup_s] + (0.06 if key == "contact" else 0)  # contact = the heel still reaching: ONE planted drawing per step
        else:
            z = -min(leg_low(None, near, far).values()) + 0.07
        legs(f, near, far, z)
        bob = {"contact": 0, "down": 2, "flight": -2}[key]
        body(f, LEAN + bob, 6, 4 if key == "flight" else 2, z)
        arms(f, {1: 1, 3: 0, 5: -1, 7: -1, 9: 0, 11: 1, 13: 1}[f], LEAN + bob)
        sway = {"contact": (-38, -18), "down": (-30, -8), "flight": (-48, -28)}[key]
        cloak(f, *sway)
    face(1, eyes=4, brows=4, mouth=3, hands=1)
    ctl("hand.L", "pose", 5, 1)  # far (left) fist, swung forward, shows its inside: curled fingers, thumb across; near fist stays a plain fist
    ctl("hand.R", "sword", 1, 1)


def idle():
    """3 s loop: sword across the chest at rest, breathe twice, a confident smirk, a blink."""
    for f in (1, 19, 37, 55, 73):
        up = f in (19, 55)
        sp = 1.5 if up else 0
        body(f, sp, 2 if f == 37 else 0, 4 if f == 37 else 0, 0.006 if up else 0)
        legs(f, (2, -2, 0), (-3, -1, 0), 0)
        hold(f, (12, 84 + (2 if up else 0)), 62, sp)
        cloak(f, -3 if up else -1, -2 if up else 0)
    face(1, eyes=0, brows=0, mouth=0, hands=1)
    face(29, mouth=1, eyes=1, brows=1)
    face(41, eyes=2)
    face(45, eyes=1)
    face(51, mouth=0, eyes=0, brows=0)
    ctl("hand.R", "sword", 1, 1)


def hide():
    """2 s loop: pressed flat against a wall at his back (screen left), standing straight, chin up, the sword upright
    against his chest, breathing hard and holding still. The wall touches the cloak's back edge."""
    for f, ph in ((1, 0), (13, 1), (25, 0), (37, 1), (49, 0)):
        sp = 3 + 1.2 * ph  # leaning back a hair, the chest rising on the in-breath
        body(f, sp, 5, 9 + ph, 0.004 * ph)
        legs(f, (1, 0, 0), (-1, 0, 0), 0)
        hold(f, (4 - 2 * ph, 112 + 2 * ph), 92, sp, far_slide=-80)
        cloak(f, 4, 2)
    face(1, eyes=0, brows=2, mouth=5, hands=1)
    face(17, eyes=3)
    face(21, eyes=0)
    face(33, mouth=3)
    face(41, mouth=5)
    ctl("hand.R", "sword", 1, 1)


action(f"{CHAR}_side_idle", 72, idle)
action(f"{CHAR}_side_hide", 48, hide)
action(f"{CHAR}_side_greatsword_run", 12, greatsword_run)
arm.animation_data.action = action(f"{CHAR}_side_run", 12, run)
scene.frame_set(1)

top = W(head_top).z
cam.location = (0.15, -10, top * 0.5)
cam_data.ortho_scale = top * 1.25 * 16 / 9

adjust.pieces(bpy.data.objects, HERE)  # piece placements saved in the live view
_arm, _cuff = bpy.data.objects[f"{CHAR}_side.arm.R"], bpy.data.objects[f"{CHAR}_side.cuff.R"]
_cuff.delta_location = (_arm.delta_location.x, _cuff.delta_location.y, _arm.delta_location.z)  # sits where the arm sits
_cuff.delta_rotation_euler, _cuff.delta_scale = _arm.delta_rotation_euler, _arm.delta_scale
bpy.ops.wm.save_as_mainfile(filepath=str(BLEND), compress=True)
json.dump(AXIS, open(PIECES / "axes.json", "w"))
pts = {k: round(W(v).z, 3) for k, v in (("head_top", head_top), ("eye", add(lay["head"], J("head", "face_eye"))),
                                        ("shoulder", shoulder), ("wrist", joint["wrist.R"]), ("hip", hip),
                                        ("ankle", joint["ankle.R"]), ("neck_base", neck_base))}
print("rig built:", len(arm.pose.bones), "bones,", len(parts_coll.objects), "pieces;", pts)
