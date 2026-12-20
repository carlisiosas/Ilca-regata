// =====================================================================
// POLAIRES DE VITESSE — fichier de données, modifiable sans toucher au moteur
// Vitesse du bateau (nœuds) selon l'angle au vent réel (TWA, degrés)
// et la force du vent réel (TWS, nœuds).
// Ces chiffres supposent : réglages optimaux, bateau à plat, marin de
// référence (poids "marinRef" en kg) au rappel complet.
// [H] Valeurs de départ estimées d'après des données publiques ILCA/Laser,
//     à corriger par Charles.
// 2026-12-19 : travers et portant de 14 à 25 nds relevés (+3 à +15 %, planing) après le retour de Charles [H]
// 2026-12-19 v1.3 : près serré moins pénalisant (30° +15 %, 35° +7 %) pour une conduite plus facile au près (Charles)
// =====================================================================
window.ILCA = window.ILCA || {};
ILCA.polaires = {
  "ILCA 6": {
    voile: 5.76,        // m²
    marinRef: 66,       // kg
    tws: [6, 8, 10, 12, 14, 16, 20, 25],
    twa: [0, 30, 35, 40, 45, 52, 60, 70, 80, 90, 100, 110, 120, 135, 150, 165, 180],
    v: [
      /*  6 nds */ [0, 1.72, 2.78, 3.3, 3.6, 3.85, 4, 4.15, 4.25, 4.3, 4.3, 4.25, 4.15, 3.9, 3.6, 3.35, 3.2],
      /*  8 nds */ [0, 2.07, 3.32, 3.9, 4.2, 4.5, 4.7, 4.9, 5, 5.05, 5.05, 5, 4.95, 4.7, 4.35, 4.1, 3.95],
      /* 10 nds */ [0, 2.3, 3.64, 4.25, 4.55, 4.85, 5.1, 5.4, 5.6, 5.7, 5.75, 5.75, 5.65, 5.35, 4.9, 4.6, 4.5],
      /* 12 nds */ [0, 2.42, 3.85, 4.45, 4.75, 5.05, 5.35, 5.8, 6.2, 6.45, 6.6, 6.6, 6.4, 6, 5.4, 5.05, 4.95],
      /* 14 nds */ [0, 2.53, 3.96, 4.55, 4.85, 5.15, 5.5, 6.16, 6.83, 7.31, 7.52, 7.52, 7.31, 6.8, 6.18, 5.67, 5.51],
      /* 16 nds */ [0, 2.53, 4.01, 4.6, 4.9, 5.2, 5.6, 6.53, 7.49, 8.16, 8.48, 8.48, 8.27, 7.74, 7, 6.36, 6.15],
      /* 20 nds */ [0, 2.53, 4.01, 4.6, 4.9, 5.2, 5.7, 7.07, 8.53, 9.63, 10.08, 10.19, 9.97, 9.3, 8.4, 7.5, 7.06],
      /* 25 nds */ [0, 2.42, 3.85, 4.5, 4.85, 5.2, 5.75, 7.35, 9.13, 10.58, 11.27, 11.5, 11.38, 10.7, 9.66, 8.51, 7.93]
    ]
  }
};

// ILCA 7 et ILCA 4 : dérivées de l'ILCA 6 en attendant de vraies polaires [H]
// facteur = vitesse par rapport à l'ILCA 6, au près (TWA ≤ 52°) et au portant/travers.
(function () {
  const base = ILCA.polaires["ILCA 6"];
  function derive(voile, marinRef, kPres, kPortant, kPetitTemps) {
    return {
      voile, marinRef, tws: base.tws.slice(), twa: base.twa.slice(),
      v: base.v.map((row, i) => row.map((v, j) => {
        const pres = base.twa[j] <= 52 ? 1 : 0, leger = Math.max(0, (10 - base.tws[i]) / 4);
        return Math.round(v * (pres ? kPres : kPortant) * (1 + kPetitTemps * leger) * 100) / 100;
      }))
    };
  }
  ILCA.polaires["ILCA 7"] = derive(7.06, 81, 1.035, 1.05, 0.0);   // plus de toile, marin plus lourd
  ILCA.polaires["ILCA 4"] = derive(4.70, 55, 0.92, 0.93, 0.03);   // moins de toile, marin léger
})();
