#!/bin/bash
# Render shot 00 on the GPU and encode the mp4.   ./render.sh            -> render/shot-00-cutout.mp4
#                                                  ./render.sh noborder   -> render/shot-00-cutout-noborder.mp4
# --gpu-backend opengl: Blender 5.3 refuses the NVIDIA 535 driver for Vulkan and falls back to lavapipe (software
# Vulkan on the CPU), which is ten times slower and crashes after a few renders. OpenGL uses the NVIDIA driver.
set -e
S="$(cd "$(dirname "$0")" && pwd)"
CUT="$S/../../../../../rules/art/characters/cutout"
NAME="shot-00-cutout"
BORDER=""
if [ "$1" = "noborder" ]; then  # the white sticker border off: the compositor's "Border width" node to 0
  NAME="shot-00-cutout-noborder"
  BORDER="import bpy; bpy.context.scene.compositing_node_group.nodes['Border width'].inputs['Size'].default_value = 0"
fi
FRAMES="$S/render/frames-$NAME"
rm -rf "$FRAMES"
mkdir -p "$FRAMES"
flatpak run org.blender.Blender --gpu-backend opengl -b "$S/shot-00.blend" ${BORDER:+--python-expr "$BORDER"} \
  -o "$FRAMES/shot-00-" -F PNG -a > /dev/null 2>&1
flatpak run org.blender.Blender --gpu-backend opengl -b --python "$CUT/encode.py" -- "$FRAMES" "$S/render/$NAME.mp4" 24 1 > /dev/null 2>&1
ls "$FRAMES" | wc -l
