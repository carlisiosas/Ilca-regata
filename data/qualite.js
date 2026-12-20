// =====================================================================
// NIVEAUX DE QUALITÉ GRAPHIQUE — Options > Qualité (auto / basse / moyenne / haute).
// « auto » : moyenne sur téléphone, haute sur ordinateur, puis la résolution s'adapte à la fluidité.
// Priorité : 60 images/s sur iPhone. Chaque ligne dit ce que l'effet coûte.
// =====================================================================
window.ILCA = window.ILCA || {};
ILCA.qualites = {
  basse: {
    resolutionMax: 1,      // pixels par point d'écran (le plus gros gain sur iPhone)
    ombres: 0,             // ombres portées du bateau sur l'eau et le pont : coupées (une passe de rendu en moins)
    shader: 0,             // eau : sans reflet des nuages, ombres de nuages, caustiques, traînées d'écume, dévent de la côte
    risees: 12,            // risées dessinées sur l'eau (sur 24)
    houleLarge: false,     // 3e cascade FFT (longues vagues de 26-250 m) : coupée, calcul CPU en moins
    gerbes: 0.4,           // part des gouttes de gerbes et d'embruns
    flocons: false         // flocons d'écume autour du bateau dans la brise
  },
  moyenne: { resolutionMax: 1.5, ombres: 1024, shader: 1, risees: 24, houleLarge: true, gerbes: 0.7, flocons: true },
  haute:   { resolutionMax: 2,   ombres: 2048, shader: 2, risees: 24, houleLarge: true, gerbes: 1,   flocons: true }
};
