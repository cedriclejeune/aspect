/* Porteurs · Bearers — les jeux de dés, partagés par le lanceur du manuel (dice.js) et la table 3D de Lieux (lieux/v3.js).
   Le jeu choisi est gardé sur l'appareil dans les réglages du manuel (localStorage « porteurs.reglages », clé « des »). */
"use strict";
window.DES_JEUX = (() => {
  /* --- Jeux de dés : look, matière, son, particules --- */
  const SETS = [
    { id: "classique", n: ["Classique", "Classic"], s: ["Résine, clic net", "Resin, crisp click"], d20: ["#22313b", "#f0a95a"], d: ["#efe5cc", "#2b1d12"], m: { r: 0.38, mt: 0.04, env: 0.35 }, snd: "plastic", hit: ["#ffe7c4"], sw: "radial-gradient(circle at 35% 30%,#3a4f5c,#22313b 60%,#141d23)", ink: "#f0a95a" },
    { id: "arcane", n: ["Arcane", "Arcane"], s: ["Magiques, notes cristallines, traînée d'étoiles", "Magic, chiming notes, star trail"], d20: ["#2a1446", "#8ff3ff"], d: ["#1d1a4a", "#e0b8ff"], m: { r: 0.3, mt: 0.1, env: 0.6, glow: 1.1 }, snd: "magic", hit: ["#b48cff", "#7fe8ff", "#ffffff"], trail: ["#b48cff", "#7fe8ff", "#ff9cf0"], sw: "radial-gradient(circle at 35% 30%,#a77bff,#4a1f7a 45%,#140a26)", ink: "#8ff3ff" },
    { id: "cristal", n: ["Cristal", "Crystal"], s: ["Translucides, tintement de verre", "Translucent, glass clink"], d20: ["rgba(90,190,255,.30)", "#ffffff"], d: ["rgba(170,215,255,.30)", "#ffffff"], m: { r: 0.06, mt: 0, env: 1.8, clear: true }, snd: "glass", hit: ["#e8f6ff", "#9fd8ff"], sw: "radial-gradient(circle at 35% 30%,rgba(255,255,255,.9),rgba(120,200,255,.45) 45%,rgba(40,90,140,.35))", ink: "#ffffff" },
    { id: "metal", n: ["Métal", "Metal"], s: ["Or et acier, résonance et étincelles", "Gold and steel, ringing sparks"], d20: ["#c9973a", "#2a1a05"], d: ["#a7b0b8", "#161b20"], m: { r: 0.3, mt: 0.92, env: 1.25, engrave: true }, snd: "metal", hit: ["#ffb347", "#ffd27a", "#fff2c0"], sw: "radial-gradient(circle at 35% 30%,#fff1c4,#c9973a 40%,#5a3e10)", ink: "#2a1a05" },
    { id: "bois", n: ["Bois", "Wood"], s: ["Bois gravé, toc sourd et sciure", "Carved wood, dull knock and sawdust"], d20: ["#6b4226", "#f3dcae"], d: ["#c89a62", "#2b170a"], m: { r: 0.78, mt: 0, env: 0.2, grain: true }, snd: "wood", hit: ["#7a5a3a", "#5a4028"], sw: "repeating-radial-gradient(circle at 20% 110%,#c89a62 0 6px,#a8773f 6px 9px)", ink: "#2b170a" },
    { id: "obsidienne", n: ["Obsidienne", "Obsidian"], s: ["Pierre volcanique, braises", "Volcanic glass, embers"], d20: ["#121014", "#ff6a2b"], d: ["#1b1719", "#ffa04a"], m: { r: 0.16, mt: 0.2, env: 0.9, glow: 1.3, veins: true }, snd: "stone", hit: ["#ff6a2b", "#ffb347", "#ff3d1a"], trail: ["#ff6a2b", "#ff9a3a"], sw: "radial-gradient(circle at 35% 30%,#4a3a3a,#121014 55%),#000", ink: "#ff6a2b" }
  ];
  const choisi = () => { try { return JSON.parse(localStorage.getItem("porteurs.reglages") || "{}").des; } catch (e) { return null; } };
  const get = id => SETS.find(s => s.id === (id === undefined ? choisi() : id)) || SETS[0];
  function choisir(id) { try { const r = JSON.parse(localStorage.getItem("porteurs.reglages") || "{}"); r.des = id; localStorage.setItem("porteurs.reglages", JSON.stringify(r)); } catch (e) { } }
  // fond d'une face selon le jeu (grain du bois, nébuleuse, métal brossé…)
  function paintFace(g, S2, set, bg, seed) {
    let k = seed * 9301 + 49297; const rnd = () => (k = (k * 9301 + 49297) % 233280) / 233280;
    if (set.m.clear) g.clearRect(0, 0, S2, S2);
    g.fillStyle = bg; g.fillRect(0, 0, S2, S2);
    if (set.id === "arcane") {
      for (let i = 0; i < 4; i++) { const x = rnd() * S2, y = rnd() * S2, r = S2 * (0.25 + rnd() * 0.35), gr = g.createRadialGradient(x, y, 0, x, y, r), c = ["rgba(170,90,255,.45)", "rgba(60,200,255,.32)", "rgba(255,110,220,.28)", "rgba(90,60,255,.4)"][i]; gr.addColorStop(0, c); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, S2, S2); }
      for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(255,255,255,${0.35 + rnd() * 0.6})`; const s = rnd() < 0.15 ? 2 : 1; g.fillRect(rnd() * S2, rnd() * S2, s, s); }
    } else if (set.id === "cristal") {
      const gr = g.createLinearGradient(0, 0, S2, S2); gr.addColorStop(0, "rgba(255,255,255,.28)"); gr.addColorStop(0.45, "rgba(255,255,255,0)"); gr.addColorStop(1, "rgba(255,255,255,.08)"); g.fillStyle = gr; g.fillRect(0, 0, S2, S2);
    } else if (set.m.engrave) {
      for (let i = 0; i < 90; i++) { g.strokeStyle = rnd() < 0.5 ? `rgba(255,255,255,${0.04 + rnd() * 0.06})` : `rgba(0,0,0,${0.04 + rnd() * 0.06})`; g.lineWidth = 1; const y = rnd() * S2; g.beginPath(); g.moveTo(0, y); g.lineTo(S2, y + (rnd() - 0.5) * 4); g.stroke(); }
      const gr = g.createRadialGradient(S2 * 0.35, S2 * 0.3, 2, S2 / 2, S2 / 2, S2 * 0.75); gr.addColorStop(0, "rgba(255,255,255,.22)"); gr.addColorStop(1, "rgba(0,0,0,.25)"); g.fillStyle = gr; g.fillRect(0, 0, S2, S2);
    } else if (set.m.grain) {
      const ph = rnd() * 10, sl = (rnd() - 0.5) * 0.6;
      for (let j = -6; j < 46; j++) { g.strokeStyle = `rgba(${j % 3 ? "60,32,12" : "35,18,6"},${0.12 + rnd() * 0.2})`; g.lineWidth = 0.8 + rnd() * 2.2; g.beginPath(); for (let x = 0; x <= S2; x += 4) { const y = j * S2 / 40 + x * sl + Math.sin(x * 0.045 + ph + j * 0.6) * 3 + Math.sin(x * 0.13 + j) * 0.8; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
      if (rnd() < 0.5) { const x = rnd() * S2, y = rnd() * S2; g.strokeStyle = "rgba(40,20,8,.35)"; for (let r = 3; r < 14; r += 3) { g.beginPath(); g.ellipse(x, y, r * 1.8, r, sl, 0, Math.PI * 2); g.stroke(); } }
    } else {
      const gr = g.createRadialGradient(S2 / 2, S2 / 2, S2 * 0.05, S2 / 2, S2 / 2, S2 * 0.72); gr.addColorStop(0, "rgba(255,255,255,.10)"); gr.addColorStop(1, "rgba(0,0,0,.20)"); g.fillStyle = gr; g.fillRect(0, 0, S2, S2);
      if (set.m.veins) { g.lineWidth = 1; for (let i = 0; i < 3; i++) { g.strokeStyle = `rgba(255,${80 + rnd() * 60 | 0},30,${0.18 + rnd() * 0.2})`; g.beginPath(); let x = rnd() * S2, y = rnd() * S2; g.moveTo(x, y); for (let s = 0; s < 6; s++) { x += (rnd() - 0.5) * 40; y += (rnd() - 0.5) * 40; g.lineTo(x, y); } g.stroke(); } }
    }
  }
  // le ciel peint dont les dés métal et cristal tirent leurs reflets
  function envCanvas() {
    const ec = document.createElement("canvas"); ec.width = 512; ec.height = 256; const eg = ec.getContext("2d");
    const gr = eg.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, "#fff3dc"); gr.addColorStop(0.35, "#8a8f94"); gr.addColorStop(0.55, "#2c3438"); gr.addColorStop(1, "#0c1113"); eg.fillStyle = gr; eg.fillRect(0, 0, 512, 256);
    [[60, 30, 90, 40, "#ffffff"], [300, 20, 120, 30, "#ffe2b0"], [420, 70, 50, 60, "#e3953f"], [180, 90, 40, 20, "#cfe8ff"]].forEach(([x, y, w, h, c]) => { eg.fillStyle = c; eg.fillRect(x, y, w, h); });
    return ec;
  }
  // un jeu choisi dans un autre onglet (Lieux ou le manuel) vaut aussi ici
  window.addEventListener("storage", e => { if (e.key === "porteurs.reglages" && typeof Reglages === "object") Reglages.des = choisi(); });
  return { SETS, get, choisir, paintFace, envCanvas };
})();
