/* Porteurs · Bearers — onglet « Carte » d'une campagne
   La carte annotée du dépôt (carte-annotee.jpg), découpée en tuiles Deep Zoom (carte/archipel_files/),
   affichée avec OpenSeadragon. Par-dessus, une couche SVG : des épingles aux étapes du voyage, reliées
   dans l'ordre par un fil rouge. La dernière étape est « Nous sommes ici ».
   Données : campagnes/<id>.carte = { etapes: [{ id, x, y, nom, note, quand }] }, x et y de 0 à 1 sur l'image.
   Le MJ place, déplace et nomme les épingles ; les joueurs voient la carte et le trajet. */
"use strict";
const CarteUI = (() => {
  const MAP = { url: "carte/archipel_files/", w: 12780, h: 7404, tile: 1022, overlap: 1 };
  const OSD_URLS = ["https://cdnjs.cloudflare.com/ajax/libs/openseadragon/4.1.0/openseadragon.min.js",
    "https://cdn.jsdelivr.net/npm/openseadragon@4.1.0/build/openseadragon/openseadragon.min.js"];
  let V = null;            // carte ouverte : { cid, c, viewer, el, svg, adding, drag, sel }
  let osdP = null;
  let RET = null;          // ouverte depuis une fiche : { back: hash de la fiche, label }
  const available = c => !!c && (c.lore === "archipel" || !!c.carte);
  const stops = c => (c.carte && Array.isArray(c.carte.etapes)) ? c.carte.etapes : [];
  const T = (fr, en) => LANG === "en" ? en : fr;   // textes dessinés dans la carte (hors traduction automatique)
  const uid = () => Math.random().toString(36).slice(2, 9);

  function loadOSD() {
    if (window.OpenSeadragon) return Promise.resolve(window.OpenSeadragon);
    if (!osdP) osdP = new Promise((res, rej) => {
      const next = i => {
        if (i >= OSD_URLS.length) { osdP = null; rej(new Error("osd")); return; }
        const s = document.createElement("script"); s.src = OSD_URLS[i]; s.async = true;
        s.onload = () => window.OpenSeadragon ? res(window.OpenSeadragon) : next(i + 1);
        s.onerror = () => { s.remove(); next(i + 1); };
        document.head.appendChild(s);
      };
      next(0);
    });
    return osdP;
  }

  /* ---------------- Onglet ---------------- */
  // depuis une fiche de personnage : la carte s'ouvre en plein écran, avec un retour à la fiche
  function openFrom(cid, back, label) { RET = { back, label }; location.hash = `c-${cid}--carte`; }
  function forSheet(p) {
    const c = getCamp(p.campagne); if (available(c)) return c;
    const all = Object.keys(Store.camps || {}).map(getCamp).filter(available);
    return all.length === 1 ? all[0] : null;
  }
  function tab(c, body) {
    destroy();
    const ed = Store.canEdit, ret = RET; RET = null;
    body.innerHTML = `<div class="carte-wrap" id="carteWrap">
        <div class="carte-tools">
          ${ret ? `<button class="btn ghost small" id="cBack">← ${esc(ret.label)}</button>` : ""}
          ${ed ? `<button class="btn small" id="cAdd" aria-pressed="false">📍 Ajouter une étape</button>` : ""}
          <button class="btn ghost small" id="cHere" hidden>Nous sommes ici</button>
          <span class="carte-zoom"><button class="icon-btn" id="cOut" aria-label="Dézoomer">−</button><button class="icon-btn" id="cIn" aria-label="Zoomer">+</button><button class="icon-btn" id="cHome" aria-label="Toute la carte">⤢</button></span>
          <button class="icon-btn" id="cFull">Plein écran</button>
        </div>
        <div class="carte-view" id="carteV" data-noi18n>
          <svg class="carte-svg" id="carteSvg" aria-hidden="true"><defs>
            <radialGradient id="pinRed" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="#ff8a80"/><stop offset=".45" stop-color="#d32f2f"/><stop offset="1" stop-color="#7f1010"/></radialGradient>
            <radialGradient id="pinGold" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="#fff3c4"/><stop offset=".45" stop-color="#e3a43f"/><stop offset="1" stop-color="#8a4d0c"/></radialGradient>
            <filter id="strShadow" x="-10%" y="-10%" width="120%" height="140%"><feGaussianBlur stdDeviation="1.6"/></filter>
          </defs><g id="cStr"></g><g id="cBends"></g><g id="cPins"></g></svg>
          <p class="carte-hint" id="cHint" hidden></p>
          <div class="carte-pop" id="cPop" hidden></div>
          <p class="carte-load" id="cLoad">Chargement de la carte…</p>
        </div>
        <p class="muted carte-legend">Pincez ou faites défiler pour zoomer. ${ed ? "Touchez « Ajouter une étape », puis l'endroit où se trouve la Compagnie. Faites glisser une épingle pour la déplacer, ou touchez un fil pour y poser un point de courbe, que vous pouvez faire glisser (deux touches rapides l'enlèvent)." : "Le MJ place les épingles : le fil rouge suit le voyage de la Compagnie."}</p>
      </div>
      <h2 class="sec" id="cListH"></h2><div class="list" id="cList"></div>`;
    V = { cid: c.id, c, el: $("#carteWrap", body), body, adding: false, drag: null, sel: null, viewer: null, ret };
    if (ret) { V.el.classList.add("full"); document.body.classList.add("carte-open"); $("#cFull").textContent = "Quitter le plein écran"; }
    $("#cBack")?.addEventListener("click", () => { document.body.classList.remove("carte-open"); location.hash = ret.back; });
    paintList();
    bind(body);
    start();
  }
  async function start() {
    const mine = V;
    try { await loadOSD(); } catch (e) { if (V === mine) $("#cLoad").textContent = "La carte n'a pas pu se charger : vérifiez la connexion, puis rouvrez l'onglet."; return; }
    if (V !== mine) return;
    const OSD = window.OpenSeadragon;
    const viewer = OSD({
      element: $("#carteV"), showNavigationControl: false, showNavigator: false,
      // tuiles en <img> plutôt que dans un <canvas> : certains Firefox (zoom de page < 100 %, rendu logiciel) laissent le canvas vide
      useCanvas: false,
      tileSources: { Image: { xmlns: "http://schemas.microsoft.com/deepzoom/2008", Url: MAP.url, Format: "jpg", Overlap: String(MAP.overlap), TileSize: String(MAP.tile), Size: { Width: String(MAP.w), Height: String(MAP.h) } } },
      visibilityRatio: 1, constrainDuringPan: true, minZoomImageRatio: 1, maxZoomPixelRatio: 2, animationTime: 0.9, springStiffness: 7.5,
      immediateRender: false, imageLoaderLimit: 6, preserveImageSizeOnResize: true,
      gestureSettingsMouse: { clickToZoom: false, dblClickToZoom: true, scrollToZoom: true },
      gestureSettingsTouch: { pinchRotate: false, flickEnabled: true, clickToZoom: false, dblClickToZoom: true },
      gestureSettingsPen: { clickToZoom: false }
    });
    V.viewer = viewer;
    viewer.addHandler("open", () => { $("#cLoad")?.remove(); fillView(); draw(); focusHere(true); });
    viewer.addHandler("open-failed", () => { const l = $("#cLoad"); if (l) l.textContent = "La carte n'a pas pu se charger."; });
    ["update-viewport", "animation"].forEach(ev => viewer.addHandler(ev, draw));
    viewer.addHandler("resize", () => { if (V && V.viewer) { fillView(); draw(); } });
    viewer.addHandler("canvas-click", e => {
      if (!e.quick) return;
      if (V.adding) { e.preventDefaultAction = true; addAt(e.position); return; }
      hidePop();
    });
    // le calque SVG reste à côté du conteneur d'OpenSeadragon (pas dedans) : une épingle reçoit le doigt avant la carte
  }
  function destroy() {
    document.body.classList.remove("carte-open");
    if (!V) return;
    try { V.viewer && V.viewer.destroy(); } catch (e) { }
    V = null;
  }
  function alive(cid) { return !!V && V.cid === cid && document.body.contains(V.el); }
  function update(c) { if (!V) return; V.c = c; paintList(); draw(); if (V.sel && !stops(c).some(s => s.id === V.sel)) hidePop(); else if (V.sel) showPop(V.sel); }

  /* ---------------- Dessin : fil rouge et épingles ---------------- */
  const vpPoint = s => new OpenSeadragon.Point(s.x, s.y * MAP.h / MAP.w);
  function screenOf(s) { const p = V.viewer.viewport.pixelFromPoint(vpPoint(s), true); return { x: p.x, y: p.y }; }
  function draw() {
    if (!V || !V.viewer || !V.viewer.world.getItemCount()) return;
    const list = stops(V.c), pts = list.map(screenOf), svg = $("#carteSvg");
    const r = $("#carteV").getBoundingClientRect(); svg.setAttribute("width", r.width); svg.setAttribute("height", r.height);
    // fil : une courbe qui pend un peu entre deux épingles, comme une ficelle tendue sur une carte
    // le fil est une seule courbe lisse (Catmull-Rom centripète) qui passe par chaque épingle ;
    // le MJ peut courber un tronçon : etapes[i].courbes = [{ x, y }, …] (0 à 1 sur l'image), points de passage dans l'ordre
    const way = [], segOf = [];   // points de passage ; pour chacun { i : étape d'arrivée du tronçon, k : rang du point de courbe, -1 pour l'épingle }
    pts.forEach((p, i) => {
      if (i) bendsOf(list[i]).forEach((k, n) => { way.push(screenOf(k)); segOf.push({ i, k: n }); });
      way.push(p); segOf.push({ i, k: -1 });
    });
    const cubics = way.slice(1).map((p2, j) => {
      const p1 = way[j], p0 = way[j - 1] || { x: 2 * p1.x - p2.x, y: 2 * p1.y - p2.y }, p3 = way[j + 2] || { x: 2 * p2.x - p1.x, y: 2 * p2.y - p1.y };
      const d1 = Math.sqrt(Math.hypot(p1.x - p0.x, p1.y - p0.y)), d2 = Math.sqrt(Math.hypot(p2.x - p1.x, p2.y - p1.y)), d3 = Math.sqrt(Math.hypot(p3.x - p2.x, p3.y - p2.y));
      if (d2 < 1e-3) return [p1, p1, p2, p2];
      const c = (a, b, m, da, db) => da < 1e-3 ? { x: m.x + (b.x - a.x) / 6, y: m.y + (b.y - a.y) / 6 } : {
        x: (da * da * b.x - db * db * a.x + (2 * da * da + 3 * da * db + db * db) * m.x) / (3 * da * (da + db)),
        y: (da * da * b.y - db * db * a.y + (2 * da * da + 3 * da * db + db * db) * m.y) / (3 * da * (da + db))
      };
      return [p1, c(p0, p2, p1, d1, d2), c(p3, p1, p2, d3, d2), p2];
    });
    const f = n => n.toFixed(1), seg = c => ` C${f(c[1].x)},${f(c[1].y)} ${f(c[2].x)},${f(c[2].y)} ${f(c[3].x)},${f(c[3].y)}`;
    let d = way.length ? `M${f(way[0].x)},${f(way[0].y)}` : "";
    cubics.forEach(c => { d += seg(c); });
    $("#cStr").innerHTML = pts.length > 1 ? `<path d="${d}" class="str-shadow" transform="translate(1.5,3)" filter="url(#strShadow)"/><path d="${d}" class="str"/><path d="${d}" class="str-twist"/>` : "";
    // MJ : un trait invisible épais par tronçon (toucher la corde = poser un point de courbe), et une poignée par point
    // de courbe ; un tronçon sans point a sa poignée au milieu (la glisser pose le premier point)
    const hits = {}, bends = [];
    cubics.forEach((c, j) => { const t = segOf[j + 1]; (hits[t.i] = hits[t.i] || { from: c[0], d: "" }).d += seg(c); });
    way.forEach((w, j) => {
      const t = segOf[j];
      if (t.k >= 0) bends.push({ id: list[t.i].id, k: t.k, x: w.x, y: w.y });
      else if (t.i > 0 && segOf[j - 1].k < 0) { const [a, b1, b2, b] = cubics[j - 1]; bends.push({ id: list[t.i].id, k: -1, x: (a.x + 3 * b1.x + 3 * b2.x + b.x) / 8, y: (a.y + 3 * b1.y + 3 * b2.y + b.y) / 8 }); }
    });
    V.cubics = cubics; V.segOf = segOf;
    $("#cBends").innerHTML = Store.canEdit && !V.adding
      ? Object.entries(hits).map(([i, h]) => `<path d="M${f(h.from.x)},${f(h.from.y)}${h.d}" class="str-hit" data-seg="${i}"/>`).join("")
        + bends.map(b => `<g class="bend${b.k >= 0 ? " on" : ""}" data-bend="${esc(b.id)}" data-k="${b.k}"><circle cx="${f(b.x)}" cy="${f(b.y)}" r="16" class="bend-hit"/><circle cx="${f(b.x)}" cy="${f(b.y)}" r="5" class="bend-dot"/></g>`).join("")
      : "";
    const zoom = V.viewer.viewport.getZoom(true) / V.viewer.viewport.getHomeZoom(), showNames = zoom > 1.8 || list.length <= 6;
    $("#cPins").innerHTML = list.map((s, i) => {
      const p = pts[i], here = i === list.length - 1, hx = p.x + (here ? 8 : 6), hy = p.y - (here ? 28 : 22), rr = here ? 11 : 8.5;
      const name = s.nom || T(`Étape ${i + 1}`, `Stop ${i + 1}`);
      return `<g class="pin${here ? " here" : ""}${V.sel === s.id ? " sel" : ""}" data-pin="${esc(s.id)}" transform="translate(0,0)">
        <ellipse cx="${p.x + 3}" cy="${p.y + 1.5}" rx="${here ? 6 : 4.5}" ry="2" class="pin-sh"/>
        <line x1="${p.x}" y1="${p.y}" x2="${hx}" y2="${hy}" class="pin-needle"/>
        ${here ? `<circle cx="${hx}" cy="${hy}" r="${rr + 3}" class="pin-pulse"/>` : ""}
        <circle cx="${hx}" cy="${hy}" r="${rr}" fill="url(#${here ? "pinGold" : "pinRed"})" class="pin-head"/>
        <text x="${hx}" y="${hy + 3.4}" class="pin-n">${i + 1}</text>
        <circle cx="${hx}" cy="${hy}" r="${rr + 10}" class="pin-hit"/>
        ${showNames || here ? `<g class="pin-tag"><rect x="${hx + rr + 4}" y="${hy - 10}" rx="4" height="20" width="${14 + 7.2 * (here ? name.length + 18 : name.length)}"/><text x="${hx + rr + 11}" y="${hy + 4}">${esc(name)}${here ? T(" · Nous sommes ici", " · We are here") : ""}</text></g>` : ""}
      </g>`;
    }).join("");
    fitTags();
    $("#cHere").hidden = !list.length;
    if (V.sel) placePop();
  }

  // fond des étiquettes à la largeur réelle du texte (mesurée une fois par texte, remesurée quand les polices arrivent)
  const tagW = new Map();
  function fitTags() {
    document.querySelectorAll("#cPins .pin-tag").forEach(g => {
      const t = g.querySelector("text"), k = t.textContent;
      if (!tagW.has(k)) { const w = t.getComputedTextLength(); if (!w) return; tagW.set(k, w); }
      g.querySelector("rect").setAttribute("width", (tagW.get(k) + 15).toFixed(1));
    });
  }
  if (document.fonts) document.fonts.addEventListener("loadingdone", () => { tagW.clear(); if (V && V.viewer) draw(); });

  // points de courbe d'une étape (l'ancien champ « courbe », un seul point, est encore lu)
  function bendsOf(s) {
    const l = Array.isArray(s.courbes) ? s.courbes : (s.courbe ? [s.courbe] : []);
    return l.filter(k => k && typeof k.x === "number" && typeof k.y === "number");
  }
  function setBends(s, l) { delete s.courbe; if (l.length) s.courbes = l; else delete s.courbes; }
  // rang où insérer un point touché sur le tronçon i : le morceau de courbe le plus proche du doigt
  function rankAt(i, x, y) {
    let best = Infinity, rank = 0;
    (V.cubics || []).forEach((c, j) => {
      const t = V.segOf[j + 1]; if (t.i !== i) return;
      const n = t.k >= 0 ? t.k : bendsOf(stops(V.c)[i]).length;   // ce morceau finit au point n (ou à l'épingle)
      for (let u = 0; u <= 1; u += 0.05) {
        const v = 1 - u, px = v * v * v * c[0].x + 3 * v * v * u * c[1].x + 3 * v * u * u * c[2].x + u * u * u * c[3].x,
          py = v * v * v * c[0].y + 3 * v * v * u * c[1].y + 3 * v * u * u * c[2].y + u * u * u * c[3].y, e = Math.hypot(px - x, py - y);
        if (e < best) { best = e; rank = n; }
      }
    });
    return rank;
  }

  /* ---------------- Liste du trajet ---------------- */
  function paintList() {
    const list = stops(V.c), ed = Store.canEdit;
    $("#cListH").textContent = `Trajet · ${list.length} étape${list.length > 1 ? "s" : ""}`;
    $("#cList").innerHTML = list.length ? list.map((s, i) => {
      const here = i === list.length - 1;
      return `<article class="item stop${here ? " here" : ""}"><div class="item-h"><h3><span class="stop-n">${i + 1}</span>${esc(s.nom || `Étape ${i + 1}`)}</h3>
        <span class="row" style="gap:6px">${here ? `<span class="pill on">Nous sommes ici</span>` : ""}<button class="icon-btn" data-goto="${esc(s.id)}">Voir</button>${ed ? `<button class="icon-btn" data-edit="${esc(s.id)}">Modifier</button>` : ""}</span></div>
        ${s.quand || s.note ? `<p class="muted" style="margin:4px 0 0;font-size:.9rem">${s.quand ? `<b>${esc(s.quand)}</b>${s.note ? " · " : ""}` : ""}${esc(s.note || "")}</p>` : ""}
        ${ed ? `<div class="row stop-act"><button class="icon-btn" data-up="${i}"${i ? "" : " disabled"} aria-label="Plus tôt">↑</button><button class="icon-btn" data-down="${i}"${here ? " disabled" : ""} aria-label="Plus tard">↓</button>${!here ? `<button class="icon-btn" data-again="${esc(s.id)}">Revenir ici</button>` : ""}</div>` : ""}</article>`;
    }).reverse().join("") : `<p class="empty">${ed ? "Aucune étape. Touchez « Ajouter une étape », puis l'endroit où commence l'aventure." : "Le MJ n'a pas encore placé d'épingle."}</p>`;
  }

  /* ---------------- Interactions ---------------- */
  function bind(body) {
    $("#cAdd")?.addEventListener("click", () => setAdding(!V.adding));
    $("#cHere").addEventListener("click", () => focusHere(false));
    $("#cIn").addEventListener("click", () => V.viewer && V.viewer.viewport.zoomBy(1.6));
    $("#cOut").addEventListener("click", () => V.viewer && V.viewer.viewport.zoomBy(1 / 1.6));
    $("#cHome").addEventListener("click", () => { if (!V.viewer) return; const vp = V.viewer.viewport; vp.zoomTo(vp.getMinZoom()); vp.panTo(vp.getHomeBounds().getCenter()); });
    $("#cFull").addEventListener("click", () => {
      const on = V.el.classList.toggle("full"); document.body.classList.toggle("carte-open", on);
      $("#cFull").textContent = on ? "Quitter le plein écran" : "Plein écran";
      setTimeout(() => { if (V && V.viewer) { fillView(); draw(); } }, 60);
    });
    $("#cList").addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return;
      const list = stops(V.c);
      if (b.dataset.goto) { const s = list.find(x => x.id === b.dataset.goto); if (s) { V.el.scrollIntoView({ behavior: "smooth", block: "start" }); flyTo(s, 3); showPop(s.id); } }
      else if (b.dataset.edit) edit(b.dataset.edit);
      else if (b.dataset.up) move(+b.dataset.up, -1);
      else if (b.dataset.down) move(+b.dataset.down, 1);
      else if (b.dataset.again) { const s = list.find(x => x.id === b.dataset.again); if (s) save([...list, { id: uid(), x: s.x, y: s.y, nom: s.nom, note: "", quand: "" }], "Retour à « " + (s.nom || "cette étape") + " ».") }
    });
    // épingles : toucher pour voir, glisser pour déplacer (MJ)
    const svg = $("#carteSvg");
    svg.addEventListener("pointerdown", e => {
      const bg = e.target.closest("[data-bend]"), hit = e.target.closest("[data-seg]");
      if ((bg || hit) && Store.canEdit && V.viewer) {
        e.stopPropagation(); e.preventDefault();
        const r = svg.getBoundingClientRect(), list = stops(V.c);
        V.drag = bg ? { bend: bg.dataset.bend, k: +bg.dataset.k, x0: e.clientX, y0: e.clientY, moved: false, pid: e.pointerId }
          : { bend: list[+hit.dataset.seg].id, k: -2, rank: rankAt(+hit.dataset.seg, e.clientX - r.left, e.clientY - r.top), x0: e.clientX, y0: e.clientY, moved: false, pid: e.pointerId };
        try { svg.setPointerCapture(e.pointerId); } catch (er) { }
        V.viewer.setMouseNavEnabled(false);
        V.c = { ...V.c, carte: { ...(V.c.carte || {}), etapes: stops(V.c).map(x => ({ ...x })) } };
        return;
      }
      const g = e.target.closest("[data-pin]"); if (!g) return;
      e.stopPropagation(); e.preventDefault();
      V.drag = { id: g.dataset.pin, x0: e.clientX, y0: e.clientY, moved: false, pid: e.pointerId };
      try { svg.setPointerCapture(e.pointerId); } catch (er) { }
      if (Store.canEdit && V.viewer) {
        V.viewer.setMouseNavEnabled(false);
        V.c = { ...V.c, carte: { ...(V.c.carte || {}), etapes: stops(V.c).map(x => ({ ...x })) } };   // copie : les données de la base sont figées
      }
    });
    svg.addEventListener("pointermove", e => {
      const D = V && V.drag; if (!D || e.pointerId !== D.pid) return;
      if (!D.moved && Math.hypot(e.clientX - D.x0, e.clientY - D.y0) < 6) return;
      if (!Store.canEdit) return;
      D.moved = true; hidePop();
      const s = stops(V.c).find(x => x.id === (D.bend || D.id)); if (!s) return;
      const r = V.viewer.container.getBoundingClientRect(), img = V.viewer.viewport.viewerElementToImageCoordinates(new OpenSeadragon.Point(e.clientX - r.left, e.clientY - r.top));
      const pt = { x: Math.max(0, Math.min(1, img.x / MAP.w)), y: Math.max(0, Math.min(1, img.y / MAP.h)) };
      if (D.bend) {
        const l = [...bendsOf(s)];
        if (D.k === -1) { l.splice(0, 0, pt); D.k = 0; }                 // poignée du milieu : premier point du tronçon
        else if (D.k === -2) { l.splice(D.rank, 0, pt); D.k = D.rank; }  // corde : nouveau point à sa place
        else l[D.k] = pt;
        setBends(s, l);
      } else { s.x = pt.x; s.y = pt.y; }
      draw();
    });
    const up = e => {
      const D = V && V.drag; if (!D || e.pointerId !== D.pid) return;
      V.drag = null; if (V.viewer) V.viewer.setMouseNavEnabled(true);
      if (D.bend && !D.moved) {
        const list = stops(V.c).map(x => ({ ...x })), s = list.find(x => x.id === D.bend); if (!s) return;
        if (D.k === -2) {   // toucher la corde : un point de courbe à cet endroit
          const r = V.viewer.container.getBoundingClientRect(), img = V.viewer.viewport.viewerElementToImageCoordinates(new OpenSeadragon.Point(e.clientX - r.left, e.clientY - r.top));
          const l = [...bendsOf(s)]; l.splice(D.rank, 0, { x: Math.max(0, Math.min(1, img.x / MAP.w)), y: Math.max(0, Math.min(1, img.y / MAP.h)) });
          setBends(s, l); save(list, null); V.lastTap = null; return;
        }
        // deux touches rapides sur un point de courbe : il disparaît
        const key = D.bend + ":" + D.k, t = Date.now(), last = V.lastTap; V.lastTap = { key, t };
        if (D.k >= 0 && last && last.key === key && t - last.t < 400) {
          V.lastTap = null;
          const l = [...bendsOf(s)]; l.splice(D.k, 1); setBends(s, l); save(list, null);
        }
        return;
      }
      if (D.moved) save(stops(V.c).map(x => ({ ...x })), null);
      else if (D.id) showPop(D.id);
    };
    svg.addEventListener("pointerup", up); svg.addEventListener("pointercancel", up);
    $("#cPop").addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.pedit) edit(b.dataset.pedit);
      else if (b.dataset.pclose != null) hidePop();
    });
    if (!bind.k) { document.addEventListener("keydown", onKey); bind.k = true; }
  }
  const onKey = e => { if (e.key === "Escape" && V) { if (V.adding) setAdding(false); else if (V.el.classList.contains("full")) $("#cFull").click(); } };
  function setAdding(on) {
    V.adding = on; const b = $("#cAdd"); if (b) { b.setAttribute("aria-pressed", on); b.textContent = on ? "Annuler" : "📍 Ajouter une étape"; }
    const h = $("#cHint"); h.hidden = !on; h.textContent = "Touchez la carte à l'endroit où se trouve la Compagnie.";
    $("#carteV").classList.toggle("adding", on); hidePop();
  }
  function addAt(pos) {
    const img = V.viewer.viewport.viewerElementToImageCoordinates(pos);
    if (img.x < 0 || img.y < 0 || img.x > MAP.w || img.y > MAP.h) { toast("Touchez la carte elle-même, pas le bord."); return; }
    const s = { id: uid(), x: Math.max(0, Math.min(1, img.x / MAP.w)), y: Math.max(0, Math.min(1, img.y / MAP.h)), nom: "", note: "", quand: "" };
    setAdding(false);
    const list = [...stops(V.c), s];
    save(list, null);          // l'épingle est posée tout de suite ; le formulaire sert à la nommer
    edit(s.id, list, true);
  }
  function edit(id, list = stops(V.c), isNew = false) {
    const i = list.findIndex(x => x.id === id), s = list[i]; if (!s) return;
    openForm({
      title: isNew ? "Nouvelle étape" : "Modifier l'étape", values: s,
      fields: [{ k: "nom", label: "Lieu", hint: "Le nom sur la carte, ou ce que la Compagnie y a trouvé." }, { k: "quand", label: "Quand", hint: "Séance 3, jour 12, au solstice…" }, { k: "note", label: "Note", type: "textarea" }],
      onSave: async v => { const l = list.map(x => x.id === id ? { ...x, ...v } : x); await save(l, isNew ? "Épingle posée." : null); },
      onDelete: async () => { await save(list.filter(x => x.id !== id), "Épingle retirée."); hidePop(); }
    });
  }
  function move(i, dir) { const l = [...stops(V.c)], j = i + dir; if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; save(l, null); }
  async function save(list, msg) {
    const c = { ...V.c, carte: { ...(V.c.carte || {}), etapes: list } };
    V.c = c; draw(); paintList();
    try { await saveCamp(c); if (msg) toast(msg); } catch (e) { }
  }
  // sur un écran en hauteur, la carte entière ne fait qu'une bande : on part en remplissant la hauteur
  function fillFactor() { const r = V.viewer.container.getBoundingClientRect(); return Math.max(1, (r.height / r.width) / (MAP.h / MAP.w)); }
  function fillView() {   // zoom minimum : la carte remplit toujours le cadre, sans bande vide
    const vp = V.viewer.viewport, f = fillFactor();
    vp.minZoomLevel = f > 1.02 ? vp.getHomeZoom() * f : null;
    vp.applyConstraints(true);
  }
  function flyTo(s, zoom) { if (!V.viewer) return; const vp = V.viewer.viewport; vp.panTo(vpPoint(s)); vp.zoomTo(vp.getHomeZoom() * Math.max(zoom, fillFactor())); vp.applyConstraints(); }
  function focusHere(first) { const l = stops(V.c); if (!l.length) return; const s = l[l.length - 1]; flyTo(s, first ? 2.2 : 3); }
  function showPop(id) {
    const l = stops(V.c), i = l.findIndex(x => x.id === id), s = l[i]; if (!s) return;
    V.sel = id; const pop = $("#cPop"), here = i === l.length - 1;
    pop.innerHTML = `<div class="cp-h"><span class="stop-n${here ? " here" : ""}">${i + 1}</span><b>${esc(s.nom || T(`Étape ${i + 1}`, `Stop ${i + 1}`))}</b><button class="icon-btn" data-pclose aria-label="Fermer">✕</button></div>
      ${here ? `<span class="pill on" style="margin:2px 0 4px">${T("Nous sommes ici", "We are here")}</span>` : ""}${s.quand ? `<p class="cp-q">${esc(s.quand)}</p>` : ""}${s.note ? `<p>${esc(s.note)}</p>` : ""}
      ${Store.canEdit ? `<button class="btn ghost small" data-pedit="${esc(s.id)}">${T("Modifier", "Edit")}</button>` : ""}`;
    pop.hidden = false; draw();
  }
  function placePop() {
    const pop = $("#cPop"), s = stops(V.c).find(x => x.id === V.sel); if (!s || pop.hidden) return;
    const p = screenOf(s), r = $("#carteV").getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
    let x = p.x - w / 2, y = p.y - h - 40; if (y < 8) y = p.y + 16;
    pop.style.left = Math.max(8, Math.min(r.width - w - 8, x)) + "px"; pop.style.top = Math.max(8, Math.min(r.height - h - 8, y)) + "px";
  }
  function hidePop() { if (!V) return; V.sel = null; const p = $("#cPop"); if (p) p.hidden = true; draw(); }

  return { tab, alive, update, destroy, available, stops, openFrom, forSheet };
})();
