// =====================================================================
// ÉQUIPE TECHNIQUE (Charles 22/12) : le semi-rigide d'assistance (RIB). Réglages du mode ; calculs dans js/equipe.js.
// [H] = hypothèse, à ajuster avec les retours de Charles.
// =====================================================================
window.ILCA = window.ILCA || {};
ILCA.equipeData = {
  // --- Trois RIB prêts à l'emploi : mêmes champs que le garage du zod (data/semirigide.js) + charges posées à bord.
  // couleurs « c » en lumière linéaire (rendu des matières du zod) : plus sombres ici qu'à l'écran
  // charges : m en kg, x en m depuis le milieu du bateau (+ vers l'avant)
  ribs: {
    leger: { nom: ["Le Léger", "The Light One"], sous: ["Petit et vif, tourne sur place", "Small and lively, turns on a dime"],
      zod: { long: 5.5, forme: "v", n: 1, ch: 115, boud: "gros", cons: "centrale", sieg: "jockey", c: { coque: "#E7ECEE", boudin: "#C71800", console: "#E3E5E7", moteur: "#020202", pilote: "#020C2C", siege: "#020202" } },
      charges: [] },
    costaud: { nom: ["Le Costaud", "The Tough One"], sous: ["Lourd, passe dans la mer, long à déjauger", "Heavy, soft in waves, slow to plane"],
      zod: { long: 8, forme: "grandv", n: 2, ch: 115, boud: "gros", cons: "cabine", sieg: "quatre", arc: "ttop", c: { coque: "#020C2C", boudin: "#979EA5", console: "#E3E5E7", moteur: "#020202", toit: "#E7ECEE", pilote: "#B31001", siege: "#020202" } },
      charges: [{ m: 180, x: 1.2 }, { m: 160, x: -1.6 }] },   // caisse à outils et pièces devant, glacière et bouts derrière
    rapide: { nom: ["Le Rapide", "The Fast One"], sous: ["Très vite, saute et vire large", "Very fast, jumps and turns wide"],
      zod: { long: 6.5, forme: "redans", n: 1, ch: 300, boud: "fins", cons: "course", sieg: "baquets", c: { coque: "#020202", boudin: "#950106", console: "#020202", moteur: "#E7ECEE", pilote: "#020202", siege: "#950106" } },
      charges: [] }
  },

  // --- Comportement ---
  rib: {
    masseCoque: 1170, longRef: 6.5, masseMetre: 260,   // kg : coque de 6,5 m avec deux équipiers et l'essence ; kg par mètre en plus [H]
    crouch: 64,               // vitesse de pointe = 64 × racine(ch / kg), en m/s (formule de Crouch) : trop chargé, il va moins vite
    bras: -0.42,              // position des moteurs, en part de la longueur (derrière)
    reculRef: 0.085,          // centre de gravité « normal » : 8,5 % de la longueur derrière le milieu ; au-delà le bateau se cabre [H]
    bosse: 2700,              // N : effort pour passer la bosse avant de planer, pour 1 600 kg [H]
    vDejauge0: 4.4, vDejauge1: 9.2,   // m/s (≈ 9 à 18 nds) : passage au planing d'un bateau de charge normale [H]
    tauDejauge: 0.7,          // s : la coque met un moment à sortir de l'eau ou à se rasseoir
    accroche: { v: 0.62, grandv: 0.68, redans: 0.46, cata: 0.64 },   // g : tenue latérale de la coque au planing ; au-delà ça dérape [H]
    glisseRef: 1.7,           // m/s de glisse latérale pour toute l'accroche
    accrocheArret: 0.22,      // part de l'accroche à très basse vitesse
    survirage: 1.4,          // le volant demande un peu plus que ce que la coque tient : l'arrière part
    rappel: 0.55,             // la coque se remet dans l'axe de sa route (1/s par rad de dérapage)
    lacetMax: 1.35, lacetVitesse: 0.2, lacetGaz: 0.62,   // rad/s ; rad/s par m/s ; à l'arrêt c'est le jet de l'hélice qui tourne
    sansGaz: 0.4,             // gaz coupés, un hors-bord ne garde que 40 % de sa direction (pas de safran)
    reponseLacet: 0.3,        // s, pour 1 100 kg
    reponseGaz: 0.5, reponseVolant: 7,
    pente: 0.75,              // part de la pente des vagues ressentie : il dévale les vagues et peine à les monter
    deriveVent: 0.035,        // part de la vitesse du vent, à l'arrêt : un RIB vide dérive
    ventilGlisse: 0.3         // rad de dérapage à partir duquel l'hélice aspire de l'air
  },

  // --- Sillage : grosse vague quand on laboure (8 à 16 nds), petite au ralenti et au planing ---
  sillage: {
    creux: 0.55,              // m : hauteur de la vague au pire, pour 1 600 kg [H]
    vPire: 6.3, largeur: 3.0, // m/s : vitesse du pire sillage, et largeur de la bosse
    planing: 0.34,            // part qui reste au planing
    angle: 0.34, cMax: 3.4,   // le V s'ouvre à 0,34 × la vitesse du RIB, au plus 3,4 m/s
    portee: 45, pas: 3, duree: 16,   // m d'amortissement ; un point tous les 3 m ; gardé 16 s
    ralenti: 0.32, roulis: 1.5,      // effet sur un voilier : perte de vitesse et coup de roulis pour une secousse de 1
    seuil: 0.16, delai: 3     // en dessous, le voilier ne sent rien ; s avant qu'il compte une nouvelle secousse
  },

  // --- Épreuves de pilotage : temps en s pour l'étoile de rapidité ---
  epreuves: {
    libre: { nom: ["Sortie libre", "Free ride"], sous: ["Balade au milieu d'une flotte d'ILCA", "Ride among an ILCA fleet"], flotte: 7 },
    slalom: { nom: ["Slalom", "Slalom"], sous: ["Dix portes, rouge à gauche, vert à droite", "Ten gates, red to port, green to starboard"], portes: 10, ecart: 70, decalage: 16, largeur: 14, temps: 62 },
    approche: { nom: ["Approche douce", "Gentle approach"], sous: ["Viens bord à bord de trois ILCA arrêtés", "Come alongside three stopped ILCAs"], bateaux: 3, distance: 190, temps: 135, tenue: 2, portee: 1.5, vMax: 1.1, choc: 0.9 },
    patrouille: { nom: ["Patrouille calme", "Quiet patrol"], sous: ["Fais le tour de la flotte sans la secouer", "Go round the fleet without shaking it"], flotte: 9, rayon: 16, temps: 135 }
  },
  ordre: ["libre", "slalom", "approche", "patrouille"],
  couleurs: { babord: "#D7261E", tribord: "#1FA84F", bande: "#FFFFFF", cible: "#E4570B" }   // balisage français : rouge à bâbord, vert à tribord en entrant
};
