// =====================================================================
// SONO DU SEMI-RIGIDE DU JURY (Charles 20/12) : le jury met une radio ou un titre, tout le monde l'entend,
// plus fort près du ZOD. Titres = extraits officiels de 30 s du catalogue Deezer (recherche via le serveur :
// le titre entier n'est pas possible, Deezer interdit de rediffuser un abonnement). Radios = flux publics en direct.
// Pour ajouter une radio : { nom, url } (adresse du flux mp3/aac en https).
// =====================================================================
window.ILCA = window.ILCA || {};
ILCA.sono = {
  radios: [
    { nom: "Rire & Chansons", url: "https://scdn.nrjaudio.fm/adwz2/fr/30401/mp3_128.mp3?origine=fluxradios" },
    { nom: "Skyrock", url: "https://icecast.skyrock.net/s/natio_mp3_128k" },
    { nom: "NRJ", url: "https://scdn.nrjaudio.fm/adwz2/fr/30001/mp3_128.mp3?origine=fluxradios" },
    { nom: "Nostalgie", url: "https://scdn.nrjaudio.fm/adwz2/fr/30601/mp3_128.mp3?origine=fluxradios" },
    { nom: "Radio Nova", url: "https://novazz.ice.infomaniak.ch/novazz-128.mp3" },
    { nom: "FIP", url: "https://icecast.radiofrance.fr/fip-midfi.mp3" },
    { nom: "Mouv'", url: "https://icecast.radiofrance.fr/mouv-midfi.mp3" }
  ],
  // titres proposés d'un geste (recherche Deezer, premier résultat)
  titres: ["Stan Eminem", "Wellerman Nathan Evans", "Les Sardines Patrick Sébastien", "Sweet Caroline Neil Diamond", "He's a Pirate Klaus Badelt", "La danse des canards", "Lose Yourself Eminem", "Le Lac du Connemara Michel Sardou"],
  portee: 400,      // m : au-delà on n'entend plus la sono
  volume: 0.8,      // volume à côté du ZOD
  volumeJury: 0.6   // volume pour le jury lui-même (il est sur le bateau)
};
