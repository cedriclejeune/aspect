"""Shot 37, the end of the beach: the pines come down to the shingle; the goblins' own boat, patched and skull-nosed, pulled up on it.
A2 comes pelting round the foot of the cliff, flings himself at the boat's stern: shove; shove; it doesn't stir. He looks round, back
the way he came, and bolts up the beach into the dark between the trees.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/shot_37.py   -> shot-37.blend
    ./render_r2.sh 37                                                                  -> render/shot-37.mp4
"""
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
NAME, SRC, AT, F0, END_T = "Shot 37", "shot-04.blend", 894, 4900, 150
exec(compile((HERE / "r2.py").read_text(), "r2.py", "exec"))
for n in [o.name for o in OB if o != cam and o.name not in LAYERS]:
    if n in OB:
        OB.remove(OB[n], do_unlink=True)
SW = 24.0
sky = spr("forest.sky", "shore-sky", SW * 1.25, 0.5, 0.5)
sky.location = (5.5, 9, 4.1)
plate = spr("forest.plate", "forest", SW, 0.0, 0.0)
plate.location = (-6.5, 4, -3.2)
GAP = Vector((-0.6, 0, 2.0))                     # the path's mouth between the trunks
BW, BX = 6.0, 7.0
boat = spr("forest.boat", "gobboat", BW, 0.5, 0.0)
T_IN, T_P1, T_P2, T_LOOK, T_RUN, T_GONE = 0, 46, 60, 76, 92, 136
ZG = -0.75                                       # the near shingle


def shake(t):
    a = 0.0
    for t0 in (T_P1, T_P2):
        k = t - t0
        if 0 <= k < 10:
            a += 1.2 * math.exp(-k / 4) * (-1) ** (k // 2)
    return a


anim(boat, lambda t: (BX, 1.2, ZG + 0.05, shake(t), 1))
RUNNERS["A2"] = (0, 0, 0)
STERN = BX + 0.5 * BW * 0.92


def a2_at(t):
    if t < T_P1 - 4:                                                     # round the cliff's foot, down to the stern
        u = t / (T_P1 - 4)
        return (17.5 + (STERN + 0.9 - 17.5) * u, 0.4, ZG + 0.9 * (1 - u) ** 2)
    if t < T_RUN:
        return (STERN + 0.9, 0.4, ZG)
    u = smooth(min((t - T_RUN) / (T_GONE - T_RUN), 1))                  # up the beach, into the trees: smaller as he goes
    x0 = STERN + 0.9
    return (x0 + (GAP.x - x0) * u, 0.4 + 3.4 * u, ZG + (GAP.z - 0.6 - ZG) * u ** 1.4)


a2 = runner("A2", a2_at, frames=8)
GS = abs(a2.scale.z)
for t in range(0, END_T + 1):
    u = smooth(min(max((t - T_RUN) / (T_GONE - T_RUN), 0), 1))
    flip = 1 if T_LOOK + 2 <= t < T_RUN else -1                          # (he looks back the way he came)
    s = GS * (1 - 0.6 * u)
    a2.scale = (s * flip, s, s)
    a2.keyframe_insert("scale", frame=F0 + t)
p, d = actor(a2, "goblin", "A2_37")
L1 = ((54, -60, 20), (-40, -14, 30))
PUSH = ((60, -70, 20), (-40, -20, 30))
q = lambda t, *a, **k: p(max(1, t - (T_P1 - 4) + 1), *a, **k)  # noqa: E731
q(T_P1 - 4, (90, 10, 0), (84, 10, 0), L1, -20, 10, eyes=3, brows=0, mouth=4, nh=4, fh=4)
for T_ in (T_P1, T_P2):
    q(T_, (100, -4, 0), (94, 0, 0), PUSH, -40, 18, eyes=2, brows=2, mouth=3)
    q(T_ + 6, (100, -2, 0), (94, 2, 0), PUSH, -36, 16, eyes=2, brows=2, mouth=2)
    q(T_ + 11, (80, 30, 0), (70, 40, 0), L1, -10, 4, eyes=3, brows=0, mouth=4)
q(T_LOOK + 2, (40, 60, 0), (30, 60, 0), ((16, -18, 0), (-16, -14, 14)), 6, -10, eyes=3, brows=0, mouth=4)      # looks back
q(T_LOOK + 10, (40, 60, 0), (30, 60, 0), ((16, -18, 0), (-16, -14, 14)), 10, -16, ear_R=-30, ear_L=-30, eyes=3, brows=0, mouth=2)
d(T_P1 - 4, T_RUN - (T_P1 - 4))
a2.animation_data.nla_tracks[-1].strips[0].extrapolation = "NOTHING"     # (then the run again)
# into the dark: he fades as he reaches the gap
for o in a2.children_recursive:
    if o.type != "MESH":
        continue
    for sl in o.material_slots:
        nt = sl.material.node_tree
        mix = next(n for n in nt.nodes if n.type == "MIX_SHADER")
        tex = next(n for n in nt.nodes if n.type == "TEX_IMAGE")
        m = nt.nodes.new("ShaderNodeMath")
        m.operation = "MULTIPLY"
        nt.links.new(tex.outputs["Alpha"], m.inputs[0])
        nt.links.new(m.outputs[0], mix.inputs["Fac"])
        for t, v in ((0, 1), (T_GONE - 10, 1), (T_GONE, 0)):
            m.inputs[1].default_value = v
            m.inputs[1].keyframe_insert("default_value", frame=F0 + t)
drops("fx.peb", ["fx-pebble1", "fx-pebble2"], 30, 4, 2, 1.4, lambda n, t: Vector((a2_at(min(t, END_T))[0] + 0.4, 0, a2_at(min(t, END_T))[2])), (0.0, 0.07), (0.03, 0.08), g=0.011, size=(0.06, 0.12), life=10, y=0.2, spin=24)
drops("fx.pebb", ["fx-pebble1", "fx-pebble2"], 14, 7, T_P1, 1.0, lambda n, t: Vector((STERN - 0.3, 0, ZG + 0.1)), (-0.06, 0.06), (0.03, 0.09), g=0.011, size=(0.06, 0.12), life=10, y=0.9, spin=24)
drops("fx.sweat", ["fx-sweat1", "fx-sweat2"], 8, 3, T_P1, 3, lambda n, t: Vector((STERN + 1.0, 0, ZG + 2.0)), (0.0, 0.06), (0.03, 0.07), g=0.007, size=(0.09, 0.15), life=12, y=0.2)


def cam_at(t):
    return lerp_keys([(0, 10.6, 2.0, 11.2), (T_P1 - 6, STERN + 0.4, 1.6, 8.0), (T_LOOK + 8, STERN + 0.2, 1.6, 7.4), (T_RUN + 10, 5.0, 2.2, 11.0), (END_T, 2.0, 2.6, 12.6)], t)


shoot(cam_at)
save()
