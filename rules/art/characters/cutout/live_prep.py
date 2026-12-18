"""Re-run CHAR-side/prep_side.py whenever its sources change, for the live view (started by live.sh).

    .venv/bin/python rules/art/characters/cutout/live_prep.py CHAR-side

Watches the cut pieces (build/CHAR-side/cut-*/NAME.png, which you can edit in GIMP: prep only cuts a sheet again when its
pieces are missing), the parts sheets (CHAR-side/parts/*.png) and prep_side.py. Prep rewrites CHAR-side/pieces/, which
the live view in Blender picks up and rebuilds from. Runs outside Blender: prep needs the .venv (PIL, scipy).
"""
import subprocess
import sys
import time
from pathlib import Path

CUT = Path(__file__).resolve().parent
ROOT = CUT.parents[3]
CHAR_DIR = CUT / sys.argv[1].strip("/")
PREP = CHAR_DIR / "prep_side.py"
BUILD = ROOT / "build" / CHAR_DIR.name
DEBOUNCE = 0.6  # s without a change before prep runs (GIMP writes in several goes)


def scan():
    files = [PREP, *(CHAR_DIR / "parts").glob("*.png"), *BUILD.glob("cut-*/*.png")]
    return {p: p.stat().st_mtime_ns for p in files if p.exists()}


def main():
    seen, changed_at = scan(), None
    print(f"live_prep: watching {CHAR_DIR.name} (cut pieces in {BUILD.relative_to(ROOT)}, parts/, prep_side.py)")
    while True:
        time.sleep(0.25)
        now = scan()
        if now != seen:
            names = sorted(p.name if p.parent == CHAR_DIR else f"{p.parent.name}/{p.name}"
                           for p in set(now) ^ set(seen) | {p for p in now if now[p] != seen.get(p)})
            seen, changed_at = now, time.time()
            print("live_prep: changed", ", ".join(names))
        if changed_at and time.time() - changed_at >= DEBOUNCE:
            changed_at = None
            r = subprocess.run([sys.executable, str(PREP)], capture_output=True, text=True)
            out = (r.stdout + r.stderr).strip().splitlines()
            print("live_prep:", "prep done" if r.returncode == 0 else "PREP FAILED", "|", out[-1] if out else "")
            if r.returncode:
                print("\n".join(out[-15:]))
            seen = scan()


if __name__ == "__main__":
    main()
