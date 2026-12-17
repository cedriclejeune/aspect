const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const short = sha => (sha || "").slice(0, 7);
const firstLine = m => (m || "").split("\n")[0];
const ago = iso => {
  const s = (Date.now() - new Date(iso)) / 1000;
  if (s < 90) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  const d = Math.round(s / 86400);
  return d === 1 ? "yesterday" : `${d} days ago`;
};
const dayName = iso => new Date(iso).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

/* ---------- Diagram ---------- */
function node(id, x, y, w, h, title, lines, cls = "") {
  const t = lines.map((l, i) => `<text class="s ${l.cls || ""}" x="${x + w / 2}" y="${y + 50 + i * 18}" text-anchor="middle">${esc(l.text ?? l)}</text>`).join("");
  const click = cls.includes("clickable") ? ` tabindex="0" role="button" aria-label="${esc(title)}: show what you're missing"` : "";
  return `<g class="node ${cls}" data-id="${id}"${click}><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10"/>
    <text class="t" x="${x + w / 2}" y="${y + (lines.length ? 28 : h / 2 + 5)}" text-anchor="middle">${esc(title)}</text>${t}</g>`;
}
const edge = (d, planned) => `<path class="edge${planned ? " planned" : ""}" d="${d}" marker-end="url(#ar)"/>`;
const label = (x, y, text, anchor = "middle") => `<text class="edge-label" x="${x}" y="${y}" text-anchor="${anchor}">${esc(text)}</text>`;

function drawDiagram(s) {
  const gh = s.github || {}, loc = s.local || {};
  const latest = (gh.commits || [])[0];
  const missing = loc.ok ? loc.missing.length : 0;
  const site = gh.site || {};

  const ghLines = latest ? [`${short(latest.sha)} · ${latest.author}`, { text: missing ? `${plural(missing, "new commit")}` : "latest", cls: missing ? "" : "state" }]
    : ["not reachable"];
  const siteLines = site.commit ? [`built from ${site.commit}`, site.date || ""] : ["porteur-534b7.web.app", "version not readable"];
  let locCls, locLines;
  if (!loc.ok) { locCls = "unknown"; locLines = [loc.unreachable ? "PC not reachable" : "helper not set up", { text: "start the helper on your PC" }]; }
  else if (missing) { locCls = "old clickable"; locLines = [`${short(loc.head.sha)} · ${loc.branch}`, { text: `${plural(missing, "commit")} behind · click to update`, cls: "state" }]; }
  else { locCls = "ok"; locLines = [`${short(loc.head.sha)} · ${loc.branch}`, { text: "up to date", cls: "state" }]; }

  $("diagram").innerHTML = `<svg viewBox="0 0 1100 512" role="img" aria-label="Versions and app building blocks">
  <defs><marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="arrow" d="M0 0L10 5L0 10z"/></marker></defs>
  <rect class="zone" x="1" y="1" width="1098" height="170" rx="12"/><text class="zone-label" x="20" y="28">Versions</text>
  ${node("site", 30, 48, 300, 86, "Live site (Firebase)", siteLines)}
  ${node("github", 400, 48, 300, 86, "GitHub main", ghLines, missing ? "new" : "")}
  ${node("local", 770, 48, 300, 86, "My local copy (PC)", locLines, locCls)}
  ${edge("M400 91H334")}${edge("M700 91H766")}
  ${label(366, 156, "deploys on push")}${label(735, 156, "Update: backup + pull")}

  <rect class="zone" x="1" y="190" width="1098" height="320" rx="12" style="fill:none"/><text class="zone-label" x="20" y="218">App building blocks</text>
  <rect class="zone" x="230" y="232" width="530" height="104" rx="10"/><text class="edge-label" x="246" y="254" style="font-weight:600">Director's Cut · Claude artifact</text>
  ${node("rec", 30, 266, 170, 56, "Recording", ["D&D session"])}
  ${node("cut", 246, 266, 240, 56, "Cut tab", ["beats: Keep, Alter or Kill"], "artifact")}
  ${node("scenes", 504, 266, 240, 56, "Scene board", ["scenes 1.10.1, image prompts"], "artifact")}
  ${node("ai", 800, 266, 270, 56, "AI animation", ["episodes"], "planned")}
  ${edge("M200 294H244")}${edge("M486 294H502")}${edge("M744 294H798", true)}
  ${node("manual", 100, 392, 300, 70, "Manual", ["rules, cards, campaigns · live site"])}
  ${node("lieux", 474, 392, 300, 70, "Location generator (Lieux)", ["combat maps in 3D · live site"])}
  <path class="edge" d="M402 427H472" marker-start="url(#ar)" marker-end="url(#ar)"/>
  ${edge("M624 392V324", true)}
  ${label(634, 364, "planned: Lieux rendered as scene backdrops", "start")}
  ${label(437, 490, "share bestiary, cards and characters · planned: merge into one app")}
  </svg>`;

  for (const [id, area] of Object.entries(AREA_OF_NODE)) {
    const n = document.querySelector(`.node[data-id="${id}"]`);
    const go = () => { filter.area = area; showAll = false; drawChangelog(s); $("log-h").scrollIntoView({ behavior: "smooth", block: "start" }); };
    Object.assign(n, { tabIndex: 0 });
    n.classList.add("clickable");
    n.setAttribute("role", "button");
    n.setAttribute("aria-label", `${area}: show its changes`);
    n.addEventListener("click", go);
    n.addEventListener("keydown", e => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), go()));
  }
  const local = document.querySelector('.node[data-id="local"].clickable');
  if (local) {
    const go = () => { $("update").scrollIntoView({ behavior: "smooth", block: "start" }); $("do-update").focus({ preventScroll: true }); };
    local.addEventListener("click", go);
    local.addEventListener("keydown", e => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), go()));
  }
}

/* ---------- Panels ---------- */
function drawHero(s) {
  const loc = s.local || {}, gh = s.github || {};
  const hero = $("hero");
  hero.className = "hero";
  if (!loc.ok) {
    $("hero-kicker").textContent = "Your PC";
    $("hero-title").textContent = loc.unreachable ? "Can't reach your PC right now." : "Your PC isn't connected yet.";
    $("hero-sub").textContent = loc.error || "";
    return;
  }
  const n = loc.missing.length;
  if (n) {
    const authors = [...new Set(loc.missing.map(c => c.author))];
    hero.classList.add("behind");
    $("hero-kicker").textContent = "Out of date";
    $("hero-title").textContent = `You're ${plural(n, "commit")} behind GitHub.`;
    $("hero-sub").textContent = `New from ${new Intl.ListFormat("en").format(authors)}. Latest: “${firstLine(loc.missing[0].message)}”, ${ago(loc.missing[0].date)}.`;
  } else {
    hero.classList.add("current");
    $("hero-kicker").textContent = "Up to date";
    $("hero-title").textContent = "You're on the latest version.";
    $("hero-sub").textContent = gh.commits?.length ? `Last change: “${firstLine(gh.commits[0].message)}” by ${gh.commits[0].author}, ${ago(gh.commits[0].date)}.` : "";
  }
  if (loc.fetch_error) $("hero-sub").textContent += ` (Couldn't fetch from GitHub on the PC: ${loc.fetch_error})`;
}

function drawUpdate(s) {
  const loc = s.local || {};
  const n = loc.ok ? loc.missing.length : 0;
  $("update").hidden = !n;
  if (!n) return;
  $("update-count").textContent = plural(n, "commit");
  $("missing").innerHTML = loc.missing.map(c => `<li><span class="msg">${esc(firstLine(c.message))}</span>
    <span class="when">${esc(ago(c.date))}</span><span class="meta">${esc(c.author)} · <code>${short(c.sha)}</code></span></li>`).join("");
  $("claude-prompt").textContent = `Pull the latest ${s.branch} of ${s.repo} into my local copy at ${loc.repo}. Keep a dated backup of the current version first, then tell me what changed.`;
}

let showAll = false;
const filter = { area: null, who: null };
// Who sent a change. Claude always works for someone, so a Claude commit goes to the person behind it:
// a "Requested-by:" trailer first, else the account its Claude-Session id belongs to (observed id prefixes).
// Anyone new shows under their own name with their own colour.
const PEOPLE = { RufusMagnus: "You", "Chris (local)": "You", Chris: "You", cedriclejeune: "Ced", Cedbomb: "Ced", "Cédric Lejeune": "Ced", Ced: "Ced" };
const SESSIONS = { session_0144aup: "You", session_01HGm9B: "Ced" };  // shortcut: prefix pattern, not a GitHub guarantee; Requested-by wins
const trailer = (msg, key) => (msg.match(new RegExp(`^${key}:\\s*(.+)$`, "mi")) || [])[1]?.trim();
function who(c) {
  const asked = trailer(c.message, "Requested-by");
  if (asked) return PEOPLE[asked] || asked;
  if (c.author !== "Claude") return PEOPLE[c.login] || PEOPLE[c.author] || c.author;
  const session = (trailer(c.message, "Claude-Session") || "").split("/").pop();
  const owner = Object.keys(SESSIONS).find(p => session.startsWith(p));
  return owner ? SESSIONS[owner] : "Someone else";
}
const hue = name => [...name].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 360, 7);
const person = name => `<span class="who" style="--h:${hue(name)}"><i></i>${esc(name)}</span>`;
const AREA_OF_NODE = { manual: "Manual", lieux: "Location generator", cut: "Cut tab", scenes: "Scene board", ai: "AI animation" };

function chips(kind, counts) {
  return [...counts].sort((a, b) => b[1] - a[1]).map(([name, n]) =>
    `<button type="button" class="chip${filter[kind] === name ? " on" : ""}" data-kind="${kind}" data-name="${esc(name)}" aria-pressed="${filter[kind] === name}">${kind === "who" ? person(name) : esc(name)} <span>${n}</span></button>`).join("");
}

function drawChangelog(s) {
  const every = (s.github?.commits || []).filter(c => !c.merge || c.sha === s.local?.head?.sha);
  const count = key => every.reduce((m, c) => { for (const k of key(c)) m.set(k, (m.get(k) || 0) + 1); return m; }, new Map());
  const areaCounts = count(c => c.areas || []), whoCounts = count(c => [who(c)]);
  if (filter.area && !areaCounts.has(filter.area)) areaCounts.set(filter.area, 0);  // e.g. a Director's Cut block: no commits yet
  const all = every.filter(c => (!filter.area || (c.areas || []).includes(filter.area)) && (!filter.who || who(c) === filter.who));
  const commits = showAll ? all : all.slice(0, 30);
  $("repo-link").href = `https://github.com/${s.repo}/commits/${s.branch}`;
  $("log-filters").innerHTML = every.length ? `<div class="chips" aria-label="Filter by part of the app">${chips("area", areaCounts)}</div>
    <div class="chips" aria-label="Filter by person">${chips("who", whoCounts)}</div>` : "";
  $("log-filters").querySelectorAll(".chip").forEach(b => b.addEventListener("click", () => {
    filter[b.dataset.kind] = filter[b.dataset.kind] === b.dataset.name ? null : b.dataset.name;
    drawChangelog(s);
  }));
  if (!commits.length) {
    const why = filter.area && !every.some(c => (c.areas || []).includes(filter.area))
      ? `No changes to ${filter.area} on GitHub yet${["Cut tab", "Scene board", "AI animation"].includes(filter.area) ? ": it lives in the Director's Cut artifact, not in the repo." : "."}`
      : every.length ? "No change matches these filters." : (s.github?.error || "No commits yet.");
    $("changelog").innerHTML = `<p class="empty">${esc(why)}</p>`;
    return;
  }
  const loc = s.local?.ok ? s.local : null;
  const missing = new Set((loc?.missing || []).map(c => c.sha));
  const days = new Map();
  for (const c of commits) {
    const k = new Date(c.date).toDateString();
    if (!days.has(k)) days.set(k, []);
    days.get(k).push(c);
  }
  $("changelog").innerHTML = [...days.values()].map(list => `<div class="day"><h4>${esc(dayName(list[0].date))}</h4><ol>${list.map(c => {
    const here = loc && c.sha === loc.head.sha, miss = missing.has(c.sha);
    const tags = (c.areas || []).map(a => `<span class="area">${esc(a)}</span>`).join("") || (c.merge ? "" : '<span class="area pending">sorting…</span>');
    return `<li class="${here ? "here" : ""} ${miss ? "missing" : ""}"><a class="sha" href="https://github.com/${esc(s.repo)}/commit/${c.sha}" target="_blank" rel="noopener">${short(c.sha)}</a>
      <div><div title="${esc(c.message)}">${esc(firstLine(c.message))}${here ? '<span class="here-tag">You are here</span>' : ""}${miss ? '<span class="miss-tag">Missing</span>' : ""}</div>
      <div class="by">${person(who(c))}${tags}<span class="time">${new Date(c.date).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}</span></div></div></li>`;
  }).join("")}</ol></div>`).join("") + (all.length > commits.length ? `<button class="ghost more" type="button">Show all ${all.length}</button>` : "");
  $("changelog").querySelector(".more")?.addEventListener("click", () => { showAll = true; drawChangelog(s); });
}

function drawYou(s) {
  const loc = s.local || {};
  const rows = loc.ok ? [
    ["Folder", loc.repo], ["Branch", loc.branch],
    ["Commit", `${short(loc.head.sha)} · ${new Date(loc.head.date).toLocaleString()}`],
    ["Last change", firstLine(loc.head.message)],
    ["Uncommitted", loc.dirty.length ? plural(loc.dirty.length, "file") : "none"],
    ...(loc.ahead ? [["Not on GitHub", plural(loc.ahead, "local commit")]] : []),
    ["Checked", ago(new Date(loc.checked * 1000).toISOString())],
  ] : [["Status", loc.error || "Unknown"]];
  $("you").innerHTML = rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("");
}

function drawMilestones(s) {
  const ms = s.github?.milestones?.milestones || [];
  const done = ms.filter(m => m.status === "done").length;
  $("ms-count").textContent = `${done} of ${ms.length} done`;
  $("ms-bar").style.width = ms.length ? `${(100 * done) / ms.length}%` : "0";
  const word = { planned: "Planned", "in-progress": "In progress", done: "Done" };
  $("milestones").innerHTML = ms.map(m => `<li class="${esc(m.status)}"><div class="t">${esc(m.title)}<span class="pill ${esc(m.status)}">${esc(word[m.status] || m.status)}</span></div>
    ${m.detail ? `<div class="d">${esc(m.detail)}</div>` : ""}</li>`).join("");
}

function render(s) {
  drawHero(s); drawDiagram(s); drawUpdate(s); drawChangelog(s); drawYou(s); drawMilestones(s);
  const when = s.github?.checked ? ago(new Date(s.github.checked * 1000).toISOString()) : "never";
  $("checked").textContent = s.github?.ok === false ? `GitHub check failed (${when})` : `GitHub checked ${when}`;
}

async function load() {
  try { render(await (await fetch("/api/state")).json()); }
  catch (e) { $("hero-title").textContent = "The dashboard server isn't answering."; }
}

$("refresh").addEventListener("click", async e => {
  e.target.disabled = true;
  try { await fetch("/api/refresh"); await load(); } finally { e.target.disabled = false; }
});

$("do-update").addEventListener("click", async e => {
  const btn = e.target, out = $("update-result");
  btn.disabled = true; btn.textContent = "Backing up and updating…";
  out.className = "result"; out.textContent = "This can take a few minutes while the folder is copied.";
  try {
    const r = await (await fetch("/api/update", { method: "POST" })).json();
    out.className = `result ${r.ok ? "ok" : "err"}`;
    out.textContent = r.ok ? r.message : `${r.error}${r.backup ? `\nA backup was still made in ${r.backup}.` : ""}`;
  } catch (err) {
    out.className = "result err"; out.textContent = `The update didn't finish: ${err}`;
  }
  btn.disabled = false; btn.textContent = "Back up and update";
  await load();
  if ($("update").hidden && out.classList.contains("ok")) $("hero-sub").textContent = out.textContent;
});

$("copy").addEventListener("click", async e => {
  const text = $("claude-prompt").textContent;
  // Over plain http on the LAN the clipboard API is missing: select the text for Ctrl+C instead.
  if (navigator.clipboard) await navigator.clipboard.writeText(text).catch(() => {});
  else getSelection().selectAllChildren($("claude-prompt"));
  e.target.textContent = navigator.clipboard ? "Copied" : "Press Ctrl+C"; setTimeout(() => (e.target.textContent = "Copy"), 1500);
});

load();
setInterval(() => { if (!$("do-update").disabled) load(); }, 30000);
