"""Chadbjorn on an MPFB body: clothes, bowl cut, jumping jacks, orbit camera.

flatpak run org.blender.Blender -b --gpu-backend opengl --python chad_scene.py -- BASE.blend OUT_DIR [frames]
"""
import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Quaternion, Vector

V = Vector
args = sys.argv[sys.argv.index("--") + 1:]
BASE, OUT = args[0], Path(args[1])
FRAMES = args[2] if len(args) > 2 else "all"
OUT.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.open_mainfile(filepath=BASE)
scene = bpy.context.scene
body = bpy.data.objects["Chadbjorn"]
rig = bpy.data.objects["Chadbjorn.rig"]
BONE = {b.name: (rig.matrix_world @ b.head_local, rig.matrix_world @ b.tail_local) for b in rig.data.bones}

# ---------------------------------------------------------------- materials
def srgb(h):
    def c(x):
        x /= 255
        return x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4
    return (c(int(h[1:3], 16)), c(int(h[3:5], 16)), c(int(h[5:7], 16)), 1)


def cloth(name, hexcol, rough=0.85, sheen=0.4, bump_scale=420.0, bump=0.25, kind="noise", vary=0.12):
    m = bpy.data.materials.new(name)
    nt = m.node_tree if m.node_tree else None
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    p = nt.nodes.new("ShaderNodeBsdfPrincipled")
    p.inputs["Roughness"].default_value = rough
    if "Sheen Weight" in p.inputs:
        p.inputs["Sheen Weight"].default_value = sheen
    coord = nt.nodes.new("ShaderNodeTexCoord")
    tex = nt.nodes.new("ShaderNodeTexWave" if kind == "wave" else "ShaderNodeTexNoise")
    tex.inputs["Scale"].default_value = bump_scale
    if kind == "wave":
        tex.wave_type = "BANDS"
        tex.bands_direction = "DIAGONAL"
        tex.inputs["Distortion"].default_value = 2.0
    nt.links.new(coord.outputs["Object"], tex.inputs["Vector"])
    # colour variation (large noise) so flat cloth doesn't look plastic
    big = nt.nodes.new("ShaderNodeTexNoise")
    big.inputs["Scale"].default_value = 18.0
    nt.links.new(coord.outputs["Object"], big.inputs["Vector"])
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    base = srgb(hexcol)
    mix.inputs[6].default_value = tuple(c * (1 - vary) for c in base[:3]) + (1,)
    mix.inputs[7].default_value = base
    nt.links.new(big.outputs["Fac"], mix.inputs[0])
    nt.links.new(mix.outputs[2], p.inputs["Base Color"])
    b = nt.nodes.new("ShaderNodeBump")
    b.inputs["Strength"].default_value = bump
    nt.links.new(tex.outputs["Fac"], b.inputs["Height"])
    nt.links.new(b.outputs["Normal"], p.inputs["Normal"])
    nt.links.new(p.outputs[0], out.inputs[0])
    return m


M_TUNIC = cloth("linen", "#E9E1CF", bump_scale=650, bump=0.18)
M_TRIM = cloth("trim", "#9C7448", bump_scale=300, bump=0.4, kind="wave")
M_WOOL = cloth("wool", "#7D7765", bump_scale=500, bump=0.35, vary=0.18)
M_WRAPS = cloth("wraps", "#D8CCB3", bump_scale=40, bump=0.6, kind="wave", vary=0.08)
M_LEATHER = cloth("leather", "#6A4026", rough=0.55, sheen=0.0, bump_scale=200, bump=0.15, vary=0.2)
M_BELT = cloth("belt", "#5C3420", rough=0.5, sheen=0.0, bump_scale=200, bump=0.1)
M_BRONZE = cloth("bronze", "#B0823A", rough=0.3, sheen=0.0, bump_scale=100, bump=0.02, vary=0.05)
M_BRONZE.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = 1.0
M_HAIR = cloth("hair", "#D7AE55", rough=0.45, sheen=0.0, bump_scale=60, bump=0.5, kind="wave", vary=0.25)
hn = M_HAIR.node_tree
wv = hn.nodes["Wave Texture"]
mp = hn.nodes.new("ShaderNodeMapping")
mp.inputs["Scale"].default_value = (1.0, 1.0, 0.04)
hn.links.new(hn.nodes["Texture Coordinate"].outputs["Object"], mp.inputs["Vector"])
st = hn.nodes.new("ShaderNodeTexNoise")
st.inputs["Scale"].default_value = 260
st.inputs["Detail"].default_value = 6
hn.links.new(mp.outputs[0], st.inputs["Vector"])
hn.links.new(st.outputs["Fac"], hn.nodes["Bump"].inputs["Height"])
hn.links.new(st.outputs["Fac"], hn.nodes["Mix"].inputs[0])
hn.nodes["Bump"].inputs["Strength"].default_value = 0.6
hn.nodes["Mix"].inputs[6].default_value = srgb("#8E6A2A")
hn.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.38

# ---------------------------------------------------------------- vertex data from the body
me = body.data
gname = {g.index: g.name for g in body.vertex_groups}
BONES = set(BONE)
NV = len(me.vertices)
dom, isbody, groups = [None] * NV, [False] * NV, [None] * NV
for v in me.vertices:
    gs = {gname[g.group]: g.weight for g in v.groups}
    groups[v.index] = gs
    isbody[v.index] = gs.get("body", 0) > 0.5
    bw = [(w_, n) for n, w_ in gs.items() if n in BONES]
    dom[v.index] = max(bw)[1] if bw else None
CO = [v.co.copy() for v in me.vertices]
NO = [v.normal.copy() for v in me.vertices]


def side_of(n):
    return n.endswith("_l"), n.endswith("_r")


def extract(name, keep, offset, mat, trim=None, solid=0.0):
    """Copy body faces whose verts all pass keep(i); push them out along the normal by offset(i)."""
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    vmap = {}
    for p in me.polygons:
        if all(keep(i) for i in p.vertices):
            vs = []
            for i in p.vertices:
                if i not in vmap:
                    vmap[i] = bm.verts.new(CO[i] + NO[i] * offset(i))
                vs.append(vmap[i])
            f = bm.faces.new(vs)
            f.smooth = True
            if trim and trim(p.vertices):
                f.material_index = 1
    bm.to_mesh(mesh)
    bm.free()
    ob = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(ob)
    mesh.materials.append(mat)
    mesh.materials.append(M_TRIM)
    # weights: copy straight from the body (same vertices)
    inv = {nv.index: i for i, nv in zip(vmap.keys(), mesh.vertices)} if False else None
    order = list(vmap.keys())
    for bn in BONES:
        ob.vertex_groups.new(name=bn)
    for k, i in enumerate(order):
        for n, w_ in groups[i].items():
            if n in BONES and w_ > 0.001:
                ob.vertex_groups[n].add([k], w_, "REPLACE")
    finish(ob, solid)
    return ob


def finish(ob, solid=0.0):
    ob.parent = rig
    m = ob.modifiers.new("Armature", "ARMATURE")
    m.object = rig
    if solid:
        s = ob.modifiers.new("Thickness", "SOLIDIFY")
        s.thickness = solid
        s.offset = 1
        s.use_even_offset = True
    sub = ob.modifiers.new("Subsurf", "SUBSURF")
    sub.levels, sub.render_levels = 1, 1


# landmarks
WAIST = 1.05
HEM = 0.74
NECK = BONE["neck_01"][0].z
ELBOW = {s: BONE[f"lowerarm_{s}"][0] for s in "lr"}
SHOULDER = {s: BONE[f"upperarm_{s}"][0] for s in "lr"}
KNEE_Z = BONE["calf_l"][0].z
ANKLE_Z = BONE["foot_l"][0].z
WRAP_TOP = KNEE_Z - 0.20
V_BOTTOM = 1.17


def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def v_open(i):
    c = CO[i]
    if c.y > 0 or c.z < V_BOTTOM:
        return False
    half = 0.012 + 0.058 * (c.z - V_BOTTOM) / (NECK - V_BOTTOM)
    return abs(c.x) < half


def v_edge(idx):
    for i in idx:
        c = CO[i]
        if c.y < 0 and V_BOTTOM - 0.02 < c.z:
            half = 0.012 + 0.058 * (c.z - V_BOTTOM) / (NECK - V_BOTTOM)
            if abs(c.x) < half + 0.022:
                return True
        if c.z > NECK - 0.03:
            return True
    return False


def along_arm(i, s):
    sh, el = SHOULDER[s], ELBOW[s]
    d = (el - sh).normalized()
    return (CO[i] - el).dot(d)


# ---- tunic (upper): torso + sleeves pushed up to just below the elbow
def tunic_keep(i):
    if not isbody[i]:
        return False
    n, c = dom[i], CO[i]
    if n is None or c.z < WAIST - 0.008 or v_open(i):
        return False
    if n in ("spine_01", "spine_02", "spine_03", "clavicle_l", "clavicle_r", "upperarm_l", "upperarm_r"):
        return True
    if n == "pelvis":
        return True
    if n == "neck_01":
        return c.z < NECK + 0.005
    if n in ("lowerarm_l", "lowerarm_r"):
        return along_arm(i, n[-1]) < 0.07
    return False


def tunic_off(i):
    n = dom[i] or ""
    if n.startswith(("upperarm", "lowerarm")):
        a = along_arm(i, n[-1])
        return 0.020 + 0.012 * math.exp(-((a - 0.05) / 0.025) ** 2)  # loose sleeve, rolled cuff
    return 0.013 + 0.010 * smooth(1.30, 1.10, CO[i].z)


tunic = extract("Tunic", tunic_keep, tunic_off, M_TUNIC, solid=0.003)

from mathutils.kdtree import KDTree
KD = KDTree(NV)
for i in range(NV):
    if isbody[i]:
        KD.insert(CO[i], i)
KD.balance()


def weights_from_body(ob):
    for bn in BONES:
        if bn not in ob.vertex_groups:
            ob.vertex_groups.new(name=bn)
    for v in ob.data.vertices:
        acc = {}
        near = KD.find_n(v.co, 4)
        tot = 0
        for co, i, dist in near:
            wgt = 1 / (dist + 0.005)
            tot += wgt
            for n, w_ in groups[i].items():
                if n in BONES:
                    acc[n] = acc.get(n, 0) + w_ * wgt
        for n, w_ in acc.items():
            if w_ / tot > 0.002:
                ob.vertex_groups[n].add([v.index], w_ / tot, "REPLACE")


def mesh_tube(name, pts, radius, mat, seg=10):
    bm = bmesh.new()
    rings = []
    for k, p in enumerate(pts):
        t = (pts[min(k + 1, len(pts) - 1)] - pts[max(k - 1, 0)]).normalized()
        a = t.cross(V((0, 1, 0)))
        if a.length < 1e-3:
            a = t.cross(V((1, 0, 0)))
        a.normalize()
        b = t.cross(a)
        rings.append([bm.verts.new(p + (a * math.cos(2 * math.pi * j / seg) + b * math.sin(2 * math.pi * j / seg)) * radius)
                      for j in range(seg)])
    for r0, r1 in zip(rings, rings[1:]):
        for j in range(seg):
            bm.faces.new((r0[j], r0[(j + 1) % seg], r1[(j + 1) % seg], r1[j])).smooth = True
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    ob = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(ob)
    mesh.materials.append(mat)
    weights_from_body(ob)
    finish(ob)
    return ob


# embroidered band along the open V and round the neck, laid on the tunic surface
TV = [v.co.copy() for v in tunic.data.vertices]
TKD = KDTree(len(TV))
for k, c in enumerate(TV):
    TKD.insert(c, k)
TKD.balance()


def on_tunic(x, z, front=True, pad=0.004):
    best = None
    for c in TV:
        if abs(c.x - x) < 0.012 and abs(c.z - z) < 0.012 and ((c.y < 0) == front):
            if best is None or (c.y < best if front else c.y > best):
                best = c.y
    return best


band = []
for k in range(25):  # left edge up, round the back of the neck, right edge down
    z = V_BOTTOM + (NECK - 0.012 - V_BOTTOM) * k / 24
    half = 0.012 + 0.058 * (z - V_BOTTOM) / (NECK - V_BOTTOM) + 0.006
    y = on_tunic(half, z)
    if y is not None:
        band.append(V((half, y - 0.004, z)))
neck_pts = []
for k in range(1, 18):
    a = math.pi * k / 18
    x = math.cos(a) * (band[-1].x if band else 0.07)
    neck_pts.append(V((x, 0, NECK - 0.012)))
for q in neck_pts:
    _, idx, _ = TKD.find(q + V((0, 0.08, 0)))
    best = max((c for c in TV if abs(c.x - q.x) < 0.012 and abs(c.z - q.z) < 0.015), key=lambda c: c.y, default=None)
    if best is not None:
        band.append(V((q.x, best.y + 0.004, q.z)))
band += [V((-p.x, p.y, p.z)) for p in reversed(band[:25])]
mesh_tube("CollarBand", band, 0.007, M_TRIM)

# ---- trousers: baggy wool, bloused above the leg wraps
def trousers_keep(i):
    n, c = dom[i], CO[i]
    return isbody[i] and n in ("pelvis", "thigh_l", "thigh_r", "calf_l", "calf_r") and WRAP_TOP - 0.03 < c.z < WAIST


def trousers_off(i):
    c, n = CO[i], NO[i]
    inner = 0.55 if (c.x * n.x < 0 and abs(c.x) > 0.02 and c.z < 0.95) else 1.0
    balloon = math.exp(-((c.z - (KNEE_Z - 0.10)) / 0.12) ** 2)
    gather = smooth(WRAP_TOP + 0.06, WRAP_TOP - 0.01, c.z)
    return (0.016 + 0.030 * balloon + 0.006 * smooth(0.95, 0.75, c.z)) * inner * (1 - 0.6 * gather)


trousers = extract("Trousers", trousers_keep, trousers_off, M_WOOL, solid=0.003)

# ---- tunic skirt: a loft around pelvis + thighs, from the belt to mid-thigh
SEG, ROWS = 56, 16
pts = [(CO[i], dom[i]) for i in range(NV) if isbody[i] and dom[i] in ("pelvis", "spine_01")
       and HEM - 0.05 < CO[i].z < WAIST + 0.06] + [(v.co.copy(), None) for v in trousers.data.vertices
       if HEM - 0.05 < v.co.z < WAIST + 0.06]
yc = sum(p.y for p, _ in pts) / len(pts)
bm = bmesh.new()
rings = []
for r in range(ROWS):
    z = HEM + (WAIST + 0.03 - HEM) * r / (ROWS - 1)
    sl = [p for p, _ in pts if abs(p.z - z) < 0.03]
    P = sorted({(round(p.x, 4), round(p.y - yc, 4)) for p in sl})

    def cross(o, a_, b_):
        return (a_[0] - o[0]) * (b_[1] - o[1]) - (a_[1] - o[1]) * (b_[0] - o[0])
    lo, hi = [], []
    for q in P:
        while len(lo) >= 2 and cross(lo[-2], lo[-1], q) <= 0:
            lo.pop()
        lo.append(q)
    for q in reversed(P):
        while len(hi) >= 2 and cross(hi[-2], hi[-1], q) <= 0:
            hi.pop()
        hi.append(q)
    hull = lo[:-1] + hi[:-1]
    rad = []
    for k in range(SEG):
        a = 2 * math.pi * (k + 0.5) / SEG
        dx, dy = math.cos(a), math.sin(a)
        best = 0.0
        for j in range(len(hull)):
            (x1, y1), (x2, y2) = hull[j], hull[(j + 1) % len(hull)]
            ex, ey = x2 - x1, y2 - y1
            den = dx * ey - dy * ex
            if abs(den) < 1e-9:
                continue
            t = (x1 * ey - y1 * ex) / den
            u = (x1 * dy - y1 * dx) / den
            if t > 0 and -1e-6 <= u <= 1 + 1e-6:
                best = max(best, t)
        rad.append(best)
    flare = 0.010 + 0.03 * smooth(WAIST, HEM, z)
    ring = []
    for k in range(SEG):
        a = 2 * math.pi * (k + 0.5) / SEG
        ring.append(bm.verts.new((math.cos(a) * (rad[k] + flare), yc + math.sin(a) * (rad[k] + flare), z)))
    rings.append(ring)
for r0, r1 in zip(rings, rings[1:]):
    for k in range(SEG):
        f = bm.faces.new((r0[k], r0[(k + 1) % SEG], r1[(k + 1) % SEG], r1[k]))
        f.smooth = True
sk_mesh = bpy.data.meshes.new("TunicSkirt")
bm.to_mesh(sk_mesh)
bm.free()
skirt = bpy.data.objects.new("TunicSkirt", sk_mesh)
scene.collection.objects.link(skirt)
sk_mesh.materials.append(M_TUNIC)
for bn in ("pelvis", "thigh_l", "thigh_r"):
    skirt.vertex_groups.new(name=bn)
for v in sk_mesh.vertices:
    low = smooth(WAIST - 0.06, HEM, v.co.z)
    sx = smooth(-0.05, 0.05, v.co.x)  # 0 right .. 1 left
    leg = 0.75 * low * min(1.0, abs(v.co.x) / 0.06)
    skirt.vertex_groups["pelvis"].add([v.index], 1 - leg, "REPLACE")
    skirt.vertex_groups["thigh_l"].add([v.index], leg * sx, "REPLACE")
    skirt.vertex_groups["thigh_r"].add([v.index], leg * (1 - sx), "REPLACE")
skirt.shape_key_add(name="Basis")
SK_FLARE = skirt.shape_key_add(name="spread", from_mix=False)
for v in sk_mesh.vertices:
    t = smooth(WAIST - 0.05, HEM, v.co.z)
    SK_FLARE.data[v.index].co = V((v.co.x * (1 + 0.45 * t), v.co.y * (1 + 0.06 * t), v.co.z + 0.03 * t))
finish(skirt, 0.003)


# ---- leg wraps and turnshoes
wraps = extract("LegWraps", lambda i: isbody[i] and dom[i] in ("calf_l", "calf_r", "foot_l", "foot_r")
                and ANKLE_Z + 0.005 < CO[i].z < WRAP_TOP + 0.02, lambda i: 0.007, M_WRAPS)
for sd in "lr":
    fv = [CO[i] for i in range(NV) if isbody[i] and dom[i] in (f"foot_{sd}", f"ball_{sd}") or
          (isbody[i] and dom[i] == f"calf_{sd}" and CO[i].z < ANKLE_Z + 0.02)]
    y0, y1 = max(c.y for c in fv), min(c.y for c in fv)
    bm = bmesh.new()
    rings, SS = [], 24
    NS = 14
    for k in range(NS):
        y = y0 + (y1 - y0) * (0.02 + 0.96 * k / (NS - 1))
        sl = [c for c in fv if abs(c.y - y) < (y0 - y1) / NS]
        xm = sum(c.x for c in sl) / len(sl)
        hw = max(abs(c.x - xm) for c in sl) + 0.007
        top = min(max(c.z for c in sl), ANKLE_Z + 0.02) + 0.006
        if k == 0 or k == NS - 1:
            hw *= 0.6
        zc = top / 2
        rings.append([bm.verts.new((xm + math.cos(2 * math.pi * j / SS) * hw,
                                    y, max(0.0, zc + math.sin(2 * math.pi * j / SS) * top / 2 * 1.05)))
                      for j in range(SS)])
    for r0, r1 in zip(rings, rings[1:]):
        for j in range(SS):
            bm.faces.new((r0[j], r0[(j + 1) % SS], r1[(j + 1) % SS], r1[j])).smooth = True
    for r in (rings[0], rings[-1]):
        bm.faces.new(r)
    mesh = bpy.data.meshes.new(f"Shoe_{sd}")
    bm.to_mesh(mesh)
    bm.free()
    sh = bpy.data.objects.new(f"Shoe_{sd}", mesh)
    scene.collection.objects.link(sh)
    mesh.materials.append(M_LEATHER)
    sh.vertex_groups.new(name=f"foot_{sd}")
    sh.vertex_groups.new(name=f"ball_{sd}")
    by = BONE[f"ball_{sd}"][0].y
    for v in mesh.vertices:
        t = smooth(by + 0.03, by - 0.03, v.co.y)
        sh.vertex_groups[f"foot_{sd}"].add([v.index], 1 - t, "REPLACE")
        sh.vertex_groups[f"ball_{sd}"].add([v.index], t, "REPLACE")
    finish(sh, 0.0)

# ---- bowl cut: the scalp pushed out, cut flat just above the brows
brow = bpy.data.objects["Chadbjorn.eyebrow001"]
BROW_Z = max((brow.matrix_world @ v.co).z for v in brow.data.vertices)
CUT = BROW_Z + 0.008
TOP = max(c.z for c in CO)


def hair_keep(i):
    return isbody[i] and dom[i] in ("head", "neck_01") and CO[i].z > CUT - 0.012 and "ears" not in groups[i]


def hair_off(i):
    t = (CO[i].z - CUT) / (TOP - CUT)
    return 0.009 + 0.008 * math.sin(math.pi * min(1, max(0, t)) * 0.6)


hair = extract("BowlCut", hair_keep, hair_off, M_HAIR, solid=0.007)
for v in hair.data.vertices:  # flat straight cut
    if v.co.z < CUT:
        v.co.z = CUT

# ---- belt, buckle, hanging end
tv = [(tunic.matrix_world @ v.co) for v in tunic.data.vertices]
sl = [p for p in tv if abs(p.z - WAIST) < 0.03] + [v.co.copy() for v in sk_mesh.vertices if abs(v.co.z - WAIST) < 0.03]
yb = sum(p.y for p in sl) / len(sl)
bm = bmesh.new()
rings = []
for zz in (WAIST - 0.022, WAIST - 0.016, WAIST + 0.016, WAIST + 0.022):
    rad = [0.0] * SEG
    for p in sl:
        k = int((math.atan2(p.y - yb, p.x) % (2 * math.pi)) / (2 * math.pi) * SEG) % SEG
        rad[k] = max(rad[k], math.hypot(p.x, p.y - yb))
    for _ in range(3):
        rad = [max(rad[k], 0.5 * (rad[k - 1] + rad[(k + 1) % SEG])) for k in range(SEG)]
    rings.append([bm.verts.new((math.cos(2 * math.pi * (k + .5) / SEG) * (rad[k] + 0.010),
                                yb + math.sin(2 * math.pi * (k + .5) / SEG) * (rad[k] + 0.010), zz)) for k in range(SEG)])
for r0, r1 in zip(rings, rings[1:]):
    for k in range(SEG):
        bm.faces.new((r0[k], r0[(k + 1) % SEG], r1[(k + 1) % SEG], r1[k])).smooth = True
front_y = min(p.y for p in sl) - 0.008
bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Translation((0, front_y - 0.004, WAIST)) @ Matrix.Diagonal((0.05, 0.008, 0.04, 1)))
nb = len(bm.faces)
bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Translation((0.04, front_y + 0.002, WAIST - 0.12)) @ Matrix.Diagonal((0.026, 0.006, 0.22, 1)))
bl_mesh = bpy.data.meshes.new("Belt")
bm.to_mesh(bl_mesh)
bm.free()
belt = bpy.data.objects.new("Belt", bl_mesh)
scene.collection.objects.link(belt)
bl_mesh.materials.append(M_BELT)
bl_mesh.materials.append(M_BRONZE)
for p in bl_mesh.polygons:
    if SEG * 3 <= p.index < SEG * 3 + 6:
        p.material_index = 1
belt.vertex_groups.new(name="pelvis").add(list(range(len(bl_mesh.vertices))), 1.0, "REPLACE")
finish(belt)
belt.modifiers["Subsurf"].show_render = belt.modifiers["Subsurf"].show_viewport = False

# hide body skin that is always covered (prevents poke-through)
covered = body.vertex_groups.new(name="covered")
for i in range(NV):
    n, c = dom[i], CO[i]
    if isbody[i] and n in ("pelvis", "thigh_l", "thigh_r") and c.z < WAIST - 0.02:
        covered.add([i], 1.0, "REPLACE")
    elif isbody[i] and (n in ("calf_l", "calf_r", "foot_l", "foot_r", "ball_l", "ball_r") and c.z < WRAP_TOP or "toenails" in groups[i]):
        covered.add([i], 1.0, "REPLACE")
    elif isbody[i] and n in ("spine_01", "spine_02") and not v_open(i) and c.z < 1.25:
        covered.add([i], 1.0, "REPLACE")
    elif isbody[i] and dom[i] == "head" and c.z > CUT + 0.01 and "ears" not in groups[i]:
        covered.add([i], 1.0, "REPLACE")
mk = body.modifiers.new("Hide covered", "MASK")
mk.vertex_group = "covered"
mk.invert_vertex_group = True

# ---------------------------------------------------------------- ground, light, world, camera
bm = bmesh.new()
bmesh.ops.create_circle(bm, cap_ends=True, segments=96, radius=1.6)
gm = bpy.data.meshes.new("Ground")
bm.to_mesh(gm)
ground = bpy.data.objects.new("Ground", gm)
scene.collection.objects.link(ground)
gm.materials.append(cloth("stone", "#8E8A80", rough=0.9, sheen=0, bump_scale=30, bump=0.3, vary=0.25))

world = bpy.data.worlds.new("World")
scene.world = world
world.use_nodes = True
wn = world.node_tree
wn.nodes.clear()
env = wn.nodes.new("ShaderNodeTexEnvironment")
env.image = bpy.data.images.load("/app/blender/5.3/datafiles/studiolights/world/courtyard.exr")
bg = wn.nodes.new("ShaderNodeBackground")
bg.inputs[1].default_value = 0.9
plain = wn.nodes.new("ShaderNodeBackground")
plain.inputs[0].default_value = srgb("#D9D5CC")
lp = wn.nodes.new("ShaderNodeLightPath")
mx = wn.nodes.new("ShaderNodeMixShader")
wo = wn.nodes.new("ShaderNodeOutputWorld")
wn.links.new(env.outputs[0], bg.inputs[0])
wn.links.new(lp.outputs["Is Camera Ray"], mx.inputs[0])
wn.links.new(bg.outputs[0], mx.inputs[1])
wn.links.new(plain.outputs[0], mx.inputs[2])
wn.links.new(mx.outputs[0], wo.inputs[0])

sun = bpy.data.objects.new("Sun", bpy.data.lights.new("Sun", "SUN"))
sun.data.energy = 3.0
sun.data.angle = math.radians(3)
sun.data.color = (1.0, 0.95, 0.88)
sun.rotation_euler = (math.radians(50), 0, math.radians(-35))
scene.collection.objects.link(sun)

pivot = bpy.data.objects.new("CamPivot", None)
scene.collection.objects.link(pivot)
target = bpy.data.objects.new("CamTarget", None)
target.location = (0, 0, 1.22)
scene.collection.objects.link(target)
cam = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
cam.data.lens = 40
cam.location = (0, -5.6, 1.5)
cam.parent = pivot
tc = cam.constraints.new("TRACK_TO")
tc.target = target
tc.track_axis, tc.up_axis = "TRACK_NEGATIVE_Z", "UP_Y"
scene.collection.objects.link(cam)
scene.camera = cam

# ---------------------------------------------------------------- animation
N, PERIOD = 96, 24
scene.frame_start, scene.frame_end = 0, N - 1
scene.render.fps = 24


def spread(p):
    p %= 1
    return smooth(0.08, 0.40, p) if p < 0.5 else 1 - smooth(0.58, 0.90, p)


def air(p):
    p %= 1
    for a in (0.08, 0.58):
        u = (p - a) / 0.32
        if 0 <= u <= 1:
            return math.sin(math.pi * u)
    return 0.0


def crouch(p):
    p %= 1
    for a in (0.40, 0.90, -0.10):
        u = (p - a) / 0.18
        if 0 <= u <= 1:
            return math.sin(math.pi * u) ** 1.5
    return 0.0


PB = rig.pose.bones
for b in PB:
    b.rotation_mode = "QUATERNION"
REST = {b.name: b.matrix_local.copy() for b in rig.data.bones}
upd = bpy.context.view_layer.update


def R(axis, deg):
    return Quaternion(V(axis), math.radians(deg))


def place(name, q, head=None):
    """Pose bone so its rest orientation is rotated by world-space q, head at its posed parent position."""
    pb = PB[name]
    m = (q.to_matrix() @ REST[name].to_3x3()).to_4x4()
    m.translation = head if head is not None else pb.head
    pb.matrix = m
    upd()


def pose(f):
    p = (f % PERIOD) / PERIOD
    s, sa = spread(p), spread(p - 0.035)
    c, h = crouch(p), air(p)
    for pb in PB:
        pb.location = (0, 0, 0)
        pb.rotation_quaternion = (1, 0, 0, 0)
    upd()
    place("pelvis", Quaternion(), REST["pelvis"].translation)
    place("spine_02", R((1, 0, 0), 5 * c))
    place("head", R((1, 0, 0), -3 * c + 3 * h))
    for sd, x in (("l", 1), ("r", -1)):
        ax = (0, -x, 0)
        place(f"clavicle_{sd}", R(ax, 14 * sa))
        r = (REST[f"upperarm_{sd}"].to_3x3() @ V((0, 1, 0))).normalized()
        al = math.radians(10 + 158 * sa)
        d = V((x * math.sin(al), 0.02, -math.cos(al))).normalized()
        q_ua = r.rotation_difference(d)
        place(f"upperarm_{sd}", q_ua)
        rf = q_ua @ (REST[f"lowerarm_{sd}"].to_3x3() @ V((0, 1, 0))).normalized()
        bend = math.radians(14 - 8 * sa)
        fdir = (d * math.cos(bend) + V((0, -1, 0)) * math.sin(bend)).normalized()
        q_fa = rf.rotation_difference(fdir) @ q_ua
        place(f"lowerarm_{sd}", q_fa)
        # thighs/calves: world rotations from rest
        th = 16 * s
        a, k = 9 * c, 20 * c
        place(f"thigh_{sd}", R(ax, th) @ R((1, 0, 0), -a))
        place(f"calf_{sd}", R(ax, th) @ R((1, 0, 0), -a + k))
        place(f"foot_{sd}", R((1, 0, 0), 18 * h))
    # keep the planted foot on the ground, then add the jump
    ank = min(PB["foot_l"].head.z, PB["foot_r"].head.z)
    rest_ank = REST["foot_l"].translation.z
    lift = (rest_ank - ank) + 0.16 * h
    m = PB["pelvis"].matrix.copy()
    m.translation.z += lift
    PB["pelvis"].matrix = m
    upd()


for f in range(N + 1):
    pose(f)
    for pb in PB:
        pb.keyframe_insert("rotation_quaternion", frame=f)
        pb.keyframe_insert("location", frame=f)
    SK_FLARE.value = spread(f / PERIOD)
    SK_FLARE.keyframe_insert("value", frame=f)
    pivot.rotation_euler = (0, 0, 2 * math.pi * f / N)
    pivot.keyframe_insert("rotation_euler", frame=f)

# ---------------------------------------------------------------- render
r = scene.render
r.engine = "BLENDER_EEVEE"
r.resolution_x, r.resolution_y = 1920, 1080
r.image_settings.file_format = "PNG"
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
try:
    scene.eevee.taa_render_samples = 32
    scene.eevee.use_shadows = True
except AttributeError:
    pass

bpy.ops.wm.save_as_mainfile(filepath=str(OUT / "chadbjorn-mh.blend"))
frames = range(N) if FRAMES == "all" else [int(x) for x in FRAMES.split(",")]
for f in frames:
    scene.frame_set(f)
    r.filepath = str(OUT / "frames" / f"{f:04d}.png")
    bpy.ops.render.render(write_still=True)
