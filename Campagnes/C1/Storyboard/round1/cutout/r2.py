"""What shots 11-18 share. A shot script sets NAME, SRC, AT (frame of SRC it goes on from), F0, END_T, then runs this file in its own globals:
    exec(compile((HERE / "r2.py").read_text(), "r2.py", "exec"))
Times are frames into the shot (0 = the picture before its first)."""
import ast
import json
import math
import random
import sys

import bpy
from bpy_extras import anim_utils  # noqa: F401
from mathutils import Vector

ASSETS = HERE / "assets"  # noqa: F821
CUT = HERE.parents[4] / "rules/art/characters/cutout"  # noqa: F821
sys.path.insert(0, str(CUT))
import cast  # noqa: E402


def take(path, names, consts=()):
    for node in ast.parse((HERE / path).read_text()).body:  # noqa: F821
        if isinstance(node, ast.FunctionDef) and node.name in names:
            exec(compile(ast.Module([node], []), path, "exec"), globals())
        if isinstance(node, ast.Assign) and {n.id for n in ast.walk(node.targets[0]) if isinstance(n, ast.Name)} & set(consts):
            exec(compile(ast.Module([node], []), path, "exec"), globals())


take("shot_01_test.py", ("image_mat", "plane", "hold_keys"))
take("shot_02.py", ("smooth", "key_loc", "finish", "clip", "poser", "key_all", "fade_node"), ("LIMB",))
take("shot_05.py", ("spr", "lerp_keys"))
take("shot_07.py", ("hpose", "kpose", "lerp1", "sword", "flash"), ("FACE", "WIDE", "TIRED", "KNEEL", "KY"))
BLADE = 1.45
FACE |= {"eyes": ("head", "eyes"), "brows": ("head", "brows"), "mouth": ("head", "mouth")}  # noqa: F821
face = lambda f: [(*FACE[k], v) for k, v in f.items() if k in FACE]  # noqa: E731, F821
bpy.ops.wm.open_mainfile(filepath=str(HERE / SRC))  # noqa: F821
scene = bpy.context.scene  # noqa: F821
scene.name = NAME  # noqa: F821
OB = bpy.data.objects  # noqa: F821
scene.frame_set(AT)  # noqa: F821
cam = scene.camera
CAM0, ORTHO0 = cam.location.copy(), cam.data.ortho_scale
LAYERS = {n: OB[n].location.copy() for n in ("bg01.sky", "bg01.cliff", "bg01.front") if n in OB}
for ob in (cam, cam.data, *(OB[n] for n in LAYERS)):
    ob.animation_data_clear()
scene.frame_start, scene.frame_end = F0 + 1, F0 + END_T  # noqa: F821


def drop(*heads):
    gone = {c.name for o in OB if o.name.startswith(heads) for c in (o, *o.children_recursive)}
    for n in gone:
        OB.remove(OB[n], do_unlink=True)


def shoot(cam_at, hold=2):
    """cam_at(t) -> x, z, width."""
    for t in range(0, END_T + 1):  # noqa: F821
        x, z, o = cam_at(t)
        key_loc(cam, t, (x, -20, z))  # noqa: F821
        cam.data.ortho_scale = o
        cam.data.keyframe_insert("ortho_scale", frame=F0 + t)  # noqa: F821
        for n, at in LAYERS.items():
            key_loc(OB[n], t, (at.x + (x - CAM0.x) * OB[n]["follow"], at.y, at.z))  # noqa: F821
    for ob in (cam, cam.data, *(OB[n] for n in LAYERS)):
        finish(ob)  # noqa: F821


def puppet(char, name, scale, flip=False, acts=()):
    """A fresh side puppet."""
    with bpy.data.libraries.load(str(CUT / f"{char}-side/{char}-side-cutout.blend"), link=False) as (src, dst):  # noqa: F821
        dst.collections = [c for c in src.collections if c.endswith(("Side Rig", "Side Parts"))]
        dst.actions = [a for a in src.actions if a in acts]
    rg = None
    for c in dst.collections:
        scene.collection.children.link(c)
        for ob in c.all_objects:
            if ob.type == "ARMATURE":
                rg = ob
            if ob.name.split(".0")[0].endswith("-border"):
                ob.hide_render = ob.hide_viewport = True
    rg.name = name
    rg.show_in_front = False
    rg.animation_data_clear()
    rg.animation_data_create()
    rg.scale = (-scale if flip else scale, scale, scale)
    return rg, dst.actions


def actor(rg, char, name, **fixed):
    """p(t, near, far, legs, spine, head, **face / bones) and its done()."""
    k, done = poser(rg, char, name)  # noqa: F821

    def p(t, near, far_, legs=((16, -14, 0), (-16, -10, 10)), spine=0, head=0, ground=True, props=(), **f):
        bones = {b.replace("_R", ".R").replace("_L", ".L"): v for b, v in f.items() if b not in FACE}  # noqa: F821
        k(max(1, t), (*near, *legs[0]), (*far_, *legs[1]), ground=ground, spine=spine, head=head, props=[*face(f), *props], **{**fixed, **bones})
    return p, done


def layer(rg, char, name, keys, t0=1):
    """Only some bones, over what the puppet already does. keys: (t, {bone: degrees or None for what it is now}, {face...})."""
    ax = json.loads((CUT / f"{char}-side/pieces/axes.json").read_text())
    scene.frame_set(F0)  # noqa: F821
    now = {bn: rg.pose.bones[bn].rotation_euler[ax[bn][0]] for _, b, _ in keys for bn in b}
    ad = rg.animation_data
    old = ad.action
    act = bpy.data.actions.new(name)  # noqa: F821
    ad.action = act
    for t, b, f in keys:
        for bn, a in b.items():
            i_, sg = ax[bn]
            rg.pose.bones[bn].rotation_euler[i_] = now[bn] if a is None else math.radians(a) * sg
            rg.pose.bones[bn].keyframe_insert("rotation_euler", index=i_, frame=max(1, t))
        for bn, p, v in face(f):
            rg.pose.bones[bn][p] = v
            rg.pose.bones[bn].keyframe_insert(f'["{p}"]', frame=max(1, t))
    hold_keys(rg)  # noqa: F821
    ad.action = old
    clip(rg, act, 0, 1, END_T)  # noqa: F821


def place(ob, fn):
    """fn(t) -> x, y, z [, degrees]."""
    for t in range(0, END_T + 1):  # noqa: F821
        v = fn(t)
        key_loc(ob, t, v[:3])  # noqa: F821
        if len(v) > 3:
            ob.rotation_euler = (0, -math.radians(v[3]), 0)
            ob.keyframe_insert("rotation_euler", frame=F0 + t)  # noqa: F821
    finish(ob)  # noqa: F821


def bone_at(rg, bn, u=0.6):
    b = rg.pose.bones[bn]
    return (rg.matrix_world @ b.head).lerp(rg.matrix_world @ b.tail, u)


def track(rg, bn, u=0.6):
    out = {}
    for t in range(0, END_T + 1):  # noqa: F821
        scene.frame_set(F0 + t)  # noqa: F821
        out[t] = bone_at(rg, bn, u)
    return out


def anim(ob, fn):
    """fn(t) -> (x, y, z, degrees, scale or (sx, sz))."""
    for t in range(0, END_T + 1):  # noqa: F821
        x, y, z, d, s = fn(t)
        key_all(ob, t, (x, y, z), d, s)  # noqa: F821
    finish(ob)  # noqa: F821


def soft(name, img, w, px=0.5, pz=0.5):
    """A see-through sprite with an opacity: anim_soft(o, fn) with fn(t) -> (x, y, z, degrees, scale, opacity)."""
    ob = spr(name, img, w, px, pz, 0, None, "BLENDED")  # noqa: F821
    m, nt = fade_node(ob)  # noqa: F821
    return ob, m, nt


def anim_soft(o, fn):
    ob, m, nt = o
    for t in range(0, END_T + 1):  # noqa: F821
        x, y, z, d, s, al = fn(t)
        key_all(ob, t, (x, y, z), d, s if al > 0 else 0.001)  # noqa: F821
        m.inputs[1].default_value = max(min(al, 1), 0)
        m.inputs[1].keyframe_insert("default_value", frame=F0 + t)  # noqa: F821
    finish(ob)  # noqa: F821
    finish(nt)  # noqa: F821


def drops(prefix, img, n, seed, t0, dt, org, vx, vz, g=0.012, size=(0.08, 0.2), life=16, y=-0.9, spin=0):
    """A spray: N sprites leaving ORG (a point or fn(n, t0)) from T0 on, one batch every DT frames."""
    R = random.Random(seed)
    for n_ in range(n):
        im = img[n_ % len(img)] if isinstance(img, (list, tuple)) else img
        ob = spr(f"{prefix}{n_}", im, R.uniform(*size))  # noqa: F821
        a0 = t0 + int(n_ * dt)
        p = org(n_, a0) if callable(org) else org
        ux, uz = R.uniform(*vx), R.uniform(*vz)

        def fn(t, a0=a0, p=p, ux=ux, uz=uz, n_=n_):
            k = t - a0
            on = 0 <= k < life
            return (p.x + ux * k, y - 0.004 * n_, p.z + uz * k - g * k * k, spin * k, (1 - 0.4 * k / life) if on else 0)
        anim(ob, fn)


def save():
    bpy.context.preferences.filepaths.save_version = 0     # (no .blend1 backups: the disk is tight, and the script rebuilds it)
    scene.eevee.taa_render_samples = 48
    scene.frame_set(F0 + 1)  # noqa: F821
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE / f"{NAME.lower().replace(' ', '-')}.blend"), compress=True)  # noqa: F821
    print(f"{NAME}: frames {F0 + 1}-{F0 + END_T}")  # noqa: F821


# Kramus' arrow and cut ride on his torso, the tired glow on the tip of his spear (from shot 10 on)
def kramus_rides(kra):
    scene.frame_set(AT)  # noqa: F821
    bone = lambda n: kra.matrix_world @ kra.pose.bones[n].matrix  # noqa: E731
    ang = lambda n: math.degrees(math.atan2(*(lambda v: (v.z, v.x))(bone(n).to_3x3().col[1])))  # noqa: E731
    a0 = ang("spine")
    ride = {}
    for n, b in (("k.arrow", "spine"), ("k.cut", "spine"), ("k.glow", "spear"), ("k.rays", "spear")):
        o = OB[n]
        ride[n] = (b, bone(b).inverted() @ o.matrix_world.translation, o.location.y - kra.location.y, math.degrees(-o.rotation_euler.y), (o.scale.x, o.scale.z))

    def apply():
        for n in ride:
            OB[n].animation_data_clear()
        for t in range(0, END_T + 1):  # noqa: F821
            scene.frame_set(F0 + t)  # noqa: F821
            for n, (b, off, dy, deg, sc) in ride.items():
                p = bone(b) @ off
                key_all(OB[n], t, (p.x, kra.location.y + dy, p.z), deg + (ang(b) - a0 if b == "spine" else 0), sc)  # noqa: F821
        for n in ride:
            finish(OB[n])  # noqa: F821
    return apply


# Hilda's pan in her near fist
def hold_pan(hil, deg):
    pan = OB["pan"]
    pan.animation_data_clear()
    mesh = OB["hilda_side.hand.R.fist"]
    for t in range(0, END_T + 1):  # noqa: F821
        scene.frame_set(F0 + t)  # noqa: F821
        p = bone_at(hil, "hand.R")
        key_all(pan, t, (p.x, mesh.matrix_world.translation.y + 0.003, p.z), deg(t), 1)  # noqa: F821
    finish(pan)  # noqa: F821


def reach(rg, char, name, want, side="L", lo=(-60, 0), hi=(170, 150), bn="hand", u=0.75):
    """Over its pose, the arm goes to a point: want = [(t, point or None (let go))]. Says how far off it stays."""
    ax = json.loads((CUT / f"{char}-side/pieces/axes.json").read_text())
    ua, fa = f"upper_arm.{side}", f"forearm.{side}"
    keys = []
    ad = rg.animation_data
    for t, p in want:
        scene.frame_set(F0 + t)  # noqa: F821
        base = {b: rg.pose.bones[b].rotation_euler.copy() for b in (ua, fa)}
        if p is None:
            keys.append((t, None))
            continue
        old, act = ad.action, bpy.data.actions.new("tmp")
        for tr in ad.nla_tracks:
            tr.mute = True
        best = None
        rng = [(a, f) for a in range(lo[0], hi[0], 10) for f in range(lo[1], hi[1], 10)]
        for step in (10, 3, 1):
            for a, f in rng:
                for b, d in ((ua, a), (fa, f)):
                    i_, sg = ax[b]
                    rg.pose.bones[b].rotation_euler[i_] = math.radians(d) * sg
                bpy.context.view_layer.update()
                h = bone_at(rg, f"{bn}.{side}", u)
                e = math.hypot(h.x - p.x, h.z - p.z)
                if best is None or e < best[0]:
                    best = (e, a, f)
            n = max(1, step // 3)
            rng = [(best[1] + i * n, best[2] + j * n) for i in range(-4, 5) for j in range(-4, 5)]
        for tr in ad.nla_tracks:
            tr.mute = False
        bpy.data.actions.remove(act)
        for b in base:
            rg.pose.bones[b].rotation_euler = base[b]
        keys.append((t, best))
        print("REACH", name, t, best)
    old = ad.action
    act = bpy.data.actions.new(name)
    ad.action = act
    for t, k in keys:
        if k:
            for b, d in ((ua, k[1]), (fa, k[2])):
                i_, sg = ax[b]
                rg.pose.bones[b].rotation_euler[i_] = math.radians(d) * sg
                rg.pose.bones[b].keyframe_insert("rotation_euler", index=i_, frame=t)
    hold_keys(rg)  # noqa: F821
    ad.action = old
    t0, t1 = keys[0][0], keys[-1][0]
    st = clip(rg, act, t0, t0, t1)  # noqa: F821
    st.extrapolation = "NOTHING"


def mesh_at(name):
    ob = OB[name] if name in OB else next(o for o in OB if o.name.startswith(name))
    b = ob.evaluated_get(bpy.context.evaluated_depsgraph_get())
    vs = [b.matrix_world @ v.co for v in b.data.vertices]
    return sum(vs, Vector()) / len(vs)


# W5 and W1, the goblins who run for the boat (shots 11, 13, 15, 19): goblin side puppets on their run loop
RUNNERS = {"W5": (2, 2, 0), "W1": (3, 0, 0)}          # weapon, hat, shield


def runner(name, fn, scale=None, flip=True, frames=9, t0=0):
    """fn(t) -> x, y, z: the puppet runs on the spot, fn slides it."""
    rg, acts = puppet("goblin", name, scale or cast.scale("goblin"), flip, acts=("goblin_side_run",))
    w, h, s = RUNNERS[name]
    pb = rg.pose.bones
    pb["hand.R"]["weapon"], pb["head"]["hat"], pb["hand.L"]["shield"] = w, h, s
    st = clip(rg, acts[0], t0, 1, 13, frames, (END_T - t0) / frames + 1)  # noqa: F821
    st.extrapolation = "HOLD"
    place(rg, fn)
    return rg


# Hilda's wound (from shot 14b): a red stain on her side, riding her spine; drops now and then
def hilda_wound(hil, t_on=0, drip=True, size=lambda t: 1):
    torso = next(o for o in hil.children_recursive if o.type == "MESH" and ".torso" in o.name)
    y = torso.matrix_world.translation.y - 0.006
    st = spr("h.wound", "blood-puddle1", 0.42 * abs(hil.scale.z) / 1.12)  # noqa: F821
    for t in range(0, END_T + 1):  # noqa: F821
        scene.frame_set(F0 + t)  # noqa: F821
        p = bone_at(hil, "spine", 0.45)
        key_all(st, t, (p.x + 0.05 * (1 if hil.scale.x > 0 else -1), y, p.z), 70, max(size(t), 0.001) if t >= t_on else 0)  # noqa: F821
    finish(st)  # noqa: F821
    if drip:
        SP = track(hil, "spine", 0.3)
        for n, t0 in enumerate(range(t_on + 6, END_T, 22)):  # noqa: F821
            d = spr(f"h.drip{n}", "blood-drop1", 0.07)  # noqa: F821
            anim(d, lambda t, t0=t0: (SP[min(t, END_T)].x + 0.04, y - 0.01, SP[min(t, END_T)].z - 0.028 * max(t - t0, 0) ** 1.6, 0, 1 if 0 <= t - t0 < 10 else 0))  # noqa: F821
    return st


def stuck_arrow(name, rg, bn, u, off, deg, y, t_on=0, t_off=None, ground_z=0.0, length=1.5):
    """An arrow in RG's bone BN (at U along it, + OFF in x, z when first seen), feathers out to the right, head inside him; it rides the
    bone from T_ON; from T_OFF it drops out and falls."""
    ob = spr(name, "zug-arrow", length, 0.84, 0.5)  # noqa: F821
    for lp, uv in zip(ob.data.loops, ob.data.uv_layers[0].data):     # no head: it is in him
        if ob.data.vertices[lp.vertex_index].co.x > 0:
            uv.uv.x = 0.84
    for v in ob.data.vertices:
        v.co.x = min(v.co.x, 0)
    scene.frame_set(F0 + max(t_on, 0))  # noqa: F821
    M = lambda: rg.matrix_world @ rg.pose.bones[bn].matrix  # noqa: E731
    ang = lambda: math.degrees(math.atan2(*(lambda v: (v.z, v.x))(M().to_3x3().col[1])))  # noqa: E731
    p0 = bone_at(rg, bn, u) + Vector((off[0], 0, off[1]))
    loc, a0 = M().inverted() @ p0, ang()
    fall = None
    for t in range(0, END_T + 1):  # noqa: F821
        scene.frame_set(F0 + t)  # noqa: F821
        p, d = M() @ loc, deg + ang() - a0
        if t_off is not None and t >= t_off:
            if fall is None:
                fall = (p.copy(), d)
            k = t - t_off
            p = Vector((fall[0].x + 0.03 * k, 0, max(fall[0].z + 0.05 * k - 0.016 * k * k, ground_z)))
            d = fall[1] + min(9 * k, 70)
        key_all(ob, t, (p.x, y, p.z), d, (1, -1) if t >= t_on else 0)  # noqa: F821
    finish(ob)  # noqa: F821
    return ob


def held(name, img, w, rg, degs, bn="hand.R", u=0.6, px=0.12, dy=-0.01, on=lambda t: True):
    """A sprite held in RG's fist (pivot PX along it), its angle degs(t); in front of the fist's mesh by DY."""
    ob = spr(name, img, w, px, 0.5)  # noqa: F821
    side = bn.split(".")[-1]
    fist = [o for o in rg.children_recursive if o.type == "MESH" and f".hand.{side}" in o.name]
    y = (fist[0].matrix_world.translation.y if fist else rg.location.y) + dy
    for t in range(0, END_T + 1):  # noqa: F821
        scene.frame_set(F0 + t)  # noqa: F821
        p = bone_at(rg, bn, u)
        key_all(ob, t, (p.x, y, p.z), degs(t), 1 if on(t) else 0)  # noqa: F821
    finish(ob)  # noqa: F821
    return ob


def fall_dead(rg, t0, back=0.5, dz=0.34, deg=-78, dur=8):
    """RG keeps its place until T0, then goes over backwards (away from where it faces) and lies there."""
    scene.frame_set(F0)  # noqa: F821
    L0, R0 = rg.location.copy(), -math.degrees(rg.rotation_euler.y)
    s = 1 if rg.scale.x > 0 else -1

    def fn(t):
        u = min(max((t - t0) / dur, 0), 1)
        return (L0.x - s * back * u, L0.y, L0.z + 0.35 * math.sin(u * math.pi) * (1 - u) + 0.10 * u, R0 + (deg * -s - R0) * u * u)
    place(rg, fn)


def tint(rg, rgb, keys):
    """Recolour RG's whole drawing toward RGB (hue and saturation, keeping its lights and darks), by factor keys [(t, 0..1)]."""
    for o in rg.children_recursive:
        if o.type != "MESH":
            continue
        for sl in o.material_slots:
            m = sl.material
            nt = m.node_tree
            tex = next((n for n in nt.nodes if n.type == "TEX_IMAGE"), None)
            if not tex or any(n.name == "tint" for n in nt.nodes):
                continue
            mix = nt.nodes.new("ShaderNodeMix")
            mix.name, mix.data_type, mix.blend_type = "tint", "RGBA", "COLOR"
            mix.inputs[7].default_value = (*rgb, 1)
            for ln in list(tex.outputs["Color"].links):
                to = ln.to_socket
                nt.links.remove(ln)
                nt.links.new(mix.outputs[2], to)
            nt.links.new(tex.outputs["Color"], mix.inputs[6])
            for t, f in keys:
                mix.inputs[0].default_value = f
                mix.inputs[0].keyframe_insert("default_value", frame=F0 + t)  # noqa: F821
            finish(nt)  # noqa: F821


def zombie_eyes(w2, alpha=lambda t: 1):
    """The raised W2's violet eyes (from shot 21 on)."""
    WH = track(w2, "head", 0.55)
    s = 1 if w2.scale.x > 0 else -1
    for n in range(2):
        e = soft(f"fx.zeye{n}", "glow-smooth-violet", 0.32)
        anim_soft(e, lambda t, n=n: (WH[t].x + s * (0.20 + 0.10 * n), w2.location.y - 0.4, WH[t].z + 0.02, 0, 1, alpha(t)))
        sp = spr(f"fx.zeyes{n}", "spark-violet", 0.16)  # noqa: F821
        anim(sp, lambda t, n=n: (WH[t].x + s * (0.20 + 0.10 * n), w2.location.y - 0.42, WH[t].z + 0.02, 15 * t, 1 if alpha(t) > 0.3 else 0))


def flying(name, t0, hit, deg, y, fly=8, after="gone", speed=1.3):
    """An arrow from off to the right (deg ~200: flying left and down) reaching HIT at T0. after: "gone" (it went in), "stuck" (in the
    ground), "bounce" (glances off, spinning away up and back)."""
    ob = spr(name, "zug-arrow", 1.5, 1.0, 0.5)  # noqa: F821
    d = Vector((math.cos(math.radians(deg)), 0, math.sin(math.radians(deg))))

    def fn(t):
        k = t - t0
        if -fly <= k < 0:
            p = hit - d * (speed * -k)
            return (p.x, y, p.z, deg, (1, -1))
        if k >= 0 and after == "stuck":
            return (hit.x, y + 0.6, hit.z, deg + 6 * math.exp(-k / 4) * (-1) ** k, (1, -1))
        if 0 <= k < 22 and after == "bounce":
            return (hit.x + 0.09 * k, y, hit.z + 0.16 * k - 0.016 * k * k, deg + 40 * k, (1, -1))
        return (0, 0, -90, 0, 0)
    anim(ob, fn)
    return ob
