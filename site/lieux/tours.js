/* Lieux · compteur de rounds (règles, 6.1) : le MJ fait avancer le combat, la piste s'allonge d'une case à chaque round.
   L.tour = { first: "c" | "e", surprise, boss, log: ["cbce", "c"], react: { <id du pion>: true } }
     log : un texte par round, une lettre par moment joué : c = Compagnie, e = ennemis, b = demi-tour du Boss.
     Le dernier caractère est le moment en cours. Un demi-tour de Boss coupe le camp des personnages : c, b, puis c reprend.
     react : les réactions dépensées ; elles reviennent au début du tour du camp de la créature.
     act : { <id du pion>: actions dépensées } ; deux par tour (une au round 1 pour le premier camp, sans surprise ; une au demi-tour du Boss).
     mv : { <id du pion>: pieds qui restent au Déplacement en cours } (un Déplacement va jusqu'à la Vitesse, coupé autour d'une autre action).
   Marche sans connexion ; partage.js s'en sert pour verrouiller les pions des joueurs hors de leur tour. */
"use strict";
(() => {
  const BOSSES = new Set(["e_kraken"]);          // les pions dont la carte d'Adversaire porte la mention Boss
  const phase = t => t?.log?.length ? t.log[t.log.length - 1].slice(-1) : null;
  const key = t => t?.log ? t.log.join("|") : "";
  const player = () => window.LieuxDirect?.role === "joueur" || !!window.LieuxDirect?.preview;   // un joueur en direct, ou le MJ en vue joueur
  const NAMES = { c: ["Tour de la Compagnie", "The Company's turn"], e: ["Tour des ennemis", "The enemies' turn"], b: ["Demi-tour du Boss", "The Boss's half-turn"] };
  const name = p => T(...NAMES[p]);
  const heroes = () => L.items.filter(i => isUnit(i) && i.kind[0] === "h" && i.state !== "dead");
  const fighters = () => L.items.filter(i => isUnit(i) && i.state !== "dead" && !(player() && i.hidden));
  const sideKey = u => u.kind[0] === "h" ? "c" : "e";
  /* les actions : deux ronds par créature, pleins tant qu'ils restent ; l'éclair est la réaction du round */
  const MAXA = 2;
  const used = (u, t = L.tour) => t?.act?.[u.id] || 0;
  const left = (u, t = L.tour) => Math.max(0, MAXA - used(u, t));
  function spend(u, n = 1, t = L.tour) { if (!t) return; t.act = { ...(t.act || {}) }; t.act[u.id] = Math.max(0, Math.min(MAXA, used(u, t) + n)); if (!t.act[u.id]) delete t.act[u.id]; }
  // un camp commence son tour : ses actions et ses réactions reviennent
  function refill(t, p) {
    const first = t.log.length === 1 && t.log[0].length === 1 && !t.surprise;   // premier à agir (6.1) : une seule action au round 1
    t.act = { ...(t.act || {}) }; t.mv = { ...(t.mv || {}) }; t.react = { ...(t.react || {}) };
    for (const u of L.items.filter(i => isUnit(i))) {
      const boss = BOSSES.has(u.kind);
      if (p === "b" ? boss : sideKey(u) === p) {
        delete t.mv[u.id]; delete t.react[u.id];
        if (p === "b") { t.act[u.id] = MAXA - 1; delete t.react[u.id]; }
        else if (first) t.act[u.id] = MAXA - 1; else delete t.act[u.id];
      }
    }
  }

  /* ---------- avancer et reculer ---------- */
  function nextPhase(t) {           // { p, round } : ce qui vient après le moment en cours
    const p = phase(t);
    if (p === "b") return { p: "c", round: false };
    const other = p === "c" ? "e" : "c";
    return { p: other, round: other === t.first };
  }
  function enter(t, p, round) {
    const from = phase(t);
    if (round) t.log.push(p); else t.log[t.log.length - 1] += p;
    if (p === "b" || !(p === "c" && from === "b")) refill(t, p);
  }
  const halfDone = t => t.log[t.log.length - 1].includes("b");
  function commit() { changed(false); }
  function start(first, surprise, boss) { L.tour = { first, surprise, boss, log: [first], react: {}, act: {}, mv: {} }; refill(L.tour, first); FORM = false; window.LieuxCombat?.begin?.(); commit(); say(); }
  function next() { const n = nextPhase(L.tour); enter(L.tour, n.p, n.round); commit(); say(); }
  function half() { if (phase(L.tour) !== "c" || halfDone(L.tour)) return; enter(L.tour, "b", false); commit(); say(); }
  function back() {
    const l = L.tour.log; if (l.length === 1 && l[0].length === 1) return;
    l[l.length - 1] = l[l.length - 1].slice(0, -1); if (!l[l.length - 1]) l.pop();
    commit();
  }
  function say(t = L.tour) { if (t) toast(T("Round ", "Round ") + t.log.length + " · " + name(phase(t))); }
  function note(t) {
    const p = phase(t);
    if (t.log.length > 1 || p !== t.first) return p === "c" ? "" : T("Les pions des joueurs sont bloqués. Réactions permises.", "Player tokens are locked. Reactions allowed.");
    if (t.surprise) return p === "c" ? T("Surprise ! La Compagnie joue des tours complets.", "Surprise! The Company takes full turns.") : T("Surprise ! Les ennemis jouent des tours complets.", "Surprise! The enemies take full turns.");
    return T("Premier à agir : une seule action chacun ce tour-ci.", "First to act: one action each this turn.");
  }

  /* ---------- le panneau ---------- */
  document.head.insertAdjacentHTML("beforeend", `<style>
  #tours{display:none}
  body.play #tours:not([hidden]){display:grid;gap:7px;position:fixed;left:18px;top:112px;z-index:33;width:max-content;max-width:min(430px,calc(100vw - 36px));box-sizing:border-box;background:var(--ardoise);color:var(--parchemin);border:1px solid var(--parchemin);border-radius:12px;padding:9px 12px;box-shadow:0 6px 20px rgba(0,0,0,.2);font-size:.9rem}
  #tours .hd{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}
  #tours .rn{font-family:var(--f-display);font-weight:700;letter-spacing:.1em;font-size:1.05rem}
  #tours .ph{border-radius:999px;padding:1px 11px;color:#fff;font-size:.86rem}
  #tours .c{background:#2f6b4a}#tours .e{background:#8a1c1c}#tours .b{background:#8a5c12}
  #tours .track{display:flex;gap:7px;overflow-x:auto;padding:2px 2px 4px}
  #tours .rd{flex:0 0 auto;display:grid;gap:2px;justify-items:center;font-size:.72rem}
  #tours .rd.now{font-weight:700}
  #tours .sg{display:flex;gap:2px}
  #tours .sg i{display:block;width:20px;height:12px;border-radius:3px;opacity:.55}#tours .sg i.b{width:10px}
  #tours .sg i.on{opacity:1;outline:2px solid var(--braise);outline-offset:1px}
  #tours .nt{margin:0;font-size:.82rem;color:var(--givre)}
  #tours .rw{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
  #tours .rw .tb[aria-pressed=true]{opacity:.5;text-decoration:line-through}
  #tours .go{font-weight:700}
  #tours .crs{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:3px 12px;max-height:30vh;overflow:auto}
  #tours .cr{display:flex;align-items:center;gap:6px;justify-content:space-between;font-size:.82rem}
  #tours .cr .hp{margin-left:auto;margin-right:4px;font-weight:700;font-variant-numeric:tabular-nums;color:#2f6b4a}#tours .cr .hp small{font-weight:400;opacity:.65}#tours .cr .hp.hurt{color:#a8742a}#tours .cr .hp.low{color:#a8432f}
  #tours .cr .nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:inherit;color:inherit;background:none;border:0;padding:1px 4px;margin:0 -4px;border-radius:6px;cursor:pointer;text-align:left}#tours .cr .nm:hover{background:rgba(0,0,0,.07);text-decoration:underline}#tours .cr.se .nm{color:#b5564a}
  #tours .pp{display:flex;gap:3px;align-items:center;flex:none}
  #tours .pip{width:13px;height:13px;border-radius:50%;border:2px solid currentColor;background:none;padding:0;cursor:pointer;color:var(--parchemin)}
  #tours .pip.on{background:currentColor}#tours .cr.se .pip{color:#b5564a}#tours .cr.sc .pip{color:#2f6b4a}
  #tours .zap{border:0;background:none;padding:0 2px;font-size:.9rem;cursor:pointer;opacity:.25;filter:grayscale(1)}#tours .zap.on{opacity:1;filter:none}
  #tours .pip:disabled,#tours .zap:disabled{cursor:default}
  #tours label{display:flex;gap:7px;align-items:center}
  body:is(.lx-joueur,.lx-apercu) #t-tours{display:none!important}
  #t-go{display:none}
  body.play:not(.lx-joueur):not(.lx-apercu) #t-go:not([hidden]){display:block;position:fixed;left:50%;bottom:80px;transform:translateX(-50%);z-index:36;font:700 1.15rem/1 var(--f-display,Georgia),serif;letter-spacing:.04em;color:#fff;background:#8a1c1c;border:2px solid var(--parchemin,#fbf6e9);border-radius:999px;padding:12px 30px;box-shadow:0 8px 24px rgba(0,0,0,.35);cursor:pointer}
  body.play #t-go:hover{background:#a52424}
  body.play.lx-nocb #t-go{background:#b07d2b}body.play.lx-nocb #t-go:hover{background:#c58f35}
  body.play .toast{bottom:140px;z-index:75}
  @media (max-width:700px){body.play #tours:not([hidden]){top:auto;bottom:130px;left:8px;max-width:calc(100vw - 16px);padding:7px 10px;gap:5px}#tours .nt{display:none}body.play .toast{bottom:auto;top:130px}}
  </style>`);
  const box = document.createElement("div");
  box.id = "tours"; box.hidden = true; box.setAttribute("role", "region"); document.body.append(box);
  const btn = document.createElement("button");
  btn.className = "tb"; btn.id = "t-tours"; btn.setAttribute("aria-controls", "tours"); $("#t-dice").after(btn);
  // le grand bouton du MJ, en bas au centre : « Lancer le combat », puis le moment suivant (« Prochain round » quand un round commence)
  const go = document.createElement("button");
  go.id = "t-go"; go.hidden = true; document.body.append(go);
  let FORM = false, HIDE = false, sure = 0, shown = "";
  go.onclick = () => { if (player()) return; HIDE = false; if (L?.tour?.log?.length) next(); else { FORM = true; draw(); } };

  function formHTML() {
    const boss = L.items.some(i => BOSSES.has(i.kind) && i.state !== "dead");
    return `<div class="hd"><span class="rn">${T("DÉBUT DU COMBAT", "START OF COMBAT")}</span></div>
      <div class="rw">${T("Qui agit en premier ?", "Who acts first?")}</div>
      <div class="rw"><label><input type="radio" name="tr-first" value="c" checked> ${T("La Compagnie", "The Company")}</label><label><input type="radio" name="tr-first" value="e"> ${T("Les ennemis", "The enemies")}</label></div>
      <label><input type="checkbox" id="tr-sur"> ${T("Par surprise (tours complets au round 1)", "By surprise (full turns in round 1)")}</label>
      <label><input type="checkbox" id="tr-boss"${boss ? " checked" : ""}> ${T("Il y a un Boss (un demi-tour par round)", "There is a Boss (one half-turn per round)")}</label>
      <div class="rw"><button class="tb primary" data-tr="start">${T("Commencer le round 1", "Start round 1")}</button><button class="tb" data-tr="cancel">${T("Annuler", "Cancel")}</button></div>`;
  }
  function panelHTML(t) {
    const p = phase(t), me = player(), n = nextPhase(t), nt = note(t), D = window.LieuxDirect;
    const track = t.log.map((r, i) => { const last = i === t.log.length - 1;
      return `<div class="rd${last ? " now" : ""}"><span class="sg">${[...r].map((s, k) => `<i class="${s}${last && k === r.length - 1 ? " on" : ""}" title="${esc(name(s))}"></i>`).join("")}</span><span>${i + 1}${i === 0 && t.surprise ? " !" : ""}</span></div>`; }).join("");
    const row = u => { const ru = !!t.react?.[u.id] || !!D?.reacting?.(u.id), can = !me || (D.mineUnit(u) && p !== "c" && !ru), a = left(u, t);
      const pips = [0, 1].map(i => `<button class="pip${i < a ? " on" : ""}" data-act="${esc(u.id)}" data-n="${i < a ? 1 : -1}"${me ? " disabled" : ""} aria-label="${i < a ? T("Action disponible", "Action available") : T("Action utilisée", "Action used")}"></button>`).join("");
      return `<div class="cr s${sideKey(u)}"><button class="nm" data-unit="${esc(u.id)}" title="${T("Ouvrir sa fiche", "Open its card")}">${esc(u.label)}</button>${me || u.hp == null && !hpMax(u) ? "" : (() => { const h = hpOf(u), m = hpMax(u); return `<span class="hp${h <= m / 4 ? " low" : h < m ? " hurt" : ""}" title="${T("Points de vie", "Hit points")}">${h}<small>/${m}</small></span>`; })()}<span class="pp">${pips}<button class="zap${ru ? "" : " on"}" data-react="${esc(u.id)}" aria-pressed="${ru}"${can ? "" : " disabled"} aria-label="${ru ? T("Réaction utilisée", "Reaction used") : T("Réaction disponible", "Reaction available")}">⚡</button></span></div>`; };
    const fs = fighters(), hs = fs.filter(u => sideKey(u) === "c").map(row).join("") + fs.filter(u => sideKey(u) === "e").map(row).join("");
    return `<div class="hd"><span class="rn">ROUND ${t.log.length}</span><span class="ph ${p}">${name(p)}</span></div>
      <div class="track">${track}</div>${nt ? `<p class="nt">${nt}</p>` : ""}
      ${hs ? `<div class="crs" title="${T("Deux actions par tour (ronds pleins : il en reste) et une réaction par round (⚡), qui revient au début du tour de son camp.", "Two actions per turn (filled: still available) and one reaction per round (⚡), back at the start of its side's turn.")}">${hs}</div>` : ""}
      ${me ? "" : `<div class="rw"><button class="tb" data-tr="back" title="${T("Revenir au moment précédent", "Back to the previous moment")}" aria-label="${T("Reculer", "Back")}"${t.log.length === 1 && t.log[0].length === 1 ? " disabled" : ""}>◂</button>${t.boss && p === "c" && !halfDone(t) ? `<button class="tb" data-tr="half">½ Boss</button>` : ""}<button class="tb primary go" data-tr="next">${p === "b" ? T("Reprendre le tour de la Compagnie", "Resume the Company's turn") : (n.round ? "Round " + (t.log.length + 1) + " · " : "") + name(n.p)} ▸</button><button class="tb" data-tr="end">${sure ? T("Terminer ?", "End it?") : T("Fin", "End")}</button></div>`}`;
  }
  function draw() {
    const t = L?.tour?.log?.length ? L.tour : null;
    btn.textContent = "⏳ Rounds"; btn.setAttribute("aria-pressed", !!(t ? !HIDE : FORM));
    go.hidden = player() || (!t && FORM);
    go.textContent = !t ? T("⚔ Lancer le combat", "⚔ Start the fight") : (n => n.round ? T("Prochain round ▸", "Next round ▸") : name(n.p) + " ▸")(nextPhase(t));
    const on = t ? !HIDE || player() : FORM && !player();
    const html = !on ? "" : t ? panelHTML(t) : formHTML();
    box.hidden = !on;
    if (html === shown) return;                    // rien de neuf : on ne touche pas au formulaire en cours ni au défilement
    shown = html; box.innerHTML = html;
    const tr = box.querySelector(".track"); if (tr) tr.scrollLeft = tr.scrollWidth;
  }
  btn.onclick = () => { if (L.tour) HIDE = !HIDE; else FORM = !FORM; draw(); };
  box.onclick = e => {
    const nu = e.target.closest("[data-unit]");     // un nom : sa fiche s'ouvre, à côté du panneau
    if (nu) { const u = L.items.find(i => i.id === nu.dataset.unit); if (u) { const r = box.getBoundingClientRect(); SEL = u.id; openSheet(u, r.right + 12, r.top); if (typeof render === "function") render(); } return; }
    const ac = e.target.closest("[data-act]");
    if (ac && !player()) { const u = L.items.find(i => i.id === ac.dataset.act); if (u) { spend(u, +ac.dataset.n); window.LieuxCombat?.note?.(T(`${u.label} : actions ajustées par le MJ`, `${u.label}: actions adjusted by the GM`)); commit(); } return; }
    const r = e.target.closest("[data-react]");
    if (r) {
      if (player()) { window.LieuxDirect.react(r.dataset.react); draw(); return; }
      const m = L.tour.react = { ...(L.tour.react || {}) }; if (m[r.dataset.react]) delete m[r.dataset.react]; else m[r.dataset.react] = true;
      commit(); return;
    }
    const b = e.target.closest("[data-tr]"); if (!b || player()) return;
    const a = b.dataset.tr;
    if (a === "start") start(box.querySelector("[name=tr-first]:checked").value, $("#tr-sur").checked, $("#tr-boss").checked);
    if (a === "cancel") { FORM = false; draw(); }
    if (a === "next") next();
    if (a === "half") half();
    if (a === "back") back();
    if (a === "end") {                             // un second clic confirme
      if (!sure) { sure = setTimeout(() => { sure = 0; draw(); }, 3000); draw(); return; }
      clearTimeout(sure); sure = 0; delete L.tour; commit(); toast(T("Combat terminé.", "Combat over."));
    }
  };
  const _render = render;
  render = function (...a) { const r = _render.apply(this, a); draw(); return r; };
  window.TOURS = { phase, key, say, locked: t => !!phase(t) && phase(t) !== "c", draw, left, used, spend, MAXA, sideKey, BOSSES };
  draw();
})();
