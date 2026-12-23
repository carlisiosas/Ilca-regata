// =====================================================================
// COURSE AU LARGE (Charles 23/12 12h36 : « Course de plusieurs jours ») : le bateau avance en vrai, même jeu fermé, avec la météo réelle.
// Tous les réglages et textes ; règles dans js/large.js (jeu et serveur), serveur dans serveur/large.js, écrans dans js/largejeu.js.
// Bateau : trimaran géant à foils inventé (vitesses de l'ordre des vrais géants de 32 m). [H] = hypothèse, à ajuster avec Charles.
// Couples [français, anglais]. Positions en degrés [latitude, longitude], distances en milles nautiques, vent en nœuds.
// =====================================================================
(function (g) {
  const ILCA = g.ILCA = g.ILCA || {};
  ILCA.largeData = {
    pas: 300,                                                  // secondes de course par pas de calcul
    polaire: {                                                 // [H] nœuds, selon l'angle au vent (lignes) et la force du vent (colonnes)
      tws: [0, 4, 8, 12, 16, 20, 25, 30, 35, 40, 50, 70],
      twa: [0, 30, 40, 50, 60, 75, 90, 105, 120, 135, 150, 165, 180],
      v: [
        [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        [0, 2, 4, 6, 7, 7.5, 8, 7, 6, 4, 2, 1],
        [0, 5, 10, 14, 16.5, 18, 18.5, 17.5, 15, 12, 7, 3],
        [0, 6.5, 13, 18, 21.5, 23, 24, 23, 20, 16, 10, 5],
        [0, 7.5, 15.5, 21.5, 26, 28, 29, 28, 25, 20, 13, 7],
        [0, 8.5, 18, 25.5, 30.5, 33, 34.5, 34, 30, 25, 17, 9],
        [0, 9, 19, 27.5, 33, 36, 38, 38, 35, 30, 21, 12],
        [0, 8.8, 18.5, 27.5, 34, 37.5, 40, 40.5, 38, 33, 24, 14],
        [0, 8, 17, 26, 33, 37.5, 40.5, 41, 39, 34, 25, 15],
        [0, 7, 14.5, 23, 30.5, 36, 39.5, 40.5, 38.5, 34, 25, 15],
        [0, 5.5, 11.5, 18, 24.5, 30, 34.5, 36.5, 35.5, 32, 24, 15],
        [0, 4, 8.5, 13, 18, 22, 26, 28.5, 28.5, 26, 21, 14],
        [0, 3.2, 7, 10.5, 14, 17.5, 21, 23.5, 24, 22.5, 19, 13]
      ]
    },
    // --- Voiles d'avant : domaine où chacune rend tout ; en dehors, on perd de la vitesse. Au-dessus de sa limite, le bateau s'abîme
    voiles: {
      gennaker: { nom: ["Grand gennaker", "Big gennaker"], court: ["Gennaker", "Gennaker"], tws: [0, 21], twa: [100, 180] },
      plat: { nom: ["Gennaker plat", "Code zero"], court: ["Plat", "Code 0"], tws: [0, 17], twa: [62, 118] },
      genois: { nom: ["Génois", "Genoa"], court: ["Génois", "Genoa"], tws: [0, 23], twa: [0, 100] },
      trinquette: { nom: ["Trinquette, un ris", "Staysail, one reef"], court: ["Trinquette", "Staysail"], tws: [19, 33], twa: [0, 180] },
      tempete: { nom: ["Voiles de tempête", "Storm sails"], court: ["Tempête", "Storm"], tws: [31, 80], twa: [0, 180] }
    },
    horsVoile: { vent: 0.022, angle: 0.006, min: 0.45 },       // perte par nœud et par degré hors du domaine
    // --- Manœuvres et skipper
    manoeuvre: { virer: 6, voile: 12, freine: 0.5, energie: { virer: 5, voile: 9 }, fatigue: 25 },   // minutes ; vitesse pendant ; énergie prise ; sous 25 % tout prend deux fois plus de temps
    energie: { repos: 4, brise: [28, 1], tempete: [38, -1.5] },   // énergie par heure ; au-dessus de 28 nds ; au-dessus de 38 nds
    etat: { trop: 5, perte: 1.5, soin: 0.15, effet: 0.0018 },     // voile portée 5 nds au-dessus de sa limite : 1,5 point par heure
    voileAuto: { gain: 0.08, attente: 4 },                        // pilote des voiles : change si on gagne 8 % pendant 20 minutes
    securite: 0.6,                                                // milles : le bateau s'arrête avant la côte

    // --- Parcours. marques : à contourner en passant de l'autre côté (rayon = trait à couper) ; guides : route sûre de départ, sans terre
    parcours: {
      manche: { nom: ["Tour de la Manche", "Channel loop"], sous: ["Le Havre, Wolf Rock, retour au Havre", "Le Havre, Wolf Rock, back to Le Havre"], jours: 1, tard: 3, limite: 4, depart: [49.56, -0.05],
        marques: [{ nom: ["Phare de Wolf Rock", "Wolf Rock light"], p: [49.945, -5.808], rayon: [49.35, -6.7] }], arrivee: { nom: ["Le Havre", "Le Havre"], l: [[49.75, -0.08], [49.36, -0.08]] },
        guides: [[49.86, -1.3], [49.9, -4.8], [50.0, -5.95], [49.8, -5.95], [49.8, -4.8], [49.86, -1.3], [49.53, 0.02]], tour: 3 },
      fastnet: { nom: ["Le phare du Fastnet", "Fastnet light"], sous: ["Le Havre, le Fastnet en Irlande, Cherbourg", "Le Havre, the Fastnet in Ireland, Cherbourg"], jours: 2, tard: 6, limite: 7, depart: [49.56, -0.05],
        marques: [{ nom: ["Phare du Fastnet", "Fastnet light"], p: [51.389, -9.603], rayon: [50.8, -11.2] }], arrivee: { nom: ["Cherbourg", "Cherbourg"], l: [[49.72, -1.62], [49.98, -1.62]] },
        guides: [[49.86, -1.3], [49.8, -4.9], [49.75, -6.6], [51.25, -9.5], [51.42, -9.72], [51.3, -9.8], [49.75, -6.6], [49.8, -4.9], [49.82, -1.58]], tour: 5 },
      acores: { nom: ["Aller-retour aux Açores", "Azores and back"], sous: ["La Rochelle, Faial, La Rochelle", "La Rochelle, Faial, La Rochelle"], jours: 5, tard: 12, limite: 15, depart: [46.1, -1.75],
        marques: [{ nom: ["Île de Faial", "Faial island"], p: [38.58, -28.83], rayon: [38.4, -31.8] }], arrivee: { nom: ["La Rochelle", "La Rochelle"], l: [[46.25, -1.72], [45.95, -1.72]] },
        guides: [[44.6, -9.8], [39.3, -28.6], [38.8, -29.1], [38.3, -29.0], [38.2, -28.2], [44.6, -9.8], [46.1, -1.65]], tour: 4 },
      transat: { nom: ["Transat vers la Martinique", "Transatlantic to Martinique"], sous: ["Le Havre, alizés, Fort-de-France", "Le Havre, trade winds, Fort-de-France"], jours: 8, tard: 24, limite: 22, depart: [49.56, -0.05],
        marques: [], arrivee: { nom: ["Fort-de-France", "Fort-de-France"], l: [[14.5, -61.11], [14.5, -61.5]] },
        guides: [[49.86, -1.3], [49.0, -6.3], [43.8, -10.6], [27, -30], [15.2, -58], [14.25, -60.5], [14.25, -61.17], [14.54, -61.2]], tour: 9 }
    },
    ordreParcours: ["manche", "fastnet", "acores", "transat"],
    // --- Courses ouvertes à tous : heure de Paris ; jours 0 = dimanche. Une course sans joueur au départ est reportée
    calendrier: { manche: { jours: [0, 1, 2, 3, 4, 5, 6], h: 18 }, fastnet: { jours: [1, 3, 5], h: 13 }, acores: { jours: [6], h: 14 }, transat: { jours: [0], h: 15 } },
    departs: { tout: ["Tout de suite", "Right now"], dix: ["Dans 10 minutes", "In 10 minutes"], soir: ["À 20 h", "At 8 pm"], demain: ["Demain à 18 h", "Tomorrow at 6 pm"] },
    couleurs: ["#E4002B", "#1257C9", "#13A06F", "#FFB000", "#FF6A00", "#8E3FD1", "#111418", "#F4F6F8", "#19B5C9", "#E83E8C"],
    max: 40, coursesParJoueur: 3, garde: 14,                   // bateaux par course ; courses en même temps ; jours où l'on garde les résultats
    bots: { n: 7, niveaux: [1, 0.985, 0.97, 0.955, 0.94, 0.92, 0.9], noms: [["Grand Hunier", "FRA"], ["Northern Gale", "GBR"], ["Vento Largo", "ITA"], ["Sjøørn", "DEN"], ["Bras de Fer", "FRA"], ["Kotare", "NZL"], ["Alisio", "ESP"]], coul: ["#C8102E", "#0E5AA7", "#2A9D4B", "#F0B400", "#7B3FB5", "#1B8FB3", "#D6336C"] },
    // --- Météo : GFS de la NOAA (domaine public, sans quota ; Open-Meteo refuse souvent les serveurs partagés). Grille en degrés, prévisions sur 9 jours toutes les 3 h, on regarde toutes les 20 minutes s'il y a un nouveau calcul
    meteo: { jours: 9, dt: 3, verifier: 20, zones: [{ x0: -71, y0: 7, d: 1, nx: 79, ny: 51 }] },
    limites: { x0: -70, x1: 6, y0: 8, y1: 56 }
  };
  // couleurs de la carte (mer, terre, vent du plus faible au plus fort)
  ILCA.couleursLarge = {
    clair: { mer: "#CFE3EC", terre: "#F3EFE4", cote: "#8FA3AC", grille: "rgba(20,60,80,.10)", texte: "#22333C", nuit: "rgba(10,25,50,.20)" }, sombre: { mer: "#0E2A38", terre: "#1D2A2E", cote: "#54707C", grille: "rgba(255,255,255,.07)", texte: "#DCE8EE", nuit: "rgba(0,0,0,.34)" },
    vent: [[0, "#9CC9DA"], [8, "#5FB3C9"], [15, "#3FA98A"], [22, "#E5B93C"], [30, "#E4730B"], [40, "#C8203C"], [55, "#7B1FA2"]]
  };
})(typeof window !== "undefined" ? window : globalThis);
