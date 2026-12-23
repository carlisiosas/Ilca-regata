// =====================================================================
// RENDU 3D (Three.js r128) : ciel, mer, écume, sillage, embruns, bateau, marin.
// =====================================================================
(function () {
  const ILCA = window.ILCA, T = THREE, S = ILCA.sim;
  const D2R = Math.PI / 180;
  const R = {};
  const MAXO = 11;
  // instants relus pour chaque crête (s) : un peu devant elle (l'écume dévale la face) puis derrière (la mousse reste sur place et se défait)
  const TAUS = [-0.28, -0.12, 0.06, 0.26, 0.5, 0.78, 1.1, 1.45, 1.85, 2.3, 2.9, 3.6];
  const DEF = () => ILCA.deferlantes || {};
  let brise = { T: 9, ir: 1, pench: 0, levre: 0, k: 0 };   // déferlantes : seuil, normalisation, penché des crêtes, lèvre, force 0-1
  let ondes = [];
  R.setMer = function (comps) {
    ondes = comps.slice(0, MAXO); R.hsMer = 4 * Math.sqrt(ondes.reduce((s, c) => s + c.a * c.a, 0) / 2);   // hauteur significative (m)
    if (!R.waterMats) return;
    for (const m of R.waterMats) {
      const u = m.uniforms;
      for (let i = 0; i < MAXO; i++) {
        const c = ondes[i];
        u.uW.value[i].set(c ? c.dx : 0, c ? c.dz : 0, c ? c.k : 0, c ? c.a : 0);
        u.uP.value[i].set(c ? c.om : 0, c ? c.Q : 0, c ? c.ph0 : 0, 0);
        for (let q = 0; q < 3; q++) { const o = c ? c.om : 0, v = u.uBc.value, w = TAUS.slice(q * 4, q * 4 + 4).map(x => x * o); v[i * 6 + q * 2].set(...w.map(Math.cos)); v[i * 6 + q * 2 + 1].set(...w.map(Math.sin)); }
      }
      u.uAmpTot.value = Math.max(0.05, 2.23 * Math.sqrt(ondes.reduce((s, c) => s + c.a * c.a, 0)));
    }
    majBrise();
  };
  // Déferlantes : une crête casse quand son accélération dépasse un seuil. Le seuil descend avec le vent (rien sous ~10 nds,
  // quelques moutons à 13, beaucoup à 25), donc la part de mer blanche suit la réalité quelle que soit la houle.
  function majBrise() {
    const D = DEF(), f = vvTws || 0, k = S.clamp((f - (D.debut || 10)) / ((D.plein || 27) - (D.debut || 10)), 0, 1), rms = Math.sqrt(ondes.reduce((s, c) => s + (c.k * c.a) ** 2, 0) / 2) || 1;
    const Hs = 4 * Math.sqrt(ondes.reduce((s, c) => s + (c.type === "houle" ? 0 : c.a * c.a), 0) / 2);
    brise = { T: f < (D.debut || 10) ? 9 : (D.seuilDebut || 2.75) + ((D.seuilPlein || 1.6) - (D.seuilDebut || 2.75)) * Math.pow(k, 0.75), ir: 1 / rms, pench: (D.penche != null ? D.penche : 0.5) * Hs * S.clamp((f - 6) / 12, 0, 1), levre: (D.levre != null ? D.levre : 0.16) * Hs, k: k * (D.ecume != null ? D.ecume : 1) };
    if (R.waterMats) for (const m of R.waterMats) { m.uniforms.uBr.value.set(brise.T, brise.ir, brise.pench, brise.levre); m.uniforms.uBv.value.set(D.ecume != null ? D.ecume : 1, D.vie || 1.7, k, 0); }
  }
  const lisse = (a, b, x) => { const u = x < a ? 0 : x > b ? 1 : (x - a) / (b - a); return u * u * (3 - 2 * u); };
  // force de la déferlante en un point (0 = rien, 1 = la crête s'écroule), et où elle va
  R.casse = function (x, z, t) { let g = 0; for (const c of ondes) g += c.k * c.a * Math.sin(c.k * (c.dx * x + c.dz * z) - c.om * t + c.ph0); return lisse(brise.T, brise.T + 0.6, g * brise.ir); };
  R.hauteur = (x, z, t) => S.hauteurMer(ondes, x, z, t);
  // Surface exactement comme la dessine la carte graphique (Gerstner + petites vagues de vent) :
  // le bateau et la caméra se posent dessus, rien ne traverse l'eau.
  let rides = [];
  const fadeL = L => { const u = Math.min(1, Math.max(0, (L - 2.5 * 0.625) / (2.5 * 0.625))); return u * u * (3 - 2 * u); };
  R.surface = function (x, z, t) {
    let px = x, pz = z, g = 0; const wv = R.UA ? R.UA.uVentC.value : { x: 0, y: 0 };
    for (let it = 0; it < 3; it++) {
      let dx = 0, dz = 0; g = 0;
      for (const c of ondes) { if (c.a <= 0) continue; const a = c.a * fadeL(6.2832 / c.k), ph = c.k * (c.dx * px + c.dz * pz) - c.om * t + c.ph0, q = c.Q * a * Math.cos(ph); g += c.k * a * Math.sin(ph); dx += q * c.dx; dz += q * c.dz; }
      g *= brise.ir; const pe = brise.pench * lisse(0.5, 3, g); dx += wv.x * pe; dz += wv.y * pe;
      for (const c of rides) { const a = c.a * fadeL(c.L), ph = c.k * (c.dx * px + c.dz * pz) - c.om * t + c.ph, q = c.Q * a * Math.cos(ph); dx += q * c.dx; dz += q * c.dz; }
      px = x - dx; pz = z - dz;
    }
    let y = 0;
    for (const c of ondes) { if (c.a <= 0) continue; y += c.a * fadeL(6.2832 / c.k) * Math.sin(c.k * (c.dx * px + c.dz * pz) - c.om * t + c.ph0); }
    for (const c of rides) y += c.a * fadeL(c.L) * Math.sin(c.k * (c.dx * px + c.dz * pz) - c.om * t + c.ph);
    y += brise.levre * lisse(brise.T, brise.T + 0.6, g);
    if (R.fftOn) y += R.ocean.A.hauteur(x, z) + R.ocean.C.hauteur(x, z);
    return y;
  };
  // Petites vagues de vent : longueurs et directions figées (sinon toute l'eau « saute » à chaque
  // variation du vent) ; seule leur hauteur suit le vent du moment, lissée.
  let vvRef = null, vvTws = null;
  const hsPetites = f => 0.01 + 0.003 * f + 0.00045 * f * f;   // hauteur des petites vagues (m) [H] : ~3 cm à 4 nds (presque miroir), 11 cm à 12, 29 cm à 22
  function majVentVisuel(s) {
    if (!R.waterMats || s.TWS == null) return;
    const twd = s.cap * 180 / Math.PI + (s.TWA || 0);
    vvTws = vvTws == null ? s.TWS : vvTws + (s.TWS - vvTws) * 0.01;
    let dd = vvRef ? (twd - vvRef.d) % 360 : 999; if (dd > 180) dd -= 360; if (dd < -180) dd += 360;
    if (!vvRef || Math.abs(dd) > 40) {
      vvRef = { d: twd, f: Math.max(4, vvTws) };
      const wr = twd * D2R, wdx = -Math.sin(wr), wdz = Math.cos(wr);   // direction où va le vent
      for (const m of R.waterMats) m.uniforms.uWind.value.set(wdx, wdz);
      R.UA.uVentC.value.set(wdx, wdz).normalize();
      const f = vvRef.f, hsP = hsPetites(f), L0 = 1.2, L1 = Math.min(10, 2.5 + f * 0.35);
      rides = [];
      for (let i = 0; i < 12; i++) {
        const u = i / 11, L = L0 * Math.pow(L1 / L0, u), k = 2 * Math.PI / L;
        const sp = ((i * 37) % 11 / 10 - 0.5) * 110 * D2R;
        const ddx = -Math.sin(wr + sp), ddz = Math.cos(wr + sp);
        const a = hsP * 0.5 * Math.pow(L / L1, 0.75) * 0.42;
        const Q = Math.min(0.9, 0.04 / Math.max(1e-4, k * a));
        for (const m of R.waterMats) m.uniforms.uSP.value[i].set(Math.sqrt(9.81 * k), Q, i * 2.39, 0);
        rides.push({ dx: ddx, dz: ddz, k, a0: a, a, om: Math.sqrt(9.81 * k), Q, ph: i * 2.39, L });
      }
    }
    const kA = R.fftOn ? 0 : hsPetites(vvTws) / hsPetites(vvRef.f);   // mer FFT : elle remplace ces petites vagues
    if (R.fftOn && R.ocean) {
      R.ocean.reglerVent(twd, vvTws, 1.3 * hsPetites(vvTws));
      const O = R.ocean;
      for (const m of R.waterMats) { m.uniforms.uFP.value.set(O.A.L, O.A.echD, O.A.echS, 1); m.uniforms.uFQ.value.set(O.B.L, O.B.echS, 0, 0); m.uniforms.uFR.value.set(O.C.L, O.C.echD, O.C.echS, 1); }
    } else for (const m of R.waterMats) m.uniforms.uFP.value.w = 0;
    majBrise();
    rides.forEach((c, i) => { c.a = c.a0 * kA; for (const m of R.waterMats) m.uniforms.uS.value[i].set(c.dx, c.dz, c.k, c.a); });
  }

  // Texture de détail de l'eau (pente x/z de petites vagues, répétable), calculée une fois au démarrage.
  // Plus rapide que du bruit calculé à chaque pixel, et bien plus fine.
  function texDetailEau() {
    // v1.91 : de vraies vaguelettes, creux ronds et crêtes pincées (exp(sin - 1)), chacune poussée par les précédentes : elles se serrent
    // et se cassent comme du clapot, au lieu d'une somme de sinus toute lisse qui paraissait floue. Rouge / vert = pente, bleu = hauteur.
    const N = 256, d = new Uint8Array(N * N * 4), hx = new Float32Array(N * N), hz = new Float32Array(N * N), hh = new Float32Array(N * N);
    let seed = 12345; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const W = []; let kk = 2.2;
    for (let i = 0; i < 26; i++) {   // nombres d'onde entiers = texture qui se répète ; surtout dans l'axe x (le vent), les plus petites plus étalées
      const ang = (rnd() - 0.5) * (1.5 + i * 0.05), kx = Math.round(kk * Math.cos(ang)), kz = Math.round(kk * Math.sin(ang));
      if (kx || kz) W.push([kx, kz, Math.pow(Math.hypot(kx, kz), -1.12), rnd() * 6.283]);
      kk = Math.min(52, kk * 1.135);
    }
    let q2 = 0;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let gx = 0, gz = 0, h = 0, X = x / N, Y = y / N;
      for (const [kx, kz, a, ph] of W) {
        const f = 6.2832 * (kx * X + kz * Y) + ph, w = Math.exp(Math.sin(f) - 1), c = w * Math.cos(f), n2 = kx * kx + kz * kz;
        h += a * w; gx += kx * c * a; gz += kz * c * a; X -= 0.055 * c * kx / n2; Y -= 0.055 * c * kz / n2;
      }
      hx[y * N + x] = gx; hz[y * N + x] = gz; hh[y * N + x] = h; q2 += gx * gx + gz * gz;
    }
    const mx = 3.1 * Math.sqrt(q2 / (2 * N * N)), oc = v => Math.max(0, Math.min(255, 128 + 127 * v / mx));
    let h0 = 1e9, h1 = -1e9; for (const v of hh) { h0 = Math.min(h0, v); h1 = Math.max(h1, v); }
    for (let i = 0; i < N * N; i++) { d[i * 4] = oc(hx[i]); d[i * 4 + 1] = oc(hz[i]); d[i * 4 + 2] = 255 * (hh[i] - h0) / (h1 - h0); d[i * 4 + 3] = 255; }
    const t = new T.DataTexture(d, N, N, T.RGBAFormat);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter;
    t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
    return t;
  }
  // Mousse de vague (répétable, calculée une fois) : R = dentelle (mailles de bulles, plus haut = plus tenace), G = gros volumes, B = petites bulles
  function texMousse() {
    const N = 512, d = new Uint8Array(N * N * 4); let seed = 777; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const bruit = n => { const g = Float32Array.from({ length: n * n }, rnd); return (x, y) => { x *= n; y *= n; const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v); const a = ((i % n) + n) % n, b = ((j % n) + n) % n, c = (a + 1) % n, e = (b + 1) % n; return (g[b * n + a] * (1 - u) + g[b * n + c] * u) * (1 - v) + (g[e * n + a] * (1 - u) + g[e * n + c] * u) * v; }; };
    const cell = n => { const P = Array.from({ length: n * n }, () => [rnd(), rnd()]); return (x, y) => { x *= n; y *= n; const i = Math.floor(x), j = Math.floor(y); let f1 = 9, f2 = 9; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const q = P[(((j + b) % n) + n) % n * n + (((i + a) % n) + n) % n], dx = i + a + q[0] - x, dy = j + b + q[1] - y, r = dx * dx + dy * dy; if (r < f1) { f2 = f1; f1 = r; } else if (r < f2) f2 = r; } return Math.sqrt(f2) - Math.sqrt(f1); }; };
    const b1 = bruit(5), b2 = bruit(11), b3 = bruit(23), b4 = bruit(51), b5 = bruit(117), c1 = cell(9), c2 = cell(21), c3 = cell(47);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N, v = y / N, w1 = b2(u, v) - 0.5, w2 = b2(v, u) - 0.5, w3 = b3(u, v) - 0.5, w4 = b3(v, u) - 0.5, U = u + w1 * 0.07 + w3 * 0.03, V = v + w2 * 0.07 + w4 * 0.03;
      const vol = b1(u, v) * 0.34 + b2(u, v) * 0.28 + b3(u, v) * 0.2 + b4(u, v) * 0.12 + b5(u, v) * 0.06, m1 = 1 - Math.min(1, c1(U, V) / 0.55), m2 = 1 - Math.min(1, c2(U, V) / 0.6), m3 = 1 - Math.min(1, c3(u, v) / 0.7);
      const o = (y * N + x) * 4; d[o] = 255 * Math.min(1, Math.max(m1 * m1 * 0.95, m2 * m2 * (0.35 + 0.7 * b2(u, v))) * 0.72 + m3 * 0.1 + b4(u, v) * 0.18); d[o + 1] = 255 * Math.min(1, Math.max(0, (vol - 0.22) * 1.8)); d[o + 2] = 255 * (m3 * 0.6 + b5(u, v) * 0.4); d[o + 3] = 255;
    }
    const t = new T.DataTexture(d, N, N, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
  }
  // Éclaboussure : une poignée de gouttes de toutes tailles (chaque particule la tourne à sa façon), au lieu d'une boule blanche
  function texGouttes() {
    const N = 128, c = document.createElement("canvas"); c.width = c.height = N; const x = c.getContext("2d"); let seed = 99; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 95; i++) { const a = rnd() * 6.283, r = Math.pow(rnd(), 0.8) * 52, R0 = (1 + 8 * Math.pow(rnd(), 4)) * (1.15 - r / 75), X = 64 + Math.cos(a) * r, Y = 64 + Math.sin(a) * r, g = x.createRadialGradient(X, Y, 0, X, Y, R0 * 1.5); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.5, "rgba(255,255,255,.75)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.beginPath(); x.arc(X, Y, R0 * 1.5, 0, 7); x.fill(); }
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 34); g.addColorStop(0, "rgba(255,255,255,.5)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, N, N);
    const t = new T.CanvasTexture(c); t.anisotropy = 1; return t;
  }
  const GLSL_NOISE = `
    float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float ns(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),u.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),u.x),u.y);}
    float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*ns(p);p*=2.03;a*=.5;}return s;}`;
  // uCouv : couverture nuageuse 0 (grand bleu) à 1 (couvert, soleil voilé à contre-jour)
  // couleurs du ciel : data/palette.js (uCielH horizon, uCielZ haut du ciel, uSol soleil, uChaud = soleil bas)
  const GLSL_SKY = `
    uniform float uCouv,uChaud;uniform vec3 uCielH,uCielZ,uSol,uSolBas;uniform vec4 uNuage;uniform vec4 uGrain[3];uniform vec3 uGradC,uGradF;uniform float uGradK;
    uniform vec4 uCouches;uniform vec2 uVentC;uniform vec3 uNuitT;uniform float uNuit;   // couches de nuages : x basse (stratus/stratocumulus/cumulus), y moyenne (alto), z haute (cirrus), w convection 0 (stratus) → 1 (cumulus)
    // étalonnage par spot (valeurs linéaires, avant le tone mapping) : lumières vers le chaud, ombres vers le froid
    vec3 etalonner(vec3 c){float l=dot(c,vec3(.2126,.7152,.0722));vec3 t=mix(uGradF,uGradC,smoothstep(.04,.5,l));
      t/=max(dot(t,vec3(.2126,.7152,.0722)),1e-3);return c*mix(vec3(1.),t,uGradK);}   // teinte multipliée : garde la saturation
    // couverture d'un nuage en q (coordonnées du plan des nuages, ~1500 m d'altitude, 1 unité ≈ 1 km)
    // couche basse (~1 km) : stratus (nappe continue), stratocumulus (rouleaux serrés), cumulus (boules séparées), selon la convection
    float nuageBas(vec2 q,out float ep){float cv=uCouches.x,cn=uCouches.w;if(cv<=.005){ep=0.;return 0.;}
      float f1=fbm(q),f2=fbm(q*2.7+3.1),fl=fbm(q*.31+9.7);
      float st=max(smoothstep(.66-.62*cv,.9-.52*cv,fl*.75+f1*.25),smoothstep(.75,.95,cv)*(.88+.12*f1));
      float sc=smoothstep(.58-.52*cv,.7-.42*cv,f1*.68+f2*.3+.06*sin(dot(q,vec2(3.1,1.7))));
      vec2 qc=q*.6;float cu=smoothstep(.67-.33*cv,.72-.33*cv,fbm(qc)*.75+fbm(qc*2.9+3.1)*.35);
      float a=smoothstep(.2,.5,cn),b=smoothstep(.55,.85,cn);
      ep=smoothstep(.3,.85,mix(mix(fl*.6+f1*.5,f1*.6+f2*.5,a),f1*.5+f2*.6,b));
      return mix(mix(st,sc,a),cu,b);}
    // la même couche sans les cumulus (le ciel dessine les cumulus en relief à part)
    float nuageStrat(vec2 q,out float ep){float cv=uCouches.x,cn=uCouches.w;if(cv<=.005){ep=0.;return 0.;}
      float f1=fbm(q),f2=fbm(q*2.7+3.1),fl=fbm(q*.31+9.7);
      float st=max(smoothstep(.66-.62*cv,.9-.52*cv,fl*.75+f1*.25),smoothstep(.75,.95,cv)*(.88+.12*f1));
      float sc=smoothstep(.58-.52*cv,.7-.42*cv,f1*.68+f2*.3+.06*sin(dot(q,vec2(3.1,1.7))));
      float a=smoothstep(.2,.5,cn);ep=smoothstep(.3,.85,mix(fl*.6+f1*.5,f1*.6+f2*.5,a));
      return mix(st,sc,a);}
    // cumulus en relief : la couche est découpée en tranches de 1 à 2 km d'altitude ; plus haut, seul le cœur du nuage reste (dôme)
    // près de l'horizon on voit leurs flancs blancs qui montent, au-dessus de nous leur base plate et grise
    vec4 cumulus(vec3 d,float s,vec3 sn){float cv=uCouches.x;if(cv<=.005||uCouches.w<.55)return vec4(0.);
      // le rayon monte de la base (~1 km) au sommet (~2,2 km) ; à chaque altitude, il touche le nuage si le relief du nuage (dôme) y arrive
      vec2 q0=d.xz/(d.y+.08)*1.4,sd=normalize(sn.xz+1e-4)*.05;float th=.67-.33*cv;
      vec3 col=vec3(0.);float acc=0.;
      #if QUAL>1
      const int NC=7;
      #elif QUAL>0
      const int NC=4;
      #else
      const int NC=2;
      #endif
      float par=1.2*smoothstep(.03,.3,d.y);   // près de l'horizon, pas de décalage entre tranches (sinon on voit des « assiettes » empilées)
      for(int k=0;k<NC;k++){float t=(float(k)+.5)/float(NC);
        vec2 q=(q0*(1.+par*t)+uNuage.xy)*.6;
        float f=fbm(q)*.75+fbm(q*2.9+3.1)*.35;
        float h=(f-th)/.22;                                  // hauteur du nuage à cet endroit (0 = base, 1 = sommet)
        float a=smoothstep(t-.12,t+.04,h)*smoothstep(0.,.04,d.y);
        if(a<=.001)continue;
        float fs=fbm(q+sd)*.75+fbm((q+sd)*2.9+3.1)*.35;      // vers le soleil : moins de nuage = flanc éclairé
        float lum=clamp(.55+.45*t+(f-fs)*3.,0.,1.15);
        vec3 ck=mix(vec3(.56,.60,.66),vec3(.98,.99,1.),lum)*(1.-.25*smoothstep(.3,.8,d.y)*(1.-t));   // base grise vue d'en dessous
        ck+=uSol*pow(s,4.)*.35*clamp((f-fs)*6.,0.,1.);
        col+=(1.-acc)*a*ck;acc+=(1.-acc)*a;if(acc>.98)break;}
      col=acc>0.?col/acc:col;col*=mix(vec3(1.),uSolBas*1.25+.25,uChaud*.45);
      return vec4(col,acc*smoothstep(.55,.85,uCouches.w));}
    float nuageQ(vec2 q,out float ep){return nuageBas(q,ep);}
    // couche moyenne (~3,5 km) : altocumulus (petits moutons) ou altostratus (voile gris, soleil comme derrière un verre dépoli)
    float nuageMoyen(vec2 q){float cv=uCouches.y;if(cv<=.005)return 0.;
      float as=smoothstep(.72-.62*cv,.96-.5*cv,fbm(q*.5+4.));
      float ac=smoothstep(.64-.3*cv,.72-.26*cv,ns(q*7.)*.5+fbm(q*1.6+2.)*.62);
      return mix(ac,as,smoothstep(.5,.85,cv));}
    // couche haute (~9 km) : cirrus en filaments étirés dans le vent d'altitude, cirrostratus (voile laiteux) quand c'est plein
    float nuageHaut(vec2 q){float cv=uCouches.z;if(cv<=.005)return 0.;vec2 w=uVentC,wp=vec2(-w.y,w.x);
      vec2 r=vec2(dot(q,w)*.45,dot(q,wp)*3.2);
      float ci=smoothstep(.56-.26*cv,.82-.2*cv,fbm(r+vec2(fbm(q*.8)*1.6,0.)))*(.35+.65*fbm(q*.3+1.));
      return max(ci,smoothstep(.6,.95,cv)*.55);}
    // couleur de la couche basse vue d'en dessous (d.y grand) ou de côté (près de l'horizon), éclairée par le soleil
    vec3 couleurBas(float ep,float dy,float s,float bord){float cv=uCouches.x,cn=uCouches.w;
      float a=smoothstep(.2,.5,cn),b=smoothstep(.55,.85,cn);
      vec3 st=mix(vec3(.73,.75,.78),vec3(.39,.42,.47),ep*(.4+.6*cv));                 // stratus : gris uniforme, plus sombre s'il est épais
      vec3 sc=mix(vec3(.85,.86,.89),vec3(.44,.47,.53),ep*(.5+.5*cv));                  // stratocumulus : cellules claires, creux gris
      vec3 cu=mix(vec3(.98,.98,.99),vec3(.55,.58,.64),smoothstep(.04,.45,dy)*ep);      // cumulus : flancs blancs au loin, base grise au-dessus de nous
      vec3 c=mix(mix(st,sc,a),cu,b);
      c*=mix(vec3(1.),uSolBas*1.25+.25,uChaud*.45*(1.-.5*cv));                          // couchant : nuages dorés
      return c+uSol*pow(s,6.)*bord*(.5+.5*b)*(1.-.6*cv);}                              // liseré lumineux côté soleil
    // grains (gros nuages noirs du modèle de vent, js/vent.js) : xy = position dans le plan des nuages, z = rayon, w = intensité
    float grainQ(vec2 q,float f){float g=0.;for(int i=0;i<3;i++){if(uGrain[i].w<=0.)continue;
      float d=length(q-uGrain[i].xy)/uGrain[i].z+(f-.5)*.7;g=max(g,smoothstep(1.25,.35,d)*uGrain[i].w);}return g;}
    // grain vu de loin : un cumulonimbus. Base plate et sombre vers 550 m, tour bourgeonnante, enclume plate vers 2,7 km
    // étirée sous le vent, rideau de pluie strié jusqu'à la mer. Éclairé par le soleil (bourgeons, liseré argenté à contre-jour).
    // Renvoie couleur (écran) + opacité.
    vec4 grainCol(vec3 d,vec3 sn){vec4 R=vec4(0.);float dl=max(length(d.xz),1e-4);vec2 h=d.xz/dl,hp=vec2(h.y,-h.x);float te=d.y/dl;
      vec2 sl=normalize(sn.xz+1e-4);float sLat=dot(sl,hp),sFace=dot(sl,h);   // soleil sur le côté / derrière le nuage (contre-jour) / dans notre dos
      float wl=dot(normalize(uVentC+1e-4),hp);   // vent vu de côté : l'enclume et la pluie partent de ce côté
      for(int i=0;i<3;i++){if(uGrain[i].w<=0.)continue;vec2 c=uGrain[i].xy-uNuage.xy;float a=dot(c,h);if(a<=0.)continue;
        vec2 o=c-a*h;float ls=o.x*h.y-o.y*h.x;
        float X=ls/uGrain[i].z,Y=a*(1500./1.4)*te/1000.,rk=uGrain[i].z*(1500./1.4)/1000.;   // X en rayons, Y en km
        vec2 sd=uGrain[i].xy*7.;
        vec2 P=vec2(X*rk,Y)*1.7+sd;
        float b=fbm(P),b2=fbm(P*2.6+3.3),b3=ns(P*7.+1.7);
        float anv=smoothstep(1.85,2.45,Y);                               // enclume : s'élargit en haut, surtout sous le vent
        float Xa=X-wl*.9*anv;
        float amp=.35+.4*smoothstep(.6,1.6,Y);                           // bourgeons plus gros en haut de la tour (chou-fleur)
        float W=mix(1.-.04*smoothstep(.8,2.,Y),1.45+.5*abs(wl),anv)+((b-.5)*.6+(b2-.5)*.26)*amp/.6+(b3-.5)*.05;
        float top=2.78+(b2-.5)*.14;
        float dome=2.78-1.1*pow(clamp(abs(Xa)/max(W,.2),0.,1.),2.2)*(1.-anv);   // la tour finit en dôme si l'enclume ne la couvre pas
        top=min(top,max(dome,2.2+(b-.5)*.3));
        float base=.55+(b2-.5)*.05+.22*pow(clamp(abs(X)/max(W,.2),0.,1.),6.);   // base plate, coins arrondis
        W*=.94+.06*smoothstep(base,base+.3,Y);
        float corps=smoothstep(W,W-.06,abs(Xa))*smoothstep(base-.015,base+.035,Y)*smoothstep(top+.02,top-.05,Y);
        // éclairage : tour blanche au soleil, base grise sombre ; à contre-jour tout s'assombrit sauf un liseré argenté sur les bords
        float bs=fbm(P+vec2(sLat*.09,.07));float bump=clamp(.5+(b-bs)*5.,0.,1.);
        float ep=clamp((W-abs(Xa))/max(W,.2),0.,1.);                     // épaisseur traversée
        float cj=smoothstep(-.2,.8,sFace);                                // contre-jour
        float lum=(.38+.62*smoothstep(.5,2.1,Y))*(.45+.55*smoothstep(.55,1.25,Y))*(.62+.38*bump)*(.85+.3*(b2-.5));
        lum*=mix(1.,.42+.4*(1.-ep),cj);
        lum+=.18*smoothstep(.2,1.,sign(Xa)*sLat)*(1.-ep)*(1.-cj);         // flanc tourné vers le soleil
        float argent=cj*pow(1.-ep,5.)*smoothstep(.7,1.4,Y);
        vec3 sombre=vec3(.15,.16,.185),clair=mix(vec3(.94,.95,.97),vec3(.68,.70,.74),uCouv);
        vec3 col=mix(sombre,clair,clamp(lum,0.,1.))+uSol*argent*.5+uSolBas*uChaud*lum*.2;
        // rideau de pluie : stries verticales, penchées sous le vent, plus claires que la base, jusqu'à la mer
        float xr=X+wl*.22*(base-Y);
        float st=fbm(vec2(xr*rk*6.+sd.x,Y*.45+sd.y)),st2=ns(vec2(xr*rk*22.,Y*1.3));
        float pluie=.6*smoothstep(.8,.25,abs(xr)+(b2-.5)*.25)*(.55+.45*smoothstep(.3,.7,st*.8+st2*.3))*(1.-smoothstep(base-.06,base+.01,Y))*(.75+.25*smoothstep(0.,.35,Y));
        vec3 pc=mix(vec3(.34,.36,.39),clair*.6,.2);
        float al=max(corps,pluie);if(al<=0.)continue;
        vec3 cc=corps>=pluie?col:pc;
        float brume=1.-exp(-a*(1500./1.4)/30000.);cc=mix(cc,uCielH,brume*.5);
        al*=uGrain[i].w;if(al>R.a)R=vec4(cc,al);}
      return R;}
    vec3 skyCol(vec3 d,vec3 sun){float y=max(d.y,0.);
      vec3 c=mix(uCielH,uCielZ,1.-exp(-y*9.));c*=1.-.18*y*y;
      float gh=dot(uCielH,vec3(.333)),gz=dot(uCielZ,vec3(.333));
      vec3 g=mix(mix(vec3(gh*.86),uCielH*.86,.25),mix(vec3(gz*.6),uCielZ*.6,.25),pow(y,.6));
      c=mix(c,g,uCouv);
      vec2 hz=normalize(d.xz+1e-4),sz=normalize(sun.xz+1e-4);float face=pow(max(dot(hz,sz),0.),3.);
      c=mix(c,uSolBas,exp(-y*7.)*uChaud*(.35+.55*face));
      float s=max(dot(d,sun),0.);c+=uSol*(pow(s,8.)*(.18+.25*uCouv)+pow(s,64.)*(.3+.5*uCouv));
      c+=uSolBas*exp(-y*28.)*(.25+.75*face)*max(uCouv*.55,uChaud*.5);
      return c;}`;

  R.init = function (canvas, lieu) {
    lieu = lieu || {};
    const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));   // ajusté ensuite selon la fluidité
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.95;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFShadowMap;   // (PCFSoft avant v1.25 : filtre bien plus cher sur téléphone pour un bord à peine plus doux)
    renderer.shadowMap.autoUpdate = false;       // ombres recalculées une image sur deux (R.maj)
    const scene = new T.Scene();
    // couleurs d'ambiance partagées par le ciel et l'eau (remplies par R.setAmbiance depuis data/palette.js)
    R.UA = { uCielH: { value: new T.Color() }, uCielZ: { value: new T.Color() }, uSol: { value: new T.Color() }, uSolBas: { value: new T.Color() },
      uChaud: { value: 0 }, uEauBas: { value: new T.Color() }, uEcume: { value: new T.Color() },
      uRefl: { value: null }, uRefM: { value: new T.Matrix4() }, uRefOn: { value: 0 }, uRefH: { value: 0 },
      uNuage: { value: new T.Vector4() }, uGrain: { value: [0, 1, 2].map(() => new T.Vector4()) }, uGradC: { value: new T.Color() }, uGradF: { value: new T.Color() }, uGradK: { value: 0 },
      uCouches: { value: new T.Vector4(0.3, 0, 0.2, 0.7) }, uVentC: { value: new T.Vector2(1, 0) },
      uNuitT: { value: new T.Vector3(1, 1, 1) }, uNuitM: { value: new T.Vector3(1, 1, 1) }, uNuit: { value: 0 } };   // course de nuit : teinte du ciel et de la mer, 0 (jour) → 1 (nuit)   // nuages ancrés au monde : xy = décalage vu de la caméra, zw = dérive avec le vent
    R.UNE = { value: 1 };   // nuit : luminosité de l'écume des bateaux (data/palette.js ILCA.nuit.ecume)
    const fogCol = new T.Color();
    scene.fog = new T.Fog(fogCol, 1200, 20000);
    const cam = new T.PerspectiveCamera(55, 1, 0.1, 45000);
    Object.assign(R, { renderer, scene, cam, fogCol });

    const sunDir = new T.Vector3(-0.5, 0.55, -0.67).normalize();
    R.sunDir = sunDir;
    const hemi = new T.HemisphereLight(0xffffff, 0x000000, 0.9); scene.add(hemi); R.hemi = hemi;
    const sun = new T.DirectionalLight(0xffffff, 1.6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    const sc = sun.shadow.camera; sc.left = -6; sc.right = 6; sc.top = 7; sc.bottom = -5; sc.near = 1; sc.far = 60;
    sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02;
    scene.add(sun); scene.add(sun.target); R.sun = sun;

    // ---------- Ciel avec nuages ----------
    const skyMat = new T.ShaderMaterial({
      defines: { QUAL: 2 },
      side: T.BackSide, depthWrite: false, fog: false,
      uniforms: Object.assign({ uSun: { value: sunDir }, uT: { value: 0 }, uCouv: { value: 0.3 } }, R.UA),
      vertexShader: "varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: GLSL_NOISE + GLSL_SKY + `
        uniform vec3 uSun,uEauBas;uniform float uT;varying vec3 vD;
        void main(){vec3 d=normalize(vD);vec3 c=skyCol(d,uSun);vec3 c0=c;
          float s=max(dot(d,uSun),0.);c+=uSol*pow(s,900.)*6.;
          if(d.y>0.){vec2 p=d.xz/(d.y+.08)*1.4+uNuage.xy;
            // couche haute : cirrus (et halo de 22° autour du soleil sous un voile de cirrostratus)
            {vec2 qh=d.xz/(d.y+.03)*(1.4*1500./9000.)+uNuage.xy*.17+vec2(11.,3.);
             float hh=nuageHaut(qh)*smoothstep(0.,.07,d.y);
             c=mix(c,mix(vec3(.97,.97,.99),uSolBas*1.3,uChaud*.55)+uSol*pow(s,8.)*.3,hh*.7);
             float an=acos(clamp(s,-1.,1.));c+=uSol*.07*exp(-pow((an-.384)/.022,2.))*smoothstep(.55,.9,uCouches.z)*(1.-uCouches.x)*(1.-uCouches.y);}
            // couche moyenne : altocumulus / altostratus
            {vec2 qm=d.xz/(d.y+.05)*(1.4*1500./3500.)+uNuage.xy*.43+vec2(5.3,1.1);
             float mm=nuageMoyen(qm)*smoothstep(0.,.09,d.y);
             vec3 mc=mix(vec3(.88,.89,.91),vec3(.58,.60,.64),uCouches.y)*mix(vec3(1.),uSolBas*1.3+.2,uChaud*.5)+uSol*pow(s,10.)*.25*(1.-uCouches.y);
             c=mix(c,mc,mm*.85);}
            // couche basse
            float ep;float cl=nuageStrat(p,ep)*smoothstep(0.,.18-.12*uCouches.x,d.y)*(1.-smoothstep(.55,.85,uCouches.w));
            float bord=1.-ep;
            #if QUAL>0
            if(cl>0.){float e2;float cs=nuageStrat(p+normalize(uSun.xz+1e-4)*.07,e2);bord=clamp(1.-cs,0.,1.);}   // bord du nuage tourné vers le soleil = plus clair
            #endif
            c=mix(c,couleurBas(ep,d.y,s,bord),cl*.96);
            vec4 cu=cumulus(d,s,uSun);c=mix(c,cu.rgb,cu.a*.97);cl=max(cl,cu.a);
            // grain : masse sombre et épaisse, base presque noire, sommet gris éclairé
            // un grain est une tour (cumulonimbus) : on le projette sur 3 plans (600, 1500, 2800 m) pour qu'il monte au-dessus de l'horizon
            vec4 gv=grainCol(d,uSun);
            float g0=grainQ(uNuage.xy+d.xz/(d.y+.02)*.56,fbm(p*1.9))*smoothstep(.3,.6,d.y);if(g0>gv.a)gv=vec4(vec3(.09,.10,.12)*(.8+.4*fbm(p*3.1)),g0);   // dessous : la base sombre au-dessus de nous
            gv.a*=smoothstep(-.01,.01,d.y)*(1.-cl*.9*smoothstep(.7,.9,uCouches.x));   // derrière une couche de stratus, on ne voit pas la tour
            if(gv.a>0.)c=mix(c,gv.rgb,gv.a*.97);
            c+=uSol*pow(s,300.)*2.*uCouv*(1.-ep);}
          else c=uEauBas;
          // nuit : tout s'assombrit, puis étoiles (cachées par les nuages) et lune
          if(uNuit>0.){float na=clamp(length(c-c0)*5.,0.,1.);c*=uNuitT;
            if(d.y>0.){vec2 q=d.xz/(d.y+.35)*260.;vec2 g=floor(q);float h=fract(sin(dot(g,vec2(12.9898,78.233)))*43758.5453);
              vec2 o=vec2(fract(h*17.3),fract(h*31.7))*.6+.2;float r=length(fract(q)-o);
              float st=step(.986,h)*exp(-r*r*90.)*(.35+.65*fract(h*91.))*(.75+.25*sin(uT*(1.5+h*3.)+h*40.));
              c+=vec3(.85,.9,1.)*st*uNuit*(1.-na)*smoothstep(.02,.25,d.y);}
            c+=uSol*pow(s,4000.)*uNuit*.5;}
          gl_FragColor=vec4(mix(c,etalonner(c),.4),1.);}`   // ciel : étalonnage atténué (sinon les nuages blancs virent au rose)
    });
    const sky = new T.Mesh(new T.SphereGeometry(30000, 40, 20), skyMat);
    scene.add(sky); Object.assign(R, { sky, skyMat });
    // ---------- Mer (vagues de Gerstner, mêmes ondes que la physique) ----------
    // ---------- Mer : mêmes grandes vagues que la physique + petites vagues de vent (image seulement) ----------
    const NS = 12;
    const mkWaterMat = (loin) => new T.ShaderMaterial({
      defines: { QUAL: 2, NRIS: 24, MERFX: ILCA.effetsMer && ILCA.effetsMer.ecume > 0 ? 1 : 0 },   // niveau de qualité (R.setQualite) : effets coupés en basse
      uniforms: {
        uT: { value: 0 }, uW: { value: Array.from({ length: MAXO }, () => new T.Vector4()) },
        uP: { value: Array.from({ length: MAXO }, () => new T.Vector4()) },
        uS: { value: Array.from({ length: NS }, () => new T.Vector4()) }, uSP: { value: Array.from({ length: NS }, () => new T.Vector4()) },
        uBc: { value: Array.from({ length: MAXO * 6 }, () => new T.Vector4()) }, uBr: { value: new T.Vector4(9, 1, 0, 0) }, uBv: { value: new T.Vector4(1, 1.7, 0, 0) },
        uAmpTot: { value: 0.3 }, uCam: { value: new T.Vector3() }, uSun: { value: sunDir }, uFog: { value: fogCol }, uFogNF: { value: new T.Vector3(900, 16000, 0.92) },
        uFoam: { value: 0.3 }, uMerFx: { value: (ILCA.effetsMer && ILCA.effetsMer.ecume) || 0 }, uChop: { value: 1 }, uG: { value: Array.from({ length: 24 }, () => new T.Vector4(0, 0, 1, 0)) },
        uHole: { value: new T.Vector3(0, 0, 99) }, uLoin: { value: loin ? 1 : 0 }, uWind: { value: new T.Vector2(0, 1) }, uFlux: { value: new T.Vector2(0, 0) },
        uDeep: { value: new T.Color() }, uScat: { value: new T.Color() }, uCreux: { value: new T.Color() }, uCorps: { value: new T.Color() }, uCrete: { value: new T.Color() },
        uBeau: { value: new T.Vector4(1, 1, 1, 1) }, uBeau2: { value: new T.Vector4(0.45, 0.1, 0.6, 0.5) }, uCouv: { value: 0.3 },
        uDet: { value: R.texDet }, uMo: { value: R.texMousse || (R.texMousse = texMousse()) },
        uRid: { value: 1 }, uFA: { value: R.texFA }, uFAs: { value: R.texFAs }, uFB: { value: R.texFB },
        uFP: { value: new T.Vector4(37, 1, 0.5, 0) }, uFQ: { value: new T.Vector4(5.9, 0.5, 0, 0) }, uNG: { value: 0.9 },
        uTr: { value: R.trail.tex }, uTrP: { value: new T.Vector4(0, 0, 180, 0) }, uKb: { value: [0, 1, 2, 3, 4, 5].map(() => new T.Vector4(0, 0, 0, 0)) }, uKc: { value: [0, 1, 2, 3, 4, 5].map(() => new T.Vector4(1, 1.9, 0, 0)) }, uBoat: { value: new T.Matrix4() }, uBoatOn: { value: 0 }, uKh: { value: [0, 1, 2, 3, 4, 5].map(() => new T.Vector4(0, 0, 0, 0)) }, uDev: { value: (ILCA.physique.devent && ILCA.physique.devent.longueur) || 20 },
        uFC: { value: R.texFC }, uFCs: { value: R.texFCs }, uFR: { value: new T.Vector4(263, 0.2, 0.25, 0) }, uSSS: { value: 1 },
        uNuitT: R.UA.uNuitM, uNuit: R.UA.uNuit, uCielH: R.UA.uCielH, uCielZ: R.UA.uCielZ, uSol: R.UA.uSol, uSolBas: R.UA.uSolBas, uChaud: R.UA.uChaud, uEcume: R.UA.uEcume, uNuage: R.UA.uNuage, uGrain: R.UA.uGrain, uCouches: R.UA.uCouches, uVentC: R.UA.uVentC, uGradC: R.UA.uGradC, uGradF: R.UA.uGradF, uGradK: R.UA.uGradK,
        uCote: { value: null }, uCoteP: { value: new T.Vector4(0, 0, 1, 1) }, uCoteOn: { value: 0 },
        uRefl: R.UA.uRefl, uRefM: R.UA.uRefM, uRefOn: R.UA.uRefOn, uRefH: R.UA.uRefH
      },
      vertexShader: `
        #if __VERSION__ >= 300
        #define TLOD textureLod
        #else
        #define TLOD texture2DLod
        #endif
        uniform sampler2D uFA,uFC;uniform vec4 uFP,uFR;
        uniform float uT,uAmpTot,uLoin;uniform vec4 uW[${MAXO}];uniform vec4 uP[${MAXO}];uniform vec4 uS[${NS}];uniform vec4 uSP[${NS}];uniform vec3 uCam;uniform vec2 uWind;uniform vec4 uBc[${MAXO*6}];uniform vec4 uBr,uBv;
        varying vec3 vW;varying vec3 vN;varying float vJ;varying float vH;varying vec3 vB;
        void main(){vec4 w=modelMatrix*vec4(position,1.);vec2 p0=w.xz;vec3 P=vec3(p0.x,0.,p0.y);
          vec3 N=vec3(0.,1.,0.);float J=1.;
          float dc=length(p0-uCam.xz);
          float cell=uLoin>.5?max(1.5,dc*.03):.625;
          vec2 wd=normalize(uWind);float sg=0.,dg=0.;vec4 b1=vec4(0.),b2=vec4(0.),b3=vec4(0.);
          for(int i=0;i<${MAXO};i++){vec2 d=uW[i].xy;float k=uW[i].z,a=uW[i].w,om=uP[i].x,Q=uP[i].y;
            if(a<=0.)continue;float L=6.2832/k;a*=smoothstep(2.5*cell,5.*cell,L);
            float ph=k*dot(d,p0)-om*uT+uP[i].z;float s=sin(ph),c=cos(ph);
            float ka=k*a;sg+=ka*s;dg+=k*ka*c*dot(d,wd);   // sin(ph+om*tau) sans nouveau sinus : l'état de la crête un peu avant et un peu après
            b1+=ka*(s*uBc[i*6]+c*uBc[i*6+1]);b2+=ka*(s*uBc[i*6+2]+c*uBc[i*6+3]);b3+=ka*(s*uBc[i*6+4]+c*uBc[i*6+5]);
            P.x+=Q*a*d.x*c;P.z+=Q*a*d.y*c;P.y+=a*s;
            N.x-=d.x*k*a*c;N.z-=d.y*k*a*c;N.y-=Q*k*a*s;J-=Q*k*a*s;}
          float fs=1.-smoothstep(70.,220.,dc);
          if(fs>0.&&uFP.w<.5)for(int i=0;i<${NS};i++){vec2 d=uS[i].xy;float k=uS[i].z,a=uS[i].w*fs,om=uSP[i].x,Q=uSP[i].y;
            if(a<=0.)continue;float L=6.2832/k;a*=smoothstep(2.5*cell,5.*cell,L);
            float ph=k*dot(d,p0)-om*uT+uSP[i].z;float s=sin(ph),c=cos(ph);
            P.x+=Q*a*d.x*c;P.z+=Q*a*d.y*c;P.y+=a*s;
            N.x-=d.x*k*a*c;N.z-=d.y*k*a*c;N.y-=Q*k*a*s;J-=Q*k*a*s;}
          // mer FFT (grande cascade) : déplacement lu dans la texture, plus flou au loin (niveau de détail)
          if(uFP.w>.5){float lod=clamp(log2(max(cell,.01)/(uFP.x/64.)),0.,6.);float fa=1.-smoothstep(150.,320.,dc);
            if(fa>0.){vec3 D=(TLOD(uFA,p0/uFP.x,lod).rgb*2.-1.)*uFP.y*fa;P+=D.rgb;}
            // longues vagues (3e cascade, 263 m) : jusqu'à l'horizon, elles cassent la répétition des deux autres
            float lodC=clamp(log2(max(cell,.01)/(uFR.x/64.)),0.,6.);float fc=1.-smoothstep(900.,3000.,dc);
            if(fc>0.){vec3 DC=(TLOD(uFC,p0/uFR.x,lodC).rgb*2.-1.)*uFR.y*fc;P+=DC;}}
          // déferlante : la crête penche sous le vent (face raide, dos doux), une lèvre se forme et la mousse reste derrière
          {sg*=uBr.y;float u=clamp((sg-.5)/2.5,0.,1.);float pe=u*u*(3.-2.*u);P.xz+=wd*uBr.z*pe;
           N.y*=clamp(1.+uBr.z*6.*u*(1.-u)/2.5*dg*uBr.y,.45,1.3);
           float act=smoothstep(uBr.x,uBr.x+.6,sg);P.y+=act*uBr.w;
           vec4 T0=vec4(uBr.x-.02),T1=vec4(uBr.x+.72),iv=vec4(-1./uBv.y);
           vec4 m1=smoothstep(T0,T1,b1*uBr.y)*vec4(.7,.95,1.,.95),m2=smoothstep(T0,T1,b2*uBr.y)*exp(vec4(.5,.78,1.1,1.45)*iv)*1.15,m3=smoothstep(T0,T1,b3*uBr.y)*exp(vec4(1.85,2.3,2.9,3.6)*iv)*1.15;
           m1=max(m1,max(m2,m3));vB=vec3(sg,act,max(max(m1.x,m1.y),max(m1.z,m1.w)));}
          vW=P;vN=normalize(N);vJ=J;vH=P.y/max(uAmpTot,.05);
          gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
      fragmentShader: GLSL_NOISE + GLSL_SKY + `
        uniform float uT,uFoam,uMerFx,uChop,uLoin,uRid,uNG;uniform vec4 uW[${MAXO}];uniform vec4 uP[${MAXO}];uniform vec4 uS[${NS}];uniform vec4 uSP[${NS}];uniform vec4 uG[24];uniform sampler2D uFA,uFAs,uFB,uFCs;uniform vec4 uFP,uFQ,uFR;uniform float uSSS;uniform sampler2D uDet,uTr,uCote,uRefl;uniform vec4 uCoteP;uniform float uCoteOn,uRefOn,uRefH;uniform mat4 uRefM;uniform vec4 uTrP;uniform vec4 uKb[6];uniform vec4 uKc[6];uniform vec4 uKh[6];uniform float uDev;uniform vec3 uCam,uSun,uFog,uFogNF,uHole,uDeep,uScat,uCreux,uCorps,uCrete,uEcume;uniform vec4 uBeau,uBeau2;uniform float uAmpTot;uniform vec2 uWind,uFlux;
        varying vec3 vW;varying vec3 vN;varying float vJ;varying float vH;varying vec3 vB;uniform vec4 uBr,uBv;uniform sampler2D uMo;
        vec2 wv(vec2 p,vec2 d,float k,float a){float ph=k*dot(d,p)-sqrt(9.81*k)*uT;return d*k*a*cos(ph);}
        uniform mat4 uBoat;uniform float uBoatOn;
        void main(){
          // à bord du trimaran (js/bord.js) : aucune goutte de mer dans le volume de la coque centrale, quelle que soit la vague (mêmes formes que js/bordmodele.js)
          if(uLoin<.5&&uBoatOn>.5){vec3 b=(uBoat*vec4(vW,1.)).xyz;float s=(b.z+16.)/32.;if(s>0.&&s<1.&&abs(b.x)<1.86){
            float w=max(.36,1.85*pow(max(sin(min(1.,s*2.5)*1.5708),0.),.75))*(s>.8?1.-.5*(s-.8):1.)*.985,q=abs(b.x)/w;
            if(q<1.){float sa=pow(q,1.5385),d=.75*sin(min(1.,s*1.3+.06)*2.6704),y=2.18-(2.18+d)*pow(sqrt(max(0.,1.-sa*sa)),.65);if(b.y>y)discard;}}}
          vec2 p=vW.xz;
          float dh=length(p-uHole.xy);
          if(uLoin>.5&&uHole.z>0.&&dh<uHole.z)discard;
          if(uLoin<.5&&dh>uHole.z+1.)discard;
          float dist=length(uCam-vW);float fade=1.-smoothstep(25.,320.,dist);
          // distance de vue : les couches moyennes restent jusqu'à l'horizon, des couches plus larges prennent le relais au loin
          float fadeM=1.-smoothstep(900.,9000.,dist),loinK=smoothstep(30.,500.,dist)*(1.-smoothstep(4000.,12000.,dist));
          vec2 wd=normalize(uWind),wp=vec2(-wd.y,wd.x);
          // risées (plus sombres, plus ridées) et molles (plus lisses)
          float gs=0.;
          for(int i=0;i<NRIS;i++){vec2 d=p-uG[i].xy;gs+=uG[i].w*exp(-dot(d,d)/(uG[i].z*uG[i].z));}
          gs*=.65+.7*ns(p*.028+wd*uT*.05);   // bords irréguliers des risées et des molles (image seulement)
          // dévent de la terre (comme js/vent.js) : terre au vent → eau plus lisse et plus brillante, d'autant plus loin que la côte est haute
          #if QUAL>0
          if(uCoteOn>.5&&dist<6000.){float lee=0.;for(int k=1;k<=4;k++){float du=float(k)*float(k)*90.;vec2 cuv=(p-wd*du-uCoteP.xy)/uCoteP.zw;
            if(cuv.x>0.&&cuv.y>0.&&cuv.x<1.&&cuv.y<1.){vec4 tc=texture2D(uCote,cuv);if(tc.r<.02){float L=clamp(tc.g*510.*8.,250.,1400.);lee=max(lee,1.-du/L);}}}
            gs-=lee*lee*.5*(.7+.6*ns(p*.02+wd*uT*.04));}
          #endif
          float chopK=uChop*(1.+.9*max(gs,0.)+1.7*min(gs,0.));   // risée : un peu plus de relief seulement (trop de pente = faces qui renvoient l'horizon clair = risées blanches)
          // petites rides de vent (orientées avec le vent) + irrégularités
          // détail : 4 couches de la texture de petites vagues, alignées sur le vent, qui défilent
          // uFlux : les petites rides défilent un peu plus vite que le bateau (sensation de vitesse, voulue)
          vec2 pf=p+uFlux;vec2 pw=vec2(dot(pf,wd),dot(pf,wp));
          float mm1=.55+.7*ns(p*.05+uT*.02);
          vec2 t1=texture2D(uDet,pw/7.3-vec2(uT*.19,0.)).xy-.5;
          vec2 t2=texture2D(uDet,vec2(pw.x*.8+pw.y*.6,pw.y*.8-pw.x*.6)/2.9-vec2(uT*.29,uT*.05)).xy-.5;
          vec2 t3=texture2D(uDet,vec2(pw.x*.85-pw.y*.53,pw.y*.85+pw.x*.53)/1.1-vec2(uT*.45,-uT*.07)).xy-.5;
          vec2 t4=texture2D(uDet,pw/19.-vec2(uT*.1,uT*.012)).xy-.5;
          // v1.91 : de près, la vraie raideur du clapot (facettes nettes) ; au loin on revient aux pentes douces d'avant (pas de scintillement)
          float net=uBeau2.w*(1.-smoothstep(12.,110.,dist));
          vec2 gl=(t1*(.16+.34*net)*mm1+t2*(.12+.34*net)*(1.6-mm1)+t4*(.12+.1*net))*mix(fade,1.,fadeM)+t3*(.07+.27*net)*fade;
          if(loinK>0.){   // vagues vues de loin : motifs plus larges (le détail fin se moyenne dans le pixel)
            vec2 t7=texture2D(uDet,vec2(pw.x*.93+pw.y*.37,pw.y*.93-pw.x*.37)/47.-vec2(uT*.065,uT*.01)).xy-.5;
            vec2 t8=texture2D(uDet,vec2(pw.x*.9-pw.y*.44,pw.y*.9+pw.x*.44)/131.-vec2(uT*.04,-uT*.006)).xy-.5;
            gl+=(t7*.09+t8*.06)*loinK*(1.+.6*max(gs,0.)-.5*max(-gs,0.));
            // détail qui suit la distance : la texture de rides est reprise à une échelle qui grandit avec la distance
            // (≈ 3 % de la distance), donc le pixel voit toujours des vagues au lieu d'une nappe lisse
            float lg=log2(max(dist,50.)/50.),lf=floor(lg),lt=lg-lf,s1=1.6*exp2(lf);
            // deux directions croisées (±40° du vent) : crêtes courtes comme un vrai clapot, pas de longues lignes
            vec2 q1=vec2(pw.x*.77+pw.y*.64,pw.y*.77-pw.x*.64),q2=vec2(pw.x*.77-pw.y*.64,pw.y*.77+pw.x*.64);
            vec2 e1=texture2D(uDet,q1/s1-vec2(uT*.9/s1+lf*.37,0.)).xy-.5+texture2D(uDet,q2/s1-vec2(uT*.9/s1+lf*.21,.5)).xy-.5;
            vec2 e2=texture2D(uDet,q1/(2.*s1)-vec2(uT*.9/(2.*s1)+lf*.61,.3)).xy-.5+texture2D(uDet,q2/(2.*s1)-vec2(uT*.9/(2.*s1)+lf*.13,.7)).xy-.5;
            gl+=mix(e1,e2,lt)*.75*${(ILCA.merLoin && ILCA.merLoin.detail || 0.3).toFixed(2)}*smoothstep(30.,120.,dist)*(1.+.8*max(gs,0.)-.5*max(-gs,0.));
          }
          // vaguelettes de vent de quelques cm (pattes de chat) : 2 couches très fines qui filent
          // sous le vent, par plaques, plus marquées dans les risées ; visibles de près seulement
          float pres=1.-smoothstep(6.,70.,dist);
          if(pres>0.){
            vec2 t5=texture2D(uDet,vec2(pw.x*.9+pw.y*.43,pw.y*.9-pw.x*.43)/.42-vec2(uT*.8,uT*.1)).xy-.5;
            vec2 t6=texture2D(uDet,vec2(pw.x*.9-pw.y*.43,pw.y*.9+pw.x*.43)/.23-vec2(uT*1.15,-uT*.15)).xy-.5;
            float patte=.35+.9*smoothstep(.3,.8,ns(pw*vec2(.10,.28)-vec2(uT*.7,0.)));
            gl+=(t5*(.16+.2*net)+t6*(.11+.13*net))*uBeau2.z*patte*pres*uRid*(1.+1.2*max(gs,0.)-.6*max(-gs,0.));
          }
          vec2 g=gl.x*wd+gl.y*wp;
          // sillage persistant : écume (r) et eau lissée (v) peintes par les bateaux, qui s'effacent en quelques secondes
          float trF=0.,trS=0.;
          if(uTrP.w>.5){vec2 tuv=(p-uTrP.xy)/uTrP.z+.5;
            if(tuv.x>0.&&tuv.y>0.&&tuv.x<1.&&tuv.y<1.){vec3 tr=texture2D(uTr,tuv).rgb;
              float bd=smoothstep(0.,.08,min(min(tuv.x,tuv.y),min(1.-tuv.x,1.-tuv.y)));trF=tr.r*bd;trS=tr.g*bd;}}
          float slick=smoothstep(.02,.16,trS+trF*.5);
          // dévent : derrière / sous le vent de chaque voile l'eau est moins ridée (on devine la zone)
          for(int i=0;i<6;i++){vec4 kb=uKb[i];if(kb.w<.3)continue;vec2 d0=p-kb.xy;float al=dot(d0,wd);if(al<1.||al>uDev)continue;
            float la=dot(d0,wp),w=1.8+al*.2;slick=max(slick,exp(-la*la/(w*w))*(1.-al/uDev)*.6);}
          g*=1.-.7*slick;
          // V de Kelvin derrière chaque bateau proche : vagues divergentes sur les bras du V (discrètes, comme sur un dériveur)
          vec2 gK=vec2(0.);float fK=0.;
          for(int i=0;i<6;i++){vec4 kb=uKb[i];if(abs(kb.w)<.35)continue;
            vec2 fw=vec2(sin(kb.z),-cos(kb.z)),sd=vec2(cos(kb.z),sin(kb.z));
            vec4 kc=uKc[i];if(kc.x<.02)continue;   // force, avant (étrave ou foil), écart des coques (catamaran), côté (foil sous le vent)
            vec2 d0=p-kb.xy;float al=kc.y-dot(d0,fw);
            if(al<0.||al>90.)continue;
            float la=dot(d0,sd)-kc.w,lh=kc.z>0.?abs(la)-kc.z:la,ala=abs(lh),sg=(kc.z>0.&&la<0.?-1.:1.)*(lh<0.?-1.:1.);
            float vv=abs(kb.w),kr=clamp((vv-1.2)/2.8,0.,1.);
            float w=.16+.018*al,arm=ala-al*.354;
            float env=kc.x*exp(-arm*arm/(w*w))*kr*inversesqrt(1.+al*.3)*(1.-smoothstep(12.,30.,al));
            float kd=min(9.81/(vv*vv*.36+.05),14.);
            float ph=kd*(al*.57+ala*.82),A=.007*min(vv/3.,1.6);
            float sn=sin(ph);
            gK+=(fw*(A*kd*.57*sn)-sg*sd*(A*kd*.82*sn))*env;
            fK+=env*(1.-smoothstep(.6,5.,al))*.5;
          }
          // mer FFT : pentes des deux cascades (grandes et petites vagues), plus marquées dans les risées
          vec2 sF=vec2(0.);
          if(uFP.w>.5){
            vec2 sa=(texture2D(uFAs,p/uFP.x).rg*2.-1.)*uFP.z;
            vec2 sb=(texture2D(uFB,p/uFQ.x).rg*2.-1.)*uFQ.y;
            vec2 sc=(texture2D(uFCs,p/uFR.x).rg*2.-1.)*uFR.z;
            sF=(sa+sc+sb*(.4+.3*chopK)*(1.+1.2*max(gs,0.)-.5*max(-gs,0.)))*(1.-.35*slick);
          }
          float kD=1.+1.3*smoothstep(25.,700.,dist);   // compense l'écrasement en perspective : la mer garde son relief jusqu'à l'horizon
          // au large (anneaux) : les vagues trop courtes pour la grille sont recalculées au pixel,
          // et ce que le pixel ne peut plus montrer devient de la rugosité (reflet du soleil plus large) au lieu de disparaître
          vec2 gW=vec2(0.);float varW=0.,sgL=0.;
          if(uLoin>.5){
            vec3 V0=normalize(uCam-vW);float dc=length(p-uCam.xz),cellv=max(1.5,dc*.03),fp=dist*.0016/max(V0.y,.03);
            for(int i=0;i<${MAXO};i++){float a=uW[i].w;if(a<=0.)continue;vec2 d=uW[i].xy;float k=uW[i].z,L=6.2832/k;
              float hors=1.-smoothstep(2.5*cellv,5.*cellv,L);if(hors<=0.)continue;float vis=smoothstep(1.5*fp,5.*fp,L);
              float ph=k*dot(d,p)-uP[i].x*uT+uP[i].z;gW+=d*(k*a*cos(ph))*hors*vis;sgL+=k*a*sin(ph)*hors;varW+=k*k*a*a*hors*(1.-vis)*.5;}
            float fs=1.-smoothstep(70.,220.,dc);
            if(uFP.w<.5)for(int i=0;i<${NS};i++){float a=uS[i].w;if(a<=0.)continue;vec2 d=uS[i].xy;float k=uS[i].z,L=6.2832/k;
              float hors=1.-fs*(1.-smoothstep(2.5*cellv,5.*cellv,L));float vis=smoothstep(1.5*fp,5.*fp,L);
              float ph=k*dot(d,p)-uSP[i].x*uT+uSP[i].z;gW+=d*(k*a*cos(ph))*hors*vis;varW+=k*k*a*a*hors*(1.-vis)*.5;}
          }
          vec3 N=normalize(vN+vec3(-gW.x,0.,-gW.y)+(vec3(-g.x,0.,-g.y)*max(chopK,.08)*(1.-.4*uFP.w)+vec3(-sF.x,0.,-sF.y)*uNG)*kD+vec3(-gK.x,0.,-gK.y));
          vec3 V=normalize(uCam-vW);
          // au loin, les faces des vagues tournées vers nous cachent les autres (masquage) : on voit surtout des faces
          // inclinées vers nous, qui reflètent un ciel plus haut et plus foncé. Sans ça l'eau lointaine est un miroir
          // laiteux de l'horizon et paraît plate. Pente moyenne de la mer selon le vent (Cox-Munk) ; par plaques
          // allongées le long des crêtes, comme des rangées de vagues.
          {vec2 vh=uCam.xz-p;vh/=max(length(vh),.01);
           float mss=.01+.022*uChop*(1.+.6*max(gs,0.)-.5*max(-gs,0.));
           float rang=.45+1.1*ns(vec2(dot(p,wd)*.045,dot(p,wp)*.012)-vec2(uT*.05,0.))*(.6+.8*ns(p*.006+3.1));
           float far=smoothstep(25.,260.,dist)*(1.-smoothstep(.04,.4,V.y))*(1.-.7*smoothstep(3000.,12000.,dist));
           N=normalize(N+vec3(vh.x,0.,vh.y)*sqrt(mss)*${(ILCA.merLoin && ILCA.merLoin.masquage || 1.4).toFixed(2)}*far*mix(1.,rang,smoothstep(.3,1.,far)*.8));}
          // grande forme de la vague (sans les rides) : c'est elle qui porte la couleur, la transparence et la moitié du reflet
          vec3 Nm=normalize(vN+vec3(-gW.x,0.,-gW.y)+vec3(-sF.x,0.,-sF.y)*uNG*.55);
          vec3 Ns=normalize(mix(Nm,N,.5+.35*(1.-smoothstep(15.,140.,dist))));   // de près chaque facette reflète son bout de ciel (net), au loin c'est la moyenne
          float cosV=max(dot(Ns,V),0.);
          float fr=.02+.98*pow(1.-cosV,5.);
          float kAmp=smoothstep(.12,.75,uAmpTot),capR=mix(mix(.62,uBeau2.x,kAmp),.9,uNuit);fr=capR*(1.-exp(-fr/capR));   // le ciel ne recouvre jamais la couleur de l'eau
          float gR=smoothstep(0.,.4,gs),gM=smoothstep(0.,.4,-gs);   // une risée de +5 nds est déjà bien marquée
          fr*=1.-.5*gR+.2*gM;
          fr=mix(fr,min(fr,.16),gR);   // eau mate : plus de miroir de l'horizon dans la risée   // risée : eau mate qui reflète moins le ciel (plus sombre) ; molle : plus brillante (Charles : les risées doivent être foncées, pas blanches)
          vec3 Rf=reflect(-V,N);vec3 Rs=reflect(-V,Ns);Rf.y=abs(Rf.y)+.02;
          vec3 Rn=normalize(vec3(Rs.x,abs(Rs.y)+uBeau2.y*(1.-.9*uNuit),Rs.z));vec3 skc=skyCol(Rn,uSun);
          // les nuages du ciel se reflètent (une seule couche de bruit : le reflet est flou de toute façon)
          #if QUAL>0
          {float epr;float clr=nuageBas(Rn.xz/(Rn.y+.08)*1.4+uNuage.xy,epr)*smoothstep(0.,.18-.12*uCouches.x,Rn.y);
           vec3 ncl=couleurBas(epr,Rn.y,max(dot(Rn,uSun),0.),.5);skc=mix(skc,ncl,clr*.75*(1.-.75*gR));
           vec2 qg=Rn.xz/(Rn.y+.08)*1.4+uNuage.xy;float grr=grainQ(qg,.5)*smoothstep(0.,.1,Rn.y);skc=mix(skc,vec3(.13,.14,.16),grr*.9);}
          #endif
          vec3 sk=pow(skc,vec3(2.2))*(1.-.45*gR);   // ciel en valeurs écran → linéaire ; dans la risée les rides renvoient le ciel haut, plus sombre
          // qualité haute : reflets des bateaux, bouées et comité (image en miroir basse définition, brouillée par les vagues)
          #if QUAL>1
          if(uLoin<.5&&uRefOn>.5&&dist<420.){vec4 rc=uRefM*vec4(vW.x,uRefH,vW.z,1.);vec2 ru=rc.xy/rc.w+vec2(N.x,N.z)*(.045+.04*chopK)*(1.-smoothstep(40.,300.,dist)*.6);
            vec4 rr=texture2D(uRefl,clamp(ru,.001,.999));float ra=rr.a*(1.-smoothstep(220.,420.,dist))*(1.-.6*gR);
            sk=mix(sk,pow(rr.rgb,vec3(2.2))*.85,ra);}
          #endif
          // ombre des nuages sur l'eau (le nuage est entre le soleil et ce point de la mer), elle avance avec le vent
          float ombre=0.;
          #if QUAL>0
          {float epo;ombre=nuageBas(p*(1.4/1500.)+uSun.xz/max(uSun.y,.12)*1.4+uNuage.zw,epo)*(.6+.4*epo)*(1.-.75*uCouv)*smoothstep(0.,.1,uSun.y);}
          {vec2 qo=p*(1.4/1500.)+uNuage.zw;ombre=max(ombre,grainQ(qo+uSun.xz/max(uSun.y,.12)*1.4,.5)*.75*smoothstep(0.,.1,uSun.y));ombre=max(ombre,grainQ(qo,.5)*.45);}   // sous un grain, même sans soleil, la mer est plus sombre
          #else
          ombre=grainQ(p*(1.4/1500.)+uNuage.zw,.5)*.5;
          #endif
          // corps de l'eau : bleu profond, éclairci en crête quand le soleil passe à travers
          float sunUp=clamp(uSun.y*1.6,.25,1.);
          // trois couleurs de la palette : creux sombre, corps de l'eau, crête lumineuse (vidéo de surf de Charles, 22/12)
          float haut=(vH*1.25+(.5-vJ*.5)*.8)*(.3+.7*kAmp);   // petite mer : peu d'écart entre creux et crêtes (sinon des taches)
          float lum=(.5+.62*sunUp)*(1.-.58*gR+.2*gM)*(1.-.4*ombre);
          vec3 body=mix(uCreux,uCorps,smoothstep(-.8,.45,haut)*(.75+.25*fade)+.12*(1.-fade))*lum;
          body=mix(body,vec3(dot(body,vec3(.3,.5,.2)))*vec3(.55,.85,1.3),uNuit*.8);
          // près des côtes : eau peu profonde plus claire, fond deviné et caustiques qui dansent (distance à la terre)
          if(uCoteOn>.5){vec2 cuv=(p-uCoteP.xy)/uCoteP.zw;
            if(cuv.x>0.&&cuv.y>0.&&cuv.x<1.&&cuv.y<1.){float dC=texture2D(uCote,cuv).r*2550.,sh=1.-smoothstep(10.,200.,dC);
              if(sh>0.){float cau=0.;
                #if QUAL>0
                cau=pow(1.-abs(ns(p*1.7+vec2(uT*.3,uT*.19))-ns(p*2.45-vec2(uT*.24,-uT*.16))),8.)*(1.-smoothstep(20.,120.,dist));
                #endif
                body=mix(body,uScat*(1.8+.6*sunUp),sh*.48)+uScat*cau*sh*sh*sh*sunUp*1.1*(1.-ombre);}}}
          // ciel couvert : l'eau perd sa couleur et tire vers le vert-gris (vidéo de Charles dans la brise)
          body=mix(body,vec3(dot(body,vec3(.3,.5,.2)))*vec3(.86,1.,.94),uCouv*.22);
          // lumière à travers la crête : l'eau y est mince, elle s'allume en turquoise. Partout un peu, beaucoup à contre-jour,
          // surtout sur la face tournée vers nous, avec des coulées claires qui montent le long de la face
          vec3 Ls=normalize(vec3(uSun.x,.0001,uSun.z)),Vh=normalize(vec3(-V.x,.0001,-V.z));
          float bk=pow(max(dot(Vh,Ls),0.),2.);
          float mince=smoothstep(.05,.95,haut+.18*(ns(p*.21)-.5));
          float face=clamp(-dot(Nm.xz,Vh.xz)*3.5+.35,0.,1.);
          float coul=ns(vec2(dot(p,wp)*1.15,dot(p,wd)*.16-uT*.12))*.6+ns(vec2(dot(p,wp)*2.9+4.,dot(p,wd)*.33-uT*.2))*.4;
          coul=mix(1.,.75+.5*smoothstep(.25,.8,coul),1.-smoothstep(40.,260.,dist));
          float jour=smoothstep(-.02,.1,uSun.y)*(1.-.35*uCouv);
          float trans=mince*(.3+.7*face)*coul*(.42+.9*bk)*(.45+.55*fade)*jour*(1.-.35*gR)*(1.-.3*uChaud)*(.3+.7*kAmp)*uBeau.x;
          vec3 cC=mix(uCrete,vec3(dot(uCrete,vec3(.33)))*vec3(.6,.85,1.15),uNuit*.8)*mix(vec3(1.),min(uSol,vec3(1.4)),.45*(1.-uNuit))*(1.-.5*uNuit);
          body=mix(body,cC*lum,clamp(trans,0.,.92))+cC*max(trans-.6,0.)*.55;
          // ligne de crête : liseré clair tout en haut
          body+=cC*smoothstep(.75,1.25,haut)*.22*jour*fade*uBeau.x;
          // eau un peu brassée par la brise : marbrures claires et douces, de près seulement
          if(dist<160.){float ma=smoothstep(.5,.82,fbm(p*vec2(1.5)+N.xz*1.2+wd*uT*.12))*(.4+.6*ns(p*9.1+3.));
            body+=uCrete*lum*ma*.12*(.25+.75*smoothstep(-.4,.7,haut))*(.3+.7*smoothstep(.05,.45,uFoam))*(1.-smoothstep(50.,160.,dist))*(1.-.75*uNuit)*uBeau.w;}
          // rides qui prennent la lumière du soleil : relief doux, chaud côté soleil, froid côté ombre
          float relief=dot(N-Nm,normalize(uSun+vec3(0.,.25,0.)));
          body*=1.+clamp(relief*5.,-.45,1.1)*uBeau.w*(1.-.5*uCouv);
          body+=uScat*.25*slick*sunUp;   // eau brassée du sillage : plus claire, turquoise
          vec3 c=mix(body,sk*.92,fr);
          // reflet du soleil : net de près, étalé au loin et dans la brise
          float rough=clamp(.15+uChop*.25+dist/1500.+sqrt(varW)*2.5,0.,1.);
          float sd=max(dot(normalize(Rf),uSun),0.);
          // reflet du soleil : seulement sur sa vraie traînée (avant, chaque petite facette s'allumait = points blancs partout),
          // plus large quand la mer est formée, et une traînée dorée quand le soleil est bas
          c+=(uSol*(pow(sd,mix(2600.,420.,rough))*5.+pow(sd,mix(160.,40.,rough))*.17*(1.-.6*gR))+uSolBas*pow(sd,18.)*uChaud*.55)*smoothstep(0.,.1,uSun.y)*(1.-.35*uCouv)*(1.-ombre);
          // nappe de lumière crème sous le soleil, brisée par les rides (large, douce)
          {float sl=max(dot(normalize(vec3(Rf.x,Rf.y*.6,Rf.z)),normalize(vec3(uSun.x,uSun.y*.6,uSun.z))),0.);
           if(sl>.6){float np=ns(p*1.9+wd*uT*.5)*.6+ns(p*4.7-wd*uT*.4)*.4;
           c+=(mix(uSol,uSolBas,.35*uChaud)*pow(sl,26.)*.2+uCrete*pow(sl,9.)*.1*(1.-.6*uChaud))*uBeau.y*(.15+1.6*smoothstep(.38,.72,np))*smoothstep(0.,.1,uSun.y)*(1.-.6*uCouv)*(1.-ombre)*(1.-.6*gR);}}
          // qualité haute : paillettes qui scintillent sur la traînée du soleil
          #if QUAL>1
          if(sd>.86&&dist<420.){float gl=ns(p*7.3+uT*vec2(1.7,.9))*ns(p*11.1-uT*vec2(.8,1.5));
           c+=uSol*smoothstep(.5,.72,gl)*pow(sd,mix(260.,60.,rough))*2.6*(1.-smoothstep(40.,420.,dist))*smoothstep(0.,.1,uSun.y)*(1.-.5*uCouv)*(1.-ombre)*(1.-.6*gR);}
          #endif
          // v1.91 : LA COQUE POSÉE SUR L'EAU. Sans rien au contact elle semblait flotter en l'air : l'eau est plus sombre tout contre elle (la
          // coque cache le ciel) et un liseré d'écume court le long du bord, plus large vers l'arrière et quand l'étrave vient de taper.
          float fH=0.;
          if(uLoin<.5&&dist<120.)for(int i=0;i<6;i++){vec4 kh=uKh[i];if(kh.w<.05)continue;vec4 kb=uKb[i];vec2 d0=p-kb.xy;if(dot(d0,d0)>kh.x*kh.x*2.5+kh.z*kh.z*2.)continue;
            float al=-dot(d0,vec2(sin(kb.z),-cos(kb.z)))/kh.x,la=abs(abs(dot(d0,vec2(cos(kb.z),sin(kb.z))))-kh.z),u=clamp((al+1.)*.5,0.,1.);
            float hw=kh.y*(u<.55?pow(max(sin(u/.55*1.5708),0.),.75):1.-.16*(u-.55)/.45);
            if(kh.w>.9&&la<hw*.68&&al>-.35&&al<.93||kh.w>1.9&&la<hw*.96&&al>-.8&&al<.95)discard;   // l'eau ne remplit jamais le cockpit
            float de=max(la-hw,(abs(al)-1.)*kh.x),vv=clamp((abs(kb.w)-.7)/3.,0.,1.);
            c*=1.-.42*min(kh.w,1.)*exp(-max(de,0.)*4.5)*(1.-.6*smoothstep(.8,1.05,al));
            vec2 q=vec2(al*kh.x-abs(kb.w)*uT*.55,la*2.);float b1=texture2D(uMo,q/2.3).r*.6+texture2D(uMo,q/.9+.37).g*.55;
            float larg=(.035+.11*u*u)*(.35+1.2*vv)*(.7+.6*(kh.w-min(kh.w,1.))*2.);
            fH=max(fH,(1.-smoothstep(larg*.35,larg*1.7,de))*smoothstep(.72-.3*vv,1.05-.25*vv,b1+.25*(1.-smoothstep(0.,larg,de)))*smoothstep(0.,.25,vv)*min(kh.w,1.));}
          // écume du sillage : se défait en dentelle en vieillissant (la valeur baisse, les trous s'agrandissent)
          float foam=0.;
          if(trF+fK>.012){
            // v1.91 : mousse nette (mailles de bulles) au lieu de grosses taches floues : pleine au cœur, elle se troue puis part en filets
            float fT=smoothstep(.05,.85,trF),n1=texture2D(uMo,p/3.1).r*.6+texture2D(uMo,vec2(p.x*.8+p.y*.6,p.y*.8-p.x*.6)/1.15).r*.4,n2=texture2D(uMo,p/6.3+.2).g,nb=n1*.75+n2*.35;
            foam=clamp(smoothstep(.92-.62*fT,1.14-.48*fT,nb)*smoothstep(0.,.12,fT)*(.5+.4*fT)+fK*smoothstep(.45,.8,nb)*.8,0.,1.);}
          foam=max(foam,fH);
          // déferlantes : la crête s'écroule en bouillonnant, dévale la face, puis la mousse reste sur place en dentelle et se défait
          float mEc=0.,ombE=0.;
          if(uBv.x>0.&&uBr.x<8.){
            float vif=vB.y,mou=vB.z;
            if(uLoin>.5){float sL=vB.x+sgL*uBr.y;vif=smoothstep(uBr.x,uBr.x+.6,sL);mou=max(mou,smoothstep(uBr.x-.2,uBr.x+.5,sL)*.9);}
            // eau pleine de bulles sous et autour de la mousse : turquoise laiteux
            c=mix(c,(uCrete*.8+uEcume*.1)*lum,smoothstep(.02,.6,mou)*.5*uBv.x);
            if(mou>.015){
              float loinE=smoothstep(90.,420.,dist);
              vec2 pe=vec2(dot(p,wd),dot(p,wp));
              // mousse posée : immobile sur l'eau, les mailles s'ouvrent et s'amincissent en vieillissant
              vec4 e1=texture2D(uMo,pe/7.1),e2=texture2D(uMo,vec2(pe.x*.8+pe.y*.6,pe.y*.8-pe.x*.6)/2.7);
              float L1=e1.r*.6+e2.r*.4,vo=e1.g*.6+e2.g*.4,su=1.02-1.12*mou;
              float pose=smoothstep(su,su+.2+.12*mou,L1*.72+vo*.38)*smoothstep(.06,.3,mou);
              // mousse qui roule : bouillonne et court avec la crête
              vec4 r1=texture2D(uMo,pe/3.7-vec2(uT*.86,0.)),r2=texture2D(uMo,vec2(pe.x*.7-pe.y*.71,pe.y*.7+pe.x*.71)/1.6-vec2(uT*1.3,uT*.5));
              float vr=r1.g*.55+r2.g*.3+r2.b*.15,roule=smoothstep(.78-1.05*vif,.98-.85*vif,vr)*smoothstep(0.,.2,vif);
              float tro=smoothstep(.25,.62,ns(vec2(dot(p,wd)*.55,dot(p,wp)*.3)+7.)*.6+ns(p*1.3)*.4);   // au loin aussi la mousse est déchirée, pas une plaque blanche
              pose=mix(pose,mou*mou*.8*tro,loinE);roule=mix(roule,vif*(.35+.65*tro),loinE);
              mEc=clamp(max(pose*(.5+.5*mou),roule),0.,1.)*uBv.x*(1.-.35*smoothstep(1500.,6000.,dist));
              float q=step(pose,roule);ombE=((mix(vo,vr,q)-.5)*1.1+(mix(e2.b,r2.b,q)-.45)*.45*(1.-smoothstep(12.,60.,dist)))*(1.-loinE);   // volume et bulles
            }
            // grosse brise : traînées d'écume dans le lit du vent
            if(uBv.z>.45){vec2 pt=vec2(dot(p,wd)-uT*.4,dot(p,wp));float lt=texture2D(uMo,vec2(pt.x/46.,pt.y/5.3)).r*.6+texture2D(uMo,vec2(pt.x/17.+.3,pt.y/2.1)).r*.4;
              float tr=smoothstep(.34,.66,lt)*smoothstep(.35,.75,texture2D(uMo,pt/61.).g)*smoothstep(.45,1.,uBv.z)*.3*smoothstep(5.,30.,dist)*(1.-smoothstep(150.,600.,dist));mEc=max(mEc,tr*uBv.x);}
          }
          // éclats fins : les rides de la face éclairée accrochent un filet de lumière chaude
          {float ec=smoothstep(.10,.30,relief)*(1.-smoothstep(30.,220.,dist))*(1.-.6*uCouv)*jour*(1.-.5*gR);c+=(uCrete*.35+uSol*.18)*lum*ec*uBeau.w;}
          vec3 cEc=uEcume*mix(vec3(1.),min(uSol,vec3(1.15)),.35);   // écume chaude, éclairée par le soleil
          c=mix(c,cEc*(.62+.3*sunUp),foam*.9);
          c=mix(c,mix(cEc,vec3(1.),.45)*(.62+.36*sunUp)*(1.+clamp(ombE,-.42,.25))*mix(vec3(.66,.86,.95),vec3(1.),clamp(.5+.6*dot(Nm,uSun)+ombE*1.3,0.,1.)),mEc*.95);
          c*=uNuitT;   // nuit (la traînée de la lune reste, uSol est fort)
          // brume vers l'horizon
          c=mix(c,uFog,smoothstep(uFogNF.x,uFogNF.y,dist)*uFogNF.z);
          gl_FragColor=vec4(etalonner(c),1.);
          #include <tonemapping_fragment>
          #include <encodings_fragment>
        }`
    });
    // mer FFT : calcul en JavaScript (js/oceanFFT.js), envoyé ici en textures 64×64 qui se répètent
    R.ocean = new ILCA.OceanFFT();
    const mkFT = data => { const t = new T.DataTexture(data, 64, 64, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping;
      t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; };
    R.texFA = mkFT(R.ocean.A.texA); R.texFAs = mkFT(R.ocean.A.texB); R.texFB = mkFT(R.ocean.B.texB);
    R.texFC = mkFT(R.ocean.C.texA); R.texFCs = mkFT(R.ocean.C.texB);
    { const an = renderer.capabilities.getMaxAnisotropy ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 4;   // pentes FFT gardées plus loin en regard rasant (sinon la mer lointaine s'aplatit)
      for (const t of [R.texFAs, R.texFB, R.texFCs]) t.anisotropy = an; }
    // sillage persistant (js/sillage.js) : texture vue de dessus qui suit le bateau
    R.trail = new ILCA.Sillage(T, { N: 256, L: 180, vie: 12 });
    R.texDet = texDetailEau(); R.texDet.anisotropy = renderer.capabilities.getMaxAnisotropy ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 4;
    const wIn = mkWaterMat(false), wOut = mkWaterMat(true);
    R.waterMats = [wIn, wOut];
    // près du bateau : grille fine (50 cm) ; au loin : anneaux de plus en plus larges jusqu'à 20 km
    const water = new T.Mesh(new T.PlaneGeometry(200, 200, 320, 320), wIn);
    water.rotation.x = -Math.PI / 2; water.frustumCulled = false; scene.add(water);
    const anneaux = (() => {
      const A = 256, pos = [], idx = []; let r = 80, rings = 0;
      while (r < 22000) { for (let i = 0; i < A; i++) { const a = i / A * Math.PI * 2; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); } rings++; r *= 1.028; r += 0.6; }
      for (let k = 0; k < rings - 1; k++) for (let i = 0; i < A; i++) {
        const a = k * A + i, b = k * A + (i + 1) % A, c2 = a + A, d = b + A; idx.push(a, b, c2, b, d, c2);   // sens trigo vu de dessus (avant : faces vers le bas, anneaux invisibles)
      }
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
    })();
    const waterFar = new T.Mesh(anneaux, wOut);
    waterFar.frustumCulled = false; scene.add(waterFar);
    Object.assign(R, { water, waterFar });
    R.setMer(ondes);

    // ---------- Côte : relief réel du lieu, sinon côte lointaine ----------
    R.setLieu(lieu);

    R.bouees = [];
    const bMat = new T.MeshStandardMaterial({ color: 0xff6a10, roughness: 0.45 });
    const wMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
    R.bMat = bMat; R.wMat = wMat;
    R.bateau = construireBateau(scene, R.profil || {}); feuxBateau(R.bateau, "ILCA 6");
    R.sillage = construireSillage(scene);
    R.flotte = [];
    R.embruns = construireEmbruns(scene); R.flocons = construireFlocons(scene);
  };

  // ---------- Parcours : comité, viseur, bouées, pavillons, laylines ----------
  const TEXP = {};
  function texPav(k) {
    if (TEXP[k]) return TEXP[k];
    const c = document.createElement("canvas"); c.width = 96; c.height = 64; const x = c.getContext("2d");
    const f = (col, a, b, w, h) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
    if (k.startsWith("classe")) { f("#fff", 0, 0, 96, 64); x.strokeStyle = "#1d3f73"; x.lineWidth = 6; x.strokeRect(3, 3, 90, 58); x.fillStyle = "#1d3f73"; x.font = "bold 40px Arial"; x.textAlign = "center"; x.fillText(k.slice(6) || "6", 48, 47); }
    else if (k === "AP") { for (let i = 0; i < 6; i++) f(i % 2 ? "#fff" : "#d11", i * 16, 0, 16, 64); }
    else if (k === "1S") { f("#fff", 0, 0, 96, 64); x.fillStyle = "#1f4fb3"; x.beginPath(); x.moveTo(0, 0); x.lineTo(96, 32); x.lineTo(0, 64); x.fill(); x.fillStyle = "#ffd400"; x.beginPath(); x.moveTo(0, 18); x.lineTo(50, 32); x.lineTo(0, 46); x.fill(); }
    else if (k === "O") { f("#ffd400", 0, 0, 96, 64); x.fillStyle = "#d11"; x.beginPath(); x.moveTo(0, 0); x.lineTo(96, 0); x.lineTo(96, 64); x.fill(); }
    else if (k === "bleu") f("#1f4fb3", 0, 0, 96, 64);
    else if (k === "P") { f("#1f4fb3", 0, 0, 96, 64); f("#fff", 30, 20, 36, 24); }
    else if (k === "I") { f("#ffd400", 0, 0, 96, 64); x.fillStyle = "#111"; x.beginPath(); x.arc(48, 32, 17, 0, 7); x.fill(); }
    else if (k === "U") { f("#fff", 0, 0, 96, 64); f("#d11", 0, 0, 48, 32); f("#d11", 48, 32, 48, 32); }
    else if (k === "noir") f("#111", 0, 0, 96, 64);
    else if (k === "X") { f("#fff", 0, 0, 96, 64); f("#1f4fb3", 40, 0, 16, 64); f("#1f4fb3", 0, 24, 96, 16); }
    else if (k === "orange") f("#ff7a1a", 0, 0, 96, 64);
    else if (k === "C") { const cs = ["#1f4fb3", "#fff", "#d11", "#fff", "#1f4fb3"]; cs.forEach((c, i) => f(c, 0, i * 12.8, 96, 12.8)); }
    else if (k === "Y") { f("#ffd400", 0, 0, 96, 64); x.strokeStyle = "#d11"; x.lineWidth = 9; for (let i = -64; i < 96; i += 26) { x.beginPath(); x.moveTo(i, 64); x.lineTo(i + 64, 0); x.stroke(); } }
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return (TEXP[k] = t);
  }
  R.texPav = texPav;
  function pavillon(k, w, h) {
    const g = new T.PlaneGeometry(w, h, 6, 1); g.translate(w / 2, 0, 0);
    const m = new T.Mesh(g, new T.MeshBasicMaterial({ map: texPav(k), side: T.DoubleSide }));
    m.userData.base = g.attributes.position.array.slice(); m.userData.w = w; return m;
  }
  function onduler(m, t, f, amp) {
    const arr = m.geometry.attributes.position.array, base = m.userData.base, w = m.userData.w;
    for (let v = 0; v < arr.length; v += 3) { const u = base[v] / w; arr[v + 2] = Math.sin(t * f - u * 6) * amp * u; }
    m.geometry.attributes.position.needsUpdate = true;
  }
  // Bateau comité (Charles : comité animé) : vedette à coque pointue, timonerie, rambarde, mât de pavillons,
  // trois personnes : le hisseur (envoie les pavillons qui montent à la drisse), le chronométreur qui vise la ligne
  // aux jumelles, et celui qui donne les signaux sonores (bras levé à chaque changement de pavillons).
  function personne(veste) {
    const CP = ILCA.couleursParcours, g = new T.Group();
    const mV = new T.MeshStandardMaterial({ color: veste, roughness: 0.7 }), mP = new T.MeshStandardMaterial({ color: CP.comitePantalon, roughness: 0.8 });
    const mPeau = new T.MeshStandardMaterial({ color: CP.comitePeau, roughness: 0.7 }), mC = new T.MeshStandardMaterial({ color: CP.comiteCasquette, roughness: 0.6 });
    const jambes = new T.Mesh(new T.CylinderGeometry(0.16, 0.13, 0.85, 8), mP); jambes.position.y = 0.43; g.add(jambes);
    const tronc = new T.Mesh(new T.CylinderGeometry(0.2, 0.18, 0.62, 10), mV); tronc.position.y = 1.15; g.add(tronc);
    const epaules = new T.Mesh(new T.SphereGeometry(0.2, 10, 6), mV); epaules.scale.set(1, 0.5, 0.85); epaules.position.y = 1.45; g.add(epaules);
    const tete = new T.Mesh(new T.SphereGeometry(0.12, 12, 8), mPeau); tete.position.y = 1.64; g.add(tete);
    const cas = new T.Mesh(new T.CylinderGeometry(0.125, 0.125, 0.07, 12), mC); cas.position.y = 1.72; g.add(cas);
    const vis = new T.Mesh(new T.BoxGeometry(0.16, 0.015, 0.12), mC); vis.position.set(0, 1.7, -0.13); g.add(vis);
    const bras = [-1, 1].map(sx => {
      const pv = new T.Group(); pv.position.set(sx * 0.23, 1.42, 0);
      const b = new T.Mesh(new T.CylinderGeometry(0.06, 0.05, 0.58, 6), mV); b.position.y = -0.29; pv.add(b);
      const m = new T.Mesh(new T.SphereGeometry(0.055, 6, 5), mPeau); m.position.y = -0.6; pv.add(m);
      pv.rotation.z = sx * 0.12; g.add(pv); return pv;
    });
    g.userData.bras = bras;
    g.traverse(q => { if (q.isMesh) q.castShadow = true; });
    return g;
  }
  function bateauComite() {
    const g = new T.Group();
    const CP = ILCA.couleursParcours;
    // plan de coque (x = largeur, z = longueur, étrave vers -z)
    const pl = [[1.4, 4.2], [1.5, 1.5], [1.38, -1.5], [1.0, -3.4], [0.45, -4.7], [0, -5.25]];
    const sh = new T.Shape(); sh.moveTo(-1.4, 4.2); pl.forEach(([x, z]) => sh.lineTo(x, z)); pl.slice().reverse().slice(1).forEach(([x, z]) => sh.lineTo(-x, z)); sh.lineTo(-1.4, 4.2);
    const mCoque = new T.MeshStandardMaterial({ color: CP.comiteCoque, roughness: 0.35 });
    const gc = new T.ExtrudeGeometry(sh, { depth: 1.15, bevelEnabled: false }); gc.rotateX(Math.PI / 2);   // y de 0 à -1,15
    const coque = new T.Mesh(gc, mCoque); coque.position.y = 0.95; coque.scale.set(1, 1, 1); g.add(coque);
    const gl = new T.ExtrudeGeometry(sh, { depth: 0.14, bevelEnabled: false }); gl.rotateX(Math.PI / 2);
    const liston = new T.Mesh(gl, new T.MeshStandardMaterial({ color: CP.comiteListon, roughness: 0.4 })); liston.position.y = 1.02; liston.scale.set(1.03, 1, 1.01); g.add(liston);
    const gp = new T.ShapeGeometry(sh); gp.rotateX(Math.PI / 2);
    const pont = new T.Mesh(gp, new T.MeshStandardMaterial({ color: CP.comitePont, roughness: 0.8, side: T.DoubleSide })); pont.position.y = 0.96; pont.scale.set(0.96, 1, 0.97); g.add(pont);
    // timonerie : caisson, bandeau vitré tout autour, toit débordant, antenne et radar
    const mCab = new T.MeshStandardMaterial({ color: CP.comiteCabine, roughness: 0.5 });
    const cab = new T.Mesh(new T.BoxGeometry(2.0, 1.35, 2.7), mCab); cab.position.set(0, 1.65, -0.9); g.add(cab);
    const vitre = new T.Mesh(new T.BoxGeometry(2.03, 0.5, 2.73), new T.MeshStandardMaterial({ color: CP.comiteVitre, roughness: 0.15, metalness: 0.3 })); vitre.position.set(0, 1.95, -0.9); g.add(vitre);
    const toit = new T.Mesh(new T.BoxGeometry(2.3, 0.1, 3.1), mCoque); toit.position.set(0, 2.38, -0.85); g.add(toit);
    const ant = new T.Mesh(new T.CylinderGeometry(0.015, 0.02, 2.2, 5), R.wMat); ant.position.set(0.8, 3.5, -0.2); ant.rotation.x = 0.15; g.add(ant);
    const radar = new T.Mesh(new T.CylinderGeometry(0.28, 0.28, 0.12, 14), mCoque); radar.position.set(-0.5, 2.5, -1.3); g.add(radar);
    // événement saisonnier : guirlande d'ampoules le long de la rambarde (data/saisons.js)
    { const Sa = ILCA.saisonActive && ILCA.saisonActive(); if (Sa && Sa.guirlande) {
      const bulbe = new T.SphereGeometry(0.045, 6, 4), mats = Sa.guirlande.map(c => new T.MeshBasicMaterial({ color: c })), pts = [[1.33, 3.9], [1.42, 1.5], [1.3, -1.5], [0.92, -3.3], [0.4, -4.5], [0, -4.9]];
      let k = 0;
      for (const sx of [-1, 1]) for (let i = 0; i < pts.length - 1; i++) for (let u = 0; u < 1; u += 0.25) {
        const x = sx * (pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u), z = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u, y = 1.72 - Math.sin(u * Math.PI) * 0.08;
        const b = new T.Mesh(bulbe, mats[k % mats.length]); b.position.set(x, y, z); g.add(b);
        if (k % 3 === 0) { const f = feu(Sa.guirlande[k % Sa.guirlande.length], 0.55); f.position.set(x, y, z); g.add(f); }
        k++;
      } } }
    // nuit : feu de mât blanc, feux de côté, projecteur de pont (data/palette.js ILCA.nuit.feux)
    { const F = (ILCA.nuit && ILCA.nuit.feux) || {};
      [[F.comite, 0.8, 4.65, -0.05, 1.2], [F.babord, -1.42, 1.25, -2.6, 1], [F.tribord, 1.42, 1.25, -2.6, 1], [F.ville, 0, 2.25, 1.0, 1.6]].forEach(([c, x, y, z, k]) => { const f = feu(c, k); f.position.set(x, y, z); g.add(f); }); }
    // rambarde : chandeliers + filière (lignes)
    const mR = new T.LineBasicMaterial({ color: CP.comiteRambarde }), pts = [];
    const bord = [[1.33, 3.9], [1.42, 1.5], [1.3, -1.5], [0.92, -3.3], [0.4, -4.5]];
    for (const sx of [-1, 1]) for (let i = 0; i < bord.length - 1; i++) {
      const [x0, z0] = bord[i], [x1, z1] = bord[i + 1];
      pts.push(new T.Vector3(sx * x0, 1.75, z0), new T.Vector3(sx * x1, 1.75, z1), new T.Vector3(sx * x0, 0.96, z0), new T.Vector3(sx * x0, 1.75, z0));
    }
    pts.push(new T.Vector3(-1.33, 1.75, 3.9), new T.Vector3(-0.5, 1.75, 4.1), new T.Vector3(0.5, 1.75, 4.1), new T.Vector3(1.33, 1.75, 3.9));
    g.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(pts), mR));
    // mât de pavillons et vergue
    const mat = new T.Mesh(new T.CylinderGeometry(0.045, 0.06, 5.4, 8), R.wMat); mat.position.set(0, 3.65, 1.5); g.add(mat);
    const verg = new T.Mesh(new T.CylinderGeometry(0.025, 0.025, 1.6, 6), R.wMat); verg.rotation.z = Math.PI / 2; verg.position.set(0, 5.9, 1.5); g.add(verg);
    g.userData.drisse = [];
    for (let i = 0; i < 5; i++) {
      const f = pavillon("classe", 1.2, 0.8); f.userData.yHaut = 5.6 - i * 0.88; f.position.set(0.05, f.userData.yHaut, 1.5); f.visible = false; g.add(f); g.userData.drisse.push(f);
    }
    const o = pavillon("orange", 0.9, 0.6); o.position.set(-1.25, 2.3, 3.7); g.add(o); g.userData.orange = o;
    const mo = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 1.6, 6), R.wMat); mo.position.set(-1.25, 1.8, 3.7); g.add(mo);
    // l'équipage
    const V = CP.comiteVestes || ["#D63A2A", "#1D3F73", "#F2B705"];
    const hisseur = personne(V[0]); hisseur.position.set(0.55, 0.96, 1.9); hisseur.rotation.y = 0.94; g.add(hisseur);
    const chrono = personne(V[1]); chrono.position.set(0.7, 0.96, 3.3); g.add(chrono);
    const sono = personne(V[2]); sono.position.set(-0.6, 0.96, 0.75); sono.rotation.y = Math.PI; g.add(sono);
    g.userData.equipage = { hisseur, chrono, sono };
    g.traverse(q => { if (q.isMesh) q.castShadow = true; });
    return g;
  }
  // Animation du comité : pavillons qui montent ou descendent à la drisse, bras du hisseur, jumelles, signal
  function animerComite(b, liste, t) {
    const E = b.userData.equipage, cle = liste.join(",");
    if (b.userData.cleP !== cle) { if (b.userData.cleP != null) b.userData.tChange = t; b.userData.cleP = cle; }
    const dtc = b.userData.tChange != null ? t - b.userData.tChange : 99;
    b.userData.drisse.forEach((f, i) => {
      let k = liste[i]; if (k === "classe") k = R.classe || "classe6";
      const ud = f.userData;
      if (k && (ud.k !== k || ud.sens === -1)) {   // nouveau pavillon : il part du pont et monte (1,2 s)
        if (ud.k !== k) f.material.map = texPav(k);
        ud.k = k; ud.t0 = b.userData.tChange != null ? t : -99; ud.sens = 1;
      } else if (!k && ud.k) { if (ud.sens !== -1) { ud.sens = -1; ud.t0 = t; } }
      const u = S.clamp((t - (ud.t0 || -99)) / 1.2, 0, 1), e = u * u * (3 - 2 * u);
      if (ud.sens === -1) { f.position.y = ud.yHaut - (ud.yHaut - 1.4) * e; if (u >= 1) { ud.k = null; f.visible = false; } else f.visible = true; }
      else if (ud.k) { f.visible = true; f.position.y = 1.4 + (ud.yHaut - 1.4) * e; }
    });
    if (!E) return;
    // hisseur : tire sur la drisse pendant 1,5 s après un changement
    const tire = dtc < 1.6 ? Math.abs(Math.sin(dtc * 7)) : 0;
    E.hisseur.userData.bras[0].rotation.x = 2.6 - tire * 0.9; E.hisseur.userData.bras[1].rotation.x = 2.2 + tire * 0.7;
    // chronométreur : jumelles levées 4 s sur 10, regard sur la ligne
    const jum = ((t + 3) % 10) < 4 ? 1 : 0, cj = E.chrono.userData;
    cj.j = (cj.j || 0) + (jum - (cj.j || 0)) * 0.08;
    cj.bras[0].rotation.x = cj.j * 2.3; cj.bras[1].rotation.x = cj.j * 2.3; cj.bras[0].rotation.z = -0.12 - cj.j * 0.35; cj.bras[1].rotation.z = 0.12 + cj.j * 0.35;
    E.chrono.rotation.y = (cj.vise != null ? cj.vise : 0) + Math.sin(t * 0.3) * 0.15;
    // signal : bras levé (corne) au changement, sinon petit balancement
    const lev = dtc < 2.5 ? 1 : 0, sd = E.sono.userData; sd.l = (sd.l || 0) + (lev - (sd.l || 0)) * 0.15;
    sd.bras[1].rotation.x = sd.l * 2.9; sd.bras[0].rotation.x = Math.sin(t * 0.8) * 0.1;
    E.sono.position.x = -0.6 + Math.sin(t * 0.21) * 0.08;
  }
  // ---------- Podium de fin de régate (Charles) : ponton flottant, 3 marches, champagne et confettis ----------
  R.podium = function (o) {
    R.retirerPodium();
    const CP = ILCA.couleursPodium, g = new T.Group(); g.rotation.order = "YXZ";
    const M = c => new T.MeshStandardMaterial({ color: c, roughness: 0.6 });
    const ponton = new T.Mesh(new T.BoxGeometry(7.5, 0.45, 4.5), M(CP.ponton)); ponton.position.y = 0.1; g.add(ponton);
    const texNum = n => { const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"); x.fillStyle = CP.marches; x.fillRect(0, 0, 64, 64);
      x.fillStyle = CP.chiffres; x.font = "bold 46px Arial"; x.textAlign = "center"; x.fillText(String(n), 32, 50); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t; };
    const marche = [[0, 1.05, 1], [-1.45, 0.72, 2], [1.45, 0.48, 3]], persos = [];
    marche.forEach(([x, h, n], i) => {
      const mats = [M(CP.marches), M(CP.marches), M(CP.marches), M(CP.marches), new T.MeshStandardMaterial({ map: texNum(n), roughness: 0.6 }), M(CP.marches)];
      const b = new T.Mesh(new T.BoxGeometry(1.4, h, 1.4), mats); b.position.set(x, 0.33 + h / 2, 0); g.add(b);
      const liseré = new T.Mesh(new T.BoxGeometry(1.42, 0.08, 1.42), M([CP.or, CP.argent, CP.bronze][i])); liseré.position.set(x, 0.33 + h - 0.04, 0); g.add(liseré);
      const e = (o.marins || [])[i];
      if (e) { const p = personne(e.gilet != null ? e.gilet : "#888"); p.position.set(x, 0.33 + h, 0); p.rotation.y = Math.PI; g.add(p); persos.push(p); }
    });
    // bouteille du vainqueur
    const bout = new T.Mesh(new T.CylinderGeometry(0.05, 0.06, 0.32, 8), M(CP.bouteille)); bout.position.set(0, -0.62, 0); bout.rotation.x = Math.PI;
    if (persos[0]) persos[0].userData.bras[1].add(bout);
    // champagne : particules qui jaillissent et retombent
    const NP = 260, pos = new Float32Array(NP * 3), vit = new Float32Array(NP * 3), age = new Float32Array(NP).fill(99);
    const gp = new T.BufferGeometry(); gp.setAttribute("position", new T.BufferAttribute(pos, 3));
    const pts = new T.Points(gp, new T.PointsMaterial({ color: CP.champagne, size: 0.14, transparent: true, opacity: 0.9, depthWrite: false })); pts.frustumCulled = false; g.add(pts);
    // confettis
    const NC = 180, conf = [], geoC = new T.PlaneGeometry(0.07, 0.11);
    const matsC = CP.confettis.map(c => new T.MeshBasicMaterial({ color: c, side: T.DoubleSide }));
    for (let i = 0; i < NC; i++) { const m = new T.Mesh(geoC, matsC[i % matsC.length]); m.userData = { x: (Math.random() - 0.5) * 7, y: 4 + Math.random() * 5, z: (Math.random() - 0.5) * 4, vr: Math.random() * 6, ph: Math.random() * 6 }; g.add(m); conf.push(m); }
    g.position.set(o.x, 0, o.z); g.rotation.y = o.rot || 0;
    R.scene.add(g);
    R.pod = { g, persos, bout, pts, pos, vit, age, NP, conf, t0: null };
    return R.pod;
  };
  // libère la mémoire graphique des géométries d'un groupe retiré de la scène (sinon elle s'accumule de course en course).
  // Une géométrie partagée encore utilisée ailleurs est simplement renvoyée à la carte graphique au rendu suivant.
  const jeterGeo = o => { if (o) o.traverse(q => { if (q.geometry) q.geometry.dispose(); }); };
  R.jeterGeo = jeterGeo;
  R.retirerPodium = function () { if (R.pod) { R.scene.remove(R.pod.g); jeterGeo(R.pod.g); R.pod = null; } };
  R.majPodium = function (t, dt) {
    const P = R.pod; if (!P) return;
    if (P.t0 == null) P.t0 = t;
    const a = t - P.t0, g = P.g;
    g.position.y = R.surface(g.position.x, g.position.z, t) * 0.7; g.rotation.x = Math.sin(t * 0.9) * 0.02; g.rotation.z = Math.sin(t * 0.7) * 0.025;
    // les marins : bras levés, petits sauts ; le premier secoue sa bouteille puis arrose
    P.persos.forEach((p, i) => {
      const br = p.userData.bras, saut = Math.max(0, Math.sin(a * 6 + i)) * 0.12 * (i === 0 ? 1 : 0.6);
      p.position.y = (i === 0 ? 1.38 : i === 1 ? 1.05 : 0.81) + saut;
      br[0].rotation.x = 2.6 + Math.sin(a * 5 + i) * 0.3; br[0].rotation.z = -0.5;
      br[1].rotation.x = i === 0 ? (a < 1.5 ? 1.5 + Math.sin(a * 22) * 0.4 : 2.3) : 2.6 + Math.sin(a * 5 + i + 1) * 0.3; br[1].rotation.z = 0.5;
    });
    // champagne après 1,5 s
    const pos = P.pos, vit = P.vit, age = P.age;
    if (a > 1.5 && a < 7 && P.bout) {
      P.bout.updateMatrixWorld(); g.updateMatrixWorld();
      const tip = P.bout.localToWorld(new T.Vector3(0, -0.2, 0)), loc = g.worldToLocal(tip.clone());
      for (let k = 0, n = 0; k < P.NP && n < 9; k++) if (age[k] > 1.4) {
        age[k] = 0; pos[k * 3] = loc.x; pos[k * 3 + 1] = loc.y; pos[k * 3 + 2] = loc.z;
        vit[k * 3] = (Math.random() - 0.5) * 1.6; vit[k * 3 + 1] = 3 + Math.random() * 2.5; vit[k * 3 + 2] = 1.2 + Math.random() * 2; n++;
      }
    }
    for (let k = 0; k < P.NP; k++) {
      if (age[k] > 1.4) { pos[k * 3 + 1] = -50; continue; }
      age[k] += dt; vit[k * 3 + 1] -= 9.8 * dt;
      pos[k * 3] += vit[k * 3] * dt; pos[k * 3 + 1] += vit[k * 3 + 1] * dt; pos[k * 3 + 2] += vit[k * 3 + 2] * dt;
    }
    P.pts.geometry.attributes.position.needsUpdate = true;
    for (const m of P.conf) { const u = m.userData; if (a < 0.6) { m.visible = false; continue; } m.visible = true;
      u.y -= dt * 0.9; if (u.y < 0.4) u.y = 6 + Math.random() * 2;
      m.position.set(u.x + Math.sin(t * 1.3 + u.ph) * 0.3, u.y, u.z + Math.cos(t * 1.1 + u.ph) * 0.3); m.rotation.set(t * u.vr, t * u.vr * 0.7, u.ph); }
  };

  // Bouées gonflables : grosses, colorées, numéro peint tout autour, coutures, anses et sangles (les mêmes numéros que sur la carte)
  const texBouees = {};
  function texBouee(col, txt, forme) {
    const cle = [col, txt, forme].join("|"); if (texBouees[cle]) return texBouees[cle];
    const CP = ILCA.couleursParcours, c = document.createElement("canvas"), W = c.width = 1024, H = c.height = 512, x = c.getContext("2d");
    x.fillStyle = col; x.fillRect(0, 0, W, H);
    const om = x.createLinearGradient(0, 0, 0, H); om.addColorStop(0, "rgba(255,255,255,.16)"); om.addColorStop(0.5, "rgba(255,255,255,0)"); om.addColorStop(1, "rgba(0,0,0,.26)"); x.fillStyle = om; x.fillRect(0, 0, W, H);
    const n = forme === "tetra" ? 3 : 4, L = W / n, bandeH = forme === "tetra" ? [0.44, 0.84] : forme === "sphere" ? [0.3, 0.68] : [0.2, 0.74];
    x.fillStyle = CP.boueeBande; x.fillRect(0, H * bandeH[0], W, H * (bandeH[1] - bandeH[0]));   // large bande blanche : le numéro ressort de loin
    x.fillStyle = "rgba(0,0,0,.14)"; x.fillRect(0, H * bandeH[1], W, 5); x.fillRect(0, H * bandeH[0] - 4, W, 4);
    // coutures verticales, avec leur double piqûre
    for (let q = 0; q < n * 2; q++) { const X = q * L / 2; x.fillStyle = "rgba(0,0,0,.13)"; x.fillRect(X - 2, 0, 4, H); x.fillStyle = "rgba(255,255,255,.2)"; x.fillRect(X + 3, 0, 2, H); }
    // traces de sel et d'eau en bas
    for (let q = 0; q < 90; q++) { x.fillStyle = "rgba(20,45,50," + (0.04 + Math.random() * 0.08).toFixed(2) + ")"; const X = Math.random() * W, h = H * (0.03 + Math.random() * 0.09); x.fillRect(X, H - h, 3 + Math.random() * 16, h); }
    x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = CP.chiffre;
    const hB = H * (bandeH[1] - bandeH[0]), yB = H * (bandeH[0] + bandeH[1]) / 2;
    if (txt) for (let q = 0; q < n; q++) { const lg = txt.length > 1 ? 0.62 : 0.98; x.save(); x.translate((q + 0.5) * L, yB + hB * 0.04); x.scale(forme === "tetra" ? 0.95 : 0.82, 1); x.font = "900 " + Math.round(hB * lg) + "px Arial Black,Arial,sans-serif"; x.fillText(txt, 0, 0); x.restore(); }
    else { const cb = 32; for (let a = 0; a < W / cb; a++) for (let b = 0; b < Math.floor(hB / cb); b++) if ((a + b) % 2) x.fillRect(a * cb, H * bandeH[0] + b * cb, cb, cb); }   // bouée d'arrivée : damier
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; texBouees[cle] = t; return t;
  }
  function boueeParcours(type, id, m0) {
    const g = new T.Group(), CP = ILCA.couleursParcours;
    const mat = col => new T.MeshStandardMaterial({ color: new T.Color(col).convertSRGBToLinear(), emissive: new T.Color(col).convertSRGBToLinear(), emissiveIntensity: 0.25, roughness: 0.5 });   // couleurs vraies (palette.js)
    const peint = (col, txt, forme) => { const t = texBouee(col, txt, forme); return new T.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: new T.Color(0xffffff), emissiveIntensity: 0.25, roughness: 0.42 }); };
    const sangle = R.matSangle || (R.matSangle = new T.MeshStandardMaterial({ color: 0x15191c, roughness: 0.85 })), numero = ILCA.carte ? ILCA.carte.numero(m0 || { type, nom: id }) : id, coul = ILCA.carte ? ILCA.carte.couleurMarque(id, m0 || { type }) : CP.bouee;
    if (type === "viseur") {
      // bout de ligne : bouée boudin et mât à pavillon (orange au départ, bleu à l'arrivée)
      const m = peint(coul, id === "A2" ? "" : " ", "cylindre");
      const c = new T.Mesh(new T.CylinderGeometry(0.6, 0.66, 1.35, 28), m); c.position.y = 0.5; g.add(c);
      const d = new T.Mesh(new T.SphereGeometry(0.6, 28, 8, 0, 6.2832, 0, Math.PI / 2), mat(coul)); d.position.y = 1.17; d.scale.y = 0.4; g.add(d);
      const mt = new T.Mesh(new T.CylinderGeometry(0.03, 0.035, 3.2, 8), R.wMat); mt.position.y = 2.6; g.add(mt);
      const o = pavillon(id === "A2" ? "bleu" : "orange", 1.05, 0.72); o.position.y = 3.75; g.add(o); g.userData.orange = o;
    } else {
      const BS = ILCA.boueesSpot || {}, st = Object.assign({}, BS.defaut, BS[R.lieuCle] || {}), m = peint(coul, numero, st.forme || "cylindre"), uni = mat(coul);   // forme selon le spot (data/palette.js)
      if (st.forme === "tetra") {   // pyramide gonflable à 3 faces, boudins aux arêtes
        const geo = new T.ConeGeometry(1.5, 2.8, 3, 1, true).toNonIndexed(); geo.computeVertexNormals(); const p = new T.Mesh(geo, m); p.position.y = 1.2; g.add(p);
        const som = new T.Vector3(0, 2.6, 0), B = [0, 1, 2].map(q => { const a = q * 2.0944; return new T.Vector3(Math.sin(a) * 1.5, -0.2, Math.cos(a) * 1.5); });
        const boudin = (a, b, r1, r2) => { const l = a.distanceTo(b), q = new T.Mesh(new T.CylinderGeometry(r2, r1, l, 10), uni); q.position.copy(a).lerp(b, 0.5); q.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize()); g.add(q); };
        for (let q = 0; q < 3; q++) { boudin(B[q], som, 0.16, 0.09); boudin(B[q], B[(q + 1) % 3], 0.16, 0.16); const b = new T.Mesh(new T.SphereGeometry(0.17, 10, 8), uni); b.position.copy(B[q]); g.add(b); }
        const t = new T.Mesh(new T.SphereGeometry(0.13, 10, 8), uni); t.position.copy(som); g.add(t);
      } else if (st.forme === "sphere") {   // bouée ronde
        const p = new T.Mesh(new T.SphereGeometry(1.25, 36, 22), m); p.position.y = 0.95; g.add(p);
        const a = new T.Mesh(new T.TorusGeometry(0.2, 0.05, 8, 16), sangle); a.position.y = 2.24; g.add(a);
      } else {
        // cylindre gonflé : corps + dôme arrondi + boudin en bas
        const c = new T.Mesh(new T.CylinderGeometry(1.05, 1.1, 2.1, 36, 1, true), m); c.position.y = 1.05; g.add(c);
        const top = new T.Mesh(new T.SphereGeometry(1.05, 36, 12, 0, Math.PI * 2, 0, Math.PI / 2), uni); top.position.y = 2.1; top.scale.y = 0.42; g.add(top);
        for (const [y, r] of [[0.05, 0.16], [2.08, 0.07]]) { const b = new T.Mesh(new T.TorusGeometry(y > 1 ? 1.04 : 1.1, r, 10, 36), uni); b.rotation.x = Math.PI / 2; b.position.y = y; g.add(b); }
        const a = new T.Mesh(new T.TorusGeometry(0.22, 0.05, 8, 16), sangle); a.position.y = 2.56; g.add(a);
      }
      for (let q = 0; q < 3; q++) { const a = q * 2.0944 + 0.5, r = st.forme === "tetra" ? 0.95 : 1.12, b = new T.Mesh(new T.BoxGeometry(0.09, 0.34, 0.07), sangle); b.position.set(Math.sin(a) * r, 0.22, Math.cos(a) * r); b.rotation.y = a; g.add(b); }   // points d'ancrage
    }
    g.traverse(q => { if (q.isMesh) q.castShadow = true; });
    // nuit : bouée lumineuse (feu à éclats au sommet, matière qui luit)
    { const F = (ILCA.nuit && ILCA.nuit.feux) || {}, f = feu(F.bouee, 1.15); f.position.y = type === "viseur" ? 4.35 : 2.95; g.add(f); g.userData.feu = f;
      g.userData.mats = []; g.traverse(q => { if (q.isMesh && q.material.emissive && q.material !== R.wMat && !g.userData.mats.includes(q.material)) g.userData.mats.push(q.material); }); }
    return g;
  }
  // Ligne posée sur l'eau : un seul ruban qui épouse les vagues, deux couleurs en damier (un seul appel de dessin)
  function ligneEau(a, b, c1, c2) {
    const L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(4, Math.round(L / 2.4)), ux = (b.x - a.x) / L, uz = (b.z - a.z) / L, l = 0.62, pos = new Float32Array(n * 2 * 6 * 3), col = new Float32Array(n * 2 * 6 * 4), cs = [new T.Color(c1), new T.Color(c2)], ys = new Float32Array(n + 1);
    let q = 0, qc = 0; const S6 = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]], idx = [];
    for (let i = 0; i < n; i++) for (let r = 0; r < 2; r++) for (const [e, f] of S6) { const d = (i + e) * L / n, w = (r - 1 + f) * l; pos[q] = a.x + ux * d - uz * w; pos[q + 2] = a.z + uz * d + ux * w; idx.push(i + e); q += 3; const c = cs[(i + r) % 2]; col[qc++] = c.r; col[qc++] = c.g; col[qc++] = c.b; col[qc++] = 1; }
    const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.BufferAttribute(pos, 3)); geo.setAttribute("color", new T.BufferAttribute(col, 4));
    const mat = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), g = new T.Mesh(geo, mat); g.frustumCulled = false; g.renderOrder = 2;
    return { g, mat, maj(t, op) { g.visible = op > 0.02; if (!g.visible) return; mat.opacity = Math.min(0.95, op); mat.color.setScalar(1 - 0.6 * (R.nuitN || 0)); const h = R.surface || R.hauteur; for (let i = 0; i <= n; i++) ys[i] = h(a.x + ux * i * L / n, a.z + uz * i * L / n, t) + 0.16; for (let i = 0; i < idx.length; i++) pos[i * 3 + 1] = ys[idx[i]]; geo.attributes.position.needsUpdate = true; } };
  }
  // Repère de la prochaine marque : colonne de lumière douce au-dessus de la bouée et onde qui s'élargit sur l'eau
  function repere() {
    const CP = ILCA.couleursParcours, g = new T.Group();
    const geo = new T.CylinderGeometry(0.22, 0.5, 6, 14, 1, true), n = geo.attributes.position.count, c = new Float32Array(n * 4), k = new T.Color(CP.repere);
    for (let i = 0; i < n; i++) { c[i * 4] = k.r; c[i * 4 + 1] = k.g; c[i * 4 + 2] = k.b; c[i * 4 + 3] = geo.attributes.position.getY(i) > 0 ? 0 : 0.85; }
    geo.setAttribute("color", new T.BufferAttribute(c, 4)); geo.translate(0, 5.4, 0);
    const col = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, fog: false })); col.renderOrder = 3; g.add(col);
    const an = new T.Mesh(new T.RingGeometry(0.93, 1, 48, 1), new T.MeshBasicMaterial({ color: CP.repere, transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 })); an.rotation.x = -Math.PI / 2; an.renderOrder = 2; g.add(an);
    g.userData.an = an; return g;
  }
  // Chevrons sur l'eau : le chemin à suivre autour de la marque, du bon côté (un seul appel de dessin)
  const NCH = 26;
  function chevrons() {
    const n = NCH * 12, geo = new T.BufferGeometry(); geo.setAttribute("position", new T.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute("color", new T.BufferAttribute(new Float32Array(n * 4), 4));
    const m = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -5 })); m.frustumCulled = false; m.renderOrder = 2; m.visible = false; return m;
  }
  function cheminMarque(C, i, ech) {   // points { x, z, ax, az, u } tous les 5 m : approche, arrondi, sortie
    const L = C.legs[i], O = [], mil = (a, b) => ({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }), ctr = l => !l ? null : l.type === "bouee" ? C.mk[l.m] : l.type === "depart" ? mil(C.mk.C, C.mk.V) : mil(C.mk[l.a], C.mk[l.b]);
    if (!L || i < 1) return O; const A = ctr(C.legs[i - 1]), B = ctr(L), D = ctr(C.legs[i + 1]), nr = (a, b) => { const x = b.x - a.x, z = b.z - a.z, l = Math.hypot(x, z) || 1; return { x: x / l, z: z / l }; };
    const d1 = nr(A, B), d2 = D ? nr(B, D) : d1, r = 8 * ech, pas = 5 * ech, tour = (m, s, av, ap) => {   // s = 1 : laissée à bâbord
      const P = [], dr = d => ({ x: -d.z, z: d.x }), a = dr(d1), b = dr(d2), a1 = Math.atan2(s * a.z, s * a.x), a2 = Math.atan2(s * b.z, s * b.x); let da = a2 - a1; da = s > 0 ? -((-da % 6.2832 + 6.2832) % 6.2832) : (da % 6.2832 + 6.2832) % 6.2832; if (Math.abs(da) > 4.4) da = 0;
      for (let q = av; q > 0; q -= pas) P.push({ x: m.x + s * a.x * r - d1.x * q, z: m.z + s * a.z * r - d1.z * q, ax: d1.x, az: d1.z });
      const n = Math.max(1, Math.round(Math.abs(da) * r / pas)); for (let q = 0; q <= n; q++) { const g = a1 + da * q / n, sg = da < 0 ? 1 : -1; P.push({ x: m.x + Math.cos(g) * r, z: m.z + Math.sin(g) * r, ax: Math.sin(g) * sg, az: -Math.cos(g) * sg }); }
      const f = da ? b : a, df = da ? d2 : d1; for (let q = pas; q <= ap; q += pas) P.push({ x: m.x + s * f.x * r + df.x * q, z: m.z + s * f.z * r + df.z * q, ax: df.x, az: df.z });
      return P; };
    if (L.type === "bouee") O.push(...tour(B, L.cote < 0 ? 1 : -1, 25 * ech, 15 * ech));
    else { for (let q = -20 * ech; q <= (L.type === "arrivee" ? 15 : 0) * ech; q += pas) O.push({ x: B.x + d1.x * q, z: B.z + d1.z * q, ax: d1.x, az: d1.z });
      if (L.type === "porte") for (const id of [L.a, L.b]) { const m = C.mk[id], s = (m.x - B.x) * -d1.z + (m.z - B.z) * d1.x > 0 ? -1 : 1; O.push(...tour(m, s, 0, 5 * ech)); } }
    const n = Math.min(NCH, O.length); O.length = n; O.forEach((q, k) => { q.u = k; }); return O;
  }
  R.setCourse = function (C) {
    if (R.courseG) { R.scene.remove(R.courseG); R.retirerFeux(R.courseG); jeterGeo(R.courseG); }
    const G = new T.Group(); R.courseG = G; R.bouees = [];
    for (const id in C.mk) {
      const m = C.mk[id];
      const bat = m.type === "comite" || m.type === "arrivee";
      const o = bat ? bateauComite() : boueeParcours(m.type, id, m);
      o.position.set(m.x, 0, m.z);
      if (bat) {
        o.rotation.y = Math.atan2(C.u.x, C.u.z);   // étrave face au vent
        // le chronométreur regarde l'autre bout de la ligne (viseur, ou la bouée d'arrivée)
        const vis = m.type === "comite" ? C.mk.V : C.mk.A2, E = o.userData.equipage;
        if (vis && E) { const dx = vis.x - m.x, dz = vis.z - m.z; E.chrono.userData.vise = Math.atan2(-dx, -dz) - o.rotation.y; }
      }
      o.userData.x = m.x; o.userData.z = m.z; o.userData.id = id; o.userData.type = m.type;
      G.add(o); R.bouees.push(o);
      if (!bat) { const a = new T.Mesh(new T.RingGeometry(0.75, 2.1, 40, 1), new T.MeshBasicMaterial({ map: texAnneauEcume(), transparent: true, depthWrite: false, opacity: 0.4, color: ILCA.couleursParcours.ecumeBouee || 0xffffff }));
        a.rotation.x = -Math.PI / 2; a.renderOrder = 2; o.userData.anneau = a; G.add(a); }   // écume autour de la bouée
    }
    // lignes de départ et d'arrivée : pointillés sur l'eau qui apparaissent quand on s'approche
    const CP = ILCA.couleursParcours;
    R.ligneDep = ligneEau(C.mk.C, C.mk.V, CP.ligneDepart, CP.ligneDepart2); G.add(R.ligneDep.g); R.chev = chevrons(); R.chevCle = ""; G.add(R.chev);
    R.ligneArr = C.mk.A && C.mk.A2 ? ligneEau(C.mk.A, C.mk.A2, CP.ligneDepart, CP.ligneArrivee2) : null; if (R.ligneArr) G.add(R.ligneArr.g);
    R.classe = C.o.serie === "Nacra 17" ? "classeN17" : C.o.serie === "J70" ? "classeJ70" : C.o.serie === "J80" ? "classeJ80" : C.o.serie === "iQFoil" ? "classeiQ" : C.o.serie === "Formula Kite" ? "classeKite" : "classe" + (C.o.serie ? String(C.o.serie).replace(/\D/g, "") : "6");
    // laylines
    R.laylines = [0, 1].map(() => { const l = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()]), new T.LineDashedMaterial({ color: 0xffe14a, dashSize: 6, gapSize: 4, transparent: true, opacity: 0.85 })); G.add(l); return l; });
    // repères au-dessus de la prochaine marque (deux pour une porte)
    R.reperes = [repere(), repere()]; R.reperes.forEach(r => G.add(r));
    R.scene.add(G);
  };
  // écume autour des bouées : couronne mousseuse irrégulière, plus dense contre la bouée
  let texAnneau = null;
  function texAnneauEcume() {
    if (texAnneau) return texAnneau;
    const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d");
    for (let i = 0; i < 900; i++) {
      const a = Math.random() * 6.283, r = 64 * (0.36 + Math.pow(Math.random(), 1.8) * 0.6), s = 1 + Math.random() * 3.5;
      x.fillStyle = "rgba(255,255,255," + (0.25 + 0.5 * (1 - (r / 64 - 0.36) / 0.6)).toFixed(2) + ")";
      x.beginPath(); x.arc(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, s, 0, 6.283); x.fill();
    }
    texAnneau = new T.CanvasTexture(c); return texAnneau;
  }
  R.viderCourse = function () { if (R.courseG) { R.scene.remove(R.courseG); R.retirerFeux(R.courseG); jeterGeo(R.courseG); R.courseG = null; } R.bouees = []; };
  R.majCourse = function (C, t, opts) {
    if (!C || !R.courseG) return;
    const P = opts.fiche || (C.flotte && C.flotte[0]) || { i: 0 };
    for (const b of R.bouees) {
      const bat = b.userData.type === "comite" || b.userData.type === "arrivee";
      // bouées et comité posés sur la vraie surface : ils montent, descendent et penchent avec les vagues
      const bx = b.userData.x, bz = b.userData.z, e = bat ? 3 : 0.8, hC = R.surface(bx, bz, t);
      const pX = (R.surface(bx + e, bz, t) - R.surface(bx - e, bz, t)) / (2 * e), pZ = (R.surface(bx, bz + e, t) - R.surface(bx, bz - e, t)) / (2 * e);
      const kT = bat ? 0.45 : 1.1, ud = b.userData;
      ud.tx = (ud.tx || 0) + (Math.atan(pZ) * kT - (ud.tx || 0)) * 0.12; ud.tz = (ud.tz || 0) + (-Math.atan(pX) * kT - (ud.tz || 0)) * 0.12;
      b.position.y = hC * (bat ? 0.85 : 1) - (bat ? 0 : 0.35);
      if (bat) { b.rotation.x = ud.tx; b.rotation.z = ud.tz; }
      else { b.rotation.x = ud.tx + Math.sin(t * 1.7 + bz) * 0.03; b.rotation.z = ud.tz + Math.sin(t * 1.3 + bx) * 0.04; }
      if (ud.mats) {   // nuit : la bouée luit et son feu fait un éclat toutes les N s
        const NB = (ILCA.nuit && ILCA.nuit.bouees) || {}, n = R.nuitN || 0, ph = ((t + (bx * 0.013 % 1) * NB.eclat) % (NB.eclat || 2)) / (NB.eclat || 2);
        const ei = 0.25 + (NB.lueur || 0) * n; if (ud.ei !== ei) { ud.ei = ei; for (const m of ud.mats) m.emissiveIntensity = ei; }
        if (ud.feu && ud.feu.visible) ud.feu.material.opacity = ph < 0.25 ? 1 : 0.12;
      }
      if (ud.anneau) { ud.anneau.position.set(bx, hC + 0.04, bz); ud.anneau.rotation.z = t * 0.15; ud.anneau.material.opacity = 0.18 + 0.4 * S.clamp(((opts.tws || 10) - 6) / 14, 0, 1); }
      b.scale.setScalar(opts.echelle || 1);
      const w = opts.ventA ? opts.ventA(b.userData.x, b.userData.z) : { dir: 0, force: 10 };
      const rot = -Math.PI / 2 - w.dir * D2R - b.rotation.y;   // flotte sous le vent
      const fl = [b.userData.orange, ...(b.userData.drisse || [])];
      fl.forEach(f => { if (f) { f.rotation.y = rot; onduler(f, t, 6 + w.force * 0.3, 0.03 + 0.006 * w.force); } });
      if (b.userData.drisse) {
        const liste = b.userData.type === "arrivee" ? (C.etat !== "procedure" ? ["bleu"] : []) : C.pavillons.filter(k => k !== "bleu" || C.etat === "fini");
        animerComite(b, liste, t);
      }
    }
    const cb = ILCA.course.cible(C, P), leg = C.legs[P.i], sb = opts.bateau || { x: 0, z: 0 };
    // lignes : visibles en approchant (fondu entre 420 et 260 m du milieu de la ligne)
    const proche = (a, b) => { const d = Math.hypot((a.x + b.x) / 2 - sb.x, (a.z + b.z) / 2 - sb.z); return S.clamp((420 * (opts.echelle || 1) - d) / 160, 0, 1); };
    R.ligneDep.maj(t, C.etat !== "fini" && (!leg || leg.type === "depart") ? proche(C.mk.C, C.mk.V) : 0);
    if (R.ligneArr) R.ligneArr.maj(t, leg && leg.type === "arrivee" ? proche(C.mk.A, C.mk.A2) : 0);
    // repères : au-dessus de la bouée visée, ou des deux bouées de la porte
    const pts = !cb || !leg || leg.type === "depart" ? [] : leg.type === "porte" ? [C.mk[leg.a], C.mk[leg.b]] : leg.type === "bouee" ? [C.mk[leg.m]] : [];
    const nuit = 1 - 0.35 * (R.nuitN || 0), ech = opts.echelle || 1;
    R.reperes.forEach((r, i) => {
      const m = pts[i]; r.visible = !!m; if (!m) return;
      const d = Math.hypot(m.x - sb.x, m.z - sb.z), e = ech * Math.max(1, d / 62), k = (t * 0.45 + i * 0.5) % 1;   // grossit au loin pour rester visible
      r.position.set(m.x, R.hauteur(m.x, m.z, t), m.z); r.children[0].scale.set(e, e, e); r.children[0].material.opacity = (0.75 + 0.15 * Math.sin(t * 2.4)) * nuit;
      r.userData.an.scale.setScalar((1.6 + k * 5) * Math.min(e, ech * 2.5)); r.userData.an.position.y = 0.25; r.userData.an.material.opacity = (1 - k) * 0.8 * nuit;
    });
    // chevrons : à l'approche de la marque seulement, une vague de lumière court dans le sens de la route
    { const ch = R.chev, dM = cb ? Math.hypot(cb.x - sb.x, cb.z - sb.z) : 1e9, op = leg && leg.type !== "depart" && P.statut === "course" && C.etat !== "procedure" ? S.clamp((190 * ech - dM) / (70 * ech), 0, 1) : 0; ch.visible = op > 0.02;
      if (ch.visible) {
        const cle = [C.version || 0, P.i, leg.m || leg.a, ech.toFixed(2), Math.round(cb.x), Math.round(cb.z)].join(); if (cle !== R.chevCle) { R.chevCle = cle; R.chevL = cheminMarque(C, P.i, ech); }
        const p = ch.geometry.attributes.position, c = ch.geometry.attributes.color, a = p.array, b = c.array, k = new T.Color(ILCA.couleursParcours.fleche), cam = R.cam; let q = 0, qc = 0; a.fill(0); b.fill(0);
        for (const f of R.chevL) {
          // chevron flottant tourné vers la caméra : pointe en haut = tout droit, à gauche = on tourne à gauche (lisible au ras de l'eau)
          const dx = f.x - cam.position.x, dz = f.z - cam.position.z, D = Math.hypot(dx, dz) || 1, vx = dx / D, vz = dz / D, dr = f.ax * -vz + f.az * vx, av = f.ax * vx + f.az * vz, n = Math.hypot(dr, av) || 1, cx = dr / n, cy = av / n;
          const h = R.surface(f.x, f.z, t) + 1.05 * ech, tl = ech * S.clamp(D / 30, 0.75, 1.6), al = op * S.clamp((D - 5 * ech) / (6 * ech), 0, 1) * (0.28 + 0.72 * Math.pow(0.5 + 0.5 * Math.cos(f.u * 0.8 - t * 5.5), 3)) * nuit;
          const pt = (u, v) => { const X = (u * cy + v * cx) * tl, Y = (v * cy - u * cx) * tl * 0.8; a[q++] = f.x - vz * X; a[q++] = h + Y; a[q++] = f.z + vx * X; b[qc++] = k.r; b[qc++] = k.g; b[qc++] = k.b; b[qc++] = al; };
          for (const sg of [-1, 1]) { pt(0, 0.42); pt(sg * 0.62, -0.12); pt(sg * 0.62, -0.46); pt(0, 0.42); pt(sg * 0.62, -0.46); pt(0, 0.08); }
        }
        p.needsUpdate = c.needsUpdate = true;
      } }
    // bouées : un peu plus grosses de loin pour rester visibles dans les vagues
    for (const b of R.bouees) if (b.userData.type === "bouee") { const d = Math.hypot(b.userData.x - sb.x, b.userData.z - sb.z); b.scale.setScalar((opts.echelle || 1) * Math.max(1, Math.pow(d / 60, 0.75))); }
    // laylines vers la prochaine bouée
    const show = opts.aide && leg && leg.type === "bouee" && opts.ventA;
    R.laylines.forEach(l => l.visible = !!show);
    if (show) {
      const m = C.mk[leg.m], w = opts.ventA(m.x, m.z), s = opts.bateau;
      const brg = Math.atan2(m.x - s.x, -(m.z - s.z)) / D2R;
      const auVent = Math.abs(((brg - w.dir + 540) % 360) - 180) < 90;
      const ang = auVent ? 42 : 150;   // [H] angles de près et de portant optimaux
      [-1, 1].forEach((sg, i) => {
        const cap = (w.dir + sg * ang) * D2R, hx = Math.sin(cap), hz = -Math.cos(cap);
        const L = 900, pa = R.laylines[i].geometry.attributes.position;
        pa.setXYZ(0, m.x, 0.4, m.z); pa.setXYZ(1, m.x - hx * L, 0.4, m.z - hz * L); pa.needsUpdate = true;
        R.laylines[i].computeLineDistances();
      });
    }
  };

  // Couverture nuageuse 0..1 : ciel, reflets, lumière, brume
  R.couv = 0.3;
  // Couches de nuages (data/palette.js ILCA.typesCiel) : { bas, moyen, haut, convection } entre 0 et 1.
  // Sans couches données, on les déduit de la couverture : beau temps = cumulus + cirrus, moyen = stratocumulus, couvert = stratus.
  R.couchesDepuis = function (c) {
    const T = ILCA.typesCiel || {}, liste = T.parCouverture || [];
    for (const e of liste) if (c <= e.jusqua) return { bas: e.bas != null ? e.bas : c, moyen: e.moyen || 0, haut: e.haut || 0, convection: e.convection };
    return { bas: c, moyen: 0.5, haut: 0.1, convection: 0.12 };
  };
  R.setBrouillard = function (vis) { R.visibilite = vis; R.setHeure(R.heure != null ? R.heure : 14); };
  R.setCiel = function (c, couches) {
    c = S.clamp(c == null ? 0.3 : c, 0, 1);
    const k = couches || R.couchesDepuis(c); R.couches = k;
    R.UA.uCouches.value.set(S.clamp(k.bas * (ILCA.cielReglages && ILCA.cielReglages.nuagesBas != null ? ILCA.cielReglages.nuagesBas : 1), 0, 1), S.clamp(k.moyen || 0, 0, 1), S.clamp(k.haut || 0, 0, 1), S.clamp(k.convection != null ? k.convection : 0.5, 0, 1));
    R.couv = c;
    for (const m of [R.skyMat, ...(R.waterMats || [])]) m.uniforms.uCouv.value = c;
    R.setHeure(R.heure != null ? R.heure : 14);   // recalcule lumière, brume et couleurs avec la couverture
  };
  // Ambiance du plan d'eau (data/palette.js) : couleurs du ciel, de l'eau, de l'écume, de la côte, du soleil
  const hexLin = (h, out) => (out || new T.Color()).set(h).convertSRGBToLinear();
  const hexEcran = (h, out) => (out || new T.Color()).set(h);   // valeur telle qu'à l'écran (shaders du ciel)
  R.setAmbiance = function (cle) {
    const P = R.pal = ILCA.palette(cle);
    const U = R.UA, k = P.eauIntensite || 1;
    const deep = hexLin(P.eauProfonde).multiplyScalar(0.42 * k), scat = hexLin(P.eauClaire).multiplyScalar(0.3 * k);
    const B = ILCA.beauteVagues || {}, kv = (B.lumiere || 1) * k;
    for (const m of R.waterMats || []) {
      const u = m.uniforms; u.uDeep.value.copy(deep); u.uScat.value.copy(scat);
      hexLin(P.vagueCreux || P.eauProfonde, u.uCreux.value).multiplyScalar(kv); hexLin(P.vagueCorps || P.eauProfonde, u.uCorps.value).multiplyScalar(kv); hexLin(P.vagueCrete || P.eauClaire, u.uCrete.value).multiplyScalar(kv);
      u.uBeau.value.set(B.transparence != null ? B.transparence : 1, B.nappeSoleil != null ? B.nappeSoleil : 1, B.ecumeCretes != null ? B.ecumeCretes : 1, B.relief != null ? B.relief : 1);
      u.uBeau2.value.set(B.reflet || 0.45, B.refletHaut != null ? B.refletHaut : 0.1, B.ridesPres != null ? B.ridesPres : 0.6, B.nettete != null ? B.nettete : 1);
    }
    hexEcran(P.eauClaire, U.uEauBas.value).lerp(hexEcran(P.eauProfonde), 0.5);
    hexEcran(P.ecume, U.uEcume.value);
    { const E = Object.assign({}, ILCA.etalonnage || {}, P.etalonnage || {});
      U.uGradC.value.copy(hexLin(E.chaud || "#ffffff")); U.uGradF.value.copy(hexLin(E.froid || "#ffffff")); U.uGradK.value = E.force || 0;
      const vg = document.getElementById("vignette"); if (vg) { vg.style.opacity = String(E.vignette || 0); vg.style.background = "radial-gradient(ellipse at 50% 45%, transparent 55%, " + (E.vignetteCouleur || "#000") + " 130%)"; } }
    R.setHeure(R.heure != null ? R.heure : 14);
  };
  // Soleil selon l'heure (approximation pour 45° N en été)
  R.setHeure = function (h) {
    if (!R.sun) return;
    R.heure = h;
    const P = R.pal || ILCA.palette(), c = R.couv || 0, L = ILCA.lumiereBasse;
    const t = (h - 13.5) / 7.5;                         // -1 au lever, +1 au coucher
    const az = (180 + t * 115) * D2R, el = Math.max(0.05, (1 - t * t) * (P.soleilHauteur || 64) * D2R);
    // azimut 180 = plein sud : soleil vers z positif
    R.sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
    const warm = Math.min(1, Math.max(0, Math.abs(t) - 0.55) / 0.4);   // 0 en journée, 1 au coucher
    const U = R.UA, w2 = warm * warm;
    // couleurs du ciel et du soleil : celles du spot, réchauffées quand le soleil est bas
    hexEcran(P.horizon, U.uCielH.value).lerp(hexEcran(L.horizon), 0.55 * w2);
    hexEcran(P.ciel, U.uCielZ.value).multiplyScalar(0.94).lerp(hexEcran(L.ciel).multiplyScalar(0.8), 0.5 * w2);
    hexEcran(P.soleil, U.uSol.value).lerp(hexEcran(L.soleil), 0.7 * w2);
    hexEcran(L.soleil, U.uSolBas.value); U.uChaud.value = warm;
    hexLin(P.soleil, R.sun.color).lerp(hexLin(L.soleil), 0.75 * w2);
    R.sun.intensity = (1.0 + 0.6 * Math.sin(el)) * (P.soleilForce || 1) * (1 - 0.6 * c) * (1 - 0.35 * w2);
    // brume : couleur entre horizon et ciel, plus proche quand l'air est chargé ou le ciel couvert
    hexLin(P.horizon, R.fogCol).lerp(hexLin(P.ciel), 0.35).lerp(new T.Color(0.33, 0.35, 0.37), 0.5 * c).lerp(hexLin(L.horizon), 0.4 * w2);
    if (R.scene.fog) { R.scene.fog.color.copy(R.fogCol); R.scene.fog.near = (1200 - 900 * (P.brume || 0)) * (1 - 0.45 * c); R.scene.fog.far = 16000 - 9000 * (P.brume || 0); }
    // brouillard : seulement quand la météo réelle en annonce (Charles), visibilité en mètres (R.setBrouillard)
    { const v = R.visibilite != null && R.visibilite < 8000 ? Math.max(80, R.visibilite) : null, F = ILCA.brouillard || {};
      for (const m of R.waterMats || []) if (m.uniforms.uFogNF) m.uniforms.uFogNF.value.set(v ? v * 0.04 : 900, v ? v * 1.3 : 16000, v ? 1 : 0.92);
      if (v) {
        const k = Math.min(1, Math.max(0, 1 - v / 8000));
        R.fogCol.lerp(hexEcran(F.couleur || "#c3c9cf"), 0.5 + 0.5 * k);   // (three r128 : le brouillard s'applique après la conversion d'écran)
        if (R.scene.fog) { R.scene.fog.color.copy(R.fogCol); R.scene.fog.near = Math.min(R.scene.fog.near, v * 0.04); R.scene.fog.far = Math.min(R.scene.fog.far, v * 1.3); }
        const fc = hexEcran(F.couleur || "#c3c9cf").multiplyScalar(F.ciel || 1);   // ciel : même gris que l'air (le shader du ciel éclaircit un peu)
        U.uCielH.value.lerp(fc, 0.6 + 0.4 * k); U.uCielZ.value.lerp(fc, 0.6 + 0.4 * k);
        R.sun.intensity *= 1 - 0.65 * k;
      }
    }
    hexLin(P.ciel, R.hemi.color).lerp(new T.Color(0.6, 0.62, 0.65), 0.4 * c);
    hexLin(P.eauProfonde, R.hemi.groundColor);
    R.hemi.intensity = (0.9 + 0.25 * c) * (1 - 0.3 * w2);
    nuit(h, c);
  };
  // ---------- Course de nuit : pleine lune (data/palette.js ILCA.nuit) ----------
  // Le ciel et la mer gardent leur calcul de jour puis sont multipliés par une teinte bleu nuit (uNuitT) ;
  // la lune prend la place du soleil (direction, traînée sur l'eau), les feux et les lumières des villages s'allument.
  const tmpC = new T.Color();
  function nuit(h, c) {
    const N = ILCA.nuit, U = R.UA;
    let n = N ? S.clamp((h - N.debut) / (N.plein - N.debut), 0, 1) : 0;
    if (h < 6) n = N ? 1 : 0;   // après minuit
    n = n * n * (3 - 2 * n);
    R.nuitN = n; U.uNuit.value = n;
    const te = N ? N.teinte : [1, 1, 1];
    U.uNuitT.value.set(1 + (te[0] - 1) * n, 1 + (te[1] - 1) * n, 1 + (te[2] - 1) * n);
    { const tm = N ? N.teinteEau || te : te; U.uNuitM.value.set(1 + (tm[0] - 1) * n, 1 + (tm[1] - 1) * n, 1 + (tm[2] - 1) * n); }   // la mer : un peu moins sombre que le ciel (vagues visibles)
    R.UNE.value = N ? N.ecume : 1;
    if (n > 0) {
      const L = N.lune, Li = N.lumiere, az = L.az * D2R, el = L.el * D2R;
      tmpV[0].set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
      R.sunDir.lerp(tmpV[0], n).normalize();
      U.uCielH.value.lerp(hexEcran(N.cielH, tmpC), n); U.uCielZ.value.lerp(hexEcran(N.cielZ, tmpC), n);
      U.uSol.value.lerp(hexEcran(L.couleur, tmpC).multiplyScalar(L.force * (1 - 0.7 * c)), n);
      U.uSolBas.value.multiplyScalar(1 - n); U.uChaud.value *= 1 - n;
      R.sun.color.lerp(hexLin(Li.couleur, tmpC), n); R.sun.intensity += (Li.force * (1 - 0.6 * c) - R.sun.intensity) * n;
      R.hemi.color.lerp(hexLin(Li.ciel, tmpC), n); R.hemi.groundColor.lerp(hexLin(Li.sol, tmpC), n); R.hemi.intensity += (Li.hemi - R.hemi.intensity) * n;
      R.fogCol.lerp(hexLin(N.brume, tmpC), n); if (R.scene.fog) R.scene.fog.color.copy(R.fogCol);
    }
    const allume = n > 0.4;
    if (R.villesPts) R.villesPts.visible = allume;
    for (const f of R.feux || []) f.visible = allume;
  }
  // feu de navigation : point lumineux de taille fixe à l'écran (comme une vraie lampe vue de loin)
  let texFeu = null;
  function feu(couleur, k) {
    if (!texFeu) {
      const cv = document.createElement("canvas"); cv.width = cv.height = 64; const x = cv.getContext("2d");
      const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.18, "rgba(255,255,255,.9)"); g.addColorStop(0.4, "rgba(255,255,255,.25)"); g.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = g; x.fillRect(0, 0, 64, 64); texFeu = new T.CanvasTexture(cv);
    }
    const sp = new T.Sprite(new T.SpriteMaterial({ map: texFeu, color: couleur, sizeAttenuation: false, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, fog: false }));
    const t = ((ILCA.nuit && ILCA.nuit.feux.taille) || 0.016) * (k || 1); sp.scale.set(t, t, 1); sp.renderOrder = 4;
    sp.visible = (R.nuitN || 0) > 0.4; sp.userData.detail = false; sp.userData.feu = true;
    (R.feux = R.feux || []).push(sp); return sp;
  }
  // feux d'un bateau : rouge à bâbord et vert à tribord à l'avant, blanc à l'arrière (planche et kite : une lampe blanche)
  function feuxBateau(V, serie) {
    const F = (ILCA.nuit && ILCA.nuit.feux) || {}, g = V.root;
    const L = { "ILCA 4": 4.2, "ILCA 6": 4.2, "ILCA 7": 4.2, "470": 4.7, "Nacra 17": 5.25, J70: 6.9, J80: 8, AC40: 12.1, AC75: 20.7, F50: 15 }[serie] || 4.2;
    const lg = { "Nacra 17": 1.4, J70: 1.1, J80: 1.2, AC40: 3.2, AC75: 4.8, F50: 8.4 }[serie] || 0.62, hp = serie === "J70" || serie === "J80" ? 0.9 : serie === "AC40" || serie === "F50" ? 0.9 : serie === "AC75" ? 1.2 : 0.42;
    const liste = V.planche || V.kite ? [[F.poupe, 0, 1.6, 0.2, 1.2]] : [[F.babord, -lg * 0.55, hp, -L * 0.42, 1], [F.tribord, lg * 0.55, hp, -L * 0.42, 1], [F.poupe, 0, hp + 0.1, L * 0.48, 1]];
    for (const [col, x, y, z, k] of liste) { const f = feu(col, k); f.position.set(x, y, z); g.add(f); }
  }
  R.retirerFeux = function (root) { const s = new Set(); root.traverse(q => { if (q.userData && q.userData.feu) s.add(q); }); R.feux = (R.feux || []).filter(f => !s.has(f)); };

  // Relief réel : montagnes, falaises, villages
  // Change de lieu sans recréer la scène (relief réel, ou collines au loin pour l'eau libre)
  // distance à la terre en texture (10 m par niveau) : l'eau s'éclaircit près des côtes
  function texCote(Rl) {
    if (!Rl || !Rl.dist || !R.waterMats) return;
    const n = Rl.nx * Rl.nz, d = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) { const v = Math.min(255, Math.round(Rl.dist[i] / 10)); d[i * 4] = d[i * 4 + 2] = v; d[i * 4 + 1] = Rl.h && Rl.h[i] > 0 ? Math.min(255, Math.round(Rl.h[i] / 2)) : 0; d[i * 4 + 3] = 255; }   // g = altitude de la terre (2 m par niveau) pour le dévent
    if (R.texCoteT) R.texCoteT.dispose();
    const t = new T.DataTexture(d, Rl.nx, Rl.nz, T.RGBAFormat); t.magFilter = T.LinearFilter; t.minFilter = T.LinearFilter; t.needsUpdate = true; R.texCoteT = t;
    for (const m of R.waterMats) { m.uniforms.uCote.value = t; m.uniforms.uCoteP.value.set(Rl.x0, Rl.z0, (Rl.nx - 1) * Rl.pas, (Rl.nz - 1) * Rl.pas); m.uniforms.uCoteOn.value = 1; }
  }
  R.setLieu = function (lieu) {
    lieu = lieu || {};
    if (R.reliefG) {
      R.scene.remove(R.reliefG);
      R.reliefG.traverse(q => { if (q.geometry) q.geometry.dispose(); if (q.material) q.material.dispose(); });
    }
    const g = new T.Group(); R.reliefG = g; R.scene.add(g); R.villesPts = null;
    R.setAmbiance(lieu.ambiance);
    for (const m of R.waterMats || []) m.uniforms.uCoteOn.value = 0;
    if (lieu.large) return;   // au large : aucune terre à l'horizon (js/bord.js)
    if (lieu.relief && ILCA.vent) { const Rl = ILCA.vent.chargerRelief(lieu.relief); construireRelief(g, Rl); texCote(Rl); return; }
    const Pl = R.pal || ILCA.palette();
    [[3400, new T.Color(Pl.vegetation).lerp(new T.Color(Pl.horizon), 0.35), 1.0, 0], [4300, new T.Color(Pl.roche).lerp(new T.Color(Pl.horizon), 0.45), 1.5, 2]].forEach(([Rr, col, hm, off]) => {
      const pos = [], N = 140;
      for (let i = 0; i <= N; i++) {
        const a = (5 + i / N * 170 + off) * D2R;
        const h = hm * (50 + 80 * Math.abs(Math.sin(i * 0.23 + off)) + 60 * Math.abs(Math.sin(i * 0.07 + 1 + off)) + 18 * Math.sin(i * 1.3));
        const rr = Rr + 120 * Math.sin(i * 0.17);
        pos.push(Math.sin(a) * rr, -8, -Math.cos(a) * rr, Math.sin(a) * rr, h, -Math.cos(a) * rr);
      }
      const idx = []; for (let i = 0; i < N; i++) { const b = i * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
      const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
      g.add(new T.Mesh(geo, new T.MeshLambertMaterial({ color: col, side: T.DoubleSide })));
    });
  };
  function construireRelief(scene, RR) {
    if (!RR) return;
    const nx = RR.nx, nz = RR.nz, n = nx * nz, pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    const H = RR.h, c = new T.Color();
    // couleurs du relief : data/palette.js (côte, végétation, roche), en valeurs écran
    const P = R.pal || ILCA.palette(), C = h => new T.Color(h);
    const cCote = C(P.cote), cRoche = C(P.roche), cVeg = C(P.vegetation);
    const cSous = cCote.clone().lerp(C(P.eauProfonde), 0.45), cFalaise = cRoche.clone().lerp(cVeg, 0.4).multiplyScalar(0.85);   // roche en partie couverte (mousse, buissons)
    const cBas = cVeg.clone().lerp(cCote, 0.3), cAlpage = cVeg.clone().lerp(cRoche, 0.25).multiplyScalar(1.1);
    const cPlaine = cVeg.clone().multiplyScalar(1.12), cForet = cVeg.clone().multiplyScalar(0.62);
    for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
      const j = k * nx + i, y = H[j];
      pos[j * 3] = RR.x0 + i * RR.pas; pos[j * 3 + 1] = y; pos[j * 3 + 2] = RR.z0 + k * RR.pas;
      const hx = H[k * nx + Math.min(nx - 1, i + 1)] - H[k * nx + Math.max(0, i - 1)];
      const hz = H[Math.min(nz - 1, k + 1) * nx + i] - H[Math.max(0, k - 1) * nx + i];
      const slope = Math.hypot(hx, hz) / (2 * RR.pas);
      const nse = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; const r = (nse - Math.floor(nse)) * 0.08;
      if (y < 0) c.copy(cSous);
      else if (y < 3) {
        // plage seulement au bord de l'eau ; plus loin, terres basses (prés, marais, zones portuaires)
        let bord = false;
        for (let dk = -2; dk <= 2 && !bord; dk++) for (let di = -2; di <= 2; di++) { const kk = k + dk, ii = i + di; if (kk >= 0 && kk < nz && ii >= 0 && ii < nx && H[kk * nx + ii] < 0) { bord = true; break; } }
        c.copy(bord ? cCote : cBas); c.r += r; c.g += r; c.b += r;
      }
      else if (slope > 0.95) { c.copy(cFalaise); c.r += r; c.g += r; c.b += r; }             // falaises
      else if (y > 1650) { c.copy(cRoche); c.r += r; c.g += r; c.b += r; }                   // crêtes rocheuses
      else if (y > 1350) { c.copy(cAlpage); c.r += r; c.g += r; }                            // alpages
      else if (y < 60 && slope < 0.12) { c.copy(cPlaine); c.r += r; c.g += r; }              // plaine, vergers
      else { c.copy(cForet); c.r += r; c.g += r; }                                           // forêt
      c.convertSRGBToLinear();
      col[j * 3] = c.r; col[j * 3 + 1] = c.g; col[j * 3 + 2] = c.b;
    }
    // OPTIMISATION (v1.25) : le relief était un seul maillage de ~300 000 triangles dessiné en entier à chaque image.
    // Maintenant : les cases entièrement sous l'eau (cachées par la mer) sont sautées, et le reste est découpé en
    // tuiles de TUILE × TUILE cases avec leur propre sphère englobante : seules les tuiles dans le champ sont dessinées.
    const geoN = new T.BufferGeometry();
    geoN.setAttribute("position", new T.BufferAttribute(pos, 3)); geoN.setIndex(new T.BufferAttribute((() => { const t = new Uint32Array((nx - 1) * (nz - 1) * 6); let q = 0; for (let k = 0; k < nz - 1; k++) for (let i = 0; i < nx - 1; i++) { const a = k * nx + i, b = a + nx; t[q++] = a; t[q++] = b; t[q++] = a + 1; t[q++] = a + 1; t[q++] = b; t[q++] = b + 1; } return t; })(), 1));
    geoN.computeVertexNormals();   // normales calculées sur le relief entier (pas de couture entre tuiles)
    const aPos = geoN.attributes.position, aNor = geoN.attributes.normal, aCol = new T.BufferAttribute(col, 3), matT = new T.MeshLambertMaterial({ vertexColors: true });
    const TUILE = 48, prof = -1.5; R.tuilesRelief = [];
    for (let k0 = 0; k0 < nz - 1; k0 += TUILE) for (let i0 = 0; i0 < nx - 1; i0 += TUILE) {
      const t = [], t2 = []; let xa = 1e9, xb = -1e9, ya = 1e9, yb = -1e9, za = 1e9, zb = -1e9;
      // version au pas de 2 cases pour le lointain (4 fois moins de triangles)
      for (let k = k0; k < Math.min(nz - 2, k0 + TUILE); k += 2) for (let i = i0; i < Math.min(nx - 2, i0 + TUILE); i += 2) {
        const a = k * nx + i, b = a + 2 * nx;
        if (Math.max(H[a], H[a + 2], H[b], H[b + 2], H[a + nx + 1]) < prof) continue;
        t2.push(a, b, a + 2, a + 2, b, b + 2);
      }
      for (let k = k0; k < Math.min(nz - 1, k0 + TUILE); k++) for (let i = i0; i < Math.min(nx - 1, i0 + TUILE); i++) {
        const a = k * nx + i, b = a + nx;
        if (Math.max(H[a], H[a + 1], H[b], H[b + 1]) < prof) continue;   // sous l'eau : invisible
        t.push(a, b, a + 1, a + 1, b, b + 1);
        for (const v of [a, a + 1, b, b + 1]) { const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2]; if (x < xa) xa = x; if (x > xb) xb = x; if (y < ya) ya = y; if (y > yb) yb = y; if (z < za) za = z; if (z > zb) zb = z; }
      }
      if (!t.length) continue;
      const g = new T.BufferGeometry();
      g.setAttribute("position", aPos); g.setAttribute("normal", aNor); g.setAttribute("color", aCol);
      g.setIndex(new T.BufferAttribute(new Uint32Array(t), 1));
      const ctr = new T.Vector3((xa + xb) / 2, (ya + yb) / 2, (za + zb) / 2);
      g.boundingSphere = new T.Sphere(ctr, Math.hypot(xb - xa, yb - ya, zb - za) / 2);
      g.boundingBox = new T.Box3(new T.Vector3(xa, ya, za), new T.Vector3(xb, yb, zb));
      const m = new T.Mesh(g, matT); m.frustumCulled = true; m.matrixAutoUpdate = false; scene.add(m);
      R.tuilesRelief.push({ g, i1: g.index, i2: new T.BufferAttribute(new Uint32Array(t2.length ? t2 : t), 1), ctr, r: g.boundingSphere.radius, loin: false });
    }
    // Villages : maisons sur les terrains bas et plats près du rivage
    const maisons = [];
    for (let k = 1; k < nz - 1; k++) for (let i = 1; i < nx - 1; i++) {
      const j = k * nx + i, y = H[j];
      if (y < 2 || y > 70) continue;
      const d = RR.dist ? 0 : 0;
      const hx = H[j + 1] - H[j - 1], hz = H[j + nx] - H[j - nx];
      if (Math.hypot(hx, hz) / (2 * RR.pas) > 0.12) continue;
      let pres = false;
      for (let dk = -8; dk <= 8 && !pres; dk += 2) for (let di = -8; di <= 8; di += 2) { const kk = k + dk, ii = i + di; if (kk >= 0 && kk < nz && ii >= 0 && ii < nx && H[kk * nx + ii] < 0) { pres = true; break; } }
      if (!pres) continue;
      for (let m2 = 0; m2 < 3; m2++) {
        const h1 = Math.sin(i * 91.7 + k * 13.3 + m2 * 7.1) * 9999, h2 = Math.sin(i * 17.1 + k * 57.9 + m2 * 3.3) * 9999;
        const rx = h1 - Math.floor(h1), rz = h2 - Math.floor(h2);
        if (rx < 0.35) maisons.push([RR.x0 + (i + rz - 0.5) * RR.pas, y, RR.z0 + (k + rx - 0.5) * RR.pas, rx, rz]);
      }
    }
    const nM = Math.min(maisons.length, 2500);
    const im = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshLambertMaterial({ color: 0xffffff }), nM);
    const o = new T.Object3D(), cc = new T.Color();
    for (let i = 0; i < nM; i++) {
      const [x, y, z, a, b] = maisons[Math.floor(i * maisons.length / nM)];
      const w = 9 + a * 14, h = 7 + b * 12;
      o.position.set(x, y + h / 2 - 1, z); o.scale.set(w, h, w * (0.7 + b * 0.6)); o.rotation.y = a * 3; o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
      cc.set((R.pal || ILCA.palette()).batiments || "#EADFCB").offsetHSL(0, -0.05 * a, -0.08 * b).convertSRGBToLinear(); im.setColorAt(i, cc);
    }
    scene.add(im);
    // nuit : fenêtres allumées des villages au bord de l'eau (points de taille fixe à l'écran)
    { const NV = (ILCA.nuit && ILCA.nuit.villes) || {}, pts = [];
      for (let i = 0; i < maisons.length; i++) { const [x, y, z, a, b] = maisons[i]; if (Math.hypot(x, z) > (NV.portee || 9000)) continue; const hh = Math.sin(i * 12.9898) * 43758.5453; if (hh - Math.floor(hh) < (NV.part || 0.22)) pts.push(x, y + 3 + b * 6, z); }
      const gv = new T.BufferGeometry(); gv.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
      const pv = new T.Points(gv, new T.PointsMaterial({ color: ((ILCA.nuit && ILCA.nuit.feux) || {}).ville || "#FFC27A", size: NV.pas || 3, sizeAttenuation: false, transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false, fog: false }));
      pv.visible = (R.nuitN || 0) > 0.4; scene.add(pv); R.villesPts = pv; }
  }

  // =================================================================
  // BATEAU
  // =================================================================
  const L = 4.2;
  const demiLarg = s => s < 0.6 ? Math.max(0.012, 0.685 * Math.pow(Math.sin(s / 0.6 * Math.PI / 2), 0.72)) : 0.685 * (1 - 0.2 * ((s - 0.6) / 0.4) ** 2);
  const tirant = s => s < 0.55 ? 0.17 * (1 - ((s - 0.55) / 0.6) ** 2) : 0.17 - 0.07 * ((s - 0.55) / 0.45) ** 2;
  const pont = s => 0.25 + 0.08 * (1 - s) ** 2;
  const zDe = s => -L / 2 + s * L;
  const sDe = z => (z + L / 2) / L;
  const Y1 = new T.Vector3(0, 1, 0);
  function lien(mesh, a, b) {
    const d = new T.Vector3().subVectors(b, a), l = d.length();
    mesh.position.copy(a).addScaledVector(d, 0.5);
    mesh.scale.set(1, Math.max(l, 1e-3), 1);
    if (l > 1e-4) mesh.quaternion.setFromUnitVectors(Y1, d.multiplyScalar(1 / l));
  }
  const unitCyl = (r0, r1, seg) => new T.CylinderGeometry(r0, r1 == null ? r0 : r1, 1, seg || 8);

  // o = { numero, nation, drapeau (couleurs), gilet (couleur), fantome }
  // Fusion des pièces fixes d'un bateau : les maillages frères (même parent) qui partagent la même matière deviennent
  // un seul maillage. Les pièces animées ou modifiées par le code (tout ce qui est rangé dans B ou B.M) ne sont pas touchées.
  // Les petits détails restent à part (userData.detail) pour pouvoir les cacher au loin. Même rendu, moins d'appels de dessin.
  function fusionnerStatiques(B) {
    const garde = new Set();
    // tout ce qui est rangé dans B (jusqu'à 3 niveaux : B.autres = [équipiers], équipier.bras = [segments]) est animé : on n'y touche pas
    const noter = (v, n) => {
      if (!v || typeof v !== "object") return;
      if (v.isObject3D) { garde.add(v); return; }
      if (n > 3 || !(Array.isArray(v) || Object.getPrototypeOf(v) === Object.prototype)) return;
      for (const x of Object.values(v)) noter(x, n + 1);
    };
    for (const v of Object.values(B)) noter(v, 1);
    B.root.updateMatrixWorld(true);
    // matières identiques (souvent recréées pièce par pièce) : même lot ; la matière du gilet (changée plus tard) reste à part
    const uid = x => x ? x.uuid : "", c = x => x ? x.getHex() : "";
    const sigMat = m => m === B.matGilet || m.userData.skin ? m.uuid : [m.type, c(m.color), c(m.emissive), m.roughness, m.metalness, m.clearcoat, m.clearcoatRoughness, uid(m.map), uid(m.normalMap), uid(m.roughnessMap), uid(m.alphaMap),
      m.transparent, m.opacity, m.side, m.flatShading, m.depthWrite, m.vertexColors, m.envMapIntensity, m.polygonOffset, m.alphaTest].join(";");
    const lots = new Map(), ws = new T.Vector3();
    B.root.traverse(q => {
      if (!q.isMesh || q.isInstancedMesh || garde.has(q) || q.children.length || !q.visible || !q.parent || q.userData.base) return;
      const g = q.geometry, m = q.material;
      if (!g || !g.attributes.position || !g.attributes.normal || Array.isArray(m) || m.isShaderMaterial || q.morphTargetInfluences) return;
      if (!g.boundingSphere) g.computeBoundingSphere();
      q.getWorldScale(ws);
      const detail = g.boundingSphere.radius * Math.max(ws.x, ws.y, ws.z) < 0.22;
      const attrs = Object.keys(g.attributes).sort().join(",");
      const cle = q.parent.uuid + "|" + sigMat(m) + "|" + q.castShadow + q.receiveShadow + q.renderOrder + q.frustumCulled + "|" + detail + "|" + attrs;
      if (!lots.has(cle)) lots.set(cle, { parent: q.parent, m, detail, liste: [] });
      lots.get(cle).liste.push(q);
    });
    for (const L of lots.values()) {
      if (L.liste.length < 2) { L.liste[0].userData.detail = L.detail; continue; }
      const noms = Object.keys(L.liste[0].geometry.attributes);
      const parts = L.liste.map(q => {
        q.updateMatrix();
        const g = (q.geometry.index ? q.geometry.toNonIndexed() : q.geometry.clone());
        g.applyMatrix4(q.matrix);
        if (q.matrix.determinant() < 0) {   // miroir : on retourne les triangles pour garder les bonnes faces
          for (const k of noms) { const a = g.attributes[k], n = a.itemSize, arr = a.array; for (let i = 0; i < a.count; i += 3) for (let c = 0; c < n; c++) { const t = arr[(i + 1) * n + c]; arr[(i + 1) * n + c] = arr[(i + 2) * n + c]; arr[(i + 2) * n + c] = t; } }
        }
        return g;
      });
      const fus = new T.BufferGeometry();
      for (const k of noms) {
        const n = parts[0].attributes[k].itemSize, tot = parts.reduce((s, g) => s + g.attributes[k].count, 0), arr = new Float32Array(tot * n);
        let o = 0; for (const g of parts) { arr.set(g.attributes[k].array, o); o += g.attributes[k].array.length; }
        fus.setAttribute(k, new T.BufferAttribute(arr, n));
      }
      fus.computeBoundingSphere();
      const q0 = L.liste[0], mesh = new T.Mesh(fus, L.m);
      mesh.castShadow = q0.castShadow; mesh.receiveShadow = q0.receiveShadow; mesh.renderOrder = q0.renderOrder; mesh.frustumCulled = q0.frustumCulled;
      mesh.userData.detail = L.detail;
      for (const q of L.liste) L.parent.remove(q);   // (géométries parfois partagées : pas de dispose)
      parts.forEach(g => g.dispose());
      L.parent.add(mesh);
    }
  }
  function construireBateau(scene, o) {
    o = o || {};
    const root = new T.Group(); root.rotation.order = "YXZ";
    const B = { root, bobY: 0, pitchS: 0, o };
    // gelcoat blanc verni (vernis = clearcoat : reflet net par-dessus, comme une coque neuve)
    const blanc = new T.MeshPhysicalMaterial({ color: 0xf5f6f3, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 0.9 });
    const antiderap = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, map: texPont() });
    const gris = new T.MeshStandardMaterial({ color: 0xb9c0c2, roughness: 0.75, side: T.BackSide });
    const noirM = new T.MeshStandardMaterial({ color: 0x15191c, roughness: 0.5 });
    const metal = new T.MeshStandardMaterial({ color: 0xd3d8dc, metalness: 0.6, roughness: 0.32 });   // alu anodisé (mât, bôme, stick)
    const chrome = new T.MeshStandardMaterial({ color: 0xe8ecef, metalness: 0.95, roughness: 0.12 });   // inox poli (ferrures)
    const corde = new T.MeshStandardMaterial({ color: 0x2b3a8c, roughness: 0.9 });
    const cordeR = new T.MeshStandardMaterial({ color: 0xc23a2a, roughness: 0.9 });

    // Coque
    const NL = 64, NS = 16, W = 2 * NS + 1, pos = [], idx = [];
    for (let i = 0; i <= NL; i++) {
      const s = i / NL, z = zDe(s), w = demiLarg(s), d = tirant(s), dh = pont(s), ex = 0.6 + 0.12 * s;
      for (let j = 0; j < W; j++) {
        const a = (j / NS - 1) * Math.PI / 2, sa = Math.sin(a), ca = Math.abs(Math.cos(a));
        pos.push(w * Math.sign(sa) * Math.pow(Math.abs(sa), ex), dh - (dh + d) * Math.pow(ca, ex), z);
      }
    }
    for (let i = 0; i < NL; i++) for (let j = 0; j < W - 1; j++) { const a = i * W + j, b = a + W; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const c0 = pos.length / 3; pos.push(0, (pont(1) - tirant(1)) / 2, L / 2);
    for (let j = 0; j < W - 1; j++) idx.push(c0, NL * W + j, NL * W + j + 1);
    const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    const coque = new T.Mesh(geo, blanc); coque.castShadow = true; coque.receiveShadow = true; root.add(coque);
    const mkL = sg => { const pts = []; for (let i = 0; i <= NL; i++) { const s = i / NL; pts.push(new T.Vector3(sg * demiLarg(s) * 1.004, pont(s) - 0.012, zDe(s))); } return new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 80, 0.02, 8, false), listonM); };
    const listonM = new T.MeshStandardMaterial({ color: 0x7c868c, roughness: 0.55 });   // liston gris (bord de pont)
    root.add(mkL(1)); root.add(mkL(-1));

    // Pont avec trou de cockpit
    const NJ = 24, zc0 = -0.22, zc1 = 0.88, pp = [], pi = [], uv = [];
    for (let i = 0; i <= NL; i++) {
      const s = i / NL, w = demiLarg(s) * 0.998, dh = pont(s);
      for (let j = 0; j <= NJ; j++) { const u = j / NJ * 2 - 1; pp.push(u * w, dh + 0.03 * (1 - u * u), zDe(s)); uv.push(u * 0.5 + 0.5, s); }
    }
    for (let i = 0; i < NL; i++) for (let j = 0; j < NJ; j++) {
      const zm = zDe((i + 0.5) / NL), um = ((j + 0.5) / NJ) * 2 - 1;
      if (zm > zc0 && zm < zc1 && Math.abs(um) < 0.36) continue;
      const a = i * (NJ + 1) + j, b = a + NJ + 1; pi.push(a, b, a + 1, a + 1, b, b + 1);
    }
    const pg = new T.BufferGeometry(); pg.setAttribute("position", new T.Float32BufferAttribute(pp, 3)); pg.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); pg.setIndex(pi); pg.computeVertexNormals();
    const deck = new T.Mesh(pg, antiderap); deck.receiveShadow = true; deck.castShadow = true; root.add(deck);
    const zcm = (zc0 + zc1) / 2, dhc = pont(sDe(zcm)) + 0.03;
    const wellW = demiLarg(sDe(zcm)) * 0.667, wellL = zc1 - zc0 - 0.06;
    const well = new T.Mesh(new T.BoxGeometry(wellW, 0.26, wellL), gris);
    well.position.set(0, dhc - 0.13, zcm); well.receiveShadow = true; root.add(well);
    B.yFond = dhc - 0.25;
    // fond du cockpit plus foncé, bord du puits, sangle de rappel rembourrée qui fait un arc, vide-vite
    const fondC = new T.Mesh(new T.PlaneGeometry(wellW * 0.98, wellL * 0.98), new T.MeshStandardMaterial({ color: 0x9aa2a5, roughness: 0.8 }));
    fondC.rotation.x = -Math.PI / 2; fondC.position.set(0, B.yFond + 0.012, zcm); fondC.receiveShadow = true; root.add(fondC);
    const sangleM = new T.MeshStandardMaterial({ color: 0x1f3f8f, roughness: 0.85 }), padM = new T.MeshStandardMaterial({ color: 0x23272b, roughness: 0.7 });
    const zs0 = zc0 + 0.05, zs1 = zc1 - 0.06;
    const sangle = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(0, B.yFond + 0.03, zs0), new T.Vector3(0, B.yFond + 0.14, zs0 + 0.25), new T.Vector3(0, B.yFond + 0.13, zs1 - 0.3), new T.Vector3(0, B.yFond + 0.03, zs1)]), 24, 0.022, 6, false), sangleM);
    sangle.scale.x = 2.2; root.add(sangle);
    const pad = new T.Mesh(new T.BoxGeometry(0.11, 0.035, 0.42), padM); pad.position.set(0, B.yFond + 0.155, (zs0 + zs1) / 2 - 0.05); pad.castShadow = true; root.add(pad);
    for (const zz of [zs0, zs1]) { const at = new T.Mesh(new T.BoxGeometry(0.08, 0.02, 0.05), chrome); at.position.set(0, B.yFond + 0.025, zz); root.add(at); }
    const videVite = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 0.012, 16), noirM); videVite.scale.z = 1.8; videVite.position.set(0, B.yFond + 0.016, zc1 - 0.1); root.add(videVite);

    // Dérive (sort du pont quand on la relève)
    const zDer = -0.48;
    const derive = new T.Mesh(new T.BoxGeometry(0.035, 1.2, 0.32), new T.MeshStandardMaterial({ color: 0xf0f0ea, roughness: 0.4 }));
    derive.castShadow = true; derive.position.z = zDer; root.add(derive);
    { const poi = new T.Mesh(new T.BoxGeometry(0.05, 0.05, 0.3), noirM); poi.position.set(0, 0.6, 0); derive.add(poi);   // tête de dérive noire (butée)
      const bout = new T.Mesh(new T.TorusGeometry(0.035, 0.006, 6, 14), cordeR); bout.position.set(0, 0.6, 0.17); bout.rotation.y = Math.PI / 2; derive.add(bout); }
    { const joint = new T.Mesh(new T.BoxGeometry(0.075, 0.01, 0.37), noirM); joint.position.set(0, pont(sDe(zDer)) + 0.032, zDer); root.add(joint); }
    B.derive = derive; B.yDerTop0 = pont(sDe(zDer)) + 0.06;

    const zMat = zDe(0.27), yPont = pont(0.27) + 0.03;
    B.zMat = zMat; B.yPont = yPont;
    const yBome = yPont + 0.72, hTot = 5.95;
    const matBas = new T.Mesh(new T.CylinderGeometry(0.03, 0.032, 2.6, 14), metal);
    matBas.position.set(0, yPont + 1.3, zMat); matBas.castShadow = true; root.add(matBas);
    const matHaut = new T.Mesh(new T.CylinderGeometry(0.02, 0.029, hTot - 2.6, 12), metal);
    matHaut.position.set(0, yPont + 2.6 + (hTot - 2.6) / 2, zMat); matHaut.castShadow = true; root.add(matHaut);
    { const pied = new T.Mesh(new T.CylinderGeometry(0.048, 0.055, 0.06, 18), noirM); pied.position.set(0, yPont + 0.02, zMat); root.add(pied);   // collier de pied de mât
      const racc = new T.Mesh(new T.CylinderGeometry(0.034, 0.034, 0.05, 14), noirM); racc.position.set(0, yPont + 2.6, zMat); root.add(racc);   // raccord des deux tubes
      const tete = new T.Mesh(new T.CylinderGeometry(0.024, 0.022, 0.07, 12), noirM); tete.position.set(0, yPont + hTot + 0.02, zMat); root.add(tete);
      const vit = new T.Mesh(new T.BoxGeometry(0.07, 0.07, 0.09), noirM); vit.position.set(0, yBome, zMat + 0.045); root.add(vit); }   // vit-de-mulet
    const bomeG = new T.Group(); bomeG.position.set(0, yBome, zMat); bomeG.rotation.order = "YXZ";
    const bome = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 2.75, 10), metal);
    bome.rotation.x = Math.PI / 2; bome.position.z = 1.375; bome.castShadow = true; bomeG.add(bome);
    { const emb = new T.Mesh(new T.CylinderGeometry(0.033, 0.033, 0.06, 10), noirM); emb.rotation.x = Math.PI / 2; emb.position.z = 2.73; bomeG.add(emb); }   // embout de bôme
    root.add(bomeG); B.bomeG = bomeG; B.yBome = yBome;
    B.ecoute1 = new T.Mesh(unitCyl(0.006), corde); root.add(B.ecoute1);
    B.ecoute2 = new T.Mesh(unitCyl(0.006), corde); root.add(B.ecoute2);
    // Bouts de réglage, poulies et taquets (comme sur un vrai ILCA)
    const cordeV = new T.MeshStandardMaterial({ color: 0x2f9d58, roughness: 0.9 });   // bordure
    const cordeG = new T.MeshStandardMaterial({ color: 0xd9d9d2, roughness: 0.9 });   // hale-bas
    const poulieM = new T.MeshStandardMaterial({ color: 0x111316, roughness: 0.4 });
    const pou = (r) => { const m = new T.Mesh(new T.CylinderGeometry(r, r, r * 0.8, 12), poulieM); m.rotation.z = Math.PI / 2; return m; };
    const tube = (pts, r, mat) => new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), Math.max(8, pts.length * 6), r, 5, false), mat);
    const yD = z => pont(sDe(z)) + 0.034;
    // hale-bas : palan à deux brins + poulies haut et bas
    B.halebas = new T.Mesh(unitCyl(0.006), cordeG); root.add(B.halebas);
    B.halebas2 = new T.Mesh(unitCyl(0.006), cordeG); root.add(B.halebas2);
    B.hbHaut = pou(0.03); root.add(B.hbHaut); B.hbBas = pou(0.032); root.add(B.hbBas);
    B.cunnL = new T.Mesh(unitCyl(0.004), cordeR); root.add(B.cunnL);
    B.cunnL2 = new T.Mesh(unitCyl(0.004), cordeR); root.add(B.cunnL2);
    // sur la bôme : bordure le long du dessus, écoute entre les deux poulies du dessous
    const surBome = (z0, z1, y, r, mat) => { const m = new T.Mesh(new T.CylinderGeometry(r, r, z1 - z0, 6), mat); m.rotation.x = Math.PI / 2; m.position.set(0, y, (z0 + z1) / 2); bomeG.add(m); return m; };
    surBome(0.06, 2.62, 0.038, 0.006, cordeV);
    surBome(1.55, 2.62, -0.058, 0.005, corde);
    const pB1 = pou(0.032); pB1.position.set(0, -0.055, 2.62); bomeG.add(pB1);
    const pB2 = pou(0.032); pB2.position.set(0, -0.055, 1.55); bomeG.add(pB2);
    const pClew = new T.Mesh(new T.BoxGeometry(0.03, 0.03, 0.08), poulieM); pClew.position.set(0, 0.038, 2.6); bomeG.add(pClew);
    const pVg = pou(0.024); pVg.position.set(0, 0.045, 0.06); bomeG.add(pVg);
    const pTr = pou(0.03); pTr.position.copy(new T.Vector3(0, pont(1) + 0.16, L / 2 - 0.08)); root.add(pTr);
    // renvois au pied de mât, puis vers les taquets devant le cockpit
    const zPied = zMat + 0.07, zTaq = -0.36;
    const leads = [[0.035, cordeR, 0.14], [-0.035, cordeV, -0.14], [0.0, cordeG, 0.2]];
    for (const [x0, mat, xt] of leads) {
      const pr = pou(0.022); pr.position.set(x0, yD(zPied) + 0.01, zPied); root.add(pr);
      root.add(tube([new T.Vector3(x0, yD(zPied) + 0.01, zPied), new T.Vector3(x0 * 1.6 + xt * 0.3, yD(-0.62), -0.62), new T.Vector3(xt, yD(zTaq) + 0.01, zTaq)], 0.006, mat));
      const tq = new T.Mesh(new T.BoxGeometry(0.035, 0.022, 0.07), poulieM); tq.position.set(xt, yD(zTaq) + 0.005, zTaq); root.add(tq);
      // queue du bout qui pend dans le cockpit
      const sx = Math.sign(xt) || 1;
      root.add(tube([new T.Vector3(xt, yD(zTaq) + 0.012, zTaq + 0.04), new T.Vector3(xt * 1.05, yD(zTaq) - 0.02, zTaq + 0.16),
        new T.Vector3(xt * 0.9 + sx * 0.03, yD(-0.2) - 0.18, -0.12), new T.Vector3(xt * 0.6 + sx * 0.06, yD(-0.1) - 0.24, 0.02 + Math.abs(xt) * 0.4)], 0.006, mat));
    }
    // pied de mât : renvoi du cunningham et de la bordure le long du mât
    B.pieds = { c: new T.Vector3(0.035, yD(zPied) + 0.01, zPied), b: new T.Vector3(-0.035, yD(zPied) + 0.01, zPied), h: new T.Vector3(0, yD(zPied) + 0.01, zPied) };
    B.bordM = new T.Mesh(unitCyl(0.006), cordeV); root.add(B.bordM);
    const poulie = new T.Mesh(new T.SphereGeometry(0.035, 10, 8), noirM); poulie.position.set(0, B.yFond + 0.08, -0.12); root.add(poulie);
    B.pRatchet = poulie.position.clone();
    B.pTraveller = new T.Vector3(0, pont(1) + 0.16, L / 2 - 0.08);
    for (const sx of [-0.42, 0.42]) { const tv = new T.Mesh(unitCyl(0.006), corde); lien(tv, new T.Vector3(sx, pont(1) + 0.02, L / 2 - 0.05), B.pTraveller); root.add(tv); }

    // étrave : anneau inox ; tableau arrière : ferrures du safran, bouchon de vidange, filoirs de la barre d'écoute
    { const an = new T.Mesh(new T.TorusGeometry(0.022, 0.006, 8, 16), chrome); an.position.set(0, pont(0) - 0.03, -L / 2 + 0.035); an.rotation.y = Math.PI / 2; root.add(an);
      for (const yy of [pont(1) - 0.04, pont(1) - 0.16]) { const fe = new T.Mesh(new T.BoxGeometry(0.05, 0.03, 0.03), chrome); fe.position.set(0, yy, L / 2 + 0.012); root.add(fe); }
      const bou = new T.Mesh(new T.CylinderGeometry(0.018, 0.018, 0.012, 12), noirM); bou.rotation.x = Math.PI / 2; bou.position.set(0.18, pont(1) - 0.08, L / 2 - 0.002); root.add(bou);
      for (const sx of [-0.42, 0.42]) { const fi = new T.Mesh(new T.BoxGeometry(0.04, 0.022, 0.05), noirM); fi.position.set(sx, pont(1) + 0.03, L / 2 - 0.06); root.add(fi); } }
    // Voile
    const NU = 14, NV = 22;
    const sg = new T.BufferGeometry();
    const sp = new Float32Array((NU + 1) * (NV + 1) * 3), suv = [], si = [];
    for (let v = 0; v <= NV; v++) for (let u = 0; u <= NU; u++) suv.push(u / NU, v / NV);
    for (let v = 0; v < NV; v++) for (let u = 0; u < NU; u++) { const a = v * (NU + 1) + u, b = a + NU + 1; si.push(a, a + 1, b, a + 1, b + 1, b); }
    sg.setAttribute("position", new T.BufferAttribute(sp, 3)); sg.setAttribute("uv", new T.Float32BufferAttribute(suv, 2)); sg.setIndex(si);
    const voile = new T.Mesh(sg, new T.MeshStandardMaterial({ color: 0xffffff, map: texVoile(o), roughness: 0.8, side: T.DoubleSide, transparent: true, emissive: 0x222222 }));
    // la voile se déforme à chaque image : sphère englobante fixe et large (mât + bôme) au lieu de la dessiner toujours (optimisation v1.25)
    sg.boundingSphere = new T.Sphere(new T.Vector3(0, 3.5, 1.2), 6.5); voile.frustumCulled = true; voile.castShadow = true; voile.receiveShadow = true;
    root.add(voile);
    Object.assign(B, { voile, sg, sp, NU, NV, luff: 5.05 });
    B.penons = [0xd62b2b, 0x1f9d4c].map(c => {
      const g = new T.PlaneGeometry(0.22, 0.03); g.translate(0.11, 0, 0);
      const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: c, side: T.DoubleSide })); m.matrixAutoUpdate = false; root.add(m); return m;
    });
    // Girouette de mât (type "solitaire") : collier sur le mât, bras vers l'avant, palette rouge
    const rouge = new T.MeshStandardMaterial({ color: 0xe8432c, roughness: 0.5, side: T.DoubleSide });
    const inox = new T.MeshStandardMaterial({ color: 0xb9c0c6, metalness: 0.8, roughness: 0.3 });
    const yGir = yPont + 1.05;
    const coll = new T.Mesh(new T.CylinderGeometry(0.045, 0.045, 0.06, 14), noirM); coll.position.set(0, yGir, zMat); root.add(coll);
    const bras = new T.Mesh(new T.CylinderGeometry(0.005, 0.005, 0.55, 6), inox);
    bras.rotation.x = Math.PI / 2 - 0.1; bras.position.set(0, yGir + 0.025, zMat - 0.3); root.add(bras);
    const coude = new T.Mesh(new T.CylinderGeometry(0.005, 0.005, 0.1, 6), inox); coude.position.set(0, yGir + 0.1, zMat - 0.57); root.add(coude);
    const gir = new T.Group(); gir.position.set(0, yGir + 0.17, zMat - 0.57);
    const pivot = new T.Mesh(new T.ConeGeometry(0.008, 0.05, 6), rouge); pivot.position.y = -0.02; gir.add(pivot);
    const fl = new T.Mesh(new T.CylinderGeometry(0.006, 0.006, 0.42, 6), rouge); fl.rotation.x = Math.PI / 2; fl.position.z = 0.04; gir.add(fl);
    const ail = new T.Mesh(new T.PlaneGeometry(0.07, 0.11), rouge); ail.rotation.y = Math.PI / 2; ail.position.set(0, 0.03, 0.22); gir.add(ail);
    gir.traverse(o => { if (o.isMesh) o.castShadow = true; });
    root.add(gir); B.gir = gir;
    // Safran et stick
    const saf = new T.Group(); saf.position.set(0, pont(1) + 0.08, L / 2 + 0.03);
    // tête de safran en alu avec joues noires, safran profilé (bord d'attaque arrondi, bas arrondi), stick alu à poignée noire
    saf.add(new T.Mesh(new T.BoxGeometry(0.07, 0.17, 0.16), metal));
    for (const sx of [-0.037, 0.037]) { const jo = new T.Mesh(new T.BoxGeometry(0.006, 0.13, 0.13), noirM); jo.position.set(sx, -0.01, 0.01); saf.add(jo); }
    const lame = new T.Mesh(profilSafran(), new T.MeshStandardMaterial({ color: 0xf2f2ec, roughness: 0.35 }));
    lame.position.set(0, -0.08, 0.02); lame.castShadow = true; saf.add(lame);
    const stick = new T.Mesh(new T.CylinderGeometry(0.016, 0.018, 1.0, 10), metal);
    stick.rotation.x = Math.PI / 2; stick.position.set(0, 0.04, -0.5); stick.castShadow = true; saf.add(stick);
    const grip = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 0.3, 10), noirM); grip.rotation.x = Math.PI / 2; grip.position.set(0, 0.04, -0.82); saf.add(grip);
    const cardan = new T.Mesh(new T.SphereGeometry(0.022, 10, 8), noirM); cardan.position.set(0, 0.05, -0.99); saf.add(cardan);
    root.add(saf); B.saf = saf;
    B.ext = new T.Mesh(unitCyl(0.011), noirM); B.ext.castShadow = true; root.add(B.ext);

    ILCA.details.ilca(B, root, o, { L, w: demiLarg, d: tirant, h: pont, ex: s => 0.6 + 0.12 * s });   // déco de coque et accastillage

    // Marin articulé (js/details.js) : combinaison, gilet cousu et dossard, casquette, lunettes, gants, bottillons
    const XE = matieresEquipier(Object.assign({}, o, { coiffe: "casquette" })), M = {}, gE = (nom, v) => ILCA.details.geo(nom, !o.leger, v);
    M.torse = new T.Group(); root.add(M.torse); busteEquipier(M.torse, XE, { coiffe: "casquette", leger: o.leger, rang: o.id || 0 });
    const pcE = (nom, mat, v) => { const m = new T.Mesh(gE(nom, v), mat); m.castShadow = true; root.add(m); return m; };
    M.cuisseG = pcE("cuisse", XE.pant); M.cuisseD = pcE("cuisse", XE.pant); M.tibiaG = pcE("tibia", XE.jambe); M.tibiaD = pcE("tibia", XE.jambe);
    M.genouG = pcE("genou", XE.pant); M.genouD = pcE("genou", XE.pant); M.piedG = pcE("botte", XE.det); M.piedD = pcE("botte", XE.det);
    M.brasAv = pcE("bras", XE.neo); M.avbrAv = pcE("avbras", XE.neo); M.brasAr = pcE("bras", XE.neo); M.avbrAr = pcE("avbras", XE.neo);
    M.coudeAv = pcE("coude", XE.neo); M.coudeAr = pcE("coude", XE.neo); M.mainAv = pcE("main", XE.det, 0); M.mainAr = pcE("main", XE.det, 1);
    // bout de réglage que le marin tire (cunningham, hale-bas, bordure) pendant l'animation
    B.tire = new T.Mesh(unitCyl(0.005), cordeR); B.tire.visible = false; root.add(B.tire);
    B.M = M; rangerMatieres(B, XE);
    B.matCoque = blanc; B.matListon = listonM; B.matPont = antiderap;   // skins (data/skins.js)
    for (const m of [blanc, listonM, antiderap]) m.userData.skin = true;
    fusionnerStatiques(B);   // optimisation : pièces fixes de même matière fusionnées (beaucoup moins d'appels de dessin)
    if (o.fantome) root.traverse(q => {
      if (!q.isMesh) return;
      q.material = q.material.clone(); q.material.transparent = true; q.material.opacity = 0.32; q.material.depthWrite = false;
      q.castShadow = false; q.receiveShadow = false;
    });
    scene.add(root);
    return B;
  }

  // =================================================================
  // iQFOIL (Charles) : planche 2,20 m, foil (mât 95 cm, aile avant, stabilisateur), gréement 9 m² (mât, wishbone),
  // véliplanchiste debout, pieds dans les straps, accroché au harnais. Même interface que construireBateau
  // (root, bobY, pitchS, o, voile, matGilet, M.torse) pour la caméra, le profil et la flotte.
  // =================================================================
  function texVoilePlanche(o) {
    o = o || {};
    const CP = ILCA.couleursPlanche, W = 512, H = 1024, [c, x] = ILCA.details.toile(o);
    ILCA.details.grandVoile(x, "iQFoil", o); x.fillStyle = CP.voileBande; x.fillRect(0, 0, 26, H);
    x.save(); x.translate(W * 0.55, H * 0.3); x.scale(1, 0.7); x.font = "bold 90px system-ui,Arial,sans-serif"; x.textAlign = "center";
    x.fillStyle = CP.voileLogo; x.fillText("iQ", -60, 0); x.fillStyle = CP.voileBande; x.fillText("FOIL", 80, 0); x.restore();
    const nat = String(o.nation || "FRA").slice(0, 3).toUpperCase(), num = String(o.numero || "206").slice(0, 6);
    x.fillStyle = CP.voileBande; x.font = "bold 84px system-ui,Arial,sans-serif"; x.textAlign = "center";
    x.save(); x.scale(1, 0.7); x.fillText(nat + " " + num, W * 0.52, H * 0.48 / 0.7); x.restore();
    const dr = o.drapeau || ["#1f4fbf", "#ffffff", "#e0242c"], hz = o.drapeauHoriz;
    dr.forEach((cc, i) => { x.fillStyle = cc; if (hz) x.fillRect(W * 0.38, H * 0.52 + i * 40 / dr.length, 130, 40 / dr.length + 0.5); else x.fillRect(W * 0.38 + i * 130 / dr.length, H * 0.52, 130 / dr.length + 0.5, 40); });
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t;
  }
  function construirePlanche(scene, o) {
    o = o || {};
    const CP = ILCA.couleursPlanche;
    const root = new T.Group(); root.rotation.order = "YXZ";
    const B = { root, bobY: 0, pitchS: 0, o, planche: true, rollW: 0 };
    const pl = new T.Group(); root.add(pl); B.pl = pl;   // la planche monte sur son foil (pl.position.y)
    const blanc = new T.MeshPhysicalMaterial({ color: CP.coque, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.15 }); blanc.userData.skin = true;
    const padM = new T.MeshStandardMaterial({ color: CP.pad, roughness: 0.85 });
    const carb = new T.MeshStandardMaterial({ color: CP.foil, roughness: 0.35, metalness: 0.2 });
    const matM = new T.MeshStandardMaterial({ color: CP.mat, roughness: 0.4 });
    const wishM = new T.MeshStandardMaterial({ color: CP.wish, roughness: 0.6 });
    // coque : plan arrondi devant, tableau large et carré (iQFoil 95 : 2,20 × 0,95), épaisseur 14 cm
    const Lp = 2.2, half = Lp / 2, NL = 28, larg = s => 0.475 * Math.pow(Math.sin(Math.min(1, s * 1.35 + 0.02) * Math.PI / 2), 0.55);
    const sh = new T.Shape();
    for (let i = 0; i <= NL; i++) { const s = i / NL, z = -half + s * Lp; i ? sh.lineTo(larg(s), z) : sh.moveTo(larg(s), z); }
    for (let i = NL; i >= 0; i--) { const s = i / NL; sh.lineTo(-larg(s), -half + s * Lp); }
    const gc = new T.ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.03, bevelSegments: 3, curveSegments: 4 });
    gc.rotateX(Math.PI / 2); gc.translate(0, 0.125, 0);   // dessus du pont à y ≈ 0,15
    const coque = new T.Mesh(gc, blanc); coque.castShadow = true; coque.receiveShadow = true; pl.add(coque);
    // pad de pont (EVA) sur l'arrière, straps
    const pad = new T.Mesh(new T.BoxGeometry(0.78, 0.012, 1.25), padM); pad.position.set(0, 0.156, 0.4); pad.receiveShadow = true; pl.add(pad); B.matListon = padM; padM.userData.skin = true;   // skin « liston » = pad de pont
    const sangleM = new T.MeshStandardMaterial({ color: CP.sangle, roughness: 0.8 });
    for (const [sx, z] of [[-0.24, 0.18], [0.24, 0.18], [-0.27, 0.78], [0.27, 0.78], [0, 0.62]]) {
      const st = new T.Mesh(new T.TorusGeometry(0.075, 0.018, 6, 12, Math.PI), sangleM); st.position.set(sx, 0.16, z); st.rotation.y = Math.PI / 2; pl.add(st);
    }
    // foil : mât sous la planche, fuselage, aile avant, stabilisateur
    const zF = 0.55, hM = (ILCA.iqfoil && ILCA.iqfoil.mat) || 1.15;   // mât rallongé (Charles) : l'aile garde de la marge sous les vagues
    const mf = new T.Mesh(new T.BoxGeometry(0.018, hM, 0.13), carb); mf.position.set(0, 0.03 - hM / 2, zF); mf.castShadow = true; pl.add(mf);
    const fus = new T.Mesh(new T.CylinderGeometry(0.022, 0.016, 1.05, 8), carb); fus.rotation.x = Math.PI / 2; fus.position.set(0, 0.03 - hM, zF - 0.15); pl.add(fus);
    const aileG = new T.Shape(); aileG.moveTo(-0.42, 0); aileG.quadraticCurveTo(-0.2, -0.14, 0, -0.16); aileG.quadraticCurveTo(0.2, -0.14, 0.42, 0); aileG.quadraticCurveTo(0, 0.04, -0.42, 0);
    const aile = new T.Mesh(new T.ExtrudeGeometry(aileG, { depth: 0.014, bevelEnabled: false }), carb); aile.rotation.x = -Math.PI / 2; aile.position.set(0, 0.03 - hM, zF - 0.6); pl.add(aile);
    const stab = new T.Mesh(new T.ExtrudeGeometry(aileG, { depth: 0.01, bevelEnabled: false }), carb); stab.scale.set(0.5, 0.55, 1); stab.rotation.x = -Math.PI / 2; stab.position.set(0, 0.03 - hM, zF + 0.4); pl.add(stab);
    B.foil = [mf, fus, aile, stab];
    // gréement : pied de mât sur le rail (pivot), inclinaison (gLean) puis rotation autour du mât (gRot)
    const zPied = -0.12, gLean = new T.Group(); gLean.position.set(0, 0.17, zPied); gLean.rotation.order = "ZXY"; pl.add(gLean);
    const gRot = new T.Group(); gLean.add(gRot); B.gLean = gLean; B.gRot = gRot;
    const yW = 1.42, Lw = 2.05, hMat = 4.9;
    const mat = new T.Mesh(new T.CylinderGeometry(0.016, 0.026, hMat, 10), matM); mat.position.y = hMat / 2; mat.castShadow = true; gRot.add(mat);
    const rallonge = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 0.18, 10), wishM); rallonge.position.y = 0.06; gRot.add(rallonge);
    const wishC = sg => new T.CatmullRomCurve3([new T.Vector3(0, yW, -0.04), new T.Vector3(sg * 0.2, yW, 0.35), new T.Vector3(sg * 0.24, yW - 0.02, 1.0), new T.Vector3(sg * 0.14, yW - 0.04, 1.7), new T.Vector3(0, yW - 0.05, Lw)]);
    for (const sg of [-1, 1]) { const w = new T.Mesh(new T.TubeGeometry(wishC(sg), 24, 0.017, 6, false), wishM); w.castShadow = true; gRot.add(w); }
    B.yW = yW; B.Lw = Lw; B.hMat = hMat;
    // détails : tendon (cardan) au pied de mât, tire-veille, poignées du wishbone, protège-nez, boîtier de foil, poulies de bordure
    const noirP = new T.MeshStandardMaterial({ color: 0x15191c, roughness: 0.6 });
    const tend = new T.Mesh(new T.CylinderGeometry(0.035, 0.04, 0.07, 10), noirP); tend.position.set(0, 0.0, 0); gRot.add(tend);
    const tv = new T.Mesh(unitCyl(0.006), new T.MeshStandardMaterial({ color: 0xe9e3d0, roughness: 0.9 })); lien(tv, new T.Vector3(0, yW - 0.05, 0.03), new T.Vector3(0, 0.12, 0.05)); gRot.add(tv);
    for (const sg of [-1, 1]) { const gr = new T.Mesh(new T.CylinderGeometry(0.021, 0.021, 0.5, 8), noirP); gr.rotation.x = Math.PI / 2 - sg * 0.12; gr.position.set(sg * 0.22, yW - 0.005, 0.55); gRot.add(gr); }
    const pb = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 0.04, 8), noirP); pb.rotation.z = Math.PI / 2; pb.position.set(0, yW - 0.05, Lw - 0.02); gRot.add(pb);
    const nez = new T.Mesh(new T.SphereGeometry(0.12, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), padM); nez.scale.set(1, 0.4, 0.8); nez.position.set(0, 0.13, -half + 0.08); pl.add(nez);
    const bf = new T.Mesh(new T.BoxGeometry(0.07, 0.012, 0.24), noirP); bf.position.set(0, 0.157, zF); pl.add(bf);
    const rail = new T.Mesh(new T.BoxGeometry(0.05, 0.012, 0.4), noirP); rail.position.set(0, 0.157, zPied); pl.add(rail);
    // voile : guindant sur le mât, point d'amure en bas, point d'écoute au bout du wishbone, têtière en haut
    const NU = 10, NV = 18, sg = new T.BufferGeometry(), sp = new Float32Array((NU + 1) * (NV + 1) * 3), suv = [], si = [];
    for (let v = 0; v <= NV; v++) for (let u = 0; u <= NU; u++) suv.push(u / NU, v / NV);
    for (let v = 0; v < NV; v++) for (let u = 0; u < NU; u++) { const a = v * (NU + 1) + u, b = a + NU + 1; si.push(a, a + 1, b, a + 1, b + 1, b); }
    sg.setAttribute("position", new T.BufferAttribute(sp, 3)); sg.setAttribute("uv", new T.Float32BufferAttribute(suv, 2)); sg.setIndex(si);
    sg.boundingSphere = new T.Sphere(new T.Vector3(0, 2.4, 0.8), 3.4);
    const voile = new T.Mesh(sg, new T.MeshStandardMaterial({ color: 0xffffff, map: texVoilePlanche(o), roughness: 0.6, side: T.DoubleSide, transparent: true, opacity: 0.96, emissive: 0x1a1a1a }));
    voile.castShadow = true; gRot.add(voile);
    Object.assign(B, { voile, sg, sp, NU, NV });
    ILCA.details.planche(B, pl, o, { L: Lp, larg, y: 0.15, pad: [0.39, -0.22, 1.02], zFoil: zF, nom: "iQFOiL" });
    riderFoil(B, pl, Object.assign({}, o, { coiffe: "casque", equip: "harnais" }));
    if (o.fantome) root.traverse(q => {
      if (!q.isMesh) return;
      q.material = q.material.clone(); q.material.transparent = true; q.material.opacity = 0.32; q.material.depthWrite = false; q.castShadow = false; q.receiveShadow = false;
    });
    scene.add(root);
    B.matCoque = blanc;
    return B;
  }
  // véliplanchiste / kitefoileur : torse (gilet, tête, casque) + membres posés à chaque image
  // Équipier détaillé (js/details.js) : corps lofé, gilet cousu, dossard, visage, casque ou casquette, gants, bottillons.
  // o.rang : numéro dans l'équipage (visage) ; o.coiffe : "casque" ou "casquette" ; o.equip : "harnais", "radio" ou rien ; o.leger : modèle simple (autres bateaux)
  function matieresEquipier(o, part) {
    const DC = ILCA.couleursDetails, lin = ILCA.details.lin, m = (c, r, x) => new T.MeshStandardMaterial(Object.assign({ color: lin(c), roughness: r, vertexColors: true }, x || {}));
    const q = part || {}, X = {
      neo: q.matNeo || m(DC.neoprene, 0.6), pant: q.matPant || m(DC.pantalon, 0.7), jambe: q.matJambe || m(DC.jambes, 0.6),
      casq: q.matCasq || m(o.coiffe === "casquette" ? DC.casquette : DC.casque, o.coiffe === "casquette" ? 0.75 : 0.32), lun: q.matLun || m(DC.lunettes, 0.12, { metalness: 0.5 }),
      det: q.matDet || ILCA.details.matiere(), detG: q.matDetG || ILCA.details.matiere({ roughness: 0.5 }), gilet: m(o.gilet || "#1D58B0", 0.7),
      doss: q.matDoss || new T.MeshStandardMaterial({ map: ILCA.details.texDossard(o.nation, o.numero), roughness: 0.75 })
    };
    for (const k of ["neo", "pant", "jambe", "casq", "lun", "det", "detG", "doss"]) X[k].userData.skin = true;
    return X;
  }
  function rangerMatieres(B, X) { B.matNeo = X.neo; B.matPant = X.pant; B.matJambe = X.jambe; B.matCasq = X.casq; B.matLun = X.lun; B.matDet = X.det; B.matDetG = X.detG; B.matDoss = X.doss; B.matGilet = X.gilet; }
  // buste complet dans le groupe « torse » (mêmes repères pour l'ILCA et les autres)
  function busteEquipier(torse, X, o) {
    const g = (nom, v) => ILCA.details.geo(nom, !o.leger, v), add = (geo, mat) => { const m = new T.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = !o.leger; torse.add(m); return m; };
    add(g("pant"), X.pant); add(g("buste"), X.neo); add(g("gilet"), X.gilet); add(g("giletDet"), X.detG); add(ILCA.details.geoDossard(), X.doss);
    add(g("tete", o.rang || 0), X.det); add(g(o.coiffe === "casquette" ? "casquette" : "casque"), X.casq); add(g("lunettes"), X.lun);
    if (o.equip === "harnais") add(g("harnais"), X.det); if (o.equip === "radio") add(g("radio"), X.detG);
  }
  function riderFoil(B, pl, o, part) {   // part : matières partagées (tout l'équipage porte la tenue et le skin du joueur)
    const CP = ILCA.couleursPlanche, X = matieresEquipier(o, part), g = (nom, v) => ILCA.details.geo(nom, !o.leger, v);
    const M = {}; M.torse = new T.Group(); M.torse.rotation.order = "YXZ"; pl.add(M.torse);
    busteEquipier(M.torse, X, o);
    const pc = (nom, mat, v) => [0, 1].map(() => { const m = new T.Mesh(g(nom, v), mat); m.castShadow = true; pl.add(m); return m; });
    M.cuisse = pc("cuisse", X.jambe); M.tibia = pc("tibia", X.jambe); M.genou = pc("genou", X.jambe); M.pied = pc("botte", X.det);
    M.bras = pc("bras", X.neo); M.avbr = pc("avbras", X.neo); M.coude = pc("coude", X.neo); M.main = pc("main", X.det, o.rang || 0);
    M.bouts = [0, 1].map(() => { const m = new T.Mesh(unitCyl(0.006), new T.MeshStandardMaterial({ color: CP.harnais, roughness: 0.9 })); pl.add(m); return m; });
    B.M = M; rangerMatieres(B, X);
  }
  // genou / coude : deux segments de longueurs l1, l2 entre a et b, plié vers « pole »
  function plier(a, b, l1, l2, pole, out) {
    const d = tmpV[10].subVectors(b, a), L = Math.min(d.length(), l1 + l2 - 1e-3), dn = d.clone().normalize();
    const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    const p = tmpV[11].copy(pole).addScaledVector(dn, -pole.dot(dn)).normalize();
    return out.copy(a).addScaledVector(dn, x).addScaledVector(p, h);
  }
  // pose du marin debout (planche, kite) : bassin, inclinaison, orientation, pieds et mains visés (repère de la planche)
  // L'ÉQUIPAGE TRAVAILLE (v1.92, Charles) : on le voit border (tractions main sur main), choquer (il file), hisser le spi, traverser le bateau.
  // travail : ce qu'il fait maintenant. Ordre du joueur (js/manoeuvres.js : s.geste), sinon lu sur l'allure (bots, joueurs en ligne) :
  // l'allure se ferme = il borde, elle s'ouvre = il choque. a = intensité 0..1, sens 1 borde / -1 choque, ph = phase du geste.
  function travail(B, s, dt) {
    const W = B.trav || (B.trav = { a: 0, sens: 1, ph: 0, allure: null, tv: 0 }), al = Math.abs(s.TWA || 0);
    if (!(dt > 0)) return W;
    dt = Math.min(dt, 0.2);
    W.tv += (S.clamp(W.allure == null ? 0 : (al - W.allure) / dt, -40, 40) - W.tv) * Math.min(1, dt * 1.5); W.allure = al;
    const g = s.chavire ? 0 : s.gesteT > 0 && s.geste ? s.geste : Math.abs(W.tv) > 3.5 ? -Math.sign(W.tv) : 0;
    if (g) W.sens = g;
    W.a += ((g ? 1 : 0) - W.a) * Math.min(1, dt * (g ? 6 : 2.5)); W.ph += dt * (W.sens > 0 ? 7.5 : 4.5);
    return W;
  }
  // passage d'une pose à l'autre sans saut : le corps glisse vers sa nouvelle place, il se lève pour traverser et enjambe
  function poseDouce(M, dt, hip, lean, yaw, pAv, pAr, vite) {
    const Q = M.pose;
    if (!Q) { M.pose = { hip: hip.clone(), pAv: pAv.clone(), pAr: pAr.clone(), lean, yaw, haut: 0 }; return M.pose; }
    dt = S.clamp(dt || 0, 0, 0.2);
    const k = 1 - Math.exp(-dt * (vite || 3.5)), d = Math.min(1, Q.hip.distanceTo(hip) / 0.9);
    Q.hip.lerp(hip, k); Q.pAv.lerp(pAv, k); Q.pAr.lerp(pAr, k); Q.lean += (lean - Q.lean) * k;
    Q.yaw += Math.atan2(Math.sin(yaw - Q.yaw), Math.cos(yaw - Q.yaw)) * k; Q.haut += ((d > 0.12 ? d : 0) - Q.haut) * Math.min(1, dt * 6);
    hip.copy(Q.hip); hip.y += 0.3 * Q.haut; pAv.copy(Q.pAv); pAv.y += 0.25 * Q.haut; pAr.copy(Q.pAr); pAr.y += 0.25 * Q.haut;
    return Q;
  }
  // W (facultatif) : geste en cours { a, sens, ph, seul : main avant seulement (l'autre tient la barre), drisse : il hisse au-dessus de la tête }
  function poseRider(B, hip, lean, yaw, piedAv, piedAr, hAv, hAr, side, W) {
    if (W && W.a > 0.02) lean += W.a * (W.sens > 0 ? 0.1 * Math.sin(W.ph) + 0.04 : -0.06);
    const M = B.M, P = tmpV;
    M.torse.position.copy(hip);
    M.torse.rotation.set(lean, yaw, 0);   // face sous le vent, un peu tourné vers l'avant, pendu en arrière
    M.torse.updateMatrix();
    const epaule = i => P[2 + i].set((i ? 1 : -1) * 0.19, 0.55, 0).applyMatrix4(M.torse.matrix);
    const hanche = i => P[4 + i].set((i ? 1 : -1) * 0.1, 0, 0).applyMatrix4(M.torse.matrix);
    // jambe avant = celle du côté de l'étrave
    const pres = (f, a, b) => { const p0 = f(0).clone(), p1 = f(1); return p0.distanceToSquared(a) + p1.distanceToSquared(b) <= p0.distanceToSquared(b) + p1.distanceToSquared(a) ? 0 : 1; };   // chaque main et chaque pied du bon côté (pas de membres croisés)
    const avant = pres(hanche, piedAv, piedAr), pieds = [], mains = [];
    pieds[avant] = piedAv; pieds[1 - avant] = piedAr;
    const ea = pres(epaule, hAv, hAr); mains[ea] = hAv; mains[1 - ea] = hAr;
    if (W && W.a > 0.02) for (let i = 0; i < 2; i++) {
      if (W.seul && i !== ea) continue;
      const c = 0.5 - 0.5 * Math.cos(W.ph + i * Math.PI), sx = (i ? 1 : -1) * 0.09, m = P[9];   // une main tire pendant que l'autre va chercher plus loin
      if (W.drisse) m.set(sx * 0.6, 1.0 - 0.6 * c, -0.3); else if (W.sens > 0) m.set(sx, 0.3 + 0.06 * Math.sin(W.ph + i * Math.PI), -0.52 + 0.33 * c); else m.set(sx, 0.28, -0.3 - 0.2 * c);
      mains[i].lerp(m.applyMatrix4(M.torse.matrix), W.a);
    }
    const poleG = new T.Vector3(side, 0.3, -0.2), poleB = new T.Vector3(0, -1, 0.3);
    for (let i = 0; i < 2; i++) {
      const hp = hanche(i).clone(), pd = pieds[i].clone().setY(pieds[i].y + 0.06);
      const g = plier(hp, pd, 0.46, 0.46, poleG, new T.Vector3());
      lien(M.cuisse[i], hp, g); lien(M.tibia[i], g, pd); M.genou[i].position.copy(g);
      M.pied[i].position.copy(pieds[i]).setY(pieds[i].y + 0.045); M.pied[i].rotation.y = yaw * 0.8 + (i ? -0.14 : 0.14);
      const ep = epaule(i).clone(), mn = mains[i];
      const cd = plier(ep, mn, 0.3, 0.3, poleB, new T.Vector3());
      lien(M.bras[i], ep, cd); lien(M.avbr[i], cd, mn); M.coude[i].position.copy(cd); M.main[i].position.copy(mn); M.main[i].quaternion.copy(M.avbr[i].quaternion);
    }
  }
  // LA COQUE SUR L'EAU (v1.91) : hauteur et assiette viennent de la physique (js/physique.js, coqueDans : masse, inertie, l'étrave saute et tape).
  // L'eau dessinée a en plus de petites vagues que la physique ne connaît pas : on ajoute l'écart, adouci. Bateau sans physique ici
  // (adversaire en ligne, ralenti) : le même calcul est fait sur place. En vol (lisse = 1) on suit l'eau, comme avant.
  function poserCoque(B, s, t, dt, yEau, penteEau, lisse, tauVol) {
    let H = s.coque; const n = H && H.n;
    if (H && n !== B.coqueN) { B.coqueN = n; B.coqueT = t; }
    if (!H || t - (B.coqueT == null ? -9 : B.coqueT) > 0.25) {
      H = B.coqueR || (B.coqueR = {}); const coup = dt > 0 ? S.coqueSeule(H, s.serie || "ILCA 6", Math.min(dt, 0.1), s.x, s.z, s.cap, t, ondes) : 0;
      if (dt > 0 && s.coque == null) s.choc = Math.max((s.choc || 0) * Math.exp(-dt * 3), coup * S.clamp((s.v || 0) / 2, 0, 1) * (1 - lisse));
    } else B.coqueR = null;
    if (H.y == null) { B.bobY = yEau; B.pitchS = penteEau; return; }
    const G = S.reglCoque(s.serie || "ILCA 6"), eau = (H.av + H.ar) / 4 + H.mi / 2, pe = Math.atan2(H.av - H.ar, 2 * G.bras), k = B.decY == null ? 1 : Math.min(1, dt * 7);
    B.decY = (B.decY || 0) + (yEau - eau - (B.decY || 0)) * k; B.decP = (B.decP || 0) + (penteEau - pe - (B.decP || 0)) * k * 0.8;
    const y = H.y + B.decY, p = H.tg + B.decP * 0.6;
    if (lisse > 0) {   // en vol : l'eau est suivie de près (Charles), fondu entre les deux
      B.volY = B.volY == null ? y : B.volY + (yEau - B.volY) * Math.min(1, dt * 14); B.volP = B.volP == null ? p : B.volP + (penteEau - B.volP) * Math.min(1, dt * 10);
    } else B.volY = B.volP = null;
    B.bobY = lisse > 0 ? y + (B.volY - y) * lisse : y; B.pitchS = lisse > 0 ? p + (B.volP - p) * lisse : p;
  }
  function majPlanche(B, s, t, dt, loin) {
    const fx = Math.sin(s.cap), fz = -Math.cos(s.cap), surf = loin ? R.hauteur : R.surface;
    const yAv = surf(s.x + fx * 1.0, s.z + fz * 1.0, t), yAr = surf(s.x - fx * 1.0, s.z - fz * 1.0, t);
    const vol = S.clamp(s.vol != null ? s.vol : (s.v > 6 && !s.chavire ? 1 : 0), 0, 1), lisse = vol * vol * (3 - 2 * vol);
    B.vol = vol;
    // en vol, le foil lisse les vagues (la planche suit la houle de loin, pas le clapot)
    // en vol, la planche suit parfaitement les vagues (Charles) : elle monte et descend avec l'eau, l'assiette épouse la pente
    poserCoque(B, s, t, dt, (yAv + yAr) / 2, Math.atan2(yAv - yAr, 2.0) * (1 - 0.25 * lisse) + lisse * 0.035, lisse);
    const side = s.coteBome || 1, ws = -side, ch = s.chavire ? 1 : 0;
    const rollC = ch ? 0 : side * 0.12 * lisse;   // en vol : gîte au vent
    B.rollW += (rollC - B.rollW) * Math.min(1, dt * 4);
    B.root.position.set(s.x, B.bobY - 0.06, s.z);
    B.root.rotation.set(B.pitchS, -s.cap, B.rollW);
    B.pl.position.y = ((ILCA.iqfoil && ILCA.iqfoil.hauteurVol) || 0.72) * lisse;
    if (loin && (nImg + (B.o.id || 0)) % 4 !== 0 && B._ok) return;
    B._ok = true;
    // gréement : quête arrière, inclinaison au vent selon la puissance ; à l'eau quand on tombe
    const tc = s.tChute != null && ch ? s.tChute : (ch ? 2 : 0), chute = ch ? Math.min(1, tc * 1.6) : 0;
    const W = travail(B, s, loin ? dt * 4 : dt), wa = ch ? 0 : W.a * (W.sens > 0 ? 0.6 * (0.5 - 0.5 * Math.cos(W.ph)) : -0.5 * Math.min(1, W.a));   // il borde le wishbone par à-coups, ou il l'ouvre
    const pp = s.tPompe != null ? Math.max(0, 1 - (s.t - s.tPompe) / 0.45) : 0, pompe = Math.max(Math.sin(pp * Math.PI), Math.abs(wa)) * (wa < 0 ? -1 : 1);
    const puiss = S.clamp(((s.TWS || 10) - 4) / 10, 0.2, 1);
    B.gLean.rotation.x = 0.16 + 0.1 * pompe - 0.05 * lisse;
    B.gLean.rotation.z = (1 - chute) * side * (0.18 + 0.2 * puiss) + chute * (-side * 1.45);
    // angle de la voile autour du mât : comme la bôme de l'ILCA, un peu plus bordé (planche rapide, vent apparent en avant)
    const bv = side * S.clamp(Math.abs(s.AWA || 40) - 17, 6, 85);   // ~17° d'incidence sur le vent apparent (aussi pour les planches distantes)
    B.bvV = B.bvV == null || dt <= 0 ? bv : B.bvV + (bv - B.bvV) * Math.min(1, (loin ? dt * 4 : dt) * 7);   // la voile passe d'un bord à l'autre sans saut
    B.gRot.rotation.y = (B.bvV - side * 14 * pompe) * D2R;
    // voile
    const { sp, NU, NV, yW, Lw, hMat } = B, depth = 0.09 * (1 - 0.6 * S.clamp((10 - (s.incidence != null ? s.incidence : 14)) / 9, 0, 1));
    const vb = yW / hMat; let k = 0;
    for (let iv = 0; iv <= NV; iv++) {
      const v = iv / NV, y = 0.12 + v * (hMat - 0.2);
      let ex, ey, ez;   // bord libre (bordure puis chute)
      if (v < vb) { const q = v / vb; ex = 0; ey = 0.12 + q * (yW - 0.17); ez = q * Lw; }
      else { const q = (v - vb) / (1 - vb); ex = 0; ey = yW - 0.05 + q * (hMat - 0.08 - yW); ez = Lw * (1 - q) + 0.08 * q; }
      const c = Math.hypot(ez, ey - y);
      for (let iu = 0; iu <= NU; iu++) {
        const u = iu / NU, prof = 4 * u * (1 - u) * (1 - 0.3 * u);
        let dep = side * c * depth * prof;
        if (ch) dep *= 0.2;
        sp[k++] = ex * u + dep; sp[k++] = y + (ey - y) * u; sp[k++] = ez * u;
      }
    }
    B.sg.attributes.position.needsUpdate = true; B.sg.computeVertexNormals();
    // véliplanchiste : pieds dans les straps au vent, pendu au harnais, face à la voile, mains sur le wishbone
    const M = B.M, P = tmpV;
    B.root.updateMatrixWorld(true);
    const main = (z, i) => { const w = B.gRot.localToWorld(P[i].set(ws * (0.1 + 0.25 * Math.sin(Math.PI * Math.min(1, z / Lw + 0.08))), yW, z)); return B.pl.worldToLocal(w); };
    const hAv = main(0.42, 0).clone(), hAr = main(0.95, 1).clone();
    let hip, lean;
    const piedAv = new T.Vector3(ws * 0.24, 0.17, 0.2), piedAr = new T.Vector3(ws * 0.27, 0.17, 0.78);
    if (ch) {
      // à l'eau à côté de la planche (catapulte : il passe par-dessus l'avant)
      const cat = s.pourquoiChute === "catapulte" ? Math.max(0, 1 - tc / 0.9) : 0;
      hip = new T.Vector3(ws * 0.7 * (1 - cat), -0.55 + cat * 1.6 * Math.sin(Math.PI * (1 - cat)), 0.3 - 2.2 * (1 - cat) * (s.pourquoiChute === "catapulte" ? 1 : 0) - B.pl.position.y);
      lean = 0.9; piedAv.set(hip.x + 0.1, hip.y - 0.7, hip.z - 0.2); piedAr.set(hip.x - 0.1, hip.y - 0.75, hip.z + 0.2);
      hAv.set(hip.x + 0.3, hip.y + 0.5, hip.z - 0.4); hAr.set(hip.x - 0.2, hip.y + 0.6, hip.z - 0.2);
    } else {
      const pt = S.clamp((Math.abs(s.TWA || 0) - 95) / 40, 0, 1);   // au portant : plus droit, le poids un peu en arrière
      lean = (0.25 + 0.45 * puiss * (0.4 + 0.6 * lisse)) * (1 - 0.35 * pt);
      hip = new T.Vector3(ws * (0.32 + 0.35 * Math.sin(lean)), 0.17 + 0.86 * Math.cos(lean * 0.8) - 0.12 * Math.abs(pompe), 0.5 + 0.12 * pt);
    }
    const Q = poseDouce(M, loin ? dt * 4 : dt, hip, lean, Math.atan2(-side, S.clamp(0.35 - 0.2 * lisse, 0, 1)), piedAv, piedAr, ch ? 9 : 6);
    poseRider(B, hip, Q.lean, Q.yaw, piedAv, piedAr, hAv, hAr, side);
    const M2 = M, P2 = P;
    // bouts de harnais : du crochet au wishbone
    const cro = P2[6].set(0, 0.08, -0.17).applyMatrix4(M2.torse.matrix).clone();
    const b1 = main(0.6, 7).clone(), b2 = main(0.8, 8).clone();
    M.bouts[0].visible = M.bouts[1].visible = !ch;
    lien(M.bouts[0], b1, cro); lien(M.bouts[1], b2, cro);
  }
  // =================================================================
  // FORMULA KITE (Charles) : planche courte sur foil, kitefoileur au harnais, barre, 4 lignes de 22 m, aile à caissons en arc
  // (couleur de l'aile = couleur du gilet, pour reconnaître chacun de loin)
  // =================================================================
  function texKite(o) {
    o = o || {};
    const CP = ILCA.couleursPlanche, W = 512, H = 256, c = document.createElement("canvas"); c.width = W; c.height = H;
    const x = c.getContext("2d"), col = "#" + new T.Color(o.gilet != null ? o.gilet : 0x1d58b0).getHexString();
    x.fillStyle = col; x.fillRect(0, 0, W, H);
    x.fillStyle = CP.kiteBord; x.fillRect(0, 0, W, H * 0.16);   // bord d'attaque
    x.fillStyle = "rgba(0,0,0,.18)"; for (let i = 1; i < 16; i++) x.fillRect(i * W / 16, 0, 2, H);   // caissons
    x.fillStyle = CP.kiteTexte; x.font = "bold 70px system-ui,Arial,sans-serif"; x.textAlign = "center";
    const nat = String(o.nation || "FRA").slice(0, 3).toUpperCase(), num = String(o.numero || "206").slice(0, 6);
    x.fillText(nat + " " + num, W / 2, H * 0.62);
    x.font = "bold 34px system-ui,Arial,sans-serif"; x.fillText("FORMULA KITE", W / 2, H * 0.88);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t;
  }
  function construireKite(scene, o) {
    o = o || {};
    const CP = ILCA.couleursPlanche, KF = (ILCA.foils && ILCA.foils["Formula Kite"]) || { ligne: 22, envergure: 8.5, elevation: [62, 32] };
    const root = new T.Group(); root.rotation.order = "YXZ";
    const B = { root, bobY: 0, pitchS: 0, o, planche: true, kite: true, rollW: 0, texFn: texKite };
    const pl = new T.Group(); root.add(pl); B.pl = pl;
    const blanc = new T.MeshPhysicalMaterial({ color: CP.coque, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.15 }); blanc.userData.skin = true;
    const padM = new T.MeshStandardMaterial({ color: CP.pad, roughness: 0.85 });
    const carb = new T.MeshStandardMaterial({ color: CP.foil, roughness: 0.35, metalness: 0.2 });
    // planche courte (1,30 × 0,45), pads et straps
    const half = 0.65, NL = 18, larg = s => 0.225 * Math.pow(Math.sin(Math.min(1, s * 1.6 + 0.05) * Math.PI / 2), 0.6);
    const sh = new T.Shape();
    for (let i = 0; i <= NL; i++) { const s = i / NL, z = -half + s * 2 * half; i ? sh.lineTo(larg(s), z) : sh.moveTo(larg(s), z); }
    for (let i = NL; i >= 0; i--) { const s = i / NL; sh.lineTo(-larg(s), -half + s * 2 * half); }
    const gc = new T.ExtrudeGeometry(sh, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.02, bevelSegments: 2, curveSegments: 4 });
    gc.rotateX(Math.PI / 2); gc.translate(0, 0.08, 0);
    const coque = new T.Mesh(gc, blanc); coque.castShadow = true; pl.add(coque);
    const pad = new T.Mesh(new T.BoxGeometry(0.36, 0.01, 0.95), padM); pad.position.set(0, 0.096, 0.05); pl.add(pad); B.matListon = padM; padM.userData.skin = true;   // skin « liston » = pad de pont
    const sangleM = new T.MeshStandardMaterial({ color: CP.sangle, roughness: 0.8 });
    for (const z of [-0.15, 0.3]) { const st = new T.Mesh(new T.TorusGeometry(0.07, 0.016, 6, 12, Math.PI), sangleM); st.position.set(0, 0.1, z); st.rotation.y = Math.PI / 2; pl.add(st); }
    // foil : mât de 1 m, fuselage, aile avant, stabilisateur
    const zF = 0.05, hM = KF.mat || 1.15;
    const mf = new T.Mesh(new T.BoxGeometry(0.016, hM, 0.12), carb); mf.position.set(0, 0.04 - hM / 2, zF); mf.castShadow = true; pl.add(mf);
    const fus = new T.Mesh(new T.CylinderGeometry(0.018, 0.013, 0.9, 8), carb); fus.rotation.x = Math.PI / 2; fus.position.set(0, 0.04 - hM, zF - 0.05); pl.add(fus);
    const aileG = new T.Shape(); aileG.moveTo(-0.32, 0); aileG.quadraticCurveTo(-0.15, -0.12, 0, -0.13); aileG.quadraticCurveTo(0.15, -0.12, 0.32, 0); aileG.quadraticCurveTo(0, 0.03, -0.32, 0);
    const aile = new T.Mesh(new T.ExtrudeGeometry(aileG, { depth: 0.012, bevelEnabled: false }), carb); aile.rotation.x = -Math.PI / 2; aile.position.set(0, 0.04 - hM, zF - 0.45); pl.add(aile);
    const stab = new T.Mesh(new T.ExtrudeGeometry(aileG, { depth: 0.01, bevelEnabled: false }), carb); stab.scale.set(0.55, 0.6, 1); stab.rotation.x = -Math.PI / 2; stab.position.set(0, 0.04 - hM, zF + 0.38); pl.add(stab);
    B.foil = [mf, fus, aile, stab];
    ILCA.details.planche(B, pl, o, { L: 2 * half, larg, y: 0.096, pad: [0.18, -0.42, 0.52], zFoil: zF, nom: "KITE", court: true });
    // aile : arc à caissons (géométrie fixe), placée dans la fenêtre de vent à chaque image
    const NS = 26, NC = 6, demi = KF.envergure / 2, phiM = 1.15, Ra = demi / Math.sin(phiM), pos = [], uv = [], idx = [];
    for (let i = 0; i <= NS; i++) {
      const sp = i / NS * 2 - 1, ph = sp * phiM, ch = 2.3 * (1 - 0.6 * sp * sp);
      for (let j = 0; j <= NC; j++) {
        const u = j / NC, z = -0.3 * ch + u * ch, bombe = 0.09 * ch * Math.sin(Math.PI * Math.pow(u, 0.7));
        pos.push((Ra + bombe) * Math.sin(ph), (Ra + bombe) * Math.cos(ph) - Ra, z); uv.push((sp + 1) / 2, 1 - u);
      }
    }
    for (let i = 0; i < NS; i++) for (let j = 0; j < NC; j++) { const a = i * (NC + 1) + j, b = a + NC + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const kg = new T.BufferGeometry(); kg.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); kg.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); kg.setIndex(idx); kg.computeVertexNormals();
    const voile = new T.Mesh(kg, new T.MeshStandardMaterial({ color: 0xffffff, map: texKite(o), roughness: 0.55, side: T.DoubleSide }));
    voile.castShadow = true; voile.matrixAutoUpdate = false; voile.userData.detail = false; pl.add(voile);
    B.voile = voile; B.kTips = [new T.Vector3(Ra * Math.sin(-phiM * 0.96), Ra * Math.cos(phiM * 0.96) - Ra, -0.2), new T.Vector3(Ra * Math.sin(phiM * 0.96), Ra * Math.cos(phiM * 0.96) - Ra, -0.2),
      new T.Vector3(Ra * Math.sin(-phiM * 0.96), Ra * Math.cos(phiM * 0.96) - Ra, 0.55), new T.Vector3(Ra * Math.sin(phiM * 0.96), Ra * Math.cos(phiM * 0.96) - Ra, 0.55)];
    const ligneM = new T.MeshBasicMaterial({ color: CP.lignes });
    B.lignes = [0, 1, 2, 3].map(() => { const m = new T.Mesh(unitCyl(0.012, 0.012, 4), ligneM); m.userData.detail = false; pl.add(m); return m; });
    // brides de l'aile à caissons : de nombreuses petites lignes du bord d'attaque et du bord de fuite vers les lignes avant / arrière
    {
      const yBas = Ra * Math.cos(phiM) - Ra - 2.6, bM = new T.MeshBasicMaterial({ color: CP.lignes, transparent: true, opacity: 0.7 });
      for (const sx of [-1, 1]) {
        const nA = new T.Vector3(sx * demi * 0.42, yBas, -0.25), nR = new T.Vector3(sx * demi * 0.5, yBas + 0.3, 0.55);
        for (const sp of [0.08, 0.3, 0.52, 0.74, 0.92]) {
          const ph = sx * sp * phiM, ch = 2.3 * (1 - 0.6 * sp * sp), x = Ra * Math.sin(ph), y = Ra * Math.cos(ph) - Ra;
          const ba = new T.Mesh(unitCyl(0.006, 0.006, 3), bM); lien(ba, new T.Vector3(x, y, -0.3 * ch + 0.1), nA); voile.add(ba);
          const br = new T.Mesh(unitCyl(0.005, 0.005, 3), bM); lien(br, new T.Vector3(x, y, 0.55 * ch), nR); voile.add(br);
        }
      }
    }
    const barreM = new T.MeshStandardMaterial({ color: CP.barre, roughness: 0.5 });
    B.barre = new T.Mesh(unitCyl(0.016, 0.016, 8), barreM); pl.add(B.barre);
    B.kElev = KF.elevation[0]; B.KF = KF;
    riderFoil(B, pl, Object.assign({}, o, { coiffe: "casque", equip: "harnais" }));
    if (o.fantome) root.traverse(q => {
      if (!q.isMesh) return;
      q.material = q.material.clone(); q.material.transparent = true; q.material.opacity = 0.32; q.material.depthWrite = false; q.castShadow = false; q.receiveShadow = false;
    });
    scene.add(root);
    B.matCoque = blanc;
    return B;
  }
  const _kb = { x: new T.Vector3(), y: new T.Vector3(), z: new T.Vector3(), up: new T.Vector3(0, 1, 0) };
  function majKite(B, s, t, dt, loin) {
    const fx = Math.sin(s.cap), fz = -Math.cos(s.cap), surf = loin ? R.hauteur : R.surface;
    const yAv = surf(s.x + fx * 0.6, s.z + fz * 0.6, t), yAr = surf(s.x - fx * 0.6, s.z - fz * 0.6, t);
    const vol = S.clamp(s.vol != null ? s.vol : (s.v > 6 && !s.chavire ? 1 : 0), 0, 1), lisse = vol * vol * (3 - 2 * vol);
    B.vol = vol;
    poserCoque(B, s, t, dt, (yAv + yAr) / 2, Math.atan2(yAv - yAr, 1.2) * (1 - 0.25 * lisse) + lisse * 0.03, lisse);
    const side = s.coteBome || 1, ws = -side, ch = s.chavire ? 1 : 0;
    B.rollW += ((ch ? 0 : side * 0.1 * lisse) - B.rollW) * Math.min(1, dt * 4);
    B.root.position.set(s.x, B.bobY - 0.05, s.z);
    B.root.rotation.set(B.pitchS, -s.cap, B.rollW);
    B.pl.position.y = ((ILCA.foils && ILCA.foils["Formula Kite"] || {}).hauteurVol || 0.85) * lisse;
    if (loin && (nImg + (B.o.id || 0)) % 4 !== 0 && B._ok) return;
    B._ok = true;
    const KF = B.KF, P = tmpV, tc = s.tChute != null && ch ? s.tChute : (ch ? 2 : 0);
    const pp = s.tPompe != null ? Math.max(0, 1 - (s.t - s.tPompe) / 0.8) : 0, sine = Math.sin(pp * Math.PI);
    const puiss = S.clamp(((s.TWS || 10) - 3) / 10, 0.2, 1);
    // bassin, pieds, inclinaison (pendu au harnais, au vent de la planche)
    let hip, lean;
    const piedAv = new T.Vector3(ws * 0.07, 0.1, -0.17), piedAr = new T.Vector3(ws * 0.09, 0.1, 0.3);
    if (ch) {
      hip = new T.Vector3(ws * 0.6, -0.55 - B.pl.position.y, 0.2); lean = 0.9;
      piedAv.set(hip.x + 0.1, hip.y - 0.7, hip.z - 0.2); piedAr.set(hip.x - 0.1, hip.y - 0.75, hip.z + 0.2);
    } else {
      lean = 0.3 + 0.5 * puiss * (0.4 + 0.6 * lisse);
      hip = new T.Vector3(ws * (0.12 + 0.45 * Math.sin(lean)), 0.1 + 0.86 * Math.cos(lean * 0.8), 0.06);
    }
    const W = travail(B, s, loin ? dt * 4 : dt), Q = poseDouce(B.M, loin ? dt * 4 : dt, hip, lean, Math.atan2(-side, 0.55), piedAv, piedAr, ch ? 9 : 6); lean = Q.lean;
    // aile : dans la fenêtre de vent, côté de la route ; haute posée, basse et puissante en vol, à l'eau après une chute
    const a = Math.abs(s.TWA != null ? s.TWA : 90) * D2R, dw = P[0].set(side * Math.sin(a), 0, Math.cos(a));
    const f = P[1].set(0, 0, -1).addScaledVector(dw, -(-dw.z)); if (f.lengthSq() < 1e-4) f.set(side, 0, 0); f.normalize();
    const beta = (ch ? 10 : 72 - 8 * sine) * D2R, kd = P[2].copy(dw).multiplyScalar(Math.cos(beta)).addScaledVector(f, Math.sin(beta)).normalize();
    const elevC = ch ? Math.min(B.kElev, 4) : (KF.elevation[0] + (KF.elevation[1] - KF.elevation[0]) * lisse) + 12 * sine;
    B.kElev += (elevC - B.kElev) * Math.min(1, dt * (ch ? Math.min(3, tc * 1.5) : 0.8));
    const e = B.kElev * D2R, barre = P[3].copy(hip).add(P[8].set(0, 0.42, 0)).addScaledVector(kd, 0.5 - (ch ? 0 : W.a * W.sens * (0.09 + 0.05 * Math.sin(W.ph))));   // il tire la barre pour border, il la laisse monter pour choquer
    const kp = P[4].copy(barre).addScaledVector(kd, KF.ligne * Math.cos(e)).addScaledVector(_kb.up, KF.ligne * Math.sin(e));
    kp.y = Math.max(kp.y, -B.pl.position.y - B.root.position.y + B.bobY - 0.05 + 0.3);
    // repère de l'aile : y = le long des lignes (vers l'extérieur), z = corde (bord d'attaque face au vent)
    _kb.y.subVectors(kp, barre).normalize();
    _kb.z.copy(dw).addScaledVector(_kb.y, -dw.dot(_kb.y)).normalize();
    _kb.x.crossVectors(_kb.y, _kb.z).normalize();
    B.voile.matrix.makeBasis(_kb.x, _kb.y, _kb.z).setPosition(kp); B.voile.matrixWorldNeedsUpdate = true;
    // barre perpendiculaire aux lignes, mains dessus ; lignes jusqu'aux bouts de l'aile
    const ax = P[5].crossVectors(_kb.y, _kb.up).normalize();
    const g0 = P[6].copy(barre).addScaledVector(ax, -0.25), g1 = P[7].copy(barre).addScaledVector(ax, 0.25);
    lien(B.barre, g0, g1);
    for (let i = 0; i < 4; i++) { const tip = P[9].copy(B.kTips[i]).applyMatrix4(B.voile.matrix); lien(B.lignes[i], (i % 2 ? g1 : g0).clone().lerp(barre, i < 2 ? 0 : 0.6), tip); }
    const hA = g0.clone().lerp(barre, 0.35), hR = g1.clone().lerp(barre, 0.35), barreC = barre.clone();   // (poseRider réutilise les vecteurs temporaires)
    const avant = hA.z < hR.z;
    if (ch) { hA.set(hip.x + 0.3, hip.y + 0.5, hip.z - 0.4); hR.set(hip.x - 0.2, hip.y + 0.6, hip.z - 0.2); }
    poseRider(B, hip, lean, Q.yaw, piedAv, piedAr, avant ? hA : hR, avant ? hR : hA, side);
    // chicken loop : du crochet au milieu de la barre
    const cro = P[10].set(0, 0.08, -0.17).applyMatrix4(B.M.torse.matrix).clone();
    B.M.bouts[0].visible = !ch; B.M.bouts[1].visible = false; lien(B.M.bouts[0], cro, barreC);
  }
  // =================================================================
  // BATEAUX À DEUX (Charles) : 470 (dériveur, foc, spi, équipier au trapèze) et Nacra 17 (catamaran à foils, gennaker,
  // les deux au trapèze). Seul, le joueur tient les deux postes (postes fusionnés) ; à deux, chacun son poste.
  // =================================================================
  const DOUBLES = {
    "470": { L: 4.7, larg: 0.84, mat: -0.55, hMat: 6.8, hBome: 0.95, bome: 2.75, foc: { tack: -2.05, pied: 1.65 }, spi: true, ecart: 0 },
    "Nacra 17": { L: 5.25, larg: 0.22, mat: -0.35, hMat: 9.0, hBome: 1.0, bome: 2.6, foc: { tack: -2.45, pied: 1.5 }, spi: true, cata: true, ecart: 1.19 },
    // quillards de sport (spi asymétrique sur bout-dehors) ; places = position des équipiers de l'arrière vers l'avant (barreur, GV, régleur, N1, N2)
    "J70": { L: 6.93, larg: 1.12, mat: -0.9, hMat: 9.0, hBome: 1.0, bome: 3.0, foc: { tack: -3.05, pied: 2.0 }, spi: true, asym: true, quille: true, ecart: 0, places: [2.45, 1.7, 1.0, 0.3] },
    "J80": { L: 8.0, larg: 1.25, mat: -1.1, hMat: 10.2, hBome: 1.1, bome: 3.4, foc: { tack: -3.6, pied: 2.4 }, spi: true, asym: true, quille: true, ecart: 0, places: [3.0, 2.25, 1.55, 0.85, 0.15] },
    // America's Cup (Charles 21/12) : monocoques à foils sur bras basculants, grand-voile double peau sans bôme, foc autovireur.
    // bras = longueur du bras de foil, envF = envergure du T-foil ; places = équipiers de l'arrière vers l'avant (z), un sur deux de chaque bord
    "AC40": { L: 12.1, larg: 1.7, mat: -0.9, hMat: 19.5, hBome: 0.3, bome: 5.6, foc: { tack: -5.6, pied: 3.4 }, ac: true, ecart: 0, prof: 0.35, franc: 0.75,
      bras: 2.6, envF: 2.3, places: [4.0, 4.0, 2.6, 2.6] },
    "AC75": { L: 20.7, larg: 2.5, mat: -1.6, hMat: 26.5, hBome: 0.35, bome: 8.6, foc: { tack: -9.4, pied: 5.6 }, ac: true, ecart: 0, prof: 0.55, franc: 1.0,
      bras: 4.1, envF: 3.7, places: [7.4, 7.4, 5.6, 5.6, 3.6, 3.6, 1.6, 1.6] },
    // F50 (SailGP, Charles 21/12) : catamaran de 15 m, aile rigide (élément principal + volet), foils en L, safrans en T, 6 équipiers
    "F50": { L: 15, larg: 0.55, mat: -1.2, hMat: 24, hBome: 0.5, bome: 4.4, foc: { tack: -6.9, pied: 2.8 }, cata: true, f50: true, aile: true, ecart: 4.1,
      zFoil: -1.6, places: [5.6, 4.9, 4.1, 3.3, 2.5, 1.7] }
  };
  function texVoileDouble(o, cle) {
    o = o || {};
    const W = 512, H = 1024, [c, x] = ILCA.details.toile(o), CP = ILCA.couleursPlanche;
    const AC = /^AC|^F50/.test(cle);
    if (AC) { x.fillStyle = "#2f353b"; x.fillRect(0, 0, W, H); }
    if (AC) {
      // grand-voile double peau en carbone : laizes, lattes, grande bande couleur du gilet, nation et numéro
      for (let yy = 0; yy < H; yy += 4) { x.fillStyle = (yy / 4) % 2 ? "rgba(255,255,255,.025)" : "rgba(0,0,0,.05)"; x.fillRect(0, yy, W, 2); }
      x.strokeStyle = "rgba(255,255,255,.07)"; x.lineWidth = 2;
      for (let i = -8; i < 14; i++) { x.beginPath(); x.moveTo(i * 70, H); x.lineTo(i * 70 + 520, 0); x.stroke(); }
      x.strokeStyle = "rgba(200,206,212,.5)"; x.lineWidth = 7;
      for (let i = 1; i < 10; i++) { const yy = H - i * H / 10.5; x.beginPath(); x.moveTo(8, yy); x.lineTo(W * (0.98 - 0.02 * i), yy - 6); x.stroke(); }
      const col = "#" + new T.Color(o.gilet != null ? o.gilet : 0x1d58b0).getHexString();
      if (o.livree) {   // livrée d'écurie (carrière F50) : motif en bas de l'aile, nom en long
        ILCA.details.motif(x, o.livree, 0, H * 0.6, W, H * 0.4); x.save(); x.translate(W * 0.34, H * 0.8); x.scale(1, 0.62); x.fillStyle = ILCA.details.surCouleur(o.livree.c1); x.strokeStyle = o.livree.c1; x.lineWidth = 14; x.lineJoin = "round"; x.textAlign = "center"; x.font = "italic 900 74px system-ui,Arial,sans-serif";
        const mo = String(o.livree.nom || "").toUpperCase().split(" "); mo.slice(0, 3).forEach((m, i) => { const yy = (i - (Math.min(3, mo.length) - 1) / 2) * 84 + 26; x.strokeText(m, 0, yy, W * 0.6); x.fillText(m, 0, yy, W * 0.6); }); x.restore();
      } else {
      x.fillStyle = col; x.beginPath(); x.moveTo(0, H * 0.86); x.lineTo(W, H * 0.6); x.lineTo(W, H * 0.7); x.lineTo(0, H * 0.97); x.fill();
      x.fillStyle = "rgba(255,255,255,.85)"; x.beginPath(); x.moveTo(0, H * 0.83); x.lineTo(W, H * 0.575); x.lineTo(W, H * 0.59); x.lineTo(0, H * 0.845); x.fill(); }
      const natA = String(o.nation || "FRA").slice(0, 3).toUpperCase(), numA = String(o.numero || "206").slice(0, 6);
      x.fillStyle = "#ffffff"; x.textAlign = "center"; x.font = "900 150px system-ui,Arial,sans-serif";
      x.save(); x.scale(1, 0.62); x.fillText(natA, W * 0.42, H * 0.4 / 0.62); x.font = "900 110px system-ui,Arial,sans-serif"; x.fillText(numA, W * 0.4, H * 0.5 / 0.62); x.restore();
      x.font = "700 44px system-ui,Arial,sans-serif"; x.fillStyle = "rgba(255,255,255,.75)"; x.fillText(cle, W * 0.3, H * 0.18);
      const drA = o.drapeau || ["#1f4fbf", "#ffffff", "#e0242c"], hzA = o.drapeauHoriz, fw = 200, fh = 84, fx = W * 0.3 - fw / 2, fy = H * 0.215;
      drA.forEach((cc, i) => { x.fillStyle = cc; if (hzA) x.fillRect(fx, fy + i * fh / drA.length, fw, fh / drA.length + 0.5); else x.fillRect(fx + i * fw / drA.length, fy, fw / drA.length + 0.5, fh); });
      if (cle === "F50") {   // aile rigide : fente entre l'élément principal et le volet, nervures, bord d'attaque
        x.fillStyle = "rgba(0,0,0,.75)"; x.fillRect(W * 0.585, 0, W * 0.03, H);
        x.fillStyle = "rgba(255,255,255,.12)"; for (let i = 1; i < 14; i++) x.fillRect(0, H - i * H / 14, W, 3);
        x.fillStyle = "rgba(0,0,0,.35)"; x.fillRect(0, 0, W * 0.03, H);
      }
      const tA = new T.CanvasTexture(c); tA.encoding = T.sRGBEncoding; tA.anisotropy = 4; return tA;
    }
    ILCA.details.grandVoile(x, cle, o);
    x.fillStyle = AC ? "#ffffff" : CP.voileBande; x.font = "bold 120px system-ui,Arial,sans-serif"; x.textAlign = "center";
    x.save(); x.scale(1, 0.62); x.fillText(cle === "Nacra 17" ? "N17" : cle, W * 0.42, H * 0.36 / 0.62); x.restore();
    const nat = String(o.nation || "FRA").slice(0, 3).toUpperCase(), num = String(o.numero || "206").slice(0, 6);
    x.font = "bold 96px system-ui,Arial,sans-serif"; x.save(); x.scale(1, 0.62); x.fillText(nat, W * 0.4, H * 0.55 / 0.62); x.fillText(num, W * 0.4, H * 0.66 / 0.62); x.restore();
    const dr = o.drapeau || ["#1f4fbf", "#ffffff", "#e0242c"], hz = o.drapeauHoriz;
    dr.forEach((cc, i) => { x.fillStyle = cc; if (hz) x.fillRect(W * 0.26, H * 0.71 + i * 44 / dr.length, 150, 44 / dr.length + 0.5); else x.fillRect(W * 0.26 + i * 150 / dr.length, H * 0.71, 150 / dr.length + 0.5, 44); });
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t;
  }
  // AC : pont carbone (sergé), passavants antidérapants, ligne d'axe et repères ; une seule texture pour toute la flotte
  let _texPontAC = null;
  function texPontAC() {
    if (_texPontAC) return _texPontAC;
    const W = 256, H = 1024, c = document.createElement("canvas"); c.width = W; c.height = H;
    const x = c.getContext("2d");
    x.fillStyle = "#24292e"; x.fillRect(0, 0, W, H);
    for (let yy = 0; yy < H; yy += 4) for (let xx = 0; xx < W; xx += 4) { x.fillStyle = ((xx + yy) / 4) % 4 < 2 ? "rgba(255,255,255,.045)" : "rgba(0,0,0,.08)"; x.fillRect(xx, yy, 4, 4); }
    x.fillStyle = "rgba(120,128,136,.35)";
    for (const [u0, u1] of [[0.04, 0.3], [0.7, 0.96]]) { for (let yy = 30; yy < H * 0.45; yy += 3) for (let xx = u0 * W; xx < u1 * W; xx += 3) if ((xx + yy) % 2) x.fillRect(xx, yy, 1.5, 1.5); }
    x.fillStyle = "rgba(230,232,235,.5)"; x.fillRect(W / 2 - 1, 20, 2, H - 40);
    x.strokeStyle = "rgba(230,232,235,.35)"; x.lineWidth = 2; x.strokeRect(W * 0.04, 30, W * 0.26, H * 0.42); x.strokeRect(W * 0.7, 30, W * 0.26, H * 0.42);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; _texPontAC = t; return t;
  }
  // AC : déco des flancs (bande couleur du gilet, nation + numéro, drapeau), fond transparent posé sur la coque
  function texCoqueAC(o, cle) {
    o = o || {};
    const W = 1024, H = 136, c = document.createElement("canvas"); c.width = W; c.height = H;
    const x = c.getContext("2d"), col = "#" + new T.Color(o.gilet != null ? o.gilet : 0x1d58b0).getHexString();
    x.fillStyle = col; x.beginPath(); x.moveTo(0, H * 0.78); x.lineTo(W, H * 0.62); x.lineTo(W, H * 0.8); x.lineTo(0, H * 0.94); x.fill();
    x.fillStyle = "#15191c"; x.beginPath(); x.moveTo(0, H * 0.72); x.lineTo(W, H * 0.56); x.lineTo(W, H * 0.6); x.lineTo(0, H * 0.76); x.fill();
    const nat = String(o.nation || "FRA").slice(0, 3).toUpperCase(), num = String(o.numero || "206").slice(0, 6);
    x.font = "900 74px system-ui,Arial,sans-serif"; x.textBaseline = "middle"; x.textAlign = "center";
    x.lineWidth = 6; x.strokeStyle = "rgba(255,255,255,.9)"; x.fillStyle = "#15191c";
    const txt = nat + "  " + num; x.strokeText(txt, W * 0.5, H * 0.34); x.fillText(txt, W * 0.5, H * 0.34);
    x.font = "700 26px system-ui,Arial,sans-serif"; x.fillText(cle, W * 0.5 + 220, H * 0.08 + 12);
    const dr = o.drapeau || ["#1f4fbf", "#ffffff", "#e0242c"], hz = o.drapeauHoriz, fx = W * 0.5 - 330, fy = H * 0.14, fw = 84, fh = 52;
    dr.forEach((cc, i) => { x.fillStyle = cc; if (hz) x.fillRect(fx, fy + i * fh / dr.length, fw, fh / dr.length + 0.5); else x.fillRect(fx + i * fw / dr.length, fy, fw / dr.length + 0.5, fh); });
    x.strokeStyle = "rgba(0,0,0,.35)"; x.lineWidth = 2; x.strokeRect(fx, fy, fw, fh);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t;
  }
  function miroirGV(B) {
    const t = B.matGV.map.clone(); t.wrapS = T.RepeatWrapping; t.repeat.x = -1; t.offset.x = 1; t.needsUpdate = true;
    B.matGVm.map = t; B.matGVm.needsUpdate = true; B._imGV = B.matGV.map.image;
  }
  function grilleVoile(NU, NV, mat, parent) {
    const sg = new T.BufferGeometry(), sp = new Float32Array((NU + 1) * (NV + 1) * 3), suv = [], si = [];
    for (let v = 0; v <= NV; v++) for (let u = 0; u <= NU; u++) suv.push(u / NU, v / NV);
    for (let v = 0; v < NV; v++) for (let u = 0; u < NU; u++) { const a = v * (NU + 1) + u, b = a + NU + 1; si.push(a, a + 1, b, a + 1, b + 1, b); }
    sg.setAttribute("position", new T.BufferAttribute(sp, 3)); sg.setAttribute("uv", new T.Float32BufferAttribute(suv, 2)); sg.setIndex(si);
    sg.boundingSphere = new T.Sphere(new T.Vector3(0, 4, 0), 7);
    const m = new T.Mesh(sg, mat); m.castShadow = true; m.userData.detail = false; parent.add(m);
    return { mesh: m, sg, sp, NU, NV };
  }
  function coqueLoft(Lc, w, d, h, mat) {
    const NL = 40, NS = 10, Wn = 2 * NS + 1, pos = [], idx = [];
    for (let i = 0; i <= NL; i++) {
      const s = i / NL, z = -Lc / 2 + s * Lc, ww = w(s), dd = d(s), hh = h(s);
      for (let j = 0; j < Wn; j++) { const a = (j / NS - 1) * Math.PI / 2, sa = Math.sin(a), ca = Math.abs(Math.cos(a)); pos.push(ww * Math.sign(sa) * Math.pow(Math.abs(sa), 0.65), hh - (hh + dd) * Math.pow(ca, 0.65), z); }
    }
    for (let i = 0; i < NL; i++) for (let j = 0; j < Wn - 1; j++) { const a = i * Wn + j, b = a + Wn; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new T.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true;
    // tableau arrière (et étrave plate des scows AC) : faces à part, normales franches (plus de bord sombre)
    for (const i of w(0) > 0.02 ? [0, NL] : [NL]) {
      const cp = [], ci = [], s = i / NL, n0 = Wn;
      for (let j = 0; j < Wn; j++) cp.push(pos[(i * Wn + j) * 3], pos[(i * Wn + j) * 3 + 1], pos[(i * Wn + j) * 3 + 2]);
      cp.push(0, h(s) - 0.02, -Lc / 2 + s * Lc);
      for (let j = 0; j < Wn - 1; j++) i ? ci.push(n0, j + 1, j) : ci.push(n0, j, j + 1);
      const gc = new T.BufferGeometry(); gc.setAttribute("position", new T.Float32BufferAttribute(cp, 3)); gc.setIndex(ci); gc.computeVertexNormals();
      const mc = new T.Mesh(gc, mat); mc.castShadow = true; m.add(mc);
    }
    return m;
  }
  // Surface de foil : sections profilées (type NACA) posées le long d'un chemin dans le plan (x, y), corde le long de z.
  // st = [{ x, y, z (bord d'attaque), c (corde), e (épaisseur / corde) }] ; u0..u1 = part de la corde (volet = arrière du profil).
  function foilLoft(st, u0, u1, mat, braq) {
    u0 = u0 || 0; u1 = u1 == null ? 1 : u1;
    const N = 9, W = 2 * N, pos = [], idx = [], ep = u => 5 * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u ** 3 - 0.1036 * u ** 4);
    st.forEach((p, i) => {
      const a = st[Math.max(0, i - 1)], b = st[Math.min(st.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = -(b.y - a.y) / l, ny = (b.x - a.x) / l;
      for (let j = 0; j < W; j++) {   // tour du profil : dessus vers l'arrière, dessous vers l'avant
        const haut = j < N, q = haut ? j / (N - 1) : (W - 1 - j) / (N - 1), f = u0 > 0 ? q : (1 - Math.cos(q * Math.PI)) / 2, u = u0 + f * (u1 - u0);
        const n = (haut ? 1 : -1) * Math.max(0.0015, ep(u) * p.e * p.c) - (braq || 0) * (u - u0) * p.c;
        pos.push(p.x + nx * n, p.y + ny * n, p.z + u * p.c);
      }
    });
    for (let i = 0; i < st.length - 1; i++) for (let j = 0; j < W; j++) { const j1 = (j + 1) % W, a = i * W + j, b = a + W, c = i * W + j1, d = c + W; idx.push(a, c, b, c, d, b); }
    for (const i of [0, st.length - 1]) for (let j = 0; j < N - 1; j++) { const a = i * W + j, b = a + 1, c = i * W + W - 1 - j, d = c - 1; i ? idx.push(a, b, c, b, d, c) : idx.push(a, c, b, b, c, d); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new T.Mesh(g, mat); m.castShadow = true; return m;
  }
  // Corps fuselé (bulbe, ogive) le long de z : [part de la longueur, rayon]
  function fuseau(prof, lon, mat, seg) {
    const g = new T.LatheGeometry(prof.map(([u, r]) => new T.Vector2(r, u * lon)), seg || 20); g.rotateX(Math.PI / 2);
    const m = new T.Mesh(g, mat); m.castShadow = true; return m;
  }
  function construireDouble(scene, o, cle) {
    o = o || {};
    const D = DOUBLES[cle], CP = ILCA.couleursPlanche;
    const root = new T.Group(); root.rotation.order = "YXZ";
    const B = { root, bobY: 0, pitchS: 0, o, double: cle, D, rollW: 0, texFn: oo => texVoileDouble(oo, cle) };
    const pl = new T.Group(); root.add(pl); B.pl = pl;
    const blanc = new T.MeshPhysicalMaterial({ color: 0xf5f6f3, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.12, side: T.DoubleSide }); blanc.userData.skin = true;
    const gris = new T.MeshStandardMaterial({ color: 0xd9dedf, roughness: 0.7 });
    const noirM = new T.MeshStandardMaterial({ color: 0x15191c, roughness: 0.5 });
    const metal = new T.MeshStandardMaterial({ color: 0xd3d8dc, metalness: 0.6, roughness: 0.32 });
    const carb = new T.MeshStandardMaterial({ color: CP.foil, roughness: 0.35, metalness: 0.2 });
    const Lc = D.L;
    let yPont, HC = null;   // HC : forme de la coque (pour la déco)
    if (D.quille) {
      // quillard : coque pontée, cockpit à l'arrière, quille à bulbe, safran, bout-dehors, filières
      const w = s => s < 0.5 ? Math.max(0.03, D.larg * Math.pow(Math.sin(s / 0.5 * Math.PI / 2), 0.6)) : D.larg * (1 - 0.18 * ((s - 0.5) / 0.5) ** 2);
      const d = s => 0.32 * Math.sin(Math.min(1, s * 1.15 + 0.05) * Math.PI * 0.85), h = s => 0.62 + 0.12 * (1 - s) ** 2;
      pl.add(coqueLoft(Lc, w, d, h, blanc)); HC = { L: Lc, w, d, h };
      yPont = 0.66; B.w = w; B.h = h;
      const NL = 34, pp = [], pi = [], zc0 = D.places[D.places.length - 1] + 0.3, zc1 = Lc / 2 - 0.15;
      for (let i = 0; i <= NL; i++) { const s = i / NL, z = -Lc / 2 + s * Lc, ww = w(s) * 0.995; for (let j = 0; j <= 10; j++) { const u = j / 10 * 2 - 1; pp.push(u * ww, h(s) + 0.04 * (1 - u * u), z); } }
      for (let i = 0; i < NL; i++) for (let j = 0; j < 10; j++) {
        const zm = -Lc / 2 + (i + 0.5) / NL * Lc, um = ((j + 0.5) / 10) * 2 - 1, ww = w((i + 0.5) / NL);
        if (zm > zc0 && zm < zc1 && Math.abs(um) * ww < ww - 0.3) continue;
        const a = i * 11 + j, b = a + 11; pi.push(a, b, a + 1, a + 1, b, b + 1);
      }
      const pg = new T.BufferGeometry(); pg.setAttribute("position", new T.Float32BufferAttribute(pp, 3)); pg.setIndex(pi); pg.computeVertexNormals();
      const deck = new T.Mesh(pg, new T.MeshStandardMaterial({ color: 0xeef0ee, roughness: 0.65, side: T.DoubleSide })); deck.receiveShadow = true; pl.add(deck); B.matPont = deck.material;   // pont teinté comme la coque (skins)
      const fond = new T.Mesh(new T.PlaneGeometry(D.larg * 1.3, zc1 - zc0), gris); fond.rotation.x = -Math.PI / 2; fond.position.set(0, 0.3, (zc0 + zc1) / 2); pl.add(fond);
      const qu = new T.Mesh(new T.BoxGeometry(0.05, 1.3, 0.55), noirM); qu.position.set(0, -0.9, -0.3); pl.add(qu);
      const bulbe = new T.Mesh(new T.SphereGeometry(0.16, 12, 8), noirM); bulbe.scale.set(1, 0.8, 4); bulbe.position.set(0, -1.55, -0.2); pl.add(bulbe);
      const saf = new T.Mesh(new T.BoxGeometry(0.035, 1.1, 0.3), new T.MeshStandardMaterial({ color: 0xf0f0ea, roughness: 0.4 })); saf.position.set(0, -0.15, Lc / 2 - 0.3); pl.add(saf); B.saf = saf;
      const bd = new T.Mesh(new T.CylinderGeometry(0.035, 0.04, 1.6, 10), carb); bd.rotation.x = Math.PI / 2; bd.position.set(0, h(0) + 0.05, -Lc / 2 - 0.55); pl.add(bd);
      const filM = new T.MeshStandardMaterial({ color: 0xc9ced2, metalness: 0.7, roughness: 0.3 });
      for (const sx of [-1, 1]) {
        const zs = [-Lc / 2 + 0.9, -0.6, 0.9, Lc / 2 - 0.35], pts = zs.map(z => new T.Vector3(sx * w((z + Lc / 2) / Lc) * 0.93, h((z + Lc / 2) / Lc) + 0.6, z));
        zs.forEach((z, k) => { const st = new T.Mesh(unitCyl(0.012), filM); lien(st, new T.Vector3(pts[k].x, pts[k].y - 0.6, z), pts[k]); pl.add(st); });
        for (let k = 0; k < 3; k++) { const fl = new T.Mesh(unitCyl(0.004), filM); lien(fl, pts[k], pts[k + 1]); pl.add(fl); }
      }
    } else if (D.ac) {
      // AC75 / AC40 (Charles 21/12 : « beaucoup plus de détails ») : coque « scow » à étrave pleine et bouchain vif, bustle
      // (aileron sous la coque qui ferme le bas de la grand-voile), pont carbone bombé, deux tranchées d'équipage
      // (barreurs derrière, cyclistes devant sur leurs vélos), bras de foil basculants (carénage de pivot, bras profilé,
      // torpille, aile en dièdre négatif avec volets), safran en T, rail d'écoute de foc autovireur.
      const k = Lc / 12.1, Z0 = -Lc / 2;
      const w = s => s < 0.32 ? D.larg * (0.36 + 0.64 * Math.pow(Math.sin(s / 0.32 * Math.PI / 2), 0.8)) : D.larg * (1 - 0.12 * ((s - 0.32) / 0.68) ** 2);
      const d = s => D.prof * Math.sin(Math.min(1, s * 1.15 + 0.08) * Math.PI * 0.86) + 0.04 * k, h = s => D.franc + 0.22 * k * (1 - s) ** 2;
      pl.add(coqueLoft(Lc, w, d, h, blanc)); HC = { L: Lc, w, d, h };
      yPont = D.franc; B.w = w; B.h = h;
      const sDe = z => (z - Z0) / Lc;
      // tranchées : entre 40 et 80 % de la demi-largeur, de l'avant du premier cycliste à l'arrière des barreurs
      const NL = 40, NJ = 20, dz = Lc / NL, pz = D.places, zA = Z0 + Math.floor((Math.min(...pz) - 0.95 * k - Z0) / dz) * dz, zB = Z0 + Math.ceil((Math.max(...pz) + 0.95 * k - Z0) / dz) * dz;
      const pp = [], pi = [];
      const puv = [];
      for (let i = 0; i <= NL; i++) { const s = i / NL, z = Z0 + s * Lc, ww = w(s) * 0.995; for (let j = 0; j <= NJ; j++) { const u = j / NJ * 2 - 1; pp.push(u * ww, h(s) + 0.07 * k * (1 - u * u), z); puv.push(j / NJ, 1 - s); } }
      for (let i = 0; i < NL; i++) for (let j = 0; j < NJ; j++) {
        const zm = Z0 + (i + 0.5) * dz, um = Math.abs(((j + 0.5) / NJ) * 2 - 1);
        if (zm > zA && zm < zB && um > 0.4 && um < 0.8) continue;
        const a = i * (NJ + 1) + j, b = a + NJ + 1; pi.push(a, b, a + 1, a + 1, b, b + 1);
      }
      const pg = new T.BufferGeometry(); pg.setAttribute("position", new T.Float32BufferAttribute(pp, 3)); pg.setAttribute("uv", new T.Float32BufferAttribute(puv, 2)); pg.setIndex(pi); pg.computeVertexNormals();
      const deck = new T.Mesh(pg, new T.MeshStandardMaterial({ color: 0xffffff, map: texPontAC(), roughness: 0.5, side: T.DoubleSide })); deck.receiveShadow = true; pl.add(deck); B.matPont = deck.material;
      const podM = new T.MeshStandardMaterial({ color: 0x15181b, roughness: 0.85 }), sM = (zA + zB) / 2, lT = zB - zA, wT = w(sDe(sM)), prof = 0.55 + 0.3 * k, yF = h(sDe(sM)) - prof;
      for (const sx of [-1, 1]) {
        const xi = 0.4 * wT, xo = 0.8 * wT, add = (gx, gy, gz, x, y, z) => { const m = new T.Mesh(new T.BoxGeometry(gx, gy, gz), podM); m.position.set(x, y, z); m.receiveShadow = true; pl.add(m); };
        add(xo - xi, 0.03, lT, sx * (xi + xo) / 2, yF, sM);                       // fond
        add(0.03, prof + 0.12 * k, lT, sx * xi, yF + prof / 2, sM);               // paroi intérieure
        add(0.03, prof + 0.05 * k, lT, sx * xo, yF + prof / 2, sM);               // paroi extérieure
        for (const zz of [zA, zB]) add(xo - xi, prof + 0.1 * k, 0.03, sx * (xi + xo) / 2, yF + prof / 2, zz);
        // hiloire : liseré clair autour de la tranchée
        const lis = new T.Mesh(new T.BoxGeometry(0.05, 0.03, lT), metal); lis.position.set(sx * xo, h(sDe(sM)) + 0.035 * k, sM); pl.add(lis);
      }
      B.yFond = yF; B.xTr = 0.6 * wT;
      // bustle : aileron long sous la coque (ferme l'écoulement sous la bordure de grand-voile)
      const bu = new T.Shape(), zb0 = -0.24 * Lc, zb1 = 0.42 * Lc, hb = 0.4 * k;
      bu.moveTo(zb0, 0); bu.quadraticCurveTo(zb0 + 0.1 * Lc, -hb, zb0 + 0.24 * Lc, -hb); bu.lineTo(zb1 - 0.1 * Lc, -hb * 0.92); bu.quadraticCurveTo(zb1, -hb * 0.7, zb1, 0); bu.lineTo(zb0, 0);
      const gb = new T.ExtrudeGeometry(bu, { depth: 0.36 * k, bevelEnabled: true, bevelThickness: 0.14 * k, bevelSize: 0.08 * k, bevelSegments: 3, curveSegments: 10 });
      gb.rotateY(-Math.PI / 2); gb.translate(0.18 * k, -0.82 * D.prof, 0);
      const bustle = new T.Mesh(gb, blanc); bustle.castShadow = true; pl.add(bustle);
      // Foils d'AC (Charles 22/12 : « c'est pas des vrais foils ») d'après les vrais : bras monotype courbe (sort à plat du flanc
      // puis plonge), carénage arrière, prolongement symétrique, bulbe lesté pointu avec son éperon vers l'avant, ailes de 3,7 m
      // d'envergure (AC75) effilées et en dièdre négatif, volet sur toute l'envergure en deux tronçons de chaque bord.
      const kb = D.bras / 4.1, aileM = new T.MeshStandardMaterial({ color: 0x2b3036, roughness: 0.28, metalness: 0.55 });   // acier peint
      const voletM = new T.MeshStandardMaterial({ color: 0x4a5057, roughness: 0.3, metalness: 0.6 }), bulbM = new T.MeshStandardMaterial({ color: 0x1b1f23, roughness: 0.22, metalness: 0.6 });
      const repM = new T.MeshStandardMaterial({ color: 0xe9eef0, roughness: 0.5 }), eD = D.envF / 2, zAx = -0.2 * kb;
      const lerpS = (a, b, f) => ({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f, c: a.c + (b.c - a.c) * f, e: a.e + (b.e - a.e) * f });
      // demi-aile : corde 0,62 m à l'emplanture, 0,2 m au bout, bord d'attaque en flèche, extrémité arrondie, dièdre qui se creuse
      const stAile = (sx, env, kc, die) => [0, 0.12, 0.3, 0.5, 0.7, 0.86, 0.95, 0.99, 1].map(v => {
        const c = kc * (0.62 - 0.4 * v) * (v > 0.9 ? Math.sqrt(Math.max(0.06, 1 - ((v - 0.9) / 0.1) ** 2 * 0.94)) : 1);
        return { x: sx * env * v, y: -env * die * (0.75 * v + 0.25 * v * v), z: -0.38 * kc * 0.62 + 0.2 * kc * v * v + (v > 0.9 ? 0.05 * kc * (v - 0.9) * 10 : 0), c, e: 0.13 - 0.03 * v };
      });
      const demiAile = (g, sx, env, kc, die) => {
        const st = stAile(sx, env, kc, die), sg = st.slice(0, 6);
        g.add(foilLoft(st.slice(5), 0, 1, aileM));            // bout d'aile plein, sans volet
        g.add(foilLoft(sg, 0, 0.71, aileM));                  // partie avant fixe
        for (const [i0, i1] of [[0, 2], [2, 5]]) {            // deux tronçons de volet, jeu entre eux et à la charnière
          const A = sg[i0], Bz = sg[i1], part = [lerpS(A, Bz, 0.015)]; for (let i = i0 + 1; i < i1; i++) part.push(sg[i]); part.push(lerpS(A, Bz, 0.985));
          g.add(foilLoft(part, 0.73, 1, voletM, i0 ? 0.05 : 0.09));
        }
        for (const v of [1, 3]) {   // petits carénages des commandes de volet, sous l'aile
          const p = sg[v], a = fuseau([[0, 0.001], [0.25, 0.018 * kc], [0.6, 0.02 * kc], [1, 0.001]], 0.34 * kc, aileM, 8); a.position.set(p.x, p.y - 0.045 * p.c, p.z + 0.5 * p.c); g.add(a);
        }
        const L = lerpS(sg[4], sg[5], 0.5), L2 = lerpS(sg[4], sg[5], 0.62);   // bande claire de repérage près du bout
        g.add(foilLoft([L, L2].map(q => Object.assign({}, q, { e: q.e * 1.06 })), 0, 0.7, repM));
      };
      // bras vu de face : quart de courbe, du pivot (0, 0) au bulbe (0, -bras), ventre vers l'extérieur
      const stBras = sx => { const st = []; for (let i = 0; i <= 14; i++) { const v = i / 14, f = v * v * (3 - 2 * v); st.push({ x: sx * 0.52 * kb * Math.sin(Math.PI * Math.pow(v, 0.8)), y: -D.bras * v, z: zAx - 0.36 * kb + 0.1 * kb * f, c: kb * (0.86 - 0.3 * f), e: 0.2 - 0.07 * f }); } return st; };
      B.brasAC = [-1, 1].map(sx => {
        const car = new T.Mesh(new T.SphereGeometry(1, 20, 12), blanc); car.scale.set(0.26 * k, 0.3 * k, 0.95 * k); car.position.set(sx * D.larg * 0.97, 0.28 * k, -0.04 * Lc); pl.add(car);
        const piv = new T.Group(); piv.position.set(sx * D.larg * 0.98, 0.25 * k, -0.04 * Lc); pl.add(piv);
        const st = stBras(sx);
        piv.add(foilLoft(st, 0, 1, carb));
        // carénage arrière rapporté (bord de fuite allongé), arrêté net avant le prolongement
        piv.add(foilLoft(st.slice(1, 10).map(p => ({ x: p.x, y: p.y, z: p.z + p.c * 0.42, c: p.c * 0.8, e: p.e * 0.95 })), 0.1, 1, noirM));
        // repères de profondeur sur le bras (manchons clairs) et collier de jonction avec le prolongement
        for (const i of [8, 9, 10, 11]) { const a = lerpS(st[i], st[i + 1], 0.1), b = lerpS(st[i], st[i + 1], 0.2); piv.add(foilLoft([a, b].map(p => Object.assign({}, p, { e: p.e * 1.04 })), 0, 0.42, repM)); }
        piv.add(foilLoft([lerpS(st[11], st[12], 0.5), lerpS(st[11], st[12], 0.75)].map(p => ({ x: p.x, y: p.y, z: p.z - 0.012 * kb, c: p.c + 0.024 * kb, e: p.e * 1.15 })), 0, 1, bulbM));
        // axe et brides du pivot, vérin de bascule (visible bras relevé)
        const ax = new T.Mesh(new T.CylinderGeometry(0.13 * k, 0.13 * k, 1.15 * k, 18), metal); ax.rotation.x = Math.PI / 2; piv.add(ax);
        for (const z of [-0.5, 0.5]) { const br = new T.Mesh(new T.CylinderGeometry(0.19 * k, 0.19 * k, 0.07 * k, 18), noirM); br.rotation.x = Math.PI / 2; br.position.z = z * 1.1 * k; piv.add(br); }
        // pied : tout ce qui est sous l'eau (l'aile reste d'équerre avec le prolongement)
        const bas = new T.Group(); bas.position.set(0, -D.bras, zAx); piv.add(bas);
        const bulbe = fuseau([[0, 0.002], [0.05, 0.045 * kb], [0.15, 0.1 * kb], [0.3, 0.145 * kb], [0.45, 0.155 * kb], [0.65, 0.125 * kb], [0.85, 0.06 * kb], [1, 0.004]], 2.1 * kb, bulbM); bulbe.position.z = -1.05 * kb; bulbe.scale.y = 0.85; bas.add(bulbe);
        const eperon = fuseau([[0, 0.002], [0.4, 0.018 * kb], [1, 0.05 * kb]], 0.55 * kb, metal, 10); eperon.position.z = -1.5 * kb; bas.add(eperon);
        const conge = new T.Mesh(new T.SphereGeometry(1, 16, 10), carb); conge.scale.set(0.13 * kb, 0.2 * kb, 0.36 * kb); conge.position.set(0, 0.12 * kb, 0.02 * kb); bas.add(conge);   // congé bras / bulbe
        for (const cx of [-1, 1]) demiAile(bas, cx, eD, kb, 0.24);
        piv.userData.sx = sx; piv.userData.ang = -sx * 0.12; return piv;
      });
      // safran en T : lame très élancée qui s'affine, ogive au croisement, plan porteur effilé en légère flèche avec gouverne
      const hS = D.bras * 0.95, saf = new T.Group(); saf.position.set(0, 0.3 * k, Lc / 2 - 0.3 * k); pl.add(saf); B.saf = saf;
      const stS = []; for (let i = 0; i <= 8; i++) { const v = i / 8; stS.push({ x: 0, y: -hS * v, z: -0.24 * kb + 0.06 * kb * v, c: kb * (0.56 - 0.24 * v), e: 0.14 - 0.03 * v }); }
      saf.add(foilLoft(stS, 0, 1, carb));
      for (const i of [4, 5, 6]) saf.add(foilLoft([lerpS(stS[i], stS[i + 1], 0.1), lerpS(stS[i], stS[i + 1], 0.2)].map(p => Object.assign({}, p, { e: p.e * 1.06 })), 0, 0.42, repM));
      const basS = new T.Group(); basS.position.set(0, -hS, -0.02 * kb); saf.add(basS);
      const ogS = fuseau([[0, 0.002], [0.12, 0.04 * kb], [0.4, 0.06 * kb], [0.75, 0.04 * kb], [1, 0.003]], 0.95 * kb, bulbM, 14); ogS.position.z = -0.5 * kb; basS.add(ogS);
      for (const cx of [-1, 1]) {
        const st = stAile(cx, eD * 0.8, kb * 0.62, 0.03);
        basS.add(foilLoft(st.slice(5), 0, 1, aileM)); basS.add(foilLoft(st.slice(0, 6), 0, 0.68, aileM)); basS.add(foilLoft(st.slice(0, 6), 0.7, 1, voletM, 0.04));
      }
      const tete = new T.Mesh(new T.BoxGeometry(0.3 * k, 0.16 * k, 0.6 * k), noirM); tete.position.set(0, h(1) + 0.06 * k, Lc / 2 - 0.35 * k); pl.add(tete);
      // pied de mât, rail d'écoute du foc autovireur (arc devant le mât)
      const pied = new T.Mesh(new T.CylinderGeometry(0.22 * k, 0.28 * k, 0.12 * k, 16), noirM); pied.position.set(0, h(sDe(D.mat)) + 0.05 * k, D.mat); pl.add(pied);
      const cT0 = new T.Vector3(0, 0, D.foc.tack), rJ = D.foc.pied * 0.92, arc = [];
      for (let q = -6; q <= 6; q++) { const a = q / 6 * 0.42, z = cT0.z + rJ * Math.cos(a), x = rJ * Math.sin(a); arc.push(new T.Vector3(x, h(sDe(z)) + 0.07 * k * (1 - (x / w(sDe(z))) ** 2) + 0.025, z)); }
      const rail = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(arc), 24, 0.025 * k, 6, false), metal); pl.add(rail);
      // postes : barreurs (volant), cyclistes (vélo : selle, boîtier de pédalier, guidon)
      B.pedaliers = [];
      pz.forEach((zz, i) => {
        const sx = i % 2 ? 1 : -1, x = sx * B.xTr;
        if (i >= 2 && Lc < 15) {   // AC40 : pas de cyclistes (batteries) ; régleurs assis devant une console à manette
          const col = new T.Mesh(unitCyl(0.05, 0.08), noirM); lien(col, new T.Vector3(x, yF, zz - 0.6), new T.Vector3(x, yF + 0.82, zz - 0.52)); pl.add(col);
          const tb = new T.Mesh(new T.BoxGeometry(0.42, 0.06, 0.26), noirM); tb.position.set(x, yF + 0.86, zz - 0.52); pl.add(tb);
          for (const dx of [-0.13, 0.13]) { const jy = new T.Mesh(unitCyl(0.018), metal); lien(jy, new T.Vector3(x + dx, yF + 0.88, zz - 0.52), new T.Vector3(x + dx, yF + 1.0, zz - 0.49)); pl.add(jy); }
        } else if (i < 2) {
          const vol = new T.Mesh(new T.TorusGeometry(0.2, 0.025, 6, 20), noirM); vol.position.set(x, yF + 0.95, zz - 0.5); vol.rotation.x = -0.35; pl.add(vol);
          const col = new T.Mesh(unitCyl(0.03), noirM); lien(col, new T.Vector3(x, yF, zz - 0.75), new T.Vector3(x, yF + 0.92, zz - 0.52)); pl.add(col);
        } else {
          const cad = new T.Mesh(unitCyl(0.035), metal); lien(cad, new T.Vector3(x, yF + 0.3, zz - 0.45), new T.Vector3(x, yF + 0.62, zz + 0.02)); pl.add(cad);
          const sel = new T.Mesh(new T.BoxGeometry(0.16, 0.05, 0.28), noirM); sel.position.set(x, yF + 0.64, zz + 0.02); pl.add(sel);
          const box = new T.Mesh(new T.CylinderGeometry(0.09, 0.09, 0.22, 12), noirM); box.rotation.z = Math.PI / 2; box.position.set(x, yF + 0.3, zz - 0.45); pl.add(box);
          const tg = new T.Mesh(unitCyl(0.03), metal); lien(tg, new T.Vector3(x, yF + 0.3, zz - 0.45), new T.Vector3(x, yF + 0.95, zz - 0.72)); pl.add(tg);
          const gui = new T.Mesh(unitCyl(0.022), noirM); lien(gui, new T.Vector3(x - 0.24, yF + 0.95, zz - 0.72), new T.Vector3(x + 0.24, yF + 0.95, zz - 0.72)); pl.add(gui);
          B.pedaliers[i] = new T.Vector3(x, yF + 0.3, zz - 0.45);
        }
      });
      // ---- ultra-détails (Charles 22/12 : « ultra giga méga détaillés ») ----
      {
        const fM = new T.MeshStandardMaterial({ color: 0xb9c0c6, metalness: 0.7, roughness: 0.28 });
        const ledR = new T.MeshStandardMaterial({ color: 0x400808, emissive: 0xc81e1e, emissiveIntensity: 0.6, roughness: 0.4 });
        const ledV = new T.MeshStandardMaterial({ color: 0x083008, emissive: 0x1eb43c, emissiveIntensity: 0.6, roughness: 0.4 });
        const camM = new T.MeshStandardMaterial({ color: 0x0b0c0e, roughness: 0.3, metalness: 0.3 });
        const verre = new T.MeshStandardMaterial({ color: 0x1b2a3a, roughness: 0.05, metalness: 0.8 });
        const bx = (gx, gy, gz, x, y, z, m, par) => { const b = new T.Mesh(new T.BoxGeometry(gx, gy, gz), m); b.position.set(x, y, z); (par || pl).add(b); return b; };
        const cy = (r0, r1, hh, x, y, z, m, rx, rz, par) => { const c = new T.Mesh(new T.CylinderGeometry(r0, r1, hh, 12), m); c.position.set(x, y, z); c.rotation.set(rx || 0, 0, rz || 0); (par || pl).add(c); return c; };
        const fil = (a, b, r, m, par) => { const f = new T.Mesh(unitCyl(r), m); lien(f, a, b); (par || pl).add(f); return f; };
        const yD = (x, z) => h(sDe(z)) + 0.07 * k * (1 - (x / w(sDe(z))) ** 2);   // hauteur du pont en (x, z)
        // bouchain vif et liston de pont (lignes sombres le long de la coque)
        for (const sx of [-1, 1]) {
          const ch = [], li = [];
          for (let i = 0; i <= 24; i++) { const s = 0.01 + i / 24 * 0.98, z = Z0 + s * Lc, ww = w(s), hh = h(s), dd = d(s); ch.push(new T.Vector3(sx * ww * 0.996, hh - 0.3 * (hh + dd), z)); li.push(new T.Vector3(sx * ww * 1.002, hh + 0.005, z)); }
          pl.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(ch), 48, 0.018 * k, 5, false), noirM));
          pl.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(li), 48, 0.025 * k, 5, false), carb));
        }
        // étrave : butée de proue, tambour d'amure du foc, prise de remorquage
        bx(0.28 * k, 0.22 * k, 0.12 * k, 0, h(0) - 0.05 * k, Z0 + 0.03 * k, noirM);
        cy(0.09 * k, 0.11 * k, 0.12 * k, 0, yD(0, D.foc.tack) + 0.06 * k, D.foc.tack, fM);
        cy(0.03 * k, 0.03 * k, 0.16 * k, 0, h(0.02) + 0.05 * k, Z0 + 0.35 * k, fM, Math.PI / 2);
        // trappes de pont et hublots d'inspection
        for (const [zz, l] of [[Z0 + 0.12 * Lc, 0.9], [Z0 + 0.25 * Lc, 0.7], [D.mat + 1.1 * k, 0.6]]) { const tr = bx(0.7 * k, 0.025 * k, l * k, 0, yD(0, zz) + 0.012 * k, zz, camM); }
        for (const sx of [-1, 1]) for (const zz of [Z0 + 0.18 * Lc, Z0 + 0.32 * Lc]) cy(0.09 * k, 0.09 * k, 0.02 * k, sx * 0.45 * w(sDe(zz)), yD(sx * 0.45 * w(sDe(zz)), zz) + 0.01 * k, zz, fM);
        // caméras de télé embarquées (proue, bords des tranchées, poupe) et antennes
        const camera = (x, z, ry, hP) => { const y0 = yD(x, z); fil(new T.Vector3(x, y0, z), new T.Vector3(x, y0 + hP, z), 0.02 * k, noirM); const g = new T.Group(); g.position.set(x, y0 + hP, z); g.rotation.y = ry; pl.add(g); bx(0.16 * k, 0.13 * k, 0.24 * k, 0, 0, 0, camM, g); const o2 = cy(0.05 * k, 0.05 * k, 0.04 * k, 0, 0, -0.13 * k, verre, Math.PI / 2, 0, g); return g; };
        camera(0, Z0 + 0.05 * Lc, 0, 0.35 * k);
        for (const sx of [-1, 1]) { camera(sx * 0.9 * w(sDe(zA - 0.4 * k)), zA - 0.4 * k, Math.PI * 0.9 * -sx, 0.25 * k); camera(sx * 0.8 * w(1), Lc / 2 - 0.35 * k, Math.PI, 0.5 * k); }
        for (const sx of [-1, 1]) fil(new T.Vector3(sx * 0.35 * w(1), h(1), Lc / 2 - 0.25 * k), new T.Vector3(sx * 0.35 * w(1), h(1) + 1.6 * k, Lc / 2 - 0.15 * k), 0.008 * k, noirM);
        // feux de pénalité / statut sur les flancs (comme en Coupe) et feu de poupe
        for (const sx of [-1, 1]) { bx(0.02 * k, 0.12 * k, 1.2 * k, sx * (w(0.9) + 0.012 * k), h(0.9) - 0.18 * k, Z0 + 0.9 * Lc, sx < 0 ? ledR : ledV); bx(0.02 * k, 0.12 * k, 1.2 * k, sx * (w(0.15) + 0.012 * k), h(0.15) - 0.18 * k, Z0 + 0.15 * Lc, sx < 0 ? ledR : ledV); }
        // vérin d'écoute de GV (chariot hydraulique en travers derrière le mât) et rail de bordure
        const zG = D.mat + D.bome * 0.92;
        cy(0.07 * k, 0.07 * k, 0.8 * k, -0.2 * k, yD(0, zG) + 0.09 * k, zG, fM, 0, Math.PI / 2); cy(0.03 * k, 0.03 * k, 0.5 * k, 0.4 * k, yD(0, zG) + 0.09 * k, zG, metal, 0, Math.PI / 2);
        bx(0.08 * k, 0.03 * k, D.bome * 0.85, 0, yD(0, D.mat + D.bome / 2) + 0.02 * k, D.mat + D.bome * 0.5, noirM);
        // pupitres : écrans devant les barreurs et les régleurs, poignées de maintien le long des tranchées
        for (const sx of [-1, 1]) {
          const x = sx * B.xTr;
          for (const zz of pz.filter((_, i) => (i % 2 ? 1 : -1) === sx)) { const e = bx(0.34, 0.22, 0.04, x, yF + 1.12, zz - 0.62, verre); e.rotation.x = -0.4; bx(0.38, 0.26, 0.03, x, yF + 1.12, zz - 0.6, camM).rotation.x = -0.4; }
          const ph = []; for (let i = 0; i <= 8; i++) { const z = zA + 0.2 + i / 8 * (zB - zA - 0.4); ph.push(new T.Vector3(sx * 0.82 * wT, yD(sx * 0.82 * wT, z) + 0.06 * k, z)); }
          pl.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(ph), 24, 0.018, 5, false), fM));
        }
        // transom : drapeau et nation sur le tableau arrière
        const ta = new T.Mesh(new T.PlaneGeometry(w(1) * 1.1, 0.5 * k), new T.MeshStandardMaterial({ map: texCoqueAC(o, cle), transparent: true, roughness: 0.35, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false }));
        ta.position.set(0, h(1) - 0.32 * k, Lc / 2 + 0.012 * k); ta.userData.detail = false; pl.add(ta);
        // tête de mât : instruments (girouette-anémomètre), feu, verrou de drisse ; losanges du mât
        const hM2 = D.hMat;
        if (B.matAC) {
          fil(new T.Vector3(0, hM2, 0), new T.Vector3(0, hM2 + 0.1, -1.4 * k), 0.012 * k, carb, B.matAC);
          bx(0.05 * k, 0.16 * k, 0.12 * k, 0, hM2 + 0.15, -1.45 * k, camM, B.matAC);
          cy(0.04 * k, 0.04 * k, 0.1 * k, 0, hM2 + 0.08, 0, ledV, 0, 0, B.matAC);
          bx(0.14 * k, 0.4 * k, 0.12 * k, 0, hM2 * 0.94, 0.25 * k, camM, B.matAC);
        }
      }
    } else if (!D.cata) {
      // 470 : coque ouverte (cockpit), plage avant, passavants, fond de cockpit, dérive, safran
      const w = s => s < 0.55 ? Math.max(0.02, D.larg * Math.pow(Math.sin(s / 0.55 * Math.PI / 2), 0.62)) : D.larg * (1 - 0.25 * ((s - 0.55) / 0.45) ** 2);
      const d = s => s < 0.5 ? 0.2 * (1 - ((s - 0.5) / 0.55) ** 2) : 0.2 - 0.1 * ((s - 0.5) / 0.5) ** 2, h = s => 0.36 + 0.12 * (1 - s) ** 2;
      pl.add(coqueLoft(Lc, w, d, h, blanc)); HC = { L: Lc, w, d, h };
      yPont = 0.38; B.w = w; B.h = h;
      const fond = new T.Mesh(new T.PlaneGeometry(1.25, 2.9), gris); fond.rotation.x = -Math.PI / 2; fond.position.set(0, 0.06, 0.6); pl.add(fond);
      // plage avant jusqu'au mât + passavants
      const NL = 30, pp = [], pi = [];
      for (let i = 0; i <= NL; i++) { const s = i / NL, z = -Lc / 2 + s * Lc, ww = w(s) * 0.995; for (let j = 0; j <= 8; j++) { const u = j / 8 * 2 - 1; pp.push(u * ww, h(s) + 0.02 * (1 - u * u), z); } }
      for (let i = 0; i < NL; i++) for (let j = 0; j < 8; j++) {
        const zm = -Lc / 2 + (i + 0.5) / NL * Lc, um = ((j + 0.5) / 8) * 2 - 1, ww = w((i + 0.5) / NL);
        if (zm > D.mat + 0.25 && Math.abs(um) * ww < ww - 0.22) continue;
        const a = i * 9 + j, b = a + 9; pi.push(a, b, a + 1, a + 1, b, b + 1);
      }
      const pg = new T.BufferGeometry(); pg.setAttribute("position", new T.Float32BufferAttribute(pp, 3)); pg.setIndex(pi); pg.computeVertexNormals();
      const deck = new T.Mesh(pg, new T.MeshStandardMaterial({ color: 0xf0f2f0, roughness: 0.6, side: T.DoubleSide })); deck.receiveShadow = true; pl.add(deck); B.matPont = deck.material;   // pont teinté comme la coque (skins)
      const der = new T.Mesh(new T.BoxGeometry(0.03, 1.1, 0.42), new T.MeshStandardMaterial({ color: 0xf0f0ea, roughness: 0.4 })); der.position.set(0, -0.45, -0.2); pl.add(der);
      const saf = new T.Mesh(new T.BoxGeometry(0.025, 0.95, 0.26), new T.MeshStandardMaterial({ color: 0xf0f0ea, roughness: 0.4 })); saf.position.set(0, -0.2, Lc / 2 + 0.08); pl.add(saf); B.saf = saf;
      const stick = new T.Mesh(unitCyl(0.016), metal); lien(stick, new T.Vector3(0, 0.42, Lc / 2), new T.Vector3(0, 0.45, Lc / 2 - 1.1)); pl.add(stick);
    } else {
      // Nacra 17 : deux coques fines, trampoline, poutres, foils en J (dérives courbes) et safrans en T
      const w = s => s < 0.4 ? Math.max(0.02, D.larg * Math.pow(Math.sin(s / 0.4 * Math.PI / 2), 0.5)) : D.larg * (1 - 0.15 * ((s - 0.4) / 0.6) ** 2);
      const kF = D.f50 ? 2.3 : 1;   // F50 : coques plus hautes
      const d = s => kF * (0.28 * Math.sin(Math.min(1, s * 1.3 + 0.1) * Math.PI * 0.9) + 0.02), h = s => kF * (0.42 + 0.06 * (1 - s) ** 2);
      HC = { L: Lc, w, d, h };
      for (const sx of [-1, 1]) {
        const c = coqueLoft(Lc, w, d, h, blanc); c.position.x = sx * D.ecart; pl.add(c);
        const g = ILCA.details.grille(6, 34, (i, j) => { const s = j / 34, u = 1 - i / 3; return [sx * D.ecart + u * w(s), h(s) + 0.022 * kF * (1 - u * u), -Lc / 2 + s * Lc]; }), po = new T.Mesh(g, blanc); po.receiveShadow = true; po.castShadow = true; pl.add(po);   // pont bombé (les coques étaient ouvertes sur le dessus)
      }
      yPont = 0.45 * kF; B.w = () => D.ecart + D.larg; B.h = () => 0.46 * kF;
      if (D.f50) {
        // F50 : poutres avant et arrière carénées, plateforme centrale sombre, pods de l'équipage dans les coques,
        // foils en L qui montent / descendent (B.foilsF50), safrans en T sur chaque coque
        const yP = yPont, zA = D.mat, zB = D.mat + 5.6;
        for (const z of [zA, zB]) { const pt = new T.Mesh(new T.BoxGeometry(D.ecart * 2, 0.32, 0.45), carb); pt.position.set(0, yP + 0.05, z); pl.add(pt); }
        const pf = new T.Mesh(new T.BoxGeometry(D.ecart * 2 - 0.9, 0.05, zB - zA - 0.3), new T.MeshStandardMaterial({ color: 0x1c2024, roughness: 0.85 })); pf.position.set(0, yP + 0.08, (zA + zB) / 2); pf.receiveShadow = true; pl.add(pf);
        const podM = new T.MeshStandardMaterial({ color: 0x14171a, roughness: 0.85 });
        for (const sx of [-1, 1]) {
          const pod = new T.Mesh(new T.BoxGeometry(D.larg * 1.2, 0.04, D.places[0] - D.places[D.places.length - 1] + 1.4), podM); pod.position.set(sx * D.ecart, yP + 0.03, (D.places[0] + D.places[D.places.length - 1]) / 2); pl.add(pod);
          const cap = new T.Mesh(new T.BoxGeometry(D.larg * 1.6, 0.12, 0.5), carb); cap.position.set(sx * D.ecart, yP + 0.08, Lc / 2 - 0.3); pl.add(cap);
        }
        // Foils du F50 (Charles 22/12) : depuis 2025, T-foils en titane et carbone à la place des L. Dérive fine et longue,
        // un peu cintrée, aile horizontale effilée en croissant, ogive au croisement ; pas de volet, toute la dérive change d'angle (rake).
        const hF = (ILCA.foils.F50 || {}).mat || 2.6, titM = new T.MeshStandardMaterial({ color: 0x8f969c, roughness: 0.25, metalness: 0.6 }), repM = new T.MeshStandardMaterial({ color: 0xe9eef0, roughness: 0.5 });
        const croissant = (env, c0, die) => { const st = []; for (const v of [-1, -0.98, -0.92, -0.8, -0.6, -0.35, 0, 0.35, 0.6, 0.8, 0.92, 0.98, 1]) { const a = Math.abs(v), c = c0 * Math.sqrt(Math.max(0.012, 1 - Math.pow(a, 2.6))); st.push({ x: env / 2 * v, y: -die * a * a, z: -0.4 * c0 + 0.45 * c0 * a * a, c, e: 0.11 }); } return st; };
        const derive = (y0, y1, c0, c1, cint) => { const st = []; for (let i = 0; i <= 12; i++) { const v = i / 12; st.push({ x: cint * Math.sin(Math.PI * v), y: y0 + (y1 - y0) * v, z: -0.4 * (c0 + (c1 - c0) * v), c: c0 + (c1 - c0) * v, e: 0.13 - 0.02 * v }); } return st; };
        const manchon = (g, st, i, m, u) => g.add(foilLoft([st[i], { x: st[i].x + (st[i + 1].x - st[i].x) * 0.25, y: st[i].y + (st[i + 1].y - st[i].y) * 0.25, z: st[i].z, c: st[i].c, e: st[i].e }].map(p => ({ x: p.x, y: p.y, z: p.z - 0.004, c: p.c + 0.008, e: p.e * 1.06 })), 0, u, m));
        B.foilsF50 = [-1, 1].map(sx => {
          const g = new T.Group(); g.position.set(sx * D.ecart, 0, D.zFoil); pl.add(g);
          const st = derive(yP + 0.55, -hF, 0.5, 0.34, sx * 0.1);
          g.add(foilLoft(st.slice(0, 11), 0, 1, carb)); g.add(foilLoft(st.slice(10), 0, 1, titM));   // bas de dérive en titane
          for (const i of [6, 7, 8, 9]) manchon(g, st, i, repM, 0.4);
          manchon(g, st, 10, noirM, 1);
          const t = new T.Mesh(new T.BoxGeometry(0.2, 0.1, 0.62), noirM); t.position.set(0, yP + 0.56, 0.02); g.add(t);   // tête de dérive (prise du vérin de rake)
          const bas = new T.Group(); bas.position.set(0, -hF, 0); bas.rotation.z = sx * 0.05; g.add(bas);
          bas.add(foilLoft(croissant(2.2, 0.42, 0.1), 0, 1, titM));
          const og = fuseau([[0, 0.002], [0.12, 0.035], [0.4, 0.058], [0.75, 0.035], [1, 0.003]], 0.85, titM, 16); og.position.z = -0.45; bas.add(og);
          const cg = new T.Mesh(new T.SphereGeometry(1, 12, 8), titM); cg.scale.set(0.05, 0.12, 0.2); cg.position.y = 0.06; bas.add(cg);
          g.userData.sx = sx; g.userData.y = 0; return g;
        });
        for (const sx of [-1, 1]) {   // puits de dérive (fixe sur le pont) et safran en T
          const pu = new T.Mesh(new T.BoxGeometry(0.36, 0.1, 0.95), noirM); pu.position.set(sx * D.ecart, yP + 0.06, D.zFoil + 0.03); pl.add(pu);
          const g = new T.Group(); g.position.set(sx * D.ecart, 0, Lc / 2 - 0.35); pl.add(g);
          const st = derive(yP + 0.2, -hF * 0.95, 0.36, 0.22, 0); g.add(foilLoft(st, 0, 1, carb));
          for (const i of [7, 8, 9]) manchon(g, st, i, repM, 0.4);
          const bas = new T.Group(); bas.position.y = -hF * 0.95; g.add(bas);
          bas.add(foilLoft(croissant(1.5, 0.26, 0), 0, 1, titM));
          const og = fuseau([[0, 0.002], [0.15, 0.025], [0.45, 0.04], [1, 0.002]], 0.6, titM, 12); og.position.z = -0.32; bas.add(og);
        }
        B.saf = new T.Group(); pl.add(B.saf);
        // ultra-détails F50 : moulins à café (grinders) dans les pods, vérin d'écoute d'aile sur la poutre arrière, caméras,
        // antennes, feux de statut, liston et bouchain des coques, carénages de poutres, barre d'accouplement des safrans
        const fM = new T.MeshStandardMaterial({ color: 0xb9c0c6, metalness: 0.7, roughness: 0.28 }), camM = new T.MeshStandardMaterial({ color: 0x0b0c0e, roughness: 0.3, metalness: 0.3 });
        const ledR = new T.MeshStandardMaterial({ color: 0x400808, emissive: 0xc81e1e, emissiveIntensity: 0.6 }), ledV = new T.MeshStandardMaterial({ color: 0x083008, emissive: 0x1eb43c, emissiveIntensity: 0.6 });
        const bx = (gx, gy, gz, x, y, z, m) => { const b = new T.Mesh(new T.BoxGeometry(gx, gy, gz), m); b.position.set(x, y, z); pl.add(b); return b; };
        const fil = (a, b, r, m) => { const f = new T.Mesh(unitCyl(r), m); lien(f, a, b); pl.add(f); return f; };
        for (const sx of [-1, 1]) {
          const xc = sx * D.ecart;
          for (const zz of [D.places[3] - 0.45, D.places[4] - 0.45]) {
            fil(new T.Vector3(xc, yP, zz), new T.Vector3(xc, yP + 0.7, zz), 0.06, noirM);
            for (const dx of [-0.18, 0.18]) fil(new T.Vector3(xc, yP + 0.7, zz), new T.Vector3(xc + dx, yP + 0.7, zz + 0.12), 0.015, fM);
          }
          bx(D.larg * 1.4, 0.03, 0.02, xc, yP + 0.03, D.places[D.places.length - 1] - 0.75, fM);
          const ch = [], li = [];
          for (let i = 0; i <= 16; i++) { const s = 0.02 + i / 16 * 0.96, z = -Lc / 2 + s * Lc, ww = w(s), hh = h(s), dd = d(s); for (const cx of [-1, 1]) { (cx < 0 ? ch : li).push(new T.Vector3(xc + cx * ww * 1.003, hh + 0.004, z)); } }
          pl.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(ch), 32, 0.03, 5, false), carb)); pl.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(li), 32, 0.03, 5, false), carb));
          for (const cx of [-1, 1]) bx(0.02, 0.1, 1.0, xc + cx * (w(0.85) + 0.01), yP - 0.2, Lc * 0.35, sx < 0 ? ledR : ledV);
          const cam = bx(0.18, 0.14, 0.26, xc, yP + 0.42, -Lc / 2 + 0.5, camM); fil(new T.Vector3(xc, yP, -Lc / 2 + 0.5), new T.Vector3(xc, yP + 0.35, -Lc / 2 + 0.5), 0.02, noirM);
          fil(new T.Vector3(xc + 0.15, yP, Lc / 2 - 0.4), new T.Vector3(xc + 0.15, yP + 1.4, Lc / 2 - 0.35), 0.008, noirM);
          bx(0.5, 0.05, 0.35, xc, yP + 0.02, -Lc / 2 + 1.4, camM);   // trappe avant
        }
        fil(new T.Vector3(-D.ecart, yP + 0.45, Lc / 2 - 0.55), new T.Vector3(D.ecart, yP + 0.45, Lc / 2 - 0.55), 0.035, carb);   // barre d'accouplement
        fil(new T.Vector3(-1.4, yP + 0.25, zB), new T.Vector3(0.6, yP + 0.25, zB), 0.08, fM); fil(new T.Vector3(0.6, yP + 0.25, zB), new T.Vector3(1.5, yP + 0.25, zB), 0.035, metal);   // vérin d'écoute d'aile
        for (const z of [zA, zB]) for (const sx of [-1, 1]) fil(new T.Vector3(sx * D.larg * 1.2, yP + 0.05, z), new T.Vector3(sx * (D.ecart - D.larg * 1.2), yP + 0.05, z), 0.17, carb);   // carénages ronds des poutres
        const pied = new T.Mesh(new T.CylinderGeometry(0.35, 0.45, 0.25, 16), noirM); pied.position.set(0, yP + 0.2, D.mat); pl.add(pied);   // rotule de l'aile
      } else {
      const tramp = new T.Mesh(new T.PlaneGeometry(D.ecart * 2 - 0.3, 2.4), new T.MeshStandardMaterial({ color: 0x23272b, roughness: 0.9, side: T.DoubleSide }));
      tramp.rotation.x = -Math.PI / 2; tramp.position.set(0, 0.47, 0.4); pl.add(tramp);
      for (const z of [D.mat, 1.6]) { const pt = new T.Mesh(new T.BoxGeometry(D.ecart * 2, 0.1, 0.12), carb); pt.position.set(0, 0.5, z); pl.add(pt); }
      const sh = new T.Shape(); sh.moveTo(0, 0); sh.lineTo(0.13, 0); sh.lineTo(0.13, -1.0); sh.quadraticCurveTo(0.13, -1.25, -0.55, -1.3); sh.lineTo(-0.55, -1.2); sh.quadraticCurveTo(0, -1.12, 0, -0.95); sh.lineTo(0, 0);
      const gJ = new T.ExtrudeGeometry(sh, { depth: 0.025, bevelEnabled: false }); gJ.scale(1, (((ILCA.foils || {})["Nacra 17"] || {}).mat || 1.35) / 1.1, 1); gJ.rotateY(Math.PI / 2);   // foils en J rallongés (Charles)
      for (const sx of [-1, 1]) {
        const j = new T.Mesh(gJ, carb); j.position.set(sx * D.ecart, 0.25, -0.35); j.scale.z = 1; j.rotation.y = sx < 0 ? 0 : Math.PI; j.castShadow = true; pl.add(j);
        const hR = (((ILCA.foils || {})["Nacra 17"] || {}).mat || 1.35) + 0.25; const r = new T.Mesh(new T.BoxGeometry(0.02, hR, 0.16), carb); r.position.set(sx * D.ecart, 0.3 - hR / 2, Lc / 2 - 0.05); pl.add(r);
        const t = new T.Mesh(new T.BoxGeometry(0.6, 0.015, 0.11), carb); t.position.set(sx * D.ecart, -0.7, Lc / 2 - 0.05); pl.add(t);
      }
      B.saf = new T.Group(); pl.add(B.saf);
      }
    }
    B.yPont = yPont;
    // gréement : mât, bôme, haubans, étai, barres de flèche
    const zM = D.mat, hM = D.hMat;
    const kM = D.ac ? D.L / 12.1 : 1;
    const mat = new T.Mesh(new T.CylinderGeometry(0.03 * kM * (D.ac ? 2.2 : 1), 0.045 * kM * (D.ac ? 3 : 1), hM, 10), D.cata || D.ac ? carb : metal); mat.position.set(0, yPont + hM / 2, zM); mat.castShadow = true; pl.add(mat);
    if (D.ac) {
      // mât-aile en D qui tourne avec la voile (la double peau l'enveloppe), têtes de haubans, 3 étages de barres de flèche
      mat.visible = false;
      const gM = new T.CylinderGeometry(0.32, 0.5, hM, 18); gM.scale(0.3 * kM, 1, 0.62 * kM); gM.translate(0, hM / 2, 0);
      const mG = new T.Group(); mG.position.set(0, yPont, zM); pl.add(mG); B.matAC = mG;
      const mm = new T.Mesh(gM, carb); mm.castShadow = true; mG.add(mm);
      for (const f of [0.3, 0.55, 0.78]) for (const sx of [-1, 1]) { const bf = new T.Mesh(unitCyl(0.02 * kM, 0.012 * kM), carb); lien(bf, new T.Vector3(0, yPont + hM * f, zM), new T.Vector3(sx * (0.95 - 0.5 * f) * kM, yPont + hM * f + 0.06, zM + 0.12)); pl.add(bf); }
    }
    const bomeG = new T.Group(); bomeG.position.set(0, yPont + D.hBome, zM); pl.add(bomeG); B.bomeG = bomeG;
    const bome = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, D.bome, 10), D.cata ? carb : metal); bome.rotation.x = Math.PI / 2; bome.position.z = D.bome / 2; bomeG.add(bome);
    if (D.ac || D.aile) bome.visible = false;   // grand-voile « deck sweeper » sans bôme ; aile rigide du F50
    if (D.aile) mat.visible = false;
    const filM = new T.MeshStandardMaterial({ color: 0x8d969b, metalness: 0.7, roughness: 0.3 });
    const yH = yPont + hM * (D.ac ? 0.85 : 0.68), larg = D.cata ? D.ecart + 0.1 : D.larg * (D.ac ? 0.6 : 0.95), zH = zM + 0.25;
    B.hauban = [-1, 1].map(sx => { const m = new T.Mesh(unitCyl(0.004), filM); lien(m, new T.Vector3(0, yH, zM), new T.Vector3(sx * larg, yPont, zH)); pl.add(m); return m; });
    const etai = new T.Mesh(unitCyl(0.004), filM); lien(etai, new T.Vector3(0, yH + 0.05, zM - 0.03), new T.Vector3(0, yPont + 0.05, D.foc.tack)); pl.add(etai);
    if (D.ac) for (const sx of [-1, 1]) {   // bastaques (étais arrière volants) jusqu'aux hanches du bateau
      const bq = new T.Mesh(unitCyl(0.006 * kM), filM); lien(bq, new T.Vector3(0, yPont + hM * 0.8, zM + 0.1), new T.Vector3(sx * D.larg * 0.85, yPont + 0.12, D.L / 2 - 0.5 * kM)); pl.add(bq);
    }
    for (const sx of [-1, 1]) { const bf = new T.Mesh(unitCyl(0.012), metal); lien(bf, new T.Vector3(0, yH * 0.62, zM), new T.Vector3(sx * 0.42, yH * 0.62 + 0.05, zM + 0.15)); pl.add(bf); }
    // détails (Charles 21/12 : « rajoute des détails à tous les supports ») : accastillage, listons, rails, winchs, balcons…
    {
      const Lc = D.L, Z0 = -Lc / 2, sDe = z => (z - Z0) / Lc, liM = new T.MeshStandardMaterial({ color: 0x2b3440, roughness: 0.5 });
      const boite = (gx, gy, gz, x, y, z, m) => { const b = new T.Mesh(new T.BoxGeometry(gx, gy, gz), m); b.position.set(x, y, z); pl.add(b); return b; };
      const fil = (a, b, r, m) => { const f = new T.Mesh(unitCyl(r), m); lien(f, a, b); pl.add(f); return f; };
      const tube = (pts, r, m) => { const g = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), Math.max(8, pts.length * 4), r, 6, false), m); pl.add(g); return g; };
      const winch = (x, y, z) => { const c = new T.Mesh(new T.CylinderGeometry(0.06, 0.075, 0.12, 14), metal); c.position.set(x, y + 0.06, z); pl.add(c); const tp = new T.Mesh(new T.CylinderGeometry(0.035, 0.05, 0.04, 12), noirM); tp.position.set(x, y + 0.14, z); pl.add(tp); };
      const poulie = (x, y, z, r) => { const p = new T.Mesh(new T.CylinderGeometry(r, r, r * 0.7, 10), noirM); p.rotation.z = Math.PI / 2; p.position.set(x, y, z); pl.add(p); };
      // liston de couleur le long du livet (monocoques)
      if (!D.cata && !D.ac) for (const sx of [-1, 1]) {
        const pts = []; for (let i = 1; i <= 16; i++) { const s = 0.02 + i / 16 * 0.97; pts.push(new T.Vector3(sx * B.w(s) * 1.005, B.h(s) - 0.015, Z0 + s * Lc)); }
        tube(pts, 0.018, liM);
      }
      if (cle === "470") {
        boite(0.07, 0.3, 1.05, 0, 0.2, -0.15, blanc);                           // puits de dérive
        boite(1.4, 0.04, 0.2, 0, 0.32, 0.45, gris);                             // banc
        for (const sx of [-1, 1]) {
          boite(0.05, 0.02, 1.5, sx * 0.24, 0.1, 1.0, liM);                     // sangles de rappel
          boite(0.035, 0.025, 0.4, sx * 0.5, 0.36, 0.15, metal);                // rails de foc + chariots
          boite(0.05, 0.04, 0.06, sx * 0.5, 0.385, 0.2, noirM);
          fil(new T.Vector3(sx * 0.8, 0.4, D.mat + 0.25), new T.Vector3(sx * 0.82, 0.3, D.mat + 0.25), 0.012, metal);   // cadènes
        }
        poulie(0, 0.14, 0.95, 0.05); poulie(0, 0.16, 1.85, 0.04);               // palan d'écoute de GV
        const go = new T.Mesh(new T.TorusGeometry(0.09, 0.02, 8, 16), noirM); go.position.set(0, B.h(0.07) - 0.02, Z0 + 0.35); go.rotation.x = 0.4; pl.add(go);   // goulotte de spi
        fil(new T.Vector3(0, 0.45, Lc / 2 - 1.1), new T.Vector3(0.35, 0.55, Lc / 2 - 1.9), 0.01, carb);   // stick
      } else if (D.cata && !D.f50) {
        const yT = 0.47;
        for (const sx of [-1, 1]) {
          boite(0.025, 0.02, 2.4, sx * (D.ecart - 0.16), yT + 0.01, 0.4, liM);   // laçage du trampoline
          fil(new T.Vector3(0, 0.95, D.foc.tack + 0.25), new T.Vector3(sx * D.ecart, 0.5, Z0 + 0.25), 0.005, filM);   // pattes d'oie d'étai
          fil(new T.Vector3(0, 0.18, D.mat), new T.Vector3(sx * D.ecart, 0.45, Z0 + 0.25), 0.004, filM);   // sous-barbe
          boite(0.08, 0.05, 0.22, sx * D.ecart, 0.47, -0.35, noirM);           // têtes de puits de foil
          fil(new T.Vector3(sx * D.ecart, 0.55, Lc / 2 - 0.1), new T.Vector3(sx * D.ecart, 0.6, Lc / 2 - 0.55), 0.015, carb);   // barres
          for (let q = 0; q < 6; q++) boite(0.12, 0.006, 0.03, sx * D.ecart, 0.5, Z0 + 0.6 + q * 0.12, liM);   // antidérapant des étraves
        }
        fil(new T.Vector3(0, 0.5, D.mat), new T.Vector3(0, 0.18, D.mat), 0.02, carb);   // martingale
        fil(new T.Vector3(-D.ecart, 0.6, Lc / 2 - 0.55), new T.Vector3(D.ecart, 0.6, Lc / 2 - 0.55), 0.014, carb);   // barre d'accouplement
        boite(D.ecart * 1.6, 0.03, 0.06, 0, 0.58, 1.6, metal); boite(0.1, 0.06, 0.1, 0.3, 0.62, 1.6, noirM);   // rail et chariot d'écoute
        fil(new T.Vector3(0, 0.55, D.mat), new T.Vector3(0, 0.6, D.mat + 0.35), 0.015, metal);   // bras de rotation du mât
      } else if (D.quille) {
        const zc0 = D.places[D.places.length - 1] + 0.3, zR0 = D.mat - (cle === "J80" ? 1.6 : 1.3), lR = zc0 - zR0 - 0.15, yR = B.h(sDe(zR0)) + 0.1;
        boite(D.larg * 1.05, 0.2, lR, 0, yR, zR0 + lR / 2, blanc);              // rouf
        for (const sx of [-1, 1]) boite(0.01, 0.08, lR * 0.6, sx * D.larg * 0.526, yR + 0.02, zR0 + lR * 0.45, noirM);   // hublots
        boite(0.55, 0.04, 0.6, 0, yR + 0.12, zR0 + lR - 0.4, noirM);           // capot coulissant
        for (const sx of [-1, 1]) { winch(sx * D.larg * 0.42, yR + 0.1, zR0 + lR - 0.25); winch(sx * D.larg * 0.8, B.h(sDe(zc0 + 0.6)) + 0.02, zc0 + 0.6); }
        boite(D.larg * 1.3, 0.04, 0.07, 0, 0.36, zc0 + 0.9, metal);            // rail de GV dans le cockpit
        fil(new T.Vector3(0, B.h(1) + 0.15, Lc / 2 - 0.3), new T.Vector3(0, B.h(1) + 0.4, Lc / 2 - 1.5), 0.022, carb);   // barre franche
        fil(new T.Vector3(0, yPont + hM, zM + 0.05), new T.Vector3(0, B.h(1) + 0.05, Lc / 2 - 0.08), 0.004, filM);   // pataras
        const fM = new T.MeshStandardMaterial({ color: 0xc9ced2, metalness: 0.7, roughness: 0.3 });
        const yb = s => B.h(s) + 0.62, pulpit = [], balcon = [];   // balcons avant et arrière
        for (let q = 0; q <= 8; q++) { const a = (q / 8 - 0.5) * 2.4, s = 0.04 + 0.05 * Math.cos(a / 2); pulpit.push(new T.Vector3(Math.sin(a) * B.w(0.13) * 0.85, yb(s), Z0 + 0.2 + 0.7 * (1 - Math.cos(a / 1.2)))); }
        tube(pulpit, 0.014, fM);
        for (let q = 0; q <= 8; q++) { const u = q / 8 * 2 - 1; balcon.push(new T.Vector3(u * B.w(0.97) * 0.9, yb(0.97), Lc / 2 - 0.12)); }
        tube(balcon, 0.014, fM);
        for (const sx of [-1, 1]) for (const z of [Z0 + 0.35, Lc / 2 - 0.12]) fil(new T.Vector3(sx * B.w(sDe(z)) * 0.85, B.h(sDe(z)), z), new T.Vector3(sx * B.w(sDe(z)) * 0.85, yb(sDe(z)), z), 0.012, fM);
      }
    }
    // voiles : grand-voile (texture numéro), foc, spi / gennaker
    const matGV = new T.MeshStandardMaterial({ color: 0xffffff, map: texVoileDouble(o, cle), roughness: D.ac || D.aile ? 0.45 : 0.75, side: T.DoubleSide, emissive: 0x1d1d1d });
    if (HC) ILCA.details.double(B, pl, o, HC, D);   // déco de coque et accastillage (js/details.js)
    B.gv = grilleVoile(12, 20, matGV, pl); B.voile = B.gv.mesh;
    if (D.ac || D.aile) {   // AC : deuxième peau de la grand-voile ; F50 : épaisseur de l'aile ; la peau tournée vers tribord prend la texture retournée (numéro lisible des deux bords)
      B.matGV = matGV; B.matGVm = matGV.clone(); B.gv2 = grilleVoile(12, 20, B.matGVm, pl); miroirGV(B);
    }
    B.foc = grilleVoile(8, 12, new T.MeshStandardMaterial({ map: ILCA.details.texFoc(o, cle), roughness: 0.72, side: T.DoubleSide, emissive: 0x1d1d1d }), pl);
    B.spi = grilleVoile(10, 12, new T.MeshStandardMaterial({ map: ILCA.details.texSpi(o, cle), roughness: 0.6, side: T.DoubleSide, emissive: 0x111111 }), pl);
    B.tangon = new T.Mesh(unitCyl(0.022), metal); pl.add(B.tangon);
    B.yH = yH;
    // équipage : barreur (gilet du joueur) et équipier ; trapèzes
    const fB = {}, fE = {};
    const oE = Object.assign({}, o, { coiffe: D.ac || D.f50 || D.cata ? "casque" : "casquette", equip: D.ac || D.f50 ? "radio" : D.quille ? "" : "harnais", rang: 0 });
    riderFoil(fB, pl, oE); riderFoil(fE, pl, Object.assign({}, oE, { gilet: o.gilet2 != null ? o.gilet2 : o.gilet, rang: 1 }), fB);
    for (const k of ["matCasq", "matLun", "matNeo", "matPant", "matJambe", "matDet", "matDetG", "matDoss"]) B[k] = fB[k];
    B.M = fB.M; B.matGilet = fB.matGilet; B.ME = fE.M; B.matGilet2 = fE.matGilet;
    B.autres = [];   // quillards : équipiers en plus (régleur, N1, N2)
    for (let k = 2; k < (D.places || []).length; k++) { const f = {}; riderFoil(f, pl, Object.assign({}, oE, { gilet: o.gilet2 != null ? o.gilet2 : o.gilet, rang: k }), fB); B.autres.push(f.M); f.matGilet.color = B.matGilet2.color; f.M.matGilet = f.matGilet; }
    if (D.ac || D.f50) {
      // casques équipés d'une caméra et d'une radio ; têtière et planche de point d'écoute, penons de chute, écoute de foc
      const cM = new T.MeshStandardMaterial({ color: 0x0b0c0e, roughness: 0.3 });
      for (const M of [B.M, B.ME].concat(B.autres)) { const cb = new T.Mesh(new T.BoxGeometry(0.05, 0.04, 0.07), cM); cb.position.set(0, 0.9, -0.02); M.torse.add(cb); const an = new T.Mesh(unitCyl(0.004), cM); an.scale.y = 0.18; an.position.set(0.08, 0.92, 0.04); M.torse.add(an); }
      const kV = D.L / 12.1, pM = [new T.MeshBasicMaterial({ color: 0xd8262b, side: T.DoubleSide }), new T.MeshBasicMaterial({ color: 0x2bb44a, side: T.DoubleSide })];
      B.acV = {
        tetiere: new T.Mesh(new T.BoxGeometry(0.06 * kV, 0.35 * kV, 0.7 * kV), cM), point: new T.Mesh(new T.BoxGeometry(0.08 * kV, 0.3 * kV, 0.4 * kV), cM),
        focPt: new T.Mesh(new T.BoxGeometry(0.05 * kV, 0.18 * kV, 0.22 * kV), cM), ecFoc: new T.Mesh(unitCyl(0.012 * kV), new T.MeshStandardMaterial({ color: 0xd9d4c4, roughness: 0.8 })),
        penons: [0.3, 0.5, 0.7, 0.88].map((v, q) => { const m = new T.Mesh(new T.PlaneGeometry(0.06 * kV, 0.45 * kV), pM[q % 2]); m.geometry.translate(0, -0.22 * kV, 0); m.userData.v = v; m.userData.detail = true; return m; })
      };
      for (const m of [B.acV.tetiere, B.acV.point, B.acV.focPt, B.acV.ecFoc].concat(B.acV.penons)) pl.add(m);
    }
    const trapM = new T.MeshStandardMaterial({ color: 0x8d969b, roughness: 0.4 });
    B.trap = [0, 1].map(() => { const m = new T.Mesh(unitCyl(0.004), trapM); pl.add(m); return m; });
    fusionnerStatiques(B);   // pièces fixes de même matière fusionnées (beaucoup plus de détails sans exploser les appels de dessin)
    if (o.fantome) root.traverse(q => {
      if (!q.isMesh) return;
      q.material = q.material.clone(); q.material.transparent = true; q.material.opacity = 0.32; q.material.depthWrite = false; q.castShadow = false; q.receiveShadow = false;
    });
    scene.add(root);
    B.matCoque = blanc;
    return B;
  }
  function majDouble(B, s, t, dt, loin) {
    const D = B.D, fx = Math.sin(s.cap), fz = -Math.cos(s.cap), sx = Math.cos(s.cap), sz = Math.sin(s.cap), surf = loin ? R.hauteur : R.surface;
    const yAv = surf(s.x + fx * D.L * 0.4, s.z + fz * D.L * 0.4, t), yAr = surf(s.x - fx * D.L * 0.4, s.z - fz * D.L * 0.4, t);
    const lw = D.cata ? D.ecart : 0.7, yTr = surf(s.x + sx * lw, s.z + sz * lw, t), yBa = surf(s.x - sx * lw, s.z - sz * lw, t);
    const foilB = D.cata || D.ac, vol = foilB ? S.clamp(s.vol != null ? s.vol : 0, 0, 1) : 0, lisse = vol * vol * (3 - 2 * vol);
    poserCoque(B, s, t, dt, 0.3 * (yAv + yAr) + 0.2 * (yTr + yBa), Math.atan2(yAv - yAr, D.L * 0.8) * (1 - 0.25 * lisse) + lisse * 0.02, lisse);
    B.rollW += (Math.atan2(yTr - yBa, lw * 2) * (1 - 0.4 * lisse) - B.rollW) * Math.min(1, dt * 8);
    const side = s.coteBome || 1, ws = -side, ch = s.chavire ? 1 : 0;
    // gîte : la physique du dériveur (470) ; le cata vole à plat (un peu de gîte au vent en vol) et chavire sur le flanc
    const th = D.ac ? (ch ? side * Math.min(0.5, (s.tChute || 2) * 0.3) : -side * 0.05 * lisse) : D.cata ? (ch ? side * Math.min(1.4, (s.tChute || 2) * 0.9) : -side * 0.06 * lisse) : s.th * s.coteBome;
    B.root.position.set(s.x, B.bobY - (D.quille ? 0.1 : 0.06) + (ch && D.cata ? Math.min(1.2, (s.tChute || 2)) * 0.6 : 0), s.z);
    if (s.phi != null && ch) { const e = 0.5 * 8.2, dq = side * e * (1 - Math.cos(s.phi)); B.root.position.set(s.x + sx * dq, B.bobY + e * Math.sin(s.phi) * 0.97, s.z + sz * dq); }   // couché : il pivote sur la coque qui flotte
    B.root.rotation.set(B.pitchS - Math.min(0.04, s.v * 0.005) - (ch && D.ac ? 0.12 : 0), -s.cap, -(s.phi != null && ch ? side * s.phi : th) + 0.6 * B.rollW);   // AC : gros plongeon, étrave dans l'eau
    B.pl.position.y = (foilB ? ((ILCA.foils && (ILCA.foils[B.double] || ILCA.foils["Nacra 17"]) || {}).hauteurVol || 0.95) : 0.95) * lisse;
    if (B.foilsF50) for (const g of B.foilsF50) {   // F50 : foil au vent remonté en vol, foil sous le vent descendu
      const cible = g.userData.sx === -side && lisse > 0.3 && !ch ? 1.65 : 0;
      g.userData.y += (cible - g.userData.y) * Math.min(1, dt * 1.5); g.position.y = g.userData.y;
    }
    if (B.brasAC) for (const piv of B.brasAC) {   // bras au vent relevé hors de l'eau en vol, bras sous le vent dans l'eau ; posés : les deux dedans
      const auVent = piv.userData.sx === -side, cible = auVent && lisse > 0.3 && !ch ? piv.userData.sx * 2.5 : -piv.userData.sx * 0.12;
      piv.userData.ang += (cible - piv.userData.ang) * Math.min(1, dt * 1.6); piv.rotation.z = piv.userData.ang;
    }
    if (loin && (nImg + (B.o.id || 0)) % 4 !== 0 && B._ok) return;
    B._ok = true;
    const yP = B.yPont, zM = D.mat, hM = D.hMat;
    // grand-voile (même réglage que la bôme de l'ILCA)
    const pf = s.tPompe != null ? Math.max(0, 1 - (s.t - s.tPompe) / 0.45) : 0, pompe = Math.sin(pf * Math.PI);
    const bv = (s.bomeVis != null && !(D.cata && s.AWA != null) ? s.bomeVis : side * S.clamp(Math.abs(s.AWA || 40) - 18, 4, 80)) * D2R;
    const b0 = bv - side * Math.min(Math.abs(bv) * 0.4, 14 * pompe * D2R);
    B.bomeG.rotation.y = b0;
    const fas = D.aile ? 0 : S.clamp((10 - (s.incidence != null ? s.incidence : 15)) / 9, 0, 1), depth = D.aile ? 0.07 : 0.1 * (1 - 0.7 * fas);   // aile rigide : ne faseye pas
    const yB = yP + D.hBome, luff = hM - D.hBome - 0.25;
    const GV = B.gv, G2 = B.gv2, kM = D.ac ? D.L / 12.1 : 1; let k = 0;
    if (B.matAC) B.matAC.rotation.y = b0 * 0.85;   // le mât-aile tourne avec la voile
    for (let iv = 0; iv <= GV.NV; iv++) {
      const v = iv / GV.NV, y = yB + v * luff, c = D.aile ? D.bome * (1 - 0.55 * v) : Math.max(0.06 * (D.ac ? 6 : 1), D.bome * (1 - v) * (1 + 0.5 * v) * (D.cata || D.ac ? (1 + 0.25 * v) : 1) * (1 - 0.2 * v * v));
      const b = b0 + side * (D.aile ? 5 : 9) * D2R * Math.pow(v, 1.1), dx = Math.sin(b), dz = Math.cos(b), nx = side * Math.cos(b), nz = -side * Math.sin(b);
      for (let iu = 0; iu <= GV.NU; iu++) {
        const u = iu / GV.NU; let dep = c * depth * profil(u, 0.45) * (iu ? 1 : 0);
        if (D.aile && u > 0.6) dep += (u - 0.6) * c * 0.32;   // F50 : volet braqué sous le vent (aile en deux éléments)
        if (fas > 0) dep += fas * 0.1 * Math.sin(t * 15 + u * 10 + v * 7) * u * (0.4 + v);
        // double peau (AC) : les deux faces s'écartent autour du mât-aile et se rejoignent vers la chute
        const ep = G2 ? (side > 0 ? -1 : 1) * (D.aile ? 0.3 * (1 - 0.5 * v) * Math.pow(1 - u, 1.2) * (u < 0.04 ? Math.sqrt(u / 0.04) : 1) : 0.15 * kM * Math.pow(1 - u, 1.6) * (1 - 0.45 * v)) : 0;   // la peau tournée vers tribord porte la texture retournée
        const px = dx * u * c, pz = zM + dz * u * c;
        if (G2) { G2.sp[k] = px + nx * (dep - ep); G2.sp[k + 1] = y; G2.sp[k + 2] = pz + nz * (dep - ep); }
        GV.sp[k++] = px + nx * (dep + ep); GV.sp[k++] = y; GV.sp[k++] = pz + nz * (dep + ep);
      }
    }
    GV.sg.attributes.position.needsUpdate = true; GV.sg.computeVertexNormals();
    if (G2) {
      G2.sg.attributes.position.needsUpdate = true; G2.sg.computeVertexNormals();
      if (B.matGV !== GV.mesh.material) { B.matGV = GV.mesh.material; B.matGVm = G2.mesh.material = B.matGV.clone(); B._imGV = null; }   // matière remplacée (fantôme)
      if (B.matGV.map && B._imGV !== B.matGV.map.image) miroirGV(B);   // numéro / nation changés
      B.matGVm.color.copy(B.matGV.color);
    }
    // spi (470) / gennaker (Nacra) au portant ; foc sinon (le foc reste établi sous spi sur le 470)
    const aT = Math.abs(s.TWA || 0), spiOn = D.ac || D.f50 ? false : s.spi != null ? !!s.spi && !ch : !ch && aT > (D.cata ? 100 : 105) && (s.TWS || 10) > 3;
    B.spiV = (B.spiV || 0) + ((spiOn ? 1 : 0) - (B.spiV || 0)) * Math.min(1, dt * 1.5);
    const sv = B.spiV;
    const tack = new T.Vector3(0, yP + 0.05, D.foc.tack), head = new T.Vector3(0, B.yH, zM - 0.05);
    const ja = side * S.clamp(Math.abs(bv / D2R) * 0.55, 8, 40) * D2R, jd = new T.Vector3(Math.sin(ja), 0, Math.cos(ja)), jn = new T.Vector3(side * Math.cos(ja), 0, -side * Math.sin(ja));
    const F = B.foc; k = 0;
    for (let iv = 0; iv <= F.NV; iv++) {
      const v = iv / F.NV, base = tack.clone().lerp(head, v), c = D.foc.pied * (1 - v) * (1 - (D.cata ? 0.9 * sv : 0));
      for (let iu = 0; iu <= F.NU; iu++) {
        const u = iu / F.NU, dep = c * 0.12 * profil(u, 0.4) * (iu ? 1 : 0) + fas * 0.05 * Math.sin(t * 17 + u * 9) * u;
        F.sp[k++] = base.x + jd.x * u * c + jn.x * dep; F.sp[k++] = base.y; F.sp[k++] = base.z + jd.z * u * c + jn.z * dep;
      }
    }
    F.sg.attributes.position.needsUpdate = true; F.sg.computeVertexNormals();
    if (B.acV) {
      // têtière, point d'écoute (planche de bordure), penons qui flottent sur la chute, point d'écoute et écoute du foc
      const A = B.acV, P = (G, iu, iv, out) => { const q = (iv * (G.NU + 1) + iu) * 3; return out.set(G.sp[q], G.sp[q + 1], G.sp[q + 2]); }, v1 = tmpV[12], v2 = tmpV[13];
      P(GV, 0, GV.NV, v1); A.tetiere.position.copy(v1); A.tetiere.rotation.y = b0;
      P(GV, GV.NU, 0, v1); A.point.position.copy(v1); A.point.rotation.y = b0;
      for (const m of A.penons) {
        const iv = Math.round(m.userData.v * GV.NV); P(GV, GV.NU, iv, v1); P(GV, GV.NU - 1, iv, v2);
        m.position.copy(v1); m.rotation.set(Math.PI / 2 + 0.25 * Math.sin(t * 13 + iv), Math.atan2(v1.x - v2.x, v1.z - v2.z), 0.3 * Math.sin(t * 9 + iv * 2));
      }
      P(F, F.NU, 0, v1); A.focPt.position.copy(v1); A.focPt.rotation.y = ja;
      lien(A.ecFoc, v1, v2.set(v1.x * 0.85, yP + 0.08, v1.z + 0.35));
    }
    const SP = B.spi; SP.mesh.visible = sv > 0.02; B.tangon.visible = sv > 0.3 && !D.cata;
    if (SP.mesh.visible) {
      // amure : bout du tangon au vent (470) ou bout-dehors dans l'axe (Nacra) ; point d'écoute sous le vent ; tête en haut du mât
      const spT = D.asym ? new T.Vector3(0, yP + 0.25, D.foc.tack - 1.35) : D.cata ? new T.Vector3(0, yP + 0.2, D.foc.tack - 1.2) : new T.Vector3(ws * 1.0, yP + 1.0, zM - 1.6);
      const spH = new T.Vector3(0, yP + hM * (D.cata || D.asym ? 0.95 : 0.92) * sv + yP * (1 - sv), zM - 0.25);
      const spC = D.asym ? new T.Vector3(side * D.larg * 1.6, yP + 1.3, zM + 2.4) : new T.Vector3(side * (D.cata ? 1.7 : 1.7), yP + (D.cata ? 0.9 : 1.2), zM + (D.cata ? 0.3 : 0.9));
      if (!D.cata) lien(B.tangon, new T.Vector3(0, yP + 1.2, zM), spT);
      k = 0;
      for (let iv = 0; iv <= SP.NV; iv++) {
        const v = iv / SP.NV, eT = spT.clone().lerp(spH, v), eC = spC.clone().lerp(spH, Math.pow(v, 0.85));
        for (let iu = 0; iu <= SP.NU; iu++) {
          const u = iu / SP.NU, p = eT.clone().lerp(eC, u), bal = 1.1 * sv * Math.sin(Math.PI * u) * Math.sin(Math.PI * Math.min(1, v * 0.9 + 0.08));
          p.z -= bal * 0.9; p.x += side * bal * 0.35; p.y += bal * 0.1;
          SP.sp[k++] = p.x; SP.sp[k++] = p.y; SP.sp[k++] = p.z;
        }
      }
      SP.sg.attributes.position.needsUpdate = true; SP.sg.computeVertexNormals();
    }
    // équipage : au trapèze dans la brise (équipier du 470, les deux sur le Nacra), au rappel sinon ; rentré au portant ; à l'eau quand on chavire
    const dtE = loin ? dt * 4 : dt, W = travail(B, s, dtE), hisse = !ch && !D.ac && !D.f50 && (spiOn ? sv < 0.93 : sv > 0.07);   // hisse : on envoie ou on affale le spi
    const tws = s.TWS || 10, ouvert = S.clamp((aT - 95) / 50, 0, 1), puiss = S.clamp((tws - 5) / 9, 0, 1) * (1 - 0.85 * ouvert);
    const trapE = !ch && !hisse && tws > (D.cata ? 8 : 10.5) && aT < (D.cata ? 160 : tws > 18 ? 135 : 112), trapB = !ch && D.cata && tws > 10 && aT < 160;
    const bordX = D.cata ? D.ecart + D.larg * 0.8 : D.larg * 0.9, yBord = yP + (D.cata ? 0.02 : 0);
    const poser = (M, zz, trap, avant, iT) => {
      const barreur = M === B.M, tire = hisse && !barreur; let hip, lean, pAv, pAr, yaw = Math.atan2(-side, avant);
      if (ch) { hip = new T.Vector3(ws * (bordX + 0.6), -0.5, zz); lean = 0.9; pAv = hip.clone().add(new T.Vector3(0.1, -0.7, -0.2)); pAr = hip.clone().add(new T.Vector3(-0.1, -0.75, 0.2)); }
      else if (tire) {
        // debout au pied du mât : il hisse (ou affale) le spi à la drisse
        const yF = D.cata ? yBord : 0.12; lean = -0.05; yaw = 0; hip = new T.Vector3(ws * 0.16, yF + 0.84, zM + 0.62);
        pAv = new T.Vector3(ws * 0.02, yF, zM + 0.5); pAr = new T.Vector3(ws * 0.32, yF, zM + 0.72);
      } else if (trap) {
        // debout sur le bord, corps presque à l'horizontale au bout du fil
        lean = 1.25 + 0.15 * puiss; hip = new T.Vector3(ws * (bordX + 0.62), yBord + 0.62, zz);
        pAv = new T.Vector3(ws * bordX, yBord, zz - 0.22); pAr = new T.Vector3(ws * bordX, yBord, zz + 0.26);
      } else {
        // assis au rappel sur le bord, pieds sous les sangles ; au portant il rentre et se redresse
        lean = 0.35 * (1 - 0.7 * ouvert) + 0.75 * puiss; hip = new T.Vector3(ws * (bordX - 0.02 - 0.16 * ouvert + 0.25 * Math.sin(lean)), yBord + 0.08, zz);
        const yF = D.cata ? yBord : 0.1;
        pAv = new T.Vector3(ws * (bordX - 0.6 - 0.1 * ouvert), yF, zz - 0.25); pAr = new T.Vector3(ws * (bordX - 0.55 - 0.1 * ouvert), yF, zz + 0.2);
      }
      const Q = poseDouce(M, dtE, hip, lean, yaw, pAv, pAr, ch ? 9 : 4); lean = Q.lean; yaw = Q.yaw;
      // mains devant la poitrine (repère du corps) : l'écoute dans l'une, le stick ou le bout de réglage dans l'autre
      corpsE.set(lean, yaw, 0); const cy = 0.02 * Math.sin(t * 1.7 + zz);
      const hAv = ch ? hip.clone().add(new T.Vector3(ws * -0.3, 0.6, -0.3)) : new T.Vector3(ws * 0.13, 0.36 + cy, -0.4).applyEuler(corpsE).add(hip);
      const hAr = ch ? hip.clone().add(new T.Vector3(ws * -0.3, 0.6, 0.1)) : new T.Vector3(-ws * 0.15, 0.24 - cy, -0.36).applyEuler(corpsE).add(hip);
      const G = ch ? null : tire ? { a: 1, sens: 1, ph: W.ph * 1.2, drisse: true } : barreur ? { a: W.a, sens: W.sens, ph: W.ph, seul: true } : { a: Math.max(W.a, 0.4 * sv), sens: W.a > 0.3 ? W.sens : 1, ph: W.a > 0.3 ? W.ph : t * 2.2 };   // sous spi, l'équipier règle sans arrêt
      poseRider({ M }, hip, lean, yaw, pAv, pAr, hAv, hAr, side, G);
      const tr = B.trap[iT]; tr.visible = !!trap && Q.lean > 0.9;
      if (tr.visible) { const cro = tmpV[10].set(0, 0.08, -0.17).applyMatrix4(M.torse.matrix).clone(); lien(tr, cro, new T.Vector3(0, B.yH - 0.1, zM)); }
      // écoute de la main avant à sa poulie, stick de la main arrière à la barre (barreur) ou bout de spi (équipier)
      M.bouts[0].visible = M.bouts[1].visible = !ch;
      if (!ch) {
        lien(M.bouts[0], hAv, tire ? tmpV[13].set(0, yP + 2.6, zM + 0.06) : barreur ? (D.cata ? tmpV[13].set(ws * 0.3, 0.63, 1.6) : tmpV[13].set(0, 0.17, 0.95)) : (D.cata ? tmpV[13].set(ws * 0.72, 0.6, D.mat + 0.1) : tmpV[13].set(ws * 0.5, 0.42, 0.2)));
        lien(M.bouts[1], hAr, barreur ? (D.cata ? tmpV[14].set(ws * 0.2, 0.6, D.L / 2 - 0.55) : tmpV[14].set(0, 0.45, D.L / 2 - 1.1)) : (D.cata ? tmpV[14].set(0, 0.52, D.mat + 0.1) : tmpV[14].set(0, 0.4, D.mat + 0.15)));
        if (barreur) M.bouts[1].scale.x = M.bouts[1].scale.z = 2.2;   // le stick est une vraie barre, pas un bout
      }
    };
    if (D.f50) {
      // F50 : les 6 équipiers dans les pods de la coque au vent (ils traversent à chaque virement), assis bas ;
      // barreur et régleur d'aile derrière, grinders qui moulinent devant
      const liste = [B.M, B.ME].concat(B.autres), yP = B.yPont, xC = ws * D.ecart;
      B.phG = (B.phG || 0) + dtE * (3 + 8 * W.a);   // les grinders moulinent doucement, et à fond quand on règle l'aile
      liste.forEach((M, i) => {
        const zz = D.places[i], dx = (i % 2 ? 0.16 : -0.16), x = xC + dx, gr = i >= 3, regl = i === 1, ph = B.phG + i;
        const hip = new T.Vector3(x, yP + 0.25, zz), lean = gr ? -0.55 : -0.2;
        const pAv = new T.Vector3(x - 0.1, yP - 0.05, zz - 0.55), pAr = new T.Vector3(x + 0.1, yP - 0.05, zz - 0.5);
        const Q = poseDouce(M, dtE, hip, lean, 0, pAv, pAr, 2.4 - 0.12 * i), course = Q.haut;   // au virement, ils courent sur le filet l'un après l'autre
        const cx = gr ? 0.12 * Math.cos(ph) : 0, cy = gr ? 0.12 * Math.sin(ph) : 0;
        if (course > 0.05) { hip.y += 0.35 * course; const f = 0.35 * course * Math.sin(t * 13 + i); pAv.x += f; pAr.x -= f; pAv.z += 0.45 * course; pAr.z += 0.45 * course; }
        const hAv = new T.Vector3(hip.x - 0.15, hip.y + 0.4 + cy, hip.z - 0.5 + cx), hAr = new T.Vector3(hip.x + 0.15, hip.y + 0.4 - cy, hip.z - 0.5 - cx);
        poseRider({ M }, hip, Q.lean, 0, pAv, pAr, hAv, hAr, side, regl && course < 0.3 ? W : null);
        M.bouts[0].visible = M.bouts[1].visible = false;
      });
      B.trap[0].visible = B.trap[1].visible = false;
    } else if (D.ac) {
      // AC75 / AC40 : équipiers dans les tranchées (seuls casques et épaules dépassent) : barreurs assis au volant,
      // cyclistes penchés sur le guidon, les pieds sur les pédales qui tournent (plus vite quand ça pompe)
      const liste = [B.M, B.ME].concat(B.autres), yF = B.yFond;
      B.phPed = (B.phPed || 0) + dt * (s.tPompe != null && s.t - s.tPompe < 1.2 ? 14 : 6 + 9 * W.a);
      liste.forEach((M, i) => {
        const zz = D.places[i], sxk = i % 2 ? 1 : -1, x = sxk * B.xTr, cyc = i >= 2 && !!B.pedaliers[i];
        let hip, lean, pAv, pAr, hAv, hAr;
        if (!cyc) {
          hip = new T.Vector3(x, yF + 0.55, zz); lean = -0.15;
          pAv = new T.Vector3(x - 0.12, yF + 0.02, zz - 0.55); pAr = new T.Vector3(x + 0.12, yF + 0.02, zz - 0.5);
          const vr = (s.barre || 0) * 0.12; hAv = new T.Vector3(x - 0.17, yF + 0.98 + vr, zz - 0.52); hAr = new T.Vector3(x + 0.17, yF + 0.98 - vr, zz - 0.52);
        } else {
          const c = B.pedaliers[i], ph = B.phPed + i * 1.3, r = 0.17;
          hip = new T.Vector3(x, yF + 0.68, zz + 0.02); lean = -0.65;
          pAv = new T.Vector3(x - 0.1, c.y + r * Math.sin(ph), c.z - r * Math.cos(ph)); pAr = new T.Vector3(x + 0.1, c.y - r * Math.sin(ph), c.z + r * Math.cos(ph));
          hAv = new T.Vector3(x - 0.22, yF + 0.97, zz - 0.72); hAr = new T.Vector3(x + 0.22, yF + 0.97, zz - 0.72);
        }
        poseRider({ M }, hip, lean, 0, pAv, pAr, hAv, hAr, side);
        M.bouts[0].visible = M.bouts[1].visible = false;
      });
      B.trap[0].visible = B.trap[1].visible = false;
    } else if (D.quille) {
      // quillard. Au près dans la brise : barreur et régleur assis au vent face à la voile, les autres jambes dehors.
      // Au portant (ou petit temps) : bateau à plat, tout le monde dans le cockpit : le régleur au spi, un équipier debout à la descente (c'est lui qui hisse).
      const Lc = D.L, wq = z => B.w((z + Lc / 2) / Lc), hq = z => B.h((z + Lc / 2) / Lc), zc0 = D.places[D.places.length - 1] + 0.3;
      if (B.dedans == null || aT > 98 || aT < 86) B.dedans = aT > 92 || tws < 6;
      const ded = B.dedans || hisse || ch, liste = [B.M, B.ME].concat(B.autres);
      liste.forEach((M, k) => {
        const dehors = k >= 2 && !ded, debout = k === 2 && ded, ssv = k === 4 && ded, w = ssv ? -ws : ws;
        const zz = !ded || k < 2 ? D.places[k] : debout ? zc0 + 0.3 : zc0 + (ssv ? 1.0 : 0.62), bx = wq(zz) * 0.95, yb = hq(zz);
        let hip, lean, yaw, pAv, pAr;
        if (dehors) { lean = -0.55 * (0.25 + 0.45 * puiss); yaw = Math.atan2(side, 0.35); hip = new T.Vector3(w * (bx + 0.05), yb + 0.1, zz); pAv = new T.Vector3(w * (bx + 0.55), yb - 0.55, zz - 0.15); pAr = new T.Vector3(w * (bx + 0.5), yb - 0.6, zz + 0.15); }
        else if (debout) { lean = hisse ? -0.05 : 0.06; yaw = hisse ? 0 : -side * 0.5; hip = new T.Vector3(w * 0.12, 0.32 + (hisse ? 0.88 : 0.82), zz); pAv = new T.Vector3(w * -0.04, 0.32, zz - 0.1); pAr = new T.Vector3(w * 0.3, 0.32, zz + 0.12); }
        else { lean = ded ? 0.12 : 0.28 + 0.3 * puiss; yaw = Math.atan2(w, k === 0 ? 0.5 : 0.9); hip = new T.Vector3(w * (bx - (ded ? 0.24 : 0.13)), yb + 0.08, zz); pAv = new T.Vector3(w * (bx - 0.75), 0.32, zz - 0.3); pAr = new T.Vector3(w * (bx - 0.7), 0.32, zz + 0.1); }
        const Q = poseDouce(M, dtE, hip, lean + 0.02 * Math.sin(t * 1.1 + k * 2), yaw, pAv, pAr, 3.6 - 0.35 * k);
        corpsE.set(Q.lean, Q.yaw, 0);
        const loc = (x, y, z) => new T.Vector3(x, y, z).applyEuler(corpsE).add(hip); let hAv, hAr, G = null;
        if (k === 0) { hAv = hip.clone().add(new T.Vector3(-ws * 0.4, 0.3, -0.3)); hAr = hip.clone().add(new T.Vector3(-ws * 0.3, 0.3, 0.1)); G = { a: W.a * 0.7, sens: W.sens, ph: W.ph, seul: true }; }
        else if (dehors) { hAv = hip.clone().add(new T.Vector3(ws * 0.34, 0.15, -0.17)); hAr = hip.clone().add(new T.Vector3(ws * 0.32, 0.15, 0.13)); }
        else if (k === 1) { hAv = loc(ws * 0.12, 0.34, -0.4); hAr = loc(-ws * 0.12, 0.26, -0.32); G = { a: Math.max(W.a, 0.45 * sv), sens: W.a > 0.3 ? W.sens : 1, ph: W.a > 0.3 ? W.ph : t * 2.2 }; }   // il règle l'écoute, et le spi sans arrêt
        else if (debout) { hAv = loc(-0.24, 0.12, -0.3); hAr = loc(0.24, 0.12, -0.3); if (hisse) G = { a: 1, sens: 1, ph: W.ph * 1.2, drisse: true }; }
        else { hAv = loc(-0.16, 0.06, -0.36); hAr = loc(0.16, 0.06, -0.36); if (hisse || W.a > 0.3) G = { a: hisse ? 0.8 : W.a, sens: hisse ? 1 : W.sens, ph: W.ph + k }; }
        poseRider({ M }, hip, Q.lean, Q.yaw, pAv, pAr, hAv, hAr, side, G);
        M.bouts[1].visible = false; M.bouts[0].visible = !ch && (k === 1 || (debout && hisse));
        if (M.bouts[0].visible) lien(M.bouts[0], hAv, k === 1 ? tmpV[13].set(side * D.larg * 0.8, hq(zz + 0.3) + 0.12, zz + 0.3) : tmpV[13].set(0, yP + 2.4, zM + 0.08));
      });
      B.trap[0].visible = B.trap[1].visible = false;
    } else {
      poser(B.ME, zM + (D.cata ? 0.55 : 0.55), trapE, 0.6, 0);
      poser(B.M, D.cata ? 1.25 : 1.15, trapB, 0.45, 1);
    }
  }
  // pont d'ILCA : gelcoat lisse sur les bords, antidérapant en pointes de diamant sur les passavants et l'arrière,
  // logo de classe sur la plage avant, bouchon de pont, bord du cockpit. Une seule texture partagée par toute la flotte.
  let _texPont = null;
  function texPont() {
    if (_texPont) return _texPont;
    const W = 256, H = 1024, c = document.createElement("canvas"); c.width = W; c.height = H;
    const x = c.getContext("2d"), Y = s => (1 - s) * H, X = u => (u * 0.5 + 0.5) * W;
    x.fillStyle = "#f3f5f3"; x.fillRect(0, 0, W, H);
    // antidérapant : petits losanges gris clair, sauf la plage avant et une bande lisse le long du liston
    x.save(); x.beginPath(); x.rect(X(-0.88), Y(1) + 6, X(0.88) - X(-0.88), Y(0.2) - Y(1) - 6); x.clip();
    for (let yy = 0; yy < H; yy += 6) for (let xx = (yy / 6) % 2 ? 3 : 0; xx < W; xx += 6) { x.fillStyle = "rgba(120,130,130,.22)"; x.fillRect(xx, yy, 2, 2); x.fillStyle = "rgba(255,255,255,.7)"; x.fillRect(xx + 1, yy + 1, 1, 1); }
    x.restore();
    x.strokeStyle = "rgba(150,158,160,.55)"; x.lineWidth = 2; x.strokeRect(X(-0.88), Y(1) + 6, X(0.88) - X(-0.88), Y(0.2) - Y(1) - 6);
    // bord du cockpit (la texture sert aussi au fond du puits : simple gris)
    const sC0 = sDe(-0.22), sC1 = sDe(0.88);
    x.fillStyle = "rgba(90,98,102,.5)"; x.fillRect(X(-0.4), Y(sC1) - 4, X(0.4) - X(-0.4), Y(sC0) - Y(sC1) + 8);
    // logo de classe sur la plage avant (lisible depuis le cockpit)
    x.save(); x.translate(W / 2, Y(0.15)); x.scale(1, -2.2);   // vu depuis le cockpit, l'étrave est en bas de la texture : on retourne verticalement
    x.font = "bold 46px system-ui,Arial,sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
    x.fillStyle = "#c8102e"; x.fillText("ILCA", 0, 0); x.fillStyle = "#1d3f73"; x.fillRect(-52, 16, 104, 4); x.restore();
    // bouchon de pont (inspection) devant le mât
    x.fillStyle = "#202427"; x.beginPath(); x.ellipse(W / 2, Y(0.065), 13, 9, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = "#3a4045"; x.beginPath(); x.ellipse(W / 2, Y(0.065), 7, 5, 0, 0, Math.PI * 2); x.fill();
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; return (_texPont = t);
  }
  // safran : profil épais au bord d'attaque, fin au bord de fuite, bas arrondi
  function profilSafran() {
    const sh = new T.Shape(); sh.moveTo(-0.13, 0); sh.lineTo(0.13, 0); sh.lineTo(0.13, -0.78); sh.quadraticCurveTo(0.12, -0.97, -0.02, -0.99); sh.quadraticCurveTo(-0.13, -0.95, -0.13, -0.8); sh.lineTo(-0.13, 0);
    const g = new T.ExtrudeGeometry(sh, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.008, bevelSegments: 2, curveSegments: 8 });
    g.translate(0, 0, -0.011); g.rotateY(Math.PI / 2); g.translate(0, 0, 0.1); return g;
  }
  function texAntiderapant() {
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const x = c.getContext("2d"); x.fillStyle = "#e6e9e7"; x.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 900; i++) { x.fillStyle = Math.random() < 0.5 ? "rgba(0,0,0,.06)" : "rgba(255,255,255,.5)"; x.fillRect(Math.random() * 128, Math.random() * 128, 2, 2); }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(3, 3); t.encoding = T.sRGBEncoding; return t;
  }
  function texVoile(o) {
    o = o || {};
    const W = 512, H = 1024, [c, x] = ILCA.details.toile(o);
    ILCA.details.grandVoile(x, "ILCA", o);   // toile, laizes, renforts, lattes, fenêtre (js/details.js)
    x.fillStyle = "#1d3f73"; x.font = "bold 110px system-ui,Arial,sans-serif"; x.textAlign = "center";
    const nat = String(o.nation || "FRA").slice(0, 3).toUpperCase(), num = String(o.numero || "206").slice(0, 6);
    x.save(); x.scale(1, 0.6); x.fillText(nat, 190, 520 / 0.6); x.font = "bold " + (num.length > 4 ? 84 : 110) + "px system-ui,Arial,sans-serif"; x.fillText(num, 190, 600 / 0.6); x.restore();
    // drapeau du marin (bandes verticales ou horizontales)
    const dr = o.drapeau || ["#1f4fbf", "#ffffff", "#e0242c"], hz = o.drapeauHoriz;
    dr.forEach((c, i) => { x.fillStyle = c; if (hz) x.fillRect(120, 640 + i * 46 / dr.length, 140, 46 / dr.length + 0.5); else x.fillRect(120 + i * 140 / dr.length, 640, 140 / dr.length + 0.5, 46); });
    x.strokeStyle = "rgba(0,0,0,.3)"; x.lineWidth = 2; x.strokeRect(120, 640, 140, 46);
    x.save(); x.translate(64, 190); x.rotate(Math.atan2(H, W) * 0.08); x.scale(1, 0.7);
    x.font = "bold 58px system-ui,Arial,sans-serif"; x.textAlign = "left"; x.fillStyle = "#c8102e"; x.fillText("ILCA", 0, 0);
    x.fillStyle = "#1d3f73"; x.font = "bold 34px system-ui,Arial,sans-serif"; x.fillText(String(o.serie || 6), 150, 0); x.restore();
    x.fillStyle = "rgba(60,60,60,.35)"; x.font = "600 18px system-ui,Arial,sans-serif"; x.textAlign = "left"; x.fillText("ILCA SAILS", 140, H - 24);
    return ILCA.details.finirToile(c);
  }

  // Voile : bôme signée, creux, vrillage, position du creux, faseyement
  const tmpM = new T.Matrix4(), vA = new T.Vector3(), vB = new T.Vector3(), vC = new T.Vector3();
  const chordC = v => Math.max(0.05, 2.75 * (1 - v) * (1 + 0.45 * v) * (1 - 0.18 * v * v));
  const profil = (u, d) => u < d ? 1 - ((d - u) / d) ** 2 : 1 - ((u - d) / (1 - d)) ** 2;
  function majVoile(B, s, t) {
    const { sp, NU, NV, yBome, luff } = B;
    // coup de pompe : la bôme rentre d'un coup puis ressort
    const pf = s.tPompe != null ? Math.max(0, 1 - (s.t - s.tPompe) / 0.45) : 0;
    B._pompe = Math.sin(pf * Math.PI);
    // coup de surf : il prend l'écoute, borde un grand coup (plus ample et plus long qu'un coup de pompe) et relâche
    const uS = s.tSurfCoup != null ? (s.t - s.tSurfCoup) : 9;
    if (uS >= 0 && uS < 0.75) B._pompe = Math.max(B._pompe, 1.4 * Math.sin(Math.PI * Math.min(1, uS / 0.75) ** 0.7));
    // puis il s'avance un peu dans le bateau pour faire plonger l'étrave et partir au surf, et revient
    const av = s.surfAvance && uS >= 0.15 ? 1 : 0;   // il reste avancé tout le surf, recule quand l'étrave enfourne
    B._avance = (B._avance || 0) + (av - (B._avance || 0)) * Math.min(1, (av ? 4 : 2.5) * Math.max(0.005, (s.t - (B._tAv || s.t)) || 0.016)); B._tAv = s.t;
    const side = s.coteBome, b0 = (s.bomeVis - Math.sign(s.bomeVis) * Math.min(Math.abs(s.bomeVis) * 0.4, 16 * B._pompe)) * D2R;
    const F = s.forme || { depth: 0.1, twist: 8, draft: 0.45 };
    const vr = F.twist * D2R;
    const fas = Math.max(0, Math.min(1, (10 - s.incidence) / 9));   // faseye bien visible dès qu'on perd de la vitesse
    const depth = F.depth * (1 - 0.7 * fas);
    const lev = (1 - s.reg.halebas) * (1 - s.ecoute) * 0.35;
    let k = 0;
    for (let iv = 0; iv <= NV; iv++) {
      const v = iv / NV, y = yBome + v * luff, c = chordC(v);
      const b = b0 + side * vr * Math.pow(v, 1.1);
      const dx = Math.sin(b), dz = Math.cos(b), nx = side * Math.cos(b), nz = -side * Math.sin(b);
      for (let iu = 0; iu <= NU; iu++) {
        const u = iu / NU;
        let dep = c * depth * profil(u, F.draft) * (u === 0 ? 0 : 1);
        if (fas > 0) dep += fas * 0.11 * Math.sin(t * 16 + u * 10 + v * 7) * u * (1 - 0.3 * u) * (0.4 + v);
        if (u > 0.85) dep += 0.008 * Math.sin(t * 25 + v * 12) * (u - 0.85) * 6;
        sp[k++] = dx * u * c + nx * dep;
        sp[k++] = y + lev * u * c * (1 - v);
        sp[k++] = B.zMat + dz * u * c + nz * dep;
      }
    }
    B.sg.attributes.position.needsUpdate = true;
    B.sg.computeVertexNormals();
    const v = 0.45, c = chordC(v), b = b0 + side * vr * Math.pow(v, 1.1);
    const dx = Math.sin(b), dz = Math.cos(b), nx = side * Math.cos(b), nz = -side * Math.sin(b);
    const u = 0.12, dep = c * depth * profil(u, F.draft);
    const base = [dx * u * c + nx * dep, yBome + v * luff, B.zMat + dz * u * c + nz * dep];
    const st = etatPenons(s);
    [[-1, st.auVent], [1, st.sousVent]].forEach(([cote, ang], i) => {
      const n = vC.set(nx * cote, 0, nz * cote);
      const a = ang + Math.sin(t * (11 + i * 3)) * 0.12;
      const dir = vA.set(dx * Math.cos(a), Math.sin(a), dz * Math.cos(a)).normalize();
      tmpM.makeBasis(dir, vB.crossVectors(n, dir).normalize(), n);
      tmpM.setPosition(base[0] + n.x * 0.03, base[1], base[2] + n.z * 0.03);
      B.penons[i].matrix.copy(tmpM);
    });
    B._b0 = b0; B._lev = lev;
  }
  function etatPenons(s) {
    const inc = s.incidence, opt = ILCA.physique.incidenceOptimale;
    const fen = ILCA.physique.penonsFenetre || [8, 5];
    const auVent = inc < opt - fen[0] ? Math.min(1.4, (opt - fen[0] - inc) / 8 * 1.4) : 0;
    const sousVent = inc > opt + fen[1] ? -Math.min(1.6, (inc - opt - fen[1]) / 10 * 1.6) : 0;
    return { auVent, sousVent };
  }
  R.etatPenons = etatPenons;

  // Marin : pose selon le rappel, mains sur le stick et l'écoute.
  // Quand les réglages bougent (cunningham, hale-bas, bordure, dérive), le marin va chercher
  // le bout sur le pont et le reprend ou le relâche en deux ou trois tractions.
  const REGL = ["cunningham", "halebas", "bordure", "derive"];
  R.animReglage = false;   // désactivée pour l'instant (demande de Charles)
  function animReglage(B, s, t) {
    if (!R.animReglage || !s.reg) return 0;
    if (!B.regRef) B.regRef = Object.assign({}, s.reg);
    let kMax = null, dMax = 0;
    for (const k of REGL) { const d = Math.abs((s.reg[k] || 0) - (B.regRef[k] || 0)); if (d > dMax) { dMax = d; kMax = k; } }
    const enCours = B.anim && t < B.anim.t0 + B.anim.dur;
    if (!enCours && dMax > (kMax === "derive" ? 0.12 : 0.06)) {
      const tire = kMax !== "derive" ? (s.reg[kMax] > B.regRef[kMax]) : false;
      B.anim = { t0: t, dur: kMax === "derive" ? 1.1 : 1.6, k: kMax, tire };
      Object.assign(B.regRef, s.reg);
    }
    if (!B.anim) return 0;
    const u = (t - B.anim.t0) / B.anim.dur;
    if (u < 0 || u > 1) return 0;
    return u;
  }
  const _v = () => new T.Vector3();
  const tmpV = Array.from({ length: 16 }, _v);
  const qFace = new T.Quaternion(), corpsE = new T.Euler(0, 0, 0, "YXZ");
  function majMarin(B, s, t) {
    // le marin avance au près, recule au portant (réglage « position »)
    const M = B.M, ws = -s.coteBome, arm = s.bras, zH = 0.38 - 0.3 * ((s.reg && s.reg.position) || 0) - 0.28 * (B._avance || 0);   // coup de surf : il s'avance
    const u = animReglage(B, s, t || 0), env = u > 0 ? Math.min(1, u / 0.2, (1 - u) / 0.2) : 0;
    const w = demiLarg(sDe(zH));
    let hipX = arm < 0.35 ? S.lerp(-0.1, w - 0.02, S.clamp((arm + 0.25) / 0.6, 0, 1)) : S.lerp(w - 0.02, w + 0.16, S.clamp((arm - 0.35) / 0.65, 0, 1));
    // au portant dans la brise, le marin reste assis sur le bord au vent (pas au milieu du cockpit)
    if (arm < 0.35 && (s.TWS || 0) > 9) hipX = Math.max(hipX, S.lerp(hipX, w - 0.1, S.clamp(((s.TWS || 0) - 9) / 4, 0, 1)));
    let lean = arm > 0.3 ? Math.min(1, (arm - 0.3) / 0.7) * 70 * D2R : 0;
    // en réglant : le marin se redresse un peu pour atteindre le pont
    hipX -= 0.06 * env * (arm > 0.35 ? 1 : 0); lean = Math.max(0, lean - 28 * D2R * env);
    const yP = pont(sDe(zH)) + 0.03;
    const hip = new T.Vector3(ws * hipX, yP + 0.08, zH);
    M.torse.position.copy(hip);
    // tourné vers l'intérieur du bateau et l'étrave, le dos au vent : c'est comme ça qu'on se met au rappel
    const face = ws * S.lerp(0.75, 1.15, S.clamp(arm, 0, 1));
    M.torse.quaternion.setFromAxisAngle(tmpV[12].set(0, 0, 1), -ws * lean).multiply(qFace.setFromAxisAngle(Y1, face));
    if (env > 0) M.torse.quaternion.multiply(qFace.setFromAxisAngle(tmpV[12].set(1, 0, 0), -0.35 * env));
    const sh = c => new T.Vector3(c * ws * 0.185, 0.55, 0).applyQuaternion(M.torse.quaternion).add(hip);
    const shA = sh(-1), shF = sh(1);
    // jambes : genoux sur le bord du pont, pieds sous la sangle (jambes presque tendues au rappel)
    for (const [cu, ti, ge, pi, dz] of [[M.cuisseG, M.tibiaG, M.genouG, M.piedG, -0.11], [M.cuisseD, M.tibiaD, M.genouD, M.piedD, 0.11]]) {
      const h = hip.clone().add(new T.Vector3(0, -0.02, dz));
      const knee = arm < 0.2 ? new T.Vector3(ws * (hipX - 0.1), yP + 0.36, zH - 0.42 + dz * 0.5)
        : new T.Vector3(ws * Math.max(0.12, Math.min(hipX - 0.4, w - 0.12)), yP + 0.13 + 0.06 * (1 - Math.min(1, arm)), zH - 0.44 + dz * 0.5);
      const foot = new T.Vector3(ws * 0.03 + dz * 0.35, B.yFond + 0.1, Math.max(-0.17, zH - 0.66));
      lien(cu, h, knee); lien(ti, knee, foot); ge.position.copy(knee);
      pi.position.copy(foot).add(new T.Vector3(0, -0.035, 0)); pi.rotation.set(-0.25, -ws * 0.12, 0);
    }
    // main arrière : stick
    const rud = s.barre * ILCA.physique.angleSafranMax * D2R;
    const tip = new T.Vector3(-Math.sin(rud) * 1.0, pont(1) + 0.12, L / 2 + 0.03 - Math.cos(rud) * 1.0);
    const toTip = tip.clone().sub(shA), dTip = toTip.length();
    const handA = shA.clone().add(toTip.multiplyScalar(Math.min(0.55, dTip - 0.05) / dTip));
    lien(B.ext, tip, handA.clone().add(handA.clone().sub(tip).normalize().multiplyScalar(0.06)));
    const elA = shA.clone().lerp(handA, 0.5).add(new T.Vector3(0, -0.08, 0));
    lien(M.brasAr, shA, elA); lien(M.avbrAr, elA, handA); M.coudeAr.position.copy(elA); M.mainAr.position.copy(handA); M.mainAr.quaternion.copy(M.avbrAr.quaternion);
    // main avant : écoute au winch… ou bout de réglage pendant l'animation
    const toR = B.pRatchet.clone().sub(shF), dR = toR.length();
    let handF = shF.clone().add(toR.multiplyScalar(Math.min(0.5, dR * 0.7) / dR));
    if (B._pompe > 0) handF.lerp(shF.clone().add(new T.Vector3(ws * 0.1, -0.05, 0.12 + 0.1 * Math.max(0, B._pompe - 1))), Math.min(0.85, 0.55 * B._pompe));   // tire l'écoute vers soi (grand coup au surf)   // tire l'écoute vers soi
    // il borde main sur main, ou il laisse filer l'écoute (v1.92)
    const W = travail(B, s, B._tTrav != null ? S.clamp((t || 0) - B._tTrav, 0, 0.2) : 0); B._tTrav = t || 0;
    if (W.a > 0.02 && env < 0.2) {
      const c = 0.5 - 0.5 * Math.cos(W.ph), but = shF.clone().add(new T.Vector3(ws * 0.1, -0.02, 0.1)), loinM = shF.clone().add(toR.clone().normalize().multiplyScalar(0.54));
      handF.lerp(W.sens > 0 ? loinM.lerp(but, c) : loinM.lerp(but, 0.3 * c), W.a);
    }
    B.tire.visible = false;
    if (env > 0) {
      const a = B.anim;
      // taquets de réglage sur le pont, en arrière du mât ; tête de dérive pour la dérive
      const cible = a.k === "derive" ? new T.Vector3(0, B.derive.position.y + 0.62, B.derive.position.z + 0.08)
        : new T.Vector3(ws * 0.11, B.yPont + 0.03, B.zMat + 0.42);
      const versMain = shF.clone().sub(cible).normalize();
      // tractions : la main part du taquet et remonte vers l'épaule (reprendre) ; pour relâcher, petits gestes
      const coups = a.k === "derive" ? 1 : 3, ph = S.clamp((u - 0.15) / 0.7, 0, 1);
      const course = a.k === "derive" ? 0.18 * Math.sin(ph * Math.PI) : (a.tire ? 0.32 : 0.12) * (0.5 - 0.5 * Math.cos(ph * coups * 2 * Math.PI));
      const pMain = cible.clone().addScaledVector(versMain, 0.06 + course);
      handF = handF.lerp(pMain, env);
      if (a.k !== "derive") { B.tire.visible = true; lien(B.tire, cible, handF); }
    }
    const elF = shF.clone().lerp(handF, 0.5).add(new T.Vector3(ws * 0.07, -0.07, 0));
    lien(M.brasAv, shF, elF); lien(M.avbrAv, elF, handF); M.coudeAv.position.copy(elF); M.mainAv.position.copy(handF); M.mainAv.quaternion.copy(M.avbrAv.quaternion);
    // pendant le réglage, l'écoute passe dans la main du stick
    B._handF = env > 0.5 ? handA : handF;
  }

  function majGreement(B, s) {
    const b = B._b0, lev = B._lev;
    const pt = (dist) => new T.Vector3(Math.sin(b) * dist, B.yBome + lev * dist, B.zMat + Math.cos(b) * dist);
    B.bomeG.rotation.set(-lev, s.bomeVis * D2R, 0);
    lien(B.ecoute1, pt(2.62), B.pTraveller);
    lien(B.ecoute2, pt(1.55), B._handF || B.pRatchet);
    // hale-bas : poulie sous la bôme, poulie au pied de mât, deux brins
    const hbH = pt(0.55).add(new T.Vector3(0, -0.06, 0)), hbB = new T.Vector3(0, B.yPont + 0.1, B.zMat + 0.07);
    B.hbHaut.position.copy(hbH); B.hbBas.position.copy(hbB);
    B.hbHaut.rotation.set(0, b, Math.PI / 2); B.hbBas.rotation.set(0, b * 0.5, Math.PI / 2);
    const ox = new T.Vector3(Math.cos(b) * 0.014, 0, -Math.sin(b) * 0.014);
    lien(B.halebas, hbH.clone().add(ox), hbB.clone().add(ox)); lien(B.halebas2, hbH.clone().sub(ox), hbB.clone().sub(ox));
    // cunningham : œillet de guindant tiré vers le pied de mât, puis renvoi
    const oeil = new T.Vector3(0.0, B.yBome + 0.24 - 0.08 * s.reg.cunningham, B.zMat + 0.05);
    lien(B.cunnL, oeil, new T.Vector3(0.03, B.yBome - 0.02, B.zMat + 0.04)); lien(B.cunnL2, new T.Vector3(0.03, B.yBome - 0.02, B.zMat + 0.04), B.pieds.c);
    // bordure : du vît-de-mulet au pied de mât
    lien(B.bordM, new T.Vector3(-0.03, B.yBome + 0.03, B.zMat + 0.05), B.pieds.b);
    B.derive.position.y = B.yDerTop0 + 0.75 * (1 - s.reg.derive) - 0.6;
  }

  // =================================================================
  // SILLAGE (centre + vagues d'étrave) et EMBRUNS
  // =================================================================
  function ruban(scene, N) {
    const geo = new T.BufferGeometry();
    const pos = new Float32Array(N * 2 * 3), al = new Float32Array(N * 2);
    geo.setAttribute("position", new T.BufferAttribute(pos, 3)); geo.setAttribute("a", new T.BufferAttribute(al, 1));
    const idx = []; for (let i = 0; i < N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } geo.setIndex(idx);
    const m = new T.Mesh(geo, R.wakeMat); m.frustumCulled = false; scene.add(m);
    return { N, geo, pos, al, pts: [], mesh: m };
  }
  function construireSillage(scene) {
    R.wakeMat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uNuit: R.UA.uNuit, uNuitE: R.UNE },
      vertexShader: "attribute float a;varying float vA;varying vec2 vP;void main(){vA=a;vec4 w=modelMatrix*vec4(position,1.);vP=w.xz;gl_Position=projectionMatrix*viewMatrix*w;}",
      fragmentShader: GLSL_NOISE + "uniform float uT,uNuit,uNuitE;varying float vA;varying vec2 vP;void main(){float n=fbm(vP*3.1+vec2(uT*.2,0.));float n2=fbm(vP*5.3-vec2(0.,uT*.3));float f=smoothstep(.22,.62,n*(.55+vA*.8))*(.5+.5*smoothstep(.25,.6,n2));gl_FragColor=vec4(vec3(.94,.96,.98)*mix(1.,uNuitE,uNuit),min(1.,f*vA*1.15));}"
    });
    return { c: ruban(scene, 200), g: ruban(scene, 130), d: ruban(scene, 130), e: ruban(scene, 24), acc: 0 };
  }
  function majRuban(Rb, t, width0, grow, life) {
    const { pos, al } = Rb;
    for (let i = 0; i < Rb.N; i++) {
      const p = Rb.pts[Math.min(i, Rb.pts.length - 1)];
      if (!p) { al[i * 2] = al[i * 2 + 1] = 0; continue; }
      const age = t - p.t, w = width0 + age * grow;
      const ox = p.x + p.lx * age, oz = p.z + p.lz * age;
      const y = (i < 25 ? R.surface : R.hauteur)(ox, oz, t) + 0.05;
      pos.set([ox - p.sx * w, y, oz - p.sz * w, ox + p.sx * w, y, oz + p.sz * w], i * 6);
      al[i * 2] = al[i * 2 + 1] = i < Rb.pts.length ? Math.max(0, 1 - age / life) * p.k : 0;
    }
    Rb.geo.attributes.position.needsUpdate = true; Rb.geo.attributes.a.needsUpdate = true;
  }
  // Sillage persistant (texture) + V de Kelvin (shader) : joueur et adversaires proches
  const genreDe = (s, V) => s && s.semi ? "semi" : V ? V.double || (V.kite ? "Formula Kite" : V.planche ? "iQFoil" : "defaut") : (s && s.serie) || "defaut";
  const _kc = [1, 1.9, 0, 0];
  function kelvinDe(s, genre) {   // V de Kelvin : à l'étrave de chaque coque quand le bateau est posé, tout petit derrière le foil quand il vole
    const C = ILCA.Sillage.trace(genre), vol = C.vol ? S.clamp(s.vol || 0, 0, 1) : 0;
    if (vol > 0.5) { const q = C.vol[0]; _kc[0] = 0.4 * (vol - 0.5) * 2; _kc[1] = q.av; _kc[2] = q.deux ? q.lat : 0; _kc[3] = q.sv ? q.lat * (s.coteBome || 1) : 0; }
    else { _kc[0] = 1 - 2 * vol; _kc[1] = C.avant || 1.9; _kc[2] = C.ecart || 0; _kc[3] = 0; }
    return _kc;
  }
  // empreinte de la coque sur l'eau (demi-longueur, demi-largeur, écart des coques, posée + coup d'étrave)
  function coquePosee(v, o) {
    if (!o || !o.V || o.s.semi) { v.set(0, 0, 0, 0); return; }
    if (o.V.coqueEau) { o.V.coqueEau(v, o.s); return; }   // trimaran de la course au large (js/bordmodele.js)
    const V = o.V, D = V.D, s = o.s, vol = (D && (D.cata || D.ac)) || V.planche ? S.clamp(s.vol || 0, 0, 1) : 0, H = s.coque || V.coqueR, air = H && H.vol > 0.04 ? 0.6 : 1;
    const L = D ? D.L : V.kite ? 1.45 : V.planche ? 2.2 : 4.1, l = D ? D.larg * (D.cata || D.ac ? 1 : 0.86) : V.kite ? 0.22 : V.planche ? 0.44 : 0.58;
    v.set(L * 0.485, l, D && D.cata ? D.ecart : 0, s.chavire ? 0 : S.clamp(1 - vol * 2.5, 0, 1) * air * (1 + 0.8 * Math.min(1, s.choc || 0)));
  }
  function majTrail(sj, autres, t, dt, Vj) {
    const Tr = R.trail; if (!Tr) return;
    Tr.suivre(sj.x, sj.z);
    if (dt > 0) {
      Tr.effacer(dt);
      Tr.peindre("moi", sj, 1, genreDe(sj, Vj));
      autres.forEach((a, i) => { if (a.s && !a.cache && a.V && !a.V.o.fantome) Tr.peindre(a.V.o.id != null ? "b" + a.V.o.id : "a" + i, a.s, 0.85, genreDe(a.s, a.V)); });
      (R.semisVus || []).forEach((z, i) => { if (z !== sj) Tr.peindre("j" + i, z, 1, "semi"); });
      Tr.tex.needsUpdate = true;
    }
    const prox = [{ s: sj, V: Vj }].concat(autres.filter(a => a.s && !a.cache && a.V && a.V.root.visible && !a.V.o.fantome), (R.semisVus || []).filter(z => z !== sj).map(s => ({ s })))
      .map(q => ({ s: q.s, V: q.V, d: Math.hypot(q.s.x - sj.x, q.s.z - sj.z) })).filter(o => o.d < 220).sort((a, b) => a.d - b.d).slice(0, 6);
    for (const m of R.waterMats) {
      m.uniforms.uTrP.value.set(Tr.cx, Tr.cz, Tr.L, 1);
      for (let i = 0; i < 6; i++) { const o = prox[i]; m.uniforms.uKb.value[i].set(o ? o.s.x : 0, o ? o.s.z : 0, o ? o.s.cap : 0, o ? (o.s.v || 0) * (o.s.semi ? -1 : 1) : 0); if (o) { const k = kelvinDe(o.s, genreDe(o.s, o.V)); m.uniforms.uKc.value[i].set(k[0], k[1], k[2], k[3]); } coquePosee(m.uniforms.uKh.value[i], o); }   // semi-rigide : vitesse négative = vagues d'étrave sans dévent
    }
  }
  R.viderSillage = function () { if (R.trail) R.trail.vider(); };
  // replay qui revient en arrière, saut de position : on efface les rubans (sinon un grand triangle blanc relie l'ancien point au nouveau)
  function sautSillage(W, s, t) {
    const saut = W.tPrec != null && (t < W.tPrec - 0.3 || Math.hypot(s.x - W.xPrec, s.z - W.zPrec) > 40);
    W.tPrec = t; W.xPrec = s.x; W.zPrec = s.z;
    if (saut) { for (const k of ["c", "g", "d", "e"]) if (W[k]) W[k].pts.length = 0; return true; }
    return false;
  }
  function majSillage(W, s, t, dt, genre) {
    if (s.semi) { W.e.mesh.visible = false; return; }
    if (sautSillage(W, s, t) && R.trail && W === R.sillage) R.trail.vider();
    // moustache d'étrave : seulement une coque unique posée sur l'eau (en vol, ou entre les deux coques d'un catamaran, il n'y a rien dans l'eau)
    const Ct = ILCA.Sillage.trace(genre), auSec = (Ct.vol && (s.vol || 0) > 0.35) || Ct.ecart > 0; W.e.mesh.visible = !auSec; if (auSec) { W.e.pts.length = 0; W.acc = 0; return; }
    W.acc += dt;
    const fx = Math.sin(s.cap), fz = -Math.cos(s.cap), sx = Math.cos(s.cap), sz = Math.sin(s.cap);
    // sillage bien visible (voulu par Charles) : traînée blanche derrière, vagues d'étrave en V, moustache à l'étrave
    const k = Math.min(1, s.v / 2.2);
    if (W.acc > 0.07) {
      W.acc = 0;
      const push = (Rb, x, z, lx, lz, kk) => { Rb.pts.unshift({ x, z, sx, sz, lx, lz, t, k: kk }); if (Rb.pts.length > Rb.N) Rb.pts.pop(); };
      push(W.c, s.x - fx * 2.1, s.z - fz * 2.1, 0, 0, k * 0.95);
      const ls = 0.36 * s.v;
      push(W.g, s.x + fx * 1.55 - sx * 0.32, s.z + fz * 1.55 - sz * 0.32, -sx * ls, -sz * ls, k * 0.8);
      push(W.d, s.x + fx * 1.55 + sx * 0.32, s.z + fz * 1.55 + sz * 0.32, sx * ls, sz * ls, k * 0.8);
      push(W.e, s.x + fx * (Ct.avant || 1.9), s.z + fz * (Ct.avant || 1.9), 0, 0, Math.min(1, s.v / 2.6) * (0.7 + Math.min(0.6, (s.choc || 0) * 2)));
    }
    // traînée et V : maintenant dans la texture de sillage et le shader de l'eau ; reste la moustache d'étrave
    W.c.mesh.visible = W.g.mesh.visible = W.d.mesh.visible = false;
    majRuban(W.e, t, 0.28, 0.4, 1.4);
  }
  // GERBES (particules GPU) : chaque goutte a sa taille et sa vie ; le shader dessine des disques doux
  // qui grossissent et s'effacent. Une seule géométrie pour toutes les gerbes (étrave, impacts, livet, dessalage).
  function construireEmbruns(scene) {
    const N = 2200, geo = new T.BufferGeometry();   // gouttes (opaques, petites) et brume (grandes bouffées légères, brume = 1)
    const pos = new Float32Array(N * 3).fill(-99), vie = new Float32Array(N), tai = new Float32Array(N), bru = new Float32Array(N);
    geo.setAttribute("position", new T.BufferAttribute(pos, 3));
    geo.setAttribute("aVie", new T.BufferAttribute(vie, 1));
    geo.setAttribute("aTaille", new T.BufferAttribute(tai, 1)); geo.setAttribute("aBrume", new T.BufferAttribute(bru, 1));
    const mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uEch: { value: 300 }, uGo: { value: texGouttes() }, uCol: R.UA.uEcume, uSol: R.UA.uSol, uNuit: R.UA.uNuit, uNuitE: R.UNE },
      vertexShader: "attribute float aVie,aTaille,aBrume;uniform float uEch;varying float vV,vP,vB,vA;void main(){vV=aVie;vB=aBrume;vA=aTaille*977.;vec4 mv=modelViewMatrix*vec4(position,1.);vP=smoothstep(1.5,4.5,-mv.z);gl_Position=projectionMatrix*mv;gl_PointSize=aVie>0.?clamp(aTaille*mix(1.75,1.,aBrume)*(.6+.9*(1.-aVie))*uEch/max(-mv.z,.1),1.,mix(64.,120.,aBrume)):0.;}",
      fragmentShader: "uniform vec3 uCol,uSol;uniform float uNuit,uNuitE;uniform sampler2D uGo;varying float vV,vP,vB,vA;void main(){if(vV<=0.||vP<=0.)discard;vec2 q=gl_PointCoord-.5;float r=dot(q,q)*4.;if(r>1.)discard;float ca=cos(vA),sa=sin(vA);float go=texture2D(uGo,vec2(q.x*ca-q.y*sa,q.x*sa+q.y*ca)+.5).a;float a=mix(go*.95,(1.-r)*(1.-r)*(.12+.12*go),vB)*smoothstep(0.,mix(.25,.7,vB),vV)*vP;gl_FragColor=vec4(mix(uCol*(.85+.15*min(uSol,vec3(1.))),vec3(.62,.74,.9),uNuit*.85)*mix(1.,uNuitE,uNuit),a);}"
    });
    const pts = new T.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 3; scene.add(pts);
    const P = []; for (let i = 0; i < N; i++) P.push({ x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, life: 0, l0: 1, taille: 0.2, brume: 0 });
    return { pts, geo, pos, vie, tai, bru, foyers: [], P, i: 0, mat, chocPrec: 0, tImpact: -9 };
  }
  // Flocons d'écume posés sur l'eau autour du bateau : ils restent sur place et défilent
  // quand on avance (repère de vitesse, comme en vrai).
  function construireFlocons(scene) {
    const N = 340, geo = new T.BufferGeometry(), pos = new Float32Array(N * 3).fill(-99);
    geo.setAttribute("position", new T.BufferAttribute(pos, 3));
    const c = document.createElement("canvas"); c.width = c.height = 32;
    const x = c.getContext("2d"); const gr = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, "rgba(255,255,255,.85)"); gr.addColorStop(.6, "rgba(255,255,255,.35)"); gr.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
    const mat = new T.PointsMaterial({ size: 0.2, map: new T.CanvasTexture(c), transparent: true, depthWrite: false, opacity: 0.7 });
    const pts = new T.Points(geo, mat); pts.frustumCulled = false; scene.add(pts);
    const P = []; for (let i = 0; i < N; i++) P.push({ x: 1e9, z: 1e9 });
    return { geo, pos, P, mat, pts };
  }
  function majFlocons(F, s, t) {
    // seulement quand il y a de vrais moutons (dès ~15 nds) : avant, des points blancs partout même dans la pétole
    const kf = 0 *  S.clamp(((s.TWS || 0) - 15) / 9, 0, 1); F.mat.opacity = 0.55 * kf; F.pts.visible = kf > 0.01; if (!F.pts.visible) return;
    const fx = Math.sin(s.cap), fz = -Math.cos(s.cap);
    F.P.forEach((p, i) => {
      const dx = p.x - s.x, dz = p.z - s.z;
      if (dx * dx + dz * dz > 20 * 20) {   // trop loin : on le replace devant le bateau
        const a = Math.random() * 6.283, r = 1.5 + Math.random() * 15;
        p.x = s.x + fx * 8 + Math.cos(a) * r; p.z = s.z + fz * 8 + Math.sin(a) * r;
      }
      F.pos[i * 3] = p.x; F.pos[i * 3 + 1] = R.surface(p.x, p.z, t) + 0.03; F.pos[i * 3 + 2] = p.z;
    });
    F.geo.attributes.position.needsUpdate = true;
  }
  // Embruns des vagues : chaque crête qui s'écroule devant la caméra est suivie tant qu'elle casse. Elle projette des gouttes
  // devant sa lèvre et, dans la brise, le vent arrache à son sommet une brume qui file sous le vent.
  function embrunsCretes(E, s, t, dt, emettre, tws, wx, wz) {
    const D = DEF(), F = E.foyers, ke = (D.embruns != null ? D.embruns : 1) * ((ILCA.effetsMer && ILCA.effetsMer.embrunsCretes) || 0); R.deferle = 0;
    if (!ke || brise.T > 8) { F.length = 0; return; }
    const w = R.UA.uVentC.value, cp = R.cam.position, cy = camYaw != null ? camYaw : s.cap, cl = ondes.reduce((a, c) => c.type === "clapot" && (!a || c.a > a.a) ? c : a, null); if (!cl) return;
    const vc = Math.sqrt(9.81 / cl.k), kV = S.clamp((tws - 13) / 14, 0, 1), px = brise.pench * 0.8;
    for (let k = 0; k < 16 && F.length < 12; k++) {   // cherche des crêtes qui cassent dans le champ de la caméra
      const d = 4 + 62 * Math.pow(Math.random(), 1.4), a = cy + (Math.random() - 0.5) * 2, x = cp.x + Math.sin(a) * d, z = cp.z - Math.cos(a) * d;
      if (R.casse(x, z, t) > 0.3 && !F.some(f => (f.x - x) ** 2 + (f.z - z) ** 2 < 20)) F.push({ x, z, age: 0 });
    }
    for (let i = F.length - 1; i >= 0; i--) {
      const f = F[i]; f.age += dt; f.x += w.x * vc * dt; f.z += w.y * vc * dt; const c = R.casse(f.x, f.z, t), dc = Math.hypot(f.x - cp.x, f.z - cp.z);
      if (c < 0.06 || dc > 85 || f.age > 5) { F.splice(i, 1); continue; }
      R.deferle = Math.max(R.deferle, c * Math.max(0, 1 - Math.hypot(f.x - s.x, f.z - s.z) / 28));
      const pt = lat => { const x = f.x - w.y * lat, z = f.z + w.x * lat; return [x, z, R.casse(x, z, t)]; }, prox = S.clamp(1.35 - dc / 70, 0.25, 1);
      emettre(95 * c * ke * prox * (0.45 + 0.8 * kV) * dt, p => {   // gouttes de la lèvre
        const [x, z, q] = pt((Math.random() + Math.random() - 1) * 4.5); if (q < 0.1) { p.life = 0; p.y = -99; return; }
        const av = 0.1 + Math.random() * 0.7, vf = vc * (0.75 + Math.random() * 0.55);
        p.x = x + w.x * (px + av); p.z = z + w.y * (px + av); p.y = R.hauteur(x, z, t) + brise.levre * q + 0.02;
        p.vx = w.x * vf + (Math.random() - 0.5) * 1.2; p.vz = w.y * vf + (Math.random() - 0.5) * 1.2; p.vy = (0.5 + Math.random() * 1.5) * (0.6 + 0.7 * kV) * q; p.life = 0.3 + Math.random() * 0.5; p.taille = 0.05 + Math.random() * 0.13;
      });
      if (kV > 0) emettre(46 * c * ke * kV * prox * dt, p => {   // brume arrachée par le vent
        const [x, z, q] = pt((Math.random() + Math.random() - 1) * 4); if (q < 0.15) { p.life = 0; p.y = -99; return; }
        p.brume = 1; p.x = x + w.x * px; p.z = z + w.y * px; p.y = R.hauteur(x, z, t) + brise.levre * q + 0.12; const vf = 0.45 + Math.random() * 0.35;
        p.vx = wx * vf; p.vz = wz * vf; p.vy = 0.5 + Math.random() * 1.1; p.life = 0.5 + Math.random() * 0.8; p.taille = 0.35 + Math.random() * 0.75;
      });
    }
    // une déferlante attrape le bateau : l'eau blanche claque sur la coque
    const cb = R.casse(s.x, s.z, t); E.tDef = (E.tDef || 0) - dt;
    if (cb > 0.45 && E.tDef < 0 && !s.chavire) {
      E.tDef = 1.6; const lg = s.semi ? 2.4 : 2, fx = Math.sin(s.cap), fz = -Math.cos(s.cap); R.gerbe = Math.max(R.gerbe || 0, 0.35 * cb);
      emettre(70 * cb * ke, p => { const u = (Math.random() - 0.4) * lg * 2, l = Math.random() * 0.5; p.x = s.x + fx * u - w.x * (0.5 + l); p.z = s.z + fz * u - w.y * (0.5 + l); p.y = R.hauteur(p.x, p.z, t) + 0.15; p.vx = s.vx * 0.6 + w.x * (1 + Math.random() * 2.5); p.vz = s.vz * 0.6 + w.y * (1 + Math.random() * 2.5); p.vy = 1 + Math.random() * 2.4; p.life = 0.5 + Math.random() * 0.8; p.taille = 0.1 + Math.random() * 0.3; });
    }
  }
  // Gerbes d'étrave selon la vitesse et l'angle avec les vagues ; grosse gerbe ponctuelle quand l'étrave tape ;
  // éclaboussures du livet à la gîte ; le vent emporte tout (par-dessus le bateau au près).
  function majEmbruns(E, s, t, dt, genre) {
    if (dt <= 0) return;
    const fx = Math.sin(s.cap), fz = -Math.cos(s.cap), sx = Math.cos(s.cap), sz = Math.sin(s.cap);
    const v = s.v || 0, tws = s.TWS || 0, twa = Math.abs(s.TWA || 0);
    const kv = S.clamp((v - 1.3) / 3.0, 0, 1), kw = S.clamp((tws - 7) / 13, 0, 1);
    const travers = Math.sin(S.clamp(twa, 0, 180) * D2R), face = S.clamp(Math.cos(twa * D2R), 0, 1);   // reaching / face aux vagues
    const qual = R.qualiteGerbes != null ? R.qualiteGerbes : 1;
    const twd = s.cap + (s.TWA || 0) * D2R, vw = tws * 0.514 * 0.8, wx = -Math.sin(twd) * vw, wz = Math.cos(twd) * vw;
    const avY = ILCA.Sillage.trace(genre).avant || 1.9, yb = R.hauteur(s.x + fx * avY, s.z + fz * avY, t);
    const cb = s.coteBome || 1, gite = Math.abs(s.th || 0);
    const emettre = (n, f) => { n = Math.floor(n * qual + Math.random()); for (let k = 0; k < n; k++) { const p = E.P[E.i]; E.i = (E.i + 1) % E.P.length; p.brume = 0; f(p); p.l0 = p.life; } };
    const DA = /^AC|^F50/.test(s.serie || "") && DOUBLES[s.serie];
    if (DA && !s.semi) {
      // AC75 / AC40 : en vol, nappe et « queue de coq » là où le bras sous le vent et le safran percent l'eau ;
      // posé, grosse vague d'étrave et nappes le long des flancs
      const k = DA.L / 12.1, vol = S.clamp(s.vol || 0, 0, 1), kV = S.clamp((v - 4) / 10, 0, 1);
      const pt = (av, lat) => [s.x + fx * av + sx * lat, s.z + fz * av + sz * lat];
      if (vol > 0.5 && !s.chavire) {
        const pts = DA.f50 ? [[-DA.zFoil, cb * DA.ecart, 150, 1], [-DA.L / 2 + 0.35, cb * DA.ecart, 90, 0.8], [-DA.L / 2 + 0.35, -cb * DA.ecart, 50, 0.6]] : [[0.04 * DA.L, cb * DA.larg * 1.02, 150, 1], [-DA.L / 2 + 0.3 * k, 0, 110, 0.8]];
        for (const [av, lat, n, hh] of pts) emettre(n * kV * dt, p => {
          const [x, z] = pt(av - Math.random() * 0.3 * k, lat + (Math.random() - 0.5) * 0.15 * k);
          p.x = x; p.z = z; p.y = R.hauteur(x, z, t) + 0.05;
          const sp = 0.6 + Math.random() * 1.4, a = Math.random() < 0.5 ? -1 : 1;
          p.vx = s.vx * 0.35 + sx * a * sp - fx * (1 + Math.random() * 2); p.vz = s.vz * 0.35 + sz * a * sp - fz * (1 + Math.random() * 2);
          p.vy = hh * (1.2 + Math.random() * 2.6) * (0.6 + 0.6 * kV); p.life = 0.5 + Math.random() * 0.8; p.taille = (0.18 + Math.random() * 0.35) * k;
        });
      } else if (!s.chavire) {
        emettre(260 * Math.pow(S.clamp((v - 1) / 4, 0, 1), 1.3) * (0.5 + 0.5 * kw) * dt, p => {
          const side = Math.random() < 0.5 ? -1 : 1, u = Math.random();
          const [x, z] = DA.f50 ? pt(DA.L / 2 - u * 0.35 * DA.L, (Math.random() < 0.5 ? -1 : 1) * DA.ecart + side * DA.larg * (0.3 + 0.7 * Math.min(1, u * 3))) : pt(DA.L / 2 - u * 0.35 * DA.L, side * DA.larg * (0.5 + 0.5 * Math.min(1, u * 3)));
          p.x = x; p.z = z; p.y = R.hauteur(x, z, t) + 0.05;
          p.vx = s.vx * 0.5 + sx * side * (0.8 + Math.random() * 1.6); p.vz = s.vz * 0.5 + sz * side * (0.8 + Math.random() * 1.6);
          p.vy = (0.5 + Math.random() * 1.5) * (1 - u); p.life = 0.5 + Math.random() * 0.6; p.taille = (0.2 + Math.random() * 0.3) * k;
        });
      }
      if (s.chavire && !E.chav) {   // l'étrave enfourne : grosse gerbe devant
        E.chav = true; R.gerbe = 1;
        emettre(300, p => {
          const [x, z] = pt(DA.L / 2 - Math.random() * 0.2 * DA.L, (Math.random() - 0.5) * DA.larg * 2.4);
          p.x = x; p.z = z; p.y = R.hauteur(x, z, t) + 0.1;
          p.vx = (Math.random() - 0.5) * 4 + fx * 3; p.vz = (Math.random() - 0.5) * 4 + fz * 3; p.vy = 1.5 + Math.random() * 4.5; p.life = 0.8 + Math.random() * 1.2; p.taille = (0.3 + Math.random() * 0.5) * k;
        });
      }
      if (!s.chavire) E.chav = false;
    } else if (s.semi) { R.jaillir = emettre; } else {
    const Ct = ILCA.Sillage.trace(genre), avB = Ct.avant || 1.9, ec = Ct.ecart || 0, volB = Ct.vol ? S.clamp(s.vol || 0, 0, 1) : 0, pose = 1 - volB;   // gerbes là où quelque chose touche l'eau
    // en vol : petite gerbe fine au ras de l'eau, là où chaque mât de foil et chaque safran la percent
    if (volB > 0.4 && !s.chavire) for (const q of ILCA.Sillage.sources(s, genre)) if (!q.coque) emettre(110 * q.f * S.clamp((v - 3) / 7, 0, 1) * dt, p => {
      const a = Math.random() < 0.5 ? -1 : 1, sp = 0.4 + Math.random() * 0.9;
      p.x = q.x + (Math.random() - 0.5) * 0.08 - fx * Math.random() * 0.2; p.z = q.z + (Math.random() - 0.5) * 0.08 - fz * Math.random() * 0.2; p.y = R.hauteur(p.x, p.z, t) + 0.03;
      p.vx = s.vx * 0.35 + sx * a * sp - fx * (0.5 + Math.random()); p.vz = s.vz * 0.35 + sz * a * sp - fz * (0.5 + Math.random());
      p.vy = 0.5 + Math.random() * 1.6; p.life = 0.3 + Math.random() * 0.5; p.taille = 0.08 + Math.random() * 0.16;
    });
    // 1) gerbe d'étrave continue : presque rien dans la pétole, nappe qui monte avec la vitesse, très forte au reaching dans la brise
    const surf = s.surf || 0;
    const taux = 230 * Math.pow(kv, 1.4) * (0.25 + 0.75 * kw) * (0.55 + 0.9 * travers * kw + 0.4 * face * kw) * (1 + 0.6 * surf);
    emettre(taux * pose * (s.coque && s.coque.vol > 0.04 ? 0.1 : 1) * dt, p => {
      const side = Math.random() < 0.5 ? -1 : 1, lc = (ec ? (Math.random() < 0.5 ? -ec : ec) : 0) + side * 0.22, av = avB - 0.35 + Math.random() * 0.35, sp = (0.6 + Math.random()) * (0.8 + 1.8 * kv);
      p.x = s.x + fx * av + sx * lc; p.z = s.z + fz * av + sz * lc; p.y = yb + 0.05;
      const haut = (surf > 0.5 ? 0.45 : 1) * (0.5 + Math.random() * 1.4) * (0.6 + 1.6 * kv);   // au surf : nappe plus basse et plus large
      p.vx = s.vx * 0.55 + sx * side * sp * (1 + 0.5 * surf); p.vz = s.vz * 0.55 + sz * side * sp * (1 + 0.5 * surf); p.vy = haut;
      p.life = 0.5 + Math.random() * 0.7; p.taille = 0.15 + Math.random() * 0.32;
    });
    // 2) impact : l'étrave retombe dans un creux ou tape une vague (le choc vient de la physique)
    const ch = s.choc || 0;
    if (pose > 0.5 && ch > 0.3 && ch > E.chocPrec * 1.15 && t - E.tImpact > 0.35) {
      E.tImpact = t; const I = S.clamp(ch, 0.3, 2.5);
      R.gerbe = Math.max(R.gerbe || 0, S.clamp((I - 0.35) / 0.6, 0, 1) * (0.4 + 0.6 * kw));   // pour les gouttes sur l'écran et le son
      emettre((40 + 110 * Math.min(1, I)) * (0.5 + 0.7 * kw), p => {
        const a = (Math.random() - 0.5) * 2.6, sp = 1.2 + Math.random() * 2.8 * Math.min(1, I);
        const av = avB - 0.2 + Math.random() * 0.4, lc = (ec ? (Math.random() < 0.5 ? -ec : ec) : 0) + (Math.random() - 0.5) * 0.5; p.x = s.x + fx * av + sx * lc; p.z = s.z + fz * av + sz * lc; p.y = yb + 0.1;
        p.vx = s.vx * 0.4 + (sx * Math.sin(a) + fx * Math.cos(a) * 0.6) * sp; p.vz = s.vz * 0.4 + (sz * Math.sin(a) + fz * Math.cos(a) * 0.6) * sp;
        p.vy = 1.6 + Math.random() * 3.2 * Math.min(1.3, I); p.life = 0.8 + Math.random() * 0.9; p.taille = 0.2 + Math.random() * 0.4;
      });
    }
    E.chocPrec = E.chocPrec * 0.9 + ch * 0.1;
    // 3) gîte excessive : le livet sous le vent frôle l'eau et soulève des éclaboussures
    const kg = S.clamp((gite - 0.42) / 0.3, 0, 1) * S.clamp((v - 1.2) / 2.5, 0, 1) * pose, lBord = Ct.etrave ? Ct.etrave.lat + 0.08 : 0.7;
    if (kg > 0) emettre(90 * kg * dt, p => {
      const u = Math.random() * 2.6 - 1.4, cote = -cb;   // côté sous le vent
      p.x = s.x + fx * u + sx * cote * lBord; p.z = s.z + fz * u + sz * cote * lBord; p.y = R.hauteur(p.x, p.z, t) + 0.05;
      p.vx = s.vx * 0.5 + sx * cote * (0.6 + Math.random()); p.vz = s.vz * 0.5 + sz * cote * (0.6 + Math.random()); p.vy = 0.6 + Math.random() * 1.2;
      p.life = 0.4 + Math.random() * 0.5; p.taille = 0.1 + Math.random() * 0.18;
    });
    // 4) dessalage : grosse gerbe quand la voile et le bateau tapent l'eau
    if (s.chavire && !E.chav) {
      E.chav = true; R.gerbe = 1;
      emettre(260, p => {
        const u = Math.random() * 5 - 1, cote = -cb;
        p.x = s.x + sx * cote * u + fx * (Math.random() - 0.5) * 3; p.z = s.z + sz * cote * u + fz * (Math.random() - 0.5) * 3; p.y = R.hauteur(p.x, p.z, t) + 0.1;
        p.vx = (Math.random() - 0.5) * 3; p.vz = (Math.random() - 0.5) * 3; p.vy = 1 + Math.random() * 3.5; p.life = 0.8 + Math.random() * 1.2; p.taille = 0.25 + Math.random() * 0.45;
      });
    }
    if (!s.chavire) E.chav = false;
    }
    embrunsCretes(E, s, t, dt, emettre, tws, wx, wz);
    // mouvement : gravité, le vent les emporte (la brume flotte et part avec le vent)
    const kd = Math.min(1, dt * 1.8), kb = Math.min(1, dt * 3.2);
    E.P.forEach((p, i) => {
      if (p.life > 0) {
        const q = p.brume ? kb : kd; p.life -= dt; if (p.brume) p.vy -= (p.vy + 0.35) * kb; else p.vy -= 9.8 * dt;
        p.vx += (wx - p.vx) * q; p.vz += (wz - p.vz) * q;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.life <= 0) p.y = -99;
      }
      E.pos[i * 3] = p.x; E.pos[i * 3 + 1] = p.y; E.pos[i * 3 + 2] = p.z;
      E.vie[i] = p.life > 0 ? p.life / p.l0 : 0; E.tai[i] = p.taille; E.bru[i] = p.brume;
    });
    E.geo.attributes.position.needsUpdate = true; E.geo.attributes.aVie.needsUpdate = true; E.geo.attributes.aTaille.needsUpdate = true; E.geo.attributes.aBrume.needsUpdate = true;
    R.gerbe = Math.max(0, (R.gerbe || 0) - dt * 0.8);
  }

  function majBateau(B, s, t, dt, loin) {
    if (B.double) { majDouble(B, s, t, dt, loin); return; }
    if (B.kite) { majKite(B, s, t, dt, loin); return; }
    if (B.planche) { majPlanche(B, s, t, dt, loin); return; }
    const fx = Math.sin(s.cap), fz = -Math.cos(s.cap);
    // l'eau dessinée sous l'étrave, le tableau arrière et les deux bords
    const sx = Math.cos(s.cap), sz = Math.sin(s.cap), surf = loin ? R.hauteur : R.surface;
    const yAv = surf(s.x + fx * 1.5, s.z + fz * 1.5, t), yAr = surf(s.x - fx * 1.6, s.z - fz * 1.6, t);
    const yTr = surf(s.x + sx * 0.6, s.z + sz * 0.6, t), yBa = surf(s.x - sx * 0.6, s.z - sz * 0.6, t);
    const yC = 0.3 * (yAv + yAr) + 0.2 * (yTr + yBa);
    poserCoque(B, s, t, dt, yC, Math.atan2(yAv - yAr, 3.1), 0);
    B.rollW = (B.rollW || 0) + (Math.atan2(yTr - yBa, 1.2) - (B.rollW || 0)) * Math.min(1, dt * 7);
    const cap = s.chavire ? 1 : 0;
    B.root.position.set(s.x, B.bobY - 0.06 - cap * 0.3 * Math.min(1, Math.abs(s.th)), s.z);
    B.root.rotation.set(B.pitchS - Math.min(0.05, s.v * 0.008), -s.cap, -s.th * s.coteBome + 0.6 * (B.rollW - (s.penteLat || 0)));
    B.saf.rotation.y = s.barre * ILCA.physique.angleSafranMax * D2R;
    B.gir.rotation.y = -(s.AWA || 0) * D2R;
    // au loin : voile et marin recalculés une image sur quatre
    if (!loin || (nImg + (B.o.id || 0)) % 4 === 0 || !B._b0) { majVoile(B, s, t); majMarin(B, s, t); majGreement(B, s); }
  }
  // ---------- SEMI-RIGIDE DU JURY : coque en V, boudins, console, volant, manette, 2 hors-bord, pilote, juge, drapeaux ----------
  function texJury() {
    if (texJury.t) return texJury.t;
    const CJ = ILCA.couleursJury, c = document.createElement("canvas"); c.width = 128; c.height = 80; const x = c.getContext("2d");
    x.fillStyle = CJ.pavillonJury; x.fillRect(0, 0, 128, 80); x.fillStyle = CJ.texteJury; x.font = "bold 40px Arial"; x.textAlign = "center"; x.fillText("JURY", 64, 54);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return (texJury.t = t);
  }
  // gros hors-bord moderne (V10 400 ch façon série, sans marque) : capot galbé, capot bas, embase, plaque anti-ventilation,
  // torpille, aileron, hélice 3 pales inox. Repère du pivot de trim : y vers le haut, z vers l'arrière.
  let geoHB = null;
  // marque écrite par le joueur sur le capot (texte libre), couleur lisible selon la peinture
  function plaqueMarque(marque, coul) {
    const c = document.createElement("canvas"); c.width = 512; c.height = 128; const x = c.getContext("2d"), q = new T.Color(coul);
    const txt = String(marque).toUpperCase(), police = n => { x.font = "italic 900 " + n + "px -apple-system, system-ui, Arial, sans-serif"; }; police(100); police(Math.min(112, 100 * 480 / Math.max(1, x.measureText(txt).width))); x.textAlign = "center"; x.textBaseline = "middle";
    x.fillStyle = 0.3 * q.r + 0.59 * q.g + 0.11 * q.b > 0.45 ? "#14171A" : "#FFFFFF"; x.fillText(txt, 256, 60); x.fillRect(16, 114, 480, 8);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4;
    return new T.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.3, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false });
  }
  function horsBord(motM, marqueM, rall) {
    rall = rall || 0;   // arbre long (zod à foils) : l'hélice reste dans l'eau coque soulevée
    if (!geoHB) {
      const ext = (pts, larg, biseau) => {   // profil de côté (z arrière, y haut) extrudé sur la largeur, arrondi
        const sh = new T.Shape(); sh.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]);
        const g = new T.ExtrudeGeometry(sh, { depth: larg - 2 * biseau, bevelEnabled: true, bevelThickness: biseau, bevelSize: biseau, bevelSegments: 3, curveSegments: 8 });
        g.rotateY(-Math.PI / 2); g.translate((larg - 2 * biseau) / 2, 0, 0); return g;
      };
      const courbe = (a, b, c, n) => { const out = []; for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; out.push([u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]]); } return out; };
      const capotHaut = [[-0.02, 0.36]].concat(courbe([-0.02, 0.62], [-0.04, 0.98], [0.34, 1.0], 8), courbe([0.42, 1.0], [0.78, 0.98], [0.74, 0.6], 8), [[0.7, 0.36]]);
      const capotBas = [[0.0, 0.08], [-0.02, 0.36], [0.7, 0.36], [0.66, 0.1], [0.34, 0.02]];
      const embase = [[0.04, 0.06], [0.46, 0.02], [0.36, -0.52], [0.1, -0.52]];
      const prop = new T.Shape(); prop.moveTo(0, 0); prop.quadraticCurveTo(0.06, 0.07, 0.03, 0.2); prop.quadraticCurveTo(-0.04, 0.16, -0.03, 0.06); prop.lineTo(0, 0);
      const pale = new T.ExtrudeGeometry(prop, { depth: 0.012, bevelEnabled: false, curveSegments: 6 });
      geoHB = { haut: ext(capotHaut, 0.52, 0.07), bas: ext(capotBas, 0.48, 0.04), embase: ext(embase, 0.15, 0.03),
        plaque: new T.BoxGeometry(0.34, 0.02, 0.5), torpille: new T.CylinderGeometry(0.075, 0.06, 0.42, 14), nez: new T.SphereGeometry(0.075, 14, 8),
        aileron: new T.BoxGeometry(0.025, 0.2, 0.2), moyeu: new T.CylinderGeometry(0.055, 0.045, 0.14, 12), pale,
        fente: new T.BoxGeometry(0.535, 0.022, 0.5) };
    }
    const G = geoHB, g = new T.Group(), c = new T.Color(motM.color.getHex());
    const basM = new T.MeshStandardMaterial({ color: c.clone().lerp(new T.Color("#8A9096"), 0.35), roughness: 0.45, metalness: 0.15 });
    const brillant = new T.MeshStandardMaterial({ color: c, roughness: 0.18, metalness: 0.25 });   // capot laqué
    const inox = new T.MeshStandardMaterial({ color: "#C9CED3", roughness: 0.22, metalness: 0.6 });
    const add = (geo, m, x, y, z, rx) => { const q = new T.Mesh(geo, m); q.position.set(x || 0, y || 0, z || 0); if (rx) q.rotation.x = rx; g.add(q); return q; };
    add(G.haut, brillant, 0, 0.0, -0.06);
    add(G.fente, inox, 0, 0.36, 0.3);              // jonc inox entre capot haut et capot bas
    add(G.bas, basM, 0, 0.0, -0.06);
    add(G.embase, motM, 0, -0.05, 0.02).scale.y = 1 + rall / 0.54;
    add(G.plaque, basM, 0, -0.57 - rall, 0.26);           // plaque anti-ventilation
    add(G.torpille, motM, 0, -0.68 - rall, 0.24, Math.PI / 2);
    add(G.nez, motM, 0, -0.68 - rall, 0.03).scale.set(1, 1, 1.4);
    add(G.aileron, motM, 0, -0.84 - rall, 0.3);
    if (marqueM) for (const sx of [-1, 1]) { const m = new T.Mesh(new T.PlaneGeometry(0.62, 0.17), marqueM); m.position.set(sx * 0.268, 0.62, 0.31); m.rotation.y = sx * Math.PI / 2; g.add(m); }
    const helice = new T.Group(); helice.position.set(0, -0.68 - rall, 0.5); g.add(helice);
    const moy = new T.Mesh(G.moyeu, inox); moy.rotation.x = Math.PI / 2; helice.add(moy);
    for (let i = 0; i < 3; i++) { const p = new T.Mesh(G.pale, inox); p.rotation.set(0.35, 0, i * 2 * Math.PI / 3); helice.add(p); }
    return { g, helice };
  }
  // ---------- PIÈCES DU ZOD (garage, Charles 22/12). Repère : x tribord, y haut, z arrière ; L = 6,5 m × kL, largeur × kW ----------
  // Coque lissée : sections de la quille au plat-bord. v = V classique, grandv = V profond, redans = deux marches, cata = tunnel central.
  function coqueZod(Zc, piece, K) {
    const { kL, kW, coqueM, boudinM, pontM, motM, M } = K, f = Zc.forme, sans = Zc.boud === "sans";
    const z0 = -3.3 * kL, z1 = 3.12 * kL, U = f === "cata" ? [0, 0.2, 0.3, 0.42, 0.55, 0.7, 0.86, 1] : [0, 0.3, 0.45, 0.47, 0.72, 0.74, 0.94, 1], NS = 48, W = U.length + 1;
    const creux = f === "grandv" ? 0.56 : f === "redans" ? 0.34 : 0.4;
    const demi = s => (f === "cata" ? 0.98 : 0.94) * kW * (f === "cata" ? 0.62 + 0.38 * Math.min(1, s / 0.22) : Math.pow(Math.sin(Math.min(1, (s + 0.012) / 0.45) * Math.PI / 2), 0.72));
    const bord = s => 0.5 + 0.17 * Math.pow(Math.max(0, 1 - s / 0.45), 2);
    const fond = (u, s) => {   // hauteur de la carène à u (0 = axe, 1 = bouchain)
      const av = Math.pow(Math.max(0, 1 - s / 0.42), 2);
      let y;
      if (f === "cata") y = u <= 0.3 ? 0.3 : u < 0.55 ? 0.3 - 0.52 * (u - 0.3) / 0.25 : -0.22 + 0.34 * (u - 0.55) / 0.45;
      else { y = 0.16 - creux * (1 - u); if (u === 0.47 || u === 0.74) y -= 0.022; }   // virures (petits rails sous la coque)
      if (f === "redans") y += s < 0.55 ? 0 : s < 0.76 ? 0.05 : 0.1;
      return y + (bord(s) - 0.1 - y) * av * (f === "cata" ? 0.75 : 0.95);
    };
    const S = []; for (let i = 0; i <= NS; i++) S.push(i / NS); if (f === "redans") S.push(0.5499, 0.7599); S.sort((a, b) => a - b);
    const pt = (i, j, sx) => { const s = S[i], b = demi(s), u = j < U.length ? U[j] : 1; return [sx * b * (j < U.length ? u : 1.02), j < U.length ? fond(u, s) : bord(s), z0 + s * (z1 - z0)]; };
    const pos = [], tri = (a, b, c) => pos.push(...a, ...b, ...c);
    for (const sx of [-1, 1]) {
      for (let i = 0; i < S.length - 1; i++) for (let j = 0; j < W - 1; j++) {
        const a = pt(i, j, sx), b = pt(i, j + 1, sx), c = pt(i + 1, j, sx), d = pt(i + 1, j + 1, sx);
        if (sx > 0) { tri(a, b, c); tri(b, d, c); } else { tri(a, c, b); tri(b, c, d); }
      }
      const n = S.length - 1, ct = [0, 0.5, z1], cb = [0, 0.5, z0];   // tableau arrière (et étraves du catamaran)
      for (let j = 0; j < W - 1; j++) { const a = pt(n, j, sx), b = pt(n, j + 1, sx), c = pt(0, j, sx), d = pt(0, j + 1, sx); if (sx > 0) { tri(ct, a, b); tri(cb, d, c); } else { tri(ct, b, a); tri(cb, c, d); } }
    }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    const cq = piece("coque"), m = new T.Mesh(g, coqueM); m.castShadow = true; cq.add(m);
    // pont antidérapant qui suit la coque, listons, échelle de tableau, taquets
    const pp = [], N2 = 24; for (let i = 0; i < N2; i++) { const a = i / N2, b = (i + 1) / N2, xa = demi(a), xb = demi(b), ya = bord(a) - 0.015, yb = bord(b) - 0.015, za = z0 + a * (z1 - z0), zb = z0 + b * (z1 - z0); pp.push(-xa, ya, za, -xb, yb, zb, xa, ya, za, xa, ya, za, -xb, yb, zb, xb, yb, zb); }
    const gp = new T.BufferGeometry(); gp.setAttribute("position", new T.Float32BufferAttribute(pp, 3)); gp.computeVertexNormals(); cq.add(new T.Mesh(gp, pontM));
    const inox = new T.MeshStandardMaterial({ color: "#C9CED3", roughness: 0.25, metalness: 0.45 }), noir = new T.MeshStandardMaterial({ color: "#1A1C1E", roughness: 0.8 });
    const ligne = (dx, dy, r, mat, d) => { for (const sx of [-1, 1]) { const q = []; for (let i = 0; i <= 14; i++) { const s = i / 14; q.push(new T.Vector3(sx * (demi(s) + dx), bord(s) + dy, z0 + s * (z1 - z0))); } (d || cq).add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(q), 40, r, 6, false), mat)); } };
    for (const sx of [-1, 1]) for (const s of [0.22, 0.62, 0.95]) { const t = new T.Mesh(new T.BoxGeometry(0.05, 0.05, 0.2), inox); t.position.set(sx * demi(s) * 0.86, bord(s) + 0.03, z0 + s * (z1 - z0)); cq.add(t); }
    // boudins : gros, fins ou coque rigide nue (liston et balcon inox)
    const bd = piece("boudins"), r = Zc.boud === "fins" ? 0.17 : 0.27;
    if (sans) {
      ligne(0.02, 0, 0.035, noir, bd);
      for (const sx of [-1, 1]) { const q = [0.04, 0.12, 0.24, 0.36].map(s => new T.Vector3(sx * demi(s) * 0.92, bord(s) + 0.42, z0 + s * (z1 - z0))); bd.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(q), 20, 0.018, 6, false), inox));
        for (const v of q) { const c = new T.Mesh(new T.CylinderGeometry(0.014, 0.014, 0.44, 6), inox); c.position.set(v.x, v.y - 0.21, v.z); bd.add(c); } }
    } else {
      const P = [[1.02, 0.42, 3.05], [1.1, 0.43, 1.2], [1.06, 0.46, -0.8], [0.86, 0.54, -2.3], [0.45, 0.64, -3.1], [0, 0.69, -3.35]], dx = r < 0.2 ? -0.06 : 0;
      const pts = P.map(p => [p[0] ? -(p[0] + dx) * kW : 0, p[1], p[2] * kL]).concat(P.slice(0, 5).reverse().map(p => [(p[0] + dx) * kW, p[1], p[2] * kL])).map(p => new T.Vector3(...p));
      const crb = new T.CatmullRomCurve3(pts); bd.add(new T.Mesh(new T.TubeGeometry(crb, 72, r, 14, false), boudinM));
      for (const sx of [-1, 1]) {   // cônes arrière, bande de ragage, poignées, valves
        const c = new T.Mesh(new T.ConeGeometry(r, 0.42, 14), boudinM); c.rotation.x = Math.PI / 2; c.position.set(sx * (1.02 + dx) * kW, 0.42, 3.05 * kL + 0.21); bd.add(c);
        const q = []; for (let i = 0; i <= 12; i++) { const v = crb.getPoint(0.02 + i / 12 * 0.46); q.push(new T.Vector3((v.x - r * 0.96 * (i < 9 ? 1 : 0.75)) * -sx, v.y - 0.02, v.z - (i < 9 ? 0 : r * 0.6))); }
        bd.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(q), 40, 0.035, 6, false), noir));
        for (const z of [-1.6, 0, 1.9]) { const h = new T.Mesh(new T.TorusGeometry(0.09, 0.014, 6, 10, Math.PI), noir); h.position.set(sx * (z < -1 ? 0.97 : 1.08) * kW, 0.44 + r + (z < -1 ? 0.04 : 0), z * kL); h.rotation.y = Math.PI / 2; bd.add(h); }
        const va = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 0.02, 10), inox); va.position.set(sx * 0.95 * kW, 0.42 + r * 0.98, 2.4 * kL); bd.add(va);
      }
    }
    // pièce d'étrave : bain de soleil, canon à eau ou ligne de mouillage
    const av = piece("avant"), zA = -1.95 * kL, yA = 0.52;
    const pose = (geo, mat, x, y, z, rx, rz) => { const q = new T.Mesh(geo, mat); q.position.set(x, y, z); if (rx) q.rotation.x = rx; if (rz) q.rotation.z = rz; av.add(q); return q; };
    if (Zc.avant === "bain") { const sM = M(Zc.c.siege || "#1B1D1F"); pose(new T.BoxGeometry(1.15 * kW, 0.16, 1.25 * kL), sM, 0, yA + 0.08, zA + 0.15); pose(new T.BoxGeometry(1.1 * kW, 0.34, 0.14), sM, 0, yA + 0.26, zA + 0.72 * kL, -0.35); }
    if (Zc.avant === "canon") {
      const rg = new T.MeshStandardMaterial({ color: "#C8102E", roughness: 0.35, metalness: 0.2 });
      pose(new T.CylinderGeometry(0.2, 0.26, 0.12, 16), inox, 0, yA + 0.06, zA); pose(new T.CylinderGeometry(0.08, 0.08, 0.5, 14), rg, 0, yA + 0.35, zA); pose(new T.SphereGeometry(0.13, 14, 10), rg, 0, yA + 0.62, zA);
      pose(new T.CylinderGeometry(0.045, 0.08, 0.85, 14), rg, 0, yA + 0.76, zA - 0.38, -1.2); pose(new T.CylinderGeometry(0.06, 0.06, 0.08, 14), inox, 0, yA + 0.915, zA - 0.78, -1.2); pose(new T.TorusGeometry(0.12, 0.014, 6, 16), inox, 0, yA + 0.66, zA + 0.2);
    }
    if (Zc.avant === "mouillage") {
      pose(new T.BoxGeometry(0.7, 0.28, 0.5), coqueM, 0, yA + 0.14, zA + 0.3); pose(new T.CylinderGeometry(0.09, 0.09, 0.3, 14), inox, 0, yA + 0.12, zA - 0.35, 0, Math.PI / 2);
      pose(new T.BoxGeometry(0.05, 0.05, 0.75), inox, 0, yA + 0.12, zA - 0.75); pose(new T.BoxGeometry(0.42, 0.04, 0.16), inox, 0, yA + 0.1, zA - 1.05, 0.4);
      for (let i = 0; i < 7; i++) { const c = pose(new T.TorusGeometry(0.035, 0.01, 5, 10), inox, 0, yA + 0.06, zA - 0.2 + i * 0.055); c.rotation.y = i % 2 ? Math.PI / 2 : 0; }
    }
  }
  // Console (centrale, course basse, cabine vitrée) et sièges
  function consoleZod(Zc, piece, K) {
    const { consM, motM, siegeM, vitreC, kL, M } = K, cg = piece("console"), sg = piece("sieges");
    const verre = new T.MeshStandardMaterial({ color: vitreC, roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.45, side: T.DoubleSide }), ecran = new T.MeshBasicMaterial({ color: "#2C6E8F" }), inox = new T.MeshStandardMaterial({ color: "#C9CED3", roughness: 0.25, metalness: 0.45 });
    const boite = (w, h, d, m, x, y, z, rx, g) => { const q = new T.Mesh(new T.BoxGeometry(w, h, d), m); q.position.set(x, y, z); if (rx) q.rotation.x = rx; (g || cg).add(q); return q; };
    const prof = (P, larg, m) => { const sh = new T.Shape(); P.forEach((p, i) => i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1])); const g = new T.ExtrudeGeometry(sh, { depth: larg - 0.06, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 }); g.rotateY(-Math.PI / 2); g.translate(larg / 2 - 0.03, 0, 0); const q = new T.Mesh(g, m); cg.add(q); return q; };
    const course = Zc.cons === "course", cab = Zc.cons === "cabine";
    prof(course ? [[-0.75, 0.5], [-0.55, 0.85], [-0.1, 1.2], [0.36, 1.28], [0.4, 0.5]] : [[-0.42, 0.5], [-0.32, 1.0], [-0.1, 1.33], [0.32, 1.33], [0.4, 1.05], [0.36, 0.5]], course ? 0.74 : 0.84, consM);
    boite(0.3, 0.17, 0.02, ecran, 0.17, course ? 1.3 : 1.36, 0.27, -0.6); boite(0.36, 0.22, 0.03, motM, 0.17, course ? 1.295 : 1.355, 0.25, -0.6);   // traceur
    for (let i = 0; i < 3; i++) { const c = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 0.02, 14), inox); c.position.set(-0.3 + i * 0.09, 1.2, 0.375); c.rotation.x = Math.PI / 2; cg.add(c); }   // compteurs
    if (!cab) {   // pare-brise en trois panneaux, main courante
      const y = course ? 1.32 : 1.52; boite(0.66, 0.36, 0.02, verre, 0, y, -0.16, -0.55);
      for (const sx of [-1, 1]) { const p = boite(0.02, 0.3, 0.34, verre, sx * 0.38, y - 0.02, 0.0); p.rotation.y = sx * -0.25; }
      const mc = new T.Mesh(new T.TorusGeometry(0.4, 0.015, 6, 20, Math.PI), inox); mc.position.set(0, y - 0.02, 0.0); mc.scale.y = 0.62; mc.rotation.x = -0.3; cg.add(mc);
    } else {   // cabine : montants, vitres tout autour, toit
      const coqM = consM;
      for (const sx of [-1, 1]) { boite(0.05, 0.75, 1.75, coqM, sx * 0.72, 0.87, 0.35); boite(0.03, 0.85, 1.62, verre, sx * 0.71, 1.66, 0.4);
        for (const z of [-0.45, 0.4, 1.2]) boite(0.06, 0.95, 0.06, coqM, sx * 0.71, 1.68, z); }
      boite(1.44, 0.75, 0.05, coqM, 0, 0.87, -0.52); boite(1.4, 1.0, 0.03, verre, 0, 1.68, -0.42, 0.18); boite(1.62, 0.09, 2.05, coqM, 0, 2.18, 0.38); boite(1.3, 0.05, 0.25, motM, 0, 2.12, -0.72, -0.2);
      cg.children.slice(-2).forEach(q => { q.position.y += 0.45; }); // toit au-dessus de la tête du pilote
      for (const sx of [-1, 1]) for (const z of [-0.45, 1.2]) boite(0.06, 0.5, 0.06, coqM, sx * 0.71, 2.38, z);
    }
    const jockey = (x, z) => { boite(0.36, 0.42, 0.62, motM, x, 0.71, z, 0, sg); const a = new T.Mesh(new T.CylinderGeometry(0.17, 0.17, 0.7, 12), siegeM); a.rotation.x = Math.PI / 2; a.scale.y = 1; a.position.set(x, 0.96, z); a.scale.z = 0.6; sg.add(a); boite(0.34, 0.34, 0.08, siegeM, x, 1.2, z + 0.32, 0.12, sg); };
    if (Zc.sieg === "jockey") jockey(0, 1.35);
    if (Zc.sieg === "quatre") for (const z of [1.35, 1.35 + 0.85 * Math.min(1.1, kL)]) for (const sx of [-1, 1]) jockey(sx * 0.34, z);
    if (Zc.sieg === "baquets") for (const sx of [-1, 1]) {   // baquets de course sur amortisseur
      const x = sx * 0.34, z = 1.45; boite(0.1, 0.32, 0.1, inox, x, 0.66, z, 0, sg); boite(0.46, 0.12, 0.46, siegeM, x, 0.86, z, -0.08, sg); boite(0.44, 0.78, 0.1, siegeM, x, 1.26, z + 0.27, 0.14, sg);
      for (const q of [-1, 1]) { boite(0.07, 0.24, 0.44, siegeM, x + q * 0.22, 0.98, z, 0, sg); boite(0.07, 0.6, 0.18, siegeM, x + q * 0.21, 1.26, z + 0.2, 0.14, sg); } boite(0.22, 0.2, 0.09, motM, x, 1.7, z + 0.33, 0.14, sg);
    }
    if (Zc.sieg === "banquette") { boite(0.62, 0.45, 0.4, consM, 0, 0.72, 1.3, 0, sg); boite(0.66, 0.12, 0.44, siegeM, 0, 0.98, 1.3, 0, sg); boite(1.3, 0.36, 0.46, consM, 0, 0.68, 2.35 * kL, 0, sg); boite(1.34, 0.12, 0.5, siegeM, 0, 0.9, 2.35 * kL, 0, sg); boite(1.34, 0.36, 0.1, siegeM, 0, 1.12, 2.35 * kL + 0.26, 0.15, sg); }
  }
  // Foils du zod : « v » = ailes en V qui traversent la surface (stables toutes seules), « t » = T immergés (plus vite, plus délicats)
  function foilsZod(Zc, piece, kL, kW) {
    const g = piece("foils"), mF = new T.MeshStandardMaterial({ color: Zc.c.foils || "#3A3F44", roughness: 0.28, metalness: 0.45 }), inox = new T.MeshStandardMaterial({ color: "#C9CED3", roughness: 0.25, metalness: 0.45 });
    const zA = -0.7 * kL, xF = 0.92 * kW, bas = -1.05;
    const aile = (P, c, z) => { const m = foilLoft(P.map(([x, y, k]) => ({ x, y, z: z - c * 0.4 + c * 0.35 * (1 - k), c: c * k, e: 0.12 })), 0, 1, mF); g.add(m); };
    for (const sx of [-1, 1]) {
      const pl = new T.Mesh(new T.BoxGeometry(0.1, 0.34, 0.5), inox); pl.position.set(sx * xF, 0.28, zA); g.add(pl);   // platine boulonnée sur le flanc
    }
    if (Zc.foils === "v") {
      for (const sx of [-1, 1]) { aile([[sx * (xF + 0.12), 0.3, 1], [sx * (xF + 0.1), -0.3, 0.95], [sx * xF * 0.75, -0.75, 0.9], [sx * 0.12, bas - 0.05, 0.9], [0, bas - 0.06, 0.9]].slice(0, sx > 0 ? 5 : 5), 0.4, zA);
        aile([[sx * xF, -0.42, 0.7], [sx * (xF + 0.35), -0.62, 0.6], [sx * (xF + 0.5), -0.5, 0.35]], 0.34, zA); }
    } else {
      for (const sx of [-1, 1]) {
        const x = sx * xF; aile([[x, 0.4, 1], [x, -0.4, 0.85], [x, bas, 0.75]], 0.4, zA);
        aile([[x - 0.62, bas - 0.05, 0.25], [x - 0.5, bas - 0.03, 0.7], [x, bas, 1], [x + 0.5, bas - 0.03, 0.7], [x + 0.62, bas - 0.05, 0.25]], 0.34, zA);
        const og = fuseau([[0, 0.002], [0.12, 0.035], [0.4, 0.055], [0.75, 0.035], [1, 0.003]], 0.7, mF, 14); og.position.set(x, bas, zA - 0.36); g.add(og);
      }
    }
    const zR = 2.75 * kL;   // plan arrière en T sur deux jambes, devant les moteurs
    for (const sx of [-1, 1]) aile([[sx * 0.5 * kW, 0.1, 1], [sx * 0.5 * kW, bas, 0.8]], 0.3, zR);
    aile([[-0.95 * kW, bas - 0.02, 0.35], [-0.6 * kW, bas, 0.85], [0, bas, 1], [0.6 * kW, bas, 0.85], [0.95 * kW, bas - 0.02, 0.35]], 0.28, zR);
  }
  // o (bateaux à moteur qui passent, Charles) : { couleurs, sansJury, cabine, echelle }
  function construireSemi(o) {
    o = o || {};
    const Zc = o.zod || null;   // garage (v1.64) : { n, ch, nom, acc: { arceau, gyro, sono, neons }, c: { coque, boudin, console, moteur, toit, neons, pilote } }
    const CJ = Object.assign({}, ILCA.couleursJury, o.couleurs || {}, Zc && Zc.c ? { coque: Zc.c.coque, boudin: Zc.c.boudin, console: Zc.c.console, moteur: Zc.c.moteur, pilote: Zc.c.pilote } : {}), root = new T.Group(); root.rotation.order = "YXZ";
    for (const k of Object.keys(CJ)) if (CJ[k] == null) delete CJ[k];
    Object.keys(ILCA.couleursJury).forEach(k => { if (CJ[k] == null) CJ[k] = ILCA.couleursJury[k]; });
    const M = c => new T.MeshStandardMaterial({ color: c, roughness: 0.55 });
    const coqueM = new T.MeshStandardMaterial({ color: CJ.coque, roughness: 0.3 }), boudinM = new T.MeshStandardMaterial({ color: CJ.boudin, roughness: 0.75 });
    const pontM = M(CJ.pont), consM = new T.MeshStandardMaterial({ color: CJ.console, roughness: 0.35 }), motM = new T.MeshStandardMaterial({ color: CJ.moteur, roughness: 0.35, metalness: 0.2 });
    // Pièces du chantier (Charles 22/12) : chaque pièce dans son groupe au garage (elle descend du pont roulant quand on la change) ;
    // en mer tout est dans root, pour que fusionnerStatiques en fasse le moins de lots possible.
    const pieces = {}, piece = n => o.horsScene ? pieces[n] || (pieces[n] = new T.Group(), root.add(pieces[n]), pieces[n]) : root;
    const kL = Zc && Zc.long ? Zc.long / 6.5 : 1, kW = Zc && Zc.long ? 1 + (Zc.long - 6.5) * 0.045 : 1;
    if (Zc) {
      coqueZod(Zc, piece, { coqueM, boudinM, pontM, motM, kL, kW, M });
      consoleZod(Zc, piece, { consM, motM, vitreC: CJ.vitre, siegeM: M(Zc.c.siege || CJ.moteur), kL, kW, M });
      if (Zc.foils) foilsZod(Zc, piece, kL, kW);
    } else {
    // coque en V : tableau arrière, quille qui remonte à l'étrave, bouchain sous les boudins (rien ne dépasse du pont)
    { const P = [], I = [], n = 16, sec = [];
      for (let i = 0; i <= n; i++) { const k = i / n, z = 3.1 - k * 6.3, w = 0.95 * Math.sqrt(Math.max(0, 1 - Math.pow(k, 4))), q = -0.28 + 0.78 * Math.pow(k, 5), c = 0.12 + 0.38 * Math.pow(k, 3); sec.push([[-w, 0.44 + 0.1 * k * k], [-w * 0.96, c], [0, q], [w * 0.96, c], [w, 0.44 + 0.1 * k * k]].map(a => [a[0], a[1], z])); }
      const tri = (a, b, c) => { for (const q of [a, b, c]) { I.push(P.length / 3); P.push(q[0], q[1], q[2]); } };
      for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const a = sec[i][k], b = sec[i][k + 1], c = sec[i + 1][k], d = sec[i + 1][k + 1]; tri(a, b, c); tri(b, d, c); }
      for (let k = 1; k < 4; k++) tri(sec[0][0], sec[0][k + 1], sec[0][k]);
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); g.computeVertexNormals(); coqueM.side = T.DoubleSide; root.add(new T.Mesh(g, coqueM)); }
    // boudins (U fermé à l'avant)
    const pts = [[-1.02, 0.42, 3.05], [-1.1, 0.43, 1.2], [-1.06, 0.46, -0.8], [-0.86, 0.52, -2.3], [-0.45, 0.6, -3.1], [0, 0.64, -3.35], [0.45, 0.6, -3.1], [0.86, 0.52, -2.3], [1.06, 0.46, -0.8], [1.1, 0.43, 1.2], [1.02, 0.42, 3.05]].map(p => new T.Vector3(p[0], p[1], p[2]));
    const tube = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 64, 0.27, 12, false), boudinM); root.add(tube);
    for (const sx of [-1, 1]) { const bout = new T.Mesh(new T.SphereGeometry(0.27, 12, 8), boudinM); bout.position.set(sx * 1.02, 0.42, 3.05); bout.scale.z = 0.8; root.add(bout); }
    // pont, console, vitre, siège
    const pont = new T.Mesh(new T.BoxGeometry(1.8, 0.06, 5.7), pontM); pont.position.set(0, 0.47, 0.2); root.add(pont);
    const cons = new T.Mesh(new T.BoxGeometry(0.78, 0.85, 0.62), consM); cons.position.set(0, 0.92, 0.1); root.add(cons);
    const vitre = new T.Mesh(new T.BoxGeometry(0.8, 0.32, 0.03), new T.MeshStandardMaterial({ color: CJ.vitre, roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.6 })); vitre.position.set(0, 1.45, -0.16); vitre.rotation.x = -0.45; root.add(vitre);
    const siege = new T.Mesh(new T.BoxGeometry(0.55, 0.55, 0.5), motM); siege.position.set(0, 0.78, 1.1); root.add(siege);
    ILCA.details.semi(root, o, pts, CJ, o.sansJury ? "ASSISTANCE" : "JURY");   // saisines, console équipée, touret de remorque… (js/details.js)
    }
    // volant et manette
    const volant = new T.Group(); volant.position.set(-0.12, 1.32, 0.42); volant.rotation.x = -1.0; root.add(volant);
    const vr = new T.Mesh(new T.TorusGeometry(0.17, 0.018, 6, 20), motM); volant.add(vr);
    const vb = new T.Mesh(new T.BoxGeometry(0.34, 0.025, 0.02), motM); volant.add(vb);
    const manette = new T.Group(); manette.position.set(0.28, 1.34, 0.32); root.add(manette);
    const ml = new T.Mesh(new T.BoxGeometry(0.03, 0.2, 0.03), R.wMat); ml.position.y = 0.1; manette.add(ml);
    const mp = new T.Mesh(new T.BoxGeometry(0.08, 0.04, 0.05), motM); mp.position.y = 0.2; manette.add(mp);
    // hors-bord (deux d'origine, 1 à 4 au garage) : pivot (trim) puis direction ; plus gros quand ils sont plus puissants
    const moteurs = [], helices = [], marqueM = Zc && Zc.marque ? plaqueMarque(Zc.marque, CJ.moteur) : null;
    const nM = Zc ? Math.max(1, Math.min(4, Zc.n | 0 || 2)) : 2, ecM = (nM <= 2 ? 0.9 : nM === 3 ? 0.62 : 0.5) * Math.min(kW, 1.12);
    const tailleM = Zc ? 0.85 + 0.3 * Math.max(0, Math.min(1, ((Zc.ch || 150) - 115) / 285)) : 0.93;
    for (let iM = 0; iM < nM; iM++) {
      const sx = (iM - (nM - 1) / 2) * ecM;
      const dir = new T.Group(); dir.position.set(sx, 0.55, 3.15 * kL); piece("moteurs").add(dir);
      const trim = new T.Group(); trim.scale.setScalar(tailleM); dir.add(trim);
      const HB = horsBord(motM, marqueM, Zc && Zc.foils ? 0.6 : 0); trim.add(HB.g);
      moteurs.push({ dir, trim }); helices.push(HB.helice);
    }
    // pilote debout derrière la console, juge debout devant avec les drapeaux
    // vrais équipiers debout (js/details.js) : pieds écartés sur le fond, genoux souples, mains sur le volant ou bras le long du corps
    const perso = (veste, rang, mains) => {
      const g = new T.Group(), P = {}, v = (x, y, z) => new T.Vector3(x, y, z); riderFoil(P, g, { gilet: veste, coiffe: "casquette", equip: "radio", rang, leger: o.leger, nation: o.nation || "RIB", numero: o.numero != null ? o.numero : "" });
      if (o.numero == null) P.matDoss.visible = false;
      poseRider({ M: P.M }, v(0, 0.85, 0.02), -0.06, 0, v(-0.15, 0, -0.12), v(0.15, 0, 0.08), mains[0], mains[1], 1);
      P.M.bouts.forEach(b => g.remove(b)); if (mains[2]) for (const q of [P.M.bras[1], P.M.avbr[1], P.M.coude[1], P.M.main[1]]) g.remove(q);
      fusionnerStatiques({ root: g }); return g;
    };
    const pilote = perso(CJ.pilote, 1, [new T.Vector3(-0.19, 0.86, -0.31), new T.Vector3(0.15, 0.86, -0.31)]); pilote.position.set(-0.1, 0.5, 0.72); root.add(pilote);
    const juge = perso(CJ.juge, 2, [new T.Vector3(-0.27, 0.86, -0.1), new T.Vector3(0.27, 0.86, -0.1), true]); juge.position.set(0.25, 0.5, -0.75); if (!o.sansJury) root.add(juge);
    if (o.cabine) {   // vedette / bateau de pêche : timonerie sur la console
      const cab = new T.Mesh(new T.BoxGeometry(1.5, 1.1, 1.6), M(CJ.cabine || CJ.console)); cab.position.set(0, 1.25, 0.1); root.add(cab);
      const vit = new T.Mesh(new T.BoxGeometry(1.52, 0.4, 1.62), new T.MeshStandardMaterial({ color: CJ.vitre, roughness: 0.15 })); vit.position.set(0, 1.5, 0.1); root.add(vit);
      const toit = new T.Mesh(new T.BoxGeometry(1.7, 0.08, 1.9), M(CJ.coque)); toit.position.set(0, 1.84, 0.15); root.add(toit);
    }
    const bras = new T.Group(); bras.position.set(0.19, 1.4, 0); juge.add(bras);
    { const mj = new T.Mesh(ILCA.details.geo("main", !o.leger, 2), ILCA.details.matiere()); mj.position.y = 0.62; bras.add(mj); }
    const brasM = new T.Mesh(new T.CylinderGeometry(0.045, 0.04, 0.6, 6), M(CJ.juge)); brasM.position.y = 0.3; bras.add(brasM);
    const hampe = new T.Mesh(new T.CylinderGeometry(0.012, 0.012, 0.9, 5), R.wMat); hampe.position.y = 0.8; bras.add(hampe);
    const drapR = pavillonCouleur(CJ.drapeauRouge), drapV = pavillonCouleur(CJ.drapeauVert);
    drapR.position.set(0, 1.0, 0); drapV.position.set(0, 1.0, 0); bras.add(drapR); bras.add(drapV);
    // pavillon JURY au mât arrière
    const mat = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 1.6, 6), R.wMat); mat.position.set(0, 1.5, 2.55 * kL); root.add(mat);
    const geo = new T.PlaneGeometry(0.75, 0.47, 6, 1); geo.translate(0.375, 0, 0);
    const pj = new T.Mesh(geo, new T.MeshBasicMaterial({ map: texJury(), side: T.DoubleSide })); pj.userData.base = geo.attributes.position.array.slice(); pj.userData.w = 0.75;
    pj.position.set(0, 2.05, 2.55 * kL); if (!o.sansJury) root.add(pj);
    if (o.sansJury) root.remove(mat);
    // accessoires du garage
    let gyro = null; const A = (Zc && Zc.acc) || {};
    if (Zc) {
      const toitM = new T.MeshStandardMaterial({ color: (Zc.c && Zc.c.toit) || CJ.moteur, roughness: 0.5 }), inox = new T.MeshStandardMaterial({ color: "#C9CED3", roughness: 0.25, metalness: 0.45 });
      let hGyro = 2.0, zGyro = 2.55 * kL; const acc = piece("acc"), arcG = piece("arc");
      const montant = (x0, y0, z0, x1, y1, z1, r, m) => { const c = new T.Mesh(new T.CylinderGeometry(r, r, 1, 8), m || inox); lien(c, new T.Vector3(x0, y0, z0), new T.Vector3(x1, y1, z1)); arcG.add(c); };
      if (Zc.cons === "cabine") { hGyro = 2.72; zGyro = 0.35; }
      if (Zc.arc === "ttop" && Zc.cons !== "cabine") {   // T-top : quatre montants inox inclinés, entretoises et un toit au-dessus de la console
        for (const px of [-0.62, 0.62]) { montant(px, 0.48, -0.35, px * 0.92, 2.44, -0.2, 0.03); montant(px, 0.48, 1.05, px * 0.92, 2.44, 0.95, 0.03); montant(px * 0.96, 1.7, -0.25, px * 0.96, 1.7, 1.0, 0.018); }
        const tt = new T.Mesh(new T.BoxGeometry(1.55, 0.07, 1.95), toitM); tt.position.set(0, 2.46, 0.38); arcG.add(tt);
        const bt = new T.Mesh(new T.BoxGeometry(1.3, 0.05, 0.3), toitM); bt.position.set(0, 2.46, -0.72); bt.rotation.x = -0.25; arcG.add(bt);
        hGyro = 2.58; zGyro = 0.38;
      } else if (Zc.arc) {   // arceau targa à l'arrière, incliné vers l'avant, avec son plateau (gyrophare, radar, antennes)
        const zT = 2.35 * kL, xT = 0.86 * kW;
        for (const sx of [-1, 1]) { montant(sx * xT, 0.48, zT, sx * xT * 0.84, 1.95, zT - 0.45, 0.045, toitM); montant(sx * xT, 0.48, zT - 0.55, sx * xT * 0.86, 1.8, zT - 0.42, 0.032, toitM); }
        const tt = new T.Mesh(new T.BoxGeometry(xT * 1.8, 0.08, 0.42), toitM); tt.position.set(0, 1.97, zT - 0.47); arcG.add(tt);
        hGyro = 2.08; zGyro = zT - 0.47;
      }
      if (A.phares) {   // rampe de phares à l'avant du toit, sinon sur la console
        const lum = new T.MeshBasicMaterial({ color: "#FFF6DC" }), boit = new T.MeshStandardMaterial({ color: "#16181A", roughness: 0.5 });
        const toitC = Zc.arc === "ttop" || Zc.cons === "cabine", y = toitC ? 2.56 : 1.66, z = toitC ? -0.55 : -0.28;
        const b = new T.Mesh(new T.BoxGeometry(0.96, 0.1, 0.08), boit); b.position.set(0, y, z); acc.add(b);
        for (let i = 0; i < 6; i++) { const l = new T.Mesh(new T.CylinderGeometry(0.036, 0.036, 0.02, 12), lum); l.rotation.x = Math.PI / 2; l.position.set(-0.4 + i * 0.16, y, z - 0.045); acc.add(l); }
      }
      if (A.radar) {   // radôme et deux antennes fouet
        const bl = new T.MeshStandardMaterial({ color: "#F2F3F4", roughness: 0.35 }), y = Zc.arc || Zc.cons === "cabine" ? hGyro + 0.06 : 2.0, z = zGyro + (A.gyro ? 0.32 : 0);
        const r = new T.Mesh(new T.CylinderGeometry(0.2, 0.23, 0.14, 20), bl); r.position.set(0, y, z); acc.add(r);
        if (y === 2.0) { const p = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 1.5, 8), inox); p.position.set(0, 1.22, z); acc.add(p); }
        for (const sx of [-1, 1]) { const f = new T.Mesh(new T.CylinderGeometry(0.004, 0.01, 1.7, 5), bl); f.position.set(sx * 0.42, y + 0.8, z); f.rotation.x = 0.12; acc.add(f); }
      }
      if (A.gyro) {   // gyrophare orange qui tourne (sur le toit, sinon au mât arrière)
        gyro = new T.Group(); gyro.position.set(0, hGyro, zGyro); acc.add(gyro);
        const verre = new T.Mesh(new T.CylinderGeometry(0.09, 0.1, 0.16, 12), new T.MeshBasicMaterial({ color: "#FF8A1E", transparent: true, opacity: 0.85 })); gyro.add(verre);
        const fais = new T.Mesh(new T.PlaneGeometry(0.9, 0.1), new T.MeshBasicMaterial({ color: "#FFB45C", transparent: true, opacity: 0.35, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending }));
        fais.position.x = 0.45; gyro.add(fais);
      }
      if (A.sono) {   // deux enceintes : sous le toit si arceau, sinon sur les côtés de la console
        const caisse = new T.MeshStandardMaterial({ color: "#16181A", roughness: 0.6 }), memb = new T.MeshStandardMaterial({ color: "#5A6066", roughness: 0.4, metalness: 0.3 });
        for (const sx of [-1, 1]) {
          const e = new T.Group(); if (Zc.arc === "ttop") { e.position.set(sx * 0.5, 2.25, 1.0); e.rotation.x = 0.5; } else { e.position.set(sx * 0.5, 1.05, 0.42); }
          const b = new T.Mesh(new T.BoxGeometry(0.24, 0.32, 0.2), caisse); e.add(b);
          const mb = new T.Mesh(new T.CylinderGeometry(0.08, 0.08, 0.02, 14), memb); mb.rotation.x = Math.PI / 2; mb.position.z = 0.105; e.add(mb);
          acc.add(e);
        }
      }
      if (A.neons) {   // néons sous les boudins (bien visibles la nuit)
        const nm = new T.MeshBasicMaterial({ color: (Zc.c && Zc.c.neons) || "#2EC4FF" });
        for (const sx of [-1, 1]) { const n = new T.Mesh(new T.BoxGeometry(0.05, 0.05, 5.2 * kL), nm); n.position.set(sx * 1.08 * kW, 0.17, 0.1 * kL); acc.add(n); }
        const nA = new T.Mesh(new T.BoxGeometry(1.6, 0.05, 0.05), nm); nA.position.set(0, 0.17, 3.2 * kL); acc.add(nA);
      }
      if (Zc.nom) {   // nom peint sur les deux boudins
        const c = document.createElement("canvas"); c.width = 512; c.height = 96; const x = c.getContext("2d");
        x.font = "800 64px -apple-system, system-ui, Arial, sans-serif"; x.textAlign = "center"; x.fillStyle = "#FFFFFF"; x.fillText(String(Zc.nom).slice(0, 14).toUpperCase(), 256, 70);
        const tx = new T.CanvasTexture(c); tx.encoding = T.sRGBEncoding;
        const nmM = new T.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false });
        for (const sx of [-1, 1]) { const pl = new T.Mesh(new T.PlaneGeometry(2.0, 0.38), nmM); pl.position.set(sx * ((Zc.boud === "sans" ? 0.985 : Zc.boud === "fins" ? 1.225 : 1.385) * kW + 0.004), 0.45, 0.9 * kL); pl.rotation.y = sx * Math.PI / 2; piece("boudins").add(pl); }
      }
    }
    if (o.echelle) root.scale.setScalar(o.echelle);
    root.traverse(q => { if (q.isMesh && q.castShadow !== true && !q.material.transparent) q.castShadow = true; });
    if (!o.horsScene) R.scene.add(root);
    const S = { root, M: { torse: pilote }, bobY: 0, volant, manette, moteurs, helices, bras, drapR, drapV, pj, gyro, semi: true, rotH: 0, tDrap: -9, coulDrap: 0, tGerbe: 0, pieces, long: 6.5 * kL };
    fusionnerStatiques(S);
    return S;
  }
  function pavillonCouleur(col) {
    const g = new T.PlaneGeometry(0.6, 0.4, 6, 1); g.translate(0.3, 0, 0);
    const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: col, side: T.DoubleSide })); m.userData.base = g.attributes.position.array.slice(); m.userData.w = 0.6; m.visible = false; return m;
  }
  R.semis = [];
  R.ajouterSemi = function (o) { const V = construireSemi(o); R.semis.push(V); return V; };
  R.modeleZod = function (zod) { return construireSemi({ zod, horsScene: true, sansJury: true }); };   // garage : le zod seul, pour une autre scène
  R.retirerSemi = function (V) { R.scene.remove(V.root); jeterGeo(V.root); R.semis = R.semis.filter(x => x !== V); };
  R.viderSemis = function () { [...R.semis].forEach(R.retirerSemi); };
  // drapeau levé par le juge : 1 = rouge, 2 = vert (quelques secondes)
  R.drapeauSemi = function (V, c) { V.coulDrap = c; V.tDrap = nImg; V.tDrapT = performance.now() / 1000; };
  function gicler(n, f) {
    const E = R.embruns; if (!E) return;
    n = Math.floor(n * (R.qualiteGerbes != null ? R.qualiteGerbes : 1) + Math.random());
    for (let k = 0; k < n; k++) { const p = E.P[E.i]; E.i = (E.i + 1) % E.P.length; f(p); p.l0 = p.life; }
  }
  R.majSemi = function (V, Z, t, dt) {
    const fx = Math.sin(Z.cap), fz = -Math.cos(Z.cap), sx = Math.cos(Z.cap), sz = Math.sin(Z.cap);
    V.bobY = Z.y + 0.9;
    // retourné (v1.63) : bascule en arrière (axe p) ou sur le côté (axe t) ; la coque retournée flotte sur ses boudins
    const kR = Z.ret ? Z.ret * Z.ret * (3 - 2 * Z.ret) : 0, sR = Z.retSens || 1;
    V.root.position.set(Z.x, Z.y + kR * 0.75 + Math.sin(Math.PI * kR) * 1.4, Z.z);
    V.root.rotation.set(Z.p + (Z.figP || 0) + (Z.retAxe === "p" ? sR * kR * Math.PI : 0), -Z.cap, -Z.th - (Z.figR || 0) - (Z.retAxe === "t" ? sR * kR * Math.PI : 0));   // + figures en l'air
    V.volant.rotation.z = -Z.volant * 3 * Math.PI;   // 1,5 tour de chaque côté
    V.manette.rotation.x = -Z.gaz * 0.7;
    for (const m of V.moteurs) { const D0 = ILCA.semirigideData || {}, tr0 = D0.trimRelevage || 0.75, kT = Math.min(1, Z.trim / tr0), kR = Math.max(0, (Z.trim - tr0) / (1 - tr0));
      m.trim.rotation.x = -((D0.angleTrimRoute || 0.3) * kT + ((D0.angleRelevage || 1.15) - (D0.angleTrimRoute || 0.3)) * kR * kR * (3 - 2 * kR) - 0.05);   /* trim puis relevage du moteur entier */ m.dir.rotation.y = Z.volant * 0.45; }   // virage à gauche : l'arrière des moteurs part à gauche (la poussée pousse le tableau arrière à droite)
    V.rotH += dt * (Z.eteint && Z.rpm < 0.05 ? 0 : 8 + 60 * Z.rpm) * (Z.gaz < -0.05 ? -1 : 1);
    for (const h of V.helices) h.rotation.z = V.rotH;
    if (V.gyro) V.gyro.rotation.y = t * 9;
    // drapeau du juge (6 s)
    const tD = performance.now() / 1000 - (V.tDrapT || -99), lev = tD < 6 && V.coulDrap;
    V.drapR.visible = lev && V.coulDrap === 1; V.drapV.visible = lev && V.coulDrap === 2;
    V.bras.rotation.z = lev ? -0.15 : -2.6; V.bras.rotation.x = lev ? -0.2 : 0;
    if (lev) onduler(V.coulDrap === 1 ? V.drapR : V.drapV, t, 9, 0.08);
    onduler(V.pj, t, 7 + Math.abs(Z.v) * 0.3, 0.05 + Math.min(0.08, Math.abs(Z.v) * 0.004));
    if (!(dt > 0)) return;
    // gerbes : nappes le long des boudins au planing, coq de poupe derrière les moteurs, gerbe à chaque retombée
    const v = Math.abs(Z.v), kv = S.clamp((v - 4) / 12, 0, 1);
    if (kv > 0 && !Z.vol) gicler(120 * kv * (1 - 0.8 * (Z.foil || 0)) * dt, p => {
      const side = Math.random() < 0.5 ? -1 : 1, u = -1.2 + Math.random() * 1.6, w = Z.wb * 0.5 + Z.ws * 0.5;
      p.x = Z.x + fx * u + sx * side * 1.15; p.z = Z.z + fz * u + sz * side * 1.15; p.y = w + 0.05;
      const sp = 1.5 + Math.random() * 3 * kv;
      p.vx = Z.vx * 0.6 + sx * side * sp; p.vz = Z.vz * 0.6 + sz * side * sp; p.vy = 0.6 + Math.random() * 1.6 * kv;
      p.life = 0.5 + Math.random() * 0.6; p.taille = 0.2 + Math.random() * 0.35;
    });
    if (v > 6 && Z.propOut < 0.5 && Z.gaz > 0.2) gicler(70 * S.clamp((v - 6) / 14, 0, 1) * dt, p => {
      const side = Math.random() < 0.5 ? -0.45 : 0.45;
      p.x = Z.x - fx * 0.54 * (V.long || 6.5) + sx * side; p.z = Z.z - fz * 0.54 * (V.long || 6.5) + sz * side; p.y = Z.ws + 0.1;
      p.vx = Z.vx * 0.35 - fx * Math.random() * 2 + (Math.random() - 0.5); p.vz = Z.vz * 0.35 - fz * Math.random() * 2 + (Math.random() - 0.5); p.vy = 1.5 + Math.random() * 2.5;
      p.life = 0.6 + Math.random() * 0.6; p.taille = 0.25 + Math.random() * 0.4;
    });
    // moteur relevé alors qu'il tourne : l'hélice bat la surface à moitié sortie et projette un jet d'eau en éventail
    const tilt = Z.tilt || 0, kJet = Math.min(1, tilt * 2.2) * (1 - Math.max(0, tilt - 0.75) * 4) * Math.min(1, Math.abs(Z.gaz) * 2.5) * (Z.eteint ? 0 : 1);
    if (kJet > 0.05) gicler(160 * kJet * dt, p => {
      const side = Math.random() < 0.5 ? -0.45 : 0.45, a = (Math.random() - 0.5) * 1.6, sp = 2 + Math.random() * 4 * kJet;
      p.x = Z.x - fx * 0.57 * (V.long || 6.5) + sx * side; p.z = Z.z - fz * 0.57 * (V.long || 6.5) + sz * side; p.y = Z.ws + 0.05;
      p.vx = Z.vx * 0.3 - fx * sp * Math.cos(a) * Math.sign(Z.gaz || 1) + sx * sp * Math.sin(a); p.vz = Z.vz * 0.3 - fz * sp * Math.cos(a) * Math.sign(Z.gaz || 1) + sz * sp * Math.sin(a); p.vy = 1 + Math.random() * 3.5 * kJet;
      p.life = 0.5 + Math.random() * 0.6; p.taille = 0.15 + Math.random() * 0.35;
    });
    for (const e of Z.evts) if (e.k === "choc" && e.f > 1.6) {
      const I = S.clamp((e.f - 1.2) / 5, 0.15, 1), av = e.avant ? 1 : -1;
      R.gerbe = Math.max(R.gerbe || 0, I * (Z === R.semiSuivi ? 1 : 0));
      gicler(60 + 160 * I, p => {
        const a = (Math.random() - 0.5) * 3, sp = 2 + Math.random() * 5 * I, u = av > 0 ? 0.5 + Math.random() * 1.8 : -2.5 + Math.random();
        p.x = Z.x + fx * u + sx * (Math.random() - 0.5) * 2; p.z = Z.z + fz * u + sz * (Math.random() - 0.5) * 2; p.y = (av > 0 ? Z.wb : Z.ws) + 0.1;
        p.vx = Z.vx * 0.5 + (sx * Math.sin(a) + fx * Math.cos(a) * 0.4) * sp; p.vz = Z.vz * 0.5 + (sz * Math.sin(a) + fz * Math.cos(a) * 0.4) * sp;
        p.vy = 1.5 + Math.random() * 4 * I; p.life = 0.7 + Math.random() * 0.9; p.taille = 0.3 + Math.random() * 0.5;
      });
    }
  };
  // repère au-dessus du bateau visé par le jury
  // remorques du jury : segments [chef, accroche, bateau] posés sur l'eau, couleur ILCA.couleursJury.remorque
  R.cordes = function (L, t) {
    if (!R.cordeL) {
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(6 * 16), 3));
      R.cordeL = new T.LineSegments(g, new T.LineBasicMaterial({ color: (ILCA.couleursJury || {}).remorque || "#E8C547" })); R.cordeL.frustumCulled = false; R.scene.add(R.cordeL);
    }
    const a = R.cordeL.geometry.attributes.position, n = Math.min(16, L.length);
    for (let i = 0; i < n; i++) { const c = L[i]; a.array.set([c[0], R.surface(c[0], c[1], t) + 0.45, c[1], c[2], R.surface(c[2], c[3], t) + 0.35, c[3]], i * 6); }
    R.cordeL.geometry.setDrawRange(0, n * 2); a.needsUpdate = true; R.cordeL.visible = n > 0;
  };
  R.marquerCible = function (s) {
    if (!R.cibleG) {
      const g = new T.Group(), mat = new T.MeshBasicMaterial({ color: ILCA.couleursJury.cible, transparent: true, opacity: 0.85, depthWrite: false });
      const fl = new T.Mesh(new T.ConeGeometry(0.5, 1.0, 4), mat); fl.rotation.x = Math.PI; g.add(fl);
      const an = new T.Mesh(new T.TorusGeometry(3.2, 0.1, 6, 40), mat); an.rotation.x = Math.PI / 2; an.position.y = -6.3; g.add(an);
      g.renderOrder = 4; R.scene.add(g); R.cibleG = g;
    }
    R.cibleG.visible = !!s; R.cibleG.scale.setScalar(1);
    if (s) { const y = R.surface(s.x, s.z, R.UA.uT ? 0 : 0); R.cibleG.position.set(s.x, 6.8 + Math.sin(performance.now() / 300) * 0.25, s.z); R.cibleG.children[1].position.y = -6.6; }
  };
  // Flotte : bateaux supplémentaires (IA, fantômes, replay)
  // modèle selon la série : planche iQFoil ou ILCA
  const construireModele = (scene, o) => { const V = o && DOUBLES[o.serie] ? construireDouble(scene, o, o.serie) : (o && o.serie === "iQFoil" ? construirePlanche : o && o.serie === "Formula Kite" ? construireKite : construireBateau)(scene, o || {}); feuxBateau(V, o && o.serie); if (o && o.skin) appliquerSkin(V, o.skin); return V; };
  // Skins (data/skins.js) : coque, liston, voile, casquette, lunettes ; sans skin = matières d'origine
  function appliquerSkin(B, ids) {
    if (!B || !ILCA.skins) return;
    const v = ILCA.skins.visuel(ids);
    const fini = (m, f) => { if (!m) return; const u = m.userData; if (!u.def) u.def = { c: m.color.getHex(), m: m.metalness, r: m.roughness };
      if (f) { m.color.set(f.c).convertSRGBToLinear(); m.metalness = Math.min(f.m, 0.45); m.roughness = f.r; }   /* pas de carte d'environnement : un vrai métal serait noir */ else { m.color.setHex(u.def.c); m.metalness = u.def.m; m.roughness = u.def.r; } };
    fini(B.matCoque, v.coque); fini(B.matListon, v.liston);
    if (B.matPont) B.matPont.color.set(v.coque ? v.coque.c : "#ffffff").convertSRGBToLinear().lerp(tmpC.set("#ffffff"), 0.25);   // le pont est du même gelcoat que la coque
    fini(B.matCasq, v.casquette); fini(B.matLun, v.lunettes);   // v1.59 : ces deux-là étaient avalés par le commentaire au-dessus
    if (B.voile && B.voile.material && B.voile.material.color) B.voile.material.color.set(v.voile || "#ffffff").convertSRGBToLinear();
    // tenue : couleurs de la combinaison et du pantalon, accessoires sur chaque équipier ; un chapeau ou un masque remplace la casquette ou les lunettes
    const te = v.tenue; fini(B.matNeo, te && { c: te.c, m: 0, r: te.r }); fini(B.matPant, te && { c: te.p, m: 0, r: te.r }); fini(B.matJambe, te && { c: te.p, m: 0, r: te.r });
    const mod = te && te.t ? tenue(te.t) : null;
    if (B.matCasq) B.matCasq.visible = !(mod && mod.chapeau); if (B.matLun) B.matLun.visible = !(mod && mod.visage);
    const couvre = !!(mod && te.t !== "plongeur");   // la tenue couvre le torse : le gilet ne dépasse plus aux épaules
    for (const g of [B.matGilet, B.matGilet2, B.matDetG, B.matDoss].concat((B.autres || []).map(m => m.matGilet))) if (g) g.visible = !couvre;
    for (const m of [B.M, B.ME].concat(B.autres || [])) {
      const t = m && m.torse; if (!t || (!t.userData.tenue && !mod)) continue;
      if (t.userData.tenue) { t.remove(t.userData.tenue); t.userData.tenue = null; }
      if (mod) { t.userData.tenue = mod.g.clone(); t.add(t.userData.tenue); }
    }
    B.skin = ids || "";
  }
  // Accessoires des tenues (data/skins.js, catégorie « tenue »), dans le repère du torse : tête en y 0,77 (rayon 0,105), regard vers -z.
  // h.m(couleur, rugosité, métal) ; h.b boîte, h.s sphère, h.c cylindre, h.t tore, h.l profil tourné. chapeau / visage : cache casquette / lunettes.
  const TENUES = {
    mariniere(h) { h.ep(h.m("#F1F3F4")); const b = h.m("#1F2F55"); for (let i = 0; i < 6; i++) h.t(0.176 + i * 0.0045, 0.0085, b, 0, 0.255 + i * 0.055, 0, 1, 0.74); h.c(0.178, 0.202, 0.35, h.m("#F1F3F4"), 0, 0.4, 0, 0.75);
      h.c(0.112, 0.112, 0.07, h.m("#F4F5F6"), 0, 0.85, 0); h.c(0.075, 0.115, 0.05, h.m("#F4F5F6"), 0, 0.9, 0); h.s(0.032, h.m("#C8102E"), 0, 0.94, 0); return { chapeau: true }; },
    cire(h) { h.ep(h.m("#F2B705", 0.3), 1.12); const j = h.m("#F2B705", 0.3); h.c(0.21, 0.225, 0.52, j, 0, 0.3, 0, 0.8); h.l([[0.0, 0.19], [0.06, 0.18], [0.11, 0.1], [0.12, 0.04], [0.2, -0.02], [0.205, -0.03], [0.11, 0.02]], j, 0, 0.79, 0.02); for (let i = 0; i < 4; i++) h.s(0.014, h.m("#3A2A12"), 0, 0.14 + i * 0.12, -0.172); h.barbe("#E9E6DF"); return { chapeau: true }; },
    cuistot(h) { h.ep(h.m("#FAFAF8", 0.8)); const b = h.m("#FAFAF8", 0.8); h.c(0.115, 0.108, 0.12, b, 0, 0.88, 0); for (let i = 0; i < 6; i++) h.s(0.07, b, Math.cos(i * 1.047) * 0.075, 0.97, Math.sin(i * 1.047) * 0.075); h.s(0.09, b, 0, 1.0, 0); h.c(0.178, 0.202, 0.36, b, 0, 0.4, 0, 0.76); for (let i = 0; i < 4; i++) for (const x of [-0.05, 0.05]) h.s(0.013, h.m("#1B1D20"), x, 0.29 + i * 0.075, -0.145 - i * 0.004); h.t(0.075, 0.02, h.m("#C8102E"), 0, 0.62, 0); h.moust("#4A2F1B"); return { chapeau: true }; },
    surfeur(h) { const peau = h.m("#C99674", 0.65), ch = h.m("#E8C766", 0.85); h.c(0.166, 0.202, 0.36, peau, 0, 0.4, 0, 0.75); h.b(0.386, 0.13, 0.13, peau, 0, 0.545, 0); h.s(0.118, ch, 0, 0.8, 0.018); for (const x of [-1, 1]) h.s(0.05, ch, x * 0.09, 0.71, 0.035, 0.7, 1.6, 1); h.t(0.075, 0.009, h.m("#5B3A1E"), 0, 0.6, -0.02, 1, 1); h.s(0.02, h.m("#F4F1E6"), 0, 0.54, -0.145); return { chapeau: true }; },
    pirate(h) { h.ep(h.m("#8E1B22")); const n = h.m("#17181B", 0.7), or = h.m("#D9A93A", 0.35, 0.4); h.c(0.182, 0.206, 0.4, h.m("#8E1B22"), 0, 0.38, 0, 0.75); h.b(0.09, 0.4, 0.02, h.m("#EDE6D6"), 0, 0.4, -0.148); h.b(0.33, 0.06, 0.24, h.m("#3A2412"), 0, 0.22, 0); h.b(0.07, 0.06, 0.02, or, 0, 0.22, -0.13);
      h.s(0.12, n, 0, 0.84, 0, 1, 0.9, 1); for (const a of [0, 2.094, 4.189]) { const q = h.b(0.29, 0.13, 0.025, n, Math.sin(a) * 0.12, 0.885, Math.cos(a) * 0.12); q.rotation.y = a; q.rotation.x = -0.18; const l = h.b(0.29, 0.014, 0.03, or, Math.sin(a) * 0.131, 0.947, Math.cos(a) * 0.131); l.rotation.y = a; }
      h.s(0.034, n, 0.04, 0.78, -0.092, 1, 1, 0.4); h.t(0.106, 0.006, n, 0, 0.79, 0, 1, 1); h.barbe("#2A1B12"); return { chapeau: true, visage: true }; },
    cowboy(h) { h.ep(h.m("#5A3A22", 0.8), 1.04); const c = h.m("#7A4E2D", 0.8); h.l([[0.0, 0.13], [0.05, 0.15], [0.1, 0.135], [0.112, 0.02], [0.23, 0.025], [0.235, 0.015], [0.11, 0.0]], c, 0, 0.83, 0); h.t(0.114, 0.012, h.m("#2A1B12"), 0, 0.855, 0, 1, 1); h.c(0.184, 0.21, 0.32, h.m("#5A3A22", 0.8), 0, 0.41, 0, 0.77); h.b(0.1, 0.34, 0.03, h.m("#A9502E"), 0, 0.41, -0.15); const e = h.c(0.035, 0.035, 0.012, h.m("#E2B64A", 0.3, 0.5), 0.1, 0.46, -0.16); e.rotation.x = Math.PI / 2; h.t(0.08, 0.026, h.m("#C8102E"), 0, 0.63, 0, 1, 1); return { chapeau: true }; },
    plongeur(h) { const j = h.m("#F2C200", 0.3, 0.2), n = h.m("#101316", 0.5); for (const x of [-0.075, 0.075]) { h.c(0.066, 0.066, 0.42, j, x, 0.36, 0.19); h.s(0.066, j, x, 0.57, 0.19, 1, 0.6, 1); h.c(0.018, 0.018, 0.06, h.m("#C9CED3", 0.3, 0.5), x, 0.63, 0.19); } h.s(0.114, h.m("#16324A"), 0, 0.785, 0.01); h.s(0.09, h.m("#C99674", 0.65), 0, 0.765, -0.03); h.b(0.17, 0.085, 0.05, n, 0, 0.79, -0.1); h.b(0.145, 0.06, 0.012, h.m("#5BC2E8", 0.08, 0.3), 0, 0.79, -0.128); h.b(0.06, 0.035, 0.045, n, 0, 0.705, -0.11); const t = h.t(0.13, 0.013, n, 0.03, 0.68, 0.03, 1, 1); t.rotation.set(1.2, 0.5, 0); const u = h.c(0.012, 0.012, 0.24, j, -0.115, 0.86, 0); u.rotation.x = 0.1; return { chapeau: true, visage: true }; },
    smoking(h) { h.ep(h.m("#111216", 0.45)); const n = h.m("#111216", 0.45), b = h.m("#F7F7F5"); h.c(0.182, 0.206, 0.38, n, 0, 0.39, 0, 0.75); h.b(0.1, 0.34, 0.02, b, 0, 0.42, -0.148); for (const x of [-1, 1]) { const r = h.b(0.035, 0.26, 0.015, h.m("#2B2D34", 0.2), x * 0.06, 0.45, -0.158); r.rotation.z = x * 0.18; const p = h.b(0.05, 0.045, 0.025, h.m("#C8102E", 0.35), x * 0.028, 0.595, -0.135); p.rotation.z = x * 0.25; } h.c(0.098, 0.1, 0.19, n, 0, 0.95, 0); h.c(0.165, 0.165, 0.014, n, 0, 0.86, 0); h.c(0.102, 0.102, 0.035, h.m("#C8102E"), 0, 0.885, 0); return { chapeau: true }; },
    viking(h) { h.ep(h.m("#6B4A2B", 0.9)); h.c(0.178, 0.204, 0.36, h.m("#6B4A2B", 0.9), 0, 0.4, 0, 0.75); h.b(0.33, 0.05, 0.25, h.m("#2A1B12"), 0, 0.2, 0); const f = h.m("#A9B1B8", 0.35, 0.45), os = h.m("#EFE6D0", 0.5), or = h.m("#C9A227", 0.4, 0.4); h.s(0.124, f, 0, 0.81, 0, 1, 1.05, 1); h.t(0.122, 0.014, or, 0, 0.815, 0, 1, 1); h.b(0.022, 0.09, 0.02, or, 0, 0.785, -0.118); for (const x of [-1, 1]) { const q = h.c(0.036, 0.026, 0.09, os, x * 0.15, 0.85, 0); q.rotation.z = -x * 1.1; const c = h.k(0.027, 0.16, os, x * 0.205, 0.94, 0); c.rotation.z = -x * 0.15; }
      h.barbe("#C8742E", 1.6); h.c(0.23, 0.25, 0.13, h.m("#8A7458", 1), 0, 0.54, 0, 0.85); const s = h.c(0.2, 0.2, 0.03, h.m("#8E1B22"), 0, 0.4, 0.2); s.rotation.x = Math.PI / 2; h.s(0.05, f, 0, 0.4, 0.22, 1, 1, 0.6); return { chapeau: true }; },
    requin(h) { h.ep(h.m("#6F8796", 0.45), 1.06); const g = h.m("#6F8796", 0.45), b = h.m("#F1F4F5"), n = h.m("#0E1013", 0.2); h.c(0.186, 0.21, 0.42, g, 0, 0.36, 0, 0.8); h.b(0.2, 0.38, 0.03, b, 0, 0.36, -0.155); h.s(0.15, g, 0, 0.83, 0.02, 1, 1.05, 1.15); h.s(0.1, g, 0, 0.93, -0.12, 0.95, 0.6, 1.3); for (const x of [-1, 1]) { h.s(0.022, b, x * 0.095, 0.92, -0.12); h.s(0.013, n, x * 0.106, 0.92, -0.135); }
      for (let i = 0; i < 7; i++) { const d = h.k(0.014, 0.036, b, -0.075 + i * 0.025, 0.862, -0.17 + Math.abs(i - 3) * 0.012); d.rotation.x = Math.PI; } const a = h.k(0.1, 0.26, g, 0, 0.52, 0.2); a.scale.x = 0.22; a.rotation.x = 0.55; const c = h.k(0.09, 0.2, g, 0, 1.02, 0.06); c.scale.x = 0.2; c.rotation.x = 0.35; return { chapeau: true, visage: true }; },
    ninja(h) { h.ep(h.m("#15161A", 0.8)); h.c(0.178, 0.204, 0.36, h.m("#15161A", 0.8), 0, 0.4, 0, 0.75); const n = h.m("#15161A", 0.8), r = h.m("#C8102E"), f = h.m("#C9CED3", 0.2, 0.5); h.s(0.12, n, 0, 0.785, 0.004); h.b(0.15, 0.042, 0.05, h.m("#C99674", 0.65), 0, 0.785, -0.093); for (const x of [-0.035, 0.035]) h.b(0.024, 0.012, 0.01, n, x, 0.787, -0.12); h.t(0.119, 0.015, r, 0, 0.83, 0, 1, 1); for (const x of [-1, 1]) { const q = h.b(0.03, 0.2, 0.01, r, x * 0.03, 0.75, 0.14); q.rotation.z = x * 0.2; q.rotation.x = -0.3; }
      for (const x of [-1, 1]) { const m = h.c(0.016, 0.016, 0.2, r, x * 0.17, 0.72, 0.15); m.rotation.z = -x * 0.6; const l = h.b(0.03, 0.55, 0.014, f, x * -0.03, 0.4, 0.17); l.rotation.z = -x * 0.6; h.b(0.36 * 0.98, 0.05, 0.25, r, 0, 0.23, 0); } return { chapeau: true, visage: true }; },
    homard(h) { h.ep(h.m("#C8321E", 0.35), 1.1); const r = h.m("#C8321E", 0.35), n = h.m("#0E1013", 0.2); for (let i = 0; i < 5; i++) h.t(0.165 + i * 0.008, 0.036, r, 0, 0.21 + i * 0.075, 0, 1, 0.76); h.s(0.135, r, 0, 0.83, 0.012, 1, 1.1, 1.05); for (const x of [-1, 1]) { h.c(0.008, 0.011, 0.09, r, x * 0.05, 0.99, -0.05); h.s(0.025, n, x * 0.05, 1.04, -0.05); const a = h.c(0.003, 0.008, 0.38, r, x * 0.1, 1.06, -0.16); a.rotation.set(-0.7, 0, -x * 0.35);
      h.s(0.075, r, x * 0.31, 0.6, -0.04, 0.8, 1.2, 0.55); const p = h.k(0.05, 0.17, r, x * 0.33, 0.73, -0.04); p.rotation.z = -x * 0.25; const q = h.k(0.032, 0.13, r, x * 0.26, 0.71, -0.04); q.rotation.z = x * 0.3; } for (let i = 0; i < 3; i++) h.b(0.17 - i * 0.03, 0.06, 0.05, r, 0, 0.1 - i * 0.06, 0.15 + i * 0.04); return { chapeau: true }; },
    chevalier(h) { h.ep(h.m("#B4BCC3", 0.25, 0.5)); const f = h.m("#B4BCC3", 0.25, 0.5), or = h.m("#D9A93A", 0.3, 0.45), n = h.m("#0C0D0F"); h.c(0.178, 0.212, 0.36, f, 0, 0.4, 0, 0.8); h.s(0.17, f, 0, 0.42, -0.03, 1, 1, 0.8); h.b(0.025, 0.3, 0.012, or, 0, 0.42, -0.17); h.b(0.16, 0.025, 0.012, or, 0, 0.47, -0.17); for (const x of [-1, 1]) for (let i = 0; i < 3; i++) h.s(0.09 - i * 0.012, f, x * (0.21 + i * 0.018), 0.57 - i * 0.045, 0, 1, 0.6, 1);
      h.s(0.128, f, 0, 0.82, 0, 1, 1.08, 1); h.c(0.129, 0.115, 0.13, f, 0, 0.75, 0); h.b(0.17, 0.016, 0.03, n, 0, 0.79, -0.116); for (let i = 0; i < 4; i++) h.b(0.011, 0.045, 0.02, n, -0.045 + i * 0.03, 0.73, -0.112); h.t(0.129, 0.009, or, 0, 0.83, 0, 1, 1); for (let i = 0; i < 6; i++) h.s(0.042 - i * 0.004, h.m("#C8102E", 0.9), 0, 0.98 + 0.025 * Math.sin(i * 0.8), -0.03 + i * 0.05, 0.7, 1.1, 1.2); return { chapeau: true, visage: true }; },
    astronaute(h) { h.ep(h.m("#F2F3F5", 0.5), 1.1); const b = h.m("#F2F3F5", 0.5), g = h.m("#9AA2AA", 0.4, 0.3), or = h.m("#E0A92E", 0.08, 0.5); h.c(0.2, 0.225, 0.42, b, 0, 0.36, 0, 0.85); h.b(0.32, 0.42, 0.16, b, 0, 0.4, 0.23); h.b(0.26, 0.04, 0.17, g, 0, 0.5, 0.235); h.b(0.18, 0.11, 0.05, g, 0, 0.4, -0.185); [["#C8102E", -0.05], ["#1FA84F", 0], ["#1D58B0", 0.05]].forEach(([c, x]) => h.s(0.014, h.m(c), x, 0.415, -0.213)); h.t(0.12, 0.025, g, 0, 0.64, 0, 1, 1); h.s(0.175, b, 0, 0.8, 0.012); h.s(0.15, or, 0, 0.8, -0.05, 0.95, 0.8, 0.95); for (const x of [-1, 1]) { const q = h.c(0.03, 0.03, 0.03, g, x * 0.176, 0.8, 0.01); q.rotation.z = Math.PI / 2; h.b(0.08, 0.03, 0.12, h.m("#1D58B0"), x * 0.21, 0.6, 0); } return { chapeau: true, visage: true }; },
    roi(h) { h.ep(h.m("#1D3F73")); h.c(0.178, 0.204, 0.36, h.m("#1D3F73"), 0, 0.4, 0, 0.75); h.b(0.33, 0.045, 0.25, h.m("#E2B64A", 0.22, 0.5), 0, 0.22, 0); const or = h.m("#E2B64A", 0.22, 0.5), r = h.m("#9E1B32", 0.8), bl = h.m("#F7F5EF", 1); h.c(0.108, 0.108, 0.05, or, 0, 0.87, 0); h.s(0.1, r, 0, 0.88, 0, 1, 0.7, 1); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; h.k(0.028, 0.085, or, Math.cos(a) * 0.1, 0.93, Math.sin(a) * 0.1); h.s(0.013, h.m(i % 2 ? "#2F7BF6" : "#C8102E", 0.1, 0.2), Math.cos(a) * 0.112, 0.872, Math.sin(a) * 0.112); }
      const c = h.b(0.44, 0.62, 0.03, r, 0, 0.27, 0.17); c.rotation.x = -0.1; h.t(0.165, 0.045, bl, 0, 0.59, 0, 1.1, 0.8); h.b(0.46, 0.05, 0.05, bl, 0, -0.03, 0.2); h.barbe("#EDEAE2", 1.5); const m = h.c(0.05, 0.05, 0.016, or, 0, 0.45, -0.16); m.rotation.x = Math.PI / 2; return { chapeau: true }; }
  };
  const tenuesPretes = {};
  function tenue(id) {
    if (tenuesPretes[id]) return tenuesPretes[id]; if (!TENUES[id]) return null;
    const G0 = {}, mats = {}, ajoute = (geo, m, x, y, z, sx, sy, sz) => { const g = geo.index ? geo.toNonIndexed() : geo, q = new T.Object3D(); q.position.set(x || 0, y || 0, z || 0); q.scale.set(sx || 1, sy || 1, sz || 1); (G0[m] = G0[m] || []).push([g, q]); return q; };
    const h = {
      m(c, r, me) { const k = c + "|" + (r == null ? 0.6 : r) + "|" + (me || 0); if (!mats[k]) mats[k] = new T.MeshStandardMaterial({ color: new T.Color(c).convertSRGBToLinear(), roughness: r == null ? 0.6 : r, metalness: me || 0 }); return k; },
      b: (a, b, c, m, x, y, z) => ajoute(new T.BoxGeometry(a, b, c), m, x, y, z), s: (r, m, x, y, z, sx, sy, sz) => ajoute(new T.SphereGeometry(r, 14, 10), m, x, y, z, sx, sy, sz),
      c: (r0, r1, l, m, x, y, z, sz) => ajoute(new T.CylinderGeometry(r1, r0, l, 18), m, x, y, z, 1, 1, sz), k: (r, l, m, x, y, z) => ajoute(new T.ConeGeometry(r, l, 10), m, x, y, z),
      t: (R0, r, m, x, y, z, sx, sz) => { const g = new T.TorusGeometry(R0, r, 6, 24); g.rotateX(Math.PI / 2); return ajoute(g, m, x, y, z, sx, 1, sz); }, l: (p, m, x, y, z) => { const g = new T.LatheGeometry(p.slice().reverse().map(q => new T.Vector2(q[0], q[1])), 20); return ajoute(g, m, x, y, z); },
      ep(m, k) { k = k || 1; const q = h.c(0.073 * k, 0.073 * k, 0.388, m, 0, 0.56, 0); q.rotation.z = Math.PI / 2; for (const x of [-1, 1]) h.s(0.08 * k, m, x * 0.19, 0.555, 0); },
      barbe(c, k) { const m = h.m(c, 1); k = k || 1; h.s(0.075, m, 0, 0.71 - 0.02 * (k - 1), -0.055, 1, 0.8 * k, 0.75); for (const x of [-1, 1]) h.s(0.04, m, x * 0.07, 0.745, -0.045, 0.7, 1.2, 0.9); h.moust(c); },
      moust(c) { const m = h.m(c, 1); for (const x of [-1, 1]) { const q = h.s(0.03, m, x * 0.026, 0.735, -0.105, 1.15, 0.42, 0.5); q.rotation.z = -x * 0.2; } }
    };
    const inf = TENUES[id](h) || {}, g = new T.Group();
    // deux maillages au plus (mat et brillant), couleurs portées par les sommets : un AC75 a 8 marins habillés
    const lots = {};
    for (const m of Object.keys(G0)) {
      const M = mats[m], L = lots[M.roughness < 0.42 ? "brillant" : "mat"] = lots[M.roughness < 0.42 ? "brillant" : "mat"] || { P: [], N: [], C: [], r: 0, me: 0 }, v = new T.Vector3(), nm = new T.Matrix3();
      for (const [geo, q] of G0[m]) {
        q.updateMatrix(); nm.getNormalMatrix(q.matrix); const p = geo.attributes.position, n = geo.attributes.normal;
        for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(q.matrix); L.P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); L.N.push(v.x, v.y, v.z); L.C.push(M.color.r, M.color.g, M.color.b); }
        L.r += M.roughness * p.count; L.me += M.metalness * p.count; geo.dispose();
      }
      M.dispose();
    }
    for (const L of Object.values(lots)) {
      const f = new T.BufferGeometry(), n = L.P.length / 3; f.setAttribute("position", new T.Float32BufferAttribute(L.P, 3)); f.setAttribute("normal", new T.Float32BufferAttribute(L.N, 3)); f.setAttribute("color", new T.Float32BufferAttribute(L.C, 3));
      const o = new T.Mesh(f, new T.MeshStandardMaterial({ vertexColors: true, roughness: L.r / n, metalness: L.me / n, side: T.DoubleSide })); o.castShadow = true; g.add(o);
    }
    return (tenuesPretes[id] = { g, chapeau: !!inf.chapeau, visage: !!inf.visage });
  }
  // Portrait d'un marin debout avec sa tenue (Profil) : image faite une fois, gardée en mémoire
  const portraits = {}; let rdP = null, tFinP = 0;
  R.portrait = function (ids, gilet, taille) {
    const cle = [ids, gilet, taille].join("|"); if (portraits[cle]) return portraits[cle];
    if (!rdP) { const cv = document.createElement("canvas"); rdP = new T.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, preserveDrawingBuffer: true }); rdP.outputEncoding = T.sRGBEncoding; }
    rdP.setSize(taille, taille, false);
    const sc = new T.Scene(), g = new T.Group(), B = {}; sc.add(g); sc.add(new T.HemisphereLight(0xffffff, 0x6a7280, 0.95)); const l = new T.DirectionalLight(0xfff2e0, 1.1); l.position.set(-2, 3, -3); sc.add(l); const l2 = new T.DirectionalLight(0x9fc6ff, 0.6); l2.position.set(3, 1.5, 2); sc.add(l2);
    riderFoil(B, g, { gilet, coiffe: "casquette", nation: (R.profil || {}).nation, numero: (R.profil || {}).numero }); const M = B.M, V = (x, y, z) => new T.Vector3(x, y, z); M.torse.position.set(0, 0.9, 0); M.bouts.forEach(b => { b.visible = false; });
    for (const i of [0, 1]) { const s = i ? 1 : -1, ha = V(s * 0.09, 0.88, 0), ge = V(s * 0.13, 0.48, -0.04), pi = V(s * 0.15, 0.07, 0.01), ep = V(s * 0.19, 1.45, 0), co = V(s * 0.36, 1.2, 0.05), ma = V(s * 0.22, 1.0, -0.13);
      lien(M.cuisse[i], ha, ge); lien(M.tibia[i], ge, pi); M.genou[i].position.copy(ge); M.pied[i].position.set(pi.x, 0.04, -0.06); lien(M.bras[i], ep, co); lien(M.avbr[i], co, ma); M.coude[i].position.copy(co); M.main[i].position.copy(ma); M.main[i].quaternion.copy(M.avbr[i].quaternion); }
    appliquerSkin(B, ids); g.rotation.y = 0.45;
    const cam = new T.PerspectiveCamera(26, 1, 0.1, 20); cam.position.set(0, 1.35, -4.75); cam.lookAt(0, 1.0, 0); rdP.render(sc, cam);
    portraits[cle] = rdP.domElement.toDataURL("image/png"); g.traverse(q => { if (q.isMesh && !(q.parent && q.parent === M.torse.userData.tenue)) q.geometry.dispose(); });
    clearTimeout(tFinP); tFinP = setTimeout(() => { if (rdP) { rdP.dispose(); if (rdP.forceContextLoss) rdP.forceContextLoss(); rdP = null; } }, 4000);   // on rend le contexte WebGL au téléphone
    return portraits[cle];
  };
  R.appliquerSkin = appliquerSkin;
  // un bateau posé dans une autre scène (vitrine, essais d'image)
  R.modeleVitrine = (scene, o) => construireModele(scene, o);
  R.poserVitrine = (B, s, t) => majBateau(B, s, t, 1 / 60, false);
  R.ajouterBateau = function (o) {
    const V = construireModele(R.scene, Object.assign({ leger: true }, o || {}));
    // (sillage des adversaires : texture de sillage partagée + V de Kelvin dans le shader)
    if (o && o.sansOmbre) V.root.traverse(q => { if (q.isMesh) q.castShadow = false; });
    // détails (poulies, bouts, accastillage, mains…) : cachés quand le bateau est loin (optimisation v1.25, beaucoup moins d'appels de dessin)
    V.details = []; V.root.updateMatrixWorld(true);
    V.root.traverse(q => { if (!q.isMesh || q === V.voile || !q.visible) return; if (q.userData.detail != null) { if (q.userData.detail) V.details.push(q); return; } if (!q.geometry.boundingSphere) q.geometry.computeBoundingSphere(); const sc = q.getWorldScale(new T.Vector3()); if (q.geometry.boundingSphere.radius * Math.max(sc.x, sc.y, sc.z) < 0.22) V.details.push(q); });
    V.detailsVus = true;
    R.flotte.push(V); return V;
  };
  R.retirerBateau = function (V) {
    R.scene.remove(V.root); R.retirerFeux(V.root);
    if (V.sillage) R.scene.remove(V.sillage.c.mesh);
    V.root.traverse(q => { if (q.isMesh) { q.geometry.dispose(); const m = q.material; if (m.map && m.map !== R.wMat.map) m.map.dispose(); m.dispose(); } });
    R.flotte = R.flotte.filter(x => x !== V);
  };
  R.viderFlotte = function () { [...R.flotte].forEach(R.retirerBateau); };
  function majSillageSimple(W, s, t, dt) {
    sautSillage(W, s, t);
    W.acc += dt;
    if (W.acc > 0.12) {
      W.acc = 0;
      const fx = Math.sin(s.cap), fz = -Math.cos(s.cap), sx = Math.cos(s.cap), sz = Math.sin(s.cap);
      W.c.pts.unshift({ x: s.x - fx * 2.15, z: s.z - fz * 2.15, sx, sz, lx: 0, lz: 0, t, k: Math.min(1, s.v / 2.6) });
      if (W.c.pts.length > W.c.N) W.c.pts.pop();
    }
    majRuban(W.c, t, 0.28, 0.14, 10);
  }
  // Série du joueur (ILCA ou iQFoil) : reconstruit son modèle si besoin
  R.setModele = function (serie) {
    const genre = b => b.double || (b.kite ? "kite" : b.planche ? "planche" : "ilca"), veut = DOUBLES[serie] ? serie : serie === "Formula Kite" ? "kite" : serie === "iQFoil" ? "planche" : "ilca";
    if (!R.bateau || genre(R.bateau) === veut) return;
    R.scene.remove(R.bateau.root); R.retirerFeux(R.bateau.root);
    R.bateau.root.traverse(q => { if (q.isMesh) { q.geometry.dispose(); if (q.material.map && q.material.map !== R.wMat.map) q.material.map.dispose(); q.material.dispose(); } });
    R.bateau = construireModele(R.scene, Object.assign({}, R.profil || {}, { serie }));
  };
  // Change le numéro / drapeau / gilet du bateau du joueur
  R.setProfil = function (o) {
    o = Object.assign({ livree: null }, o);
    R.profil = o;
    if (!R.bateau) return;
    const m = R.bateau.voile.material; if (m.map) m.map.dispose(); m.map = R.bateau.texFn ? R.bateau.texFn(Object.assign({}, R.bateau.o, o)) : R.bateau.planche ? texVoilePlanche(o) : texVoile(o); m.needsUpdate = true;
    R.bateau.o = Object.assign(R.bateau.o || {}, o);
    for (const [k, f] of [["foc", "texFoc"], ["spi", "texSpi"]]) if (R.bateau[k] && R.bateau.double) { const mv = R.bateau[k].mesh.material; if (mv.map) mv.map.dispose(); mv.map = ILCA.details[f](R.bateau.o, R.bateau.double); mv.needsUpdate = true; }
    if (R.bateau.decoF) { const d = R.bateau.decoF, md = d.material; if (md.map) md.map.dispose(); md.map = d.userData.tex(R.bateau.o); md.needsUpdate = true; }
    if (o.gilet != null && R.bateau.matGilet) R.bateau.matGilet.color.set(o.gilet).convertSRGBToLinear();
    if (o.gilet2 != null && R.bateau.matGilet2) R.bateau.matGilet2.color.set(o.gilet2).convertSRGBToLinear();
    if (R.bateau.matDoss) { const d = R.bateau.o; R.bateau.matDoss.map = ILCA.details.texDossard(d.nation, d.numero); R.bateau.matDoss.needsUpdate = true; }
    if (o.skin != null && R.bateau.skin !== o.skin) appliquerSkin(R.bateau, o.skin);
  };

  // =================================================================
  // CAMÉRAS et mise à jour par image
  // =================================================================
  // Charles 20/12 : 3 vues seulement (extérieure, première personne, dessus)
  const VUES = [
    { nom: "Derrière", d: 6.4, h: 1.75, look: 5, lh: 1.25 },
    { nom: "À bord", bord: true },
    { nom: "Dessus (nord en haut)", top: 32 },
    { nom: "Caméra TV", tv: true, d: 6.4, h: 1.75, look: 5, lh: 1.25 }   // plans choisis par jeu.js (realisateur), sinon comme « Derrière »
  ];
  R.VUES = VUES;
  let camYaw = null, camInit = false, nImg = 0;
  R.recadrer = () => { camInit = false; camYaw = null; };   // la caméra repart juste derrière le bateau (début de partie)
  const camPos = new T.Vector3(), camLook = new T.Vector3();

  // Résolution adaptative : si les images ralentissent, on baisse la définition (et on remonte quand ça va)
  const perf = { t0: 0, n: 0, pr: 0, max: 0 };
  function adapterResolution() {
    if (window.__TEST) return;
    const now = performance.now();
    if (!perf.max) { perf.max = Math.min(window.devicePixelRatio || 1, 2); perf.pr = perf.max; perf.t0 = now; }
    perf.n++;
    if (now - perf.t0 > 2000) {
      const fps = perf.n * 1000 / (now - perf.t0); perf.t0 = now; perf.n = 0;
      let pr = perf.pr;
      // Pas de va-et-vient : changer la résolution fait un à-coup, donc on ne remonte
      // qu'après 3 mesures fluides d'affilée et au moins 30 s après la dernière baisse.
      perf.bons = fps > 58 ? (perf.bons || 0) + 1 : 0;
      if (fps < 45 && pr > 1) { pr = Math.max(1, pr - 0.25); perf.tBaisse = now; }
      else if (perf.bons >= 3 && now - (perf.tBaisse || 0) > 30000 && pr < perf.max) { pr = Math.min(perf.max, pr + 0.25); perf.bons = 0; }
      if (pr !== perf.pr && !R.tailleClip) { perf.pr = pr; R.renderer.setPixelRatio(pr); R.resize(); }
      R.fps = fps;
    }
  }
  // ---------- Reflets (qualité haute) : bateaux, bouées et comité vus dans un miroir posé à la surface ----------
  // Une image basse définition (1/4 des pixels) avec seulement ces objets, que l'eau lit en la brouillant avec ses vagues.
  // Coût : une passe de rendu des bateaux en plus (ni ciel, ni mer, ni côte, ni ombres).
  const REF = { rt: null, cam: null, n: 0 };
  function marquerReflets(cx, cz) {   // calque 1 = objets qui se reflètent (et les lumières, sinon ils seraient noirs)
    R.hemi.layers.enable(1); R.sun.layers.enable(1);
    const exclus = new Set(R.reperes || []);
    const marquer = (o, on) => { if (exclus.has(o)) return; if (o.isMesh) { if (on && !(o.material && (o.material.depthWrite === false || (o.material.opacity != null && o.material.opacity < 0.9)))) o.layers.enable(1); else o.layers.disable(1); } for (const k of o.children) marquer(k, on); };
    // seulement les bateaux à moins de 180 m (plus loin le reflet est trop petit pour se voir, et chaque bateau coûte des appels de dessin)
    const proche = V => V && V.root && Math.hypot(V.root.position.x - cx, V.root.position.z - cz) < 180;
    if (R.bateau) marquer(R.bateau.root, true); for (const V of R.flotte) marquer(V.root, proche(V)); if (R.courseG) marquer(R.courseG, true); for (const V of R.semis) marquer(V.root, true);
  }
  const _rv = new T.Vector3(), _rt = new T.Vector3(), _rq = new T.Vector4(), _rp = new T.Vector4(), _rm = new T.Matrix4();
  function rendreReflets(c, s, t) {
    const rd = R.renderer, Q = R.Q, k = Q.reflets;
    const w = Math.max(64, Math.round(rd.domElement.width * k)), h = Math.max(32, Math.round(rd.domElement.height * k));
    if (!REF.rt) { REF.rt = new T.WebGLRenderTarget(w, h, { format: T.RGBAFormat, depthBuffer: true }); REF.rt.texture.encoding = T.sRGBEncoding; REF.rt.texture.generateMipmaps = false; REF.cam = new T.PerspectiveCamera(); REF.cam.layers.set(1); R.UA.uRefl.value = REF.rt.texture; }
    if (REF.rt.width !== w || REF.rt.height !== h) REF.rt.setSize(w, h);
    if (REF.n++ % 30 === 0) marquerReflets(c.position.x, c.position.z);
    // miroir horizontal à la hauteur de l'eau sous le bateau suivi
    const hy = R.surface ? R.surface(s.x, s.z, t) : 0, cam = REF.cam;
    c.updateMatrixWorld();
    _rv.setFromMatrixPosition(c.matrixWorld); if (_rv.y <= hy + 0.05) { R.UA.uRefOn.value = 0; return; }
    _rt.set(0, 0, -1).transformDirection(c.matrixWorld).add(_rv);
    cam.position.set(_rv.x, 2 * hy - _rv.y, _rv.z);
    cam.up.set(0, 1, 0).transformDirection(c.matrixWorld); cam.up.y = -cam.up.y;
    cam.lookAt(_rt.x, 2 * hy - _rt.y, _rt.z);
    cam.near = c.near; cam.far = 3000; cam.updateMatrixWorld();
    cam.projectionMatrix.copy(c.projectionMatrix);
    // plan de coupe oblique : rien sous la surface (dérive, safran, bas de coque) n'apparaît dans le reflet
    _rp.set(0, 1, 0, -hy); _rm.copy(cam.matrixWorld).transpose(); _rp.applyMatrix4(_rm);   // plan → repère caméra
    const e = cam.projectionMatrix.elements;
    _rq.set((Math.sign(_rp.x) + e[8]) / e[0], (Math.sign(_rp.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    _rp.multiplyScalar(2 / _rp.dot(_rq));
    e[2] = _rp.x; e[6] = _rp.y; e[10] = _rp.z + 1 - 0.003; e[14] = _rp.w;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    R.UA.uRefM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    R.UA.uRefH.value = hy;
    const auto = rd.shadowMap.autoUpdate, cc = rd.getClearColor(new T.Color()), ca = rd.getClearAlpha(), fog = R.scene.fog;
    rd.shadowMap.autoUpdate = false; rd.setRenderTarget(REF.rt); rd.setClearColor(0x000000, 0); rd.clear();
    rd.render(R.scene, cam);
    rd.setRenderTarget(null); rd.setClearColor(cc, ca); rd.shadowMap.autoUpdate = auto;
    R.UA.uRefOn.value = 1;
  }
  // Qualité graphique (data/qualite.js) : résolution, ombres, effets de l'eau, longues vagues, gerbes
  R.setQualite = function (nom) {
    const QS = ILCA.qualites || {}, tel = /iPhone|iPad|Android/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) < 900);
    nom = ILCA.qualiteUnique || nom;   // Charles : une seule qualité, pas de choix
    const n = nom && nom !== "auto" && QS[nom] ? nom : (tel ? "moyenne" : "haute"), Q = QS[n];
    if (!Q || !R.renderer) return;
    R.qualite = n; R.Q = Q;
    perf.max = Math.min(window.devicePixelRatio || 1, tel && Q.resolutionMaxTel ? Q.resolutionMaxTel : Q.resolutionMax); perf.pr = perf.max; perf.bons = 0;
    R.renderer.setPixelRatio(perf.max); if (R.resize) R.resize();
    R.sun.castShadow = Q.ombres > 0;
    if (Q.ombres > 0 && R.sun.shadow.mapSize.x !== Q.ombres) { R.sun.shadow.mapSize.set(Q.ombres, Q.ombres); if (R.sun.shadow.map) { R.sun.shadow.map.dispose(); R.sun.shadow.map = null; } }
    for (const m of R.waterMats) { if (m.defines.QUAL !== Q.shader || m.defines.NRIS !== Q.risees) { m.defines.QUAL = Q.shader; m.defines.NRIS = Q.risees; m.needsUpdate = true; } }
    if (R.skyMat.defines.QUAL !== Q.shader) { R.skyMat.defines.QUAL = Q.shader; R.skyMat.needsUpdate = true; }
    R.qualiteGerbes = Q.gerbes; R.qualiteRisees = Q.risees;
    if (!Q.reflets) R.UA.uRefOn.value = 0;
  };
  // =================================================================
  // FAUNE (data/palette.js ILCA.faune) : mouettes qui tournent au-dessus de la flotte, dauphins qui sautent de temps en temps,
  // barque de pêche au mouillage. Peu coûteux : 3 maillages instanciés pour les mouettes, un groupe par dauphin, une barque.
  // =================================================================
  const FA = { g: null, cfg: null, oiseaux: [], dauph: [], tDauph: 0, pech: null };
  const mtmp = new T.Matrix4(), mtmp2 = new T.Matrix4(), qtmp = new T.Quaternion(), etmp = new T.Euler(0, 0, 0, "YXZ"), vtmp = new T.Vector3(), stmp = new T.Vector3(1, 1, 1);
  function dauphinModele(C, ech) {
    const g = new T.Group(), m = new T.MeshStandardMaterial({ color: C.dauphin, roughness: 0.35 }), mv = new T.MeshStandardMaterial({ color: C.ventre, roughness: 0.5 });
    const corps = new T.Mesh(new T.SphereGeometry(0.32, 14, 10), m); corps.scale.set(1, 0.85, 3.6); g.add(corps);
    const ventre = new T.Mesh(new T.SphereGeometry(0.3, 12, 8, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45), mv); ventre.scale.set(0.95, 0.8, 3.3); g.add(ventre);
    const bec = new T.Mesh(new T.ConeGeometry(0.09, 0.35, 8), m); bec.rotation.x = -Math.PI / 2; bec.position.set(0, -0.04, -1.25); g.add(bec);
    const aileron = new T.Mesh(new T.ConeGeometry(0.16, 0.42, 3), m); aileron.scale.set(0.25, 1, 1.4); aileron.rotation.x = 0.5; aileron.position.set(0, 0.36, 0.1); g.add(aileron);
    const queue = new T.Mesh(new T.BoxGeometry(0.75, 0.03, 0.22), m); queue.position.set(0, 0, 1.2); g.add(queue);
    g.scale.setScalar(ech); g.visible = false; return g;
  }
  function barquePeche(C) {
    const g = new T.Group(), coque = new T.MeshStandardMaterial({ color: C.barque, roughness: 0.5 }), bord = new T.MeshStandardMaterial({ color: C.barqueBord, roughness: 0.6 });
    const sh = new T.Shape(), pl = [[0.95, 2.3], [1.05, 0.6], [0.9, -1.2], [0.45, -2.2], [0, -2.6]];
    sh.moveTo(-0.95, 2.3); pl.forEach(([x, z]) => sh.lineTo(x, z)); pl.slice().reverse().slice(1).forEach(([x, z]) => sh.lineTo(-x, z)); sh.lineTo(-0.95, 2.3);
    const gc = new T.ExtrudeGeometry(sh, { depth: 0.75, bevelEnabled: false }); gc.rotateX(Math.PI / 2);
    const c = new T.Mesh(gc, coque); c.position.y = 0.55; g.add(c);
    const gb = new T.ExtrudeGeometry(sh, { depth: 0.12, bevelEnabled: false }); gb.rotateX(Math.PI / 2);
    const b = new T.Mesh(gb, bord); b.position.y = 0.62; b.scale.set(1.02, 1, 1.01); g.add(b);
    const cab = new T.Mesh(new T.BoxGeometry(1.1, 0.95, 1.0), bord); cab.position.set(0, 1.0, -0.7); g.add(cab);
    const toit = new T.Mesh(new T.BoxGeometry(1.25, 0.08, 1.2), coque); toit.position.set(0, 1.5, -0.7); g.add(toit);
    // pêcheur en ciré, canne qui plie, ligne
    const cire = new T.MeshStandardMaterial({ color: C.ciré, roughness: 0.6 });
    const corps = new T.Mesh(new T.CylinderGeometry(0.2, 0.24, 0.75, 10), cire); corps.position.set(0.25, 0.95, 1.2); g.add(corps);
    const tete = new T.Mesh(new T.SphereGeometry(0.13, 10, 8), cire); tete.position.set(0.25, 1.45, 1.2); g.add(tete);
    const canne = new T.Mesh(new T.CylinderGeometry(0.012, 0.02, 2.8, 5), new T.MeshStandardMaterial({ color: C.canne })); canne.position.set(1.05, 1.75, 1.75); canne.rotation.set(0.5, 0, -1.0); g.add(canne);
    const ligne = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(2.25, 2.45, 2.4), new T.Vector3(2.45, 0.0, 2.6)]), new T.LineBasicMaterial({ color: 0xdddddd, transparent: true, opacity: 0.6 })); g.add(ligne);
    g.traverse(q => { if (q.isMesh) q.castShadow = true; });
    { const f = feu(((ILCA.nuit && ILCA.nuit.feux) || {}).poupe, 1.1); f.position.set(0, 1.75, -0.7); g.add(f); }   // nuit : feu de mouillage
    return g;
  }
  R.FA = FA;   // tests
  R.setFaune = function (cfg, posPecheur) {
    if (FA.g) { R.scene.remove(FA.g); R.retirerFeux(FA.g); FA.g.traverse(q => { if (q.geometry) q.geometry.dispose(); if (q.material) q.material.dispose(); }); FA.g = null; }
    const C = (ILCA.faune && ILCA.faune.couleurs) || {}; FA.cfg = cfg || {};
    const g = new T.Group(); FA.g = g; R.scene.add(g);
    // mouettes : corps + 2 ailes, instanciés
    const n = FA.cfg.mouettes || 0; FA.oiseaux = [];
    if (n) {
      const mc = new T.MeshStandardMaterial({ color: C.mouette, roughness: 0.8 }), ma = new T.MeshStandardMaterial({ color: C.aile, roughness: 0.8, side: T.DoubleSide });
      const gc = new T.SphereGeometry(0.11, 8, 6); gc.scale(1, 0.9, 3.2);
      const ga = new T.PlaneGeometry(0.62, 0.2); ga.rotateX(-Math.PI / 2); ga.translate(0.31, 0, 0.02);   // aile droite (pivot à l'épaule) ; la gauche = miroir
      FA.corps = new T.InstancedMesh(gc, mc, n); FA.aileD = new T.InstancedMesh(ga, ma, n); FA.aileG = new T.InstancedMesh(ga, ma, n);
      for (const m of [FA.corps, FA.aileD, FA.aileG]) { m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); g.add(m); }
      for (let i = 0; i < n; i++) FA.oiseaux.push({ a: Math.random() * 6.28, r: 25 + Math.random() * 45, h: 10 + Math.random() * 22, w: (Math.random() < 0.5 ? -1 : 1) * (0.12 + Math.random() * 0.1), ph: Math.random() * 10, cx: null, cz: null });
    }
    FA.dauph = [];
    if (FA.cfg.dauphins) { const mar = FA.cfg.dauphins === "marsouin"; for (let i = 0; i < 3; i++) { const d = dauphinModele(C, mar ? 0.75 : 1.1); g.add(d); FA.dauph.push({ g: d, t0: -1 }); } FA.marsouin = mar; }
    const e = FA.cfg.ecartDauphins || [70, 150]; FA.tDauph = e[0] * 0.4 + Math.random() * e[0] * 0.6;   // le premier passage arrive plus vite
    FA.pech = null;
    if (FA.cfg.pecheur && posPecheur) { const b = barquePeche(C); b.userData.x = posPecheur.x; b.userData.z = posPecheur.z; b.rotation.order = "YXZ"; b.userData.cap = Math.random() * 6.28; g.add(b); FA.pech = b; }
  };
  function majFaune(t, dt, s) {
    if (!FA.g || !s) return;
    const nuit = (R.nuitN || 0) > 0.5;
    // mouettes : chacune tourne autour d'un centre qui suit lentement le bateau ; elles battent des ailes puis planent
    if (FA.corps) {
      const vis = !nuit; FA.corps.visible = FA.aileD.visible = FA.aileG.visible = vis;
      if (vis) FA.oiseaux.forEach((o, i) => {
        if (o.cx == null) { o.cx = s.x; o.cz = s.z; }
        o.cx += (s.x - o.cx) * Math.min(1, dt * 0.05); o.cz += (s.z - o.cz) * Math.min(1, dt * 0.05);
        o.a += o.w * dt;
        const x = o.cx + Math.cos(o.a) * o.r, z = o.cz + Math.sin(o.a) * o.r, y = o.h + Math.sin(t * 0.3 + o.ph) * 2;
        const cap = Math.atan2(-Math.sin(o.a) * o.w, Math.cos(o.a) * o.w);   // direction du vol (tangente)
        const cyc = (t + o.ph) % 7, bat = cyc < 2.2 ? Math.sin(t * 13 + o.ph) * 0.55 : 0.08 + Math.sin(t * 2 + o.ph) * 0.04;
        etmp.set(0, Math.atan2(-(-Math.sin(o.a) * o.w), -(Math.cos(o.a) * o.w)), -Math.sign(o.w) * 0.3); qtmp.setFromEuler(etmp);
        mtmp.compose(vtmp.set(x, y, z), qtmp, stmp); FA.corps.setMatrixAt(i, mtmp);
        mtmp2.makeRotationZ(bat); FA.aileD.setMatrixAt(i, mtmp.clone().multiply(mtmp2));
        mtmp2.makeRotationZ(Math.PI - bat); FA.aileG.setMatrixAt(i, mtmp.clone().multiply(mtmp2).multiply(new T.Matrix4().makeScale(1, -1, 1)));
        void cap;
      });
      if (vis) { FA.corps.instanceMatrix.needsUpdate = FA.aileD.instanceMatrix.needsUpdate = FA.aileG.instanceMatrix.needsUpdate = true; }
    }
    // dauphins : un banc de 2-3 passe à 40-90 m, 3 sauts chacun
    if (FA.dauph.length) {
      FA.tDauph -= dt;
      if (FA.tDauph <= 0) {
        const e = FA.cfg.ecartDauphins || [70, 150]; FA.tDauph = e[0] + Math.random() * (e[1] - e[0]);
        const ang = Math.random() * 6.28, d = 40 + Math.random() * 50, dir = Math.random() * 6.28, nb = 2 + (Math.random() < 0.5 ? 1 : 0);
        FA.dauph.forEach((D, i) => { D.on = i < nb; D.x0 = s.x + Math.cos(ang) * d + i * 3 * Math.cos(dir + 1.4); D.z0 = s.z + Math.sin(ang) * d + i * 3 * Math.sin(dir + 1.4); D.dir = dir; D.t0 = t + i * 0.45; });
      }
      for (const D of FA.dauph) {
        if (!D.on || D.t0 < 0) { D.g.visible = false; continue; }
        const u = t - D.t0, v = 6.5, per = 2.6, saut = FA.marsouin ? 1.0 : 1.25;
        if (u < 0 || u > per * 3) { D.g.visible = false; if (u > per * 3) D.on = false; continue; }
        const k = (u % per) / saut;   // 0..1 pendant le saut, au-delà sous l'eau
        const x = D.x0 + Math.cos(D.dir) * v * u, z = D.z0 + Math.sin(D.dir) * v * u;
        if (k > 1 || nuit) { D.g.visible = false; continue; }
        const hMax = FA.marsouin ? 0.35 : 1.4, y = (R.surface ? R.surface(x, z, t) : 0) - 0.5 + (hMax + 0.5) * Math.sin(Math.PI * k);
        D.g.visible = true; D.g.position.set(x, y, z);
        D.g.rotation.set(Math.cos(Math.PI * k) * (FA.marsouin ? 0.5 : 0.9), -D.dir - Math.PI / 2, 0, "YXZ");
      }
    }
    // barque : posée sur les vagues, évitée au vent
    if (FA.pech) {
      const b = FA.pech, x = b.userData.x, z = b.userData.z, h = R.surface ? R.surface(x, z, t) : 0;
      b.position.set(x, h - 0.35, z);
      const pX = R.surface ? (R.surface(x + 1.5, z, t) - R.surface(x - 1.5, z, t)) / 3 : 0, pZ = R.surface ? (R.surface(x, z + 2, t) - R.surface(x, z - 2, t)) / 4 : 0;
      b.rotation.set(Math.atan(pZ) * 0.8, b.userData.cap + Math.sin(t * 0.05) * 0.3, -Math.atan(pX) * 0.8);
    }
  }
  R.maj = function (s, t, dt, opts) {
    nImg++;
    adapterResolution();
    // mer FFT (option « Vagues ») : grande cascade à chaque image, petite une image sur deux
    const fft = true;   // Charles : toujours la mer FFT
    if (fft !== R.fftOn) { R.fftOn = fft; vvRef = null; }
    if (R.fftOn && R.ocean && R.ocean.ref) {
      R.ocean.A.calculer(t, R.ocean.lambda, dt); R.texFA.needsUpdate = true; R.texFAs.needsUpdate = true;
      // clapot et longues vagues : une image sur deux chacun (en alternance, pour lisser le coût)
      if (nImg % 2 === 0) { R.ocean.B.calculer(t, R.ocean.lambda * 0.8, dt * 2); R.texFB.needsUpdate = true; }
      else if (!R.Q || R.Q.houleLarge) { R.ocean.C.calculer(t, R.ocean.lambda * 0.5, dt * 2); R.texFC.needsUpdate = true; R.texFCs.needsUpdate = true; R.Czero = false; }
      else if (!R.Czero) { const a = R.ocean.C.amp; R.ocean.C.amp = 0; R.ocean.C.calculer(t, 0, dt); R.ocean.C.amp = a; R.texFC.needsUpdate = true; R.texFCs.needsUpdate = true; R.Czero = true; }   // qualité basse : longues vagues à plat
    }
    // s = état suivi par la caméra ; opts.joueur = état du bateau du joueur (par défaut s)
    const sj = opts.joueur || s, B = opts.visuelCible || opts.modele || R.bateau, BJ = opts.modele || R.bateau;   // modele : bateau construit ailleurs (js/bordmodele.js)
    R.bateau.root.visible = !opts.cacherJoueur;
    if (!opts.cacherJoueur) majBateau(R.bateau, sj, t, dt, false);
    majFaune(t, dt, sj);
    const camP = R.cam.position;
    for (const a of (opts.autres || [])) {
      if (!a.V || !a.s) continue;
      const d = Math.hypot(a.s.x - camP.x, a.s.z - camP.z);
      a.V.root.visible = d < 3000 && !a.cache;
      if (!a.V.root.visible) continue;
      majBateau(a.V, a.s, t, dt, d > 180 && a.V !== B);
    }
    R.semisVus = [];
    for (const q of (opts.semis || [])) { if (!q.V || !q.Z) continue; R.majSemi(q.V, q.Z, t, dt); R.semisVus.push(q.Z); }
    R.semiSuivi = sj.semi ? sj : null;
    majSillage(R.sillage, sj, t, dt, genreDe(sj, BJ));
    majTrail(sj, opts.autres || [], t, dt, sj.semi ? null : BJ);
    majEmbruns(R.embruns, sj, t, dt, genreDe(sj, BJ)); majFlocons(R.flocons, sj, t);
    const bobY = B.bobY;
    R.wakeMat.uniforms.uT.value = t;
    // La grille fine se recale exactement d'une maille (200 m / 320) : ses sommets retombent sur
    // les mêmes points du monde, donc les vagues ne « sautent » pas. (v0.7 recalait de 0,5 m
    // pour des mailles de 0,625 m : l'eau se redessinait autrement toutes les 0,2-0,3 s.)
    const CELL = 200 / 320, wx = Math.round(s.x / CELL) * CELL, wz = Math.round(s.z / CELL) * CELL;
    R.water.position.set(wx, 0, wz);
    // Les anneaux du large suivent le bateau en continu : pas de recalage brusque au loin.
    R.waterFar.position.set(s.x, 0, s.z);
    // sensation de vitesse : la surface de l'eau défile ~60 % plus vite que la vitesse réelle (réglable : ILCA.physique.fluxEau)
    const gF = ILCA.physique.fluxEau != null ? ILCA.physique.fluxEau : 0.6;
    if (dt > 0 && s.v) { R.flux = R.flux || new T.Vector2(); R.flux.x += Math.sin(s.cap) * s.v * (s.fV || 1) * dt * gF; R.flux.y += -Math.cos(s.cap) * s.v * (s.fV || 1) * dt * gF; }
    for (const m of R.waterMats) {
      if (R.flux) m.uniforms.uFlux.value.copy(R.flux);
      m.uniforms.uT.value = t;
      m.uniforms.uFoam.value = S.clamp((s.TWS - 10) / 13, 0, 0.85);   // moutons dès ~11 nds (TWS en nœuds)
      m.uniforms.uChop.value = S.clamp(0.05 + Math.pow(s.TWS / 13, 1.4), 0.06, 1.8);   // rides : presque rien dans la pétole, serrées à 12 nds, mer formée à 22
      // vaguelettes : apparaissent dès ~2 nds, pleines vers 8 nds, réglables dans data/physique.js
      m.uniforms.uRid.value = S.clamp((s.TWS - 1.5) / 6.5, 0, 1) * (ILCA.physique.vaguelettes != null ? ILCA.physique.vaguelettes : 1);
      m.uniforms.uHole.value.set(wx, wz, 99);
    }
    majVentVisuel(s);
    const Vv = VUES[opts.vue] || VUES[0], haut = Vv.top && Vv.top * ((opts.orbite && opts.orbite.zoom) || 1) > 300;
    R.water.visible = !haut;
    R.waterMats[1].uniforms.uHole.value.z = haut ? -1 : 99;
    const near = haut ? 20 : Vv.bord && !s.semi ? 0.3 : 0.1;   // à bord : ses propres bras ne bouchent pas la vue
    if (!opts.camera && R.cam.near !== near) { R.cam.near = near; R.cam.updateProjectionMatrix(); }
    R.sky.position.set(s.x, 0, s.z);
    R.skyMat.uniforms.uT.value = t;
    // nuages ancrés au monde (on peut passer dessous) qui avancent avec le vent, ~1,6 × le vent de surface
    { const kN = 1.4 / 1500, wv = R.waterMats[0].uniforms.uWind.value, vN = Math.max(2, s.TWS || 8) * 0.5144 * 1.6;
      R.derNuage = R.derNuage || { x: 0, z: 0 };
      if (dt > 0) { R.derNuage.x += wv.x * vN * dt; R.derNuage.z += wv.y * vN * dt; }
      // en course, mêmes nuages que le modèle de vent (un grain qu'on voit est un grain qui souffle)
      const dN = (opts.risees && opts.risees.nuage) || R.derNuage, G = (opts.risees && opts.risees.grains) || [];
      R.UA.uNuage.value.set((s.x - dN.x) * kN, (s.z - dN.z) * kN, -dN.x * kN, -dN.z * kN);
      for (let i = 0; i < 3; i++) { const g = G[i]; R.UA.uGrain.value[i].set(g ? g.x0 * kN : 0, g ? g.z0 * kN : 0, g ? g.r * kN * 1.3 : 1, g ? g.I : 0); } }
    R.sun.position.set(s.x + R.sunDir.x * 30, R.sunDir.y * 30, s.z + R.sunDir.z * 30);
    R.sun.target.position.set(s.x, 0, s.z);
    if (opts.ombre) { R.sun.position.copy(opts.ombre).addScaledVector(R.sunDir, 30); R.sun.target.position.copy(opts.ombre); }   // ombres nettes autour du marin, pas du centre du bateau
    if (opts.risees) {
      const P = opts.risees.puffs, F = opts.risees.fondu, G = opts.risees.grains || [], N = opts.risees.nuage || { x: 0, z: 0 };
      // les grains d'abord (pression sous le nuage, molle derrière, comme dans js/vent.js M.a), puis les risées
      const L = [], b = opts.risees.base ? opts.risees.base() : null, wd = b ? b.dir * Math.PI / 180 : 0, wx = -Math.sin(wd), wz = Math.cos(wd);
      for (const g of G.slice(0, 3)) { const gx = g.x0 + N.x, gz = g.z0 + N.z;
        L.push([gx + wx * g.r * 0.3, gz + wz * g.r * 0.3, g.r, 0.35 * g.I], [gx - wx * g.r * 1.4, gz - wz * g.r * 1.4, g.r * 1.18, -0.22 * g.I]); }
      // les risées les plus proches d'abord (avant : les 24 premières de la liste, celles près du bateau pouvaient ne pas s'afficher)
      const nq = Math.min(24, (R.qualiteRisees || 24)) - L.length, bx = s.x || 0, bz = s.z || 0;
      const proches = P.map(p => [p, Math.max(0, Math.hypot(p.x - bx, p.z - bz) - p.r)]).sort((u, v) => u[1] - v[1]);
      for (let i = 0; i < proches.length && i < nq; i++) { const p = proches[i][0]; L.push([p.x, p.z, p.r, p.I * F(p)]); }
      for (const m of R.waterMats) for (let i = 0; i < 24; i++) {
        const p = L[i]; m.uniforms.uG.value[i].set(p ? p[0] : 0, p ? p[1] : 0, p ? p[2] : 1, p ? p[3] : 0);
      }
    }
    R.skyMat.uniforms.uSun.value = R.sunDir;
    // vue carte : bouées, comité et bateau grossis pour rester visibles
    const ech = haut ? S.clamp(Vv.top * ((opts.orbite && opts.orbite.zoom) || 1) / 70, 1, 60) : 1;
    R.bateau.root.scale.setScalar(ech); R.flotte.forEach(V => V.root.scale.setScalar(ech));
    R.majCourse(opts.course, t, Object.assign({}, opts, { bateau: opts.tv && opts.tv.pos ? { x: opts.tv.pos.x, z: opts.tv.pos.z } : opts.joueur || s, echelle: ech, tws: s.TWS }));   // caméra TV : bouées grossies selon la distance à la caméra
    // caméra
    const V = VUES[opts.vue] || VUES[0];
    R.bateau.M.torse.visible = true; R.flotte.forEach(F => F.M.torse.visible = true);
    if (nImg % 15 === 7 && R.tuilesRelief) for (const u of R.tuilesRelief) {   // relief : moitié moins fin au-delà de 1,5 km
      const loin = u.ctr.distanceTo(R.cam.position) - u.r > 1500;
      if (loin !== u.loin) { u.loin = loin; u.g.setIndex(loin ? u.i2 : u.i1); }
    }
    if (nImg % 15 === 0) for (const F of R.flotte) {   // détails visibles seulement à moins de 70 m de la caméra
      const pr = F.root.position.distanceTo(R.cam.position) < 70;
      if (F.details && pr !== F.detailsVus) { F.detailsVus = pr; for (const q of F.details) q.visible = pr; }
    }
    for (const q of (R.semis || [])) if (q.M) q.M.torse.visible = true;
    const VB = s.semi && opts.visuelCible && opts.visuelCible.semi ? opts.visuelCible : B;   // bateau où l'on est (voilier ou semi-rigide du jury)
    VB.M.torse.visible = !V.bord;   // à bord : on ne voit pas sa propre tête
    if (!VB.semi && VB.bordVu !== !!V.bord) { VB.bordVu = !!V.bord; for (const k of ["bras", "coude", "brasAv", "brasAr", "coudeAv", "coudeAr"]) for (const q of [].concat(VB.M[k] || [])) q.visible = !V.bord; }   // ni le haut de ses bras, collé à l'œil
    if (camYaw === null) camYaw = s.cap;
    let dy = s.cap - camYaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
    camYaw += dy * Math.min(1, dt * 2.4);
    const cx = Math.sin(camYaw), cz = -Math.cos(camYaw), c = R.cam;
    let tp, tl, roll = 0;
    c.up.set(0, 1, 0);
    const TVo = V.tv && opts.tv && opts.tv.pos ? opts.tv : null;
    if (TVo) { tp = new T.Vector3(TVo.pos.x, TVo.pos.y + (TVo.plan === "eau" ? R.surface(TVo.pos.x, TVo.pos.z, t) : 0), TVo.pos.z); tl = new T.Vector3(TVo.look.x, TVo.look.y, TVo.look.z); }
    else if (V.top) { const z0 = (opts.orbite && opts.orbite.zoom) || 1; tp = new T.Vector3(s.x, V.top * z0, s.z + 0.01); tl = new T.Vector3(s.x, 0, s.z); c.up.set(0, 0, -1); }
    else if (V.side) {
      const wind = V.side > 0 ? 0 : Math.PI, lx = Math.sin(wind), lz = -Math.cos(wind);
      tp = new T.Vector3(s.x - lx * 7, 3, s.z - lz * 7); tl = new T.Vector3(s.x + lx * 40, 0.5, s.z + lz * 40);
    } else if (V.bord) {
      // PREMIÈRE PERSONNE (Charles : à améliorer) : les yeux du barreur, regard vers l'étrave et un peu sous le vent
      // (penons, guindant), l'horizon penche avec la gîte, la tête suit le rappel ; au semi-rigide : debout derrière la console
      VB.root.updateMatrixWorld();
      const ob = opts.orbite || { yaw: 0, pitch: 0 };
      if (VB.semi) {
        tp = VB.root.localToWorld(new T.Vector3(-0.15, 2.05, 1.0));
        tl = VB.root.localToWorld(new T.Vector3(-Math.sin(ob.yaw) * 14, 1.5 + ob.pitch * 8, -Math.cos(ob.yaw) * 14));
        roll = -(s.th || 0) * 0.5;
      } else {
        // la tête se place dans le repère du corps (plate-forme qui vole comprise : avant, sur foils, la caméra restait dans l'eau),
        // le regard dans celui du bateau, vers un point devant l'étrave : on voit le bateau, la route et un peu les voiles
        const D0 = B.M.torse.parent, plan = B.pl || B.root, tete = D0.localToWorld(new T.Vector3(0, 0.82, -0.1).applyEuler(B.M.torse.rotation).multiplyScalar(B.M.torse.scale.x || 1).add(B.M.torse.position)), q = plan.worldToLocal(tete.clone());
        const VB1 = (ILCA.vueBord || {})[s.serie] || (ILCA.vueBord || {}).defaut || { x: 0, y: 0, z: 0, devant: 9, bas: 0.35 }; q.x *= VB1.serre != null ? VB1.serre : 1; q.y += VB1.y || 0; q.z += VB1.z || 0; q.x += (VB1.x || 0) * -s.coteBome;
        const vx = -q.x * 0.8 - 0.5 * s.coteBome, vz = -VB1.devant, cy = Math.cos(ob.yaw), sy = Math.sin(ob.yaw); tp = plan.localToWorld(q.clone());
        tl = plan.localToWorld(new T.Vector3(q.x + vx * cy + vz * sy, q.y - VB1.bas + ob.pitch * 7, q.z + vz * cy - vx * sy));
        roll = -s.th * s.coteBome * 0.75;
      }
    } else {
      const ob = opts.orbite || { yaw: 0, pitch: 0, zoom: 1 };
      // kite : caméra plus loin et regard plus haut pour voir l'aile ; planche : un peu plus loin (gréement haut, vol)
      const ce = (opts.camEch || 1) * (B.kite ? 2.3 : B.planche ? 1.15 : (B.double && (ILCA.foils[B.double] || {}).camEch) || (B.D && B.D.ac ? 2 : 1)), yw = camYaw + ob.yaw, ox = Math.sin(yw), oz = -Math.cos(yw), dd = V.d * ob.zoom * ce;
      // grosse mer (data/physique.js cameraMer) : la caméra descend avec le bateau dans les creux, les crêtes passent au-dessus de l'horizon
      const gros = B.double && (ILCA.foils[B.double] || {}).camHaut ? ILCA.foils[B.double] : null;   // grands foilers : caméra au-dessus du pont (camHaut), on voit les foils et leur traînée
      const CM = ILCA.cameraMer || { suit: 0.5, regard: 0.3 }, gm = S.clamp(((R.hsMer || 0) - (CM.des || 1.6)) / ((CM.plein || 4) - (CM.des || 1.6)), 0, 1);
      tp = new T.Vector3(s.x - ox * dd, Math.max(0.8, (V.h * ce * (1 - (gros ? 0 : gm * (CM.baisse || 0))) + (gros ? gros.camHaut || 0 : 0) + ob.pitch * 8) * ob.zoom) + bobY * (0.5 + gm * (CM.suit - 0.5)), s.z - oz * dd);
      tl = new T.Vector3(s.x + cx * V.look * 0.3 * ce, V.lh * ce + bobY * (0.3 + gm * (CM.regard - 0.3)) + (B.kite ? 3.5 : 0), s.z + cz * V.look * 0.3 * ce);
      if (B.pl) { tp.y += B.pl.position.y * 0.7; tl.y += B.pl.position.y * 0.7; }   // la caméra monte avec le vol
      roll = -s.th * s.coteBome * 0.16;
      // sensation de vitesse : la caméra traîne un peu plus quand ça va vite, et tremble quand l'étrave tape
      const kn = s.v * (s.fV || 1) / 0.514;
      tp.addScaledVector(new T.Vector3(ox, 0, oz), -S.clamp((kn - 3) / 7, 0, 1) * 0.7);
      tp.y -= S.clamp((kn - 2.5) / 6, 0, 1) * 0.3;   // plus bas quand ça va vite : l'eau défile plus près
      R.secousse = Math.max((R.secousse || 0) * Math.exp(-dt * 6), Math.min(1, s.semi ? Math.max(0, (s.choc || 0) - 1.2) / 4 : (s.choc || 0) * 0.5));
      if (R.secousse > 0.02) { const a = R.secousse * 0.09; tp.x += (Math.random() - 0.5) * a; tp.y += (Math.random() - 0.5) * a; tp.z += (Math.random() - 0.5) * a; tl.y += (Math.random() - 0.5) * a * 0.6; }
    }
    // champ de vision qui s'ouvre avec la vitesse (sauf vues de dessus)
    const fovV = TVo ? TVo.fov : R.fovBase + (V.bord ? 12 : 0) + (V.top ? 0 : S.clamp((s.v * (s.fV || 1) / 0.514 - 2) / 7, 0, 1) * 11 + S.clamp((s.v * (s.fV || 1) / 0.514 - 9) / 6, 0, 1) * 7);
    if (Math.abs(R.cam.fov - fovV) > 0.05) { R.cam.fov += (fovV - R.cam.fov) * Math.min(1, dt * 1.5); R.cam.updateProjectionMatrix(); }
    if (TVo && TVo.coupe && Math.abs(R.cam.fov - fovV) > 0.05) { R.cam.fov = fovV; R.cam.updateProjectionMatrix(); }
    if (!camInit || V.top || V.bord || (TVo && TVo.coupe)) { camPos.copy(tp); camLook.copy(tl); camInit = true; }
    else { camPos.lerp(tp, Math.min(1, dt * 6)); camLook.lerp(tl, Math.min(1, dt * 8)); }
    // la caméra ne passe jamais sous une vague
    if (!V.top) { const ys = R.surface(camPos.x, camPos.z, t) + (V.bord ? 0.25 : 0.6); if (camPos.y < ys) camPos.y = ys; }
    c.position.copy(camPos);
    // petite vibration continue qui grandit avec la vitesse (comme une caméra fixée sur la coque)
    if (!V.top && !V.side && !TVo && dt > 0) {
      const kn2 = s.v * (s.fV || 1) / 0.514, av = S.clamp((kn2 - 2) / 8, 0, 1) * 0.022 * (0.6 + 0.4 * S.clamp((s.TWS || 0) / 18, 0, 1));
      c.position.y += av * (Math.sin(t * 23.1) * 0.6 + Math.sin(t * 37.7 + 1.3) * 0.4);
      c.position.x += av * 0.5 * Math.sin(t * 29.3 + 0.7);
    }
    c.lookAt(camLook);
    if (roll) c.rotateZ(roll);
    { const on = opts.modele && opts.modele.inverse ? 1 : 0; for (const m of R.waterMats) { m.uniforms.uBoatOn.value = on; if (on) m.uniforms.uBoat.value.copy(opts.modele.inverse); } R.water.renderOrder = R.waterFar.renderOrder = on; R.sky.renderOrder = on * 2;   // à bord : le bateau d'abord, la mer ne se calcule que là où elle se voit
    }
    if (opts.camera) {   // caméra tenue par un autre module : les yeux du marin qui marche à bord (js/bord.js)
      const K = opts.camera; c.position.copy(K.p); c.quaternion.copy(K.q); if (Math.abs(c.fov - K.fov) > 0.01 || c.near !== K.near) { c.fov = K.fov; c.near = K.near; c.updateProjectionMatrix(); } camInit = false;
    }
    for (const m of R.waterMats) m.uniforms.uCam.value.copy(c.position);
    if (R.Q && R.Q.reflets && !V.top && !opts.camera) rendreReflets(c, s, t); else R.UA.uRefOn.value = 0;
    if (nImg % (opts.ombresSur || 2) === 0 || dt === 0) R.renderer.shadowMap.needsUpdate = true;
    // au fond du bateau, sans fenêtre : inutile de dessiner la mer ; sous la casquette : pas d'embruns
    let caches = null; if (opts.sansMer || opts.sansEmbruns) { caches = []; if (opts.sansMer) { if (!R.mers) { R.mers = []; R.scene.traverse(m => { if (m.isMesh && R.waterMats.includes(m.material)) R.mers.push(m); }); } caches.push(...R.mers); } if (opts.sansEmbruns && R.embruns) caches.push(R.embruns.pts); caches = caches.filter(m => m && m.visible); for (const m of caches) m.visible = false; }
    R.renderer.render(R.scene, c); if (caches) for (const m of caches) m.visible = true;
    if (R.apresRendu) R.apresRendu();   // clip vidéo/GIF (js/clip.js) : copie l'image juste après le rendu
  };

  R.outils = { coqueLoft, foilLoft, fuseau, lien, unitCyl, profil };   // formes partagées avec js/bordmodele.js
  R.gicler = gicler;

  // décale l'image horizontalement (fraction de la largeur) : sur l'accueil, le bateau à droite du titre
  let decal = 0, decalW = 0;
  R.decalage = function (f) {
    const w = window.innerWidth, h = window.innerHeight;
    if (Math.abs(f - decal) < 1e-4 && w === decalW) return;
    decal = f; decalW = w;
    if (f) R.cam.setViewOffset(w, h, -w * f, 0, w, h); else R.cam.clearViewOffset();
  };
  // clip du replay : on rend directement à la taille de la vidéo (9:16 ou 16:9), puis on revient à l'écran
  R.forcerTaille = function (t) {
    R.tailleClip = t || null;
    R.renderer.setPixelRatio(t ? 1 : (perf.pr || perf.max || Math.min(window.devicePixelRatio || 1, 2)));
    R.resize();
  };
  R.resize = function () {
    const w = R.tailleClip ? R.tailleClip.w : window.innerWidth, h = R.tailleClip ? R.tailleClip.h : window.innerHeight;
    R.renderer.setSize(w, h, false);
    R.cam.aspect = w / h;
    R.fovBase = w / h < 1.2 ? 70 : 54;
    R.cam.fov = R.fovBase;
    R.cam.updateProjectionMatrix();
    decalW = 0; R.decalage(decal);
  };

  ILCA.rendu = R;
})();
