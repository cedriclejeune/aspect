/* ============ Interior props: taverns, dungeons, caves, crypts, palaces, temples, mage towers, cellars and sewers ============
   One entry per prop: its names, footprint, rule tags, real height and a low-poly model (3D level 1).
   The same model draws the prop in 3D (models.js, with a three.js kit) and on the flat map (plan(): seen from above,
   each part a flat shape, the higher parts over the lower ones), so the two always agree.
   Model space as in models.js: origin at the footprint's centre on the ground; x along the width w, z along the depth h,
   y up; sizes in feet, heights already at diorama scale (real feet × 0.6). Kit calls:
     box(sx, sy, sz, x, y, z, col, ry, rx, rz)      y = the box's centre
     cyl(d, len, x, y, z, col, rx, ry, rz, n, dz)    y = centre; lying down with rx or rz = ±π/2
     cone(d, len, x, y, z, col, n, ry)              y = centre
     rod(ax, ay, az, bx, by, bz, t, col, n)         a round bar from a to b
     rock(i, sx, sy, sz, x, y, z, col, ry)          a faceted stone sitting on y, about sy × .6 tall
     blob(i, sx, sy, sz, x, y, z, col, ry)          a lumpy ball centred on y
     ball(d, x, y, z, col)                           a smooth ball centred on y
   o.G is a second kit that glows at night (flames, crystals, runes); o.spots takes pools of light on the ground. */
(() => {
  "use strict";
  const C = {
    wood: ["#6e5232", "#7d5f3b", "#5f4529", "#86663f"], dark: "#3a2a1c", plank: "#9a7a4e", oak: "#5a3f24",
    iron: "#3b3936", rust: "#7a4a2a", brass: "#b08a3e", gold: "#c9a23e", silver: "#b8b8b0",
    stone: ["#8f897c", "#9b9588", "#847e72", "#a39d90", "#7a7468"], dstone: "#6d675c", marble: "#e2dbcd", brick: "#9a5a44",
    straw: ["#d8c07a", "#cdb46a", "#e2cd8a"], cloth: "#8c3b2e", blue: "#3e5a7a", green: "#4f6b45", purple: "#5e3f6e", linen: "#e8dfc6",
    bone: "#e6dcc4", parch: "#e9dcb5", wax: "#efe6d2", flame: "#f0a040", glow: "#ffc56e", ember: "#c2401a",
    water: "#4f7f95", sewage: "#6a6a3e", slime: "#8aa03e", moss: "#6e7f4c", leaf: ["#6f8a55", "#5f7a48", "#7f9a5e"], bark: "#5a4128",
    rope: "#b9a27a", fur: "#8a6a4a", black: "#1e1a17", hole: "#120d0a", meat: "#9a4a3a", bread: "#b9864a", glass: "#8fb8b8",
    crystal: "#9fd8e8", fungus: "#8fe0c0", arcane: "#b48cff", fel: "#6fe08a", blood: "#6e1c16", earth: "#6b5236", fabric: "#c8b48a",
  };
  const pick = (a, r) => Array.isArray(a) ? a[Math.floor(r() * a.length) % a.length] : a;
  const PI = Math.PI, H2 = PI / 2;

  /* ---------- small parts used by many props ---------- */
  const legs = (K, w, h, y, t, col, ins = .4) => { for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box(t, y, t, sx * (w / 2 - ins), y / 2, sz * (h / 2 - ins), col); };
  const table = (K, w, h, y, col = C.wood[1], leg = C.wood[2]) => { K.box(w, .3, h, 0, y - .15, 0, col); legs(K, w, h, y - .3, .35, leg); };
  const cylUp = (K, d, len, x, y0, z, col, n = 10) => K.cyl(d, len, x, y0 + len / 2, z, col, 0, 0, 0, n);
  const flame = (K, o, x, y, z, s = 1, col = C.flame, light = 1) => {          // a flame standing on y; glows at night
    K.cone(.5 * s, 1 * s, x, y + .5 * s, z, col, 6);
    o.G.cone(.7 * s, 1.3 * s, x, y + .6 * s, z, col === C.flame ? C.glow : col, 6);
    if (light) o.spots.push([x, z, 9 * s * light, 9 * s * light]);
  };
  const candle = (K, o, x, y0, z, s = 1, light = 0) => { cylUp(K, .28 * s, .8 * s, x, y0, z, C.wax, 6); flame(K, o, x, y0 + .8 * s, z, .35 * s, C.flame, light); };
  const bars = (K, len, y0, y1, z, n, col = C.iron, t = .16) => { for (let i = 0; i <= n; i++) K.rod(-len / 2 + i * len / n, y0, z, -len / 2 + i * len / n, y1, z, t, col, 5); };
  const skull = (K, x, y, z, s = 1) => { K.blob(1, .55 * s, .5 * s, .6 * s, x, y + .25 * s, z, C.bone); K.box(.4 * s, .14 * s, .1 * s, x, y + .25 * s, z + .28 * s, C.black); };
  const bone = (K, r, x, y, z, s = 1) => { const a = r() * 6.28, l = (.7 + r() * .6) * s; K.rod(x - Math.cos(a) * l / 2, y + .08, z - Math.sin(a) * l / 2, x + Math.cos(a) * l / 2, y + .08, z + Math.sin(a) * l / 2, .14 * s, C.bone, 4); };
  const books = (K, r, x0, x1, y0, z, d, hmax, ry = 0) => {                  // a row of spines from x0 to x1, standing on y0
    const cols = ["#7a2a22", "#3e5a7a", "#4f6b45", "#6e5232", "#5e3f6e", "#a07a3a", "#2e2a28"];
    for (let x = x0; x < x1 - .15;) { const t = .18 + r() * .2, hh = hmax * (.65 + r() * .35); K.box(t, hh, d, x + t / 2, y0 + hh / 2, z, pick(cols, r), ry); x += t + .02; }
  };
  const shelves = (K, w, d, H, n, col = C.wood[2]) => {                       // an open shelf unit, its back on -z; returns the shelf heights
    for (const sx of [-1, 1]) K.box(.3, H, d, sx * (w / 2 - .15), H / 2, 0, col);
    K.box(w, H, .15, 0, H / 2, -d / 2 + .08, C.wood[0]);
    const ys = []; for (let i = 0; i <= n; i++) { const y = .3 + i * (H - .5) / n; K.box(w - .3, .16, d, 0, y, 0, col); ys.push(y + .08); }
    return ys.slice(0, n);
  };
  const jar = (K, x, y0, z, d, h, col) => { cylUp(K, d, h, x, y0, z, col, 8); cylUp(K, d * .55, h * .18, x, y0 + h, z, col, 8); };
  const bottle = (K, x, y0, z, s, col) => { cylUp(K, .32 * s, .7 * s, x, y0, z, col, 6); cylUp(K, .12 * s, .3 * s, x, y0 + .7 * s, z, col, 5); };
  const mug = (K, x, y0, z) => cylUp(K, .42, .5, x, y0, z, "#8a6a44", 7);
  const chest = (K, w, h, H, x = 0, z = 0, col = C.wood[1], ry = 0) => {
    K.box(w, H * .62, h, x, H * .31, z, col, ry); K.box(w + .06, H * .38, h + .06, x, H * .81, z, C.wood[3], ry);
    for (const t of [-.3, .3]) K.box(.16, H + .04, h + .1, x + t * w * Math.cos(ry), H / 2, z - t * w * Math.sin(ry), C.iron, ry);
    K.box(.3, .35, .1, x + Math.sin(ry) * (h / 2 + .05), H * .62, z + Math.cos(ry) * (h / 2 + .05), C.brass, ry);
  };
  const sack = (K, r, x, y0, z, s = 1) => { K.blob(Math.floor(r() * 4), 1.5 * s, 1.3 * s, 1.2 * s, x, y0 + .6 * s, z, pick(["#c8b48a", "#b8a47a", "#d4c098"], r), r() * 6); K.cyl(.4 * s, .3 * s, x, y0 + 1.25 * s, z, "#b39d70", 0, 0, 0, 6); };
  const chair = (K, x, z, ry, col = C.wood[2]) => {
    const c = Math.cos(ry), s = Math.sin(ry), at = (ox, oz) => [x + ox * c + oz * s, z - ox * s + oz * c];
    K.box(1.4, .18, 1.4, x, 1.1, z, col, ry); for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const [px, pz] = at(sx * .55, sz * .55); K.box(.16, 1.05, .16, px, .52, pz, col, ry); }
    const [bx, bz] = at(0, -.62); K.box(1.4, 1.4, .16, bx, 1.85, bz, col, ry);
  };
  const stool = (K, x, z, y = 1.3, col = C.wood[2]) => { K.cyl(1.1, .16, x, y, z, col, 0, 0, 0, 8); for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2; K.rod(x + Math.cos(a) * .35, y, z + Math.sin(a) * .35, x + Math.cos(a) * .5, 0, z + Math.sin(a) * .5, .12, col, 4); } };
  const wallStub = (K, r, w, d, H, col) => { const rows = Math.max(2, Math.round(H / 1.1)); for (let j = 0; j < rows; j++) K.box(w, H / rows - .05, d, 0, (j + .5) * H / rows, 0, col || pick(C.stone, r)); };
  const coins = (K, r, x, z, rad, n, y0 = 0) => { for (let i = 0; i < n; i++) { const a = r() * 6.28, d = r() * rad; K.cyl(.32, .06, x + Math.cos(a) * d, y0 + .03 + (i % 3) * .06, z + Math.sin(a) * d, C.gold, 0, 0, 0, 6); } };
  const puddle = (K, r, w, h, col, n = 3) => { for (let i = 0; i < n; i++) { const sx = w * (.35 + r() * .35), sz = h * (.35 + r() * .35); K.cyl(sx, .06, (r() - .5) * (w - sx), .03, (r() - .5) * (h - sz), col, 0, r() * 6, 0, 12, sz); } };
  const ring = (K, d, t, y, col, n = 14, x = 0, z = 0) => { for (let i = 0; i < n; i++) { const a = i / n * PI * 2, b = (i + 1) / n * PI * 2; K.rod(x + Math.cos(a) * d / 2, y, z + Math.sin(a) * d / 2, x + Math.cos(b) * d / 2, y, z + Math.sin(b) * d / 2, t, col, 4); } };

  /* ---------- doors and openings: a frame in a short piece of wall, and what closes it ---------- */
  // f: frame "stone" | "wood" | "rock" | "none"; leaf: "planks" | "studded" | "iron" | "bars" | "stone" | "bronze" | "gilded" | "glass" | "none";
  // open: how far the leaf swings (0 shut, 1 wide); arch: a round head; dbl: two leaves; wall: wall either side (ft of wall)
  function doorway(K, o, { w, h, H, r }, s) {
    const d = Math.max(h, 1.2), ow = s.ow ?? Math.min(w - (s.wall ?? 0) * 2, w * .62), oh = s.oh ?? H * (s.arch ? .62 : .8), side = (w - ow) / 2, fcol = s.fcol || (s.f === "wood" ? C.wood[2] : s.f === "rock" ? C.stone[2] : C.stone[1]);
    if (s.f !== "none") {
      for (const sx of [-1, 1]) if (side > .2) K.box(side, H, d, sx * (ow / 2 + side / 2), H / 2, 0, fcol);
      for (const sx of [-1, 1]) K.box(.5, oh, d + .2, sx * (ow / 2 + .1), oh / 2, 0, s.f === "wood" ? C.wood[2] : C.stone[3]);
      K.overhead = 1;                                                           // the lintel and the arch: left off the flat map, so the gap shows
      K.box(w, H - oh, d, 0, oh + (H - oh) / 2, 0, fcol);
      if (s.arch) { const ah = Math.max(.3, Math.min(ow * .45, H - oh - .5)); for (let i = 1; i < 6; i++) { const a = i / 6 * PI; K.box(.6, .6, d + .22, Math.cos(a) * ow / 2, oh + Math.sin(a) * ah, 0, s.f === "wood" ? C.wood[2] : C.stone[3], 0, 0, a - H2); } }
      K.box(ow + .9, .45, d + .24, 0, oh + .2, 0, s.f === "wood" ? C.wood[2] : C.stone[3]);
      K.overhead = 0;
    }
    const leaf = (lw, hx) => {                                            // one leaf hinged at hx, swinging toward +z
      const dir = hx < 0 ? 1 : -1, ang = (s.open || 0) * 1.3, px = hx + dir * Math.cos(ang) * lw / 2, pz = Math.sin(ang) * lw / 2, ry = -dir * ang;
      const lh = oh - .1, col = { planks: C.wood[1], studded: C.oak, iron: "#4a4844", bars: C.iron, stone: C.stone[1], bronze: "#8c6a3a", gilded: "#e8e0cc", glass: C.glass }[s.leaf] || C.wood[1];
      if (s.leaf === "bars") { const n = Math.max(3, Math.round(lw / .7)); for (let i = 0; i <= n; i++) { const t = -lw / 2 + i * lw / n; K.rod(px + Math.cos(ry) * t, .1, pz - Math.sin(ry) * t, px + Math.cos(ry) * t, lh, pz - Math.sin(ry) * t, .14, C.iron, 5); } for (const y of [.25, lh / 2, lh - .1]) K.box(lw, .16, .16, px, y, pz, C.iron, ry); return; }
      K.box(lw - .05, lh, .3, px, lh / 2, pz, col, ry);
      if (s.leaf === "planks" || s.leaf === "studded") for (const y of [lh * .22, lh * .75]) K.box(lw - .1, .2, .38, px, y, pz, s.leaf === "studded" ? C.iron : C.wood[2], ry);
      if (s.leaf === "gilded") { K.box(lw * .7, lh * .35, .36, px, lh * .7, pz, C.gold, ry); K.box(lw * .7, lh * .35, .36, px, lh * .28, pz, C.gold, ry); }
      if (s.leaf === "bronze") for (const y of [lh * .3, lh * .7]) K.box(lw * .8, .25, .38, px, y, pz, "#b8925a", ry);
      if (s.leaf === "glass") for (let i = 1; i < 4; i++) K.box(lw - .1, .08, .34, px, i * lh / 4, pz, C.wood[2], ry);
      if (s.leaf === "iron") { for (let i = 0; i < 3; i++) K.box(lw - .1, .22, .38, px, lh * (.2 + i * .3), pz, C.rust, ry); if (s.grille) K.box(lw * .4, lh * .14, .4, px, lh * .72, pz, C.black, ry); }
      K.box(.25, .25, .5, px - dir * Math.cos(ry) * lw * .35, lh * .48, pz + dir * Math.sin(ry) * lw * .35, C.brass, ry);
    };
    if (s.leaf && s.leaf !== "none") { if (s.dbl) { leaf(ow / 2, -ow / 2); leaf(ow / 2, ow / 2); } else leaf(ow, -ow / 2); }
    K.box(w, .12, d + .4, 0, .06, 0, C.stone[2]);                              // the threshold
    return "box";
  }
  // a short wall with something set in it (a window, a hatch, a hole, a hidden door)
  const wallWith = (K, r, w, h, H, col, hole) => {                            // hole: [x, y0, hw, hh]: the gap left in the wall
    const d = Math.max(h, 1.2), [hx, y0, hw, hh] = hole;
    const L = hx - hw / 2 + w / 2, R = w / 2 - (hx + hw / 2);
    if (L > .05) K.box(L, H, d, -w / 2 + L / 2, H / 2, 0, col || C.stone[1]);
    if (R > .05) K.box(R, H, d, w / 2 - R / 2, H / 2, 0, col || C.stone[1]);
    if (y0 > .05) K.box(hw, y0, d, hx, y0 / 2, 0, col || C.stone[1]);
    K.overhead = 1; if (H - y0 - hh > .05) K.box(hw, H - y0 - hh, d, hx, y0 + hh + (H - y0 - hh) / 2, 0, col || C.stone[1]); K.overhead = 0;
    return d;
  };

  /* ---------- the catalogue ---------- */
  // P(key, fr, en, w, h, shape, tags, height in real feet, search words, model)
  // tags: b blocks, f full cover (blocks sight), c cover, d difficult terrain, h hazard, w deep water, l climb
  const ROOMS = [], KINDS = {}, HEIGHTS = {}, MODELS = {};
  let room = null;
  const R = (id, fr, en) => { room = { id, fr, en, kinds: [] }; ROOMS.push(room); };
  const TAG = { b: "blocks", f: "full", c: "cover", d: "difficult", h: "hazard", w: "swim", l: "climb" };
  const norm = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 -]/g, " ");
  function P(key, fr, en, w, h, shape, tags, ft, words, model) {
    room.kinds.push(key);
    if (KINDS[key]) return;                                                     // a prop shared by two rooms is made once
    KINDS[key] = { fr, en, w, h, shape: shape === "e" ? "ellipse" : "rect", tags: [...tags].map(t => TAG[t]), z: ft <= .5 ? 2 : 5,
      words: norm(fr + " " + en + " " + (words || "")).replace(/\s+/g, " ").trim() };
    HEIGHTS[key] = ft; MODELS[key] = model;
  }
  const same = key => room.kinds.push(key);                                     // put a prop from another room in this one too

  const seeded = str => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  /* ---------- Tavern and inn ---------- */
  R("tavern", "Taverne et auberge", "Tavern and inn");
  P("bar_counter", "Comptoir à robinets", "Bar counter with taps", 14, 3, "r", "bc", 3.5, "comptoir bar zinc", (K, { w, h, H, r }) => {
    K.box(w - .3, H - .3, h - .6, 0, (H - .3) / 2, .1, C.wood[2]); K.box(w, .3, h, 0, H - .15, 0, C.wood[3]);
    for (let i = 0; i < Math.round(w / 2); i++) K.box(.12, H - .5, .1, -w / 2 + 1 + i * 2, (H - .5) / 2, h / 2 - .18, C.wood[0]);
    for (let i = 0; i < 3; i++) { const x = -w * .3 + i * w * .15; K.box(.5, .9, .5, x, H + .45, -h * .25, C.brass); K.box(.15, .15, .5, x, H + .7, -h * .05, C.brass); }
    for (let i = 0; i < 4; i++) mug(K, w * .1 + r() * w * .35, H, (r() - .5) * h * .4);
    return "box";
  });
  P("bar_stools", "Tabourets de bar", "Bar stools", 8, 2, "r", "d", 2.5, "tabouret tabourets stools", (K, { w, H }) => {
    const n = Math.max(1, Math.round(w / 2.4)); for (let i = 0; i < n; i++) stool(K, -w / 2 + (i + .5) * w / n, 0, H); return "box";
  });
  P("benches", "Bancs", "Benches", 8, 1.5, "r", "d", 1.5, "banc bancs bench benches", (K, { w, h, H }) => {
    K.box(w, .25, h, 0, H - .12, 0, C.wood[1]); for (const sx of [-1, 1]) K.box(.3, H - .25, h * .8, sx * (w / 2 - .6), (H - .25) / 2, 0, C.wood[2]); return "box";
  });
  P("round_table", "Table ronde et chaises", "Round table with chairs", 7, 7, "e", "cd", 3, "table ronde guéridon round table chairs chaises", (K, { w, h, H }) => {
    const d = Math.min(w, h) * .55; K.cyl(d, .3, 0, H - .15, 0, C.wood[1], 0, 0, 0, 12); K.cyl(.5, H - .3, 0, (H - .3) / 2, 0, C.wood[2], 0, 0, 0, 8); K.cyl(1.6, .2, 0, .1, 0, C.wood[2], 0, 0, 0, 8);
    for (let i = 0; i < 4; i++) { const a = i / 4 * PI * 2 + .4; chair(K, Math.cos(a) * d * .82, Math.sin(a) * d * .82, -a - H2); }
    mug(K, d * .2, H, 0); mug(K, -d * .15, H, d * .2);
    return "cyl";
  });
  P("fireplace", "Cheminée et broche", "Fireplace with roasting spit", 8, 4, "r", "bfh", 7, "cheminée âtre foyer broche fireplace hearth spit", (K, o) => {
    const { w, h, H } = o;
    K.box(w, H, 1.2, 0, H / 2, -h / 2 + .6, C.stone[1]); for (const sx of [-1, 1]) K.box(1.2, H * .45, h - 1, sx * (w / 2 - .6), H * .225, .5, C.stone[2]);
    K.box(w + .4, .4, h - .6, 0, H * .47, .3, C.wood[2]); K.box(w - 2.4, .2, h - 1.2, 0, .1, .4, C.dstone);
    for (let i = 0; i < 3; i++) K.cyl(.4, w * .4, (i - 1) * .3, .3, .2 + i * .2, C.bark, 0, i * .5, H2, 6);
    flame(K, o, 0, .4, .3, 1.6);
    for (const sx of [-1, 1]) K.box(.15, 2.2, .15, sx * (w / 2 - 1.6), 1.1, .6, C.iron); K.rod(-w / 2 + 1.4, 2.1, .6, w / 2 - 1.4, 2.1, .6, .14, C.iron, 5);
    K.blob(2, 1.4, .8, .8, 0, 2.1, .6, C.meat);
    return "box";
  });
  P("kegs_rack", "Fûts en perce sur chevalet", "Kegs on a rack, tapped", 6, 3, "r", "c", 4, "fûts tonneaux chevalet kegs casks rack", (K, { w, h, H }) => {
    for (const sx of [-1, 1]) for (const y of [.5, H * .55]) K.box(.3, .3, h, sx * (w / 2 - .3), y, 0, C.wood[2]);
    for (const sx of [-1, 0, 1]) K.box(.3, H * .8, .3, sx * (w / 2 - .3), H * .4, -h / 2 + .2, C.wood[2]);
    const n = Math.max(1, Math.round(w / 2.2)), d = Math.min(H * .45, 2);
    for (let i = 0; i < n; i++) { const x = -w / 2 + (i + .5) * w / n; for (const [y, k] of [[.6 + d / 2, 1], [H * .55 + d / 2 + .1, .85]]) { K.cyl(d * k, h * .9, x, y, 0, C.wood[1], H2, 0, 0, 10); K.cyl(d * k + .06, .15, x, y, h * .3, C.iron, H2, 0, 0, 10); K.box(.15, .15, .4, x, y - d * k * .3, h / 2, C.brass); } }
    return "box";
  });
  P("bottle_shelf", "Étagères à bouteilles", "Bottle shelves behind the bar", 8, 1.5, "r", "bf", 6, "étagère bouteilles bottles shelf", (K, { w, h, H, r }) => {
    for (const y of shelves(K, w, h, H, 4)) for (let x = -w / 2 + .6; x < w / 2 - .4; x += .45 + r() * .2) bottle(K, x, y, (r() - .5) * h * .3, .9 + r() * .3, pick(["#3f6a3a", "#6a3a22", "#8fb8b8", "#5a2a3a"], r));
    return "box";
  });
  P("wheel_chandelier", "Lustre en roue de charrette", "Wagon-wheel chandelier", 6, 6, "e", "h", 7, "lustre chandelier roue wheel", (K, o) => {
    const { w, h, H } = o, d = Math.min(w, h) * .8, y = H - 1.2;
    ring(K, d, .3, y, C.wood[2], 12); for (let i = 0; i < 4; i++) { const a = i / 4 * PI; K.rod(Math.cos(a) * d / 2, y, Math.sin(a) * d / 2, -Math.cos(a) * d / 2, y, -Math.sin(a) * d / 2, .2, C.wood[2], 4); }
    for (let i = 0; i < 4; i++) { const a = i / 4 * PI * 2 + .4; K.rod(Math.cos(a) * d / 2, y, Math.sin(a) * d / 2, 0, H, 0, .06, C.iron, 3); }
    for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; candle(K, o, Math.cos(a) * d / 2, y + .15, Math.sin(a) * d / 2, 1, i % 3 ? 0 : .8); }
    return "cyl";
  });
  P("gambling_table", "Table de jeu, dés et pièces", "Gambling table with dice and coins", 6, 4, "r", "c", 3, "table de jeu dés cartes gambling dice cards", (K, { w, h, H, r }) => {
    table(K, w, h, H); K.box(w - .6, .06, h - .6, 0, H + .03, 0, "#2f5a3a");
    for (let i = 0; i < 3; i++) K.box(.3, .3, .3, (r() - .5) * w * .4, H + .2, (r() - .5) * h * .3, C.bone, r());
    coins(K, r, w * .25, h * .1, .6, 8, H); coins(K, r, -w * .3, -h * .15, .5, 6, H);
    for (let i = 0; i < 4; i++) K.box(.5, .03, .7, (r() - .5) * w * .5, H + .08, (r() - .5) * h * .4, C.parch, r() * 3);
    return "box";
  });
  P("music_stage", "Estrade des musiciens", "Musicians' platform with drum and lute", 10, 6, "r", "d", 1.5, "estrade scène musiciens stage musicians", (K, { w, h, H }) => {
    K.box(w, H, h, 0, H / 2, 0, C.wood[1]); for (let i = 1; i < 5; i++) K.box(.06, H + .01, h, -w / 2 + i * w / 5, H / 2, 0, C.wood[2]);
    K.cyl(1.8, 1.4, -w * .25, H + .7, 0, "#a0482e", 0, 0, 0, 10); K.cyl(1.85, .12, -w * .25, H + 1.42, 0, C.linen, 0, 0, 0, 10);
    stool(K, w * .1, -h * .1, 1.3); K.box(1.4, .2, 1.4, w * .1, H + .01, -h * .1, C.wood[2]);
    K.blob(2, 1.2, .4, .9, w * .3, H + .3, h * .15, C.wood[3], .5); K.box(1.4, .15, .2, w * .3 + .9, H + .3, h * .15 - .4, C.wood[2], .5);
    return "box";
  });
  P("notice_board", "Tableau d'annonces", "Notice board with job posters", 4, 1, "r", "", 6, "tableau annonces affiches notice board posters quests", (K, { w, H, r }) => {
    for (const sx of [-1, 1]) K.box(.3, H, .3, sx * (w / 2 - .2), H / 2, 0, C.wood[2]);
    K.box(w, H * .5, .2, 0, H * .65, 0, C.wood[1]); K.box(w + .3, .3, .6, 0, H * .92, 0, C.wood[2]);
    for (let i = 0; i < 5; i++) K.box(.7 + r() * .4, .9 + r() * .3, .05, (r() - .5) * (w - 1.2), H * (.5 + r() * .3), .13, C.parch, 0, 0, (r() - .5) * .3);
    return "box";
  });
  P("antler_trophies", "Bois de cerf et trophées", "Antlers and trophies on the wall", 3, 1, "r", "", 7, "bois de cerf trophée antlers trophy", (K, { w, H }) => {
    K.box(.3, H * .8, .3, 0, H * .4, -.2, C.wood[2]); K.box(w * .5, w * .6, .2, 0, H * .82, 0, C.wood[1]);
    for (const s of [-1, 1]) { K.rod(s * .3, H * .85, .1, s * w * .5, H * 1.05, .2, .12, C.bone, 4); K.rod(s * w * .3, H * .95, .15, s * w * .35, H * 1.15, .2, .1, C.bone, 4); }
    return "box";
  });
  P("coat_pegs", "Patères et manteaux", "Coat pegs with cloaks", 5, 1, "r", "", 6, "patères manteaux capes coat pegs cloaks", (K, { w, H, r }) => {
    for (const sx of [-1, 1]) K.box(.3, H, .3, sx * (w / 2 - .2), H / 2, 0, C.wood[2]); K.box(w, .4, .15, 0, H * .85, 0, C.wood[1]);
    for (let i = 0; i < 3; i++) { const x = -w * .3 + i * w * .3; K.box(.12, .12, .4, x, H * .85, .25, C.wood[3]); if (i !== 1) K.box(1, H * .55, .3, x, H * .55, .35, pick(["#5a4a3a", "#3e5a7a", "#6a3a2a"], r)); }
    return "box";
  });
  P("woodpile", "Tas de bûches", "Woodpile by the hearth", 4, 2, "r", "c", 2.5, "bûches bois de chauffage woodpile firewood logs", (K, { w, h, H, r }) => {
    const d = .6, rows = Math.max(1, Math.round(H / d));
    for (let j = 0; j < rows; j++) for (let x = -w / 2 + d / 2 + (j % 2) * d / 2; x < w / 2 - d / 2 + .01; x += d) K.cyl(d * (.85 + r() * .2), h * (.9 + r() * .1), x, d / 2 + j * d * .85, 0, j % 2 ? C.bark : C.wood[0], H2, 0, 0, 6);
    return "box";
  });
  P("kitchen_table", "Plan de travail de cuisine", "Kitchen worktable with bread and cheese", 8, 3, "r", "c", 3, "plan de travail cuisine kitchen worktable bread cheese", (K, { w, h, H }) => {
    table(K, w, h, H, C.wood[3]); K.box(w - .8, .2, h - .8, 0, .6, 0, C.wood[2]);
    K.blob(2, 1.2, .6, .7, -w * .25, H + .3, 0, C.bread); K.blob(1, .9, .5, .6, -w * .1, H + .25, h * .2, C.bread);
    K.cyl(1.1, .5, w * .15, H + .25, 0, "#e8c860", 0, 0, 0, 3); K.box(1.6, .1, 1, w * .32, H + .05, -h * .1, C.wood[1]); K.box(.9, .05, .12, w * .32, H + .13, -h * .1, C.silver, .4);
    K.cyl(1, .7, w * .4, .95, 0, "#6e6252", 0, 0, 0, 8);
    return "box";
  });
  P("cauldron_hook", "Chaudron suspendu", "Cauldron on a hook", 4, 4, "e", "h", 5, "chaudron marmite crémaillère cauldron pot", (K, o) => {
    const { w, h, H } = o, d = Math.min(w, h) * .5;
    for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2; K.rod(Math.cos(a) * d, 0, Math.sin(a) * d, 0, H, 0, .18, C.wood[2], 4); }
    K.rod(0, H, 0, 0, H * .55, 0, .08, C.iron, 3); K.blob(3, d * 1.1, d * .8, d * 1.1, 0, H * .45, 0, C.black); K.cyl(d * 1.05, .1, 0, H * .45 + d * .38, 0, "#5a6a3a", 0, 0, 0, 10);
    for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; K.rock(i, .5, .4, .5, Math.cos(a) * d * .6, 0, Math.sin(a) * d * .6, C.stone[2]); }
    flame(K, o, 0, .1, 0, .9);
    return "cyl";
  });
  P("hanging_hams", "Jambons et herbes suspendus", "Hams and herbs hanging from beams", 6, 2, "r", "", 7, "jambons herbes viandes suspendues salaisons hams herbs hanging meats", (K, { w, H, r }) => {
    for (const sx of [-1, 1]) K.box(.4, H, .4, sx * (w / 2 - .2), H / 2, 0, C.wood[2]); K.box(w, .4, .4, 0, H - .2, 0, C.wood[2]);
    for (let i = 0; i < 5; i++) { const x = -w / 2 + 1 + i * (w - 2) / 4; K.rod(x, H - .4, 0, x, H - 1.2, 0, .05, C.rope, 3);
      if (i % 2) K.blob(i, .7, 1, .5, x, H - 1.6, 0, "#6a8a4a"); else K.blob(i, 1.1, 1.6, 1, x, H - 2, 0, pick([C.meat, "#8a4030", "#a85a40"], r)); }
    return "box";
  });
  P("wash_tub", "Baquet et seaux", "Wash tub and dish buckets", 4, 3, "r", "d", 2, "baquet bassine seau lessive wash tub buckets", (K, { w, h, H }) => {
    K.cyl(Math.min(w * .6, h * .9), H * .7, -w * .15, H * .35, 0, C.wood[1], 0, 0, 0, 12); K.cyl(Math.min(w * .6, h * .9) * .9, .05, -w * .15, H * .68, 0, C.water, 0, 0, 0, 12);
    for (const [x, z] of [[w * .32, -h * .2], [w * .35, h * .25]]) { K.cyl(.9, H * .45, x, H * .22, z, C.wood[3], 0, 0, 0, 8); K.cyl(.95, .08, x, H * .3, z, C.iron, 0, 0, 0, 8); }
    return "cyl";
  });
  P("trapdoor", "Trappe de cave", "Trapdoor to the cellar", 4, 4, "r", "", .3, "trappe cave trapdoor cellar hatch", (K, { w, h, H }) => {
    K.box(w, H, h, 0, H / 2, 0, C.wood[2]); for (let i = 0; i < 4; i++) K.box(w / 4 - .1, .05, h - .4, -w / 2 + (i + .5) * w / 4, H + .02, 0, C.wood[1]);
    for (const z of [-h * .3, h * .3]) K.box(w - .2, .08, .25, 0, H + .05, z, C.iron); K.cyl(.6, .08, w * .25, H + .06, 0, C.iron, 0, 0, 0, 8);
    return "box";
  });
  P("strongbox", "Coffre-fort du tavernier", "Strongbox under the counter", 3, 2, "r", "", 1.6, "coffre-fort cassette strongbox money box", (K, { w, h, H }) => {
    K.box(w, H, h, 0, H / 2, 0, "#4a4844"); for (const t of [-.3, 0, .3]) K.box(.15, H + .04, h + .05, t * w, H / 2, 0, C.rust); K.box(.4, .4, .1, 0, H * .55, h / 2 + .05, C.brass); return "box";
  });
  P("inn_bed", "Lit d'auberge", "Inn bed", 4, 7, "r", "cd", 2.5, "lit couche bed", (K, { w, h, H }) => {
    legs(K, w, h, H * .5, .4, C.wood[2], .2); K.box(w, .3, h, 0, H * .5, 0, C.wood[1]); K.box(w - .3, .5, h - .4, 0, H * .5 + .4, 0, C.linen);
    K.box(w - .4, .2, h * .6, 0, H * .5 + .72, h * .15, C.cloth); K.box(w * .6, .35, 1, 0, H * .5 + .8, -h / 2 + .8, "#f4efe2");
    K.box(w, H * 1.4, .3, 0, H * .7, -h / 2 + .15, C.wood[2]);
    return "box";
  });
  P("bed_chest", "Coffre de pied de lit", "Chest at the foot of the bed", 4, 2, "r", "c", 2, "coffre malle chest trunk", (K, { w, h, H }) => { chest(K, w, h, H); return "box"; });
  P("wardrobe", "Armoire", "Wardrobe", 4, 2, "r", "bf", 7, "armoire penderie garde-robe wardrobe cupboard", (K, { w, h, H }) => {
    K.box(w, H - .4, h, 0, (H - .4) / 2 + .2, 0, C.wood[1]); K.box(w + .3, .4, h + .2, 0, H - .1, 0, C.wood[2]);
    for (const sx of [-1, 1]) K.box(.3, .2, .3, sx * (w / 2 - .3), .1, sx * 0, C.wood[2]); K.box(.06, H - 1, .1, 0, H / 2, h / 2 + .03, C.wood[2]);
    for (const sx of [-1, 1]) K.box(.15, .5, .15, sx * .35, H * .5, h / 2 + .1, C.brass);
    return "box";
  });
  P("washstand", "Table de toilette et pot de chambre", "Washstand and chamber pot", 3, 2, "r", "", 3, "toilette cuvette broc pot de chambre washstand basin jug chamber pot", (K, { w, h, H }) => {
    table(K, w, h, H, C.wood[3]); K.cyl(1.4, .35, 0, H + .17, 0, C.linen, 0, 0, 0, 10); K.cyl(.6, 1, w * .3, H + .5, -h * .15, C.linen, 0, 0, 0, 8);
    K.cyl(.9, .6, -w * .2, .3, h * .1, C.linen, 0, 0, 0, 8); return "box";
  });
  P("brawl_debris", "Débris de bagarre", "Brawl debris: broken chairs, spilled mugs", 8, 6, "r", "d", 1, "débris bagarre chaises cassées brawl debris broken chairs", (K, { w, h, r }) => {
    for (let i = 0; i < 7; i++) K.box(.25, .25, 1.2 + r() * 1.4, (r() - .5) * w * .8, .13, (r() - .5) * h * .8, C.wood[i % 3], r() * 6);
    for (let i = 0; i < 2; i++) K.box(1.4, .18, 1.4, (r() - .5) * w * .6, .4, (r() - .5) * h * .6, C.wood[2], r() * 6, .5, .4);
    for (let i = 0; i < 4; i++) K.cyl(.42, .5, (r() - .5) * w * .7, .21, (r() - .5) * h * .7, "#8a6a44", H2, r() * 6, 0, 7);
    for (let i = 0; i < 3; i++) K.cyl(1 + r(), .03, (r() - .5) * w * .6, .02, (r() - .5) * h * .6, "#6a3a22", 0, 0, 0, 10);
    return "box";
  });

  /* ---------- Dungeon and prison ---------- */
  R("dungeon", "Cachot et prison", "Dungeon and prison");
  P("cell_bars", "Grille de cellule", "Cell bars", 10, 1, "r", "b", 8, "grille barreaux cellule cell bars", (K, { w, h, H }) => {
    for (const y of [.15, H - .15]) K.box(w, .3, .4, 0, y, 0, C.iron); K.box(w, .2, .3, 0, H * .5, 0, C.iron); bars(K, w - .4, .3, H - .3, 0, Math.round(w / .7)); return "box";
  });
  P("cell_door", "Porte de cellule à barreaux", "Barred cell door with lock", 5, 1.2, "r", "", 8, "porte de cellule cell door barred", (K, o) => doorway(K, o, o, { f: "stone", leaf: "bars", wall: 0, ow: o.w - 1.4 }));
  P("portcullis", "Herse", "Portcullis", 10, 1.5, "r", "b", 10, "herse grille portcullis", (K, { w, h, H, r }) => {
    for (const sx of [-1, 1]) K.box(1.4, H, h + .6, sx * (w / 2 - .7), H / 2, 0, C.stone[1]); K.box(w, 1.2, h + .6, 0, H - .6, 0, C.stone[3]);
    const iw = w - 2.8; for (let i = 0; i <= Math.round(iw / .9); i++) { const x = -iw / 2 + i * iw / Math.round(iw / .9); K.box(.22, H - 1.4, .22, x, (H - 1.4) / 2 + .2, 0, C.iron); K.cone(.3, .5, x, .1, 0, C.iron, 4); }
    for (let j = 1; j < 5; j++) K.box(iw, .2, .26, 0, j * (H - 1.2) / 5, 0, C.iron); void r; return "box";
  });
  P("lever", "Levier", "Lever that opens gates", 2, 2, "r", "", 3, "levier manette lever", (K, { H }) => {
    K.box(1.4, .6, 1, 0, .3, 0, C.stone[2]); K.box(.3, .4, .7, 0, .8, 0, C.iron); K.rod(0, .8, 0, 0, H, .8, .18, C.iron, 5); K.ball(.45, 0, H, .8, "#8a2a22"); return "box";
  });
  P("straw_pallet", "Paillasse", "Straw pallet", 4, 6, "r", "d", .6, "paillasse grabat straw pallet", (K, { w, h, H, r }) => {
    K.box(w * .9, H, h * .9, 0, H / 2, 0, C.straw[1]); for (let i = 0; i < 14; i++) K.box(.05, .03, .6 + r() * .6, (r() - .5) * w * 1.1, H + .02, (r() - .5) * h * 1.05, pick(C.straw, r), r() * 6);
    K.box(w * .7, .15, h * .35, 0, H + .07, h * .15, "#7a6a52"); return "box";
  });
  P("shackles", "Fers au mur", "Shackles on the wall", 4, 1, "r", "", 6, "fers chaînes menottes shackles chains manacles", (K, { w, h, H, r }) => {
    wallStub(K, r, w, h * .7, H, null); for (const sx of [-1, 1]) { K.box(.3, .3, .3, sx * w * .25, H * .7, h * .4, C.iron); for (let i = 0; i < 4; i++) K.box(.12, .3, .2, sx * w * .25, H * .7 - .35 - i * .3, h * .45, C.iron); K.cyl(.45, .15, sx * w * .25, H * .7 - 1.6, h * .5, C.iron, H2, 0, 0, 8); } return "box";
  });
  P("chained_skeleton", "Squelette enchaîné", "Skeleton in chains", 4, 2, "r", "", 5, "squelette enchaîné prisonnier skeleton chained", (K, { w, h, H, r }) => {
    wallStub(K, r, w, .8, H, null); const z = -.1 + .6;
    skull(K, 0, 1.9, z + .2, .9); K.box(.9, 1.2, .4, 0, 1.2, z + .2, C.bone, 0, -.2); for (let i = 0; i < 3; i++) K.box(1.1, .1, .45, 0, 1 + i * .3, z + .25, C.bone);
    for (const sx of [-1, 1]) { K.rod(sx * .4, 1.6, z + .2, sx * 1.2, 2.6, z, .12, C.bone, 4); K.rod(sx * 1.2, 2.6, z, sx * 1.2, 3.2, -.1, .1, C.iron, 4); K.rod(sx * .25, .6, z + .3, sx * .5, .1, z + 1.6, .14, C.bone, 4); }
    return "box";
  });
  P("slop_bucket", "Seau d'aisance", "Slop bucket", 2, 2, "e", "", 1.5, "seau tinette bucket slop", (K, { H }) => { K.cyl(1.2, H, 0, H / 2, 0, C.wood[2], 0, 0, 0, 8); K.cyl(1.25, .12, 0, H * .7, 0, C.iron, 0, 0, 0, 8); K.cyl(1.05, .04, 0, H - .1, 0, C.sewage, 0, 0, 0, 8); return "cyl"; });
  P("torture_rack", "Chevalet de torture", "Rack", 8, 4, "r", "c", 3, "chevalet torture rack", (K, { w, h, H }) => {
    legs(K, w, h, H - .4, .4, C.wood[2]); for (const sz of [-1, 1]) K.box(w, .35, .35, 0, H - .3, sz * (h / 2 - .4), C.wood[2]);
    for (let i = 0; i < 5; i++) K.box(.3, .2, h - .8, -w / 2 + 1 + i * (w - 2) / 4, H - .4, 0, C.wood[1]);
    for (const sx of [-1, 1]) { K.cyl(.8, h - .4, sx * (w / 2 - .5), H + .1, 0, C.wood[3], H2, 0, 0, 8); K.box(.15, 1.4, .15, sx * (w / 2 - .5), H + .5, h / 2 - .1, C.iron, 0, .5); K.rod(sx * (w / 2 - .5), H + .1, 0, sx * w * .2, H, 0, .08, C.rope, 3); }
    return "box";
  });
  P("iron_maiden", "Vierge de fer", "Iron maiden", 3, 3, "r", "bf", 7, "vierge de fer sarcophage à pointes iron maiden", (K, { w, h, H }) => {
    K.cyl(w * .9, H - .6, 0, (H - .6) / 2, -h * .1, "#4a4844", 0, 0, 0, 8, h * .6); K.cone(w * .7, .9, 0, H - .3, -h * .1, "#4a4844", 8); K.blob(1, w * .4, .6, w * .35, 0, H - .7, h * .2, "#5a5650");
    K.box(w * .85, H - .8, .2, w * .25, (H - .8) / 2, h * .35, "#55524c", -.9); for (let i = 0; i < 6; i++) K.cone(.15, .4, w * .1 + (i % 2) * .3, .8 + i * .7, h * .25, C.silver, 4);
    return "box";
  });
  P("pillory", "Pilori", "Stocks and pillory", 6, 2, "r", "c", 5, "pilori carcan ceps stocks pillory", (K, { w, h, H }) => {
    K.box(.5, H, .5, -w * .25, H / 2, 0, C.wood[2]); K.box(2.6, .9, .4, -w * .25, H * .78, 0, C.wood[1]); for (const x of [-.8, 0, .8]) K.box(x ? .4 : .55, x ? .4 : .55, .45, -w * .25 + x, H * .78, 0, C.black);
    for (const sx of [-1, 1]) K.box(.3, 1.4, .3, w * .25 + sx * 1.2, .7, 0, C.wood[2]); K.box(2.8, .8, .35, w * .25, 1.1, 0, C.wood[1]); for (const x of [-.6, .6]) K.box(.4, .35, .4, w * .25 + x, 1.1, 0, C.black);
    K.box(2.8, .3, 1.2, w * .25, .3, .8, C.wood[1]); return "box";
  });
  P("brazier_irons", "Brasero et fers", "Brazier with branding irons", 3, 3, "e", "h", 3.5, "brasero fers à marquer brazier branding irons", (K, o) => {
    const { w, H } = o, d = w * .6; for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2; K.rod(Math.cos(a) * d * .6, 0, Math.sin(a) * d * .6, Math.cos(a) * d * .3, H * .7, Math.sin(a) * d * .3, .14, C.iron, 4); }
    K.cyl(d, H * .3, 0, H * .78, 0, C.iron, 0, 0, 0, 10); K.cyl(d * .85, .1, 0, H * .93, 0, C.ember, 0, 0, 0, 10); flame(K, o, 0, H * .93, 0, .9);
    for (let i = 0; i < 3; i++) { const a = .5 + i * .5; K.rod(Math.cos(a) * d * .2, H * .95, Math.sin(a) * d * .2, Math.cos(a) * d * 1.1, H * 1.3, Math.sin(a) * d * 1.1, .1, C.iron, 4); }
    return "cyl";
  });
  P("torture_table", "Table de torture", "Torture table with straps", 7, 3, "r", "c", 3, "table de torture sangles torture table straps", (K, { w, h, H, r }) => {
    table(K, w, h, H, C.wood[2], C.wood[0]); for (const x of [-.3, 0, .3]) K.box(.3, .08, h + .05, x * w, H + .04, 0, "#3a2a1c");
    K.box(1.4, .1, .8, w * .4, H + .05, 0, C.wood[3]); for (let i = 0; i < 4; i++) K.box(.7, .06, .1, w * .4 + (r() - .5) * .8, H + .12, (r() - .5) * .5, C.silver, r()); K.cyl(1, .03, -w * .15, H + .02, h * .15, C.blood, 0, 0, 0, 10);
    return "box";
  });
  P("hanging_cage", "Cage suspendue", "Hanging cage", 4, 4, "e", "b", 10, "cage suspendue gibet hanging cage gibbet", (K, { w, h, H }) => {
    const d = Math.min(w, h) * .55; K.box(.5, H, .5, -w / 2 + .3, H / 2, 0, C.wood[2]); K.box(w * .8, .4, .4, -w * .1, H - .2, 0, C.wood[2]); K.rod(-w / 2 + .3, H * .75, 0, -w / 2 + 1.3, H - .2, 0, .25, C.wood[2], 4);
    K.rod(w * .1, H - .3, 0, w * .1, H * .78, 0, .1, C.iron, 3); const y0 = H * .3, y1 = H * .75;
    for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; K.rod(w * .1 + Math.cos(a) * d / 2, y0, Math.sin(a) * d / 2, w * .1 + Math.cos(a) * d / 2, y1, Math.sin(a) * d / 2, .1, C.iron, 4); }
    K.cyl(d + .1, .15, w * .1, y0, 0, C.iron, 0, 0, 0, 8); K.cone(d + .2, .8, w * .1, y1 + .4, 0, C.iron, 8); return "box";
  });
  P("guard_table", "Table des gardes", "Guard table with dice and keys", 6, 4, "r", "c", 3, "table des gardes corps de garde guard table", (K, { w, h, H, r }) => {
    table(K, w, h - 1.4, H); for (const sz of [-1, 1]) stool(K, (r() - .5) * w * .4, sz * (h / 2 - .4), 1.5);
    for (let i = 0; i < 2; i++) K.box(.3, .3, .3, (r() - .5) * w * .3, H + .15, (r() - .5) * .6, C.bone, r()); mug(K, w * .3, H, -.3); mug(K, -w * .3, H, .4);
    K.cyl(.7, .06, w * .1, H + .03, .3, C.iron, 0, 0, 0, 8); K.box(.12, .06, .5, w * .1 + .4, H + .04, .4, C.brass, .5); coins(K, r, -w * .1, 0, .4, 4, H); return "box";
  });
  P("key_ring", "Trousseau de clés", "Key ring on a hook", 2, 1, "r", "", 6, "trousseau clés clefs keys key ring", (K, { H }) => {
    K.box(.35, H, .35, 0, H / 2, 0, C.wood[2]); K.box(.1, .1, .5, 0, H * .75, .3, C.iron); K.cyl(.8, .08, 0, H * .75 - .45, .55, C.iron, H2, 0, 0, 10);
    for (let i = 0; i < 3; i++) K.box(.1, .6, .06, -.2 + i * .2, H * .75 - 1.1, .58, C.brass); return "box";
  });
  P("weapon_rack", "Râtelier d'armes", "Weapon rack", 6, 2, "r", "bf", 6, "râtelier armes lances haches weapon rack spears axes", (K, { w, h, H, r }) => {
    for (const sx of [-1, 1]) K.box(.35, H, h * .8, sx * (w / 2 - .2), H / 2, 0, C.wood[2]); K.box(w, .3, h * .8, 0, .5, 0, C.wood[1]); K.box(w, .25, .4, 0, H * .7, -h * .1, C.wood[1]);
    const n = Math.round(w / 1); for (let i = 0; i < n; i++) { const x = -w / 2 + .8 + i * (w - 1.6) / (n - 1); if (i % 3 === 2) { K.rod(x, .6, 0, x, H * .85, -h * .1, .12, C.wood[3], 4); K.box(.1, .9, .7, x, H * .8, .15, C.silver); } else { K.rod(x, .6, 0, x, H * 1.05, -h * .1, .12, C.wood[3], 4); K.cone(.3, .8, x, H * 1.05 + .4, -h * .1, C.silver, 4); } }
    void r; return "box";
  });
  P("jailer_desk", "Bureau du geôlier", "Jailer's desk and ledger", 5, 3, "r", "c", 3, "bureau geôlier registre jailer desk ledger", (K, o) => {
    const { w, h, H } = o; K.box(w, .3, h - 1, 0, H - .15, -.4, C.wood[1]); for (const sx of [-1, 1]) K.box(1.2, H - .3, h - 1.2, sx * (w / 2 - .6), (H - .3) / 2, -.4, C.wood[2]);
    K.box(1.8, .25, 1.3, -w * .1, H + .12, -.4, C.cloth); K.box(1.7, .05, 1.2, -w * .1, H + .27, -.4, C.parch); candle(K, o, w * .3, H, -.6, 1, .6); chair(K, 0, h / 2 - .6, PI);
    return "box";
  });
  P("ration_sacks", "Sacs de rations et tonneau d'eau", "Ration sacks and water barrel", 5, 4, "r", "c", 3, "sacs rations vivres tonneau d'eau sacks rations water barrel", (K, { w, h, H, r }) => {
    sack(K, r, -w * .25, 0, -h * .2); sack(K, r, -w * .2, 0, h * .25); sack(K, r, -w * .22, 1.1, 0, .8);
    K.cyl(2, H, w * .22, H / 2, 0, C.wood[1], 0, 0, 0, 10); for (const y of [.2, .8]) K.cyl(2.08, .14, w * .22, H * y, 0, C.iron, 0, 0, 0, 10); K.cyl(1.7, .05, w * .22, H, 0, C.water, 0, 0, 0, 10);
    return "box";
  });
  P("drain_grate", "Grille d'évacuation", "Floor drain grate", 3, 3, "r", "", .2, "grille évacuation égout drain grate", (K, { w, h, H }) => {
    K.box(w, H * .5, h, 0, H * .25, 0, C.hole); for (const sz of [-1, 1]) { K.box(w, H, .3, 0, H / 2, sz * (h / 2 - .15), C.iron); K.box(.3, H, h, sz * (w / 2 - .15), H / 2, 0, C.iron); }
    for (let i = 1; i < 5; i++) K.box(.15, H, h - .4, -w / 2 + i * w / 5, H / 2, 0, C.iron); return "box";
  });
  P("oubliette", "Oubliette", "Oubliette (pit with grate)", 6, 6, "e", "h", .4, "oubliette fosse cul de basse-fosse pit", (K, { w, h, H }) => {
    const d = Math.min(w, h); K.cyl(d * .7, .05, 0, .03, 0, C.hole, 0, 0, 0, 14); ring(K, d * .82, .7, H * .5, C.stone[2], 12);
    for (let i = -2; i <= 2; i++) { K.box(.18, .14, d * .66, i * d * .13, H, 0, C.iron); K.box(d * .66, .14, .18, 0, H + .02, i * d * .13, C.iron); } return "cyl";
  });
  P("spike_trap", "Piège à pointes", "Spike trap", 5, 5, "r", "h", 1, "piège pointes pieux spike trap", (K, { w, h, H, r }) => {
    K.box(w, .15, h, 0, .07, 0, C.dstone); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) K.cone(.35, H * (.8 + r() * .4), -w / 2 + (i + .5) * w / 4, .15 + H * .45, -h / 2 + (j + .5) * h / 4, C.silver, 4); return "box";
  });
  P("chain_hoist", "Palan à chaîne", "Chain hoist with pulley", 4, 4, "r", "", 9, "palan chaîne poulie treuil hoist chain pulley", (K, { w, h, H }) => {
    for (const sx of [-1, 1]) K.box(.45, H, .45, sx * (w / 2 - .25), H / 2, 0, C.wood[2]); K.box(w, .5, .5, 0, H - .25, 0, C.wood[2]);
    K.cyl(.9, .25, 0, H - .9, 0, C.iron, H2, 0, 0, 10); for (const x of [-.3, .3]) K.rod(x, H - .9, 0, x, 1.4, 0, .1, C.iron, 3); K.box(.15, .6, .15, .3, 1.1, 0, C.iron); K.box(.5, .12, .15, .45, .8, 0, C.iron);
    return "box";
  });
  P("damp_puddles", "Flaques", "Damp puddles", 8, 6, "e", "d", .1, "flaques humidité eau puddles damp", (K, { w, h, r }) => { puddle(K, r, w, h, "#4a5a5a", 4); return "box"; });
  P("rat_nest", "Nid de rats", "Rat nest", 4, 4, "e", "d", .8, "rats nid de rats rat nest vermin", (K, { w, h, H, r }) => {
    K.blob(2, w * .7, H * .8, h * .6, 0, H * .3, 0, "#7a6a4a"); for (let i = 0; i < 10; i++) K.box(.06, .04, .8, (r() - .5) * w * .8, H * .5, (r() - .5) * h * .7, pick(C.straw, r), r() * 6);
    for (let i = 0; i < 4; i++) { const x = (r() - .5) * w * .8, z = (r() - .5) * h * .8, a = r() * 6; K.blob(1, .7, .4, .4, x, .2, z, "#5a5450", a); K.rod(x - Math.cos(a) * .35, .1, z + Math.sin(a) * .35, x - Math.cos(a) * 1, .05, z + Math.sin(a) * 1, .05, "#b89a8a", 3); }
    return "cyl";
  });

  /* ---------- Cave and mine ---------- */
  R("cave", "Grotte et mine", "Cave and mine");
  P("stalagmites", "Stalagmites", "Stalagmites", 6, 6, "e", "bfc", 8, "stalagmites concrétions", (K, { w, h, H, r }) => {
    for (let i = 0; i < 6; i++) { const a = r() * 6.28, d = i ? r() * .35 : 0, s = i ? .45 + r() * .4 : 1; K.cone(Math.min(w, h) * .35 * s, H * s, Math.cos(a) * w * d, H * s / 2, Math.sin(a) * h * d, pick(C.stone, r), 7, r()); }
    K.rock(1, w * .5, .8, h * .5, 0, 0, 0, C.stone[2]); return "cyl";
  });
  P("stalactites", "Stalactites", "Stalactites overhead", 6, 6, "e", "h", 12, "stalactites plafond", (K, { w, h, H, r }) => {
    K.rock(2, w * .9, 1.2, h * .9, 0, H - .5, 0, C.stone[2]); for (let i = 0; i < 7; i++) { const x = (r() - .5) * w * .6, z = (r() - .5) * h * .6, l = H * (.15 + r() * .3); K.cone(.6 + r() * .5, l, x, H - .3 - l / 2, z, pick(C.stone, r), 6); }
    for (let i = 0; i < 3; i++) K.rock(i, .8, .6, .6, (r() - .5) * w * .7, 0, (r() - .5) * h * .7, C.stone[1]); for (const sx of [-1, 1]) K.rock(3, 1.2, H * 1.6, 1.2, sx * w * .4, 0, -sx * h * .3, C.stone[4]);
    return "cyl";
  });
  P("rock_column", "Colonne naturelle", "Natural rock column", 5, 5, "e", "bf", 12, "colonne rocheuse pilier naturel rock column", (K, { w, h, H, r }) => {
    K.rock(1, w, H * .4, h, 0, 0, 0, C.stone[2]); K.cyl(Math.min(w, h) * .5, H, 0, H / 2, 0, C.stone[0], 0, r(), 0, 7); K.rock(3, w * .9, H * .3, h * .9, 0, H * .8, 0, C.stone[3], r()); return "cyl";
  });
  P("cave_pool", "Lac souterrain", "Underground pool", 14, 10, "e", "w", .3, "lac souterrain bassin mare pool underground lake", (K, { w, h, r }) => {
    K.cyl(w * .9, .1, 0, .05, 0, C.water, 0, 0, 0, 16, h * .9); for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; K.rock(i, 1.4 + r(), .7, 1.2 + r(), Math.cos(a) * w * .46, 0, Math.sin(a) * h * .46, pick(C.stone, r), r() * 6); } return "cyl";
  });
  P("cave_stream", "Ruisseau et pierres de gué", "Underground stream with stepping stones", 20, 6, "r", "wd", .3, "ruisseau souterrain gué stream stepping stones", (K, { w, h, r }) => {
    K.box(w, .1, h * .8, 0, .05, 0, C.water); for (const sz of [-1, 1]) for (let x = -w / 2; x < w / 2; x += 1.6) K.rock(Math.floor(r() * 6), 1.3, .5, .9, x + .8, 0, sz * h * .42, pick(C.stone, r));
    for (let i = 0; i < 4; i++) K.rock(i, 1.4, .6, 1.2, -w * .3 + i * w * .2, 0, (r() - .5) * h * .3, C.stone[3]); return "box";
  });
  P("chasm", "Crevasse", "Chasm or crevice", 12, 5, "r", "h", .3, "crevasse gouffre faille chasm crevice", (K, { w, h, r }) => {
    for (let i = 0; i < 6; i++) K.box(w / 6 + .3, .05, h * (.45 + r() * .3), -w / 2 + (i + .5) * w / 6, .03, (r() - .5) * .6, C.hole, (r() - .5) * .3);
    for (const sz of [-1, 1]) for (let x = -w / 2; x < w / 2; x += 1.4) K.rock(Math.floor(r() * 6), 1.3, .5, .9, x + .7, 0, sz * h * .4, pick(C.stone, r)); return "box";
  });
  P("scree", "Éboulis", "Scree and loose stones", 8, 6, "e", "d", .8, "éboulis cailloux pierres scree loose stones", (K, { w, h, r }) => { for (let i = 0; i < 22; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * .45; K.rock(i, .4 + r() * .8, .3 + r() * .5, .4 + r() * .7, Math.cos(a) * w * d, 0, Math.sin(a) * h * d, pick(C.stone, r), r() * 6); } return "cyl"; });
  P("glow_mushrooms", "Champignons luminescents", "Glowing mushrooms", 4, 4, "e", "d", 2, "champignons luminescents glowing mushrooms fungi", (K, o) => {
    const { w, h, H, r } = o; for (let i = 0; i < 7; i++) { const a = r() * 6.28, d = r() * .4, x = Math.cos(a) * w * d, z = Math.sin(a) * h * d, s = .7 + r() * .7;
      K.cyl(.2 * s + .1, H * s, x, H * s / 2, z, C.linen, 0, 0, 0, 6); K.cyl(1.1 * s, .3 * s, x, H * s, z, C.fungus, 0, 0, 0, 8); o.G.cyl(1.2 * s, .35 * s, x, H * s, z, C.fungus, 0, 0, 0, 8); }
    o.spots.push([0, 0, w * 2, h * 2]); return "cyl";
  });
  P("crystal_cluster", "Amas de cristaux", "Crystal cluster", 4, 4, "e", "c", 4, "cristaux amas cristal crystals", (K, o) => {
    const { w, h, H, r } = o; K.rock(1, w * .7, .7, h * .7, 0, 0, 0, C.stone[2]);
    for (let i = 0; i < 6; i++) { const a = r() * 6.28, d = r() * .25, x = Math.cos(a) * w * d, z = Math.sin(a) * h * d, l = H * (.4 + r() * .6), t = (r() - .5) * .7; K.box(.9, l, .9, x, l / 2, z, C.crystal, r() * 3, t, (r() - .5) * .7); o.G.box(.95, l * .9, .95, x, l / 2, z, C.crystal, r() * 3, t); }
    o.spots.push([0, 0, w * 2.4, h * 2.4]); return "cyl";
  });
  P("hanging_roots", "Racines et mousse", "Hanging roots and moss", 6, 2, "r", "", 8, "racines mousse lierre roots moss", (K, { w, h, H, r }) => {
    K.rock(2, w, H, h, 0, 0, -h * .2, C.stone[2]); for (let i = 0; i < 8; i++) { const x = (r() - .5) * w * .8; K.rod(x, H * .6, h * .25, x + (r() - .5) * .8, H * (.1 + r() * .3), h * .45, .15, C.bark, 4); }
    for (let i = 0; i < 5; i++) K.blob(i, 1.4, .5, .5, (r() - .5) * w * .8, H * (.3 + r() * .3), h * .35, C.moss); return "box";
  });
  P("giant_web", "Toile géante", "Giant web", 8, 8, "r", "d", 6, "toile géante araignée web spider", (K, { w, h, H, r }) => {
    const pts = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
    for (const [x, z] of pts) K.rock(Math.floor(r() * 6), 1, H * 1.5, 1, x * .9, 0, z * .9, C.stone[4]);
    for (const [x, z] of pts) K.rod(x * .85, H * .8, z * .85, 0, H * .4, 0, .12, "#f0ece4", 3);
    for (const k of [.3, .55, .8]) for (let i = 0; i < 4; i++) { const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % 4]; K.rod(ax * .85 * k, H * .4 + H * .4 * k, az * .85 * k, bx * .85 * k, H * .4 + H * .4 * k, bz * .85 * k, .1, "#f0ece4", 3); }
    K.blob(1, 1.2, .6, 1.4, 0, .3, h * .2, "#f0ece4"); return "box";
  });
  P("bat_roost", "Nid de chauves-souris", "Bat roost", 5, 5, "e", "", 9, "chauves-souris guano bats roost", (K, { w, h, H, r }) => {
    K.cyl(1.3, .05, 0, .03, 0, "#ddd6c4", 0, 0, 0, 10, 1.1); K.rock(1, w * .5, H * 1.6, h * .5, -w * .2, 0, -h * .2, C.stone[4]);
    for (let i = 0; i < 6; i++) { const y = H * (.5 + r() * .45), a = r() * 6.28; K.blob(i, .5, .7, .4, -w * .2 + Math.cos(a) * w * .28, y, -h * .2 + Math.sin(a) * h * .28, C.black); }
    return "cyl";
  });
  P("bone_nest", "Ossements et tanière", "Bone pile and animal nest", 6, 6, "e", "d", 1, "ossements os tanière nid bones lair nest", (K, { w, h, H, r }) => {
    for (let i = 0; i < 14; i++) { const a = i / 14 * PI * 2; K.rod(Math.cos(a) * w * .38, .2, Math.sin(a) * h * .38, Math.cos(a + .6) * w * .42, .35, Math.sin(a + .6) * h * .42, .2, C.bark, 4); }
    K.cyl(w * .6, .1, 0, .05, 0, "#8a7a5a", 0, 0, 0, 10, h * .6); for (let i = 0; i < 10; i++) bone(K, r, (r() - .5) * w * .6, .05, (r() - .5) * h * .6); skull(K, w * .1, 0, -h * .1, 1.1); void H; return "cyl";
  });
  P("cave_paintings", "Peintures rupestres et runes", "Cave paintings and runes", 6, 1, "r", "", 6, "peintures rupestres runes gravures cave paintings runes", (K, { w, h, H, r }) => {
    K.rock(2, w, H, h * 1.6, 0, 0, -h * .3, C.stone[3]); for (let i = 0; i < 7; i++) K.box(.3 + r() * .7, .2 + r() * .5, .05, (r() - .5) * w * .6, H * (.25 + r() * .35), h * .52, pick(["#a0482e", "#c88a3a", "#2b1d12", "#e8dcc0"], r), 0, 0, r() * 3);
    return "box";
  });
  P("abandoned_camp", "Camp abandonné", "Abandoned camp: bedroll and dead fire", 6, 5, "r", "", 1, "camp abandonné couchage feu éteint abandoned camp bedroll", (K, { w, h, r }) => {
    for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2; K.rock(i, .5, .4, .5, w * .2 + Math.cos(a) * .9, 0, Math.sin(a) * .9, C.stone[2]); } K.cyl(1.4, .1, w * .2, .05, 0, "#3a3430", 0, 0, 0, 8);
    for (let i = 0; i < 3; i++) K.cyl(.25, 1.2, w * .2 + (r() - .5) * .5, .15, (r() - .5) * .5, "#2a2420", 0, r() * 3, H2, 5);
    K.cyl(1, h * .8, -w * .25, .45, 0, C.green, H2, 0, 0, 8); K.box(1.2, 1, .8, -w * .25, .5, -h * .45, "#7a6a52"); return "box";
  });
  P("mine_rails", "Rails de mine", "Mine rails", 20, 4, "r", "", .3, "rails voie ferrée mine rails track", (K, { w, h, H }) => {
    for (let x = -w / 2 + .6; x < w / 2; x += 1.6) K.box(.6, H * .5, h * .9, x, H * .25, 0, C.wood[2]); for (const sz of [-1, 1]) K.box(w, H * .5, .2, 0, H * .75, sz * h * .28, C.iron); return "box";
  });
  P("mine_cart", "Wagonnet", "Mine cart on rails", 5, 3, "r", "c", 3, "wagonnet chariot de mine minecart mine cart", (K, { w, h, H, r }) => {
    K.box(w * .85, H * .6, h * .9, 0, H * .55, 0, "#5a5048"); K.box(w * .9, .2, h * .95, 0, H * .85, 0, C.iron);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.cyl(1, .3, sx * w * .28, .5, sz * h * .5, C.iron, H2, 0, 0, 8);
    for (let i = 0; i < 6; i++) K.rock(i, .7, .5, .7, (r() - .5) * w * .6, H * .8, (r() - .5) * h * .6, pick(["#6a6058", "#8a7a5a", C.stone[4]], r)); return "box";
  });
  P("timber_props", "Étais en bois", "Timber props", 8, 2, "r", "bfh", 8, "étais boisage poutres soutènement timber props supports beams", (K, { w, h, H }) => {
    for (const sx of [-1, 1]) { K.box(.7, H, .7, sx * (w / 2 - .4), H / 2, 0, C.wood[2]); K.rod(sx * (w / 2 - .4), H * .65, 0, sx * (w / 2 - 1.8), H - .4, 0, .4, C.wood[0], 4); }
    K.box(w, .8, .9, 0, H - .4, 0, C.wood[1]); return "box";
  });
  P("ore_vein", "Filon de minerai", "Ore vein in the wall", 6, 2, "r", "", 6, "filon minerai or argent ore vein gold", (K, { w, h, H, r }) => {
    K.rock(1, w, H, h * 1.4, 0, 0, -h * .2, C.stone[4]); for (let i = 0; i < 9; i++) K.box(.3 + r() * .4, .2 + r() * .3, .3, (r() - .5) * w * .6, H * (.2 + r() * .35), h * .45, pick([C.gold, "#c8c8c0", "#5a8aa8"], r), r(), 0, r());
    return "box";
  });
  P("mine_tools", "Pioches et outils", "Pickaxes, shovels, tool rack", 4, 2, "r", "", 5, "pioches pelles outils pickaxe shovel tools", (K, { w, h, H }) => {
    for (const sx of [-1, 1]) K.box(.3, H, .3, sx * (w / 2 - .2), H / 2, -h * .3, C.wood[2]); K.box(w, .3, .3, 0, H * .85, -h * .3, C.wood[1]);
    K.rod(-w * .25, 0, 0, -w * .25, H * .85, -h * .2, .15, C.wood[3], 4); K.box(1.6, .2, .2, -w * .25, H * .82, -h * .1, C.iron, 0, 0, .25);
    K.rod(w * .2, 0, 0, w * .2, H * .85, -h * .2, .15, C.wood[3], 4); K.box(.8, 1, .1, w * .2, .5, .1, C.iron); return "box";
  });
  P("lantern_post", "Lanterne sur poteau", "Lantern on a post", 2, 2, "e", "", 6, "lanterne poteau lantern post", (K, o) => {
    const { H } = o; K.box(.4, H, .4, 0, H / 2, 0, C.wood[2]); K.box(1.2, .2, .2, .5, H - .2, 0, C.wood[2]); K.box(.5, .6, .5, .9, H - .8, 0, C.glow); K.box(.62, .12, .62, .9, H - .45, 0, C.iron);
    o.G.box(.55, .65, .55, .9, H - .8, 0, C.glow); o.spots.push([.9, 0, 12, 12]); return "box";
  });
  P("mine_winch", "Treuil et puits de mine", "Winch and bucket over a shaft", 6, 6, "r", "h", 7, "treuil puits de mine benne winch shaft bucket", (K, { w, h, H }) => {
    K.box(w * .6, .05, h * .6, 0, .03, 0, C.hole); for (const sz of [-1, 1]) { K.box(w * .7, .4, .5, 0, .2, sz * h * .33, C.wood[1]); K.box(.5, .4, h * .7, sz * w * .33, .2, 0, C.wood[1]); }
    for (const sx of [-1, 1]) K.box(.45, H, .45, sx * w * .33, H / 2, 0, C.wood[2]); K.cyl(1, w * .66, 0, H * .7, 0, C.wood[3], 0, 0, H2, 8); K.box(.15, 1, .15, w * .4, H * .7 - .3, .3, C.iron);
    K.rod(0, H * .7, 0, 0, H * .3, 0, .08, C.rope, 3); K.cyl(1, .9, 0, H * .25, 0, C.wood[2], 0, 0, 0, 8); return "box";
  });
  P("rope_bridge", "Pont de corde", "Rope bridge", 6, 20, "r", "", 1.5, "pont de corde passerelle rope bridge", (K, { w, h, H, r }) => {
    for (let z = -h / 2 + .5; z < h / 2; z += .9) K.box(w * .7, .15, .7, (r() - .5) * .2, H * .3 + Math.sin((z / h + .5) * PI) * -.4, z, pick(C.wood, r), (r() - .5) * .08);
    for (const sx of [-1, 1]) { for (const sz of [-1, 1]) K.box(.35, H * 2.4, .35, sx * w * .4, H * 1.2, sz * (h / 2 - .2), C.wood[2]); K.rod(sx * w * .4, H * 2.2, -h / 2, sx * w * .4, H * 2.2, h / 2, .1, C.rope, 3); K.rod(sx * w * .36, H * .3, -h / 2, sx * w * .36, H * .3, h / 2, .1, C.rope, 3); }
    return "box";
  });
  P("collapsed_tunnel", "Galerie effondrée", "Collapsed tunnel", 10, 8, "r", "bf", 8, "galerie effondrée éboulement collapsed tunnel cave-in", (K, { w, h, H, r }) => {
    for (let i = 0; i < 9; i++) K.rock(i, w * (.3 + r() * .3), H * (.3 + r() * .6), h * (.3 + r() * .3), (r() - .5) * w * .5, 0, (r() - .5) * h * .5, pick(C.stone, r), r() * 6);
    K.box(.6, .6, w * .8, w * .1, H * .4, 0, C.wood[2], H2 + .4, 0, .4); K.box(.5, H * .6, .5, -w * .35, H * .3, h * .3, C.wood[2], 0, .3); return "box";
  });
  P("ore_heap", "Tas de minerai", "Ore heap", 6, 5, "e", "cd", 3, "tas de minerai déblais ore heap spoil", (K, { w, h, H, r }) => { K.rock(1, w * .9, H * 1.4, h * .9, 0, 0, 0, "#5a5048"); for (let i = 0; i < 10; i++) K.rock(i, .6, .5, .6, (r() - .5) * w * .7, H * (.1 + r() * .4), (r() - .5) * h * .6, pick([C.gold, "#5a5048", "#6a6058"], r)); return "cyl"; });

  /* ---------- Crypt and catacomb ---------- */
  R("crypt", "Crypte et catacombes", "Crypt and catacomb");
  const sarco = (K, w, h, H, col = C.stone[1]) => { K.box(w, H * .75, h, 0, H * .375, 0, col); K.box(w - .3, H * .1, h - .3, 0, H * .05, 0, C.stone[2]); for (const t of [-.3, .3]) K.box(w + .02, .12, .1, 0, H * .4, t * h, C.stone[3]); };
  P("sarcophagus", "Sarcophage", "Sarcophagus with lid", 4, 8, "r", "bc", 3.5, "sarcophage tombeau sarcophagus tomb", (K, { w, h, H }) => {
    sarco(K, w, h, H); K.box(w + .3, H * .25, h + .3, 0, H * .875, 0, C.stone[3]); K.box(.3, .1, h * .6, 0, H + .05, 0, C.stone[0]); K.box(w * .6, .1, .3, 0, H + .05, -h * .15, C.stone[0]); return "box";
  });
  P("open_sarcophagus", "Sarcophage ouvert", "Open sarcophagus with broken lid", 4, 8, "r", "c", 3.5, "sarcophage ouvert couvercle brisé open sarcophagus", (K, { w, h, H, r }) => {
    sarco(K, w, h, H); K.box(w - .6, .05, h - .6, 0, H * .75 + .02, 0, C.hole); skull(K, 0, H * .72, -h * .3, .9); for (let i = 0; i < 3; i++) bone(K, r, (r() - .5) * w * .4, H * .7, (r() - .5) * h * .4);
    K.box(w + .3, H * .25, h * .55, w * .55, H * .45, h * .2, C.stone[3], .2, 0, .9); K.box(w + .2, H * .25, h * .4, -w * .7, H * .12, -h * .2, C.stone[3], -.4); return "box";
  });
  P("effigy_tomb", "Gisant", "Effigy tomb", 4, 8, "r", "bc", 3.5, "gisant tombeau effigie effigy tomb", (K, { w, h, H }) => {
    sarco(K, w, h, H, C.stone[3]); K.box(w + .3, H * .12, h + .3, 0, H * .81, 0, C.stone[1]);
    K.blob(1, w * .38, .6, w * .38, 0, H * .87 + .3, -h * .35, C.marble); K.box(w * .55, .7, h * .55, 0, H * .87 + .35, 0, C.marble); K.box(w * .35, .5, h * .22, 0, H * .87 + .25, h * .37, C.marble);
    K.box(.12, .1, h * .5, w * .1, H * .87 + .75, 0, C.silver); return "box";
  });
  P("coffin_bier", "Cercueil sur catafalque", "Stone coffin on a bier", 3, 7, "r", "c", 3, "cercueil catafalque bière coffin bier", (K, o) => {
    const { w, h, H } = o; legs(K, w, h, H * .55, .4, C.wood[2], .3); K.box(w, .25, h, 0, H * .55, 0, C.wood[1]);
    K.box(w * .8, H * .45, h * .9, 0, H * .55 + H * .225 + .1, 0, C.dark); K.box(w * .85, .15, h * .95, 0, H + .05, 0, C.oak); for (const sz of [-1, 1]) candle(K, o, 0, 0, sz * (h / 2 + .6), 1.6, .4); return "box";
  });
  P("wall_niches", "Niches funéraires", "Wall niches with skulls", 8, 2, "r", "", 7, "niches funéraires loculi enfeus catacombes wall niches", (K, { w, h, H, r }) => {
    K.box(w, H, h, 0, H / 2, 0, C.stone[2]); for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const x = -w / 3 + i * w / 3, y = .6 + j * H * .3; K.box(w * .26, H * .2, .3, x, y + H * .1, h / 2 - .1, C.hole); if (r() < .75) skull(K, x + (r() - .5), y, h / 2 + .1, .8); }
    return "box";
  });
  P("ossuary", "Ossuaire", "Ossuary bone pile", 6, 6, "e", "d", 2, "ossuaire tas d'os crânes ossuary bones skulls", (K, { w, h, H, r }) => {
    K.blob(2, w * .8, H, h * .8, 0, H * .3, 0, "#cfc6ae"); for (let i = 0; i < 16; i++) bone(K, r, (r() - .5) * w * .7, H * (.1 + r() * .5), (r() - .5) * h * .7);
    for (let i = 0; i < 6; i++) skull(K, (r() - .5) * w * .5, H * (.3 + r() * .4), (r() - .5) * h * .5, .9); return "cyl";
  });
  P("funeral_urns", "Urnes funéraires", "Funeral urns", 4, 3, "r", "c", 2.5, "urnes funéraires vases canopes funeral urns", (K, { w, h, H, r }) => {
    for (let i = 0; i < 3; i++) { const x = -w * .3 + i * w * .3, z = (r() - .5) * h * .3, s = .7 + r() * .3; K.blob(i, 1.3 * s, H * .7 * s, 1.3 * s, x, H * .35 * s, z, pick(["#8a6a4a", "#7a5a3a", "#9a8a6a"], r)); K.cyl(.6 * s, H * .25 * s, x, H * .8 * s, z, "#6a4a30", 0, 0, 0, 8); }
    return "box";
  });
  P("candle_cluster", "Bougies", "Clusters of candles", 3, 3, "e", "", 1.5, "bougies chandelles cierges candles", (K, o) => {
    const { w, h, r } = o; K.cyl(w * .7, .1, 0, .05, 0, "#e8e0cc", 0, 0, 0, 10); for (let i = 0; i < 7; i++) { const a = r() * 6.28, d = r() * .35; candle(K, o, Math.cos(a) * w * d, .1, Math.sin(a) * h * d, .8 + r() * .9, i ? 0 : .7); } return "cyl";
  });
  P("green_brazier", "Brasero à flamme verte", "Brazier with green flame", 3, 3, "e", "h", 4, "brasero flamme verte feu follet green flame brazier", (K, o) => {
    const { w, H } = o, d = w * .65; for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2; K.rod(Math.cos(a) * d * .55, 0, Math.sin(a) * d * .55, Math.cos(a) * d * .3, H * .75, Math.sin(a) * d * .3, .16, C.iron, 4); }
    K.cyl(d, H * .25, 0, H * .8, 0, C.iron, 0, 0, 0, 10); flame(K, o, 0, H * .92, 0, 1.2, C.fel); return "cyl";
  });
  P("offering_altar", "Autel des offrandes", "Offering altar", 6, 3, "r", "c", 3.5, "autel offrandes altar offering", (K, o) => {
    const { w, h, H, r } = o; K.box(w, H * .9, h, 0, H * .45, 0, C.stone[3]); K.box(w + .3, H * .1, h + .3, 0, H * .95, 0, C.stone[1]);
    for (const x of [-w * .3, w * .3]) candle(K, o, x, H, -h * .2, 1.1, .5); K.cyl(1.2, .35, 0, H + .17, 0, C.brass, 0, 0, 0, 10); coins(K, r, w * .1, h * .15, .4, 4, H); K.blob(1, .7, .5, .7, -w * .12, H + .25, h * .15, "#a8342a"); return "box";
  });
  P("grave_goods", "Mobilier funéraire", "Grave goods pile: weapons, coins", 6, 5, "r", "", 1.5, "mobilier funéraire trésor armes pièces grave goods treasure", (K, { w, h, H, r }) => {
    K.blob(2, w * .5, H * .7, h * .5, w * .1, H * .1, 0, C.gold); coins(K, r, w * .1, 0, w * .35, 18);
    K.box(.2, .1, 3.2, -w * .25, .1, 0, C.silver, .4); K.box(.8, .15, .2, -w * .25 + .6, .12, -1.2, C.brass, .4);
    K.cyl(1.8, .2, -w * .1, .15, h * .3, C.cloth, H2 * .1, 0, 0, 10); K.blob(1, 1, .8, 1, w * .3, .4, -h * .3, C.silver); chest(K, 1.6, 1.1, 1.3, w * .35, h * .3, C.wood[1], .4); return "box";
  });
  P("ship_burial", "Bateau funéraire", "Ship burial: small boat with grave goods", 14, 5, "e", "c", 3, "bateau funéraire tombe à bateau ship burial", (K, { w, h, H, r }) => {
    const n = 8; for (let i = 0; i < n; i++) { const t = (i + .5) / n - .5, half = Math.cos(t * PI) * h * .45, len = w / n + .1;
      for (const sz of [-1, 1]) K.box(len, H * .8, .3, t * w, H * .5, sz * half, C.wood[i % 2 ? 0 : 2], sz * Math.sin(t * PI) * .35); K.box(len, .25, half * 2, t * w, .3, 0, C.wood[2]); }
    for (const sx of [-1, 1]) K.box(.4, H * 1.6, .4, sx * w * .48, H * .8, 0, C.wood[2], 0, 0, sx * -.3);
    for (let i = 0; i < 5; i++) { const x = -w * .3 + i * w * .15; for (const sz of [-1, 1]) K.cyl(1.2, .15, x, H * .75, sz * h * .4, pick([C.cloth, C.blue, "#c9a23e"], r), H2, 0, 0, 10); }
    K.box(w * .3, .6, h * .35, 0, .7, 0, C.linen); chest(K, 1.4, 1, 1.1, w * .25, 0, C.wood[1]); coins(K, r, -w * .25, 0, .8, 8, .45); return "box";
  });
  P("cairn", "Cairn", "Stone cairn", 6, 6, "e", "b", 5, "cairn tas de pierres tumulus", (K, { w, h, H, r }) => {
    for (let j = 0; j < 4; j++) { const n = 7 - j * 2, rad = (1 - j / 4) * .4; for (let i = 0; i < Math.max(1, n); i++) { const a = i / n * PI * 2 + j; K.rock(i + j, w * .32 * (1 - j * .15), H * .4, h * .32 * (1 - j * .15), Math.cos(a) * w * rad, j * H * .22, Math.sin(a) * h * rad, pick(C.stone, r), r() * 6); } } return "cyl";
  });
  P("grave_slabs", "Dalles funéraires", "Grave slabs in the floor", 6, 8, "r", "", .2, "dalles funéraires pierres tombales grave slabs", (K, { w, h, H, r }) => {
    for (const sx of [-1, 1]) { K.box(w * .45, H, h * .9, sx * w * .25, H / 2, 0, C.stone[sx > 0 ? 3 : 1]); K.box(.2, .05, h * .4, sx * w * .25, H + .02, -h * .1, C.stone[4]); K.box(w * .25, .05, .2, sx * w * .25, H + .02, -h * .2, C.stone[4]); for (let i = 0; i < 3; i++) K.box(w * .3, .04, .1, sx * w * .25, H + .02, h * .1 + i * .4, C.stone[4]); }
    void r; return "box";
  });
  P("open_grave", "Fosse ouverte", "Open grave", 4, 7, "r", "h", .5, "fosse tombe ouverte open grave", (K, { w, h, H, r }) => {
    K.box(w * .7, .05, h * .7, 0, .03, 0, C.hole); K.rock(1, w * .9, H * 2.4, h * .5, w * .55, 0, h * .1, C.earth, .3); K.box(w * .7, 2.2, .5, 0, 1.1, -h / 2 + .2, C.stone[1]); K.cyl(w * .7, .5, 0, 2.2, -h / 2 + .2, C.stone[1], H2, 0, 0, 8);
    K.rod(-w * .5, 0, h * .3, -w * .4, 2.6, h * .2, .12, C.wood[3], 4); void r; return "box";
  });
  P("grave_cage", "Cage de tombe", "Iron grave cage", 4, 7, "r", "b", 4, "cage de tombe grille mortsafe grave cage", (K, { w, h, H }) => {
    K.box(w * .9, .3, h * .9, 0, .15, 0, C.earth); for (const sx of [-1, 1]) { for (let i = 0; i <= 6; i++) K.rod(sx * w * .45, 0, -h * .45 + i * h * .15, sx * w * .45, H, -h * .45 + i * h * .15, .12, C.iron, 4); K.box(.15, .15, h * .9, sx * w * .45, H, 0, C.iron); }
    for (const sz of [-1, 1]) { for (let i = 0; i <= 3; i++) K.rod(-w * .45 + i * w * .3, 0, sz * h * .45, -w * .45 + i * w * .3, H, sz * h * .45, .12, C.iron, 4); K.box(w * .9, .15, .15, 0, H, sz * h * .45, C.iron); }
    for (let i = 0; i < 5; i++) K.box(w * .9, .12, .12, 0, H, -h * .4 + i * h * .2, C.iron); return "box";
  });
  const statue = (K, w, h, H, col, extra) => {                         // a standing figure on a plinth
    const ph = H * .2; K.box(w, ph, h, 0, ph / 2, 0, C.stone[2]); K.box(w * .85, .3, h * .85, 0, ph + .15, 0, C.stone[3]);
    const y0 = ph + .3, fh = H - y0; K.box(w * .45, fh * .45, h * .3, 0, y0 + fh * .22, 0, col); K.box(w * .5, fh * .35, h * .32, 0, y0 + fh * .62, 0, col); K.ball(w * .28, 0, y0 + fh * .88, 0, col);
    for (const sx of [-1, 1]) K.box(w * .14, fh * .4, h * .18, sx * w * .32, y0 + fh * .6, 0, col, 0, 0, sx * .12); if (extra) extra(y0, fh);
  };
  P("guardian_statue", "Statue gardienne", "Guardian statue", 4, 4, "r", "bf", 9, "statue gardienne gardien guardian statue", (K, { w, h, H }) => {
    statue(K, w, h, H, C.stone[3], (y0, fh) => { K.box(.25, fh * .7, .12, w * .3, y0 + fh * .45, h * .25, C.stone[1]); K.box(.8, .2, .3, w * .3, y0 + fh * .35, h * .25, C.stone[1]); K.cyl(w * .4, .25, -w * .3, y0 + fh * .55, h * .25, C.stone[1], H2, 0, 0, 10); }); return "box";
  });
  P("rune_door", "Porte scellée de runes", "Sealed door with runes", 6, 2, "r", "", 9, "porte scellée runes sealed door rune", (K, o) => {
    doorway(K, o, o, { f: "stone", leaf: "stone", arch: 1 }); for (let i = 0; i < 5; i++) { const y = 1 + i * o.H * .14; K.box(.5, .4, .1, (i % 2 - .5) * 1, y, o.h / 2 + .2, C.arcane); o.G.box(.55, .45, .1, (i % 2 - .5) * 1, y, o.h / 2 + .22, C.arcane); } return "box";
  });
  P("crypt_gate", "Grille de crypte", "Iron crypt gate", 6, 1.2, "r", "", 8, "grille de crypte portail crypt gate", (K, o) => doorway(K, o, o, { f: "stone", leaf: "bars", dbl: 1, arch: 1, ow: o.w - 1.6 }));
  P("embalming_table", "Table d'embaumement", "Embalming table", 7, 3, "r", "c", 3, "table d'embaumement momie embalming table", (K, { w, h, H, r }) => {
    K.box(w, H * .85, h, 0, H * .425, 0, C.stone[1]); K.box(w + .3, H * .15, h + .3, 0, H * .92, 0, C.stone[3]); K.box(w * .65, .6, h * .5, -w * .05, H + .3, 0, C.linen); K.blob(1, 1, .6, 1, -w * .38, H + .3, 0, C.linen);
    for (let i = 0; i < 4; i++) jar(K, w * .35 + (i % 2) * .5, H, (i < 2 ? -1 : 1) * h * .25, .5, .7, pick(["#c8b48a", "#8a6a4a", "#9a8a6a"], r)); return "box";
  });
  P("robbers_tools", "Pelle et lanterne de pilleur", "Grave robbers' shovel and lantern", 4, 3, "r", "", 3, "pilleurs de tombes pelle lanterne grave robbers shovel lantern", (K, o) => {
    const { w, h, H, r } = o; K.rod(-w * .3, .1, -h * .2, -w * .1, H, -h * .3, .14, C.wood[3], 4); K.box(.9, 1.1, .1, -w * .33, .45, -h * .18, C.iron, .2);
    K.box(.5, .6, .5, w * .2, .3, h * .1, C.glow); K.box(.62, .1, .62, w * .2, .65, h * .1, C.iron); o.G.box(.55, .65, .55, w * .2, .3, h * .1, C.glow); o.spots.push([w * .2, h * .1, 10, 10]);
    sack(K, r, w * .2, 0, -h * .2, .8); return "box";
  });
  P("ritual_circle", "Cercle rituel", "Ritual circle on the floor", 10, 10, "e", "", .1, "cercle rituel ritual circle runes", (K, o) => {
    const { w, h, r } = o, d = Math.min(w, h); ring(K, d * .95, .15, .04, "#8a2a22", 20); ring(K, d * .7, .12, .04, "#8a2a22", 16);
    for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2, b = (i + 2) / 5 * PI * 2; K.rod(Math.cos(a) * d * .35, .04, Math.sin(a) * d * .35, Math.cos(b) * d * .35, .04, Math.sin(b) * d * .35, .1, "#8a2a22", 3); candle(K, o, Math.cos(a) * d * .47, 0, Math.sin(a) * d * .47, 1, i ? 0 : .5); }
    void r; return "cyl";
  });
  P("ceiling_roots", "Racines au plafond", "Tree roots through the ceiling", 6, 6, "e", "d", 8, "racines plafond roots ceiling", (K, { w, h, H, r }) => {
    for (let i = 0; i < 10; i++) { const a = r() * 6.28, d = r() * .45, x = Math.cos(a) * w * d, z = Math.sin(a) * h * d; K.rod(x * .3, H, z * .3, x, 0, z, .18 + r() * .2, C.bark, 4); K.rod(x, .1, z, x + (r() - .5) * 2, 0, z + (r() - .5) * 2, .14, C.bark, 4); }
    return "cyl";
  });
  P("cobwebs", "Toiles d'araignée", "Cobwebs", 5, 5, "r", "", 5, "toiles d'araignée cobwebs webs", (K, { w, h, H }) => {
    K.box(.4, H, .4, -w / 2 + .2, H / 2, -h / 2 + .2, C.stone[2]); K.box(.4, H, .4, w / 2 - .2, H / 2, -h / 2 + .2, C.stone[2]); K.box(w, .4, .4, 0, H - .2, -h / 2 + .2, C.stone[2]);
    for (let i = 0; i < 6; i++) { const a = i / 5 * PI; K.rod(0, H * .55, -h / 2 + .3, Math.cos(a) * w * .48, H * .55 + Math.sin(a) * H * .45, -h / 2 + .3, .08, "#f0ece4", 3); }
    for (const k of [.4, .7]) ring(K, w * .7 * k, .07, H * .55, "#f0ece4", 10, 0, -h / 2 + .3);
    for (let i = 0; i < 4; i++) K.rod(-w * .4 + i * w * .25, H * .9, -h / 2 + .3, -w * .3 + i * w * .2, .1, h * .3, .06, "#f0ece4", 3); return "box";
  });
  P("fallen_ceiling", "Plafond effondré", "Fallen ceiling", 10, 8, "r", "bd", 4, "plafond effondré éboulement dalles fallen ceiling collapse", (K, { w, h, H, r }) => {
    for (let i = 0; i < 4; i++) K.box(w * (.3 + r() * .2), .6, h * (.3 + r() * .2), (r() - .5) * w * .5, H * (.2 + r() * .4), (r() - .5) * h * .5, C.stone[i % 4], r() * 3, (r() - .5) * .8, (r() - .5) * .8);
    for (let i = 0; i < 12; i++) K.rock(i, .6 + r(), .5 + r() * .5, .6 + r(), (r() - .5) * w * .9, 0, (r() - .5) * h * .9, pick(C.stone, r), r() * 6); return "box";
  });

  /* ---------- Palace and great hall ---------- */
  R("palace", "Palais et grande halle", "Palace and great hall");
  P("throne_dais", "Trône sur estrade", "Throne on a dais", 10, 8, "r", "c", 6, "trône estrade haut-siège throne dais", (K, { w, h, H }) => {
    K.box(w, .6, h, 0, .3, 0, C.stone[3]); K.box(w * .7, .6, h * .7, 0, .9, -h * .1, C.stone[1]); K.box(w * .5, .05, h * .9, 0, .62, h * .05, C.cloth);
    const y = 1.2, tw = 3.4; K.box(tw, 1.2, 2.6, 0, y + .6, -h * .15, C.oak); K.box(tw - .4, .25, 2.2, 0, y + 1.3, -h * .1, C.cloth);
    K.box(tw, H - y, .6, 0, y + (H - y) / 2, -h * .15 - 1.2, C.oak); K.box(tw - .8, H - y - 2, .2, 0, y + (H - y) / 2 + .4, -h * .15 - .85, C.cloth);
    for (const sx of [-1, 1]) { K.box(.5, 1, 2.4, sx * (tw / 2 - .1), y + 1.6, -h * .15, C.oak); K.ball(.6, sx * (tw / 2 - .1), H + .2, -h * .15 - 1.2, C.gold); } return "box";
  });
  P("dais_steps", "Marches d'estrade", "Dais steps", 10, 4, "r", "d", 1.5, "marches estrade degrés dais steps", (K, { w, h, H }) => { for (let i = 0; i < 3; i++) K.box(w - i * .6, H * (i + 1) / 3, h * (3 - i) / 3, 0, H * (i + 1) / 6, -h / 2 + h * (3 - i) / 6, C.stone[i % 2 ? 3 : 1]); K.box(w * .4, .04, h, 0, H + .01, 0, C.cloth); return "box"; });
  P("high_seat_pillars", "Piliers du haut-siège", "Carved high-seat pillars", 3, 3, "e", "bf", 12, "piliers sculptés haut-siège dragon pillars carved", (K, { w, h, H }) => {
    const d = Math.min(w, h) * .7; K.box(d + .4, .6, d + .4, 0, .3, 0, C.stone[2]); K.cyl(d, H - 1.6, 0, .6 + (H - 1.6) / 2, 0, C.oak, 0, 0, 0, 8);
    for (let i = 0; i < 5; i++) K.cyl(d + .2, .25, 0, 1.5 + i * (H - 3) / 4, 0, C.wood[3], 0, .4 * i, 0, 8);
    K.box(d * .8, .9, d * 1.8, 0, H - .6, d * .3, C.oak); K.box(d * .6, .5, d * .6, 0, H - .2, d * 1.1, C.wood[3]); K.cone(.4, .6, 0, H + .2, d * .5, C.oak, 4); return "cyl";
  });
  P("central_hearth", "Foyer central", "Long central hearth", 16, 4, "r", "h", 1.5, "foyer central feu long long fire hearth", (K, o) => {
    const { w, h, H, r } = o; for (const sz of [-1, 1]) for (let x = -w / 2; x < w / 2; x += 1.6) K.box(1.5, H, .7, x + .8, H / 2, sz * (h / 2 - .35), pick(C.stone, r));
    for (const sx of [-1, 1]) K.box(.7, H, h, sx * (w / 2 - .35), H / 2, 0, C.stone[2]); K.box(w - 1.4, .2, h - 1.4, 0, .1, 0, C.ember);
    for (let i = 0; i < 4; i++) { const x = -w * .35 + i * w * .23; K.cyl(.4, w * .2, x, .35, 0, C.bark, 0, .3 * i, H2, 6); flame(K, o, x, .4, (r() - .5) * .6, 1.2, C.flame, i % 2 ? 0 : 1); } return "box";
  });
  P("feast_table", "Table de festin", "Feast table with food", 16, 4, "r", "cd", 3, "table de festin banquet feast table", (K, { w, h, H, r }) => {
    table(K, w, h, H); K.box(w * .8, .03, 1.2, 0, H + .02, 0, C.cloth); K.blob(1, 2.2, 1.1, 1.4, 0, H + .5, 0, "#8a4a2a"); K.cyl(2.6, .12, 0, H + .06, 0, C.silver, 0, 0, 0, 10);
    for (let i = 0; i < 7; i++) { const x = -w * .42 + i * w * .14; if (Math.abs(x) < 1.5) continue; for (const sz of [-1, 1]) { K.cyl(1, .08, x, H + .04, sz * h * .3, "#cfc4ad", 0, 0, 0, 10); cylUp(K, .35, .7, x + .5, H, sz * h * .25, i % 2 ? C.gold : C.silver, 6); } }
    for (let i = 0; i < 4; i++) K.blob(i, .8, .5, .8, (r() - .5) * w * .6, H + .25, (r() - .5) * .4, pick([C.bread, "#c46a3a", "#8aa03e"], r));
    for (const sz of [-1, 1]) { K.box(w * .9, .25, .9, 0, 1.6, sz * (h / 2 + .7), C.wood[1]); for (const sx of [-1, 0, 1]) K.box(.3, 1.5, .7, sx * w * .4, .75, sz * (h / 2 + .7), C.wood[2]); }
    return "box";
  });
  P("banners", "Bannières et tapisseries", "Banners and tapestries", 6, 1, "r", "", 10, "bannières tapisseries étendards banners tapestries", (K, { w, h, H, r }) => {
    K.box(w, .2, .2, 0, H - .1, 0, C.wood[2]); for (const sx of [-1, 1]) { K.box(.3, H, .3, sx * (w / 2 - .15), H / 2, 0, C.wood[2]); K.ball(.45, sx * (w / 2 - .15), H + .2, 0, C.gold); }
    const col = pick([C.cloth, C.blue, C.green, C.purple], r); K.box(w - 1, H * .7, .12, 0, H - .2 - H * .35, 0, col); K.cone(w - 1, 1, 0, H * .3 - .7, 0, col, 3, PI); K.box(w * .35, w * .35, .16, 0, H * .65, 0, C.gold, 0, 0, PI / 4); return "box";
  });
  P("wall_shields", "Boucliers au mur", "Shields on the wall", 8, 1, "r", "", 7, "boucliers panoplie shields wall", (K, { w, H, r }) => {
    K.box(w, H * .6, .3, 0, H * .55, -.2, C.wood[2]); for (const sx of [-1, 1]) K.box(.35, H, .35, sx * (w / 2 - .2), H / 2, -.2, C.wood[2]);
    for (let i = 0; i < 3; i++) { const x = -w * .3 + i * w * .3; K.cyl(2, .2, x, H * .6, .1, pick([C.cloth, C.blue, "#c9a23e", C.green], r), H2, 0, 0, 12); K.cyl(.5, .3, x, H * .6, .2, C.iron, H2, 0, 0, 8); }
    K.rod(-w * .4, H * .3, .3, w * .4, H * .9, .3, .12, C.wood[3], 4); K.rod(-w * .4, H * .9, .3, w * .4, H * .3, .3, .12, C.wood[3], 4); return "box";
  });
  P("trophy_heads", "Trophées de chasse", "Mounted trophy heads", 4, 1, "r", "", 8, "trophées têtes empaillées hure trophy heads mounted", (K, { w, H }) => {
    K.box(.35, H * .8, .35, 0, H * .4, -.2, C.wood[2]); K.box(w * .5, w * .55, .2, 0, H * .8, 0, C.wood[1]); K.blob(1, 1.1, 1.1, 1.6, 0, H * .8, .7, "#5a4030");
    for (const s of [-1, 1]) { K.rod(s * .3, H * .85, .4, s * 1.4, H * 1.1, .3, .14, C.bone, 4); K.rod(s * .9, H * .95, .35, s * 1, H * 1.2, .5, .1, C.bone, 4); K.cone(.15, .5, s * .3, H * .65, 1.3, C.bone, 4); } return "box";
  });
  P("fur_rug", "Peaux et tapis", "Fur hides and rugs", 8, 6, "e", "", .1, "peaux fourrures tapis rug fur hide", (K, { w, h, H }) => {
    K.cyl(w * .85, H, 0, H / 2, 0, C.fur, 0, 0, 0, 10, h * .8); for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.cyl(1.4, H, sx * w * .38, H / 2, sz * h * .35, C.fur, 0, 0, 0, 6);
    K.blob(1, 1.4, .6, 1.3, w * .46, .25, 0, "#6a5040"); K.cyl(w * .6, .03, 0, H + .01, 0, "#a08060", 0, 0, 0, 10, h * .5); return "cyl";
  });
  P("candelabra", "Candélabre", "Standing candelabra", 2, 2, "e", "", 6, "candélabre chandelier pied candelabra", (K, o) => {
    const { H } = o; K.cyl(1.2, .2, 0, .1, 0, C.brass, 0, 0, 0, 8); K.cyl(.2, H - 1, 0, (H - 1) / 2, 0, C.brass, 0, 0, 0, 6);
    for (const sx of [-1, 0, 1]) { if (sx) K.rod(0, H - 1.4, 0, sx * .8, H - 1, 0, .12, C.brass, 4); K.cyl(.4, .12, sx * .8, H - 1, 0, C.brass, 0, 0, 0, 6); candle(K, o, sx * .8, H - .95, 0, 1, sx ? 0 : .8); } return "cyl";
  });
  P("brazier_stand", "Brasero sur pied", "Brazier stand", 3, 3, "e", "h", 4.5, "brasero pied vasque brazier stand", (K, o) => {
    const { w, H } = o; K.cyl(w * .5, .3, 0, .15, 0, C.brass, 0, 0, 0, 8); K.cyl(.35, H * .75, 0, H * .375, 0, C.brass, 0, 0, 0, 6); K.cone(w * .8, H * .25, 0, H * .85, 0, C.brass, 10);
    K.cyl(w * .78, .2, 0, H * .95, 0, C.ember, 0, 0, 0, 10); flame(K, o, 0, H * .95, 0, 1.3); return "cyl";
  });
  P("armour_stand", "Mannequin d'armure", "Armour stand", 2, 2, "r", "c", 6, "armure mannequin cotte de mailles armour stand armor", (K, { w, H }) => {
    K.box(w * .8, .25, w * .8, 0, .12, 0, C.wood[2]); K.box(.25, H * .4, .25, 0, H * .2, 0, C.wood[2]); K.box(1.4, H * .35, .9, 0, H * .55, 0, C.silver); K.box(1.6, .4, 1, 0, H * .72, 0, "#9a9a92");
    K.box(1.5, H * .15, 1, 0, H * .35, 0, "#8a8a84"); K.ball(.8, 0, H * .87, 0, C.silver); K.box(.9, .15, .9, 0, H * .87 - .2, 0, "#9a9a92"); K.box(.12, .5, .2, 0, H * .9, .4, C.black); return "box";
  });
  P("statue_plinth", "Statue sur socle", "Statue on a plinth", 4, 4, "r", "bf", 10, "statue socle sculpture plinth", (K, { w, h, H }) => {
    statue(K, w, h, H, C.marble, (y0, fh) => { K.rod(w * .32, y0 + fh * .4, 0, w * .32, y0 + fh * 1.05, 0, .14, C.marble, 4); }); return "box";
  });
  P("fountain", "Fontaine", "Fountain", 10, 10, "e", "bw", 4, "fontaine bassin vasque fountain basin", (K, { w, h, H }) => {
    const d = Math.min(w, h); ring(K, d * .92, .8, .45, C.marble, 16); K.cyl(d * .85, .1, 0, .7, 0, C.water, 0, 0, 0, 16);
    K.cyl(1, H * .8, 0, H * .4, 0, C.marble, 0, 0, 0, 8); K.cyl(d * .35, .3, 0, H * .7, 0, C.marble, 0, 0, 0, 12); K.cyl(d * .3, .06, 0, H * .72 + .14, 0, C.water, 0, 0, 0, 12); K.ball(.8, 0, H, 0, C.marble);
    for (let i = 0; i < 4; i++) { const a = i / 4 * PI * 2; K.rod(Math.cos(a) * d * .17, H * .72, Math.sin(a) * d * .17, Math.cos(a) * d * .3, .7, Math.sin(a) * d * .3, .12, "#a8d0e0", 3); } return "cyl";
  });
  P("orange_tree", "Oranger en pot", "Potted orange tree", 3, 3, "e", "c", 6, "oranger arbre en pot plante potted orange tree plant", (K, { w, H, r }) => {
    K.cyl(w * .6, H * .25, 0, H * .125, 0, "#b06a42", 0, 0, 0, 8); K.cyl(w * .55, .05, 0, H * .25, 0, C.earth, 0, 0, 0, 8); K.cyl(.3, H * .4, 0, H * .45, 0, C.bark, 0, 0, 0, 6);
    K.blob(1, w * .9, H * .45, w * .9, 0, H * .78, 0, C.leaf[1]); for (let i = 0; i < 7; i++) { const a = r() * 6.28; K.ball(.35, Math.cos(a) * w * .4, H * (.65 + r() * .25), Math.sin(a) * w * .4, "#e8902a"); } return "cyl";
  });
  P("gallery_rail", "Galerie à balustrade", "Gallery with railing", 16, 3, "r", "", 9, "galerie tribune balcon balustrade gallery balcony railing", (K, { w, h, H }) => {
    const y = H * .7; for (let x = -w / 2 + .4; x <= w / 2; x += w / 4 - .2) for (const sz of [-1, 1]) if (sz < 0 || true) K.box(.5, y, .5, x, y / 2, sz * (h / 2 - .3), C.wood[2]);
    K.box(w, .4, h, 0, y, 0, C.wood[1]); K.box(w, .25, .25, 0, H, h / 2 - .1, C.wood[2]); for (let x = -w / 2 + .3; x < w / 2; x += .8) K.box(.15, H - y, .15, x, y + (H - y) / 2, h / 2 - .1, C.wood[3]); return "box";
  });
  P("war_table", "Table de guerre", "War table with map", 8, 5, "r", "c", 3, "table de guerre carte stratégie war table map", (K, { w, h, H, r }) => {
    table(K, w, h, H, C.oak); K.box(w - 1, .04, h - 1, 0, H + .02, 0, C.parch); for (let i = 0; i < 4; i++) K.box(r() * 2 + .5, .02, .15, (r() - .5) * w * .5, H + .05, (r() - .5) * h * .5, C.blue, r() * 3);
    for (let i = 0; i < 8; i++) { const x = (r() - .5) * (w - 2), z = (r() - .5) * (h - 2); cylUp(K, .3, .4, x, H, z, i % 2 ? C.cloth : C.blue, 6); K.cone(.3, .3, x, H + .55, z, i % 2 ? C.cloth : C.blue, 5); }
    candle(K, { G: { cone() {} }, spots: [] }, w * .4, H, h * .35); return "box";
  });
  P("tribute_pile", "Tribut et coffres", "Tribute pile and treasure chests", 6, 5, "r", "", 2.5, "tribut trésor coffres or tribute treasure chests gold", (K, { w, h, H, r }) => {
    chest(K, 2.2, 1.4, H * .8, -w * .25, -h * .2, C.wood[1], .2); chest(K, 1.8, 1.2, H * .7, w * .3, h * .2, C.oak, -.4); K.blob(2, 2, H * .5, 1.6, 0, H * .1, h * .1, C.gold); coins(K, r, 0, 0, w * .4, 20);
    K.cyl(.9, 1.1, -w * .3, .55, h * .3, C.silver, 0, 0, 0, 8); K.blob(1, .9, .4, .5, w * .1, .4, -h * .3, C.purple); return "box";
  });
  P("hnefatafl", "Table de hnefatafl", "Hnefatafl board", 3, 3, "r", "", 2.5, "hnefatafl tafl échecs jeu de plateau board game", (K, { w, h, H, r }) => {
    table(K, w * .8, h * .8, H); K.box(w * .6, .1, h * .6, 0, H + .05, 0, "#c8a878"); for (let i = 0; i < 12; i++) { const x = (Math.floor(r() * 7) - 3) * w * .08, z = (Math.floor(r() * 7) - 3) * h * .08; cylUp(K, .22, .3, x, H + .1, z, i < 8 ? C.black : C.bone, 6); }
    cylUp(K, .3, .5, 0, H + .1, 0, C.gold, 6); return "box";
  });
  P("harp", "Harpe", "Harp", 2, 3, "r", "", 5, "harpe lyre harp", (K, { h, H }) => {
    K.box(.8, .3, 1.2, 0, .15, -h * .25, C.wood[3]); K.rod(0, .3, -h * .3, 0, H, -h * .2, .3, C.wood[3], 5); K.rod(0, H, -h * .2, 0, H * .6, h * .4, .25, C.wood[3], 5); K.rod(0, .3, -h * .3, 0, H * .6, h * .4, .3, C.wood[3], 5);
    for (let i = 1; i < 7; i++) { const t = i / 7; K.rod(0, .3 + t * (H * .6 - .3), -h * .3 + t * h * .7, 0, H - t * H * .4, -h * .2 + t * h * .6, .04, C.gold, 3); } return "box";
  });
  P("canopy_bed", "Lit à baldaquin", "Canopy bed", 7, 8, "r", "b", 8, "lit à baldaquin lit royal canopy bed four-poster", (K, { w, h, H }) => {
    K.box(w, 1.2, h, 0, .6, 0, C.oak); K.box(w - .4, .6, h - .4, 0, 1.5, 0, C.linen); K.box(w - .3, .3, h * .6, 0, 1.9, h * .15, C.purple); for (const sx of [-1, 1]) K.box(w * .35, .4, 1, sx * w * .2, 2, -h / 2 + .9, "#f4efe2");
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box(.35, H, .35, sx * (w / 2 - .2), H / 2, sz * (h / 2 - .2), C.oak);
    for (const sz of [-1, 1]) K.box(w, .4, .3, 0, H - .2, sz * (h / 2 - .2), C.oak); for (const sx of [-1, 1]) K.box(.3, .4, h, sx * (w / 2 - .2), H - .2, 0, C.oak); K.box(w, .4, h * .3, 0, H - .25, -h * .35, C.purple);
    for (const sx of [-1, 1]) K.box(.15, H - 2, h * .3, sx * (w / 2 - .1), H / 2 + .5, -h * .3, C.purple); K.box(w, H * .55, .3, 0, H * .5, -h / 2 + .15, C.oak); return "box";
  });
  P("dressing_screen", "Paravent", "Dressing screen", 6, 1, "r", "bf", 6, "paravent écran dressing screen", (K, { w, H, r }) => {
    const pw = w / 3, col = pick(["#c8a878", "#a85a4a", "#7a8a6a"], r); for (let i = 0; i < 3; i++) { const x = -w / 2 + (i + .5) * pw, ry = i === 1 ? 0 : (i ? -.35 : .35); K.box(pw - .1, H - .4, .15, x, H / 2 + .1, i === 1 ? 0 : .5, col, ry); K.box(pw - .05, .2, .25, x, H, i === 1 ? 0 : .5, C.wood[3], ry); for (const t of [-1, 1]) K.box(.2, H, .2, x + t * pw * .45 * Math.cos(ry), H / 2, (i === 1 ? 0 : .5) + t * pw * .45 * Math.sin(ry), C.wood[3]); }
    return "box";
  });
  P("heavy_curtains", "Lourdes tentures", "Heavy curtains", 10, 1, "r", "", 10, "tentures rideaux draperies curtains drapes", (K, { w, H, r }) => {
    K.cyl(.3, w, 0, H - .2, 0, C.brass, 0, 0, H2, 6); const col = pick([C.cloth, C.purple, C.blue], r);
    for (let i = 0; i < 9; i++) { const x = -w / 2 + (i + .5) * w / 9, open = Math.abs(x) < w * .15; if (open) continue; K.box(w / 9 + .1, H - .4, .4 + (i % 2) * .2, x, (H - .4) / 2, (i % 2) * .15, col); }
    for (const sx of [-1, 1]) K.cyl(.5, .3, sx * w * .25, H * .45, .3, C.gold, 0, 0, 0, 6); return "box";
  });
  P("great_chandelier", "Grand lustre", "Great chandelier", 8, 8, "e", "h", 10, "grand lustre chandelier", (K, o) => {
    const { w, h, H } = o, d = Math.min(w, h) * .8, y = H - 2.2;
    ring(K, d, .3, y, C.brass, 14); ring(K, d * .5, .25, y + .8, C.brass, 10); K.rod(0, y - .6, 0, 0, H, 0, .2, C.brass, 4); K.ball(.7, 0, y - .6, 0, C.brass);
    for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; K.rod(0, y - .3, 0, Math.cos(a) * d / 2, y, Math.sin(a) * d / 2, .1, C.brass, 3); }
    for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; candle(K, o, Math.cos(a) * d / 2, y + .15, Math.sin(a) * d / 2, 1, i % 3 ? 0 : .9); }
    for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; candle(K, o, Math.cos(a) * d * .25, y + .95, Math.sin(a) * d * .25, .9); } return "cyl";
  });
  same("weapon_rack");

  /* ---------- Temple and chapel ---------- */
  R("temple", "Temple et chapelle", "Temple and chapel");
  P("altar", "Autel", "Altar", 6, 3, "r", "c", 3.5, "autel maître-autel altar", (K, o) => {
    const { w, h, H } = o; K.box(w, H * .85, h, 0, H * .425, 0, C.marble); K.box(w + .4, H * .15, h + .4, 0, H * .92, 0, C.stone[3]); K.box(w * .5, H * .7, .08, 0, H * .55, h / 2 + .22, C.cloth); K.box(w * .5, .03, h + .4, 0, H + .02, 0, C.cloth);
    for (const sx of [-1, 1]) { cylUp(K, .5, .3, sx * w * .38, H, 0, C.gold, 8); candle(K, o, sx * w * .38, H + .3, 0, 1.4, .5); } K.box(1.2, .25, .9, 0, H + .12, 0, "#6a2a22"); K.box(.12, 1.4, .12, 0, H + .7, -h * .25, C.gold); return "box";
  });
  P("pews", "Bancs d'église", "Pews", 10, 3, "r", "dc", 3, "bancs d'église prie-dieu pews", (K, { w, h, H }) => {
    K.box(w, .25, h * .5, 0, H * .5, h * .05, C.wood[1]); K.box(w, H * .5, .2, 0, H * .75, -h * .25, C.wood[1]); for (const sx of [-1, 1]) K.box(.3, H, h * .7, sx * (w / 2 - .15), H / 2, -h * .05, C.wood[2]);
    K.box(w - .6, .2, .5, 0, .3, h * .38, C.wood[2]); return "box";
  });
  P("lectern", "Lutrin", "Lectern with holy book", 2, 2, "r", "", 4, "lutrin pupitre livre saint lectern holy book", (K, { H }) => {
    K.box(1.2, .25, 1.2, 0, .12, 0, C.oak); K.box(.4, H * .75, .4, 0, H * .4, 0, C.oak); K.box(1.6, .2, 1.2, 0, H * .82, 0, C.oak, 0, .4); K.box(1.4, .2, 1, 0, H * .9, .05, C.parch, 0, .4); K.box(.06, .22, 1, 0, H * .92, .05, C.cloth, 0, .4); return "box";
  });
  P("pulpit", "Chaire", "Pulpit", 4, 4, "r", "c", 5, "chaire ambon pulpit", (K, { w, h, H }) => {
    K.cyl(Math.min(w, h) * .7, H * .5, 0, H * .25 + H * .35, -h * .1, C.oak, 0, 0, 0, 8); K.cyl(.8, H * .35, 0, H * .175, -h * .1, C.oak, 0, 0, 0, 8); K.cyl(Math.min(w, h) * .75, .25, 0, H * .85, -h * .1, C.wood[3], 0, 0, 0, 8);
    for (let i = 0; i < 3; i++) K.box(1.2, (i + 1) * H * .12, 1, w * .3, (i + 1) * H * .06, h * .2 + i * -.5, C.wood[1]); return "box";
  });
  P("idol_statue", "Statue de dieu, idole", "God statue or idol", 5, 5, "r", "bf", 10, "statue dieu idole divinité god statue idol", (K, { w, h, H }) => {
    statue(K, w, h, H, C.gold, (y0, fh) => { for (const sx of [-1, 1]) K.box(w * .5, fh * .08, .2, sx * w * .45, y0 + fh * .7, 0, C.gold, 0, 0, sx * .5); K.cone(w * .5, fh * .2, 0, y0 + fh * 1.05, 0, C.gold, 6); }); return "box";
  });
  P("votive_candles", "Bougies votives", "Votive candle stands", 4, 2, "r", "", 3, "bougies votives cierges votive candles", (K, o) => {
    const { w, h, H } = o; for (let i = 0; i < 3; i++) K.box(w, .2, h * (1 - i * .25), 0, H * (.4 + i * .25), -h * .1 * i, C.iron);
    legs(K, w, h, H * .4, .2, C.iron, .15); for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j++) candle(K, o, -w * .4 + j * w * .2, H * (.4 + i * .25) + .1, h * .25 - h * .12 * i - .2 * i, .8, i === 1 && j === 2 ? 1 : 0); return "box";
  });
  P("hanging_censer", "Encensoir suspendu", "Hanging censer", 3, 3, "r", "", 7, "encensoir suspendu censer thurible", (K, { w, H }) => {
    K.box(.35, H, .35, -w / 2 + .3, H / 2, 0, C.iron); K.box(w * .8, .2, .2, -w * .1, H - .1, 0, C.iron); K.rod(w * .25, H - .2, 0, w * .25, H * .5, 0, .06, C.brass, 3);
    K.ball(1, w * .25, H * .45, 0, C.brass); K.cone(.7, .5, w * .25, H * .45 + .6, 0, C.brass, 6); for (let i = 0; i < 3; i++) K.blob(i, .7 - i * .15, .5, .7 - i * .15, w * .25 + i * .2, H * .45 + 1.2 + i * .5, 0, "#d8d4cc"); return "box";
  });
  P("incense_burner", "Brûle-parfum", "Incense burner", 2, 2, "e", "", 2.5, "brûle-parfum encens incense burner", (K, { H }) => {
    for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2; K.rod(Math.cos(a) * .6, 0, Math.sin(a) * .6, Math.cos(a) * .3, H * .5, Math.sin(a) * .3, .12, C.brass, 4); }
    K.cyl(1.2, .5, 0, H * .55, 0, C.brass, 0, 0, 0, 8); for (let i = 0; i < 3; i++) K.blob(i, .6, .5, .6, i * .15, H * .8 + i * .5, 0, "#d8d4cc"); return "cyl";
  });
  P("offering_bowls", "Coupes d'offrandes", "Offering bowls", 4, 2, "r", "", 2, "coupes offrandes fruits offering bowls", (K, { w, h, H, r }) => {
    K.box(w, H * .8, h, 0, H * .4, 0, C.stone[3]); for (let i = 0; i < 3; i++) { const x = -w * .3 + i * w * .3; K.cyl(1, .35, x, H * .8 + .17, 0, C.brass, 0, 0, 0, 10); K.blob(i, .7, .35, .7, x, H * .8 + .4, 0, pick(["#c46a3a", "#8aa03e", C.bread, C.gold], r)); } return "box";
  });
  P("holy_font", "Bénitier, fonts", "Font or holy basin", 4, 4, "e", "c", 3.5, "bénitier fonts baptismaux font basin", (K, { w, H }) => {
    K.cyl(w * .4, .4, 0, .2, 0, C.marble, 0, 0, 0, 8); K.cyl(w * .25, H * .6, 0, H * .3 + .2, 0, C.marble, 0, 0, 0, 8); K.cyl(w * .85, H * .3, 0, H * .85, 0, C.marble, 0, 0, 0, 10); K.cyl(w * .7, .05, 0, H + .02, 0, C.water, 0, 0, 0, 10); return "cyl";
  });
  P("sacred_pool", "Bassin sacré", "Sacred pool", 12, 8, "e", "w", .4, "bassin sacré piscine sainte sacred pool", (K, { w, h, H }) => {
    K.cyl(w * .9, .08, 0, .04, 0, "#6aa0b0", 0, 0, 0, 18, h * .9); for (let i = 0; i < 18; i++) { const a = i / 18 * PI * 2, b = (i + 1) / 18 * PI * 2; K.rod(Math.cos(a) * w * .46, H / 2, Math.sin(a) * h * .46, Math.cos(b) * w * .46, H / 2, Math.sin(b) * h * .46, .8, C.marble, 4); }
    for (let i = 0; i < 3; i++) K.cyl(1, .05, (i - 1) * w * .2, .1, (i % 2 - .5) * h * .3, "#e8dcc0", 0, 0, 0, 6); return "cyl";
  });
  P("reliquary", "Reliquaire", "Reliquary", 2, 2, "r", "", 3, "reliquaire châsse relique reliquary relic", (K, { w, h, H }) => {
    K.box(w * .8, H * .6, h * .8, 0, H * .3, 0, C.stone[3]); K.box(w * .7, H * .25, h * .5, 0, H * .6 + H * .125, 0, C.gold); K.cone(w * .7, H * .2, 0, H * .95, 0, C.gold, 4, PI / 4); K.ball(.3, 0, H + .1, 0, "#a8342a"); return "box";
  });
  P("donation_chest", "Tronc des offrandes", "Donation chest", 2, 2, "r", "", 2.5, "tronc offrandes aumônes donation chest alms box", (K, { w, h, H }) => {
    K.box(.6, H * .6, .6, 0, H * .3, 0, C.oak); K.box(w * .8, H * .4, h * .8, 0, H * .8, 0, C.oak); K.box(w * .85, .15, h * .85, 0, H, 0, C.iron); K.box(.6, .05, .12, 0, H + .08, 0, C.black); K.box(.25, .3, .08, 0, H * .8, h * .42, C.brass); return "box";
  });
  P("bell_rope", "Cloche et corde", "Bell and bell rope", 3, 3, "r", "", 12, "cloche corde clocher bell rope", (K, { w, H }) => {
    for (const sx of [-1, 1]) K.box(.4, H, .4, sx * (w / 2 - .2), H / 2, 0, C.oak); K.box(w, .5, .5, 0, H - .25, 0, C.oak);
    K.cone(2.2, 2, 0, H - 1.6, 0, C.brass, 10); K.cyl(2.3, .2, 0, H - 2.6, 0, C.brass, 0, 0, 0, 10); K.rod(.6, H - .5, 0, .6, 1.2, 0, .1, C.rope, 3); K.cyl(.3, .6, .6, 1, 0, C.cloth, 0, 0, 0, 6); return "box";
  });
  P("choir_screen", "Jubé", "Choir screen", 14, 1.5, "r", "b", 9, "jubé clôture de chœur choir screen rood screen", (K, { w, h, H }) => {
    K.box(w, .6, h, 0, .3, 0, C.oak); K.box(w, H * .25, h * .6, 0, .6 + H * .125, 0, C.oak); K.box(w, .6, h, 0, H - .3, 0, C.oak);
    for (let x = -w / 2 + .3; x <= w / 2; x += 1) K.box(.25, H - .9, .25, x, H / 2, 0, C.wood[3]); for (let x = -w / 2 + .8; x < w / 2; x += 1) K.box(.6, .6, .1, x, H - 1, 0, C.wood[3], 0, 0, PI / 4);
    K.box(.2, 2, .2, 0, H + 1, 0, C.gold); K.box(1.2, .2, .2, 0, H + 1.4, 0, C.gold); return "box";
  });
  P("prayer_mats", "Coussins de prière", "Kneeling cushions and prayer mats", 6, 4, "r", "", .2, "coussins prière tapis de prière prayer mats cushions", (K, { w, h, r }) => {
    for (let i = 0; i < 3; i++) { const x = -w * .3 + i * w * .3, col = pick([C.cloth, C.blue, C.green, "#a07a3a"], r); K.box(w * .25, .06, h * .7, x, .03, 0, col); K.box(w * .2, .3, h * .2, x, .2, -h * .2, col === C.cloth ? "#a85a4a" : C.cloth); } return "box";
  });
  P("tomb_slab", "Dalle de tombeau", "Floor tomb slab", 4, 7, "r", "", .2, "dalle tombeau pierre tombale tomb slab", (K, { w, h, H }) => {
    K.box(w, H, h, 0, H / 2, 0, C.stone[3]); K.box(w * .5, .05, h * .7, 0, H + .02, 0, C.brass); K.box(w * .25, .06, w * .25, 0, H + .03, -h * .25, C.stone[3]); for (const sz of [-1, 1]) K.box(w * .9, .04, .12, 0, H + .02, sz * h * .45, C.stone[4]); return "box";
  });
  P("rune_stones", "Pierres runiques", "Rune stones", 6, 3, "r", "b", 7, "pierres runiques runes menhir rune stones", (K, { w, h, H, r }) => {
    for (let i = 0; i < 3; i++) { const x = -w * .32 + i * w * .32, sh = H * (.6 + r() * .4); K.box(1.4, sh, .9, x, sh / 2, (r() - .5) * h * .3, C.stone[i % 4], (r() - .5) * .3); for (let j = 0; j < 4; j++) K.box(.12, sh * .5, .05, x - .3 + j * .2, sh * .45, .48, "#a0482e"); } return "box";
  });
  P("blot_stone", "Pierre de sacrifice", "Blót sacrifice stone", 5, 4, "r", "c", 2.5, "pierre de sacrifice blót sacrifice stone", (K, { w, h, H }) => {
    K.rock(2, w, H * 1.6, h, 0, 0, 0, C.stone[4]); K.cyl(1.4, .4, w * .1, H * .95, 0, C.brass, 0, 0, 0, 8); K.cyl(1.2, .05, w * .1, H * 1.15, 0, C.blood, 0, 0, 0, 8); K.cyl(2.4, .04, -w * .1, .03, h * .4, C.blood, 0, 0, 0, 10, 1.4); return "box";
  });
  P("sacred_tree", "Arbre sacré", "Sacred tree growing indoors", 10, 10, "e", "bf", 18, "arbre sacré frêne yggdrasil sacred tree", (K, { w, h, H, r }) => {
    K.cyl(2.2, H * .55, 0, H * .275, 0, C.bark, 0, 0, 0, 8); for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; K.rod(0, 1.2, 0, Math.cos(a) * w * .4, 0, Math.sin(a) * h * .4, .7, C.bark, 4); }
    for (let i = 0; i < 6; i++) { const a = r() * 6.28; K.blob(i, w * .5, H * .25, h * .5, Math.cos(a) * w * .2, H * (.65 + r() * .2), Math.sin(a) * h * .2, pick(C.leaf, r)); }
    ring(K, w * .5, .6, .3, C.stone[2], 10); return "cyl";
  });
  P("light_shaft", "Rayon de lumière", "Shaft of light from a high window", 6, 6, "e", "", 12, "rayon de lumière vitrail light shaft sunbeam", (K, o) => {
    const { w, h, H } = o; K.cyl(w * .8, .03, 0, .02, 0, "#f4e6b0", 0, 0, 0, 12, h * .8); for (let i = 0; i < 6; i++) K.box(.12, .12, .12, (Math.sin(i * 7) * w * .25), H * (.2 + i * .12), Math.cos(i * 5) * h * .25, "#fff6d0");
    o.G.cyl(w * .7, H, 0, H / 2, 0, "#fff0c0", 0, 0, 0, 10, h * .7); o.spots.push([0, 0, w * 1.4, h * 1.4]); return "cyl";
  });
  P("vestry_wardrobe", "Armoire de sacristie", "Vestry wardrobe with vestments", 5, 2, "r", "bf", 7, "armoire sacristie vêtements liturgiques vestry wardrobe vestments", (K, { w, h, H }) => {
    K.box(w, H - .4, h, 0, (H - .4) / 2 + .2, 0, C.oak); K.box(w + .3, .4, h + .2, 0, H - .1, 0, C.wood[2]); K.box(w * .45, H - 1.2, .1, -w * .22, H / 2, h / 2 + .06, C.wood[3], .9);
    K.box(.8, H * .6, .4, -w * .25, H * .5, h * .1, C.linen); K.box(.8, H * .6, .4, -w * .1, H * .5, h * .1, C.purple); return "box";
  });
  P("scribe_desk", "Pupitre de copiste", "Scribe's desk", 4, 3, "r", "c", 4, "pupitre copiste scriptorium scribe desk", (K, { w, h, H }) => {
    legs(K, w * .8, h * .6, H * .7, .3, C.oak); K.box(w * .85, .2, h * .7, 0, H * .72, 0, C.oak, 0, .35); K.box(w * .5, .05, h * .4, 0, H * .78, .1, C.parch, 0, .35);
    K.cyl(.3, .4, w * .35, H * .85, -h * .2, C.black, 0, 0, 0, 6); K.rod(w * .35, H * .9, -h * .2, w * .45, H * 1.2, -h * .25, .06, C.linen, 3); stool(K, 0, h * .45, H * .45); return "box";
  });
  P("summoning_circle", "Cercle d'invocation", "Summoning circle", 10, 10, "e", "h", .1, "cercle d'invocation pentacle summoning circle pentagram", (K, o) => {
    const { w, h } = o, d = Math.min(w, h); ring(K, d * .95, .18, .04, C.arcane, 20); ring(K, d * .78, .12, .04, C.arcane, 18); o.G.cyl(d * .95, .05, 0, .06, 0, C.arcane, 0, 0, 0, 20);
    for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2 - H2, b = (i + 2) / 5 * PI * 2 - H2; K.rod(Math.cos(a) * d * .39, .04, Math.sin(a) * d * .39, Math.cos(b) * d * .39, .04, Math.sin(b) * d * .39, .12, C.arcane, 3); candle(K, o, Math.cos(a) * d * .47, 0, Math.sin(a) * d * .47, 1, 0); }
    o.spots.push([0, 0, d * 1.4, d * 1.4]); return "cyl";
  });
  P("sacrifice_table", "Table sacrificielle", "Sacrificial table with blood channels", 7, 3, "r", "c", 3, "table sacrificielle autel sanglant sacrificial table", (K, { w, h, H }) => {
    K.box(w, H * .85, h, 0, H * .425, 0, C.dstone); K.box(w + .3, H * .15, h + .3, 0, H * .92, 0, C.stone[4]); for (const t of [-.3, .3]) K.box(w * .9, .04, .15, 0, H + .01, t * h, C.blood);
    K.box(.15, .04, h * .7, w * .42, H + .01, 0, C.blood); K.cyl(1.4, .05, w * .5 + .6, .03, 0, C.blood, 0, 0, 0, 10); K.box(.9, .06, .15, -w * .2, H + .05, 0, C.silver, .4); return "box";
  });

  /* ---------- Mage's tower and library ---------- */
  R("mage", "Tour du mage et bibliothèque", "Mage's tower and library");
  P("bookshelves", "Hautes bibliothèques", "Tall bookshelves", 8, 2, "r", "bf", 9, "bibliothèque étagères livres bookshelves bookcase books", (K, { w, h, H, r }) => { for (const y of shelves(K, w, h, H, 5)) books(K, r, -w / 2 + .35, w / 2 - .35, y, .1, h * .7, (H - .5) / 5 - .3); return "box"; });
  P("library_ladder", "Échelle de bibliothèque", "Rolling library ladder", 2, 6, "r", "", 9, "échelle de bibliothèque escabeau library ladder", (K, { w, h, H }) => {
    const a = Math.atan2(h * .8, H), len = Math.hypot(h * .8, H); for (const sx of [-1, 1]) K.box(.25, len, .25, sx * (w / 2 - .15), H / 2, 0, C.wood[3], 0, -a); for (let i = 1; i < 8; i++) { const t = i / 8; K.box(w - .2, .15, .2, 0, t * H, h * .4 - t * h * .8, C.wood[2]); }
    for (const sx of [-1, 1]) K.cyl(.4, .2, sx * (w / 2 - .15), .2, h * .4, C.brass, 0, 0, H2, 8); K.rod(-w, H, -h * .4, w, H, -h * .4, .12, C.brass, 4); return "box";
  });
  P("book_piles", "Piles de livres", "Book piles", 4, 4, "r", "d", 1.5, "piles de livres tas de livres book piles stacks", (K, { w, h, H, r }) => {
    const cols = ["#7a2a22", "#3e5a7a", "#4f6b45", "#6e5232", "#5e3f6e", "#a07a3a"]; for (let p = 0; p < 4; p++) { const x = (p % 2 - .5) * w * .5, z = (p < 2 ? -1 : 1) * h * .22, n = 2 + Math.floor(r() * 4); for (let i = 0; i < n; i++) K.box(1.3 + r() * .3, .3, 1 + r() * .2, x, .15 + i * .3, z, pick(cols, r), r() * .5); }
    K.box(1.4, .08, 1, w * .1, .05, h * .4, C.parch, .6); void H; return "box";
  });
  P("reading_desk", "Bureau de lecture", "Reading desk with candle", 5, 3, "r", "c", 3, "bureau table de lecture reading desk", (K, o) => {
    const { w, h, H, r } = o; table(K, w, h - 1, H, C.oak, C.wood[2]); K.box(2, .12, 1.4, 0, H + .06, -.4, C.parch, .1); K.box(.08, .14, 1.4, 0, H + .1, -.4, C.cloth, .1);
    books(K, r, -w * .45, -w * .2, H, -.8, 1, 1); candle(K, o, w * .35, H, -.6, 1, .7); chair(K, 0, h / 2 - .6, PI); return "box";
  });
  P("scroll_rack", "Casier à parchemins", "Scroll rack", 4, 2, "r", "bf", 6, "casier parchemins rouleaux scroll rack scrolls", (K, { w, h, H, r }) => {
    K.box(w, H, h, 0, H / 2, -.1, C.wood[2]); const nx = 4, ny = 5; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const x = -w / 2 + (i + .5) * w / nx, y = (j + .5) * H / ny; K.box(w / nx - .15, H / ny - .15, .3, x, y, h / 2 - .1, C.black); if (r() < .8) K.cyl(.5, .4, x, y, h / 2, pick([C.parch, "#d8c8a0", "#c8b488"], r), H2, 0, 0, 8); } return "box";
  });
  P("chained_grimoire", "Grimoire enchaîné", "Chained grimoire on a lectern", 3, 3, "r", "", 4, "grimoire enchaîné livre de sorts chained grimoire spellbook", (K, o) => {
    const { H } = o; K.box(1.4, .3, 1.4, 0, .15, 0, C.dstone); K.box(.5, H * .7, .5, 0, H * .4, 0, C.oak); K.box(2, .25, 1.5, 0, H * .82, 0, C.oak, 0, .35); K.box(1.8, .4, 1.3, 0, H * .92, .05, "#3a1a2a", 0, .35); K.box(.5, .1, .5, 0, H * .92 + .22, .05, C.arcane, 0, .35);
    o.G.box(.55, .12, .55, 0, H * .92 + .24, .05, C.arcane, 0, .35); for (const sx of [-1, 1]) K.rod(sx * .8, H * .9, .1, sx * 1.2, .1, .9, .1, C.iron, 3); return "box";
  });
  P("armchair", "Fauteuil au coin du feu", "Armchair by the fire", 3, 3, "r", "c", 3.5, "fauteuil siège armchair", (K, { w, h, H }) => {
    K.box(w * .9, H * .35, h * .85, 0, H * .25, .1, C.cloth); K.box(w * .9, H * .65, .6, 0, H * .55, -h / 2 + .3, C.cloth); for (const sx of [-1, 1]) K.box(.5, H * .5, h * .85, sx * (w / 2 - .25), H * .3, .1, "#7a3026");
    K.box(w * .75, .2, h * .6, 0, H * .45, .2, "#a04a3a"); return "box";
  });
  P("alchemy_bench", "Paillasse d'alchimiste", "Alchemy bench with alembics", 8, 3, "r", "ch", 3, "alchimie alambic cornues paillasse alchemy bench alembic", (K, o) => {
    const { w, h, H, r } = o; table(K, w, h, H, C.wood[2], C.wood[0]); K.ball(1.2, -w * .25, H + .7, 0, C.glass); K.cyl(.3, 1, -w * .25, H + 1.6, 0, C.glass, 0, 0, 0, 6); K.rod(-w * .25, H + 2, 0, -w * .05, H + .6, 0, .12, C.glass, 4);
    K.cyl(.9, .3, -w * .25, H + .15, 0, C.iron, 0, 0, 0, 8); flame(K, o, -w * .25, H + .05, 0, .4, C.flame, .6); for (let i = 0; i < 5; i++) bottle(K, w * .05 + i * .6, H, (r() - .5) * h * .5, .9, pick(["#6fe08a", "#e0507a", "#5a8aff", "#e8c860"], r));
    K.box(1.4, .05, 1, w * .35, H + .03, 0, C.parch, .3); K.cyl(.8, .4, w * .38, H + .2, -h * .25, C.stone[3], 0, 0, 0, 8); return "box";
  });
  P("bubbling_cauldron", "Chaudron bouillonnant", "Bubbling cauldron", 4, 4, "e", "h", 3, "chaudron bouillonnant potion cauldron bubbling", (K, o) => {
    const { w, h, H, r } = o, d = Math.min(w, h) * .75; K.blob(3, d, H * .9, d, 0, H * .5, 0, C.black); K.cyl(d * .82, .1, 0, H * .9, 0, C.fel, 0, 0, 0, 12); o.G.cyl(d * .8, .12, 0, H * .92, 0, C.fel, 0, 0, 0, 12);
    for (let i = 0; i < 5; i++) K.ball(.3 + r() * .3, (r() - .5) * d * .5, H * .95, (r() - .5) * d * .5, "#9af0a8"); for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2; K.box(.3, H * .4, .3, Math.cos(a) * d * .35, H * .1, Math.sin(a) * d * .35, C.black); }
    flame(K, o, 0, 0, 0, .7, C.flame, 0); o.spots.push([0, 0, 10, 10]); return "cyl";
  });
  P("potion_shelves", "Étagères à potions", "Potion shelves", 6, 1.5, "r", "bf", 6, "étagères potions fioles potion shelves vials", (K, { w, h, H, r }) => {
    for (const y of shelves(K, w, h, H, 4)) for (let x = -w / 2 + .6; x < w / 2 - .4; x += .5 + r() * .3) bottle(K, x, y, (r() - .5) * h * .3, .8 + r() * .5, pick(["#6fe08a", "#e0507a", "#5a8aff", "#e8c860", "#b48cff"], r)); return "box";
  });
  P("herb_jars", "Bocaux et herbes séchées", "Ingredient jars and hanging herbs", 4, 2, "r", "", 6, "bocaux herbes séchées ingrédients ingredient jars herbs", (K, { w, h, H, r }) => {
    const ys = shelves(K, w, h, H * .7, 2); for (const y of ys) for (let x = -w / 2 + .6; x < w / 2 - .4; x += .8) jar(K, x, y, 0, .6, .7, pick(["#9a8a6a", "#6a8a6a", "#8a6a8a", C.glass], r));
    K.box(w, .2, .2, 0, H, 0, C.wood[2]); for (let i = 0; i < 5; i++) { const x = -w / 2 + .5 + i * (w - 1) / 4; K.rod(x, H, 0, x, H - .6, 0, .04, C.rope, 3); K.blob(i, .5, .9, .4, x, H - 1, 0, pick(["#6a8a4a", "#8a8a4a", "#7a6a4a"], r)); } return "box";
  });
  P("specimen_jars", "Bocaux de spécimens", "Specimen jars and stuffed creatures", 4, 2, "r", "", 5, "bocaux spécimens créatures empaillées specimen jars stuffed creatures", (K, { w, h, H, r }) => {
    table(K, w, h, H * .5, C.wood[2]); for (let i = 0; i < 3; i++) { const x = -w * .32 + i * w * .32; jar(K, x, H * .5, 0, 1, 1.4, "#a8c8a0"); K.blob(i, .5, .6, .5, x, H * .5 + .7, 0, pick(["#c87a7a", "#8a6a4a", "#7aa07a"], r)); }
    K.blob(2, 1.2, .8, .6, 0, H * .5 + 2.2, -.3, "#5a4a3a"); K.box(.1, .1, .8, .6, H * .5 + 2.1, -.2, C.black); return "box";
  });
  P("anatomy_skeleton", "Squelette d'étude", "Anatomy skeleton on a stand", 2, 2, "r", "", 6, "squelette anatomie étude anatomy skeleton", (K, { H }) => {
    K.box(1.4, .2, 1.4, 0, .1, 0, C.wood[2]); K.box(.15, H, .15, 0, H / 2, -.4, C.iron); skull(K, 0, H * .85, 0, .9); K.box(.2, H * .3, .2, 0, H * .65, 0, C.bone);
    for (let i = 0; i < 4; i++) K.box(1, .1, .5, 0, H * .58 + i * .25, 0, C.bone); K.box(.9, .3, .4, 0, H * .45, 0, C.bone);
    for (const sx of [-1, 1]) { K.rod(sx * .5, H * .75, 0, sx * .7, H * .45, 0, .12, C.bone, 4); K.rod(sx * .3, H * .43, 0, sx * .35, .3, 0, .14, C.bone, 4); } return "box";
  });
  P("globe", "Globe", "Globe", 2, 2, "e", "", 4, "globe mappemonde globe", (K, { H }) => {
    for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2; K.rod(Math.cos(a) * .7, 0, Math.sin(a) * .7, 0, H * .4, 0, .14, C.wood[3], 4); } K.ball(1.6, 0, H * .7, 0, "#c8b080"); K.ball(1.1, .3, H * .75, .3, "#6a8a5a");
    for (let i = 0; i < 10; i++) { const a = i / 10 * PI; K.box(.12, .12, .12, Math.cos(a) * .95, H * .7 + Math.sin(a) * .95, 0, C.brass); } return "cyl";
  });
  P("orrery", "Planétaire", "Orrery", 3, 3, "e", "", 4, "planétaire orrery astrolabe", (K, { w, H }) => {
    K.cyl(1.2, .3, 0, .15, 0, C.brass, 0, 0, 0, 8); K.cyl(.2, H * .55, 0, H * .3, 0, C.brass, 0, 0, 0, 6); K.ball(.9, 0, H * .6, 0, C.gold);
    for (let i = 0; i < 4; i++) { const a = i * 1.7, d = (i + 1) * w * .11; K.rod(0, H * .58, 0, Math.cos(a) * d, H * .58 + i * .1, Math.sin(a) * d, .06, C.brass, 3); K.ball(.25 + i * .05, Math.cos(a) * d, H * .58 + i * .1, Math.sin(a) * d, ["#a8a8a8", "#e8c870", "#5a8ac8", "#c8603a"][i]); } return "cyl";
  });
  P("telescope", "Télescope", "Telescope", 3, 3, "r", "", 5, "télescope lunette telescope spyglass", (K, { w, H }) => {
    for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2; K.rod(Math.cos(a) * w * .4, 0, Math.sin(a) * w * .4, 0, H * .55, 0, .14, C.wood[3], 4); }
    K.rod(-w * .2, H * .4, 0, w * .35, H, 0, .5, C.brass, 8); K.rod(-w * .35, H * .3, 0, -w * .2, H * .4, 0, .3, C.brass, 6); return "box";
  });
  P("star_chart_table", "Table des cartes célestes", "Star-chart table", 6, 4, "r", "c", 3, "cartes célestes astrologie star chart", (K, { w, h, H, r }) => {
    table(K, w, h, H, C.oak); K.box(w - .8, .04, h - .8, 0, H + .02, 0, "#1e2a4a"); for (let i = 0; i < 14; i++) K.box(.12, .03, .12, (r() - .5) * (w - 1.2), H + .05, (r() - .5) * (h - 1.2), C.gold); ring(K, h * .5, .05, H + .05, C.gold, 12); return "box";
  });
  P("crystal_ball", "Boule de cristal", "Crystal ball on a stand", 2, 2, "e", "", 4, "boule de cristal divination crystal ball", (K, o) => {
    const { H } = o; K.cyl(1.1, .3, 0, .15, 0, C.oak, 0, 0, 0, 8); K.cyl(.4, H * .65, 0, H * .35, 0, C.oak, 0, 0, 0, 6); K.cone(.9, .5, 0, H * .7, 0, C.gold, 6, PI); K.ball(1.2, 0, H * .7 + .7, 0, "#b8d8f0");
    o.G.ball(1.25, 0, H * .7 + .7, 0, "#c8b0ff"); o.spots.push([0, 0, 8, 8]); return "cyl";
  });
  P("magic_mirror", "Miroir magique", "Magic mirror", 3, 1, "r", "", 7, "miroir magique psyché magic mirror", (K, o) => {
    const { w, H } = o; K.box(w * .9, .3, .8, 0, .15, 0, C.oak); for (const sx of [-1, 1]) K.box(.3, H * .7, .3, sx * w * .42, H * .35, 0, C.oak);
    K.cyl(w * .85, .2, 0, H * .6, 0, C.gold, H2, 0, 0, 12, H * .5); K.cyl(w * .7, .22, 0, H * .6, .02, "#a8b8d0", H2, 0, 0, 12, H * .4); o.G.cyl(w * .7, .24, 0, H * .6, .04, "#c8b0ff", H2, 0, 0, 12, H * .4); return "box";
  });
  P("floating_candles", "Bougies flottantes", "Floating candles", 6, 6, "e", "", 7, "bougies flottantes floating candles", (K, o) => {
    const { w, h, H, r } = o; for (let i = 0; i < 9; i++) { const a = r() * 6.28, d = r() * .42; candle(K, o, Math.cos(a) * w * d, H * (.45 + r() * .45), Math.sin(a) * h * d, 1 + r() * .5, i % 4 ? 0 : .6); } return "cyl";
  });
  P("rune_pillar", "Pilier runique", "Rune pillar", 3, 3, "e", "bf", 9, "pilier runique obélisque rune pillar obelisk", (K, o) => {
    const { w, h, H } = o; K.box(w * .9, .5, h * .9, 0, .25, 0, C.stone[2]); K.box(w * .55, H - 1.2, h * .55, 0, H / 2, 0, C.dstone); K.cone(w * .78, 1.2, 0, H - .5, 0, C.dstone, 4, PI / 4);
    for (let i = 0; i < 5; i++) for (const [x, z] of [[0, h * .28], [w * .28, 0]]) { K.box(x ? .05 : .4, .3, x ? .4 : .05, x, 1.2 + i * (H - 2.5) / 4, z, C.arcane); o.G.box(x ? .06 : .45, .35, x ? .45 : .06, x + (x ? .02 : 0), 1.2 + i * (H - 2.5) / 4, z + (z ? .02 : 0), C.arcane); }
    o.spots.push([0, 0, 8, 8]); return "box";
  });
  same("summoning_circle");
  P("portal_arch", "Arche de portail", "Portal arch", 8, 2, "r", "", 11, "arche portail porte magique portal arch gate", (K, o) => {
    const { w, h, H } = o; for (const sx of [-1, 1]) K.box(1.2, H * .6, h, sx * (w / 2 - .6), H * .3, 0, C.dstone);
    for (let i = 0; i <= 8; i++) { const a = i / 8 * PI; K.box(1.2, 1.2, h, Math.cos(a) * (w / 2 - .6), H * .6 + Math.sin(a) * (H * .4 - .6), 0, C.dstone, 0, 0, a - H2); }
    K.cyl(w - 2.4, .15, 0, H * .55, 0, "#7a5ab0", H2, 0, 0, 16, H * .9); o.G.cyl(w - 2.4, .2, 0, H * .55, 0, C.arcane, H2, 0, 0, 16, H * .9); K.box(w + .4, .3, h + .6, 0, .15, 0, C.stone[3]); o.spots.push([0, h, 12, 10]); return "box";
  });
  P("familiar_perch", "Perchoir du familier", "Familiar's cage or perch", 2, 2, "e", "", 5, "perchoir familier corbeau hibou familiar perch raven owl", (K, { H }) => {
    K.cyl(1, .2, 0, .1, 0, C.wood[2], 0, 0, 0, 8); K.cyl(.2, H * .8, 0, H * .4, 0, C.wood[3], 0, 0, 0, 6); K.box(1.8, .2, .2, 0, H * .8, 0, C.wood[3]);
    K.blob(1, .7, 1, .6, .3, H * .8 + .55, 0, C.black); K.ball(.45, .4, H * .8 + 1.1, 0, C.black); K.cone(.15, .35, .65, H * .8 + 1.05, 0, "#c8a040", 4); return "cyl";
  });
  P("spiral_stair", "Escalier en colimaçon", "Spiral staircase", 8, 8, "e", "", 10, "escalier en colimaçon escalier tournant spiral staircase", (K, { w, h, H }) => {
    const d = Math.min(w, h), n = 14; K.cyl(1.1, H, 0, H / 2, 0, C.stone[1], 0, 0, 0, 8);
    for (let i = 0; i < n; i++) { const a = i / n * PI * 2 * 1.1, y = (i + 1) * H / n; K.box(d * .45, .35, 1.4, Math.cos(a) * d * .24, y - .17, Math.sin(a) * d * .24, C.stone[i % 2 ? 3 : 0], -a); K.box(.12, 2.2, .12, Math.cos(a) * d * .47, y + 1, Math.sin(a) * d * .47, C.iron); } return "cyl";
  });

  /* ---------- Cellar and sewer ---------- */
  R("sewer", "Cave et égouts", "Cellar and sewer");
  P("sewage_channel", "Canal d'égout", "Sewage channel", 20, 5, "r", "wd", .3, "canal d'égout égouts caniveau sewage channel sewer", (K, { w, h, H, r }) => {
    K.box(w, .1, h * .7, 0, .05, 0, C.sewage); for (const sz of [-1, 1]) for (let x = -w / 2; x < w / 2 - .1; x += 1.25) K.box(1.2, H, h * .15, x + .62, H / 2, sz * h * .42, pick([C.brick, "#8a4e3a", "#a0624a"], r));
    for (let i = 0; i < 5; i++) K.blob(i, .6, .2, .4, (r() - .5) * w * .8, .12, (r() - .5) * h * .4, C.slime); return "box";
  });
  P("walkway_ledge", "Corniche", "Narrow walkway ledge", 20, 3, "r", "", 1, "corniche quai rebord walkway ledge", (K, { w, h, H, r }) => {
    for (let x = -w / 2; x < w / 2 - .1; x += 2) K.box(1.95, H, h, x + 1, H / 2, 0, pick(C.stone, r)); K.box(w, .15, .3, 0, H + .07, h / 2 - .15, C.stone[3]); return "box";
  });
  P("tunnel_arch", "Arche de tunnel", "Arched tunnel mouth", 10, 3, "r", "", 9, "arche tunnel voûte arcade tunnel arch", (K, o) => doorway(K, o, o, { f: "stone", fcol: C.brick, leaf: "none", arch: 1, ow: o.w * .6, oh: o.H * .6 }));
  same("drain_grate");
  P("sluice_gate", "Vanne", "Sluice gate", 6, 2, "r", "bl", 7, "vanne écluse sluice gate", (K, { w, h, H }) => {
    for (const sx of [-1, 1]) K.box(.8, H, h, sx * (w / 2 - .4), H / 2, 0, C.stone[1]); K.box(w, .8, h, 0, H - .4, 0, C.stone[2]);
    K.box(w - 1.6, H * .55, .4, 0, H * .3, 0, C.wood[1]); for (let i = 0; i < 3; i++) K.box(w - 1.6, .2, .5, 0, .4 + i * H * .2, 0, C.iron);
    K.rod(0, H * .55, 0, 0, H + .8, 0, .2, C.iron, 5); K.cyl(2, .2, 0, H + .8, .2, C.iron, H2 * 0, 0, 0, 8); for (let i = 0; i < 4; i++) { const a = i / 4 * PI; K.rod(Math.cos(a) * 1, H + .8, Math.sin(a) * 1, -Math.cos(a) * 1, H + .8, -Math.sin(a) * 1, .1, C.iron, 3); } return "box";
  });
  P("pipe_outlets", "Bouches d'écoulement", "Pipe outlets", 6, 2, "r", "", 3, "bouches d'écoulement tuyaux conduits pipes outlets", (K, { w, h, H }) => {
    K.box(w, H, h * .6, 0, H / 2, -h * .2, C.brick); for (const x of [-w * .25, w * .25]) { K.cyl(1.2, h * .8, x, H * .5, h * .2, "#5a5650", H2, 0, 0, 10); K.cyl(.8, .1, x, H * .5, h * .6, C.hole, H2, 0, 0, 10); K.box(.4, H * .5, .2, x, H * .25, h * .62, "#6a7a5a"); } return "box";
  });
  P("manhole_ladder", "Regard et échelle", "Manhole with ladder up", 3, 3, "e", "l", 9, "regard bouche d'égout échelle manhole ladder", (K, { w, H }) => {
    ring(K, w * .9, .5, H, C.stone[2], 10); ring(K, w * .9, .5, .25, C.stone[2], 10); for (const sx of [-1, 1]) K.box(.2, H, .2, sx * .5, H / 2, -w * .35, C.iron); for (let i = 1; i < 9; i++) K.box(1.1, .12, .12, 0, i * H / 9, -w * .35, C.iron);
    K.cyl(w * .7, .15, 0, H + .3, w * .3, C.iron, 0, 0, .3, 10); return "cyl";
  });
  P("plank_bridge", "Pont de planches", "Plank bridge", 4, 10, "r", "", .6, "pont de planches passerelle plank bridge", (K, { w, h, H, r }) => {
    for (let i = 0; i < 2; i++) K.box(w * .45, H * .5, h, (i - .5) * w * .5, H * .5, 0, pick(C.wood, r), (r() - .5) * .05); for (const sz of [-1, 1]) K.box(w, H * .5, .5, 0, H * .25, sz * (h / 2 - .4), C.wood[2]); return "box";
  });
  P("floating_junk", "Détritus flottants", "Floating junk", 8, 6, "e", "d", .3, "détritus déchets flottants junk debris", (K, { w, h, r }) => {
    for (let i = 0; i < 5; i++) K.box(.3, .15, 1.5 + r() * 2, (r() - .5) * w * .8, .08, (r() - .5) * h * .8, C.wood[i % 3], r() * 6); K.cyl(1.4, 2, w * .2, .6, -h * .1, C.wood[1], 0, .7, H2, 10);
    for (let i = 0; i < 6; i++) K.blob(i, .7, .2, .6, (r() - .5) * w * .8, .05, (r() - .5) * h * .8, pick([C.slime, "#6a5a3a", C.linen], r)); return "cyl";
  });
  P("slime_puddle", "Flaque de vase", "Slime puddle", 6, 5, "e", "h", .15, "vase boue gluante slime ooze", (K, { w, h, r }) => { puddle(K, r, w, h, C.slime, 3); for (let i = 0; i < 5; i++) K.ball(.3 + r() * .3, (r() - .5) * w * .5, .08, (r() - .5) * h * .5, "#a8c050"); return "cyl"; });
  same("rat_nest");
  P("wine_racks", "Casiers à vin", "Wine racks", 8, 2, "r", "bf", 6, "casiers à vin bouteilles cave wine racks bottles", (K, { w, h, H, r }) => {
    K.box(w, H, h, 0, H / 2, -.1, C.wood[2]); const nx = Math.round(w / .8), ny = Math.round(H / .8); for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const x = -w / 2 + (i + .5) * w / nx, y = (j + .5) * H / ny; K.box(w / nx - .1, H / ny - .1, .2, x, y, h / 2 - .05, C.black); if (r() < .8) K.cyl(.45, .3, x, y, h / 2, pick(["#2a4a2a", "#4a2a2a", "#2a2a2a"], r), H2, 0, 0, 6); } return "box";
  });
  P("grain_sacks", "Sacs de grain", "Grain sacks", 5, 4, "r", "c", 2.5, "sacs de grain farine sacks grain flour", (K, { w, h, r }) => { for (let i = 0; i < 4; i++) sack(K, r, (i % 2 - .5) * w * .45, 0, (i < 2 ? -1 : 1) * h * .22); sack(K, r, 0, 1.1, 0, .9); return "box"; });
  P("veg_bins", "Bacs à légumes", "Root vegetable bins", 6, 3, "r", "c", 2.5, "bacs légumes navets carottes vegetable bins", (K, { w, h, H, r }) => {
    for (let i = 0; i < 2; i++) { const x = (i - .5) * w * .5; K.box(w * .45, H * .7, h * .9, x, H * .35, 0, C.wood[i]); K.box(w * .4, .05, h * .8, x, H * .7, 0, C.earth); const col = i ? "#e08a3a" : "#c8b088"; for (let j = 0; j < 8; j++) K.blob(j, .6, .4, .6, x + (r() - .5) * w * .35, H * .75, (r() - .5) * h * .7, col); } return "box";
  });
  same("hanging_hams");
  P("ice_blocks", "Pains de glace", "Ice blocks in straw", 5, 4, "r", "c", 3, "pains de glace glacière ice blocks icehouse", (K, { w, h, H, r }) => {
    K.box(w, .4, h, 0, .2, 0, C.straw[0]); for (let i = 0; i < 5; i++) K.box(1.5, 1.2, 1.5, (r() - .5) * w * .6, .4 + .6 + (i > 3 ? 1.2 : 0), (r() - .5) * h * .5, "#cfe8f0", r()); for (let i = 0; i < 10; i++) K.box(.05, .03, .7, (r() - .5) * w, .45, (r() - .5) * h, C.straw[1], r() * 6); void H; return "box";
  });
  P("contraband", "Contrebande", "Smugglers' contraband", 6, 4, "r", "", 2.5, "contrebande marchandises volées contraband smuggled goods", (K, { w, h, H, r }) => {
    for (let i = 0; i < 3; i++) K.box(1.8, 1.6, 1.6, -w * .3 + i * .3, .8 + (i === 2 ? 1.6 : 0), -h * .2 + (i === 1 ? 1.6 : 0), pick(C.wood, r), r() * .3);
    K.cyl(1, w * .5, w * .2, .5, h * .25, "#8a3a2a", 0, .3, H2, 8); K.blob(1, 1.4, 1, 1.2, w * .3, .5, -h * .2, "#6a5a4a"); K.rod(w * .3, 1, -h * .2, w * .3, 1.3, -h * .2, .2, C.rope, 3); void H; return "box";
  });
  P("hidden_door", "Porte dérobée", "Hidden door", 5, 1.2, "r", "", 8, "porte dérobée passage secret hidden door secret door", (K, { w, h, H, r }) => {
    const d = Math.max(h, 1.2); wallStub(K, r, w, d, H, null); K.box(2.6, H * .65, .3, .9, H * .33, d / 2 + .3, C.stone[2], -.5); K.box(2.6, H * .65, .1, 0, H * .33, d / 2 + .02, C.hole); return "box";
  });
  P("thieves_cot", "Couchette et planque", "Thieves' den cot and stash", 6, 4, "r", "", 1.5, "couchette planque repaire voleurs cot stash thieves", (K, { w, h, H, r }) => {
    K.box(w * .55, H * .6, h * .8, -w * .2, H * .3, 0, C.wood[2]); K.box(w * .5, .3, h * .75, -w * .2, H * .6 + .15, 0, "#7a6a52"); K.box(w * .3, .15, h * .6, -w * .25, H * .6 + .35, h * .05, C.green);
    chest(K, 1.6, 1.1, H * .9, w * .3, -h * .2, C.oak); coins(K, r, w * .3, h * .25, .5, 6); K.box(.12, .06, .9, w * .2, .05, h * .3, C.silver, .6); return "box";
  });
  P("guild_table", "Table de la guilde", "Thieves' guild table with map", 6, 4, "r", "c", 3, "table de la guilde voleurs plan guild table thieves map", (K, o) => {
    const { w, h, H, r } = o; table(K, w, h, H, C.oak); K.box(w * .5, .04, h * .5, 0, H + .02, 0, C.parch, .2); for (let i = 0; i < 3; i++) K.box(.15, .08, 1.1, (r() - .5) * w * .4, H + .06, (r() - .5) * h * .4, C.silver, r() * 3);
    coins(K, r, w * .3, -h * .2, .5, 7, H); candle(K, o, -w * .35, H, h * .25, 1, .6); mug(K, w * .3, H, h * .25); return "box";
  });
  P("lantern_hooks", "Lanternes accrochées", "Lantern hooks", 4, 1, "r", "", 7, "lanternes crochets lanterns hooks", (K, o) => {
    const { w, H } = o; K.box(w, .3, .3, 0, H - .5, -.2, C.wood[2]); for (const sx of [-1, 1]) K.box(.3, H, .3, sx * (w / 2 - .15), H / 2, -.2, C.wood[2]);
    for (const x of [-w * .25, w * .25]) { K.rod(x, H - .6, 0, x, H - 1.3, 0, .06, C.iron, 3); K.box(.5, .6, .5, x, H - 1.6, 0, C.glow); K.box(.62, .12, .62, x, H - 1.25, 0, C.iron); o.G.box(.55, .65, .55, x, H - 1.6, 0, C.glow); o.spots.push([x, .5, 10, 10]); } return "box";
  });
  same("timber_props");
  P("crumbling_masonry", "Maçonnerie effondrée", "Crumbling masonry", 8, 6, "r", "d", 2, "maçonnerie effondrée briques tombées crumbling masonry bricks", (K, { w, h, H, r }) => {
    for (let i = 0; i < 4; i++) K.box(w * .6, .55, 1, -w * .1, .28 + i * .55, -h * .35, C.brick, 0, 0, 0); K.box(w * .3, .55, 1, w * .2, .28, -h * .35, C.brick);
    for (let i = 0; i < 18; i++) K.box(.9, .4, .45, (r() - .5) * w * .9, .2, (r() - .5) * h * .7 + h * .1, pick([C.brick, "#8a4e3a", "#a0624a", C.stone[2]], r), r() * 6, (r() - .5) * .4); void H; return "box";
  });
  same("cobwebs");
  P("old_well", "Vieux puits", "Old well shaft", 5, 5, "e", "h", 3, "vieux puits margelle well shaft", (K, { w, h, H }) => {
    const d = Math.min(w, h) * .85; K.cyl(d * .7, .05, 0, H, 0, C.hole, 0, 0, 0, 12); ring(K, d * .85, 1, H * .5, C.stone[1], 12); for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; K.box(1.1, H, .9, Math.cos(a) * d * .43, H / 2, Math.sin(a) * d * .43, C.stone[i % 4], -a); }
    for (const sx of [-1, 1]) K.box(.35, H * 2.2, .35, sx * d * .45, H * 1.1, 0, C.wood[2]); K.cyl(.5, d, 0, H * 1.9, 0, C.wood[3], 0, 0, H2, 6); K.rod(0, H * 1.9, 0, 0, H * 1.2, 0, .06, C.rope, 3); K.cyl(.8, .7, 0, H * 1.1, 0, C.wood[2], 0, 0, 0, 8); return "cyl";
  });

  /* ---------- Doors and openings, room by room ---------- */
  const into = id => { room = ROOMS.find(x => x.id === id); };
  const D = (key, fr, en, w, h, tags, ft, words, spec) => P(key, fr, en, w, h, "r", tags, ft, words, typeof spec === "function" ? spec : (K, o) => doorway(K, o, o, spec));
  const winOpen = (K, o, col, y0, hw, hh, extra) => { const { w, h, H, r } = o, d = wallWith(K, r, w, h, H, col, [0, y0, hw, hh]); K.box(hw + .4, .25, d + .3, 0, y0, 0, C.wood[2]); if (extra) extra(d); return "box"; };

  into("tavern");
  D("oak_front_door", "Porte d'entrée en chêne cloutée", "Iron-studded oak front door", 6, 1.5, "", 8, "porte d'entrée chêne cloutée front door oak studded", { f: "stone", leaf: "studded", arch: 1, open: .15 });
  D("stable_door", "Porte d'écurie à deux battants", "Stable door (top half opens)", 6, 1.2, "", 8, "porte d'écurie porte hollandaise stable door dutch door", (K, o) => {
    const { w, h, H } = o; doorway(K, o, o, { f: "wood", leaf: "none", ow: w * .62 }); const ow = w * .62, oh = H * .8;
    K.box(ow - .1, oh * .48, .3, 0, oh * .24, 0, C.wood[1]); K.box(ow - .1, .2, .5, 0, oh * .48, .1, C.wood[3]); K.box(ow - .1, oh * .5, .3, -ow * .5 + .1, oh * .75, ow * .45, C.wood[1], H2 * .9); void h; return "box";
  });
  D("serving_hatch", "Passe-plat de cuisine", "Kitchen serving hatch", 6, 1.2, "b", 8, "passe-plat guichet comptoir serving hatch", (K, o) => winOpen(K, o, C.plank, o.H * .38, o.w * .5, o.H * .25, d => { K.box(o.w * .5 + .4, .2, d + 1, 0, o.H * .38 + .05, .3, C.wood[3]); mug(K, .5, o.H * .38 + .15, .5); }));
  D("yard_door", "Porte de la cour", "Back door to the yard", 5, 1.2, "", 8, "porte de derrière porte de la cour back door yard", { f: "wood", leaf: "planks", open: .5 });
  D("shutter_window", "Fenêtre à volets", "Shuttered window", 6, 1.2, "b", 8, "fenêtre volets window shutters", (K, o) => winOpen(K, o, C.stone[1], o.H * .35, o.w * .45, o.H * .35, d => { for (const sx of [-1, 1]) K.box(o.w * .22, o.H * .34, .15, sx * (o.w * .45), o.H * .52, d / 2 + o.w * .11, C.green, sx * -1.3); }));
  D("timber_archway", "Arche de colombage ouverte", "Open timber archway between rooms", 8, 1.5, "", 9, "arche colombage passage ouvert timber archway", (K, o) => {
    const { w, h, H } = o; for (const sx of [-1, 1]) { K.box(.7, H, h, sx * (w / 2 - .35), H / 2, 0, C.wood[2]); K.rod(sx * (w / 2 - .7), H * .7, 0, sx * (w / 2 - 2), H - .6, 0, .5, C.wood[2], 4); } K.box(w, .8, h, 0, H - .4, 0, C.wood[2]); return "box";
  });

  into("dungeon");
  D("banded_door", "Porte ferrée à judas", "Iron-banded door with a peephole grille", 5, 1.5, "", 8, "porte ferrée judas iron-banded door peephole", { f: "stone", leaf: "iron", grille: 1 });
  D("low_arch_passage", "Passage voûté bas", "Low arched passage", 6, 2, "d", 7, "passage voûté bas low arched passage crawl", { f: "stone", leaf: "none", arch: 1, oh: 3.4, ow: 3 });
  D("food_slot_door", "Guichet de cellule", "Food slot in a cell door", 5, 1.5, "", 8, "guichet porte de cellule food slot hatch", (K, o) => { doorway(K, o, o, { f: "stone", leaf: "iron" }); K.box(1.2, .5, .1, 0, o.H * .4, .5, C.black); K.box(1.2, .15, .7, 0, o.H * .4 - .3, .8, C.rust); return "box"; });
  D("ceiling_hatch", "Trappe au plafond", "Ceiling hatch over the guard room", 4, 4, "l", 10, "trappe plafond échelle ceiling hatch", (K, { w, h, H }) => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box(.4, H, .4, sx * (w / 2 - .2), H / 2, sz * (h / 2 - .2), C.wood[2]); for (const sz of [-1, 1]) K.box(w, .4, .4, 0, H - .2, sz * (h / 2 - .2), C.wood[2]);
    K.box(w * .6, .2, h * .6, 0, H - .2, 0, C.wood[1], 0, .9); for (const sx of [-1, 1]) K.box(.2, H, .2, sx * .5, H / 2, -h * .2, C.wood[3], 0, -.15); for (let i = 1; i < 9; i++) K.box(1.1, .12, .15, 0, i * H / 9, -h * .2 + (i / 9 - .5) * H * -.15, C.wood[3]); return "box";
  });
  D("secret_passage", "Passage secret derrière un mur", "Secret passage behind a loose wall", 6, 1.2, "", 8, "passage secret mur pivotant secret passage", (K, o) => { const { w, h, H, r } = o, d = wallWith(K, r, w, h, H, null, [0, 0, 2.4, H * .7]); K.box(2.4, H * .7, d * .9, 1.6, H * .35, d * .8, C.stone[3], -.9); return "box"; });
  D("escape_tunnel", "Tunnel d'évasion", "Escape tunnel dug through the wall", 6, 1.2, "", 8, "tunnel d'évasion trou creusé escape tunnel", (K, o) => { const { w, h, H, r } = o; wallWith(K, r, w, h, H, null, [.5, 0, 2, 2.2]); K.rock(1, 2.5, 1.2, 1.6, .8, 0, 1.6, C.earth); K.rod(-1.2, 0, 1.5, -.6, 1.4, 1, .12, C.wood[3], 4); return "box"; });

  into("cave");
  D("cave_mouth", "Entrée de grotte", "Natural cave mouth", 12, 4, "", 10, "entrée de grotte bouche caverne cave mouth entrance", (K, { w, h, H, r }) => {
    for (const sx of [-1, 1]) K.rock(sx > 0 ? 1 : 3, w * .32, H * 1.5, h, sx * w * .34, 0, 0, pick(C.stone, r)); K.overhead = 1; K.rock(2, w * .9, H * .6, h * .9, 0, H * .65, 0, C.stone[2]); K.overhead = 0; K.box(w * .35, .05, h, 0, .03, 0, C.hole); return "box";
  });
  D("narrow_crack", "Fissure étroite", "Narrow crack", 6, 3, "d", 9, "fissure étroite faille boyau narrow crack squeeze", (K, { w, h, H }) => { for (const sx of [-1, 1]) K.rock(sx > 0 ? 4 : 5, w * .45, H * 1.6, h, sx * w * .26, 0, 0, C.stone[sx > 0 ? 2 : 4], sx * .2); K.box(.6, H * .8, h, 0, H * .4, 0, C.hole); return "box"; });
  D("mine_entrance", "Entrée de galerie boisée", "Timber-framed mine entrance", 8, 3, "", 8, "entrée de mine galerie boisée mine entrance adit", (K, { w, h, H, r }) => {
    for (const sx of [-1, 1]) K.rock(sx > 0 ? 1 : 2, w * .3, H * 1.6, h, sx * w * .38, 0, 0, pick(C.stone, r)); K.overhead = 1; K.rock(3, w, H * .5, h, 0, H * .8, 0, C.stone[2]); K.box(w * .55, .6, .7, 0, H * .8, h * .3, C.wood[2]); K.overhead = 0;
    for (const sx of [-1, 1]) K.box(.6, H * .8, .6, sx * w * .22, H * .4, h * .3, C.wood[2]); K.box(w * .4, H * .78, .1, 0, H * .39, 0, C.hole); return "box";
  });
  D("plank_barricade", "Barricade de planches", "Plank barricade across a tunnel", 8, 1.5, "b", 7, "barricade planches clouées plank barricade boarded", (K, { w, h, H, r }) => {
    for (const sx of [-1, 1]) K.box(.5, H, .5, sx * (w / 2 - .3), H / 2, 0, C.wood[2]); for (let i = 0; i < 5; i++) K.box(w, .7, .2, 0, .8 + i * H * .18, .3, pick(C.wood, r), 0, 0, (r() - .5) * .25);
    K.box(.25, .25, .1, 0, H * .5, .45, "#8a2a22"); return "box";
  });
  D("hide_curtain", "Rideau de peaux", "Hide curtain over a lair", 6, 1.5, "", 8, "rideau de peaux tanière hide curtain lair", (K, { w, h, H, r }) => {
    for (const sx of [-1, 1]) K.rod(sx * w * .4, 0, 0, sx * w * .3, H, 0, .4, C.bark, 5); K.rod(-w * .45, H - .3, 0, w * .45, H - .3, 0, .3, C.bark, 5);
    for (let i = 0; i < 3; i++) K.box(w * .25, H * .8, .15, -w * .25 + i * w * .25, H * .55, (i % 2) * .15, pick([C.fur, "#7a5a3a", "#9a7a5a"], r)); skull(K, 0, H - .1, .3, .9); return "box";
  });
  D("dwarven_door", "Porte naine runique", "Dwarven rune door in the rock", 8, 2, "", 10, "porte naine runique dwarven door rune", (K, o) => {
    const { w, h, H, r } = o; for (const sx of [-1, 1]) K.rock(sx > 0 ? 1 : 2, w * .3, H * 1.6, h * 1.2, sx * w * .42, 0, 0, C.stone[4]);
    doorway(K, o, { w: w * .7, h, H, r }, { f: "stone", fcol: C.dstone, leaf: "stone", dbl: 1, ow: w * .4 }); for (let i = 0; i < 4; i++) K.box(.3, .4, .05, (i - 1.5) * .6, H * .65, h / 2 + .25, C.gold); return "box";
  });

  into("crypt");
  D("rolling_slab", "Dalle roulante", "Rolling stone slab door", 7, 2, "", 8, "dalle roulante pierre ronde rolling stone door", (K, o) => { doorway(K, o, o, { f: "stone", leaf: "none", ow: 3, oh: o.H * .65 }); K.box(3, o.H * .65, .1, 0, o.H * .32, 0, C.hole); K.cyl(o.H * .8, .9, 2.4, o.H * .4, o.h / 2 + .6, C.stone[3], H2, 0, 0, 12); return "box"; });
  D("mound_entrance", "Entrée de tertre à linteau", "Burial mound entrance with stone lintel", 10, 4, "", 7, "tertre tumulus entrée linteau burial mound barrow entrance", (K, { w, h, H }) => {
    K.blob(2, w, H * 1.4, h * 1.4, 0, H * .3, -h * .3, C.moss); for (const sx of [-1, 1]) K.box(1, H * .8, 1, sx * 1.6, H * .4, h * .3, C.stone[1]); K.box(4.4, .9, 1.2, 0, H * .8 + .45, h * .3, C.stone[3]); K.box(2.2, H * .8, .2, 0, H * .4, h * .2, C.hole); return "box";
  });
  D("bronze_doors", "Portes de bronze", "Bronze double doors", 7, 2, "", 10, "portes de bronze bronze doors", { f: "stone", leaf: "bronze", dbl: 1, arch: 1 });
  D("crawlway", "Boyau entre les chambres", "Crawlway between burial chambers", 6, 1.5, "d", 7, "boyau passage étroit ramper crawlway", (K, o) => { wallWith(K, o.r, o.w, o.h, o.H, C.stone[2], [0, 0, 2, 2]); for (let i = 0; i < 3; i++) bone(K, o.r, (o.r() - .5) * 2, 0, .8); return "box"; });
  D("sarcophagus_door", "Porte dérobée derrière un sarcophage", "Hidden door behind a sarcophagus", 6, 6, "", 4, "sarcophage déplacé passage caché hidden door sarcophagus", (K, { w, h, H }) => {
    K.box(2.6, .05, 3, 0, .03, -h * .2, C.hole); for (let i = 0; i < 3; i++) K.box(2.4, .1, .6, 0, -.1 - i * .3, -h * .3 + i * .6, C.stone[2]);
    K.box(2.8, H * .7, 5, 1.8, H * .35, h * .15, C.stone[1], .3); K.box(3, H * .2, 5.2, 1.8, H * .8, h * .15, C.stone[3], .3); return "box";
  });
  D("robbers_breach", "Brèche des pilleurs", "Breach dug by grave robbers", 6, 1.5, "", 8, "brèche trou pilleurs breach hole", (K, o) => { const { w, h, H, r } = o; wallWith(K, r, w, h, H, null, [0, .3, 2.4, 2.8]); for (let i = 0; i < 8; i++) K.rock(i, .7, .5, .6, (r() - .5) * 3, 0, .8 + r() * 1.2, pick(C.stone, r)); return "box"; });

  into("palace");
  D("dragon_doors", "Grandes portes sculptées de dragons", "Dragon-carved great doors", 10, 2, "", 12, "grandes portes dragons halle portes sculptées great doors dragon", (K, o) => { doorway(K, o, o, { f: "wood", fcol: C.oak, leaf: "studded", dbl: 1 }); for (const sx of [-1, 1]) { K.box(.8, .8, 2, sx * o.w * .35, o.H + .2, .5, C.oak); K.cone(.4, .8, sx * o.w * .35, o.H + .3, 1.6, C.oak, 4); } return "box"; });
  D("gilded_doors", "Portes dorées à deux battants", "Gilded double doors", 8, 1.5, "", 10, "portes dorées palais gilded doors palace", { f: "stone", fcol: C.marble, leaf: "gilded", dbl: 1, open: .2 });
  D("drape_arcade", "Arcade à colonnes et tentures", "Columned archway with drapes", 10, 2, "", 10, "arcade colonnes tentures colonnade drapes archway", (K, o) => {
    const { w, h, H } = o; for (const sx of [-1, 1]) { K.cyl(1, H * .75, sx * w * .35, H * .375, 0, C.marble, 0, 0, 0, 10); K.box(1.3, .4, 1.3, sx * w * .35, H * .77, 0, C.marble); K.box(1.3, H * .6, .3, sx * w * .22, H * .45, .5, C.cloth); }
    for (let i = 0; i <= 8; i++) { const a = i / 8 * PI; K.box(1, .9, h, Math.cos(a) * w * .35, H * .78 + Math.sin(a) * H * .2, 0, C.marble, 0, 0, a - H2); } return "box";
  });
  D("lattice_arch", "Arche à moucharabieh", "Carved lattice screen arch", 8, 1.5, "b", 10, "moucharabieh arche treillis lattice screen arch", (K, o) => {
    doorway(K, o, o, { f: "stone", fcol: C.marble, leaf: "none", arch: 1 }); const ow = o.w * .62, oh = o.H * .8; for (let i = 0; i < 7; i++) { K.box(.15, oh, .2, -ow / 2 + (i + .5) * ow / 7, oh / 2, 0, C.oak); } for (let j = 0; j < 8; j++) K.box(ow, .15, .2, 0, (j + .5) * oh / 8, 0, C.oak); return "box";
  });
  D("servants_door", "Porte de service dans la boiserie", "Servants' door hidden in the panelling", 6, 1, "", 9, "porte de service boiserie servants door panelling hidden", (K, o) => { const { w, h, H, r } = o, d = wallWith(K, r, w, h, H, C.oak, [-.6, 0, 2.2, H * .75]); K.box(2.2, H * .75, .2, .2, H * .37, d / 2 + .7, C.oak, -.6); for (let i = 0; i < 4; i++) K.box(w * .2, H * .3, .05, -w / 2 + .9 + i * w * .26, H * .5, d / 2 + .03, C.wood[3]); return "box"; });
  D("balcony_doors", "Portes-fenêtres du balcon", "Balcony doors to a terrace", 7, 1.5, "b", 9, "portes-fenêtres balcon terrasse balcony doors french windows", { f: "stone", fcol: C.marble, leaf: "glass", dbl: 1, open: .3 });

  into("temple");
  D("west_doors", "Grand portail", "Great west doors", 10, 2, "", 12, "grand portail portes de l'église west doors church portal", { f: "stone", leaf: "studded", dbl: 1, arch: 1 });
  D("stave_portal", "Portail sculpté d'église en bois debout", "Carved stave church portal", 8, 2, "", 10, "portail sculpté église en bois debout stave portal carved", (K, o) => { doorway(K, o, o, { f: "wood", fcol: C.oak, leaf: "planks", arch: 1 }); for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) K.box(.5, .5, .3, sx * (o.w * .31 + .4), 1 + i * o.H * .18, o.h / 2 + .15, C.wood[3], 0, 0, i * .8); return "box"; });
  D("vestry_door", "Porte de la sacristie", "Small side door to the vestry", 5, 1.2, "", 8, "porte sacristie porte latérale vestry door side door", { f: "stone", leaf: "planks", arch: 1, open: .25 });
  D("screen_gate", "Porte du jubé", "Gate in the choir screen", 6, 1.5, "", 9, "porte du jubé grille du chœur screen gate", (K, o) => { doorway(K, o, o, { f: "wood", fcol: C.oak, leaf: "bars", dbl: 1 }); return "box"; });
  D("sanctum_veil", "Voile du sanctuaire", "Veil before the sanctum", 8, 1, "", 10, "voile sanctuaire rideau saint des saints veil sanctum", (K, { w, H, r }) => {
    for (const sx of [-1, 1]) { K.cyl(.6, H, sx * w * .45, H / 2, 0, C.gold, 0, 0, 0, 8); K.ball(.8, sx * w * .45, H + .2, 0, C.gold); } K.cyl(.25, w * .9, 0, H - .3, 0, C.gold, 0, 0, H2, 6);
    for (let i = 0; i < 7; i++) K.box(w * .9 / 7 + .05, H - .6, .15, -w * .45 + (i + .5) * w * .9 / 7, (H - .6) / 2 + .1, (i % 2) * .15, i % 2 ? C.purple : "#6e4a80"); void r; return "box";
  });
  D("crypt_stair", "Descente à la crypte", "Stair opening down to the crypt", 6, 10, "", .6, "descente crypte escalier vers le bas stairs down crypt", (K, { w, h, H }) => {
    K.box(w * .7, .05, h * .8, 0, .02, 0, C.hole); for (let i = 0; i < 5; i++) K.box(w * .6, .1, h * .12, 0, .06, -h * .32 + i * h * .16, C.stone[i % 2 ? 1 : 3]);
    for (const sx of [-1, 1]) { K.box(.6, H * 2, h * .85, sx * w * .4, H, 0, C.stone[2]); for (let i = 0; i < 4; i++) K.box(.12, 2, .12, sx * w * .4, H * 2 + 1, -h * .35 + i * h * .23, C.iron); K.box(.15, .15, h * .75, sx * w * .4, H * 2 + 2, 0, C.iron); } return "box";
  });

  into("mage");
  D("warded_door", "Porte scellée par un sceau magique", "Warded door with a glowing lock", 5, 1.5, "", 8, "porte scellée sceau magique protection warded door ward", (K, o) => { doorway(K, o, o, { f: "stone", fcol: C.dstone, leaf: "studded" }); K.cyl(1.4, .2, 0, o.H * .45, .5, C.arcane, H2, 0, 0, 12); o.G.cyl(1.6, .22, 0, o.H * .45, .55, C.arcane, H2, 0, 0, 12); o.spots.push([0, 1.5, 8, 6]); return "box"; });
  D("round_door", "Porte ronde ferrée de la tour", "Round iron-bound tower door", 5, 1.5, "", 8, "porte ronde tour round door tower", (K, o) => { doorway(K, o, o, { f: "stone", leaf: "none", arch: 1, oh: o.H * .55 }); K.cyl(o.w * .58, .35, 0, o.H * .38, o.h / 2 + .4, C.oak, H2, 0, 0, 14, o.H * .7); K.box(o.w * .58, .2, .45, 0, o.H * .38, o.h / 2 + .45, C.iron); K.box(.3, .3, .5, o.w * .2, o.H * .38, o.h / 2 + .55, C.brass); return "box"; });
  D("bookshelf_door", "Bibliothèque pivotante", "Bookshelf that swings open", 6, 2, "", 9, "bibliothèque pivotante passage secret bookshelf door secret", (K, o) => {
    const { w, h, H, r } = o; wallWith(K, r, w, h, H, C.stone[1], [0, 0, 3, H * .8]); K.box(3, H * .8, .1, 0, H * .4, 0, C.hole);
    const ry = -1.1, cx = 1.6, cz = 1.6; K.box(3, H * .8, 1, cx, H * .4, cz, C.wood[2], ry);                // the shelf, swung open on its hinge
    for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) { const t = -1.1 + i * .44, y = .5 + j * H * .18, hh = .6 + r() * .3; K.box(.36, hh, .7, cx + t * Math.cos(ry) + .45 * Math.sin(ry), y + hh / 2, cz - t * Math.sin(ry) + .45 * Math.cos(ry), pick(["#7a2a22", "#3e5a7a", "#4f6b45", "#a07a3a"], r), ry); }
    return "box";
  });
  D("arcane_barrier", "Barrière arcanique", "Shimmering arcane barrier in a doorway", 6, 1.5, "b", 9, "barrière arcanique champ de force mur magique arcane barrier force field", (K, o) => { doorway(K, o, o, { f: "stone", fcol: C.dstone, leaf: "none", arch: 1 }); const ow = o.w * .62, oh = o.H * .8; K.box(ow - .1, oh - .1, .1, 0, oh / 2, 0, "#9a7ad8"); o.G.box(ow, oh, .2, 0, oh / 2, 0, C.arcane); o.spots.push([0, 1, 8, 6]); return "box"; });
  D("roof_trapdoor", "Trappe vers l'observatoire", "Roof trapdoor to the observatory", 4, 4, "l", 10, "trappe observatoire toit roof trapdoor", (K, o) => MODELS.ceiling_hatch(K, o));
  D("arrow_slit", "Meurtrière", "Arrow-slit window", 6, 1.5, "b", 9, "meurtrière archère fente de tir arrow slit loophole", (K, o) => { const { w, h, H, r } = o; wallWith(K, r, w, h, H, null, [0, H * .3, .5, H * .45]); K.box(.5, H * .45, .1, 0, H * .52, 0, "#c8d8e8"); return "box"; });

  into("sewer");
  D("iron_grate", "Grille de tunnel verrouillée", "Locked iron grate across a tunnel", 8, 1.5, "b", 8, "grille de tunnel verrouillée iron grate tunnel", { f: "stone", fcol: C.brick, leaf: "bars", arch: 1 });
  D("rusted_hatch", "Trappe en fer rouillée", "Rusted iron hatch", 4, 4, "", .4, "trappe en fer rouillée plaque d'égout rusted iron hatch", (K, { w, h, H }) => {
    K.box(w, H, h, 0, H / 2, 0, C.stone[2]); K.box(w * .75, .12, h * .75, 0, H + .05, 0, C.rust); for (const t of [-.2, 0, .2]) K.box(w * .75, .08, .15, 0, H + .1, t * h, "#5a3a22"); for (const sx of [-1, 1]) K.box(.4, .15, .3, sx * w * .25, H + .1, -h * .38, C.iron); K.cyl(.6, .1, 0, H + .14, h * .2, C.iron, 0, 0, 0, 8); return "box";
  });
  D("cellar_doors", "Portes de cave sur la rue", "Slanted cellar doors to the street", 6, 5, "", 2.5, "portes de cave trappe de cave cellar doors bulkhead", (K, { w, h, H }) => {
    K.box(w, H * .2, h, 0, H * .1, 0, C.stone[2]); const a = Math.atan2(H * .8, h * .9); for (const sx of [-1, 1]) { K.box(w * .48, .25, Math.hypot(h * .9, H * .8), sx * w * .25, H * .2 + H * .4, 0, C.wood[1], 0, a); K.box(w * .48, .1, .3, sx * w * .25, H * .62, 0, C.iron, 0, a); }
    for (const sx of [-1, 1]) K.box(.3, H, h, sx * (w / 2 - .15), H / 2, 0, C.stone[3]); return "box";
  });
  D("cellar_doorway", "Porte de cave voûtée et marches", "Arched cellar doorway with steps", 6, 4, "", 8, "porte de cave voûtée marches cellar doorway steps", (K, o) => {
    const { w, h, H } = o; doorway(K, o, { ...o, h: 1.5 }, { f: "stone", fcol: C.brick, leaf: "planks", arch: 1, open: .3 }); for (let i = 0; i < 3; i++) K.box(w * .45, .4 * (3 - i), .6, 0, .2 * (3 - i), .9 + i * .6, C.stone[i % 2 ? 1 : 3]); void h; return "box";
  });
  D("crawl_pipe", "Conduit où l'on rampe", "Outflow pipe wide enough to crawl", 6, 4, "d", 4, "conduit tuyau buse ramper pipe crawl culvert", (K, { w, h, H }) => {
    K.box(w, H, h * .4, 0, H / 2, -h * .3, C.brick); K.cyl(H * .8, h * .8, 0, H * .45, 0, "#6a6660", H2, 0, 0, 12); K.cyl(H * .62, .1, 0, H * .45, h * .41, C.hole, H2, 0, 0, 12); K.box(1.5, .08, 2, 0, .04, h * .6, C.sewage); return "box";
  });
  D("masonry_hole", "Trou dans la maçonnerie", "Hole knocked through to the next tunnel", 6, 1.5, "", 8, "trou maçonnerie brèche briques hole masonry breach", (K, o) => { const { w, h, H, r } = o; wallWith(K, r, w, h, H, C.brick, [.3, .4, 2.6, 3]); for (let i = 0; i < 10; i++) K.box(.9, .4, .45, (r() - .5) * 3.5, .2, .8 + r() * 1.5, pick([C.brick, "#8a4e3a"], r), r() * 6); return "box"; });

/*@ROOMS@*/
  window.PROPS = { rooms: ROOMS, kinds: KINDS, heights: HEIGHTS, models: MODELS, lod: Object.fromEntries(Object.keys(KINDS).map(k => [k, 1])) };

  /* ---------- the flat map: the same model, seen from above ---------- */
  const hex = c => { c = c.replace("#", ""); return [0, 2, 4].map(i => parseInt(c.slice(i, i + 2), 16)); };
  const shade = (col, k) => { const [r, g, b] = hex(col); const f = v => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(r)},${f(g)},${f(b)})`; };
  function planKit() {
    const parts = [], K = {};
    const add = (p) => { if (!K.overhead) parts.push(p); };
    const boxFoot = (sx, sy, sz, rx, rz) => [Math.abs(sx * Math.cos(rz)) + Math.abs(sy * Math.sin(rz)), Math.abs(sz * Math.cos(rx)) + Math.abs(sy * Math.sin(rx))];
    return Object.assign(K, {
      parts,
      box: (sx, sy, sz, x, y, z, col, ry = 0, rx = 0, rz = 0) => { const [fx, fz] = boxFoot(sx, sy, sz, rx, rz); add({ t: "r", x, z, w: fx, h: fz, ry, top: y + Math.max(sy / 2, Math.abs(sz * Math.sin(rx)) / 2, Math.abs(sx * Math.sin(rz)) / 2), col }); },
      cyl: (d, len, x, y, z, col, rx = 0, ry = 0, rz = 0, n = 8, dz) => {
        if (Math.abs(Math.sin(rx)) > .7) add({ t: "r", x, z, w: d, h: len, ry, top: y + d / 2, col, round: 1 });
        else if (Math.abs(Math.sin(rz)) > .7) add({ t: "r", x, z, w: len, h: dz ?? d, ry, top: y + d / 2, col, round: 1 });
        else add({ t: "e", x, z, w: d, h: dz ?? d, ry, top: y + len / 2, col });
      },
      cone: (d, len, x, y, z, col) => add({ t: "e", x, z, w: d, h: d, ry: 0, top: y + len / 2, col }),
      rod: (ax, ay, az, bx, by, bz, t, col) => { if (Math.hypot(bx - ax, bz - az) < t * 1.5) add({ t: "e", x: (ax + bx) / 2, z: (az + bz) / 2, w: t * 1.4, h: t * 1.4, ry: 0, top: Math.max(ay, by), col }); else add({ t: "l", ax, az, bx, bz, w: t, top: Math.max(ay, by), col }); },
      rock: (i, sx, sy, sz, x, y, z, col, ry = 0) => add({ t: "e", x, z, w: sx, h: sz, ry, top: y + sy * .6, col, lumpy: 1 }),
      blob: (i, sx, sy, sz, x, y, z, col, ry = 0) => add({ t: "e", x, z, w: sx, h: sz, ry, top: y + sy / 2, col, lumpy: 1 }),
      ball: (d, x, y, z, col) => add({ t: "e", x, z, w: d, h: d, ry: 0, top: y + d / 2, col }),
      geo: () => {},
    });
  }
  const NOOP = new Proxy({}, { get: () => () => {} });
  const planCache = new Map();
  window.PROPS.plan = (k, it, S, ink) => {
    const key = k + "|" + it.id + "|" + it.w + "|" + it.h + "|" + (it.zft ?? "");
    if (planCache.has(key)) return planCache.get(key);
    const K = planKit(), H = (it.zft ?? HEIGHTS[k]) * .6, r = seeded(it.id + k);
    try { MODELS[k](K, { w: it.w, h: it.h, H, r, G: NOOP, D: NOOP, spots: [], lamp: [] }); } catch (e) { console.warn(k, e); }
    const top = Math.max(.01, ...K.parts.map(p => p.top));
    const out = K.parts.sort((a, b) => a.top - b.top).map(p => {
      const f = shade(p.col, .82 + .3 * Math.max(0, Math.min(1, p.top / top))), sw = Math.max(.5, Math.min(1.2, (p.w || 1) * S * .06)).toFixed(2);
      if (p.t === "l") return `<line x1="${(p.ax * S).toFixed(1)}" y1="${(p.az * S).toFixed(1)}" x2="${(p.bx * S).toFixed(1)}" y2="${(p.bz * S).toFixed(1)}" stroke="${ink}" stroke-width="${(p.w * S + 1.4).toFixed(1)}" stroke-linecap="round"/><line x1="${(p.ax * S).toFixed(1)}" y1="${(p.az * S).toFixed(1)}" x2="${(p.bx * S).toFixed(1)}" y2="${(p.bz * S).toFixed(1)}" stroke="${f}" stroke-width="${Math.max(.6, p.w * S - .4).toFixed(1)}" stroke-linecap="round"/>`;
      const tr = `transform="translate(${(p.x * S).toFixed(1)},${(p.z * S).toFixed(1)})${p.ry ? ` rotate(${(-p.ry * 180 / PI).toFixed(1)})` : ""}"`;
      if (p.t === "e") return `<ellipse ${tr} rx="${(p.w * S / 2).toFixed(1)}" ry="${(p.h * S / 2).toFixed(1)}" fill="${f}" stroke="${ink}" stroke-width="${sw}"/>`;
      return `<rect ${tr} x="${(-p.w * S / 2).toFixed(1)}" y="${(-p.h * S / 2).toFixed(1)}" width="${(p.w * S).toFixed(1)}" height="${(p.h * S).toFixed(1)}" rx="${p.round ? Math.min(p.w, p.h) * S / 2 : 0}" fill="${f}" stroke="${ink}" stroke-width="${sw}"/>`;
    }).join("");
    if (planCache.size > 4000) planCache.clear();
    planCache.set(key, out);
    return out;
  };
})();
