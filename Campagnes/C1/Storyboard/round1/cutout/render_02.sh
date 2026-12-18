#!/bin/bash
# Render shot 02 (frames 265-END of shot-02.blend) and encode render/shot-02.mp4. Build first: shot_02.py
set -e
S="$(cd "$(dirname "$0")" && pwd)"
CUT="$S/../../../../../rules/art/characters/cutout"
FRAMES="$S/render/frames-shot-02"
rm -rf "$FRAMES"
mkdir -p "$FRAMES"
flatpak run org.blender.Blender --gpu-backend opengl -b "$S/shot-02.blend" -o "$FRAMES/shot-02-" -F PNG -a > /dev/null 2>&1
flatpak run org.blender.Blender --gpu-backend opengl -b --python "$CUT/encode.py" -- "$FRAMES" "$S/render/shot-02.mp4" 24 1 > /dev/null 2>&1
ls "$FRAMES" | wc -l
