# Kramus, side view (cutout puppet)

Right profile, facing screen right. Companion to `../kramus/`. Rig object `Kramus_side.rig`, collections `kramus Side Rig / kramus Side Parts`.

Extra bones: `beard` (swings), `grip.R` (fist centre), `spear` (child of root, pinned to `grip.R` by a Copy Location
constraint "grip": it follows the fist but keeps its own angle; influence 0 frees it, as in the puff).
Eye patch: on his LEFT eye, so on the far side in this right profile (only the strap shows).

| Action | Frames | |
|---|---|---|
| `kramus_side_run` | 1-12 loop | heavy rolling trot, spear upright like a standard |
| `kramus_side_idle` | 1-72 loop | breath, stern look, blink, beard settling |
| `kramus_side_hide` | 1-48 loop | back (pack) against a wall on screen left, spear upright to the chest, holds his breath |
| `kramus_side_puff` | 1-48 loop | stopped, bent over, hands on knees, spear leaning on his shoulder, gasping |

Renders: `render/{run,idle,hide,puff}.mp4`.

## Known faults

- The long robe hides the legs: only the boots and a bit of the trailing leg show in the run.
- The far fist passes in front of the beard on some run drawings.

## Rebuild

```
.venv/bin/python rules/art/characters/cutout/kramus-side/prep_side.py
flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/kramus-side/build_side_rig.py
flatpak run org.blender.Blender --gpu-backend opengl -b ABS/kramus-side/kramus-side-cutout.blend \
    --python ABS/cutout/render_clip.py -- ACTION ABS/build/kramus-side/clip-X 1-12
flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/cutout/encode.py -- ABS/build/kramus-side/clip-X ABS/kramus-side/render/X.mp4 24 LOOPS
```

Sources, kept sheets and scales: the docstring of `prep_side.py`. Bones, controls, angle signs: the docstring of
`build_side_rig.py`. Method: `../chadbjorn-side/README.md`. `.R` = near side, `.L` = far side (darker).
Angles seen from the camera, + = counter-clockwise: thigh / upper arm + forward, shin − bends the knee, forearm + bends
the elbow, spine − leans forward, foot + lifts the toe, head + chin up.

## Using it in a shot

Append the rig object with its parts collection. Facing left: rig object scale X = −1 (`.R` stays the near limb).
The run plays on the spot: slide the rig forward (speed by eye). Feet on z = 0; scale with `cast.scale("kramus")`.
Bent limbs: the lower end of each arm/leg grid sits up to 0.001 u nearer the camera (else EEVEE drew a black patch where
a folded grid overlapped itself).
