/* Porteurs · Manuel de jeu
   Règles, cartes et bestiaire : instantané du dépôt github.com/cedriclejeune/aspect (data/*.json, data/*.html).
   Campagnes : base de données de l'artefact (le MJ écrit, les joueurs lisent ; les secrets du MJ restent dans mj/). */
"use strict";
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const paras = t => esc(t).split(/\n\s*\n/).map(p => `<p>${p.replace(/\n/g, "<br>")}</p>`).join("");
/* Portraits à l'encre des PNJ rencontrés (img/pnj/), retrouvés par leur nom : le premier motif qui correspond gagne */
const PNJ_ART = [[/loup.*clitaria|loup cuisinier/, "loup-de-clitaria"], [/clitaria|clutaria/, n => /vraie|vieille|veritable|telle qu.elle est/.test(n) ? "clitaria-vraie" : "clitaria"],
  [/mere.*orphelin|mere des enfants/, "mere-des-orphelins"], [/orphelin/, "faux-orphelins"], [/\bormr\b|hrafnkel/, "ormr"], [/\basta\b/, "asta"], [/aelweth/, "aelweth"],
  [/ulfar/, "ulfar"], [/chadbjorn|chad bjorn|\bchad\b/, "chadbjorn"], [/akkar/, "akkar"], [/\bt(?:oo|ou|o|u)f(?:i|y)[gk]/, "toofig"], [/marchand nain|nain de bredavik/, "marchand-nain"], [/corbeau|kraka/, "corbeau"]];
function pnjArt(name) { const n = norm(name); for (const [re, f] of PNJ_ART) if (re.test(n)) return `img/pnj/${typeof f === "function" ? f(n) : f}.jpg`; return null; }
/* Deux visages : au survol, l'autre image apparaît */
const PNJ_ALT = { "img/pnj/clitaria.jpg": "img/pnj/clitaria-vraie.jpg", "img/pnj/clitaria-vraie.jpg": "img/pnj/clitaria.jpg" };
const pnjImg = (name, w) => { const a = pnjArt(name); return a ? `<img src="${a}" alt="" loading="lazy" style="float:right;width:${w || 96}px;margin:0 0 8px 12px;border-radius:8px;background:#fff">` : ""; };
/* Portraits en couleur des Porteurs (vue de face des fiches d'animation, img/pj/couleur/) */
const PJ_ART = [[/far ?reacher/, "far-reacher"], [/hilda/, "hilda"], [/kramus|cramus/, "kramus"], [/zoub|\bzub\b|\bzug\b|\bzog\b|\bzob\b/, "zoub"], [/chadbjorn|chad bjorn|\bchad\b/, "chadbjorn"]];
function pjArt(name) { const n = norm(name); for (const [re, f] of PJ_ART) if (re.test(n)) return `img/pj/couleur/${f}.jpg`; return null; }
const persoArt = (name, pj) => pj ? pjArt(name) : pnjArt(name);
const pjImg = (name, w) => { const a = pjArt(name); return a ? `<img src="${a}" alt="" loading="lazy" style="float:right;width:${w || 96}px;margin:0 0 8px 12px;border-radius:8px;background:#fff">` : ""; };
/* Tuiles de personnage : grande image à gauche, texte à droite ; un clic ouvre la fiche détaillée */
(() => { const s = document.createElement("style"); s.textContent = `
.ptiles{display:grid;grid-template-columns:1fr;gap:14px}
.ptile{display:grid;grid-template-columns:1fr 2fr;gap:18px;align-items:stretch;min-height:340px;text-align:left;width:100%;cursor:pointer;font:inherit;color:inherit;margin:0}
.ptile:hover{filter:brightness(1.06)}
.ptile .pt-art{position:relative;height:100%;min-height:100%;border-radius:8px;background:#fff;display:grid;place-items:center;overflow:hidden}
.ptile .pt-art img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;padding:6px;box-sizing:border-box}
.ptile .pt-art img.pt-alt,.pfull .pf-art img.pt-alt{background:#fff;opacity:0;transition:opacity .45s ease}
.ptile:hover .pt-art img.pt-alt,.ptile:focus-visible .pt-art img.pt-alt,.pfull .pf-art:hover img.pt-alt{opacity:1}
.pfull .pf-art{position:relative}
.pfull .pf-art img.pt-alt{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
.ptile .pt-art .rune{font-size:2.6rem;color:#a08a63}
.ptile .pt-tx{min-width:0;height:100%;display:flex;flex-direction:column;gap:8px;padding:4px 0}
.ptile .pt-h{display:flex;gap:8px;justify-content:space-between;align-items:flex-start}
.ptile .pt-h b{font-size:1.4rem}
.ptile .pt-notes{display:-webkit-box;-webkit-line-clamp:9;-webkit-box-orient:vertical;overflow:hidden;margin:0;font-size:.92rem}
.ptile .pt-more{margin-top:auto;font-size:.82rem;opacity:.75}
.pfull{display:grid;grid-template-columns:minmax(160px,260px) 1fr;gap:18px;align-items:start}
.pfull .pf-art{background:#fff;border-radius:10px;overflow:hidden}
.pfull .pf-art img{width:100%;display:block}
@media(max-width:560px){.pfull{grid-template-columns:1fr}.pfull .pf-art{max-width:240px;margin:auto}.ptile{min-height:240px;gap:12px}.ptile .pt-h b{font-size:1.15rem}.ptile .pt-notes{-webkit-line-clamp:6}}`; document.head.appendChild(s); })();
const SEARCH_ICO = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>';

let toastT;
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 2600); }

/* ---------- Feuille (détail, formulaires) ---------- */
let sheetCleanup = null;
function openSheet(html, after) {
  const old = $("#sheetBody"), fresh = old.cloneNode(false);  // un corps neuf : aucun écouteur d'une feuille précédente
  old.replaceWith(fresh); fresh.innerHTML = html;
  $("#sheet").classList.add("on"); $("#scrim").classList.add("on");
  $("#sheet").scrollTop = 0;
  if (after) sheetCleanup = after($("#sheetBody")) || null;
}
function closeSheet() {
  $("#sheet").classList.remove("on"); $("#scrim").classList.remove("on");
  if (typeof sheetCleanup === "function") sheetCleanup();
  sheetCleanup = null;
}

/* ---------- Données du jeu ---------- */
const G = { meta: null, cards: [], powers: [], foes: [], gloss: [], books: {}, byId: {} };
/* Codes de caractéristique internes (STR, DEX, INT, WIL), affichés FOR/AGI/INT/VOL en français */
const tagLabel = t => ({ boss: "Boss", leader: LANG === "fr" ? "Meneur" : "Leader" }[t] || t);
const SYM = { STR: "str", DEX: "dex", INT: "int", WIL: "wil" };
const symLabel = s => LANG === "fr" ? ({ STR: "FOR", DEX: "AGI", INT: "INT", WIL: "VOL" }[s] || s) : s;
const UNIT = () => LANG === "fr" ? "m" : "ft";
const STRIP_LBL = new Proxy({}, { get: (_, k) => ({ STR: ["str", symLabel("STR")], DEX: ["dex", symLabel("DEX")], INT: ["int", "INT"], WIL: ["wil", symLabel("WIL")],
  STRd: ["str-def", LANG === "fr" ? "Déf. FOR" : "STR Def."], DEXd: ["dex-def", LANG === "fr" ? "Déf. AGI" : "DEX Def."], INTd: ["int-def", LANG === "fr" ? "Déf. INT" : "INT Def."], WILd: ["wil-def", LANG === "fr" ? "Déf. VOL" : "WIL Def."],
  HP: ["hp", LANG === "fr" ? "PV" : "HP"], SPD: ["spd", LANG === "fr" ? "Vitesse (m)" : "Speed (ft)"] })[k], ownKeys: () => ["STR", "DEX", "INT", "WIL", "STRd", "DEXd", "INTd", "WILd", "HP", "SPD"], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) });
const TYPE_GROUP = {  // par type de carte (tk), le même dans les deux langues
  Calling: "vocations", Weapon: "materiel", Armor: "materiel", Shield: "materiel", Jewelry: "materiel", Consumable: "materiel",
  Container: "materiel", Instrument: "materiel", Recipe: "materiel", Trait: "runes", Technique: "runes", Domain: "runes",
  Spellbook: "paquets", Glamour: "paquets", Divine: "paquets", Nature: "paquets", Pact: "paquets", Wound: "blessures"
};
const GROUPS = [["tout", "Toutes", ""], ["vocations", "Vocations", "ᛟ"], ["materiel", "Matériel", "ᛉ"], ["runes", "Runes", "ᚱ"], ["paquets", "Paquets", "ᚲ"], ["sorts", "Sorts et pouvoirs", "ᛊ"], ["blessures", "Blessures", "ᚾ"], ["adversaires", "Adversaires", "ᚦ"]];
const TYPE_RUNE = { vocations: "ᛟ", materiel: "ᛉ", runes: "ᚱ", paquets: "ᚲ", sorts: "ᛊ", blessures: "ᚾ" };

async function loadJSON(p) { const r = await fetch(p, { cache: "no-cache" }); if (!r.ok) throw new Error(p); return r.json(); }
/* ---------- Version du contenu (synchronisé depuis GitHub) ---------- */
const getVersion = () => fetch("version.json", { cache: "no-store" }).then(r => r.ok ? r.json() : null).catch(() => null);
let VER = null; getVersion().then(v => { VER = v; $$("[data-runline]").forEach(e => e.innerHTML = runLine()); });
const fmtDate = iso => { try { return new Date(iso).toLocaleString(LANG === "en" ? "en-GB" : "fr-CA", { dateStyle: "medium", timeStyle: "short" }); } catch (e) { return iso || "?"; } };
function verLine() {
  const m = G.meta || {};
  return `Version GitHub <b data-noi18n>${esc(m.commit || "?")}</b> du ${esc(m.date || "?")}${VER && VER.synced ? ` · publiée le <span data-noi18n>${esc(fmtDate(VER.synced))}</span>` : ""}`;
}
// la version Git qui tourne : en ligne, celle publiée par site.yml ; en local, celle de la copie (outils/serve.py)
const enLocal = v => !!(v && v.local) || !/\.(web\.app|firebaseapp\.com)$/.test(location.hostname);
function runLine() {
  const v = VER || {}, c = v.commit, T = (fr, en) => LANG === "en" ? en : fr;
  const lien = c ? `<a href="https://github.com/cedriclejeune/aspect/commit/${encodeURIComponent(c)}" target="_blank" rel="noopener"><b>${esc(c)}</b></a>` : "<b>?</b>";
  const ou = enLocal(v) ? T("en local", "running locally") : T("en ligne", "online");
  const mod = v.dirty ? ` · ${v.dirty} ${T("fichier(s) modifié(s) non commité(s)", "uncommitted file(s)")}` : "";
  return `<span data-noi18n>${lien}${v.date ? " · " + esc(v.date) : ""} · ${ou}${v.branch && v.branch !== "main" ? " · " + T("branche", "branch") + " " + esc(v.branch) : ""}${mod}</span>`;
}
let updating = false;
async function checkUpdate(btn) {
  if (updating) return; updating = true;
  if (btn) { btn.disabled = true; btn.classList.add("spin"); }
  try {
    const v = await getVersion();
    if (!v) { toast("Impossible de vérifier : connexion indisponible."); return; }
    if (VER && v.app && VER.app && v.app !== VER.app) { toast("Nouvelle version du manuel : rechargement…"); setTimeout(() => location.reload(), 900); return; }
    const before = { c: G.cards.length + G.powers.length, f: G.foes.length, g: G.gloss.length, commit: (G.meta || {}).commit };
    VER = v;
    if (v.commit && v.commit === before.commit) { toast(`Le manuel est à jour (${v.commit}).`); return; }
    G.books = {}; dataReady = loadData(); await dataReady;
    if (G.err) { toast("La mise à jour n'a pas pu être chargée. Réessayez."); return; }
    ["#v-cartes", "#v-bestiaire"].forEach(s => { $(s).dataset.built = ""; $(s).innerHTML = ""; });
    glossRe = null; glossMap = {}; lastView = "";
    const d = (n, o, t) => n > o ? `+${n - o} ${t}` : "";
    const news = [d(G.cards.length + G.powers.length, before.c, "cartes"), d(G.foes.length, before.f, "adversaires"), d(G.gloss.length, before.g, "termes")].filter(Boolean).join(", ");
    toast(`Mis à jour vers ${G.meta.commit}${news ? " : " + news : ""}.`);
    if (typeof refreshSheets === "function") refreshSheets(); route();
  } finally {
    updating = false;
    $$("[data-update]").forEach(b => { b.disabled = false; b.classList.remove("spin"); });
    $$("[data-verline]").forEach(e => e.innerHTML = verLine());
    $$("[data-runline]").forEach(e => e.innerHTML = runLine());
  }
}
let dataReady = loadData();
async function loadData() {
  try {
    const d = `data/${LANG}/`;
    const [meta, cartes, gloss] = await Promise.all([loadJSON(d + "meta.json"), loadJSON(d + "cartes.json"), loadJSON(d + "glossaire.json")]);
    Object.assign(G, { meta, cards: cartes.cards, powers: cartes.powers, foes: cartes.foes, gloss, byId: {}, err: false });
    G.cards.forEach(c => { if (c.id) G.byId[c.id] = c; });
    G.powers.forEach((p, i) => { p.pid = "P" + i; G.byId[p.pid] = p; });
  } catch (e) { G.err = true; }
}
const symImgs = syms => (syms || []).map(s => `<img src="symbols/${SYM[s]}.svg" alt="${s}" width="18" height="18">`).join("");

/* ---------- Navigation ---------- */
const TAB_OF = { accueil: "accueil", regles: "regles", cartes: "cartes", campagnes: "campagnes", campagne: "campagnes", porteurs: "porteurs", perso: "porteurs" };
const CRUMB = { accueil: "Manuel de jeu", regles: "Règles", cartes: "Cartes", campagnes: "Campagnes", porteurs: "Porteurs" };
function go(h) { if (location.hash.slice(1) !== h) location.hash = h; else route(); }
let lastView = "";
function route() {
  closeSheet();
  const h = location.hash.slice(1) || "accueil";
  let view = "accueil", arg = null;
  if (h === "regles" || h.startsWith("regles-")) { view = "regles"; arg = h.slice(7) || "joueurs"; }
  else if (h.startsWith("c-")) { view = "campagne"; arg = h.slice(2).split("--"); }
  else if (h.startsWith("p-")) { view = "perso"; arg = h.slice(2).split("--"); }
  else if (["cartes", "campagnes", "accueil", "porteurs"].includes(h)) view = h;
  else if (h === "fiches") view = "porteurs";                                   // ancien menu : Fiches -> Porteurs
  else if (h === "bestiaire") { view = "cartes"; cardGroup = "adversaires"; }   // ancien menu : Bestiaire -> Cartes › Adversaires
  if (typeof Sheets !== "undefined") Sheets._asPlayer = false;
  $$(".view").forEach(v => v.classList.toggle("on", v.id === "v-" + (view === "porteurs" ? "fiches" : view)));
  const tab = TAB_OF[view];
  $$("[data-tab]").forEach(b => b.dataset.tab === tab ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"));
  $("#crumb").textContent = view === "campagne" || view === "perso" ? "" : (CRUMB[view] || "");
  const keepScroll = view === "campagne" && lastView === h.split("--").slice(0, 2).join("--") && pendingJump;
  if (view === "accueil") renderHome();
  if (view === "regles") renderRules(arg);
  if (view === "cartes") renderCards();
  if (view === "campagnes") renderCampList();
  if (view === "porteurs") renderSheets();
  if (view === "campagne") renderCampaign(arg);
  if (view === "perso") renderSheet(arg);
  if (!keepScroll && !pendingJump && !pendingRuleJump) window.scrollTo(0, 0);
  lastView = h.split("--").slice(0, 2).join("--");
  setHdr();
}

/* ===================================================================
   ACCUEIL
   =================================================================== */
async function renderHome() {
  await dataReady;
  const v = $("#v-accueil");
  const camps = campList();
  const m = G.meta || {};
  v.innerHTML = `
  <div class="hero">
    <span class="runes" aria-hidden="true">ᛈᛟᚱᛏᛖᚢᚱᛊ</span>
    <h1>PORTEURS</h1>
    <span class="tag">Ce qui persiste compte · Manuel de jeu</span>
    <p>Un jeu de rôle coopératif, sans classes ni niveaux, joué avec des cartes. Chaque Porteur naît avec une <strong>Vocation</strong> qu'il garde à vie ; tout le reste est une carte dans un <strong>Emplacement</strong> : le matériel qu'il équipe et les <strong>Runes</strong> qu'il grave en lui. Ce manuel rassemble les règles, les cartes, les adversaires et vos campagnes.</p>
  </div>
  <h2 class="sec">Vos campagnes</h2>
  <div class="camp-cards">${camps.map(campCard).join("") || (Store.status === "loading" ? `<p class="empty">Chargement des campagnes…</p>` : `<div class="empty-cta"><p>Aucune campagne pour l'instant.${Store.canEdit ? "" : " Le MJ n'en a pas encore créé : préparez votre Porteur en attendant."}</p>${Store.canEdit ? `<button class="btn" data-go="campagnes" data-newcamp>+ Créer une campagne</button>` : `<button class="btn" data-go="fiches">+ Créer mon Porteur</button>`}</div>`)}</div>
  <h2 class="sec">Le manuel</h2>
  <div class="tiles">
    <button class="tile" data-go="regles"><span class="ico">ᛏ</span><b>Règles du joueur</b><span>Personnages, tests, combat, magie, progression.</span></button>
    <button class="tile" data-go="regles-mj"><span class="ico">ᛗ</span><b>Guide du MJ</b><span>Épreuves, adversaires, Boss, butin, rencontres.</span></button>
    <button class="tile" data-go="regles-glossaire"><span class="ico">ᚨ</span><b>Glossaire</b><span>${G.gloss.length || "Les"} termes du jeu, avec leur nom anglais.</span></button>
    <button class="tile" data-go="cartes"><span class="ico">ᛞ</span><b>Cartes de jeu</b><span>${G.cards.length + G.powers.length || ""} cartes : Vocations, matériel, Runes, sorts, Blessures.</span></button>
    <a class="tile" href="lieux/index.html" style="text-decoration:none;color:inherit"><span class="ico">ᛟ</span><b>Lieux</b><span>Cartes de combat : décrivez un lieu, placez arbres, murs et tours, en plan ou en 3D.</span></a>
    <button class="tile" data-go="porteurs"><span class="ico">ᛒ</span><b>Porteurs</b><span>Vos Porteurs, enregistrés dans votre compte : matériel, Runes, totaux, PV.</span></button>
    <button class="tile" data-go="bestiaire"><span class="ico">ᚦ</span><b>Bestiaire</b><span>${G.foes.length || ""} cartes d'Adversaire, du rat géant au chef ogre.</span></button>
  </div>
  <button class="btn update" data-update><span class="ico" aria-hidden="true">↻</span> Vérifier les nouvelles règles</button>
  <p class="source">Règles, cartes et bestiaire tirés du dépôt <a href="https://github.com/cedriclejeune/aspect">cedriclejeune/aspect</a>. <span data-verline>${verLine()}</span>.${G.err ? " Les données du jeu n'ont pas pu être chargées : rechargez la page." : ""}</p>`;
}

/* ===================================================================
   RÈGLES
   =================================================================== */
let glossRe = null, glossMap = {};
function buildGlossRe() {
  if (glossRe) return;
  const keys = [];
  G.gloss.forEach(g => {
    const base = g.t.replace(/\s*\(.*?\)\s*/g, "").trim();
    if (base.length < 3) return;
    keys.push(base); glossMap[norm(base)] = g;
  });
  keys.sort((a, b) => b.length - a.length);
  const e = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  glossRe = new RegExp("(?<![\\p{L}])(" + keys.map(e).join("|") + ")(s|x)?(?![\\p{L}])", "gu");
}
function linkGlossary(root) {
  buildGlossRe();
  let seen = new Set();
  const blocks = $$("h2, p, li, td", root);
  blocks.forEach(b => {
    if (b.tagName === "H2") { seen = new Set(); return; }
    if (b.closest("figure, blockquote.card")) return;
    const walker = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
    const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(node => {
      if (node.parentElement.closest("a, h2, h3, h4")) return;
      const txt = node.textContent; let last = 0, m, frag = null;
      glossRe.lastIndex = 0;
      while ((m = glossRe.exec(txt))) {
        const g = glossMap[norm(m[1])]; if (!g || seen.has(g.t)) continue;
        seen.add(g.t); frag = frag || document.createDocumentFragment();
        const a = document.createElement("a"); a.className = "gl"; a.dataset.gl = g.t; a.href = "#regles-glossaire"; a.textContent = m[0];
        frag.append(txt.slice(last, m.index), a); last = m.index + m[0].length;
      }
      if (frag) { frag.append(txt.slice(last)); node.replaceWith(frag); }
    });
  });
}
function glossSheet(term) {
  const g = G.gloss.find(x => x.t === term); if (!g) return;
  openSheet(`<div class="eyebrow">${esc(g.c)}</div><h3 class="st">${esc(g.t)}</h3>${g.alt ? `<div class="muted" style="font-style:italic;font-size:.9rem">${LANG === "fr" ? "En anglais :" : "In French:"} <span data-noi18n>${esc(g.alt)}</span></div>` : ""}
    <p>${esc(g.d)}</p><div class="row"><button class="btn" data-go="regles-glossaire">Ouvrir le glossaire</button></div>`);
}
let rulesTab = "joueurs", pendingRuleJump = null, glossCat = "tout";
async function renderRules(tab) {
  await dataReady;
  if (!["joueurs", "mj", "glossaire"].includes(tab)) tab = "joueurs";
  rulesTab = tab;
  const v = $("#v-regles");
  const head = `<div class="page-head"><div class="eyebrow">Règles · édition française</div>
    <div class="seg" role="group" aria-label="Livre">
      <button aria-pressed="${tab === "joueurs"}" data-go="regles">Règles du joueur</button>
      <button aria-pressed="${tab === "mj"}" data-go="regles-mj">Guide du MJ</button>
      <button aria-pressed="${tab === "glossaire"}" data-go="regles-glossaire">Glossaire</button></div></div>`;
  if (tab === "glossaire") {
    const cats = [...new Set(G.gloss.map(g => g.c))];
    v.innerHTML = head + `<div class="sticky-tools"><div>
      <label class="search">${SEARCH_ICO}<input id="gq" type="search" placeholder="Chercher un terme, une définition, un mot anglais…" autocomplete="off"></label>
      <div class="chips" id="gcats"><button class="chip" data-gcat="tout" aria-pressed="${glossCat === "tout"}">Tous · ${G.gloss.length}</button>${cats.map(c => `<button class="chip" data-gcat="${esc(c)}" aria-pressed="${glossCat === c}">${esc(c)}</button>`).join("")}</div>
    </div></div><div class="gloss-grid" id="ggrid" data-noi18n></div>`;
    const draw = () => {
      const q = norm($("#gq").value.trim());
      const list = G.gloss.filter(g => (glossCat === "tout" || g.c === glossCat) && (!q || norm(g.t + " " + g.d + " " + g.alt).includes(q)));
      $("#ggrid").innerHTML = list.map(g => `<article class="gterm"><div class="cat">${esc(g.c)}</div><h3>${esc(g.t)}</h3>${g.alt ? `<div class="en">${esc(g.alt)}</div>` : ""}<p>${esc(g.d)}</p></article>`).join("")
        || `<p class="empty">Aucun terme ne correspond. Essayez un autre mot ou choisissez « Tous ».</p>`;
    };
    $("#gq").addEventListener("input", draw);
    $("#gcats").addEventListener("click", e => { const c = e.target.closest("[data-gcat]"); if (!c) return; glossCat = c.dataset.gcat; $$("[data-gcat]").forEach(b => b.setAttribute("aria-pressed", b === c)); draw(); });
    draw();
    return;
  }
  const toc = (G.meta?.books?.[tab]) || [];
  v.innerHTML = head + `<div class="sticky-tools"><div>
      <div class="row" style="flex-wrap:nowrap"><label class="search" style="flex:1">${SEARCH_ICO}<input id="rq" type="search" placeholder="Chercher dans ${tab === "mj" ? "le Guide du MJ" : "les Règles du joueur"}…" autocomplete="off"></label>
      <button class="btn ghost small" id="tocBtn">Sommaire</button></div>
      <div class="results" id="rres" hidden></div></div></div>
    <div class="rnav" id="rnav" hidden><span class="rnav-q"></span><button class="icon-btn" data-rnav="-1" aria-label="Résultat précédent">‹</button><button class="icon-btn" data-rnav="1" aria-label="Résultat suivant">›</button><button class="icon-btn" data-rnav="list">Liste</button><button class="icon-btn" data-rnav="x" aria-label="Effacer la recherche">✕</button></div>
    <div class="book-wrap"><nav class="book-toc" aria-label="Sommaire"><ul class="toc-list">${toc.map(t => `<li><a href="#${t.id}" class="l${t.l}" data-rj="${t.id}">${esc(t.t)}</a></li>`).join("")}</ul></nav>
    <article class="book" id="book" data-noi18n><p class="muted">Chargement…</p></article></div>`;
  const bk = LANG + "/" + tab;
  if (!G.books[bk]) {
    try { const r = await fetch(`data/${bk}.html`, { cache: "no-cache" }); if (!r.ok) throw 0; G.books[bk] = await r.text(); } catch (e) { $("#book").innerHTML = `<p class="empty">Le livre n'a pas pu être chargé. Vérifiez la connexion puis rechargez la page.</p>`; return; }
  }
  if (rulesTab !== tab || !$("#book")) return;
  const book = $("#book"); book.innerHTML = G.books[bk];
  linkGlossary(book);
  // sommaire actif
  const heads = $$("h2[id], h3[id]", book);
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) $$(".book-toc a").forEach(a => a.classList.toggle("cur", a.dataset.rj === e.target.id)); }), { rootMargin: "-25% 0px -65% 0px" });
  heads.forEach(h => io.observe(h));
  // recherche
  let t;
  $("#rq").addEventListener("input", () => { clearTimeout(t); $("#rnav").hidden = true; t = setTimeout(() => searchBook(book), 180); });
  // revenir dans le champ rouvre la liste des résultats
  const openList = () => { if (RS.ids.length || $("#rres").innerHTML) { $("#rres").hidden = false; $("#rnav").hidden = true; } };
  $("#rq").addEventListener("focus", openList); $("#rq").addEventListener("click", openList);
  $("#rq").addEventListener("keydown", e => { if (e.key === "Escape") closeRuleList(); });
  $("#rnav").addEventListener("click", e => {
    const b = e.target.closest("[data-rnav]"); if (!b) return; const k = b.dataset.rnav;
    if (k === "x") { $("#rq").value = ""; searchBook(book); $("#rnav").hidden = true; return; }
    if (k === "list") { $("#rnav").hidden = true; $("#rres").hidden = false; const st = $(".sticky-tools"); st.scrollIntoView({ block: "start" }); $("#rq").focus({ preventScroll: true }); return; }
    if (!RS.ids.length) return;
    RS.i = (RS.i + +k + RS.ids.length) % RS.ids.length; showRuleHit();
  });
  $("#tocBtn").addEventListener("click", () => openSheet(`<h3 class="st">Sommaire</h3><ul class="toc-list" style="margin-top:12px">${toc.map(x => `<li><a href="#${x.id}" class="l${x.l}" data-rj="${x.id}">${esc(x.t)}</a></li>`).join("")}</ul>`));
  if (pendingRuleJump) { const id = pendingRuleJump; pendingRuleJump = null; jumpRule(id); }
}
function sectionOf(el, book) {
  let n = el; while (n && n.parentElement !== book) n = n.parentElement;
  let p = n; while (p && !/^H[23]$/.test(p.tagName)) p = p.previousElementSibling;
  return p ? p.textContent : "";
}
/* Recherche dans les règles : après un clic sur un résultat, la liste se replie et une barre flottante
   garde la recherche (n / total, précédent, suivant, liste) — le passage n'est plus caché derrière les résultats. */
const RS = { ids: [], i: 0, q: "" };
// un clic en dehors du champ et de la liste referme la liste (la barre flottante revient si un résultat a été choisi)
function closeRuleList() {
  const box = $("#rres"); if (!box || box.hidden) return;
  box.hidden = true; if (RS.picked && RS.ids.length) $("#rnav").hidden = false;
}
document.addEventListener("pointerdown", e => {
  const box = $("#rres"); if (!box || box.hidden) return;
  if (e.target.closest("#rres") || e.target.closest(".search") && e.target.closest(".sticky-tools") && box.parentElement.contains(e.target)) return;
  closeRuleList();
});
function showRuleHit() {
  const nav = $("#rnav"); if (!nav || !RS.ids.length) return;
  $("#rres").hidden = true; nav.hidden = false; RS.picked = true;
  $(".rnav-q", nav).innerHTML = `« ${esc(RS.q)} » <b>${RS.i + 1}</b> / ${RS.ids.length}`;
  $$("#rres .result").forEach((b, k) => b.classList.toggle("cur", k === RS.i));
  jumpRule(RS.ids[RS.i]);
}
function searchBook(book) {
  const q = norm($("#rq").value.trim()), box = $("#rres");
  RS.ids = []; RS.i = 0; RS.q = $("#rq").value.trim(); RS.picked = false;
  if (q.length < 2) { box.hidden = true; box.innerHTML = ""; return; }
  const hits = [];
  $$("h2, h3, h4, p, li, td", book).forEach(el => {
    if (hits.length >= 40 || el.closest("figure")) return;
    const t = el.textContent.replace(/\s+/g, " "); const i = norm(t).indexOf(q);
    if (i < 0) return;
    if (!el.id) el.id = "rh" + Math.random().toString(36).slice(2, 8);
    const st = Math.max(0, i - 60), en = Math.min(t.length, i + q.length + 80);
    RS.ids.push(el.id);
    hits.push(`<button class="result" data-rj="${el.id}" data-rk="${hits.length}"><small>${esc(sectionOf(el, book))}</small>${st > 0 ? "…" : ""}${esc(t.slice(st, i))}<mark class="hit">${esc(t.slice(i, i + q.length))}</mark>${esc(t.slice(i + q.length, en))}${en < t.length ? "…" : ""}</button>`);
  });
  box.hidden = false;
  box.innerHTML = hits.join("") || `<p class="empty" style="padding:6px 0">Aucun passage ne contient « ${esc($("#rq").value)} ».</p>`;
}
function jumpRule(id) {
  const el = document.getElementById(id); if (!el) return;
  // sous l'en-tête et la barre de recherche, jamais caché derrière
  const st = $(".sticky-tools"), hdr = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--hdr")) || 57;
  const cover = hdr + (st && st.getBoundingClientRect().height < innerHeight * 0.5 ? st.getBoundingClientRect().height : 70) + 16;
  const y = el.getBoundingClientRect().top + scrollY - (/^H/.test(el.tagName) ? cover : Math.max(cover, innerHeight * 0.32));
  scrollTo({ top: Math.max(0, y) });
  if (!/^H/.test(el.tagName)) { el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash"); }
}

/* ===================================================================
   CARTES
   =================================================================== */
let cardGroup = "tout", cardRank = "", cardSym = "";
function cardTile(c) {
  const isPow = !!c.pid;
  const grp = isPow ? "sorts" : TYPE_GROUP[c.tk];
  const art = c.art ? `<img class="art" src="${c.art}" alt="" loading="lazy">` : `<div class="art none">${TYPE_RUNE[grp] || "ᚱ"}</div>`;
  return `<button class="pcard${grp === "blessures" ? " wound" : ""}" data-card="${isPow ? c.pid : c.id || ""}" data-cn="${esc(c.n)}">
    ${art}<span class="nm">${esc(c.n)}</span>
    <span class="meta"><span>${esc(isPow ? c.kind + (c.cost ? ` · ${c.cost}` : "") : c.type)}</span>${c.rank ? `<span class="rank">${c.rank}</span>` : ""}</span>
    ${!isPow && c.sym?.length && c.sym.length < 4 ? `<span class="meta"><span class="syms">${symImgs(c.sym)}</span></span>` : ""}</button>`;
}
async function renderCards() {
  await dataReady;
  const v = $("#v-cartes");
  if (!v.dataset.built) {
    v.dataset.built = "1";
    v.innerHTML = `<div class="page-head"><div class="eyebrow">Set de base · Rangs I et II</div><h1 class="title">Cartes</h1>
      <p class="lede">Tout ce qu'un Porteur peut équiper ou graver, et les Adversaires qu'il affronte. Touchez une carte pour lire son texte complet.</p></div>
      <div class="sticky-tools"><div>
        <label class="search">${SEARCH_ICO}<input id="cq" type="search" placeholder="Chercher une carte, un effet, un mot-clé…" autocomplete="off"></label>
        <div class="chips" id="cgroups">${GROUPS.map(([k, n, r]) => `<button class="chip" data-cg="${k}" aria-pressed="${k === cardGroup}">${r ? `<span class="rune">${r}</span>` : ""}${n}</button>`).join("")}</div>
        <div class="chips" id="cfilters"><button class="chip" data-cr="" aria-pressed="true">Tous rangs</button><button class="chip" data-cr="I" aria-pressed="false">Rang I</button><button class="chip" data-cr="II" aria-pressed="false">Rang II</button>
          ${["STR", "DEX", "INT", "WIL"].map(s => `<button class="chip" data-cs="${s}" aria-pressed="false"><img src="symbols/${SYM[s]}.svg" alt="" width="18" height="18" style="background:var(--vellum);border-radius:4px">${symLabel(s)}</button>`).join("")}</div>
        <div class="chips" id="ftags" hidden><button class="chip" data-ft="" aria-pressed="true">Tous · ${G.foes.length}</button>${[["Small", "Petits"], ["Medium", "Moyens"], ["Large", "Grands"]].map(([k, n]) => `<button class="chip" data-ft="${k}" aria-pressed="false">${n}</button>`).join("")}${[...new Set(G.foes.flatMap(f => f.tags))].map(t => `<button class="chip" data-ft="${esc(t)}" aria-pressed="false">${tagLabel(t)}</button>`).join("")}</div>
      </div></div><div class="cardgrid" id="cgrid"></div><div id="cfoes"></div>`;
    $("#cq").addEventListener("input", drawCards);
    v.addEventListener("click", e => {
      const g = e.target.closest("[data-cg]"); if (g) { cardGroup = g.dataset.cg; $$("[data-cg]").forEach(b => b.setAttribute("aria-pressed", b === g)); drawCards(); }
      const r = e.target.closest("[data-cr]"); if (r) { cardRank = r.dataset.cr; $$("[data-cr]").forEach(b => b.setAttribute("aria-pressed", b === r)); drawCards(); }
      const ft = e.target.closest("[data-ft]"); if (ft) { foeTag = ft.dataset.ft; $$("[data-ft]").forEach(b => b.setAttribute("aria-pressed", b === ft)); drawCards(); }
      const s = e.target.closest("[data-cs]"); if (s) { cardSym = cardSym === s.dataset.cs ? "" : s.dataset.cs; $$("[data-cs]").forEach(b => b.setAttribute("aria-pressed", b.dataset.cs === cardSym)); drawCards(); }
    });
  }
  drawCards();
}
function drawCards() {
  const q = norm($("#cq")?.value.trim());
  let list = [];
  if (cardGroup === "tout" || cardGroup === "sorts") list = list.concat(cardGroup === "sorts" ? [] : G.cards);
  else list = G.cards.filter(c => TYPE_GROUP[c.tk] === cardGroup);
  if (cardGroup === "tout" || cardGroup === "sorts") list = list.concat(G.powers);
  list = list.filter(c => {
    if (cardRank && !c.pid && c.rank !== cardRank) return false;
    if (cardRank && c.pid) { const d = G.byId[c.deck_id]; if (!d || d.rank !== cardRank) return false; }
    if (cardSym && (c.pid || !c.sym?.includes(cardSym))) return false;
    return !q || norm([c.n, c.en, c.type, c.kind, c.kw, c.text, c.lore, c.deck].join(" ")).includes(q);
  });
  // Adversaires : une catégorie des cartes (aussi dans « Toutes »), avec leurs propres filtres de taille et de type
  const foesOn = cardGroup === "adversaires" || (cardGroup === "tout" && !cardRank && !cardSym);
  const foes = !foesOn ? [] : G.foes.filter(f => (!foeTag || cardGroup !== "adversaires" || f.sk === foeTag || f.tags.includes(foeTag)) && (!q || norm([f.n, f.en, f.own, f.senses, f.carries.map(c => c.n).join(" ")].join(" ")).includes(q)));
  $$("[data-cg]").forEach(b => b.setAttribute("aria-pressed", b.dataset.cg === cardGroup));
  $("#ftags").hidden = cardGroup !== "adversaires";
  $("#cfilters").hidden = cardGroup === "adversaires";
  $("#cgrid").innerHTML = cardGroup === "adversaires" ? "" : list.map(cardTile).join("") || (foes.length ? "" : `<p class="empty">Aucune carte ne correspond à ces filtres. Retirez un filtre ou changez de mot.</p>`);
  $("#cfoes").innerHTML = foes.length ? `${cardGroup === "tout" ? `<h2 class="sec">Adversaires · ${foes.length}</h2>` : ""}<div class="foegrid">${foes.map(foeTile).join("")}</div>`
    : cardGroup === "adversaires" ? `<p class="empty">Aucun adversaire ne correspond.</p>` : "";
}
function stripHTML(strip) {
  const cells = Object.entries(STRIP_LBL).filter(([k]) => strip?.[k] !== "" && strip?.[k] !== undefined && strip?.[k] !== null)
    .map(([k, [ico, lbl]]) => `<div><img src="symbols/${ico}.svg" alt=""><span>${esc(strip[k])}<br><small>${lbl}</small></span></div>`);
  return cells.length ? `<div class="strip">${cells.join("")}</div>` : "";
}
function cardSheet(key) {
  const c = G.byId[key] || G.cards.find(x => x.n === key);
  if (!c) return;
  const isPow = !!c.pid;
  const deckPowers = !isPow ? G.powers.filter(p => p.deck_id === c.id) : [];
  const carriedBy = !isPow ? G.foes.filter(f => f.carries.some(x => x.id === c.id)) : [];
  const deck = isPow ? G.byId[c.deck_id] : null;
  openSheet(`<div class="cardfull">
    <div class="face">${c.art ? `<div class="art" style="background-image:url('${c.art}')"></div>` : `<div class="art" style="display:grid;place-items:center;font-family:var(--f-rune);font-size:4rem;color:#a08a63">${TYPE_RUNE[isPow ? "sorts" : TYPE_GROUP[c.tk]] || "ᚱ"}</div>`}</div>
    <div>
      <div class="eyebrow">${esc(isPow ? `${c.kind} · ${c.deck}` : c.type)}${c.rank ? ` · Rang ${c.rank}` : ""}${c.id ? ` · ${esc(c.id)}` : ""}</div>
      <h3>${esc(c.n)}</h3>
      ${c.en && c.en !== c.n ? `<div class="kw" style="font-style:italic">${esc(c.en)}</div>` : ""}
      ${!isPow && c.sym?.length ? `<div class="row" style="gap:6px;margin-top:6px">${c.sym.length === 4 ? `<span class="kw">Toutes les affinités</span>` : symImgs(c.sym).replace(/width="18" height="18"/g, 'width="26" height="26" style="background:var(--vellum);border-radius:6px"')}</div>` : ""}
      ${c.kw ? `<div class="kw" style="margin-top:6px">${esc(c.kw)}</div>` : ""}
      ${isPow && c.cost ? `<div class="kw">Coût : ${esc(c.cost)}</div>` : ""}
      ${c.hit || c.dmg ? `<div class="atk">${c.hit ? `<span>Toucher ${esc(c.hit)}</span>` : ""}${c.dmg ? `<span>Dégâts ${esc(c.dmg)}</span>` : ""}</div>` : ""}
      <p class="txt">${esc(c.text)}</p>
      ${!isPow ? (typeof LivreSorts !== "undefined" && c.tk === "Spellbook" ? `<div class="strip-row">${stripHTML(c.strip)}${LivreSorts.button(c.id)}</div>` : stripHTML(c.strip)) : ""}
      ${c.lore ? `<p class="lore">${esc(c.lore)}</p>` : ""}
      ${c.copies > 1 ? `<p class="kw">${c.copies} exemplaires dans le set.</p>` : ""}
      ${deckPowers.length ? `<h2 class="sec">Contenu du paquet · ${deckPowers.length}</h2><div class="plist">${deckPowers.map(p => `<button class="p" data-card="${p.pid}" style="text-align:left;background:none;color:inherit;cursor:pointer"><b>${esc(p.n)}</b><small>${esc(p.kind)}${p.cost ? ` · ${p.cost}` : ""}</small><br>${esc(p.text)}</button>`).join("")}</div>` : ""}
      ${deck ? `<div class="row" style="margin-top:10px"><button class="btn ghost small" data-card="${deck.id}">Voir le paquet : ${esc(deck.n)}</button></div>` : ""}
      ${carriedBy.length ? `<h2 class="sec">Porté par</h2><div class="mini-cards">${carriedBy.map(f => `<button data-foe="${esc(f.en)}">${esc(f.n)}</button>`).join("")}</div>` : ""}
    </div></div>`);
}

/* ===================================================================
   BESTIAIRE
   =================================================================== */
let foeTag = "";
async function renderFoes() {
  await dataReady;
  const v = $("#v-bestiaire");
  if (!v.dataset.built) {
    v.dataset.built = "1";
    v.innerHTML = `<div class="page-head"><div class="eyebrow">Cartes d'Adversaire</div><h1 class="title">Bestiaire</h1>
      <p class="lede">Chaque Adversaire est un corps et les cartes qu'il porte. Ses totaux incluent déjà ses cartes ; vaincu, il laisse ses Runes dans une pierre runique.</p></div>
      <div class="sticky-tools"><div><label class="search">${SEARCH_ICO}<input id="fq" type="search" placeholder="Chercher un adversaire, une capacité…" autocomplete="off"></label>
      <div class="chips" id="ftags"><button class="chip" data-ft="" aria-pressed="true">Tous · ${G.foes.length}</button><button class="chip" data-ft="Small" aria-pressed="false">Petits</button><button class="chip" data-ft="Medium" aria-pressed="false">Moyens</button><button class="chip" data-ft="Large" aria-pressed="false">Grands</button><button class="chip" data-ft="boss" aria-pressed="false">Boss</button><button class="chip" data-ft="leader" aria-pressed="false">Meneurs</button></div></div></div>
      <div class="foegrid" id="fgrid"></div>`;
    $("#fq").addEventListener("input", drawFoes);
    $("#ftags").addEventListener("click", e => { const b = e.target.closest("[data-ft]"); if (!b) return; foeTag = b.dataset.ft; $$("[data-ft]").forEach(x => x.setAttribute("aria-pressed", x === b)); drawFoes(); });
  }
  drawFoes();
}
function drawFoes() {
  const q = norm($("#fq").value.trim());
  const list = G.foes.filter(f => (!foeTag || f.sk === foeTag || f.tags.includes(foeTag)) && (!q || norm([f.n, f.en, f.own, f.senses, f.carries.map(c => c.n).join(" ")].join(" ")).includes(q)));
  $("#fgrid").innerHTML = list.map(foeTile).join("") || `<p class="empty">Aucun adversaire ne correspond.</p>`;
}
function foeTile(f) {
  return `<button class="foe" data-foe="${esc(f.en)}">
    <div class="art" style="background-image:url('${f.art}')"></div>
    <div class="body"><h3>${esc(f.n)}</h3><span class="tags">${esc(f.size)}${f.tags.length ? " · " + f.tags.map(tagLabel).join(" · ") : ""}${f.senses ? " · " + esc(f.senses) : ""}</span>
    <div class="minis"><span><b>${f.totals.HP}</b> PV</span><span><b>${f.totals.SPD}</b> m</span><span>Déf. <b>${f.totals.STRd}</b>/<b>${f.totals.DEXd}</b>/<b>${f.totals.INTd}</b>/<b>${f.totals.WILd}</b></span></div>
    <span class="tags">${f.carries.map(c => esc(c.n)).join(" · ")}</span></div></button>`;
}
function foeSheet(en) {
  const f = G.foes.find(x => x.en === en); if (!f) return;
  const t = f.totals;
  openSheet(`<div class="cardfull"><div class="face"><div class="art" style="background-image:url('${f.art}')"></div></div><div>
    <div class="eyebrow">Adversaire · ${esc(f.size)}${f.tags.length ? " · " + f.tags.map(tagLabel).join(" · ") : ""}</div><h3>${esc(f.n)}</h3>
    ${f.senses ? `<div class="kw">${esc(f.senses)}</div>` : ""}
    ${stripHTML({ STR: (t.STR >= 0 ? "+" : "") + t.STR, DEX: (t.DEX >= 0 ? "+" : "") + t.DEX, INT: (t.INT >= 0 ? "+" : "") + t.INT, WIL: (t.WIL >= 0 ? "+" : "") + t.WIL, STRd: t.STRd, DEXd: t.DEXd, INTd: t.INTd, WILd: t.WILd, HP: t.HP, SPD: t.SPD })}
    ${f.own ? `<p class="txt">${esc(f.own)}</p>` : ""}
    <h2 class="sec">Cartes portées · ${f.carries.length}</h2>
    <div class="mini-cards">${f.carries.map(c => `<button data-card="${esc(c.id)}">${esc(c.n)}</button>`).join("")}</div>
  </div></div>`);
}

/* ===================================================================
   CAMPAGNES : stockage
   =================================================================== */
const COLORS = { braise: "#e3953f", givre: "#9fb9c4", mousse: "#7fa889", sang: "#c4685b", ambre: "#d9b45a", fjord: "#6f93c4", bruyere: "#a98ac0", os: "#d9d0bd" };
const RUNES = "ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ".split("");
const PACKS = { archipel: { n: "L'Archipel (Skarnholm)", data: () => window.LORE_ARCHIPEL } };
const KINDS = ["Saga", "Quête"];
const Store = { db: null, user: null, canEdit: false, status: "loading", camps: {}, mj: {}, queue: {} };

function seedCampaign() {
  return {
    nom: "Nouvelle partie", couleur: "braise", rune: "ᚨ", type: "Saga", ordre: 1, lore: "archipel",
    resume: "L'hiver commence à Skarnholm. Les Porteurs se retrouvent dans le grand hall du Jarl Hrafnkel pour la Nuit d'Hiver, la plus longue nuit de l'année.",
    sections: [],
    personnages: [
      { id: "pn1", nom: "Hrafnkel le Gris", statut: "PNJ", role: "Jarl de Skarnholm", fiche: "hrafnkel", notes: "Juste et prudent. Hôte de la Nuit d'Hiver.", cartes: [], runes: 3, extras: [] },
      { id: "pn2", nom: "Ulfar le skalde", statut: "PNJ", role: "Skalde de Skarnholm", fiche: "ulfar", notes: "Quand il chante, la fumée du hall prend la forme de ce qu'il raconte.", cartes: [], runes: 3, extras: [] },
      { id: "pn3", nom: "Aelweth", statut: "PNJ", role: "Doyenne des elfes du Nord", fiche: "aelweth", notes: "Cheveux blancs comme le givre, yeux très jeunes.", cartes: [], runes: 3, extras: [] }
    ],
    objets: [],
    quetes: [{ id: "q1", titre: "La Nuit d'Hiver", etat: "En cours", epreuves: [{ t: "Arriver au grand hall de Skarnholm", fait: true }, { t: "Nommer ce qui vous a amenés et ce qui vous lie", fait: false }], recompense: "", notes: "" }],
    histoire: [{ id: "h1", titre: "Prologue · La Nuit d'Hiver", texte: "La première neige couvre Skarnholm. Au grand hall du Jarl Hrafnkel, les feux brûleront jusqu'à l'aube. Une délégation d'elfes du Nord est venue pour la première fois depuis longtemps, et Ulfar le skalde chante les vieilles sagas." }]
  };
}
function campList() {
  const arr = Object.entries(Store.camps).map(([id, c]) => ({ id, ...c }));
  return arr.sort((a, b) => (a.ordre || 0) - (b.ordre || 0) || String(a.nom).localeCompare(b.nom));
}
function getCamp(id) { return Store.camps[id] ? { id, ...Store.camps[id] } : null; }
const colorOf = c => COLORS[c?.couleur] || COLORS.braise;
function campIcon(c, big) { return `<span class="cicon${big ? " big" : ""}" style="background:${colorOf(c)}" aria-hidden="true">${esc(c.rune || "ᚨ")}</span>`; }
// les Porteurs d'une campagne, sous sa tuile : illustration de la Vocation et nom, ouvre la fiche (les vôtres d'abord)
function campTile(c) {
  return `<button class="camp" data-go="c-${esc(c.id)}--apercu">${campIcon(c)}<span><b>${esc(c.nom)}</b><small>${esc(c.type || "Saga")}${c.lore && PACKS[c.lore] ? " · " + PACKS[c.lore].n : ""}</small></span>${c.resume ? `<p>${esc(c.resume)}</p>` : ""}</button>`;
}

async function initStore() {
  const fallback = () => { if (!Object.keys(Store.camps).length) Store.camps = { "nouvelle-partie": seedCampaign() }; };
  if (!window.claude?.use) { Store.status = "offline"; fallback(); refreshCamp(); return; }
  const timer = setTimeout(() => { if (Store.status === "loading") { Store.status = "slow"; refreshCamp(); } }, 10000);
  let db = null, user = null;
  try { [db, user] = await Promise.all([window.claude.use("db"), window.claude.use("user")]); } catch (e) { }
  Store.db = db; Store.user = user;
  if (!db) { clearTimeout(timer); Store.status = "offline"; fallback(); refreshCamp(); return; }
  try { Store.canEdit = !!(user && await user.canEdit()); } catch (e) { Store.canEdit = false; }
  db.collection("campagnes").onSnapshot(snap => {
    clearTimeout(timer);
    const next = {}; snap.docs.forEach(d => { next[d.id] = d.data(); });
    Store.camps = next;
    if (!snap.metadata.fromCache) Store.status = "live";
    refreshCamp();
  }, () => { clearTimeout(timer); Store.status = "error"; fallback(); refreshCamp(); });
  if (Store.canEdit || window.PorteursAuth?.camp) {   // site hébergé : la base ne donne la zone du MJ que pour ses campagnes
    db.collection("mj").onSnapshot(snap => { const next = {}; snap.docs.forEach(d => { next[d.id] = d.data(); }); Store.mj = next; refreshCamp(); if (typeof refreshSheets === "function") refreshSheets(); }, () => { });
  }
}
function refreshCamp() {
  const h = location.hash.slice(1) || "accueil";
  if (h === "accueil") renderHome();
  else if (h === "campagnes") renderCampList();
  else if (h.startsWith("c-") && !$("#sheet").classList.contains("on")) renderCampaign(h.slice(2).split("--"), true);
}
async function write(path, data) {
  if (!Store.db || !Store.canEdit) { toast("Seul le MJ peut modifier les campagnes : connectez-vous avec son compte Google."); throw new Error("ro"); }
  const prev = Store.queue[path] || Promise.resolve();
  const p = prev.catch(() => { }).then(() => Store.db.doc(path).set(data));
  Store.queue[path] = p;
  try { await p; } catch (e) {
    toast(e?.code === "quota_exceeded" ? "La base de données est pleine : supprimez une campagne." : "L'enregistrement a échoué. Réessayez dans un instant.");
    throw e;
  }
}
function stripId(c) { const { id, ...rest } = c; return rest; }
async function saveCamp(c) {
  if (!Store.db || !Store.canEdit) { toast("Seul le MJ peut modifier les campagnes : connectez-vous avec son compte Google."); throw new Error("ro"); }
  c.maj = new Date().toISOString();
  Store.camps[c.id] = stripId(c);  // affichage immédiat
  await write("campagnes/" + c.id, stripId(c));
}
function mjOf(id) { return Store.mj[id] || {}; }
async function saveMJ(id, data) { Store.mj[id] = data; await write("mj/" + id, data); }
/* Histoire : le MJ voit tout (mj/<id>.histoire, avec « revele ») ; les joueurs ne lisent que les chapitres révélés. */
function storyOf(c) {
  const m = mjOf(c.id);
  if (Store.canEdit && Array.isArray(m.histoire)) return m.histoire;
  return (c.histoire || []).map(h => ({ ...h, revele: true }));
}
async function saveStory(c, list) {
  await saveMJ(c.id, { ...mjOf(c.id), histoire: list });
  c.histoire = list.filter(h => h.revele).map(({ revele, ...h }) => h);
  await saveCamp(c);
}

/* ===================================================================
   CAMPAGNES : liste
   =================================================================== */
function statusNote() {
  if (Store.status === "offline") return `<p class="notice">Les campagnes ne sont pas reliées à la base de données ici. Vous voyez la campagne de départ en lecture seule.</p>`;
  if (Store.status === "slow") return `<p class="notice">Les campagnes ne répondent pas encore. Elles s'afficheront dès que la connexion revient.</p>`;
  if (Store.status === "error") return `<p class="notice">Les campagnes n'ont pas pu être lues. Rechargez la page plus tard.</p>`;
  return "";
}
/* Page Campagnes : la carte de la campagne à gauche, ses Porteurs à droite (les vôtres d'abord) */
function campCard(c) {
  const sheets = typeof allSheets === "function" ? allSheets().filter(s => inCampOf(s.p, c.id)).sort((a, b) => (b.kind === "local") - (a.kind === "local")) : [];
  const named = new Set(sheets.map(s => norm(s.p.nom)));
  const roster = (c.personnages || []).filter(p => p.statut !== "PNJ" && !named.has(norm(p.nom)));
  const row = s => {
    const p = s.kind === "pub" ? s.p : normalize(clone(s.p)), voc = G.byId[p.vocation];
    const state = s.kind === "pub" ? condPill(p.cond) : (() => { const t = totals(p), cur = p.pv.actuel ?? t.HP; return `<span class="cpj-pv${cur <= t.HP / 3 ? " low" : ""}"><b>${cur}</b>/${t.HP} PV</span>`; })();
    return `<button class="cpj${s.kind === "local" ? " mine" : ""}" data-go="p-${esc(p.id)}"><span class="cpj-av">${portraitOf(p) ? portraitImg(p, 10) : "ᛗ"}</span>
      <span class="cpj-tx"><b>${esc(p.nom)}</b><small>${esc([voc?.n, s.kind === "local" ? "vous" : s.joueur].filter(Boolean).join(" · "))}</small></span>${state}</button>`;
  };
  const rosterRow = p => { const a = pjArt(p.nom) || pnjArt(p.nom);
    return `<div class="cpj off"><span class="cpj-av">${a ? `<img src="${a}" alt="" loading="lazy">` : "ᛗ"}</span><span class="cpj-tx"><b>${esc(p.nom)}</b><small>${esc(p.joueur || p.role || "")}</small></span><span class="muted" style="font-size:.78rem">Sans fiche</span></div>`; };
  return `<div class="camp-card">${campTile(c)}<div class="camp-pjs"><h3 class="cpj-h">La Compagnie · ${sheets.length + roster.length}</h3>
    <div class="cpj-list">${sheets.map(row).join("")}${roster.map(rosterRow).join("")}${sheets.length + roster.length ? "" : `<p class="empty" style="font-size:.9rem;padding:4px 0">Aucun Porteur pour l'instant.</p>`}</div></div></div>`;
}
function renderCampList() {
  const v = $("#v-campagnes");
  const camps = campList(), hosted = !!window.PorteursAuth?.camp;
  const lead = hosted ? camps.filter(c => PorteursAuth.camp.isMJ(c.id)) : camps, play = hosted ? camps.filter(c => !PorteursAuth.camp.isMJ(c.id)) : [];
  const newBtn = Store.canEdit ? `<button class="camp add" id="newCamp"><span class="cicon">+</span><span><b>Nouvelle campagne</b><small>Saga ou quête : vous en serez le MJ</small></span></button>` : "";
  v.innerHTML = `<div class="page-head"><div class="eyebrow">Sagas et quêtes</div><h1 class="title">Campagnes</h1>
    <p class="lede">Chaque campagne garde son lore, sa carte, sa Compagnie, ses objets et l'histoire découverte par les Porteurs.</p></div>
    ${statusNote()}
    <h2 class="sec">${hosted ? "Que je mène" : "Campagnes"} · ${lead.length}</h2>
    ${lead.length ? `<div class="camp-cards">${lead.map(campCard).join("")}</div>` : `<p class="empty" style="padding:4px 0">${hosted ? "Vous ne menez aucune campagne." : Store.status === "live" ? "Aucune campagne pour l'instant." : ""}</p>`}
    ${newBtn ? `<div class="camp-grid" style="margin-top:12px">${newBtn}</div>` : ""}
    ${hosted ? `<h2 class="sec">Où je joue · ${play.length}</h2>
    ${play.length ? `<div class="camp-cards">${play.map(campCard).join("")}</div>` : `<p class="empty" style="padding:4px 0">Vous ne jouez dans aucune campagne. Demandez au MJ son lien d'invitation.</p>`}` : ""}
    ${!Store.canEdit && Store.status === "live" ? `<p class="muted" style="font-size:.88rem;margin-top:16px">Seul le MJ, connecté avec son compte Google, peut créer et modifier les campagnes.</p>` : ""}`;
  $("#newCamp")?.addEventListener("click", () => campForm(null));
  if (window.__newCamp && Store.canEdit) { window.__newCamp = 0; campForm(null); }  // venu du bouton « Créer une campagne » de l'accueil
}

/* ===================================================================
   FORMULAIRES
   =================================================================== */
/* fields: [{k, label, type:text|textarea|number|select|check|color|rune|cards|lines|checks, opts, hint, min, max}] */
function openForm({ title, fields, values = {}, onSave, onDelete, saveLabel = "Enregistrer" }) {
  const val = JSON.parse(JSON.stringify(values));
  const fieldHTML = f => {
    const v = val[f.k];
    const id = "f-" + f.k;
    switch (f.type) {
      case "textarea": return `<label class="field"><span>${f.label}</span><textarea id="${id}" data-k="${f.k}">${esc(v || "")}</textarea>${f.hint ? `<span class="hint">${f.hint}</span>` : ""}</label>`;
      case "number": return `<label class="field"><span>${f.label}</span><input type="number" id="${id}" data-k="${f.k}" value="${esc(v ?? "")}" min="${f.min ?? ""}" max="${f.max ?? ""}">${f.hint ? `<span class="hint">${f.hint}</span>` : ""}</label>`;
      case "select": return `<label class="field"><span>${f.label}</span><select id="${id}" data-k="${f.k}">${f.opts.map(o => { const [ov, ol] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(ov)}"${String(ov) === String(v ?? "") ? " selected" : ""}>${esc(ol)}</option>`; }).join("")}</select>${f.hint ? `<span class="hint">${f.hint}</span>` : ""}</label>`;
      case "check": return `<label class="checkrow"><input type="checkbox" id="${id}" data-k="${f.k}"${v ? " checked" : ""}><span>${f.label}</span></label>`;
      case "checks": return `<fieldset class="field" style="border:0;padding:0;margin:0"><span>${f.label}</span>${f.opts.map((o, i) => `<label class="checkrow"><input type="checkbox" data-ck="${f.k}" value="${esc(o)}"${(v || []).includes(o) ? " checked" : ""}><span>${esc(o)}</span></label>`).join("")}${f.hint ? `<span class="hint">${f.hint}</span>` : ""}</fieldset>`;
      case "color": return `<div class="field"><span>${f.label}</span><div class="swatches" data-color="${f.k}">${Object.entries(COLORS).map(([k, c]) => `<button type="button" class="swatch" data-sw="${k}" aria-label="${k}" aria-pressed="${k === (v || "braise")}" style="background:${c}"></button>`).join("")}</div></div>`;
      case "rune": return `<div class="field"><span>${f.label}</span><div class="runepick" data-rune="${f.k}">${RUNES.map(r => `<button type="button" data-rn="${r}" aria-pressed="${r === (v || "ᚨ")}">${r}</button>`).join("")}</div></div>`;
      case "cards": return `<div class="field"><span>${f.label}</span><div class="picked" data-picked="${f.k}"></div><label class="search" style="margin-top:4px">${SEARCH_ICO}<input type="search" data-pick="${f.k}" placeholder="Ajouter une carte…" autocomplete="off"></label><div class="picker-results" data-pres="${f.k}"></div>${f.hint ? `<span class="hint">${f.hint}</span>` : ""}</div>`;
      case "lines": return `<div class="field"><span>${f.label}</span><div class="lines" data-lines="${f.k}"></div><button type="button" class="btn ghost small" data-addline="${f.k}" style="justify-self:start">+ Ajouter</button></div>`;
      default: return `<label class="field"><span>${f.label}</span><input type="text" id="${id}" data-k="${f.k}" value="${esc(v || "")}" ${f.req ? "required" : ""}>${f.hint ? `<span class="hint">${f.hint}</span>` : ""}</label>`;
    }
  };
  openSheet(`<h3 class="st">${esc(title)}</h3><form class="form" id="theForm">${fields.map(fieldHTML).join("")}
    <p class="notice" id="formErr" hidden></p>
    <div class="row"><button class="btn" type="submit">${saveLabel}</button><button class="btn ghost" type="button" data-close>Annuler</button>${onDelete ? `<button class="btn danger" type="button" id="delBtn" style="margin-left:auto">Supprimer</button>` : ""}</div></form>`, body => {
    const form = $("#theForm", body);
    const drawPicked = k => {
      const box = $(`[data-picked="${k}"]`, body);
      box.innerHTML = (val[k] || []).map((cid, i) => { const c = G.byId[cid]; return `<span>${esc(c ? c.n : cid)}<button type="button" data-unpick="${k}" data-i="${i}" aria-label="Retirer">×</button></span>`; }).join("") || `<span style="background:none;color:var(--givre);padding:0">Aucune carte</span>`;
    };
    const drawLines = k => {
      $(`[data-lines="${k}"]`, body).innerHTML = (val[k] || []).map((ln, i) => `<div class="ln"><input type="checkbox" data-lck="${k}" data-i="${i}"${ln.fait ? " checked" : ""} aria-label="Fait"><input type="text" class="field" style="background:var(--nuit);border:1px solid var(--roche);border-radius:8px;padding:7px 10px;color:var(--parchemin)" data-ltx="${k}" data-i="${i}" value="${esc(ln.t)}"><button type="button" class="icon-btn" data-ldel="${k}" data-i="${i}" aria-label="Retirer">×</button></div>`).join("");
    };
    fields.filter(f => f.type === "cards").forEach(f => drawPicked(f.k));
    fields.filter(f => f.type === "lines").forEach(f => { val[f.k] = val[f.k] || []; drawLines(f.k); });
    body.addEventListener("click", e => {
      const sw = e.target.closest("[data-sw]"); if (sw) { const k = sw.parentElement.dataset.color; val[k] = sw.dataset.sw; $$("[data-sw]", sw.parentElement).forEach(b => b.setAttribute("aria-pressed", b === sw)); }
      const rn = e.target.closest("[data-rn]"); if (rn) { const k = rn.parentElement.dataset.rune; val[k] = rn.dataset.rn; $$("[data-rn]", rn.parentElement).forEach(b => b.setAttribute("aria-pressed", b === rn)); }
      const pk = e.target.closest("[data-pickid]"); if (pk) { const k = pk.dataset.pk; val[k] = [...(val[k] || []), pk.dataset.pickid]; drawPicked(k); const inp = $(`[data-pick="${k}"]`, body); inp.value = ""; $(`[data-pres="${k}"]`, body).innerHTML = ""; inp.focus(); }
      const up = e.target.closest("[data-unpick]"); if (up) { const k = up.dataset.unpick; val[k].splice(+up.dataset.i, 1); drawPicked(k); }
      const al = e.target.closest("[data-addline]"); if (al) { const k = al.dataset.addline; val[k].push({ t: "", fait: false }); drawLines(k); $$(`[data-ltx="${k}"]`, body).pop()?.focus(); }
      const ld = e.target.closest("[data-ldel]"); if (ld) { const k = ld.dataset.ldel; val[k].splice(+ld.dataset.i, 1); drawLines(k); }
      if (e.target.closest("[data-close]")) closeSheet();
      if (e.target.id === "delBtn") confirmDelete(onDelete);
    });
    body.addEventListener("input", e => {
      const t = e.target;
      if (t.dataset.ltx) val[t.dataset.ltx][+t.dataset.i].t = t.value;
      if (t.dataset.pick) {
        const k = t.dataset.pick, q = norm(t.value.trim());
        const res = q.length < 2 ? [] : G.cards.filter(c => c.id && norm(c.n + " " + c.en + " " + c.type).includes(q)).slice(0, 12);
        $(`[data-pres="${k}"]`, body).innerHTML = res.map(c => `<button type="button" data-pk="${k}" data-pickid="${esc(c.id)}">${esc(c.n)} <small>${esc(c.type)}${c.rank ? " · Rang " + c.rank : ""}</small></button>`).join("");
      }
    });
    body.addEventListener("change", e => { const t = e.target; if (t.dataset.lck) val[t.dataset.lck][+t.dataset.i].fait = t.checked; });
    form.addEventListener("submit", async e => {
      e.preventDefault();
      fields.forEach(f => {
        if (["text", undefined, "textarea", "select"].includes(f.type)) { const el = $(`[data-k="${f.k}"]`, body); if (el) val[f.k] = el.value.trim(); }
        if (f.type === "number") { const el = $(`[data-k="${f.k}"]`, body); val[f.k] = el.value === "" ? null : Math.max(f.min ?? -1e9, Math.min(f.max ?? 1e9, +el.value)); }
        if (f.type === "check") val[f.k] = $(`[data-k="${f.k}"]`, body).checked;
        if (f.type === "checks") val[f.k] = $$(`[data-ck="${f.k}"]:checked`, body).map(x => x.value);
        if (f.type === "lines") val[f.k] = (val[f.k] || []).filter(l => l.t.trim());
      });
      const missing = fields.find(f => f.req && !String(val[f.k] || "").trim());
      if (missing) { const er = $("#formErr", body); er.hidden = false; er.textContent = `Indiquez « ${missing.label} » avant d'enregistrer.`; return; }
      try { await onSave(val); closeSheet(); refreshCamp(); } catch (err) { }
    });
  });
}
function confirmDelete(onDelete) {
  openSheet(`<h3 class="st">Supprimer définitivement ?</h3><p>Cette suppression ne peut pas être annulée.</p>
    <div class="row"><button class="btn danger" id="yesDel">Supprimer</button><button class="btn ghost" data-close>Garder</button></div>`, body => {
    $("#yesDel", body).addEventListener("click", async () => { try { await onDelete(); closeSheet(); refreshCamp(); } catch (e) { } });
    body.addEventListener("click", e => { if (e.target.closest("[data-close]")) closeSheet(); });
  });
}
function campForm(c) {
  const isNew = !c;
  openForm({
    title: isNew ? "Nouvelle campagne" : "Modifier la campagne",
    values: c || { nom: "", couleur: "fjord", rune: "ᚱ", type: "Saga", lore: "", resume: "" },
    fields: [
      { k: "nom", label: "Nom", req: true },
      { k: "type", label: "Format", type: "select", opts: KINDS },
      { k: "couleur", label: "Couleur de l'icône", type: "color" },
      { k: "rune", label: "Rune de l'icône", type: "rune" },
      { k: "resume", label: "Résumé", type: "textarea", hint: "Une ou deux phrases, montrées sur la carte de la campagne." },
      { k: "lore", label: "Lore", type: "select", opts: [["", "Lore libre (sections écrites par le MJ)"], ...Object.entries(PACKS).map(([k, p]) => [k, p.n])] }
    ],
    saveLabel: isNew ? "Créer" : "Enregistrer",
    onSave: async v => {
      if (isNew) {
        const id = uid("c");
        const ordre = Math.max(0, ...campList().map(x => x.ordre || 0)) + 1;
        const nc = { id, ...v, ordre, sections: [], personnages: [], objets: [], quetes: [], histoire: [] };
        await saveCamp(nc); await saveMJ(id, { histoire: [], notes: "" });
        go(`c-${id}--apercu`);
      } else { await saveCamp({ ...c, ...v }); toast("Campagne enregistrée."); }
    },
    onDelete: isNew ? null : async () => {
      await Store.db.doc("campagnes/" + c.id).delete(); await Store.db.doc("mj/" + c.id).delete().catch(() => { });
      delete Store.camps[c.id]; go("campagnes");
    }
  });
}

/* ===================================================================
   CAMPAGNE : vue
   =================================================================== */
const CTABS = [["apercu", "Aperçu", "ᚨ"], ["recit", "Récit", "ᛊ"], ["carte", "Carte", "ᚱ"], ["compagnie", "Compagnie", "ᛗ"], ["monde", "Monde", "ᛚ"], ["lieux", "Lieux", "ᛞ"], ["carnet", "Carnet", "ᚹ"]];
/* anciens onglets -> [onglet regroupé, section] : les anciens liens (favoris, épingles, renvois) restent bons */
const CALIAS = { histoire: ["recit", "histoire"], progression: ["recit", "quetes"], perso: ["compagnie", "perso"], objets: ["compagnie", "objets"], lore: ["monde", "lore"], fiches: ["monde", "fiches"], notes: ["carnet", "notes"], reviser: ["apercu", null] };
let pendingJump = null;
function renderCampaign(arg, soft) {
  let [cid, tabRaw = "apercu", sub] = arg, jump = null;
  if (CALIAS[tabRaw]) [tabRaw, jump] = CALIAS[tabRaw];
  const c = getCamp(cid);
  const v = $("#v-campagne");
  if (!c) {
    v.innerHTML = Store.status === "loading" ? `<p class="empty" style="padding-top:30px">Chargement de la campagne…</p>`
      : `<div class="page-head"><h1 class="title">Campagne introuvable</h1><p>Elle a peut-être été supprimée.</p><button class="btn" data-go="campagnes">Voir les campagnes</button></div>`;
    return;
  }
  if (soft && document.activeElement && v.contains(document.activeElement) && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
  const pack = c.lore && PACKS[c.lore] ? PACKS[c.lore].data() : null;
  const tabs = CTABS.filter(([k]) => (k !== "carte" || CarteUI.available(c)) && (k !== "lieux" || window.PorteursAuth?.enabled));
  const tab = tabs.some(t => t[0] === tabRaw) || (tabRaw === "fiche" && pack) ? tabRaw : "apercu";  // carnet : sub = entrée
  $("#crumb").textContent = c.nom;
  // la carte reste ouverte quand la campagne change (nouvelle épingle, autre appareil) : on ne redessine que les épingles
  if (soft && tab === "carte" && CarteUI.alive(c.id)) { CarteUI.update(c); return; }
  CarteUI.destroy();
  const y = soft ? window.scrollY : 0;
  v.innerHTML = `<div class="chead">${campIcon(c, true)}<div style="min-width:0;flex:1"><div class="eyebrow">${esc(c.type || "Saga")}${pack ? " · " + PACKS[c.lore].n : ""}</div><h1 class="title">${esc(c.nom)}</h1></div>
      ${Store.canEdit && window.PorteursAuth?.camp ? `<button class="btn small" id="inviteCamp" data-cid="${esc(c.id)}">Inviter</button>` : ""}${Store.canEdit ? `<button class="btn ghost small" id="editCamp">Modifier</button>` : ""}</div>
    <div class="ctabs" id="ctabs"><div class="chips">${tabs.map(([k, n, r]) => `<button class="chip" data-go="c-${esc(c.id)}--${k}" aria-pressed="${k === tab || (tab === "fiche" && k === "monde")}"><span class="rune">${r}</span>${n}</button>`).join("")}</div></div>
    <div id="cbody"></div>`;
  $("#editCamp")?.addEventListener("click", () => campForm(c));
  const body = $("#cbody");
  document.documentElement.style.setProperty("--ctabs", $("#ctabs").offsetHeight + "px");
  ({ apercu: tabApercu, recit: tabRecit, compagnie: tabCompagnie, monde: tabMonde, fiche: tabFiche, carte: (c, b) => CarteUI.tab(c, b), lieux: (c, b) => LieuxCamp.tab(c, b), carnet: tabCarnet })[tab](c, body, pack, sub);
  if (jump && !soft) jumpTo(jump);
  centerChip($("#ctabs .chips"), $(`#ctabs [aria-pressed="true"]`));
  if (soft) window.scrollTo(0, y);
}
/* Onglet regroupé : un sommaire en haut, puis chaque partie dans sa section (les fonctions d'onglet restent les mêmes) */
function tabGroup(c, body, pack, parts) {
  parts = parts.filter(Boolean);
  body.innerHTML = `${parts.length > 1 ? `<nav class="csum" aria-label="Sommaire">${parts.map(([k, n]) => `<button class="chip" data-csum="${k}">${n}</button>`).join("")}</nav>` : ""}
    ${parts.map(([k, n]) => `<section class="csec" id="cs-${k}">${parts.length > 1 ? `<h2 class="sec csec-h">${n}</h2>` : ""}<div class="csec-b"></div></section>`).join("")}`;
  parts.forEach(([k, , fn]) => fn(c, body.querySelector(`#cs-${k} > .csec-b`), pack));
  body.querySelectorAll("[data-csum]").forEach(b => b.addEventListener("click", () => jumpTo(b.dataset.csum)));
}
function jumpTo(k) {
  const el = document.getElementById("cs-" + k);
  if (!el) return;
  const off = ($("#hdr")?.offsetHeight || 57) + ($("#ctabs")?.offsetHeight || 52) + 8;
  requestAnimationFrame(() => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - off, behavior: "smooth" }));
}
const tabRecit = (c, body, pack) => tabGroup(c, body, pack, [["histoire", "Histoire", tabHistoire], ["quetes", "Quêtes", tabProgression]]);
const tabCompagnie = (c, body, pack) => tabGroup(c, body, pack, [["perso", "Personnages", tabPerso], ["objets", "Objets", tabObjets]]);
const tabMonde = (c, body, pack) => tabGroup(c, body, pack, [["lore", "Lore", tabLore], pack && ["fiches", "Fiches", tabFiches]]);
function tabCarnet(c, body, pack, sub) {
  if (sub) return Carnet.tab(c, body, sub);    // une entrée du carnet
  tabGroup(c, body, pack, [Store.canEdit && ["notes", "Notes du MJ", tabNotes], ["carnet", "Carnet", (c, b) => Carnet.tab(c, b)]]);
}
const gmBtn = (label, id) => Store.canEdit ? `<button class="btn small" id="${id}">${label}</button>` : "";

function tabApercu(c, body, pack) {
  const story = storyOf(c), rev = story.filter(h => h.revele);
  const qs = c.quetes || [], done = qs.filter(q => q.etat === "Accomplie").length;
  const ep = qs.flatMap(q => q.epreuves || []), epDone = ep.filter(e => e.fait).length;
  const last = rev[rev.length - 1];
  body.innerHTML = `${statusNote()}${c.resume ? `<p class="lede" style="margin-top:16px">${esc(c.resume)}</p>` : ""}
    <div class="stat-row">
      <button class="stat" data-go="c-${c.id}--perso"><b>${(c.personnages || []).length}</b><span>Personnages</span></button>
      <button class="stat" data-go="c-${c.id}--objets"><b>${(c.objets || []).length}</b><span>Objets</span></button>
      <button class="stat" data-go="c-${c.id}--progression"><b>${done}/${qs.length}</b><span>Quêtes accomplies</span></button>
      <button class="stat" data-go="c-${c.id}--histoire"><b>${rev.length}</b><span>Chapitres découverts</span></button>
    </div>
    ${ep.length ? `<h2 class="sec">Épreuves franchies · ${epDone}/${ep.length}</h2><div class="bar" role="img" aria-label="${epDone} épreuves sur ${ep.length}"><i style="width:${Math.round(100 * epDone / ep.length)}%"></i></div>` : ""}
    ${last ? `<h2 class="sec">Dernier chapitre découvert</h2><article class="item"><h3>${esc(last.titre)}</h3><p>${esc(last.texte)}</p></article>` : ""}
    <h2 class="sec">Continuer</h2><div class="row">
      <button class="btn" data-go="c-${c.id}--recit">Récit</button>
      <button class="btn ghost" data-go="c-${c.id}--lore">Lire le lore</button>${pack ? `<button class="btn ghost" data-go="c-${c.id}--fiches">Fiches</button>` : ""}</div>`;
}

/* ---- Lore libre (sections) ---- */
function tabLore(c, body, pack) {
  if (pack) return archipelLore(c, body, pack);
  const secs = c.sections || [];
  body.innerHTML = `<div class="gm-bar">${gmBtn("+ Section", "addSec")}</div>
    <article class="lore" style="margin:0 auto">${secs.map((s, i) => `<section><div class="sec-head"><span class="rune" aria-hidden="true">${RUNES[i % RUNES.length]}</span><h2>${esc(s.titre)}</h2>${Store.canEdit ? `<button class="icon-btn" data-esec="${i}">Modifier</button>` : ""}</div><div data-noi18n>${paras(s.texte)}</div></section>`).join("")
    || `<p class="empty">${Store.canEdit ? "Aucune section. Ajoutez le monde, les lieux et les peuples de cette campagne." : "Le MJ n'a pas encore écrit le lore de cette campagne."}</p>`}</article>`;
  const edit = i => openForm({
    title: i == null ? "Nouvelle section" : "Modifier la section", values: i == null ? {} : secs[i],
    fields: [{ k: "titre", label: "Titre", req: true }, { k: "texte", label: "Texte", type: "textarea", hint: "Une ligne vide sépare les paragraphes." }],
    onSave: async v => { const list = [...secs]; if (i == null) list.push(v); else list[i] = v; await saveCamp({ ...c, sections: list }); },
    onDelete: i == null ? null : async () => { const list = secs.filter((_, j) => j !== i); await saveCamp({ ...c, sections: list }); }
  });
  $("#addSec")?.addEventListener("click", () => edit(null));
  body.addEventListener("click", e => { const b = e.target.closest("[data-esec]"); if (b) edit(+b.dataset.esec); });
}

/* ---- Personnages ---- */
const EXTRAS = ["Troisième Main", "Second Bijou", "Grand Sac à dos"];
function tabPerso(c, body, pack) {
  const list = c.personnages || [];
  const voc = G.cards.filter(x => x.tk === "Calling");
  const card = (p, i) => {
    const v = G.byId[p.vocation];
    return `<article class="item" style="margin:0"><div class="item-h"><h3>${esc(p.nom)}</h3><span class="row" style="gap:6px"><span class="pill ${p.statut === "PJ" ? "on" : ""}">${esc(p.statut || "PJ")}</span>${Store.canEdit ? `<button class="icon-btn" data-ep="${i}">Modifier</button>` : ""}</span></div>
      ${p.role || p.joueur ? `<span class="muted" style="font-size:.9rem">${esc([p.role, p.joueur ? "joué par " + p.joueur : ""].filter(Boolean).join(" · "))}</span>` : ""}
      ${v ? `<div class="mini-cards"><button data-card="${esc(v.id)}">Vocation : ${esc(v.n)}</button></div>` : ""}
      ${p.statut === "PJ" ? `<span class="muted" style="font-size:.88rem">Emplacements de Rune : <b style="color:var(--parchemin)">${p.runes || 3}</b> sur 8${(p.extras || []).length ? " · " + p.extras.map(esc).join(" · ") : ""}</span>` : ""}
      ${(p.cartes || []).length ? `<div class="mini-cards">${p.cartes.map(id => G.byId[id] ? `<button data-card="${esc(id)}">${esc(G.byId[id].n)}</button>` : "").join("")}</div>` : ""}
      ${p.notes ? `<p data-noi18n>${esc(p.notes)}</p>` : ""}
      ${pack && p.fiche && pack.E[p.fiche] ? `<div><button class="btn ghost small" data-go="c-${c.id}--fiche--${esc(p.fiche)}">Fiche du lore</button></div>` : ""}</article>`;
  };
  const artOf = p => p.statut === "PNJ" ? pnjArt(p.nom) : (pjArt(p.nom) || pnjArt(p.nom));
  const tile = (p, i) => {
    const v = G.byId[p.vocation], a = artOf(p);
    return `<button class="item ptile" data-pt="${i}" aria-label="Détails : ${esc(p.nom)}"><span class="pt-art">${a ? `<img src="${a}" alt="" loading="lazy">${PNJ_ALT[a] ? `<img class="pt-alt" src="${PNJ_ALT[a]}" alt="" loading="lazy">` : ""}` : `<span class="rune" aria-hidden="true">ᛗ</span>`}</span>
      <span class="pt-tx"><span class="pt-h"><b>${esc(p.nom)}</b><span class="pill ${p.statut === "PJ" ? "on" : ""}">${esc(p.statut || "PJ")}</span></span>
      ${p.role || p.joueur ? `<span class="muted" style="font-size:.9rem">${esc([p.role, p.joueur ? "joué par " + p.joueur : ""].filter(Boolean).join(" · "))}</span>` : ""}
      ${v ? `<span class="muted" style="font-size:.85rem">Vocation : ${esc(v.n)}</span>` : ""}
      ${p.notes ? `<span class="pt-notes" data-noi18n>${esc(p.notes)}</span>` : ""}
      <span class="pt-more">Plus de détails ›</span></span></button>`;
  };
  const pj = list.map((p, i) => [p, i]).filter(([p]) => p.statut !== "PNJ"), pnj = list.map((p, i) => [p, i]).filter(([p]) => p.statut === "PNJ");
  body.innerHTML = `${campSheetsHTML(c)}<div class="gm-bar">${gmBtn("+ Personnage", "addP")}</div>
    <h2 class="sec">La Compagnie (notes du MJ) · ${pj.length}</h2><div class="ptiles">${pj.map(([p, i]) => tile(p, i)).join("") || `<p class="empty">Aucun Porteur pour l'instant.${Store.canEdit ? " Ajoutez les personnages des joueurs." : ""}</p>`}</div>
    <h2 class="sec">Personnages non joueurs · ${pnj.length}</h2><div class="ptiles">${pnj.map(([p, i]) => tile(p, i)).join("") || `<p class="empty">Aucun PNJ.</p>`}</div>`;
  const edit = i => openForm({
    title: i == null ? "Nouveau personnage" : "Modifier le personnage", values: i == null ? { statut: "PJ", runes: 3, cartes: [], extras: [] } : list[i],
    fields: [
      { k: "nom", label: "Nom", req: true },
      { k: "statut", label: "Statut", type: "select", opts: [["PJ", "Porteur (joueur)"], ["PNJ", "Personnage non joueur"]] },
      { k: "joueur", label: "Joueur", hint: "Pour un Porteur." },
      { k: "role", label: "Rôle ou titre" },
      { k: "vocation", label: "Vocation", type: "select", opts: [["", "Aucune"], ...voc.map(x => [x.id, x.n])] },
      { k: "runes", label: "Emplacements de Rune", type: "number", min: 3, max: 8, hint: "3 au départ ; +1 chaque fois que la Compagnie achève une saga (jusqu'à 8)." },
      { k: "extras", label: "Emplacements supplémentaires (Boss vaincus)", type: "checks", opts: EXTRAS },
      { k: "cartes", label: "Matériel et Runes portés", type: "cards" },
      ...(pack ? [{ k: "fiche", label: "Fiche du lore liée", type: "select", opts: [["", "Aucune"], ...Object.entries(pack.E).filter(([, e]) => e.c === "personnages").map(([k, e]) => [k, e.n])] }] : []),
      { k: "notes", label: "Notes", type: "textarea" }
    ],
    onSave: async v => { const l = [...list]; if (i == null) l.push({ id: uid("p"), ...v }); else l[i] = { ...list[i], ...v }; await saveCamp({ ...c, personnages: l }); },
    onDelete: i == null ? null : async () => saveCamp({ ...c, personnages: list.filter((_, j) => j !== i) })
  });
  $("#addP")?.addEventListener("click", () => edit(null));
  const persoSheet = i => {
    const p = list[i], a = artOf(p);
    openSheet(`<div class="pfull">${a ? `<div class="pf-art"><img src="${a}" alt="${esc(p.nom)}">${PNJ_ALT[a] ? `<img class="pt-alt" src="${PNJ_ALT[a]}" alt="">` : ""}</div>` : ""}<div>${card(p, i)}</div></div>`,
      sb => { sb.addEventListener("click", e => { const b = e.target.closest("[data-ep]"); if (b) edit(+b.dataset.ep); }); });
  };
  body.addEventListener("click", e => {
    const b = e.target.closest("[data-ep]"); if (b) { edit(+b.dataset.ep); return; }
    const t = e.target.closest("[data-pt]"); if (t) persoSheet(+t.dataset.pt);
  });
}

/* ---- Objets ---- */
function tabObjets(c, body) {
  const list = c.objets || [];
  const people = (c.personnages || []).map(p => p.nom);
  body.innerHTML = `<div class="gm-bar">${gmBtn("+ Objet", "addO")}</div>
    <div class="list">${list.map((o, i) => { const cd = G.byId[o.carte]; return `<article class="item"><div class="item-h"><h3>${esc(o.nom || cd?.n || "Objet")}</h3><span class="row" style="gap:6px">${o.detenteur ? `<span class="pill">${esc(o.detenteur)}</span>` : ""}${Store.canEdit ? `<button class="icon-btn" data-eo="${i}">Modifier</button>` : ""}</span></div>
      ${cd ? `<div class="mini-cards"><button data-card="${esc(cd.id)}">Carte : ${esc(cd.n)}</button></div>` : ""}
      ${o.origine ? `<span class="muted" style="font-size:.9rem">Trouvé : ${esc(o.origine)}</span>` : ""}${o.notes ? `<p data-noi18n>${esc(o.notes)}</p>` : ""}</article>`; }).join("")
    || `<p class="empty">Aucun objet. ${Store.canEdit ? "Notez ici le butin, les pierres runiques et la Réserve de la Compagnie." : "Le butin de la Compagnie apparaîtra ici."}</p>`}</div>`;
  const edit = i => openForm({
    title: i == null ? "Nouvel objet" : "Modifier l'objet", values: i == null ? {} : { ...list[i], carte: list[i].carte ? [list[i].carte] : [] },
    fields: [
      { k: "nom", label: "Nom", hint: "Laissez vide pour reprendre le nom de la carte." },
      { k: "carte", label: "Carte liée", type: "cards", hint: "Une seule carte : la première est gardée." },
      { k: "detenteur", label: "Détenteur", type: "select", opts: [["", "Réserve de la Compagnie"], ...people.map(n => [n, n])] },
      { k: "origine", label: "Où ou comment il a été trouvé" },
      { k: "notes", label: "Notes", type: "textarea" }
    ],
    onSave: async v => { const o = { ...v, carte: (v.carte || [])[0] || "" }; if (!o.nom && !o.carte) throw toast("Donnez un nom ou une carte à l'objet."); const l = [...list]; if (i == null) l.push({ id: uid("o"), ...o }); else l[i] = { ...list[i], ...o }; await saveCamp({ ...c, objets: l }); },
    onDelete: i == null ? null : async () => saveCamp({ ...c, objets: list.filter((_, j) => j !== i) })
  });
  $("#addO")?.addEventListener("click", () => edit(null));
  body.addEventListener("click", e => { const b = e.target.closest("[data-eo]"); if (b) edit(+b.dataset.eo); });
}

/* ---- Progression : quêtes et épreuves ---- */
const ETATS = ["À venir", "En cours", "Accomplie", "Abandonnée"];
function tabProgression(c, body) {
  const list = c.quetes || [];
  const ep = list.flatMap(q => q.epreuves || []), epDone = ep.filter(e => e.fait).length;
  body.innerHTML = `<p class="muted" style="margin:16px 0 0;font-size:.92rem">Une saga se compose de quêtes ; une quête, de quelques épreuves. Achever une saga donne à chaque Porteur un Emplacement de Rune.</p>
    <div class="gm-bar">${gmBtn("+ Quête", "addQ")}</div>
    ${ep.length ? `<div class="panel" style="display:grid;gap:6px;margin-bottom:14px"><span class="muted" style="font-size:.88rem">Épreuves franchies : <b style="color:var(--parchemin)">${epDone}</b> sur ${ep.length} · Quêtes accomplies : <b style="color:var(--parchemin)">${list.filter(q => q.etat === "Accomplie").length}</b> sur ${list.length}</span><div class="bar"><i style="width:${Math.round(100 * epDone / ep.length)}%"></i></div></div>` : ""}
    <div class="list">${list.map((q, i) => `<article class="item"><div class="item-h"><h3>${esc(q.titre)}</h3><span class="row" style="gap:6px"><span class="pill ${q.etat === "Accomplie" ? "done" : q.etat === "En cours" ? "on" : ""}">${esc(q.etat || "À venir")}</span>${Store.canEdit ? `<button class="icon-btn" data-eq="${i}">Modifier</button>` : ""}</span></div>
      ${(q.epreuves || []).length ? `<ul class="checks">${q.epreuves.map((e, j) => `<li class="${e.fait ? "done" : ""}"><input type="checkbox" data-tick="${i}" data-j="${j}"${e.fait ? " checked" : ""}${Store.canEdit ? "" : " disabled"} aria-label="Épreuve franchie"><span>${esc(e.t)}</span></li>`).join("")}</ul>` : ""}
      ${q.recompense ? `<span class="muted" style="font-size:.9rem">Récompense : ${esc(q.recompense)}</span>` : ""}${q.notes ? `<p data-noi18n>${esc(q.notes)}</p>` : ""}</article>`).join("")
    || `<p class="empty">Aucune quête.${Store.canEdit ? " Ajoutez la première quête de la saga." : ""}</p>`}</div>`;
  const edit = i => openForm({
    title: i == null ? "Nouvelle quête" : "Modifier la quête", values: i == null ? { etat: "À venir", epreuves: [] } : list[i],
    fields: [{ k: "titre", label: "Titre", req: true }, { k: "etat", label: "État", type: "select", opts: ETATS }, { k: "epreuves", label: "Épreuves", type: "lines" }, { k: "recompense", label: "Récompense de quête" }, { k: "notes", label: "Notes", type: "textarea" }],
    onSave: async v => { const l = [...list]; if (i == null) l.push({ id: uid("q"), ...v }); else l[i] = { ...list[i], ...v }; await saveCamp({ ...c, quetes: l }); },
    onDelete: i == null ? null : async () => saveCamp({ ...c, quetes: list.filter((_, j) => j !== i) })
  });
  $("#addQ")?.addEventListener("click", () => edit(null));
  body.addEventListener("click", e => { const b = e.target.closest("[data-eq]"); if (b) edit(+b.dataset.eq); });
  body.addEventListener("change", async e => {
    const t = e.target; if (!t.dataset.tick) return;
    const l = JSON.parse(JSON.stringify(list)); l[+t.dataset.tick].epreuves[+t.dataset.j].fait = t.checked;
    try { await saveCamp({ ...c, quetes: l }); refreshCamp(); } catch (err) { t.checked = !t.checked; }
  });
}

/* ---- Histoire découverte ---- */
function tabHistoire(c, body) {
  const list = storyOf(c);
  const shown = Store.canEdit ? list : list.filter(h => h.revele);
  body.innerHTML = `<p class="muted" style="margin:16px 0 0;font-size:.92rem">${Store.canEdit ? "Écrivez les chapitres à l'avance : seuls ceux que vous révélez apparaissent aux joueurs." : "Ce que la Compagnie a découvert jusqu'ici."}</p>
    <div class="gm-bar">${gmBtn("+ Chapitre", "addH")}</div>
    <div class="timeline">${shown.map(h => { const i = list.indexOf(h); return `<article class="item${h.revele ? "" : " hidden"}"><div class="item-h"><h3>${esc(h.titre)}</h3>
      <span class="row" style="gap:6px">${Store.canEdit ? `<span class="pill ${h.revele ? "done" : "secret"}">${h.revele ? "Révélé" : "Secret"}</span>
      <button class="icon-btn" data-rev="${i}">${h.revele ? "Cacher" : "Révéler"}</button><button class="icon-btn" data-up="${i}" aria-label="Monter"${i === 0 ? " disabled" : ""}>↑</button><button class="icon-btn" data-eh="${i}">Modifier</button>` : ""}</span></div>
      <p data-noi18n>${esc(h.texte)}</p></article>`; }).join("") || `<p class="empty">${Store.canEdit ? "Aucun chapitre." : "Rien n'a encore été découvert."}</p>`}</div>`;
  const edit = i => openForm({
    title: i == null ? "Nouveau chapitre" : "Modifier le chapitre", values: i == null ? { revele: false } : list[i],
    fields: [{ k: "titre", label: "Titre", req: true }, { k: "texte", label: "Récit", type: "textarea" }, { k: "revele", label: "Révélé aux joueurs", type: "check" }],
    onSave: async v => { const l = [...list]; if (i == null) l.push({ id: uid("h"), ...v }); else l[i] = { ...list[i], ...v }; await saveStory(c, l); },
    onDelete: i == null ? null : async () => saveStory(c, list.filter((_, j) => j !== i))
  });
  $("#addH")?.addEventListener("click", () => edit(null));
  body.addEventListener("click", async e => {
    const b = e.target.closest("[data-eh]"); if (b) edit(+b.dataset.eh);
    const r = e.target.closest("[data-rev]"); if (r) { const l = list.map(x => ({ ...x })); l[+r.dataset.rev].revele = !l[+r.dataset.rev].revele; try { await saveStory(c, l); refreshCamp(); toast(l[+r.dataset.rev].revele ? "Chapitre révélé aux joueurs." : "Chapitre caché."); } catch (er) { } }
    const u = e.target.closest("[data-up]"); if (u && !u.disabled) { const i = +u.dataset.up, l = [...list];[l[i - 1], l[i]] = [l[i], l[i - 1]]; try { await saveStory(c, l); refreshCamp(); } catch (er) { } }
  });
}

/* ---- Notes du MJ (privées) ---- */
function tabNotes(c, body) {
  const m = mjOf(c.id);
  body.innerHTML = `<p class="muted" style="margin:16px 0 8px;font-size:.92rem">Visibles par vous seul (et les éditeurs du manuel). Les joueurs ne les voient jamais.</p>
    <label class="field"><span>Notes</span><textarea id="mjNotes" style="min-height:260px">${esc(m.notes || "")}</textarea></label>
    <div class="row" style="margin-top:10px"><button class="btn" id="saveNotes">Enregistrer les notes</button></div>`;
  $("#saveNotes").addEventListener("click", async () => { try { await saveMJ(c.id, { ...mjOf(c.id), notes: $("#mjNotes").value }); toast("Notes enregistrées."); } catch (e) { } });
}

/* ===================================================================
   LORE DE L'ARCHIPEL (Lire · Fiches · Réviser), repris du Codex
   =================================================================== */
const LoreCache = {};
function lorePrep(pack) {
  if (LoreCache.ready) return LoreCache;
  const { TERMS, SECTIONS, L, E } = pack;
  const REL = {}; Object.keys(E).forEach(k => REL[k] = []);
  L.forEach(([a, b, ab, ba]) => { REL[a].push([b, ab]); REL[b].push([a, ba]); });
  const sorted = [...TERMS].sort((a, b) => b[0].length - a[0].length);
  const e = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const RE = new RegExp("(?<![\\p{L}])(" + sorted.map(t => e(t[0])).join("|") + ")(?![\\p{L}])", "gu");
  const TID = Object.fromEntries(sorted);
  const root = document.createElement("article");
  root.innerHTML = SECTIONS.map(s => `<section id="s-${s.id}" data-sec="${s.id}"><div class="sec-head"><span class="rune" aria-hidden="true">${s.r}</span><h2>${s.t}</h2><button class="listen" data-at="${s.at}" aria-label="Écouter la section ${s.t}">▶ Écouter</button></div>${s.h}</section>`).join("");
  const MENTIONS = {}; let n = 0;
  const mk = (id, text) => { const a = document.createElement("a"); a.className = "term"; a.dataset.id = id; a.href = "#"; a.textContent = text; return a; };
  $$("p, li, .place", root).forEach(block => {
    if (block.closest(".place") && block.tagName === "P") return;
    block.id = "lp" + (n++);
    const sec = block.closest("section").dataset.sec, seen = new Set();
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT); const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(node => {
      if (node.parentElement.closest("h3")) { const id = TID[node.textContent.trim()] || TID[node.textContent.replace(/^La /, "").trim()]; if (id) { node.replaceWith(mk(id, node.textContent)); seen.add(id); } return; }
      const txt = node.textContent; let last = 0, m, frag = null; RE.lastIndex = 0;
      while ((m = RE.exec(txt))) { const id = TID[m[1]]; if (seen.has(id)) continue; seen.add(id); frag = frag || document.createDocumentFragment(); frag.append(txt.slice(last, m.index), mk(id, m[1])); last = m.index + m[1].length; }
      if (frag) { frag.append(txt.slice(last)); node.replaceWith(frag); }
    });
    if (block.dataset.group) seen.add("groupe");
    seen.forEach(id => (MENTIONS[id] = MENTIONS[id] || []).push({ pid: block.id, sec }));
  });
  const SNIP = {};
  Object.entries(MENTIONS).forEach(([id, ms]) => ms.forEach(m => {
    const el = $("#" + m.pid, root); const t = (el.matches(".place") ? [...el.children].map(c => c.textContent).join(" · ") : el.textContent).replace(/\s+/g, " ").trim();
    const a = el.querySelector(`a.term[data-id="${id}"]`); const w = a ? a.textContent : ""; let i = w ? t.indexOf(w) : 0; if (i < 0) i = 0;
    const st = Math.max(0, i - 70), en = Math.min(t.length, i + w.length + 90);
    SNIP[id + "|" + m.pid] = esc((st > 0 ? "…" : "") + t.slice(st, i)) + (w ? `<mark>${esc(w)}</mark>` : "") + esc(t.slice(i + w.length, en) + (en < t.length ? "…" : ""));
  }));
  // Chaque mot devient un repère que la narration peut surligner (les runes décoratives et « ▶ Écouter » exceptés)
  const WORD = /[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu, DISP = [];
  $$("section", root).forEach(sec => {
    const walker = document.createTreeWalker(sec, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest(".listen, .rune") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(node => {
      const txt = node.nodeValue; let last = 0, m, frag = null; WORD.lastIndex = 0;
      while ((m = WORD.exec(txt))) {
        frag = frag || document.createDocumentFragment();
        frag.append(txt.slice(last, m.index));
        const sp = document.createElement("span"); sp.className = "w"; sp.dataset.w = DISP.length; sp.textContent = m[0];
        frag.append(sp); DISP.push(wordKey(m[0])); last = m.index + m[0].length;
      }
      if (frag) { frag.append(txt.slice(last)); node.replaceWith(frag); }
    });
  });
  Object.assign(LoreCache, { ready: true, REL, html: root.innerHTML, MENTIONS, SNIP, DISP });
  return LoreCache;
}
const wordKey = w => norm(w).replace(/['’\-]/g, "");
/* Mots lus (data/archipel-mots.json) → mots affichés. Le texte lu diffère un peu du texte affiché
   (nombres en toutes lettres, tableau des lieux lu à voix haute) : on avance pas à pas, en cherchant
   chaque mot lu un peu plus loin dans le texte, de près pour les mots courts, plus loin pour les longs. */
function alignWords(spoken, disp) {
  const out = new Int32Array(spoken.length).fill(-1); let pos = 0;
  spoken.forEach((w, k) => {
    for (const tok of String(w[2]).split(/\s+/).map(wordKey).filter(Boolean)) {
      const lim = Math.min(disp.length, pos + (tok.length <= 3 ? 8 : 60));
      for (let j = pos; j < lim; j++) {
        if (disp[j] === tok) { if (out[k] < 0) out[k] = j; pos = j + 1; break; }
        // un mot coupé par un lien (« L' » + « Archipel ») se recolle
        if (disp[j] + (disp[j + 1] || "") === tok) { if (out[k] < 0) out[k] = j + 1; pos = j + 2; break; }
      }
    }
  });
  return out;
}
const loreTimings = fetch("data/archipel-mots.json").then(r => r.ok ? r.json() : null).catch(() => null);
let Timings = null;
/* Lecteur audio partagé : continue de jouer quand on change d'onglet */
const audio = new Audio(); audio.preload = "none";
const fmt = s => { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
const PLAY = '<path d="M7 4l13 8-13 8z"/>', PAUSE = '<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>';
let audioPack = null, stopAt = null, loreSpans = [], hlEl = null, rafId = 0, lastUserScroll = 0;
const modeLabel = () => Reglages.lecture === "section" ? "Une section" : "En continu";
function syncPlayer() {
  if (!$("#pSeek")) return;
  $("#playIco").innerHTML = audio.paused ? PLAY : PAUSE;
  $("#pSeek").max = Math.floor(audio.duration || 696); $("#pSeek").value = audio.currentTime;
  $("#pCur").textContent = fmt(audio.currentTime); if (audio.duration) $("#pDur").textContent = fmt(audio.duration);
  if ($("#pMode")) { $("#pMode").textContent = modeLabel(); $("#pMode").setAttribute("aria-pressed", Reglages.lecture === "section"); }
  if (audioPack && (audio.currentTime > 0 || !audio.paused)) { let s = audioPack.SECTIONS[0]; audioPack.SECTIONS.forEach(x => { if (audio.currentTime >= x.at) s = x; }); $("#pTitle").textContent = (s.id === "intro" ? "Ulfar le skalde" : "Le vieux conteur") + " · " + s.t; }
}
/* Mode « une section à la fois » : on s'arrête au début de la section suivante */
function nextSectionAfter(t) { const xs = (audioPack?.SECTIONS || []).map(s => s.at).filter(a => a > t + 0.5).sort((a, b) => a - b); return xs.length ? xs[0] : null; }
function checkStop() {
  if (stopAt != null && audio.currentTime >= stopAt - 0.05) { audio.pause(); try { audio.currentTime = stopAt; } catch (e) { } stopAt = null; }
}
/* Surlignage du mot lu */
function clearHL() { if (hlEl) { hlEl.classList.remove("hl"); hlEl = null; } }
function updateHL() {
  checkStop();
  if (!Timings || !Reglages.surligner || !loreSpans.length || !loreSpans[0].isConnected) { clearHL(); return; }
  const W = Timings.words, t = audio.currentTime;
  if (t <= 0 && audio.paused) { clearHL(); return; }
  let lo = 0, hi = W.length - 1, k = -1;
  while (lo <= hi) { const mid = (lo + hi) >> 1; if (W[mid][0] <= t + 0.04) { k = mid; lo = mid + 1; } else hi = mid - 1; }
  while (k >= 0 && Timings.align[k] < 0) k--;
  const el = k >= 0 ? loreSpans[Timings.align[k]] : null;
  if (el === hlEl) return;
  clearHL(); if (!el) return;
  hlEl = el; el.classList.add("hl");
  if (Reglages.suivre && !audio.paused && Date.now() - lastUserScroll > 4000) {
    const r = el.getBoundingClientRect(), topLim = ($("#ctabs")?.getBoundingClientRect().bottom || 0) + 16, botLim = innerHeight - (innerWidth < 860 ? 90 : 30);
    if (r.top < topLim || r.bottom > botLim) window.scrollTo({ top: scrollY + r.top - topLim - (botLim - topLim) * 0.3, behavior: "smooth" });
  }
}
function hlTick() { rafId = 0; updateHL(); if (!audio.paused) rafId = requestAnimationFrame(hlTick); }
["wheel", "touchmove", "keydown"].forEach(ev => addEventListener(ev, () => { lastUserScroll = Date.now(); }, { passive: true }));
["play", "pause", "timeupdate", "loadedmetadata"].forEach(ev => audio.addEventListener(ev, syncPlayer));
audio.addEventListener("play", () => { if (!rafId) rafId = requestAnimationFrame(hlTick); });
audio.addEventListener("timeupdate", updateHL);
audio.addEventListener("seeked", updateHL);
audio.addEventListener("error", () => { if ($("#pTitle")) $("#pTitle").textContent = "Narration indisponible."; });
function playAt(t) {
  if (!audio.src) audio.src = audioPack.audio;
  stopAt = Reglages.lecture === "section" ? nextSectionAfter(t != null ? t : audio.currentTime) : null;
  const go = () => { try { if (t != null) audio.currentTime = t; } catch (e) { } audio.play().catch(() => { if ($("#pTitle")) $("#pTitle").textContent = "Lecture impossible ici. Touchez ▶ pour réessayer."; }); };
  if (t != null && audio.readyState < 1) { audio.addEventListener("loadedmetadata", () => { try { audio.currentTime = t; } catch (e) { } }, { once: true }); audio.play().catch(() => { }); } else go();
}
function setLecture(mode) {
  Reglages.lecture = mode; saveReglages();
  stopAt = mode === "section" && !audio.paused ? nextSectionAfter(audio.currentTime) : null;
  syncPlayer();
}
function archipelLore(c, body, pack) {
  const LC = lorePrep(pack); audioPack = pack;
  // Le lecteur rejoint la barre collante des onglets : il reste en haut, sous les onglets, sans couvrir le texte
  $("#ctabs").insertAdjacentHTML("beforeend", `<div class="player"><div class="player-in">
      <button class="play" id="playBtn" aria-label="Écouter la narration"><svg viewBox="0 0 24 24" id="playIco">${PLAY}</svg></button>
      <div class="p-meta"><div class="p-title" id="pTitle">Narration · Ulfar et le vieux conteur</div>
      <div class="p-bar"><span id="pCur">0:00</span><input type="range" id="pSeek" min="0" max="696" step="1" value="0" aria-label="Position dans la narration"><span id="pDur">11:36</span></div></div>
      <button class="p-mode" id="pMode" aria-pressed="${Reglages.lecture === "section"}" title="Mode de lecture">${modeLabel()}</button></div></div>`);
  document.documentElement.style.setProperty("--ctabs", $("#ctabs").offsetHeight + "px");
  body.innerHTML = `${LANG === "en" ? `<p class="notice">Le lore de cette campagne est écrit en français.</p>` : ""}
    <div class="read-wrap"><nav class="toc" id="ltoc" aria-label="Sections">${pack.SECTIONS.map(s => `<a href="#" data-sec="${s.id}">${s.t}</a>`).join("")}</nav><article class="lore" id="lore" data-noi18n>${LC.html}</article></div>`;
  loreSpans = $$("#lore .w"); hlEl = null;
  syncPlayer();
  $("#playBtn").addEventListener("click", () => audio.paused ? playAt(null) : audio.pause());
  $("#pMode").addEventListener("click", () => { setLecture(Reglages.lecture === "section" ? "continu" : "section"); toast(Reglages.lecture === "section" ? "Mode de lecture : une section à la fois" : "Mode de lecture : du début à la fin"); });
  $("#pSeek").addEventListener("input", e => { if (!audio.src) audio.src = pack.audio; try { audio.currentTime = +e.target.value; } catch (er) { } if (Reglages.lecture === "section" && !audio.paused) stopAt = nextSectionAfter(+e.target.value); });
  body.addEventListener("click", e => {
    const t = e.target.closest("a.term"); if (t) { e.preventDefault(); loreSheet(c, pack, t.dataset.id); return; }
    const l = e.target.closest(".listen"); if (l) { playAt(+l.dataset.at); return; }
    const a = e.target.closest("#ltoc a"); if (a) { e.preventDefault(); $("#s-" + a.dataset.sec).scrollIntoView({ behavior: "smooth" }); }
  });
  const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { $$("#ltoc a").forEach(a => a.classList.toggle("cur", a.dataset.sec === en.target.dataset.sec)); if (innerWidth < 1000) centerChip($("#ltoc"), $(`#ltoc a[data-sec="${en.target.dataset.sec}"]`)); } }), { rootMargin: "-30% 0px -60% 0px" });
  $$("#lore section").forEach(s => io.observe(s));
  if (pendingJump) { const id = pendingJump; pendingJump = null; requestAnimationFrame(() => { const el = $("#" + id); if (el) { el.scrollIntoView({ block: "center" }); el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash"); } }); }
  loreTimings.then(T => {
    if (!T) return;
    T.sections && pack.SECTIONS.forEach(s => { if (T.sections[s.id] != null) s.at = T.sections[s.id]; });
    $$(".listen", body).forEach(b => { const s = pack.SECTIONS.find(x => x.id === b.closest("section").dataset.sec); if (s) b.dataset.at = s.at; });
    if (!Timings) Timings = { words: T.words, align: alignWords(T.words, LC.DISP) };
    updateHL();
  });
}
function loreSheet(c, pack, id) {
  const e = pack.E[id]; if (!e) return;
  openSheet(`<div class="eyebrow"><span class="rune" style="color:var(--braise)">${pack.CATS[e.c].r}</span> ${pack.CATS[e.c].n}</div><h3 class="st">${esc(e.n)}</h3><p>${esc(e.s)}</p>
    <div class="row"><button class="btn" data-go="c-${c.id}--fiche--${id}">Ouvrir la fiche</button><button class="btn ghost" data-close-sheet>Fermer</button></div>`);
}
let ficheCat = "all";
function tabFiches(c, body, pack) {
  const LC = lorePrep(pack), { E, CATS } = pack;
  const counts = {}; Object.values(E).forEach(e => counts[e.c] = (counts[e.c] || 0) + 1);
  body.innerHTML = `<div class="sticky-tools" style="top:calc(var(--hdr,57px) + var(--ctabs,52px))"><div>
    <label class="search">${SEARCH_ICO}<input id="lq" type="search" placeholder="Chercher un lieu, un peuple, une rune…" autocomplete="off"></label>
    <div class="chips" id="lcats"><button class="chip" data-lc="all" aria-pressed="${ficheCat === "all"}">Toutes · ${Object.keys(E).length}</button>${Object.entries(CATS).map(([k, x]) => `<button class="chip" data-lc="${k}" aria-pressed="${ficheCat === k}"><span class="rune">${x.r}</span>${x.n} · ${counts[k] || 0}</button>`).join("")}</div></div></div>
    ${LANG === "en" ? `<p class="notice">Le lore de cette campagne est écrit en français.</p>` : ""}<div class="grid" id="lgrid" data-noi18n></div>`;
  const draw = () => {
    const q = norm($("#lq").value.trim());
    const items = Object.entries(E).filter(([id, e]) => (ficheCat === "all" || e.c === ficheCat) && (!q || norm(e.n + " " + e.s + " " + e.f.join(" ")).includes(q)));
    $("#lgrid").innerHTML = items.map(([id, e]) => `<button class="card" data-go="c-${c.id}--fiche--${id}"><span class="cat"><span class="rune">${CATS[e.c].r}</span>${CATS[e.c].n}</span><h3>${esc(e.n)}</h3><p>${esc(e.s)}</p><span class="links">${LC.REL[id].length} lien${LC.REL[id].length > 1 ? "s" : ""} · ${(LC.MENTIONS[id] || []).length} passage${(LC.MENTIONS[id] || []).length > 1 ? "s" : ""}</span></button>`).join("")
      || `<p class="empty">Aucune fiche ne correspond. Essayez un autre mot, ou choisissez « Toutes ».</p>`;
  };
  $("#lq").addEventListener("input", draw);
  $("#lcats").addEventListener("click", e => { const b = e.target.closest("[data-lc]"); if (!b) return; ficheCat = b.dataset.lc; $$("[data-lc]").forEach(x => x.setAttribute("aria-pressed", x === b)); draw(); });
  draw();
}
function constellation(c, pack, id) {
  const { E, CATS } = pack, nb = lorePrep(pack).REL[id], W = 440, H = 380, cx = W / 2, cy = H / 2, R = nb.length > 8 ? 140 : 125;
  let s = `<svg class="constel" data-noi18n viewBox="0 0 ${W} ${H}" role="img" aria-label="Liens de ${esc(E[id].n)}">`;
  const pos = nb.map((x, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / nb.length; return [cx + R * Math.cos(a), cy + R * Math.sin(a), a]; });
  pos.forEach(([x, y]) => s += `<line class="edge" x1="${cx}" y1="${cy}" x2="${x}" y2="${y}"/>`);
  nb.forEach(([o], i) => {
    const [x, y, a] = pos[i], co = Math.cos(a), mid = Math.abs(co) < .3;
    s += `<g class="node" data-go="c-${c.id}--fiche--${o}" tabindex="0" role="link" aria-label="${esc(E[o].n)}"><circle cx="${x}" cy="${y}" r="11"/><text class="r" x="${x}" y="${y + 4.5}" text-anchor="middle">${CATS[E[o].c].r}</text>
      <text x="${x + (mid ? 0 : co > 0 ? 16 : -16)}" y="${y + (mid ? (Math.sin(a) > 0 ? 28 : -18) : 5)}" text-anchor="${mid ? "middle" : co > 0 ? "start" : "end"}">${esc(E[o].n.replace(/^(Les |La |L')/, ""))}</text></g>`;
  });
  return s + `<g class="node center"><circle cx="${cx}" cy="${cy}" r="30"/><text class="r" x="${cx}" y="${cy + 6}" text-anchor="middle" style="font-size:20px">${CATS[E[id].c].r}</text></g></svg>`;
}
function tabFiche(c, body, pack, id) {
  const { E, CATS, SECTIONS } = pack, e = E[id];
  if (!e) return tabFiches(c, body, pack);
  const LC = lorePrep(pack), ms = LC.MENTIONS[id] || [], secName = Object.fromEntries(SECTIONS.map(s => [s.id, s.t]));
  const persos = (c.personnages || []).filter(p => p.fiche === id);
  body.innerHTML = `<div class="fiche"><button class="back" data-go="c-${c.id}--fiches">← Toutes les fiches</button>
    <div class="fiche-head"><div class="big-rune" aria-hidden="true">${CATS[e.c].r}</div><div><div class="cat">${CATS[e.c].n}</div><h2>${esc(e.n)}</h2></div></div>
    ${e.c === "personnages" ? pnjImg(e.n, 140) : ""}<p class="lede" style="margin:12px 0 20px" data-noi18n>${esc(e.s)}</p>
    <h4>À retenir</h4><ul class="facts" data-noi18n>${e.f.map(x => `<li>${esc(x)}</li>`).join("")}</ul>
    ${persos.length ? `<h4>Dans la campagne</h4>${persos.map(p => `<article class="item"><h3>${esc(p.nom)}</h3>${p.notes ? `<p data-noi18n>${esc(p.notes)}</p>` : ""}</article>`).join("")}` : ""}
    <h4>Liens · ${LC.REL[id].length}</h4>${constellation(c, pack, id)}
    <div class="rels" data-noi18n>${LC.REL[id].map(([o, l]) => `<button class="rel" data-go="c-${c.id}--fiche--${o}"><small>${esc(l)}</small><span>${esc(E[o].n)}</span></button>`).join("")}</div>
    <h4>Dans le texte · ${ms.length}</h4><div class="mentions" data-noi18n>${ms.map(m => `<button class="mention" data-ljump="${m.pid}"><small>${secName[m.sec]}</small>${LC.SNIP[id + "|" + m.pid]}</button>`).join("") || '<p class="empty">Cette fiche résume plusieurs passages, sans mention directe.</p>'}</div></div>`;
  body.addEventListener("click", ev => { const j = ev.target.closest("[data-ljump]"); if (j) { pendingJump = j.dataset.ljump; go(`c-${c.id}--lore`); } });
}
/* ===================================================================
   ÉVÉNEMENTS GLOBAUX
   =================================================================== */
document.addEventListener("click", e => {
  const t = e.target;
  if (t.closest("#gearBtn")) { openReglages(); return; }
  if (t.closest("[data-newcamp]")) window.__newCamp = 1;
  const ub = t.closest("[data-update]"); if (ub) { checkUpdate(ub); return; }
  const lg = t.closest("[data-lang]"); if (lg) { setLang(lg.dataset.lang); return; }
  const gl = t.closest("a.gl"); if (gl) { e.preventDefault(); glossSheet(gl.dataset.gl); return; }
  const ba = t.closest('.book a[href^="#"]:not(.gl)'); if (ba) { e.preventDefault(); jumpRule("r-" + decodeURIComponent(ba.getAttribute("href").slice(1))); return; }
  const rj = t.closest("[data-rj]"); if (rj) { e.preventDefault(); closeSheet(); if (rj.dataset.rk != null && $("#rnav")) { RS.i = +rj.dataset.rk; $("#rres").hidden = true; showRuleHit(); } else jumpRule(rj.dataset.rj); return; }
  const cd = t.closest("[data-card]"); if (cd && cd.dataset.card) { cardSheet(cd.dataset.card); return; }
  if (cd && cd.dataset.cn) { cardSheet(cd.dataset.cn); return; }
  const fo = t.closest("[data-foe]"); if (fo) { foeSheet(fo.dataset.foe); return; }
  const g = t.closest("[data-go]"); if (g) { e.preventDefault(); go(g.dataset.go); return; }
  if (t.id === "scrim" || t.id === "sheetX" || t.closest("[data-close-sheet]")) closeSheet();
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape") closeSheet();
  if ((e.key === "Enter" || e.key === " ") && e.target.matches(".constel .node[data-go]")) { e.preventDefault(); go(e.target.dataset.go); }
});
/* Centre une puce dans sa rangée défilante, sans jamais faire défiler la page */
function centerChip(row, el) {
  if (!row || !el) return;
  row.scrollTo({ left: el.offsetLeft - row.clientWidth / 2 + el.clientWidth / 2, behavior: "auto" });
}
/* ---------- Réglages (gardés sur cet appareil) ---------- */
const Reglages = (() => { const r = { lecture: "continu", surligner: true, suivre: true }; try { Object.assign(r, JSON.parse(localStorage.getItem("porteurs.reglages") || "{}")); } catch (e) { } return r; })();
function saveReglages() { try { localStorage.setItem("porteurs.reglages", JSON.stringify(Reglages)); } catch (e) { } }
/* ---------- Style de l'interface : Archipel (défaut), Papier & crayon, Donjon ---------- */
const THEMES = [
  { id: "archipel", n: "Archipel", d: "Nuit, givre et braise. Le style d'origine.", pv: { bg: "#0e1519", hd: "#17222a", ink: "#ebe2cf", acc: "#e3953f", f: "Cinzel" } },
  { id: "papier", n: "Papier & crayon", d: "Feuille lignée, encre bleue, crayon et surligneur.", pv: { bg: "repeating-linear-gradient(180deg,#f6f2e7 0 9px,rgba(70,120,200,.3) 9px 10px)", hd: "#f6f2e7", ink: "#22293a", acc: "#ffde46", f: "Cinzel" } },
  { id: "brique", n: "Brique et mousse", d: "Grosses pierres de château en ruine, mousse et lierre.", pv: { bg: "url(img/ruines.svg) 0 0/220px auto", hd: "#2c2a23", ink: "#f1e5cf", acc: "#93c24c", f: "Cinzel" } },
  { id: "neon", n: "Néon", d: "Cyberpunk : nuit, grille, néons vert et rose.", pv: { bg: "linear-gradient(rgba(57,255,136,.18) 1px,transparent 1px) 0 0/12px 12px,#06080e", hd: "#06080e;box-shadow:0 1px 6px #ff2bd6", ink: "#39ff88", acc: "#ff2bd6", f: "Orbitron" } },
  { id: "ecarlate", n: "Écarlate", d: "Cyberpunk rouge : noir profond et néon écarlate.", pv: { bg: "linear-gradient(rgba(255,42,61,.18) 1px,transparent 1px) 0 0/12px 12px,#090405", hd: "#090405;box-shadow:0 1px 6px #ff2a3d", ink: "#ff2a3d", acc: "#ff6b4a", f: "Rajdhani" } },
  { id: "far-reacher", n: "Far Reacher", d: "Forêt sauvage : grands pins, sous-bois et rayons de lumière.", pv: { bg: "url(img/themes/far-reacher-bg.jpg) center 40%/cover,#0e130f", hd: "#0e130f;border-bottom:2px solid #2a3a24", ink: "#efe3d2", acc: "#d0682c", f: "Cinzel" } },
  { id: "hilda", n: "Hilda", d: "Cairns de randonnée, marguerites et lance-pierres.", pv: { bg: "url(img/themes/hilda.svg) 0 0/180px,#e4e1d8", hd: "#e4e1d8;border-bottom:2px solid #6b7d3a", ink: "#2b2e31", acc: "#a8322d", f: "Cinzel" } },
  { id: "kramus", n: "Kramus", d: "Les mines : roche, pioches, filons et pépites d'or.", pv: { bg: "url(img/themes/kramus.svg) 0 0/200px,#1a1613", hd: "#1a1613;border-bottom:2px solid #6b4a2b", ink: "#efe6d4", acc: "#e0b13a", f: "Cinzel" } },
  { id: "zoub", n: "Zoub", d: "Cartes de marins : roses des vents, océan et tempête.", pv: { bg: "url(img/themes/zoub.svg) 0 0/210px,#0f2233", hd: "#0f2233;border-bottom:2px solid #f2d36b", ink: "#e8f1f6", acc: "#3fa7c9", f: "Cinzel" } },
  { id: "chadbjorn", n: "Chadbjorn", d: "Lin, épis de blé et petite épée de paysan.", pv: { bg: "url(img/themes/chadbjorn.svg) 0 0/180px,#f4efe2", hd: "#f4efe2;border-bottom:2px solid #6b4a2b", ink: "#3a2e22", acc: "#d6a943", f: "Cinzel" } },
  { id: "donjon", n: "Donjon", d: "Parchemin, encre rouge et or, comme un vieux manuel de donjon.", pv: { bg: "radial-gradient(ellipse at 30% 20%,#f6ead0,#e6d3a6)", hd: "linear-gradient(#741d11,#4e1009)", ink: "#58180d", acc: "#e69a28", f: "IM Fell English SC" } }
];
const curTheme = () => document.documentElement.dataset.theme || "archipel";
const THEME_FONTS = {
  donjon: ["IM+Fell+English+SC&family=Crimson+Pro:ital,wght@0,400;0,600;0,700;1,400", ["IM Fell English SC", "Crimson Pro"]],
  neon: ["Orbitron:wght@500;700&family=Chakra+Petch:ital,wght@0,400;0,500;0,700;1,400", ["Orbitron", "Chakra Petch"]],
  ecarlate: ["Rajdhani:wght@500;700&family=Chakra+Petch:ital,wght@0,400;0,500;0,700;1,400", ["Rajdhani", "Chakra Petch"]]
};
function themeFonts(id) {
  const tf = THEME_FONTS[id]; if (!tf) return Promise.resolve();
  let l = $("#font-" + id);
  if (!l) {
    l = document.createElement("link"); l.rel = "stylesheet"; l.id = "font-" + id;
    l.href = `https://fonts.googleapis.com/css2?family=${tf[0]}&display=swap`;
    document.head.appendChild(l);
  }
  const ready = () => document.fonts ? Promise.all(tf[1].map(f => document.fonts.load(`1em "${f}"`))) : Promise.resolve();
  return Promise.race([new Promise(r => { if (l.sheet) ready().then(r, r); else { l.addEventListener("load", () => ready().then(r, r)); l.addEventListener("error", r); } }), new Promise(r => setTimeout(r, 700))]);
}
// le bord du balayage : un trait de lumière (Archipel), un coup de crayon (Papier), une bande d'or avec étincelles (Donjon)
function sweepLayer(id, fallbackBg) {
  const W = innerWidth, H = innerHeight, ang = Math.atan(0.24 * W / H);
  const el = document.createElement("div"); el.className = "theme-sweep" + (fallbackBg ? " fallback" : ""); el.setAttribute("aria-hidden", "true");
  el.innerHTML = (fallbackBg ? `<div class="wipe" style="background:${fallbackBg}"></div>` : "") + `<div class="edge ${id}" style="--x0:${-0.12 * W}px;--x1:${1.12 * W}px;transform:rotate(${ang}rad)"></div>`;
  const SPARKS = { donjon: ["#f3c65a", "#fff3c4", "#e69a28", "#c94a1a"], brique: ["#93c24c", "#5f8a2e", "#c3e07f", "#8a3a26"], archipel: ["#ffcf8a", "#fff3dc", "#e3953f"],
    hilda: ["#ffffff", "#f2c230", "#9a958b", "#a8322d"], "far-reacher": ["#ffb36b", "#d0682c", "#fff1e0"], kramus: ["#e0b13a", "#fff3c0", "#b98a1e"], zoub: ["#cfe3ef", "#3fa7c9", "#f2d36b"], chadbjorn: ["#f4d98a", "#d6a943", "#fff8e0"] };
  if (SPARKS[id]) {
    const cols = SPARKS[id];
    for (let i = 0; i < 46; i++) {
      const k = i / 46, y = H * (0.02 + 0.96 * Math.random()), x = W * (1.24 * k) - (y / H) * 0.24 * W, s = document.createElement("i");
      s.className = "spark"; s.style.cssText = `left:${x}px;top:${y}px;background:${cols[i % cols.length]};box-shadow:0 0 8px ${cols[0]};--dx:${40 + Math.random() * 90}px;--dy:${(Math.random() - 0.5) * 120}px;animation-delay:${(k * 1.0).toFixed(2)}s`;
      el.appendChild(s);
    }
  }
  if (id === "neon" || id === "ecarlate") {   // bandes de parasites qui sautent sur l'écran
    const cs = id === "neon" ? ["rgba(57,255,136,.55)", "rgba(255,43,214,.55)"] : ["rgba(255,42,61,.55)", "rgba(255,107,74,.45)"];
    for (let i = 0; i < 14; i++) {
      const g = document.createElement("i"); g.className = "glitch";
      g.style.cssText = `top:${(Math.random() * 96).toFixed(1)}%;--h:${(2 + Math.random() * 10).toFixed(0)}px;--dx:${((Math.random() - 0.5) * 60).toFixed(0)}px;background:${cs[i % 2]};animation-delay:${(0.1 + Math.random() * 0.9).toFixed(2)}s`;
      el.appendChild(g);
    }
  }
  if (id === "papier") {   // hachures de crayon qui suivent le trait
    const ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg");
    svg.setAttribute("width", W); svg.setAttribute("height", H); svg.style.cssText = "position:absolute;inset:0;overflow:visible";
    let dPath = ""; for (let y = 0; y < H; y += 16) { const x = -(y / H) * 0.24 * W; dPath += `M${(x - 16).toFixed(1)},${y} q16,-${(5 + Math.random() * 7).toFixed(1)} 32,${(Math.random() * 4 - 2).toFixed(1)} `; }
    const g = document.createElementNS(ns, "g"); g.innerHTML = `<path d="${dPath}" fill="none" stroke="#22293a" stroke-opacity=".55" stroke-width="1.4" stroke-linecap="round"/>`;
    g.style.cssText = `animation:edgeRun 1.15s cubic-bezier(.7,0,.25,1) both;--x0:0px;--x1:${1.24 * W}px`;
    svg.appendChild(g); el.appendChild(svg);
  }
  document.body.appendChild(el);
  return el;
}
let themeBusy = false;
async function setTheme(id) {
  if (id === curTheme() || themeBusy) return;
  themeBusy = true;
  Reglages.theme = id; saveReglages();
  await themeFonts(id);
  const apply = () => { if (id === "archipel") delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = id; $$("[data-theme-opt]").forEach(b => b.setAttribute("aria-pressed", b.dataset.themeOpt === id)); };
  const done = () => { themeBusy = false; };
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { apply(); done(); return; }
  if (document.startViewTransition) {
    const root = document.documentElement; root.classList.add("vt-sweep");
    let layer = null;
    const tr = document.startViewTransition(() => { apply(); layer = sweepLayer(id); });
    tr.finished.finally(() => { root.classList.remove("vt-sweep"); layer && layer.remove(); done(); });
    return;
  }
  // sans View Transitions : un voile de la couleur du nouveau style passe, le style change dessous, puis le voile repart
  const bg = { archipel: "#0e1519", papier: "#f6f2e7", donjon: "#efe2c2", brique: "#1d1612", neon: "#06080e", ecarlate: "#090405", hilda: "#e4e1d8", "far-reacher": "#0e130f", kramus: "#1a1613", zoub: "#0f2233", chadbjorn: "#f4efe2" }[id];
  const layer = sweepLayer(id, bg), wipe = $(".wipe", layer);
  setTimeout(() => { apply(); wipe.classList.add("out"); }, 600);
  setTimeout(() => { layer.remove(); done(); }, 1300);
}
function openReglages() {
  const radio = (v, t, d) => `<label class="opt-row"><input type="radio" name="lecture" value="${v}"${Reglages.lecture === v ? " checked" : ""}><span><b>${t}</b><small>${d}</small></span></label>`;
  const check = (k, t, d) => `<label class="opt-row"><input type="checkbox" data-rg="${k}"${Reglages[k] ? " checked" : ""}><span><b>${t}</b><small>${d}</small></span></label>`;
  openSheet(`<h3 class="st">Réglages</h3><div class="form">
    <div class="field"><span>Style</span><div class="themes">${THEMES.map(t => `<button class="theme-opt" data-theme-opt="${t.id}" aria-pressed="${curTheme() === t.id}">
      <span class="theme-pv" style="background:${t.pv.bg}"><span class="pv-h" style="background:${t.pv.hd}"></span><b class="pv-t" style="color:${t.pv.ink};font-family:'${t.pv.f}',Georgia,serif">Aa</b><i style="width:38%;background:${t.pv.acc}"></i><i style="width:22%;background:${t.pv.ink};opacity:.5"></i></span>
      <b>${t.n}</b><small>${t.d}</small></button>`).join("")}</div></div>
    <div class="field"><span>Langue</span><div class="seg"><button data-lang="fr" aria-pressed="${LANG === "fr"}">Français</button><button data-lang="en" aria-pressed="${LANG === "en"}">English</button></div></div>
    <div class="field"><span>Contenu du jeu</span>
      <p class="hint" data-verline>${verLine()}</p>
      <button class="btn update" data-update><span class="ico" aria-hidden="true">↻</span> Vérifier les nouvelles règles</button>
      <small class="hint">Les nouveautés du dépôt (règles, cartes, adversaires) sont ajoutées au manuel automatiquement chaque jour. Ce bouton charge la dernière version publiée.</small></div>
    <div class="field"><span>Narration du lore</span>
      ${radio("section", "Une section à la fois", "S'arrête à la fin de chaque section. Appuyez sur lecture pour passer à la suivante.")}
      ${radio("continu", "Du début à la fin", "Lit tout le lore sans s'arrêter. La pause reste possible.")}
      ${check("surligner", "Surligner le mot lu", "Le mot que la voix vient de dire est mis en évidence dans le texte.")}
      ${check("suivre", "Suivre la lecture", "La page défile pour garder le mot lu à l'écran. Elle s'arrête quelques secondes si vous faites défiler vous-même.")}
    </div>
    <div class="field"><span>Version en cours</span><p class="hint" data-runline>${runLine()}</p></div></div>`, body => {
    body.addEventListener("click", e => { const b = e.target.closest("[data-theme-opt]"); if (b) setTheme(b.dataset.themeOpt); });
    body.addEventListener("change", e => {
      const t = e.target;
      if (t.name === "lecture") setLecture(t.value);
      if (t.dataset.rg) { Reglages[t.dataset.rg] = t.checked; saveReglages(); if (t.dataset.rg === "surligner") updateHL(); }
    });
  });
}
/* ---------- Langue ---------- */
async function setLang(l) {
  if (l === LANG) return;
  LANG = l; try { localStorage.setItem("porteurs.lang", l); } catch (e) { }
  document.documentElement.lang = l;
  $$("[data-lang]").forEach(b => b.setAttribute("aria-pressed", b.dataset.lang === l));
  if (l === "fr") restoreFrench(document.body);
  dataReady = loadData(); await dataReady;
  ["#v-cartes", "#v-bestiaire"].forEach(s => { $(s).dataset.built = ""; $(s).innerHTML = ""; });
  glossRe = null; glossMap = {};
  document.title = l === "en" ? tr("Porteurs · Manuel de jeu") : "Porteurs · Manuel de jeu";
  route();
  if (l === "en") trNode(document.body);
}
function setHdr() { document.documentElement.style.setProperty("--hdr", $("#hdr").offsetHeight + "px"); }
window.addEventListener("resize", setHdr);
window.addEventListener("hashchange", route);

/* ---------- Nouveautés : un carnet de quelques pages, montré une fois à l'ouverture ----------
   « Fermer » le cache jusqu'à la prochaine ouverture de l'app ; « Ne plus afficher » le range pour de bon (sur cet appareil). */
const Nouveautes = (() => {
  const ID = "2026-12-01", KEY = "porteurs.nouveautes";
  const T = (fr, en) => LANG === "en" ? en : fr;
  const PAGES = () => [
    { ico: "🎲", t: T("Nouveaux jeux de dés", "New dice sets"),
      d: T("Six jeux : Classique, Arcane, Cristal, Métal, Bois et Obsidienne, chacun avec son son et ses particules. Un 20 naturel éclate en or, un 1 naturel tombe en cendres rouges.", "Six sets: Classic, Arcane, Crystal, Metal, Wood and Obsidian, each with its own sound and particles. A natural 20 bursts in gold, a natural 1 falls in red embers."),
      o: T("Lanceur de dés › bouton « Dés » à côté de « Lancer »", "Dice roller › “Dice” button next to “Roll”") },
    { ico: "🎨", t: T("Six styles pour l'app", "Six app styles"),
      d: T("Archipel, Papier & crayon, Donjon, Brique et mousse, Néon et Écarlate. Le nouveau style balaie la page quand on change.", "Archipelago, Pen & paper, Dungeon, Brick and moss, Neon and Scarlet. The new style sweeps across the page when you switch."),
      o: T("⚙ Réglages › Style", "⚙ Settings › Style"), go: () => { close(); openReglages(); } },
    { ico: "🧙", t: T("Portraits des Porteurs", "Bearer portraits"),
      d: T("L'icône du joueur montre son personnage. Survolez-la pour le voir en entier, ou touchez l'icône en haut de la fiche pour l'ouvrir en grand.", "The player icon shows their character. Hover it to see the full figure, or tap the icon at the top of the sheet to open it large."),
      o: T("Fiches de joueurs › une fiche › l'icône en haut", "Player sheets › a sheet › the icon at the top"), go: () => { close(); location.hash = "fiches"; } },
    { ico: "✋", t: T("Lancer un sort depuis le livre", "Cast from the spellbook"),
      d: T("Chaque page du livre de sorts a une main « Lancer » : elle ouvre le lanceur de dés sur ce sort, avec son bonus et ses dés.", "Each spellbook page has a “Cast” hand: it opens the dice roller on that spell, with its bonus and dice."),
      o: T("Fiche › Combat › 📖 Ouvrir le livre › bas de la page", "Sheet › Combat › 📖 Open book › bottom of the page") },
    { ico: "🃏", t: T("Et aussi", "And also"),
      d: T("La carte de Vocation en tête de l'onglet Équipement. Des flèches ‹ › pour faire défiler les options de dés. Les onglets réordonnés, Campagnes et Fiches de joueurs en premier. L'en-tête de fiche réparé sur téléphone.", "The Calling card at the top of the Equipment tab. ‹ › arrows to scroll the dice options. Tabs reordered, Campaigns and Player sheets first. The sheet header fixed on phones."),
      o: T("Fiche › Équipement · Lanceur de dés · barre d'onglets", "Sheet › Equipment · Dice roller · tab bar") }
  ];
  let el = null, i = 0;
  const seen = () => { try { return localStorage.getItem(KEY) === ID; } catch (e) { return false; } };
  function paint() {
    const P = PAGES(), p = P[i];
    $(".nv-page", el).innerHTML = `<div class="nv-ico" aria-hidden="true">${p.ico}</div><h3>${p.t}</h3><p>${p.d}</p><p class="nv-ou"><b>${T("Où", "Where")} :</b> ${p.o}</p>${p.go ? `<button class="btn small" data-nv="go">${T("Me montrer", "Show me")}</button>` : ""}`;
    $(".nv-dots", el).innerHTML = P.map((_, k) => `<button class="${k === i ? "on" : ""}" data-nv-i="${k}" aria-label="${T("Page", "Page")} ${k + 1}"></button>`).join("");
    $('[data-nv="prev"]', el).disabled = i === 0;
    const nx = $('[data-nv="next"]', el); nx.textContent = i === P.length - 1 ? T("Terminer", "Done") : T("Suivant ›", "Next ›");
    $(".nv-page", el).classList.remove("in"); void $(".nv-page", el).offsetWidth; $(".nv-page", el).classList.add("in");
  }
  function close(forever) {
    if (forever) try { localStorage.setItem(KEY, ID); } catch (e) { }
    if (!el) return; const e = el; el = null; e.classList.remove("on"); document.removeEventListener("keydown", key); setTimeout(() => e.remove(), 200);
  }
  const key = e => { if (!el) return; if (e.key === "Escape") close(); else if (e.key === "ArrowRight") go(1); else if (e.key === "ArrowLeft") go(-1); };
  function go(d) { const n = PAGES().length; if (i + d >= n) { close(); return; } i = Math.max(0, i + d); paint(); }
  function open() {
    if (el) return; i = 0;
    el = document.createElement("div"); el.className = "nv"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("data-noi18n", "");
    el.setAttribute("aria-label", T("Nouveautés", "What's new"));
    el.innerHTML = `<div class="nv-box"><div class="nv-head"><span class="eyebrow">${T("Nouveautés · 1er décembre", "What's new · December 1")}</span><button class="nv-x" data-nv="close" aria-label="${T("Fermer", "Close")}">✕</button></div>
      <div class="nv-page"></div><div class="nv-dots"></div>
      <div class="nv-nav"><button class="btn ghost small" data-nv="prev">‹ ${T("Précédent", "Back")}</button><button class="btn small" data-nv="next"></button></div>
      <div class="nv-foot"><button class="btn ghost small" data-nv="close">${T("Fermer", "Close")}</button><button class="btn ghost small" data-nv="never">${T("Fermer et ne plus afficher", "Close and don't show again")}</button></div></div>`;
    el.addEventListener("click", e => {
      if (e.target === el) return close();
      const b = e.target.closest("[data-nv],[data-nv-i]"); if (!b) return;
      if (b.dataset.nvI) { i = +b.dataset.nvI; paint(); return; }
      const a = b.dataset.nv;
      if (a === "close") close(); else if (a === "never") close(true); else if (a === "prev") go(-1); else if (a === "next") go(1); else if (a === "go") PAGES()[i].go();
    });
    let sx = null; el.addEventListener("pointerdown", e => { sx = e.clientX; }); el.addEventListener("pointerup", e => { if (sx != null && Math.abs(e.clientX - sx) > 50 && e.target.closest(".nv-page")) go(e.clientX < sx ? 1 : -1); sx = null; });
    document.addEventListener("keydown", key);
    document.body.appendChild(el); paint(); requestAnimationFrame(() => el.classList.add("on"));
  }
  const maybe = () => { if (!seen()) open(); };
  return { open, maybe };
})();
window.addEventListener("load", () => setTimeout(() => { if (!document.querySelector(".dice.on, .lsorts, .pj-full")) Nouveautes.maybe(); }, 900));
