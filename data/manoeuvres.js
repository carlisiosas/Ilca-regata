// Boutons de manœuvre selon l'allure (v1.92, Charles 23/12 13h01) : quand tu changes d'allure, un bouton apparaît (choquer, border, envoyer
// le spi, relever la dérive…). Tu appuies : l'équipage le fait et le bateau relance. Tu n'appuies pas : l'équipage finit par le faire tout seul,
// sans relance (jamais de blocage). Logique : js/manoeuvres.js. Réglages [H] = à valider par Charles.
window.ILCA = window.ILCA || {};
ILCA.manoeuvresCfg = {
  pres: 62, portant: 112, marge: 6,   // degrés du vent réel : limites près / largue / portant, et marge pour ne pas clignoter
  stable: 0.7,             // s dans la nouvelle allure avant que le bouton apparaisse
  attente: 7,              // s : après, l'équipage le fait tout seul
  attenteSuite: 4,         // s : attente plus courte quand une autre manœuvre est prête derrière
  relance: 0.1,            // vitesse en plus (part de la vitesse) si on appuie tout de suite…
  relanceTard: 0.05,       // …et si on appuie au dernier moment
  baisse: 0.022,           // le surplus retombe de tant par seconde (0,1 dure environ 4,5 s)
  repos: 14,               // s : la même manœuvre ne relance pas plus souvent (pas de gain à zigzaguer)
  // libellés du bouton ; ecoute = la voile attend l'ordre (un peu trop bordée / trop choquée) ; geste = ce que font les équipiers (1 tirent, -1 filent)
  actions: {
    choquer: { nom: "Choquer la voile", ecoute: 0.1, geste: -1 }, border: { nom: "Border la voile", ecoute: -0.1, geste: 1 },
    spi: { nom: "Envoyer le spi", geste: 1 }, affaler: { nom: "Affaler le spi", geste: 1, attente: 3.5 },
    gennaker: { nom: "Envoyer le gennaker", geste: 1 }, affalerG: { nom: "Affaler le gennaker", geste: 1, attente: 3.5 },
    releverDerive: { nom: "Relever la dérive", geste: 1 }, baisserDerive: { nom: "Baisser la dérive", geste: -1 },
    ouvrirAile: { nom: "Ouvrir l'aile", geste: -1 }, fermerAile: { nom: "Fermer l'aile", geste: 1 },
    foils: { nom: "Régler les foils", geste: 1 }, reculer: { nom: "Reculer le poids", geste: -1 }, avancer: { nom: "Avancer le poids", geste: 1 }
  },
  // ce qu'il y a à faire, dans l'ordre : en abattant (abat), en arrivant au portant (portant), en lofant (lofe), en arrivant au près (pres)
  series: {
    defaut: { abat: ["choquer"], portant: ["releverDerive"], lofe: ["border"], pres: ["baisserDerive"] },
    "470": { abat: ["choquer"], portant: ["spi"], lofe: ["border"], pres: [], spi: ["spi", "affaler"] },
    "Nacra 17": { abat: ["choquer"], portant: ["gennaker"], lofe: ["border"], pres: [], spi: ["gennaker", "affalerG"] },
    J70: { abat: ["choquer"], portant: ["spi"], lofe: ["border"], pres: [], spi: ["spi", "affaler"] },
    J80: { abat: ["choquer"], portant: ["spi"], lofe: ["border"], pres: [], spi: ["spi", "affaler"] },
    iQFoil: { abat: ["choquer"], portant: ["reculer"], lofe: ["border"], pres: ["avancer"] },
    "Formula Kite": { abat: ["choquer"], portant: ["reculer"], lofe: ["border"], pres: ["avancer"] },
    AC40: { abat: ["choquer"], portant: ["foils"], lofe: ["border"], pres: ["foils"] },
    AC75: { abat: ["choquer"], portant: ["foils"], lofe: ["border"], pres: ["foils"] },
    F50: { abat: ["ouvrirAile"], portant: ["foils"], lofe: ["fermerAile"], pres: ["foils"] }
  }
};
