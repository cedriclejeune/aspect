# Cutout gull: drawn flight cycle

A seagull flying, as a classic drawn cycle: eight drawings of one wingbeat plus a glide, swapped one at a time
(posed on 2s). Faces **right** (+X).

## Files

- `art/gull-cycle.png`: the Qwen sheet, nine drawings in reading order (1 wings up, 2 sweeping down, 3 down,
  4 bottom, 5 bottom again (unused), 6 half up, 7 nearly up, 8 up opening, 9 glide).
- `art/gull-rising.png`: one in-between redrawn afterwards (wings rising, bent at the wrist, hands hanging), because
  the sheet jumped from the bottom straight to half up.
- `prep_cycle.py` (run with `.venv/bin/python`): keys both, aligns every drawing on its beak (the centroid of the orange
  at the front), matches the beak sizes, puts all on one shared canvas, and writes `frames/`.
- `frames/flap-01..08.png` (518 x 492 each, transparent): 01 up, 02 sweeping down, 03 down, 04 bottom,
  05 rising bent, 06 half up, 07 nearly up, 08 up opening. `frames/glide.png`: wings held out.
  `frames/frames.json`: canvas size, `centre` (pivot, pixels from the top-left: midway beak tip to tail, body
  height), `body_len` (372 px, beak tip to tail).
- `gull_flap.py`: the module. `test_gull.py`: the test scene. `gull-flap-test.mp4`: its 48 frames, looped 3 times.

## API

```python
import sys; sys.path.insert(0, "<repo>/Campagnes/C1/Storyboard/round1/cutout/gull")
import gull_flap
root = gull_flap.make_gull(name, collection, size=0.5, method="BLENDED")
gull_flap.animate_flap(root, f_start, f_end, period=8, phase=0.0, glide=None, step=2, amp=1.0)
```

- `make_gull` returns an Empty at the body centre, holding `NAME.rig` (keyed by the flap: do not key it) and under
  it nine sprite planes `NAME.flap-01..08`, `NAME.glide`, all at the same spot, y = 0; the one showing has scale 1,
  the others 0. `size` = body length, beak tip to tail, in Blender units; raised wings reach about 0.9 x size above
  the body centre, lowered ones about 0.5 x size below. `method` = the materials' `surface_render_method`
  (shot_00 uses "BLENDED" in the BG layer). Materials (`gull-flap-01`, ...) are shared by every gull.
- `animate_flap` keys every `step` frames, CONSTANT. `period`: frames per wingbeat; the eight drawings spread over
  it, so on 2s a period of 16 shows all eight, 12 shows six, 8 shows four (up, down, rising, half up: a brisk
  beat). `phase` (0-1) desyncs a flock. `glide`: list of `(f0, f1)` frame ranges showing the glide drawing, with a
  slow 3-degree sway and float. `amp` scales the body bob (body up as the wings beat down); the drawings are fixed.
- The root is yours: key location, scale and rotation along the path. Face left: negative X scale on the root.
  Rotation in this plane = `rotation_euler.y` (negative tips the beak up for a gull facing right).

## Test

    flatpak run org.blender.Blender --gpu-backend opengl -b --python <abs>/gull/test_gull.py [-- --frames 1,5,9]

Three gulls on a pale sky: brisk (period 8) to the right, lazy (16) to the left, flap-glide-flap (12; glides
frames 13-37). Frames in `build/gull/frames/`, the scene in `build/gull/test-gull.blend`, the mp4 here.

## Prompts

Sheet: `prompts/gull-cycle.txt`, refs `assets/sea-gull-up.png`, `assets/sea-gull-down.png`,
`rules/art/characters/style-refs/cutout-style.png`, `--size "2688*1536" --count 3`,
`--neg "text, numbers, labels, grid lines, frame borders, different birds, other species, eagle, background
scenery, shadow, gradient background, overlapping drawings"`. The first of three kept (most consistent bird, clean
gaps; the others had a wingless or mangled frame).

In-between: `prompts/gull-rising.txt`, refs the sheet's drawings 5 and 6 cropped onto green, plus the style ref,
`--size "1024*1024" --count 3`, `--neg "text, numbers, two birds, eagle, background scenery, shadow, gradient
background, wings fully up, wings spread wide"`. The first of three kept.
