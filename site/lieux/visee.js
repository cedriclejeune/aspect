/* Lieux · viser une cible sur la carte (demandé par Cédric, décembre 2026)
   En combat, un clic sur une attaque de la fiche ne lance plus rien tout de suite : le curseur devient l'icône de l'attaque
   (la couleur et le symbole de son effet, sorts-fx.js), les ennemis qu'elle peut viser s'allument, celui sous le curseur plus
   fort ; un 2e clic sur l'un d'eux lance l'attaque contre lui. Échap, un clic droit ou un clic à côté annulent.
   Les sorts de zone gardent leur gabarit (combat.js). Hors combat, rien ne change. */
"use strict";
(() => {
  const C = () => window.LieuxCombat || {};
  const D = () => window.LieuxDirect || {};
  const player = () => D().role === "joueur";
  const tour = () => (player() ? D().auth?.tour : L?.tour) || null;
  const inCombat = () => !!tour()?.log?.length;
  const byId = id => L.items.find(i => i.id === id);
  const ZONE = /(Cube|Sphère|Sphere|Cône|Cone|Ligne|Line|Cylindre|Cylinder|Émanation|Emanation)\s+\d/;

  // la couleur des effets de sorts-fx.js (la teinte du milieu de chaque palette)
  const TINT = { fire: "#ff8c1a", cold: "#8fe0ff", chill: "#9fd3ff", lightning: "#fff45c", poison: "#8fe33b", necrotic: "#9b4fd9", eldritch: "#b45cff",
    psychic: "#ff6fd8", thunder: "#c6e2ff", radiant: "#ffd84d", force: "#b49bff", nature: "#7ee08a", air: "#bdeee8", shadow: "#3a2c52", sleep: "#c7a8ff",
    love: "#ff7aa8", steel: "#c9d4de", grease: "#cfae45", web: "#e9e9e9", prism: "#ff5ad1", blood: "#ff4a3a", dust: "#d9c59a" };
  const WSYM = { sword: "🗡", dagger: "🗡", knife: "🗡", axe: "🪓", spear: "🔱", javelin: "🔱", club: "🔨", staff: "🦯", arrow: "🏹", bolt: "🏹", stone: "🪨", sand: "✦", fist: "👊", claw: "🐾", bite: "🐾" };
  const FX = { bolt: "✦", darts: "✦", ray: "✦", touch: "✋", song: "♪", aura: "✺", zone: "◎", ward: "🛡", blink: "✧", conjure: "✧", strike: "⚔", stab: "⚔", shot: "➶" };
  // l'icône d'une attaque : { glyph, color }
  function iconOf(name, kw, far, spell) {
    const X = window.SortsFX, s = X?.find?.(name) || (X?.weapon && !spell ? X.weapon(name, kw, far) : null), e = s && X.SORTS?.[s];
    if (e) {
      const [fx, pal, sym] = e, w = String(s).startsWith("w:") ? WSYM[sym] || WSYM[String(s).slice(2)] : null;
      return { glyph: w || (sym && sym.length <= 2 ? sym : FX[fx] || "✦"), color: TINT[pal] || "#b49bff" };
    }
    return spell ? { glyph: "✦", color: "#b49bff" } : { glyph: /arc|bow|fronde|sling|arbal|crossbow/i.test(name) ? "🏹" : "⚔", color: "#c9d4de" };
  }

  /* ---------- l'attaque en attente de sa cible ---------- */
  let AIM = null;           // { u, btn sélecteur, foes, icon, hover }
  let PASS = false;         // le clic rejoué sur le bouton, une fois la cible choisie : il passe sans être arrêté
  const layer = document.createElement("div"); layer.id = "visee"; layer.hidden = true; document.body.append(layer);
  const cur = document.createElement("div"); cur.className = "vs-cur"; layer.append(cur);
  const tip = document.createElement("div"); tip.className = "vs-tip"; layer.append(tip);

  const foesOf = u => L.items.filter(t => isUnit(t) && sideOf(t) !== sideOf(u) && t.state !== "dead" && !(player() && t.hidden));
  // un pion à l'écran : centre et rayon en pixels (carte plate ou 2.5D)
  function spot(u) {
    const r0 = KINDS[u.kind]?.big ? 5 : 2.5;
    if (window.V3?.on && V3.screen) { const c = V3.screen(u.x, u.y, (u.z || 0) * .6 + 3.5); return c && { x: c.x, y: c.y, r: 28 * (r0 / 2.5) }; }
    const g = document.getElementById("mapg"), m = g?.getScreenCTM?.(); if (!m) return null;
    const c = new DOMPoint(u.x * S, u.y * S).matrixTransform(m), e = new DOMPoint((u.x + r0) * S, u.y * S).matrixTransform(m);
    return { x: c.x, y: c.y, r: Math.max(12, Math.hypot(e.x - c.x, e.y - c.y)) };
  }
  let MX = -99, MY = -99;
  function pick() {
    let best = null, bd = 1e9;
    for (const t of AIM.foes) { const p = spot(t); if (!p) continue; const d = Math.hypot(p.x - MX, p.y - MY) - p.r; if (d < 14 && d < bd) { bd = d; best = t; } }
    return best;
  }
  function draw() {
    if (!AIM) return;
    AIM.hover = pick();
    let h = "";
    for (const t of AIM.foes) {
      const p = spot(t); if (!p) continue;
      const on = t === AIM.hover;
      h += `<i class="vs-ring${on ? " on" : ""}" style="left:${p.x}px;top:${p.y}px;width:${2 * p.r + 14}px;height:${2 * p.r + 14}px;--c:${AIM.icon.color}"></i>`;
    }
    layer.querySelectorAll(".vs-ring").forEach(e => e.remove());
    layer.insertAdjacentHTML("afterbegin", h);
    cur.style.left = MX + "px"; cur.style.top = MY + "px"; cur.classList.toggle("on", !!AIM.hover);
    tip.style.left = MX + "px"; tip.style.top = MY + "px";
    tip.textContent = AIM.hover ? `${AIM.name} → ${AIM.hover.label}` : T("Choisis une cible · Échap pour annuler", "Pick a target · Esc to cancel");
    requestAnimationFrame(() => AIM && draw());
  }
  function start(u, sel, el, name, kw, spell) {
    const foes = foesOf(u); if (!foes.length) return false;
    const near = foes.reduce((a, t) => Math.min(a, Math.hypot(t.x - u.x, t.y - u.y)), 1e9);
    AIM = { u, sel, foes, name, icon: iconOf(name, kw, near > 7.5, spell), hover: null };
    cur.innerHTML = `<span>${AIM.icon.glyph}</span>`; cur.style.setProperty("--c", AIM.icon.color);
    layer.hidden = false; document.body.classList.add("vs-aiming");
    const r = el.getBoundingClientRect(); MX = r.left + r.width / 2; MY = r.top + r.height / 2;
    draw(); return true;
  }
  function stop() { AIM = null; layer.hidden = true; layer.querySelectorAll(".vs-ring").forEach(e => e.remove()); document.body.classList.remove("vs-aiming"); }
  function fire(t) {
    const A = AIM; stop();
    const u = byId(A.u.id), btn = document.querySelector(A.sel); if (!u || !btn || !t) return;
    // la cible choisie, puis le bouton de l'attaque rejoué : le jet part contre elle (porteur.js, combat.js)
    if (A.kind === "pj") C().aimAt?.(u.id, t.id, A.key); else C().etgtSet?.(u.id, t.id);
    PASS = true; try { btn.click(); } finally { PASS = false; }
  }

  // un clic sur une attaque de la fiche, en combat : on vise d'abord
  document.addEventListener("click", e => {
    if (PASS || !inCombat() || performance.now() < SWALLOW) return;
    // la fiche de droite (#sheet) ou celle de gauche (#sheetL), chacune avec son pion
    const box = e.target.closest?.("#sheet,#sheetL"); if (!box) return;
    const side = box.id === "sheetL" ? "L" : "R", id = typeof CARDS !== "undefined" ? CARDS[side]?.id : SHEET?.id;
    const u = id && byId(id); if (!u || !isUnit(u)) return;
    const pj = window.LieuxPJ?.pjOf?.(u)?.des;
    const jo = e.target.closest("[data-jopen]"), hit = e.target.closest("[data-roll=hit]");
    if (jo && pj && !jo.dataset.jstep) {
      const o = pj.opts.find(x => x.key === jo.dataset.jopen); if (!o || o.kind !== "atk" || ZONE.test(o.kw || "")) return;
      if (C().canAct && !C().canAct(u)) return;
      if (start(u, `#${box.id} [data-jopen="${CSS.escape(o.key)}"]:not([data-jstep])`, jo, o.n, o.kw, !o.weapon)) { AIM.kind = "pj"; AIM.key = o.key; e.stopImmediatePropagation(); e.preventDefault(); }
      return;
    }
    if (hit && !player() && !pj) {
      const a = attacksOf(u)[+hit.dataset.i]; if (!a) return;
      if (start(u, `#${box.id} [data-roll=hit][data-i="${hit.dataset.i}"]`, hit, a.name, a.kw || "", false)) { AIM.kind = "mj"; e.stopImmediatePropagation(); e.preventDefault(); }
    }
  }, true);
  // pendant la visée : le curseur suit, un clic sur un ennemi lance, ailleurs annule
  document.addEventListener("pointermove", e => { if (AIM) { MX = e.clientX; MY = e.clientY; } }, true);
  document.addEventListener("pointerdown", e => {
    if (!AIM) return;
    MX = e.clientX; MY = e.clientY;
    e.stopImmediatePropagation(); e.preventDefault(); SWALLOW = performance.now() + 600;
    if (e.button !== 0) { stop(); return; }
    const t = pick(); if (t) fire(t); else stop();
  }, true);
  // le reste du geste (relâcher, clic) ne doit pas toucher la carte : ni ouvrir la fiche de la cible, ni déplacer un pion
  let SWALLOW = 0;
  for (const ev of ["pointerup", "mousedown", "mouseup", "click"]) document.addEventListener(ev, e => {
    if (PASS) return;
    if (AIM || performance.now() < SWALLOW) { e.stopImmediatePropagation(); e.preventDefault(); if (ev === "click") SWALLOW = 0; }
  }, true);
  document.addEventListener("contextmenu", e => { if (AIM) { e.preventDefault(); stop(); } }, true);
  document.addEventListener("keydown", e => { if (AIM && e.key === "Escape") { e.stopImmediatePropagation(); stop(); } }, true);

  document.head.insertAdjacentHTML("beforeend", `<style>
  #visee{position:fixed;inset:0;z-index:70;pointer-events:none}
  body.vs-aiming,body.vs-aiming *{cursor:none!important}
  #visee .vs-ring{position:absolute;transform:translate(-50%,-50%);border-radius:50%;border:3px solid var(--c);box-shadow:0 0 12px var(--c),inset 0 0 10px var(--c);opacity:.55;animation:vs-pulse 1.1s ease-in-out infinite}
  #visee .vs-ring.on{opacity:1;border-width:5px;box-shadow:0 0 22px var(--c),0 0 6px #fff,inset 0 0 16px var(--c);animation:none;transform:translate(-50%,-50%) scale(1.08)}
  @keyframes vs-pulse{50%{opacity:.25;transform:translate(-50%,-50%) scale(.95)}}
  #visee .vs-cur{position:absolute;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;display:grid;place-items:center;
    background:radial-gradient(circle at 35% 30%,#fff 0,var(--c) 45%,rgba(0,0,0,.55) 100%);box-shadow:0 0 16px var(--c),0 0 3px #000;transition:transform .12s}
  #visee .vs-cur span{font-size:24px;line-height:1;filter:drop-shadow(0 1px 1px #000)}
  #visee .vs-cur.on{transform:scale(1.25)}
  #visee .vs-tip{position:absolute;transform:translate(26px,18px);background:rgba(20,29,35,.92);color:#f4ecdc;border:1px solid rgba(227,149,63,.5);border-radius:8px;padding:3px 9px;font:600 .8rem Alegreya,Georgia,serif;white-space:nowrap}
  </style>`);
})();
