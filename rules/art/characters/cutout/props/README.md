# Norse props for the cutout puppets

Shared library: hats, jewellery, accessories and weapons in the cutout look, each a transparent PNG in `pieces/`
(contact sheet: `pieces/index.png`). Re-cut with `.venv/bin/python rules/art/characters/cutout/props/cut_props.py`.

- Sheets: `sheets/accessories-1.png`, `sheets/weapons-1.png` (Qwen Image 3.0, 2688×1536, 2 tries each, the first kept;
  `-2` kept for reference). Prompts: `prompts/accessories.txt`, `prompts/weapons.txt`. Refs: `style-refs/cutout-style.png`,
  `chadbjorn/proposals/a-border.png`.
- Headwear (slot `hat`): helmet, helmet_spectacle, cap_pointed, hat_fur, cap_knit, headband_zigzag, hood, circlet.
- Jewellery (slot `front` or `belt_gear`): torc, thor_hammer, beads_amber, brooches_tortoise, brooch_ring.
- Accessories (`belt_gear`, `back`): pouch, drinking_horn, rune_sticks, quiver.
- Weapons (slot `weapon`, all drawn upright, point/blade up; the grip is near the bottom): sword, seax, axe_bearded,
  axe_dane, axe_hand, spear_leaf, spear_winged, javelin, club, bow, sling. Shields (`shield`): shield_raven, shield_spiral.
- Use: a character's `_config "extras"` (build_rig.py) for worn items; `held()` in a shot for weapons.
