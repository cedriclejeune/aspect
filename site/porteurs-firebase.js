/* Porteurs · Firebase
   Le manuel a été écrit pour les artéfacts Claude : il demande sa base et l'usager à window.claude.use("db" | "user"),
   avec des collections à plat (campagnes, mj, table, carnet, entites). Ce fichier garde cette interface, mais range tout
   par campagne dans Firestore, pour que chaque campagne ait son MJ, ses membres et ses personnages :

     campagnes/{cid}                    la campagne (+ mjs : comptes MJ, invitation : jeton du lien d'invitation)
     campagnes/{cid}/membres/{uid}      les joueurs entrés par le lien d'invitation
     campagnes/{cid}/persos/{pid}       les fiches complètes ; uid = le seul compte qui joue ce personnage (null : libre)
     campagnes/{cid}/table/{pid}        la vue publique des fiches
     campagnes/{cid}/carnet|entites     le carnet partagé
     campagnes/{cid}/prive/{id}         la zone du MJ : « histoire » (chapitres secrets), notes « Moi et le MJ »
     campagnes/{cid}/apports/{uid}      les notes qu'un joueur partage avec la table ou le MJ
     comptes/{uid}                      la liste des campagnes rejointes ; comptes/{uid}/persos : Porteurs sans campagne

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
    Auth.signOut = () => A.signOut(auth);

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
    const mine = new Map();           // mes Porteurs : pid -> { p, cid, joueur, maj }
    const mineCbs = new Set();
    const emitMine = () => mineCbs.forEach(cb => { try { cb([...mine.values()]); } catch (e) { console.error(e); } });
    const forgetMine = cid => [...mine.keys()].forEach(pid => { if (mine.get(pid).cid === cid) mine.delete(pid); });

    function syncCamp(cid) {
      const on = CAMPS.has(cid) || MEMBER.has(cid);
      const keys = ["table", "carnet", "entites"];
      if (!on) {
        [...keys, "prive", "persos", "persosMoi", "apports", "doc"].forEach(k => unlisten(cid + ":" + k));
        keys.forEach(k => dropPart(k, cid)); dropPart("mj", cid); dropPart("mj", cid + ":pj"); dropPart("apports", cid);
        dropPart("campagnes", "doc:" + cid); forgetMine(cid); emitMine();
        return;
      }
      if (MEMBER.has(cid) && !MJ.has(cid))
        listen(cid + ":doc", d("campagnes", cid), s => {
          if (s.exists()) { CAMPS.set(cid, unpack(s.data())); setPart("campagnes", "doc:" + cid, new Map([[cid, CAMPS.get(cid)]])); }
          else { CAMPS.delete(cid); dropPart("campagnes", "doc:" + cid); }
        });
      keys.forEach(k => listen(cid + ":" + k, c("campagnes", cid, k), s => setPart(k, cid, mapOf(s, k, cid))));
      if (MJ.has(cid)) {
        unlisten(cid + ":persosMoi"); unlisten(cid + ":doc"); dropPart("campagnes", "doc:" + cid);
        listen(cid + ":prive", c("campagnes", cid, "prive"), s => setPart("mj", cid, mapOf(s, "mj", cid, x => [x.id === "histoire" ? cid : x.id, unpack(x.data())])));
        listen(cid + ":persos", c("campagnes", cid, "persos"), s => {
          const m = new Map();
          forgetMine(cid);
          s.docs.forEach(x => {
            const v = unpack(x.data()); where.set("persos/" + x.id, cid);
            m.set("pj-" + x.id, { p: v.p, joueur: v.joueur || "", maj: v.maj || "", uid: v.uid || null });
            if (v.uid === ME) mine.set(x.id, { p: v.p, cid, joueur: v.joueur || "", maj: v.maj || "" });
          });
          setPart("mj", cid + ":pj", m); emitMine();
        });
        listen(cid + ":apports", c("campagnes", cid, "apports"), s => setPart("apports", cid, mapOf(s, "apports", cid)));
      } else {
        listen(cid + ":persosMoi", F.query(c("campagnes", cid, "persos"), F.where("uid", "==", ME)), s => {
          forgetMine(cid);
          s.docs.forEach(x => { const v = unpack(x.data()); where.set("persos/" + x.id, cid); mine.set(x.id, { p: v.p, cid, joueur: v.joueur || "", maj: v.maj || "" }); });
          emitMine();
        });
      }
    }
    const syncAll = () => { new Set([...CAMPS.keys(), ...MEMBER, ...[...subs.keys()].map(k => k.split(":")[0])]).forEach(syncCamp); Auth.isMJ = MJ.size > 0; };

    // campagnes dont je suis MJ
    let gotMJ = false, gotMember = false;
    const settle = () => { if (gotMJ && gotMember && !campsReady) { campsReady = true; Object.keys(VC).forEach(emit); } };
    F.onSnapshot(F.query(c("campagnes"), F.where("mjs", "array-contains", ME)), s => {
      const m = new Map(), was = new Set(MJ);
      MJ.clear();
      s.docs.forEach(x => { const v = unpack(x.data()); MJ.add(x.id); CAMPS.set(x.id, v); m.set(x.id, v); });
      was.forEach(cid => { if (!MJ.has(cid) && !MEMBER.has(cid)) CAMPS.delete(cid); });
      gotMJ = true; setPart("campagnes", "mj", m); syncAll(); settle();
    }, e => { console.warn("Porteurs: campagnes", e?.code); gotMJ = true; settle(); });
    // campagnes rejointes, et Porteurs sans campagne
    F.onSnapshot(d("comptes", ME), s => {
      MEMBER.clear(); ((s.exists() && s.data().campagnes) || []).forEach(cid => MEMBER.add(cid));
      gotMember = true; syncAll(); settle();
    }, e => { console.warn("Porteurs: compte", e?.code); gotMember = true; settle(); });
    F.onSnapshot(c("comptes", ME, "persos"), s => {
      forgetMine("");
      s.docs.forEach(x => { const v = unpack(x.data()); mine.set(x.id, { p: v.p, cid: "", joueur: v.joueur || "", maj: v.maj || "" }); });
      emitMine();
    }, () => { });

    /* ---------- Chemins du manuel -> chemins Firestore ---------- */
    const persoDoc = (cid, pid) => cid ? d("campagnes", cid, "persos", pid) : d("comptes", ME, "persos", pid);
    function target(path, data) {
      const [col, id] = path.split("/");
      if (col === "campagnes") return { ref: d("campagnes", id) };
      if (col === "mj") {
        if (id.startsWith("pj-")) {
          const pid = id.slice(3), cid = (data && data.p && data.p.campagne) || where.get("persos/" + pid) || "";
          return { ref: persoDoc(cid, pid), perso: { cid, pid } };
        }
        if (id.startsWith("note-") || id.startsWith("ent-")) {
          const cid = (data && data.campagne) || where.get("mj/" + id) || "";
          return cid ? { ref: d("campagnes", cid, "prive", id) } : null;
        }
        return { ref: d("campagnes", id, "prive", "histoire") };   // mj/<campagne> : chapitres et notes du MJ
      }
      if (col === "table" || col === "carnet" || col === "entites") {
        const cid = (data && data.campagne) || where.get(col + "/" + id) || (col === "table" ? where.get("persos/" + id) : "") || "";
        return cid ? { ref: d("campagnes", cid, col, id) } : null;
      }
      return null;
    }
    async function setPath(path, data) {
      const t = target(path, data);
      if (!t) return;                               // donnée sans campagne : rien à partager
      let out = data;
      if (path.startsWith("campagnes/")) {
        const cid = path.split("/")[1], prev = CAMPS.get(cid);
        out = { ...data, mjs: prev?.mjs || data.mjs || [ME], mjNoms: prev?.mjNoms || data.mjNoms || [Auth.user.name || Auth.user.email] };
        if (prev && prev.invitation !== undefined && out.invitation === undefined) out.invitation = prev.invitation;
      }
      if (t.perso) {   // fiche complète : garder le compte qui joue ce personnage
        const prev = (vcol("mj").parts.get(t.perso.cid + ":pj") || new Map()).get("pj-" + t.perso.pid);
        const uid = prev ? prev.uid : (mine.has(t.perso.pid) ? ME : null);
        out = { p: data.p, joueur: data.joueur || "", maj: data.maj || "", campagne: t.perso.cid, uid: t.perso.cid ? (uid ?? null) : ME };
      }
      return F.setDoc(t.ref, pack(out)).catch(e => { throw errCode(e); });
    }
    async function delPath(path) {
      const t = target(path, null);
      if (!t) return;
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
    Auth.camp = {
      me: ME,
      isMJ: cid => MJ.has(cid),
      isMember: inCamp,
      data: cid => CAMPS.get(cid),
      ready: () => campsReady,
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
      async release(cid, pid) { await F.updateDoc(d("campagnes", cid, "persos", pid), { uid: null }); },   // MJ : libérer un personnage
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
      async freeSheets(cid) {      // personnages sans joueur
        const s = await F.getDocs(F.query(c("campagnes", cid, "persos"), F.where("uid", "==", null)));
        return s.docs.map(x => ({ id: x.id, ...unpack(x.data()) }));
      },
      async claim(cid, pid, joueur) {   // les règles refusent si quelqu'un l'a déjà pris
        await F.updateDoc(d("campagnes", cid, "persos", pid), { uid: ME, joueur: joueur || Auth.user.name || "" });
      },
      // mes Porteurs : écrire (fiche complète + vue publique), déplacer, effacer
      async writeMine(p, joueur, oldCid) {
        const cid = inCamp(p.campagne) ? p.campagne : "";
        if (oldCid !== undefined && oldCid !== cid) await this.deleteMine(p, oldCid).catch(() => { });
        await F.setDoc(persoDoc(cid, p.id), pack({ p, joueur: joueur || "", maj: p.maj || "", campagne: cid, uid: ME }));
        mine.set(p.id, { p, cid, joueur: joueur || "", maj: p.maj || "" });
        if (cid && typeof projection === "function") await F.setDoc(d("campagnes", cid, "table", p.id), pack(projection(p, joueur)));
        return cid;
      },
      async deleteMine(p, cid) {
        if (cid) await F.deleteDoc(d("campagnes", cid, "table", p.id)).catch(() => { });
        await F.deleteDoc(persoDoc(cid, p.id));
        mine.delete(p.id);
      },
      async writeApport(cid, bundle) { await F.setDoc(d("campagnes", cid, "apports", ME), pack(bundle)); },
      onApports(cb) { const v = vcol("apports"); v.cbs.add(cb); setTimeout(() => emit("apports"), 0); return () => v.cbs.delete(cb); }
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
