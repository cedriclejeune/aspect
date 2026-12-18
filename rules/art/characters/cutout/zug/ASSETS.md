# Zug: cutout puppet assets

Half-elf navigator. Rig: `zug-cutout.blend`, built by `build_rig.py -- zug` from `pieces/` (written by `../prep_zug.py`).
Clips: `render/idle.mp4`, `render/jump.mp4`, `render/jacks.mp4` (frames beside them). Generator: Qwen Image 3.0
(`tools/cutout_qwen.py`), negative prompts below. Head top 3.43 rig units vs Chadbjorn 3.29 (whole puppet ×1.3, `G`).

## Sources

| File | What | Refs | Prompt |
|---|---|---|---|
| `zug-front-ref.png` | front view cropped from `../../zug-turnaround.png` | — | — |
| `proposals/figure-2.png` (kept), `figure-1.png` | design figure on grey, sticker border | 1 `chadbjorn/proposals/a-border.png`, 2 `zug-front-ref.png` | `prompts/figure.txt` |
| `parts/parts-body-2.png` (kept), `-1` | body sheet, 12 pieces | 1 `figure-2.png` | `prompts/parts-body.txt` |
| `parts/torso-edit-{1,2}.png` | torso without sleeve stubs: **failed**, both kept the stubs | 1 the torso cropped from body sheet 2 | `prompts/edit-torso.txt` |
| `parts/torso-sleeveless-2.png` (kept), `-1` | torso redrawn sleeveless | 1 `torso-edit-2.png` | `prompts/edit-torso-sleeveless.txt` |
| `parts/parts-face-hands-1.png` (kept), `-2` | eyes, brows, mouths, hands | 1 `figure-2.png` | `prompts/parts-face-hands.txt` |
| `parts/parts-eyes-mouths-1.png` (mouths kept), `-2` | retry of eyes without brows (failed) + mouths | 1 `parts-face-hands-1.png`, 2 `figure-2.png` | `prompts/parts-eyes-mouths.txt` |
| `parts/hands-backfist.png` (try 2 kept), `hands-backfist-try1.png` | back-fists | 1 hands row of `parts-face-hands-1.png`, 2 `style-refs/cutout-style.png` | `prompts/hands-backfist.txt` |
| `../props/pieces/{bow,quiver,pouch}.png` | shared prop library | — | `../props/prompts/accessories.txt`, `weapons.txt` |

Negative prompts: figure `realistic, photorealistic, 3D render, anime, clean vector, gradients, second character, extra
limbs, bow, sword, weapon in hand, shield, beard on the chin, text, labels, watermark, scenery, grass, sky`; body sheet the
guide's 2.2 list plus `bow, quiver, arrows, hands, eyes`; face sheet the guide's 2.3 list plus `moustache, beard`; eyes
retry `eyebrows, brows, skin patch, face, head, eye socket, wrinkles around the eyes, moustache, ...`; torso edits
`sleeves, (cap sleeves,) sleeve stubs, arms, hands, head, legs, ...`; back-fists the guide's 2.4 list.

## Pieces (`pieces/`, all ×1.3 at the end of the prep)

| Piece | Source (cut numbers: `build/zug/cut-*`) | Notes |
|---|---|---|
| `head` | body-2 #1, ×1.35 | hair and both braids drawn in; blank face (faint closed-eye lines under the eye pieces); "bottom" joint = chin, set by hand (`CHIN`) |
| `ear` | body-2 #3, ×0.75 | his left ear; right mirrored; on its own bones, behind the head/hair |
| `neck` | body-2 #6, ×0.8 | |
| `torso` | `torso-sleeveless-2.png`, ×0.52 | tunic to mid-thigh, belt; "bottom" (waist) = lower edge of the belt, found from the brown rows |
| `hips` | body-2 #7 | charcoal trouser top, behind the legs |
| `arm` (+ `upper_arm`/`forearm` frames) | body-2 #8, stretched ×1.05 × 1.25 | sleeve + bracer, no hand; left mirrored |
| `leg` (+ `thigh`/`shin`), `foot` (meta only) | body-2 #11, stretched ×1.15 × 1.45 | trouser + tall boot seen from the front (`foot_in_leg`); ankle = narrowest row 72-86 % down; `foot` meta = boot below the ankle (not rendered) |
| `eyes_{open,smug,scared}_{r,l}` | face-hands-1 #1-4, #7-8 | brow band erased (`trim_brow`), skin patch keyed out (`bare_eye`) |
| `eyes_closed_{r,l}` | face-hands-1 #5-6 | skin patch keyed out |
| `eyes_angry_{r,l}` | face-hands-1 #9-10 | keeps its own slanted brows (brows control "none" in the clips) |
| `brows_{neutral,vain,scared,frown}_{r,l}` | face-hands-1 #11-16, #19-20 | |
| `mouth_{pout,smirk,scream,gritted,flat}` | eyes-mouths-1 #11-15 | pout = dry downturned line, smirk = lopsided half-smile |
| `mouth_oh` | eyes-mouths-1 #13 (the scream) squeezed to 50 % × 80 % | no sheet drew a usable "oh" |
| `hand_{open,fist,grip,flat}_{r,l}` | face-hands-1 #26-29, ×0.34 | `_l` mirrored |
| `hand_backfist_{r,l}` | `hands-backfist.png` via `hands_backfist.py zug` | resized to `hand_fist_r` height in the prep |
| `moustache` (extra, slot `hat`, head bone) | body-2 #5, ×0.66 | pinned under the nose (`NOSE`); in front of the mouth, so closed mouths hide under it |
| `back_gear` (extra, slot `back`, spine) | props `bow` ×1.55 turned 14°, `quiver` ×0.85 turned 28°, composed in one image | one image so the two never sit coplanar |
| `belt_gear` (extra, slot `belt_gear`, spine) | props `pouch` ×0.3 + compass cut as a disc from `figure-2.png` (outline drawn), thong drawn in code | hangs from the belt at his left |

## Missing

- Head from behind (`head_back`), profile head, side-view set.
- The bow as a held weapon (`held()` in a shot): the library bow is upright and generic, not his longbow from the
  turnaround; for now only on his back.
- No sticker-border proposals beyond the two figures; no chroma figure.

## Known faults

- The eyes come from a sheet where Qwen fused each eye with a brow and a skin patch (3 sheets, all the same); they are
  cleaned by colour keying, so their outline is the drawn lid lines only, a little ragged at the corners.
- `mouth_oh` is a squeezed scream, not a drawing of its own.
- The torso is sleeveless and narrow at the shoulders (the arms' caps cover it at rest; at 160-165° arm raise the
  shoulder line looks thin). Its line is neater and thinner than the body sheet's (an edit of an edit).
- Mouths pout / smirk / flat are mostly hidden under the moustache (by design; scream, oh, gritted show below it).
- Legs are stretched 1.45× vertically: the boots are taller and narrower than the sheet's.
- The bow string runs down behind the legs and shows between them when they spread; the bow and quiver turn with the
  spine only (they do not swing).
- Compass and pouch are small and rigid on the spine; the compass is a raster cut from the design figure (softer line).
