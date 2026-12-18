# Hilda: cutout assets

Halfling Templar puppet, built 2026-11-28 with [NEW_CHARACTER.md](../NEW_CHARACTER.md). Rig: `hilda-cutout.blend`
(`build_rig.py -- hilda`, 17 bones, 47 pieces, draw-order check passes). Clips: `render/idle.mp4`, `render/jump.mp4`,
`render/jacks.mp4`. Pieces: `pieces/` + `pieces.json`, written by `../prep_hilda.py` (the commands that cut the sheets
are in its docstring; the cut pieces live in the git-ignored `build/hilda/`).

Every Qwen call: Qwen Image 3.0 through `tools/cutout_qwen.py`, 2 tries, both kept in `parts/` or `proposals/`.

## Sheets

| Sheet | File (kept) | Prompt | Refs | Size | Notes |
|---|---|---|---|---|---|
| Design source | `hilda-front-ref.png` | — | front view cropped from `../../hilda-turnaround-flat.png` (0,0,840,1536) | — | |
| Design figure | `proposals/figure-1.png` (2 = spare) | `prompts/figure.txt` | 1 `chadbjorn/proposals/a-border.png`, 2 `hilda-front-ref.png` | 1728×2368 | full gear, sticker border; try 1 kept (wider arm gaps) |
| Body parts | `parts/parts-body-1.png` (2 = spare: head has a mouth) | `prompts/parts-body.txt` | 1 the figure | 2688×1536 | 13 asked; legs came in joined pairs, torso with sleeve stubs |
| Torso edit | `parts/edit-torso-2.png` (1: stubs left) | `prompts/edit-torso.txt` | 1 the torso on green at 1.4× (`build/hilda/edit-torso-in.png`) | 1536×1536 | sleeve stubs → rounded shoulders |
| Face + hands | `parts/parts-face-hands-2.png`; flat hand from `-1.png` | `prompts/parts-face-hands.txt` | 1 the figure | 2688×1536 | sheet 2: eyes apart from brows; its flat hand has a hole, so sheet 1's |
| Back-fists | `parts/hands-backfist.png` (2 = spare) | `prompts/hands-backfist.txt` | 1 hands row of face sheet 2, 2 `style-refs/cutout-style.png` | 2688×1536 | |
| Gear | `parts/props-1.png` (pack, pouch, axe); `parts/props-2.png` (sling) | `prompts/props.txt` | 1 the figure, 2 `hilda-front-ref.png` | 2688×1536 | sheet 1's sling has two loose ends |

Negative prompts: figure `realistic, photorealistic, 3D render, anime, clean vector, gradients, second character, extra limbs, text, labels, watermark, scenery, grass, sky, boots, shoes`;
body `… (guide 2.2) …, axe, weapon, tool, pack, rocks, frying pan`; face (guide 2.3); back-fists (guide 2.4);
torso edit `sleeves, sleeve stubs, arms, hands, head, legs, braids, pouch, axe, text, labels, watermark, realistic, 3D render, white border, shadows`;
props `person, character, body, head, hands, second pack, text, labels, numbers, watermark, realistic, 3D render, gradients, white border, shadows, scenery, overlapping pieces`.

## Pieces (`pieces/`)

Scales in `prep_hilda.py`: `SCALE` 1.14 on everything (she stands 0.68 × Chadbjorn, head top to sole, beanie left
out), `FACE_SCALE` 0.27, `HAND_SCALE` 0.33, `PROP_SCALE` 0.68 (pack ×1.3, pouch ×0.75, axe ×0.85).

| Piece | Source (cut number) | Notes |
|---|---|---|
| `head` | body-1 #1 (bare head) + #2 (beanie) composed | the beanie is baked on, brim at head y 128 (see faults) |
| `neck` | body-1 #5 | |
| `torso` | torso edit 2 #1 | scaled to the sheet torso's skirt width; tunic to the hem, belt, laced collar, pack straps |
| `hips` | body-1 #7 | brown shorts top, behind the legs |
| `arm` | body-1 #8 | sleeve to the wrist (no hand drawn), mirrored for the left |
| `leg` | body-1 #12, left half | leg and bare foot in one drawing (`foot_in_leg`), mirrored for the left; ankle = narrowest row |
| `foot` | crop of `leg` below the ankle | layout only (ground, toe), never drawn |
| `eyes_{open,smug,closed,scared,angry}_{r,l}` | face-2 #1-10 | smug = half-closed; angry draws its own brows |
| `brows_{neutral,vain,scared,frown}_{r,l}` | face-2 #11-18 | vain = cheeky (one raised) |
| `mouth_{pout,smirk,scream,gritted,oh,flat}` | face-2 #19-24 | pout = her warm closed smile, smirk = toothy grin |
| `hand_{open,fist,grip}_{r,l}` | face-2 #25-27 | `_l` mirrored; grip tilted, real hole |
| `hand_flat_{r,l}` | face-1 #34 | side view, fingers together |
| `hand_backfist_{r,l}` | `parts/hands-backfist.png` via `hands_backfist.py hilda` | plainer than the palm hands |
| `braid_r`, `braid_l` | body-1 #3, #4 | extras: bone `head`, slot `ear` (tops tucked behind the head, over the torso) |
| `pack` | props-1 #1 | extra: bone `spine`, slot `back`; rocks heaped above the beanie, frying pan on her right |
| `pouch` | props-1 #4 | extra: bone `spine`, slot `belt_gear`, on the belt at her right hip |
| `hip_axe` | props-1 #2 | extra: bone `spine`, slot `belt_gear`, head down at her left hip (her own design; the props library's `axe_hand` is upright and plainer) |
| `sling` | props-2 #2 | not rigged: for `held()` in a shot |

## Missing

- Head from behind (`head_back`) and profile head (`head_side`): not made.
- Side-view set: not made.
- The sling held and whirled (hand + sling piece for a throw), a rock in hand: not made.
- Beanie as a separate piece: drawn (body-1 #2) but baked into the head (see faults).

## Known faults

- Beanie baked into the head: `build_rig.py` frames the camera on the head piece's top and ignores extras, so a separate
  hat would be cut off at the top of the jump. Cost: the beanie cannot come off or be swapped.
- Braids, pack, pouch and axe are rigid on their bones: the braids turn with the head but do not swing; the pack does
  not bounce. A braid bone (like the goblin's ears) would need a rig feature for extras with their own bone.
- Legs are short and stubby: the jump's knee tuck barely shows.
- The hips (shorts) piece shows a dark outline between the legs when they spread; it reads as the crotch seam.
- Line a bit thinner and neater than Chadbjorn's figure (as the guide warns); the back-fists flatter than the other hands.
- The leg pair cut leaves a short stub of the joining line at the top of the leg, hidden under the tunic hem.
