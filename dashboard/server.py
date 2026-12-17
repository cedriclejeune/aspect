"""Porteurs dashboard: serves the page and one JSON state, polling GitHub and the PC helper.

Standard library only, so the Docker image is just python:slim.
"""
import json
import os
import threading
import time
import urllib.error
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

REPO = os.environ.get("GITHUB_REPO", "cedriclejeune/aspect")
BRANCH = os.environ.get("GITHUB_BRANCH", "main")
POLL = int(os.environ.get("POLL_SECONDS", "300"))
HELPER = os.environ.get("PC_HELPER_URL", "").rstrip("/")  # e.g. http://192.168.1.20:8765
TOKEN = os.environ.get("HELPER_TOKEN", "")
GH_TOKEN = os.environ.get("GITHUB_TOKEN", "")  # optional, only to lift the 60 calls/hour limit
SITE = os.environ.get("SITE_URL", "https://porteur-534b7.web.app")
PORT = int(os.environ.get("PORT", "8088"))
HERE = Path(__file__).parent

github = {"ok": False, "error": "not checked yet"}
lock = threading.Lock()

# Which part of the app a changed file belongs to: first matching prefix wins.
# The Director's Cut (cut tab, scene board, AI animation) is a Claude artifact today, not in the repo:
# give it a line here the day its files land in GitHub.
AREAS = [
    ("dashboard/", "Dashboard"),
    ("site/lieux/", "Location generator"),
    ("site/", "Manual"), ("rules/", "Manual"), ("cards/", "Manual"), ("GLOSSARY", "Manual"),
    ("firestore.rules", "Manual"), ("tests/firestore/", "Manual"),
    ("Campagnes/", "Campaigns"), ("carte", "Campaigns"),
    (".github/", "Site setup"), ("firebase.json", "Site setup"), (".firebaserc", "Site setup"),
    ("tools/", "Tools & art"), ("sim/", "Tools & art"), ("Moodboard/", "Tools & art"),
]
AREA_CACHE = Path(os.environ.get("AREA_CACHE", "/tmp/porteurs-areas.json"))  # survives dashboard updates
areas = json.loads(AREA_CACHE.read_text()) if AREA_CACHE.exists() else {}


def area_of(path):
    return next((name for prefix, name in AREAS if path.startswith(prefix)), "Other")


def get_json(url, headers=None, data=None, timeout=10):
    req = urllib.request.Request(url, data=data, headers=headers or {}, method="POST" if data is not None else "GET")
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read())


def classify(commits, headers):
    """Tag each commit with the app parts it touched. One API call per new commit, so it stops while
    GitHub's hourly allowance is low: without GITHUB_TOKEN a first full history takes a few hours."""
    for c in commits:
        if c["sha"] in areas or c["merge"]:
            continue
        req = urllib.request.Request(f"https://api.github.com/repos/{REPO}/commits/{c['sha']}", headers=headers)
        try:
            with urllib.request.urlopen(req, timeout=10) as r:
                files = json.loads(r.read()).get("files", [])
                left = int(r.headers.get("X-RateLimit-Remaining", "0"))
        except Exception:
            break
        found = {area_of(f["filename"]) for f in files}
        areas[c["sha"]] = sorted(found - {"Other"}) or ["Other"]  # "Other" only when nothing else was touched
        if left < 25:  # keep calls for the commit list and the dashboard's own update check
            break
    AREA_CACHE.write_text(json.dumps(areas))


def poll_github():
    headers = {"Accept": "application/vnd.github+json", "User-Agent": "porteurs-dashboard"}
    if GH_TOKEN:
        headers["Authorization"] = f"Bearer {GH_TOKEN}"
    out = {"ok": True, "checked": time.time()}
    try:
        raw = get_json(f"https://api.github.com/repos/{REPO}/commits?sha={BRANCH}&per_page=100", headers)
        out["commits"] = [{
            "sha": c["sha"],
            "message": c["commit"]["message"],
            "author": c["commit"]["author"]["name"],
            "login": (c.get("author") or {}).get("login"),
            "date": c["commit"]["author"]["date"],
            "merge": len(c["parents"]) > 1,
        } for c in raw]
    except Exception as e:  # keep the last good list; the page shows the error
        out = dict(github, ok=False, error=f"GitHub: {e}", checked=time.time())
    try:
        out["milestones"] = get_json(f"https://raw.githubusercontent.com/{REPO}/{BRANCH}/dashboard/milestones.json")
    except Exception:
        out["milestones"] = json.loads((HERE / "milestones.json").read_text(encoding="utf-8"))
    try:
        out["site"] = get_json(f"{SITE}/version.json", {"User-Agent": "porteurs-dashboard"})
        out["site"].pop("files", None)
    except Exception as e:
        out["site"] = {"error": str(e)}
    with lock:
        github.clear()
        github.update(out)
    if out.get("commits"):  # tag after publishing, so the page doesn't wait for it
        classify(out["commits"], headers)
        with lock:
            for c in out["commits"]:
                c["areas"] = areas.get(c["sha"], [])


def poll_loop():
    while True:
        poll_github()
        time.sleep(POLL)


def helper_call(path, post=False):
    if not HELPER:
        return {"ok": False, "error": "PC_HELPER_URL is not set"}
    try:
        return get_json(f"{HELPER}{path}", {"X-Token": TOKEN}, data=b"" if post else None,
                        timeout=900 if post else 8)  # short status timeout: a sleeping PC must not stall the page  # a backup of ~1 GB can take minutes
    except urllib.error.HTTPError as e:
        try:
            return json.loads(e.read())
        except ValueError:
            return {"ok": False, "error": f"helper answered {e.code}"}
    except Exception as e:
        return {"ok": False, "unreachable": True, "error": f"PC not reachable: {e}"}


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=str(HERE / "static"), **kw)

    def send_json(self, obj, code=200):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == "/api/state":
            with lock:
                gh = dict(github)
            return self.send_json({"repo": REPO, "branch": BRANCH, "poll": POLL,
                                   "github": gh, "local": helper_call("/status")})
        if self.path == "/api/refresh":
            if time.time() - github.get("checked", 0) > 30:  # GitHub allows 60 calls/hour without a token
                poll_github()
            return self.send_json({"ok": True})
        return super().do_GET()

    def do_POST(self):
        if self.path != "/api/update":
            return self.send_json({"error": "not found"}, 404)
        result = helper_call("/update", post=True)
        self.send_json(result, 200 if result.get("ok") else 409)

    def log_message(self, *a):
        pass


if __name__ == "__main__":
    threading.Thread(target=poll_loop, daemon=True).start()
    print(f"Porteurs dashboard on :{PORT}, repo {REPO}, helper {HELPER or '(none)'}", flush=True)
    ThreadingHTTPServer(("", PORT), Handler).serve_forever()
