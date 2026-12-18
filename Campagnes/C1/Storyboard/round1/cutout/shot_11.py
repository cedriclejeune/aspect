"""Shot 11, wide: the whole beach. Chadbjorn runs off left; Hilda points her arm up: to the boat! Kramus, spent, nods; far right Far Reacher,
on one knee, holds his goblin off; in the surf Zug comes up, coughing, and swims left too.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/shot_11.py   -> shot-11.blend
    ./render_r2.sh 11                                                                  -> render/shot-11.mp4
"""
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
NAME, SRC, AT, F0, END_T = "Shot 11", "shot-10.blend", 1828, 1828, 110
exec(compile((HERE / "r2.py").read_text(), "r2.py", "exec"))
drop("fx.", "cut.chad", "chad.head", "Chadbjorn_side")
rides = kramus_rides(OB["Kramus_side.rig"])

# Far Reacher and his goblin, from the end of shot 08, further off on the right
with bpy.data.libraries.load(str(HERE / "shot-08.blend"), link=False) as (src, dst):
    dst.objects = [n for n in src.objects if n in ("FarReacher_side.rig", "B", "B.sword", "f.wound", "f.wet", "f.puddle") or n.startswith("far-reacher_side") or n.startswith("goblin_side")]
keep = {o for o in dst.objects if o and o.name.split(".0")[0] in ("B", "B.sword", "f.wound", "f.wet", "f.puddle") or o and o.name.startswith("FarReacher")}
for o in dst.objects:
    top = o
    while top.parent:
        top = top.parent
    if top in keep:
        if o.name not in scene.collection.all_objects:
            scene.collection.objects.link(o)
off = bpy.data.objects.new("far.group", None)
scene.collection.objects.link(off)
off.location = (7.6, 1.6, 0.55)
for o in keep:
    if not o.parent:
        o.parent = off
far = next(o for o in keep if o.name.startswith("FarReacher"))
bgob = next(o for o in keep if o.name == "B" or o.name.startswith("B.0"))
# the sea, in front
with bpy.data.libraries.load(str(HERE / "shot-03.blend"), link=False) as (src, dst):
    dst.objects = [n for n in src.objects if n.startswith("sea.wave")]
waves = [o for o in dst.objects if o.type == "EMPTY"]
for o in dst.objects:
    scene.collection.objects.link(o)
    o.animation_data_clear()
CX = 48.9
for n, o in enumerate(sorted(waves, key=lambda o: o.name)):
    place(o, lambda t, n=n: (7.5 + (0.4 + 0.07 * n) * math.sin(2 * math.pi * (t - t % 2) / (56 + 6 * n) + n), 0, 0.15 * math.cos(2 * math.pi * (t - t % 2) / (56 + 6 * n) + n)))


def cam_at(t):
    return lerp_keys([(0, CAM0.x, CAM0.z, ORTHO0), (4, CAM0.x, CAM0.z, ORTHO0), (22, CX, 0.75, 22.0), (END_T, CX - 0.4, 0.75, 22.4)], t)


shoot(cam_at)
# Chadbjorn runs on
ch = OB["Chad.run"]
CH0 = ch.location.copy()
place(ch, lambda t: (CH0.x - 0.205 * t, CH0.y, CH0.z))

# ------------------------------------------------------------------ Hilda, Kramus
hil = OB["Hilda_side.rig"]
hk, hdone = poser(hil, "hilda", "hilda_11")
hs = abs(hil.scale.z)
hpose(1, (10, 30, 0), (30, 60, 0), 2, 6, WIDE, eyes=0, brows=0, mouth=1, nh=1, fh=0)
hpose(20, (10, 30, 0), (30, 60, 0), -2, 6, WIDE, mouth=1)
hpose(26, (20, 40, 0), (60, 70, 0), 6, 8, WIDE, eyes=3, brows=0, mouth=4)              # an idea
hpose(34, (10, 30, 0), (150, 20, 0), 6, 10, WIDE, eyes=0, mouth=2)                     # over her shoulder: "to the boat!"
for n, t in enumerate(range(40, 84, 5)):
    hpose(t, (10 + 8 * (n % 2), 30, 0), (124 - 30 * (n % 2), 14, 0), 2 + 4 * (n % 2), 8 - 4 * (n % 2), WIDE, eyes=4 if n % 4 else 2, brows=0, mouth=2 if n % 2 else 4)
hpose(88, (40, 60, 0), (40, 60, 0), -6, 8, WIDE, eyes=4, brows=4, mouth=3)              # and turns back to face them
hpose(END_T - 4, (44, 60, 0), (40, 60, 0), -8, 8, WIDE)
hdone(0, END_T)
for t in range(0, END_T + 1):
    hil.scale = (hs, hs, hs)
    hil.keyframe_insert("scale", frame=F0 + t)
finish(hil)
hold_pan(hil, lambda t: 20 + 5 * math.sin(t * 0.3))
kra = OB["Kramus_side.rig"]
spear = kra.pose.bones["spear"]
kk, kdone = poser(kra, "kramus", "kramus_11")


def inside_hand(fist_name, img, pose):
    """The puppet came down the shot chain without the inside fist: a copy of the far fist, its image hand_inside_far,
    shown at hand pose POSE (same width, a little taller: stretched down from the wrist)."""
    fist = OB[fist_name]
    ob = fist.copy()
    ob.data = fist.data.copy()
    ob.name = ob.data.name = fist_name.rsplit(".", 1)[0] + ".inside"
    for c in fist.users_collection:
        c.objects.link(ob)
    path = CUT / "kramus-side/pieces" / f"{img}.png"
    im = bpy.data.images.load(str(path), check_existing=True)
    im.pack()
    mat = fist.data.materials[0].copy()
    next(n for n in mat.node_tree.nodes if n.type == "TEX_IMAGE").image = im
    ob.data.materials[0] = mat
    old = next(n for n in fist.data.materials[0].node_tree.nodes if n.type == "TEX_IMAGE").image
    k = (im.size[1] / im.size[0]) / (old.size[1] / old.size[0])
    top = max(v.co.z for v in ob.data.vertices)
    for v in ob.data.vertices:
        v.co.z = top - (top - v.co.z) * k
    for fc in ob.animation_data.drivers:
        fc.driver.expression = f"c == {pose}"


inside_hand("kramus_side.hand.L.fist", "hand_inside_far", 4)   # far hand, off the spear: the palm side of the fist
for n, t in enumerate(range(1, 36, 8)):
    kpose(t, TIRED, (20, 50, 0), -12 + 2 * (n % 2), 8 - 4 * (n % 2), 2, KNEEL, eyes=0, brows=0, mouth=1 if n % 2 else 4, nh=2, fh=4)
kpose(42, TIRED, (20, 50, 0), -8, 10, 2, KNEEL, eyes=0, brows=0, mouth=5)
for n, t in enumerate(range(48, 64, 4)):
    kpose(t, TIRED, (20, 50, 0), -8, 10 if n % 2 else -8, 2, KNEEL, mouth=5)            # nods
kpose(68, TIRED, (60, 80, 0), -22, -6, 5, KNEEL, eyes=2, brows=2, mouth=3)              # but a pain folds him
kpose(76, TIRED, (64, 84, 0), -32, -12, 7, KNEEL, eyes=2, mouth=3)
for n, t in enumerate(range(84, END_T, 6)):
    kpose(t, TIRED, (64, 84, 0), -30 + 3 * (n % 2), -10, 7, KNEEL, eyes=2, mouth=4 if n % 2 else 3)
kdone(0, END_T)
rides()

# the bubble: a boat
bub = spr("fx.bubble", "bubble-boat", 3.5, 0.28, 0.02)
anim(bub, lambda t: (46.9, -2.2, 2.75, 1.5 * math.sin(t * 0.25), lerp1([(0, 0), (35, 0), (38, 0.7), (41, 1.1), (44, 1.0), (84, 1.0), (87, 1.08), (90, 0)], t)))
# ------------------------------------------------------------------ the goblins look the wrong way, then close in
for n, name in enumerate(("W2", "W6", "W3")):
    layer(OB[name], "goblin", f"{name}_11", [(t, {"head": 10 if (k + n) % 2 else -2, "spine": -4 if (k + n) % 2 else 4}, {"eyes": 4, "brows": 4, "mouth": (2, 3, 1)[(k + n) % 3]})
                                              for k, t in enumerate(range(1, END_T, 7))])
    at = OB[name].location.copy()
    place(OB[name], lambda t, at=at, n=n: (at.x, at.y, at.z + 0.10 * abs(math.sin((t - t % 2 + 5 * n) * 0.26))))
for n in ("W2.sword", "W6.sword"):
    rg = OB[n[:2]]
    OB.remove(OB[n], do_unlink=True)
    sword(n, rg, lambda t, n=n: 100 + 8 * (-1) ** (t // 5) * (1 if n[1] == "2" else -1))
layer(bgob, "goblin", "B_11", [(t, {"spine": 8 if k % 2 else 0, "head": 12 if k % 2 else 0}, {"mouth": 2 if k % 2 else 1}) for k, t in enumerate(range(1, END_T, 6))])

# ------------------------------------------------------------------ Zug in the surf
T_Z = 46
zug, _ = puppet("zug", "Zug.swim", cast.scale("zug"), flip=True)
zp, zd = actor(zug, "zug", "zug_11")
B9 = [("root", "bow", 9)]
zp(1, (150, 10, 0), (150, 10, 0), ((10, -10, 0), (-10, -20, 0)), 0, 20, False, B9, eyes=2, brows=2, mouth=3, nh=0, fh=0)
zp(T_Z + 4, (150, 10, 0), (120, 10, 0), ((10, -10, 0), (-10, -20, 0)), 0, 30, False, B9, eyes=3, brows=2, mouth=2)   # up, gasps
zp(T_Z + 10, (90, 60, 0), (60, 60, 0), ((10, -10, 0), (-10, -20, 0)), -10, -10, False, B9, eyes=2, mouth=3)          # coughs
zp(T_Z + 14, (90, 60, 0), (60, 60, 0), ((10, -10, 0), (-10, -20, 0)), 4, 10, False, B9, mouth=4)
zp(T_Z + 18, (90, 60, 0), (60, 60, 0), ((10, -10, 0), (-10, -20, 0)), -10, -10, False, B9, mouth=3)
for n, t in enumerate(range(T_Z + 24, END_T, 5)):
    a = 72 * n
    zp(t, (170 - 100 * (n % 2), 10, 0), (70 + 100 * (n % 2), 10, 0), ((10, -10, 0), (-10, -20, 0)), -16, 22, False, B9, eyes=4, brows=4, mouth=3)
zd(0, END_T)


def zug_at(t):
    u = smooth((t - T_Z) / 8) if t > T_Z else 0
    sw = max(0, t - T_Z - 22)
    return (43.0 - 0.06 * sw, -8.5, -9.8 + 3.2 * u + 0.12 * math.sin(t * 0.35), -min(sw, 12) * -2.6)


place(zug, zug_at)
for m_, img in enumerate(("sea-crash2", "sea-crash1")):
    ob = spr(f"sea.sp{m_}", img, 3.0 - m_, 0.5, 0.0)
    BIG = [(0.3, .4), (0.6, .9), (0.85, 1.4), (1.0, 1.75), (1.08, 1.9), (1.14, 1.85), (1.2, 1.6), (1.25, 1.2), (1.3, .8), (1.32, .4)]

    def fn(t, m_=m_):
        k = (t - T_Z) // 2 - m_
        return (43.0, -8.6 - 0.1 * m_, -4.7, 0, BIG[k] if 0 <= k < len(BIG) else 0)
    anim(ob, fn)
drops("fx.wet", "fx-sweat1", 30, 4, T_Z, 2, lambda n, t: Vector((43.0 - 0.06 * max(0, t - T_Z - 22), 0, -2.9)), (-0.09, 0.09), (0.06, 0.16), y=-8.9, size=(0.12, 0.25))
# ------------------------------------------------------------------ W5 and W1 come off the sea rock and run behind the melee, for the boat
for n, name in enumerate(("W5", "W1")):
    runner(name, lambda t, n=n: (62.5 + 1.1 * n - 0.13 * max(0, t - 24 - 5 * n), 2.6 + 0.2 * n, 0.72 + 0.04 * n))
save()
