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

  // Écart entre les bordés du RIB et d'un ILCA (m, < 0 = contact), et direction du RIB vers l'ILCA
  function ecartCoques(Z, s) {
    const L = Z.P.long, fx = Math.sin(Z.cap), fz = -Math.cos(Z.cap), gx = Math.sin(s.cap), gz = -Math.cos(s.cap); let d = 1e9, nx = 0, nz = 0;
    for (let i = -3; i <= 3; i++) for (let k = -2; k <= 2; k++) {
      const a = i / 3 * (L / 2 - 1), b = k / 2 * 1.5, ex = s.x + gx * b - Z.x - fx * a, ez = s.z + gz * b - Z.z - fz * a, e = Math.hypot(ex, ez);
      if (e < d) { d = e; nx = ex / (e || 1); nz = ez / (e || 1); }
    }
    return { d: d - 1.15 * (0.75 + 0.25 * L / 6.5) - 0.68, nx, nz };
  }

  // ---------------------------------------------------------------- épreuves
  // ctx = { x, z, cap (rad, vers le large), libre(x, z) (eau dégagée), rnd, marques (parcours de régate) }
  function dansLEau(ctx, pts) { return pts.every(p => ctx.libre(p.x, p.z)); }
  function creerEpreuve(id, ctx) {
    const o = D().epreuves[id], E = { id, o, t: 0, i: 0, etat: "attente", evts: [], secoues: 0, chocs: 0, rates: 0, touches: 0, portes: [], cibles: [], points: [], tenue: 0, depart: { x: ctx.x, z: ctx.z, cap: ctx.cap } };
    if (id === "slalom") {
      let P = null;
      for (let k = 0; k < 36 && !P; k++) {   // une direction où tout le slalom tient dans l'eau libre, en partant du large
        const a = ctx.cap + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 18, fx = Math.sin(a), fz = -Math.cos(a), L = [];
        for (let n = 0; n < o.portes; n++) { const av = 90 + n * o.ecart, lat = n === 0 || n === o.portes - 1 ? 0 : (n % 2 ? 1 : -1) * o.decalage; L.push({ x: ctx.x + fx * av - fz * lat, z: ctx.z + fz * av + fx * lat, fx, fz }); }
        if (dansLEau(ctx, L) || k === 35) { P = L; E.depart.cap = a; }
      }
      const l = o.largeur / 2;
      E.portes = P.map(p => ({ x: p.x, z: p.z, fx: p.fx, fz: p.fz, b: { x: p.x + p.fz * l, z: p.z - p.fx * l }, t: { x: p.x - p.fz * l, z: p.z + p.fx * l }, fait: 0 }));
    }
    if (id === "approche") {
      let px = ctx.x, pz = ctx.z, a = ctx.cap;
      for (let n = 0; n < o.bateaux; n++) {
        let q = null; for (let k = 0; k < 40 && !q; k++) { const b = a + (ctx.rnd() - 0.5) * (1.6 + k * 0.12), d = o.distance * (n ? 1 : 0.7), c = { x: px + Math.sin(b) * d, z: pz - Math.cos(b) * d }; if (ctx.libre(c.x, c.z) && E.cibles.every(e => Math.hypot(e.x - c.x, e.z - c.z) > 90)) { q = c; a = b + (ctx.rnd() < 0.5 ? -1 : 1) * 1.1; } }
        q = q || { x: px + 60, z: pz }; E.cibles.push({ x: q.x, z: q.z, fait: false }); px = q.x; pz = q.z;
      }
    }
    if (id === "patrouille") E.points = ctx.marques.filter(p => ctx.libre(p.x, p.z)).map(p => ({ x: p.x, z: p.z, fait: false }));
    return E;
  }
  // segment du RIB (px,pz)->(x,z) à travers la porte ? 1 = dedans, -1 = à côté, 0 = pas encore
  function passe(p, px, pz, Z) {
    const a = (px - p.x) * p.fx + (pz - p.z) * p.fz, b = (Z.x - p.x) * p.fx + (Z.z - p.z) * p.fz; if (!(a < 0 && b >= 0)) return 0;
    const k = a / (a - b), lat = Math.abs(-((px + (Z.x - px) * k) - p.x) * p.fz + ((pz + (Z.z - pz) * k) - p.z) * p.fx);
    return lat < Math.hypot(p.b.x - p.t.x, p.b.z - p.t.z) / 2 ? 1 : -1;
  }
  // bateaux : ILCA visés de l'approche [{ id, s }] ; action = bouton tenu ; secousses et chocs comptés par noter()
  function majEpreuve(E, Z, dt, o) {
    if (E.etat === "fini" || E.id === "libre") return E;
    const px = E.px != null ? E.px : Z.x, pz = E.pz != null ? E.pz : Z.z; E.px = Z.x; E.pz = Z.z;
    if (E.etat === "encours") E.t += dt;
    if (E.id === "slalom") {
      const p = E.portes[E.i], r = passe(p, px, pz, Z);
      if (r && !(E.i === 0 && r < 0)) {
        if (E.i === 0) E.etat = "encours";
        p.fait = r; if (r < 0) { E.rates++; E.t += 5; }
        E.evts.push({ k: r > 0 ? "porte" : "rate", n: E.i + 1 }); if (++E.i >= E.portes.length) finir(E);
      }
      for (const q of E.portes) for (const m of [q.b, q.t]) {
        const dx = Z.x - m.x, dz = Z.z - m.z, d = Math.hypot(dx, dz), R = 0.55 + 1.3;
        if (d < R && d > 0.01) { m.vx = (m.vx || 0) + Z.vx * 0.5 - dx / d; m.vz = (m.vz || 0) + Z.vz * 0.5 - dz / d; if (!m.touche) { m.touche = 1; E.touches++; Z.v *= 0.88; E.evts.push({ k: "bouee" }); } }
        if (m.vx || m.vz) { m.x += m.vx * dt; m.z += m.vz * dt; m.vx *= Math.exp(-dt * 2); m.vz *= Math.exp(-dt * 2); }   // la bouée est poussée, son mouillage la freine
      }
    } else if (E.id === "approche") {
      if (E.etat === "attente" && Math.abs(Z.v) > 0.6) E.etat = "encours";
      E.prise = null; let tenu = false;
      o.bateaux.forEach((b, i) => {
        const c = E.cibles[i]; if (!c || c.fait) return; c.x = b.s.x; c.z = b.s.z;
        const e = ecartCoques(Z, b.s), vr = Math.hypot(Z.vx - b.s.vx, Z.vz - b.s.vz); if (e.d > E.o.portee) return;
        E.prise = { i, pret: vr < E.o.vMax, vr };
        if (o.action && (E.tenu === i || vr < E.o.vMax)) {
          tenu = true; E.tenu = i; E.tenue += dt; const k = Math.min(1, dt * 3);   // on se tient au bateau : les deux vont ensemble
          Z.v += (((b.s.vx - Z.vx) * Math.sin(Z.cap) - (b.s.vz - Z.vz) * Math.cos(Z.cap))) * k; Z.lat += ((b.s.vx - Z.vx) * Math.cos(Z.cap) + (b.s.vz - Z.vz) * Math.sin(Z.cap)) * k; Z.omega *= 1 - k;
          if (E.tenue >= E.o.tenue) { c.fait = true; E.i++; E.tenue = 0; E.tenu = null; E.evts.push({ k: "tenu", n: E.i }); }
        }
      });
      if (!tenu) { E.tenue = Math.max(0, E.tenue - dt * 2); E.tenu = null; }
      if (E.i >= E.cibles.length) finir(E);
    } else if (E.id === "patrouille") {
      if (E.etat === "attente" && Math.abs(Z.v) > 0.6) E.etat = "encours";
      const p = E.points[E.i]; if (p && Math.hypot(p.x - Z.x, p.z - Z.z) < E.o.rayon) { p.fait = true; E.i++; E.evts.push({ k: "point", n: E.i }); if (E.i >= E.points.length) finir(E); }
    }
    return E;
  }
  function finir(E) {
    E.etat = "fini"; const vite = E.t <= E.o.temps, C = [{ k: "temps", ok: vite }];
    if (E.id === "slalom") C.push({ k: "portes", ok: E.rates === 0, n: E.rates }, { k: "bouees", ok: E.touches === 0, n: E.touches });
    else C.push({ k: "secousses", ok: E.secoues === 0, n: E.secoues }, { k: "chocs", ok: E.chocs === 0, n: E.chocs });
    E.criteres = C; E.etoiles = Math.max(1, C.filter(c => c.ok).length); E.evts.push({ k: "fini" });
  }
  // où aller maintenant (flèche, repère, carte)
  function viseeEpreuve(E, Z) {
    if (!E || E.etat === "fini") return null;
    if (E.id === "slalom") return E.portes[E.i] || null;
    if (E.id === "patrouille") return E.points[E.i] || null;
    if (E.id === "approche") { let b = null, d = 1e9; for (const c of E.cibles) if (!c.fait) { const e = Math.hypot(c.x - Z.x, c.z - Z.z); if (e < d) { d = e; b = c; } } return b; }
    return null;
  }

  ILCA.equipe = { parametres, creerRib, mesurer, creerSillage, creuxSillage, majSillage, secouer, ecartCoques, creerEpreuve, majEpreuve, viseeEpreuve };
})(typeof window !== "undefined" ? window : globalThis);
