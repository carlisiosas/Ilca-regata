// =====================================================================
// STOCKAGE LOCAL — profil (compte sur l'appareil), options, records,
// fantômes, championnats, historique. Tout est dans localStorage.
// Quand le serveur existera, le compte y sera recopié.
// =====================================================================
(function (G) {
  const ILCA = G.ILCA;
  const lire = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || "null"); return v == null ? d : v; } catch (e) { return d; } };
  const ecrire = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };

  // Drapeaux pour la voile : couleurs et sens des bandes
  const NATIONS = {
    FRA: { c: ["#1f4fbf", "#ffffff", "#e0242c"] }, ITA: { c: ["#119246", "#ffffff", "#ce2b37"] },
    GBR: { c: ["#012169", "#ffffff", "#c8102e"], h: true }, ESP: { c: ["#c60b1e", "#ffc400", "#c60b1e"], h: true },
    GER: { c: ["#000000", "#dd0000", "#ffce00"], h: true }, NED: { c: ["#ae1c28", "#ffffff", "#21468b"], h: true },
    BEL: { c: ["#000000", "#fdda24", "#ef3340"] }, SUI: { c: ["#d52b1e", "#ffffff", "#d52b1e"] },
    AUT: { c: ["#ed2939", "#ffffff", "#ed2939"], h: true }, POR: { c: ["#006600", "#ff0000", "#ff0000"] },
    DEN: { c: ["#c8102e", "#ffffff", "#c8102e"], h: true }, SWE: { c: ["#006aa7", "#fecc00", "#006aa7"], h: true },
    IRL: { c: ["#169b62", "#ffffff", "#ff883e"] }, USA: { c: ["#3c3b6e", "#ffffff", "#b22234"], h: true },
    CAN: { c: ["#d80621", "#ffffff", "#d80621"] }, AUS: { c: ["#012169", "#ffffff", "#e4002b"], h: true },
    NZL: { c: ["#012169", "#ffffff", "#c8102e"], h: true }, BRA: { c: ["#009c3b", "#ffdf00", "#009c3b"], h: true },
    MON: { c: ["#ce1126", "#ffffff", "#ffffff"], h: true }, CRO: { c: ["#ff0000", "#ffffff", "#171796"], h: true }
  };
  const GILETS = ["#1d58b0", "#d8342b", "#2a9d4b", "#f0b400", "#7b3fb5", "#1b8fb3", "#e8701c", "#333333", "#c2185b"];

  const profilDefaut = { nom: "Moi", numero: "206", nation: "FRA", gilet: "#1d58b0", poids: 66, serie: "ILCA 6", langue: (navigator.language || "fr").startsWith("fr") ? "fr" : "en" };
  const optionsDefaut = { regl: "auto", mode: "aide", mer: "fft", qualite: "auto", calib: false, son: true, vibrations: true, theme: "auto", vue: 0, voile: null, classementVisible: true, carteVisible: true };
  const courseDefaut = {
    lieu: "le-havre", journee: null, heure: 14.5, vent: "lieu", force: 12, dir: 200, serie: null,
    parcours: "trapeze", tours: 1, longueur: 250, procedure: 3,   // course courte, 5-8 min (Charles)
    pavillon: "P", O: "auto",
    flotte: 9, niveau: "club"
  };

  const S = {
    NATIONS, GILETS,
    profil: Object.assign({}, profilDefaut, lire("ilca-profil", {})),
    options: Object.assign({}, optionsDefaut, lire("ilca-options", {}), { regl: "auto", mode: "aide" }),   // un seul niveau de jeu (Charles)
    course: (() => {   // v1.3 : on repasse une fois aux courses courtes par défaut
      const c = Object.assign({}, courseDefaut, lire("ilca-course", {}));
      if (!c.v14) Object.assign(c, { parcours: "trapeze", tours: 1, longueur: 250, procedure: 3, v13: true, v14: true });   // v1.4 : trapèze court (Charles)
      return c;
    })(),
    sauver() { ecrire("ilca-profil", S.profil); ecrire("ilca-options", S.options); ecrire("ilca-course", S.course); },
    drapeau(code) { const n = NATIONS[code] || NATIONS.FRA; return { drapeau: n.c, drapeauHoriz: !!n.h }; },
    visuelJoueur() { const p = S.profil; return Object.assign({ numero: p.numero, nation: p.nation, gilet: p.gilet, skin: S.skinIds(), id: 0 }, S.drapeau(p.nation)); },
    // Skins gagnés dans les boîtes (data/skins.js) : gardés sur l'appareil. equip = { catégorie: id }
    skins: (s => { if (s.cles == null) { s.cles = 5 * (s.boites || 0) + 5; s.boites = 0; } return s; })(Object.assign({ owned: [], equip: {}, boites: 0 }, lire("ilca-skins", {}))),   // v1.75 : clés ; une ancienne boîte pas ouverte = 5 clés
    sauverSkins() { ecrire("ilca-skins", S.skins); },
    // garage du zod (v1.64) : voir data/semirigide.js ILCA.garageZod
    zod: lire("ilca-zod", null),
    sauverZod() { ecrire("ilca-zod", S.zod); },
    // équipe technique : RIB choisi, étoiles et meilleurs temps par épreuve, indications déjà comprises
    equipe: (e => { for (const k of ["etoiles", "temps", "aides"]) if (!e[k] || typeof e[k] !== "object") e[k] = {}; return e; })(Object.assign({ rib: "leger" }, lire("ilca-equipe", {}))),
    sauverEquipe() { ecrire("ilca-equipe", S.equipe); },
    // coupes du club-house : un podium (flotte de 3 bateaux ou plus) = une coupe or / argent / bronze
    trophees: lire("ilca-trophees", []),
    ajouterTrophee(place, r) { if (!(place >= 1 && place <= 3)) return; S.trophees.push(Object.assign({ p: place, d: Date.now() }, r || {})); S.trophees = S.trophees.slice(-60); ecrire("ilca-trophees", S.trophees); },
    skinIds() { return Object.values(S.skins.equip || {}).filter(Boolean).join(","); },

    // Records et fantômes, par parcours (clé = lieu, parcours, tours, longueur, série)
    cleParcours(c) { return [c.lieu, c.journee || "", c.parcours, c.tours, c.longueur, c.serie || S.profil.serie].join("|"); },
    record(cle) { return lire("ilca-rec-" + cle, null); },
    // trace : tableau compact [t, x, z, cap, gîte, côté bôme, bôme, écoute] à 5 Hz
    poserRecord(cle, temps, trace) { return ecrire("ilca-rec-" + cle, { t: temps, d: Date.now(), trace }); },

    // Championnat en cours (une seule à la fois) et historique des résultats
    champ: lire("ilca-champ", null),
    sauverChamp() { ecrire("ilca-champ", S.champ); },
    historique: lire("ilca-histo", []),
    ajouterHisto(r) { S.historique.unshift(r); S.historique = S.historique.slice(0, 30); ecrire("ilca-histo", S.historique); },

    // Entraînement : dernières mesures
    entr: lire("ilca-entr", { departs: [], virements: [], bouees: [] }),
    sauverEntr() { ecrire("ilca-entr", S.entr); }
  };
  ILCA.stock = S;
})(window);
