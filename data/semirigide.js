// =====================================================================
// SEMI-RIGIDE DU JURY (multijoueur) : réglages du bateau à moteur que pilote le jury.
// 6,5 m, deux hors-bord de 150 ch (300 ch), ~1,6 t avec deux juges et le plein.
// [H] = hypothèse, à ajuster avec Charles. Le moteur de calcul est dans js/semirigide.js.
// =====================================================================
window.ILCA = window.ILCA || {};
ILCA.semirigideData = {
  masse: 1600,              // kg en charge [H]
  pousseeMax: 9000,         // N : poussée des deux hélices plein gaz, à l'arrêt [H]
  pousseeArriere: 3500,     // N : en marche arrière [H]
  vMax: 30.9,               // m/s (≈ 60 nds, Charles 20/12 ; avant 46 nds) : vitesse de pointe en eau plate, trim bien réglé [H]
  traineeQ: 4.7,            // N/(m/s)² : traînée à grande vitesse (calée pour vMax : 4500 N à 30,9 m/s) [H]
  traineeCoupure: 1.2,      // gaz coupés : la coque s'assoit dans l'eau et freine (× traînée)… [H]
  freinCoupure: 1800,       // … + N : de 46 nds à l'arrêt en ~7 s au point mort, ~4 s en marche arrière [H]
  bosse: 2600,              // N : traînée de « bosse » avant de déjauger [H]
  vBosse: 5.5,              // m/s : vitesse de la bosse (le bateau se cabre, étrave haute)
  largBosse: 2.8,           // m/s
  vDejauge0: 6, vDejauge1: 13,   // m/s : entre ces vitesses le bateau sort de l'eau et se met à planer [H]
  reponseVolant: 10,        // direction hydraulique : le volant suit la main en ~0,1 s
  reponseGaz: 0.35,         // s : les moteurs répondent à la manette

  // --- Trim (inclinaison des moteurs) : 0 = rentrés (étrave basse), 1 = sortis (étrave haute) ---
  trimDepart: 0.3,
  trimRelevage: 0.75,       // au-delà, le trim RELÈVE le moteur (tilt) : l'hélice sort de l'eau à moitié puis entièrement (Charles)
  relevageHelice: 0.7,      // m dont l'hélice remonte moteur relevé à fond
  angleTrimRoute: 0.3,      // rad d'inclinaison visible du moteur au bout du trim de route
  angleRelevage: 1.15,      // rad : moteur relevé à fond
  vitesseTrim: 0.45,        // par seconde, bouton tenu
  trimOpt: 0.5,             // trim idéal en eau plate (meilleure vitesse) [H]
  trimOptVagues: 0.3,       // dans les vagues on le lève un peu (Charles) : idéal = trimOpt + trimOptVagues × mer formée [H]
  trimPerte: 1.3,           // traînée en plus par écart² au trim idéal [H]
  trimDecollage: 0.5,       // trim bas = meilleur départ arrêté (l'étrave reste plaquée) [H]
  marsouinage: 0.25,        // au-delà de idéal + 0,25 : l'étrave rebondit à grande vitesse [H]
  ventilation: 0.2,         // au-delà de idéal + 0,2, en virage serré rapide : l'hélice aspire de l'air et décroche [H]

  // --- Manœuvrabilité (« ultra maniable ») ---
  lacetMax: 1.3,            // rad/s (~75°/s) [H]
  lacetVitesse: 0.32,       // rad/s par m/s : la coque tourne d'autant mieux qu'elle avance
  lacetGaz: 0.7,            // à basse vitesse c'est le jet des hélices qui fait tourner
  accelLaterale: 0.9,       // g : virage le plus serré à grande vitesse (≈ 60 m de rayon à 45 nds, 11 m à 20 nds) [H]
  reponseLacet: 0.22,       // s
  derapage: 0.012,          // la coque glisse vers l'extérieur du virage (plus si le trim est haut)
  roulisVirage: 0.018,      // le bateau penche vers l'intérieur du virage
  traineeVirage: 260,       // N par (rad/s × m/s) : un virage serré freine

  // --- Sauts dans les vagues ---
  levierAvant: 2.4, levierArriere: 2.3,   // m : points d'appui de la coque, avant et arrière du centre
  demiLargeur: 1.1,         // m : points d'appui sur les côtés (roulis dans les vagues)
  empreinte: 1.3,           // m : longueur de coque moyennée à chaque appui
  profondeurHelice: 0.45,   // m sous la coque, trim rentré (0,1 m de moins trim sorti) : au-dessus, l'hélice tourne dans le vide
  raideur: 70,              // 1/s² : appui de l'eau sur la coque (plus raide quand elle plane)
  raideurPlaning: 0.6,      // la coque qui plane « colle » plus à la surface : elle décolle franchement en haut des vagues
  amorti: 14,               // 1/s
  portance: 0.18,           // m : la coque monte quand elle plane
  giration2: 4.5,           // m² : inertie en tangage (rayon de giration², eau entraînée comprise)
  assietteBosse: 0.14,      // rad : étrave haute à la bosse (~8°)
  assietteBase: 0.03,       // rad : assiette au planing, trim rentré
  assietteTrim: 0.07,       // rad en plus quand le trim est sorti à fond
  amortiAssiette: 2,      // 1/s : amortissement du tangage en plus de celui de l'eau
  piqueVol: 0.4,            // rad/s² : en l'air l'étrave retombe (moins avec du trim : on le lève dans les vagues)
  marsouinageAmpl: 0.05,    // rad : rebond de l'étrave quand le trim est trop sorti à grande vitesse
  perteChoc: 0.05,          // perte de vitesse par m/s d'impact au-delà de chocMin : ~1 % pour une étrave qui tape, jusqu'à 30 % si elle pique dans la vague [H]
  chocMin: 1.2,             // m/s : en dessous, la retombée ne se sent pas
  // jury IA (solo et compétition) : place derrière le joueur et délais avant le drapeau rouge
  juryIA: { distance: 45, cote: 22, porteeDrapeau: 60, delaiJoueur: 6, delaiBot: 3, abandon: 40 },
  // remorquage par le jury : bateaux pris à moins de portee m de l'arrière, jusqu'à max, en train, remorques de corde m
  remorque: { portee: 25, max: 6, corde: 8, accrocheSemi: 3.3, accrocheVoilier: 2.1 },
  // retournement (Charles 21/12) : saut étrave haute à grande vitesse (tangage rad, m/s) ou virage serré dans une vague de travers (roulis rad) ;
  // bascule en s, temps retourné en s, remise à l'endroit en s [H]
  // deux moteurs : lacet donné par la différence de gaz (rad/s à fond, à l'arrêt), réduit avec la vitesse [H]
  lacetDiff: 0.7, lacetDiffVitesse: 0.12,
  // figures : vitesse mini (m/s), coup d'élan vertical (m/s), rotation (rad/s), tolérance à l'atterrissage (rad) [H]
  figures: { vitesseMin: 9, impulsion: 6, rotation: 7.5, tolerance: 0.8 },
  retournement: { tangage: 0.17, trimMin: 0.6, volMin: 0.15, vitesseSaut: 15, roulis: 0.36, vitesseRoulis: 18, bascule: 0.7, duree: 4, remise: 1.4 },
};

// =====================================================================
// GARAGE DU ZOD (Charles 21/12) : chacun équipe et peint son semi-rigide.
// Puissance totale = nombre × ch. Référence : 2 × 150 ch (300 ch), réglages ci-dessus.
// La poussée suit puissance^(2/3) : vitesse de pointe ∝ puissance^(1/3) (300 ch ≈ 60 nds, 1 200 ch ≈ 95 nds).
// Masse : on retire les deux 150 ch d'origine et on ajoute les moteurs choisis. [H]
// =====================================================================
ILCA.garageZod = {
  nombres: [1, 2, 3, 4],
  puissances: [115, 150, 200, 300, 400],     // ch par moteur (400 = gros V10)
  masseMoteur: { 115: 190, 150: 215, 200: 230, 300: 265, 400: 305 },   // kg par moteur [H]
  reference: { n: 2, ch: 150 },
  vMaxPlafond: 52,                            // m/s (≈ 100 nds) : au-delà le jeu devient injouable
  // réglage par défaut : le zod du jury d'origine
  // Pièces (Charles 22/12 : « mettre pièce par pièce les modules du bateau, changer la forme de la coque, rajouter de la longueur, foils »)
  // longueur en m ; forme de coque : facteurs sur la vitesse de pointe, la rotation, le dérapage, le choc dans les vagues, le roulis [H]
  longueurs: [5.5, 6.5, 8, 10, 12],
  formes: {
    v: { vitesse: 1, lacet: 1, derapage: 1, choc: 1, roulis: 1 },              // V classique
    grandv: { vitesse: 0.96, lacet: 1, derapage: 0.7, choc: 0.55, roulis: 1.25 },   // V profond : passe dans la mer, accroche en virage
    redans: { vitesse: 1.08, lacet: 0.92, derapage: 1.7, choc: 1.1, roulis: 0.9 },  // marches sous la coque : plus vite, glisse en virage
    cata: { vitesse: 1.12, lacet: 0.82, derapage: 1.2, choc: 1.25, roulis: 0.35 }   // tunnel : très vite et à plat, tape dans les vagues
  },
  // foils : v0-v1 = décollage (m/s), haut = m de coque soulevée, vitesse = gain de pointe, filtre = part des vagues effacée,
  // decroche = accélération latérale (g) où l'aile lâche (0 = jamais), masse en kg [H]
  foils: {
    v: { v0: 8, v1: 13, haut: 0.5, vitesse: 1.07, filtre: 0.5, decroche: 0, masse: 90 },
    t: { v0: 9.5, v1: 15, haut: 0.75, vitesse: 1.16, filtre: 0.8, decroche: 0.7, masse: 130 }
  },
  boudins: ["gros", "fins", "sans"], consoles: ["centrale", "course", "cabine"], sieges: ["jockey", "quatre", "baquets", "banquette"],
  avants: ["", "bain", "canon", "mouillage"], arceaux: ["", "ttop", "targa"],
  defaut: { n: 2, ch: 150, nom: "", marque: "", long: 6.5, forme: "v", boud: "gros", cons: "centrale", sieg: "jockey", avant: "", arc: "", foils: "",
    acc: { gyro: false, sono: false, neons: false, phares: false, radar: false },
    c: { coque: "#E9ECEE", boudin: "#3A3F44", console: "#F2F3F4", moteur: "#1B1D1F", toit: "#1B1D1F", neons: "#2EC4FF", pilote: "#1D3F73", siege: "#1B1D1F", foils: "#3A3F44" } },
  parties: ["coque", "boudin", "console", "moteur", "toit", "neons", "pilote", "siege", "foils"]
};

// Son du zod : V10 biturbo (Charles 21/12). volume global, sifflet et souffle des turbos, retard des turbos (s), rupteur (tr/min)
ILCA.sonV10 = { volume: 0.2, sifflet: 0.03, souffle: 0.05, retardTurbo: 0.6, rupteur: 8000 };

// Course de zod en ligne (Charles 21/12) : format « Course de zod » du salon. On passe dans chaque point du parcours
// (rayon en m autour d'une bouée, marge en plus de la demi-ligne ou demi-porte). Fin : tous arrivés, ou delaiFin s après
// le premier, ou dureeMax s de course.
ILCA.courseZod = { rayonBouee: 30, marge: 12, delaiFin: 45, dureeMax: 480 };
