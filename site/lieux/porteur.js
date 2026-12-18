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
  window.LieuxPJ = { pjOf, read: () => PJ, openRoll: (u, key, step) => openRoll(u, key, step),
    // des PV changés par le combat (combat.js) : dans le résumé, et dans la fiche si elle est sur cet appareil
    setHP(u, hp, temp) { const p = pjOf(u); if (!p) return false; p.pv.actuel = hp; if (temp != null) p.pv.temp = temp; u.hp = hp; saveHP(p); return true; },
    // un sort de Livre lancé (combat.js, sorts de zone) : ses points de sort décomptés ; false s'il n'en reste pas assez (dry : vérifier seulement)
    cast(u, o, dry) { const p = pjOf(u); return p ? castSpell(p, o, dry) : true; } };

  /* les valeurs du pion viennent de la fiche */
  function sync(u) {
    const p = pjOf(u); if (!p) return null;
    u.speed = p.spd; u.hp = p.pv.actuel;
    if (u.hp > 0 && u.state === "down") { u.state = "prone"; u.saves = { ok: 0, ko: 0 }; }   // soigné ailleurs (potion, manuel) : il se relève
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
  /* ---------- fiche de l'appareil : on y écrit PV, utilisations et Ardeur ---------- */
  function writeLocal(p, fn) {
    if (p.kind !== "local") return false;
    try {
      const list = JSON.parse(localStorage.getItem("porteurs.fiches") || "[]"), f = list.find(x => x.id === p.id); if (!f) return false;
      fn(f); f.maj = new Date().toISOString(); localStorage.setItem("porteurs.fiches", JSON.stringify(list)); return true;
    } catch (e) { return false; }
  }
  /* La fiche est aussi dans le compte (persos/{pid}, porteurs-firebase.js : Auth.fiche) : chaque changement y part, regroupé par
     pause de 0,35 s, que la fiche soit celle du joueur (sur cet appareil) ou celle d'un joueur vue par le MJ. Les valeurs écrites sont
     absolues (PV, utilisations cochées, Ardeur dépensée, potions restantes) : une écriture faite deux fois ne compte pas double. */
  const PEND = {}, BUSY = {};
  const FA = () => window.PorteursAuth?.user && window.PorteursAuth.fiche;
  const condOf = p => { const c = +p.pv.actuel || 0, m = Math.max(1, +p.pv.max || 1); return c <= 0 ? "aterre" : c >= m ? "indemne" : c > m / 2 ? "blesse" : "grave"; };
  function save(p, fn) {
    writeLocal(p, fn); keepPJ();
    if (!FA() || p.kind === "pub") return;
    const q = PEND[p.id] = PEND[p.id] || { fns: [], t: 0 };
    q.fns.push(fn); clearTimeout(q.t); q.t = setTimeout(() => flush(p), 350);
  }
  function flush(p) {
    const q = PEND[p.id]; if (!q) return; delete PEND[p.id];
    BUSY[p.id] = (BUSY[p.id] || 0) + 1;
    FA().patch(p.id, f => { q.fns.forEach(fn => fn(f)); }, condOf(p))
      .catch(e => { console.warn("Lieux : fiche", p.id, e?.code || e); if (typeof toast === "function") toast(T("La fiche n'a pas pu être mise à jour dans le compte.", "The sheet couldn't be updated in the account.")); })
      .finally(() => { BUSY[p.id]--; });
  }
  const saveHP = p => { const hp = p.pv.actuel, temp = p.pv.temp; save(p, f => { f.pv = { ...(f.pv || {}), actuel: hp, ...(temp != null ? { temp } : {}) }; }); };
  // les objets d'une carte (potions…) ramenés à n dans les emplacements de la fiche ; un emplacement vidé redevient libre
  function setQty(f, id, n) {
    const sl = f.equip?.objet; if (!Array.isArray(sl)) return;
    let have = sl.reduce((a, v) => a + ((v?.c || v) === id ? (v.n || 1) : 0), 0);
    for (let i = sl.length - 1; i >= 0 && have > n; i--) {
      const v = sl[i]; if ((v?.c || v) !== id) continue;
      const k = Math.min(have - n, v.n || 1); have -= k;
      if ((v.n || 1) - k <= 0) sl[i] = { c: "", n: 1 }; else sl[i] = { ...v, n: (v.n || 1) - k };
    }
  }
  /* la fiche a changé dans le compte (le manuel, un autre appareil, le MJ ou le joueur) : la carte suit */
  const WATCH = new Map();
  function fromSheet(p, f) {
    if (PEND[p.id] || BUSY[p.id]) return false;   // une écriture d'ici est en route : la carte a déjà la bonne valeur
    const num = v => +v || 0, was = JSON.stringify([p.pv, p.des, p.ardeur, p.sorts]);
    if (f.pv) { p.pv.actuel = f.pv.actuel ?? p.pv.max; p.pv.temp = num(f.pv.temp); }
    const used = id => num((f.uses || {})[id]);
    if (p.des) {
      for (const x of Object.values(p.des.fx || {})) if (x.max != null) x.left = Math.max(0, x.max - used(x.id));
      for (const o of p.des.opts || []) {
        if (o.uses) o.uses.left = Math.max(0, o.uses.max - used(o.src));
        if (o.qty != null) o.qty = (f.equip?.objet || []).reduce((a, v) => a + ((v?.c || v) === o.src ? (v.n || 1) : 0), 0);
      }
    }
    if (p.ardeur) { p.ardeur[0] = Math.max(0, p.ardeur[1] - num(f.ardeur?.depense)); if (p.des) p.des.ardeur = p.ardeur[0]; }
    if (p.sorts) p.sorts[0] = Math.max(0, p.sorts[1] - num(f.sorts?.depense));
    return JSON.stringify([p.pv, p.des, p.ardeur, p.sorts]) !== was;
  }
  function watchAll() {
    const A = FA(); if (!A) return;
    for (const p of PJ) {
      if (p.kind === "pub" || WATCH.has(p.id)) continue;
      WATCH.set(p.id, A.watch(p.id, f => {
        const q = PJ.find(x => x.id === p.id); if (!q || !fromSheet(q, f)) return;
        keepPJ(); syncAll();
        if (typeof changed === "function") changed(false); else { render(); if (SHEET) renderSheet(); }
      }));
    }
  }
  window.PorteursAuth?.ready?.then(api => { if (api) watchAll(); });
  window.LieuxPJ.follow = watchAll;
  const keepPJ = () => { try { const all = JSON.parse(localStorage.getItem(KEY) || "{}"); all.pj = PJ; localStorage.setItem(KEY, JSON.stringify(all)); } catch (e) { } };
  // une utilisation limitée cochée (ou de l'Ardeur dépensée) : dans le résumé, et dans la fiche si elle est sur cet appareil
  function spend(p, k) {
    const f = p.des.fx[k]; if (!f || f.left == null || f.left <= 0) return false;
    f.left--; const n = f.max - f.left; save(p, x => { x.uses = { ...(x.uses || {}), [f.id]: n }; }); return true;
  }
  function spendEff(p, o) { if (!o.uses || o.uses.left <= 0) return; o.uses.left--; const n = o.uses.max - o.uses.left; save(p, x => { x.uses = { ...(x.uses || {}), [o.src]: n }; }); }
  function spendArdeur(p, n) {
    p.des.ardeur -= n; if (p.ardeur) p.ardeur[0] = Math.max(0, p.ardeur[0] - n);
    const dep = p.ardeur ? p.ardeur[1] - p.ardeur[0] : null;
    save(p, x => { x.ardeur = { ...(x.ardeur || {}) }; x.ardeur.depense = dep != null ? dep : (+x.ardeur.depense || 0) + n; });
  }
  // points de sort dépensés (n > 0) ou rendus (n < 0), sur la carte et dans la fiche
  function spendSorts(p, n) {
    if (!p.sorts) return; p.sorts[0] = Math.max(0, Math.min(p.sorts[1], p.sorts[0] - n));
    const dep = p.sorts[1] - p.sorts[0]; save(p, x => { x.sorts = { ...(x.sorts || {}), depense: dep }; });
  }
  // un sort de Livre coûte son niveau en points de sort (9.2) ; un tour de magie, une arme ou un pouvoir ne coûtent rien ici
  const costOf = (p, o) => p.sorts && o?.kind === "atk" ? +o.cost || 0 : 0;
  function castSpell(p, o, dry) {
    const c = costOf(p, o); if (!c) return true;
    if (p.sorts[0] < c) { if (typeof toast === "function") toast(T(`${o.n} : il faut ${c} point${c > 1 ? "s" : ""} de sort, il en reste ${p.sorts[0]}.`, `${o.n}: needs ${c} spell point${c > 1 ? "s" : ""}, ${p.sorts[0]} left.`)); return false; }
    if (!dry) spendSorts(p, c);
    return true;
  }
  // un consommable utilisé (potion…) : un de moins dans la fiche
  /* ---------- le Reset du combat (combat.js) : l'état des fiches au début du combat, et le repos long ---------- */
  const usesMap = p => { const u = {}; if (p.des) { for (const x of Object.values(p.des.fx || {})) if (x.max != null && x.id) u[x.id] = x.max - x.left; for (const o of p.des.opts || []) if (o.uses && o.src) u[o.src] = o.uses.max - o.uses.left; } return u; };
  window.LieuxPJ.snap = () => Object.fromEntries(PJ.map(p => [p.id, { hp: p.pv.actuel, temp: p.pv.temp, ardeur: p.ardeur ? p.ardeur[0] : null, sorts: p.sorts ? p.sorts[0] : null,
    fx: Object.fromEntries(Object.entries(p.des?.fx || {}).filter(([, x]) => x.max != null).map(([k, x]) => [k, x.left])),
    ou: Object.fromEntries((p.des?.opts || []).filter(o => o.uses).map(o => [o.key, o.uses.left])) }]));
  // remet chaque fiche comme au début du combat : PV, utilisations, Ardeur, points de sort (les potions bues ne reviennent pas)
  window.LieuxPJ.restore = snap => {
    for (const p of PJ) {
      const s = snap?.[p.id]; if (!s) continue;
      p.pv.actuel = s.hp; p.pv.temp = s.temp;
      if (p.ardeur && s.ardeur != null) { p.ardeur[0] = s.ardeur; if (p.des) p.des.ardeur = s.ardeur; }
      if (p.sorts && s.sorts != null) p.sorts[0] = s.sorts;
      for (const [k, v] of Object.entries(s.fx || {})) if (p.des?.fx?.[k]) p.des.fx[k].left = v;
      for (const o of p.des?.opts || []) if (o.uses && s.ou?.[o.key] != null) o.uses.left = s.ou[o.key];
      const hp = s.hp, temp = s.temp, uses = usesMap(p), dep = p.ardeur ? p.ardeur[1] - p.ardeur[0] : null, sdep = p.sorts ? p.sorts[1] - p.sorts[0] : null;
      save(p, f => { f.pv = { ...(f.pv || {}), actuel: hp, temp }; f.uses = { ...(f.uses || {}), ...uses }; if (dep != null) f.ardeur = { ...(f.ardeur || {}), depense: dep }; if (sdep != null) f.sorts = { ...(f.sorts || {}), depense: sdep }; });
    }
    syncAll();
  };
  // un repos long sans jet de Rune dormante : PV au maximum, points de sort, Ardeur et utilisations rendus, jets contre la mort effacés
  window.LieuxPJ.longRest = p => {
    if (!p) return;
    p.pv.actuel = p.pv.max; p.pv.temp = 0; p.morts = { ok: 0, ko: 0 };
    if (p.sorts) p.sorts[0] = p.sorts[1];
    if (p.ardeur) { p.ardeur[0] = p.ardeur[1]; if (p.des) p.des.ardeur = p.ardeur[1]; }
    for (const x of Object.values(p.des?.fx || {})) if (x.max != null) x.left = x.max;
    for (const o of p.des?.opts || []) if (o.uses) o.uses.left = o.uses.max;
    const max = p.pv.max;
    save(p, f => { delete f.charges; f.pv = { ...(f.pv || {}), actuel: max, temp: 0 }; f.sorts = { ...(f.sorts || {}), depense: 0 }; f.ardeur = { ...(f.ardeur || {}), depense: 0 }; f.morts = { ok: 0, ko: 0 }; f.uses = {}; });
  };
  function consume(p, o) { if (o.qty == null || o.qty <= 0) return false; o.qty--; const n = o.qty; save(p, x => setQty(x, o.src, n)); return true; }

  /* ---------- le jet en préparation : les règles du lanceur de dés du manuel ----------
     Attaque : jusqu'à 2 dés d'avantage, 20 naturel = critique (dés de dégâts ×2, ×3 pour une arme Brutale), puis l'étape des dégâts.
     Test et sauvegarde : 1 dé d'avantage, sauvegarde = d20 + Défense − 10. Habiletés à utilisation limitée proposées avant le jet,
     relances proposées après (Chance, Expertise, Ténacité, Anneau, Altération du destin), Armes lourdes relance les 1 et 2 d'une arme à Deux mains. */
  const BOOKS = new Set();   // les livres de sorts dépliés, par Porteur
  document.addEventListener("toggle", e => { const d = e.target; if (d?.dataset?.book) d.open ? BOOKS.add(d.dataset.book) : BOOKS.delete(d.dataset.book); }, true);
  let J = null;   // { uid, key, step: "atk" | "dmg" | "eff", adv, bonus, hands, use, reliable, crit, res }
  const half = (p, k) => p.des.half[k];
  const optOf = p => J && p.des.opts.find(o => o.key === J.key);
  function limits(p, o) {
    const fx = p.des.fx, out = [];
    if (o.kind === "atk" && J.step === "atk") {
      if (o.weapon && o.ranged && fx.visee) out.push({ k: "visee", t: T("+2 au toucher", "+2 to hit") });
      if (!o.weapon && fx.pointFaible && half(p, "INT") > 0) out.push({ k: "pointFaible", t: T(`+${half(p, "INT")} au toucher, vise sa Défense la plus basse`, `+${half(p, "INT")} to hit, targets its lowest Defense`) });
    }
    if (o.kind === "atk" && (J.step === "dmg" || J.step === "atk") && o.weapon && o.dmg.length) {
      if (!o.ranged && fx.frappe && p.des.INT > 0) out.push({ k: "frappe", t: T(`+${p.des.INT} dégâts (INT)`, `+${p.des.INT} damage (INT)`) });
      if (fx.colere && half(p, "STR") > 0) out.push({ k: "colere", t: T(`+${half(p, "STR")}d6 dégâts Radiants`, `+${half(p, "STR")}d6 Radiant damage`) });
    }
    return out.filter(x => fx[x.k].left > 0 || J.use[x.k]);
  }
  const limHit = (p, o) => o.kind !== "atk" ? 0 : (J.use.visee ? 2 : 0) + (J.use.pointFaible ? half(p, "INT") : 0);
  const critX = o => o.brutal ? 3 : 2;
  function dmgGroups(p, o) {
    const v = o.dmg[Math.min(J.hands, o.dmg.length - 1)]; if (!v) return [];
    const m = J.crit ? critX(o) : 1, g = [{ sides: v.f, n: v.n * m }];
    if (o.kind === "atk" && J.use.colere) g.push({ sides: 6, n: half(p, "STR") * m });
    return g;
  }
  const dTxt = g => g.map(x => `${x.n}d${x.sides}`).join(" + ");
  const sg = n => (n >= 0 ? "+ " : "− ") + Math.abs(n);
  function preview(p, o) {
    if (J.step === "dmg" || J.step === "eff") {
      const g = dmgGroups(p, o), m = o.dmod + (J.use.frappe ? p.des.INT : 0) + (J.step === "eff" ? J.bonus : 0);
      return `${dTxt(g)}${m ? " " + sg(m) : ""}`;
    }
    const mod = o.hit + J.bonus + limHit(p, o);
    return `${J.adv ? `${1 + Math.abs(J.adv)} d20 (${J.adv > 0 ? T("le plus haut", "highest") : T("le plus bas", "lowest")})` : "d20"} ${sg(mod)}`;
  }
  function openRoll(u, key, step) {
    const p = pjOf(u), o = p?.des?.opts.find(x => x.key === key); if (!o) return;
    J = { uid: u.id, key, step: step || (o.kind === "eff" ? "eff" : "atk"), adv: 0, bonus: 0, hands: 0, use: {}, reliable: false, crit: false, res: null };
    // une cible choisie sur la carte (combat.js) : l'avantage proposé, puis « Touché » ou « Raté » contre sa Défense
    const C = window.LieuxCombat, t = o.kind === "atk" && (C?.target(u) || C?.autoTarget?.(u, key));
    if (t) { J.tgt = t.id; J.step = "atk"; J.adv = C.advice(u, o, t).adv; }
    renderSheet();
  }
  function rollHTML(p) {
    const o = optOf(p); if (!o) return "";
    const fx = p.des.fx, kind = { atk: J.step === "dmg" ? T("dégâts", "damage") : T("jet d'attaque", "attack roll"), eff: o.heal ? T("soins", "healing") : T("dégâts", "damage"), test: "", save: T("d20 + Défense − 10", "d20 + Defense − 10") }[o.kind];
    let h = `<div class="pj-roll"><div class="pj-rh"><b>${esc(o.n)}</b>${kind ? `<span>${kind}${J.crit ? T(` · critique ×${critX(o)}`, ` · critical ×${critX(o)}`) : ""}</span>` : ""}<button class="pj-rx" data-jx="1" aria-label="${T("Fermer le jet", "Close the roll")}">×</button></div>`;
    if (J.step === "atk" && o.maxAdv) {
      const lbl = J.adv === 0 ? T("Normal · 1 d20", "Normal · 1 d20") : J.adv > 0 ? T(`Avantage · ${1 + J.adv} d20, le plus haut`, `Advantage · ${1 + J.adv} d20, keep highest`) : T(`Désavantage · ${1 - J.adv} d20, le plus bas`, `Disadvantage · ${1 - J.adv} d20, keep lowest`);
      h += `<div class="pj-advs ${J.adv > 0 ? "adv" : J.adv < 0 ? "dis" : ""}"><button data-jadv="-1"${J.adv <= -o.maxAdv ? " disabled" : ""} aria-label="${T("Vers le désavantage", "Toward disadvantage")}">−</button><span>${lbl}</span><button data-jadv="1"${J.adv >= o.maxAdv ? " disabled" : ""} aria-label="${T("Vers l'avantage", "Toward advantage")}">+</button></div>`;
    }
    if ((J.step === "dmg" || J.step === "eff" || (J.step === "atk" && o.kind === "atk")) && o.dmg.length > 1) h += `<div class="pj-hands">${o.dmg.map((d, i) => `<button data-jhands="${i}" aria-pressed="${J.hands === i}">${i ? T("Deux mains", "Two hands") : T("Une main", "One hand")} · ${d.n}d${d.f}</button>`).join("")}</div>`;
    const lims = limits(p, o);
    if (lims.length) h += `<div class="pj-spec"><span class="h">${T("Habiletés spéciales", "Special abilities")}</span>` + lims.map(x => `<button class="pj-sb${J.use[x.k] ? " on" : ""}" data-juse="${x.k}" aria-pressed="${!!J.use[x.k]}"><i>${J.use[x.k] ? "✓" : ""}</i><span><b>${esc(fx[x.k].ab)}</b><small>${esc(x.t)}</small></span><em>${T(`reste ${fx[x.k].left}/${fx[x.k].max}`, `${fx[x.k].left}/${fx[x.k].max} left`)}</em></button>`).join("") + `</div>`;
    const notes = [];
    if (o.kind === "atk" && o.twoH && o.dmg.length && fx.armesLourdes) notes.push(`<span class="on">${esc(fx.armesLourdes.n)} · ${T("dégâts : 1 et 2 relancés une fois", "damage: 1s and 2s rerolled once")}</span>`);
    if (o.kind === "atk" && o.brutal) notes.push(`<span class="on">${T("Brutale · critique : dégâts lancés trois fois", "Brutal · critical: damage rolled three times")}</span>`);
    if (o.kind === "test" && fx.filou) notes.push(`<button data-jrel="1" aria-pressed="${J.reliable}">${T("Coup sûr", "Reliable")} · ${T("se faufiler, crocheter, poches, pièges : un d20 sous 10 compte 10", "sneak, locks, pockets, traps: a d20 under 10 counts as 10")}</button>`);
    if (J.step === "atk" && fx.chance) notes.push(`<span class="${fx.chance.left > 0 ? "" : "off"}">${esc(fx.chance.n)} · ${fx.chance.left > 0 ? T("un 1 sur le d20 peut être relancé (1/C.R.)", "a 1 on the d20 can be rerolled (1/S.R.)") : T("utilisée, revient au repos court", "used, back on a short rest")}</span>`);
    const sc = J.step === "atk" ? costOf(p, o) : 0;
    if (sc) notes.push(`<span class="${p.sorts[0] >= sc ? "on" : "off"}">${T("Points de sort", "Spell points")} · ${p.sorts[0] >= sc ? T(`${sc} dépensé${sc > 1 ? "s" : ""} au lancer (reste ${p.sorts[0]}/${p.sorts[1]})`, `${sc} spent on casting (${p.sorts[0]}/${p.sorts[1]} left)`) : T(`il en faut ${sc}, reste ${p.sorts[0]}/${p.sorts[1]}`, `needs ${sc}, ${p.sorts[0]}/${p.sorts[1]} left`)}</span>`);
    if (o.kind === "eff" && o.uses) notes.push(`<span class="${o.uses.left ? "on" : "off"}">${o.uses.left ? T(`une utilisation sera cochée (reste ${o.uses.left}/${o.uses.max})`, `one use will be ticked (${o.uses.left}/${o.uses.max} left)`) : T("plus d'utilisation (revient au repos)", "no uses left (back on a rest)")}</span>`);
    if (notes.length) h += `<div class="pj-fx">${notes.join("")}</div>`;
    if (J.step !== "dmg" && J.step !== "done") h += `<div class="pj-bon"><span>${T("Bonus ou malus", "Bonus or penalty")}</span><button data-jbon="-1">−</button><b>${J.bonus >= 0 ? "+" : "−"}${Math.abs(J.bonus)}</b><button data-jbon="1">+</button><button class="aide" data-jbon="aide">${T("Aide +3", "Help +3")}</button></div>`;
    if (J.step !== "done" && !(o.kind === "atk" && J.step === "atk")) h += `<div class="pj-go"><code>${esc(preview(p, o))}</code>${J.step === "dmg" && J.hitRes ? `<button class="pj-roll-b miss" data-jmiss="1" title="${T("Le MJ annonce un raté : pas de dégâts", "The DM calls a miss: no damage")}">${T("Raté", "Miss")}</button>` : ""}<button class="pj-roll-b${J.step === "dmg" ? " dmg" : ""}" data-jgo="1">${J.step === "dmg" ? (J.hitRes ? (J.crit ? T(`Touché : dégâts ×${critX(o)}`, `Hit: damage ×${critX(o)}`) : T("Touché : dégâts", "Hit: damage")) : J.crit ? T(`Lancer les dégâts ×${critX(o)}`, `Roll damage ×${critX(o)}`) : T("Lancer les dégâts", "Roll damage")) : o.kind === "atk" ? T("Lancer l'attaque", "Roll attack") : T("Lancer", "Roll")}</button></div>`;
    if (J.hitRes && J.res !== J.hitRes) h += `<div class="pj-res ${J.hitRes.tone || ""}"><b>${J.hitRes.total}</b><span>${esc(J.hitRes.verdict)}</span></div>`;
    if (J.res) h += `<div class="pj-res ${J.res.tone || ""}"><b>${J.res.total}</b><span>${esc(J.res.verdict)}</span>${J.res.notes?.length ? `<small>${J.res.notes.map(esc).join(" · ")}</small>` : ""}</div>`;
    if (J.res?.rr?.length) h += `<div class="pj-rrl">${J.res.rr.map(r => `<button data-jrr="${r.k}"${r.off ? " disabled" : ""}>↻ ${esc(r.t)}</button>`).join("")}</div>`;
    return h + `</div>`;
  }
  // relances au choix, une fois le d20 connu
  function rerolls(p, o, R) {
    const fx = p.des.fx, out = [];
    if (fx.chance && R.nat === 1 && !R.usedChance) out.push({ k: "chance", t: fx.chance.left > 0 ? T(`${fx.chance.n} : relancer ce 1 (1/C.R.)`, `${fx.chance.n}: reroll this 1 (1/S.R.)`) : T(`${fx.chance.n} : déjà utilisée (repos court)`, `${fx.chance.n}: already used (short rest)`), off: !(fx.chance.left > 0) });
    if (o.kind === "test" && fx.expertise && !R.usedExpertise) out.push({ k: "expertise", t: fx.expertise.left > 0 ? T(`${fx.expertise.n} : relancer si raté, test couvert par un Domaine (1/C.R.)`, `${fx.expertise.n}: reroll if failed and a Domain covers it (1/S.R.)`) : T(`${fx.expertise.n} : déjà utilisée (repos court)`, `${fx.expertise.n}: already used (short rest)`), off: !(fx.expertise.left > 0) });
    if (o.kind === "test" && fx.tenacite && !R.usedTenacite && fx.tenacite.left > 0) out.push({ k: "tenacite", t: T(`${fx.tenacite.ab} : +2 si le test est raté (reste ${fx.tenacite.left}/${fx.tenacite.max})`, `${fx.tenacite.ab}: +2 if the check failed (${fx.tenacite.left}/${fx.tenacite.max} left)`) });
    if (o.kind === "save" && fx.anneau && !R.usedAnneau && fx.anneau.left > 0) out.push({ k: "anneau", t: T(`${fx.anneau.ab} : +2 à la Défense (reste ${fx.anneau.left}/${fx.anneau.max})`, `${fx.anneau.ab}: +2 to the Defense (${fx.anneau.left}/${fx.anneau.max} left)`) });
    const tw = fx.litanie?.twist;
    if (tw && !R.usedTwist) out.push({ k: "twist", t: `${tw.n} : ${T("relancer le jet", "reroll the roll")} (${tw.cost} ${T("Ardeur", "Resolve")}${p.des.ardeur < tw.cost ? T(", pas assez", ", not enough") : ""})`, off: p.des.ardeur < tw.cost });
    return out;
  }
  const u0 = j => L.items.find(i => i.id === j.uid);
  // le résultat d'un d20, avec ses règles : avantage, Coup sûr, critique
  function d20Result(p, o, R) {
    const nat = R.nat, mod = R.mod, notes = [...(R.notes || [])];
    let sum = nat;
    if (o.kind === "test" && J.reliable && p.des.fx.filou && nat < 10) { sum = 10; notes.push(T(`Coup sûr : ${nat} compte comme 10`, `Reliable: ${nat} counts as 10`)); }
    const total = sum + mod + (R.flat || 0);
    let verdict, tone = "";
    const C = window.LieuxCombat, t = J?.tgt && o.kind === "atk" && C?.target(u0(J)), hit = t ? C.judge(u0(J), o, { nat, total }, J) : null;
    if (hit != null) {
      verdict = !hit ? T("Raté.", "Miss.") : nat === 20 ? (o.brutal ? T("Touché ! Coup critique, arme Brutale : dégâts lancés trois fois.", "Hit! Critical, Brutal weapon: damage rolled three times.") : T("Touché ! Coup critique : dégâts lancés deux fois.", "Hit! Critical: damage rolled twice.")) : T("Touché !", "Hit!");
      return { ...R, total, verdict, tone: hit ? (nat === 20 ? "crit" : "ok") : "fumble", notes, hit };
    }
    if (o.kind === "atk" && nat === 20) { verdict = o.brutal ? T("20 naturel : coup critique ! Arme Brutale, les dés de dégâts sont lancés trois fois.", "Natural 20: critical hit! Brutal weapon, damage dice are rolled three times.") : T("20 naturel : coup critique ! Les dés de dégâts sont lancés deux fois.", "Natural 20: critical hit! Damage dice are rolled twice."); tone = "crit"; }
    else if (o.kind === "atk" && nat === 1) { verdict = T("1 naturel : l'attaque échoue.", "Natural 1: the attack misses."); tone = "fumble"; }
    else verdict = o.kind === "atk" ? T(`Touche si la Défense de la cible est de ${total} ou moins.`, `Hits if the target's Defense is ${total} or less.`) : o.kind === "save" ? T(`Sauvegarde réussie si le DD est de ${total} ou moins.`, `Save succeeds if the DC is ${total} or less.`) : T(`Réussi si le DD est de ${total} ou moins.`, `Succeeds if the DC is ${total} or less.`);
    return { ...R, total, verdict, tone, notes };
  }
  async function go(u) {
    const p = pjOf(u), o = optOf(p); if (!o || ROLLING) return;
    const who = u;
    if (J.step === "done") return;
    if (J.step === "atk" && J.tgt && !J.spent && window.LieuxCombat && !LieuxCombat.canAct(u)) return;
    if (J.step === "atk") {
      if (!castSpell(p, o, true)) return;
      const lim = [];
      if (o.kind === "atk") for (const k of ["visee", "pointFaible"]) if (J.use[k] && spend(p, k)) lim.push(`${p.des.fx[k].ab} : ${k === "visee" ? "+2" : "+" + half(p, "INT")} · ${T("utilisation cochée", "use ticked")}`);
      const mod = o.hit + J.bonus + limHit(p, o), n = 1 + Math.abs(J.adv), keep = J.adv > 0 ? "high" : J.adv < 0 ? "low" : null;
      const lab = o.kind === "atk" ? o.n + T(" : toucher", ": to hit") : o.n;
      const r = await rollSpec({ label: lab, who, groups: [{ sides: 20, n, keep }], mod, kind: o.kind === "atk" ? "attack" : "check" });
      if (!r) return;
      const sc = costOf(p, o); if (sc && castSpell(p, o)) lim.push(T(`Points de sort : ${sc} dépensé${sc > 1 ? "s" : ""} (reste ${p.sorts[0]}/${p.sorts[1]})`, `Spell points: ${sc} spent (${p.sorts[0]}/${p.sorts[1]} left)`));
      const R = d20Result(p, o, { nat: r.nat, vals: r.vals, mod, keep, notes: lim });
      R.rr = rerolls(p, o, R); J.res = R; J.use = { ...J.use, visee: false, pointFaible: false };
      if (J.tgt) { window.LieuxCombat?.attacked(u, o, R, J); if (R.hit === false) J.step = "done"; }
      J.hitRes = null;
      if (o.kind === "atk" && o.dmg.length && R.nat !== 1 && R.hit !== false) { J.crit = R.nat === 20; J.step = "dmg"; J.hitRes = R; renderSheet(); return go(u); }   // touché : les dégâts partent tout de suite après le d20
      renderSheet(); return;
    }
    // dégâts ou effet
    const lim = [];
    if (J.step === "dmg") for (const k of ["frappe", "colere"]) if (J.use[k] && spend(p, k)) lim.push(`${p.des.fx[k].ab} : ${k === "frappe" ? "+" + p.des.INT : "+" + half(p, "STR") + "d6"} · ${T("utilisation cochée", "use ticked")}`);
    if (J.step === "eff" && o.qty != null && o.qty <= 0) return;   // plus de potion
    if (J.step === "eff") spendEff(p, o);
    const g = dmgGroups(p, o), mod = o.dmod + (J.step === "dmg" && J.use.frappe ? p.des.INT : 0) + (J.step === "eff" ? J.bonus : 0);
    const lab = `${o.n} · ${o.heal ? T("soins", "healing") : T("dégâts", "damage")}${J.crit ? T(" · critique", " · critical") : ""}`;
    const r = await rollSpec({ label: lab, who, groups: g, mod, kind: "damage" });
    if (!r) return;
    let total = r.total; const notes = lim;
    if (J.step === "eff" && consume(p, o)) notes.push(T(`Consommé : ${o.n} · reste ×${o.qty}`, `Used: ${o.n} · ×${o.qty} left`));
    // Armes lourdes : les dés de l'arme sur 1 ou 2 sont relancés une fois (la Technique ne touche que l'arme à Deux mains)
    if (J.step === "dmg" && o.twoH && p.des.fx.armesLourdes) {
      const nW = g[0].n, idx = r.vals.slice(0, nW).map((v, i) => v <= 2 ? i : -1).filter(i => i >= 0);
      if (idx.length) {
        const old = idx.map(i => r.vals[i]);
        const r2 = await rollSpec({ label: `${p.des.fx.armesLourdes.n} : ${T("relance", "reroll")} ${old.join(", ")}`, who, groups: [{ sides: g[0].sides, n: idx.length }], mod: r.total - old.reduce((a, b) => a + b, 0), kind: "damage", keep: r.vals.map((_, i) => i).filter(i => !idx.includes(i)) });
        if (r2) { total = r2.total; notes.push(`${p.des.fx.armesLourdes.n} : ${idx.map((_, j) => `${old[j]} → ${r2.vals[j]}`).join(", ")}`); }
      }
    }
    total = Math.max(0, total);
    // des soins (potion, Rune…) : le Porteur récupère ses PV, sur la carte et dans sa fiche
    if (J.step === "eff" && o.heal) {
      const max = Math.max(0, +p.pv.max || 0), cur = +p.pv.actuel || 0, nv = Math.min(max, cur + total);
      window.LieuxPJ.setHP(u, nv); sync(u); notes.push(T(`PV ${cur} → ${nv}`, `HP ${cur} → ${nv}`));
      if (nv > cur) window.LieuxCombat?.pop?.(u, "h" + (nv - cur));
      if (typeof changed === "function") changed(false); else render();
    }
    const tg = J.tgt && J.step === "dmg" && window.LieuxCombat?.target(u);
    J.res = { total, verdict: o.heal ? T(`${total} PV récupérés.`, `${total} HP regained.`) : tg ? T(`${total} dégâts infligés à ${tg.label}${J.crit ? " (critique)" : ""}.`, `${total} damage dealt to ${tg.label}${J.crit ? " (critical)" : ""}.`) : T(`${total} dégâts${J.crit ? " (critique)" : ""}.`, `${total} damage${J.crit ? " (critical)" : ""}.`), tone: J.crit ? "crit" : "", notes, rr: [] };
    if (tg) { window.LieuxCombat.damaged(u, o, total, J.crit); J.tgt = null; J.step = "done"; }
    else if (J.hitRes && J.step === "dmg") J.step = "atk";      // sans cible : le prochain clic est une nouvelle attaque
    J.use = {}; renderSheet();
  }
  async function reroll(u, k) {
    const p = pjOf(u), o = optOf(p), R = J?.res; if (!R || ROLLING) return;
    const fx = p.des.fx;
    if (k === "tenacite" || k === "anneau") {
      if (!spend(p, k)) return;
      const N = d20Result(p, o, { ...R, flat: (R.flat || 0) + 2, notes: [...R.notes, `${fx[k].ab} : +2 · ${T("utilisation cochée", "use ticked")}`], [k === "tenacite" ? "usedTenacite" : "usedAnneau"]: true });
      N.rr = rerolls(p, o, N); J.res = N; renderSheet(); return;
    }
    let note, onlyKept = false;
    if (k === "chance") { if (!spend(p, "chance")) return; note = fx.chance.n; onlyKept = true; }
    else if (k === "expertise") { if (!spend(p, "expertise")) return; note = fx.expertise.n; }
    else if (k === "twist") { const tw = fx.litanie?.twist; if (!tw || p.des.ardeur < tw.cost) return; spendArdeur(p, tw.cost); note = tw.n; }
    else return;
    const vals = R.vals.slice(), ki = vals.indexOf(R.nat), n = onlyKept ? 1 : vals.length;
    const r = await rollSpec({ label: `${o.n} · ${note} : ${T("relance", "reroll")}`, who: u, groups: [{ sides: 20, n, keep: onlyKept || !R.keep ? null : R.keep }], mod: R.mod, kind: "check", keep: onlyKept ? vals.map((_, i) => i).filter(i => i !== ki) : null });
    if (!r) return;
    let nv = onlyKept ? (vals[ki] = r.vals[0], vals) : r.vals;
    const nat = R.keep === "high" ? Math.max(...nv) : R.keep === "low" ? Math.min(...nv) : nv[0];
    const N = d20Result(p, o, { ...R, nat, vals: nv, notes: [...R.notes, `${note} : ${onlyKept ? `1 → ${r.vals[0]}` : `${R.vals.join(", ")} → ${nv.join(", ")}`}`], [{ chance: "usedChance", expertise: "usedExpertise", twist: "usedTwist" }[k]]: true });
    N.rr = rerolls(p, o, N); J.res = N;
    if (J.tgt) window.LieuxCombat?.attacked(u, o, N, J);
    if (o.kind === "atk" && o.dmg.length) { if (nat === 1 || N.hit === false) J.step = J.tgt ? "done" : "atk"; else { J.crit = nat === 20; J.step = "dmg"; J.hitRes = N; renderSheet(); return go(u); } }
    renderSheet();
  }

  diceClick = function (e, u) {
    const p = pjOf(u); if (!p?.des) return oClick(e, u);
    const t = e.target.closest("button"); if (!t) return false;
    const d = t.dataset;
    if (d.jopen) {
      // une attaque : un seul bouton, le jet part tout de suite (cible, avantage et bonus déjà réglés dans le panneau gardés)
      const o = p.des.opts.find(x => x.key === d.jopen);
      if (o?.kind === "atk" && !d.jstep) { if (!(J && J.uid === u.id && J.key === d.jopen && J.step === "atk")) openRoll(u, d.jopen); go(u); return true; }
      openRoll(u, d.jopen, d.jstep); return true;
    }
    if (d.sorts) { if (p.kind !== "pub") spendSorts(p, +d.sorts); renderSheet(); return true; }
    if (!J || J.uid !== u.id) { if (d.roll === "free" || d.roll === "death") return oClick(e, u); return false; }
    if (d.jx) { J = null; renderSheet(); return true; }
    if (d.jadv) { const o = optOf(p); J.adv = Math.max(-o.maxAdv, Math.min(o.maxAdv, J.adv + +d.jadv)); }
    else if (d.jhands) J.hands = +d.jhands;
    else if (d.jbon) J.bonus = Math.max(-20, Math.min(20, d.jbon === "aide" ? J.bonus + 3 : J.bonus + +d.jbon));
    else if (d.juse) J.use = { ...J.use, [d.juse]: !J.use[d.juse] };
    else if (d.jrel) J.reliable = !J.reliable;
    else if (d.jgo) { go(u); return true; }
    else if (d.jmiss) { if (J.step !== "dmg" || ROLLING) return true; J.res = { ...J.hitRes, verdict: T("Raté, d'après le MJ : pas de dégâts.", "Miss, per the DM: no damage."), tone: "fumble", rr: [] }; J.hitRes = null; J.crit = false; J.use = {}; if (J.tgt) { J.tgt = null; J.step = "done"; } else J.step = "atk"; }
    else if (d.jrr) { reroll(u, d.jrr); return true; }
    else return oClick(e, u);
    renderSheet(); return true;
  };

  /* la carte, aux couleurs du manuel */
  /* la fiche d'un ennemi (ou d'un pion sans fiche du manuel), au format de celle des Porteurs */
  function foeHTML(u) {
    const st = statsOf(u), atks = attacksOf(u), foe = !!FOE_DATA[u.kind], cur = hpOf(u), max = hpMax(u);
    const pill = (txt, c) => `<span class="pj-pill ${c}">${txt}</span>`;
    const cond = u.state === "dead" ? [T("Mort", "Dead"), "ko"] : cur <= 0 || u.state === "down" ? [T("À terre", "Down"), "ko"] : cur >= max ? [T("Indemne", "Unhurt"), "ok"] : cur > max / 2 ? [T("Blessé", "Hurt"), "on"] : [T("Gravement blessé", "Badly hurt"), "on"];
    let o = `<div class="pj-head" data-drag="1"><img class="pj-ph" src="figs/${esc(u.kind)}.webp" alt=""><div class="pj-id"><span class="pj-ey">${foe ? T("Ennemi", "Foe") : T("Porteur", "Bearer")}</span><b class="pj-nm">${esc(u.label)}</b>${u.state && u.state !== "up" ? `<span class="pj-sub">${T(...STATES[u.state])}</span>` : ""}</div><button class="sh-x" data-close="1" aria-label="${T("Fermer", "Close")}">×</button></div><div class="pj-body">`;
    o += `<div class="pj-hp"><div class="pj-hpn"><img src="symbols/hp.svg" alt=""><label><span class="sr">${T("Points de vie", "Hit points")}</span><input id="sel-hp" type="number" min="0" value="${cur}"></label><small>/ ${max}</small>${pill(...cond)}</div>
      <div class="pj-spd" title="${T("Vitesse", "Speed")}"><img src="symbols/spd.svg" alt="${T("Vitesse", "Speed")}">${len(speedOf(u))}</div></div>
      <div class="pj-bar"><i style="width:${max ? Math.max(0, Math.min(100, 100 * cur / max)) : 0}%${cur <= max / 4 ? ";background:#b5564a" : ""}"></i></div>`;
    const advLbl = ADV === 0 ? T("Normal · 1 d20", "Normal · 1 d20") : ADV > 0 ? T(`Avantage ×${ADV} · ${1 + ADV} d20`, `Advantage ×${ADV} · ${1 + ADV} d20`) : T(`Désavantage ×${-ADV} · ${1 - ADV} d20`, `Disadvantage ×${-ADV} · ${1 - ADV} d20`);
    o += `<div class="pj-advs ${ADV > 0 ? "adv" : ADV < 0 ? "dis" : ""}"><button data-adv="${Math.max(-3, ADV - 1)}"${ADV <= -3 ? " disabled" : ""} aria-label="${T("Vers le désavantage", "Toward disadvantage")}">−</button><span>${advLbl}</span><button data-adv="${Math.min(3, ADV + 1)}"${ADV >= 3 ? " disabled" : ""} aria-label="${T("Vers l'avantage", "Toward advantage")}">+</button></div>`;
    o += `<h4 class="pj-sec">${T("Tests", "Checks")}</h4><div class="pj-grid">` + Object.keys(ABIL).map(k => `<button class="pj-rr" data-roll="check" data-ab="${k}"><img src="symbols/${SYM[k]}.svg" alt=""><span>${abilName(k)}</span><b>${sgn(st[k])}</b></button>`).join("") + `</div>`;
    if (foe) o += `<h4 class="pj-sec">${T("Défenses", "Defenses")}</h4><div class="pj-grid">` + Object.keys(ABIL).map(k => `<div class="pj-rr off"><img src="symbols/${SYM[k]}.svg" alt=""><span>${abilName(k)}</span><b>${st[k + "d"] ?? "—"}</b></div>`).join("") + `</div>`;
    o += `<h4 class="pj-sec">${T("Attaques", "Attacks")}</h4>`;
    const dm = a => esc(String(a.dmg || "").replace(/\+/g, " + ").replace(/-/g, " − "));
    o += atks.length ? `<div class="pj-atk">` + atks.map((a, i) => `<div class="pj-arow"><span class="nm">${esc(a.name)}</span>` +
      (a.hit != null ? `<button class="pj-btn" data-roll="hit" data-i="${i}">${T("Toucher", "Hit")} <b>${sgn(a.hit)}</b>${a.dmg && !a.heal ? ` · ${T("Dégâts", "Damage")} <b>${dm(a)}</b>` : ""}</button>` + (a.dmg && a.heal ? `<button class="pj-btn" data-roll="dmg" data-i="${i}">${T("Soins", "Healing")} <b>${dm(a)}</b></button>` : "")
        : a.dmg ? `<button class="pj-btn" data-roll="dmg" data-i="${i}">${a.heal ? T("Soins", "Healing") : T("Dégâts", "Damage")} <b>${dm(a)}</b></button>` : "") + `</div>`).join("") + `</div>`
      : `<p class="pj-none">${T("Aucune attaque.", "No attack.")}</p>`;
    if (u.state === "down") {
      const sv = u.saves || { ok: 0, ko: 0 };
      o += `<h4 class="pj-sec">${T("Jets contre la mort", "Death saves")}</h4><div class="pj-death">${u.stable ? `<p>${T("Stable.", "Stable.")}</p>` : `<button class="pj-btn wide" data-roll="death">d20 <b>10+</b></button>`}<span class="pips">${[0, 1, 2].map(i => `<i class="ok${i < sv.ok ? " on" : ""}"></i>`).join("")}<em>·</em>${[0, 1, 2].map(i => `<i class="ko${i < sv.ko ? " on" : ""}"></i>`).join("")}</span></div>`;
    }
    o += `<h4 class="pj-sec">${T("Dés libres", "Free dice")}</h4><div class="pj-dice">${[4, 6, 8, 10, 12, 20].map(s => `<button data-roll="free" data-s="${s}" aria-label="d${s}">${dieIcon(s)}</button>`).join("")}</div>`;
    // ce que l'outil ajoute sous la fiche (modifier les capacités d'un pion sans fiche)
    const ed = oSheet(u).match(/<details class="sh-edit">[\s\S]*<\/details>/);
    return o + (ed ? ed[0] : "") + `</div>`;
  }
  window.LieuxFoeSheet = foeHTML;
  sheetHTML = function (u) {
    const p = sync(u); if (!p) return isUnit(u) ? foeHTML(u) : oSheet(u);
    if (J && J.uid !== u.id && SHEET?.id === u.id) J = null;      // une autre fiche ouverte à côté garde son jet
    const st = statsOf(u), cur = hpOf(u), max = p.pv.max;
    const COND = { indemne: ["Indemne", "Unhurt", "ok"], blesse: ["Blessé", "Hurt", "on"], grave: ["Gravement blessé", "Badly hurt", "on"], aterre: ["À terre", "Down", "ko"] };
    const cond = cur <= 0 ? "aterre" : cur >= max ? "indemne" : cur > max / 2 ? "blesse" : "grave";
    const pill = (txt, c) => `<span class="pj-pill ${c}">${txt}</span>`;
    const sub = [p.voc, p.joueur].filter(Boolean).map(esc).join(" · ");
    const img = p.portrait ? `<img class="pj-ph" src="../${esc(p.portrait)}" alt="">` : `<span class="pj-ph none">${esc((p.nom || "?")[0])}</span>`;
    // le Porteur d'un autre joueur, que ce compte ne peut pas ouvrir : sa vue publique seulement (comme dans le manuel)
    if (p.kind === "pub") {
      let h = `<div class="pj-head" data-drag="1">${img}<div class="pj-id"><span class="pj-ey">${T("Porteur", "Bearer")}</span><b class="pj-nm">${esc(p.nom)}</b>${sub ? `<span class="pj-sub">${sub}</span>` : ""}</div><button class="sh-x" data-close="1" aria-label="${T("Fermer", "Close")}">×</button></div><div class="pj-body">`;
      h += `<div class="pj-hp"><div class="pj-hpn">${pill(T(COND[cond][0], COND[cond][1]), COND[cond][2])}</div><div class="pj-spd" title="${T("Vitesse", "Speed")}"><img src="symbols/spd.svg" alt="${T("Vitesse", "Speed")}">${len(p.spd)}</div></div>`;
      if (p.porte?.length) h += `<h4 class="pj-sec">${T("Équipement porté", "Worn gear")}</h4><p class="pj-gear">${p.porte.map(n => `<span>${esc(n)}</span>`).join("")}</p>`;
      h += `<h4 class="pj-sec">${T("Blessures", "Wounds")} · ${p.blessures.length}</h4>` + (p.blessures.length ? `<p class="pj-wounds">${p.blessures.map(w => `<span>${esc(w)}</span>`).join("")}</p>` : `<p class="pj-none">${T("Aucune.", "None.")}</p>`);
      h += `<p class="pj-pub">${T("Vue publique : ce que la table voit de ce Porteur. Sa fiche complète n'est visible que par son joueur et le MJ.", "Public view: what the table sees of this Bearer. The full sheet is only visible to its player and the GM.")}</p>`;
      return h + `</div>`;
    }
    const opts = p.des?.opts || [], O = k => opts.find(o => o.kind === k.kind && o.ab === k.ab);
    let o = `<div class="pj-head" data-drag="1">${img}<div class="pj-id"><span class="pj-ey">${T("Porteur", "Bearer")}</span><b class="pj-nm">${esc(p.nom)}</b>${sub ? `<span class="pj-sub">${sub}</span>` : ""}</div><button class="sh-x" data-close="1" aria-label="${T("Fermer", "Close")}">×</button></div><div class="pj-body">`;
    o += `<div class="pj-hp"><div class="pj-hpn"><img src="symbols/hp.svg" alt=""><label><span class="sr">${T("Points de vie", "Hit points")}</span><input id="sel-hp" type="number" min="0" value="${cur}"></label><small>/ ${max}</small>${p.pv.temp ? pill("+" + p.pv.temp + T(" temp.", " temp."), "on") : ""}${pill(T(COND[cond][0], COND[cond][1]), COND[cond][2])}</div>
      <div class="pj-spd" title="${T("Vitesse", "Speed")}"><img src="symbols/spd.svg" alt="${T("Vitesse", "Speed")}">${len(p.spd)}</div></div>
      <div class="pj-bar"><i style="width:${max ? Math.max(0, Math.min(100, 100 * cur / max)) : 0}%${cur <= max / 4 ? ";background:#b5564a" : ""}"></i></div>`;
    if (p.ardeur) o += `<div class="pj-pools"><span>${T("Ardeur", "Resolve")} <b>${p.ardeur[0]}</b><small> / ${p.ardeur[1]}</small></span></div>`;
    // Utilisations : les points de sort (décomptés à chaque sort de Livre lancé, − et + pour corriger), puis les habiletés limitées
    const lfx = Object.values(p.des?.fx || {}).filter(x => x.max);
    if (p.sorts || lfx.length) {
      o += `<h4 class="pj-sec">${T("Utilisations", "Uses")}</h4><div class="pj-uses">`;
      if (p.sorts) o += `<div class="pj-use sp${p.sorts[0] ? "" : " out"}"><span class="nm">${T("Points de sort", "Spell points")}<small>${T("long repos", "long rest")}</small></span><span class="pips">${Array.from({ length: p.sorts[1] }, (_, i) => `<i class="${i < p.sorts[0] ? "on" : ""}"></i>`).join("")}</span><b>${p.sorts[0]}<small>/${p.sorts[1]}</small></b>` +
        `<button data-sorts="1"${p.sorts[0] > 0 ? "" : " disabled"} aria-label="${T("Dépenser 1 point de sort", "Spend 1 spell point")}">−</button><button data-sorts="-1"${p.sorts[0] < p.sorts[1] ? "" : " disabled"} aria-label="${T("Rendre 1 point de sort", "Regain 1 spell point")}">+</button></div>`;
      o += lfx.map(x => `<div class="pj-use${x.left ? "" : " out"}"><span class="nm">${esc(x.ab)}</span><span class="pips">${Array.from({ length: x.max }, (_, i) => `<i class="${i < x.left ? "on" : ""}"></i>`).join("")}</span><b>${x.left}<small>/${x.max}</small></b></div>`).join("");
      o += `</div>`;
    }
    if (p.kind === "pub") o += `<p class="pj-pub">${T("Vue publique de ce Porteur : ses Runes et Techniques sont cachées à ce compte, leurs effets (Armes lourdes, Chance…) ne s'appliquent donc pas ici. Connecte-toi avec le compte qui joue ce Porteur pour sa fiche complète.", "Public view of this Bearer: its Runes and Techniques are hidden from this account, so their effects (Great Weapons, Luck…) don't apply here. Sign in with the account that plays this Bearer for the full sheet.")}</p>`;
    if (J) o += rollHTML(p);
    const btn = (kind, k, v) => { const op = O({ kind, ab: k }); return `<button class="pj-rr${J?.key === op?.key ? " on" : ""}" ${op ? `data-jopen="${op.key}"` : `data-roll="${kind === "save" ? "save" : "check"}" data-ab="${k}"`}><img src="symbols/${SYM[k]}.svg" alt=""><span>${abilName(k)}</span><b>${v}</b></button>`; };
    o += `<h4 class="pj-sec">${T("Tests", "Checks")}</h4><div class="pj-grid">` + Object.keys(ABIL).map(k => btn("test", k, sgn(st[k]))).join("") + `</div>`;
    o += `<h4 class="pj-sec">${T("Sauvegardes", "Saves")}</h4><div class="pj-grid">` + Object.keys(ABIL).map(k => btn("save", k, st[k + "d"])).join("") + `</div>`;
    o += `<p class="pj-vig">${T("Vigilance", "Awareness")} <b>${p.vig}</b></p>`;
    const atk = opts.filter(x => x.kind === "atk"), eff = opts.filter(x => x.kind === "eff");
    o += `<h4 class="pj-sec">${T("Attaques", "Attacks")} · ${atk.length}</h4>`;
    const dm = a => a.dmg.length ? a.dmg.map(d => `${d.n}d${d.f}`).join("/") + (a.dmod ? (a.dmod > 0 ? " + " : " − ") + Math.abs(a.dmod) : "") : "";
    // une ligne par attaque, un seul bouton : le toucher puis les dégâts (go() les enchaîne)
    const arow = a => `<div class="pj-arow${J?.key === a.key ? " on" : ""}"><span class="nm">${esc(a.n)}${a.book ? "" : `<small>${esc([a.sub, a.twoH ? T("Deux mains", "Two-Handed") : "", a.brutal ? T("Brutale", "Brutal") : ""].filter(Boolean).join(" · "))}</small>`}</span>` +
      `<button class="pj-btn" data-jopen="${esc(a.key)}">${T("Toucher", "Hit")} <b>${sgn(a.hit)}</b>${a.dmg.length ? ` · ${T("Dégâts", "Damage")} <b>${esc(dm(a))}</b>` : ""}</button>` +
      (a.dmg.length ? "" : `<span class="pj-btn off">${T("selon le pouvoir", "per power")}</span>`) + `</div>`;
    // les sorts d'un même livre (ou d'une même source) : un menu à déplier
    const books = new Map(), loose = [];
    for (const a of atk) { if (!a.weapon && a.sub && atk.filter(b => !b.weapon && b.sub === a.sub).length > 1) { if (!books.has(a.sub)) books.set(a.sub, []); books.get(a.sub).push({ ...a, book: true }); } else loose.push(a); }
    const bookHTML = [...books].map(([b, list]) => { const open = BOOKS.has(p.id + "|" + b) || list.some(a => a.key === J?.key);
      return `<details class="pj-book" data-book="${esc(p.id + "|" + b)}"${open ? " open" : ""}><summary class="pj-arow"><span class="nm">📖 ${esc(b)}<small>${list.length} ${T("sorts", "spells")} · ${T("Toucher", "Hit")} ${sgn(list[0].hit)}</small></span><span class="pj-btn">${T("Sorts", "Spells")} <b>${list.length}</b> <i class="pj-chev">▸</i></span></summary><div class="pj-atk pj-in">${list.map(arow).join("")}</div></details>`; }).join("");
    o += atk.length ? `<div class="pj-atk">` + loose.map(arow).join("") + bookHTML + `</div>`
      : `<p class="pj-none">${T("Aucune arme en main.", "No weapon in hand.")}</p>`;
    if (eff.length) o += `<h4 class="pj-sec">${T("Effets", "Effects")} · ${eff.length}</h4><div class="pj-atk">` + eff.map(a => `<div class="pj-arow${J?.key === a.key ? " on" : ""}"><span class="nm">${esc(a.n)}<small>${esc(a.sub)}${a.uses ? ` · ${T(`reste ${a.uses.left}/${a.uses.max}`, `${a.uses.left}/${a.uses.max} left`)}` : ""}${a.qty != null ? ` · ×${a.qty}` : ""}</small></span><i></i><button class="pj-btn" data-jopen="${esc(a.key)}"${a.qty === 0 ? " disabled" : ""}>${a.heal ? T("Soins", "Healing") : T("Dégâts", "Damage")} <b>${esc(dm(a))}</b></button></div>`).join("") + `</div>`;
    if (p.blessures.length) o += `<h4 class="pj-sec">${T("Blessures", "Wounds")} · ${p.blessures.length}</h4><p class="pj-wounds">${p.blessures.map(w => `<span>${esc(w)}</span>`).join("")}</p>`;
    if (u.state === "down") {
      const s = u.saves || { ok: 0, ko: 0 };
      o += `<h4 class="pj-sec">${T("Jets contre la mort", "Death saves")}</h4><div class="pj-death">${u.stable ? `<p>${T("Stable.", "Stable.")}</p>` : `<button class="pj-btn wide" data-roll="death">d20 <b>10+</b></button>`}
        <span class="pips">${[0, 1, 2].map(i => `<i class="ok${i < s.ok ? " on" : ""}"></i>`).join("")}<em>·</em>${[0, 1, 2].map(i => `<i class="ko${i < s.ko ? " on" : ""}"></i>`).join("")}</span></div>`;
    }
    o += `<h4 class="pj-sec">${T("Dés libres", "Free dice")}</h4><div class="pj-dice">${[4, 6, 8, 10, 12, 20].map(s => `<button data-roll="free" data-s="${s}" aria-label="d${s}">${dieIcon(s)}</button>`).join("")}</div>`;
    o += `<p class="pj-note">${p.kind === "local" ? T("Fiche du manuel : PV, utilisations et Ardeur changés ici y reviennent.", "Manual sheet: HP, uses and Resolve changed here go back to it.") : T("Fiche du manuel, en lecture : ce qui change ici reste sur cette carte.", "Manual sheet, read only: changes here stay on this map.")} <a href="../#p-${encodeURIComponent(p.id)}" target="_top">${T("Ouvrir la fiche", "Open the sheet")}</a></p></div>`;
    return o;
  };

  /* PV changés ici : retour dans la fiche gardée sur cet appareil */
  let hpT = 0;
  document.addEventListener("input", e => {
    if (e.target.id !== "sel-hp") return;
    const box = e.target.closest(".sheet"), c = box && CARDS[box.id === "sheetL" ? "L" : "R"], u = c && L.items.find(i => i.id === c.id), p = pjOf(u); if (!p) return;
    p.pv.actuel = u.hp;   // tout de suite : la carte redessinée garde la valeur tapée
    clearTimeout(hpT); hpT = setTimeout(() => saveHP(p), 300);
  });
  /* le manuel a changé une fiche (autre onglet, ou le manuel sous le parchemin) : la carte suit */
  addEventListener("storage", e => { if (e.key !== KEY) return; read(); watchAll(); if (syncAll()) { render(); if (SHEET) renderSheet(); } });
  syncAll(); addEventListener("load", syncAll);

  document.head.insertAdjacentHTML("beforeend", `<style>
  .sheet.pj{background:#17222a;color:#ebe2cf;border:1px solid #24333d;border-radius:14px;font-family:Alegreya,'EB Garamond',Georgia,serif;width:min(390px,calc(100vw - 16px));
    box-shadow:0 18px 44px rgba(0,0,0,.6),0 0 0 1px rgba(227,149,63,.18)}
  .sheet.pj .pj-head{position:sticky;top:0;z-index:1;display:flex;gap:12px;align-items:center;background:#0e1519;padding:10px 44px 10px 12px;border-bottom:1px solid #24333d;border-radius:13px 13px 0 0;cursor:move;user-select:none;touch-action:none}
  .sheet.pj .pj-ph{width:52px;height:52px;border-radius:10px;object-fit:cover;flex:none;border:1px solid #24333d;background:#efe5cc}
  .sheet.pj .pj-ph.voc{mix-blend-mode:normal}
  .sheet.pj .pj-rr.off{cursor:default}.sheet.pj .pj-rr.off:hover{background:none}
  .sheet.pj .cb-mjat,.sheet.pj .cb-mj{border-color:rgba(227,149,63,.45);color:#cfd6d2}.sheet.pj .cb-mjat select{color:#2b1d12;background:#fbf6e9;border-radius:6px}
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
  .sheet.pj .pj-uses{display:grid;gap:4px}
  .sheet.pj .pj-use{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:8px;align-items:center;font-size:.86rem;color:#cfd6d2}
  .sheet.pj .pj-use.sp{grid-template-columns:minmax(0,1fr) auto auto auto auto}
  .sheet.pj .pj-use .nm small{display:block;font-size:.66rem;color:#9fb9c4}
  .sheet.pj .pj-use .pips{display:flex;flex-wrap:wrap;gap:3px;max-width:120px;justify-content:flex-end}.sheet.pj .pj-use .pips i{width:9px;height:9px;border-radius:50%;border:1px solid #6f8fa0}
  .sheet.pj .pj-use .pips i.on{background:#8fb7e8;border-color:#8fb7e8}.sheet.pj .pj-use.out b{color:#e0a39a}
  .sheet.pj .pj-use b{font:700 1rem Cinzel,serif;color:#f4ecdc;white-space:nowrap}.sheet.pj .pj-use b small{font-size:.7rem;color:#9fb9c4}
  .sheet.pj .pj-use button{width:24px;height:24px;border-radius:50%;border:1px solid #24333d;background:none;color:#f4ecdc;cursor:pointer;font-size:.95rem;line-height:1}.sheet.pj .pj-use button:disabled{opacity:.35;cursor:default}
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
  .sheet.pj .pj-book{display:flex;flex-direction:column;gap:6px}
  .sheet.pj .pj-book>summary{cursor:pointer;list-style:none;grid-template-columns:1fr auto}
  .sheet.pj .pj-book>summary::-webkit-details-marker{display:none}
  .sheet.pj .pj-book>summary .pj-btn{pointer-events:none}.sheet.pj .pj-book>summary:hover .pj-btn{background:rgba(227,149,63,.18);border-color:rgba(227,149,63,.7)}
  .sheet.pj .pj-chev{display:inline-block;font-style:normal;color:#e3953f;transition:transform .15s}.sheet.pj .pj-book[open] .pj-chev{transform:rotate(90deg)}
  .sheet.pj .pj-in{margin-left:14px;padding-left:8px;border-left:2px solid rgba(227,149,63,.35)}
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
  .sheet.pj .pj-rr.on,.sheet.pj .pj-arow.on{border-color:#e3953f;box-shadow:0 0 0 1px rgba(227,149,63,.4)}
  .sheet.pj .pj-gear{display:flex;flex-wrap:wrap;gap:5px;margin:0}.sheet.pj .pj-gear span{border:1px solid #24333d;color:#cfd6d2;border-radius:999px;padding:0 9px;font-size:.85rem}
  .sheet.pj .pj-pub{margin:10px 0 0;padding:7px 9px;border:1px dashed #b5564a;border-radius:9px;font-size:.8rem;color:#e0a39a;line-height:1.35}
  .sheet.pj .pj-roll{margin:12px 0 4px;background:#0e1519;border:1px solid #e3953f;border-radius:12px;padding:9px 10px 10px;box-shadow:0 0 18px rgba(227,149,63,.12)}
  .sheet.pj .pj-rh{display:flex;align-items:baseline;gap:8px;padding-right:26px;position:relative}
  .sheet.pj .pj-rh b{font:700 1rem Cinzel,serif;color:#f4ecdc}.sheet.pj .pj-rh span{font-size:.82rem;color:#9fb9c4;font-style:italic}
  .sheet.pj .pj-rx{position:absolute;right:-4px;top:-4px;width:24px;height:24px;border-radius:50%;border:1px solid #24333d;background:none;color:#9fb9c4;cursor:pointer;line-height:1}
  .sheet.pj .pj-advs{display:grid;grid-template-columns:30px 1fr 30px;align-items:center;margin-top:8px;border:1px solid #24333d;border-radius:999px;overflow:hidden}
  .sheet.pj .pj-advs span{text-align:center;font:.72rem Cinzel,serif;letter-spacing:.05em;color:#cfd6d2}
  .sheet.pj .pj-advs.adv span{color:#7fa889}.sheet.pj .pj-advs.dis span{color:#e0a39a}
  .sheet.pj .pj-advs button{height:28px;border:0;background:rgba(255,255,255,.04);color:#f4ecdc;font-size:1.1rem;cursor:pointer}.sheet.pj .pj-advs button:disabled{opacity:.3;cursor:default}
  .sheet.pj .pj-hands{display:grid;grid-template-columns:1fr 1fr;margin-top:8px;border:1px solid #24333d;border-radius:999px;overflow:hidden}
  .sheet.pj .pj-hands button{background:none;border:0;padding:5px;font:.7rem Cinzel,serif;color:#cfd6d2;cursor:pointer}.sheet.pj .pj-hands button[aria-pressed="true"]{background:rgba(227,149,63,.18);color:#e3953f}
  .sheet.pj .pj-spec{display:grid;gap:5px;margin-top:9px}
  .sheet.pj .pj-spec .h{font:500 .66rem Cinzel,serif;letter-spacing:.16em;text-transform:uppercase;color:#e3953f}
  .sheet.pj .pj-sb{display:grid;grid-template-columns:22px 1fr auto;gap:8px;align-items:center;text-align:left;background:rgba(227,149,63,.06);border:1px solid rgba(227,149,63,.4);border-radius:10px;padding:6px 8px;color:#ebe2cf;cursor:pointer}
  .sheet.pj .pj-sb i{width:20px;height:20px;border:1.5px solid #e3953f;border-radius:5px;display:grid;place-items:center;font-style:normal;color:#0e1519;font-weight:700}
  .sheet.pj .pj-sb.on{background:rgba(227,149,63,.2)}.sheet.pj .pj-sb.on i{background:#e3953f}
  .sheet.pj .pj-sb b{display:block;font:700 .9rem Cinzel,serif;color:#f4ecdc}.sheet.pj .pj-sb small{font-size:.8rem;color:#cfd6d2}.sheet.pj .pj-sb em{font-size:.74rem;color:#9fb9c4;white-space:nowrap}
  .sheet.pj .pj-fx{display:flex;flex-direction:column;gap:4px;margin-top:8px}
  .sheet.pj .pj-fx span,.sheet.pj .pj-fx button{font-size:.8rem;color:#9fb9c4;border-left:2px solid #24333d;padding:1px 0 1px 8px;text-align:left;background:none;border-top:0;border-right:0;border-bottom:0}
  .sheet.pj .pj-fx .on{color:#e3953f;border-left-color:#e3953f}.sheet.pj .pj-fx .off{opacity:.55}
  .sheet.pj .pj-fx button{cursor:pointer}.sheet.pj .pj-fx button[aria-pressed="true"]{color:#7fa889;border-left-color:#7fa889}
  .sheet.pj .pj-bon{display:flex;align-items:center;gap:6px;margin-top:8px;font-size:.8rem;color:#9fb9c4}
  .sheet.pj .pj-bon span{flex:1}.sheet.pj .pj-bon b{font:700 .95rem Cinzel,serif;color:#f4ecdc;min-width:28px;text-align:center}
  .sheet.pj .pj-bon button{width:26px;height:26px;border-radius:50%;border:1px solid #24333d;background:none;color:#f4ecdc;cursor:pointer}.sheet.pj .pj-bon .aide{width:auto;border-radius:999px;padding:0 9px;font:.7rem Cinzel,serif}
  .sheet.pj .pj-go{display:flex;align-items:center;gap:8px;margin-top:10px}
  .sheet.pj .pj-go code{flex:1;font:600 .95rem Alegreya,Georgia,serif;color:#f4ecdc}
  .sheet.pj .pj-roll-b{border:1px solid #e3953f;background:#e3953f;color:#1b120a;border-radius:999px;padding:7px 14px;font:700 .76rem Cinzel,serif;letter-spacing:.06em;cursor:pointer}
  .sheet.pj .pj-roll-b.dmg{background:#7fa889;border-color:#7fa889}
  .sheet.pj .pj-roll-b.miss{background:transparent;color:#e7a79a;border-color:#a8584a}
  .sheet.pj .pj-res{display:grid;grid-template-columns:auto 1fr;gap:2px 10px;align-items:center;margin-top:9px;padding-top:8px;border-top:1px solid #24333d}
  .sheet.pj .pj-res b{grid-row:1/3;font:700 1.9rem/1 Cinzel,serif;color:#f4ecdc}.sheet.pj .pj-res span{font-size:.86rem;color:#cfd6d2}.sheet.pj .pj-res small{font-size:.76rem;color:#9fb9c4}
  .sheet.pj .pj-res.crit b{color:#e3953f}.sheet.pj .pj-res.fumble b{color:#e0a39a}
  .sheet.pj div.pj-rrl{display:flex;flex-direction:column;gap:4px;margin-top:6px}
  .sheet.pj div.pj-rrl button{text-align:left;background:none;border:1px dashed rgba(227,149,63,.55);border-radius:8px;color:#e3953f;padding:4px 8px;font-size:.8rem;cursor:pointer}.sheet.pj div.pj-rrl button:disabled{opacity:.45;cursor:default}
  </style>`);
  // la classe pj sur la carte quand le pion a sa fiche
  const oRender = renderSheet;
  renderSheet = function (place) {
    oRender(place);
    // une page Lieux plus ancienne (une seule fiche, sans CARDS) : la fiche reste stylée quand même
    const two = typeof CARDS !== "undefined";
    for (const side of two ? ["R", "L"] : ["R"]) {
      const box = document.getElementById(side === "L" ? "sheetL" : "sheet"), id = two ? CARDS[side]?.id : SHEET?.id, u = id && L.items.find(i => i.id === id);
      if (box && !box.hidden) box.classList.toggle("pj", !!u && isUnit(u));
    }
    fitSheet();      // la fiche est plus large : on la recale à sa place
  };
})();
