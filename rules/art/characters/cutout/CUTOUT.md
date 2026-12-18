# Cutout animation: prompts

2D cutout puppets rigged in Blender (image planes on a 2D armature). Style target: `../style-refs/cutout-style.png` (style only).
Images: Qwen Image 3.0 on Model Studio through `tools/cutout_qwen.py` (colour kept, `prompt_extend: false`). Blender project built by `setup_project.py`.

## Chadbjorn (2026-11-28)

### Proposals: `chadbjorn/proposals/{a,b,c}-{border,chroma}.png`

Images: 1 `style-refs/cutout-style.png`, 2 `chadbjorn/chadbjorn-front-ref.png` (front view cropped from `chadbjorn-turnaround.png`), 3 `style-refs/face-chadbjorn.png`. Size 1728×2368.
Prompts in `chadbjorn/prompts/`; A = full chibi, B = middle, C = lanky. Chosen: **A**.

Negative prompt: `realistic, photorealistic, 3D render, anime, clean vector, gradients, troll, second character, extra limbs, beard, moustache, shield, weapon, text, labels, watermark, scenery, grass, sky`

Result: the border and chroma versions of one take are different drawings (A chroma is closer to B). The line is thinner and neater than the target.

### Parts sheets: `chadbjorn/parts/`

Images: 1 `proposals/a-border.png`, 2 `style-refs/cutout-style.png`. Size 2688×1536, 2 tries each. Prompts: `prompts/parts-body.txt`, `prompts/parts-face-hands.txt`.

Negative prompt: `assembled body, full character, complete person, second character, troll, axe, weapon, tool, text, labels, numbers, watermark, realistic, 3D render, gradients, white border, shadows, scenery, overlapping pieces, extra limbs`

Edits (image 1 the piece cropped from the sheet, prompts in `build/edit-*.txt` during the session): the torso's sleeve
stubs removed (try 1 kept), the hips reduced to the trousers' waistband (try 2 kept). Kept: `parts-body-2.png`,
`parts-face-hands-1.png` (eyes apart from the brows).

## Pipeline

1. `tools/cutout_extract.py SHEET OUT` keys out the green and writes each piece as a numbered transparent PNG; prep's `NAMES` table renames them at once (`head.png`, `hand_fist.png`...): no numbered piece stays anywhere.
2. `prep_chadbjorn.py` names the pieces, sets the scales (head ×1.45, a bit too big, face and hands from their
   sheet) and finds each piece's joints → `chadbjorn/pieces/` + `pieces.json`. Mirror sides are flipped copies.
3. `setup_project.py -- CHAR` makes the empty .blend; `build_rig.py -- CHAR` builds the 17-bone rig, the 46 pieces, the swaps, the
   a pale-sky preview background (compositor) and the idle loop.
4. Render with `--gpu-backend opengl`: Blender 5.3 refuses the NVIDIA 535 driver for Vulkan and falls back to
   lavapipe (software Vulkan), which is ten times slower and crashed after ~8 renders (the old 8-frame batches).
   With OpenGL a whole clip renders in one run. `encode.py` makes the mp4 (no ffmpeg on this machine).

Rig: bones turn only about the camera axis. Swaps are custom properties on pose bones (`head`: eyes, brows, mouth;
`hand.R`/`hand.L`: pose), keyed constant. Motion is posed on 2s (Stepped modifier; Far Reacher side plays on 1s, `STEP = 1`: the even frames are in-betweens). No white sticker border
(dropped 2026-11-29, never to be used); the preview background colour is the compositor's Alpha Over.

Smooth joints: arms and legs are grids whose weights pass from one bone to the next over ±55 px around the elbow and
knee, applied the same way to both overlapping pieces so they bend together. Arm bones are bendy (6 segments).
Clips are separate actions (`idle` 72 f, `jump` 48 f, `jacks` 40 f loop); `render_clip.py -- ACTION OUT_DIR 1-8` renders one batch.

Live view (side rigs, 2026-11-29): `live.sh CHAR-side [ACTION]` opens the rig in Blender with the clip looping.
A piece PNG saved in GIMP (same canvas size) shows within a second; saving `build_side_rig.py` rebuilds and reloads
in about 2 s. By hand (sidebar N > Cutout): G/R a piece in Object mode (Size in the panel; "Rest" unposes the rig),
R a bone on an odd frame in Pose mode (auto-key). Save & rebuild writes these to `CHAR-side/adjust.json`, which every
builder applies (`adjust.py`: piece delta transforms, pose tweaks added to the code's keys). Never Ctrl+S in the live view.
GIMP edits to `pieces/` are lost if `prep_side.py` runs again, and the far-side copies (`*_far.png`) do not follow.
Lasting edits go one step back, in the cut pieces `build/CHAR-side/cut-*/NAME.png` (prep cuts a sheet again only when
its pieces are missing): `live.sh` also runs `live_prep.py`, which re-runs prep when those (or `parts/`, or
prep_side.py) change, and the live view rebuilds from the new pieces. Prep scales some pieces to a set width
(the hood to `HOOD_W`), so widening such a canvas shrinks the drawing.

Seamless limbs (2026-11-28): the upper and lower pieces assembled at rest (`parts/limb-*-assembled.png`) were redrawn
by Qwen as one continuous arm and one continuous leg (`parts/limb-arm.png`, `parts/limb-leg.png`, prompts below), then
fitted back onto the assembly's silhouette by `prep_chadbjorn.py`. Image 1: the assembly on green, at 2×.

> Edit the cutout puppet piece in image 1: a boy's arm hanging straight down, made of two pieces stacked (the off-white linen sleeve pushed up to the elbow, then the bare skinny forearm). Make only this change: redraw it as ONE continuous arm, a single seamless drawing from the shoulder to the wrist. The rolled-up cuff of the sleeve stays at the elbow, wrapping round the arm naturally; remove every cut line, seam, gap, step or doubled outline where the two pieces meet, so the forearm grows out of the cuff with one smooth outline on each side. Keep the same length, width, position, colours, crayon texture and rough black outline, the wrist end cut straight with a rounded cap, no hand, and the plain flat bright green background.

The leg prompt is the same with the trouser leg, the gather at the knee and the leg wrap. Negative prompt:
`hand, foot, shoe, second limb, body, seam, cut line, gap, text, labels, watermark, realistic, 3D render, white border, shadows`.
The legs now start under the tunic hem (stretched to reach the ankle) and the hips piece sits behind them, filling the crotch.

Shoe: the sheet's shoe was in profile, which looks like duck feet on a front view. `parts/shoe-front.png` (prompt
`prompts/shoe-front.txt`, images 1 the feet cropped from `proposals/a-border.png`, 2 the old shoe on green; try 2 of 3)
is his right shoe from the front, toe turned out; the left is mirrored.

## Goblin (2026-11-28)

Same pipeline, with the lessons from Chadbjorn applied from the start: no proposals, whole limbs drawn in one piece,
front-view feet, the ears as separate pieces on their own bones (they flop on the jumps).

- Figure: `goblin/proposals/figure-1.png` (prompt `goblin/prompts/figure.txt`; images 1 `chadbjorn/proposals/a-border.png`
  for the rendering, 2 `goblin/goblin-front-ref.png`, the front view cropped from `goblin-turnaround.png`; 2 tries, the first kept).
- Parts: `goblin/parts/` (prompts in `goblin/prompts/`; image 1 the figure; 2 tries each). Kept: head, ears, neck, hips,
  arm (straight one, hand cut off at the wrist by `prep_goblin.py`), leg, feet from `parts-body-2.png`; the torso from
  `parts-body-1.png` (sheet 2's has arm stubs); face and hands from `parts-face-hands-1.png`.
- `prep_goblin.py` names the pieces with Chadbjorn's state names, so the same clips drive both rigs, and writes a
  `_config` (face spots, ears, where the legs start) that `build_rig.py` reads.
- Green skin on a green screen: keying works (skin greenness 0-20 against 190 for the background), but the despill
  now touches only the edges, or the skin would turn grey.
- Feet: the sheet's foot had a wide square ankle stump under a thin pointed shin. Leg and foot (scaled ×0.75) were
  assembled at rest and redrawn by Qwen as one leg with a smooth ankle (`goblin/parts/leg-foot.png`, prompt
  `goblin/prompts/leg-foot.txt`, try 1 of 2). The leg grid bends at the knee and the ankle; the leg's stretch stops at
  the ankle so the foot keeps its shape.
- `build_rig.py` purges orphan data before building: otherwise a rebuilt piece reused the old material and its packed image.

## Séance 03, round 1, shot 00 in cutout (2026-11-28)

`Campagnes/C1/Storyboard/round1/cutout/`: `shot_assets.py` cuts the assets, `shot_00.py` builds `shot-00.blend`
(appends the two rigs: Chadbjorn once, the goblin six times), `render.sh` renders and encodes `render/shot-00-cutout.mp4`.

- Decisions: look back = back-of-head swap (`head_back`, control `view` on his head bone); the fall = he pitches out of
  the bottom of the frame; background = three Qwen layers with mild parallax; props = `goblin-weapons.png` as is
  (white background flood-filled from the border); fake perspective (puppets grow as they come at us); six goblins
  with the storyboard's loadout; sweat, dust, pebbles, stone trail and impact burst; 10 s, one continuous shot.
- New art (prompts in `prompts/`): `art/chad-head-back-1.png` (image 1 his head piece on green), `art/bg-sky.png`,
  `art/bg-cliff.png`, `art/bg-beach.png` (image 1 `style-refs/cutout-style.png`), `art/fx.png` (image 1 `a-border.png`).
- (Dropped 2026-11-29: the white border round the characters, view layers "Chars"/"BG"; shot 00 has it at width 0.)
- Props hang from a pivot empty bone-parented at the grip; their rest angle is set for mid-stride, when the pumping
  forearm has turned them about 65°.
- Materials use EEVEE's "Dithered" render method, not "Blended": Blended sorts whole objects by the distance from the
  camera to their centre, so a piece whose centre sat higher drew in the wrong order (axes behind the upper arm).
  Dithered tests depth per pixel, so the layer depths always win.
- Shot 00 additions: sailor beanies (navy, red) on W2 and W5 (`art/beanies-1.png`), the slinger close-up doubled
  (frames 132-175, three turns of the sling), foam crests and shore splashes looping, three gulls flapping
  (`art/sea-fx.png`), long soft shadows toward the camera (drawn in code, `assets/shadow.png`), no outline by default.
- Background sprites (soft alpha) use "Blended": in "Dithered" the shadows vanished and the splashes left black blocks.
  Characters stay "Dithered" (correct stacking).
- Every bone's roll is aligned so its local Z points exactly at the camera (`align_roll`). Before, the rotation axes
  were tilted up to 34° off the view axis, so turning a bone swung its piece out of the plane: arms slid behind the torso.
- Weapons in shot 00 keep a fixed angle in the picture (`held()`: a pivot with a Copy Location constraint on the hand
  bone, parented to the rig object, not the bone), pointing right across the body, in front of the shield, with a
  closed fist over the haft. Gulls fly with the cutout puppet in `round1/cutout/gull/` (`gull_flap`).
- **Draw order lives in `draw_order.py` only.** `ORDER` lists the slots front to back (weapon hand, weapon, shield,
  shield hand, hat, face, hair, head, ear, arms, torso, neck, legs, hips); every piece and prop is tagged with a slot
  and gets its depth from it — no hand-set Y offsets anywhere else. `draw_order.check()` runs at the end of
  `build_rig.py` (every clip) and `shot_00.py` (8 frames) and stops the build if a piece is out of order or tipped
  out of its plane. Mind: a prop parented to a bone moves along the bone's axes, so depth goes in world/rig Y.
- Hand pose 4 "backfist" (the back of the fist, knuckles to us): `hands_backfist.py` cuts it from
  `CHAR/parts/hands-backfist.png`. A checklist and prompt templates for a new character: [NEW_CHARACTER.md](NEW_CHARACTER.md).
- Left and right limbs have their own slots (`upper_arm.R/.L`, `thigh.R/.L`): at the same depth, where two legs
  overlapped EEVEE drew a black stripe. Shot 00 uses the back-fist (pose 4) for every closed hand.
- Eyes are shown 1.75× (`EYE_SCALE` in build_rig.py, via the swap drivers), the brows lifted to clear them.
- Chadbjorn has a profile head (`head_side`, view 2: the side puppet's head with a scared face baked in,
  `compose_head_side.py`), used around the look-back in shot 00.
- Hand slots are `hand.weapon` / `hand.shield`: a left-hander (PACK's last column "L" in shot_00.py) swaps them;
  his weapon is mirrored to point left, across his body, and the shield goes on the right forearm.
- Shared Norse props (hats, jewellery, accessories, weapons, shields): [props/README.md](props/README.md).
- Heights: `cast.py` holds the cast's heights in feet (Zug 6.5, Far Reacher 6, Chadbjorn 5.5, Hilda and Kramus 5, goblins 4.5) and gives each puppet's scale from its measured eye level (`heights.json`); shots and `lineup.py` use `cast.scale(char)`.

Jiggle (2026-11-29, Far Reacher side): `jiggle.py` gives dangling pieces follow-through. Each hangs from its own bone
(the skulls and the belt flap on the hips, pivoting where they hang from the belt; the cloak's two bones) and a damped
spring, driven by how its pivot moves in the clip, is baked into the clip's keys (every `STEP` frames) at the end of `action()`.
Settings per piece in `JIGGLE` (build_side_rig.py): `stiff` (pull back to the drawn angle), `damp`, `bounce`
(exaggeration around the average swing), `limit`; `RUN_DRAG` makes the hanging pieces trail back on the run, so the
stride's bounce swings them (the clip runs on the spot: without it they feel no push). Hand tweaks in the live view
add on top. Inside fists (palm side, side view) for all six side puppets: `CHAR-side/parts/hand-fist-inside-{1,2}.png`,
prompt in NEW_CHARACTER.md 2.4b; in the rigs of Far Reacher (hand pose 5) and Kramus (hand pose 4, from 2026-12-07; shot 11 adds it to the Kramus it inherits).

Cuff (2026-11-29, Far Reacher side): when one piece must sit both over and under another (the sword over the shoulder,
the arm over the hand), a single depth can't do it; draw part of it again as a second piece. `cuff.R` is the near arm's
lower end (from `CUFF_LEN` px above the wrist, top faded over `CUFF_FADE`, prep_side.py), same size as arm.png and bent
by the same bones, drawn in front of the hand; the whole arm stays behind the sword. The builder copies the arm's
live-view placement (x, z, rotation, size) onto the cuff, so move the arm and Save & rebuild.
