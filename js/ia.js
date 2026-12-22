// =====================================================================
// IA — sans affichage. Pilote un bateau de la flotte : départ, près (côté,
// bascules, laylines), portant, bouées, évitement selon les règles,
// pénalités et réclamations, erreurs humaines selon le niveau.
// Utilise la même physique que le joueur (ILCA.sim.pas).
// =====================================================================
(function (G) {
  const ILCA = G.ILCA, S = ILCA.sim;
  const D2R = Math.PI / 180, R2D = 180 / Math.PI;
  const { clamp, lerp, wrap180 } = S;
  const brg = (a, b) => Math.atan2(b.x - a.x, -(b.z - a.z)) * R2D;   // relèvement de a vers b

  // Angles de VMG optimaux d'après la polaire (cache par série et force)
  const cacheVMG = {};
  function anglesVMG(serie, tws) {
    const k = serie + Math.round(tws);
    if (cacheVMG[k]) return cacheVMG[k];
    let bp = 0, ap = 42, bd = 0, ad = 150;
    for (let a = 30; a <= 60; a += 0.5) { const v = S.polaire(serie, a, tws) * Math.cos(a * D2R); if (v > bp) { bp = v; ap = a; } }
    for (let a = 120; a <= 180; a += 0.5) { const v = -S.polaire(serie, a, tws) * Math.cos(a * D2R); if (v > bd) { bd = v; ad = a; } }
    return (cacheVMG[k] = { pres: ap, portant: ad });
  }

  function creer(b, niveau, rnd) {
    const Q = ILCA.iaParams;
    const r = rnd || Math.random;
    const n = clamp(niveau + (r() - 0.5) * 2 * Q.dispersion, 0, 1);
    const L = (a) => lerp(a[0], a[1], n);
    return {
      niv: n, r,
      cote: r() < 0.5 ? -1 : 1,                                  // côté préféré au premier près
      coteForce: 0.15 + r() * 0.35,                              // jusqu'où il va de ce côté (fraction du bord)
      posLigne: 0.3 + r() * 0.62,                // place visée sur la ligne (0 viseur, 1 comité)
      errCap: Q.erreurCapMax * (1 - n) + 0.8, phCap: r() * 6.28, perCap: 18 + r() * 25,
      errReg: { cunningham: (r() - 0.5) * 2, bordure: (r() - 0.5) * 2, halebas: (r() - 0.5) * 2 },
      errEc: (r() - 0.5) * 2 * Q.erreurEcouteMax * (1 - n),
      seuil: L(Q.seuilBascule), deborde: L(Q.depassementLayline), retard: (r() - 0.3) * L(Q.retardDepart),
      erreursH: L(Q.erreursParHeure), proteste: L(Q.protesteProba), tours: L(Q.faitSesToursProba),
      dirMoy: null, dernierVirement: -99, virage: null, evite: null, apresArrivee: 0, erreur: null, tours720: false,
      cibleTWA: null
    };
  }

  // Bascule au portant / au près : bord à tirer
  function piloter(I, b, ctx) {
    const { C, P, vent, flotte, t, dt, estEau } = ctx;
    const inp = { ecoute: 0, assiste: true, empanner: !!I.virage, manoeuvre: !!I.virage };
    const ang = anglesVMG(b.serie, vent.force);
    I.dirMoy = I.dirMoy == null ? vent.dir : I.dirMoy + wrap180(vent.dir - I.dirMoy) * Math.min(1, dt / 90);
    const twa = b.TWA, tribord = b.coteBome < 0;
    // réglages de voile : guide + erreur personnelle
    if (!I.tReg || t - I.tReg > 8) {
      I.tReg = t;
      const gd = S.guideReglage(vent.force, twa), e = ILCA.iaParams.erreurReglageMax * (1 - I.niv);
      for (const k of ["cunningham", "bordure", "halebas"]) b.reg[k] = clamp(gd[k] + I.errReg[k] * e, 0, 1);
      const dw = clamp((Math.abs(twa) - 70) / 110, 0, 1);
      b.reg.derive = clamp(1 - 0.7 * dw + (I.niv < 0.4 ? (I.r() - 0.5) * 0.4 : 0), 0.2, 1);
      b.reg.position = lerp(0.35, -0.5, clamp((Math.abs(twa) - 50) / 110, 0, 1)) - 0.25 * clamp((vent.force - 12) / 8, 0, 1);
    }
    // erreur de barre lente (le bateau « serpente » plus chez un débutant)
    const bruit = I.errCap * Math.sin(t / I.perCap * 6.28 + I.phCap);
    let cible = null;            // TWA visé (signé) ou cap visé
    let capVise = null;

    // ---- but imposé par un mode de jeu (chat et souris : poursuivre ou fuir)
    if (I.but) {
      const pt = I.but();
      if (pt) { const r = versPoint(I, b, pt, vent, ang, t); return finir(I, b, inp, r.cible != null ? r.cible : null, r.capVise != null ? r.capVise : null, dt, ctx); }
    }

    // ---- après l'arrivée : on choque et on s'écarte
    if (!P || P.statut !== "course") {
      I.apresArrivee += dt;
      inp.assiste = false; b.ecoute = Math.max(0, b.ecoute - 0.3 * dt);
      cible = I.apresArrivee < 25 ? (tribord ? 100 : -100) : (tribord ? 55 : -55);
      return finir(I, b, inp, cible, null, dt);
    }

    // ---- tours de pénalité
    if (P.penalite > 0 && C.etat === "course" && (I.tours720 || I.r() < 0.02)) {
      I.tours720 = true;
      b.barre = clamp(b.barre + (0.95 - b.barre) * dt * 4, -1, 1);
      inp.assiste = true;
      return inp;
    }
    if (P.penalite === 0) I.tours720 = false;

    // ---- avant le départ
    if (C.etat === "procedure" || C.ap) {
      if (I.tPrec != null && C.t < I.tPrec - 5) I.lance = false;     // nouvelle procédure (rappel général, report)
      I.tPrec = C.t;
      const A = C.mk.V, Bm = C.mk.C;
      // ligne biaisée : les bons bots se décalent vers le bout favorisé (vent du moment), jusqu'à 1 min du départ
      if (C.t < -60 || I.posL == null) {
        const lx = Bm.x - A.x, lz = Bm.z - A.z, ll = Math.hypot(lx, lz) || 1, wd = vent.dir * D2R;
        const fav = (lx * Math.sin(wd) - lz * Math.cos(wd)) / ll;   // sinus de l'angle : + = bateau comité au vent
        const k = Math.min(1, Math.abs(fav) / 0.14) * I.niv;
        I.posL = lerp(I.posLigne, fav > 0 ? 0.88 : 0.12, k);
      }
      const pl = { x: lerp(A.x, Bm.x, I.posL), z: lerp(A.z, Bm.z, I.posL) };
      if (C.o.type === "slalom") {
        // slalom : départ lancé au travers ; on attend derrière la ligne et on part au bon moment, plein pot
        const n = C.nL, hdg = Math.atan2(n.x, -n.z) * R2D, SL = ILCA.physique.slalom || { twaDepart: 100 };
        const vR = Math.max(2, S.polaire(b.serie, SL.twaDepart, vent.force) * S.KN);
        const att = { x: pl.x - n.x * 70, z: pl.z - n.z * 70 }, dLigne = -ILCA.course.cote(C, b) - 2;
        const tRun = dLigne / Math.max(2, b.v, vR * 0.8) + 1 + Math.abs(I.retard) + 2 * (1 - I.niv);
        if (!I.lance && (C.ap || C.t < -tRun - 2)) {
          const d = Math.hypot(att.x - b.x, att.z - b.z);
          if (d > 15) { const r = versPoint(I, b, att, vent, ang, t); cible = r.cible != null ? r.cible : null; capVise = r.capVise != null ? r.capVise : null; }
          else { capVise = hdg; inp.choquer = true; }
        } else {
          I.lance = true; capVise = hdg + bruit * 0.3; inp.assiste = true;
          if (dLigne < -1 && C.t < -3) { capVise = hdg + 150; inp.choquer = true; }   // au-dessus : demi-tour
          else if (dLigne / Math.max(1, b.v) + C.t < -1 || (dLigne < 10 && C.t < -1.5)) inp.choquer = true;   // trop tôt : on freine
        }
        if (C.ap) I.lance = false;
        const ev = eviter(I, b, flotte, vent, C);
        if (ev && !I.virage && ev.dCap) { capVise = (capVise != null ? capVise : vent.dir - (cible || 0)) + ev.dCap; cible = null; }
        return finir(I, b, inp, cible, capVise, dt, ctx);
      }
      const vPres = S.polaire(b.serie, ang.pres, vent.force) * S.KN * 0.8;
      // point d'attente : sur la route tribord amures qui mène à pl, 30 s avant
      const hd = (vent.dir - ang.pres) * D2R, hx = Math.sin(hd), hz = -Math.cos(hd);
      const L = vPres * 30, att = { x: pl.x - hx * L, z: pl.z - hz * L };
      const dRun = Math.hypot(pl.x - b.x, pl.z - b.z);
      const prudence = C.pavillonDepart === "P" ? 0 : 2 + 2 * (1 - I.niv);
      const tRun = dRun / Math.max(1, vPres) + 2 + I.retard - prudence;
      if (!I.lance && (C.ap || C.t < -tRun || C.t < -75)) {
        const d = Math.hypot(att.x - b.x, att.z - b.z);
        if (d > 18) { const r = versPoint(I, b, att, vent, ang, t); cible = r.cible != null ? r.cible : null; capVise = r.capVise != null ? r.capVise : null; }
        else { cible = tribord ? 70 : -70; inp.assiste = false; b.ecoute = Math.max(0.05, b.ecoute - 0.4 * dt); }
        // un autre bateau tout près : on s'écarte en reprenant de la vitesse
        const proche = flotte && flotte.find(o => o !== b && Math.hypot(o.x - b.x, o.z - b.z) < 9);
        if (proche) { inp.assiste = true; cible = tribord ? 95 : -95; capVise = null; }
      } else {
        // lancement : au près tribord vers la ligne ; si on arrive trop tôt on choque pour freiner
        I.lance = true;
        cible = ang.pres + bruit * 0.3;
        if (!tribord && t - I.dernierVirement > 8) virer(I, b, t);
        const M = { x: (A.x + Bm.x) / 2, z: (A.z + Bm.z) / 2 }, lat = (b.x - M.x) * C.p.x + (b.z - M.z) * C.p.z;
        if (Math.abs(lat) > C.o.ligne / 2 - 10) { const r = versPoint(I, b, pl, vent, ang, t); cible = r.cible != null ? r.cible : null; capVise = r.capVise != null ? r.capVise : null; }
        const dLigne = -ILCA.course.cote(C, b) - 2;
        const avance = dLigne / Math.max(0.5, b.v) + C.t;      // < 0 : on arriverait avant le signal
        if (avance < -1.5 && dLigne < 30 + 30 * (1 - I.niv)) { inp.assiste = false; b.ecoute = Math.max(0.15, b.ecoute - 0.7 * dt); }
        if (dLigne < -1 && C.t < -3 && I.niv > 0.25) { cible = tribord ? 130 : -130; inp.assiste = true; }   // au-dessus : on replonge sous la ligne
      }
      if (C.ap) I.lance = false;
      const ev = eviter(I, b, flotte, vent, C);
      if (ev && !I.virage) { if (ev.virer) virer(I, b, t); else if (ev.dCap) { capVise = (capVise != null ? capVise : vent.dir - (cible || 0)) + ev.dCap; cible = null; inp.assiste = true; } }
      return finir(I, b, inp, cible, capVise, dt, ctx);
    }
    I.lance = false;

    // ---- course
    const leg = C.legs[P.i];
    let tgt = ILCA.course.cible(C, P);
    if (!tgt) return finir(I, b, inp, ang.pres, null, dt, ctx);
    // retour sous la ligne en cas de départ anticipé
    const auDessusSansDepart = leg.type === "depart" && !P.ocs && ILCA.course.cote(C, b) > 3;
    const LU = C.o.type === "slalom" ? C.nL : C.u, LP = C.o.type === "slalom" ? C.pl : C.p;
    if (leg.type === "depart" && ((P.ocs && !P.retourFait) || auDessusSansDepart)) {
      tgt = { x: tgt.x - LU.x * 25, z: tgt.z - LU.z * 25 };
      if (C.pavillonDepart === "I") tgt = { x: C.mk.V.x - C.u.x * 10 - C.p.x * 10, z: C.mk.V.z - C.u.z * 10 - C.p.z * 10 };
      const r = versPoint(I, b, tgt, vent, ang, t);
      return finir(I, b, inp, r.cible != null ? r.cible : null, r.capVise != null ? r.capVise : null, dt, ctx);
    }
    // départ donné : on part au près vers la bouée 1 sans chercher le milieu de ligne
    if (leg.type === "depart") {
      const M = { x: (C.mk.C.x + C.mk.V.x) / 2, z: (C.mk.C.z + C.mk.V.z) / 2 };
      const lat = (b.x - M.x) * LP.x + (b.z - M.z) * LP.z;
      tgt = Math.abs(lat) > C.o.ligne / 2 - 8 ? { x: M.x - LU.x * 6 + LP.x * Math.sign(lat) * (C.o.ligne / 2 - 20), z: M.z - LU.z * 6 + LP.z * Math.sign(lat) * (C.o.ligne / 2 - 20) } : C.mk["1"];
    }
    // contournement : viser un point décalé pour laisser la marque à bâbord
    if (leg.type === "bouee") {
      const d = Math.hypot(tgt.x - b.x, tgt.z - b.z);
      const dir = brg(b, tgt) * D2R, rx = Math.cos(dir), rz = Math.sin(dir);   // à droite de la route
      const off = d > 12 ? 4 + (I.erreur === "bouee" ? -3.5 : 0) : 6;
      tgt = { x: tgt.x + rx * off * -leg.cote, z: tgt.z + rz * off * -leg.cote };
    }
    const bm = brg(b, tgt), rel = wrap180(bm - vent.dir), dist = Math.hypot(tgt.x - b.x, tgt.z - b.z);
    const absRel = Math.abs(rel);
    if (absRel < ang.pres + 4) {
      // ---- près : louvoyage
      const shift = wrap180(vent.dir - I.dirMoy);
      const lay = ang.pres - I.deborde;
      const peutVirer = t - I.dernierVirement > 20;
      let veutVirer = false;
      if (tribord && rel <= -lay) veutVirer = false;
      if (tribord && rel > -lay + 2 && rel > 0 && dist < 40) veutVirer = true;     // près de la marque, mauvais bord
      // layline : sur tribord on va vers la gauche ; on vire quand la marque est à ang.pres sur l'autre bord
      if (tribord && rel >= ang.pres + I.deborde) veutVirer = true;
      if (!tribord && rel <= -(ang.pres + I.deborde)) veutVirer = true;
      // bascules : refus sur ce bord
      if ((tribord && shift < -I.seuil) || (!tribord && shift > I.seuil)) { if (peutVirer && absRel < ang.pres - 5) { veutVirer = true; I.dirMoy = vent.dir; } }
      // lire le plan d'eau : risées, molles et grains devant soi et sur l'autre bord (les bons lisent mieux et plus loin)
      if (ctx.modele && I.niv > 0.3 && t - (I.tLecture || -99) > 3) {
        I.tLecture = t;
        const Mv = ctx.modele, loin = 120 + 160 * I.niv, wd = vent.dir * D2R, autreCap = 2 * wd - b.cap;
        const pt = (c) => Mv.a(b.x + Math.sin(c) * loin, b.z - Math.cos(c) * loin);
        const ici = pt(b.cap), la = pt(autreCap), bruitL = (I.r() - 0.5) * 3 * (1.2 - I.niv);
        // adonnante sur tribord = vent qui tourne à droite (dir qui augmente), l'inverse sur bâbord
        const sc = (w, trib) => w.force + 0.22 * (trib ? 1 : -1) * wrap180(w.dir - I.dirMoy);
        const gain = sc(la, !tribord) - sc(ici, tribord) + bruitL;
        if (gain > 2.2 + 2.5 * (1 - I.niv) && peutVirer && absRel < ang.pres - 3 && dist > 50) veutVirer = true;
      }
      // côté préféré au premier près
      if (P.i === 1) {
        const lat = (b.x - C.mk["1"].x) * C.p.x + (b.z - C.mk["1"].z) * C.p.z;
        const max = I.coteForce * C.o.longueur;
        if (I.cote < 0 && !tribord && lat > -max && absRel < ang.pres) veutVirer = veutVirer || (lat > -max * 0.2 && t - I.dernierVirement > 30 && false);
        if (I.cote < 0 && tribord && lat < -max) veutVirer = true;
        if (I.cote > 0 && !tribord && lat > max) veutVirer = true;
      }
      // dévent : on vire pour retrouver de l'air pur (les bons plus vite que les débutants)
      if ((vent.devent || 0) > 0.12) { I.tDevent = (I.tDevent || 0) + dt; if (I.tDevent > 4 + 8 * (1 - I.niv) && absRel < ang.pres + 25) veutVirer = true; } else I.tDevent = 0;
      // terre devant
      const fx = Math.sin(b.cap), fz = -Math.cos(b.cap);
      if (estEau && !estEau(b.x + fx * 70, b.z + fz * 70)) veutVirer = true;
      if (veutVirer && t - I.dernierVirement > 10) virer(I, b, t);
      cible = (tribord ? 1 : -1) * (ang.pres + bruit);
    } else if (absRel > ang.portant - 4 && leg.allure === "portant") {
      // ---- vent arrière : empannages aux laylines
      const lay = ang.portant + I.deborde * 0.5;
      let veut = false;
      if (tribord && rel < -(180 - lay)) veut = false;
      if (tribord && rel > 0 && 180 - rel < 180 - lay) veut = true;
      if (tribord && rel > 0 && rel < lay) veut = true;
      if (!tribord && rel < 0 && -rel < lay) veut = true;
      const fx = Math.sin(b.cap), fz = -Math.cos(b.cap);
      if (estEau && !estEau(b.x + fx * 70, b.z + fz * 70)) veut = true;
      if (veut && t - I.dernierVirement > 15) virer(I, b, t);
      cible = (tribord ? 1 : -1) * (ang.portant + bruit);
    } else {
      // ---- route directe (travers, arrivée, départ)
      const r = versPoint(I, b, tgt, vent, ang, t);
      if (r.capVise != null) capVise = r.capVise + bruit * 0.5; else cible = r.cible;
    }
    // ---- évitement (règles de priorité)
    const ev = eviter(I, b, flotte, vent, C);
    if (ev) { if (ev.virer && t - I.dernierVirement > 6) virer(I, b, t); else if (ev.dCap) { capVise = (capVise != null ? capVise : vent.dir - (cible || 0)) + ev.dCap; cible = null; } }
    // ---- pompage sous pavillon O (bons marins, au portant, sur la vague)
    const foil = ILCA.polaires[b.serie] && ILCA.polaires[b.serie].foil;
    if (C.pavO && !foil && I.niv > 0.4 && Math.abs(twa) > 110 && b.pente < -0.02 && I.r() < dt * 2) inp.pompe = true;
    // ---- iQFoil : pompage permis (pas de règle 42 en planche) ; ils pompent pour décoller dans le petit temps
    if (foil && !b.volOn && !b.chavire && Math.abs(twa) > 48 && Math.abs(twa) < 160 && I.r() < dt * (1.5 + 2 * I.niv)) inp.pompe = true;
    // ---- surf : quand la vague arrive, les bons appuient au bon moment, les autres souvent trop tôt ou trop tard (tous les bateaux, en vol aussi)
    if (Math.abs(twa) > 105 && b.surfArme !== false && (b.surfInvite || 0) > 0.55 - 0.5 * (1 - I.niv) && I.r() < dt * 1.6 * I.niv) inp.surfer = true;
    // ---- erreurs humaines
    if (!I.erreur && I.r() < I.erreursH / 3600 * dt) { I.erreur = ["bouee", "virement", "barre"][Math.floor(I.r() * 3)]; I.tErreur = t; }
    if (I.erreur && t - I.tErreur > 25) I.erreur = null;
    if (I.erreur === "barre") { cible = cible != null ? cible * 0.88 : cible; }
    return finir(I, b, inp, cible, capVise, dt, ctx);
  }

  // Aller vers un point : au près en louvoyant s'il est trop près du vent, sinon en route directe
  function versPoint(I, b, pt, vent, ang, t) {
    const bm = brg(b, pt), rel = wrap180(bm - vent.dir), tribord = b.coteBome < 0;
    if (Math.abs(rel) < ang.pres + 2) {
      // bon bord = celui qui pointe le plus vers le point
      const bon = rel < 0 ? true : false;    // point à gauche du vent → tribord
      if (bon !== tribord && Math.abs(rel) > 8 && t - I.dernierVirement > 12) virer(I, b, t);
      return { cible: (tribord ? 1 : -1) * ang.pres };
    }
    if (Math.abs(rel) > 172) return { cible: (tribord ? 1 : -1) * 168 };
    return { capVise: bm };
  }

  function virer(I, b, t) {
    if (I.virage) return;
    I.virage = { cible: -b.TWA, t0: t }; I.dernierVirement = t;
    b.rollQ = clamp((I.niv - 0.45) * 1.6 + (I.r() - 0.5) * 0.6, -1, 1);   // qualité de la bascule selon le niveau
  }

  // Évitement : si ce bateau doit s'écarter d'un autre proche, il abat (ou vire)
  function eviter(I, b, flotte, vent, C) {
    if (!flotte) return null;
    let res = null, best = 1e9;
    // gros bateaux (AC, quillards) : ils voient venir de plus loin et gardent plus de place (ils manœuvrent lentement)
    const kL = Math.max(1, ((ILCA.regleSerie && ILCA.regleSerie(b.serie).longueur) || 4.06) / 4.06);
    for (const o of flotte) {
      if (o === b || o.fini) continue;
      const dx = o.x - b.x, dz = o.z - b.z, d = Math.hypot(dx, dz);
      if (d > 40 * kL) continue;
      // point de rapprochement le plus proche dans les 8 s
      const rvx = (o.vx || 0) - (b.vx || 0), rvz = (o.vz || 0) - (b.vz || 0), rv2 = rvx * rvx + rvz * rvz;
      const tc = rv2 > 1e-4 ? clamp(-(dx * rvx + dz * rvz) / rv2, 0, 8) : 0;
      const cpa = Math.hypot(dx + rvx * tc, dz + rvz * tc);
      if (cpa > 7 * kL || tc > 8) continue;
      const p = ILCA.regles.priorite(b, o, vent.dir, null);
      if (p.s !== b) continue;
      if (I.niv < 0.3 && I.r() < 0.004) continue;   // un débutant ne voit pas toujours l'autre
      if (cpa < best) {
        best = cpa;
        const trib = b.coteBome < 0, abattre = k => trib ? -k : k, lofer = k => trib ? k : -k;
        if (p.regle === "10") res = I.niv > 0.7 && d > 12 && Math.abs(b.TWA) < 60 && I.r() < 0.3 ? { virer: true } : { dCap: Math.abs(b.TWA) < 100 ? abattre(25) : lofer(25) };
        else if (p.regle === "11") res = { dCap: Math.abs(b.TWA) < 60 ? lofer(10) : lofer(20) };
        else if (p.regle === "13") res = null;
        else res = { dCap: (dx * Math.cos(b.cap) + dz * Math.sin(b.cap) > 0 ? -18 : 18) };   // s'écarter du côté opposé
      }
    }
    return res;
  }

  // Barre vers le TWA visé (cible) ou le cap visé (capVise), virements en cours
  function finir(I, b, inp, cible, capVise, dt) {
    let err;
    if (I.virage) {
      err = wrap180(I.virage.cible - b.TWA);
      const k = I.erreur === "virement" ? 0.025 : 0.045 + 0.015 * I.niv;
      b.barre = clamp(-err * k - b.omega * ILCA.sim.amortiLourd(b, k), -0.85, 0.85) * (b.recule ? -1 : 1);   // en marche arrière la barre s'inverse
      if (Math.abs(err) < 5 || b.t - (I.virage.tb || b.t) > 12) I.virage = null;
      I.virage && (I.virage.tb = I.virage.tb || b.t);
      return inp;
    }
    // bateau à foils retombé dans l'eau au près : il abat pour reprendre de la vitesse et redécoller, puis il relofe
    { const F = ILCA.polaires[b.serie] && ILCA.polaires[b.serie].foil; if (cible != null && F && !b.volOn && !b.chavire && Math.abs(cible) < 62 && (b.TWS || 0) > 8) cible = Math.sign(cible) * 62; }
    if (cible != null) err = wrap180(cible - b.TWA);
    else if (capVise != null) err = -wrap180(capVise - b.cap * R2D);
    else err = 0;
    const kp = 0.04 + 0.03 * I.niv;
    const tgt = clamp(-err * kp - b.omega * (0.6 + ILCA.sim.amortiLourd(b, kp)), -0.8, 0.8) * (b.recule ? -1 : 1);
    b.barre += (tgt - b.barre) * Math.min(1, dt * 6);
    if (inp.assiste) inp.decalageEcoute = I.errEc;
    return inp;
  }

  ILCA.ia = { creer, piloter, anglesVMG };
})(typeof window !== "undefined" ? window : globalThis);
