#!/bin/bash
# Render the round-2 shots (shot-NN.blend) and encode render/shot-NN.mp4.   ./render_r2.sh 11 12 14b ...
# Film order: 11 12 13 14 14b 15 18 16a 16b 16 17 19, then round 3: 20 21 22 23 24 25 26a 26b 27 28 29 (merge.py).
# Round 3: 20 opens 19; 21 opens 17; 22 opens 21; 23, 25 and 26b open 22; 24 opens 16; 26a opens 24; 27 opens 26b; 28 opens 20; 29 opens 27
# Round 4 (30-38): 30 opens 26a; 31 opens 29; 32 opens 31; 33 opens 16a; 34 opens 28; 35 opens 34; 36a opens 35; 36b opens 32; 36c opens 30;
# 36d opens 33; 37 builds the forest end (opens 04, art: shot30_assets.py); 38 opens 36a
# Build first, in this order: 11; 12 and 14 open 11; 14b opens 14; 18 opens 14b; 17 opens 18 and takes Far Reacher from 16;
# 13, 15 build the shore (open 04); 19 opens 15; 16 and 16b open 08; 16a opens 05
set -e
S="$(cd "$(dirname "$0")" && pwd)"
CUT="$S/../../../../../rules/art/characters/cutout"
for n in "$@"; do
  FRAMES="$S/render/frames-shot-$n"
  rm -rf "$FRAMES"
  mkdir -p "$FRAMES"
  flatpak run org.blender.Blender --gpu-backend opengl -b "$S/shot-$n.blend" -o "$FRAMES/shot-$n-" -F PNG -a > /dev/null 2>&1
  flatpak run org.blender.Blender --gpu-backend opengl -b --python "$CUT/encode.py" -- "$FRAMES" "$S/render/shot-$n.mp4" 24 1 > /dev/null 2>&1
  echo "$n $(ls "$FRAMES" | wc -l)"
  rm -rf "$FRAMES"                      # (merge.py reads the mp4s; the disk is tight)
done
