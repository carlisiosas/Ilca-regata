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
  // un bateau peint son sillage entre sa position précédente et l'actuelle
  // s : état (x, z, cap, v en m/s, choc, surf, th) ; k : 1 pour le joueur, moins pour les autres
  Sillage.prototype.peindre = function (id, s, k) {
    const fx = Math.sin(s.cap), fz = -Math.cos(s.cap), sx = Math.cos(s.cap), sz = Math.sin(s.cap);
    const ar = [s.x - fx * 2.0, s.z - fz * 2.0];
    const v = s.v || 0, kv = Math.max(0, Math.min(1, (v - 0.4) / 2.4));
    const p = this.prec.get(id);
    const pts = { ar, g: [s.x + fx * 0.6 - sx * 0.62, s.z + fz * 0.6 - sz * 0.62], d: [s.x + fx * 0.6 + sx * 0.62, s.z + fz * 0.6 + sz * 0.62] };
    if (!p) { this.prec.set(id, pts); return; }
    const dd = Math.hypot(ar[0] - p.ar[0], ar[1] - p.ar[1]);
    // on attend d'avoir avancé d'un pixel : sinon les traits se superposent et l'écume dépendrait de la vitesse
    if (dd < this.L / this.N * 1.1) return;
    this.prec.set(id, pts);
    if (dd > 8 || kv <= 0) return;
    const g = this.g, m = this.N / this.L;
    g.globalCompositeOperation = "lighter"; g.lineCap = "butt";
    const trait = (a, b, larg, r, gr) => {
      const A = px(this, a[0], a[1]), B = px(this, b[0], b[1]);
      g.strokeStyle = "rgb(" + Math.round(r) + "," + Math.round(gr) + ",0)"; g.lineWidth = Math.max(1, larg * m);
      g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(B[0], B[1]); g.stroke();
    };
    // eau lissée (vert) : bande plus large que le bateau
    trait(p.ar, ar, 2.4 + 0.5 * v, 0, 30 * kv * k);
    // écume du tableau arrière (rouge) : plus dense quand ça va vite, au surf et quand ça tape
    // écume : presque rien dans la pétole, bien blanche quand ça va vite (surf, étrave qui tape)
    // v1.2 : traînée bien visible dès 3 nds (demande de Charles), toujours rien dans la pétole
    const kf = Math.pow(Math.max(0, Math.min(1, (v - 1.4) / 2.8)), 1.5);   // 2026-12-20 : moins de grosses taches blanches derrière le bateau (avant (v-0.8)/2.2)
    const fo = (150 + 60 * (s.surf || 0) + 60 * Math.min(1, s.choc || 0)) * kf * k;
    trait(p.ar, ar, 0.8 + 0.1 * v, fo * 0.32, 10 * kv * k);   // bord de la traînée
    trait(p.ar, ar, 0.45 + 0.05 * v, fo * 0.55, 0);               // cœur bouillonnant
    // écume des vagues d'étrave le long des bordés
    const fb = (40 + 50 * kf) * kf * k;
    trait(p.g, pts.g, 0.45, fb, 0); trait(p.d, pts.d, 0.45, fb, 0);
  };
  Sillage.prototype.oublier = function (id) { this.prec.delete(id); };
  Sillage.prototype.vider = function () { this.g.globalCompositeOperation = "source-over"; this.g.fillStyle = "#000"; this.g.fillRect(0, 0, this.N, this.N); this.prec.clear(); this.init = false; };

  ILCA.Sillage = Sillage;
})(typeof window !== "undefined" ? window : globalThis);
