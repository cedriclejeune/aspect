/* Lore de l'Archipel : première partie de la campagne. */
(function(){
const CATS = {
  lieux:{n:"Lieux", r:"ᛟ"},            // othala : la terre héritée
  peuples:{n:"Peuples", r:"ᛗ"},        // mannaz : l'humanité
  personnages:{n:"Personnages", r:"ᚹ"},
  magie:{n:"Magie", r:"ᚲ"},            // kenaz : la torche, le savoir
  pouvoir:{n:"Pouvoir", r:"ᛏ"},        // tiwaz : la loi, le serment
  croyances:{n:"Dieux & créatures", r:"ᚦ"}, // thurisaz : les géants
  temps:{n:"Coutumes", r:"ᛃ"},         // jera : l'année, les saisons
  groupe:{n:"Votre groupe", r:"ᚱ"}     // raidho : le voyage
};

/* ===== Fiches ===== */
const E = {
  archipel:{n:"L'Archipel", c:"lieux", s:"Une mer grise semée d'îles, de Vélmar jusqu'aux récifs de l'Ouest. Autrefois appelée l'Ordhaf, la Mer des Mots.",
    f:["Nommé l'Ordhaf, « la Mer des Mots », aux jours anciens ; nul ne se souvient de l'origine de ce nom.","Les grandes îles portent des villes de pierre ; les petites, un village de pêcheurs, quelques moutons et une pierre levée.","Plus à l'ouest, certaines îles n'ont pas de nom.","Hiver long (la glace ferme les passes des mois durant), été bref et clair : saison des voyages et des foires.","Aucun roi ne l'a jamais gouverné."]},
  skarnholm:{n:"Skarnholm", c:"lieux", s:"L'île du Jarl Hrafnkel le Gris, avec son grand hall et sa rade abritée. C'est là que commence votre histoire.",
    f:["Île de taille moyenne : une journée de marche pour la traverser.","Au sud, une vallée fertile (orge) ; au centre, des collines de pins ; au nord, des falaises noires et des oiseaux de mer.","Environ 1 500 habitants : un tiers dans le bourg autour du grand hall, le reste dans les fermes et une demi-douzaine de hameaux de pêcheurs.","Sa fête de la Nuit d'Hiver est connue dans tout l'Est."]},
  hvalvik:{n:"Hvalvík", c:"lieux", s:"Trois îlots de baleiniers au nord de Skarnholm, peuplés de gens durs et fiers de leur indépendance.",
    f:["Situés au nord de Skarnholm.","Gens durs à la tâche, fiers de leur indépendance.","Ont déjà refusé de payer l'impôt au Jarl."]},
  velmar:{n:"Vélmar", c:"lieux", s:"Le large port de l'Est et la plus grande des villes libres, gouvernée par le Conseil des Neuf Bourses.",
    f:["Gouvernée par un conseil de marchands : le Conseil des Neuf Bourses.","Le plus grand marché de l'Archipel.","Abrite le Collège des Lettres, qui forme les mages depuis plusieurs siècles.","Marque la limite est de l'Archipel."]},
  college:{n:"Collège des Lettres", c:"magie", s:"L'école de Vélmar où l'on forme les mages depuis plusieurs siècles.",
    f:["Situé à Vélmar.","On y apprend la magie dans les livres, signe après signe."]},
  trollsker:{n:"Trollsker", c:"lieux", s:"Une chaîne d'îles sauvages entre Vélmar et l'Ouest, que les marins évitent en hiver.",
    f:["Entre Vélmar et l'Ouest.","Peu de gens y vivent, personne n'y reste longtemps.","Les marins évitent d'y aborder en hiver."]},
  ommerath:{n:"Ommerath", c:"lieux", s:"Une tour noire dressée sur un récif, plus ancienne que tous les peuples, couverte de runes que personne ne sait lire.",
    f:["Plus ancienne que tous les peuples ; on ignore qui l'a bâtie.","Ses murs sont couverts de runes illisibles."]},
  "mer-muette":{n:"La Mer Muette", c:"lieux", s:"Les eaux à l'ouest des dernières îles. Le pays des dragons, selon les vieux chants.",
    f:["S'étend à l'ouest des dernières îles.","Les cartes s'arrêtent à son bord.","Pays des dragons selon les vieux chants."]},
  humains:{n:"Les humains", c:"peuples", s:"L'un des trois peuples nés dans l'Archipel. Ils habitent la plupart des îles et mènent presque toutes les flottes.",
    f:["Nés dans l'Archipel.","Habitent la plupart des îles.","Mènent presque toutes les flottes."]},
  nains:{n:"Les nains", c:"peuples", s:"Peuple des îles de roche noire, creuseurs de halls profonds et marchands de fer.",
    f:["Nés dans l'Archipel.","Vivent dans les îles de roche noire, où ils ont creusé des halls profonds.","Descendent à la mer pour vendre leur fer."]},
  elfes:{n:"Les elfes du Nord", c:"peuples", s:"Peuple des forêts de pins des grandes îles. Ils vieillissent lentement, parlent peu, et leurs chants gardent la mémoire des âges anciens.",
    f:["Nés dans l'Archipel ; vivent dans les forêts de pins des grandes îles.","Vieillissent lentement et parlent peu.","Une délégation est venue à la Nuit d'Hiver de Skarnholm, ce qui n'était pas arrivé depuis longtemps.","Leur navire : proue en tête de cerf, voiles couleur de pins sous la neige.","Ils portent des manteaux gris-vert."]},
  etrangers:{n:"Les étrangers", c:"peuples", s:"Les peuples venus par la mer, du continent ou des terres du Sud. La plupart vivent dans les villes.",
    f:["Venus du continent ou des terres du Sud.","Vivent surtout dans les villes, où l'on juge un homme à son commerce plus qu'à sa naissance.","Sur les petites îles, on les accueille poliment et on les regarde longtemps."]},
  hrafnkel:{n:"Hrafnkel le Gris", c:"personnages", s:"Jarl de Skarnholm, juste et prudent, issu d'une lignée qui règne sur l'île depuis longtemps.",
    f:["Jarl de Skarnholm.","Réputé juste et prudent.","Sa lignée règne sur l'île depuis longtemps.","Donne la fête de la Nuit d'Hiver dans son grand hall."]},
  ulfar:{n:"Ulfar le skalde", c:"personnages", s:"Le skalde de Skarnholm. Quand il chante, la fumée du hall prend la forme de ce qu'il raconte.",
    f:["Chante les vieilles sagas près du foyer.","La fumée du hall forme des images : un navire, un loup sous la lune, un héros qui lève son épée.","C'est lui qui raconte l'introduction de cette histoire."]},
  aelweth:{n:"Aelweth", c:"personnages", s:"Doyenne de la délégation des elfes du Nord, aux cheveux blancs comme le givre et aux yeux très jeunes.",
    f:["Doyenne de la délégation elfe venue à Skarnholm.","Cheveux blancs comme le givre, yeux très jeunes.","Assise à la table d'honneur du Jarl."]},
  runes:{n:"Les runes", c:"magie", s:"La forme que prend la magie ancienne de l'Archipel, plus ancienne que les dieux. Gravées dans la pierre, ou ancrées dans les êtres vivants.",
    f:["Gravées sur les pierres levées et les murs des tertres, usées par le vent.","D'autres sont ancrées dans les êtres vivants, souvent à leur insu : le forgeron au marteau juste, la guerrière qui se relève, la vieille qui comprend les loups.","À la mort, la rune se détache comme une feuille ; le plus souvent, elle se perd.","Peuvent être enfermées dans une pierre runique.","Cette magie attend sous les tertres, patiente comme l'eau au fond d'un puits."]},
  porteurs:{n:"Les Porteurs", c:"magie", s:"Ceux en qui aucune rune ne s'ancre : ils recueillent les runes des morts, les gravent, les retirent et grandissent par ce qu'ils trouvent.",
    f:["Aucune rune ne s'ancre en eux.","Ils peuvent graver une rune, la retirer, l'enfermer dans une pierre runique et la regraver plus tard.","Surnommés « pilleurs de morts » ; beaucoup de villages leur ferment leur porte.","Pourtant, on se tourne vers eux (et on les paie bien) face aux monstres ou quand un Jarl rassemble ses navires."]},
  mages:{n:"Les mages des villes", c:"magie", s:"Des érudits qui déchiffrent la magie dans les livres, signe après signe. Ils méprisent les Porteurs en public mais leur achètent des runes en secret.",
    f:["Étudient dans leurs tours, sur de vieux livres, pendant de longues années.","Regardent les Porteurs de haut devant le monde.","Leur achètent des runes en secret.","Formés au Collège des Lettres de Vélmar."]},
  jarls:{n:"Les Jarls", c:"pouvoir", s:"Seigneurs d'une île ou d'un petit groupe d'îles. Leur pouvoir repose sur leurs navires, leurs guerriers et leur parole.",
    f:["Chacun règne sur une île ou un petit groupe d'îles.","Pouvoir : les navires, les guerriers qui mangent à leur table, la parole donnée.","Devoirs : nourrir ses gens l'hiver, venger leurs morts, partager le butin des étés.","Les querelles sont anciennes : îlots disputés sur trois générations, raids de printemps pour une insulte de festin."]},
  "villes-libres":{n:"Les villes libres", c:"pouvoir", s:"Des cités qui ne relèvent d'aucun Jarl et se donnent leurs propres lois. Elles préfèrent acheter la paix.",
    f:["Chacune a ses lois : conseil de marchands à Vélmar, ailleurs un roi élu pour sept ans ou une assemblée de guildes.","Préfèrent acheter la paix.","Engagent des épées quand l'argent ne suffit plus."]},
  dieux:{n:"Les dieux", c:"croyances", s:"Le Père-Borgne, la Tisseuse, le Tonnerre et la Dame des Noyés. Toujours honorés, mais aucun n'a répondu depuis des siècles.",
    f:["Quatre dieux nommés : le Père-Borgne, la Tisseuse, le Tonnerre, la Dame des Noyés.","On leur verse de la bière et du sang aux fêtes.","Aucun n'a répondu depuis bien des siècles ; chacun explique ce silence à sa façon.","La magie des runes est plus ancienne qu'eux."]},
  monstres:{n:"Les monstres", c:"croyances", s:"Wyvernes des hautes falaises et créatures des collines et des grottes, surtout dans les îles sauvages.",
    f:["Vivent surtout dans les îles sauvages.","Les wyvernes nichent sur les hautes falaises ; on entend leurs cris par temps calme.","Chaque village se souvient des lieux qu'il vaut mieux ne pas troubler."]},
  dragons:{n:"Les dragons", c:"croyances", s:"Créatures d'un temps plus ancien, peu nombreuses, vivant loin à l'Ouest au-delà des dernières îles.",
    f:["Peu nombreux, ils vivent au-delà des dernières îles.","Ils parlent une langue que nul autre ne parle plus.","Leur voix peut fendre la pierre.","Ceux qui en ont vu un en parlent peu."]},
  "nuit-hiver":{n:"La Nuit d'Hiver", c:"temps", s:"La fête du solstice, la plus longue nuit de l'année : grands feux jusqu'à l'aube, bière de l'année et promesses pour le printemps.",
    f:["Au solstice d'hiver.","On allume des feux qui doivent brûler jusqu'à l'aube.","On boit la bière de l'année et on fait des promesses pour le printemps.","Les portes sont ouvertes à tous les voyageurs, selon la coutume.","C'est d'ordinaire là que se nouent les alliances, qui durent rarement plus d'une saison."]},
  groupe:{n:"Votre groupe", c:"groupe", s:"Des Porteurs qui se connaissent depuis longtemps, attablés au grand hall de Skarnholm pour la Nuit d'Hiver. Votre petit bateau est amarré dans la rade.",
    f:["Vous êtes tous des Porteurs.","Certains convives vous saluent avec respect, d'autres détournent les yeux.","Ce qui vous amène (au choix) : une mission accomplie pour le Jarl, surpris par la saison, le commerce à la foire, une affaire de famille, ou la recherche de travail.","Ce qui vous lie : chacun nomme un lien avec au moins un autre membre (dette de vie, enfance sur le même rivage, naufrage, serment d'ivresse, rune trouvée à deux…)."]}
};

/* Liens : [a, b, ce que a est pour b vu depuis a, vu depuis b] */
const L = [
  ["skarnholm","hrafnkel","gouvernée par","règne sur"],
  ["skarnholm","nuit-hiver","célèbre","fêtée à"],
  ["skarnholm","ulfar","patrie du skalde","skalde de"],
  ["skarnholm","hvalvik","voisine au sud de","au nord de"],
  ["skarnholm","groupe","accueille","passe l'hiver à"],
  ["skarnholm","archipel","île de","comprend"],
  ["hvalvik","archipel","îlots de","comprend"],
  ["velmar","archipel","grand port de","comprend"],
  ["trollsker","archipel","îles sauvages de","comprend"],
  ["ommerath","archipel","récif de","comprend"],
  ["mer-muette","archipel","borde à l'ouest","bordé par"],
  ["hvalvik","hrafnkel","a refusé l'impôt du","contesté par"],
  ["velmar","villes-libres","la plus grande des","la plus grande :"],
  ["velmar","college","abrite le","situé à"],
  ["college","mages","forme les","formés au"],
  ["mages","porteurs","achètent en secret aux","vendent des runes aux"],
  ["mages","runes","déchiffrent","étudiées par"],
  ["porteurs","runes","gravent et retirent les","recueillies par"],
  ["groupe","porteurs","vous êtes des","c'est vous"],
  ["trollsker","velmar","à l'ouest de","à l'est de"],
  ["trollsker","monstres","refuge possible des","hantent les îles sauvages comme"],
  ["ommerath","runes","couverte de","gravées sur"],
  ["mer-muette","dragons","pays des","vivent dans"],
  ["runes","dieux","plus anciennes que les","plus jeunes que les"],
  ["jarls","hrafnkel","modèle :","est un"],
  ["jarls","villes-libres","rivaux des","indépendantes des"],
  ["jarls","porteurs","engagent les","engagés par"],
  ["jarls","nuit-hiver","nouent leurs alliances à","saison des alliances des"],
  ["elfes","aelweth","doyenne :","doyenne des"],
  ["aelweth","nuit-hiver","invitée à","accueille"],
  ["elfes","skarnholm","délégation à","accueille les"],
  ["humains","archipel","nés dans","peuple natif :"],
  ["nains","archipel","nés dans","peuple natif :"],
  ["elfes","archipel","nés dans","peuple natif :"],
  ["etrangers","villes-libres","vivent surtout dans les","accueillent les"],
  ["monstres","porteurs","chassés par","chassent les"],
  ["ulfar","nuit-hiver","chante à","au chant d'"],
  ["hrafnkel","nuit-hiver","hôte de","donnée par"],
  ["hrafnkel","groupe","vous reçoit à sa table","convives de"],
  ["dragons","monstres","plus anciens que les","plus jeunes que les"]
];

/* Termes reconnus dans le texte → fiche */
const TERMS = [
  ["Jarl Hrafnkel le Gris","hrafnkel"],["Jarl Hrafnkel","hrafnkel"],["Hrafnkel","hrafnkel"],
  ["Collège des Lettres","college"],["Conseil des Neuf Bourses","velmar"],
  ["Mer Muette","mer-muette"],["Mer des Mots","archipel"],["Ordhaf","archipel"],["Archipel","archipel"],
  ["Skarnholm","skarnholm"],["Hvalvík","hvalvik"],["Vélmar","velmar"],["Trollsker","trollsker"],["Ommerath","ommerath"],
  ["Nuit d'Hiver","nuit-hiver"],["Ulfar","ulfar"],["Aelweth","aelweth"],
  ["pilleurs de morts","porteurs"],["Porteurs","porteurs"],["Porteur","porteurs"],
  ["pierres runiques","runes"],["pierre runique","runes"],["runes","runes"],["rune","runes"],
  ["villes libres","villes-libres"],["cités libres","villes-libres"],
  ["Jarls","jarls"],["Jarl","jarls"],["mages","mages"],
  ["elfes du Nord","elfes"],["nains","nains"],["humains","humains"],["étrangers","etrangers"],
  ["Père-Borgne","dieux"],["Tisseuse","dieux"],["Dame des Noyés","dieux"],["dieux","dieux"],
  ["wyvernes","monstres"],["monstres","monstres"],["monstre","monstres"],["dragons","dragons"]
].sort((a,b)=>b[0].length-a[0].length);

/* ===== Texte du lore ===== */
const SECTIONS = [
 {id:"intro", t:"Introduction", r:"ᛊ", at:0.0, h:`
  <p class="saga">Écoutez, vous qui êtes assis près du feu. Je vais vous raconter une histoire de l'Archipel, du Nord et du temps où les navires partaient encore vers l'Ouest et où les vieilles pierres se souviennent de leur langue. C'est une histoire de mer et de neige, de runes et de serments, et d'un hiver que les gens de Skarnholm n'ont pas oublié. Elle commence comme beaucoup d'autres, par une fête dans un grand hall, et par des amis venus s'y réchauffer.</p>
  <p class="sig">Ulfar, skalde de Skarnholm</p>`},
 {id:"archipel", t:"L'Archipel", r:"ᛟ", at:32.6, h:`
  <p>L'Archipel s'étend sur une mer grise, du large port de Vélmar jusqu'aux récifs de l'Ouest, que personne n'a jamais comptés. Les marins l'appellent simplement l'Archipel. Aux jours anciens, on le nommait l'Ordhaf, la Mer des Mots, et ce nom survit encore dans les chants des vieillards, bien que nul ne se souvienne de son origine.</p>
  <p>Les grandes îles portent des villes de pierre, avec leurs quais, leurs marchés et leurs écoles, dont les tours regardent la mer depuis des siècles. Les petites îles n'ont souvent qu'un village de pêcheurs, quelques moutons et une pierre levée sur la colline. Plus à l'ouest, certaines îles n'ont pas de nom du tout.</p>
  <p>L'hiver y est long. La glace ferme les passes pendant des mois, et les gens restent près du feu à réparer les filets. Puis vient un été bref et clair, qui passe comme une lumière d'après-midi : c'est la saison des voyages et des foires.</p>
  <p>Sous les tertres et dans les vieilles pierres demeure une magie plus ancienne que les dieux. Elle attend sans hâte, patiente comme l'eau au fond d'un puits.</p>`},
 {id:"iles", t:"Les îles et leurs gens", r:"ᛗ", at:97.3, h:`
  <p>Sur les petites îles, on vit de la mer et des troupeaux. Les hommes et les femmes pêchent le hareng et la morue, chassent la baleine au printemps et mènent les moutons sur les pentes où l'herbe pousse courte. Chaque famille connaît les récifs de son rivage par leur nom, comme on connaît les pièces de sa maison.</p>
  <p>Dans les grandes villes, la vie suit d'autres saisons. Les navires marchands arrivent avec le dégel et repartent avant les tempêtes. Les artisans travaillent l'ambre, le fer et la laine. Les mages étudient dans leurs tours, et l'on entend sur les quais des langues venues de très loin.</p>
  <p><strong>Les peuples du Nord.</strong> Trois peuples sont nés dans l'Archipel :</p>
  <ul>
   <li><strong>Les humains</strong> habitent la plupart des îles et mènent presque toutes les flottes.</li>
   <li><strong>Les nains</strong> vivent dans les îles de roche noire. Ils y ont creusé des halls profonds, et ils descendent à la mer pour vendre leur fer.</li>
   <li><strong>Les elfes du Nord</strong> habitent les forêts de pins des grandes îles. Ils vieillissent lentement et parlent peu, mais leurs chants gardent le souvenir des âges anciens.</li>
  </ul>
  <p><strong>Les étrangers.</strong> Les autres peuples sont venus par la mer, du continent ou des terres du Sud. La plupart vivent dans les villes, où l'on juge un homme à son commerce plus qu'à sa naissance. Sur les petites îles, on les accueille poliment et on les regarde longtemps.</p>`},
 {id:"runes", t:"Les Runes et les Porteurs", r:"ᚲ", at:179.0, h:`
  <p>La magie ancienne de l'Archipel prend la forme de <strong>runes</strong>. On les voit gravées sur les pierres levées et sur les murs des tertres, usées par le vent. D'autres demeurent dans les êtres vivants. Le forgeron dont le marteau tombe toujours juste, la guerrière qui se relève quand d'autres resteraient à terre, la vieille femme qui comprend les loups : chacun porte en lui une rune ancrée, souvent sans le savoir.</p>
  <p>Quand un être meurt, sa rune se détache de lui, comme une feuille se détache de la branche à l'automne. Le plus souvent, elle se perd. Quelques-uns, pourtant, savent la recueillir.</p>
  <p>Ce sont <strong>les Porteurs</strong>. En eux, aucune rune ne s'ancre. Ils peuvent la graver, la retirer, l'enfermer dans une pierre runique et la graver de nouveau plus tard. Ainsi un Porteur grandit par ce qu'il trouve sur sa route.</p>
  <p>Les gens ordinaires les appellent <strong>pilleurs de morts</strong>, et beaucoup de villages leur ferment leur porte. Pourtant, quand un monstre descend des collines ou qu'un Jarl rassemble ses navires, c'est vers eux qu'on se tourne, et on les paie bien.</p>
  <p><strong>Les mages des villes</strong> suivent une autre voie. Ils passent de longues années sur de vieux livres, à déchiffrer la magie signe après signe. Devant le monde, ils regardent les Porteurs de haut. Dans le secret de leurs tours, ils leur achètent des runes.</p>`},
 {id:"jarls", t:"Jarls et cités libres", r:"ᛏ", at:263.4, h:`
  <p>Aucun roi ne gouverne l'Archipel, et les anciens chants ne gardent le souvenir d'aucun.</p>
  <p><strong>Les Jarls</strong> règnent chacun sur une île ou sur un petit groupe d'îles. Leur pouvoir repose sur leurs navires, sur les guerriers qui mangent à leur table et sur la parole qu'ils ont donnée. Un Jarl nourrit ses gens pendant l'hiver, venge leurs morts et partage le butin des étés. On se souvient longtemps de ceux qui l'ont fait avec honneur.</p>
  <p><strong>Les villes libres</strong> ne relèvent d'aucun Jarl. Chacune s'est donné ses propres lois : un conseil de marchands à Vélmar, ailleurs un roi élu pour sept ans ou une assemblée de guildes. Elles préfèrent acheter la paix, et elles engagent des épées quand l'argent ne suffit plus.</p>
  <p>Les querelles sont anciennes et nombreuses. Deux Jarls se disputent un îlot depuis trois générations, une ville ferme son port à ses voisins, une insulte faite lors d'un festin se paie par un raid au printemps suivant. Les alliances se nouent d'ordinaire à la Nuit d'Hiver, autour des grands feux, et elles durent rarement plus d'une saison.</p>`},
 {id:"dieux", t:"Dieux, monstres et dragons", r:"ᚦ", at:329.1, h:`
  <p><strong>Les dieux</strong> sont toujours honorés. On verse de la bière et du sang aux fêtes en l'honneur du Père-Borgne, de la Tisseuse, du Tonnerre et de la Dame des Noyés. Mais depuis bien des siècles, aucun d'eux n'a répondu. Les prêtres continuent les rites tels qu'on les leur a transmis, et chacun explique ce silence à sa façon.</p>
  <p><strong>Les monstres</strong> vivent surtout dans les îles sauvages. Les wyvernes nichent sur les hautes falaises, et l'on entend parfois leurs cris par temps calme. D'autres créatures hantent les collines et les grottes, et chaque village garde en mémoire les lieux qu'il vaut mieux ne pas troubler.</p>
  <p><strong>Les dragons</strong> appartiennent à un temps plus ancien. Ils sont peu nombreux et vivent loin à l'Ouest, au-delà des dernières îles. Les chants disent qu'ils parlent une langue que nul autre ne parle plus, et que leur voix peut fendre la pierre. Rares sont ceux qui en ont vu un, et ceux-là en parlent peu.</p>`},
 {id:"lieux", t:"Lieux connus", r:"ᚠ", at:386.4, h:`
  <p>Ce sont les lieux dont tout marin a entendu parler, d'est en ouest.</p>
  <div class="places">
   <div class="place"><h3>Skarnholm</h3><p class="what">L'île du Jarl Hrafnkel le Gris, avec son grand hall et sa rade abritée.</p><p>Un Jarl juste et prudent, dont la lignée règne sur l'île depuis longtemps. Sa fête de la Nuit d'Hiver, au solstice, est connue dans tout l'Est.</p></div>
   <div class="place"><h3>Hvalvík</h3><p class="what">Trois îlots de baleiniers au nord de Skarnholm.</p><p>Des gens durs à la tâche et fiers de leur indépendance. Ils ont déjà refusé de payer l'impôt au Jarl.</p></div>
   <div class="place"><h3>Vélmar</h3><p class="what">La plus grande des villes libres, gouvernée par le Conseil des Neuf Bourses.</p><p>Le plus grand marché de l'Archipel. Le Collège des Lettres y forme les mages depuis plusieurs siècles.</p></div>
   <div class="place"><h3>Trollsker</h3><p class="what">Une chaîne d'îles sauvages entre Vélmar et l'Ouest.</p><p>Peu de gens y vivent, et personne n'y reste longtemps. Les marins évitent d'y aborder en hiver.</p></div>
   <div class="place"><h3>Ommerath</h3><p class="what">Une tour noire dressée sur un récif, plus ancienne que tous les peuples.</p><p>On ignore qui l'a bâtie. Ses murs sont couverts de runes que personne ne sait lire.</p></div>
   <div class="place"><h3>La Mer Muette</h3><p class="what">Les eaux qui s'étendent à l'ouest des dernières îles.</p><p>Le pays des dragons, selon les vieux chants. Les cartes s'arrêtent à son bord.</p></div>
  </div>`},
 {id:"debut", t:"Le début de votre histoire", r:"ᚱ", at:470.2, h:`
  <p>L'hiver commence. La première neige couvre les toits de Skarnholm, le grain est au grenier et les bêtes sont rentrées dans les étables. Les navires ont été tirés sur la grève, et bientôt la glace fermera les passes.</p>
  <p>Skarnholm est une île de taille moyenne, qu'on traverse en une journée de marche. Au sud s'ouvre une vallée fertile, où l'orge pousse bien les bonnes années. Au centre, des collines couvertes de pins. Au nord, des falaises noires où nichent les oiseaux de mer. Environ 1 500 personnes y vivent. Un tiers habite le bourg, serré autour du grand hall et de la rade abritée. Les autres vivent dans les fermes de la vallée et dans une demi-douzaine de hameaux de pêcheurs le long de la côte.</p>
  <p>Ce soir, c'est le solstice, la plus longue nuit de l'année. On fête <strong>la Nuit d'Hiver</strong> dans le grand hall du Jarl Hrafnkel. On y allume les grands feux qui doivent brûler jusqu'à l'aube, on y boit la bière de l'année et on y fait des promesses pour le printemps. Les portes sont ouvertes à tous les voyageurs, comme le veut la coutume.</p>
  <p>Cette année, une délégation d'<strong>elfes du Nord</strong> est venue pour la fête, ce qui n'était pas arrivé depuis longtemps. Leur grand navire est arrivé la veille de leurs îles boisées. Sa proue est sculptée en tête de cerf, et ses voiles sont de la couleur des pins sous la neige. Il est amarré dans la rade parmi les barques des pêcheurs, qui paraissent bien petites à côté. Ils sont assis à la table d'honneur, vêtus de manteaux gris-vert, et parlent bas dans leur langue. Leur doyenne, <strong>Aelweth</strong>, a des cheveux blancs comme le givre et des yeux très jeunes.</p>
  <p>Près du foyer, <strong>Ulfar le skalde</strong> chante les vieilles sagas. Quand il chante, la fumée du hall prend la forme de ce qu'il raconte : un navire qui fend les vagues, un loup qui court sous la lune, un héros qui lève son épée. Les enfants tendent la main pour toucher les images, qui se défont entre leurs doigts.</p>
  <p data-group="1">Vous êtes là, ensemble, et vous êtes tous des <strong>Porteurs</strong>. Aucune rune ne s'ancre en vous : vous gravez celles que vous trouvez, vous les retirez et vous les portez d'une aventure à l'autre. À la table du Jarl, certains convives vous saluent avec respect, d'autres détournent les yeux, comme on le fait toujours devant des pilleurs de morts. Vous vous connaissez depuis longtemps, et votre petit bateau est amarré dans la rade avec ceux des marchands et des pêcheurs.</p>
  <p data-group="1"><strong>Ce qui vous a amenés à Skarnholm.</strong> Choisissez ensemble, ou inventez :</p>
  <ul class="choices">
   <li><b>Une mission accomplie.</b> Vous revenez d'un travail pour le Jarl : un monstre abattu sur une île voisine, un message porté jusqu'à Vélmar, une dette recouvrée. Hrafnkel vous a invités à sa table pour vous remercier.</li>
   <li><b>Surpris par la saison.</b> Vous faisiez route vers le sud, mais les premières glaces ont fermé les passes plus tôt que prévu. Vous passerez l'hiver à Skarnholm, que cela vous plaise ou non.</li>
   <li><b>Le commerce.</b> Vous êtes venus vendre ce que vous avez trouvé cet été (fourrures, ambre, pierres runiques) à la foire qui précède la fête.</li>
   <li><b>Une affaire de famille.</b> L'un de vous est né sur cette île et y rentre pour l'hiver. Les autres l'ont suivi, comme on suit un ami.</li>
   <li><b>À la recherche de travail.</b> Un Jarl qui donne une fête a souvent des tâches à confier. Vous espérez trouver là de quoi passer l'hiver.</li>
  </ul>
  <p data-group="1"><strong>Ce qui vous lie.</strong> Chaque personnage nomme ce qui le lie à au moins un autre membre du groupe : une dette de vie, une enfance sur le même rivage, un naufrage traversé ensemble, un serment prêté un soir d'ivresse, une rune trouvée à deux et qu'on ne sait toujours pas à qui elle revient.</p>`}
];

const QS = [
 ["Comment nommait-on l'Archipel aux jours anciens ?",["L'Ordhaf, la Mer des Mots","La Mer Muette","Le Trollsker","La Mer Grise"],"archipel"],
 ["Qui gouverne l'île de Skarnholm ?",["Le Jarl Hrafnkel le Gris","Aelweth","Le Conseil des Neuf Bourses","Un roi élu pour sept ans"],"hrafnkel"],
 ["Que devient la rune d'un être à sa mort ?",["Elle se détache de lui et, le plus souvent, se perd","Elle passe à son premier enfant","Elle retourne aux dieux","Elle se grave d'elle-même sur sa tombe"],"runes"],
 ["Comment les gens ordinaires surnomment-ils les Porteurs ?",["Les pilleurs de morts","Les briseurs de pierres","Les enfants du givre","Les mangeurs de runes"],"porteurs"],
 ["Qu'est-ce qui distingue un Porteur ?",["Aucune rune ne s'ancre en lui","Il naît avec plusieurs runes ancrées","Il sait lire les runes d'Ommerath","Il a étudié au Collège des Lettres"],"porteurs"],
 ["Qui gouverne la ville libre de Vélmar ?",["Le Conseil des Neuf Bourses","Un Jarl","Le Collège des Lettres","Une assemblée de guildes"],"velmar"],
 ["Où vivent les dragons, selon les vieux chants ?",["Loin à l'Ouest, au-delà des dernières îles","Dans les grottes de Trollsker","Sous la tour d'Ommerath","Dans les îles de roche noire"],"dragons"],
 ["Quel peuple a creusé des halls profonds dans les îles de roche noire ?",["Les nains","Les elfes du Nord","Les humains","Les étrangers"],"nains"],
 ["Qu'est-ce qu'Ommerath ?",["Une tour noire couverte de runes que personne ne sait lire","Le grand hall du Jarl","Le port des baleiniers","Le temple de la Tisseuse"],"ommerath"],
 ["Pourquoi Hvalvík est-elle connue ?",["Ses baleiniers ont refusé de payer l'impôt au Jarl","Elle abrite le Collège des Lettres","Les wyvernes y nichent","C'est l'île natale d'Ulfar"],"hvalvik"],
 ["Quand se nouent d'ordinaire les alliances entre Jarls ?",["À la Nuit d'Hiver, autour des grands feux","Au dégel, à l'arrivée des marchands","Pendant la foire d'été","Après chaque raid de printemps"],"jarls"],
 ["Que se passe-t-il quand Ulfar chante ?",["La fumée du hall prend la forme de ce qu'il raconte","Les feux du hall s'éteignent","Les runes des pierres se mettent à luire","Les elfes chantent avec lui"],"ulfar"],
 ["Que font les mages des villes dans le secret de leurs tours ?",["Ils achètent des runes aux Porteurs","Ils prient le Père-Borgne","Ils forgent des pierres runiques","Ils parlent la langue des dragons"],"mages"],
 ["Combien de personnes vivent à Skarnholm ?",["Environ 1 500","Environ 300","Environ 5 000","Environ 15 000"],"skarnholm"],
 ["Quelle figure orne la proue du navire des elfes ?",["Une tête de cerf","Une tête de dragon","Une tête de loup","Un corbeau"],"elfes"],
 ["Depuis quand les dieux n'ont-ils plus répondu ?",["Depuis bien des siècles","Depuis le dernier hiver","Ils répondent encore aux prêtres","Depuis la mort du dernier roi"],"dieux"],
 ["Qui niche sur les hautes falaises des îles sauvages ?",["Les wyvernes","Les dragons","Les elfes du Nord","Les oiseaux de la Dame des Noyés"],"monstres"],
 ["Qui est Aelweth ?",["La doyenne de la délégation des elfes du Nord","La fille du Jarl Hrafnkel","La prêtresse de la Tisseuse","Une Porteuse de Vélmar"],"aelweth"],
 ["Laquelle de ces divinités est honorée dans l'Archipel ?",["La Dame des Noyés","La Mère des Glaces","Le Roi Sous la Mer","La Fileuse d'Ambre"],"dieux"],
 ["Que fait-on durant la Nuit d'Hiver ?",["On allume des feux qui doivent brûler jusqu'à l'aube","On ferme les portes aux voyageurs","On jette les runes à la mer","On élit le roi de l'Archipel"],"nuit-hiver"]
];

window.LORE_ARCHIPEL={CATS,E,L,TERMS,SECTIONS,QS,audio:'audio/archipel.mp3'};
})();
