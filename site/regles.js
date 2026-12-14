/* Porteurs · Lecture des règles écrites sur les cartes
   Les capacités limitées et les attaques d'objets se lisent dans le texte des cartes : « Frappe ensorcelée (½ FOR/C.R.) ».
   Partagé par la fiche, le lanceur de dés et le test outils/test-cartes.js : si la formulation change, le test échoue. */
"use strict";

const HALF_AB = { FOR: "STR", AGI: "DEX", INT: "INT", VOL: "WIL", STR: "STR", DEX: "DEX", WIL: "WIL" };
function usesOf(c, t) {
  const m = String(c?.text || "").match(/(\d+|½\s*(FOR|AGI|INT|VOL|STR|DEX|WIL))\s*\/\s*(C\.R\.|S\.R\.|L\.R\.)/);
  if (!m) return null;
  return { max: m[2] ? Math.max(0, Math.floor(t[HALF_AB[m[2]]] / 2)) : +m[1], court: m[3] !== "L.R." };
}
/* Nom de la capacité limitée d'une carte : « Frappe ensorcelée (½ FOR/C.R.) » → Frappe ensorcelée ; sinon le nom de la carte */
function abilityName(c) {
  const m = /(?:^|[.:]\s)([^.:()]+?)\s*\([^)]*(?:C\.R\.|L\.R\.|S\.R\.)\)/.exec(c?.text || "");
  return m && !/^(Réaction|Reaction)$/i.test(m[1].trim()) ? m[1].trim() : c?.n || "";
}
/* Attaque d'un objet : « Attaque (AGI ou VOL + 2) » → 2 ; sinon null */
function itemAttack(c) {
  const m = /Attaque \((AGI|DEX) ou (VOL|WIL) \+ ?(\d+)\)|attack \((DEX|AGI) or (WIL|VOL) \+ ?(\d+)\)/i.exec(c?.text || "");
  return m ? +(m[3] || m[6]) : null;
}
if (typeof module !== "undefined") module.exports = { usesOf, abilityName, itemAttack, HALF_AB };
