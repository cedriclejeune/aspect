/* Porteurs · Bearers — langue de l'interface (FR | EN)
   Les règles, le glossaire et les cartes ont leur propre édition anglaise (data/en/).
   L'interface est écrite en français ; en anglais, chaque texte affiché passe par ce dictionnaire
   (texte exact, puis motifs, puis morceaux séparés par « · »). Le contenu marqué data-noi18n
   (lore de la campagne, règles, notes) n'est jamais touché. */
"use strict";
// style de l'interface choisi (Réglages › Style), posé avant le premier affichage
(() => { try { const t = JSON.parse(localStorage.getItem("porteurs.reglages") || "{}").theme; if (t && t !== "archipel") { document.documentElement.dataset.theme = t; const f = { donjon: "IM+Fell+English+SC&family=Crimson+Pro:ital,wght@0,400;0,600;0,700;1,400", neon: "Orbitron:wght@500;700&family=Chakra+Petch:ital,wght@0,400;0,500;0,700;1,400", ecarlate: "Rajdhani:wght@500;700&family=Chakra+Petch:ital,wght@0,400;0,500;0,700;1,400" }[t]; if (f) { const l = document.createElement("link"); l.rel = "stylesheet"; l.id = "font-" + t; l.href = `https://fonts.googleapis.com/css2?family=${f}&display=swap`; document.head.appendChild(l); } } } catch (e) { } })();
let LANG = (() => { try { return localStorage.getItem("porteurs.lang") || "fr"; } catch (e) { return "fr"; } })();

const EN = {
  "Ajouter": "Add", "Le vôtre": "Yours", "Porteur ajouté à la campagne.": "Bearer added to the campaign.", "Porteur retiré de la campagne. Sa fiche est gardée.": "Bearer removed from the campaign. The sheet is kept.", "Nom de joueur enregistré.": "Player name saved.", "Aucun Porteur à ajouter.": "No Bearer to add.",
  "Porteurs": "Bearers", "Que je mène": "Campaigns I run", "Où je joue": "Campaigns I play in", "Ajouter un Porteur": "Add a Bearer", "PJ de la Compagnie sans fiche": "Company PCs without a sheet", "Créer sa fiche": "Create their sheet", "Porteurs existants": "Existing Bearers", "Aucun autre Porteur.": "No other Bearer.", "Créez sa fiche, libre : vous pouvez la remplir, puis le joueur invité la prend avec « Jouer ce personnage ».": "Create their sheet, free: you can fill it in, then the invited player takes it with “Play this character”.", "Fiche créée, libre. Invitez le joueur : il la prendra avec « Jouer ce personnage ».": "Sheet created, free. Invite the player: they will take it with “Play this character”.", "La fiche n'a pas pu être créée.": "The sheet could not be created.", "Campagnes": "Campaigns",
  "Vous ne menez aucune campagne.": "You don't run any campaign.", "Vous ne jouez dans aucune campagne. Demandez au MJ son lien d'invitation.": "You don't play in any campaign. Ask the GM for their invitation link.",
  "Un Porteur peut jouer dans plusieurs campagnes : sa fiche est la même partout.": "A Bearer can play in several campaigns: the sheet is the same everywhere.", "aucune campagne": "no campaign", "Retirer de la campagne": "Remove from campaign", "Votre nom de joueur": "Your player name",
  "Dans votre compte": "In your account", "Mes Porteurs": "My Bearers", "Vos campagnes": "Your campaigns", "Adversaires": "Foes", "Sagas, quêtes et Porteurs": "Stories, quests and Bearers",
  "Compagnie": "Company", "Monde": "World", "Quêtes": "Quests", "Sommaire": "Contents",
  "Inviter": "Invite", "Copier le lien": "Copy link", "Nouveau lien": "New link", "Lien d'invitation": "Invitation link", "Libérer": "Release", "Retirer": "Remove", "Libre": "Free", "Jouer": "Play", "Le personnage n'a pas pu être pris.": "The character could not be taken.",
  "Jouer ce personnage": "Play this character", "Prendre un personnage": "Take a character", "Ou créer un nouveau Porteur": "Or create a new Bearer", "Créer": "Create", "Nom du Porteur": "Bearer's name",
  "Vos campagnes": "Your campaigns", "Joueur": "Player", "Invitation refusée": "Invitation refused", "Ce lien d'invitation n'est plus valide. Demandez au MJ un nouveau lien.": "This invitation link is no longer valid. Ask the GM for a new link.",
  "Envoyez ce lien à vos joueurs. Ils se connectent avec Google, puis prennent un personnage libre ou en créent un. Chaque personnage n'appartient qu'à un seul compte.": "Send this link to your players. They sign in with Google, then take a free character or create one. Each character belongs to one account only.",
  "« Nouveau lien » rend l'ancien inutilisable. Les joueurs déjà entrés restent dans la campagne.": "“New link” makes the old one unusable. Players who already joined stay in the campaign.",
  "Lien copié.": "Link copied.", "Personnage libéré.": "Character released.", "Joueur retiré de la campagne.": "Player removed from the campaign.",
  "Ce personnage est maintenant le vôtre.": "This character is now yours.", "Quelqu'un d'autre joue déjà ce personnage.": "Someone else is already playing this character.",
  "Porteur créé. Choisissez sa Vocation dans la fiche.": "Bearer created. Choose their Calling on the sheet.", "Donnez un nom à votre Porteur.": "Give your Bearer a name.",
  "Aucun personnage libre pour l'instant.": "No free character for now.", "Personne n'a encore rejoint la campagne.": "Nobody has joined the campaign yet.",
  "Vous êtes le MJ de cette campagne.": "You are the GM of this campaign.",
  "Vous n'êtes dans aucune campagne. Créez-en une (vous en serez le MJ) ou demandez au MJ son lien d'invitation.": "You are not in any campaign. Create one (you'll be its GM) or ask the GM for their invitation link.",
  // Compte Google (site hébergé)
  "Connexion": "Sign in", "Compte": "Account", "Se connecter avec Google": "Sign in with Google", "Votre compte": "Your account", "Se déconnecter": "Sign out", "Lieux": "Places", "Cartes de combat : décrivez un lieu, placez arbres, murs et tours, en plan ou en 3D.": "Battle maps: describe a place, set trees, walls and towers, as a plan or in 3D.",
  "La connexion a échoué. Réessayez.": "Sign-in failed. Try again.",
  "Vous êtes MJ : vous créez et modifiez les campagnes, et vous voyez les fiches complètes de tous les joueurs.": "You are the GM: you create and edit campaigns, and you see every player's full sheets.",
  "Vos Porteurs sont enregistrés dans votre compte : vous les retrouvez sur tous vos appareils, et le MJ les voit sans code.": "Your Bearers are saved to your account: you find them on all your devices, and the GM sees them without a code.",
  "Vos Porteurs n'ont pas pu être enregistrés en ligne. Ils restent sur cet appareil.": "Your Bearers could not be saved online. They stay on this device.",
  "Vos Porteurs en ligne n'ont pas pu être lus. Ceux de cet appareil restent disponibles.": "Your online Bearers could not be read. The ones on this device are still available.",
  "Seul le MJ, connecté avec son compte Google, peut créer et modifier les campagnes.": "Only the GM, signed in with their Google account, can create and edit campaigns.",
  "Vous êtes le MJ : vous voyez les fiches complètes. Les joueurs ne voient des autres que la vue publique (Vocation, équipement porté, blessures, état). Les fiches des joueurs connectés arrivent d'elles-mêmes ; pour un joueur sans compte, collez ici le code qu'il vous envoie.": "You are the GM: you see full sheets. Players only see the public view of others (Calling, worn gear, Wounds, condition). Signed-in players' sheets arrive on their own; for a player without an account, paste the code they send you here.",
  "Vos Porteurs sont enregistrés dans votre compte : vous les retrouvez sur tous vos appareils, et le MJ les reçoit sans code. Les autres joueurs ne verront que la vue publique : Vocation, équipement porté, blessures, état. Vos notes « Moi seul » restent sur cet appareil.": "Your Bearers are saved to your account: you find them on all your devices, and the GM receives them without a code. Other players only see the public view: Calling, worn gear, Wounds, condition. Your “Only me” notes stay on this device.",
  "Vos Porteurs restent sur cet appareil. Connectez-vous avec Google (en haut à droite) pour les retrouver partout et les envoyer au MJ sans code. Sinon : ouvrez une fiche, puis Options → Envoyer au MJ, et transmettez-lui le code.": "Your Bearers stay on this device. Sign in with Google (top right) to find them everywhere and send them to the GM without a code. Otherwise: open a sheet, then Options → Send to GM, and pass them the code.",
  "Porteurs · Manuel de jeu": "Bearers · Game Manual", "PORTEURS": "BEARERS", "Manuel": "Manual", "Règles": "Rules", "Cartes": "Cards", "Cartes de jeu": "Game cards", "Fiches de joueurs": "Player sheets",
  "Bestiaire": "Bestiary", "Fiches": "Sheets", "Campagnes": "Campaigns", "Accueil du manuel": "Manual home", "Sections": "Sections",
  "Accueil": "Home", "Campagne": "Campaign", "Fiche de personnage": "Character sheet", "Navigation": "Navigation", "Détail": "Detail",
  "Fermer": "Close", "Manuel de jeu": "Game manual", "Langue": "Language",
  // Accueil
  "Ce qui persiste compte · Manuel de jeu": "What Lingers Matters · Game manual",
  "Un jeu de rôle coopératif, sans classes ni niveaux, joué avec des cartes. Chaque Porteur naît avec une": "A cooperative roleplaying game with no classes or levels, played with cards. Every Bearer is born with a",
  "Vocation": "Calling", "qu'il garde à vie ; tout le reste est une carte dans un": "they keep for life; everything else is a card in a",
  "Emplacement": "Slot", "le matériel qu'il équipe et les": "the gear they equip and the", "Runes": "Runes",
  "qu'il grave en lui. Ce manuel rassemble les règles, les cartes, les adversaires et vos campagnes.": "they etch into themselves. This manual gathers the rules, the cards, the foes and your campaigns.",
  "Le manuel": "The manual", "Règles du joueur": "Player Rules", "Personnages, tests, combat, magie, progression.": "Characters, checks, combat, magic, progression.",
  "Guide du MJ": "GM's Guide", "Épreuves, adversaires, Boss, butin, rencontres.": "Trials, foes, Bosses, loot, encounters.", "Glossaire": "Glossary",
  "Fiches de personnage": "Character sheets", "Vos Porteurs, enregistrés dans votre compte : matériel, Runes, totaux, PV.": "Your Bearers, saved to your account: gear, Runes, totals, HP.",
  "Vos campagnes": "Your campaigns", "Chargement des campagnes…": "Loading campaigns…", "Aucune campagne pour l'instant.": "No campaigns yet.",
  "Règles, cartes et bestiaire tirés du dépôt": "Rules, cards and bestiary from the repository",
  "(édition française), version": "(English edition), version", "du": "of",
  "Les données du jeu n'ont pas pu être chargées : rechargez la page.": "The game data could not be loaded: reload the page.",
  // Règles
  "Règles · édition française": "Rules · English edition", "Ouvrir le glossaire": "Open the glossary", "En anglais": "In French",
  "Tous": "All", "Sommaire": "Contents", "Chargement…": "Loading…",
  "Aucun terme ne correspond. Essayez un autre mot ou choisissez « Tous ».": "No term matches. Try another word or choose “All”.",
  "Le livre n'a pas pu être chargé. Vérifiez la connexion puis rechargez la page.": "The book could not be loaded. Check your connection, then reload the page.",
  "Chercher un terme, une définition, un mot anglais…": "Search a term, a definition, a French word…",
  "Chercher dans le Guide du MJ…": "Search the GM's Guide…", "Chercher dans les Règles du joueur…": "Search the Player Rules…", "Livre": "Book",
  // Cartes
  "Set de base · Rangs I et II": "Base set · Ranks I and II", "Tout ce qu'un Porteur peut équiper ou graver. Touchez une carte pour lire son texte complet.": "Everything a Bearer can equip or etch. Tap a card to read its full text.",
  "Tous rangs": "All ranks", "Toutes": "All", "Vocations": "Callings", "Matériel": "Gear", "Paquets": "Decks", "Sorts et pouvoirs": "Spells and powers", "Blessures": "Wounds",
  "Aucune carte ne correspond à ces filtres. Retirez un filtre ou changez de mot.": "No card matches these filters. Remove a filter or try another word.",
  "Chercher une carte, un effet, un mot-clé…": "Search a card, an effect, a keyword…",
  "Toutes les affinités": "Every affinity", "Coût": "Cost", "Toucher": "To hit", "Dégâts": "Damage", "Contenu du paquet": "Deck contents",
  "Porté par": "Carried by", "Voir le paquet": "See the deck",
  // Bestiaire
  "Cartes d'Adversaire": "Foe cards", "Chaque Adversaire est un corps et les cartes qu'il porte. Ses totaux incluent déjà ses cartes ; vaincu, il laisse ses Runes dans une pierre runique.": "Each Foe is a body plus the cards it carries. Its totals already include its cards; defeated, it leaves its Runes for a Runestone.",
  "Chercher un adversaire, une capacité…": "Search a foe, an ability…", "Petits": "Small", "Moyens": "Medium", "Grands": "Large", "Boss": "Bosses", "Meneurs": "Leaders",
  "PV": "HP", "Déf.": "Def.", "Aucun adversaire ne correspond.": "No foe matches.", "Adversaire": "Foe", "Cartes portées": "Cards carried",
  // Campagnes
  "Les campagnes ne sont pas reliées à la base de données ici. Vous voyez la campagne de départ en lecture seule.": "Campaigns are not connected to the database here. You see the starting campaign, read-only.",
  "Les campagnes ne répondent pas encore. Elles s'afficheront dès que la connexion revient.": "Campaigns aren't responding yet. They'll appear as soon as the connection returns.",
  "Les campagnes n'ont pas pu être lues. Rechargez la page plus tard.": "Campaigns could not be read. Reload the page later.",
  "Sagas et quêtes": "Stories and quests", "Chaque campagne garde son propre lore, ses personnages, ses objets, sa progression et l'histoire découverte par la Compagnie.": "Each campaign keeps its own lore, characters, items, progression and the story the Party has uncovered.",
  "Nouvelle campagne": "New campaign", "Saga ou quête en une séance": "A story, or a one-session quest", "Créez la première.": "Create the first one.",
  "Le MJ n'en a pas encore créé.": "The GM hasn't created one yet.", "Seul le MJ (le propriétaire de ce manuel ou un éditeur) peut créer et modifier les campagnes.": "Only the GM (this manual's owner or an editor) can create and edit campaigns.",
  "Nouvelle partie": "New game", "Saga": "Story", "Quête": "Quest", "Quête (one-shot)": "Quest (one-shot)", "L'Archipel (Skarnholm)": "The Archipelago (Skarnholm)",
  "Enregistrer": "Save", "Annuler": "Cancel", "Supprimer": "Delete", "+ Ajouter": "+ Add", "Aucune carte": "No card", "Ajouter une carte…": "Add a card…",
  "Supprimer définitivement ?": "Delete for good?", "Cette suppression ne peut pas être annulée.": "This can't be undone.", "Garder": "Keep",
  "Chargement de la campagne…": "Loading the campaign…", "Campagne introuvable": "Campaign not found", "Elle a peut-être été supprimée.": "It may have been deleted.",
  "Voir les campagnes": "See campaigns", "Modifier": "Edit", "Modifier la campagne": "Edit campaign", "Nom": "Name", "Format": "Format",
  "Couleur de l'icône": "Icon colour", "Rune de l'icône": "Icon rune", "Résumé": "Summary", "Une ou deux phrases, montrées sur la carte de la campagne.": "One or two sentences, shown on the campaign's card.",
  "Lore": "Lore", "Lore libre (sections écrites par le MJ)": "Free lore (sections written by the GM)", "Créer": "Create", "Campagne enregistrée.": "Campaign saved.",
  "Aperçu": "Overview", "Personnages": "Characters", "Objets": "Items", "Progression": "Progression", "Histoire": "Story", "Notes du MJ": "GM notes", "Réviser": "Review",
  "Quêtes accomplies": "Quests completed", "Chapitres découverts": "Chapters uncovered", "Épreuves franchies": "Trials cleared", "Dernier chapitre découvert": "Latest chapter uncovered",
  "Continuer": "Continue", "Lire le lore": "Read the lore",
  "+ Section": "+ Section", "Aucune section. Ajoutez le monde, les lieux et les peuples de cette campagne.": "No sections. Add this campaign's world, places and peoples.",
  "Le MJ n'a pas encore écrit le lore de cette campagne.": "The GM hasn't written this campaign's lore yet.", "Nouvelle section": "New section", "Modifier la section": "Edit section",
  "Titre": "Title", "Texte": "Text", "Une ligne vide sépare les paragraphes.": "A blank line separates paragraphs.",
  "Troisième Main": "Third Hand", "Second Bijou": "Second Jewel", "Grand Sac à dos": "Great Backpack",
  "La Compagnie (notes du MJ)": "The Party (GM notes)", "Aucun Porteur pour l'instant.": "No Bearers yet.", "Ajoutez les personnages des joueurs.": "Add the players' characters.",
  "Personnages non joueurs": "Non-player characters", "Aucun PNJ.": "No NPCs.", "Emplacements de Rune": "Rune Slots", "Fiche du lore": "Lore entry",
  "+ Personnage": "+ Character", "Nouveau personnage": "New character", "Modifier le personnage": "Edit character", "Statut": "Status",
  "Porteur (joueur)": "Bearer (player)", "Personnage non joueur": "Non-player character", "Joueur": "Player", "Pour un Porteur.": "For a Bearer.",
  "Rôle ou titre": "Role or title", "Aucune": "None", "Emplacements supplémentaires (Boss vaincus)": "Extra Slots (Bosses defeated)", "Matériel et Runes portés": "Gear and Runes carried",
  "Fiche du lore liée": "Linked lore entry", "Notes": "Notes", "PJ": "PC", "PNJ": "NPC",
  "3 au départ ; +1 chaque fois que la Compagnie achève une saga (jusqu'à 8).": "3 at the start; +1 each time the Party completes a story (up to 8).",
  "+ Objet": "+ Item", "Objet": "Item", "Carte": "Card", "Trouvé": "Found", "Aucun objet.": "No items.",
  "Notez ici le butin, les pierres runiques et la Réserve de la Compagnie.": "Note the loot, Runestones and Party Stash here.", "Le butin de la Compagnie apparaîtra ici.": "The Party's loot will appear here.",
  "Nouvel objet": "New item", "Modifier l'objet": "Edit item", "Laissez vide pour reprendre le nom de la carte.": "Leave blank to use the card's name.", "Carte liée": "Linked card",
  "Une seule carte : la première est gardée.": "One card only: the first is kept.", "Détenteur": "Holder", "Réserve de la Compagnie": "Party Stash", "Où ou comment il a été trouvé": "Where or how it was found",
  "Donnez un nom ou une carte à l'objet.": "Give the item a name or a card.",
  "Une saga se compose de quêtes ; une quête, de quelques épreuves. Achever une saga donne à chaque Porteur un Emplacement de Rune.": "A story is made of quests; a quest, of a few trials. Completing a story gives every Bearer a Rune Slot.",
  "+ Quête": "+ Quest", "À venir": "Upcoming", "En cours": "In progress", "Accomplie": "Completed", "Abandonnée": "Abandoned", "Récompense": "Reward",
  "Aucune quête.": "No quests.", "Ajoutez la première quête de la saga.": "Add the story's first quest.", "Nouvelle quête": "New quest", "Modifier la quête": "Edit quest",
  "État": "Status", "Épreuves": "Trials", "Récompense de quête": "Quest reward", "Épreuve franchie": "Trial cleared",
  "Écrivez les chapitres à l'avance : seuls ceux que vous révélez apparaissent aux joueurs.": "Write chapters ahead: only the ones you reveal appear to players.",
  "Ce que la Compagnie a découvert jusqu'ici.": "What the Party has uncovered so far.", "+ Chapitre": "+ Chapter", "Révélé": "Revealed", "Secret": "Secret",
  "Cacher": "Hide", "Révéler": "Reveal", "Monter": "Move up", "Aucun chapitre.": "No chapters.", "Rien n'a encore été découvert.": "Nothing has been uncovered yet.",
  "Nouveau chapitre": "New chapter", "Modifier le chapitre": "Edit chapter", "Récit": "Story", "Révélé aux joueurs": "Revealed to players",
  "Chapitre révélé aux joueurs.": "Chapter revealed to players.", "Chapitre caché.": "Chapter hidden.",
  "Visibles par vous seul (et les éditeurs du manuel). Les joueurs ne les voient jamais.": "Visible to you only (and the manual's editors). Players never see them.",
  "Enregistrer les notes": "Save notes", "Notes enregistrées.": "Notes saved.",
  "Seul le MJ peut modifier les campagnes : connectez-vous avec son compte Google.": "Only the GM can edit campaigns: sign in with their Google account.",
  "La base de données est pleine : supprimez une campagne.": "The database is full: delete a campaign.", "L'enregistrement a échoué. Réessayez dans un instant.": "Saving failed. Try again in a moment.",
  // Lore de l'Archipel (interface seulement)
  "▶ Écouter": "▶ Listen", "Narration · Ulfar et le vieux conteur": "Narration (in French) · Ulfar and the old storyteller", "Le vieux conteur": "The old storyteller",
  "Ulfar le skalde": "Ulfar the skald", "Narration indisponible.": "Narration unavailable.", "Lecture impossible ici. Touchez ▶ pour réessayer.": "Can't play here. Tap ▶ to try again.",
  "Écouter la narration": "Listen to the narration", "Mettre en pause": "Pause", "Position dans la narration": "Position in the narration",
  "Ouvrir la fiche": "Open the entry", "← Toutes les fiches": "← All entries", "À retenir": "Key facts", "Dans la campagne": "In the campaign", "Liens": "Links",
  "Dans le texte": "In the text", "Cette fiche résume plusieurs passages, sans mention directe.": "This entry sums up several passages, with no direct mention.",
  "Chercher un lieu, un peuple, une rune…": "Search a place, a people, a rune…",
  "Aucune fiche ne correspond. Essayez un autre mot, ou choisissez « Toutes ».": "No entry matches. Try another word, or choose “All”.",
  "À relire": "Read again", "Question suivante": "Next question", "Voir le score": "See the score", "Voir la fiche": "See the entry", "Nouvelle partie ": "New game",
  "Digne d'un skalde. Ulfar chanterait votre nom.": "Worthy of a skald. Ulfar would sing your name.", "Belle mémoire. Quelques passes restent dans la brume.": "Good memory. A few straits are still in the fog.",
  "La glace ferme encore bien des passes. Relisez les fiches ci-dessous.": "Ice still closes many straits. Reread the entries below.",
  "Le lore de cette campagne est écrit en français.": "This campaign's lore is written in French.",
  // Fiches
  "Cartes de Porteur et de Décompte": "Bearer and tally cards", "Vos Porteurs : Vocation, matériel, Runes, totaux, PV, Sac et pierres runiques. Les totaux se calculent seuls à partir des cartes équipées.": "Your Bearers: Calling, gear, Runes, totals, HP, Pack and Runestones. Totals add themselves up from the equipped cards.",
  "Ouvrez ce manuel sur claude.ai, connecté à votre compte, pour enregistrer vos Porteurs dans votre compte et les retrouver sur tous vos appareils. En attendant, vos fiches restent sur cet appareil.": "Open this manual on claude.ai, signed in, to save your Bearers to your account and find them on all your devices. Meanwhile, your sheets stay on this device.",
  "Vos fiches restent sur cet appareil : seuls le MJ et les éditeurs du manuel enregistrent dans la base. Pour que votre Porteur apparaisse dans la campagne, copiez son code (Options) et envoyez-le au MJ.": "Your sheets stay on this device: only the GM and the manual's editors save to the database. To have your Bearer appear in the campaign, copy its code (Options) and send it to the GM.",
  "Vos Porteurs s'enregistrent dans votre compte.": "Your Bearers are saved to your account.",
  "+ Nouveau Porteur": "+ New Bearer", "Importer un code": "Import a code", "Mes Porteurs": "My Bearers", "À la table": "At the table",
  "Aucun Porteur. Créez le premier : il commence avec le matériel de départ (13.1).": "No Bearers. Create the first: they start with the starting gear (13.1).",
  "Nouveau Porteur": "New Bearer", "Gardée à vie. Ses deux affinités décident du matériel et des Runes que vous pouvez équiper.": "Kept for life. Its two affinities decide which gear and Runes you can equip.",
  "Importer un Porteur": "Import a Bearer", "Collez le code copié depuis une fiche (bouton « Copier le code »).": "Paste the code copied from a sheet (“Copy the code” button).",
  "Code": "Code", "Importer": "Import", "Garder ma version": "Keep my version", "Remplacer quand même": "Replace anyway", "L'import a échoué : rien n'a été remplacé. Réessayez dans un instant.": "The import failed: nothing was replaced. Try again in a moment.", "Ce code n'est pas reconnu. Vérifiez qu'il a été copié en entier.": "This code isn't recognised. Check it was copied in full.",
  "Chargement de la fiche…": "Loading the sheet…", "Fiche introuvable": "Sheet not found", "Elle a peut-être été supprimée, ou elle est gardée sur un autre appareil.": "It may have been deleted, or it's kept on another device.",
  "Voir les fiches": "See sheets", "Options": "Options", "Partager": "Share", "Le code contient toute la fiche. Collez-le dans « Importer un code » sur un autre appareil, ou envoyez-le au MJ.": "The code holds the whole sheet. Paste it into “Import a code” on another device, or send it to the GM.",
  "Copier le code": "Copy the code", "Enregistrer dans mon compte": "Save to my account", "Fiche enregistrée.": "Sheet saved.", "Code copié.": "Code copied.",
  "Sélectionnez le code et copiez-le.": "Select the code and copy it.", "Fiche enregistrée dans votre compte.": "Sheet saved to your account.",
  "Sur cet appareil": "On this device", "Votre compte": "Your account", "Un autre joueur": "Another player", "un autre joueur": "another player", "Sans Vocation": "No Calling",
  "Gardée sur cet appareil": "Kept on this device", "Enregistrée dans votre compte": "Saved to your account", "lecture seule": "read-only",
  "Combat": "Combat", "Équipement": "Equipment", "Sac et or": "Pack and gold", "Porteur": "Bearer", "Totaux": "Totals", "Vigilance passive": "Passive Awareness",
  "Vitesse": "Speed", "Tests": "Checks", "Équipement porté": "Equipped gear", "Utiliser": "Use", "Sauvegardes": "Saves", "PV max": "Max HP", "Vigilance": "Awareness", "Points de vie": "Hit points", "À terre": "Down", "Soins": "Healing", "PV temporaires": "Temporary HP", "Montant": "Amount",
  "Jets contre la mort": "Death saves", "Réussites": "Successes", "Échecs": "Failures", "Points de sort": "Spell points", "Ardeur": "Resolve",
  "Dépenser 1": "Spend 1", "Rendre 1": "Regain 1", "Repos": "Rest", "Court repos": "Short rest", "Long repos": "Long rest", "Convalescence": "Downtime",
  "Attaques": "Attacks", "Aucune arme, aucun Livre de sorts ni Rune de Pouvoirs équipés.": "No weapon, Spellbook or Power Rune equipped.",
  "Effets et habiletés": "Effects and abilities", "selon le sort": "per spell", "selon le pouvoir": "per power",
  "Occupée par l'arme à deux mains": "Taken by the two-handed weapon", "Vide": "Empty", "Armure": "Armor", "Mains": "Hands", "Bijou": "Jewelry", "Dormante": "Dormant",
  "Choisissez une Vocation dans « Options » pour savoir ce que ce Porteur peut équiper.": "Choose a Calling in “Options” to see what this Bearer can equip.",
  "Seules les cartes qui en partagent au moins une sont proposées. Les Runes s'échangent lors d'un long repos.": "Only cards sharing at least one are offered. Runes are swapped during a long rest.",
  "3 au départ, +1 chaque fois que la Compagnie achève une saga (jusqu'à 8).": "3 at the start, +1 each time the Party completes a story (up to 8).",
  "Emplacements gagnés sur un Boss": "Slots won from a Boss", "Aucune.": "None.", "Tirer une Blessure": "Draw a Wound", "Choisir une Blessure": "Choose a Wound",
  "Ajustements": "Adjustments", "Pour un bonus que le manuel ne calcule pas (un effet de carte, une Forme, une décision du MJ).": "For a bonus the manual doesn't calculate (a card effect, a Form, a GM ruling).",
  "Aucune carte de ce type ne partage une affinité avec cette Vocation.": "No card of this type shares an affinity with this Calling.",
  "Réveiller": "Wake", "Changer": "Change", "Équiper": "Equip", "Retirer": "Remove", "Retiré.": "Removed.", "Nombre": "Count", "Guérir": "Heal", "Filtrer…": "Filter…",
  "Sac": "Pack", "Le Sac dépasse 8 pièces : laissez, donnez ou vendez ce qui dépasse (4.3).": "The Pack holds more than 8 pieces: leave, give or sell the extra (4.3).",
  "Sac vide.": "Pack empty.", "+ Carte": "+ Card", "+ Autre objet": "+ Other item", "Pierres runiques": "Runestones", "Vierge": "Blank", "Capturer": "Capture",
  "Libérer": "Release", "+ Pierre vierge": "+ Blank stone", "Retirer la pierre": "Remove the stone", "Or et babioles": "Gold and trinkets", "Or (po)": "Gold (gp)",
  "Babioles": "Trinkets", "Clés, lettres, trésors non magiques…": "Keys, letters, non-magical treasure…", "Autre objet": "Other item", "Ranger une carte": "Pack a card",
  "Rune capturée": "Captured Rune", "Pierre effacée : sa Rune est perdue.": "Stone wiped: its Rune is lost.",
  "La carte de Porteur (2.5) : qui il est au-delà de ses nombres.": "The Bearer card (2.5): who they are beyond their numbers.",
  "Âge": "Age", "Peuple": "Folk", "Apparence": "Look", "Personnalité": "Personality", "Ambition": "Ambition", "Peur": "Fear", "Passé": "Background",
  "Un par ligne : un nom, puis ce qui vous unit. Au moins un à la création.": "One per line: a name, then what ties you. At least one at creation.",
  "+ Lien": "+ Bond", "Brynja : une dette de vie": "Brynja: a life debt", "Revoir les idées": "See the ideas",
  "Campagne de l'Archipel : chaque personnage nomme ce qui le lie à au moins un autre membre du groupe.": "Archipelago campaign: each character names what ties them to at least one other member of the group.",
  "Aucune fiche liée. Dans « Fiches », créez un Porteur et choisissez cette campagne.": "No linked sheets. In “Sheets”, create a Bearer and choose this campaign.",
  "Ouvrir les fiches": "Open sheets", "Fiches des joueurs": "Player sheets",
  "Cet appareil n'a pas pu garder la fiche. Copiez son code pour ne pas la perdre.": "This device couldn't keep the sheet. Copy its code so you don't lose it.",
  "Votre accès à ce manuel ne permet pas d'enregistrer dans votre compte : la fiche est gardée sur cet appareil.": "Your access to this manual doesn't allow saving to your account: the sheet is kept on this device.",
  "La base est pleine : supprimez une fiche.": "The database is full: delete a sheet.",
  "Réussite": "Success", "Échec": "Failure", "Fait": "Done", "Pièce": "Piece",
  "Le reste des dégâts atteint vos PV maximum : le Porteur meurt (7.4).": "The remaining damage reaches your max HP: the Bearer dies (7.4).",
  "À 0 PV : Inconscient, tirez une Blessure, jets contre la mort (7.4).": "At 0 HP: Unconscious, draw a Wound, death saves (7.4).",
  "Court repos. Si vous avez récupéré des PV, lancez 1d8 : sur un 1, une Rune devient dormante.": "Short rest. If you regained HP, roll 1d8: on a 1, a Rune goes dormant.",
  "Long repos. Si vous avez récupéré des PV, lancez 1d4 : sur un 1, une Rune devient dormante.": "Long rest. If you regained HP, roll 1d4: on a 1, a Rune goes dormant.",
  "Convalescence : toutes les Blessures sont guéries.": "Downtime: every Wound is healed.",
  "sans armure : +4 m": "no armor: +10 ft",
  ": le matériel qu'il équipe et les": ": the gear they equip and the",
  "Aucun Porteur pour l'instant. Ajoutez les personnages des joueurs.": "No Bearers yet. Add the players' characters.",
  "Aucun objet. Notez ici le butin, les pierres runiques et la Réserve de la Compagnie.": "No items. Note the loot, Runestones and Party Stash here.",
  "Aucun objet. Le butin de la Compagnie apparaîtra ici.": "No items. The Party's loot will appear here.",
  "Aucune quête. Ajoutez la première quête de la saga.": "No quests. Add the story's first quest.",
  "Aucune campagne pour l'instant. Créez la première.": "No campaigns yet. Create the first one.",
  "Aucune campagne pour l'instant. Le MJ n'en a pas encore créé.": "No campaigns yet. The GM hasn't created one.",
  "Aucun chapitre.": "No chapters.",
  "Réglages": "Settings", "Narration du lore": "Lore narration", "Style": "Style", "Archipel": "Archipelago", "Papier & crayon": "Pen & paper", "Donjon": "Dungeon", "Brique et mousse": "Brick and moss", "Néon": "Neon", "Forêt sauvage : grands pins, sous-bois et rayons de lumière.": "Wild forest: tall pines, undergrowth and shafts of light.", "Cairns de randonnée, marguerites et lance-pierres.": "Trail cairns, daisies and slingshots.", "Les mines : roche, pioches, filons et pépites d'or.": "The mines: rock, pickaxes, gold veins and nuggets.", "Cartes de marins : roses des vents, océan et tempête.": "Sailors' charts: compass roses, ocean and storm.", "Lin, épis de blé et petite épée de paysan.": "Linen, wheat ears and a farmhand's short sword.", "Écarlate": "Scarlet", "Cyberpunk : nuit, grille, néons vert et rose.": "Cyberpunk: night, grid, green and pink neon.", "Cyberpunk rouge : noir profond et néon écarlate.": "Red cyberpunk: deep black and scarlet neon.", "Grosses pierres de château en ruine, mousse et lierre.": "Big ruined castle stones, moss and ivy.",
  "Nuit, givre et braise. Le style d'origine.": "Night, frost and embers. The original style.",
  "Feuille lignée, encre bleue, crayon et surligneur.": "Ruled paper, blue ink, pencil and highlighter.",
  "Parchemin, encre rouge et or, comme un vieux manuel de donjon.": "Parchment, red ink and gold, like an old dungeon manual.", "Une section à la fois": "One section at a time",
  "S'arrête à la fin de chaque section. Appuyez sur lecture pour passer à la suivante.": "Stops at the end of each section. Press play to go on to the next.",
  "Du début à la fin": "Start to finish", "Lit tout le lore sans s'arrêter. La pause reste possible.": "Reads the whole lore without stopping. You can still pause.",
  "Surligner le mot lu": "Highlight the word being read", "Le mot que la voix vient de dire est mis en évidence dans le texte.": "The word the voice has just said is highlighted in the text.",
  "Suivre la lecture": "Follow the reading", "La page défile pour garder le mot lu à l'écran. Elle s'arrête quelques secondes si vous faites défiler vous-même.": "The page scrolls to keep the word being read on screen. It holds off for a few seconds when you scroll yourself.",
  "Une section": "One section", "En continu": "Continuous", "Mode de lecture": "Playback mode",
  "Mode de lecture : une section à la fois": "Playback mode: one section at a time", "Mode de lecture : du début à la fin": "Playback mode: start to finish",
  "Contenu du jeu": "Game content", "Version en cours": "Running version", "Vérifier les nouvelles règles": "Check for rule updates", "+ Créer une campagne": "+ Create a campaign", "+ Créer mon Porteur": "+ Create my Bearer", "Aucune campagne pour l'instant. Le MJ n'en a pas encore créé : préparez votre Porteur en attendant.": "No campaigns yet. The GM hasn't created one: get your Bearer ready in the meantime.", "Version GitHub": "GitHub version", "publiée le": "published on",
  "Les nouveautés du dépôt (règles, cartes, adversaires) sont ajoutées au manuel automatiquement chaque jour. Ce bouton charge la dernière version publiée.": "New material from the repository (rules, cards, foes) is added to the manual automatically every day. This button loads the latest published version.",
  "Impossible de vérifier : connexion indisponible.": "Couldn't check: no connection.", "Nouvelle version du manuel : rechargement…": "New version of the manual: reloading…",
  "La mise à jour n'a pas pu être chargée. Réessayez.": "The update couldn't be loaded. Try again.",
  "Lancer les dés": "Roll dice",
  "📖 Ouvrir le livre": "📖 Open book", "vous": "you", "Liste": "List", "Carte": "Map", "🗺 Carte": "🗺 Map", "📍 Ajouter une étape": "📍 Add a stop", "Annuler": "Cancel", "Nous sommes ici": "We are here", "Plein écran": "Full screen", "Quitter le plein écran": "Exit full screen",
  "Chargement de la carte…": "Loading the map…", "Voir": "Show", "Revenir ici": "Return here", "Nouvelle étape": "New stop", "Modifier l'étape": "Edit stop", "Lieu": "Place", "Quand": "When",
  "Le nom sur la carte, ou ce que la Compagnie y a trouvé.": "The name on the map, or what the Company found there.", "Séance 3, jour 12, au solstice…": "Session 3, day 12, at the solstice…",
  "Épingle posée.": "Pin placed.", "Touchez la carte elle-même, pas le bord.": "Tap the map itself, not the edge.", "Épingle retirée.": "Pin removed.", "Touchez la carte à l'endroit où se trouve la Compagnie.": "Tap the map where the Company is.",
  "Aucune étape. Touchez « Ajouter une étape », puis l'endroit où commence l'aventure.": "No stops yet. Tap “Add a stop”, then the place where the adventure begins.",
  "Le MJ n'a pas encore placé d'épingle.": "The GM hasn't placed any pins yet.",
  "La carte n'a pas pu se charger : vérifiez la connexion, puis rouvrez l'onglet.": "The map couldn't load: check the connection, then reopen the tab.",
  "Pincez ou faites défiler pour zoomer. Touchez « Ajouter une étape », puis l'endroit où se trouve la Compagnie. Faites glisser une épingle pour la déplacer.": "Pinch or scroll to zoom. Tap “Add a stop”, then the place where the Company is. Drag a pin to move it.",
  "Pincez ou faites défiler pour zoomer. Le MJ place les épingles : le fil rouge suit le voyage de la Compagnie.": "Pinch or scroll to zoom. The GM places the pins: the red string follows the Company's journey.",

  "Utilisations · court repos": "Uses · short rest", "Utilisations · long repos": "Uses · long rest",

  "Français": "Français", "English": "English",
  "Vous êtes le MJ : vous voyez les fiches complètes. Les joueurs ne voient des autres que la vue publique (Vocation, équipement porté, blessures, état). Collez ici les codes que vos joueurs vous envoient : l'import met leur fiche à jour.": "You're the GM: you see full sheets. Players only see each other's public view (Calling, worn gear, wounds, condition). Paste here the codes your players send you: importing updates their sheet.",
  "Vos Porteurs restent sur cet appareil. Pour qu'ils apparaissent à la table, ouvrez une fiche, puis Options → Envoyer au MJ, et transmettez-lui le code. Les autres joueurs ne verront que la vue publique : Vocation, équipement porté, blessures, état. Votre or, votre Sac et vos notes privées restent à vous.": "Your Bearers stay on this device. To have them appear at the table, open a sheet, then Options → Send to the GM, and pass the code on. Other players will only see the public view: Calling, worn gear, wounds, condition. Your gold, your Pack and your private notes stay yours.",
  "Votre nom de joueur": "Your player name", "Montré à la table avec vos Porteurs et vos notes": "Shown at the table with your Bearers and notes",
  "Importer le code d'un joueur": "Import a player's code", "Fiches complètes": "Full sheets", "Fiche complète, visible par le MJ seul": "Full sheet, visible to the GM only",
  "Collez le code reçu. Ses Porteurs sont mis à jour (ou ajoutés), avec les notes et les entrées du carnet qu'il partage.": "Paste the code you received. Its Bearers are updated (or added), along with the notes and notebook entries it shares.",
  "Collez un code copié depuis une fiche, par exemple pour retrouver un Porteur sur un autre appareil.": "Paste a code copied from a sheet, for instance to get a Bearer back on another device.",
  "Vue publique : ce que la table voit de ce Porteur. Son or, son Sac, ses Runes et ses notes ne sont visibles que par son joueur et le MJ.": "Public view: what the table sees of this Bearer. Their gold, Pack, Runes and notes are visible only to their player and the GM.",
  "Indemne": "Unhurt", "Blessé": "Wounded", "Gravement blessé": "Badly wounded",
  "Envoyer au MJ": "Send to the GM", "Code de la fiche": "Sheet code", "Mettre à la table": "Put at the table", "Porteur mis à la table.": "Bearer put at the table.", "Joueur ": "Player",
  "Le code contient ce Porteur et vos notes partagées (« Moi et le MJ » ou « Toute la table »). Envoyez-le au MJ : en l'important, il met votre fiche à jour pour la table. Renvoyez-le après chaque séance.": "The code holds this Bearer and your shared notes (“Me and the GM” or “The whole table”). Send it to the GM: importing it updates your sheet for the table. Send it again after each session.",
  "Le code contient toute la fiche. Collez-le dans « Importer un code » sur un autre appareil.": "The code holds the whole sheet. Paste it into “Import a code” on another device.",
  "Notes et liens": "Notes and links", "Carnet": "Notebook", "Lieux": "Places", "Cartes de combat : décrivez un lieu, placez arbres, murs et tours, en plan ou en 3D.": "Battle maps: describe a place, set trees, walls and towers, as a plan or in 3D.", "Buts": "Goals", "Autres": "Other",
  "Le carnet de la Compagnie : notes et liens sur les personnages, les lieux, les objets et les buts. Chaque auteur choisit qui voit sa note.": "The Party's notebook: notes and links on characters, places, items and goals. Each author chooses who sees their note.",
  "Le carnet de la Compagnie : notes et liens sur les personnages, les lieux, les objets et les buts. Chaque auteur choisit qui voit sa note. Vos notes partagées partent avec le code que vous envoyez au MJ.": "The Party's notebook: notes and links on characters, places, items and goals. Each author chooses who sees their note. Your shared notes travel with the code you send the GM.",
  "Chercher une entrée, une note…": "Search an entry, a note…", "+ Note": "+ Note", "+ Entrée": "+ Entry", "Nouvelle entrée": "New entry", "Modifier l'entrée": "Edit entry",
  "Aucune entrée ne correspond. Essayez un autre mot, ou ajoutez une entrée.": "No entry matches. Try another word, or add an entry.", "Cette entrée n'existe plus.": "This entry no longer exists.", "← Carnet": "← Notebook",
  "Aucun lien. Ajoutez-en un avec une note.": "No links. Add one with a note.", "Aucune note.": "No notes.", "Mentionné dans": "Mentioned in",
  "Rattachez ce Porteur à une campagne (Options) pour lui ajouter des notes et des liens.": "Link this Bearer to a campaign (Options) to add notes and links.",
  "Nouvelle note": "New note", "Modifier la note": "Edit note", "Sur": "About", "Note": "Note", "Avec": "With", "Lien": "Link", "Visible par": "Visible to", "Genre": "Kind", "Description": "Description",
  "Par exemple : rival de · Hrafnkel, cherche · la tour d'Ommerath.": "For example: rival of · Hrafnkel, seeks · the tower of Ommerath.",
  "Écrivez une note ou ajoutez au moins un lien.": "Write a note or add at least one link.",
  "Moi seul": "Just me", "Moi et le MJ": "Me and the GM", "Toute la table": "The whole table",
  "Moi et le MJ (partagée par votre code)": "Me and the GM (shared through your code)", "Toute la table (partagée par votre code)": "The whole table (shared through your code)",
  "À envoyer au MJ": "To send to the GM", "Partagée": "Shared", "Un joueur": "A player", "Note enregistrée.": "Note saved.",
  "Note enregistrée sur cet appareil. Elle partira avec votre prochain code.": "Note saved on this device. It will go with your next code.",
  "Porteur": "Bearer", "Lore": "Lore", "Quête": "Quest", "Objet de la campagne": "Campaign item",
  "allié de": "ally of", "ami de": "friend of", "rival de": "rival of", "ennemi de": "enemy of", "famille de": "family of", "amoureux de": "in love with",
  "se méfie de": "distrusts", "a une dette envers": "owes a debt to", "travaille pour": "works for", "protège": "protects", "a trahi": "betrayed", "connaît": "knows",
  "vient de": "comes from", "vit à": "lives in", "se trouve à": "is found at", "possède": "owns", "cherche": "seeks", "veut": "wants", "craint": "fears", "autre lien": "other link",
};
/* Motifs : textes qui contiennent un nombre ou un nom */
const EN_RE = [
  [/^Fiche de (.+)$/, (m, n) => `${n}'s sheet`],
  [/^Trajet · (\d+) étapes?$/, (m, n) => `Route · ${n} stop${n > 1 ? "s" : ""}`],
  [/^Retour à « (.+) »\.$/, (m, n) => `Back to “${n}”.`],
  [/^Incompatible avec la Vocation \((.+)\)$/, (m, s) => `Not compatible with the Calling (${s})`],
  [/^du (\d{4}-\d\d-\d\d)$/, (m, d) => `of ${d}`],
  [/^Le manuel est à jour \((\w+)\)\.$/, (m, c) => `The manual is up to date (${c}).`],
  [/^Mis à jour vers (\w+)(?: : (.+))?\.$/, (m, c, n) => `Updated to ${c}${n ? ": " + n.replace(/cartes/, "cards").replace(/adversaires/, "foes").replace(/termes/, "terms") : ""}.`],
  [/^Rangs? (I{1,3}|IV|V)$/, (m, r) => `Rank ${r}`],
  [/^Rang (I{1,3}|IV|V) · (.+)$/, (m, r, x) => `Rank ${r} · ${x}`],
  [/^(\d+) sur (\d+)$/, (m, a, b) => `${a} of ${b}`], [/^sur (\d+)$/, (m, a) => `of ${a}`],
  [/^Question (\d+) sur (\d+)$/, (m, a, b) => `Question ${a} of ${b}`],
  [/^(\d+) liens?$/, (m, n) => `${n} link${n == 1 ? "" : "s"}`], [/^(\d+) passages?$/, (m, n) => `${n} passage${n == 1 ? "" : "s"}`],
  [/^(Main|Bijou|Objet|Rune|Pièce|Pierre) (\d+)$/, (m, w, n) => `${{ Main: "Hand", Bijou: "Jewelry", Objet: "Item", Rune: "Rune", Pièce: "Piece", Pierre: "Stone" }[w]} ${n}`],
  [/^(\d+)\/(\d+) pièces$/, (m, a, b) => `${a}/${b} pieces`],
  [/^(\d+) exemplaires dans le set\.$/, (m, n) => `${n} copies in the set.`],
  [/^(\d+) termes du jeu, avec leur nom anglais\.$/, (m, n) => `${n} game terms, with their French names.`],
  [/^Les termes du jeu, avec leur nom anglais\.$/, () => "The game terms, with their French names."],
  [/^(\d*) ?cartes : Vocations, matériel, Runes, sorts, Blessures\.$/, (m, n) => `${n ? n + " " : ""}cards: Callings, gear, Runes, spells, Wounds.`],
  [/^(\d*) ?cartes d'Adversaire, du rat géant au chef ogre\.$/, (m, n) => `${n ? n + " " : ""}foe cards, from the giant rat to the ogre chieftain.`],
  [/^Aucun passage ne contient « (.+) »\.$/, (m, q) => `No passage contains “${q}”.`],
  [/^Aucune fiche ne correspond à « (.+) »\. Essayez un autre mot, ou choisissez « Toutes »\.$/, (m, q) => `No entry matches “${q}”. Try another word, or choose “All”.`],
  [/^Indiquez « (.+) » avant d'enregistrer\.$/, (m, f) => `Fill in “${tr(f)}” before saving.`],
  [/^Connecté(?: : (.+))?\.?$/, (m, n) => n ? `Signed in: ${n}.` : "Signed in."],
  [/^Votre compte · (.+)$/, (m, n) => `Your account · ${n}`],
  [/^Fiche de (.+?)( \(modifiable par le MJ\)| · lecture seule)?$/, (m, n, x) => `${tr(n)}'s sheet${x ? (x.includes("MJ") ? " (the GM can edit)" : " · read-only") : ""}`],
  [/^joué par (.+)$/, (m, n) => `played by ${n}`],
  [/^Affinités de (.+)$/, (m, n) => `${n} affinities`],
  [/^Écouter la section (.+)$/, (m, s) => `Listen to section ${s}`], [/^Liens de (.+)$/, (m, s) => `Links of ${s}`],
  [/^(Réussite|Échec) (\d)$/, (m, w, n) => `${w === "Réussite" ? "Success" : "Failure"} ${n}`],
  [/^Blessure tirée : (.+)\.$/, (m, w) => `Wound drawn: ${w}.`],
  [/^(.+) retiré\. Rangez-le dans le Sac si vous le gardez\.$/, (m, c) => `${c} removed. Put it in your Pack if you keep it.`],
  [/^Toucher (.+)$/, (m, x) => `To hit ${x}`], [/^Dégâts (.+)$/, (m, x) => `Damage ${x}`], [/^Coût : (.+)$/, (m, x) => `Cost: ${x}`],
  [/^Voir le paquet : (.+)$/, (m, x) => `See the deck: ${x}`], [/^Vocation : (.+)$/, (m, x) => `Calling: ${x}`], [/^Carte : (.+)$/, (m, x) => `Card: ${x}`],
  [/^Trouvé : (.+)$/, (m, x) => `Found: ${x}`], [/^Récompense : (.+)$/, (m, x) => `Reward: ${x}`],
  [/^\+(\d+) temporaires$/, (m, n) => `+${n} temporary`], [/^×(\d+)$/, m => m],
  [/^(\d+) PV$/, (m, n) => `${n} HP`], [/^(\d+) m$/, m => m],
  [/^(.+) \(sans armure : \+4 m\)$/, (m, x) => `${x} (no armor: +10 ft)`],
  [/^\+ Note sur (.+)$/, (m, x) => `+ Note on ${x}`],
  [/^(\d+) note\(s\) et lien\(s\)$/, (m, n) => `${n} note(s) and link(s)`],
  [/^(\d+) Porteur\(s\) et (\d+) note\(s\) ou entrée\(s\) importés\.$/, (m, a, b) => `${a} Bearer(s) and ${b} note(s) or entries imported.`],
  [/^([→←]) (.+)$/, (m, a, x) => `${a} ${tr(x)}`],
  [/^Ouvrir : (.+)$/, (m, x) => `Open: ${tr(x)}`],
  [/^En anglais : (.+)$/, (m, x) => `In French: ${x}`], [/^du (\d{4}-\d{2}-\d{2})\.(.*)$/, (m, d, r) => `of ${d}.${r}`],
];
/* FOR, AGI, VOL et les autres sigles ne se traduisent que seuls */
const EN_SHORT = { "FOR": "STR", "AGI": "DEX", "VOL": "WIL", "MJ": "GM", "PJ": "PC", "PNJ": "NPC", "po": "gp" };

function tr(s) {
  if (LANG !== "en" || !s) return s;
  const m = s.match(/^(\s*)([\s\S]*?)(\s*)$/); const lead = m[1], core = m[2], trail = m[3];
  if (!core) return s;
  const one = c => {
    if (EN[c] !== undefined) return EN[c];
    if (EN_SHORT[c]) return EN_SHORT[c];
    for (const [re, fn] of EN_RE) { const x = c.match(re); if (x) return fn(...x); }
    const colon = c.match(/^(.*?)\s*:$/); if (colon && colon[1]) { const t = one(colon[1]); if (t !== null) return t + ":"; }
    const dot = c.match(/^[.,]\s*(.+)$/); if (dot) { const t = one(dot[1]); if (t !== null) return c[0] + " " + t; }
    const paren = c.match(/^\((.+)\)$/); if (paren) { const t = one(paren[1]); if (t !== null) return "(" + t + ")"; }
    return null;
  };
  let out = one(core);
  if (out === null && core.includes("·")) {
    const parts = core.split(/(\s*·\s*)/);  // garde les séparateurs
    const t = parts.map((p, i) => i % 2 || !p.trim() ? p : (one(p.trim()) ?? p));
    if (t.some((x, i) => x !== parts[i])) out = t.join("");
  }
  if (out === null) return s;
  return (out.startsWith(":") ? "" : lead) + out + trail;
}

/* ---------- Application au document ---------- */
const ORIG = new WeakMap();          // texte français d'origine, pour revenir en arrière
const ATTRS = ["placeholder", "aria-label", "title"];
const SKIP = "[data-noi18n], script, style, textarea";
function trNode(n) {
  if (n.nodeType === 3) {
    const p = n.parentElement; if (!p || p.closest(SKIP)) return;
    const fr = ORIG.has(n) && n.nodeValue === ORIG.get(n).en ? ORIG.get(n).fr : n.nodeValue;
    const en = tr(fr);
    if (en !== n.nodeValue) { ORIG.set(n, { fr, en }); n.nodeValue = en; }
  } else if (n.nodeType === 1) {
    if (n.closest("[data-noi18n], script, style")) return;
    ATTRS.forEach(a => { if (n.hasAttribute(a)) { const v = n.getAttribute(a), o = n.__i18n?.[a]; const fr = o && o.en === v ? o.fr : v; const en = tr(fr); if (en !== v) { n.__i18n = { ...(n.__i18n || {}), [a]: { fr, en } }; n.setAttribute(a, en); } } });
    const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, { acceptNode: x => x.nodeType === 1 && x.matches("[data-noi18n], script, style") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    let x; while ((x = w.nextNode())) { if (x.nodeType === 3) trNode(x); else ATTRS.forEach(a => { if (x.hasAttribute(a)) { const v = x.getAttribute(a), en = tr(v); if (en !== v) { x.__i18n = { ...(x.__i18n || {}), [a]: { fr: v, en } }; x.setAttribute(a, en); } } }); }
  }
}
function restoreFrench(root) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let x; while ((x = w.nextNode())) {
    if (x.nodeType === 3) { const o = ORIG.get(x); if (o && x.nodeValue === o.en) x.nodeValue = o.fr; }
    else if (x.__i18n) { Object.entries(x.__i18n).forEach(([a, o]) => { if (x.getAttribute(a) === o.en) x.setAttribute(a, o.fr); }); x.__i18n = null; }
  }
}
const i18nObserver = new MutationObserver(muts => {
  if (LANG !== "en") return;
  for (const m of muts) {
    if (m.type === "characterData") trNode(m.target);
    else if (m.type === "attributes") trNode(m.target);
    else m.addedNodes.forEach(trNode);
  }
});
function startI18n() {
  document.documentElement.lang = LANG;
  i18nObserver.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  if (LANG === "en") { trNode(document.body); document.title = tr("Porteurs · Manuel de jeu"); }
  document.querySelectorAll("[data-lang]").forEach(b => b.setAttribute("aria-pressed", b.dataset.lang === LANG));
}
