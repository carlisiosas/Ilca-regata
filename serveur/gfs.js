// =====================================================================
// PRÉVISIONS GFS de la NOAA (domaine public, sans clé ni quota) : vent à 10 m, grille mondiale d'un degré, lue dans les fichiers GRIB2
// du dépôt ouvert noaa-gfs-bdp-pds. On ne télécharge que les deux champs utiles (environ 80 Ko chacun) grâce aux index.
// Décodage maison : grille latitude / longitude (modèle 3.0), valeurs simples (5.0), complexes (5.2) et à différences (5.3).
// =====================================================================
"use strict";
const BASE = "https://noaa-gfs-bdp-pds.s3.amazonaws.com/", H = 3600000;
function decoder(b) {
  if (b.toString("latin1", 0, 4) !== "GRIB") throw new Error("GRIB"); let p = 16, G = null, R = null, bm = null, vals = null; const s16 = o => { const v = b.readUInt16BE(o); return v & 0x8000 ? -(v & 0x7fff) : v; }, s32 = o => { const v = b.readUInt32BE(o); return v & 0x80000000 ? -(v & 0x7fffffff) : v; };
  while (p < b.length - 4) {
    const n = b.readUInt32BE(p), s = b[p + 4];
    if (s === 3) { if (b.readUInt16BE(p + 12) !== 0) throw new Error("grille"); G = { nx: b.readUInt32BE(p + 30), ny: b.readUInt32BE(p + 34), la: s32(p + 46) / 1e6, lo: s32(p + 50) / 1e6, di: b.readUInt32BE(p + 63) / 1e6, dj: b.readUInt32BE(p + 67) / 1e6, scan: b[p + 71] }; }
    else if (s === 5) { R = { n: b.readUInt32BE(p + 5), t: b.readUInt16BE(p + 9), r: b.readFloatBE(p + 11), e: s16(p + 15), d: s16(p + 17), bits: b[p + 19] }; if (R.t === 2 || R.t === 3) Object.assign(R, { manque: b[p + 22], ng: b.readUInt32BE(p + 31), lref: b[p + 35], lbits: b[p + 36], gref: b.readUInt32BE(p + 37), ginc: b[p + 41], gfin: b.readUInt32BE(p + 42), gbits: b[p + 46], ordre: R.t === 3 ? b[p + 47] : 0, oct: R.t === 3 ? b[p + 48] : 0 }); else if (R.t !== 0) throw new Error("codage " + R.t); }
    else if (s === 6) { if (b[p + 5] !== 255) throw new Error("masque"); }
    else if (s === 7) vals = lire(b, p + 5, R);
    p += n;
  }
  return Object.assign(G, { v: vals });
}
function lire(b, o, R) {
  let q = o * 8; const bits = n => { let v = 0; while (n > 0) { const r = 8 - (q & 7), k = Math.min(r, n); v = v * (1 << k) + ((b[q >> 3] >> (r - k)) & ((1 << k) - 1)); q += k; n -= k; } return v; }, cale = () => { q = (q + 7) & ~7; }, ech = Math.pow(2, R.e), dix = Math.pow(10, -R.d), out = new Float32Array(R.n);
  if (R.t === 0) { for (let i = 0; i < R.n; i++) out[i] = (R.r + bits(R.bits) * ech) * dix; return out; }
  if (R.manque) throw new Error("valeurs manquantes"); const sg = n => { const s = bits(1), v = bits(n * 8 - 1); return s ? -v : v; }; const h = []; let min = 0; if (R.t === 3) { for (let i = 0; i < R.ordre; i++) h.push(sg(R.oct)); min = sg(R.oct); }
  const lire1 = n => { const T = new Array(R.ng); for (let i = 0; i < R.ng; i++) T[i] = n ? bits(n) : 0; cale(); return T; }, ref = lire1(R.bits), larg = lire1(R.lbits).map(x => x + R.lref), long = lire1(R.gbits).map(x => x * R.ginc + R.gref); long[R.ng - 1] = R.gfin;
  const X = new Float64Array(R.n); let k = 0; for (let g = 0; g < R.ng; g++) for (let i = 0; i < long[g]; i++) X[k++] = ref[g] + (larg[g] ? bits(larg[g]) : 0); if (k !== R.n) throw new Error("longueur");
  if (R.ordre === 1) { X[0] = h[0]; for (let i = 1; i < R.n; i++) X[i] += min + X[i - 1]; } else if (R.ordre === 2) { X[0] = h[0]; X[1] = h[1]; for (let i = 2; i < R.n; i++) X[i] += min + 2 * X[i - 1] - X[i - 2]; }
  for (let i = 0; i < R.n; i++) out[i] = (R.r + X[i] * ech) * dix; return out;
}
const chemin = (run, f) => { const d = new Date(run).toISOString(), h = d.slice(11, 13); return BASE + "gfs." + d.slice(0, 10).replace(/-/g, "") + "/" + h + "/atmos/gfs.t" + h + "z.pgrb2.1p00.f" + String(f).padStart(3, "0"); };
async function octets(u, h) { for (let i = 0; ; i++) try { const r = await fetch(u, { headers: h || {}, signal: AbortSignal.timeout(20000) }); if (!r.ok) { const e = new Error("HTTP " + r.status); e.http = r.status; throw e; } return Buffer.from(await r.arrayBuffer()); } catch (e) { if (i >= 2 || e.http === 404 || e.http === 403) throw e; await new Promise(r => setTimeout(r, 800)); } }
// dernier calcul complet (toutes les 6 h, disponible 4 à 5 h après)
async function dernier(t, heures) { for (let k = 0; k < 6; k++) { const run = Math.floor((t - 3.5 * H) / (6 * H)) * 6 * H - k * 6 * H; try { await octets(chemin(run, heures) + ".idx"); return run; } catch (e) { if (!e.http) throw e; } } throw new Error("aucun calcul"); }
// zones : { x0, y0, d (degrés entiers), nx, ny } ; renvoie { t0, dt, n, z } au format de js/large.js (demi-nœuds, u puis v)
async function telecharger(run, zones, heures, dt) {
  const n = heures / dt + 1, Z = zones.map(z => Object.assign({}, z, { w: new Int8Array(n * z.nx * z.ny * 2) })); let suite = 0;
  const un = async () => { while (suite < n) { const q = suite++, u = chemin(run, q * dt), L = (await octets(u + ".idx")).toString().split("\n"); for (const [c, nomC] of [[0, "UGRD"], [1, "VGRD"]]) { const i = L.findIndex(x => x.includes(":" + nomC + ":10 m above ground:")); if (i < 0) throw new Error("champ"); const a = +L[i].split(":")[1], z = +L[i + 1].split(":")[1], G = decoder(await octets(u, { Range: "bytes=" + a + "-" + (z - 1) })); if (G.nx !== 360 || G.scan !== 0) throw new Error("grille"); for (const Q of Z) for (let j = 0; j < Q.ny; j++) for (let k = 0; k < Q.nx; k++) { const v = G.v[Math.round(G.la - Q.y0 - j * Q.d) * 360 + ((Q.x0 + k * Q.d) % 360 + 360) % 360]; Q.w[((q * Q.ny + j) * Q.nx + k) * 2 + c] = Math.max(-127, Math.min(127, Math.round(v * 1.943844 * 2))); } } } };
  await Promise.all([un(), un(), un(), un()]); return { t0: run, dt: dt * H, n, z: Z };
}
module.exports = { dernier, telecharger, decoder };
