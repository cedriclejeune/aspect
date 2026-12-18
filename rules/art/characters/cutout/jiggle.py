"""Follow-through for dangling pieces (skulls, a belt flap, a cloak): a damped spring per bone, driven by how its pivot
moves in the clip, baked into the clip's keys. Called by a builder's action() after the keys (and the live view's
tweaks) are in, so every clip, old or new, gets it by itself.

Each spec: bone, length (Blender units, pivot to the weight), gravity (1 hangs like a pendulum, 0 none: the keys
already set the angle), stiff (1/s², pulls back toward the keyed angle), damp (1/s), gain (scales the swing),
bounce (scales the swing around its average: cartoon exaggeration, 1 = physical), limit (degrees, the most it swings).
The swing is added to the bone's keys every STEP frames from frame 1 (2: the odd frames, for clips held on 2s).
DRAG (Blender units/s², for a running clip): the air pushing the hanging pieces back, as if the pivot kept speeding up;
they trail behind and the bounce of the stride makes them swing. Pieces without gravity (the cloak) feel none.
"""
import math

G = 18.0          # Blender units / s²: gravity at the puppets' scale (about 1.9 units per metre)
SUB = 4           # samples per frame
SMOOTH = 1        # frames each side over which the pivot's path is smoothed (the keys are straight lines: sharp jolts)
MIN_G = 0.35      # gravity never drops below this share, even when the stride is in free fall
LOOPS = 4         # loops run before the one that is kept, so a cyclic clip starts already swinging


def _channelbag(arm):
    from bpy_extras import anim_utils
    ad = arm.animation_data
    return anim_utils.action_get_channelbag_for_slot(ad.action, ad.action_slot)


def _key_value(fc, f):
    pts = sorted((k.co.x, k.co.y) for k in fc.keyframe_points)
    if not pts:
        return 0.0
    if f <= pts[0][0]:
        return pts[0][1]
    for (f0, v0), (f1, v1) in zip(pts, pts[1:]):
        if f <= f1:
            return v0 + (v1 - v0) * (f - f0) / (f1 - f0)
    return pts[-1][1]


def jiggle(scene, arm, axis, specs, drag=0.0, fps=24, step=2):
    act = arm.animation_data.action
    end = int(act.frame_range[1])
    bag = _channelbag(arm)
    steps = [m for fc in bag.fcurves for m in fc.modifiers if m.type == "STEPPED"]
    for m in steps:  # sample the smooth motion, not the held drawings
        m.mute = True
    specs = [s for s in specs if s["bone"] in arm.pose.bones]
    n = end * SUB
    pos = {s["bone"]: [] for s in specs}
    base = {s["bone"]: [] for s in specs}
    for i in range(n):
        f = 1 + i / SUB
        scene.frame_set(int(f), subframe=f - int(f))
        for s in specs:
            pb = arm.pose.bones[s["bone"]]
            h, t = arm.matrix_world @ pb.head, arm.matrix_world @ pb.tail
            pos[s["bone"]].append((h.x, h.z))
            base[s["bone"]].append(math.atan2(t.x - h.x, -(t.z - h.z)))  # angle from straight down, + = counter-clockwise
    dt = 1.0 / (fps * SUB)
    swing = {}
    for s in specs:
        bn, P, B = s["bone"], pos[s["bone"]], base[s["bone"]]
        L, gs, k, c, gain = s["length"], s.get("gravity", 1.0), s.get("stiff", 30.0), s.get("damp", 5.0), s.get("gain", 1.0)
        limit = math.radians(s.get("limit", 35.0))
        r = SMOOTH * SUB
        for _ in range(2):  # a box blur twice, around the loop
            P = [(sum(P[(i + j) % n][0] for j in range(-r, r + 1)) / (2 * r + 1),
                  sum(P[(i + j) % n][1] for j in range(-r, r + 1)) / (2 * r + 1)) for i in range(n)]

        def acc(i):  # the pivot's acceleration, periodic
            (x0, z0), (x1, z1), (x2, z2) = P[(i - 1) % n], P[i % n], P[(i + 1) % n]
            return (x2 - 2 * x1 + x0) / dt ** 2, (z2 - 2 * z1 + z0) / dt ** 2

        def bvel(i):  # how fast the keyed angle turns
            d = (B[(i + 1) % n] - B[(i - 1) % n] + math.pi) % (2 * math.pi) - math.pi
            return d / (2 * dt)

        a, w = B[0], 0.0
        kept = [0.0] * n
        for loop in range(LOOPS + 1):
            for i in range(n):
                ax, az = acc(i)
                ax += gs * drag  # the air pushes back like a forward acceleration of the pivot
                alpha = (-(gs * max(G + az, MIN_G * G) * math.sin(a) + ax * math.cos(a)) / L
                         - k * (a - B[i]) - c * (w - bvel(i)))
                w += alpha * dt
                a += w * dt
                if loop == LOOPS:
                    kept[i] = max(-limit, min(limit, a - B[i]))
        mean = sum(kept) / n
        bounce = s.get("bounce", 1.0)
        kept = [max(-limit, min(limit, mean + bounce * (v - mean))) for v in kept]
        i_ax, sign = axis[bn]
        path = f'pose.bones["{bn}"].rotation_euler'
        fc = bag.fcurves.find(path, index=i_ax)
        if fc is None:  # a bone the clip never keyed: straight lines between keys, held on 2s like the others
            fc = bag.fcurves.new(path, index=i_ax, group_name=bn)
            if step > 1:
                m = fc.modifiers.new("STEPPED")
                m.frame_step, m.frame_offset, m.mute = step, 1, True
                steps.append(m)
        frames = list(range(1, end + 2, step))
        new = [(f, _key_value(fc, f) + sign * gain * kept[((f - 1) * SUB) % n]) for f in frames]
        for f, v in new:
            fc.keyframe_points.insert(f, v, options={"FAST"})
        for kp in fc.keyframe_points:
            kp.interpolation = "LINEAR"
        fc.update()
        swing[bn] = round(math.degrees(max(abs(v) for v in kept)) * gain, 1)
    for m in steps:
        m.mute = False
    scene.frame_set(1)
    return swing
