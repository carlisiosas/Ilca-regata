// =====================================================================
// LIEUX DE NAVIGATION — un bloc par lieu, modifiable sans toucher au moteur.
// Pour ajouter un lieu : générer data/relief-<nom>.js (script relief.py, voir
// /code-jeu.md), puis copier un bloc ci-dessous et changer les chiffres.
// [H] = hypothèse à valider par Charles.
//
// Repère : x vers l'est, z vers le sud, en mètres depuis l'origine du relief.
// Angles : direction d'où vient le vent / où va le courant (0 = nord, 90 = est).
// Régime : de (h début), pic (h où il est établi), picFin (h où il commence à
// tomber, facultatif), a (h fin), force [mini, maxi] en nœuds, rafales (0.3 = fortes),
// oscill { amp en °, per en s }.
// journees : types de journée au choix (ex. mistral / thermique). Chaque type
// remplace regimes, calme et mer du lieu.
// maree : marnage (m), heurePM (heure de pleine mer dans le jeu), courantMax (nds),
// dirFlot / dirJusant (où va le courant), zones { x, z, r, k } (k = multiplicateur).
// courantFixe : courant permanent { dir, vitesse } en nds.
// En conditions réelles, vent, vagues, houle, marée et courant viennent de la
// météo du moment, sans plafond (2 nds = 2 nds).
// =====================================================================
window.ILCA = window.ILCA || {};
ILCA.lieux = {
  "garda": {
    nom: "Lac de Garde (Torbole / Riva)", nomEn: "Lake Garda (Torbole / Riva)",
    pays: "IT", lat: 45.87, lon: 10.87,
    relief: "garda",                 // fichier data/relief-garda.js (altitudes réelles)
    ambiance: "lacAlpin",              // couleurs et lumière : data/palette.js
    depart: { x: -550, z: -1500 },   // zone de course : ~2,7 km au sud de Riva / Torbole
    centre: { x: -550, z: -1500 },
    axe: 19,                         // le lac s'allonge vers le 19° (NNE) / 199° (SSO)
    effetCote: 450,                  // m : en dessous, le vent mollit et longe la côte [H]
    journees: {
      "normale": {
        nom: "Pelèr le matin, Ora l'après-midi", nomEn: "Peler in the morning, Ora in the afternoon",
        calme: { force: 3, dir: 110 },   // transition entre les deux vents [H]
        ciel: 0.15,   // couverture nuageuse 0 (grand bleu) à 1 (couvert) [H]
        regimes: [
          // Pelèr : vent du nord du matin, rafaleux, qui tombe vers 11 h [H]
          { nom: "Pelèr", de: 5.5, pic: 8.5, a: 11.3, dir: 15, force: [10, 18], rafales: 0.28, oscill: { amp: 9, per: 240 } },
          // Ora : brise thermique du sud l'après-midi, plus régulière, plus forte côté ouest [H]
          { nom: "Ora", de: 12.3, pic: 15.0, a: 18.8, dir: 197, force: [7, 15], rafales: 0.16, oscill: { amp: 6, per: 420 }, coteFort: "ouest" }
        ],
        mer: { clapotParNoeud: 0.041, houle: 0 }   // Charles : 20 nds à Garde = environ 1 m de vagues
      }
    },
    prevision: "Pelèr du nord le matin (10–18 nds, rafaleux), calme vers midi, Ora du sud l'après-midi (7–15 nds, plus fort rive ouest).",
    previsionEn: "Northerly Peler in the morning (10–18 kn, gusty), calm around noon, southerly Ora in the afternoon (7–15 kn, stronger on the west shore).",
    maree: null, courantFixe: null
  },

  "le-havre": {
    nom: "Le Havre (Sainte-Adresse)", nomEn: "Le Havre (Sainte-Adresse)",
    pays: "FR", lat: 49.50, lon: 0.03,
    relief: "le-havre",
    ambiance: "manche",              // couleurs et lumière : data/palette.js
    depart: { x: -2500, z: 1200 },   // au large de la plage, entre le cap de la Hève et la digue [H]
    centre: { x: -2500, z: 1200 },
    effetCote: 600,
    journees: {
      "ouest": {
        nom: "Flux d'ouest", nomEn: "Westerly flow",
        calme: { force: 5, dir: 250 },
        ciel: 0.8,   // couverture nuageuse 0 (grand bleu) à 1 (couvert) [H]
        regimes: [{ nom: "Sud-ouest à ouest", de: 0, pic: 1, picFin: 22, a: 23.9, dir: 255, force: [13, 20], rafales: 0.24, oscill: { amp: 8, per: 300 } }],
        mer: { clapotParNoeud: 0.045, houle: 0.9, houleLongueur: 70, houleDirection: 270 }   // houle de Manche [H]
      },
      "thermique": {
        nom: "Brise thermique d'été", nomEn: "Summer sea breeze",
        calme: { force: 3, dir: 120 },
        ciel: 0.2,   // couverture nuageuse 0 (grand bleu) à 1 (couvert) [H]
        regimes: [{ nom: "Brise de mer", de: 11.5, pic: 14.5, a: 19.5, dir: 300, force: [8, 14], rafales: 0.14, oscill: { amp: 7, per: 360 } }],
        mer: { clapotParNoeud: 0.04, houle: 0.3, houleLongueur: 55, houleDirection: 290 }
      }
    },
    // Grande marée de Manche : forte, avec la « tenue du plein » (non modélisée) [H]
    maree: { marnage: 6.2, heurePM: 12.0, courantMax: 1.6, dirFlot: 70, dirJusant: 250,
             zones: [{ x: 1500, z: 3500, r: 2500, k: 1.4 }, { x: -3000, z: -1500, r: 1500, k: 0.6 }] },  // plus fort vers l'estuaire, plus faible sous la Hève [H]
    courantFixe: null,
    prevision: "Plan d'eau ouvert, clapot court quand le vent est contre le courant. Courant de marée fort vers l'estuaire.",
    previsionEn: "Open water, short chop when wind is against tide. Strong tidal stream towards the estuary."
  },

  "marseille": {
    nom: "Marseille (rade sud)", nomEn: "Marseille (south bay)",
    pays: "FR", lat: 43.265, lon: 5.315,
    relief: "marseille",
    ambiance: "mediterranee",              // couleurs et lumière : data/palette.js
    depart: { x: -1200, z: 300 },    // rade sud, au sud du Frioul [H]
    centre: { x: -1200, z: 300 },
    effetCote: 500,
    journees: {
      "mistral": {
        nom: "Mistral", nomEn: "Mistral",
        calme: { force: 8, dir: 315 },
        ciel: 0.05,   // couverture nuageuse 0 (grand bleu) à 1 (couvert) [H]
        regimes: [{ nom: "Mistral", de: 0, pic: 1, picFin: 18, a: 23.9, dir: 310, force: [18, 28], rafales: 0.34, oscill: { amp: 12, per: 200 } }],
        mer: { clapotParNoeud: 0.03, houle: 0 }   // vent de terre : mer courte et hachée, pas de houle [H]
      },
      "thermique": {
        nom: "Brise thermique", nomEn: "Sea breeze",
        calme: { force: 3, dir: 150 },
        ciel: 0.15,   // couverture nuageuse 0 (grand bleu) à 1 (couvert) [H]
        regimes: [{ nom: "Thermique", de: 11.5, pic: 14.5, a: 19.0, dir: 245, force: [9, 15], rafales: 0.15, oscill: { amp: 6, per: 400 } }],
        mer: { clapotParNoeud: 0.035, houle: 0.3, houleLongueur: 45, houleDirection: 220 }
      }
    },
    maree: null,                                      // marée négligeable en Méditerranée
    courantFixe: { dir: 290, vitesse: 0.15 },         // léger courant vers l'ouest [H]
    prevision: "Mistral : nord-ouest fort et très rafaleux, mer courte. Jours calmes : thermique de sud-ouest l'après-midi.",
    previsionEn: "Mistral: strong, very gusty north-westerly, short sea. Calm days: south-westerly sea breeze in the afternoon."
  },

  "quiberon": {
    nom: "Baie de Quiberon", nomEn: "Quiberon Bay",
    pays: "FR", lat: 47.515, lon: -3.05,
    relief: "quiberon",
    ambiance: "atlantique",              // couleurs et lumière : data/palette.js
    depart: { x: 0, z: 0 },          // milieu de la baie, à ~5 km des côtes
    centre: { x: 0, z: 0 },
    effetCote: 600,
    journees: {
      "thermique": {
        nom: "Thermique de baie", nomEn: "Bay sea breeze",
        calme: { force: 3, dir: 60 },
        ciel: 0.2,   // couverture nuageuse 0 (grand bleu) à 1 (couvert) [H]
        regimes: [{ nom: "Thermique", de: 11.0, pic: 14.5, a: 19.5, dir: 235, force: [9, 16], rafales: 0.14, oscill: { amp: 6, per: 420 } }],
        mer: { clapotParNoeud: 0.032, houle: 0.15, houleLongueur: 50, houleDirection: 230 }   // abri de la presqu'île [H]
      },
      "ouest": {
        nom: "Nord-ouest après un front", nomEn: "North-westerly after a front",
        calme: { force: 6, dir: 300 },
        ciel: 0.55,   // couverture nuageuse 0 (grand bleu) à 1 (couvert) [H]
        regimes: [{ nom: "Nord-ouest", de: 0, pic: 1, picFin: 22, a: 23.9, dir: 300, force: [13, 21], rafales: 0.28, oscill: { amp: 11, per: 260 } }],
        mer: { clapotParNoeud: 0.034, houle: 0.1, houleLongueur: 45, houleDirection: 280 }
      }
    },
    maree: { marnage: 4.0, heurePM: 15.0, courantMax: 0.8, dirFlot: 40, dirJusant: 220,
             zones: [{ x: -3500, z: 6000, r: 2000, k: 2.2 }] },   // plus fort vers la Teignouse au sud [H]
    courantFixe: null,
    prevision: "Thermique de sud-ouest qui monte l'après-midi, eau abritée par la presqu'île. Courant de marée faible au milieu de la baie.",
    previsionEn: "South-westerly sea breeze building in the afternoon, water sheltered by the peninsula. Weak tidal stream mid-bay."
  },

  "hyeres": {
    nom: "Hyères (rade, presqu'île de Giens)", nomEn: "Hyères (bay, Giens peninsula)",
    pays: "FR", lat: 43.07, lon: 6.18,
    relief: "hyeres",
    ambiance: "mediterranee",              // couleurs et lumière : data/palette.js
    depart: { x: 1500, z: 0 },       // rade d'Hyères, à l'est du tombolo [H]
    centre: { x: 1500, z: 0 },
    effetCote: 500,
    journees: {
      "mistral": {
        nom: "Mistral", nomEn: "Mistral",
        calme: { force: 8, dir: 285 },
        ciel: 0.05,   // couverture nuageuse 0 (grand bleu) à 1 (couvert) [H]
        regimes: [{ nom: "Mistral", de: 0, pic: 1, picFin: 18, a: 23.9, dir: 280, force: [17, 27], rafales: 0.3, oscill: { amp: 10, per: 220 } }],
        mer: { clapotParNoeud: 0.026, houle: 0 }   // vent de terre sur la rade : mer assez plate [H]
      },
      "thermique": {
        nom: "Brise thermique", nomEn: "Sea breeze",
        calme: { force: 3, dir: 60 },
        ciel: 0.15,   // couverture nuageuse 0 (grand bleu) à 1 (couvert) [H]
        regimes: [{ nom: "Thermique", de: 11.5, pic: 14.5, a: 19.0, dir: 140, force: [8, 14], rafales: 0.14, oscill: { amp: 6, per: 380 } }],
        mer: { clapotParNoeud: 0.035, houle: 0.25, houleLongueur: 45, houleDirection: 150 }
      }
    },
    maree: null,
    courantFixe: { dir: 260, vitesse: 0.1 },   // [H]
    prevision: "Mistral d'ouest fort et rafaleux, mer assez plate près de Giens. Jours calmes : thermique de sud-est l'après-midi.",
    previsionEn: "Strong, gusty westerly Mistral, fairly flat water near Giens. Calm days: south-easterly sea breeze in the afternoon."
  },

  // ---- Spots ajoutés le 21/12 (Charles, série 6 et 11). Régimes, mer et marée : hypothèses [H] à valider.
  "carnac": {
    nom: "Carnac (baie de Quiberon nord)", nomEn: "Carnac (north Quiberon Bay)",
    pays: "FR", lat: 47.555, lon: -3.065,
    relief: "carnac",
    ambiance: "atlantique",
    depart: { x: 0, z: 0 },          // devant les plages de Carnac, ~1,8 km de la côte
    centre: { x: 0, z: 0 },
    effetCote: 600,
    journees: {
      "thermique": {
        nom: "Thermique de baie", nomEn: "Bay sea breeze",
        calme: { force: 3, dir: 60 }, ciel: 0.2,
        regimes: [{ nom: "Thermique", de: 11.0, pic: 14.5, a: 19.5, dir: 225, force: [9, 16], rafales: 0.14, oscill: { amp: 6, per: 420 } }],
        mer: { clapotParNoeud: 0.032, houle: 0.1, houleLongueur: 45, houleDirection: 230 }   // abri de la presqu'île [H]
      },
      "nord-est": {
        nom: "Nord-est de beau temps", nomEn: "Fair-weather north-easterly",
        calme: { force: 6, dir: 50 }, ciel: 0.05,
        regimes: [{ nom: "Nord-est", de: 0, pic: 1, picFin: 22, a: 23.9, dir: 45, force: [12, 20], rafales: 0.26, oscill: { amp: 12, per: 240 } }],
        mer: { clapotParNoeud: 0.024, houle: 0 }   // vent de terre : mer plate, risées fortes [H]
      }
    },
    maree: { marnage: 4.2, heurePM: 15.0, courantMax: 0.6, dirFlot: 40, dirJusant: 220 },
    courantFixe: null,
    prevision: "Thermique de sud-ouest l'après-midi, ou nord-est de beau temps rafaleux sur une mer plate. Courant de marée faible.",
    previsionEn: "South-westerly sea breeze in the afternoon, or a gusty fair-weather north-easterly on flat water. Weak tidal stream."
  },

  "la-rochelle": {
    nom: "La Rochelle (pertuis d'Antioche)", nomEn: "La Rochelle (Antioche strait)",
    pays: "FR", lat: 46.125, lon: -1.27,
    relief: "la-rochelle",
    ambiance: "atlantique",
    depart: { x: 0, z: 0 },          // au large des Minimes, entre Ré et Chef de Baie [H]
    centre: { x: 0, z: 0 },
    effetCote: 600,
    journees: {
      "thermique": {
        nom: "Thermique d'ouest", nomEn: "Westerly sea breeze",
        calme: { force: 3, dir: 90 }, ciel: 0.15,
        regimes: [{ nom: "Thermique", de: 11.5, pic: 15.0, a: 19.5, dir: 290, force: [10, 17], rafales: 0.15, oscill: { amp: 7, per: 400 } }],
        mer: { clapotParNoeud: 0.036, houle: 0.3, houleLongueur: 60, houleDirection: 280 }
      },
      "nord-ouest": {
        nom: "Nord-ouest après un front", nomEn: "North-westerly after a front",
        calme: { force: 7, dir: 310 }, ciel: 0.5,
        regimes: [{ nom: "Nord-ouest", de: 0, pic: 1, picFin: 22, a: 23.9, dir: 315, force: [14, 23], rafales: 0.28, oscill: { amp: 11, per: 260 } }],
        mer: { clapotParNoeud: 0.038, houle: 0.4, houleLongueur: 65, houleDirection: 290 }
      }
    },
    maree: { marnage: 5.5, heurePM: 14.0, courantMax: 1.2, dirFlot: 110, dirJusant: 290 },   // le flot entre dans le pertuis [H]
    courantFixe: null,
    prevision: "Thermique d'ouest l'après-midi, clapot court contre le courant de marée dans le pertuis. Courant sensible à mi-marée.",
    previsionEn: "Westerly sea breeze in the afternoon, short chop when wind meets tide in the strait. Noticeable tidal stream at mid-tide."
  },

  "brest": {
    nom: "Rade de Brest", nomEn: "Brest roads",
    pays: "FR", lat: 48.335, lon: -4.49,
    relief: "brest",
    ambiance: "manche",
    depart: { x: 0, z: 0 },          // milieu de la rade [H]
    centre: { x: 0, z: 0 },
    effetCote: 650,
    journees: {
      "ouest": {
        nom: "Ouest à sud-ouest", nomEn: "West to south-westerly",
        calme: { force: 6, dir: 250 }, ciel: 0.55,
        regimes: [{ nom: "Sud-ouest", de: 0, pic: 1, picFin: 22, a: 23.9, dir: 250, force: [12, 21], rafales: 0.3, oscill: { amp: 12, per: 240 } }],
        mer: { clapotParNoeud: 0.03, houle: 0 }   // rade fermée : pas de houle [H]
      },
      "nord-est": {
        nom: "Nord-est de beau temps", nomEn: "Fair-weather north-easterly",
        calme: { force: 5, dir: 50 }, ciel: 0.05,
        regimes: [{ nom: "Nord-est", de: 0, pic: 1, picFin: 22, a: 23.9, dir: 55, force: [10, 18], rafales: 0.25, oscill: { amp: 11, per: 260 } }],
        mer: { clapotParNoeud: 0.026, houle: 0 }
      }
    },
    maree: { marnage: 6.0, heurePM: 13.5, courantMax: 0.9, dirFlot: 90, dirJusant: 270 },
    courantFixe: null,
    prevision: "Vent de sud-ouest rafaleux sous les grains, eau abritée dans la rade. Fort marnage : le courant compte près des pointes.",
    previsionEn: "Gusty south-westerly under squalls, sheltered water in the roads. Big tidal range: the current matters near the headlands."
  },

  "palma": {
    nom: "Baie de Palma (Majorque)", nomEn: "Bay of Palma (Mallorca)",
    pays: "ES", lat: 39.52, lon: 2.67,
    relief: "palma",
    ambiance: "mediterranee",
    depart: { x: 0, z: 0 },          // zone des régates de la Princesa Sofía, au large de Can Pastilla [H]
    centre: { x: 0, z: 0 },
    effetCote: 600,
    journees: {
      "embat": {
        nom: "Embat (brise thermique)", nomEn: "Embat (sea breeze)",
        calme: { force: 3, dir: 30 }, ciel: 0.1,
        regimes: [{ nom: "Embat", de: 11.5, pic: 14.5, a: 19.0, dir: 215, force: [10, 16], rafales: 0.13, oscill: { amp: 6, per: 420 } }],
        mer: { clapotParNoeud: 0.034, houle: 0.2, houleLongueur: 45, houleDirection: 210 }
      },
      "tramontane": {
        nom: "Tramontane", nomEn: "Tramontana",
        calme: { force: 7, dir: 10 }, ciel: 0.1,
        regimes: [{ nom: "Tramontane", de: 0, pic: 1, picFin: 20, a: 23.9, dir: 10, force: [15, 25], rafales: 0.32, oscill: { amp: 12, per: 220 } }],
        mer: { clapotParNoeud: 0.024, houle: 0 }   // vent de terre (la Serra) : mer plate, très rafaleux [H]
      }
    },
    maree: null,
    courantFixe: null,
    prevision: "Embat de sud-ouest régulier l'après-midi. Par tramontane, vent de terre fort et rafaleux sur une mer plate.",
    previsionEn: "Steady south-westerly Embat in the afternoon. In a Tramontana, a strong, gusty offshore wind on flat water."
  },

  "kiel": {
    nom: "Kiel (Schilksee)", nomEn: "Kiel (Schilksee)",
    pays: "DE", lat: 54.465, lon: 10.22,
    relief: "kiel",
    ambiance: "merDuNord",
    depart: { x: 1200, z: -800 },    // baie de Kiel, au nord-est du port olympique [H]
    centre: { x: 1200, z: -800 },
    effetCote: 600,
    journees: {
      "ouest": {
        nom: "Ouest", nomEn: "Westerly",
        calme: { force: 6, dir: 260 }, ciel: 0.5,
        regimes: [{ nom: "Ouest", de: 0, pic: 1, picFin: 22, a: 23.9, dir: 255, force: [12, 20], rafales: 0.26, oscill: { amp: 11, per: 260 } }],
        mer: { clapotParNoeud: 0.03, houle: 0 }   // vent de terre (Schilksee) : clapot court [H]
      },
      "est": {
        nom: "Est (mer formée)", nomEn: "Easterly (sea up)",
        calme: { force: 5, dir: 80 }, ciel: 0.3,
        regimes: [{ nom: "Est", de: 0, pic: 1, picFin: 22, a: 23.9, dir: 75, force: [10, 17], rafales: 0.15, oscill: { amp: 7, per: 360 } }],
        mer: { clapotParNoeud: 0.04, houle: 0.3, houleLongueur: 35, houleDirection: 70 }   // vagues courtes de la Baltique [H]
      }
    },
    maree: null,   // Baltique : pas de marée
    courantFixe: null,
    prevision: "Vent d'ouest de terre, rafaleux, clapot court. Par vent d'est, la mer de la Baltique se lève vite (vagues courtes).",
    previsionEn: "Gusty offshore westerly with short chop. In an easterly, the Baltic sea builds quickly (short waves)."
  },

  "weymouth": {
    nom: "Weymouth et Portland", nomEn: "Weymouth and Portland",
    pays: "GB", lat: 50.60, lon: -2.42,
    relief: "weymouth",
    ambiance: "manche",
    depart: { x: 0, z: 0 },          // baie de Weymouth, à l'est du port de Portland [H]
    centre: { x: 0, z: 0 },
    effetCote: 600,
    journees: {
      "sud-ouest": {
        nom: "Sud-ouest", nomEn: "South-westerly",
        calme: { force: 6, dir: 230 }, ciel: 0.6,
        regimes: [{ nom: "Sud-ouest", de: 0, pic: 1, picFin: 22, a: 23.9, dir: 235, force: [13, 21], rafales: 0.24, oscill: { amp: 10, per: 260 } }],
        mer: { clapotParNoeud: 0.034, houle: 0.3, houleLongueur: 55, houleDirection: 200 }   // abri de Portland [H]
      },
      "thermique": {
        nom: "Brise thermique", nomEn: "Sea breeze",
        calme: { force: 3, dir: 20 }, ciel: 0.2,
        regimes: [{ nom: "Thermique", de: 11.5, pic: 15.0, a: 19.0, dir: 170, force: [8, 14], rafales: 0.14, oscill: { amp: 7, per: 400 } }],
        mer: { clapotParNoeud: 0.033, houle: 0.2, houleLongueur: 50, houleDirection: 170 }
      }
    },
    maree: { marnage: 2.0, heurePM: 14.0, courantMax: 0.6, dirFlot: 70, dirJusant: 250 },
    courantFixe: null,
    prevision: "Sud-ouest le plus souvent, mer abritée par Portland. Jours calmes : brise thermique du sud l'après-midi.",
    previsionEn: "Mostly south-westerly, water sheltered by Portland. Calm days: southerly sea breeze in the afternoon."
  },

  "eau-libre": {
    nom: "Eau libre (calibrage)", nomEn: "Open water (calibration)",
    ventDirection: 0, ventForce: 12, ciel: 0.3,
    depart: { x: 0, z: 0 }, centre: { x: 0, z: 0 },
    mer: { clapotParNoeud: 0.042, houle: 0.4, houleLongueur: 60, houleDirection: 20 },
    maree: null, courantFixe: null,
    prevision: "Vent régulier, sans côte ni courant. Pour se caler.",
    previsionEn: "Steady wind, no coast, no current. For calibration."
  }
};
