// Nouveautés de chaque mise à jour (la plus récente en premier). Une entrée = une version : elle sert à l'accueil (numéro),
// à la petite notification automatique (js/notifs.js) et au serveur (/ping annonce la version en ligne aux jeux déjà ouverts).
// Règle : pas de mise à jour sans son entrée ici. points : [français, anglais], une ligne courte chacun.
(function (g) {
  const ILCA = g.ILCA = g.ILCA || {};
  ILCA.nouveautes = [
    { v: "1.88", d: "2026-12-23", points: [["Les adversaires prennent enfin le départ : ils évitent la côte, freinent avant la ligne et se dégagent quand ils se touchent", "Rivals now start properly: they avoid the shore, slow down before the line and break free after contact"], ["Les foils ne sortent plus de l'eau, sauf en iQFoil sur une très grosse vague au près", "Foils no longer leave the water, except on iQFoil over a very big wave upwind"], ["Carrière F50 : tu barres toi-même ton bateau en 3D", "F50 career: you helm your own boat in 3D"], ["Le mode Équipe technique est retiré", "Shore team mode has been removed"]] },
    { v: "1.87", d: "2026-12-23", points: [["Bouton « Carrière F50 » directement sur l'accueil", "“F50 career” button right on the home screen"]] },
    { v: "1.86", d: "2026-12-23", points: [["Écurie contre écurie : ton équipe F50 affronte celles des autres joueurs, onglet « En ligne » de la carrière", "Team against team: your F50 team races other players' teams, in the career's “Online” tab"], ["Salon avec lien d'invitation, à égalité ou avec ta vraie carrière", "Room with an invite link, on equal terms or with your real career"], ["Couvre un rival une fois par manche pour lui donner de l'air sale", "Cover a rival once per race to give them dirty air"]] },
    { v: "1.85", d: "2026-12-23", points: [["Carrière de manager F50 : fonde ton écurie", "F50 manager career: found your team"], ["Équipiers, marché, sponsors, recherche, staff, académie, presse et cinq écuries rivales", "Crew, market, sponsors, research, staff, academy, press and five rival teams"], ["Tes courses en 3D à la radio, ou en accéléré avec tes choix", "Your races in 3D by radio, or in fast mode with your calls"]] },
    { v: "1.84", d: "2026-12-23", points: [["Une cloche pour voir les nouveautés et les messages", "A bell for news and messages"], ["Le jeu prévient quand une mise à jour est prête", "The game tells you when an update is ready"]] },
    { v: "1.83", d: "2026-12-23", points: [["Des détails sur tous les bateaux : équipages, coques, voiles", "Detail on every boat: crews, hulls, sails"], ["Dossard à ton numéro et spis colorés", "Bib with your number and coloured spinnakers"], ["Nouveau semi-rigide avec un vrai pilote", "New RIB with a real driver"]] },
    { v: "1.82", d: "2026-12-22", points: [["Du vent jusqu'à 40 nœuds et des vagues bien plus grosses", "Wind up to 40 knots and much bigger waves"], ["Le surf marche sur tous les bateaux, même à foils", "Surfing works on every boat, foilers included"], ["La traînée blanche part des foils", "The white wake now comes off the foils"]] },
    { v: "1.81", d: "2026-12-22", points: [["Des vagues moins régulières, avec des crêtes qui cassent et des embruns", "Less regular waves with breaking crests and spray"]] },
    { v: "1.80", d: "2026-12-22", points: [["Nouvelle carte du parcours, à toucher pour l'agrandir", "New course map, tap to enlarge"], ["Bouées numérotées et flèches du côté à tourner", "Numbered marks and arrows showing which way to round"]] },
    { v: "1.79", d: "2026-12-22", points: [["Une eau plus belle, avec la lumière dans les crêtes", "More beautiful water, light through the crests"]] },
    { v: "1.78", d: "2026-12-22", points: [["Toutes les tenues et toutes les couleurs sont libres", "Every outfit and colour is free"]] },
    { v: "1.77", d: "2026-12-22", points: [["Équipe technique : une journée entière avec ton F50", "Shore team: a full day with your F50"]] }
  ];
  ILCA.version = ILCA.nouveautes[0].v;
  // 1 si a est plus récente que b, -1 si plus ancienne, 0 si pareil
  ILCA.compareVersions = (a, b) => { const x = String(a).split(".").map(Number), y = String(b).split(".").map(Number); for (let i = 0; i < 3; i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d > 0 ? 1 : -1; } return 0; };
})(typeof window !== "undefined" ? window : globalThis);
