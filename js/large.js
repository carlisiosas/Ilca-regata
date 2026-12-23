// =====================================================================
// COURSE AU LARGE : règles sans affichage, les mêmes dans le jeu (projection de route) et sur le serveur (qui fait foi).
// Position, vent interpolé dans les grilles de prévision, vitesse du trimaran, pilote (cap, angle au vent, route), voiles, côtes, marques, routage des bots.
// Angles en degrés ; cap = direction suivie ; dir = d'où vient le vent ; twa = dir - cap, positif = vent sur tribord.
// Bateau b : { lat, lon, cap, twa, v, nav, voile, auto, en, etat, man, prog, m (marques passées), s (amure), att, bloque, tr, arr, j (journal) }
// nav : { k:"cap", v } | { k:"twa", v } | { k:"route", l:[[lat,lon]…] }
// =====================================================================
(function (g) {
  const ILCA = g.ILCA, D = ILCA.largeData, RD = Math.PI / 180, clamp = (x, a, b) => x < a ? a : x > b ? b : x, H = 3600000;
  const n180 = a => { a = (a + 180) % 360; return (a < 0 ? a + 360 : a) - 180; }, n360 = a => (a % 360 + 360) % 360;
  // ---------------------------------------------------------------- géographie
  function dist(a, b, c, d) { const x = Math.sin((c - a) * RD / 2), y = Math.sin((d - b) * RD / 2); return 2 * 3440.065 * Math.asin(Math.min(1, Math.sqrt(x * x + Math.cos(a * RD) * Math.cos(c * RD) * y * y))); }
  function azimut(a, b, c, d) { const y = Math.sin((d - b) * RD) * Math.cos(c * RD), x = Math.cos(a * RD) * Math.sin(c * RD) - Math.sin(a * RD) * Math.cos(c * RD) * Math.cos((d - b) * RD); return n360(Math.atan2(y, x) / RD); }
  const avance = (lat, lon, cap, nm) => { const la = lat + nm / 60 * Math.cos(cap * RD); return [la, lon + nm / 60 * Math.sin(cap * RD) / Math.cos((lat + la) / 2 * RD)]; };
  // deux segments se coupent-ils ? renvoie la part du premier, ou -1 (x = longitude, y = latitude)
  function coupe(x1, y1, x2, y2, x3, y3, x4, y4) { const d = (x2 - x1) * (y4 - y3) - (y2 - y1) * (x4 - x3); if (!d) return -1; const t = ((x3 - x1) * (y4 - y3) - (y3 - y1) * (x4 - x3)) / d, u = ((x3 - x1) * (y2 - y1) - (y3 - y1) * (x2 - x1)) / d; return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : -1; }
  let IDX = null; const PAS = 0.5;
  function cotes() {   // traits de côte rangés par case d'un demi-degré
    if (IDX) return IDX; IDX = { m: new Map(), P: [] }; for (const L of ILCA.cotes || []) { const P = []; let x = 0, y = 0; for (let i = 0; i < L.length; i += 2) { x += L[i]; y += L[i + 1]; P.push([x / 200, y / 200]); } IDX.P.push(P); for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], S = [a[0], a[1], b[0], b[1]]; for (let u = Math.floor(Math.min(a[0], b[0]) / PAS); u <= Math.floor(Math.max(a[0], b[0]) / PAS); u++) for (let v = Math.floor(Math.min(a[1], b[1]) / PAS); v <= Math.floor(Math.max(a[1], b[1]) / PAS); v++) { const k = u * 10000 + v; let c = IDX.m.get(k); if (!c) IDX.m.set(k, c = []); c.push(S); } } } return IDX;
  }
  function terre(a, b, c, d) {   // le trajet (a,b)-(c,d) touche-t-il une côte ? parcourt les cases traversées
    const I = cotes().m, n = Math.max(1, Math.ceil(Math.max(Math.abs(c - a), Math.abs(d - b)) / PAS * 1.5));
    for (let i = 0; i < n; i++) { const y1 = a + (c - a) * i / n, x1 = b + (d - b) * i / n, y2 = a + (c - a) * (i + 1) / n, x2 = b + (d - b) * (i + 1) / n; for (let u = Math.floor(Math.min(x1, x2) / PAS); u <= Math.floor(Math.max(x1, x2) / PAS); u++) for (let v = Math.floor(Math.min(y1, y2) / PAS); v <= Math.floor(Math.max(y1, y2) / PAS); v++) { const L = I.get(u * 10000 + v); if (L) for (const s of L) if (coupe(x1, y1, x2, y2, s[0], s[1], s[2], s[3]) >= 0) return true; } } return false;
  }

  // ---------------------------------------------------------------- vent : W = { t0, dt (ms), n, z: [{ x0, y0, d, nx, ny, w: Int8Array }], sim } ; w en demi-nœuds, u puis v (vers où il souffle)
  function vent(W, lat, lon, t) {
    let Z = null; for (const z of W.z) if (lon >= z.x0 && lat >= z.y0 && lon <= z.x0 + (z.nx - 1) * z.d && lat <= z.y0 + (z.ny - 1) * z.d) { Z = z; break; } if (!Z) Z = W.z[W.z.length - 1];
    const fx = clamp((lon - Z.x0) / Z.d, 0, Z.nx - 1.001), fy = clamp((lat - Z.y0) / Z.d, 0, Z.ny - 1.001), ft = clamp((t - W.t0) / W.dt, 0, W.n - 1.001), i = fx | 0, j = fy | 0, k = ft | 0, a = fx - i, b = fy - j, c = ft - k; let u = 0, v = 0;
    for (let q = 0; q < 2; q++) { const pq = q ? c : 1 - c, o = (k + q) * Z.ny * Z.nx * 2; for (let r = 0; r < 2; r++) for (let s = 0; s < 2; s++) { const p = pq * (r ? b : 1 - b) * (s ? a : 1 - a), e = o + ((j + r) * Z.nx + i + s) * 2; u += Z.w[e] * p; v += Z.w[e + 1] * p; } }
    u /= 2; v /= 2; return { f: Math.hypot(u, v), dir: n360(Math.atan2(-u, -v) / RD) };
  }
  // météo inventée mais vraisemblable (essais, ou service météo muet) : anticyclone des Açores, alizés, dépressions qui passent au nord
  function meteoSimulee(t0, graine) {
    const M = D.meteo, dt = M.dt * H, n = M.jours * 24 / M.dt + 1; t0 = Math.floor(t0 / dt) * dt; const W = { t0, dt, n, z: [], sim: true };
    for (const Q of M.zones) { const w = new Int8Array(n * Q.ny * Q.nx * 2); let e = 0; for (let q = 0; q < n; q++) { const h = (t0 + q * dt) / H + (graine || 0) * 37; for (let j = 0; j < Q.ny; j++) for (let i = 0; i < Q.nx; i++) { const x = Q.x0 + i * Q.d, y = Q.y0 + j * Q.d; let u = 0, v = 0; const ax = -30 + 5 * Math.sin(h / 90), ay = 35 + 2.5 * Math.sin(h / 70), dx = (x - ax) * 0.8, dy = y - ay, r = Math.hypot(dx, dy) + 0.1, f = 17 * (r / 11) * Math.exp(1 - r / 11); u += f * dy / r; v += -f * dx / r; const al = 9 * Math.exp(-Math.pow((y - 16) / 8, 2)); u -= al; v -= al * 0.45;
      for (let l = 0; l < 3; l++) { const c = ((h / 62 + l * 1.33) % 4) / 4, lx = -62 + c * 82, ly = 47 + 5.5 * Math.sin(l * 2.1 + h / 300) + c * 8, X = (x - lx) * 0.68, Y = y - ly, R = Math.hypot(X, Y) + 0.1, F = (30 + 9 * Math.sin(l * 3 + h / 200)) * (R / 5) * Math.exp(1 - R / 5); u += -F * Y / R; v += F * X / R; } w[e++] = clamp(Math.round(u * 2), -127, 127); w[e++] = clamp(Math.round(v * 2), -127, 127); } } W.z.push({ x0: Q.x0, y0: Q.y0, d: Q.d, nx: Q.nx, ny: Q.ny, w }); } return W;
  }

  // ---------------------------------------------------------------- bateau
  const P = D.polaire, rang = (L, x) => { let i = 0; while (i < L.length - 2 && x > L[i + 1]) i++; return i; };
  function polaire(f, twa) { f = Math.min(f, 69.9); twa = Math.min(180, Math.abs(twa)); const i = rang(P.tws, f), j = rang(P.twa, twa), a = (f - P.tws[i]) / (P.tws[i + 1] - P.tws[i]), b = (twa - P.twa[j]) / (P.twa[j + 1] - P.twa[j]); return (P.v[j][i] * (1 - a) + P.v[j][i + 1] * a) * (1 - b) + (P.v[j + 1][i] * (1 - a) + P.v[j + 1][i + 1] * a) * b; }
  const opti = [];   // meilleurs angles pour remonter et descendre le vent, par nœud de vent
  function angles(f) { const k = clamp(Math.round(f), 2, 60); if (opti[k]) return opti[k]; let h = 45, b = 145, mh = 0, mb = 0; for (let a = 30; a <= 90; a++) { const x = polaire(k, a) * Math.cos(a * RD); if (x > mh) { mh = x; h = a; } } for (let a = 95; a <= 180; a++) { const x = -polaire(k, a) * Math.cos(a * RD); if (x > mb) { mb = x; b = a; } } return opti[k] = { pres: h, portant: b }; }
  function rendement(voile, f, twa) { const V = D.voiles[voile], O = D.horsVoile, a = Math.abs(twa); return Math.max(O.min, 1 - O.vent * (Math.max(0, f - V.tws[1]) + Math.max(0, V.tws[0] - f)) - O.angle * (Math.max(0, a - V.twa[1]) + Math.max(0, V.twa[0] - a))); }
  const meilleureVoile = (f, twa) => { let k = "genois", m = -1; for (const v in D.voiles) { const x = rendement(v, f, twa); if (x > m + 1e-6) { m = x; k = v; } } return k; };
  const noter = (b, t, k, x) => { if (!b.j) return; b.j.push({ t, k, x }); if (b.j.length > 40) b.j.shift(); };
  const duree = (b, mn) => mn * 60000 * (b.en < D.manoeuvre.fatigue ? 2 : 1);
  function creerBateau(C, t) { const L = D.parcours[C]; return { ne: t, lat: L.depart[0], lon: L.depart[1], cap: 300, twa: 0, v: 0, nav: { k: "route", l: L.guides.map(p => p.slice()) }, voile: "genois", auto: true, en: 100, etat: 100, man: 0, prog: [], m: 0, s: 0, att: 0, tr: [[L.depart[0], L.depart[1]]], arr: 0, j: [], d: 0, tj: t }; }
  // cap voulu par le pilote ; vmg = true quand il doit louvoyer pour y arriver
  function capVoulu(b, w) {
    const n = b.nav; if (n.k === "twa") return { cap: n360(w.dir - n.v) }; if (n.k === "cap") return { cap: n.v }; const p = n.l[0]; if (!p) return { cap: b.cap };
    const az = azimut(b.lat, b.lon, p[0], p[1]), a = n180(w.dir - az), A = angles(w.f), lim = Math.abs(a) < A.pres ? A.pres : Math.abs(a) > A.portant ? A.portant : 0; if (!lim) return { cap: az };
    const c1 = n360(w.dir - lim), c2 = n360(w.dir + lim), g1 = Math.cos(n180(c1 - az) * RD), g2 = Math.cos(n180(c2 - az) * RD), s = b.s || (g1 >= g2 ? 1 : -1), un = s > 0 ? g1 : g2, deux = s > 0 ? g2 : g1, change = deux - un > 0.22; return { cap: (s > 0) !== change ? c1 : c2, autre: (s > 0) !== change ? c2 : c1, vmg: true };
  }
  function changerVoile(b, v, t) { if (!D.voiles[v] || b.voile === v) return false; b.voile = v; b.man = Math.max(b.man, t) + duree(b, D.manoeuvre.voile); b.en = Math.max(0, b.en - D.manoeuvre.energie.voile); b.att = 0; return true; }
  // ce que le skipper fait à bord, de ses mains (js/bord.js ; réglages data/bord.js course) ; renvoie null, ou pourquoi c'est refusé [fr, en]
  function aBord(b, o, t) {
    const Q = ILCA.bordData.course;
    if (o.k === "debut") { b.mq = t; b.dort = 0; return null; }
    if (o.k === "voile") {   // voile changée à la main : presque pas de temps perdu, moins de fatigue
      if (!D.voiles[o.v] || !b.mq || t - b.mq < Q.voile.min * 1000) return ["Manœuvre trop courte.", "That was too quick."]; b.mq = 0; if (b.voile === o.v) return null;
      b.voile = o.v; b.auto = false; b.att = 0; b.man = Math.max(b.man, t) + duree(b, Q.voile.duree); b.en = Math.max(0, b.en - Q.voile.energie); noter(b, t, "main", o.v); return null;
    }
    if (o.k === "vie") { ILCA.bordRegles.soin(b, String(o.v || ""), t); return null; }   // les autres gestes : data/bordvie.js
    if (o.k === "regler") { b.rg = t + Q.regle.h * H; return null; }
    if (o.k === "dormir") { b.dort = 1; noter(b, t, "dodo"); return null; } if (o.k === "reveil") { b.dort = 0; return null; }
    if (o.k === "manger") { if (t < (b.mg || 0)) return ["Tu n'as pas encore faim.", "You're not hungry yet."]; b.mg = t + Q.repas.h * H; b.en = Math.min(100, b.en + Q.repas.energie); if (!o.v) ILCA.bordRegles.consommer(b, "lyo"); return null; }
    if (o.k === "conso") { if (t - (b.cs || 0) < 2000) return ["Doucement !", "Easy!"]; b.cs = t; return ILCA.bordRegles.consommer(b, String(o.v || "")) ? null : ["Action inconnue.", "Unknown action."]; }   // boire, grignoter
    if (o.k === "ronde") { if (t < (b.rd || 0)) return ["Tout a été vérifié il y a peu.", "Everything was checked recently."]; b.rd = t + Q.ronde.h * H; b.etat = Math.min(100, b.etat + Q.ronde.etat); noter(b, t, "ronde"); return null; }
    return ["Action inconnue.", "Unknown action."];
  }
  // un pas de cinq minutes ; C = parcours ; renvoie true quand le bateau est arrivé
  function pas(W, C, b, t, k) {
    if (b.arr) return true; const dt = D.pas, L = D.parcours[C]; while (b.prog.length && b.prog[0].t <= t) { const o = b.prog.shift(); if (o.nav) b.nav = JSON.parse(JSON.stringify(o.nav)); if (o.voile) { b.auto = false; changerVoile(b, o.voile, t); } noter(b, t, "prog"); }
    const w = vent(W, b.lat, b.lon, t); if (b.nav.k === "route") { while (b.nav.l.length && dist(b.lat, b.lon, b.nav.l[0][0], b.nav.l[0][1]) < Math.max(0.8, b.v * dt / 3600 * 0.55)) b.nav.l.shift(); if (!b.nav.l.length) { b.nav = { k: "cap", v: Math.round(b.cap) }; noter(b, t, "route"); } }
    const q = capVoulu(b, w); let cap = q.cap, twa = n180(w.dir - cap), v = 0, p = null;
    const calcul = () => { twa = n180(w.dir - cap); v = polaire(w.f, twa) * rendement(b.voile, w.f, twa) * (1 - (100 - b.etat) * D.etat.effet) * (k || 1) * (b.rg > t ? ILCA.bordData.course.regle.gain : 1) * (b.vie ? ILCA.bordRegles.gainVie(b, t) : 1) * ILCA.bordRegles.forme(b) * (b.dort ? ILCA.bordData.course.dort.vitesse : 1); if (t < b.man) v *= D.manoeuvre.freine; const nm = v * dt / 3600, s = avance(b.lat, b.lon, cap, nm + D.securite); p = avance(b.lat, b.lon, cap, nm); return !terre(b.lat, b.lon, s[0], s[1]) && p[0] > D.limites.y0 && p[0] < D.limites.y1 && p[1] > D.limites.x0 && p[1] < D.limites.x1; };
    let libre = calcul(); if (!libre && q.autre != null) { const c = cap; cap = q.autre; libre = calcul(); if (!libre) cap = c; }
    if (libre) b.bord = 0; else if (b.nav.k === "route") {   // sur une route, le pilote longe la côte toujours du même côté jusqu'à ce que la voie soit libre
      const c0 = cap; let m = null; for (const sens of b.bord ? [b.bord] : [1, -1]) for (let e = 10; e <= 180; e += 10) { cap = n360(c0 + e * sens); if (Math.abs(n180(w.dir - cap)) < 35 || !calcul()) continue; if (!m || e < m.e) m = { e, c: cap, sens }; break; }
      if (m) { cap = m.c; b.bord = m.sens; } else { cap = c0; b.bord = 0; } libre = calcul();
    }
    const s = Math.abs(twa) < 0.5 || Math.abs(twa) > 179.5 ? b.s : Math.sign(twa); if (b.s && s !== b.s && libre) { b.man = Math.max(b.man, t) + duree(b, D.manoeuvre.virer); b.en = Math.max(0, b.en - D.manoeuvre.energie.virer); calcul(); } b.s = s;
    b.cap = Math.round(cap * 10) / 10; b.twa = Math.round(twa); b.f = Math.round(w.f * 10) / 10; b.dir = Math.round(w.dir);
    if (b.auto) { const m = meilleureVoile(w.f, twa); if (m !== b.voile && rendement(m, w.f, twa) - rendement(b.voile, w.f, twa) > D.voileAuto.gain) { if (++b.att >= D.voileAuto.attente) changerVoile(b, m, t); } else b.att = 0; }
    const h = dt / 3600, E = D.energie; if (!b.bot) ILCA.bordRegles.vivre(b, h); if (b.dort && b.en >= 100 && (b.bot || b.be.sommeil >= 96)) { b.dort = 0; noter(b, t, "reveil"); } b.en = clamp(b.en + h * (b.dort ? ILCA.bordData.course.dort.energie : w.f > E.tempete[0] ? E.tempete[1] : w.f > E.brise[0] ? E.brise[1] : E.repos), 0, 100); b.etat = clamp(b.etat + h * (w.f > D.voiles[b.voile].tws[1] + D.etat.trop ? -D.etat.perte : D.etat.soin), 0, 100);
    if (w.f > 38 && !b.coup) { b.coup = 1; noter(b, t, "vent", Math.round(w.f)); } else if (w.f < 30) b.coup = 0;
    const M = L.marques[b.m], A = L.arrivee.l, fini = b.m >= L.marques.length && b.d > 20 && v > 0 ? coupe(b.lon, b.lat, p[1], p[0], A[0][1], A[0][0], A[1][1], A[1][0]) : -1;
    if (fini >= 0) { b.arr = Math.round(t + fini * dt * 1000); b.d += v * h * fini; b.lat += (p[0] - b.lat) * fini; b.lon += (p[1] - b.lon) * fini; b.v = 0; b.bloque = 0; b.tr.push([+b.lat.toFixed(3), +b.lon.toFixed(3)]); noter(b, b.arr, "arrivee"); return true; }
    if (!libre) { if (!b.bloque) noter(b, t, "cote"); b.bloque = 1; b.v = 0; return false; } b.bloque = 0; b.v = Math.round(v * 10) / 10;
    if (M && coupe(b.lon, b.lat, p[1], p[0], M.p[1], M.p[0], M.rayon[1], M.rayon[0]) >= 0) { b.m++; noter(b, t, "marque", b.m - 1); }
    b.d += v * h; b.lat = p[0]; b.lon = p[1]; if (t % 1800000 === 0) b.tr.push([+b.lat.toFixed(3), +b.lon.toFixed(3)]); return false;
  }
  // distance qui reste jusqu'à l'arrivée, en suivant les guides quand la terre barre la route
  function reste(C, b) {
    const L = D.parcours[C]; if (b.arr) return 0; if (!L._r) { L._r = [0]; for (let i = L.guides.length - 2; i >= 0; i--) L._r.unshift(L._r[0] + dist(...L.guides[i], ...L.guides[i + 1])); } let m = 1e9, sec = 1e9; const de = b.m ? L.tour : 0, a = b.m >= L.marques.length ? L.guides.length - 1 : L.tour - 1;
    for (let i = a; i >= de; i--) { const x = dist(b.lat, b.lon, ...L.guides[i]) + L._r[i]; if (x < sec) sec = x; if (x < m && !terre(b.lat, b.lon, ...L.guides[i])) m = x; } return Math.round((m < 1e9 ? m : sec) * 10) / 10;
  }
  // projection : où sera le bateau si on ne touche à rien ? renvoie [[lat, lon, t]…]
  function projeter(W, C, b0, t, heures) { const b = JSON.parse(JSON.stringify(b0)), out = []; b.j = null; b.tr = []; t = Math.ceil(t / (D.pas * 1000)) * D.pas * 1000; const fin = t + heures * H; let n = 0; while (t < fin) { const a = pas(W, C, b, t); t += D.pas * 1000; if (++n % 6 === 0 || a) out.push([b.lat, b.lon, t]); if (a || b.bloque) break; } return { l: out, b, t }; }

  // ---------------------------------------------------------------- routage des bots : isochrones par cases, d'une marque à l'autre
  function router(W, C, dep, t0, o) {
    o = o || {}; const L = D.parcours[C], de = o.m || 0, route = []; let p = dep, t = t0;
    if (de < L.marques.length) { const a = leg(p, L.guides[L.tour - 1 - (C === "acores" ? 1 : 0)], t); if (!a) return null; route.push(...a.l); t = a.t; p = a.l[a.l.length - 1]; const k = L.tour - (C === "acores" ? 1 : 0), T = L.guides.slice(k, L.tour + 1); route.push(...T); p = T[T.length - 1]; }
    const F = L.guides[L.guides.length - 1], pre = C === "transat" ? L.guides[L.guides.length - 3] : F, a = leg(p, pre, t); if (!a) return null; route.push(...a.l); if (C === "transat") route.push(L.guides[L.guides.length - 2]); route.push(F); return route;
    function leg(A, B, t) {
      const D0 = dist(...A, ...B), petit = D0 < 900, dh = petit ? 1 : 3, cell = petit ? 0.16 : 0.45, vus = new Set(); let front = [{ p: A, par: null, s: 0 }], n = 0; const max = petit ? 110 : 130;
      while (front.length && n++ < max) {
        const N = new Map(); let mieux = 1e9; for (const f of front) { const w = vent(W, f.p[0], f.p[1], t), dir = w.dir + (o.dir || 0), ff = w.f * (o.f || 1), d = dist(...f.p, ...B), az = azimut(...f.p, ...B);
          if (d < 40) { const x = polaire(ff, Math.max(45, Math.abs(n180(dir - az)))) * dh; if (x >= d && !terre(...f.p, ...B)) { const l = [B]; for (let q = f; q.par; q = q.par) l.unshift(q.p); return { l, t: t + d / x * dh * H }; } }
          for (let c = -110; c <= 110; c += 10) { const cap = n360(az + c), a = n180(dir - cap); if (Math.abs(a) < 38) continue; const v = polaire(ff, a) * (f.s && Math.sign(a) !== f.s ? 0.95 : 1); if (v < 0.5) continue; const e = avance(f.p[0], f.p[1], cap, v * dh), r = dist(...e, ...B); if (r > d + 160 || e[0] < D.limites.y0 + 1 || e[0] > D.limites.y1 - 1 || e[1] < D.limites.x0 + 1) continue; const k = Math.floor(e[0] / cell) * 5000 + Math.floor(e[1] * Math.cos(e[0] * RD) / cell); if (vus.has(k)) continue; const z = N.get(k); if (z && z.r <= r) continue; const s = avance(f.p[0], f.p[1], cap, v * dh + 1.5); if (terre(f.p[0], f.p[1], s[0], s[1])) continue; N.set(k, { p: e, par: f, s: Math.sign(a), r }); if (r < mieux) mieux = r; } }
        front = [...N.values()].filter(q => q.r < mieux + (petit ? 130 : 420)).sort((a, b) => a.r - b.r).slice(0, 420); for (const k of N.keys()) vus.add(k); t += dh * H;
      } return null;
    }
  }
  // la meilleure de plusieurs routes, essayées pour de vrai avec les manœuvres et les voiles (la route sûre en fait partie)
  function meilleureRoute(W, C, b, t) {
    const L = D.parcours[C]; let m = null, mr = null; const sure = L.guides.slice(b.m ? L.tour : 0); for (const r of [sure, ...[[0, 1], [0, 0.88], [6, 1], [-6, 1], [0, 1.12]].map(([dir, f]) => router(W, C, [b.lat, b.lon], t, { m: b.m, dir, f }))]) { if (!r) continue; const c = JSON.parse(JSON.stringify(b)); c.nav = { k: "route", l: r.map(p => p.slice()) }; c.prog = []; c.bord = 0; const P = projeter(W, C, c, t, (W.t0 + W.n * W.dt - t) / H + 72), v = P.b.arr || P.t + reste(C, P.b) / 15 * H; if (m == null || v < m) { m = v; mr = r; } } return mr;
  }
  // classement : arrivés d'abord (heure), puis distance restante ; les abandons à la fin
  const classer = L => [...L].sort((a, b) => (a.ab ? 1 : 0) - (b.ab ? 1 : 0) || (a.arr && b.arr ? a.arr - b.arr : a.arr ? -1 : b.arr ? 1 : a.r - b.r));
  ILCA.large = { n180, n360, dist, azimut, avance, terre, cotes, vent, meteoSimulee, polaire, angles, rendement, meilleureVoile, creerBateau, changerVoile, aBord, pas, reste, projeter, router, meilleureRoute, classer, coupe, H };
})(typeof window !== "undefined" ? window : globalThis);
