"""Shot 18, side view: Kramus breaks away. Spear levelled at W6 and W3 he backs off, step by step, keeping them off its point; Hilda covers him.
An arrow sticks where he stood; he ducks behind a boulder; a second arrow breaks on it; his eye and the spear's point come up over the top.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/shot_18.py   -> shot-18.blend
    ./render_r2.sh 18                                                                  -> render/shot-18.mp4
"""
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
NAME, SRC, AT, F0, END_T = "Shot 18", "shot-14b.blend", 3058, 3058, 132
exec(compile((HERE / "r2.py").read_text(), "r2.py", "exec"))
drop("fx.", "far.group", "FarReacher", "h.")
T_GO, T_AR1, T_HIDE, T_AR2, T_PEEK = 16, 42, 72, 92, 104
kra = OB["Kramus_side.rig"]
rides = kramus_rides(kra)
K0 = kra.location.copy()
ROCKX = 38.9
rock = spr("k18.rock", "archers-rock", 5.4, 0.5, 0.0)
rock.location = (ROCKX, -0.9, -0.95)
print("ROCK", rock.dimensions)
RH = rock.dimensions.z
spear = kra.pose.bones["spear"]
kk, kdone = poser(kra, "kramus", "kramus_18")
BACK = (((30, -40, 10), (-26, -20, 20)), ((-22, -20, 20), (34, -44, 10)))
kpose(1, TIRED, (40, 60, 0), 0, 4, 1, KNEEL, eyes=0, brows=0, mouth=4, nh=2, fh=0)
kpose(8, TIRED, (20, 60, 0), -4, -2, 1, KNEEL, eyes=2, brows=2, mouth=5)                               # enough
kpose(T_GO, TIRED, (50, 60, 0), -8, 8, -8, KNEEL, eyes=4, brows=3, mouth=3, fh=1)
for n, t in enumerate(range(T_GO + 4, T_HIDE - 4, 5)):                                                  # back, step by step, the spear tipped at them
    kpose(t, TIRED, (50 + 8 * (n % 2), 60, 0), -10 + 5 * (n % 2), 8 - 4 * (n % 2), -16 + 6 * (n % 2), BACK[n % 2], eyes=3 if t in range(T_AR1 - 1, T_AR1 + 8) else 4, brows=2 if t in range(T_AR1 - 1, T_AR1 + 8) else 3,
          mouth=2 if t in range(T_AR1 - 1, T_AR1 + 8) else 3)
kpose(T_HIDE, TIRED, (60, 80, 0), -26, 10, -4, KNEEL, eyes=3, brows=2, mouth=3)                         # ducks
kpose(T_HIDE + 6, TIRED, (90, 90, 0), -34, -6, 0, ((60, -100, 34), (50, -100, 44)), eyes=2, mouth=3)
kpose(T_AR2 + 1, TIRED, (100, 100, 0), -40, -14, 2, ((64, -108, 38), (54, -108, 48)), eyes=2, brows=2, mouth=3)   # thock!
kpose(T_PEEK, TIRED, (60, 90, 0), -24, 6, 0, ((50, -84, 30), (40, -84, 40)), eyes=3, brows=2, mouth=5)            # peeps over
kpose(T_PEEK + 8, TIRED, (50, 80, 0), -16, 14, 0, ((46, -80, 30), (36, -80, 40)), eyes=0, brows=3, mouth=5)
kpose(END_T - 6, TIRED, (50, 80, 0), -14, 12, 0, ((46, -80, 30), (36, -80, 40)), eyes=4, brows=3, mouth=1)
kdone(0, END_T)
XE = ROCKX - 1.3


def k_at(t):
    u = smooth(min(max(t - T_GO, 0) / (T_HIDE - T_GO), 1))
    hop = 0.09 * abs(math.sin((t - T_GO) * math.pi / 5)) if T_GO < t < T_HIDE else 0
    return (K0.x + (XE - K0.x) * u, K0.y - 0.9 * u + (0.0), K0.z - 0.78 * u + hop - lerp1([(0, 0), (T_HIDE - 2, 0), (T_HIDE + 7, 0.95), (T_AR2 + 6, 1.0), (T_PEEK, 0.35), (END_T, 0.25)], t))


place(kra, k_at)
rides()
# ------------------------------------------------------------------ Hilda: between him and them, sling swinging
hil = OB["Hilda_side.rig"]
hk, hdone = poser(hil, "hilda", "hilda_18")
W14 = ((20, -14, -4), (-20, -10, 18))


def hp(t, near, far_, spine=0, head=0, sling=0.0, legs=W14, **f):
    hk(max(1, t), (*near, *legs[0]), (*far_, *legs[1]), spine=spine, neck=0, head=head, sling=sling - (spine + sum(near)), props=[("hand.R", "sling", 1), *face(f)])


hp(1, (40, 30, 0), (40, 70, 0), 0, 4, eyes=0, brows=0, mouth=5, nh=1, fh=0)
hp(10, (40, 30, 0), (60, 60, 0), -4, 8, eyes=4, brows=4, mouth=2)
for i in range(0, 60):
    hp(16 + i, (110 + 6 * math.sin(i * 0.6), 12, 0), (40, 60, 0), 4, 6, sling=135 - 24 * i, mouth=3 if i % 20 < 12 else 5)
hp(80, (60, 30, 0), (40, 60, 0), -4, 8, sling=20)
hp(88, (44, 40, 0), (40, 60, 0), -8, 8, sling=0, mouth=5)
hp(T_PEEK, (44, 44, 0), (40, 60, 0), -10, 10, sling=6, eyes=4, brows=4, mouth=3)
hp(END_T - 8, (48, 44, 0), (40, 60, 0), -10, 8, sling=-4)
hdone(0, END_T)
H0 = hil.location.copy()
place(hil, lambda t: tuple(H0))
hilda_wound(hil)
# ------------------------------------------------------------------ the goblins come on a step, and check
for n, name in enumerate(("W6", "W3")):
    at = OB[name].location.copy()
    layer(OB[name], "goblin", f"{name}_18", [(1, {"head": -16, "spine": 12}, {"eyes": 3, "brows": 2, "mouth": 3}), (14, {"head": 4, "spine": 0}, {"eyes": 0, "brows": 2, "mouth": 4}), (24 + 2 * n, {"head": 8, "spine": -8}, {"eyes": 4, "brows": 4, "mouth": 3})]
          + [(t, {"head": 10 if (k + n) % 2 else 0, "spine": -12 if (k + n) % 2 else -4}, {"mouth": (2, 3, 1)[(k + n) % 3]}) for k, t in enumerate(range(32, END_T, 7))])
    place(OB[name], lambda t, at=at, n=n: (at.x - 1.0 * smooth(max(0, t - 30 - 6 * n) / 40), at.y, at.z + 0.10 * abs(math.sin((t - t % 2 + 4 * n) * 0.3)) * (1 if 28 < t < 80 else 0.4)))
OB.remove(OB["W6.sword"], do_unlink=True)
sword("W6.sword", OB["W6"], lambda t: lerp1([(0, 150), (24, 120), (END_T, 105)], t))
# ------------------------------------------------------------------ the archers' arrows, from off on the right
aim = bpy.data.images.load(str(ASSETS / "zug-arrow.png"), check_existing=True)
print("ARROW", aim.size[:])


def arrow(name, t0, hit, deg, stuck):
    ob = spr(name, "zug-arrow", 1.8, 1.0, 0.5)         # its point at the pivot, flying to image right: turned to fly left
    d = Vector((math.cos(math.radians(deg)), 0, math.sin(math.radians(deg))))

    def fn(t):
        k = t - t0
        if k < 0:
            p = hit - d * (1.6 * -k)
            return (p.x, -1.4, p.z, deg, (1, -1)) if k > -12 else (0, 0, -90, 0, 0)
        if stuck:
            return (hit.x, -1.4, hit.z, deg + 8 * math.exp(-k / 4) * (-1) ** k, (1, -1))
        return (hit.x + 0.07 * k, -1.4, max(hit.z + 0.16 * k - 0.018 * k * k, -0.3), deg - 30 * min(k, 14), (0.62, -1))
    anim(ob, fn)


A1 = Vector((k_at(T_AR1)[0] + 2.6, 0, 0.30))
arrow("fx.arrow1", T_AR1, A1, 207, True)
A2 = Vector((ROCKX + 1.9, 0, RH * 0.5 - 0.95))
arrow("fx.arrow2", T_AR2, A2, 196, False)
flash("fx.hit2", "fx-burst", 0.8, A2, 0, T_AR2, (0.8, 1.2, 1.0, 0.6, 0.3), -1.5)
drops("fx.chip", ["fx-pebble1", "fx-pebble2"], 14, 3, T_AR2, 0, A2, (0.0, 0.14), (0.02, 0.15), g=0.013, size=(0.06, 0.13), life=16, y=-1.5, spin=24)
drops("fx.peb1", ["fx-pebble1", "fx-pebble2"], 10, 5, T_AR1, 0, A1, (-0.08, 0.08), (0.04, 0.12), g=0.013, size=(0.06, 0.12), life=14, y=-1.5, spin=24)
drops("fx.peb", ["fx-pebble1", "fx-pebble2"], 18, 8, T_GO + 4, 3, lambda n, t: Vector((k_at(min(t, END_T))[0] + 1.0, 0, k_at(min(t, END_T))[2])), (-0.06, 0.06), (0.03, 0.08), g=0.011, size=(0.06, 0.12), life=10, y=0.0, spin=24)
drops("fx.sweat", ["fx-sweat1", "fx-sweat2"], 12, 6, T_GO, 6, lambda n, t: Vector((k_at(min(t, END_T))[0] + 1.5, 0, k_at(min(t, END_T))[2] + 2.6)), (0.0, 0.06), (0.03, 0.07), g=0.007, size=(0.10, 0.17), life=13, y=-1.2)


def cam_at(t):
    x, z, o = lerp_keys([(0, 48.2, 2.2, 13.2), (T_GO, 47.6, 2.1, 13.0), (T_HIDE - 6, 43.4, 1.9, 12.0), (T_HIDE + 8, 41.2, 1.8, 9.4), (T_PEEK, 40.2, 1.6, 8.0), (END_T, 39.8, 1.55, 7.2)], t)
    k = t - T_AR2
    s = 0.07 * (1 - k / 8) * (-1) ** t if 0 <= k < 8 else 0
    return x + s, z + s * 0.5, o


shoot(cam_at)
save()
