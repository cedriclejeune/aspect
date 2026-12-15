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


def get_json(url, headers=None, data=None, timeout=10):
    req = urllib.request.Request(url, data=data, headers=headers or {}, method="POST" if data is not None else "GET")
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read())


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
