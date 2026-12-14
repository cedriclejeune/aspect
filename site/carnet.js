/* Porteurs · Carnet de campagne
   Des entrées (personnages, lieux, objets, buts) et des notes avec des liens (« allié de », « cherche »…).
   Chaque note ou entrée a une visibilité choisie par son auteur :
     moi   — reste sur l'appareil de l'auteur (le MJ : dans sa zone privée) ;
     mj    — l'auteur et le MJ (mj/note-<id>, mj/ent-<id>) ;
     table — tout le monde (carnet/<id>, entites/<id>).
   Le MJ écrit directement dans la base ; un joueur écrit sur son appareil et partage par son code. */
"use strict";
const REL_KINDS = { perso: ["Personnages", "ᛗ"], lieu: ["Lieux", "ᛟ"], objet: ["Objets", "ᛉ"], but: ["Buts", "ᛏ"], autre: ["Autres", "ᚨ"] };
const RELS = ["allié de", "ami de", "rival de", "ennemi de", "famille de", "amoureux de", "se méfie de", "a une dette envers", "travaille pour", "protège", "a trahi", "connaît", "vient de", "vit à", "se trouve à", "possède", "cherche", "veut", "craint", "autre lien"];
const VIS = { moi: "Moi seul", mj: "Moi et le MJ", table: "Toute la table" };

const Carnet = {
  pub: { notes: {}, ents: {} }, local: { notes: [], ents: [] },
  load() { try { const x = JSON.parse(localStorage.getItem("porteurs.carnet") || "{}"); this.local = { notes: x.notes || [], ents: x.ents || [] }; } catch (e) { } },
  save() { try { localStorage.setItem("porteurs.carnet", JSON.stringify(this.local)); } catch (e) { toast("Cet appareil n'a pas pu garder la note."); } },
  async init() {
    this.load();
    if (!window.claude?.use) return;
    let db = null; try { db = await window.claude.use("db"); } catch (e) { }
    if (!db) return;
    db.collection("carnet").onSnapshot(snap => { const n = {}; snap.docs.forEach(d => n[d.id] = d.data()); this.pub.notes = n; refreshSheets(); }, () => { });
    db.collection("entites").onSnapshot(snap => { const n = {}; snap.docs.forEach(d => n[d.id] = d.data()); this.pub.ents = n; refreshSheets(); }, () => { });
  },
  priv(prefix) { return Sheets.dm ? Object.entries(Store.mj || {}).filter(([k]) => k.startsWith(prefix)).map(([, d]) => d).filter(Boolean) : []; },
  /* Notes et entrées visibles, sans doublon : la copie locale de l'auteur passe devant la copie partagée */
  notes(cid) { return this.merge([...Object.values(this.pub.notes), ...this.priv("note-")], this.local.notes, cid); },
  ents(cid) { return this.merge([...Object.values(this.pub.ents), ...this.priv("ent-")], this.local.ents, cid); },
  merge(shared, local, cid) {
    const out = new Map();
    shared.forEach(x => { if (x && x.id && x.campagne === cid) out.set(x.id, { ...x, src: "db" }); });
    local.forEach(x => { if (x.campagne === cid) out.set(x.id, { ...x, src: "local", partagee: out.has(x.id) }); });
    return [...out.values()].sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));
  },
  async write(kind, item) {   // kind : "note" | "ent"
    if (!Sheets.dm) {
      const list = kind === "note" ? this.local.notes : this.local.ents, i = list.findIndex(x => x.id === item.id);
      if (i >= 0) list[i] = item; else list.push(item); this.save(); return;
    }
    const pubPath = (kind === "note" ? "carnet/" : "entites/") + item.id, privPath = "mj/" + kind + "-" + item.id;
    const box = kind === "note" ? this.pub.notes : this.pub.ents;
    if (item.vis === "table") { box[item.id] = item; delete Store.mj[kind + "-" + item.id]; await dbWrite(pubPath, item); await dbWrite(privPath, null, true); }
    else { Store.mj[kind + "-" + item.id] = item; delete box[item.id]; await dbWrite(privPath, item); await dbWrite(pubPath, null, true); }
  },
  async remove(kind, item) {
    if (item.src === "local") { const k = kind === "note" ? "notes" : "ents"; this.local[k] = this.local[k].filter(x => x.id !== item.id); this.save(); return; }
    if (!Sheets.dm) return;
    delete (kind === "note" ? this.pub.notes : this.pub.ents)[item.id]; delete Store.mj[kind + "-" + item.id];
    await dbWrite((kind === "note" ? "carnet/" : "entites/") + item.id, null, true); await dbWrite("mj/" + kind + "-" + item.id, null, true);
  },
  async importFrom(b) {
    const who = b.joueur || "";
    for (const n of (b.notes || [])) if (n && n.id && n.vis !== "moi" && typeof n.texte === "string") await this.write("note", { ...n, auteur: n.auteur || who });
    for (const e of (b.ents || [])) if (e && e.id && e.vis !== "moi" && typeof e.nom === "string") await this.write("ent", { ...e, auteur: e.auteur || who });
  },
  author() { return Sheets.dm ? "MJ" : (playerName() || "Un joueur"); },

  /* ---------- Toutes les entrées d'une campagne, quelle que soit leur source ---------- */
  directory(c) {
    const out = [], pack = c.lore && PACKS[c.lore] ? PACKS[c.lore].data() : null, linked = new Set();
    allSheets().filter(s => s.p.campagne === c.id).forEach(s => out.push({ ref: "pj-" + s.p.id, kind: "perso", n: s.p.nom, sub: [G.byId[s.p.vocation]?.n, s.joueur].filter(Boolean).join(" · "), go: "p-" + s.p.id, src: "Porteur" }));
    (c.personnages || []).forEach(p => { if (p.fiche) linked.add(p.fiche); out.push({ ref: "pnj-" + p.id, kind: "perso", n: p.nom, sub: p.role || "", desc: p.notes, go: p.fiche && pack ? `c-${c.id}--fiche--${p.fiche}` : `c-${c.id}--perso`, src: p.statut === "PJ" ? "PJ" : "PNJ" }); });
    if (pack) Object.entries(pack.E).forEach(([id, e]) => { if (linked.has(id) || id === "groupe") return; out.push({ ref: "lore-" + id, kind: e.c === "lieux" ? "lieu" : e.c === "personnages" ? "perso" : "autre", n: e.n, sub: pack.CATS[e.c].n, desc: e.s, go: `c-${c.id}--fiche--${id}`, src: "Lore" }); });
    (c.objets || []).forEach(o => out.push({ ref: "obj-" + o.id, kind: "objet", n: o.nom || G.byId[o.carte]?.n || "Objet", sub: o.detenteur || "", desc: o.notes, go: `c-${c.id}--objets`, src: "Objet de la campagne" }));
    (c.quetes || []).forEach(q => out.push({ ref: "q-" + q.id, kind: "but", n: q.titre, sub: q.etat || "", desc: q.notes, go: `c-${c.id}--progression`, src: "Quête" }));
    this.ents(c.id).forEach(e => out.push({ ref: "e-" + e.id, kind: e.type || "autre", n: e.nom, sub: e.auteur || "", desc: e.desc, ent: e, src: "Carnet" }));
    return out;
  },
  relations(c, ref) {
    const out = [];
    this.notes(c.id).forEach(n => (n.liens || []).forEach(l => {
      if (n.sujet === ref && l.cible) out.push({ dir: "out", rel: l.rel, other: l.cible, note: n });
      if (l.cible === ref) out.push({ dir: "in", rel: l.rel, other: n.sujet, note: n });
    }));
    return out;
  },
  label(c, ref, dir) { const e = (dir || this.directory(c)).find(x => x.ref === ref); return e ? e.n : "?"; },

  /* ---------- Vues ---------- */
  tab(c, body, sub) {
    if (sub) return this.entry(c, body, sub, true);
    const dir = this.directory(c), notes = this.notes(c.id);
    const count = ref => notes.filter(n => n.sujet === ref).length + this.relations(c, ref).length;
    let kind = this._kind || "tout";
    body.innerHTML = `<p class="muted" style="margin:16px 0 0;font-size:.92rem">Le carnet de la Compagnie : notes et liens sur les personnages, les lieux, les objets et les buts. Chaque auteur choisit qui voit sa note.${Sheets.dm ? "" : " Vos notes partagées partent avec le code que vous envoyez au MJ."}</p>
      <div class="sticky-tools" style="top:calc(var(--hdr,57px) + var(--ctabs,52px))"><div>
        <label class="search">${SEARCH_ICO}<input id="kq" type="search" placeholder="Chercher une entrée, une note…" autocomplete="off"></label>
        <div class="chips" id="kkinds"><button class="chip" data-kk="tout" aria-pressed="${kind === "tout"}">Toutes · ${dir.length}</button>${Object.entries(REL_KINDS).map(([k, [n, r]]) => `<button class="chip" data-kk="${k}" aria-pressed="${kind === k}"><span class="rune">${r}</span>${n} · ${dir.filter(d => d.kind === k).length}</button>`).join("")}</div>
      </div></div>
      <div class="row" style="margin:12px 0"><button class="btn" id="kNote">+ Note</button><button class="btn ghost" id="kEnt">+ Entrée</button></div>
      <div class="grid" id="kgrid"></div>`;
    const draw = () => {
      const q = norm($("#kq").value.trim());
      const list = dir.filter(d => (kind === "tout" || d.kind === kind) && (!q || norm([d.n, d.sub, d.desc, ...notes.filter(n => n.sujet === d.ref).map(n => n.texte)].join(" ")).includes(q)));
      $("#kgrid").innerHTML = list.map(d => `<button class="card" data-go="c-${esc(c.id)}--carnet--${esc(d.ref)}">${d.kind === "perso" && typeof pnjImg === "function" ? (d.src === "Porteur" || d.src === "PJ" ? pjImg(d.n, 64) : pnjImg(d.n, 64)) : ""}<span class="cat"><span class="rune">${REL_KINDS[d.kind]?.[1] || "ᚨ"}</span>${esc(REL_KINDS[d.kind]?.[0] || "Autres")} · ${esc(d.src)}</span><h3>${esc(d.n)}</h3>${d.sub ? `<p>${esc(d.sub)}</p>` : ""}<span class="links">${count(d.ref)} note(s) et lien(s)</span></button>`).join("")
        || `<p class="empty">Aucune entrée ne correspond. Essayez un autre mot, ou ajoutez une entrée.</p>`;
    };
    $("#kq").addEventListener("input", draw);
    $("#kkinds").addEventListener("click", e => { const b = e.target.closest("[data-kk]"); if (!b) return; kind = this._kind = b.dataset.kk; $$("[data-kk]").forEach(x => x.setAttribute("aria-pressed", x === b)); draw(); });
    $("#kNote").addEventListener("click", () => this.noteForm(c, null, null));
    $("#kEnt").addEventListener("click", () => this.entForm(c, null));
    draw();
  },
  sheetPanel(p, box) {
    const c = getCamp(p.campagne);
    if (!c) { box.innerHTML = `<p class="notice" style="margin-top:16px">Rattachez ce Porteur à une campagne (Options) pour lui ajouter des notes et des liens.</p>`; return; }
    this.entry(c, box, "pj-" + p.id, false);
  },
  entry(c, body, ref, withBack) {
    const dir = this.directory(c), d = dir.find(x => x.ref === ref);
    if (!d) { body.innerHTML = `<p class="empty">Cette entrée n'existe plus.</p><button class="btn ghost" data-go="c-${esc(c.id)}--carnet">← Carnet</button>`; return; }
    const all = this.notes(c.id), notes = all.filter(n => n.sujet === ref), cited = all.filter(n => n.sujet !== ref && (n.liens || []).some(l => l.cible === ref)), rels = this.relations(c, ref);
    const nb = new Map(); rels.forEach(r => { const k = r.other; if (!nb.has(k)) nb.set(k, []); nb.get(k).push((r.dir === "out" ? "→ " : "← ") + r.rel); });
    const canEditEnt = d.ent && (d.ent.src === "local" || Sheets.dm);
    body.innerHTML = `<div class="fiche" style="padding-top:${withBack ? 12 : 4}px">
      ${withBack ? `<button class="back" data-go="c-${esc(c.id)}--carnet">← Carnet</button>
      <div class="fiche-head">${d.kind === "perso" && typeof persoArt === "function" && persoArt(d.n, d.src === "Porteur" || d.src === "PJ") ? `<img src="${persoArt(d.n, d.src === "Porteur" || d.src === "PJ")}" alt="" style="width:120px;border-radius:10px;background:#fff;flex:none">` : `<div class="big-rune" aria-hidden="true">${REL_KINDS[d.kind]?.[1] || "ᚨ"}</div>`}<div><div class="cat">${esc(REL_KINDS[d.kind]?.[0] || "")} · ${esc(d.src)}</div><h2>${esc(d.n)}</h2>${d.sub ? `<span class="muted">${esc(d.sub)}</span>` : ""}</div></div>` : ""}
      ${d.desc && withBack ? `<p class="lede" data-noi18n style="margin:12px 0 8px">${esc(d.desc)}</p>` : ""}
      ${d.ent ? `<div class="row" style="gap:6px;margin:6px 0">${visPill(d.ent)}${canEditEnt ? `<button class="icon-btn" id="kEdit">Modifier l'entrée</button>` : ""}</div>` : ""}
      ${withBack && d.go ? `<div class="row" style="margin:8px 0"><button class="btn ghost small" data-go="${esc(d.go)}">Ouvrir : ${esc(d.src)}</button></div>` : ""}
      <h4>Liens · ${rels.length}</h4>
      ${nb.size ? this.graph(c, d, [...nb.entries()], dir) : ""}
      <div class="rels">${rels.map(r => `<button class="rel" data-go="c-${esc(c.id)}--carnet--${esc(r.other)}"><small>${r.dir === "out" ? "→ " : "← "}${esc(r.rel)}</small><span>${esc(this.label(c, r.other, dir))}</span></button>`).join("") || `<p class="empty" style="padding:4px 0">Aucun lien. Ajoutez-en un avec une note.</p>`}</div>
      <h4>Notes · ${notes.length}</h4>
      <div class="list">${notes.map(n => this.noteCard(c, n, dir)).join("") || `<p class="empty" style="padding:4px 0">Aucune note.</p>`}</div>
      ${cited.length ? `<h4>Mentionné dans · ${cited.length}</h4><div class="list">${cited.map(n => this.noteCard(c, n, dir, true)).join("")}</div>` : ""}
      <div class="row" style="margin-top:12px"><button class="btn" id="kAdd">+ Note sur ${esc(d.n)}</button></div></div>`;
    $("#kAdd", body).addEventListener("click", () => this.noteForm(c, null, ref));
    $("#kEdit", body)?.addEventListener("click", () => this.entForm(c, d.ent));
    body.addEventListener("click", e => {
      const ed = e.target.closest("[data-nedit]"); if (ed) { const n = this.notes(c.id).find(x => x.id === ed.dataset.nedit); if (n) this.noteForm(c, n, n.sujet); }
    });
  },
  noteCard(c, n, dir, showSubject) {
    const mine = n.src === "local" || Sheets.dm;
    return `<article class="item"><div class="item-h"><span class="muted" style="font-size:.85rem">${showSubject ? `<a href="#c-${esc(c.id)}--carnet--${esc(n.sujet)}" style="color:var(--parchemin)">${esc(this.label(c, n.sujet, dir))}</a> · ` : ""}${esc(n.auteur || "")}${n.date ? " · " + esc(n.date.slice(0, 10)) : ""}</span><span class="row" style="gap:6px">${visPill(n)}${n.src === "local" && n.vis !== "moi" && !Sheets.dm ? `<span class="pill">${n.partagee ? "Partagée" : "À envoyer au MJ"}</span>` : ""}${mine ? `<button class="icon-btn" data-nedit="${esc(n.id)}">Modifier</button>` : ""}</span></div>
      ${n.texte ? `<p data-noi18n>${esc(n.texte)}</p>` : ""}
      ${(n.liens || []).length ? `<div class="mini-cards">${n.liens.map(l => `<button data-go="c-${esc(c.id)}--carnet--${esc(l.cible)}">${esc(l.rel)} · ${esc(this.label(c, l.cible, dir))}</button>`).join("")}</div>` : ""}</article>`;
  },
  graph(c, d, nbs, dir) {
    const W = 440, H = 360, cx = W / 2, cy = H / 2, R = nbs.length > 8 ? 135 : 120;
    let s = `<svg class="constel" data-noi18n viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(d.n)}">`;
    const pos = nbs.map((x, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / nbs.length; return [cx + R * Math.cos(a), cy + R * Math.sin(a), a]; });
    pos.forEach(([x, y]) => s += `<line class="edge" x1="${cx}" y1="${cy}" x2="${x}" y2="${y}"/>`);
    nbs.forEach(([ref, rels], i) => {
      const [x, y, a] = pos[i], co = Math.cos(a), mid = Math.abs(co) < .3, e = dir.find(z => z.ref === ref);
      const tx = x + (mid ? 0 : co > 0 ? 16 : -16), ty = y + (mid ? (Math.sin(a) > 0 ? 28 : -24) : 0), anchor = mid ? "middle" : co > 0 ? "start" : "end";
      s += `<g class="node" data-go="c-${esc(c.id)}--carnet--${esc(ref)}" tabindex="0" role="link" aria-label="${esc(e?.n || "?")}"><circle cx="${x}" cy="${y}" r="11"/><text class="r" x="${x}" y="${y + 4.5}" text-anchor="middle">${REL_KINDS[e?.kind]?.[1] || "ᚨ"}</text>
        <text x="${tx}" y="${ty}" text-anchor="${anchor}">${esc((e?.n || "?").replace(/^(Les |La |L')/, ""))}</text><text x="${tx}" y="${ty + 15}" text-anchor="${anchor}" style="font-size:11px;fill:var(--braise)">${esc(rels[0])}${rels.length > 1 ? " +" + (rels.length - 1) : ""}</text></g>`;
    });
    return s + `<g class="node center"><circle cx="${cx}" cy="${cy}" r="30"/><text class="r" x="${cx}" y="${cy + 6}" text-anchor="middle" style="font-size:20px">${REL_KINDS[d.kind]?.[1] || "ᚨ"}</text></g></svg>`;
  },
  visOpts() { return Object.entries(VIS).map(([k, n]) => [k, n + (k !== "moi" && !Sheets.dm ? " (partagée par votre code)" : "")]); },
  noteForm(c, n, sujet) {
    const dir = this.directory(c), isNew = !n;
    const v = n ? clone(n) : { id: uid("n"), campagne: c.id, sujet: sujet || dir[0]?.ref || "", texte: "", liens: [], vis: "table" };
    const opts = dir.map(d => `<option value="${esc(d.ref)}">${esc(d.n)} · ${esc(REL_KINDS[d.kind]?.[0] || "")}</option>`).join("");
    const linkRow = (l, i) => `<div class="ln"><select data-lrel="${i}" aria-label="Lien">${RELS.map(r => `<option${r === l.rel ? " selected" : ""}>${esc(r)}</option>`).join("")}</select><select data-lcib="${i}" aria-label="Avec">${opts.replace(`value="${esc(l.cible)}"`, `value="${esc(l.cible)}" selected`)}</select><button type="button" class="icon-btn" data-ldel="${i}" aria-label="Retirer">×</button></div>`;
    openSheet(`<h3 class="st">${isNew ? "Nouvelle note" : "Modifier la note"}</h3><form class="form" id="nForm">
      <label class="field"><span>Sur</span><select id="nSujet">${opts.replace(`value="${esc(v.sujet)}"`, `value="${esc(v.sujet)}" selected`)}</select></label>
      <label class="field"><span>Note</span><textarea id="nTexte">${esc(v.texte)}</textarea></label>
      <div class="field"><span>Liens</span><div class="lines klinks" id="nLinks">${v.liens.map(linkRow).join("")}</div><button type="button" class="btn ghost small" id="nAddLink" style="justify-self:start">+ Lien</button><span class="hint">Par exemple : rival de · Hrafnkel, cherche · la tour d'Ommerath.</span></div>
      <label class="field"><span>Visible par</span><select id="nVis">${this.visOpts().map(([k, l]) => `<option value="${k}"${k === v.vis ? " selected" : ""}>${esc(l)}</option>`).join("")}</select></label>
      <p class="notice" id="nErr" hidden></p>
      <div class="row"><button class="btn" type="submit">Enregistrer</button><button class="btn ghost" type="button" data-close-sheet>Annuler</button>${!isNew ? `<button class="btn danger" type="button" id="nDel" style="margin-left:auto">Supprimer</button>` : ""}</div></form>`, body => {
      const read = () => { v.liens = $$("[data-lrel]", body).map((s, i) => ({ rel: s.value, cible: $(`[data-lcib="${i}"]`, body).value })); };
      body.addEventListener("click", e => {
        if (e.target.id === "nAddLink") { read(); v.liens.push({ rel: RELS[0], cible: dir.find(d => d.ref !== $("#nSujet", body).value)?.ref || "" }); $("#nLinks", body).innerHTML = v.liens.map(linkRow).join(""); }
        const d = e.target.closest("[data-ldel]"); if (d) { read(); v.liens.splice(+d.dataset.ldel, 1); $("#nLinks", body).innerHTML = v.liens.map(linkRow).join(""); }
        if (e.target.id === "nDel") confirmDelete(async () => { await this.remove("note", n); refreshCamp(); refreshSheets(); });
      });
      $("#nForm", body).addEventListener("submit", async e => {
        e.preventDefault(); read();
        v.sujet = $("#nSujet", body).value; v.texte = $("#nTexte", body).value.trim(); v.vis = $("#nVis", body).value;
        v.liens = v.liens.filter(l => l.cible && l.cible !== v.sujet);
        if (!v.texte && !v.liens.length) { const er = $("#nErr", body); er.hidden = false; er.textContent = "Écrivez une note ou ajoutez au moins un lien."; return; }
        v.auteur = n?.auteur || this.author(); v.date = new Date().toISOString();
        delete v.src; delete v.partagee;
        try { await this.write("note", v); closeSheet(); refreshCamp(); refreshSheets(); toast(Sheets.dm || v.vis === "moi" ? "Note enregistrée." : "Note enregistrée sur cet appareil. Elle partira avec votre prochain code."); } catch (er) { }
      });
    });
  },
  entForm(c, e) {
    const isNew = !e;
    openForm({
      title: isNew ? "Nouvelle entrée" : "Modifier l'entrée",
      values: e ? { nom: e.nom, type: e.type, desc: e.desc, vis: e.vis } : { type: "lieu", vis: "table" },
      fields: [
        { k: "nom", label: "Nom", req: true },
        { k: "type", label: "Genre", type: "select", opts: Object.entries(REL_KINDS).map(([k, [n]]) => [k, n]) },
        { k: "desc", label: "Description", type: "textarea" },
        { k: "vis", label: "Visible par", type: "select", opts: this.visOpts() }
      ],
      onSave: async v => {
        const item = { ...(e ? { id: e.id, auteur: e.auteur } : { id: uid("e"), auteur: this.author() }), campagne: c.id, nom: v.nom, type: v.type, desc: v.desc, vis: v.vis, date: new Date().toISOString() };
        await this.write("ent", item);
        if (isNew) setTimeout(() => go(`c-${c.id}--carnet--e-${item.id}`), 0);
      },
      onDelete: isNew ? null : async () => { await this.remove("ent", e); go(`c-${c.id}--carnet`); }
    });
  }
};
const visPill = x => `<span class="pill ${x.vis === "table" ? "done" : x.vis === "mj" ? "on" : "secret"}">${VIS[x.vis] || ""}</span>`;
