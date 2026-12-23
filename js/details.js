// =================================================================
// DÉTAILS DES BATEAUX (v1.83) : équipiers, décos de coque, accastillage, textures de pont et de voile.
// Un « lot » rassemble beaucoup de petites pièces dans un seul maillage, avec leurs couleurs portées par les sommets :
// des centaines de détails pour un seul appel de dessin. Les géométries d'équipier sont construites une fois et partagées.
// Couleurs : ILCA.couleursDetails (data/palette.js). Repère d'un équipier : bassin en 0, épaules y 0,55 x ±0,19, tête y 0,77, regard vers -z.
// =================================================================
(function (G) {
  "use strict";
  const ILCA = G.ILCA = G.ILCA || {}, T = G.THREE;
  if (!T) return;
  const D = ILCA.details = {}, C = ILCA.couleursDetails;
  const cache = {}, PI = Math.PI;
  const lin = c => { if (Array.isArray(c)) return c; const k = new T.Color(c).convertSRGBToLinear(); return [k.r, k.g, k.b]; };
  const g1 = v => [v, v, v];   // gris multiplicateur : la pièce prend la couleur de la matière, plus ou moins foncée
  D.lin = c => new T.Color(c).convertSRGBToLinear();

  // ---------- lot : on ajoute des géométries colorées, on récupère un seul maillage ----------
  class Lot {
    constructor() { this.P = []; this.N = []; this.K = []; }
    // m : { x, y, z, rx, ry, rz, sx, sy, sz } ; c : couleur unique, ou fonction (x, y, z d'origine) -> couleur linéaire
    ajoute(geo, c, m) {
      const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = g.attributes.normal, q = new T.Object3D(), v = new T.Vector3();
      m = m || {}; q.position.set(m.x || 0, m.y || 0, m.z || 0); q.rotation.set(m.rx || 0, m.ry || 0, m.rz || 0, m.ordre || "XYZ"); q.scale.set(m.sx || m.s || 1, m.sy || m.s || 1, m.sz || m.s || 1); q.updateMatrix();
      const M = m.mat ? m.mat : q.matrix, NM = new T.Matrix3().getNormalMatrix(M), fn = typeof c === "function" ? c : null, k0 = fn ? null : lin(c), inv = M.determinant() < 0, base = this.P.length;
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i); const k = fn ? fn(v.x, v.y, v.z) : k0;
        v.applyMatrix4(M); this.P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(NM).normalize(); this.N.push(v.x, v.y, v.z); this.K.push(k[0], k[1], k[2]);
      }
      if (inv) for (const A of [this.P, this.N, this.K]) for (let i = base; i < A.length; i += 9) for (let j = 0; j < 3; j++) { const t = A[i + 3 + j]; A[i + 3 + j] = A[i + 6 + j]; A[i + 6 + j] = t; }
      return this;
    }
    boite(a, b, c, k, m) { return this.ajoute(new T.BoxGeometry(a, b, c), k, m); }
    cyl(r0, r1, h, k, m, n) { return this.ajoute(new T.CylinderGeometry(r1, r0, h, n || 10), k, m); }
    sphere(r, k, m, n) { return this.ajoute(new T.SphereGeometry(r, n || 10, Math.max(4, Math.round((n || 10) * 0.7))), k, m); }
    tore(R, r, k, m, n, arc) { return this.ajoute(new T.TorusGeometry(R, r, 5, n || 16, arc || PI * 2), k, m); }
    // tige entre deux points
    tige(a, b, r, k, n) {
      const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), l = d.length(); if (l < 1e-4) return this;
      const mat = new T.Matrix4().compose(A.addScaledVector(d, 0.5), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()), new T.Vector3(1, 1, 1));
      return this.ajoute(new T.CylinderGeometry(r, r, l, n || 6), k, { mat });
    }
    // bout souple passant par plusieurs points
    bout(pts, r, k, n, seg) { return this.ajoute(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), n || pts.length * 5, r, seg || 5, false), k); }
    geometrie() {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(this.P, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(this.N, 3)); g.setAttribute("color", new T.Float32BufferAttribute(this.K, 3)); g.computeBoundingSphere();
      return g;
    }
    get vide() { return !this.P.length; }
  }
  D.Lot = Lot;
  D.matiere = o => new T.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: 0.62 }, o || {}));

  // ---------- surfaces lofées : sections [y, rx, rz, zc, carré] ; l'angle 0 = +x, -90° = devant (-z) ----------
  const interp = (S, y) => { let i = 0; while (i < S.length - 2 && y > S[i + 1][0]) i++; const a = S[i], b = S[i + 1], k = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0] || 1))), s = k * k * (3 - 2 * k); return a.map((v, j) => j ? v + (b[j] - v) * s : y); };
  const pointS = (s, a, e) => { const n = s[4] || 2, c = Math.cos(a), z = Math.sin(a), f = v => Math.sign(v) * Math.pow(Math.abs(v), 2 / n); return [(s[1] + (e || 0)) * f(c), s[0], (s[3] || 0) + (s[2] + (e || 0)) * f(z)]; };
  function grille(nu, nv, pt, ferme) {   // pt(i, j) -> [x, y, z] ; normales lissées (raccord compris)
    const P = [], I = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(...pt(i, j));
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; I.push(a, c, b, b, c, d); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
    if (ferme) { const N = g.attributes.normal, a = new T.Vector3(), b = new T.Vector3(); for (let j = 0; j <= nv; j++) { const i0 = j * (nu + 1), i1 = i0 + nu; a.fromBufferAttribute(N, i0).add(b.fromBufferAttribute(N, i1)).normalize(); N.setXYZ(i0, a.x, a.y, a.z); N.setXYZ(i1, a.x, a.y, a.z); } }
    return g;
  }
  // remet les faces d'une grille vers le haut (panneaux posés sur un pont)
  function versHaut(g) { if (g.attributes.normal.getY(Math.floor(g.attributes.normal.count / 2)) < 0) { const I = Array.from(g.index.array); for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } g.setIndex(I); g.computeVertexNormals(); } return g; }
  D.grille = grille;
  const loft = (S, n) => grille(n, S.length - 1, (i, j) => pointS(S[j], i / n * 2 * PI), true);
  // membre : profil [t, rayon] le long de l'axe y (t 0 = premier point, 1 = second), hauteur 1 pour lien()
  const membre = (pf, n) => { const g = grille(n, pf.length - 1, (i, j) => { const a = i / n * 2 * PI; return [pf[j][1] * Math.cos(a), pf[j][0] - 0.5, pf[j][1] * Math.sin(a)]; }, true); return g; };
  // point de la surface à l'aplomb de x, devant (f = -1) ou derrière (f = 1), décalé de e
  const facade = (S, x, y, f, e) => { const s = interp(S, y), n = s[4] || 2, u = Math.min(0.999, Math.abs(x) / s[1]); return [x, y, (s[3] || 0) + f * (s[2] * Math.pow(1 - Math.pow(u, n), 1 / n) + (e || 0))]; };
  // bande plaquée sur la surface (fermeture, sangle) : xs(y) = centre
  function bande(S, xs, y0, y1, l, e, f, n) {
    const X = typeof xs === "function" ? xs : () => xs, N = n || 6;
    return grille(3, N, (i, j) => { const y = y0 + (y1 - y0) * j / N, x = X(y) + [-l, -l * 0.8, l * 0.8, l][f < 0 ? i : 3 - i] / 2; return facade(S, x, y, f, i === 0 || i === 3 ? -0.002 : e); });
  }
  D.surfaces = { interp, facade, bande, loft, membre };

  // ---------- ÉQUIPIER ----------
  const CORPS = [[-0.115, 0.05, 0.05, 0.01], [-0.095, 0.12, 0.095, 0.012, 2.2], [-0.04, 0.162, 0.125, 0.012, 2.3], [0.03, 0.163, 0.124, 0.01, 2.3], [0.12, 0.15, 0.11, 0.002, 2.3], [0.2, 0.147, 0.106, 0, 2.3], [0.3, 0.158, 0.112, 0, 2.3]];
  const BUSTE = [[0.18, 0.146, 0.104, 0, 2.3], [0.3, 0.156, 0.112, 0, 2.3], [0.42, 0.172, 0.12, 0.002, 2.3], [0.5, 0.19, 0.112, 0.004, 2.2], [0.555, 0.196, 0.088, 0.008, 2.1], [0.59, 0.158, 0.074, 0.01, 2], [0.615, 0.095, 0.066, 0.01, 2], [0.63, 0.067, 0.064, 0.008, 2], [0.655, 0.062, 0.062, 0.006, 2], [0.665, 0.058, 0.058, 0.006, 2]];
  const GILET = [[0.236, 0.15, 0.112, 0, 2.6], [0.24, 0.168, 0.13, 0, 2.7], [0.262, 0.172, 0.136, 0, 2.7], [0.31, 0.177, 0.143, 0, 2.7], [0.33, 0.175, 0.14, 0, 2.7], [0.336, 0.169, 0.134, 0, 2.7], [0.342, 0.175, 0.141, 0, 2.7], [0.385, 0.18, 0.147, 0, 2.7], [0.412, 0.179, 0.146, 0, 2.7],
    [0.418, 0.172, 0.139, 0, 2.7], [0.424, 0.179, 0.146, 0, 2.7], [0.465, 0.18, 0.146, 0, 2.6], [0.505, 0.173, 0.136, 0.002, 2.5], [0.545, 0.155, 0.117, 0.006, 2.3], [0.578, 0.126, 0.1, 0.01, 2.1], [0.6, 0.096, 0.086, 0.01, 2], [0.604, 0.082, 0.078, 0.01, 2]];
  const rainure = y => Math.abs(y - 0.336) < 0.003 || Math.abs(y - 0.418) < 0.003;
  const PIECES = {
    pant(n) { const L = new Lot(), f = n ? 18 : 10; L.ajoute(loft(CORPS, f), g1(1)); L.ajoute(bande(CORPS, 0, 0.17, 0.235, 0.27, 0.007, 1, 3), g1(0.55)); L.ajoute(bande(CORPS, 0, 0.17, 0.235, 0.27, 0.007, -1, 3), g1(0.55)); return L; },
    buste(n) { const L = new Lot(), f = n ? 18 : 10; L.ajoute(loft(BUSTE, f), g1(1)); for (const x of [-1, 1]) L.sphere(0.066, g1(1), { x: x * 0.182, y: 0.545, z: 0.004, sx: 0.98, sy: 1.02, sz: 1 }, n ? 12 : 8); return L; },
    gilet(n) {
      const L = new Lot(), f = n ? 24 : 12;
      L.ajoute(loft(n ? GILET : GILET.filter((s, i) => ![2, 4, 5, 6, 8, 9, 10].includes(i)), f), (x, y) => rainure(y) ? g1(0.35) : y < 0.238 || y > 0.603 ? g1(0.12) : g1(1));
      const noir = g1(0.09);
      L.ajoute(bande(GILET, 0, 0.245, 0.585, 0.014, 0.004, -1, n ? 9 : 4), noir);   // fermeture éclair
      if (n) L.boite(0.012, 0.03, 0.008, g1(0.05), { x: 0, y: 0.545, z: facade(GILET, 0, 0.545, -1, 0.008)[2] });
      for (const x of [-1, 1]) {   // sangles d'épaule (devant et dos) avec leurs boucles
        L.ajoute(bande(GILET, y => x * (0.098 - 0.15 * Math.max(0, y - 0.5)), 0.36, 0.585, 0.028, 0.005, -1, n ? 7 : 3), noir);
        L.ajoute(bande(GILET, y => x * (0.098 - 0.15 * Math.max(0, y - 0.5)), 0.5, 0.585, 0.028, 0.005, 1, n ? 4 : 2), noir);
        if (n) { const q = facade(GILET, x * 0.098, 0.425, -1, 0.009); L.boite(0.036, 0.022, 0.01, g1(0.2), { x: q[0], y: q[1], z: q[2] }); }
      }
      // ceinture ventrale et poche
      L.ajoute(grille(f, 1, (i, j) => { const y = 0.262 + j * 0.024; return pointS(interp(GILET, y), i / f * 2 * PI, 0.0045); }, true), noir);
      if (n) { L.boite(0.05, 0.034, 0.012, g1(0.2), { y: 0.274, z: facade(GILET, 0, 0.274, -1, 0.006)[2] });
        L.ajoute(grille(4, 4, (i, j) => { const y = 0.288 + j * 0.0275, x = 0.045 + i * 0.0165, b = i && i < 4 && j && j < 4; return facade(GILET, x, y, -1, b ? 0.013 : 0); }), g1(0.72)); L.boite(0.07, 0.007, 0.004, g1(0.12), { x: 0.077, y: 0.387, z: facade(GILET, 0.077, 0.387, -1, 0.012)[2], ry: -0.28 }); }
      return L;
    },
    // détails de couleur propre posés sur le gilet : sifflet, liserés réfléchissants, col, couteau (cachés avec le gilet)
    giletDet(n) {
      const L = new Lot(), R = C.reflechissant;
      for (const x of [-1, 1]) L.ajoute(bande(GILET, x * 0.098, 0.445, 0.485, 0.03, 0.0075, -1, 2), R);
      L.ajoute(grille(8, 1, (i, j) => { const x = -0.075 + i * 0.01875; return facade(GILET, x, 0.543 + j * 0.017, 1, 0.006); }), R, { sx: 1 });
      if (n) { const q = facade(GILET, -0.062, 0.47, -1, 0.014); L.cyl(0.0075, 0.0075, 0.034, C.sifflet, { x: q[0], y: q[1], z: q[2], rz: 0.15 }, 8); L.bout([[q[0], q[1] + 0.017, q[2]], [-0.075, 0.5, q[2] + 0.004], [-0.092, 0.51, q[2] + 0.008]], 0.002, C.sifflet, 6, 4); }
      return L;
    },
    // tête : visage, nez, oreilles, bouche, cheveux, cou
    tete(n, p) {
      const L = new Lot(), pe = lin(C.peaux[p % C.peaux.length]), ch = lin(C.cheveux[p % C.cheveux.length]), so = pe.map(v => v * 0.72), f = n ? 20 : 12;
      const forme = (x, y, z) => { const b = Math.max(0, -y - 0.15) / 0.85; return [x * 0.087 * (1 - 0.3 * b), y * 0.113, z * (z < 0 ? 0.097 : 0.1) * (1 - (z > 0 ? 0.28 : 0.08) * b) + (z < 0 ? -0.006 * b : 0)]; };
      const nv = n ? 14 : 9; L.ajoute(grille(f, nv, (i, j) => { const a = i / f * 2 * PI, b = PI - j / nv * PI; return forme(Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)); }, true), pe, { y: 0.77 });
      L.ajoute(grille(f, 6, (i, j) => { const a = i / f * 2 * PI, av = Math.max(0, -Math.sin(a)), b = (0.7 - 0.3 * av) * PI * (1 - j / 6); return [Math.sin(b) * Math.cos(a) * 0.094, Math.cos(b) * 0.117 + 0.003, Math.sin(b) * Math.sin(a) * 0.104 + 0.007]; }, true), ch, { y: 0.77 });   // cheveux
      L.ajoute(new T.ConeGeometry(0.017, 0.045, n ? 8 : 5), pe, { y: 0.765, z: -0.1, rx: -0.38, sx: 0.95, sz: 0.9 }); L.sphere(0.0125, pe, { y: 0.746, z: -0.108, sx: 1.15, sy: 0.8 }, 7);
      if (n) { for (const x of [-1, 1]) { L.sphere(0.02, so, { x: x * 0.088, y: 0.766, z: 0.008, sx: 0.4, sy: 1.2, sz: 0.8 }, 8); L.boite(0.026, 0.005, 0.006, ch, { x: x * 0.032, y: 0.801, z: -0.09, ry: -x * 0.35, rz: -x * 0.12 }); }
        L.sphere(0.02, C.levres, { y: 0.722, z: -0.0935, sx: 1.05, sy: 0.24, sz: 0.4 }, 8); }
      L.cyl(0.054, 0.05, 0.1, pe, { y: 0.672, z: 0.008 }, f > 12 ? 14 : 8);
      return L;
    },
    casque(n) {   // casque de foiler : coque, bord, aérations, visière courte, jugulaire, oreillettes
      const L = new Lot(), f = n ? 26 : 14, nv = n ? 10 : 6, bas = a => { const s = Math.sin(a); return s < 0 ? 0.5 - 0.02 * -s + 0.11 * (1 + s) : 0.61 - 0.02 * s; };
      const pt = (a, b, k) => [Math.sin(b) * Math.cos(a) * 0.112 * k, Math.cos(b) * 0.118 * k + 0.008, Math.sin(b) * Math.sin(a) * 0.123 * k + 0.004];
      L.ajoute(grille(f, nv, (i, j) => { const a = i / f * 2 * PI; return pt(a, bas(a) * PI * (1 - j / nv), 1.03); }, true), g1(1), { y: 0.785 });
      L.ajoute(grille(f, 2, (i, j) => { const a = i / f * 2 * PI, b = bas(a) * PI; return pt(a, b + [0.055, 0.035, -0.03][j], [0.97, 1.055, 1.055][j]); }, true), g1(0.12), { y: 0.785 });
      if (n) { for (const x of [-1, 0, 1]) for (const z of [-0.055, 0.0, 0.055]) { const b = Math.hypot(x * 0.36, z / 0.12) * 1.05, a = Math.atan2(z / 0.12, x * 0.36 || 1e-6), q = pt(a, b, 1.035); L.sphere(0.013, g1(0.06), { x: q[0], y: q[1] + 0.785, z: q[2], sx: 0.62, sy: 0.35, sz: 1.5 }, 7); }
        for (const x of [-1, 1]) { L.bout([[x * 0.106, 0.745, -0.004], [x * 0.086, 0.7, -0.03], [x * 0.04, 0.652, -0.07], [0, 0.646, -0.075]], 0.0045, g1(0.08), 9, 4); L.sphere(0.024, g1(0.14), { x: x * 0.114, y: 0.765, z: 0.006, sx: 0.4, sy: 1.15, sz: 0.95 }, 8); }
        L.ajoute(grille(8, 2, (i, j) => { const a = -PI / 2 + (i - 4) * 0.17, r = 0.121 + j * 0.017; return [Math.cos(a) * r * 0.95, 0.018 - j * 0.006 - (i - 4) ** 2 * 0.0006, Math.sin(a) * r]; }), g1(0.2), { y: 0.79 }); }
      return L;
    },
    casquette(n) {   // casquette de régate : calotte cousue, bouton, visière courbe, sangle arrière
      const L = new Lot(), f = n ? 24 : 12, nv = n ? 8 : 5;
      L.ajoute(grille(f, nv, (i, j) => { const a = i / f * 2 * PI, b = (0.5 + 0.045 * Math.max(0, Math.sin(a))) * PI * (1 - j / nv), k = 1 + (n && i % 4 === 0 ? -0.012 : 0); return [Math.sin(b) * Math.cos(a) * 0.1015 * k, Math.cos(b) * 0.112 * k + 0.02, Math.sin(b) * Math.sin(a) * 0.112 * k + 0.004]; }, true), g1(1), { y: 0.78 });
      L.sphere(0.008, g1(0.6), { y: 0.913, z: 0.004, sy: 0.6 }, 7);
      const vis = (e, s) => grille(n ? 12 : 6, 3, (i, j) => { const u = (i / (n ? 12 : 6) - 0.5) * 2, a = -PI / 2 + u * 1.02, r = 0.1 + j / 3 * (0.088 * Math.sqrt(1 - 0.75 * u * u)); return [Math.cos(a) * r * s, 0.012 - j * 0.006 - u * u * (0.012 + j * 0.006) + e, Math.sin(a) * r]; });
      L.ajoute(vis(0, 1), g1(0.95), { y: 0.785 }); L.ajoute(vis(0, -1), g1(0.45), { y: 0.7815 });
      return L;
    },
    lunettes(n) {   // lunettes enveloppantes et branches
      const L = new Lot(), f = n ? 14 : 8, g = grille(f, 3, (i, j) => { const u = (i / f - 0.5) * 2, a = -PI / 2 + u * 1.12, h = 0.021 * (1 - 0.45 * u * u * u * u) * (1 - 0.35 * Math.max(0, 1 - Math.abs(u) * 6)), r = [0.98, 1.075, 1.085, 1.0][j]; return [Math.cos(a) * 0.09 * r, [-1, -0.8, 0.8, 1][j] * h + 0.002, Math.sin(a) * 0.1015 * r]; });
      L.ajoute(g, g1(1), { y: 0.783 });
      for (const x of [-1, 1]) L.boite(0.005, 0.011, 0.075, g1(0.8), { x: x * 0.0905, y: 0.786, z: -0.012 });
      return L;
    },
    cuisse(n) { const L = new Lot(); L.ajoute(membre(n ? [[0, 0.084], [0.12, 0.087], [0.3, 0.085], [0.31, 0.08], [0.32, 0.084], [0.48, 0.08], [0.49, 0.075], [0.5, 0.079], [0.66, 0.074], [0.67, 0.069], [0.68, 0.072], [0.9, 0.062], [1, 0.058]] : [[0, 0.084], [0.3, 0.085], [0.68, 0.072], [1, 0.058]], n ? 12 : 8), n ? (x, y) => [0.31, 0.49, 0.67].some(v => Math.abs(y + 0.5 - v) < 0.004) ? g1(0.4) : g1(1) : g1(1)); return L; },
    tibia(n) { const L = new Lot(); L.ajoute(membre([[0, 0.056], [0.14, 0.058], [0.3, 0.061], [0.5, 0.055], [0.75, 0.043], [0.76, 0.049], [0.96, 0.05], [1, 0.046]], n ? 12 : 8), (x, y) => y > 0.255 ? g1(0.7) : g1(1)); return L; },
    genou(n) { const L = new Lot(); L.sphere(0.061, g1(1), {}, n ? 12 : 8); return L; },
    bras(n) { const L = new Lot(); L.ajoute(membre([[0, 0.057], [0.1, 0.059], [0.3, 0.054], [0.5, 0.049], [0.8, 0.041], [1, 0.04]], n ? 12 : 7), g1(1)); return L; },
    avbras(n) { const L = new Lot(); L.ajoute(membre(n ? [[0, 0.041], [0.2, 0.044], [0.5, 0.039], [0.88, 0.031], [0.885, 0.034], [0.96, 0.034], [1, 0.03]] : [[0, 0.041], [0.25, 0.043], [1, 0.03]], n ? 12 : 7), (x, y) => y > 0.383 ? g1(0.5) : g1(1)); return L; },
    coude(n) { const L = new Lot(); L.sphere(0.0415, g1(1), {}, n ? 10 : 7); return L; },
    // main gantée fermée sur un bout (y = dans le prolongement de l'avant-bras) : mitaines, bouts de doigts nus, montre
    main(n, p) {
      const L = new Lot(), pe = C.peaux[p % C.peaux.length], ga = C.gant;
      L.ajoute(loft([[-0.03, 0.026, 0.024, 0, 2.3], [-0.012, 0.031, 0.026, 0, 2.5], [0.02, 0.041, 0.024, 0, 2.8], [0.042, 0.04, 0.022, -0.004, 2.8], [0.05, 0.03, 0.014, -0.006, 2.5]], n ? 12 : 8), ga);
      if (n) {
        for (let i = 0; i < 4; i++) { const x = -0.03 + i * 0.02, r = 0.0105 - Math.abs(i - 1.4) * 0.0006; L.tige([x, 0.042, -0.006], [x, 0.052, -0.03], r, ga, 7); L.tige([x, 0.052, -0.03], [x * 0.95, 0.03, -0.044], r * 0.95, pe, 7); L.tige([x * 0.95, 0.03, -0.044], [x * 0.95, 0.008, -0.034], r * 0.9, pe, 7); L.sphere(r * 0.98, pe, { x, y: 0.052, z: -0.03 }, 6); L.sphere(r * 0.93, pe, { x: x * 0.95, y: 0.03, z: -0.044 }, 6); }
        L.tige([0.034, 0.0, -0.008], [0.036, 0.022, -0.034], 0.0115, ga, 7); L.tige([0.036, 0.022, -0.034], [0.018, 0.032, -0.052], 0.0105, pe, 7); L.sphere(0.0105, pe, { x: 0.018, y: 0.032, z: -0.052 }, 6);
        L.boite(0.05, 0.004, 0.02, C.harnais, { x: 0, y: 0.018, z: 0.024 });
        if (p % 2 === 0) { L.cyl(0.0335, 0.0335, 0.018, C.noir, { y: -0.045 }, 12); L.boite(0.03, 0.026, 0.01, C.ecran, { y: -0.045, z: 0.034 }); }   // montre de régate
      } else L.sphere(0.03, pe, { y: 0.032, z: -0.028, sx: 1.2, sy: 0.75, sz: 0.7 }, 7);
      return L;
    },
    // bottillon : tige néoprène, semelle claire, renfort de rappel sur le dessus (centre = ancien pied de 26 cm, pointe vers -z)
    botte(n) {
      const L = new Lot(), f = n ? 12 : 8, S = [[0.125, 0.026, 0.024, 0.0], [0.115, 0.038, 0.036, 0.002], [0.07, 0.044, 0.044, 0.006], [0.02, 0.046, 0.041, 0.002], [-0.04, 0.05, 0.034, -0.006], [-0.095, 0.047, 0.027, -0.013], [-0.13, 0.033, 0.02, -0.02], [-0.145, 0.012, 0.01, -0.024]];
      L.ajoute(grille(f, S.length - 1, (i, j) => { const a = i / f * 2 * PI, s = S[j]; return [Math.cos(a) * s[1], Math.max(-0.034, Math.sin(a) * s[2] + s[3]), s[0]]; }, true), C.neoprene);
      L.sphere(0.05, C.neoprene, { y: 0.03, z: 0.066, sx: 0.98, sy: 1.1 }, f);
      const se = [[0.128, 0.03], [0.1, 0.044], [0.03, 0.045], [-0.04, 0.052], [-0.1, 0.049], [-0.137, 0.033], [-0.152, 0.012]];
      L.ajoute(grille(4, se.length - 1, (i, j) => [[-1, -0.96, 0, 0.96, 1][i] * se[j][1], [-0.026, -0.043, -0.044, -0.043, -0.026][i], se[j][0]]), C.semelle); L.ajoute(grille(4, se.length - 1, (i, j) => [[1, 0.96, 0, -0.96, -1][i] * se[j][1], [-0.026, -0.03, -0.03, -0.03, -0.026][i], se[j][0]]), C.semelle);
      if (n) for (let i = 0; i < 3; i++) L.boite(0.062 - i * 0.006, 0.006, 0.014, C.harnais, { y: 0.036 - i * 0.012, z: 0.0 - i * 0.03, rx: -0.33 });
      for (let i = 2; i < L.P.length; i += 3) L.P[i] -= 0.036;   // la cheville tombe à l'aplomb de la jambe
      return L;
    },
    // harnais de trapèze / sangle-culotte : crochet, plaque, bretelles
    harnais(n) { const L = new Lot(); L.boite(0.12, 0.05, 0.016, C.harnais, { y: 0.1, z: -0.121 }); L.boite(0.05, 0.028, 0.012, C.inox, { y: 0.1, z: -0.132 }); if (n) L.bout([[0, 0.112, -0.137], [0, 0.112, -0.162], [0, 0.092, -0.168], [0, 0.082, -0.152]], 0.0055, C.inox, 8, 6); for (const x of [-1, 1]) L.boite(0.05, 0.07, 0.012, C.sangle, { x: x * 0.1, y: 0.09, z: -0.1, ry: -x * 0.55 }); return L; },
    radio() { const L = new Lot(); L.boite(0.05, 0.085, 0.028, C.radio, { x: 0.11, y: 0.45, z: 0.13, ry: 0.35 }); L.cyl(0.004, 0.003, 0.09, C.noir, { x: 0.125, y: 0.53, z: 0.125 }, 5); L.cyl(0.028, 0.028, 0.16, C.bouteille, { x: -0.115, y: 0.335, z: 0.105, rz: 0.12 }, 10); L.cyl(0.012, 0.012, 0.04, C.noir, { x: -0.124, y: 0.43, z: 0.105, rz: 0.12 }, 8); return L; }
  };
  // geo("gilet", niveau, variante) : géométrie partagée, construite une seule fois ; niveau 1 = le joueur, 0 = les autres bateaux
  D.geo = function (nom, niveau, v) { const k = nom + "|" + (niveau ? 1 : 0) + "|" + (v || 0); return cache[k] || (cache[k] = PIECES[nom](niveau ? 1 : 0, v || 0).geometrie()); };

  // ---------- dossard : panneau blanc au dos du gilet, nation et numéro ----------
  let geoDos = null; const texDos = {};
  D.geoDossard = function () {
    if (geoDos) return geoDos;
    const nu = 8, nv = 6, g = grille(nu, nv, (i, j) => facade(GILET, 0.112 - i / nu * 0.224, 0.312 + j / nv * 0.205, 1, 0.009)), uv = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) uv.push(1 - i / nu, j / nv);
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); return (geoDos = g);
  };
  D.texDossard = function (nation, numero) {
    const cle = nation + "|" + numero; if (texDos[cle]) return texDos[cle];
    const cv = document.createElement("canvas"); cv.width = 256; cv.height = 224; const c = cv.getContext("2d");
    c.fillStyle = C.dossard; c.fillRect(0, 0, 256, 224); c.strokeStyle = C.dossardTrait; c.lineWidth = 6; c.strokeRect(6, 6, 244, 212);
    c.fillStyle = C.dossardTexte; c.textAlign = "center"; c.textBaseline = "middle"; c.font = "800 58px Arial, sans-serif"; c.fillText(nation || "", 128, 58, 220); c.font = "800 116px Arial, sans-serif"; c.fillText(String(numero == null ? "" : numero), 128, 146, 222);
    const t = new T.CanvasTexture(cv); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return (texDos[cle] = t);
  };

  // =================================================================
  // DÉCO DE COQUE : l'autocollant épouse la vraie forme de la coque (mêmes fonctions w, d, h que coqueLoft)
  // =================================================================
  // point du flanc : s = 0 (étrave) à 1 (tableau), v = 0 (livet) à 1 (fond), côté sx, décalé de e vers l'extérieur
  const flanc = (H, s, v, sx, e) => { const ex = H.ex ? H.ex(s) : 0.65, ca = Math.pow(Math.max(0, Math.min(1, v)), 1 / ex), sa = Math.sqrt(Math.max(0, 1 - ca * ca)), hh = H.h(s), dd = H.d(s); return [(H.x0 || 0) + sx * (H.w(s) * Math.pow(sa, ex) + (e || 0)), hh - (hh + dd) * v - (e || 0) * v, -H.L / 2 + s * H.L]; };
  // plusieurs flancs dans un seul maillage texturé : R = [{ H, sx, s0, s1, v0, v1 }] ; le texte se lit dans le bon sens des deux bords
  D.decoFlancs = function (R, tex, o, opts) {   // tex(o) : refaite quand le profil change (userData.tex)
    const P = [], U = [], I = [], nu = (opts && opts.nu) || 20, nv = 4;
    for (const r of R) {
      const b = P.length / 3, v0 = typeof r.v0 === "function" ? r.v0 : () => r.v0, v1 = typeof r.v1 === "function" ? r.v1 : () => r.v1;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const k = i / nu, q = r.s0 + (r.s1 - r.s0) * k; P.push(...flanc(r.H, q, v0(q) + (v1(q) - v0(q)) * j / nv, r.sx, 0.004 * (r.H.k || 1))); U.push(r.sx > 0 ? 1 - k : k, 1 - j / nv); }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * (nu + 1) + i, c = a + nu + 1; r.sx > 0 ? I.push(a, a + 1, c, a + 1, c + 1, c) : I.push(a, c, a + 1, a + 1, c, c + 1); }
    }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
    const m = new T.Mesh(g, new T.MeshStandardMaterial({ map: tex(o), transparent: true, roughness: 0.34, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false })); m.receiveShadow = true; m.userData.detail = false; m.userData.tex = tex; return m;
  };
  const coul = (c, d) => "#" + new T.Color(c != null ? c : d || "#1D58B0").getHexString();
  // ---------- LIVRÉE d'une écurie (carrière F50) : L = { c1, c2, motif, nom } ; peinte dans le rectangle (x, y, w, h)
  D.motif = function (c, L, x, y, w, h) {
    const a = L.c1 || "#1D58B0", b = L.c2 || "#FFFFFF"; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = a; c.fillRect(x, y, w, h); c.fillStyle = b;
    const P = p => { c.beginPath(); p.forEach((q, i) => c[i ? "lineTo" : "moveTo"](x + q[0] * w, y + q[1] * h)); c.fill(); };
    if (L.motif === "bandes") { P([[0, 0.62], [1, 0.3], [1, 0.42], [0, 0.74]]); P([[0, 0.82], [1, 0.5], [1, 0.55], [0, 0.87]]); }
    else if (L.motif === "eclair") P([[0, 0.55], [0.42, 0.2], [0.36, 0.46], [1, 0.12], [0.5, 0.72], [0.56, 0.48], [0, 0.85]]);
    else if (L.motif === "vagues") for (let k = 0; k < 3; k++) { c.beginPath(); for (let i = 0; i <= 40; i++) c.lineTo(x + i / 40 * w, y + h * (0.32 + k * 0.24 + 0.07 * Math.sin(i / 40 * 14 + k * 1.7))); for (let i = 40; i >= 0; i--) c.lineTo(x + i / 40 * w, y + h * (0.4 + k * 0.24 + 0.07 * Math.sin(i / 40 * 14 + k * 1.7 + 0.5))); c.fill(); }
    else if (L.motif === "damier") { const t = Math.min(w, h) / 4, nx = Math.ceil(w / t); for (let i = 0; i < nx; i++) for (let j = 0; j < Math.ceil(h / t); j++) if ((i + j) % 2 && i / nx > 0.35 + 0.1 * (j % 3)) c.fillRect(x + i * t, y + j * t, t + 0.5, t + 0.5); }
    else if (L.motif === "fondu") { const g = c.createLinearGradient(x, y + h, x + w, y); g.addColorStop(0.15, a); g.addColorStop(0.95, b); c.fillStyle = g; c.fillRect(x, y, w, h); }
    else if (L.motif === "diagonale") { P([[0.3, 0], [0.62, 0], [0.42, 1], [0.1, 1]]); P([[0.72, 0], [0.78, 0], [0.58, 1], [0.52, 1]]); }
    else if (L.motif === "etoile") for (let k = 0; k < 9; k++) { const r = h * (0.2 - 0.012 * k), cx = x + w * (0.05 + k * 0.115), cy = y + h * (k % 2 ? 0.72 : 0.32); c.beginPath(); for (let i = 0; i < 10; i++) { const q = i % 2 ? r * 0.42 : r, t = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(cx + q * Math.cos(t), cy + q * Math.sin(t)); } c.fill(); }
    else if (L.motif === "soleil") for (let k = 0; k < 9; k++) { const t = Math.PI * (k / 9), u = Math.PI * ((k + 0.5) / 9), R = Math.hypot(w, h); c.beginPath(); c.moveTo(x + w * 0.5, y + h); c.lineTo(x + w * 0.5 - R * Math.cos(t), y + h - R * Math.sin(t)); c.lineTo(x + w * 0.5 - R * Math.cos(u), y + h - R * Math.sin(u)); c.fill(); }
    else if (L.motif === "brise") { P([[0, 1], [0.18, 0.35], [0.26, 1]]); P([[0.24, 0], [0.44, 0], [0.36, 0.7]]); P([[0.42, 1], [0.6, 0.3], [0.66, 1]]); P([[0.66, 0], [0.88, 0], [0.76, 0.62]]); P([[0.84, 1], [1, 0.4], [1, 1]]); }
    else if (L.motif === "lignes") for (let k = 0; k < 6; k++) c.fillRect(x, y + h * (0.12 + k * 0.15), w, h * 0.035);
    c.restore();
  };
  // couleur de texte lisible sur une couleur
  D.surCouleur = k => { const q = new T.Color(k); return q.r * 0.3 + q.g * 0.59 + q.b * 0.11 > 0.6 ? C.noir : C.blanc; };
  // flanc de F50 aux couleurs de l'écurie : motif sur toute la longueur, nom en grand, nation et numéro
  D.flancEcurie = function (o, opts) {
    const L = o.livree, W = opts.W || 2048, H = opts.H || 176, cv = document.createElement("canvas"); cv.width = W; cv.height = H; const c = cv.getContext("2d"); D.motif(c, L, 0, 0, W, H);
    c.textBaseline = "middle"; c.textAlign = "left"; c.lineJoin = "round"; const t1 = D.surCouleur(L.c1), y = H * 0.42; c.font = "italic 900 " + Math.round(H * 0.6) + "px Arial, sans-serif"; c.lineWidth = H * 0.09; c.strokeStyle = L.c1; const n = String(L.nom || "").toUpperCase(), w = Math.min(W * 0.52, c.measureText(n).width);
    c.strokeText(n, W * 0.1, y, W * 0.52); c.fillStyle = t1; c.fillText(n, W * 0.1, y, W * 0.52); let x = W * 0.1 + w + W * 0.04; const s = (o.nation || "FRA").slice(0, 3) + " " + String(o.numero || "1").slice(0, 6); c.font = "800 " + Math.round(H * 0.34) + "px Arial, sans-serif"; c.lineWidth = H * 0.07; c.strokeText(s, x, y); c.fillText(s, x, y);
    x += c.measureText(s).width + W * 0.015; const dr = o.drapeau || ["#1f4fbf", "#ffffff", "#e0242c"], fw = H * 0.5, fh = H * 0.32; dr.forEach((k, i) => { c.fillStyle = k; if (o.drapeauHoriz) c.fillRect(x, y - fh / 2 + i * fh / dr.length, fw, fh / dr.length + 0.5); else c.fillRect(x + i * fw / dr.length, y - fh / 2, fw / dr.length + 0.5, fh); });
    const t = new T.CanvasTexture(cv); t.encoding = T.sRGBEncoding; t.anisotropy = 8; return t;
  };
  // texture de flanc : double bande couleur du gilet qui s'affine vers l'étrave, série, nation, numéro, drapeau
  D.texFlanc = function (o, nom, opts) {
    opts = opts || {}; const W = opts.W || 1024, H = opts.H || 128, cv = document.createElement("canvas"); cv.width = W; cv.height = H; const c = cv.getContext("2d"), col = coul(o.gilet), fonce = opts.fonce;
    c.fillStyle = col; c.beginPath(); c.moveTo(0, H * 0.9); c.lineTo(W, H * 0.62); c.lineTo(W, H * 0.98); c.lineTo(0, H * 0.99); c.fill();
    c.fillStyle = fonce ? C.blanc : C.encre; c.beginPath(); c.moveTo(0, H * 0.84); c.lineTo(W, H * 0.5); c.lineTo(W, H * 0.57); c.lineTo(0, H * 0.87); c.fill();
    c.globalAlpha = 0.9; c.fillStyle = col; for (let i = 0; i < 4; i++) { const x = W * (0.86 + i * 0.03); c.beginPath(); c.moveTo(x, H * 0.12); c.lineTo(x + W * 0.012, H * 0.12); c.lineTo(x - W * 0.006, H * 0.46); c.lineTo(x - W * 0.018, H * 0.46); c.fill(); } c.globalAlpha = 1;
    const nat = String(o.nation || "FRA").slice(0, 3).toUpperCase(), num = String(o.numero || "206").slice(0, 6), y = H * 0.36;
    c.textBaseline = "middle"; c.textAlign = "left"; c.fillStyle = fonce ? C.blanc : C.noir; c.font = "900 " + Math.round(H * 0.5) + "px Arial, sans-serif"; let x = W * 0.13; c.fillText(nat + " " + num, x, y); x += c.measureText(nat + " " + num).width + W * 0.02;
    const fw = H * 0.62, fh = H * 0.4, dr = o.drapeau || ["#1f4fbf", "#ffffff", "#e0242c"]; dr.forEach((k, i) => { c.fillStyle = k; if (o.drapeauHoriz) c.fillRect(x, y - fh / 2 + i * fh / dr.length, fw, fh / dr.length + 0.5); else c.fillRect(x + i * fw / dr.length, y - fh / 2, fw / dr.length + 0.5, fh); });
    c.strokeStyle = "rgba(0,0,0,.35)"; c.lineWidth = 2; c.strokeRect(x, y - fh / 2, fw, fh); x += fw + W * 0.05;
    c.font = "italic 800 " + Math.round(H * 0.46) + "px Arial, sans-serif"; c.fillStyle = col; c.fillText(nom, x, y); x += c.measureText(nom).width + W * 0.02; c.fillStyle = fonce ? "rgba(255,255,255,.7)" : "rgba(20,25,30,.6)"; c.font = "700 " + Math.round(H * 0.15) + "px Arial, sans-serif"; if (opts.sous) c.fillText(opts.sous, x, y + H * 0.1);
    const t = new T.CanvasTexture(cv); t.encoding = T.sRGBEncoding; t.anisotropy = 8; return t;
  };
  // bande de couleur unie qui suit la coque (carène, flottaison) dans un lot
  function ceinture(L, H, v0, v1, k, e, s0, s1, n) { for (const sx of [-1, 1]) { const g = grille(n || 26, 2, (i, j) => { const q = (s0 || 0.002) + ((s1 || 1) - (s0 || 0.002)) * i / (n || 26); return flanc(H, q, v0(q) + (v1(q) - v0(q)) * j / 2, sx, e); }); if (sx < 0) L.ajoute(g, k); else { const I = Array.from(g.index.array); for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } g.setIndex(I); g.computeVertexNormals(); L.ajoute(g, k); } } }

  // petites pièces d'accastillage réutilisées partout
  const TAQ = ["boutRouge", "boutBleu", "boutVert", "boutJaune", "boutBlanc"];
  function taquet(L, x, y, z, ry, k) { L.boite(0.05, 0.012, 0.036, C.noir, { x, y: y + 0.006, z, ry }); for (const d of [-0.012, 0.012]) L.cyl(0.0095, 0.0095, 0.02, C.gris, { x: x + d * Math.cos(ry || 0), y: y + 0.02, z: z - d * Math.sin(ry || 0) }, 7); L.boite(0.03, 0.006, 0.04, C[k], { x, y: y + 0.033, z, ry }); }
  function poulie(L, x, y, z, r, ry, rz) { L.cyl(r, r, r * 0.55, C.noir, { x, y, z, ry: ry || 0, rz: rz == null ? PI / 2 : rz }, 12); L.cyl(r * 0.55, r * 0.55, r * 0.7, C.inox, { x, y, z, ry: ry || 0, rz: rz == null ? PI / 2 : rz }, 8); }
  function trappe(L, x, y, z, r) { L.cyl(r, r, 0.012, C.gris, { x, y: y + 0.005, z }, 18); L.cyl(r * 0.8, r * 0.8, 0.016, C.caisson, { x, y: y + 0.006, z }, 16); L.boite(r * 1.1, 0.008, r * 0.16, C.gris, { x, y: y + 0.016, z, ry: 0.5 }); }
  function manille(L, x, y, z, r) { L.tore(r, r * 0.22, C.inox, { x, y, z, ry: PI / 2 }, 10); }
  function rouleau(L, x, y, z, r, k, n) { for (let i = 0; i < (n || 4); i++) L.tore(r * (1 - i * 0.12), 0.0055, C[k], { x: x + 0.01 * Math.sin(i * 2), y: y + 0.006 + i * 0.008, z: z + 0.012 * Math.cos(i * 2.3), rx: PI / 2 + 0.06 * Math.sin(i * 3), sx: 1.25 }, 16); }   // écoute lovée au fond
  function ecran(L, x, y, z, ry, l, h, rx) { L.boite(l, h, 0.03, C.noir, { x, y, z, ry, rx, ordre: "YXZ" }); const f = 0.017; L.boite(l * 0.82, h * 0.7, 0.004, C.ecran, { x: x + Math.sin(ry || 0) * f, y, z: z + Math.cos(ry || 0) * f, ry, rx, ordre: "YXZ" }); for (let i = 0; i < 3; i++) L.boite(l * 0.13, h * 0.34, 0.005, C.ecranTexte, { x: x + Math.sin(ry || 0) * f + Math.cos(ry || 0) * (i - 1) * l * 0.22, y, z: z + Math.cos(ry || 0) * f - Math.sin(ry || 0) * (i - 1) * l * 0.22, ry, rx, ordre: "YXZ" }); }
  // panneau antidérapant plaqué sur le pont : contour arrondi, grain par petites rayures
  function antiderapant(L, yP, x0, x1, z0, z1, k, wMax, n) {
    const g = grille(4, n || 6, (i, j) => { const z = z0 + (z1 - z0) * j / (n || 6), lim = wMax ? wMax(z) : 9, a = Math.max(-lim, Math.min(lim, x0)), b = Math.max(-lim, Math.min(lim, x1)), x = b + (a - b) * i / 4; return [x, yP(x, z) + 0.004, z]; });
    L.ajoute(versHaut(g), k || C.antiderapant);
  }
  D.outils = { taquet, poulie, trappe, manille, rouleau, ecran, antiderapant, ceinture, flanc };

  const pose = (parent, L, r) => { if (L.vide) return null; const m = new T.Mesh(L.geometrie(), D.matiere({ roughness: r || 0.55 })); m.castShadow = true; m.receiveShadow = true; m.userData.detail = false; parent.add(m); return m; };
  const T_ = TAQ;

  // ---------- ILCA ----------
  D.ilca = function (B, root, o, H) {
    const n = !o.leger, L = new Lot(), yD = (x, z) => { const s = (z + H.L / 2) / H.L, w = H.w(s); return H.h(s) + 0.03 * (1 - (x / w) ** 2); };
    const nom = o.serie || "ILCA 6";
    const deco = D.decoFlancs([-1, 1].map(sx => ({ H, sx, s0: 0.1, s1: 0.8, v0: 0.07, v1: q => 0.62 - 0.05 * q })), q => D.texFlanc(q, nom, { sous: "CLASSE INTERNATIONALE" }), o); root.add(deco); B.decoF = deco;
    if (!n) return;
    // compas électronique sur le mât, élastique de dérive, écoute lovée, gourde, sac étanche, poignées de portage, plaque de jauge
    ecran(L, 0, B.yPont + 0.42, B.zMat + 0.06, 0, 0.13, 0.075, -0.25); L.tore(0.036, 0.008, C.noir, { y: B.yPont + 0.42, z: B.zMat, rx: PI / 2 }, 12);
    L.bout([[0, yD(0, -1.98) + 0.004, -1.98], [0.012, yD(0, -1.4) + 0.012, -1.4], [0.05, B.yPont + 0.03, B.zMat - 0.06], [0.03, yD(0, -0.7) + 0.05, -0.72]], 0.004, C.boutNoir, 16, 5);
    rouleau(L, 0.07, B.yFond + 0.016, 0.42, 0.085, "boutBleu", 5); L.bout([[0.0, B.yFond + 0.06, -0.1], [0.1, B.yFond + 0.02, 0.05], [0.02, B.yFond + 0.025, 0.2], [0.13, B.yFond + 0.03, 0.36]], 0.006, C.boutBleu, 14, 5);
    L.cyl(0.034, 0.034, 0.17, C.bouteille, { x: -0.13, y: B.yFond + 0.05, z: -0.06, rx: PI / 2, rz: 0.2 }, 12); L.cyl(0.016, 0.016, 0.04, C.noir, { x: -0.13, y: B.yFond + 0.05, z: -0.165, rx: PI / 2 }, 8);
    trappe(L, 0, B.yFond + 0.016, 0.68, 0.052);
    for (const sx of [-1, 1]) {
      // rail de main au bord du cockpit, bande d'usure du livet, filoir de barre d'écoute, pontet
      L.bout([[sx * 0.275, yD(0.27, -0.2) + 0.012, -0.2], [sx * 0.285, yD(0.27, 0.3) + 0.018, 0.3], [sx * 0.27, yD(0.27, 0.86) + 0.012, 0.86]], 0.009, C.gris, 14, 6);
      antiderapant(L, yD, sx * 0.33, sx * 0.64, -0.3, 1.45, C.antiderapant, z => H.w((z + H.L / 2) / H.L) - 0.035, 10);
      for (let i = 0; i < 9; i++) L.boite(0.22, 0.003, 0.006, C.gris, { x: sx * 0.47, y: yD(0.47, -0.2 + i * 0.18) + 0.007, z: -0.2 + i * 0.18, rz: -sx * 0.05 });
      poulie(L, sx * 0.4, yD(0.4, 2.02) + 0.03, 2.03, 0.02, 0.5); manille(L, sx * 0.08, yD(0, 1.75) + 0.012, 1.75, 0.014);
    }
    antiderapant(L, yD, -0.3, 0.3, 1.0, 1.95, C.antiderapant, null, 5);
    for (let i = 0; i < 3; i++) taquet(L, -0.2 + i * 0.2, yD(0, -0.36) + 0.012, -0.32, PI / 2, T_[i]);
    L.boite(0.1, 0.05, 0.006, C.inox, { x: -0.25, y: H.h(1) - 0.07, z: H.L / 2 + 0.004 }); L.boite(0.07, 0.012, 0.008, C.noir, { x: -0.25, y: H.h(1) - 0.07, z: H.L / 2 + 0.005 });
    L.cyl(0.022, 0.022, 0.02, C.noir, { x: 0.3, y: H.h(1) - 0.07, z: H.L / 2 + 0.004, rx: PI / 2 }, 12);
    pose(root, L);
  };

  // ---------- 470 ----------
  const DOUBLE = {};
  DOUBLE["470"] = function (B, pl, o, H, S) {
    const n = !o.leger, L = new Lot(), sD = z => (z + H.L / 2) / H.L, yD = (x, z) => H.h(sD(z)) + 0.02 * (1 - Math.min(1, (x / H.w(sD(z))) ** 2)), zM = S.mat, wm = z => H.w(sD(z));
    pl.add(B.decoF = D.decoFlancs([-1, 1].map(sx => ({ H, sx, s0: 0.1, s1: 0.82, v0: 0.05, v1: 0.55 })), q => D.texFlanc(q, "470", { sous: "CLASSE INTERNATIONALE" }), o));
    antiderapant(L, yD, -0.7, 0.7, zM - 1.1, zM + 0.1, C.antiderapant, z => wm(z) - 0.09, 6);
    for (const sx of [-1, 1]) {
      antiderapant(L, yD, sx * 0.62, sx * 0.82, zM + 0.3, 2.1, C.antiderapant, z => wm(z) - 0.03, 10);
      L.boite(0.2, 0.2, 1.9, C.caisson, { x: sx * 0.56, y: 0.2, z: 0.95 });   // caissons latéraux
      L.boite(0.05, 0.012, 0.9, C.pad, { x: sx * 0.79, y: yD(0.78, 0.35) + 0.01, z: 0.4 });   // bande de trapèze
    }
    if (!n) { pose(pl, L); return; }
    for (const sx of [-1, 1]) {
      trappe(L, sx * 0.45, 0.2, 1.4, 0.05); trappe(L, sx * 0.36, yD(0.36, zM - 0.55) + 0.004, zM - 0.55, 0.06);
      // sac à spi, écoutes de foc et de spi, taquets de réglage colorés, filoirs, poignée et anneau de trapèze
      L.ajoute(new T.SphereGeometry(0.16, 10, 8), C.sac, { x: sx * 0.33, y: 0.3, z: zM + 0.45, sx: 0.75, sy: 0.8, sz: 1.5 }); L.bout([[sx * 0.25, 0.42, zM + 0.3], [sx * 0.42, 0.42, zM + 0.35], [sx * 0.42, 0.42, zM + 0.6], [sx * 0.25, 0.42, zM + 0.62]], 0.008, C.boutNoir, 10, 5);
      L.bout([[sx * 0.5, 0.41, 0.2], [sx * 0.36, 0.33, 0.45], [sx * 0.2, 0.12, 0.7], [sx * 0.26, 0.09, 1.0]], 0.0055, C.boutBleu, 14, 5); L.bout([[sx * (wm(1.9) - 0.05), 0.41, 1.9], [sx * 0.72, 0.415, 1.2], [sx * 0.4, 0.2, 0.9], [sx * 0.2, 0.09, 1.2]], 0.005, C.boutVert, 14, 5);
      for (let i = 0; i < 4; i++) taquet(L, sx * 0.66, yD(0.66, 0.0 + i * 0.13) + 0.006, 0.02 + i * 0.13, 0, T_[i]);
      poulie(L, sx * (wm(1.95) - 0.05), yD(0.6, 1.95) + 0.03, 1.95, 0.028); poulie(L, sx * 0.5, 0.42, 0.2, 0.024);
      L.boite(0.02, 0.09, 0.03, C.inox, { x: sx * 0.8, y: yD(0.8, zM + 0.25) + 0.03, z: zM + 0.25 });
      L.boite(0.24, 0.1, 0.012, C.noir, { x: sx * 0.3, y: 0.14, z: H.L / 2 + 0.004 });   // volets de tableau
      L.boite(0.09, 0.03, 0.5, C.sangle, { x: sx * 0.24, y: 0.125, z: 1.0 });
    }
    rouleau(L, 0.05, 0.07, 1.35, 0.09, "boutRouge", 5); L.cyl(0.036, 0.036, 0.19, C.bouteille, { x: -0.2, y: 0.11, z: 0.25, rz: PI / 2 }, 12);
    ecran(L, 0, 0.44 + 0.55, zM + 0.075, 0, 0.16, 0.085, -0.2); L.boite(0.3, 0.05, 0.14, C.caisson, { y: 0.36, z: zM + 0.12 });
    for (let i = 0; i < 4; i++) { L.bout([[(-0.06 + i * 0.04) * 0.6, 0.42, zM + 0.06], [-0.06 + i * 0.04, 0.38, zM + 0.2], [-0.05 + i * 0.033, 0.37, zM + 0.32]], 0.0045, C[T_[i]], 8, 5); poulie(L, -0.06 + i * 0.04, 0.4, zM + 0.14, 0.014); }
    L.bout([[-0.5, 0.44, H.L / 2 - 0.12], [0, 0.62, H.L / 2 - 0.16], [0.5, 0.44, H.L / 2 - 0.12]], 0.006, C.boutBlanc, 12, 5);   // patte d'oie d'écoute
    for (const y of [0.12, 0.3]) L.boite(0.05, 0.035, 0.1, C.inox, { y, z: H.L / 2 + 0.03 }); manille(L, 0, yD(0, -H.L / 2 + 0.08) + 0.02, -H.L / 2 + 0.1, 0.022);
    pose(pl, L);
  };

  // ---------- NACRA 17 ----------
  DOUBLE["Nacra 17"] = function (B, pl, o, H, S) {
    const n = !o.leger, L = new Lot(), E = S.ecart, Hs = [-1, 1].map(sx => Object.assign({}, H, { x0: sx * E })), yT = 0.475, x1 = E - 0.17;
    pl.add(B.decoF = D.decoFlancs(Hs.flatMap(h => [-1, 1].map(sx => ({ H: h, sx, s0: 0.06, s1: 0.62, v0: 0.16, v1: 0.66 }))), q => D.texFlanc(q, "NACRA 17", { sous: "CATAMARAN MIXTE" }), o));
    // filet cousu : laizes, mailles, œillets et laçage, sangles de rappel, poche à bouts
    for (let i = 0; i <= 8; i++) L.boite(0.007, 0.004, 2.36, i % 4 === 0 ? C.filetCouture : C.filet, { x: -x1 + i / 8 * 2 * x1, y: yT + 0.003, z: 0.4 });
    for (let i = 0; i <= 10; i++) L.boite(2 * x1, 0.004, 0.007, i % 5 === 0 ? C.filetCouture : C.filet, { y: yT + 0.003, z: -0.78 + i * 0.236 });
    for (const sx of [-1, 1]) {
      L.boite(0.055, 0.012, 2.1, C.sangle, { x: sx * 0.42, y: yT + 0.045, z: 0.45 }); L.boite(0.07, 0.022, 0.7, C.pad, { x: sx * 0.42, y: yT + 0.05, z: 0.55 });
      L.ajoute(versHaut(grille(4, 8, (i, j) => { const z = -0.2 + j * 0.27, s = (z + H.L / 2) / H.L, u = i / 2 - 1; return [sx * E + u * H.w(s) * 0.99, H.h(s) + 0.034 - 0.022 * u * u, z]; })), C.pad);   // pads EVA des coques
      if (n) for (let i = 0; i < 8; i++) { L.boite(0.17, 0.004, 0.012, C.padRainure, { x: sx * E, y: H.h(0.6) + 0.036, z: -0.1 + i * 0.25 }); L.bout([[sx * x1, yT, -0.7 + i * 0.28], [sx * (E - 0.1), yT + 0.01, -0.63 + i * 0.28], [sx * x1, yT, -0.56 + i * 0.28]], 0.0035, C.boutBlanc, 6, 4); }
    }
    // chaussette de spi et bout-dehors
    const zT = S.foc.tack - 0.55; L.tige([0, 0.5, S.mat], [0, 0.42, zT], 0.026, C.carbone, 10); L.ajoute(new T.CylinderGeometry(0.075, 0.1, 1.3, 12), C.sac, { y: 0.56, z: S.mat - 0.75, rx: PI / 2 }); L.tore(0.13, 0.014, C.noir, { y: 0.56, z: S.mat - 1.42 }, 18);
    if (n) {
      L.ajoute(new T.SphereGeometry(0.11, 10, 7), C.sac, { x: 0, y: yT + 0.07, z: S.mat + 0.45, sx: 1.1, sy: 0.6, sz: 2.6 });
      for (let i = 0; i < 6; i++) { const x = -0.45 + i * 0.18; taquet(L, x, 0.555, S.mat + 0.0, PI / 2, T_[i % 5]); L.bout([[x, 0.57, S.mat + 0.03], [x * 1.05, yT + 0.02, S.mat + 0.3], [x * 1.3 + 0.03, yT + 0.012, S.mat + 0.75]], 0.0045, C[T_[i % 5]], 9, 5); }
      rouleau(L, 0.62, yT + 0.008, 1.15, 0.11, "boutRouge", 5); rouleau(L, -0.62, yT + 0.008, 0.5, 0.09, "boutVert", 4); L.cyl(0.036, 0.036, 0.19, C.bouteille, { x: -0.15, y: yT + 0.045, z: 1.35, rz: PI / 2, ry: 0.4 }, 12);
      ecran(L, 0, 1.25, S.mat + 0.085, 0, 0.16, 0.09, -0.2); L.bout([[-0.9, 0.5, 1.66], [-0.4, 0.44, 1.76], [0.4, 0.44, 1.76], [0.9, 0.5, 1.66]], 0.012, C.boutJaune, 12, 6);   // bout de redressage
      for (const sx of [-1, 1]) { trappe(L, sx * E, H.h(0.28) + 0.024, -1.2, 0.06); manille(L, sx * E, H.h(0.02) + 0.01, -H.L / 2 + 0.2, 0.02); for (let i = 0; i < 4; i++) L.boite(0.003, 0.03, 0.05, C.sifflet, { x: sx * (E - 0.045), y: 0.56 + i * 0.05, z: -0.35 }); poulie(L, sx * 0.72, 0.6, S.mat + 0.06, 0.028); L.boite(0.05, 0.12, 0.09, C.noir, { x: sx * E, y: H.h(1) - 0.02, z: H.L / 2 + 0.02 }); }
    }
    pose(pl, L);
  };

  // ---------- J70 / J80 ----------
  DOUBLE.J70 = DOUBLE.J80 = function (B, pl, o, H, S) {
    const n = !o.leger, L = new Lot(), sD = z => (z + H.L / 2) / H.L, yD = (x, z) => H.h(sD(z)) + 0.04 * (1 - Math.min(1, (x / H.w(sD(z))) ** 2)), wm = z => H.w(sD(z)), zc = S.places[S.places.length - 1] + 0.3, zR0 = S.mat - (B.double === "J80" ? 1.6 : 1.3), lR = zc - zR0 - 0.15, yR = H.h(sD(zR0)) + 0.2, k = H.L / 6.93, col = coul(o.gilet);
    const vEau = y => q => (H.h(q) - y) / (H.h(q) + H.d(q));   // hauteur d'eau -> fraction du flanc
    pl.add(B.decoF = D.decoFlancs([-1, 1].map(sx => ({ H, sx, s0: 0.12, s1: 0.86, v0: 0.05, v1: vEau(0.2) })), q => D.texFlanc(q, B.double, { sous: "QUILLARD DE SPORT" }), o));
    ceinture(L, H, vEau(0.045), () => 1, C.carene, 0.006); ceinture(L, H, vEau(0.115), vEau(0.06), D.lin(col).toArray(), 0.006);   // carène et flottaison
    // antidérapant : plage avant, passavants, rouf, bancs de cockpit
    antiderapant(L, yD, -0.6 * k, 0.6 * k, -H.L / 2 + 0.95, zR0 - 0.12, C.antiderapant, z => wm(z) - 0.16, 8);
    for (const sx of [-1, 1]) { antiderapant(L, yD, sx * (S.larg * 0.56), sx * 1.3 * k, zR0, zc - 0.05, C.antiderapant, z => wm(z) - 0.09, 6); antiderapant(L, yD, sx * (S.larg * 0.76), sx * 1.3 * k, zc + 0.1, H.L / 2 - 0.35, C.antiderapant, z => wm(z) - 0.05, 8); antiderapant(L, () => yR + 0.0, sx * 0.32, sx * (S.larg * 0.5), zR0 + 0.15, zR0 + lR - 0.1, C.antiderapant, null, 3); }
    // panneau avant en plexi, descente, pare-battage de rouf, sac à spi dans la descente, bouée de sauvetage
    L.boite(0.5 * k, 0.03, 0.45 * k, C.blanc, { y: yD(0, zR0 - 0.55 * k) + 0.012, z: zR0 - 0.5 * k }); L.boite(0.42 * k, 0.034, 0.37 * k, C.plexi, { y: yD(0, zR0 - 0.55 * k) + 0.014, z: zR0 - 0.5 * k });
    L.boite(0.5, 0.34, 0.02, C.plexi, { y: yR - 0.17, z: zR0 + lR + 0.012 }); L.ajoute(new T.SphereGeometry(0.2, 12, 8), C.sac, { y: yR + 0.05, z: zR0 + lR - 0.42, sx: 1.25, sy: 0.55, sz: 1.35 });
    L.tore(0.19, 0.05, C.bouee, { x: -wm(H.L / 2 - 0.15) * 0.45, y: H.h(1) + 0.42, z: H.L / 2 - 0.1, rz: -0.6 }, 18, PI * 1.55);
    L.tige([0, B.yPont, S.mat], [0, B.yPont + 0.25, S.mat], 0.075, C.noir, 14);
    if (n) {
      ecran(L, -0.12, B.yPont + 0.62, S.mat + 0.085, 0, 0.19, 0.11); ecran(L, 0.12, B.yPont + 0.62, S.mat + 0.085, 0, 0.19, 0.11); ecran(L, 0, B.yPont + 0.76, S.mat + 0.085, 0, 0.19, 0.11);
      for (const sx of [-1, 1]) {
        // bloqueurs et drisses colorées sur le rouf, rail de foc et chariot, taquets d'amarrage, chandeliers, manivelle, hublot cerclé, compas
        for (let i = 0; i < 3; i++) { const x = sx * (0.16 + i * 0.055); L.boite(0.042, 0.05, 0.13, C.noir, { x, y: yR + 0.025, z: zR0 + lR - 0.2 }); L.boite(0.022, 0.016, 0.1, C[T_[i]], { x, y: yR + 0.062, z: zR0 + lR - 0.18, rx: -0.2 }); L.bout([[sx * (0.05 + i * 0.012), yR + 0.05, S.mat + 0.1], [x, yR + 0.012, S.mat + 0.45], [x, yR + 0.016, zR0 + lR - 0.26]], 0.0055, C[T_[(i + (sx > 0 ? 0 : 2)) % 5]], 10, 5); L.bout([[x, yR + 0.02, zR0 + lR - 0.12], [x * 1.05, yR - 0.05, zR0 + lR + 0.03], [x, yR - 0.24, zR0 + lR + 0.05]], 0.0055, C[T_[(i + (sx > 0 ? 0 : 2)) % 5]], 8, 5); }
        L.boite(0.035, 0.022, 0.95 * k, C.alu, { x: sx * S.larg * 0.62, y: yD(S.larg * 0.62, zR0 + lR * 0.6) + 0.014, z: zR0 + lR * 0.6 }); L.boite(0.06, 0.05, 0.1, C.noir, { x: sx * S.larg * 0.62, y: yD(S.larg * 0.62, zR0 + lR * 0.6) + 0.045, z: zR0 + lR * 0.68 }); poulie(L, sx * S.larg * 0.62, yD(S.larg * 0.62, zR0 + lR * 0.6) + 0.09, zR0 + lR * 0.68, 0.03);
        for (const z of [-H.L / 2 + 0.65, H.L / 2 - 0.45]) { const x = sx * (wm(z) - 0.13); L.boite(0.03, 0.03, 0.05, C.inox, { x, y: yD(x, z) + 0.015, z }); L.tige([x, yD(x, z) + 0.035, z - 0.1], [x, yD(x, z) + 0.035, z + 0.1], 0.011, C.inox, 7); }
        L.boite(0.03, 0.13, 0.05, C.noir, { x: sx * S.larg * 0.5, y: 0.52, z: zc + 0.35 }); L.tige([sx * S.larg * 0.5, 0.56, zc + 0.35], [sx * S.larg * 0.5, 0.74, zc + 0.35], 0.011, C.inox, 7);
        L.ajoute(new T.SphereGeometry(0.075, 12, 8), C.noir, { x: sx * 0.42, y: yR - 0.08, z: zR0 + lR + 0.02, sz: 0.5 }); L.ajoute(new T.SphereGeometry(0.055, 12, 8), C.ecran, { x: sx * 0.42, y: yR - 0.08, z: zR0 + lR + 0.045, sz: 0.4 });
        L.bout([[sx * S.larg * 0.42, yR + 0.09, zR0 + lR - 0.25], [sx * S.larg * 0.6, yR - 0.02, zc + 0.25], [sx * S.larg * 0.55, 0.34, zc + 0.6], [sx * S.larg * 0.3, 0.32, zc + 0.95]], 0.0065, C.boutBleu, 14, 5);
        L.boite(0.05, 0.05, 1.6 * k, C.caisson, { x: sx * 0.24, y: 0.33, z: zc + 1.35 * k });   // cale-pieds
        L.sphere(0.03, sx < 0 ? C.feuRouge : C.feuVert, { x: sx * 0.2, y: H.h(0.03) + 0.66, z: -H.L / 2 + 0.28 }, 8);
      }
      for (let i = 0; i < 9; i++) L.boite(S.larg * 1.0, 0.004, 0.02, C.gris, { y: 0.304, z: zc + 0.2 + i * 0.26 * k });   // caillebotis moulé du cockpit
      rouleau(L, 0.12, 0.312, zc + 1.15, 0.12, "boutRouge", 5); rouleau(L, -0.3, 0.312, zc + 0.5, 0.1, "boutBleu", 4);
      L.boite(0.09, 0.05, 0.12, C.noir, { x: 0.05, y: 0.4, z: zc + 0.9 }); poulie(L, 0.05, 0.47, zc + 0.9, 0.045); L.cyl(0.036, 0.036, 0.2, C.bouteille, { x: 0.45, y: 0.345, z: zc + 0.3, rz: PI / 2 }, 12);
      L.boite(0.16, 0.11, 0.12, C.inox, { y: H.h(0) + 0.03, z: -H.L / 2 + 0.12 }); L.cyl(0.06, 0.06, 0.08, C.noir, { y: H.h(0) + 0.14, z: S.foc.tack - 0.02 }, 14);   // ferrure d'étrave, enrouleur
      L.tige([0, H.h(1) + 0.05, H.L / 2 - 0.08], [0, H.h(1) + 0.62, H.L / 2 - 0.13], 0.016, C.boutBlanc, 6); for (const y of [0.15, 0.42]) L.boite(0.08, 0.05, 0.12, C.inox, { y: H.h(1) - y, z: H.L / 2 + 0.01 });
      const yT = B.yPont + S.hMat; L.tige([0, yT, S.mat], [0, yT + 0.75, S.mat + 0.05], 0.006, C.boutBlanc, 5); L.boite(0.02, 0.06, 0.22, C.noir, { y: yT + 0.12, z: S.mat - 0.2 }); L.cyl(0.03, 0.03, 0.06, C.feuRouge, { x: 0.04, y: yT + 0.04, z: S.mat }, 8);
    }
    pose(pl, L);
  };

  // ---------- AC40 / AC75 / F50 : la déco épouse la coque (à la place des anciens panneaux plats), pont, filet, postes ----------
  DOUBLE.AC40 = DOUBLE.AC75 = function (B, pl, o, H, S) {
    const L = new Lot(), k = H.L / 12.1, n = !o.leger; H.k = 3;
    const map = q => D.texFlanc(q, B.double, { W: 2048, H: 192, sous: "MONOCOQUE À FOILS" }), v1 = () => 0.3;
    pl.add(B.decoF = D.decoFlancs([-1, 1].map(sx => ({ H, sx, s0: 0.06, s1: 0.93, v0: 0.03, v1 })), map, o, { nu: 40 }));
    ceinture(L, H, () => 0.52, () => 1, C.carbone, 0.012, 0.02, 1, 34); ceinture(L, H, () => 0.5, () => 0.52, D.lin(coul(o.gilet)).toArray(), 0.014, 0.02, 1, 34);   // fond de coque carbone, filet couleur
    if (n) for (const sx of [-1, 1]) for (let i = 0; i < 5; i++) { const s = 0.2 + i * 0.13, p = flanc(H, s, 0.02, sx, 0.02); L.cyl(0.05 * k, 0.05 * k, 0.02, C.inox, { x: p[0], y: p[1], z: p[2], rz: PI / 2 }, 10); }
    pose(pl, L, 0.35);
  };
  DOUBLE.F50 = function (B, pl, o, H, S) {
    const L = new Lot(), n = !o.leger, E = S.ecart, yP = B.yPont, Hs = [-1, 1].map(sx => Object.assign({}, H, { x0: sx * E, k: 2 })), zA = S.mat, zB = S.mat + 5.6, col = D.lin(coul(o.gilet)).toArray();
    pl.add(B.decoF = D.decoFlancs(Hs.flatMap(h => [-1, 1].map(sx => ({ H: h, sx, s0: 0.04, s1: 0.72, v0: 0.12, v1: 0.5 }))), q => q.livree ? D.flancEcurie(q, { W: q.leger ? 1024 : 2048, H: q.leger ? 88 : 176 }) : D.texFlanc(q, "F50", { W: 2048, H: 176, sous: "CATAMARAN À FOILS" }), o, { nu: 34 }));
    for (const h of Hs) { ceinture(L, h, () => 0.6, () => 1, C.carbone, 0.01, 0.02, 1, 28); ceinture(L, h, () => 0.57, () => 0.6, col, 0.012, 0.02, 1, 28); }
    // filet de plateforme : laizes et ralingues, sangles de passage, gros numéro au centre laissé au carbone
    const x1 = E - 0.55, y = yP + 0.108; for (let i = 0; i <= 14; i++) L.boite(0.02, 0.006, zB - zA - 0.4, i % 7 === 0 ? C.filetCouture : C.filet, { x: -x1 + i / 14 * 2 * x1, y, z: (zA + zB) / 2 }); for (let i = 0; i <= 10; i++) L.boite(2 * x1, 0.006, 0.02, i % 5 === 0 ? C.filetCouture : C.filet, { y, z: zA + 0.3 + i / 10 * (zB - zA - 0.6) });
    for (const z of [1.4, 3.3]) { L.boite(2 * x1, 0.012, 0.1, col, { y: y + 0.004, z: zA + z }); }
    for (const sx of [-1, 1]) {
      // sièges baquets, cale-pieds, garde-corps, consoles à écran, volants
      S.places.forEach((z, i) => { const x = sx * E + (i % 2 ? 0.16 : -0.16); L.boite(0.36, 0.07, 0.42, C.pad, { x, y: yP + 0.1, z: z + 0.05 }); L.boite(0.36, 0.34, 0.06, C.pad, { x, y: yP + 0.26, z: z + 0.28, rx: 0.15 }); if (n) { L.boite(0.38, 0.05, 0.05, col, { x, y: yP + 0.44, z: z + 0.31 }); L.boite(0.3, 0.05, 0.12, C.sangle, { x, y: yP + 0.03, z: z - 0.62 }); } });
      if (n) {
        const p = sx * E; L.boite(0.6, 0.36, 0.14, C.carbone, { x: p, y: yP + 0.62, z: S.places[0] - 0.78, rx: -0.3 }); L.boite(0.5, 0.24, 0.02, C.ecran, { x: p, y: yP + 0.65, z: S.places[0] - 0.7, rx: -0.3 }); for (let i = 0; i < 4; i++) L.boite(0.07, 0.1, 0.022, C.ecranTexte, { x: p - 0.17 + i * 0.115, y: yP + 0.66, z: S.places[0] - 0.697, rx: -0.3 });
        L.tore(0.17, 0.018, C.noir, { x: p, y: yP + 0.62, z: S.places[0] - 0.52, rx: -0.3 }, 20); L.tige([p, yP + 0.05, S.places[0] - 0.75], [p, yP + 0.62, S.places[0] - 0.54], 0.03, C.carbone, 8);
        for (const cx of [-1, 1]) { const x = p + cx * H.w(0.75) * 0.95; L.bout([[x, yP + 0.02, S.places[5] - 0.9], [x, yP + 0.34, S.places[5] - 0.7], [x, yP + 0.38, (S.places[5] + S.places[0]) / 2], [x, yP + 0.34, S.places[0] + 0.45], [x, yP + 0.02, S.places[0] + 0.65]], 0.022, C.carbone, 26, 7); }
        trappe(L, p, H.h(0.14) + 0.05, -H.L * 0.36, 0.13); trappe(L, p, H.h(0.3) + 0.05, -H.L * 0.2, 0.13); manille(L, p, H.h(0.02) + 0.03, -H.L / 2 + 0.3, 0.05);
      }
    }
    pose(pl, L, 0.5);
  };
  D.double = function (B, pl, o, H, S) { const f = DOUBLE[B.double]; if (f && H) f(B, pl, o, H, S); };

  // ---------- planches : déco du dessus, pad rainuré, vis de foil ----------
  D.planche = function (B, pl, o, P) {   // P : { L, larg(s), y, pad: [x, z0, z1], nom }
    const L = new Lot(), n = !o.leger, nv = 18, g = grille(4, nv, (i, j) => { const s = 0.03 + j / nv * 0.94, x = (1 - i / 4 * 2) * (P.larg(s) - 0.012); return [x, P.y + 0.0035, -P.L / 2 + s * P.L]; }), uv = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= 4; i++) { const s = 0.03 + j / nv * 0.94; uv.push(0.5 - (1 - i / 4 * 2) * (P.larg(s) - 0.012) / (2 * P.larg(0.7)) * -1, 1 - s); }
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); versHaut(g);
    const tex = o => {
    const cv = document.createElement("canvas"); cv.width = 256; cv.height = 512; const c = cv.getContext("2d"), col = coul(o.gilet);
    const y0 = P.court ? 78 : 112, d = P.court ? 40 : 90, num = String(o.nation || "FRA").slice(0, 3) + " " + String(o.numero || "").slice(0, 5);
    c.fillStyle = col; c.beginPath(); c.moveTo(0, y0); c.lineTo(256, y0 + d); c.lineTo(256, y0 + d + 62); c.lineTo(0, y0 + 62); c.fill(); c.fillStyle = C.encre; c.beginPath(); c.moveTo(0, y0 + 70); c.lineTo(256, y0 + d + 70); c.lineTo(256, y0 + d + 82); c.lineTo(0, y0 + 82); c.fill();
    c.strokeStyle = "rgba(20,30,40,.35)"; c.lineWidth = 3; c.strokeRect(8, 8, 240, 496);
    c.textAlign = "center"; c.textBaseline = "middle"; c.save(); c.translate(128, y0 + d / 2); c.rotate(Math.atan2(d, 256));
    c.fillStyle = C.noir; c.font = "900 " + (P.court ? 30 : 36) + "px Arial, sans-serif"; c.fillText(num, 0, P.court ? -22 : -26, P.court ? 150 : 190); if (!P.court) { c.fillStyle = "#ffffff"; c.font = "italic 900 46px Arial, sans-serif"; c.fillText(P.nom, 0, 32, 210); } c.restore();
    const t = new T.CanvasTexture(cv); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t;
    };
    const m = new T.Mesh(g, new T.MeshStandardMaterial({ map: tex(o), transparent: true, roughness: 0.35, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false })); m.receiveShadow = true; m.userData.tex = tex; pl.add(m); B.decoF = m;
    if (n) {
      const col = coul(o.gilet), [px, z0, z1] = P.pad, nr = Math.round((z1 - z0) / 0.045); for (let i = 1; i < nr; i++) L.boite(px * 2 * 0.94, 0.003, 0.007, C.padRainure, { y: P.y + 0.013, z: z0 + (z1 - z0) * i / nr });
      for (const x of [-0.022, 0.022]) for (const z of [-0.08, 0.08]) L.cyl(0.008, 0.008, 0.006, C.inox, { x, y: P.y + 0.02, z: P.zFoil + z }, 8);
      for (const sx of [-1, 1]) L.ajoute(grille(nv, 1, (i, j) => { const s = 0.08 + i / nv * 0.9; return [sx * (P.larg(s) + 0.031), P.y - 0.045 - j * 0.02, -P.L / 2 + s * P.L]; }), col, { });
      L.boite(0.05, 0.02, 0.03, C.noir, { y: P.y + 0.006, z: P.L / 2 - 0.05 }); L.cyl(0.012, 0.012, 0.012, C.noir, { x: 0.1, y: P.y + 0.004, z: z0 - 0.12 }, 10);
      pose(pl, L);
    }
  };

  // =================================================================
  // VOILES : toile, laizes et coutures, fibres, renforts, lattes, rubans de creux, penons, fenêtres.
  // Repère du dessin : 512 x 1024, guindant à gauche, bordure en bas, têtière en haut (la texture est serrée vers la têtière).
  // =================================================================
  // toile neuve de 512 x 1024 (deux fois plus fine pour le bateau du joueur)
  D.toile = function (o) { const k = o && !o.leger ? 2 : 1, cv = document.createElement("canvas"); cv.width = 512 * k; cv.height = 1024 * k; const c = cv.getContext("2d"); c.scale(k, k); return [cv, c]; };
  D.finirToile = function (cv) { const t = new T.CanvasTexture(cv); t.encoding = T.sRGBEncoding; t.anisotropy = 8; return t; };
  const couture = (c, x0, y0, x1, y1, col) => { c.strokeStyle = col || C.couture; c.globalAlpha = 0.35; c.lineWidth = 7; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); c.globalAlpha = 0.75; c.lineWidth = 1.1; c.setLineDash([5, 3]); for (const d of [-3, 3]) { c.beginPath(); c.moveTo(x0, y0 + d); c.lineTo(x1, y1 + d); c.stroke(); } c.setLineDash([]); c.globalAlpha = 1; };
  // S : { fond, membrane, laizes (nb), lattes [[v, longueur]], fenetres [[u0, v0, u1, v1]], creux [v], couleur, sombre, chute (penons de chute), guindant }
  D.peindreVoile = function (c, S) {
    const W = 512, H = 1024, enc = S.sombre ? "rgba(235,240,243," : "rgba(40,48,58,", gr = c.createLinearGradient(0, 0, W, 0);
    c.fillStyle = S.fond; c.fillRect(0, 0, W, H);
    gr.addColorStop(0, enc + ".10)"); gr.addColorStop(0.25, enc + "0)"); gr.addColorStop(0.75, enc + "0)"); gr.addColorStop(1, enc + ".07)"); c.fillStyle = gr; c.fillRect(0, 0, W, H);
    if (S.membrane) {   // membrane : fibres qui partent du point d'écoute, de l'amure et de la têtière
      c.lineWidth = 1; for (const [x0, y0, n, a] of [[W, H, 34, 0.26], [0, H, 16, 0.16], [0, 0, 18, 0.16]]) for (let i = 0; i < n; i++) { const k = i / (n - 1); c.strokeStyle = C.fibre; c.globalAlpha = S.sombre ? a * 1.6 : a; if (S.sombre) c.strokeStyle = "#AAB6C0"; c.beginPath(); c.moveTo(x0, y0); if (x0) c.quadraticCurveTo(W * (0.75 - 0.35 * k), H * (0.55 + 0.2 * (1 - k)), W * k * 0.6, H * 0.02 * k); else if (y0) c.quadraticCurveTo(W * 0.25, H * (0.6 + 0.2 * k), W * (0.4 + 0.6 * k), H * (0.25 + 0.7 * k)); else c.quadraticCurveTo(W * 0.3 * k, H * 0.4, W * k, H * (0.55 + 0.3 * k)); c.stroke(); }
      c.globalAlpha = 1; const n = S.laizes || 6; for (let i = 1; i < n; i++) couture(c, 0, H * (i / n) - 14, W, H * (i / n) + 16, S.sombre ? "#8C99A3" : null);
    } else { const n = S.laizes || 9; for (let i = 0; i < n; i++) { if (i % 2) { c.fillStyle = "rgba(120,110,80,.045)"; c.beginPath(); c.moveTo(0, H * i / n - 30); c.lineTo(W, H * i / n + 26); c.lineTo(W, H * (i + 1) / n + 26); c.lineTo(0, H * (i + 1) / n - 30); c.fill(); } if (i) couture(c, 0, H * i / n - 30, W, H * i / n + 26); } }
    // renforts d'angle en éventail, posés en couches
    for (const [x0, y0, sx, sy, R] of [[W, H, -1, -1, 150], [0, H, 1, -1, 120], [0, 0, 1, 1, 120]]) for (let q = 3; q >= 0; q--) { const r = R * (0.45 + q * 0.2); c.fillStyle = S.sombre ? "rgba(255,255,255,.06)" : C.renfort; c.globalAlpha = S.sombre ? 1 : 0.42; c.beginPath(); c.moveTo(x0, y0); for (let i = 0; i <= 5; i++) { const a = i / 5 * PI / 2, z = r * (i % 2 ? 0.86 : 1); c.lineTo(x0 + sx * z * Math.cos(a), y0 + sy * z * 1.35 * Math.sin(a)); } c.fill(); c.globalAlpha = 0.4; c.strokeStyle = S.sombre ? "#AAB6C0" : C.couture; c.lineWidth = 1.2; c.setLineDash([4, 3]); c.stroke(); c.setLineDash([]); c.globalAlpha = 1; }
    for (const [x0, y0] of [[W - 24, H - 26], [22, H - 24], [16, 26]]) { c.fillStyle = "#9AA3A9"; c.beginPath(); c.arc(x0, y0, 11, 0, 7); c.fill(); c.fillStyle = "#3A4248"; c.beginPath(); c.arc(x0, y0, 5.5, 0, 7); c.fill(); }
    // fenêtres transparentes, bordées et cousues
    for (const [u0, v0, u1, v1] of S.fenetres || []) { const x = u0 * W, y = H * (1 - v1), w = (u1 - u0) * W, h = (v1 - v0) * H; if (S.perce) c.clearRect(x, y, w, h); c.fillStyle = C.fenetre; c.globalAlpha = S.perce ? 0.32 : 0.75; c.fillRect(x, y, w, h); c.globalAlpha = 0.5; c.fillStyle = "#FFFFFF"; c.beginPath(); c.moveTo(x + w * 0.15, y); c.lineTo(x + w * 0.35, y); c.lineTo(x + w * 0.1, y + h); c.lineTo(x, y + h); c.lineTo(x, y + h * 0.7); c.fill(); c.globalAlpha = 1; c.strokeStyle = S.fond; c.lineWidth = 9; c.strokeRect(x, y, w, h); c.strokeStyle = C.couture; c.lineWidth = 1.2; c.setLineDash([5, 3]); c.strokeRect(x - 5, y - 5, w + 10, h + 10); c.strokeRect(x + 4, y + 4, w - 8, h - 8); c.setLineDash([]); }
    // rubans de creux (repères pour lire la forme de la voile)
    for (const v of S.creux || []) { const y = H * (1 - v); c.fillStyle = S.sombre ? "rgba(240,244,246,.75)" : C.rayure; c.globalAlpha = 0.72; c.fillRect(14, y - 2.5, W - 28, 5); c.globalAlpha = 1; }
    // goussets de lattes : bande, latte visible, renfort côté guindant, sangle de tension à la chute
    for (const [v, l] of S.lattes || []) { const y = H * (1 - v), x = W * (1 - l); c.fillStyle = S.sombre ? "rgba(255,255,255,.12)" : "rgba(255,255,255,.7)"; c.fillRect(x, y - 13, W - x, 26); c.fillStyle = C.latte; c.globalAlpha = 0.4; c.fillRect(x + 8, y - 5, W - x - 12, 10); c.globalAlpha = 0.6; c.strokeStyle = S.sombre ? "#AAB6C0" : C.couture; c.lineWidth = 1.2; c.setLineDash([5, 3]); c.strokeRect(x + 2, y - 11, W - x - 4, 22); c.setLineDash([]); c.globalAlpha = 1; c.fillStyle = S.sombre ? "#10151A" : C.latte; c.fillRect(W - 26, y - 9, 26, 18); if (l < 0.99) { c.fillStyle = S.couleur; c.globalAlpha = 0.85; c.fillRect(x - 5, y - 15, 13, 30); c.globalAlpha = 1; } }
    // ralingues : guindant, chute, bordure
    c.fillStyle = S.sombre ? "#171C21" : "rgba(170,166,150,.65)"; c.fillRect(0, 0, S.guindant || 15, H); c.fillRect(W - 7, 0, 7, H); c.fillRect(0, H - 9, W, 9);
    // penons : fenêtres rondes et brins rouge / vert près du guindant ; penons de chute au bout des lattes
    for (const v of S.penons || []) { const y = H * (1 - v); c.fillStyle = C.fenetre; c.globalAlpha = 0.6; c.beginPath(); c.ellipse(74, y, 34, 26, 0, 0, 7); c.fill(); c.globalAlpha = 1; c.lineWidth = 4; for (const [k, d] of [[C.penonR, -5], [C.penonV, 7]]) { c.strokeStyle = k; c.beginPath(); c.moveTo(50, y + d); c.quadraticCurveTo(90, y + d - 3, 132, y + d + 3); c.stroke(); } }
  };
  const TYPES = {
    "470": { fond: C.voileDacron, laizes: 10, lattes: [[0.22, 0.34], [0.46, 0.42], [0.68, 0.55], [0.86, 0.99]], fenetres: [[0.12, 0.05, 0.5, 0.15]], creux: [0.33, 0.57] },
    "Nacra 17": { fond: C.voileMembrane, membrane: true, laizes: 5, lattes: [[0.12, 0.99], [0.27, 0.99], [0.42, 0.99], [0.57, 0.99], [0.72, 0.99], [0.87, 0.99]], creux: [0.2, 0.49] },
    J70: { fond: C.voileMembrane, membrane: true, laizes: 7, lattes: [[0.2, 0.38], [0.42, 0.42], [0.64, 0.5], [0.85, 0.99]], creux: [0.31, 0.53, 0.75] },
    J80: { fond: C.voileMembrane, membrane: true, laizes: 7, lattes: [[0.2, 0.38], [0.42, 0.42], [0.64, 0.5], [0.85, 0.99]], creux: [0.31, 0.53, 0.75] },
    iQFoil: { fond: "#EEF2F3", membrane: true, laizes: 6, lattes: [[0.14, 0.99], [0.29, 0.99], [0.44, 0.99], [0.6, 0.99], [0.76, 0.99], [0.9, 0.99]], fenetres: [[0.09, 0.17, 0.62, 0.265], [0.09, 0.32, 0.58, 0.41]], guindant: 26 },
    ILCA: { fond: C.voileDacron, laizes: 9, lattes: [[0.3, 0.36], [0.52, 0.4], [0.74, 0.46]], fenetres: [[0.137, 0.156, 0.43, 0.322]], perce: true, guindant: 20 }
  };
  // fond de grand-voile d'une série ; le numéro et le drapeau sont ajoutés ensuite par rendu.js
  D.grandVoile = function (c, serie, o) { D.peindreVoile(c, Object.assign({ couleur: coul(o.gilet) }, TYPES[serie] || TYPES.ILCA)); };
  const foc = {
    "470": { fond: C.voileDacron, laizes: 9, lattes: [[0.3, 0.3], [0.6, 0.4]], fenetres: [[0.2, 0.06, 0.62, 0.17]], creux: [0.45], penons: [0.27, 0.52, 0.76] },
    "Nacra 17": { fond: C.voileMembrane, membrane: true, laizes: 5, lattes: [[0.25, 0.4], [0.5, 0.5], [0.76, 0.6]], creux: [0.4], penons: [0.3, 0.55, 0.8] },
    J70: { fond: C.voileMembrane, membrane: true, laizes: 6, lattes: [[0.22, 0.3], [0.48, 0.38], [0.74, 0.5]], creux: [0.35, 0.62], penons: [0.28, 0.55, 0.8] },
    AC: { fond: C.voileSombre, sombre: true, membrane: true, laizes: 8, lattes: [[0.15, 0.6], [0.34, 0.65], [0.54, 0.7], [0.74, 0.85]], creux: [0.25, 0.45, 0.65], penons: [0.3, 0.55] }
  };
  D.texFoc = function (o, cle) {
    const [cv, c] = D.toile(o), ac = /^AC|^F50/.test(cle), S = foc[ac ? "AC" : cle === "J80" ? "J70" : cle] || foc["470"], col = coul(o.gilet); D.peindreVoile(c, Object.assign({ couleur: col }, S));
    if (ac && o.livree) { D.motif(c, o.livree, 15, 560, 490, 420); c.save(); c.translate(262, 470); c.scale(1, 0.6); c.fillStyle = "#fff"; c.font = "900 92px Arial, sans-serif"; c.textAlign = "center"; c.fillText(String(o.livree.nom || "").toUpperCase().split(" ")[0], 0, 0, 330); c.restore(); }
    else if (ac) { c.fillStyle = col; c.beginPath(); c.moveTo(0, 860); c.lineTo(512, 600); c.lineTo(512, 700); c.lineTo(0, 970); c.fill(); c.fillStyle = "rgba(255,255,255,.85)"; c.beginPath(); c.moveTo(0, 835); c.lineTo(512, 575); c.lineTo(512, 588); c.lineTo(0, 848); c.fill(); c.save(); c.translate(250, 470); c.scale(1, 0.6); c.fillStyle = "#fff"; c.font = "900 120px Arial, sans-serif"; c.textAlign = "center"; c.fillText(String(o.nation || "FRA").slice(0, 3), 0, 0); c.restore(); }
    return D.finirToile(cv);
  };
  // spi / gennaker : coupe tri-radiale, couleur du gilet et blanc, nation en grand
  D.texSpi = function (o, cle) {
    const [cv, c] = D.toile(Object.assign({}, o, { leger: true })), W = 512, H = 1024, k = new T.Color(coul(o.gilet)), clair = "#" + k.clone().lerp(new T.Color("#FFFFFF"), 0.35).getHexString(), col = "#" + k.getHexString(), nuit = "#" + k.clone().lerp(new T.Color("#0A1420"), 0.45).getHexString();
    c.fillStyle = "#F5F7F7"; c.fillRect(0, 0, W, H);
    const rayons = (x0, y0, a0, a1, r, n, cs) => { for (let i = 0; i < n; i++) { const p = a0 + (a1 - a0) * i / n, q = a0 + (a1 - a0) * (i + 1) / n; c.fillStyle = cs[i % cs.length]; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0 + Math.cos(p) * r, y0 + Math.sin(p) * r); c.lineTo(x0 + Math.cos(q) * r, y0 + Math.sin(q) * r); c.fill(); } };
    rayons(W * 0.5, -60, 0.15, PI - 0.15, 560, 11, [col, clair, col, nuit]); rayons(-40, H + 30, -PI / 2, 0, 420, 8, [nuit, col, clair]); rayons(W + 40, H + 30, -PI, -PI / 2, 420, 8, [clair, col, nuit]);
    c.fillStyle = "#F5F7F7"; c.beginPath(); c.moveTo(0, 470); c.lineTo(W, 420); c.lineTo(W, 640); c.lineTo(0, 690); c.fill();
    c.strokeStyle = "rgba(20,30,40,.22)"; c.lineWidth = 2; for (let i = 1; i < 12; i++) { c.beginPath(); c.moveTo(0, i * 86); c.lineTo(W, i * 86 - 24); c.stroke(); }
    c.fillStyle = C.encre; c.textAlign = "center"; c.save(); c.translate(W / 2, 615); c.scale(1, 0.7); c.font = "900 190px Arial, sans-serif"; c.fillText(String(o.nation || "FRA").slice(0, 3), 0, 0, 440); c.restore();
    c.fillStyle = "rgba(30,40,50,.45)"; c.fillRect(0, 0, 8, H); c.fillRect(W - 8, 0, 8, H); c.fillRect(0, H - 8, W, 8);
    return D.finirToile(cv);
  };

  // ---------- SEMI-RIGIDE d'origine (jury, assistance) : pts = ligne des boudins (rayon 0,27) ----------
  D.semi = function (root, o, pts, CJ, texte) {
    const L = new Lot(), n = !o.leger, cr = new T.CatmullRomCurve3(pts), sombre = C.noir, V = new T.Vector3();
    // boudins : raccords de compartiments, bande de ragage extérieure, saisines, poignées, valves, cônes
    for (const u of [0.13, 0.27, 0.41, 0.59, 0.73, 0.87]) { const p = cr.getPointAt(u), t = cr.getTangentAt(u), m = new T.Matrix4().compose(p, new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), t), new T.Vector3(1, 1, 1)); L.ajoute(new T.CylinderGeometry(0.273, 0.273, 0.05, 18, 1, true).rotateX(PI / 2), C.gris, { mat: m }); }
    const decale = (e, y) => { const P = []; for (let i = 0; i <= 34; i++) { const u = 0.02 + i / 34 * 0.96, p = cr.getPointAt(u), t = cr.getTangentAt(u); V.set(-t.z, 0, t.x).normalize(); const q = p.clone(), s = Math.sign(V.x * p.x + V.z * (p.z + 0.5)) || 1; q.addScaledVector(V, s * e); q.y += y; P.push(q); } return new T.CatmullRomCurve3(P); };
    L.ajoute(new T.TubeGeometry(decale(0.262, 0.0), 80, 0.035, 6, false), sombre);
    if (n) { const s1 = decale(0.2, 0.19), P = []; for (let i = 0; i <= 60; i++) { const q = s1.getPointAt(i / 60); q.y += 0.03 * Math.abs(Math.sin(i / 60 * PI * 10)) - 0.01; P.push(q); } L.ajoute(new T.TubeGeometry(new T.CatmullRomCurve3(P), 120, 0.011, 5, false), C.boutBlanc);
      for (let i = 0; i <= 10; i++) { const q = s1.getPointAt(i / 10); L.boite(0.08, 0.02, 0.09, C.gris, { x: q.x, y: q.y - 0.008, z: q.z }); }
      for (const sx of [-1, 1]) for (const z of [-1.3, 0.2, 1.7]) { L.bout([[sx * 0.98, 0.7, z - 0.13], [sx * 0.97, 0.79, z - 0.07], [sx * 0.97, 0.79, z + 0.07], [sx * 0.98, 0.7, z + 0.13]], 0.016, sombre, 12, 6); L.cyl(0.03, 0.03, 0.02, sombre, { x: sx * 0.86, y: 0.62, z: z + 0.4, rz: sx * 0.9 }, 10); } }
    // pont antidérapant, coffre avant, anneau d'étrave, bitte d'amarrage, mouillage
    for (let i = 0; i < 12; i++) L.boite(1.5, 0.006, 0.03, C.gris, { y: 0.503, z: -1.9 + i * 0.4 });
    L.boite(0.7, 0.22, 0.6, C.caisson, { y: 0.61, z: -1.9 }); L.boite(0.74, 0.03, 0.64, C.gris, { y: 0.73, z: -1.9 }); L.boite(0.1, 0.02, 0.03, C.inox, { y: 0.752, z: -1.63 }); L.boite(0.62, 0.05, 0.5, C.pad, { y: 0.765, z: -1.9 });
    manille(L, 0, 0.55, -3.55, 0.05); L.tige([-0.09, 0.98, -3.0], [0.09, 0.98, -3.0], 0.018, C.inox, 8); L.tige([0, 0.82, -3.02], [0, 0.98, -3.0], 0.022, C.inox, 8); rouleau(L, 0.32, 0.51, -1.2, 0.14, "boutBlanc", 6);
    // console : écran de navigation, cadrans, interrupteurs, main courante, porte, extincteur, VHF et antenne
    ecran(L, 0.16, 1.4, 0.33, 0, 0.27, 0.17, -0.55); for (const x of [-0.3, -0.2]) { L.cyl(0.042, 0.042, 0.02, sombre, { x, y: 1.41, z: 0.31, rx: PI / 2 - 0.55 }, 14); L.cyl(0.033, 0.033, 0.024, C.blanc, { x, y: 1.411, z: 0.311, rx: PI / 2 - 0.55 }, 14); }
    L.boite(0.8, 0.04, 0.3, C.carbone, { y: 1.36, z: 0.27, rx: 0.35 }); for (let i = 0; i < 5; i++) L.boite(0.022, 0.03, 0.02, i % 2 ? C.feuRouge : C.blanc, { x: 0.05 + i * 0.05, y: 1.24, z: 0.416 });
    L.bout([[-0.42, 1.1, 0.3], [-0.45, 1.42, 0.1], [-0.42, 1.64, -0.14], [0, 1.69, -0.2], [0.42, 1.64, -0.14], [0.45, 1.42, 0.1], [0.42, 1.1, 0.3]], 0.018, C.inox, 40, 7);
    L.boite(0.5, 0.5, 0.012, C.caisson, { y: 0.88, z: -0.215 }); L.boite(0.05, 0.02, 0.02, C.inox, { x: 0.18, y: 0.92, z: -0.225 }); L.cyl(0.05, 0.05, 0.26, C.feuRouge, { x: 0.45, y: 0.72, z: 0.1 }, 12); L.cyl(0.02, 0.02, 0.06, sombre, { x: 0.45, y: 0.87, z: 0.1 }, 8);
    L.tige([-0.36, 1.35, 0.0], [-0.36, 3.1, 0.25], 0.008, C.blanc, 6);
    // bolster (siège debout), réservoir, nourrice, pare-battages, corde de remorquage sur touret, gaffe
    L.boite(0.6, 0.14, 0.2, C.pad, { y: 1.1, z: 0.98 }); L.boite(0.6, 0.35, 0.09, C.pad, { y: 1.2, z: 1.31, rx: 0.12 }); for (const x of [-0.27, 0.27]) L.tige([x, 0.5, 1.02], [x, 1.32, 1.34], 0.018, C.inox, 7);
    L.ajoute(new T.CylinderGeometry(0.17, 0.17, 0.42, 16), C.boutJaune, { x: 0, y: 0.75, z: 1.85, rz: PI / 2 }); for (const x of [-0.24, 0.24]) L.cyl(0.24, 0.24, 0.03, C.alu, { x, y: 0.75, z: 1.85, rz: PI / 2 }, 18); L.boite(0.44, 0.03, 0.3, C.alu, { y: 0.515, z: 1.85 });
    for (const sx of [-1, 1]) { L.ajoute(new T.SphereGeometry(0.1, 10, 8), sx < 0 ? C.boutBleu : C.bouee, { x: sx * 0.68, y: 0.6, z: 2.35, sz: 2.4 }); L.boite(0.36, 0.26, 0.24, C.feuRouge, { x: sx * 0.62, y: 0.63, z: 2.75 }); L.boite(0.12, 0.03, 0.05, sombre, { x: sx * 0.62, y: 0.775, z: 2.75 }); L.bout([[sx * 0.62, 0.72, 2.85], [sx * 0.5, 0.56, 3.0], [sx * 0.4, 0.66, 3.2]], 0.014, sombre, 10, 6); }
    L.tige([0.74, 0.62, -0.9], [0.8, 0.62, 1.5], 0.016, C.alu, 7); L.ajoute(new T.TorusGeometry(0.05, 0.012, 5, 10, PI), C.inox, { x: 0.74, y: 0.62, z: -0.94, rx: PI / 2 });
    // feux de route
    L.sphere(0.03, C.feuRouge, { x: -0.3, y: 0.92, z: -3.02 }, 8); L.sphere(0.03, C.feuVert, { x: 0.3, y: 0.92, z: -3.02 }, 8);
    pose(root, L);
    // inscription sur chaque boudin
    const cv = document.createElement("canvas"); cv.width = 1024; cv.height = 96; const c = cv.getContext("2d"); c.fillStyle = CJ.texte || C.blanc; c.font = "900 78px Arial, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(texte, 512, 50, 1000);
    const t = new T.CanvasTexture(cv); t.encoding = T.sRGBEncoding; t.anisotropy = 4; const P = [], U = [], I = [];
    for (const sx of [-1, 1]) { const b = P.length / 3, nu = 14, nv = 4; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const k = i / nu, z = -1.0 + k * 2.4, a = 0.72 - j / nv * 0.58, x0 = 1.06 + 0.04 * Math.min(1, (z + 1) / 1.6), y0 = 0.455 - 0.02 * k; P.push(sx * (x0 + 0.274 * Math.cos(a)), y0 + 0.274 * Math.sin(a), z); U.push(sx > 0 ? 1 - k : k, 1 - j / nv); }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * (nu + 1) + i, d = a + nu + 1; sx > 0 ? I.push(a, a + 1, d, a + 1, d + 1, d) : I.push(a, d, a + 1, a + 1, d, d + 1); } }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
    const m = new T.Mesh(g, new T.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false, side: T.DoubleSide })); m.userData.detail = false; root.add(m);
  };
})(typeof window !== "undefined" ? window : globalThis);
