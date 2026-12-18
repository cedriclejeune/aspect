"""Build the goblin's PROFILE cutout rig and its clips into goblin-side/goblin-side-cutout.blend.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/goblin-side/build_side_rig.py

Reads goblin-side/pieces/ (from prep_side.py). He faces screen RIGHT (+X). Same conventions as the front rigs:
image planes in the XZ plane deformed by a 2D armature; every bone's local Z points at the camera, so bones turn only
about the view axis; 0.0015 Blender units per rig pixel; soles on z = 0. Draw order: slots from ../draw_order.py.

Near/far: facing right, his RIGHT side is toward the camera. ".R" = near (in front of the body), ".L" = far
(behind the body, drawn darker). The weapon is in the near hand (hand.R), the shield on the far hand (hand.L),
held in front of the body.

Controls (custom properties on pose bones, integers; 9 hides):
  head:    eyes  0 open, 1 sly, 2 closed, 3 scared, 4 furious (draws its own brow: set brows 4)
           brows 0 neutral, 1 scheming, 2 scared, 3 frown, 4 none
           mouth 0 sneer, 1 grin, 2 shriek, 3 gritted, 4 oh, 5 flat
  hand.R / hand.L: pose 0 open, 1 fist, 2 grip (front-view hole), 3 flat, 4 back-fist
  hand.R:  weapon 0 none, 1 sword, 2 bearded axe          (not keyed by any action: set it per goblin)
  hand.L:  shield 0 none, 1 red/white quartered, 2 blue spiral, 3 green kite   (idem)
Rotation signs (degrees, seen from the camera, + = counter-clockwise). Facing right: thigh/upper arm + swings forward,
forearm + bends the elbow (forearm comes forward/up), shin - bends the knee, foot + lifts the toes, spine - leans
forward, head + tips the chin up, ear + flops the ear back/down.
Actions (posed on 2s, keys on odd frames): goblin_side_run 1-12, goblin_side_idle 1-72, goblin_side_shieldwall 1-48
(loops), goblin_side_step 1-24 (one-shot: ends 0.42 u forward of where it started, on the root bone).
"""
import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
__import__("sys").path.insert(0, str(HERE.parent))
import adjust  # noqa: E402  hand adjustments from the live view (live.py): HERE/adjust.json
sys.path.insert(0, str(HERE.parent))
import draw_order  # noqa: E402

PIECES = HERE / "pieces"
BLEND = HERE / "goblin-side-cutout.blend"
META = json.loads((PIECES / "pieces.json").read_text())
P = "goblin_side"           # object / material prefix
RIG = "Goblin_side.rig"
S = 0.0015

EYES = ["open", "smug", "closed", "scared", "angry"]
BROWS = ["neutral", "vain", "scared", "frown"]
MOUTHS = ["pout", "smirk", "scream", "gritted", "oh", "flat"]
HANDS = ["open", "fist", "grip", "flat", "backfist"]
WEAPONS = ["sword", "axe", "sling"]              # weapon 1, 2, 3
HATS = ["beanie_navy", "beanie_red"]             # head "hat" 1, 2 (0 none)
# props copied from round 1 shot 00 (assets/beanie-*.png, sling.png), not from prep
META |= {"weapon_sling": {"size": [250, 265], "grip": [60, 30]}} | {f"hat_{h}": {"size": [470, 335]} for h in HATS}
SHIELDS = ["shield_red", "shield_blue", "shield_kite"]  # shield 1, 2, 3
FAR_BACK = (-16, 0)
# the shield is on the far arm: behind the whole near arm ("forearm" slot), else the near fist seems to go through it
SLOT = {"hand.R": "hand.weapon", "weapon": "weapon", "shield": "forearm", "eyes": "eyes", "brows": "brows",
        "mouth": "mouth", "ear.R": "hair", "head": "head", "ear.L": "ear", "arm.R": "upper_arm.R", "torso": "torso",
        "leg.R": "thigh.R", "leg.L": "thigh.L", "hand.L": "hips", "arm.L": "back", "hat": "hat"}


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
head_pivot = add(neck_base, (-10, 10))
lay["head"] = sub(head_pivot, J("head", "neck"))
head_top = add(lay["head"], J("head", "top"))
ear_base = add(lay["head"], J("head", "face_ear"))
joint = {}
for s, back in (("R", (0, 0)), ("L", FAR_BACK)):
    sh, hp = add(shoulder, back), add(hip, back)
    lay[f"arm.{s}"] = sub(sh, J("arm", "shoulder"))
    lay[f"leg.{s}"] = sub(hp, J("leg", "hip"))
    elbow, wrist = add(lay[f"arm.{s}"], J("arm", "elbow")), add(lay[f"arm.{s}"], J("arm", "wrist"))
    knee, ankle = add(lay[f"leg.{s}"], J("leg", "knee")), add(lay[f"leg.{s}"], J("leg", "ankle"))
    toe = add(lay[f"leg.{s}"], J("leg", "toe"))
    joint |= {f"shoulder.{s}": sh, f"elbow.{s}": elbow, f"wrist.{s}": wrist, f"fingertip.{s}": add(wrist, (0, 180)),
              f"hip.{s}": hp, f"knee.{s}": knee, f"ankle.{s}": ankle, f"toe.{s}": toe}
ground = add(lay["leg.R"], J("leg", "sole"))[1]
ear_off = {"R": (0, 0), "L": (-22, -14)}


def W(pt):
    return Vector((pt[0] * S, 0.0, -(pt[1] - ground) * S))


# ---------------------------------------------------------------- scene
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.name = "Goblin side"
r = scene.render
r.resolution_x, r.resolution_y, r.resolution_percentage = 1920, 1080, 100
r.fps, scene.frame_start, scene.frame_end = 24, 1, 12
r.engine = "BLENDER_EEVEE"
scene.view_settings.view_transform = "Standard"
world = bpy.data.worlds.new("Flat")
world.color = (1, 1, 1)
scene.world = world
rig_coll, parts_coll = bpy.data.collections.new("goblin Side Rig"), bpy.data.collections.new("goblin Side Parts")
scene.collection.children.link(rig_coll)
scene.collection.children.link(parts_coll)
cam_data = bpy.data.cameras.new("Camera")
cam_data.type = "ORTHO"
cam = bpy.data.objects.new("Camera", cam_data)
cam.rotation_euler = (math.pi / 2, 0, 0)
scene.collection.objects.link(cam)
scene.camera = cam

arm_data = bpy.data.armatures.new("Goblin side")
arm = bpy.data.objects.new(RIG, arm_data)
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
    b0 = add(ear_base, ear_off[s])
    bone(f"ear.{s}", W(b0), W(add(b0, (-150, -150))), "head")
    bone(f"upper_arm.{s}", W(joint[f"shoulder.{s}"]), W(joint[f"elbow.{s}"]), "spine")
    bone(f"forearm.{s}", W(joint[f"elbow.{s}"]), W(joint[f"wrist.{s}"]), f"upper_arm.{s}", True)
    bone(f"hand.{s}", W(joint[f"wrist.{s}"]), W(joint[f"fingertip.{s}"]), f"forearm.{s}", True)
    bone(f"thigh.{s}", W(joint[f"hip.{s}"]), W(joint[f"knee.{s}"]), "hips")
    bone(f"shin.{s}", W(joint[f"knee.{s}"]), W(joint[f"ankle.{s}"]), f"thigh.{s}", True)
    bone(f"foot.{s}", W(joint[f"ankle.{s}"]), W(joint[f"toe.{s}"]), f"shin.{s}", True)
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


def piece(name, img_name, offset, slot, bone_name=None, centre=None, weights=None, grid=(1, 1)):
    """A plane showing IMG_NAME with its top-left corner at layout pixel OFFSET. Rigid on BONE_NAME, or a grid whose
    vertex weights come from WEIGHTS(x, y) -> {bone: weight} (layout pixels)."""
    w, h = META[img_name]["size"]
    nx, ny = grid
    uvs = [(i / nx, j / ny) for j in range(ny + 1) for i in range(nx + 1)]
    pts = [(offset[0] + u * w, offset[1] + v * h) for u, v in uvs]
    verts = [W(p) for p in pts]
    if weights:  # folded limb: lower end up to 0.001 u nearer the camera, or EEVEE draws black where the grid overlaps itself
        verts = [v + Vector((0, -0.001 * uv[1], 0)) for v, uv in zip(verts, uvs)]
    c = sum(verts, Vector()) / len(verts) if centre is None else W(centre)
    faces = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i)
             for j in range(ny) for i in range(nx)]
    name = f"{P}.{name}"
    me = bpy.data.meshes.new(name)
    me.from_pydata([v - c for v in verts], [], faces)
    uv = me.uv_layers.new()
    for poly in me.polygons:
        for li in poly.loop_indices:
            u, v = uvs[me.loops[li].vertex_index]
            uv.data[li].uv = (u, 1 - v)
    me.materials.append(material(img_name))
    ob = bpy.data.objects.new(name, me)
    ob.location = c + Vector((0, draw_order.depth(slot), 0))
    draw_order.tag(ob, slot)
    parts_coll.objects.link(ob)
    if weights:
        groups = {}
        for k, p in enumerate(pts):
            for bn, wt in weights(*p).items():
                if bn not in groups:
                    groups[bn] = ob.vertex_groups.new(name=bn)
                groups[bn].add([k], wt, "REPLACE")
    else:
        ob.vertex_groups.new(name=bone_name).add(list(range(len(verts))), 1.0, "REPLACE")
    mod = ob.modifiers.new("Armature", "ARMATURE")
    mod.object = arm
    ob.parent = arm
    return ob


def arm_weights(s):
    ey = joint[f"elbow.{s}"][1]

    def f(x, y):
        t = smooth((y - (ey - 45)) / 90)
        return {f"upper_arm.{s}": 1 - t, f"forearm.{s}": t}
    return f


def leg_weights(s):
    ky = joint[f"knee.{s}"][1]
    ax, ay = joint[f"ankle.{s}"]

    def f(x, y):
        t = smooth((y - (ky - 110)) / 220)
        u = smooth((y - (ay - 25)) / 40)  # below the ankle: the foot
        u = max(u, smooth((x - (ax + 60)) / 60) * smooth((y - (ay - 70)) / 40))  # the instep, in front of the ankle
        return {f"thigh.{s}": (1 - t) * (1 - u), f"shin.{s}": t * (1 - u), f"foot.{s}": u}
    return f


piece("torso", "torso", lay["torso"], "torso", "spine")
piece("head", "head", lay["head"], "head", "head")
for s in "RL":
    far = "_far" if s == "L" else ""
    b0 = add(ear_base, ear_off[s])
    piece(f"ear.{s}", f"ear{far}", sub(b0, J("ear", "base")), SLOT[f"ear.{s}"], f"ear.{s}", centre=b0)
    piece(f"arm.{s}", f"arm{far}", lay[f"arm.{s}"], SLOT[f"arm.{s}"], weights=arm_weights(s), grid=(2, 32))
    piece(f"leg.{s}", f"leg{far}", lay[f"leg.{s}"], SLOT[f"leg.{s}"], weights=leg_weights(s), grid=(12, 40))
    wrist = joint[f"wrist.{s}"]
    for k, state in enumerate(HANDS):
        img = f"hand_{state}{far}"
        ob = piece(f"hand.{s}.{state}", img, sub(wrist, J(img, "wrist")), SLOT[f"hand.{s}"], f"hand.{s}", centre=wrist)
        SWITCH[ob.name] = (f"hand.{s}", "pose", k)

# weapon: its grip on the near fist's palm; shield: its boss on the far fist's palm
palm_R = add(sub(joint["wrist.R"], J("hand_fist", "wrist")), J("hand_fist", "palm"))
palm_L = add(sub(joint["wrist.L"], J("hand_fist", "wrist")), J("hand_fist", "palm"))
for k, wp in enumerate(WEAPONS, 1):
    img = f"weapon_{wp}"
    ob = piece(f"weapon.{wp}", img, sub(palm_R, J(img, "grip")), "weapon", "hand.R", centre=palm_R)
    SWITCH[ob.name] = ("hand.R", "weapon", k)
for k, sh in enumerate(SHIELDS, 1):
    ob = piece(sh.replace("_", "."), sh, sub(palm_L, J(sh, "grip")), SLOT["shield"], "hand.L", centre=palm_L)
    SWITCH[ob.name] = ("hand.L", "shield", k)


def face_piece(name, img, spot, prop, value, anchor=None):
    w, h = META[img]["size"]
    at = add(lay["head"], J("head", f"face_{spot}"))
    off = sub(at, anchor) if anchor else sub(at, (w / 2, h / 2))
    ob = piece(name, img, off, prop if prop != "eyes" else "eyes", "head", centre=at)
    SWITCH[ob.name] = ("head", prop, value)


for k, st in enumerate(EYES):
    face_piece(f"eyes.{st}", f"eyes_{st}", "eye", "eyes", k)
for k, st in enumerate(BROWS):
    face_piece(f"brows.{st}", f"brows_{st}", "brow", "brows", k)
for k, st in enumerate(MOUTHS):
    face_piece(f"mouth.{st}", f"mouth_{st}", "mouth", "mouth", k, anchor=(0, 0))

for k, h in enumerate(HATS, 1):  # down to the brow, the rim's middle over the ear
    SWITCH[piece(f"hat.{h}", f"hat_{h}", add(lay["head"], (0, -135)), SLOT["hat"], "head").name] = ("head", "hat", k)

CTL_MAX = {"hat": 2, "eyes": 9, "brows": 9, "mouth": 9, "pose": 9, "weapon": 9, "shield": 9}
for bn, prop, default in (("head", "eyes", 0), ("head", "brows", 0), ("head", "mouth", 0), ("hand.R", "pose", 1),
                          ("hand.L", "pose", 1), ("hand.R", "weapon", 1), ("hand.L", "shield", 1), ("head", "hat", 0)):
    pb = arm.pose.bones[bn]
    pb[prop] = default
    pb.id_properties_ui(prop).update(min=0, max=CTL_MAX[prop])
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

# ---------------------------------------------------------------- actions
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
        ctl("hand.R", "pose", hands[0], f)
        ctl("hand.L", "pose", hands[1], f)


# --- 2D forward kinematics of the legs (world x, z), to put the soles on the ground
SOLE = [(40, 1400), (250, 1405), (450, 1398), (585, 1372)]  # heel .. toe, leg-sheet px (scaled by prep's LEG)
LEG_SCALE = META["leg"]["size"][0] / 611


def _rot2(v, deg):
    a = math.radians(deg)
    return Vector((v.x * math.cos(a) - v.z * math.sin(a), 0, v.x * math.sin(a) + v.z * math.cos(a)))


def sole_points(s, thigh, shin, foot):
    hp, kn, an = W(joint[f"hip.{s}"]), W(joint[f"knee.{s}"]), W(joint[f"ankle.{s}"])
    k2 = hp + _rot2(kn - hp, thigh)
    a2 = k2 + _rot2(an - kn, thigh + shin)
    out = []
    for px in SOLE:
        p = W(add(lay[f"leg.{s}"], (px[0] * LEG_SCALE, px[1] * LEG_SCALE)))
        out.append(a2 + _rot2(p - an, thigh + shin + foot))
    return out


def pose(f, near, far, spine=0, neck=0, head=0, x=0.0, lift=0.0, ears=(0, 0), z=None):
    """NEAR / FAR = (upper arm, forearm, hand, thigh, shin, foot), degrees. The root height is solved so the lowest
    sole point touches z = 0, plus LIFT (flight); Z forces it."""
    for s, angles in (("R", near), ("L", far)):
        for bn, a in zip(("upper_arm", "forearm", "hand", "thigh", "shin", "foot"), angles):
            rot(f"{bn}.{s}", a, f)
    rot("spine", spine, f)
    rot("neck", neck, f)
    rot("head", head, f)
    rot("ear.R", ears[0], f)
    rot("ear.L", ears[1], f)
    if z is None:
        low = min(p.z for s, a in (("R", near), ("L", far)) for p in sole_points(s, *a[3:]))
        z = -low + lift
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


# run: 6 drawings held 2 frames each. (upper arm, forearm, hand, thigh, shin, foot); the weapon arm stays up.
W_UP = [(55, 75, -40), (62, 70, -35), (50, 80, -45)]       # near arm: weapon raised, blade forward (clear of the face)
SH_FWD = [(25, 85, -5), (32, 80, 0), (20, 90, -8)]          # far arm: fist / shield forward, pumping
LEGS = {"contact": ((42, -15, -10), (-35, -70, -20)),        # near heel strikes, far leg trailing
        "down": ((22, -60, 30), (30, -95, -5)),              # near knee takes the weight, far knee drives
        "flight": ((-35, -30, -35), (55, -80, 10))}          # pushed off, far knee high
LIFT = {"contact": 0.0, "down": 0.0, "flight": 0.06}
EARS = {"contact": (8, 6), "down": (18, 14), "flight": (-6, -8)}  # ears lag the bounce


def run():
    seq = [("contact", 0), ("down", 0), ("flight", 0), ("contact", 1), ("down", 1), ("flight", 1), ("contact", 0)]
    for k, (key, swap) in enumerate(seq):
        f = 1 + 2 * k
        nl, fl = LEGS[key][::-1] if swap else LEGS[key]
        wa, sa = W_UP[k % 3], SH_FWD[k % 3]
        pose(f, wa + nl, sa + fl, spine=-16 if key != "flight" else -12, neck=6, head=6 if key == "down" else 3,
             lift=LIFT[key], ears=EARS[key])
    face(1, eyes=4, brows=4, mouth=2, hands=(4, 1))
    face(7, mouth=3)


def idle():
    """3 s loop: hunched, weapon ready at the hip, shield arm forward; breathes, ear twitch, sly look, grin, blink."""
    legs_n, legs_f = (12, -22, 10), (-8, -20, 8)
    base_n, base_f = (12, 70, 5), (22, 85, -5)
    for f in (1, 19, 37, 55, 73):
        up = f in (19, 55)
        n = (base_n[0] + (3 if up else 0), base_n[1] - (4 if up else 0), base_n[2])
        fa = (base_f[0] + (2 if up else 0), base_f[1], base_f[2])
        pose(f, n + legs_n, fa + legs_f, spine=-10 + (2 if up else 0), neck=4, head=2 if up else 0)
    for f, e in ((29, (-14, -6)), (31, (10, 6)), (33, (0, 0))):  # ear twitch
        rot("ear.R", e[0], f)
        rot("ear.L", e[1], f)
    face(1, eyes=1, brows=1, mouth=0, hands=(4, 1))
    face(25, eyes=0, brows=0)
    face(43, mouth=1)
    face(49, eyes=2)
    face(53, eyes=1, brows=1)
    face(63, mouth=0)


# shield wall: crouched behind the raised shield, weapon over the rim, snarling, small shuffles
WALL_N_LEG, WALL_F_LEG = (35, -70, 30), (-5, -55, 25)
WALL_N_ARM, WALL_F_ARM = (85, 35, -55), (85, 30, -5)  # blade forward over the rim; shield up to the chin


def wall_pose(f, k, x=0.0, step=None):
    nl, fl = WALL_N_LEG, WALL_F_LEG
    if step == "near":
        nl = (nl[0] + 12, nl[1] - 20, nl[2] - 5)
    if step == "far":
        fl = (fl[0] + 10, fl[1] - 25, fl[2] - 5)
    bob = (0, 2, 0, -2)[k % 4]
    na = (WALL_N_ARM[0] + bob, WALL_N_ARM[1] - bob, WALL_N_ARM[2])
    pose(f, na + nl, WALL_F_ARM + fl, spine=-22 + bob / 2, neck=10, head=4 + bob, x=x,
         lift=0.02 if step else 0.0, ears=(10 + 2 * bob, 8))


def shieldwall():
    shuffle = {13: "near", 37: "far"}
    for k, f in enumerate(range(1, 50, 2)):
        x = 0.012 if 13 <= f < 37 else 0.0
        wall_pose(f, k, x=x, step=shuffle.get(f))
    face(1, eyes=4, brows=4, mouth=3, hands=(4, 1))
    face(11, mouth=2)
    face(17, mouth=3)
    face(29, eyes=0, brows=3, mouth=1)
    face(35, mouth=3, eyes=4, brows=4)
    face(41, mouth=2)
    face(45, mouth=3)


def step():
    """Out of the wall: rise, near foot forward, weapon up high, shriek. Ends 0.42 u forward, on guard."""
    wall_pose(1, 0)
    # 3: the weight shifts forward, weapon drawn back
    pose(3, (40, 95, -30) + (40, -60, 25), (32, 75, 0) + (-15, -50, 25), spine=-18, neck=8, head=6, x=0.04,
         ears=(14, 10))
    # 5: near foot lifts and swings forward, weapon high
    pose(5, (110, 40, -55) + (55, -70, -10), (35, 75, 0) + (-25, -35, 20), spine=-12, neck=6, head=10, x=0.14,
         lift=0.03, ears=(-6, -8))
    # 7: near heel plants
    pose(7, (115, 40, -55) + (35, -12, -12), (35, 75, 0) + (-30, -20, 15), spine=-10, neck=6, head=10, x=0.30,
         ears=(4, 2))
    # 9: weight onto the front foot, the back foot slides up
    pose(9, (110, 40, -55) + (22, -35, 10), (32, 78, 0) + (-20, -45, 25), spine=-14, neck=8, head=8, x=0.40,
         ears=(16, 12))
    # 11 ... 23: on guard, weapon raised out in front, past the nose (overhead, the short arm put the fist on his brow), small settle
    for f, b in ((11, 0), (15, 2), (19, 0), (23, 1)):
        pose(f, (110 - b, 40 + b, -55) + (25, -40, 12), (30, 80, 0) + (-15, -45, 25), spine=-14 + b, neck=8,
             head=8, x=0.42, ears=(10 + 3 * b, 8))
    face(1, eyes=4, brows=4, mouth=3, hands=(4, 1))
    face(5, mouth=2)
    face(15, mouth=3)
    face(21, mouth=2)


def teabag():
    """Shot 01 gag, 12 f loop: standing astride the fallen boy's head, it squats down onto it and back up, fists on
    its hips, grinning. Feet flat and planted: the heel's x is pinned, the root slides to keep it there."""
    legs = {"up": (6, -8), "half": (48, -85), "down": (88, -140), "low": (92, -148)}
    arms = {"up": (-30, 100, 10), "half": (-34, 104, 10), "down": (-40, 110, 10), "low": (-40, 112, 10)}
    spine = {"up": -4, "half": -14, "down": -24, "low": -26}
    ears = {"up": (-8, -6), "half": (6, 4), "down": (16, 12), "low": (20, 16)}
    heel0 = sole_points("R", *legs["up"], 2)[0].x

    def leg(k, d=0):
        th, sh = legs[k][0] + d, legs[k][1]
        return th, sh, -(th + sh)  # foot flat on the ground

    for f, k in ((1, "up"), (3, "half"), (5, "down"), (7, "low"), (9, "half"), (11, "up"), (13, "up")):
        near, far = leg(k), leg(k, 4)
        x = heel0 - sole_points("R", *near)[0].x
        pose(f, arms[k] + near, arms[k] + far, spine=spine[k], neck=-spine[k] // 2, head=4, x=x, ears=ears[k])
    face(1, eyes=1, brows=1, mouth=1, hands=(4, 1))
    face(5, mouth=4)   # down: a hooting laugh
    face(9, mouth=1)


action("goblin_side_teabag", 12, teabag)
action("goblin_side_idle", 72, idle)
action("goblin_side_shieldwall", 48, shieldwall)
action("goblin_side_step", 24, step, cyclic=False)
arm.animation_data.action = action("goblin_side_run", 12, run)
scene.frame_set(1)

top = W(head_top).z
cam.location = (0.2, -10, 1.75)
cam_data.ortho_scale = 4.2 * 16 / 9

adjust.pieces(bpy.data.objects, HERE)  # piece placements saved in the live view
bpy.ops.wm.save_as_mainfile(filepath=str(BLEND), compress=True)
json.dump(AXIS, open(PIECES / "axes.json", "w"))
print("rig built:", len(arm.pose.bones), "bones,", len(parts_coll.objects), "pieces; head top", round(top, 3),
      "head bone tail", round((arm.matrix_world @ arm.data.bones["head"].tail_local).z, 3),
      "eye", round(W(add(lay["head"], J("head", "face_eye"))).z, 3))

problems = []
for act in ("goblin_side_run", "goblin_side_idle", "goblin_side_shieldwall", "goblin_side_step"):
    arm.animation_data.action = bpy.data.actions[act]
    problems += [f"{act}: {p}" for p in draw_order.check(scene, [1, 5, 9, 13, 21])]
arm.animation_data.action = bpy.data.actions["goblin_side_run"]
scene.frame_set(1)
print("DRAW ORDER:", "ok" if not problems else "\n".join(problems[:20]))
if problems:
    raise SystemExit(1)
