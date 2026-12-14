/* Porteurs · Bearers — feuilleter un livre de sorts
   Sur la fiche d'un Livre de sorts, le bouton « Ouvrir le livre » (à côté des attributs) ouvre le livre :
   la couverture, puis une page par sort. On tourne les pages avec les flèches, en touchant le côté gauche
   ou droit du livre, à la molette ou d'un coup de doigt. ✕ ferme le livre ; il se rouvre à la dernière page vue.
   Feuilletage : StPageFlip (page-flip.js), chargé à la demande depuis jsDelivr. */
"use strict";
const LivreSorts = (() => {
  const LIB = "https://cdn.jsdelivr.net/npm/page-flip@2.0.7/dist/js/page-flip.browser.js";
  const KEY = "porteurs.livres";   // dernière page vue de chaque livre, sur cet appareil
  const L = (fr, en) => LANG === "en" ? en : fr;
  let libP = null, P = null;
  const last = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })();
  const remember = () => { if (!P) return; last[P.id] = P.flip.getCurrentPageIndex(); try { localStorage.setItem(KEY, JSON.stringify(last)); } catch (e) { } };

  function lib() {
    if (window.St && window.St.PageFlip) return Promise.resolve(window.St);
    if (!libP) libP = new Promise((res, rej) => {
      const s = document.createElement("script"); s.src = LIB; s.async = true;
      s.onload = () => window.St && window.St.PageFlip ? res(window.St) : rej(new Error("page-flip"));
      s.onerror = () => { libP = null; rej(new Error("page-flip")); };
      document.head.appendChild(s);
    });
    return libP;
  }
  const isBook = id => !!(G.byId[id] && G.byId[id].tk === "Spellbook");
  // bouton placé sur la fiche de la carte (app.js, cardSheet)
  const button = id => isBook(id) ? `<button class="btn small ls-open" data-openbook="${esc(id)}">📖 Ouvrir le livre</button>` : "";

  // glyphe de la main qui lance le sort : une paume ouverte, une rune au creux, des étincelles
  const HAND = `<svg class="ls-hand" viewBox="0 0 32 32" aria-hidden="true"><path d="M11 29c-3-2-5-6-5-10v-5c0-1.2 1.8-1.2 1.8 0V18M7.8 14.5V7.5c0-1.3 2-1.3 2 0v8M9.8 15.5V5c0-1.3 2.1-1.3 2.1 0v10.5M11.9 15.5V4.2c0-1.3 2.1-1.3 2.1 0v11.3M14 15.5V6c0-1.3 2-1.3 2 0v12.5c1.4-2.4 3-4 4.4-3.2 1 .6-.4 2.2-1.6 4.2-1.6 2.7-2.6 6.2-5 8.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M10.5 20.5l1.5-2.5 1.5 2.5-1.5 2.5z" fill="currentColor"/><path d="M22 4l.6 1.6 1.6.6-1.6.6L22 8.4l-.6-1.6-1.6-.6 1.6-.6zM26 10l.4 1 1 .4-1 .4-.4 1-.4-1-1-.4 1-.4z" fill="currentColor"/></svg>`;
  // lancer un sort du livre : la fiche affichée, sinon la fiche qui porte ce livre ; ouvre le lanceur de dés sur ce sort
  function cast(pid) {
    if (!P) return;
    const bookId = P.id, s = typeof sheetWithBook === "function" ? sheetWithBook(bookId) : null;
    if (!s) { toast(L("Équipez ce livre sur une fiche de Porteur pour lancer ses sorts.", "Equip this book on a Bearer's sheet to cast its spells.")); return; }
    const opts = DiceUI.options(s.p), key = [`s-${bookId}-${pid}`, `s-${bookId}`].find(k => opts.some(o => o.key === k)) || "free";
    // sort sans jet d'attaque (soins, effets) : ses dés sont posés dans les dés libres, avec le modificateur
    const sp = (G.powers || []).find(x => String(x.pid) === String(pid) && x.deck_id === bookId), m = key === "free" && sp ? /(\d+)\s*d\s*(\d+)(?:\s*\+\s*(\d+)(?!\s*d))?/i.exec(sp.text || "") : null;
    close(true);
    DiceUI.open(s, key, m ? { free: Array(+m[1]).fill(+m[2]), bonus: m[3] ? +m[3] : 0 } : {});
  }

  /* ---------------- Pages ---------------- */
  function pagesHTML(book) {
    const spells = (G.powers || []).filter(x => x.deck_id === book.id), n = spells.length;
    const atk = book.satk ? `${L("Attaque de sort", "Spell attack")} ${symLabel(book.satk[0])} + ${book.satk[1]}` : "";
    const cost = c => c ? `${"◆".repeat(c)} ${L(`${c} point${c > 1 ? "s" : ""} de sort`, `${c} spell point${c > 1 ? "s" : ""}`)}` : L("Gratuit", "Free");
    const pages = [`<div class="ls-page ls-cover" data-density="hard"><img src="${esc(book.art || "")}" alt="" draggable="false"><div class="ls-band"><b>${esc(book.n)}</b><small>${n} ${L("sorts", "spells")}${atk ? " · " + esc(atk) : ""}</small></div></div>`];
    spells.forEach((x, i) => pages.push(`<div class="ls-page"><div class="ls-in">
      <div class="ls-top"><span>${esc(x.kind || "")}</span><span class="ls-cost">${cost(Number(x.cost) || 0)}</span></div>
      <div class="ls-art">${x.art ? `<img src="${esc(x.art)}" alt="" draggable="false" loading="lazy">` : ""}</div>
      <h4>${esc(x.n)}</h4>${x.kw ? `<p class="ls-kw">${esc(x.kw)}</p>` : ""}
      <p class="ls-text">${esc(x.text || "")}</p>
      <button class="ls-cast" data-cast="${esc(String(x.pid))}" aria-label="${L(`Lancer ${esc(x.n)}`, `Cast ${esc(x.n)}`)}">${HAND}<span>${L("Lancer", "Cast")}</span></button>
      <span class="ls-num">${i + 1} / ${n}</span></div></div>`));
    if (n % 2) pages.push(`<div class="ls-page"><div class="ls-in ls-blank">ᚠ ᚢ ᚦ ᚨ ᚱ ᚲ</div></div>`);   // la 4e de couverture tombe seule
    pages.push(`<div class="ls-page ls-cover ls-back" data-density="hard"><div class="ls-band"><b>${esc(book.n)}</b></div></div>`);
    return { html: pages.join(""), n, total: pages.length };
  }

  /* ---------------- Ouvrir, tourner, fermer ---------------- */
  async function open(id) {
    const book = G.byId[id]; if (!book) return;
    close(true);
    let St; try { St = await lib(); } catch (e) { toast(L("Le livre n'a pas pu se charger (connexion).", "The book couldn't load (connection).")); return; }
    const narrow = innerWidth < 640;
    const pw = Math.floor(narrow ? Math.min(innerWidth * 0.84, 340, (innerHeight - 170) / 1.42) : Math.min(300, (innerWidth - 120) / 2, (innerHeight - 170) / 1.42)), ph = Math.floor(pw * 1.42);
    const { html, n, total } = pagesHTML(book);
    const el = document.createElement("div");
    el.className = "lsorts"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", book.n); el.setAttribute("data-noi18n", "");
    el.innerHTML = `<div class="ls-dim"></div><div class="ls-box">
      <div class="ls-head"><b>📖 ${esc(book.n)}</b><button class="icon-btn ls-x" aria-label="${L("Fermer le livre", "Close the book")}">✕</button></div>
      <div class="ls-stage" style="width:${narrow ? pw : pw * 2}px;height:${ph}px">
        <div class="ls-book">${html}</div>
        <span class="ls-zone prev" aria-hidden="true">‹</span><span class="ls-zone next" aria-hidden="true">›</span>
      </div>
      <div class="ls-foot"><button class="icon-btn ls-arrow" data-dir="-1" aria-label="${L("Page précédente", "Previous page")}">‹</button><span class="ls-pg"></span><button class="icon-btn ls-arrow" data-dir="1" aria-label="${L("Page suivante", "Next page")}">›</button></div>
    </div>`;
    document.body.appendChild(el);
    const flip = new St.PageFlip($(".ls-book", el), {
      width: pw, height: ph, size: "fixed", showCover: true, usePortrait: narrow, autoSize: false,
      maxShadowOpacity: 0.55, drawShadow: true, flippingTime: 650, mobileScrollSupport: false, showPageCorners: false,
      useMouseEvents: false, startPage: Math.max(0, Math.min(total - 1, last[id] || 0))   // les gestes sont gérés ci-dessous
    });
    flip.loadFromHTML(el.querySelectorAll(".ls-page"));
    P = { id, el, flip, n, total, narrow, busy: 0 };
    flip.on("flip", () => { paint(); remember(); });
    paint();
    // toucher ou cliquer le côté gauche / droit, ou un coup de doigt
    const stage = $(".ls-stage", el); let g = null;
    stage.addEventListener("pointerdown", e => { g = { x: e.clientX, y: e.clientY, t: Date.now() }; });
    stage.addEventListener("pointerup", e => {
      if (!g) return;
      if (e.target.closest(".ls-cast")) { g = null; return; } const dx = e.clientX - g.x, dy = e.clientY - g.y; g = null;
      if (Math.abs(dx) > 28 && Math.abs(dx) > Math.abs(dy) * 1.2) turn(dx < 0 ? 1 : -1);
      else if (Math.abs(dx) < 10 && Math.abs(dy) < 10) { const r = stage.getBoundingClientRect(); turn(e.clientX > r.left + r.width / 2 ? 1 : -1); }
    });
    stage.addEventListener("pointercancel", () => { g = null; });
    stage.addEventListener("pointermove", e => { if (e.pointerType !== "mouse") return; const r = stage.getBoundingClientRect(), right = e.clientX > r.left + r.width / 2; stage.classList.toggle("hov-next", right); stage.classList.toggle("hov-prev", !right); });
    stage.addEventListener("pointerleave", () => stage.classList.remove("hov-next", "hov-prev"));
    stage.addEventListener("wheel", e => { e.preventDefault(); const d = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX; if (Math.abs(d) >= 4) turn(d > 0 ? 1 : -1); }, { passive: false });
    $(".ls-x", el).addEventListener("click", () => close());
    el.addEventListener("click", e => { const b = e.target.closest("[data-cast]"); if (b) { e.preventDefault(); e.stopPropagation(); cast(b.dataset.cast); } });
    $(".ls-dim", el).addEventListener("click", () => close());
    el.querySelectorAll(".ls-arrow").forEach(b => b.addEventListener("click", () => turn(+b.dataset.dir)));
    requestAnimationFrame(() => el.classList.add("on"));
  }
  function paint() {
    if (!P) return;
    const i = P.flip.getCurrentPageIndex(), n = P.n, el = P.el;
    $(".ls-pg", el).textContent = i === 0 ? L("Couverture", "Cover") : i > n ? L("Fin", "End") : P.narrow ? `${L("Sort", "Spell")} ${i} / ${n}` : `${L("Sorts", "Spells")} ${i}${i + 1 <= n ? "–" + (i + 1) : ""} / ${n}`;
    const atEnd = i >= P.total - (P.narrow ? 1 : 2);
    el.querySelector('.ls-arrow[data-dir="-1"]').disabled = i <= 0;
    el.querySelector('.ls-arrow[data-dir="1"]').disabled = atEnd;
    $(".ls-stage", el).classList.toggle("first", i <= 0); $(".ls-stage", el).classList.toggle("last", atEnd);
  }
  function turn(dir) {
    if (!P || Date.now() - P.busy < 380) return; P.busy = Date.now();
    dir > 0 ? P.flip.flipNext("bottom") : P.flip.flipPrev("bottom");
  }
  function close(now) {
    if (!P) return;
    remember();
    const { el, flip } = P; P = null;
    const kill = () => { try { flip.destroy(); } catch (e) { } el.remove(); };
    if (now) kill(); else { el.classList.remove("on"); setTimeout(kill, 180); }
  }

  document.addEventListener("click", e => { const b = e.target.closest("[data-openbook]"); if (b) { e.preventDefault(); open(b.dataset.openbook); } });
  document.addEventListener("keydown", e => { if (!P) return; if (e.key === "Escape") { e.stopPropagation(); close(); } else if (e.key === "ArrowRight") turn(1); else if (e.key === "ArrowLeft") turn(-1); }, true);
  addEventListener("hashchange", () => close(true));

  return { open, close, button };
})();
