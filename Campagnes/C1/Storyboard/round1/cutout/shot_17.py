"""Shot 17, le glas: Far Reacher, his eyes violet, reaches up, closes his hand on a rope of violet light and pulls. Over the stunned W2 a huge black
iron bell comes down out of the air, its runes lighting one after the other. It tolls: W2 shakes, and nothing: he grins. Hilda throws a golden
spark; the runes blaze; it tolls again: his soul is pulled out of him into the bell. He drops dead. The bell goes up in smoke.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/shot_17.py   -> shot-17.blend
    ./render_r2.sh 17                                                                  -> render/shot-17.mp4
"""
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
NAME, SRC, AT, F0, END_T = "Shot 17", "shot-18.blend", 3190, 3190, 200
exec(compile((HERE / "r2.py").read_text(), "r2.py", "exec"))
drop("fx.", "FarReacher", "f.", "B.sword", "h.")
for n in [o.name for o in OB if o.name == "B"]:
    for c in [OB[n], *OB[n].children_recursive]:
        c.hide_render = True
T_CUT, T_D1, T_SP, T_GO, T_D2, T_FADE = 46, 88, 110, 116, 136, 172
FDX = 13.2
# ------------------------------------------------------------------ Far Reacher, as shot 16 leaves him, off to the right
with bpy.data.libraries.load(str(HERE / "shot-16.blend"), link=False) as (src, dst):
    dst.objects = [n for n in src.objects if n == "FarReacher_side.rig" or n.startswith("far-reacher_side")]
far = next(o for o in dst.objects if o.type == "ARMATURE")
for o in dst.objects:
    top = o
    while top.parent:
        top = top.parent
    if top == far and o.name not in scene.collection.all_objects:
        scene.collection.objects.link(o)
grp = bpy.data.objects.new("far.group", None)
scene.collection.objects.link(grp)
grp.location = (FDX, 0, 0)
far.parent = grp
PULL = 34
N = {"upper_arm.L": None, "forearm.L": None, "hand.L": None, "head": None}
layer(far, "far-reacher", "far_17", [
    (1, {"upper_arm.L": 30, "forearm.L": 70, "hand.L": 0, "head": 8}, {"eyes": 4, "brows": 4, "mouth": 1, "fh": 1}),
    (8, {"upper_arm.L": 60, "forearm.L": 60, "hand.L": 0, "head": 14}, {"fh": 0, "mouth": 5}),
    (14, {"upper_arm.L": 140, "forearm.L": 20, "hand.L": 0, "head": 24}, {"mouth": 5}),
    (18, {"upper_arm.L": 146, "forearm.L": 16, "hand.L": 0, "head": 26}, {}),
    (22, {"upper_arm.L": 146, "forearm.L": 16, "hand.L": 0, "head": 24}, {"fh": 1, "mouth": 3}),
    (PULL - 4, {"upper_arm.L": 152, "forearm.L": 10, "hand.L": 0, "head": 26}, {}),
    (PULL, {"upper_arm.L": 92, "forearm.L": 70, "hand.L": 0, "head": 4}, {"mouth": 3}),
    (PULL + 3, {"upper_arm.L": 60, "forearm.L": 80, "hand.L": 0, "head": -4}, {"mouth": 3}),
    (END_T, {"upper_arm.L": 60, "forearm.L": 80, "hand.L": 0, "head": -4}, {})])
bpy.context.view_layer.update()
HF, HH = track(far, "hand.L", 0.8), track(far, "head", 0.45)
w2 = OB["W2"]
scene.frame_set(AT)
WL, WR = w2.location.copy(), -math.degrees(w2.rotation_euler.y)
BX, BTOP = WL.x - 0.15, 6.55


def cam_at(t):
    if t < T_CUT:
        return lerp_keys([(0, 61.6, 2.2, 5.2), (PULL - 2, 61.6, 2.5, 5.6), (PULL + 2, 61.6, 2.2, 5.0), (T_CUT, 61.6, 2.2, 4.9)], t)
    x, z, o = lerp_keys([(T_CUT, 50.4, 1.7, 8.4), (T_CUT + 6, 50.4, 1.7, 8.4), (T_CUT + 26, 50.3, 3.15, 12.2), (T_SP, 50.0, 3.2, 12.2), (T_D2 - 2, 50.3, 3.2, 12.0), (T_D2 + 2, 50.4, 3.25, 11.8), (T_FADE + 6, 50.6, 3.15, 11.6), (END_T, 51.2, 1.7, 7.4)], t)
    for t0, amp in ((T_D1, 0.14), (T_D2, 0.28)):
        k = t - t0
        if 0 <= k < 16:
            x += amp * (1 - k / 16) * (-1) ** t
            z += 0.4 * amp * (1 - k / 16) * (-1) ** (t // 2)
    return x, z, o


shoot(cam_at)

# ------------------------------------------------------------------ veils
me = bpy.data.meshes.new("veil")
me.from_pydata([(-40, 0, -14), (40, 0, -14), (40, 0, 14), (-40, 0, 14)], [], [(0, 1, 2, 3)])
take("shot_16.py", ("veil",))
DK = [(0, 0.35), (PULL, 0.5), (T_CUT, 0.15), (T_CUT + 24, 0.75), (T_D1 + 10, 0.6), (T_SP, 0.6), (T_D2, 0.9), (T_FADE, 0.7), (END_T, 0.05)]
veil("fx.veil", (0.020, 0.006, 0.05), 2.4, lambda t: 0.9 * lerp1(DK, t))
veil("fx.veil2", (0.05, 0.01, 0.12), -7.0, lambda t: 0.20 * lerp1(DK, t))

# ------------------------------------------------------------------ the rope of light, his eye, his hand's fire
rope = spr("fx.rope", "wave-wash", 1, 0.5, 0)
OB.remove(rope, do_unlink=True)
for n in range(16):
    o = soft(f"fx.rope{n}", "glow-smooth-violet", 0.34)
    sway = lambda t, n=n: 0.04 * math.sin(t * 0.5 + n * 0.7)  # noqa: E731
    anim_soft(o, lambda t, n=n, sway=sway: (HF[t].x + sway(t), -0.5, HF[t].z + 0.22 * n - 0.1, 0, (0.55, 1.5), 0 if t >= T_CUT else min(1, max(0, t - 8 - 0.5 * (15 - n)) / 3)))
for n in range(9):
    o = soft(f"fx.ropei{n}", f"rune-{'abcdef'[n % 6]}", 0.17)
    anim_soft(o, lambda t, n=n: (HF[t].x, -0.52, HF[t].z + 0.12 + 0.36 * n, 0, 1, 0 if t >= T_CUT else min(1, max(0, t - 12 - (8 - n)) / 3)))
scene.frame_set(F0 + 1)
emesh = next(o for o in far.children_recursive if ".eyes.angry" in o.name)
hb = far.pose.bones["head"]
b_ = emesh.evaluated_get(bpy.context.evaluated_depsgraph_get())
e_off = (far.matrix_world @ hb.matrix).inverted() @ (sum((b_.matrix_world @ v.co for v in b_.data.vertices), Vector()) / len(b_.data.vertices))
EY = {}
for t in range(0, END_T + 1):
    scene.frame_set(F0 + t)
    EY[t] = far.matrix_world @ hb.matrix @ e_off
o = soft("fx.eye", "glow-smooth-violet", 0.42)
anim_soft(o, lambda t: (EY[t].x + 0.05, -1.2, EY[t].z - 0.10, 0, 1 + 0.12 * math.sin(t * 0.6), 1 if t < T_CUT else 0))
o = soft("fx.eye2", "spark-violet", 0.16)
anim_soft(o, lambda t: (EY[t].x + 0.06, -1.21, EY[t].z - 0.10, 4 * t, 1, 1 if t < T_CUT else 0))
for n in range(8):
    ob = spr(f"fx.flame{n}", f"necro-flame{1 + n % 2}", 0.5 + 0.1 * (n % 3), 0.5, 0.02)
    x = 61.0 - 2.2 + 0.62 * n
    anim(ob, lambda t, x=x, n=n: (x, (0.9 if n % 2 else -0.6) - 0.01 * n, -0.2 + (0.25 if n % 2 else -0.2), 5 * math.sin((t - t % 2) * 0.5 + n), (lambda g: (g, g * (1 + 0.2 * math.sin((t - t % 2) * 0.8 + n))))(0.8 if t < T_CUT else 0.001)))

# ------------------------------------------------------------------ W2
gk, gdone = poser(w2, "goblin", "W2_17")
GST = ((16, -18, 0), (-16, -14, 14))
SIT = ((84, -60, 10), (70, -70, 10))


def gp(t, near, far_, spine=0, head=0, legs=SIT, ear=0, **f):
    gk(max(1, t), (*near, *legs[0]), (*far_, *legs[1]), spine=spine, neck=0, head=head, **{"ear.R": ear, "ear.L": ear}, props=face(f))


for n, t in enumerate(range(1, T_CUT + 12, 5)):
    gp(t, (120, 80 + 8 * (n % 2), 0), (30, 40, 0), -44 + 4 * (n % 2), 6 - 14 * (n % 2), ear=-24 + 10 * (n % 2), eyes=1 if n % 2 else 2, brows=2, mouth=4 if n % 2 else 3, nh=0, fh=0)
gp(T_CUT + 16, (80, 60, 0), (30, 40, 0), -30, 20, ear=10, eyes=0, brows=2, mouth=4)                       # a shadow on him
gp(T_CUT + 24, (80, 60, 0), (50, 60, 0), -20, 44, ear=-30, eyes=3, brows=2, mouth=4)                      # looks up
gp(T_D1 - 4, (100, 90, 0), (90, 90, 0), -24, 40, ear=-40, eyes=3, mouth=3)
for n, t in enumerate(range(T_D1, T_D1 + 14, 2)):                                                         # it tolls: he rattles
    gp(t, (110, 120, 0), (110, 120, 0), -30 + 8 * (n % 2), 20 - 18 * (n % 2), ear=40 - 60 * (n % 2), eyes=2, brows=2, mouth=3)
gp(T_D1 + 15, (60, 80, 0), (60, 80, 0), -24, 10, ear=0, eyes=0, brows=0, mouth=4)                         # ... feels himself: whole
gp(T_SP - 2, (40, 80, 0), (40, 80, 0), -14, 16, ear=14, eyes=1, brows=1, mouth=1)                         # grins up at it
gp(T_GO + 2, (110, 60, 0), (40, 80, 0), -14, 30, ear=20, eyes=1, brows=1, mouth=2)                        # laughs
gp(T_GO + 7, (110, 70, 0), (40, 80, 0), -8, 36, ear=0, mouth=1)
gp(T_D2 - 8, (100, 60, 0), (60, 80, 0), -16, 40, ear=-30, eyes=3, brows=2, mouth=4)                       # the runes blaze
for n, t in enumerate(range(T_D2, T_D2 + 10, 2)):
    gp(t, (120, 110, 0), (120, 110, 0), -10 + 14 * (n % 2), 34 - 20 * (n % 2), ear=44 - 70 * (n % 2), eyes=3, brows=2, mouth=2)
gp(T_D2 + 10, (40, 10, 0), (30, 10, 0), 12, 50, ear=30, eyes=3, brows=2, mouth=2)                         # the soul goes: arched back, arms hanging
gp(T_D2 + 24, (30, 10, 0), (20, 10, 0), 16, 54, ear=30, eyes=3, mouth=4)
gp(T_D2 + 30, (20, 10, 0), (10, 10, 0), 6, 30, ear=-30, eyes=2, brows=0, mouth=4)
gp(T_D2 + 36, (100, 10, 0), (110, 10, 0), 4, 10, ((70, -30, 10), (50, -60, 10)), ear=-30)                 # drops
gp(T_D2 + 42, (96, 4, 0), (100, 4, 0), 2, 4, ((74, -14, 0), (60, -30, 0)), ear=-34, mouth=4)
gdone(0, END_T)
T_FALL = T_D2 + 31


def w2_at(t):
    if t < T_D2 + 4:
        return (WL.x, WL.y, WL.z, WR)
    lift = 0.35 * smooth((t - T_D2 - 4) / 14) if t < T_FALL else 0
    if t < T_FALL:
        return (WL.x, WL.y, WL.z + lift, WR)
    u = min((t - T_FALL) / 6, 1)
    return (WL.x + 0.1 * u, WL.y, WL.z + 0.35 * (1 - u) + 0.34 * u, WR + (-78 - WR) * u * u)


place(w2, w2_at)
HW = track(w2, "head", 0.6)
for n, name in enumerate(("W6", "W3")):
    at = OB[name].location.copy()
    layer(OB[name], "goblin", f"{name}_17", [(1, {"head": -20, "spine": -2}, {"eyes": 3, "brows": 2, "mouth": 3}), (T_CUT + 20 + 2 * n, {"head": 30, "spine": 4}, {"eyes": 3, "mouth": 4}),
                                              (T_D1, {"head": 10, "spine": 16}, {"eyes": 2, "mouth": 3}), (T_D1 + 16, {"head": -10, "spine": 0}, {"eyes": 0, "brows": 0, "mouth": 4}), (T_SP, {"head": 4, "spine": 6}, {"eyes": 1, "brows": 1, "mouth": 1}),
                                              (T_GO + 4, {"head": 14, "spine": 10}, {"mouth": 2}), (T_D2 - 6, {"head": 26, "spine": 6}, {"eyes": 3, "brows": 2, "mouth": 4}), (T_D2, {"head": 20, "spine": 22}, {"eyes": 2, "mouth": 2}),
                                              (T_D2 + 12, {"head": 10, "spine": 16}, {"eyes": 3, "mouth": 2}), (T_FALL + 8, {"head": -22, "spine": 10}, {"mouth": 4}), (END_T - 10, {"head": -16, "spine": 14}, {"mouth": 3})])
    place(OB[name], lambda t, at=at, n=n: (at.x + (0.5 + 0.25 * n) * smooth(max(0, t - T_D2) / 14), at.y, at.z + 0.22 * math.sin(min(max(t - T_D2, 0) / 8, 1) * math.pi)))
OB.remove(OB["W6.sword"], do_unlink=True)
sword("W6.sword", OB["W6"], lambda t: lerp1([(0, 112), (T_CUT + 12, 120), (T_CUT + 24, 195), (T_FADE + 10, 195), (END_T, 150)], t) + (6 * (-1) ** (t // 2) if T_D2 < t < T_D2 + 40 else 0))

# ------------------------------------------------------------------ Hilda: the spark; Kramus looks up
hil = OB["Hilda_side.rig"]
hk, hdone = poser(hil, "hilda", "hilda_17")
W14, THRUST = ((20, -14, -4), (-20, -10, 18)), ((34, -42, 10), (-30, -8, 10))


def hp(t, near, far_, spine=0, head=0, sling=0.0, legs=W14, **f):
    hk(max(1, t), (*near, *legs[0]), (*far_, *legs[1]), spine=spine, neck=0, head=head, sling=sling - (spine + sum(near)), props=[("hand.R", "sling", 1), *face(f)])


hp(1, (40, 30, 0), (20, 60, 0), -4, 8, eyes=1, brows=1, mouth=1, nh=1, fh=0)
hp(T_CUT + 22, (40, 30, 0), (40, 60, 0), 8, 18, eyes=3, brows=0, mouth=4)
hp(T_D1, (40, 50, 0), (90, 90, 0), -6, 4, eyes=2, brows=2, mouth=3)
hp(T_D1 + 16, (40, 30, 0), (30, 60, 0), 4, 14, eyes=0, brows=2, mouth=4)
hp(T_SP - 4, (40, 30, 0), (-30, 60, 0), 8, 10, eyes=4, brows=4, mouth=5)
hp(T_SP, (40, 30, 0), (-60, 40, 0), 12, 14, mouth=3)
hp(T_GO, (40, 30, 0), (130, 6, 0), -14, 18, legs=THRUST, mouth=2)
hp(T_GO + 6, (40, 30, 0), (124, 10, 0), -12, 18, legs=THRUST, mouth=1)
hp(T_D2, (40, 30, 0), (60, 80, 0), 8, 14, eyes=3, brows=0, mouth=4)
hp(T_FALL + 6, (40, 30, 0), (40, 80, 0), 2, 0, eyes=3, brows=2, mouth=3)
hp(END_T - 10, (40, 30, 0), (40, 70, 0), 0, 4, eyes=0, brows=0, mouth=5)
hdone(0, END_T)
HIH = track(hil, "hand.L", 0.8)
hilda_wound(hil)
# Kramus: behind his boulder since shot 18, off to the left
sp = soft("fx.gold", "glow-smooth", 1.1)
spk = spr("fx.goldsp", "spark", 0.5)
S0, S3 = HIH[T_GO], Vector((BX, 0, BTOP - 1.9))
S1 = Vector((48.8, 0, 6.0))
T_IN = T_GO + 12


def gold(t):
    if t < T_SP or t > T_IN:
        return None
    if t < T_GO:
        return HIH[t]
    u = (t - T_GO) / (T_IN - T_GO)
    return S0 * (1 - u) ** 2 + S1 * 2 * u * (1 - u) + S3 * u * u


anim_soft(sp, lambda t: (lambda p: (0, 0, -90, 0, 1, 0) if p is None else (p.x, -2.0, p.z, 0, 0.8 + 0.15 * math.sin(t), 1))(gold(t)))
anim(spk, lambda t: (lambda p: (0, 0, -90, 0, 0) if p is None else (p.x, -2.01, p.z, 14 * t, 1 + 0.2 * math.sin(t * 1.3)))(gold(t)))
for n in range(14):
    t0 = T_GO + n
    p = gold(min(t0, T_IN))
    ob = spr(f"fx.gt{n}", "spark", 0.20)
    anim(ob, lambda t, t0=t0, p=p, n=n: (p.x, -1.99 + 0.002 * n, p.z - 0.012 * (t - t0), 8 * t, max(0, 1 - (t - t0) / 14) if t >= t0 else 0))

# ------------------------------------------------------------------ the bell
W_, Y = 2.55, -1.9
H_ = W_ * 2321 / 1592
T_DOWN = T_CUT + 12
SWING = []


def swing(t):
    a = 0
    for t0, amp, per in ((T_D1 - 10, 14, 22), (T_D2 - 14, 30, 24)):
        k = t - t0
        if k >= 0:
            a += amp * math.sin(2 * math.pi * k / per) * min(1, k / 8) * math.exp(-max(0, k - 14) / 26) * (1 if t < T_D2 - 14 or t0 > T_D1 else max(0, 1 - (t - T_D2 + 14) / 6))
    return a


def bell_z(t):
    return BTOP + 4.2 * (1 - smooth(min(max(t - T_DOWN, 0) / 16, 1))) ** 1.0 + (0.10 * math.sin((t - T_DOWN - 16) * 0.5) * math.exp(-(t - T_DOWN - 16) / 8) if t > T_DOWN + 16 else 0)


def bell_al(t):
    return min(1, max(0, t - T_DOWN) / 10) * (1 if t < T_FADE else max(0, 1 - (t - T_FADE) / 14))


bl = soft("fx.bell", "bell", W_, 0.5, 0.965)
anim_soft(bl, lambda t: (BX, Y, bell_z(t), swing(t), 1, bell_al(t)))
SHINE = [(0, 0), (T_DOWN + 14, 0), (T_DOWN + 24, 0.9), (T_D1 - 2, 0.8), (T_D1, 1.0), (T_D1 + 14, 0.35), (T_IN, 0.35), (T_IN + 3, 1.0), (T_FADE, 1.0), (END_T, 1.0)]
for m_ in range(2):
    ru = soft(f"fx.bellrunes{m_}", "bell-runes", W_, 0.5, 0.965)
    anim_soft(ru, lambda t, m_=m_: (BX, Y - 0.01 - 0.005 * m_, bell_z(t), swing(t), 1, bell_al(t) * lerp1(SHINE, t) * (1 if m_ == 0 else (0.6 + 0.4 * math.sin(t * 0.5)) * (1 if t > T_IN else 0.3))))
hl = soft("fx.bellhalo", "glow-smooth-violet", 7.5)
anim_soft(hl, lambda t: (BX, 2.0, BTOP - 1.9, 0, 0.75 + 0.05 * math.sin(t * 0.4) + (0.35 * max(0, 1 - abs(t - T_D2 - 2) / 10)), lerp1([(0, 0), (T_CUT + 6, 0), (T_DOWN + 8, 0.9), (T_FADE, 1), (T_FADE + 14, 0), (END_T, 0)], t)))
gh = soft("fx.bellgold", "glow-smooth", 5.5)
anim_soft(gh, lambda t: (BX, Y + 0.05, BTOP - 1.9, 0, 0.7 + 0.04 * (t - T_IN), max(0, 1 - (t - T_IN) / 16) if t >= T_IN else 0))
# the runes fly out round it, one by one, as it comes down
for n in range(8):
    o = soft(f"fx.br{n}", f"rune-{'abcdef'[n % 6]}", 0.46)
    t0 = T_DOWN + 16 + 2 * n

    def fn(t, n=n, t0=t0):
        a = 2 * math.pi * n / 8 + 0.04 * t
        s = math.sin(a)
        return (BX + 2.25 * math.cos(a), Y - 0.3 if s < 0 else 1.9, BTOP - 2.0 + 0.55 * s, 0, 1 - 0.25 * s, bell_al(t) * min(1, max(0, t - t0) / 3) * (1 if s < 0 else 0.6))
    anim_soft(o, fn)
CB = Vector((BX, 0, BTOP - 2.6))
for j, (t0, cnt, g, al) in enumerate(((T_D1, 3, 0.20, 0.75), (T_D2, 6, 0.30, 1.0))):
    for m_ in range(cnt):
        o = soft(f"fx.dong{j}{m_}", "ring-violet", 2.4)
        a0 = t0 + 4 * m_
        anim_soft(o, lambda t, a0=a0, g=g, al=al, m_=m_: (CB.x, Y - 0.1 - 0.01 * m_, CB.z, 0, 0.4 + g * max(0, t - a0), al * max(0, 1 - (t - a0) / 18) if t >= a0 else 0))
    o = soft(f"fx.dray{j}", "rays-violet", 7.0)
    anim_soft(o, lambda t, t0=t0, al=al: (CB.x, 1.95, CB.z, 3 * t, 0.6 + 0.07 * max(0, t - t0), al * max(0, 1 - (t - t0) / 14) if t >= t0 else 0))
# ------------------------------------------------------------------ the soul: out of his mouth, up into the bell; a skull over his face at the stroke
sk = soft("fx.skull", "necro-skull", 1.0)
anim_soft(sk, lambda t: (HW[min(t, T_D2 + 12)].x, -1.5, HW[min(t, T_D2 + 12)].z + 0.15 + 0.03 * max(0, t - T_D2), 6 * math.sin(t), 0.9 + 0.05 * max(0, t - T_D2), max(0, 1 - (t - T_D2) / 14) if t >= T_D2 else 0))
so = soft("fx.soul", "necro-soul", 0.85, 0.5, 0.0)


def soul(t):
    k = t - T_D2 - 6
    if k < 0 or t > T_FALL + 2:
        return (0, 0, -90, 0, 1, 0)
    u = smooth(min(k / 26, 1))
    p0 = HW[T_D2 + 8]
    return (p0.x + (CB.x - p0.x) * u + 0.18 * math.sin(k * 0.5), -1.6, p0.z - 0.2 + (CB.z - p0.z - 0.5) * u, 10 * math.sin(k * 0.5), (0.9 - 0.4 * u, (0.3 + 1.0 * min(k / 8, 1)) * (1 - 0.6 * u)), 0.95)


anim_soft(so, soul)
drops("fx.mote", "spark-violet", 30, 3, T_D2 + 4, 0.9, lambda n, t: HW[T_D2 + 8] + Vector((random.Random(n).uniform(-0.4, 0.4), 0, random.Random(n + 9).uniform(-0.8, 0.3))), (-0.012, 0.012), (0.05, 0.10), g=-0.001, size=(0.10, 0.22), life=22, y=-1.65, spin=9)
for n in range(8):             # the bell goes up in smoke
    o = soft(f"fx.smoke{n}", f"necro-wisp{1 + n % 2}", 0.9)
    x = BX - 1.2 + 0.34 * n
    anim_soft(o, lambda t, x=x, n=n: (x + 0.15 * math.sin(t * 0.2 + n), Y - 0.2 - 0.01 * n, BTOP - 3.2 + 0.35 * (n % 3) + 0.07 * max(0, t - T_FADE), 8 * math.sin(t * 0.2 + n), 1 + 0.02 * max(0, t - T_FADE),
                                      min(1, max(0, t - T_FADE + 4) / 6) * max(0, 1 - max(0, t - T_FADE - 4) / 20)))
save()
