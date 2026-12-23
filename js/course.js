// =====================================================================
// COURSE — sans affichage, réutilisable par le serveur.
// Comité : procédure de départ (pavillons P, I, U, noir), rappel individuel
// (X), rappel général (1er substitut), report (Aperçu) si le vent tombe ou
// tourne trop, parcours banane et trapèze ILCA remouillé face au vent,
// pavillon O (pompage libre) selon le vent, limite de temps après le premier.
// Chaque bateau a sa progression : bords, bouées, porte, arrivée, pénalités
// (un tour pour une marque touchée, deux tours pour une règle de priorité).
// =====================================================================
(function (G) {
  const ILCA = G.ILCA;
  const D2R = Math.PI / 180, R2D = 180 / Math.PI;
  const wrap180 = a => ((a + 180) % 360 + 360) % 360 - 180;
  const add = (a, u, k) => ({ x: a.x + u.x * k, z: a.z + u.z * k });

  // Intersection du déplacement [p1,p2] avec le segment [a,b] : position le long de [a,b] (0..1) ou null
  function croise(p1, p2, a, b) {
    const s = croiseDroite(p1, p2, a, b);
    return s !== null && s >= 0 && s <= 1 ? s : null;
  }
  // même chose avec la droite (a,b) prolongée
  function croiseDroite(p1, p2, a, b) {
    const d1x = p2.x - p1.x, d1z = p2.z - p1.z, d2x = b.x - a.x, d2z = b.z - a.z;
    const den = d1x * d2z - d1z * d2x; if (Math.abs(den) < 1e-9) return null;
    const ux = a.x - p1.x, uz = a.z - p1.z;
    const t = (ux * d2z - uz * d2x) / den, s = (ux * d1z - uz * d1x) / den;
    return t >= 0 && t <= 1 ? s : null;
  }

  // Place les marques face au vent ventDir autour du centre
  function mouiller(C, ventDir) {
    const o = C.o;
    const wd = ventDir * D2R;
    const u = { x: Math.sin(wd), z: -Math.cos(wd) };         // vers le vent
    const p = { x: -u.z, z: u.x };                             // à droite en regardant le vent
    const M = o.centre, L = o.longueur;
    const mk = {};
    // biais de la ligne (o.biais, en degrés, + = bateau comité plus au vent) : tiré au hasard à la création de la course
    const bi = (o.biais || 0) * D2R;
    // slalom (iQFoil) : départ au travers, la ligne est tournée pour que sa normale suive la route du premier bord
    const SL = ILCA.physique.slalom || { twaDepart: 100, twaBords: 125, marques: 5, bord: 0.9, arrivee: 0.6 };
    let pl = { x: p.x * Math.cos(bi) + u.x * Math.sin(bi), z: p.z * Math.cos(bi) + u.z * Math.sin(bi) };
    if (o.type === "slalom") {   // normale de ligne = route du premier bord : travers bâbord amures, vers la gauche en regardant le vent
      const a = SL.twaDepart * D2R, dR = { x: u.x * Math.cos(a) - p.x * Math.sin(a), z: u.z * Math.cos(a) - p.z * Math.sin(a) };
      pl = { x: -dR.z, z: dR.x };
    }
    mk.C = Object.assign(add(M, pl, o.ligne / 2), { type: "comite", nom: "Comité" });
    mk.V = Object.assign(add(M, pl, -o.ligne / 2), { type: "viseur", nom: "Viseur" });
    C.nL = { x: pl.z, z: -pl.x };   // normale à la ligne, vers le parcours
    C.pl = pl;
    const legs = [{ type: "depart" }];
    if (o.type === "slalom") {
      // SLALOM iQFoil (Charles : course OU slalom au choix) : départ au travers, puis des empannages en zigzag
      // en descendant le vent (bords au grand largue), arrivée sous le vent de la dernière marque
      const dir = (twa, sg) => { const a = twa * D2R; return { x: u.x * Math.cos(a) + sg * p.x * Math.sin(a), z: u.z * Math.cos(a) + sg * p.z * Math.sin(a) }; };
      let pos = add(M, C.nL, L * SL.bord), dIn = C.nL;
      mk["1"] = Object.assign(pos, { type: "bouee", nom: "1" });
      let sg = 1;   // premier bord après la 1 : tribord amures (on empanne)
      for (let i = 1; i <= SL.marques; i++) {
        const dOut = i < SL.marques ? dir(SL.twaBords, sg) : dir(SL.twaBords, sg);
        const cr = dIn.x * dOut.z - dIn.z * dOut.x;
        legs.push({ type: "bouee", m: String(i), cote: cr < 0 ? -1 : 1, allure: i === 1 ? "travers" : "largue", slalom: true });
        if (i < SL.marques) { pos = add(pos, dOut, L * SL.bord); mk[String(i + 1)] = Object.assign(pos, { type: "bouee", nom: String(i + 1) }); dIn = dOut; sg = -sg; }
        else dIn = dOut;
      }
      const perp = { x: -dIn.z, z: dIn.x }, cA = add(pos, dIn, L * SL.arrivee);
      mk.A = Object.assign(add(cA, perp, 25), { type: "arrivee", nom: "Arrivée (bateau)" });
      mk.A2 = Object.assign(add(cA, perp, -25), { type: "viseur", nom: "Arrivée (bouée)" });
      legs.push({ type: "arrivee", a: "A", b: "A2", sens: dIn, allure: "largue" });
      Object.assign(C, { u, p, mk, legs, ventDir }); C.version = (C.version || 0) + 1;
      return;
    }
    mk["1"] = Object.assign(add(M, u, L), { type: "bouee", nom: "1" });
    if (o.type === "trapeze") {
      // trapèze (Charles) : 1 au près, 2 au travers, porte 3s/3p au vent arrière, 2 au près, porte 3, arrivée au largue.
      // Tout à bâbord sauf la porte (on choisit sa bouée).
      const dir2 = { x: -u.x * Math.cos(60 * D2R) - p.x * Math.sin(60 * D2R), z: -u.z * Math.cos(60 * D2R) - p.z * Math.sin(60 * D2R) };
      mk["2"] = Object.assign(add(mk["1"], dir2, L * 0.67), { type: "bouee", nom: "2" });
      const g3 = add(mk["2"], u, -L), lp = Math.max(30, Math.min(50, L * 0.14));
      mk["3s"] = Object.assign(add(g3, p, lp / 2), { type: "bouee", nom: "3s" });     // à droite en regardant le vent = à gauche en descendant
      mk["3p"] = Object.assign(add(g3, p, -lp / 2), { type: "bouee", nom: "3p" });
      // arrivée au largue : sous le vent et sur le côté de la porte, ligne perpendiculaire à la route
      const dirA = { x: -p.x * 0.8 - u.x * 0.6, z: -p.z * 0.8 - u.z * 0.6 }, perpA = { x: -dirA.z, z: dirA.x };
      const cA = add(g3, dirA, Math.max(110, L * 0.5));
      mk.A = Object.assign(add(cA, perpA, 25), { type: "arrivee", nom: "Arrivée (bateau)" });
      mk.A2 = Object.assign(add(cA, perpA, -25), { type: "viseur", nom: "Arrivée (bouée)" });
      legs.push({ type: "bouee", m: "1", cote: -1, allure: "pres" }, { type: "bouee", m: "2", cote: -1, allure: "travers" }, { type: "porte", a: "3s", b: "3p", allure: "portant" });
      for (let i = 0; i < Math.max(1, o.tours); i++) legs.push({ type: "bouee", m: "2", cote: -1, allure: "pres" }, { type: "porte", a: "3s", b: "3p", allure: "portant" });
      legs.push({ type: "arrivee", a: "A", b: "A2", sens: dirA, allure: "largue" });
    } else {
      mk["1a"] = Object.assign(add(add(mk["1"], p, -70), u, -10), { type: "bouee", nom: "1a" });
      const g = add(M, u, 90);
      mk["4s"] = Object.assign(add(g, p, -25), { type: "bouee", nom: "4s" });
      mk["4p"] = Object.assign(add(g, p, 25), { type: "bouee", nom: "4p" });
      for (let i = 0; i < o.tours; i++) {
        legs.push({ type: "bouee", m: "1", cote: -1, allure: "pres" }, { type: "bouee", m: "1a", cote: -1, allure: "travers" });
        if (i < o.tours - 1) legs.push({ type: "porte", a: "4s", b: "4p", allure: "portant" });
      }
      // arrivée : ligne entre le bateau arrivée (au vent de la porte, à droite) et une bouée
      const fA = add(add(M, u, 60), p, 45);
      mk.A = Object.assign(fA, { type: "arrivee", nom: "Arrivée (bateau)" });
      mk.A2 = Object.assign(add(fA, p, -90), { type: "viseur", nom: "Arrivée (bouée)" });
      legs.push({ type: "arrivee", a: "A", b: "A2", sens: { x: -u.x, z: -u.z }, allure: "portant" });
    }
    Object.assign(C, { u, p, mk, legs, ventDir });
    C.version = (C.version || 0) + 1;
  }

  // o = { type: "banane"|"trapeze", tours, longueur (m), procedure (min), pavillon: "P"|"I"|"U"|"noir",
  //       ventDir, centre, ligne (m), limite (s après le premier), O: true|false|"auto", nbBateaux }
  function creer(o) {
    o = Object.assign({ type: "banane", tours: 2, longueur: 700, procedure: 5, pavillon: "P", ligne: 120, limite: 900, O: "auto", nbBateaux: 1 }, o);
    // ligne : environ 1,5 longueur de coque par bateau, au moins 120 m
    const Lb = ILCA.regleSerie ? ILCA.regleSerie(o.serie).longueur || 4.06 : 4.06;
    if (!o.ligneFixe) o.ligne = Math.max(o.ligne, Math.round(o.nbBateaux * Lb * 1.5 + 60));
    // AC40 / AC75 (30-50 nds) : parcours plus long, sinon les bords durent 20 s
    if (!o._kL) { o._kL = ({ AC40: 2.5, AC75: 3.5, F50: 3 })[o.serie] || 1; o.longueur *= o._kL; }
    const C = {
      o, t: -o.procedure * 60 - 0.5, etat: "procedure", evts: [], pavillons: [], flotte: [],
      rappels: 0, ap: false, tAP: 0, premierT: null, pavO: false, axeVent: o.ventDir, pavillonDepart: o.pavillon
    };
    mouiller(C, o.ventDir);
    C.prochaine = P => C.legs[P.i];
    return C;
  }

  function inscrire(C, id, nom) {
    const P = {
      id, nom, i: 0, statut: "course", ocs: false, retourFait: false, ufd: false, bfd: false, iFaute: false, auDessus: false,
      penalite: 0, cumCap: 0, capPrec: null, touchee: {}, tours: [], arriveeT: null, prev: null,
      balayage: 0, prevBrg: null, mauvais: false, tBord: 0, evts: [], jaunes: 0, dsq: false, progres: 0
    };
    C.flotte.push(P); return P;
  }

  function cote(C, pt) { const M = { x: (C.mk.C.x + C.mk.V.x) / 2, z: (C.mk.C.z + C.mk.V.z) / 2 }, n = C.nL || C.u; return (pt.x - M.x) * n.x + (pt.z - M.z) * n.z; }
  function dansTriangle(C, pt) {
    const a = C.mk.C, b = C.mk.V, c = C.mk["1"];
    const s = (p1, p2, p3) => (p1.x - p3.x) * (p2.z - p3.z) - (p2.x - p3.x) * (p1.z - p3.z);
    const d1 = s(pt, a, b), d2 = s(pt, b, c), d3 = s(pt, c, a);
    return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
  }

  // Pavillons envoyés sur le bateau comité selon la situation
  function pavillons(C) {
    const t = C.t, P = C.o.procedure * 60, out = [];
    if (C.ap) { out.push("AP"); return out; }
    if (C.etat === "procedure") {
      if (C.rappelGeneral && t < -P + 1) out.push("1S");
      if (t >= -P) out.push("classe");
      if (P > 60 && t >= (P >= 180 ? -P + 60 : -P + Math.min(60, P * 0.2)) && t < -60) out.push(C.pavillonDepart);
      if (P <= 60 && t >= -P && t < -0.01 && C.pavillonDepart !== "P") out.push(C.pavillonDepart);
      if (C.pavO && t >= -P) out.push("O");
      if (C.pavY && t >= -P) out.push("Y");
    } else if (C.etat === "course") {
      if (C.xLeve && t < 240) out.push("X");
      if (C.changeT != null && t < C.changeT + ILCA.physique.changementParcours.pavillon) out.push("C");
      if (C.pavO) out.push("O");
      if (C.pavY) out.push("Y");
      if (C.premierT != null) out.push("bleu");
    } else out.push("bleu");
    return out;
  }
  const nomPav = k => k === "noir" ? "noir" : k;

  // Horloge, signaux, report, rappel général. ventMoyen = { dir, force } du vent sur la zone
  function maj(C, dt, ventMoyen) {
    const ev = C.evts, avant = C.t;
    C.t += dt;
    if (C.libre) { if (C.etat !== "fini") C.etat = "course"; C.pavillons = []; return; }   // balade / survie / chat : pas de parcours
    const P = C.o.procedure * 60, passe = s => avant < s && C.t >= s;
    if (C.ap) {
      // report : on remouille si besoin et on repart une minute après l'affalé
      if (C.t >= C.tAP) {
        C.ap = false;
        if (C.nouvelAxe != null) { mouiller(C, C.nouvelAxe); C.axeVent = C.nouvelAxe; ev.push({ k: "remouille", txt: "Parcours remouillé au " + Math.round((C.nouvelAxe + 360) % 360) + "°" }); C.nouvelAxe = null; }
        C.t = -P - 60; ev.push({ k: "signal", txt: "Aperçu affalé : attention dans une minute", son: 1 });
      }
      C.pavillons = pavillons(C); return;
    }
    if (C.etat === "procedure") {
      // report si le vent est trop faible ou a trop tourné avant le préparatoire
      if (ventMoyen && C.t < -P + 30 && C.t > -P - 60) {
        const rot = wrap180(ventMoyen.dir - C.axeVent);
        if (ventMoyen.force < 3 || Math.abs(rot) > 20) {
          C.ap = true; C.tAP = C.t + 60 + (ventMoyen.force < 3 ? 60 : 0);
          C.nouvelAxe = Math.abs(rot) > 20 ? ventMoyen.dir : null;
          ev.push({ k: "ap", txt: ventMoyen.force < 3 ? "Aperçu : pas assez de vent, départ retardé" : "Aperçu : le vent a tourné de " + Math.round(Math.abs(rot)) + "°, on remouille", son: 2 });
          C.pavillons = pavillons(C); return;
        }
      }
      if (passe(-P)) {
        ev.push({ k: "signal", txt: "Signal d'attention", son: 1 });
        if (C.o.O === "auto" && ventMoyen) C.pavO = ventMoyen.force >= ILCA.physique.ventPavillonO; else C.pavO = C.o.O === true;
        if (C.pavO) ev.push({ k: "info", txt: "Pavillon O : pompage autorisé" });
        if (ventMoyen && ventMoyen.force >= ILCA.physique.ventPavillonY && !C.pavY) { C.pavY = true; ev.push({ k: "info", txt: "Pavillon Y : gilets obligatoires" }); }
      }
      const tPrep = P >= 180 ? -P + 60 : -P + Math.min(60, P * 0.2);   // 5-4-1-0 ou 3-2-1-0
      if (P > 60 && passe(tPrep)) ev.push({ k: "signal", txt: "Préparatoire : pavillon " + nomPav(C.pavillonDepart), son: 1 });
      if (P > 60 && passe(-60)) ev.push({ k: "signal", txt: "Une minute", son: 1, long: true });
      if (C.t >= 0) {
        C.etat = "course";
        ev.push({ k: "depart", son: 1 });
        const enTort = C.flotte.filter(Q => Q.statut === "course" && (Q.auDessus || Q.iFaute) && !Q.ufd && !Q.bfd);
        const nb = C.flotte.filter(Q => Q.statut === "course").length;
        if (!(C.rappels >= 1) && nb >= 4 && enTort.length >= 2 && enTort.length > nb * ILCA.physique.rappelGeneralPart) {
          // un seul rappel général par départ : au deuxième, le pavillon noir punit les fautifs un par un et la course part (Charles 23/12)
          // rappel général (Charles : plus d'un quart de la flotte au-dessus) : nouvelle procédure sous pavillon noir.
          // Sous pavillon noir, ceux qui étaient dans le triangle sont disqualifiés même si le départ est rappelé (règle 30.4).
          for (const Q of C.flotte) if (Q.statut === "course" && Q.bfd) { Q.statut = "BFD"; Q.evts.push({ k: "disq", txt: "BFD : dans le triangle pendant la dernière minute sous pavillon noir" }); }
          C.rappels++; C.rappelGeneral = true; C.etat = "procedure"; C.t = -P - 60; C.xLeve = false;
          C.pavillonDepart = "noir";
          C.flotte.forEach(Q => { Q.ufd = false; Q.bfd = false; Q.iFaute = false; Q.auDessus = false; });
          ev.push({ k: "rappelGeneral", txt: "Rappel général ! Nouveau départ sous pavillon " + nomPav(C.pavillonDepart), son: 2 });
        } else {
          for (const Q of C.flotte) {
            if (Q.statut !== "course") continue;
            if (Q.ufd || Q.bfd) { Q.statut = Q.ufd ? "UFD" : "BFD"; Q.evts.push({ k: "disq", txt: Q.ufd ? "UFD : dans le triangle pendant la dernière minute sous pavillon U" : "BFD : dans le triangle pendant la dernière minute sous pavillon noir" }); }
            else if (Q.auDessus || Q.iFaute) {
              Q.ocs = true; Q.retourFait = false; C.xLeve = true;
              Q.evts.push({ k: "ocs", txt: C.pavillonDepart === "I" ? "Rappel individuel : repasse par une extrémité de la ligne" : "Rappel individuel : repasse la ligne" });
            }
          }
          if (C.xLeve) ev.push({ k: "rappel", txt: "Rappel individuel (pavillon X)", son: 2 });
        }
      }
    }
    if (C.etat === "course" && C.premierT != null && C.t > C.premierT + C.o.limite) {
      for (const Q of C.flotte) if (Q.statut === "course") { const ocs = Q.ocs && !Q.retourFait; Q.statut = ocs ? "OCS" : "DNF"; Q.evts.push({ k: "dnf", txt: ocs ? "Pas reparti après le rappel individuel (OCS)" : "Hors temps limite (DNF)" }); }
    }
    if (C.etat === "course" && ventMoyen && !C.distant) surveillerParcours(C, ventMoyen, ev, dt);
    if (C.changes) nettoyerMarques(C);
    if (C.elim && C.etat === "course") eliminer(C, ev);
    if (C.etat === "course" && C.flotte.length && C.flotte.every(Q => Q.statut !== "course")) { C.etat = "fini"; ev.push({ k: "fin" }); }
    C.pavillons = pavillons(C);
  }

  // Changement de parcours (règle 33, Charles : dès 25° de bascule) : si le vent reste décalé de plus du seuil,
  // le comité déplace la bouée au vent pour le prochain bord de près que personne n'a encore commencé.
  // Pivot = la porte sous le vent ; l'ancienne bouée reste tant qu'un bateau doit encore la passer.
  // En multi, seul le serveur décide (C.distant chez les clients) et envoie { t: "parcours", k, ang }.
  function surveillerParcours(C, vm, ev, dt) {
    if (C.o.type === "slalom") return;   // slalom : pas de changement de parcours
    const cp = ILCA.physique.changementParcours, rot = wrap180(vm.dir - C.axeVent);
    if (Math.abs(rot) < cp.seuil) { C.tBascule = 0; return; }
    C.tBascule = (C.tBascule || 0) + dt;
    if (C.tBascule < cp.duree) return;
    C.tBascule = 0;
    const k = prochainPres(C);
    if (k < 0) { C.axeVent = vm.dir; return; }   // plus de bord de près à venir : rien à déplacer
    const r = changerParcours(C, k, rot);
    if (r) ev.push({ k: "parcours", txt: "Changement de parcours (pavillon C) : bouée " + r.nom + " déplacée au " + Math.round((vm.dir + 360) % 360) + "°", kL: k, ang: rot, son: 2 });
  }
  function prochainPres(C) {
    let iMax = 0; for (const Q of C.flotte) if (Q.statut === "course") iMax = Math.max(iMax, Q.i);
    for (let k = Math.max(2, iMax + 1); k < C.legs.length; k++) if (C.legs[k].type === "bouee" && C.legs[k].allure === "pres") return k;
    return -1;
  }
  function changerParcours(C, k, ang) {
    const L = C.legs[k], ancien = L.m, mk = C.mk;
    // pivot : la porte sous le vent juste avant ce bord (ou le centre de la zone)
    let piv = null;
    for (let i = k - 1; i >= 0 && !piv; i--) if (C.legs[i].type === "porte") { const a = mk[C.legs[i].a], b = mk[C.legs[i].b]; piv = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }; }
    if (!piv) piv = C.o.centre;
    const r = ang * D2R, cs = Math.cos(r), sn = Math.sin(r);
    // rotation dans le plan (x, z) dans le sens des caps (vers la droite quand le vent adonne à droite)
    const tourne = q => { const dx = q.x - piv.x, dz = q.z - piv.z; return { x: piv.x + dx * cs - dz * sn, z: piv.z + dx * sn + dz * cs }; };
    const L2 = C.legs[k + 1], deg = L2 && L2.type === "bouee" && L2.allure === "travers" ? L2.m : null;
    // la nouvelle position doit être dans l'eau (sinon le comité attend : on réessaiera plus tard)
    if (C.okPos && (!C.okPos(tourne(mk[ancien])) || (deg && !C.okPos(tourne(mk[deg]))))) return null;
    C.nChange = (C.nChange || 0) + 1;
    const cle = ancien.replace(/'+$/, "") + "'".repeat(C.nChange), base = mk[ancien];
    mk[cle] = Object.assign(tourne(base), { type: "bouee", nom: base.nom });
    // bouée de dégagement (banane) qui suit la bouée au vent
    const cleD = deg ? deg.replace(/'+$/, "") + "'".repeat(C.nChange) : null;
    if (deg) mk[cleD] = Object.assign(tourne(mk[deg]), { type: "bouee", nom: mk[deg].nom });
    C.legs = C.legs.map((l, i) => i < k ? l : l.m === ancien ? Object.assign({}, l, { m: cle }) : deg && l.m === deg ? Object.assign({}, l, { m: cleD }) : l);
    C.changes = (C.changes || []).concat([{ k, anciens: deg ? [[ancien, cle], [deg, cleD]] : [[ancien, cle]] }]);
    C.histoParcours = (C.histoParcours || []).concat([{ k, ang }]);
    C.axeVent = wrap180(C.axeVent + ang); C.changeT = C.t;
    C.version = (C.version || 0) + 1;
    return { nom: base.nom, cle };
  }
  // les anciennes bouées disparaissent quand plus personne ne doit les passer
  function nettoyerMarques(C) {
    C.changes = C.changes.filter(ch => {
      if (C.flotte.some(Q => Q.statut === "course" && Q.i < ch.k)) return true;
      // tout le monde a passé l'ancienne bouée : on la relève (les bords déjà courus pointent sur la nouvelle, pour la carte)
      for (const [m, n] of ch.anciens) { C.legs = C.legs.map(l => l.m === m ? Object.assign({}, l, { m: n }) : l); delete C.mk[m]; }
      C.version = (C.version || 0) + 1; return false;
    });
    if (!C.changes.length) C.changes = null;
  }

  // Mode élimination (Charles) : à chaque bouée, quand tous les autres l'ont passée, le dernier sort.
  // Quand il ne reste qu'un bateau en course après au moins une élimination, il gagne tout de suite.
  function eliminer(C, ev) {
    C.elimK = C.elimK || 1; C.nElim = C.nElim || 0;
    const derniere = C.legs.length - 1;   // la dernière « leg » est l'arrivée : elle se joue normalement
    while (C.elimK < derniere) {
      const k = C.elimK, act = C.flotte.filter(Q => Q.statut === "course");
      if (act.length <= 1) break;
      const pas = act.filter(Q => Q.i <= k);
      if (pas.length === 0) { C.elimK++; continue; }
      if (pas.length > 1) break;
      const Q = pas[0], l = C.legs[k], m = l && (l.m ? C.mk[l.m] : l.a ? C.mk[l.a] : null);
      Q.statut = "ELIM"; Q.elimOrdre = ++C.nElim; Q.elimT = C.t;
      Q.evts.push({ k: "elim", txt: "Éliminé : dernier à " + (l.type === "porte" ? "la porte" : "la bouée" + (m && m.nom ? " " + m.nom : "")) });
      ev.push({ k: "info", txt: Q.nom + " éliminé" });
      C.elimK++;
    }
    const act = C.flotte.filter(Q => Q.statut === "course");
    if (C.nElim && act.length === 1 && !C.flotte.some(Q => Q.statut === "arrive")) {
      const Q = act[0]; Q.statut = "arrive"; Q.arriveeT = C.t; if (C.premierT == null) C.premierT = C.t;
      Q.evts.push({ k: "arrivee", txt: "Dernier en course : victoire !" });
      ev.push({ k: "info", txt: Q.nom + " gagne l'élimination" });
    }
  }

  // Progression d'un bateau b = { x, z, cap, v } ; P = sa fiche
  function majBateau(C, P, b, dt) {
    if (C.libre) return;
    const fx = Math.sin(b.cap), fz = -Math.cos(b.cap);
    const proue = { x: b.x + fx * 2.03, z: b.z + fz * 2.03 };
    const prev = P.prev || proue;
    const ev = P.evts;
    // dernière minute : I, U, noir ; position au coup de canon
    if (C.etat === "procedure" && !C.ap) {
      P.auDessus = cote(C, proue) > 0;
      if (C.t > -60 && C.t < 0) {
        if ((C.pavillonDepart === "U" || C.pavillonDepart === "noir") && dansTriangle(C, proue)) { if (C.pavillonDepart === "U") P.ufd = true; else P.bfd = true; }
        if (C.pavillonDepart === "I" && cote(C, proue) > 0) P.iFaute = true;
      }
    }
    if (C.etat !== "procedure" && P.statut === "course") {
      const leg = C.legs[P.i];
      if (leg.type === "depart") {
        if (P.ocs && !P.retourFait) {
          if (C.pavillonDepart === "I") {
            // sous I : revenir par une extrémité (couper le prolongement de la ligne)
            const s = croiseDroite(prev, proue, C.mk.C, C.mk.V);
            if (s !== null && (s < 0 || s > 1) && cote(C, proue) < 0) P.retourFait = true;
          } else if (cote(C, proue) < 0) P.retourFait = true;
          if (P.retourFait) ev.push({ k: "info", txt: "Retour fait : repars" });
        } else {
          const s = croise(prev, proue, C.mk.C, C.mk.V);
          if (s !== null && cote(C, proue) > 0 && cote(C, prev) <= 0) { avancer(C, P, "Départ pris"); P.ocs = false; P.tDepart = C.t; }
        }
      } else if (leg.type === "bouee") {
        const m = C.mk[leg.m], dx = b.x - m.x, dz = b.z - m.z, d = Math.hypot(dx, dz);
        const brg = Math.atan2(dx, -dz) * R2D;
        if (d < 70) {
          if (P.prevBrg !== null) P.balayage += wrap180(brg - P.prevBrg);
          P.prevBrg = brg;
          if (P.balayage * leg.cote > 100) avancer(C, P, "Bouée " + m.nom + " passée");
          else if (P.balayage * leg.cote < -140 && !P.mauvais) { P.mauvais = true; ev.push({ k: "info", txt: "Mauvais côté : la bouée " + m.nom + " se laisse à " + (leg.cote < 0 ? "bâbord" : "tribord") }); }
        } else { P.balayage = 0; P.prevBrg = null; P.mauvais = false; }
      } else if (leg.type === "porte") {
        const s = croise(prev, proue, C.mk[leg.a], C.mk[leg.b]);
        if (s !== null && ((proue.x - prev.x) * -C.u.x + (proue.z - prev.z) * -C.u.z) > 0) avancer(C, P, "Porte passée");
      } else if (leg.type === "arrivee") {
        const s = croise(prev, proue, C.mk[leg.a], C.mk[leg.b]);
        if (s !== null && ((proue.x - prev.x) * leg.sens.x + (proue.z - prev.z) * leg.sens.z) > 0) {
          if (P.penalite > 0) { ev.push({ k: "info", txt: "Arrivée avec un 360° non fait : disqualifié" }); P.dsq = true; P.codeDSQ = "DSQ"; }
          avancer(C, P, "Arrivée !"); P.statut = "arrive"; P.arriveeT = C.t;
          if (C.premierT == null) { C.premierT = C.t; C.evts.push({ k: "premier", txt: P.nom + " arrive en tête", son: 1 }); }
          ev.push({ k: "arrivee" });
        }
      }
    }
    // marque touchée : un tour (360°). Le bateau comité compte aussi. Selon la série (data/physique.js ILCA.reglesSeries) :
    // planches (annexe B) toucher est permis, kites (annexe F) seulement les bouées au vent sont interdites.
    const RS = ILCA.regleSerie ? ILCA.regleSerie(b.serie) : { toucherBouee: "penalite" };
    if (!C.mkAuVent) { C.mkAuVent = {}; for (const l of C.legs) if (l.type === "bouee" && l.allure === "pres") C.mkAuVent[l.m] = true; }
    for (const id in C.mk) {
      const m = C.mk[id]; const r = m.type === "comite" || m.type === "arrivee" ? 4.5 : m.type === "viseur" ? 0.75 : 1.05;   // bouées gonflables plus grosses
      const ax = b.x - fx * 2.03, az = b.z - fz * 2.03, vx = fx * 4.06, vz = fz * 4.06;
      const tt = Math.max(0, Math.min(1, ((m.x - ax) * vx + (m.z - az) * vz) / (vx * vx + vz * vz)));
      const d = Math.hypot(ax + vx * tt - m.x, az + vz * tt - m.z);
      if (d < r + 0.25) {
        if (!P.touchee[id]) {
          P.touchee[id] = true;
          const interdit = RS.toucherBouee === "penalite" || (RS.toucherBouee === "auVent" && C.mkAuVent[id]);
          if (!interdit) { b.v *= 0.85; continue; }   // permis par les règles de la série : juste le choc
          if (P.statut === "course" && C.etat !== "procedure") { P.penalite += 1; P.cumCap = 0; ev.push({ k: "touche", txt: (m.type === "comite" || m.type === "arrivee" ? "Bateau comité" : "Bouée " + m.nom) + " touché : 360° de pénalité" }); }
          b.v *= 0.4;
        }
      } else if (d > 10) P.touchee[id] = false;
    }
    // tours de pénalité : chaque tour = 360° de cap dans le même sens
    if (P.penalite > 0) {
      P.cumCap += wrap180((b.cap - (P.capPrec != null ? P.capPrec : b.cap)) * R2D);
      if (Math.abs(P.cumCap) >= 360) { P.penalite--; P.cumCap = 0; ev.push({ k: "tour", txt: P.penalite > 0 ? "360° fait, encore " + P.penalite : "Pénalité effectuée" }); }
    } else P.cumCap = 0;
    P.capPrec = b.cap;
    P.prev = proue;
    if (C.etat === "course") P.tBord += dt;
    P.progres = progression(C, P, b);
  }

  function avancer(C, P, txt) {
    P.tours.push({ nom: legNom(C, C.legs[P.i]), t: C.t });
    P.i++; P.balayage = 0; P.prevBrg = null; P.tBord = 0;
    P.evts.push({ k: "passage", txt });
  }
  function legNom(C, l) {
    if (!l) return "";
    if (l.type === "depart") return "Départ";
    if (l.type === "bouee") return "Bouée " + C.mk[l.m].nom;
    if (l.type === "porte") return "Porte";
    return "Arrivée";
  }
  // Point visé par la prochaine étape d'un bateau
  function cible(C, P) {
    const l = C.legs[P.i]; if (!l) return null;
    if (l.type === "depart") return { x: (C.mk.C.x + C.mk.V.x) / 2, z: (C.mk.C.z + C.mk.V.z) / 2, nom: P.ocs && !P.retourFait ? "Retour sous la ligne" : "Ligne de départ" };
    if (l.type === "bouee") { const m = C.mk[l.m]; return { x: m.x, z: m.z, nom: "Bouée " + m.nom + (l.cote < 0 ? " (bâbord)" : " (tribord)"), m: l.m }; }
    if (l.type === "porte") { const a = C.mk[l.a], bb = C.mk[l.b]; return { x: (a.x + bb.x) / 2, z: (a.z + bb.z) / 2, nom: "Porte " + a.nom + " / " + bb.nom }; }
    const a = C.mk[l.a], bb = C.mk[l.b]; return { x: (a.x + bb.x) / 2, z: (a.z + bb.z) / 2, nom: "Arrivée" };
  }
  function progression(C, P, b) {
    if (P.statut === "arrive") return 1000 - (P.arriveeT || 0) / 1e4;
    const c = cible(C, P); if (!c) return 0;
    const leg = C.legs[P.i];
    let d;
    if (leg && leg.allure === "pres") d = Math.max(0, (c.x - b.x) * C.u.x + (c.z - b.z) * C.u.z);
    else d = Math.hypot(c.x - b.x, c.z - b.z);
    return P.i - Math.min(0.999, d / (C.o.longueur * 1.3));
  }
  function classement(C) {
    const rang = P => P.statut === "arrive" && !P.dsq ? 0 : P.statut === "course" ? 1 : P.statut === "ELIM" ? 1.5 : 2;
    return C.flotte.slice().sort((a, b) => {
      const ra = rang(a), rb = rang(b);
      if (ra !== rb) return ra - rb;
      if (ra === 0) return a.arriveeT - b.arriveeT;
      if (ra === 1.5) return b.elimOrdre - a.elimOrdre;   // éliminé plus tard = mieux classé
      return (b.progres || 0) - (a.progres || 0);
    });
  }
  // Points (système à minima) : place, ou nombre d'inscrits + 1 pour DNF / DSQ / OCS / UFD / BFD
  function points(C) {
    const n = C.flotte.length, res = {};
    let place = 0;
    for (const P of classement(C)) {
      if (P.statut === "arrive" && !P.dsq) { place++; res[P.id] = { place, pts: place, code: "" }; }
      else if (P.statut === "ELIM") { place++; res[P.id] = { place, pts: place, code: "ELIM" }; }
      else res[P.id] = { place: null, pts: n + 1, code: P.dsq ? (P.codeDSQ || "DSQ") : P.statut === "course" ? (P.ocs ? "OCS" : "DNF") : P.statut };
    }
    return res;
  }

  // Team race : somme des places de chaque équipe (Charles) ; la plus petite gagne.
  // Égalité : gagne l'équipe qui n'a PAS eu la première place (règle de team race, annexe D).
  // equipeDe(id) → "A" | "B" ; pts = points(C) ou, pendant la course, le classement provisoire.
  function scoreEquipes(C, pts, equipeDe) {
    const r = { A: { places: [], total: 0 }, B: { places: [], total: 0 }, gagnant: null };
    let premier = null;
    for (const P of C.flotte) {
      const e = equipeDe(P.id); if (!r[e]) continue;
      const v = pts[P.id] ? pts[P.id].pts : C.flotte.length + 1;
      r[e].places.push(v); r[e].total += v;
      if (v === 1) premier = e;
    }
    r.A.places.sort((a, b) => a - b); r.B.places.sort((a, b) => a - b);
    r.gagnant = r.A.total < r.B.total ? "A" : r.B.total < r.A.total ? "B" : premier ? (premier === "A" ? "B" : "A") : null;
    return r;
  }
  function pointsProvisoires(C) {   // pendant la course : place actuelle de chacun
    const res = {}; classement(C).forEach((P, i) => res[P.id] = { pts: i + 1 }); return res;
  }

  // Course de zod (Charles 21/12) : le parcours de la régate devient un circuit de points de passage
  // (ligne de départ, chaque bouée, chaque porte, ligne d'arrivée), rayon = demi-ligne ou demi-porte + marge.
  function circuitZod(C) {
    const Z = ILCA.courseZod || { rayonBouee: 30, marge: 12 }, mk = C.mk, out = [];
    const milieu = (a, b, k) => { const A = mk[a], B = mk[b]; if (!A || !B) return null; return { x: (A.x + B.x) / 2, z: (A.z + B.z) / 2, r: Math.hypot(A.x - B.x, A.z - B.z) / 2 + Z.marge, k }; };
    for (const L of C.legs || []) {
      let q = null;
      if (L.type === "depart") q = milieu("C", "V", "depart");
      else if (L.type === "bouee" && mk[L.m]) q = { x: mk[L.m].x, z: mk[L.m].z, r: Z.rayonBouee, k: L.m };
      else if (L.type === "porte") q = milieu(L.a, L.b, L.a + "/" + L.b);
      else if (L.type === "arrivee") q = milieu(L.a, L.b, "arrivee");
      if (q) out.push(q);
    }
    return out;
  }
  ILCA.course = { circuitZod, creer, inscrire, maj, changerParcours, majBateau, cible, legNom, cote, croise, classement, points, mouiller, dansTriangle, scoreEquipes, pointsProvisoires };
})(typeof window !== "undefined" ? window : globalThis);
