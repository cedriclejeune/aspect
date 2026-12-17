/* Lieux · les animations des sorts (décembre 2026)
   Une quinzaine d'effets de base (trait, rayon, fléchettes, contact, drain, malédiction, emprise, chant, soin, protection,
   aura, zone, clignement, conjuration, métamorphose), déclinés en couleurs selon le sort : chaque sort et pouvoir du jeu a
   le sien (tableau SORTS, noms anglais et français).
   Tout est en DOM + CSS (Web Animations), sans canvas : Firefox en rendu logiciel les affiche aussi.
   combat.js s'en sert : SortsFX.find(nom) dit si un nom est un sort connu, SortsFX.cast(nom, { from, to, zone }) le joue,
   positions en pixels d'écran ({ x, y, r }). Aperçu de tous les sorts : sorts-fx.html. */
"use strict";
(() => {
  /* ---------- les couleurs : [cœur, couleur, bord] ---------- */
  const PAL = {
    fire: ["#fff4c4", "#ff8c1a", "#c42a06"],
    cold: ["#ffffff", "#8fe0ff", "#2b74d9"],
    chill: ["#f2f9ff", "#9fd3ff", "#6a3fb8"],
    lightning: ["#ffffff", "#fff45c", "#7c6cff"],
    poison: ["#f3ffd1", "#8fe33b", "#2f6b12"],
    necrotic: ["#efe1ff", "#9b4fd9", "#2a0f40"],
    eldritch: ["#f4ffef", "#b45cff", "#2f9e5a"],
    psychic: ["#fff0fb", "#ff6fd8", "#7a1a9a"],
    thunder: ["#ffffff", "#c6e2ff", "#5577aa"],
    radiant: ["#fffdf0", "#ffd84d", "#c98a00"],
    force: ["#f5efff", "#b49bff", "#5a35d6"],
    nature: ["#f6ffe8", "#7ee08a", "#23803f"],
    air: ["#ffffff", "#bdeee8", "#4aa3a0"],
    shadow: ["#c9bde0", "#3a2c52", "#0b0612"],
    sleep: ["#f7f0ff", "#c7a8ff", "#5c4a9c"],
    love: ["#fff0f4", "#ff7aa8", "#b3124f"],
    steel: ["#ffffff", "#c9d4de", "#5d6d7e"],
    grease: ["#fff6cc", "#cfae45", "#5e4a12"],
    web: ["#ffffff", "#e9e9e9", "#8a8a8a"],
    prism: ["#ffffff", "#ff5ad1", "#3fd0ff"],
    blood: ["#fff0e8", "#ff4a3a", "#7a0a0a"],
    dust: ["#fff6e0", "#d9c59a", "#6b5a3a"],
  };
  const RAINBOW = ["#ff4d4d", "#ffa43a", "#ffe94d", "#5be36a", "#3fd0ff", "#7a6cff", "#ff5ad1"];

  /* ---------- chaque sort : [effet, couleur, symbole] ---------- */
  const SORTS = {
    // Livre du conjurateur
    "Fire Bolt": ["bolt", "fire"], "Mage Hand": ["conjure", "force", "✋"], "Magic Missile": ["darts", "force"],
    "Shield": ["ward", "force"], "Grease": ["zone", "grease"], "Misty Step": ["blink", "air"], "Web": ["zone", "web", "🕸"],
    // Répertoire du vagabond
    "Jeer": ["song", "psychic", "!"], "Rally": ["aura", "radiant", "⚑"], "Hold the Line": ["aura", "steel", "🛡"],
    "Cutting Words": ["song", "psychic", "✂"], "Steady Now": ["song", "air"], "Dread": ["song", "shadow", "!"],
    "Rousing Verse": ["heal", "radiant", "♪"],
    // Litanie de l'acolyte
    "Guidance": ["ward", "radiant", "✦"], "Bless": ["aura", "radiant", "✦"], "Bane": ["curse", "shadow"],
    "Twist Fate": ["mind", "radiant", "⟲"], "Healing Word": ["heal", "radiant"], "Cure Wounds": ["heal", "radiant"],
    // Instinct du cœur sauvage
    "Hawk": ["shift", "nature", "🦅"], "Wolf": ["shift", "nature", "🐺"], "Mossbalm": ["heal", "nature"], "Bear": ["shift", "nature", "🐻"],
    // Livre de l'évocateur
    "Ray of Frost": ["ray", "cold"], "Shocking Grasp": ["touch", "lightning"], "Burning Hands": ["zone", "fire"],
    "Thunderwave": ["zone", "thunder"], "Chromatic Orb": ["bolt", "prism"], "Scorching Ray": ["rays", "fire"], "Shatter": ["zone", "thunder"],
    // Livre de l'abjurateur
    "Blade Ward": ["ward", "steel"], "Mending": ["conjure", "force"], "Mage Armor": ["ward", "force"],
    "Absorb Elements": ["ward", "prism"], "Protection from Evil": ["ward", "radiant"], "Aid": ["heal", "radiant"],
    "Arcane Lock": ["conjure", "force", "🔒"],
    // Livre de l'illusionniste
    "Minor Illusion": ["conjure", "prism"], "Disguise Self": ["blink", "prism"], "Silent Image": ["conjure", "prism"],
    "Color Spray": ["zone", "prism"], "Mirror Image": ["ward", "prism"], "Invisibility": ["blink", "shadow"],
    // Livre de l'enchanteur
    "Mind Sliver": ["bolt", "psychic"], "Heroism": ["ward", "radiant"], "Compel": ["mind", "psychic", "!"],
    "Sleep": ["mind", "sleep", "Zz"], "Charm Person": ["mind", "love", "♥"], "Hideous Laughter": ["mind", "psychic", "Ha ha"],
    "Hold Person": ["mind", "steel", "⛓"],
    // Livre du nécromancien
    "Chill Touch": ["bolt", "chill"], "Toll the Dead": ["curse", "necrotic", "🔔"], "Raise Dead": ["shift", "necrotic", "💀"],
    "False Life": ["ward", "necrotic"], "Ray of Sickness": ["ray", "poison"], "Vampiric Touch": ["drain", "necrotic"],
    "Blindness": ["curse", "shadow"],
    // Pacte de l'occultiste
    "Eldritch Blast": ["bolt", "eldritch"], "Enfeeble": ["curse", "necrotic"], "Hellish Rebuke": ["touch", "fire"],
    "Hex": ["curse", "poison", "✶"],
    // Répertoire du héraut
    "Heckle": ["song", "psychic", "!"], "Unbowed": ["aura", "steel"], "Rebuttal": ["song", "psychic", "✂"],
    "Rout": ["aura", "shadow", "!"], "Mending Air": ["heal", "air"],
    // Litanie du vicaire
    "Ill Omen": ["curse", "shadow"], "Providence": ["ward", "radiant", "✦"], "Kneel": ["mind", "radiant", "⬇"],
    "Zeal": ["aura", "fire"], "Restoring Touch": ["heal", "radiant"], "Chorus of Mercy": ["heal", "radiant", "♪"],
    // Instinct du maraudeur
    "Spider": ["shift", "poison", "🕷"], "Panther": ["shift", "nature", "🐆"], "Sapblood": ["heal", "nature"],
    "Aurochs": ["shift", "nature", "🐂"], "Wild Growth": ["heal", "nature"],
    // Pacte du suppliant
    "Hex Bolt": ["bolt", "necrotic"], "Malediction": ["curse", "necrotic"], "Torment": ["curse", "psychic"],
    "Wither": ["ray", "necrotic"], "Eclipse": ["curse", "shadow", "◐"],
    // des pouvoirs d'ennemis
    "Paralyzing Touch": ["touch", "sleep"],
    // un sort qu'on ne connaît pas encore : un trait arcanique
    "*": ["bolt", "force"],
    // les armes (SortsFX.weapon choisit selon le nom, les mots-clés et la distance)
    "w:arrow": ["arrow", "steel"], "w:bolt": ["xbow", "steel"], "w:javelin": ["javelin", "steel"], "w:stone": ["stone", "dust"],
    "w:knife": ["knife", "steel"], "w:sand": ["sand", "dust"], "w:wand": ["bolt", "force"],
    "w:sword": ["strike", "steel", "sword"], "w:axe": ["strike", "steel", "axe"], "w:dagger": ["stab", "steel", "dagger"],
    "w:spear": ["stab", "steel", "spear"], "w:club": ["strike", "dust", "club"], "w:staff": ["strike", "dust", "staff"],
    "w:fist": ["stab", "dust", "fist"], "w:claws": ["strike", "blood", "claws"], "w:bite": ["bite", "blood"], "w:whip": ["whip", "steel"],
    // les noms d'avant (combats déjà en cours)
    "w:slash": ["strike", "steel", "sword"], "w:thrust": ["stab", "steel", "spear"], "w:blunt": ["strike", "dust", "club"],
  };
  // les noms français, par livre (pour l'aperçu)
  const BOOKS = [
    ["Livre du conjurateur", [["Trait de feu", "Fire Bolt"], ["Main de mage", "Mage Hand"], ["Projectile magique", "Magic Missile"], ["Bouclier", "Shield"], ["Graisse", "Grease"], ["Foulée brumeuse", "Misty Step"], ["Toile d'araignée", "Web"]]],
    ["Répertoire du vagabond", [["Raillerie", "Jeer"], ["Ralliement", "Rally"], ["Tenez la ligne", "Hold the Line"], ["Réplique cinglante", "Cutting Words"], ["Du calme", "Steady Now"], ["Effroi", "Dread"], ["Vers exaltant", "Rousing Verse"]]],
    ["Litanie de l'acolyte", [["Assistance", "Guidance"], ["Bénédiction", "Bless"], ["Fléau", "Bane"], ["Altération du destin", "Twist Fate"], ["Mot de guérison", "Healing Word"], ["Soins", "Cure Wounds"]]],
    ["Instinct du cœur sauvage", [["Faucon", "Hawk"], ["Loup", "Wolf"], ["Baume de mousse", "Mossbalm"], ["Ours", "Bear"]]],
    ["Livre de l'évocateur", [["Rayon de givre", "Ray of Frost"], ["Poigne électrique", "Shocking Grasp"], ["Mains brûlantes", "Burning Hands"], ["Vague tonnante", "Thunderwave"], ["Orbe chromatique", "Chromatic Orb"], ["Rayon ardent", "Scorching Ray"], ["Fracassement", "Shatter"]]],
    ["Livre de l'abjurateur", [["Protection contre les lames", "Blade Ward"], ["Réparation", "Mending"], ["Armure de mage", "Mage Armor"], ["Absorption des éléments", "Absorb Elements"], ["Protection contre le mal", "Protection from Evil"], ["Aide", "Aid"], ["Verrou magique", "Arcane Lock"]]],
    ["Livre de l'illusionniste", [["Illusion mineure", "Minor Illusion"], ["Déguisement", "Disguise Self"], ["Image silencieuse", "Silent Image"], ["Couleurs dansantes", "Color Spray"], ["Image miroir", "Mirror Image"], ["Invisibilité", "Invisibility"]]],
    ["Livre de l'enchanteur", [["Éclat psychique", "Mind Sliver"], ["Héroïsme", "Heroism"], ["Injonction", "Compel"], ["Sommeil", "Sleep"], ["Charme-personne", "Charm Person"], ["Fou rire", "Hideous Laughter"], ["Immobilisation de personne", "Hold Person"]]],
    ["Livre du nécromancien", [["Contact glacial", "Chill Touch"], ["Glas", "Toll the Dead"], ["Relever les morts", "Raise Dead"], ["Simulacre de vie", "False Life"], ["Rayon empoisonné", "Ray of Sickness"], ["Caresse du vampire", "Vampiric Touch"], ["Cécité", "Blindness"]]],
    ["Pacte de l'occultiste", [["Décharge occulte", "Eldritch Blast"], ["Affaiblissement", "Enfeeble"], ["Représailles infernales", "Hellish Rebuke"], ["Maléfice", "Hex"]]],
    ["Répertoire du héraut", [["Huées", "Heckle"], ["Insoumis", "Unbowed"], ["Riposte verbale", "Rebuttal"], ["Déroute", "Rout"], ["Air apaisant", "Mending Air"]]],
    ["Litanie du vicaire", [["Mauvais présage", "Ill Omen"], ["Providence", "Providence"], ["À genoux", "Kneel"], ["Ferveur", "Zeal"], ["Toucher réparateur", "Restoring Touch"], ["Chœur de miséricorde", "Chorus of Mercy"]]],
    ["Instinct du maraudeur", [["Araignée", "Spider"], ["Panthère", "Panther"], ["Sang de sève", "Sapblood"], ["Aurochs", "Aurochs"], ["Croissance sauvage", "Wild Growth"]]],
    ["Pouvoirs d'ennemis", [["Contact paralysant", "Paralyzing Touch"], ["Toile", "Web"]]],
    ["Armes à distance", [["Arc (flèche)", "w:arrow"], ["Arbalète (carreau)", "w:bolt"], ["Javelot, pilum, lance", "w:javelin"], ["Fronde (pierre)", "w:stone"], ["Dague ou hachette lancée", "w:knife"], ["Sable de poche", "w:sand"], ["Baguette", "w:wand"]]],
    ["Armes de mêlée", [["Épée, lame", "w:sword"], ["Hache", "w:axe"], ["Dague, épée courte", "w:dagger"], ["Lance, glaive, cornes", "w:spear"], ["Massue, coup", "w:club"], ["Bâton", "w:staff"], ["Poing, empoignade", "w:fist"], ["Fouet", "w:whip"], ["Griffes, serres", "w:claws"], ["Morsure, bec", "w:bite"]]],
    ["Pacte du suppliant", [["Trait maudit", "Hex Bolt"], ["Malédiction", "Malediction"], ["Tourment", "Torment"], ["Flétrissure", "Wither"], ["Éclipse", "Eclipse"]]],
  ];
  const norm = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, "'").toLowerCase().trim();
  const INDEX = new Map();
  for (const en of Object.keys(SORTS)) INDEX.set(norm(en), en);
  for (const [, list] of BOOKS) for (const [fr, en] of list) INDEX.set(norm(fr), en);
  const find = name => INDEX.get(norm(name)) || null;
  // l'effet d'une arme : selon son nom (cartes et ennemis, FR et EN), ses mots-clés et si la cible est loin (far)
  function weapon(name, kw, far) {
    const n = norm(name), k = norm(kw);
    if (/sable|sand/.test(n)) return "w:sand";
    // un arc, une arbalète, une fronde ou une baguette tirent toujours ; une arme de lancer (javelot, dague…) seulement de loin
    const shooter = /portee|range/.test(k) || /\barc\b|bow|fronde|sling|arbalete|crossbow|baguette|wand/.test(n);
    const thrown = /lancer|thrown/.test(k) || /javelot|javelin|pilum/.test(n);
    if (shooter || (far && thrown)) {
      if (/arbalete|crossbow/.test(n)) return "w:bolt";
      if (/\barc\b|bow/.test(n)) return "w:arrow";
      if (/fronde|sling/.test(n)) return "w:stone";
      if (/javelot|javelin|pilum|lance|spear/.test(n)) return "w:javelin";
      if (/baguette|wand/.test(n)) return "w:wand";
      if (/dague|dagger|hache|axe|couteau|knife/.test(n)) return "w:knife";
      return "w:stone";
    }
    if (/morsure|bite|\bbec\b|beak/.test(n)) return "w:bite";
    if (/griffe|claw|laceration|rend|serre|talon/.test(n)) return "w:claws";
    if (/fouet|whip/.test(n)) return "w:whip";
    if (/baton|staff/.test(n)) return "w:staff";
    if (/poing|fist|saisie|grab|empoignade|broyer|crush|chavirer|capsize/.test(n)) return "w:fist";
    if (/massue|club|\bcoup\b|slam|marteau|hammer|masse|mace/.test(n)) return "w:club";
    if (/hache|axe/.test(n)) return "w:axe";
    if (/dague|dagger|epee courte|shortsword|couteau|knife/.test(n)) return "w:dagger";
    if (/lance|spear|glaive|pilum|javelot|javelin|corne|horn|trident/.test(n)) return "w:spear";
    return "w:sword";
  }

  /* ---------- la couche d'effets, au-dessus de la carte (sous les chiffres de dégâts) ---------- */
  let layer = null;
  function lay() {
    if (layer && layer.isConnected) return layer;
    layer = document.createElement("div"); layer.id = "sfxlayer"; document.body.append(layer);
    const st = document.createElement("style"); st.textContent = CSS; document.head.append(st);
    return layer;
  }
  const rnd = (a, b) => a + Math.random() * (b - a);
  // un morceau d'effet : un <i> posé en (x, y), centré, de taille s, qu'une animation fait vivre puis retire
  function bit(cls, x, y, s, pal, extra) {
    const e = document.createElement("i"); e.className = "sfx " + cls;
    e.style.cssText = `left:${x}px;top:${y}px;width:${s}px;height:${s}px;--a:${pal[0]};--b:${pal[1]};--c:${pal[2]};${extra || ""}`;
    lay().append(e); return e;
  }
  function txt(s, x, y, size, pal) {
    const e = document.createElement("b"); e.className = "sfx sfx-t"; e.textContent = s;
    e.style.cssText = `left:${x}px;top:${y}px;font-size:${size}px;--a:${pal[0]};--b:${pal[1]};--c:${pal[2]}`;
    lay().append(e); return e;
  }
  // SLOW : tous les effets durent 30 % de plus (Ced, 2026-12-17) ; les durées écrites plus bas restent celles d'avant
  const SLOW = 1.3;
  function go(e, kf, ms, delay = 0, ease = "ease-out") {
    const a = e.animate(kf, { duration: ms * SLOW, delay: delay * SLOW, easing: ease, fill: "both" });
    a.onfinish = () => e.remove(); return a;
  }
  const C = "translate(-50%,-50%)";
  const tr = (dx, dy, s = 1, rot = 0) => `translate(${dx}px,${dy}px) ${C} scale(${s}) rotate(${rot}deg)`;
  const later = (ms, f) => setTimeout(f, ms * SLOW);
  // une couleur de l'arc-en-ciel pour l'Orbe chromatique, les Couleurs dansantes…
  const tint = pal => pal === PAL.prism ? [pal[0], RAINBOW[Math.floor(Math.random() * RAINBOW.length)], RAINBOW[Math.floor(Math.random() * RAINBOW.length)]] : pal;

  /* ---------- les effets de base ---------- */
  // l'impact : un éclair, une onde et des étincelles
  function impact(p, pal, k = 1) {
    const r = Math.max(18, p.r || 20) * k;
    go(bit("sfx-o", p.x, p.y, r * 2.6, pal), [{ transform: tr(0, 0, .2), opacity: 1 }, { transform: tr(0, 0, 1.5), opacity: 0 }], 420);
    go(bit("sfx-ring", p.x, p.y, r * 1.8, pal), [{ transform: tr(0, 0, .3), opacity: .95 }, { transform: tr(0, 0, 1.9), opacity: 0 }], 560);
    for (let i = 0; i < 10; i++) {
      const a = rnd(0, Math.PI * 2), d = r * rnd(1.1, 2.4), q = tint(pal);
      go(bit("sfx-d", p.x, p.y, rnd(4, 8) * Math.min(1.4, k), q), [{ transform: tr(0, 0), opacity: 1 }, { transform: tr(Math.cos(a) * d, Math.sin(a) * d, .3), opacity: 0 }], rnd(380, 620));
    }
  }
  // un chemin de A à B : droit, courbé (curve en px) ou ondulant (wave en px)
  const path = (A, B, curve = 0, wave = 0) => t => {
    const dx = B.x - A.x, dy = B.y - A.y, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
    const off = Math.sin(Math.PI * t) * curve + Math.sin(t * Math.PI * 4) * wave * Math.sin(Math.PI * t);
    return { x: A.x + dx * t + nx * off, y: A.y + dy * t + ny * off };
  };
  // un projectile qui suit son chemin en laissant une traînée ; done() à l'arrivée
  function fly(A, B, pal, o = {}) {
    const P = path(A, B, o.curve || 0, o.wave || 0), ms = o.ms || Math.min(620, 260 + Math.hypot(B.x - A.x, B.y - A.y) * .45), s = o.size || 20;
    const head = o.glyph ? txt(o.glyph, A.x, A.y, s, pal) : bit("sfx-o", A.x, A.y, s, pal);
    const kf = []; for (let i = 0; i <= 10; i++) { const q = P(i / 10); kf.push({ transform: tr(q.x - A.x, q.y - A.y, 1, o.spin ? i * 36 : 0), opacity: i === 10 ? .3 : 1, offset: i / 10 }); }
    go(head, kf, ms, o.delay || 0, "linear");
    const t0 = performance.now() + (o.delay || 0) * SLOW;
    const step = () => {
      const t = (performance.now() - t0) / (ms * SLOW);
      if (t > 1) return;
      if (t >= 0 && o.trail !== false) { const q = P(t), w = tint(pal); go(bit("sfx-d", q.x + rnd(-2, 2), q.y + rnd(-2, 2), s * rnd(.35, .6), w), [{ transform: tr(0, 0), opacity: .9 }, { transform: tr(rnd(-6, 6), rnd(-6, 6), .2), opacity: 0 }], rnd(260, 420)); }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    if (o.done) later(ms + (o.delay || 0), o.done);
    return ms + (o.delay || 0);
  }
  // une lueur qui se charge dans la main du lanceur
  function charge(A, pal, ms = 260) {
    if (!A) return;
    go(bit("sfx-o", A.x, A.y, (A.r || 20) * 1.6, pal), [{ transform: tr(0, 0, .2), opacity: 0 }, { transform: tr(0, 0, 1), opacity: .9, offset: .6 }, { transform: tr(0, 0, .6), opacity: 0 }], ms);
  }
  // un rayon tendu de A à B
  function beam(A, B, pal, w, ms, delay = 0) {
    const dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy), ang = Math.atan2(dy, dx) * 180 / Math.PI;
    const e = bit("sfx-beam", A.x, A.y, 0, pal, `width:${L}px;height:${w}px;margin-top:${-w / 2}px`);
    go(e, [{ transform: `rotate(${ang}deg) scaleX(0) scaleY(1)`, opacity: 1 }, { transform: `rotate(${ang}deg) scaleX(1) scaleY(1.2)`, opacity: 1, offset: .18 },
      { transform: `rotate(${ang}deg) scaleX(1) scaleY(.8)`, opacity: .7, offset: .35 }, { transform: `rotate(${ang}deg) scaleX(1) scaleY(1.1)`, opacity: 1, offset: .5 },
      { transform: `rotate(${ang}deg) scaleX(1) scaleY(.1)`, opacity: 0 }], ms, delay);
    later(delay + ms * .18, () => impact(B, pal, .8));
  }

  const dir = (A, B) => A ? Math.atan2(B.y - A.y, B.x - A.x) * 180 / Math.PI : -30;
  // un projectile solide (flèche, carreau, javelot, pierre, dague) : il suit une cloche (lift, en px) et pointe dans le sens du vol
  function shot(A, B, o) {
    const d = Math.hypot(B.x - A.x, B.y - A.y), ms = o.ms || Math.min(800, (220 + d * .5) * (o.slow || 1)), lift = Math.min(o.lift, d * .35);
    const P = path(A, B), Q = t => { const q = P(t); return { x: q.x, y: q.y - Math.sin(Math.PI * t) * lift }; };
    const ang = t => { const a = Q(Math.max(0, t - .02)), b = Q(Math.min(1, t + .02)); return Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI; };
    const e = bit(o.cls, A.x, A.y, 0, o.pal || PAL.steel, `width:${o.w}px;height:${o.h}px`), kf = [];
    for (let i = 0; i <= 12; i++) { const t = i / 12, q = Q(t); kf.push({ transform: tr(q.x - A.x, q.y - A.y, 1 + .2 * Math.sin(Math.PI * t) * (lift > 4 ? 1 : 0), o.spin ? i * 75 : ang(t)), opacity: 1, offset: t }); }
    go(e, kf, ms, 60, "linear");
    later(ms + 60, () => {
      impact(B, PAL.dust, o.imp || .5);
      if (o.stick) { const a = ang(.97) * Math.PI / 180, back = o.w * .3; go(bit(o.cls, B.x - Math.cos(a) * back, B.y - Math.sin(a) * back, 0, PAL.steel, `width:${o.w}px;height:${o.h}px`), [{ transform: tr(0, 0, 1, ang(.97)), opacity: 1 }, { transform: tr(0, 0, 1, ang(.97) + 4), opacity: 1, offset: .15 }, { transform: tr(0, 0, 1, ang(.97)), opacity: 1, offset: .7 }, { transform: tr(0, 0, 1, ang(.97)), opacity: 0 }], 900); }
    });
    return ms + 60;
  }

  /* ---------- les petites armes dessinées (SVG, pointe vers le haut, poignée en bas au centre) : [largeur, hauteur, dessin] ---------- */
  const K = 'stroke="#1d1a16" stroke-width="1" stroke-linejoin="round"';
  const ARMS = {
    sword: [14, 52, `<path d="M7 1 L10 8 L10 36 L4 36 L4 8 Z" fill="#e4ebf1" ${K}/><path d="M7 4 L7 35" stroke="#a9b6c2" stroke-width="1.2"/><rect x="0.5" y="35" width="13" height="3.5" rx="1.5" fill="#c9a227" ${K}/><rect x="5" y="38.5" width="4" height="9" fill="#5a3a1c" ${K}/><circle cx="7" cy="49.5" r="2.3" fill="#c9a227" ${K}/>`],
    axe: [26, 50, `<rect x="11.5" y="4" width="4" height="45" rx="1.5" fill="#8a5a2b" ${K}/><path d="M15 6 C22 4 26 10 25 18 C24 24 20 26 15 24 Z" fill="#dfe6ec" ${K}/><path d="M12 9 C8 8 6 11 7 15 L12 15 Z" fill="#b8c3cd" ${K}/>`],
    dagger: [10, 32, `<path d="M5 1 L8 7 L8 20 L2 20 L2 7 Z" fill="#e4ebf1" ${K}/><rect x="0.5" y="19.5" width="9" height="3" rx="1.2" fill="#9aa7b3" ${K}/><rect x="3" y="22.5" width="4" height="8" rx="1" fill="#5a3a1c" ${K}/>`],
    spear: [10, 64, `<rect x="3.5" y="12" width="3" height="51" rx="1" fill="#8a5a2b" ${K}/><path d="M5 0.5 L9 10 L5 14 L1 10 Z" fill="#e4ebf1" ${K}/>`],
    club: [16, 46, `<path d="M5 45 L4 22 C2 14 2 6 8 2 C14 6 14 14 12 22 L11 45 Z" fill="#8a5a2b" ${K}/><circle cx="6" cy="11" r="1.3" fill="#5a3a1c"/><circle cx="10" cy="17" r="1.3" fill="#5a3a1c"/><circle cx="8" cy="7" r="1.1" fill="#5a3a1c"/>`],
    staff: [12, 70, `<rect x="4.5" y="8" width="3" height="61" rx="1.5" fill="#7a5530" ${K}/><circle cx="6" cy="6" r="5" fill="#9fd3ff" ${K}/>`],
    fist: [22, 24, `<path d="M3 10 C3 4 7 2 11 2 L17 2 C20 2 21 5 21 8 L21 15 C21 20 17 23 12 23 L8 23 C5 23 3 20 3 17 Z" fill="#e8b98f" ${K}/><path d="M8 3 L8 10 M13 2.5 L13 10 M17.5 3 L17.5 10" stroke="#a87650" stroke-width="1"/>`],
    claws: [26, 34, `<path d="M4 32 C3 20 2 10 6 2 C7 10 8 20 9 32 Z" fill="#f3efe6" ${K}/><path d="M11 32 C11 20 11 8 14 1 C15 10 15 20 16 32 Z" fill="#f3efe6" ${K}/><path d="M18 32 C19 21 20 11 24 4 C23 12 22 21 23 32 Z" fill="#f3efe6" ${K}/>`],
  };
  // une petite arme posée près de la cible : pivot (px, py) = sa poignée, taille selon le pion
  function arm(kind, px, py, r) {
    const [w, h, d] = ARMS[kind] || ARMS.sword, k = Math.max(.7, Math.min(2, r * 3 / h * (kind === "fist" ? 1.5 : 1)));
    const e = document.createElement("i"); e.className = "sfx sfx-wpn";
    e.style.cssText = `left:${px}px;top:${py}px;width:${w * k}px;height:${h * k}px;margin-left:${-w * k / 2}px;margin-top:${-h * k}px`;
    e.innerHTML = `<svg viewBox="0 0 ${w} ${h}" width="100%" height="100%">${d}</svg>`;
    lay().append(e); return [e, h * k];
  }

  const FX = {
    // un coup de taille : l'arme se lève à côté de la cible, côté attaquant, et s'abat sur elle
    strike(A, B, pal, kind) {
      const r = B.r || 20, ang = dir(A, B), a = ang * Math.PI / 180, side = kind === "claws" ? 1.1 : 1.3;
      const px = B.x - Math.cos(a) * r * side, py = B.y - Math.sin(a) * r * side, base = ang + 90;
      const [e] = arm(kind, px, py, r);
      go(e, [{ transform: `rotate(${base - 95}deg) scale(.7)`, opacity: 0 }, { transform: `rotate(${base - 80}deg) scale(1)`, opacity: 1, offset: .3 },
        { transform: `rotate(${base + 15}deg) scale(1)`, opacity: 1, offset: .55 }, { transform: `rotate(${base + 25}deg) scale(1)`, opacity: 1, offset: .75 }, { transform: `rotate(${base + 30}deg) scale(.9)`, opacity: 0 }], 620, 0, "ease-in");
      later(330, () => { impact(B, pal, .6); if (kind === "claws") FX.touch(null, B, pal); });
      return 330;
    },
    // un coup d'estoc (dague, lance, poing) : l'arme recule puis plonge droit dans la cible
    stab(A, B, pal, kind) {
      const r = B.r || 20, ang = dir(A, B), a = ang * Math.PI / 180, base = ang + 90;
      const [e, H] = arm(kind, B.x, B.y, r), d = H * .75 + r * .4;
      // la poignée part derrière la cible ; translateY négatif = vers la pointe
      go(e, [{ transform: `rotate(${base}deg) translateY(${d + r * .6}px)`, opacity: 0 }, { transform: `rotate(${base}deg) translateY(${d + r * .5}px)`, opacity: 1, offset: .3 },
        { transform: `rotate(${base}deg) translateY(${d - r * .5}px)`, opacity: 1, offset: .5 }, { transform: `rotate(${base}deg) translateY(${d - r * .4}px)`, opacity: 1, offset: .7 },
        { transform: `rotate(${base}deg) translateY(${d + r * .4}px)`, opacity: 0 }], 600, 0, "ease-in");
      later(300, () => impact(B, pal, .55));
      return 300;
    },
    bolt(A, B, pal) { charge(A, pal); return fly(A, B, pal, { size: 22, delay: 120, done: () => impact(B, pal) }); },
    darts(A, B, pal) {
      let end = 0;
      for (let i = 0; i < 3; i++) end = fly(A, B, pal, { size: 13, curve: (i - 1) * 55 + rnd(-10, 10), ms: 420, delay: 120 + i * 110, done: () => impact(B, pal, .6) });
      charge(A, pal); return end;
    },
    ray(A, B, pal) { charge(A, pal, 200); beam(A, B, pal, 12, 760, 120); return 900; },
    rays(A, B, pal) {
      charge(A, pal, 200);
      for (let i = 0; i < 3; i++) beam(A, { x: B.x + rnd(-.5, .5) * (B.r || 20), y: B.y + rnd(-.5, .5) * (B.r || 20), r: B.r }, pal, 7, 520, 100 + i * 170);
      return 1000;
    },
    touch(A, B, pal) {
      const r = B.r || 20;
      charge(A, pal, 220);
      for (let i = 0; i < 3; i++) {
        const e = bit("sfx-slash", B.x + (i - 1) * r * .45, B.y, 0, pal, `width:${r * 2.6}px;height:5px;margin-left:${-r * 1.3}px;margin-top:-2px`);
        go(e, [{ transform: "rotate(-55deg) scaleX(0)", opacity: 1 }, { transform: "rotate(-55deg) scaleX(1)", opacity: 1, offset: .4 }, { transform: "rotate(-55deg) scaleX(1)", opacity: 0 }], 420, 120 + i * 60);
      }
      later(200, () => impact(B, pal, 1.1)); return 700;
    },
    drain(A, B, pal) {
      FX.touch(A, B, pal);
      for (let i = 0; i < 8; i++) fly(B, A, pal, { size: 9, curve: rnd(-60, 60), ms: 520, delay: 480 + i * 70, trail: i % 2 === 0 });
      later(1100, () => FX.heal(null, A, pal, null, true)); return 1600;
    },
    curse(A, B, pal, g) {
      const go2 = () => {
        const r = B.r || 20;
        go(bit("sfx-rune", B.x, B.y, r * 3, pal), [{ transform: tr(0, 0, .3, 0), opacity: 0 }, { transform: tr(0, 0, 1, 90), opacity: 1, offset: .3 }, { transform: tr(0, 0, 1.05, 200), opacity: 0 }], 1400);
        go(bit("sfx-rune2", B.x, B.y, r * 2.2, pal), [{ transform: tr(0, 0, .3, 0), opacity: 0 }, { transform: tr(0, 0, 1, -120), opacity: 1, offset: .3 }, { transform: tr(0, 0, .9, -240), opacity: 0 }], 1400, 80);
        go(bit("sfx-smoke", B.x, B.y, r * 2.4, pal), [{ transform: tr(0, 0, .4), opacity: 0 }, { transform: tr(0, -r * .2, 1.1), opacity: .85, offset: .3 }, { transform: tr(0, -r * .8, 1.4), opacity: 0 }], 1500);
        for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, d = r * 1.5; go(bit("sfx-d", B.x + Math.cos(a) * d, B.y + Math.sin(a) * d, 7, pal), [{ transform: tr(0, 0), opacity: 0 }, { transform: tr(0, 0), opacity: 1, offset: .3 }, { transform: tr(-Math.cos(a) * d, -Math.sin(a) * d, .3), opacity: 0 }], 900, 200 + i * 40); }
        if (g) glyph(B, pal, g, 200);
      };
      if (A && Math.hypot(B.x - A.x, B.y - A.y) > 30) return fly(A, B, pal, { size: 14, wave: 14, ms: 650, delay: 60, done: go2 }) + 1400;
      go2(); return 1400;
    },
    mind(A, B, pal, g) {
      const r = B.r || 20;
      if (A) go(bit("sfx-ring", A.x, A.y, r * 1.4, pal), [{ transform: tr(0, 0, .5), opacity: .9 }, { transform: tr(0, 0, 1.6), opacity: 0 }], 500);
      for (let i = 0; i < 3; i++) go(bit("sfx-ring", B.x, B.y, r * 3, pal), [{ transform: tr(0, 0, 1.3), opacity: 0 }, { transform: tr(0, 0, 1), opacity: .9, offset: .3 }, { transform: tr(0, 0, .15), opacity: 0 }], 700, 150 + i * 170);
      later(650, () => go(bit("sfx-o", B.x, B.y, r * 1.8, pal), [{ transform: tr(0, 0, .2), opacity: 1 }, { transform: tr(0, 0, 1.2), opacity: 0 }], 450));
      if (g) glyph(B, pal, g, 650);
      return 1600;
    },
    song(A, B, pal, g) {
      const notes = ["♪", "♫", "♩", "♬"];
      let end = 0;
      for (let i = 0; i < 4; i++) end = fly(A, B, pal, { glyph: notes[i], size: 24, wave: 16, curve: (i - 1.5) * 18, ms: 700, delay: i * 120, trail: false, done: i === 3 ? () => { impact(B, pal, .6); if (g) glyph(B, pal, g, 0); } : null });
      return end + 900;
    },
    heal(A, B, pal, g, quiet) {
      const run = () => {
        const r = B.r || 20;
        go(bit("sfx-glow", B.x, B.y, r * 3, pal), [{ transform: tr(0, 0, .4), opacity: 0 }, { transform: tr(0, 0, 1), opacity: .85, offset: .3 }, { transform: tr(0, 0, 1.25), opacity: 0 }], 1100);
        for (let i = 0; i < (quiet ? 6 : 12); i++) {
          const x = B.x + rnd(-1, 1) * r * 1.1, y = B.y + rnd(-.2, .8) * r, e = i % 3 ? bit("sfx-d", x, y, rnd(5, 9), pal) : txt("+", x, y, rnd(16, 24), pal);
          go(e, [{ transform: tr(0, 0, .4), opacity: 0 }, { transform: tr(0, -r * .5, 1), opacity: 1, offset: .3 }, { transform: tr(rnd(-6, 6), -r * 2.2, .6), opacity: 0 }], rnd(900, 1300), rnd(0, 400), "ease-in-out");
        }
        if (g) glyph(B, pal, g, 100);
      };
      if (A && Math.hypot(B.x - A.x, B.y - A.y) > 30) return fly(A, B, pal, { size: 14, curve: 30, ms: 500, done: run }) + 1300;
      run(); return 1400;
    },
    ward(A, B, pal, g) {
      const r = B.r || 20;
      if (A && Math.hypot(B.x - A.x, B.y - A.y) > 30) charge(A, pal);
      go(bit("sfx-bubble", B.x, B.y, r * 2.8, pal), [{ transform: tr(0, 0, .5), opacity: 0 }, { transform: tr(0, 0, 1.08), opacity: 1, offset: .25 }, { transform: tr(0, 0, 1), opacity: .9, offset: .5 },
        { transform: tr(0, 0, 1.04), opacity: .9, offset: .7 }, { transform: tr(0, 0, 1.15), opacity: 0 }], 1300);
      for (let i = 0; i < 6; i++) { const a0 = i / 6 * 360; go(bit("sfx-d", B.x, B.y, 7, tint(pal)), [0, .25, .5, .75, 1].map(t => ({ transform: `rotate(${a0 + t * 220}deg) translate(${r * 1.4}px,0) ${C}`, opacity: t === 1 ? 0 : 1 })), 1200, 100, "linear"); }
      if (g) glyph(B, pal, g, 150);
      return 1400;
    },
    aura(A, B, pal, g) {
      const C0 = A || B, r = C0.r || 20;
      go(bit("sfx-glow", C0.x, C0.y, r * 4, pal), [{ transform: tr(0, 0, .3), opacity: 0 }, { transform: tr(0, 0, 1), opacity: .7, offset: .3 }, { transform: tr(0, 0, 1.3), opacity: 0 }], 1300);
      for (let i = 0; i < 3; i++) go(bit("sfx-ring", C0.x, C0.y, r * 2, pal), [{ transform: tr(0, 0, .4), opacity: .95 }, { transform: tr(0, 0, 4.5), opacity: 0 }], 1100, i * 220);
      if (g) glyph(C0, pal, g, 100);
      if (A && B && Math.hypot(B.x - A.x, B.y - A.y) > 30) later(500, () => FX.mind(null, B, pal));
      return 1500;
    },
    blink(A, B, pal) {
      const puff = (p, d) => { const r = p.r || 20; for (let i = 0; i < 9; i++) { const a = rnd(0, Math.PI * 2), q = tint(pal); go(bit("sfx-smoke", p.x, p.y, r * rnd(.9, 1.5), q), [{ transform: tr(0, 0, .3), opacity: .9 }, { transform: tr(Math.cos(a) * r * 1.3, Math.sin(a) * r * 1.3 - r * .3, 1.3), opacity: 0 }], rnd(700, 1000), d); } };
      puff(A || B, 0); if (A && B && Math.hypot(B.x - A.x, B.y - A.y) > 30) puff(B, 350);
      return 1300;
    },
    conjure(A, B, pal, g) {
      const r = B.r || 20;
      if (A && Math.hypot(B.x - A.x, B.y - A.y) > 30) charge(A, pal);
      for (let i = 0; i < 9; i++) { const q = tint(pal); go(bit("sfx-star", B.x + rnd(-1.4, 1.4) * r, B.y + rnd(-1.4, 1.1) * r, rnd(10, 18), q), [{ transform: tr(0, 0, 0, 0), opacity: 0 }, { transform: tr(0, 0, 1, 45), opacity: 1, offset: .5 }, { transform: tr(0, -6, 0, 90), opacity: 0 }], 650, rnd(0, 500)); }
      if (g) glyph(B, pal, g, 200);
      return 1300;
    },
    shift(A, B, pal, g) {
      const p = A || B, r = p.r || 20;
      FX.blink(p, null, pal);
      for (let i = 0; i < 10; i++) { const a0 = i * 36; go(bit("sfx-d", p.x, p.y, 8, pal), [0, .5, 1].map(t => ({ transform: `rotate(${a0 + t * 300}deg) translate(${r * (1.8 - t * 1.2)}px,0) ${C}`, opacity: t === 1 ? 0 : 1 })), 900, 0, "ease-in"); }
      if (g) { const e = txt(g, p.x, p.y, r * 1.6, pal); go(e, [{ transform: tr(0, 0, .2), opacity: 0 }, { transform: tr(0, -r * .3, 1.3), opacity: 1, offset: .35 }, { transform: tr(0, -r * .5, 1), opacity: 1, offset: .7 }, { transform: tr(0, -r * .7, 1.1), opacity: 0 }], 1400, 300); }
      return 1700;
    },
    /* --- les armes à distance : un projectile solide qui monte en cloche, puis reste planté un instant --- */
    arrow(A, B, pal) { return shot(A, B, { cls: "sfx-arrow", w: 30, h: 4, lift: 26, stick: true, imp: .45 }); },
    xbow(A, B, pal) { return shot(A, B, { cls: "sfx-arrow", w: 20, h: 4, lift: 8, ms: 260, stick: true, imp: .5 }); },
    javelin(A, B, pal) { return shot(A, B, { cls: "sfx-spear", w: 46, h: 4, lift: 46, slow: 1.3, stick: true, imp: .6 }); },
    stone(A, B, pal) { return shot(A, B, { cls: "sfx-stone", w: 9, h: 9, lift: 34, spin: true, imp: .5, pal }); },
    knife(A, B, pal) { return shot(A, B, { cls: "sfx-knife", w: 22, h: 6, lift: 18, spin: true, imp: .6 }); },
    sand(A, B, pal) {
      const P = path(A, B);
      for (let i = 0; i < 26; i++) {
        const t0 = rnd(0, .15), d = Math.hypot(B.x - A.x, B.y - A.y), sp = (B.r || 20) * 1.4, q = P(1), dx = rnd(-sp, sp), dy = rnd(-sp, sp);
        go(bit("sfx-d", A.x, A.y, rnd(3, 6), pal), [{ transform: tr(0, 0), opacity: 0 }, { transform: tr((q.x - A.x) * .3, (q.y - A.y) * .3), opacity: 1, offset: .2 }, { transform: tr(q.x - A.x + dx, q.y - A.y + dy, .6), opacity: 0 }], Math.min(700, 300 + d * .4), t0 * 1000);
      }
      later(350, () => go(bit("sfx-smoke", B.x, B.y, (B.r || 20) * 2.4, pal), [{ transform: tr(0, 0, .4), opacity: 0 }, { transform: tr(0, 0, 1), opacity: .7, offset: .3 }, { transform: tr(0, -8, 1.3), opacity: 0 }], 900));
      return 600;
    },
    /* --- les armes de mêlée : un coup sur la cible, orienté depuis l'attaquant --- */
    slash(A, B, pal) {
      const r = B.r || 20, ang = dir(A, B), e = bit("sfx-arc", B.x, B.y, r * 2.8, pal), e2 = bit("sfx-arc in", B.x, B.y, r * 2.4, pal);
      for (const [el, d] of [[e, 0], [e2, 40]]) go(el, [{ transform: tr(0, 0, 1, ang - 150), opacity: 0 }, { transform: tr(0, 0, 1, ang - 60), opacity: 1, offset: .35 }, { transform: tr(0, 0, 1, ang + 30), opacity: 0 }], 300, d, "ease-in");
      later(110, () => impact(B, pal, .55)); return 250;
    },
    thrust(A, B, pal) {
      const r = B.r || 20, ang = dir(A, B), a = ang * Math.PI / 180, L = r * 2.6, x0 = B.x - Math.cos(a) * L * 1.1, y0 = B.y - Math.sin(a) * L * 1.1;
      const e = bit("sfx-blade", x0, y0, 0, pal, `width:${L}px;height:6px;margin-top:-3px`);
      go(e, [{ transform: `rotate(${ang}deg) translateX(${-r}px) scaleX(.5)`, opacity: 0 }, { transform: `rotate(${ang}deg) translateX(${r * .5}px) scaleX(1)`, opacity: 1, offset: .35 },
        { transform: `rotate(${ang}deg) translateX(${r * .4}px) scaleX(1)`, opacity: 1, offset: .55 }, { transform: `rotate(${ang}deg) translateX(${-r}px) scaleX(.6)`, opacity: 0 }], 380, 0, "ease-out");
      later(130, () => impact(B, pal, .5)); return 160;
    },
    blunt(A, B, pal) {
      const r = B.r || 20;
      later(60, () => {
        impact(B, pal, 1);
        go(bit("sfx-ring", B.x, B.y, r * 2, PAL.steel), [{ transform: tr(0, 0, .5), opacity: 1 }, { transform: tr(0, 0, 2.2), opacity: 0 }], 420);
        for (let i = 0; i < 8; i++) { const ang = i * 45 + rnd(-10, 10); go(bit("sfx-blade", B.x, B.y, 0, PAL.steel, `width:${r * .9}px;height:3px;margin-top:-1px`), [{ transform: `rotate(${ang}deg) translateX(${r * .8}px) scaleX(.2)`, opacity: 1 }, { transform: `rotate(${ang}deg) translateX(${r * 1.4}px) scaleX(1)`, opacity: 0 }], 320); }
      });
      return 120;
    },
    whip(A, B, pal) {
      const P = path(A, B, rnd(-1, 1) > 0 ? 40 : -40);
      for (let i = 0; i <= 12; i++) { const q = P(i / 12); go(bit("sfx-d", q.x, q.y, 5, PAL.dust), [{ transform: tr(0, 0, .3), opacity: 0 }, { transform: tr(0, 0, 1), opacity: 1, offset: .3 }, { transform: tr(0, 0, .3), opacity: 0 }], 300, i * 18); }
      later(240, () => FX.slash(A, B, pal)); return 300;
    },
    bite(A, B, pal) {
      const r = B.r || 20, ang = dir(A, B) + 90;
      for (const s of [-1, 1]) {
        const e = bit("sfx-jaw" + (s < 0 ? "" : " lo"), B.x, B.y, r * 2.2, PAL.steel);
        go(e, [{ transform: `${C} rotate(${ang}deg) translateY(${s * r * .9}px)`, opacity: 0 }, { transform: `${C} rotate(${ang}deg) translateY(${s * r * .7}px)`, opacity: 1, offset: .4 }, { transform: `${C} rotate(${ang}deg) translateY(0)`, opacity: 1, offset: .65 }, { transform: `${C} rotate(${ang}deg) translateY(0)`, opacity: 0 }], 420, 0, "ease-in");
      }
      later(270, () => impact(B, pal, .6)); return 280;
    },
    // une zone : le gabarit posé (zone), sinon une sphère autour de la cible
    zone(A, B, pal, g, Z) {
      if (!Z) Z = { shape: "sphere", c: B, o: A || B, R: (B.r || 20) * 2.2 };
      const { c, o, R } = Z;
      if (o) charge(o, pal, 220);
      if (Z.shape === "cone" || Z.shape === "line") {
        const ang = Math.atan2(c.y - o.y, c.x - o.x) * 180 / Math.PI, w = Z.shape === "line" ? Math.max(10, Z.W || R / 6) : R;
        const e = bit(Z.shape === "cone" ? "sfx-cone" : "sfx-beam", o.x, o.y, 0, pal, `width:${R}px;height:${w}px;margin-top:${-w / 2}px`);
        go(e, [{ transform: `rotate(${ang}deg) scaleX(0)`, opacity: 1 }, { transform: `rotate(${ang}deg) scaleX(1)`, opacity: 1, offset: .25 }, { transform: `rotate(${ang}deg) scaleX(1.02)`, opacity: .75, offset: .5 },
          { transform: `rotate(${ang}deg) scaleX(1)`, opacity: .95, offset: .65 }, { transform: `rotate(${ang}deg) scaleX(1.05)`, opacity: 0 }], 1000, 100);
        const a = ang * Math.PI / 180;
        for (let i = 0; i < 18; i++) { const d = R * rnd(.15, 1), s = (Z.shape === "cone" ? d / 2 : w / 2) * rnd(-1, 1), x = o.x + Math.cos(a) * d - Math.sin(a) * s, y = o.y + Math.sin(a) * d + Math.cos(a) * s; go(bit("sfx-d", x, y, rnd(6, 12), tint(pal)), [{ transform: tr(0, 0, .3), opacity: 0 }, { transform: tr(0, 0, 1), opacity: 1, offset: .3 }, { transform: tr(rnd(-8, 8), -rnd(10, 30), .4), opacity: 0 }], rnd(600, 1000), 150 + rnd(0, 400)); }
      } else {
        const sq = Z.shape === "cube", D = sq ? R : R * 2;
        go(bit(sq ? "sfx-area sq" : "sfx-area", c.x, c.y, D, pal), [{ transform: tr(0, 0, .1), opacity: 0 }, { transform: tr(0, 0, 1), opacity: .95, offset: .2 }, { transform: tr(0, 0, 1.02), opacity: .7, offset: .45 },
          { transform: tr(0, 0, 1), opacity: .9, offset: .6 }, { transform: tr(0, 0, 1.06), opacity: 0 }], 1100, 100);
        go(bit(sq ? "sfx-ring sq" : "sfx-ring", c.x, c.y, D, pal), [{ transform: tr(0, 0, .2), opacity: 1 }, { transform: tr(0, 0, 1.15), opacity: 0 }], 650, 100);
        for (let i = 0; i < 22; i++) { const a = rnd(0, Math.PI * 2), d = rnd(0, 1) * (sq ? R / 2 : R); go(bit("sfx-d", c.x + Math.cos(a) * d, c.y + Math.sin(a) * d, rnd(6, 12), tint(pal)), [{ transform: tr(0, 0, .3), opacity: 0 }, { transform: tr(0, 0, 1), opacity: 1, offset: .3 }, { transform: tr(rnd(-8, 8), -rnd(10, 34), .4), opacity: 0 }], rnd(600, 1000), 150 + rnd(0, 450)); }
      }
      if (g) glyph(Z.shape === "cone" || Z.shape === "line" ? o : c, pal, g, 200);
      return 1300;
    },
  };
  // un symbole qui monte au-dessus de la tête de la cible
  function glyph(p, pal, g, delay) {
    const r = p.r || 20, e = txt(g, p.x, p.y - r * 1.1, Math.max(20, r * 1.1), pal);
    go(e, [{ transform: tr(0, 0, .2), opacity: 0 }, { transform: tr(0, -6, 1.3), opacity: 1, offset: .2 }, { transform: tr(0, -10, 1), opacity: 1, offset: .35 }, { transform: tr(0, -r * 1.2, 1), opacity: 0 }], 1500, delay);
  }

  /* ---------- jouer un sort ----------
     from, to : { x, y, r } en pixels d'écran (le lanceur, la cible) ; zone : { shape, c, o, R, W } (le gabarit, en pixels).
     Rend la durée en ms (pour retarder un « Bloqué »). */
  function cast(name, { from, to, zone } = {}) {
    const en = find(name) || (SORTS[name] ? name : null); if (!en) return 0;
    const [kind, col, g] = SORTS[en], pal = PAL[col] || PAL.force, fx = FX[kind];
    const A = from || null, B = to || from || zone?.c; if (!B || !fx) return 0;
    try {
      if (kind === "zone" || zone) return FX.zone(A, B, pal, kind === "zone" ? g : null, zone);
      // le lanceur est caché : pas de projectile, l'effet part de la cible
      if (!A && ["bolt", "darts", "ray", "rays", "song", "arrow", "xbow", "javelin", "stone", "knife", "sand", "whip"].includes(kind)) { impact(B, pal); return 500; }
      return fx(A, B, pal, g);
    } catch (e) { console.warn("sorts-fx", e); return 0; }
  }
  // le temps qu'un sort met à toucher (projectile, rayon) : un « Bloqué » attend jusque-là
  const travel = (name, from, to) => {
    const en = find(name); if (!en || !from || !to) return 0;
    const k = SORTS[en][0], d = Math.hypot(to.x - from.x, to.y - from.y);
    const shotMs = slow => 60 + Math.min(800, (220 + d * .5) * slow);
    return { bolt: 120 + Math.min(620, 260 + d * .45), darts: 600, ray: 250, rays: 250, curse: 700, song: 1050, touch: 250, drain: 250,
      arrow: shotMs(1), xbow: 320, javelin: shotMs(1.3), stone: shotMs(1), knife: shotMs(1), sand: 400, slash: 120, thrust: 130, blunt: 60, whip: 260, bite: 270, strike: 330, stab: 300 }[k] || 0;
  };

  const CSS = `
  #sfxlayer{position:fixed;inset:0;pointer-events:none;z-index:54;overflow:hidden}
  #sfxlayer .sfx{position:absolute;display:block;transform:translate(-50%,-50%);opacity:0;will-change:transform,opacity}
  #sfxlayer .sfx-o{border-radius:50%;background:radial-gradient(circle,var(--a) 0,var(--a) 18%,var(--b) 42%,transparent 70%)}
  #sfxlayer .sfx-d{border-radius:50%;background:var(--a);box-shadow:0 0 6px 2px var(--b)}
  #sfxlayer .sfx-ring{border-radius:50%;border:3px solid var(--b);box-shadow:0 0 10px var(--b),inset 0 0 10px var(--b)}
  #sfxlayer .sfx-ring.sq,#sfxlayer .sfx-area.sq{border-radius:10%}
  #sfxlayer .sfx-glow{border-radius:50%;background:radial-gradient(circle,var(--a) 0,var(--b) 30%,transparent 68%)}
  #sfxlayer .sfx-area{border-radius:50%;background:radial-gradient(circle,var(--a) 0,var(--b) 35%,var(--c) 62%,transparent 72%)}
  #sfxlayer .sfx-area.sq{background:radial-gradient(circle,var(--a) 0,var(--b) 40%,var(--c) 85%,transparent 100%)}
  #sfxlayer .sfx-beam{transform-origin:0 50%;transform:none;border-radius:99px;background:linear-gradient(to bottom,transparent,var(--c) 15%,var(--b) 32%,var(--a) 50%,var(--b) 68%,var(--c) 85%,transparent);box-shadow:0 0 12px var(--b)}
  #sfxlayer .sfx-cone{transform-origin:0 50%;transform:none;clip-path:polygon(0 50%,100% 0,100% 100%);background:linear-gradient(to right,var(--a),var(--b) 35%,var(--c) 80%,transparent)}
  #sfxlayer .sfx-slash{transform-origin:50% 50%;transform:none;border-radius:99px;background:linear-gradient(to right,transparent,var(--a) 40%,var(--b) 70%,transparent);box-shadow:0 0 8px var(--b)}
  #sfxlayer .sfx-rune{border-radius:50%;border:3px dashed var(--b);box-shadow:0 0 14px var(--c),inset 0 0 14px var(--c)}
  #sfxlayer .sfx-rune2{border-radius:50%;border:2px dotted var(--a);box-shadow:0 0 8px var(--b)}
  #sfxlayer .sfx-smoke{border-radius:50%;background:radial-gradient(circle,var(--b) 0,var(--c) 45%,transparent 70%)}
  #sfxlayer .sfx-bubble{border-radius:50%;border:2px solid var(--a);background:radial-gradient(circle,transparent 50%,var(--b) 100%);box-shadow:0 0 16px var(--b)}
  #sfxlayer .sfx-star{background:var(--a);clip-path:polygon(50% 0,62% 38%,100% 50%,62% 62%,50% 100%,38% 62%,0 50%,38% 38%);box-shadow:0 0 6px var(--b)}
  #sfxlayer .sfx-arrow{border-radius:2px;background:linear-gradient(to right,#e9e2cf 0,#e9e2cf 14%,#8a5a2b 14%,#8a5a2b 84%,#dfe6ec 84%);clip-path:polygon(0 0,84% 0,84% -60%,100% 50%,84% 160%,84% 100%,0 100%);box-shadow:0 1px 2px #0008}
  #sfxlayer .sfx-spear{border-radius:2px;background:linear-gradient(to right,#6b4320 0,#9a6a3a 82%,#dfe6ec 82%);clip-path:polygon(0 0,82% 0,82% -80%,100% 50%,82% 180%,82% 100%,0 100%)}
  #sfxlayer .sfx-stone{border-radius:45%;background:radial-gradient(circle at 35% 35%,#d8d2c4,#7a7266 60%,#4a443c);box-shadow:0 1px 3px #0009}
  #sfxlayer .sfx-knife{border-radius:2px;background:linear-gradient(to right,#5a3a1c 0,#5a3a1c 35%,#c9d4de 35%,#ffffff 70%,#c9d4de);clip-path:polygon(0 20%,35% 20%,35% 0,100% 50%,35% 100%,35% 80%,0 80%)}
  #sfxlayer .sfx-arc{border-radius:50%;border:5px solid transparent;border-top-color:var(--a);border-right-color:var(--b);box-shadow:none}
  #sfxlayer .sfx-arc.in{border-width:3px;border-top-color:var(--b);border-right-color:transparent}
  #sfxlayer .sfx-blade{transform-origin:0 50%;transform:none;background:linear-gradient(to right,transparent,var(--b) 40%,var(--a));clip-path:polygon(0 0,85% 0,100% 50%,85% 100%,0 100%)}
  #sfxlayer .sfx-jaw{border-radius:50%;border:5px dotted transparent;border-top-color:var(--a)}
  #sfxlayer .sfx-jaw.lo{border-top-color:transparent;border-bottom-color:var(--a)}
  #sfxlayer .sfx-wpn{transform-origin:50% 100%;transform:none;filter:none}
  #sfxlayer .sfx-wpn svg{display:block;overflow:visible}
  #sfxlayer .sfx-t{width:auto;height:auto;font:900 1em/1 Georgia,"Times New Roman",serif;white-space:nowrap;color:var(--b);-webkit-text-stroke:1px var(--c);text-shadow:0 0 8px var(--b),0 2px 0 var(--c)}`;

  const slowed = f => (...a) => { const r = f(...a); return typeof r === "number" ? r * SLOW : r; };   // les durées rendues suivent SLOW
  window.SortsFX = { find, cast: slowed(cast), travel: slowed(travel), weapon, BOOKS, SORTS };
})();
