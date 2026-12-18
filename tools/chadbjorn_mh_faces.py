"""Chadbjorn face close-up: grimaces, smile, sad face. 6 s at 24 fps.

Run:  blender -b --gpu-backend opengl --python chad_faces.py -- SCENE.blend OUT_DIR MODE
MODE: units  -> one still per MakeHuman face unit at weight 1 (for reference)
      test   -> a few frames
      all    -> all 144 frames
Needs MPFB2 installed (face-unit targets ship with it).
"""
import bpy, sys, math, os
from pathlib import Path
from mathutils import Vector as V, Quaternion

argv = sys.argv[sys.argv.index("--") + 1:]
SCENE, OUT, MODE = argv[0], Path(argv[1]), argv[2]
bpy.ops.wm.open_mainfile(filepath=SCENE)
scene = bpy.context.scene
body = bpy.data.objects["Chadbjorn"]
rig = bpy.data.objects["Chadbjorn.rig"]
PB = rig.pose.bones
upd = bpy.context.view_layer.update

from bl_ext.user_default.mpfb.services import TargetService  # noqa: E402
import bl_ext.user_default.mpfb as mpfb  # noqa: E402
UNITS = Path(mpfb.__file__).parent / "data" / "targets" / "expression" / "units" / "caucasian"

# ---------------------------------------------------------------- freeze the standing pose (jumping-jack frame 2)
scene.frame_set(2)
basis = {pb.name: (pb.location.copy(), pb.rotation_quaternion.copy()) for pb in PB}
for ob in bpy.data.objects:
    if ob.animation_data:
        ob.animation_data_clear()
    if ob.type == "MESH" and ob.data.shape_keys and ob.data.shape_keys.animation_data:
        ob.data.shape_keys.animation_data_clear()
for pb in PB:
    pb.location, pb.rotation_quaternion = basis[pb.name]
bpy.data.objects["TunicSkirt"].data.shape_keys.key_blocks["spread"].value = 0.0
for n in ("Ground",):
    bpy.data.objects[n].hide_render = True
upd()

# ---------------------------------------------------------------- real hair: MakeHuman bob02 cards, cut flat into a bowl
from bl_ext.user_default.mpfb.services import HumanService, AssetService  # noqa: E402
HAIR_STYLE = os.environ.get("CHAD_HAIR", "bob02")
bpy.data.objects["BowlCut"].hide_render = bpy.data.objects["BowlCut"].hide_viewport = True
before = set(bpy.data.objects)
HumanService.add_mhclo_asset(AssetService.find_asset_absolute_path(f"{HAIR_STYLE}/{HAIR_STYLE}.mhclo", "hair"), body,
                             asset_type="Hair")
hair = [o for o in bpy.data.objects if o not in before and o.type == "MESH"][0]
print("HAIR", hair.name, [m.type for m in hair.modifiers], hair.parent and hair.parent.name)
for m in hair.material_slots:
    nt = m.material.node_tree
    tex, bsdf = nt.nodes["diffuseTexture"], nt.nodes["Principled BSDF"]
    mul = nt.nodes.new("ShaderNodeMix")
    mul.data_type, mul.blend_type = "RGBA", "MULTIPLY"
    mul.inputs["Factor"].default_value = 1.0
    nt.links.new(tex.outputs["Color"], mul.inputs[6])
    mul.inputs[7].default_value = (0.62, 0.42, 0.17, 1)
    nt.links.new(mul.outputs[2], bsdf.inputs["Base Color"])
    nt.links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])
    bsdf.inputs["Roughness"].default_value = 0.62
    m.material.surface_render_method = "DITHERED"
    print("HAIRMAT", [(l.from_node.name, l.to_node.name, l.to_socket.name) for l in nt.links])
brow = bpy.data.objects["Chadbjorn.eyebrow001"]
CUT = max(v.co.z for v in brow.data.vertices) + float(os.environ.get("CHAD_CUT", "0.004"))
import bmesh  # noqa: E402
# scalp under the cards: un-hide it and paint it hair colour (fills the parting and gaps)
cov = body.vertex_groups["covered"]
gi = cov.index
scalp = {v.index for v in body.data.vertices if v.co.z > CUT - 0.004 and any(g.group == gi for g in v.groups)}
cov.remove(list(scalp))
M_SCALP = bpy.data.materials.new("scalp")
M_SCALP.use_nodes = True
sb = M_SCALP.node_tree.nodes["Principled BSDF"]
sb.inputs["Base Color"].default_value = (0.30, 0.19, 0.07, 1)
sb.inputs["Roughness"].default_value = 0.7
body.data.materials.append(M_SCALP)
si = len(body.data.materials) - 1
for poly in body.data.polygons:
    if all(i in scalp for i in poly.vertices):
        poly.material_index = si
bm = bmesh.new()
bm.from_mesh(hair.data)
bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, CUT), plane_no=(0, 0, 1),
                       clear_inner=True)
# the bob has a side parting: keep the full side (x < 0) and mirror it, so the crown is closed
bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(1, 0, 0),
                       clear_outer=True)
bm.to_mesh(hair.data)
bm.free()
mir = hair.modifiers.new("Mirror", "MIRROR")
mir.use_mirror_vertex_groups = True
mir.use_clip = True
with bpy.context.temp_override(object=hair, active_object=hair):
    bpy.ops.object.modifier_move_to_index(modifier=mir.name, index=0)

# ---------------------------------------------------------------- face units as shape keys
if body.data.shape_keys is None:
    body.shape_key_add(name="Basis", from_mix=False)
SK = {}
for f in sorted(os.listdir(UNITS)):
    name = f.replace(".target.gz", "")
    SK[name] = TargetService.load_target(body, str(UNITS / f), weight=0.0, name=name)
print("UNITS", list(SK))

# brows and lashes ride the skin (Surface Deform, bound at rest) so they follow the expressions
rig.data.pose_position = "REST"
upd()
for n in ("Chadbjorn.eyebrow001", "Chadbjorn.eyelashes01"):
    ob = bpy.data.objects[n]
    ob.modifiers.remove(ob.modifiers["Armature"])
    sd = ob.modifiers.new("Skin", "SURFACE_DEFORM")
    sd.target = body
    with bpy.context.temp_override(object=ob, active_object=ob):
        bpy.ops.object.modifier_move_to_index(modifier=sd.name, index=0)
    with bpy.context.temp_override(object=ob, active_object=ob, selected_objects=[ob]):
        bpy.ops.object.surfacedeform_bind(modifier=sd.name)
    upd()
    print("BOUND", n, sd.is_bound)
rig.data.pose_position = "POSE"
upd()

# ---------------------------------------------------------------- camera and light for the close-up
head_w = rig.matrix_world @ PB["head"].head
face = head_w + V((0, -0.035, 0.055))
target = bpy.data.objects["CamTarget"]
target.location = face
pivot = bpy.data.objects["CamPivot"]
pivot.rotation_euler = (0, 0, 0)
cam = bpy.data.objects["Camera"]
cam.parent = None
cam.data.lens = 75
cam.location = face + V((0.42, -1.45, 0.04))
cam.data.dof.use_dof = True
cam.data.dof.focus_object = target
cam.data.dof.aperture_fstop = 2.8

key = bpy.data.objects.new("Key", bpy.data.lights.new("Key", "AREA"))
key.data.energy, key.data.size = 35, 0.9
key.data.color = (1.0, 0.94, 0.86)
key.location = face + V((-0.9, -1.1, 0.5))
scene.collection.objects.link(key)
rim = bpy.data.objects.new("Rim", bpy.data.lights.new("Rim", "AREA"))
rim.data.energy, rim.data.size = 25, 0.5
rim.data.color = (0.85, 0.9, 1.0)
rim.location = face + V((0.7, 0.9, 0.35))
scene.collection.objects.link(rim)
for l in (key, rim):
    c = l.constraints.new("TRACK_TO")
    c.target = target
    c.track_axis, c.up_axis = "TRACK_NEGATIVE_Z", "UP_Y"
bpy.data.objects["Sun"].data.energy = 1.2

r = scene.render
r.engine = "BLENDER_EEVEE"
r.image_settings.file_format = "PNG"
scene.render.fps = 24


def render(path):
    r.filepath = str(path)
    bpy.ops.render.render(write_still=True)


if MODE == "hair":
    r.resolution_x, r.resolution_y = 960, 540
    scene.eevee.taa_render_samples = 32
    for i, ang in enumerate((0, 50, 160)):
        a = math.radians(ang)
        off = V((0.42, -1.45, 0.04))
        cam.location = face + V((off.x * math.cos(a) - off.y * math.sin(a), off.x * math.sin(a) + off.y * math.cos(a), 0.04))
        render(OUT / f"hair_{i}.png")
    sys.exit(0)

if MODE == "units":
    r.resolution_x = r.resolution_y = 540
    scene.eevee.taa_render_samples = 16
    (OUT / "units").mkdir(parents=True, exist_ok=True)
    render(OUT / "units" / "_neutral.png")
    for n, k in SK.items():
        k.value = 1.0
        render(OUT / "units" / f"{n}.png")
        k.value = 0.0
    sys.exit(0)

# ---------------------------------------------------------------- expressions
# each expression: face-unit weights + head motion (pitch, yaw, roll in degrees)
EXPR = {
    "neutral": ({}, (0, 0, 0)),
    "scrunch": ({  # grimace 1: nose wrinkled, eyes squeezed, lips stretched
        "nose-compression": 1.0, "nose-left-elevation": 1.0, "nose-right-elevation": 1.0,
        "eye-left-slit": 1.0, "eye-right-slit": 1.0, "eyebrows-left-down": 1.0, "eyebrows-right-down": 1.0,
        "mouth-retraction": 0.9, "mouth-upward-retraction": 1.0, "neck-platysma": 1.0, "mouth-part-later": 0.5,
        "eye-left-closure": 0.3, "eye-right-closure": 0.3,
    }, (4, -6, 3)),
    "pout": ({  # grimace 2: lopsided duck face, one brow up
        "mouth-protusion": 1.0, "mouth-pursing": 0.9, "mouth-eversion": 0.5,
        "eyebrows-right-up": 1.0, "eyebrows-left-down": 0.6, "eye-left-slit": 0.5,
        "eye-right-opened-up": 0.6,
    }, (-3, 9, -6)),
    "smile": ({  # big honest grin
        "mouth-corner-puller": 1.0, "mouth-elevation": 0.4, "mouth-part-later": 0.5,
        "eye-left-slit": 0.45, "eye-right-slit": 0.45, "eyebrows-left-extern-up": 0.3,
        "eyebrows-right-extern-up": 0.3,
    }, (-5, 3, 2)),
    "sad": ({  # brows knit up, mouth corners down, eyes lowered
        "eyebrows-left-inner-up": 1.0, "eyebrows-right-inner-up": 1.0,
        "mouth-depression": 1.0, "mouth-depression-retraction": 0.5, "mouth-compression": 0.3,
        "eye-left-closure": 0.35, "eye-right-closure": 0.35, "neck-platysma": 0.3,
    }, (9, -4, -2)),
}
# keyframes (frame, expression); holds between, eased changes
TIMELINE = [(0, "neutral"), (10, "neutral"), (20, "scrunch"), (36, "scrunch"),
            (46, "pout"), (62, "pout"), (74, "smile"), (98, "smile"),
            (110, "sad"), (138, "sad"), (144, "sad")]
N = 144


def ease(t):
    return t * t * (3 - 2 * t)


def state(f):
    for (f0, a), (f1, b) in zip(TIMELINE, TIMELINE[1:]):
        if f0 <= f <= f1:
            t = ease((f - f0) / (f1 - f0)) if f1 > f0 else 1
            return a, b, t
    return TIMELINE[-1][1], TIMELINE[-1][1], 1


HEAD0 = PB["head"].rotation_quaternion.copy()
NECK0 = PB["neck_01"].rotation_quaternion.copy()


def apply(f):
    a, b, t = state(f)
    wa, ha = EXPR[a]
    wb, hb = EXPR[b]
    for n, k in SK.items():
        k.value = (1 - t) * wa.get(n, 0) + t * wb.get(n, 0)
    # blink once in the neutral hold and once in the smile hold
    for bf in (6, 86):
        u = abs(f - bf) / 3
        if u < 1:
            for s in ("left", "right"):
                k = SK[f"eye-{s}-closure"]
                k.value = max(k.value, 1 - u * u)
    p, y, rl = [(1 - t) * x + t * z for x, z in zip(ha, hb)]
    # small living sway on top
    p += 0.8 * math.sin(2 * math.pi * f / 72)
    y += 0.6 * math.sin(2 * math.pi * f / 96 + 1)
    # head bone local axes: y up the bone, x to the side, z forward-ish
    q = Quaternion((1, 0, 0), math.radians(p * 0.6)) @ Quaternion((0, 1, 0), math.radians(y * 0.6)) @ \
        Quaternion((0, 0, 1), math.radians(rl * 0.6))
    PB["head"].rotation_quaternion = HEAD0 @ q
    qn = Quaternion((1, 0, 0), math.radians(p * 0.4)) @ Quaternion((0, 1, 0), math.radians(y * 0.4))
    PB["neck_01"].rotation_quaternion = NECK0 @ qn


for f in range(N):
    apply(f)
    for k in SK.values():
        k.keyframe_insert("value", frame=f)
    for n in ("head", "neck_01"):
        PB[n].keyframe_insert("rotation_quaternion", frame=f)
scene.frame_start, scene.frame_end = 0, N - 1

r.resolution_x, r.resolution_y = 1920, 1080
scene.eevee.taa_render_samples = 48
OUT.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(OUT / "chadbjorn-visage.blend"))
frames = range(N) if MODE == "all" else [int(x) for x in MODE.split(",")]
for f in frames:
    scene.frame_set(f)
    render(OUT / "frames" / f"{f:04d}.png")
