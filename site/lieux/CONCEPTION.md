# Concevoir un lieu · guide pour le MJ et pour Claude

Un lieu réussi se pense comme un parcours de joueurs avant d'être un décor. On ne pose pas les objets un par un au hasard : on part de l'intention du MJ, on trace le chemin des joueurs, on prévoit les combats, les échanges et la lumière, et seulement ensuite on meuble.

L'ordre est toujours le même :

1. **Le questionnaire** : 3 à 5 questions au MJ, avant de construire quoi que ce soit.
2. **Le plan de jeu** : trajet, découvertes, espaces de combat, coins pour parler ou acheter, lumière.
3. **Les zones** : les coins d'activité (comptoir, foyer, couchage, réserve…).
4. **Les ensembles** : des groupes d'objets qui vont toujours ensemble, posés d'un coup.
5. **Les traces de vie** : une dernière passe qui rend le lieu habité.

---

## 1. Le questionnaire (avant de construire)

**Règle pour Claude : avant de construire ou de remanier une carte, posez au MJ 3 à 5 de ces questions, en une seule fois, avec des réponses proposées.** Ne posez que celles dont la réponse ne se lit pas déjà dans la demande. Si le MJ a déjà tout dit, passez directement au plan de jeu et récapitulez en une ligne ce que vous avez compris.

L'écran « ✦ Nouveau lieu » de Lieux pose les mêmes questions en boutons : la taille choisie règle la carte, la lumière règle l'heure, et toutes les réponses partent avec la description.

| # | Question | Réponses proposées | Ce que ça change |
|---|---|---|---|
| 1 | **À quoi sert ce lieu ?** | Combat · PNJ et discussion · Commerce · Exploration · Un mélange | Combat : un grand espace ouvert avec des abris. PNJ : des places assises, un comptoir, des coins tranquilles. Commerce : des étals face au passage. Exploration : des recoins, des passages cachés, des choses à fouiller. |
| 2 | **Quelle taille ?** | Une pièce ou une petite boutique (12 × 10 m) · Une maison ou une petite grotte (20 × 16 m) · Un grand bâtiment ou un donjon (32 × 24 m) · Un village, une forêt, un camp (60 × 40 m) | La taille de la carte, la largeur des passages et le nombre de zones (1 à 2 pour une pièce, 4 à 6 pour un village). |
| 3 | **Combien de rencontres ?** | Aucune · Une · Deux ou trois · Une suite de vagues | Le nombre d'espaces de combat, et des positions de départ pour chaque groupe d'ennemis. |
| 4 | **Y a-t-il un Boss ?** | Non · Oui | Une arène de Boss : la plus grande zone ouverte, une hauteur ou une estrade pour lui, un danger à exploiter et deux voies d'approche pour la Compagnie. |
| 5 | **Quelle lumière ?** | Plein jour · Pénombre (aube, soir, intérieur aux fenêtres) · Nuit ou noir (torches, foyer, cave) | D'où vient la lumière, et où sont les zones claires, sombres et noires. |

Questions de secours, si l'une des cinq est déjà répondue : *Par où arrivent les joueurs, et par où repartent-ils ?* · *Qui vit ou travaille ici, et que faisait-on juste avant leur arrivée ?* · *Faut-il un passage secret ou une issue de fuite ?*

---

## 2. Le plan de jeu (avant les meubles)

Écrivez-le en cinq lignes, puis construisez autour.

- **Le trajet.** Où les joueurs entrent et sortent, le chemin principal entre les deux, et un ou deux chemins de côté. Le chemin principal fait au moins **2 cases (4 m) de large** pour qu'un groupe passe. Un passage d'une case est un **goulet voulu** : on le place exprès, là où il crée un choix tactique.
- **Ce qu'ils voient.** Un point de repère visible dès l'entrée qui attire vers l'avant (un foyer, un autel, une tour, un grand arbre). Des coins et des murs qui cachent la pièce suivante. Une seule « grande vue » par lieu, le moment où tout s'ouvre.
- **Les espaces de combat.** Pour chaque rencontre, une zone ouverte d'au moins **6 × 6 cases (12 × 12 m)** avec :
  - des **abris répartis** des deux côtés (piliers, caisses, tables renversées, murets) pour que personne ne soit sans couverture ni toujours à couvert ;
  - une **hauteur** (estrade, escalier, galerie, rocher) ;
  - un **danger** (feu, fosse, eau profonde, braises, bord de falaise) ;
  - au moins **deux voies d'approche**, pour qu'on puisse contourner.
- **Les coins pour parler et acheter.** Comptoirs, étals, tables et bancs, **à l'écart des couloirs de combat**, pour qu'une discussion ne se tienne pas au milieu du champ de bataille.
- **La lumière.** D'où elle vient (fenêtres, torches, foyer, trous dans la voûte, lune), et où sont les zones **claires**, **sombres** et **noires**. L'ombre est là exprès : c'est là que se cachent les embuscades et que passent les joueurs discrets.

---

## 3. Les zones

Découpez l'espace en coins d'activité avant de poser un objet. Chaque objet appartient à une zone ; un objet sans zone n'a rien à faire sur la carte.

- **Une histoire en une ligne** d'abord : « une cave de contrebandiers sous une poissonnerie ». Chaque zone et chaque objet doit la servir.
- **Intérieur** : entrée, cœur (là où tout le monde se retrouve), service (cuisine, comptoir, réserve), privé (chambres, bureau), caché (trappe, cachette).
- **Village** : la place avec le puits au centre, les boutiques face à la route, les jardins et les tas de bois derrière les maisons, les ateliers bruyants (forge, scierie) en bordure, le temple sur une hauteur ou au bout de la grand-rue.
- **Nature** : un chemin qui serpente, une clairière comme cœur, des fourrés serrés sur les bords pour fermer la carte, l'eau en bas des pentes.

---

## 4. Les ensembles d'objets

On pose une petite scène entière d'un coup, pas des objets isolés. Quelques ensembles, avec les éléments de Lieux :

| Ensemble | Éléments |
|---|---|
| Comptoir de taverne | `bar_counter`, `bar_stools`, `kegs_rack`, `bottle_shelf` contre le mur derrière, `serving_hatch` vers la cuisine |
| Coin du feu | `fireplace` contre un mur, `benches`, `round_table`, `woodpile`, `antler_trophies` au-dessus |
| Cuisine | `kitchen_table`, `cauldron_hook`, `hanging_hams`, `wash_tub`, `trapdoor` vers la cave |
| Chambre d'auberge | `inn_bed`, `bed_chest` au pied, `washstand`, `wardrobe`, `shutter_window` |
| Poste de garde de prison | `guard_table`, `key_ring`, `weapon_rack`, `jailer_desk`, `brazier_irons` |
| Cellule | `cell_bars`, `cell_door`, `straw_pallet`, `slop_bucket`, `shackles`, `rat_nest` |
| Halle du jarl | `throne_dais` au fond, `high_seat_pillars` en deux rangées, `central_hearth` au milieu, `feast_table` le long, `banners` et `wall_shields` aux murs |
| Bureau du mage | `reading_desk`, `bookshelves` et `library_ladder`, `book_piles`, `scroll_rack`, `floating_candles` |
| Atelier d'alchimiste | `alchemy_bench`, `bubbling_cauldron`, `potion_shelves`, `herb_jars`, `specimen_jars` |
| Chœur de temple | `altar` sur l'axe, `pews` en rangs face à lui, `votive_candles`, `lectern`, `donation_chest` près de l'entrée |
| Campement de mine | `abandoned_camp`, `lantern_post`, `mine_cart` sur `mine_rails`, `mine_tools`, `ore_heap` |
| Crypte | `sarcophagus` sur l'axe, `wall_niches` le long des murs, `funeral_urns`, `candle_cluster`, `cobwebs` dans les coins |
| Étal de marché (extérieur) | `table`, `crate`, `barrel`, `cart` derrière, face à la `road` |
| Cour de ferme | `farmhouse`, `hay`, `cart`, `fence` autour, `barrel` près de la porte |
| Forge de village | `forge`, `barrel` (eau de trempe), `crate`, `log`, `fire` |

---

## 5. Les règles de placement

- **Les meubles vont contre les murs**, le dos au mur ; le centre d'une pièce reste dégagé, sauf pour l'objet qui en est le cœur (foyer central, table de banquet, autel).
- **Les chemins entre les portes restent libres**, au moins 2 cases de large.
- **La lumière est là où les gens se rassemblent** : foyer au coin du feu, chandelier au-dessus des tables, torche à chaque porte gardée.
- **Le désordre s'accumule dans les coins** et le long des murs (caisses, tonneaux, gravats, toiles d'araignée), jamais en plein passage.
- **Une chose qui a une fonction a un lien** : un comptoir a une réserve derrière lui, un lit a un coffre, une forge a de l'eau, une porte gardée a un poste.
- **Les objets s'alignent sur le mur ou sur la pièce** ; seuls les objets renversés, tombés ou abandonnés sont de travers.
- **Dehors**, les bâtiments font face à la route, les arbres se groupent en bosquets plutôt qu'en semis régulier, les rochers vont par deux ou trois.

---

## 6. Les traces de vie

Une dernière passe, trois à six détails, qui racontent ce qui se passait juste avant : des caisses renversées (`brawl_debris`), un feu éteint, un repas à moitié mangé, des flaques (`damp_puddles`), un tonneau ouvert, une chaise tirée, des traces de lutte, un nid de rats. Chacun doit servir l'histoire en une ligne.

---

## Avant de livrer une carte

- [ ] Les réponses du questionnaire sont respectées (usage, taille, rencontres, Boss, lumière).
- [ ] On voit le trajet de l'entrée à la sortie, au moins 2 cases de large, et chaque goulet est voulu.
- [ ] Chaque espace de combat a des abris des deux côtés, une hauteur, un danger et deux voies d'approche.
- [ ] Les coins pour parler et acheter sont hors des couloirs de combat.
- [ ] La lumière a des sources visibles et laisse des zones sombres exprès.
- [ ] Chaque objet appartient à une zone et sert l'histoire en une ligne.
- [ ] Il reste trois à six traces de vie.
