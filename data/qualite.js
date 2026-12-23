// =====================================================================
// NIVEAUX DE QUALITÉ GRAPHIQUE. Le jeu utilise toujours ILCA.qualiteUnique (plus de menu). Les autres niveaux restent pour essais.
// « auto » : moyenne sur téléphone, haute sur ordinateur, puis la résolution s'adapte à la fluidité.
// Priorité : 60 images/s sur iPhone. Chaque ligne dit ce que l'effet coûte.
// =====================================================================
window.ILCA = window.ILCA || {};
ILCA.qualites = {
  // UNIQUE (Charles 20/12 20h28 : plus de choix de qualité, toujours la mer FFT, un mode simple qui tourne partout)
  // = l'ancienne « moyenne » (Charles 20h54 : à 1,25 c'était pixelisé, « il était bien avant ») : définition 1,5 sur téléphone,
  // 2 sur ordinateur, ombres, 3 cascades FFT ; sans flocons ni embruns de mer
  unique: { resolutionMax: 2, resolutionMaxTel: 1.5, ombres: 1024, shader: 1, risees: 24, houleLarge: true, gerbes: 0.7, flocons: false, reflets: 0 },
  basse: {
    resolutionMax: 1,      // pixels par point d'écran (le plus gros gain sur iPhone)
    ombres: 0,             // ombres portées du bateau sur l'eau et le pont : coupées (une passe de rendu en moins)
    shader: 0,             // eau : sans reflet des nuages, ombres de nuages, caustiques, traînées d'écume, dévent de la côte ; cumulus en 2 tranches
    risees: 12,            // risées dessinées sur l'eau (sur 24)
    houleLarge: false,     // 3e cascade FFT (longues vagues de 26-250 m) : coupée, calcul CPU en moins
    gerbes: 0.4,           // part des gouttes de gerbes et d'embruns
    flocons: false,        // flocons d'écume autour du bateau dans la brise
    reflets: 0             // reflets des bateaux/bouées/comité dans l'eau : coupés
  },
  // moyenne : tous les effets de l'eau, cumulus en 4 tranches, pas de reflets d'objets
  moyenne: { resolutionMax: 1.5, ombres: 1024, shader: 1, risees: 24, houleLarge: true, gerbes: 0.7, flocons: true, reflets: 0 },
  // haute : en plus, reflets des bateaux dans l'eau (image à 1/2 de la définition = 1/4 des pixels), paillettes sur la traînée
  // du soleil, cumulus en 7 tranches, ombres fines. Sur téléphone la définition reste à 1,5 (à 2 elle coûte ~80 % d'images
  // en plus pour une différence invisible sur un petit écran : c'était la « giga baisse de fps » sans gain).
  haute:   { resolutionMax: 2, resolutionMaxTel: 1.5, ombres: 2048, shader: 2, risees: 24, houleLarge: true, gerbes: 1, flocons: true, reflets: 0.5 }
};

// Effets propres à la mer (Charles 20/12 20h26 : « je ne veux plus d'effet sur l'eau à part ceux du bateau » : traînée,
// sillage, gerbes, éclaboussures restent). 0 = coupé, 1 = comme avant (moutons, écume des crêtes, traînées de vent, embruns arrachés).
ILCA.effetsMer = { ecume: 0, embrunsCretes: 1 };
// Vagues qui cassent en haut (Charles 22/12 22h56 : « améliorer quand elles cassent en haut, les embruns et tous les trucs de vagues »).
// Remplace « aucun effet sur l'eau » du 20/12 : l'écume naît seulement sur les crêtes qui s'écroulent, puis se défait derrière elles.
ILCA.deferlantes = {
  debut: 9.5, plein: 27,             // nds : premiers moutons, mer très blanche
  seuilDebut: 2.9, seuilPlein: 1.8,  // plus bas = plus de crêtes qui cassent
  vie: 1.7,                          // s : la mousse se défait (moitié en ~1,2 s)
  penche: 0.5,                       // crêtes penchées sous le vent (face plus raide que le dos)
  levre: 0.16,                       // petite lèvre qui se soulève quand la crête s'écroule (part de la hauteur des vagues)
  ecume: 1,                          // 0 = aucune écume de mer
  embruns: 1                         // gouttes arrachées aux crêtes par le vent
};
// Traînées blanches (Charles 22/12 23h26 : « pour le F50 la traînée est au milieu, c'est le vide qui fait une traînée blanche »).
// Chaque bateau laisse sa trace là où quelque chose touche l'eau. av = mètres devant le centre du bateau (négatif = derrière),
// lat = mètres de côté (« 2 » : des deux côtés ; « sv » : seulement sous le vent), l = largeur (m), f = force de l'écume.
//   coque : posé sur l'eau (tableau arrière de chaque coque) ; vol : en vol (foils et safrans) ; etrave : écume le long des bordés ;
//   avant = distance de l'étrave au centre, ecart = distance de l'axe à chaque coque (0 = une seule coque).
ILCA.traces = {
  defaut:         { coque: [{ av: -2.0, lat: 0, l: 0.45, f: 1 }], etrave: { av: 0.6, lat: 0.62 }, avant: 1.9 },
  "470":          { coque: [{ av: -2.35, lat: 0, l: 0.55, f: 1 }], etrave: { av: 0.7, lat: 0.78 }, avant: 2.2 },
  J70:            { coque: [{ av: -3.4, lat: 0, l: 0.95, f: 1 }], etrave: { av: 1.0, lat: 1.05 }, avant: 3.3 },
  J80:            { coque: [{ av: -3.9, lat: 0, l: 1.05, f: 1 }], etrave: { av: 1.2, lat: 1.18 }, avant: 3.8 },
  "Nacra 17":     { coque: [{ av: -2.6, lat: 1.19, deux: 1, l: 0.3, f: 0.7 }], avant: 2.5, ecart: 1.19,
                    vol: [{ av: 0.3, lat: 1.19, deux: 1, l: 0.16, f: 0.8 }, { av: -2.6, lat: 1.19, deux: 1, l: 0.14, f: 0.5 }] },
  iQFoil:         { coque: [{ av: -1.1, lat: 0, l: 0.5, f: 0.9 }], avant: 1.0, vol: [{ av: -0.55, lat: 0, l: 0.16, f: 0.95 }] },
  "Formula Kite": { coque: [{ av: -0.65, lat: 0, l: 0.35, f: 0.9 }], avant: 0.6, vol: [{ av: -0.05, lat: 0, l: 0.14, f: 0.9 }] },
  AC40:           { coque: [{ av: -5.9, lat: 0, l: 1.9, f: 1 }], etrave: { av: 2.5, lat: 1.6 }, avant: 5.9,
                    vol: [{ av: 0.4, lat: 1.74, sv: 1, l: 0.4, f: 1 }, { av: -5.75, lat: 0, l: 0.3, f: 0.75 }] },
  AC75:           { coque: [{ av: -10.2, lat: 0, l: 2.8, f: 1 }], etrave: { av: 4, lat: 2.4 }, avant: 10.1,
                    vol: [{ av: 0.7, lat: 2.6, sv: 1, l: 0.6, f: 1 }, { av: -9.8, lat: 0, l: 0.4, f: 0.75 }] },
  F50:            { coque: [{ av: -7.4, lat: 4.1, deux: 1, l: 0.6, f: 0.8 }], avant: 7.3, ecart: 4.1,
                    vol: [{ av: 1.6, lat: 4.1, sv: 1, l: 0.4, f: 1 }, { av: -7.15, lat: 4.1, deux: 1, l: 0.24, f: 0.6 }] },
  trimaran:       { coque: [{ av: -15.5, lat: 0, l: 1.5, f: 0.9 }, { av: -13.5, lat: 11, sv: 1, l: 0.9, f: 0.9 }], etrave: { av: 9, lat: 1.4 }, avant: 14.5,
                    vol: [{ av: 1.2, lat: 9.6, sv: 1, l: 0.7, f: 1 }, { av: -15, lat: 0, l: 0.35, f: 0.8 }, { av: -13.4, lat: 11, sv: 1, l: 0.35, f: 0.7 }] },
  semi:           { coque: [{ av: -3.2, lat: 0, l: 1.2, f: 1.1 }], etrave: { av: 0.4, lat: 1.15 }, avant: 1.9 }
};
ILCA.qualiteUnique = "unique";
// Ciel (Charles 20/12 20h35) : nuages bas (stratus, stratocumulus, cumulus) retirés, ils faisaient « beugés ».
// 21h22 : plus de grains ni de pluie non plus (data/physique.js grains 0) ; restent les nuages moyens et très hauts, décoratifs. 1 = nuages bas comme avant.
ILCA.cielReglages = { nuagesBas: 0 };
// mer au loin (Charles 20/12 21h21 : « les vagues paraissent plates de loin ») :
// masquage = combien les faces des vagues tournées vers la caméra dominent au loin (0 = miroir plat)
ILCA.merLoin = { masquage: 1.6, detail: 0.45 };   // detail = rides reprises à l échelle de la distance

// Beauté des vagues (Charles 22/12, d'après la vidéo d'un jeu de surf) : couleur et lumière seulement, la forme et les rangées ne changent pas.
// Couleurs par plan d'eau : data/palette.js vagueCreux / vagueCorps / vagueCrete.
ILCA.beauteVagues = {
  lumiere: 0.62,       // clarté générale de l'eau
  transparence: 0.72,  // turquoise dans les crêtes traversées par la lumière (0 = aucun)
  nappeSoleil: 1,      // nappe crème sous le soleil
  relief: 1,           // rides qui prennent la lumière
  reflet: 0.34,        // part maximale du ciel dans l'eau (avant : jusqu'à 1, eau grise et « métal brossé »)
  refletHaut: 0.32,    // le reflet prend un ciel un peu plus haut que l'horizon (plus bleu)
  ridesPres: 0.55,     // petites rides tout près (1 = comme avant)
  nettete: 1           // facettes nettes du clapot près du bateau (0 = eau lisse et floue d'avant la v1.91)
};

// Clips à partager (js/clip.js) : vidéo ou GIF, 9:16 (story) ou 16:9
ILCA.clipCfg = {
  duree: 15,                 // s : « 15 dernières s » et clip du replay en vidéo
  gifDuree: 6,               // s : clip du replay en GIF (un GIF pèse vite lourd)
  gifFps: 10, gifCote: 400,  // GIF : images par seconde et grand côté en pixels
  fps: 30, debit: 8e6,       // vidéo : images par seconde et débit (bits/s)
  recMax: 60, gifRecMax: 10, // s : durée max du bouton REC en course (vidéo, GIF)
  video: { v: [720, 1280], h: [1280, 720] }   // taille des vidéos du replay (en course : selon l'écran)
};
