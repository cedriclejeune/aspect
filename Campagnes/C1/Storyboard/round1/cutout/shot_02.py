"""Shot 02, three set-ups (T_CUT1, T_CUT2): wide | medium on Hilda throwing | medium full, the hit: the goblin reels and
tips over, stunned, Far Reacher set to strike. The wide: the run of shot 01 goes on, same side view. A big sea rock comes in at the front; Zug jumps
on it, climbs it and stands on top; Far Reacher runs on behind it and comes out the other side; Hilda brakes, takes a
rock off her pack, whirls her sling and throws it over the sea rock at the goblin by Chadbjorn. Meanwhile the camera
slowly pulls back and stops: surf along the bottom, the goblins and Chadbjorn lying on the right.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/shot_02.py   -> shot-02.blend
    ./render_02.sh                                                                    -> render/shot-02.mp4

Opens shot-01-test.blend (run shot_01_test.py first if it changed), drops its collage and cutaway, and carries on from
its last frame (264): shot 02 is frames 265-END. Times below (T_*) are frames into the shot: 0 = frame 264.
Depth y: cliff 8, shingle 4, wash 3.8, Kramus .45, Hilda .3, Far Reacher 0, sea rock -.15, Zug -.3, waves -3.2 and nearer.
Waves: shot02_assets.py (art: prompts/sea-rock.txt, prompts/wave-bands.txt).
"""
import ast
import json
import math
import sys
from pathlib import Path

import bpy
from bpy_extras import anim_utils
from mathutils import Vector

HERE = Path(__file__).resolve().parent
ASSETS = HERE / "assets"
CUT = HERE.parents[4] / "rules/art/characters/cutout"
sys.path.insert(0, str(CUT))
import cast  # noqa: E402

BLEND = HERE / "shot-02.blend"
F0 = 264                 # shot 01's last frame
END_T = 320              # length, frames
END = F0 + END_T
# camera
CAM_X0, CAM_X1 = None, 43.0      # X0 read from the file
ORTHO0, ORTHO1 = 15.0, 29.0
BOT0, BOT1 = -1.2, -6.0          # the frame's bottom edge
T_CUT1, T_CUT2 = 120, 157        # cuts: wide | Hilda throws (medium) | the hit (medium full)
HIL_CAM, HIL_ORTHO = (33.9, 1.95), 4.6      # frame's middle, width
HIT_CAM, HIT_ORTHO = (48.7, 1.75), 9.4
# the cut, in slow motion (300): set-up 3 goes on. Frames: the world slows and darkens, the blade starts, snaps, bites;
# then after the bite film time runs at 1 for BITE_N frames, at SLOW until T_FAST, then back to 1
T_SLOW, T_SNAP, T_BITE, BITE_N, SLOW, T_FAST = 196, 220, 224, 3, 0.11, 284
PUSH_CAM, PUSH_ORTHO = (49.8, 1.75), 8.2  # the slow push in, done at T_FAST
DARK = 0.5                       # how dark the background gets
CUT_ANGLE = -35                  # the cut's line in the picture, degrees
T_CAM = 115                      # at rest from here
# sea rock: left face x, base z, height
ROCK_X, ROCK_Z, ROCK_H = 35.0, -3.3, 7.8
ROCK_SQUEEZE = 0.88              # its width against the drawing's
LIP = 0.955                      # where feet stand on its top, fraction of the height
FACE_DX = 0.3                    # its left face above the weed, right of the drawing's left edge
# Zug
T_JUMP, JUMP_N = 29, 8
CLIMB_N = 28
UP_N, STRIDE_N = 16, 14           # getting up on top, then a few strides across it
ZUG_X = 38.3                      # where he stops on the rock
# Far Reacher, Hilda, Kramus
V = 4.6 / 24
FAR_V1 = 4.0 / 24               # Far Reacher's speed, eased to by frame 80
HILDA_X = 33.4
T_WHIRL, WHIRL_N, TURNS = 122, 26, 3
KRAMUS_X, KRAMUS_V = 29.6, 3.7 / 24
# the other side
GOB_X, GOB_Z = 49.6, -0.3        # the goblin Hilda hits: out in front of the others
CHAD_X, CHAD_Z, CHAD_Y = 55.6, 0.35, 0.7  # the middle of Chadbjorn: behind the goblins, up the shingle
WALL = [(51.2, 0.1, 0.35, 1, 1, 1), (51.8, -0.6, -0.2, 2, 2), (52.7, 0.0, 0.25, 1, 0), (53.3, -0.75, -0.25, 2, 0, 2), (51.7, 0.4, 0.45, 1, 2)]  # x, z, y, weapon, shield, hat: W2 W3 W4 W5 W6
HIT_T = 163
BREAK_END = 148
WALL_BACK = 2.3                   # how far right the wall stands in the hit shot
FAR_HIT = (44.6, 46.75, 18)       # in the hit shot: Far Reacher from x to x over this many frames, then set to strike
# two of the wall (index in WALL) break off and run for the sea rock: frame they start, where they are at the end (x, z)
BREAK = {2: (104, 43.6, -1.3), 3: (98, 42.4, -0.9)}
STONE_D = 0.42                   # the stone's size
WAVE_K = 0.0134                  # units per px
# name, z of the drawing's bottom, depth, scale, parallax (layer follow), sway (x, z), period (frames), phase
WAVES = [("wash", -5.79, 3.8, 0.8, 0.0, (0.5, 0.1), 60, 0.0),
         ("mid", -6.6, -3.2, 1.0, 0.0, (0.4, 0.14), 48, 0.3),
         ("big", -7.6, -3.6, 1.0, -0.08, (0.5, 0.16), 56, 0.65),
         ("mid", -9.4, -4.0, 1.15, -0.16, (0.6, 0.18), 64, 0.1)]
# crashes on the rock: x, z of the foot, width, first frame, period
CRASHES = [(35.4, -3.2, 4.6, 22, 52), (43.8, -3.2, 5.2, 44, 46), (39.5, -3.3, 5.0, 66, 60)]

# constants and helpers shared with shot 01, read out of its source
SHOT1 = ast.parse((HERE / "shot_01_test.py").read_text())
for node in SHOT1.body:
    if isinstance(node, ast.FunctionDef) and node.name in ("image_mat", "plane", "hold_keys", "parts_bounds"):
        exec(compile(ast.Module([node], []), "shot_01", "exec"))
    if isinstance(node, ast.Assign) and all(isinstance(t, ast.Name) for t in node.targets) and node.targets[0].id in (
            "K", "GROUND_PX", "GROUND_ROW", "CLIFF_PX", "CLIFF_H", "CLIFF_FOOT_ROW", "CLIFF_FOOT_Z", "kc", "FOLLOW_CLIFF"):
        exec(compile(ast.Module([node], []), "shot_01", "exec"))
    if isinstance(node, ast.Assign) and "FOLLOW_CLIFF" in ast.unparse(node.targets[0]) and "," in ast.unparse(node.targets[0]):
        exec(compile(ast.Module([node], []), "shot_01", "exec"))

bpy.ops.wm.open_mainfile(filepath=str(HERE / "shot-01-test.blend"))
scene = bpy.context.scene
scene.name = "Shot 02"
scene.frame_start, scene.frame_end = F0 + 1, END
scene.frame_set(F0)

# ------------------------------------------------------------------ drop the collage and the cutaway
KEEP = {"FarReacher_side.rig", "Hilda_side.rig", "Kramus_side.rig", "Zug_side.rig", "Chadbjorn_side.rig"}
gone = []
for ob in bpy.data.objects:
    if ob.type == "ARMATURE" and ob.name not in KEEP:
        gone += [ob, *ob.children_recursive]
    elif ob.name.startswith("col.") or (ob.name.startswith("cut.") and "chad-head" not in ob.name):
        gone.append(ob)
for ob in set(gone):
    bpy.data.objects.remove(ob, do_unlink=True)


def smooth(u):
    u = min(max(u, 0), 1)
    return u * u * (3 - 2 * u)


def key_loc(ob, t, loc):
    ob.location = loc
    ob.keyframe_insert("location", frame=F0 + t)


def finish(idb):
    hold_keys(idb)


def clip(rig, act, t, a0, a1, frames=None, repeat=1.0):
    """A clip on a track of its own (over the earlier ones) from shot frame T; once through A0-A1 takes FRAMES."""
    st = rig.animation_data.nla_tracks.new().strips.new(act.name, F0 + t, act)
    st.action_frame_start, st.action_frame_end = a0, a1
    st.scale = (frames or a1 - a0) / (a1 - a0)
    st.repeat = repeat
    st.extrapolation = "HOLD_FORWARD"
    st.blend_type = "REPLACE"
    return st


def actions(char, *names):
    with bpy.data.libraries.load(str(CUT / f"{char}-side" / f"{char}-side-cutout.blend"), link=False) as (src, dst):
        dst.actions = [n for n in src.actions if n in names]
    return {a.name.split(".")[0]: a for a in dst.actions}


# ------------------------------------------------------------------ camera, and the background made longer
cam = scene.camera
CAM_X0 = cam.location.x
cams = {}
for t in range(0, END_T + 1):
    u = min(t / T_CAM, 1)
    h10, h01 = u ** 3 - 2 * u ** 2 + u, 3 * u ** 2 - 2 * u ** 3
    x = CAM_X0 + h10 * V * T_CAM + h01 * (CAM_X1 - CAM_X0)  # leaves at the run's speed, comes to rest
    o = ORTHO0 + (ORTHO1 - ORTHO0) * smooth(u)
    z = BOT0 + (BOT1 - BOT0) * smooth(u) + o * 9 / 32
    if t >= T_CUT1:
        (x, z), o = (HIL_CAM, HIL_ORTHO) if t < T_CUT2 else (HIT_CAM, HIT_ORTHO)
        if t > T_SLOW:
            q = smooth((t - T_SLOW) / (T_FAST - T_SLOW))
            x, z, o = x + (PUSH_CAM[0] - x) * q, z + (PUSH_CAM[1] - z) * q, o + (PUSH_ORTHO - o) * q
        if T_BITE <= t < T_BITE + 5:  # the blow shakes the frame
            sh_ = 0.07 * (T_BITE + 5 - t) / 5 * (-1) ** t
            x, z = x + sh_, z - sh_
    cams[t] = x
    if t:
        key_loc(cam, t, (x, -20, z))
        cam.data.ortho_scale = o
        cam.data.keyframe_insert("ortho_scale", frame=F0 + t)
finish(cam)
finish(cam.data)
layers = {n: bpy.data.objects[n] for n in ("bg01.sky", "bg01.cliff", "bg01.front")}
for ob in layers.values():
    base = ob.location.x
    for t in range(1, END_T + 1):
        key_loc(ob, t, (base + (cams[t] - CAM_X0) * ob["follow"], 0,
                        0.5 * smooth(t / T_CAM) if ob.name == "bg01.sky" else 0))  # its top would show at full width
    finish(ob)

REACH = (CAM_X0 - 9, CAM_X1 + ORTHO1 / 2 + 2)


def more_tiles(parent, path, w, h, z, y):
    """Tiles like shot 01's, on the same grid, where it has none yet."""
    have = {round(c.location.x, 2) for c in parent.children}
    i = math.floor((REACH[0] - 30) / w)
    while i * w < REACH[1]:
        if round(i * w, 2) not in have:
            plane(f"{parent.name}.more{i}", path, i * w, z, w, h, y).parent = parent
        i += 1


more_tiles(layers["bg01.cliff"], ASSETS / "bg01-loop-cliff.png", CLIFF_PX[0] * kc, CLIFF_H,
           CLIFF_FOOT_Z - (CLIFF_PX[1] - CLIFF_FOOT_ROW) * kc, 8.0)
more_tiles(bpy.data.objects["bg01.ground"], ASSETS / "bg01-loop-ground.png", GROUND_PX[0] * K, GROUND_PX[1] * K,
           -(GROUND_PX[1] - GROUND_ROW) * K, 4.0)

# ------------------------------------------------------------------ the sea and its rock
rock_img = bpy.data.images.load(str(ASSETS / "sea-rock.png"), check_existing=True)
rk = ROCK_H / rock_img.size[1]
plane("sea.rock", ASSETS / "sea-rock.png", ROCK_X, ROCK_Z, rock_img.size[0] * rk * ROCK_SQUEEZE, ROCK_H, -0.15)
lip = ROCK_Z + ROCK_H * LIP

for n, (name, z, y, k, follow, (sx, sz), period, ph) in enumerate(WAVES):
    img = bpy.data.images.load(str(ASSETS / f"wave-{name}.png"), check_existing=True)
    w, h = img.size[0] * WAVE_K * k, img.size[1] * WAVE_K * k
    lay = bpy.data.objects.new(f"sea.wave{n}", None)
    scene.collection.objects.link(lay)
    x = REACH[0] - 6 - n * 7.3  # each row's drawing starts elsewhere
    i = 0
    while x < REACH[1] + 10:
        plane(f"sea.wave{n}.{i}", ASSETS / f"wave-{name}.png", x, z, w + 0.01, h, y).parent = lay
        bpy.data.objects[f"sea.wave{n}.{i}"].data.materials[0].surface_render_method = "DITHERED"  # these wide planes sort wrong when blended
        x += w
        i += 1
    for t in range(0, END_T + 1):
        a = 2 * math.pi * ((t - t % 2) / period + ph)  # the rocking on 2s
        key_loc(lay, t, ((cams[t] - CAM_X0) * follow + sx * math.sin(a), 0, sz * math.cos(a)))
    finish(lay)

SPLASH = [(0.35, .25, 1), (0.6, .6, 1), (0.8, 1.0, 1), (0.92, 1.25, 1), (1.0, 1.35, 1), (1.05, 1.3, .9), (1.1, 1.1, .75),
          (1.15, .85, .55), (1.2, .55, .3), (1.22, .35, .12)]  # on 2s: width, height, opacity


def fade_node(ob):
    nt = ob.data.materials[0].node_tree
    m = nt.nodes.new("ShaderNodeMath")
    m.operation = "MULTIPLY"
    nt.links.new(nt.nodes["Image Texture"].outputs["Alpha"], m.inputs[0])
    nt.links.new(m.outputs[0], nt.nodes["Mix Shader"].inputs["Fac"])
    return m, nt


for n, (x, z, w, t0, period) in enumerate(CRASHES):
    path = ASSETS / f"sea-crash{n % 2 + 1}.png"
    img = bpy.data.images.load(str(path), check_existing=True)
    h = w * img.size[1] / img.size[0] * 1.5
    ob = plane(f"sea.crash{n}", path, 0, 0, w, h, 0)
    for v in ob.data.vertices:
        v.co.x -= w / 2
    ob.location = (x, -1.0 - 0.1 * n, z)
    m, nt = fade_node(ob)
    for t in range(0, END_T + 1):
        k = ((t - t0) % period) // 2 if t >= t0 else 99
        sx, sz, al = SPLASH[k] if k < len(SPLASH) else (0.01, 0.01, 0)
        ob.scale = (sx, 1, sz)
        m.inputs[1].default_value = al
        ob.keyframe_insert("scale", frame=F0 + t)
        m.inputs[1].keyframe_insert("default_value", frame=F0 + t)
    finish(ob)
    finish(nt)

# ------------------------------------------------------------------ Far Reacher: on, behind the rock, out the other side
far = bpy.data.objects["FarReacher_side.rig"]
for strip_ in (s for rg in KEEP - {"Chadbjorn_side.rig"} for tr in bpy.data.objects[rg].animation_data.nla_tracks for s in tr.strips):
    strip_.repeat += END_T / 12 * 1.5 + 2  # the runs last as long as needed
x = far.location.x
for t in range(1, END_T + 1):
    x += V + (FAR_V1 - V) * smooth(t / 80)
    if t >= T_CUT2:
        x = FAR_HIT[0] + (FAR_HIT[1] - FAR_HIT[0]) * min((t - T_CUT2) / FAR_HIT[2], 1)
    if t > T_SNAP:  # the lunge
        x = FAR_HIT[1] + 1.75 * smooth((t - T_SNAP) / (T_BITE - T_SNAP))
    key_loc(far, t, (x, 0, 0))
finish(far)

# ------------------------------------------------------------------ Zug: jumps on the rock, climbs, stands on top
zug = bpy.data.objects["Zug_side.rig"]
zs = zug.scale.x
za = actions("zug", "zug_side_climb", "zug_side_top")
zx, zz = zug.location.x, zug.location.z
face_x = ROCK_X + FACE_DX
clx = face_x - 0.62 * zs                     # on the face: his rig this far left of it
jx, jz = zx + V * T_JUMP, zz + 0.75          # the jump ends here, a hold up the rock
T_CLIMB = T_JUMP + JUMP_N
T_TOP = T_CLIMB + CLIMB_N
top_z = lip - 2.3 * zs                       # where the climb ends; the pull-up's first 12 frames haul him up the rest
top_x = clx + 0.30 * zs
up_x = top_x + 0.65 + 0.15 * zs
for t in range(1, END_T + 1):
    if t <= T_JUMP:
        loc = (zx + V * t, -0.3, zz)
    elif t < T_CLIMB:
        u = (t - T_JUMP) / JUMP_N
        loc = (jx + (clx - jx) * u, -0.3, zz + (jz - zz) * u + 0.35 * math.sin(math.pi * u))
    elif t < T_TOP:
        u = (t - T_CLIMB - (t - T_CLIMB) % 2) / CLIMB_N
        loc = (clx, -0.3, jz + (top_z - jz) * u)
    elif t >= T_TOP + UP_N:
        u = min((t - T_TOP - UP_N) / STRIDE_N, 1)
        loc = (up_x + (ZUG_X - up_x) * u - (0.25 * zs if u == 1 else 0), -0.3, lip)  # the last pose stands 0.25 ahead of the rig
    else:
        loc = (top_x + 0.35 * smooth((t - T_TOP) / 8) + 0.3 * smooth((t - T_TOP - 8) / 10), -0.3, lip - 0.85 * zs * (1 - smooth((t - T_TOP) / 12)))  # in from the edge as he gets up
    key_loc(zug, t, loc)
finish(zug)
top_act = za["zug_side_top"]  # the clip's key 17 has him 1.5 u in the air (the grounding in zug-side's builder): brought down here
for fc in anim_utils.action_get_channelbag_for_slot(top_act, top_act.slots[0]).fcurves:
    if fc.data_path == 'pose.bones["root"].location' and fc.array_index == 1:
        for k in fc.keyframe_points:
            if round(k.co.x) == 17:
                k.co.y = 0.05
        fc.update()
clip(zug, za["zug_side_climb"], T_CLIMB, 1, 25, CLIMB_N / 2, 2)
clip(zug, za["zug_side_top"], T_TOP, 1, 17, UP_N)
stride_act = bpy.data.actions["zug_side_run"]
clip(zug, stride_act, T_TOP + UP_N, 1, 13, 12, STRIDE_N / 12)
T_DRAW = T_TOP + UP_N + STRIDE_N              # stands and draws his bow (below, after the poser)

# ------------------------------------------------------------------ Kramus: far behind, stops on the left, puffing
kra = bpy.data.objects["Kramus_side.rig"]
kx, ky, kz = kra.location
t_puff = int((KRAMUS_X - kx) / KRAMUS_V)
for t in range(1, END_T + 1):
    key_loc(kra, t, (min(kx + KRAMUS_V * t, KRAMUS_X), ky, kz))
finish(kra)
clip(kra, actions("kramus", "kramus_side_puff")["kramus_side_puff"], t_puff, 1, 49, repeat=3)

# ------------------------------------------------------------------ Hilda: brakes, loads, whirls, throws
hil = bpy.data.objects["Hilda_side.rig"]
hx, hy, hz = hil.location
hs = hil.scale.x
T_BRAKE = int((HILDA_X - 0.7 - hx) / V)
for t in range(1, END_T + 1):
    if t <= T_BRAKE:
        x = hx + V * t
    else:  # a skid
        u = min((t - T_BRAKE) / 8, 1)
        x0 = hx + V * T_BRAKE
        x = x0 + (HILDA_X - x0) * (1 - (1 - u) ** 2)
    key_loc(hil, t, (x, hy, hz))
finish(hil)
AX = json.loads((CUT / "hilda-side/pieces/axes.json").read_text())
LIMB = ("upper_arm", "forearm", "hand", "thigh", "shin", "foot")
PB = hil.pose.bones
legs = [o for o in hil.children_recursive if o.type == "MESH" and ".leg." in o.name]
# their hands go behind their sleeves (hilda-side's LAYER since; shot 01's copy has the old order)
depth_ = {o.name.split(".", 1)[1]: o.location.y for o in hil.children_recursive if o.name.startswith("hilda_side.")}
old_order = depth_["arm.R"] > depth_["hand.R.fist"]  # (a shot 01 rebuilt since has the new one)
for ob in hil.children_recursive if old_order else ():
    part_ = ob.name.split(".", 1)[1] if ob.name.startswith("hilda_side.") else ""
    for head_, dy_ in (("arm.R", -0.004), ("hand.R", 0.002), ("sling", 0.002), ("arm.L", -0.002), ("hand.L", 0.002)):
        if part_.startswith(head_):
            ob.location.y += dy_
move_act = hil.animation_data.action
move_slot = hil.animation_data.action_slot
throw = bpy.data.actions.new("hilda_side_throw")
muted = list(hil.animation_data.nla_tracks)
for tr in muted:
    tr.mute = True
hil.animation_data.action = throw
keep_loc, hil.location = hil.location.copy(), (0, 0, 0)


def sole():
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    lo = 1e9
    for ob in legs:
        ev = ob.evaluated_get(dg)
        lo = min(lo, min((ev.matrix_world @ v.co).z for v in ev.to_mesh().vertices))
        ev.to_mesh_clear()
    return lo / hs


def rot(bn, deg, f):
    i, sign = AX[bn]
    PB[bn].rotation_euler[i] = math.radians(deg) * sign
    PB[bn].keyframe_insert("rotation_euler", index=i, frame=f)


def pose(t, near, far_, spine=0, neck=0, head=0, sling=0.0):
    """Frame T of the shot. SLING: its angle in the picture (0 hangs down, + = counter-clockwise)."""
    f = t - T_BRAKE + 1
    for s, ang in (("R", near), ("L", far_)):
        for bn, a in zip(LIMB, ang):
            rot(f"{bn}.{s}", a, f)
    for bn, a in (("spine", spine), ("neck", neck), ("head", head)):
        rot(bn, a, f)
    rot("sling", sling - (spine + near[0] + near[1] + near[2]), f)
    inv = PB["root"].bone.matrix_local.to_3x3().inverted()
    PB["root"].location = (0, 0, 0)
    PB["root"].location = inv @ Vector((0, 0, -sole()))
    PB["root"].keyframe_insert("location", frame=f)


def face(t, eyes=None, brows=None, mouth=None, near=None, far_=None, sling=None):
    for bn, prop, v in (("head", "eyes", eyes), ("head", "brows", brows), ("head", "mouth", mouth),
                        ("hand.R", "pose", near), ("hand.L", "pose", far_), ("hand.R", "sling", sling)):
        if v is not None:
            PB[bn][prop] = v
            PB[bn].keyframe_insert(f'["{prop}"]', frame=t - T_BRAKE + 1)


SKID = ((34, -20, -8), (-4, -38, 25))     # near heel dug in, weight back
WIDE = ((20, -14, -4), (-20, -10, 18))    # planted, near foot forward
THRUST = ((34, -42, 10), (-30, -8, 10))   # weight thrown on the front foot
B = T_BRAKE
pose(B, (30, 70, -10) + SKID[0], (50, 60, 0) + SKID[1], spine=8, head=-2, sling=40)
pose(B + 4, (36, 60, -10) + SKID[0], (60, 50, 0) + SKID[1], spine=14, head=-6, sling=55)
pose(B + 8, (20, 60, 0) + WIDE[0], (10, 40, 0) + WIDE[1], spine=2, head=0, sling=-10)
# the far hand reaches back over the pack, takes a rock, brings it down to the pouch
pose(B + 10, (30, 70, 0) + WIDE[0], (-70, -10, 0) + WIDE[1], spine=4, head=4, sling=0)
pose(B + 14, (38, 75, 0) + WIDE[0], (-150, -40, 0) + WIDE[1], spine=8, head=8, sling=0)
pose(B + 18, (44, 70, 0) + WIDE[0], (-160, -30, 0) + WIDE[1], spine=6, head=6, sling=0)
pose(B + 20, (46, 70, 0) + WIDE[0], (20, 90, 0) + WIDE[1], spine=-4, head=-4, sling=0)
pose(B + 24, (46, 72, 0) + WIDE[0], (36, 70, 0) + WIDE[1], spine=-6, head=-8, sling=0)
pose(B + 26, (70, 60, 0) + WIDE[0], (30, 60, 0) + WIDE[1], spine=-2, head=2, sling=-30)
# the whirl: arm up, the sling turning over her head (clockwise: forward over the top), one drawing a frame
for i in range(0, WHIRL_N + 1):
    t = T_WHIRL + i
    turn = 360 * TURNS * i / WHIRL_N
    wob = 8 * math.sin(math.radians(turn))
    pose(t, (126 + wob, 8, 0) + WIDE[0], (30 - wob, 50, 0) + WIDE[1], spine=6 + wob / 3, head=2,
         sling=180 - 45 - turn)
T_REL = T_WHIRL + WHIRL_N
pose(T_REL + 1, (120, 10, 0) + THRUST[0], (-20, 40, 0) + THRUST[1], spine=-16, head=8, sling=110)
pose(T_REL + 3, (75, 8, 0) + THRUST[0], (-45, 30, 0) + THRUST[1], spine=-26, neck=6, head=14, sling=85)
pose(T_REL + 6, (45, 20, 0) + THRUST[0], (-35, 40, 0) + THRUST[1], spine=-24, neck=6, head=14, sling=25)
pose(T_REL + 9, (42, 24, 0) + THRUST[0], (-30, 40, 0) + THRUST[1], spine=-20, neck=6, head=12, sling=-12)
pose(T_REL + 12, (42, 24, 0) + THRUST[0], (-30, 40, 0) + THRUST[1], spine=-20, neck=6, head=12, sling=0)
face(B, eyes=3, brows=2, mouth=3, near=1, far_=0, sling=1)
face(B + 8, eyes=4, brows=4, mouth=3)
face(B + 18, far_=1)
face(B + 24, far_=1)
face(T_WHIRL, mouth=3)
face(T_REL, mouth=2)
hold_keys(hil)
LAST = T_REL + 12 - T_BRAKE + 1
hil.animation_data.action = move_act
hil.animation_data.action_slot = move_slot
hil.location = keep_loc
for tr in muted:
    tr.mute = False
clip(hil, throw, T_BRAKE, 1, LAST)

# ------------------------------------------------------------------ the other side: Chadbjorn, the goblins
def puppet(char, *acts):
    with bpy.data.libraries.load(str(CUT / f"{char}-side" / f"{char}-side-cutout.blend"), link=False) as (src, dst):
        dst.collections = [c for c in src.collections if "Side" in c]
        dst.actions = [a for a in src.actions if a in acts]
    for c in dst.collections:
        scene.collection.children.link(c)
    rg = next(o for c in dst.collections for o in c.all_objects if o.type == "ARMATURE")
    rg.show_in_front = False
    rg.animation_data_clear()
    rg.animation_data_create()
    return rg, {a.name.split(".")[0]: a for a in dst.actions}


chad = bpy.data.objects["Chadbjorn_side.rig"]
ko = bpy.data.objects["cut.chad-head-ko"]
scene.frame_set(F0)
pts = [ob.matrix_world @ Vector(c) for ob in chad.children_recursive
       if ob.type == "MESH" and not ob.hide_render for c in ob.bound_box]
shift = CHAD_X - (min(p.x for p in pts) + max(p.x for p in pts)) / 2
chad.location.x += shift
ko.location.x += shift
for ob in (chad, ko):
    ob.location.y += CHAD_Y
    ob.location.z += CHAD_Z

gs = cast.scale("goblin")


def goblin(x, z, y, weapon, shield, hat=0):
    rg, acts = puppet("goblin", "goblin_side_idle", "goblin_side_shieldwall", "goblin_side_step", "goblin_side_run")
    rg.scale = (-gs, gs, gs)  # faces left
    rg.location = (x, y, z)
    rg.pose.bones["hand.R"]["weapon"] = weapon
    rg.pose.bones["hand.L"]["shield"] = shield
    rg.pose.bones["head"]["hat"] = hat
    return rg, acts


target, ga = goblin(GOB_X, GOB_Z, -0.05, 2, 1)     # K: bearded axe, red and white shield
clip(target, ga["goblin_side_idle"], -10, 1, 73, repeat=3)
clip(target, ga["goblin_side_step"], 100, 1, 24)  # steps up, axe raised, as Far Reacher comes round the rock
others = []
for n, spec in enumerate(WALL):
    rg, ga = goblin(*spec)
    clip(rg, ga["goblin_side_shieldwall"], -60 + 13 * n, 1, 49, repeat=6)
    if n not in BREAK:
        others.append((rg, (spec[0], spec[2], spec[1])))
    if n in BREAK:
        t0, x1, z1 = BREAK[n]
        x0, z0, y0 = spec[:3]
        n_fr = BREAK_END - t0
        for t in range(0, END_T + 1):  # in front of the others and of the rock, down toward the water; on 2s
            u = min(max(0, t - t % 2 - t0) / n_fr, 1)
            key_loc(rg, t, (x0 + (x1 - x0) * u, y0 if u == 0 else -0.5 - 0.15 * n,  # (off stage in the hit shot)
                             -60 if t >= T_CUT2 else z0 + (z1 - z0) * smooth(u * 1.8)))
        finish(rg)
        v = (x0 - x1) / n_fr
        clip(rg, ga["goblin_side_run"], t0, 1, 13, max(9, 12 * 0.36 * gs / v), END_T / 12)
slinger, ga = goblin(52.1, 0.45, 0.5, 3, 0)        # W1: sling, no shield, behind the wall
others.append((slinger, (52.1, 0.5, 0.45)))
clip(slinger, ga["goblin_side_idle"], -40, 1, 73, repeat=3)

# ------------------------------------------------------------------ the rock she throws
scene.frame_set(F0 + T_REL)
p0 = hil.matrix_world @ PB["sling"].tail
scene.frame_set(F0 + HIT_T)
head = target.matrix_world @ target.pose.bones["head"].tail
hb = target.matrix_world @ target.pose.bones["head"].head
p1 = Vector((hb.x - 0.35, 0, hb.z * 0.4 + head.z * 0.6))
img = bpy.data.images.load(str(ASSETS / "fx-stone.png"), check_existing=True)
sw = STONE_D
sh = sw * img.size[1] / img.size[0]
stone = plane("fx.stone", ASSETS / "fx-stone.png", 0, 0, sw, sh, 0)
for v in stone.data.vertices:
    v.co.x -= sw / 2
    v.co.z -= sh / 2
bimg = bpy.data.images.load(str(ASSETS / "fx-burst.png"), check_existing=True)
bw = 1.7
burst = plane("fx.burst", ASSETS / "fx-burst.png", 0, 0, bw, bw * bimg.size[1] / bimg.size[0], 0)
for v in burst.data.vertices:
    v.co.x -= bw / 2
    v.co.z -= bw * bimg.size[1] / bimg.size[0] / 2
burst.location = (p1.x + 0.3, -0.5, p1.z)
for t in range(0, END_T + 1):
    f = F0 + t
    if T_REL < t < HIT_T:  # seen only once it leaves the sling
        u = (t - T_REL) / (HIT_T - T_REL)
        if t < T_CUT2:
            loc = (p0.x + 0.45 * (t - T_REL), 0.2, p0.z + 0.12 * (t - T_REL))
        else:
            u = (t - T_CUT2) / (HIT_T - T_CUT2)
            loc = (44.0 + (p1.x - 44.0) * u, 0.2, p1.z + 1.3 * (1 - u))
    else:
        loc = (0, 0, -80)
    key_loc(stone, t, loc)
    stone.rotation_euler = (0, math.radians(24 * max(t - T_REL, 0)), 0)
    stone.keyframe_insert("rotation_euler", frame=f)
    s = (0.5, 0.9, 1.15, 1.0)[min((t - HIT_T) // 2, 3)] if HIT_T <= t < HIT_T + 9 else 0.0
    burst.scale = (s, s, s)
    burst.keyframe_insert("scale", frame=f)
finish(stone)
finish(burst)


# ------------------------------------------------------------------ the hit: the goblin reels and tips over, stunned; Far Reacher set to strike
def poser(rig, char, name):
    """Key poses of a throwaway action on RIG (its clips muted); .done(t) turns it into a clip from frame T."""
    ax = json.loads((CUT / f"{char}-side/pieces/axes.json").read_text())
    ad = rig.animation_data
    old, old_slot = ad.action, ad.action_slot if ad.action else None
    tracks = list(ad.nla_tracks)
    for tr in tracks:
        tr.mute = True
    act = bpy.data.actions.new(name)
    ad.action = act
    pb_ = rig.pose.bones
    lg = [o for o in rig.children_recursive if o.type == "MESH" and ".leg." in o.name]

    def key(f, near, far_, ground=True, root_x=0.0, props=(), **bones):
        for s_, ang in (("R", near), ("L", far_)):
            bones |= {f"{bn}.{s_}": a for bn, a in zip(LIMB, ang)}
        for bn, a in bones.items():
            i_, sg = ax[bn]
            pb_[bn].rotation_euler[i_] = math.radians(a) * sg
            pb_[bn].keyframe_insert("rotation_euler", index=i_, frame=f)
        if ground:
            inv = pb_["root"].bone.matrix_local.to_3x3().inverted()
            pb_["root"].location = inv @ Vector((root_x, 0, 0))
            bpy.context.view_layer.update()
            dg = bpy.context.evaluated_depsgraph_get()
            lo = 1e9
            for o in lg:
                ev = o.evaluated_get(dg)
                lo = min(lo, min((ev.matrix_world @ v.co).z for v in ev.to_mesh().vertices))
                ev.to_mesh_clear()
            dz = -(lo - rig.matrix_world.translation.z) / abs(rig.scale.z)
            pb_["root"].location = inv @ Vector((root_x, 0, dz))
            pb_["root"].keyframe_insert("location", frame=f)
        for bn, prop, v in props:
            pb_[bn][prop] = v
            pb_[bn].keyframe_insert(f'["{prop}"]', frame=f)

    def done(t, last, smooth_=False):
        if not smooth_:
            hold_keys(rig)
        ad.action = old
        if old:
            ad.action_slot = old_slot
        for tr in tracks:
            tr.mute = False
        clip(rig, act, t, 1, last)
    return key, done


def prop_at(img_name, hand, rig, scale_, t):
    """A loose copy of a held piece, pivot at its centre, where the hand is at frame T."""
    path = CUT / "goblin-side/pieces" / f"{img_name}.png"
    im = bpy.data.images.load(str(path), check_existing=True)
    w, h = im.size[0] * 0.0015 * scale_, im.size[1] * 0.0015 * scale_
    ob = plane(f"fx.{img_name}", path, 0, 0, w, h, 0)
    for v in ob.data.vertices:
        v.co.x = w / 2 - v.co.x  # mirrored, like him
        v.co.z -= h / 2
    scene.frame_set(F0 + t)
    return ob, (rig.matrix_world @ rig.pose.bones[hand].tail).copy()


axe, axe_at = prop_at("weapon_axe", "hand.R", target, gs, HIT_T)
shi, shi_at = prop_at("shield_red", "hand.L", target, gs, HIT_T)
for ob, at, vx, vz, spin in ((axe, axe_at, 0.04, 0.26, 31), (shi, shi_at, -0.07, 0.17, -24)):
    for t in range(0, END_T + 1):
        k = t - t % 2 - HIT_T - 1
        if k < 1:
            loc, a = (0, 0, -80), 0
        else:
            z = at.z + vz * k - 0.5 * 0.022 * k * k
            stop = z < 0.0
            if stop:  # lies where it landed
                k = (vz + math.sqrt(vz * vz + 2 * 0.022 * at.z)) / 0.022
                z = 0.0
            loc, a = (at.x + vx * k, 0.1 if ob is axe else -0.3, z), spin * k
        key_loc(ob, t, loc)
        ob.rotation_euler = (0, math.radians(a), 0)
        ob.keyframe_insert("rotation_euler", frame=F0 + t)
    finish(ob)

kk, kdone = poser(target, "goblin", "goblin_side_hit")
empty = (("hand.R", "pose", 0), ("hand.L", "pose", 0))
dazed = (("head", "eyes", 3), ("head", "brows", 2), ("head", "mouth", 4))
out = (("head", "eyes", 2), ("head", "brows", 0), ("head", "mouth", 4))
kk(1, (110, 20, 0, 25, -20, 0), (60, 30, 0, -10, -20, 10), root_x=0.42, spine=14, neck=14, head=26, props=dazed, **{"ear.R": -25, "ear.L": -25})
kk(3, (135, 15, 10, 30, -10, -10), (95, 20, 0, -14, -14, 14), root_x=0.42, spine=22, neck=18, head=34, props=empty, **{"ear.R": -35, "ear.L": -35})
kk(7, (120, 30, 10, 34, -12, -18), (90, 30, 0, -8, -20, 10), root_x=0.42, spine=20, neck=10, head=20, props=out, **{"ear.R": 20, "ear.L": 18})
kk(13, (100, 25, 20, 40, -24, -16), (75, 25, 0, 4, -30, 10), root_x=0.42, spine=16, neck=6, head=10, **{"ear.R": 5, "ear.L": 5})
kk(21, (112, 12, 20, 48, -30, -16), (95, 12, 0, 16, -30, 0), root_x=0.42, spine=14, neck=12, head=18, **{"ear.R": -18, "ear.L": -18})
kdone(HIT_T, 32)
# his axe and shield in hand until they fly off
for bn, prop, v in (("hand.R", "weapon", 2), ("hand.L", "shield", 1)):
    for t, val in ((0, v), (HIT_T + 2, 0)):
        target.pose.bones[bn][prop] = val
        target.pose.bones[bn].keyframe_insert(f'["{prop}"]', frame=F0 + t)
# room for him to fall: after the cut the rest of the wall stands farther right and behind him
for rg, (x_, y_, z_) in others:
    key_loc(rg, 0, (x_, y_, z_))
    key_loc(rg, T_CUT2, (x_ + WALL_BACK, y_ + 0.6, z_ + 0.25))
    finish(rg)
# ------------------------------------------------------------------ Zug draws: the bow in his far hand, the near hand pulls
zk, zdone = poser(zug, "zug", "zug_side_draw")
STAND = ((16, -8, -8), (-14, -6, 14))
gone = (("root", "bow", 9), ("hand.R", "pose", 1), ("hand.L", "pose", 1), ("head", "eyes", 4), ("head", "brows", 4), ("head", "mouth", 5))


def zpose(f, near, far_, spine, head):
    zk(f, (*near, *STAND[0]), (*far_, *STAND[1]), root_x=0.25, props=gone, spine=spine, neck=-4, head=head)


zpose(1, (-10, 40, 0), (30, 40, 0), -4, 0)
zpose(3, (150, 60, 0), (62, 14, 0), 2, -4)      # to the quiver over his shoulder
zpose(5, (165, 80, 0), (72, 6, 0), 3, -6)
zpose(7, (80, 22, 0), (80, 2, 0), 0, -8)        # the arrow on the string
zpose(9, (50, 62, 0), (78, 2, 0), 2, -8)        # pulls
zpose(11, (0, 112, 0), (76, 2, 0), 4, -9)
zpose(13, (-60, 146, 0), (75, 1, 0), 5, -10)
zpose(17, (-84, 156, 0), (75, 1, 0), 6, -10)    # full draw, held
zpose(23, (-86, 157, 0), (75, 1, 0), 6, -11)
zdone(T_DRAW, 24)
NOCK = T_DRAW + 6

bimg = bpy.data.images.load(str(ASSETS / "zug-bow.png"), check_existing=True)
BP = 0.0015 * zs                                # units per px of his pieces
GRIP, TIPS = (265, 872), ((14, 14), (106, 1515))  # px in the bow drawing
bw_, bh_ = bimg.size[0] * BP, bimg.size[1] * BP
bow_ = plane("fx.zug-bow", ASSETS / "zug-bow.png", 0, 0, bw_, bh_, 0)
for v in bow_.data.vertices:
    v.co.x -= GRIP[0] * BP
    v.co.z -= (bimg.size[1] - GRIP[1]) * BP
arrow = plane("fx.zug-arrow", ASSETS / "zug-arrow.png", 0, 0, 1.35 * zs, 0.24 * zs, 0)
for v in arrow.data.vertices:
    v.co.z -= 0.12 * zs
strings = []
for n in range(2):
    me = bpy.data.meshes.new(f"fx.string{n}")
    th = 0.015 * zs
    me.from_pydata([(0, 0, -th), (1, 0, -th), (1, 0, th), (0, 0, th)], [], [(0, 1, 2, 3)])
    mat = bpy.data.materials.new("fx.string")
    em_ = mat.node_tree.nodes.new("ShaderNodeEmission")
    em_.inputs["Color"].default_value = (0.02, 0.015, 0.012, 1)
    mat.node_tree.links.new(em_.outputs[0], mat.node_tree.nodes["Material Output"].inputs["Surface"])
    me.materials.append(mat)
    ob = bpy.data.objects.new(f"fx.string{n}", me)
    scene.collection.objects.link(ob)
    strings.append(ob)


def key_line(ob, t, a, b, y, stretch=True):
    d = b - a
    key_loc(ob, t, (a.x, y, a.z))
    ob.rotation_euler = (0, -math.atan2(d.z, d.x), 0)
    ob.scale = (math.hypot(d.x, d.z) if stretch else 1, 1, 1)
    ob.keyframe_insert("rotation_euler", frame=F0 + t)
    ob.keyframe_insert("scale", frame=F0 + t)


far_away = Vector((0, 0, -80))
for t in range(0, END_T + 1):
    if not T_DRAW <= t < T_CUT1:
        for ob in (bow_, arrow, *strings):
            key_line(ob, t, far_away, far_away + Vector((1, 0, 0)), 0)
        continue
    scene.frame_set(F0 + t)
    pb_ = zug.pose.bones
    g_ = (zug.matrix_world @ pb_["hand.L"].head).lerp(zug.matrix_world @ pb_["hand.L"].tail, 0.5)
    p_ = (zug.matrix_world @ pb_["hand.R"].head).lerp(zug.matrix_world @ pb_["hand.R"].tail, 0.5)
    aim = math.atan2(g_.z - p_.z, g_.x - p_.x) if t >= NOCK else math.radians(-12)
    y_ = zug.location.y
    key_loc(bow_, t, (g_.x, y_ + 0.04, g_.z))
    bow_.rotation_euler = (0, -aim, 0)
    bow_.scale = (1, 1, 1)
    bow_.keyframe_insert("rotation_euler", frame=F0 + t)
    bow_.keyframe_insert("scale", frame=F0 + t)
    c_, s_ = math.cos(aim), math.sin(aim)
    tip = []
    for tx, ty in TIPS:
        lx, lz = (tx - GRIP[0]) * BP, (GRIP[1] - ty) * BP
        tip.append(Vector((g_.x + lx * c_ - lz * s_, 0, g_.z + lx * s_ + lz * c_)))
    mid = p_ if t >= NOCK else tip[0].lerp(tip[1], 0.5)
    for ob, tp in zip(strings, tip):
        key_line(ob, t, tp, mid, y_ - 0.02)
    if t >= NOCK:
        key_line(arrow, t, p_, g_, y_ - 0.022, False)
    else:
        key_line(arrow, t, far_away, far_away + Vector((1, 0, 0)), 0)
for ob in (bow_, arrow, *strings):
    finish(ob)

# he tips back about his heels (he faces left: to the right), faster and faster; on 2s
for t in range(0, END_T + 1):
    k = max(0, t - t % 2 - HIT_T - 8)
    target.rotation_euler = (0, math.radians(min(0.055 * k * k, 34)), 0)
    target.keyframe_insert("rotation_euler", frame=F0 + t)
    if t >= T_SLOW:  # hangs in the air
        target.rotation_euler = (0, math.radians(34 + 6 * min((t - T_SLOW) / (T_BITE - T_SLOW), 1)), 0)
        target.keyframe_insert("rotation_euler", frame=F0 + t)
    key_loc(target, t, (GOB_X + 0.02 * min(max(0, t - HIT_T), 14), -0.05, GOB_Z if t < T_BITE else -70))  # from the bite on: the two halves
finish(target)

T_SET = T_CUT2 + FAR_HIT[2]
scene.frame_set(F0 + T_SET)
sword = int(far.pose.bones["hand.R"]["sword"])
fk_, fdone = poser(far, "far-reacher", "far-reacher_side_ready")


WRIST = 50
TWO_HANDS = 0.23   # rig units between the fists
LAST_UA = {}


def strike_pose(f, ua, fa, blade, spine, near_leg, far_leg, ua2, fa2, **kw):
    # the wrist turned so the fist lies across the grip (as on the run: the blade about 10 degrees past square), up to WRIST
    hd = min(max(blade - 10 - (spine + ua + fa), -WRIST), WRIST)
    total = spine + ua + fa + hd
    props = (("hand.R", "sword", sword), ("head", "eyes", 4), ("head", "mouth", 3))
    args = dict(spine=spine, greatsword=blade - total, skulls=0, flap=0, props=props, **kw)  # (else the run goes on swinging the skulls)
    fk_(f, (ua, fa, hd, *near_leg), (ua2, fa2, 0, *far_leg), **args)
    # both hands on the grip: the far fist TWO_HANDS units up the grip from the near one; ua2, fa2 only pick the first guess
    bpy.context.view_layer.update()
    B_ = far.pose.bones
    xz = lambda v: Vector((v.x, v.z))  # noqa: E731
    org = far.matrix_world
    at = lambda v: xz(org @ v)  # noqa: E731
    sz = abs(far.scale.x)
    rest = far.data.bones
    r0 = {n: at(rest[n].head_local) for n in ("upper_arm.L", "forearm.L", "hand.L")}
    u0, f0 = r0["forearm.L"] - r0["upper_arm.L"], r0["hand.L"] - r0["forearm.L"]
    h0 = at(rest["greatsword"].head_local) - at(rest["hand.R"].head_local)  # wrist to the grip inside the fist
    turn = lambda v, d: Vector((v.x * math.cos(math.radians(d)) - v.y * math.sin(math.radians(d)),  # noqa: E731
                                v.x * math.sin(math.radians(d)) + v.y * math.cos(math.radians(d))))
    ang = lambda v: math.degrees(math.atan2(v.y, v.x))  # noqa: E731
    S_ = at(B_["upper_arm.L"].head)
    T_ = at(B_["greatsword"].head) + turn(Vector((TWO_HANDS * sz, 0)), blade)
    ht = blade - 30
    for _ in range(120):
        W_ = T_ - turn(h0, ht)
        d_ = W_ - S_
        dist = min(max(d_.length, abs(u0.length - f0.length) * 1.02 + 0.05), (u0.length + f0.length) * 0.995)
        cos_s = (u0.length ** 2 + dist ** 2 - f0.length ** 2) / (2 * u0.length * dist)
        cos_e = (u0.length ** 2 + f0.length ** 2 - dist ** 2) / (2 * u0.length * f0.length)
        up_dir = ang(d_) - math.degrees(math.acos(max(-1, min(1, cos_s))))   # the elbow bends forward
        fo_dir = up_dir + 180 - math.degrees(math.acos(max(-1, min(1, cos_e))))
        up_tot, fo_tot = up_dir - ang(u0), fo_dir - ang(f0)
        want = fo_tot + min(max((blade - 30 - fo_tot + 180) % 360 - 180, -55), 55)
        ht += 0.15 * ((want - ht + 180) % 360 - 180)
    norm = lambda a, c: (a - c + 180) % 360 - 180 + c  # noqa: E731
    ua2 = norm(up_tot - spine, LAST_UA.get("ua", ua))
    fa2 = norm(fo_tot - up_tot, 70)
    LAST_UA["ua"] = ua2
    fk_(f, (ua, fa, hd, *near_leg), (ua2, fa2, norm(ht - fo_tot, 0), *far_leg), **args)
    if (T_ - (S_ + turn(u0, up_tot) + turn(f0, fo_tot) + turn(h0, ht))).length > 0.05:
        print("  far hand off the grip by", round((T_ - (S_ + turn(u0, up_tot) + turn(f0, fo_tot) + turn(h0, ht))).length, 2), "at", f)


strike_pose(1, 85, 40, 100, -10, (30, -30, 0), (-32, -20, 15), 85, 42, neck=6, head=4, cloak=10, cloak_tip=10)
strike_pose(4, 122, 34, 135, 4, (38, -44, 6), (-34, -12, 12), 122, 36, neck=2, head=0, cloak=20, cloak_tip=25)
strike_pose(7, 142, 30, 160, 10, (40, -52, 12), (-36, -8, 10), 142, 32, neck=-4, head=-6, cloak=6, cloak_tip=2)
strike_pose(13, 145, 32, 165, 11, (41, -54, 13), (-36, -8, 10), 145, 34, neck=-4, head=-7, cloak=2, cloak_tip=0)
fdone(T_SET, 30)

# ------------------------------------------------------------------ the cut
def tau(t):
    """Film time since the bite (frames) at frame T of the shot."""
    total = 0.0
    for k in range(T_BITE, t):
        total += 1.0 if k < T_BITE + BITE_N else SLOW + (1 - SLOW) * smooth((k - T_FAST + 6) / 10)
    return total


# the mid shot: the sword in front of him, under his near fist only (his rig keeps it behind head and hood)
sw_ = next(o for o in far.children_recursive if o.name.endswith(".greatsword_up"))
hr_ = next(o for o in far.children_recursive if o.name.endswith(".hand.R.fist"))
base = sw_.location.copy()
key_loc(sw_, 0, base)
key_loc(sw_, T_CUT2, (base.x, hr_.location.y + 0.002, base.z))
finish(sw_)
for ob in far.children_recursive:  # and the far fist on the grip, seen past his head, just under the sword
    if ".hand.L." in ob.name:
        base = ob.location.copy()
        key_loc(ob, 0, base)
        key_loc(ob, T_SET, (base.x, hr_.location.y + 0.003, base.z))
        finish(ob)

# his torso's grid folds over itself at the waist when he leans: a hair of depth from top to bottom, or EEVEE draws it black
torso = next(o for o in far.children_recursive if o.type == "MESH" and o.name.endswith(".torso"))
zs_ = [v.co.z for v in torso.data.vertices]
for v in torso.data.vertices:
    v.co.y += 0.0015 * (v.co.z - min(zs_)) / (max(zs_) - min(zs_))
# Chadbjorn out of the hit shot (the wall hides where he lies)
for ob in (chad, ko):
    base = ob.location.copy()
    key_loc(ob, 0, base)
    key_loc(ob, T_CUT2, (base.x + 6, base.y, base.z))
    finish(ob)

# the blow: wound up -> snap -> bite, then the follow-through slowed with the rest
fk_, fdone = poser(far, "far-reacher", "far-reacher_side_cut")
N = T_SLOW - 1                   # action frame 1 = T_SLOW
F = lambda t: t - N  # noqa: E731
LUNGE = ((56, -62, 6), (-46, -8, 20))
strike_pose(F(T_SLOW), 145, 32, 165, 11, (41, -54, 13), (-36, -8, 10), 145, 34, neck=-4, head=-7, cloak=2, cloak_tip=0)
strike_pose(F(T_SNAP - 6), 150, 34, 172, 14, (44, -58, 14), (-38, -8, 10), 150, 36, neck=-5, head=-8, cloak=-4, cloak_tip=-6)
strike_pose(F(T_SNAP), 142, 28, 150, 6, (48, -58, 10), (-40, -8, 12), 142, 30, neck=0, head=-4, cloak=-10, cloak_tip=-15)
strike_pose(F(T_SNAP + 2), 84, 58, 70, -12, (54, -60, 6), (-44, -8, 18), 103, 26, neck=8, head=4, cloak=-25, cloak_tip=-30)
strike_pose(F(T_BITE), 42, 44, CUT_ANGLE + 14, -17, *LUNGE, 60, 10, neck=14, head=12, cloak=-30, cloak_tip=-40)
strike_pose(F(T_BITE + BITE_N), 28, 46, CUT_ANGLE, -19, *LUNGE, 46, 10, neck=16, head=14, cloak=-20, cloak_tip=-30)
strike_pose(F(T_FAST - 4), 16, 48, CUT_ANGLE - 8, -20, *LUNGE, 34, 12, neck=16, head=14, cloak=10, cloak_tip=5)
strike_pose(F(T_FAST + 6), 6, 50, CUT_ANGLE - 13, -20, *LUNGE, 22, 14, neck=16, head=12, cloak=18, cloak_tip=20)
strike_pose(F(END_T), 6, 50, CUT_ANGLE - 13, -19, *LUNGE, 22, 14, neck=12, head=8, cloak=6, cloak_tip=4)
fdone(T_SLOW, F(END_T), True)

# the two halves: two more goblins, each showing only its side of the cut
def cut_side(mat, empty, above):
    nt = mat.node_tree
    mix = next((n for n in nt.nodes if n.bl_idname == "ShaderNodeMixShader"), None)
    if mix is None or mix.inputs[0].is_linked is False or mat.get("cut"):
        return
    mat["cut"] = True
    src = mix.inputs[0].links[0].from_socket
    tc, sep, gt, mul = (nt.nodes.new(n) for n in ("ShaderNodeTexCoord", "ShaderNodeSeparateXYZ", "ShaderNodeMath", "ShaderNodeMath"))
    tc.object = empty
    gt.operation, mul.operation = ("GREATER_THAN" if above else "LESS_THAN"), "MULTIPLY"
    gt.inputs[1].default_value = 0.0
    nt.links.new(tc.outputs["Object"], sep.inputs[0])
    nt.links.new(sep.outputs["Z"], gt.inputs[0])
    nt.links.new(src, mul.inputs[0])
    nt.links.new(gt.outputs[0], mul.inputs[1])
    nt.links.new(mul.outputs[0], mix.inputs[0])


scene.frame_set(F0 + T_BITE - 1)
rest = target.matrix_world.copy()
rest_rot = target.rotation_euler.y
hips = rest @ target.pose.bones["hips"].head
chest = rest @ target.pose.bones["neck"].head
waist = hips.lerp(chest, 0.42)
cut_c = Vector((waist.x, 0, waist.z))
hit_act = bpy.data.actions["goblin_side_hit"]
halves = {}
for side in ("top", "bottom"):
    rg, _ = puppet("goblin")
    rg.name = f"cut.goblin.{side}"
    rg.scale = (-gs, gs, gs)
    rg.pose.bones["hand.R"]["weapon"] = 0
    rg.pose.bones["hand.L"]["shield"] = 0
    clip(rg, hit_act, HIT_T, 1, 32)
    rg.rotation_euler = (0, rest_rot, 0)
    rg.location = rest.translation
    bpy.context.view_layer.update()
    e = bpy.data.objects.new(f"cut.line.{side}", None)
    scene.collection.objects.link(e)
    e.parent = rg
    e.matrix_parent_inverse = rest.inverted()
    e.location = cut_c
    e.rotation_euler = (0, math.radians(-CUT_ANGLE), 0)
    for ob in rg.children_recursive:
        for slot in getattr(ob, "material_slots", ()):
            if slot.material:
                cut_side(slot.material, e, side == "top")
    cap = plane(f"cut.end.{side}", ASSETS / "cut-end.png", 0, 0, 0.62, 0.2, 0)
    for v in cap.data.vertices:
        v.co.x -= 0.31
        v.co.z -= 0.1
    cap.parent = e
    cap.location = (0, 0, 0)
    cap.location.y = -0.06
    halves[side] = (rg, e, cap)

# (where the part turns about, from the rig's origin), velocity, gravity, spin (degrees per frame of film time), where it stops
def fly(rg, pivot, vx, vz, g, spin, spin_max, floor_z, y):
    off = pivot - rest.translation
    for t in range(0, END_T + 1):
        if t < T_BITE:
            key_loc(rg, t, (0, 0, -90))
            continue
        k = tau(t)
        z = vz * k - 0.5 * g * k * k
        fl = floor_z - pivot.z
        if z < fl and k > 2:
            k = (vz + math.sqrt(vz * vz - 2 * g * fl)) / g
            z = fl
        a = math.radians(min(abs(spin) * k, spin_max) * (1 if spin > 0 else -1))
        ox = off.x * math.cos(a) + off.z * math.sin(a)
        oz = -off.x * math.sin(a) + off.z * math.cos(a)
        rg.rotation_euler = (0, rest_rot + a, 0)
        rg.keyframe_insert("rotation_euler", frame=F0 + t)
        key_loc(rg, t, (pivot.x + vx * k - ox, y, pivot.z + z - oz))
    finish(rg)


top_c = cut_c.lerp(Vector((chest.x, 0, chest.z)), 0.8)
fly(halves["top"][0], top_c, 0.095, 0.17, 0.026, 2.6, 60, 0.15, -0.35)
heel = Vector((rest.translation.x + 0.05, 0, rest.translation.z))
fly(halves["bottom"][0], heel, 0.0, 0.0, 1e-9, 2.2, 48, -9, -0.2)
for side, (rg, e, cap) in halves.items():
    for t, hide in ((0, True), (T_BITE, False)):
        cap.hide_render = cap.hide_viewport = hide
        cap.keyframe_insert("hide_render", frame=F0 + t)
        cap.keyframe_insert("hide_viewport", frame=F0 + t)


# blood
import random  # noqa: E402
RND = random.Random(300)
RND_Z = [RND.uniform(-0.3, 0.35) for _ in range(7)]  # drops land nearer or farther


def sprite(name, img, w, px=0.5, pz=0.5):
    im = bpy.data.images.load(str(ASSETS / f"{img}.png"), check_existing=True)
    h = w * im.size[1] / im.size[0]
    ob = plane(name, ASSETS / f"{img}.png", 0, 0, w, h, 0)
    for v in ob.data.vertices:
        v.co.x -= w * px
        v.co.z -= h * pz
    ob.data.materials[0].surface_render_method = "DITHERED"
    return ob


def key_all(ob, t, loc, deg, sc):
    key_loc(ob, t, loc)
    ob.rotation_euler = (0, -math.radians(deg), 0)
    ob.scale = (sc, 1, sc) if not isinstance(sc, tuple) else (sc[0], 1, sc[1])
    ob.keyframe_insert("rotation_euler", frame=F0 + t)
    ob.keyframe_insert("scale", frame=F0 + t)


GROUND_Z = -0.35
# sprays: (image, turn (degrees, + = counter-clockwise), width, film frames it swells over, which half it leaves with, depth)
for n, (img, deg, w, grow, y) in enumerate((("spray1", 22, 2.0, 5, 0.3), ("spray2", -55, 1.5, 6, 0.1), ("spray3", 70, 1.5, 5, 0.32),
                                            ("spray2", -8, 1.3, 4, 0.31))):
    ob = sprite(f"blood.spray{n}", f"blood-{img}", w, 0.0, 0.0)
    for t in range(0, END_T + 1):
        k = tau(t) if t >= T_BITE else 0
        s_ = 0 if t < T_BITE else min(1, (k + 0.8) / grow) ** 0.6 * (1 + 0.02 * k)
        fall = max(0, k - 9)
        if fall > 5:
            s_ = 0
        key_all(ob, t, (cut_c.x + 0.02 * k, y, cut_c.z + 0.02 * k - 0.03 * fall ** 2), deg - 4 * fall, (s_, s_ * max(0, 1 - fall / 6)))
    finish(ob)
# drops, hanging and turning; the last few fly at the lens
for n in range(58):
    lens = n >= 54
    img = f"blood-drop{1 + n % 3}"
    w = RND.uniform(0.04, 0.13)
    ob = sprite(f"blood.drop{n}", img, w)
    a = math.radians(RND.gauss(38, 38))
    v = RND.uniform(0.06, 0.30)
    vx, vz = v * math.cos(a), v * math.sin(a) + 0.03
    y0 = RND.choice((-0.7, -0.6, 0.05, 0.1))
    for t in range(0, END_T + 1):
        k = tau(t) if t >= T_BITE else 0
        z = cut_c.z + vz * k - 0.010 * k * k
        x = cut_c.x + vx * k
        s_ = 0 if t < T_BITE or (z < GROUND_Z + RND_Z[n % 7]) else 1.0
        if lens:
            s_ *= 1 + 0.14 * k
        key_all(ob, t, (x, y0 - (2.0 if lens else 0), z), math.degrees(math.atan2(vz - 0.02 * k, vx)) + 90, s_)
    finish(ob)
# puddles once things land
for n, (img, x, z, w, t_tau) in enumerate((("puddle1", cut_c.x - 0.2, -0.42, 1.7, 14), ("puddle2", cut_c.x + 1.3, -0.2, 1.3, 17))):
    ob = sprite(f"blood.puddle{n}", f"blood-{img}", w)
    for t in range(0, END_T + 1):
        k = tau(t) - t_tau if t >= T_BITE else -1
        s_ = 0 if k < 0 else min(1, 0.4 + k / 14)
        key_all(ob, t, (x, 0.3, z), 0, (s_, s_))
    finish(ob)

# the blade's sweep: white, one burst, then it hangs and fades through the slow motion
scene.frame_set(F0 + T_BITE)
grip = far.matrix_world @ far.pose.bones["greatsword"].head
arc = sprite("fx.slash", "slash-arc", 5.4)
arc.data.materials[0].surface_render_method = "BLENDED"
m, nt = fade_node(arc)
for t in range(0, END_T + 1):
    al = 0 if t < T_BITE - 1 else max(0, 0.95 - 0.95 * smooth((t - T_BITE - 1) / 10))
    m.inputs[1].default_value = al
    m.inputs[1].keyframe_insert("default_value", frame=F0 + t)
    s_ = 0.001 if al <= 0 else 1
    key_all(arc, t, (grip.x, -0.75, grip.z), 0, s_)
finish(arc)
finish(nt)

# the light goes: a dark warm sheet between the set and the figures
def sheet(name, rgb, y):
    me = bpy.data.meshes.new(name)
    me.from_pydata([(-30, 0, -30), (30, 0, -30), (30, 0, 30), (-30, 0, 30)], [], [(0, 1, 2, 3)])
    mat = bpy.data.materials.new(name)
    mat.surface_render_method = "DITHERED"
    nt_ = mat.node_tree
    nt_.nodes.clear()
    em, tr, mx, out_ = (nt_.nodes.new(n) for n in ("ShaderNodeEmission", "ShaderNodeBsdfTransparent", "ShaderNodeMixShader", "ShaderNodeOutputMaterial"))
    em.inputs["Color"].default_value = (*rgb, 1)
    nt_.links.new(tr.outputs[0], mx.inputs[1])
    nt_.links.new(em.outputs[0], mx.inputs[2])
    nt_.links.new(mx.outputs[0], out_.inputs[0])
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    ob.location = (PUSH_CAM[0], y, PUSH_CAM[1])
    scene.collection.objects.link(ob)
    return ob, mx, nt_


dark, mx, nt = sheet("fx.dark", (0.05, 0.022, 0.012), 2.5)
for t in range(0, END_T + 1):
    v = DARK * smooth((t - T_SLOW) / 14) * (1 - 0.6 * smooth((t - T_FAST) / 14))
    mx.inputs["Fac"].default_value = v
    mx.inputs["Fac"].keyframe_insert("default_value", frame=F0 + t)
    key_loc(dark, t, (PUSH_CAM[0], 2.5 if v > 0 else -90, PUSH_CAM[1]))
finish(dark)
finish(nt)
# one white frame on the bite, behind the figures
flash, mx, nt = sheet("fx.flash", (1, 0.97, 0.9), 2.4)
for t in range(0, END_T + 1):
    mx.inputs["Fac"].default_value = {T_BITE: 1.0, T_BITE + 1: 0.6, T_BITE + 2: 0.25}.get(t, 0)
    mx.inputs["Fac"].keyframe_insert("default_value", frame=F0 + t)
    key_loc(flash, t, (PUSH_CAM[0], 2.4 if T_BITE <= t < T_BITE + 3 else -90, PUSH_CAM[1]))
finish(flash)
finish(nt)

# the onlookers slow down too
for rg, _ in others:
    act = rg.animation_data.nla_tracks[-1].strips[0].action
    clip(rg, act, T_SLOW, 1, 49, 49 * 8, 1)

scene.eevee.taa_render_samples = 48  # the dark sheet is dithered: grainy at 16
# ------------------------------------------------------------------ the archers' rock, far right behind Chadbjorn: A1 and A2 shoot at the rescuers
sys.path.insert(0, str(HERE))
import archer_gear  # noqa: E402

AR_X, AR_Z, AR_W, AR_Y = 55.5, 1.0, 5.6, 3.2
ar_img = bpy.data.images.load(str(ASSETS / "archers-rock.png"), check_existing=True)
AR_H = AR_W * ar_img.size[1] / ar_img.size[0]
plane("archers.rock", ASSETS / "archers-rock.png", AR_X - AR_W / 2, AR_Z, AR_W, AR_H, AR_Y).data.materials[0].surface_render_method = "DITHERED"


def side_archer(name, x, z, y, shots):
    """Faces left, on the rock: bow arm out, string at the cheek; looses at SHOTS (frames), takes the next arrow off its back."""
    rg, _ = puppet("goblin")
    rg.name = name
    archer_gear.wear(rg, front=False)
    rg.scale = (-gs, gs, gs)
    rg.location = (x, y, z)
    for bn, prop in (("hand.R", "weapon"), ("hand.L", "shield"), ("head", "hat")):
        rg.pose.bones[bn][prop] = 0
    k_, d_ = poser(rg, "goblin", f"{name}_shoot")
    feet = ((16, -14, 0), (-18, -8, 12))
    drawn = dict(spine=4, neck=0, head=10)
    AIM_F, AIM_N = (100, 0, 0), (62, 118, 0)                    # bow arm straight out, a little up; the string hand by the cheek
    f_ = (("head", "eyes", 4), ("head", "brows", 4), ("head", "mouth", 3), ("hand.R", "pose", 4), ("hand.L", "pose", 4))
    k_(1, (*AIM_N, *feet[0]), (*AIM_F, *feet[1]), props=f_, **drawn)
    for s_ in shots:
        k_(s_ - 1, (*AIM_N, *feet[0]), (*AIM_F, *feet[1]), **drawn)
        k_(s_, (40, 100, 0, *feet[0]), (*AIM_F, *feet[1]), spine=8, neck=0, head=10, props=(("hand.R", "pose", 0), ("head", "mouth", 2)))
        k_(s_ + 6, (-150, -30, 0, *feet[0]), (70, 10, 0, *feet[1]), spine=0, neck=4, head=0, props=(("hand.R", "pose", 4), ("head", "mouth", 1)))
        k_(s_ + 14, (60, 60, 0, *feet[0]), (90, 4, 0, *feet[1]), spine=0, neck=2, head=6, props=(("head", "mouth", 3),))
        k_(s_ + 20, (*AIM_N, *feet[0]), (*AIM_F, *feet[1]), **drawn)
    d_(0, END_T)
    BK = 0.0015 * gs * 0.92
    bow = spr_("bow." + name, "zug-bow", 329 * BK, GRIP_A[0] / 329, 1 - GRIP_A[1] / 1530)
    arr = spr_("nock." + name, "zug-arrow", 1.0 * gs, 0.0, 0.5, 1.6)
    strs = [strip_("string." + name + str(n)) for n in range(2)]
    flies = [spr_(f"shot.{name}{n}", "zug-arrow", 1.6, 0.97, 0.5, 2.0) for n in range(len(shots))]
    pb_ = rg.pose.bones
    mid_ = lambda n: (rg.matrix_world @ pb_[n].head).lerp(rg.matrix_world @ pb_[n].tail, 0.5)  # noqa: E731
    nocked = lambda t: all(not s_ <= t < s_ + 14 for s_ in shots)  # noqa: E731
    for t in range(0, END_T + 1):
        scene.frame_set(F0 + t)
        g_, q_ = mid_("hand.L"), mid_("hand.R")
        on = nocked(t)
        aim = math.atan2(g_.z - q_.z, -(g_.x - q_.x)) if on else math.radians(8)   # up from straight left
        key_loc(bow, t, (g_.x, y + 0.03, g_.z))
        bow.rotation_euler, bow.scale = (0, aim, 0), (-1, 1, 1)
        bow.keyframe_insert("rotation_euler", frame=F0 + t)
        bow.keyframe_insert("scale", frame=F0 + t)
        c_, sn = math.cos(aim), math.sin(aim)
        tips = []
        for tx, ty in ((14, 14), (106, 1515)):
            lx, lz = -(tx - GRIP_A[0]) * BK, (GRIP_A[1] - ty) * BK
            tips.append(Vector((g_.x + lx * c_ + lz * sn, 0, g_.z - lx * sn + lz * c_)))
        for ob, tp in zip(strs, tips):
            key_line(ob, t, tp, q_ if on else tips[0].lerp(tips[1], 0.5), y - 0.02)
        key_line(arr, t, q_ if on else far_away, g_ if on else far_away + Vector((1, 0, 0)), y - 0.022, False)
        for n, s_ in enumerate(shots):
            j = t - s_
            ob = flies[n]
            if 0 <= j <= 18 and t < T_CUT1:
                z0, x0 = z + 1.6, x - 0.8
                vx, vz = -0.95, -0.02 - 0.008 * j        # over the wall, down behind the sea rock
                pos = Vector((x0 + vx * j, 0, z0 - 0.02 * j - 0.004 * j * j))
                key_line(ob, t, pos, pos + Vector((vx, 0, vz)), 1.0, False)
            else:
                key_line(ob, t, far_away, far_away + Vector((1, 0, 0)), 0, False)
    for ob in (bow, arr, *strs, *flies):
        finish(ob)


def spr_(name, img, w, px, pz, thick=1.0):
    im = bpy.data.images.load(str(ASSETS / f"{img}.png"), check_existing=True)
    h = w * im.size[1] / im.size[0]
    ob = plane(name, ASSETS / f"{img}.png", 0, 0, w, h, 0)
    for v in ob.data.vertices:
        v.co.x -= w * px
        v.co.z = (v.co.z - h * pz) * thick
    ob.data.materials[0].surface_render_method = "DITHERED"
    return ob


def strip_(name):
    me = bpy.data.meshes.new(name)
    me.from_pydata([(0, 0, -.018), (1, 0, -.018), (1, 0, .018), (0, 0, .018)], [], [(0, 1, 2, 3)])
    mt = bpy.data.materials.new("string")
    em = mt.node_tree.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (0.02, 0.015, 0.012, 1)
    mt.node_tree.links.new(em.outputs[0], mt.node_tree.nodes["Material Output"].inputs["Surface"])
    me.materials.append(mt)
    ob = bpy.data.objects.new(name, me)
    scene.collection.objects.link(ob)
    return ob


GRIP_A = (265, 872)
side_archer("archer.A1", 54.5, AR_Z + AR_H * 0.74, AR_Y - 0.3, (72, 106))
side_archer("archer.A2", 56.5, AR_Z + AR_H * 0.78, AR_Y - 0.2, (84, 115))

scene.frame_set(F0 + 1)
bpy.ops.wm.save_as_mainfile(filepath=str(BLEND), compress=True)
print("hilda old order:", old_order)
print(f"shot 02: frames {F0 + 1}-{END} | brake {T_BRAKE} release {T_REL} hit {HIT_T} | lip {lip:.2f} | Zug climb {T_CLIMB} top {T_TOP}"
      f" | puff {t_puff} | stone {tuple(p0)} -> {tuple(p1)}")
