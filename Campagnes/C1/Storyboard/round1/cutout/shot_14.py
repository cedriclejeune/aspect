"""Shot 14, side view: Hilda hooks the pan back on her pack, loads her sling with a stone off it, whirls it and lets fly: it cracks into W2's
forehead; his beanie jumps, he goes over on his back, sits up seeing stars, hurt.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/shot_14.py   -> shot-14.blend
    ./render_r2.sh 14                                                                  -> render/shot-14.mp4
"""
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
NAME, SRC, AT, F0, END_T = "Shot 14", "shot-11.blend", 1938, 2192, 124
exec(compile((HERE / "r2.py").read_text(), "r2.py", "exec"))
drop("fx.", "sea.", "Zug", "far.group", "pan", "W5", "W1")
for ob in list(OB):            # Far Reacher and his goblin: elsewhere
    if ob.name.startswith(("FarReacher", "B.sword", "f.")) or ob.name == "B":
        for c in [ob, *ob.children_recursive]:
            c.hide_render = True
T_HOOK, T_STONE, T_WHIRL, WHIRL_N = 8, 18, 36, 22
T_REL = T_WHIRL + WHIRL_N
T_HIT = T_REL + 6
kra = OB["Kramus_side.rig"]
rides = kramus_rides(kra)
spear = kra.pose.bones["spear"]
kk, kdone = poser(kra, "kramus", "kramus_14")
for n, t in enumerate(range(1, T_HIT, 9)):
    kpose(t, TIRED, (30, 50, 0), 0 + 2 * (n % 2), 6 - 3 * (n % 2), 1, KNEEL, eyes=0, brows=3, mouth=5, nh=2, fh=0)
kpose(T_HIT + 2, TIRED, (30, 50, 0), 2, 8, 0, KNEEL, eyes=3, brows=0, mouth=4)
for n, t in enumerate(range(T_HIT + 10, END_T, 5)):
    kpose(t, TIRED, (90 + 14 * (n % 2), 60, 0), 2, 8 - 4 * (n % 2), 0, KNEEL, eyes=4, brows=3, mouth=2 if n % 2 else 1, fh=1)      # ha!
kdone(0, END_T)
rides()
# ------------------------------------------------------------------ Hilda
hil = OB["Hilda_side.rig"]
pm = OB["hilda_side.pan"]
pm.hide_render = pm.hide_viewport = False
hk, hdone = poser(hil, "hilda", "hilda_14")
W14, THRUST = ((20, -14, -4), (-20, -10, 18)), ((34, -42, 10), (-30, -8, 10))


def hp(t, near, far, spine=0, head=0, sling=0.0, legs=W14, on=1, neck=0, **f):
    hk(max(1, t), (*near, *legs[0]), (*far, *legs[1]), spine=spine, neck=neck, head=head, sling=sling - (spine + sum(near)), props=[("hand.R", "sling", on), *face(f)])


hp(1, (44, 60, 0), (40, 60, 0), -8, 8, on=0, eyes=4, brows=4, mouth=3, nh=1, fh=0)
hp(T_HOOK - 4, (-40, -20, 0), (40, 60, 0), 4, 6, on=0)                     # pan back on its hook
hp(T_HOOK, (-60, 40, 0), (40, 60, 0), 6, 2, on=0)
hp(T_HOOK + 5, (20, 60, 0), (30, 60, 0), -2, 4, sling=-10, on=1)           # the sling out
hp(T_STONE - 2, (30, 70, 0), (-70, -10, 0), 4, 4)
hp(T_STONE + 2, (38, 75, 0), (-150, -40, 0), 8, 8)                         # a stone off the pack
hp(T_STONE + 6, (44, 70, 0), (-160, -30, 0), 6, 6)
hp(T_STONE + 9, (46, 70, 0), (20, 90, 0), -4, -4)
hp(T_STONE + 12, (46, 72, 0), (36, 70, 0), -6, -8)
hp(T_WHIRL - 4, (70, 60, 0), (30, 60, 0), -2, 2, sling=-30, mouth=5)
for i in range(WHIRL_N + 1):
    turn = 360 * 3 * i / WHIRL_N
    wob = 8 * math.sin(math.radians(turn))
    hp(T_WHIRL + i, (126 + wob, 8, 0), (30 - wob, 50, 0), 6 + wob / 3, 2, sling=180 - 45 - turn, mouth=3)
hp(T_REL + 1, (120, 10, 0), (-20, 40, 0), -16, 8, sling=110, legs=THRUST, mouth=2)
hp(T_REL + 3, (75, 8, 0), (-45, 30, 0), -26, 14, sling=85, legs=THRUST, neck=6)
hp(T_REL + 6, (45, 20, 0), (-35, 40, 0), -24, 14, sling=25, legs=THRUST, neck=6)
hp(T_REL + 9, (42, 24, 0), (-30, 40, 0), -20, 12, sling=-12, legs=THRUST, neck=6)
hp(T_REL + 14, (42, 24, 0), (-30, 40, 0), -10, 10, sling=0, eyes=1, brows=1, mouth=1)
for n, t in enumerate(range(T_REL + 22, END_T, 7)):
    hp(t, (40, 30 + 8 * (n % 2), 0), (20, 60, 0), -4 + 3 * (n % 2), 8 - 4 * (n % 2), sling=14 * (-1) ** n)
hdone(0, END_T)
HX = hil.location.copy()
place(hil, lambda t: tuple(HX))
scene.frame_set(F0 + T_REL)
P0 = hil.matrix_world @ hil.pose.bones["sling"].tail
P0 = Vector((P0.x, 0, P0.z))

# ------------------------------------------------------------------ the goblins
GST, GLU = ((16, -18, 0), (-16, -14, 14)), ((46, -40, 0), (-36, -10, 26))
w2 = OB["W2"]
W0 = w2.location.copy()
gk, gdone = poser(w2, "goblin", "W2_14")


def gp(t, near, far_, spine=0, head=0, legs=GST, ear=0, **f):
    gk(max(1, t), (*near, *legs[0]), (*far_, *legs[1]), spine=spine, neck=0, head=head, **{"ear.R": ear, "ear.L": ear}, props=face(f))


for n, t in enumerate(range(1, T_REL - 4, 6)):
    gp(t, (90 + 20 * (n % 2), 50, -20), (40, 60, 0), 4 - 8 * (n % 2), 8 - 6 * (n % 2), GST, ear=12 - 20 * (n % 2), eyes=4, brows=4, mouth=(2, 1)[n % 2], nh=4, fh=1)
gp(T_REL, (80, 60, -20), (40, 60, 0), -10, 10, GLU, eyes=3, brows=2, mouth=4)
gp(T_HIT, (110, 30, 0), (90, 30, 0), 34, 40, ((30, -10, 10), (10, -20, 10)), ear=40, eyes=2, brows=2, mouth=2, nh=0, fh=0)
gp(T_HIT + 5, (130, 20, 0), (120, 20, 0), 30, 30, ((60, -40, 10), (40, -50, 10)), ear=40, mouth=2)
gp(T_HIT + 12, (120, 10, 0), (100, 10, 0), 4, 10, ((70, -30, 10), (50, -60, 10)), ear=20, mouth=3)      # flat on his back
gp(T_HIT + 22, (120, 10, 0), (100, 10, 0), 4, 6, ((70, -30, 10), (50, -60, 10)), eyes=2, mouth=4)
gp(T_HIT + 30, (60, 60, 0), (40, 40, 0), -40, -4, ((84, -60, 10), (70, -70, 10)), ear=-20, eyes=0, brows=2, mouth=3)    # sits up
for n, t in enumerate(range(T_HIT + 34, END_T, 5)):
    gp(t, (120, 80 + 8 * (n % 2), 0), (30, 40, 0), -44 + 4 * (n % 2), 6 - 14 * (n % 2), ((84, -60, 10), (70, -70, 10)), ear=-24 + 10 * (n % 2), eyes=1 if n % 2 else 2, mouth=4 if n % 2 else 3)
gdone(0, END_T)


def w2_at(t):
    k = t - T_HIT
    if k < 0:
        return (W0.x, W0.y, W0.z + 0.06 * abs(math.sin((t - t % 2) * 0.26)), 0)
    u = min(k / 10, 1)
    x = W0.x + 0.5 * u
    z = W0.z + 0.55 * math.sin(u * math.pi) * (1 - 0.2 * u) + 0.10 * u
    d = -78 * smooth(u)
    if k > 24:
        v = smooth((k - 24) / 8)
        d = -78 + 62 * v
        z = W0.z + 0.10 - 0.34 * v
    return (x, W0.y, z, d)


place(w2, w2_at)
for n, name in enumerate(("W6", "W3")):
    at = OB[name].location.copy()
    layer(OB[name], "goblin", f"{name}_14", [(t, {"head": 10 if (k + n) % 2 else -2, "spine": -4 if (k + n) % 2 else 4}, {"eyes": 4, "brows": 4, "mouth": (2, 3, 1)[(k + n) % 3]}) for k, t in enumerate(range(1, T_HIT - 2, 7))]
          + [(T_HIT + 2 + 2 * n, {"head": -14, "spine": 10}, {"eyes": 3, "brows": 2, "mouth": 4}), (T_HIT + 14, {"head": -24, "spine": 4}, {"mouth": 4}), (T_HIT + 24, {"head": -20, "spine": -2}, {"mouth": 3})])
    place(OB[name], lambda t, at=at, n=n: (at.x + 0.3 * smooth(max(0, t - T_HIT) / 10), at.y, at.z + 0.08 * abs(math.sin((t - t % 2 + 5 * n) * 0.26)) * (t < T_HIT)
                                           + (0.18 * math.sin(min(max(t - T_HIT - n, 0) / 7, 1) * math.pi))))
for n in ("W2.sword", "W6.sword"):
    OB.remove(OB[n], do_unlink=True)
sword("W6.sword", OB["W6"], lambda t: 100 + (8 * (-1) ** (t // 5) if t < T_HIT else 10))
WH = track(w2, "hand.R")
sw = spr("W2.sword", "sword", BLADE, 0.12, 0.5)
anim(sw, lambda t: (WH[t].x, W0.y - 0.1, WH[t].z, 110, 1) if t < T_HIT else
     (WH[T_HIT].x + 0.10 * min(t - T_HIT, 14), W0.y - 0.1, max(WH[T_HIT].z + 0.14 * (t - T_HIT) - 0.020 * (t - T_HIT) ** 2, 0.05), 110 - 38 * min(t - T_HIT, 14) + (0 if t - T_HIT < 14 else -10), 1))

# ------------------------------------------------------------------ the stone
scene.frame_set(F0 + T_HIT - 1)
hb = w2.pose.bones["head"]
P1 = (w2.matrix_world @ hb.head).lerp(w2.matrix_world @ hb.tail, 0.5) + Vector((-0.30, 0, 0.08))
P1.y = 0
st = spr("fx.stone", "fx-stone", 0.26)
AIM = math.degrees(math.atan2(P1.z - P0.z, P1.x - P0.x))


def stone(t):
    if t < T_REL or t > T_HIT + 12:
        return (0, 0, -90, 0, 0)
    if t <= T_HIT:
        p = P0.lerp(P1, (t - T_REL) / (T_HIT - T_REL))
        return (p.x, -1.6, p.z, 40 * t, 1)
    k = t - T_HIT
    return (P1.x - 0.07 * k, -1.6, P1.z + 0.17 * k - 0.018 * k * k, 40 * t, 1)


anim(st, stone)
flash("fx.burst", "fx-burst", 1.5, P1, 12, T_HIT, (0.7, 1.15, 1.1, 0.9, 0.6, 0.3), -1.7)
flash("fx.rays", "rays", 3.0, P1, 0, T_HIT, (0.5, 0.9, 1.1, 0.9, 0.5), -1.65, "BLENDED")
WHD = track(w2, "head", 0.8)
for n in range(4):              # stars round his head
    ob = spr(f"fx.star{n}", "spark", 0.24)
    anim(ob, lambda t, n=n: (WHD[t].x + 0.55 * math.cos(t * 0.28 + n * math.pi / 2), W0.y - 0.3 + 0.35 * -math.sin(t * 0.28 + n * math.pi / 2), WHD[t].z + 0.28 + 0.13 * math.sin(t * 0.28 + n * math.pi / 2), 6 * t,
                             1 if t > T_HIT + 28 else 0))
bump = spr("fx.bumpw", "blood-puddle2", 0.16)
anim(bump, lambda t: (WHD[t].x - 0.22, W0.y - 0.2, WHD[t].z - 0.12, 60, 1 if t > T_HIT else 0))
drops("fx.bl", ["blood-drop1", "blood-drop2"], 8, 2, T_HIT, 0, P1, (-0.03, 0.08), (0.02, 0.12), y=-1.6, size=(0.06, 0.12), life=16)
drops("fx.peb", ["fx-pebble1", "fx-pebble2"], 14, 5, T_HIT + 10, 0.2, Vector((W0.x + 1.6, 0, 0.0)), (-0.08, 0.08), (0.04, 0.11), g=0.011, size=(0.07, 0.14), life=12, y=-0.8, spin=24)


def cam_at(t):
    x, z, o = lerp_keys([(0, 48.0, 1.75, 9.0), (T_WHIRL - 6, 47.4, 1.75, 8.4), (T_REL - 2, 47.5, 1.8, 8.2), (T_HIT + 3, 50.0, 1.7, 8.0), (T_HIT + 24, 50.6, 1.5, 7.2), (END_T, 50.8, 1.45, 6.6)], t)
    k = t - T_HIT
    s = 0.12 * (1 - k / 8) * (-1) ** t if 0 <= k < 8 else 0
    return x + s, z + 0.5 * s, o


shoot(cam_at)
save()
