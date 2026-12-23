// =====================================================================
// À BORD : règles sans affichage. Marcher (zones, marches, obstacles), manœuvre des voiles étape par étape, guide « que faire maintenant ».
// V = { haut (voile hissée ou affalée sur le pont), h (part hissée 0..1), sac (voile portée), att (voile posée à l'avant), amure, ecoute, drisse, ris, e (écoute 0..1), vise, main }
// Une voile est à un seul endroit : hissée (haut), en train d'être accrochée (att), dans les bras (sac) ou dans la soute.
// =====================================================================
(function (g) {
  const ILCA = g.ILCA, D = ILCA.bordData, clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, k) => a + (b - a) * k;
  const Z = []; for (const z of D.zones) { Z.push(z); if (z.deux) Z.push(Object.assign({}, z, { r: [-z.r[1], -z.r[0], z.r[2], z.r[3]] })); }
  const hauteur = (z, zz) => Array.isArray(z.y) ? lerp(z.y[0], z.y[1], clamp((zz - z.r[2]) / (z.r[3] - z.r[2]), 0, 1)) : z.y;
  // le sol sous (x, z) le plus proche du niveau y ; null = on ne peut pas y aller
  function sol(x, z, y) {
    let m = null; for (const q of Z) { const r = q.r; if (x < r[0] || x > r[1] || z < r[2] || z > r[3]) continue; const h = hauteur(q, z), d = Math.abs(h - y); if (d <= D.pas.marcheMax && (!m || d < m.d)) m = { y: h, d, zone: q }; }
    if (m && !m.zone.bas) for (const w of D.murs) if (Math.hypot(x - w.c[0], z - w.c[1]) < w.c[2]) return null;
    return m;
  }
  // P = { x, y, z } ; on glisse le long des bords et autour des obstacles
  function marcher(P, dx, dz) {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.08)); dx /= n; dz /= n;
    for (let i = 0; i < n; i++) { let s = null, k = null; for (const [a, b] of [[dx, dz], [dx, 0], [0, dz], [dx * 0.6 + dz * 0.6, dz * 0.6 - dx * 0.6], [dx * 0.6 - dz * 0.6, dz * 0.6 + dx * 0.6]]) { if (!a && !b) continue; s = sol(P.x + a, P.z + b, P.y); if (s) { k = [a, b]; break; } } if (!s) break; P.x += k[0]; P.z += k[1]; P.y = s.y; P.zone = s.zone; }
    return P;
  }

  // ---------------------------------------------------------------- voiles
  const NOMS = Object.keys(D.voiles), risDe = v => v ? D.voiles[v].ris : 0;
  const creer = v => ({ haut: v, h: 1, sac: null, att: null, amure: false, ecoute: false, drisse: false, ris: risDe(v), e: 0.7, manuel: false, finie: null });
  const bonne = twa => { const E = D.ecoute, k = clamp((Math.abs(twa) - E.pres[0]) / (E.portant[0] - E.pres[0]), 0, 1); return lerp(E.pres[1], E.portant[1], k); };
  const reglee = (V, twa) => Math.abs(V.e - bonne(twa)) <= D.ecoute.vert;
  const rangee = (V, v) => V.haut !== v && V.att !== v && V.sac !== v;
  const caseDe = v => { const i = NOMS.indexOf(v), S = D.soute; return [i % 2 ? S.x : -S.x, S.y, S.z[i]]; };
  // part de la vitesse du bateau avec ces voiles
  function rendement(V, twa) { const p = D.part; if (!V.haut || V.h < 0.03) return p.gv; const ec = Math.max(0, Math.abs(V.e - bonne(twa)) - D.ecoute.vert), q = clamp(1 - ec * 1.6, p.mou, 1); return p.gv + (1 - p.gv) * V.h * q; }
  // ce qu'on peut faire à un poste ; renvoie une liste [{ k, t (clé de texte), v, moulin | tenir }], la première est la plus utile
  function actions(V, poste, twa) {
    const G = D.gestes, L = [], tenir = (k, x) => L.push(Object.assign({ k, t: k, tenir: G[k] || 0.25 }, x)), moulin = (k, n, x) => L.push(Object.assign({ k, t: k, moulin: n }, x));
    const libre = !V.sac;
    if (poste.startsWith("sac:")) { const v = poste.slice(4); if (V.sac === v) tenir("ranger", { tenir: 0.5 }); else if (libre && rangee(V, v)) tenir("prendre", { v, tenir: 0.4 }); }
    else if (poste === "avant") { if (V.haut && V.h <= 0.001 && libre && !V.att) tenir(V.drisse || V.ecoute || V.amure ? "decrocher" : "plier"); else if (V.sac && !V.haut && !V.att) tenir("amure", { v: V.sac }); else if (V.att && libre && !V.drisse && !V.ecoute) tenir("plier"); }
    else if (poste === "ecouteV") { if (V.att && !V.ecoute && libre) tenir("ecoute"); }
    else if (poste === "mat") {
      if (V.att && !V.drisse && libre) tenir("drisse"); const but = risDe(V.att || (V.haut && V.h > 0.5 ? V.haut : null)); if (libre && (V.att || V.haut) && V.ris !== but) moulin("ris", G.ris * Math.abs(D.risPar[V.ris] - D.risPar[but]) / 0.14, { t: V.ris < but ? "prisRis" : "largueRis", but });
    } else if (poste === "colonne") {
      if (V.att && V.amure && V.ecoute && V.drisse && libre && V.ris === risDe(V.att)) moulin("hisser", G.hisser * D.voiles[V.att].tete / 31); else if (V.haut && V.h > 0 && libre) tenir("affaler");
    } else if (poste.startsWith("ecoute")) { if (V.haut && V.h > 0.99 && libre) { const c = bonne(twa); if (V.e < c + 0.3) moulin("border", G.border); if (V.e > 0.05) tenir("choquer"); if (V.e > c + D.ecoute.vert) L.reverse(); } }
    return L;
  }
  // une action progresse de d (part de l'action, 0..1) ; renvoie true quand l'action est finie
  function avancer(V, A, d, a) {
    const k = A.k; if (k === "hisser") { V.h = clamp((V.haut === V.att ? V.h : 0) + d, 0, 1); V.haut = V.att; if (V.h >= 1) { V.att = null; V.e = 0.12; V.manuel = true; return true; } return false; }
    if (k === "affaler") { V.h = clamp(V.h - d, 0, 1); V.manuel = true; if (V.h > 0) return false; V.amure = V.ecoute = V.drisse = true; return true; }
    if (k === "border" || k === "choquer") { V.e = clamp(V.e + (k === "border" ? d : -d), 0, 1); V.manuel = true; return false; }
    return a >= 1 ? (finir(V, A), true) : false;
  }
  function finir(V, A) {
    const k = A.k; if (k === "prendre") V.sac = A.v; else if (k === "ranger") V.sac = null;
    else if (k === "decrocher") V.amure = V.ecoute = V.drisse = false;
    else if (k === "plier") { V.sac = V.att || V.haut; V.att = V.haut = null; V.h = 0; V.amure = false; }
    else if (k === "amure") { V.att = V.sac; V.sac = null; V.amure = true; V.ecoute = V.drisse = false; V.h = 0; } else if (k === "ecoute") V.ecoute = true; else if (k === "drisse") V.drisse = true; else if (k === "ris") V.ris = A.but;
  }
  // prochaine étape pour porter la voile « but » : { k, poste, v } ; null = c'est fait
  function suite(V, but, twa) {
    if (V.haut === but && V.h >= 1) { if (V.ris !== risDe(but)) return { k: "ris", poste: "mat" }; return V.manuel && !reglee(V, twa) ? { k: "regler", poste: "ecoute" } : null; }
    if (V.haut && V.haut !== V.att) { if (V.h > 0) return { k: "affaler", poste: "colonne" }; return { k: V.amure || V.drisse || V.ecoute ? "decrocher" : "plier", poste: "avant", v: V.haut }; }
    if (V.att && V.att !== but) return { k: "plier", poste: "avant", v: V.att };
    if (V.sac && V.sac !== but) return { k: "ranger", poste: "sac:" + V.sac, v: V.sac };
    if (!V.att) return V.sac ? { k: "amure", poste: "avant", v: but } : { k: "prendre", poste: "sac:" + but, v: but };
    if (!V.ecoute) return { k: "ecoute", poste: "ecouteV" }; if (!V.drisse) return { k: "drisse", poste: "mat" }; if (V.ris !== risDe(but)) return { k: "ris", poste: "mat" };
    return { k: "hisser", poste: "colonne" };
  }
  // en route vers un poste : passer par la descente ou l'échelle quand on n'est pas au même étage ; renvoie [x, z] ou le poste à prendre
  function chemin(P, cible, bas) {
    const dessous = P.y < 1.1 && P.z < 6.3; if (dessous === !!bas) return null;
    if (dessous) return P.z < -3 && cible[2] < 3 ? { poste: "panneauBas" } : { p: [0, 2.6, 7.2] };
    return P.z < 2 ? { poste: "panneau" } : { p: [0, 1.6, 5.6] };
  }
  // ---------------------------------------------------------------- la vie à bord (data/bordvie.js), mêmes calculs dans le jeu et sur le serveur
  const Hh = 3600e3, hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return (h >>> 0) / 4294967296; };
  // un imprévu est-il là ? tiré au sort par période, toujours pareil pour un bateau donné ; fait = dernière fois qu'on l'a réglé. Renvoie null ou { depuis, r (0..1, pour choisir l'endroit) }
  function imprevu(k, graine, t, fait, depart) { const q = ILCA.bordVie.taches[k], P = q.parH * Hh, n = Math.floor(t / P); for (let i = n; i > n - 2; i--) { const c = graine + "|" + k + "|" + i; if (hash(c) > q.prob) continue; const d = (i + 0.6 * hash(c + "d")) * P; if (d <= t && t < d + P * 1.4 && d > (depart || 0) && !(fait >= d)) return { depuis: d, r: hash(c + "l") }; } return null; }
  const neDe = b => Math.max(b.ne || 0, b.dep || 0);   // un bateau part neuf : pas d'imprévu avant son départ
  const graineDe = b => (b.nom || "") + (b.id || "");
  // facteur de vitesse des réglages faits à la main, encore valables
  function gainVie(b, t) { if (!b.vie) return 1; let g2 = 1; for (const k in b.vie) { const q = ILCA.bordVie.taches[k]; if (q && q.gain && t < b.vie[k] + q.dure * Hh) g2 *= q.gain; } return Math.min(ILCA.bordVie.gainMax, g2); }
  // un geste est fini : le serveur l'accepte ou non (rien si c'est trop tôt ou si l'imprévu n'existe pas)
  function soin(b, k, t) {
    const q = ILCA.bordVie.taches[k]; if (!q) return false; const V = b.vie || (b.vie = {}); if (q.cat === "imprevu" ? !imprevu(k, graineDe(b), t, V[k] || 0, neDe(b)) : t < (V[k] || 0) + q.h * Hh) return false;
    V[k] = t; b.en = Math.min(100, b.en + (q.energie || 0)); b.etat = Math.min(100, b.etat + (q.etat || 0)); return true;
  }
  // --- boire, manger, dormir (data/bordobjets.js bordBesoins) : b.be = { soif, faim, sommeil }, réserves de 0 à 100
  const BE = ILCA.bordBesoins, SOINS = ["soif", "faim", "sommeil"], besoins = b => b.be || (b.be = { soif: BE.debut, faim: BE.debut, sommeil: BE.debut });
  // h heures passent ; quand personne ne s'en occupe, le marin finit par se servir tout seul, tard
  function vivre(b, h) { const e = besoins(b); for (const k of SOINS) { const q = BE[k]; e[k] = clamp(e[k] + (k === "sommeil" && b.dort ? q.dort : -q.h) * h, 0, 100); if (e[k] <= q.auto) e[k] = q.remet; } }
  function consommer(b, k) { const c = BE.conso[k]; if (!c) return false; const e = besoins(b); for (const s in c) e[s] = clamp(e[s] + c[s], 0, 100); return true; }
  const forme = b => { let g2 = 1; if (b.be) for (const k of SOINS) if (b.be[k] < BE.bas) g2 *= BE.freine; return g2; };   // réserve trop basse : le bateau va un peu moins vite
  ILCA.bordRegles = { besoins, vivre, consommer, forme, imprevu, graineDe, neDe, gainVie, soin, sol, marcher, creer, bonne, reglee, rangee, caseDe, rendement, actions, avancer, finir, suite, chemin, risDe, NOMS };
})(typeof window !== "undefined" ? window : globalThis);
