// =====================================================================
// MER « FFT » (méthode de Tessendorf, celle des films et des gros jeux) :
// des milliers de vagues tirées d'un spectre de mer réaliste, mélangées d'un coup
// par une transformée de Fourier rapide. Calcul en JavaScript (2 grilles 64×64,
// moins d'1 ms par image), résultat envoyé à la carte graphique sous forme de textures.
// Sans affichage : réutilisable ailleurs (serveur, tests).
// =====================================================================
(function (G) {
  const ILCA = G.ILCA = G.ILCA || {};
  const g = 9.81, TAU = Math.PI * 2;

  // ---------- FFT 1D radix 2 (inverse, en place) ----------
  function prepFFT(N) {
    const lg = Math.round(Math.log2(N)), rev = new Uint16Array(N), cs = new Float32Array(N / 2), sn = new Float32Array(N / 2);
    for (let i = 0; i < N; i++) { let r = 0; for (let b = 0; b < lg; b++) r |= ((i >> b) & 1) << (lg - 1 - b); rev[i] = r; }
    for (let i = 0; i < N / 2; i++) { cs[i] = Math.cos(TAU * i / N); sn[i] = Math.sin(TAU * i / N); }   // signe + : transformée inverse
    return { N, rev, cs, sn, tr: new Float32Array(N), ti: new Float32Array(N) };
  }
  function fft1(F, re, im, off, pas) {
    const { N, rev, cs, sn, tr, ti } = F;
    for (let i = 0; i < N; i++) { const j = rev[i]; tr[j] = re[off + i * pas]; ti[j] = im[off + i * pas]; }
    for (let s = 2; s <= N; s <<= 1) {
      const h = s >> 1, st = N / s;
      for (let b = 0; b < N; b += s) for (let k = 0; k < h; k++) {
        const c = cs[k * st], d = sn[k * st], a = b + k, e = a + h;
        const xr = tr[e] * c - ti[e] * d, xi = tr[e] * d + ti[e] * c;
        tr[e] = tr[a] - xr; ti[e] = ti[a] - xi; tr[a] += xr; ti[a] += xi;
      }
    }
    for (let i = 0; i < N; i++) { re[off + i * pas] = tr[i]; im[off + i * pas] = ti[i]; }
  }
  function fft2(F, re, im) {
    const N = F.N;
    for (let r = 0; r < N; r++) fft1(F, re, im, r * N, 1);
    for (let c = 0; c < N; c++) fft1(F, re, im, c, N);
  }

  // Tirage pseudo-aléatoire répétable (même mer pour tout le monde)
  function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
  function gauss(r) { const u = Math.max(1e-7, r()), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v); }

  // ---------- Une grille de mer (cascade) : carré de L mètres, N×N points ----------
  function Cascade(N, L, kMin, kMax, seed) {
    this.N = N; this.L = L; this.kMin = kMin; this.kMax = kMax;
    this.F = prepFFT(N);
    const n = N * N;
    this.kx = new Float32Array(n); this.kz = new Float32Array(n); this.k = new Float32Array(n); this.om = new Float32Array(n);
    this.xi = [new Float32Array(n), new Float32Array(n)];          // bruit gaussien fixe (la « graine » de la mer)
    this.h0 = [new Float32Array(n), new Float32Array(n)];          // spectre actuel (re, im)
    this.h0v = [new Float32Array(n), new Float32Array(n)];         // ancien spectre, pour un fondu sans saut
    this.fondu = 0;
    const r = rng(seed);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const id = j * N + i, mi = i < N / 2 ? i : i - N, mj = j < N / 2 ? j : j - N;
      const kx = TAU * mi / L, kz = TAU * mj / L, k = Math.hypot(kx, kz);
      this.kx[id] = kx; this.kz[id] = kz; this.k[id] = k; this.om[id] = Math.sqrt(g * k);
      this.xi[0][id] = gauss(r); this.xi[1][id] = gauss(r);
    }
    // champs calculés
    this.A = [new Float32Array(n), new Float32Array(n)];   // h + i·Dx
    this.B = [new Float32Array(n), new Float32Array(n)];   // Dz + i·pente x
    this.C = [new Float32Array(n), new Float32Array(n)];   // pente z
    this.h = this.A[0]; this.dx = this.A[1]; this.dz = this.B[0]; this.sx = this.B[1]; this.sz = this.C[0];
    this.jac = new Float32Array(n);
    this.texA = new Uint8Array(n * 4); this.texB = new Uint8Array(n * 4);   // (dx, h, dz, écume) et (pente x, pente z)
    this.echD = 1; this.echS = 1; this.amp = 1;
  }
  // Spectre de Phillips orienté par le vent. dirVers : direction où va le vent (rad, 0 = nord, sens horaire)
  Cascade.prototype.spectre = function (dirVers, U, A) {
    const N = this.N, n = N * N, Lw = U * U / g, wx = Math.sin(dirVers), wz = -Math.cos(dirVers), l2 = (Lw * 0.0015) ** 2;
    // l'ancien spectre devient la source du fondu
    for (let q = 0; q < 2; q++) this.h0v[q].set(this.h0[q]);
    this.fondu = this.pret ? 1 : 0;
    let somme = 0;
    for (let id = 0; id < n; id++) {
      const k = this.k[id];
      if (k < this.kMin || k > this.kMax || k === 0) { this.h0[0][id] = this.h0[1][id] = 0; continue; }
      const c = (this.kx[id] * wx + this.kz[id] * wz) / k;
      // étalement en cos⁴ : les vagues suivent le vent (cos² donnait une mer trop croisée)
      let P = Math.exp(-1 / ((k * Lw) ** 2)) / (k ** 4) * (c * c) * (c * c) * Math.exp(-k * k * l2);
      if (c < 0) P *= 0.02;                       // presque pas de vagues qui remontent le vent
      const a = Math.sqrt(P / 2) * (TAU / this.L);   // × Δk : même mer quelle que soit la taille de la grille
      this.h0[0][id] = this.xi[0][id] * a; this.h0[1][id] = this.xi[1][id] * a;
      somme += this.h0[0][id] ** 2 + this.h0[1][id] ** 2;   // énergie réellement tirée (pas seulement attendue)
    }
    this.somme = somme; this.pret = true;
    if (A != null) this.normaliser(A);
    return somme;
  };
  // A : facteur d'amplitude commun (même spectre pour toutes les cascades)
  Cascade.prototype.normaliser = function (A) { this.amp = A; };

  // Calcule la mer à l'instant t. lambda : « pointes » des crêtes (0 = vagues rondes)
  Cascade.prototype.calculer = function (t, lambda, dtFondu) {
    const N = this.N, n = N * N, [h0r, h0i] = this.h0, [hvr, hvi] = this.h0v, [Ar, Ai] = this.A, [Br, Bi] = this.B, [Cr, Ci] = this.C;
    if (this.fondu > 0) this.fondu = Math.max(0, this.fondu - (dtFondu || 0) / 4);   // fondu de 4 s
    const wN = 1 - this.fondu, wV = this.fondu, amp = this.amp;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const id = j * N + i, mid = ((N - j) % N) * N + ((N - i) % N);
      const k = this.k[id];
      if (k === 0) { Ar[id] = Ai[id] = Br[id] = Bi[id] = Cr[id] = Ci[id] = 0; continue; }
      // signe du temps : avec la transformée utilisée ici, -ωt fait avancer les vagues DANS le sens du vent
      // (avec +ωt elles remontaient le vent : mer « en bordel » face au clapot Gerstner)
      const ph = -this.om[id] * t, c = Math.cos(ph), s = Math.sin(ph);
      // h0(k) et conj(h0(-k)), mélange ancien / nouveau spectre
      const ar = (h0r[id] * wN + hvr[id] * wV) * amp, ai = (h0i[id] * wN + hvi[id] * wV) * amp;
      const br = (h0r[mid] * wN + hvr[mid] * wV) * amp, bi = -(h0i[mid] * wN + hvi[mid] * wV) * amp;
      // h(k,t) = h0 e^{iωt} + conj(h0(-k)) e^{-iωt}
      const hr = ar * c - ai * s + br * c + bi * s, hi = ar * s + ai * c - br * s + bi * c;
      const ux = this.kx[id] / k, uz = this.kz[id] / k;
      // Dx = -i·kx/k·h·λ ; Dz idem ; pentes = i·k·h
      const dxr = ux * hi * lambda, dxi = -ux * hr * lambda, dzr = uz * hi * lambda, dzi = -uz * hr * lambda;
      const sxr = -this.kx[id] * hi, sxi = this.kx[id] * hr, szr = -this.kz[id] * hi, szi = this.kz[id] * hr;
      // emballage de deux champs réels par transformée : X + i·Y
      Ar[id] = hr - dxi; Ai[id] = hi + dxr;
      Br[id] = dzr - sxi; Bi[id] = dzi + sxr;
      Cr[id] = szr; Ci[id] = szi;
    }
    fft2(this.F, Ar, Ai); fft2(this.F, Br, Bi); fft2(this.F, Cr, Ci);
    // Jacobien (crêtes qui se replient = écume) par différences finies
    const d = this.L / N, eD = 127 / this.echD, eS = 127 / this.echS;
    const tA = this.texA, tB = this.texB, J = this.jac, hh = this.h, dx = this.dx, dz = this.dz, sx = this.sx, sz = this.sz;
    // écume qui s'accumule là où la vague se replie, puis se dissout en quelques secondes (au lieu de clignoter)
    const M = this.mousse || (this.mousse = new Float32Array(N * N)), dec = Math.exp(-(dtFondu || 0.016) / (this.vieMousse || 1.6)), sJ = this.seuilJ || 0.42;   // seulement là où la vague se replie vraiment (avant 0,74 : nappes blanches partout dans la brise)
    // écume de mer coupée (ILCA.effetsMer.ecume = 0) : on saute le Jacobien et l'accumulation (optimisation v1.25)
    const ecume = !(G.ILCA && G.ILCA.effetsMer && G.ILCA.effetsMer.ecume === 0);
    const cl = v => (v < 0 ? 0 : v > 255 ? 255 : v);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const id = j * N + i, o = id * 4;
      tA[o] = cl(128 + dx[id] * eD); tA[o + 1] = cl(128 + hh[id] * eD); tA[o + 2] = cl(128 + dz[id] * eD);
      if (ecume) {
        const ip = j * N + ((i + 1) % N), im = j * N + ((i + N - 1) % N), jp = ((j + 1) % N) * N + i, jm = ((j + N - 1) % N) * N + i;
        const jxx = 1 + (dx[ip] - dx[im]) / (2 * d), jzz = 1 + (dz[jp] - dz[jm]) / (2 * d), jxz = (dx[jp] - dx[jm]) / (2 * d);
        J[id] = jxx * jzz - jxz * jxz;
        const nv = (sJ - J[id]) * 4; M[id] = Math.max(M[id] * dec, nv > 1 ? 1 : nv);
        tA[o + 3] = cl(M[id] * 255);
      } else tA[o + 3] = 0;
      tB[o] = cl(128 + sx[id] * eS); tB[o + 1] = cl(128 + sz[id] * eS); tB[o + 2] = 0; tB[o + 3] = 255;
    }
  };
  // Hauteur (et déplacement) en un point du monde, interpolée
  Cascade.prototype.lire = function (champ, x, z) {
    const N = this.N, u = x / this.L * N, v = z / this.L * N;
    const i0 = Math.floor(u), j0 = Math.floor(v), fu = u - i0, fv = v - j0;
    const a = ((i0 % N) + N) % N, b = ((j0 % N) + N) % N, a1 = (a + 1) % N, b1 = (b + 1) % N;
    return (champ[b * N + a] * (1 - fu) + champ[b * N + a1] * fu) * (1 - fv) + (champ[b1 * N + a] * (1 - fu) + champ[b1 * N + a1] * fu) * fv;
  };
  Cascade.prototype.hauteur = function (x, z) {
    let px = x, pz = z;
    for (let it = 0; it < 2; it++) { px = x - this.lire(this.dx, px, pz); pz = z - this.lire(this.dz, px, pz); }
    return this.lire(this.h, px, pz);
  };

  // ---------- La mer complète : trois cascades à des échelles sans multiple commun ----------
  // C : longues vagues 26-250 m (casse la répétition du motif), A : vagues 2,2-26 m, B : clapot 20 cm-2,2 m.
  // Tailles de carreau 263 / 37 / 5,9 m : leurs répétitions ne tombent jamais ensemble.
  function Ocean(opts) {
    opts = opts || {};
    const N = opts.N || 64;
    this.kcC = TAU / 26; this.kc = TAU / 2.2;                  // séparations entre cascades
    this.C = new Cascade(N, opts.LC || 263, TAU / 250, this.kcC, 4711);
    this.A = new Cascade(N, opts.LA || 37, this.kcC, this.kc, 1234);
    this.B = new Cascade(N, opts.LB || 5.9, this.kc, 1e9, 9876);
    this.ref = null; this.lambda = 1.5; this.hs = 0;
    this.partC = opts.partC != null ? opts.partC : 0.6;        // hauteur des longues vagues / hauteur des vagues
  }
  // dirVient : d'où vient le vent (degrés) ; tws : nœuds ; hsCible : hauteur significative voulue pour la grande cascade (m)
  Ocean.prototype.reglerVent = function (dirVient, tws, hsCible) {
    const U = Math.max(2, tws * 0.5144);
    let dd = this.ref ? ((dirVient - this.ref.dir) % 360 + 540) % 360 - 180 : 999;
    const change = !this.ref || Math.abs(dd) > 30 || U > this.ref.U * 1.35 || U < this.ref.U / 1.35;
    if (change) {
      const vers = (dirVient + 180) * Math.PI / 180;
      const sA = this.A.spectre(vers, U), sB = this.B.spectre(vers, U), sC = this.C.spectre(vers, U);
      this.ref = { dir: dirVient, U, sA, sB, sC };
      // échelles d'encodage des textures (8 bits) selon l'énergie attendue
      this.A.echS = 0.5; this.B.echD = 1; this.B.echS = 0.5; this.C.echS = 0.25;
    }
    // amplitude commune : la cascade des vagues atteint hsCible, le clapot suit le même spectre (physiquement cohérent)
    const amp = 0.8 * hsCible / (4 * Math.sqrt(this.ref.sA) + 1e-9);
    this.A.normaliser(amp); this.B.normaliser(amp);
    // longues vagues : au plus partC × hsCible, et jamais plus que ce que donne le spectre (rien dans la pétole)
    const ampC = Math.min(amp, this.partC * hsCible / (4 * Math.sqrt(this.ref.sC) + 1e-9));
    this.C.normaliser(ampC);
    this.C.echD = Math.max(0.05, 3.2 * Math.min(4 * Math.sqrt(this.ref.sC) * ampC, hsCible) / 4 * (1 + this.lambda * 0.5) + 0.02);
    this.A.echD = Math.max(0.05, 3.2 * hsCible / 4 * (1 + this.lambda));
    this.hs = hsCible;
  };
  Ocean.prototype.calculer = function (t, dt) { this.C.calculer(t, this.lambda * 0.5, dt); this.A.calculer(t, this.lambda, dt); this.B.calculer(t, this.lambda * 0.8, dt); };
  Ocean.prototype.hauteur = function (x, z) { return this.C.hauteur(x, z) + this.A.hauteur(x, z) + this.B.lire(this.B.h, x, z); };

  ILCA.OceanFFT = Ocean;
})(typeof window !== "undefined" ? window : globalThis);
