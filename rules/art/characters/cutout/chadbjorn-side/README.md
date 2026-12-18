# Chadbjorn, side view (cutout puppet)

Right profile, facing screen right. Companion to the front puppet in `../chadbjorn/`. Same pipeline as
`../CUTOUT.md`: Qwen sheets on green, cut by `tools/cutout_extract.py`, rigged in Blender as image planes on a 2D armature.

## Rebuild

```
.venv/bin/python rules/art/characters/cutout/chadbjorn-side/prep_side.py
flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/chadbjorn-side/build_side_rig.py
flatpak run org.blender.Blender --gpu-backend opengl -b ABS/chadbjorn-side/chadbjorn-side-cutout.blend \
    --python ABS/cutout/render_clip.py -- side_run ABS/chadbjorn-side/render/run 1-12
flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/cutout/encode.py -- ABS/chadbjorn-side/render/run ABS/chadbjorn-side/render/run.mp4 24 8
```
(`side_idle` 1-72, encoded with 2 loops, for `idle.mp4`.) `prep_side.py` cuts the sheets into `build/side/cut-*` itself.

## Images (Qwen Image 3.0, `tools/cutout_qwen.py`, 2 tries each)

| File | Prompt | Images | Size | Kept |
|---|---|---|---|---|
| `proposals/figure-{1,2}.png` | `prompts/figure.txt` | 1 `../chadbjorn/proposals/a-border.png`, 2 `refs/turnaround-profile-right.png` (view 4 of `chadbjorn-turnaround.png`), 3 `style-refs/cutout-style.png` | 1728×2368 | **2** (bigger head, closer to a-border) |
| `parts/parts-body-{1,2}.png` | `prompts/parts-body.txt` | 1 figure-2, 2 style ref | 2688×1536 | **2**: head, neck, torso, leg (piece 7), shoe (10). Its arms came out bent, sheet 1's split in two |
| `parts/parts-arms-{1,2}.png` | `prompts/parts-arms.txt` | 1 figure-2, 2 style ref | 2688×1536 | **1**, piece 2 (straight whole arm) |
| `parts/parts-face-hands-{1,2}.png` | `prompts/parts-face-hands.txt` | 1 figure-2, 2 `../chadbjorn/parts/parts-face-hands-1.png` | 2688×1536 | **2**: eyes 1-5, brows 6-9, hands 16 open, 17 fist, 18 grip, 21 flat. Its mouths were front views; sheet 1 drew pairs of front eyes |
| `parts/parts-mouths-{1,2}.png` | `prompts/parts-mouths.txt` | 1 figure-2, 2 parts-face-hands-2 | 2688×1536 | **1**: six profile mouths as lower-face patches (sheet 2 was scrambled) |

Negative prompts:
- figure: `realistic, photorealistic, 3D render, anime, clean vector, gradients, front view, three-quarter view, second character, extra limbs, beard, moustache, shield, weapon, text, labels, watermark, scenery, grass, sky, white border`
- body: `assembled body, full character, complete person, front view, second character, axe, weapon, tool, text, labels, numbers, watermark, realistic, 3D render, gradients, white border, shadows, scenery, overlapping pieces, extra limbs, hand, fingers`
- arms: `hand, fingers, bent arm, elbow bent, body, torso, second character, seam, gap, text, labels, watermark, realistic, 3D render, white border, shadows`
- face/hands: `front view, both eyes, pair of eyes, head, face, full character, text, labels, numbers, watermark, realistic, 3D render, gradients, white border, shadows, overlapping pieces`
- mouths: `front view, symmetrical mouth, full face, head, nose, eyes, full character, text, labels, numbers, watermark, realistic, 3D render, gradients, white border, shadows, overlapping pieces`

The green came out #1CE433-ish, not pure #00FF00, but far enough from every colour for the keyer.

Lessons: "one whole arm hanging straight" needed a sheet of its own (in a full sheet Qwen bent it or split it);
mouths in profile come out right only as **lower-face patches** ("a small patch of the lower face seen from the side,
lips at the right edge"), with no front-view sheet among the images.

## Pieces (`pieces/`, rig pixels: 1 px = 0.0015 units, the front puppet's scale)

`head` (hair, ear, nose; no eye, brow or mouth; the area in front of the jaw is cleared for the mouth patch),
`neck`, `torso` (tunic shoulders to hem, belt knot at the front), `arm` and `leg` (each one whole drawing, bent at
elbow / knee by a weighted grid), `shoe`, `hand_{open,fist,grip,flat}`, `eyes_{open,smug,closed,scared,angry}`,
`brows_{neutral,vain,scared,frown}`, `mouth_{pout,smirk,scream,gritted,oh,flat}`. Far limbs: `*_far.png`, colour
×(0.70, 0.70, 0.78). `pieces.json` holds sizes and joints; `axes.json` the rotation axis of each bone.

`prep_side.py` also: matches the mouth patches' skin to the cheek and the hands' to the forearm, fills the open
mouths' half-keyed insides, fades the mouth patches' cheek-side edge (the lips side stays hard).

## Rig (`chadbjorn-side-cutout.blend`, object `Chadbjorn_side.rig`)

Bones: `root`, `hips`, `spine`, `neck`, `head`, `upper_arm/forearm/hand.R|L`, `thigh/shin/foot.R|L`.
**`.R` = near side** (his right, toward the camera when he faces right), **`.L` = far side**.

Draw order front to back: near hand, near arm, face, head, torso, neck, near shoe, near leg, far shoe, far leg,
far hand, far arm. Far joints sit 14 px behind the near ones.

Axes: same as the front rig. Drawings in the XZ plane, camera looks along +Y, feet on z = 0, facing +X. Every bone's
local Z points at the camera; rotation is locked to that one axis. Angles, as seen from the camera, + = counter-clockwise:
thigh / upper arm + swing forward, shin − bends the knee, forearm + bends the elbow, spine − leans forward,
foot + lifts the toe, head + tips the chin up.

Controls (custom properties, the front rig's numbers):
- `head`: `eyes` 0 open, 1 smug, 2 closed, 3 scared, 4 angry (draws its own brow: set `brows` 4); `brows` 0 neutral,
  1 vain, 2 scared, 3 frown, 4 none; `mouth` 0 pout, 1 smirk, 2 scream, 3 gritted, 4 oh, 5 flat. 9 hides.
- `hand.R` / `hand.L`: `pose` 0 open, 1 fist, 2 grip (hollow, a handle passes through), 3 flat.
- No `view` control (no back-of-head piece).

Actions: `side_run` (12 f, 6 drawings held 2 frames; frame 13 = frame 1; runs on the spot) and `side_idle` (72 f loop:
breath, chin lift with a smirk, blink). Posed on 2s: Stepped modifier, step 2, offset 1 (holds the odd-frame keys).
Run poses are tables at the bottom of `build_side_rig.py` (`CONTACT`, `DOWN`, `FLIGHT`, mirrored for the second step);
the soles touch z = 0 on contact and down (checked on the renders), 0.04 u up in flight.

Names are prefixed (`side.*` objects, `side_*` materials, collections `Side Rig` / `Side Parts`) so this file and the
front one can be appended into the same shot without clashes.

## Using it in a shot

- Append `Chadbjorn_side.rig` with the `Side Parts` collection (all pieces are parented to the rig object).
- Facing left: rig object scale X = −1. The bone names stay the same (`.R` is still the near limb; the drawing is simply mirrored).
- Moving: animate the rig object, or the `root` bone (location in its local axes; `move(x, z, f)` in the build script).
  The run cycle runs on the spot: slide the rig forward at a steady speed; the speed that plants the feet is not measured yet (tune by eye).
- Switching front ↔ side: append both puppets; key the scale of the rig object of the one not in use to 0 with
  constant interpolation (every piece is its child, so it vanishes), or key the visibility of its collections.
  Cut on the switch, ideally on a 2s boundary, with the same root position. Heights match: front head bone tip
  3.29 u, side 3.49 u (the side hair dome stands a little higher); belt ~1.39 u on both; feet on z = 0 on both.
- Camera in the .blend: ortho, 1920×1080, the sticker border is the compositor's "Border width" node (14 px).

## Known faults

- Arms are a bit thinner than the front puppet's, legs a bit shorter (the trouser leg was narrowed so it stays under
  the tunic when it swings).
- The far arm's elbow pokes out behind his back in the flight pose: correct, but the dark sleeve reads as a small hump.
- The "down" drawing is a deep crouch (the support knee bends 75° so the sole meets the ground).
- Mouth patches: the jaw line under smirk / flat is thinner than the head's outline; scream and oh insides were
  re-filled flat dark brown.
- The fist is a half-curled hand, not a tight fist.
- Brows sit in the narrow strip between fringe and eye; vain/scared reach into the fringe a little.
- No hips piece: the tunic hem covers the hip joints; extreme thigh angles (> 60° back) may show the leg's top corner.
