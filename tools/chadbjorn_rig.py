"""Chadbjorn: stylized 3D model, rig, jumping-jack loop, 360° orbit camera.

flatpak run org.blender.Blender -b --gpu-backend opengl --python chadbjorn_rig.py -- OUT_DIR [frames]
frames: 'all' (default) or comma list for test stills.
"""
import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Quaternion, Vector

args = sys.argv[sys.argv.index("--") + 1:]
OUT = Path(args[0])
FRAMES = args[1] if len(args) > 1 else "all"
OUT.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
V = Vector

# ---------------------------------------------------------------- materials
def srgb(h):
    def c(x):
        x /= 255
        return x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4
    return (c(int(h[1:3], 16)), c(int(h[3:5], 16)), c(int(h[5:7], 16)), 1)


def toon(name, hexcol, shade=(0.62, 0.58, 0.72)):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    base = srgb(hexcol)
    dark = (base[0] * shade[0], base[1] * shade[1], base[2] * shade[2], 1)
    diff = nt.nodes.new("ShaderNodeBsdfDiffuse")
    s2r = nt.nodes.new("ShaderNodeShaderToRGB")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.interpolation = "CONSTANT"
    ramp.color_ramp.elements[0].color = dark
    ramp.color_ramp.elements[1].position = 0.22
    ramp.color_ramp.elements[1].color = base
    emi = nt.nodes.new("ShaderNodeEmission")
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(diff.outputs[0], s2r.inputs[0])
    nt.links.new(s2r.outputs[0], ramp.inputs[0])
    nt.links.new(ramp.outputs[0], emi.inputs[0])
    nt.links.new(emi.outputs[0], out.inputs[0])
    return m


MAT = {
    "skin": toon("skin", "#E7B48C"),
    "tunic": toon("tunic", "#EFE8D8"),
    "trousers": toon("trousers", "#8C8571"),
    "wraps": toon("wraps", "#DDD2BC"),
    "wrapline": toon("wrapline", "#B9AA8E"),
    "belt": toon("belt", "#6E4024"),
    "shoes": toon("shoes", "#7C4C2C"),
    "hair": toon("hair", "#D8B25A"),
    "bronze": toon("bronze", "#A8782E"),
    "dark": toon("dark", "#2A2018", shade=(1, 1, 1)),
    "lips": toon("lips", "#C98068"),
    "eyewhite": toon("eyewhite", "#F3EEE4"),
    "brow": toon("brow", "#A9823A"),
    "trim": toon("trim", "#B08A5E"),
    "ground": toon("ground", "#D9D3C4", shade=(0.75, 0.73, 0.8)),
}
outline = bpy.data.materials.new("outline")
outline.use_nodes = True
outline.node_tree.nodes.clear()
e = outline.node_tree.nodes.new("ShaderNodeEmission")
e.inputs[0].default_value = srgb("#1E1712")
o = outline.node_tree.nodes.new("ShaderNodeOutputMaterial")
lp0 = outline.node_tree.nodes.new("ShaderNodeLightPath")
tr0 = outline.node_tree.nodes.new("ShaderNodeBsdfTransparent")
mx0 = outline.node_tree.nodes.new("ShaderNodeMixShader")
outline.node_tree.links.new(lp0.outputs["Is Shadow Ray"], mx0.inputs[0])
outline.node_tree.links.new(e.outputs[0], mx0.inputs[1])
outline.node_tree.links.new(tr0.outputs[0], mx0.inputs[2])
outline.node_tree.links.new(mx0.outputs[0], o.inputs[0])
outline.use_transparent_shadow = True
outline.use_backface_culling = True
MAT_ORDER = list(MAT) + ["outline"]
MAT["outline"] = outline

# ---------------------------------------------------------------- skeleton
BONES = {  # name: (head, tail, parent)
    "root": ((0, 0, 0), (0, 0, 0.25), None),
    "hips": ((0, 0, 0.97), (0, 0, 1.12), "root"),
    "spine": ((0, 0, 1.12), (0, 0, 1.33), "hips"),
    "chest": ((0, 0, 1.33), (0, 0, 1.50), "spine"),
    "neck": ((0, 0, 1.50), (0, 0, 1.64), "chest"),
    "head": ((0, 0, 1.64), (0, 0, 1.90), "neck"),
}
for s, x in (("L", 1), ("R", -1)):
    BONES |= {
        f"upper_arm.{s}": ((0.19 * x, 0, 1.475), (0.235 * x, 0, 1.18), "chest"),
        f"forearm.{s}": ((0.235 * x, 0, 1.18), (0.265 * x, 0, 0.92), f"upper_arm.{s}"),
        f"hand.{s}": ((0.265 * x, 0, 0.92), (0.275 * x, 0, 0.76), f"forearm.{s}"),
        f"thigh.{s}": ((0.10 * x, 0, 0.97), (0.11 * x, 0, 0.52), "hips"),
        f"shin.{s}": ((0.11 * x, 0, 0.52), (0.12 * x, 0, 0.09), f"thigh.{s}"),
        f"foot.{s}": ((0.12 * x, 0, 0.09), (0.12 * x, -0.15, 0.03), f"shin.{s}"),
    }

# ---------------------------------------------------------------- mesh helpers
PARTS = []  # (bmesh, material, candidate bones)


def finish(bm, mat, bones):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    PARTS.append((bm, mat, bones))


def tube(pts, radii, mat=None, bones=None, seg=20, ref=(0, 1, 0), cap=True, hold=False):
    if isinstance(radii, str):  # tube(spline(...), mat, bones)
        pts, radii, mat, bones = pts[0], pts[1], radii, mat
    bm = bmesh.new()
    pts = [V(p) for p in pts]
    radii = [r if isinstance(r, tuple) else (r, r) for r in radii]
    if hold:
        a, b = pts[0], pts[-1]
        pts = [a, a + (pts[1] - a) * 0.15] + pts[1:-1] + [b + (pts[-2] - b) * 0.15, b]
        radii = [radii[0], radii[0]] + radii[1:-1] + [radii[-1], radii[-1]]
    n = len(pts)
    rings = []
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized()
        side = t.cross(V(ref))
        if side.length < 1e-3:
            side = t.cross(V((0, 0, 1)))
        side.normalize()
        fwd = side.cross(t).normalized()
        rx, ry = radii[i] if isinstance(radii[i], tuple) else (radii[i], radii[i])
        rings.append([bm.verts.new(p + side * math.cos(a) * rx + fwd * math.sin(a) * ry)
                      for a in (2 * math.pi * k / seg for k in range(seg))])
    for r0, r1 in zip(rings, rings[1:]):
        for k in range(seg):
            bm.faces.new((r0[k], r0[(k + 1) % seg], r1[(k + 1) % seg], r1[k]))
    if cap:
        for r in (rings[0], rings[-1]):
            c = bm.verts.new(sum((v.co for v in r), V()) / seg)
            for k in range(seg):
                bm.faces.new((r[k], r[(k + 1) % seg], c))
    finish(bm, mat, bones)


def ellipsoid(center, radii, mat, bones, rot=None, clamp_z=None, seg=(24, 14)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg[0], v_segments=seg[1], radius=1)
    for v in bm.verts:
        co = V((v.co.x * radii[0], v.co.y * radii[1], v.co.z * radii[2]))
        if rot:
            co = rot @ co
        v.co = co + V(center)
        if clamp_z is not None and v.co.z < clamp_z:
            v.co.z = clamp_z
    finish(bm, mat, bones)


def box(center, size, mat, bones, rot=None):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        co = V((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
        if rot:
            co = rot @ co
        v.co = co + V(center)
    finish(bm, mat, bones)


def lerp_profile(prof, z):
    for (z0, a0, b0), (z1, a1, b1) in zip(prof, prof[1:]):
        if z0 <= z <= z1:
            t = (z - z0) / (z1 - z0)
            return a0 + (a1 - a0) * t, b0 + (b1 - b0) * t
    return prof[-1][1:]


def _catmull(vals, steps):
    """Catmull-Rom through tuples of floats, steps samples per span."""
    vals = [tuple(v) for v in vals]
    ext = [vals[0]] + vals + [vals[-1]]
    out = []
    for i in range(1, len(ext) - 2):
        p0, p1, p2, p3 = ext[i - 1], ext[i], ext[i + 1], ext[i + 2]
        for k in range(steps):
            t = k / steps
            t2, t3 = t * t, t * t * t
            out.append(tuple(0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3)
                             for a, b, c, d in zip(p0, p1, p2, p3)))
    out.append(vals[-1])
    return out


def spline(pts, radii, steps=4):
    pts = _catmull([tuple(p) for p in pts], steps)
    radii = _catmull([r if isinstance(r, tuple) else (r, r) for r in radii], steps)
    return [V(p) for p in pts], radii


def spline_rows(rows, steps):
    return _catmull(rows, steps)


# ---------------------------------------------------------------- body
TORSO = [(0.76, 0.215, 0.155), (0.95, 0.19, 0.138), (1.04, 0.152, 0.112), (1.20, 0.160, 0.112),
         (1.36, 0.180, 0.118), (1.47, 0.188, 0.112), (1.505, 0.165, 0.098), (1.538, 0.085, 0.066)]
TORSO_BONES = ["hips", "spine", "chest"]
tube([(0, 0, z) for z, *_ in TORSO], [(a, b) for _, a, b in TORSO], "tunic", TORSO_BONES, seg=28)

# open chest: skin V laid on the tunic front, collar trim along its edges
bm = bmesh.new()
rows = []
for i in range(9):
    z = 1.53 - i * (1.53 - 1.10) / 8
    w = 0.062 * (1 - i / 8) ** 0.9 + 0.002
    rx, ry = lerp_profile(TORSO, z)
    row = []
    for j in range(5):
        x = -w + 2 * w * j / 4
        y = -ry * math.sqrt(max(0, 1 - (x / rx) ** 2)) - 0.004
        row.append(bm.verts.new((x, y, z)))
    rows.append(row)
for r0, r1 in zip(rows, rows[1:]):
    for j in range(4):
        bm.faces.new((r0[j], r1[j], r1[j + 1], r0[j + 1]))
finish(bm, "skin", TORSO_BONES)
for x in (-1, 1):
    pts = []
    for i in range(9):
        z = 1.53 - i * (1.53 - 1.10) / 8
        w = 0.062 * (1 - i / 8) ** 0.9 + 0.008
        rx, ry = lerp_profile(TORSO, z)
        pts.append((x * w, -ry * math.sqrt(max(0, 1 - (w / rx) ** 2)) - 0.005, z))
    tube(pts, [0.009] * 9, "trim", TORSO_BONES, seg=8)
# back collar trim
tube([(math.sin(a) * 0.075, math.cos(a) * 0.062, 1.528) for a in
      [math.radians(d) for d in range(-120, 121, 15)]], [0.009] * 17, "trim", TORSO_BONES, seg=8)

# neck + head
def loft(rows, mat, bones, seg=32, steps=2):
    rows = spline_rows(rows, steps)
    bm = bmesh.new()
    rings = []
    for z, rx, ryf, ryb, yoff, n in rows:
        ring = []
        for k in range(seg):
            a = 2 * math.pi * k / seg
            c, s_ = math.cos(a), math.sin(a)
            sc = math.copysign(abs(c) ** (2 / n), c)
            ss = math.copysign(abs(s_) ** (2 / n), s_)
            ring.append(bm.verts.new((rx * sc, yoff + (ryf if s_ < 0 else ryb) * ss, z)))
        rings.append(ring)
    for r0, r1 in zip(rings, rings[1:]):
        for k in range(seg):
            bm.faces.new((r0[k], r0[(k + 1) % seg], r1[(k + 1) % seg], r1[k]))
    for r in (rings[0], rings[-1]):
        c = bm.verts.new(sum((v.co for v in r), V()) / seg)
        for k in range(seg):
            bm.faces.new((r[k], r[(k + 1) % seg], c))
    finish(bm, mat, bones)


tube([(0, 0.006, 1.49), (0, 0.010, 1.58), (0, 0.012, 1.655)], [0.042, 0.038, 0.038], "skin", ["chest", "neck", "head"])
ellipsoid((0, -0.034, 1.568), (0.009, 0.010, 0.013), "skin", ["neck"])  # Adam's apple
HEAD = [  # z, half-width, depth front, depth back, y offset, squareness
    (1.598, 0.020, 0.016, 0.016, -0.072, 2.0),
    (1.610, 0.034, 0.024, 0.026, -0.064, 2.4),  # chin
    (1.634, 0.058, 0.040, 0.042, -0.040, 3.2),  # angular jaw corner
    (1.662, 0.064, 0.066, 0.058, -0.016, 2.8),
    (1.690, 0.068, 0.086, 0.078, -0.004, 2.2),  # hollow cheeks
    (1.720, 0.079, 0.092, 0.094, 0.000, 2.3),   # cheekbones, eyes
    (1.760, 0.085, 0.090, 0.100, 0.002, 2.1),
    (1.800, 0.082, 0.080, 0.096, 0.004, 2.0),
    (1.836, 0.066, 0.060, 0.076, 0.004, 2.0),
    (1.862, 0.034, 0.030, 0.040, 0.004, 2.0),
]
loft(HEAD, "skin", ["head"], seg=36)
tube(spline([(0, -0.086, 1.742), (0, -0.103, 1.712), (0, -0.112, 1.692), (0, -0.100, 1.683)],
            [0.009, 0.011, 0.012, 0.009]), "skin", ["head"], seg=12)  # straight nose
ellipsoid((0, -0.097, 1.665), (0.020, 0.015, 0.0085), "lips", ["head"])  # pout, upper
ellipsoid((0, -0.093, 1.653), (0.016, 0.013, 0.0085), "lips", ["head"])  # pout, lower
for x in (-1, 1):
    ellipsoid((x * 0.084, 0.006, 1.712), (0.010, 0.020, 0.030), "skin", ["head"],
              rot=Matrix.Rotation(math.radians(18 * x), 3, "Z"))  # ears
    ellipsoid((x * 0.034, -0.079, 1.727), (0.014, 0.008, 0.0095), "eyewhite", ["head"])
    ellipsoid((x * 0.031, -0.0855, 1.725), (0.0065, 0.003, 0.0075), "dark", ["head"])
    ellipsoid((x * 0.034, -0.081, 1.7325), (0.0165, 0.0095, 0.0075), "skin", ["head"])  # heavy half-closed lid
    lift, arch = (0.009, 0.006) if x > 0 else (0.0, 0.0)  # his left brow raised
    tube(spline([(x * 0.014, -0.090, 1.748 + lift * 0.4), (x * 0.036, -0.089, 1.752 + lift + arch),
                 (x * 0.060, -0.075, 1.747 + lift)], [0.0055, 0.006, 0.0035]), "brow", ["head"], seg=8)
# bowl cut: a dome cut flat just above the brows
ellipsoid((0, 0.005, 1.774), (0.102, 0.114, 0.110), "hair", ["head"], clamp_z=1.757, seg=(40, 22))

# arms and hands
for s, x in (("L", 1), ("R", -1)):
    sh, el, wr, ht = (V(BONES[f"upper_arm.{s}"][0]), V(BONES[f"forearm.{s}"][0]),
                      V(BONES[f"hand.{s}"][0]), V(BONES[f"hand.{s}"][1]))
    ua, fa, hn = f"upper_arm.{s}", f"forearm.{s}", f"hand.{s}"
    ellipsoid(sh, (0.050, 0.050, 0.050), "tunic", [ua])  # shoulder ball hides the seam
    fd, hd = wr - el, ht - wr
    tube(spline([sh, sh + (el - sh) * 0.4, sh + (el - sh) * 0.8, el + fd * 0.10],
                [0.054, 0.057, 0.060, 0.062]), "tunic", [ua, fa])  # loose sleeve
    tube(spline([el + fd * 0.03, el + fd * 0.08, el + fd * 0.14], [0.064, 0.069, 0.065]), "tunic", [fa],
         hold=True)  # rolled cuff
    tube(spline([el - (el - sh) * 0.12, el, el + fd * 0.25, el + fd * 0.62, wr, wr + hd * 0.1],
                [(0.032, 0.030), (0.035, 0.031), (0.037, 0.032), (0.030, 0.026), (0.023, 0.019), (0.021, 0.018)]),
         "skin", [ua, fa, hn])  # lanky forearm, bony wrist
    ellipsoid(wr + V((x * 0.006, 0, 0)), (0.009, 0.009, 0.009), "skin", [hn])  # wrist knob
    d = hd.normalized()
    inward = V((-x, 0, 0))
    tube(spline([wr + d * 0.01, wr + d * 0.04, wr + d * 0.075], [(0.016, 0.026), (0.018, 0.040), (0.016, 0.042)]),
         "skin", [hn])  # palm (big hands)
    for fy, ln in ((-0.027, 0.066), (-0.009, 0.074), (0.009, 0.070), (0.026, 0.058)):
        k = wr + d * 0.075 + V((0, fy, 0))
        tube(spline([k - d * 0.004, k + d * ln * 0.5 + inward * 0.006, k + d * ln + inward * 0.018],
                    [0.0088, 0.0080, 0.0068]), "skin", [hn], seg=10)
    b = wr + d * 0.02 + V((0, -0.026, 0)) + inward * 0.006
    tdir = (d * 0.7 + V((0, -0.55, 0)) + inward * 0.35).normalized()
    tube(spline([b, b + tdir * 0.03, b + tdir * 0.055 + d * 0.01], [0.012, 0.010, 0.008]), "skin", [hn], seg=10)

# belt, buckle, hanging strap
tube([(0, 0, 1.02), (0, 0, 1.04), (0, 0, 1.06)], [(0.163, 0.124)] * 3, "belt", ["hips", "spine"], seg=28, hold=True)
box((0, -0.123, 1.04), (0.042, 0.010, 0.034), "bronze", ["hips"])
box((0.035, -0.125, 0.93), (0.022, 0.008, 0.20), "belt", ["hips"])

# trousers, cross-wrapped leg wraps, turnshoes
tube([(0, 0, 0.82), (0, 0, 0.98)], [(0.15, 0.10)] * 2, "trousers", ["hips"], seg=24)
for s, x in (("L", 1), ("R", -1)):
    hip, kn, an = V(BONES[f"thigh.{s}"][0]), V(BONES[f"shin.{s}"][0]), V(BONES[f"shin.{s}"][1])
    th, sn, ft = f"thigh.{s}", f"shin.{s}", f"foot.{s}"
    ellipsoid(hip, (0.072, 0.072, 0.072), "trousers", [th])
    L = lambda a, b, t: a + (b - a) * t
    tube(spline([hip, L(hip, kn, 0.45), kn, L(kn, an, 0.25), L(kn, an, 0.42), L(kn, an, 0.50), L(kn, an, 0.54)],
                [0.080, 0.090, 0.084, 0.094, 0.086, 0.064, 0.050]), "trousers", [th, sn], seg=24)
    tube(spline([L(kn, an, 0.50), L(kn, an, 0.70), L(kn, an, 0.90), an + V((0, 0, -0.02))],
                [0.050, 0.047, 0.042, 0.044]), "wraps", [sn])
    for phase in (0.0, math.pi):
        pts, z0, z1 = [], L(kn, an, 0.55).z, an.z - 0.01
        for i in range(61):
            t = i / 60
            a = phase + x * t * 2 * math.pi * 1.6
            c = L(L(kn, an, 0.55), an, t)
            r = 0.0515 - 0.006 * t
            pts.append(c + V((math.cos(a) * r, math.sin(a) * r, 0)))
        tube(pts, [0.0042] * 61, "wrapline", [sn], seg=6)
    cx = x * 0.12
    loft_y = [(0.065, 0.034, 0.040), (0.040, 0.046, 0.058), (0.0, 0.052, 0.050), (-0.060, 0.054, 0.040),
              (-0.120, 0.046, 0.032), (-0.165, 0.028, 0.022), (-0.180, 0.010, 0.010)]
    loft_y = spline_rows([(y, w, h, 0, 0, 0) for y, w, h in loft_y], 2)
    tube([(cx, y, h * 0.92) for y, w, h, *_ in loft_y], [(w, h) for y, w, h, *_ in loft_y], "shoes", [ft],
         ref=(0, 0, 1), seg=20)
    tube(spline([an + V((0, 0, -0.035)), an + V((0, 0, -0.015))], [0.047, 0.046]), "shoes", [ft, sn])  # ankle cuff

# ---------------------------------------------------------------- armature
arm_data = bpy.data.armatures.new("ChadbjornRig")
rig = bpy.data.objects.new("ChadbjornRig", arm_data)
scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="EDIT")
for name, (h, t, p) in BONES.items():
    b = arm_data.edit_bones.new(name)
    b.head, b.tail = h, t
    if p:
        b.parent = arm_data.edit_bones[p]
        b.use_connect = (V(arm_data.edit_bones[p].tail) - V(h)).length < 1e-4
bpy.ops.object.mode_set(mode="OBJECT")


def seg_dist(p, a, b):
    ab = b - a
    t = max(0, min(1, (p - a).dot(ab) / ab.length_squared))
    return (p - (a + ab * t)).length


mesh = bpy.data.meshes.new("Chadbjorn")
body = bpy.data.objects.new("Chadbjorn", mesh)
scene.collection.objects.link(body)
for m in MAT_ORDER:
    mesh.materials.append(MAT[m])
big = bmesh.new()
TORSO_COUNT = len(PARTS[0][0].verts)
weights = []  # per vertex: {bone: w}
for bm, mat, bones in PARTS:
    mi = MAT_ORDER.index(mat)
    vmap = {}
    for v in bm.verts:
        ws = {}
        for b in bones:
            h, t, _ = BONES[b]
            ws[b] = 1 / (seg_dist(v.co, V(h), V(t)) + 0.02) ** 4
        tot = sum(ws.values())
        weights.append({b: w / tot for b, w in ws.items()})
        vmap[v] = big.verts.new(v.co)
    for f in bm.faces:
        nf = big.faces.new([vmap[v] for v in f.verts])
        nf.material_index = mi
        nf.smooth = True
    bm.free()
big.to_mesh(mesh)
big.free()
# hem flare shape key: the torso is the first part, its verts come first
body.shape_key_add(name="Basis")
flare = body.shape_key_add(name="hem_flare", from_mix=False)
for i in range(TORSO_COUNT):
    co = mesh.vertices[i].co
    t = max(0.0, min(1.0, (0.98 - co.z) / 0.22))
    flare.data[i].co = (co.x * (1 + 0.42 * t), co.y * (1 + 0.08 * t), co.z + 0.02 * t)
for name in BONES:
    body.vertex_groups.new(name=name)
for i, ws in enumerate(weights):
    for b, w in ws.items():
        if w > 0.01:
            body.vertex_groups[b].add([i], w, "REPLACE")
body.parent = rig
mod = body.modifiers.new("Armature", "ARMATURE")
mod.object = rig
sub = body.modifiers.new("Subsurf", "SUBSURF")
sub.levels, sub.render_levels = 1, 2
sol = body.modifiers.new("Outline", "SOLIDIFY")
sol.thickness = 0.0055
sol.offset = 1
sol.use_flip_normals = True
sol.use_rim = False
sol.material_offset = MAT_ORDER.index("outline")
# keep outline only from the outline material: every face maps to index offset, clamp to last slot
sol.material_offset_rim = 0

# ground
bm = bmesh.new()
bmesh.ops.create_circle(bm, cap_ends=True, segments=64, radius=1.4)
gm = bpy.data.meshes.new("ground")
bm.to_mesh(gm)
ground = bpy.data.objects.new("Ground", gm)
gm.materials.append(MAT["ground"])
scene.collection.objects.link(ground)

# ---------------------------------------------------------------- light, world, camera
sun = bpy.data.objects.new("Sun", bpy.data.lights.new("Sun", "SUN"))
sun.data.energy = 2.2
sun.data.angle = math.radians(2)
sun.rotation_euler = (math.radians(40), 0, math.radians(-35))
scene.collection.objects.link(sun)

world = bpy.data.worlds.new("World")
world.use_nodes = True
wn = world.node_tree
wn.nodes.clear()
bg_cam = wn.nodes.new("ShaderNodeBackground")
bg_cam.inputs[0].default_value = srgb("#F4F0E6")
bg_amb = wn.nodes.new("ShaderNodeBackground")
bg_amb.inputs[0].default_value = (0.05, 0.05, 0.06, 1)
lp = wn.nodes.new("ShaderNodeLightPath")
mix = wn.nodes.new("ShaderNodeMixShader")
wout = wn.nodes.new("ShaderNodeOutputWorld")
wn.links.new(lp.outputs["Is Camera Ray"], mix.inputs[0])
wn.links.new(bg_amb.outputs[0], mix.inputs[1])
wn.links.new(bg_cam.outputs[0], mix.inputs[2])
wn.links.new(mix.outputs[0], wout.inputs[0])
scene.world = world

pivot = bpy.data.objects.new("CamPivot", None)
pivot.location = (0, 0, 0)
scene.collection.objects.link(pivot)
target = bpy.data.objects.new("CamTarget", None)
target.location = (0, 0, 1.22)
scene.collection.objects.link(target)
cam = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
cam.data.lens = 40
cam.location = (0, -5.6, 1.55)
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


def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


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


pb = rig.pose.bones
for b in pb:
    b.rotation_mode = "QUATERNION"


def rot(name, axis_world, deg):
    rest = rig.data.bones[name].matrix_local.to_3x3().inverted()
    return Quaternion(rest @ V(axis_world), math.radians(deg))


L1, L2 = 0.45, 0.43
for f in range(N + 1):
    p = (f % PERIOD) / PERIOD
    s, sa = spread(p), spread(p - 0.035)
    c, h = crouch(p), air(p)
    theta = 17 * s
    a, k = 14 * c, 30 * c
    vert = (L1 * math.cos(math.radians(a)) + L2 * math.cos(math.radians(k - a))) * math.cos(math.radians(theta))
    pb["root"].location = (0, vert - (L1 + L2) + 0.17 * h, 0)
    pb["spine"].rotation_quaternion = rot("spine", (1, 0, 0), 6 * c)
    pb["chest"].rotation_quaternion = rot("chest", (1, 0, 0), -2 * h)
    pb["head"].rotation_quaternion = rot("head", (1, 0, 0), -5 * c + 4 * h)
    for side, x in (("L", 1), ("R", -1)):
        ax = (0, -x, 0)
        pb[f"thigh.{side}"].rotation_quaternion = rot(f"thigh.{side}", ax, theta) @ rot(f"thigh.{side}", (1, 0, 0), -a)
        pb[f"shin.{side}"].rotation_quaternion = rot(f"shin.{side}", (1, 0, 0), k)
        pb[f"foot.{side}"].rotation_quaternion = (rot(f"foot.{side}", ax, -theta)
                                                  @ rot(f"foot.{side}", (1, 0, 0), a - k + 12 * h))
        pb[f"upper_arm.{side}"].rotation_quaternion = rot(f"upper_arm.{side}", ax, 9 + 158 * sa)
        pb[f"forearm.{side}"].rotation_quaternion = rot(f"forearm.{side}", (1, 0, 0), -(16 - 10 * sa))
        pb[f"hand.{side}"].rotation_quaternion = rot(f"hand.{side}", ax, 10 * math.sin(2 * math.pi * (p - 0.1)))
    for b in pb:
        b.keyframe_insert("rotation_quaternion", frame=f)
    pb["root"].keyframe_insert("location", frame=f)
    flare.value = s
    flare.keyframe_insert("value", frame=f)
    pivot.rotation_euler = (0, 0, 2 * math.pi * f / N)
    pivot.keyframe_insert("rotation_euler", frame=f)

for fc in list(rig.animation_data.action.fcurves if hasattr(rig.animation_data.action, "fcurves") else []) + \
        list(pivot.animation_data.action.fcurves if hasattr(pivot.animation_data.action, "fcurves") else []):
    for kp in fc.keyframe_points:
        kp.interpolation = "LINEAR"

# ---------------------------------------------------------------- render
r = scene.render
r.engine = "BLENDER_EEVEE"
r.resolution_x, r.resolution_y = 1920, 1080
r.image_settings.file_format = "PNG"
scene.view_settings.view_transform = "Standard"
try:
    scene.eevee.taa_render_samples = 16
except AttributeError:
    pass

bpy.ops.wm.save_as_mainfile(filepath=str(OUT / "chadbjorn-rig.blend"))
frames = range(N) if FRAMES == "all" else [int(x) for x in FRAMES.split(",")]
for f in frames:
    scene.frame_set(f)
    r.filepath = str(OUT / "frames" / f"{f:04d}.png")
    bpy.ops.render.render(write_still=True)
