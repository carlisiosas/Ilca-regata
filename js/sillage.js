// =====================================================================
// SILLAGE PERSISTANT : une texture « trail » (vue de dessus) qui suit le bateau.
// Chaque bateau y peint l'écume de son sillage (rouge) et l'eau lissée (vert) ;
// la texture s'efface doucement : l'écume reste plusieurs secondes puis se dissout.
// L'eau (rendu.js) lit cette texture et la mélange à l'écume de la mer.
// Le V de Kelvin, lui, est calculé directement dans le shader de l'eau (il suit le bateau).
// =====================================================================
(function (G) {
  const ILCA = G.ILCA;

  function Sillage(T, opts) {
    opts = opts || {};
    this.N = opts.N || 256;                 // pixels de côté
    this.L = opts.L || 180;                 // mètres couverts (0,7 m par pixel)
    this.vie = opts.vie || 9;               // s : temps pour que l'écume tombe à ~1/3
    const mk = () => { const c = document.createElement("canvas"); c.width = c.height = this.N; return c; };
    this.cv = mk(); this.tmp = mk();
    this.g = this.cv.getContext("2d"); this.gt = this.tmp.getContext("2d");
    this.g.fillStyle = "#000"; this.g.fillRect(0, 0, this.N, this.N);
    this.tex = new T.CanvasTexture(this.cv);
    this.tex.wrapS = this.tex.wrapT = T.ClampToEdgeWrapping;
    this.tex.minFilter = T.LinearFilter; this.tex.magFilter = T.LinearFilter; this.tex.generateMipmaps = false; this.tex.flipY = false;
    this.cx = 0; this.cz = 0; this.init = false;
    this.prec = new Map();                  // id → dernières positions peintes
    this.tF = 0;
  }
  const px = function (S, x, z) { return [(x - S.cx) / S.L * S.N + S.N / 2, (z - S.cz) / S.L * S.N + S.N / 2]; };

  // garde la zone centrée sur le bateau suivi (décalage par pixels entiers : pas de flou)
  Sillage.prototype.suivre = function (x, z) {
    const tx = this.L / this.N;
    if (!this.init) { this.cx = Math.round(x / tx) * tx; this.cz = Math.round(z / tx) * tx; this.init = true; return; }
    const di = Math.round((x - this.cx) / tx), dj = Math.round((z - this.cz) / tx);
    if (Math.abs(di) < this.N * 0.15 && Math.abs(dj) < this.N * 0.15) return;
    // v1.59 : remettre le mode « source-over » (peindre() laisse « lighter ») ; sinon le noir n'effaçait rien
    // et chaque décalage ajoutait une copie décalée de tout le sillage : traces sur tout le plan d'eau au portant
    this.gt.globalCompositeOperation = "copy"; this.gt.drawImage(this.cv, 0, 0);
    this.g.globalCompositeOperation = "source-over";
    this.g.fillStyle = "#000"; this.g.fillRect(0, 0, this.N, this.N);
    this.g.drawImage(this.tmp, -di, -dj);
    this.cx += di * tx; this.cz += dj * tx;
  };
  // efface doucement (par paquets de 0,15 s : en 8 bits un effacement trop fin ne ferait rien)
  Sillage.prototype.effacer = function (dt) {
    this.tF += dt;
    if (this.tF < 0.15) return;
    const a = 1 - Math.exp(-this.tF / this.vie); this.tF = 0;
    this.g.globalCompositeOperation = "source-over";
    this.g.fillStyle = "rgba(0,0,0," + Math.max(a, 4 / 255).toFixed(4) + ")";
    this.g.fillRect(0, 0, this.N, this.N);
  };
  // D'où part la traînée (data/qualite.js ILCA.traces) : la ou les coques quand le bateau est posé, les foils et les safrans quand
  // il vole. genre = série du bateau ; renvoie [{ n (nom), x, z, l (largeur), f (force), coque }] ; le nom change avec le bord : pas de
  // trait entre l'ancien et le nouveau foil quand le bateau vire.
  const TR = () => ILCA.traces || {};
  function trace(genre) { return TR()[genre] || TR().defaut || { coque: [{ av: -2, lat: 0, l: 0.45, f: 1 }], etrave: { av: 0.6, lat: 0.62 }, avant: 1.9 }; }
  function sources(s, genre) {
    const C = trace(genre), fx = Math.sin(s.cap), fz = -Math.cos(s.cap), sx = Math.cos(s.cap), sz = Math.sin(s.cap), out = [];
    const vol = C.vol ? Math.max(0, Math.min(1, s.vol || 0)) : 0, sv = s.coteBome || 1;
    const pose = (L, k, coque) => { if (k <= 0.03) return; L.forEach((q, i) => {
      for (const c of q.deux ? [-1, 1] : q.sv ? [sv] : [1]) out.push({ n: (coque ? "c" : "v") + i + (c > 0 ? "+" : "-"), x: s.x + fx * q.av + sx * q.lat * c, z: s.z + fz * q.av + sz * q.lat * c, av: q.av, lat: q.lat * c, l: q.l, f: q.f * k, coque });
    }); };
    pose(C.coque, C.vol ? 1 - vol : 1, true); if (C.vol) pose(C.vol, vol, false);
    return out;
  }
  Sillage.trace = trace; Sillage.sources = sources;
  // un bateau peint son sillage entre sa position précédente et l'actuelle
  // s : état (x, z, cap, v en m/s, choc, surf, vol) ; k : 1 pour le joueur, moins pour les autres ; genre : série (« semi » pour un RIB)
  Sillage.prototype.peindre = function (id, s, k, genre) {
    const p = this.prec.get(id), dd = p ? Math.hypot(s.x - p.x, s.z - p.z) : 0;
    // on attend d'avoir avancé d'un pixel : sinon les traits se superposent et l'écume dépendrait de la vitesse
    if (p && dd < this.L / this.N * 1.1) return;
    const C = trace(genre), v = s.v || 0, kv = Math.max(0, Math.min(1, (v - 0.4) / 2.4)), pts = {}, src = sources(s, genre);
    for (const q of src) pts[q.n] = q;
    const vol = C.vol ? Math.max(0, Math.min(1, s.vol || 0)) : 0;
    if (C.etrave && vol < 0.5) {
      const fx = Math.sin(s.cap), fz = -Math.cos(s.cap), sx = Math.cos(s.cap), sz = Math.sin(s.cap), E = C.etrave;
      for (const c of [-1, 1]) pts["e" + c] = { x: s.x + fx * E.av + sx * E.lat * c, z: s.z + fz * E.av + sz * E.lat * c };
    }
    this.prec.set(id, { x: s.x, z: s.z, pts });
    if (!p || dd > 8 || kv <= 0) return;
    const g = this.g, m = this.N / this.L;
    g.globalCompositeOperation = "lighter"; g.lineCap = "butt";
    const trait = (a, b, larg, r, gr) => {
      if (!a || !b) return;
      const A = px(this, a.x, a.z), B = px(this, b.x, b.z), w = larg * m, kw = Math.min(1, w);   // plus fin qu'un pixel : on garde la largeur et on baisse la force
      g.strokeStyle = "rgb(" + Math.round(r * kw) + "," + Math.round(gr * kw) + ",0)"; g.lineWidth = Math.max(1, w);
      g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(B[0], B[1]); g.stroke();
    };
    // écume : presque rien dans la pétole, bien blanche quand ça va vite (surf, étrave qui tape)
    // v1.2 : traînée bien visible dès 3 nds (demande de Charles), toujours rien dans la pétole
    const kf = Math.pow(Math.max(0, Math.min(1, (v - 1.4) / 2.8)), 1.5);   // 2026-12-20 : moins de grosses taches blanches derrière le bateau (avant (v-0.8)/2.2)
    const fo = (150 + 60 * (s.surf || 0) + 60 * Math.min(1, s.choc || 0)) * kf * k, vl = Math.min(v, 9);
    for (const q of src) {
      const a = p.pts[q.n]; if (!a) continue;
      if (q.coque) {
        trait(a, q, q.l + 1.95 + 0.5 * vl, 0, 30 * kv * k * Math.min(1, q.f));   // eau lissée (vert) : bande plus large que la coque
        trait(a, q, q.l + 0.35 + 0.1 * vl, fo * 0.32 * q.f, 10 * kv * k);         // bord de la traînée
        trait(a, q, q.l + 0.05 * vl, fo * 0.55 * q.f, 0);                         // cœur bouillonnant
      } else {
        // foil ou safran qui perce l'eau : trait fin et bien blanc, presque pas d'eau lissée autour
        trait(a, q, q.l + 0.55, fo * 0.2 * q.f, 14 * kv * k * q.f);
        trait(a, q, q.l + 0.28, fo * 0.95 * q.f, 0);
      }
    }
    // écume des vagues d'étrave le long des bordés
    const fb = (40 + 50 * kf) * kf * k * (1 - vol);
    trait(p.pts["e-1"], pts["e-1"], 0.45, fb, 0); trait(p.pts.e1, pts.e1, 0.45, fb, 0);
  };
  Sillage.prototype.oublier = function (id) { this.prec.delete(id); };
  Sillage.prototype.vider = function () { this.g.globalCompositeOperation = "source-over"; this.g.fillStyle = "#000"; this.g.fillRect(0, 0, this.N, this.N); this.prec.clear(); this.init = false; };

  ILCA.Sillage = Sillage;
})(typeof window !== "undefined" ? window : globalThis);
