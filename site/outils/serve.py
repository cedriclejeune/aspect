"""Sert le site en local, avec la vraie version Git dans version.json.

Usage : python3 site/outils/serve.py [port]       (8000 par défaut, puis http://localhost:8000)

Comme `python3 -m http.server` lancé dans site/, mais la réponse à version.json porte le commit
Git de la copie locale (HEAD, sa date, le nombre de fichiers modifiés non commités) et
"local": true. Les Réglages du manuel et de Lieux affichent ainsi ce qui tourne vraiment
sur ce PC, même si site/version.json n'a pas été régénéré.
"""
import json, subprocess, sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8000


def git(*a):
    try:
        return subprocess.run(["git", "-C", str(SITE), *a], capture_output=True, text=True, timeout=5).stdout.strip()
    except Exception:
        return ""


class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path.split("?")[0] != "/version.json":
            return super().do_GET()
        try:
            ver = json.loads((SITE / "version.json").read_text(encoding="utf-8"))
        except Exception:
            ver = {}
        commit = git("rev-parse", "--short", "HEAD")
        if commit:
            dirty = [l for l in git("status", "--porcelain").splitlines() if l.strip()]
            ver.update(commit=commit, date=git("log", "-1", "--format=%cs"), branch=git("rev-parse", "--abbrev-ref", "HEAD"), dirty=len(dirty))
        ver["local"] = True
        body = json.dumps(ver, ensure_ascii=False).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


if __name__ == "__main__":
    print(f"Porteurs en local : http://localhost:{PORT}  (version {git('rev-parse', '--short', 'HEAD') or '?'})")
    ThreadingHTTPServer(("", PORT), partial(Handler, directory=str(SITE))).serve_forever()
