/* Lieux · bibliothèque en ligne et combat en direct
   - ☁ Bibliothèque : les lieux gardés dans le compte (Firestore, lieux/{lid}), à ouvrir, associer à une campagne
     (épingle de la carte, séance) ou supprimer ; les lieux gardés sur cet appareil se mettent en ligne d'un clic.
   - 📡 Ouvrir aux joueurs : le MJ publie la carte (sans les éléments cachés) dans campagnes/{cid}/direct/combat ;
     les joueurs de la campagne la voient s'ouvrir et chacun bouge le pion lié à son Porteur.
   Adresses : #lieu/<lid> ouvre un lieu de la bibliothèque ; #lieu/<lid>/direct/<cid> l'ouvre aux joueurs (MJ) ;
   #direct/<cid> rejoint le combat de la campagne ; #nouveau/<cid> commence un lieu pour cette campagne.
   Ce fichier s'accroche à l'outil sans le réécrire : il enveloppe changed() et saveDraft(). */
"use strict";
(() => {
  const A = window.PorteursAuth;
  if (!A?.enabled) return;   // hors ligne : l'outil reste tel quel
  const LX = () => A.lieux;
  const D = { cid: null, role: null, lid: null, unsubs: [], auth: null, sent: {}, applied: {}, pubT: null, moveT: null, pending: {}, closed: false, preview: false, stash: null };
  window.LieuxDirect = D;
  const TR = window.TOURS;   // le compteur de rounds (tours.js)
  const TAP = { x: innerWidth / 2, y: innerHeight / 3 };
  document.addEventListener("pointerdown", e => { TAP.x = e.clientX; TAP.y = e.clientY; }, true);

  /* ---------- styles ---------- */
  document.head.insertAdjacentHTML("beforeend", `<style>
  .lx-dlg{position:fixed;inset:0;z-index:80;background:rgba(10,8,6,.55);display:grid;place-items:center;padding:16px}
  .lx-box{background:var(--nuit,#1c1712);color:var(--parchemin,#efe4cc);border:1px solid var(--roche,#5a4c3c);border-radius:14px;width:min(620px,100%);max-height:86vh;overflow:auto;padding:16px 18px;box-shadow:0 12px 40px rgba(0,0,0,.5)}
  .lx-box h2{font-family:var(--f-display,Georgia,serif);font-size:1rem;letter-spacing:.08em;margin:0 0 10px}
  .lx-box h3{font-size:.8rem;letter-spacing:.08em;opacity:.75;margin:16px 0 6px;text-transform:uppercase}
  .lx-row{display:flex;gap:6px;align-items:center;padding:6px 8px;border:1px solid var(--roche,#5a4c3c);border-radius:9px;margin:5px 0}
  .lx-row .nm{flex:1;min-width:0}.lx-row .nm small{display:block;opacity:.65;font-size:.78em}
  .lx-row button,.lx-box .lx-act button{font:inherit;font-size:.8rem;padding:3px 9px;border-radius:999px;border:1px solid var(--roche,#5a4c3c);background:none;color:inherit;cursor:pointer}
  .lx-row button:hover,.lx-box .lx-act button:hover{border-color:var(--braise,#d9822b)}
  .lx-box .lx-act{display:flex;gap:8px;justify-content:flex-end;margin-top:12px;flex-wrap:wrap}
  .lx-box .lx-act .pri{background:var(--braise,#d9822b);color:#1b120a;border-color:transparent}
  .lx-box label{display:grid;gap:3px;margin:8px 0;font-size:.85rem}
  .lx-box select,.lx-box input{font:inherit;padding:5px 8px;border-radius:8px;border:1px solid var(--roche,#5a4c3c);background:rgba(255,255,255,.06);color:inherit}
  .lx-box select option{color:#1b120a}
  .lx-hint{opacity:.7;font-size:.82rem;margin:4px 0}
  .lx-live{position:fixed;left:50%;top:8px;transform:translateX(-50%);z-index:70;display:flex;gap:8px;align-items:center;background:#7a1e14;color:#fff;border-radius:999px;padding:5px 8px 5px 14px;font-size:.85rem;box-shadow:0 4px 16px rgba(0,0,0,.4)}
  .lx-live button{font:inherit;font-size:.8rem;border:1px solid #fff8;background:none;color:#fff;border-radius:999px;padding:2px 10px;cursor:pointer}
  .lx-live .dot{width:8px;height:8px;border-radius:50%;background:#ff6a5a;animation:lxpulse 1.4s infinite}
  @keyframes lxpulse{50%{opacity:.3}}
  #loadmenu .lmh{margin:8px 2px 2px;font-size:.72rem;letter-spacing:.08em;text-transform:uppercase;opacity:.7}#loadmenu .lmh:first-child{margin-top:0}
  #loadmenu .lx-star{font-size:1rem;line-height:1;padding:2px 8px}#loadmenu .lx-star[aria-pressed=true]{color:var(--braise,#d9822b);border-color:var(--braise,#d9822b)}
  .lx-who{margin-top:8px;display:grid;gap:4px;font-size:.85rem}
  body:is(.lx-joueur,.lx-apercu) :is(#t-dice,#dicetray,#tod,#atmomenu,.modes,#m-prep,.filebtns,#t-edit,#drawer,#t-new,#t-save,#t-reroll,#t-undo,#t-redo,#r-undo,#r-redo,#readybar,#t-more,#moremenu){display:none!important}
  body:is(.lx-joueur,.lx-apercu) #name{pointer-events:none}
  body.lx-restreint :is(#t-dice,#dicetray,#tod,#atmomenu,.modes,#m-prep,.filebtns,#t-edit,#drawer,#t-new,#t-save,#t-reroll,#t-undo,#t-redo,#r-undo,#r-redo,#readybar,#t-more,#moremenu,#startscr,#lx-vue,#lx-vue-lbl){display:none!important}
  body.lx-restreint #name{pointer-events:none}
  #lx-recus{display:none}body.lx-restreint #lx-recus{display:inline-flex}
  html.lx-wait body{visibility:hidden}
  #lx-vue,#lx-vue-lbl{display:none}body.lx-testeur:not(.lx-joueur,.lx-restreint) #lx-vue-lbl{display:block}
  body.lx-testeur:not(.lx-joueur,.lx-restreint) #lx-vue{display:flex;width:100%;margin-bottom:4px}#lx-vue button{flex:1;padding:6px 8px;font:inherit}
  </style>`);

  /* ---------- petits outils ---------- */
  const el = h => { const t = document.createElement("template"); t.innerHTML = h.trim(); return t.content.firstChild; };
  const fmt = iso => { try { return new Date(iso).toLocaleDateString(LANG === "en" ? "en-CA" : "fr-CA", { day: "numeric", month: "short" }); } catch (e) { return ""; } };
  function dialog(html, wire) {
    const d = el(`<div class="lx-dlg" role="dialog" aria-modal="true"><div class="lx-box">${html}</div></div>`);
    const close = () => { d.remove(); document.removeEventListener("keydown", esc1); };
    const esc1 = e => { if (e.key === "Escape") close(); };
    d.addEventListener("click", e => { if (e.target === d || e.target.closest("[data-x]")) close(); });
    document.addEventListener("keydown", esc1);
    document.body.append(d); wire?.(d.querySelector(".lx-box"), close);
    return close;
  }
  const clone = o => JSON.parse(JSON.stringify(o));
  const ready = () => A.ready.then(api => api && new Promise(r => A.camp.onReady(r)));
  const mjCamps = () => LX().camps().filter(c => c.mj);
  const campName = cid => LX().camps().find(c => c.cid === cid)?.nom || "";

  /* ---------- la bibliothèque ---------- */
  async function saveOnline(quiet) {
    if (asPlayer() || !A.user || !A.lieux) return null;
    if (D.saving) { await D.saving; return saveOnline(quiet); }   // deux clics rapides : un seul nouveau lieu
    flushDraft?.();
    D.saving = (async () => {
      try {
        const lid = await LX().save(L.lid || null, { ...L, lid: undefined });
        L.lid = lid; D.lid = lid; saveDraft();
        // la copie de cet appareil retient aussi son lieu en ligne (pas de doublon à la mise en ligne)
        const list = store.get("lieux.saved", []), i = list.findIndex(s => s.name === L.name);
        if (i >= 0 && list[i].lid !== lid) { list[i].lid = lid; store.set("lieux.saved", list); }
        if (!quiet) toast(T("Lieu gardé en ligne, dans ta bibliothèque.", "Location saved online, in your library."));
        return lid;
      } catch (e) { console.warn(e); toast(T("La bibliothèque en ligne n'a pas pu garder ce lieu (il reste sur cet appareil).", "The online library couldn't save this location (it stays on this device).")); return null; }
    })();
    try { return await D.saving; } finally { D.saving = null; }
  }
  function openLieu(lieu, lid) {
    L = clone(lieu); L.lid = lid; L.dabs = L.dabs || []; SEL = null; $("#name").value = L.name || "";
    const sb = $("#st-back"); if (sb && sb.offsetParent) sb.click();
    if (typeof histReset === "function") histReset();
    changed();
  }
  async function loadAndOpen(lid) {
    const v = await LX().get(lid).catch(() => null);
    if (!v?.lieu) { toast(T("Ce lieu est introuvable.", "Location not found.")); return false; }
    openLieu(v.lieu, lid); return true;
  }

  function library() {
    let unsub = null;
    const close = dialog(`<h2>☁ ${T("BIBLIOTHÈQUE DE LIEUX", "LOCATION LIBRARY")}</h2>
      <p class="lx-hint">${T("Tes lieux, gardés dans ton compte : ouvre-les sur n'importe quel appareil, associe-les à une campagne.", "Your locations, kept in your account: open them anywhere, link them to a campaign.")}</p>
      <div class="lx-act" style="justify-content:flex-start;margin:0"><button class="pri" data-saveonline>☁ ${T("Garder le lieu ouvert", "Save the open location")} : ${esc(L.name || "…")}</button></div>
      <h3>${T("En ligne", "Online")}</h3><div data-online><p class="lx-hint">${T("Chargement…", "Loading…")}</p></div>
      <h3>${T("Sur cet appareil", "On this device")}</h3><div data-local></div>
      <div class="lx-act"><button data-x>${T("Fermer", "Close")}</button></div>`, (box, cl) => {
      const draw = list => {
        box.querySelector("[data-online]").innerHTML = list.length ? list.map(s => `<div class="lx-row"><span class="nm">${esc(s.nom || "…")}${s.id === L.lid ? ` <b>· ${T("ouvert", "open")}</b>` : ""}<small>${len(s.w)} × ${len(s.h)}, ${s.n} ${T("éléments", "items")} · ${fmt(s.maj)}${s.campagnes.length ? " · " + s.campagnes.map(campName).filter(Boolean).map(esc).join(", ") : ""}</small></span>
          <button data-open="${s.id}">${T("Ouvrir", "Open")}</button><button data-link="${s.id}">${T("Campagne…", "Campaign…")}</button><button data-del="${s.id}" aria-label="${T("Supprimer", "Delete")}">×</button></div>`).join("")
          : `<p class="lx-hint">${T("Aucun lieu en ligne pour l'instant.", "No online locations yet.")}</p>`;
      };
      unsub = LX().onMine(draw);
      const local = store.get("lieux.saved", []);
      box.querySelector("[data-local]").innerHTML = local.length ? local.map((s, i) => `<div class="lx-row"><span class="nm">${esc(s.name)}<small>${len(s.w)} × ${len(s.h)}, ${s.items.length} ${T("éléments", "items")}${s.lid ? " · " + T("déjà en ligne", "already online") : ""}</small></span><button data-up="${i}">☁ ${s.lid ? T("Mettre à jour en ligne", "Update online") : T("Mettre en ligne", "Put online")}</button></div>`).join("") + (local.length > 1 ? `<div class="lx-act" style="justify-content:flex-start"><button data-upall>☁ ${T("Tout mettre en ligne", "Put them all online")}</button></div>` : "")
        : `<p class="lx-hint">${T("Aucun lieu gardé sur cet appareil.", "No location saved on this device.")}</p>`;
      const up = async i => { const list = store.get("lieux.saved", []), s = list[i]; if (!s) return; const lid = await LX().save(s.lid || null, { ...s, lid: undefined }); s.lid = lid; list[i] = s; store.set("lieux.saved", list); if (s.name === L.name && !L.lid) L.lid = lid; };
      box.addEventListener("click", async e => {
        const b = e.target.closest("button"); if (!b) return;
        if (b.dataset.saveonline != null) { b.disabled = true; await saveOnline(); b.disabled = false; return; }
        if (b.dataset.open) { if (await loadAndOpen(b.dataset.open)) { cl(); toast(T("Lieu ouvert.", "Location opened.")); } return; }
        if (b.dataset.link) { linkDialog(b.dataset.link); return; }
        if (b.dataset.del) { if (!confirmDel(b)) return; await LX().remove(b.dataset.del).catch(() => toast(T("Suppression refusée.", "Deletion refused."))); if (L.lid === b.dataset.del) delete L.lid; return; }
        if (b.dataset.up != null) { b.disabled = true; try { await up(+b.dataset.up); b.textContent = "✓"; } catch (er) { b.disabled = false; toast(T("La mise en ligne a échoué.", "Upload failed.")); } return; }
        if (b.dataset.upall != null) { b.disabled = true; const n = store.get("lieux.saved", []).length; for (let i = 0; i < n; i++) await up(i).catch(() => { }); b.textContent = "✓"; box.querySelectorAll("[data-up]").forEach(x => { x.textContent = "✓"; x.disabled = true; }); }
      });
    });
    // ferme l'abonnement quand la fenêtre se ferme
    const obs = new MutationObserver(() => { if (!document.querySelector(".lx-dlg")) { unsub?.(); obs.disconnect(); } });
    obs.observe(document.body, { childList: true });
    return close;
  }
  // supprimer : un second clic confirme (pas de boîte de dialogue du navigateur)
  function confirmDel(b) { if (b.dataset.sure) return true; b.dataset.sure = "1"; b.textContent = T("Supprimer?", "Delete?"); setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = "×"; } }, 3000); return false; }

  /* ---------- associer à une campagne, une épingle, une séance ---------- */
  function linkDialog(lid, cid0) {
    const camps = mjCamps();
    if (!camps.length) { toast(T("Il faut mener une campagne (en être le MJ) pour y associer un lieu.", "You need to run a campaign (as GM) to link a location.")); return; }
    dialog(`<h2>${T("ASSOCIER À UNE CAMPAGNE", "LINK TO A CAMPAIGN")}</h2>
      <label>${T("Campagne", "Campaign")}<select data-c>${camps.map(c => `<option value="${esc(c.cid)}" ${c.cid === cid0 ? "selected" : ""}>${esc(c.nom)}</option>`).join("")}</select></label>
      <label>${T("Épingle de la carte", "Map pin")}<select data-e></select></label>
      <label>${T("Séance", "Session")}<input data-s placeholder="${T("ex. 6", "e.g. 6")}" inputmode="numeric"></label>
      <p class="lx-hint">${T("Le lieu apparaît dans l'onglet « Lieux » de la campagne, prêt à être ouvert aux joueurs.", "The location shows in the campaign's Locations tab, ready to open to the players.")}</p>
      <div class="lx-act"><button data-x>${T("Annuler", "Cancel")}</button><button class="pri" data-ok>${T("Associer", "Link")}</button></div>`, (box, cl) => {
      const fill = () => { const c = camps.find(x => x.cid === box.querySelector("[data-c]").value); const et = c?.etapes || [];
        box.querySelector("[data-e]").innerHTML = `<option value="">${T("(aucune)", "(none)")}</option>` + et.map((s, i) => `<option value="${esc(s.id)}">${i + 1}. ${esc(s.nom || T("Étape", "Stop"))}${s.quand ? " · " + esc(s.quand) : ""}</option>`).join(""); };
      fill(); box.querySelector("[data-c]").onchange = fill;
      box.querySelector("[data-ok]").onclick = async () => {
        const cid = box.querySelector("[data-c]").value, es = box.querySelector("[data-e]"), ep = es.value;
        const epNom = ep ? (camps.find(x => x.cid === cid)?.etapes.find(s => s.id === ep)?.nom || "") : "";
        try { await LX().link(cid, lid, { epingle: ep, epingleNom: epNom, seance: box.querySelector("[data-s]").value.trim() }); cl(); toast(T(`Associé à ${campName(cid)}.`, `Linked to ${campName(cid)}.`)); }
        catch (e) { console.warn(e); toast(T("L'association a échoué.", "Linking failed.")); }
      };
    });
  }

  /* ---------- le combat en direct : le MJ ---------- */
  const vueJoueurs = () => { const v = clone({ ...L, lid: undefined }); v.items = v.items.filter(i => !i.hidden); return v; };
  const pionsMap = () => Object.fromEntries(L.items.filter(i => isUnit(i) && i.pid && !i.hidden).map(i => [i.id, i.pid]));
  function publishSoon() { if (D.role !== "mj" || D.pubT) return; D.pubT = setTimeout(() => { D.pubT = null; publishNow(); }, 400); }   // au plus une carte envoyée toutes les 0,4 s, même pendant un geste
  async function publishNow() { if (D.role !== "mj" || !D.cid) return; clearTimeout(D.pubT); D.pubT = null; try { await LX().publish(D.cid, L.lid || "", vueJoueurs(), pionsMap(), D.depuis); } catch (e) { console.warn("publication", e); toast(T("La carte n'a pas pu être envoyée aux joueurs.", "The map couldn't be sent to the players.")); } }

  async function startMJ(cid) {
    stopDirect(true);
    if (!L.lid) await saveOnline(true);
    D.cid = cid; D.role = "mj"; D.applied = {}; D.depuis = D.resume || new Date().toISOString(); D.resume = null;
    await LX().clearPions(cid);
    await publishNow();
    D.unsubs.push(LX().onPions(cid, (m, ids) => {
      let moved = false;
      for (const iid of ids) {
        const p = m[iid]; if (!p || p.uid === A.camp.me) continue;
        if ((D.applied[iid] || 0) >= p.t) continue; D.applied[iid] = p.t;
        const it = L.items.find(i => i.id === iid); if (!it || it.pid !== p.pid) continue;
        if (drag && (drag.move === it || drag.unit === it)) continue;
        const x0 = it.x, y0 = it.y;
        it.x = p.x; it.y = p.y; moved = true;
        window.LieuxCombat?.moved(it, x0, y0);   // le trajet compte des actions (combat.js)
        // hors du tour de la Compagnie, un joueur n'écrit que pour une réaction (les derniers gestes de son tour ont 0,8 s pour arriver)
        if (TR.locked(L.tour) && Date.now() - (D.phaseAt || 0) > 800 && !L.tour.react?.[iid]) { L.tour.react = { ...(L.tour.react || {}), [iid]: true }; toast(T(`⚡ ${it.label} utilise sa réaction.`, `⚡ ${it.label} uses their reaction.`)); }
      }
      if (moved) changed(false, true);
    }));
    // les gestes des joueurs (attaques, dégâts) : l'outil du MJ les applique (combat.js)
    if (LX().onGestes) D.unsubs.push(LX().onGestes(cid, g => { try { window.LieuxCombat?.onGeste(g); } catch (e) { console.warn("geste", e); } }));
    liveBar();
    toast(T(`Combat ouvert aux joueurs de ${campName(cid)}.`, `Battle opened to ${campName(cid)}'s players.`));
  }
  async function closeMJ() {
    if (D.role !== "mj") return;
    setView("mj");
    const cid = D.cid;
    await saveOnline(true);    // le lieu garde l'état de fin : positions, blessures
    await LX().close(cid).catch(() => { });
    stopDirect(); toast(T("Combat fermé. Le lieu garde son état pour la prochaine fois.", "Battle closed. The location keeps its state for next time."));
  }
  function openDialog() {
    const camps = mjCamps();
    if (!camps.length) { toast(T("Il faut mener une campagne pour ouvrir un combat aux joueurs.", "You need to run a campaign to open a battle to players.")); return; }
    dialog(`<h2>📡 ${T("OUVRIR AUX JOUEURS", "OPEN TO THE PLAYERS")}</h2>
      <p class="lx-hint">${T("Les joueurs de la campagne voient la carte s'ouvrir. Chacun bouge le pion lié à son Porteur ; tu bouges tout le reste. Les éléments marqués « caché » restent invisibles pour eux.", "The campaign's players see the map open. Each moves the token linked to their Bearer; you move everything else. Items marked hidden stay invisible to them.")}</p>
      <label>${T("Campagne", "Campaign")}<select data-c>${camps.map(c => `<option value="${esc(c.cid)}">${esc(c.nom)}</option>`).join("")}</select></label>
      <h3>${T("Qui joue quel pion", "Who plays which token")}</h3><div class="lx-who" data-who></div>
      <div class="lx-act"><button data-x>${T("Annuler", "Cancel")}</button><button class="pri" data-ok>📡 ${T("Ouvrir le combat", "Open the battle")}</button></div>`, (box, cl) => {
      const who = () => { const cid = box.querySelector("[data-c]").value, ros = LX().roster(cid), units = L.items.filter(i => isUnit(i) && !i.hidden && FIGS[i.kind] && i.kind[0] === "h");
        box.querySelector("[data-who]").innerHTML = units.length ? units.map(u => `<label style="grid-template-columns:1fr 1fr;align-items:center;margin:0">${esc(u.label)}<select data-u="${u.id}"><option value="">${T("le MJ", "the GM")}</option>${ros.map(r => `<option value="${esc(r.pid)}" ${u.pid === r.pid ? "selected" : ""}>${esc(r.nom)}${r.joueur ? " (" + esc(r.joueur) + ")" : ""}</option>`).join("")}</select></label>`).join("")
          : `<p class="lx-hint">${T("Aucun héros sur la carte. Ajoute des pions de héros pour que les joueurs aient quelque chose à bouger.", "No heroes on the map. Add hero tokens so players have something to move.")}</p>`; };
      who(); box.querySelector("[data-c]").onchange = who;
      box.querySelector("[data-ok]").onclick = async () => {
        box.querySelectorAll("[data-u]").forEach(s => { const it = L.items.find(i => i.id === s.dataset.u); if (it) { if (s.value) it.pid = s.value; else delete it.pid; } });
        const b = box.querySelector("[data-ok]"); b.disabled = true;
        await startMJ(box.querySelector("[data-c]").value); cl(); changed(false);
      };
    });
  }

  /* ---------- le combat en direct : un joueur ---------- */
  async function startJoueur(cid) {
    stopDirect(true);
    D.cid = cid; D.role = "joueur"; D.closed = false;
    document.body.classList.add("lx-joueur");
    $$("[data-mode=play]").forEach(b => b.click());
    D.mine = new Set(LX().mine());
    D.unsubs.push(A.camp.onMine(list => { D.mine = new Set(list.map(v => v.p?.id).filter(Boolean)); if (D.auth) changed(false); }));
    D.unsubs.push(LX().onCombat(cid, v => {
      if (!v) { if (D.role === "joueur") ended(); return; }
      D.closed = false;
      try { sessionStorage.setItem("lx.vu." + cid + "|" + (v.depuis || ""), "1"); } catch (e) { }
      const first = !D.auth;
      const was = TR.key(D.auth?.tour), now = TR.key(v.lieu?.tour);
      D.auth = v.lieu; D.pions = v.pions || {};
      if (now && now !== was) TR.say(v.lieu.tour);
      const keep = drag ? L : null;
      const next = clone(v.lieu);
      // mes pions : une position que je viens de donner reste la mienne le temps que le MJ la reprenne
      for (const it of next.items) { const p = D.pending[it.id]; if (p && Date.now() - p.t < 2500) { it.x = p.x; it.y = p.y; } }
      if (keep) { D.later = next; return; }
      apply(next, first);
    }));
    liveBar();
  }
  function apply(next, first) {
    // l'heure, la lune et l'atmosphère sont celles du MJ : le joueur n'a pas ces réglages
    const was = JSON.stringify([L?.moon, L?.atmo]); L = next;
    if (window.V3?.on && JSON.stringify([L.moon, L.atmo]) !== was) { V3.setMoon?.(L.moon !== false); V3.setAtmo?.(); }
    if (SEL && !L.items.some(i => i.id === SEL)) SEL = null;
    if (typeof SHEET !== "undefined" && SHEET && !L.items.some(i => i.id === SHEET.id)) closeSheet();
    $("#name").value = L.name || "";
    D.applying = true; try { changed(); } finally { D.applying = false; }
    if (first) setTimeout(() => { window.dispatchEvent(new Event("resize")); window.V3?.on && V3.recenter?.(); }, 80);
  }
  // le pion d'un joueur : en direct, celui que le MJ a lié à son Porteur ; dans la vue joueur du MJ, tous les héros
  const heroUnit = it => !!it.pid || (it.kind?.[0] === "h" && !!FIGS[it.kind]);
  // dans la vue joueur du MJ, son propre Porteur s'il est sur la carte (fiche de son compte), sinon tous les héros
  const ownHero = it => { const m = LX().mine?.() || [], p = window.LieuxPJ?.pjOf?.(it); return (!!it.pid && m.includes(it.pid)) || (!!p && m.includes(p.id)); };
  const ownAny = () => L.items.some(i => isUnit(i) && heroUnit(i) && ownHero(i));
  const myUnit = it => it && isUnit(it) && (D.role === "joueur" ? it.pid && D.mine?.has(it.pid) && D.pions?.[it.id] === it.pid : D.preview && heroUnit(it) && (!D.ownAny || ownHero(it)));
  const asPlayer = () => D.role === "joueur" || D.preview;
  /* pendant le tour des ennemis et le demi-tour du Boss, le pion d'un joueur est bloqué. Sa réaction (une par round) ouvre, jusqu'à
     la fin de ce moment, ses jets d'attaque et un déplacement (Se tenir prêt, Bottes de grande foulée…) */
  const locked = () => TR.locked(D.auth?.tour);
  const reacting = iid => !!D.reac && D.reac.iid === iid && D.reac.key === TR.key(D.auth?.tour);
  const canMove = a => myUnit(a) && (!locked() || reacting(a.id));
  D.reacting = reacting; D.mineUnit = it => !!myUnit(it);
  // la carte d'un pion s'ouvre à droite si c'est le sien (joueur : son pion ; MJ : son propre Porteur s'il est sur la carte), à gauche sinon
  // sans Porteur à soi reconnu sur la carte : le premier héros ouvert prend la droite, les autres s'ouvrent à gauche à côté de lui
  const firstHero = it => sideOf(it) === "hero" && (!CARDS.R || CARDS.R.id === it.id || !L.items.some(i => i.id === CARDS.R.id && sideOf(i) === "hero"));
  // le sien : le pion dont le Porteur est dans son propre manuel (ou, en direct, le pion que le MJ lui a donné)
  const ownPJ = it => window.LieuxPJ?.pjOf?.(it)?.kind === "local";
  const anyOwn = () => L.items.some(i => isUnit(i) && sideOf(i) === "hero" && ownPJ(i));
  D.myCard = it => { try { return ownPJ(it) || (asPlayer() ? !!myUnit(it) : !anyOwn() && firstHero(it)); } catch (e) { return firstHero(it); } };
  D.react = iid => {
    const a = D.auth?.items.find(i => i.id === iid);
    if (D.role !== "joueur" || !myUnit(a) || !locked() || D.auth.tour.react?.[iid] || reacting(iid)) return;
    D.reac = { iid, key: TR.key(D.auth.tour), moved: false };
    LX().move(D.cid, iid, D.pions[iid], a.x, a.y).catch(e => { console.warn("réaction", e?.code); });   // même place : le MJ voit que la réaction est prise
    toast(T("Réaction : fais ton attaque depuis ta fiche, ou déplace ton pion une fois.", "Reaction: roll your attack from your sheet, or move your token once."));
  };
  const _diceClick = diceClick;
  diceClick = function (e, u) {
    const r = e.target.closest("[data-roll]");
    if (D.role === "joueur" && locked() && r && (r.dataset.roll === "hit" || r.dataset.roll === "dmg") && !reacting(u.id)) { toast(T("Ce n'est pas ton tour. Pour attaquer, prends d'abord ta réaction ⚡.", "It isn't your turn. To attack, take your reaction ⚡ first.")); return true; }
    return _diceClick.apply(this, arguments);
  };
  // après chaque geste d'un joueur : tout ce qui n'est pas son pion revient comme le MJ l'a mis ; son pion part au MJ
  function guardJoueur() {
    if (D.preview && D.role !== "joueur") return guardApercu();
    if (!asPlayer() || !D.auth || D.applying) return;
    const auth = new Map(D.auth.items.map(i => [i.id, i]));
    let fixed = false;
    L.items = L.items.filter(it => { if (!auth.has(it.id)) { fixed = true; return false; } return true; });
    for (let k = 0; k < L.items.length; k++) {
      const it = L.items[k], a = auth.get(it.id);
      if (canMove(a)) {
        if (it.x !== a.x || it.y !== a.y) { if (D.role === "joueur") { sendMove(it); if (locked()) D.reac.moved = true; } else { a.x = it.x; a.y = it.y; } }
        const keepXY = { x: it.x, y: it.y };
        if (JSON.stringify({ ...it, ...keepXY }) !== JSON.stringify({ ...a, ...keepXY })) { L.items[k] = { ...clone(a), ...keepXY }; fixed = true; }
      } else if (JSON.stringify(it) !== JSON.stringify(a)) { L.items[k] = clone(a); fixed = true; }
    }
    for (const a of D.auth.items) if (!L.items.some(i => i.id === a.id)) { L.items.push(clone(a)); fixed = true; }
    for (const k of ["w", "h", "ground", "dabs", "lv", "ramp", "atmo", "hour", "moon", "tour"]) if (JSON.stringify(L[k]) !== JSON.stringify(D.auth[k])) { if (D.auth[k] === undefined) delete L[k]; else L[k] = clone(D.auth[k]); fixed = true; }
    if (fixed && drag && drag.move && !myUnit(D.auth.items.find(i => i.id === drag.move.id))) drag = null;
    return fixed;
  }
  /* la vue joueur du MJ : la carte ne change pas (décor, sol, taille, pions ajoutés ou enlevés, ennemis déplacés), mais le jeu
     continue : les héros bougent, jettent leurs dés, attaquent (PV des cibles, rounds, actions dépensées) */
  function guardApercu() {
    if (!D.auth || D.applying) return;
    D.ownAny = ownAny();
    const auth = new Map(D.auth.items.map(i => [i.id, i])), XYZ = ["x", "y", "z"];
    let fixed = false;
    L.items = L.items.filter(it => { if (!auth.has(it.id)) { fixed = true; return false; } return true; });
    for (let k = 0; k < L.items.length; k++) {
      const it = L.items[k], a = auth.get(it.id);
      if (!isUnit(a)) { if (JSON.stringify(it) !== JSON.stringify(a)) { L.items[k] = clone(a); fixed = true; } continue; }
      if (canMove(a)) continue;
      if (XYZ.some(q => it[q] !== a[q])) { XYZ.forEach(q => { if (a[q] === undefined) delete it[q]; else it[q] = a[q]; }); fixed = true; }
    }
    for (const a of D.auth.items) if (!L.items.some(i => i.id === a.id)) { L.items.push(clone(a)); fixed = true; }
    for (const k of ["w", "h", "ground", "dabs", "lv", "ramp", "atmo", "hour", "moon"]) if (JSON.stringify(L[k]) !== JSON.stringify(D.auth[k])) { if (D.auth[k] === undefined) delete L[k]; else L[k] = clone(D.auth[k]); fixed = true; }
    if (fixed && drag && drag.move && !canMove(auth.get(drag.move.id))) drag = null;
    D.auth = clone(L);   // ce qui reste est le jeu : c'est le nouvel état de référence
    return fixed;
  }
  function sendMove(it) {
    D.pending[it.id] = { x: it.x, y: it.y, t: Date.now() };
    if (D.moveT) return;
    D.moveT = setTimeout(() => { D.moveT = null; for (const [iid, p] of Object.entries(D.pending)) if (!p.sent || p.sent < p.t) { p.sent = Date.now(); LX().move(D.cid, iid, D.pions[iid], p.x, p.y).catch(e => console.warn("pion", e?.code)); } }, 120);
  }
  // revenir au manuel : dans le parchemin du manuel, on le roule et le manuel va à la bonne page ; sinon on y retourne
  function toManual(hash) {
    try { if (window.parent !== window && window.parent.RubanLieux) { window.parent.location.hash = hash; window.parent.RubanLieux.close(); return; } } catch (e) { }
    location.href = "../#" + hash;
  }
  function ended() {
    D.closed = true; const cid = D.cid; stopDirect();
    if (D.restreint) showBlank();
    dialog(`<h2>${T("COMBAT TERMINÉ", "BATTLE OVER")}</h2><p>${T("Le MJ a fermé le combat.", "The GM closed the battle.")}</p>
      <div class="lx-act"><button data-x>${T("Rester ici", "Stay here")}</button><button class="pri" data-back>${T("Retour à la campagne", "Back to the campaign")}</button></div>`, box => {
      box.querySelector("[data-back]").onclick = () => toManual(`c-${encodeURIComponent(cid)}--lieux`);
    });
  }

  /* ---------- les deux rôles ---------- */
  function stopDirect(silent) {
    D.unsubs.forEach(u => { try { u(); } catch (e) { } }); D.unsubs = [];
    clearTimeout(D.pubT); D.cid = null; D.role = null; D.auth = D.preview ? D.auth : null; D.reac = null; D.pending = {}; D.later = null;
    document.body.classList.remove("lx-joueur");
    document.querySelector(".lx-live")?.remove();
    if (!silent && location.hash.includes("direct/")) history.replaceState(null, "", location.pathname);
  }
  function liveBar() {
    document.querySelector(".lx-live")?.remove();
    const b = el(`<div class="lx-live" role="status"><span class="dot"></span><span>${T("En direct", "Live")} · ${esc(campName(D.cid))}</span>${D.role === "mj" ? `<button data-stop>${T("Fermer le combat", "Close the battle")}</button>` : `<button data-leave>${T("Quitter", "Leave")}</button>`}</div>`);
    b.onclick = e => { if (e.target.closest("[data-stop]")) closeMJ(); if (e.target.closest("[data-leave]")) { const cid = D.cid; stopDirect(); toManual(`c-${encodeURIComponent(cid)}--lieux`); } };
    document.body.append(b);
  }

  /* ---------- branchements dans l'outil ---------- */
  const _changed = changed, _saveDraft = saveDraft;
  changed = function (...a) {
    if (asPlayer()) guardJoueur();
    const r = _changed.apply(this, a);
    if (D.role === "mj") { const k = TR.key(L.tour); if (k !== D.phaseKey) { D.phaseKey = k; D.phaseAt = Date.now(); } publishSoon(); }
    return r;
  };
  // un joueur qui attrape un pion qui n'est pas le sien : le geste s'arrête tout de suite
  const _render = render;
  render = function (...a) {
    if (asPlayer() && D.auth && drag && (drag.move || drag.unit)) {
      const it = drag.move || drag.unit, a0 = D.auth.items.find(i => i.id === it.id);
      if (!myUnit(a0)) {
        if (a0) { it.x = a0.x; it.y = a0.y; it.z = a0.z; } if (typeof MOVE !== "undefined") MOVE = null; drag = null;
        // le pion d'un autre : un toucher ouvre sa carte (un ennemi : sa carte de cible, combat.js)
        if (a0 && isUnit(a0) && SHEET?.id !== a0.id) setTimeout(() => { const u = L.items.find(i => i.id === a0.id); if (u) { SEL = u.id; openSheet(u, TAP.x, TAP.y); } });
      }
      // son pion, hors de son tour : un clic ouvre encore la fiche, mais le pion ne part pas
      else if (locked() && !(reacting(it.id) && !D.reac.moved) && (it.x !== a0.x || it.y !== a0.y || MOVE?.plan?.obstacle)) {
        it.x = a0.x; it.y = a0.y; it.z = a0.z; it.hidden = a0.hidden; MOVE = null; drag = null;
        toast(reacting(it.id) ? T("Ta réaction a déjà déplacé ton pion.", "Your reaction already moved your token.") : T("Ce n'est pas ton tour : ton pion est bloqué.", "It isn't your turn: your token is locked."));
      }
    }
    return _render.apply(this, a);
  };
  // le MJ en direct : l'heure, la lune et l'atmosphère partent aux joueurs (le temps qui passe, au plus toutes les 2 s)
  let hourT = null;
  const pubHour = () => { if (D.role !== "mj" || hourT) return; hourT = setTimeout(() => { hourT = null; publishSoon(); }, 2000); };
  window.addEventListener("v3hour", pubHour);
  document.addEventListener("input", e => { if (e.target.id === "t-hour" && D.role === "mj") publishSoon(); });
  document.addEventListener("click", e => { if (D.role === "mj" && e.target.closest("#t-moon,#atmomenu [data-atmo]")) setTimeout(publishSoon); });
  saveDraft = function (...a) { if (D.role === "joueur" || D.restreint) return; if (D.preview) { D.dirty = true; return; } return _saveDraft.apply(this, a); };   // le brouillon d'un joueur reste le sien ; celui du MJ attend la fin de la vue joueur
  // une carte du MJ arrivée pendant un geste du joueur attend la fin du geste
  document.addEventListener("pointerup", () => { if (D.later && D.role === "joueur") setTimeout(() => { if (!drag && D.later) { const n = D.later; D.later = null; apply(n); } }, 0); }, true);
  window.addEventListener("beforeunload", () => { if (D.restreint) return; const was = D.preview; setView("mj"); if (was || D.role === "mj") flushDraft(); });

  /* ---------- vue MJ / vue joueur (⚙ Réglages) ----------
     Vue joueur : la carte comme les joueurs la voient (sans les éléments cachés) et ce qu'ils peuvent y faire :
     bouger les héros, lancer les dés, ouvrir les fiches. Aucun bouton qui modifie la carte. Le MJ y revient d'un clic. */
  function setView(v) {
    const on = v === "joueur";
    if (on === D.preview || (on && D.role === "joueur")) return;
    if (on) {
      if (typeof flushDraft === "function" && draftT) flushDraft();
      $$("[data-mode=play]").forEach(b => b.click());   // ferme l'écran de départ, le tiroir « Modifier la carte »
      D.stash = L.items.filter(i => i.hidden); L.items = L.items.filter(i => !i.hidden);
      if (SEL && !L.items.some(i => i.id === SEL)) SEL = null;
      D.auth = clone(L); D.preview = true; D.dirty = false; D.ownAny = ownAny();
    } else {
      D.preview = false; D.auth = null;
      L.items.push(...(D.stash || [])); D.stash = null;
    }
    document.body.classList.toggle("lx-apercu", on);
    $$("#lx-vue [data-vue]").forEach(b => b.setAttribute("aria-pressed", b.dataset.vue === (on ? "joueur" : "mj")));
    changed(false); TR?.draw?.();
    if (!on && D.dirty) { D.dirty = false; saveDraft(); }
  }
  window.LieuxVue = setView;
  $("#settings")?.querySelector(".sethd")?.insertAdjacentHTML("afterend", `<p class="setlbl" id="lx-vue-lbl" data-t="Vue de la carte|Map view">${T("Vue de la carte", "Map view")}</p>
    <div class="seg" id="lx-vue" role="group" aria-labelledby="lx-vue-lbl"><button data-vue="mj" aria-pressed="true" data-t="🛡 MJ|🛡 GM">🛡 ${T("MJ", "GM")}</button><button data-vue="joueur" aria-pressed="false" data-t="🎲 Joueur|🎲 Player">🎲 ${T("Joueur", "Player")}</button></div>`);
  $("#lx-vue")?.addEventListener("click", e => { const b = e.target.closest("[data-vue]"); if (b) setView(b.dataset.vue); });

  // boutons dans l'en-tête
  const fb = document.querySelector(".filebtns");
  if (fb) {
    fb.append(el(`<button class="tb" id="lx-lib" title="${T("Ta bibliothèque de lieux en ligne", "Your online location library")}">☁ ${T("Bibliothèque", "Library")}</button>`));
    fb.append(el(`<button class="tb" id="lx-open" title="${T("Ouvrir ce lieu aux joueurs d'une campagne, pour jouer le combat ensemble", "Open this location to a campaign's players, to play the battle together")}">📡 ${T("Ouvrir aux joueurs", "Open to players")}</button>`));
    $("#lx-lib").onclick = library;
    $("#lx-open").onclick = () => { if (D.role === "mj") closeMJ(); else openDialog(); };
    // « 💾 Sauvegarder » garde toujours le lieu en ligne (bibliothèque du compte) ; la copie sur cet appareil reste un secours
    $("#save")?.addEventListener("click", async () => {
      if (asPlayer()) return;
      const cid = D.linkTo; D.linkTo = null;   // un lieu commencé depuis une campagne y est associé dès qu'il est gardé
      if (!A.user) {
        try { sessionStorage.setItem("lieux.saveAfterLogin", cid || "1"); } catch (e) { }
        toast(T("Connecte-toi pour garder ce lieu en ligne.", "Sign in to save this location online."));
        A.signIn().catch(() => toast(T("La connexion a échoué. Le lieu reste sur cet appareil.", "Sign-in failed. The location stays on this device.")));
        return;
      }
      const lid = await saveOnline();
      if (lid && cid) linkDialog(lid, cid);
    });
    ["#h-save", "#t-save", "#save"].forEach(q => { const b = $(q); if (b) b.title = T("Garder ce lieu en ligne, dans ta bibliothèque (et sur cet appareil)", "Save this location online, in your library (and on this device)"); });
  }

  /* ---------- 📂 Charger : ★ favoris et lieux en ligne d'abord ---------- */
  let ONLINE = null;
  const lmRow = s => `<div class="lmrow"><button class="lm" data-olid="${esc(s.id)}"><span>${esc(s.nom || "…")}${s.id === L.lid ? ` <b>· ${T("ouvert", "open")}</b>` : ""}</span><span class="hint">${len(s.w)} × ${len(s.h)}, ${s.n} ${T("éléments", "items")} · ${fmt(s.maj)}${s.campagnes.length ? " · " + s.campagnes.map(campName).filter(Boolean).map(esc).join(", ") : ""}</span></button><button class="cj lx-star" data-fav="${esc(s.id)}" aria-pressed="${s.fav}" title="${s.fav ? T("Retirer des favoris", "Remove from favorites") : T("Ajouter aux favoris", "Add to favorites")}">${s.fav ? "★" : "☆"}</button></div>`;
  function drawLoad() {
    const m = $("#loadmenu"); if (!m || m.hidden || !A.user || !ONLINE) return;
    m.querySelector(".lx-on")?.remove();
    const favs = ONLINE.filter(s => s.fav), rest = ONLINE.filter(s => !s.fav);
    const box = el(`<div class="lx-on"><p class="lmh">★ ${T("Favoris", "Favorites")}</p>${favs.length ? favs.map(lmRow).join("") : `<p class="hint">${T("Touche ☆ à côté d'un lieu pour le garder ici.", "Tap ☆ next to a location to keep it here.")}</p>`}
      <p class="lmh">☁ ${T("En ligne", "Online")}</p>${rest.length ? rest.map(lmRow).join("") : `<p class="hint">${favs.length ? T("Tous tes lieux sont en favoris.", "All your locations are favorites.") : T("Aucun lieu en ligne. Clique sur 💾 Sauvegarder pour garder celui-ci.", "No online location. Click 💾 Save to keep this one.")}</p>`}</div>`);
    // sur cet appareil : seulement ce qui n'est pas déjà en ligne
    const local = store.get("lieux.saved", []), ids = new Set(ONLINE.map(s => s.id));
    let shown = 0;
    [...m.children].forEach(c => { const b = c.querySelector?.("[data-load]"); if (b) { const off = !!(local[+b.dataset.load]?.lid && ids.has(local[+b.dataset.load].lid)); c.hidden = off; if (!off) shown++; } else c.hidden = true; });
    if (shown) box.append(el(`<p class="lmh">${T("Sur cet appareil seulement", "On this device only")}</p>`));
    m.prepend(box);
  }
  $("#h-load")?.addEventListener("click", drawLoad);
  $("#loadmenu")?.addEventListener("click", async e => {
    const f = e.target.closest("[data-fav]");
    if (f) {
      e.stopPropagation();   // le menu reste ouvert (la ligne redessinée n'est plus dans le menu)
      const s = ONLINE?.find(x => x.id === f.dataset.fav); if (!s) return;
      s.fav = !s.fav; drawLoad();
      LX().fav(s.id, s.fav).catch(() => { s.fav = !s.fav; drawLoad(); toast(T("Le favori n'a pas pu être gardé.", "Couldn't save the favorite.")); });
      return;
    }
    const o = e.target.closest("[data-olid]"); if (!o) return;
    $("#loadmenu").hidden = true; $("#h-load")?.setAttribute("aria-expanded", false);
    if (await loadAndOpen(o.dataset.olid)) toast(T("Lieu ouvert.", "Location opened."));
  });
  A.ready.then(() => {
    if (!A.user || !A.lieux) return;
    let first = true;
    LX().onMine(list => {
      ONLINE = list; drawLoad();
      if (!first) return; first = false;
      // les lieux gardés seulement sur cet appareil montent en ligne (une seule fois : ils retiennent leur lieu en ligne)
      const local = store.get("lieux.saved", []); let changedL = false;
      (async () => {
        for (const s of local) {
          if (s.lid && list.some(x => x.id === s.lid)) continue;
          const same = list.find(x => x.nom === (s.name || ""));
          try { s.lid = same ? same.id : await LX().save(null, { ...s, lid: undefined }); changedL = true; } catch (e) { console.warn(e); }
        }
        if (changedL) store.set("lieux.saved", local);
      })();
    });
    // revenu de la connexion demandée par 💾 : on garde le lieu en ligne
    let after = null; try { after = sessionStorage.getItem("lieux.saveAfterLogin"); sessionStorage.removeItem("lieux.saveAfterLogin"); } catch (e) { }
    if (after) setTimeout(async () => { const lid = await saveOnline(); if (lid && after !== "1") { await ready(); linkDialog(lid, after); } }, 300);
  });
  new MutationObserver(() => { const b = $("#lx-open"); if (b) b.textContent = D.role === "mj" ? "⏹ " + T("Fermer le combat", "Close the battle") : "📡 " + T("Ouvrir aux joueurs", "Open to players"); })
    .observe(document.body, { attributes: true, attributeFilter: ["class"], childList: true });

  /* ---------- joueur seulement : rien d'autre que ce que le MJ envoie ----------
     Membre d'une campagne et MJ d'aucune : l'outil n'ouvre que les lieux envoyés par ses MJ (campagnes/{cid}/partages)
     et leurs combats. Pas de nouveau lieu, de modèle, de lieu gardé ni de bibliothèque ; la carte reste en vue joueur. */
  /* la bascule ⚙ MJ / Joueur est réservée à Chris, pour construire et essayer les cartes (on compare l'empreinte de son e-mail,
     pas l'e-mail lui-même, qui n'a pas à être publié sur le site). Chris n'est jamais « joueur seulement » dans l'outil. */
  const TESTEURS = new Set(["5a8eeffc408eaf5576eace04b2b8357e114d2119eddd8a6c45227e04117ac6ed"]);
  async function testeur() {
    const m = (A.user?.email || "").trim().toLowerCase(); if (!m || !crypto?.subtle) return false;
    const h = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(m)));
    return TESTEURS.has([...h].map(b => b.toString(16).padStart(2, "0")).join(""));
  }
  const restricted = () => !!(A.user && LX()?.restricted?.());
  function lockView() {   // la carte ouverte devient la référence : seuls les héros bougent, rien n'est gardé
    clearTimeout(draftT); draftT = null;
    if (D.preview) { D.auth = clone(L); D.ownAny = ownAny(); changed(false); } else setView("joueur");
  }
  function unlockForLive() { if (D.preview) { D.dirty = false; clearTimeout(draftT); draftT = null; setView("mj"); } }
  function showBlank() {
    L = blank(); L.name = T("Lieux envoyés par le MJ", "Locations sent by the GM"); SEL = null; $("#name").value = L.name;
    histReset(); lockView();
  }
  async function openShared(cid, lid) {
    const v = await LX().getShared(cid, lid).catch(() => null);
    if (!v?.lieu) { toast(T("Ce lieu n'est pas (ou plus) envoyé aux joueurs.", "This location isn't (or is no longer) shared with the players.")); if (D.restreint) received(); return false; }
    if (D.role === "joueur") stopDirect(true);
    L = clone(v.lieu); L.dabs = L.dabs || []; SEL = null; $("#name").value = L.name || "";
    $$("[data-mode=play]").forEach(b => b.click());
    histReset(); lockView();
    setTimeout(() => { window.dispatchEvent(new Event("resize")); window.V3?.on && V3.recenter?.(); }, 80);
    return true;
  }
  // 📜 la liste de ce que les MJ ont envoyé, campagne par campagne, avec les combats ouverts
  function received() {
    if (document.querySelector(".lx-dlg [data-recus]")) return;
    const camps = LX().camps().filter(c => !c.mj), subs = [], S = {};
    dialog(`<h2 data-recus>📜 ${T("LIEUX ENVOYÉS PAR LE MJ", "LOCATIONS SENT BY THE GM")}</h2>
      <p class="lx-hint">${T("Dans une campagne, tu ouvres seulement les lieux que ton MJ t'envoie, et ses combats.", "In a campaign, you only open the locations your GM sends you, and their battles.")}</p>
      <div data-list><p class="lx-hint">${T("Chargement…", "Loading…")}</p></div><div class="lx-act"><button data-x>${T("Fermer", "Close")}</button></div>`, (box, cl) => {
      const draw = () => {
        box.querySelector("[data-list]").innerHTML = camps.map(c => { const v = S[c.cid] || {};
          return `<h3>${esc(c.nom)}</h3>${v.combat ? `<div class="lx-row"><span class="nm">⚔ ${T("Combat en cours", "Battle under way")} : ${esc(v.combat.nom || "…")}</span><button data-go="direct/${esc(c.cid)}">${T("Rejoindre", "Join")}</button></div>` : ""}` +
            (v.shared ? (v.shared.length ? v.shared.map(s => `<div class="lx-row"><span class="nm">${esc(s.nom || "…")}<small>${len(s.w)} × ${len(s.h)}, ${s.n} ${T("éléments", "items")} · ${fmt(s.maj)}</small></span><button data-go="vu/${esc(c.cid)}/${esc(s.id)}">${T("Ouvrir", "Open")}</button></div>`).join("")
              : (v.combat ? "" : `<p class="lx-hint">${T("Aucun lieu envoyé pour l'instant.", "No location sent yet.")}</p>`)) : `<p class="lx-hint">${T("Chargement…", "Loading…")}</p>`);
        }).join("") || `<p class="lx-hint">${T("Aucune campagne.", "No campaign.")}</p>`;
      };
      for (const c of camps) {
        S[c.cid] = {};
        subs.push(LX().onShared(c.cid, l => { S[c.cid].shared = l; if (box.isConnected) draw(); }));
        subs.push(LX().onCombat(c.cid, v => { S[c.cid].combat = v; if (box.isConnected) draw(); }));
      }
      draw();
      box.addEventListener("click", e => { const b = e.target.closest("[data-go]"); if (!b) return; cl(); location.hash = b.dataset.go; });
    });
    const obs = new MutationObserver(() => { if (!document.querySelector(".lx-dlg [data-recus]")) { subs.forEach(u => u()); obs.disconnect(); } });
    obs.observe(document.body, { childList: true });
  }
  function enterRestricted() {
    D.restreint = true;
    document.body.classList.add("lx-restreint");
    $$("[data-mode=play]").forEach(b => b.click());
    const fbx = document.querySelector(".filebtns");
    if (fbx && !$("#lx-recus")) { fbx.before(el(`<button class="tb" id="lx-recus" title="${T("Les lieux que ton MJ t'a envoyés", "The locations your GM sent you")}">📜 ${T("Lieux reçus", "Received")}</button>`)); $("#lx-recus").onclick = received; }
    showBlank();
    // un combat qui s'ouvre pendant qu'on est dans l'outil : un bandeau pour le rejoindre
    LX().onOpen(open => {
      document.querySelectorAll(".lx-appel").forEach(n => { if (!open[n.dataset.cid] || D.cid === n.dataset.cid) n.remove(); });
      for (const [cid, v] of Object.entries(open)) {
        if (D.cid === cid || document.querySelector(`.lx-appel[data-cid="${CSS.escape(cid)}"]`)) continue;
        const n = el(`<div class="lx-live lx-appel" role="alert" style="top:auto;bottom:18px;z-index:90" data-cid="${esc(cid)}"><span class="dot"></span><span>⚔ ${esc(v.camp || "")} : ${T("le MJ ouvre le combat", "the GM opens the battle")}${v.nom ? " · " + esc(v.nom) : ""}</span><button data-j>${T("Rejoindre", "Join")}</button><button data-l>✕</button></div>`);
        n.onclick = e => { if (e.target.closest("[data-j]")) { n.remove(); document.querySelectorAll(".lx-dlg").forEach(d => d.remove()); location.hash = "direct/" + cid; } if (e.target.closest("[data-l]")) n.remove(); };
        document.body.append(n);
      }
    });
  }

  /* ---------- adresses ---------- */
  async function route() {
    const h = decodeURIComponent(location.hash.slice(1)).split("/");
    await ready();
    if (D.restreint) {   // joueur seulement : les lieux envoyés et les combats, rien d'autre
      if (h[0] === "vu" && h[1] && h[2]) await openShared(h[1], h[2]);
      else if (h[0] === "direct" && h[1]) { unlockForLive(); await startJoueur(h[1]); }
      else { if (h[0]) toast(T("Ce lieu ne t'a pas été envoyé par le MJ.", "Your GM hasn't sent you this location.")); received(); }
      return;
    }
    if (h[0] === "vu" && h[1] && h[2]) { await openShared(h[1], h[2]); return; }
    if (!h[0]) return;
    if (h[0] === "lieu" && h[1]) {
      if (!(await loadAndOpen(h[1]))) return;
      $$("[data-mode=play]").forEach(b => b.click());
      if (h[2] === "direct" && h[3]) await startMJ(h[3]);
    } else if (h[0] === "direct" && h[1]) {
      if (A.camp.isMJ(h[1])) {   // le MJ revient sur son combat ouvert : il le reprend
        const unsub = LX().onCombat(h[1], async v => { unsub(); D.resume = v?.depuis || null; if (v?.lid && await loadAndOpen(v.lid)) { $$("[data-mode=play]").forEach(b => b.click()); await startMJ(h[1]); } else if (!v) toast(T("Aucun combat ouvert dans cette campagne.", "No battle open in this campaign.")); });
      } else await startJoueur(h[1]);
    } else if (h[0] === "nouveau" && h[1]) {
      D.linkTo = h[1];
      $("#t-new")?.click();
    }
  }
  window.addEventListener("hashchange", route);
  // tant qu'on ne sait pas si c'est un joueur seulement, la page reste cachée (le brouillon de l'appareil ne s'affiche pas)
  document.documentElement.classList.add("lx-wait");
  const unwait = () => document.documentElement.classList.remove("lx-wait");
  setTimeout(unwait, 8000);
  ready().then(async () => { const t = await testeur().catch(() => false); document.body.classList.toggle("lx-testeur", t); if (!t && restricted()) enterRestricted(); unwait(); route(); }, () => { unwait(); route(); });
})();
