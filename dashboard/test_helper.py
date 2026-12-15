"""Self-check for the PC helper's update logic, on throwaway git repos: python3 dashboard/test_helper.py"""
import importlib.util
import subprocess
import tempfile
from pathlib import Path

spec = importlib.util.spec_from_file_location("helper", Path(__file__).parent / "helper" / "porteurs-helper.py")
h = importlib.util.module_from_spec(spec)
spec.loader.exec_module(h)


def sh(cwd, *args):
    subprocess.run(args, cwd=cwd, check=True, capture_output=True)


def commit(repo, name, text, msg):
    (repo / name).write_text(text)
    sh(repo, "git", "add", name)
    sh(repo, "git", "-c", "user.name=Ced", "-c", "user.email=c@x", "commit", "-qm", msg)


with tempfile.TemporaryDirectory() as t:
    t = Path(t)
    sh(t, "git", "init", "-q", "--bare", "-b", "main", "origin.git")
    sh(t, "git", "clone", "-q", "origin.git", "ced")
    ced = t / "ced"
    commit(ced, "a.txt", "1\n", "first")
    sh(ced, "git", "push", "-q", "origin", "HEAD:main")
    sh(t, "git", "clone", "-q", "origin.git", "chris")
    chris = t / "chris"
    cfg = {"repo": str(chris), "backups": str(t / "backups"), "keep_backups": 2, "branch": "main"}

    assert h.status(cfg, True)["missing"] == []
    assert h.update(cfg)["message"] == "Already up to date."

    # Ced pushes twice; Chris has an unrelated uncommitted edit: fast-forward keeps it.
    commit(ced, "a.txt", "2\n", "second")
    commit(ced, "b.txt", "b\n", "third")
    sh(ced, "git", "push", "-q", "origin", "HEAD:main")
    (chris / "notes.txt").write_text("mine")
    st = h.status(cfg, True)
    assert [c["message"] for c in st["missing"]] == ["third", "second"] and st["missing"][0]["author"] == "Ced"
    r = h.update(cfg)
    assert r["ok"] and r["pulled"] == 2, r
    assert (chris / "notes.txt").read_text() == "mine" and (chris / "b.txt").exists()
    changes = (Path(r["backup"]) / "CHANGES.txt").read_text()
    assert changes.startswith(h.MARK) and "first" in changes and "notes.txt" in changes
    assert not (Path(r["backup"]) / ".git").exists() and (Path(r["backup"]) / "a.txt").read_text() == "1\n"

    # Ced changes a file Chris is editing: refuse, Chris's edit untouched.
    commit(ced, "a.txt", "3\n", "fourth")
    sh(ced, "git", "push", "-q", "origin", "HEAD:main")
    (chris / "a.txt").write_text("chris edit\n")
    r = h.update(cfg)
    assert not r["ok"] and "Nothing was changed" in r["error"], r
    assert (chris / "a.txt").read_text() == "chris edit\n"
    sh(chris, "git", "checkout", "a.txt")

    # Chris has a local commit: replayed on top of Ced's.
    commit(chris, "c.txt", "c\n", "chris local")
    r = h.update(cfg)
    assert r["ok"] and r["status"]["missing"] == [] and r["status"]["ahead"] == 1, r
    assert (chris / "a.txt").read_text() == "3\n"

    # Other branch: refuse.
    sh(chris, "git", "checkout", "-qb", "side")
    assert "Switch to main" in h.update(cfg)["error"]

    # Only the newest keep_backups of our backups remain; a foreign folder is never touched.
    (t / "backups" / "0000 not ours").mkdir()
    assert len([p for p in (t / "backups").iterdir() if (p / "CHANGES.txt").exists()]) <= 2
    assert (t / "backups" / "0000 not ours").exists()

print("helper self-check: ok")
