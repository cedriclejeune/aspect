/* Porteurs · Compte Google, campagnes et invitations
   - Bouton de compte (en-tête) : qui est connecté, ses campagnes, déconnexion.
   - Chaque campagne a son MJ : Store.canEdit vaut « je suis MJ de la campagne affichée » (ou « je peux créer une campagne »
     hors d'une campagne), Sheets.dm vaut « je suis MJ d'au moins une campagne ».
   - Mes Porteurs (Sheets.local) suivent mon compte : chaque changement part dans Firestore, et arrive sur mes autres appareils.
   - Le MJ invite par un lien (#rejoindre/<campagne>/<jeton>) ; la personne invitée se connecte, entre dans la campagne,
     puis prend un personnage libre ou en crée un. Un personnage n'appartient qu'à un seul compte (règles Firestore).
   Les codes de partage restent possibles, pour une table sans compte. */
"use strict";
(() => {
  const Auth = window.PorteursAuth;
  const btn = document.getElementById("acctBtn");
  if (!Auth || !Auth.enabled) return;

  /* ---------- Invitation reçue : garder le lien pendant la connexion ---------- */
  const JOIN = /^#?rejoindre\/([^/]+)\/([^/?#]+)/;
  const m = location.hash.match(JOIN);
  if (m) {
    try { sessionStorage.setItem("porteurs.rejoindre", JSON.stringify({ cid: decodeURIComponent(m[1]), jeton: decodeURIComponent(m[2]) })); } catch (e) { }
    history.replaceState(null, "", location.pathname + location.search + "#campagnes");
  }

  /* ---------- Rôles campagne par campagne ---------- */
  const C = () => Auth.camp;   // outils de porteurs-firebase.js (connecté seulement)
  const campInView = () => { const h = decodeURIComponent(location.hash.slice(1)); return h.startsWith("c-") ? h.slice(2).split("--")[0] : null; };
  let ctxCamp;   // campagne de l'écriture en cours (carnet)
  Object.defineProperty(Store, "canEdit", {
    configurable: true,
    get() { if (!C()) return false; const cid = campInView(); return cid ? C().isMJ(cid) : true; },
    set() { }
  });
  Object.defineProperty(Sheets, "dm", {
    configurable: true,
    get() { if (!C() || Sheets._asPlayer) return false; return ctxCamp !== undefined ? C().isMJ(ctxCamp) : Auth.isMJ; },
    set() { }
  });
  for (const k of ["write", "remove"]) {   // le carnet écrit dans la base seulement dans les campagnes où je suis MJ
    const orig = Carnet[k].bind(Carnet);
    Carnet[k] = function (kind, item) { ctxCamp = item?.campagne || ""; try { return orig(kind, item); } finally { ctxCamp = undefined; } };
  }

  /* ---------- Bouton et panneau du compte ---------- */
  const initial = n => (String(n || "?").trim()[0] || "?").toUpperCase();
  function paint(u) {
    if (!btn) return;
    btn.hidden = false;
    if (u) {
      btn.innerHTML = u.photo ? `<img src="${esc(u.photo)}" alt="" referrerpolicy="no-referrer">` : `<span>${esc(initial(u.name || u.email))}</span>`;
      btn.title = btn.ariaLabel = u.name || u.email;
      btn.classList.add("in"); btn.classList.toggle("mj", Auth.isMJ);
    } else {
      btn.innerHTML = `<span class="acct-in">Connexion</span>`;
      btn.title = btn.ariaLabel = "Se connecter avec Google";
      btn.classList.remove("in", "mj");
    }
  }
  function panel() {
    const u = Auth.user;
    if (!u) { Auth.signIn().catch(() => toast("La connexion a échoué. Réessayez.")); return; }
    const camps = campList();
    const role = c => C()?.isMJ(c.id) ? "MJ" : "Joueur";
    openSheet(`<h3 class="st">Votre compte</h3>
      <p><b>${esc(u.name || "")}</b><br><span class="muted">${esc(u.email)}</span></p>
      ${camps.length ? `<h2 class="sec">Vos campagnes</h2><div class="list">${camps.map(c => `<article class="item" style="margin:0"><div class="item-h"><h3>${esc(c.nom)}</h3><span class="pill">${role(c)}</span></div></article>`).join("")}</div>`
        : `<p class="notice">Vous n'êtes dans aucune campagne. Créez-en une (vous en serez le MJ) ou demandez au MJ son lien d'invitation.</p>`}
      <label class="field" style="margin-top:12px"><span>Votre nom de joueur</span><input type="text" id="acctName" value="${esc(playerName() || u.name || "")}" placeholder="Montré à la table avec vos Porteurs et vos notes"></label>
      <div class="row" style="margin-top:12px"><button class="btn ghost" id="acctOut">Se déconnecter</button></div>`, body => {
      body.querySelector("#acctOut").addEventListener("click", () => Auth.signOut());
      body.querySelector("#acctName").addEventListener("change", e => { setPlayerName(e.target.value.trim()); saveLocal(); toast("Nom de joueur enregistré."); });
    });
  }
  btn?.addEventListener("click", panel);
  Auth.ready.then(() => paint(Auth.user)).catch(() => { if (btn) btn.hidden = true; });

  Auth.ready.then(api => {
    if (!api || !C()) return;
    C().onReady(() => {
      paint(Auth.user);
      syncMine();
      apports();
      const j = (() => { try { return JSON.parse(sessionStorage.getItem("porteurs.rejoindre") || "null"); } catch (e) { return null; } })();
      if (j) { try { sessionStorage.removeItem("porteurs.rejoindre"); } catch (e) { } joinFlow(j.cid, j.jeton); }
      else takeReserved();
      refreshCamp(); refreshSheets();
    });
  }).catch(() => { });

  /* ---------- Mes Porteurs, synchronisés avec le compte ---------- */
  const joueurNom = () => playerName() || Auth.user?.name || "";
  // les fiches que le MJ a réservées à mon adresse, dans mes campagnes : elles deviennent les miennes
  async function takeReserved() {
    let got = [];
    try { got = await C().claimReserved(joueurNom()); } catch (e) { console.warn("Porteurs: fiches réservées", e?.code || e); }
    if (got.length) toast(`Votre MJ vous a confié ${got.map(g => g.nom || "un Porteur").join(", ")}.`);
    return got;
  }
  function syncMine() {
    if (!playerName() && Auth.user.name) setPlayerName(Auth.user.name);
    const sent = new Map();    // pid -> { json } : dernier état envoyé ou reçu
    let first = true;
    C().onMine(list => {
      let changed = false;
      for (const s of list) {
        if (!s.p || !s.p.id) continue;
        sent.set(s.p.id, { json: JSON.stringify(s.p) });
        const i = Sheets.local.findIndex(x => x.id === s.p.id);
        if (i < 0) { Sheets.local.push(s.p); changed = true; }
        else if ((s.p.maj || "") > (Sheets.local[i].maj || "")) { Sheets.local[i] = s.p; changed = true; }
        // campagnes changées par un MJ (ajout ou retrait) : la liste du compte fait foi, sauf si cet appareil a plus récent
        else if ((s.p.maj || "") >= (Sheets.local[i].maj || "") && JSON.stringify(campsOf(Sheets.local[i])) !== JSON.stringify(campsOf(s.p))) {
          Sheets.local[i].campagnes = campsOf(s.p); Sheets.local[i].campagne = campsOf(s.p)[0] || ""; changed = true;
        }
      }
      if (first) {   // Porteurs restés sur cet appareil avant la connexion : ils montent dans le compte
        first = false;
        Sheets.local.filter(p => !sent.has(p.id)).forEach(p => push(p));
      } else {       // fiche retirée ailleurs (autre appareil, ou libérée par le MJ)
        const ids = new Set(list.map(s => s.p?.id));
        const gone = Sheets.local.filter(p => sent.has(p.id) && !ids.has(p.id) && sent.get(p.id).json === JSON.stringify(p));
        if (gone.length) { Sheets.local = Sheets.local.filter(p => !gone.includes(p)); gone.forEach(p => sent.delete(p.id)); changed = true; }
      }
      if (changed) { localSave(); refreshSheets(); if (location.hash.startsWith("#c-") || location.hash.length < 2 || location.hash === "#accueil") refreshCamp(); }
    });
    function push(p) {
      sent.set(p.id, { json: JSON.stringify(p) });
      C().writeMine(p, joueurNom())
        .catch(() => toast("Ce Porteur n'a pas pu être enregistré dans votre compte. Il reste sur cet appareil."));
    }
    const localSave = saveLocal;
    saveLocal = function () {
      const ok = localSave();
      const ids = new Set(Sheets.local.map(p => p.id));
      Sheets.local.forEach(p => { const o = sent.get(p.id); if (!o || o.json !== JSON.stringify(p)) push(p); });
      [...sent].forEach(([id]) => { if (!ids.has(id)) { sent.delete(id); C().deleteMine({ id }).catch(() => { }); } });
      return ok;
    };
  }

  /* ---------- Notes partagées des joueurs ---------- */
  function apports() {
    const carnetSave = Carnet.save.bind(Carnet);
    let t = 0;
    Carnet.save = function () {
      carnetSave();
      clearTimeout(t);
      t = setTimeout(() => {
        campList().filter(c => !C().isMJ(c.id)).forEach(c => {
          const share = x => x.vis !== "moi" && x.campagne === c.id;
          C().writeApport(c.id, { joueur: joueurNom(), notes: Carnet.local.notes.filter(share), ents: Carnet.local.ents.filter(share) }).catch(() => { });
        });
      }, 800);
    };
    // MJ : les notes partagées par les joueurs arrivent d'elles-mêmes
    const busy = new Set();
    C().onApports(async snap => {
      await dataReady;
      for (const doc of snap.docs) {
        const b = doc.data() || {};
        const seen = id => Carnet.pub.notes[id] || Carnet.pub.ents[id] || (Store.mj || {})["note-" + id] || (Store.mj || {})["ent-" + id];
        const fresh = x => x?.id && C().isMJ(x.campagne) && JSON.stringify(seen(x.id) || {}) !== JSON.stringify({ ...x, auteur: x.auteur || b.joueur || "" });
        const notes = (b.notes || []).filter(fresh), ents = (b.ents || []).filter(fresh);
        if (!notes.length && !ents.length) continue;
        const key = JSON.stringify([notes, ents]);
        if (busy.has(key)) continue;
        busy.add(key);
        try { await Carnet.importFrom({ joueur: b.joueur || "", notes, ents }); } catch (e) { } finally { busy.delete(key); }
      }
    });
  }

  /* ---------- MJ : inviter des joueurs ---------- */
  const linkOf = (cid, jeton) => `${location.origin}${location.pathname}#rejoindre/${encodeURIComponent(cid)}/${jeton}`;
  async function invitePanel(cid) {
    const c = getCamp(cid);
    if (!c || !C()?.isMJ(cid)) return;
    let jeton = "";
    try { jeton = await C().invitation(cid); } catch (e) { toast("Le lien d'invitation n'a pas pu être créé."); return; }
    const sheets = Object.values(Store.mj || {}).filter(d => d && d.p && inCampOf(d.p, cid));
    let members = [];
    try { members = await C().members(cid); } catch (e) { }
    const who = uid => members.find(x => x.uid === uid);
    const isMJof = uid => (C().data(cid)?.mjs || []).includes(uid);
    openSheet(`<h3 class="st">Inviter à « ${esc(c.nom)} »</h3>
      <p class="muted">Envoyez ce lien à vos joueurs. Ils se connectent avec Google, puis prennent un personnage libre ou en créent un. Chaque personnage n'appartient qu'à un seul compte.</p>
      <label class="field"><span>Lien d'invitation</span><input type="text" id="invLink" readonly value="${esc(linkOf(cid, jeton))}"></label>
      <div class="row"><button class="btn" id="invCopy">Copier le lien</button><button class="btn ghost" id="invNew">Nouveau lien</button></div>
      <p class="hint" style="font-size:.85rem">« Nouveau lien » rend l'ancien inutilisable. Les joueurs déjà entrés restent dans la campagne.</p>
      <h2 class="sec">Personnages</h2>
      <p class="hint" style="font-size:.85rem">« Réserver » confie une fiche à l'adresse e-mail Google d'un joueur : elle devient la sienne dès qu'il entre dans la campagne (ou à sa prochaine visite s'il y est déjà).</p>
      <div class="list">${sheets.map(s => { const u = s.uid ? who(s.uid) : null;
        return `<article class="item" style="margin:0"><div class="item-h"><h3>${esc(s.p.nom)}</h3><span class="row" style="gap:6px">${s.uid
          ? `<span class="pill">${esc(u ? (u.nom || u.email) : s.uid === C().me ? "Vous" : (s.joueur || "Un joueur"))}</span>${s.uid === C().me ? "" : `<button class="btn ghost small" data-free="${esc(s.p.id)}">Libérer</button>`}`
          : s.pour ? `<span class="pill secret" title="Réservé">Pour ${esc(s.pour)}</span><button class="btn ghost small" data-unreserve="${esc(s.p.id)}">Annuler</button>`
          : `<span class="pill secret">Libre</span><button class="btn ghost small" data-take="${esc(s.p.id)}">Jouer</button>`}<button class="btn ghost small" data-reserve="${esc(s.p.id)}">Réserver</button><button class="btn ghost small" data-detach="${esc(s.p.id)}">Retirer</button></span></div>
          <div class="row" data-reserve-form="${esc(s.p.id)}" hidden style="margin-top:6px"><input type="email" placeholder="adresse e-mail du joueur" value="${esc(s.pour || "")}" style="flex:1;min-width:180px"><button class="btn small" data-reserve-ok="${esc(s.p.id)}">Réserver</button></div></article>`; }).join("") || `<p class="empty">Aucune fiche dans cette campagne. Les joueurs pourront en créer une en arrivant.</p>`}</div>
      <h2 class="sec">Joueurs · ${members.length}</h2>
      <div class="list">${members.map(x => `<article class="item" style="margin:0"><div class="item-h"><h3>${esc(x.nom || x.email)}</h3><span class="row" style="gap:6px"><span class="muted" style="font-size:.85rem">${esc(x.email || "")}</span>${isMJof(x.uid) ? `<span class="pill">MJ</span><button class="btn ghost small" data-mj="${esc(x.uid)}" data-on="">Retirer MJ</button>` : `<button class="btn ghost small" data-mj="${esc(x.uid)}" data-on="1">Nommer MJ</button>`}<button class="btn ghost small" data-kick="${esc(x.uid)}">Retirer</button></span></div></article>`).join("") || `<p class="empty">Personne n'a encore rejoint la campagne.</p>`}</div>`, body => {
      const inp = body.querySelector("#invLink");
      body.querySelector("#invCopy").addEventListener("click", async () => { try { await navigator.clipboard.writeText(inp.value); toast("Lien copié."); } catch (e) { inp.select(); toast("Sélectionnez le lien, puis copiez-le."); } });
      body.querySelector("#invNew").addEventListener("click", async () => {
        try { jeton = await C().invitation(cid, true); inp.value = linkOf(cid, jeton); toast("Nouveau lien créé. L'ancien ne fonctionne plus."); } catch (e) { toast("Le lien n'a pas pu être changé."); }
      });
      body.querySelectorAll("[data-free]").forEach(b => b.addEventListener("click", async () => {
        try { await C().release(b.dataset.free); toast("Personnage libéré."); closeSheet(); } catch (e) { toast("Le personnage n'a pas pu être libéré."); }
      }));
      body.querySelectorAll("[data-take]").forEach(b => b.addEventListener("click", async () => {
        try { await C().claim(cid, b.dataset.take, joueurNom()); toast("Ce personnage est maintenant le vôtre."); closeSheet(); } catch (e) { toast("Le personnage n'a pas pu être pris."); }
      }));
      body.querySelectorAll("[data-reserve]").forEach(b => b.addEventListener("click", () => {
        const f = body.querySelector(`[data-reserve-form="${CSS.escape(b.dataset.reserve)}"]`);
        f.hidden = !f.hidden; if (!f.hidden) f.querySelector("input").focus();
      }));
      body.querySelectorAll("[data-reserve-ok]").forEach(b => b.addEventListener("click", async () => {
        const email = b.parentElement.querySelector("input").value.trim();
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { toast("Donnez l'adresse e-mail Google du joueur."); return; }
        b.disabled = true;
        try { await C().reserve(b.dataset.reserveOk, email); toast(`Fiche réservée à ${email}. Envoyez-lui le lien d'invitation.`); closeSheet(); }
        catch (e) { b.disabled = false; toast("La fiche n'a pas pu être réservée."); }
      }));
      body.querySelectorAll("[data-unreserve]").forEach(b => b.addEventListener("click", async () => {
        try { await C().reserve(b.dataset.unreserve, ""); toast("Réservation annulée : la fiche est libre."); closeSheet(); } catch (e) { toast("La réservation n'a pas pu être annulée."); }
      }));
      body.querySelectorAll("[data-detach]").forEach(b => b.addEventListener("click", async () => {
        try { await C().detach(cid, b.dataset.detach); toast("Porteur retiré de la campagne. Sa fiche est gardée."); closeSheet(); } catch (e) { toast("Le Porteur n'a pas pu être retiré."); }
      }));
      body.querySelectorAll("[data-mj]").forEach(b => b.addEventListener("click", async () => {
        const on = !!b.dataset.on; b.disabled = true;
        try { await C().setMJ(cid, b.dataset.mj, on); toast(on ? "Ce joueur est maintenant aussi MJ de la campagne." : "Ce joueur n'est plus MJ de la campagne."); closeSheet(); }
        catch (e) { b.disabled = false; toast(on ? "Le joueur n'a pas pu être nommé MJ." : "Le rôle de MJ n'a pas pu être retiré."); }
      }));
      body.querySelectorAll("[data-kick]").forEach(b => b.addEventListener("click", async () => {
        try { await C().removeMember(cid, b.dataset.kick); toast("Joueur retiré de la campagne."); closeSheet(); } catch (e) { toast("Le joueur n'a pas pu être retiré."); }
      }));
    });
  }
  // MJ : ajouter un Porteur qu'il voit déjà (les siens, ceux de ses autres campagnes)
  function attachPanel(cid) {
    const c = getCamp(cid);
    if (!c || !C()?.isMJ(cid)) return;
    const mineList = Sheets.local.filter(p => !inCampOf(p, cid)).map(p => ({ p, mine: true }));
    const others = Object.values(Store.mj || {}).filter(d => d && d.p && !inCampOf(d.p, cid) && !Sheets.local.some(x => x.id === d.p.id)).map(d => ({ p: d.p, joueur: d.joueur }));
    const list = [...mineList, ...others];
    // les PJ de la Compagnie (notes du MJ) qui n'ont pas encore de fiche dans cette campagne
    const hasSheet = new Set([
      ...Object.values(Store.mj || {}).filter(d => d && d.p && inCampOf(d.p, cid)).map(d => norm(d.p.nom || "")),
      ...Sheets.local.filter(p => inCampOf(p, cid)).map(p => norm(p.nom || "")),
      ...Object.values(Sheets.table || {}).filter(t => t && inCampOf(t, cid)).map(t => norm(t.nom || ""))]);
    const sansFiche = (c.personnages || []).filter(p => p.statut === "PJ" && p.nom && !hasSheet.has(norm(p.nom)));
    openSheet(`<h3 class="st">Ajouter un Porteur à « ${esc(c.nom)} »</h3>
      <p class="muted">Vos Porteurs, et ceux de vos autres campagnes. Sa fiche reste la même dans toutes ses campagnes. Pour le Porteur d'un nouveau joueur, invitez-le : il l'ajoutera lui-même.</p>
      ${sansFiche.length ? `<h2 class="sec">PJ de la Compagnie sans fiche</h2>
      <p class="hint" style="font-size:.85rem">Créez sa fiche, libre : vous pouvez la remplir, puis le joueur invité la prend avec « Jouer ce personnage ».</p>
      <div class="list">${sansFiche.map(p => `<article class="item" style="margin:0"><div class="item-h"><h3>${esc(p.nom)}</h3><span class="row" style="gap:6px"><span class="muted" style="font-size:.85rem">${esc(p.role || "")}</span><button class="btn small" data-free-new="${esc(p.nom)}">Créer sa fiche</button></span></div></article>`).join("")}</div>
      <h2 class="sec">Porteurs existants</h2>` : ""}
      <div class="list">${list.map(x => `<article class="item" style="margin:0"><div class="item-h"><h3>${esc(x.p.nom)}</h3><span class="row" style="gap:6px"><span class="muted" style="font-size:.85rem">${esc(x.mine ? "Le vôtre" : (x.joueur || "Libre"))}${campsOf(x.p).length ? " · " + campsOf(x.p).map(id => getCamp(id)?.nom).filter(Boolean).map(esc).join(", ") : ""}</span><button class="btn small" data-add="${esc(x.p.id)}">Ajouter</button></span></div></article>`).join("") || (sansFiche.length ? `<p class="empty">Aucun autre Porteur.</p>` : `<p class="empty">Aucun Porteur à ajouter.</p>`)}</div>`, body => {
      body.querySelectorAll("[data-free-new]").forEach(b => b.addEventListener("click", async () => {
        b.disabled = true;
        try {
          await dataReady;
          const p = newCharacter(b.dataset.freeNew, "", cid);
          p.maj = new Date().toISOString();
          await C().createFree(cid, p);
          toast("Fiche créée, libre. Invitez le joueur : il la prendra avec « Jouer ce personnage »."); closeSheet(); refreshCamp();
        } catch (e) { b.disabled = false; toast("La fiche n'a pas pu être créée."); }
      }));
      body.querySelectorAll("[data-add]").forEach(b => b.addEventListener("click", async () => {
        const pid = b.dataset.add, own = Sheets.local.find(p => p.id === pid);
        b.disabled = true;
        try {
          if (own) { own.campagnes = [...new Set([...campsOf(own), cid])]; own.campagne = own.campagnes[0]; own.maj = new Date().toISOString(); saveLocal(); }
          else await C().attach(cid, pid);
          toast("Porteur ajouté à la campagne."); closeSheet(); refreshCamp();
        } catch (e) { b.disabled = false; toast("Le Porteur n'a pas pu être ajouté."); }
      }));
    });
  }
  document.addEventListener("click", e => {
    const a = e.target.closest("[data-attach-pj]");
    if (a) { e.preventDefault(); attachPanel(a.dataset.attachPj); return; }
    const b = e.target.closest("#inviteCamp");
    if (b) { e.preventDefault(); invitePanel(b.dataset.cid || campInView()); }
  });

  /* ---------- Joueur : rejoindre une campagne ---------- */
  async function joinFlow(cid, jeton) {
    let r;
    try { r = await C().join(cid, jeton); }
    catch (e) {
      openSheet(`<h3 class="st">Invitation refusée</h3><p>Ce lien d'invitation n'est plus valide. Demandez au MJ un nouveau lien.</p>`);
      return;
    }
    if (!r.camp) { openSheet(`<h3 class="st">Campagne introuvable</h3><p>Elle a peut-être été supprimée.</p>`); return; }
    if (r.mj) { go(`c-${cid}--apercu`); toast("Vous êtes le MJ de cette campagne."); return; }
    const camp = r.camp;
    const mineNow = (await takeReserved()).find(g => g.cid === cid);
    if (mineNow) { go("p-" + mineNow.id); return; }
    const mineHere = Sheets.local.filter(p => inCampOf(p, cid));
    let free = [];
    try { free = await C().freeSheets(cid); } catch (e) { }
    const taken = new Set([...free.map(f => norm(f.p?.nom || "")), ...Object.values(Sheets.table || {}).filter(t => inCampOf(t, cid)).map(t => norm(t.nom || ""))]);
    const roster = (camp.personnages || []).filter(p => p.statut === "PJ" && !taken.has(norm(p.nom)));
    const vocName = p => G.byId[p?.vocation]?.n || "";
    openSheet(`<h3 class="st">Bienvenue dans « ${esc(camp.nom)} »</h3>
      ${camp.resume ? `<p class="muted" data-noi18n>${esc(camp.resume)}</p>` : ""}
      ${mineHere.length ? `<p class="notice">Vous jouez déjà ${mineHere.map(p => `<b>${esc(p.nom)}</b>`).join(", ")} dans cette campagne.</p>` : ""}
      <h2 class="sec">Prendre un personnage</h2>
      <div class="list">${free.map(f => `<article class="item" style="margin:0"><div class="item-h"><h3>${esc(f.p?.nom || "Sans nom")}</h3><span class="row" style="gap:6px"><span class="muted" style="font-size:.85rem">${esc(vocName(f.p))}</span><button class="btn small" data-take="${esc(f.id)}">Jouer ce personnage</button></span></div></article>`).join("")}
        ${roster.map(p => `<article class="item" style="margin:0"><div class="item-h"><h3>${esc(p.nom)}</h3><span class="row" style="gap:6px"><span class="muted" style="font-size:.85rem">${esc(p.role || "")}</span><button class="btn small" data-new="${esc(p.nom)}">Jouer ce personnage</button></span></div></article>`).join("")}
        ${free.length || roster.length ? "" : `<p class="empty">Aucun personnage libre pour l'instant.</p>`}</div>
      <h2 class="sec">Ou créer un nouveau Porteur</h2>
      <div class="row"><input type="text" id="joinName" placeholder="Nom du Porteur" style="flex:1;min-width:180px"><button class="btn" id="joinNew">Créer</button></div>`, body => {
      body.querySelectorAll("[data-take]").forEach(b => b.addEventListener("click", async () => {
        b.disabled = true;
        try { await C().claim(cid, b.dataset.take, joueurNom()); toast("Ce personnage est maintenant le vôtre."); closeSheet(); go("p-" + b.dataset.take); }
        catch (e) { b.disabled = false; toast("Quelqu'un d'autre joue déjà ce personnage."); }
      }));
      const create = async nom => {
        nom = String(nom || "").trim();
        if (!nom) { toast("Donnez un nom à votre Porteur."); return; }
        await dataReady;
        const p = newCharacter(nom, "", cid);
        p.maj = new Date().toISOString();
        Sheets.local.push(p); saveLocal();
        closeSheet(); go("p-" + p.id);
        toast("Porteur créé. Choisissez sa Vocation dans la fiche.");
      };
      body.querySelectorAll("[data-new]").forEach(b => b.addEventListener("click", () => create(b.dataset.new)));
      body.querySelector("#joinNew").addEventListener("click", () => create(body.querySelector("#joinName").value));
    });
  }
})();
