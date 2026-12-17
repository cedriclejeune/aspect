/* Porteurs · numéro de commit en bas à droite de chaque page, petit et discret.
   Lit version.json à la racine du site : en ligne, celui que site.yml écrit au déploiement (le commit publié) ;
   en local avec site/outils/serve.py, le commit de la copie (+ « local », et * s'il y a des fichiers non commités).
   Avec `python3 -m http.server`, version.json est celui du dépôt : on affiche alors seulement « local ». */
"use strict";
(() => {
  const src = (document.currentScript && document.currentScript.src) || "";
  const url = new URL("version.json", src || location.href);
  const enLigne = /\.(web\.app|firebaseapp\.com)$/.test(location.hostname);
  const poser = texte => {
    const el = document.createElement("div");
    el.id = "version-coin";
    el.setAttribute("aria-hidden", "true");
    el.textContent = texte;
    el.style.cssText = "position:fixed;right:4px;bottom:2px;z-index:2147482000;pointer-events:none;user-select:none;"
      + "font:10px/1.2 ui-monospace,Menlo,Consolas,monospace;color:#888;opacity:.45;letter-spacing:.02em";
    const go = () => document.body && document.body.append(el);
    document.body ? go() : addEventListener("DOMContentLoaded", go);
  };
  fetch(url, { cache: "no-store" }).then(r => r.ok ? r.json() : null).catch(() => null).then(v => {
    v = v || {};
    if (enLigne && !v.local) return poser(v.commit ? "#" + v.commit : "#?");
    if (v.local && v.commit) return poser("#" + v.commit + (v.dirty ? "*" : "") + " local");
    poser("local");
  });
})();
