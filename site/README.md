# Porteurs · site

Le manuel de jeu (règles, cartes, bestiaire, campagnes, fiches) et l'outil **Lieux** (cartes de combat), hébergés sur Firebase.

| Chemin | Quoi |
|---|---|
| `index.html`, `app.js`, `fiches.js`, `carnet.js`, `dice.js`, `carte.js`, `livre.js`, `regles.js`, `i18n.js`, `app.css` | Le manuel |
| `lieux/` | L'éditeur de cartes de combat (three.js) ; `lieux/partage.js` : bibliothèque en ligne et combat en direct ; `lieux/tours.js` : compteur de rounds du MJ (surprise, demi-tour de Boss, réactions) |
| `lieux-camp.js` | Onglet « Lieux » d'une campagne et annonce aux joueurs quand le MJ ouvre un combat |
| `data/fr`, `data/en`, `art/`, `symbols/`, `fig/`, `version.json` | **Générés** à partir du dépôt par `outils/sync.py` : ne pas modifier à la main |
| `config.js` | Clés de l'app Web Firebase et liste des MJ |
| `porteurs-firebase.js` | Connexion Google et Firestore, derrière l'interface `window.claude.use("db" \| "user")` que le manuel utilisait dans les artéfacts Claude |
| `porte.js` | Écran de connexion : le manuel et Lieux restent cachés tant qu'on n'est pas connecté |
| `compte.js` | Bouton de compte, fiches des joueurs en ligne, réception des fiches par le MJ |
| `migration.js` | « Reprendre l'ancien manuel » : importe l'export JSON de l'artéfact Claude (campagnes, fiches, carnet) |

## Qui peut faire quoi

- **Il faut se connecter avec Google pour entrer** (`porte.js`). Les règles et les cartes sont pour toute personne connectée.
- **Chaque campagne a son MJ** : la personne qui la crée (champ `mjs`). Le MJ voit et modifie tout dans sa campagne.
- **Le MJ invite** avec un lien (bouton « Inviter » dans la campagne) : `#rejoindre/<campagne>/<jeton>`. « Nouveau lien » change le jeton et rend l'ancien lien inutilisable.
- **Un joueur invité** voit la campagne, prend un personnage libre ou en crée un. **Un personnage n'appartient qu'à un seul compte** ; le MJ peut le libérer.
- Les règles sont dans `../firestore.rules`, testées par `../tests/firestore/`.

## Travailler en local

```
python3 site/outils/sync.py . site site/version.json   # reconstruit les données si les règles ou les cartes ont changé
python3 site/outils/serve.py                            # puis http://localhost:8000
```

`serve.py` sert `site/` comme `python3 -m http.server`, mais `version.json` y porte le commit Git de la copie locale : les Réglages du manuel et de Lieux (« Version en cours ») montrent ainsi ce qui tourne vraiment, en ligne comme en local.

Avec `config.js` vide, le manuel tourne hors ligne (campagnes en lecture seule, fiches sur l'appareil).

## Publication

Chaque push sur `main` qui touche le site, les règles ou les cartes lance `.github/workflows/site.yml` : reconstruction des données, puis `firebase deploy` (site et règles Firestore).
