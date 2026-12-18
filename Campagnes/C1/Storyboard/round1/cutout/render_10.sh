#!/bin/bash
# Render shot 10 (shot-10.blend) and encode render/shot-10.mp4. Build first: shot_10.py
set -e
S="$(cd "$(dirname "$0")" && pwd)"
CUT="$S/../../../../../rules/art/characters/cutout"
FRAMES="$S/render/frames-shot-10"
rm -rf "$FRAMES"
mkdir -p "$FRAMES"
flatpak run org.blender.Blender --gpu-backend opengl -b "$S/shot-10.blend" -o "$FRAMES/shot-10-" -F PNG -a > /dev/null 2>&1
flatpak run org.blender.Blender --gpu-backend opengl -b --python "$CUT/encode.py" -- "$FRAMES" "$S/render/shot-10.mp4" 24 1 > /dev/null 2>&1
ls "$FRAMES" | wc -l
