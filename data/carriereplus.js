// =====================================================================
// CARRIÈRE F50, LA SUITE (Charles 23/12 10h26 : « encore plus poussé, beaucoup plus d'options ») : réglages et textes.
// Complète data/carriere.js ; règles dans js/carriereplus.js, écrans dans js/carriereplusjeu.js.
// Une écurie d'avant la v1.89 garde tout : js/carriereplus.js (completer) ajoute seulement ce qui manque.
// Argent en k€. [H] = hypothèse, à ajuster avec les retours de Charles.
// =====================================================================
(function (g) {
  const D = g.ILCA.carriereData;
  Object.assign(D, {
    // --- Manager : expérience, niveaux, talents (un point par niveau, à prendre dans l'ordre de chaque colonne)
    manager: { niveauMax: 16, palier: [60, 28], gp: [60, 45, 35, 26, 18, 12], manche: 8, defi: 15, titre: 150, objectif: 60,   // palier : 60, puis 28 de plus par niveau
      passe: { gpCouru: 14, manche: 6, podium: 14, gp: 20, titre: 120 } },   // expérience donnée aux anciennes écuries pour ce qu'elles ont déjà fait
    talents: {
      meneur: { nom: ["Meneur", "Leader"], l: [
        { id: "m1", nom: ["Parler vrai", "Straight talk"], sous: ["Une défaite pèse deux fois moins sur le moral", "Defeats hurt morale half as much"] },
        { id: "m2", nom: ["Pédagogue", "Teacher"], sous: ["L'équipage progresse 12 % plus vite", "The crew improves 12% faster"] },
        { id: "m3", nom: ["Hygiène de vie", "Healthy living"], sous: ["Trois points de forme en plus entre deux courses", "Three more fitness points between races"] },
        { id: "m4", nom: ["Semaine bien remplie", "Busy week"], sous: ["Une journée libre de plus avant chaque Grand Prix", "One more free day before each Grand Prix"] },
        { id: "m5", nom: ["Esprit d'équipe", "Team spirit"], sous: ["L'entente à bord monte deux fois plus vite", "Crew chemistry grows twice as fast"] }] },
      negoc: { nom: ["Négociateur", "Dealmaker"], l: [
        { id: "n1", nom: ["Fin négociateur", "Sharp dealer"], sous: ["Primes de signature 10 % moins chères", "Signing fees 10% cheaper"] },
        { id: "n2", nom: ["Carnet d'adresses", "Address book"], sous: ["Sponsors et partenaires paient 6 % de plus", "Sponsors and partners pay 6% more"] },
        { id: "n3", nom: ["Achats groupés", "Bulk buying"], sous: ["Pièces et bâtiments 8 % moins chers", "Parts and buildings 8% cheaper"] },
        { id: "n4", nom: ["Contrats malins", "Smart contracts"], sous: ["Salaires demandés 8 % plus bas", "Wage demands 8% lower"] },
        { id: "n5", nom: ["Actionnaires", "Shareholders"], sous: ["60 k€ de plus à chaque Grand Prix", "€60k more at every Grand Prix"] }] },
      tact: { nom: ["Tacticien", "Tactician"], l: [
        { id: "t1", nom: ["Coup d'œil", "Sharp eye"], sous: ["Tes choix en course réussissent 3 % plus souvent", "Your race calls succeed 3% more often"] },
        { id: "t2", nom: ["Oreille météo", "Weather ear"], sous: ["Prévision de vent bien plus précise", "Much sharper wind forecast"] },
        { id: "t3", nom: ["Limiter la casse", "Damage control"], sous: ["Le premier choix raté d'une manche coûte moitié moins", "The first failed call of a race costs half"] },
        { id: "t4", nom: ["Radio ouverte", "Open radio"], sous: ["Un quatrième choix par manche", "A fourth call per race"] },
        { id: "t5", nom: ["Instinct", "Instinct"], sous: ["Encore 3 % sur tes choix, et un essai libre de plus", "Another 3% on your calls, and one more practice run"] }] }
    },

    // --- Missions de carrière : toujours trois en cours, la suivante arrive quand on touche la récompense. k : compteur (js/carriereplus.js)
    missions: [
      { id: "a1", k: "travaux", n: 3, txt: ["Fais travailler l'équipage trois journées", "Train the crew for three days"], x: 60, xp: 20 }, { id: "a2", k: "essais", n: 1, txt: ["Fais les essais libres avant une course", "Run free practice before a race"], x: 60, xp: 20 }, { id: "a3", k: "capitaine", n: 1, txt: ["Nomme un capitaine", "Name a captain"], x: 50, xp: 20 },
      { id: "a4", k: "manches", n: 1, txt: ["Gagne une manche", "Win a race"], x: 120, xp: 30 }, { id: "a5", k: "partenaires", n: 1, txt: ["Signe un partenaire", "Sign a partner"], x: 80, xp: 25 }, { id: "a6", k: "podiums", n: 1, txt: ["Monte sur un podium de Grand Prix", "Reach a Grand Prix podium"], x: 150, pr: 2, xp: 40 },
      { id: "b1", k: "bateau", n: 10, txt: ["Totalise 10 niveaux sur les quatre pièces du bateau", "Reach 10 combined part levels"], x: 150, pr: 2, xp: 35 }, { id: "b2", k: "staff", n: 3, txt: ["Emploie trois membres du staff", "Employ three staff members"], x: 100, xp: 30 }, { id: "b3", k: "record", n: 48, txt: ["Dépasse 48 nœuds au record de vitesse", "Beat 48 knots in the speed record"], x: 120, xp: 35 },
      { id: "b4", k: "duels", n: 1, txt: ["Gagne un duel contre une écurie rivale", "Win a duel with a rival team"], x: 100, xp: 30 }, { id: "b5", k: "gp", n: 1, txt: ["Gagne un Grand Prix", "Win a Grand Prix"], x: 250, pr: 3, xp: 60 }, { id: "b6", k: "note", n: 75, txt: ["Aie un équipier noté 75", "Have a sailor rated 75"], x: 120, xp: 35 },
      { id: "c1", k: "base", n: 6, txt: ["Construis 6 niveaux de bâtiments", "Build 6 building levels"], x: 200, xp: 45 }, { id: "c2", k: "parfaits", n: 1, txt: ["Trouve le réglage parfait aux essais libres", "Find the perfect setup in practice"], x: 120, pr: 2, xp: 40 }, { id: "c3", k: "fans", n: 50, txt: ["Réunis 50 000 supporters", "Gather 50,000 fans"], x: 180, xp: 45 },
      { id: "c4", k: "entente", n: 75, txt: ["Monte l'entente à bord à 75 %", "Raise crew chemistry to 75%"], x: 150, pr: 2, xp: 45 }, { id: "c5", k: "recrues", n: 2, txt: ["Signe deux équipiers trouvés par ton recruteur", "Sign two sailors found by your scout"], x: 150, xp: 40 }, { id: "c6", k: "manches", n: 12, txt: ["Gagne douze manches", "Win twelve races"], x: 250, pr: 3, xp: 60 },
      { id: "d1", k: "objectifs", n: 3, txt: ["Remplis trois objectifs de partenaires", "Meet three partner objectives"], x: 250, xp: 60 }, { id: "d2", k: "rech", n: 12, txt: ["Termine douze recherches", "Complete twelve research items"], x: 200, pr: 4, xp: 60 }, { id: "d3", k: "duels", n: 5, txt: ["Gagne cinq duels", "Win five duels"], x: 200, xp: 50 },
      { id: "d4", k: "saisons", n: 1, txt: ["Deviens champion du monde", "Become world champion"], x: 600, pr: 6, xp: 120 }, { id: "d5", k: "record", n: 53, txt: ["Dépasse 53 nœuds", "Beat 53 knots"], x: 250, pr: 3, xp: 60 }, { id: "d6", k: "note", n: 88, txt: ["Aie un équipier noté 88", "Have a sailor rated 88"], x: 300, xp: 70 },
      { id: "e1", k: "gp", n: 10, txt: ["Gagne dix Grands Prix", "Win ten Grands Prix"], x: 500, pr: 5, xp: 100 }, { id: "e2", k: "spots", n: 5, txt: ["Gagne sur cinq plans d'eau différents", "Win at five different venues"], x: 400, xp: 90 }, { id: "e3", k: "base", n: 20, txt: ["Construis 20 niveaux de bâtiments", "Build 20 building levels"], x: 500, xp: 100 },
      { id: "e4", k: "fans", n: 200, txt: ["Réunis 200 000 supporters", "Gather 200,000 fans"], x: 500, xp: 100 }, { id: "e5", k: "bateau", n: 24, txt: ["Monte les quatre pièces au niveau 6", "Bring all four parts to level 6"], x: 500, pr: 8, xp: 110 }, { id: "e6", k: "saisons", n: 3, txt: ["Gagne trois titres mondiaux", "Win three world titles"], x: 1000, pr: 10, xp: 200 }
    ],

    // --- Caractères : chacun en a un, toujours le même. phase / vent / finale : points ajoutés à sa note à ce moment-là
    traits: {
      nerfs: { nom: ["Nerfs d'acier", "Nerves of steel"], sous: ["Plus fort au départ", "Stronger at the start"], phase: { depart: 4 } },
      brise: { nom: ["Taillé pour la brise", "Built for breeze"], sous: ["Plus fort au-dessus de 18 nœuds", "Stronger above 18 knots"], vent: { fort: 4 } },
      finesse: { nom: ["Fin dans le petit temps", "Light-air touch"], sous: ["Plus fort sous 12 nœuds", "Stronger under 12 knots"], vent: { leger: 4 } },
      finaliste: { nom: ["Homme des finales", "Big-day sailor"], sous: ["Plus fort à la dernière manche", "Stronger in the last race"], finale: 5 },
      chasseur: { nom: ["Chasseur au portant", "Downwind hunter"], sous: ["Plus fort au portant", "Stronger downwind"], phase: { portant: 3 } },
      grimpeur: { nom: ["Obsédé du cap", "Pointing addict"], sous: ["Plus fort au près", "Stronger upwind"], phase: { pres: 3 } },
      bosseur: { nom: ["Bosseur", "Hard worker"], sous: ["Progresse 30 % plus vite", "Improves 30% faster"] },
      meneur: { nom: ["Meneur", "Leader"], sous: ["Excellent capitaine", "Excellent captain"] },
      sang: { nom: ["Sang-froid", "Cool head"], sous: ["Deux fois moins de chavirages sur ses coups", "Half the capsizes on their calls"] },
      endurant: { nom: ["Endurant", "Tireless"], sous: ["Se fatigue moins", "Tires more slowly"] },
      mentor: { nom: ["Mentor", "Mentor"], sous: ["Les moins de 24 ans progressent plus vite avec lui", "Under-24s improve faster around them"] },
      vedette: { nom: ["Vedette", "Crowd favourite"], sous: ["Attire des supporters à chaque course", "Draws fans at every race"] },
      fidele: { nom: ["Fidèle", "Loyal"], sous: ["Prolonge pour moins cher", "Extends for less"] },
      tete: { nom: ["Tête brûlée", "Hothead"], sous: ["Réussit mieux les coups risqués, chavire plus", "Better at risky calls, capsizes more"] },
      fragile: { nom: ["Fragile", "Fragile"], sous: ["Se fatigue plus vite", "Tires faster"], neg: 1 }
    },
    capitaine: { note: 65, pente: 1 / 33, meneur: 0.7, max: 1.7, changer: 8 },   // bonus de force selon le mental du capitaine ; moral perdu par l'ancien quand on en change
    entente: { max: 10, neutre: 0.4, force: 2.4 },                                    // Grands Prix courus ensemble pour l'entente complète ; à 40 % l'effet est nul
    plans: { auto: ["Libre", "Free"], t: ["Technique", "Technique"], p: ["Physique", "Fitness"], m: ["Mental", "Mental"] },
    secondPoste: { max: 9, pas: 1.5 },                                              // points de pénalité effacés hors de son poste
    pret: { gps: 3, progres: 1.5, age: 25 },                                        // prêter un jeune : trois Grands Prix ailleurs, sans salaire
    nego: { tours: 3, primeProlonger: 0.5, titulaire: 0.1, marge: [-0.1, 0.04] },
    recruteur: { prix: 45, duree: [2, 1], force: 2.2, base: 1 },                    // Grands Prix d'attente (2, ou 1 à partir de quatre étoiles)

    // --- Bateau : usure, révision, essais libres, consigne
    usure: { base: [7, 12], brise: 1.3, chavirage: 6, effet: 0.09, tarif: [0.5, 0.3], auto: 1.25, panne: 50 },   // points d'état perdus par Grand Prix ; panne possible sous 50 %
    essais: { crans: 8, essais: 3, bonus: 1.8, large: 3.2, reglages: {
      poids: { ph: "depart", nom: ["Place de l'équipage", "Crew position"], bas: ["Avant", "Forward"], haut: ["Arrière", "Aft"] },
      cambrure: { ph: "pres", nom: ["Cambrure de l'aile", "Wing camber"], bas: ["Plate", "Flat"], haut: ["Creuse", "Full"] },
      foils: { ph: "portant", nom: ["Inclinaison des foils", "Foil rake"], bas: ["Bas", "Low"], haut: ["Haut", "High"] },
      safrans: { ph: "portant", nom: ["Angle des safrans", "Rudder angle"], bas: ["Neutre", "Neutral"], haut: ["Porteur", "Lifting"] } } },
    consignes: { prudent: { nom: ["Prudent", "Careful"], sous: ["Moins de casse et de chavirages", "Fewer crashes, less wear"], f: -1, chute: 0.4, usure: 0.7, forme: 0.85 }, normal: { nom: ["Équilibré", "Balanced"], sous: ["Sans excès", "No excess"], f: 0, chute: 1, usure: 1, forme: 1 }, attaque: { nom: ["Attaque", "Attack"], sous: ["Plus vite, plus de casse et de fatigue", "Faster, more wear and fatigue"], f: 1.3, chute: 1.6, usure: 1.5, forme: 1.18 } },
    panne: { ph: "pres", txt: ["Une pièce usée lâche : le bateau ne vole plus droit.", "A worn part gives way: the boat no longer flies straight."], o: [{ t: ["On répare en route", "Fix it on the way"], poste: "puis", p: 0.55, g: 0.5, l: 4 }, { t: ["On continue comme ça", "Carry on as is"], poste: "vol", p: 0.4, g: 2, l: 5, chute: 0.3 }, { t: ["On lève le pied", "Ease off"], poste: "strat", p: 0.95, g: -1.6, l: 2.4 }] },
    // développement continu : recherche sans fin, une fois les branches avancées
    continu: { max: 12, pr: [16, 4], gain: 0.3, ouvre: 10 },

    // --- Partenaires secondaires : trois emplacements ; objectif à tenir pendant la durée du contrat
    emplacements: { flanc: { nom: ["Flanc de coque", "Hull side"], renom: 0, fans: 0 }, tenue: { nom: ["Tenues de l'équipage", "Crew kit"], renom: 2, fans: 35 }, tech: { nom: ["Partenaire technique", "Technical partner"], renom: 4, fans: 90 } },   // renom OU fans suffit
    partenaires: { noms: ["Écume Assurances", "Cordages Fanal", "Café du Môle", "Horlogerie Cardan", "Brume Studio", "Biscuits Ouessine", "Peintures Bordée", "Lunettes Reflet", "Radio Grand Large", "Batteries Voltanne", "Jus Pomélia", "Transports Rade"], fixe: [45, 85], parRenom: 0.12, bonus: [2.2, 3.4], duree: [3, 6],
      objectifs: { podiums: { un: ["1 podium de Grand Prix", "1 Grand Prix podium"], txt: ["{n} podiums de Grand Prix", "{n} Grand Prix podiums"], n: [1, 3] }, manches: { un: ["1 manche gagnée", "1 race win"], txt: ["{n} manches gagnées", "{n} race wins"], n: [1, 4] }, top4: { txt: ["{n} fois dans les quatre premiers", "Top four {n} times"], n: [2, 4] }, propre: { txt: ["{n} Grands Prix sans chavirer", "{n} Grands Prix without capsizing"], n: [2, 4] }, fans: { txt: ["{n} 000 supporters gagnés", "{n},000 new fans"], n: [8, 20] } } },
    boutique: { bas: { nom: ["Prix bas", "Low prices"], sous: ["Moins de recettes, plus de supporters", "Less income, more fans"], x: 0.65, fans: 1.6 }, normal: { nom: ["Prix normal", "Normal prices"], sous: ["Le juste milieu", "Middle ground"], x: 1, fans: 0 }, haut: { nom: ["Prix élevé", "High prices"], sous: ["Plus de recettes, les supporters râlent", "More income, fans grumble"], x: 1.35, fans: -1.8 } },
    emprunts: { sommes: [500, 1000], interet: 1.1 },
    effetsBase: { boutique: 0.3, media: 0.2, souff: 1, quai: 0.1 },

    // --- Épreuves entre deux Grands Prix : chacune prend une journée et se court une fois
    epreuves: {
      record: { nom: ["Record de vitesse", "Speed record"], sous: ["Trois passages chronométrés, à fond ou pas", "Three timed runs, flat out or not"], prix: 30, forme: -3 },
      duel: { nom: ["Duel", "Duel"], sous: ["Un contre un contre une écurie rivale, avec une mise", "One on one with a rival team, for a stake"], prix: 0, forme: -3 },
      gala: { nom: ["Course caritative", "Charity race"], sous: ["Des supporters et de bonnes relations avec tout le monde", "Fans and goodwill with everyone"], prix: 40, forme: -5, fans: 6, rel: 6 }
    },
    vitesse: { base: 42.5, pente: 0.2, monde: 54.8, mondePar: "Kauri Foils", primeMonde: 500, prime: 40, runs: { sur: { nom: ["Assuré", "Safe"], v: 0, chute: 0.03 }, fond: { nom: ["À fond", "Flat out"], v: 1.5, chute: 0.16 }, folie: { nom: ["Au bord du gouffre", "On the edge"], v: 3.2, chute: 0.4 } } },
    // duel : attaque bat contrôle, contrôle bat marquage, marquage bat attaque ; habitudes de chaque patron
    duels: { mises: [50, 100, 200], coups: { attaque: { nom: ["Attaquer", "Attack"], sous: ["Bat le contrôle", "Beats control"] }, controle: { nom: ["Contrôler", "Control"], sous: ["Bat le marquage", "Beats covering"] }, marque: { nom: ["Marquer", "Cover"], sous: ["Bat l'attaque", "Beats attack"] } }, bat: { attaque: "controle", controle: "marque", marque: "attaque" }, avantage: 0.3,
      habitudes: { froid: [0.2, 0.6, 0.2], gentil: [0.34, 0.33, 0.33], gueule: [0.55, 0.15, 0.3], malin: [0.15, 0.3, 0.55], fou: [0.7, 0.15, 0.15] },
      indices: { froid: ["Aime garder le contrôle", "Likes to stay in control"], gentil: ["Varie beaucoup", "Mixes it up"], gueule: ["Attaque souvent", "Often attacks"], malin: ["Colle son adversaire", "Sticks to opponents"], fou: ["Attaque presque toujours", "Almost always attacks"] } },
    relations: { observer: { nom: ["Observer", "Scout them"], sous: ["Tu connais ses forces, il perd un point ce week-end", "You learn their strengths, they lose one point this weekend"], prix: 40 }, geste: { nom: ["Geste amical", "Friendly gesture"], sous: ["Les relations s'améliorent", "Relations improve"], prix: 25, rel: 14 }, commun: { nom: ["Entraînement commun", "Joint training"], sous: ["Une journée ensemble : ton point faible remonte", "A day together: your weak spot improves"], prix: 0, rel: 8, bonus: 2.5, min: 5 } },
    calendriers: { 6: ["Saison de 6 Grands Prix", "6 Grand Prix season"], 8: ["Saison de 8 Grands Prix", "8 Grand Prix season"], 10: ["Saison de 10 Grands Prix", "10 Grand Prix season"] },
    couleurs2: ["#FFFFFF", "#F0B400", "#1B1D1F", "#7FD1E8", "#E4570B", "#C8102E", "#B7F34A", "#0B2A4A", "#FF8FB1", "#C9B6FF", "#9AA3AB", "#00A88F"],
    legendes: 12                                               // Grands Prix courus pour entrer au tableau des légendes en partant
  });

  // --- Les rivaux suivent : force maximale plus haute, et une part de ton avance rattrapée après chaque Grand Prix (meilleur rival d'abord)
  D.forceMax = 106; D.suivre = [0.16, 0.12, 0.07, 0.04, 0.02]; D.coupsRivaux = { seuil: 77, gain: 0.07 }; D.supporters.max = 1000; D.supporters.palier = 150; D.supporters.auDela = 0.4;   // au-delà de 150 000 supporters, chacun achète moins

  // ---------------------------------------------------------------- ajouts aux listes de data/carriere.js
  for (const b in D.base) D.base[b].prix.push(...{ simu: [1600, 2400], atelier: [1600, 2400], medical: [1300, 2000], academie: [1200, 1800] }[b]);
  Object.assign(D.base, {
    boutique: { nom: ["Boutique du port", "Harbour shop"], sous: ["30 % de ventes en plus par niveau", "30% more merchandise income per level"], prix: [250, 450, 750, 1150, 1700] },
    media: { nom: ["Centre média", "Media centre"], sous: ["20 % de supporters gagnés en plus par niveau", "20% more fans gained per level"], prix: [250, 450, 750, 1150, 1700] },
    souff: { nom: ["Soufflerie", "Wind tunnel"], sous: ["Un point de recherche de plus par Grand Prix et par niveau", "One more research point per Grand Prix and level"], prix: [450, 800, 1250, 1800, 2600] },
    quai: { nom: ["Ponton d'honneur", "Hospitality pontoon"], sous: ["Partenaires 10 % plus généreux par niveau", "Partners pay 10% more per level"], prix: [300, 550, 900, 1350, 1900] }
  });
  D.staff.scout = { nom: ["Recruteur", "Scout"], sous: ["Cherche pour toi un poste et un profil précis", "Hunts for the exact position and profile you want"], effet: 0 };
  D.motifs = Object.assign(D.motifs, { diagonale: ["Diagonale", "Diagonal"], etoile: ["Étoiles", "Stars"], soleil: ["Soleil", "Sunburst"], brise: ["Éclats", "Shards"], lignes: ["Lignes fines", "Pinstripes"] });
  D.couleurs.push("#0B2A4A", "#00A88F", "#D6336C", "#8A9299", "#7A4B2A", "#F2F4F5");

  D.nomsBranches = { foils: ["Foils", "Foils"], aile: ["Aile", "Wing"], coque: ["Coques", "Hulls"], elec: ["Commandes de vol", "Flight controls"], hommes: ["Équipage", "Crew"], tactique: ["Stratégie", "Strategy"] };
  D.recherche.foils.push({ id: "f5", nom: ["Foils à profil variable", "Morphing foils"], pr: 34, b: { portant: 2.2 }, fort: 1.2 });
  D.recherche.aile.push({ id: "a5", nom: ["Aile gonflée active", "Active soft wing"], pr: 34, b: { pres: 2.2 }, leger: 1 });
  D.recherche.coque.push({ id: "c5", nom: ["Structure en nid d'abeille", "Honeycomb structure"], pr: 34, b: { depart: 1.6, pres: 0.8 }, usure: 0.7 });
  D.recherche.elec.push({ id: "e5", nom: ["Pilote prédictif", "Predictive pilot"], pr: 34, b: { portant: 1 }, derive: 0.88, chute: 0.6 });
  // recup : forme rendue ; xp : progrès ; usure : pièces ; prevision : incertitude du vent ; entente : montée de l'entente
  D.recherche.hommes = [{ id: "h1", nom: ["Suivi du sommeil", "Sleep tracking"], pr: 6, recup: 2 }, { id: "h2", nom: ["Casque de communication", "Comms headset"], pr: 10, b: { depart: 1, pres: 0.4, portant: 0.4 } }, { id: "h3", nom: ["Réalité virtuelle", "Virtual reality"], pr: 16, xp: 1.15 }, { id: "h4", nom: ["Préparation mentale", "Mental coaching"], pr: 24, b: { depart: 1, pres: 1, portant: 1 } }, { id: "h5", nom: ["Laboratoire du sport", "Sports lab"], pr: 34, recup: 3, xp: 1.15 }];
  D.recherche.tactique = [{ id: "s1", nom: ["Bouées météo", "Weather buoys"], pr: 6, prevision: 0.85 }, { id: "s2", nom: ["Base de données des rivaux", "Rival database"], pr: 10, lecture: 0.03 }, { id: "s3", nom: ["Modèle de courant", "Current model"], pr: 16, b: { pres: 1.4 } }, { id: "s4", nom: ["Drone d'observation", "Observation drone"], pr: 24, lecture: 0.04, prevision: 0.8 }, { id: "s5", nom: ["Stratège virtuel", "Virtual strategist"], pr: 34, lecture: 0.04, b: { depart: 1, pres: 1 } }];

  D.defis.push({ k: "deux", txt: ["Deux manches dans les trois premiers", "Top three in two races"], x: 140, pr: 1 }, { k: "mieux", txt: ["Fais au moins aussi bien qu'au Grand Prix précédent", "Match or beat your last Grand Prix"], x: 110, pr: 1 });
  Object.assign(D.trophees, {
    record: ["Plus de 50 nœuds au record", "Over 50 knots in the record"], monde: ["Record du monde de vitesse", "World speed record"], duel: ["Cinq duels gagnés", "Five duels won"], parfait: ["Réglage parfait aux essais", "Perfect practice setup"], entente: ["Entente à 100 %", "100% chemistry"], capitaine: ["Champion avec le même capitaine", "Champion with a captain"],
    niveau10: ["Manager de niveau 10", "Level 10 manager"], partenaires: ["Trois partenaires en même temps", "Three partners at once"], batisseur: ["Un bâtiment au niveau 5", "A level 5 building"], voyageur: ["Vainqueur sur six plans d'eau", "Winner at six venues"], marathon: ["50 Grands Prix courus", "50 Grands Prix raced"], legende: ["Un équipier au tableau des légendes", "A sailor in the hall of legends"], missions: ["Quinze missions accomplies", "Fifteen missions completed"], invincible: ["Trois Grands Prix gagnés de suite", "Three Grand Prix wins in a row"]
  });
  D.presse.push(
    { q: ["Votre capitaine a-t-il vraiment la main sur l'équipage ?", "Is your captain really in charge of the crew?"], r: { confiant: ["Un mot de sa part et tout le monde bouge.", "One word and everyone moves."], humble: ["On décide à six, puis on y va.", "Six of us decide, then we go."], provoc: ["Chez {r}, c'est le tableur qui commande.", "At {r}, the spreadsheet is in charge."] } },
    { q: ["{l} vous réussit-il ?", "Does {l} suit you?"], r: { confiant: ["On connaît chaque risée ici.", "We know every gust here."], humble: ["Ce plan d'eau remet tout le monde à sa place.", "This venue keeps everyone honest."], provoc: ["Mieux qu'à {r}, qui cherche encore la bouée.", "Better than {r}, still looking for the mark."] } },
    { q: ["On dit que vous avez espionné {r}. Vrai ?", "They say you spied on {r}. True?"], r: { confiant: ["On n'en a pas besoin.", "We don't need to."], humble: ["On regarde tout le monde naviguer, comme eux.", "We watch everyone sail, as they do."], provoc: ["Il n'y avait pas grand-chose à voir.", "There wasn't much to see."] } },
    { q: ["Les nouvelles pièces valent-elles leur prix ?", "Are the new parts worth the money?"], r: { confiant: ["Regardez le chrono dimanche.", "Check the clock on Sunday."], humble: ["On apprend encore à s'en servir.", "We're still learning to use them."], provoc: ["{r} a payé plus cher pour aller moins vite.", "{r} paid more to go slower."] } });

  D.situations.push(
    { ph: "depart", txt: ["Vingt secondes : tu es en avance sur la ligne.", "Twenty seconds: you are early to the line."], o: [{ t: ["On freine l'aile ouverte", "Brake with the wing open"], poste: "aile", p: 0.6, g: 3, l: 2.6 }, { t: ["On fait un tour complet", "Do a full circle"], poste: "barreur", p: 0.45, g: 4.6, l: 3.6 }, { t: ["On longe la ligne", "Run down the line"], poste: "strat", p: 0.74, g: 1.6, l: 1.6 }] },
    { ph: "depart", txt: ["Une molle s'installe au milieu de la ligne.", "A lull settles in the middle of the line."], o: [{ t: ["Côté comité, dans la pression", "Boat end, in the pressure"], poste: "strat", p: 0.56, g: 4.2, l: 3 }, { t: ["On reste en vol à tout prix", "Stay foiling at any cost"], poste: "vol", p: 0.62, g: 3, l: 2.4 }] },
    { ph: "depart", txt: ["Un rival te monte dessus sous le vent, il est prioritaire.", "A leeward rival is luffing you and has right of way."], o: [{ t: ["On lofe et on tient", "Head up and hold"], poste: "barreur", p: 0.55, g: 3.6, l: 3 }, { t: ["On vire tout de suite", "Tack away now"], poste: "puis", p: 0.64, g: 2.4, l: 2 }] },
    { ph: "pres", txt: ["Le courant est plus faible le long de la côte.", "The current is weaker along the shore."], o: [{ t: ["Bord à terre, à raser les cailloux", "Go inshore, close to the rocks"], poste: "strat", p: 0.52, g: 5, l: 4 }, { t: ["À mi-chemin", "Halfway in"], poste: "barreur", p: 0.7, g: 2.2, l: 1.8 }] },
    { ph: "pres", txt: ["Les équipiers puissance n'ont plus de pression hydraulique.", "The grinders are out of hydraulic pressure."], o: [{ t: ["On tourne les manivelles à fond", "Grind flat out"], poste: "puis", p: 0.6, g: 3.2, l: 2.4 }, { t: ["Un long bord pour recharger", "One long tack to recharge"], poste: "strat", p: 0.68, g: 1.8, l: 1.6 }] },
    { ph: "pres", txt: ["Le vent monte d'un coup, l'aile est trop creuse.", "The wind jumps and the wing is too full."], o: [{ t: ["On aplatit en grand", "Flatten it right out"], poste: "aile", p: 0.62, g: 3.4, l: 2.4 }, { t: ["On vole plus haut pour passer", "Fly higher to get through"], poste: "vol", p: 0.48, g: 4.8, l: 4, chute: 0.22 }] },
    { ph: "pres", txt: ["Tribord amure en face, tu es bâbord.", "A starboard boat ahead, you are on port."], o: [{ t: ["On passe devant", "Cross ahead"], poste: "barreur", p: 0.42, g: 5.6, l: 4.6 }, { t: ["On passe derrière en abattant", "Bear away and duck"], poste: "aile", p: 0.76, g: 1.8, l: 1.4 }] },
    { ph: "portant", txt: ["Une algue s'est prise dans un foil.", "Weed is caught on a foil."], o: [{ t: ["On relève le foil une seconde", "Lift the foil for a second"], poste: "vol", p: 0.54, g: 3.8, l: 3.2, chute: 0.16 }, { t: ["On garde jusqu'à la porte", "Keep it until the gate"], poste: "strat", p: 0.7, g: 0.8, l: 1.8 }] },
    { ph: "portant", txt: ["Deux bouées à la porte : la droite est encombrée, la gauche ouvre sur la risée.", "Two gate marks: right is crowded, left leads to the gust."], o: [{ t: ["Gauche, vers la risée", "Left, to the gust"], poste: "strat", p: 0.58, g: 3.8, l: 2.6 }, { t: ["Droite, à l'intérieur", "Right, inside"], poste: "barreur", p: 0.5, g: 4.6, l: 3.8 }] },
    { ph: "portant", txt: ["Le bateau de derrière revient avec du vent frais.", "The boat behind is closing with fresh wind."], o: [{ t: ["On empanne pour le couvrir", "Gybe to cover"], poste: "puis", p: 0.56, g: 3.6, l: 2.6 }, { t: ["On accélère, cap plus chaud", "Heat it up for speed"], poste: "vol", p: 0.6, g: 3, l: 2.4, chute: 0.08 }, { t: ["On l'ignore", "Ignore them"], poste: "strat", p: 0.72, g: 1, l: 1.6 }] },
    { ph: "portant", txt: ["La vague est courte et raide, l'étrave commence à planter.", "Short steep waves, the bow starts digging in."], o: [{ t: ["Tout le monde à l'arrière", "Everyone to the back"], poste: "puis", p: 0.68, g: 2, l: 1.8 }, { t: ["On passe par-dessus à pleine vitesse", "Skim over at full speed"], poste: "vol", p: 0.46, g: 5.4, l: 4.2, chute: 0.28 }] },
    { ph: "pres", txt: ["Le comité signale un changement de parcours.", "The committee signals a course change."], o: [{ t: ["On vire avant tout le monde", "Tack before anyone else"], poste: "strat", p: 0.56, g: 4, l: 2.8 }, { t: ["On finit le bord en vitesse", "Finish the leg at speed"], poste: "aile", p: 0.72, g: 1.6, l: 1.6 }] });

  // --- Événements entre deux Grands Prix : {P} un équipier, {R} une écurie rivale, {X} la somme. Effets : x argent, moral (tous), mP (lui), forme, fans, pr, rel (R), usure, xp (lui), jours
  D.evenements = {
    mecene: { t: ["Un mécène sur le ponton", "A patron on the dock"], q: ["Un armateur à la retraite adore ton bateau. Il offre {X}, mais veut barrer une heure avant la course.", "A retired shipowner loves your boat. They offer {X}, but want an hour at the helm before the race."], x: [140, 220], a: { t: ["D'accord", "Deal"], e: { x: 1, usure: -6, moral: -2 } }, b: { t: ["Personne d'autre ne barre", "Nobody else helms"], e: { moral: 3 } } },
    ecole: { t: ["Une école de voile écrit", "A sailing school writes"], q: ["Trente enfants veulent visiter le hangar et rencontrer {P}.", "Thirty kids want to visit the shed and meet {P}."], a: { t: ["On ouvre les portes", "Open the doors"], e: { fans: 4, moral: 3, forme: -3 } }, b: { t: ["Pas cette semaine", "Not this week"], e: { fans: -1 } } },
    prototype: { t: ["Une pièce d'essai", "A test part"], q: ["Un laboratoire prête un capteur d'avenir. Le monter coûte {X} et demande de la place à l'atelier.", "A lab lends a sensor from the future. Fitting it costs {X} and some workshop time."], x: [90, 140], paie: 1, a: { t: ["On le monte", "Fit it"], e: { x: -1, pr: 5 } }, b: { t: ["Trop risqué", "Too risky"], e: {} } },
    tempete: { t: ["Coup de vent sur le port", "Gale in the harbour"], q: ["La nuit va être mauvaise. Rentrer le bateau dans un hangar coûte {X}.", "It will be a rough night. Moving the boat indoors costs {X}."], x: [50, 80], paie: 1, a: { t: ["On le rentre", "Move it in"], e: { x: -1 } }, b: { t: ["On double les amarres", "Double the lines"], e: { usure: -14 } } },
    prime: { t: ["Une demande de prime", "A bonus request"], q: ["{P} trouve que ses efforts méritent {X} de plus, tout de suite.", "{P} thinks their efforts deserve {X} extra, right now."], x: [40, 80], paie: 1, a: { t: ["On paie", "Pay up"], e: { x: -1, mP: 14 } }, b: { t: ["Les primes se gagnent sur l'eau", "Bonuses are won on the water"], e: { mP: -9 } } },
    stage: { t: ["Une place en stage", "A place at a camp"], q: ["Un centre d'entraînement réputé a une place pour {P}, pour {X}.", "A famous training centre has a place for {P}, for {X}."], x: [60, 110], paie: 1, a: { t: ["Bon voyage", "Off you go"], e: { x: -1, xp: 2.4, formeP: -6 } }, b: { t: ["On a besoin de tout le monde", "We need everyone here"], e: {} } },
    fuite: { t: ["Des plans dans la nature", "Leaked drawings"], q: ["Des dessins de tes foils circulent. {R} pourrait les avoir.", "Drawings of your foils are going around. {R} may have them."], a: { t: ["On accuse {R}", "Accuse {R}"], e: { rel: -18, fans: 3, moral: 3 } }, b: { t: ["On se tait et on change les mots de passe", "Stay quiet and change passwords"], e: { pr: 1 } } },
    fete: { t: ["La fête du port", "Harbour festival"], q: ["Le village organise une fête et l'équipage est invité, tard.", "The village throws a party and the crew is invited, late."], a: { t: ["On y va tous", "Everyone goes"], e: { moral: 8, forme: -9, fans: 2 } }, b: { t: ["Au lit à dix heures", "In bed by ten"], e: { moral: -3, forme: 4 } } },
    pret: { t: ["{R} a cassé son aile", "{R} broke their wing"], q: ["{R} demande si tu peux lui prêter une aile de secours pour le prochain Grand Prix.", "{R} ask if you can lend them a spare wing for the next Grand Prix."], a: { t: ["Bien sûr", "Of course"], e: { rel: 24, fans: 3 } }, b: { t: ["Chacun sa casse", "Not our problem"], e: { rel: -12, prepR: -1.5 } } },
    chrono: { t: ["Une journée sans vent", "A windless day"], q: ["Pas un souffle. L'équipage propose de revoir les vidéos, ou d'aller surfer.", "Not a breath of wind. The crew suggests video review, or going surfing."], a: { t: ["Vidéos", "Videos"], e: { pr: 2, moral: -2 } }, b: { t: ["Surf", "Surfing"], e: { moral: 6, forme: 3 } } },
    chroniqueur: { t: ["Un article salé", "A harsh column"], q: ["Un chroniqueur écrit que {P} ne mérite pas sa place.", "A columnist writes that {P} doesn't deserve their spot."], a: { t: ["Tu prends sa défense", "Defend them"], e: { mP: 12, fans: 1 } }, b: { t: ["Pas de commentaire", "No comment"], e: { mP: -7 } } },
    essence: { t: ["Un transporteur en panne", "A broken-down truck"], q: ["Le camion du bateau est bloqué. Un avion-cargo coûte {X}, sinon tu perds une journée.", "The boat truck is stuck. A cargo plane costs {X}, otherwise you lose a day."], x: [90, 150], paie: 1, a: { t: ["L'avion", "Fly it"], e: { x: -1 } }, b: { t: ["On attend le camion", "Wait for the truck"], e: { jours: -1 } } },
    fan: { t: ["Une vidéo fait le tour du monde", "A clip goes viral"], q: ["La chute de {P} en plein virement a été vue deux millions de fois.", "{P}'s tumble in the middle of a tack has been seen two million times."], a: { t: ["On en fait un t-shirt", "Print a T-shirt"], e: { fans: 9, mP: -5 } }, b: { t: ["On fait retirer la vidéo", "Have it removed"], e: { mP: 4, fans: -1 } } },
    audit: { t: ["Contrôle du jauge", "Measurement check"], q: ["{R} demande un contrôle de ton bateau. Préparer le dossier sérieusement coûte {X}.", "{R} request an inspection of your boat. Preparing the file properly costs {X}."], x: [40, 70], paie: 1, a: { t: ["Dossier impeccable", "Flawless file"], e: { x: -1, moral: 2 } }, b: { t: ["On verra bien", "We'll see"], e: { prep: -2 } } }
  };
})(typeof window !== "undefined" ? window : globalThis);
