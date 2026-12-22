// =====================================================================
// POLAIRES DE VITESSE — fichier de données, modifiable sans toucher au moteur
// Vitesse du bateau (nœuds) selon l'angle au vent réel (TWA, degrés)
// et la force du vent réel (TWS, nœuds).
// Ces chiffres supposent : réglages optimaux, bateau à plat, marin de
// référence (poids "marinRef" en kg) au rappel complet.
// [H] Valeurs de départ estimées d'après des données publiques ILCA/Laser,
//     à corriger par Charles.
// 2026-12-20 : relèvement du 19/12 au travers/portant retiré (Charles : « respecte la polaire au portant »)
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
      /* 14 nds */ [0, 2.53, 3.96, 4.55, 4.85, 5.15, 5.5, 5.98, 6.63, 7.1, 7.3, 7.3, 7.1, 6.6, 6, 5.5, 5.35],
      /* 16 nds */ [0, 2.53, 4.01, 4.6, 4.9, 5.2, 5.6, 6.21, 7.12, 7.76, 8.06, 8.06, 7.86, 7.36, 6.66, 6.05, 5.85],
      /* 20 nds */ [0, 2.53, 4.01, 4.6, 4.9, 5.2, 5.7, 6.45, 7.79, 8.79, 9.2, 9.3, 9.1, 8.49, 7.67, 6.85, 6.44],
      /* 25 nds */ [0, 2.42, 3.85, 4.5, 4.85, 5.2, 5.75, 6.39, 7.94, 9.2, 9.8, 10, 9.9, 9.3, 8.4, 7.4, 6.9]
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

// iQFoil (Charles : planche à foil olympique, voile 9 m² pour tous) — [H] estimations d'après les vitesses publiées
// (près ~16 nds à 52-55°, portant 20-25 nds à 135-150°), à corriger par Charles.
// "iQFoil" = en vol ; "iQFoil-dep" = planche posée sur l'eau (avant de décoller, après une chute ou un virement).
ILCA.polaires["iQFoil"] = {
  voile: 9, marinRef: 72, foil: true, planche: true,
  tws: [6, 8, 10, 12, 14, 16, 20, 25],
  twa: [0, 35, 40, 45, 50, 55, 60, 70, 80, 90, 100, 110, 120, 135, 150, 165, 180],
  v: [
    /*  6 nds */ [0, 0, 4, 6.5, 8.5, 9.5, 10.5, 11.5, 12.5, 13, 13.5, 13.5, 13, 12, 10.5, 8, 6],
    /*  8 nds */ [0, 0, 5, 9, 11.5, 12.5, 13, 14, 15, 16, 17, 17.5, 17, 16, 14, 11, 9],
    /* 10 nds */ [0, 0, 6, 10, 13, 14.5, 15, 16.5, 18, 19, 20, 20.5, 20, 19, 17, 13, 10],
    /* 12 nds */ [0, 0, 6.5, 11, 14, 16, 16.5, 18, 20, 21.5, 22.5, 23, 23, 22, 19.5, 15, 11],
    /* 14 nds */ [0, 0, 7, 11.5, 15, 17, 17.5, 19, 21.5, 23, 24, 25, 25, 24, 21, 16, 12],
    /* 16 nds */ [0, 0, 7, 12, 15.5, 17.5, 18, 20, 22.5, 24, 25.5, 26.5, 26.5, 25.5, 22.5, 17, 12.5],
    /* 20 nds */ [0, 0, 7, 12, 16, 18, 19, 21, 24, 26, 27, 28, 28, 27, 24, 18, 13],
    /* 25 nds */ [0, 0, 6.5, 11.5, 15.5, 17.5, 18.5, 20.5, 23.5, 25.5, 26.5, 27, 27, 26, 23, 17, 12]
  ]
};
ILCA.polaires["iQFoil-dep"] = {
  voile: 9, marinRef: 72,
  tws: [6, 8, 10, 12, 14, 16, 20, 25],
  twa: [0, 35, 40, 45, 50, 55, 60, 70, 80, 90, 100, 110, 120, 135, 150, 165, 180],
  v: [
    /*  6 nds */ [0, 0, 1.5, 2.5, 3.2, 3.6, 3.9, 4.2, 4.4, 4.5, 4.5, 4.4, 4.3, 4, 3.6, 3.2, 3],
    /*  8 nds */ [0, 0, 2, 3, 3.8, 4.3, 4.6, 5, 5.3, 5.5, 5.6, 5.6, 5.4, 5, 4.5, 4, 3.8],
    /* 10 nds */ [0, 0, 2.3, 3.4, 4.3, 4.8, 5.2, 5.7, 6.1, 6.4, 6.5, 6.5, 6.3, 5.8, 5.2, 4.6, 4.4],
    /* 12 nds */ [0, 0, 2.5, 3.7, 4.6, 5.2, 5.6, 6.2, 6.7, 7, 7.2, 7.2, 7, 6.4, 5.8, 5.1, 4.9],
    /* 14 nds */ [0, 0, 2.6, 3.9, 4.8, 5.4, 5.9, 6.6, 7.1, 7.5, 7.7, 7.7, 7.5, 6.9, 6.2, 5.5, 5.3],
    /* 16 nds */ [0, 0, 2.6, 4, 5, 5.6, 6.1, 6.9, 7.5, 7.9, 8.1, 8.1, 7.9, 7.3, 6.6, 5.8, 5.6],
    /* 20 nds */ [0, 0, 2.6, 4, 5, 5.7, 6.3, 7.2, 7.9, 8.4, 8.7, 8.7, 8.5, 7.8, 7, 6.2, 5.9],
    /* 25 nds */ [0, 0, 2.5, 3.9, 4.9, 5.6, 6.2, 7.2, 8, 8.6, 9, 9, 8.8, 8.1, 7.3, 6.4, 6.1]
  ]
};

// Formula Kite (Charles : après l'iQFoil, puissance de l'aile automatique) — [H] estimations d'après les vitesses publiées
// (près ~19-21 nds à 42-48°, portant 27-30 nds à 135-150° dans 12 nds), à corriger par Charles.
// Une ligne de base (12 nds) × un facteur par force de vent ; "-dep" = kite pas encore en vol (planche dans l'eau).
(function () {
  const tws = [5, 6, 8, 10, 12, 14, 16, 20, 25];
  const twa = [0, 30, 35, 40, 45, 50, 60, 70, 80, 90, 100, 110, 120, 135, 150, 165, 180];
  const base12 = [0, 0, 12, 17, 19.5, 21, 23, 25, 26.5, 27.5, 28, 28.5, 28.5, 27.5, 24, 17, 11];
  const fVol = [0.45, 0.6, 0.8, 0.92, 1, 1.05, 1.08, 1.1, 1.08];   // dans la brise, on réduit l'aile
  const fDep = [0.12, 0.14, 0.17, 0.19, 0.2, 0.21, 0.22, 0.23, 0.23];
  const r1 = x => Math.round(x * 10) / 10;
  ILCA.polaires["Formula Kite"] = { voile: 15, marinRef: 70, foil: true, kite: true, planche: true, tws, twa, v: fVol.map(f => base12.map(v => r1(v * f))) };
  ILCA.polaires["Formula Kite-dep"] = { voile: 15, marinRef: 70, tws, twa, v: fDep.map(f => base12.map(v => r1(v * f))) };
})();

// 470 (Charles : à deux, barreur + équipier ; seul = postes fusionnés) — [H] dérivée de l'ILCA 6 : +15 % au près,
// +35 % au travers et au portant (spi), un peu plus vif dans le petit temps. Équipage 130 kg, équipier au trapèze.
// Nacra 17 (catamaran à foils, à deux) — [H] estimations : en vol ~15 nds au près, 24-26 nds au travers et au portant (12 nds de vent).
(function () {
  const base = ILCA.polaires["ILCA 6"], r2 = x => Math.round(x * 100) / 100;
  ILCA.polaires["470"] = {
    voile: 12.7, marinRef: 175.5, equipage: { poids: 130, bras: 1.35 }, spi: { twa: 105, sans: 0.8 }, tws: base.tws.slice(), twa: base.twa.slice(),   // spi.sans : sans spi au portant, -20 %
    v: base.v.map((row, i) => row.map((v, j) => r2(v * (base.twa[j] <= 52 ? 1.15 : 1.35) * (1 + 0.05 * Math.max(0, (10 - base.tws[i]) / 4)))))
  };
  const tws = [6, 8, 10, 12, 14, 16, 20, 25], twa = [0, 30, 35, 40, 45, 50, 60, 70, 80, 90, 100, 110, 120, 135, 150, 165, 180];
  const vol12 = [0, 0, 8, 12.5, 15, 16, 18, 20.5, 22.5, 24, 25, 25.5, 25.5, 24.5, 21, 15, 11];
  const dep12 = [0, 0, 4.5, 6.5, 7.5, 8, 9, 10, 11, 11.5, 12, 12, 11.5, 10.5, 9, 7.5, 6.5];
  const fV = [0.55, 0.72, 0.88, 1, 1.06, 1.1, 1.12, 1.1], fD = [0.6, 0.75, 0.88, 1, 1.06, 1.1, 1.15, 1.15];
  ILCA.polaires["Nacra 17"] = { voile: 20, marinRef: 345, equipage: { poids: 130, bras: 2.65 }, spi: { twa: 100, sans: 0.85 }, foil: true, tws, twa, v: fV.map(f => vol12.map(v => r2(v * f))) };
  ILCA.polaires["Nacra 17-dep"] = { voile: 20, marinRef: 345, tws, twa, v: fD.map(f => dep12.map(v => r2(v * f))) };
})();

// J70 et J80 (Charles : équipage avec postes, « à 8 dans 2 bateaux » ; seul ou à moins = postes fusionnés) — [H] estimations
// d'après des polaires de quillards de sport (près ~6 nds, portant sous spi asymétrique 8-9 nds à 12 nds de vent, planing dans la brise).
// Quillard : ne chavire pas. Ligne de base 12 nds × facteur ; au près le facteur est plafonné (vitesse de coque).
(function () {
  const tws = [6, 8, 10, 12, 14, 16, 20, 25], twa = [0, 30, 35, 40, 45, 52, 60, 70, 80, 90, 100, 110, 120, 135, 150, 165, 180];
  const j70 = [0, 2.5, 4.3, 5.6, 6.1, 6.4, 6.7, 7.0, 7.3, 7.5, 7.9, 8.4, 8.8, 9.0, 8.3, 7.2, 6.6];
  const f = [0.62, 0.78, 0.9, 1, 1.08, 1.16, 1.32, 1.45], r2 = x => Math.round(x * 100) / 100;
  const tab = (base, kP, kA) => f.map(k => base.map((v, j) => r2(v * (twa[j] <= 52 ? Math.min(k, 1.05) * kP : k * kA))));
  ILCA.polaires["J70"] = { voile: 26, marinRef: 700, equipage: { poids: 350, bras: 2 }, quille: true, spi: { twa: 110, sans: 0.8 }, tws, twa, v: tab(j70, 1, 1) };
  ILCA.polaires["J80"] = { voile: 31, marinRef: 900, equipage: { poids: 420, bras: 2.15 }, quille: true, spi: { twa: 110, sans: 0.8 }, tws, twa, v: tab(j70, 1.03, 0.93) };
})();

// AC75 et AC40 (Charles 21/12) — monocoques à foils sur bras basculants (America's Cup). [H] estimations d'après les
// vitesses publiques : AC75 ~30 nds au près, 40+ au largue, 50+ dans la brise ; AC40 ~25 nds au près, 35 au largue.
// Ils volent dès 6-8 nds de vent et virent / empannent en vol.
(function () {
  const r2 = x => Math.round(x * 100) / 100;
  const tws = [6, 8, 10, 12, 14, 16, 20, 25], twa = [0, 30, 35, 40, 45, 50, 60, 70, 80, 90, 100, 110, 120, 135, 150, 165, 180];
  const ac = (nom, vol12, dep12, fV, fD, equipage) => {
    // gîte : le moment de redressement du bras basculant (lest + foil au vent) est ramené à l'échelle du Nacra 17 (déjà réglé) :
    // mêmes voile / marinRef / equipage, seules les vitesses changent
    ILCA.polaires[nom] = { voile: 20, marinRef: 345, equipage: { poids: 130, bras: 2.65 }, equipageReel: equipage, foil: true, tws, twa, v: fV.map(f => vol12.map(v => r2(v * f))) };
    ILCA.polaires[nom + "-dep"] = { voile: 20, marinRef: 345, tws, twa, v: fD.map(f => dep12.map(v => r2(v * f))) };
  };
  ac("AC75", [0, 0, 20, 28, 31, 33, 37, 40, 42, 43, 43, 42, 41, 39, 35, 27, 22], [0, 0, 5, 7, 8, 8.5, 9.5, 10.5, 11, 11.5, 11.5, 11.5, 11, 10, 8.5, 7, 6],
    [0.72, 0.84, 0.93, 1, 1.06, 1.12, 1.2, 1.25], [0.6, 0.75, 0.88, 1, 1.06, 1.1, 1.15, 1.15], { poids: 720, bras: 2.5 });
  ac("AC40", [0, 0, 16, 23, 26, 27.5, 31, 33.5, 35, 35.5, 35.5, 35, 34, 32, 28.5, 22, 18], [0, 0, 4.5, 6.5, 7.5, 8, 9, 10, 10.5, 11, 11, 11, 10.5, 9.5, 8, 6.5, 5.5],
    [0.66, 0.8, 0.92, 1, 1.05, 1.1, 1.16, 1.2], [0.6, 0.75, 0.88, 1, 1.06, 1.1, 1.15, 1.15], { poids: 360, bras: 1.7 });
  // F50 (Charles 21/12 « ajoute les bateaux du SailGP ») : catamaran à foils et aile rigide, 15 m, 6 équipiers. [H] d'après les
  // vitesses publiques : ~30 nds au près et ~40 au portant à 12 nds de vent, vol dès ~7 nds, pointes au-delà de 50 nds.
  ac("F50", [0, 0, 21, 27, 30, 32, 35, 37.5, 39, 40, 40.5, 41, 41, 40, 37, 29, 23], [0, 0, 5, 7.5, 8.5, 9, 10, 11, 11.5, 12, 12, 12, 11.5, 10.5, 9, 7.5, 6],
    [0.62, 0.8, 0.92, 1, 1.07, 1.13, 1.22, 1.3], [0.6, 0.75, 0.88, 1, 1.06, 1.1, 1.15, 1.15], { poids: 500, bras: 3.8 });
})();

// Brise à coup de vent (Charles 22/12 23h27 : « on devrait pouvoir monter jusqu'à 40 nœuds ») : lignes 30, 35 et 40 nds ajoutées à toutes
// les polaires [H]. Au près, trop de toile : on perd un peu ; au portant, on va encore plus vite (planing), de moins en moins.
// Bateaux à foils : ils réduisent la toile, la vitesse plafonne (cavitation).
(function () {
  const plus = { coque: { pres: [0.99, 0.97, 0.94], large: [1.06, 1.1, 1.12] }, foil: { pres: [0.99, 0.96, 0.92], large: [1.02, 1.03, 1.02] } };
  for (const nom of Object.keys(ILCA.polaires)) {
    const P = ILCA.polaires[nom], n = P.tws.length - 1;
    if (P.tws[n] >= 40) continue;
    const K = P.foil ? plus.foil : plus.coque, der = P.v[n];
    P.tws = P.tws.concat([30, 35, 40]);
    P.v = P.v.concat([0, 1, 2].map(i => der.map((v, j) => Math.round(v * (K.pres[i] + (K.large[i] - K.pres[i]) * Math.max(0, Math.min(1, (P.twa[j] - 55) / 45))) * 100) / 100)));
  }
})();
