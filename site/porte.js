/* Porteurs · Porte d'entrée
   Le site ne s'affiche qu'aux personnes connectées avec Google. Tant que Firebase ne sait pas qui est là, la page reste cachée ;
   sans connexion, un écran propose « Se connecter avec Google ». La connexion recharge la page (porteurs-firebase.js).
   À charger dans <head>, juste après porteurs-firebase.js. Sans configuration Firebase, rien ne change. */
"use strict";
(() => {
  const A = window.PorteursAuth;
  if (!A || !A.enabled) return;
  const root = document.documentElement;
  root.classList.add("pf-wait");
  const css = document.createElement("style");
  css.textContent = `html.pf-wait body{visibility:hidden}
.pf-gate{visibility:visible;position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:24px;background:#0f141b;color:#e9e3d6;font-family:"Alegreya",Georgia,serif;text-align:center}
.pf-gate .box{max-width:420px;display:grid;gap:16px;justify-items:center}
.pf-gate .rn{font-size:2.4rem;color:#d9a441;letter-spacing:.2em}
.pf-gate h1{margin:0;font-family:"Cinzel",Georgia,serif;letter-spacing:.18em;font-size:1.8rem;font-weight:700}
.pf-gate p{margin:0;color:#b9b2a4;line-height:1.5}
.pf-gate button{margin-top:6px;display:inline-flex;align-items:center;gap:10px;border:1px solid #d9a441;background:#d9a441;color:#1b120a;border-radius:999px;padding:10px 20px;font:inherit;font-weight:700;cursor:pointer}
.pf-gate button:hover{filter:brightness(1.08)}
.pf-gate .err{color:#e08a7a;font-size:.92rem}`;
  document.head.appendChild(css);

  const en = (() => { try { return localStorage.getItem("porteurs.lang") === "en"; } catch (e) { return false; } })();
  const T = (fr, e) => en ? e : fr;
  const G = `<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M45 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11.8c-.5 2.7-2 5-4.4 6.6v5.5h7.1c4.1-3.8 6.5-9.4 6.5-16.1z"/><path fill="#34A853" d="M24 46c5.9 0 10.9-2 14.5-5.4l-7.1-5.5c-2 1.3-4.5 2.1-7.4 2.1-5.7 0-10.5-3.8-12.2-9H4.5v5.7C8.1 41 15.5 46 24 46z"/><path fill="#FBBC05" d="M11.8 28.2c-.4-1.3-.7-2.7-.7-4.2s.3-2.9.7-4.2v-5.7H4.5C3 17.1 2 20.4 2 24s1 6.9 2.5 9.9l7.3-5.7z"/><path fill="#EA4335" d="M24 10.8c3.2 0 6.1 1.1 8.4 3.3l6.3-6.3C34.9 4.2 29.9 2 24 2 15.5 2 8.1 7 4.5 14.1l7.3 5.7c1.7-5.2 6.5-9 12.2-9z"/></svg>`;

  function gate(msg) {
    const show = () => {
      if (document.querySelector(".pf-gate")) return;
      const g = document.createElement("div");
      g.className = "pf-gate"; g.setAttribute("role", "dialog"); g.setAttribute("aria-modal", "true"); g.dataset.noi18n = "";
      g.innerHTML = `<div class="box"><div class="rn" aria-hidden="true">ᛈᛟᚱ</div><h1>${T("PORTEURS", "BEARERS")}</h1>
        <p>${T("Le manuel de jeu et Lieux sont réservés aux joueurs de la table. Connectez-vous avec votre compte Google pour entrer.",
              "The game manual and Places are for the players at the table. Sign in with your Google account to enter.")}</p>
        <button type="button" id="pfIn">${G}<span>${T("Se connecter avec Google", "Sign in with Google")}</span></button>
        <p class="err" id="pfErr"${msg ? "" : " hidden"}>${msg || ""}</p></div>`;
      document.body.appendChild(g);
      g.querySelector("#pfIn").addEventListener("click", () => {
        const err = g.querySelector("#pfErr"); err.hidden = true;
        A.signIn().catch(() => { err.textContent = T("La connexion a échoué. Réessayez.", "Sign-in failed. Try again."); err.hidden = false; });
      });
      g.querySelector("#pfIn").focus();
    };
    if (document.body) show(); else document.addEventListener("DOMContentLoaded", show);
  }

  A.ready.then(() => {
    if (A.user) root.classList.remove("pf-wait");
    else gate();
  }).catch(() => gate(T("Le site n'a pas pu joindre Google. Vérifiez la connexion Internet, puis rechargez la page.",
                        "The site couldn't reach Google. Check your Internet connection, then reload the page.")));
})();
