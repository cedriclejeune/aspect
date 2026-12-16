"""Synchronise le manuel avec le dépôt GitHub cedriclejeune/aspect.

Usage: python3 sync.py <dépôt aspect> <dossier site> [version.json publiée]

Construit data/fr et data/en (plus art/, symbols/, fig/) avec build_data.py, puis écrit
<site>/version.json : commit, date, heure de publication, empreinte de l'application et
empreinte de chaque fichier généré. En comparant avec la version.json publiée, écrit dans
<site>/changed.txt la liste des fichiers à republier (vide si rien n'a changé).
"""
import hashlib, json, subprocess, sys
from datetime import datetime, timezone
from pathlib import Path

REPO, SITE = Path(sys.argv[1]), Path(sys.argv[2])
PREV = json.loads(Path(sys.argv[3]).read_text()) if len(sys.argv) > 3 and Path(sys.argv[3]).exists() else {}
HERE = Path(__file__).resolve().parent

for lang in ("fr", "en"):
    subprocess.run([sys.executable, str(HERE / "build_data.py"), str(REPO), str(SITE), lang], check=True)

sha = lambda p: hashlib.sha1(p.read_bytes()).hexdigest()[:12]
files = {}
for d in ("data/fr", "data/en", "art", "symbols", "fig"):
    for p in sorted((SITE / d).rglob("*")):
        if p.is_file():
            files[p.relative_to(SITE).as_posix()] = sha(p)

app_files = [SITE / f for f in ("index.html", "app.js", "fiches.js", "carnet.js", "des-jeux.js", "dice.js", "carte.js", "lieux-camp.js", "livre.js", "i18n.js", "app.css")]
app = hashlib.sha1(b"".join(p.read_bytes() for p in app_files)).hexdigest()[:12] if all(p.exists() for p in app_files) else PREV.get("app")

git = lambda *a: subprocess.run(["git", "-C", str(REPO), *a], capture_output=True, text=True).stdout.strip()
old = PREV.get("files", {})
changed = [f for f, h in files.items() if old.get(f) != h]
ver = {"commit": git("rev-parse", "--short", "HEAD"), "date": git("log", "-1", "--format=%cs"),
       "synced": PREV.get("synced") if not changed else datetime.now(timezone.utc).isoformat(timespec="seconds"),
       "app": app, "files": files}
(SITE / "version.json").write_text(json.dumps(ver, ensure_ascii=False), encoding="utf-8")
(SITE / "changed.txt").write_text("".join(f + "\n" for f in changed + (["version.json"] if changed else [])), encoding="utf-8")
print(f"commit {ver['commit']} · {len(changed)} fichier(s) changé(s) sur {len(files)}")
