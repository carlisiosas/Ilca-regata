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
  const LONG = 4.06, DEMI = LONG / 2, ZONE = 3 * LONG, RCOQUE = 0.62;

  const amures = b => b.coteBome < 0 ? "tribord" : "babord";      // bôme à bâbord = vent sur tribord
  const avant = b => ({ x: Math.sin(b.cap), z: -Math.cos(b.cap) });
  const proue = b => { const f = avant(b); return { x: b.x + f.x * DEMI, z: b.z + f.z * DEMI }; };
  const poupe = b => { const f = avant(b); return { x: b.x - f.x * DEMI, z: b.z - f.z * DEMI }; };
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

  // Distance entre deux coques (segments étrave-tableau) moins leurs demi-largeurs
  function distCoques(a, b) {
    const pa = poupe(a), qa = proue(a), pb = poupe(b), qb = proue(b);
    const segPt = (p, q, x) => {
      const vx = q.x - p.x, vz = q.z - p.z, t = Math.max(0, Math.min(1, ((x.x - p.x) * vx + (x.z - p.z) * vz) / (vx * vx + vz * vz)));
      return Math.hypot(p.x + vx * t - x.x, p.z + vz * t - x.z);
    };
    return Math.min(segPt(pa, qa, pb), segPt(pa, qa, qb), segPt(pb, qb, pa), segPt(pb, qb, qa)) - 2 * RCOQUE;
  }

  // Contacts : on sépare les coques et on freine les deux bateaux
  function contacts(B) {
    const out = [];
    for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
      const a = B[i], b = B[j];
      if (Math.abs(a.x - b.x) > 6 || Math.abs(a.z - b.z) > 6) continue;
      const d = distCoques(a, b);
      if (d < 0) {
        let nx = a.x - b.x, nz = a.z - b.z; const n = Math.hypot(nx, nz) || 1; nx /= n; nz /= n;
        const push = Math.min(0.5, -d / 2 + 0.02);
        a.x += nx * push; a.z += nz * push; b.x -= nx * push; b.z -= nz * push;
        const choc = Math.min(1, Math.abs(((a.vx || 0) - (b.vx || 0)) * nx + ((a.vz || 0) - (b.vz || 0)) * nz) / 2);
        // contact « fun » : léger rebond (les étraves s'écartent) + ralentissement, pas de casse
        // le gros du ralentissement une seule fois par choc : répété à chaque pas, deux bateaux collés restaient à l'arrêt (Charles 23/12)
        const neuf = !(a.tContact != null && a.t - a.tContact < 0.8 && a.t >= a.tContact) || !(b.tContact != null && b.t - b.tContact < 0.8 && b.t >= b.tContact);
        a.tContact = a.t; b.tContact = b.t;
        const fr = neuf ? 0.8 - 0.15 * choc : 0.997; a.v *= fr; b.v *= fr;
        const kick = neuf ? 0.25 + 0.35 * choc : 0.02, sa = Math.sign(Math.sin(a.cap) * nz + Math.cos(a.cap) * nx) || 1, sb = Math.sign(Math.sin(b.cap) * -nz + Math.cos(b.cap) * -nx) || 1;
        a.omega = (a.omega || 0) + kick * sa * 0.5; b.omega = (b.omega || 0) + kick * sb * 0.5;
        out.push({ a, b, choc });
      }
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

  ILCA.regles = { priorite, amures, engages, routeLibreDerriere, distCoques, contacts, devent, creerArbitre, majArbitre, juger, jury42, LONG, ZONE };
})(typeof window !== "undefined" ? window : globalThis);
