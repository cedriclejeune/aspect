# Porteurs · tableau de bord (Raspberry Pi)

A small dashboard for Chris's Raspberry Pi (Portainer): is my PC's copy of the repo behind GitHub, what am I missing, one-click update with a dated backup, the changelog, the milestones, and a block diagram of the app.

| File | What |
|---|---|
| `server.py` | The dashboard (Python standard library only). Polls GitHub every 5 min, asks the PC helper for its status, serves `static/`. |
| `static/` | The page: `index.html`, `app.css`, `app.js` (the block diagram is drawn in `drawDiagram`). |
| `milestones.json` | The milestones. **Claude keeps this list up to date** as work lands (`planned`, `in-progress`, `done`). Read from GitHub `main`, so a push is enough. |
| `helper/porteurs-helper.py` | Runs on the PC. `GET /status` and `POST /update` (backup + `CHANGES.txt`, then fast-forward to `origin/main`). |
| `helper/start-helper.bat` | Starts the helper in the background on Windows. |
| `test_helper.py` | Self-check of the update logic on throwaway repos: `python3 dashboard/test_helper.py`. |
| `docker-compose.yml`, `bootstrap.py` | The Portainer stack: plain Python image that downloads only this folder's files from GitHub and keeps them up to date. |

This folder is not part of the Firebase site: a push here does not redeploy porteur-534b7.web.app.

## Setup

### 1. On the PC (once)

1. Pull `main` so the folder has `dashboard/` (or ask Claude to).
2. Double-click `dashboard\helper\start-helper.bat`. Windows asks to let Python through the firewall: allow it on **private networks**.
3. Open `dashboard\helper\porteurs-helper.json` (created on first run, never committed) and copy the `token`.
4. To start it with Windows: press Win+R, type `shell:startup`, and put a shortcut to `start-helper.bat` in that folder.
5. Note the PC's address: `ipconfig` → IPv4 address, for example `192.168.1.20`. Giving the PC a fixed address in the router avoids surprises.

Backups go next to the repo, in `C:\Dev\Porteurs GITHUB backups\<date time commit>\`, each with a `CHANGES.txt`. Each one is a full copy (about 1 GB), so only the 10 newest are kept (`keep_backups` in `porteurs-helper.json`; 0 keeps all). Only folders the helper made are ever removed.

### 2. On the Pi, in Portainer (once)

Stacks → Add stack → name `porteurs-dashboard` → **Web editor**:

- Paste the content of `docker-compose.yml`.
- Environment variables: `PC_HELPER_URL` = `http://10.0.0.201:8765` (your PC's address), `HELPER_TOKEN` = the token from step 1.3.

Deploy, then open `http://<pi address>:8088`. The only download is the `python:3.12-alpine` image (about 20 MB) and the dashboard's own files; the game repo is never cloned.

## Changing the dashboard

Ask Claude to change it and push to `main`. The running container checks GitHub every 5 minutes, downloads the new files and restarts the dashboard by itself (`bootstrap.py`). To get it at once, restart the container in Portainer. A change to `bootstrap.py` itself, or a new file (add it to `FILES` there), takes effect at the next container restart. Milestones only need `milestones.json` edited: the running dashboard reads it from GitHub, no redeploy needed. A change to the helper reaches the PC with the next Update; restart the helper (sign out and in, or run `start-helper.bat` again after closing `pythonw` in the Task Manager).

The changelog tags each commit with the parts of the app it touched (the `AREAS` list in `server.py`, by folder) and with who is behind it (`who()` in `static/app.js`): Chris or Ced, never Claude. A Claude commit goes to its `Requested-by:` line (asked for in `CLAUDE.md`), else to the account its `Claude-Session` id belongs to. Anyone new shows under their own name. Tagging costs one GitHub call per commit: without a token, the first full history fills in over a few hours, then new commits are tagged as they arrive. A GitHub token (no permissions needed) in `GITHUB_TOKEN` makes it instant.

Optional settings for the container: `GITHUB_TOKEN` (only to lift GitHub's 60 calls/hour limit), `POLL_SECONDS`, `PORT`, `SITE_URL`, `GITHUB_BRANCH`.
