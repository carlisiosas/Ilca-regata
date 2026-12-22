// Skins gagnés dans des boîtes (Charles 20/12 21h54) : une boîte à chaque manche, ~100 skins, raretés, gratuit, aucun achat.
// Pour en ajouter : une ligne dans la bonne catégorie. id unique (lettres, chiffres, tirets), rareté : c (commun), r (rare), e (épique), l (légendaire).
// Finitions : c = couleur, m = métal (0-1), r = rugosité (0-1). Voile : teinte qui multiplie le tissu blanc.
(function () {
  const ILCA = window.ILCA = window.ILCA || {};
  const coul = (c, m, r) => ({ c, m: m || 0, r: r != null ? r : 0.32 });
  const L = [];
  const cat = (k, rows) => rows.forEach(([id, nom, nomEn, rar, v]) => L.push({ id: k + "-" + id, cat: k, nom, nomEn, rar, v }));
  cat("coque", [
    ["blanc", "Blanc", "White", "d", coul("#F5F6F3")],
    ["perle", "Gris perle", "Pearl grey", "c", coul("#D9DCDC")], ["marine", "Bleu marine", "Navy", "c", coul("#1E2F4F")], ["ciel", "Bleu ciel", "Sky blue", "c", coul("#8FC3E8")],
    ["rouge", "Rouge", "Red", "c", coul("#C9302C")], ["orange", "Orange", "Orange", "c", coul("#E8742A")], ["jaune", "Jaune", "Yellow", "c", coul("#F2C531")],
    ["eau", "Vert d'eau", "Sea green", "c", coul("#9FD8C8")], ["sapin", "Vert sapin", "Pine green", "c", coul("#1F4D3A")], ["noir", "Noir", "Black", "c", coul("#18191B", 0, 0.25)],
    ["rose", "Rose", "Pink", "c", coul("#F0A3B8")], ["violet", "Violet", "Purple", "c", coul("#5B3A8C")], ["turquoise", "Turquoise", "Turquoise", "c", coul("#2BB3B1")],
    ["sable", "Sable", "Sand", "c", coul("#D8C49A")], ["anthracite", "Anthracite", "Charcoal", "c", coul("#3A3E43")],
    ["france", "Bleu France", "French blue", "r", coul("#1F4FB8")], ["ferrari", "Rouge course", "Racing red", "r", coul("#D40000", 0.1, 0.2)], ["fluo", "Jaune fluo", "Neon yellow", "r", coul("#E4F218")],
    ["vfluo", "Vert fluo", "Neon green", "r", coul("#4CF03A")], ["secu", "Orange sécurité", "Safety orange", "r", coul("#FF5A0A")], ["corail", "Corail", "Coral", "r", coul("#FF7F6B")], ["lavande", "Lavande", "Lavender", "r", coul("#B8A6E6")],
    ["carbone", "Carbone", "Carbon", "e", coul("#202326", 0.35, 0.18)], ["bois", "Bois verni", "Varnished wood", "e", coul("#8A5228", 0, 0.15)], ["nacre", "Nacre", "Mother of pearl", "e", coul("#EDE6F2", 0.3, 0.12)],
    ["bronze", "Bronze", "Bronze", "e", coul("#8C5A2B", 0.8, 0.3)], ["gun", "Gun metal", "Gun metal", "e", coul("#4A5057", 0.85, 0.28)],
    ["or", "Or", "Gold", "l", coul("#D9A93A", 0.95, 0.22)], ["chrome", "Chrome", "Chrome", "l", coul("#E6EAEE", 1, 0.12)], ["america", "Défi Coupe de l'America", "America's Cup challenger", "l", coul("#0E0F11", 0.5, 0.1)]
  ]);
  cat("liston", [
    ["gris", "Gris", "Grey", "d", coul("#7C868C", 0, 0.55)],
    ["noir", "Noir", "Black", "c", coul("#141517", 0, 0.5)], ["blanc", "Blanc", "White", "c", coul("#EEEEEE", 0, 0.5)], ["rouge", "Rouge", "Red", "c", coul("#C42A25", 0, 0.5)],
    ["bleu", "Bleu", "Blue", "c", coul("#1F4FB8", 0, 0.5)], ["jaune", "Jaune", "Yellow", "c", coul("#F2C531", 0, 0.5)], ["orange", "Orange", "Orange", "c", coul("#E8742A", 0, 0.5)], ["vert", "Vert", "Green", "c", coul("#2E8B57", 0, 0.5)],
    ["inox", "Inox", "Stainless", "r", coul("#B9C0C6", 0.9, 0.3)], ["carbone", "Carbone", "Carbon", "r", coul("#202326", 0.35, 0.2)],
    ["or", "Or", "Gold", "e", coul("#D9A93A", 0.95, 0.22)], ["chrome", "Chrome", "Chrome", "l", coul("#E6EAEE", 1, 0.1)]
  ]);
  // gilets : couleurs en plus de la palette du profil (équiper = changer la couleur du gilet)
  cat("gilet", [
    ["citron", "Citron", "Lemon", "c", "#F4E04D"], ["menthe", "Menthe", "Mint", "c", "#7FE0B5"], ["prune", "Prune", "Plum", "c", "#6B2D5C"], ["ardoise", "Ardoise", "Slate", "c", "#4B5B6B"],
    ["cerise", "Cerise", "Cherry", "c", "#B3123B"], ["olive", "Olive", "Olive", "c", "#6B7A2A"], ["glacier", "Glacier", "Glacier", "c", "#BFE3F2"], ["brique", "Brique", "Brick", "c", "#A9442C"],
    ["fjaune", "Jaune fluo", "Neon yellow", "r", "#E4F218"], ["frose", "Rose fluo", "Neon pink", "r", "#FF2E9A"], ["forange", "Orange fluo", "Neon orange", "r", "#FF6A00"], ["fvert", "Vert fluo", "Neon green", "r", "#39FF14"],
    ["indigo", "Indigo", "Indigo", "r", "#3B2FB0"], ["blanc", "Blanc pur", "Pure white", "r", "#FAFAFA"],
    ["noir", "Noir mat", "Matte black", "e", "#0C0C0E"], ["argent", "Argent", "Silver", "e", "#C7CCD1"], ["bronze", "Bronze", "Bronze", "e", "#9C6A35"], ["or", "Or", "Gold", "l", "#E0B03C"]
  ]);
  cat("casquette", [
    ["noire", "Noire", "Black", "d", coul("#22262B", 0, 0.6)],
    ["blanche", "Blanche", "White", "c", coul("#F2F2F2", 0, 0.7)], ["rouge", "Rouge", "Red", "c", coul("#C42A25", 0, 0.7)], ["bleue", "Bleue", "Blue", "c", coul("#1F4FB8", 0, 0.7)],
    ["orange", "Orange", "Orange", "c", coul("#E8742A", 0, 0.7)], ["verte", "Verte", "Green", "c", coul("#2E8B57", 0, 0.7)], ["jaune", "Jaune", "Yellow", "c", coul("#F2C531", 0, 0.7)], ["grise", "Grise", "Grey", "c", coul("#8A9096", 0, 0.7)],
    ["marine", "Marine", "Navy", "r", coul("#1E2F4F", 0, 0.7)], ["kaki", "Kaki", "Khaki", "r", coul("#7A7350", 0, 0.75)], ["rosefluo", "Rose fluo", "Neon pink", "r", coul("#FF2E9A", 0, 0.6)], ["bordeaux", "Bordeaux", "Burgundy", "r", coul("#6E1A2C", 0, 0.7)],
    ["camel", "Camel", "Camel", "e", coul("#B98A52", 0, 0.75)], ["argent", "Argent", "Silver", "e", coul("#C7CCD1", 0.8, 0.3)],
    ["or", "Or", "Gold", "l", coul("#D9A93A", 0.95, 0.25)], ["champion", "Champion", "Champion", "l", coul("#FFFFFF", 0.2, 0.2)]
  ]);
  cat("lunettes", [
    ["noires", "Noires", "Black", "d", coul("#0B0D10", 0.6, 0.15)],
    ["mbleu", "Miroir bleu", "Blue mirror", "c", coul("#2A6FD6", 0.9, 0.08)], ["mrouge", "Miroir rouge", "Red mirror", "c", coul("#D6402A", 0.9, 0.08)], ["mvert", "Miroir vert", "Green mirror", "c", coul("#2AD67A", 0.9, 0.08)],
    ["blanches", "Blanches", "White", "c", coul("#F2F2F2", 0, 0.3)], ["roses", "Roses", "Pink", "c", coul("#F08FB0", 0.3, 0.2)],
    ["mor", "Miroir or", "Gold mirror", "r", coul("#E0B03C", 0.95, 0.08)], ["margent", "Miroir argent", "Silver mirror", "r", coul("#DDE3E8", 1, 0.06)], ["ecaille", "Écaille", "Tortoiseshell", "r", coul("#6B3E1E", 0.1, 0.25)],
    ["orange", "Orange glacier", "Glacier orange", "e", coul("#FF7A1A", 0.7, 0.1)], ["or", "Or massif", "Solid gold", "e", coul("#D9A93A", 1, 0.2)], ["diamant", "Diamant", "Diamond", "l", coul("#E8F6FF", 1, 0.02)]
  ]);
  cat("voile", [
    ["blanche", "Blanche", "White", "d", "#FFFFFF"],
    ["fumee", "Fumée", "Smoke", "c", "#B9BEC4"], ["glacier", "Glacier", "Glacier", "c", "#CFE4F5"], ["rosee", "Rosée", "Blush", "c", "#F6D2D6"], ["menthe", "Menthe", "Mint", "c", "#CFF2E2"], ["sable", "Sable", "Sand", "c", "#EFE2C4"],
    ["mylar", "Mylar or", "Gold mylar", "r", "#E2B85A"], ["smoke", "Smoke noir", "Black smoke", "r", "#6E7379"], ["ciel", "Ciel", "Sky", "r", "#A9CFF0"],
    ["aurore", "Aurore", "Aurora", "e", "#F5B48A"], ["carbone", "Carbone noir", "Black carbon", "e", "#3A3D42"], ["america", "Coupe de l'America", "America's Cup", "l", "#4A3F2A"]
  ]);
  // Tenues (Charles 22/12 : « des bonhommes ultra stylés ») : c = combinaison, p = pantalon, t = accessoires 3D (rendu.js TENUES)
  const ten = (t, c, p) => ({ t, c, p: p || c, m: 0, r: 0.6 });
  cat("tenue", [
    ["serie", "Néoprène", "Wetsuit", "d", ten("", "#1B1E22", "#15171A")],
    ["mariniere", "Marinière", "Breton stripes", "c", ten("mariniere", "#F1F3F4", "#22345A")], ["cire", "Pêcheur en ciré", "Oilskin fisherman", "c", ten("cire", "#F2B705", "#F2B705")],
    ["cuistot", "Chef cuistot", "Head chef", "c", ten("cuistot", "#F4F4F2", "#5B636C")], ["surfeur", "Surfeur", "Surfer", "c", ten("surfeur", "#C99674", "#E4570B")],
    ["pirate", "Pirate", "Pirate", "r", ten("pirate", "#EDE6D6", "#3A2A22")], ["cowboy", "Cow-boy", "Cowboy", "r", ten("cowboy", "#A9502E", "#2F4A78")],
    ["plongeur", "Plongeur", "Scuba diver", "r", ten("plongeur", "#16324A", "#16324A")], ["smoking", "Smoking", "Tuxedo", "r", ten("smoking", "#111216", "#111216")],
    ["viking", "Viking", "Viking", "e", ten("viking", "#7A5A3A", "#4A3A2C")], ["requin", "Requin", "Shark", "e", ten("requin", "#6F8796", "#6F8796")],
    ["ninja", "Ninja", "Ninja", "e", ten("ninja", "#15161A", "#15161A")], ["homard", "Homard", "Lobster", "e", ten("homard", "#C8321E", "#A32414")],
    ["chevalier", "Chevalier", "Knight", "l", ten("chevalier", "#A9B1B8", "#8C949B")], ["astronaute", "Astronaute", "Astronaut", "l", ten("astronaute", "#F2F3F5", "#F2F3F5")], ["roi", "Roi des mers", "King of the seas", "l", ten("roi", "#1D5C8C", "#123A5C")]
  ]);
  const parId = Object.fromEntries(L.map(s => [s.id, s]));
  ILCA.skins = {
    liste: L, parId,
    cats: ["tenue", "coque", "liston", "voile", "gilet", "casquette", "lunettes"],
    nomsCats: { tenue: ["Tenue", "Outfit"], coque: ["Coque", "Hull"], liston: ["Liston", "Gunwale"], voile: ["Voile", "Sail"], gilet: ["Gilet", "Vest"], casquette: ["Casquette", "Cap"], lunettes: ["Lunettes", "Glasses"] },
    // CLÉS (Charles 22/12) : une manche finie = 3 clés, abandonnée après abandonMin s de course = 1 ; podium (flotte ≥ 3) en plus.
    // Gagnées en jouant seulement, rien ne s'achète. doublon = clés rendues quand on a déjà l'objet.
    cles: { finie: 3, abandon: 1, abandonMin: 60, victoire: 2, podium: 1, doublon: { c: 1, r: 2, e: 5, l: 12, s: 3 } },
    // BOÎTES : prix en clés, chances réelles de chaque rareté en % (affichées telles quelles), cats = catégories possibles (vide = toutes)
    boites: [
      { id: "port", nom: ["Caisse de port", "Harbour crate"], prix: 5, tirage: { c: 70, r: 24, e: 5, l: 1 }, coul: ["#8A6440", "#5B3E25", "#C9CED3"] },
      { id: "vestiaire", nom: ["Vestiaire", "Locker"], sous: ["Tenues de marin seulement", "Sailor outfits only"], prix: 12, tirage: { c: 40, r: 36, e: 18, l: 6 }, cats: ["tenue"], coul: ["#2F6FA8", "#173B5E", "#FFFFFF"] },
      { id: "carbone", nom: ["Caisse carbone", "Carbon crate"], prix: 15, tirage: { c: 25, r: 45, e: 24, l: 6 }, coul: ["#3A3F46", "#0E1013", "#E4570B"] },
      { id: "coupe", nom: ["Coffre de la Coupe", "Cup chest"], prix: 40, tirage: { r: 35, e: 45, l: 20 }, coul: ["#E2B64A", "#8A6312", "#FFF4D0"] },
      { id: "saison", saison: true, nom: ["Caisse de saison", "Season crate"], prix: 10, tirage: { c: 35, r: 25, e: 8, l: 2, s: 30 }, coul: ["#B3123B", "#5E0A20", "#F4E9D0"] }
    ],
    // chances utilisées pour les skins des bots et les vieux appels
    tirage: { c: 62, r: 27, e: 9, l: 2 },
    nomsRar: { c: ["Commun", "Common"], r: ["Rare", "Rare"], e: ["Épique", "Epic"], l: ["Légendaire", "Legendary"], d: ["De série", "Standard"] },
    neufDabord: 0.7,   // dans la rareté tirée, 70 % de chances de prendre un objet pas encore gagné
    // ce que le rendu applique : à partir d'une liste d'ids (« coque-or,voile-mylar »)
    visuel(ids) {
      const o = {};
      for (const id of String(ids || "").split(",")) { const s = parId[id]; if (s && s.cat !== "gilet") o[s.cat] = s.v; }
      return o;
    }
  };
})();
