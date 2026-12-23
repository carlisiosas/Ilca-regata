// =====================================================================
// À BORD (Charles 23/12 17h25 : « des personnages à la vue première personne […] on va chercher la voile dans la cale, on l'accroche puis on la hisse »).
// Le trimaran de la course au large vu par les yeux du skipper : on marche, on descend, on porte, on accroche, on mouline.
// Repère du bateau : x = tribord, y = haut (0 = flottaison), z = vers l'arrière (étrave à -16, tableau à +16), en mètres. Textes [français, anglais].
// Règles sans affichage : js/bordregles.js ; maquette 3D : js/bordmodele.js ; écran, commandes, caméra : js/bord.js. [H] = à ajuster avec Charles.
// =====================================================================
(function (g) {
  const ILCA = g.ILCA = g.ILCA || {};
  ILCA.bordData = {
    L: 32, oeil: 1.66, pont: 2.2, fond: 0.25, cockpit: 1.3, flotteur: 11, toit: { y: 2.75, x: 1, z: [0.3, 7.25] },   // longueur, hauteur des yeux, niveaux, écart des flotteurs
    pas: { marche: 2.6, sac: 1.75, filet: 1.9, marcheMax: 0.52, elan: 9 },          // m/s à pied, avec un sac, dans les filets ; plus haute marche ; nervosité
    vent: { gene: 28, perte: 0.012 },                                               // au-dessus de 28 nds on avance moins vite, par nœud
    portee: 1.9,                                                                    // m : distance pour attraper quelque chose
    // --- où l'on marche : rectangles [x0, x1, z0, z1, y] ou y = [au z0, au z1] ; « 2 » = aussi de l'autre bord
    zones: [
      { n: "cellule", r: [-0.6, 0.6, -1.0, 5.0], y: 0.25, bas: 1 }, { n: "porte", r: [-0.34, 0.34, -1.6, -0.9], y: 0.25, bas: 1 }, { n: "soute", r: [-0.5, 0.5, -9.3, -1.5], y: 0.25, bas: 1 },
      { n: "descente", r: [-0.4, 0.4, 4.9, 6.45], y: [0.25, 1.3] },
      { n: "cockpit", r: [-1.12, 1.12, 6.4, 12.5], y: 1.3 }, { n: "banc", r: [1.05, 1.42, 7.2, 12.5], y: 1.75, deux: 1 }, { n: "marche", r: [-1.4, 1.4, 12.4, 12.95], y: 1.75 },
      { n: "arriere", r: [-1.55, 1.55, 12.9, 15.5], y: 2.2 }, { n: "passavant", r: [1.38, 1.8, 6.6, 13.2], y: 2.2, deux: 1 }, { n: "passavant", r: [1.05, 1.8, -0.2, 7], y: 2.2, deux: 1 },
      { n: "pont", r: [-1.5, 1.5, -6.5, 0.1], y: 2.2 }, { n: "pont", r: [-1.2, 1.2, -9.4, -6.4], y: 2.2 }, { n: "pont", r: [-0.8, 0.8, -12, -9.2], y: 2.2 }, { n: "plage", r: [-0.5, 0.5, -14.2, -11.8], y: 2.2 }, { n: "etrave", r: [-0.28, 0.28, -15.4, -14], y: 2.2 },
      { n: "bras", r: [1.5, 11, -5.5, -4.5], y: 2.25, deux: 1 }, { n: "bras", r: [1.4, 11, 9.1, 10.1], y: 2.25, deux: 1 },
      { n: "filet", r: [1.7, 10.6, -4.6, 9.2], y: 2.05, deux: 1, mou: 1 }, { n: "flotteur", r: [10.55, 11.45, -13, 13], y: 2.15, deux: 1 }
    ],
    // ce qui barre le passage : cercles [x, z, rayon], par niveau de pied (b = en bas)
    murs: [{ c: [0, -2.2, 0.55] }, { c: [0, 9, 0.42] }, { c: [0.78, 11.3, 0.3] }, { c: [-0.78, 11.3, 0.3] }, { c: [0, -8.6, 0.42] }, { c: [-0.26, 10.94, 0.15] }],
    // --- postes : où (x, y de la main, z) ; a = où on se tient pour y arriver par le guide
    postes: {
      colonne: { p: [0, 2.25, 9], a: [0, 9.7], nom: ["Colonne de winch", "Winch pedestal"] },
      ecouteB: { p: [-1.24, 1.95, 7.75], a: [-0.7, 7.9], nom: ["Winch d'écoute", "Sheet winch"] }, ecouteT: { p: [1.24, 1.95, 7.75], a: [0.7, 7.9], nom: ["Winch d'écoute", "Sheet winch"] },
      barreB: { p: [-0.78, 2.3, 11.15], a: [-0.78, 12], nom: ["Barre", "Helm"] }, barreT: { p: [0.78, 2.3, 11.15], a: [0.78, 12], nom: ["Barre", "Helm"] },
      carte: { p: [0.84, 1.25, 3.4], a: [0.4, 3.4], bas: 1, nom: ["Table à cartes", "Chart table"] }, couchette: { p: [-0.85, 0.9, 3.2], a: [-0.4, 3.2], bas: 1, nom: ["Couchette", "Bunk"] },
      cuisine: { p: [0.84, 1.2, 0.8], a: [0.4, 0.8], bas: 1, nom: ["Réchaud", "Stove"] },
      panneauBas: { p: [0, 1.7, -8.85], a: [0, -8.6], bas: 1, nom: ["Échelle", "Ladder"] }, panneau: { p: [0, 2.35, -8.6], a: [0, -7.9], nom: ["Panneau avant", "Fore hatch"] },
      mat: { p: [0, 3.3, -2.0], a: [0.75, -1.9], nom: ["Pied de mât", "Mast foot"] },
      ecouteV: { p: [0, 2.4, -6.6], a: [0.5, -6.4], nom: ["Point d'écoute", "Clew"] },
      foilB: { p: [-11, 2.3, -1.4], a: [-11, -0.6], nom: ["Foil bâbord", "Port foil"] }, foilT: { p: [11, 2.3, -1.4], a: [11, -0.6], nom: ["Foil tribord", "Starboard foil"] },
      safran: { p: [0, 2.35, 15.2], a: [0, 14.4], nom: ["Safran", "Rudder"] }
    },
    sorties: { panneauBas: [0, 2.2, -7.7], panneau: [0, 0.25, -8.5] },              // où l'échelle nous mène
    // --- voiles d'avant : point d'amure (là où on l'accroche), tête (hauteur sur le mât), chute au pied ; ris = ris pris dans la grand-voile avec elle
    voiles: {
      gennaker: { amure: [0, 2.6, -18.3], poste: [0, 2.45, -15.2], a: [0, -14.6], tete: 31, ecoute: [4.6, 3.6, 7.5], creux: 0.2, ris: 0, etage: 0 },
      plat: { amure: [0, 2.6, -18.3], poste: [0, 2.45, -15.2], a: [0, -14.6], tete: 30, ecoute: [3.2, 3.4, 5], creux: 0.12, ris: 0, etage: 1 },
      genois: { amure: [0, 2.5, -15.2], poste: [0, 2.45, -14.9], a: [0, -14.2], tete: 28, ecoute: [2.1, 3, 1.4], creux: 0.1, ris: 0, etage: 2 },
      trinquette: { amure: [0, 2.4, -10.8], poste: [0, 2.45, -10.7], a: [0, -10], tete: 21, ecoute: [1.3, 2.9, -2.4], creux: 0.09, ris: 1, etage: 3 },
      tempete: { amure: [0, 2.4, -10.8], poste: [0, 2.45, -10.7], a: [0, -10], tete: 11.5, ecoute: [1.1, 2.9, -4], creux: 0.07, ris: 3, etage: 4 }
    },
    soute: { z: [-7.7, -6.3, -4.9, -3.5, -2.3], x: 0.82, y: 0.95 },                 // casiers des sacs, alternés d'un bord à l'autre
    risPar: [1, 0.86, 0.74, 0.6],                                                   // hauteur de grand-voile qui reste selon les ris pris
    // --- gestes : tenir = secondes ; moulin = tours de manivelle
    gestes: { affaler: 3, decrocher: 2, plier: 3, amure: 1.6, ecoute: 1.6, drisse: 1.6, hisser: 34, ris: 14, border: 9, choquer: 2.2, dormir: 1.2, manger: 3, ronde: 2.2 },
    moulin: { tape: 0.62, frein: 1.7, max: 4.2, seul: 1.25 },                       // tours/s gagnés par appui alterné, frein, maximum ; vitesse quand on tient juste le bouton
    ecoute: { pres: [40, 0.92], portant: [150, 0.35], vert: 0.09 },                 // bon réglage selon l'angle au vent, et tolérance
    part: { gv: 0.55, mou: 0.35 },                                                  // vitesse sans voile d'avant ; voile d'avant très mal réglée
    // --- effet sur la vraie course (js/large.js aBord ; le serveur fait foi)
    course: {
      voile: { min: 40, duree: 3, energie: 4 },                                     // manœuvre faite à la main : au moins 40 s, 3 minutes ralenties au lieu de 12, moins de fatigue
      regle: { gain: 1.02, h: 1 }, dort: { energie: 10, vitesse: 0.98 }, repas: { h: 5, energie: 10 }, ronde: { h: 4, etat: 3 }
    },
    mer: { hs: [[0, 0.1], [8, 0.4], [15, 1.1], [22, 2.1], [30, 3.4], [40, 5], [60, 7]], houle: 0.55, longueur: 95 },   // hauteur des vagues au large selon le vent ; part de houle
    vol: { des: 13, plein: 24, haut: 1.5 },                                         // nœuds de vitesse où il commence à voler, où il vole haut ; hauteur
    ordreRonde: ["foilB", "foilT", "mat", "safran"]
  };
  // couleurs de la maquette
  ILCA.couleursBord = {
    coque: "#F2F4F5", pont: "#C9CED1", antiderapant: "#9FA6AB", carbone: "#1C1F22", filet: "#15181A", metal: "#B9C0C5", inox: "#D8DDE0", interieur: "#E4E3DD", bois: "#7A5A3C", matelas: "#2E4A6B", couverture: "#B8452C",
    vitre: "#10222B", ecran: "#071922", ecranTexte: "#7FE3FF", bout: ["#D7263D", "#1B6CA8", "#F2B705", "#2E933C", "#F5F5F5"], cire: "#E4570B", gant: "#23272A", manche: "#D7402B",
    sacs: { gennaker: "#D7263D", plat: "#F2B705", genois: "#1B6CA8", trinquette: "#2E933C", tempete: "#FF6A00" }, voile: "#ECEDEA", voileTempete: "#FF7A1F", lampe: "#FFD9A0", frontale: "#EAF3FF"
  };
  ILCA.bordTextes = {
    affaler: ["Affaler la voile", "Drop the sail"], decrocher: ["Décrocher la voile", "Unhook the sail"], plier: ["Plier dans le sac", "Pack it in the bag"], ranger: ["Ranger le sac", "Stow the bag"], prendre: ["Prendre : ", "Take: "],
    amure: ["Accrocher l'amure", "Attach the tack"], ecoute: ["Frapper l'écoute", "Tie on the sheet"], drisse: ["Accrocher la drisse", "Attach the halyard"], hisser: ["Hisser", "Hoist"], prisRis: ["Prendre un ris", "Take a reef"], largueRis: ["Larguer un ris", "Shake out a reef"],
    border: ["Border", "Trim in"], choquer: ["Choquer", "Ease"], barrer: ["Prendre la barre", "Take the helm"], carte: ["Ouvrir la carte", "Open the chart"], dormir: ["Dormir", "Sleep"], manger: ["Manger chaud", "Hot meal"], sortir: ["Monter sur le pont", "Climb on deck"], descendre: ["Descendre dans la soute", "Go down to the hold"], ronde: ["Vérifier", "Inspect"], poser: ["Poser le sac", "Drop the bag"]
  };
  // ce que le guide dit pour chaque étape
  ILCA.bordGuide = {
    affaler: ["Va à la colonne de winch et affale la voile", "Go to the winch pedestal and drop the sail"], decrocher: ["Va à l'avant décrocher la voile", "Go forward and unhook the sail"], plier: ["Plie la voile dans son sac", "Pack the sail in its bag"], ranger: ["Porte le sac dans la soute", "Carry the bag to the hold"],
    prendre: ["Prends le sac dans la soute : ", "Get the bag from the hold: "], amure: ["Porte le sac à l'avant et accroche l'amure", "Carry the bag forward and attach the tack"], ecoute: ["Frappe l'écoute au point d'écoute", "Tie the sheet to the clew"], drisse: ["Accroche la drisse au pied du mât", "Attach the halyard at the mast"],
    ris: ["Au mât, règle les ris de la grand-voile", "At the mast, set the mainsail reefs"], hisser: ["Mouline à la colonne pour hisser", "Grind at the pedestal to hoist"], regler: ["Règle l'écoute au winch, jusqu'au vert", "Trim the sheet at the winch, into the green"]
  };
})(typeof window !== "undefined" ? window : globalThis);
