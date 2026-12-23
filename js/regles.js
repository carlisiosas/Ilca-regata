// =====================================================================
// RÈGLES DE COURSE, DÉVENT ET CONTACTS — sans affichage (réutilisable serveur).
// Règles de priorité (partie 2 des RCV, simplifiées) :
//   10 bâbord s'écarte de tribord ; 11 au vent s'écarte de sous le vent ;
//   12 en route libre derrière s'écarte ; 13 en train de virer s'écarte ;
//   15 qui vient d'obtenir la priorité laisse le temps de s'écarter ;
//   18 place à la marque : dans la zone (3 longueurs), le bateau engagé à
//      l'intérieur (ou en route libre devant à l'entrée de zone) a droit à la place.
// Un incident = contact, ou passage à moins d'un mètre. Le jeu note qui
// devait s'écarter ; il faut alors faire deux tours, sinon une
// réclamation peut mener à la disqualification.
// Règle 42 : pompage interdit sans pavillon O (drapeau jaune du jury).
// =====================================================================
(function (G) {
  const ILCA = G.ILCA;
  const D2R = Math.PI / 180, R2D = 180 / Math.PI;
  const wrap180 = a => ((a + 180) % 360 + 360) % 360 - 180;
  const LONG = 4.06, ZONE = 3 * LONG;
  // taille réelle de chaque série (data/physique.js reglesSeries) : avant, tous les bateaux se touchaient comme des ILCA, et les grands se traversaient
  const TAILLES = {}, taille = b => TAILLES[b.serie] || (TAILLES[b.serie] = (r => ({ L: r.longueur || LONG, r: r.demiLargeur || 0.62 }))(ILCA.regleSerie ? ILCA.regleSerie(b.serie) : {}));

  const amures = b => b.coteBome < 0 ? "tribord" : "babord";      // bôme à bâbord = vent sur tribord
  const avant = b => ({ x: Math.sin(b.cap), z: -Math.cos(b.cap) });
  const proue = b => { const f = avant(b); return { x: b.x + f.x * taille(b).L / 2, z: b.z + f.z * taille(b).L / 2 }; };
  const poupe = b => { const f = avant(b); return { x: b.x - f.x * taille(b).L / 2, z: b.z - f.z * taille(b).L / 2 }; };
  // en train de virer : du passage bout au vent jusqu'au près sur l'autre bord
  const vire = b => b.tVirement != null && b.t - b.tVirement < 6 && Math.abs(b.TWA) < 38 && !b._vireFini;

  // a est en route libre derrière b
  function routeLibreDerriere(a, b) {
    const f = avant(b), st = poupe(b), pa = proue(a);
    return (pa.x - st.x) * f.x + (pa.z - st.z) * f.z < 0;
  }
  const engages = (a, b) => !routeLibreDerriere(a, b) && !routeLibreDerriere(b, a);

  // Qui doit s'écarter ? ventDir = direction d'où vient le vent. Renvoie { s: bateau qui s'écarte, regle }
  function priorite(a, b, ventDir, ctx) {
    if (vire(a) && !vire(b)) return { s: a, regle: "13" };
    if (vire(b) && !vire(a)) return { s: b, regle: "13" };
    // place à la marque (règle 18)
    if (ctx && ctx.place) {
      const k = ctx.place;
      if (k.ayantDroit === a.id) return { s: b, regle: "18" };
      if (k.ayantDroit === b.id) return { s: a, regle: "18" };
    }
    const ta = amures(a), tb = amures(b);
    if (ta !== tb) return ta === "babord" ? { s: a, regle: "10" } : { s: b, regle: "10" };
    if (engages(a, b)) {
      // au vent = le plus en amont dans le vent
      const u = { x: Math.sin(ventDir * D2R), z: -Math.cos(ventDir * D2R) };
      const da = a.x * u.x + a.z * u.z, db = b.x * u.x + b.z * u.z;
      return da > db ? { s: a, regle: "11" } : { s: b, regle: "11" };
    }
    return routeLibreDerriere(a, b) ? { s: a, regle: "12" } : { s: b, regle: "12" };
  }

  // Écart entre deux coques. Chaque coque = un segment (axe) arrondi de sa demi-largeur. Renvoie d (négatif = elles se touchent),
  // le point de contact, et n : direction dans laquelle le bateau a doit s'écarter
  function ecartCoques(a, b) {
    const ra = taille(a).r, rb = taille(b).r, axe = (q, r) => { const f = avant(q), h = Math.max(0.05, taille(q).L / 2 - r * 0.6); return { f, h, ax: q.x - f.x * h, az: q.z - f.z * h, bx: q.x + f.x * h, bz: q.z + f.z * h }; }, A = axe(a, ra), B = axe(b, rb);
    let m = 1e9, pa = null, pb = null; const voir = (x, z, S) => { const vx = S.bx - S.ax, vz = S.bz - S.az, t = Math.max(0, Math.min(1, ((x - S.ax) * vx + (z - S.az) * vz) / (vx * vx + vz * vz))); return { x: S.ax + vx * t, z: S.az + vz * t }; };
    for (const [x, z] of [[A.ax, A.az], [A.bx, A.bz]]) { const q = voir(x, z, B), d = Math.hypot(x - q.x, z - q.z); if (d < m) { m = d; pa = { x, z }; pb = q; } } for (const [x, z] of [[B.ax, B.az], [B.bx, B.bz]]) { const q = voir(x, z, A), d = Math.hypot(x - q.x, z - q.z); if (d < m) { m = d; pb = { x, z }; pa = q; } }
    const c = (x, z, S) => (S.bx - S.ax) * (z - S.az) - (S.bz - S.az) * (x - S.ax), croise = c(A.ax, A.az, B) * c(A.bx, A.bz, B) < 0 && c(B.ax, B.az, A) * c(B.bx, B.bz, A) < 0;
    let nx = pa.x - pb.x, nz = pa.z - pb.z; if (croise) { nx = -nx; nz = -nz; } let l = Math.hypot(nx, nz); if (l < 1e-4) { nx = a.x - b.x; nz = a.z - b.z; l = Math.hypot(nx, nz) || 1; }   // axes croisés : on ressort par le bout le plus court
    return { d: (croise ? -m : m) - ra - rb, x: (pa.x + pb.x) / 2, z: (pa.z + pb.z) / 2, nx: nx / l, nz: nz / l };
  }
  const distCoques = (a, b) => ecartCoques(a, b).d;

  // Contacts : un choc entre deux coques qui se rapprochent, une seule fois ; ensuite elles glissent l'une contre l'autre et se dégagent.
  // fixe(b) : bateau calculé ailleurs (joueur ou bot du serveur) : c'est nous qui nous écartons entièrement
  function contacts(B, fixe) {
    const out = [];
    for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
      const a = B[i], b = B[j], Ta = taille(a), Tb = taille(b), port = (Ta.L + Tb.L) / 2 + Ta.r + Tb.r;
      if (Math.abs(a.x - b.x) > port || Math.abs(a.z - b.z) > port) continue;
      const k = ecartCoques(a, b); if (k.d >= 0) continue; const fa = !!(fixe && fixe(a)), fb = !!(fixe && fixe(b)); if (fa && fb) continue;
      const ma = fa ? 1e9 : Math.pow(Ta.L, 2.5), mb = fb ? 1e9 : Math.pow(Tb.L, 2.5), pa = mb / (ma + mb), pousse = Math.min(0.15 * Math.max(Ta.L, Tb.L), -k.d + 0.01);
      a.x += k.nx * pousse * pa; a.z += k.nz * pousse * pa; b.x -= k.nx * pousse * (1 - pa); b.z -= k.nz * pousse * (1 - pa);
      const vn = ((a.vx || 0) - (b.vx || 0)) * k.nx + ((a.vz || 0) - (b.vz || 0)) * k.nz, choc = Math.min(1, Math.max(0, -vn) / 2.5), t = Math.max(a.t || 0, b.t || 0);
      const cle = b.id || j, C = a.contactsT || (a.contactsT = {}), q = C[cle] && t - C[cle].fin < 1.5 && t >= C[cle].debut ? C[cle] : (C[cle] = { debut: t, fin: t, neuf: true }), neuf = q.neuf; q.neuf = false; q.fin = t; a.tContact = a.t; b.tContact = b.t;
      const J = vn < 0 ? -1.15 * vn / (1 / ma + 1 / mb) : 0;   // choc mou : presque pas de rebond
      for (const [e, m, s] of [[a, ma, 1], [b, mb, -1]]) {
        if (m > 1e8) continue; const f = avant(e), ax = k.nx * s, az = k.nz * s, face = ax * f.x + az * f.z, v0 = e.v; let v = v0 + (neuf ? 1 : 0.35) * J / m * face; if (v0 > 0) v = Math.max(v0 * (neuf ? 0.35 : 0.985), Math.min(v0 * 1.03, v)); e.v = v;
        // l'étrave dévie du côté où elle glisse le plus facilement ; coincé plus d'une seconde, on se met franchement parallèle
        const cote = Math.sign(f.x * az - f.z * ax) || 1, dur = t - q.debut; e.omega = (e.omega || 0) + (neuf ? 0.14 + 0.22 * choc : dur > 1 ? 0.03 : 0.008) * cote * (face < 0.2 ? 1 : 0.2) * Math.min(1, 5 / taille(e).L);
      }
      out.push({ a, b, choc, neuf });
    }
    return out;
  }

  // Dévent : un bateau sous le vent d'un autre (dans son cône, jusqu'à ~7 longueurs) perd du vent
  // et prend un refus. Invisible à l'écran, comme en vrai.
  function devent(b, flotte, ventDir) {
    let perte = 0, refus = 0;
    const wd = ventDir * D2R, ux = -Math.sin(wd), uz = Math.cos(wd);   // direction où va le vent
    for (const o of flotte) {
      if (o === b || o.chavire) continue;
      const dx = b.x - o.x, dz = b.z - o.z;
      if (Math.abs(dx) > 40 || Math.abs(dz) > 40) continue;
      // axe du dévent : le vent apparent de l'autre bateau, un peu décalé vers son arrière
      const awa = (o.AWA || 0) * D2R, ac = o.cap + awa + Math.PI;   // direction vers laquelle souffle l'apparent
      const ax = 0.5 * (ux + Math.sin(ac)), az = 0.5 * (uz - Math.cos(ac)), an = Math.hypot(ax, az) || 1;
      const along = (dx * ax + dz * az) / an, lat = (dx * -az + dz * ax) / an;
      // réglages : data/physique.js devent (Charles : 3 à 5 longueurs, ça ralentit nettement)
      const DV = (ILCA.physique && ILCA.physique.devent) || {}, Lg = DV.longueur || 30;
      if (along < 1 || along > Lg) continue;
      const larg = (DV.largeur || 1.5) + along * (DV.ouverture || 0.18);
      const k = Math.exp(-(lat * lat) / (larg * larg)) * (1 - along / Lg);
      perte = Math.max(perte, (DV.perte || 0.32) * Math.min(1, k * 1.25));
      refus += (DV.refus || 6) * k * Math.sign(-lat * (o.coteBome || 1));
    }
    return { perte, refus };
  }

  // Suivi des incidents et de la place à la marque pour toute la flotte.
  // B = bateaux (état physique, avec .id, .fiche = fiche course), C = course
  function creerArbitre() {
    return { incidents: [], paires: {}, zone: {}, jaunes: [], dernier: {} };
  }
  function cleP(a, b) { return a.id < b.id ? a.id + "|" + b.id : b.id + "|" + a.id; }

  function majArbitre(A, B, C, ventDir, t) {
    // fin d'un virement : quand le bateau atteint le près sur le nouveau bord
    for (const b of B) { if (b.tVirement != null && b.t - b.tVirement > 0.5 && Math.abs(b.TWA) >= 38) b._vireFini = true; if (b.tVirement != null && b.t - b.tVirement <= 0.5) b._vireFini = false; }
    const nouveaux = [];
    for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
      const a = B[i], b = B[j];
      if (a.fini || b.fini || a.chavire && b.chavire) continue;
      const dx = a.x - b.x, dz = a.z - b.z;
      if (dx * dx + dz * dz > 30 * 30) { delete A.paires[cleP(a, b)]; continue; }
      const k = cleP(a, b), etat = A.paires[k] || (A.paires[k] = { depuis: t, prio: null, place: null });
      // règle 18 : les deux vont à la même marque et l'un entre dans la zone
      if (C && C.etat === "course" && a.fiche && b.fiche && a.fiche.i === b.fiche.i) {
        const leg = C.legs[a.fiche.i];
        if (leg && (leg.type === "bouee" || leg.type === "porte")) {
          const m = leg.type === "bouee" ? C.mk[leg.m] : null;
          if (m) {
            const da = Math.hypot(a.x - m.x, a.z - m.z), db = Math.hypot(b.x - m.x, b.z - m.z);
            const RS = ILCA.regleSerie ? ILCA.regleSerie(a.serie) : {}, zone = RS.zoneM || (RS.longueur || LONG) * (RS.zone || 3);   // zone selon la série (kite : 30 m)
            const auPresOpp = (leg.allure === "pres" || RS.r18BordsOpposes === false) && amures(a) !== amures(b);
            if (!etat.place && (da < zone || db < zone) && !auPresOpp) {
              if (engages(a, b)) etat.place = { ayantDroit: da < db ? a.id : b.id, m: leg.m };
              else etat.place = { ayantDroit: routeLibreDerriere(a, b) ? b.id : a.id, m: leg.m };
            }
            if (etat.place && da > zone * 2 && db > zone * 2) etat.place = null;
          }
        } else etat.place = null;
      } else etat.place = null;
      const p = priorite(a, b, ventDir, etat);
      // règle 15 : priorité qui vient de changer → 3 s de grâce pour le bateau qui doit s'écarter
      if (!etat.prio || etat.prio.s !== p.s.id || etat.prio.regle !== p.regle) etat.prio = { s: p.s.id, regle: p.regle, depuis: t };
      const grace = t - etat.prio.depuis < 3 && etat.prio.regle !== "10";
      const d = distCoques(a, b);
      if (d > 6) A.dernier[k] = null;            // les bateaux se sont séparés : nouvel épisode possible
      if (d < 1 && !grace) {
        const der = A.dernier[k];
        if (!der) {
          A.dernier[k] = t;
          const inc = { t, fautif: p.s.id, autre: (p.s === a ? b : a).id, regle: p.regle, contact: d < 0.05, x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, tours: false, proteste: false, juge: null };
          A.incidents.push(inc); nouveaux.push(inc);
        }
      }
    }
    return nouveaux;
  }

  // Jugement d'une réclamation : on reprend l'incident enregistré entre ces deux bateaux
  function juger(A, protestataire, protesteId, tMax) {
    const cand = A.incidents.filter(i => (i.fautif === protesteId && i.autre === protestataire) || (i.fautif === protestataire && i.autre === protesteId))
      .filter(i => tMax == null || i.t >= tMax);
    if (!cand.length) return { verdict: "rejetee", txt: "Aucun incident trouvé entre ces deux bateaux dans les traces : réclamation rejetée." };
    const i = cand[cand.length - 1];
    const NOM = { "10": "règle 10 (bâbord / tribord)", "11": "règle 11 (au vent / sous le vent)", "12": "règle 12 (route libre derrière)", "13": "règle 13 (en train de virer)", "18": "règle 18 (place à la marque)" };
    if (i.fautif === protestataire) return { verdict: "contre", inc: i, txt: "D'après les traces, c'est toi qui devais t'écarter (" + NOM[i.regle] + ")." };
    if (i.tours) return { verdict: "exonere", inc: i, txt: "Infraction à la " + NOM[i.regle] + ", mais le 360° a été fait : pas de sanction." };
    return { verdict: "dsq", inc: i, txt: "Infraction à la " + NOM[i.regle] + " : le jury impose un 360°." };
  }

  // Règle 42 : chaque coup de pompe hors pavillon O peut être vu par le jury
  // Jury sur l'eau (règle 42) : plus un bateau pompe, plus il risque le pavillon jaune. Pénalité : un 360° (Charles).
  function jury42(P, b, pavO, rnd) {
    if (pavO) return null;
    const Q = ILCA.physique || {}, t = b ? b.t : 0;
    P.coups = (P.coups || []).filter(x => t - x < 15); P.coups.push(t);
    if ((rnd || Math.random)() < (Q.jury42Base != null ? Q.jury42Base : 0.01) + (Q.jury42ParCoup != null ? Q.jury42ParCoup : 0.006) * P.coups.length) {
      P.jaunes = (P.jaunes || 0) + 1; P.coups = [];
      P.penalite += 1; P.cumCap = 0;
      return { k: "jaune", txt: "Pavillon jaune (règle 42, pompage) : fais un 360°" };
    }
    return null;
  }

  ILCA.regles = { priorite, amures, engages, routeLibreDerriere, distCoques, contacts, devent, creerArbitre, majArbitre, juger, jury42, LONG, ZONE, ecartCoques, taille };
})(typeof window !== "undefined" ? window : globalThis);
