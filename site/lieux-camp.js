/* Porteurs · les lieux d'une campagne et le combat en direct, côté manuel
   - Onglet « Lieux » d'une campagne : le combat en cours ; pour le MJ, les lieux associés (épingle, séance), à ouvrir dans
     l'outil Lieux ou à ouvrir aux joueurs, et sa bibliothèque pour en associer d'autres.
   - Annonce : quand le MJ ouvre un combat, ses joueurs voient un bandeau et la carte s'ouvre après quelques secondes.
   Les données passent par PorteursAuth.lieux (porteurs-firebase.js). */
"use strict";
const LieuxCamp = (() => {
  const A = window.PorteursAuth;
  const on = () => !!A?.enabled;   // A.lieux arrive avec la connexion (A.ready)
  const tool = h => "lieux/index.html#" + h.split("/").map(encodeURIComponent).join("/");
  const seanceKey = s => { const n = parseFloat(String(s.seance || "").replace(",", ".")); return isNaN(n) ? 1e9 : n; };

  function tab(c, body) {
    if (!on()) { body.innerHTML = `<p class="empty">Les lieux demandent la version en ligne du manuel.</p>`; return; }
    const mj = !!A.camp?.isMJ(c.id), cid = c.id;
    const S = { combat: undefined, linked: null, lib: null, shared: null };
    body.innerHTML = `<div class="lx-camp" style="margin-top:16px"><div data-combat></div>${mj ? "" : `<h2 class="sec">Lieux envoyés par le MJ</h2><div data-shared><p class="muted">Chargement…</p></div>`}${mj ? `<h2 class="sec">Lieux de la campagne</h2><div data-linked><p class="muted">Chargement…</p></div>
      <div class="row" style="margin-top:10px;gap:8px;flex-wrap:wrap"><a class="btn small" href="${tool("nouveau/" + cid)}">✦ Créer un lieu pour cette campagne</a><a class="btn ghost small" href="lieux/index.html">Ouvrir l'outil Lieux</a></div>
      <h2 class="sec">Ma bibliothèque</h2><p class="muted" style="font-size:.9rem;margin:0 0 8px">Les lieux gardés en ligne depuis l'outil Lieux (☁ Bibliothèque). Associe-les à cette campagne, à une épingle de la carte et à une séance.</p><div data-lib><p class="muted">Chargement…</p></div>` : ""}</div>`;
    const tok = body.__lx = {};
    const alive = () => body.isConnected && body.__lx === tok;
    const subs = [];
    const stop = () => subs.forEach(u => { try { u(); } catch (e) { } });
    const guard = fn => (...a) => { if (!alive()) { stop(); return; } fn(...a); };

    const drawCombat = () => {
      const v = S.combat, box = body.querySelector("[data-combat]");
      if (v === undefined) { box.innerHTML = ""; return; }
      box.innerHTML = v ? `<div class="notice" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><b style="flex:1;min-width:200px">⚔ Combat en cours : ${esc(v.nom || "un lieu")}</b>
          <a class="btn small" href="${tool("direct/" + cid)}">${mj ? "Reprendre le combat" : "Rejoindre le combat"}</a>${mj ? `<button class="btn ghost small" data-close>Fermer le combat</button>` : ""}</div>`
        : (mj ? "" : `<p class="empty">Aucun combat en cours. Quand le MJ ouvre un lieu aux joueurs, la carte s'ouvre ici pour tout le monde.</p>`);
    };
    const drawShared = () => {
      if (mj || !S.shared) return;
      const list = [...S.shared].sort((a, b) => (b.maj || "").localeCompare(a.maj || ""));
      body.querySelector("[data-shared]").innerHTML = list.length ? list.map(s => `<div class="row" style="gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid var(--line,#3335)"><span style="flex:1;min-width:0">${esc(s.nom || "Lieu")} <span class="muted" style="font-size:.85em">· ${s.n} éléments</span></span>
          <a class="btn small" href="${tool("vu/" + cid + "/" + s.id)}">Ouvrir</a></div>`).join("")
        : `<p class="empty">Le MJ ne t'a encore envoyé aucun lieu. Ceux qu'il t'envoie, et ses combats, s'ouvriront ici.</p>`;
    };
    const drawLinked = () => {
      if (!mj || !S.linked) return;
      const sent = new Set((S.shared || []).map(x => x.id));
      const list = [...S.linked].sort((a, b) => seanceKey(a) - seanceKey(b) || (a.nom || "").localeCompare(b.nom || ""));
      body.querySelector("[data-linked]").innerHTML = list.length ? `<div class="list">${list.map(s => `<article class="item" style="margin:0 0 8px"><div class="item-h"><h3>${esc(s.nom || "Lieu")}</h3>
          <span class="row" style="gap:6px;flex-wrap:wrap">${s.seance ? `<span class="pill">Séance ${esc(s.seance)}</span>` : ""}${s.epingleNom ? `<span class="pill">📍 ${esc(s.epingleNom)}</span>` : ""}${sent.has(s.id) ? `<span class="pill on">📜 Envoyé aux joueurs</span>` : ""}</span></div>
          <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px"><a class="btn small" href="${tool("lieu/" + s.id + "/direct/" + cid)}">📡 Ouvrir aux joueurs</a>${sent.has(s.id) ? `<button class="btn ghost small" data-unshare="${esc(s.id)}">Reprendre aux joueurs</button>` : `<button class="btn small" data-share="${esc(s.id)}">📜 Envoyer aux joueurs</button>`}<a class="btn ghost small" href="${tool("lieu/" + s.id)}">Préparer dans Lieux</a>
          <button class="btn ghost small" data-edit="${esc(s.id)}">Épingle, séance</button><button class="btn ghost small" data-unlink="${esc(s.id)}">Retirer</button></div></article>`).join("")}</div>`
        : `<p class="empty">Aucun lieu associé. Prends-en un dans ta bibliothèque, ou crée-le.</p>`;
    };
    const drawLib = () => {
      if (!mj || !S.lib) return;
      const linked = new Set((S.linked || []).map(s => s.id)), list = S.lib.filter(s => !linked.has(s.id));
      body.querySelector("[data-lib]").innerHTML = list.length ? list.map(s => `<div class="row" style="gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid var(--line,#3335)"><span style="flex:1;min-width:0">${esc(s.nom || "Lieu")} <span class="muted" style="font-size:.85em">· ${s.n} éléments${s.campagnes.length ? " · déjà dans " + s.campagnes.length + " campagne" + (s.campagnes.length > 1 ? "s" : "") : " · nouveau"}</span></span>
          <button class="btn small" data-add="${esc(s.id)}">Associer</button></div>`).join("")
        : `<p class="empty">${S.lib.length ? "Tous tes lieux sont déjà dans cette campagne." : "Ta bibliothèque est vide. Dans l'outil Lieux, « ☁ Bibliothèque » met en ligne tes lieux gardés."}</p>`;
    };
    const form = (lid, cur = {}) => {
      const et = (c.carte && Array.isArray(c.carte.etapes)) ? c.carte.etapes : [];
      openForm({
        title: cur.id ? "Épingle et séance" : "Associer à la campagne", values: { epingle: cur.epingle || "", seance: cur.seance || "" }, saveLabel: cur.id ? "Enregistrer" : "Associer",
        fields: [{ k: "epingle", label: "Épingle de la carte", type: "select", opts: [["", "(aucune)"], ...et.map((s, i) => [s.id, `${i + 1}. ${s.nom || "Étape"}${s.quand ? " · " + s.quand : ""}`])] },
          { k: "seance", label: "Séance", hint: "Le numéro de la séance où la Compagnie y combat." }],
        onSave: async v => { const ep = et.find(s => s.id === v.epingle); await A.lieux.link(cid, lid, { epingle: v.epingle || "", epingleNom: ep?.nom || "", seance: v.seance || "" }); toast(cur.id ? "Lieu mis à jour." : "Lieu associé à la campagne."); }
      });
    };
    body.addEventListener("click", async e => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.close != null) { b.disabled = true; try { await A.lieux.close(cid); toast("Combat fermé."); } catch (er) { toast("Le combat n'a pas pu être fermé."); b.disabled = false; } }
      if (b.dataset.add) form(b.dataset.add);
      if (b.dataset.edit) form(b.dataset.edit, S.linked.find(s => s.id === b.dataset.edit));
      if (b.dataset.unlink) { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Retirer?"; return; } await A.lieux.unshare(cid, b.dataset.unlink).catch(() => { }); await A.lieux.unlink(cid, b.dataset.unlink).catch(() => toast("Le lieu n'a pas pu être retiré.")); }
      if (b.dataset.share) { b.disabled = true; try { await A.lieux.share(cid, b.dataset.share); toast("Lieu envoyé : les joueurs peuvent l'ouvrir (sans ce qui est caché)."); } catch (er) { toast("Le lieu n'a pas pu être envoyé."); b.disabled = false; } }
      if (b.dataset.unshare) { b.disabled = true; try { await A.lieux.unshare(cid, b.dataset.unshare); toast("Les joueurs n'ont plus accès à ce lieu."); } catch (er) { toast("Le lieu n'a pas pu être repris."); b.disabled = false; } }
    });
    A.ready.then(api => {
      if (!api || !A.lieux || !alive()) return;
      subs.push(A.lieux.onCombat(cid, guard(v => { S.combat = v; drawCombat(); })));
      subs.push(A.lieux.onShared(cid, guard(l => { S.shared = l; drawShared(); drawLinked(); })));
      if (mj) {
        subs.push(A.lieux.onLinked(cid, guard(l => { S.linked = l; drawLinked(); drawLib(); })));
        subs.push(A.lieux.onMine(guard(l => { S.lib = l; drawLib(); })));
      }
    });
  }

  /* ---------- l'annonce aux joueurs ---------- */
  function announce() {
    if (!on()) return;
    let timer = null;
    const css = document.createElement("style");
    css.textContent = `.lx-annonce{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:90;display:flex;gap:10px;align-items:center;flex-wrap:wrap;justify-content:center;max-width:calc(100% - 24px);background:#7a1e14;color:#fff;border-radius:14px;padding:10px 14px;box-shadow:0 8px 28px rgba(0,0,0,.45);font-size:.95rem}
.lx-camp a.btn{text-decoration:none}
.lx-annonce a,.lx-annonce button{font:inherit;font-size:.85rem;color:#fff;border:1px solid #fff9;background:none;border-radius:999px;padding:4px 12px;cursor:pointer;text-decoration:none}.lx-annonce a{background:#fff;color:#7a1e14;font-weight:700}`;
    document.head.append(css);
    A.ready.then(api => {
      if (!api || !A.lieux) return;
      A.lieux.onOpen(open => {
        document.querySelectorAll(".lx-annonce").forEach(n => { if (!open[n.dataset.cid]) n.remove(); });
        for (const [cid, v] of Object.entries(open)) {
          const key = "lx.vu." + cid + "|" + (v.depuis || "");
          if (v.par === A.camp.me || A.camp.isMJ(cid)) continue;
          let vu = false; try { vu = !!sessionStorage.getItem(key); } catch (e) { }
          if (vu || document.querySelector(`.lx-annonce[data-cid="${CSS.escape(cid)}"]`)) continue;
          // un combat ouvert il y a moins de 2 minutes : la carte s'ouvre toute seule ; plus ancien : seulement le bandeau
          const fresh = Date.now() - Date.parse(v.depuis || 0) < 120000;
          document.querySelector(`.lx-annonce[data-cid="${CSS.escape(cid)}"]`)?.remove();
          const n = document.createElement("div"); n.className = "lx-annonce"; n.dataset.cid = cid; n.setAttribute("role", "alert");
          const href = tool("direct/" + cid);
          n.innerHTML = `<span>⚔ <b>${esc(v.camp || "Ta campagne")}</b> : le MJ ouvre le combat${v.nom ? " · " + esc(v.nom) : ""}<span data-count></span></span><a href="${href}">Rejoindre</a><button type="button" data-stay>Plus tard</button>`;
          document.body.append(n);
          n.querySelector("[data-stay]").onclick = () => { clearInterval(timer); n.remove(); try { sessionStorage.setItem(key, "1"); } catch (e) { } };
          // un combat qui s'ouvre pendant qu'on est là : la carte s'ouvre toute seule après 5 secondes
          if (fresh) { let k = 5; clearInterval(timer); const cnt = n.querySelector("[data-count]"); cnt.textContent = ` (ouverture dans ${k} s)`;
            timer = setInterval(() => { if (!n.isConnected) { clearInterval(timer); return; } k--; cnt.textContent = ` (ouverture dans ${k} s)`; if (k <= 0) { clearInterval(timer); n.remove(); if (window.RubanLieux) RubanLieux.go(href.split("#")[1]); else location.href = href; } }, 1000); }
        }
      });
    });
  }
  announce();
  return { tab };
})();
