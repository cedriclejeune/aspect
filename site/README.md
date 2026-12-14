# Porteurs · site

Le manuel de jeu (règles, cartes, bestiaire, campagnes, fiches) et l'outil **Lieux** (cartes de combat), hébergés sur Firebase.

| Chemin | Quoi |
|---|---|
| `index.html`, `app.js`, `fiches.js`, `carnet.js`, `dice.js`, `carte.js`, `livre.js`, `regles.js`, `i18n.js`, `app.css` | Le manuel |
| `lieux/` | L'éditeur de cartes de combat (three.js) |
| `data/fr`, `data/en`, `art/`, `symbols/`, `fig/`, `version.json` | **Générés** à partir du dépôt par `outils/sync.py` : ne pas modifier à la main |
| `config.js` | Clés de l'app Web Firebase et liste des MJ |
| `porteurs-firebase.js` | Connexion Google et Firestore, derrière l'interface `window.claude.use("db" \| "user")` que le manuel utilisait dans les artéfacts Claude |
| `porte.js` | Écran de connexion : le manuel et Lieux restent cachés tant qu'on n'est pas connecté |
| `compte.js` | Bouton de compte, fiches des joueurs en ligne, réception des fiches par le MJ |

## Qui peut faire quoi

- **Il faut se connecter avec Google pour entrer** (`porte.js`). Toute personne connectée lit les règles, les cartes, les campagnes et la vue publique des fiches.
- **Un joueur connecté** garde ses Porteurs dans son compte (`joueurs/<uid>`) et les retrouve sur tous ses appareils ; le MJ les reçoit sans code.
- **Le MJ** (courriel dans `config.js` **et** dans `../firestore.rules`) crée et modifie les campagnes et voit les fiches complètes.

## Travailler en local

```
python3 site/outils/sync.py . site site/version.json   # reconstruit les données si les règles ou les cartes ont changé
cd site && python3 -m http.server 8000                  # puis http://localhost:8000
```

Avec `config.js` vide, le manuel tourne hors ligne (campagnes en lecture seule, fiches sur l'appareil).

## Publication

Chaque push sur `main` qui touche le site, les règles ou les cartes lance `.github/workflows/site.yml` : reconstruction des données, puis `firebase deploy` (site et règles Firestore).
