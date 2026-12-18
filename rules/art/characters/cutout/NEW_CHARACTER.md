# New cutout character: asset list and prompt kit

Working reference for a puppet like `chadbjorn/` and `goblin/`. Pipeline and history: `CUTOUT.md`.
Folder: `CHAR/` with `CHAR-front-ref.png`, `proposals/`, `parts/`, `prompts/`, `pieces/`, `render/`.
Every prompt is saved as `CHAR/prompts/NAME.txt` and the kept result as `CHAR/parts/NAME.png` (or `proposals/`).

Generate: `.venv/bin/python tools/cutout_qwen.py --prompt CHAR/prompts/NAME.txt --neg "..." --ref A --ref B --size "W*H" --count 2 --out build/NAME.png`
(Qwen Image 3.0, 3 refs max). Always 2 tries, look at both, keep one.

## 1. Asset list

| # | Asset | File | Refs | Size |
|---|---|---|---|---|
| 0 | Character sheet / turnaround (design source) | `../CHAR-turnaround.png` → crop front view to `CHAR/CHAR-front-ref.png` | — | — |
| 1 | Design figure, front, on grey | `proposals/figure-N.png` | 1 an existing figure (`chadbjorn/proposals/a-border.png`) for rendering, 2 `CHAR-front-ref.png` | 1728×2368 |
| 2 | Body parts sheet | `parts/parts-body-N.png` | 1 the figure | 2688×1536 |
| 3 | Face + hands sheet | `parts/parts-face-hands-N.png` | 1 the figure (2 `style-refs/cutout-style.png` if the figure's line is weak) | 2688×1536 |
| 4 | Back-fists (closed fist, back of hand) | `parts/hands-backfist.png` | 1 the hands row cropped from sheet 3, 2 `style-refs/cutout-style.png` | 2688×1536 |
| 5 | Fixes as edits (one piece each, as needed) | `parts/NAME.png` | 1 the piece (or assembly) on green | 1536×1536 or the piece's ratio |
| 6 | Optional: head from behind | `parts/head-back.png` | 1 the head piece on green | 1536×1536 |
| 7 | Optional: hats, props | `parts/props.png` | 1 the figure or head piece | 2688×1536 |
| 8 | Later: side view set (figure, body, arms, face-hands, mouths) | `../CHAR-side/` | see `chadbjorn-side/prompts/`; for the arms, end each arm as in 2.2 (not "a rounded cap", which draws a skin stub) | — |

Pieces the rig expects (names in `pieces.json`, written by `prep_CHAR.py`):
- body: `head` (blank face), `hair` (if separate), `ear` (if separate; his LEFT ear, the right is mirrored), `neck`, `torso`, `hips`, `arm` (whole, shoulder→wrist), `leg` (whole, hip→ankle, or hip→toes with `foot_in_leg`), `foot` (front view, his right; left mirrored);
- face: `eyes_{open,smug,closed,scared,angry}_{r,l}`, `brows_{neutral,vain,scared,frown}_{r,l}`, `mouth_{pout,smirk,scream,gritted,oh,flat}`. Keep these names even when the expression differs (goblin: pout = sneer, smirk = nasty grin). `eyes_angry` draws its own brows (brows control set to "none");
- hands: `hand_{open,fist,grip,flat,backfist}_{r,l}`, wrist at the bottom, `_l` = mirrored `_r` (back-fists: the drawn pair, see 2.4);
- optional: `head_back`; `_config` entry (name, head scale, face spots, ears, leg_top, foot_in_leg).

## 2. Prompt templates

Placeholders: `{CHAR}` short description ("the boy", "the goblin"), `{SKIN}` skin colour words, `{CLOTHES}`, `{HEAD}`, `{HANDS}` hand look ("skinny hands with long fingers", "big knobbly olive-green goblin hands with long bony fingers").

### 2.1 Design figure (front, on grey)

Neg: `realistic, photorealistic, 3D render, anime, clean vector, gradients, second character, extra limbs, weapon, shield, text, labels, watermark, scenery, grass, sky`

```
2D cutout animation character, front view, drawn entirely in the style of image 1: the same rough black marker outline, the same colour fills laid in with visible crayon strokes, the same loose scribbled shading and the same white die-cut sticker border round the whole silhouette; image 1 gives style only, copy none of its {IMAGE1_SUBJECT}. Character design from image 2: {CHAR_DESCRIPTION: build, proportions, head, face, expression}. {SKIN} skin with darker shading. {HANDS}, {FEET}. {CLOTHES}. POSE for rigging: standing straight, facing us, arms held a little away from the body with a clear gap under each arm, hands open and empty, legs slightly apart with a gap between them, whole body in frame, centred. Plain flat light grey background. Only one {SPECIES}. No weapon. No text.
```
Sticker border optional (the rig adds its own in the compositor); without it use "No white border: the black outline is the edge of the figure." Do not ask for chroma here: border and chroma takes come out as different drawings.

### 2.2 Body parts sheet

Neg: `assembled body, full character, complete person, second character, weapon, tool, text, labels, numbers, watermark, realistic, 3D render, gradients, white border, shadows, scenery, overlapping pieces, extra limbs, hands, wrist stubs`

```
Cutout puppet parts sheet for 2D cutout animation: the {CHAR} of image 1 taken apart into separate body pieces, laid out in a tidy grid, every piece clearly apart from the others with wide empty space between them, nothing touching or overlapping. Draw every piece exactly in the style, colours and proportions of image 1, front view, with its rough black marker outline and crayon texture. Each piece has a closed black outline all round and ends where it joins another piece in a rounded cap, drawn complete, so it can turn under the next piece. No white border round the pieces. Plain flat pure bright green background (#00FF00), one even colour, no shadows.
TOP ROW, left to right: 1 the HEAD seen from the front {WITHOUT EARS / WITHOUT HAIR} and with a BLANK FACE: {HEAD: skull, nose, cheeks, chin}, {smooth skin where the ears would be}, but no eyes, no eyebrows, no mouth; 2 the {HAIR alone, as a separate cap, no head under it | RIGHT EAR alone, its base rounded}; 3 {the LEFT EAR alone, the same ear facing the other way}; 4 the NECK, a short {SKIN} cylinder; 5 the TORSO: {TOP CLOTHES} from the shoulders down to the belt, the shoulders bare and rounded, no arms, no sleeve stubs, no head, no legs.
MIDDLE ROW: 6 the HIPS: the top of the {TROUSERS} with the belt; 7 a WHOLE RIGHT ARM hanging straight down, ONE continuous piece from the rounded shoulder to the wrist, {SLEEVE AND FOREARM}, ending at the wrist with the cuff of the sleeve (or the bare wrist) closed by its own black outline, no hand, no wrist stub, no patch of bare skin below the cuff; 8 the WHOLE LEFT ARM, the same.
BOTTOM ROW: 9 a WHOLE RIGHT LEG standing straight, ONE continuous piece from the hip to the ankle: {TROUSER LEG, SHIN, WRAPS}, no foot; 10 the WHOLE LEFT LEG, the same; 11 the RIGHT {SHOE / BARE FOOT} seen from the FRONT as he stands facing us, the toes pointing toward the viewer and turned slightly outward to the left, the ankle on top; 12 the LEFT {SHOE / FOOT}, the same turned outward to the right.
{N} pieces in all, each drawn once. No full character, no assembled body, no text, no numbers, no labels.
```
If the ankle shows (bare feet, short trousers), plan leg + foot as one piece (2.5, leg-foot edit).

### 2.3 Face + hands sheet

Neg: same as 2.2, plus `head, face, skin patch`.

```
Cutout puppet parts sheet for 2D cutout animation: replacement face pieces and hands for the {CHAR} of image 1, laid out in a tidy grid, every piece clearly apart from the others with wide empty space between them, nothing touching. Draw every piece exactly in the style, colours and size of image 1's face and hands, front view, with its rough black marker outline and crayon texture. Only the pieces themselves, no heads, no faces around them, no skin patches behind them. Every piece has a closed black outline. No white border. Plain flat pure bright green background (#00FF00), one even colour, no shadows.
ROW 1, EYES, each a matching pair of {EYE LOOK} with dark pupils, the two eyes side by side but apart, no eyebrows on them: 1 open, {calm / mean}; 2 half-closed, {smug / sly}; 3 closed, two curved lines; 4 wide open, terrified, tiny pupils; 5 narrowed and {angry / furious}.
ROW 2, EYEBROWS, each a pair of {BROW LOOK}, the two brows apart: 6 neutral; 7 one raised, one level, {vain / scheming}; 8 both raised high, scared; 9 both pulled down into a frown.
ROW 3, MOUTHS, each alone with its lips: 10 {POUT: the character's resting mouth}; 11 {SMIRK: a smug or nasty closed/toothy smile}; 12 wide open screaming, {teeth and} tongue showing; 13 gritted teeth with effort; 14 a small open "oh" of surprise; 15 a flat closed line.
ROW 4, HANDS, {HANDS}, each cut at the wrist with a rounded cap, the wrist at the bottom: 16 open, fingers spread, palm facing us; 17 tight fist; 18 hand clenched around an empty round hole, as if holding a thick handle, the hole showing the green background, no tool in it; 19 flat hand, fingers together, seen from the side.
No full character, no head, no tool, no weapon, no text, no numbers, no labels.
```
Order in the cut = reading order; list every piece's name in that order in `prep_CHAR.py` (`NAMES`, see far-reacher-side/prep_side.py): prep renames the cut files to them, unused pieces included. Each eye and brow comes out as two numbered pieces (r, l).

### 2.4 Back-fists

Refs: 1 the hands row cropped from the kept face-hands sheet (bottom ~600 px), 2 `style-refs/cutout-style.png`.
Neg: `fingers, fingertips, fingernails, palm, open hand, pointing finger, arm, forearm, sleeve, body, head, face, weapon, tool, text, labels, numbers, watermark, realistic, photorealistic, 3D render, gradients, white border, shadows, scenery, extra hands`

```
Cutout puppet pieces for 2D cutout animation: two closed fists of the {CHAR} whose hands are in image 1, seen from the BACK of the hand. Draw them exactly in the style, colours and size of the hands in image 1: {HANDS}, the same rough black marker outline, the same crayon texture; image 2 gives style only, copy none of its characters. Each fist is seen straight from the back: we see the back of the hand and the row of four rounded knuckles along the top, the fingers curled under the palm and completely hidden, NO fingers and NO fingertips visible, the thumb folded flat along the side of the fist, only its edge showing. Each hand is upright, the knuckles at the TOP and the wrist at the BOTTOM, the wrist cut straight across with a rounded cap, no forearm, no sleeve. The two side by side, mirror images, the same size, wide empty space between them, nothing touching. Every piece has a closed black outline. No white border. Plain flat pure bright green background (#00FF00), one even colour, no shadows. No text, no labels.
```
Side by anatomy: his RIGHT back-fist has the thumb on the image LEFT (outer side). Cut and scale: `hands_backfist.py CHAR` (to the height of `hand_fist_r.png`).

### 2.4b Inside fist (side view)

The closed fist of the profile puppet seen from its palm side: curled fingers, fingertips and the thumb across them
(the side fists so far show the outside). Refs: 1 `CHAR-side/parts/ref-hands-side.png` (the side puppet's
`hand_fist`, `hand_open`, `hand_grip` pieces at 2× on green), 2 `style-refs/cutout-style.png`. Size 2048×1536,
2 tries. Prompt: `CHAR-side/prompts/hand-fist-inside.txt`; result `CHAR-side/parts/hand-fist-inside-{1,2}.png`.
Neg: `open hand, spread fingers, pointing finger, second hand, two hands, arm, forearm, sleeve, body, head, face, weapon, tool, handle, text, labels, numbers, watermark, realistic, photorealistic, 3D render, gradients, white border, shadows, scenery`

```
Cutout puppet piece for 2D cutout animation: one closed fist of the character whose hands are in image 1, seen from the side, from the INSIDE of the hand (the palm side, the side that faces his body). Draw it exactly in the style, colours, skin and size of the hands in image 1, with the same rough black marker outline and crayon texture; image 2 gives style only, copy none of its characters. The fist hangs down like the fist in image 1: the wrist at the TOP, cut straight across with a rounded cap, no forearm, no sleeve; the knuckles at the BOTTOM. We see the inside of the fist: the four fingers curled tight into the palm, their bent middle joints and their fingertips with small fingernails tucked in a row, and the thumb folded across the front of the curled fingers, its tip and nail showing, the thumb toward the image RIGHT. One fist only, in the middle of the picture, with wide empty space around it. A closed black outline all round. No white border. Plain flat pure bright green background (#00FF00), one even colour, no shadows. No text, no labels.
```
Generated for all six side puppets on 2026-11-29 (Chadbjorn, goblin, Hilda, Kramus, Zug, Far Reacher).

### 2.5 Edits (fix one piece)

Neg: `hand, foot, shoe, second limb, body, seam, cut line, gap, text, labels, watermark, realistic, 3D render, white border, shadows` (drop what the piece should contain).

```
Edit the cutout puppet piece in image 1: {WHAT IT IS NOW}. Make only this change: {THE ONE CHANGE}. Keep the same length, width, position, colours, crayon texture and rough black outline, {ENDS: the wrist end closed by the cuff's own outline, no hand, no wrist stub, no bare skin below the cuff}, and the plain flat bright green background.
```
Used for: sleeve stubs off the torso; hips cut down to the waistband; upper+lower limb assembled at rest → "redraw it as ONE continuous arm, a single seamless drawing from the shoulder to the wrist ... remove every cut line, seam, gap, step or doubled outline where the two pieces meet" (feed the assembly on green at 2×); leg + foot → one leg with a smooth ankle.

### 2.6 Single pieces (head from behind, shoe, hat, prop)

```
Cutout puppet piece for 2D cutout animation: {THE PIECE} of the {CHAR} in image 1 seen from {VIEW}: {WHAT SHOWS}, {WHAT MUST NOT SHOW}. Exactly the same size, shape, outline, colours and crayon texture as {THE MATCHING PIECE} in image 1, the same rough black marker outline. Only {THE PIECE}, {NOTHING ATTACHED}. Plain flat pure bright green background (#00FF00), one even colour. No text.
```
Head from behind: "the back of his hair, the nape below it, both ears seen from behind, no face visible at all, no neck below the nape". Hats: "seen from the front, alone, with no head inside it, as wide as the head in image 1". Several props on one sheet: "side by side, the same size, wide empty space between them".

## 3. Checks on every result

- Background pure green: corner pixel about (15-30, 215-220, 25-40). Olive or yellowish drift → regenerate (keying fails). Skin greenness `g - max(r, b)` must stay under ~40 for green-skinned characters (goblin: 0-20 vs 190 for the background).
- Pieces apart: no two pieces within ~6 px (the cut merges them). Check `index.png` after cutting: the count matches the prompt.
- Closed outlines, rounded caps at every joint, straight cut at the wrist.
- Head truly blank (no eyes, brows or mouth); no ears on the head if ears are separate; hair a separate cap if asked.
- Torso: no sleeve stubs or arm stubs (common failure: regenerate or edit).
- Hips: only the waistband/top of the trousers; too-tall hips → edit.
- Limbs whole and straight; no seam, step or doubled outline at elbow/knee. Two-piece limbs → seamless-limb edit.
- Feet seen from the FRONT, toes toward us, turned out. A profile shoe looks like duck feet: redo as a single front-shoe piece.
- Ankle: a wide square stump under a thin shin → leg+foot edit.
- Face: eyes drawn apart from the brows (fused eye+brow pieces cannot swap; sheet 1 of Chadbjorn was kept for this). Each eye pair = two pieces, each brow pair = two pieces.
- Hands: grip has a real hole (green inside); flat hand in profile; sizes consistent across states; back-fist shows no fingertips.
- Size and line match the body sheet: face/hands sheets come out at their own scale; prep scales them (`FACE_SCALE`, `HAND_SCALE`).
- Known failures: proposals in border and chroma differ as drawings; line thinner and neater than the target when the style ref is the only style source (pass a figure as image 1 instead); arm stubs on torso sheets; hand stubs (bare skin under the cuff) on arms, even with "no hand" in the prompt; profile feet; extra pieces or labels; back-fists come out plainer (flatter fill, less inner line work) than the palm-side hands.

## 4. After generation

1. Cut: `.venv/bin/python tools/cutout_extract.py CHAR/parts/SHEET.png build/CHAR-NAME [--min-area N]` → numbered pieces + `index.png`, renamed by prep (`NAMES`) the first time it runs.
2. Prep: copy `prep_goblin.py` to `prep_CHAR.py`; set the piece numbers, scales (head, face, hands, feet), the limb cut (`cut_hand`), the joints, and `_config` (name, head_scale, face spots, ears, leg_top, foot_in_leg) → `CHAR/pieces/` + `pieces.json`. Mirror sides are flipped copies.
   Never erase what another piece will cover (hair under a hood, a body under a cloak): keep pieces whole and let them overlap, or moving a piece shows a hole. That includes the jaw under the mouth patches: they overlap it.
   Arms: if an arm still has a hand stub (bare skin under the cuff or bracer), cut it in prep with `cut_stub()`
   (`prep_goblin.py`): it removes the skin patch at the bottom with its outline and inks the new edge. Set the
   wrist joint just above the new bottom so the hand starts at the sleeve.
3. Back-fists: `.venv/bin/python rules/art/characters/cutout/hands_backfist.py CHAR`, then add `hand_backfist_*` to `pieces.json` (the prep or by hand).
4. Rig (Blender = `flatpak run org.blender.Blender`, absolute paths): `-b --python setup_project.py -- CHAR` (empty .blend), then `-b CHAR/CHAR-cutout.blend --python build_rig.py -- CHAR`. Add the state names to `build_rig.py`'s swap tables if the character brings a new one.
5. Render: `--gpu-backend opengl -b CHAR/CHAR-cutout.blend --python render_clip.py -- ACTION OUT_DIR 1-72`; `-b --python encode.py -- OUT_DIR OUT.mp4`. Watch idle, jump, jacks for gaps at joints, wrong draw order, face drift.
6. Record the kept tries, refs and lessons in `CUTOUT.md`.

## Lessons from Hilda, Zug, Far Reacher and Kramus (2026-11-28)

Each character's `ASSETS.md` lists its pieces, sources and faults; `lineup.py` renders them side by side (`lineup.png`).

**Sheets**
- Add a **gear sheet** (2.6b): everything worn or carried that is not body — hat or hood, hair mass, cloak, pack,
  belt items, the weapon — with the design figure as image 1. It came out clean the first time for every character.
- **Torso:** ask for "a SLEEVELESS tunic, like a vest, no wider than the belt" from the start. The fix-up edit
  ("remove the sleeve stubs") failed half the time; the fallback is to cut the stubs off in the prep and redraw the line.
- **Legs:** ask for the whole leg "from the hip to the sole", boot or bare foot seen from the FRONT, in the body sheet.
  It worked first time; no leg+foot edit needed. Qwen may join the two legs with a thin line: split them in the prep.
  The rig still needs a `foot` entry with `foot_in_leg` (the ground line): fake it from the leg below the ankle.
- **Eyes fused with brows** happened on every face sheet, whatever the prompt; an eyes-only sheet with the eyes as image 1
  just copies them. Fix in the prep: erase the brow rows at the top, then drop skin-coloured pixels (see `prep_zug.py`
  `trim_brow`, `bare_eye`). Rule: 2 tries, then change approach.
- **Moustache:** ask for "the mouth of a man with a big moustache" (Far Reacher), or a separate moustache in slot `hat`
  (Zug). A full beard goes in `beard`, behind the mouths.
- **Long hair:** a solid hair mass behind the head (slot `ear`), the face covering its middle — easier than a frame.
- **Eye patch / one eye:** draw the patch on the head piece and leave that side's eye spot empty (Kramus).
- **Long robe:** make it part of the torso, set the waist joint by hand at the belt, `leg_top` at the hip joint.
- Model Studio refuses a reference image with an extreme aspect ratio (HTTP 400): pad thin crops onto a taller canvas.
- Mixing pieces from two sheets: make the second with the first as image 1, so the scale matches.

**Prep**
- The head is drawn at a realistic size: "a bit too big" comes from the prep's head scale. Limbs often come short for
  tall figures: stretch them in the prep. Overall height: a final whole-puppet scale; compare the head bone's tail z
  with Chadbjorn's (3.29 rig units): Hilda 0.68, Kramus 0.74, Zug 1.04.
- `joints()` gives NaN for pieces under ~40 px tall (closed eyes): skip or fall back.
- Order: prep → `hands_backfist.py` → prep again (it needs `hand_fist_r`) → `build_rig.py`. A prep that clears
  `pieces/` must keep the back-fists; a final scale must not apply to them twice.

**Rig** (`build_rig.py`, fixed after these four)
- The camera now frames on the highest piece, extras included (hoods, packs, bows no longer clip in the jump).
- Extras take `"mirror": true` to reuse one drawing for the other side. They still have no bone of their own
  (braids and sash ends don't swing).
- `_config "head_scale"` is not read by the rig: scale the head in the prep.
