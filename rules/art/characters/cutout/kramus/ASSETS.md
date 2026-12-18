# Kramus: cutout assets

Old bald one-eyed dwarf in a long navy robe. Built 2026-11-28 with [NEW_CHARACTER.md](../NEW_CHARACTER.md).
Rig: `kramus-cutout.blend` (`build_rig.py -- kramus`, 17 bones, 45 pieces, draw-order check passes).
Clips: `render/idle.mp4`, `render/jump.mp4`, `render/jacks.mp4`. Height: 2.43 rig units, head top to sole, against
Chadbjorn's 3.29 (0.74).

Every image is Qwen Image 3.0 (`tools/cutout_qwen.py`), 2 tries each. Prompts in `prompts/`.

## Sources

| Sheet | File | Prompt | Refs | Kept |
|---|---|---|---|---|
| Front reference | `kramus-front-ref.png` | — | cropped from `../../kramus-turnaround.png` (x 80-760) | — |
| Design figure, on grey | `proposals/figure-1.png` (try 2: `figure-2.png`) | `figure.txt` | 1 `chadbjorn/proposals/a-border.png`, 2 `kramus-front-ref.png` | try 1 (arms out, hands open; try 2 has fists) |
| Body sheet | `parts/parts-body-{1,2}.png` | `parts-body.txt` | 1 the figure | 2 for the body; 1 for the sash ends |
| Head + gear sheet | `parts/parts-head-{1,2}.png` | `parts-head.txt` | 1 the figure | 1 (cleaner pack frame, smaller beard tufts) |
| Face + hands sheet | `parts/parts-face-hands-{1,2}.png` | `parts-face-hands.txt` | 1 the figure, 2 `style-refs/cutout-style.png` | 2 for eyes, brows, mouths; 1 for hands |
| Back-fists | `parts/hands-backfist.png` (try 1: `hands-backfist-try1.png`) | `hands-backfist.txt` | 1 the hands row of `parts-face-hands-1.png`, 2 `style-refs/cutout-style.png` | try 2 (thumbs on the correct sides) |
| Torso edit | `parts/edit-torso.png` (try 1: `edit-torso-try1.png`) | `edit-torso.txt` | 1 the body-2 torso on green | try 2 (sleeve stubs gone, sash wrap kept) |

Cut with `tools/cutout_extract.py` into `build/kramus/cut-*` (numbers below), then `prep_kramus.py` (see its docstring
for the commands). Everything is scaled by `K = 0.88` last, to bring him to about 3/4 of Chadbjorn.

## Pieces (`pieces/`, named in `pieces.json`)

| Piece | File | Source (sheet #piece) | Notes |
|---|---|---|---|
| head | `head.png` | head-1 #1, ×0.9 | bald, ears drawn on, blank face but the **eye patch and strap drawn in** |
| neck | `neck.png` | head-1 #2, squashed to 110 px | hidden by the beard |
| torso | `torso.png` | `edit-torso.png` (body-2 #1 edited) fitted to 730×1090 | the whole robe, shoulders to hem: sash, knot, scale apron, sash ends drawn in; waist joint set at the sash |
| hips | `hips.png` | body-2 #4 | behind the legs and under the robe: never seen |
| arm (R; L mirrored) | `arm.png` | body-2 #2, ×0.8 | navy sleeve, shoulder to cuff, no hand |
| leg (R; L mirrored) | `leg.png` | body-2 #5 | navy trouser leg tucked into the boot, one drawing hip to toe (`foot_in_leg`) |
| foot | `foot.png` | the boot cut from `leg.png` | not drawn (`foot_in_leg`); its entry only sets the ground for build_rig |
| beard (extra, slot `beard`, head bone) | `beard.png` | head-1 #3, ×0.9 | moustache, beard, four beaded braids |
| pack (extra, slot `back`, spine) | `pack.png` | head-1 #4, ×1.25 | wooden frame with the parchment roll across the top |
| sash_ends (extra, slot `belt_gear`, spine) | `sash_ends.png` | body-1 #4, ×0.75 | knot and two hanging ends, over the ones drawn on the torso |
| spear (prop, not rigged) | `spear.png` | head-1 #5, turned upright | leaf blade up; not in `pieces.json` |
| eyes_{open,smug,closed,scared,angry}_r | `eyes_*_r.png` | face-hands-2 #3, #4, #5, #1, #6, ×0.21 | his only eye (image left); #1 was a pair, the left eye kept |
| eyes_*_l | `eyes_*_l.png` | 8×8 transparent | the eye under the patch: nothing to swap |
| brows_{neutral,vain,scared,frown}_{r,l} | `brows_*.png` | face-hands-2 #7/8, #9/10, #11/12, #13 split, ×0.42 | white, bushy; the `_l` brow sits over the patch |
| mouth_{pout,smirk,scream,gritted,oh,flat} | `mouth_*.png` | face-hands-2 #14-19, ×0.42 | each drawn with a bit of moustache on top, over the beard's |
| hand_{open,fist,grip,flat}_{r,l} | `hand_*.png` | face-hands-1 #20, #21, #24, #25, ×0.6; `_l` mirrored | grip has a real hole |
| hand_backfist_{r,l} | `hand_backfist_*.png` | `hands-backfist.png` via `hands_backfist.py kramus` | fitted to the fist's height |

`_config`: name Kramus, head_scale 0.9, face spots (eye_r on the open eye, eye_l on the patch), no separate ears,
`leg_top` = the hip joint (no leg stretch), `foot_in_leg`, the three extras.

## Rig choices

- **Robe**: the torso piece is the whole robe down to the shins, on the spine bone. The legs (trouser + boot) hang
  behind it (draw order: torso in front of the legs), so standing he shows only a strip of trouser and the boots; on
  the jumps and jacks the legs swing out from under a rigid robe. A separate hem piece over the legs would need a slot
  between `torso` and the legs that bends with both thighs; this is simpler and reads well.
- **Eye patch**: drawn on the head piece, so it never drifts and needs no state. Only the eye on the open side swaps.
  The face sheet asked for single eyes ("he has only ONE eye ... no eye patch").
- **Side of the patch**: the turnaround, `kramus.png` and both generated figures put the patch on the **image right**,
  which is anatomically his LEFT eye (and the profile views agree). The brief said "right eye"; I followed the design
  sheets. To flip: mirror `head.png`, swap the `eye_r`/`eye_l` and `brow_r`/`brow_l` spots in `prep_kramus.py`, and
  move the real eyes to `_l` (the rig mirrors nothing in the face).

## Missing

- No head from behind (`head_back`), no profile head, no side-view set.
- The spear is not held: `build_rig.py` extras pin only to torso/head/neck/hips, not to a hand. In a shot, hold it with
  `held()` as shot 00 does (the grip hand `hand_grip_r` has the hole for the shaft). The shared library's
  `props/pieces/spear_leaf.png` would also do; his own `spear.png` matches his drawing.
- No secondary motion on the braids or sash ends (both are rigid on their bone).

## Known faults

- The line is thinner and the fills flatter on the parts sheets than on the figure (the known Qwen drift); the robe is
  a fairly flat navy.
- Torso: after the edit it came out narrower; fitting it back to the old box squashes it about 20 % vertically (the
  scales look a bit squat).
- Mouths carry a little moustache of their own, laid over the beard's: in close-up the two moustaches show a seam.
- The eye is small next to the big beard; `EYE_SCALE` 1.75 already applies.
- Brows of the "scared" and "frown" pairs are uneven (one was cut from a touching pair).
- On the jump's top frame the beard swings with the head over the sash: fine at this size, watch it in close-ups.
- Back-fists are plainer than the palm-side fists (known failure).

**Eye patch: over his LEFT eye (confirmed by the user 2026-11-28), as on every design sheet.**
