"""Séance 03, round 1, shot 00 (Chadbjorn falls) with the cutout puppets: build shot-00.blend.

    .venv/bin/python Campagnes/C1/Storyboard/round1/cutout/shot_assets.py
    flatpak run org.blender.Blender -b --python <abs>/Campagnes/C1/Storyboard/round1/cutout/shot_00.py

10 s (frames 1-240), 1920x1080, 24 fps, posed on 2s. Storyboard: ../../seance-03-round-1.md, shot 00.
Chadbjorn runs straight at us, terrified (extreme close-up on his face); he looks back (back of his head) at six
goblins on his heels, turns forward and runs harder; the camera is wide by the throw: the slinger plants its feet,
whirls the sling and lets fly, the stone cracks into the back of his head, he pitches forward out of frame; the pack
runs on past the camera.

Fake perspective: everything stands on a beach whose horizon is at z = HORIZON. A puppet at distance d stands at
x = X / d with its feet at z = HORIZON - HORIZON / d and is scaled 1 / d (Chadbjorn is at d ~ 1).
The white sticker border is drawn round the characters only: they render in view layer "Chars", the background in "BG".
"""
import json
import math
import random
from pathlib import Path

import sys

import bpy
from mathutils import Euler, Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent / "gull"))
import gull_flap  # noqa: E402
sys.path.insert(0, str(Path(__file__).resolve().parents[5] / "rules/art/characters/cutout"))
import draw_order  # noqa: E402  (what is in front of what: its ORDER list only)
import cast  # noqa: E402  (the cast's heights)

HERE = Path(__file__).resolve().parent
ASSETS = HERE / "assets"
CUT = HERE.parents[4] / "rules/art/characters/cutout"
BLEND = HERE / "shot-00.blend"
END = 240
HORIZON = 2.45
S = 0.0015  # Blender units per body-sheet pixel, as in build_rig.py
random.seed(3)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.name = "Shot 00"
r = scene.render
r.resolution_x, r.resolution_y, r.fps = 1920, 1080, 24
scene.frame_start, scene.frame_end = 1, END
r.engine = "BLENDER_EEVEE"
scene.eevee.taa_render_samples = 16
scene.view_settings.view_transform = "Standard"
r.film_transparent = True


def collection(name, parent=None):
    c = bpy.data.collections.new(name)
    (parent or scene.collection).children.link(c)
    return c


BG, CHARS = collection("BG"), collection("Chars")
FX = collection("FX", CHARS)


# ------------------------------------------------------------------ helpers
def image_mat(path):
    name = path.stem
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    img = bpy.data.images.load(str(path))
    img.pack()
    mat = bpy.data.materials.new(name)
    mat.surface_render_method = "DITHERED"  # per-pixel depth: "BLENDED" sorts whole objects by their centre, wrong order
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


def sprite(name, path, height, coll, pivot=(0.5, 0.5)):
    """A plane HEIGHT tall in the XZ plane showing PATH, its origin at PIVOT (fractions of width, height from bottom)."""
    img_w, img_h = bpy.data.images.load(str(path), check_existing=True).size
    w = height * img_w / img_h
    px, pz = pivot
    me = bpy.data.meshes.new(name)
    me.from_pydata([(-px * w, 0, -pz * height), ((1 - px) * w, 0, -pz * height), ((1 - px) * w, 0, (1 - pz) * height),
                    (-px * w, 0, (1 - pz) * height)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new()
    for loop, co in zip(uv.data, [(0, 0), (1, 0), (1, 1), (0, 1)]):
        loop.uv = co
    me.materials.append(image_mat(path))
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    return ob


def key(ob, f, loc=None, scale=None, rot=None):
    if loc is not None:
        ob.location = loc
        ob.keyframe_insert("location", frame=f)
    if scale is not None:
        ob.scale = (scale,) * 3 if isinstance(scale, (int, float)) else scale
        ob.keyframe_insert("scale", frame=f)
    if rot is not None:
        ob.rotation_euler = (0, rot, 0)
        ob.keyframe_insert("rotation_euler", frame=f)


def ease(t):
    t = min(max(t, 0.0), 1.0)
    return t * t * (3 - 2 * t)


def lerp(a, b, t):
    return a + (b - a) * t


# ------------------------------------------------------------------ background (view layer BG)
W_BG = 11.0
H_BG = W_BG * 1536 / 2688
layers = {}
for name, top, y in (("bg-sky", HORIZON + 0.45 * H_BG, 9.0), ("bg-cliff", 2.1 + 0.6 * H_BG, 8.5),
                     ("bg-beach", 2.0 + 0.27 * H_BG, 8.0)):
    # each layer pivots on the horizon so its scale (parallax, approach) keeps the horizon in place
    pivot_z = (HORIZON - (top - H_BG)) / H_BG
    ob = sprite(name, ASSETS / f"{name}.png", H_BG, BG, pivot=(0.5, pivot_z))
    ob.location = (0, y, HORIZON)
    layers[name] = ob

# ------------------------------------------------------------------ puppets
def load_puppet(char):
    blend = CUT / char / f"{char}-cutout.blend"
    with bpy.data.libraries.load(str(blend), link=False) as (src, dst):
        dst.collections = ["Rig", "Parts"]
    rig_c, parts_c = dst.collections
    holder = collection(f"{char}.{len([c for c in CHARS.children if c.name.startswith(char)])}", CHARS)
    holder.children.link(rig_c)
    holder.children.link(parts_c)
    rig = next(o for o in rig_c.objects if o.type == "ARMATURE")
    rig.animation_data_clear()
    rig.animation_data_create()
    rig.show_in_front = False
    axes = json.loads((CUT / char / "pieces" / "axes.json").read_text())
    return rig, axes


class Puppet:
    def __init__(self, char, X, d, size=1.0):
        self.rig, self.axes = load_puppet(char)
        self.X, self.d, self.size = X, d, size
        self.pb = self.rig.pose.bones
        self.shadow = None

    def place(self, f, X=None, d=None, dz=0.0, tilt=0.0):
        X = self.X if X is None else X
        d = self.d if d is None else d
        key(self.rig, f, loc=(X / d, d, HORIZON - HORIZON / d + dz), scale=self.size / d, rot=math.radians(tilt))
        if self.shadow:  # keyed, not parented: the BG pass, where the shadow renders, does not hold the rig
            key(self.shadow, f, loc=(X / d, d, HORIZON - HORIZON / d + dz + 0.02 * self.size / d),
                scale=self.size / d, rot=math.radians(tilt))

    def rot(self, bone, deg):
        i, sign = self.axes[bone]
        self.pb[bone].rotation_euler[i] = math.radians(deg) * sign

    def scale(self, bone, along):
        self.pb[bone].scale[1] = along

    def lift(self, z):
        self.pb["root"].location = self.pb["root"].bone.matrix_local.to_3x3().inverted() @ Vector((0, 0, z))

    def set(self, bone, prop, v):
        self.pb[bone][prop] = v

    def key_pose(self, f):
        for pb in self.pb:
            pb.keyframe_insert("rotation_euler", frame=f)
            pb.keyframe_insert("scale", frame=f)
            pb.keyframe_insert("location", frame=f)
            for prop in ("eyes", "brows", "mouth", "pose", "view"):
                if prop in pb.keys():
                    pb.keyframe_insert(f'["{prop}"]', frame=f)

    def run(self, phase, arms=16, pump=1.0, spread=4, bend=55):
        """Front-view run at PHASE (0-1): arms pumping across the body, the lifted thigh foreshortened toward us."""
        s = math.sin(2 * math.pi * phase)
        for side, k, sv in (("R", -1, s), ("L", 1, -s)):
            self.rot(f"upper_arm.{side}", k * (arms + 6 * sv))
            self.rot(f"forearm.{side}", k * -(bend + 35 * sv) * pump)
            self.rot(f"hand.{side}", k * -10)
            self.rot(f"thigh.{side}", k * spread)
            self.scale(f"thigh.{side}", 1 - 0.28 * max(0.0, sv))
            self.rot(f"shin.{side}", -k * 8 * max(0.0, sv))
            self.rot(f"foot.{side}", 0)
            if f"ear.{side}" in self.pb:
                self.rot(f"ear.{side}", k * -10 * abs(s))
        self.rot("spine", 3 * s)
        self.rot("head", -2 * s)
        self.rot("neck", 0)
        self.scale("spine", 1.0)
        self.lift(0.05 * abs(s))
        return s

    def stand(self, legs=12):
        for side, k in (("R", -1), ("L", 1)):
            self.rot(f"thigh.{side}", k * legs)
            self.scale(f"thigh.{side}", 1.0)
            self.rot(f"shin.{side}", -k * legs * 0.6)
            self.rot(f"foot.{side}", 0)
        self.lift(-0.04)


def bone_world(p, bone, tail=False, along=0.0):
    pb = p.pb[bone]
    pt = pb.tail if tail else pb.head.lerp(pb.tail, along)
    return p.rig.matrix_world @ pt


def held(p, bone, path, height, along, slot, angle, at, mirror=False):
    """A weapon in the hand that keeps a fixed angle in the picture (ANGLE degrees about the view axis, + turns clockwise
    on screen) however the arm swings: a pivot follows the hand's grip point (ALONG = 0 wrist .. 1
    fingertips) by a Copy Location constraint, without taking its rotation."""
    pivot = bpy.data.objects.new(f"{path.stem}.pivot", None)
    p.rig.users_collection[0].objects.link(pivot)
    pivot.parent = p.rig  # the rig object: its place and scale, not the bone's turn
    c = pivot.constraints.new("COPY_LOCATION")
    c.target, c.subtarget, c.head_tail = p.rig, bone, along
    ob = sprite(path.stem, path, height, pivot.users_collection[0], pivot=at)
    if mirror:
        for v in ob.data.vertices:
            v.co.x = -v.co.x
        ob.data.flip_normals()
    ob.parent = pivot
    ob.location = (0, draw_order.depth(slot), 0)
    draw_order.tag(ob, slot)
    ob.rotation_euler = (0, math.radians(angle), 0)
    return pivot, ob


def attach(p, bone, path, height, grip, slot, up_tilt=0.0, coll=None, at=(0.5, 0.0), mirror=False):
    """A prop held by BONE: a pivot empty at the grip (its rotation = the bone's) and the sprite under it."""
    scene.frame_set(1)
    pivot = bpy.data.objects.new(f"{path.stem}.pivot", None)
    (coll or p.rig.users_collection[0]).objects.link(pivot)
    pivot.parent, pivot.parent_type, pivot.parent_bone = p.rig, "BONE", bone
    bpy.context.view_layer.update()
    pb = p.pb[bone]
    tail_m = p.rig.matrix_world @ Matrix.Translation(pb.tail) @ pb.matrix.to_3x3().normalized().to_4x4()
    grip_world = tail_m @ Vector(grip)
    pivot.matrix_world = Matrix.Translation(grip_world) @ tail_m.to_3x3().to_4x4()
    bpy.context.view_layer.update()
    pivot.rotation_euler = (0, 0, 0)
    ob = sprite(path.stem, path, height, pivot.users_collection[0], pivot=at)
    if mirror:  # flipped left to right about the grip
        for v in ob.data.vertices:
            v.co.x = -v.co.x
        ob.data.flip_normals()
    ob.parent = pivot
    bpy.context.view_layer.update()
    sc = p.rig.matrix_world.to_scale()[0]
    draw_order.tag(ob, slot)
    ob.matrix_world = (Matrix.Translation(grip_world + Vector((0, draw_order.depth(slot) * sc, 0)))
                       @ Matrix.Rotation(math.radians(up_tilt), 4, "Y") @ Matrix.Scale(sc, 4))
    return pivot, ob


# Chadbjorn and the pack (X, distance, size); the goblins are child-sized next to the lanky boy
T_LOOK, T_BACK, T_FWD = 72, 76, 102     # look back: start turning, back of head shown, facing us again
T_STOP, T_WHIRL, T_LET, T_HIT = 128, 136, 172, 186
T_GONE = 206
T_CUT, T_WIDE = 36, 60                  # close on his face, then a hard cut to the wide shot, held still for good
T_SL_IN, T_SL_OUT = 132, 176            # hard cut to a close-up of the slinger (whirl and release), and back


def phase(f):
    """His stride phase (0-1 per cycle of two steps): 12 frames a cycle, 10 once he runs harder."""
    return f / 12 if f < T_FWD else T_FWD / 12 + (f - T_FWD) / 10


def stride_time(f, ph):
    """Time warped so the body surges at each footfall and hangs over the planted foot: he moves on the ground in
    steps, not in a slide. ph is this runner's phase; two steps per cycle."""
    period = 12 if f < T_FWD else 10
    return f + period / (4 * math.pi) * math.sin(4 * math.pi * ph)


def chad_base(f):
    """His distance, smooth: far off at first, closer and closer, faster and faster after the look back."""
    if f <= T_WIDE:
        return lerp(3.4, 3.1, f / T_WIDE)
    if f <= T_FWD:
        return lerp(3.1, 2.55, (f - T_WIDE) / (T_FWD - T_WIDE))
    k = min((f - T_FWD) / (T_HIT - T_FWD), 1.0)
    return lerp(2.55, 0.55, k ** 1.25)


def chad_d(f):
    return chad_base(stride_time(min(f, T_HIT), phase(min(f, T_HIT))))


chad = Puppet("chadbjorn", 0.0, chad_d(1), size=cast.scale("chadbjorn"))
PACK = [  # name, X, gap behind him, weapon, shield, cycle offset, weapon hand (R right-handed, L left-handed)
    ("W1", 3.2, 0.45, "sling", None, 0.0, "R"),
    ("W2", -1.7, 0.75, "sword", "shield_red", 0.3, "R"),
    ("W3", -0.5, 1.0, "axe", "shield_blue", 0.6, "L"),
    ("W4", 1.5, 0.85, "sword", None, 0.15, "R"),
    ("W5", 0.8, 1.35, "axe", None, 0.45, "R"),
    ("W6", -2.8, 1.2, "sword", "shield_blue", 0.8, "L"),
]
gobs = []
for name, X, gap, weapon, shield, off, hand in PACK:
    g = Puppet("goblin", X, chad_d(1) + gap, size=cast.scale("goblin") * random.uniform(0.95, 1.05))
    g.name, g.weapon, g.shield, g.off, g.gap, g.hand = name, weapon, shield, off, gap, hand
    g.tilt = random.uniform(-18, 18)  # each holds his weapon at his own angle
    gobs.append(g)


def pack_d(g, f):
    """The pack keeps a few strides behind him, gaining; after he falls it runs on past the camera."""
    gap = g.gap * (1 - 0.3 * min(f, T_HIT) / END)
    if f < T_HIT:  # its own strides: it surges at its own footfalls
        return chad_base(stride_time(f, (f / 12 + g.off) % 1.0)) + gap
    at_hit = chad_base(T_HIT) + gap
    return lerp(at_hit, 0.4 + 0.3 * g.gap, ease((f - T_HIT) / (END - T_HIT)))

# ------------------------------------------------------------------ props in hand (rest pose, rigs at frame 1 place)
for p in [chad] + gobs:
    p.place(1)
scene.frame_set(1)
bpy.context.view_layer.update()
SLING = None
def left_handed(p):
    """Swap the two hands' draw-order slots: the left hand now holds the weapon, in front; the right goes behind the
    shield. The depth comes from draw_order only."""
    for ob in p.rig.children:
        slot = ob.get("slot")
        if slot in ("hand.weapon", "hand.shield"):
            new = "hand.shield" if slot == "hand.weapon" else "hand.weapon"
            ob.location.y += draw_order.depth(new) - draw_order.depth(slot)
            draw_order.tag(ob, new)


for g in gobs:
    wh, sh = ("hand.R", "forearm.L") if g.hand == "R" else ("hand.L", "forearm.R")
    lefty = g.hand == "L"  # a left-hander's weapon points the other way: across the body is to the left
    if lefty:
        left_handed(g)
    hand_len = (g.pb[wh].tail - g.pb[wh].head).length
    grip = (0, -hand_len * 0.55, 0)  # from the hand bone's tail back toward the palm
    if g.weapon == "sling":
        SLING = attach(g, wh, ASSETS / "sling.png", 0.8, grip, "weapon", at=(0.55, 0.95))  # hangs by the cord
    elif g.weapon == "axe":  # held low on the haft, the head up and across the body
        held(g, wh, ASSETS / "axe.png", 1.15, 0.45, "weapon", (-40 if lefty else 40) + g.tilt, at=(0.22, 0.12), mirror=lefty)
    else:  # the sword is drawn lying flat, point to the right: turned so the point goes across the body, a bit up
        held(g, wh, ASSETS / "sword.png", 0.3, 0.45, "weapon", (25 if lefty else -25) + g.tilt, at=(0.17, 0.5), mirror=lefty)
    if g.shield:
        fl = (g.pb[sh].tail - g.pb[sh].head).length
        attach(g, sh, ASSETS / f"{g.shield}.png", 0.8 if "kite" not in g.shield else 0.95,
               (0, -fl * 0.5, 0), "shield", at=(0.5, 0.5))

# two of them wear sailor beanies
for g, colour in ((gobs[1], "navy"), (gobs[4], "red")):
    head_len = (g.pb["head"].tail - g.pb["head"].head).length
    attach(g, "head", ASSETS / f"beanie-{colour}.png", 0.62, (0, -head_len * 0.43, 0), "hat", at=(0.5, 0.06))

# long soft shadows cast toward us (the sun is low behind them), on the ground: in the BG layer, under everyone
for p in [chad] + gobs:
    p.shadow = sprite(f"shadow.{p.rig.name}", ASSETS / "shadow.png", 2.6 if p is chad else 2.2 / cast.scale("goblin"), BG,
                      pivot=(0.5, 0.97))

# ------------------------------------------------------------------ action

for f in range(1, END + 1, 2):
    t = f / END
    # --- Chadbjorn
    ph = phase(f) % 1.0
    if f < T_HIT:
        s = chad.run(ph, arms=24, bend=25, pump=1.0 if f < T_FWD else 1.25)
        chad.set("hand.R", "pose", 4)  # back of the fist
        chad.set("hand.L", "pose", 4)  # back of the fist
        gasp = (f // 8) % 2
        profile = T_LOOK - 4 <= f < T_BACK + 2 or T_FWD - 4 <= f < T_FWD + 2
        if T_LOOK - 4 <= f < T_FWD + 2:  # the turn: profile, back of the head, profile again (the face is drawn in)
            chad.set("head", "view", 2 if profile else 1)
            for prop in ("eyes", "brows", "mouth"):
                chad.set("head", prop, 9)
            chad.rot("spine", 8 + 3 * s)
            chad.rot("head", 10)
        else:
            chad.set("head", "view", 0)
            chad.set("head", "eyes", 3)
            chad.set("head", "brows", 2)
            chad.set("head", "mouth", 2 if (gasp or f >= T_FWD) else 4)
            if T_LOOK <= f < T_BACK or T_FWD <= f < T_FWD + 4:  # the turn: a twist and a squash
                chad.rot("spine", 10)
                chad.rot("head", 14)
                chad.scale("spine", 0.96)
        chad.place(f, d=chad_d(f))
    else:  # hit: head snaps forward, eyes roll, he pitches out of the bottom of the frame
        k = (f - T_HIT) / (T_GONE - T_HIT)
        chad.set("head", "eyes", 2)
        chad.set("head", "brows", 9)
        chad.set("head", "mouth", 4)
        chad.set("hand.R", "pose", 0)
        chad.set("hand.L", "pose", 0)
        chad.pb["head"].location = (0, -0.12 if f < T_HIT + 4 else 0, 0)
        chad.rot("neck", 0)
        chad.rot("head", -8)
        for side, sg in (("R", -1), ("L", 1)):
            chad.rot(f"upper_arm.{side}", sg * lerp(40, 150, ease(k * 1.5)))
            chad.rot(f"forearm.{side}", sg * 20)
            chad.rot(f"thigh.{side}", sg * 6)
            chad.scale(f"thigh.{side}", 1.0)
        chad.place(f, d=chad_d(T_HIT), dz=-6.0 * ease(k) ** 1.6, tilt=-18 * ease(k))
    chad.key_pose(f)

    # --- the pack
    for g in gobs:
        gd = pack_d(g, f)
        if g.name == "W1" and f >= T_LET + 8:  # the slinger was left behind by its throw: it runs on from there
            gd = lerp(pack_d(g, T_STOP), 0.6, ease((f - T_LET - 8) / (END - T_LET - 8)))
        g.set("hand.R", "pose", 4)  # back of the fist over the haft
        g.set("hand.L", "pose", 4)  # back of the fist
        g.set("head", "eyes", 4)
        g.set("head", "brows", 9)
        g.set("head", "mouth", 1 if (f // 10 + int(g.off * 10)) % 3 else 2)
        if g.name == "W1" and T_STOP <= f < T_LET + 8:  # the slinger plants its feet and throws
            g.stand(14)
            g.rot("spine", 0)
            g.rot("head", 0)
            g.set("head", "mouth", 1)
            if f < T_WHIRL:
                g.rot("upper_arm.R", -60)
                g.rot("forearm.R", -30)
            elif f < T_LET:
                g.rot("upper_arm.R", -135)  # up and out to the side, clear of the head
                g.rot("forearm.R", -15)
            else:  # follow-through, arm whipped down and across
                g.rot("upper_arm.R", -30)
                g.rot("forearm.R", 60)
                g.set("head", "mouth", 2)
            g.rot("upper_arm.L", 30)
            g.rot("forearm.L", -40)
            g.place(f, d=pack_d(g, T_STOP))
        else:
            g.run((f / 12 + g.off) % 1.0, arms=20)
            g.place(f, d=gd)
        g.key_pose(f)

    # --- the sling: hangs, whirls twice overhead, lets go
    pivot = SLING[0]
    i, sign = gobs[0].axes["hand.R"]
    if T_WHIRL <= f < T_LET:
        pivot.rotation_euler[i] = sign * 2 * math.pi * 3 * (f - T_WHIRL) / (T_LET - T_WHIRL)
    else:
        pivot.rotation_euler[i] = 0
    pivot.keyframe_insert("rotation_euler", frame=f)

# camera: extreme close-up on his face, opens up for the look back, wide by the throw (on 1s, smooth)
cam_data = bpy.data.cameras.new("Camera")
cam_data.type = "ORTHO"
cam = bpy.data.objects.new("Camera", cam_data)
scene.collection.objects.link(cam)
scene.camera = cam
cam.rotation_euler = (math.pi / 2, 0, 0)
FACE = 2.63  # height of his face above his feet, in rig units
WIDE_O, WIDE_Z = 7.0, 2.0
for f in range(1, END + 1):
    d = chad_base(min(f, T_CUT))
    x = 0.0
    if f < T_CUT:  # his face fills the frame
        o, z = 1.6 / d, HORIZON - HORIZON / d + FACE / d
    elif T_SL_IN <= f < T_SL_OUT:  # the slinger from the waist up, room above for the whirling sling
        sl = gobs[0]
        ds = pack_d(sl, T_STOP)
        sc = sl.size / ds
        o, x, z = 4.2 * sc, sl.X / ds, HORIZON - HORIZON / ds + 2.45 * sc
    else:  # hard cut to the wide shot, fixed: the ground stays put, so his growth and his steps read
        o, z = WIDE_O, WIDE_Z
    cam_data.ortho_scale = o
    cam_data.keyframe_insert("ortho_scale", frame=f)
    key(cam, f, loc=(x, -20, z))
    # in the close-up the far layers keep more of their size (a long lens look); after the cut they are still
    for name, a in (("bg-sky", 0.55), ("bg-cliff", 0.4), ("bg-beach", 0.12)):
        key(layers[name], f, scale=(o / WIDE_O) ** a)
for ob in (cam, cam_data, *layers.values()):  # the cut lands on one frame, no in-between
    bag = ob.animation_data.action
    from bpy_extras import anim_utils
    for fc in anim_utils.action_get_channelbag_for_slot(bag, ob.animation_data.action_slot).fcurves:
        for kp in fc.keyframe_points:
            kp.interpolation = "CONSTANT"

# ground markers: pebbles lying on the beach along his path, which he runs past (in the BG layer: no border)
random.seed(11)
for n in range(18):
    d = random.uniform(0.75, 3.6)
    X = random.uniform(-1.6, 1.6)
    peb = sprite(f"ground.{n}", ASSETS / f"fx-pebble{1 + n % 2}.png", 0.2 * random.uniform(0.7, 1.3) / d, BG,
                 pivot=(0.5, 0.15))
    peb.location = (X / d, 7.0 - 0.01 * n, HORIZON - HORIZON / d)

# small rocks scattered in front of the boulders at the foot of the cliff
random.seed(8)
for n in range(12):
    d = random.uniform(3.2, 4.1)
    x = random.uniform(-3.0, -0.5)
    img = f"boulder{1 + n % 4}.png" if n % 3 else f"fx-pebble{1 + n % 2}.png"
    r = sprite(f"rock.{n}", ASSETS / img, random.uniform(0.07, 0.17) * 3.2 / d, BG, pivot=(0.5, 0.06))
    r.location = (x, 7.3 - 0.01 * n, HORIZON - HORIZON / d)
    r.scale.x = random.choice((-1, 1))

# ------------------------------------------------------------------ the sea moves, gulls cross the sky (BG layer)
sky, beach = layers["bg-sky"], layers["bg-beach"]


def child(name, path, height, parent, loc, pivot=(0.5, 0.0)):
    ob = sprite(name, ASSETS / path, height, BG, pivot=pivot)
    ob.parent = parent
    ob.location = loc
    return ob


CLIFF_X = -0.3  # the cliff's foot hides the sea left of this (wide shot): no waves there

# big boulders fallen at the foot of the cliff (X, distance, height, image); far ones smaller and higher up the beach
for n, (X, d, h, img) in enumerate([(-3.9, 4.6, 0.75, 1), (-2.6, 4.3, 0.6, 3), (-1.6, 4.9, 0.55, 2),
                                    (-3.3, 3.6, 0.5, 4), (-0.9, 5.3, 0.42, 1)]):
    b = sprite(f"boulder.{n}", ASSETS / f"boulder{img}.png", h * 3.2 / d, BG, pivot=(0.5, 0.06))
    b.location = (X * 3.2 / d, 7.5 + 0.01 * d, HORIZON - HORIZON / d)
random.seed(5)
for n in range(14):  # foam crests far out: each rises, curls and sinks again, drifting with the swell
    zoff = random.uniform(-0.42, -0.06)  # below the horizon, above the waterline
    far = 1 - (zoff + 0.42) / 0.36       # 1 near the shore, 0 at the horizon
    ob = child(f"crest.{n}", f"sea-crest{1 + n % 4}.png", lerp(0.07, 0.22, far), sky,
               (random.uniform(CLIFF_X, 5), -0.02, zoff))
    x0, L, ph = ob.location.x, random.randint(36, 64), random.randint(0, 64)
    for f in range(1, END + 1, 2):
        u = ((f + ph) % L) / L
        key(ob, f, loc=(x0 + 0.003 * f, -0.02, zoff), scale=max(0.0, math.sin(math.pi * min(u * 1.6, 1.0))))
for n in range(4):  # waves breaking on the shore: the foam surges up the shingle, then sinks back
    x0 = CLIFF_X + 0.5 + n * 1.3 + random.uniform(-0.2, 0.2)
    ob = child(f"splash.{n}", f"sea-splash{1 + n % 2}.png", 0.42, beach, (x0, 0.05, -0.5))  # behind the beach's edge
    L, ph = random.randint(44, 60), random.randint(0, 60)
    for f in range(1, END + 1, 2):
        u = ((f + ph) % L) / L
        rise = math.sin(math.pi * min(u * 1.4, 1.0)) if u < 1 / 1.4 else 0.0
        key(ob, f, scale=(0.7 + 0.5 * rise, 1, 0.15 + rise))
# gulls resting on the shingle in the foreground; just after the cut to the wide shot they take off, startled by the
# chase, and flap away over the sea, shrinking into the sky
T_STARTLE = T_CUT + 6
GULLS = [(-2.0, 1.08, 0, -1), (-1.25, 1.18, 3, -1), (1.5, 1.1, 1, 1), (2.4, 1.22, 4, 1)]  # X, distance, delay, way
for n, (X, d, delay, way) in enumerate(GULLS):
    size = 0.5 / d
    ground = Vector((X / d, 6.0 - 0.01 * n, HORIZON - HORIZON / d))
    stand = sprite(f"gull.{n}.stand", ASSETS / "sea-gull-standing.png", size, BG, pivot=(0.5, 0.0))
    fly = gull_flap.make_gull(f"gull.{n}", BG, size=size * 1.6, method="BLENDED")
    flip = -1 if way > 0 else 1  # the drawings face left (standing) / right (flying): turn them the way they go
    t0 = T_STARTLE + delay
    away = Vector((way * 7.5, ground.y, ground.z + 1.4 + 0.3 * n))  # sideways, out by the side of the frame
    for f in range(1, END + 1, 2):
        if f < t0:
            key(stand, f, loc=ground, scale=(flip * (1 if way > 0 else 1), 1, 1))
            key(fly, f, loc=ground, scale=0)
            if f > T_CUT and (f // 6 + n) % 3 == 0:  # a peck or a head bob while they rest
                key(stand, f, loc=ground + Vector((0, 0, -0.01)), scale=(flip, 0.95, 1))
            continue
        k = min((f - t0) / 46, 1.0)
        e = 1 - (1 - k) ** 2  # a burst off the ground, then gliding on
        pos = ground.lerp(away, e) + Vector((0, 0, 0.5 * math.sin(math.pi * min(k * 1.5, 1.0))))
        sc = lerp(1.0, 0.85, e)
        key(stand, f, scale=0)
        key(fly, f, loc=pos + Vector((0, 0, 0.3 * size * sc)), scale=(way * sc, sc, sc),
            rot=-6 if way > 0 else 6)  # beak tipped up a little as they climb
    # a frantic beat on take-off, settling into a steadier one
    gull_flap.animate_flap(fly, t0, t0 + 24, period=12, phase=0.2 * n)
    gull_flap.animate_flap(fly, t0 + 24, END, period=16, phase=0.2 * n, glide=[(t0 + 60, t0 + 90)])

# ------------------------------------------------------------------ the archers' rock at the cliff's foot: A1 and A2 climb over it from behind
sys.path.insert(0, str(HERE))
import archer_gear  # noqa: E402

RD = 3.4                                # the rock's distance
RW, RX, RZ = 2.35, -2.3, HORIZON - HORIZON / RD
RH = RW * 273 / 676
arock = sprite("archers.rock", ASSETS / "archers-rock.png", RH, CHARS, pivot=(0.5, 0.05))
arock.location = (RX, RD, RZ)


def rock_archer(name, x, top, t0, n_climb, out_of_step):
    """Head and arms come up behind the rock's crest from T0, hand over hand; over it after N_CLIMB frames; then bow up, crowing."""
    p = Puppet("goblin", 0, RD, size=cast.scale("goblin") * 0.98)
    p.rig.name = name
    archer_gear.wear(p.rig)
    key(p.rig, 1, loc=(x, RD + 0.1, top), scale=p.size / RD)
    bow = held(p, "hand.R", ASSETS / "zug-bow.png", 2.1, 0.45, "weapon", -8, at=(265 / 329, 1 - 872 / 1530), mirror=True)[1]
    bow.scale.x = 0.6
    t1 = t0 + n_climb
    for f in range(1, END + 1, 2):
        k = (f - t0) / n_climb
        sc = p.size / RD
        if f < t0:
            key(p.rig, f, loc=(x, RD + 0.1, top - 3.2 * sc), scale=sc)
        elif f < t1:                     # up in four heaves, each arm in turn over the edge
            q = k * 4
            u = (int(q) + ease(min((q % 1) * 1.6, 1))) / 4
            reach = (int(q) + out_of_step) % 2
            for side, sg in (("R", -1), ("L", 1)):
                up = (side == "R") == (reach == 0)
                p.rot(f"upper_arm.{side}", sg * (150 if up else 95))
                p.rot(f"forearm.{side}", sg * (-20 if up else -70))
                p.rot(f"thigh.{side}", sg * (30 if up else 8))
                p.scale(f"thigh.{side}", 0.65 if up else 1.0)
                p.rot(f"shin.{side}", -sg * 20)
            p.rot("spine", 5 if reach else -5)
            p.rot("head", -4 if reach else 4)
            key(p.rig, f, loc=(x, RD + 0.1, top - 3.2 * sc + 2.8 * sc * u), scale=sc)
        else:                            # over the crest, down a step on our side, then shakes its bow at the chase
            j = f - t1
            hop = 0.10 * math.sin(math.pi * min(j / 8, 1))
            p.stand(10 if j > 8 else 22)
            b = ((f + 5 * out_of_step) // 8) % 2
            p.rot("upper_arm.R", -(95 if b else 70) if j > 8 else -60)
            p.rot("forearm.R", -20 if b else -35)
            p.rot("upper_arm.L", 40 if b else 60)
            p.rot("forearm.L", 70 if b else 30)
            p.rot("spine", 3 if b else -3)
            p.rot("head", -5 if b else 5)
            key(p.rig, f, loc=(x, RD - 0.1, top - 0.11 - 0.05 * ease(j / 8) + hop + (0.025 if b and j > 8 else 0)), scale=sc)
        p.set("hand.R", "pose", 4)
        p.set("hand.L", "pose", 4 if f >= t1 else 1)
        p.set("head", "eyes", 4)
        p.set("head", "brows", 9)
        p.set("head", "mouth", 3 if f < t1 else 2 if (f // 8) % 2 else 1)
        p.key_pose(f)


rock_archer("A1", -1.85, RZ + 0.86 * RH, 50, 48, 0)
rock_archer("A2", -2.62, RZ + 0.90 * RH, 84, 40, 1)

# ------------------------------------------------------------------ effects (need the posed rigs: evaluate per frame)
def pool(name, path, height, n):
    obs = []
    for k in range(n):
        ob = sprite(f"{name}.{k}", path, height, FX)
        key(ob, 1, scale=0)
        obs.append(ob)
    return obs


def evaluate(f):
    scene.frame_set(f)
    bpy.context.view_layer.update()


# sweat: drops fly off his brow while we are close
drops = pool("sweat", ASSETS / "fx-sweat2.png", 0.13, 4)
for n, f0 in enumerate([3, 9, 15, 21, 27, 120, 132, 144, 156, 168]):
    ob = drops[n % len(drops)]
    evaluate(f0)
    brow = bone_world(chad, "head", along=0.62)
    side = -1 if n % 2 else 1
    for j, f in enumerate(range(f0, f0 + 10, 2)):
        k = j / 4
        key(ob, f, loc=brow + Vector((side * (0.32 + 0.35 * k), -0.05, 0.1 - 0.45 * k * k)), scale=1.0,
            rot=side * -0.5 * k)
    key(ob, f0 + 10, scale=0)

# dust: puffs under his feet once wide, under the slinger's planted feet, and where he goes down
puffs = pool("dust", ASSETS / "fx-dust1.png", 0.45, 6)
falls = [f for f in range(T_WIDE, T_HIT) if int(phase(f) * 2) != int(phase(f - 1) * 2)]  # each footfall
events = [(f, chad, "foot.L" if int(phase(f) * 2) % 2 else "foot.R", 1.0) for f in falls]
events += [(T_STOP + 2, gobs[0], "foot.R", 0.8), (T_STOP + 2, gobs[0], "foot.L", 0.8)]
for n, (f0, p, bone, size) in enumerate(events):
    ob = puffs[n % len(puffs)]
    evaluate(f0)
    pt = bone_world(p, bone, tail=True)
    sc = p.rig.matrix_world.to_scale()[0] * size
    for j, f in enumerate(range(f0, f0 + 10, 2)):  # stays where the foot struck the ground; he runs on past it
        key(ob, f, loc=pt + Vector((0, -0.2, 0.06 * j * sc)), scale=sc * (0.5 + 0.18 * j))
    key(ob, f0 + 10, scale=0)

# the stone: from the whirling sling to the back of his head, with a trail; a burst on impact
evaluate(T_LET - 1)
start = bone_world(gobs[0], "hand.R", tail=True)
evaluate(T_HIT)
target = bone_world(chad, "head", along=0.55) + Vector((0, 0.3, 0))
stone = sprite("stone", ASSETS / "fx-stone.png", 0.2, FX)
trail = sprite("trail", ASSETS / "fx-trail.png", 0.5, FX, pivot=(0.95, 0.9))
key(stone, 1, scale=0)
key(trail, 1, scale=0)
ctrl = (start + target) / 2 + Vector((0, 0, 1.6))
prev = start
for f in range(T_LET, T_HIT + 1, 2):
    k = (f - T_LET) / (T_HIT - T_LET)
    pt = start.lerp(ctrl, k).lerp(ctrl.lerp(target, k), k)
    key(stone, f, loc=pt, scale=1.0 + 0.8 * k)
    v = pt - prev
    ang = -math.atan2(v.z, v.x) if v.length > 1e-6 else 0.0
    key(trail, f, loc=pt + Vector((0, 0.01, 0)), scale=(0.6 + k) if f >= T_SL_OUT else 0, rot=ang)
    prev = pt
key(stone, T_HIT + 2, scale=0)
key(trail, T_HIT + 2, scale=0)
burst = sprite("burst", ASSETS / "fx-burst.png", 1.3, FX)  # he is close by then
key(burst, 1, scale=0)
# behind his head (further from us than he is), peeking out at the upper corner on the slinger's side
key(burst, T_HIT, loc=target + Vector((0.8, 0.15, 0.35)), scale=1.0)
key(burst, T_HIT + 2, scale=1.3)
key(burst, T_HIT + 4, scale=1.1)
key(burst, T_HIT + 6, scale=0)

# where he went down: a big puff and pebbles kicked up at the bottom of the frame
evaluate(T_GONE)
spot = Vector((0.0, 0.5, -0.2))
big = sprite("dust.fall", ASSETS / "fx-dust3.png", 1.4, FX)
key(big, 1, scale=0)
for j, f in enumerate(range(T_GONE - 6, T_GONE + 10, 2)):
    key(big, f, loc=spot + Vector((0, 0, 0.15 * j)), scale=0.6 + 0.12 * j)
key(big, T_GONE + 10, scale=0)
for n in range(4):
    peb = sprite(f"pebble.{n}", ASSETS / f"fx-pebble{1 + n % 2}.png", 0.12, FX)
    key(peb, 1, scale=0)
    dx = (n - 1.5) * 0.5
    for j, f in enumerate(range(T_GONE - 6, T_GONE + 8, 2)):
        tj = j / 6
        key(peb, f, loc=spot + Vector((dx * (0.4 + tj), -0.3, 0.9 * tj - 1.1 * tj * tj)), scale=1.0, rot=tj * 3)
    key(peb, T_GONE + 8, scale=0)

# ------------------------------------------------------------------ posed on 2s: every key holds until the next
for ob in bpy.data.objects:
    ad = ob.animation_data
    if ob.type == "CAMERA" or ob.name.startswith("bg-") or not ad or not ad.action:
        continue
    from bpy_extras import anim_utils
    bag = anim_utils.action_get_channelbag_for_slot(ad.action, ad.action_slot)
    for fc in bag.fcurves:
        for kp in fc.keyframe_points:
            kp.interpolation = "CONSTANT"

# background sprites (soft shadows, foam, gulls, pebbles) blend their partial alpha: "Dithered" left them invisible
# or black-edged. Nothing in that layer overlaps in a way the per-object sorting of "Blended" gets wrong.
for ob in BG.objects:
    for m in (ob.data.materials if ob.type == "MESH" else ()):
        m.surface_render_method = "BLENDED"

# ------------------------------------------------------------------ view layers and the sticker border
vl_chars = scene.view_layers[0]
vl_chars.name = "Chars"
vl_bg = scene.view_layers.new("BG")
vl_chars.layer_collection.children["BG"].exclude = True
vl_bg.layer_collection.children["Chars"].exclude = True

tree = bpy.data.node_groups.new("Shot compositing", "CompositorNodeTree")
scene.compositing_node_group = tree
n = tree.nodes
rl_c, rl_b = n.new("CompositorNodeRLayers"), n.new("CompositorNodeRLayers")
rl_c.layer, rl_b.layer = "Chars", "BG"
dil = n.new("CompositorNodeDilateErode")
dil.name = dil.label = "Border width"
dil.inputs["Size"].default_value = 0  # the white sticker border: 0 = off (10 px to bring it back)
white = n.new("CompositorNodeSetAlpha")
white.inputs[0].default_value = (1, 1, 1, 1)
over1, over2 = n.new("CompositorNodeAlphaOver"), n.new("CompositorNodeAlphaOver")
tree.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
go = n.new("NodeGroupOutput")
tree.links.new(rl_c.outputs["Alpha"], dil.inputs[0])
tree.links.new(dil.outputs[0], white.inputs["Alpha"])
tree.links.new(rl_b.outputs["Image"], over1.inputs["Background"])
tree.links.new(white.outputs[0], over1.inputs["Foreground"])
tree.links.new(over1.outputs[0], over2.inputs["Background"])
tree.links.new(rl_c.outputs["Image"], over2.inputs["Foreground"])
tree.links.new(over2.outputs[0], go.inputs[0])

problems = draw_order.check(scene, [1, 60, 120, 150, 186, 200, 226, 240])
if problems:
    raise SystemExit("draw order broken:\n" + "\n".join(problems[:20]))
scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(BLEND), compress=True)
print("shot saved", BLEND)
