"""Shot 01, test: the four see the boy go down, then run.

  1-60    collage, FRONT puppets: four panels side by side (Far Reacher, Hilda, Kramus, Zug), big faces against the
          cliff; they pop in one after the other already in shock, then harden (angry, gritted); Far Reacher shouts a word.
          Each puppet is clipped to its panel by its materials (clip_x), so a shoulder never spills into the next panel
  61-144  cutaway, what he sees: Chadbjorn face down on the shingle, head to the left, his face turned to us (the front
          puppet's head, chad_head_ko.py); goblins run round him (close to the lens: only their legs show); the slinger
          runs in, stops astride his head, squats on it four times (teabag), the last squat held (a fart), runs off
  145-264 the run, left -> right in front of looping layers (below): Far Reacher (the camera follows him) and, a
          little farther back on the shingle (higher, drawn behind), Hilda, Zug and Kramus (RUNNERS), each at its own
          speed: Zug pulls ahead (he will jump on a rock), Hilda a bit slower than him, Kramus falls behind
Each part has its own set, far apart on X; one camera jumps between them (hard cuts).

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/shot_01_test.py
    -> shot-01-test.blend; then render with -a (frames 1-END) and encode with cutout/encode.py

Background (bg01_loop.py), back to front, each following the camera at its FOLLOW fraction (1 = stuck to the camera,
0 = still, like the ground under his feet, < 0 = passes faster than the ground):
  sky     assets/bg01-sky.png         FOLLOW_SKY
  cliff   assets/bg01-loop-cliff.png  FOLLOW_CLIFF, tiled; pines along its top
  ground  assets/bg01-loop-ground.png 0, tiled: shingle + the rocks at the cliff's foot; GROUND_ROW is z = 0 (the feet)
  front   assets/rocks/*.png          FOLLOW_FRONT, big rocks cut by the bottom of the frame, in front of him
Tune by eye: the FOLLOW_* values, CLIFF_H / CLIFF_FOOT_Z, FRONT_*, RUN_SPEED (feet sliding?), the camera.
"""
import math
import random
import sys
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
ASSETS = HERE / "assets"
CUT = HERE.parents[4] / "rules/art/characters/cutout"
sys.path.insert(0, str(CUT))
import cast  # noqa: E402

BLEND = HERE / "shot-01-test.blend"
T_CU, T_CUT = 1, 61      # collage, cutaway (first frames)
CUT_N = 84               # cutaway frames: the slinger runs in (GOB_IN), teabags (GOB_BAGS loops of 12, the last squat
                         # held GOB_HOLD frames at its lowest: a fart), runs off left
T_RUN = T_CUT + CUT_N    # the run (first frame)
GOB_IN, GOB_BAGS, GOB_HOLD = 16, 4, 12
GOB_STEP = 0.36          # goblin run: ground covered per frame, rig units (its sole travel; x the scale)
FEET_PASSES = ((2, -1), (24, -1), (40, -1), (76, -1))  # cutaway: big goblins close to the lens, only legs in frame,
                                                        # all running left: (frame into the cutaway, direction -1 = right to left)
RUN_N = 120              # frames of run
END = T_RUN + RUN_N - 1
CU_X, CUT_X = -60.0, -120.0  # where the collage and cutaway sets stand
CUT_ORTHO = 5.0
HEAD_DROP = 0.15         # Far Reacher's front head lowered along its bone (rig units)
# the collage: one camera sees four panels (COL_ORTHO wide: COL_ORTHO / 4 each, 4.5 high at 8)
COL_ORTHO = 8.0
COL_Z = 30.0             # the collage set's height (clear of everything): the frame's middle
GUTTER = 0.06            # half the black gap between panels, units (240 px per unit at 8: ~29 px gaps)
FACE_H = 2.3             # each head this tall in its panel (puppets scaled to it, whatever their cast height)
FACE_Z = 0.25            # head centre above the panel's middle
CLIFF_COL_H = 6.0        # each panel's cliff backdrop, height in units (the cliff close behind)
# left to right: (character, frame it pops in, its faces (frame, (eyes, brows, mouth)), cliff backdrop x shift)
#   eyes 0 open, 1 smug, 2 closed, 3 scared, 4 angry | brows 0 neutral, 1 vain, 2 scared, 3 frown, 4 none (angry eyes
#   draw their own) | mouth 0 pout, 1 smirk, 2 scream, 3 gritted, 4 oh, 5 flat
PANELS = [
    ("far-reacher", 1, ((1, (3, 2, 4)), (27, (4, 3, 3)), (35, (4, 3, 2)), (45, (4, 3, 3))), 0.0),  # the word: 35-44
    ("hilda", 4, ((4, (3, 2, 2)), (30, (4, 4, 3))), 2.5),
    ("kramus", 7, ((7, (0, 2, 4)), (32, (4, 3, 3))), -2.0),
    ("zug", 10, ((10, (3, 2, 4)), (29, (4, 4, 3))), 1.2),
]
# the run: the others beside Far Reacher (character, x from him, z (higher = farther up the shingle), depth y
# (+ = drawn behind), run-cycle phase in frames: their legs out of step with his)
# the run: the others beside Far Reacher (character, x from him at the start, x from him at the end (eased between:
# their speeds change), z (higher = farther up the shingle), depth y (+ = drawn behind), run-cycle phase in frames:
# their legs out of step with his). The frame shows him -5.5 to +9.5. Hilda's pack sticks out 1.2 behind her rig,
# Kramus' spear 2.3 ahead of his
RUNNERS = [
    ("hilda", -2.2, -3.0, 0.15, 0.3, 4),   # a bit slower than him: drifts back, still ahead of Kramus
    ("kramus", -4.6, -6.5, 0.55, 0.45, 2),  # falls behind, half out of frame at the end
    ("zug", 1.8, 6.0, -0.45, -0.3, 7),      # pulls ahead; nearer the camera (the water side), drawn in front of him
]
RUNNER_SIZE = {"hilda": 0.9}  # this shot only: x the cast scale (her hat made her read as tall as him)
K = 12.0 / 1536          # ground: units per px (puppet ~2.7 u tall)
GROUND_PX = (2328, 1100)
GROUND_ROW = 866         # ground px row where the feet run (the shingle band is rows 674-1100)
CLIFF_PX = (2328, 1536)
CLIFF_H = 5.9            # cliff image height in units, pines included (farther away: smaller than the ground's scale)
CLIFF_FOOT_ROW = 1329
CLIFF_FOOT_Z = 1.3       # just under the shingle's back edge (z 1.5), hidden by the rocks there
FOLLOW_SKY, FOLLOW_CLIFF, FOLLOW_FRONT = 0.85, 0.5, -0.7
SKY_H = 18.0
FRONT_K = K * 0.6        # foreground rocks: units per px
FRONT_Z = -2.3           # their bottoms (the frame's bottom edge is z -1.2)
FRONT_GAP = (3.0, 8.0)   # units between foreground rocks
FRONT_ROCKS = ["boulder", "rocks-pair", "rock-seaweed", "rock-tall-b", "boulder-b", "rock-cracked", "slab-b"]
RUN_SPEED = 4.6          # units per second
CAM_LEAD = 2.0           # camera ahead of him
ORTHO = 15.0
CHAR, RIG, ACTION = "far-reacher", "FarReacher_side.rig", "far-reacher_side_greatsword_run"
X_START = 0.0

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.name = "Shot 01 test"
r = scene.render
r.resolution_x, r.resolution_y, r.fps = 1920, 1080, 24
scene.frame_start, scene.frame_end = 1, END
r.engine = "BLENDER_EEVEE"
scene.eevee.taa_render_samples = 16
scene.view_settings.view_transform = "Standard"


def image_mat(path, method="BLENDED"):
    img = bpy.data.images.load(str(path))
    img.pack()
    mat = bpy.data.materials.new(path.stem)
    mat.surface_render_method = method
    nt = mat.node_tree
    nt.nodes.clear()
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    em, tr = nt.nodes.new("ShaderNodeEmission"), nt.nodes.new("ShaderNodeBsdfTransparent")
    mix, out = nt.nodes.new("ShaderNodeMixShader"), nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(tex.outputs["Color"], em.inputs["Color"])
    nt.links.new(tex.outputs["Alpha"], mix.inputs["Fac"])
    nt.links.new(tr.outputs[0], mix.inputs[1])
    nt.links.new(em.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs["Surface"])
    return mat


def plane(name, path, x0, z0, w, h, y):
    """Image plane, bottom-left corner at (x0, z0), W x H units, at depth Y (+ = farther)."""
    me = bpy.data.meshes.new(name)
    me.from_pydata([(0, 0, 0), (w, 0, 0), (w, 0, h), (0, 0, h)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new()
    for loop, co in zip(uv.data, [(0, 0), (1, 0), (1, 1), (0, 1)]):
        loop.uv = co
    me.materials.append(image_mat(path))
    ob = bpy.data.objects.new(name, me)
    ob.location = (x0, y, z0)
    scene.collection.objects.link(ob)
    return ob


# ------------------------------------------------------------------ set
cam_x0 = X_START + CAM_LEAD
travel = RUN_SPEED * (RUN_N - 1) / 24
half_w = ORTHO / 2 + 1


def layer(name, follow):
    """An empty that follows the camera at FOLLOW; the layer's planes are its children."""
    ob = bpy.data.objects.new(name, None)
    scene.collection.objects.link(ob)
    ob["follow"] = follow
    return ob


def span(follow):
    """Layer-local x range seen over the shot."""
    lo = min(cam_x0 - half_w, cam_x0 + travel * (1 - follow) - half_w)
    hi = max(cam_x0 + half_w, cam_x0 + travel * (1 - follow) + half_w)
    return lo, hi


def tiles(parent, path, tile_w, tile_h, z0, y, follow):
    lo, hi = span(follow)
    x = math.floor(lo / tile_w) * tile_w
    i = 0
    while x < hi:
        ob = plane(f"{parent.name}.{i}", path, x, z0, tile_w, tile_h, y)
        ob.parent = parent
        x += tile_w
        i += 1


layers = []
sky_img = bpy.data.images.load(str(ASSETS / "bg01-sky.png"), check_existing=True)
sky_w = SKY_H * sky_img.size[0] / sky_img.size[1]
sky = layer("bg01.sky", FOLLOW_SKY)
plane("bg01.sky.0", ASSETS / "bg01-sky.png", cam_x0 - sky_w / 2, 2.0 - SKY_H * (1536 - 691) / 1536, sky_w, SKY_H,
      12.0).parent = sky
layers.append(sky)

kc = CLIFF_H / CLIFF_PX[1]
cliff = layer("bg01.cliff", FOLLOW_CLIFF)
tiles(cliff, ASSETS / "bg01-loop-cliff.png", CLIFF_PX[0] * kc, CLIFF_H, CLIFF_FOOT_Z - (CLIFF_PX[1] - CLIFF_FOOT_ROW) * kc, 8.0,
      FOLLOW_CLIFF)
layers.append(cliff)

ground = layer("bg01.ground", 0.0)
tiles(ground, ASSETS / "bg01-loop-ground.png", GROUND_PX[0] * K, GROUND_PX[1] * K, -(GROUND_PX[1] - GROUND_ROW) * K,
      4.0, 0.0)

front = layer("bg01.front", FOLLOW_FRONT)
rng = random.Random(7)
lo, hi = span(FOLLOW_FRONT)
x = lo + 3.0
i = 0
while x < hi:
    nm = FRONT_ROCKS[i % len(FRONT_ROCKS)]
    img = bpy.data.images.load(str(ASSETS / "rocks" / f"{nm}.png"), check_existing=True)
    w, h = img.size[0] * FRONT_K, img.size[1] * FRONT_K
    plane(f"bg01.front.{nm}.{i}", ASSETS / "rocks" / f"{nm}.png", x, FRONT_Z, w, h, -3.0).parent = front
    x += w + rng.uniform(*FRONT_GAP)
    i += 1
layers.append(front)

# ------------------------------------------------------------------ puppets
from bpy_extras import anim_utils  # noqa: E402


def append(char_dir, blend_name, actions=()):
    with bpy.data.libraries.load(str(CUT / char_dir / blend_name), link=False) as (src, dst):
        dst.collections = [c for c in src.collections if "Side" in c]
        dst.actions = [a for a in src.actions if a in actions]
    for c in dst.collections:
        scene.collection.children.link(c)
    return dst.collections


def hold_keys(idb):
    ad = idb.animation_data
    for fc in anim_utils.action_get_channelbag_for_slot(ad.action, ad.action_slot).fcurves:
        for k in fc.keyframe_points:
            k.interpolation = "CONSTANT"


def parts_bounds(colls):
    """World (min x, max x, min z) of the visible pieces at the current frame, deformation included."""
    dg = bpy.context.evaluated_depsgraph_get()
    xs, zs = [], []
    for c in colls:
        for ob in c.all_objects:
            if ob.type != "MESH":
                continue
            ev = ob.evaluated_get(dg)
            if ev.hide_render:
                continue
            for v in ev.to_mesh().vertices:
                w = ev.matrix_world @ v.co
                xs.append(w.x)
                zs.append(w.z)
            ev.to_mesh_clear()
    return min(xs), max(xs), min(zs)


# Far Reacher, side puppet: the run (off stage until then)
fr_colls = append(f"{CHAR}-side", f"{CHAR}-side-cutout.blend", (ACTION,))
rig = bpy.data.objects[RIG]
rig.show_in_front = False
rig.animation_data_clear()
rig.animation_data_create()
size = cast.scale(CHAR)
rig.scale = (size,) * 3
x_start = X_START
# held (CONSTANT) keys every frame: the side puppet plays on 1s (STEP = 1)
for f in range(1, END + 1):
    rig.location = (x_start + RUN_SPEED * (f - T_RUN) / r.fps if f >= T_RUN else CU_X - 30, 0, 0)
    rig.keyframe_insert("location", frame=f)
rig.animation_data.action.name = "far-reacher_shot01_move"
hold_keys(rig)
run = rig.animation_data.nla_tracks.new().strips.new("run", 1, bpy.data.actions[ACTION])
run.action_frame_end = 13  # key 13 = key 1: a 12-frame loop (1-12 would drop a frame and snap)
run.repeat = END / 12 + 1

# the others run with him (RUNNERS), side puppets too, each at its own speed
for n, (ch, dx0, dx1, dz, dy, ph) in enumerate(RUNNERS):
    act = f"{ch}_side_run"
    cols = append(f"{ch}-side", f"{ch}-side-cutout.blend", (act,))
    rg = next(o for c in cols for o in c.all_objects if o.type == "ARMATURE")
    rg.show_in_front = False
    rg.animation_data_clear()
    rg.animation_data_create()
    rg.scale = (cast.scale(ch) * RUNNER_SIZE.get(ch, 1.0),) * 3
    for f in range(1, END + 1):
        u = min(max((f - T_RUN) / (RUN_N - 1), 0), 1)
        dx = dx0 + (dx1 - dx0) * u * u * (3 - 2 * u)  # smoothstep: the gap opens or closes, then settles
        rg.location = ((x_start + dx + RUN_SPEED * (f - T_RUN) / r.fps, dy, dz) if f >= T_RUN
                       else (CU_X - 34 - 4 * n, dy, 0))
        rg.keyframe_insert("location", frame=f)
    hold_keys(rg)
    # the cycle played at his average speed (faster runner, quicker legs)
    v = RUN_SPEED + (dx1 - dx0) / (RUN_N / r.fps)
    st = rg.animation_data.nla_tracks.new().strips.new("run", 1 - ph, bpy.data.actions[act])
    st.action_frame_end = 13
    st.repeat = (END + ph) / 12 * v / RUN_SPEED + 1
    st.scale = RUN_SPEED / v

# ------------------------------------------------------------------ the collage: four faces in shock
def clip_x(mat, x0, x1):
    """The material shows only between world x X0 and X1 (its alpha times a window on the shading point's x)."""
    nt = mat.node_tree
    mix = next((n for n in nt.nodes if n.bl_idname == "ShaderNodeMixShader"), None)
    if mix is None or not mix.inputs[0].links:
        return
    src = mix.inputs[0].links[0].from_socket
    geo, sep = nt.nodes.new("ShaderNodeNewGeometry"), nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(geo.outputs["Position"], sep.inputs[0])
    win = None
    for op, edge in (("GREATER_THAN", x0), ("LESS_THAN", x1)):
        m = nt.nodes.new("ShaderNodeMath")
        m.operation = op
        nt.links.new(sep.outputs["X"], m.inputs[0])
        m.inputs[1].default_value = edge
        if win is None:
            win = m
        else:
            both = nt.nodes.new("ShaderNodeMath")
            both.operation = "MULTIPLY"
            nt.links.new(win.outputs[0], both.inputs[0])
            nt.links.new(m.outputs[0], both.inputs[1])
            win = both
    out = nt.nodes.new("ShaderNodeMath")
    out.operation = "MULTIPLY"
    nt.links.new(src, out.inputs[0])
    nt.links.new(win.outputs[0], out.inputs[1])
    nt.links.new(out.outputs[0], mix.inputs[0])


def flat(name, rgb, x0, z0, w, h, y):
    me = bpy.data.meshes.new(name)
    me.from_pydata([(0, 0, 0), (w, 0, 0), (w, 0, h), (0, 0, h)], [], [(0, 1, 2, 3)])
    mat = bpy.data.materials.new(name)
    em = mat.node_tree.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*rgb, 1)
    mat.node_tree.links.new(em.outputs[0], mat.node_tree.nodes["Material Output"].inputs["Surface"])
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    ob.location = (x0, y, z0)
    scene.collection.objects.link(ob)
    return ob


def world_box(objs):
    """World (min x, max x, min z, max z) of these meshes at the current frame, deformation included."""
    dg = bpy.context.evaluated_depsgraph_get()
    xs, zs = [], []
    for ob in objs:
        ev = ob.evaluated_get(dg)
        for v in ev.to_mesh().vertices:
            w = ev.matrix_world @ v.co
            xs.append(w.x)
            zs.append(w.z)
        ev.to_mesh_clear()
    return min(xs), max(xs), min(zs), max(zs)


def keep_away(ob, appear, home):
    """OB at HOME from APPEAR on, 50 units under the collage before (its panel black until it pops in)."""
    for f, loc in ((1, (home[0], home[1], home[2] - 50)), (appear, home)):
        ob.location = loc
        ob.keyframe_insert("location", frame=f)


col_h = COL_ORTHO * 9 / 16
col_w = COL_ORTHO / 4
col_l = CU_X - COL_ORTHO / 2
flat("col.black", (0.01, 0.01, 0.01), col_l - 1, COL_Z - col_h, COL_ORTHO + 2, 2 * col_h, 15.0)  # the gutters
cliff_img = bpy.data.images.load(str(ASSETS / "bg01-loop-cliff.png"), check_existing=True)
for i, (char, appear, faces, cliff_dx) in enumerate(PANELS):
    x0, x1 = col_l + i * col_w + GUTTER, col_l + (i + 1) * col_w - GUTTER
    px = (x0 + x1) / 2
    with bpy.data.libraries.load(str(CUT / char / f"{char}-cutout.blend"), link=False) as (src, dst):
        dst.collections = [c for c in src.collections if c in ("Parts", "Rig")]
        dst.actions = [a for a in src.actions if a == "idle"]
    for c in dst.collections:
        scene.collection.children.link(c)
    colls, idle = dst.collections, dst.actions[0]
    pieces = {ob for c in colls for ob in c.all_objects if ob.type == "MESH"}
    pup = next(o for c in colls for o in c.all_objects if o.type == "ARMATURE")
    for ob in pieces:
        if ob.name.endswith("-border"):  # no sticker outline
            ob.hide_render = ob.hide_viewport = True
    pup.animation_data_clear()
    pup.animation_data_create()
    pup.location, pup.scale = (0, 0, 0), (1, 1, 1)
    if char == "far-reacher":
        pup.pose.bones["head"].location.y = -HEAD_DROP  # the head sits on the shoulders (the neck shows otherwise)
        # pieces moved by hand in Blender (2026-11-30, for the new head.png): (dx, dy, dz) on the piece, rig units
        CU_NUDGE = {"head": (0, 0.010, 0.0614), "hair": (0, 0.020, 0.1314), "hood": (0, 0, -0.0832)}
        CU_FACE_NUDGE = (0, 0, 0.046)  # every eyes / brows / mouth piece
        for ob in pieces:
            d = CU_NUDGE.get(ob.name) or (CU_FACE_NUDGE if ob.name.split(".")[0] in ("eyes", "brows", "mouth") else None)
            if d and not ob.name.endswith("-border"):
                ob.location = [a + b for a, b in zip(ob.location, d)]
    # scaled so the head is FACE_H tall, its centre on the panel's middle (+ FACE_Z)
    bpy.context.view_layer.update()
    head = [ob for ob in pieces if ob.name.split(".")[0] == "head" and not ob.name.endswith("-border")]
    hx0, hx1, hz0, hz1 = world_box(head)
    s = FACE_H / (hz1 - hz0)
    pup.scale = (s,) * 3
    keep_away(pup, appear, (px - s * (hx0 + hx1) / 2, 0, COL_Z + FACE_Z - s * (hz0 + hz1) / 2))
    # the faces over the idle (the active action is evaluated on top of the NLA)
    for f, (eyes, brows, mouth) in faces:
        for prop, v in (("eyes", eyes), ("brows", brows), ("mouth", mouth)):
            pup.pose.bones["head"][prop] = v
            pup.pose.bones["head"].keyframe_insert(f'["{prop}"]', frame=f)
    hold_keys(pup)
    pup.animation_data.nla_tracks.new().strips.new("idle", 1 - 7 * i, idle).repeat = 2  # idles out of step
    # the cliff close behind, a different stretch of it in each panel
    ch_ = CLIFF_COL_H
    cw_ = ch_ * cliff_img.size[0] / cliff_img.size[1]
    bd = plane(f"col.cliff.{char}", ASSETS / "bg01-loop-cliff.png", 0, 0, cw_, ch_, 6.0)
    keep_away(bd, appear, (px - cw_ / 2 + cliff_dx, 6.0, COL_Z - ch_ * 0.62))
    hold_keys(bd)
    sky_ = plane(f"col.sky.{char}", ASSETS / "bg01-sky.png", 0, 0, sky_w * 8 / SKY_H, 8.0, 10.0)  # over the pines
    keep_away(sky_, appear, (px - sky_w * 4 / SKY_H + cliff_dx, 10.0, COL_Z - 4.0))
    hold_keys(sky_)
    for ob in pieces | {bd, sky_}:
        for slot in ob.material_slots:
            if slot.material and not slot.material.get("clipped"):
                clip_x(slot.material, x0, x1)
                slot.material["clipped"] = True

# Chadbjorn, face down on the shingle, head to the left: the side rig at rest, mirrored and turned a quarter
ch_colls = append("chadbjorn-side", "chadbjorn-side-cutout.blend")
chad = next(o for c in ch_colls for o in c.all_objects if o.type == "ARMATURE")
chad.animation_data_clear()
for pb in chad.pose.bones:  # the file keeps the run's first pose: back to rest, laid out straight
    pb.location, pb.rotation_euler, pb.scale = (0, 0, 0), (0, 0, 0), (1, 1, 1)
    pb.rotation_quaternion = (1, 0, 0, 0)
cs = cast.scale("chadbjorn")
chad.scale = (-cs, cs, cs)
CHAD_TILT = -82  # -90 lies flat; the big head props him up, so tilted for the feet to touch too
chad.rotation_euler = (0, math.radians(CHAD_TILT), 0)
chad.location = (CUT_X, 0.0, 0.0)
bpy.context.view_layer.update()
cx0, cx1, cz0 = parts_bounds(ch_colls)
chad.location = (2 * CUT_X - (cx0 + cx1) / 2, 0.0, -cz0)
bpy.context.view_layer.update()
cx0, cx1, _ = parts_bounds(ch_colls)
# his face turned to us: the profile head goes, the front puppet's knocked-out head lies in its place, cheek down
dg = bpy.context.evaluated_depsgraph_get()
side_head = next(o for c in ch_colls for o in c.all_objects if o.name.startswith("side.head"))
ev = side_head.evaluated_get(dg)
pts = [ev.matrix_world @ v.co for v in ev.to_mesh().vertices]
ev.to_mesh_clear()
hx = (min(p.x for p in pts) + max(p.x for p in pts)) / 2
hz = (min(p.z for p in pts) + max(p.z for p in pts)) / 2
hlen = max(p.x for p in pts) - min(p.x for p in pts)  # lying down: the head's height runs along x
face_parts = [ob for c in ch_colls for ob in c.all_objects
              if ob.type == "MESH" and ob.name.split(".")[1] in ("head", "eyes", "brows", "mouth", "neck")]
for ob in face_parts:
    ob.animation_data_clear()  # the expression switches are drivers: they would show a mouth again
    ob.hide_render = ob.hide_viewport = True
ko_img = bpy.data.images.load(str(ASSETS / "chad-head-front-ko.png"), check_existing=True)
kh = hlen * 0.95
kw = kh * ko_img.size[0] / ko_img.size[1]
ko = plane("cut.chad-head-ko", ASSETS / "chad-head-front-ko.png", 0, 0, kw, kh, 0)
for v in ko.data.vertices:  # pivot at the centre
    v.co.x -= kw / 2
    v.co.z -= kh / 2
ko.location = (hx, -0.05, hz)
ko.rotation_euler = (0, math.radians(CHAD_TILT), 0)  # crown to the left, along his body

# the slinger, facing left (mirrored): runs in from the right, stops astride his head, squats on it, runs off left
gb_colls = append("goblin-side", "goblin-side-cutout.blend", ("goblin_side_teabag", "goblin_side_run"))
gob = next(o for c in gb_colls for o in c.all_objects if o.type == "ARMATURE")
gob.animation_data_clear()
gob.animation_data_create()
gs = cast.scale("goblin")
gob.scale = (-gs, gs, gs)  # mirrored: looks left
gob.pose.bones["hand.R"]["weapon"] = 0
gob.pose.bones["hand.L"]["shield"] = 0
GOB_RUN, GOB_BAG = bpy.data.actions["goblin_side_run"], bpy.data.actions["goblin_side_teabag"]


def strip(track, name, act, start, frames):
    st = track.strips.new(name, int(start), act)
    st.action_frame_end = 13  # 12-frame loops (key 13 = key 1)
    st.repeat = frames / 12
    return st


def part(track, name, act, start, a0, a1, frames):
    """Action frames A0-A1 played over FRAMES frames from START (A1 = A0 + 1 and FRAMES > 1: a hold)."""
    st = track.strips.new(name, int(start), act)
    st.action_frame_start, st.action_frame_end = a0, a1
    st.scale = frames / (a1 - a0)
    return st


t_bag = T_CUT + GOB_IN
t_last = t_bag + 12 * (GOB_BAGS - 1)      # the last squat: down (keys 1-7), held at the lowest (key 7), up (7-13)
t_fart = t_last + 6
t_off = t_fart + GOB_HOLD + 6
tr = gob.animation_data.nla_tracks.new()
strip(tr, "run in", GOB_RUN, T_CUT, GOB_IN)
strip(tr, "teabag", GOB_BAG, t_bag, t_last - t_bag)
part(tr, "last down", GOB_BAG, t_last, 1, 7, 6)
part(tr, "held low", GOB_BAG, t_fart, 7, 8, GOB_HOLD)
part(tr, "last up", GOB_BAG, t_fart + GOB_HOLD, 7, 13, 6)
strip(tr, "run off", GOB_RUN, t_off, T_RUN - t_off)
stop_x, v = cx0 + 0.05, GOB_STEP * gs  # on his crown, the face left clear
for f in range(T_CUT, T_RUN):  # moves on 2s, like its drawings
    f2 = f - (f - T_CUT) % 2
    x = stop_x + v * (t_bag - f2) if f2 < t_bag else stop_x - v * max(0, f2 - t_off)
    gob.location = (x, -0.4, 0.0)
    gob.keyframe_insert("location", frame=f)
gob.location = (CU_X - 40, -0.4, 0.0)  # before the cutaway: off stage
gob.keyframe_insert("location", frame=1)
hold_keys(gob)

# the fart: out of his backside (to the right: he faces left) as the last squat bottoms out; swells, drifts up, fades
scene.frame_set(t_fart + 1)
butt = gob.matrix_world @ gob.pose.bones["hips"].head
fart_img = bpy.data.images.load(str(ASSETS / "fart-cloud.png"), check_existing=True)
fw = 0.9 * gs
fh = fw * fart_img.size[1] / fart_img.size[0]
fart = plane("cut.fart", ASSETS / "fart-cloud.png", 0, 0, fw, fh, 0)
for vtx in fart.data.vertices:  # pivot at its left middle: the small puffs, next to his backside
    vtx.co.z -= fh / 2
fnt = fart.data.materials[0].node_tree
fade = fnt.nodes.new("ShaderNodeMath")
fade.operation = "MULTIPLY"
fnt.links.new(fnt.nodes["Image Texture"].outputs["Alpha"], fade.inputs[0])
fnt.links.new(fade.outputs[0], fnt.nodes["Mix Shader"].inputs["Fac"])
FART = [(0.35, 1), (0.6, 1), (0.8, 1), (0.92, 1), (1.0, 1), (1.06, 0.85), (1.1, 0.65), (1.14, 0.4), (1.18, 0.15)]  # on 2s
for f in range(1, END + 1):
    k = (f - t_fart) // 2
    on = 0 <= k < len(FART)
    sc, al = FART[k] if on else (0.0, 0.0)
    fart.location = (butt.x + 0.12 * gs + 0.03 * max(k, 0), -0.45, butt.z - 0.05 + 0.04 * max(k, 0))
    fart.scale = (sc, sc, sc)
    fade.inputs[1].default_value = al
    fart.keyframe_insert("location", frame=f)
    fart.keyframe_insert("scale", frame=f)
    fade.inputs[1].keyframe_insert("default_value", frame=f)
hold_keys(fart)
hold_keys(fnt)

# the others: close to the lens, so big that only their legs show (hips at the top of the frame); they cross the frame and are gone
cut_cam = ((cx0 + cx1) / 2 - 0.6, CUT_ORTHO * 9 / 16 / 2 - 0.5)
frame_l, frame_r = cut_cam[0] - CUT_ORTHO / 2, cut_cam[0] + CUT_ORTHO / 2
frame_top = cut_cam[1] + CUT_ORTHO * 9 / 16 / 2
for n, (c0, d) in enumerate(FEET_PASSES):
    cols = append("goblin-side", "goblin-side-cutout.blend")
    g = next(o for c in cols for o in c.all_objects if o.type == "ARMATURE")
    g.animation_data_clear()
    g.animation_data_create()
    g.pose.bones["hand.R"]["weapon"] = 0
    g.pose.bones["hand.L"]["shield"] = 0
    feet_z = -0.75 + 0.08 * (n % 2)  # the toes brush the bottom of the frame
    hip = g.data.bones["thigh.R"].head_local.z
    big = (frame_top + 0.1 - feet_z) / hip  # the hips just over the top of the frame: legs only
    g.scale = (big * d, big, big)
    gy = -1.4 - 0.2 * (n % 2)
    strip(g.animation_data.nla_tracks.new(), "run", GOB_RUN, T_CUT, CUT_N)
    vb = GOB_STEP * big
    x0 = (frame_l - 1.5 * big) if d > 0 else (frame_r + 1.5 * big)
    for f in range(1, T_RUN):  # on 1s: so close, steps of 2 frames would strobe
        c = f - T_CUT
        g.location = (x0 + d * vb * (c - c0), gy, feet_z) if 0 <= c - c0 < (CUT_ORTHO + 3 * big) / vb else (CU_X - 25 - 2 * n, gy, 0)  # parked between the sets
        g.keyframe_insert("location", frame=f)
    hold_keys(g)

# cutaway set: the run's ground and cliff, still
for k in (-1, 0):
    gw = GROUND_PX[0] * K
    plane(f"cut.ground.{k}", ASSETS / "bg01-loop-ground.png", cx1 + k * gw + 4, -(GROUND_PX[1] - GROUND_ROW) * K, gw,
          GROUND_PX[1] * K, 4.0)
    cw = CLIFF_PX[0] * kc
    plane(f"cut.cliff.{k}", ASSETS / "bg01-loop-cliff.png", cx1 + k * cw + 3, CLIFF_FOOT_Z - (CLIFF_PX[1] - CLIFF_FOOT_ROW) * kc,
          cw, CLIFF_H, 8.0)

# ------------------------------------------------------------------ camera: lateral tracking, layers in parallax
cam_data = bpy.data.cameras.new("Camera")
cam_data.type = "ORTHO"
cam_data.ortho_scale = ORTHO
cam = bpy.data.objects.new("Camera", cam_data)
cam.rotation_euler = (math.pi / 2, 0, 0)
scene.collection.objects.link(cam)
scene.camera = cam
cam_z = ORTHO * 9 / 16 / 2 - 1.2  # the ground about a quarter up from the bottom
for f in range(1, END + 1):  # on 1s too, like the puppet
    if f < T_CUT:
        cam.location, cam_data.ortho_scale = (CU_X, -20, COL_Z), COL_ORTHO
    elif f < T_RUN:
        cam.location, cam_data.ortho_scale = (cut_cam[0], -20, cut_cam[1]), CUT_ORTHO
    else:
        cam.location, cam_data.ortho_scale = (x_start + CAM_LEAD + RUN_SPEED * (f - T_RUN) / r.fps, -20, cam_z), ORTHO
    cam.keyframe_insert("location", frame=f)
    cam_data.keyframe_insert("ortho_scale", frame=f)
    x = max(cam.location.x, cam_x0) if f >= T_RUN else cam_x0
    for lay in layers:
        lay.location.x = (x - cam_x0) * lay["follow"]
        lay.keyframe_insert("location", frame=f)
hold_keys(cam)
hold_keys(cam_data)
for lay in layers:
    hold_keys(lay)

scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(BLEND), compress=True)
print("shot 01 test: END", END, "| size", round(size, 3), "| cliff tile", round(CLIFF_PX[0] * kc, 2), "| ground tile", round(GROUND_PX[0] * K, 2), "| front rocks", i)
