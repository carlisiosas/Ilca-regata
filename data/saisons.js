// Événements saisonniers (Charles série 13 : OUI). Actifs selon la date du téléphone, chaque année.
// du / au : "MM-JJ" (inclus ; un événement peut passer d'une année à l'autre, ex. du 12-15 au 01-02).
// skins : tenues et couleurs ajoutées à la liste du Profil, libres toute l'année.
// bouees : couleur des bouées pendant l'événement ; guirlande : ampoules de couleur sur le bateau comité.
(function () {
  const ILCA = window.ILCA = window.ILCA || {};
  const coul = (c, m, r) => ({ c, m: m || 0, r: r != null ? r : 0.4 });
  ILCA.saisons = [
    { id: "noel", nom: "Régates de Noël", nomEn: "Christmas regattas", du: "12-15", au: "01-02",
      bouees: "#C8102E", guirlande: ["#FF3B30", "#30D158", "#FFD60A", "#0A84FF"],
      bulletin: "Le comité vous souhaite un joyeux Noël, sans rappel général.", bulletinEn: "The committee wishes you a merry Christmas, without general recalls.",
      skins: [
        ["casquette", "bonnet", "Bonnet de Noël", "Santa hat", coul("#C8102E", 0, 0.8)],
        ["voile", "sapin", "Sapin", "Fir tree", "#9FD3A8"],
        ["coque", "sucre", "Sucre d'orge", "Candy cane", coul("#E23B3B", 0, 0.2)],
        ["gilet", "lutin", "Lutin", "Elf", "#1E8C3A"]
      ] },
    { id: "halloween", nom: "Régate d'Halloween", nomEn: "Halloween regatta", du: "10-25", au: "11-01",
      bouees: "#FF7518",
      bulletin: "Attention, bouées hantées.", bulletinEn: "Careful, haunted marks.",
      skins: [
        ["casquette", "citrouille", "Citrouille", "Pumpkin", coul("#FF7518", 0, 0.7)],
        ["coque", "sorciere", "Nuit de sorcière", "Witch night", coul("#3B1F4F", 0.2, 0.25)],
        ["voile", "brume", "Brume verte", "Green mist", "#BFE8B0"]
      ] },
    { id: "ete", nom: "Régates d'été", nomEn: "Summer regattas", du: "07-01", au: "08-31",
      bulletin: "Crème solaire obligatoire, c'est la règle 1.", bulletinEn: "Sunscreen is mandatory, that's rule 1.",
      skins: [
        ["casquette", "paille", "Chapeau de paille", "Straw hat", coul("#E2C67A", 0, 0.9)],
        ["voile", "tournesol", "Tournesol", "Sunflower", "#FFE27A"],
        ["coque", "lagon", "Lagon", "Lagoon", coul("#3CC7C2", 0, 0.2)]
      ] }
  ];
  // les skins saisonniers rejoignent la liste 
  if (ILCA.skins) for (const S of ILCA.saisons) for (const [cat, id, nom, nomEn, v] of S.skins) {
    const x = { id: cat + "-" + id, cat, nom, nomEn, rar: "s", v, saison: S.id };
    ILCA.skins.liste.push(x); ILCA.skins.parId[x.id] = x;
  }
  const md = d => (d.getMonth() + 1) * 100 + d.getDate(), lit = s => +s.slice(0, 2) * 100 + +s.slice(3, 5);
  // événement en cours (ou null). ?saison=noel dans l'adresse pour tester.
  ILCA.saisonActive = function (date) {
    try { const q = new URLSearchParams(location.search).get("saison"); if (q) return ILCA.saisons.find(s => s.id === q) || null; } catch (e) {}
    const m = md(date || new Date());
    return ILCA.saisons.find(s => { const a = lit(s.du), b = lit(s.au); return a <= b ? m >= a && m <= b : m >= a || m <= b; }) || null;
  };
})();
