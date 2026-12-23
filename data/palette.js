// =====================================================================
// PALETTES : l'ambiance de chaque plan d'eau (couleurs + lumière).
// Toutes les couleurs du décor viennent d'ici : rien n'est codé en dur dans le rendu.
// Couleurs en hexadécimal « écran » (comme dans un logiciel de dessin).
// Pour un nouveau spot : ajouter une ambiance ici, puis `ambiance: "<clé>"` dans data/lieux.js.
// =====================================================================
(function (G) {
  const ILCA = G.ILCA = G.ILCA || {};

  ILCA.palettes = {
    mediterranee: {
      nom: "Méditerranée", nomEn: "Mediterranean",
      // soleil fort, eau turquoise, côte calcaire
      vagueCreux: "#06293C", vagueCorps: "#0B6A7E", vagueCrete: "#2FD3C4",   // vagues : creux, corps, crête traversée par la lumière
      eauProfonde: "#0A4D68", eauClaire: "#1FA4B6", ciel: "#8FD3F4", horizon: "#F7E3C4",
      cote: "#E8DCC8", batiments: "#F2E8D8", vegetation: "#8C8A68", roche: "#E2D8C6", soleil: "#FFD58A", ecume: "#F7FBFC",
      soleilHauteur: 70,      // degrés au plus haut de la journée
      soleilForce: 1.25,      // intensité du soleil (1 = normal)
      brume: 0.25,            // 0 = air très pur, 1 = brume épaisse
      nuages: 0.08,           // couverture par défaut si la journée n'en donne pas
      eauIntensite: 1.0,      // luminosité de l'eau (plus = eau plus claire)
      vent: "thermique régulier, 8-15 nds l'après-midi ; mistral fort et rafaleux"
    },
    manche: {
      nom: "Bretagne / Manche", nomEn: "Brittany / Channel",
      // lumière changeante, eau vert-gris, granit
      vagueCreux: "#082A33", vagueCorps: "#1A6A6E", vagueCrete: "#66D0B8",   // vagues : creux, corps, crête traversée par la lumière
      eauProfonde: "#1E3A44", eauClaire: "#4C7A78", ciel: "#B8C7CE", horizon: "#DDE3E3",
      cote: "#6E6A62", batiments: "#D9D6CF", vegetation: "#4E5E45", roche: "#7C776E", soleil: "#F2EBDD", ecume: "#EEF3F2",
      soleilHauteur: 58, soleilForce: 0.95, brume: 0.55, nuages: 0.55, eauIntensite: 0.85,
      vent: "irrégulier, 12-22 nds, bascules et grains"
    },
    atlantique: {
      nom: "Atlantique", nomEn: "Atlantic",
      // grand ciel, eau bleu océan, dunes
      vagueCreux: "#072744", vagueCorps: "#10628A", vagueCrete: "#38C4C8",   // vagues : creux, corps, crête traversée par la lumière
      eauProfonde: "#12355B", eauClaire: "#3A7CA5", ciel: "#9CC9E3", horizon: "#F3E9D2",
      cote: "#D9C9A3", batiments: "#F3EFE6", vegetation: "#5E6B45", roche: "#B8AD95", soleil: "#FFE2A8", ecume: "#F5F9FB",
      soleilHauteur: 62, soleilForce: 1.1, brume: 0.35, nuages: 0.3, eauIntensite: 0.95,
      vent: "thermique de baie 9-16 nds, nord-ouest frais après un front"
    },
    lacAlpin: {
      nom: "Lac alpin", nomEn: "Alpine lake",
      // eau émeraude, montagnes, lumière nette
      vagueCreux: "#073534", vagueCorps: "#11695F", vagueCrete: "#46CFAA",   // vagues : creux, corps, crête traversée par la lumière
      eauProfonde: "#0F4C4A", eauClaire: "#2E8B7F", ciel: "#A7D8F0", horizon: "#E6EEF2",
      cote: "#4F6B4A", batiments: "#EDE3CF", vegetation: "#4A5A40", roche: "#8F8C82", soleil: "#FFF1C9", ecume: "#F4FAF8",
      soleilHauteur: 66, soleilForce: 1.15, brume: 0.15, nuages: 0.12, eauIntensite: 0.95,
      vent: "vents de lac réguliers : Pelèr le matin, Ora l'après-midi"
    },
    merDuNord: {
      nom: "Mer du Nord", nomEn: "North Sea",
      // ciel bas, ambiance froide, eau grise
      vagueCreux: "#122B33", vagueCorps: "#30585F", vagueCrete: "#86B8AC",   // vagues : creux, corps, crête traversée par la lumière
      eauProfonde: "#233038", eauClaire: "#56676F", ciel: "#C3CBD0", horizon: "#E4E7E8",
      cote: "#8A8F86", batiments: "#A9826C", vegetation: "#59624F", roche: "#8E9089", soleil: "#EDEFF0", ecume: "#EEF1F2",
      soleilHauteur: 50, soleilForce: 0.85, brume: 0.7, nuages: 0.75, eauIntensite: 0.8,
      vent: "brise forte, 16-25 nds"
    }
  };

  // Moments de la journée proposés avant la course (heure locale, change la lumière)
  ILCA.momentsJournee = {
    matin:     { nom: "Matin",            nomEn: "Morning",   heure: 9.0 },
    apresMidi: { nom: "Après-midi",       nomEn: "Afternoon", heure: 15.0 },
    coucher:   { nom: "Coucher de soleil", nomEn: "Sunset",   heure: 20.4 },
    nuit:      { nom: "Nuit",             nomEn: "Night",     heure: 22.5 }   // course de nuit à la pleine lune (Charles 20/12)
  };

  // Raretés des skins : c commun, r rare, e épique, l légendaire, d de série
  ILCA.couleursRarete = { d: "#8E8E93", c: "#AEB4BA", r: "#2F7BF6", e: "#A350F0", l: "#F2A60C", s: "#FF375F" };   // s : saisonnier

  // ---------- Faune selon le spot (Charles : mouettes, dauphins, pêcheur) ----------
  // mouettes : nombre autour du bateau ; dauphins : "dauphin", "marsouin" (plus petit, roule à la surface) ou false ;
  // ecartDauphins : secondes entre deux passages [min, max] ; pecheur : barque de pêche au mouillage près du parcours.
  ILCA.faune = {
    defaut: { mouettes: 6, dauphins: "dauphin", ecartDauphins: [70, 150], pecheur: true },
    parType: { lacAlpin: { mouettes: 3, dauphins: false }, merDuNord: { dauphins: "marsouin" }, manche: { ecartDauphins: [110, 220] } },
    parLieu: { "eau-libre": { mouettes: 0, dauphins: false, pecheur: false } },
    couleurs: { mouette: "#F4F5F2", aile: "#A9B2B8", dauphin: "#5D6873", ventre: "#C9CED2", barque: "#2E5E8C", barqueBord: "#F1EEE6", ciré: "#F2C531", canne: "#2A2A2A" }
  };
  // ---------- Bouées selon le spot (Charles série 8) ----------
  // forme : "cylindre" (gonflable classique), "tetra" (pyramide), "sphere" ; couleur : corps de la bouée
  ILCA.boueesSpot = {
    defaut: { forme: "cylindre", couleur: "#FF6A13" },
    garda: { forme: "cylindre", couleur: "#F2C531" },
    marseille: { forme: "tetra", couleur: "#FF6A13" }, hyeres: { forme: "tetra", couleur: "#FF6A13" }, palma: { forme: "tetra", couleur: "#E8452C" },
    quiberon: { forme: "cylindre", couleur: "#FF6A13" }, carnac: { forme: "cylindre", couleur: "#FF6A13" }, "la-rochelle": { forme: "sphere", couleur: "#FF5A0A" },
    "le-havre": { forme: "cylindre", couleur: "#FF6A13" }, brest: { forme: "sphere", couleur: "#F2C531" }, weymouth: { forme: "tetra", couleur: "#F2C531" },
    kiel: { forme: "sphere", couleur: "#E8452C" }
  };

  // Caméra drone du replay : rayon et hauteur (m) entre lesquels elle se balance, vitesse de rotation (rad/s), champ (°)
  ILCA.droneReplay = { rayon: [28, 60], hauteur: [9, 32], vitesse: 0.09, fov: 48 };

  // ---------- Course de nuit (pleine lune) ----------
  // debut → plein : heures entre lesquelles on passe du crépuscule à la nuit noire.
  // teinte : multiplie le ciel et la mer (plus c'est bas, plus il fait sombre). cielH / cielZ : couleurs du ciel AVANT la teinte.
  // lune : position (azimut °, hauteur °), couleur, force (traînée sur l'eau et disque). lumiere : éclairage des bateaux et du relief.
  ILCA.nuit = {
    debut: 21.0, plein: 21.8,
    teinte: [0.085, 0.11, 0.18],
    teinteEau: [0.17, 0.18, 0.2],   // la mer : moins sombre et moins bleue que le ciel (vagues visibles au clair de lune)
    cielH: "#7393C8", cielZ: "#3F5F9C", brume: "#0A111E",
    lune: { az: 150, el: 26, couleur: "#E3EAF7", force: 3.2 },
    lumiere: { couleur: "#B4C6E8", force: 0.42, ciel: "#2B3F66", sol: "#04070D", hemi: 0.2 },
    ecume: 0.3,                 // écume du sillage et embruns (1 = comme de jour)
    etoiles: 1,
    feux: { babord: "#FF2B2B", tribord: "#1FFF6A", poupe: "#FFFFFF", bouee: "#FFE7A0", comite: "#FFFFFF", ville: "#FFC27A", taille: 0.016 },
    bouees: { eclat: 2.0, lueur: 0.9 },   // bouées lumineuses : un éclat toutes les 2 s, matière qui luit
    villes: { pas: 3, part: 0.22, portee: 9000 }   // lumières des villages au bord de l'eau (relief réel)
  };

  // Lumière chaude du lever et du coucher (mélangée aux couleurs du spot quand le soleil est bas)
  // ---------- Nuages (Charles 2026-12-20 : stratus, cumulus… selon la météo) ----------
  // Trois couches : basse ~1 km (stratus / stratocumulus / cumulus), moyenne ~3,5 km (altocumulus / altostratus), haute ~9 km (cirrus).
  // convection : 0 = nappe de stratus, 0.45 = stratocumulus, 0.85+ = cumulus séparés.
  ILCA.typesCiel = {
    // sans météo réelle : couches déduites de la couverture de la journée (bas = la couverture elle-même si non précisé)
    parCouverture: [
      { jusqua: 0.35, convection: 0.85, moyen: 0, haut: 0.3 },     // beau temps : petits cumulus et quelques cirrus
      { jusqua: 0.7, convection: 0.45, moyen: 0.25, haut: 0.2 },   // nuageux : stratocumulus, un peu d'altocumulus
      { jusqua: 1, convection: 0.1, moyen: 0.55, haut: 0 }          // couvert : couche de stratus grise
    ],
    // météo réelle (Open-Meteo, code WMO du temps) → convection de la couche basse
    convectionParCode: { 0: 0.85, 1: 0.85, 2: 0.75, 3: 0.3, 45: 0, 48: 0, 51: 0.15, 53: 0.12, 55: 0.1, 56: 0.1, 57: 0.1,
      61: 0.2, 63: 0.15, 65: 0.1, 66: 0.1, 67: 0.1, 71: 0.2, 73: 0.15, 75: 0.1, 80: 0.9, 81: 0.95, 82: 1, 95: 1, 96: 1, 99: 1 },
    convectionCouvert: 0.3    // couche basse presque pleine (> 80 %) : jamais plus convectif que ça (c'est une couche, pas des cumulus)
  };
  ILCA.lumiereBasse = { soleil: "#FF9B4A", horizon: "#FFB27A", ciel: "#7F9FC4" };

  // Interface (menus, HUD) : style iOS, monochrome + UNE couleur d'accent, mode clair et mode sombre.
  // Les menus et le HUD ne prennent leurs couleurs qu'ici (écrites en variables CSS au démarrage).
  ILCA.interface = {
    gainClair: "#1E8E4E", gainSombre: "#4CD07D",   // argent gagné, progrès (carrière)
    accent: "#E4570B",          // la seule couleur vive de l'interface (boutons principaux, cap du vent)
    accentTexte: "#FFFFFF",
    alerte: "#FF3B30",          // fausse panne critique, rappel, réclamation
    penonVent: "#FF453A", penonSous: "#30D158",   // penons rouge / vert comme sur la voile
    adonne: "#30D158", refuse: "#FF453A",         // compas tactique : adonnante / refusante
    clair: {
      verre: "rgba(255,255,255,.72)", verreFort: "rgba(248,248,250,.86)", texte: "#1C1C1E", texte2: "#6E6E73",
      trait: "rgba(60,60,67,.16)", remplissage: "rgba(118,118,128,.12)", remplissageFort: "rgba(118,118,128,.22)",
      bouton: "#FFFFFF", ombre: "rgba(0,0,0,.12)", voile: "rgba(242,242,247,.25)", degrade: "rgba(255,255,255,.6)",
      carteTerre: "rgba(120,130,105,.55)", carteTrait: "rgba(28,28,30,.55)", carteParcours: "rgba(28,28,30,.45)"
    },
    sombre: {
      verre: "rgba(28,28,30,.58)", verreFort: "rgba(28,28,30,.84)", texte: "#FFFFFF", texte2: "rgba(235,235,245,.62)",
      trait: "rgba(235,235,245,.14)", remplissage: "rgba(118,118,128,.24)", remplissageFort: "rgba(118,118,128,.36)",
      bouton: "#FFFFFF", ombre: "rgba(0,0,0,.35)", voile: "rgba(0,0,0,.28)", degrade: "rgba(0,0,0,.55)",
      carteTerre: "rgba(170,180,150,.55)", carteTrait: "rgba(255,255,255,.7)", carteParcours: "rgba(255,255,255,.5)"
    }
  };

  // Carte (js/carte.js) : fond marin foncé pour que la route et les bouées ressortent, même au soleil
  ILCA.couleursCarte = {
    large: "#0B2E40", eau: "#11455A", cote: "#2F8793", rive: "#F1E3BE", terre: "#B9AE84", hauteur: "#6F7F55",
    grille: "rgba(255,255,255,.07)", texte: "#F4FAFB", halo: "rgba(5,24,34,.75)", chiffre: "#12222B",
    encours: "#FF6A2B", lueur: "rgba(255,106,43,.28)", suivant: "rgba(255,255,255,.85)", apres: "rgba(255,255,255,.34)", trace: "#FFFFFF",
    ligne: "#FFFFFF", depart: "#FF6A2B", damier: "#10181D", comite: "#F4FAFB", vent: "#8FE0FF", nord: "#FF5A4A", courant: "#7CF0C4"
  };

  // Parcours : bouées gonflables, repère de la prochaine marque, lignes sur l'eau
  ILCA.couleursParcours = {
    ecumeBouee: 0xf2f6f7,   // couronne d'écume autour des bouées
    bouee: "#FF6A13",        // bouées de parcours (orange vif, se voit de loin sur l'eau bleue)
    boueeBande: "#FFFFFF",   // bande blanche autour de la bouée
    porte: "#FFD21A",        // bouées de la porte (jaune)
    viseur: "#FFD21A",
    arrivee: "#3D8BFF",      // bouée d'arrivée (bleue, comme le pavillon bleu)
    chiffre: "#14212A",      // numéros peints sur les bouées
    fleche: "#FFD84D",       // chevrons sur l'eau qui montrent de quel côté tourner
    ligneDepart2: "#FF6A2B", ligneArrivee2: "#10181D",   // deuxième couleur des lignes (départ blanc et orange, arrivée en damier)
    repere: "#E4570B",       // anneau et flèche au-dessus de la prochaine marque
    ligneDepart: "#FFFFFF",
    ligneArrivee: "#6FB6FF",
    comiteCoque: "#F2F2F0", comiteListon: "#1D3F73", comiteCabine: "#DFE5EA", comiteVitre: "#223344",
    comitePont: "#C9CDC8", comiteRambarde: "#B8C0C6",
    comiteVestes: ["#D63A2A", "#1D3F73", "#F2B705"], comitePeau: "#E0B48F", comitePantalon: "#2B2F36", comiteCasquette: "#F4F4F4"
  };

  // Podium de fin de régate (Charles : champagne, musique drôle)
  ILCA.couleursPodium = {
    ponton: "#D9DCD6", marches: "#F4F4F2", chiffres: "#1D3F73", or: "#E8B923", argent: "#C4CACE", bronze: "#C07A3A",
    bouteille: "#1F5A2E", champagne: "#F6EBC8", confettis: ["#E4570B", "#1D3F73", "#F2B705", "#FFFFFF", "#1FA84F", "#D63A2A"]
  };

  // Semi-rigide du jury
  ILCA.couleursJury = {
    coque: "#E9ECEE", boudin: "#3A3F44", pont: "#5E656B", console: "#F2F3F4", vitre: "#1C2833", moteur: "#1B1D1F",
    pilote: "#1D3F73", juge: "#D9480F", peau: "#E0B394", drapeauRouge: "#D7261E", drapeauVert: "#1FA84F",
    pavillonJury: "#FFFFFF", texteJury: "#1D3F73", cible: "#E4570B", levier: "#9AA1A6", remorque: "#E8C547", boitierManette: "#5E6469",
    // console façon VSR (Charles) : poignée et moyeu rouges, boîtier et jante gris, compte-tours
    poigneeGaz: "#C8102E", poigneeGazAv: "#E3262F", volantJante: "#8A9096", volantMoyeu: "#C8102E", tachyFond: "#1B1E21", tachyGrad: "#C9CDD1", tachyRouge: "#E3262F", tachyAiguille: "#FF3B30"
  };

  // Garage du zod : nuancier proposé pour chaque partie (coque, boudins, console, moteurs, toit, néons, veste du pilote)
  ILCA.nuancierZod = ["#E9ECEE", "#1B1D1F", "#3A3F44", "#8A9096", "#C8102E", "#E4570B", "#F2C200", "#1FA84F", "#0E7C66", "#2EC4FF", "#1D58B0", "#1D3F73", "#6B3FA0", "#E84393", "#C9A227", "#7A4E2D"];
  // Brand Gazeau : décor du chantier naval
  ILCA.garageCouleurs = { ciel: "#A9C7DC", lumiere: "#FFF1D9", lumiereHaut: "#F4F7FF", lumiereBas: "#6E6A62", beton: "#4E5257", jaune: "#F2C200",
    tole: "#5B6F80", eau: "#2D5E78", collines: "#6F8F7A", charpente: "#3A4048", pontRoulant: "#E8B100", bois: "#8A6440" };

  // ÉTALONNAGE (« look film ») : lumières un peu plus chaudes, ombres un peu plus froides, légère vignette.
  // force 0 = coupé. Une ambiance peut le surcharger avec `etalonnage: { ... }`.
  ILCA.etalonnage = { chaud: "#FFB26B", froid: "#4F7DB0", force: 0.10, vignette: 0.20, vignetteCouleur: "#000000" };
  ILCA.palettes.manche.etalonnage = { chaud: "#F2D6A8", froid: "#4E7F86", force: 0.08, vignette: 0.24 };
  ILCA.palettes.mediterranee.etalonnage = { chaud: "#FFB060", froid: "#3F86B8", force: 0.11, vignette: 0.18 };
  // Team race : couleurs des deux équipes (gilets, classement, résultats)
  ILCA.brouillard = { couleur: "#e2e6ea", ciel: 1 };   // brouillard (météo réelle seulement) : couleur de l'air ; ciel = gris du ciel par rapport à l'air
ILCA.couleursEquipes = {
    A: { nom: "Bleus", nomEn: "Blue", gilet: "#1d58b0", ui: "#2E6BD6" },
    B: { nom: "Rouges", nomEn: "Red", gilet: "#d8342b", ui: "#E0483E" }
  };
  // iQFoil (planche + foil + gréement 9 m²) : couleurs du modèle 3D
  ILCA.couleursPlanche = {
    coque: "#f2f3f0", liston: "#20252b", pad: "#2a2f35", foil: "#15181c", mat: "#1b1f24", wish: "#2c3238",
    voile: "#e9eef2", voileFenetre: "#bcd3e0", voileBande: "#1d3f73", voileLogo: "#c8102e", sangle: "#1f3f8f", harnais: "#d9d9d2",
    kiteBord: "#f4f4f0", kiteTexte: "#ffffff", lignes: "#e8e8e0", barre: "#20252b"
  };
  // Détails des bateaux et des marins (js/details.js, v1.82)
  ILCA.couleursDetails = {
    neoprene: "#2B3138", pantalon: "#23282E", jambes: "#2B3138", sangle: "#14171A", zip: "#0E1012", boucle: "#3A4149", reflechissant: "#D5DBDF", sifflet: "#F2711C",
    gant: "#1D2125", semelle: "#8D969C", harnais: "#3A4149", bouteille: "#F2C200", radio: "#0E1012", dossard: "#F7F8F6", dossardTexte: "#15191C", dossardTrait: "#C9CFD3",
    peaux: ["#D9A27E", "#E3B08C", "#8A5A3C", "#C08A66"], cheveux: ["#3B2A1C", "#A9824E", "#17130F", "#5E3B22"], levres: "#A8604E",
    casquette: "#22272C", casque: "#F1F3F4", lunettes: "#0B0D10",
    noir: "#15191C", gris: "#8B959B", blanc: "#EEF1F1", caisson: "#DDE2E2", inox: "#C6CDD2", alu: "#D3D8DC", carbone: "#1B1F24", ecran: "#A9BDB1", ecranTexte: "#15191C", plexi: "#22303B",
    boutRouge: "#C8321E", boutBleu: "#2A55B5", boutVert: "#2F9D58", boutBlanc: "#E4E2D8", boutJaune: "#E8C21A", boutNoir: "#22262A", sac: "#2A3037", bouee: "#F2711C", feuRouge: "#D8262B", feuVert: "#2BB44A",
    voileDacron: "#F4F2EA", voileMembrane: "#DCE2E5", voileSombre: "#2C3238", couture: "#8C8776", fibre: "#4E5B66", renfort: "#CFCBBB", fenetre: "#BCD3E0", latte: "#5B6166", encre: "#1D3F73", rayure: "#20303F", penonR: "#D8262B", penonV: "#1F9D4C",
    carene: "#1C2B3D", flottaison: "#F4F6F5", antiderapant: "#AEBAC0", pont: "#F4F6F4", filet: "#1C2024", filetCouture: "#4A5259", pad: "#262B31", padRainure: "#3E464E"
  };
  ILCA.palette = function (cle) { return ILCA.palettes[cle] || ILCA.palettes.atlantique; };
})(typeof window !== "undefined" ? window : globalThis);

