/* Lieux · les attaques en combat (conçues avec Cédric, décembre 2026)
   - Un joueur touche un ennemi : sa carte de cible s'ouvre (santé en mots : Indemne, Blessé, En sang, Mourant) avec les attaques
     de son Porteur. Il en choisit une : la carte du Porteur ouvre le jet, avec l'avantage proposé (surnombre, cible À terre,
     longue portée, ennemi à 2 m d'une arme à distance…) et la portée mesurée entre les pions.
   - L'app compare le jet à la Défense de la cible sans la montrer : « Touché » ou « Raté ». Si ça touche, les dégâts lancés
     sont retirés de ses PV. Le résultat s'affiche chez tout le monde.
   - Chaque créature a deux actions par tour et une réaction par round (tours.js). Une attaque coûte une action ; un
     Déplacement aussi, jusqu'à la Vitesse (le trajet compte le terrain difficile). Un joueur sans action est bloqué ;
     le MJ voit le compte des ennemis sans être bloqué.
   - Le journal du combat (MJ seulement) garde l'état de départ et chaque changement : « Revenir ici » remonte le temps,
     « Annuler » défait une seule ligne, et les dégâts d'une ligne se corrigent.
   En direct, le joueur n'écrit pas la carte : il envoie ses gestes (attaque, dégâts) au MJ, dont l'outil les applique.
   Ce fichier s'accroche à l'outil sans le réécrire. */
"use strict";
(() => {
  const TR = window.TOURS;
  const D = () => window.LieuxDirect || {};
  const PJ = () => window.LieuxPJ;
  const player = () => D().role === "joueur";
  const tour = () => (player() ? D().auth?.tour : L?.tour) || null;
  const inCombat = () => !!tour()?.log?.length;
  const byId = id => L.items.find(i => i.id === id);
  const foes = (a, b) => isUnit(a) && isUnit(b) && isFoe(a, b);
  const M = ft => LANG === "en" ? ft : ft * .4;            // pieds de la carte → unités des cartes de jeu (m en français, ft en anglais)
  const out = (u, t = tour()) => t ? TR.left(u, t) : 2;

  /* ---------- santé en mots, pour les joueurs ---------- */
  function health(u) {
    const hp = hpOf(u), max = hpMax(u);
    if (u.state === "dead" || hp <= 0) return [T("Hors de combat", "Out of the fight"), "ko"];
    if (hp >= max) return [T("Indemne", "Unhurt"), "ok"];
    if (hp > max / 2) return [T("Blessé", "Hurt"), "on"];
    if (hp > max / 4) return [T("En sang", "Bloodied"), "on"];
    return [T("Mourant", "Dying"), "ko"];
  }

  /* ---------- distances, portée, Défense ---------- */
  const R0 = u => KINDS[u.kind]?.big ? 5 : 2.5;                      // demi-largeur d'un pion, en pieds
  const gap = (a, b) => Math.max(0, Math.hypot(a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0)) - R0(a) - R0(b) + 5);   // 5 ft = cases voisines
  const engaged = (a, b) => foes(a, b) && fighting(a) && fighting(b) && gap(a, b) <= 5.5;
  // la portée d'une attaque, en pieds : { melee, reach, near, far } (near : portée normale, far : longue ou maximale)
  function reachOf(o) {
    const kw = String(o.kw || ""), ft = (v, fr) => fr ? +v / .4 : +v;
    let m = kw.match(/(Portée|Range)\s+(\d+)\s*\/\s*(\d+)/);
    if (m) return { melee: false, near: ft(m[2], m[1] === "Portée"), far: ft(m[3], m[1] === "Portée") };
    m = kw.match(/(Portée|Range)\s+(\d+)/);
    if (m) return { melee: false, near: ft(m[2], m[1] === "Portée"), far: ft(m[2], m[1] === "Portée"), spell: true };
    const reach = /Allonge|Reach/.test(kw) ? 10 : 5;
    m = kw.match(/(Lancer|Thrown)\s+(\d+)\s*\/\s*(\d+)/);
    if (m) return { melee: true, reach, thrown: { near: ft(m[2], m[1] === "Lancer"), far: ft(m[3], m[1] === "Lancer") } };
    if (o.ranged) return { melee: false, near: 60, far: 240 };
    if (o.weapon === false && !o.def) return null;                   // une habileté sans portée connue : pas de mesure
    return o.weapon || o.weapon === undefined ? { melee: true, reach } : null;
  }
  function rangeOf(u, o, t) {
    const r = reachOf(o); if (!r) return { ok: true };
    const d = gap(u, t);
    if (r.melee && d <= r.reach + .5) return { ok: true, d, melee: true };
    const rr = r.melee ? r.thrown : r;
    if (!rr) return { ok: false, d, why: T(`Hors d'allonge : ${len(d)} (allonge ${len(r.reach)}).`, `Out of reach: ${len(d)} (reach ${len(r.reach)}).`) };
    if (d > rr.far + .5) return { ok: false, d, why: T(`Hors de portée : ${len(d)} (portée ${len(rr.far)}).`, `Out of range: ${len(d)} (range ${len(rr.far)}).`) };
    return { ok: true, d, ranged: true, long: d > rr.near + .5 };
  }
  const DEFK = { STR: "STRd", DEX: "DEXd", INT: "INTd", WIL: "WILd" };
  // la Défense visée et sa valeur (2.3, 6.7) : arme → la plus haute de FOR et AGI ; sort → celle qu'il nomme ; abri : +2 FOR et AGI
  function defense(t, o, low) {
    const s = statsOf(t), cov = coverOf(t), bonus = k => (cov === "cover" && (k === "STR" || k === "DEX")) ? 2 : 0;
    const val = k => (s[DEFK[k]] ?? 10) + bonus(k);
    if (low) { const k = Object.keys(DEFK).reduce((a, b) => val(b) < val(a) ? b : a); return { k, v: val(k) }; }
    if (o.def && DEFK[o.def]) return { k: o.def, v: val(o.def) };
    const k = val("STR") >= val("DEX") ? "STR" : "DEX"; return { k, v: val(k), cover: !!bonus(k) };
  }

  /* ---------- l'avantage proposé : les trois questions (6.6), un dé au plus chacune ---------- */
  function advice(u, o, t) {
    const why = []; let you = 0, tgt = 0, crowd = 0;
    const rg = rangeOf(u, o, t);
    if (u.hidden) { you += 1; why.push(T("tu n'es pas vu (+1)", "you are unseen (+1)")); }
    if (rg.long) { you -= 1; why.push(T("longue portée (−1)", "long range (−1)")); }
    if (rg.ranged && L.items.some(e => foes(u, e) && fighting(e) && gap(u, e) <= 5.5)) { you -= 1; why.push(T("un ennemi à 2 m de ton arme à distance (−1)", "a foe within 2 m of your ranged weapon (−1)")); }
    if (u.state === "prone") { you -= 1; why.push(T("tu es À terre (−1)", "you are Prone (−1)")); }
    you = clamp(you, -1, 1);
    if (t.state === "prone") { tgt = 1; why.push(T("la cible est À terre (+1)", "the target is Prone (+1)")); }
    const mine = L.items.filter(a => !foes(a, u) && isUnit(a) && engaged(a, t)).length;
    const theirs = mine ? 1 + L.items.filter(a => a !== t && isUnit(a) && !foes(a, t) && fighting(a) && gap(a, t) <= 5.5).length : 0;
    if (mine > theirs) { crowd = 1; why.push(T(`surnombre ${mine} contre ${theirs} (+1)`, `outnumbering ${mine} to ${theirs} (+1)`)); }
    else if (theirs > mine && mine) { crowd = -1; why.push(T(`son camp est plus nombreux ${theirs} contre ${mine} (−1)`, `their side outnumbers ${theirs} to ${mine} (−1)`)); }
    return { adv: clamp(you + tgt + crowd, -(o.maxAdv ?? 3), o.maxAdv ?? 3), why, rg };
  }

  /* ---------- qui peut agir ---------- */
  function canAct(u, quiet) {
    if (!inCombat()) return true;
    const t = tour(), ph = TR.phase(t), mine = TR.sideKey(u) === "c";
    if (!player()) return true;                                          // le MJ voit le compte sans être bloqué
    if (ph !== "c" && !D().reacting?.(u.id)) { if (!quiet) toast(T("Ce n'est pas ton tour. Pour attaquer, prends d'abord ta réaction ⚡.", "It isn't your turn. To attack, take your reaction ⚡ first.")); return false; }
    if (ph === "c" && mine && out(u, t) <= 0) { if (!quiet) toast(T("Plus d'action ce tour-ci : tes deux ronds sont vides.", "No action left this turn: both your circles are empty.")); return false; }
    return true;
  }

  /* ---------- la cible en cours ---------- */
  const foesNear = u => L.items.filter(t => foes(u, t) && t.state !== "dead" && !(player() && t.hidden)).sort((a, b) => gap(u, a) - gap(u, b));
  // une attaque ouverte depuis la carte du Porteur, en combat : la cible la plus proche, que le joueur ou le MJ change dans la liste
  function autoTarget(u, key) {
    if (!inCombat() || !isUnit(u)) return null;
    const cur = TGT && TGT.by === u.id && byId(TGT.on);
    const t = cur && cur.state !== "dead" ? cur : foesNear(u)[0]; if (!t) return null;
    TGT = { by: u.id, on: t.id, key, ao: TGT?.by === u.id ? TGT.ao : null }; return t;
  }
  let TGT = null;           // { by, on, key }
  const target = u => TGT && TGT.by === u.id ? byId(TGT.on) : null;
  function aim(by, on, key, ao) {
    const u = byId(by), t = byId(on); if (!u || !t) return;
    if (!ao && !canAct(u)) return;
    TGT = { by, on, key, ao: ao || null };
    const pj = PJ()?.pjOf(u);
    SEL = u.id; openSheet(u, SHEET?.x, SHEET?.y);
    if (pj?.des) PJ().openRoll(u, key);
    else basicRoll(u, t, +key.slice(1));
  }

  /* ---------- une attaque résolue : action dépensée, résultat annoncé ---------- */
  let NOTE = null;          // le texte de la prochaine ligne du journal
  const note = s => { NOTE = s; };
  function judge(u, o, R, J) { const t = target(u); if (!t) return null; const d = defense(t, o, J?.use?.pointFaible); return R.nat === 20 || (R.nat !== 1 && R.total >= d.v); }
  function attacked(u, o, R, J) {
    const t = target(u); if (!t) return null;
    const d = defense(t, o, J?.use?.pointFaible), hit = R.nat === 20 || (R.nat !== 1 && R.total >= d.v);
    if (TGT?.ao && !J.spent) { J.spent = true; if (!player() && L.tour) L.tour.react = { ...(L.tour.react || {}), [u.id]: true }; }
    if (!J.spent && inCombat() && !D().reacting?.(u.id)) {
      J.spent = true;
      if (player()) send({ k: "act", by: u.id, n: 1 });
      else TR.spend(u, 1);
    }
    const txt = T(`${u.label} attaque ${t.label} (${o.n}) : ${hit ? (R.nat === 20 ? "critique !" : "touché") : "raté"}`, `${u.label} attacks ${t.label} (${o.n}): ${hit ? (R.nat === 20 ? "critical!" : "hit") : "miss"}`);
    castFx(u, t, o);
    if (!hit) pop(t, "miss");
    shout(txt, R.total, R.nat);
    if (!player()) { note(txt); changed(false); }
    if (!hit && TGT?.ao) aoDone(u);
    return { hit, def: d };
  }
  function damaged(u, o, total, crit) {
    const t = target(u); if (!t) return;
    const txt = T(`${u.label} inflige ${total} dégâts à ${t.label}${crit ? " (critique)" : ""}`, `${u.label} deals ${total} damage to ${t.label}${crit ? " (critical)" : ""}`);
    if (player()) send({ k: "dmg", by: u.id, on: t.id, n: total, txt });
    else hurt(t, total, txt);
    shout(txt, total);
    if (TGT?.ao) aoDone(u);
    TGT = null;
  }
  function hurt(t, n, txt) {
    // un Porteur : ses PV temporaires d'abord, puis sa fiche suit (6.x, 7.x)
    const pj = sideOf(t) === "hero" && PJ()?.pjOf(t), tmp = pj ? +pj.pv.temp || 0 : 0, soak = Math.min(tmp, n);
    const was = hpOf(t), hp = Math.max(0, was - (n - soak));
    t.hp = hp;
    if (pj) PJ().setHP(t, hp, tmp - soak);
    pop(t, n - soak, soak, /critique|critical/i.test(txt || ""));
    atZero(t, was, n - soak, /critique|critical/i.test(txt || ""));
    note(txt); changed(false);
  }

  /* ---------- une attaque d'un pion sans fiche du manuel : toucher puis dégâts, ici même ---------- */
  async function basicRoll(u, t, i) {
    const a = attacksOf(u)[i]; if (!a || a.hit == null) return;
    const o = { n: a.name, kw: a.kw || "", weapon: true, maxAdv: 3 }, ad = advice(u, o, t);
    const n = 1 + Math.abs(ad.adv), keep = ad.adv > 0 ? "high" : ad.adv < 0 ? "low" : null;
    const r = await rollSpec({ label: a.name + T(" : toucher", ": to hit"), who: u, groups: [{ sides: 20, n, keep }], mod: a.hit, kind: "attack" }); if (!r) return;
    const J = {}, res = attacked(u, o, { nat: r.nat, total: r.total }, J);
    if (!res?.hit || !a.dmg) { TGT = null; renderSheet(); toast(res?.hit ? T("Touché !", "Hit!") : T("Raté.", "Miss.")); return; }
    const crit = r.nat === 20;
    // un joueur attend le MJ : ses dégâts partent du bouton Dégâts de la carte, une fois le coup confirmé
    return basicDmg(u, o, a, crit);
  }
  let PEND = null;          // { by, on, i, crit } : des dégâts en attente du verdict du MJ
  async function basicDmg(u, o, a, crit) {
    const p = parseDice(a.dmg);
    const r2 = await rollSpec({ label: a.name + T(" : dégâts", ": damage"), who: u, groups: p.groups.map(g => ({ ...g, n: g.n * (crit ? 2 : 1) })), mod: p.mod, kind: "damage" }); if (!r2) return;
    damaged(u, o, Math.max(0, r2.total), crit); renderSheet();
  }

  // le bouton Dégâts d'une carte sans fiche : s'il y a des dégâts en attente pour cette attaque, ils vont à la cible
  function pendingDmg(u, i) {
    if (!PEND || PEND.by !== u.id || PEND.i !== i) return false;
    const a = attacksOf(u)[i], t = byId(PEND.on), crit = PEND.crit; PEND = null;
    if (!a?.dmg || !t || t.state === "dead") return false;
    TGT = { by: u.id, on: t.id, key: "b" + i };
    basicDmg(u, { n: a.name, kw: a.kw || "", weapon: true, maxAdv: 3 }, a, crit); return true;
  }

  /* ---------- la carte d'une cible : un ennemi vu par celui qui l'attaque ---------- */
  function attackers(t) {
    const D0 = D();
    return L.items.filter(a => foes(a, t) && fighting(a) && !a.hidden && sideOf(a) === "hero" && (player() ? D0.mineUnit?.(a) : true));
  }
  function optsOf(a) {
    const pj = PJ()?.pjOf(a);
    if (pj?.des) return pj.des.opts.filter(o => o.kind === "atk" && !zoneOf(o)).map(o => ({ key: o.key, n: o.n, hit: o.hit, o }));
    return attacksOf(a).map((x, i) => ({ key: "b" + i, n: x.name, hit: x.hit, o: { n: x.name, kw: x.kw || "", weapon: true } })).filter(x => x.hit != null);
  }
  function targetHTML(t, full) {
    const [w, c] = health(t), list = attackers(t);
    let h = full ? "" : `<div class="sh-head" data-drag="1"><span class="sh-name">${esc(t.label)}</span><span class="sh-kw">${T("Ennemi", "Foe")}</span><button class="sh-x" data-close="1" aria-label="${T("Fermer", "Close")}">×</button></div><div class="sh-body">`;
    h += `<div class="cb-tgt">${full ? "" : `<p class="cb-hl"><span class="cb-pill ${c}">${w}</span>${t.state === "prone" ? ` <span class="cb-pill">${T("À terre", "Prone")}</span>` : ""}${coverOf(t) ? ` <span class="cb-pill">${coverOf(t) === "full" ? T("abri total", "full cover") : T("à l'abri", "in cover")}</span>` : ""}</p>`}`;
    if (!inCombat() && !full) h += `<p class="cb-hint">${T("Le combat n'a pas commencé (⏳ Rounds).", "The fight hasn't started (⏳ Rounds).")}</p>`;
    if (list.length && t.state !== "dead") {
      h += `<h4>${T("L'attaquer avec", "Attack it with")}</h4>`;
      for (const a of list) {
        const ops = optsOf(a), left = out(a);
        h += `<div class="cb-by"><span class="nm">${esc(a.label)}${inCombat() ? ` <span class="cb-pips">${[0, 1].map(i => `<i class="${i < left ? "on" : ""}"></i>`).join("")}</span>` : ""}</span>` +
          (ops.length ? ops.map(x => { const rg = rangeOf(a, x.o, t), ad = advice(a, x.o, t);
            return `<button class="cb-atk${rg.ok ? "" : " far"}" data-aim="${esc(a.id)}" data-on="${esc(t.id)}" data-key="${esc(x.key)}" title="${esc([rg.ok ? (rg.d != null ? T(`à ${len(rg.d)}`, `${len(rg.d)} away`) : "") : rg.why, ...ad.why].filter(Boolean).join(" · "))}">${esc(x.n)} <b>${sgn(x.hit)}</b>${!rg.ok ? " ⚠" : ad.adv > 0 ? " ▲" : ad.adv < 0 ? " ▼" : ""}</button>`; }).join("")
            : `<span class="cb-hint">${T("Aucune attaque.", "No attack.")}</span>`) + `</div>`;
      }
    }
    return h + `</div>` + (full ? "" : `</div>`);
  }

  /* ---------- le MJ attaque un Porteur depuis la carte d'un ennemi ---------- */
  const ETGT = {}, HIDE = {};          // la cible choisie et « jet caché », par ennemi
  const heroesNear = u => L.items.filter(h => foes(h, u) && h.state !== "dead").sort((a, b) => gap(u, a) - gap(u, b));
  const etgt = u => { const id = ETGT[u.id]; const h = id && byId(id); return h && h.state !== "dead" ? h : heroesNear(u)[0] || null; };
  function mjRow(u) {
    const hs = heroesNear(u), t = etgt(u); if (!t) return "";
    const ad = advice(u, { n: "", kw: "", weapon: true, maxAdv: 3 }, t);
    return `<div class="cb-mjat"><label>${T("Cible", "Target")} <select data-etgt="${esc(u.id)}">${hs.map(h => `<option value="${esc(h.id)}"${h === t ? " selected" : ""}>${esc(h.label)} · ${len(gap(u, h))}</option>`).join("")}</select></label>
      <label><input type="checkbox" data-ehide="${esc(u.id)}"${HIDE[u.id] ? " checked" : ""}> ${T("jet caché", "hidden roll")}</label>
      <small>${esc([`${T("Défense", "Defense")} ${defense(t, { weapon: true }).v}`, ad.why.length ? T("avantage proposé : ", "suggested: ") + ad.why.join(", ") : "", ADV ? T("(tes boutons d'avantage l'emportent)", "(your advantage buttons win)") : ""].filter(Boolean).join(" · "))}</small>
      <small>${T("« Toucher » attaque la cible ; si ça touche, les dégâts sont lancés et retirés de ses PV.", "“To hit” attacks the target; on a hit, damage is rolled and taken from its HP.")}</small></div>`;
  }
  async function mjAttack(u, i) {
    const a = attacksOf(u)[i], t = etgt(u); if (!a || a.hit == null || !t) return false;
    const o = { n: a.name, kw: "", weapon: true, maxAdv: 3 }, adv = ADV || advice(u, o, t).adv; ADV = 0;
    const n = 1 + Math.abs(adv), keep = adv > 0 ? "high" : adv < 0 ? "low" : null, hid = !!HIDE[u.id];
    const r = await rollSpec({ label: `${a.name} → ${t.label}`, who: u, groups: [{ sides: 20, n, keep }], mod: a.hit, kind: "attack", hidden: hid }); if (!r) return true;
    const d = defense(t, o), hit = r.nat === 20 || (r.nat !== 1 && r.total >= d.v);
    if (inCombat()) TR.spend(u, 1);
    castFx(u, t, { n: a.name });
    if (!hit) pop(t, "miss");
    const txt = T(`${u.label} attaque ${t.label} (${a.name}) : ${hit ? (r.nat === 20 ? "critique !" : "touché") : "raté"}`, `${u.label} attacks ${t.label} (${a.name}): ${hit ? (r.nat === 20 ? "critical!" : "hit") : "miss"}`);
    shout(txt, hid ? null : r.total, hid ? null : r.nat); note(txt); changed(false);
    if (hit && a.dmg) {
      const p = parseDice(a.dmg), crit = r.nat === 20;
      const r2 = await rollSpec({ label: `${a.name} : ${T("dégâts", "damage")}`, who: u, groups: p.groups.map(g => ({ ...g, n: g.n * (crit ? 2 : 1) })), mod: p.mod, kind: a.heal ? "free" : "damage", hidden: hid });
      if (r2 && !a.heal) { const dmg = Math.max(0, r2.total), tx = T(`${u.label} inflige ${dmg} dégâts à ${t.label}${crit ? " (critique)" : ""}`, `${u.label} deals ${dmg} damage to ${t.label}${crit ? " (critical)" : ""}`); hurt(t, dmg, tx); shout(tx, dmg); }
    }
    toast(hit ? T(`Touché ! (Défense ${d.v})`, `Hit! (Defense ${d.v})`) : T(`Raté (Défense ${d.v}).`, `Miss (Defense ${d.v}).`));
    renderSheet(); return true;
  }
  document.addEventListener("change", e => {
    const s = e.target.closest?.("[data-etgt]"), h = e.target.closest?.("[data-ehide]");
    if (s) { ETGT[s.dataset.etgt] = s.value; renderSheet(); }
    if (h) { HIDE[h.dataset.ehide] = h.checked; }
    const ts = e.target.closest?.("[data-tgtsel]");
    if (ts && TGT && TGT.by === ts.dataset.tgtsel) { const u = byId(TGT.by); TGT.on = ts.value; if (u && PJ()?.pjOf(u)?.des) PJ().openRoll(u, TGT.key); else renderSheet(); }
  });

  const oSheet = sheetHTML;
  sheetHTML = function (u) {
    if (player() && isUnit(u) && sideOf(u) === "enemy") return targetHTML(u);
    let h = oSheet(u);
    if (!player() && isUnit(u) && sideOf(u) === "enemy" && inCombat() && u.state !== "dead") {
      if (attackers(u).length) h = h.replace(/(<div class="(?:sh|pj)-body">)/, `$1<details class="cb-mj"><summary>${T("Un Porteur l'attaque", "A Bearer attacks it")}</summary>${targetHTML(u, true)}</details>`);
      h = h.replace(/(<h4[^>]*>(?:Attaques|Attacks)<\/h4>)/, `$1${mjRow(u)}`);
    }
    // un Porteur sans fiche du manuel : la même ligne de cible, pour le MJ
    if (!player() && isUnit(u) && sideOf(u) === "hero" && !PJ()?.pjOf(u)?.des && inCombat() && !fallen(u)) h = h.replace(/(<h4[^>]*>(?:Attaques|Attacks)<\/h4>)/, `$1${mjRow(u)}`);
    // la carte d'un Porteur qui vise : la cible, la portée et l'avantage proposé
    const t = target(u);
    if (t && TGT.key) {
      const x = optsOf(u).find(y => y.key === TGT.key);
      if (x) { const rg = rangeOf(u, x.o, t), ad = advice(u, x.o, t);
        const ban = `<div class="cb-ban"><label class="cb-sel">🎯 <select data-tgtsel="${esc(u.id)}">${foesNear(u).map(f => `<option value="${esc(f.id)}"${f === t ? " selected" : ""}>${esc(f.label)} · ${len(gap(u, f))}</option>`).join("")}</select></label> <span class="cb-pill ${health(t)[1]}">${health(t)[0]}</span><small>${esc([!rg.ok ? "⚠ " + rg.why + T(" Tu peux quand même lancer.", " You can still roll.") : rg.d != null ? T(`À ${len(rg.d)}.`, `${len(rg.d)} away.`) : "", ad.why.length ? T("Avantage proposé : ", "Suggested: ") + ad.why.join(", ") + "." : ""].filter(Boolean).join(" "))}</small></div>`;
        h = h.includes('class="pj-roll"') ? h.replace('<div class="pj-roll">', ban + '<div class="pj-roll">') : h.replace(/(<div class="sh-body">|<div class="pj-body">)/, `$1${ban}`); }
    }
    // le combat n'est pas lancé : les attaques sont cachées (le MJ le lance avec le bouton en bas au centre)
    if (!inCombat() && isUnit(u)) h = h.replace(/(<h4[^>]*>(?:Attaques|Attacks)[^<]*<\/h4>)(<div class="(?:pj|sh)-atk)/,
      `$1<p class="cb-wait">⚔ ${T("Les attaques s'ouvrent quand le MJ lance le combat.", "Attacks open once the GM starts the fight.")}</p>$2 cb-off`);
    return h;
  };
  let PLAIN = null;         // { u, t, a } : une attaque lancée hors du combat, animée quand son jet de toucher est tombé
  const oRoll = rollSpec;
  rollSpec = async function (spec) {
    const r = await oRoll.apply(this, arguments);
    if (PLAIN && r && spec?.kind === "attack" && spec.who === PLAIN.u) { const P = PLAIN; PLAIN = null; castFx(P.u, P.t, { n: P.a.name, kw: P.a.kw || "" }); }
    return r;
  };
  const oClick = diceClick;
  diceClick = function (e, u) {
    // pas d'attaque tant que le MJ n'a pas lancé le combat
    if (!inCombat() && isUnit(u)) {
      const zo = e.target.closest("[data-jopen]"), o0 = zo && PJ()?.pjOf(u)?.des?.opts.find(x => x.key === zo.dataset.jopen);
      if (e.target.closest("[data-roll=hit],[data-aim]") || o0?.kind === "atk") { toast(T("Le combat n'est pas lancé : le MJ le lance avec le bouton en bas.", "The fight hasn't started: the GM starts it with the button at the bottom.")); return true; }
    }
    const zj = e.target.closest("[data-jopen]");
    if (zj && sideOf(u) === "hero" && zoneOf(PJ()?.pjOf(u)?.des?.opts.find(x => x.key === zj.dataset.jopen)) && zoneStart(u, zj.dataset.jopen)) return true;
    const hr = e.target.closest("[data-roll=hit]");
    if (hr && !player() && inCombat() && (sideOf(u) === "enemy" || !PJ()?.pjOf(u)?.des) && etgt(u)) { PLAIN = null; mjAttack(u, +hr.dataset.i); return true; }
    // un « Toucher » hors du combat (pas de round lancé) : l'animation part quand le d20 est tombé, vers la cible la plus proche
    if (hr && !player()) { const a = attacksOf(u)[+hr.dataset.i], t = sideOf(u) === "hero" ? foesNear(u)[0] : etgt(u); PLAIN = a && t ? { u, t, a } : null; }
    const b = e.target.closest("[data-aim]");
    if (b) { aim(b.dataset.aim, b.dataset.on, b.dataset.key); return true; }
    if (e.target.closest("[data-untarget]")) { const t = target(u); TGT = null; if (t) { SEL = t.id; openSheet(t, SHEET?.x, SHEET?.y); } else renderSheet(); return true; }
    if (e.target.closest("[data-jx]")) TGT = null;
    return oClick.apply(this, arguments);
  };

  /* ---------- les déplacements : une action par tranche de Vitesse ---------- */
  function budget(u, t = tour()) { return (t?.mv?.[u.id] || 0) + out(u, t) * speedOf(u); }
  function charge(u, cost, t = L.tour) {
    if (!t || !cost || TR.locked(t) && TR.sideKey(u) === "c") return;        // une réaction (hors du tour de la Compagnie) ne coûte pas d'action
    const ph = TR.phase(t), turn = ph === "c" ? TR.sideKey(u) === "c" : ph === "e" ? TR.sideKey(u) === "e" : TR.BOSSES.has(u.kind);
    if (!turn) return;                                                        // bougé hors de son tour (par le MJ) : rien à compter
    let mv = t.mv?.[u.id] || 0, n = 0;
    if (cost > mv) { const sp = Math.max(5, speedOf(u)); n = Math.ceil((cost - mv) / sp); mv += n * sp; }
    t.mv = { ...(t.mv || {}), [u.id]: mv - cost };
    if (n) TR.spend(u, n, t);
  }
  // un pion arrive ailleurs (glissé ici, ou envoyé par son joueur) : le trajet le plus court en dit le coût
  function moved(u, x0, y0) {
    if (!inCombat() || player()) return;
    const from = cellNear(x0, y0); if (ckey(from) === ckey(cellNear(u.x, u.y))) return;
    const plan = planMove(u, from, u.x, u.y);
    charge(u, plan.cost);
    note(T(`${u.label} se déplace (${len(plan.cost)})`, `${u.label} moves (${len(plan.cost)})`));
  }
  const oUp = unitUp;
  unitUp = function (e) {
    const m = MOVE, u = m?.u;
    if (u && m.plan && inCombat() && player()) {
      const t = tour(), ph = TR.phase(t);
      if (ph === "c" && m.plan.cost > budget(u, t) + .5) {
        MOVE = null; drag = null; Object.assign(u, { x: m.x0, y: m.y0, z: m.z0, hidden: m.hid0 }); changed(false);
        toast(T(`Trop loin : ${len(m.plan.cost)} pour ${len(budget(u, t))} de déplacement qui te reste.`, `Too far: ${len(m.plan.cost)} for ${len(budget(u, t))} of movement left.`)); return;
      }
    }
    let hold = null;
    if (u && m.plan && !player() && inCombat() && ckey(m.plan.end) !== ckey(m.from) && !m.plan.obstacle) {
      if (L.tour.ao) { Object.assign(u, { x: m.x0, y: m.y0, z: m.z0, hidden: m.hid0 }); MOVE = null; drag = null; changed(false); toast(T("Une attaque d'opportunité attend encore une réponse.", "An opportunity attack is still waiting for an answer.")); return; }
      charge(u, m.plan.cost); note(T(`${u.label} se déplace (${len(m.plan.cost)})`, `${u.label} moves (${len(m.plan.cost)})`));
      hold = opportunity(u, m.plan.path);
    }
    const r = oUp.apply(this, arguments);
    if (hold) {
      const end = m.plan.end, c = hold.at;
      Object.assign(u, { x: c.cx, y: c.cy, z: c.z || 0 });
      L.tour.ao = { id: Math.random().toString(36).slice(2, 8), on: u.id, by: hold.by, done: [], to: { x: end.cx, y: end.cy, z: m.plan.z || 0 } };
      note(T(`${u.label} quitte l'allonge de ${hold.by.map(id => byId(id)?.label).join(", ")} : attaque d'opportunité ?`, `${u.label} leaves ${hold.by.map(id => byId(id)?.label).join(", ")}'s reach: opportunity attack?`));
      changed(false);
    }
    return r;
  };

  /* ---------- attaques d'opportunité (6.5) : quitter l'allonge d'un ennemi qui voit, avec sa réaction ---------- */
  const reachFt = h => Math.max(5, ...optsOf(h).map(x => reachOf(x.o)).filter(r => r?.melee).map(r => r.reach));
  // le premier pas du trajet qui sort de l'allonge d'un Porteur : le pion s'y arrête, le temps des réponses
  function opportunity(u, path) {
    if (!path || path.length < 2) return null;
    const t = L.tour, hs = L.items.filter(h => foes(h, u) && fighting(h) && !t.react?.[h.id] && sideOf(h) === "hero" && h.state !== "down");
    let best = null;
    for (const h of hs) {
      const r = reachFt(h), near = c => gap({ ...u, x: c.cx, y: c.cy, z: c.z || 0 }, h) <= r + .5;
      for (let i = 0; i < path.length - 1; i++) if (near(path[i]) && !near(path[i + 1])) {
        if (!best || i < best.i) best = { i, by: [h.id] }; else if (i === best.i) best.by.push(h.id);
        break;
      }
    }
    return best && { at: path[best.i], by: best.by };
  }
  // une réponse arrive (attaque faite, ou « Passer ») ; quand tous ont répondu, le pion finit son trajet
  function aoAnswer(hid) {
    const a = L.tour?.ao; if (!a || !a.by.includes(hid) || a.done.includes(hid)) return;
    a.done = [...a.done, hid];
    if (a.done.length < a.by.length) { changed(false); return; }
    const u = byId(a.on); delete L.tour.ao;
    if (u && u.state !== "dead" && fighting(u)) { Object.assign(u, a.to); note(T(`${u.label} finit son déplacement`, `${u.label} finishes moving`)); }
    changed(false);
  }
  function aoDone(u) { const a = tour()?.ao; if (!a) return; if (player()) send({ k: "ao", by: u.id }); else aoAnswer(u.id); }
  const aoBox = document.createElement("div"); aoBox.id = "aobox"; aoBox.hidden = true; document.body.append(aoBox);
  const ANS = new Set();       // ce joueur a déjà répondu (en attendant que le MJ le note)
  function drawAO() {
    const a = tour()?.ao, me = player();
    const mine = a ? a.by.filter(id => !a.done.includes(id) && !ANS.has(a.id + id) && (me ? D().mineUnit?.(byId(id)) : !(D().role === "mj" && byId(id)?.pid))) : [];
    const wait = a && !me ? a.by.filter(id => !a.done.includes(id)) : [];
    const on = a && byId(a.on);
    if (!a || !on || (!mine.length && !wait.length)) { aoBox.hidden = true; aoBox.innerHTML = ""; return; }
    const html = `<b>⚔ ${T("Attaque d'opportunité", "Opportunity attack")}</b><p>${T(`${esc(on.label)} quitte l'allonge de ${a.by.map(id => esc(byId(id)?.label || "?")).join(", ")}.`, `${esc(on.label)} leaves the reach of ${a.by.map(id => esc(byId(id)?.label || "?")).join(", ")}.`)}</p>` +
      mine.map(id => { const h = byId(id), ops = optsOf(h).filter(x => reachOf(x.o)?.melee);
        return `<div class="ao-by"><span>${esc(h.label)} ⚡</span>${ops.map(x => `<button class="cb-atk" data-ao="${esc(id)}" data-key="${esc(x.key)}">${esc(x.n)} <b>${sgn(x.hit)}</b></button>`).join("")}<button data-aopass="${esc(id)}">${T("Passer", "Pass")}</button></div>`; }).join("") +
      (wait.filter(id => !mine.includes(id)).length ? `<p class="ao-w">${T("En attente de", "Waiting for")} ${wait.filter(id => !mine.includes(id)).map(id => `${esc(byId(id)?.label)} <button data-aopass="${esc(id)}">${T("Passer pour lui", "Pass for them")}</button>`).join(" ")}</p>` : "");
    if (aoBox.dataset.k !== html) { aoBox.dataset.k = html; aoBox.innerHTML = html; }
    aoBox.hidden = false;
  }
  aoBox.addEventListener("click", e => {
    const a = tour()?.ao; if (!a) return;
    const b = e.target.closest("[data-ao]"), p = e.target.closest("[data-aopass]");
    if (b) {
      const id = b.dataset.ao; ANS.add(a.id + id);
      if (player()) D().react?.(id);
      aim(id, a.on, b.dataset.key, a.id); drawAO();
    }
    if (p) { const id = p.dataset.aopass; ANS.add(a.id + id); if (player()) send({ k: "ao", by: id }); else aoAnswer(id); drawAO(); }
  });

  /* ---------- en direct : les gestes des joueurs ---------- */
  function send(g) { const D0 = D(); window.PorteursAuth?.lieux?.geste?.(D0.cid, g.by, D0.pions?.[g.by], g).catch(e => { console.warn("geste", e?.code); toast(T("Le MJ n'a pas reçu ton geste.", "The GM didn't get your move.")); }); }
  // MJ : un geste arrive de la part du joueur du pion g.by
  function onGeste(g) {
    const u = byId(g.by); if (!u) return;
    if (g.k === "act" && L.tour) { TR.spend(u, +g.n || 1); note(T(`${u.label} attaque (une action)`, `${u.label} attacks (one action)`)); changed(false); }
    if (g.k === "dmg") { const t = byId(g.on); if (!t || !foes(u, t)) return; hurt(t, Math.max(0, Math.min(999, +g.n || 0)), String(g.txt || "").slice(0, 200)); }
    if (g.k === "ao") aoAnswer(u.id);
    if (g.k === "dice" && L.tour) { const e = diceEntry(g, u); if (e) { L.tour.dice = [...(L.tour.dice || []), e].slice(-6); changed(false); } }
    if (g.k === "death" && u.state === "down" && !u.stable) { const nat = Math.max(1, Math.min(20, Math.round(+g.nat || 0))); if (nat) oDeath(u, nat); }
    if (g.k === "sfx") castFx(u, g.on ? byId(g.on) : null, { n: g.s, key: g.s === "*" ? "s-" : "" }, g.z, g.id);
    if (g.k === "fx") { const t = byId(g.on); if (t && isUnit(t) && g.n === "miss") { pop(t, "miss"); changed(false); } }
    if (g.k === "zone" && Array.isArray(g.hits)) { for (const h of g.hits.slice(0, 40)) { const t = byId(h.on); if (t && isUnit(t)) hurtQuiet(t, Math.max(0, Math.min(999, +h.n || 0))); } note(String(g.txt || "").slice(0, 300)); changed(false); }
    if (g.k === "say" && L.tour) shout(String(g.txt || "").slice(0, 200), g.total, g.nat, true);
  }

  /* ---------- les résultats, vus par tous ---------- */
  const SEEN = new Set(), AUTHHP = {};
  function shout(txt, total, nat, relay) {
    const j = { id: Math.random().toString(36).slice(2, 9), txt, total: total ?? null, nat: nat ?? null, at: Date.now() };
    SEEN.add(j.id);
    if (player()) { if (!relay) send({ k: "say", by: TGT?.by || "", txt, total, nat }); return; }
    if (!L.tour) return;
    L.tour.jets = [...(L.tour.jets || []), j].slice(-6);
    if (relay) bigNote(j);
  }
  function bigNote(j) {
    const b = document.getElementById("bigroll"); if (!b) return;
    b.className = "bigroll" + (j.nat === 20 ? " c20" : "");
    b.innerHTML = `<span class="who">${esc(j.txt)}</span>${j.total != null ? `<b>${j.total}</b>` : ""}`;
    b.hidden = false; clearTimeout(bigNote.t); bigNote.t = setTimeout(() => { b.hidden = true; }, 4500);
  }
  function showNew() {
    const js = tour()?.jets || [];
    for (const j of js) if (!SEEN.has(j.id)) { SEEN.add(j.id); if (Date.now() - j.at < 15000) bigNote(j); }
  }

  /* ---------- sur la carte, à côté de la cible : les dégâts en rouge, « Bloqué » sur un raté (vus par tous) ---------- */
  const FXSEEN = new Set(), fxl = document.createElement("div"); fxl.id = "fxlayer"; document.body.append(fxl);
  // n : dégâts (ou "miss"), soak : absorbés par les PV temporaires. Le MJ les range dans L.tour.fx, publié avec le combat.
  function pop(t, n, soak = 0, crit = false, id) {
    if (!t) return;
    const f = { id: id || Math.random().toString(36).slice(2, 9), on: t.id, n, soak: soak || 0, crit: !!crit, at: Date.now() };
    FXSEEN.add(f.id); play(f);
    if (player()) { const by = TGT?.by || ZONE?.by; if (n === "miss" && by) send({ k: "fx", by, on: t.id, n: "miss", id: f.id }); return; }
    if (L.tour) L.tour.fx = [...(L.tour.fx || []), f].slice(-12);
  }
  function playFx() {
    for (const f of tour()?.fx || []) if (!FXSEEN.has(f.id)) { FXSEEN.add(f.id); if (Math.abs(Date.now() - f.at) < 10000) play(f); }
  }
  /* ---------- les sorts et les coups d'armes animés (sorts-fx.js), vus par tous : rangés dans L.tour.fx comme les dégâts ----------
     s : le nom du sort (ou « * » pour un sort de livre inconnu), by : le lanceur, on : la cible, z : le gabarit d'une zone (en pieds) */
  const WAIT = {};          // pion → l'heure où le sort qui vole vers lui arrive
  function castFx(u, t, o, z, id) {
    try { castFx0(u, t, o, z, id); } catch (e) { console.warn("sorts-fx", e); }   // une animation ne doit jamais bloquer une attaque
  }
  function castFx0(u, t, o, z, id) {
    const X = window.SortsFX; if (!X || !u) { console.info("sorts-fx : pas d'animation", { charge: !!X, lanceur: !!u }); return; }
    // un sort connu, un sort de livre inconnu (« * »), sinon une arme : flèche, javelot, pierre… de loin, un coup sur la cible de près
    const s = X.find(o?.n) ? o.n : /^s-/.test(o?.key || "") ? "*" : t && X.weapon ? X.weapon(o?.n, o?.kw, gap(u, t) > 7.5) : null; if (!s) return;
    const zz = z && ["sphere", "cube", "cone", "line", "aura"].includes(z.shape) && [z.x, z.y, z.size].every(Number.isFinite) ? { shape: z.shape, x: +z.x, y: +z.y, size: Math.min(400, Math.max(0, +z.size)) } : null;
    const f = { id: id || Math.random().toString(36).slice(2, 9), s: String(s).slice(0, 80), by: u.id, on: t?.id || null, z: zz, at: Date.now() };
    if (FXSEEN.has(f.id)) return;
    FXSEEN.add(f.id); playSpell(f);
    if (player()) { send({ k: "sfx", by: u.id, on: f.on, s: f.s, z: zz, id: f.id }); return; }
    if (L.tour) { L.tour.fx = [...(L.tour.fx || []), f].slice(-16); if (id) changed(false); }
  }
  // un point de la carte (en pieds) à l'écran
  function scr(x, y) {
    if (window.V3?.on && V3.screen) return V3.screen(x, y, .5) || null;
    const g = document.getElementById("mapg"), m = g?.getScreenCTM?.(); if (!m) return null;
    const c = new DOMPoint(x * S, y * S).matrixTransform(m); return { x: c.x, y: c.y };
  }
  function playSpell(f) {
    const u = byId(f.by), t = f.on ? byId(f.on) : null; if (!u || !window.SortsFX) return;
    if (t && player() && t.hidden) return;
    const from = player() && u.hidden && !D().mineUnit?.(u) ? null : spot(u), to = t ? spot(t) : null;
    let zone = null;
    if (f.z) {
      const c = scr(f.z.x, f.z.y), e = scr(f.z.x + 10, f.z.y); if (!c || !e) return;
      const ppf = Math.hypot(e.x - c.x, e.y - c.y) / 10, sh = f.z.shape;
      zone = sh === "aura" ? { shape: "sphere", c: from || spot(u), o: from, R: (f.z.size + R0(u)) * ppf }
        : { shape: sh, c, o: from || spot(u), R: f.z.size * ppf, W: 5 * ppf };
    }
    if (!to && !zone && !from) return;
    if (t && from) WAIT[t.id] = Date.now() + SortsFX.travel(f.s, from, to);
    SortsFX.cast(f.s, { from, to, zone });
  }
  // où est le pion à l'écran (carte plate ou 2.5D) : son centre et son rayon en pixels
  function spot(u) {
    if (window.V3?.on && V3.screen) { const c = V3.screen(u.x, u.y, (u.z || 0) * .6 + 3.5); return c && { x: c.x, y: c.y, r: 26 }; }
    const g = document.getElementById("mapg"), m = g?.getScreenCTM?.(); if (!m) return null;
    const c = new DOMPoint(u.x * S, u.y * S).matrixTransform(m), e = new DOMPoint((u.x + R0(u)) * S, u.y * S).matrixTransform(m);
    return { x: c.x, y: c.y, r: Math.max(10, Math.hypot(e.x - c.x, e.y - c.y)) };
  }
  function play(f) {
    if (f.s) return playSpell(f);
    // un « Bloqué » attend que le sort lancé sur la cible arrive (projectile, rayon…)
    if (f.n === "miss" && !f.w && (WAIT[f.on] || 0) > Date.now()) { setTimeout(() => play({ ...f, w: 1 }), WAIT[f.on] - Date.now()); return; }
    const u = byId(f.on); if (!u || (player() && u.hidden)) return;
    const heal = /^h\d+$/.test(f.n || ""), miss = f.n === "miss", hit = !miss && !heal && +f.n > 0;   // « h5 » : 5 PV récupérés, en vert
    const bits = [];
    const ring = document.createElement("i"); ring.className = "fxr" + (hit ? "" : " fxg"); bits.push([ring, 0, 0, 600]);
    const lab = document.createElement("b");
    lab.className = "fxn" + (heal ? " fxh" : miss || !hit ? " fxb" : "") + (f.crit && hit ? " fxc" : "");
    lab.innerHTML = heal ? `+${f.n.slice(1)}` : miss ? `<span>🛡</span>${T("Bloqué", "Blocked")}` : hit ? `−${+f.n}${f.crit ? "!" : ""}` : (f.soak ? "" : "0");
    if (lab.innerHTML) bits.push([lab, 1, -1, miss ? 1500 : 1800]);
    if (f.soak) { const sk = document.createElement("b"); sk.className = "fxn fxs"; sk.textContent = `🛡 ${+f.soak}`; bits.push([sk, 1.1, .2, 1700]); }
    for (const [el] of bits) fxl.append(el);
    const anim = {
      fxr: [{ transform: "translate(-50%,-50%) scale(.4)", opacity: .95 }, { transform: "translate(-50%,-50%) scale(1.7)", opacity: 0 }],
      hit: [{ transform: "translate(-50%,-50%) scale(.3)", opacity: 0 }, { transform: "translate(-50%,-60%) scale(1.45)", opacity: 1, offset: .12 },
            { transform: "translate(-50%,-70%) scale(1)", opacity: 1, offset: .28 }, { transform: "translate(-50%,-150%) scale(1)", opacity: 1, offset: .65 },
            { transform: "translate(-50%,-230%) scale(.9)", opacity: 0 }],
      crit: [{ transform: "translate(-50%,-50%) scale(.3) rotate(0)", opacity: 0 }, { transform: "translate(-50%,-60%) scale(1.8) rotate(-6deg)", opacity: 1, offset: .12 },
             { transform: "translate(-46%,-70%) scale(1.15) rotate(4deg)", opacity: 1, offset: .2 }, { transform: "translate(-54%,-75%) scale(1.2) rotate(-3deg)", opacity: 1, offset: .28 },
             { transform: "translate(-50%,-150%) scale(1.1) rotate(0)", opacity: 1, offset: .65 }, { transform: "translate(-50%,-230%) scale(1)", opacity: 0 }],
      miss: [{ transform: "translate(-50%,-50%) scale(.5) rotate(0)", opacity: 0 }, { transform: "translate(-50%,-60%) scale(1.2) rotate(-10deg)", opacity: 1, offset: .12 },
             { transform: "translate(-40%,-65%) scale(1) rotate(7deg)", opacity: 1, offset: .24 }, { transform: "translate(-50%,-70%) scale(1) rotate(0)", opacity: 1, offset: .36 },
             { transform: "translate(-70%,-130%) scale(.95) rotate(-4deg)", opacity: 1, offset: .7 }, { transform: "translate(-90%,-180%) scale(.9) rotate(-8deg)", opacity: 0 }],
    };
    const kf = el => el === ring ? anim.fxr : el.classList.contains("fxs") ? anim.hit : miss ? anim.miss : f.crit && hit ? anim.crit : anim.hit;
    const live = bits.map(([el, dx, dy, ms]) => ({ el, dx, dy, a: el.animate(kf(el), { duration: ms, easing: "ease-out", fill: "forwards" }) }));
    const t0 = performance.now(), end = Math.max(...bits.map(b => b[3]));
    const step = () => {
      const p = spot(byId(f.on) || u);
      for (const b of live) if (p) { b.el.style.left = (p.x + b.dx * p.r) + "px"; b.el.style.top = (p.y + b.dy * p.r) + "px"; }
      if (performance.now() - t0 < end) requestAnimationFrame(step); else for (const b of live) b.el.remove();
    };
    step();
  }

  /* ---------- les ronds sur la carte : deux actions et la réaction ---------- */
  function pipsSVG() {
    const t = tour(); if (!t?.log?.length) return "";
    let o = "";
    for (const u of L.items) {
      if (!isUnit(u) || u.state === "dead" || (player() && u.hidden)) continue;
      const a = TR.left(u, t), r = !t.react?.[u.id], col = sideOf(u) === "hero" ? "#2f6b4a" : "#a8432f", x = u.x * S, y = u.y * S + 2.3 * S + (u.z ? 26 : 12);
      o += `<g transform="translate(${x},${y})" pointer-events="none"><rect x="-25" y="-8" width="50" height="16" rx="8" fill="#f6efde" stroke="${col}" stroke-width="1.2" opacity=".95"/>` +
        [0, 1].map(i => `<circle cx="${-15 + i * 11}" cy="0" r="4" fill="${i < a ? col : "none"}" stroke="${col}" stroke-width="1.6"/>`).join("") +
        `<text x="14" y="4.5" text-anchor="middle" font-size="12" opacity="${r ? 1 : .25}">⚡</text></g>`;
    }
    return o;
  }
  const oRender = render;
  render = function (...a) {
    const r = oRender.apply(this, a);
    document.body.classList.toggle("lx-nocb", !inCombat());
    const g = !RENDER_QUICK && document.getElementById("mapg"); if (g && inCombat()) g.insertAdjacentHTML("beforeend", pipsSVG());     // a quick redraw keeps the map and what was added to it
    if (g && ZONE) g.insertAdjacentHTML("beforeend", zoneSVG());
    if (inCombat()) showNew();
    playDice();
    playFx();
    if (player()) for (const a of D().auth?.items || []) {
      if (!isUnit(a) || sideOf(a) !== "hero" || !D().mineUnit?.(a) || a.hp == null) continue;
      if (AUTHHP[a.id] !== undefined && AUTHHP[a.id] !== a.hp) PJ()?.setHP(byId(a.id) || a, a.hp);   // le MJ a changé ses PV : la fiche suit
      AUTHHP[a.id] = a.hp;
    }
    drawAO(); drawDeath(); jbtn(); if (OPEN && !L?.tour?.log?.length) { OPEN = false; drawJ(); } if (RESET && !L?.tour?.log?.length) { RESET = false; drawR(); }
    return r;
  };

  /* ---------- le journal du MJ : chaque changement, avec l'état d'avant ---------- */
  let JRN = [], PREV = null, OPEN = false, RESET = false;
  const KEYS = ["x", "y", "hp", "state", "hidden"];
  const pick = () => ({ items: Object.fromEntries(L.items.filter(isUnit).map(u => [u.id, { label: u.label, ...Object.fromEntries(KEYS.map(k => [k, k === "hp" ? hpOf(u) : u[k] ?? null])) }])),
    act: { ...(L.tour?.act || {}) }, react: { ...(L.tour?.react || {}) }, ph: TR.key(L.tour) });
  const full = () => JSON.stringify({ ...L, hour: undefined });
  function begin() { JRN = [{ id: 0, txt: T("Début du combat", "Start of combat"), before: full(), pj: PJ()?.snap?.() || null, ch: null, at: Date.now() }]; PREV = null; NOTE = null; keep(); }
  function describe(ch) {
    const s = [];
    for (const [id, f] of Object.entries(ch.items)) {
      const lb = f.label;
      if (f.hp) s.push(T(`${lb} : PV ${f.hp[0]} → ${f.hp[1]}`, `${lb}: HP ${f.hp[0]} → ${f.hp[1]}`));
      if (f.x || f.y) s.push(T(`${lb} se déplace`, `${lb} moves`));
      if (f.state) s.push(`${lb} : ${f.state[1] ? T(...STATES[f.state[1]]) : T("Debout", "Standing")}`);
      if (f.hidden) s.push(`${lb} : ${f.hidden[1] ? T("caché", "hidden") : T("visible", "visible")}`);
    }
    for (const [id, v] of Object.entries(ch.act)) { const u = byId(id); if (u) s.push(T(`${u.label} : actions ${2 - v[0]} → ${2 - v[1]}`, `${u.label}: actions ${2 - v[0]} → ${2 - v[1]}`)); }
    for (const [id, v] of Object.entries(ch.react)) { const u = byId(id); if (u) s.push(`${u.label} : ⚡ ${v[1] ? T("utilisée", "used") : T("rendue", "back")}`); }
    if (ch.ph) { const t = L.tour, p = TR.phase(t); s.unshift(`Round ${t.log.length} · ${{ c: T("Compagnie", "Company"), e: T("ennemis", "enemies"), b: "½ Boss" }[p]}`); }
    return s.join(" · ");
  }
  function diff(a, b) {
    const ch = { items: {}, act: {}, react: {}, ph: a.ph !== b.ph }; let n = +ch.ph;
    for (const [id, nb] of Object.entries(b.items)) { const na = a.items[id]; if (!na) continue;
      for (const k of KEYS) if (JSON.stringify(na[k]) !== JSON.stringify(nb[k])) { (ch.items[id] = ch.items[id] || { label: nb.label })[k] = [na[k], nb[k]]; n++; } }
    for (const id of new Set([...Object.keys(a.act), ...Object.keys(b.act)])) if ((a.act[id] || 0) !== (b.act[id] || 0) && !ch.ph) { ch.act[id] = [a.act[id] || 0, b.act[id] || 0]; n++; }
    for (const id of new Set([...Object.keys(a.react), ...Object.keys(b.react)])) if (!!a.react[id] !== !!b.react[id] && !ch.ph) { ch.react[id] = [!!a.react[id], !!b.react[id]]; n++; }
    return n ? ch : null;
  }
  let lastFull = null;
  function record() {
    if (player() || !L?.tour?.log?.length) { PREV = null; lastFull = null; return; }
    if (!JRN.length) begin();
    const now = pick();
    if (PREV) {
      const ch = diff(PREV, now);
      if (ch) {
        const last = JRN[JRN.length - 1], hpOnly = !NOTE && !ch.ph && Object.keys(ch.act).length === 0 && Object.values(ch.items).every(f => Object.keys(f).every(k => k === "hp" || k === "label" || k === "state"));
        // des PV tapés chiffre par chiffre : une seule ligne
        if (hpOnly && last?.hpOnly && Date.now() - last.at < 4000 && !last.undone && Object.keys(ch.items).join() === Object.keys(last.ch.items).join()) {
          for (const [id, f] of Object.entries(ch.items)) for (const k of Object.keys(f)) if (k !== "label") last.ch.items[id][k] = [last.ch.items[id][k]?.[0] ?? f[k][0], f[k][1]];
          last.txt = describe(last.ch); last.at = Date.now();
        } else JRN.push({ id: (last?.id || 0) + 1, txt: NOTE || describe(ch), auto: !NOTE ? null : describe(ch), before: lastFull || full(), ch, at: Date.now(), hpOnly });
        NOTE = null; keep(); drawJ();
      }
    }
    PREV = now; lastFull = full();
  }
  function keep() { try { sessionStorage.setItem("lieux.journal", JSON.stringify(JRN.slice(-80))); } catch (e) { } }
  try { JRN = JSON.parse(sessionStorage.getItem("lieux.journal") || "[]"); } catch (e) { JRN = []; }

  function goBack(i) {
    const e = JRN[i]; if (!e) return;
    const lid = L.lid; L = JSON.parse(e.before); if (lid) L.lid = lid;
    JRN.length = i + (i === 0 ? 1 : 0); PREV = null; lastFull = null; NOTE = null;
    changed(); record(); keep(); drawJ();
    toast(T("Retour à cet instant du combat.", "Back to this moment of the fight."));
  }
  /* le Reset : tout revient à l'état de départ du journal (carte, PV, états, round, actions), fiches comprises ;
     en option, tout le monde à ses PV max et un repos long pour les Porteurs, sans jet de Rune dormante */
  function reset(rest) {
    const s = JRN[0]; if (!s) return;
    const lid = L.lid; L = JSON.parse(s.before); if (lid) L.lid = lid;
    const pj = PJ();
    if (pj) {
      if (s.pj && pj.restore) pj.restore(s.pj);
      for (const u of L.items) { if (!isUnit(u) || sideOf(u) !== "hero") continue; const p = pj.pjOf(u); if (!p) continue;
        if (s.pj?.[p.id]) u.hp = p.pv.actuel; else pj.setHP(u, hpOf(u)); }   // un journal plus ancien, sans les fiches : au moins les PV de la carte
    }
    if (rest) for (const u of L.items) {
      if (!isUnit(u)) continue;
      const p = pj?.pjOf?.(u); if (p) pj.longRest(p);
      u.hp = hpMax(u); if (u.state === "dead" || u.state === "down") u.state = null; u.saves = { ok: 0, ko: 0 }; u.stable = false;
    }
    PREV = null; lastFull = null; NOTE = null;
    JRN = [{ id: 0, txt: rest ? T("Combat réinitialisé · PV au maximum, repos long", "Combat reset · full HP, long rest") : T("Combat réinitialisé", "Combat reset"), before: full(), pj: pj?.snap?.() || null, ch: null, at: Date.now() }];
    RESET = false; drawR(); changed(); record(); keep(); drawJ();
    toast(rest ? T("Combat remis au début, PV au maximum et repos long.", "Fight back to the start, full HP and a long rest.") : T("Combat remis au début.", "Fight back to the start."));
  }
  const rbox = document.createElement("div"); rbox.id = "resetbox"; rbox.hidden = true; document.body.append(rbox);
  function drawR() {
    if (player() || !RESET || !JRN.length) { rbox.hidden = true; return; }
    rbox.hidden = false;
    rbox.innerHTML = `<b>↺ ${T("Réinitialiser le combat", "Reset the fight")}</b>
      <p>${T("Tout revient comme au début du combat enregistré par le journal : positions, PV, états, round et actions. Les fiches des Porteurs aussi (PV, utilisations, Ardeur, points de sort) ; les potions bues ne reviennent pas.", "Everything goes back to the start of the fight saved by the log: positions, HP, conditions, round and actions. The Bearers' sheets too (HP, uses, Resolve, spell points); potions drunk don't come back.")}</p>
      <label><input type="checkbox" data-rrest> ${T("Remettre tous les PV au maximum et faire un repos long, sans risque qu'une Rune devienne dormante", "Restore all HP and take a long rest, with no risk of a Rune going dormant")}</label>
      <div class="rr"><button class="pri" data-rgo="1">${T("Réinitialiser", "Reset")}</button><button data-rno="1">${T("Annuler", "Cancel")}</button></div>`;
  }
  rbox.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.rno) { RESET = false; drawR(); jbtn(); }
    if (b.dataset.rgo) reset(!!rbox.querySelector("[data-rrest]")?.checked);
  });
  function undo(i) {
    const e = JRN[i]; if (!e?.ch || e.undone) return;
    for (const [id, f] of Object.entries(e.ch.items)) {
      const u = byId(id); if (!u) continue;
      if (f.hp) { const d = f.hp[1] - f.hp[0]; u.hp = clamp(hpOf(u) - d, 0, 999); if (u.hp > 0 && u.state === "dead" && !f.state) u.state = null; }
      if (f.state) u.state = f.state[0];
      if (f.x) u.x = f.x[0]; if (f.y) u.y = f.y[0];
      if (f.hidden) u.hidden = f.hidden[0];
    }
    if (L.tour) {
      for (const [id, v] of Object.entries(e.ch.act)) { const u = byId(id); if (u) TR.spend(u, v[0] - v[1]); }
      for (const [id, v] of Object.entries(e.ch.react)) { L.tour.react = { ...(L.tour.react || {}) }; if (v[0]) L.tour.react[id] = true; else delete L.tour.react[id]; }
    }
    e.undone = true; note(T(`Annulé : ${e.txt}`, `Undone: ${e.txt}`)); changed(false); keep(); drawJ();
  }
  function fix(i, n) {
    const e = JRN[i]; if (!e?.ch) return;
    const [id, f] = Object.entries(e.ch.items).find(([, f]) => f.hp) || []; if (!f) return;
    const u = byId(id); if (!u) return;
    const was = f.hp[0] - f.hp[1], d = n - was;                 // dégâts corrigés : on retire (ou rend) seulement la différence
    u.hp = clamp(hpOf(u) - d, 0, 999);
    if (u.hp === 0 && !fallen(u)) u.state = FOE_DATA[u.kind] ? "dead" : "down"; else if (u.hp > 0 && u.state === "dead" && FOE_DATA[u.kind]) u.state = null;
    f.hp[1] = f.hp[0] - n; e.txt = e.txt.replace(/\d+ (dégâts|damage)/, `${n} $1`) + T(" (corrigé)", " (corrected)");
    note(T(`Correction : ${u.label} ${n} dégâts au lieu de ${was}`, `Correction: ${u.label} ${n} damage instead of ${was}`)); changed(false); keep(); drawJ();
  }

  const box = document.createElement("div"); box.id = "journal"; box.hidden = true; document.body.append(box);
  function drawJ() {
    if (player() || !OPEN) { box.hidden = true; return; }
    box.hidden = false;
    box.innerHTML = `<div class="jh"><b>📜 ${T("Journal du combat", "Combat log")}</b><button class="tb" data-jclose="1" aria-label="${T("Fermer", "Close")}">×</button></div>
      <p class="jn">${T("Seul le MJ le voit. « Revenir ici » remet le combat comme il était avant la ligne ; « Annuler » défait la ligne seule.", "Only the GM sees it. “Back here” puts the fight as it was before the line; “Undo” undoes that line alone.")}</p>
      <ol class="jl">${JRN.map((e, i) => ({ e, i })).reverse().map(({ e, i }) => { const dmg = e.ch && Object.values(e.ch.items).find(f => f.hp && f.hp[0] > f.hp[1]);
        return `<li class="${e.undone ? "off" : ""}"><span class="t">${new Date(e.at).toLocaleTimeString(LANG === "en" ? "en-CA" : "fr-CA", { hour: "2-digit", minute: "2-digit" })}</span><span class="x">${esc(e.txt)}</span>
        <span class="a"><button data-jback="${i}">${i ? T("Revenir ici", "Back here") : T("Recommencer", "Restart")}</button>${e.ch && !e.undone && !e.ch.ph ? `<button data-jundo="${i}">${T("Annuler", "Undo")}</button>` : ""}${dmg && !e.undone ? `<label>${T("dégâts", "damage")} <input type="number" min="0" data-jfix="${i}" value="${dmg.hp[0] - dmg.hp[1]}"></label>` : ""}</span></li>`; }).join("")}</ol>`;
  }
  box.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.jclose) { OPEN = false; drawJ(); }
    if (b.dataset.jback) { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = T("Sûr ?", "Sure?"); setTimeout(() => { if (b.isConnected) drawJ(); }, 3000); return; } goBack(+b.dataset.jback); }
    if (b.dataset.jundo) undo(+b.dataset.jundo);
  });
  box.addEventListener("change", e => { const t = e.target; if (t.dataset.jfix) fix(+t.dataset.jfix, Math.max(0, Math.round(+t.value || 0))); });

  const oChanged = changed;
  changed = function (...a) { const r = oChanged.apply(this, a); try { record(); } catch (e) { console.warn("journal", e); } return r; };

  // le bouton du journal, dans le panneau des rounds (redessiné par tours.js à chaque changement)
  function jbtn() {
    const t = document.getElementById("tours"); if (!t || player() || !L?.tour?.log?.length) return;
    let b = t.querySelector("[data-journal]");
    if (!b) { const row = t.querySelector(".rw:last-child"); if (!row) return; row.insertAdjacentHTML("afterbegin", `<button class="tb" data-journal="1">📜 ${T("Journal", "Log")}</button>`); b = t.querySelector("[data-journal]"); b.onclick = ev => { ev.stopPropagation(); OPEN = !OPEN; drawJ(); jbtn(); }; }
    b.setAttribute("aria-pressed", OPEN);
    let r = t.querySelector("[data-creset]");
    if (!r) { b.insertAdjacentHTML("afterend", `<button class="tb" data-creset="1" title="${T("Remettre le combat à son début", "Put the fight back to its start")}">↺ ${T("Reset", "Reset")}</button>`); r = t.querySelector("[data-creset]"); r.onclick = ev => { ev.stopPropagation(); RESET = !RESET; drawR(); jbtn(); }; }
    r.setAttribute("aria-pressed", RESET);
  }

  document.head.insertAdjacentHTML("beforeend", `<style>
  .cb-tgt h4{margin:10px 0 5px}.cb-hl{margin:0 0 6px;display:flex;gap:5px;flex-wrap:wrap}
  .cb-pill{font:.7rem Cinzel,serif;letter-spacing:.08em;text-transform:uppercase;border:1px solid currentColor;border-radius:999px;padding:1px 8px;opacity:.85}
  .cb-pill.ok{color:#3f7a5a}.cb-pill.on{color:#b0702a}.cb-pill.ko{color:#a13a2c}
  .cb-off{display:none!important}
  body.lx-nocb [data-aim],body.lx-nocb .sheet [data-roll="hit"]{display:none!important}
  .cb-wait{margin:4px 0 8px;font-size:.85rem;font-style:italic;opacity:.75}
  #fxlayer{position:fixed;inset:0;pointer-events:none;z-index:55;overflow:hidden}
  #fxlayer>*{position:absolute;left:-999px;top:-999px;white-space:nowrap}
  .fxn{font:900 32px/1 Georgia,"Times New Roman",serif;color:#e0241c;letter-spacing:.5px;-webkit-text-stroke:1.2px #3d0705;text-shadow:0 2px 0 #3d0705,0 0 14px rgba(224,36,28,.55),0 0 3px #fff8}
  .fxn.fxc{font-size:44px;color:#ff2a14;text-shadow:0 2px 0 #3d0705,0 0 18px #ffb000,0 0 6px #fff}
  .fxn.fxh{color:#8fe388;-webkit-text-stroke:1px #1d4a1a;text-shadow:0 2px 0 #1d4a1a,0 0 12px rgba(120,230,120,.7)}
  .fxn.fxb{font-size:22px;color:#e9eef2;-webkit-text-stroke:1px #2c3540;text-shadow:0 2px 0 #2c3540,0 0 10px rgba(160,190,220,.7);display:flex;align-items:center;gap:4px}
  .fxn.fxb span{font-size:26px;-webkit-text-stroke:0}
  .fxn.fxs{font-size:20px;color:#7fb6ff;-webkit-text-stroke:1px #10294d;text-shadow:0 2px 0 #10294d,0 0 8px rgba(127,182,255,.6)}
  .fxr{width:64px;height:64px;border-radius:50%;border:5px solid #e0241c;box-shadow:0 0 18px #e0241c,inset 0 0 12px #e0241c}
  .fxr.fxg{border-color:#dbe6f0;box-shadow:0 0 14px #9fc0e0,inset 0 0 8px #9fc0e0}
  .cb-by{display:flex;flex-wrap:wrap;gap:5px;align-items:center;margin:4px 0}.cb-by .nm{font-weight:700;min-width:80px}
  .cb-atk{font:inherit;font-size:.85rem;border:1px solid #8a1c1c;background:rgba(138,28,28,.08);border-radius:999px;padding:3px 10px;cursor:pointer;color:inherit}
  .cb-atk:hover{background:rgba(138,28,28,.2)}.cb-atk.far{opacity:.6;border-style:dashed}
  .cb-hint{font-size:.8rem;opacity:.75;font-style:italic}
  .cb-pips{display:inline-flex;gap:2px;vertical-align:middle}.cb-pips i{width:9px;height:9px;border-radius:50%;border:1.5px solid #2f6b4a}.cb-pips i.on{background:#2f6b4a}
  .cb-mjat{display:grid;gap:4px;margin:4px 0 8px;padding:6px 8px;border:1px dashed #8a1c1c;border-radius:9px;font-size:.85rem}.cb-mjat small{opacity:.8;font-size:.76rem}.cb-mjat select{font:inherit;font-size:.85rem}
  .cb-mj{margin:6px 0 8px;border:1px dashed #8a1c1c;border-radius:9px;padding:4px 8px}.cb-mj summary{cursor:pointer;font-size:.85rem}
  .cb-ban{display:grid;gap:3px;margin:10px 0 0;padding:7px 9px;border:1px solid #b5564a;border-radius:10px;background:rgba(181,86,74,.12)}
  .cb-sel{display:flex;gap:6px;align-items:center}.cb-sel select{flex:1;font:inherit;font-weight:700;max-width:100%;color:#2b1d12;background:#fbf6e9;border:1px solid #b5564a;border-radius:8px;padding:3px 6px}
  .cb-ban small{font-size:.78rem;opacity:.85}.cb-ban .cb-x{justify-self:start;font:inherit;font-size:.72rem;background:none;border:1px solid currentColor;border-radius:999px;padding:1px 9px;color:inherit;opacity:.8;cursor:pointer}
  #deathbox{position:fixed;right:16px;top:70px;z-index:58;width:min(330px,calc(100vw - 24px));background:#141d23;color:#e8e2d4;border:1px solid #b5564a;border-radius:12px;padding:10px 12px;box-shadow:0 10px 30px rgba(0,0,0,.4);font-size:.85rem}
  #deathbox p{margin:4px 0 8px;opacity:.8;font-size:.78rem}#deathbox .db-row{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:5px}
  #deathbox .db-row small{color:#7fa889;margin-left:6px}#deathbox .db-row em{color:#b5564a;font-style:normal}
  #deathbox button{font:inherit;font-weight:700;background:#8a1c1c;color:#fbf6e9;border:0;border-radius:999px;padding:4px 12px;cursor:pointer}#deathbox button:disabled{opacity:.5}
  #aobox{position:fixed;left:50%;top:60px;transform:translateX(-50%);z-index:60;width:min(460px,calc(100vw - 24px));background:#fbf6e9;color:#2b1d12;border:2px solid #8a1c1c;border-radius:12px;padding:10px 14px;box-shadow:0 10px 30px rgba(0,0,0,.35);font-size:.9rem}
  #aobox p{margin:4px 0}#aobox .ao-by{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:6px}#aobox .ao-by>span{font-weight:700}
  #aobox button{font:inherit;font-size:.82rem;border:1px solid #8a1c1c;background:none;border-radius:999px;padding:2px 10px;cursor:pointer;color:inherit}#aobox .ao-w{font-size:.82rem;opacity:.85}
  #zonebox{position:fixed;left:50%;bottom:150px;transform:translateX(-50%);z-index:60;width:min(440px,calc(100vw - 24px));background:#fbf6e9;color:#2b1d12;border:2px solid #d9822b;border-radius:12px;padding:10px 14px;box-shadow:0 10px 30px rgba(0,0,0,.35);font-size:.9rem}
  #zonebox p,#zonebox ul{margin:5px 0}#zonebox button{font:inherit;font-size:.82rem;border:1px solid #d9822b;background:none;border-radius:999px;padding:3px 11px;cursor:pointer;color:inherit;margin-right:5px}#zonebox .pri{background:#d9822b;color:#1b120a}
  #journal{position:fixed;right:12px;top:112px;z-index:39;width:min(380px,calc(100vw - 24px));max-height:calc(100vh - 200px);overflow:auto;background:var(--ardoise);color:var(--parchemin);border:1px solid var(--parchemin);border-radius:12px;padding:9px 12px;box-shadow:0 6px 20px rgba(0,0,0,.25);font-size:.85rem}
  #journal .jh{display:flex;justify-content:space-between;align-items:center}#journal .jn{margin:4px 0 8px;font-size:.78rem;color:var(--givre)}
  #journal .jl{list-style:none;margin:0;padding:0;display:grid;gap:5px}
  #journal li{display:grid;grid-template-columns:auto 1fr;gap:2px 8px;border-top:1px solid var(--roche);padding-top:5px}
  #journal li.off .x{text-decoration:line-through;opacity:.55}
  #journal .t{color:var(--givre);font-size:.75rem}#journal .a{grid-column:2;display:flex;gap:5px;flex-wrap:wrap;align-items:center}
  #journal .a button{font:inherit;font-size:.72rem;border:1px solid var(--roche);background:none;color:inherit;border-radius:999px;padding:1px 8px;cursor:pointer}
  #journal .a input{width:52px;font:inherit;font-size:.78rem}
  #resetbox{position:fixed;left:50%;top:80px;transform:translateX(-50%);z-index:61;width:min(420px,calc(100vw - 24px));background:#fbf6e9;color:#2b1d12;border:2px solid #8a1c1c;border-radius:12px;padding:10px 14px;box-shadow:0 10px 30px rgba(0,0,0,.35);font-size:.88rem}
  #resetbox p{margin:5px 0 8px;font-size:.82rem;opacity:.85}#resetbox label{display:flex;gap:7px;align-items:flex-start}
  #resetbox .rr{display:flex;gap:6px;margin-top:10px}#resetbox button{font:inherit;font-size:.82rem;border:1px solid #8a1c1c;background:none;border-radius:999px;padding:3px 12px;cursor:pointer;color:inherit}#resetbox .pri{background:#8a1c1c;color:#fbf6e9}
  </style>`);

  /* ---------- les habiletés de zone (6.6, 9.4) : un gabarit posé sur la carte ----------
     Lancées depuis la carte du Porteur (bouton « Toucher » d'un sort de zone). Un seul jet, comparé à la Défense de chaque créature
     effleurée par le gabarit ; un seul jet de dégâts, la moitié en cas d'échec. Alliés compris, sauf « créatures choisies ». */
  function zoneOf(o) {
    const m = String(o?.kw || "").match(/(Cube|Sphère|Sphere|Cône|Cone|Ligne|Line|Cylindre|Cylinder|Émanation|Emanation)\s+(\d+)/); if (!m) return null;
    const size = LANG !== "en" ? +m[2] / .4 : +m[2];      // les cartes donnent des mètres en français, des pieds en anglais
    const shape = { Cube: "cube", "Sphère": "sphere", Sphere: "sphere", "Cône": "cone", Cone: "cone", Ligne: "line", Line: "line", Cylindre: "sphere", Cylinder: "sphere", "Émanation": "aura", Emanation: "aura" }[m[1]];
    return { shape, size, chosen: /choisies|chosen/i.test(o.kw || "") };
  }
  let ZONE = null;          // { by, key, o, z, pt, hits }
  // la distance d'un point au gabarit (0 dedans) : un pion est touché dès qu'il est effleuré
  function inZone(Z, u) {
    const c = byId(Z.by), r = R0(u), px = u.x, py = u.y, z = Z.z, pt = Z.pt;
    if (z.shape === "sphere") return Math.hypot(px - pt.x, py - pt.y) <= z.size + r;
    if (z.shape === "aura") return u !== c && Math.hypot(px - c.x, py - c.y) <= z.size + r + R0(c);
    if (z.shape === "cube") { const h = z.size / 2; return Math.abs(px - pt.x) <= h + r && Math.abs(py - pt.y) <= h + r; }
    const dx = pt.x - c.x, dy = pt.y - c.y, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l;
    const along = (px - c.x) * ux + (py - c.y) * uy, side = Math.abs(-(px - c.x) * uy + (py - c.y) * ux);
    if (u === c || along < -r || along > z.size + r) return false;
    return z.shape === "line" ? side <= 2.5 + r : side <= Math.max(0, along) / 2 + r;
  }
  function zoneSVG() {
    if (!ZONE?.pt) return "";
    const Z = ZONE, c = byId(Z.by), z = Z.z, pt = Z.pt, st = `fill="rgba(217,130,43,.28)" stroke="#d9822b" stroke-width="3" stroke-dasharray="8 5" pointer-events="none"`;
    let o = "";
    if (z.shape === "sphere") o = `<circle cx="${pt.x * S}" cy="${pt.y * S}" r="${z.size * S}" ${st}/>`;
    else if (z.shape === "aura") o = `<circle cx="${c.x * S}" cy="${c.y * S}" r="${(z.size + R0(c)) * S}" ${st}/>`;
    else if (z.shape === "cube") o = `<rect x="${(pt.x - z.size / 2) * S}" y="${(pt.y - z.size / 2) * S}" width="${z.size * S}" height="${z.size * S}" ${st}/>`;
    else { const dx = pt.x - c.x, dy = pt.y - c.y, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, L2 = z.size, w = z.shape === "line" ? 2.5 : L2 / 2;
      const P = (a, b) => `${((c.x + ux * a - uy * b) * S).toFixed(1)},${((c.y + uy * a + ux * b) * S).toFixed(1)}`;
      o = z.shape === "line" ? `<polygon points="${P(0, -w)} ${P(L2, -w)} ${P(L2, w)} ${P(0, w)}" ${st}/>` : `<polygon points="${P(0, 0)} ${P(L2, -w)} ${P(L2, w)}" ${st}/>`; }
    for (const u of Z.hits || []) o += `<circle cx="${u.x * S}" cy="${u.y * S}" r="${(R0(u) + .6) * S}" fill="none" stroke="#b5432f" stroke-width="4" pointer-events="none"/>`;
    return o;
  }
  const zbox = document.createElement("div"); zbox.id = "zonebox"; zbox.hidden = true; document.body.append(zbox);
  function zoneTargets(Z) { return L.items.filter(u => isUnit(u) && u.state !== "dead" && !(player() && u.hidden) && (!Z.z.chosen || foes(u, byId(Z.by))) && inZone(Z, u)); }
  function drawZ() {
    if (!ZONE) { zbox.hidden = true; return; }
    const Z = ZONE, hs = Z.hits || [];
    zbox.hidden = false;
    zbox.innerHTML = Z.res ? `<b>${esc(Z.o.n)}</b><ul>${Z.res.map(r => `<li>${esc(r.u.label)} : ${r.hit ? T("touché", "hit") : T("raté", "miss")}${r.n != null ? T(` · ${r.n} dégâts`, ` · ${r.n} damage`) : ""}</li>`).join("")}</ul><button data-zx="1">${T("Fermer", "Close")}</button>`
      : `<b>✨ ${esc(Z.o.n)}</b><p>${Z.placed ? T(`${hs.length} créature${hs.length > 1 ? "s" : ""} dans la zone : `, `${hs.length} creature${hs.length > 1 ? "s" : ""} in the area: `) + hs.map(u => esc(u.label)).join(", ") : T("Pose le gabarit sur la carte : il suit la souris, un clic le pose. Échap annule.", "Place the template on the map: it follows the pointer, a click sets it. Esc cancels.")}</p>
        ${Z.placed ? `<button class="pri" data-zgo="1"${hs.length ? "" : " disabled"}>${T("Lancer", "Roll")} (d20 ${sgn(Z.o.hit)})</button><button data-zmove="1">${T("Déplacer le gabarit", "Move the template")}</button>` : ""}<button data-zx="1">${T("Annuler", "Cancel")}</button>`;
  }
  function zoneStart(u, key) {
    const pj = PJ()?.pjOf(u), o = pj?.des?.opts.find(x => x.key === key), z = zoneOf(o); if (!z) return false;
    if (!canAct(u)) return true;
    if (PJ()?.cast && !PJ().cast(u, o, true)) return true;   // pas assez de points de sort : le gabarit ne s'ouvre pas
    ZONE = { by: u.id, key, o, z, pt: z.shape === "aura" ? { x: u.x, y: u.y } : null, placed: z.shape === "aura" };
    if (ZONE.placed) ZONE.hits = zoneTargets(ZONE);
    closeSheet(); drawZ(); render(); return true;
  }
  async function zoneGo() {
    const Z = ZONE, u = byId(Z.by), o = Z.o; if (!u || !Z.hits?.length) return;
    const you = clamp((u.hidden ? 1 : 0) - (u.state === "prone" ? 1 : 0), -1, 1), n = 1 + Math.abs(you), keep = you > 0 ? "high" : you < 0 ? "low" : null;
    const r = await rollSpec({ label: o.n + T(" : zone", ": area"), who: u, groups: [{ sides: 20, n, keep }], mod: o.hit, kind: "attack" }); if (!r) return;
    PJ()?.cast?.(u, o);   // un sort de Livre : ses points de sort décomptés
    if (inCombat()) { if (player()) send({ k: "act", by: u.id, n: 1 }); else TR.spend(u, 1); }
    castFx(u, null, o, { shape: Z.z.shape, x: (Z.pt || u).x, y: (Z.pt || u).y, size: Z.z.size });
    let dmg = null;
    if (o.dmg?.length) { const g = o.dmg[0], crit = r.nat === 20; const r2 = await rollSpec({ label: o.n + T(" : dégâts", ": damage"), who: u, groups: [{ sides: g.f, n: g.n * (crit ? 2 : 1) }], mod: o.dmod || 0, kind: "damage" }); dmg = r2 ? Math.max(0, r2.total) : null; }
    Z.res = Z.hits.map(t => { const d = defense(t, o), hit = r.nat === 20 || (r.nat !== 1 && r.total >= d.v); return { u: t, hit, n: dmg == null ? null : hit ? dmg : Math.floor(dmg / 2) }; });
    const txt = T(`${u.label} lance ${o.n} : `, `${u.label} casts ${o.n}: `) + Z.res.map(x => `${x.u.label} ${x.hit ? T("touché", "hit") : T("raté", "miss")}${x.n != null ? ` (${x.n})` : ""}`).join(", ");
    for (const x of Z.res) if (!x.hit && !x.n) pop(x.u, "miss");
    if (player()) send({ k: "zone", by: u.id, hits: Z.res.filter(x => x.n).map(x => ({ on: x.u.id, n: x.n })), txt });
    else { for (const x of Z.res) if (x.n) { const t = x.u; const hp = Math.max(0, hpOf(t) - x.n); hurtQuiet(t, x.n); } note(txt); changed(false); }
    shout(txt, r.total, r.nat); drawZ(); render();
  }
  // 7.4 : tomber à 0 PV. Un ennemi meurt ; un Porteur tombe Inconscient, sauf si ce qui reste ≥ ses PV max.
  // Déjà à terre : des dégâts comptent pour un échec (deux sur un critique) ; des dégâts ≥ PV max le tuent.
  function atZero(t, was, n, crit) {
    if (t.state === "dead" || n <= 0) return;
    if (FOE_DATA[t.kind]) { if (t.hp === 0) { t.state = "dead"; t.hidden = false; } return; }
    const max = hpMax(t);
    if (t.state === "down") {
      if (n >= max) { t.state = "dead"; note(T(`${t.label} meurt.`, `${t.label} dies.`)); return; }
      t.saves = t.saves || { ok: 0, ko: 0 }; t.stable = false; t.saves.ko = Math.min(3, t.saves.ko + (crit ? 2 : 1));
      if (t.saves.ko >= 3) t.state = "dead";
      return;
    }
    if (t.hp > 0) return;
    if (n - was >= max) { t.state = "dead"; t.hidden = false; return; }
    t.state = "down"; t.saves = { ok: 0, ko: 0 }; t.stable = false; t.hidden = false;
  }
  function hurtQuiet(t, n) {
    const pj = sideOf(t) === "hero" && PJ()?.pjOf(t), tmp = pj ? +pj.pv.temp || 0 : 0, soak = Math.min(tmp, n), hp = Math.max(0, hpOf(t) - (n - soak));
    const was = hpOf(t); t.hp = hp; if (pj) PJ().setHP(t, hp, tmp - soak);
    pop(t, n - soak, soak);
    atZero(t, was, n - soak, false);
  }
  zbox.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b || !ZONE) return;
    if (b.dataset.zx) { ZONE = null; drawZ(); render(); }
    if (b.dataset.zmove) { ZONE.placed = false; ZONE.hits = null; drawZ(); render(); }
    if (b.dataset.zgo) { b.disabled = true; zoneGo(); }
  });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && ZONE && !ZONE.res) { ZONE = null; drawZ(); render(); } });
  {
    const map = document.getElementById("map");
    map.addEventListener("pointermove", e => { if (!ZONE || ZONE.placed) return; ZONE.pt = svgPoint(e); ZONE.hits = zoneTargets(ZONE); render(); });
    map.addEventListener("pointerdown", e => { if (!ZONE || ZONE.placed || ZONE.res) return; e.stopPropagation(); e.preventDefault(); ZONE.pt = svgPoint(e); ZONE.hits = zoneTargets(ZONE); ZONE.placed = true; drawZ(); render(); }, true);
  }

  /* ---------- jets contre la mort (7.4) : au début du tour de la Compagnie, chaque Porteur Inconscient lance un d20 ---------- */
  const oDeath = function (u, nat) {
    _death(u, nat);
    const s = u.saves || {}, txt = T(`${u.label} · jet contre la mort : ${nat}${nat === 20 ? " — se relève avec 1 PV !" : u.state === "dead" ? " — meurt." : u.stable ? " — stabilisé." : ` (${s.ok || 0} réussite${s.ok > 1 ? "s" : ""}, ${s.ko || 0} échec${s.ko > 1 ? "s" : ""})`}`,
      `${u.label} · death save: ${nat}${nat === 20 ? " — back up with 1 HP!" : u.state === "dead" ? " — dies." : u.stable ? " — stable." : ` (${s.ok || 0} success, ${s.ko || 0} fail)`}`);
    if (L.tour) L.tour.ds = { ...(L.tour.ds || {}), [u.id]: TR.key(L.tour) };
    shout(txt, nat, nat); note(txt); changed(false);
  };
  const _death = deathSave;
  deathSave = function (u, nat) {
    if (player()) { send({ k: "death", by: u.id, nat }); shout(T(`${u.label} · jet contre la mort : ${nat}`, `${u.label} · death save: ${nat}`), nat, nat); return; }
    oDeath(u, nat);
  };
  const dbox = document.createElement("div"); dbox.id = "deathbox"; dbox.hidden = true; document.body.append(dbox);
  const DSENT = {};
  function drawDeath() {
    const t = tour(), k = t && TR.key(t);
    const due = !t?.log?.length || TR.phase(t) !== "c" ? [] : L.items.filter(u => isUnit(u) && sideOf(u) === "hero" && u.state === "down" && !u.stable && t.ds?.[u.id] !== k && DSENT[u.id] !== k && (!player() || D().mineUnit?.(u)));
    if (!due.length) { dbox.hidden = true; dbox.innerHTML = ""; return; }
    const h = `<b>💀 ${T("Jets contre la mort", "Death saves")}</b><p>${T("Début du tour de la Compagnie : chaque Porteur Inconscient lance un d20. 10+ réussite, 20 : se relève avec 1 PV, 1 : deux échecs.", "Start of the Company's turn: each unconscious Bearer rolls a d20. 10+ succeeds, 20: back up with 1 HP, 1: two failures.")}</p>` +
      due.map(u => { const s = u.saves || { ok: 0, ko: 0 }; return `<div class="db-row"><span>${esc(u.label)} <small>${"●".repeat(s.ok)}${"○".repeat(3 - s.ok)} · <em>${"●".repeat(s.ko)}${"○".repeat(3 - s.ko)}</em></small></span><button data-dsave="${esc(u.id)}">🎲 d20</button></div>`; }).join("");
    if (dbox.innerHTML !== h) dbox.innerHTML = h;
    dbox.hidden = false;
  }
  dbox.addEventListener("click", e => {
    const b = e.target.closest("[data-dsave]"); if (!b) return;
    const u = byId(b.dataset.dsave); if (!u) return;
    b.disabled = true; DSENT[u.id] = TR.key(tour());
    rollSpec({ label: T("jet contre la mort", "death save"), who: u, groups: [{ sides: 20, n: 1, keep: null }], mod: 0, kind: "death" }).then(() => drawDeath());
  });

  // visee.js : la cible choisie sur la carte pour la prochaine attaque de ce pion
  const aimAt = (by, on, key) => { if (byId(by) && byId(on)) TGT = { by, on, key, ao: null }; };
  const etgtSet = (by, on) => { ETGT[by] = on; };
  /* ---------- les jets de chacun, vus par tous en temps réel : les mêmes dés 3D roulent sur chaque écran ----------
     Le lanceur tire ses nombres d'abord (rollSpec), les envoie, puis sa table lance des dés qui tombent dessus ; les autres
     tables rejouent un lancer qui tombe sur les mêmes faces. Un jet caché du MJ n'est pas partagé. */
  const DSEEN = new Set();
  const SIDES = new Set([4, 6, 8, 10, 12, 20]);
  function diceEntry(g, u) {
    const f = Array.isArray(g.f) ? g.f.slice(0, 12).map(Number) : [], v = Array.isArray(g.v) ? g.v.slice(0, 12).map(Number) : [];
    if (!f.length || f.length !== v.length || !f.every((s, i) => SIDES.has(s) && v[i] >= 1 && v[i] <= s)) return null;
    return { id: String(g.id || "").slice(0, 12) || Math.random().toString(36).slice(2, 9), by: u?.id || "", f, v, at: Date.now() };
  }
  function shareDice(spec, faces, vals) {
    if (!inCombat() || spec?.hidden || spec?.keep?.length) return;
    const u = spec?.who && isUnit(spec.who) ? spec.who : null;
    const e = { id: Math.random().toString(36).slice(2, 9), by: u?.id || "", f: faces.slice(0, 12), v: vals.slice(0, 12), at: Date.now() };
    DSEEN.add(e.id);
    if (player()) { if (u && D().mineUnit?.(u)) send({ k: "dice", by: u.id, f: e.f, v: e.v, id: e.id }); return; }
    if (L.tour) { L.tour.dice = [...(L.tour.dice || []), e].slice(-6); changed(false); }
  }
  // un jet d'un autre arrive : la table 3D le rejoue, si elle ne roule pas déjà les dés de cet écran
  function playDice() {
    for (const e of tour()?.dice || []) {
      if (DSEEN.has(e.id)) continue; DSEEN.add(e.id);
      if (Math.abs(Date.now() - e.at) > 8000 || typeof ROLLING !== "undefined" && ROLLING) continue;
      if (window.V3?.on && V3.roll) V3.roll(e.f, byId(e.by) || null, null, null, e.v).catch(() => {});
    }
  }

  window.LieuxCombat = { shareDice, aimAt, etgtSet, pendingDmg, begin, pop, autoTarget, note, target, judge, attacked, damaged, advice, canAct, rangeOf, defense, onGeste, moved, health, journal: () => JRN };
})();
