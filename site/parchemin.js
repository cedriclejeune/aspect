/* Ruban Lieux : ruban de carte au bord droit du manuel ; il déroule la carte Lieux par-dessus le manuel comme un parchemin.
   La carte est chargée une seule fois (au survol ou au premier clic) et garde son état quand on la roule. */
(() => {
  const en = () => typeof LANG !== "undefined" && LANG === "en";
  const T = (fr, e) => en() ? e : fr;
  const rub = document.createElement("button");
  rub.className = "ruban"; rub.type = "button"; rub.setAttribute("aria-expanded", "false");
  const rl = document.createElement("div");
  rl.className = "rouleau"; rl.setAttribute("role", "dialog"); rl.setAttribute("aria-modal", "true");
  rl.innerHTML = `<div class="rl-fond"></div><div class="rl-feuille"><iframe tabindex="-1"></iframe></div>
    <button class="rl-roule" type="button"><span class="cyl"></span><span class="lip"></span><span class="rl-tip"></span></button>`;
  const fr = rl.querySelector("iframe"), roll = rl.querySelector(".rl-roule");
  const label = () => {
    rub.innerHTML = `<span class="rb-lbl"><span class="rune" aria-hidden="true">ᛟ</span> ${T("Lieux", "Places")}</span>`;
    rub.setAttribute("aria-label", T("Dérouler la carte Lieux", "Unroll the Places map")); rub.title = rub.getAttribute("aria-label");
    roll.setAttribute("aria-label", T("Rouler la carte et revenir au manuel", "Roll up the map and go back to the manual")); roll.title = roll.getAttribute("aria-label");
    rl.querySelector(".rl-tip").textContent = T("Rouler", "Roll up"); rl.setAttribute("aria-label", T("Carte Lieux", "Places map")); fr.title = rl.getAttribute("aria-label");
  };
  const load = () => { if (!fr.getAttribute("src")) fr.src = "lieux/index.html"; };
  // un seul compteur --p (1 roulée, 0 déroulée) mène la feuille et le rouleau ensemble, pour que le bord de la carte suive le rouleau
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let p = 1, raf = 0;
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const slide = (to, done) => {
    cancelAnimationFrame(raf); rl.classList.add("moving");
    const from = p, ms = calm.matches ? 1 : 750 * Math.abs(to - from) + 1, t0 = performance.now();
    const step = now => {
      const k = Math.min(1, (now - t0) / ms); p = from + (to - from) * ease(k); rl.style.setProperty("--p", p.toFixed(4));
      if (k < 1) raf = requestAnimationFrame(step); else { rl.classList.remove("moving"); done?.(); }
    };
    raf = requestAnimationFrame(step);
  };
  const open = () => {
    if (rl.classList.contains("open")) return;
    load(); label(); rl.classList.add("moving"); rub.classList.add("out"); rub.setAttribute("aria-expanded", "true");
    document.documentElement.style.overflow = "hidden";
    rl.classList.add("open"); slide(0); fr.tabIndex = 0; setTimeout(() => roll.focus({ preventScroll: true }), 50);
  };
  const close = () => {
    if (!rl.classList.contains("open")) return;
    rl.classList.remove("open"); fr.tabIndex = -1; rub.setAttribute("aria-expanded", "false");
    slide(1, () => { rub.classList.remove("out"); document.documentElement.style.overflow = ""; rub.focus({ preventScroll: true }); });
  };
  rub.addEventListener("click", open);
  rub.addEventListener("pointerenter", load, { once: true });
  rub.addEventListener("focus", load, { once: true });
  roll.addEventListener("click", close);
  document.addEventListener("keydown", e => { if (e.key === "Escape" && rl.classList.contains("open")) { e.stopImmediatePropagation(); close(); } }, true);
  // la langue change : les libellés suivent
  document.addEventListener("click", e => { if (e.target.closest?.("[data-lang]")) setTimeout(label, 0); });
  label();
  document.body.append(rub, rl);
  // ouvrir Lieux sur un lien précis (rejoindre un combat, un lieu de la campagne) sans quitter le manuel
  const go = hash => {
    hash = String(hash || "").replace(/^#/, "");
    if (!fr.getAttribute("src")) fr.src = "lieux/index.html" + (hash ? "#" + hash : "");
    else if (hash) { try { fr.contentWindow.location.hash = hash; } catch (e) { fr.src = "lieux/index.html#" + hash; } }
    open();
  };
  // tout lien du manuel vers Lieux s'ouvre dans le parchemin
  document.addEventListener("click", e => {
    const a = e.target.closest?.('a[href^="lieux/"]'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
    e.preventDefault(); a.closest(".lx-annonce")?.remove(); go(a.getAttribute("href").split("#")[1] || "");
  });
  window.RubanLieux = { open, close, go };
})();
