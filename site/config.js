/* Porteurs · Configuration du site hébergé
   firebase : les valeurs de l'app Web du projet Firebase (console Firebase → Paramètres du projet → Vos applications).
              Laissées vides, le manuel fonctionne hors ligne : règles et cartes lisibles, campagnes en lecture seule.
   mj       : les comptes Google qui sont MJ. Garder la même liste dans firestore.rules (fonction isMJ). */
window.PORTEURS_CONFIG = {
  firebase: {
    apiKey: "AIzaSyDqwds276KACLzcpHxnAN3e3Fj0IWyVL9w",
    authDomain: "porteur-534b7.firebaseapp.com",
    projectId: "porteur-534b7",
    appId: "1:749261505497:web:579fadfcdc67e584760fc8"
  },
  mj: [
    "christian.pige@gmail.com",
    "cedric.lej@gmail.com"
  ]
};
