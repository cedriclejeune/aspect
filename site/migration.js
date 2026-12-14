/* Porteurs · reprise de l'ancien manuel (l'artéfact Claude)
   Dans l'ancien manuel, le MJ clique « Exporter pour le nouveau site » : il obtient un fichier porteurs-export.json
   (campagnes, fiches complètes, vue de la table, carnet, chapitres du MJ). Ici, connecté avec Google, il clique
   « Reprendre l'ancien manuel » sur la page Campagnes et choisit ce fichier, ou colle son contenu.
   Tout passe par window.claude.use("db"), comme le reste du manuel : porteurs-firebase.js range chaque document
   dans la bonne campagne, et la personne qui importe devient MJ des campagnes créées.
   Une campagne ou une fiche déjà présente ici et plus récente que l'export n'est jamais écrasée. */
"use strict";
(() => {
  const T = (fr, en) => (typeof LANG !== "undefined" && LANG === "en") ? en : fr;
  const ORDER = ["campagnes", "mj", "table", "carnet", "entites"];
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const isExport = d => d && d.format === "porteurs-export" && d.v === 1 && d.data && typeof d.data === "object";

  // ce qui existe déjà ici, pour ne rien écraser de plus récent
  const here = (col, id) => {
    if (col === "campagnes") return window.PorteursAuth?.camp?.data(id) || null;
    if (col === "mj" && typeof Store !== "undefined") return Store.mj?.[id] || null;
    return null;
  };
  const newer = (mine, theirs) => !!(mine && mine.maj && (!theirs.maj || mine.maj > theirs.maj));

  async function run(exp, log) {
    const db = await window.claude?.use("db");
    if (!db || !window.PorteursAuth?.user) throw new Error(T("Connectez-vous avec Google d'abord.", "Sign in with Google first."));
    const D = exp.data, n = { ok: 0, kept: 0 };
    for (const col of ORDER) {
      for (const [id, doc] of Object.entries(D[col] || {})) {
        if (!doc || typeof doc !== "object") continue;
        if (newer(here(col, id), doc)) { n.kept++; log(T(`Gardé (plus récent ici) : ${col}/${id}`, `Kept (newer here): ${col}/${id}`)); continue; }
        await db.doc(`${col}/${id}`).set(doc);
        n.ok++; log(`${col}/${id}`);
        // une campagne neuve doit exister côté serveur avant qu'on y range ses fiches et son carnet
        if (col === "campagnes") for (let i = 0; i < 50 && !window.PorteursAuth.camp.isMJ(id); i++) await wait(200);
      }
    }
    return n;
  }

  function open() {
    if (typeof openSheet !== "function") return;
    openSheet(`<h3>${T("Reprendre l'ancien manuel", "Bring over the old manual")}</h3>
      <p>${T("Dans l'ancien manuel (l'artéfact Claude), cliquez « Exporter pour le nouveau site », puis choisissez ici le fichier obtenu ou collez son contenu. Vous deviendrez MJ des campagnes reprises ; les joueurs les rejoignent ensuite avec votre lien d'invitation et reprennent leur personnage.",
        "In the old manual (the Claude artifact), click “Export for the new site”, then pick the file here or paste its contents. You become GM of the campaigns brought over; players then join with your invitation link and take back their character.")}</p>
      <p><input type="file" id="migFile" accept=".json,application/json"></p>
      <textarea id="migText" rows="5" style="width:100%" placeholder="${T("…ou collez le contenu du fichier ici", "…or paste the file contents here")}"></textarea>
      <p class="row" style="gap:8px"><button class="btn" id="migGo">${T("Importer", "Import")}</button></p>
      <p id="migMsg" class="notice" hidden></p><pre id="migLog" style="max-height:30vh;overflow:auto;font-size:.8rem" hidden></pre>`);
    const msg = document.getElementById("migMsg"), lg = document.getElementById("migLog");
    const say = t => { msg.hidden = false; msg.textContent = t; };
    document.getElementById("migFile").addEventListener("change", async e => { const f = e.target.files[0]; if (f) document.getElementById("migText").value = await f.text(); });
    document.getElementById("migGo").addEventListener("click", async ev => {
      let exp; try { exp = JSON.parse(document.getElementById("migText").value); } catch (e) { exp = null; }
      if (!isExport(exp)) return say(T("Ce n'est pas un export de l'ancien manuel. Choisissez le fichier porteurs-export.json.", "This isn't an export from the old manual. Pick the porteurs-export.json file."));
      ev.target.disabled = true; lg.hidden = false; lg.textContent = "";
      try {
        const n = await run(exp, l => { lg.textContent += l + "\n"; lg.scrollTop = lg.scrollHeight; });
        say(T(`Terminé : ${n.ok} document(s) repris${n.kept ? `, ${n.kept} gardé(s) car plus récent(s) ici` : ""}. Invitez maintenant les joueurs depuis la campagne.`,
          `Done: ${n.ok} document(s) brought over${n.kept ? `, ${n.kept} kept because newer here` : ""}. Now invite the players from the campaign.`));
      } catch (e) { say(T("L'import s'est arrêté : ", "The import stopped: ") + (e.message || e.code || e)); console.error(e); }
      ev.target.disabled = false;
    });
  }

  // le bouton apparaît sur la page Campagnes, à côté de « Nouvelle campagne », pour une personne connectée
  const add = () => {
    const nc = document.getElementById("newCamp");
    if (!nc || !window.PorteursAuth?.user || document.getElementById("migOpen")) return;
    nc.insertAdjacentHTML("afterend", `<button class="camp add" id="migOpen"><span class="cicon">⇪</span><span><b>${T("Reprendre l'ancien manuel", "Bring over the old manual")}</b><small>${T("Campagnes et fiches de l'artéfact Claude", "Campaigns and sheets from the Claude artifact")}</small></span></button>`);
    document.getElementById("migOpen").addEventListener("click", open);
  };
  new MutationObserver(add).observe(document.documentElement, { childList: true, subtree: true });
  window.PorteursMigration = { run, isExport };
})();
