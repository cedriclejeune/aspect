"""greatsword.png + .json: the two-handed sword, made from pieces/sword.png (same drawing: thicker, the grip long enough
for two fists, a longer blade). Kept outside pieces/ (prep_side.py empties that folder).   python3 make_greatsword.py"""
import json
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parent
K = 1.2  # thickness
# (x from, x to, new length): pommel, grip, guard, blade, point
BANDS = [(0, 85, 102), (85, 240, 340), (240, 320, 96), (320, 880, 820), (880, 998, 142)]
src = Image.open(HERE / "pieces/sword.png").convert("RGBA").convert("RGBa")
h = round(src.height * K)
out = Image.new("RGBa", (sum(b[2] for b in BANDS), h))
x = 0
for a, b, w in BANDS:
    out.paste(src.resize((w, h), Image.LANCZOS, box=(a, 0, b, src.height)), (x, 0))
    x += w
out.convert("RGBA").save(HERE / "greatsword.png")
# grip = the near fist (by the pommel); the far fist goes toward the guard
(HERE / "greatsword.json").write_text(json.dumps({"size": list(out.size), "grip": [175, 145 * K]}) + "\n")
