"""Build a character's cutout rig and its clips into CHAR/CHAR-cutout.blend (CHAR: chadbjorn, goblin).

    flatpak run org.blender.Blender -b CHAR/CHAR-cutout.blend --python build_rig.py -- CHAR   (absolute paths)

Reads CHAR/pieces/ (from prep_CHAR.py); its "_config" entry gives the name, head scale, face spots and ears. Each piece is a textured plane deformed rigidly by one bone
(Armature modifier, one vertex group). Bones lie in the XZ plane and turn only about the camera axis.

Controls (custom properties, keyed with constant steps):
  head bone:   eyes  0 open, 1 smug, 2 closed, 3 scared, 4 angry (angry draws its own brows: set brows to 4)
               brows 0 neutral, 1 vain, 2 scared, 3 frown, 4 none
               mouth 0 pout, 1 smirk, 2 scream, 3 gritted, 4 oh, 5 flat
               view  0 front, 1 back of the head, 2 profile (scared, faces right) if the character has them; 9 on eyes/brows/mouth hides them
  hand.R / hand.L:  pose 0 open, 1 fist, 2 grip (hollow, holds a handle), 3 flat, 4 backfist (knuckles to us)
No sticker border (dropped 2026-11-29): the compositor only lays the puppet over a pale sky for previews.
"""
import json
import math
from pathlib import Path

import sys

import bpy
from mathutils import Matrix, Vector

CHAR = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "chadbjorn"
HERE = Path(__file__).resolve().parent / CHAR
PIECES = HERE / "pieces"
META = json.loads((PIECES / "pieces.json").read_text())
CFG = META.pop("_config", {"name": "Chadbjorn"})
NAME = CFG["name"]
S = 0.0015  # Blender units per body-sheet pixel

EYES = ["open", "smug", "closed", "scared", "angry"]
BROWS = ["neutral", "vain", "scared", "frown"]
MOUTHS = ["pout", "smirk", "scream", "gritted", "oh", "flat"]
HANDS = ["open", "fist", "grip", "flat", "backfist"]

# What is drawn in front of what: ONLY draw_order.ORDER decides (each piece names its slot).
sys.path.insert(0, str(Path(__file__).resolve().parent))
import draw_order  # noqa: E402


def P(x, y):
    """Sheet pixel (y down) to the XZ plane."""
    return Vector((x * S, 0.0, -y * S))


# ---------------------------------------------------------------- layout in pixels (y down), from the waist
def add(a, b):
    return (a[0] + b[0], a[1] + b[1])


def sub(a, b):
    return (a[0] - b[0], a[1] - b[1])


def J(name, key):
    return tuple(META[name][key])


STRETCH = {}  # leg side -> (anchor y, factor, shift) in layout pixels
lay = {}  # piece -> (offset of its top-left corner, mirrored?)
waist = (0.0, 0.0)
torso_off = sub(waist, J("torso", "bottom"))
lay["torso"] = torso_off
lay["hips"] = sub(add(waist, (0, -40)), J("hips", "top"))
neck_base = add(add(torso_off, J("torso", "top")), (0, 25))
lay["neck"] = sub(neck_base, J("neck", "bottom"))
neck_top = add(lay["neck"], J("neck", "top"))
lay["head"] = sub(add(neck_top, (0, 50)), J("head", "bottom"))
head_off = lay["head"]


def mirror_pt(name, pt):
    return (META[name]["size"][0] - pt[0], pt[1])


joint = {"waist": waist, "neck_base": neck_base, "chin": add(neck_top, (0, 50)),
         "head_top": add(head_off, J("head", "top"))}
for side, key in (("R", "shoulder_r"), ("L", "shoulder_l")):
    mir = side == "L"
    sh = add(torso_off, J("torso", key))

    def top(n):
        return mirror_pt(n, J(n, "top")) if mir else J(n, "top")

    def bot(n):
        return mirror_pt(n, J(n, "bottom")) if mir else J(n, "bottom")

    lay[f"upper_arm.{side}"] = sub(sh, top("upper_arm"))
    elbow = add(lay[f"upper_arm.{side}"], bot("upper_arm"))
    lay[f"forearm.{side}"] = sub(elbow, top("forearm"))
    wrist = add(lay[f"forearm.{side}"], bot("forearm"))
    joint |= {f"shoulder.{side}": sh, f"elbow.{side}": elbow, f"wrist.{side}": wrist,
              f"fingertip.{side}": add(wrist, (0, 200))}

    hip = add(lay["hips"], J("hips", "leg_r" if side == "R" else "leg_l"))
    lay[f"thigh.{side}"] = sub(hip, top("thigh"))
    knee = add(lay[f"thigh.{side}"], bot("thigh"))
    lay[f"shin.{side}"] = sub(add(knee, (0, -30)), top("shin"))  # overlap the knee
    ankle = add(lay[f"shin.{side}"], bot("shin"))
    lay[f"foot.{side}"] = sub(ankle, top("foot"))
    toe = add(lay[f"foot.{side}"], bot("foot"))
    # the leg starts under the tunic hem (no hips outline across the thighs): raise its top, stretch it to the ankle
    new_hip = (hip[0], waist[1] + CFG.get("leg_top", 30))
    k = (ankle[1] - new_hip[1]) / (ankle[1] - hip[1])
    STRETCH[side] = (hip[1], k, new_hip[1] - hip[1], ankle[1])
    knee = (knee[0], new_hip[1] + (knee[1] - hip[1]) * k)
    hip = new_hip
    joint |= {f"hip.{side}": hip, f"knee.{side}": knee, f"ankle.{side}": ankle, f"toe.{side}": toe}

ground = max(lay[f"foot.{s}"][1] + META["foot"]["size"][1] - 12 for s in "RL")


def W(pt):
    """Layout pixel -> world, feet on z = 0."""
    return P(pt[0], pt[1] - ground)


# ---------------------------------------------------------------- scene
scene = bpy.context.scene
for coll in ("Rig", "Parts"):
    for ob in list(bpy.data.collections[coll].objects):
        bpy.data.objects.remove(ob)
bpy.data.orphans_purge(do_local_ids=True, do_linked_ids=True, do_recursive=True)  # stale pieces
rig_coll, parts_coll = bpy.data.collections["Rig"], bpy.data.collections["Parts"]

arm_data = bpy.data.armatures.new(NAME)
arm = bpy.data.objects.new(f"{NAME}.rig", arm_data)
rig_coll.objects.link(arm)
arm.show_in_front = True
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode="EDIT")
eb = arm_data.edit_bones


def bone(name, head, tail, parent=None, connect=False):
    b = eb.new(name)
    b.head, b.tail = head, tail
    b.roll = 0
    if parent:
        b.parent = eb[parent]
        b.use_connect = connect
    return b


bone("root", Vector((0, 0, 0)), Vector((0, 0, 0.4)))
bone("hips", W(waist), W(add(waist, (0, 180))), "root")
bone("spine", W(waist), W(neck_base), "hips")
bone("neck", W(neck_base), W(joint["chin"]), "spine")
bone("head", W(joint["chin"]), W(joint["head_top"]), "neck")
EAR = {}  # side -> (top-left offset, mirrored, base) in layout pixels
if CFG.get("ears"):  # the drawn ear is his left (tip out to the image right); his right is mirrored
    for s in "RL":
        base = add(head_off, tuple(CFG["face"][f"ear_{s.lower()}"]))
        mir = s == "R"
        eb_pt = mirror_pt("ear", J("ear", "base")) if mir else J("ear", "base")
        tip = mirror_pt("ear", J("ear", "top")) if mir else J("ear", "top")
        off = sub(base, eb_pt)
        EAR[s] = (off, mir, base)
        bone(f"ear.{s}", W(base), W(add(off, tip)), "head")
for s in "RL":
    bone(f"upper_arm.{s}", W(joint[f"shoulder.{s}"]), W(joint[f"elbow.{s}"]), "spine")
    bone(f"forearm.{s}", W(joint[f"elbow.{s}"]), W(joint[f"wrist.{s}"]), f"upper_arm.{s}", True)
    bone(f"hand.{s}", W(joint[f"wrist.{s}"]), W(joint[f"fingertip.{s}"]), f"forearm.{s}", True)
    bone(f"thigh.{s}", W(joint[f"hip.{s}"]), W(joint[f"knee.{s}"]), "hips")
    bone(f"shin.{s}", W(joint[f"knee.{s}"]), W(joint[f"ankle.{s}"]), f"thigh.{s}", True)
    bone(f"foot.{s}", W(joint[f"ankle.{s}"]), W(joint[f"toe.{s}"]), f"shin.{s}", True)
for b in eb:  # each bone's local Z points exactly at the camera: turning it never tips a piece out of the plane
    b.align_roll(Vector((0, -1, 0)))
bpy.ops.object.mode_set(mode="POSE")

# Each bone turns about the camera axis only: find which local axis is world Y, lock the others.
AXIS = {}
for pb in arm.pose.bones:
    local_y = pb.bone.matrix_local.to_3x3().inverted() @ Vector((0, -1, 0))  # toward the camera: + = counter-clockwise
    i = max(range(3), key=lambda k: abs(local_y[k]))
    AXIS[pb.name] = (i, 1 if local_y[i] > 0 else -1)
    pb.rotation_mode = "XYZ"
    pb.lock_rotation = [k != i for k in range(3)]
    pb.lock_location = [k == i for k in range(3)]
    if pb.name.startswith(("upper_arm", "forearm")):
        pb.bone.bbone_segments = 6  # bendy: the arm curves through the elbow
    pb.lock_scale = [k == i for k in range(3)]  # no scaling toward the camera
    if pb.name in ("neck", "upper_arm.R", "upper_arm.L"):
        pb.bone.inherit_scale = "NONE"  # the spine breathes without stretching the head and arms
bpy.ops.object.mode_set(mode="OBJECT")

# ---------------------------------------------------------------- pieces
SWITCH = {}  # object name -> (bone, property, value)


def material(img_name):
    mat = bpy.data.materials.get(img_name)
    if mat:
        return mat
    img = bpy.data.images.load(str(PIECES / f"{img_name}.png"), check_existing=True)
    img.pack()
    mat = bpy.data.materials.new(img_name)
    mat.surface_render_method = "DITHERED"  # per-pixel depth: "BLENDED" sorts whole objects by their centre, wrong order
    nt = mat.node_tree
    nt.nodes.clear()
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image, tex.interpolation, tex.extension = img, "Cubic", "CLIP"  # no wrap-around at the edges
    em, tr = nt.nodes.new("ShaderNodeEmission"), nt.nodes.new("ShaderNodeBsdfTransparent")
    mix, out = nt.nodes.new("ShaderNodeMixShader"), nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(tex.outputs["Color"], em.inputs["Color"])
    nt.links.new(tex.outputs["Alpha"], mix.inputs["Fac"])
    nt.links.new(tr.outputs[0], mix.inputs[1])
    nt.links.new(em.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs["Surface"])
    return mat


BLEND_R = 55  # pixels each side of an elbow or knee where the two bones share the piece


def smooth(t):
    t = min(max(t, 0.0), 1.0)
    return t * t * (3 - 2 * t)


def piece(name, img_name, offset, bone_name, layer, mirror=False, rotate180_about=None, centre=None, blend=None,
          stretch=None):
    """A plane showing IMG_NAME with its top-left corner at layout pixel OFFSET, deformed by BONE_NAME.
    BLEND = (upper bone, lower bone, joint y in layout pixels): the plane becomes a grid whose weights pass from the
    upper bone to the lower across the joint, so the drawing bends there instead of hinging."""
    w, h = META[img_name]["size"]
    nx, ny = (4, 32) if blend else (1, 1)
    grid = [(i / nx, j / ny) for j in range(ny + 1) for i in range(nx + 1)]  # (u, v), v = 0 at the top
    pts = [(offset[0] + u * w, offset[1] + v * h) for u, v in grid]
    if stretch:
        y0, k, dy, ya = stretch
        pts = [(x, y0 + (y - y0) * k + dy if y <= ya else y0 + (ya - y0) * k + dy + (y - ya)) for x, y in pts]
    uvs = [((1 - u) if mirror else u, 1 - v) for u, v in grid]
    if rotate180_about:
        cx, cy = rotate180_about
        pts = [(2 * cx - x, 2 * cy - y) for x, y in pts]
    verts = [W(p) for p in pts]
    c = sum(verts, Vector()) / len(verts) if centre is None else W(centre)
    depth = Vector((0, draw_order.depth(layer), 0))
    faces = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i)
             for j in range(ny) for i in range(nx)]
    me = bpy.data.meshes.new(name)
    me.from_pydata([v - c for v in verts], [], faces)
    uv = me.uv_layers.new()
    for poly in me.polygons:
        for li in poly.loop_indices:
            uv.data[li].uv = uvs[me.loops[li].vertex_index]
    me.materials.append(material(img_name))
    ob = bpy.data.objects.new(name, me)
    ob.location = c + depth
    parts_coll.objects.link(ob)
    draw_order.tag(ob, layer)
    if blend:
        chain = blend if isinstance(blend, list) else [blend]  # [(upper, lower, joint y)], top to bottom
        bones = [chain[0][0]] + [c[1] for c in chain]
        groups = [ob.vertex_groups.new(name=b) for b in bones]
        for k, (x, y) in enumerate(pts):
            s_ = [smooth((y - (jy - BLEND_R)) / (2 * BLEND_R)) for _, _, jy in chain]
            ws = [1 - s_[0]] + [s_[i] - (s_[i + 1] if i + 1 < len(s_) else 0) for i in range(len(s_))]
            for g, w_ in zip(groups, ws):
                g.add([k], max(w_, 0.0), "REPLACE")
    else:
        ob.vertex_groups.new(name=bone_name).add(list(range(len(verts))), 1.0, "REPLACE")
    mod = ob.modifiers.new("Armature", "ARMATURE")
    mod.object = arm
    ob.parent = arm  # the whole puppet follows the rig object (moved and scaled per shot)
    return ob


piece("torso", "torso", lay["torso"], "spine", "torso")
piece("hips", "hips", lay["hips"], "hips", "hips")
piece("neck", "neck", lay["neck"], "neck", "neck")
head_front = piece("head", "head", lay["head"], "head", "head")
if "head_back" in META:  # the back of the head, swapped in when he turns away (control "view")
    SWITCH[head_front.name] = ("head", "view", 0)
    SWITCH[piece("head_back", "head_back", lay["head"], "head", "head").name] = ("head", "view", 1)
if "head_side" in META:  # profile, scared face drawn in (compose_head_side.py); faces right, mirror by flipping the head
    hw = META["head_side"]["size"][0] - META["head"]["size"][0]
    SWITCH[piece("head_side", "head_side", sub(lay["head"], (hw / 2, 0)), "head", "head").name] = ("head", "view", 2)
for s in "RL":
    m = s == "L"
    elbow = (f"upper_arm.{s}", f"forearm.{s}", joint[f"elbow.{s}"][1])
    knee = (f"thigh.{s}", f"shin.{s}", joint[f"knee.{s}"][1])
    # one seamless drawing per limb, bent at the elbow / knee
    for limb, upper, layer, jt in (("arm", "upper_arm", "upper_arm", elbow), ("leg", "thigh", "thigh", knee)):
        mt = META[limb]
        ux, uy = mt["upper_at"]
        if m:  # mirrored: the upper piece's corner moves to the other side of the canvas
            ux = mt["size"][0] - ux - mt["upper_size"][0]
        if limb == "leg" and CFG.get("foot_in_leg"):  # the foot is drawn in the leg: bend the ankle too
            jt = [jt, (f"shin.{s}", f"foot.{s}", joint[f"ankle.{s}"][1] + 15)]
        piece(f"{limb}.{s}", limb, sub(lay[f"{upper}.{s}"], (ux, uy)), None, f"{layer}.{s}", m, blend=jt,
              stretch=STRETCH[s] if limb == "leg" else None)
    if not CFG.get("foot_in_leg"):
        piece(f"foot.{s}", "foot", lay[f"foot.{s}"], f"foot.{s}", "foot", m)  # the drawn shoe is his right: toe out
    wrist = joint[f"wrist.{s}"]
    for k, state in enumerate(HANDS):
        img = f"hand_{state}_{s.lower()}"
        wpt = J(img, "bottom")
        # fingers up on the sheet: rotate 180 about the wrist so they hang down
        ob = piece(f"hand.{s}.{state}", img, sub(wrist, wpt), f"hand.{s}", "hand.weapon" if s == "R" else "hand.shield", rotate180_about=wrist,
                   centre=wrist)
        SWITCH[ob.name] = (f"hand.{s}", "pose", k)

# Face: positions on the blank head, in head-piece pixels.
HEAD = 1.45  # Chadbjorn: as in prep_chadbjorn.py
FACE = CFG.get("face") or {k: (x * HEAD, y * HEAD) for k, (x, y) in
        {"eye_r": (220, 300), "eye_l": (378, 300), "brow_r": (215, 250), "brow_l": (383, 250), "mouth": (300, 470)}.items()}


# Extra pieces a character declares in its _config "extras" (prep_CHAR.py): each is pinned to a body piece.
#   {"name": "pack", "img": "pack", "bone": "spine", "slot": "back",
#    "parent": "torso" | "head" | "neck" | "hips", "at": [x, y] in the parent piece's pixels,
#    "anchor": [x, y] in the extra's own pixels (the point that goes on "at"),
#    "mirror": true to flip the drawing left-right (reuse one braid, one boot... for the other side)}
for ex in CFG.get("extras", []):
    base = add(lay[ex["parent"]], tuple(ex["at"]))
    anchor = tuple(ex["anchor"])
    if ex.get("mirror"):  # the same drawing flipped, for the other side: the anchor flips with it
        anchor = mirror_pt(ex["img"], anchor)
    piece(ex["name"], ex["img"], sub(base, anchor), ex["bone"], ex["slot"], ex.get("mirror", False))

for s, (off, mir, base) in EAR.items():
    piece(f"ear.{s}", "ear", off, f"ear.{s}", "ear", mir)


EYE_SCALE = 1.75  # every character's eyes drawn 75 % bigger than on the sheets; the brows move up to clear them
BROW_LIFT = 0.375 * (EYE_SCALE - 1) * META["eyes_open_r"]["size"][1] * 2


def face_piece(name, img, spot, prop, value):
    w, h = META[img]["size"]
    centre = add(head_off, FACE[spot])
    if spot.startswith("brow"):
        centre = (centre[0], centre[1] - BROW_LIFT)
    ob = piece(name, img, sub(centre, (w / 2, h / 2)), "head", spot.split("_")[0].replace("eye", "eyes")
               .replace("brow", "brows"), centre=centre)
    SWITCH[ob.name] = ("head", prop, value)
    if prop == "eyes":
        GROW[ob.name] = EYE_SCALE


GROW = {}  # object -> its scale when shown
for k, st in enumerate(EYES):
    face_piece(f"eyes.R.{st}", f"eyes_{st}_r", "eye_r", "eyes", k)
    face_piece(f"eyes.L.{st}", f"eyes_{st}_l", "eye_l", "eyes", k)
for k, st in enumerate(BROWS):
    face_piece(f"brows.R.{st}", f"brows_{st}_r", "brow_r", "brows", k)
    face_piece(f"brows.L.{st}", f"brows_{st}_l", "brow_l", "brows", k)
for k, st in enumerate(MOUTHS):
    face_piece(f"mouth.{st}", f"mouth_{st}", "mouth", "mouth", k)

# Swaps: each variant's scale is driven to 1 when its control matches, else 0.
for bn, prop, default in (("head", "eyes", 1), ("head", "brows", 1), ("head", "mouth", 0),
                          ("hand.R", "pose", 0), ("hand.L", "pose", 0)) + ((("head", "view", 0),) if "head_back" in META else ()):
    pb = arm.pose.bones[bn]
    pb[prop] = default
    ui = pb.id_properties_ui(prop)
    ui.update(min=0, max={"eyes": 9, "brows": 9, "mouth": 9, "pose": 4, "view": 2}[prop])  # 9 hides
for name, (bn, prop, value) in SWITCH.items():
    ob = bpy.data.objects[name]
    for i in range(3):
        fc = ob.driver_add("scale", i)
        d = fc.driver
        d.type = "SCRIPTED"
        v = d.variables.new()
        v.name = "c"
        v.targets[0].id = arm
        v.targets[0].data_path = f'pose.bones["{bn}"]["{prop}"]'
        d.expression = f"(c == {value}) * {GROW.get(name, 1.0)}"

# ---------------------------------------------------------------- compositor (preview background)
scene.render.film_transparent = True
scene.eevee.taa_render_samples = 16  # flat shading: samples only smooth the edges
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
for act in list(bpy.data.actions):
    bpy.data.actions.remove(act)


def rot(bn, deg, f):
    i, sign = AXIS[bn]
    PB[bn].rotation_euler[i] = math.radians(deg) * sign
    PB[bn].keyframe_insert("rotation_euler", index=i, frame=f)


def scl(bn, along, f):
    PB[bn].scale[1] = along
    PB[bn].keyframe_insert("scale", index=1, frame=f)


def lift(z, f):
    """Move the whole puppet up by Z (world units)."""
    PB["root"].location = PB["root"].bone.matrix_local.to_3x3().inverted() @ Vector((0, 0, z))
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


def pose(f, arms=14, elbows=6, wrists=4, legs=3, knees=3, feet=0, spine=1.0, head=0, neck=0, z=0.0, ears=0):
    """Symmetric pose: angles for the right side (left mirrored), in degrees; + opens outward for arms and legs."""
    for s, k in (("R", -1), ("L", 1)):
        rot(f"upper_arm.{s}", k * arms, f)
        rot(f"forearm.{s}", k * elbows, f)
        rot(f"hand.{s}", k * wrists, f)
        rot(f"thigh.{s}", k * legs, f)
        rot(f"shin.{s}", -k * knees, f)
        rot(f"foot.{s}", k * feet, f)
        if f"ear.{s}" in PB:
            rot(f"ear.{s}", k * ears, f)  # + perks the ears up, - lets them flop
    scl("spine", spine, f)
    rot("head", head, f)
    rot("neck", neck, f)
    lift(z, f)


def action(name, end, keys):
    arm.animation_data.action = None
    for pb in PB:
        pb.rotation_euler = (0, 0, 0)
        pb.scale = (1, 1, 1)
        pb.location = (0, 0, 0)
    keys()
    act = arm.animation_data.action
    act.name, act.use_fake_user = name, True
    act.frame_range = (1, end)
    bag = anim_utils.action_get_channelbag_for_slot(act, arm.animation_data.action_slot)
    for fc in bag.fcurves:
        if "][" in fc.data_path:
            for k in fc.keyframe_points:
                k.interpolation = "CONSTANT"  # swaps snap
        else:
            for k in fc.keyframe_points:
                k.interpolation = "BEZIER"
            fc.modifiers.new("STEPPED").frame_step = 2  # animated on 2s
        fc.update()
    return act


def idle():
    """3 s loop: breathe twice, smug head tilt with a smirk, a blink."""
    for f, a in ((1, 14), (19, 16), (37, 14), (55, 16), (73, 14)):
        pose(f, arms=a, spine=1.025 if f in (19, 55) else 1.0,
             head=7 if f in (29, 37, 49) else 0, neck=2 if f in (29, 37, 49) else 0)
    for f in (21, 29, 49, 59):
        rot("head", 7 if f in (29, 49) else 0, f)
        rot("neck", 2 if f in (29, 49) else 0, f)
    face(1, eyes=1, brows=1, mouth=0, hands=0)
    face(41, eyes=2)
    if "ear.R" in PB:
        for f, v in ((39, 0), (41, 10), (43, -4), (47, 0)):
            rot("ear.R", -v, f)
    face(45, eyes=1)
    face(29, mouth=1)
    face(49, mouth=0)


def jump():
    """2 s: crouch, spring up arms high, tuck and yell at the top, land in a squash, recover smug."""
    pose(1)
    face(1, eyes=1, brows=1, mouth=0, hands=0)
    pose(9, arms=30, elbows=10, legs=30, knees=30, feet=0, spine=0.94, head=0, z=-0.08, ears=-10)     # anticipation
    face(9, eyes=4, brows=4, mouth=3, hands=1)
    pose(15, arms=160, elbows=-8, legs=0, knees=0, spine=1.06, z=0.25, ears=-25)                         # take-off
    face(15, eyes=0, brows=0, mouth=4, hands=0)
    pose(23, arms=110, elbows=20, wrists=10, legs=40, knees=55, feet=-15, z=0.9, ears=12)                # top, tucked
    face(21, eyes=3, brows=2, mouth=2)
    pose(29, arms=90, elbows=15, legs=12, knees=12, feet=0, z=0.45, ears=25)                            # falling
    pose(33, arms=35, elbows=12, legs=30, knees=30, feet=0, spine=0.92, z=-0.08, ears=-30)             # landing squash
    face(33, eyes=2, brows=3, mouth=3, hands=1)
    pose(39, spine=1.02, ears=10)
    pose(43)
    face(39, eyes=0, brows=0, mouth=5, hands=0)
    face(43, eyes=1, brows=1, mouth=1)
    pose(48)


def jacks():
    """Two jumping jacks, 20 frames each, looping (frame 41 = frame 1)."""
    for c in (0, 20):
        pose(c + 1, arms=8, legs=0, knees=0)
        pose(c + 5, arms=95, elbows=10, legs=12, knees=4, feet=-10, z=0.18, ears=-15)                     # hop out
        pose(c + 9, arms=165, elbows=-8, legs=22, knees=0, feet=-22, spine=0.97, z=-0.11, ears=15)       # landed open
        pose(c + 11, arms=165, elbows=-5, legs=22, knees=0, feet=-22, z=-0.084)
        pose(c + 15, arms=95, elbows=10, legs=12, knees=4, feet=-10, z=0.18, ears=-15)                    # hop in
        pose(c + 19, arms=8, legs=0, knees=0, spine=0.97, z=-0.02, ears=10)                              # landed closed
        face(c + 1, eyes=0, brows=0, mouth=5, hands=0)
        face(c + 9, mouth=3, hands=3)
        face(c + 19, mouth=5, hands=0)
    pose(41, arms=8, legs=0, knees=0)


action("jump", 48, jump)
action("jacks", 40, jacks)
arm.animation_data.action = action("idle", 72, idle)
scene.frame_set(1)

# camera: whole figure, a little headroom
# frame on the highest piece at rest (a hood, a pack, a spear tip), not just the head, with room for the jump
bpy.context.view_layer.update()
top = max([W(joint["head_top"]).z] + [(ob.matrix_world @ v.co).z for ob in parts_coll.objects
                                       if ob.type == "MESH" for v in ob.data.vertices]) * 1.42
cam = scene.camera
cam.location.z = top / 2
cam.data.ortho_scale = top * 1.25 * 16 / 9

problems = []
for act in bpy.data.actions:
    arm.animation_data.action = act
    problems += [f"{act.name}: {p}" for p in draw_order.check(scene, range(1, int(act.frame_range[1]) + 1, 6))]
arm.animation_data.action = bpy.data.actions["idle"]
scene.frame_set(1)
if problems:
    raise SystemExit("draw order broken:\n" + "\n".join(problems[:20]))

bpy.ops.wm.save_mainfile()
json.dump(AXIS, open(HERE / "pieces" / "axes.json", "w"))
print("rig built:", len(arm.pose.bones), "bones,", len(parts_coll.objects), "pieces")
