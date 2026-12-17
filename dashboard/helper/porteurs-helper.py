"""Porteurs PC helper: tells the dashboard which commit this copy is on, and updates it on request.

Run on the PC that holds the repo (Windows, macOS or Linux), with Python 3.8+ and git on the PATH:
    python porteurs-helper.py
First run writes porteurs-helper.json next to this script, with a random token to paste into the
dashboard's HELPER_TOKEN setting.

GET  /status  branch, commit, uncommitted files, commits on GitHub that this copy is missing
POST /update  backs the folder up with CHANGES.txt, then brings it up to date with origin/main
Both need the header X-Token.
"""
import datetime
import hmac
import json
import secrets
import shutil
import subprocess
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent
CONFIG = HERE / "porteurs-helper.json"
SKIP = shutil.ignore_patterns(".git", "node_modules", ".venv", "__pycache__")
MARK = "Porteurs backup"  # first line of CHANGES.txt: only folders with it are ever pruned


def load_config():
    if not CONFIG.exists():
        repo = HERE.parent.parent
        CONFIG.write_text(json.dumps({
            "port": 8765,
            "token": secrets.token_urlsafe(18),
            "repo": str(repo),
            "backups": str(repo.parent / f"{repo.name} backups"),
            "keep_backups": 10,
            "branch": "main",
        }, indent=2), encoding="utf-8")
    return json.loads(CONFIG.read_text(encoding="utf-8"))


def git(repo, *args, check=True):
    r = subprocess.run(["git", *args], cwd=repo, capture_output=True, text=True, encoding="utf-8",
                       errors="replace", creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    if check and r.returncode:
        raise RuntimeError((r.stderr or r.stdout).strip() or f"git {args[0]} failed")
    return r


def log(repo, rng, n=None, merges=False):
    fmt = "%H%x1f%an%x1f%aI%x1f%s"
    args = ["log", f"--format={fmt}", rng] + ([f"-{n}"] if n else []) + ([] if merges else ["--no-merges"])
    out = git(repo, *args).stdout
    return [dict(zip(("sha", "author", "date", "message"), line.split("\x1f"))) for line in out.splitlines()]


_last_fetch = [0.0]


def fetch(repo, branch, force=False):
    if force or time.time() - _last_fetch[0] > 60:  # the dashboard asks every 30 s; GitHub needs less
        git(repo, "fetch", "--quiet", "origin", branch)
        _last_fetch[0] = time.time()


def status(cfg, force_fetch=False):
    repo, branch = cfg["repo"], cfg["branch"]
    fetch_error = None
    try:
        fetch(repo, branch, force_fetch)
    except RuntimeError as e:  # offline: still report what we know
        fetch_error = str(e)
    head = log(repo, "HEAD", 1, merges=True)[0]
    remote = f"origin/{branch}"
    dirty = [l[3:] for l in git(repo, "status", "--porcelain").stdout.splitlines()]
    return {
        "ok": True,
        "repo": repo,
        "branch": git(repo, "rev-parse", "--abbrev-ref", "HEAD").stdout.strip(),
        "head": head,
        "dirty": dirty,
        "missing": log(repo, f"HEAD..{remote}"),
        "ahead": len(log(repo, f"{remote}..HEAD", merges=True)),
        "fetch_error": fetch_error,
        "checked": time.time(),
    }


def backup(cfg, st):
    repo, root = Path(cfg["repo"]), Path(cfg["backups"])
    stamp = datetime.datetime.now().strftime("%Y-%m-%d %H%M%S")
    dest = root / f"{stamp} {st['head']['sha'][:7]}"
    shutil.copytree(repo, dest, ignore=SKIP)
    recent = log(cfg["repo"], "HEAD", 30)
    lines = [MARK,
             f"Folder:  {repo}",
             f"Saved:   {stamp}",
             f"Commit:  {st['head']['sha']}  ({st['head']['date']})",
             f"Branch:  {st['branch']}",
             f"Uncommitted files at the time: {len(st['dirty'])}"]
    lines += [f"    {f}" for f in st["dirty"]]
    lines += ["", "Last 30 changes in this version, newest first:", ""]
    lines += [f"{c['date'][:10]}  {c['sha'][:7]}  {c['author']}: {c['message']}" for c in recent]
    (dest / "CHANGES.txt").write_text("\n".join(lines) + "\n", encoding="utf-8")
    ours = sorted(p for p in root.iterdir()
                  if (p / "CHANGES.txt").is_file()
                  and (p / "CHANGES.txt").read_text(encoding="utf-8", errors="replace").startswith(MARK))
    for old in ours[:-cfg["keep_backups"]] if cfg["keep_backups"] > 0 else []:
        shutil.rmtree(old, ignore_errors=True)
    return str(dest)


def update(cfg):
    repo, branch = cfg["repo"], cfg["branch"]
    st = status(cfg, force_fetch=True)
    if st["fetch_error"]:
        return {"ok": False, "error": f"Could not reach GitHub: {st['fetch_error']}"}
    if st["branch"] != branch:
        return {"ok": False, "error": f"This copy is on branch '{st['branch']}'. Switch to {branch} first."}
    if not st["missing"]:
        return {"ok": True, "message": "Already up to date.", "status": st}
    dest = backup(cfg, st)
    remote = f"origin/{branch}"
    # Fast-forward keeps uncommitted edits, and git refuses if one of them would be overwritten.
    r = git(repo, "merge", "--ff-only", remote, check=False)
    if r.returncode and st["ahead"]:
        r = git(repo, "rebase", remote, check=False)  # local commits: replay them on top (git refuses if edits are uncommitted)
        if r.returncode:
            git(repo, "rebase", "--abort", check=False)
    if r.returncode:
        return {"ok": False, "backup": dest, "status": status(cfg),
                "error": "Nothing was changed. Git said: " + "\n".join(
                    l for l in (r.stderr or r.stdout).strip().splitlines() if not l.startswith("hint:"))}
    return {"ok": True, "backup": dest, "pulled": len(st["missing"]), "status": status(cfg),
            "message": f"Updated: {len(st['missing'])} new commits. Backup in {dest}"}


class Handler(BaseHTTPRequestHandler):
    cfg = None
    busy = threading.Lock()

    def reply(self, obj, code=200):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def handle_one(self, fn):
        if not hmac.compare_digest(self.headers.get("X-Token", ""), self.cfg["token"]):
            return self.reply({"ok": False, "error": "Wrong token: copy it from porteurs-helper.json"}, 403)
        try:
            self.reply(fn(self.cfg))
        except Exception as e:
            self.reply({"ok": False, "error": str(e)}, 500)

    def do_GET(self):
        if self.path != "/status":
            return self.reply({"ok": False, "error": "not found"}, 404)
        self.handle_one(status)

    def do_POST(self):
        if self.path != "/update":
            return self.reply({"ok": False, "error": "not found"}, 404)
        if not self.busy.acquire(blocking=False):
            return self.reply({"ok": False, "error": "An update is already running."}, 409)
        try:
            self.handle_one(update)
        finally:
            self.busy.release()

    def log_message(self, *a):
        pass


if __name__ == "__main__":
    if sys.stderr is None:  # pythonw has no console: keep errors in a file so a stop can be explained
        sys.stderr = open(HERE / "porteurs-helper.log", "a", encoding="utf-8", buffering=1)
    Handler.cfg = load_config()
    print(f"Porteurs helper for {Handler.cfg['repo']} on port {Handler.cfg['port']}", file=sys.stderr)
    print(f"Token for the dashboard: {Handler.cfg['token']}", file=sys.stderr)
    ThreadingHTTPServer(("0.0.0.0", Handler.cfg["port"]), Handler).serve_forever()
