/* Lieux · la carte d'un Porteur, tirée de sa fiche du manuel
   Un pion de héros lié à un Porteur (lié en direct, ou du même nom qu'une fiche) montre la fiche du manuel, aux couleurs du manuel :
   PV, Vitesse, Tests, Sauvegardes, attaques, réserves, Blessures. La fiche du manuel est la bonne : ses valeurs remplacent celles
   du pion, et la Vitesse de la fiche sert aux déplacements. Les PV changés ici reviennent dans une fiche gardée sur cet appareil.
   Le manuel écrit le résumé des fiches dans porteurs.lieux.pj (fiches.js, lieuxExport). Sans fiche liée, la carte reste celle de Lieux.
   Ce fichier s'accroche à l'outil sans le réécrire : il remplace statsOf, attacksOf, sheetHTML et diceClick, et garde les originaux. */
"use strict";
(() => {
  const KEY = "porteurs.lieux.pj";
  let PJ = [];
  const read = () => { try { PJ = JSON.parse(localStorage.getItem(KEY) || "{}").pj || []; } catch (e) { PJ = []; } };
  read();
  const fold = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const isHero = u => u && isUnit(u) && sideOf(u) === "hero";
  /* le Porteur d'un pion : celui que le MJ a lié (pid), sinon la fiche au même nom que le pion ou que sa figure */
  function pjOf(u) {
    if (!isHero(u) || !PJ.length) return null;
    if (u.pid) { const p = PJ.find(x => x.id === u.pid); if (p) return p; }
    const names = [u.label, FIGS[u.kind]?.[0], FIGS[u.kind]?.[1]].map(fold).filter(Boolean);
    return PJ.find(p => names.includes(fold(p.nom))) || PJ.find(p => { const n = fold(p.nom); return n && names.some(m => m.split(" ")[0] === n.split(" ")[0]); }) || null;
  }
  window.LieuxPJ = { pjOf, read: () => PJ };

  /* les valeurs du pion viennent de la fiche */
  function sync(u) {
    const p = pjOf(u); if (!p) return null;
    u.speed = p.spd; u.hp = p.pv.actuel;
    return p;
  }
  const syncAll = () => { let n = 0; for (const u of L.items) if (isHero(u) && sync(u)) n++; return n; };

  const oStats = statsOf, oAtk = attacksOf, oSheet = sheetHTML, oClick = diceClick;
  statsOf = function (u) {
    const p = pjOf(u); if (!p) return oStats(u);
    return { ...p.tests, STRd: p.saves.STR, DEXd: p.saves.DEX, INTd: p.saves.INT, WILd: p.saves.WIL, HP: p.pv.max, SPD: p.spd };
  };
  attacksOf = function (u) {
    const p = pjOf(u); if (!p) return oAtk(u);
    return p.atk.map(a => ({ name: a.n, hit: a.hit, dmg: a.dmg || null, ab: a.ab, kw: a.kw }));
  };
  diceClick = function (e, u) {
    const r = e.target.closest("[data-roll='save']");
    if (r && pjOf(u)) {
      const k = r.dataset.ab, d = statsOf(u)[k + "d"];
      rollSpec(d20(T("sauvegarde de ", "") + abilName(k) + T("", " save"), d - 10, u, "check")).then(() => renderSheet());
      return true;
    }
    return oClick(e, u);
  };

  /* la carte, aux couleurs du manuel */
  sheetHTML = function (u) {
    const p = sync(u); if (!p) return oSheet(u);
    const st = statsOf(u), atks = attacksOf(u), cur = hpOf(u), max = p.pv.max;
    const COND = { indemne: ["Indemne", "Unhurt", "ok"], blesse: ["Blessé", "Hurt", "on"], grave: ["Gravement blessé", "Badly hurt", "on"], aterre: ["À terre", "Down", "ko"] };
    const cond = cur <= 0 ? "aterre" : cur >= max ? "indemne" : cur > max / 2 ? "blesse" : "grave";
    const pill = (txt, c) => `<span class="pj-pill ${c}">${txt}</span>`;
    const sub = [p.voc, p.joueur].filter(Boolean).map(esc).join(" · ");
    const img = p.portrait ? `<img class="pj-ph${p.pj ? "" : " voc"}" src="../${esc(p.portrait)}" alt="">` : `<span class="pj-ph none">${esc((p.nom || "?")[0])}</span>`;
    let o = `<div class="pj-head" data-drag="1">${img}<div class="pj-id"><span class="pj-ey">${T("Porteur", "Bearer")}</span><b class="pj-nm">${esc(p.nom)}</b>${sub ? `<span class="pj-sub">${sub}</span>` : ""}</div><button class="sh-x" data-close="1" aria-label="${T("Fermer", "Close")}">×</button></div><div class="pj-body">`;
    o += `<div class="pj-hp"><div class="pj-hpn"><img src="symbols/hp.svg" alt=""><label><span class="sr">${T("Points de vie", "Hit points")}</span><input id="sel-hp" type="number" min="0" value="${cur}"></label><small>/ ${max}</small>${p.pv.temp ? pill("+" + p.pv.temp + T(" temp.", " temp."), "on") : ""}${pill(T(COND[cond][0], COND[cond][1]), COND[cond][2])}</div>
      <div class="pj-spd" title="${T("Vitesse", "Speed")}"><img src="symbols/spd.svg" alt="${T("Vitesse", "Speed")}">${len(p.spd)}</div></div>
      <div class="pj-bar"><i style="width:${max ? Math.max(0, Math.min(100, 100 * cur / max)) : 0}%${cur <= max / 4 ? ";background:#b5564a" : ""}"></i></div>`;
    if (p.sorts || p.ardeur) o += `<div class="pj-pools">${p.sorts ? `<span>${T("Points de sort", "Spell points")} <b>${p.sorts[0]}</b><small> / ${p.sorts[1]}</small></span>` : ""}${p.ardeur ? `<span>${T("Ardeur", "Resolve")} <b>${p.ardeur[0]}</b><small> / ${p.ardeur[1]}</small></span>` : ""}</div>`;
    o += `<div class="pj-adv" role="group" aria-label="${T("Avantage", "Advantage")}">${[[-1, T("Désavantage", "Disadvantage")], [0, T("Normal", "Normal")], [1, T("Avantage", "Advantage")]].map(([v, t]) => `<button data-adv="${v}" aria-pressed="${ADV === v}">${t}</button>`).join("")}</div>`;
    o += `<h4 class="pj-sec">${T("Tests", "Checks")}</h4><div class="pj-grid">` + Object.keys(ABIL).map(k => `<button class="pj-rr" data-roll="check" data-ab="${k}"><img src="symbols/${SYM[k]}.svg" alt=""><span>${abilName(k)}</span><b>${sgn(st[k])}</b></button>`).join("") + `</div>`;
    o += `<h4 class="pj-sec">${T("Sauvegardes", "Saves")}</h4><div class="pj-grid">` + Object.keys(ABIL).map(k => `<button class="pj-rr" data-roll="save" data-ab="${k}" title="d20 ${sgn(st[k + "d"] - 10)}"><img src="symbols/${SYM[k]}.svg" alt=""><span>${abilName(k)}</span><b>${st[k + "d"]}</b></button>`).join("") + `</div>`;
    o += `<p class="pj-vig">${T("Vigilance", "Awareness")} <b>${p.vig}</b></p>`;
    o += `<h4 class="pj-sec">${T("Attaques", "Attacks")} · ${atks.length}</h4>`;
    o += atks.length ? `<div class="pj-atk">` + atks.map((a, i) => `<div class="pj-arow"><span class="nm">${esc(a.name)}<small>${esc([a.ab, a.kw].filter(Boolean).join(" · "))}</small></span>` +
      `<button class="pj-btn" data-roll="hit" data-i="${i}">${T("Toucher", "Hit")} <b>${sgn(a.hit)}</b></button>` +
      (a.dmg ? `<button class="pj-btn" data-roll="dmg" data-i="${i}">${T("Dégâts", "Damage")} <b>${esc(a.dmg.replace(/\+/g, " + ").replace(/-/g, " − "))}</b></button>` : `<span class="pj-btn off">${T("selon la carte", "per card")}</span>`) + `</div>`).join("") + `</div>`
      : `<p class="pj-none">${T("Aucune arme en main.", "No weapon in hand.")}</p>`;
    if (p.blessures.length) o += `<h4 class="pj-sec">${T("Blessures", "Wounds")} · ${p.blessures.length}</h4><p class="pj-wounds">${p.blessures.map(w => `<span>${esc(w)}</span>`).join("")}</p>`;
    if (u.state === "down") {
      const s = u.saves || { ok: 0, ko: 0 };
      o += `<h4 class="pj-sec">${T("Jets contre la mort", "Death saves")}</h4><div class="pj-death">${u.stable ? `<p>${T("Stable.", "Stable.")}</p>` : `<button class="pj-btn wide" data-roll="death">d20 <b>10+</b></button>`}
        <span class="pips">${[0, 1, 2].map(i => `<i class="ok${i < s.ok ? " on" : ""}"></i>`).join("")}<em>·</em>${[0, 1, 2].map(i => `<i class="ko${i < s.ko ? " on" : ""}"></i>`).join("")}</span></div>`;
    }
    o += `<h4 class="pj-sec">${T("Dés", "Dice")}</h4><div class="pj-dice">${[4, 6, 8, 10, 12, 20].map(s => `<button data-roll="free" data-s="${s}" aria-label="d${s}">${dieIcon(s)}</button>`).join("")}</div>`;
    o += `<p class="pj-note">${p.kind === "local" ? T("Fiche du manuel : les PV changés ici y reviennent.", "Manual sheet: HP changed here go back to it.") : T("Fiche du manuel, en lecture : les PV changés ici restent sur cette carte.", "Manual sheet, read only: HP changed here stay on this map.")} <a href="../#p-${encodeURIComponent(p.id)}" target="_top">${T("Ouvrir la fiche", "Open the sheet")}</a></p></div>`;
    return o;
  };

  /* PV changés ici : retour dans la fiche gardée sur cet appareil */
  let hpT = 0;
  document.addEventListener("input", e => {
    if (e.target.id !== "sel-hp") return;
    const u = SHEET && L.items.find(i => i.id === SHEET.id), p = pjOf(u); if (!p || p.kind !== "local") return;
    clearTimeout(hpT); hpT = setTimeout(() => {
      try {
        const list = JSON.parse(localStorage.getItem("porteurs.fiches") || "[]"), f = list.find(x => x.id === p.id); if (!f) return;
        f.pv = { ...(f.pv || {}), actuel: u.hp }; f.maj = new Date().toISOString();
        localStorage.setItem("porteurs.fiches", JSON.stringify(list));
        p.pv.actuel = u.hp; const all = JSON.parse(localStorage.getItem(KEY) || "{}"); const q = (all.pj || []).find(x => x.id === p.id);
        if (q) { q.pv.actuel = u.hp; localStorage.setItem(KEY, JSON.stringify(all)); }
      } catch (er) { }
    }, 300);
  });
  /* le manuel a changé une fiche (autre onglet, ou le manuel sous le parchemin) : la carte suit */
  addEventListener("storage", e => { if (e.key !== KEY) return; read(); if (syncAll()) { render(); if (SHEET) renderSheet(); } });
  syncAll(); addEventListener("load", syncAll);

  document.head.insertAdjacentHTML("beforeend", `<style>
  .sheet.pj{background:#17222a;color:#ebe2cf;border:1px solid #24333d;border-radius:14px;font-family:Alegreya,'EB Garamond',Georgia,serif;width:min(390px,calc(100vw - 16px));
    box-shadow:0 18px 44px rgba(0,0,0,.6),0 0 0 1px rgba(227,149,63,.18)}
  .sheet.pj .pj-head{position:sticky;top:0;z-index:1;display:flex;gap:12px;align-items:center;background:#0e1519;padding:10px 44px 10px 12px;border-bottom:1px solid #24333d;border-radius:13px 13px 0 0;cursor:move;user-select:none;touch-action:none}
  .sheet.pj .pj-ph{width:52px;height:52px;border-radius:10px;object-fit:cover;flex:none;border:1px solid #24333d;background:#efe5cc}
  .sheet.pj .pj-ph.voc{mix-blend-mode:normal}
  .sheet.pj .pj-ph.none{display:grid;place-items:center;font:700 1.4rem Cinzel,serif;color:#e3953f;background:#17222a}
  .sheet.pj .pj-id{display:flex;flex-direction:column;min-width:0}
  .sheet.pj .pj-ey{font:500 .66rem Cinzel,serif;letter-spacing:.18em;text-transform:uppercase;color:#e3953f}
  .sheet.pj .pj-nm{font:700 1.2rem/1.15 Cinzel,serif;letter-spacing:.05em;color:#f4ecdc;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .sheet.pj .pj-sub{font-size:.85rem;color:#9fb9c4;font-style:italic}
  .sheet.pj .sh-x{border-color:#24333d;color:#9fb9c4;top:10px}.sheet.pj .sh-x:hover{border-color:#e3953f;color:#e3953f}
  .sheet.pj .pj-body{padding:10px 14px 14px}
  .sheet.pj img{filter:invert(.92) sepia(.2)}.sheet.pj .pj-ph,.sheet.pj .pj-dice img{filter:none}
  .sheet.pj .pj-hp{display:flex;align-items:center;justify-content:space-between;gap:8px}
  .sheet.pj .pj-hpn{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
  .sheet.pj .pj-hpn img{width:24px;height:24px;filter:none}
  .sheet.pj .pj-hpn input{width:64px;font:700 1.5rem/1 Cinzel,serif;text-align:center;color:#f4ecdc;background:#0e1519;border:1px solid #24333d;border-radius:8px;padding:3px 4px}
  .sheet.pj .pj-hpn input:focus{outline:2px solid #e3953f;outline-offset:1px}
  .sheet.pj .pj-hpn small{font:1rem Cinzel,serif;color:#9fb9c4;margin-right:4px}
  .sheet.pj .pj-spd{display:flex;align-items:center;gap:4px;font:700 1rem Cinzel,serif;color:#f4ecdc;white-space:nowrap}.sheet.pj .pj-spd img{width:24px;height:24px}
  .sheet.pj .pj-pill{font:.64rem Cinzel,serif;letter-spacing:.1em;text-transform:uppercase;border:1px solid #24333d;border-radius:999px;padding:1px 8px;color:#9fb9c4;white-space:nowrap}
  .sheet.pj .pj-pill.on{border-color:#e3953f;color:#e3953f}.sheet.pj .pj-pill.ok{border-color:#7fa889;color:#7fa889}.sheet.pj .pj-pill.ko{border-color:#b5564a;color:#e0a39a}
  .sheet.pj .pj-bar{height:7px;border-radius:4px;background:#24333d;overflow:hidden;margin:8px 0 2px}.sheet.pj .pj-bar i{display:block;height:100%;background:#e3953f}
  .sheet.pj .pj-pools{display:flex;gap:14px;margin-top:6px;font-size:.88rem;color:#9fb9c4}.sheet.pj .pj-pools b{font:700 1.05rem Cinzel,serif;color:#f4ecdc}
  .sheet.pj .pj-adv{display:grid;grid-template-columns:repeat(3,1fr);margin-top:10px;border:1px solid #24333d;border-radius:999px;overflow:hidden}
  .sheet.pj .pj-adv button{background:none;border:0;border-left:1px solid #24333d;padding:5px 4px;font:.7rem Cinzel,serif;letter-spacing:.06em;color:#cfd6d2;cursor:pointer}
  .sheet.pj .pj-adv button:first-child{border-left:0}.sheet.pj .pj-adv button[aria-pressed="true"]{background:rgba(227,149,63,.18);color:#e3953f}
  .sheet.pj .pj-sec{display:flex;gap:10px;align-items:center;font:500 .74rem Cinzel,serif;letter-spacing:.16em;text-transform:uppercase;color:#9fb9c4;margin:14px 0 7px;border:0;padding:0}
  .sheet.pj .pj-sec::after{content:"";flex:1;height:1px;background:#24333d}
  .sheet.pj .pj-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
  .sheet.pj .pj-rr{display:flex;flex-direction:column;align-items:center;gap:1px;background:#0e1519;border:1px solid #24333d;border-radius:10px;padding:6px 2px 5px;color:#ebe2cf;cursor:pointer}
  .sheet.pj .pj-rr img{width:24px;height:24px}.sheet.pj .pj-rr span{font:.68rem Cinzel,serif;letter-spacing:.1em;color:#9fb9c4}.sheet.pj .pj-rr b{font:700 1.2rem Cinzel,serif;color:#f4ecdc}
  .sheet.pj .pj-rr:hover,.sheet.pj .pj-rr:focus-visible,.sheet.pj .pj-btn:hover,.sheet.pj .pj-btn:focus-visible,.sheet.pj .pj-dice button:hover{background:rgba(227,149,63,.1);border-color:rgba(227,149,63,.55);outline:0}
  .sheet.pj .pj-vig{margin:6px 0 0;font-size:.85rem;color:#9fb9c4;text-align:right}.sheet.pj .pj-vig b{font:700 1rem Cinzel,serif;color:#f4ecdc}
  .sheet.pj .pj-atk{display:flex;flex-direction:column;gap:6px}
  .sheet.pj .pj-arow{display:grid;grid-template-columns:1fr auto auto;gap:6px;align-items:center;background:#0e1519;border:1px solid #24333d;border-radius:10px;padding:6px 8px}
  .sheet.pj .pj-arow .nm{font-weight:700;color:#f4ecdc;line-height:1.15}.sheet.pj .pj-arow .nm small{display:block;font-weight:400;font-size:.78rem;color:#9fb9c4}
  .sheet.pj .pj-btn{background:rgba(227,149,63,.08);border:1px solid rgba(227,149,63,.45);border-radius:999px;color:#cfd6d2;font:.72rem Cinzel,serif;letter-spacing:.06em;padding:4px 10px;cursor:pointer;white-space:nowrap}
  .sheet.pj .pj-btn b{font:700 .95rem Cinzel,serif;color:#e3953f;letter-spacing:0}.sheet.pj .pj-btn.off{opacity:.55;cursor:default;font-style:italic;background:none;border-color:#24333d}
  .sheet.pj .pj-btn.wide{flex:1}
  .sheet.pj .pj-none{color:#9fb9c4;font-style:italic;margin:0}
  .sheet.pj .pj-wounds{display:flex;flex-wrap:wrap;gap:5px;margin:0}.sheet.pj .pj-wounds span{border:1px solid #b5564a;color:#e0a39a;border-radius:999px;padding:0 9px;font-size:.85rem}
  .sheet.pj .pj-death{display:flex;align-items:center;gap:12px}.sheet.pj .pips i{border-color:#7fa889}.sheet.pj .pips i.ko{border-color:#b5564a}.sheet.pj .pips i.ok.on{background:#7fa889}.sheet.pj .pips i.ko.on{background:#b5564a}
  .sheet.pj .pj-dice{display:grid;grid-template-columns:repeat(6,1fr);gap:6px}
  .sheet.pj .pj-dice button{background:#0e1519;border:1px solid #24333d;border-radius:10px;padding:4px;cursor:pointer}.sheet.pj .pj-dice svg{width:100%;height:auto;display:block}
  .sheet.pj .pj-note{margin:12px 0 0;font-size:.78rem;font-style:italic;color:#9fb9c4}.sheet.pj .pj-note a{color:#e3953f;white-space:nowrap}
  .sheet.pj .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
  </style>`);
  // la classe pj sur la carte quand le pion a sa fiche
  const oRender = renderSheet;
  renderSheet = function (place) {
    oRender(place);
    const box = document.getElementById("sheet"), u = SHEET && L.items.find(i => i.id === SHEET.id);
    if (box && !box.hidden) box.classList.toggle("pj", !!pjOf(u));
  };
})();
