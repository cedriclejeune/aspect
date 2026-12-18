/* Porteurs · Firebase
   Le manuel a été écrit pour les artéfacts Claude : il demande sa base et l'usager à window.claude.use("db" | "user"),
   avec des collections à plat (campagnes, mj, table, carnet, entites). Ce fichier garde cette interface, mais range tout
   par campagne dans Firestore, pour que chaque campagne ait son MJ, ses membres et ses personnages :

     campagnes/{cid}                    la campagne (+ mjs : comptes MJ, invitation : jeton du lien d'invitation)
     campagnes/{cid}/membres/{uid}      les joueurs entrés par le lien d'invitation
     persos/{pid}                       les fiches complètes, une par Porteur, liées à une ou plusieurs campagnes (campagnes[]) ;
                                        uid = le seul compte qui le joue (null : libre), mjs = les MJ de ses campagnes
     campagnes/{cid}/table/{pid}        la vue publique des fiches
     campagnes/{cid}/carnet|entites     le carnet partagé
     campagnes/{cid}/prive/{id}         la zone du MJ : « histoire » (chapitres secrets), notes « Moi et le MJ »
     campagnes/{cid}/apports/{uid}      les notes qu'un joueur partage avec la table ou le MJ
     comptes/{uid}                      la liste des campagnes rejointes

   Côté manuel, rien ne change : collection("table").onSnapshot reçoit la table de toutes les campagnes visibles,
   doc("mj/pj-<id>").set(...) écrit la fiche dans la bonne campagne, etc. Les règles de sécurité sont dans firestore.rules.
   Sans configuration Firebase (config.js vide), window.claude n'est pas défini : le manuel passe en mode hors ligne. */
"use strict";
(() => {
  const CFG = window.PORTEURS_CONFIG || {};
  const fb = CFG.firebase || {};
  const V = "10.12.2", SDK = CFG.sdk || `https://www.gstatic.com/firebasejs/${V}/`;   // sdk : autre source des modules (tests)
  const listeners = new Set();
  const Auth = window.PorteursAuth = {
    enabled: !!(fb.apiKey && fb.projectId),
    user: null,           // { uid, name, email, photo } ou null
    isMJ: false,          // MJ d'au moins une campagne (mis à jour quand les campagnes arrivent)
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    signIn: async () => { }, signOut: async () => { },
    ready: null,          // se résout quand Firebase sait si quelqu'un est connecté
    camp: null            // outils des campagnes (invitation, adhésion, personnages), voir plus bas
  };
  if (!Auth.enabled) { Auth.ready = Promise.resolve(null); return; }

  /* Firestore refuse un tableau directement dans un tableau : ces documents sont gardés en texte JSON (__json),
     avec leurs champs simples recopiés à côté pour que les règles puissent les lire (mjs, uid, campagne…). */
  const nested = (v, inArr) => Array.isArray(v) ? (inArr || v.some(x => nested(x, true))) : (v && typeof v === "object" ? Object.values(v).some(x => nested(x, false)) : false);
  const simple = v => v === null || typeof v !== "object" || (Array.isArray(v) && v.every(x => x === null || typeof x !== "object"));
  const pack = d => {
    if (!nested(d, false)) return d;
    const out = { __json: JSON.stringify(d) };
    for (const [k, v] of Object.entries(d)) if (v !== undefined && simple(v)) out[k] = v;
    return out;
  };
  const unpack = d => (d && typeof d.__json === "string") ? JSON.parse(d.__json) : d;
  const errCode = e => (e && e.code === "resource-exhausted") ? Object.assign(e, { code: "quota_exceeded" }) : e;

  Auth.ready = (async () => {
    const [{ initializeApp }, A, F] = await Promise.all([
      import(SDK + "firebase-app.js"), import(SDK + "firebase-auth.js"), import(SDK + "firebase-firestore.js")
    ]);
    const app = initializeApp(fb);
    const auth = A.getAuth(app);
    const db = F.initializeFirestore(app, { ignoreUndefinedProperties: true });
    if (CFG.emulator) {   // tests locaux avec les émulateurs Firebase
      A.connectAuthEmulator(auth, CFG.emulator.auth, { disableWarnings: true });
      F.connectFirestoreEmulator(db, CFG.emulator.host || "localhost", CFG.emulator.firestore || 8080);
    }
    const provider = new A.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    Auth.signIn = () => A.signInWithPopup(auth, provider).catch(e => { if (e?.code !== "auth/popup-closed-by-user") throw e; });
    // à la déconnexion, les Porteurs quittent cet appareil (ils sont dans le compte) : la personne suivante ne les récupère pas
    Auth.signOut = () => { try { localStorage.removeItem("porteurs.fiches"); } catch (e) { } return A.signOut(auth); };

    // premier état connu, puis rechargement de la page à chaque connexion ou déconnexion
    let first = true;
    await new Promise(resolve => A.onAuthStateChanged(auth, u => {
      const was = Auth.user?.uid || null;
      Auth.user = u ? { uid: u.uid, name: u.displayName || "", email: (u.email || "").toLowerCase(), photo: u.photoURL || "" } : null;
      listeners.forEach(fn => { try { fn(Auth.user); } catch (e) { } });
      if (first) { first = false; resolve(); }
      else if ((Auth.user?.uid || null) !== was) location.reload();
    }));
    if (!Auth.user) return null;   // porte.js montre l'écran de connexion
    const ME = Auth.user.uid;

    const d = (...p) => F.doc(db, ...p);
    const c = (...p) => F.collection(db, ...p);

    /* ---------- Les campagnes visibles ---------- */
    const CAMPS = new Map();          // cid -> données de la campagne
    const MJ = new Set();             // cid dont je suis MJ
    const MEMBER = new Set();         // cid rejointes (comptes/{uid}.campagnes)
    const where = new Map();          // "table/<id>", "persos/<id>"… -> cid (pour effacer sans données)
    const subs = new Map();           // clé -> désabonnement
    let campsReady = false;

    // collections « à plat » vues par le manuel, fusionnées depuis chaque campagne
    const VC = {};
    const vcol = name => VC[name] || (VC[name] = { cbs: new Set(), parts: new Map() });
    const emit = name => {
      const v = vcol(name), docs = [];
      v.parts.forEach(m => m.forEach((data, id) => docs.push({ id, data: () => data })));
      v.cbs.forEach(cb => { try { cb({ docs, metadata: { fromCache: !campsReady } }); } catch (e) { console.error(e); } });
    };
    const setPart = (name, key, map) => { vcol(name).parts.set(key, map); emit(name); };
    const dropPart = (name, key) => { if (vcol(name).parts.delete(key)) emit(name); };

    // une campagne toute neuve n'existe pas encore sur le serveur quand on s'abonne à ses sous-collections :
    // un refus est alors réessayé quelques fois, puis abandonné
    const tries = new Map();
    const listen = (key, ref, onSnap) => {
      if (subs.has(key)) return;
      subs.set(key, F.onSnapshot(ref, s => { tries.delete(key); onSnap(s); }, e => {
        subs.delete(key);
        const n = (tries.get(key) || 0) + 1; tries.set(key, n);
        if (e?.code === "permission-denied" && n <= 5) setTimeout(() => { if (!subs.has(key)) syncCamp(key.split(":")[0]); }, 400 * n);
        else console.warn("Porteurs:", key, e?.code || e);
      }));
    };
    const unlisten = key => { const u = subs.get(key); if (u) { u(); subs.delete(key); } };
    const mapOf = (snap, col, cid, fn) => {
      const m = new Map();
      snap.docs.forEach(x => { where.set(col + "/" + x.id, cid); const v = fn ? fn(x) : [x.id, unpack(x.data())]; if (v) m.set(v[0], v[1]); });
      return m;
    };
    /* ---------- Les fiches : persos/{pid}, une fiche pour toutes ses campagnes ----------
       { p, uid (le compte qui le joue, ou null), joueur, campagnes: [cid], mjs: [uid des MJ de ces campagnes], maj } */
    const campsOf = p => Array.isArray(p?.campagnes) ? p.campagnes.filter(Boolean) : (p?.campagne ? [p.campagne] : []);
    const withCamps = (p, cids) => ({ ...p, campagnes: cids, campagne: cids[0] || "" });
    const mjsFor = (cids, keep) => [...new Set([...(keep || []), ...cids.flatMap(cid => CAMPS.get(cid)?.mjs || [])])];
    const mine = new Map();           // mes Porteurs : pid -> { p, cids, joueur, maj, mjs }
    const mineCbs = new Set();
    const emitMine = () => mineCbs.forEach(cb => { try { cb([...mine.values()]); } catch (e) { console.error(e); } });
    const seen = new Map();           // fiches des campagnes que je mène : pid -> données du document
    const tableAt = new Map();        // pid -> Set(cid) des vues publiques connues

    function syncCamp(cid) {
      const on = CAMPS.has(cid) || MEMBER.has(cid);
      const keys = ["table", "carnet", "entites"];
      if (!on) {
        [...keys, "prive", "apports", "doc"].forEach(k => unlisten(cid + ":" + k));
        keys.forEach(k => dropPart(k, cid)); dropPart("mj", cid); dropPart("apports", cid);
        dropPart("campagnes", "doc:" + cid);
        return;
      }
      if (MEMBER.has(cid) && !MJ.has(cid))
        listen(cid + ":doc", d("campagnes", cid), s => {
          if (s.exists()) { CAMPS.set(cid, unpack(s.data())); setPart("campagnes", "doc:" + cid, new Map([[cid, CAMPS.get(cid)]])); }
          else { CAMPS.delete(cid); dropPart("campagnes", "doc:" + cid); }
        });
      keys.forEach(k => listen(cid + ":" + k, c("campagnes", cid, k), s => {
        if (k === "table") { [...tableAt.values()].forEach(set => set.delete(cid)); s.docs.forEach(x => { if (!tableAt.has(x.id)) tableAt.set(x.id, new Set()); tableAt.get(x.id).add(cid); }); }
        setPart(k, cid, mapOf(s, k, cid));
      }));
      if (MJ.has(cid)) {
        unlisten(cid + ":doc"); dropPart("campagnes", "doc:" + cid);
        listen(cid + ":prive", c("campagnes", cid, "prive"), s => setPart("mj", cid, mapOf(s, "mj", cid, x => [x.id === "histoire" ? cid : x.id, unpack(x.data())])));
        listen(cid + ":apports", c("campagnes", cid, "apports"), s => setPart("apports", cid, mapOf(s, "apports", cid)));
      }
    }
    const syncAll = () => { new Set([...CAMPS.keys(), ...MEMBER, ...[...subs.keys()].map(k => k.split(":")[0])]).forEach(syncCamp); Auth.isMJ = MJ.size > 0; };

    // campagnes dont je suis MJ
    let gotMJ = false, gotMember = false;
    const settle = () => { if (gotMJ && gotMember && !campsReady) { campsReady = true; Object.keys(VC).forEach(emit); emitMine(); } };
    F.onSnapshot(F.query(c("campagnes"), F.where("mjs", "array-contains", ME)), s => {
      const m = new Map(), was = new Set(MJ);
      MJ.clear();
      s.docs.forEach(x => { const v = unpack(x.data()); MJ.add(x.id); CAMPS.set(x.id, v); m.set(x.id, v); });
      was.forEach(cid => { if (!MJ.has(cid) && !MEMBER.has(cid)) CAMPS.delete(cid); });
      gotMJ = true; setPart("campagnes", "mj", m); syncAll(); settle();
    }, e => { console.warn("Porteurs: campagnes", e?.code); gotMJ = true; settle(); });
    // campagnes rejointes
    F.onSnapshot(d("comptes", ME), s => {
      MEMBER.clear(); ((s.exists() && s.data().campagnes) || []).forEach(cid => MEMBER.add(cid));
      gotMember = true; syncAll(); settle();
    }, e => { console.warn("Porteurs: compte", e?.code); gotMember = true; settle(); });
    // mes Porteurs, toutes campagnes confondues
    F.onSnapshot(F.query(c("persos"), F.where("uid", "==", ME)), s => {
      mine.clear();
      s.docs.forEach(x => { const v = unpack(x.data()); const cids = v.campagnes || []; mine.set(x.id, { p: withCamps(v.p, cids), cids, joueur: v.joueur || "", maj: v.maj || "", mjs: v.mjs || [] }); });
      emitMine();
    }, e => console.warn("Porteurs: mes Porteurs", e?.code));
    // les fiches des campagnes que je mène (les miennes comprises)
    F.onSnapshot(F.query(c("persos"), F.where("mjs", "array-contains", ME)), s => {
      seen.clear(); const m = new Map();
      s.docs.forEach(x => {
        // uid, joueur, pour : les champs du haut font foi (prendre, libérer, réserver ne réécrivent pas toute la fiche)
        const raw = x.data(), v = { ...unpack(raw), uid: raw.uid ?? null, joueur: raw.joueur || "", pour: raw.pour || "" }; const cids = v.campagnes || [];
        seen.set(x.id, { ...v, campagnes: cids });
        m.set("pj-" + x.id, { p: withCamps(v.p, cids), joueur: v.joueur, maj: v.maj || "", uid: v.uid, pour: v.pour, campagnes: cids });
      });
      setPart("mj", "pj", m);
    }, e => console.warn("Porteurs: fiches MJ", e?.code));

    /* ---------- Chemins du manuel -> chemins Firestore ---------- */
    function target(path, data) {
      const [col, id] = path.split("/");
      if (col === "campagnes") return { ref: d("campagnes", id) };
      if (col === "mj") {
        if (id.startsWith("pj-")) return { perso: id.slice(3) };
        if (id.startsWith("note-") || id.startsWith("ent-")) {
          const cid = (data && data.campagne) || where.get("mj/" + id) || "";
          return cid ? { ref: d("campagnes", cid, "prive", id) } : null;
        }
        return { ref: d("campagnes", id, "prive", "histoire") };   // mj/<campagne> : chapitres et notes du MJ
      }
      if (col === "table") return { table: id };
      if (col === "carnet" || col === "entites") {
        const cid = (data && data.campagne) || where.get(col + "/" + id) || "";
        return cid ? { ref: d("campagnes", cid, col, id) } : null;
      }
      return null;
    }
    // vue publique d'une fiche : dans chacune de ses campagnes où je peux l'écrire ; retirée des autres
    async function writeTables(pid, proj, cids, ownerIsMe) {
      const can = cid => MJ.has(cid) || (ownerIsMe && MEMBER.has(cid));
      for (const cid of cids) if (can(cid)) await F.setDoc(d("campagnes", cid, "table", pid), pack({ ...proj, campagne: cid, campagnes: cids }));
      for (const cid of [...(tableAt.get(pid) || [])]) if (!cids.includes(cid) && can(cid)) await F.deleteDoc(d("campagnes", cid, "table", pid)).catch(() => { });
    }
    async function setPath(path, data) {
      const t = target(path, data);
      if (!t) return;
      if (t.table) {   // le manuel écrit la vue publique après la fiche : on la répartit dans les campagnes de la fiche
        const cids = campsOf(data), own = mine.has(t.table);
        return writeTables(t.table, data, cids, own).catch(e => { throw errCode(e); });
      }
      if (t.perso) {   // fiche complète écrite par le MJ : garder son joueur, ajouter les MJ de ses campagnes
        const pid = t.perso, prev = seen.get(pid) || (mine.has(pid) ? { uid: ME, mjs: mine.get(pid).mjs } : null);
        const cids = campsOf(data.p);
        const out = { p: withCamps(data.p, cids), joueur: data.joueur || "", maj: data.maj || data.p?.maj || "", campagnes: cids,
          uid: prev ? (prev.uid ?? null) : null, pour: prev?.pour || "", mjs: mjsFor(cids, prev?.mjs || [ME]) };
        return F.setDoc(d("persos", pid), pack(out)).catch(e => { throw errCode(e); });
      }
      let out = data;
      if (path.startsWith("campagnes/")) {
        const cid = path.split("/")[1], prev = CAMPS.get(cid);
        out = { ...data, mjs: prev?.mjs || data.mjs || [ME], mjNoms: prev?.mjNoms || data.mjNoms || [Auth.user.name || Auth.user.email] };
        if (prev && prev.invitation !== undefined && out.invitation === undefined) out.invitation = prev.invitation;
      }
      return F.setDoc(t.ref, pack(out)).catch(e => { throw errCode(e); });
    }
    async function delPath(path) {
      const t = target(path, null);
      if (!t) return;
      if (t.table) { for (const cid of [...(tableAt.get(t.table) || [])]) if (MJ.has(cid) || (mine.has(t.table) && MEMBER.has(cid))) await F.deleteDoc(d("campagnes", cid, "table", t.table)).catch(() => { }); return; }
      if (t.perso) return F.deleteDoc(d("persos", t.perso)).catch(e => { throw errCode(e); });
      return F.deleteDoc(t.ref).catch(e => { throw errCode(e); });
    }

    const dbApi = {
      collection: name => ({
        onSnapshot: (next, err) => {
          if (name === "fiches") { next({ docs: [], metadata: { fromCache: false } }); return () => { }; }
          const v = vcol(name); v.cbs.add(next);
          setTimeout(() => emit(name), 0);
          return () => v.cbs.delete(next);
        },
        get: async () => ({ docs: name === "fiches" ? [] : [...(vcol(name).parts.values())].flatMap(m => [...m].map(([id, data]) => ({ id, data: () => data }))) })
      }),
      doc: path => ({ set: data => setPath(path, data), delete: () => delPath(path) })
    };
    const userApi = {
      id: async () => ME,
      me: async () => ({ name: Auth.user.name, email: Auth.user.email }),
      canEdit: async () => true    // chaque campagne a son MJ : compte.js décide campagne par campagne
    };

    /* ---------- Outils des campagnes (compte.js) ---------- */
    const token = () => Array.from(crypto.getRandomValues(new Uint8Array(15)), b => (b % 36).toString(36)).join("");
    const inCamp = cid => !!cid && (MJ.has(cid) || MEMBER.has(cid));
    const proj = (p, joueur) => typeof projection === "function" ? projection(p, joueur) : { id: p.id, nom: p.nom };
    Auth.camp = {
      me: ME,
      isMJ: cid => MJ.has(cid),
      isMember: inCamp,
      data: cid => CAMPS.get(cid),
      ready: () => campsReady,
      campsOf,
      onReady(cb) { if (campsReady) cb(); else { const t = setInterval(() => { if (campsReady) { clearInterval(t); cb(); } }, 100); } },
      onMine(cb) { mineCbs.add(cb); setTimeout(() => cb([...mine.values()]), 0); return () => mineCbs.delete(cb); },
      // lien d'invitation : un nouveau jeton rend l'ancien lien inutilisable
      async invitation(cid, renew) {
        const cur = CAMPS.get(cid);
        if (cur?.invitation && !renew) return cur.invitation;
        const t = token();
        await F.updateDoc(d("campagnes", cid), { invitation: t });
        if (cur) cur.invitation = t;
        return t;
      },
      async members(cid) {
        const s = await F.getDocs(c("campagnes", cid, "membres"));
        return s.docs.map(x => x.data());
      },
      async removeMember(cid, uid) { await F.deleteDoc(d("campagnes", cid, "membres", uid)); },
      // MJ : faire d'un joueur de la campagne un autre MJ (il reste joueur), ou lui retirer ce rôle.
      // Les fiches et les lieux de la campagne recopient la liste des MJ (mjs) : on la met à jour aussi.
      async setMJ(cid, uid, on) {
        const camp = CAMPS.get(cid); if (!camp || !MJ.has(cid)) throw new Error("pas MJ");
        if (!on && uid === ME) throw new Error("soi-même");
        const mjs = on ? [...new Set([...(camp.mjs || []), uid])] : (camp.mjs || []).filter(u => u !== uid);
        await F.updateDoc(d("campagnes", cid), { mjs });
        CAMPS.set(cid, { ...camp, mjs });
        // retirer : seulement des documents qu'aucune autre de ses campagnes ne lui donne
        const keep = cids => !on && cids.some(x => x !== cid && (CAMPS.get(x)?.mjs || []).includes(uid));
        const fix = (cids, cur, owner) => on ? [...new Set([...(cur || []), uid])]
          : (keep(cids) || owner === uid) ? (cur || []) : (cur || []).filter(u => u !== uid);
        for (const [pid, v] of seen) {
          const cids = v.campagnes || []; if (!cids.includes(cid)) continue;
          await F.updateDoc(d("persos", pid), { mjs: fix(cids, v.mjs) }).catch(e => console.warn("Porteurs: MJ d'une fiche", pid, e?.code));
        }
        const ls = await F.getDocs(F.query(c("lieux"), F.where("mjs", "array-contains", ME)));
        for (const x of ls.docs) {
          const v = x.data(), cids = v.campagnes || []; if (!cids.includes(cid)) continue;
          await F.updateDoc(x.ref, { mjs: fix(cids, v.mjs, v.owner) }).catch(e => console.warn("Porteurs: MJ d'un lieu", x.id, e?.code));
        }
        return mjs;
      },
      async release(pid) { await F.updateDoc(d("persos", pid), { uid: null }); },   // MJ : libérer un personnage de son compte
      // MJ : réserver une fiche à l'adresse e-mail d'un joueur (elle devient libre ; seul ce compte peut la prendre) ; "" : plus de réservation
      async reserve(pid, email) {
        email = String(email || "").trim().toLowerCase();
        await F.updateDoc(d("persos", pid), email ? { uid: null, joueur: "", pour: email } : { pour: "" });
      },
      // MJ : ajouter à sa campagne un Porteur qu'il voit déjà, ou l'en retirer
      async attach(cid, pid) {
        const v = seen.get(pid) || (mine.has(pid) ? { ...mine.get(pid), uid: ME, campagnes: mine.get(pid).cids } : null);
        if (!v) throw new Error("introuvable");
        const cids = [...new Set([...(v.campagnes || []), cid])];
        await F.updateDoc(d("persos", pid), { campagnes: cids, mjs: mjsFor(cids, v.mjs) });
        await F.setDoc(d("campagnes", cid, "table", pid), pack({ ...proj(withCamps(v.p, cids), v.joueur), campagne: cid, campagnes: cids }));
      },
      // MJ : créer dans sa campagne une fiche libre (personne ne la joue encore) ; un joueur invité la prendra
      async createFree(cid, p) {
        if (!MJ.has(cid)) throw new Error("pas MJ");
        const cids = [cid], pp = withCamps(p, cids), maj = p.maj || new Date().toISOString();
        await F.setDoc(d("persos", p.id), pack({ p: pp, uid: null, joueur: "", maj, campagnes: cids, mjs: mjsFor(cids, [ME]) }));
        await writeTables(p.id, proj(pp, ""), cids, false);
      },
      async detach(cid, pid) {
        const v = seen.get(pid); if (!v) throw new Error("introuvable");
        const cids = (v.campagnes || []).filter(x => x !== cid);
        const gone = (CAMPS.get(cid)?.mjs || []).filter(u => !cids.some(x => (CAMPS.get(x)?.mjs || []).includes(u)));
        await F.deleteDoc(d("campagnes", cid, "table", pid)).catch(() => { });
        await F.updateDoc(d("persos", pid), { campagnes: cids, mjs: (v.mjs || []).filter(u => !gone.includes(u)) });
      },
      // joueur : entrer dans une campagne avec le jeton du lien (refusé par les règles si le jeton n'est pas le bon)
      async join(cid, jeton) {
        if (MJ.has(cid)) return { mj: true, camp: CAMPS.get(cid) };
        const ref = d("campagnes", cid, "membres", ME);
        const had = await F.getDoc(ref).catch(() => null);
        if (!had || !had.exists()) await F.setDoc(ref, { uid: ME, nom: Auth.user.name || "", email: Auth.user.email, jeton, date: new Date().toISOString() });
        await F.setDoc(d("comptes", ME), { campagnes: F.arrayUnion(cid) }, { merge: true });
        MEMBER.add(cid);
        const s = await F.getDoc(d("campagnes", cid));
        const camp = s.exists() ? unpack(s.data()) : null;
        if (camp) CAMPS.set(cid, camp);
        syncAll();
        return { camp };
      },
      async freeSheets(cid) {      // personnages libres de cette campagne
        const s = await F.getDocs(F.query(c("persos"), F.where("uid", "==", null)));
        return s.docs.map(x => ({ id: x.id, ...unpack(x.data()), pour: x.data().pour || "" })).filter(v => (v.campagnes || []).includes(cid) && (!v.pour || v.pour === Auth.user.email));
      },
      async claim(cid, pid, joueur) {   // les règles refusent si quelqu'un l'a déjà pris
        await F.updateDoc(d("persos", pid), { uid: ME, joueur: joueur || Auth.user.name || "", via: cid });
      },
      // joueur : prendre les fiches libres que le MJ m'a réservées, dans les campagnes où je suis entré ; rend [{ id, nom, cid }]
      async claimReserved(joueur) {
        if (!Auth.user?.email) return [];
        const s = await F.getDocs(F.query(c("persos"), F.where("uid", "==", null), F.where("pour", "==", Auth.user.email)));
        const got = [];
        for (const x of s.docs) {
          const v = unpack(x.data()), cid = (v.campagnes || []).find(id => MEMBER.has(id));
          if (!cid) continue;
          try { await F.updateDoc(x.ref, { uid: ME, joueur: joueur || Auth.user.name || "", via: cid, pour: "" }); got.push({ id: x.id, nom: v.p?.nom || "", cid }); }
          catch (e) { console.warn("Porteurs: fiche réservée", x.id, e?.code); }
        }
        return got;
      },
      // mes Porteurs : écrire la fiche (dans toutes ses campagnes), ou l'effacer
      async writeMine(p, joueur) {
        const prev = mine.get(p.id);
        const cids = campsOf(p).filter(inCamp);
        const pp = withCamps(p, cids);
        await F.setDoc(d("persos", p.id), pack({ p: pp, uid: ME, joueur: joueur || "", maj: p.maj || "", campagnes: cids, mjs: mjsFor(cids, []) }));
        mine.set(p.id, { p: pp, cids, joueur: joueur || "", maj: p.maj || "", mjs: mjsFor(cids, []) });
        await writeTables(p.id, proj(pp, joueur), cids, true);
        return cids;
      },
      async deleteMine(p) {
        const cids = mine.get(p.id)?.cids || [];
        for (const cid of cids) if (MEMBER.has(cid) || MJ.has(cid)) await F.deleteDoc(d("campagnes", cid, "table", p.id)).catch(() => { });
        await F.deleteDoc(d("persos", p.id));
        mine.delete(p.id);
      },
      async writeApport(cid, bundle) { await F.setDoc(d("campagnes", cid, "apports", ME), pack(bundle)); },
      onApports(cb) { const v = vcol("apports"); v.cbs.add(cb); setTimeout(() => emit("apports"), 0); return () => v.cbs.delete(cb); }
    };

    /* ---------- Lieux : la bibliothèque du MJ, les lieux d'une campagne, le combat en direct ----------
         lieux/{lid}                                  un lieu de l'outil Lieux (data : le lieu en JSON) ; owner, mjs : qui le voit et le modifie
         campagnes/{cid}/lieux/{lid}                  le lieu associé à la campagne : épingle de la carte, séance (MJ seulement)
         campagnes/{cid}/direct/combat                le combat ouvert aux joueurs : la carte vue par les joueurs (sans ce qui est caché),
                                                      pions : { id du pion -> id du Porteur } pour savoir qui bouge quoi
         campagnes/{cid}/direct/combat/pions/{iid}    la position d'un pion de Porteur, écrite par son joueur (ou par le MJ)
         campagnes/{cid}/partages/{lid}               un lieu envoyé aux joueurs (sans ce qui est caché) : les seuls lieux qu'ils peuvent ouvrir
         campagnes/{cid}/direct/combat/gestes/{id}    un geste d'un joueur (attaque, dégâts, résultat à montrer), que l'outil du MJ applique puis efface */
    const now = () => new Date().toISOString();
    const lid0 = () => "l" + Date.now().toString(36) + token().slice(0, 5);
    const combatRef = cid => d("campagnes", cid, "direct", "combat");
    // la copie d'un lieu pour les joueurs : sans les éléments cachés
    const sharedDoc = (lid, lieu) => { const v = { ...lieu, lid: undefined, items: (lieu.items || []).filter(i => !i.hidden) }; return { lid, nom: lieu.name || "", w: lieu.w || 0, h: lieu.h || 0, n: v.items.length, par: ME, maj: now(), data: JSON.stringify(v) }; };
    Auth.lieux = {
      // ma bibliothèque : les lieux que je peux modifier, sans leurs données (liste légère)
      onMine(cb) {
        return F.onSnapshot(F.query(c("lieux"), F.where("mjs", "array-contains", ME)), s => {
          cb(s.docs.map(x => { const v = x.data(); return { id: x.id, nom: v.nom || "", maj: v.maj || "", w: v.w, h: v.h, n: v.n || 0, campagnes: v.campagnes || [], owner: v.owner, fav: !!v.fav }; })
            .sort((a, b) => (b.maj || "").localeCompare(a.maj || "")));
        }, e => { console.warn("Porteurs: lieux", e?.code); cb([]); });
      },
      async get(lid) { const s = await F.getDoc(d("lieux", lid)); if (!s.exists()) return null; const v = s.data(); return { id: lid, ...v, lieu: JSON.parse(v.data || "null") }; },
      // garder un lieu dans la bibliothèque (lid absent : un nouveau) ; renvoie son id
      async save(lid, lieu) {
        const id = lid || lid0(), ref = d("lieux", id);
        const prev = lid ? await F.getDoc(ref).catch(() => null) : null, pv = prev?.exists() ? prev.data() : null;
        const cids = pv?.campagnes || [];
        await F.setDoc(ref, { owner: pv?.owner || ME, mjs: mjsFor(cids, pv?.mjs || [ME]), campagnes: cids, nom: lieu.name || "", w: lieu.w || 0, h: lieu.h || 0, n: (lieu.items || []).length, maj: now(), fav: !!pv?.fav, data: JSON.stringify(lieu) });
        // les copies envoyées aux joueurs suivent le lieu
        for (const cid of cids) if (MJ.has(cid)) {
          const sh = await F.getDoc(d("campagnes", cid, "partages", id)).catch(() => null);
          if (sh?.exists()) await F.setDoc(sh.ref, sharedDoc(id, lieu)).catch(e => console.warn("Porteurs: lieu envoyé", e?.code));
        }
        return id;
      },
      // ★ favori : les lieux que le MJ veut retrouver vite dans 📂 Charger
      async fav(lid, on) { await F.updateDoc(d("lieux", lid), { fav: !!on }); },
      async remove(lid) {
        const s = await F.getDoc(d("lieux", lid)); const cids = s.exists() ? (s.data().campagnes || []) : [];
        for (const cid of cids) if (MJ.has(cid)) await F.deleteDoc(d("campagnes", cid, "lieux", lid)).catch(() => { });
        await F.deleteDoc(d("lieux", lid));
      },
      // associer un lieu à une campagne (et à une épingle, une séance), ou l'en retirer
      async link(cid, lid, { epingle = "", epingleNom = "", seance = "" } = {}) {
        const ref = d("lieux", lid), s = await F.getDoc(ref); if (!s.exists()) throw new Error("introuvable");
        const v = s.data(), cids = [...new Set([...(v.campagnes || []), cid])];
        await F.updateDoc(ref, { campagnes: cids, mjs: mjsFor(cids, v.mjs) });
        await F.setDoc(d("campagnes", cid, "lieux", lid), { lid, nom: v.nom || "", epingle, epingleNom, seance: String(seance || ""), maj: now() });
      },
      async unlink(cid, lid) {
        await F.deleteDoc(d("campagnes", cid, "lieux", lid));
        const ref = d("lieux", lid), s = await F.getDoc(ref).catch(() => null);
        if (s?.exists()) await F.updateDoc(ref, { campagnes: (s.data().campagnes || []).filter(x => x !== cid) }).catch(() => { });
      },
      onLinked(cid, cb) {
        return F.onSnapshot(c("campagnes", cid, "lieux"), s => cb(s.docs.map(x => ({ id: x.id, ...x.data() }))), e => { console.warn("Porteurs: lieux de la campagne", e?.code); cb([]); });
      },
      /* ---- les lieux envoyés aux joueurs ---- */
      async share(cid, lid) {
        const v = await Auth.lieux.get(lid); if (!v?.lieu) throw new Error("introuvable");
        await F.setDoc(d("campagnes", cid, "partages", lid), sharedDoc(lid, v.lieu));
      },
      async unshare(cid, lid) { await F.deleteDoc(d("campagnes", cid, "partages", lid)); },
      // les lieux envoyés dans une campagne, sans leurs données : [{ id, nom, maj, n }]
      onShared(cid, cb) {
        return F.onSnapshot(c("campagnes", cid, "partages"), s => cb(s.docs.map(x => { const v = x.data(); return { id: x.id, nom: v.nom || "", maj: v.maj || "", n: v.n || 0, w: v.w, h: v.h }; })),
          e => { console.warn("Porteurs: lieux envoyés", e?.code); cb([]); });
      },
      async getShared(cid, lid) { const s = await F.getDoc(d("campagnes", cid, "partages", lid)); if (!s.exists()) return null; const v = s.data(); return { id: lid, cid, ...v, lieu: JSON.parse(v.data || "null") }; },
      // joueur seulement : membre d'au moins une campagne et MJ d'aucune ; il n'ouvre alors que ce que ses MJ lui envoient
      restricted: () => MJ.size === 0 && MEMBER.size > 0,
      /* ---- le combat en direct ---- */
      // MJ : ouvrir (ou mettre à jour) le combat ; vue = la carte sans ce qui est caché ; pions = { iid: pid }
      // depuis : quand le combat a été ouvert (l'annonce aux joueurs ne revient pas à chaque mise à jour)
      async publish(cid, lid, vue, pions, depuis) {
        await F.setDoc(combatRef(cid), { ouvert: true, lid: lid || "", nom: vue.name || "", par: ME, maj: now(), depuis: depuis || now(), pions: pions || {}, data: JSON.stringify(vue) });
      },
      async close(cid) { await F.setDoc(combatRef(cid), { ouvert: false, par: ME, maj: now(), lid: "", nom: "", pions: {}, data: "" }); },
      // tout le monde : suivre le combat d'une campagne (null : fermé)
      onCombat(cid, cb) {
        return F.onSnapshot(combatRef(cid), s => {
          const v = s.exists() ? s.data() : null;
          cb(v && v.ouvert ? { ...v, cid, lieu: JSON.parse(v.data || "null") } : null);
        }, e => { console.warn("Porteurs: combat", e?.code); cb(null); });
      },
      // les combats ouverts dans toutes mes campagnes (pour l'annonce aux joueurs) ; cb({ cid: { nom, maj, par } })
      onOpen(cb) {
        const on = new Map(), open = {}, fire = () => cb({ ...open });
        const sync = () => {
          const want = new Set([...MJ, ...MEMBER]);
          on.forEach((u, cid) => { if (!want.has(cid)) { u(); on.delete(cid); delete open[cid]; } });
          want.forEach(cid => { if (!on.has(cid)) on.set(cid, F.onSnapshot(combatRef(cid), s => {
            const v = s.exists() ? s.data() : null;
            if (v?.ouvert) open[cid] = { nom: v.nom || "", lid: v.lid || "", maj: v.maj || "", depuis: v.depuis || "", par: v.par || "", camp: CAMPS.get(cid)?.nom || "" }; else delete open[cid];
            fire();
          }, () => { delete open[cid]; fire(); })); });
          fire();
        };
        Auth.camp.onReady(sync); const t = setInterval(sync, 5000);
        return () => { clearInterval(t); on.forEach(u => u()); };
      },
      onPions(cid, cb) {
        return F.onSnapshot(c("campagnes", cid, "direct", "combat", "pions"), s => {
          const m = {}; s.docs.forEach(x => { m[x.id] = x.data(); }); cb(m, s.docChanges().map(ch => ch.doc.id));
        }, e => { console.warn("Porteurs: pions", e?.code); });
      },
      // un joueur (ou le MJ) déplace un pion de Porteur
      async move(cid, iid, pid, x, y, extra) {
        await F.setDoc(d("campagnes", cid, "direct", "combat", "pions", iid), { pid, uid: ME, x, y, t: Date.now(), ...(extra || {}) });
      },
      // un joueur envoie un geste au MJ, pour le pion de son Porteur : g est gardé en texte JSON
      async geste(cid, iid, pid, g) {
        const id = ME.slice(0, 8) + Date.now().toString(36) + token().slice(0, 4);
        await F.setDoc(d("campagnes", cid, "direct", "combat", "gestes", id), { pid: pid || "", uid: ME, iid, t: Date.now(), g: JSON.stringify(g).slice(0, 2000) });
      },
      // le MJ reçoit les gestes, dans l'ordre, une seule fois : chacun est effacé dès qu'il est lu
      onGestes(cid, cb) {
        const done = new Set();
        return F.onSnapshot(c("campagnes", cid, "direct", "combat", "gestes"), s => {
          const add = s.docChanges().filter(ch => ch.type === "added" && !done.has(ch.doc.id)).map(ch => ch.doc).sort((a, b) => (a.data().t || 0) - (b.data().t || 0));
          for (const x of add) { done.add(x.id); const v = x.data(); let g = null; try { g = JSON.parse(v.g); } catch (e) { } if (g) cb({ ...g, by: v.iid, uid: v.uid, pid: v.pid }); F.deleteDoc(x.ref).catch(() => { }); }
        }, e => { console.warn("Porteurs: gestes", e?.code); });
      },
      async clearPions(cid) {
        const s = await F.getDocs(c("campagnes", cid, "direct", "combat", "pions")).catch(() => null);
        if (s) for (const x of s.docs) await F.deleteDoc(x.ref).catch(() => { });
      },
      // mes campagnes : [{ cid, nom, mj, etapes }] (etapes : les épingles de la carte)
      camps: () => [...new Set([...MJ, ...MEMBER])].map(cid => { const v = CAMPS.get(cid) || {}; return { cid, nom: v.nom || cid, mj: MJ.has(cid), etapes: (v.carte && Array.isArray(v.carte.etapes)) ? v.carte.etapes : [] }; }),
      // mes Porteurs (pour savoir quels pions je peux bouger) : [pid]
      mine: () => [...mine.keys()],
      // les Porteurs d'une campagne vus par le MJ : [{ pid, nom, joueur }]
      roster: cid => [...seen.entries()].filter(([, v]) => (v.campagnes || []).includes(cid)).map(([pid, v]) => ({ pid, nom: v.p?.nom || pid, joueur: v.joueur || "" }))
    };

    /* ---------- Lieux ↔ fiche : PV, utilisations, Ardeur et objets consommés, écrits dans persos/{pid} ----------
       Lieux n'a qu'un résumé de la fiche : il change seulement ces champs, dans une transaction (le joueur et ses MJ le peuvent).
       watch suit la fiche : ce que le manuel ou un autre appareil y change revient sur la carte. */
    Auth.fiche = {
      async patch(pid, fn, cond) {
        const ref = d("persos", pid);
        return F.runTransaction(db, async tx => {
          const s = await tx.get(ref); if (!s.exists()) return null;
          const v = unpack(s.data()); if (!v?.p) return null;
          if (fn(v.p) === false) return v.p;
          v.p.maj = v.maj = now();
          tx.set(ref, pack(v));
          return v.p;
        }).then(p => {
          // la vue publique de la campagne (Indemne, Blessé…) suit les PV
          if (p && cond) for (const cid of campsOf(p)) if (MJ.has(cid) || (mine.has(pid) && MEMBER.has(cid))) F.updateDoc(d("campagnes", cid, "table", pid), { cond }).catch(() => { });
          return p;
        });
      },
      watch(pid, cb) { return F.onSnapshot(d("persos", pid), s => { const v = s.exists() ? unpack(s.data()) : null; if (v?.p) cb(v.p); }, e => console.warn("Porteurs: fiche", pid, e?.code)); }
    };

    return { db: dbApi, user: userApi };
  })();

  window.claude = {
    use: async name => {
      const api = await Auth.ready;
      if (!api) return null;
      if (name === "db") return api.db;
      if (name === "user") return api.user;
      return null;   // « sample » (Claude) et le reste n'existent pas hors de claude.ai
    }
  };
})();
