// =====================================================================
// À BORD, LE PILOTE AUTOMATIQUE : un vrai asservissement (écart de cap, vitesse de rotation, dérive lente), sans affichage.
// P = ILCA.bordPiloteCreer({ ordre(nav) }) ; P.pas(dt, o) renvoie le cap ; P.touche(id) = un bouton du boîtier. Réglages : data/bordobjets.js bordPilote.
// En veille et sans personne à la barre, le bateau remonte tout seul au vent, comme en vrai.
// =====================================================================
(function (g) {
  const ILCA = g.ILCA, Q = ILCA.bordPilote, clamp = (x, a, b) => x < a ? a : x > b ? b : x, n360 = x => ((x % 360) + 360) % 360, n180 = x => n360(x + 180) - 180;
  ILCA.bordPiloteCreer = function (H) {
    const P = { marche: true, courant: true, mode: "cap", c: 0, twa: 60, gain: Q.gain.defaut, w: 0, i: 0, roue: 0, ecart: 0, alarme: false, tEcart: 0, memo: null, envoi: 0, change: 0 };
    let cap = 0, dir = 0;
    // l'ordre en cours sur la vraie course (ou à l'entraînement) devient le réglage du pilote
    P.sync = function (nav, capBateau, dirVent) {
      dir = dirVent; if (P.envoi || !nav) return; if (nav.k === "route") { P.memo = nav; P.mode = "route"; P.c = capBateau; } else if (nav.k === "twa") { P.mode = "vent"; P.twa = nav.v; } else { P.mode = "cap"; P.c = nav.v; }
    };
    P.consigne = () => P.mode === "vent" ? n360(dir - P.twa) : P.c;
    const envoyer = () => { P.envoi = 1.2; };
    function engager(c) { P.c = Math.round(n360(c)) % 360; P.i = 0; if (P.mode === "route") P.mode = "cap"; if (P.mode === "vent") P.twa = borne(n180(dir - c)); P.marche = true; envoyer(); }
    const borne = a => { const s = a < 0 ? -1 : 1; return s * Math.round(clamp(Math.abs(a), 30, 180)); };
    // renvoie un mot sur ce qui s'est passé : "", "veille", "auto", "sansCourant", "sansRoute", "viré"
    P.touche = function (id) {
      if (!P.courant) return "sansCourant"; P.change = 3;
      if (id === "auto") { if (!P.marche) engager(cap); return "auto"; } if (id === "veille") { P.marche = false; P.roue = 0; return "veille"; }
      if (id === "gainM" || id === "gainP") { P.gain = clamp(P.gain + (id === "gainP" ? 1 : -1), Q.gain.min, Q.gain.max); return ""; }
      if (id === "mode") {
        if (P.mode === "cap") { P.twa = borne(n180(dir - (P.marche ? P.c : cap))); P.mode = "vent"; } else if (P.mode === "vent" && P.memo) { P.mode = "route"; P.marche = true; H.ordre(P.memo); return "route"; } else { P.c = Math.round(P.mode === "vent" ? P.consigne() : cap) % 360; P.mode = "cap"; } if (P.marche) envoyer(); return "";
      }
      if (id === "virer") { if (!P.marche) return "veille"; if (P.mode === "vent") P.twa = -P.twa; else { P.c = Math.round(n360(2 * dir - (P.mode === "route" ? cap : P.c))) % 360; P.mode = "cap"; } envoyer(); return "vire"; }
      const d = +id; if (d) { if (!P.marche) return "veille"; if (P.mode === "vent") P.twa = borne(P.twa - d); else { P.c = Math.round(n360((P.mode === "route" ? cap : P.c) + d)) % 360; P.mode = "cap"; } envoyer(); } return "";
    };
    // o = { cap, dir, v (m/s), hs, t, main (null = personne à la barre, sinon -1..1), voiles (0..1) }
    P.pas = function (dt, o) {
      cap = o.cap; dir = o.dir; const alv = n180(dir - cap), k = Q.k * P.gain / Q.gain.defaut, vit = clamp(o.v / 6, 0.12, 1), auto = P.marche && P.courant && o.main == null; let r = 0;
      P.ecart = n180(P.consigne() - cap);
      if (o.main != null) r = o.main; else if (auto) { P.i = clamp(P.i + P.ecart * k * 0.25 * dt, -0.2, 0.2); r = clamp(P.ecart * k + P.i - P.w * Q.kd * 0.06, -0.62, 0.62); } P.roue += (r - P.roue) * (1 - Math.exp(-dt * (o.main != null ? 6 : 4)));
      const houle = Math.min(3, o.hs || 0) * Q.vague * 0.32 * (Math.sin(o.t * 0.71) + 0.6 * Math.sin(o.t * 1.27 + 1) + 0.4 * Math.sin(o.t * 0.33 + 2)), ardeur = Q.ardeur * (o.voiles == null ? 1 : o.voiles) * Math.sin(clamp(Math.abs(alv), 0, 180) * Math.PI / 180) * Math.sign(alv) * (o.main != null ? 0.25 : 1);
      P.w += (P.roue * Q.rate * vit + houle * vit + ardeur * vit - P.w * Q.amorti) * dt; cap = n360(cap + P.w * dt);
      if (auto) { P.tEcart = Math.abs(P.ecart) > Q.alarme && !P.change ? P.tEcart + dt : 0; P.alarme = P.tEcart > 5; } else { P.alarme = o.main == null; P.tEcart = 0; } P.change = Math.max(0, P.change - dt * 0.25);
      if (P.envoi > 0) { P.envoi -= dt; if (P.envoi <= 0) { P.envoi = -1; const fin = () => { if (P.envoi < 0) P.envoi = 0; }; Promise.resolve(H.ordre(P.mode === "vent" ? { k: "twa", v: P.twa } : { k: "cap", v: P.c })).then(fin, fin); } }
      return cap;
    };
    return P;
  };
})(typeof window !== "undefined" ? window : globalThis);
