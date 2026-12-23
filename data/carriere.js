// =====================================================================
// CARRIÈRE F50 (Charles 22/12 22h42) : manager d'une écurie de F50. Tous les réglages ; calculs dans js/carriere.js.
// Écuries, équipiers et sponsors sont inventés. Argent en milliers d'euros (k€), gagné en courant : rien ne s'achète.
// [H] = hypothèse, à ajuster avec les retours de Charles.
// =====================================================================
(function (g) {
  const ILCA = g.ILCA = g.ILCA || {};
  ILCA.carriereData = {
    depart: { budget: 1500, notes: { barreur: 65, aile: 62, vol: 61, strat: 60, puis: 59 }, remplacant: 57 },
    gensMax: 9, grandsPrix: 6, manches: 3, jours: 3,
    points: [10, 8, 6, 5, 4, 3], doubleFinale: true,           // la dernière manche de la saison compte double

    // --- Les six postes à bord. poids : ce qui compte (t technique, p physique, m mental)
    postes: {
      barreur: { nom: ["Barreur", "Helm"], sous: ["Départs et tenue du cap", "Starts and steering"], poids: { t: 0.55, p: 0.1, m: 0.35 } },
      aile: { nom: ["Régleur d'aile", "Wing trimmer"], sous: ["Vitesse au près", "Upwind speed"], poids: { t: 0.65, p: 0.2, m: 0.15 } },
      vol: { nom: ["Contrôleur de vol", "Flight controller"], sous: ["Hauteur de vol, stabilité", "Ride height, stability"], poids: { t: 0.6, p: 0.05, m: 0.35 } },
      strat: { nom: ["Stratège", "Strategist"], sous: ["Lit le vent et choisit le côté", "Reads the wind, picks the side"], poids: { t: 0.35, p: 0.05, m: 0.6 } },
      puis: { nom: ["Équipier puissance", "Grinder"], sous: ["Manœuvres et relances", "Manoeuvres and power"], poids: { t: 0.2, p: 0.65, m: 0.15 } }
    },
    places: ["barreur", "aile", "vol", "strat", "puis1", "puis2"],
    horsPoste: 12,                                             // points perdus à un poste qui n'est pas le sien
    // part de chaque place et de chaque pièce dans chaque bout de course
    phases: {
      depart: { nom: ["Départ", "Start"], equipage: { barreur: 0.45, strat: 0.2, vol: 0.15, puis1: 0.1, puis2: 0.1 }, bateau: { coque: 0.4, foils: 0.3, elec: 0.15, aile: 0.15 } },
      pres: { nom: ["Près", "Upwind"], equipage: { aile: 0.3, strat: 0.25, barreur: 0.2, vol: 0.1, puis1: 0.075, puis2: 0.075 }, bateau: { aile: 0.45, foils: 0.25, coque: 0.15, elec: 0.15 } },
      portant: { nom: ["Portant", "Downwind"], equipage: { vol: 0.35, barreur: 0.2, strat: 0.2, aile: 0.15, puis1: 0.05, puis2: 0.05 }, bateau: { foils: 0.45, elec: 0.3, aile: 0.15, coque: 0.1 } }
    },
    segments: ["depart", "pres", "portant", "pres", "portant"],
    partEquipage: 0.6,                                         // le reste vient du bateau

    // --- Le bateau : niveau 1 à 6 par pièce ; prix pour passer au niveau suivant
    pieces: {
      foils: { nom: ["Foils", "Foils"], sous: ["Vitesse au portant et décollage", "Downwind speed and take-off"] },
      aile: { nom: ["Aile", "Wing"], sous: ["Vitesse au près", "Upwind speed"] },
      coque: { nom: ["Coques", "Hulls"], sous: ["Départs et petit temps", "Starts and light wind"] },
      elec: { nom: ["Commandes de vol", "Flight controls"], sous: ["Stabilité, moins de chutes", "Stability, fewer crashes"] }
    },
    prixPiece: [190, 320, 520, 820, 1250], notePiece: [50, 59, 68, 77, 86, 95],
    // --- La base : niveau 0 à 3
    base: {
      simu: { nom: ["Simulateur", "Simulator"], sous: ["L'équipage progresse plus vite", "The crew improves faster"], prix: [350, 650, 1000] },
      atelier: { nom: ["Atelier", "Workshop"], sous: ["Pièces 12 % moins chères par niveau, et deux chantiers par étape au niveau 2", "Parts 12% cheaper per level, two jobs per stop at level 2"], prix: [350, 650, 1000] },
      medical: { nom: ["Centre médical", "Medical centre"], sous: ["L'équipage récupère mieux", "The crew recovers better"], prix: [300, 550, 850] },
      academie: { nom: ["Académie", "Academy"], sous: ["Une place de jeune en formation par niveau", "One trainee place per level"], prix: [250, 500, 800] }
    },

    // --- Staff : un par métier, de 1 à 5 étoiles ; salaire en k€ par Grand Prix
    staff: {
      coach: { nom: ["Coach", "Coach"], sous: ["L'équipage progresse plus vite", "The crew improves faster"], effet: 0.12 },
      inge: { nom: ["Ingénieur en chef", "Chief engineer"], sous: ["Plus de points de recherche", "More research points"], effet: 1.2 },
      prepa: { nom: ["Préparateur physique", "Fitness coach"], sous: ["L'équipage récupère mieux", "The crew recovers better"], effet: 2.2 },
      com: { nom: ["Directeur commercial", "Commercial director"], sous: ["Sponsors plus généreux, plus de supporters", "Better sponsors, more fans"], effet: 0.05 }
    },
    salaireStaff: [25, 45, 75, 120, 180], signatureStaff: 2,

    // --- Recherche : quatre branches, à débloquer dans l'ordre avec les points gagnés à chaque Grand Prix
    // b : bonus de force par bout de course ; leger / fort : selon le vent ; chute : tenue du vol ; derive : gain de vitesse quand tu barres en 3D ; lecture : chance des choix du stratège
    recherche: {
      foils: [{ id: "f1", nom: ["Bords d'attaque polis", "Polished leading edges"], pr: 6, b: { portant: 1 } }, { id: "f2", nom: ["Noyau en titane", "Titanium core"], pr: 10, b: { portant: 1.6 } }, { id: "f3", nom: ["Volets actifs", "Active flaps"], pr: 16, b: { portant: 1.4 }, derive: 0.88 }, { id: "f4", nom: ["Foils asymétriques", "Asymmetric foils"], pr: 24, b: { pres: 1.6, portant: 1.6 } }],
      aile: [{ id: "a1", nom: ["Fente réglable", "Adjustable slot"], pr: 6, b: { pres: 1 } }, { id: "a2", nom: ["Vrillage piloté", "Controlled twist"], pr: 10, b: { pres: 1.6 } }, { id: "a3", nom: ["Film tendu à chaud", "Heat-shrunk film"], pr: 16, b: { pres: 1.4, portant: 0.8 } }, { id: "a4", nom: ["Volet à trois éléments", "Three-element flap"], pr: 24, b: { pres: 1.8, portant: 1.2 } }],
      coque: [{ id: "c1", nom: ["Bras carénés", "Faired beams"], pr: 6, b: { depart: 1.4 } }, { id: "c2", nom: ["Coques allégées", "Lightened hulls"], pr: 10, b: { depart: 1.4 }, leger: 1.2 }, { id: "c3", nom: ["Fuseaux affinés", "Slimmer pods"], pr: 16, b: { pres: 1 }, leger: 1.6 }, { id: "c4", nom: ["Étraves perce-vagues", "Wave-piercing bows"], pr: 24, b: { depart: 1.5 }, fort: 2.2 }],
      elec: [{ id: "e1", nom: ["Capteurs de hauteur", "Height sensors"], pr: 6, derive: 0.9 }, { id: "e2", nom: ["Prévision de risée", "Gust prediction"], pr: 10, lecture: 0.05 }, { id: "e3", nom: ["Vol assisté", "Assisted flight"], pr: 16, derive: 0.86, chute: 0.6 }, { id: "e4", nom: ["Jumeau numérique", "Digital twin"], pr: 24, b: { depart: 1, pres: 1, portant: 1 }, chute: 0.7 }]
    },
    pointsRecherche: { base: 2, rang: [3, 2, 2, 1, 1, 1] },

    // --- Réglage du jour : aile et foils selon la prévision (comme les vraies ailes modulaires : petite, moyenne, grande)
    ailes: [{ id: "S", nom: ["Petite, 18 m", "Small, 18 m"], sous: ["Plus de 19 nds", "Over 19 kn"] }, { id: "M", nom: ["Moyenne, 24 m", "Medium, 24 m"], sous: ["12 à 19 nds", "12 to 19 kn"] }, { id: "L", nom: ["Grande, 29 m", "Large, 29 m"], sous: ["Moins de 12 nds", "Under 12 kn"] }],
    foilsJour: [{ id: "brise", nom: ["Foils de brise", "Breeze foils"], sous: ["Plus de 15 nds", "Over 15 kn"] }, { id: "leger", nom: ["Foils de petit temps", "Light-air foils"], sous: ["Moins de 15 nds", "Under 15 kn"] }],
    reglage: { aileFausse: 3, foilsFaux: 1.8, juste: 1.2, incertitude: 3.5 },

    // --- Académie : jeunes en formation (une place par niveau du bâtiment)
    academie: { progres: 1.15, chance: 0.6 },

    // --- Supporters (en milliers) et boutique
    supporters: { depart: 12, parRang: [9, 6, 3, 1, -1, -3], boutique: 1.1, max: 400 },

    // --- Défi de chaque Grand Prix
    defis: [
      { k: "bat", txt: ["Finis devant {r}", "Finish ahead of {r}"], x: 130, pr: 1 }, { k: "manche", txt: ["Gagne une manche", "Win a race"], x: 160, pr: 2 }, { k: "podium", txt: ["Monte sur le podium", "Make the podium"], x: 150, pr: 1 },
      { k: "droit", txt: ["Aucun chavirage du week-end", "No capsizes all weekend"], x: 90, pr: 1 }, { k: "top4", txt: ["Toutes les manches dans les quatre premiers", "Top four in every race"], x: 170, pr: 2 }, { k: "dernier", txt: ["Jamais dernier d'une manche", "Never last in a race"], x: 80, pr: 1 }
    ],

    // --- Conférence de presse avant le Grand Prix. ton : effets communs plus bas. {r} = l'écurie visée, {l} = le lieu, {b} = ton barreur
    tons: { confiant: { nom: ["Confiant", "Confident"], moral: 4, fans: 2, attente: 1 }, humble: { nom: ["Humble", "Humble"], moral: 1, argent: 35 }, provoc: { nom: ["Provocateur", "Provocative"], moral: 2, fans: 6, rel: -18, cible: 1.5 } },
    presse: [
      { q: ["{r} dit que ton équipe n'a rien à faire ici. Une réponse ?", "{r} says your team doesn't belong here. Your answer?"], r: { confiant: ["On répondra sur l'eau, et on sera devant.", "We'll answer on the water, and we'll be ahead."], humble: ["Ils ont plus de titres que nous. On apprend.", "They have more titles than us. We're learning."], provoc: ["Ils parlent beaucoup pour des gens qui virent aussi mal.", "They talk a lot for people who tack that badly."] } },
      { q: ["À quoi doit-on s'attendre ce week-end ?", "What should we expect this weekend?"], r: { confiant: ["À nous voir sur le podium.", "To see us on the podium."], humble: ["À un gros plateau. Chaque point sera dur à prendre.", "A strong fleet. Every point will be hard-earned."], provoc: ["À voir {r} regarder notre tableau arrière.", "To see {r} staring at our transom."] } },
      { q: ["Ton barreur, {b}, est-ce le bon choix ?", "Your helm, {b}, is it the right choice?"], r: { confiant: ["Je n'échangerais contre personne.", "I wouldn't trade for anyone."], humble: ["On progresse ensemble, course après course.", "We're growing together, race after race."], provoc: ["Demandez plutôt à {r} qui tient la barre chez eux.", "Better ask {r} who is steering over there."] } },
      { q: ["Le vent s'annonce difficile. Ton bateau est-il prêt ?", "The wind looks tricky. Is your boat ready?"], r: { confiant: ["Il est prêt, l'atelier a fait un travail énorme.", "It is, the shop did a huge job."], humble: ["On a encore des choses à régler.", "We still have things to sort out."], provoc: ["Plus prêt que celui de {r}, ça c'est sûr.", "Readier than {r}'s, that's for sure."] } },
      { q: ["On parle d'argent facile dans ton écurie. Tu confirmes ?", "People talk about easy money in your team. True?"], r: { confiant: ["Chaque euro va dans le bateau, et ça se verra.", "Every euro goes into the boat, and it will show."], humble: ["On fait avec ce qu'on a, comme tout le monde.", "We make do with what we have, like everyone."], provoc: ["Si on avait le budget de {r}, on gagnerait tout.", "With {r}'s budget we'd win everything."] } },
      { q: ["Un mot pour les supporters qui sont venus ?", "A word for the fans who came?"], r: { confiant: ["Vous n'avez pas fait la route pour rien.", "You didn't travel for nothing."], humble: ["Merci. On va tout donner pour vous.", "Thank you. We'll give it all for you."], provoc: ["Couvrez ceux de {r}, ils vont avoir froid derrière.", "Lend {r}'s fans a coat, it's cold back there."] } },
      { q: ["Ton équipe chavire-t-elle trop ?", "Does your team capsize too often?"], r: { confiant: ["On vole haut, et on assume.", "We fly high and we own it."], humble: ["On travaille le vol tous les jours.", "We work on flight every day."], provoc: ["{r} ne chavire pas : ils ne volent pas.", "{r} never capsize: they never fly."] } },
      { q: ["Que vise l'écurie cette saison ?", "What's the team's target this season?"], r: { confiant: ["Le titre, et je le dis sans trembler.", "The title, no hesitation."], humble: ["Tenir l'objectif de la direction.", "Meeting the board's target."], provoc: ["Finir devant {r}, le reste est un bonus.", "Beating {r}. The rest is a bonus."] } }
    ],

    // --- Trophées de carrière
    trophees: {
      manche: ["Première manche gagnée", "First race win"], podium: ["Premier podium", "First podium"], gp: ["Premier Grand Prix gagné", "First Grand Prix win"], triple: ["Trois manches sur trois", "Three races out of three"], titre: ["Champion du monde", "World champion"], double: ["Deux titres de suite", "Back-to-back titles"],
      star: ["Un équipier à 90", "A 90-rated sailor"], bateau: ["Une pièce au niveau 6", "A level 6 part"], recherche: ["Une branche de recherche terminée", "A completed research branch"], formation: ["Un jeune de l'académie à 80", "An academy graduate at 80"], foule: ["100 000 supporters", "100,000 fans"], riche: ["5 M€ en caisse", "€5M in the bank"], ligne: ["Un Grand Prix en ligne gagné", "An online Grand Prix win"]
    },
    difficultes: { facile: { nom: ["Tranquille", "Relaxed"], d: -4 }, normal: { nom: ["Compétition", "Competition"], d: 0 }, legende: { nom: ["Légende", "Legend"], d: 5 } },

    // --- Livrée : trois couleurs et un motif (js/details.js, voile et flancs du F50)
    motifs: { bandes: ["Bandes", "Stripes"], eclair: ["Éclair", "Bolt"], vagues: ["Vagues", "Waves"], damier: ["Damier", "Checks"], fondu: ["Dégradé", "Fade"], uni: ["Uni", "Plain"] },

    // --- Ce qu'on fait des trois jours entre deux Grands Prix
    travaux: {
      depart: { nom: ["Départs lancés", "Timed starts"], sous: ["Barreur et stratège progressent, meilleur départ au prochain Grand Prix", "Helm and strategist improve, better start next time"], prix: 50, qui: ["barreur", "strat"], bonus: { depart: 3 }, forme: -4 },
      vol: { nom: ["Vol dans la brise", "Flying in breeze"], sous: ["Contrôleur de vol et régleur progressent, meilleur portant", "Flight controller and trimmer improve, better downwind"], prix: 50, qui: ["vol", "aile"], bonus: { portant: 3 }, forme: -4 },
      manoeuvres: { nom: ["Virements en série", "Tacking drills"], sous: ["Les deux équipiers puissance et le barreur progressent, meilleur près", "Grinders and helm improve, better upwind"], prix: 50, qui: ["puis1", "puis2", "barreur"], bonus: { pres: 3 }, forme: -6 },
      repos: { nom: ["Repos", "Rest"], sous: ["Tout le monde récupère", "Everyone recovers"], prix: 0, forme: 14, moral: 4 },
      sponsor: { nom: ["Journée des partenaires", "Sponsor day"], sous: ["Des invités à bord, un peu fatigant", "Guests on board, a bit tiring"], prix: -170, forme: -3 }
    },

    // --- Argent
    salaire: { base: 38, note: 60, pente: 11.5 },                // k€ par Grand Prix : 38 à 60 de note, 90 à 70, 215 à 80, 515 à 90 [H]
    primeSignature: 4,                                         // × le salaire
    primesGP: [600, 450, 330, 240, 170, 120], primesSaison: [1600, 1200, 900, 650, 450, 300],
    voyage: 60, reparation: 110,                               // par Grand Prix ; par chavirage
    sponsors: [
      { id: "sur", nom: ["Voilerie Bleue", "Blue Sail Loft"], sous: ["Paie bien, quoi qu'il arrive", "Pays well, whatever happens"], fixe: 450, bonus: 0, rang: 0 },
      { id: "podium", nom: ["Sel et Vent", "Salt & Wind"], sous: ["Un bonus à chaque podium", "A bonus for every podium"], fixe: 335, bonus: 240, rang: 3 },
      { id: "gagne", nom: ["Groupe Horizon", "Horizon Group"], sous: ["Veut des victoires", "Wants wins"], fixe: 230, bonus: 560, rang: 1 }
    ],
    renommee: 0.13,                                            // les sponsors paient 16 % de plus par cran de renommée (0 à 6)
    objectifs: [5, 4, 3, 2, 1], primeObjectif: 500,            // place demandée en saison 1, 2, 3… puis la première

    // --- Équipiers
    forme: { course: [15, 23], recup: 11, medical: 5, effet: 0.15 },   // perte par Grand Prix ; reprise entre deux ; à 0 de forme on perd 15 % de sa note
    progres: { course: 0.45, stage: 1.7, simu: 0.25 },
    // prénoms : un masculin, un féminin, et ainsi de suite (le portrait en tient compte)
    prenoms: { FRA: ["Malo", "Enora", "Titouan", "Maëlle", "Loïc", "Solène", "Goulven", "Lise", "Armel", "Margaux"], GBR: ["Alfie", "Poppy", "Rory", "Isla", "Ewan", "Tess", "Callum", "Freya", "Jago", "Nell"], ITA: ["Nico", "Chiara", "Dario", "Alba", "Vito", "Livia", "Elio", "Marta", "Sandro", "Greta"], ESP: ["Iker", "Noa", "Unai", "Lola", "Biel", "Aina", "Pau", "Carme", "Hugo", "Irati"], DEN: ["Aksel", "Freja", "Mads", "Signe", "Bo", "Liv", "Emil", "Karla", "Villads", "Astrid"], SWE: ["Elis", "Tuva", "Nils", "Ebba", "Arvid", "Moa", "Hugo", "Saga", "Sixten", "Linnea"], NZL: ["Tane", "Mia", "Reuben", "Aroha", "Finn", "Kiri", "Wiremu", "Hana", "Josh", "Ngaire"], AUS: ["Jarrah", "Matilda", "Coen", "Billie", "Darcy", "Tully"], GER: ["Jonte", "Frieda", "Lasse", "Merle", "Ole", "Wiebke"] },
    noms: { FRA: ["Kerouédan", "Lestrade", "Vauquelin", "Brizeux", "Corbière", "Trévignon", "Quéméner", "Dartois", "Hautecombe", "Le Goasduff"], GBR: ["Harrowgate", "Penhallow", "Whitlock", "Ashdown", "Merrick", "Thornby", "Kestrel", "Fairlead", "Trevose", "Marchbank"], ITA: ["Bellomare", "Ventura", "Scogliera", "Marenghi", "Portolano", "Brezza", "Cavalmare", "Lanterna", "Grecale", "Tramonti"], ESP: ["Marlasca", "Ventosa", "Rocamar", "Arrizabal", "Solrius", "Peñalba", "Galerna", "Montserra", "Tramuntana", "Oleaga"], DEN: ["Vesterhav", "Nordby", "Klitgaard", "Strandvig", "Havmand", "Fjordby", "Skagerlund", "Bølgegaard", "Lyngsø", "Marstrand"], SWE: ["Skärholm", "Vindmark", "Sjölund", "Ekvall", "Strömsund", "Havsberg", "Skärlund", "Sundvall", "Vågström", "Holmqvist"], NZL: ["Tasker", "Waimarie", "Blackridge", "Harbourn", "Southall", "Kauri", "Hauraki", "Waitemata", "Coldstream", "Ransley"], AUS: ["Reefton", "Coolabah", "Saltmarsh", "Banksia", "Wattle", "Driftwood"], GER: ["Kielmann", "Wattenrat", "Brise", "Hafenstein", "Windhorst", "Seebald"] },

    // --- Les cinq écuries rivales (force de la saison 1, profil : départ, près, portant)
    rivaux: [
      { id: "r1", nom: "Fjord Racing", nation: "DEN", numero: "7", coul: "#C8102E", coulB: "#8E1230", force: 77, profil: [2, 0, 1], patron: "Signe Vesterhav", trait: ["Froide, précise, ne laisse rien au hasard", "Cold, precise, leaves nothing to chance"], c: "froid" },
      { id: "r2", nom: "Kauri Foils", nation: "NZL", numero: "11", coul: "#1B1D1F", coulB: "#8A9299", force: 73, profil: [-2, 1, 3], patron: "Tane Blackridge", trait: ["Beau joueur, redoutable quand ça souffle", "A good sport, fearsome when it blows"], c: "gentil" },
      { id: "r3", nom: "Thames Wing", nation: "GBR", numero: "4", coul: "#0E5AA7", coulB: "#7FD1E8", force: 70, profil: [3, 1, -3], patron: "Rory Penhallow", trait: ["Grande gueule, adore les micros", "Loud, loves a microphone"], c: "gueule" },
      { id: "r4", nom: "Alba Marina", nation: "ITA", numero: "23", coul: "#2A9D4B", coulB: "#B7F34A", force: 67, profil: [0, 3, -2], patron: "Livia Marenghi", trait: ["Calculatrice, surveille le marché", "Calculating, always watching the market"], c: "malin" },
      { id: "r5", nom: "Costa Brisa", nation: "ESP", numero: "18", coul: "#F0B400", coulB: "#F7E3A1", force: 62, profil: [1, -3, 2], patron: "Unai Ventosa", trait: ["Jeune et pressé, tente tout", "Young and in a hurry, tries everything"], c: "fou" }
    ],
    progresRivaux: [1.5, 3.5], copie: [0.75, 0.6, 0.45, 0.35, 0.25], forceMax: 97,                     // points de force gagnés par saison ; part de ton avance qu'ils rattrapent (meilleur rival d'abord)
    couleurs: ["#1D58B0", "#E4570B", "#C8102E", "#2A9D4B", "#7B3FB5", "#1B8FB3", "#F0B400", "#1B1D1F"],

    // --- Course dirigée à la radio (accéléré) : hasard par bout de course, et choix du manager
    hasard: 2.5, poidsForce: 0.22,
    // options : poste qui joue le coup, chance de base (note 70), gain et perte en points de course ; chute = chavirage possible si raté
    situations: [
      { ph: "depart", txt: ["Une minute avant le départ, il reste un trou tout au vent de la ligne.", "One minute to go, there is a gap at the windward end."], o: [{ t: ["On prend le trou", "Take the gap"], poste: "barreur", p: 0.5, g: 5, l: 4 }, { t: ["Milieu de ligne, lancé", "Mid-line, full speed"], poste: "vol", p: 0.66, g: 2.6, l: 2 }, { t: ["En retrait, sans risque", "Hold back, no risk"], poste: "strat", p: 0.88, g: 0.6, l: 0.8 }] },
      { ph: "depart", txt: ["Deux écuries se marquent à la bouée. La voie est libre derrière elles.", "Two teams are locked together at the pin. There is room behind them."], o: [{ t: ["On passe derrière et on lofe", "Duck behind and head up"], poste: "barreur", p: 0.6, g: 3.4, l: 2.6 }, { t: ["On force le passage au milieu", "Force our way through"], poste: "puis", p: 0.4, g: 6, l: 5, chute: 0.15 }, { t: ["On part à l'autre bout", "Start at the other end"], poste: "strat", p: 0.62, g: 2.6, l: 2 }] },
      { ph: "pres", txt: ["Le stratège voit une risée arriver par la droite. La flotte part à gauche.", "The strategist sees a gust on the right. The fleet goes left."], o: [{ t: ["À droite, tout de suite", "Go right, now"], poste: "strat", p: 0.52, g: 5.5, l: 3.6 }, { t: ["On suit la flotte", "Stay with the fleet"], poste: "aile", p: 0.8, g: 1, l: 1 }] },
      { ph: "pres", txt: ["Le vent refuse de huit degrés.", "The wind heads you by eight degrees."], o: [{ t: ["On vire dans la bascule", "Tack on the shift"], poste: "puis", p: 0.64, g: 3.4, l: 2.4 }, { t: ["On attend confirmation", "Wait and see"], poste: "strat", p: 0.55, g: 2.4, l: 2.4 }] },
      { ph: "pres", txt: ["Un F50 te couvre et te donne de l'air sale.", "An F50 is sitting on your wind."], o: [{ t: ["Double virement pour se dégager", "Double tack to break free"], poste: "puis", p: 0.52, g: 4.4, l: 3 }, { t: ["On abat et on passe dessous à fond", "Bear away and power through"], poste: "aile", p: 0.6, g: 3, l: 2.4 }, { t: ["On patiente", "Be patient"], poste: "strat", p: 0.85, g: 0.4, l: 1 }] },
      { ph: "pres", txt: ["Porte au vent : la bouée de gauche est plus proche, celle de droite est libre.", "Windward gate: the left mark is closer, the right one is clear."], o: [{ t: ["Gauche, au contact", "Left, in traffic"], poste: "barreur", p: 0.5, g: 4.4, l: 3.6 }, { t: ["Droite, en vitesse", "Right, at full speed"], poste: "vol", p: 0.68, g: 2.4, l: 1.8 }] },
      { ph: "portant", txt: ["Grosse risée dans l'aile : le bateau monte à cinquante nœuds.", "Big gust in the wing: the boat hits fifty knots."], o: [{ t: ["On garde tout, on vole haut", "Keep it all, fly high"], poste: "vol", p: 0.5, g: 6, l: 4.5, chute: 0.3 }, { t: ["On descend un peu les foils", "Lower the foils a touch"], poste: "vol", p: 0.76, g: 2.2, l: 1.6 }, { t: ["On ouvre l'aile", "Open the wing"], poste: "aile", p: 0.9, g: 0.3, l: 0.6 }] },
      { ph: "portant", txt: ["Tu peux empanner tôt pour l'intérieur à la porte, ou aller au bout du bord.", "You can gybe early for the inside at the gate, or sail the full leg."], o: [{ t: ["Empannage en vol, maintenant", "Foiling gybe, now"], poste: "puis", p: 0.54, g: 4.6, l: 3.4, chute: 0.1 }, { t: ["Jusqu'au bout du bord", "Sail the full leg"], poste: "strat", p: 0.66, g: 2.2, l: 1.8 }] },
      { ph: "portant", txt: ["La mer se lève et le bateau tape. L'équipage fatigue.", "The sea is building and the boat is slamming. The crew is tiring."], o: [{ t: ["On pousse encore", "Keep pushing"], poste: "puis", p: 0.5, g: 5, l: 4, chute: 0.18 }, { t: ["On cherche l'eau plate près de terre", "Find flat water inshore"], poste: "strat", p: 0.6, g: 3, l: 2.2 }, { t: ["On assure le vol", "Fly it safe"], poste: "vol", p: 0.88, g: 0.6, l: 0.8 }] },
      { ph: "portant", txt: ["Dernier bord. Le bateau de devant est à deux longueurs.", "Last leg. The boat ahead is two lengths away."], o: [{ t: ["On l'attaque au vent", "Attack to windward"], poste: "barreur", p: 0.48, g: 5, l: 3 }, { t: ["On feinte l'empannage", "Fake a gybe"], poste: "barreur", p: 0.56, g: 3.4, l: 2.2 }, { t: ["On défend notre place", "Defend our place"], poste: "vol", p: 0.84, g: 0.6, l: 0.8 }] }
    ],

    // --- Course en 3D : tu barres ton F50. Vitesse des rivaux selon l'écart de force entre écuries (1 = comme toi) [H]
    direct: { perfBase: 0.99, perfPente: 0.0018, perfRecherche: 0.03, perfMin: 0.965, perfMax: 1.025, course: { parcours: "banane", longueur: 300, tours: 2, procedure: 1, manchesEau: 1 } },
    // --- Messages des patrons rivaux : après une course où tu les bats (perd) ou l'inverse (gagne)
    mots: {
      froid: { gagne: ["Résultat conforme à nos calculs. Les vôtres sont à revoir.", "Result as calculated. Yours need work."], perd: ["Nous analyserons les données. Cela ne se reproduira pas.", "We will study the data. It won't happen again."] },
      gentil: { gagne: ["Belle bagarre. Vous progressez, continuez comme ça.", "Great fight. You're improving, keep it up."], perd: ["Chapeau, vous étiez au-dessus. On remet ça bientôt.", "Hats off, you were better. Let's go again soon."] },
      gueule: { gagne: ["On vous avait gardé une place derrière. Confortable ?", "We saved you a spot behind us. Comfy?"], perd: ["Profitez bien de la photo, c'est la dernière.", "Enjoy the picture, it's your last one."] },
      malin: { gagne: ["Votre meilleur équipier s'ennuie chez vous, non ?", "Your best sailor looks bored, no?"], perd: ["Bien joué. J'ai noté quelques noms dans votre équipage.", "Well played. I wrote down a few names from your crew."] },
      fou: { gagne: ["J'ai tout tenté et c'est passé ! Incroyable !", "I tried everything and it worked! Unreal!"], perd: ["La prochaine fois j'attaque encore plus fort.", "Next time I attack even harder."] }
    },
    chanceEvenement: 0.8,

    // --- Écuries en ligne (serveur/ecuries.js, js/ecuriesjeu.js) : durées en secondes, couvrir = le coup tactique joué une fois par manche
    ligne: { max: 6, attente: 25, reglage: 30, choix: 14, coup: 3.4, nav: 3, manche: 12, absent: 60, couvre: { perte: 3.2, cout: 0.9 }, bots: [0, 2, 0, -2, -4, -6],
      lieux: ["marseille", "hyeres", "garda", "la-rochelle", "palma", "le-havre", "kiel"], gains: [140, 110, 85, 65, 50, 40], fans: [8, 5, 3, 2, 1, 0], pr: 1 }
  };
})(typeof window !== "undefined" ? window : globalThis);
