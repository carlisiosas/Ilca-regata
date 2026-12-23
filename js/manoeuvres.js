// =====================================================================
// MANŒUVRES SELON L'ALLURE (v1.92) : quel bouton proposer, quand, et ce qu'il fait. Sans affichage (le bouton est dans js/jeu.js).
// M = ILCA.manoeuvres.creer(serie) ; à chaque pas : pas(M, B, dt) ; appui du joueur : appuyer(M, B).
// M.file = manœuvres à faire, la première est sur le bouton ; M.reste 1..0 = temps avant que l'équipage le fasse tout seul.
// =====================================================================
(function () {
  const ILCA = window.ILCA, C = () => ILCA.manoeuvresCfg;
  const creer = serie => ({ L: C().series[serie] || C().series.defaut, zone: null, tz: 0, file: [], t: 0, dernier: {}, reste: 0 });

  // allure : 0 près, 1 largue, 2 portant (avec une marge autour de l'allure actuelle)
  function allure(twa, z) {
    const c = C(), a = Math.abs(twa), m = c.marge;
    return a < c.pres + (z === 0 ? m : z > 0 ? -m : 0) ? 0 : a < c.portant + (z === 2 ? -m : z != null ? m : 0) ? 1 : 2;
  }
  function ajouter(M, k) { if (M.file[0] !== k) { M.file = M.file.filter(x => x !== k); M.file.push(k); if (M.file.length === 1) M.t = 0; } }

  function pas(M, B, dt, spi) {   // spi : false quand c'est un équipier humain qui s'en occupe
    const c = C(), L = M.L, gereSpi = L.spi && spi !== false;
    B.relance = Math.max(0, (B.relance || 0) - c.baisse * dt);
    if (B.gesteT > 0) B.gesteT -= dt; else B.geste = 0;
    if (B.chavire) { M.file.length = 0; M.zone = null; if (gereSpi) B.spiHisse = false; B.relance = 0; return; }
    if (B.TWA == null) return;
    if (gereSpi && !B.spiManuel) { B.spiManuel = true; B.spiHisse = Math.abs(B.TWA) > c.portant; }   // déjà au portant : il est déjà en haut
    const z = allure(B.TWA, M.zone);
    if (M.zone == null) { M.zone = z; return; }
    M.tz = z !== M.zone ? M.tz + dt : 0;
    if (M.tz > c.stable && !B.manEnCours) {
      const av = M.zone; M.zone = z; M.tz = 0; M.file.length = 0;
      if (z > av) { L.abat.forEach(k => ajouter(M, k)); if (z === 2) L.portant.forEach(k => ajouter(M, k)); }
      else { if (gereSpi && B.spiHisse) ajouter(M, L.spi[1]); L.lofe.forEach(k => ajouter(M, k)); if (z === 0) L.pres.forEach(k => ajouter(M, k)); }
      if (spi === false && L.spi) M.file = M.file.filter(k => !L.spi.includes(k));
      M.t = 0;
    }
    const k = M.file[0];
    if (!k) { M.reste = 0; return; }
    M.t += dt; const at = M.file.length > 1 ? c.attenteSuite : c.actions[k].attente || c.attente; M.reste = Math.max(0, 1 - M.t / at);
    if (M.t > at) faire(M, B, k, 0);   // l'équipage n'attend plus
  }
  function faire(M, B, k, gain) {
    const c = C(), A = c.actions[k], L = M.L;
    M.file.shift(); M.t = 0;
    if (L.spi) { if (k === L.spi[0]) B.spiHisse = true; else if (k === L.spi[1]) B.spiHisse = false; }
    B.geste = A.geste; B.gesteK = k; B.gesteT = 1.6;
    if (gain > 0 && B.t - (M.dernier[k] == null ? -99 : M.dernier[k]) > c.repos) { M.dernier[k] = B.t; B.relance = Math.min(0.16, (B.relance || 0) + gain); return true; }
    return false;
  }
  // le joueur appuie : plus c'est tôt, plus le bateau relance
  function appuyer(M, B) {
    const k = M.file[0], c = C(); if (!k) return null;
    const relance = faire(M, B, k, c.relanceTard + (c.relance - c.relanceTard) * M.reste); return { k, relance };
  }
  // réglage d'écoute en attendant l'ordre, et dérive qui attend aussi (js/jeu.js)
  const decalage = M => { const k = M && M.file[0]; return k ? C().actions[k].ecoute || 0 : 0; };
  const deriveAttend = M => !!M && (M.file.includes("releverDerive") || M.file.includes("baisserDerive"));
  ILCA.manoeuvres = { creer, pas, appuyer, decalage, deriveAttend };
})();
