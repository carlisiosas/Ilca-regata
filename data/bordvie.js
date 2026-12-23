// =====================================================================
// À BORD, LA VIE DU SKIPPER (Charles 23/12 17h40 : « il y a déjà des dizaines d'actions possibles ») : réglages, énergie, eau, réparations, imprévus.
// Ajouter un geste = une ligne dans taches (et un poste s'il se fait à un nouvel endroit). Le serveur lit aussi ce fichier : lui seul applique les effets.
// Règles : js/bordregles.js (imprevu, gainVie, soin) ; à l'écran : js/bordvie.js. Repère du bateau : voir data/bord.js. Textes [français, anglais]. [H] = à ajuster avec Charles.
// =====================================================================
(function (g) {
  const ILCA = g.ILCA = g.ILCA || {};
  // --- nouveaux endroits où l'on fait quelque chose (p = la main, a = où se tenir)
  Object.assign(ILCA.bordData.postes, {
    caisse: { p: [-1.0, 1.0, -0.3], a: [-0.5, -0.2], bas: 1, nom: ["Caisse à outils", "Toolbox"] }, cire: { p: [-1.05, 1.5, 1.35], a: [-0.45, 1.4], bas: 1, nom: ["Cirés et harnais", "Foulies and harness"] },
    vhf: { p: [1.12, 1.9, 2.55], a: [0.45, 2.4], bas: 1, nom: ["Radio VHF", "VHF radio"] }, ecran: { p: [1.2, 1.42, 4.15], a: [0.45, 4.2], bas: 1, nom: ["Ordinateur", "Computer"] }, journal: { p: [0.86, 1.06, 2.95], a: [0.45, 2.9], bas: 1, nom: ["Livre de bord", "Logbook"] },
    eau: { p: [0.98, 0.75, -0.45], a: [0.45, -0.4], bas: 1, nom: ["Dessalinisateur", "Watermaker"] }, moteur: { p: [0.78, 0.75, -2.3], a: [0.3, -2.3], bas: 1, nom: ["Moteur", "Engine"] }, pompe: { p: [0.75, 0.8, -7.75], a: [0.2, -7.6], bas: 1, nom: ["Pompe de cale", "Bilge pump"] },
    pharmacie: { p: [-1.15, 1.55, 4.55], a: [-0.45, 4.5], bas: 1, nom: ["Pharmacie", "First aid"] }, elec: { p: [0.55, 1.75, 4.93], a: [0.3, 4.3], bas: 1, nom: ["Tableau électrique", "Switch panel"] }, seau: { p: [-0.8, 0.5, -3.55], a: [-0.2, -3.5], bas: 1, nom: ["Le seau", "The bucket"] },
    ecouteGV: { p: [0, 1.95, 12.75], a: [0, 12.05], nom: ["Écoute de grand-voile", "Mainsheet"] }, cunni: { p: [0, 2.75, -1.55], a: [0.8, -1.15], nom: ["Cunningham", "Cunningham"] }, harnaisMat: { p: [-0.28, 3.2, -2.2], a: [-0.85, -2.0], nom: ["Drisse de mât", "Mast halyard"] },
    hydro: { p: [-1.25, 2.45, 15.6], a: [-1.0, 14.9], nom: ["Hydrogénérateur", "Hydrogenerator"] }, video: { p: [1.55, 2.95, 14.3], a: [0.7, 14.2], nom: ["Caméra", "Camera"] }, peche: { p: [1.35, 2.6, 15.55], a: [0.95, 14.95], nom: ["Ligne de traîne", "Fishing line"] },
    solaire: { p: [0.98, 2.8, 3.4], a: [1.45, 3.4], nom: ["Panneaux solaires", "Solar panels"] }, winchB: { p: [-1.24, 2.0, 10.3], a: [-0.7, 10.2], nom: ["Winch bâbord", "Port winch"] }, winchT: { p: [1.24, 2.0, 10.3], a: [0.7, 10.2], nom: ["Winch tribord", "Starboard winch"] },
    poseMatos: { p: [0, 2.3, 14.0], a: [0, 14.0], nom: ["Au vent", "Windward side"] }
  });
  ILCA.bordVie = {
    gainMax: 1.04,                                                  // toutes les petites aides ensemble, au plus +4 % [H]
    jauges: { eau: { t: "eau", parH: 6 }, batterie: { t: ["moteur", "hydro"], parH: 7 } },   // points perdus par heure depuis la dernière fois
    // tenir = secondes ; tape = coups alternés (pompe, manivelle) ; h = heures avant de pouvoir recommencer ; energie, etat = points gagnés ; gain = vitesse pendant « dure » heures
    taches: {
      // réglages : le bateau va un peu plus vite
      foils: { cat: "vite", nom: ["Régler les foils", "Set the foils"], h: 2, gain: 1.01, dure: 2, fait: ["Foils réglés", "Foils set"] },
      gv: { cat: "vite", nom: ["Régler la grand-voile", "Trim the mainsail"], h: 1, gain: 1.01, dure: 1, fait: ["Grand-voile bien réglée", "Mainsail well trimmed"] },
      cunni: { cat: "vite", poste: "cunni", nom: ["Étarquer la grand-voile", "Tension the luff"], tape: 9, h: 3, gain: 1.005, dure: 3, fait: ["Guindant bien tendu", "Luff nice and tight"] },
      matos: { cat: "vite", nom: ["Matosser : le poids au vent", "Stack the gear to windward"], h: 2, gain: 1.012, dure: 3, fait: ["Matossage fini, le bateau est plus puissant", "Gear stacked, the boat has more power"] },
      solaire: { cat: "bateau", poste: "solaire", nom: ["Nettoyer les panneaux solaires", "Clean the solar panels"], tape: 8, outil: "brosse", h: 24, etat: 1, fait: ["Panneaux propres", "Panels clean"] },
      graisseB: { cat: "bateau", poste: "winchB", nom: ["Graisser le winch bâbord", "Grease the port winch"], tenir: 4, outil: "graisse", h: 24, etat: 1, fait: ["Il tourne comme un neuf", "Spins like new"] },
      graisseT: { cat: "bateau", poste: "winchT", nom: ["Graisser le winch tribord", "Grease the starboard winch"], tenir: 4, outil: "graisse", h: 24, etat: 1, fait: ["Il tourne comme un neuf", "Spins like new"] },
      matHaut: { cat: "bateau", nom: ["Monter vérifier la tête de mât", "Climb to check the masthead"], h: 24, etat: 3, fait: ["Tout est solide là-haut", "All solid up there"] },
      moteur: { cat: "bateau", poste: "moteur", nom: ["Charger les batteries au moteur", "Charge batteries with the engine"], tenir: 3.5, h: 4, fait: ["Batteries pleines", "Batteries full"] },
      hydro: { cat: "bateau", poste: "hydro", nom: ["Descendre l'hydrogénérateur", "Lower the hydrogenerator"], tenir: 3, h: 4, fait: ["L'hélice dans l'eau recharge les batteries", "The propeller recharges the batteries"] },
      meteo: { cat: "nav", poste: "ecran", nom: ["Télécharger la météo", "Download the weather"], tenir: 2.5, h: 0, info: "meteo" },
      ais: { cat: "nav", poste: "ecran", nom: ["Regarder l'AIS", "Check the AIS"], tenir: 1, h: 0, info: "ais" },
      journal: { cat: "nav", poste: "journal", nom: ["Écrire le livre de bord", "Write the logbook"], tenir: 3, h: 4, info: "journal" },
      video: { cat: "nav", poste: "video", nom: ["Filmer un message", "Film a message"], tenir: 4, h: 8, energie: 2, fait: ["Vidéo envoyée, les messages arrivent : ça remonte le moral", "Video sent, messages pour in: great for morale"] },
      // le marin : il faut boire, manger, se laver, dormir
      eau: { cat: "moi", poste: "eau", nom: ["Faire de l'eau douce", "Make fresh water"], tape: 12, h: 3, energie: 2, fait: ["Gourdes pleines", "Bottles full"] },
      cafe: { cat: "moi", main: 1, poste: "cuisine", nom: ["Boire un café", "Drink a coffee"], tenir: 3, h: 3, energie: 3, fait: ["Un café, et ça repart", "Coffee, and off we go"] },
      terre: { cat: "moi", poste: "vhf", nom: ["Appeler la terre", "Call home"], tenir: 4, h: 10, energie: 3, fait: ["Un coup de fil à la famille, le moral est bon", "A call home, spirits are up"] },
      soin: { cat: "moi", poste: "pharmacie", nom: ["Soigner ses mains", "Treat your hands"], tenir: 3, h: 20, energie: 2, fait: ["Pansements faits", "Hands patched up"] },
      seau: { cat: "moi", poste: "seau", nom: ["Passer aux toilettes", "Use the bucket"], tenir: 3, h: 8, energie: 1, fait: ["Un seau, comme sur tous les bateaux de course", "A bucket, like on every race boat"] },
      peche: { cat: "moi", nom: ["Pêcher à la traîne", "Trail a fishing line"], h: 12, energie: 4, fait: ["Un beau poisson pour ce soir", "A fine fish for tonight"] },
      // imprévus : ils arrivent tout seuls. parH = toutes les combien d'heures on tire au sort, prob = chance ; lieux = où
      algues: { cat: "imprevu", nom: ["Enlever les algues du safran", "Clear weed off the rudder"], poste: "safran", tenir: 4, outil: "gaffe", parH: 9, prob: 0.4, etat: 1, energie: 0, fait: ["Safran libre", "Rudder clear"] },
      alguesF: { cat: "imprevu", nom: ["Enlever les algues du foil", "Clear weed off the foil"], poste: "foilT", tenir: 4, outil: "gaffe", parH: 13, prob: 0.4, etat: 1, fait: ["Foil propre", "Foil clean"] },
      filet: { cat: "imprevu", nom: ["Recoudre le filet", "Mend the net"], tape: 10, outil: "aiguille", parH: 15, prob: 0.4, etat: 3, lieux: [[-5, 2.0, 2], [5.5, 2.0, 4], [-7, 2.0, 6], [6.5, 2.0, -1]], fait: ["Filet recousu", "Net mended"] },
      accroc: { cat: "imprevu", nom: ["Réparer l'accroc dans la voile", "Patch the tear in the sail"], tenir: 5, outil: "toile", parH: 18, prob: 0.4, etat: 3, lieux: [[0.05, 4.65, -0.9]], a: [0.85, -0.9], fait: ["La voile tient", "The sail will hold"] },
      hauban: { cat: "imprevu", nom: ["Resserrer un hauban", "Tighten a shroud"], tape: 10, outil: "cle", parH: 16, prob: 0.4, etat: 3, lieux: [[-11, 2.45, 1], [11, 2.45, 1]], fait: ["Hauban bien tendu", "Shroud tight"] },
      cale: { cat: "imprevu", nom: ["Pomper l'eau de la cale", "Pump out the bilge"], poste: "pompe", tape: 16, parH: 8, prob: 0.4, etat: 2, fait: ["La cale est sèche", "The bilge is dry"] },
      bouts: { cat: "imprevu", nom: ["Démêler les bouts", "Untangle the lines"], tape: 9, parH: 7, prob: 0.4, etat: 1, lieux: [[0.15, 1.42, 7.75]], a: [0, 8.2], fait: ["Tout est lové", "All coiled"] },
      poissons: { cat: "imprevu", nom: ["Remettre les poissons volants à l'eau", "Throw the flying fish back"], court: ["Remettre à l'eau", "Throw back"], tenir: 0.7, parH: 10, prob: 0.4, etat: 0, energie: 1, lieux: [[0.75, 2.26, -4.8], [-0.6, 2.26, -7.6], [4.2, 2.0, 3]], tous: 1, fait: ["Plus un poisson à bord", "No fish left on board"] },
      bazar: { cat: "imprevu", nom: ["Ranger la cabine", "Tidy the cabin"], court: ["Ramasser", "Pick up"], tenir: 0.7, parH: 9, prob: 0.4, etat: 0, energie: 1, bas: 1, lieux: [[0.3, 0.32, 1.7], [-0.25, 0.32, 0.3], [0.1, 0.32, 3.9]], tous: 1, fait: ["Cabine rangée", "Cabin tidy"] },
      drisse: { cat: "imprevu", nom: ["Décoincer la drisse en tête de mât", "Free the halyard at the masthead"], parH: 30, prob: 0.4, etat: 4, fait: ["Drisse libre", "Halyard free"] },
      cargo: { cat: "imprevu", nom: ["Un cargo approche : le repérer et l'appeler", "A cargo ship is close: spot it and call it"], outil: "jumelles", parH: 12, prob: 0.4, etat: 0, energie: 2, fait: ["Le cargo t'a vu, il s'écarte", "The ship has seen you and alters course"] }
    },
    outils: { cle: ["Clé à hauban", "Shroud key"], graisse: ["Graisse", "Grease"], aiguille: ["Aiguille et fil", "Needle and thread"], toile: ["Toile adhésive", "Sail tape"], gaffe: ["Gaffe", "Boat hook"], brosse: ["Brosse et seau", "Brush and bucket"], jumelles: ["Jumelles", "Binoculars"] },
    cats: { imprevu: ["À réparer maintenant", "Fix now"], vite: ["Pour aller plus vite", "To go faster"], bateau: ["Entretien du bateau", "Boat care"], moi: ["Prendre soin de toi", "Look after yourself"], nav: ["Navigation", "Navigation"] },
    mat: { haut: 26, parTour: 0.85, descente: 4.5, marche: 1.1 },    // montée au mât : hauteur, mètres par tour, vitesses
    matos: { z: [13.5, 14.15, 14.8], x: 1.2, y: 2.38 },              // les trois sacs de matériel sur la plage arrière
    peche: { attente: [25, 70], tape: 14 },                          // secondes avant que ça morde ; coups pour remonter
    vague: { hs: 1.2, z: -6, recul: 3.2 },                           // paquet de mer à l'avant : sans harnais on recule de 3 m
    entrainement: { debut: ["filet", "cale", "algues"], toutes: 100 },   // sortie d'entraînement : imprévus du départ, puis un nouveau toutes les 100 s
    couleurs: { algue: "#4C6B2A", poisson: "#8FB4C8", trou: "#0B0D0E", eau: "#3C6F86", matos: "#3E4A52", moteur: "#B9322B", cargo: "#7B2D26", cargoHaut: "#E9E6DC", conteneurs: ["#C8553D", "#2E6E8E", "#D9A441", "#5A7D4F"] },
    textes: { prendre: ["Prends ", "Get the "], caisse: [" dans la caisse à outils", " from the toolbox"], descendreFoil: ["Descendre le foil", "Lower the foil"], monterFoil: ["Remonter le foil", "Raise the foil"], ouvrir: ["Ouvrir la caisse", "Open the toolbox"], monter: ["Monter au mât", "Climb the mast"], jumelles: ["Regarder aux jumelles", "Use the binoculars"], harnaisOn: ["Mettre le harnais", "Put on the harness"], harnaisOff: ["Enlever le harnais", "Take off the harness"], secher: ["Mettre des habits secs", "Put on dry clothes"], lampe: ["Allumer ou éteindre", "Lights on or off"], sac: ["Prendre le sac de matériel", "Pick up the gear bag"], poser: ["Poser au vent", "Put it to windward"], ligne: ["Mettre la ligne à l'eau", "Put the line out"], remonter: ["Remonter la ligne", "Reel it in"], cargo: ["Appeler le cargo", "Call the ship"], borderGV: ["Border la grand-voile", "Trim the main in"], choquerGV: ["Choquer la grand-voile", "Ease the main"], verifier: ["Vérifier la tête de mât", "Check the masthead"], decoincer: ["Décoincer la drisse", "Free the halyard"], descendre: ["Descendre", "Climb down"] }
  };
})(typeof window !== "undefined" ? window : globalThis);
