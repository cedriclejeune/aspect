"""Chadbjorn's head in profile, scared and screaming, for the front rig's turn (view 2 = profile).

    .venv/bin/python rules/art/characters/cutout/compose_head_side.py

Source: chadbjorn/parts/head-side-scream-2.png, a Qwen edit (prompt chadbjorn/prompts/head-side-scream.txt) of the side
puppet's head with its scared eyes and brows, the scream drawn into the profile (a pasted mouth piece stuck out of the
face). Keyed, then fitted to the front head's height (chadbjorn/pieces/head.png) so the swap does not jump.
Faces screen right.
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[3] / "tools"))
from cutout_extract import key  # noqa: E402

FRONT = HERE / "chadbjorn" / "pieces"
rgb, al = key(np.asarray(Image.open(HERE / "chadbjorn" / "parts" / "head-side-scream-2.png").convert("RGB")))
head = Image.fromarray(np.dstack([rgb, (al * 255).astype(np.uint8)]), "RGBA")
sb = head.split()[3].point(lambda v: 255 if v > 128 else 0).getbbox()
front = Image.open(FRONT / "head.png")
fb = front.split()[3].point(lambda v: 255 if v > 128 else 0).getbbox()
k = (fb[3] - fb[1]) / (sb[3] - sb[1])
side = head.crop(sb).resize((round((sb[2] - sb[0]) * k), fb[3] - fb[1]), Image.LANCZOS)
# the neck: the lowest skin column, under the head's back half
a = np.asarray(side)[..., 3] > 128
neck_x = float(np.nonzero(a[-5])[0].mean())
out = Image.new("RGBA", (max(front.width, side.width), front.height))
out.alpha_composite(side, (round(out.width / 2 - neck_x), fb[1]))
out.save(FRONT / "head_side.png")
meta = json.loads((FRONT / "pieces.json").read_text())
meta["head_side"] = {"size": out.size, "top": meta["head"]["top"], "bottom": meta["head"]["bottom"]}
(FRONT / "pieces.json").write_text(json.dumps(meta, indent=1))
print(out.size)
