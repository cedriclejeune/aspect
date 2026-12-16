/* Porteurs · Bearers — plateau de dés 3D (onglet Combat d'une fiche)
   Jets d'attaque (arme, sort ou pouvoir), tests de caractéristique et dés libres.
   Règles suivies (3.1, 6.6) : d20 + modificateurs ; chaque avantage net ajoute un d20 et l'on garde le plus haut
   (désavantage : le plus bas) ; au plus 3 d20 pour une attaque, 2 pour un test. 20 naturel : l'attaque touche et
   les dés de dégâts sont lancés deux fois, modificateur ajouté une seule fois. 1 naturel : l'attaque échoue.
   Rendu : three.js (cdnjs). Physique maison : le lancer est simulé d'avance, puis rejoué image par image ;
   le résultat est tiré au hasard (crypto) et le dé est tourné, par une symétrie du solide, pour atterrir dessus.
   Sans WebGL ou sans réseau, le jet se fait quand même, sans dés 3D. */
"use strict";
const DiceUI = (() => {
  const L = (fr, en) => LANG === "en" ? en : fr;
  const THREE_URL = "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js";
  const roll1 = n => { const a = new Uint32Array(1); let x; do { crypto.getRandomValues(a); x = a[0]; } while (x >= Math.floor(4294967296 / n) * n); return 1 + (x % n); };
  const D20_ICON = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M12 2 21 7v10l-9 5-9-5V7z"/><path d="M12 2 7.5 9.5h9zM3 7l4.5 2.5L3 17M21 7l-4.5 2.5L21 17M7.5 9.5 12 22l4.5-12.5M7.5 9.5 3 17h18l-4.5-7.5"/></svg>`;

  /* ---------------- Options de jet tirées de la fiche ---------------- */
  function parseDice(s) {
    const m = String(s || "").match(/(\d+)\s*d\s*(\d+)(?:\s*([+\-−])\s*(\d+)(?!\s*d))?/i);
    return m ? { n: +m[1], f: +m[2], mod: m[3] ? (m[3] === "+" ? 1 : -1) * +m[4] : 0 } : null;
  }
  function options(p) {
    const t = totals(p), mod = { STR: t.STR, DEX: t.DEX, INT: t.INT, WIL: t.WIL }, out = [];
    (p.equip.main || []).forEach((v, i) => {
      const c = G.byId[cardId(v)]; if (!c || c.tk !== "Weapon") return;
      const ab = (c.abil?.length ? c.abil : ["STR"]).reduce((a, b) => mod[b] > mod[a] ? b : a);
      const vars = String(c.dmg || "").split("/").map(parseDice).filter(Boolean);
      out.push({ kind: "atk", key: `w${i}-${c.id}`, src: c.id, n: c.n, sub: symLabel(ab), abil: ab, base: num(c.hit), hit: num(c.hit) + mod[ab], dmg: vars, dmod: mod[ab], maxAdv: 2,
        twoH: /Deux mains|Two-Handed/i.test(c.kw || ""), brutal: /Brutale|Brutal/i.test(c.kw || ""), weapon: true, ranged: /Portée|Range/i.test(c.kw || ""), kw: c.kw || "" });
    });
    equipped(p).forEach(c => {
      if (!c.satk) return;
      const hit = mod[c.satk[0]] + c.satk[1];
      // une attaque de sort ou de pouvoir : « Attaque (de sort) contre la Défense de … : 1d10 Feu » ; Bénédiction ou Providence n'en sont pas
      const ATK = /(?:attaque|attack)[^.:]*?(?:contre|against)[^.:]*?D[ée]fense[^:]*:\s*(?:(\d+)\s*d\s*(\d+)(?:\s*\+\s*(\d+)(?!\s*d))?)?/i;
      const pw = (G.powers || []).filter(x => x.deck_id === c.id && ATK.test(x.text || ""));
      // la Défense visée par le sort : « Vise AGI » (FR) ou « Targets DEX » (EN) dans ses mots-clés, sinon dans son texte
      const defOf = x => { const k = String(x.kw || "").match(/(?:Vise|Targets)\s+(FOR|AGI|INT|VOL|STR|DEX|WIL)/) || String(x.text || "").match(/D[ée]fense (?:de |d')?(FOR|AGI|INT|VOL)|(STR|DEX|INT|WIL) Defense/);
        const a = k && (k[1] || k[2]); return a ? ({ FOR: "STR", AGI: "DEX", VOL: "WIL" }[a] || a) : ""; };
      if (!pw.length) out.push({ kind: "atk", key: `s-${c.id}`, src: c.id, n: c.n, sub: symLabel(c.satk[0]), abil: c.satk[0], base: c.satk[1], hit, dmg: [], dmod: 0, maxAdv: 2 });
      pw.forEach(x => { const m = x.text.match(ATK); out.push({ kind: "atk", key: `s-${c.id}-${x.pid}`, src: c.id, n: x.n, sub: c.n, abil: c.satk[0], base: c.satk[1], hit, dmg: m[1] ? [{ n: +m[1], f: +m[2] }] : [], dmod: m[3] ? +m[3] : 0, maxAdv: 2, kw: x.kw || "", def: defOf(x) }); });
    });
    // effets d'équipement et de Runes qui lancent des dés (Anneau d'étincelles : 2d6 Foudre ; récupérez 1d10 + 3 PV…)
    [G.byId[p.vocation], ...equipped(p)].forEach(c => {
      if (!c || c.tk === "Weapon" || c.satk || POWER_TYPES.includes(c.tk)) return;
      const m = String(c.text || "").match(/(?<![½\w])(\d+)\s*d\s*(\d+)(?:\s*\+\s*(\d+)(?!\s*d))?/i); if (!m) return;
      const heal = /PV|HP/.test(c.text.slice(m.index, m.index + 40));
      out.push({ kind: "eff", key: `e-${c.id}`, src: c.id, n: c.n, sub: c.type, hit: 0, dmg: [{ n: +m[1], f: +m[2] }], dmod: m[3] ? +m[3] : 0, heal, maxAdv: 0 });
    });
    ["STR", "DEX", "INT", "WIL"].forEach(k => out.push({ kind: "test", key: `t-${k}`, ab: k, n: L(`Test ${/^[AEIOU]/.test(symLabel(k)) ? "d'" : "de "}${symLabel(k)}`, `${k} check`), sub: "", hit: mod[k], dmg: [], maxAdv: 1 }));
    // sauvegardes : d20 + (Défense − 10), soit le modificateur et tous les bonus de Défense (armure, bouclier, matériel, Runes) ; un dé d'avantage au plus
    ["STR", "DEX", "INT", "WIL"].forEach(k => { const def = t[k + "d"], s = symLabel(k);
      out.push({ kind: "save", key: `v-${k}`, ab: k, n: L(`Sauvegarde ${/^[AEIOU]/.test(s) ? "d'" : "de "}${s}`, `${k} save`), sub: "", hit: def - 10, smod: mod[k], sbonus: def - 10 - mod[k], dmg: [], maxAdv: 1 }); });
    out.push({ kind: "free", key: "free", n: L("Dés libres", "Free dice"), sub: "", hit: 0, dmg: [], maxAdv: 0 });
    return out;
  }
  /* ---------------- Effets de cartes sur les jets (relances, minimum) ----------------
     Repérés par l'identifiant de carte, le même dans les deux langues. */
  const FX = {
    armesLourdes: "Q-I-10",   // Technique : dé de dégâts d'une arme à Deux mains sur 1 ou 2 → relancé une fois
    chance: "T-I-08",         // Trait, 1/C.R. : un 1 sur un d20 → relancé
    expertise: "T-I-10",      // Trait, 1/C.R. : test raté couvert par un Domaine → relancé
    litanie: "D-I-01",        // Litanie de l'acolyte : Altération du destin (Réplique, 1 Ardeur) → relancer une attaque ou un test
    filou: "L-11",            // Vocation : Coup sûr, un d20 sous 10 compte comme 10 (se faufiler, crocheter, poches, pièges)
    frappe: "L-03",           // Lame-mage, ½ FOR/C.R. : coup au corps à corps avec une arme → +INT dégâts
    colere: "L-08",           // Patriote, ½ VOL/C.R. : coup avec une arme → +½ FOR d6 dégâts Radiants
    visee: "Q-I-02",          // Technique, 2/C.R. : prochaine attaque à distance +2 au toucher
    pointFaible: "L-06",      // Sage, ½ VOL/L.R. : sort contre une seule créature → +½ INT au toucher (Défense la plus basse)
    tenacite: "T-I-05",       // Trait, 1/C.R. : test raté → +2
    anneau: "J-I-01"          // Bijou, 2/C.R. : touché par une attaque → +2 à la Défense visée
  };
  function has(p, id) { return p.vocation === id || equipped(p).some(c => c.id === id); }
  const cardName = id => (G.byId[id] || {}).n || id;
  // nom de l'habileté à utilisation limitée (« Frappe ensorcelée »), sinon le nom de la carte
  const abilName = id => { const c = G.byId[id]; return c ? (abilityName(c) === c.n ? cardName(id) : abilityName(c)) : cardName(id); };
  const twistPower = () => (G.powers || []).find(x => x.deck_id === FX.litanie && x.en === "Twist Fate");
  const used = id => { const u = usesOf(G.byId[id], totals(S.p)); return !!u && usedOf(S.p, id) >= u.max; };
  const spend = id => { S.p.uses = { ...(S.p.uses || {}) }; S.p.uses[id] = usedOf(S.p, id) + 1; S.dirty = true; if (typeof saveSoon === "function") saveSoon(S.sheet, 300); };
  const left = id => { const u = usesOf(G.byId[id], totals(S.p)); return u ? Math.max(0, u.max - usedOf(S.p, id)) : 0; };
  const leftTxt = id => { const u = usesOf(G.byId[id], totals(S.p)); return u ? L(`reste ${left(id)}/${u.max}`, `${left(id)}/${u.max} left`) : ""; };
  const half = k => Math.floor(totals(S.p)[k] / 2);
  // options à utilisation limitée proposées pour ce jet (cochées par le joueur, une utilisation est cochée au lancer)
  function limitedOpts(o) {
    const out = [], t = totals(S.p);
    if (o.kind === "atk" && S.next !== "dmg") {
      if (o.weapon && o.ranged && has(S.p, FX.visee)) out.push({ k: "visee", id: FX.visee, t: L("+2 au toucher", "+2 to hit") });
      if (!o.weapon && has(S.p, FX.pointFaible) && half("INT") > 0) out.push({ k: "pointFaible", id: FX.pointFaible, t: L(`+${half("INT")} au toucher, vise sa Défense la plus basse`, `+${half("INT")} to hit, targets its lowest Defense`) });
    }
    if (o.kind === "atk" && S.next === "dmg" && o.weapon) {
      if (!o.ranged && has(S.p, FX.frappe) && t.INT > 0) out.push({ k: "frappe", id: FX.frappe, t: L(`+${t.INT} dégâts (INT)`, `+${t.INT} damage (INT)`) });
      if (has(S.p, FX.colere) && half("STR") > 0) out.push({ k: "colere", id: FX.colere, t: L(`+${half("STR")}d6 dégâts Radiants`, `+${half("STR")}d6 Radiant damage`) });
    }
    return out.filter(x => left(x.id) > 0 || S.use[x.k]);
  }
  function ardeurLeft() { const t = totals(S.p); return pools(S.p, t).ardeur - num(S.p.ardeur.depense); }
  function critMult(o) { return o.brutal ? 3 : 2; }

  /* ---------------- Actions de chaque caractéristique (tableau « Usages et tests » des règles) ----------------
     Chaque action a son nom et les mots qui la désignent dans le texte des cartes, en français et en anglais. */
  const ACTIONS = {
    STR: [["climb", "Grimper", "Climb", ["grimper"], ["climb"]], ["jump", "Sauter", "Jump", ["sauter"], ["jump"]], ["swim", "Nager", "Swim", ["nager"], ["swim"]],
      ["lift", "Soulever", "Lift", ["soulever"], ["lift"]], ["break", "Briser", "Break", ["briser"], ["break"]], ["grapple", "Empoigner", "Grapple", ["empoigner"], ["grapple"]],
      ["endure", "Endurer la douleur", "Endure pain", ["endurer"], ["endure"]], ["march", "Marcher longtemps", "March", ["marcher longtemps"], ["march"]], ["breath", "Retenir son souffle", "Hold breath", ["retenir son souffle"], ["hold breath"]]],
    DEX: [["sneak", "Se faufiler", "Sneak", ["se faufiler"], ["sneak"]], ["hide", "Se cacher", "Hide", ["se cacher"], ["hide"]], ["balance", "Garder l'équilibre", "Balance", ["garder l'équilibre"], ["balance"]],
      ["tumble", "Faire des acrobaties", "Tumble", ["acrobaties"], ["tumble"]], ["locks", "Crocheter les serrures", "Pick locks", ["crocheter les serrures"], ["pick locks"]],
      ["pockets", "Faire les poches", "Pick pockets", ["faire les poches"], ["pick pockets"]], ["traps", "Désamorcer les pièges", "Disarm traps", ["désamorcer les pièges"], ["disarm traps"]],
      ["bonds", "Se libérer de liens", "Escape bonds", ["se libérer de liens"], ["escape bonds"]]],
    INT: [["notice", "Remarquer", "Notice", ["remarquer"], ["notice"]], ["search", "Fouiller", "Search", ["fouiller"], ["search"]], ["intent", "Deviner les intentions", "Read intentions", ["deviner les intentions"], ["read intentions"]],
      ["lore", "Se souvenir de connaissances", "Recall lore", ["se souvenir de connaissances"], ["recall lore"]], ["track", "Pister", "Track", ["pister"], ["track"]],
      ["navigate", "S'orienter", "Navigate", ["s'orienter"], ["navigate"]], ["wounds", "Soigner les blessures", "Treat wounds", ["soigner les blessures"], ["treat wounds"]],
      ["spot", "Repérer les pièges", "Spot traps", ["repérer les pièges"], ["spot traps"]]],
    WIL: [["persuade", "Persuader", "Persuade", ["persuader"], ["persuade"]], ["deceive", "Tromper", "Deceive", ["tromper"], ["deceive"]], ["perform", "Se produire", "Perform", ["se produire"], ["perform"]],
      ["intimidate", "Intimider", "Intimidate", ["intimider"], ["intimidate"]], ["animals", "Dresser les animaux", "Handle animals", ["dresser les animaux"], ["handle animals"]],
      ["firm", "Tenir bon", "Stand firm", ["tenir bon"], ["stand firm"]], ["haggle", "Marchander", "Haggle", ["marchander"], ["haggle"]], ["rumors", "Recueillir des rumeurs", "Gather rumors", ["recueillir des rumeurs"], ["gather rumors"]]]
  };
  // ce que chaque Défense arrête (même tableau des règles) : la « menace » d'une sauvegarde
  const THREATS = {
    STR: [["weapons", "Une arme", "A weapon", ["armes"], ["weapons"]], ["poison", "Le poison", "Poison", ["poison"], ["poison"]], ["disease", "La maladie", "Disease", ["maladie"], ["disease"]],
      ["pushed", "Être poussé", "Being pushed", ["poussé", "bousculer"], ["pushed", "shove"]], ["grappled", "Être empoigné", "Being grappled", ["empoigné", "empoigner"], ["grappled", "grapple"]]],
    DEX: [["weapons", "Une arme", "A weapon", ["armes"], ["weapons"]], ["explosions", "Une explosion", "An explosion", ["explosion"], ["explosion"]], ["traps", "Un piège", "A trap", ["piège"], ["trap"]],
      ["breath", "Un souffle", "A breath weapon", ["souffle"], ["breath"]], ["area", "Un effet de zone", "An area effect", ["effets de zone", "effet de zone"], ["area effect"]]],
    INT: [["illusions", "Une illusion", "An illusion", ["illusion"], ["illusion"]], ["confusion", "La confusion", "Confusion", ["confusion"], ["confusion"]], ["madness", "La folie", "Madness", ["folie"], ["madness"]]],
    WIL: [["charm", "Le charme", "Charm", ["charme"], ["charm"]], ["fear", "La peur", "Fear", ["peur"], ["fear"]], ["mind", "Le contrôle mental", "Mind control", ["contrôle mental"], ["mind control"]],
      ["possession", "La possession", "Possession", ["possession"], ["possession"]], ["banish", "Le bannissement", "Banishment", ["bannissement"], ["banishment"]],
      ["curse", "Une malédiction", "A curse", ["malédiction"], ["curse"]], ["polymorph", "La métamorphose", "Polymorph", ["métamorphose"], ["polymorph"]]]
  };
  const AB_FR = { FOR: "STR", AGI: "DEX", INT: "INT", VOL: "WIL", STR: "STR", DEX: "DEX", WIL: "WIL" };
  const actList = o => (o.kind === "save" ? THREATS : ACTIONS)[o.ab] || [];
  const actOf = o => S.action && actList(o).find(a => a[0] === S.action);
  const actName = a => L(a[1], a[2]);
  const lc = s => String(s || "").toLowerCase().replace(/’/g, "'");
  const mentions = (list, a) => (LANG === "en" ? a[4] : a[3]).some(w => lc(list).includes(w));
  const signed = s => +String(s).replace(/[−–]/g, "-").replace(/\s/g, "");
  // bonus et malus des cartes (Vocation, matériel et Runes équipés, Blessures) pour ce test ou cette sauvegarde
  function actBonus(o) {
    const out = { sum: 0, parts: [], reliable: false };
    if (o.kind !== "test" && o.kind !== "save") return out;
    const a = actOf(o), t = totals(S.p), mod = { STR: t.STR, DEX: t.DEX, INT: t.INT, WIL: t.WIL };
    const cards = [G.byId[S.p.vocation], ...equipped(S.p), ...(S.p.blessures || []).map(id => G.cards.find(c => (c.id || c.n) === id))].filter(Boolean);
    const add = (c, v) => { if (!v) return; out.sum += v; out.parts.push({ n: c.n, v }); };
    for (const c of cards) {
      const tx = String(c.text || "");
      if (o.kind === "test") {
        // « −2 aux tests de VOL » : tous les tests de cette caractéristique
        for (const m of tx.matchAll(/([+−–-]\s?\d+) aux tests d(?:e |')(FOR|AGI|INT|VOL)\b|([+−–-]\s?\d+) on (STR|DEX|INT|WIL) checks/g)) if (AB_FR[m[2] || m[4]] === o.ab) add(c, signed(m[1] || m[3]));
        if (!a) continue;
        // « +2 aux tests pour grimper, endurer… »
        for (const m of tx.matchAll(/([+−–-]\s?\d+) (?:aux tests pour|on checks to) ([^.:]+)/g)) if (mentions(m[2], a)) add(c, signed(m[1]));
        // Vocation : « vos tests pour se faufiler… ajoutent l'AGI et l'INT » (les deux modificateurs)
        const v = tx.match(/vos tests pour ([^.]+?) ajoutent l[a']\s?(FOR|AGI|INT|VOL) et l[a']\s?(FOR|AGI|INT|VOL)|[Yy]our checks to ([^.]+?) add both (STR|DEX|INT|WIL) and (STR|DEX|INT|WIL)/);
        if (v && mentions(v[1] || v[4], a)) { const k1 = AB_FR[v[2] || v[5]], k2 = AB_FR[v[3] || v[6]]; add(c, mod[k1] + mod[k2] - mod[o.ab]); }
        // Filou : Coup sûr
        if (c.id === FX.filou && mentions(tx.split(/un d20|a d20/)[0], a)) out.reliable = true;
      } else if (a) {
        // « +2 à la Défense de FOR contre le poison et la maladie »
        for (const m of tx.matchAll(/([+−–-]\s?\d+) à la Défense d(?:e |')(FOR|AGI|INT|VOL) contre ([^.]+)|([+−–-]\s?\d+) (STR|DEX|INT|WIL) Defense against ([^.]+)/g))
          if (AB_FR[m[2] || m[5]] === o.ab && mentions(m[3] || m[6], a)) add(c, signed(m[1] || m[4]));
      }
    }
    return out;
  }
  const partsTxt = b => b.parts.map(x => `${x.n} ${x.v > 0 ? "+" : "−"}${Math.abs(x.v)}`).join(" · ");
  const sgn = n => (n >= 0 ? "+ " : "− ") + Math.abs(n);
  const diceTxt = list => { const c = {}; list.forEach(f => c[f] = (c[f] || 0) + 1); return Object.keys(c).sort((a, b) => b - a).map(f => `${c[f]}d${f}`).join(" + "); };

  /* ---------------- État ---------------- */
  let S = null;      // jet en cours : fiche, options, choix, phase
  let R = null;      // rendu 3D
  let A = null;      // audio
  const cur = () => S.opts.find(o => o.key === S.sel) || S.opts[0];
  function dmgDice(o) {
    const v = o.dmg[Math.min(S.hands, o.dmg.length - 1)]; if (!v) return [];
    const m = S.crit ? critMult(o) : 1, extra = o.kind === "atk" && S.use && S.use.colere ? half("STR") : 0;   // Juste colère : +½ FOR d6
    return [...Array.from({ length: v.n * m }, () => v.f), ...Array.from({ length: extra * m }, () => 6)];
  }
  function stepDice() {
    const o = cur();
    if (o.kind === "free") return S.free.slice();
    if (o.kind === "eff") return dmgDice(o);
    if (S.next === "dmg") return dmgDice(o);
    return Array.from({ length: 1 + Math.abs(S.adv) }, () => 20);
  }

  /* ---------------- Interface ---------------- */
  function open(sheet, pre, opt = {}) {
    close();
    const p = sheet.p, opts = options(p);
    const first = opts.find(o => o.key === pre) || opts.find(o => o.src && o.src === pre) || opts.find(o => o.kind === "atk") || opts[0];
    S = { sheet, p, consume: opt.consume || null, auto: !!opt.auto, action: null, use: {}, dirty: false, reliable: false, opts, sel: first.key, adv: 0, bonus: opt.bonus || 0, hands: 0, free: opt.free && opt.free.length ? opt.free.slice() : [20], next: "atk", crit: false, phase: "ready", log: [], dice: [] };
    const el = document.createElement("div");
    el.id = "dice"; el.className = "dice"; el.setAttribute("data-noi18n", ""); el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-label", L("Lancer les dés", "Roll dice"));
    el.innerHTML = `<div class="dice-in">
      <div class="dice-head"><span class="d-ico">${D20_ICON}</span><b>${L("Lancer les dés", "Roll dice")}</b><span class="dice-who">${esc(p.nom)}</span>
        <button class="icon-btn" id="dSound" aria-label="${L("Sons des dés", "Dice sounds")}"></button><button class="icon-btn" id="dClose" aria-label="${L("Fermer", "Close")}">✕</button></div>
      <div class="dpick-wrap" id="dPickW"><button class="dpick-arr prev" id="dPrev" aria-label="${L("Options précédentes", "Previous options")}" hidden>‹</button><div class="chips dice-pick" id="dPick"></div><button class="dpick-arr next" id="dNext" aria-label="${L("Options suivantes", "Next options")}" hidden>›</button></div>
      <div class="dice-opts" id="dOpts"></div>
      <div class="dice-spec" id="dSpec" hidden></div>
      <div class="dice-rr" id="dRR"></div>
      <div class="dice-tray" id="dTray"><canvas id="dCv"></canvas><div class="dice-bar" id="dBar" aria-live="polite"></div>
        <p class="dice-hint" id="dHint"></p><div class="dice-fly" id="dFly"></div></div>
      <div class="dice-foot"><button class="btn ghost dice-setb" id="dSet" aria-haspopup="true" aria-expanded="false"></button><button class="btn dice-roll" id="dRoll"></button><button class="btn ghost" id="dAlt" hidden></button><button class="btn ghost dice-quit" id="dQuit">✕ ${L("Fermer", "Close")}</button>
        <div class="dice-sets" id="dSets" role="menu" hidden></div></div>
      <ol class="dice-log" id="dLog"></ol></div>`;
    document.body.appendChild(el); document.body.classList.add("dice-open");
    requestAnimationFrame(() => el.classList.add("on"));
    S.el = el;
    $("#dClose", el).addEventListener("click", close);
    $("#dQuit", el).addEventListener("click", close);
    $("#dSet", el).addEventListener("click", e => { e.stopPropagation(); toggleSets(); });
    $("#dSets", el).addEventListener("click", e => { const b = e.target.closest("[data-set]"); if (b) { e.stopPropagation(); audioInit(); chooseSet(b.dataset.set); } });
    el.addEventListener("pointerdown", e => { if (!e.target.closest("#dSets, #dSet")) toggleSets(false); });
    $("#dSound", el).addEventListener("click", () => { Reglages.sons = !sonsOn(); saveReglages(); paintSound(); });
    $("#dRoll", el).addEventListener("click", () => { audioInit(); if (S.phase === "rolling") return; throwDice(null); });
    $("#dAlt", el).addEventListener("click", () => { audioInit(); if (S.phase === "rolling") return; S.next = "atk"; S.crit = false; throwDice(null); });
    $("#dPick", el).addEventListener("click", e => { const b = e.target.closest("[data-opt]"); if (!b || S.phase === "rolling") return; S.sel = b.dataset.opt; S.action = null; S.use = {}; S.adv = Math.max(-cur().maxAdv, Math.min(cur().maxAdv, S.adv)); S.hands = 0; resetStep(); paintPick(); });
    $("#dOpts", el).addEventListener("click", onOpts);
    $("#dSpec", el).addEventListener("click", onOpts);
    // flèches : trois options de plus à chaque clic ; le glissement au doigt reste possible
    const pick = $("#dPick", el), arrows = () => { const m = pick.scrollWidth - pick.clientWidth; $("#dPrev", el).hidden = pick.scrollLeft <= 2; $("#dNext", el).hidden = pick.scrollLeft >= m - 2; $("#dPickW", el).classList.toggle("more-l", pick.scrollLeft > 2); $("#dPickW", el).classList.toggle("more-r", pick.scrollLeft < m - 2); };
    const step = dir => {
      const cs = [...pick.children], L0 = pick.scrollLeft, R0 = L0 + pick.clientWidth, pad = 34; let to;
      if (dir > 0) { const i = cs.findIndex(c => c.offsetLeft + c.offsetWidth > R0 - pad + 1); if (i < 0) return; const c = cs[Math.min(i + 2, cs.length - 1)]; to = c.offsetLeft + c.offsetWidth - pick.clientWidth + pad; }
      else { let i = -1; cs.forEach((c, k) => { if (c.offsetLeft < L0 + pad - 1) i = k; }); if (i < 0) return; to = cs[Math.max(i - 2, 0)].offsetLeft - pad; }
      pick.scrollTo({ left: Math.max(0, to), behavior: "smooth" });
    };
    $("#dPrev", el).addEventListener("click", () => step(-1)); $("#dNext", el).addEventListener("click", () => step(1));
    pick.addEventListener("scroll", arrows, { passive: true }); new ResizeObserver(arrows).observe(pick); S.arrows = arrows;
    pick.addEventListener("wheel", e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && pick.scrollWidth > pick.clientWidth) { e.preventDefault(); pick.scrollLeft += e.deltaY; } }, { passive: false });
    $("#dRR", el).addEventListener("click", e => { const b = e.target.closest("[data-rr]"); if (b && !b.disabled) manualReroll(b.dataset.rr); });
    document.addEventListener("keydown", onKey);
    paintSound(); paintSetBtn(); paintPick();
    const sel = $(`[data-opt="${CSS.escape(S.sel)}"]`, el); if (sel) sel.scrollIntoView({ inline: "center", block: "nearest" });
    requestAnimationFrame(() => S && S.arrows && S.arrows());
    startGL();
  }
  function close() {
    if (!S) return;
    document.removeEventListener("keydown", onKey);
    stopGL();
    S.el.remove(); document.body.classList.remove("dice-open");
    const dirty = S.dirty; S = null;
    if (dirty && typeof route === "function") route();   // Ardeur dépensée : la fiche se redessine
  }
  const onKey = e => { if (e.key === "Escape") close(); };
  const sonsOn = () => Reglages.sons !== false;
  function paintSound() { const b = $("#dSound", S.el); b.textContent = sonsOn() ? "🔊" : "🔇"; b.setAttribute("aria-pressed", sonsOn()); }
  function paintSetBtn() { const s = curSet(), b = $("#dSet", S.el); b.innerHTML = `<i class="dsw" style="background:${s.sw}"></i><span>${L("Dés", "Dice")}</span>`; b.title = L(`Jeu de dés : ${s.n[0]}`, `Dice set: ${s.n[1]}`); }
  function toggleSets(on) {
    const p = $("#dSets", S.el), b = $("#dSet", S.el); on = on == null ? p.hidden : on;
    if (on) p.innerHTML = `<b class="dsets-h">${L("Choisir ses dés", "Choose your dice")}</b>` + SETS.map(s => `<button role="menuitemradio" aria-checked="${s === curSet()}" class="dset${s === curSet() ? " on" : ""}" data-set="${s.id}"><i class="dsw" style="background:${s.sw}"></i><span><b>${L(s.n[0], s.n[1])}</b><small>${L(s.s[0], s.s[1])}</small></span></button>`).join("");
    p.hidden = !on; b.setAttribute("aria-expanded", on);
  }
  function chooseSet(id) {
    Reglages.des = id; saveReglages(); paintSetBtn(); toggleSets(true);
    const set = curSet();
    if (R) {
      R.fx.prev = [];
      R.dice.forEach(d => { if (d.dim) d.mesh.material.forEach(m => m.dispose()); d.dim = false; d.mesh.material = matsFor(d.f); emit("s", 18, d.pos, set.trail || set.hit, { sp: 2.5, up: 2.5, life: 0.6, grav: 3, drag: 2, spread: d.r }); });
    }
    if (A) { A.last = 0; clack(14, set); setTimeout(() => { if (A) { A.last = 0; clack(8, set); } }, 140); }
  }
  function paintPick() {
    const chip = o => `<button class="chip${o.key === S.sel ? " on" : ""}" data-opt="${esc(o.key)}" aria-pressed="${o.key === S.sel}"><b>${esc(o.n)}</b>${o.kind === "free" ? "" : `<small>${o.kind === "eff" ? "" : `${o.kind === "atk" ? L("toucher ", "hit ") : ""}${o.hit >= 0 ? "+" : "−"}${Math.abs(o.hit)}`}${o.dmg.length ? (o.kind === "eff" ? "" : " · ") + o.dmg.map(d => `${d.n}d${d.f}`).join("/") + (o.dmod ? (o.dmod > 0 ? "+" : "−") + Math.abs(o.dmod) : "") : ""}</small>`}</button>`;
    $("#dPick", S.el).innerHTML = S.opts.map(chip).join("");
    paintOpts(); paintBar(); paintFoot();
  }
  function paintOpts() {
    const o = cur(); let h = "";
    if (o.kind === "test" || o.kind === "save") {
      const list = actList(o);
      h += `<div class="dice-acts"><span class="da-h">${o.kind === "save" ? L("Contre quoi ?", "Against what?") : L("Quelle action ?", "Which action?")}</span>${list.map(a => `<button class="dact${S.action === a[0] ? " on" : ""}" data-act="${a[0]}">${esc(actName(a))}</button>`).join("")}<button class="dact${S.action === "*" ? " on" : ""}" data-act="*">${o.kind === "save" ? L("Autre", "Other") : L("Autre test", "Other check")}</button></div>`;
    }
    if (o.kind === "free") {
      h += `<div class="dice-free">${[4, 6, 8, 10, 12, 20].map(f => `<button class="dfree" data-addf="${f}">d${f}</button>`).join("")}<button class="icon-btn" data-clearf>${L("Effacer", "Clear")}</button></div>`;
    } else if (o.maxAdv) {
      const lbl = S.adv === 0 ? L("Normal · 1 d20", "Normal · 1 d20") : S.adv > 0 ? L(`Avantage · ${1 + S.adv} d20, le plus haut`, `Advantage · ${1 + S.adv} d20, keep highest`) : L(`Désavantage · ${1 - S.adv} d20, le plus bas`, `Disadvantage · ${1 - S.adv} d20, keep lowest`);
      h += `<div class="dice-adv ${S.adv > 0 ? "adv" : S.adv < 0 ? "dis" : ""}"><button data-adv="-1" aria-label="${L("Vers le désavantage", "Toward disadvantage")}"${S.adv <= -o.maxAdv ? " disabled" : ""}>−</button><span>${lbl}</span><button data-adv="1" aria-label="${L("Vers l'avantage", "Toward advantage")}"${S.adv >= o.maxAdv ? " disabled" : ""}>+</button></div>`;
    }
    if (o.dmg.length > 1) h += `<div class="seg dice-hands">${o.dmg.map((d, i) => `<button data-hands="${i}" aria-pressed="${S.hands === i}">${i ? L("Deux mains", "Two hands") : L("Une main", "One hand")} · ${d.n}d${d.f}</button>`).join("")}</div>`;
    const fx = [];
    if (o.kind === "atk" && o.twoH && o.dmg.length && has(S.p, FX.armesLourdes)) fx.push(`<span class="dfx on">${esc(cardName(FX.armesLourdes))} · ${L("dégâts : 1 et 2 relancés une fois", "damage: 1s and 2s rerolled once")}</span>`);
    if (o.kind === "atk" && o.brutal) fx.push(`<span class="dfx on">${L("Brutale · critique : dégâts lancés trois fois", "Brutal · critical: damage rolled three times")}</span>`);
    if (o.kind === "test" && has(S.p, FX.filou)) fx.push(`<button class="dfx dtog" data-reliable aria-pressed="${S.reliable}">${L("Coup sûr", "Reliable")} · ${L("se faufiler, crocheter, poches, pièges : un d20 sous 10 compte 10", "sneak, locks, pockets, traps: a d20 under 10 counts as 10")}</button>`);
    if (o.kind !== "free" && has(S.p, FX.chance)) fx.push(`<span class="dfx${used(FX.chance) ? " off" : ""}">${esc(cardName(FX.chance))} · ${used(FX.chance) ? L("utilisée, revient au repos court", "used, back on a short rest") : L("un 1 sur le d20 peut être relancé (1/C.R.)", "a 1 on the d20 can be rerolled (1/S.R.)")}</span>`);
    // habiletés à utilisation limitée : un grand bandeau au-dessus du plateau, bien visible
    const spec = $("#dSpec", S.el), lims = limitedOpts(o);
    if (spec) {
      spec.hidden = !lims.length;
      spec.innerHTML = lims.length ? `<span class="spec-h">${L("Habiletés spéciales", "Special abilities")}</span>` + lims.map(x => `<button class="spec-b${S.use[x.k] ? " on" : ""}" data-uselim="${x.k}" aria-pressed="${!!S.use[x.k]}"><i class="spec-box">${S.use[x.k] ? "✓" : ""}</i><span><b>${esc(abilName(x.id))}</b><small>${esc(x.t)}</small></span><em>${leftTxt(x.id)}</em></button>`).join("") : "";
    }
    if (o.kind === "eff" && o.src) { const u = usesOf(G.byId[o.src], totals(S.p)); if (u) fx.push(`<span class="dfx${left(o.src) ? " on" : " off"}">${esc(cardName(o.src))} · ${left(o.src) ? L(`une utilisation sera cochée (${leftTxt(o.src)})`, `one use will be ticked (${leftTxt(o.src)})`) : L("plus d'utilisation (revient au repos)", "no uses left (back on a rest)")}</span>`); }
    if (fx.length) h += `<div class="dice-fx">${fx.join("")}</div>`;
    h += `<div class="dice-bonus"><span>${o.kind === "free" ? L("Modificateur", "Modifier") : L("Bonus ou malus", "Bonus or penalty")}</span><button data-bonus="-1" aria-label="−1">−</button><b>${S.bonus >= 0 ? "+" : "−"}${Math.abs(S.bonus)}</b><button data-bonus="1" aria-label="+1">+</button>${o.kind !== "free" ? `<button class="icon-btn" data-bonus="aide">${L("Aide +3", "Help +3")}</button>` : ""}</div>`;
    $("#dOpts", S.el).innerHTML = h;
  }
  function onOpts(e) {
    if (S.phase === "rolling") return;
    const b = e.target.closest("button"); if (!b) return;
    const o = cur();
    if (b.dataset.act) {   // choisir l'action lance le dé, avec ses bonus et malus
      S.action = b.dataset.act; const ab = actBonus(o); S.reliable = ab.reliable || (S.reliable && b.dataset.act === "*");
      S.next = "atk"; S.crit = false; paintOpts(); paintBar(); paintFoot();
      if (S.phase !== "rolling") { if (R || S.noGL) { audioInit(); throwDice(null); } else S.auto = true; }
      return;
    }
    if (b.dataset.adv) { S.adv = Math.max(-o.maxAdv, Math.min(o.maxAdv, S.adv + +b.dataset.adv)); resetStep(); }
    else if (b.dataset.hands) { S.hands = +b.dataset.hands; if (S.next === "dmg") prepare(); }
    else if (b.dataset.bonus) { if (b.dataset.bonus === "aide") S.aide = (S.aide || 0) + 1; S.bonus = b.dataset.bonus === "aide" ? S.bonus + 3 : S.bonus + +b.dataset.bonus; S.bonus = Math.max(-20, Math.min(20, S.bonus)); }
    else if ("reliable" in b.dataset) { S.reliable = !S.reliable; }
    else if (b.dataset.uselim) { const k = b.dataset.uselim; S.use = { ...S.use, [k]: !S.use[k] }; if (k === "colere" && S.next === "dmg") prepare(); }
    else if (b.dataset.addf) { if (S.free.length < 10) S.free.push(+b.dataset.addf); prepare(); }
    else if ("clearf" in b.dataset) { S.free = []; prepare(); }
    paintOpts(); paintBar(); paintFoot();
  }
  function resetStep() { S.next = "atk"; S.crit = false; prepare(); paintBar(); paintFoot(); }
  const limHit = o => o.kind !== "atk" ? 0 : (S.use.visee ? 2 : 0) + (S.use.pointFaible ? half("INT") : 0);
  const limDmg = o => o.kind === "atk" && S.use.frappe ? totals(S.p).INT : 0;
  /* ---------------- D'où vient le modificateur d'un jet ----------------
     Chaque source et sa valeur : Vocation, matériel et Runes, Blessures, ajustement manuel (totalsWhy de fiches.js), toucher de l'arme,
     bonus des cartes pour l'action choisie, habiletés cochées, bonus ou malus réglé à la main. Affiché au survol du +2 (fiches.js, why). */
  const WHY = new Map(); let whyN = 0;
  function whyReg(d) { const id = String(++whyN); WHY.set(id, d); if (WHY.size > 60) WHY.delete(WHY.keys().next().value); return `roll:${id}`; }
  const statRows = (k, tag) => totalsWhy(S.p, k).map(([n, src, v]) => [n, [src, tag].filter(Boolean).join(" · "), v]);
  // habiletés à utilisation limitée qui changent le modificateur (cochées pour ce jet)
  function limRows(o, step) {
    const r = [];
    if (o.kind !== "atk") return r;
    if (step === "atk") { if (S.use.visee) r.push([abilName(FX.visee), cardName(FX.visee), 2]); if (S.use.pointFaible) r.push([abilName(FX.pointFaible), cardName(FX.pointFaible), half("INT")]); }
    if (step === "dmg" && S.use.frappe) r.push([abilName(FX.frappe), `${cardName(FX.frappe)} · INT`, totals(S.p).INT]);
    return r;
  }
  function bonusRow() { return [L("Bonus ou malus", "Bonus or penalty"), S.aide ? L("réglé avant le jet, avec Aide +3", "set before the roll, with Help +3") : L("réglé avant le jet", "set before the roll"), S.bonus]; }
  // lim : lignes des habiletés cochées (au lancer) ; flat : +2 ajoutés après le jet (Ténacité, Anneau)
  function modRows(o, step, lim, flat) {
    const rows = [], push = r => rows.push(r), fix = (want, from) => { const s = rows.slice(from).reduce((a, r) => a + r[2], 0); if (s !== want) push([L("Autre", "Other"), "", want - s]); };
    if (step === "atk") {
      if (o.kind === "atk") {
        const c = G.byId[o.src];
        push([c ? c.n : o.n, o.weapon ? L("toucher de l'arme", "weapon to-hit") : L("bonus d'attaque de la carte", "card attack bonus"), num(o.base)]);
        if (o.abil) statRows(o.abil, symLabel(o.abil)).forEach(push);
      } else if (o.kind === "test") statRows(o.ab, symLabel(o.ab)).forEach(push);
      else if (o.kind === "save") {
        // sauvegarde : Défense − 10 ; la Défense imprimée sur la Vocation vaut 10 + son modificateur
        const r = statRows(o.ab + "d", L(`Défense ${/^[AEIOU]/.test(symLabel(o.ab)) ? "d'" : "de "}${symLabel(o.ab)}`, `${symLabel(o.ab)} Defense`)), v = r.find(x => x[1].startsWith("Vocation"));
        if (v) v[2] -= 10; else r.push([L("Défense de base", "Base Defense"), "", -10]);
        r.forEach(push);
      }
      fix(o.hit, 0);
      const ab = actBonus(o), a = actOf(o); ab.parts.forEach(x => push([x.n, a ? actName(a) : "", x.v]));
      (lim || limRows(o, step)).forEach(push); (flat || []).forEach(push);
      push(bonusRow());
    } else if (step === "dmg") {
      if (o.weapon && o.abil) { statRows(o.abil, symLabel(o.abil)).forEach(push); fix(o.dmod, 0); } else push([o.n, L("imprimé sur la carte", "printed on the card"), o.dmod]);
      (lim || limRows(o, step)).forEach(push);
    } else if (step === "eff") { push([o.n, L("imprimé sur la carte", "printed on the card"), o.dmod]); push(bonusRow()); }
    else push(bonusRow());
    return rows.filter(r => r[2]);
  }
  // inscrit le détail ; rend l'attribut data-why à poser sur le chiffre (vide s'il n'y a rien à expliquer)
  function whyAttr(o, step, lim, flat, eye) {
    const rows = modRows(o, step, lim, flat); if (!rows.length) return "";
    return ` data-why="${whyReg({ eye, rows })}"`;
  }
  function kindLabel(o) {
    if (o.kind === "atk") return L("jet d'attaque", "attack roll");
    if (o.kind === "save") return `${symLabel(o.ab)} ${o.smod >= 0 ? "+" : "−"}${Math.abs(o.smod)} · ${L("bonus de Défense", "Defense bonus")} ${o.sbonus >= 0 ? "+" : "−"}${Math.abs(o.sbonus)}`;
    return "";   // un test : son nom suffit (« Test de FOR »)
  }
  const withKind = o => { const k = kindLabel(o); return k ? `${o.n} · ${k}` : o.n; };
  function preview() {
    const o = cur();
    if (o.kind === "free") return { label: L("Dés libres", "Free dice"), f: S.free.length ? `${diceTxt(S.free)}${S.bonus ? " " + sgn(S.bonus) : ""}` : L("Choisissez des dés ci-dessus", "Pick dice above") };
    if (o.kind === "eff") { const d = dmgDice(o), m = o.dmod + S.bonus; return { label: `${o.n} · ${o.heal ? L("soins", "healing") : L("dégâts", "damage")}`, f: `${diceTxt(d)}${m ? " " + sgn(m) : ""}` }; }
    if (S.next === "dmg") { const d = dmgDice(o), dm = o.dmod + limDmg(o); return { label: `${o.n} · ${L("dégâts", "damage")}${S.crit ? L(` · critique ×${critMult(o)}`, ` · critical ×${critMult(o)}`) : ""}`, f: `${diceTxt(d)}${dm ? " " + sgn(dm) : ""}` }; }
    const ab = actBonus(o), a = actOf(o), mod = o.hit + S.bonus + ab.sum + limHit(o);
    if ((o.kind === "test" || o.kind === "save") && !S.action) return { label: `${withKind(o)}`, f: o.kind === "save" ? L("Choisissez contre quoi ci-dessus", "Pick what it's against above") : L("Choisissez une action ci-dessus, ou lancez sans action", "Pick an action above, or roll without one") };
    return { label: `${a ? actName(a) + " · " : ""}${withKind(o)}${ab.parts.length ? " · " + partsTxt(ab) : ""}`, f: `${S.adv ? `${1 + Math.abs(S.adv)} d20 (${S.adv > 0 ? L("le plus haut", "highest") : L("le plus bas", "lowest")})` : "d20"} ${sgn(mod)}` };
  }
  function paintBar() {
    const pv = preview(), o = cur(), step = o.kind === "free" ? "free" : o.kind === "eff" ? "eff" : S.next;
    const w = whyAttr(o, step, null, null, pv.label), wait = (o.kind === "test" || o.kind === "save") && !S.action && step === "atk";
    $("#dBar", S.el).innerHTML = `<div class="db-label"${w}>${esc(pv.label)}</div><div class="db-line db-prev"><span${wait ? "" : w}>${esc(pv.f)}</span></div>`;
  }
  function paintFoot() {
    const o = cur(), roll = $("#dRoll", S.el), alt = $("#dAlt", S.el);
    // un test ou une sauvegarde sans action choisie : le bouton le dit, en plus discret
    const waitAct = S.next !== "dmg" && (o.kind === "test" || o.kind === "save") && !S.action && actList(o).length > 0;
    roll.innerHTML = `${D20_ICON}<span>${S.next === "dmg" ? (S.crit ? L(`Lancer les dégâts ×${critMult(o)}`, `Roll damage ×${critMult(o)}`) : L("Lancer les dégâts", "Roll damage")) : o.kind === "atk" ? L("Lancer l'attaque", "Roll attack") : waitAct ? L("Lancer sans action", "Roll without action") : L("Lancer", "Roll")}</span>`;
    roll.classList.toggle("waiting", waitAct);
    roll.disabled = o.kind === "free" && !S.free.length;
    alt.hidden = S.next !== "dmg"; alt.textContent = L("Relancer", "Reroll");
    // après un coup réussi : pas de « Fermer », le bouton des dégâts passe au vert pour attirer l'œil
    const q = $("#dQuit", S.el); if (q) q.hidden = S.next === "dmg";
    roll.classList.toggle("go-dmg", S.next === "dmg");
    $("#dHint", S.el).textContent = S.phase === "rolling" ? "" : matchMedia("(pointer: coarse)").matches ? L("Saisissez les dés et lancez-les d'un geste", "Grab the dice and flick them") : L("Saisissez les dés et lancez-les, ou appuyez sur Lancer", "Grab the dice and fling them, or press Roll");
  }
  function addLog(txt) { S.log.unshift(txt); S.log = S.log.slice(0, 6); $("#dLog", S.el).innerHTML = S.log.map(x => `<li>${x}</li>`).join(""); }

  /* ---------------- Audio ---------------- */
  function audioInit() {
    if (A || !sonsOn()) return;
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const len = Math.floor(ctx.sampleRate * 0.06), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
      A = { ctx, buf, last: 0 };
    } catch (e) { A = null; }
  }
  // bruit filtré (le « clic » du choc)
  function noise(type, hz, q, gain, rate = 1, t0 = A.ctx.currentTime) {
    const s = A.ctx.createBufferSource(); s.buffer = A.buf; s.playbackRate.value = rate;
    const f = A.ctx.createBiquadFilter(); f.type = type; f.frequency.value = hz; f.Q.value = q;
    const g = A.ctx.createGain(); g.gain.value = gain; s.connect(f).connect(g).connect(A.ctx.destination); s.start(t0);
  }
  // note qui s'éteint (résonance du métal, du verre, notes magiques)
  function ring(hz, type, gain, dur, t0 = A.ctx.currentTime, glideTo) {
    const o = A.ctx.createOscillator(), g = A.ctx.createGain(); o.type = type; o.frequency.setValueAtTime(hz, t0);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t0 + dur);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(gain, t0 + 0.004); g.gain.exponentialRampToValueAtTime(0.0005, t0 + dur);
    o.connect(g).connect(A.ctx.destination); o.start(t0); o.stop(t0 + dur + 0.05);
  }
  function clack(imp, set = curSet()) {
    if (!A || !sonsOn()) return;
    const now = A.ctx.currentTime; if (now - A.last < 0.025) return; A.last = now;
    const v = Math.min(0.9, imp / 22), r = Math.random();
    switch (set.snd) {
      case "wood": noise("bandpass", 600 + r * 500, 2.2, v * 0.9, 0.6 + r * 0.3); ring(260 + r * 220, "sine", v * 0.22, 0.07); break;
      case "glass": noise("highpass", 3500, 0.7, v * 0.35, 1.3); ring(2600 + r * 2200, "sine", v * 0.09, 0.32); ring((2600 + r * 2200) * 2.71, "sine", v * 0.03, 0.18); break;
      case "metal": { const f = 900 + r * 700; noise("bandpass", 3200, 1.2, v * 0.35, 1.1); ring(f, "sine", v * 0.11, 0.6); ring(f * 2.76, "sine", v * 0.05, 0.35); ring(f * 5.4, "sine", v * 0.025, 0.18); break; }
      case "magic": { const n = [784, 880, 1046, 1175, 1318, 1568, 1760][Math.floor(r * 7)]; noise("bandpass", 2400, 1.4, v * 0.18, 1); ring(n, "sine", v * 0.1, 0.5); ring(n * 1.004, "triangle", v * 0.04, 0.6); ring(n * 2, "sine", v * 0.025, 0.3); break; }
      case "stone": noise("lowpass", 1700 + r * 600, 1, v * 0.85, 0.7 + r * 0.3); ring(150 + r * 60, "sine", v * 0.28, 0.09, now, 70); break;
      default: noise("bandpass", 1400 + r * 2200, 1.4, v * 0.7, 0.8 + r * 0.6);
    }
    if (imp > 9) try { navigator.vibrate && navigator.vibrate(8); } catch (e) { }
  }
  // 20 naturel : souffle qui monte, arpège éclatant, accord qui scintille ; 1 naturel : trombone triste et coup sourd
  function natSound(kind) {
    if (!A || !sonsOn()) return;
    const t = A.ctx.currentTime;
    if (kind === "n20") {
      const s = A.ctx.createBufferSource(), len = A.ctx.sampleRate * 0.7, b = A.ctx.createBuffer(1, len, A.ctx.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / len);
      const f = A.ctx.createBiquadFilter(); f.type = "bandpass"; f.Q.value = 3; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(5000, t + 0.6);
      const g = A.ctx.createGain(); g.gain.value = 0.16; s.buffer = b; s.connect(f).connect(g).connect(A.ctx.destination); s.start(t);
      [523, 659, 784, 1046, 1318].forEach((hz, i) => { ring(hz, "triangle", 0.12, 0.5, t + 0.25 + i * 0.07); ring(hz * 2, "sine", 0.03, 0.3, t + 0.25 + i * 0.07); });
      [1046, 1318, 1568, 2093].forEach((hz, i) => { ring(hz, "sine", 0.07, 1.8, t + 0.65); ring(hz * 1.006, "sine", 0.04, 1.8, t + 0.65 + i * 0.01); });
      for (let i = 0; i < 10; i++) ring(2500 + Math.random() * 3500, "sine", 0.025, 0.25, t + 0.7 + i * 0.08);
      try { navigator.vibrate && navigator.vibrate([20, 40, 20, 40, 60]); } catch (e) { }
    } else {
      ring(90, "sine", 0.35, 0.45, t, 38); noise("lowpass", 400, 1, 0.5, 0.5, t);
      const lp = A.ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 900; lp.connect(A.ctx.destination);
      [[196, 0.28], [185, 0.28], [174.6, 0.28], [164.8, 1.1]].reduce((t0, [hz, dur], i) => {
        const o = A.ctx.createOscillator(), g = A.ctx.createGain(); o.type = "sawtooth"; o.frequency.setValueAtTime(hz, t0);
        if (i === 3) { const lfo = A.ctx.createOscillator(), lg = A.ctx.createGain(); lfo.frequency.value = 5.5; lg.gain.value = 4; lfo.connect(lg).connect(o.frequency); lfo.start(t0); lfo.stop(t0 + dur); o.frequency.linearRampToValueAtTime(hz * 0.94, t0 + dur); }
        g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.09, t0 + 0.04); g.gain.setValueAtTime(0.09, t0 + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0005, t0 + dur);
        o.connect(g).connect(lp); o.start(t0); o.stop(t0 + dur + 0.05); return t0 + dur;
      }, t + 0.35);
      try { navigator.vibrate && navigator.vibrate([90, 60, 160]); } catch (e) { }
    }
  }
  function chime(kind) {
    if (!A || !sonsOn()) return;
    const notes = kind === "crit" ? [523, 659, 784, 1046] : kind === "fumble" ? [220, 165] : [660, 990];
    notes.forEach((hz, i) => {
      const o = A.ctx.createOscillator(), g = A.ctx.createGain(), t0 = A.ctx.currentTime + i * (kind === "crit" ? 0.08 : 0.11);
      o.type = kind === "fumble" ? "triangle" : "sine"; o.frequency.value = hz;
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.13, t0 + 0.015); g.gain.exponentialRampToValueAtTime(0.0008, t0 + (kind === "crit" ? 0.9 : 0.45));
      o.connect(g).connect(A.ctx.destination); o.start(t0); o.stop(t0 + 1);
    });
  }

  /* ---------------- Rendu 3D ---------------- */
  let threeP = null;
  function loadThree() {
    if (window.THREE) return Promise.resolve(window.THREE);
    if (!threeP) threeP = new Promise((res, rej) => {
      const s = document.createElement("script"); s.src = THREE_URL; s.async = true;
      s.onload = () => window.THREE ? res(window.THREE) : rej(new Error("three")); s.onerror = () => { threeP = null; rej(new Error("three")); };
      document.head.appendChild(s);
    });
    return threeP;
  }
  async function startGL() {
    const tray = $("#dTray", S.el), cv = $("#dCv", S.el), mine = S;
    bindPointer(tray);
    try { await Promise.race([loadThree(), new Promise((_, r) => setTimeout(() => r(new Error("timeout")), 9000))]); } catch (e) { if (S === mine) { noGL(); autoRoll(); } return; }
    if (S !== mine) return;
    try { initGL(cv); } catch (e) { noGL(); autoRoll(); return; }
    prepare(); autoRoll();
    R.ro = new ResizeObserver(() => { resize(); if (S && S.phase === "ready" && !R.hold) prepare(); }); R.ro.observe(tray);
    loop();
  }
  // ouvert depuis une Défense : le jet part tout seul
  function autoRoll() { if (!S || !S.auto) return; S.auto = false; const mine = S; setTimeout(() => { if (S === mine && S.phase === "ready") { audioInit(); throwDice(null); } }, 450); }
  function noGL() { R = null; S.noGL = true; $("#dTray", S.el).classList.add("flat"); $("#dHint", S.el).textContent = L("Dés 3D indisponibles ici : le jet se fait quand même.", "3D dice aren't available here: rolls still work."); }
  function stopGL() {
    if (!R) return;
    cancelAnimationFrame(R.raf); R.ro && R.ro.disconnect();
    R.dice.forEach(d => R.scene.remove(d.mesh));
    try { R.renderer.dispose(); R.renderer.forceContextLoss(); } catch (e) { }
    R = null;
  }
  /* --- Jeux de dés : look, matière, son, particules --- */
  const SETS = [
    { id: "classique", n: ["Classique", "Classic"], s: ["Résine, clic net", "Resin, crisp click"], d20: ["#22313b", "#f0a95a"], d: ["#efe5cc", "#2b1d12"], m: { r: 0.38, mt: 0.04, env: 0.35 }, snd: "plastic", hit: ["#ffe7c4"], sw: "radial-gradient(circle at 35% 30%,#3a4f5c,#22313b 60%,#141d23)", ink: "#f0a95a" },
    { id: "arcane", n: ["Arcane", "Arcane"], s: ["Magiques, notes cristallines, traînée d'étoiles", "Magic, chiming notes, star trail"], d20: ["#2a1446", "#8ff3ff"], d: ["#1d1a4a", "#e0b8ff"], m: { r: 0.3, mt: 0.1, env: 0.6, glow: 1.1 }, snd: "magic", hit: ["#b48cff", "#7fe8ff", "#ffffff"], trail: ["#b48cff", "#7fe8ff", "#ff9cf0"], sw: "radial-gradient(circle at 35% 30%,#a77bff,#4a1f7a 45%,#140a26)", ink: "#8ff3ff" },
    { id: "cristal", n: ["Cristal", "Crystal"], s: ["Translucides, tintement de verre", "Translucent, glass clink"], d20: ["rgba(90,190,255,.30)", "#ffffff"], d: ["rgba(170,215,255,.30)", "#ffffff"], m: { r: 0.06, mt: 0, env: 1.8, clear: true }, snd: "glass", hit: ["#e8f6ff", "#9fd8ff"], sw: "radial-gradient(circle at 35% 30%,rgba(255,255,255,.9),rgba(120,200,255,.45) 45%,rgba(40,90,140,.35))", ink: "#ffffff" },
    { id: "metal", n: ["Métal", "Metal"], s: ["Or et acier, résonance et étincelles", "Gold and steel, ringing sparks"], d20: ["#c9973a", "#2a1a05"], d: ["#a7b0b8", "#161b20"], m: { r: 0.3, mt: 0.92, env: 1.25, engrave: true }, snd: "metal", hit: ["#ffb347", "#ffd27a", "#fff2c0"], sw: "radial-gradient(circle at 35% 30%,#fff1c4,#c9973a 40%,#5a3e10)", ink: "#2a1a05" },
    { id: "bois", n: ["Bois", "Wood"], s: ["Bois gravé, toc sourd et sciure", "Carved wood, dull knock and sawdust"], d20: ["#6b4226", "#f3dcae"], d: ["#c89a62", "#2b170a"], m: { r: 0.78, mt: 0, env: 0.2, grain: true }, snd: "wood", hit: ["#7a5a3a", "#5a4028"], sw: "repeating-radial-gradient(circle at 20% 110%,#c89a62 0 6px,#a8773f 6px 9px)", ink: "#2b170a" },
    { id: "obsidienne", n: ["Obsidienne", "Obsidian"], s: ["Pierre volcanique, braises", "Volcanic glass, embers"], d20: ["#121014", "#ff6a2b"], d: ["#1b1719", "#ffa04a"], m: { r: 0.16, mt: 0.2, env: 0.9, glow: 1.3, veins: true }, snd: "stone", hit: ["#ff6a2b", "#ffb347", "#ff3d1a"], trail: ["#ff6a2b", "#ff9a3a"], sw: "radial-gradient(circle at 35% 30%,#4a3a3a,#121014 55%),#000", ink: "#ff6a2b" }
  ];
  const curSet = () => SETS.find(s => s.id === Reglages.des) || SETS[0];
  const hexRGB = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
  function initGL(canvas) {
    const T = THREE;
    const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.outputEncoding = T.sRGBEncoding;
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(30, 1, 0.1, 100);
    camera.position.set(0, 19, 7.5); camera.lookAt(0, 0, 0.7);
    scene.add(new T.HemisphereLight(0xfff4e0, 0x1c2a33, 0.85));
    const key = new T.DirectionalLight(0xffe7c4, 0.9); key.position.set(-5, 16, 7); key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 50 }); key.shadow.bias = -0.0006;
    scene.add(key);
    const ember = new T.PointLight(0xe3953f, 0.55, 40); ember.position.set(6, 5, -7); scene.add(ember);
    const floor = new T.Mesh(new T.PlaneGeometry(80, 80), new T.ShadowMaterial({ opacity: 0.42 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    // environnement de reflets (métal, cristal) : un ciel peint, converti en carte d'environnement
    try {
      const ec = document.createElement("canvas"); ec.width = 512; ec.height = 256; const eg = ec.getContext("2d");
      const gr = eg.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, "#fff3dc"); gr.addColorStop(0.35, "#8a8f94"); gr.addColorStop(0.55, "#2c3438"); gr.addColorStop(1, "#0c1113"); eg.fillStyle = gr; eg.fillRect(0, 0, 512, 256);
      [[60, 30, 90, 40, "#ffffff"], [300, 20, 120, 30, "#ffe2b0"], [420, 70, 50, 60, "#e3953f"], [180, 90, 40, 20, "#cfe8ff"]].forEach(([x, y, w, h, c]) => { eg.fillStyle = c; eg.fillRect(x, y, w, h); });
      const et = new T.CanvasTexture(ec); et.mapping = T.EquirectangularReflectionMapping; et.encoding = T.sRGBEncoding;
      const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(et).texture; pm.dispose(); et.dispose();
    } catch (e) { }
    R = { T, renderer, scene, camera, canvas, dice: [], raf: 0, W: 4, zMin: -5, zMax: 5, size: 0.8, geo: {}, mats: {}, hold: null, play: null, last: performance.now() };
    initFx();
    resize();
  }
  function groundAt(nx, ny, y = 0) {
    const T = R.T, cam = R.camera, v = new T.Vector3(nx, ny, 0.5).unproject(cam), d = v.sub(cam.position).normalize();
    const t = (y - cam.position.y) / d.y; return cam.position.clone().add(d.multiplyScalar(t));
  }
  function resize() {
    if (!R || !S) return;
    const tray = $("#dTray", S.el), w = tray.clientWidth, h = tray.clientHeight; if (!w || !h) return;
    R.renderer.setSize(w, h, false); R.camera.aspect = w / h; R.camera.updateProjectionMatrix();
    const bar = Math.max($("#dBar", S.el).offsetHeight, 118) + 8, top = 1 - 2 * Math.min(0.45, bar / h);
    const tl = groundAt(-1, top), bl = groundAt(-1, -1);
    R.W = Math.min(Math.abs(tl.x), Math.abs(bl.x)); R.zMin = tl.z; R.zMax = bl.z;
    R.size = Math.max(0.6, Math.min(1.15, R.W * 0.21));
    R.W -= R.size * 0.2; R.zMin += R.size * 0.3; R.zMax -= R.size * 0.25;
    R.w = w; R.h = h;
  }

  /* --- Particules : étincelles, poussière, traînées, explosions de 20 et de 1 --- */
  function initFx() {
    const T = R.T, sc = document.createElement("canvas"); sc.width = sc.height = 64; const g = sc.getContext("2d");
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.25, "rgba(255,255,255,.75)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const spr = new T.CanvasTexture(sc);
    const mk = (N, size) => {
      const geo = new T.BufferGeometry(), pos = new Float32Array(N * 3).fill(-999), col = new Float32Array(N * 3);
      geo.setAttribute("position", new T.BufferAttribute(pos, 3)); geo.setAttribute("color", new T.BufferAttribute(col, 3));
      const pts = new T.Points(geo, new T.PointsMaterial({ size, map: spr, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: true }));
      pts.frustumCulled = false; pts.renderOrder = 5; R.scene.add(pts);
      return { pts, geo, pos, col, N, i: 0, v: new Float32Array(N * 3), life: new Float32Array(N), max: new Float32Array(N), base: new Float32Array(N * 3), grav: new Float32Array(N), drag: new Float32Array(N), live: 0 };
    };
    R.fx = { s: mk(900, 0.34), b: mk(220, 1.4), prev: [] };
  }
  // n particules depuis o ; c : couleurs ; sp : vitesse ; up : poussée vers le haut ; life ; grav ; drag ; ring : éjection horizontale
  function emit(sys, n, o, c, { sp = 4, up = 2, life = 0.7, grav = 9, drag = 1.5, spread = 0.2, ring = false } = {}) {
    if (!R || !R.fx) return; const P = R.fx[sys], cols = c.map(hexRGB);
    for (let k = 0; k < n; k++) {
      const i = P.i = (P.i + 1) % P.N, a = Math.random() * Math.PI * 2, e = ring ? 0 : Math.random(), v = sp * (0.4 + Math.random() * 0.6);
      P.pos[i * 3] = o.x + (Math.random() - 0.5) * spread; P.pos[i * 3 + 1] = o.y + Math.random() * spread * 0.5; P.pos[i * 3 + 2] = o.z + (Math.random() - 0.5) * spread;
      P.v[i * 3] = Math.cos(a) * v * (1 - e * 0.5); P.v[i * 3 + 1] = up * (0.5 + Math.random()) + (ring ? 0 : e * v * 0.6); P.v[i * 3 + 2] = Math.sin(a) * v * (1 - e * 0.5);
      P.life[i] = P.max[i] = life * (0.6 + Math.random() * 0.8); P.grav[i] = grav; P.drag[i] = drag;
      const cc = cols[Math.floor(Math.random() * cols.length)]; P.base.set(cc, i * 3);
    }
    P.live = P.N;
  }
  function fxStep(dt) {
    if (!R || !R.fx) return;
    for (const P of [R.fx.s, R.fx.b]) {
      if (!P.live) continue; let alive = 0;
      for (let i = 0; i < P.N; i++) {
        if (P.life[i] <= 0) continue;
        P.life[i] -= dt; const j = i * 3;
        if (P.life[i] <= 0) { P.pos[j + 1] = -999; P.col.fill(0, j, j + 3); continue; }
        alive++; const dr = Math.exp(-P.drag[i] * dt);
        P.v[j] *= dr; P.v[j + 2] *= dr; P.v[j + 1] = P.v[j + 1] * dr - P.grav[i] * dt;
        P.pos[j] += P.v[j] * dt; P.pos[j + 1] += P.v[j + 1] * dt; P.pos[j + 2] += P.v[j + 2] * dt;
        if (P.pos[j + 1] < 0.02 && P.v[j + 1] < 0) { P.pos[j + 1] = 0.02; P.v[j + 1] *= -0.3; }
        const k = P.life[i] / P.max[i], f = 1.8 * Math.sqrt(k) * (k < 0.9 ? 1 : (1 - k) * 10);
        P.col[j] = P.base[j] * f; P.col[j + 1] = P.base[j + 1] * f; P.col[j + 2] = P.base[j + 2] * f;
      }
      P.live = alive; P.geo.attributes.position.needsUpdate = true; P.geo.attributes.color.needsUpdate = true;
    }
    // traînée des jeux magiques pendant que les dés bougent
    const set = curSet(); if (!set.trail) { R.fx.prev = []; return; }
    R.dice.forEach((d, i) => {
      const p = R.fx.prev[i]; if (p) { const m = p.distanceTo(d.pos); if (m > 0.015) emit("s", Math.min(4, 1 + Math.floor(m * 12)), d.pos, set.trail, { sp: 0.6, up: 0.6, life: 0.55, grav: set.id === "obsidienne" ? -1.5 : 0.3, drag: 3, spread: d.r * 1.2 }); }
      R.fx.prev[i] = d.pos.clone();
    });
    R.fx.prev.length = R.dice.length;
  }
  function impactFx(i, imp) {
    if (!R || !R.dice[i]) return;
    const set = curSet(), d = R.dice[i], o = d.pos.clone(); o.y = Math.max(0.05, d.pos.y - d.r * 0.6);
    const n = Math.min(26, Math.round(imp * 1.4));
    if (set.snd === "metal" || set.snd === "stone") emit("s", n, o, set.hit, { sp: 5 + imp * 0.25, up: 3, life: 0.45, grav: 14, drag: 0.8 });
    else if (set.snd === "wood") emit("b", Math.ceil(n / 3), o, set.hit, { sp: 1.2, up: 0.6, life: 0.7, grav: -0.2, drag: 2.5, spread: d.r });
    else if (set.snd === "glass") emit("s", Math.ceil(n / 2), o, set.hit, { sp: 2.5, up: 2.5, life: 0.35, grav: 4, drag: 2 });
    else if (set.snd === "magic") { emit("s", n, o, set.hit, { sp: 3, up: 1.5, life: 0.6, grav: 1, drag: 2.5 }); emit("b", 2, o, set.trail, { sp: 0.3, up: 0.2, life: 0.4, grav: 0, drag: 4 }); }
    else emit("s", Math.ceil(n / 3), o, set.hit, { sp: 1.6, up: 1, life: 0.3, grav: 6, drag: 3 });
  }
  function natFx(kind, i) {
    natSound(kind);
    if (!R || !R.dice[i]) return;
    const d = R.dice[i], o = d.pos.clone(), set = curSet();
    if (kind === "n20") {
      const gold = ["#ffd46b", "#fff3c4", "#ffb12e", set.ink];
      emit("s", 160, o, gold, { sp: 11, up: 7, life: 1.4, grav: 7, drag: 1.2, spread: d.r });
      emit("s", 80, { x: o.x, y: 0.1, z: o.z }, gold, { sp: 9, up: 0.2, life: 0.9, grav: 0, drag: 2.2, ring: true });
      emit("b", 40, o, ["#ffcf5a", "#fff0b8"], { sp: 1.5, up: 3.5, life: 1.8, grav: -0.6, drag: 1.2, spread: d.r * 1.5 });
      let k = 0; const t = setInterval(() => { if (!R || !R.dice[i] || ++k > 14) return clearInterval(t); emit("s", 10, R.dice[i].pos, gold, { sp: 1.2, up: 4, life: 1, grav: -1, drag: 1, spread: d.r * 1.6 }); }, 90);
    } else {
      const ash = ["#ff3b1f", "#c0200f", "#ff6a2b", "#8a1208"];
      emit("s", 90, o, ash, { sp: 5, up: 1.2, life: 1.1, grav: 16, drag: 1.5, spread: d.r });
      emit("b", 36, o, ["#5a0d06", "#8a1a0c"], { sp: 2.2, up: 0.4, life: 1.8, grav: 0.8, drag: 1.4, spread: d.r * 1.4 });
      emit("s", 50, { x: o.x, y: 0.05, z: o.z }, ["#7a1208", "#b5281a"], { sp: 6, up: 0, life: 0.7, grav: 0, drag: 3, ring: true });
    }
  }

  /* --- Solides : faces, valeurs, textures --- */
  function solid(f) {
    if (R.geo[f]) return R.geo[f];
    const T = R.T; const tris = [];
    const fromGeo = g => { g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position; for (let i = 0; i < p.count; i += 3) tris.push([0, 1, 2].map(k => new T.Vector3().fromBufferAttribute(p, i + k))); };
    if (f === 4) fromGeo(new T.TetrahedronGeometry(1.25));
    else if (f === 6) fromGeo(new T.BoxGeometry(1.25, 1.25, 1.25));
    else if (f === 8) fromGeo(new T.OctahedronGeometry(1.08));
    else if (f === 12) fromGeo(new T.DodecahedronGeometry(1.02));
    else if (f === 20) fromGeo(new T.IcosahedronGeometry(1.08));
    else {   // d10 : trapézoèdre pentagonal, faces en cerf-volant planes
      const H = 1, e = H * (1 - Math.cos(Math.PI / 5)) / (1 + Math.cos(Math.PI / 5));
      const ring = Array.from({ length: 10 }, (_, i) => new T.Vector3(Math.cos(i * Math.PI / 5), i % 2 ? -e : e, Math.sin(i * Math.PI / 5)));
      const top = new T.Vector3(0, H, 0), bot = new T.Vector3(0, -H, 0), r = i => ring[(i + 10) % 10];
      for (let k = 0; k < 5; k++) {
        tris.push([top, r(2 * k), r(2 * k + 1)], [top, r(2 * k + 1), r(2 * k + 2)]);
        tris.push([bot, r(2 * k + 1), r(2 * k + 2)], [bot, r(2 * k + 2), r(2 * k + 3)]);
      }
      tris.forEach(tr => { const n = new T.Vector3().subVectors(tr[1], tr[0]).cross(new T.Vector3().subVectors(tr[2], tr[0])); const c = tr[0].clone().add(tr[1]).add(tr[2]); if (n.dot(c) < 0) tr.reverse(); });
      tris.forEach((tr, i) => tris[i] = tr.map(v => v.clone().multiplyScalar(0.98)));
    }
    const faces = [];
    tris.forEach(tr => {
      const n = new T.Vector3().subVectors(tr[1], tr[0]).cross(new T.Vector3().subVectors(tr[2], tr[0])).normalize();
      let fc = faces.find(x => x.n.dot(n) > 0.999); if (!fc) faces.push(fc = { n, tris: [], verts: [] });
      fc.tris.push(tr); tr.forEach(v => { if (!fc.verts.some(w => w.distanceTo(v) < 1e-4)) fc.verts.push(v.clone()); });
    });
    const verts = []; tris.flat().forEach(v => { if (!verts.some(w => w.distanceTo(v) < 1e-4)) verts.push(v.clone()); });
    let ups;
    if (f === 4) {
      verts.forEach((v, i) => v.val = i + 1);
      faces.forEach(fc => fc.verts.forEach(v => v.val = verts.find(w => w.distanceTo(v) < 1e-4).val));
      ups = verts.map(v => ({ v: v.clone().normalize(), val: v.val }));
    } else {
      let next = 1;
      faces.forEach((fc, i) => {
        if (fc.val) return; fc.val = next;
        const o = faces.find((g, k) => k !== i && !g.val && g.n.dot(fc.n) < -0.999); if (o) o.val = f + 1 - next;
        next++;
      });
      ups = faces.map(fc => ({ v: fc.n.clone(), val: fc.val }));
    }
    // géométrie avec un groupe (et un matériau) par face
    const pos = [], uv = [];
    faces.forEach((fc, gi) => {
      fc.c = fc.verts.reduce((a, v) => a.add(v), new T.Vector3()).divideScalar(fc.verts.length);
      let up;
      if (f === 6) up = Math.abs(fc.n.y) < 0.9 ? new T.Vector3(0, 1, 0) : new T.Vector3(0, 0, 1);
      else if (f === 10) up = fc.verts.reduce((a, v) => v.distanceTo(fc.c) > a.distanceTo(fc.c) ? v : a).clone().sub(fc.c);
      else up = fc.verts[0].clone().sub(fc.c);
      up.sub(fc.n.clone().multiplyScalar(up.dot(fc.n))).normalize();
      const right = new T.Vector3().crossVectors(up, fc.n).normalize();
      let ext = 0; fc.verts.forEach(v => { const d = v.clone().sub(fc.c); ext = Math.max(ext, Math.abs(d.dot(right)), Math.abs(d.dot(up))); }); ext *= 1.04;
      const toUV = v => { const d = v.clone().sub(fc.c); return [0.5 + d.dot(right) / (2 * ext), 0.5 + d.dot(up) / (2 * ext)]; };
      // rayon inscrit : distance du centre aux arêtes du bord
      const edges = []; fc.tris.forEach(tr => [[0, 1], [1, 2], [2, 0]].forEach(([a, b]) => { const i = edges.findIndex(e => (e[0].distanceTo(tr[b]) < 1e-4 && e[1].distanceTo(tr[a]) < 1e-4)); if (i >= 0) edges.splice(i, 1); else edges.push([tr[a], tr[b]]); }));
      const inr = Math.min(...edges.map(([a, b]) => new T.Vector3().subVectors(b, a).cross(new T.Vector3().subVectors(fc.c, a)).length() / a.distanceTo(b)));
      const start = pos.length / 3;
      fc.tris.forEach(tr => tr.forEach(v => { pos.push(v.x, v.y, v.z); uv.push(...toUV(v)); }));
      fc.toUV = toUV; fc.inr = inr / (2 * ext);
      fc.group = [start, pos.length / 3 - start, gi];
    });
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    faces.forEach(fc => geo.addGroup(...fc.group)); geo.computeVertexNormals();
    const rad = Math.max(...verts.map(v => v.length()));
    return R.geo[f] = { f, geo, faces, verts, ups, rad };
  }
  // fond d'une face selon le jeu (grain du bois, nébuleuse, métal brossé…)
  function paintFace(g, S2, set, bg, seed) {
    let k = seed * 9301 + 49297; const rnd = () => (k = (k * 9301 + 49297) % 233280) / 233280;
    if (set.m.clear) g.clearRect(0, 0, S2, S2);
    g.fillStyle = bg; g.fillRect(0, 0, S2, S2);
    if (set.id === "arcane") {
      for (let i = 0; i < 4; i++) { const x = rnd() * S2, y = rnd() * S2, r = S2 * (0.25 + rnd() * 0.35), gr = g.createRadialGradient(x, y, 0, x, y, r), c = ["rgba(170,90,255,.45)", "rgba(60,200,255,.32)", "rgba(255,110,220,.28)", "rgba(90,60,255,.4)"][i]; gr.addColorStop(0, c); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, S2, S2); }
      for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(255,255,255,${0.35 + rnd() * 0.6})`; const s = rnd() < 0.15 ? 2 : 1; g.fillRect(rnd() * S2, rnd() * S2, s, s); }
    } else if (set.id === "cristal") {
      const gr = g.createLinearGradient(0, 0, S2, S2); gr.addColorStop(0, "rgba(255,255,255,.28)"); gr.addColorStop(0.45, "rgba(255,255,255,0)"); gr.addColorStop(1, "rgba(255,255,255,.08)"); g.fillStyle = gr; g.fillRect(0, 0, S2, S2);
    } else if (set.m.engrave) {
      for (let i = 0; i < 90; i++) { g.strokeStyle = rnd() < 0.5 ? `rgba(255,255,255,${0.04 + rnd() * 0.06})` : `rgba(0,0,0,${0.04 + rnd() * 0.06})`; g.lineWidth = 1; const y = rnd() * S2; g.beginPath(); g.moveTo(0, y); g.lineTo(S2, y + (rnd() - 0.5) * 4); g.stroke(); }
      const gr = g.createRadialGradient(S2 * 0.35, S2 * 0.3, 2, S2 / 2, S2 / 2, S2 * 0.75); gr.addColorStop(0, "rgba(255,255,255,.22)"); gr.addColorStop(1, "rgba(0,0,0,.25)"); g.fillStyle = gr; g.fillRect(0, 0, S2, S2);
    } else if (set.m.grain) {
      const ph = rnd() * 10, sl = (rnd() - 0.5) * 0.6;
      for (let j = -6; j < 46; j++) { g.strokeStyle = `rgba(${j % 3 ? "60,32,12" : "35,18,6"},${0.12 + rnd() * 0.2})`; g.lineWidth = 0.8 + rnd() * 2.2; g.beginPath(); for (let x = 0; x <= S2; x += 4) { const y = j * S2 / 40 + x * sl + Math.sin(x * 0.045 + ph + j * 0.6) * 3 + Math.sin(x * 0.13 + j) * 0.8; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
      if (rnd() < 0.5) { const x = rnd() * S2, y = rnd() * S2; g.strokeStyle = "rgba(40,20,8,.35)"; for (let r = 3; r < 14; r += 3) { g.beginPath(); g.ellipse(x, y, r * 1.8, r, sl, 0, Math.PI * 2); g.stroke(); } }
    } else {
      const gr = g.createRadialGradient(S2 / 2, S2 / 2, S2 * 0.05, S2 / 2, S2 / 2, S2 * 0.72); gr.addColorStop(0, "rgba(255,255,255,.10)"); gr.addColorStop(1, "rgba(0,0,0,.20)"); g.fillStyle = gr; g.fillRect(0, 0, S2, S2);
      if (set.m.veins) { g.lineWidth = 1; for (let i = 0; i < 3; i++) { g.strokeStyle = `rgba(255,${80 + rnd() * 60 | 0},30,${0.18 + rnd() * 0.2})`; g.beginPath(); let x = rnd() * S2, y = rnd() * S2; g.moveTo(x, y); for (let s = 0; s < 6; s++) { x += (rnd() - 0.5) * 40; y += (rnd() - 0.5) * 40; g.lineTo(x, y); } g.stroke(); } }
    }
  }
  function drawNums(g, S2, f, fc, toUV, inr, ink, set, plain) {
    g.textAlign = "center"; g.textBaseline = "middle";
    const font = px => `700 ${px}px Cinzel, Georgia, serif`;
    const put = (txt, x, y, fs) => {
      g.font = font(fs);
      if (!plain && set.m.engrave) { g.fillStyle = "rgba(255,255,255,.45)"; g.fillText(txt, x + 1.2, y + 1.2); }
      if (!plain && set.m.clear) { g.strokeStyle = "rgba(10,40,70,.75)"; g.lineWidth = Math.max(2, fs * 0.09); g.lineJoin = "round"; g.strokeText(txt, x, y); }
      if (!plain && set.m.grain) { g.shadowColor = "rgba(0,0,0,.45)"; g.shadowBlur = 2; }
      if (!plain && set.m.glow) { g.shadowColor = ink; g.shadowBlur = fs * 0.25; }
      g.fillStyle = ink; g.fillText(txt, x, y); g.shadowBlur = 0;
    };
    if (f === 4) {
      fc.verts.forEach(v => {
        const [s, t] = toUV(v), x = s * S2, y = (1 - t) * S2, cx = S2 / 2, cy = S2 / 2;
        g.save(); g.translate(cx + (x - cx) * 0.56, cy + (y - cy) * 0.56); g.rotate(Math.atan2(x - cx, -(y - cy)));
        put(String(v.val), 0, 0, S2 * 0.2); g.restore();
      });
    } else {
      const txt = String(fc.val), fs = S2 * inr * (txt.length > 1 ? 1.05 : 1.3) * (f === 6 ? 0.8 : 1);
      put(txt, S2 / 2, S2 / 2 + fs * 0.06, fs);
      g.fillStyle = ink;
      if (fc.val === 6 || fc.val === 9) g.fillRect(S2 / 2 - fs * 0.24, S2 / 2 + fs * 0.45, fs * 0.48, Math.max(2, fs * 0.07));
      if (f === 20 && (fc.val === 20 || fc.val === 1)) { g.strokeStyle = ink; g.globalAlpha = 0.5; g.lineWidth = 2; g.beginPath(); g.arc(S2 / 2, S2 / 2, fs * 0.78, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1; }
    }
  }
  function faceMat(f, fc, toUV, inr, set) {
    const T = R.T, S2 = 128, [bg, ink] = f === 20 ? set.d20 : set.d;
    const cv = document.createElement("canvas"); cv.width = cv.height = S2; const g = cv.getContext("2d");
    paintFace(g, S2, set, bg, (fc.val || 1) * 7 + f);
    drawNums(g, S2, f, fc, toUV, inr, ink, set);
    const tex = new T.CanvasTexture(cv); tex.encoding = T.sRGBEncoding; tex.anisotropy = 4;
    const o = { map: tex, roughness: set.m.r, metalness: set.m.mt, envMapIntensity: set.m.env };
    if (set.m.clear) Object.assign(o, { transparent: true });
    if (set.m.glow) {   // chiffres lumineux
      const ce = document.createElement("canvas"); ce.width = ce.height = S2; const ge = ce.getContext("2d");
      ge.fillStyle = "#000"; ge.fillRect(0, 0, S2, S2); drawNums(ge, S2, f, fc, toUV, inr, ink, set, true);
      const et = new T.CanvasTexture(ce); et.encoding = T.sRGBEncoding;
      Object.assign(o, { emissive: new T.Color(0xffffff), emissiveMap: et, emissiveIntensity: set.m.glow });
    }
    return new T.MeshStandardMaterial(o);
  }
  function matsFor(f) {
    const set = curSet(), key = f + ":" + set.id; R.mats = R.mats || {};
    if (!R.mats[key]) { const sd = solid(f); R.mats[key] = sd.faces.map(fc => faceMat(f, fc, fc.toUV, fc.inr, set)); }
    return R.mats[key];
  }
  function makeDie(f) {
    const T = R.T, sd = solid(f), s = R.size;
    const mesh = new T.Mesh(sd.geo, matsFor(f)); mesh.castShadow = true; mesh.scale.setScalar(s);
    R.scene.add(mesh);
    return { f, sd, mesh, s, r: sd.rad * s, pos: new T.Vector3(), q: randQuat(), corr: new T.Quaternion() };
  }
  function randQuat() { const u1 = Math.random(), u2 = Math.random() * 2 * Math.PI, u3 = Math.random() * 2 * Math.PI, a = Math.sqrt(1 - u1), b = Math.sqrt(u1); return new R.T.Quaternion(a * Math.sin(u2), a * Math.cos(u2), b * Math.sin(u3), b * Math.cos(u3)); }
  function lowest(d, q) { let m = Infinity; const T = R.T, v = lowest.v || (lowest.v = new T.Vector3()); for (const p of d.sd.verts) { v.copy(p).multiplyScalar(d.s).applyQuaternion(q); if (v.y < m) m = v.y; } return m; }
  function clearDice() { if (!R) return; R.dice.forEach(d => { R.scene.remove(d.mesh); if (d.dim) d.mesh.material.forEach(m => m.dispose()); }); R.dice = []; }
  // dés posés en bas du plateau, prêts à être saisis
  function prepare() {
    if (!S) return;
    S.phase = "ready"; S.results = null; paintRR([]);
    const list = stepDice();
    if (!R) { paintFoot(); return; }
    clearDice(); R.play = null;
    const n = list.length, gap = R.size * 2.3, row = Math.max(1, Math.floor((2 * R.W) / gap)), z0 = R.zMax - R.size * 2.4;
    list.forEach((f, i) => {
      const d = makeDie(f), r = Math.floor(i / row), k = i % row, inRow = Math.min(row, n - r * row);
      d.pos.set((k - (inRow - 1) / 2) * gap, 0, z0 - r * gap);
      d.q = restQuat(d); d.pos.y = -lowest(d, d.q);
      R.dice.push(d); sync(d);
    });
    paintFoot();
  }
  function restQuat(d) { // posé à plat sur une face, une valeur au hasard visible
    const T = R.T, q = randQuat(), u = d.sd.ups[Math.floor(Math.random() * d.sd.ups.length)].v.clone().applyQuaternion(q);
    return new T.Quaternion().setFromUnitVectors(u, new T.Vector3(0, 1, 0)).multiply(q);
  }
  function sync(d, q) { d.mesh.position.copy(d.pos); d.mesh.quaternion.copy(q || d.q); }

  /* --- Saisir et lancer --- */
  function bindPointer(tray) {
    let hist = [], id = null;
    const pt = e => { const r = tray.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now() }; };
    tray.addEventListener("pointerdown", e => {
      if (!S || S.phase === "rolling" || (cur().kind === "free" && !S.free.length)) return;
      audioInit();
      if (!R) { throwDice(null); return; }
      if (S.phase === "shown") { if (S.next === "atk" && cur().kind === "atk") S.crit = false; prepare(); paintBar(); }
      id = e.pointerId; tray.setPointerCapture(id); hist = [pt(e)];
      startHold(hist[0]); e.preventDefault();
    });
    tray.addEventListener("pointermove", e => { if (e.pointerId !== id || !R || !R.hold) return; const p = pt(e); hist.push(p); hist = hist.filter(h => p.t - h.t < 140); R.hold.p = p; });
    const up = e => {
      if (e.pointerId !== id) return; id = null;
      if (!R || !R.hold) return;
      const p = pt(e); hist.push(p); const old = hist.find(h => p.t - h.t < 110) || hist[0];
      const dt = Math.max(16, p.t - old.t) / 1000;
      const a = screenToGround(old, 2.2), b = screenToGround(p, 2.2);
      const v = b.sub(a).divideScalar(dt); v.y = 0;
      throwDice(v);
    };
    tray.addEventListener("pointerup", up); tray.addEventListener("pointercancel", up);
  }
  function screenToGround(p, y) { return groundAt(p.x / R.w * 2 - 1, -(p.y / R.h * 2 - 1), y); }
  function startHold(p) {
    $("#dHint", S.el).textContent = "";
    { const list = stepDice(); if (R.dice.length !== list.length || R.dice.some((x, i) => x.f !== list[i])) prepare(); }
    R.hold = { p, offs: R.dice.map((d, i) => { const a = i * 2.4, rr = R.size * 1.15 * Math.sqrt(i); return new R.T.Vector3(Math.cos(a) * rr, 0, Math.sin(a) * rr); }) };
    R.dice.forEach(d => { d.w = new R.T.Vector3((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9); });
  }
  function holdStep(dt) {
    const h = R.hold, T = R.T, target = screenToGround(h.p, 2.4);
    target.x = Math.max(-R.W + R.size, Math.min(R.W - R.size, target.x)); target.z = Math.max(R.zMin + R.size * 1.5, Math.min(R.zMax - R.size * 2.2, target.z));
    R.dice.forEach((d, i) => {
      const goal = target.clone().add(h.offs[i]); goal.y += Math.sin(performance.now() / 90 + i) * 0.12;
      d.pos.lerp(goal, 1 - Math.exp(-dt * 16));
      const wl = d.w.length(); d.q.premultiply(new T.Quaternion().setFromAxisAngle(d.w.clone().divideScalar(wl), wl * dt));
      sync(d);
    });
  }

  /* --- Physique : simulée d'avance, rejouée ensuite --- */
  const DT = 1 / 120, GRAV = 40;
  function simulate(bodies) {
    const T = R.T, up = new T.Vector3(0, 1, 0), frames = [], hits = [], tmp = new T.Vector3(), dq = new T.Quaternion();
    let t = 0;
    for (let stepN = 0; stepN < 120 * 5; stepN++) {
      t += DT;
      for (const b of bodies) {
        if (b.frozen) continue;
        if (b.align) { b.at = Math.min(1, b.at + DT / 0.38); const k = 1 - Math.pow(1 - b.at, 3); b.q.copy(b.qFrom).slerp(b.qTo, k); }
        else { const wl = b.w.length(); if (wl > 1e-4) { dq.setFromAxisAngle(tmp.copy(b.w).divideScalar(wl), wl * DT); b.q.premultiply(dq).normalize(); } }
        b.vel.y -= GRAV * DT; b.pos.addScaledVector(b.vel, DT);
        const m = lowest(b, b.q); b.ground = false;
        if (b.pos.y + m <= 0.001) {
          b.pos.y = -m; b.ground = true;
          if (b.vel.y < 0) {
            const imp = -b.vel.y; b.vel.y = imp > 2.2 ? imp * 0.34 : 0; b.vel.x *= 0.82; b.vel.z *= 0.82;
            if (!b.align) { b.w.x += b.vel.z / b.r * (0.5 + Math.random() * 0.6); b.w.z -= b.vel.x / b.r * (0.5 + Math.random() * 0.6); b.w.y += (Math.random() - 0.5) * imp * 0.4; b.w.multiplyScalar(0.8); }
            if (imp > 2.5) hits.push([t, imp, bodies.indexOf(b)]);
          }
          const fr = Math.exp(-(b.align ? 6 : 2.6) * DT); b.vel.x *= fr; b.vel.z *= fr;
          if (!b.align) { b.w.multiplyScalar(Math.exp(-1.6 * DT)); b.w.x += (b.vel.z / b.r - b.w.x) * 0.06; b.w.z += (-b.vel.x / b.r - b.w.z) * 0.06; }
        }
        const wall = (axis, lim, s) => { const over = (b.pos[axis] - lim) * s; if (over + b.r * 0.95 > 0) { b.pos[axis] = lim - s * b.r * 0.95; if (b.vel[axis] * s > 0) { const imp = Math.abs(b.vel[axis]); b.vel[axis] *= -0.5; if (!b.align) b.w.y += (Math.random() - 0.5) * imp; if (imp > 3) hits.push([t, imp * 0.7, bodies.indexOf(b)]); } } };
        wall("x", R.W, 1); wall("x", -R.W, -1); wall("z", R.zMax, 1); wall("z", R.zMin, -1);
      }
      for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i], b = bodies[j], n = tmp.subVectors(b.pos, a.pos), dist = n.length(), min = (a.r + b.r) * 0.88;
        if (a.frozen && b.frozen) continue;
        if (dist < min && dist > 1e-5) {
          n.divideScalar(dist); const fa = a.frozen ? 0 : b.frozen ? 2 : 1, fb = b.frozen ? 0 : a.frozen ? 2 : 1, push = (min - dist) / 2;
          a.pos.addScaledVector(n, -push * fa); b.pos.addScaledVector(n, push * fb);
          const vr = b.vel.clone().sub(a.vel).dot(n);
          if (vr < 0) { const j2 = -(1.45) * vr / 2; a.vel.addScaledVector(n, -j2 * fa); b.vel.addScaledVector(n, j2 * fb); if (!a.align) a.w.y += j2 * 1.5; if (!b.align) b.w.y -= j2 * 1.5; if (-vr > 2) hits.push([t, -vr, Math.random() < 0.5 ? i : j]); }
        }
      }
      for (const b of bodies) {
        if (!b.frozen && !b.align && b.ground && ((t > 0.55 && b.vel.length() < 1.8 && b.w.length() < 7) || t > 2.8)) {
          // la face (ou la pointe du d4) la plus haute vient se poser à plat
          let best = null, bd = -2; b.sd.ups.forEach((u, k) => { const d = u.v.clone().applyQuaternion(b.q).y; if (d > bd) { bd = d; best = k; } });
          b.land = best; b.align = true; b.at = 0; b.qFrom = b.q.clone();
          b.qTo = new T.Quaternion().setFromUnitVectors(b.sd.ups[best].v.clone().applyQuaternion(b.q), up).multiply(b.q); b.w.set(0, 0, 0);
        }
      }
      frames.push(bodies.map(b => [b.pos.x, b.pos.y, b.pos.z, b.q.x, b.q.y, b.q.z, b.q.w]));
      if (bodies.every(b => b.frozen || b.align && b.at >= 1 && b.ground && b.vel.length() < 0.06) && t > 0.8) break;
    }
    return { frames, hits, dur: frames.length * DT };
  }
  // rotation du solide sur lui-même qui amène la valeur voulue là où la face « land » s'est posée
  function correction(sd, land, val) {
    const T = R.T, want = sd.ups.findIndex(u => u.val === val); if (want === land || want < 0) return new T.Quaternion();
    const n1 = sd.ups[want].v, n2 = sd.ups[land].v;
    const refs = sd.ups.filter(u => Math.abs(u.v.dot(n1)) < 0.98);
    const a1 = refs.length ? refs[0].v : null;
    const frame = (n, a) => { const z = n.clone().normalize(), x = a.clone().sub(z.clone().multiplyScalar(a.dot(z))).normalize(), y = new T.Vector3().crossVectors(z, x); return new T.Matrix4().makeBasis(x, y, z); };
    if (a1) {
      const ang = a1.dot(n1), F1 = frame(n1, a1), F1i = F1.clone().transpose();
      for (const u of sd.ups) {
        if (Math.abs(u.v.dot(n2) - ang) > 1e-3) continue;
        const M = frame(n2, u.v).multiply(F1i), ok = sd.verts.every(v => { const w = v.clone().applyMatrix4(M); return sd.verts.some(x => x.distanceTo(w) < 1e-3); });
        if (ok) return new T.Quaternion().setFromRotationMatrix(M);
      }
    }
    return new T.Quaternion();
  }

  function throwDice(vel) {
    if (!S) return;
    const o = cur(), list = stepDice(); if (!list.length) return;
    S.phase = "rolling"; S.step = o.kind === "free" ? "free" : o.kind === "eff" ? "eff" : S.next;
    $("#dTray", S.el).classList.remove("crit", "fumble");
    const values = list.map(f => roll1(f));
    // utilisations limitées : cochées au moment du lancer
    const lim = [], tick = (k, id, txt) => { if (S.use[k] && left(id) > 0) { spend(id); lim.push(`${abilName(id)} : ${txt} · ${L("utilisation cochée", "use ticked")}`); } };
    if (S.step === "atk") { tick("visee", FX.visee, "+2"); tick("pointFaible", FX.pointFaible, `+${half("INT")}`); }
    if (S.step === "dmg") { tick("frappe", FX.frappe, `+${totals(S.p).INT}`); tick("colere", FX.colere, `+${half("STR")}d6`); }
    if (S.step === "eff" && o.src && usesOf(G.byId[o.src], totals(S.p)) && left(o.src) > 0) { spend(o.src); lim.push(`${cardName(o.src)} : ${L("utilisation cochée", "use ticked")} (${leftTxt(o.src)})`); }
    S.limUsed = { hit: limHit(o), dmg: limDmg(o), rows: limRows(o, S.step) };
    S.pending = { values, list, rr: {}, notes: lim, flat: 0, flatRows: [] };
    $("#dHint", S.el).textContent = ""; paintFoot();
    if (!R) { setTimeout(() => afterLand(), 350); return; }
    const T = R.T;
    // les dés posés doivent être ceux du jet (un d20 pour toucher, puis les dés de dégâts : d6, d8…)
    const mismatch = R.dice.length !== list.length || R.dice.some((x, i) => x.f !== list[i]);
    if (!R.hold || mismatch) { if (mismatch) prepare(); S.phase = "rolling"; }
    const fromHold = !!R.hold && !!vel; R.hold = null;
    if (!vel) vel = new T.Vector3((Math.random() - 0.5) * 6, 0, -(13 + Math.random() * 5));
    let sp = Math.hypot(vel.x, vel.z);
    if (sp < 5) { const a = sp > 0.5 ? Math.atan2(vel.z, vel.x) : -Math.PI / 2 + (Math.random() - 0.5); vel.x = Math.cos(a) * 5; vel.z = Math.sin(a) * 5; sp = 5; }
    if (sp > 30) { vel.multiplyScalar(30 / sp); sp = 30; }
    const bodies = R.dice.map((d, i) => {
      const b = { sd: d.sd, s: d.s, r: d.r, pos: d.pos.clone(), q: d.q.clone(), w: new T.Vector3(), vel: vel.clone() };
      if (!fromHold) b.pos.y = Math.max(b.pos.y, 1.6);
      b.vel.x += (Math.random() - 0.5) * 2.5; b.vel.z += (Math.random() - 0.5) * 2.5; b.vel.y = 3 + sp * 0.22 + Math.random() * 2;
      const spin = 14 + sp * 0.9; b.w.set((Math.random() - 0.5) * spin, (Math.random() - 0.5) * spin, (Math.random() - 0.5) * spin);
      b.w.x += b.vel.z / b.r * 0.35; b.w.z -= b.vel.x / b.r * 0.35;
      return b;
    });
    const sim = simulate(bodies);
    R.dice.forEach((d, i) => { d.corr = correction(d.sd, bodies[i].land, values[i]); });
    R.play = { sim, t: 0, hi: 0 };
    if (A && sonsOn()) clack(6);
  }
  function loop() {
    if (!R) return;
    R.raf = requestAnimationFrame(loop);
    const now = performance.now(), dt = Math.min(0.05, (now - R.last) / 1000); R.last = now;
    fxStep(dt);
    if (R.hold) holdStep(dt);
    else if (R.play) {
      const P = R.play; P.t += dt;
      const fi = Math.min(P.sim.frames.length - 1, Math.floor(P.t / DT)), fr = P.sim.frames[fi], q = new R.T.Quaternion();
      R.dice.forEach((d, i) => { const s = fr[i]; d.pos.set(s[0], s[1], s[2]); d.q.set(s[3], s[4], s[5], s[6]); q.copy(d.q).multiply(d.corr); sync(d, q); });
      while (P.hi < P.sim.hits.length && P.sim.hits[P.hi][0] <= P.t) { const h = P.sim.hits[P.hi++]; clack(h[1]); if (h[2] != null) impactFx(h[2], h[1]); }
      if (P.t >= P.sim.dur) { R.dice.forEach(d => d.q.multiply(d.corr)); R.dice.forEach(d => d.corr = new R.T.Quaternion()); const then = P.then || afterLand; R.play = null; then(); }
    }
    R.renderer.render(R.scene, R.camera);
  }

  /* ---------------- Relances : les dés concernés sautent et retombent ---------------- */
  function undim() { if (!R) return; R.dice.forEach(d => { if (d.dim) { d.mesh.material.forEach(m => m.dispose()); d.mesh.material = matsFor(d.f); d.dim = false; } }); }
  function rethrow(idx, then) {
    if (!R) { setTimeout(then, 300); return; }
    const T = R.T; undim();
    const bodies = R.dice.map((d, i) => {
      const b = { sd: d.sd, s: d.s, r: d.r, pos: d.pos.clone(), q: d.q.clone(), w: new T.Vector3(), vel: new T.Vector3(), frozen: !idx.includes(i) };
      if (!b.frozen) { b.vel.set((Math.random() - 0.5) * 5, 10 + Math.random() * 3, (Math.random() - 0.5) * 5); const sp = 22; b.w.set((Math.random() - 0.5) * sp, (Math.random() - 0.5) * sp, (Math.random() - 0.5) * sp); }
      return b;
    });
    const sim = simulate(bodies);
    R.dice.forEach((d, i) => { d.corr = idx.includes(i) ? correction(d.sd, bodies[i].land, S.pending.values[i]) : new T.Quaternion(); });
    R.play = { sim, t: 0, hi: 0, then };
    clack(8);
  }
  // relances automatiques, avant le décompte
  function afterLand() {
    if (!S) return;
    const o = cur(), P = S.pending;
    if (S.step === "dmg" && o.twoH && has(S.p, FX.armesLourdes)) {
      const idx = P.values.map((v, i) => v <= 2 ? i : -1).filter(i => i >= 0);
      if (idx.length) {
        idx.forEach(i => { P.rr[i] = P.values[i]; P.values[i] = roll1(P.list[i]); });
        P.notes.push(`${cardName(FX.armesLourdes)} : ${idx.map(i => `${P.rr[i]} → ${P.values[i]}`).join(", ")}`);
        $("#dBar", S.el).innerHTML = `<div class="db-label">${esc(cardName(FX.armesLourdes))}</div><div class="db-line db-prev">${L(`${idx.length > 1 ? "Les dés sur 1 ou 2 sont relancés" : "Le dé sur 1 ou 2 est relancé"}`, `${idx.length > 1 ? "Dice on 1 or 2 are rerolled" : "The die on 1 or 2 is rerolled"}`)}</div>`;
        if (R) idx.forEach(i => { const d = R.dice[i]; d.mesh.material = d.mesh.material.map(m => { const c = m.clone(); c.emissive = new R.T.Color(0xe3953f); c.emissiveIntensity = 0.35; return c; }); d.dim = true; });
        setTimeout(() => { if (S) rethrow(idx, finish); }, 650);
        return;
      }
    }
    finish();
  }
  function paintRR(list) {
    const box = S && $("#dRR", S.el); if (!box) return;
    box.innerHTML = list.map(r => `<button class="btn ghost small" data-rr="${r.k}"${r.off ? " disabled" : ""}>↻ ${esc(r.t)}</button>`).join("");
  }
  // relances au choix, proposées une fois le résultat connu
  function offerRerolls() {
    const o = cur(), P = S.pending, out = [];
    if (S.step !== "atk") { paintRR(out); return; }
    if (has(S.p, FX.chance) && P.values[P.kept] === 1 && !P.usedChance)
      out.push({ k: "chance", t: used(FX.chance) ? L(`${cardName(FX.chance)} : déjà utilisée (repos court)`, `${cardName(FX.chance)}: already used (short rest)`) : L(`${cardName(FX.chance)} : relancer ce 1 (1/C.R.)`, `${cardName(FX.chance)}: reroll this 1 (1/S.R.)`), off: used(FX.chance) });
    if (o.kind === "test" && has(S.p, FX.expertise) && !P.usedExpertise)
      out.push({ k: "expertise", t: used(FX.expertise) ? L(`${cardName(FX.expertise)} : déjà utilisée (repos court)`, `${cardName(FX.expertise)}: already used (short rest)`) : L(`${cardName(FX.expertise)} : relancer si raté, test couvert par un Domaine (1/C.R.)`, `${cardName(FX.expertise)}: reroll if failed and a Domain covers it (1/S.R.)`), off: used(FX.expertise) });
    if (o.kind === "test" && has(S.p, FX.tenacite) && !P.usedTenacite && left(FX.tenacite) > 0)
      out.push({ k: "tenacite", t: L(`${abilName(FX.tenacite)} : +2 si le test est raté (${leftTxt(FX.tenacite)})`, `${abilName(FX.tenacite)}: +2 if the check failed (${leftTxt(FX.tenacite)})`) });
    if (o.kind === "save" && has(S.p, FX.anneau) && !P.usedAnneau && left(FX.anneau) > 0)
      out.push({ k: "anneau", t: L(`${abilName(FX.anneau)} : +2 à la Défense (${leftTxt(FX.anneau)})`, `${abilName(FX.anneau)}: +2 to the Defense (${leftTxt(FX.anneau)})`) });
    const tw = twistPower();
    if (tw && o.kind !== "free" && has(S.p, FX.litanie) && !P.usedTwist) {
      const cost = num(tw.cost), left = ardeurLeft();
      out.push({ k: "twist", t: `${tw.n} : ${L("relancer le jet", "reroll the roll")} (${cost} ${L("Ardeur", "Resolve")}${left < cost ? L(", pas assez", ", not enough") : ""})`, off: left < cost });
    }
    paintRR(out);
  }
  function manualReroll(k) {
    if (!S || S.phase !== "shown" || S.step !== "atk") return;
    audioInit();
    const P = S.pending, v = P.values, p = S.p;
    let idx, note;
    if (k === "chance") { if (used(FX.chance)) return; idx = [P.kept]; spend(FX.chance); P.usedChance = true; note = cardName(FX.chance); }
    else if (k === "expertise") { if (used(FX.expertise)) return; idx = v.map((_, i) => i); spend(FX.expertise); P.usedExpertise = true; note = cardName(FX.expertise); }
    else if (k === "tenacite" || k === "anneau") {   // +2 au résultat, sans relancer
      const id = FX[k]; if (left(id) <= 0) return; spend(id); P[k === "tenacite" ? "usedTenacite" : "usedAnneau"] = true;
      P.flat = (P.flat || 0) + 2; (P.flatRows = P.flatRows || []).push([abilName(id), cardName(id), 2]); P.notes.push(`${abilName(id)} : +2 · ${L("utilisation cochée", "use ticked")}`);
      S.next = "atk"; S.crit = false; paintRR([]); finish(); return;
    }
    else if (k === "twist") { const tw = twistPower(); if (!tw || ardeurLeft() < num(tw.cost)) return; idx = v.map((_, i) => i); p.ardeur.depense = num(p.ardeur.depense) + num(tw.cost); P.usedTwist = true; note = tw.n; }
    else return;
    S.dirty = true; if (typeof saveSoon === "function") saveSoon(S.sheet, 300);
    idx.forEach(i => { P.rr[i] = v[i]; v[i] = roll1(P.list[i]); });
    P.notes.push(`${note} : ${idx.map(i => `${P.rr[i]} → ${v[i]}`).join(", ")}`);
    S.next = "atk"; S.crit = false; S.phase = "rolling"; paintRR([]); paintOpts(); paintFoot();
    rethrow(idx, finish);
  }

  /* ---------------- Résultat : les chiffres s'envolent et s'additionnent ---------------- */
  function finish() {
    if (!S) return;
    const o = cur(), { values } = S.pending, step = S.step;
    let kept = -1, mod = 0, sum = 0, verdict = "", tone = "", label = "";
    if (step === "atk") {
      kept = values.reduce((k, v, i) => (S.adv >= 0 ? v > values[k] : v < values[k]) ? i : k, 0);
      const ab = actBonus(o), a = actOf(o);
      mod = o.hit + S.bonus + ab.sum + (S.limUsed ? S.limUsed.hit : 0) + (S.pending.flat || 0);
      const nat = values[kept];
      S.pending.kept = kept;
      S.pending.notes = S.pending.notes.filter(n => !n.startsWith(L("Coup sûr", "Reliable")));
      if (o.kind === "test" && S.reliable && has(S.p, FX.filou) && nat < 10) { S.pending.floor = nat; S.pending.notes.push(L(`Coup sûr : ${nat} compte comme 10`, `Reliable: ${nat} counts as 10`)); }
      else S.pending.floor = null;
      sum = S.pending.floor != null ? 10 : nat;
      const tot = sum + mod;
      label = `${a ? actName(a) + " · " : ""}${withKind(o)}`;
      if (ab.parts.length) { S.pending.notes = S.pending.notes.filter(n => !n.startsWith("± ")); S.pending.notes.unshift("± " + partsTxt(ab)); }
      if (o.kind === "atk" && nat === 20) { verdict = o.brutal ? L("20 naturel : coup critique ! L'attaque touche ; arme Brutale, les dés de dégâts sont lancés trois fois.", "Natural 20: critical hit! The attack hits; Brutal weapon, damage dice are rolled three times.") : L("20 naturel : coup critique ! L'attaque touche, les dés de dégâts sont lancés deux fois.", "Natural 20: critical hit! The attack hits, and damage dice are rolled twice."); tone = "crit"; }
      else if (o.kind === "atk" && nat === 1) { verdict = L("1 naturel : l'attaque échoue.", "Natural 1: the attack misses."); tone = "fumble"; }
      else verdict = o.kind === "atk" ? L(`Touche si la Défense de la cible est de ${tot} ou moins.`, `Hits if the target's Defense is ${tot} or less.`) : o.kind === "save" ? L(`Sauvegarde réussie si le DD est de ${tot} ou moins.`, `Save succeeds if the DC is ${tot} or less.`) : L(`Réussi si le DD est de ${tot} ou moins.`, `Succeeds if the DC is ${tot} or less.`);
    } else if (step === "eff") {
      mod = o.dmod + S.bonus; sum = values.reduce((a, b) => a + b, 0);
      label = `${o.n} · ${o.heal ? L("soins", "healing") : L("dégâts", "damage")}`;
      verdict = o.heal ? L(`${Math.max(0, sum + mod)} PV récupérés.`, `${Math.max(0, sum + mod)} HP regained.`) : L(`${Math.max(0, sum + mod)} dégâts.`, `${Math.max(0, sum + mod)} damage.`);
    } else if (step === "dmg") {
      mod = o.dmod + (S.limUsed ? S.limUsed.dmg : 0); sum = values.reduce((a, b) => a + b, 0);
      label = `${o.n} · ${L("dégâts", "damage")}${S.crit ? L(" · critique", " · critical") : ""}`;
      verdict = L(`${Math.max(0, sum + mod)} dégâts${S.crit ? " (critique)" : ""}.`, `${Math.max(0, sum + mod)} damage${S.crit ? " (critical)" : ""}.`);
    } else {
      mod = S.bonus; sum = values.reduce((a, b) => a + b, 0); label = `${L("Dés libres", "Free dice")} · ${diceTxt(S.pending.list)}`;
    }
    const total = step === "dmg" || step === "eff" ? Math.max(0, sum + mod) : sum + mod;
    // objet consommable utilisé : on retire une charge (le slot se vide à la dernière) ; une potion rend ses PV au Porteur
    if (S.consume && (step === "eff" || step === "free" || step === "atk")) {
      const C = S.consume; S.consume = null;
      const sl = S.p.equip.objet[C.i], c = G.byId[C.id];
      if (sl && sl.c === C.id) { sl.n = (sl.n || 1) - 1; if (sl.n <= 0) S.p.equip.objet[C.i] = { c: "", n: 1 }; }
      let note = L(`Consommé : ${c ? c.n : ""}`, `Used: ${c ? c.n : ""}`) + (sl && sl.c === C.id ? L(` · reste ×${sl.n}`, ` · ×${sl.n} left`) : L(" · dernier", " · last one"));
      if (step === "eff" && o.heal) {
        const max = Math.max(0, totals(S.p).HP), cur = S.p.pv?.actuel ?? max, nv = Math.min(max, cur + total);
        S.p.pv = { ...(S.p.pv || {}), actuel: nv }; note += L(` · PV ${cur} → ${nv}`, ` · HP ${cur} → ${nv}`);
      }
      S.pending.notes = [...(S.pending.notes || []), note];
      S.dirty = true; if (typeof saveSoon === "function") saveSoon(S.sheet, 200);
    }
    // fond de la barre : emplacements vides, remplis par les chiffres qui s'envolent
    const bar = $("#dBar", S.el), w = mod ? whyAttr(o, step, S.limUsed ? S.limUsed.rows : [], S.pending.flatRows, label) : "";
    S.pending.why = w;
    bar.innerHTML = `<div class="db-label"${w}>${esc(label)}</div><div class="db-line">${values.map((v, i) => `<span class="ds${kept >= 0 && i !== kept ? " drop" : ""}${kept === i && values.length > 1 ? " keep" : ""}" data-i="${i}"></span>`).join(values.length > 1 && kept < 0 ? `<i class="dop">+</i>` : "")}${mod ? `<i class="dop dmodop"${w}>${mod > 0 ? "+" : "−"}</i><span class="dmod${mod < 0 ? " neg" : ""}"${w}>${Math.abs(mod)}</span>` : ""}<i class="dop deq">=</i><b class="dtot">${sum}</b></div><div class="db-verdict ${tone}"></div>${S.pending.notes.length ? `<div class="db-notes">${S.pending.notes.map(esc).join(" · ")}</div>` : ""}`;
    const trayR = $("#dTray", S.el).getBoundingClientRect(), fly = $("#dFly", S.el);
    const at = i => {
      if (R && R.dice[i]) { const v = R.dice[i].pos.clone(); v.y += R.dice[i].r; v.project(R.camera); return [(v.x + 1) / 2 * trayR.width, (1 - v.y) / 2 * trayR.height]; }
      return [trayR.width * (0.3 + 0.4 * (values.length > 1 ? i / (values.length - 1) : 0.5)), trayR.height * 0.62];
    };
    let land = 0; const stagger = Math.min(110, 700 / values.length);
    values.forEach((v, i) => {
      const slot = $(`.ds[data-i="${i}"]`, bar), [x0, y0] = at(i), sr = slot.getBoundingClientRect();
      const x1 = sr.left + sr.width / 2 - trayR.left, y1 = sr.top + sr.height / 2 - trayR.top;
      const n = document.createElement("span"); n.className = "fly-n" + (kept >= 0 && i !== kept ? " drop" : "") + (step === "atk" && v === 20 && i === kept ? " crit" : step === "atk" && v === 1 && i === kept ? " fumble" : ""); n.textContent = v;
      fly.appendChild(n);
      const anim = n.animate([
        { transform: `translate(${x0}px,${y0}px) translate(-50%,-50%) scale(.4)`, opacity: 0 },
        { offset: 0.22, transform: `translate(${x0}px,${y0 - 34}px) translate(-50%,-50%) scale(1.9)`, opacity: 1 },
        { transform: `translate(${x1}px,${y1}px) translate(-50%,-50%) scale(1)`, opacity: 1 }
      ], { duration: 720, delay: 120 + i * stagger, easing: "cubic-bezier(.25,.75,.3,1)", fill: "both" });
      anim.onfinish = () => {
        n.remove(); const old = S && S.pending.rr[i], fl = i === kept && S && S.pending.floor != null;
        slot.innerHTML = (old != null ? `<small class="rr-old">${old}</small>` : "") + (fl ? `<small class="rr-old">${v}</small>10` : v); slot.classList.add("in"); clack(4); if (++land === values.length) after(); };
    });
    const after = () => {
      if (!S) return;
      const line = $(".db-line", bar), tot = $(".dtot", bar);
      setTimeout(() => { if (!S) return; line.classList.add("mods"); }, 120);
      setTimeout(() => {
        if (!S) return; line.classList.add("done");
        const from = sum, t0 = performance.now();
        const tick = () => { if (!S) return; const k = Math.min(1, (performance.now() - t0) / 420); tot.textContent = Math.round(from + (total - from) * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(tick); else { tot.classList.add("pop"); $(".db-verdict", bar).textContent = verdict; if (!natK) chime("ok"); } };
        tick();
      }, mod ? 520 : 260);
    };
    const nat = step === "atk" && kept >= 0 ? values[kept] : 0, natK = nat === 20 ? "n20" : nat === 1 ? "n1" : "";
    if (natK) natFx(natK, kept);
    const flash = tone || (natK === "n20" ? "crit" : natK === "n1" ? "fumble" : "");
    if (flash) { const tr = $("#dTray", S.el); tr.classList.remove("crit", "fumble"); void tr.offsetWidth; tr.classList.add(flash); }
    // dés écartés (avantage/désavantage) estompés, dé gardé mis en valeur
    if (R && kept >= 0 && values.length > 1) R.dice.forEach((d, i) => { if (i !== kept) { d.dim = true; d.mesh.material = d.mesh.material.map(m => { const c = m.clone(); c.transparent = true; c.opacity = 0.38; return c; }); } });
    // suite : dégâts après une attaque qui peut toucher
    S.phase = "shown";
    const hasDmg = o.kind === "atk" && o.dmg.length;
    if (step === "atk" && hasDmg && tone !== "fumble") { S.next = "dmg"; S.crit = tone === "crit"; } else { S.next = "atk"; if (step === "dmg") S.crit = false; }
    const show = (v, i) => (S.pending.rr[i] != null ? `<s>${S.pending.rr[i]}</s>→` : "") + v + (i === kept && S.pending.floor != null ? "→10" : "");
    const fmt = values.map((v, i) => kept >= 0 && values.length > 1 && i !== kept ? `<s>${show(v, i)}</s>` : show(v, i)).join(kept >= 0 ? ", " : " + ");
    addLog(`<b>${esc(label)}</b> <span>${fmt}${mod ? ` <span${S.pending.why || ""}>${mod > 0 ? "+" : "−"} ${Math.abs(mod)}</span>` : ""} = <b>${total}</b>${tone === "crit" ? " ★" : tone === "fumble" ? " ✗" : ""}</span>`);
    if (step === "atk") { S.use = { ...S.use, visee: false, pointFaible: false }; }
    if (step === "dmg") { S.use = { ...S.use, frappe: false, colere: false }; }
    paintOpts(); paintFoot(); offerRerolls();
  }

  return { open, close, options, parseDice, FX, why: id => WHY.get(id) || null, _etat: () => ({ S, R }), _test: { natFx: (k, i) => natFx(k, i), solid: f => solid(f), correction: (sd, l, v) => correction(sd, l, v) } };
})();
window.addEventListener("hashchange", () => DiceUI.close());
