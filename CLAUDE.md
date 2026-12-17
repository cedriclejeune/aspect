# Porteurs · consignes pour les agents

## Git : on pousse directement sur `main`

- **Pas de pull request, pas de branche de travail.** Commitez et poussez directement sur `main`.
- Avant de pousser : `git pull --rebase origin main`, puis réglez les conflits s'il y en a.
- Des commits petits et clairs, un message en français qui dit ce qui change pour la table.
- Terminez chaque commit par une ligne `Requested-by: Chris` ou `Requested-by: Ced` (la personne qui a demandé le travail) : le tableau de bord du Pi s'en sert pour savoir qui est derrière chaque changement.
- Si votre outil vous a quand même mis sur une branche (par exemple `claude/…`), fusionnez-la dans `main` et poussez `main` vous-même : n'ouvrez pas de pull request.

## Ce que déclenche un push sur `main`

Le workflow `.github/workflows/site.yml` reconstruit les données du manuel à partir de `rules/`, `cards/` et `tools/`, puis publie le site sur Firebase (https://porteur-534b7.web.app) avec les règles `firestore.rules`. Un push cassé se voit donc en ligne en une minute : testez avant de pousser.

## Le site

- `site/` : le manuel (Campagnes, Porteurs, Règles, Cartes) et `site/lieux/` (cartes de combat). Voir `site/README.md`.
- `site/data/`, `site/art/`, `site/symbols/`, `site/fig/` et `site/version.json` sont **générés** par `site/outils/sync.py` : ne les modifiez pas à la main.
- Base de données et sécurité : `firestore.rules`, testées par `tests/firestore/` (émulateur Firebase). Toute modification des règles doit garder ces tests verts.

## Concevoir un lieu (cartes de Lieux)

Avant de construire ou de remanier une carte, **posez au MJ 3 à 5 questions sur ses intentions** (à quoi sert le lieu, sa taille, le nombre de rencontres, un Boss ou non, la lumière), puis suivez la méthode de `site/lieux/CONCEPTION.md` : plan de jeu (trajet, espaces de combat, coins pour parler et acheter, lumière), zones, ensembles d'objets, traces de vie.
