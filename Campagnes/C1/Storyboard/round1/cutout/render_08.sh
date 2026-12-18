#!/bin/bash
# Render shot 08 (shot-08.blend) and encode render/shot-08.mp4. Build first: shot_08.py
set -e
S="$(cd "$(dirname "$0")" && pwd)"
CUT="$S/../../../../../rules/art/characters/cutout"
FRAMES="$S/render/frames-shot-08"
rm -rf "$FRAMES"
mkdir -p "$FRAMES"
flatpak run org.blender.Blender --gpu-backend opengl -b "$S/shot-08.blend" -o "$FRAMES/shot-08-" -F PNG -a > /dev/null 2>&1
flatpak run org.blender.Blender --gpu-backend opengl -b --python "$CUT/encode.py" -- "$FRAMES" "$S/render/shot-08.mp4" 24 1 > /dev/null 2>&1
ls "$FRAMES" | wc -l
