"""The one place that says what is drawn in front of what, for every cutout puppet and the props it holds.

Every piece and prop names a SLOT from ORDER (front to back). Its depth toward the back is depth(slot), in rig units
(add it to the piece's Y; the camera looks along +Y, so smaller Y is nearer). Nothing else may set a depth by hand.
tag(ob, slot) records the slot on the object; check() evaluates the scene and fails when a piece is out of order or
has tipped out of its plane (a bone rotation that is not about the view axis).

To change the stacking, move a name in ORDER — never add an offset somewhere else.
"""

ORDER = [  # front to back
    "front",       # anything that must cover the whole figure (a prop slung across the chest)
    "hand.weapon", # the hand holding the weapon (hand.R by default; a left-hander swaps): fist over the haft
    "weapon",      # sword, axe, sling
    "shield",      # strapped on the other forearm: it covers the hand that holds it
    "hand.shield", # the other hand (hand.L by default)
    "hat",         # beanie, helmet, hood, a moustache over the mouth: over the whole face
    "eyes", "brows", "mouth",
    "beard",       # a full beard: behind the mouth pieces, over the torso (a moustache that must cover the mouth: "hat")
    "hair",
    "head",
    "ear",
    "belt_gear",   # pouches, skulls, axe on the hip: over the torso AND the arms hanging beside it
    "upper_arm.R", "upper_arm.L", "forearm",  # each side its own depth: coplanar limbs flicker black
    "torso",
    "neck",
    "shin",
    "foot",
    "thigh.R", "thigh.L",
    "hips",        # behind the legs: it only fills the crotch
    "back",        # pack, cloak, quiver, bow on the back: behind the whole figure
]
STEP = 0.002  # rig units between two slots


def depth(slot):
    return ORDER.index(slot) * STEP


def tag(ob, slot):
    if slot not in ORDER:
        raise KeyError(f"draw_order: unknown slot {slot!r} for {ob.name}; add it to ORDER")
    ob["slot"] = slot


def _owner(ob):
    """The puppet an object belongs to: the first armature up its parent chain."""
    p = ob
    while p is not None and p.type != "ARMATURE":
        p = p.parent
    return p


def check(scene, frames, flat_tol=1e-4):
    """Return a list of problems (empty = fine): for every puppet, at every frame, each tagged mesh must be flat in Y
    and lie strictly behind every tagged mesh of an earlier slot. Hidden pieces (scale 0) are skipped."""
    import bpy

    problems = []
    for f in frames:
        scene.frame_set(f)
        dg = bpy.context.evaluated_depsgraph_get()
        puppets = {}
        for ob in scene.objects:
            if ob.type != "MESH" or "slot" not in ob.keys():
                continue
            ev = ob.evaluated_get(dg)
            if ev.matrix_world.to_scale().length < 1e-6:
                continue
            me = ev.to_mesh()
            ys = [(ev.matrix_world @ v.co).y for v in me.vertices]
            ev.to_mesh_clear()
            if not ys:
                continue
            lo, hi = min(ys), max(ys)
            if hi - lo > flat_tol:
                problems.append(f"frame {f}: {ob.name} ({ob['slot']}) is not flat: y {lo:.5f}..{hi:.5f}")
            puppets.setdefault(_owner(ob), []).append((ORDER.index(ob["slot"]), lo, hi, ob.name))
        for rig, items in puppets.items():
            for i, lo_i, hi_i, n_i in items:
                for j, lo_j, hi_j, n_j in items:
                    if i < j and not hi_i < lo_j:
                        problems.append(f"frame {f}: {n_i} ({ORDER[i]}) should be in front of {n_j} ({ORDER[j]}) "
                                        f"in {rig.name if rig else '?'}")
    return problems
