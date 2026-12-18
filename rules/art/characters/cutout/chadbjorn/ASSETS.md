# Chadbjorn: cutout assets

Front puppet `chadbjorn-cutout.blend` (17 bones, 46 pieces; `build_rig.py -- chadbjorn`), side puppet in `../chadbjorn-side/`.

| Piece / state | File (`pieces/`) | Source |
|---|---|---|
| Head, blank face (×1.45) | head.png | parts/parts-body-2.png |
| Head from behind (view 1) | head_back.png | Campagnes/C1/Storyboard/round1/cutout/art/chad-head-back-1.png |
| Head in profile, screaming (view 2) | head_side.png | parts/head-side-scream-2.png (`compose_head_side.py`) |
| Neck, torso (sleeveless edit), hips | neck, torso, hips.png | parts-body-2 + torso/hips edits |
| Arms, legs (seamless) | arm, leg.png | parts/limb-arm.png, limb-leg.png |
| Shoes (front, toe out) | foot.png | parts/shoe-front.png |
| Eyes ×5 (shown 1.75×) | eyes_{open,smug,closed,scared,angry}_{r,l} | parts/parts-face-hands-1.png |
| Brows ×4 | brows_{neutral,vain,scared,frown}_{r,l} | parts-face-hands-1 |
| Mouths ×6 | mouth_{pout,smirk,scream,gritted,oh,flat} | parts-face-hands-1 |
| Hands ×5 per side | hand_{open,fist,grip,flat,backfist}_{r,l} | parts-face-hands-1, parts/hands-backfist.png |
| Hair (unused: drawn on the head) | hair.png | parts-body-2 |

Clips: idle, jump, jacks (`render/`). Missing: profile heads with other expressions than the scream, side-view eyes at
1.75×, a back-of-head for the side puppet, held-weapon poses. Faults: the back-fist is flatter than his other hands.
