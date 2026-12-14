/* Porteurs · Firebase
   Le manuel a été écrit pour les artéfacts Claude : il demande sa base et l'usager à window.claude.use("db" | "user").
   Ce fichier fournit la même interface avec Firebase (connexion Google + Firestore), pour que le reste du code ne change pas.
     db.collection(nom).onSnapshot(suivant, erreur) · db.collection(nom).get()
     db.doc(chemin).set(données) · db.doc(chemin).delete()
     user.id() · user.me() · user.canEdit()   (canEdit : le compte est dans la liste des MJ de config.js)
   Sans configuration Firebase (config.js vide), window.claude n'est pas défini : le manuel passe en mode hors ligne, comme avant.
   window.PorteursAuth sert au bouton de connexion et aux fiches en ligne des joueurs. */
"use strict";
(() => {
  const CFG = window.PORTEURS_CONFIG || {};
  const fb = CFG.firebase || {};
  const MJ = (CFG.mj || []).map(e => String(e).trim().toLowerCase());
  const V = "10.12.2", SDK = CFG.sdk || `https://www.gstatic.com/firebasejs/${V}/`;   // sdk : autre source des modules (tests)
  const listeners = new Set();
  const Auth = window.PorteursAuth = {
    enabled: !!(fb.apiKey && fb.projectId),
    user: null,        // { uid, name, email, photo } ou null
    isMJ: false,
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    signIn: async () => { }, signOut: async () => { },
    ready: null,       // se résout quand Firebase sait si quelqu'un est connecté
    fs: null           // { db, doc, setDoc, onSnapshot } pour les fiches des joueurs
  };
  if (!Auth.enabled) { Auth.ready = Promise.resolve(null); return; }

  // Firestore refuse un tableau directement dans un tableau : ces documents-là sont gardés en texte JSON (champ __json)
  const nested = (v, inArr) => Array.isArray(v) ? (inArr || v.some(x => nested(x, true))) : (v && typeof v === "object" ? Object.values(v).some(x => nested(x, false)) : false);
  const pack = d => nested(d, false) ? { __json: JSON.stringify(d) } : d;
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
    Auth.fs = { db, doc: F.doc, setDoc: F.setDoc, getDoc: F.getDoc, onSnapshot: F.onSnapshot, collection: F.collection, pack, unpack };

    // premier état connu, puis rechargement de la page à chaque connexion ou déconnexion :
    // le manuel lit le rôle (MJ ou joueur) une seule fois, au démarrage
    let first = true;
    await new Promise(resolve => A.onAuthStateChanged(auth, u => {
      const was = Auth.user?.uid || null;
      Auth.user = u ? { uid: u.uid, name: u.displayName || "", email: (u.email || "").toLowerCase(), photo: u.photoURL || "" } : null;
      Auth.isMJ = !!(Auth.user && u.emailVerified && MJ.includes(Auth.user.email));
      listeners.forEach(fn => { try { fn(Auth.user); } catch (e) { } });
      if (first) { first = false; resolve(); }
      else if ((Auth.user?.uid || null) !== was) location.reload();
    }));

    const snapOf = s => ({
      docs: s.docs.map(d => ({ id: d.id, data: () => unpack(d.data()) })),
      metadata: { fromCache: s.metadata.fromCache }
    });
    const dbApi = {
      collection: name => ({
        onSnapshot: (next, err) => F.onSnapshot(F.collection(db, name), { includeMetadataChanges: true }, s => next(snapOf(s)), e => err && err(e)),
        get: async () => snapOf(await F.getDocs(F.collection(db, name)))
      }),
      doc: path => ({
        set: data => F.setDoc(F.doc(db, path), pack(data)).catch(e => { throw errCode(e); }),
        delete: () => F.deleteDoc(F.doc(db, path)).catch(e => { throw errCode(e); }),
        get: async () => { const d = await F.getDoc(F.doc(db, path)); return { exists: d.exists(), data: () => unpack(d.data()) }; }
      })
    };
    const userApi = {
      id: async () => Auth.user?.uid || null,
      me: async () => Auth.user ? { name: Auth.user.name, email: Auth.user.email } : null,
      canEdit: async () => Auth.isMJ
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
