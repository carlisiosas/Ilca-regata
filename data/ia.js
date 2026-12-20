// =====================================================================
// ADVERSAIRES IA — chiffres modifiables. niveau 0 = débutant, 1 = régatier.
// Chaque bateau tire son niveau autour du niveau choisi (dispersion).
// [H] = hypothèse à valider.
// =====================================================================
window.ILCA = window.ILCA || {};
ILCA.iaParams = {
  niveaux: { debutant: 0.15, club: 0.5, regatier: 0.85 },
  dispersion: 0.15,              // écart de niveau dans la flotte [H]
  erreurCapMax: 6,               // degrés d'erreur de barre d'un débutant (0,8° pour le meilleur) [H]
  erreurReglageMax: 0.35,        // écart maxi aux réglages conseillés (débutant) [H]
  erreurEcouteMax: 0.07,         // écoute moins bien réglée (débutant) [H]
  seuilBascule: [12, 4],         // degrés de refus avant de virer : débutant, régatier [H]
  depassementLayline: [12, 2],   // degrés au-delà de la layline : débutant, régatier [H]
  retardDepart: [9, 1.2],        // secondes d'erreur de timing au départ : débutant, régatier [H]
  erreursParHeure: [14, 2],      // grosses erreurs (mauvais virement, bouée frôlée…) : débutant, régatier [H]
  protesteProba: [0.4, 0.9],     // chance de réclamer quand on lui refuse la priorité [H]
  faitSesToursProba: [0.4, 0.95],// chance de faire ses deux tours quand il est fautif [H]
  noms: ["Léa", "Tom", "Marco", "Giulia", "Hugo", "Inès", "Ben", "Sofia", "Max", "Elena", "Jules", "Nina", "Pablo", "Anna", "Luca", "Mia", "Noah", "Clara", "Finn", "Zoé"],
  nations: ["FRA", "ITA", "GBR", "ESP", "GER", "NED", "SUI", "AUT", "BEL", "POR", "DEN", "SWE"],
  gilets: [0xd8342b, 0x2a9d4b, 0xf0b400, 0x7b3fb5, 0x1b8fb3, 0xe8701c, 0x333333, 0xc2185b, 0x5d8a2f, 0x0e5aa7]
};
