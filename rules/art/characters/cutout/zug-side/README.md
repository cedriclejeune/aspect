# Zug, side view (cutout puppet)

Right profile, facing screen right. Companion to `../zug/`. Rig object `Zug_side.rig`, collections `zug Side Rig / zug Side Parts`.

Extra bone `bow` (child of hand.R, pivot at the grip): `pose()` keys it so the bow keeps a set angle in the picture.
Control `root` `bow`: 0 in the near hand, 1 slung on his back, 9 none.

| Action | Frames | |
|---|---|---|
| `zug_side_run` | 1-12 loop | long light strides, bow carried low at −60° (top limb forward, clear of the face) |
| `zug_side_idle` | 1-72 loop | bow upright by his toe, breath, dry look, blink |
| `zug_side_hide` | 1-48 loop | back flat to the cliff (screen left), bow upright at his side, a peek right, a blink |
| `zug_side_climb` | 1-24 loop | climbing hand over hand, bow on his back |
| `zug_side_slip` | 1-12 once | near boot slips, drops, catches on his near elbow |
| `zug_side_top` | 1-24 once | from his forearms on the lip (lip at z = 0) to standing on it, bow back in hand at 19 |

Renders: `render/{run,idle,hide,climb,slip,top}.mp4`.

## Known faults

- Climb/slip/top: the raised hand leaves the test camera's frame (the shot camera is wider).
- 2026-11-28: the run's bow was upright (−6°) and its string crossed his face; now `RUN_BOW = -60`.

## Rebuild

```
.venv/bin/python rules/art/characters/cutout/zug-side/prep_side.py
flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/zug-side/build_side_rig.py
flatpak run org.blender.Blender --gpu-backend opengl -b ABS/zug-side/zug-side-cutout.blend \
    --python ABS/cutout/render_clip.py -- ACTION ABS/build/zug-side/clip-X 1-12
flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/cutout/encode.py -- ABS/build/zug-side/clip-X ABS/zug-side/render/X.mp4 24 LOOPS
```

Sources, kept sheets and scales: the docstring of `prep_side.py`. Bones, controls, angle signs: the docstring of
`build_side_rig.py`. Method: `../chadbjorn-side/README.md`. `.R` = near side, `.L` = far side (darker).
Angles seen from the camera, + = counter-clockwise: thigh / upper arm + forward, shin − bends the knee, forearm + bends
the elbow, spine − leans forward, foot + lifts the toe, head + chin up.

## Using it in a shot

Append the rig object with its parts collection. Facing left: rig object scale X = −1 (`.R` stays the near limb).
The run plays on the spot: slide the rig forward (speed by eye). Feet on z = 0; scale with `cast.scale("zug")`.
Bent limbs: the lower end of each arm/leg grid sits up to 0.001 u nearer the camera (else EEVEE drew a black patch where
a folded grid overlapped itself).
