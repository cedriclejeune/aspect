# Handoff: shot 01 in cutout (2026-11-28)

Start a new conversation with: "Lis Campagnes/C1/Storyboard/round1/cutout/HANDOFF-shot-01.md et continue."

## Where things are

- Pipeline, lessons, rules: `rules/art/characters/cutout/CUTOUT.md` (read first), `NEW_CHARACTER.md`, `SIDE_BRIEF.md`.
- Draw order: only `rules/art/characters/cutout/draw_order.py` (`ORDER`); every piece is tagged; builds check it.
- Heights: `cast.py` (feet: Zug 6.5, Far Reacher 6, Chadbjorn 5.5, Hilda 5, Kramus 5, goblins 4.5) → `cast.scale(char)`.
- Front puppets, done (idle, jump, jacks): `cutout/{chadbjorn,goblin,hilda,zug,far-reacher,kramus}/`, each with ASSETS.md.
  Kramus' eye patch is on his LEFT eye (confirmed).
- Shot 00, done: `Campagnes/C1/Storyboard/round1/cutout/shot_00.py` → `shot-00.blend`, `./render.sh noborder`
  → `render/shot-00-cutout-noborder.mp4`. No white outline by default.
- Props library: `cutout/props/` (hats, jewellery, weapons, shields; README.md).
- Gull flight cycle: `round1/cutout/gull/gull_flap.py`.

## Side-view (profile) puppets

- `chadbjorn-side/`: DONE (run, idle; README.md = the method).
- `far-reacher-side/`, `kramus-side/`, `zug-side/`, `goblin-side/`: agents were STOPPED mid-way. Each has proposals,
  parts and ~37-40 pieces and a first `.blend`; no clips, no README. `hilda-side/` has pieces but no .blend.
  Next: check each folder's pieces and .blend, finish build_side_rig.py + the actions in SIDE_BRIEF.md, one at a time.
  Wanted actions (from the brief):
  - all: `CHAR_side_run` (12 f, weapon in hand), `CHAR_side_idle`, `CHAR_side_hide` (back to the cliff, facing right)
  - Far Reacher: sword held across the chest, long low loping strides, cloak streaming
  - Hilda: sling in near hand, far hand reaching back to the pack; short quick steps, leaning forward
  - Kramus: spear upright like a standard, heavy rolling trot; `kramus_side_puff` (stopped, bent over, puffing)
  - Zug: bow in hand, long light strides; `zug_side_climb`, `zug_side_slip`, `zug_side_top`; bow-on-back variant
  - Goblin: `goblin_side_run`, `goblin_side_shieldwall`, `goblin_side_step`; profile sword/axe/round shields;
    goblins face LEFT in shot 01 (negative X scale)

## Shot 01 decisions (user, 2026-11-28)

Storyboard: `Campagnes/C1/Storyboard/seance-03-round-1.md`, "Shot 01. The rush" (8 s). 3D reference:
`round1/shot-01-converge.mp4` (general reference for positions and timing).
- Camera: side view, lateral tracking following the charge left → right, background in parallax; ends wide on both
  battle lines with Zug on his sea rock.
- Keep: the four hidden against the cliff then bursting out; Zug climbing the sea rock (slip, catch, stands);
  Kramus falling behind and stopping, puffing; the goblins' shield wall, one goblin stepping out toward Far Reacher.
- Weapons in hand while running. Chadbjorn lies unconscious between the lines.
- Reuse shot 00's look and assets (`round1/cutout/assets/`: sky/sea, cliff, beach, boulders, rocks, waves, gulls).

## Working rules (user)

- No subagents for Qwen work: Qwen takes one request at a time. Do it inline, one call after another.
- Save tokens: one check image per change, not several; batch fixes; let the user tweak numbers and run render.sh.
- Blender: `flatpak run org.blender.Blender --gpu-backend opengl -b ...`, absolute paths, temp files in `build/`.
- Answer in French. Nothing is committed yet (ask before committing).
