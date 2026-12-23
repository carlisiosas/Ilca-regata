// =====================================================================
// COURSE AU LARGE : le serveur fait avancer les bateaux en vrai, jeu ouvert ou fermé (Charles 23/12).
// Règles partagées : js/large.js ; réglages : data/large.js. Une seule route : POST /large { a: action, jeton, … }.
// Rien ne se perd aux mises à jour : une course = un fichier dans <volume>/large, et au redémarrage chaque course
// rattrape le temps écoulé par pas de 5 minutes. Météo : GFS de la NOAA (gfs.js), gardée sur disque ; si le service ne répond pas,
// on garde la dernière prévision, et à défaut une météo inventée, annoncée comme telle dans le jeu.
// Essais : LARGE_X = accélération du temps, METEO_SIM=1 = météo inventée.
// =====================================================================
"use strict";
const fs = require("fs"), path = require("path"), crypto = require("crypto"), zlib = require("zlib"), GFS = require("./gfs.js");
module.exports = function ({ log, dossier, nomPropre, compte }) {
  const ILCA = globalThis.ILCA, L = ILCA.large, D = ILCA.largeData, H = L.H, PAS = D.pas * 1000, DIR = path.join(dossier, "large");
  const X = process.env.ILCA_TEST ? +process.env.LARGE_X || 1 : 1, B0 = +process.env.LARGE_BASE || Date.now(), ici = () => X === 1 ? Date.now() : Math.round(B0 + (Date.now() - B0) * X), SIM = !!process.env.METEO_SIM;
  const courses = new Map(), sales = new Set(); let records = {}, liens = {}, W = null, WGZ = null, essaiMeteo = 0, enCours = false, visite = Date.now();
  const ecrire = (f, s) => { try { fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(path.join(DIR, f + ".tmp"), s); fs.renameSync(path.join(DIR, f + ".tmp"), path.join(DIR, f)); } catch (e) { log("large : sauvegarde impossible", f, e.message); } };
  const fichier = id => "c-" + id + ".json";
  function sauver() { for (const id of sales) { const c = courses.get(id); if (c) ecrire(fichier(id), JSON.stringify(c)); } sales.clear(); }
  function supprimer(id) { courses.delete(id); sales.delete(id); try { fs.unlinkSync(path.join(DIR, fichier(id))); } catch (e) {} }

  // ---------------------------------------------------------------- météo
  function poser(w) { W = w; W.id = Math.floor(w.pris / 1000).toString(36) + (w.sim ? "s" : ""); WGZ = zlib.gzipSync(JSON.stringify({ id: W.id, t0: W.t0, dt: W.dt, n: W.n, sim: !!W.sim, pris: W.pris, z: W.z.map(z => ({ x0: z.x0, y0: z.y0, d: z.d, nx: z.nx, ny: z.ny, w: Buffer.from(z.w.buffer, z.w.byteOffset, z.w.length).toString("base64") })) })); }
  function simuler() { const w = L.meteoSimulee(ici() - 24 * H, 1); w.pris = ici(); poser(w); log("large : météo inventée"); }
  const actif = () => [...courses.values()].some(c => !c.fin && c.bats.some(b => !b.bot));
  async function meteo() {
    const t = Date.now(); if (SIM) { if (!W || ici() - W.pris > 24 * H) { avancer(); simuler(); } return; }
    if (enCours || t < essaiMeteo || (W && !W.sim && !actif() && t - visite > 6 * H)) return; enCours = true; essaiMeteo = t + D.meteo.verifier * 60000;
    try { const M = D.meteo, run = await GFS.dernier(t, M.jours * 24); if (!W || W.sim || run > W.t0) { const w = await GFS.telecharger(run, M.zones, M.jours * 24, M.dt); w.pris = Date.now(); avancer(); poser(w); ecrire("meteo.json", JSON.stringify({ t0: w.t0, dt: w.dt, n: w.n, pris: w.pris, z: w.z.map(z => Object.assign({}, z, { w: Buffer.from(z.w.buffer).toString("base64") })) })); log("large : météo réelle GFS", new Date(run).toISOString().slice(0, 13) + "h"); } }
    catch (e) { essaiMeteo = t + 10 * 60000; log("large : météo indisponible", e.message); if (!W || W.t0 + (W.n - 1) * W.dt < t + 12 * H) simuler(); }
    enCours = false;
  }

  // ---------------------------------------------------------------- courses
  const versParis = t => { const p = {}; for (const x of new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(t)) p[x.type] = +x.value; return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute); };
  const deParis = l => { let t = l; for (let i = 0; i < 2; i++) t += l - versParis(t); return t; };
  function prochain(jours, h, apres) { const l = versParis(apres), j0 = Math.floor(l / 864e5) * 864e5; for (let i = 0; i < 9; i++) { const j = j0 + i * 864e5; if (!jours.includes(new Date(j).getUTCDay())) continue; const t = deParis(j + h * H); if (t > apres) return t; } return 0; }
  const code5 = () => { const A = "ABCDEFGHJKMNPQRSTUVWXYZ"; let c; do { c = Array.from({ length: 5 }, () => A[crypto.randomInt(A.length)]).join(""); } while (courses.has(c)); return c; };
  function creer(id, c, t0, o) { const C = Object.assign({ id, c, t0: Math.ceil(t0 / PAS) * PAS, t: 0, pub: false, bats: [], n: 1 }, o); C.t = C.t0; if (C.robots) D.bots.noms.slice(0, C.robots).forEach((n, i) => C.bats.push(Object.assign(L.creerBateau(c, C.t0), { id: "b" + i, nom: n[0], nat: n[1], coul: D.bots.coul[i], bot: i + 1, auto: true }))); courses.set(id, C); sales.add(id); return C; }
  function ouvrir() { const t = ici(); for (const c of D.ordreParcours) { const K = D.calendrier[c], t0 = prochain(K.jours, K.h, t), id = c + "-" + new Date(t0).toISOString().slice(0, 10).replace(/-/g, ""); if (t0 && !courses.has(id)) creer(id, c, t0, { pub: true, robots: D.bots.n }); } }
  function routerBot(C, b) { const N = D.bots.niveaux[b.bot - 1], g = 1 - N, r = L.router(W, C.c, [b.lat, b.lon], C.t, { m: b.m, dir: g * 130 * (b.bot % 2 ? 1 : -1), f: 1 + g * (b.bot % 3 - 1) }); if (r) b.nav = { k: "route", l: r }; b.rr = C.t + (5 + b.bot % 3) * H; }
  function pasCourse(C) {
    for (const b of C.bats) { if (b.arr || b.ab) continue; if (b.dep && C.t < b.dep) continue; if (b.bot && (!b.rr || C.t >= b.rr || (b.bloque && C.t >= b.rr - 4 * H))) routerBot(C, b);
      if (L.pas(W, C.c, b, C.t, b.bot ? D.bots.niveaux[b.bot - 1] : 1) && !b.bot) record(C, b); }
    C.t += PAS;
  }
  function record(C, b) { if (W.sim && !SIM) return; const R = records[C.c] = records[C.c] || [], h = b.arr - C.t0, a = R.find(x => x.q === b.q); if (a) { if (a.h <= h) return; a.h = h; a.nom = b.nom; } else R.push({ q: b.q, nom: b.nom, h }); R.sort((x, y) => x.h - y.h); R.length = Math.min(R.length, 10); ecrire("records.json", JSON.stringify(records)); }
  function avancer() {   // rattrape le temps écoulé, toutes courses confondues
    if (!W) return; const t = ici();
    for (const C of [...courses.values()]) {
      const P = D.parcours[C.c], hum = C.bats.filter(b => !b.bot);
      if (C.fin) { if (t - C.fin > D.garde * 24 * H) supprimer(C.id); continue; } if (t < C.t0) continue;
      if (!hum.length && t > C.t0 + (C.pub ? P.tard : 0.2) * H) { supprimer(C.id); continue; }
      let n = 0; while (C.t + PAS <= t) { pasCourse(C); n++; if (C.t - C.t0 > P.limite * 24 * H || (C.bats.every(b => b.arr || b.ab) && t > C.t0 + P.tard * H)) { C.fin = C.t; break; } } if (n) sales.add(C.id);
    }
  }
  const compter = (C, b) => ({ arr: b.arr, ab: b.ab, r: C.t > C.t0 || b.d ? L.reste(C.c, b) : 0 });
  function resume(C, q) { const c = { id: C.id, c: C.c, t0: C.t0, pub: C.pub, fin: C.fin || 0, hote: C.hote || "", n: C.bats.filter(b => !b.bot && !b.ab).length, bots: C.bats.filter(b => b.bot).length }, b = C.bats.find(b => b.q === q); if (b) { const R = L.classer(C.bats.map(x => Object.assign({ id: x.id }, compter(C, x)))), k = R.findIndex(x => x.id === b.id); c.moi = { rang: k + 1, sur: R.length, reste: R[k].r, arr: b.arr, ab: b.ab || 0, bloque: b.bloque || 0 }; } return c; }

  // ---------------------------------------------------------------- ce que le joueur demande
  const nb = (x, a, b) => typeof x === "number" && isFinite(x) && x >= a && x <= b;
  function navPropre(n) { if (!n || typeof n !== "object") return null; if (n.k === "cap" && nb(n.v, 0, 360)) return { k: "cap", v: Math.round(n.v) % 360 }; if (n.k === "twa" && nb(n.v, -180, 180) && Math.abs(n.v) >= 30) return { k: "twa", v: Math.round(n.v) }; if (n.k === "route" && Array.isArray(n.l) && n.l.length && n.l.length <= 90 && n.l.every(p => Array.isArray(p) && nb(p[0], D.limites.y0, D.limites.y1) && nb(p[1], D.limites.x0, D.limites.x1))) return { k: "route", l: n.l.map(p => [Math.round(p[0] * 1e4) / 1e4, Math.round(p[1] * 1e4) / 1e4]) }; return null; }
  function embarquer(C, q, o) { const b = L.creerBateau(C.c, C.t0), t = ici(); b.id = "j" + C.n++; b.q = q; b.nom = nomPropre(o.nom) || "Marin"; b.nat = /^[A-Z]{3}$/.test(o.nat) ? o.nat : "FRA"; b.coul = /^#[0-9a-fA-F]{6}$/.test(o.coul) ? o.coul : "#E4002B"; if (t > C.t0) b.dep = C.t; C.bats.push(b); sales.add(C.id); return b; }
  const E = (c, fr) => { const e = new Error(fr); e.c = c; return e; };
  function action(q, o) {
    const t = ici(); if (o.a === "liste") { visite = Date.now(); const L1 = [...courses.values()], moi = L1.filter(C => C.bats.some(b => b.q === q)); return { moi: moi.sort((a, b) => b.t0 - a.t0).map(C => resume(C, q)), pub: L1.filter(C => C.pub && !C.fin && !moi.includes(C) && t < C.t0 + D.parcours[C.c].tard * H).sort((a, b) => a.t0 - b.t0).map(C => resume(C)), records: Object.fromEntries(Object.entries(records).map(([k, R]) => [k, R.slice(0, 5).map(r => ({ nom: r.nom, h: r.h, moi: r.q === q }))])) }; }
    const mes = () => [...courses.values()].filter(C => !C.fin && C.bats.some(b => b.q === q && !b.ab && !b.arr)).length, place = () => { if (mes() >= D.coursesParJoueur) throw E(409, "Tu as déjà 3 courses en cours."); };
    if (o.a === "creer") { if (!D.parcours[o.c]) throw E(400, "Parcours inconnu."); place(); if (courses.size > 400) throw E(503, "Trop de courses en ce moment, réessaie plus tard."); const l = versParis(t), j = Math.floor(l / 864e5) * 864e5, d = o.dep, t0 = d === "dix" ? t + 10 * 60000 : d === "soir" ? (deParis(j + 20 * H) > t ? deParis(j + 20 * H) : deParis(j + 44 * H)) : d === "demain" ? deParis(j + 42 * H) : t + 1000, id = code5(), C = creer(id, o.c, t0, { hote: nomPropre(o.nom) || "Marin", robots: o.bots === false ? 0 : D.bots.n }); embarquer(C, q, o); log("large : course privée", id, o.c); sauver(); return { id }; }
    const C = courses.get(String(o.id || "").toUpperCase()) || courses.get(String(o.id || "")); if (!C) throw E(404, "Course introuvable."); let b = C.bats.find(b => b.q === q);
    if (o.a === "rejoindre") { if (!b) { if (C.fin || t > C.t0 + D.parcours[C.c].tard * H) throw E(409, "Le départ est fermé pour cette course."); place(); if (C.bats.length >= D.max) throw E(409, "La course est complète."); embarquer(C, q, o); sauver(); } return { id: C.id }; }
    if (o.a === "quitter") { if (b) { if (t < C.t0) C.bats.splice(C.bats.indexOf(b), 1); else if (!b.arr) { b.ab = C.t; b.v = 0; } sales.add(C.id); if (!C.pub && !C.bats.some(x => !x.bot)) supprimer(C.id); sauver(); } return {}; }
    if (o.a === "ordre") {
      if (!b) throw E(403, "Tu n'es pas inscrit à cette course."); if (b.arr || b.ab || C.fin) throw E(409, "Ta course est terminée."); avancer(); let ok = false;
      if (o.nav) { const n = navPropre(o.nav); if (!n) throw E(400, "Cap ou route impossible."); b.nav = n; b.bord = 0; ok = true; } if (o.voile === "auto") { b.auto = true; b.att = 99; ok = true; } else if (o.voile) { if (!D.voiles[o.voile]) throw E(400, "Voile inconnue."); b.auto = false; if (t < C.t0) b.voile = o.voile; else L.changerVoile(b, o.voile, C.t); ok = true; }
      if (Array.isArray(o.prog)) { const P = []; for (const x of o.prog.slice(0, 12)) { const n = x && x.nav ? navPropre(x.nav) : null, v = x && D.voiles[x.voile] ? x.voile : null; if (!x || !nb(x.t, 0, 9e15) || (!n && !v)) continue; const y = { t: Math.max(x.t, C.t) }; if (n) y.nav = n; if (v) y.voile = v; P.push(y); } b.prog = P.sort((a, b) => a.t - b.t); ok = true; } if (!ok) throw E(400, "Ordre vide."); sales.add(C.id); sauver();
    } else if (o.a === "bord") {   // geste fait à bord, en vue première personne
      if (!b) throw E(403, "Tu n'es pas inscrit à cette course."); if (b.arr || b.ab || C.fin) throw E(409, "Ta course est terminée."); avancer(); const non = L.aBord(b, o, t); if (non) throw E(409, non[0]); sales.add(C.id); sauver();
    } else if (o.a !== "course") throw E(400, "action");
    avancer(); visite = Date.now(); const R = L.classer(C.bats.map(x => Object.assign({ id: x.id }, compter(C, x)))), rg = {}; R.forEach((x, i) => rg[x.id] = [i + 1, x.r]);
    const bats = C.bats.map(x => ({ id: x.id, nom: x.nom, nat: x.nat, coul: x.coul, bot: x.bot || 0, lat: x.lat, lon: x.lon, cap: x.cap, v: x.arr || x.ab || t < C.t0 ? 0 : x.v, twa: x.twa, f: x.f || 0, voile: x.voile, m: x.m, arr: x.arr, ab: x.ab || 0, dep: x.dep || 0, rang: rg[x.id][0], r: rg[x.id][1], tr: x === b ? x.tr : x.tr.filter((p, i, T) => i % 3 === 0 || i === T.length - 1) }));
    const moi = b ? Object.assign({}, b) : null; if (moi) { delete moi.q; delete moi.tr; } return { id: C.id, c: C.c, t0: C.t0, t: C.t, pub: C.pub, hote: C.hote || "", fin: C.fin || 0, bats, moi, meteo: W ? W.id : null };
  }

  // ---------------------------------------------------------------- route HTTP
  const debit = new Map(); setInterval(() => debit.clear(), 60000).unref();
  function route(req, res) {
    const T = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type" }, gz = /\bgzip\b/.test(req.headers["accept-encoding"] || "");
    const fin = (code, o) => { let s = JSON.stringify(o); const h = Object.assign({}, T); if (gz && s.length > 1500) { s = zlib.gzipSync(s); h["Content-Encoding"] = "gzip"; } res.writeHead(code, h); res.end(s); };
    if (req.method === "OPTIONS") return fin(204, {}); if (req.method !== "POST") return fin(405, { erreur: "POST" });
    const ip = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim(), n = (debit.get(ip) || 0) + 1; debit.set(ip, n); if (n > 240) return fin(429, { erreur: "Trop de demandes, réessaie dans une minute." });
    let corps = ""; req.on("data", d => { corps += d; if (corps.length > 16384) req.destroy(); });
    req.on("end", () => {
      let o; try { o = JSON.parse(corps); if (!o || typeof o !== "object") throw 0; } catch (e) { return fin(400, { erreur: "JSON" }); }
      if (o.a === "meteo") { if (!W) return fin(503, { erreur: "La météo arrive, réessaie dans une minute." }); if (gz) { res.writeHead(200, Object.assign({ "Content-Encoding": "gzip" }, T)); return res.end(WGZ); } res.writeHead(200, T); return res.end(zlib.gunzipSync(WGZ)); }
      if (typeof o.jeton !== "string" || !/^[a-f0-9]{24,64}$/.test(o.jeton)) return fin(400, { erreur: "jeton" });
      const jh = crypto.createHash("sha256").update(o.jeton).digest("hex").slice(0, 24); let q = liens[jh] ? "c" + liens[jh] : "j" + jh;
      if (o.a === "lier") {   // compte facultatif : les courses commencées sans compte passent dessus, et on les retrouve sur ses autres appareils
        const c = compte(o.nom, o.code); if (!c) return fin(403, { erreur: "Pseudo ou code incorrect." }); liens[jh] = c; ecrire("liens.json", JSON.stringify(liens));
        for (const C of courses.values()) { const a = C.bats.find(b => b.q === "j" + jh); if (a && !C.bats.some(b => b.q === "c" + c)) { a.q = "c" + c; sales.add(C.id); } } sauver(); return fin(200, {});
      }
      try { fin(200, Object.assign({ now: ici(), x: X, sim: !!(W && W.sim) }, action(q, o))); } catch (e) { if (!e.c) log("large : erreur", e.stack); fin(e.c || 500, { erreur: e.c ? e.message : "Erreur du serveur." }); }
    });
  }

  // ---------------------------------------------------------------- démarrage
  try { for (const f of fs.readdirSync(DIR)) if (/^c-.+\.json$/.test(f)) { try { const C = JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8")); if (!D.parcours[C.c] || !Array.isArray(C.bats)) throw new Error("contenu"); courses.set(C.id, C); } catch (e) { log("large : fichier illisible, mis de côté", f); try { fs.renameSync(path.join(DIR, f), path.join(DIR, f + ".abime")); } catch (e2) {} } } } catch (e) {}
  try { records = JSON.parse(fs.readFileSync(path.join(DIR, "records.json"), "utf8")); } catch (e) {}
  try { liens = JSON.parse(fs.readFileSync(path.join(DIR, "liens.json"), "utf8")); } catch (e) {}
  if (!SIM) try { const w = JSON.parse(fs.readFileSync(path.join(DIR, "meteo.json"), "utf8")); w.z.forEach(z => { const b = Buffer.from(z.w, "base64"); z.w = new Int8Array(b.length); for (let i = 0; i < b.length; i++) z.w[i] = b.readInt8(i); }); if (w.t0 + (w.n - 1) * w.dt > Date.now() + 12 * H) poser(w); } catch (e) {}
  log("large :", courses.size, "courses reprises");
  const tic = () => { try { ouvrir(); avancer(); sauver(); } catch (e) { log("large : erreur", e.stack); } meteo().catch(e => log("large : météo", e.message)); };
  tic(); setInterval(tic, X > 1 ? 1000 : 20000);
  return { route };
};
