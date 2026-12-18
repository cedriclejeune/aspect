#!/bin/sh
# Live view of a side rig (see live.py):  cutout/live.sh far-reacher-side [far-reacher_side_run]
# Also runs live_prep.py beside it, so edits to the cut pieces (build/CHAR-side/cut-*/) go through prep_side.py.
HERE=$(cd "$(dirname "$0")" && pwd)
ROOT=$(cd "$HERE/../../../.." && pwd)
C=${1:?usage: live.sh CHAR-side [ACTION]}
C=${C%/}
"$ROOT/.venv/bin/python" -u "$HERE/live_prep.py" "$C" &
PREP=$!
trap 'kill $PREP 2>/dev/null' EXIT INT TERM
flatpak run org.blender.Blender --gpu-backend opengl "$HERE/$C/$C-cutout.blend" --python "$HERE/live.py" -- "$@"
