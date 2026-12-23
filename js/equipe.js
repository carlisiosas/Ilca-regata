// =====================================================================
// ÉQUIPE TECHNIQUE — calculs sans écran (réglages : data/equipe.js) : comportement du RIB, sillage qui secoue
// les voiliers, épreuves. Aucun accès à la page : le serveur multijoueur peut charger ce fichier tel quel.
// Le plan vertical (vagues, sauts, tangage) reste celui de js/semirigide.js ; ici on remplace le plan horizontal.
// Repère du jeu : x = est, z = sud, cap 0 = nord, sens horaire ; avant = (sin cap, -cos cap), tribord = (cos cap, sin cap).
// =====================================================================
(function (G) {
  const ILCA = G.ILCA, g = 9.81;
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const sst = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
  const wrapPi = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  const D = () => ILCA.equipeData;

  // ---------------------------------------------------------------- bateau : pièces et charges -> comportement
  // zod = pièces (garage du zod), charges = [{ m, x }] posées à bord. Le poids total et son emplacement comptent vraiment.
  function parametres(zod, charges) {
    const SR = ILCA.semirigide, GZ = ILCA.garageZod, E = D().rib, z = SR.normaliserZod(zod), P = SR.parametres(z);
    const L = P.long, mMot = z.n * GZ.masseMoteur[z.ch], mFoil = P.foil ? P.foil.masse : 0;
    const poids = [{ m: E.masseCoque + (L - E.longRef) * E.masseMetre, x: -0.02 * L }, { m: mMot, x: E.bras * L }, { m: mFoil, x: 0 }].concat(charges || []);
    const M = poids.reduce((s, q) => s + q.m, 0), cg = poids.reduce((s, q) => s + q.m * q.x, 0) / M;
    const recul = clamp((-cg / L - E.reculRef) / 0.06, -1.2, 1.6);          // > 0 : trop de poids derrière, il se cabre
    const charge = Math.pow((M / (L * L)) / (1600 / 42.25), 0.4);           // kg par m² de carène, 1 = normal
    const kR = Math.sqrt(M / 1100) * (L / 5.5), rL = Math.pow(L / 5.5, 0.8);
    const Fo = GZ.formes[z.forme] || { vitesse: 1 }, vMax = Math.min(GZ.vMaxPlafond || 52, E.crouch * Math.sqrt(z.n * z.ch / M) * Fo.vitesse * (P.foil ? P.foil.vitesse : 1));
    return Object.assign({}, P, { vMax, traineeQ: P.pousseeMax * 0.5 / (vMax * vMax),
      horizontal: pasHorizontal, sansFigures: true, trimAuto: true, masse: M, cg, recul, accroche: ((E.accroche[z.forme] || 0.62) + (z.boud === "gros" ? 0.04 : 0)) * Math.pow(1100 / M, 0.15),
      bosse: E.bosse * (M / 1600) * (1 + 0.45 * Math.max(0, recul)) * Math.sqrt(6.5 / L), vBosse: 4.9 * Math.sqrt(L / 6.5) * charge, largBosse: 2.6,
      vDejauge0: E.vDejauge0 * charge, vDejauge1: E.vDejauge1 * charge * (1 + 0.12 * Math.max(0, recul)),
      assietteBosse: P.assietteBosse * clamp(1.25 + 0.55 * recul, 0.5, 2.1) * Math.pow(6.5 / L, 0.7), assietteBase: P.assietteBase * clamp(1 + 0.5 * recul, 0.3, 2),
      lacetMax: E.lacetMax / rL, lacetVitesse: E.lacetVitesse / rL, lacetGaz: E.lacetGaz / rL, reponseLacet: E.reponseLacet * kR, reponseGaz: E.reponseGaz, reponseVolant: E.reponseVolant,
      raideur: P.raideur * clamp(Math.pow(1100 / M, 0.35), 0.7, 1.15), perteChoc: P.perteChoc * Math.sqrt(1300 / M)
    });
  }
  function creerRib(o) {
    const Z = ILCA.semirigide.creer({ x: o.x, z: o.z, cap: o.cap, zod: ILCA.semirigide.normaliserZod(o.zod) });
    Z.P = parametres(o.zod, o.charges); Z.lat = 0; Z.trim = 0.1; return Z;
  }

  // ---------------------------------------------------------------- plan horizontal : la coque glisse, l'arrière part
  function pasHorizontal(Z, inp, dt, env) {
    const P = Z.P, E = D().rib, M = P.masse, mer = env.mer || 0, air = Z.vol, u = Z.v, av = Math.abs(u);
    Z.volant += (clamp(inp.volant || 0, -1, 1) - Z.volant) * Math.min(1, dt * P.reponseVolant);
    const gC = Z.eteint ? 0 : clamp(inp.gaz || 0, -1, 1);
    Z.gaz += (gC - Z.gaz) * Math.min(1, dt / P.reponseGaz); Z.gazB = Z.gazT = Z.gaz;
    Z.plane += (sst(P.vDejauge0, P.vDejauge1, av) - Z.plane) * Math.min(1, dt / E.tauDejauge);
    // trim automatique : rentré pour déjauger, puis levé juste ce qu'il faut
    const topt = clamp(P.trimOpt + P.trimOptVagues * mer, 0, 0.72);
    Z.trim += (0.08 + (topt - 0.08) * Z.plane - Z.trim) * Math.min(1, dt / 0.8); Z.dm = Z.trim - topt;
    const prise = (1 - Z.propOut) * (1 - 0.55 * Z.ventil);

    let F = Z.gaz >= 0 ? Z.gaz * P.pousseeMax * Math.max(0.15, 1 - 0.5 * Math.pow(Math.max(0, u) / P.vMax, 2)) : Z.gaz * P.pousseeArriere * Math.max(0.3, 1 - Math.max(0, -u) / 4);
    F *= prise;
    const bosse = P.bosse * Math.exp(-Math.pow((av - P.vBosse) / P.largBosse, 2)) * Math.tanh(2 * av);
    const chute = (1 - clamp(Z.gaz / 0.3, 0, 1)) * sst(1, 6, av);          // gaz coupés : la coque se rassoit et freine
    const Fd = (P.foil ? 1.25 - 0.25 * (Z.foil || 0) : 1) * P.traineeQ * (1 + 0.8 * chute) * u * av + 60 * u + Math.sign(u) * (bosse + chute * (P.freinCoupure || 0) * M / 1600);
    const braq = Z.volant * 0.5, pente = air || !Z.init ? 0 : Math.atan2(Z.wb - Z.ws, P.levierAvant + P.levierArriere);
    // repère du bateau qui tourne : la vitesse, elle, continue tout droit (c'est ça le dérapage)
    const lat = Z.lat || 0, w = Z.omega;
    let du = (F * Math.cos(braq) - Fd * (air ? 0.15 : 1)) / M - g * Math.sin(pente) * E.pente + w * lat, dl = -w * u;
    if (!air) { const aMax = P.accroche * g * (E.accrocheArret + (1 - E.accrocheArret) * sst(0.5, 8, av)); dl -= aMax * Math.tanh(lat / E.glisseRef) + 0.25 * lat; dl -= Math.sin(braq) * F / M * 0.35; }
    Z.v += du * dt; Z.lat = lat + dl * dt;

    // lacet : l'hélice orientable tourne le bateau ; sans gaz il ne reste presque rien
    const sgn = av > 0.6 ? Math.sign(u) : (Z.gaz < -0.05 ? -1 : 1), ag = Math.abs(Z.gaz);
    Z.beta = Math.abs(u) + Math.abs(Z.lat) < 0.4 ? 0 : Math.atan2(Z.lat, Math.max(0.5, av));
    if (!air) {
      let wMax = Math.min(P.lacetMax, P.lacetVitesse * av * (E.sansGaz + (1 - E.sansGaz) * Math.min(1, ag * 2.5)) + P.lacetGaz * Math.min(1, ag * 1.6) * prise);
      wMax = Math.min(wMax, E.survirage * P.accroche * g / Math.max(av, 0.1));
      const cible = Z.volant * wMax * sgn + E.rappel * Z.beta * sst(2, 8, av);
      Z.omega += (cible - Z.omega) * Math.min(1, dt / P.reponseLacet);
    } else Z.omega *= 1 - dt * 0.4;
    Z.cap = wrapPi(Z.cap + Z.omega * dt);
    Z.thV = clamp(Z.omega * Z.v * P.roulisVirage, -0.3, 0.3);
    const vC = Math.abs(Z.beta) > E.ventilGlisse && av > 8 && ag > 0.5 ? 1 : 0;
    if (vC && Z.ventil < 0.5 && Z.ventil + dt * 5 >= 0.5) Z.evts.push({ k: "ventilation" });
    Z.ventil += (vC - Z.ventil) * Math.min(1, dt * (vC ? 5 : 2.5));
    Z.marsouin = 0; Z.phM = 0;

    const f = { x: Math.sin(Z.cap), z: -Math.cos(Z.cap) }, cu = env.courant || { x: 0, z: 0 }, ve = env.vent || { x: 0, z: 0 }, kV = E.deriveVent * (1 - 0.8 * Z.plane);
    Z.vx = f.x * Z.v - f.z * Z.lat + cu.x + ve.x * kV; Z.vz = f.z * Z.v + f.x * Z.lat + cu.z + ve.z * kV;
    Z.sog = Math.hypot(Z.vx, Z.vz); Z.x += Z.vx * dt; Z.z += Z.vz * dt;
  }

  // Mesures sur eau plate (vraies simulations, pas des notes inventées) : pointe (nds), s pour planer, rayon de virage à 20 nds (m)
  const mesures = {};
  function mesurer(zod, charges) {
    const cle = JSON.stringify([zod, charges]); if (mesures[cle]) return mesures[cle];
    const Z = creerRib({ x: 0, z: 0, cap: 0, zod, charges }), env = { surface: () => 0, mer: 0, t: 0 }, dt = 1 / 60, pas = ILCA.semirigide.pas;
    let tPlane = null, t = 0;
    for (; t < 45; t += dt) { env.t = t; pas(Z, { gaz: 1, volant: 0 }, dt, env); if (tPlane == null && Z.plane > 0.9) tPlane = t; Z.evts.length = 0; }
    const pointe = Z.sog / 0.5144;
    for (let k = 0; k < 900; k++) { env.t = t += dt; pas(Z, { gaz: Z.v > 10.3 ? 0.12 : 0.6, volant: 0 }, dt, env); }
    let r = 0, n = 0; for (let k = 0; k < 360; k++) { env.t = t += dt; const h0 = Math.atan2(Z.vx, -Z.vz); pas(Z, { gaz: Z.v > 10.3 ? 0.35 : 0.9, volant: 1 }, dt, env); if (k > 90) { r += Math.abs(wrapPi(Math.atan2(Z.vx, -Z.vz) - h0)) / dt / Math.max(1, Z.sog); n++; } }
    return (mesures[cle] = { pointe, tPlane: tPlane == null ? 99 : tPlane, rayon: n / Math.max(1e-6, r), masse: Z.P.masse, recul: Z.P.recul });
  }

  // ---------------------------------------------------------------- sillage : un V de vagues qui s'ouvre derrière le RIB
  function creerSillage() { return { pts: [], x: null, z: null, dern: {} }; }
  function creuxSillage(Z) {
    const S = D().sillage, av = Math.abs(Z.v);
    return S.creux * Math.sqrt(Z.P.masse / 1600) * Math.max(Math.exp(-Math.pow((av - S.vPire) / S.largeur, 2)), S.planing * sst(6, 10, av)) * sst(1.2, 3.2, av);
  }
  // bateaux = [{ id, s }] ; renvoie les voiliers atteints à ce pas : [{ id, s, force 0..1.3, cote }]
  function majSillage(W, Z, t, bateaux) {
    const S = D().sillage, out = [];
    if (W.x == null || Math.hypot(Z.x - W.x, Z.z - W.z) > S.pas) {
      if (W.x != null && !Z.vol) { const dx = Z.x - W.x, dz = Z.z - W.z, l = Math.hypot(dx, dz); W.pts.push({ x: Z.x, z: Z.z, dx: dx / l, dz: dz / l, t, a: creuxSillage(Z), c: Math.min(S.cMax, S.angle * Math.abs(Z.v)) }); }
      W.x = Z.x; W.z = Z.z;
    }
    while (W.pts.length && t - W.pts[0].t > S.duree) W.pts.shift();
    for (const b of bateaux) {
      if (W.dern[b.id] != null && t - W.dern[b.id] < S.delai) continue;
      let f = 0, cote = 1;
      for (const p of W.pts) {
        const rx = b.s.x - p.x, rz = b.s.z - p.z, long = rx * p.dx + rz * p.dz; if (Math.abs(long) > S.pas) continue;
        const lat = -rx * p.dz + rz * p.dx, al = Math.abs(lat), fr = p.c * (t - p.t);
        if (al > 0.8 && Math.abs(al - fr) < 1.6) { const k = p.a * Math.exp(-al / S.portee) / S.creux; if (k > f) { f = k; cote = Math.sign(lat); } }
      }
      if (f > S.seuil) { W.dern[b.id] = t; out.push({ id: b.id, s: b.s, force: f, cote }); }
    }
    return out;
  }
  // la vague passe sous le voilier : il roule, sa voile se vide, il perd de la vitesse
  function secouer(s, force) { const S = D().sillage; s.v *= 1 - Math.min(0.6, S.ralenti * force); s.thd = (s.thd || 0) + (Math.sin(s.x * 7.3) > 0 ? 1 : -1) * S.roulis * force; s.choc = Math.max(s.choc || 0, 0.5 * force); }


  // ================================================================= la journée du F50
  const AV = a => ({ x: Math.sin(a), z: -Math.cos(a) });
  const VOILE = { convoi: 1, course: 1, rentrer: 1 };
  // ctx = { port: { x, z, cap } (place au ponton, cap vers le large), largage: { x, z }, ligne: { x, z }, rnd }
  function creerJournee(id, ctx) {
    const o = D().chapitres[id] || D().chapitres.journee, a = AV(ctx.port.cap), c = { x: -a.z, z: a.x }, k = D().f50.demiLarg + 3;
    const E = { id: D().chapitres[id] ? id : "journee", o, n: 0, etape: o.etapes[0], t: 0, tE: 0, etat: "encours", evts: [], rnd: ctx.rnd, port: ctx.port, largage: ctx.largage, ligne: ctx.ligne,
      ponton: { x: ctx.port.x - c.x * k - a.x * 4, z: ctx.port.z - c.z * k - a.z * 4, cap: ctx.port.cap, L: 19, l: 1.7 },
      corde: null, lance: null, prise: null, repos: 0, trop: 0, ph: 0, bute: 0, courseT: null,
      note: { ruptures: 0, acoups: 0, chocs: 0, aile: 0, vert: 0, vol: 0, ordres: 0, bons: 0, couches: 0, redresses: 0, tRedresse: 0, rude: 0, place: null, sur: 0 },
      coach: { h: 0.5, trim: 0, derive: 0, tEv: 4, finEv: 0, fm: null, tS: 0, risee: 0, refus: 0, k: 1, haut: 0, loin: false, tOrdre: -9, sens: 0, chutes: 0 } };
    E.rafaleT = E.id === "journee" ? D().coach.chavire[0] + ctx.rnd() * (D().coach.chavire[1] - D().coach.chavire[0]) : null;
    return E;
  }
  const enVoile = (E, s) => !!VOILE[E.etape] && !s.couche && !(E.repos > 0) && E.etat !== "fini";
  function suivante(E) {
    E.evts.push({ k: "etape", de: E.etape }); E.n++; E.tE = 0;
    if (E.n >= E.o.etapes.length) finir(E); else E.etape = E.o.etapes[E.n];
  }

  // ---------------------------------------------------------------- la corde : un ressort qui ne pousse jamais
  // attaches a (RIB) et b (F50) : { x, y, z, vx, vz } ; renvoie la force sur b vers a. Trop fort trop longtemps : elle casse.
  function tirer(E, a, b, dt) {
    const K = D().corde, c = E.corde, dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z, d = Math.hypot(dx, dy, dz) || 1, ux = dx / d, uy = dy / d, uz = dz / d;
    const ext = d - c.L, vit = (a.vx - b.vx) * ux + (a.vz - b.vz) * uz;
    c.d = d; c.T = ext > 0 ? Math.max(0, K.raideur * ext + K.amorti * vit) : 0; c.k = c.T / K.casse;
    c.vis = (c.vis || 0) + (c.k - (c.vis || 0)) * Math.min(1, dt * 8);
    if (c.k > K.acoup && c.calme !== false) { c.calme = false; E.note.acoups++; E.evts.push({ k: "acoup" }); } else if (c.k < K.acoup * 0.55) c.calme = true;
    c.dep = c.k > 1 ? (c.dep || 0) + dt : 0;
    if (c.dep > K.casseDuree) { E.corde = null; E.note.ruptures++; E.evts.push({ k: "casse" }); return null; }
    return { ux, uy, uz, T: c.T };
  }
  const crochet = Z => { const f = AV(Z.cap), l = Z.P.long / 2 - 0.2; return { x: Z.x - f.x * l, y: 1.1, z: Z.z - f.z * l, vx: Z.vx, vz: Z.vz }; };
  function tirerRib(Z, F, dt) {
    const f = AV(Z.cap), M = Z.P.masse, l = -F.ux * F.T, m = -F.uz * F.T;
    Z.v += (l * f.x + m * f.z) / M * dt; Z.lat += (-l * f.z + m * f.x) / M * dt;
  }
  // où le bout s'attache sur le F50 : étrave (remorque) ou coque haute (redressement)
  function attacheF50(s) {
    const f = AV(s.cap), F = D().f50, C = D().couche;
    if (!s.couche) return { x: s.x + f.x * F.etrave, y: 1.2, z: s.z + f.z * F.etrave, vx: (s.vx || 0) - f.z * (s.omega || 0) * F.etrave, vz: (s.vz || 0) + f.x * (s.omega || 0) * F.etrave };
    const m = coteAile(s), k = C.ecart * (0.5 - Math.cos(s.phi));
    return { x: s.x + m.x * k, y: 0.6 + C.ecart * Math.sin(s.phi), z: s.z + m.z * k, vx: (s.vx || 0) + m.x * C.ecart * Math.sin(s.phi) * (s.phid || 0), vz: (s.vz || 0) + m.z * C.ecart * Math.sin(s.phi) * (s.phid || 0) };
  }
  // côté où l'aile est tombée (vecteur horizontal, perpendiculaire aux coques)
  const coteAile = s => ({ x: Math.cos(s.cap) * s.couche, z: Math.sin(s.cap) * s.couche });

  // ---------------------------------------------------------------- F50 posé sur ses coques : à la remorque, ou à la dérive
  function pasPose(E, Z, s, dt, env) {
    const F = D().f50, f = AV(s.cap), r = { x: -f.z, z: f.x }, v = s.v || 0, lat = s.lat || 0, w = s.omega || 0, vR = env.vent.force * 0.5144, wd = env.vent.dir * Math.PI / 180;
    let fx = 0, fz = 0, couple = 0;
    if (E.corde && !E.corde.haut) {
      const a = tirer(E, crochet(Z), attacheF50(s), dt);
      if (a) { fx += a.ux * a.T; fz += a.uz * a.T; couple += (a.ux * r.x + a.uz * r.z) * a.T * F.etrave; tirerRib(Z, a, dt); }
    }
    const pv = 0.6 * F.prisePortVent * vR * vR; fx -= Math.sin(wd) * pv; fz += Math.cos(wd) * pv;
    // trop vite sur ses coques, sans aile pour le tenir : il embarde de plus en plus
    if (E.corde) { E.ph += dt * 6.283 / F.perEmbardee; const k = clamp((v - F.vEmbardee) / 2.5, 0, 1.6); couple += F.embardee * k * k * (1 + k) * Math.sin(E.ph) * v / 5; E.embarde = k; } else E.embarde = 0;
    s.v = v + ((fx * f.x + fz * f.z - F.frein * v - F.freinV2 * v * Math.abs(v)) / F.masse + w * lat) * dt;
    s.lat = lat + ((fx * r.x + fz * r.z - F.freinLat * lat - F.freinLatV2 * lat * Math.abs(lat)) / F.masse - w * v) * dt;
    s.omega = w + (couple - F.amortLacet * w * (0.4 + 0.25 * Math.abs(v)) - 5000 * lat * Math.abs(v) * 0.4) / F.inertie * dt;
    s.cap = wrapPi(s.cap + s.omega * dt); s.th = 0; s.vol = Math.max(0, (s.vol || 0) - dt); s.volOn = false; s.chavire = 0;
    s.vx = f.x * s.v + r.x * s.lat + env.courant.x; s.vz = f.z * s.v + r.z * s.lat + env.courant.z; s.x += s.vx * dt; s.z += s.vz * dt; s.sog = Math.hypot(s.vx, s.vz);
    E.trop = E.corde && v > F.vCouche ? E.trop + dt : Math.max(0, E.trop - dt); if (E.trop > F.tCouche) { E.trop = 0; coucher(E, s, Math.sin(E.ph) > 0 ? 1 : -1, "vitesse"); }
  }

  // ---------------------------------------------------------------- F50 couché : phi = 90° sur le flanc, 0 = droit, 180 = à l'envers
  function coucher(E, s, cote, pourquoi) {
    s.couche = cote || 1; s.coteBome = s.couche; s.phi = 0.35; s.phid = 1.1; s.chavire = s.couche; s.tChute = 0; s.vol = 0; s.volOn = false; s.omega = 0; s.lat = 0; s.hVol = 0;
    E.sombre = 0; E.tCouche = 0; E.corde = null; E.lance = null; E.tombe = true; E.note.couches++; E.evts.push({ k: "couche", pourquoi });
  }
  function pasCouche(E, Z, s, dt, env) {
    const C = D().couche, F = D().f50, RD = Math.PI / 180, m = coteAile(s), f = AV(s.cap); let droit = 0, fx = 0, fz = 0;
    E.tCouche += dt;
    if (E.tombe) { if (s.phi > 1.45) E.tombe = false; }
    else E.sombre = Math.min(C.sombreMax, E.sombre + (E.corde && E.corde.k > 0.12 ? 0 : C.sombre * dt));
    if (E.corde && E.corde.haut) {
      const at = attacheF50(s), a = tirer(E, crochet(Z), at, dt);
      if (a) { tirerRib(Z, a, dt); fx = a.ux * a.T; fz = a.uz * a.T; const h = C.ecart * Math.sin(s.phi); droit = -(fx * m.x + fz * m.z) * h - a.uy * a.T * C.ecart * Math.cos(s.phi) * 0.6; E.axe = -(a.ux * m.x + a.uz * m.z); }
    } else E.axe = null;
    const eq = (90 + E.sombre) * RD, p = s.phi, plat = sst(55 * RD, 70 * RD, p);
    if (E.tombe) droit -= C.tombe * 1.6; else droit += -C.resiste * clamp((eq - p) / (9 * RD), -1, 1) * plat + C.tombe * sst(60 * RD, 38 * RD, p) * (0.35 + 0.65 * Math.cos(p));
    s.phid += (-droit - C.amorti * s.phid) / C.inertie * dt; s.phi = clamp(p + s.phid * dt, -0.05, 150 * RD);
    if (s.phi > 140 * RD) s.phid = Math.min(0, s.phid);
    // les coques flottent et traînent dans l'eau
    const vf = (s.v || 0), vl = (s.lat || 0), r = { x: -f.z, z: f.x }, fr = q => C.frein * q + C.freinV2 * q * Math.abs(q);
    s.v = vf + (fx * f.x + fz * f.z - fr(vf)) / F.masse * dt; s.lat = vl + (fx * r.x + fz * r.z - 2.2 * fr(vl)) / F.masse * dt;
    const wd = env.vent.dir * Math.PI / 180, dv = env.vent.force * 0.5144 * 0.02;
    s.vx = f.x * s.v + r.x * s.lat + env.courant.x - Math.sin(wd) * dv; s.vz = f.z * s.v + r.z * s.lat + env.courant.z + Math.cos(wd) * dv; s.x += s.vx * dt; s.z += s.vz * dt; s.sog = Math.hypot(s.vx, s.vz); s.tChute = (s.tChute || 0) + dt;
    if (!E.tombe && s.phi <= 0.02) {
      const choc = Math.abs(s.phid); E.dernChoc = choc;
      if (choc > C.brutal) {   // tiré trop fort : la coque retombe et le bateau bascule de l'autre côté
        E.note.rude++; const c = -s.couche; E.corde = null; s.couche = c; s.coteBome = c; s.chavire = c; s.phi = 0.1; s.phid = 0.9; E.tombe = true; E.sombre = 0; E.evts.push({ k: "autreCote" }); return;
      }
      if (choc > C.doux) E.note.rude++;
      E.note.redresses++; E.note.tRedresse += E.tCouche; s.couche = 0; s.chavire = 0; s.phi = null; s.phid = 0; s.v = 0.4; s.lat = 0; s.vol = 0; s.volOn = false; s.envol = 0; s.th = 0; E.corde = null; E.repos = 5;
      Object.assign(E.coach, { h: 0.5, trim: 0, derive: 0, tEv: 8, haut: 0 }); E.evts.push({ k: "droit", doux: choc <= C.doux, t: E.tCouche });
    }
  }

  // ---------------------------------------------------------------- coach : la hauteur de vol du F50, en direct à la radio
  // vent(x, z) -> { dir, force } ; I = pilote du F50 (js/ia.js), pour les bascules
  function pasCoach(E, Z, s, dt, vent, I) {
    const K = D().coach, C = E.coach, n = E.note, al = (a, b) => a + E.rnd() * (b - a);
    C.loin = Math.hypot(Z.x - s.x, Z.z - s.z) > K.portee;
    C.tS -= dt;
    if (C.tS <= 0) {
      C.tS = 0.4; const ici = vent(s.x, s.z), v7 = { x: s.x + (s.vx || 0) * 6, z: s.z + (s.vz || 0) * 6 }, la = vent(v7.x, v7.z); C.f = ici.force; C.fm = C.fm == null ? ici.force : C.fm + (ici.force - C.fm) * 0.035;
      C.risee = la.force - ici.force; C.dirMoy = C.dirMoy == null ? ici.dir : C.dirMoy + deg(ici.dir - C.dirMoy) * 0.008;
      const b = deg(ici.dir - C.dirMoy), tri = s.coteBome < 0, pres = Math.abs(s.TWA || 0) < 90; C.pres = pres; C.refus = (tri ? -b : b) * (pres ? 1 : -1);   // > 0 : virer (ou empanner) fait gagner
    }
    if (!s.volOn) { C.h += (0.5 - C.h) * Math.min(1, dt); C.haut = 0; C.k = 1; s.hVol = 0; return; }
    if (E.t > C.finEv) C.derive = 0;
    C.tEv -= dt; if (C.tEv <= 0) { C.tEv = al(K.ecartEv[0], K.ecartEv[1]); C.derive = (E.rnd() < 0.5 ? -1 : 1) * al(K.derive[0], K.derive[1]) * (E.derive || 1) * (E.rythme ? E.rythme.vol : 1); C.finEv = E.t + al(K.dureeEv[0], K.dureeEv[1]); }
    C.trim *= 1 - Math.min(1, dt / K.oubli);
    const raf = E.rafale ? 0.9 : clamp((C.f - C.fm) * K.rafale, -0.2, 0.22);
    C.vise = 0.5 + C.derive + raf + C.trim; C.h += (C.vise - C.h) * Math.min(1, dt / K.reponse); C.h = clamp(C.h, 0, 1.02);
    const e = C.h - 0.5, vert = Math.abs(e) < K.vert; C.vert = vert; n.vol += dt; if (vert) n.vert += dt;
    C.k += ((vert ? K.bonus : C.h < 0.2 ? K.bas : C.h > 0.83 ? K.haut : K.neutre) + (E.rythme ? E.rythme.vit : 0) - C.k) * Math.min(1, dt * 1.5);
    s.x += (s.vx || 0) * (C.k - 1) * dt; s.z += (s.vz || 0) * (C.k - 1) * dt; s.hVol = e * 1.5;
    C.haut = C.h > K.tropHaut ? C.haut + dt : 0;
    if (C.haut > K.tTropHaut) {
      C.haut = 0;
      if (E.rafale || (n.couches < 2 && C.chutes >= 1)) { E.rafale = false; coucher(E, s, s.coteBome || 1, "vol"); }
      else { C.chutes++; s.volOn = false; s.vol = 0; s.v *= 0.5; C.h = 0.3; C.trim = 0; C.derive = 0; C.tEv = 6; E.evts.push({ k: "decroche" }); }
    }
  }
  const deg = a => { while (a > 180) a -= 360; while (a < -180) a += 360; return a; };
  // ordre du coach : 1 = plus haut, -1 = plus bas, "virer". Renvoie "bon", "mauvais" ou "loin"
  function ordonner(E, s, quoi) {
    const K = D().coach, C = E.coach, n = E.note; if (C.loin) return "loin";
    if (quoi === "virer") { const ok = C.refus > K.bascule; n.ordres++; if (ok) n.bons++; C.dirMoy = C.dirMoy == null ? null : C.dirMoy + C.refus * 0.5 * (s.coteBome < 0 ? -1 : 1) * (C.pres ? 1 : -1); return ok ? "bon" : "mauvais"; }
    const e = C.vise == null ? 0 : 0.5 * (C.h + C.vise) - 0.5, ok = quoi * e < -0.07 || (quoi < 0 && C.risee > 1.5);
    C.trim = clamp(C.trim + quoi * K.ordre, -0.45, 0.45); C.tOrdre = E.t; C.sens = quoi; n.ordres++; if (ok) n.bons++; return ok ? "bon" : "mauvais";
  }

  // ---------------------------------------------------------------- contacts : ponton et F50
  // cercle (x, z, r) contre le ponton : { nx, nz, d } si on touche (n vers l'extérieur)
  function bordPonton(P, x, z, r) {
    const f = AV(P.cap), dx = x - P.x, dz = z - P.z, a = clamp(dx * f.x + dz * f.z, -P.L, P.L), ex = dx - f.x * a, ez = dz - f.z * a, d = Math.hypot(ex, ez) || 0.01, p = d - P.l - r;
    return p < 0 ? { nx: ex / d, nz: ez / d, d: -p } : null;
  }
  // RIB contre F50 : { nx, nz, d, aile } (n = pour écarter le RIB)
  function contactF50(Z, s) {
    const F = D().f50, f = AV(s.cap), r = { x: -f.z, z: f.x }, g = AV(Z.cap), l = Z.P.long / 2 - 1; let best = null;
    const boite = (a, b, a0, a1, b0, b1, aile) => { const m = 1.2, p = [a1 + m - a, a - a0 + m, b1 + m - b, b - b0 + m], k = p.indexOf(Math.min(...p)); if (p[k] <= 0) return; const n = [[1, 0], [-1, 0], [0, 1], [0, -1]][k]; if (!best || p[k] > best.d) best = { nx: f.x * n[0] + r.x * n[1], nz: f.z * n[0] + r.z * n[1], d: p[k], aile }; };
    for (const u of [-1, 0, 1]) {
      const dx = Z.x + g.x * l * u - s.x, dz = Z.z + g.z * l * u - s.z, a = dx * f.x + dz * f.z, b = dx * r.x + dz * r.z;
      if (!s.couche) boite(a, b, -F.long / 2, F.long / 2, -F.demiLarg, F.demiLarg);
      else { boite(a, b, -F.long / 2, F.long / 2, 4.1 * s.couche - 1.4, 4.1 * s.couche + 1.4); if (Math.sin(s.phi || 0) > 0.8) { const k = s.couche; boite(a, b, -2.4, 3.6, Math.min(k * 5, k * 26), Math.max(k * 5, k * 26), true); } }
    }
    return best;
  }

  // ---------------------------------------------------------------- un pas de la journée (120 Hz)
  // o = { vent: {dir, force}, courant, ventA(x, z), I, action (appui du moment), course: { t, etat, fini, leg } | null }
  function pasJournee(E, Z, s, dt, o) {
    if (E.etat === "fini") { if (!s.couche) pasPose(E, Z, s, dt, o); return; }
    const K = D().corde, n = E.note; E.t += dt; E.tE += dt; E.repos = Math.max(0, E.repos - dt);
    const voile = enVoile(E, s), hyp = p => Math.hypot(p.x - s.x, p.z - s.z);
    // le bout : à portée (de l'étrave, ou le long du F50 : un équipier le porte devant) et presque à la même vitesse, on le lance ; accroché, on peut le larguer
    const at = attacheF50(s), cr = crochet(Z), dC = Math.hypot(at.x - cr.x, at.z - cr.z), dB = Math.min(dC, Math.hypot(at.x - Z.x, at.z - Z.z), s.couche ? 1e9 : hyp(Z) - 3), dv = Math.hypot(Z.vx - (s.vx || 0), Z.vz - (s.vz || 0)), por = s.couche ? D().couche.portee : K.portee;
    E.prise = !voile && !E.corde && !E.lance && !(E.repos > 0) && !E.tombe && dB < por + 6 ? { d: dB, pret: dB < por && dv < K.vLancer, vite: dv >= K.vLancer } : null;
    if (E.lance) { E.lance.t += dt; if (E.lance.t > 0.75) { E.lance = null; if (dB < por + 5) { E.corde = { L: Math.max(s.couche ? K.longueurRedresse : K.longueur, dC + 1), haut: !!s.couche, T: 0, k: 0, d: dB }; E.evts.push({ k: "accroche", haut: !!s.couche }); } else E.evts.push({ k: "rate" }); } }
    if (o.action) {
      if (E.prise && E.prise.pret) { E.lance = { t: 0 }; E.evts.push({ k: "lance" }); }
      else if (E.corde && !E.lance) { E.corde = null; E.evts.push({ k: "largue", ok: E.etape === "sortir" && hyp(E.largage) < 40 }); }
    }
    // le F50
    if (s.couche) pasCouche(E, Z, s, dt, o);
    else if (!voile) { if (E.etape === "prendre" && !E.corde) { s.v = 0; s.lat = 0; s.omega = 0; s.vx = s.vz = 0; s.x = E.port.x; s.z = E.port.z; s.cap = E.port.cap; s.vol = 0; } else pasPose(E, Z, s, dt, o); }
    else {
      pasCoach(E, Z, s, dt, o.ventA, o.I);
      if (E.rafaleT != null && E.etape === "course" && o.course && o.course.etat === "course" && o.course.t > E.rafaleT && s.volOn) { E.rafaleT = null; if (n.couches < 1) { E.rafale = true; E.evts.push({ k: "rafale" }); } }
      if (s.chavire && !s.couche && n.couches < 2) coucher(E, s, s.coteBome || 1, "vol");
    }
    if (!voile && !s.couche) s.hVol = 0;
    // contacts
    const g = contactF50(Z, s);
    if (g) {
      const vn = -((Z.vx - (s.vx || 0)) * g.nx + (Z.vz - (s.vz || 0)) * g.nz), f = AV(Z.cap); Z.x += g.nx * g.d * 0.8; Z.z += g.nz * g.d * 0.8; if (!voile && E.etape !== "prendre") { s.x -= g.nx * g.d * 0.2; s.z -= g.nz * g.d * 0.2; }
      if (vn > 0) { Z.v += vn * (g.nx * f.x + g.nz * f.z) * 0.9; Z.lat += vn * (-g.nx * f.z + g.nz * f.x) * 0.9; }
      if (vn > (g.aile ? 0.5 : 1.3) && !(E.t - (E.tChoc || -9) < 2)) { E.tChoc = E.t; n.chocs++; if (g.aile) n.aile++; if (voile) s.v *= 0.6; E.evts.push({ k: "choc", aile: g.aile, f: vn }); }
    }
    const P = E.ponton; E.bute = Math.max(0, E.bute - dt);
    { const f = AV(Z.cap), l = Z.P.long / 2 - 1; for (const u of [-1, 1]) { const q = bordPonton(P, Z.x + f.x * l * u, Z.z + f.z * l * u, 1.15); if (q) { const vn = -(Z.vx * q.nx + Z.vz * q.nz); Z.x += q.nx * q.d; Z.z += q.nz * q.d; if (vn > 0) { Z.v += vn * (q.nx * f.x + q.nz * f.z); Z.lat += vn * (-q.nx * f.z + q.nz * f.x); } if (vn > 1.5 && !E.bute) { E.bute = 2; if (vn > 2.5) n.chocs++; E.evts.push({ k: "choc", ponton: true, f: vn }); } } } }
    if (!voile && !s.couche && E.etape !== "prendre") { const f = AV(s.cap); for (const u of [-4, 0, 4]) { const q = bordPonton(P, s.x + f.x * u, s.z + f.z * u, D().f50.demiLarg); if (q) { const vn = -((s.vx || 0) * q.nx + (s.vz || 0) * q.nz); s.x += q.nx * q.d; s.z += q.nz * q.d; if (vn > 0) { s.v += vn * (q.nx * f.x + q.nz * f.z) * 0.9; s.lat += vn * (-q.nx * f.z + q.nz * f.x) * 0.9; s.omega *= 0.8; } if (vn > 0.9 && !E.bute) { E.bute = 2; n.chocs++; E.evts.push({ k: "choc", ponton: true, f50: true, f: vn }); } } } }
    n.sur = Math.max(n.sur, E.corde ? E.corde.k : 0);
    // étapes
    if (s.couche) return;
    const e = E.etape;
    if ((e === "prendre" || e === "reprendre") && E.corde) suivante(E);
    else if (e === "sortir" && !E.corde && hyp(E.largage) < 42) { E.repos = 2.5; suivante(E); }
    else if (e === "convoi" && hyp(E.ligne) < 190) suivante(E);
    else if (e === "course" && o.course && o.course.fini) suivante(E);
    else if (e === "rentrer" && hyp(E.largage) < 75) suivante(E);
    else if (e === "redresser" && !(E.repos > 3)) suivante(E);
    else if (e === "accoster") { E.quai = hyp(E.port) < 8 ? (E.quai || 0) + (s.sog < 1.3 ? dt : 0) : 0; if (E.quai > 0.8) { s.v *= 0.3; E.corde = null; suivante(E); } }
  }
  function finir(E) {
    const n = E.note, S = D().etoiles, C = []; E.etat = "fini"; n.pct = n.vol > 5 ? Math.round(100 * n.vert / n.vol) : null;
    const casse = { k: "casse", ok: n.ruptures === 0 && n.chocs === 0, r: n.ruptures, c: n.chocs }, coach = { k: "coach", ok: (n.pct || 0) >= S.coaching, n: n.pct || 0 }, dr = { k: "droit", ok: n.redresses > 0 && n.tRedresse / Math.max(1, n.redresses) <= S.redresse && n.rude === 0, t: n.tRedresse / Math.max(1, n.redresses), r: n.rude };
    if (E.id === "journee") C.push(casse, coach, n.couches ? dr : { k: "debout", ok: true });
    else if (E.id === "coaching") C.push({ k: "place", ok: n.place != null && n.place <= 2, n: n.place }, coach, { k: "debout", ok: n.couches === 0 });
    else if (E.id === "redressement") C.push({ k: "temps", ok: E.t <= E.o.temps }, { k: "douceur", ok: n.rude === 0 }, { k: "casse", ok: casse.ok, r: n.ruptures, c: n.chocs });
    else C.push({ k: "temps", ok: E.t <= E.o.temps }, casse, { k: "acoups", ok: n.acoups <= 1, n: n.acoups });
    E.criteres = C; E.etoiles = Math.max(1, C.filter(c => c.ok).length); E.evts.push({ k: "fini" });
  }
  // où aller maintenant (flèche, repère, carte)
  function visee(E, Z, s) {
    if (!E || E.etat === "fini") return null;
    if (s.couche) {
      const m = coteAile(s), a = attacheF50(s); if (E.corde) return { x: s.x - m.x * 70, z: s.z - m.z * 70, loin: true };
      return { x: a.x - m.x * 7, z: a.z - m.z * 7 };   // côté coques, jamais côté aile
    }
    if (enVoile(E, s) || E.repos > 0) return { x: s.x, z: s.z, bateau: true };
    if (!E.corde) { const f = AV(s.cap); return { x: s.x + f.x * 14, z: s.z + f.z * 14 }; }
    return E.etape === "accoster" || E.etape === "reprendre" ? E.port : E.largage;
  }

  ILCA.equipe = { parametres, creerRib, mesurer, creerSillage, creuxSillage, majSillage, secouer, creerJournee, pasJournee, enVoile, ordonner, visee, coucher, attacheF50, crochet, coteAile, bordPonton };
})(typeof window !== "undefined" ? window : globalThis);
