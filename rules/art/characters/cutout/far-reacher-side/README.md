# Far Reacher, side view (cutout puppet)

Right profile, facing screen right. Companion to `../far-reacher/`. Method and conventions: `../chadbjorn-side/README.md`.

## Rebuild

```
.venv/bin/python rules/art/characters/cutout/far-reacher-side/prep_side.py
flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/far-reacher-side/build_side_rig.py
flatpak run org.blender.Blender --gpu-backend opengl -b ABS/far-reacher-side/far-reacher-side-cutout.blend \
    --python ABS/cutout/render_clip.py -- far-reacher_side_run ABS/build/far-reacher-side/clip-run 1-12
flatpak run org.blender.Blender --gpu-backend opengl -b --python ABS/cutout/encode.py -- ABS/build/far-reacher-side/clip-run ABS/far-reacher-side/render/run.mp4 24 8
```

## Images (Qwen Image 3.0, prompts in `prompts/`)

- Figure: `proposals/figure-{1,2}.png` (`prompts/figure.txt`; refs `refs/turnaround-profile-right.png`, the front figure, the style ref).
- Kept sheets: head (with hair), torso, leg, boot from `parts-body-2`; hood, cloak, skulls from `parts-gear-1`;
  flap from `parts-gear-2`; eyes, brows, hands from `parts-face-hands-1`; mouths (moustache drawn in) from `parts-mouths-2`.
- The arm and the sword are the FRONT puppet's pieces (the arms sheet was never drawn: the Model Studio budget ran out).
  A straight hanging arm reads the same from the side.
- The torso sheet drew the near upper arm onto the torso. A Qwen edit with the arm still in the reference kept it (`parts/torso-edit-{1,2}`); the one that worked erased the arm to green first and asked Qwen to fill the back (`parts/torso-edit-b-1.png`, prompt in `prompts/edit-torso-2.txt`). `prep_side.py` keys it back onto the sheet's grid (`load_torso`); the old paint-out `fix_torso` is no longer used.
- The head sheet has the whole mane: `prep_side.py` cuts the hair behind `HAIR_CUT` (wavy edge), the neck stump is extended `NECK_EXT` px (the drawn rows mirror-tiled, rim trimmed, front edge tapering back) so its fade lies on the chest, and the hood is
  scaled up (`HOOD_W` 760) so the pelt covers the back of the head and meets the cloak, as on the turnaround.
- `mantle`: the cloak's top cut out (`MANTLE_X`, `MANTLE_Y`, ragged fade) and drawn in front of the near arm, so the
  pelt drapes over the back of the shoulder. It rides the `cloak` bone.

## Rig (`far-reacher-side-cutout.blend`, object `FarReacher_side.rig`)

Bones as Chadbjorn's side rig, plus `cloak` → `cloak_tip` (the wolf pelt down his back, a weighted grid; parent spine).
`.R` = near side, `.L` = far side. Angles seen from the camera, + = counter-clockwise: thigh / upper arm + forward,
shin − bends the knee, forearm + bends the elbow, spine − leans forward, foot + lifts the toe, head + chin up,
cloak − swings the hem back.

Controls: `head` `eyes` / `brows` / `mouth` (front-rig numbers, 9 hides); `hand.R|L` `pose` 0 open, 1 fist, 2 grip, 3 flat, 4 backfist (the front puppet's `hand_backfist_r` turned wrist up: back of the fist, no fingers; the run puts the far (left) fist on it, the sword fist stays a plain fist);
`hand.R` `sword` 1 shown / 0 hidden. The sword hangs on `hand.R` at the fist's grip; the far fist is placed on the hilt
by a small 2D IK in the build script (sword held across the chest, point up and forward).

## Actions (posed on 2s, keys on odd frames)

| Action | Frames | |
|---|---|---|
| `far-reacher_side_run` | 1-12 loop | long low strides, one planted drawing per step; arms swing against the legs, sword in the near fist; cloak streaming; runs on the spot (move the rig on 2s) |
| `far-reacher_side_greatsword_run` | 1-12 loop | the run's legs, body and cloak; both fists on a two-handed sword (`greatsword.png`, from `make_greatsword.py`), the arms only sway; tune with the `GS_*` values in the builder. Keys `hand.R` `sword` 2; the far hand stays behind the body and the sword |
| `far-reacher_side_idle` | 1-72 loop | sword at rest across the chest, breathes twice, smirk, blink |
| `far-reacher_side_hide` | 1-48 loop | flat against a wall at his back (screen left), chin up, sword upright on the chest, hard breathing, a scared glance |

Renders: `render/run.mp4`, `render/idle.mp4`, `render/hide.mp4`.

## Using it in a shot

Append `FarReacher_side.rig` with its parts collection. Facing left: rig object scale X = −1. Slide the rig forward
while the run plays (speed tuned by eye). Feet on z = 0, same height as the front puppet; scale with `cast.scale("far-reacher")`.

## Known faults

- Draw depths come from the script's own `LAYER` table, not `draw_order.py`.
- Bent limbs: the lower half of each arm/leg grid sits 0.001 u nearer the camera, otherwise EEVEE drew a black patch
  where the folded grid overlapped itself (fixed 2026-11-28, same fix in the Kramus, Zug and goblin side builds).
- A soft light seam under the chin where the hair meets the neck; a few green-fringe pixels in the hair.
