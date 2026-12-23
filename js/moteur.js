// =====================================================================
// MOTEUR PARTAGÉ (sans écran) : placement du parcours et des bateaux au départ.
// Utilisé par le serveur multijoueur (serveur/serveur.js) ; le jeu solo a la même logique dans jeu.js.
// =====================================================================
(function (G) {
  const ILCA = G.ILCA;
  const D2R = Math.PI / 180;

  // Options du parcours (à passer telles quelles à ILCA.course.creer, sur le serveur comme chez chaque joueur)
  // Séries très rapides (AC75, AC40, F50) : parcours 2,5 à 3,5 fois plus long (course.js _kL), les marques tombaient dans la côte
  // (Charles 22/12). On cherche, le plus près possible de la zone de départ c0, un centre où le parcours ENTIER (marques et bords
  // entre elles) tient dans l'eau libre ; sinon on garde `centre` et l'appelant raccourcit le parcours.
  function centreLibre(R, c0, centre, o) {
    if (!R || !["AC75", "AC40", "F50"].includes(o.serie)) return centre;
    const V = ILCA.vent, marge = 120, libre = (x, z) => V.estEau(R, x, z) && V.distCote(R, x, z) > marge;
    // la place pour se lancer : les grands foilers attendent loin sous la ligne, il leur faut de l'eau libre derrière et sur les côtés
    const wd = o.ventDir * D2R, ux = Math.sin(wd), uz = -Math.cos(wd), elan = c => { for (const r of [150, 300, 450]) for (const l of [-0.6, 0, 0.6]) if (!libre(c.x - (ux - uz * l) * r, c.z - (uz + ux * l) * r)) return false; return true; };
    const tient = (c, sansElan) => {
      if (!sansElan && !elan(c)) return false;
      const P = Object.values(ILCA.course.creer(Object.assign({}, o, { centre: c })).mk);
      if (!P.every(p => libre(p.x, p.z))) return false;
      for (let i = 0; i < P.length; i++) for (let k = i + 1; k < P.length; k++)
        for (let f = 0.2; f < 0.9; f += 0.2) if (!libre(P[i].x + (P[k].x - P[i].x) * f, P[i].z + (P[k].z - P[i].z) * f)) return false;
      return true;
    };
    if (tient(centre)) return centre;
    for (let r = 150; r <= 9000; r += 150) for (let a = 0; a < 360; a += 10) {
      const c = { x: c0.x + Math.sin(a * D2R) * r, z: c0.z - Math.cos(a * D2R) * r };
      if (libre(c.x, c.z) && tient(c)) return c;
    }
    if (tient(centre, true)) return centre;
    for (let r = 150; r <= 9000; r += 150) for (let a = 0; a < 360; a += 10) {   // pas assez de place nulle part : au moins le parcours dans l'eau
      const c = { x: c0.x + Math.sin(a * D2R) * r, z: c0.z - Math.cos(a * D2R) * r };
      if (libre(c.x, c.z) && tient(c, true)) return c;
    }
    return centre;
  }

  function placerCourse(vent, lieu, cfg, nbBateaux) {
    const wdir = vent.base().dir, R = vent.R, V = ILCA.vent;
    const ok = p => V.estEau(R, p.x, p.z) && V.distCote(R, p.x, p.z) > 60;
    let centre = lieu.depart || { x: 0, z: 0 };
    const CT = ILCA.physique.cote || {}, dVise = CT.distParcours || 520;
    if (R && dVise > 0) {
      const D = V.distCote, ux = Math.sin(wdir * D2R), uz = -Math.cos(wdir * D2R);
      let best = null, bs = 1e9;
      for (let r = 0; r <= 5400; r += 150) for (let a = 0; a < 360; a += r ? 15 : 360) {
        const c = { x: centre.x + Math.sin(a * D2R) * r, z: centre.z - Math.cos(a * D2R) * r };
        if (!V.estEau(R, c.x, c.z)) continue;
        const dc = D(R, c.x, c.z), e = 60;
        const gx = D(R, c.x + e, c.z) - D(R, c.x - e, c.z), gz = D(R, c.x, c.z + e) - D(R, c.x, c.z - e), gl = Math.hypot(gx, gz) || 1;
        const sc = Math.abs(dc - dVise) + Math.abs((gx * ux + gz * uz) / gl) * 250 + r * 0.05;
        if (sc < bs) { bs = sc; best = c; }
      }
      if (best) centre = best;
    }
    let L = +cfg.longueur || 250, o = null;
    centre = centreLibre(R, lieu.depart || { x: 0, z: 0 }, centre, { type: cfg.parcours || "trapeze", tours: +cfg.tours || 1, longueur: L, procedure: +cfg.procedure || 3,
      pavillon: cfg.pavillon || "P", ventDir: wdir, nbBateaux, serie: cfg.serie || "ILCA 6" });
    const BL = ILCA.physique.biaisLigne || [0, 0], rb = vent.r || Math.random, biais = (rb() < 0.5 ? -1 : 1) * (BL[0] + rb() * (BL[1] - BL[0]));
    for (let k = 0; k < 14; k++) {
      o = { type: cfg.parcours || "trapeze", tours: +cfg.tours || 1, longueur: L, procedure: +cfg.procedure || 3, pavillon: cfg.pavillon || "P",
        ventDir: wdir, centre, limite: ILCA.physique.limiteArrivee || 120, nbBateaux, serie: cfg.serie || "ILCA 6", O: "auto", biais: +biais.toFixed(1) };
      const C = ILCA.course.creer(Object.assign({}, o));
      if (Object.values(C.mk).every(ok)) break;
      L = Math.max(200, L * 0.85);
    }
    o.longueurReelle = Math.round(L);
    return o;
  }

  // Places au départ : le long du bateau comité puis en éventail sous la ligne (i = rang du bateau)
  function placeDepart(C, i, estEau) {
    const u = C.nL || C.u, p = C.pl || C.p, mc = C.mk.C;   // derrière la ligne et le long de la ligne (slalom : ligne tournée)
    const rang = Math.floor(i / 5), col = i % 5;
    let x = mc.x - u.x * (11 + rang * 9) - p.x * (7 + col * 9), z = mc.z - u.z * (11 + rang * 9) - p.z * (7 + col * 9);
    if (estEau && !estEau(x, z)) { const M = { x: (C.mk.C.x + C.mk.V.x) / 2, z: (C.mk.C.z + C.mk.V.z) / 2 }; x = M.x - u.x * (40 + rang * 9) + p.x * (col - 2) * 9; z = M.z - u.z * (40 + rang * 9) + p.z * (col - 2) * 9; }
    if (C.o.type === "slalom") return { x, z, cap: Math.atan2(u.x, -u.z) * 180 / Math.PI };   // slalom : déjà au travers, vers la ligne
    return { x, z, cap: C.o.ventDir - 45 };   // cap en degrés (S.nouveauBateau), tribord amures au près
  }

  ILCA.moteur = { placerCourse, centreLibre, placeDepart };
})(typeof window !== "undefined" ? window : globalThis);
