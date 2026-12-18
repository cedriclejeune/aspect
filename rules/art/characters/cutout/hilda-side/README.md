# Hilda, side view (cutout puppet)

Right profile, facing screen right. Companion to `../hilda/`. Rig object `Hilda_side.rig`, collections `Hilda Side Rig / Hilda Side Parts`.

Written 2026-11-28 (`build_side_rig.py`, new). The head is placed so her eye is at the front puppet's 2.024 u
(head top 2.74 u, pack top 2.49 u, shoulder 1.43 u, hip 0.70 u). The leg is one drawing hip → bare toes, a grid over
thigh / shin / foot. Gear: the big pack (with the frying pan on its hook) behind everything, braid over the near shoulder
(far braid behind the head), pouch at the front of the belt, hand axe on the near hip.
Extra bone `sling` (child of hand.R, pivot in the fist): `pose(sling=…)` keys the sling's angle in the picture
(0 straight down, − trails back). Control `hand.R` `sling` 1 shown / 0 hidden.

| Action | Frames | |
|---|---|---|
| `hilda_side_run` | 1-12 loop | short quick steps leaning forward, sling in the near fist trailing, far arm swinging against the far leg, behind the pack |
| `hilda_side_idle` | 1-72 loop | sling hanging from her fist, breath, grin, blink |
| `hilda_side_hide` | 1-48 loop | pack against a wall on screen left, sling clutched to the chest, far hand flat back, scared glance |

Renders: `render/{run,idle,hide}.mp4`.

## Known faults

- The tunic reaches the knee: the legs are short, the steps read mostly from the feet.
- The pack and pan are cut out of the figure (no gear sheet): the pack's straight edge hides behind her back.
- The hand axe hangs to the hem, over the near leg.

## Rebuild

```
.venv/bin/python rules/art/characters/cutout/hilda-side/prep_side.py
flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/hilda-side/build_side_rig.py
flatpak run org.blender.Blender --gpu-backend opengl -b ABS/hilda-side/hilda-side-cutout.blend \
    --python ABS/cutout/render_clip.py -- ACTION ABS/build/hilda-side/clip-X 1-12
flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/cutout/encode.py -- ABS/build/hilda-side/clip-X ABS/hilda-side/render/X.mp4 24 LOOPS
```

Sources, kept sheets and scales: the docstring of `prep_side.py`. Bones, controls, angle signs: the docstring of
`build_side_rig.py`. Method: `../chadbjorn-side/README.md`. `.R` = near side, `.L` = far side (darker).
Angles seen from the camera, + = counter-clockwise: thigh / upper arm + forward, shin − bends the knee, forearm + bends
the elbow, spine − leans forward, foot + lifts the toe, head + chin up.

## Using it in a shot

Append the rig object with its parts collection. Facing left: rig object scale X = −1 (`.R` stays the near limb).
The run plays on the spot: slide the rig forward (speed by eye). Feet on z = 0; scale with `cast.scale("hilda")`.
Bent limbs: the lower end of each arm/leg grid sits up to 0.001 u nearer the camera (else EEVEE drew a black patch where
a folded grid overlapped itself).
