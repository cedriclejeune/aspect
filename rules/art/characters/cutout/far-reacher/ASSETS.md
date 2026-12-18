# Far Reacher: cutout puppet assets (2026-11-28)

Design: the redesign `../../far-reacher-turnaround-selleck.png` (prompt in `../../ANIMATION.md`); its front view is
cropped to `far-reacher-front-ref.png`. All images Qwen Image 3.0 through `tools/cutout_qwen.py`, 2 tries each.
Pieces: `prep_far_reacher.py` (in `cutout/`) → `pieces/` + `pieces/pieces.json`. Rig: `far-reacher-cutout.blend`
(`setup_project.py -- far-reacher`, then `build_rig.py -- far-reacher`; draw-order check passes). Clips:
`render/idle.mp4`, `render/jump.mp4`, `render/jacks.mp4` (frames in `render/idle/` etc.).

## Sheets

| Sheet | File (kept / other try) | Prompt | Refs | Size |
|---|---|---|---|---|
| Design figure, front | `proposals/figure-1.png` / `figure-2.png` | `prompts/figure.txt` | 1 `chadbjorn/proposals/a-border.png`, 2 `far-reacher-front-ref.png` | 1728×2368 |
| Body parts | `parts/parts-body-2.png` / `parts-body-1.png` | `prompts/parts-body.txt` | 1 `figure-1.png` | 2688×1536 |
| Face + hands | `parts/parts-face-hands-1.png` / `-2.png` | `prompts/parts-face-hands.txt` | 1 `figure-1.png` | 2688×1536 |
| Gear (hood, hair, cloak, flap, skulls, sword) | `parts/parts-gear-1.png` / `-2.png` | `prompts/parts-gear.txt` | 1 `figure-1.png`, 2 `far-reacher-front-ref.png` | 2688×1536 |
| Back-fists | `parts/hands-backfist.png` (try 2) / `hands-backfist-try1.png` | `prompts/hands-backfist.txt` | 1 hands row of `parts-face-hands-1.png`, 2 `style-refs/cutout-style.png` | 2688×1536 |
| Torso edit (rejected) | `parts/edit-torso-1.png`, `-2.png` | `prompts/edit-torso.txt` | 1 torso on green ×1.9 | 2048×1536 |
| Eyes without brows (rejected) | `parts/parts-eyes-1.png`, `-2.png` | `prompts/parts-eyes.txt` | 1 eyes row of the face sheet, 2 `figure-1.png` | 2688×1024 |

Negative prompts are in the prep/guide pattern (NEW_CHARACTER.md 2.1-2.5), plus `sword, shield, full beard, shirt,
tunic` on the figure, `wolf, fur, cloak` on the body sheet, `moustache, beard` on the face sheet.

## Pieces (`pieces/`)

Numbers are the cut order of `tools/cutout_extract.py` (`build/far-reacher/body2`, `face1`, `gear1`).

| Piece | File | Source | Treatment in prep |
|---|---|---|---|
| head (blank face) | `head.png` | body-2 #1 | ears cut off (the hair covers the sides), ×1.1; its "top" moved up to the hood's ears (head bone + camera) |
| neck | `neck.png` | body-2 #2 | ×0.7 |
| torso (chest hair, strap, belt) | `torso.png` | body-2 #3 | upper-arm stubs cut off along two lines, marker line redrawn on the cut |
| hips (trouser top) | `hips.png` | body-2 #4 | ×0.85 |
| arm (whole, wrist wrap) | `arm.png` | body-2 #5 (his right) | hand stub cut (`cut_hand`), ×1.12; left = mirror |
| leg (trouser + boot shaft) | `leg.png` | body-2 #7 (his right) | stretched ×1.35 in height only (sheet legs too short); left = mirror |
| foot (front boot) | `foot.png` | body-2 #11 | ×1.05; left = mirror |
| eyes open / smug / closed / scared / angry (r, l) | `eyes_*_{r,l}.png` | face-1 #1-2 / 3-4 / 10-11 / 6-7 / 8-9 | brows drawn on open and smug cut off (rows 64-84); angry keeps its own brows (brows control "none"); despilled |
| brows neutral / vain / scared / frown (r, l) | `brows_*_{r,l}.png` | face-1 #12-13 / 14-15 / 16-17 / 18 (frown r = mirrored l) | despilled |
| mouth pout / smirk / scream / gritted / oh / flat | `mouth_*.png` | face-1 #19-24 | the moustache is drawn into every mouth: no separate moustache piece |
| hand open / fist / grip / flat (r; l mirrored) | `hand_*_{r,l}.png` | face-1 #25-28 | ×0.40 |
| hand backfist (r, l) | `hand_backfist_{r,l}.png` | `parts/hands-backfist.png` | `hands_backfist.py far-reacher` |
| hood (wolf head, fangs) | `hood.png` | gear-1 #1 | extra, slot `hat`, bone head; fang tips just over the brows |
| hair (copper mass) | `hair.png` | gear-1 #2 | extra, slot `ear` (behind the head, the face covers its middle), bone head |
| cloak | `cloak.png` | gear-1 #3 | extra, slot `back`, bone spine, hung from the torso's top |
| flap (leather apron) | `flap.png` | gear-1 #5 | extra, slot `forearm` (unused by the arms: behind them, in front of the torso), bone hips |
| skulls (three) | `skulls.png` | gear-1 #6 | extra, slot `belt_gear`, bone hips, his right hip |
| sword (two-handed, point down) | `sword.png` | gear-1 #4 | NOT rigged; `"grip"` point in its pieces.json entry, for `held()` in a shot |

`_config`: name `FarReacher`, face spots, `ears: false`, `leg_top: -20`, `foot_in_leg: false`, the five extras.

## Missing

- Sword in hand: a prop only (build_rig has no held-weapon rig; shots use `held()`).
- Head from behind (`head_back`), profile head, side-view set.
- A moustache piece of its own (it lives in the mouths; fine for the six mouths, but a new mouth must carry it too).

## Known faults

- The hood sits on top of the skull like a hat; it does not wrap down round the face as in the design (the fur sides
  of the hood are missing: the hair does that job). A hood piece with fur cheek-flaps would be closer.
- Shoulders are round balls (the sheet's whole arm starts with a big deltoid); they show as discs over the chest
  when the arms rise (jacks).
- Legs are stretched 1.35× in height from a short sheet leg: the boots look tall, the trousers a bit long.
- Only one front boot piece; the boot top overlaps the boot shaft (visible joint at the ankle).
- Eyes: the open/smug pieces had their brows cut off by row; small remnants of the cut can show at the top edge, and
  the smug lid has a flat top. Closed eyes are thin lines (no joints computed).
- Back-fists are plainer than the palm hands and show finger segments (as with the goblin).
- The grip hand's hole is small (near the top), not a clean round hole.
