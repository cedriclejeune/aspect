/* Porteurs · Compte Google et fiches en ligne
   - Bouton de compte dans l'en-tête : connexion Google, rôle (MJ ou joueur), déconnexion.
   - Joueur connecté : ses Porteurs et ses notes partagées (pas « Moi seul ») sont gardés dans joueurs/<uid>,
     retrouvés sur tous ses appareils et vus par le MJ sans code à copier.
   - MJ connecté : chaque fiche de joueur plus récente que la sienne est importée d'elle-même (même chemin que l'import par code).
   Les codes de partage restent possibles, pour une table sans compte. */
"use strict";
(() => {
  const Auth = window.PorteursAuth;
  const btn = document.getElementById("acctBtn");
  if (!Auth || !Auth.enabled || !btn) return;

  /* ---------- Bouton et panneau du compte ---------- */
  const initial = n => (String(n || "?").trim()[0] || "?").toUpperCase();
  function paint(u) {
    btn.hidden = false;
    if (u) {
      btn.innerHTML = u.photo ? `<img src="${esc(u.photo)}" alt="" referrerpolicy="no-referrer">` : `<span>${esc(initial(u.name || u.email))}</span>`;
      btn.title = btn.ariaLabel = `${u.name || u.email}${Auth.isMJ ? " · MJ" : ""}`;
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
    openSheet(`<h3 class="st">Votre compte</h3>
      <p><b>${esc(u.name || "")}</b><br><span class="muted">${esc(u.email)}</span></p>
      <p class="notice">${Auth.isMJ
        ? "Vous êtes MJ : vous créez et modifiez les campagnes, et vous voyez les fiches complètes de tous les joueurs."
        : "Vos Porteurs sont enregistrés dans votre compte : vous les retrouvez sur tous vos appareils, et le MJ les voit sans code."}</p>
      <div class="row"><button class="btn ghost" id="acctOut">Se déconnecter</button></div>`, body => {
      body.querySelector("#acctOut").addEventListener("click", () => Auth.signOut());
    });
  }
  btn.addEventListener("click", panel);
  Auth.ready.then(() => { paint(Auth.user); }).catch(() => { btn.hidden = true; });

  /* ---------- Fiches en ligne ---------- */
  Auth.ready.then(api => {
    if (!api || !Auth.user) return;
    if (Auth.isMJ) mjWatch(); else playerSync();
  }).catch(() => { });

  function playerSync() {
    const { db, doc, setDoc, onSnapshot, pack, unpack } = Auth.fs, u = Auth.user;
    const ref = doc(db, "joueurs", u.uid);
    if (!playerName() && u.name) setPlayerName(u.name);
    let gone = new Set(), known = new Set(Sheets.local.map(p => p.id)), timer = 0, first = true;

    const push = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const share = x => x.vis !== "moi";
        setDoc(ref, pack({
          nom: playerName() || u.name || "", email: u.email, maj: new Date().toISOString(),
          persos: Sheets.local, supprimes: [...gone],
          notes: Carnet.local.notes.filter(share), ents: Carnet.local.ents.filter(share)
        })).catch(() => toast("Vos Porteurs n'ont pas pu être enregistrés en ligne. Ils restent sur cet appareil."));
      }, 800);
    };
    // chaque enregistrement local part aussi en ligne ; une fiche disparue devient une suppression à transmettre
    const localSave = saveLocal;
    saveLocal = function () {
      const ids = new Set(Sheets.local.map(p => p.id));
      known.forEach(id => { if (!ids.has(id)) gone.add(id); });
      ids.forEach(id => gone.delete(id));
      known = ids;
      const ok = localSave();
      push();
      return ok;
    };
    const carnetSave = Carnet.save.bind(Carnet);
    Carnet.save = function () { carnetSave(); push(); };

    onSnapshot(ref, snap => {
      if (snap.metadata.hasPendingWrites) return;
      const d = snap.exists() ? unpack(snap.data()) : null;
      let changed = false, needPush = first && Sheets.local.length > 0 && !d;
      if (d) {
        (d.supprimes || []).forEach(id => gone.add(id));
        const before = Sheets.local.length;
        Sheets.local = Sheets.local.filter(p => !gone.has(p.id));
        if (Sheets.local.length !== before) changed = true;
        for (const p of (d.persos || [])) {
          if (!p || !p.id || gone.has(p.id)) continue;
          const i = Sheets.local.findIndex(x => x.id === p.id);
          if (i < 0) { Sheets.local.push(p); changed = true; }
          else if ((p.maj || "") > (Sheets.local[i].maj || "")) { Sheets.local[i] = p; changed = true; }
          else if ((p.maj || "") < (Sheets.local[i].maj || "")) needPush = true;
        }
        if (Sheets.local.some(x => !(d.persos || []).some(p => p.id === x.id))) needPush = true;
        // notes partagées venues d'un autre appareil
        for (const [k, list] of [["notes", d.notes], ["ents", d.ents]]) for (const x of (list || [])) {
          if (!x?.id) continue;
          const mine = Carnet.local[k], i = mine.findIndex(y => y.id === x.id);
          if (i < 0) { mine.push(x); changed = true; }
          else if (JSON.stringify(mine[i]) !== JSON.stringify(x) && String(x.date || "") >= String(mine[i].date || "")) { mine[i] = x; changed = true; }
        }
      }
      known = new Set(Sheets.local.map(p => p.id));
      if (changed) { localSave(); carnetSave(); refreshSheets(); }
      if (needPush) push();
      first = false;
    }, () => toast("Vos Porteurs en ligne n'ont pas pu être lus. Ceux de cet appareil restent disponibles."));
  }

  /* MJ : les fiches des joueurs arrivent d'elles-mêmes */
  function mjWatch() {
    const { db, collection, onSnapshot, unpack } = Auth.fs;
    const busy = new Set();
    onSnapshot(collection(db, "joueurs"), async snap => {
      await dataReady;
      for (const d of snap.docs) {
        const b = unpack(d.data()) || {};
        if (busy.has(d.id)) continue;
        const sheets = (b.persos || []).filter(p => p?.id && (!Store.mj["pj-" + p.id] || (p.maj || "") > (Store.mj["pj-" + p.id].maj || "")));
        const seen = id => Carnet.pub.notes[id] || Carnet.pub.ents[id] || (Store.mj || {})["note-" + id] || (Store.mj || {})["ent-" + id];
        const notes = (b.notes || []).filter(x => x?.id && JSON.stringify(seen(x.id) || {}) !== JSON.stringify({ ...x, auteur: x.auteur || b.nom || "" }));
        const ents = (b.ents || []).filter(x => x?.id && JSON.stringify(seen(x.id) || {}) !== JSON.stringify({ ...x, auteur: x.auteur || b.nom || "" }));
        if (!sheets.length && !notes.length && !ents.length) continue;
        busy.add(d.id);
        try { await importBundle({ joueur: b.nom || "", sheets, notes, ents }); }
        catch (e) { }
        finally { busy.delete(d.id); }
      }
    }, () => { });
  }
})();
