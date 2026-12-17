/* ============ Recettes de lieux : une description et les réponses du MJ → une carte construite comme un vrai lieu ============
   Sans Claude, « ✦ Générer » cherchait un élément par mot : « un monastère en ruine dans la forêt » donnait un seul tas de gravats.
   Une recette suit CONCEPTION.md : d'abord le trajet (chemins de 2 cases au moins, deux voies d'approche), puis les bâtiments et
   leurs zones, des ensembles d'objets contre les murs, un espace de combat avec abris, hauteur et danger, la lumière, et les traces de vie.
   Les réponses du questionnaire (BRIEF) changent la recette : Boss, nombre de rencontres, usage (combat, PNJ, commerce, exploration), lumière.
   Les mots de la description ajoutent des variantes : « en ruine », « dans la forêt », « enneigé »…
   Utilise les globales de index.html au moment de l'appel : item, KINDS, T, norm.
   Repère : x d'ouest en est, y du nord au sud, en pieds ; rot 0 = dos au nord, 90 = dos à l'est, 180 = dos au sud, -90 = dos à l'ouest. */
(() => {
  "use strict";
  const has = (d, words) => words.split(" ").some(w => new RegExp("\\b" + w.replace(/_/g, " ")).test(d));

  /* ---------- l'atelier : poser des choses sans qu'elles se chevauchent ---------- */
  function kit(W, H, r, opts) {
    const K = { W, H, r, items: [], boxes: [], ...opts };
    const t = (fr, en) => T(fr, en);
    K.t = t;
    K.pick = a => a[Math.floor(r() * a.length) % a.length];
    K.free = (x, y, w, h, pad = 1) => x >= 0 && y >= 0 && x <= W && y <= H && (K.loose || x - w / 2 >= 0 && y - h / 2 >= 0 && x + w / 2 <= W && y + h / 2 <= H) &&
      !K.boxes.some(b => { const p = b.soft ? pad : Math.max(pad, .2); return Math.abs(b.x - x) < (b.w + w) / 2 + p && Math.abs(b.y - y) < (b.h + h) / 2 + p; });
    // pose un élément ; solid : il réserve sa place (les arbres et le reste ne viendront pas dessus)
    K.add = (kind, x, y, extra = {}, solid = true) => {
      if (!KINDS[kind]) return null;
      const d = KINDS[kind], w = extra.w ?? d.w, h = extra.h ?? d.h, turned = Math.abs(((extra.rot || 0) % 180)) === 90;
      const it = item(kind, +x.toFixed(1), +y.toFixed(1), { fixed: true, ...extra });
      K.items.push(it);
      if (solid) K.boxes.push({ x, y, w: turned ? h : w, h: turned ? w : h });
      return it;
    };
    // une zone réservée sans élément (un chemin, une place à garder libre)
    K.keep = (x0, y0, x1, y1) => K.boxes.push({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: Math.abs(x1 - x0), h: Math.abs(y1 - y0), keep: true });
    // pose seulement si la place est libre
    K.try = (kind, x, y, extra = {}, pad = 1) => {
      const d = KINDS[kind]; if (!d) return null;
      const w = extra.w ?? d.w, h = extra.h ?? d.h, turned = Math.abs(((extra.rot || 0) % 180)) === 90;
      return K.free(x, y, turned ? h : w, turned ? w : h, pad) ? K.add(kind, x, y, extra) : null;
    };
    // cherche une place libre près de (x, y)
    K.near = (kind, x, y, extra = {}, spread = 8, tries = 30) => {
      for (let i = 0; i < tries; i++) { const a = r() * 6.283, d = i === 0 ? 0 : spread * (.3 + r() * .9 + i / tries); const it = K.try(kind, x + Math.cos(a) * d, y + Math.sin(a) * d, extra); if (it) return it; }
      return null;
    };
    // un chemin de terre par points, au moins 10 pi de large
    K.path = (pts, width = 10, label) => {
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[i + 1], len = Math.hypot(bx - ax, by - ay);
        K.items.push(item("road", (ax + bx) / 2, (ay + by) / 2, { fixed: true, w: +(len + width * .6).toFixed(1), h: width, rot: +(Math.atan2(by - ay, bx - ax) * 180 / Math.PI).toFixed(1), label: label || t("Sentier", "Path") }));
        const n = Math.ceil(len / 4); for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, y = ay + (by - ay) * k / n; K.boxes.push({ x, y, w: width - 2, h: width - 2 }); }
      }
    };
    /* une pièce fermée par des murs, avec des ouvertures : gaps = { n: [[centre, largeur]], s, w, e } ; ruin : des pans effondrés */
    K.room = (x0, y0, x1, y1, gaps = {}, o = {}) => {
      const th = o.thick || 2, ruin = o.ruin ?? K.ruin;
      if (o.floor !== false) K.items.push(item("floor", (x0 + x1) / 2, (y0 + y1) / 2, { fixed: true, w: x1 - x0, h: y1 - y0, label: o.floorLabel || t("Dallage", "Flagstones") }));
      const side = (s, a, b, fixed, horiz) => {
        const cuts = (gaps[s] || []).map(([c, l]) => [c - l / 2, c + l / 2]).sort((p, q) => p[0] - q[0]);
        const runs = []; let cur = a;
        for (const [g0, g1] of cuts) { if (g0 > cur) runs.push([cur, g0]); cur = Math.max(cur, g1); }
        if (b > cur) runs.push([cur, b]);
        for (const [u0, u1] of runs) {
          // un pan de mur ; en ruine, découpé en morceaux dont certains sont tombés
          const n = ruin ? Math.max(1, Math.round((u1 - u0) / 10)) : 1;
          for (let k = 0; k < n; k++) {
            const p0 = u0 + (u1 - u0) * k / n, p1 = u0 + (u1 - u0) * (k + 1) / n, c = (p0 + p1) / 2, L = p1 - p0;
            if (L < 1) continue;
            const x = horiz ? c : fixed, y = horiz ? fixed : c, dims = horiz ? { w: L, h: th } : { w: th, h: L };
            const fall = ruin && k > 0 && k < n - 1 ? r() : 1;      // les angles tiennent debout
            if (fall < .18) { const ox = horiz ? 0 : (s === "w" ? 4 : -4), oy = horiz ? (s === "n" ? 4 : -4) : 0; K.add("rubble", x + ox * (r() < .5 ? 1 : -1), y + oy * (r() < .5 ? 1 : -1), { w: Math.min(10, L), h: 6, label: t("Pan de mur écroulé", "Collapsed wall") }, false); }
            else if (fall < .45) { K.add("lowwall", x, y, { ...dims, label: t("Mur effondré", "Broken wall") }); }
            else K.add("wall", x, y, { ...dims, label: o.wallLabel || t("Mur", "Wall") });
          }
        }
      };
      side("n", x0, x1, y0 + th / 2, true); side("s", x0, x1, y1 - th / 2, true);
      side("w", y0 + th, y1 - th, x0 + th / 2, false); side("e", y0 + th, y1 - th, x1 - th / 2, false);
      for (const [s, list] of Object.entries(gaps)) for (const [c] of list) {
        // les ouvertures restent libres de chaque côté
        if (s === "n" || s === "s") { const y = s === "n" ? y0 : y1; K.keep(c - 3, y - 6, c + 3, y + 6); } else { const x = s === "w" ? x0 : x1; K.keep(x - 6, c - 3, x + 6, c + 3); }
      }
      return { x0, y0, x1, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
    };
    // un objet adossé à un mur de la pièce, à la fraction f du mur
    K.wall = (R, s, kind, f, extra = {}) => {
      const d = KINDS[kind]; if (!d) return null; const hh = (extra.h ?? d.h) / 2 + 2.6;
      const at = { n: [R.x0 + (R.x1 - R.x0) * f, R.y0 + hh, 0], s: [R.x0 + (R.x1 - R.x0) * f, R.y1 - hh, 180], w: [R.x0 + hh, R.y0 + (R.y1 - R.y0) * f, -90], e: [R.x1 - hh, R.y0 + (R.y1 - R.y0) * f, 90] }[s];
      return K.try(kind, at[0], at[1], { rot: at[2], ...extra }, .2);
    };
    // une bordure de forêt, plus serrée vers le bord ; les chemins et les places réservées restent ouverts
    K.forest = (depth = 16, kinds = ["tree", "tree", "pine", "pine", "bush"]) => {
      depth = Math.max(depth, Math.min(W, H) * .16);
      for (let y = 3; y < H - 1; y += 5.5) for (let x = 3; x < W - 1; x += 5.5) {
        const edge = Math.min(x, y, W - x, H - y); if (edge > depth) continue;
        const p = edge < depth * .6 ? .9 : .45; if (r() > p) continue;
        const k = K.pick(kinds), s = .75 + r() * .5, d = KINDS[k];
        K.try(k, x + (r() - .5) * 4, y + (r() - .5) * 4, { w: Math.round(d.w * s), h: Math.round(d.h * s), fixed: false }, -3.5) && (K.boxes[K.boxes.length - 1].soft = true);
      }
    };
    // des éléments semés dans un rectangle, chacun là où il y a de la place
    K.sow = (kind, n, x0, y0, x1, y1, extra = {}) => { for (let i = 0; i < n; i++) K.near(kind, x0 + r() * (x1 - x0), y0 + r() * (y1 - y0), extra, 6, 12); };
    // la lumière : rien en plein jour, des torches et des braseros la nuit
    K.lit = (spots, kind = "torch") => { if (K.light === "day") return; for (const [x, y] of spots) K.near(kind, x, y, {}, 3, 10); };
    return K;
  }

  /* ---------- les recettes ---------- */
  const RECIPES = {
    /* Monastère : l'église au nord (nef, piliers, bancs, chœur), le cloître au sud (l'espace de combat, le puits), le dortoir et le
       scriptorium à l'ouest, le cimetière à l'est ; un sentier arrive du sud, un second par l'ouest jusqu'au portail de l'église */
    monastery: {
      words: "monastere abbaye prieure couvent cloitre moines monastery abbey priory convent cloister monks",
      size: [110, 90], ground: "grass",
      name: (o) => o.ruin ? T("Monastère en ruine", "Ruined monastery") : T("Monastère", "Monastery"),
    },
  };

  RECIPES.monastery.build = function (K, B) {
    const { W, H, r, t } = K, m = K.forest ? 15 : 5;
    const gy = Math.max(20, Math.min(28, W * .22));
    // l'église
    const cx0 = m + 2, cx1 = W - m - gy - 4, cy0 = m + 2, cy1 = cy0 + Math.max(28, Math.min(40, H * .36)), mid = (cy0 + cy1) / 2;
    const cl0 = cx0 + (cx1 - cx0) * .38, cl1 = cx1, clY0 = cy1 + 6, clY1 = Math.min(H - m - 4, clY0 + Math.max(30, H * .34));
    const southDoor = (cl0 + cl1) / 2;
    // les chemins d'abord : du sud jusqu'au cloître, de l'ouest jusqu'au portail
    const enterX = southDoor + (r() - .5) * 10;
    K.path([[enterX, H + 2], [enterX, clY1 + 4], [southDoor, clY1 - 2]], 10);
    K.path([[-2, mid + (r() - .5) * 6], [cx0 - 1, mid]], 10, t("Ancien chemin des pèlerins", "Old pilgrims' path"));
    const nave = K.room(cx0, cy0, cx1, cy1, { w: [[mid, 8]], s: [[southDoor, 6]] }, { wallLabel: t("Mur de l'église", "Church wall"), floorLabel: t("Dallage de la nef", "Nave floor") });
    // deux rangées de piliers ; en ruine, certains sont tombés
    const pyA = cy0 + (cy1 - cy0) * .28, pyB = cy0 + (cy1 - cy0) * .72;
    for (let x = cx0 + 11; x < cx1 - 14; x += 11) for (const py of [pyA, pyB]) {
      if (K.ruin && r() < .25) K.add("rubble", x, py, { w: 7, h: 5, label: t("Pilier effondré", "Fallen pillar") }, false);
      else K.add("pillar", x, py);
    }
    // le chœur, à l'est : l'autel sur l'axe ; avec un Boss, une estrade et deux braseros
    const altarX = cx1 - 7;
    if (B.boss === "yes") {
      K.add("throne_dais", altarX - 1, mid, { rot: 90, label: t("Estrade du chœur", "Choir dais") });
      K.add("brazier_stand", altarX - 3, mid - 9, {}); K.add("brazier_stand", altarX - 3, mid + 9, {});
    } else {
      K.add("altar", altarX, mid, { rot: 90 });
      K.add("votive_candles", altarX - 1, mid - 7, { rot: 90 }); K.add("lectern", altarX - 9, mid + 5);
    }
    // les bancs, tournés vers le chœur, de part et d'autre de l'allée ; en ruine, certains renversés
    for (let x = cx0 + 14; x < altarX - 14; x += 6) for (const dy of [-6.5, 6.5]) {
      if (r() < .2) continue;
      if (K.ruin && r() < .25) K.try("brawl_debris", x, mid + dy, { w: 6, h: 5, label: t("Bancs renversés", "Overturned pews") });
      else K.try("pews", x, mid + dy, { rot: 90, w: 9 }, -.5);
    }
    if (K.ruin) {
      K.near("fallen_ceiling", cx0 + (cx1 - cx0) * (.3 + r() * .3), mid + (r() < .5 ? -1 : 1) * 3, { label: t("Voûte écroulée", "Fallen vault") }, 6);
      K.near("light_shaft", cx0 + (cx1 - cx0) * .55, mid, { label: t("Le ciel par le toit crevé", "Sky through the broken roof") }, 8);
      K.near("tree", cx0 + 9, cy0 + 8, { label: t("Arbre poussé dans la nef", "Tree grown in the nave") }, 4);
      K.wall(nave, "n", "cobwebs", .15); K.wall(nave, "s", "cobwebs", .9);
    } else { K.wall(nave, "n", "banners", .5); K.wall(nave, "n", "holy_font", .08); }
    K.lit([[cx0 + 6, mid - 7], [southDoor - 5, cy1 - 4]], "candle_cluster");

    // le cloître : l'espace de combat ; galeries basses tout autour, colonnes, le puits au centre
    const clo = K.room(cl0, clY0, cl1, clY1, { n: [[southDoor, 8]], s: [[southDoor, 10]], w: [[(clY0 + clY1) / 2, 8]] }, { floor: false, ruin: false, wallLabel: t("Galerie du cloître", "Cloister arcade") });
    for (const it of K.items) if (it.kind === "wall" && it.label === t("Galerie du cloître", "Cloister arcade")) { it.kind = "lowwall"; it.tags = [...KINDS.lowwall.tags]; it.label = t("Muret du cloître", "Cloister low wall"); }
    for (const [fx, fy] of [[.2, .22], [.8, .22], [.2, .78], [.8, .78]]) K.add("pillar", cl0 + (cl1 - cl0) * fx, clY0 + (clY1 - clY0) * fy);
    K.add("pit", clo.cx + (r() - .5) * 4, clo.cy + (r() - .5) * 4, { w: 5, h: 5, label: t("Puits", "Well") });
    // une hauteur : le clocher effondré dans un angle, qu'on escalade
    K.near("c_rubble", cl1 - 9, clY0 + 9, { label: t("Clocher effondré", "Collapsed bell tower") }, 3);
    // un abri de chaque côté du puits
    K.near(K.ruin ? "rubble" : "hay", clo.cx - (cl1 - cl0) * .25, clo.cy + 2, {}, 4);
    K.near("crate", clo.cx + (cl1 - cl0) * .22, clo.cy - 3, {}, 4);
    if (B.use === "combat" || B.foes === "2-3" || B.foes === "waves") { K.near("cart", clo.cx + (cl1 - cl0) * .2, clo.cy + 7, { rot: 25, label: t("Charrette abandonnée", "Abandoned cart") }, 5); K.near("barrel", clo.cx - 9, clo.cy - 8, {}, 4); }
    K.lit([[southDoor + 6, clY1 - 4], [cl0 + 5, (clY0 + clY1) / 2 - 6]], "brazier_stand");

    // le dortoir et le scriptorium, à l'ouest du cloître
    const dx1 = cl0 - 5;
    if (dx1 - cx0 > 18) {
      const dorm = K.room(cx0, clY0, dx1, clY1, { e: [[(clY0 + clY1) / 2 - 5, 6]] }, { floorLabel: t("Sol du dortoir", "Dormitory floor"), wallLabel: t("Mur du dortoir", "Dormitory wall") });
      for (const f of [.2, .45, .7]) K.wall(dorm, "s", "straw_pallet", f, { label: t("Paillasse de moine", "Monk's pallet") });
      K.wall(dorm, "w", "bookshelves", .3); K.wall(dorm, "n", "scribe_desk", .35); K.near("book_piles", dorm.x0 + 9, dorm.y0 + 12, {}, 3);
      K.wall(dorm, "n", "woodpile", .8);
      if (B.use === "explore" || B.use === "mix") K.near("trapdoor", dorm.cx, dorm.cy + 2, { label: t("Trappe vers la crypte", "Trapdoor to the crypt") }, 4);
      if (K.ruin) K.near("rat_nest", dorm.x1 - 6, dorm.y1 - 6, {}, 3);
    }

    // le cimetière, à l'est : dalles, une tombe ouverte (un danger), un vieil arbre
    const gx0 = W - m - gy, gx1 = W - m;
    for (let i = 0; i < 4; i++) K.near("grave_slabs", gx0 + gy * (.3 + .4 * (i % 2)), cy0 + 8 + i * 9, {}, 3);
    if (B.foes && B.foes !== "0") K.near("open_grave", gx0 + gy / 2, cy1 + 6, { label: t("Tombe fraîchement ouverte", "Freshly opened grave") }, 5);
    K.near("tree", gx1 - 5, cy1 + 16, { label: t("If du cimetière", "Graveyard yew") }, 5);
    K.near("fence", gx0 - 1, (cy0 + cy1) / 2 + 8, { w: 1, h: 26, label: t("Clôture du cimetière", "Graveyard fence") }, 2);

    // ceux qu'on rencontre : des pèlerins ou un ermite au bord du sentier (PNJ, commerce)
    if (B.use === "talk" || B.use === "shop" || B.use === "mix") {
      const px = enterX + 16, py = H - m - 6;
      K.near("abandoned_camp", px, py, { label: B.use === "shop" ? t("Étal d'un colporteur", "A pedlar's stall") : t("Camp de pèlerins", "Pilgrims' camp") }, 6);
      K.near("fire", px + 7, py - 5, {}, 4); K.near("benches", px - 2, py - 8, {}, 4);
      if (B.use === "shop") K.near("cart", px + 10, py + 2, { label: t("Charrette du colporteur", "Pedlar's cart") }, 5);
    } else if (K.ruin) K.near("abandoned_camp", cl0 + 8, clY1 - 7, { label: t("Restes d'un bivouac", "Remains of a bivouac") }, 4);

    // la forêt autour, qui ferme la carte sauf par les deux chemins ; quelques arbres jusque dans les ruines
    if (K.forest) { K.forest(m + 2); K.sow("bush", 3, cx0, clY1 - 4, W - m, H - m); if (K.ruin) K.sow("bush", 2, cl0, clY0, cl1, clY1); }
    else K.sow("tree", 4, 2, 2, W - 2, H - 2);
  };

  /* Taverne : la salle commune autour d'un foyer, le comptoir avec la réserve derrière, la cuisine, un coin de jeu ;
     la porte au sud, une porte de cour à l'est */
  RECIPES.tavern = {
    words: "taverne auberge relais estaminet cabaret tavern inn alehouse pub",
    size: [60, 45], ground: "wood", interior: true,
    name: () => T("Taverne", "Tavern"),
    build(K, B) {
      const { W, H, r, t } = K;
      const hall = K.room(1, 1, W - 1, H - 1, { s: [[W * .4, 6]], e: [[H * .75, 5]] }, { floorLabel: t("Plancher", "Floorboards"), wallLabel: t("Mur", "Wall") });
      K.keep(W * .4 - 4, H - 14, W * .4 + 4, H);                         // l'entrée reste libre
      // le comptoir, au nord-est, la réserve derrière
      const bx = W * .72;
      K.add("bar_counter", bx, 13, { label: t("Comptoir", "Bar") });
      K.add("bar_stools", bx, 17, {}, false);
      K.wall(hall, "n", "kegs_rack", .62); K.wall(hall, "n", "bottle_shelf", .8);
      // la cuisine, à l'est, derrière une cloison
      K.add("wall", W - 16, 26, { w: 2, h: 12, label: t("Cloison", "Partition") });
      K.wall(hall, "e", "kitchen_table", .55); K.near("cauldron_hook", W - 8, H * .45, {}, 3);
      // le foyer à l'ouest, avec bancs et bûches : là où l'on parle
      K.wall(hall, "w", "fireplace", .45); K.wall(hall, "w", "woodpile", .75);
      K.near("benches", 13, H * .45 - 6, {}, 2); K.near("benches", 13, H * .45 + 6, {}, 2);
      // des tables rondes, les allées libres entre la porte, le comptoir et le foyer
      for (const [fx, fy] of [[.3, .28], [.48, .5], [.28, .7], [.6, .72]]) K.near("round_table", W * fx, H * fy, {}, 4);
      if (B.use === "combat" || B.boss === "yes") K.near("gambling_table", W * .5, H * .3, {}, 4);
      if (B.use === "talk" || B.use === "mix") K.near("music_stage", W * .5, 9, { label: t("Estrade du barde", "Bard's stage") }, 4);
      K.wall(hall, "s", "notice_board", .15);
      K.wall(hall, "n", "trapdoor", .3, { label: t("Trappe de la cave", "Cellar trapdoor") });
      if (B.use === "combat" || B.foes === "2-3") K.near("brawl_debris", W * .42, H * .52, { label: t("Reste d'une bagarre", "Aftermath of a brawl") }, 6);
      K.lit([[W * .5, H * .5]], "candle_cluster");
    },
  };

  /* Village : une place avec un puits, des maisons face à la route, des jardins et des tas de bois derrière, la forge en bordure */
  RECIPES.village = {
    words: "village hameau bourg place_du_village marche bourgade hamlet town market square",
    size: [140, 100], ground: "grass",
    name: () => T("Village", "Village"),
    build(K, B) {
      const { W, H, r, t } = K, m = K.forest ? 10 : 2;
      const sx = W / 2 + (r() - .5) * 10, sy = H / 2 + (r() - .5) * 8;
      K.path([[-2, sy + 4], [W + 2, sy - 4]], 12, t("Grand-rue", "High street"));
      K.path([[sx, sy], [sx + (r() - .5) * 20, -2]], 10);
      K.items.push(item("floor", sx, sy, { fixed: true, w: 34, h: 26, label: t("Place", "Square") })); K.keep(sx - 15, sy - 11, sx + 15, sy + 11);
      K.add("pit", sx, sy, { w: 5, h: 5, label: t("Puits", "Well") });
      // les maisons, face à la rue, de part et d'autre
      const kinds = ["halftimber", "hut", "townhouse", "farmhouse", "building", "shop"];
      for (const side of [-1, 1]) for (let x = m + 16; x < W - m - 12; x += 26 + r() * 6) {
        if (Math.abs(x - sx) < 22) continue;
        const k = K.pick(kinds), d = KINDS[k], y = sy + side * (12 + d.h / 2 + 4);
        const h = K.try(k, x, y, { rot: side < 0 ? 0 : 180 }, 2);
        if (h) { K.near(K.pick(["woodpile", "hay", "barrel", "fence"]), x + (r() - .5) * 10, y + side * (d.h / 2 + 5), {}, 4); }
      }
      K.near("forge", W - m - 16, sy - 26, { label: t("Forge", "Smithy") }, 6); K.near("fire", W - m - 16, sy - 12, {}, 4); K.near("barrel", W - m - 8, sy - 12, {}, 4);
      // le marché : des étals autour de la place, face au passage
      for (const [dx, dy] of [[-12, -9], [12, -9], [-12, 9], [12, 9]]) K.try("table", sx + dx, sy + dy, { label: t("Étal", "Stall"), w: 7, h: 4 });
      if (B.use === "shop" || B.use === "mix") { K.near("cart", sx + 20, sy + 3, {}, 4); K.near("crate", sx - 20, sy - 2, {}, 4); }
      if (B.boss === "yes" || B.use === "combat") { K.near("cart", sx - 8, sy + 4, { rot: 70, label: t("Charrette renversée", "Overturned cart") }, 3); K.near("hay", sx + 9, sy - 4, {}, 3); }
      K.wall({ x0: sx - 17, y0: sy - 13, x1: sx + 17, y1: sy + 13 }, "n", "notice_board", .5);
      K.lit([[sx - 15, sy - 10], [sx + 15, sy + 10]]);
      if (K.forest) K.forest(m + 2); else K.sow("tree", 6, 2, 2, W - 2, H - 2);
    },
  };

  /* Campement : une clairière, le feu au centre, les tentes en arc, les réserves derrière, des guetteurs aux deux entrées */
  RECIPES.camp = {
    words: "camp campement bivouac clairiere repaire camp encampment bivouac clearing hideout",
    size: [80, 60], ground: "grass",
    name: () => T("Campement", "Camp"),
    build(K, B) {
      const { W, H, r, t } = K, cx = W / 2, cy = H / 2;
      K.path([[-2, cy + 8], [cx - 10, cy + 4]], 10); K.path([[cx + 10, cy - 2], [W + 2, cy - 10]], 10);
      K.add("fire", cx, cy, { label: t("Feu de camp", "Campfire") }); K.keep(cx - 6, cy - 6, cx + 6, cy + 6);
      for (let i = 0; i < 5; i++) { const a = Math.PI * (1.1 + i * .2), d = 17; K.near("tent", cx + Math.cos(a) * d * 1.3, cy + Math.sin(a) * d, {}, 3); }
      K.near("log", cx - 6, cy + 7, {}, 2); K.near("log", cx + 7, cy + 6, { rot: 30 }, 2);
      K.near("crate", cx + 16, cy + 12, {}, 4); K.near("barrel", cx + 20, cy + 9, {}, 4); K.near("weapon_rack", cx - 18, cy + 14, {}, 4);
      if (B.boss === "yes") K.near("throne_dais", cx, cy - 20, { label: t("Siège du chef", "Chief's seat") }, 3);
      K.near("bigrock", cx + 20, cy - 12, {}, 6);                           // une hauteur
      K.lit([[10, cy + 4], [W - 10, cy - 8]]);
      if (K.forest !== false) K.forest(14);
    },
  };

  /* Grotte : une entrée au sud, un couloir qui tourne, une grande salle avec colonnes, un bassin, un gouffre */
  RECIPES.cave = {
    words: "grotte caverne antre souterrain mine cave cavern lair underground",
    size: [80, 70], ground: "stone", interior: true,
    name: () => T("Grotte", "Cave"),
    build(K, B) {
      const { W, H, r, t } = K, hx = W * .55, hy = H * .4;
      const wall = { fixed: true, label: t("Paroi", "Cave wall"), tags: ["blocks", "full"] };
      // le vide d'abord : l'entrée, le couloir, la salle
      K.keep(W * .3 - 5, H * .62, W * .3 + 5, H); K.keep(W * .3 - 5, hy + 4, hx, H * .66); K.keep(hx - 17, hy - 12, hx + 17, hy + 12);
      K.add("cave_mouth", W * .3, H - 3, { label: t("Entrée de la grotte", "Cave mouth") }, false);
      // la roche remplit tout le reste, jusqu'au bord
      K.loose = true;
      for (let y = 4; y < H; y += 8) for (let x = 4; x < W; x += 8) K.try("bigrock", x + (r() - .5) * 3, y + (r() - .5) * 3, { ...wall, w: 11 + (r() * 4 | 0), h: 10 + (r() * 4 | 0) }, -6) && (K.boxes[K.boxes.length - 1].soft = true);
      K.loose = false; K.boxes = K.boxes.filter(b => !b.keep);         // la salle est creusée : on peut la meubler
      for (const [dx, dy] of [[-8, -5], [7, 4], [-2, 8]]) K.near(K.pick(["rock_column", "stalagmites"]), hx + dx, hy + dy, {}, 3);
      K.near("cave_pool", hx + 12, hy - 8, {}, 4);
      if (B.foes && B.foes !== "0") K.near("chasm", hx - 12, hy + 6, {}, 4);
      if (B.boss === "yes") K.near("bone_nest", hx + 4, hy - 10, { label: t("Antre du Boss", "Boss's lair") }, 4);
      K.near("glow_mushrooms", W * .3 + 3, H * .7, {}, 3); K.near("scree", hx - 14, hy - 8, {}, 3);
      if (B.use === "explore" || B.use === "mix") K.near("narrow_crack", hx + 18, hy + 4, { label: t("Faille étroite", "Narrow crack") }, 4);
      K.lit([[W * .3, H * .75], [hx, hy]], "brazier_stand");
    },
  };

  /* Crypte : un escalier qui descend, une galerie de niches, la salle du tombeau, une chapelle latérale */
  RECIPES.crypt = {
    words: "crypte catacombe catacombes tombeau caveau ossuaire necropole sepulture crypt catacomb tomb vault ossuary barrow",
    size: [70, 55], ground: "flaggrey", interior: true,
    name: () => T("Crypte", "Crypt"),
    build(K, B) {
      const { W, H, r, t } = K;
      const gal = K.room(2, H * .35, W * .5, H * .65, { e: [[H * .5, 8]], w: [[H * .5, 6]] }, { floor: false, wallLabel: t("Mur de la galerie", "Gallery wall") });
      K.add("stairs", 7, H * .5, { rot: 90, label: t("Escalier vers la surface", "Stairs to the surface") }, false);
      for (const f of [.3, .55, .8]) { K.wall(gal, "n", "wall_niches", f); K.wall(gal, "s", "wall_niches", f); }
      const tomb = K.room(W * .5 + 2, 3, W - 3, H - 3, { w: [[H * .5, 8]] }, { floor: false, wallLabel: t("Mur du tombeau", "Tomb wall") });
      K.add(B.boss === "yes" ? "open_sarcophagus" : "effigy_tomb", tomb.cx + 4, tomb.cy, { rot: 90 });
      for (const [dx, dy] of [[-9, -10], [-9, 10], [9, -10], [9, 10]]) K.add("pillar", tomb.cx + dx, tomb.cy + dy);
      K.wall(tomb, "e", "funeral_urns", .2); K.wall(tomb, "e", "grave_goods", .8); K.wall(tomb, "n", "coffin_bier", .3); K.wall(tomb, "s", "sarcophagus", .6, { rot: 90 });
      K.near("cobwebs", tomb.x1 - 5, tomb.y0 + 5, {}, 2); K.near("ossuary", gal.x0 + 18, gal.cy, {}, 3);
      if (B.use === "explore" || B.use === "mix") K.wall(tomb, "n", "sarcophagus_door", .75, { label: t("Passage secret", "Secret passage") });
      K.lit([[gal.cx, gal.cy], [tomb.cx - 8, tomb.cy]], "candle_cluster");
    },
  };

  /* ---------- choisir et construire ---------- */
  function match(desc) {
    const d = " " + norm(desc).replace(/[^a-z0-9 ]/g, " ") + " ";
    for (const [k, R] of Object.entries(RECIPES)) if (has(d, R.words)) return k;
    return null;
  }
  // w, h : la taille demandée (null : celle de la recette) ; brief : les réponses du questionnaire
  function build(key, desc, w, h, brief, seed) {
    const R = RECIPES[key], d = " " + norm(desc).replace(/[^a-z0-9 ]/g, " ") + " ";
    const W = w || R.size[0], H = h || R.size[1];
    const o = {
      ruin: has(d, "ruine ruines abandonne effondre delabre ruin ruined abandoned derelict"),
      forest: has(d, "foret bois sylve forest wood woods woodland") || (key === "camp" ? true : R.interior ? false : null),
      light: brief.light || "day", snow: has(d, "neige enneige hiver snow winter"),
    };
    const K = kit(W, H, rng(seed), o);
    if (K.forest === null) K.forest = false;
    R.build(K, brief || {});
    return { name: R.name(o), w: W, h: H, ground: o.snow && !R.interior ? "snow" : R.ground, items: K.items };
  }
  window.RECETTES = { match, build, keys: Object.keys(RECIPES) };
})();
