"""Runs the dashboard from GitHub without cloning the repo: downloads only the dashboard's files,
starts server.py, and every 5 minutes re-downloads and restarts it when dashboard/ changed on main.

Started by docker-compose.yml with plain python:3.12-slim, so there is nothing to build on the Pi.
A change to this file itself takes effect at the next container restart.
"""
import json
import os
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

REPO = os.environ.get("GITHUB_REPO", "cedriclejeune/aspect")
BRANCH = os.environ.get("GITHUB_BRANCH", "main")
APP = Path("/tmp/porteurs-dashboard")
# shortcut: fixed list, add a file here when the dashboard gains one
FILES = ["server.py", "milestones.json", "static/index.html", "static/app.css", "static/app.js"]


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "porteurs-dashboard"})
    with urllib.request.urlopen(req, timeout=20) as r:
        return r.read()


def latest():
    """The last commit on main that touched dashboard/."""
    return json.loads(get(f"https://api.github.com/repos/{REPO}/commits?sha={BRANCH}&path=dashboard&per_page=1"))[0]["sha"]


def download(sha):
    for f in FILES:
        dest = APP / f
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(get(f"https://raw.githubusercontent.com/{REPO}/{sha}/dashboard/{f}"))


def start():
    return subprocess.Popen([sys.executable, "-u", str(APP / "server.py")])


sha, proc = None, None
while True:
    try:
        new = latest()
        if new != sha:
            download(new)
            print(f"Dashboard version {new[:7]}", flush=True)
            if proc:
                proc.terminate()
                proc.wait()
            sha, proc = new, start()
    except Exception as e:  # GitHub unreachable: keep running what we have
        print(f"Update check failed: {e}", flush=True)
    if proc and proc.poll() is not None:
        proc = start()
    time.sleep(300 if proc else 30)
