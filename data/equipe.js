// =====================================================================
// ÉQUIPE TECHNIQUE (Charles 22/12) : le semi-rigide d'assistance (RIB). Réglages du mode ; calculs dans js/equipe.js.
// [H] = hypothèse, à ajuster avec les retours de Charles.
// =====================================================================
window.ILCA = window.ILCA || {};
ILCA.equipeData = {
  // --- Trois RIB prêts à l'emploi : mêmes champs que le garage du zod (data/semirigide.js) + charges posées à bord.
  // couleurs « c » en lumière linéaire (rendu des matières du zod) : plus sombres ici qu'à l'écran
  // charges : m en kg, x en m depuis le milieu du bateau (+ vers l'avant)
  ribs: {
    leger: { nom: ["Le Léger", "The Light One"], sous: ["Petit et vif, tourne sur place", "Small and lively, turns on a dime"],
      zod: { long: 5.5, forme: "v", n: 1, ch: 200, boud: "gros", cons: "centrale", sieg: "jockey", c: { coque: "#E7ECEE", boudin: "#C71800", console: "#E3E5E7", moteur: "#020202", pilote: "#020C2C", siege: "#020202" } },
      charges: [] },
    costaud: { nom: ["Le Costaud", "The Tough One"], sous: ["Lourd et puissant, le roi du remorquage", "Heavy and powerful, the towing king"],
      zod: { long: 8, forme: "grandv", n: 2, ch: 300, boud: "gros", cons: "cabine", sieg: "quatre", arc: "ttop", c: { coque: "#020C2C", boudin: "#979EA5", console: "#E3E5E7", moteur: "#020202", toit: "#E7ECEE", pilote: "#B31001", siege: "#020202" } },
      charges: [{ m: 180, x: 1.2 }, { m: 160, x: -1.6 }] },   // caisse à outils et pièces devant, glacière et bouts derrière
    rapide: { nom: ["Le Rapide", "The Fast One"], sous: ["Très vite, saute et vire large", "Very fast, jumps and turns wide"],
      zod: { long: 6.5, forme: "redans", n: 1, ch: 300, boud: "fins", cons: "course", sieg: "baquets", c: { coque: "#020202", boudin: "#950106", console: "#020202", moteur: "#E7ECEE", pilote: "#020202", siege: "#950106" } },
      charges: [] }
  },

  // --- Comportement ---
  rib: {
    masseCoque: 1170, longRef: 6.5, masseMetre: 260,   // kg : coque de 6,5 m avec deux équipiers et l'essence ; kg par mètre en plus [H]
    crouch: 64,               // vitesse de pointe = 64 × racine(ch / kg), en m/s (formule de Crouch) : trop chargé, il va moins vite
    bras: -0.42,              // position des moteurs, en part de la longueur (derrière)
    reculRef: 0.085,          // centre de gravité « normal » : 8,5 % de la longueur derrière le milieu ; au-delà le bateau se cabre [H]
    bosse: 2700,              // N : effort pour passer la bosse avant de planer, pour 1 600 kg [H]
    vDejauge0: 4.4, vDejauge1: 9.2,   // m/s (≈ 9 à 18 nds) : passage au planing d'un bateau de charge normale [H]
    tauDejauge: 0.7,          // s : la coque met un moment à sortir de l'eau ou à se rasseoir
    accroche: { v: 0.62, grandv: 0.68, redans: 0.46, cata: 0.64 },   // g : tenue latérale de la coque au planing ; au-delà ça dérape [H]
    glisseRef: 1.7,           // m/s de glisse latérale pour toute l'accroche
    accrocheArret: 0.22,      // part de l'accroche à très basse vitesse
    survirage: 1.4,          // le volant demande un peu plus que ce que la coque tient : l'arrière part
    rappel: 0.55,             // la coque se remet dans l'axe de sa route (1/s par rad de dérapage)
    lacetMax: 1.35, lacetVitesse: 0.2, lacetGaz: 0.62,   // rad/s ; rad/s par m/s ; à l'arrêt c'est le jet de l'hélice qui tourne
    sansGaz: 0.4,             // gaz coupés, un hors-bord ne garde que 40 % de sa direction (pas de safran)
    reponseLacet: 0.3,        // s, pour 1 100 kg
    reponseGaz: 0.5, reponseVolant: 7,
    pente: 0.75,              // part de la pente des vagues ressentie : il dévale les vagues et peine à les monter
    deriveVent: 0.035,        // part de la vitesse du vent, à l'arrêt : un RIB vide dérive
    ventilGlisse: 0.3         // rad de dérapage à partir duquel l'hélice aspire de l'air
  },

  // --- Sillage : grosse vague quand on laboure (8 à 16 nds), petite au ralenti et au planing ---
  sillage: {
    creux: 0.55,              // m : hauteur de la vague au pire, pour 1 600 kg [H]
    vPire: 6.3, largeur: 3.0, // m/s : vitesse du pire sillage, et largeur de la bosse
    planing: 0.34,            // part qui reste au planing
    angle: 0.34, cMax: 3.4,   // le V s'ouvre à 0,34 × la vitesse du RIB, au plus 3,4 m/s
    portee: 45, pas: 3, duree: 16,   // m d'amortissement ; un point tous les 3 m ; gardé 16 s
    ralenti: 0.32, roulis: 1.5,      // effet sur un voilier : perte de vitesse et coup de roulis pour une secousse de 1
    seuil: 0.16, delai: 3     // en dessous, le voilier ne sent rien ; s avant qu'il compte une nouvelle secousse
  },

  // --- La journée du F50 (Charles 22/12, demande d'un joueur) : du port au retour, coaching et redressement ---
  // chapitres : étapes dans l'ordre ; temps = s pour l'étoile de rapidité ; flotte = F50 en course (le tien compris)
  chapitres: {
    journee: { nom: ["La journée complète", "The full day"], sous: ["Du ponton au ponton, avec ton F50", "Dock to dock, with your F50"], etapes: ["prendre", "sortir", "convoi", "course", "rentrer", "reprendre", "accoster"], flotte: 4, heure: 9 },
    sortie: { nom: ["Sortie du port", "Leaving port"], sous: ["Lance le bout et remorque-le au large", "Throw the line and tow it out"], etapes: ["prendre", "sortir"], flotte: 1, heure: 9, temps: 120 },
    coaching: { nom: ["Coach à la radio", "Radio coach"], sous: ["Suis la course et règle son vol", "Follow the race and tune its flight"], etapes: ["course"], flotte: 4, heure: 14 },
    redressement: { nom: ["Le redresser", "Righting it"], sous: ["Il est couché : remets-le droit", "It has capsized: bring it back up"], etapes: ["redresser"], flotte: 1, heure: 15, temps: 75 },
    retour: { nom: ["Retour au ponton", "Back to the dock"], sous: ["Le soir, arrive tout doucement", "At dusk, come in very gently"], etapes: ["reprendre", "accoster"], flotte: 1, heure: 19.6, temps: 170 }
  },
  ordre: ["journee", "sortie", "coaching", "redressement", "retour"],
  heures: { prendre: 9, sortir: 10, convoi: 12.5, course: 15, rentrer: 18.5, reprendre: 19.6, accoster: 20.2 },   // la lumière avance avec la journée
  vent: { min: 12, max: 18 },              // nds : un F50 vole à partir de 7, on reste dans du vent qui marche

  f50: {
    long: 15, demiLarg: 4.4, etrave: 7.4, masse: 2900,        // kg avec les 6 équipiers [H]
    frein: 70, freinV2: 55, freinLat: 1500, freinLatV2: 900,  // N/(m/s) et N/(m/s)² : coque posée, foils en bas [H]
    inertie: 72000, amortLacet: 95000,
    prisePortVent: 5,                                         // m² de fardage, aile en drapeau
    vEmbardee: 5.4, embardee: 15000, perEmbardee: 5.2,        // m/s (10,5 nds) : au-dessus il embarde de plus en plus
    vCouche: 8.6, tCouche: 2.5                                // m/s (17 nds) pendant 2,5 s en remorque : il se couche
  },
  corde: {
    longueur: 17, longueurRedresse: 24,   // m
    raideur: 3600, amorti: 2600,          // N/m, N/(m/s)
    casse: 15000, casseDuree: 0.07,       // N : au-dessus le bout casse
    acoup: 0.55,                          // part de la casse à partir de laquelle on compte un à-coup
    portee: 13, vLancer: 2.6,             // m et m/s (écart de vitesse) pour lancer le bout
    couleurs: ["#F4F1E6", "#F5B21A", "#E0301E"]   // mou, tendu, prêt à casser
  },
  couche: {
    ecart: 8.2,                           // m entre les deux coques : le bras de levier
    resiste: 30000,                       // N·m : l'aile dans l'eau retient le bateau tant qu'il est à plat
    tombe: 40000,                         // N·m : passé 55° il retombe tout seul sur ses coques
    amorti: 95000, inertie: 230000,
    sombre: 0.45, sombreMax: 25,          // °/s et ° : l'aile se remplit, il part doucement à l'envers
    doux: 0.44, brutal: 0.58,              // rad/s à la retombée : en douceur en dessous ; au-dessus il repart de l'autre côté
    frein: 900, freinV2: 1100,
    portee: 15
  },
  coach: {
    portee: 380,                          // m : portée de la radio
    vert: 0.17,                           // demi-largeur de la zone de vol parfait (0 = posé, 1 = le foil sort de l'eau)
    ordre: 0.21, oubli: 7,                // effet d'un ordre, et s avant que l'équipage revienne à son réglage
    reponse: 1.2, ecartEv: [5, 9], derive: [0.24, 0.38], dureeEv: [4, 6.5],
    rafale: 0.06,                         // montée par nœud de vent en plus
    bonus: 1.09, bas: 0.88, haut: 0.97, neutre: 0.99,
    tropHaut: 0.93, tTropHaut: 1.5,       // au-dessus pendant 1,5 s : le foil sort de l'eau
    bascule: 4,                           // ° de bascule à partir desquels virer est un bon ordre
    chavire: [75, 110]                    // s de course : la grosse rafale de la journée
  },
  etoiles: { coaching: 60, redresse: 90 },   // % de vol parfait ; s pour le remettre droit

  couleurs: { babord: "#D7261E", tribord: "#1FA84F", bande: "#FFFFFF", cible: "#E4570B", ponton: "#B08A5E", flotteur: "#DDE2E5", pieu: "#4A5055", cabine: "#F4F6F7", bollard: "#22262A" }   // balisage français : rouge à bâbord, vert à tribord en entrant
};
