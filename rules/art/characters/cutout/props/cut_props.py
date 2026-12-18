"""Cut the Norse prop sheets into named transparent pieces: props/pieces/<name>.png, plus props/pieces/index.png.

    .venv/bin/python rules/art/characters/cutout/props/cut_props.py

Sheets (Qwen Image 3.0, prompts in props/prompts/, refs style-refs/cutout-style.png + chadbjorn/proposals/a-border.png,
2688x1536, 2 tries each, the first kept): sheets/accessories-1.png, sheets/weapons-1.png.
Uses tools/cutout_extract.py (numbered in reading order) in a temporary folder, removed after; NAMES maps those
numbers to names, so no numbered file stays. Pieces listed together
are merged (the tortoise brooches came out in two parts).
"""
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[4]
NAMES = {
    "accessories-1": {
        "helmet": [1], "helmet_spectacle": [2], "cap_pointed": [3], "hat_fur": [4], "cap_knit": [5],
        "headband_zigzag": [6], "hood": [7], "circlet": [8], "torc": [9], "thor_hammer": [10], "beads_amber": [11],
        "brooches_tortoise": [12, 13], "brooch_ring": [14], "pouch": [15], "drinking_horn": [16], "rune_sticks": [17]},
    "weapons-1": {
        "sword": [1], "seax": [2], "axe_bearded": [3], "axe_dane": [4], "spear_leaf": [5], "spear_winged": [6],
        "javelin": [7], "bow": [8], "quiver": [9], "club": [10], "axe_hand": [11], "sling": [12],
        "shield_raven": [13], "shield_spiral": [14]},
}


def main():
    out = HERE / "pieces"
    out.mkdir(exist_ok=True)
    for sheet, names in NAMES.items():
        with tempfile.TemporaryDirectory() as t:
            cut_sheet(sheet, names, Path(t), out)
    index(out)


def cut_sheet(sheet, names, tmp, out):
    """Cut SHEET into TMP (numbered) and save its named pieces in OUT."""
    boxes = {}
    res = subprocess.run([sys.executable, str(ROOT / "tools/cutout_extract.py"), str(HERE / "sheets" / f"{sheet}.png"),
                          str(tmp), "--min-area", "3000"], capture_output=True, text=True, check=True).stdout
    for line in res.splitlines():  # "N xA-B yC-D"
        n, xs, ys = line.split()
        boxes[int(n)] = (int(xs[1:].split("-")[0]), int(ys[1:].split("-")[0]))
    for name, nums in names.items():
        parts = [(Image.open(tmp / f"{n:02d}.png"), boxes[n]) for n in nums]
        x0 = min(b[0] for _, b in parts)
        y0 = min(b[1] for _, b in parts)
        w = max(b[0] + im.width for im, b in parts) - x0
        h = max(b[1] + im.height for im, b in parts) - y0
        im = Image.new("RGBA", (w, h))
        for p, (x, y) in parts:
            im.alpha_composite(p, (x - x0, y - y0))
        im.save(out / f"{name}.png")


def index(out):
    """A labelled contact sheet of OUT's pieces."""
    fs = sorted(f for f in out.glob("*.png") if f.name != "index.png")
    cols = 8
    sheet = Image.new("RGB", (cols * 200, ((len(fs) + cols - 1) // cols) * 220), (210, 225, 240))
    d = ImageDraw.Draw(sheet)
    for i, f in enumerate(fs):
        im = Image.open(f)
        im.thumbnail((180, 180))
        x, y = (i % cols) * 200, (i // cols) * 220
        sheet.paste(im, (x + 10, y + 5), im)
        d.text((x + 10, y + 196), f.stem, fill=(0, 0, 0), font_size=16)
    sheet.save(out / "index.png")
    print(len(fs), "pieces in", out)


if __name__ == "__main__":
    main()
