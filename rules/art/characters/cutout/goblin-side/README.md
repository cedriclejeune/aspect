# Goblin, side view (cutout puppet)

Right profile, facing screen right. Companion to `../goblin/`. Rig object `Goblin_side.rig`, collections `goblin Side Rig / goblin Side Parts`.

Controls (set per goblin, not keyed by the actions): `hand.R` `weapon` 0 none, 1 sword, 2 bearded axe, 3 sling; `head` `hat` 0 none, 1 navy beanie, 2 red beanie;
`hand.L` `shield` 0 none, 1 red/white, 2 blue spiral, 3 green kite. Draw order from `../draw_order.py`.
Hand pose 4 = back-fist. Ears on their own bones (+ flops back/down).
In shot 01 the goblins face LEFT: rig object scale X = −1.

| Action | Frames | |
|---|---|---|
| `goblin_side_run` | 1-12 loop | weapon raised, blade forward (clear of the face), shield forward |
| `goblin_side_idle` | 1-72 loop | hunched, weapon at the hip, ear twitch, sly look, grin |
| `goblin_side_shieldwall` | 1-48 loop | crouched, shield up to the chin, blade forward over the rim, snarling shuffles |
| `goblin_side_step` | 1-24 once | out of the wall, weapon raised out in front, shriek; ends 0.42 u forward (root bone) |

Renders: `render/{run,idle,shieldwall,step}.mp4`.

## Known faults

- 2026-11-28 fixes: run / wall blade crossed the face (hand angles now −35…−55); the step's overhead sword put the
  fist on his brow (the arm is too short for the big head): the weapon is now raised in front, past the nose.
- On step frame 3 (drawing back) the blade still passes in front of the face for 2 frames.

## Rebuild

```
.venv/bin/python rules/art/characters/cutout/goblin-side/prep_side.py
flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/goblin-side/build_side_rig.py
flatpak run org.blender.Blender --gpu-backend opengl -b ABS/goblin-side/goblin-side-cutout.blend \
    --python ABS/cutout/render_clip.py -- ACTION ABS/build/goblin-side/clip-X 1-12
flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/cutout/encode.py -- ABS/build/goblin-side/clip-X ABS/goblin-side/render/X.mp4 24 LOOPS
```

Sources, kept sheets and scales: the docstring of `prep_side.py`. Bones, controls, angle signs: the docstring of
`build_side_rig.py`. Method: `../chadbjorn-side/README.md`. `.R` = near side, `.L` = far side (darker).
Angles seen from the camera, + = counter-clockwise: thigh / upper arm + forward, shin − bends the knee, forearm + bends
the elbow, spine − leans forward, foot + lifts the toe, head + chin up.

## Using it in a shot

Append the rig object with its parts collection. Facing left: rig object scale X = −1 (`.R` stays the near limb).
The run plays on the spot: slide the rig forward (speed by eye). Feet on z = 0; scale with `cast.scale("goblin")`.
Bent limbs: the lower end of each arm/leg grid sits up to 0.001 u nearer the camera (else EEVEE drew a black patch where
a folded grid overlapped itself).
