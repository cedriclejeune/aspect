"""Shot 38, the boat's shore, wide: silence, wind, the surf. Down the beach they come, slow: Hilda, the arrow still in her shoulder;
Far Reacher, grey in the face, his sword over his shoulder; and a little apart, the grey thing that was W2. Kramus leans on his spear,
Zug wipes his blade, the boy stands by the stern. The longship rocks in the surf. Nobody says anything.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/shot_38.py   -> shot-38.blend
    ./render_r2.sh 38                                                                  -> render/shot-38.mp4
"""
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
NAME, SRC, AT, F0, END_T = "Shot 38", "shot-36a.blend", 4844, 4844, 170
exec(compile((HERE / "r2.py").read_text(), "r2.py", "exec"))
drop("fx.")
SLOPE = math.tan(math.radians(5.0))
ground = lambda x: 0.10 + (x - 8.0) * SLOPE if x < 8 else 0.10  # noqa: E731
boat = OB["shore.boat"]
scene.frame_set(F0)
BL, BR = boat.location.copy(), -math.degrees(boat.rotation_euler.y)
boat.animation_data_clear()
anim(boat, lambda t: (BL.x, BL.y, BL.z + 0.08 * math.sin(t * 0.13), BR + 2.0 * math.sin(t * 0.17), 1))
BIG = [(0.3, .4), (0.6, .9), (0.85, 1.4), (1.0, 1.75), (1.08, 1.9), (1.14, 1.85), (1.2, 1.6), (1.25, 1.2), (1.3, .8), (1.32, .4)]
for n, t0 in enumerate(range(10, END_T, 40)):
    ob = spr(f"fx.surf{n}", "sea-crash1", 2.6, 0.5, 0.0, 0, None, "BLENDED")
    anim(ob, lambda t, t0=t0: (BL.x - 3.0, -1.0, -1.0, 0, BIG[(t - t0) // 2] if 0 <= (t - t0) // 2 < len(BIG) else 0))
# ------------------------------------------------------------------ the three come down the beach, slow, and stop
CAST = [("hilda", "Hilda.shore", 1.12, ("hilda_side_run", "hilda_side_idle"), 16.8, 6.9, 0, -0.75),
        ("far-reacher", "Far.shore", cast.scale("far-reacher"), ("far-reacher_side_run", "far-reacher_side_idle"), 17.4, 13.6, 20, 0.2),
        ("goblin", "W2.shore", cast.scale("goblin"), ("goblin_side_run", "goblin_side_idle"), 17.6, 15.2, 46, 0.5)]
WALK = 24                                          # frames a run cycle takes, slowed to a trudge
rigs = {}
for char, name, sc, acts, x0, x1, t0, gy in CAST:
    rg, a = puppet(char, name, sc, flip=True, acts=acts)
    run = next(x for x in a if x.name.endswith("_run"))
    idle = next(x for x in a if x.name.endswith("_idle"))
    v = 0.08
    t1 = t0 + int((x0 - x1) / v)
    st = clip(rg, run, t0, 1, 13, WALK, (t1 - t0) / WALK)
    st.extrapolation = "NOTHING"
    st2 = clip(rg, idle, t1, 1, 72, 96, 4)
    place(rg, lambda t, x0=x0, x1=x1, t0=t0, t1=t1, v=v, gy=gy: (lambda x: (x, gy, ground(x) + 0.04 * abs(math.sin((t - t0) * math.pi / (WALK / 2))) * (t0 < t < t1)))(
        x0 if t < t0 else max(x1, x0 - v * (t - t0))))
    rigs[name] = (rg, t1)
hil, far, z = (rigs[n][0] for n in ("Hilda.shore", "Far.shore", "W2.shore"))
pb = hil.pose.bones
pb["hand.R"]["sling"] = 1
hilda_wound(hil, 0, drip=False, size=lambda t: 0.9)
HY = min(o.matrix_world.translation.y for o in hil.children_recursive if o.type == "MESH") - 0.04
stuck_arrow("h.arrow2", hil, "spine", 0.72, (-0.10, -0.05), -20, HY, 0, length=1.3)
z.pose.bones["head"]["hat"] = 1
z.pose.bones["hand.R"]["weapon"] = 0
tint(z, (0.47, 0.53, 0.46), [(0, 0.9)])
zombie_eyes(z)
tint(far, (0.80, 0.72, 0.66), [(0, 0.25)])                                   # grey in the face

# ------------------------------------------------------------------ the three already here: Kramus on his spear, Zug wipes his blade, the boy
kra, zug, chad = OB["Kramus.shore"], OB["Zug"], OB["Chad"]
layer(kra, "kramus", "kramus_38", [(1, {"head": None, "spine": None}, {}), (40, {"head": -10, "spine": 14}, {"eyes": 2, "brows": 1, "mouth": 5}),
                                   (120, {"head": 4, "spine": 10}, {"eyes": 4, "brows": 3, "mouth": 3}), (END_T, {"head": 6, "spine": 10}, {"eyes": 4, "brows": 3, "mouth": 3})])
layer(zug, "zug", "zug_38", [(1, {"upper_arm.R": None, "forearm.R": None, "head": None}, {}), (30, {"upper_arm.R": 30, "forearm.R": 60, "head": -14}, {"eyes": 2, "mouth": 3}),
                             (60, {"upper_arm.R": 20, "forearm.R": 40, "head": -10}, {}), (120, {"upper_arm.R": 10, "forearm.R": 20, "head": 6}, {"eyes": 4, "brows": 2, "mouth": 3}),
                             (END_T, {"upper_arm.R": 10, "forearm.R": 20, "head": 6}, {})])
layer(chad, "chadbjorn", "chad_38", [(1, {"head": None}, {}), (50, {"head": 4}, {"eyes": 3, "brows": 0, "mouth": 1}), (END_T, {"head": 6}, {"eyes": 4, "brows": 2, "mouth": 1})])
for o in [o for o in OB if o.name.startswith("z.seax")]:
    o.hide_render = True


def cam_at(t):
    return lerp_keys([(0, 8.6, 2.3, 12.4), (80, 8.9, 2.4, 13.4), (END_T, 8.8, 2.6, 15.2)], t)


shoot(cam_at)
save()
