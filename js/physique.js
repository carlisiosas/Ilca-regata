// =====================================================================
// MOTEUR PHYSIQUE — sans affichage, réutilisable plus tard par le serveur.
// Repère monde : x = est, z = sud (y = haut). Cap 0 = nord, sens horaire.
// Angles au vent signés : positif = vent venant de tribord.
// =====================================================================
(function (G) {
  const ILCA = G.ILCA;
  const D2R = Math.PI / 180, R2D = 180 / Math.PI, KN = 0.514444, g = 9.81;
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const lerp = (a, b, t) => a + (b - a) * t;
  const wrap180 = a => ((a + 180) % 360 + 360) % 360 - 180;

  // =================================================================
  // MER : clapot de vent + houle. Même modèle pour la physique et l'image.
  // =================================================================
  // etat = { vagues: hauteur significative du clapot (m), houle: hauteur (m),
  //          houleLongueur (m), houleDir (deg d'où elle vient), ventDir (deg) }
  function composerMer(etat) {
    const comps = [];
    // Quand la houle est là, c'est elle qui fait la mer : le clapot s'efface en partie
    // (on lit soit l'un soit l'autre, pas un mélange haché des deux).
    const h0 = Math.max(0, etat.vagues || 0), hh = Math.max(0, etat.houle || 0);
    const P = ILCA.physique || {}, r = hh / (hh + h0 + 1e-6), u = clamp((r - 0.25) / 0.25, 0, 1);
    const hs = h0 * (1 - (1 - (P.clapotSousHoule != null ? P.clapotSousHoule : 0.45)) * u * u * (3 - 2 * u));
    if (hs > 0.01) {
      const Lp = 8 + 14 * hs + 2.2 * Math.max(0, hs - 1.6) ** 2;   // longueur du clapot [H] ; grosse mer : elle s'allonge plus vite qu'elle ne monte (grandes pentes, pas des murs)
      // Une vraie mer du vent (Charles 22/12 22h56 : « elles arrivent trop de manière linéaire, une par une ») :
      // des longueurs étalées autour de la longueur principale (elles battent entre elles : séries, accalmies, grosses et petites)
      // et des directions ouvertes de part et d'autre du vent (crêtes courtes qui naissent, se croisent et meurent, au lieu de
      // longues rangées parallèles). Les plus longues restent dans l'axe : on garde les rangées, sans la régularité.
      const def = [[1.34, -7, .30, .4], [1.12, 9, .40, 2.9], [1, -4, .42, 0], [0.89, 15, .36, 4.4], [0.79, -19, .30, 1.2], [0.68, 26, .24, 5.3], [0.59, -31, .20, 3.6], [0.48, 38, .17, 2.2]];
      const norm = Math.sqrt(def.reduce((s, d) => s + d[2] * d[2], 0));
      // grosse mer (v1.91) : des vagues courtes et raides courent sur le dos des longues, c'est sur elles qu'on tape au près
      const gm = clamp((hs - 1) / 0.8, 0, 1), court = [0, 0, 0, 0, 0, 0, [11.5, 0.17], [8, 0.12]];
      def.forEach(([l, da, f, ph], i) => { const c = court[i]; comps.push(Object.assign(onde(c ? lerp(Lp * l, c[0], gm) : Lp * l, etat.ventDir + da, c ? lerp(hs / 2 * f / norm * 1.25, c[1], gm) : hs / 2 * f / norm * 1.25, 0.75, ph), { type: "clapot" })); });
    }
    if ((etat.houle || 0) > 0.01) {   // houle en séries : trois longueurs voisines, un peu ouvertes (une grosse, deux moyennes, un creux…)
      const Lh = etat.houleLongueur || 60, dh = etat.houleDir != null ? etat.houleDir : etat.ventDir + 20, dH = [[1, 0, .58, .3], [0.86, 6, .52, 2.1], [1.17, -7, .42, 4.0]];
      const nH = Math.sqrt(dH.reduce((s, d) => s + d[2] * d[2], 0));
      dH.forEach(([l, da, f, ph]) => comps.push(Object.assign(onde(Lh * l, dh + da, etat.houle / 2 * f / nH, 0.25, ph), { type: "houle" })));
    }
    return comps;
  }
  function onde(L, dirFrom, a, Q, ph0) {
    // l'onde vient de dirFrom et va dans la direction opposée
    const r = dirFrom * D2R, dx = -Math.sin(r), dz = Math.cos(r), k = 2 * Math.PI / L;
    return { dx, dz, k, a, om: Math.sqrt(g * k), Q, ph0, L };
  }
  function hauteurMer(comps, x, z, t) {
    let h = 0;
    for (const c of comps) h += c.a * Math.sin(c.k * (c.dx * x + c.dz * z) - c.om * t + c.ph0);
    return h;
  }
  // hauteur + vitesse orbitale horizontale en surface
  function echantillonMer(comps, x, z, t) {
    let h = 0, ux = 0, uz = 0;
    for (const c of comps) {
      const s = Math.sin(c.k * (c.dx * x + c.dz * z) - c.om * t + c.ph0);
      h += c.a * s; const u = c.a * c.om * s; ux += u * c.dx; uz += u * c.dz;
    }
    return { h, ux, uz };
  }

  // =================================================================
  // Polaire (interpolation bilinéaire)
  // =================================================================
  function polaire(serie, twa, tws) {
    const P = ILCA.polaires[serie];
    twa = Math.min(180, Math.abs(twa));
    const T = P.tws, A = P.twa;
    let i = 0; while (i < T.length - 2 && tws > T[i + 1]) i++;
    const ti = clamp((tws - T[i]) / (T[i + 1] - T[i]), 0, 1);
    let j = 0; while (j < A.length - 2 && twa > A[j + 1]) j++;
    const tj = clamp((twa - A[j]) / (A[j + 1] - A[j]), 0, 1);
    const r = k => lerp(P.v[k][j], P.v[k][j + 1], tj);
    let v = lerp(r(i), r(i + 1), ti);
    if (tws < T[0]) v *= tws / T[0];
    return v;
  }

  // =================================================================
  // VOILE en trois bandes (bas, milieu, haut) : creux, vrillage, incidence
  // R = { ecoute, cunningham, bordure, halebas } (0..1)
  // =================================================================
  const BANDES = [
    { w: .45, h: 1.35, da: -2, fs: .93, tw: .15 },
    { w: .35, h: 2.50, da: 0, fs: 1.0, tw: .55 },
    { w: .20, h: 3.75, da: 4, fs: 1.07, tw: .95 }
  ];
  function formeVoile(R) {
    const depth = 0.115 - 0.035 * R.bordure - 0.013 * R.cunningham - 0.012 * R.halebas * (0.4 + 0.6 * R.ecoute);
    const twist = 3 + 24 * Math.pow(1 - R.ecoute, 0.8) * (1 - 0.6 * R.halebas) + 10 * R.cunningham * R.cunningham;
    const draft = 0.48 - 0.1 * R.cunningham;  // position du creux (fraction de corde)
    return { depth, twist, draft };
  }
  function voile(awaS, bome, R) {
    const P = ILCA.physique, F = formeVoile(R);
    const CLmax = 1.32 * Math.pow(F.depth / 0.095, 0.55);
    const aOpt = P.incidenceOptimale + 50 * (F.depth - 0.095);
    const aLuff = Math.max(2.5, 4 + 50 * (F.depth - 0.065) - 2 * R.cunningham);
    const A0 = -7 - 40 * (F.depth - 0.06);
    let dr = 0, hf = 0, mom = 0, inc = 0;
    for (const B of BANDES) {
      const aw = awaS + B.da, a = aw - (bome + F.twist * B.tw);
      let CL;
      // bord d'attaque qui faseye : la chute creuse porte encore un peu jusqu'à a0 (bulle au guindant)
      if (a <= A0) CL = 0;
      else if (a < aLuff) CL = 0.2 * CLmax * Math.pow((a - A0) / (aLuff - A0), 1.3);
      else if (a < aOpt) CL = CLmax * (0.2 + 0.8 * Math.sin((a - aLuff) / (aOpt - aLuff) * Math.PI / 2));
      else if (a < 90) CL = CLmax * Math.cos((a - aOpt) / (90 - aOpt) * Math.PI / 2);
      else CL = 0;
      const s = Math.sin(clamp(a, 0, 180) * D2R);
      const CD = 0.035 + P.traineeCreux * F.depth * F.depth + 0.045 * CL * CL + 0.45 * F.depth * Math.max(0, 1 - CL / CLmax) + 0.35 * s * s + 0.08 * clamp(1 - a / aLuff, 0, 3);
      const b = aw * D2R, q = B.fs * B.fs * B.w;
      const d = CL * Math.sin(b) - CD * Math.cos(b), h = CL * Math.cos(b) + CD * Math.sin(b);
      dr += q * d; hf += q * h; mom += q * h * B.h;
      if (B.tw === .55) inc = a;
    }
    return { avance: dr, gite: hf, hce: hf > 0.01 ? mom / hf : 2.3, incidence: inc, forme: F };
  }

  function effGite(th) {
    const P = ILCA.physique;
    const d = Math.max(0, Math.abs(th * R2D) - P.giteSansPerte);
    return Math.max(0.15, 1 - P.perteGite * (d / 30) ** 2);
  }
  function giteStable(M, Mmax) {
    const P = ILCA.physique; let th = 0;
    for (let k = 0; k < 10; k++) { const c = Math.cos(th); th = 0.5 * th + 0.5 * Math.max(0, (M * c * c - Mmax * c) / P.raideurCoque); }
    return th;
  }
  // course d'écoute → angle de bôme : plus fin près de l'axe (on règle au cm au près), plus large au portant
  const bomeDe = (ecoute, awaS) => { const P = ILCA.physique; return Math.min(P.bomeMin + Math.pow(1 - ecoute, P.progressiviteEcoute) * (P.bomeMax - P.bomeMin), awaS); };

  // Meilleure puissance possible avec la forme de voile actuelle (marin de référence, rappel complet,
  // écoute idéale). Sert à normaliser : écoute parfaite = polaire. La forme de voile (cunningham,
  // bordure, hale-bas) est jugée à part par le guide de réglage (data/physique.js).
  // écoute selon l'allure : interpolation dans la table [[TWA, écoute 0-1], ...]
  function ecouteAllure(twa) {
    const T = ILCA.physique.ecouteAllure; twa = clamp(twa, 0, 180);
    for (let i = 1; i < T.length; i++) if (twa <= T[i][0]) return lerp(T[i - 1][1], T[i][1], (twa - T[i - 1][0]) / (T[i][0] - T[i - 1][0]));
    return T[T.length - 1][1];
  }
  function meilleurePuissance(serie, awaS, aws, Rf, MrefIn, sortie) {
    const P = ILCA.physique, Pol = ILCA.polaires[serie];
    const q = 0.5 * 1.225 * aws * aws, Mref = MrefIn || Pol.marinRef * g * P.brasRappelMax;
    const R = { ecoute: 0, cunningham: Rf.cunningham, bordure: Rf.bordure, halebas: Rf.halebas };
    const ev = e => {
      R.ecoute = e; const f = voile(awaS, bomeDe(e, awaS), R);
      const th = giteStable(Math.max(0, f.gite) * q * Pol.voile * f.hce, Mref);
      return f.avance * effGite(th) * Math.cos(th) ** 2;
    };
    let best = 1e-6, be = 1;
    for (let k = 0; k <= 20; k++) { const d = ev(k / 20); if (d > best) { best = d; be = k / 20; } }
    let be2 = be;
    for (let k = -4; k <= 4; k++) { const e = clamp(be + k * 0.0125, 0, 1), d = ev(e); if (d > best) { best = d; be2 = e; } }
    if (sortie) sortie.ecoute = be2;
    return best;
  }

  // Guide de réglage : réglage idéal interpolé selon la force du vent et l'allure.
  function ligneGuide(tab, tws) {
    const ks = Object.keys(tab).map(Number).sort((a, b) => a - b);
    if (tws <= ks[0]) return tab[ks[0]];
    for (let i = 0; i < ks.length - 1; i++) if (tws <= ks[i + 1]) {
      const u = (tws - ks[i]) / (ks[i + 1] - ks[i]);
      return tab[ks[i]].map((v, j) => lerp(v, tab[ks[i + 1]][j], u));
    }
    return tab[ks[ks.length - 1]];
  }
  function guideReglage(tws, twa) {
    const G = ILCA.physique.guideReglage, a = Math.abs(twa);
    const pr = ligneGuide(G.pres, tws), tr = ligneGuide(G.travers, tws), po = ligneGuide(G.portant, tws);
    let v;
    if (a <= 50) v = pr;
    else if (a <= 90) v = pr.map((x, j) => lerp(x, tr[j], (a - 50) / 40));
    else if (a <= 140) v = tr.map((x, j) => lerp(x, po[j], (a - 90) / 50));
    else v = po;
    return { cunningham: v[0], bordure: v[1], halebas: v[2] };
  }
  function qualiteReglage(Rg, tws, twa) {
    const P = ILCA.physique, G = guideReglage(tws, twa), L = P.perteReglage;
    const k = 1 + P.perteReglageBrise * clamp((tws - 12) / 13, 0, 1);
    let f = 1; const pertes = {};
    for (const n of ["cunningham", "bordure", "halebas"]) {
      const p = L[n] * k * Math.pow(Math.abs(Rg[n] - G[n]), 1.5);
      pertes[n] = p; f *= 1 - p;
    }
    return { f, pertes, ideal: G };
  }

  // =================================================================
  // État du bateau
  // =================================================================
  function nouveauBateau(o) {
    o = o || {};
    return {
      serie: o.serie || "ILCA 6", planche: !!((ILCA.polaires[o.serie || "ILCA 6"] || {}).planche), foil: !!((ILCA.polaires[o.serie || "ILCA 6"] || {}).foil),
      x: o.x || 0, z: o.z || 0, cap: (o.cap != null ? o.cap : -43) * D2R,
      v: o.v != null ? o.v : 2.3,    // vitesse surface (dans l'eau), m/s
      vx: 0, vz: 0, sog: 0, omega: 0,
      th: 0, thd: 0,                 // gîte (rad), positive = sous le vent
      coteBome: -1, bome: 8, bomeVis: -8,
      ecoute: 0.95, barre: 0, rappelMax: 0.8, bras: 0.6, energie: 1,
      reg: { cunningham: 0.25, bordure: 0.4, halebas: 0.6, derive: 1, position: 0.2 },
      chavire: 0, redresse: 0,
      pente: 0, penteLat: 0, choc: 0, yMer: 0, surf: 0, btl: 0, roulis: 0,
      t: 0, nCalc: 0, meilleure: 1, evts: [],
      TWA: 0, AWA: 0, AWS: 0, TWS: 0, incidence: 0, puissance: 1, vPol: 0, derive: 0, forme: null
    };
  }

  // ---------- iQFoil (Charles) ----------
  // B.volOn : la planche vole (ou décolle) ; B.vol 0..1 : part du vol (vitesse entre polaire posée et polaire en vol) ;
  // B.envol 0..1 : jauge d'envol (pompage, ou tout seul dans la brise). Hauteur de vol automatique.
  // virement / empannage en vol d'un bateau lourd (AC) : il perd une part de sa vitesse et doit relancer
  const perteLourd = B => { const L = (ILCA.physique.lourd || {})[B.serie]; if (L && L.perteVirement && B.volOn) B.v *= 1 - L.perteVirement; };
  const reglFoil = B => (ILCA.foils && ILCA.foils[B.serie]) || ILCA.iqfoil;   // réglages de vol de la série (iQFoil, Formula Kite)
  function polaireFoil(B, TWA, tws, dt, inp) {
    const Q = reglFoil(B), a = Math.abs(TWA), KNv = B.v / KN;
    const vF = polaire(B.serie, TWA, tws), vD = polaire(B.serie + "-dep", TWA, tws);
    const peut = !B.chavire && tws >= Q.ventMin && a >= (Q.twaMin || 45) && a <= (Q.twaMax || 168);
    if (!B.volOn) {
      if (peut && tws >= Q.decollageAuto && a >= (Q.twaDecMin || 50) && a <= (Q.twaDecMax || 160) && KNv > vD * 0.75) B.envol = (B.envol || 0) + dt / Q.envolAuto;
      B.envol = Math.max(0, (B.envol || 0) - Q.envolBaisse * dt * (tws >= Q.decollageAuto ? 0 : 1));
      if (peut && B.envol >= 1) { B.volOn = true; B.envol = 0; B.evts.push("decollage"); }
    } else {
      // le foil décroche si on ralentit trop (trop près du vent, Choquer) ou si on sort de la plage de vol
      // AC75 / AC40 : ils traversent le vent en vol tant que la vitesse tient (virement sur les foils)
      // Tous les foils (Charles 21/12 : « ils ne sont pas censés arrêter de foiler à 30 nœuds ») : ils passent le vent arrière
      // en vol pendant l'empannage tant que la vitesse tient (avant : retombée systématique dès TWA > twaMax)
      const glisse = !B.chavire && tws >= Q.ventMin && KNv > Q.decroche && ((Q.virementVol && a < (Q.twaMin || 45)) || a > (Q.twaMax || 168));
      if (!peut && !glisse) B.volOn = false;
      else if (B.vol >= 1 && (B.tVol = (B.tVol || 0) + dt) > 3 && KNv < Math.min(Q.decroche, 0.6 * vF)) { B.tDecroche = (B.tDecroche || 0) + dt; if (B.tDecroche > 0.8) B.volOn = false; }
      else B.tDecroche = 0;
      if (B.vol < 1) B.tVol = 0;
      if (!B.volOn) { B.evts.push("amerrissage"); B.envol = 0; }
      // catapulte au portant dans la brise
      if (B.volOn && B.vol > 0.95 && tws > Q.catapulteVent && a > 140 && Math.random() < dt * Q.catapulteTaux * Math.min(1.5, (tws - Q.catapulteVent) / 5)) chutePlanche(B, "catapulte");
    }
    B.vol = clamp((B.vol || 0) + (B.volOn ? dt / Q.montee : -dt / Q.descente), 0, 1);
    return lerp(vD, vF, B.vol * B.vol * (3 - 2 * B.vol));
  }
  function empannagePlanche(B, tws, inp) {
    const Q = reglFoil(B);
    if (!B.volOn) return;
    const chrono = !!inp.manoeuvre;
    if (tws >= 16 && Math.random() < Q.chuteEmpannage * (chrono ? 1 : 2)) { chutePlanche(B, "empannage"); return; }
    // reste en vol si assez de vent et de vitesse (le bouton Empanner n'est plus obligatoire ; sans lui, le risque de chute est doublé)
    if (tws < Q.empannageVolMin || B.v / KN < Q.decroche) { B.volOn = false; B.evts.push("amerrissage"); }
  }
  function chutePlanche(B, pourquoi) {
    if (B.chavire) return;
    B.chavire = B.coteBome || 1; B.tChute = 0; B.volOn = false; B.envol = 0; B.pourquoiChute = pourquoi;
    B.evts.push("chavirage"); if (pourquoi === "catapulte") B.evts.push("catapulte");
  }
  // Charles (21/12) : en vol, la planche / le cata suit parfaitement la surface (monte et descend avec chaque vague).
  // Charles (23/12) : l'aile du foil ne sort jamais de l'eau, le vol baisse juste ce qu'il faut derrière la crête. Seule exception, réglée par
  // sortieVague : l'iQFoil au près, quand il décolle d'une très grosse vague (là, l'aile sort, elle décroche et on tombe).
  // B.yVol = hauteur de l'eau suivie par le vol (réponse suiviVague s) ; profondeur de l'aile = eau à l'aile - (yVol + hauteurVol - mat).
  function suiviVagueFoil(B, mer, t, dt, fx, fz) {
    const Q = reglFoil(B);
    const za = Q.aileAvant || 0.5, hA = hauteurMer(mer, B.x + fx * za, B.z + fz * za, t);
    const hC = 0.5 * (hauteurMer(mer, B.x, B.z, t) + hA);   // le vol se règle sur l'eau entre le mât et l'aile
    if (B.yVol == null || !B.volOn) { B.yVol = hC; B.tSortie = 0; B.profAile = Q.mat - (Q.hauteurVol || 0.7) * (B.vol || 0); return; }
    B.yVol += (hC - B.yVol) * Math.min(1, dt / (Q.suiviVague || 0.06));
    B.profAile = hA - (B.yVol + (Q.hauteurVol || 0.7) * (B.vol || 0) - (Q.mat || 1.15));
    B.crete = Math.max(hC, (B.crete || 0) - dt * 0.7);   // hauteur de la dernière crête passée (m au-dessus du niveau moyen)
    const V = Q.sortieVague, marge = Q.margeAile || 0.04, peutSortir = !!V && Math.abs(B.TWA || 0) < V.twaMax && B.crete > V.crete;
    if (!peutSortir && B.profAile < marge) { B.yVol -= marge - B.profAile; B.profAile = marge; }
    if (peutSortir && B.vol > 0.9 && B.profAile < (V.marge || marge)) {
      B.tSortie = (B.tSortie || 0) + dt;
      if (B.tSortie > (V.duree || Q.sortieMax || 0.12)) chutePlanche(B, "ventilation");
    } else B.tSortie = 0;
  }
  function majChutePlanche(B, dt) {
    B.thd = 0;
    if (!B.chavire) { B.th = 0; return; }
    B.tChute = (B.tChute || 0) + dt; B.th = B.chavire * 1.3 * Math.min(1, B.tChute * 3);
    B.v *= Math.exp(-dt * 2.5); B.omega = 0;
    if (B.tChute >= reglFoil(B).chute) { B.chavire = 0; B.th = 0; B.vol = 0; B.v = Math.max(B.v, 0.4); B.tRedresse = B.t; B.redresse = 0; B.evts.push("redresse"); }
  }

  // ---------- SURF (v1.82) ----------
  // La même règle pour tous : une vague pousse le bateau tant qu'il est sur sa face avant (l'arrière plus haut que l'étrave).
  //  1) tout seul : la vitesse monte un peu à chaque descente (B.surf, « passif ») ;
  //  2) bouton Surf au moment où l'arrière se soulève : la vague emporte le bateau (B.surfRide). La poussée tient tant qu'il reste sur la
  //     face : en gardant le bon cap il y reste longtemps, s'il la quitte (il la dépasse, ou elle passe dessous) la poussée retombe ;
  //  3) enchaîner les vagues bien placées = combo (x2, x3…), chaque combo ajoute de la vitesse.
  // Les bateaux à foils vont plus vite que les petites vagues : ils ne sentent que celles qui passent assez lentement sous eux
  // (longues, ou prises en biais). Réglages : ILCA.physique.surfV2.
  // B.surfInvite 0..1 : c'est le moment ; B.surfJauge 0..1 : la prochaine vague arrive (l'anneau du bouton se remplit).
  function surfer(B, dt, inp, mer, TWA, fx, fz, Pol, tws) {
    const V = ILCA.physique.surfV2, foil = !!Pol.foil && (B.vol || 0) > 0.5, G = foil ? V.foil : V.coque, a = Math.abs(TWA);
    const port = a > V.twaMin && !B.chavire, ryM = foil && (V.rythme || {})[B.serie] || G.rythmeMax;
    // pente des vagues sous le bateau le long du cap ; les vagues qui défilent trop vite sous la coque ne comptent pas
    let pe = 0, ha = 0, env2 = 0, enc = 0, som = 0;
    if (port) for (const c of mer) {
      const co = c.dx * fx + c.dz * fz; if (c.L < V.longueurMin || co < 0.15) continue;
      const we = c.om - c.k * B.v * co, w = clamp((ryM - Math.abs(we)) / (ryM * 0.4), 0, 1); if (w <= 0) continue;
      const ph = c.k * (c.dx * B.x + c.dz * B.z) - c.om * B.t + c.ph0, p = w * c.a * c.k * co;
      pe += p * Math.cos(ph); ha += p * Math.sin(ph); env2 += p * p; enc += p * p * we; som += p * p;
    }
    // pente de référence : celle des vagues sensibles en ce moment (un groupe de grosses vagues passe au-dessus de 1)
    const ref = Math.max(Math.sqrt(env2) * 0.9, 1e-4), force = port ? clamp((ref - V.penteMin) / (V.pentePleine - V.penteMin), 0, 1) : 0, vagues = port && ref > V.penteMin;
    const xV = clamp(pe / ref, -1.6, 1.6), face = clamp(-xV, 0, 1);
    B.surfX = B.surfX == null ? xV : B.surfX + (xV - B.surfX) * Math.min(1, dt / 0.08);
    // 1) poussée toute seule sur la face avant
    const nat = vagues ? face * clamp((a - V.twaMin) / 15, 0, 1) : 0, surf0 = B.surf || 0;
    B.surf = clamp(surf0 + clamp((B.surfRide ? 1 : nat > 0.35 ? nat : 0) - surf0, -dt / V.retombe, dt / V.monte), 0, 1);
    if (surf0 < 0.6 && B.surf >= 0.6) { B.evts.push("surf"); B.nSurf = (B.nSurf || 0) + 1; }
    // 2) le bon moment : l'arrière se soulève (début de la face). Une vague = un coup.
    const inv = vagues ? clamp(1 - Math.abs(xV - V.ideal) / V.tolerance, 0, 1) : 0;
    if (B.surfArme == null) B.surfArme = true;
    if (!B.surfArme) { if (xV > V.rearme || !vagues) B.surfVu = true; if (B.surfVu && B.t - (B.tSurfCoup || -9) > G.intervalle) { B.surfArme = true; B.surfVu = false; } }
    B.surfInvite = B.surfArme ? inv : 0;
    B.invRec = Math.max(B.surfInvite, (B.invRec || 0) - dt / V.grace);   // un appui juste après la fenêtre compte encore (temps de réaction)
    // l'anneau du bouton : où en est la vague (0 = elle vient de passer, 1 = maintenant). Selon qu'elle nous rattrape ou qu'on la rattrape.
    if (vagues) { const phi = Math.atan2(ha, pe), sens = enc >= 0 ? 1 : -1, but = -sens * 2.0944; let reste = (phi - but) * sens; reste -= 2 * Math.PI * Math.floor(reste / (2 * Math.PI));
      B.surfJauge = B.surfInvite > 0.5 ? 1 : B.surfArme ? 1 - reste / (2 * Math.PI) : 0; } else B.surfJauge = 0;
    if (B.t - (B.tSurfCoup || -9) > V.comboDelai) B.surfCombo = 0;
    if (inp.surfer && port && !B.manEnCours && B.surfArme) {
      const q = vagues ? Math.max(inv, B.invRec || 0) : V.sansVague, moment = !vagues ? "plat" : q >= V.parfait ? "parfait" : xV > V.ideal ? "tot" : "tard";
      B.surfCombo = moment === "parfait" ? Math.min(V.comboMax, (B.surfCombo || 0) + 1) : 0;
      B.surfArme = false; B.surfVu = false; B.invRec = 0; B.tSurfCoup = B.t; B.tPompe = B.t; B.surfQ = q; B.surfMoment = moment; B.surfAvance = 1;
      const gain = ((G.gainMin + (G.gain - G.gainMin) * q) * (0.65 + 0.35 * force) + G.combo * Math.max(0, B.surfCombo - 1)) * ((V.serie || {})[B.serie] || 1);
      B.surfRide = { t: 0, k: gain, tenu: G.tenue[0] + (G.tenue[1] - G.tenue[0]) * q, hors: 0 };   // tenu : s garanties, même si la vague file dessous
      B.surfK = Math.max(B.surfK || 0, gain * 0.6);
      B.v = Math.min(B.v + V.impulsion * (0.25 + 0.75 * q) * (foil ? 1.6 : 1), (B.vCible || B.v) * (1 + gain));
      if (Pol.foil && !B.volOn) B.envol = (B.envol || 0) + reglFoil(B).envolParPompe * 1.2;   // posé : la vague aide aussi à décoller
      B.energie = Math.max(0, B.energie - (ILCA.physique.pompageEffort || 0) * 0.5);
      B.evts.push("surfCoup");
    }
    // 3) la vague porte : pleine poussée sur la face (et pendant le temps garanti), puis elle retombe
    const Rd = B.surfRide; let cible = 0;
    if (Rd) {
      Rd.t += dt; Rd.hors = xV > 0.05 ? Rd.hors + dt : 0;
      cible = Rd.k * (Rd.t < Rd.tenu ? 1 : 0.55 + 0.45 * face);
      if (B.chavire || !port || Rd.t > V.dureeMax || (Rd.t > Rd.tenu && Rd.hors > 0.25)) B.surfRide = null;
    }
    B.surfK = (B.surfK || 0) + clamp(cible - (B.surfK || 0), -dt * G.gain / V.chute, dt * G.gain / 0.4);
    B.surfPousse = Math.max(0, B.surfK) + G.passif * force * nat * (Rd ? 0.4 : 1);
  }


  // ---------- LA COQUE DANS LES VAGUES (v1.91, Charles 23/12 12h59) ----------
  // « Il rebondit comme un ballon » : la coque ne colle plus à l'eau. C'est une masse portée par l'eau en trois points (étrave, milieu,
  // arrière) : l'eau pousse tant qu'elle est enfoncée, plus du tout quand la coque en sort, et la pesanteur fait le reste. L'étrave part donc
  // un peu dans le vide à la crête, retombe et TAPE. H = { y, vy, tg, tgd } : hauteur (m), assiette (rad, + = étrave haute) et leurs vitesses.
  // Rend la force du coup d'étrave (0 = rien, 1 = très fort). Réglages : ILCA.physique.coque.
  function coqueDans(H, G, dt, hAv, hMi, hAr) {
    if (H.y == null || !isFinite(H.y)) { H.y = (hAv + hAr) / 2; H.vy = 0; H.tg = Math.atan2(hAv - hAr, 2 * G.bras); H.tgd = 0; H.av = hAv; H.mi = hMi; H.ar = hAr; H.vol = 0; }
    const T0 = G.enfonce, z = G.bras, W = G.repart, r2 = 2 * W * z * z * G.inertie;
    let coup = 0, somme = 0, couple = 0, mouille = 0;
    const pt = (h, h0, zz, w, etrave) => {
      const yi = H.y + zz * H.tg, vi = H.vy + zz * H.tgd, vh = clamp((h - h0) / dt, -6, 6), im = T0 + h - yi;
      if (im <= 0) { if (etrave) H.vol += dt; const c = w * G.colle * g * Math.max(-2, im / T0); somme += c; couple += c * zz; return; }   // quille, dérive, plan porteur : ils retiennent les gros bateaux
      const e = Math.min(im, 3.2 * T0), rel = vi - vh;                 // rel < 0 : la coque s'enfonce
      const f = g * e / T0 - (rel < 0 ? G.amortiBas : G.amortiHaut) * rel * Math.min(1, e / T0);
      somme += w * Math.max(0, f); couple += w * Math.max(0, f) * zz; mouille += w;
      if (etrave) { if (H.vol > 0.05 || im < 0.8 * T0) H.haut = 1; if (H.haut && im > 1.1 * T0 && rel < 0) { coup = clamp((-rel - G.coupMin) / (G.coupPlein - G.coupMin), 0, 1); H.haut = 0; } H.vol = 0; }
    };
    pt(hAv, H.av, z, W, true); pt(hMi, H.mi, 0, 1 - 2 * W, false); pt(hAr, H.ar, -z, W, false);
    H.av = hAv; H.mi = hMi; H.ar = hAr;
    const ma = 1 + (G.entraine - 1) * mouille;                          // l'eau entraînée alourdit la coque quand elle est dedans
    H.vy += (somme - g) / ma * dt; H.tgd += couple / r2 / ma * dt;
    H.y += H.vy * dt; H.tg = clamp(H.tg + H.tgd * dt, -0.6, 0.6);
    H.n = (H.n || 0) + 1;
    return coup;
  }
  const reglCoque = serie => { const C = ILCA.physique.coque; return C._ && C._[serie] || ((C._ = C._ || {})[serie] = Object.assign({}, C.defaut, C.serie[serie] || {})); };
  // Même calcul pour un bateau dont on ne simule pas la physique ici (adversaire en ligne, ralenti) : appelé par l'affichage.
  function coqueSeule(H, serie, dt, x, z, cap, t, mer) {
    const G = reglCoque(serie), fx = Math.sin(cap) * G.bras, fz = -Math.cos(cap) * G.bras, n = Math.max(1, Math.ceil(dt / 0.02));
    const a = hauteurMer(mer, x + fx, z + fz, t), m = hauteurMer(mer, x, z, t), r = hauteurMer(mer, x - fx, z - fz, t), a0 = H.av, m0 = H.mi, r0 = H.ar;
    let c = 0;
    if (a0 == null || Math.abs(a - a0) + Math.abs(r - r0) > 3) { H.y = null; coqueDans(H, G, dt / n, a, m, r); return 0; }
    for (let i = 1; i <= n; i++) { const u = i / n; c = Math.max(c, coqueDans(H, G, dt / n, a0 + (a - a0) * u, m0 + (m - m0) * u, r0 + (r - r0) * u)); }
    return c;
  }

  // ---------- JOUER AVEC LES VAGUES À LA BARRE (v1.91, Charles 23/12 13h04) ----------
  // Au près comme au portant : on LOFE un peu en montant la vague, on ABAT dès la crête pour redescendre dedans. Bien fait, le bateau tape
  // moins et va plus vite que droit (ou au VMG automatique) ; à contretemps il perd un peu. Sans vagues : aucun effet.
  // B.jeu -1..1 = qualité des dernières secondes ; B.jeuX = place sur la vague (> 0 on monte, < 0 on descend) ; B.jeuForce 0..1 = taille des vagues.
  function jouerVagues(B, dt, inp, mer, TWA, fx, fz) {
    const V = ILCA.physique.barreVagues;
    if (inp.adresse != null || (B.vol || 0) > 0.5 || B.chavire) {        // bots : une qualité moyenne selon leur niveau ; en vol : rien
      B.jeuForce = B.chavire || (B.vol || 0) > 0.5 ? 0 : clamp(((B.penteEnv || 0) - V.penteMin) / (V.pentePleine - V.penteMin), 0, 1); B.jeu = inp.adresse || 0; B.jeuQ = 0; return;
    }
    let pe = 0, pr = 0, e2 = 0, sw = 0;                                  // pe : pente le long de la route ; pr : la même, un quart de vague plus tôt
    for (const c of mer) {
      const co = c.dx * fx + c.dz * fz, w0 = c.om - c.k * B.v * co, we = Math.abs(w0), w = clamp((V.rythmeMax - we) / 1.2, 0, 1); if (w <= 0) continue;   // les vaguelettes trop rapides ne se jouent pas
      const p = w * c.a * c.k * co, ph = c.k * (c.dx * B.x + c.dz * B.z) - c.om * B.t + c.ph0;
      pe += p * Math.cos(ph); pr -= (w0 < 0 ? -p : p) * Math.sin(ph); e2 += p * p; sw += p * p * we;
    }
    const ref = Math.max(Math.sqrt(e2) * 0.9, 1e-4), x = clamp(pe / ref, -1.4, 1.4), xr = clamp(pr / ref, -1.4, 1.4), per = 6.283 / Math.max(0.5, sw / Math.max(e2, 1e-9)), a = Math.abs(TWA);
    B.jeuForce = clamp((ref - V.penteMin) / (V.pentePleine - V.penteMin), 0, 1); B.jeuX = x; B.jeuPer = per;
    if (B.jeuRef == null || B.manEnCours || Math.abs(a - B.jeuRef) > 25) { B.jeuRef = a; B.jeuA = B.jeuB = 0; B.jeu = (B.jeu || 0) * Math.max(0, 1 - dt); return; }
    B.jeuRef += (a - B.jeuRef) * Math.min(1, dt / clamp(1.6 * per, 4, 13));                  // la route moyenne : on juge les écarts autour d'elle
    // Le rythme compte plus que l'instant exact : on mesure de combien la barre suit la vague, et avec quel retard (le pouce puis le bateau
    // mettent du temps à répondre). Dans la fenêtre de retard : plein effet ; à contretemps : on perd.
    const d = clamp((a - B.jeuRef) / (V.ecart * clamp(per / V.perPleine, 0.4, 1)), -1.5, 1.5), kT = Math.min(1, dt / clamp(1.2 * per, 2.2, 6));
    B.jeuA = (B.jeuA || 0) + (-x * d - (B.jeuA || 0)) * kT; B.jeuB = (B.jeuB || 0) + (-xr * d - (B.jeuB || 0)) * kT;
    const A = Math.hypot(B.jeuA, B.jeuB), re = wrap180(Math.atan2(B.jeuB, B.jeuA) * R2D - V.retard), hors = Math.max(0, Math.abs(re) - V.fenetre);
    const q = Math.min(1, Math.max(0, A - 0.06) * 2.4) * clamp(1 - hors / 45, -1, 1);
    B.jeu = clamp((B.jeu || 0) + (q - (B.jeu || 0)) * Math.min(1, dt / 0.5), -1, 1); B.jeuQ = q;
    // une vague entière bien passée : petit message (jeu.js)
    const m = x > 0.25; if (m && B.jeuMonte === false) { const q = B.jeuSom / Math.max(0.4, B.jeuT); if (B.jeuForce > 0.25 && B.jeuT > 1) B.evts.push(q > V.bien ? "vagueBien" : q < -V.bien ? "vagueMal" : "vague"); B.jeuSom = 0; B.jeuT = 0; }
    if (m) B.jeuMonte = true; else if (x < -0.25) B.jeuMonte = false;
    B.jeuSom = (B.jeuSom || 0) + B.jeuQ * dt; B.jeuT = (B.jeuT || 0) + dt;
  }

  // inp = { ecoute: -1|0|1 }   vent = { dir, force }   mer = liste d'ondes   marin = { poids }
  function pas(B, dt, inp, vent, mer, marin) {
    const P = ILCA.physique, Pol = ILCA.polaires[B.serie], Rg = B.reg;
    B.t += dt;
    const W = Pol.equipage ? Pol.equipage.poids * Pol.equipage.bras : marin.poids;   // bateau à deux : poids de l'équipage × bras de levier (trapèze)
    const fx = Math.sin(B.cap), fz = -Math.cos(B.cap), sx = Math.cos(B.cap), sz = Math.sin(B.cap);

    // --- mer sous le bateau ---
    const t = B.t;
    const c0 = echantillonMer(mer, B.x, B.z, t);
    const hb = hauteurMer(mer, B.x + fx * 1.6, B.z + fz * 1.6, t), hs = hauteurMer(mer, B.x - fx * 1.6, B.z - fz * 1.6, t);
    const hSt = hauteurMer(mer, B.x + sx * 0.65, B.z + sz * 0.65, t), hPo = hauteurMer(mer, B.x - sx * 0.65, B.z - sz * 0.65, t);
    const penteBrute = Math.atan2(hb - hs, 3.2);
    const pentePrec = B.pente;
    B.pente += (penteBrute - B.pente) * Math.min(1, dt / 0.12);          // réponse de la coque
    const tangage = (B.pente - pentePrec) / dt;                            // rad/s, + = l'étrave monte
    B.penteLat = Math.atan2(hSt - hPo, 1.3);
    B.yMer = c0.h;
    // la coque : masse et inertie, l'étrave saute et tape (en vol, c'est le foil qui porte : suiviVagueFoil)
    const Hc = B.coque || (B.coque = {}), Gc = reglCoque(B.serie), droit = Gc.bras === 1.6;
    const coup = coqueDans(Hc, Gc, dt, droit ? hb : hauteurMer(mer, B.x + fx * Gc.bras, B.z + fz * Gc.bras, t), c0.h, droit ? hs : hauteurMer(mer, B.x - fx * Gc.bras, B.z - fz * Gc.bras, t));
    // --- vent (un peu plus fort en haut de vague) ---
    const twsK = vent.force * (1 + P.ventCreteVague * c0.h);
    const tws = twsK * KN, twd = vent.dir * D2R;
    const wx = -Math.sin(twd) * tws, wz = Math.cos(twd) * tws;

    // --- écoute ---
    // joueur (Charles 22h36) : il choisit son réglage (B.ecouteJoueur) ; la régulation auto, si elle est active,
    // fait les petits ajustements autour : choque dans la risée / quand ça gîte, borde au surf, puis revient au réglage.
    if (inp.joueurEcoute) {
      if (B.ecouteJoueur == null) B.ecouteJoueur = B.ecoute;
      if (inp.ecouteAbs != null) B.ecouteJoueur = clamp(inp.ecouteAbs, 0, 1);
      B.ecouteJoueur = clamp(B.ecouteJoueur + (inp.ecoute || 0) * P.vitesseEcoute * dt, 0, 1);
      let cible = B.ecouteJoueur;
      if (inp.regulation && !B.chavire) {
        const h = B.th * R2D, R0 = P.regulation || {};
        if (h > (R0.giteDebut || 10)) cible -= (R0.choqueParDegre || 0.05) * (h - (R0.giteDebut || 10));
        cible += (R0.bordeSurf || 0.1) * (B.surf || 0) * clamp((Math.abs(B.TWA || 0) - 90) / 30, 0, 1);
        const va = (R0.vitesse || 1.2) * dt;
        B.ecoute = clamp(B.ecoute + clamp(cible - B.ecoute, -va * 1.6, va), 0, 1);
      } else B.ecoute = cible;
    } else B.ecoute = clamp(B.ecoute + (inp.ecoute || 0) * P.vitesseEcoute * dt, 0, 1);
    // écoute assistée : réflexes du marin quand le joueur ne touche pas l'écoute
    if (inp.ecoute) B.tMainEcoute = B.t;
    // écoute automatique selon l'allure (Charles, jeu simple) : table de data/physique.js, bordée au surf
    if (inp.assiste && P.ecouteAllure) B.ecouteIdeale = ecouteAllure(Math.abs(B.TWA || 0) - (P.surfEcouteTwa || 1.3) * (B.awaSurf || 0));
    // bouton « Choquer » (Charles 22h54) : tant qu'on le tient, la voile part en grand (le bateau ralentit) ;
    // on lâche, la voile se règle toute seule
    if (inp.choquer) { B.ecoute = Math.max(0, B.ecoute - (P.vitesseChoquer || 2) * dt); B.choque = true; }
    else B.choque = false;
    if (inp.assiste && !inp.choquer && !inp.ecoute && !B.chavire && B.ecouteIdeale != null && B.t - (B.tMainEcoute || -9) > 2.5) {
      // le marin règle l'écoute au mieux pour son rappel ; en rafale (gîte) il choque plus
      const h = B.th * R2D, va = P.assistanceVitesse * dt;
      let cible = B.ecouteIdeale + (inp.decalageEcoute || 0);
      // régulation (Charles 23h50 : plus rapide et efficace, sans « tout lâcher ») : on choque selon la gîte ET sa vitesse
      // de variation (on anticipe la rafale), jamais plus que choqueMax sous le réglage idéal, et on reborde vite. Bots idem.
      const RG = P.regulation || {}, hdeb = RG.giteDebut != null ? RG.giteDebut : 7;
      const corr = clamp((RG.choqueParDegre || 0.05) * (h - hdeb) + (RG.amortiGite || 0.012) * B.thd * R2D, 0, RG.choqueMax || 0.4);
      cible -= corr;
      B.ecoute += clamp(cible - B.ecoute, -(RG.vitesseChoque || 3) * dt, (RG.vitesseBorde || 1.6) * dt);
      B.ecoute = clamp(B.ecoute, 0, 1);
    }

    // --- vent apparent (vitesse fond = surface + courant orbital) ---
    const ax = wx - B.vx, az = wz - B.vz;
    const AWS = Math.hypot(ax, az);
    const AWA = wrap180((Math.atan2(-ax, az) - B.cap) * R2D);
    const TWA = wrap180((twd - B.cap) * R2D);
    B.AWA = AWA; B.AWS = AWS / KN; B.TWA = TWA; B.TWS = vent.force;

    // --- côté de bôme : virement, empannage, by the lee ---
    const coteVent = AWA >= 0 ? 1 : -1, absA = Math.abs(AWA);
    // fausse panne en vent réel (comme le marin la sent) : on n'empanne que sur commande, ou vraiment trop loin
    const btlT = (TWA >= 0 ? 1 : -1) === B.coteBome ? 180 - Math.abs(TWA) : -(180 - Math.abs(TWA));
    const limBtl = inp.empanner ? (P.empannageVolontaire || 4) : (P.byTheLeeMax || 38) - (P.byTheLeeRoulis || 0) * clamp(Math.abs(B.thd) * 2.5, 0, 1);
    if (!B.chavire && coteVent === B.coteBome) {
      // foils : lancés, le vent apparent est toujours devant (AWA < 100 même au vent arrière) ; on distingue virement et
      // empannage sur le vent réel, sinon chaque empannage en vol était compté comme un virement (et le foil retombait)
      if (Pol.foil ? Math.abs(TWA) < 90 : absA < 100) { if (Pol.foil && !reglFoil(B).virementVol) B.volOn = false;   /* AC75 / AC40 : virement en vol */ B.coteBome = -coteVent; B.th = -B.th; B.thd = -B.thd; B.evts.push("virement"); perteLourd(B); B.tVirement = B.t; B.vAvantVirement = B.vEntree || B.v; if (inp.manoeuvre) { B.rollT = B.t; B.rollLeger = vent.force < (P.rollVentMax || 13.5); } }
      else if (Pol.foil || btlT > limBtl || (inp.empanner && absA < 176)) { if (Pol.foil) empannagePlanche(B, vent.force, inp); B.coteBome = -coteVent; B.th = -B.th; B.thd = -B.thd + 0.9; B.evts.push("empannage"); perteLourd(B); B.tEmpannage = B.t; if (inp.manoeuvre) { B.rollT = B.t; B.rollLeger = vent.force < (P.rollVentMax || 13.5); } }
    }
    const awaS = B.coteBome === -coteVent ? absA : 360 - absA;
    // au surf, le bateau accélère : le vent apparent remonte vers l'avant, il faut border (Charles)
    B.awaSurf = (P.surfVentApparent || 0) * (B.surf || 0) * clamp((awaS - 70) / 40, 0, 1);
    const awaE = awaS - B.awaSurf;
    // by the lee (vent réel du côté de la bôme), en degrés ; négatif = vent arrière normal
    B.btl = (TWA >= 0 ? 1 : -1) === B.coteBome ? 180 - Math.abs(TWA) : -(180 - Math.abs(TWA));

    // --- bôme ---
    const cible = bomeDe(B.ecoute, awaE);
    B.bome += clamp(cible - B.bome, -90 * dt, 140 * dt);
    const croise = Math.sign(B.bomeVis) !== B.coteBome && Math.abs(B.bomeVis) > 2;
    // image seulement : en fausse panne le vent passe par la chute et repousse la bôme vers l'axe, qui bat un peu ;
    // au surf le vent apparent remonte vers l'avant, la fausse panne apparente diminue et la bôme repart
    const btlApp = awaE - 180;
    const retourCible = B.chavire ? 0 : clamp(btlApp * (P.bomeRetour != null ? P.bomeRetour : 0.8), 0, 24) * clamp(B.bome / 60, 0, 1)
      + (btlApp > 4 ? Math.min(5, btlApp * 0.22) * (0.5 + 0.5 * Math.sin(B.t * 9.5) * Math.sin(B.t * 3.1)) : 0);
    B.retour = (B.retour || 0) + (retourCible - (B.retour || 0)) * Math.min(1, dt * 4);
    B.bomeVis += clamp(B.coteBome * (B.bome - B.retour) - B.bomeVis, -260 * dt, 260 * dt);

    // --- forces voile ---
    const R = { ecoute: B.ecoute, cunningham: Rg.cunningham, bordure: Rg.bordure, halebas: Rg.halebas };
    const q = 0.5 * 1.225 * AWS * AWS;
    const f = voile(awaE, B.bome, R);
    B.incidence = f.incidence; B.forme = f.forme;
    const c2 = Math.cos(B.th) ** 2;
    let Fh = (B.chavire ? 0 : f.gite) * q * Pol.voile * c2;
    // mât souple : au-delà de ce que le rappel tient, le haut de la voile s'ouvre tout seul
    // (le bateau gîte un peu plus et perd un peu, mais continue d'avancer)
    const armCap = lerp(P.brasRappelAssis, P.brasRappelMax, B.rappelMax) * (0.72 + 0.28 * B.energie);
    const Mcap = W * g * armCap + P.raideurCoque * 0.25, Mbrut = Fh * f.hce;
    let ouvre = 1;
    if (Mbrut > Mcap) ouvre = (Mcap + (Mbrut - Mcap) * P.excesGite + Math.max(0, Mbrut - P.limiteOuverture * Mcap) * 0.9) / Mbrut;   // au-delà, la voile ne s'ouvre plus assez : ça dessale
    Fh *= ouvre;
    // coup de vent (Charles 22/12 : jusqu'à 40 nds) : au-delà de « des » nds le marin ouvre la voile et garde de la vitesse : le bateau reste
    // tenable (sinon il se couchait sans arrêt au portant dès 28 nds) ; les rafales et les vagues de travers restent dangereuses
    const GB = P.grosseBrise || { des: 99, toile: 0, amorti: 0, vague: 0 }, fGB = Math.min(1, GB.des / Math.max(1, vent.force));
    Fh *= Math.pow(fGB, GB.toile);
    const Mh = Fh * f.hce;
    B.ouverture = 1 - ouvre;

    // --- marin : rappel semi-automatique + fatigue ---
    const armMax = lerp(P.brasRappelAssis, P.brasRappelMax, B.rappelMax) * (0.72 + 0.28 * B.energie);
    const armT = B.chavire ? 0 : clamp(Mh / (W * g), P.brasRappelMin, armMax);
    B.bras += clamp(armT - B.bras, -P.reactionMarin * dt, P.reactionMarin * dt);
    const effort = clamp((B.bras - P.brasRappelAssis) / (P.brasRappelMax - P.brasRappelAssis), 0, 1);
    if (effort > 0.15) B.energie = Math.max(0, B.energie - effort * effort * dt / P.enduranceRappel);
    else B.energie = Math.min(1, B.energie + dt / P.recuperation);
    const Ms = W * g * B.bras * Math.cos(B.th);

    // --- roulis (la coque suit aussi la pente de la vague) ---
    if (Pol.foil) {   // iQFoil : pas de gîte ni de dessalage de dériveur ; une chute dure 5 s
      majChutePlanche(B, dt);
      suiviVagueFoil(B, mer, t, dt, fx, fz);
      if (B.chavire) {   // à l'eau, il remet la planche au travers pour repartir (waterstart)
        const errR = wrap180(((twd + (B.coteBome || 1) * 80 * D2R) - B.cap) * R2D);
        B.cap += clamp(errR, -30 * dt, 30 * dt) * D2R;
      }
    }
    else if (!B.chavire) {
      const thEau = -B.coteBome * B.penteLat * P.roulisVague * (1 - GB.vague * (1 - fGB));
      // roulis rythmique au vent arrière dans la brise : écoute très choquée et hale-bas mou = la voile vrille
      // et le bateau se met à rouler de plus en plus. Border un peu ou reprendre du hale-bas le calme.
      const ideHB = B.ideal ? B.ideal.halebas : Rg.halebas;
      B.roulis = (P.roulisPortant || 0) * clamp((vent.force - (P.roulisVentMin || 15)) / 8, 0, 1.5) * clamp((Math.abs(TWA) - 150) / 20, 0, 1)
        * clamp((B.bome - 72) / 14, 0, 1) * (1 + 1.5 * Math.max(0, ideHB - Rg.halebas)) * (B.surf > 0.5 ? 0.6 : 1);
      const amort = P.amortissementRoulis * GB.amorti * (1 - fGB) * Math.max(1, W / 72) + P.amortissementRoulis * (1 - 1.5 * B.roulis) + P.amortissementRoulis * 4 * B.roulis * Math.abs(B.thd);
      // quillard (J70, J80) : la quille ajoute un couple de redressement qui grandit avec la gîte (data : P.quillard).
      // Il se couche dans les grosses risées et peut se coucher à plat (« chavirer ») si on insiste ; la quille le relève ensuite.
      const QL = Pol.quille ? (P.quillard || {}) : null;
      const Mq = QL ? (QL.raideur || 6000) * Math.sin(B.th) : 0;
      const thdd = (Mh - Ms - P.raideurCoque * (B.th - thEau) - Mq - amort * B.thd) / (P.inertieRoulis * (QL ? (QL.inertie || 3) : 1));
      B.thd += thdd * dt; B.th += B.thd * dt;
      if (QL) { if (Math.abs(B.th) * R2D > (QL.chavirage || 75)) { B.chavire = B.th > 0 ? 1 : -1; B.tChav = B.t; B.evts.push("chavirage"); } }
      else if (B.th * R2D > P.chavirageSousLeVent + (B.manEnCours ? 10 : 0) || B.th * R2D < -(P.chavirageAuVent + (B.manEnCours ? 15 : 0))) { B.chavire = B.th > 0 ? 1 : -1; B.evts.push("chavirage"); }
    } else {
      if (Pol.quille && !(B.redresse > 0) && B.t - (B.tChav || 0) > ((P.quillard || {}).couche || 2)) B.redresse = (P.quillard || {}).relevage || 2;   // quillard couché : la quille le relève tout seul
      const thC = B.redresse > 0 ? 0 : B.chavire * 82 * D2R;
      B.th += (thC - B.th) * Math.min(1, dt * (B.redresse > 0 ? 1.2 : 2.5)); B.thd = 0;
      // dessalé, le gréement couché dans l'eau freine comme une ancre : la coque pivote et se met en travers, mât au vent.
      // En se relevant le bateau finit au travers / bon plein, voile qui faseye (comme en vrai). On ne se relève donc jamais
      // plein vent arrière avec toute la toile et sans vitesse : sinon, dans la brise, ça redessale aussitôt, en boucle (Charles).
      const twaR = -(B.coteBome || 1) * (P.redressageTwa != null ? P.redressageTwa : 70);
      const errR = wrap180(((twd - twaR * D2R) - B.cap) * R2D), vr = (B.redresse > 0 ? (P.redressageRotation || 35) : (P.chavirageRotation || 8)) * dt;
      B.cap += clamp(errR, -vr, vr) * D2R; B.omega = 0;
      if (B.redresse > 0) { B.redresse -= dt; if (B.redresse <= 0) {
        B.chavire = 0; B.redresse = 0; B.th = 0; B.thd = 0; B.bras = 0.3;
        B.ecoute = 0; B.tMainEcoute = B.t - 2.5 + (P.redressageReprise || 1.5);   // écoute larguée : le marin remonte à bord puis reborde
        B.tRedresse = B.t; } }
    }

    // --- vitesse cible (polaire × qualité du réglage) ---
    if (++B.nCalc % 4 === 1) {
      B.meilleure = meilleurePuissance(B.serie, awaE, AWS, R);
      if (inp.assiste && !P.ecouteAllure) { const o = {}; meilleurePuissance(B.serie, awaE, AWS, R, W * g * lerp(P.brasRappelAssis, P.brasRappelMax, B.rappelMax) * 0.95, o); B.ecouteIdeale = o.ecoute; }
    }
    const avance = Math.max(0, f.avance) * (1 - P.perteOuverture * (1 - ouvre)) * effGite(B.th) * c2 * (croise ? 0.25 : 1);
    // Penons : tant qu'ils filent des deux côtés, la voile tire à fond (au près et au travers).
    // Au portant (voile décrochée normalement), on garde le calcul de puissance.
    const opt = P.incidenceOptimale, inc = f.incidence, bas = opt - P.penonsFenetre[0], haut = opt + P.penonsFenetre[1];
    let qP = 1;
    // trop bordé : au près ça freine peu (Charles v0.5) ; au largue et au portant ça freine nettement (Charles 22h36)
    const dMin = lerp(P.penonsDecrocheMin, P.penonsDecrocheMinPortant != null ? P.penonsDecrocheMinPortant : P.penonsDecrocheMin, clamp((awaE - 60) / 50, 0, 1));
    if (inc < bas) qP = Math.pow(clamp(1 - (bas - inc) / P.penonsFaseye, 0, 1), 1.4);          // ça faseye
    else if (inc > haut) qP = Math.max(dMin, 1 - (inc - haut) * P.penonsDecroche); // trop bordé
    const fGite = (1 - P.perteOuverture * (1 - ouvre)) * effGite(B.th) * c2;
    const wP = clamp((awaE - 100) / 30, 0, 1);
    B.penonsOK = inc >= bas && inc <= haut;
    let Prel = B.chavire ? 0 : croise ? 0.25 : clamp(lerp(qP * Math.pow(fGite, P.expGite != null ? P.expGite : 0.5), avance / B.meilleure, wP), 0, 1.06);
    // trop bordé (penon sous le vent qui décroche), même au portant : ça freine un peu, jamais beaucoup
    if (!B.chavire && !croise && inc > haut) Prel = Math.max(Prel, dMin * 0.92 * Math.pow(fGite, P.expGite != null ? P.expGite : 0.5));
    B.puissance = Prel;
    // spi / gennaker (470, Nacra 17) : seul, il est envoyé tout seul au portant ; à deux, c'est l'équipier qui l'envoie
    if (Pol.spi) B.spi = B.spiManuel ? !!B.spiHisse : !B.chavire && Math.abs(TWA) > (Pol.spi.twa || 105);
    const twaSpi = Pol.spi ? Pol.spi.twa || 105 : 0;   // à deux : pas de spi au portant = plus lent ; spi trop près du vent = il freine
    const fSpi = Pol.spi && B.spiManuel ? (Math.abs(TWA) > twaSpi && !B.spi ? Pol.spi.sans : B.spi && Math.abs(TWA) < twaSpi - 25 ? 0.9 : 1) : 1;
    const vPol = (Pol.foil ? polaireFoil(B, TWA, vent.force, dt, inp) : polaire(B.serie, TWA, vent.force)) * KN * fSpi;
    B.vPol = vPol / KN;
    const leger = clamp((14 - vent.force) / 8, 0, 1);
    const fPoids = 1 - P.effetPoidsPetitTemps * (W - Pol.marinRef) * leger;
    // dérive : relevée = moins de traînée au portant, plus de dérive au près
    const dw = clamp((Math.abs(TWA) - 70) / 110, 0, 1), charge = clamp(Fh / 250, 0, 1.5), d = Rg.derive;
    const fDerive = 1 - P.perteDeriveBasseAuPortant * clamp((d - (1 - 0.7 * dw)) / 0.7, 0, 1) * dw - 0.35 * (1 - d) * (1 - d) * charge * (1 - dw);
    // position du marin : avancé au près, reculé au portant et dans la brise
    const pOpt = lerp(0.35, -0.5, clamp((Math.abs(TWA) - 50) / 110, 0, 1)) - 0.25 * clamp((vent.force - 12) / 8, 0, 1);
    const fPos = 1 - P.pertePosition * (Rg.position - pOpt) ** 2;
    const QR = qualiteReglage(Rg, vent.force, TWA);
    B.qualite = QR.f * fDerive * fPos; B.ideal = Object.assign({ derive: 1 - 0.7 * dw, position: pOpt }, QR.ideal);
    const Ls = (P.lourd || {})[B.serie];   // AC75 / AC40 / quillards : bateau lourd, barre et lacet lents
    if (Ls && Ls.barreTau) B.barreL = B.barreL == null ? B.barre : B.barreL + (B.barre - B.barreL) * Math.min(1, dt / Ls.barreTau);
    const rud = (Ls && Ls.barreTau ? B.barreL : B.barre) * P.angleSafranMax * D2R;
    // SURF (refait v1.82, Charles 22/12 23h28 : « sur à peu près tous les bateaux, même sur les foils ») : voir surfer() plus bas.
    // B.surf 0..1 = la vague porte le bateau ; B.surfPousse = vitesse cible en plus (fraction) donnée par la vague
    surfer(B, dt, inp, mer, TWA, fx, fz, Pol, vent.force);
    jouerVagues(B, dt, inp, mer, TWA, fx, fz);
    // le roulis rythmique fait perdre de la vitesse (le safran travaille, la voile se vide)
    const fRoul = 1 - 0.22 * clamp(B.roulis || 0, 0, 1) * clamp(Math.abs(B.thd) / 0.5, 0, 1);
    const fBtl = fRoul * (1 + (P.byTheLeeBonus || 0) * Math.sin(clamp((B.btl - 2) / 16, 0, 1) * Math.PI)) * (1 - (P.byTheLeePerte || 0) * Math.max(0, B.btl - 22));
    B.pompeK = Math.max(0, (B.pompeK || 0) - (P.pompageBoostBaisse || 0.25) * dt);
    // POLAIRE STRICTE (Charles 20/12 20h24) : avec l'écoute auto, la vitesse est exactement celle de la polaire,
    // quels que soient la mer, la houle, la gîte ou le roulis. Restent : l'angle au vent, la force du vent, les manœuvres,
    // Choquer, le pompage, les réglages et le coup de barre.
    const strict = P.polaireStricte && inp.assiste && !inp.choquer && !B.choque && !B.chavire && !croise;
    const PrelV = strict ? 1 : Prel, fBtlV = strict ? fBtl / fRoul : fBtl;
    const vt = vPol * fBtlV * (1 + (B.pompeK || 0) + (B.surfPousse || 0) + (B.relance || 0)) * Math.pow(PrelV, P.sensibiliteReglage) * fPoids * fDerive * fPos * QR.f * (1 - P.traineeSafran * Math.sin(rud) ** 2);
    B.vCible = vt;
    // dans les vagues le vent apparent et la gîte font varier la vitesse cible à chaque vague : on la lisse,
    // le bateau garde son erre (Charles : jamais plus de 0,4 nd de perte en haut des vagues)
    // Charles 20/12 20h10 : les vagues ne doivent JAMAIS ralentir le bateau. Le bateau suit la vitesse cible lissée
    // (les variations vague par vague du vent apparent et de la gîte s'effacent) ; manœuvre, Choquer et dessalage restent immédiats.
    B.vtL = B.vtL == null || B.chavire ? vt : B.vtL + (vt - B.vtL) * Math.min(1, dt / (P.vagueLissage || 1.5));
    // vagues (v1.91) : on ralentit un peu en montant, on repart en descendant (moyenne nulle), et bien barrer dans la vague fait gagner
    const BV = P.barreVagues, posee = 1 - clamp(B.vol || 0, 0, 1), jeu = B.jeu || 0;
    const kVague = posee * (jeu * B.jeuForce * (jeu > 0 ? BV.gain : BV.perte) - BV.pente * clamp(B.pente - (B.penteMoy || 0), -0.2, 0.2) * Gc.sensible);
    const vtF = (B.manEnCours || B.choque || inp.choquer ? vt : B.vtL) * (1 + kVague);
    const m = (P.masseCoque + P.masseAjoutee + W) * (Ls && Ls.masse ? 1 + (Ls.masse - 1) * (Pol.foil ? clamp(B.vol || 0, 0, 1) : 1) : 1);   // AC : l'inertie compte surtout lancé en vol
    const k2 = P.inertie.trainee2, k1 = P.inertie.trainee1;
    let F = k2 * (vtF * vtF - B.v * Math.abs(B.v)) + k1 * (vtF - B.v);   // (v·|v| : la traînée freine aussi en marche arrière)
    // MARCHE ARRIÈRE (Charles) : arrêté face au vent, la voile qui faseye et le marin font prise au vent, le bateau recule
    if (!B.chavire && absA < 40) F -= (P.priseAuVent || 0.25) * AWS * AWS * Math.cos(absA * D2R) * (1 - clamp(Prel, 0, 1)) * clamp(1 - B.v / 1.5, 0, 1);
    if (F < 0) F *= 1 - (P.surfTrainee || 0) * B.surf;     // au surf, le bateau plane : il garde sa vitesse
    // l'étrave TAPE : le bateau s'arrête un peu, puis repart (B.choc : effets, son, vibration, caméra). Bien barré, il passe mieux.
    B.choc = Math.max(0, (B.choc || 0) - dt * 3.5 * Math.max(0.3, B.choc || 0));
    if (coup > 0.03 && posee > 0.5 && B.v > 0.5) {
      const f = coup * (1 - BV.douceur * Math.max(0, jeu)) * (1 + 0.3 * Math.max(0, -jeu));
      B.choc = Math.max(B.choc, f); B.v *= 1 - Gc.arret * f * clamp(B.v / Math.max(0.5, vt), 0.4, 1); B.nCoups = (B.nCoups || 0) + 1;
      if (f > 0.35) B.evts.push("tape");
    }
    // pompage (règle 42 : autorisé seulement sous pavillon O) : un coup d'écoute relance surtout pour partir au surf
    if (inp.pompe && !B.chavire && B.t - (B.tPompe || -9) > P.pompageIntervalle) {
      B.tPompe = B.t; B.nPompes = (B.nPompes || 0) + 1;
      const surf = clamp(-B.pente * 8, 0, 1), dw2 = clamp((Math.abs(TWA) - 60) / 60, 0, 1);
      // jeu FUN (Charles) : effet énorme, surtout au portant (départ au surf) et dans le petit temps
      const kPetit = 1.3 - 0.5 * clamp((vent.force - 6) / 12, 0, 1), kE = 0.5 + 0.5 * B.energie;
      const vMaxP = (B.vCible || B.v) * (1.12 + (B.pompeK || 0));   // un coup relance, mais on ne s'envole pas
      if (B.v < vMaxP) B.v = Math.min(vMaxP, B.v + (P.pompageGain * (0.35 + 0.65 * surf) * (0.4 + 0.6 * dw2)) * kPetit * kE);
      B.pompeK = Math.min(P.pompageBoostMax || 0.35, (B.pompeK || 0) + (P.pompageBoost || 0.08) * (0.4 + 0.6 * dw2) * kPetit * kE);
      B.energie = Math.max(0, B.energie - P.pompageEffort);
      if (Pol.foil && !B.volOn) B.envol = (B.envol || 0) + reglFoil(B).envolParPompe * (0.5 + 0.5 * kE);   // pomper pour décoller
      B.evts.push("pompe");
    }
    // COUP DE SURF (Charles 20/12 21h23) : au portant, le marin prend l'écoute, donne un grand coup de pompe et s'avance
    // au moment où la vague soulève l'arrière. Bien placé : petite accélération et le bateau part au surf, même en
    // polaire stricte. Règle 42.3(c) : un coup d'écoute par vague pour partir au surf est permis (pas de jury).
    // tangage autour de l'assiette moyenne (8 s) et son enveloppe (6 s) : le bouton Surf juge le moment sur la vague en cours
    B.penteMoy = B.penteMoy == null ? B.pente : B.penteMoy + (B.pente - B.penteMoy) * Math.min(1, dt / 8);
    const pDev = B.pente - B.penteMoy;
    B.penteEnv = Math.max(Math.abs(pDev), (B.penteEnv || 0) * Math.exp(-dt / 6));
    // le marin reste avancé tant que le bateau surfe ; dès que l'étrave enfourne (elle plonge vite sous la moyenne), il recule tout seul
    if (B.surfAvance) {
      const enf = (B.pente - (B.penteMoy || 0)) < -0.75 * Math.max(B.penteEnv || 0, 0.01) && tangage < 0;
      if (enf || B.chavire || (B.t - (B.tSurfCoup || -9) > 1.5 && !B.surfRide)) B.surfAvance = 0;
    }
    // Manœuvres (Charles, jeu FUN). Sous rollVentMax : virement / empannage BASCULÉS. Le barreur fait gîter au vent,
    // la bôme passe, gros coup de contre-gîte : le bateau ressort sans perte (B.rollQ = 0), avec un gain si le joueur
    // a réappuyé au bon moment (B.rollQ = 1), avec une petite perte si c'était à contretemps (B.rollQ = -1).
    // Au-dessus : manœuvre classique, perte naturelle (le bateau ralentit face au vent).
    if (inp.manoeuvre) { if (!B.manEnCours) { B.manEnCours = true; B.vEntree = B.v; B.tMan = B.t; B.rollQ = 0; B.rollT = null; } }
    else if (B.rollT == null || B.t - B.rollT > 1.5) B.manEnCours = false;
    const rollLeger = vent.force < (P.rollVentMax || 13.5);
    // la bascule : grosse gîte au vent avant le passage de bôme (plus petite dans la brise), gardée un instant le temps que le marin passe
    if (inp.manoeuvre && B.rollT == null && B.t - B.tMan > 0.2 && !B.chavire) {
      const visee = (rollLeger ? (P.rollGiteMax || 38) : (P.rollGiteMaxBrise || 22)) * (inp.empanner ? (P.rollGiteEmpannage || 0.5) : 1) * D2R, hw = -B.th;   // gîte au vent actuelle (th > 0 = sous le vent)
      if (hw < visee) B.thd -= (P.rollGite || 4) * (rollLeger ? 1 : (P.rollGiteBrise || 0.6)) * dt;
      else B.thd -= ((visee - hw) * 12 + B.thd * 4) * dt;   // le marin tient la gîte : pas de dessalage au vent
    }
    if (B.rollT != null && B.t - B.rollT < 0.9 && !B.chavire) {
      if (B.rollLeger) {
        const q = clamp(B.rollQ || 0, -1, 1), cibleV = (B.vEntree || B.v) * ((P.rollRecup || 0.98) + (P.rollBonus || 0.08) * q);
        B.v += (cibleV - B.v) * Math.min(1, dt * 4);
        const tb = B.t - B.rollT, d0 = P.rollTenue != null ? P.rollTenue : 0.3;
        if (tb < d0) B.thd *= Math.max(0, 1 - dt * 8);              // le marin passe de l'autre côté : la gîte reste
        else if (tb < d0 + 0.6) B.thd -= B.th * 10 * dt;             // puis il remet le bateau à plat d'un coup (la « bascule »)
      }
    }
    // portant : après un surf ou en bas de vague, le bateau « glisse » et ralentit progressivement au lieu de piler
    if (!B.chavire && Math.abs(TWA) > 100 && P.decelMaxPortant) F = Math.max(F, -m * P.decelMaxPortant);
    if (Ls && Ls.decelMax && !B.chavire) F = Math.max(F, -m * Ls.decelMax);   // bateau lourd : il garde son erre (virement en vol)
    if (B.choque && F < 0) F *= P.freinChoquer || 2.5;   // voile choquée en grand : le bateau ralentit vite (bouton Choquer)
    if (B.chavire) F = -(k2 * 6 * B.v * B.v + k1 * 4 * B.v);
    B.v = Math.max(-(P.marcheArriereMax || 1), B.v + F / m * dt);
    if (B.v < -0.12) B.recule = true; else if (B.v > 0.05) B.recule = false;   // hystérésis : pas d'aller-retour de la barre autour de 0

    // --- lacet ---
    const vEff = B.recule ? Math.min(B.v, -0.45) : Math.max(B.v, 0.35);   // en marche arrière la barre s'inverse
    let om = 0;
    const thA = Math.abs(B.th), grip = B.manEnCours ? 1 : 1 - P.perteSafranGite * clamp((thA * R2D - 15) / 20, 0, 1);   // en manœuvre la bascule ne fait pas décrocher le safran
    if (!B.chavire) om = vEff * Math.tan(rud) / P.empattement * P.efficaciteSafran * grip
      + P.ardeurGite * B.th * (1 + P.ardeurGiteForte * thA) * B.v * (-B.coteBome);
    om *= (P.facteurVitesse || 1) * (Ls && Ls.giration || 1);   // même rayon de virage qu'en vrai, donc ça tourne plus vite ; bateaux lourds : moins
    B.omega += (om - B.omega) * Math.min(1, dt / (Ls && Ls.lacetTau || 0.35));
    B.cap += B.omega * dt;
    if (B.cap > Math.PI) B.cap -= 2 * Math.PI; if (B.cap < -Math.PI) B.cap += 2 * Math.PI;

    // --- dérive latérale ---
    const lw = clamp(P.derivePres * D2R * (Math.max(0, Fh) / 290) * (2.4 / Math.max(B.v, P.deriveVitesseMin || 1.2)) / (0.4 + 0.6 * d), 0, (P.deriveMax || 9) * D2R);
    B.derive = lw * R2D;
    const lat = B.coteBome * Math.tan(lw) * B.v;
    const cu = inp.courant || { x: 0, z: 0 };
    // vitesse orbitale des vagues : en polaire stricte elle ne fait ni varier la vitesse affichée ni le vent apparent
    const kO = P.polaireStricte ? 0 : 1, oux = c0.ux * kO, ouz = c0.uz * kO;
    B.vx = fx * B.v + sx * lat + oux + cu.x; B.vz = fz * B.v + sz * lat + ouz + cu.z;
    // jeu FUN (Charles) : le bateau avance plus vite que la réalité (facteurVitesse), sans toucher au vent apparent
    // ni aux réglages (la voile travaille à la vitesse « vraie »). Le courant n'est pas accéléré.
    const fV = B.fV = P.facteurVitesse || 1;
    const gx = (fx * B.v + sx * lat + oux) * fV + cu.x, gz = (fz * B.v + sz * lat + ouz) * fV + cu.z;
    B.sog = Math.hypot(gx, gz);
    B.x += gx * dt; B.z += gz * dt;
  }

  // pilote auto (bots, bouton Virer) d'un bateau lourd : il anticipe (contre-barre avant d'arriver au cap visé), sinon il dépasse.
  // k = gain de barre par degré d'écart ; renvoie le coefficient à appliquer à -omega
  const amortiLourd = (B, k) => { const L = (ILCA.physique.lourd || {})[B.serie]; return L ? k * R2D * ((L.lacetTau || 0.35) + (L.barreTau || 0)) * (L.anticipe || 0.8) : 0; };
  ILCA.sim = { coqueSeule, reglCoque, amortiLourd, guideReglage, qualiteReglage, polaire, voile, formeVoile, nouveauBateau, pas, composerMer, hauteurMer, echantillonMer, D2R, R2D, KN, clamp, lerp, wrap180 };
})(typeof window !== "undefined" ? window : globalThis);
