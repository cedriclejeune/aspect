/* Porteurs · Fiches de personnage
   Le manuel est partagé par lien public : seul le MJ (propriétaire) écrit dans la base.
   - Fiche complète : mj/pj-<id> (lisible par le MJ seul : or, Sac, pierres, Runes, PV exacts, carte de Porteur).
   - Vue publique : table/<id> (lisible par tous : nom, Vocation, équipement porté, blessures, état général).
   - Les joueurs gardent leurs Porteurs sur leur appareil et les envoient au MJ par code ; l'import met à jour la fiche (même id). */
"use strict";

const SLOT_DEF = [
  ["armure", "Armure", ["Armor"]],
  ["main", "Mains", ["Weapon", "Shield", "Instrument"]],
  ["bijou", "Bijou", ["Jewelry", "Bijou"]],   // tk des cartes Bijou du dépôt : « Jewelry »
  ["objet", "Objets", ["Spellbook", "Recipe", "Consumable"]],
  ["rune", "Runes", ["Trait", "Technique", "Domain", "Divine", "Glamour", "Nature", "Pact"]]
];
const POWER_TYPES = ["Divine", "Glamour", "Nature", "Pact"];   // types de carte (tk), indépendants de la langue
const TOTAL_KEYS = ["STR", "DEX", "INT", "WIL", "STRd", "DEXd", "INTd", "WILd", "HP", "SPD"];
const num = v => { const n = parseFloat(String(v ?? "").replace("−", "-").replace(",", ".")); return isNaN(n) ? 0 : n; };
const sign = n => (n >= 0 ? "+" : "") + n;
const clone = o => JSON.parse(JSON.stringify(o));
const COND = { indemne: "Indemne", blesse: "Blessé", grave: "Gravement blessé", aterre: "À terre" };

/* Un Porteur peut jouer dans plusieurs campagnes : p.campagnes (p.campagne = la première, pour la carte, le lore et le carnet) */
const campsOf = p => Array.isArray(p?.campagnes) ? p.campagnes.filter(Boolean) : (p?.campagne ? [p.campagne] : []);
const inCampOf = (p, cid) => campsOf(p).includes(cid);
const Sheets = { work: {}, me: null, myName: "", dm: false, db: null, table: {}, local: [], status: "loading", timers: {}, queue: {} };

/* ---------- Stockage ---------- */
function loadLocal() { try { Sheets.local = JSON.parse(localStorage.getItem("porteurs.fiches") || "[]"); } catch (e) { Sheets.local = Sheets.local || []; } }
function saveLocal() { try { localStorage.setItem("porteurs.fiches", JSON.stringify(Sheets.local)); return true; } catch (e) { toast("Cet appareil n'a pas pu garder la fiche. Copiez son code pour ne pas la perdre."); return false; } }
function playerName() { try { return localStorage.getItem("porteurs.joueur") || ""; } catch (e) { return ""; } }
function setPlayerName(n) { try { localStorage.setItem("porteurs.joueur", n); } catch (e) { } }
async function initSheets() {
  loadLocal();
  const done = s => { Sheets.status = s; refreshSheets(); };
  if (!window.claude?.use) return done("local");
  let db = null, user = null;
  try { [db, user] = await Promise.all([window.claude.use("db"), window.claude.use("user")]); } catch (e) { }
  Sheets.db = db; Sheets.user = user;
  if (!db) return done("local");
  try { Sheets.me = user ? await user.id() : null; } catch (e) { }
  try { const me = user ? await user.me() : null; Sheets.myName = me?.name || ""; } catch (e) { }
  try { Sheets.dm = !!(user && await user.canEdit()); } catch (e) { Sheets.dm = false; }
  const timer = setTimeout(() => { if (Sheets.status === "loading") done("slow"); }, 10000);
  db.collection("table").onSnapshot(snap => {
    clearTimeout(timer);
    const next = {}; snap.docs.forEach(d => { next[d.id] = d.data(); });
    Sheets.table = next;
    if (!snap.metadata.fromCache) Sheets.status = "live";
    refreshSheets();
  }, () => { clearTimeout(timer); done("error"); });
  if (Sheets.dm) migrateOld(db);
}
/* Ancien format (fiches/<compte>, lisible par tous) : passe dans mj/ + table/, puis disparaît */
async function migrateOld(db) {
  try {
    const snap = await db.collection("fiches").get();
    for (const d of snap.docs) {
      for (const p of (d.data().persos || [])) await writeDM(clone(p), Sheets.myName);
      await db.doc("fiches/" + d.id).delete();
    }
  } catch (e) { }
}
const dmEntries = () => Object.entries(Store.mj || {}).filter(([k]) => k.startsWith("pj-")).map(([, d]) => d).filter(d => d && d.p);
/* Toutes les fiches visibles : {kind: local | dm | pub, p, joueur} ; pub = vue publique seulement */
function allSheets() {
  const out = [], seen = new Set();
  Sheets.local.forEach(p => { out.push({ kind: "local", local: true, p, joueur: playerName() }); seen.add(p.id); });
  if (Sheets.dm) dmEntries().forEach(d => { if (!seen.has(d.p.id)) { out.push({ kind: "dm", p: d.p, joueur: d.joueur || "" }); seen.add(d.p.id); } });
  Object.values(Sheets.table).forEach(t => { if (t && t.id && !seen.has(t.id)) out.push({ kind: "pub", p: t, joueur: t.joueur || "" }); });
  return out;
}
const findSheet = id => allSheets().find(s => s.p.id === id);
const canEditSheet = s => s.kind === "local" || (s.kind === "dm" && Sheets.dm);
// fiche qui lance un sort d'un livre : celle qui est affichée si elle porte le livre, sinon la première fiche modifiable qui le porte
function sheetWithBook(bookId) {
  const withWork = s => s && Sheets.work[s.p.id] ? { ...s, p: Sheets.work[s.p.id] } : s;
  const has = s => s && canEditSheet(s) && equipped(s.p).some(c => c.id === bookId);
  const h = decodeURIComponent(location.hash.slice(1)), m = h.match(/^p-(.+?)(?:--|$)/) || h.match(/^c-.+?--(?:p-)?(.+?)$/);
  const here = m && withWork(findSheet(m[1]));
  if (has(here)) return here;
  return withWork(allSheets().find(has)) || null;
}
function condition(p) {
  const q = normalize(clone(p)), max = Math.max(1, totals(q).HP), cur = q.pv.actuel ?? max;
  return cur <= 0 ? "aterre" : cur >= max ? "indemne" : cur > max / 2 ? "blesse" : "grave";
}
function projection(p, joueur) {
  const q = normalize(clone(p));
  return { id: q.id, nom: q.nom, vocation: q.vocation || "", campagne: campsOf(q)[0] || "", campagnes: campsOf(q), joueur: joueur || "", cond: condition(q),
    equip: { armure: q.equip.armure, main: q.equip.main, bijou: q.equip.bijou, objet: q.equip.objet.map(o => cardId(o)) }, blessures: q.blessures || [], maj: q.maj || "" };
}
function dbWrite(path, body, del) {
  const prev = Sheets.queue[path] || Promise.resolve();
  const p = prev.catch(() => { }).then(() => del ? Sheets.db.doc(path).delete() : Sheets.db.doc(path).set(body));
  Sheets.queue[path] = p;
  return p.catch(e => { toast(e?.code === "quota_exceeded" ? "La base est pleine : supprimez une fiche." : "L'enregistrement a échoué. Réessayez dans un instant."); throw e; });
}
async function writeDM(p, joueur) {
  await dataReady;  // l'état (indemne, blessé…) se calcule avec les cartes : elles doivent être chargées
  p.maj = p.maj || new Date().toISOString();
  Store.mj["pj-" + p.id] = { p, joueur: joueur || "", maj: p.maj };   // affichage immédiat
  await dbWrite("mj/pj-" + p.id, { p, joueur: joueur || "", maj: p.maj });
  await dbWrite("table/" + p.id, projection(p, joueur));
}
async function persist(s) {
  s.p.maj = new Date().toISOString();
  delete Sheets.work[s.p.id];
  if (s.kind === "local") { const i = Sheets.local.findIndex(x => x.id === s.p.id); if (i >= 0) Sheets.local[i] = s.p; else Sheets.local.push(s.p); saveLocal(); return; }
  if (s.kind === "dm" && Sheets.dm) return writeDM(s.p, s.joueur);
}
/* Écriture regroupée : une seule par pause de saisie */
function saveSoon(s, ms = 700) { Sheets.work[s.p.id] = s.p; paintRail(s); clearTimeout(Sheets.timers[s.p.id]); Sheets.timers[s.p.id] = setTimeout(() => persist(s), ms); }
async function removeSheet(s) {
  if (s.kind === "local") { Sheets.local = Sheets.local.filter(x => x.id !== s.p.id); saveLocal(); return; }
  delete Store.mj["pj-" + s.p.id]; delete Sheets.table[s.p.id];
  await dbWrite("mj/pj-" + s.p.id, null, true); await dbWrite("table/" + s.p.id, null, true);
}
function refreshSheets() {
  const h = location.hash.slice(1);
  if (h === "" || h === "accueil") { if (!$("#sheet").classList.contains("on")) renderHome(); }   // les Porteurs sous chaque campagne
  else if (h.startsWith("p-") && !$("#sheet").classList.contains("on") && !(document.activeElement && $("#v-perso").contains(document.activeElement) && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))) renderSheet(h.slice(2).split("--"), true);
  else if (h.startsWith("c-") && (h.includes("--perso") || h.includes("--compagnie") || h.includes("--carnet"))) refreshCamp();
  else if (h === "porteurs" || h === "fiches") renderSheets();
  else if (h === "campagnes") renderCampList();
}

/* ---------- Codes de partage (joueur → MJ) ---------- */
async function packCode(bundle) {
  const json = JSON.stringify({ v: 2, ...bundle });
  try {
    if (typeof CompressionStream === "undefined") throw 0;
    const buf = await new Response(new Blob([json]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer();
    let bin = ""; new Uint8Array(buf).forEach(b => bin += String.fromCharCode(b));
    return "PORTEURS2Z:" + btoa(bin);
  } catch (e) { return "PORTEURS2:" + btoa(unescape(encodeURIComponent(json))); }
}
async function unpackCode(raw) {
  raw = raw.replace(/\s+/g, "");
  if (raw.startsWith("PORTEURS2Z:")) {
    const bin = atob(raw.slice(11)), bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
    return JSON.parse(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text());
  }
  if (raw.startsWith("PORTEURS2:")) return JSON.parse(decodeURIComponent(escape(atob(raw.slice(10)))));
  const p = JSON.parse(decodeURIComponent(escape(atob(raw.replace(/^PORTEUR:/, "")))));  // ancien code : un seul Porteur
  return { v: 1, sheets: [p] };
}
/* Ce qu'un joueur envoie : ses Porteurs choisis, et ses notes et entrées qui ne sont pas « moi seul » */
async function bundleFor(sheets) {
  const camps = new Set(sheets.flatMap(campsOf));
  const share = x => x.vis !== "moi" && (!x.campagne || camps.has(x.campagne) || !camps.size);
  return packCode({ joueur: playerName(), sheets, notes: Carnet.local.notes.filter(share), ents: Carnet.local.ents.filter(share) });
}
/* Les fiches déjà là et modifiées après la date du code : les remplacer effacerait des changements plus récents */
function staleIn(b) {
  const mine = id => Sheets.dm ? Store.mj["pj-" + id]?.p : Sheets.local.find(x => x.id === id);
  return (b.sheets || []).filter(p => p?.id && mine(p.id)?.maj && (!p.maj || mine(p.id).maj > p.maj)).map(p => p.id);
}
async function importBundle(b, skip = [], cid = "") {
  const sheets = (b.sheets || []).filter(p => p && typeof p.nom === "string" && !skip.includes(p.id)).map(p => normalize(p));
  let n = 0;
  if (Sheets.dm) {
    // importé depuis la page d'une campagne : la fiche y entre (et apparaît dans « Fiches des joueurs »)
    if (cid) sheets.forEach(p => { p.campagnes = [...new Set([...campsOf(p), cid])]; p.campagne = p.campagnes[0]; });
    for (const p of sheets) { p.id = p.id || uid("pj"); await writeDM(p, b.joueur || ""); n++; }
    await Carnet.importFrom(b);
  } else {
    sheets.forEach(p => { p.id = p.id || uid("pj"); const i = Sheets.local.findIndex(x => x.id === p.id); if (i >= 0) Sheets.local[i] = p; else Sheets.local.push(p); n++; });
    saveLocal();
  }
  return { n, notes: (b.notes || []).length + (b.ents || []).length, first: sheets[0] };
}

/* ---------- Règles de calcul ---------- */
function newCharacter(nom, vocation, campagne) {
  const potion = G.cards.find(c => c.en === "Potion of Healing"), pouch = G.cards.find(c => c.en === "Coin Pouch");
  return {
    id: uid("pj"), nom, vocation, campagne: campagne || "", campagnes: campagne ? [campagne] : [], cree: new Date().toISOString(),
    equip: { armure: [""], main: ["", ""], bijou: [""], objet: [{ c: potion?.id || "", n: 1 }, { c: "", n: 1 }], rune: [{ c: "", d: false }, { c: "", d: false }, { c: "", d: false }] },
    runeSlots: 3, extras: [], blessures: [], ajust: {},
    pv: { actuel: null, temp: 0 }, morts: { ok: 0, ko: 0 }, sorts: { depense: 0, bonus: 0 }, ardeur: { depense: 0, bonus: 0 },
    sac: pouch ? [{ c: pouch.id, n: 1, t: "" }] : [], pierres: [{ r: "" }, { r: "" }, { r: "" }], or: 50, babioles: "",
    identite: { age: "", peuple: "", apparence: "", personnalite: "", ambition: "", peur: "", passe: "", notes: "" }, liens: []
  };
}
function slotCount(p, k) {
  const x = p.extras || [];
  return { armure: 1, main: 2 + (x.includes("Troisième Main") ? 1 : 0), bijou: 1 + (x.includes("Second Bijou") ? 1 : 0), objet: 2 + (x.includes("Grand Sac à dos") ? 1 : 0), rune: Math.max(3, Math.min(8, p.runeSlots || 3)) }[k];
}
/* Portrait d'un Porteur : la tête de son modèle (Bearers Model Sheets) quand son nom en a un, sinon l'art de sa Vocation */
const PORTRAITS = { "far reacher": "far-reacher", "hilda": "hilda", "kramus": "kramus", "zoub": "zoub", "zug": "zoub", "zub": "zoub", "chadbjorn": "chadbjorn" };
function portraitOf(p) {
  const k = norm(p.nom).replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();
  const id = PORTRAITS[k] || Object.entries(PORTRAITS).find(([n]) => k.split(" ").includes(n) || k.startsWith(n))?.[1];
  if (id) return { src: `img/pj/${id}.webp`, full: `img/pj/full/${id}.webp`, pj: true };
  const voc = G.byId[p.vocation]; return voc?.art ? { src: voc.art, pj: false } : null;
}
// image du portrait dans un cadre ; l'art de Vocation se fond sur le vélin, le portrait garde ses couleurs
const portraitImg = (p, r = 12) => { const pt = portraitOf(p); return pt ? `<img src="${pt.src}" alt=""${pt.full ? ` data-full="${pt.full}" data-nom="${esc(p.nom)}"` : ""} loading="lazy" style="width:100%;height:100%;object-fit:cover;border-radius:${r}px;${pt.pj ? "" : "mix-blend-mode:multiply;"}background:var(--vellum)">` : ""; };
/* Portrait en grand : au survol de la souris, une carte flottante ; au clic sur l'icône de la fiche, une image plein écran */
(() => {
  let pop = null, tmr = 0;
  const fine = () => matchMedia("(hover: hover) and (pointer: fine)").matches;
  const hide = () => { clearTimeout(tmr); if (pop) { const p = pop; pop = null; p.classList.remove("on"); setTimeout(() => p.remove(), 180); } };
  const show = img => {
    hide();
    const r = img.getBoundingClientRect(), el = document.createElement("div");
    el.className = "pj-pop"; el.innerHTML = `<img src="${img.dataset.full}" alt=""><b>${img.dataset.nom || ""}</b>`;
    document.body.appendChild(el);
    const W = 260, H = 300, x = Math.min(innerWidth - W - 10, Math.max(10, r.left + r.width / 2 - W / 2)), below = r.bottom + H + 14 < innerHeight;
    el.style.left = x + "px"; el.style.top = (below ? r.bottom + 10 : Math.max(10, r.top - H - 10)) + "px";
    requestAnimationFrame(() => el.classList.add("on")); pop = el;
  };
  document.addEventListener("mouseover", e => { if (!fine()) return; const img = e.target.closest?.("img[data-full]"); if (img) { clearTimeout(tmr); tmr = setTimeout(() => show(img), 120); } });
  document.addEventListener("mouseout", e => { const img = e.target.closest?.("img[data-full]"); if (img && !img.contains(e.relatedTarget)) hide(); });
  document.addEventListener("scroll", hide, { passive: true, capture: true });
  // clic : sur l'icône de la fiche (et partout où l'icône n'est pas un lien), l'image complète
  document.addEventListener("click", e => {
    const img = e.target.closest?.("img[data-full]"); if (!img) return;
    if (img.closest("[data-go]") && fine()) return;   // à la souris, un clic dans une liste ouvre la fiche
    e.preventDefault(); e.stopPropagation(); hide();
    const box = document.createElement("div"); box.className = "pj-full"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", img.dataset.nom || "Portrait");
    box.innerHTML = `<figure><img src="${img.dataset.full}" alt="${img.dataset.nom || ""}"><figcaption>${img.dataset.nom || ""}</figcaption></figure><button class="pj-x" aria-label="Fermer">✕</button>`;
    const close = () => { box.classList.remove("on"); document.removeEventListener("keydown", esc_); setTimeout(() => box.remove(), 200); };
    const esc_ = ev => { if (ev.key === "Escape") close(); };
    box.addEventListener("click", close); document.addEventListener("keydown", esc_);
    document.body.appendChild(box); requestAnimationFrame(() => box.classList.add("on"));
  }, true);
})();
function normalize(p) {
  p.campagnes = campsOf(p); p.campagne = p.campagnes[0] || "";
  p.equip = p.equip || {};
  SLOT_DEF.forEach(([k]) => {
    const n = slotCount(p, k), arr = p.equip[k] = (p.equip[k] || []).slice(0, n);
    while (arr.length < n) arr.push(k === "objet" ? { c: "", n: 1 } : k === "rune" ? { c: "", d: false } : "");
  });
  ["pv", "morts", "sorts", "ardeur", "identite", "ajust"].forEach(k => p[k] = p[k] || {});
  p.blessures = p.blessures || []; p.sac = p.sac || []; p.pierres = p.pierres || []; p.liens = p.liens || [];
  return p;
}
const cardId = v => typeof v === "string" ? v : v?.c || "";
function equipped(p, withDormant) {
  const out = [];
  SLOT_DEF.forEach(([k]) => (p.equip[k] || []).forEach(v => { const id = cardId(v); if (id && id !== "2H" && (withDormant || !v?.d)) out.push(G.byId[id]); }));
  return out.filter(Boolean);
}
function totals(p) {
  const voc = G.byId[p.vocation];
  const t = {}; TOTAL_KEYS.forEach(k => t[k] = num(voc?.strip?.[k]));
  [...equipped(p), ...(p.blessures || []).map(id => G.cards.find(c => (c.id || c.n) === id)).filter(Boolean)].forEach(c => TOTAL_KEYS.forEach(k => t[k] += num(c.strip?.[k])));
  if (!cardId(p.equip.armure?.[0])) t.SPD += LANG === "fr" ? 4 : 10;  // Emplacement d'Armure vide : +4 m (+10 ft)
  TOTAL_KEYS.forEach(k => t[k] += num(p.ajust?.[k]));
  return t;
}
/* D'où vient un total : la Vocation, chaque carte portée, les Blessures, l'emplacement d'Armure vide et l'ajustement manuel */
let WHY_P = null;  // le Porteur de la barre affichée, pour l'infobulle
function totalsWhy(p, k) {
  const en = LANG === "en", out = [], add = (n, src, v) => { if (v) out.push([n, src, v]); };
  if (k === "VIG") { add(en ? "Base" : "Base", "", 10); totalsWhy(p, "INT").forEach(r => out.push(r)); return out; }
  const voc = G.byId[p.vocation]; add(voc?.n, "Vocation", num(voc?.strip?.[k]));
  equipped(p).forEach(c => add(c.n, c.type || "", num(c.strip?.[k])));
  (p.blessures || []).map(id => G.cards.find(c => (c.id || c.n) === id)).filter(Boolean).forEach(c => add(c.n, en ? "Wound" : "Blessure", num(c.strip?.[k])));
  if (k === "SPD" && !cardId(p.equip.armure?.[0])) add(en ? "No armour" : "Sans armure", en ? "empty Armour slot" : "emplacement d'Armure vide", en ? 10 : 4);
  add(en ? "Manual adjustment" : "Ajustement manuel", en ? "Bearer tab" : "onglet Porteur", num(p.ajust?.[k]));
  return out;
}
function pools(p, t) {
  const voc = G.byId[p.vocation], eq = equipped(p);
  const books = eq.filter(c => c.tk === "Spellbook"), runes = eq.filter(c => POWER_TYPES.includes(c.tk));
  let sp = 0, ar = 0;
  if (books.length) sp = Math.max(0, ...books.map(c => c.sp || 0)) + Math.max(1, t.INT) + (voc?.en === "Sage" ? Math.floor(t.INT / 2) : 0);
  if (runes.length) ar = Math.max(0, ...runes.map(c => c.ar || 0)) + Math.max(1, t.WIL) + (voc?.en === "Hermit" ? Math.floor(t.WIL / 2) : 0);
  // « 1 Ardeur supplémentaire » (Amulette sacrée, Instrument, Bâton druidique…), « 1 point de sort supplémentaire » (Cristal arcanique…)
  const extra = re => eq.reduce((a, c) => { const m = String(c.text || "").match(re); return a + (m ? +m[1] : 0); }, 0);
  if (ar > 0) ar += extra(/(\d+) (?:Ardeur supplémentaire|extra Resolve)/i);
  if (sp > 0) sp += extra(/(\d+) (?:points? de sort supplémentaires?|extra spell points?)/i);
  return { sorts: sp + num(p.sorts.bonus), ardeur: ar + num(p.ardeur.bonus) };
}
function attacks(p, t) {
  const mod = { STR: t.STR, DEX: t.DEX, INT: t.INT, WIL: t.WIL }, out = [];
  (p.equip.main || []).forEach((v, i) => {
    const c = G.byId[cardId(v)]; if (!c || c.tk !== "Weapon") return;
    const ab = (c.abil?.length ? c.abil : ["STR"]).reduce((a, b) => mod[b] > mod[a] ? b : a);  // la plus haute des deux (6.6)
    out.push({ key: `w${i}-${c.id}`, n: c.n, id: c.id, hit: sign(num(c.hit) + mod[ab]), dmg: `${c.dmg} ${sign(mod[ab])}`.replace(" +0", ""), ab: symLabel(ab), kw: c.kw });
  });
  equipped(p).forEach(c => {
    if (c.satk) out.push({ key: c.id, n: c.n, id: c.id, hit: sign(mod[c.satk[0]] + c.satk[1]), dmg: c.tk === "Spellbook" ? "selon le sort" : "selon le pouvoir", ab: symLabel(c.satk[0]), kw: c.type });
  });
  return out;
}
/* Utilisations imprimées sur une abilité : « (2/C.R.) », « 1/L.R., … », « (½ VOL/C.R.) » (moitié arrondie à l'inférieur). */
const usedOf = (p, id) => num((p.uses || {})[id]);
function canEquip(p, c) {
  const voc = G.byId[p.vocation];
  if (!voc || !c.sym?.length || c.sym.length === 4) return true;
  return c.sym.some(s => voc.sym.includes(s));
}

/* ---------- Liste ---------- */
const condPill = c => `<span class="pill ${c === "indemne" ? "done" : c === "aterre" ? "secret" : "on"}">${COND[c] || ""}</span>`;
function sheetTile(s) {
  // les données de la base sont en lecture seule : on travaille sur une copie
  const p = s.kind === "pub" ? s.p : normalize(clone(s.p)), voc = G.byId[p.vocation], camps = campsOf(p).map(getCamp).filter(Boolean), camp = camps[0];
  const who = s.kind === "local" ? (window.PorteursAuth?.user ? "" : "Sur cet appareil") : s.joueur ? esc(s.joueur) : s.kind === "dm" ? "MJ" : "";
  const state = s.kind === "pub" ? condPill(p.cond) : (() => { const t = totals(p); return `<span><b>${p.pv.actuel ?? t.HP}</b>/${t.HP} PV</span>`; })();
  return `<button class="camp" data-go="p-${esc(p.id)}"><span class="cicon" style="background:${camp ? colorOf(camp) : "var(--givre)"}" aria-hidden="true">${portraitOf(p) ? portraitImg(p) : "ᛗ"}</span>
    <span><b>${esc(p.nom)}</b><small>${esc(voc?.n || "Sans Vocation")}${camps.length ? " · " + camps.map(x => esc(x.nom)).join(", ") : window.PorteursAuth?.camp ? " · aucune campagne" : ""}</small></span>
    <p class="minis" style="grid-column:1/-1">${state}${who ? `<span>${who}</span>` : ""}</p></button>`;
}
function renderSheets() {
  const v = $("#v-fiches");
  // site hébergé : vos Porteurs (les fiches complètes des joueurs, pour le MJ, sont dans l'onglet Compagnie de la campagne)
  const hosted = !!window.PorteursAuth?.camp;
  const all = allSheets(), mine = all.filter(s => s.kind === "local" || (!hosted && s.kind === "dm")), others = hosted ? [] : all.filter(s => s.kind === "pub");
  const asDM = Sheets.dm && !hosted;
  const status = asDM
    ? `<p class="notice">Vous êtes le MJ : vous voyez les fiches complètes. Les joueurs ne voient des autres que la vue publique (Vocation, équipement porté, blessures, état). Collez ici les codes que vos joueurs vous envoient : l'import met leur fiche à jour.</p>`
    : hosted
    ? `<p class="muted" style="font-size:.92rem;margin:0">Vos Porteurs vous suivent sur tous vos appareils. Chacun peut jouer dans une ou plusieurs campagnes (Options de la fiche) ; le MJ de chaque campagne voit sa fiche, les autres joueurs seulement la vue publique.</p>`
    : `<p class="notice">Vos Porteurs restent sur cet appareil. Pour qu'ils apparaissent à la table, ouvrez une fiche, puis Options → Envoyer au MJ, et transmettez-lui le code. Les autres joueurs ne verront que la vue publique : Vocation, équipement porté, blessures, état. Votre or, votre Sac et vos notes privées restent à vous.</p>`;
  v.innerHTML = `<div class="page-head"><div class="eyebrow">Cartes de Porteur et de Décompte</div><h1 class="title">Porteurs</h1>
    <p class="lede">Vocation, matériel, Runes, totaux, PV, Sac et pierres runiques. Les totaux se calculent seuls à partir des cartes équipées.</p></div>
    ${status}
    ${!hosted && !asDM ? `<label class="field" style="max-width:360px"><span>Votre nom de joueur</span><input type="text" id="pName" value="${esc(playerName())}" placeholder="Montré à la table avec vos Porteurs et vos notes" data-always="1"></label>` : ""}
    <div class="row" style="margin:14px 0 4px"><button class="btn" id="newPJ">+ Nouveau Porteur</button><button class="btn ghost" id="importPJ">${asDM ? "Importer le code d'un joueur" : "Importer un code"}</button></div>
    <h2 class="sec">${asDM ? "Fiches complètes" : "Mes Porteurs"} · ${mine.length}</h2>
    <div class="camp-grid">${mine.map(sheetTile).join("") || `<p class="empty">Aucun Porteur. Créez le premier : il commence avec le matériel de départ (13.1).</p>`}</div>
    ${others.length ? `<h2 class="sec">À la table · ${others.length}</h2><div class="camp-grid">${others.map(sheetTile).join("")}</div>` : ""}`;
  $("#newPJ").addEventListener("click", newCharacterForm);
  $("#importPJ").addEventListener("click", () => { if (hosted) Sheets._asPlayer = true; importForm(); });
  $("#pName")?.addEventListener("input", e => setPlayerName(e.target.value.trim()));
}
function newCharacterForm() {
  const voc = G.cards.filter(c => c.tk === "Calling");
  openForm({
    title: "Nouveau Porteur", values: { vocation: voc[0]?.id, campagne: campList()[0]?.id || "" },
    fields: [
      { k: "nom", label: "Nom", req: true },
      { k: "vocation", label: "Vocation", type: "select", opts: voc.map(c => [c.id, `${c.n} · ${c.sym.map(symLabel).join(" · ")}`]), hint: "Gardée à vie. Ses deux affinités décident du matériel et des Runes que vous pouvez équiper." },
      { k: "campagne", label: "Campagne", type: "select", opts: [["", "Aucune"], ...campList().map(c => [c.id, c.nom])], hint: "Vous pourrez en ajouter d'autres dans les Options de la fiche." }
    ],
    saveLabel: "Créer",
    onSave: async v => {
      const p = newCharacter(v.nom, v.vocation, v.campagne);
      const asDM = Sheets.dm && !window.PorteursAuth?.camp;   // site hébergé : un nouveau Porteur est toujours le vôtre
      await persist({ kind: asDM ? "dm" : "local", p, joueur: asDM ? "" : playerName() });
      setTimeout(() => go(`p-${p.id}--equipement`), 0);
    }
  });
}
function importForm() {
  openSheet(`<h3 class="st">${Sheets.dm ? "Importer le code d'un joueur" : "Importer un code"}</h3><p class="muted">${Sheets.dm ? "Collez le code reçu. Ses Porteurs sont mis à jour (ou ajoutés), avec les notes et les entrées du carnet qu'il partage." : "Collez un code copié depuis une fiche, par exemple pour retrouver un Porteur sur un autre appareil."}</p>
    <label class="field"><span>Code</span><textarea id="impCode" style="min-height:140px"></textarea></label><p class="notice" id="impErr" hidden></p>
    <div class="row" style="margin-top:10px"><button class="btn" id="impGo">Importer</button><button class="btn ghost" data-close-sheet>Annuler</button></div>`, body => {
    const er = $("#impErr", body), say = t => { er.hidden = false; er.textContent = t; };
    const h = decodeURIComponent(location.hash.slice(1)), cid = Sheets.dm && h.startsWith("c-") ? h.slice(2).split("--")[0] : "";
    const run = async (b, skip) => {
      try {
        const r = await importBundle(b, skip, cid);
        closeSheet(); toast(`${r.n} Porteur(s) et ${r.notes} note(s) ou entrée(s) importés.`);
        if (r.first) go("p-" + r.first.id); else refreshSheets();
      } catch (e) { say(`L'import a échoué : rien n'a été remplacé. Réessayez dans un instant.${e?.code ? ` (${e.code})` : ""}`); console.error(e); }
    };
    $("#impGo", body).addEventListener("click", async () => {
      let b;
      try { b = await unpackCode($("#impCode", body).value.trim()); if (!b || !Array.isArray(b.sheets)) throw 0; }
      catch (e) { say("Ce code n'est pas reconnu. Vérifiez qu'il a été copié en entier."); return; }
      const stale = staleIn(b);
      if (!stale.length) return run(b, []);
      // une fiche d'ici est plus récente que le code : demander avant d'effacer ces changements
      const names = b.sheets.filter(p => stale.includes(p.id)).map(p => esc(p.nom)).join(", ");
      er.hidden = false;
      er.innerHTML = `<b>${names}</b>${LANG === "en" ? ": the sheet here was changed after this code. Importing it would erase those changes." : " : la fiche d'ici a été modifiée après ce code. L'importer effacerait ces changements."}<span class="row" style="margin-top:8px;gap:8px"><button class="btn small" id="impKeep">Garder ma version</button><button class="btn small danger" id="impForce">Remplacer quand même</button></span>`;
      $("#impKeep", er).addEventListener("click", () => run(b, stale));
      $("#impForce", er).addEventListener("click", () => run(b, []));
    });
  });
}

/* ---------- Fiche ---------- */
const DICE_ICON = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M12 2 21 7v10l-9 5-9-5V7z"/><path d="M12 2 7.5 9.5h9zM3 7l4.5 2.5L3 17M21 7l-4.5 2.5L21 17M7.5 9.5 12 22l4.5-12.5M7.5 9.5 3 17h18l-4.5-7.5"/></svg>`;
const PTABS = [["combat", "Combat", "ᛏ"], ["equipement", "Équipement", "ᛉ"], ["sac", "Sac et or", "ᚠ"], ["porteur", "Porteur", "ᛗ"], ["carnet", "Notes et liens", "ᚹ"]];
function renderSheet(arg, soft) {
  const [id, tabRaw = "combat"] = arg;
  const v = $("#v-perso");
  const found = findSheet(id), s = found && Sheets.work[id] ? { ...found, p: Sheets.work[id] } : found;
  if (!s) { v.innerHTML = Sheets.status === "loading" ? `<p class="empty" style="padding-top:30px">Chargement de la fiche…</p>` : `<div class="page-head"><h1 class="title">Fiche introuvable</h1><p>Elle a peut-être été supprimée, ou elle est gardée sur un autre appareil.</p><button class="btn" data-go="fiches">Voir les fiches</button></div>`; return; }
  if (s.kind === "pub") return renderPublicSheet(s, v);
  const p = normalize(clone(s.p)); s.p = p;
  const ed = canEditSheet(s), tab = PTABS.some(t => t[0] === tabRaw) ? tabRaw : "combat";
  const voc = G.byId[p.vocation], camp = getCamp(p.campagne), mapCamp = typeof CarteUI !== "undefined" ? CarteUI.forSheet(p) : null;
  $("#crumb").textContent = "";  // le nom est déjà le titre de la page, juste dessous
  const y = soft ? window.scrollY : 0;
  v.innerHTML = `<div class="chead">${portraitOf(p) ? `<span class="cicon big" style="background:var(--vellum);overflow:hidden">${portraitImg(p, 0)}</span>` : `<span class="cicon big" style="background:var(--givre)">ᛗ</span>`}
      <div style="min-width:0;flex:1"><div class="eyebrow">${esc(voc?.n || "Sans Vocation")}${voc ? " · " + voc.sym.map(symLabel).join(" · ") : ""}${camp ? ` · <a href="#c-${esc(camp.id)}--perso" style="color:inherit">${esc(camp.nom)}</a>` : ""}</div><h1 class="title">${esc(p.nom)}</h1>
      <span class="muted" style="font-size:.85rem">${s.kind === "local" ? "Gardée sur cet appareil" : "Fiche complète, visible par le MJ seul"}${s.joueur ? " · " + esc(s.joueur) : ""}</span></div>
      <span class="row" style="gap:6px;flex-wrap:nowrap">${mapCamp ? `<button class="btn ghost small" id="sheetMap" aria-label="Carte de ${esc(mapCamp.nom)}">🗺 Carte</button>` : ""}<button class="btn ghost small" id="sheetMenu">Options</button></span></div>
    <div class="ctabs" id="ptabs"><div class="chips">${PTABS.map(([k, n, r]) => `<button class="chip" data-go="p-${esc(p.id)}--${k}" aria-pressed="${k === tab}"><span class="rune">${r}</span>${n}</button>`).join("")}</div></div>
    <div class="pwrap${railFolded() ? " rail-fold" : ""}" data-tab="${tab}"><div id="pbody"></div><aside class="prail" id="prail" aria-label="${LANG === "en" ? "Totals" : "Totaux"}"></aside></div>`;
  document.documentElement.style.setProperty("--ctabs", $("#ptabs").offsetHeight + "px");
  tabArrows($("#ptabs"));
  $("#prail").addEventListener("click", e => {
    if (e.target.closest("[data-railfold]")) { const f = !railFolded(); try { localStorage.setItem("porteurs.rail", f ? "plie" : ""); } catch (x) { } v.querySelector(".pwrap").classList.toggle("rail-fold", f); return; }
    const ck = e.target.closest("[data-check]"), sv = e.target.closest("[data-save]");
    if (ck) DiceUI.open(s, `t-${ck.dataset.check}`); else if (sv) DiceUI.open(s, `v-${sv.dataset.save}`);
  });
  $("#sheetMenu").addEventListener("click", () => sheetMenu(s, ed));
  $("#sheetMap")?.addEventListener("click", () => CarteUI.openFrom(mapCamp.id, location.hash.slice(1), p.nom));
  const body = $("#pbody");
  if (tab === "carnet") { Carnet.sheetPanel(p, body); }
  else {
    ({ combat: tabCombat, equipement: tabEquip, sac: tabSac, porteur: tabPorteur })[tab](s, body, ed);
    body.querySelectorAll("input,textarea,select").forEach(el => { if (!ed && !el.dataset.always) el.disabled = true; });
  }
  paintRail(s);
  foldSections(body, tab);
  if (soft) window.scrollTo(0, y);
}
/* Sections repliables : chaque titre de section d'une fiche ouvre ou ferme ce qui le suit, jusqu'au titre suivant ; l'état est gardé par onglet */
const FOLD_KEY = "porteurs.plis";
const foldState = () => { try { return JSON.parse(localStorage.getItem(FOLD_KEY) || "{}"); } catch (e) { return {}; } };
function foldSections(body, tab) {
  const run = () => {
    const st = foldState();
    body.querySelectorAll("h2.sec:not([data-fold])").forEach(h => {
      const parts = []; let n = h.nextElementSibling;
      while (n && !n.matches("h2.sec")) { parts.push(n); n = n.nextElementSibling; }
      const box = document.createElement("div"); box.className = "fold-body";
      h.after(box); parts.forEach(x => box.appendChild(x));
      const key = tab + "|" + h.textContent.replace(/\s*·\s*\d+(\s*\/\s*\d+)?$/, "").trim();
      h.dataset.fold = key; h.tabIndex = 0; h.setAttribute("role", "button");
      if (!h.querySelector(".fold-ico")) h.insertAdjacentHTML("afterbegin", '<span class="fold-ico" aria-hidden="true">▾</span>');
      const closed = !!st[key]; h.setAttribute("aria-expanded", !closed); box.hidden = closed;
    });
  };
  run();
  if (!body._foldObs) {
    body._foldObs = new MutationObserver(() => { if (body.querySelector("h2.sec:not([data-fold])")) run(); });
    body._foldObs.observe(body, { childList: true, subtree: true });
    const toggle = h => {
      const box = h.nextElementSibling; if (!box?.classList.contains("fold-body")) return;
      const closed = !box.hidden; box.hidden = closed; h.setAttribute("aria-expanded", !closed);
      const st = foldState(); if (closed) st[h.dataset.fold] = 1; else delete st[h.dataset.fold];
      try { localStorage.setItem(FOLD_KEY, JSON.stringify(st)); } catch (e) { }
    };
    body.addEventListener("click", e => { const h = e.target.closest("h2.sec[data-fold]"); if (h) toggle(h); });
    body.addEventListener("keydown", e => { const h = e.target.closest?.("h2.sec[data-fold]"); if (h && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); toggle(h); } });
  }
}
/* Barre des totaux (grand écran) : Tests et Sauvegardes à la verticale, mise à jour à chaque changement de la fiche ;
   une valeur qui change s'allume en vert (hausse) ou en rouge (baisse) avec l'écart */
const RAIL_LAST = {};
const RAIL_FULL = { STR: ["Force", "Strength"], DEX: ["Agilité", "Dexterity"], INT: ["Intelligence", "Intelligence"], WIL: ["Volonté", "Willpower"] };
/* Flèches sur une rangée d'onglets qui déborde : montre qu'on peut glisser de côté, et fait défiler au clic */
function tabArrows(bar) {
  const row = bar?.querySelector(".chips"); if (!row) return;
  const en = LANG === "en";
  bar.insertAdjacentHTML("beforeend", `<button class="tab-arr prev" aria-label="${en ? "Previous tabs" : "Onglets précédents"}" hidden>‹</button><button class="tab-arr next" aria-label="${en ? "More tabs" : "Plus d'onglets"}" hidden>›</button>`);
  const [pv, nx] = bar.querySelectorAll(".tab-arr");
  const upd = () => { const m = row.scrollWidth - row.clientWidth; pv.hidden = row.scrollLeft <= 2; nx.hidden = row.scrollLeft >= m - 2; bar.classList.toggle("more-l", !pv.hidden); bar.classList.toggle("more-r", !nx.hidden); };
  const go = d => row.scrollBy({ left: d * Math.max(120, row.clientWidth * .6), behavior: "smooth" });
  pv.addEventListener("click", () => go(-1)); nx.addEventListener("click", () => go(1));
  row.addEventListener("scroll", upd, { passive: true }); new ResizeObserver(upd).observe(row);
  const on = row.querySelector('[aria-pressed="true"]'); if (on && on.offsetLeft + on.offsetWidth > row.clientWidth) row.scrollLeft = on.offsetLeft - 40;
  requestAnimationFrame(upd);
}
/* Téléphone : la barre des totaux se replie en une fine languette (choix gardé sur l'appareil) */
function railFolded() { try { return localStorage.getItem("porteurs.rail") === "plie"; } catch (e) { return false; } }
function paintRail(s) {
  const el = document.getElementById("prail"); if (!el || !s?.p) return;
  const p = s.p, t = totals(p), last = RAIL_LAST[p.id], K = ["STR", "DEX", "INT", "WIL"], now = Date.now(); WHY_P = p;
  // écarts depuis le dernier affichage ; une sauvegarde suivie d'un nouveau rendu garde l'écart allumé quelques secondes
  let diff = {}; if (last) Object.keys(t).forEach(k => { if (t[k] !== last.t[k]) diff[k] = t[k] - last.t[k]; });
  const fresh = Object.keys(diff).length > 0;
  if (!fresh && last && now - last.at < 2500) diff = last.d;
  const dOf = k => diff[k] || 0;
  const row = (k, kind) => {
    const key = kind === "save" ? k + "d" : k, v = t[key], [ico, lbl] = STRIP_LBL[key], d = dOf(key);
    const big = kind === "save" ? v : sign(v), sub = kind === "save" ? `d20 ${sign(v - 10)}` : `d20 ${sign(v)}`;
    const en = LANG === "en", attr = kind === "save" ? `data-save="${k}" data-why="${key}" aria-label="${en ? "Save" : "Sauvegarde"} : d20 ${sign(v - 10)}"` : `data-check="${k}" data-why="${key}" aria-label="${en ? "Check" : "Test"} : d20 ${sign(v)}"`;
    const cls = `rr${kind === "test" ? " rt" : ""}${d > 0 ? " up" : d < 0 ? " down" : ""}`, name = `<span class="rl" data-noi18n><span class="full">${RAIL_FULL[k][LANG === "en" ? 1 : 0]}</span><span class="ab">${LANG === "en" ? k : symLabel(k)}</span></span>`;
    // Tests : une seule ligne, le nom aussi grand que le jet « d20 +2 » ; Sauvegardes : la Défense et son jet dessous
    if (kind === "test") return `<button class="${cls}" ${attr}><img src="symbols/${ico}.svg" alt="">${name}<b><span class="d20">d20</span> ${sign(v)}</b></button>`;
    return `<button class="${cls} rt" ${attr}><img src="symbols/${ico}.svg" alt="">${name}<b>${big}</b></button>`;
  };
  const hpd = dOf("HP"), spd = dOf("SPD");
  // Utilisations : chaque capacité limitée (Frappe ensorcelée, Rage, Anneau de garde…) et ce qu'il en reste avant le repos
  const uses = [G.byId[p.vocation], ...equipped(p)].filter(c => c && c.text).map(c => ({ c, u: usesOf(c, t) })).filter(x => x.u && x.u.max);
  // les points de sort en tête des utilisations : ils reviennent au long repos et se dépensent en lançant un sort (onglet Combat)
  const sp = pools(p, t).sorts, spLeft = Math.max(0, sp - num(p.sorts.depense));
  const spHtml = sp > 0 ? `<button class="ru${spLeft ? "" : " out"}" data-go="p-${esc(p.id)}--combat" title="${LANG === "en" ? "Spell points" : "Points de sort"} · ${spLeft}/${sp} · L.R."><span class="ru-n" data-noi18n>${LANG === "en" ? "Spell points" : "Points de sort"}</span><b>${spLeft}<small>/${sp}</small></b><em>L.R.</em></button>` : "";
  const usesHtml = uses.length || spHtml ? `<hr><h3><span class="full">Utilisations</span><span class="ab" data-noi18n>${LANG === "en" ? "Uses" : "Util."}</span></h3>${spHtml}${uses.map(({ c, u }) => { const left = Math.max(0, u.max - usedOf(p, c.id)), rest = u.court ? (LANG === "en" ? "S.R." : "C.R.") : (LANG === "en" ? "L.R." : "L.R."); return `<button class="ru${left ? "" : " out"}" data-card="${esc(c.id)}" title="${esc(c.n)} · ${left}/${u.max} · ${rest}"><span class="ru-n" data-noi18n>${esc(abilityName(c))}</span><b>${left}<small>/${u.max}</small></b><em>${rest}</em></button>`; }).join("")}` : "";
  const en = LANG === "en";
  el.innerHTML = `<button class="rail-tog" data-railfold aria-label="${en ? "Show or hide totals" : "Afficher ou replier les totaux"}"><span class="rt-open">›</span><span class="rt-shut">‹ ${en ? "Totals" : "Totaux"}</span></button><div class="rail-in"><h3>Tests</h3>${K.map(k => row(k, "test")).join("")}
    <hr><h3>Sauvegardes</h3>${K.map(k => row(k, "save")).join("")}
    <hr><div class="rx${hpd > 0 ? " up" : hpd < 0 ? " down" : ""}" data-why="HP"><span><span class="full">PV max</span><span class="ab" data-noi18n>${LANG === "en" ? "HP" : "PV"}</span></span><b>${Math.max(0, t.HP)}</b></div><div class="rx${spd > 0 ? " up" : spd < 0 ? " down" : ""}" data-why="SPD"><span><span class="full">Vitesse</span><span class="ab" data-noi18n>${LANG === "en" ? "Spd" : "Vit."}</span></span><b>${t.SPD}<span class="full"> ${UNIT()}</span></b></div>
    <div class="rx" data-why="VIG"><span><span class="full">Vigilance</span><span class="ab" data-noi18n>${LANG === "en" ? "Aw." : "Vig."}</span></span><b>${10 + t.INT}</b></div>${usesHtml}</div>`;
  RAIL_LAST[p.id] = { t: { ...t }, d: diff, at: fresh ? now : last?.at || 0 };
  if (LANG === "en" && typeof trNode === "function") trNode(el);
} /* Ce que voit un autre joueur : l'apparence, pas les secrets */
function renderPublicSheet(s, v) {
  const p = s.p, voc = G.byId[p.vocation], camp = getCamp(p.campagne);
  $("#crumb").textContent = "";
  const slots = [["armure", "Armure"], ["main", "Mains"], ["bijou", "Bijou"], ["objet", "Objets"]];
  const cards = k => (p.equip?.[k] || []).filter(id => id && id !== "2H").map(id => G.byId[id]).filter(Boolean);
  v.innerHTML = `<div class="chead">${portraitOf(p) ? `<span class="cicon big" style="background:var(--vellum);overflow:hidden">${portraitImg(p, 0)}</span>` : `<span class="cicon big" style="background:var(--givre)">ᛗ</span>`}
      <div style="min-width:0;flex:1"><div class="eyebrow">${esc(voc?.n || "Sans Vocation")}${camp ? ` · <a href="#c-${esc(camp.id)}--perso" style="color:inherit">${esc(camp.nom)}</a>` : ""}</div><h1 class="title">${esc(p.nom)}</h1>
      <span class="row" style="gap:8px">${condPill(p.cond)}${s.joueur ? `<span class="muted" style="font-size:.85rem">${esc(s.joueur)}</span>` : ""}</span></div></div>
    <p class="notice">Vue publique : ce que la table voit de ce Porteur. Son or, son Sac, ses Runes et ses notes ne sont visibles que par son joueur et le MJ.</p>
    ${voc ? `<div class="mini-cards"><button data-card="${esc(voc.id)}">Vocation : ${esc(voc.n)}</button></div>` : ""}
    ${slots.map(([k, n]) => { const cs = cards(k); return cs.length ? `<h2 class="sec">${n}</h2><div class="slots">${cs.map(c => `<div class="slot"><span class="slab">${n}</span><button class="slot-card" data-card="${esc(c.id)}">${c.art ? `<img src="${c.art}" alt="" loading="lazy">` : ""}<span><b>${esc(c.n)}</b><small>${esc(c.type)}</small></span></button><span></span></div>`).join("")}</div>` : ""; }).join("")}
    <h2 class="sec">Blessures · ${(p.blessures || []).length}</h2><div class="mini-cards">${(p.blessures || []).map(w => `<button data-card="${esc(w)}">${esc((G.byId[w] || {}).n || w)}</button>`).join("") || `<span class="muted">Aucune.</span>`}</div>
    <div id="pubCarnet"></div>`;
  if (p.campagne) Carnet.sheetPanel(p, $("#pubCarnet"));
}
function sheetMenu(s, ed) {
  const p = s.p, camps = campList();
  openSheet(`<h3 class="st">${esc(p.nom)}</h3><div class="form">
    ${ed ? `<label class="field"><span>Nom</span><input type="text" id="mNom" value="${esc(p.nom)}"></label>
    <fieldset class="field" style="border:0;padding:0;margin:0"><span>Campagnes</span>${camps.length ? camps.map(c => `<label class="checkrow"><input type="checkbox" data-mcamp="${esc(c.id)}"${inCampOf(p, c.id) ? " checked" : ""}><span>${esc(c.nom)}</span></label>`).join("") : `<span class="hint">Aucune campagne. Créez-en une, ou rejoignez celle d'un MJ avec son lien d'invitation.</span>`}
      <span class="hint">Un Porteur peut jouer dans plusieurs campagnes : sa fiche est la même partout.</span></fieldset>
    ${s.kind === "dm" ? `<label class="field"><span>Joueur</span><input type="text" id="mJoueur" value="${esc(s.joueur || "")}"></label>` : ""}
    <div class="row"><button class="btn" id="mSave">Enregistrer</button></div>` : ""}
    ${s.kind === "local" && !Sheets.dm ? `<h2 class="sec">Envoyer au MJ</h2><p class="muted" style="font-size:.9rem;margin:0">Le code contient ce Porteur et vos notes partagées (« Moi et le MJ » ou « Toute la table »). Envoyez-le au MJ : en l'important, il met votre fiche à jour pour la table. Renvoyez-le après chaque séance.</p>`
      : `<h2 class="sec">Code de la fiche</h2><p class="muted" style="font-size:.9rem;margin:0">Le code contient toute la fiche. Collez-le dans « Importer un code » sur un autre appareil.</p>`}
    <textarea readonly id="mCode" style="min-height:90px;background:var(--nuit);border:1px solid var(--roche);border-radius:8px;color:var(--givre);font-size:.75rem;padding:8px">…</textarea>
    <div class="row"><button class="btn ghost" id="mCopy">Copier le code</button>
    ${Sheets.dm && s.kind === "local" ? `<button class="btn ghost" id="mMove">Mettre à la table</button>` : ""}
    ${ed ? `<button class="btn danger" id="mDel" style="margin-left:auto">Supprimer</button>` : ""}</div></div>`, body => {
    let code = "";
    (s.kind === "local" && !Sheets.dm ? bundleFor([p]) : packCode({ joueur: s.joueur || playerName(), sheets: [p], notes: [], ents: [] })).then(c => { code = c; const t = $("#mCode", body); if (t) t.value = c; });
    $("#mSave", body)?.addEventListener("click", async () => { p.nom = $("#mNom", body).value.trim() || p.nom; p.campagnes = [...body.querySelectorAll("[data-mcamp]:checked")].map(x => x.dataset.mcamp); p.campagne = p.campagnes[0] || ""; if ($("#mJoueur", body)) s.joueur = $("#mJoueur", body).value.trim(); await persist(s); closeSheet(); refreshSheets(); toast("Fiche enregistrée."); });
    $("#mCopy", body).addEventListener("click", async () => { try { await navigator.clipboard.writeText(code); toast("Code copié."); } catch (e) { $("#mCode", body).select(); toast("Sélectionnez le code et copiez-le."); } });
    $("#mMove", body)?.addEventListener("click", async () => { await writeDM(clone(p), playerName()); Sheets.local = Sheets.local.filter(x => x.id !== p.id); saveLocal(); closeSheet(); refreshSheets(); toast("Porteur mis à la table."); });
    $("#mDel", body)?.addEventListener("click", () => confirmDelete(async () => { await removeSheet(s); go("porteurs"); }));
  });
}
const totalCell = (k, val, t) => { const [ico, lbl] = STRIP_LBL[k], inner = `<img src="symbols/${ico}.svg" alt=""><b>${k.length === 3 && !k.endsWith("d") && k !== "SPD" ? sign(val) : val}</b><small>${lbl}</small>`;
  // une Défense se touche pour lancer la sauvegarde correspondante (d20 + Défense − 10)
  if (/^(STR|DEX|INT|WIL)d$/.test(k)) return `<button class="tot tot-save" data-save="${k.slice(0, -1)}" title="Sauvegarde : d20 ${sign(val - 10)}" aria-label="${esc(lbl)} ${val} : lancer la sauvegarde">${inner}</button>`;
  // une caractéristique se touche pour lancer son test (d20 + modificateur)
  if (/^(STR|DEX|INT|WIL)$/.test(k)) return `<button class="tot tot-save" data-check="${k}" title="Test : d20 ${sign(val)}" aria-label="${esc(lbl)} ${sign(val)} : lancer le test">${inner}</button>`;
  return `<div class="tot">${inner}</div>`; };
function tabCombat(s, body, ed) {
  const p = s.p, t = totals(p), pool = pools(p, t), atk = attacks(p, t);
  const max = Math.max(0, t.HP), cur = p.pv.actuel ?? max;
  const dots = (k, n) => Array.from({ length: 3 }, (_, i) => `<button class="dot ${k}${i < n ? " on" : ""}" data-death="${k}" data-i="${i}" aria-label="${k === "ok" ? "Réussite" : "Échec"} ${i + 1}"${ed ? "" : " disabled"}></button>`).join("");
  const pool3 = (k, label, total, spent) => `<div class="panel pool"><span class="eyebrow">${label}</span><b>${Math.max(0, total - spent)}<small> / ${total}</small></b>
    <div class="row" style="gap:6px"><button class="icon-btn" data-pool="${k}" data-d="1"${ed && total - spent > 0 ? "" : " disabled"}>Dépenser 1</button><button class="icon-btn" data-pool="${k}" data-d="-1"${ed && spent > 0 ? "" : " disabled"}>Rendre 1</button></div></div>`;
  body.innerHTML = `
    <h2 class="sec">Points de vie</h2>
    <div class="panel hp"><div class="hp-top"><b class="hp-num">${cur}<small> / ${max}</small></b>${p.pv.temp ? `<span class="pill on">+${p.pv.temp} temporaires</span>` : ""}${cur <= 0 ? `<span class="pill secret">À terre</span>` : ""}</div>
      <div class="bar"><i style="width:${max ? Math.max(0, Math.min(100, 100 * cur / max)) : 0}%;${cur <= max / 4 ? "background:var(--ko)" : ""}"></i></div>
      ${ed ? `<div class="row hp-ctl"><input type="number" id="hpAmt" min="1" value="1" aria-label="Montant" data-always="1"><button class="btn small danger" data-hp="dmg">Dégâts</button><button class="btn small" data-hp="heal">Soins</button><button class="btn small ghost" data-hp="temp">PV temporaires</button></div>` : ""}
      <div class="row" style="gap:16px;margin-top:6px"><span class="muted" style="font-size:.85rem">Jets contre la mort</span><span class="dots" title="Réussites">${dots("ok", p.morts.ok || 0)}</span><span class="dots" title="Échecs">${dots("ko", p.morts.ko || 0)}</span></div></div>
    <div class="pools">${pool3("sorts", "Points de sort", pool.sorts, num(p.sorts.depense))}${pool3("ardeur", "Ardeur", pool.ardeur, num(p.ardeur.depense))}</div>
    <h2 class="sec">Blessures · ${(p.blessures || []).length}</h2>
    <div class="mini-cards">${(p.blessures || []).map((w, i) => `<span class="row" style="gap:2px"><button data-card="${esc(w)}">${esc((G.byId[w] || G.cards.find(c => c.n === w) || {}).n || w)}</button>${ed ? `<button class="icon-btn" data-unwound="${i}" aria-label="Guérir">×</button>` : ""}</span>`).join("") || `<span class="muted">Aucune.</span>`}</div>
    ${ed ? `<div class="row" style="margin-top:8px"><button class="btn ghost small" id="addWound">Tirer une Blessure</button><button class="btn ghost small" id="pickWound">Choisir une Blessure</button></div>` : ""}
    ${ed ? `<h2 class="sec">Repos</h2><div class="row"><button class="btn ghost small" data-rest="court">Court repos</button><button class="btn ghost small" data-rest="long">Long repos</button><button class="btn ghost small" data-rest="conv">Convalescence</button></div>` : ""}
    <h2 class="sec">Attaques · ${atk.length}</h2>
    <div class="row" style="gap:8px;margin:0 0 10px"><button class="btn" data-roll="">${DICE_ICON} Lancer les dés</button><button class="btn ghost" data-roll="free">${DICE_ICON} Dés libres</button></div>
    <div class="list">${atk.map(a => `<div class="atk-row"><button class="item" data-card="${esc(a.id)}" style="text-align:left;cursor:pointer;color:inherit"><div class="item-h"><h3>${esc(a.n)}</h3><span class="minis"><span>Toucher <b>${a.hit}</b></span><span>Dégâts <b>${esc(a.dmg)}</b></span></span></div><span class="muted" style="font-size:.85rem">${esc(a.ab)}${a.kw ? " · " + esc(a.kw) : ""}</span></button><button class="atk-roll" data-roll="${esc(a.key)}" aria-label="Lancer : ${esc(a.n)}">${DICE_ICON}</button></div>`).join("") || `<p class="empty">Aucune arme, aucun Livre de sorts ni Rune de Pouvoirs équipés.</p>`}</div>
    <h2 class="sec">Effets et habiletés</h2>
    <div class="plist">${[G.byId[p.vocation], ...equipped(p)].filter(c => c && c.text).map(c => { const u = usesOf(c, t); const oi = ed && c.tk === "Consumable" ? p.equip.objet.findIndex(v => cardId(v) === c.id) : -1, cid = esc(c.id || c.n);
      // un consommable : le bouton « Utiliser » sur la ligne du titre, juste à côté du nom
      const head = oi >= 0 ? `<div class="p p-split"><div class="p-head"><button class="p-tb" data-card="${cid}"><b>${esc(c.n)}</b><small>${esc(c.type)}</small></button><button class="btn small use-go p-use" data-use-item="${oi}">${LANG === "en" ? "Use" : "Utiliser"} · ×${p.equip.objet[oi].n || 1}</button></div><button class="p-tb" data-card="${cid}">${esc(c.text)}</button></div>`
        : `<button class="p" data-card="${cid}"><b>${esc(c.n)}</b><small>${esc(c.type)}</small><br>${esc(c.text)}</button>`;
      return `<div class="p-wrap">${head}${u && u.max ? `<div class="uses"><span>Utilisations${u.court ? " · court repos" : " · long repos"}</span>${Array.from({ length: u.max }, (_, k) => `<button class="use${k < usedOf(p, c.id) ? " on" : ""}" data-use="${esc(c.id)}" data-i="${k}" aria-label="Utilisation ${k + 1}"${ed ? "" : " disabled"}></button>`).join("")}</div>` : ""}</div>`; }).join("")}</div>`;
  body.addEventListener("click", e => {
    const rl = e.target.closest("[data-roll]"); if (rl) { DiceUI.open(s, rl.dataset.roll); return; }
    const ui = e.target.closest("[data-use-item]"); if (ui && ed) { useItem(s, +ui.dataset.useItem); return; }
    // une caractéristique ou une Défense ouvre le plateau sur la liste de ses actions ; choisir l'action lance le dé
    const sv = e.target.closest("[data-save]"); if (sv) { DiceUI.open(s, `v-${sv.dataset.save}`); return; }
    // Blessures : tirer, choisir, guérir
    if (ed) {
      const reW = () => { saveSoon(s, 400); renderSheet([p.id, "combat"], true); };
      const uw = e.target.closest("[data-unwound]");
      if (uw) { p.blessures.splice(+uw.dataset.unwound, 1); reW(); return; }
      if (e.target.id === "addWound") { const ws = G.cards.filter(c => c.tk === "Wound"); const w = ws[Math.floor(Math.random() * ws.length)]; p.blessures.push(w.id || w.n); toast(`Blessure tirée : ${w.n}.`); reW(); return; }
      if (e.target.id === "pickWound") { openSheet(`<h3 class="st">Choisir une Blessure</h3><div class="picker-results" style="max-height:60vh;margin-top:10px">${G.cards.filter(c => c.tk === "Wound").map(w => `<button data-wpick="${esc(w.id || w.n)}">${esc(w.n)} <small>${esc(w.text)}</small></button>`).join("")}</div>`, b => b.addEventListener("click", ev => { const x = ev.target.closest("[data-wpick]"); if (x) { p.blessures.push(x.dataset.wpick); closeSheet(); reW(); } })); return; }
    }
    const ck = e.target.closest("[data-check]"); if (ck) { DiceUI.open(s, `t-${ck.dataset.check}`); return; }
    const h = e.target.closest("[data-hp]"), d = e.target.closest("[data-death]"), pl = e.target.closest("[data-pool]"), r = e.target.closest("[data-rest]"), us = e.target.closest("[data-use]");
    if (!ed || !(h || d || pl || r || us)) return;
    if (us) { const id = us.dataset.use, k = +us.dataset.i; p.uses = { ...(p.uses || {}) }; p.uses[id] = usedOf(p, id) > k ? k : k + 1; }
    if (h) {
      const amt = Math.max(0, Math.floor(num($("#hpAmt").value))); let c = p.pv.actuel ?? max;
      if (h.dataset.hp === "dmg") { let left = amt; const tp = Math.min(p.pv.temp || 0, left); p.pv.temp = (p.pv.temp || 0) - tp; left -= tp; const over = left - c; c = Math.max(0, c - left); if (c === 0 && over >= max) toast("Le reste des dégâts atteint vos PV maximum : le Porteur meurt (7.4)."); else if (c === 0) toast("À 0 PV : Inconscient, tirez une Blessure, jets contre la mort (7.4)."); }
      if (h.dataset.hp === "heal") { if (c === 0) p.morts = { ok: 0, ko: 0 }; c = Math.min(max, c + amt); }
      if (h.dataset.hp === "temp") p.pv.temp = Math.max(p.pv.temp || 0, amt);
      p.pv.actuel = c;
    }
    if (d) { const k = d.dataset.death, i = +d.dataset.i; p.morts[k] = (p.morts[k] || 0) > i ? i : i + 1; }
    if (pl) { const k = pl.dataset.pool; p[k].depense = Math.max(0, num(p[k].depense) + num(pl.dataset.d)); }
    if (r) {
      const c = p.pv.actuel ?? max;
      // utilisations : « C.R. » reviennent à tout repos, « L.R. » seulement au long repos et à la convalescence
      delete p.charges;
      if (r.dataset.rest === "court") { const t2 = totals(p), u = { ...(p.uses || {}) }; [G.byId[p.vocation], ...equipped(p, true)].forEach(c => { if (c && usesOf(c, t2)?.court) delete u[c.id]; }); p.uses = u; }
      else p.uses = {};
      if (r.dataset.rest === "court") { p.pv.actuel = c + Math.ceil((max - c) / 2); p.ardeur.depense = 0; toast("Court repos. Si vous avez récupéré des PV, lancez 1d8 : sur un 1, une Rune devient dormante."); }
      else { p.pv.actuel = max; p.sorts.depense = 0; p.ardeur.depense = 0; p.pv.temp = 0; p.morts = { ok: 0, ko: 0 }; }
      if (r.dataset.rest === "long") toast("Long repos. Si vous avez récupéré des PV, lancez 1d4 : sur un 1, une Rune devient dormante.");
      if (r.dataset.rest === "conv") { p.blessures = []; toast("Convalescence : toutes les Blessures sont guéries."); }
    }
    saveSoon(s, 400); renderSheet([p.id, "combat"], true);
  });
}
function slotLabel(k, i) { return { armure: "Armure", main: `Main ${i + 1}`, bijou: `Bijou ${i + 1}`, objet: `Objet ${i + 1}`, rune: `Rune ${i + 1}` }[k]; }
function tabEquip(s, body, ed) {
  const p = s.p, voc = G.byId[p.vocation];
  const acts = (k, v, i, c) => ed ? `<span class="slot-act">${k === "objet" && c?.tk === "Consumable" ? `<button class="icon-btn use-item" data-use-item="${i}">Utiliser</button><button class="icon-btn" data-stack="${i}" aria-label="Nombre">×${v.n || 1}</button>` : ""}${k === "rune" && c ? `<button class="icon-btn" data-dorm="${i}">${v.d ? "Réveiller" : "Dormante"}</button>` : ""}<button class="icon-btn" data-slot="${k}" data-i="${i}">${c ? "Changer" : "Équiper"}</button>${c ? `<button class="icon-btn" data-unslot="${k}" data-i="${i}" aria-label="Retirer">×</button>` : ""}</span>` : "";
  const slotRow = (k, v, i) => {
    const id = cardId(v), c = G.byId[id];
    if (id === "2H") return `<div class="slot occupied"><span class="slab">${slotLabel(k, i)}</span><span class="muted">Occupée par l'arme à deux mains</span></div>`;
    const bad = c && voc && !canEquip(p, c);
    return `<div class="slot${c ? "" : " empty"}${v?.d ? " dormant" : ""}${bad ? " bad" : ""}"><span class="slab">${slotLabel(k, i)}</span>
      ${c ? `<button class="slot-card" data-card="${esc(c.id)}">${c.art ? `<img src="${c.art}" alt="" loading="lazy">` : ""}<span><b>${esc(c.n)}</b><small>${esc(c.type)}${c.rank ? " · Rang " + c.rank : ""}${v?.d ? " · dormante" : ""}${k === "objet" && v.n > 1 ? ` · ×${v.n}` : ""}</small>${bad ? `<small class="warn">Incompatible avec la Vocation (${c.sym.map(symLabel).join(" · ")})</small>` : ""}</span></button>` : `<span class="muted">Vide</span>`}
      ${acts(k, v, i, c)}</div>`;
  };
  // grand écran : le Porteur en silhouette sur une scène qui tient dans l'écran ; chaque carte centrée sur son point du corps
  // (coordonnées dans un repère 1250 × 1000 : Main 1 main gauche, Main 2 main droite, Armure poitrine, Bijou sur l'épaule droite)
  const DOLL_ICO = { armure: "ᛉ", main: "ᛏ", bijou: "ᛟ", objet: "ᛒ", rune: "ᚱ" };
  const POS = { armure: [[625, 505]], main: [[293, 650], [957, 650], [110, 560]], bijou: [[1090, 300], [805, 330]], objet: [[450, 865], [800, 865], [625, 865]] };
  const nR = p.equip.rune.length, rW = Math.min(172, 1000 / nR), rTh = Math.min(19, rW / 0.808 * 0.92 / 10);   // Runes de la même taille que les autres cartes tant qu'elles tiennent sur la rangée   // les Runes : une seule rangée au-dessus de la tête
  const posOf = (k, i) => k === "rune" ? [625 + (i - (nR - 1) / 2) * rW, 118] : POS[k][i] || [625, 505];
  const dollSlot = (k, v, i) => {
    const id = cardId(v), c = G.byId[id], [x, y] = posOf(k, i);
    const st = ` style="--x:${Math.round(x)};top:${(y / 10).toFixed(2)}%${k === "rune" ? `;--th:${rTh.toFixed(2)}cqh` : ""}"`;
    if (id === "2H") return `<div class="dslot occupied ${k}"${st}><span class="dlab">${slotLabel(k, i)}</span><div class="dframe"><span class="dico">${DOLL_ICO.main}</span><small>Deux mains</small></div></div>`;
    const bad = c && voc && !canEquip(p, c);
    return `<div class="dslot ${k}${c ? "" : " vide"}${v?.d ? " dormant" : ""}${bad ? " bad" : ""}"${st}>${k === "rune" ? "" : `<span class="dlab">${slotLabel(k, i)}</span>`}
      ${c ? `<button class="dframe" data-card="${esc(c.id)}" title="${esc(c.n)}${bad ? " · incompatible avec la Vocation" : ""}">${c.art ? `<img src="${c.art}" alt="" loading="lazy">` : `<span class="dico">${DOLL_ICO[k]}</span>`}${k === "objet" && v.n > 1 ? `<i class="dqty">×${v.n}</i>` : ""}${bad ? `<i class="dwarn">!</i>` : ""}</button>`
        : `${ed ? `<button class="dframe" data-slot="${k}" data-i="${i}" aria-label="Équiper ${slotLabel(k, i)}">` : `<div class="dframe">`}<span class="dico">${DOLL_ICO[k]}</span><small>${ed ? "Équiper" : "Vide"}</small>${ed ? `</button>` : `</div>`}`}
      <span class="dfoot">${c ? `<b class="dname">${esc(c.n)}</b>` : ""}${c ? acts(k, v, i, c) : ""}</span></div>`;
  };
  // en fond : la silhouette du Porteur tirée de son modèle (Bearers Model Sheets), sinon rien
  const SIL = { "far-reacher": [500, 594], hilda: [439, 600], kramus: [282, 600], zoub: [292, 600], chadbjorn: [295, 600] };
  const pt = portraitOf(p), silId = pt?.pj ? pt.src.split("/").pop().replace(".webp", "") : null, sil = silId && SIL[silId];
  const doll = () => `<div class="doll-wrap"><h2 class="sec">Équipement porté</h2><div class="pd"${p.equip.main.length > 2 ? ' style="--x0p:30;--wp:1150"' : ""}>
      <svg class="pd-fig" viewBox="0 0 1250 1000" aria-hidden="true">
        <circle cx="625" cy="505" r="235" class="ring"/><circle cx="625" cy="505" r="300" class="ring thin"/>
      </svg>
      ${sil ? `<div class="pd-silw" style="aspect-ratio:${sil[0]}/${sil[1]}"><i class="pd-sil" style="-webkit-mask-image:url(img/pj/sil/${silId}.png);mask-image:url(img/pj/sil/${silId}.png)"></i></div>` : ""}
      ${voc ? `<div class="dslot vocation" style="--x:160;top:30%"><span class="dlab">Vocation</span><button class="dframe" data-card="${esc(voc.id)}" title="${esc(voc.n)}">${voc.art ? `<img src="${voc.art}" alt="" loading="lazy">` : ""}</button><span class="dfoot"><b class="dname">${esc(voc.n)}</b><small class="muted">${voc.sym.map(symLabel).join(" · ")}</small></span></div>` : ""}
      <div class="halo" style="--hwu:${Math.round(Math.min(1200, nR * rW + 100))}"><i></i><i></i><i></i></div>
      ${p.equip.rune.map((v, i) => dollSlot("rune", v, i)).join("")}
      ${["armure", "main", "bijou", "objet"].map(k => p.equip[k].map((v, i) => dollSlot(k, v, i)).join("")).join("")}
    </div></div>`;
  body.innerHTML = `${!voc ? `<p class="notice">Choisissez une Vocation dans « Options » pour savoir ce que ce Porteur peut équiper.</p>` : `<div class="voc-block"><h2 class="sec">Vocation</h2>
    <button class="voc-card" data-card="${esc(voc.id)}">${voc.art ? `<img src="${voc.art}" alt="" loading="lazy">` : ""}<span class="voc-tx"><span class="slab">Vocation · pour la vie</span><b>${esc(voc.n)}</b><small>${voc.sym.map(symLabel).join(" · ")}</small><span class="voc-desc">${esc(voc.text || "")}</span></span></button>
    <p class="muted" style="font-size:.9rem;margin:10px 0 0">Affinités de ${esc(voc.n)} : <b style="color:var(--parchemin)">${voc.sym.map(symLabel).join(" · ")}</b>. Seules les cartes qui en partagent au moins une sont proposées. Les Runes s'échangent lors d'un long repos.</p></div>`}
    ${doll()}
    <div class="eq-list">${SLOT_DEF.map(([k, n]) => `<h2 class="sec">${n} · ${p.equip[k].filter(v => cardId(v) && cardId(v) !== "2H").length}/${p.equip[k].length}</h2><div class="slots">${p.equip[k].map((v, i) => slotRow(k, v, i)).join("")}</div>`).join("")}</div>
    <h2 class="sec">Progression</h2>
    <div class="panel" style="display:grid;gap:10px">
      <label class="field"><span>Emplacements de Rune</span><input type="number" id="rSlots" min="3" max="8" value="${p.runeSlots || 3}"><span class="hint">3 au départ, +1 chaque fois que la Compagnie achève une saga (jusqu'à 8).</span></label>
      <fieldset class="field" style="border:0;padding:0;margin:0"><span>Emplacements gagnés sur un Boss</span>${EXTRAS.map(x => `<label class="checkrow"><input type="checkbox" data-extra="${esc(x)}"${(p.extras || []).includes(x) ? " checked" : ""}><span>${x}</span></label>`).join("")}</fieldset>
    </div>
    <h2 class="sec">Ajustements</h2><p class="muted" style="font-size:.88rem;margin:0 0 8px">Pour un bonus que le manuel ne calcule pas (un effet de carte, une Forme, une décision du MJ).</p>
    <div class="adj">${TOTAL_KEYS.map(k => `<label class="field"><span>${STRIP_LBL[k][1]}</span><input type="number" data-adj="${k}" value="${num(p.ajust[k]) || ""}" placeholder="0"></label>`).join("")}</div>`;
  const save = () => { saveSoon(s, 400); renderSheet([p.id, "equipement"], true); };
  body.addEventListener("click", e => {
    // une carte équipée sur la silhouette : la carte s'ouvre en grand, avec un bandeau Changer / Retirer en bas
    const fr = e.target.closest(".dslot .dframe[data-card]");
    if (fr && ed && !fr.closest(".vocation")) {
      e.preventDefault(); e.stopPropagation();
      const acts = [...fr.closest(".dslot").querySelectorAll(".slot-act button")];
      cardSheet(fr.dataset.card);
      const sb = $("#sheetBody"); if (!sb || !acts.length) return;
      const lbl = b => b.dataset.unslot != null ? "Retirer" : b.dataset.slot != null ? "Changer" : b.dataset.stack != null ? `Nombre ${b.textContent}` : b.textContent;
      acts.sort((a, b2) => (b2.dataset.useItem != null) - (a.dataset.useItem != null));
      sb.insertAdjacentHTML("beforeend", `<div class="card-band">${acts.map((b, i) => `<button class="btn${b.dataset.useItem != null ? " use-go" : b.dataset.unslot != null ? " danger" : b.dataset.slot != null ? "" : " ghost"}" data-band="${i}">${lbl(b)}</button>`).join("")}</div>`);
      sb.querySelector(".card-band").addEventListener("click", ev => { const m = ev.target.closest("[data-band]"); if (!m) return; ev.stopPropagation(); closeSheet(); acts[+m.dataset.band].click(); });
      return;
    }
    if (!ed) return;
    const ui = e.target.closest("[data-use-item]"); if (ui) { useItem(s, +ui.dataset.useItem); return; }
    const sl = e.target.closest("[data-slot]"), un = e.target.closest("[data-unslot]"), dm = e.target.closest("[data-dorm]"), st = e.target.closest("[data-stack]"), uw = e.target.closest("[data-unwound]");
    if (sl) pickCard(s, sl.dataset.slot, +sl.dataset.i);
    if (un) { const k = un.dataset.unslot, i = +un.dataset.i, c = G.byId[cardId(p.equip[k][i])]; clearSlot(p, k, i); toast(c ? `${c.n} retiré. Rangez-le dans le Sac si vous le gardez.` : "Retiré."); save(); }
    if (dm) { const v = p.equip.rune[+dm.dataset.dorm]; v.d = !v.d; save(); }
    if (st) { const v = p.equip.objet[+st.dataset.stack]; v.n = (v.n || 1) % 3 + 1; save(); }
  });
  body.addEventListener("change", e => {
    if (!ed) return;
    const t = e.target;
    if (t.id === "rSlots") { p.runeSlots = Math.max(3, Math.min(8, Math.floor(num(t.value)) || 3)); normalize(p); save(); }
    if (t.dataset.extra) { const x = t.dataset.extra; p.extras = t.checked ? [...new Set([...(p.extras || []), x])] : (p.extras || []).filter(y => y !== x); normalize(p); save(); }
    if (t.dataset.adj) { p.ajust[t.dataset.adj] = num(t.value); saveSoon(s); }
  });
}
/* Utiliser un consommable : le lanceur de dés s'ouvre sur son effet (soins, attaque…) ; une charge est retirée au lancer.
   Sans dés (lettre, onguent), la charge est retirée tout de suite. */
function useItem(s, i) {
  const p = s.p, v = p.equip.objet[i], c = G.byId[cardId(v)]; if (!c) return;
  const opts = DiceUI.options(p), eff = opts.find(o => o.key === `e-${c.id}`), consume = { i, id: c.id };
  if (eff) { DiceUI.open(s, eff.key, { consume }); return; }
  const atk = itemAttack(c);
  if (atk) { const t = totals(p), b = Math.max(t.DEX, t.WIL) + atk; DiceUI.open(s, "free", { free: [20], bonus: b, consume }); return; }
  v.n = (v.n || 1) - 1; if (v.n <= 0) p.equip.objet[i] = { c: "", n: 1 };
  toast(LANG === "en" ? `Used: ${c.n}.` : `Consommé : ${c.n}.`); saveSoon(s, 200); renderSheet([p.id, "equipement"], true);
}
function clearSlot(p, k, i) {
  const v = p.equip[k][i], id = cardId(v), c = G.byId[id];
  if (k === "main" && c?.two) p.equip.main = p.equip.main.map(x => x === "2H" ? "" : x);
  p.equip[k][i] = k === "objet" ? { c: "", n: 1 } : k === "rune" ? { c: "", d: false } : "";
}
function pickCard(s, k, i) {
  const p = s.p, types = SLOT_DEF.find(x => x[0] === k)[2];
  const taken = new Set(equipped(p, true).map(c => c.id));
  const freeHands = p.equip.main.filter((v, j) => j !== i && !cardId(v)).length;
  const list = G.cards.filter(c => c.id && types.includes(c.tk) && canEquip(p, c) && (!taken.has(c.id) || c.id === cardId(p.equip[k][i])));
  const draw = q => list.filter(c => !q || norm(c.n + " " + c.type + " " + c.kw + " " + c.text).includes(norm(q))).map(c => {
    const twoH = k === "main" && c.two, blocked = twoH && freeHands < 1;
    return `<button data-pickc="${esc(c.id)}"${blocked ? " disabled" : ""}>${esc(c.n)} <small>${esc(c.type)}${c.rank ? " · Rang " + c.rank : ""}${c.kw ? " · " + esc(c.kw) : ""}${blocked ? " · demande deux Mains libres" : ""}</small><br><small>${esc(c.text.slice(0, 120))}${c.text.length > 120 ? "…" : ""}</small></button>`;
  }).join("") || `<p class="empty">Aucune carte de ce type ne partage une affinité avec cette Vocation.</p>`;
  openSheet(`<h3 class="st">${slotLabel(k, i)}</h3><p class="muted" style="font-size:.88rem;margin:4px 0 8px">${types.join(", ")} · cartes que la Vocation peut équiper, sans doublon (4.6).</p>
    <label class="search">${SEARCH_ICO}<input type="search" id="pcq" placeholder="Filtrer…" autocomplete="off"></label>
    <div class="picker-results" id="pcres" style="max-height:58vh;margin-top:8px">${draw("")}</div>`, body => {
    $("#pcq", body).addEventListener("input", e => { $("#pcres", body).innerHTML = draw(e.target.value); });
    body.addEventListener("click", e => {
      const b = e.target.closest("[data-pickc]"); if (!b || b.disabled) return;
      const c = G.byId[b.dataset.pickc];
      clearSlot(p, k, i);
      if (k === "objet") p.equip.objet[i] = { c: c.id, n: 1 };
      else if (k === "rune") p.equip.rune[i] = { c: c.id, d: false };
      else p.equip[k][i] = c.id;
      if (k === "main" && c.two) { const j = p.equip.main.findIndex((v, jj) => jj !== i && !cardId(v)); if (j >= 0) p.equip.main[j] = "2H"; }
      closeSheet(); saveSoon(s, 300); renderSheet([p.id, "equipement"], true);
    });
  });
}
function tabSac(s, body, ed) {
  const p = s.p;
  const bandolier = p.sac.some(x => G.byId[x.c]?.en === "Runestone Bandolier");
  const stoneMax = bandolier ? 5 : 3, pieces = p.sac.length + p.pierres.length;
  body.innerHTML = `<h2 class="sec">Sac · ${pieces}/8 pièces</h2>
    ${pieces > 8 ? `<p class="notice">Le Sac dépasse 8 pièces : laissez, donnez ou vendez ce qui dépasse (4.3).</p>` : ""}
    <div class="slots">${p.sac.map((x, i) => { const c = G.byId[x.c]; return `<div class="slot"><span class="slab">Pièce ${i + 1}</span>${c ? `<button class="slot-card" data-card="${esc(c.id)}">${c.art ? `<img src="${c.art}" alt="" loading="lazy">` : ""}<span><b>${esc(c.n)}</b><small>${esc(c.type)}${x.n > 1 ? " · ×" + x.n : ""}</small></span></button>` : `<span><b>${esc(x.t || "Objet")}</b></span>`}
      ${ed ? `<span class="slot-act">${c && c.tk === "Consumable" ? `<button class="icon-btn" data-bstack="${i}">×${x.n || 1}</button>` : ""}<button class="icon-btn" data-bdel="${i}" aria-label="Retirer">×</button></span>` : ""}</div>`; }).join("") || `<p class="empty" style="padding:6px 0">Sac vide.</p>`}</div>
    ${ed ? `<div class="row" style="margin-top:8px"><button class="btn ghost small" id="bagCard">+ Carte</button><button class="btn ghost small" id="bagText">+ Autre objet</button></div>` : ""}
    <h2 class="sec">Pierres runiques · ${p.pierres.length}/${stoneMax}</h2>
    <div class="slots">${p.pierres.map((x, i) => { const c = G.byId[x.r]; return `<div class="slot${c ? "" : " empty"}"><span class="slab">Pierre ${i + 1}</span>${c ? `<button class="slot-card" data-card="${esc(c.id)}"><span><b>${esc(c.n)}</b><small>${esc(c.type)}${c.rank ? " · Rang " + c.rank : ""}</small></span></button>` : `<span class="muted">Vierge</span>`}
      ${ed ? `<span class="slot-act"><button class="icon-btn" data-stone="${i}">${c ? "Changer" : "Capturer"}</button>${c ? `<button class="icon-btn" data-free="${i}">Libérer</button>` : ""}<button class="icon-btn" data-sdel="${i}" aria-label="Retirer la pierre">×</button></span>` : ""}</div>`; }).join("")}</div>
    ${ed ? `<div class="row" style="margin-top:8px"><button class="btn ghost small" id="addStone"${p.pierres.length >= stoneMax ? " disabled" : ""}>+ Pierre vierge</button></div>` : ""}
    <h2 class="sec">Or et babioles</h2>
    <div class="panel" style="display:grid;gap:10px"><label class="field"><span>Or (po)</span><input type="number" id="gold" min="0" value="${num(p.or)}"></label>
    <label class="field"><span>Babioles</span><textarea id="trink" placeholder="Clés, lettres, trésors non magiques…">${esc(p.babioles || "")}</textarea></label></div>`;
  const save = () => { saveSoon(s, 400); renderSheet([p.id, "sac"], true); };
  body.addEventListener("click", e => {
    if (!ed) return;
    const t = e.target;
    const bs = t.closest("[data-bstack]"), bd = t.closest("[data-bdel]"), so = t.closest("[data-stone]"), fr = t.closest("[data-free]"), sd = t.closest("[data-sdel]");
    if (bs) { const x = p.sac[+bs.dataset.bstack]; x.n = (x.n || 1) % 3 + 1; save(); }
    if (bd) { p.sac.splice(+bd.dataset.bdel, 1); save(); }
    if (fr) { p.pierres[+fr.dataset.free].r = ""; toast("Pierre effacée : sa Rune est perdue."); save(); }
    if (sd) { p.pierres.splice(+sd.dataset.sdel, 1); save(); }
    if (t.id === "addStone") { p.pierres.push({ r: "" }); save(); }
    if (t.id === "bagText") openForm({ title: "Autre objet", fields: [{ k: "t", label: "Nom", req: true }], onSave: async v => { p.sac.push({ c: "", n: 1, t: v.t }); save(); } });
    const pick = (filter, title, onPick) => openSheet(`<h3 class="st">${title}</h3><label class="search" style="margin-top:8px">${SEARCH_ICO}<input type="search" id="bq" placeholder="Filtrer…" autocomplete="off"></label><div class="picker-results" id="bres" style="max-height:58vh;margin-top:8px"></div>`, b => {
      const draw = q => { $("#bres", b).innerHTML = G.cards.filter(c => c.id && filter(c) && (!q || norm(c.n + " " + c.type).includes(norm(q)))).map(c => `<button data-bp="${esc(c.id)}">${esc(c.n)} <small>${esc(c.type)}${c.rank ? " · Rang " + c.rank : ""}</small></button>`).join(""); };
      draw(""); $("#bq", b).addEventListener("input", e2 => draw(e2.target.value));
      b.addEventListener("click", e2 => { const x = e2.target.closest("[data-bp]"); if (x) { onPick(x.dataset.bp); closeSheet(); save(); } });
    });
    if (t.id === "bagCard") pick(c => !["Calling", "Wound"].includes(c.tk), "Ranger une carte", id => p.sac.push({ c: id, n: 1, t: "" }));
    if (so) pick(c => SLOT_DEF[4][2].includes(c.tk), "Rune capturée", id => { p.pierres[+so.dataset.stone].r = id; });
  });
  body.addEventListener("input", e => {
    if (!ed) return;
    if (e.target.id === "gold") { p.or = Math.max(0, num(e.target.value)); saveSoon(s); }
    if (e.target.id === "trink") { p.babioles = e.target.value; saveSoon(s); }
  });
}
function tabPorteur(s, body, ed) {
  const p = s.p, idt = p.identite;
  const F = [["age", "Âge"], ["peuple", "Peuple"], ["apparence", "Apparence", 1], ["personnalite", "Personnalité", 1], ["ambition", "Ambition"], ["peur", "Peur"], ["passe", "Passé", 1], ["notes", "Notes", 1]];
  const camp = getCamp(p.campagne), pack = camp?.lore && PACKS[camp.lore] ? PACKS[camp.lore].data() : null;
  body.innerHTML = `<p class="muted" style="font-size:.9rem;margin:16px 0 0">La carte de Porteur (2.5) : qui il est au-delà de ses nombres.</p>
    <div class="form"><label class="field"><span>Nom</span><input type="text" data-rename value="${esc(p.nom)}"${ed ? "" : " readonly"} autocomplete="off"></label>${F.map(([k, l, big]) => big ? `<label class="field"><span>${l}</span><textarea data-id="${k}">${esc(idt[k] || "")}</textarea></label>` : `<label class="field"><span>${l}</span><input type="text" data-id="${k}" value="${esc(idt[k] || "")}"></label>`).join("")}</div>
    <h2 class="sec">Liens · ${p.liens.length}</h2><p class="muted" style="font-size:.88rem;margin:0 0 8px">Un par ligne : un nom, puis ce qui vous unit. Au moins un à la création.</p>
    <div class="lines">${p.liens.map((l, i) => `<div class="ln"><input type="text" class="lnk" data-lk="${i}" value="${esc(l.t)}" placeholder="Brynja : une dette de vie"><button class="icon-btn" data-lkdel="${i}" aria-label="Retirer">×</button></div>`).join("")}</div>
    ${ed ? `<button class="btn ghost small" id="addLink" style="margin-top:8px">+ Lien</button>` : ""}
    ${pack && camp.lore === "archipel" ? `<p class="notice" style="margin-top:20px">Campagne de l'Archipel : chaque personnage nomme ce qui le lie à au moins un autre membre du groupe. <a href="#c-${esc(camp.id)}--fiche--groupe">Revoir les idées</a>.</p>` : ""}`;
  body.addEventListener("input", e => {
    if (!ed) return;
    const t = e.target;
    // renommer le Porteur : le titre de la fiche suit, la table et la fiche du MJ sont mises à jour à l'enregistrement
    if (t.hasAttribute("data-rename")) { const n = t.value.trim(); if (n) { p.nom = n; const h = $(".chead .title"); if (h) h.textContent = n; saveSoon(s); } }
    if (t.dataset.id) { idt[t.dataset.id] = t.value; saveSoon(s); }
    if (t.dataset.lk) { p.liens[+t.dataset.lk].t = t.value; saveSoon(s); }
  });
  body.addEventListener("click", e => {
    if (!ed) return;
    if (e.target.id === "addLink") { p.liens.push({ t: "" }); saveSoon(s, 300); renderSheet([p.id, "porteur"], true); $$(".lnk").pop()?.focus(); }
    const d = e.target.closest("[data-lkdel]"); if (d) { p.liens.splice(+d.dataset.lkdel, 1); saveSoon(s, 300); renderSheet([p.id, "porteur"], true); }
  });
}

/* ---------- Dans une campagne : les fiches liées ---------- */
function campSheetsHTML(c) {
  const list = allSheets().filter(s => inCampOf(s.p, c.id));  // vue publique pour les fiches des autres
  const imp = Store.canEdit && window.PorteursAuth?.camp ? `<button class="btn ghost small" data-attach-pj="${esc(c.id)}">Ajouter un Porteur</button><button class="btn ghost small" data-import-dm>Importer le code d'un joueur</button>` : "";
  if (!list.length) return `<h2 class="sec">Fiches des joueurs · 0</h2><p class="empty" style="padding:6px 0">Aucune fiche liée. Dans « Porteurs », créez un Porteur et cochez cette campagne${Store.canEdit ? ", ou invitez vos joueurs" : ""}.</p><div class="row"><button class="btn ghost small" data-go="porteurs">Mes Porteurs</button>${imp}</div>`;
  return `<h2 class="sec">Fiches des joueurs · ${list.length}</h2><div class="camp-grid">${list.map(sheetTile).join("")}</div>${imp ? `<div class="row" style="margin-top:8px">${imp}</div>` : ""}`;
}

/* ---------- Branchement dans le manuel ---------- */
startI18n(); setHdr(); route(); initStore(); initSheets(); Carnet.init();

/* ===================================================================
   INFOBULLE DES CARTES
   Au survol d'une carte (souris seulement), son détail s'ouvre à côté, du côté où l'écran a le plus de place.
   Le clic ouvre toujours la fiche complète ; sur écran tactile rien ne change.
   =================================================================== */
(() => {
  if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  let tip = null, timer = 0, cur = null;
  const body = c => {
    const isPow = !!c.pid, rune = (typeof TYPE_RUNE !== "undefined" && TYPE_RUNE[isPow ? "sorts" : TYPE_GROUP[c.tk]]) || "ᚱ";
    const pows = !isPow && G.powers ? G.powers.filter(p => p.deck_id === c.id) : [];
    const lore = c.lore && c.lore.length > 220 ? c.lore.slice(0, 210).replace(/\s+\S*$/, "") + "…" : c.lore;
    return `<div class="ctip-h">${c.art ? `<img src="${esc(c.art)}" alt="">` : `<span class="ctip-rune">${rune}</span>`}<div>
        <div class="ctip-eye">${esc(isPow ? `${c.kind} · ${c.deck}` : c.type || "")}${c.rank ? ` · ${LANG === "en" ? "Rank" : "Rang"} ${c.rank}` : ""}</div>
        <b>${esc(c.n)}</b>${c.kw ? `<div class="ctip-kw">${esc(c.kw)}</div>` : ""}
        ${isPow && c.cost ? `<div class="ctip-kw">${LANG === "en" ? "Cost" : "Coût"} : ${esc(c.cost)}</div>` : ""}</div></div>
      ${c.hit || c.dmg ? `<div class="atk">${c.hit ? `<span>${LANG === "en" ? "Hit" : "Toucher"} ${esc(c.hit)}</span>` : ""}${c.dmg ? `<span>${LANG === "en" ? "Damage" : "Dégâts"} ${esc(c.dmg)}</span>` : ""}</div>` : ""}
      ${c.text ? `<p class="ctip-t">${esc(c.text)}</p>` : ""}
      ${!isPow && typeof stripHTML === "function" ? stripHTML(c.strip) : ""}
      ${pows.length ? `<div class="ctip-pows">${pows.slice(0, 10).map(p => `<span>${esc(p.n)}</span>`).join("")}${pows.length > 10 ? `<span>+${pows.length - 10}</span>` : ""}</div>` : ""}
      ${lore ? `<p class="ctip-lore">${esc(lore)}</p>` : ""}`;
  };
  const hide = () => { clearTimeout(timer); cur = null; if (tip) tip.classList.remove("on"); };
  // le côté le plus libre : à droite ou à gauche si la bulle y tient, sinon dessous ou dessus ; toujours dans l'écran
  const place = el => {
    const r = el.getBoundingClientRect(), W = innerWidth, H = innerHeight, m = 12;
    tip.style.left = "0px"; tip.style.top = "0px";
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    const room = { right: W - r.right, left: r.left, below: H - r.bottom, above: r.top };
    let x, y;
    const side = room.right >= tw + m * 2 || room.left >= tw + m * 2 ? (room.right >= room.left ? "right" : "left") : (room.below >= room.above ? "below" : "above");
    if (side === "right" || side === "left") { x = side === "right" ? r.right + m : r.left - tw - m; y = r.top + r.height / 2 - th / 2; }
    else { x = r.left + r.width / 2 - tw / 2; y = side === "below" ? r.bottom + m : r.top - th - m; }
    tip.style.left = Math.round(Math.max(m, Math.min(x, W - tw - m))) + "px";
    tip.style.top = Math.round(Math.max(m, Math.min(y, H - th - m))) + "px";
    tip.dataset.side = side;
  };
  const show = (el, c) => showHTML(el, body(c));
  const showHTML = (el, html) => {
    if (!tip) { tip = document.createElement("div"); tip.className = "ctip"; tip.setAttribute("role", "tooltip"); document.body.append(tip); }
    tip.innerHTML = html; tip.classList.toggle("ctip-why", !!el.dataset.why);
    // la bulle ne dépasse jamais l'écran : plus étroite sur petit écran, le texte défile si besoin
    tip.style.maxHeight = (innerHeight - 24) + "px";
    tip.classList.add("on"); place(el);
    tip.querySelectorAll("img").forEach(i => i.complete || i.addEventListener("load", () => cur === el && place(el), { once: true }));
  };
  // détail d'un total : chaque source et sa valeur, puis la somme
  const why = el => {
    const k = el.dataset.why;
    // le modificateur d'un jet du lanceur de dés (dice.js) : ses sources, déjà calculées
    if (/^roll:/.test(k)) {
      const d = typeof DiceUI !== "undefined" && DiceUI.why(k.slice(5)); if (!d) return "";
      const en = LANG === "en", tot = d.rows.reduce((a, r) => a + r[2], 0);
      return `<div class="ctip-eye">${esc(d.eye || "")}</div><b class="why-t">${en ? "Modifier" : "Modificateur"} ${sign(tot).replace("-", "−")}</b>
        <table class="why">${d.rows.map(([n, src, v]) => `<tr><td>${esc(n || "")}${src ? `<small>${esc(src)}</small>` : ""}</td><td class="${v > 0 ? "plus" : "moins"}">${sign(v).replace("-", "−")}</td></tr>`).join("")}
        <tr class="why-sum"><td>Total</td><td>${sign(tot).replace("-", "−")}</td></tr></table>`;
    }
    const p = WHY_P; if (!p) return "";
    const en = LANG === "en", rows = totalsWhy(p, k), tot = rows.reduce((a, r) => a + r[2], 0);
    const lab = { VIG: en ? "Awareness" : "Vigilance", HP: en ? "Max HP" : "PV max", SPD: en ? "Speed" : "Vitesse" }[k] || (RAIL_FULL[k.replace(/d$/, "")] ? (/d$/.test(k) ? (en ? "Defence · " : "Défense · ") : "") + RAIL_FULL[k.replace(/d$/, "")][en ? 1 : 0] : k);
    const kind = /d$/.test(k) ? (en ? "Defence · save d20 " : "Défense · sauvegarde d20 ") + sign(tot - 10) : /^(STR|DEX|INT|WIL)$/.test(k) ? (en ? "Check · d20 " : "Test · d20 ") + sign(tot) : "";
    const isMod = /^(STR|DEX|INT|WIL)$/.test(k);
    return `<div class="ctip-eye">${esc(kind)}</div><b class="why-t">${esc(lab)} ${isMod ? sign(tot) : tot}${k === "SPD" ? " " + UNIT() : ""}</b>
      <table class="why">${rows.map(([n, src, v]) => `<tr><td>${esc(n || "")}${src ? `<small>${esc(src)}</small>` : ""}</td><td class="${v > 0 ? "plus" : "moins"}">${sign(v)}</td></tr>`).join("") || `<tr><td>${en ? "Nothing changes it" : "Rien ne le modifie"}</td><td>0</td></tr>`}
      <tr class="why-sum"><td>${en ? "Total" : "Total"}</td><td>${isMod ? sign(tot) : tot}</td></tr></table>`;
  };
  document.addEventListener("pointerover", e => {
    if (e.pointerType && e.pointerType !== "mouse") return;
    const w = e.target.closest?.("[data-why]");
    if (w) { if (w === cur) return; hide(); cur = w; timer = setTimeout(() => { if (cur !== w || !w.isConnected) return; const h = why(w); if (!h) return; showHTML(w, h); }, 200); return; }
    const el = e.target.closest?.("[data-card]");
    if (!el) return; if (el === cur) return;
    const c = typeof G !== "undefined" && G.byId?.[el.dataset.card];
    hide(); if (!c || !(c.text || c.lore)) return;
    cur = el; timer = setTimeout(() => cur === el && el.isConnected && show(el, c), 260);
  });
  document.addEventListener("pointerout", e => { if (cur && !cur.contains(e.relatedTarget)) hide(); });
  ["pointerdown", "keydown", "wheel"].forEach(t => document.addEventListener(t, hide, { passive: true, capture: true }));
  addEventListener("scroll", hide, { passive: true, capture: true });
})();

document.addEventListener("click", e => { if (e.target.closest("[data-import-dm]")) { Sheets._asPlayer = false; importForm(); } });

/* ---------- Lieux : la carte de Porteur sur la carte de combat ----------
   Le manuel garde sur l'appareil (porteurs.lieux.pj) un résumé de chaque fiche visible : PV, Vitesse, Tests, Sauvegardes,
   attaques, réserves, Blessures. Lieux (lieux/porteur.js) le lit pour la carte du pion lié au Porteur ; la fiche du manuel reste
   la bonne. Les PV changés dans Lieux sur une fiche de cet appareil reviennent ici (porteurs.fiches). */
const LIEUX_PJ = "porteurs.lieux.pj";
function lieuxExport() {
  try {
    const out = allSheets().map(s => {
      const p = normalize(clone(s.p)), t = totals(p), pool = pools(p, t), voc = G.byId[p.vocation], pt = portraitOf(p);
      const max = Math.max(0, t.HP), m = LANG === "en" ? 1 : 2.5;   // Vitesse : mètres du manuel en pieds de Lieux (4 m = 10 ft)
      return { id: p.id, nom: p.nom, joueur: s.joueur || "", kind: s.kind, voc: voc?.n || "", portrait: pt?.src || "", pj: !!pt?.pj,
        pv: { actuel: p.pv.actuel ?? max, max, temp: num(p.pv.temp) }, cond: condition(p), spd: Math.round(t.SPD * m),
        tests: { STR: t.STR, DEX: t.DEX, INT: t.INT, WIL: t.WIL }, saves: { STR: t.STRd, DEX: t.DEXd, INT: t.INTd, WIL: t.WILd }, vig: 10 + t.INT,
        atk: attacks(p, t).map(a => ({ n: a.n, hit: num(a.hit), dmg: /\d+d\d+/.test(a.dmg) ? a.dmg : "", ab: a.ab, kw: a.kw || "" })),
        sorts: pool.sorts ? [Math.max(0, pool.sorts - num(p.sorts.depense)), pool.sorts] : null,
        ardeur: pool.ardeur ? [Math.max(0, pool.ardeur - num(p.ardeur.depense)), pool.ardeur] : null,
        morts: { ok: p.morts.ok || 0, ko: p.morts.ko || 0 },
        blessures: (p.blessures || []).map(w => (G.byId[w] || G.cards.find(c => c.n === w || c.id === w) || {}).n || w), maj: p.maj || "",
        porte: (() => { try { return equipped(p).map(c => c.n).filter(Boolean); } catch (e) { return []; } })(),
        des: s.kind === "pub" ? null : lieuxDice(p, t) };
    });
    const txt = JSON.stringify({ lang: LANG, at: Date.now(), pj: out });
    if (localStorage.getItem(LIEUX_PJ)?.replace(/"at":\d+,/, "") !== txt.replace(/"at":\d+,/, "")) localStorage.setItem(LIEUX_PJ, txt);
  } catch (e) { }
}
/* Les jets du lanceur de dés du manuel (dice.js) : ses options (attaques, effets, tests, sauvegardes) et les habiletés qui changent un jet
   (Armes lourdes, Chance, Frappe ensorcelée…), avec leurs utilisations restantes. Lieux applique les mêmes règles. */
function lieuxDice(p, t) {
  if (typeof DiceUI === "undefined" || !DiceUI.FX) return null;
  const has = id => p.vocation === id || equipped(p).some(c => c.id === id);
  const opts = DiceUI.options(p).filter(o => o.kind !== "free").map(o => ({ key: o.key, kind: o.kind, n: o.n, sub: o.sub || "", hit: o.hit, dmg: o.dmg || [], dmod: o.dmod || 0,
    twoH: !!o.twoH, brutal: !!o.brutal, ranged: !!o.ranged, weapon: !!o.weapon, heal: !!o.heal, maxAdv: o.maxAdv, ab: o.ab || "", src: o.src || "", kw: o.kw || "", def: o.def || "",
    cost: num(o.cost),
    uses: o.kind === "eff" && o.src ? (u => u ? { max: u.max, left: Math.max(0, u.max - usedOf(p, o.src)) } : null)(usesOf(G.byId[o.src], t)) : null,
    // un consommable (potion…) : combien il en reste dans les emplacements d'objets ; Lieux en retire un à chaque usage
    qty: o.kind === "eff" && G.byId[o.src]?.tk === "Consumable" ? p.equip.objet.filter(v => cardId(v) === o.src).reduce((a, v) => a + (v.n || 1), 0) : null }));
  const fx = {};
  Object.entries(DiceUI.FX).forEach(([k, id]) => {
    if (!has(id)) return; const c = G.byId[id], u = usesOf(c, t), an = abilityName(c);
    fx[k] = { id, n: c?.n || id, ab: an || c?.n || id, max: u ? u.max : null, left: u ? Math.max(0, u.max - usedOf(p, id)) : null };
  });
  const tw = fx.litanie && (G.powers || []).find(x => x.deck_id === DiceUI.FX.litanie && x.en === "Twist Fate");
  if (tw) fx.litanie.twist = { n: tw.n, cost: num(tw.cost) };
  return { opts, fx, ardeur: pools(p, t).ardeur - num(p.ardeur.depense), half: { STR: Math.floor(t.STR / 2), INT: Math.floor(t.INT / 2) }, INT: t.INT };
}
// les fiches changent (chargement, base en ligne, modification) : le résumé suit
{ const r = refreshSheets, s = saveSoon;
  refreshSheets = function () { r.apply(this, arguments); lieuxExport(); };
  saveSoon = function () { s.apply(this, arguments); lieuxExport(); }; }
// Lieux a changé les PV, les utilisations, l'Ardeur ou les objets consommés d'une fiche de cet appareil : on reprend seulement ces champs, fiche par fiche.
// Jamais de remplacement de la liste : une liste vidée ailleurs (déconnexion dans un autre onglet) ne doit pas retirer de fiche ici.
addEventListener("storage", e => {
  if (e.key !== "porteurs.fiches" || !e.newValue) return;
  let list; try { list = JSON.parse(e.newValue); } catch (er) { return; }
  if (!Array.isArray(list)) return;
  let changed = false;
  for (const q of list) {
    const p = Sheets.local.find(x => x.id === q?.id); if (!p || !q.maj || (p.maj && q.maj <= p.maj)) continue;
    p.pv = { ...(p.pv || {}), actuel: q.pv?.actuel ?? p.pv?.actuel ?? null }; p.uses = q.uses || p.uses; p.ardeur = { ...(p.ardeur || {}), depense: q.ardeur?.depense ?? p.ardeur?.depense ?? 0 };
    if (Array.isArray(q.equip?.objet)) p.equip = { ...(p.equip || {}), objet: q.equip.objet };   // potions bues dans Lieux
    p.maj = q.maj; delete Sheets.work[p.id]; changed = true;
  }
  if (changed) { saveLocal(); refreshSheets(); }
});
