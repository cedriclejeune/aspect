"""Shot 16: Far Reacher, on one knee in his blood, calls on the dead. The light goes; violet runes turn round him, ghost flames rise out of the
shingle, dead hands reach up, his blood lifts off the stones, drop by drop, and goes back into the wound; a spectral wolf skull leaves his hood,
circles him and bites into his chest; his eyes open, violet. The goblin backs away.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/shot_16.py   -> shot-16.blend
    ./render_r2.sh 16                                                                  -> render/shot-16.mp4
"""
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
NAME, SRC, AT, F0, END_T = "Shot 16", "shot-08.blend", 1520, 2472, 150
exec(compile((HERE / "r2.py").read_text(), "r2.py", "exec"))
drop("fx.dark", "fx.red", "fx.white", "fx.rays", "fx.burst", "fx.bl", "fx.dr", "fx.glint", "B.front", "fly.")
T_CALL, T_BURST, T_BLOOD, T_WOLF, T_BITE, T_RISE = 14, 34, 52, 60, 104, 112
far, bg = OB["FarReacher_side.rig"], OB["B"]
FX = far.location.copy()
BODY = Vector((FX.x + 0.75, 0, 1.4))
shoot(lambda t: (lambda x, z, o, k: (x + (0.07 * (1 - k / 10) * (-1) ** t if 0 <= k < 10 else 0), z, o))(
    *lerp_keys([(0, CAM0.x, CAM0.z, ORTHO0), (T_CALL, 48.6, 1.9, 6.6), (T_BURST, 48.3, 2.0, 6.0), (T_WOLF, 48.2, 2.2, 7.6), (T_BITE - 6, 48.2, 2.2, 7.4), (T_BITE + 4, 48.1, 2.1, 5.4), (END_T, 48.1, 2.25, 4.6)], t),
    t - (T_BURST if t < T_BITE else T_BITE)))

# ------------------------------------------------------------------ him: the far hand comes up, open; head down, then up
N = {"upper_arm.L": None, "forearm.L": None, "hand.L": None, "head": None, "spine": None}
layer(far, "far-reacher", "far_16", [
    (1, N, {"eyes": 4, "brows": 4, "mouth": 3}),
    (T_CALL - 4, {**N, "head": -16}, {"eyes": 2, "brows": 2, "mouth": 3}),
    (T_CALL, {"upper_arm.L": 40, "forearm.L": 60, "hand.L": 0, "head": -20, "spine": None}, {"eyes": 2, "fh": 0}),
    (T_CALL + 8, {"upper_arm.L": 80, "forearm.L": 60, "hand.L": 20, "head": -10, "spine": None}, {"mouth": 5}),
    (T_BURST - 2, {"upper_arm.L": 60, "forearm.L": 90, "hand.L": 10, "head": -18, "spine": None}, {"mouth": 3}),
    (T_BURST, {"upper_arm.L": 128, "forearm.L": 30, "hand.L": 20, "head": 26, "spine": None}, {"eyes": 3, "brows": 4, "mouth": 3}),
    *[(t, {"upper_arm.L": 128 + 4 * (k % 2), "forearm.L": 26 + 6 * (k % 2), "hand.L": 20, "head": 26 + 4 * (k % 2), "spine": None}, {"mouth": (3, 5)[k % 2]}) for k, t in enumerate(range(T_BURST + 4, T_WOLF, 4))],
    (T_WOLF, {"upper_arm.L": 136, "forearm.L": 20, "hand.L": 10, "head": 30, "spine": None}, {"eyes": 0, "mouth": 3}),
    *[(t, {"upper_arm.L": 120 - 10 * (k % 2), "forearm.L": 30, "hand.L": 20 * (k % 2), "head": 26 - 4 * (k % 2), "spine": None}, {"mouth": 5}) for k, t in enumerate(range(T_WOLF + 6, T_BITE - 5, 5))],
    (T_BITE - 4, {"upper_arm.L": 150, "forearm.L": 10, "hand.L": 0, "head": 24, "spine": None}, {"eyes": 4, "mouth": 3}),
    (T_BITE, {"upper_arm.L": 60, "forearm.L": 100, "hand.L": 0, "head": 34, "spine": None}, {"eyes": 2, "brows": 2, "mouth": 3, "fh": 1}),
    (T_BITE + 5, {"upper_arm.L": 50, "forearm.L": 100, "hand.L": 0, "head": -20, "spine": None}, {"mouth": 3}),
    (T_RISE + 6, {"upper_arm.L": 40, "forearm.L": 80, "hand.L": 0, "head": -14, "spine": None}, {"eyes": 2, "brows": 4, "mouth": 5}),
    (T_RISE + 14, {"upper_arm.L": 30, "forearm.L": 70, "hand.L": 0, "head": 6, "spine": None}, {"eyes": 4, "mouth": 1}),
    (END_T - 2, {"upper_arm.L": 30, "forearm.L": 70, "hand.L": 0, "head": 8, "spine": None}, {"eyes": 4, "mouth": 1})])
HD, HAND = track(far, "head", 0.45), track(far, "hand.L", 0.8)
scene.frame_set(F0 + END_T - 2)
eyep = mesh_at("far-reacher_side.eyes.angry" if "far-reacher_side.eyes.angry" in OB else next(o.name for o in far.children_recursive if ".eyes.angry" in o.name))
hb = far.pose.bones["head"]
e_off = (far.matrix_world @ hb.matrix).inverted() @ eyep

# ------------------------------------------------------------------ the archers' two arrows (shot 16b): in him until the bite pushes them out
FY = min(o.matrix_world.translation.y for o in far.children_recursive if o.type == "MESH") - 0.05
stuck_arrow("f.arrow1", far, "spine", 0.9, (0.25, 0), 204, FY - 0.02, 0, T_BITE + 6, ground_z=FX.z - 0.35)
stuck_arrow("f.arrow2", far, "thigh.R", 0.55, (0.3, 0), 198, FY - 0.02, 0, T_BITE + 9, ground_z=FX.z - 0.35)

# ------------------------------------------------------------------ B backs away
B0 = bg.location.copy()
gk, gdone = poser(bg, "goblin", "B_16")
GST, GLU = ((16, -18, 0), (-16, -14, 14)), ((46, -40, 0), (-36, -10, 26))


def gp(t, near, far_, spine=0, head=0, legs=GST, ear=0, **f):
    gk(max(1, t), (*near, *legs[0]), (*far_, *legs[1]), spine=spine, neck=0, head=head, **{"ear.R": ear, "ear.L": ear}, props=face(f))


gp(1, (110, 30, 0), (50, 60, 0), 4, 8, eyes=1, brows=1, mouth=1, nh=4, fh=1)
gp(T_CALL, (100, 40, 0), (50, 60, 0), 4, 8, mouth=2)
gp(T_CALL + 10, (70, 60, 0), (50, 60, 0), -6, 10, eyes=0, brows=0, mouth=4, ear=10)
gp(T_BURST + 2, (100, 60, 0), (90, 60, 0), 22, 4, ((30, -20, 10), (-24, -20, 10)), ear=34, eyes=3, brows=2, mouth=2)
for n, t in enumerate(range(T_BURST + 8, T_BITE, 5)):
    gp(t, (96 + 6 * (n % 2), 70, 0), (90, 70, 0), 16 - 4 * (n % 2), 4, (((26, -30, 10), (-20, -20, 10)), ((-16, -24, 10), (24, -30, 10)))[n % 2], ear=34 - 12 * (n % 2), mouth=(3, 4)[n % 2])
gp(T_BITE + 2, (110, 90, 0), (110, 80, 0), 26, 10, ((36, -20, 10), (-24, -20, 10)), ear=40, mouth=2)
for n, t in enumerate(range(T_BITE + 8, END_T, 4)):
    gp(t, (100, 90, 0), (100, 90, 0), 18 + 4 * (n % 2), 0, ((26, -30, 10), (-20, -20, 10)), ear=-30, eyes=3, brows=2, mouth=3)
gdone(0, END_T)
place(bg, lambda t: (B0.x + 1.3 * smooth(max(0, t - T_BURST) / 60), B0.y, B0.z - 0.1 + 0.25 * math.sin(min(max((t - T_BURST) / 8, 0), 1) * math.pi)))
OB.remove(OB["B.sword"], do_unlink=True)
sword("B.sword", bg, lambda t: lerp1([(0, 100), (T_CALL + 10, 120), (T_BURST + 4, 70), (END_T, 62)], t))

# ------------------------------------------------------------------ the light goes: a dark violet veil behind him, a thinner one over all
me = bpy.data.meshes.new("veil")
me.from_pydata([(-16, 0, -10), (16, 0, -10), (16, 0, 10), (-16, 0, 10)], [], [(0, 1, 2, 3)])


def veil(name, rgb, y, amount):
    ob = bpy.data.objects.new(name, me.copy())
    scene.collection.objects.link(ob)
    m = bpy.data.materials.new(name)
    m.surface_render_method = "BLENDED"
    nt = m.node_tree
    em, tr, mix = nt.nodes.new("ShaderNodeEmission"), nt.nodes.new("ShaderNodeBsdfTransparent"), nt.nodes.new("ShaderNodeMixShader")
    em.inputs["Color"].default_value = (*rgb, 1)
    nt.links.new(tr.outputs[0], mix.inputs[1])
    nt.links.new(em.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], nt.nodes["Material Output"].inputs["Surface"])
    ob.data.materials.append(m)
    ob.location = (49, y, 2)
    for t in range(0, END_T + 1):
        mix.inputs["Fac"].default_value = amount(t)
        mix.inputs["Fac"].keyframe_insert("default_value", frame=F0 + t)
    finish(nt)


dark = lambda t: lerp1([(0, 0), (T_CALL, 0), (T_BURST, 0.75), (T_BITE, 0.85), (T_BITE + 3, 0.6), (T_RISE + 10, 0.35), (END_T, 0.25)], t)  # noqa: E731
veil("fx.veil", (0.020, 0.006, 0.05), 1.9, lambda t: 0.9 * dark(t))
veil("fx.veil2", (0.05, 0.01, 0.12), -7.0, lambda t: 0.22 * dark(t))
halo = soft("fx.halo", "glow-smooth-violet", 7.0)
anim_soft(halo, lambda t: (BODY.x, 1.7, BODY.z + 0.2, 0, (0.8 + 0.06 * math.sin(t * 0.5)) * (1 + 0.5 * max(0, 1 - abs(t - T_BITE - 2) / 6)), min(1, 1.5 * dark(t))))

# ------------------------------------------------------------------ the runes: a wheel of them round him, lit one by one
NR = 12
for n in range(NR):
    o = soft(f"fx.rune{n}", f"rune-{'abcdef'[n % 6]}", 0.50)
    t0 = T_CALL + 2 + int(1.5 * n)

    def fn(t, n=n, t0=t0):
        a = 2 * math.pi * n / NR + 0.035 * max(0, t - T_CALL) + (0.06 * max(0, t - T_BURST) if t > T_BURST else 0)
        k = t - T_BITE
        r = 1.95 + 0.05 * math.sin(t * 0.3 + n) if k < 0 else 1.95 * max(0, 1 - k / 6)
        al = min(1, max(0, t - t0) / 4) if k < 6 else 0
        return (BODY.x + r * math.cos(a), -0.9 if math.sin(a) < 0 else 1.2, BODY.z + 0.25 + 0.92 * r * math.sin(a), math.degrees(a) - 90, 1.0, al)
    anim_soft(o, fn)
for m_ in range(2):
    o = soft(f"fx.ringv{m_}", "ring-violet", 2 * (2.35 - 0.8 * m_))
    anim_soft(o, lambda t, m_=m_: (BODY.x, 1.25, BODY.z + 0.25, 3 * t * (-1) ** m_, (1 if t < T_BITE else max(0.01, 1 - (t - T_BITE) / 6)) * (0.97 + 0.03 * math.sin(t * 0.6)), 0.9 * min(1, max(0, t - T_CALL - 4) / 10) if t < T_BITE + 6 else 0))
# ------------------------------------------------------------------ flames out of the stones, dead hands, wisps, souls
R = random.Random(16)
for n in range(14):
    x = BODY.x - 2.6 + 5.2 * n / 13 + R.uniform(-0.15, 0.15)
    y = 0.9 if n % 2 else -0.5
    h = R.uniform(0.55, 0.95)
    ob = spr(f"fx.flame{n}", f"necro-flame{1 + n % 2}", h, 0.5, 0.02)
    t0, zf = T_BURST + abs(n - 7), -0.15 + (0.25 if y > 0 else -0.25)
    anim(ob, lambda t, x=x, y=y, n=n, t0=t0, zf=zf: (x, y - 0.01 * n, zf, 5 * math.sin((t - t % 2) * 0.5 + n), (lambda g: (g * (0.92 + 0.10 * math.sin((t - t % 2) * 0.9 + 2 * n)) * (-1) ** ((t // 4 + n) % 2), g * (0.95 + 0.22 * math.sin((t - t % 2) * 0.7 + n))))(
        lerp1([(0, 0), (t0, 0), (t0 + 4, 1.25), (t0 + 8, 0.9), (T_BITE, 1.0), (T_BITE + 3, 1.35), (T_RISE + 14, 0.25), (T_RISE + 22, 0)], t) or 0.001)))
for n, (x, y, z) in enumerate(((46.0, 0.8, 0.15), (49.5, -0.6, -0.35), (47.1, -0.7, -0.40), (50.3, 0.7, 0.1))):
    ob = spr(f"fx.hand{n}", "necro-hand", 0.62, 0.5, 0.0)
    t0 = T_BURST + 8 + 4 * n
    anim(ob, lambda t, x=x, y=y, z=z, n=n, t0=t0: (x, y - 0.2, z, 10 * math.sin((t - t % 2) * 0.35 + n), (1 if n % 2 else -1, max(0.001, lerp1([(0, 0), (t0, 0), (t0 + 10, 1.15), (t0 + 14, 1), (T_BITE, 1), (T_BITE + 8, 0)], t)))))
for n in range(6):
    o = soft(f"fx.wisp{n}", ("necro-wisp1", "necro-wisp2", "necro-soul")[n % 3], 0.55 + 0.1 * (n % 3))
    t0, x = T_BURST + 4 + 9 * n, BODY.x + (-2.2, 1.8, -1.2, 2.3, 0.9, -1.8)[n]
    anim_soft(o, lambda t, t0=t0, x=x, n=n: (x + 0.25 * math.sin((t - t0) * 0.15 + n), 0.95 if n % 2 else -1.3, 0.2 + 0.05 * max(0, t - t0), 12 * math.sin((t - t0) * 0.2), 0.8 + 0.01 * max(0, t - t0),
                                             0 if not 0 <= t - t0 < 44 else min(1, (t - t0) / 6) * min(1, (44 - t + t0) / 12)))
# ------------------------------------------------------------------ his blood goes back into him
scene.frame_set(F0 + T_BLOOD)
for n in ("f.wound", "f.wet", "f.puddle", "f.drip0", "f.drip1", "f.drip2"):
    o = OB[n]
    scene.frame_set(F0)
    at, rot, sc = o.location.copy(), -math.degrees(o.rotation_euler.y), (o.scale.x, o.scale.z)
    o.animation_data_clear()
    t1 = T_BITE + 4 if n in ("f.wound", "f.wet") else T_BLOOD + 40
    g = (lambda t, t1=t1: lerp1([(0, 1), (T_BLOOD, 1), (t1, 0), (END_T, 0)], t)) if n[2:6] != "drip" else (lambda t: 1 if t < 2 else 0)
    if n == "f.wet":
        g = lambda t: lerp1([(0, 1), (T_BLOOD, 1), (T_BLOOD + 20, 0), (END_T, 0)], t)  # noqa: E731
    anim(o, lambda t, at=at, rot=rot, sc=sc, g=g: (at.x, at.y, at.z, rot, (sc[0] * g(t), sc[1] * g(t)) if g(t) > 0 else 0))
W = OB["f.wound"].location.copy()
for n in range(34):
    ob = spr(f"fx.back{n}", f"blood-drop{1 + n % 3}", R.uniform(0.09, 0.18))
    t0, x0, dur = T_BLOOD + int(1.2 * n), 47.75 + R.uniform(-0.75, 0.75), R.randint(13, 20)
    bow_ = R.uniform(-0.6, 0.6)

    def fn(t, t0=t0, x0=x0, dur=dur, bow_=bow_, n=n):
        k = (t - t0) / dur
        if not 0 <= k < 1:
            return (0, 0, -90, 0, 0)
        q = k * k
        return (x0 + (W.x - x0) * q + bow_ * math.sin(k * math.pi), -0.75 - 0.004 * n, 0.0 + (W.z - 0.0) * k ** 0.7, 180, 1.1 - 0.5 * k)
    anim(ob, fn)
# ------------------------------------------------------------------ the wolf: out of his hood, once round him, into his chest
CH = Vector((W.x - 0.05, 0, W.z + 0.35))


def wolf(t):
    k = t - T_WOLF
    if k < 0:
        return None
    s = HD[T_WOLF] + Vector((0.1, 0, 0.45))
    if k < 12:
        u = smooth(k / 12)
        return s + Vector((0.2 * u, 0, 1.0 * u)), 20 * u, 0.3 + 0.9 * u, -1.6, 1
    if t < T_BITE - 4:
        a = math.radians(80) - 2 * math.pi * 1.0 * smooth((k - 12) / (T_BITE - 4 - T_WOLF - 12)) ** 0.9
        front = math.sin(a) < 0.25
        p = Vector((BODY.x + 1.9 * math.cos(a) + 0.1 * (1 - abs(math.cos(a))), 0, BODY.z + 0.45 + 1.25 * math.sin(a)))
        return p, 0, 1.15, -1.6 if front else -1.6, (1 if math.sin(a) > 0 else -1)
    u = min((t - T_BITE + 4) / 5, 1)
    p0 = Vector((BODY.x + 0.35, 0, BODY.z + 1.7))
    return p0 + (CH - p0) * u * u, -70 * u, 1.15 - 0.75 * u, -1.6, -1 if u < 0 else 1


wo = soft("fx.wolf", "necro-wolf", 1.35, 0.62, 0.5)


def wfn(t):
    r = wolf(t)
    if r is None or t > T_BITE + 1:
        return (0, 0, -90, 0, 1, 0)
    p, d, s, y, fl = r
    s *= 1 + 0.05 * math.sin(t * 0.8)
    return (p.x, y, p.z + 0.05 * math.sin(t * 0.5), d, (s * fl, s), 0.95)


anim_soft(wo, wfn)
for n in range(46):                # the trail it leaves
    t0 = T_WOLF + n
    r = wolf(min(t0, T_BITE))
    o = soft(f"fx.wt{n}", "spark-violet" if n % 2 else "glow-smooth-violet", 0.35 if n % 2 else 0.9)
    anim_soft(o, lambda t, t0=t0, r=r, n=n: (r[0].x - 0.3 * r[4], -1.5 + 0.004 * n, r[0].z - 0.01 * (t - t0), 9 * t, 1 - 0.04 * max(0, t - t0), 0.8 * max(0, 1 - (t - t0) / 16) if t >= t0 else 0))
P_ = CH
bl = soft("fx.blast", "glow-smooth-violet", 5.0)
anim_soft(bl, lambda t: (P_.x, -1.7, P_.z, 0, 0.5 + 0.15 * max(0, t - T_BITE), 0.9 * max(0, 1 - (t - T_BITE) / 12) if t >= T_BITE else 0))
ra = soft("fx.raysv", "rays-violet", 5.5)
anim_soft(ra, lambda t: (P_.x, -1.65, P_.z, 5 * t, 0.5 + 0.10 * max(0, t - T_BITE), max(0, 1 - (t - T_BITE) / 12) if t >= T_BITE else 0))
for m_ in range(3):
    o = soft(f"fx.wave{m_}", "ring-violet", 2.0)
    for_t = T_BITE + 4 * m_
    anim_soft(o, lambda t, for_t=for_t, m_=m_: (P_.x, -1.6 - 0.02 * m_, P_.z, 0, 0.2 + 0.22 * max(0, t - for_t), max(0, 1 - (t - for_t) / 14) if t >= for_t else 0))
br = soft("fx.raysb", "rays-violet", 5.0)
anim_soft(br, lambda t: (BODY.x, 1.3, BODY.z + 0.3, 2 * t, 0.6 + 0.08 * max(0, t - T_BURST), max(0, 1 - (t - T_BURST) / 12) if t >= T_BURST else 0))
# ghost fire in his hand while he calls; his eye lit at the end
hf = spr("fx.handfire", "necro-flame1", 0.34, 0.5, 0.05)
anim(hf, lambda t: (HAND[t].x + 0.03, -0.5, HAND[t].z, 4 * math.sin(t), (lambda g: (g * (-1) ** (t // 3), g * (1 + 0.2 * math.sin(t * 0.9))))(lerp1([(0, 0), (T_CALL, 0), (T_CALL + 8, 0.8), (T_BURST, 1.5), (T_BITE - 4, 1.2), (T_BITE, 0.001), (END_T, 0.001)], t) or 0.001)))
ey = soft("fx.eye", "glow-smooth-violet", 0.42)
eg = soft("fx.eye2", "spark-violet", 0.30)


def eye(t):
    scene.frame_set(F0 + t)
    return far.matrix_world @ hb.matrix @ e_off


EY = {t: eye(t) for t in range(0, END_T + 1)}
anim_soft(ey, lambda t: (EY[t].x + 0.05, -1.2, EY[t].z - 0.10, 0, 1 + 0.1 * math.sin(t * 0.6), min(1, max(0, t - T_RISE - 14) / 4)))
anim_soft(eg, lambda t: (EY[t].x + 0.06, -1.21, EY[t].z - 0.10, 4 * (t - T_RISE), lerp1([(0, 0.01), (T_RISE + 13, 0.01), (T_RISE + 16, 1.3), (T_RISE + 22, 0.6), (END_T, 0.5)], t), min(1, max(0, t - T_RISE - 13) / 2)))
save()
