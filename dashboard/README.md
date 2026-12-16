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
| `Dockerfile`, `docker-compose.yml` | The Portainer stack. |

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

Stacks → Add stack → **Repository**:

- Repository URL: `https://github.com/cedriclejeune/aspect`, reference `refs/heads/main`
- Compose path: `dashboard/docker-compose.yml`
- Environment variables: `PC_HELPER_URL` = `http://192.168.1.20:8765` (your PC's address), `HELPER_TOKEN` = the token from step 1.3
- **Automatic updates** (called GitOps updates in some versions): **on**, mechanism **Polling**, interval **5m**. This is how the dashboard updates itself.

Deploy, then open `http://<pi address>:8088`.

## Changing the dashboard

Ask Claude to change it, Claude pushes to `main`, and Portainer rebuilds and redeploys the stack within 5 minutes (or press **Pull and redeploy** on the stack). Milestones only need `milestones.json` edited: the running dashboard reads it from GitHub, no redeploy needed. A change to the helper reaches the PC with the next Update; restart the helper (sign out and in, or run `start-helper.bat` again after closing `pythonw` in the Task Manager).

Optional settings for the container: `GITHUB_TOKEN` (only to lift GitHub's 60 calls/hour limit), `POLL_SECONDS`, `PORT`, `SITE_URL`.
