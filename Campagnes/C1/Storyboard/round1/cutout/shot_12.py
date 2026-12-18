"""Shot 12, close on Kramus' face: grey with pain, he pulls a red potion from his sash, bites the cork out, spits it, drinks it to the last drop;
the colour comes back, his eye goes wide, he bursts a belch and grins.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/shot_12.py   -> shot-12.blend
    ./render_r2.sh 12                                                                  -> render/shot-12.mp4
"""
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
NAME, SRC, AT, F0, END_T = "Shot 12", "shot-11.blend", 1938, 1938, 124
exec(compile((HERE / "r2.py").read_text(), "r2.py", "exec"))
drop("fx.", "sea.", "Zug", "W5", "W1")
for n in ("W2", "W6", "W3", "W2.sword", "W6.sword"):
    OB[n].hide_render = False
kra = OB["Kramus_side.rig"]
rides = kramus_rides(kra)
T_BOT, T_CORK, T_SPIT, T_DRINK, T_DONE, T_GLOW = 16, 30, 38, 46, 78, 80
KX0 = kra.location.copy()
place(kra, lambda t: tuple(KX0))
spear = kra.pose.bones["spear"]
kk, kdone = poser(kra, "kramus", "kramus_12")
FOLD = (64, 84, 0)
for n, t in enumerate(range(1, T_BOT - 3, 5)):
    kpose(t, TIRED, FOLD, -10 + 2 * (n % 2), -6 - 3 * (n % 2), 2, KNEEL, eyes=2, brows=2, mouth=4 if n % 2 else 3, nh=2, fh=0)
kpose(T_BOT, TIRED, (20, 60, 0), -8, -8, 2, KNEEL, eyes=0, brows=2, mouth=5, fh=1)                    # his hand goes to his sash
kpose(T_BOT + 6, TIRED, (70, 80, 0), -6, 2, 2, KNEEL, eyes=3, brows=0, mouth=5)                       # ah!
kpose(T_CORK, TIRED, (84, 92, 0), -8, -4, 2, KNEEL, eyes=0, brows=3, mouth=3)                         # teeth on the cork
kpose(T_CORK + 3, TIRED, (80, 86, 0), -4, 8, 2, KNEEL, eyes=2, mouth=3)
kpose(T_SPIT, TIRED, (66, 80, 0), -8, -4, 2, KNEEL, eyes=4, brows=3, mouth=0)                         # pop, spits it
kpose(T_SPIT + 3, TIRED, (66, 80, 0), -10, 2, 2, KNEEL, mouth=4)
kpose(T_DRINK, TIRED, (92, 96, 0), 0, 16, 1, KNEEL, eyes=2, brows=0, mouth=4)                         # head back
for n, t in enumerate(range(T_DRINK + 4, T_DONE, 5)):
    kpose(t, TIRED, (96 + 2 * (n % 2), 100, 0), 4 + 1 * (n % 2), 24 + 4 * (n % 2), 0, KNEEL, eyes=2, brows=0, mouth=4)
kpose(T_DONE, TIRED, (70, 80, 0), -2, 8, 1, KNEEL, eyes=2, brows=0, mouth=5)
kpose(T_DONE + 5, TIRED, (60, 70, 0), -4, 4, 2, KNEEL, eyes=3, brows=2, mouth=0)                      # it works in him
for n, t in enumerate(range(T_DONE + 8, T_DONE + 20, 2)):
    kpose(t, TIRED, (60, 70, 0), -4 + 2 * (n % 2), 4 - 5 * (n % 2), 2, KNEEL, eyes=3, brows=2, mouth=3)
kpose(T_DONE + 22, TIRED, (40, 50, 0), -16, 12, 2, KNEEL, eyes=2, brows=0, mouth=2)                   # belch
kpose(T_DONE + 28, TIRED, (40, 50, 0), -16, 14, 2, KNEEL, mouth=2)
kpose(T_DONE + 32, TIRED, (40, 60, 0), 2, 6, 0, KNEEL, eyes=0, brows=3, mouth=1)                      # better
kpose(END_T - 4, TIRED, (40, 60, 0), 3, 8, 0, KNEEL, eyes=4, brows=3, mouth=1)
kdone(0, END_T)
rides()
for t in range(0, END_T + 1):        # (the arrow in his chest, lower: not at his lips)
    scene.frame_set(F0 + t)
    key_loc(OB["k.arrow"], t, OB["k.arrow"].location + Vector((0.02, 0, -0.50)))
finish(OB["k.arrow"])
HD = track(kra, "head", 0.5)
# his mouth, frame by frame (the open mouth's drawing, shown or not)
MO = {}
scene.frame_set(F0 + T_DRINK + 8)
hb = kra.pose.bones["head"]
m_off = (kra.matrix_world @ hb.matrix).inverted() @ mesh_at("kramus_side.mouth.oh")
for t in range(0, END_T + 1):
    scene.frame_set(F0 + t)
    MO[t] = kra.matrix_world @ hb.matrix @ m_off
ANG = [(0, 0), (T_CORK - 6, 10), (T_CORK, 68), (T_CORK + 3, 74), (T_SPIT, 6), (T_DRINK - 3, 20), (T_DRINK + 2, 96), (T_DRINK + 14, 108), (T_DONE - 3, 120), (T_DONE + 1, 60), (T_DONE + 12, 20), (END_T, 12)]


def at_mouth(t, n):
    a = math.radians(lerp1(ANG, t))
    return MO[t] + Vector((0.04, 0, 0)) + Vector((math.sin(a), 0, -math.cos(a))) * n


reach(kra, "kramus", "kramus_12_cork", [(T_CORK, at_mouth(T_CORK, 0.33)), (T_CORK + 4, at_mouth(T_CORK + 3, 0.33))])
reach(kra, "kramus", "kramus_12_drink", [(t, at_mouth(t, 0.27)) for t in [T_DRINK + 2, *range(T_DRINK + 4, T_DONE - 1, 5), T_DONE - 1]])
HAND = track(kra, "hand.L", 0.75)


def cam_at(t):
    x, z = HD[1].x + 0.42, HD[1].z - 0.28
    return lerp_keys([(0, x, z, 4.6), (T_BOT, x, z, 4.4), (T_DRINK, x - 0.05, z + 0.12, 3.9), (T_DONE, x - 0.1, z + 0.18, 3.6), (END_T, x, z + 0.1, 4.0)], t)


shoot(cam_at)
# ------------------------------------------------------------------ the potion in his far hand: full and corked, open, empty
hm = next(o for o in kra.children_recursive if o.name.endswith("hand.L.fist"))
scene.frame_set(F0 + T_BOT)
hy = hm.matrix_world.translation.y
print("HANDY", hy)
for n, (img, w, t0, t1) in enumerate((("potion-full", 0.50, T_BOT + 1, T_CORK + 4), ("potion-open", 0.47, T_CORK + 4, T_DRINK + 22), ("potion-empty", 0.47, T_DRINK + 22, T_DONE + 20))):
    ob = spr(f"fx.pot{n}", img, w, 0.5, 0.62)
    anim(ob, lambda t, t0=t0, t1=t1: (HAND[t].x, hy - 0.06, HAND[t].z, lerp1(ANG, t), 1 if t0 <= t < t1 else 0))
tossed = spr("fx.pot9", "potion-empty", 0.47)
P9 = HAND[T_DONE + 20]
anim(tossed, lambda t: (P9.x - 0.10 * (t - T_DONE - 20), hy + 0.4, P9.z + 0.14 * (t - T_DONE - 20) - 0.012 * (t - T_DONE - 20) ** 2, 20 + 24 * (t - T_DONE - 20), 1 if t >= T_DONE + 20 else 0))
cork = spr("fx.cork", "cork", 0.13)
C0 = MO[T_SPIT] + Vector((0.06, 0, 0))
anim(cork, lambda t: (C0.x, hy - 0.1, C0.z, 0, 0) if t < T_CORK + 4 else
     (MO[t].x + 0.05, hy - 0.1, MO[t].z, 70, 1) if t < T_SPIT else (C0.x + 0.16 * (t - T_SPIT), hy - 0.1, C0.z + 0.07 * (t - T_SPIT) - 0.009 * (t - T_SPIT) ** 2, 40 * (t - T_SPIT), 1))
flash("fx.pop", "fx-burst", 0.4, C0, 0, T_SPIT, (0.7, 1.1, 0.9, 0.5), hy - 0.15)
# drips at his beard while he drinks
drops("fx.drip", "blood-drop1", 10, 12, T_DRINK + 6, 3, lambda n, t: MO[min(t, END_T)] + Vector((0.05, 0, -0.05)), (-0.004, 0.012), (-0.01, 0.0), g=0.004, size=(0.05, 0.08), life=14, y=hy - 0.2)
# ------------------------------------------------------------------ it works: a red warmth runs up him, sparks
glow = soft("fx.warm", "glow-smooth", 3.4)
anim_soft(glow, lambda t: (HD[t].x + 0.05, kra.location.y - 0.12, HD[t].z - 0.5 + 0.02 * max(0, t - T_GLOW), 0, 0.6 + 0.02 * max(0, t - T_GLOW),
                           0.55 * min(1, max(0, t - T_GLOW) / 5) * max(0, 1 - max(0, t - T_GLOW - 16) / 18)))
drops("fx.sp", "spark", 24, 5, T_GLOW, 1.2, lambda n, t: HD[min(t, END_T)] + Vector((random.Random(n).uniform(-0.6, 0.6), 0, random.Random(n + 99).uniform(-0.9, 0.1))),
      (-0.01, 0.01), (0.015, 0.035), g=0, size=(0.08, 0.18), life=16, y=kra.location.y - 0.3, spin=8)
# cold sweat before
drops("fx.sweat", ["fx-sweat1", "fx-sweat2"], 8, 6, 2, 4, lambda n, t: HD[t] + Vector((-0.1 + 0.08 * (n % 4), 0, 0.25)), (0.0, 0.02), (0.0, 0.015), g=0.003, size=(0.07, 0.11), life=15, y=kra.location.y - 0.4)
belch = spr("fx.belch", "fart-cloud", 0.7, 0.1, 0.5)
B0 = MO[T_DONE + 24] + Vector((0.12, 0, 0))
anim(belch, lambda t: (B0.x + 0.03 * max(0, t - T_DONE - 22), hy - 0.2, B0.z, 0, 0.3 + 0.08 * min(t - T_DONE - 22, 10) if T_DONE + 22 <= t < T_DONE + 34 else 0))
save()
