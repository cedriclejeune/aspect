"""Shot 32, side view: Hilda gets up off her knee, the arrow still in her shoulder, limps two steps toward the archers' rock, shakes
out her sling and lets fly. Behind her the grey W2 turns the same way, a short bow in its grey hands (W3's, off the shingle): two
arrows, one after the other, off to the right after her stone.

    flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/shot_32.py   -> shot-32.blend
    ./render_r2.sh 32                                                                  -> render/shot-32.mp4
"""
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
NAME, SRC, AT, F0, END_T = "Shot 32", "shot-31.blend", 4746, 4746, 100
exec(compile((HERE / "r2.py").read_text(), "r2.py", "exec"))
drop("fx.", "h.")
T_UP, T_WALK, T_WHIRL, WHIRL_N = 4, 16, 34, 18
T_REL = T_WHIRL + WHIRL_N
T_Z, T_A1, T_A2 = 40, 62, 80
hil, w2 = OB["Hilda_side.rig"], OB["W2"]
H0, X2 = hil.location.copy(), w2.location.copy()
pm = OB["hilda_side.pan"]                 # (her pan lies on the shingle since 27, not on her pack)
pm.animation_data_clear()
pm.hide_render = True

# ------------------------------------------------------------------ Hilda: up, two limping steps, the sling
hk, hdone = poser(hil, "hilda", "hilda_32")
KNEE = ((104, -150, 46), (20, -120, 90))
W14, THRUST = ((20, -14, -4), (-20, -10, 18)), ((34, -42, 10), (-30, -8, 10))
LIMP = (((30, -30, 4), (-14, -10, 16)), ((-10, -14, 10), (24, -30, 6)))


def hp(t, near, far, spine=0, head=0, sling=0.0, legs=W14, **f):
    hk(max(1, t), (*near, *legs[0]), (*far, *legs[1]), spine=spine, neck=0, head=head, sling=sling - (spine + sum(near)), props=[("hand.R", "sling", 1), *face(f)])


hp(1, (30, 90, 0), (60, 110, 0), 26, 24, legs=KNEE, eyes=4, brows=2, mouth=4, nh=1, fh=1)
hp(T_UP + 4, (30, 60, 0), (60, 110, 0), 20, 10, legs=KNEE, eyes=2, brows=2, mouth=5)
hp(T_WALK - 2, (20, 50, 0), (60, 110, 0), 4, 6, legs=W14, eyes=2, brows=2, mouth=3)                        # up
for n, t in enumerate(range(T_WALK, T_WHIRL - 6, 5)):
    hp(t, (20 + 10 * (n % 2), 50, 0), (60, 110, 0), 6 - 4 * (n % 2), 6, legs=LIMP[n % 2], eyes=2 if n % 2 else 4, brows=4, mouth=3 if n % 2 else 5)
hp(T_WHIRL - 4, (70, 60, 0), (60, 110, 0), -2, 2, sling=-30, eyes=4, brows=4, mouth=5)
for i in range(WHIRL_N + 1):
    turn = 360 * 3 * i / WHIRL_N
    wob = 8 * math.sin(math.radians(turn))
    hp(T_WHIRL + i, (126 + wob, 8, 0), (60, 110, 0), 6 + wob / 3, 2, sling=180 - 45 - turn, mouth=3)
hp(T_REL + 1, (120, 10, 0), (60, 110, 0), -16, 8, sling=110, legs=THRUST, mouth=2)
hp(T_REL + 4, (75, 8, 0), (60, 110, 0), -26, 14, sling=85, legs=THRUST)
hp(T_REL + 9, (42, 24, 0), (60, 110, 0), -20, 12, sling=-12, legs=THRUST)
hp(END_T - 6, (40, 30, 0), (60, 110, 0), -6, 10, sling=6, eyes=4, brows=4, mouth=5)
hdone(0, END_T)
HX = H0.x + 1.0
place(hil, lambda t: (H0.x + (HX - H0.x) * smooth((t - T_WALK) / (T_WHIRL - 6 - T_WALK)) * (t > T_WALK), H0.y, H0.z + 0.05 * abs(math.sin((t - T_WALK) * math.pi / 5)) * (T_WALK < t < T_WHIRL - 6)))
hilda_wound(hil, 0, drip=False, size=lambda t: 1.1)
HY = min(o.matrix_world.translation.y for o in hil.children_recursive if o.type == "MESH") - 0.04
stuck_arrow("h.arrow", hil, "spine", 0.72, (0.10, -0.05), 200, HY, 0, length=1.3)
scene.frame_set(F0 + T_REL)
P0 = hil.matrix_world @ hil.pose.bones["sling"].tail
st = spr("fx.stone", "fx-stone", 0.22)
anim(st, lambda t: (P0.x + 0.6 * (t - T_REL), -1.6, P0.z + 0.30 * (t - T_REL) - 0.004 * (t - T_REL) ** 2, 40 * t, 1) if T_REL <= t < T_REL + 30 else (0, 0, -90, 0, 0))

# ------------------------------------------------------------------ the grey W2: turns to the rock, a short bow, two arrows
place(w2, lambda t: (X2.x, X2.y, X2.z))
gk, gdone = poser(w2, "goblin", "W2_32")
GST = ((16, -18, 0), (-16, -14, 14))


def gp(t, near, far_, spine=0, head=0, legs=GST, **f):
    gk(max(1, t), (*near, *legs[0]), (*far_, *legs[1]), spine=spine, neck=0, head=head, props=face(f))


gp(1, (86, 0, 0), (82, 0, 0), 6, -32, mouth=2)
gp(T_Z - 6, (86, 0, 0), (82, 0, 0), 6, -32, mouth=2)
gp(T_Z, (40, 20, 0), (30, 20, 0), 4, -10, mouth=3)                                     # turns
gp(T_Z + 8, (90, 0, 0), (100, 60, 0), 0, 0, mouth=2)                                  # the bow up, drawn
for T_ in (T_A1, T_A2):
    gp(T_ - 1, (90, 0, 0), (100, 70, 0), 0, 0, mouth=2)
    gp(T_, (92, 0, 0), (60, 20, 0), -4, 4, mouth=3)                                   # looses
    gp(T_ + 8, (90, 0, 0), (100, 70, 0), 0, 0, mouth=2)
gdone(0, END_T)
GS = abs(w2.scale.z)
for t in range(0, END_T + 1):
    w2.scale = (GS * (1 if t >= T_Z else -1), GS, GS)
    w2.keyframe_insert("scale", frame=F0 + t)
zombie_eyes(w2)
BOWK = 1.3 / 1530
bow = spr("z.bow", "zug-bow", 329 * BOWK, 265 / 329, 1 - 872 / 1530)
fist = next(o for o in w2.children_recursive if o.type == "MESH" and ".hand.R" in o.name)
for t in range(0, END_T + 1):
    scene.frame_set(F0 + t)
    p = bone_at(w2, "hand.R", 0.6)
    key_all(bow, t, (p.x, fist.matrix_world.translation.y - 0.01, p.z), 0, (-0.8, 1) if t >= T_Z + 4 else 0.001)
finish(bow)
BH = track(w2, "hand.R", 0.6)
for n, T_ in enumerate((T_A1, T_A2)):
    a = spr(f"fx.za{n}", "zug-arrow", 1.2, 0.5, 0.5)
    anim(a, lambda t, T_=T_: (BH[T_].x + 0.9 * (t - T_), X2.y - 0.5, BH[T_].z + 0.12 * (t - T_), 8, 1) if T_ <= t < T_ + 20 else (0, 0, -90, 0, 0))


def cam_at(t):
    return lerp_keys([(0, 48.6, 1.6, 6.8), (T_WALK, 48.6, 1.7, 7.6), (T_WHIRL, 49.0, 1.8, 8.0), (T_REL + 6, 49.4, 1.9, 8.2), (END_T, 49.6, 1.9, 8.4)], t)


shoot(cam_at)
save()
