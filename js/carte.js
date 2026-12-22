// Carte et signalisation du parcours (Charles 22/12 22h51 : « améliore de ouf la carte et la signalisation du parcours et des bouées »).
// 1. mini-carte à gauche et grande carte (un appui dessus, ou M) : fond marin, bouées numérotées, route à suivre, bateaux, trace, vent.
// 2. balise : pastille posée au-dessus de la prochaine marque (numéro, distance, côté) ; quand la marque sort de l'écran, elle glisse au bord et montre où tourner.
// Couleurs : data/palette.js ILCA.couleursCarte. Le jeu continue pendant que la grande carte est ouverte : les commandes restent libres.
(function () {
  const ILCA = window.ILCA, ST = ILCA.stock, $ = id => document.getElementById(id);
  const D2R = Math.PI / 180, FT = "-apple-system,system-ui,sans-serif";
  const en = () => ST.profil.langue === "en", L2 = (f, a) => en() ? a : f;
  const K = () => ILCA.couleursCarte, hex = c => typeof c === "number" ? "#" + c.toString(16).padStart(6, "0") : c || "#ccc";
  const wrap = a => { a = (a + Math.PI) % (2 * Math.PI); return (a < 0 ? a + 2 * Math.PI : a) - Math.PI; };
  const Pt = () => ILCA.partie;

  // ---------------------------------------------------------------- marques : numéro et couleur (les mêmes sur la carte, la balise et l'eau)
  const numero = m => m.type === "bouee" ? String(m.nom).replace(/^(\d+)[sp]$/, "$1").toUpperCase() : "";
  function couleurMarque(id, m) {
    const CP = ILCA.couleursParcours, BS = ILCA.boueesSpot || {}, st = Object.assign({}, BS.defaut, BS[ILCA.rendu.lieuCle] || {}), Sa = ILCA.saisonActive && ILCA.saisonActive();
    if (m.type === "viseur") return id === "A2" ? CP.arrivee : CP.viseur;
    if (/^\d+[sp]$/.test(id)) return CP.porte;
    return (Sa && Sa.bouees) || st.couleur || CP.bouee;
  }

  // ---------------------------------------------------------------- vue : quels mètres sur quels pixels
  const vues = new WeakMap();
  function axe(j) {   // vers le haut de la carte : le vent (axe du parcours), ou le nord
    if (ST.options.carteNord) return { x: 0, z: -1 };
    if (j.C && !j.C.libre && j.C.u) return j.C.u;
    if (!j.axeCarte) { const a = j.ventLocal.dir * D2R; j.axeCarte = { x: Math.sin(a), z: -Math.cos(a) }; }
    return j.axeCarte;
  }
  function vue(j, cv, pts, marge) {
    const u = axe(j), p = { x: -u.z, z: u.x }, W = cv.width, H = cv.height;
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; const M = [];
    for (const q of pts) { const a = q.x * p.x + q.z * p.z, b = q.x * u.x + q.z * u.z; M.push([a, b]); a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
    const sc = Math.min((W - 2 * marge) / Math.max(a1 - a0, 160), (H - 2 * marge) / Math.max(b1 - b0, 160)), cle = [W, H, u.x.toFixed(2), u.z.toFixed(2)].join();
    let v = vues.get(cv);
    const dedans = v && M.every(([a, b]) => { const X = W / 2 + (a - v.ca) * v.sc, Y = H / 2 - (b - v.cb) * v.sc; return X > marge * 0.45 && X < W - marge * 0.45 && Y > marge * 0.45 && Y < H - marge * 0.45; });
    if (!v || v.j !== j || v.cle !== cle || !dedans || sc > v.sc * 1.7) {   // la vue ne bouge que si elle le doit : la carte reste stable
      v = { j, cle, sc: sc * (v && v.j === j && v.cle === cle ? 0.94 : 1), ca: (a0 + a1) / 2, cb: (b0 + b1) / 2, u, p, W, H, fond: null }; vues.set(cv, v);
    }
    v.P = (x, z) => [W / 2 + (x * p.x + z * p.z - v.ca) * v.sc, H / 2 - (x * u.x + z * u.z - v.cb) * v.sc];
    v.ang = cap => cap - Math.atan2(u.x, -u.z);   // cap vrai → angle sur la carte
    return v;
  }
  // fond : profondeur devinée par la distance à la côte, terre en relief, trait de côte
  function fond(j, v) {
    const C = K(), R = j.vent && j.vent.R, N = 170, w = Math.min(N, v.W), h = Math.round(w * v.H / v.W), c = document.createElement("canvas"); c.width = w; c.height = h;
    const g = c.getContext("2d"), I = g.createImageData(w, h), d = I.data, rvb = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
    const large = rvb(C.large), eau = rvb(C.eau), cote = rvb(C.cote), rive = rvb(C.rive), terre = rvb(C.terre), haut = rvb(C.hauteur);
    const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k], Vt = ILCA.vent;
    const pas = v.W / w / v.sc;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const a = v.ca + ((x + 0.5) / w - 0.5) * v.W / v.sc, b = v.cb - ((y + 0.5) / h - 0.5) * v.H / v.sc, wx = a * v.p.x + b * v.u.x, wz = a * v.p.z + b * v.u.z;
      const D = R ? Vt.distCote(R, wx, wz) : 1e6, alt = R ? Vt.altitude(R, wx, wz) : -12; let k;
      if (alt < 0) { const q = Math.min(1, D / 420); k = q < 0.35 ? mix(cote, eau, q / 0.35) : mix(eau, large, (q - 0.35) / 0.65); }
      else {
        const e = 25, om = Vt.altitude(R, wx - v.p.x * e + v.u.x * e, wz - v.p.z * e + v.u.z * e) - alt, k2 = Math.min(1, alt / 220);   // relief éclairé du haut à gauche
        k = mix(terre, haut, Math.sqrt(k2)); const l = Math.max(-0.3, Math.min(0.3, -om / 40)); k = k.map(n => n * (1 + l)); if (alt < Math.max(1.2, pas * 0.05)) k = mix(k, rive, 0.7);
      }
      const o = (y * w + x) * 4; d[o] = k[0]; d[o + 1] = k[1]; d[o + 2] = k[2]; d[o + 3] = 255;
    }
    g.putImageData(I, 0, 0);
    const F = document.createElement("canvas"); F.width = v.W; F.height = v.H; const f = F.getContext("2d"); f.imageSmoothingEnabled = true; f.imageSmoothingQuality = "high"; f.drawImage(c, 0, 0, v.W, v.H);
    // échelle au vent : fines lignes en travers, tous les 100 m (200 ou 500 si la carte est large)
    const m = [100, 200, 500, 1000, 2000].find(q => q * v.sc > v.H / 9) || 5000; f.strokeStyle = C.grille; f.lineWidth = Math.max(1, v.W / 420);
    for (let b = Math.ceil((v.cb - v.H / 2 / v.sc) / m) * m; b < v.cb + v.H / 2 / v.sc; b += m) { const y = v.H / 2 - (b - v.cb) * v.sc; f.beginPath(); f.moveTo(0, y); f.lineTo(v.W, y); f.stroke(); }
    v.pasGrille = m; return F;
  }

  // ---------------------------------------------------------------- route : de marque en marque, avec l'arrondi du bon côté
  const nrm = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
  function route(C, P, r) {
    const mil = (a, b) => { const p = P(a.x, a.z), q = P(b.x, b.z); return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; };
    const ctr = L => !L ? null : L.type === "bouee" ? P(C.mk[L.m].x, C.mk[L.m].z) : L.type === "depart" ? mil(C.mk.C, C.mk.V) : mil(C.mk[L.a], C.mk[L.b]);
    const cs = C.legs.map(ctr), R = []; let sorties = [cs[0]];
    for (let i = 1; i < C.legs.length; i++) {
      const L = C.legs[i], B = cs[i], d1 = nrm(cs[i - 1], B), D = cs[i + 1], d2 = D ? nrm(B, D) : d1, T = new Path2D(), droite = d => [-d[1], d[0]], x = d1[0] * d2[1] - d1[1] * d2[0];
      const arrondi = (m, s) => {   // s = 1 : marque laissée à bâbord (on tourne à gauche), -1 : à tribord
        const a = droite(d1), b = droite(d2), e = [m[0] + s * a[0] * r, m[1] + s * a[1] * r], f = [m[0] + s * b[0] * r, m[1] + s * b[1] * r], tourne = x * s < 0.1;
        return { e, f, trace() { if (tourne) T.arc(m[0], m[1], r, Math.atan2(e[1] - m[1], e[0] - m[0]), Math.atan2(f[1] - m[1], f[0] - m[0]), s > 0); }, sortie: tourne ? f : e };
      };
      let fin = [];
      if (L.type === "bouee") { const A = arrondi(B, L.cote < 0 ? 1 : -1); for (const q of sorties) { T.moveTo(q[0], q[1]); T.lineTo(A.e[0], A.e[1]); } if (D) A.trace(); fin = [A.sortie]; }
      else {
        for (const q of sorties) { T.moveTo(q[0], q[1]); T.lineTo(B[0], B[1]); }
        if (L.type === "porte" && D) for (const id of [L.a, L.b]) {   // porte : on passe entre les deux, puis on tourne autour de l'une ou de l'autre
          const m = P(C.mk[id].x, C.mk[id].z), g = droite(d1), s = (m[0] - B[0]) * g[0] + (m[1] - B[1]) * g[1] > 0 ? -1 : 1, A = arrondi(m, s), t = [B[0] + d1[0] * r * 0.6, B[1] + d1[1] * r * 0.6];
          T.moveTo(B[0], B[1]); T.quadraticCurveTo(t[0], t[1], A.e[0], A.e[1]); T.moveTo(A.e[0], A.e[1]); A.trace(); fin.push(A.sortie);
        } else fin = [B];
      }
      R[i] = { T, a: cs[i - 1], b: B, d: d1, cle: L.type + (L.m || L.a) + Math.round(cs[i - 1][0]) + "," + Math.round(cs[i - 1][1]) }; sorties = fin;
    }
    return R;
  }

  // ---------------------------------------------------------------- dessin
  const trace = { j: null, L: [], t: 0 };
  function suivreTrace(j, B) {
    if (trace.j !== j) { trace.j = j; trace.L = []; trace.t = -9; }
    if (j.t - trace.t < 0.8) return; trace.t = j.t; const q = trace.L[trace.L.length - 1];
    if (q && Math.hypot(q.x - B.x, q.z - B.z) > 90) trace.L = [];
    trace.L.push({ x: B.x, z: B.z }); if (trace.L.length > 150) trace.L.shift();
  }
  function fleche(g, x, y, a, t) { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, -t); g.lineTo(t * 0.75, t * 0.7); g.lineTo(0, t * 0.3); g.lineTo(-t * 0.75, t * 0.7); g.closePath(); g.restore(); }
  function coque(g, x, y, a, t) { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, -t); g.quadraticCurveTo(t * 0.62, -t * 0.1, t * 0.42, t * 0.8); g.lineTo(-t * 0.42, t * 0.8); g.quadraticCurveTo(-t * 0.62, -t * 0.1, 0, -t); g.closePath(); g.restore(); }
  // chiffre noir ou blanc selon la couleur de la bouée
  const encre = c => { const n = parseInt(String(c).slice(1, 7), 16); return 0.299 * (n >> 16) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255) > 125 ? K().chiffre : K().texte; };
  function dessiner(j, cv, grande) {
    const g = cv.getContext("2d"), W = cv.width, H = cv.height, o = cv.width / (cv.clientWidth || 140), C0 = K(), B = j.jury && j.semi ? j.semi.Z : j.moi.s, C = j.C && !j.C.libre ? j.C : null, EJ = ILCA.equipeJeu, t = performance.now() / 1000;
    const zone = j.surv ? { c: j.surv.centre, r: ILCA.modesFun.survie.zone } : j.chat ? { c: j.chat.centre, r: ILCA.modesFun.chat.zone } : null;
    let pts = [B]; const port = j.equipeT && EJ.cartePort(j);
    if (C && !port) pts = pts.concat(Object.values(C.mk));
    if (j.equipeT) pts = pts.concat(EJ.pointsCarte(j));
    if (zone) for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) pts.push({ x: zone.c.x + a * zone.r, z: zone.c.z + b * zone.r });
    const v = vue(j, cv, pts, (grande ? 44 : 19) * o), P = v.P; if (!v.fond) v.fond = fond(j, v);
    g.drawImage(v.fond, 0, 0);
    const texte = (s, x, y, t2, col, al, gras) => { g.font = (gras || 600) + " " + t2 * o + "px " + FT; g.textAlign = al || "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = 3 * o; g.strokeStyle = C0.halo; g.strokeText(s, x, y); g.fillStyle = col; g.fillText(s, x, y); };
    if (zone) { const q = P(zone.c.x, zone.c.z); g.strokeStyle = C0.suivant; g.lineWidth = 2 * o; g.setLineDash([5 * o, 4 * o]); g.beginPath(); g.arc(q[0], q[1], zone.r * v.sc, 0, 7); g.stroke(); g.setLineDash([]); }
    suivreTrace(j, B);
    const rM = (grande ? 9.5 : 7) * o; let cible = null;
    if (C) {
      const fi = j.jury || !j.moi.P ? null : j.moi.P, ic = fi ? fi.i : -1, L = C.legs[ic], mk = C.mk, R = route(C, P, rM * 1.55), vus = {};
      cible = L ? (L.type === "bouee" ? [L.m] : L.type === "porte" ? [L.a, L.b] : []) : [];
      g.lineCap = "round"; g.lineJoin = "round";
      // bords à venir (le suivant bien visible, les autres légers), puis le bord en cours par-dessus
      for (let i = R.length - 1; i > Math.max(ic, 0); i--) { if (!R[i] || vus[R[i].cle]) continue; vus[R[i].cle] = 1; const s = i === ic + 1 && ic > 0; g.strokeStyle = s ? C0.suivant : C0.apres; g.lineWidth = (s ? 1.8 : 1.3) * o; g.stroke(R[i].T);
        const q = R[i]; fleche(g, (q.a[0] + q.b[0]) / 2, (q.a[1] + q.b[1]) / 2, Math.atan2(q.d[0], -q.d[1]), 3.6 * o); g.fillStyle = g.strokeStyle; g.fill(); }
      // lignes de départ et d'arrivée
      const ligne = (a, b, damier) => { const p = P(a.x, a.z), q = P(b.x, b.z), l = Math.hypot(q[0] - p[0], q[1] - p[1]); g.lineCap = "butt"; g.lineWidth = 3.4 * o; g.strokeStyle = C0.ligne; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke();
        g.strokeStyle = damier ? C0.damier : C0.depart; const n = Math.max(3, Math.round(l / (6 * o))) | 1; g.setLineDash([l / n, l / n]); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); g.setLineDash([]); g.lineCap = "round"; };
      if (mk.A && mk.A2) ligne(mk.A, mk.A2, true);
      ligne(mk.C, mk.V, false);
      if (R[ic] && ic > 0) { const c = R[ic]; g.strokeStyle = C0.lueur; g.lineWidth = 7 * o; g.stroke(c.T); g.strokeStyle = C0.encours; g.lineWidth = 2.8 * o; g.setLineDash([8 * o, 5 * o]); g.lineDashOffset = -t * 16 * o; g.stroke(c.T); g.setLineDash([]); g.lineDashOffset = 0; }
      // ma trace
      const T = trace.L; for (let k = 0; k < 4 && T.length > 4; k++) { const a = Math.floor(T.length * k / 4), b = Math.floor(T.length * (k + 1) / 4); g.globalAlpha = 0.2 + 0.2 * k; g.strokeStyle = C0.trace; g.lineWidth = 1.5 * o; g.beginPath(); for (let i = Math.max(0, a - 1); i < b; i++) { const q = P(T[i].x, T[i].z); i === Math.max(0, a - 1) ? g.moveTo(q[0], q[1]) : g.lineTo(q[0], q[1]); } g.stroke(); } g.globalAlpha = 1;
      // marques
      const groupe = {}; for (const l of C.legs) if (l.type === "porte") { const a = P(mk[l.a].x, mk[l.a].z), b = P(mk[l.b].x, mk[l.b].z), d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d < rM * 2) { const e = nrm(a, b), k = (rM * 2 - d) / 2; groupe[l.a] = [-e[0] * k, -e[1] * k]; groupe[l.b] = [e[0] * k, e[1] * k]; } }   // porte trop serrée à cette échelle : bouées écartées pour se lire
      for (const id in mk) {
        const m = mk[id], q = P(m.x, m.z), vise = cible.includes(id); if (groupe[id]) { q[0] += groupe[id][0]; q[1] += groupe[id][1]; }
        if (m.type === "comite" || m.type === "arrivee") { coque(g, q[0], q[1], v.ang(Math.atan2(C.u.x, -C.u.z)), 6.5 * o); g.fillStyle = C0.comite; g.fill(); g.lineWidth = 1.4 * o; g.strokeStyle = C0.halo; g.stroke(); continue; }
        if (m.type === "viseur") { g.fillStyle = couleurMarque(id, m); g.beginPath(); g.arc(q[0], q[1], 3.6 * o, 0, 7); g.fill(); g.lineWidth = 1.4 * o; g.strokeStyle = C0.halo; g.stroke(); continue; }
        if (vise) { const k = (t * 0.8) % 1; g.globalAlpha = 1 - k; g.strokeStyle = C0.encours; g.lineWidth = 2 * o; g.beginPath(); g.arc(q[0], q[1], rM * (1 + k * 1.1), 0, 7); g.stroke(); g.globalAlpha = 1; }
        const rr = vise ? rM * 1.12 : rM * (grande ? 0.95 : 0.88); g.fillStyle = couleurMarque(id, m); g.beginPath(); g.arc(q[0], q[1], rr, 0, 7); g.fill(); g.lineWidth = (vise ? 2 : 1.3) * o; g.strokeStyle = vise ? C0.ligne : C0.halo; g.stroke();
        g.font = "800 " + rr * 1.25 + "px " + FT; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = encre(couleurMarque(id, m)); g.fillText(numero(m), q[0], q[1] + rr * 0.06);
      }
      if (grande && !port) {
        const nom = (a, b, s) => { const p = P(a.x, a.z), q = P(b.x, b.z), m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], d = nrm(p, q); let n = [-d[1], d[0]]; if (n[1] < 0) n = [-n[0], -n[1]]; texte(s, m[0] + n[0] * 14 * o, m[1] + n[1] * 14 * o, 10.5, C0.texte); };
        nom(mk.C, mk.V, L2("Départ", "Start")); if (mk.A && mk.A2) nom(mk.A, mk.A2, L2("Arrivée", "Finish"));
      }
    }
    if (j.equipeT) EJ.carte(j, g, P, o);
    // flotte : petites coques à la couleur du gilet, dans le bon sens
    const noms = [];
    for (const e of j.flotte) {
      if (e.joueur || !e.s) continue; const q = P(e.s.x, e.s.z); g.globalAlpha = e.P && e.P.statut !== "course" && !j.equipeT ? 0.45 : 1;
      coque(g, q[0], q[1], v.ang(e.s.cap), (grande ? 6.5 : 4.6) * o); g.fillStyle = hex(e.gilet); g.fill(); g.lineWidth = 1 * o; g.strokeStyle = C0.ligne; g.stroke(); g.globalAlpha = 1;
      if (grande && !noms.some(n => Math.abs(n[0] - q[0]) < 46 * o && Math.abs(n[1] - q[1]) < 11 * o)) { noms.push(q); texte(e.numero || e.nom || "", q[0] + 9 * o, q[1], 8.5, C0.texte, "left", 500); }
    }
    if (j.fantome && j.fantome.s) { const q = P(j.fantome.s.x, j.fantome.s.z); g.globalAlpha = 0.6; coque(g, q[0], q[1], v.ang(j.fantome.s.cap || 0), 5 * o); g.fillStyle = C0.texte; g.fill(); g.globalAlpha = 1; }
    { const q = P(B.x, B.z); fleche(g, q[0], q[1], v.ang(B.cap), (grande ? 10 : 8) * o); g.lineJoin = "round"; g.lineWidth = 3 * o; g.strokeStyle = C0.ligne; g.stroke(); g.fillStyle = C0.encours; g.fill(); }
    // vent d'où il vient (tourne avec les bascules) et sa force ; nord ; courant et échelle sur la grande carte
    const w = j.ventLocal, xv = W - (grande ? 26 : 17) * o, yv = (grande ? 24 : 16) * o, r = (grande ? 12 : 9) * o;
    g.save(); g.translate(xv, yv); g.rotate(v.ang(w.dir * D2R) + Math.PI); g.strokeStyle = C0.vent; g.fillStyle = C0.vent; g.lineWidth = 2.2 * o; g.lineCap = "round"; g.beginPath(); g.moveTo(0, r); g.lineTo(0, -r * 0.3); g.stroke(); g.beginPath(); g.moveTo(0, -r); g.lineTo(r * 0.55, -r * 0.05); g.lineTo(-r * 0.55, -r * 0.05); g.closePath(); g.fill(); g.restore();
    texte(String(Math.round(w.force)) + (grande ? L2(" nds", " kn") : ""), xv, yv + r + (grande ? 9 : 7) * o, grande ? 11 : 9, C0.texte);
    { const xn = (grande ? 24 : 13) * o, yn = grande ? H - 24 * o : 13 * o, rn = (grande ? 11 : 6.5) * o, a = v.ang(0); g.save(); g.translate(xn, yn); g.rotate(a); g.fillStyle = C0.nord; g.beginPath(); g.moveTo(0, -rn); g.lineTo(rn * 0.42, 0); g.lineTo(-rn * 0.42, 0); g.closePath(); g.fill(); g.fillStyle = C0.texte; g.beginPath(); g.moveTo(0, rn); g.lineTo(rn * 0.42, 0); g.lineTo(-rn * 0.42, 0); g.closePath(); g.fill(); g.restore(); if (grande) texte("N", xn + Math.sin(a) * rn * 1.75, yn - Math.cos(a) * rn * 1.75, 9.5, C0.texte); }
    if (grande) {
      const cou = j.vent.courant ? j.vent.courant(B.x, B.z) : { x: 0, z: 0 }, cv2 = Math.hypot(cou.x, cou.z) / 0.5144;
      if (cv2 > 0.05) { const y = yv + 48 * o; fleche(g, xv, y, v.ang(Math.atan2(cou.x, -cou.z)), 8 * o); g.fillStyle = C0.courant; g.fill(); texte(cv2.toFixed(1), xv, y + 15 * o, 10, C0.courant); }
      const m = v.pasGrille, l = m * v.sc, x1 = W - 14 * o, y1 = H - 14 * o; g.strokeStyle = C0.texte; g.lineWidth = 1.6 * o; g.beginPath(); g.moveTo(x1 - l, y1 - 4 * o); g.lineTo(x1 - l, y1); g.lineTo(x1, y1); g.lineTo(x1, y1 - 4 * o); g.stroke(); texte(m >= 1000 ? m / 1000 + " km" : m + " m", x1 - l / 2, y1 - 9 * o, 9, C0.texte);
    }
  }

  // ---------------------------------------------------------------- mini et grande carte
  const mini = $("carte"), gr = $("carteG"), grC = $("carteGc"); let tM = 0;
  function taille(cv) { const d = Math.min(window.devicePixelRatio || 1, 2.5), w = Math.round(cv.clientWidth * d), h = Math.round(cv.clientHeight * d); if (w && h && (cv.width !== w || cv.height !== h)) { cv.width = w; cv.height = h; } return w && h; }
  const majVisible = () => { mini.hidden = !ST.options.carteVisible || !gr.hidden; $("carteOeil").classList.toggle("on", !!ST.options.carteVisible); $("carteNord").classList.toggle("on", !!ST.options.carteNord); };
  function ouvrir(o) { gr.hidden = o == null ? !gr.hidden : !o; majVisible(); tM = 9; }
  mini.addEventListener("click", () => ouvrir(true)); grC.addEventListener("click", () => ouvrir(false));
  $("carteX").onclick = () => ouvrir(false);
  $("carteOeil").onclick = () => { ST.options.carteVisible = !ST.options.carteVisible; ST.sauver(); majVisible(); };
  $("carteNord").onclick = () => { ST.options.carteNord = !ST.options.carteNord; ST.sauver(); majVisible(); tM = 9; };
  function maj(j, dt) {
    tM += dt; const grande = !gr.hidden; if (tM < (grande ? 0.066 : 0.12)) return; tM = 0;
    if (!grande && !ST.options.carteVisible) return;
    const cv = grande ? grC : mini; if (taille(cv)) dessiner(j, cv, grande);
  }

  // ---------------------------------------------------------------- balise de la prochaine marque
  const bal = $("balise"), bN = $("balN"), bD = $("balD"), bF = $("balF"); let v3 = null, etat = "";
  function balise(j) {
    const P = j.moi && j.moi.P, C = j.C, R = ILCA.rendu; let c = null;
    if (C && !C.libre && P && P.statut === "course" && !j.jury && !j.spectateur && !j.equipier && !j.fini && !document.body.classList.contains("replay") && !(P.ocs && !P.retourFait)) c = ILCA.course.cible(C, P);
    const L = c && C.legs[P.i], B = j.moi && j.moi.s, d = c ? Math.hypot(c.x - B.x, c.z - B.z) : 0;
    if (!c || (L.type === "depart" && d < 45) || ((L.type === "porte" || L.type === "arrivee") && d < 12)) { if (!bal.hidden) bal.hidden = true; return; }
    if (bal.hidden) bal.hidden = false;
    if (!v3) v3 = new THREE.Vector3();
    const e = Math.max(1, d / 55), W = innerWidth, H = innerHeight, cam = R.cam; v3.set(c.x, (L.type === "bouee" ? 8.2 : 5.5) * e, c.z).project(cam);
    let x = (v3.x * 0.5 + 0.5) * W, y = (-v3.y * 0.5 + 0.5) * H; const mg = Math.min(228, W * 0.33), devant = v3.z < 1, vuX = devant && x > 0 && x < W;
    let cote = 0;
    if (!vuX) {   // hors de l'écran (ou derrière un panneau) : au bord, du côté où il faut tourner
      const f = new THREE.Vector3(); cam.getWorldDirection(f); const r = wrap(Math.atan2(c.x - cam.position.x, -(c.z - cam.position.z)) - Math.atan2(f.x, -f.z)); cote = r < 0 ? -1 : 1; x = cote < 0 ? mg : W - mg; y = H * 0.36;
    } else { x = Math.max(mg, Math.min(W - mg, x)); y = Math.max(118, Math.min(H * 0.6, y)); }
    bal.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`;
    const n = L.type === "bouee" ? numero(C.mk[L.m]) : L.type === "porte" ? numero(C.mk[L.a]) : "", col = L.type === "bouee" ? couleurMarque(L.m, C.mk[L.m]) : L.type === "porte" ? couleurMarque(L.a, C.mk[L.a]) : L.type === "arrivee" ? ILCA.couleursParcours.arrivee : K().depart;
    const dt = d > 999 ? (d / 1852).toFixed(2) + " M" : Math.round(d) + " m", nom = L.type === "arrivee" ? L2("Arrivée", "Finish") : L.type === "depart" ? L2("Départ", "Start") : "", tourne = L.type === "bouee" ? (L.cote < 0 ? "g" : "d") : "";
    const s = [n, col, nom, dt, tourne, cote].join();
    if (s !== etat) {
      etat = s; bN.textContent = n; bN.style.background = col; bN.style.color = encre(col); bN.className = L.type === "arrivee" ? "damier" : ""; bD.textContent = (nom ? nom + " " : "") + dt;
      bal.className = "hud v jeu" + (cote ? cote < 0 ? " g" : " d" : "") + (tourne === "g" ? " bab" : tourne === "d" ? " tri" : ""); bF.style.display = tourne ? "" : "none"; bF.style.transform = tourne === "d" ? "scaleX(-1)" : "";
      bal.setAttribute("aria-label", (nom || L2("Marque ", "Mark ") + n) + " " + dt);
    }
  }
  majVisible();
  ILCA.carte = { maj, balise, ouvrir, dessiner, numero, couleurMarque, majVisible, fermer() { ouvrir(false); } };
})();
