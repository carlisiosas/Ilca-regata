// =====================================================================
// SERVEUR MULTIJOUEUR — Régate ILCA (gratuit : Node.js + WebSocket)
//
// Démarrer :  cd serveur && npm install && node serveur.js        (port 8080, ou PORT=xxxx)
// Le serveur fait autorité : vent (risées, grains, bascules), parcours, procédure de départ,
// passages, arrivées, incidents, réclamations et pénalités. Chaque joueur calcule son propre bateau
// et l'envoie 10 fois par seconde ; le serveur renvoie l'état de toute la flotte.
// Il réutilise le moteur du jeu (dossiers ../data et ../js), sans écran.
// =====================================================================
"use strict";
globalThis.window = globalThis;
const path = require("path"), http = require("http"), fs = require("fs"), crypto = require("crypto");
const { WebSocketServer } = require("ws");

const RACINE = path.join(__dirname, "..");
const MODULES = ["data/palette.js", "data/polaire.js", "data/physique.js", "data/ia.js", "data/lieux.js", "data/semirigide.js"]
  .concat(fs.readdirSync(path.join(RACINE, "data")).filter(f => f.startsWith("relief-")).map(f => "data/" + f))
  .concat(["js/vent.js", "js/physique.js", "js/course.js", "js/regles.js", "js/ia.js", "js/moteur.js", "js/semirigide.js"]);
for (const f of MODULES) require(path.join(RACINE, f));
const ILCA = globalThis.ILCA, S = ILCA.sim;

const PORT = +process.env.PORT || 8080;
const TICK = 0.05;                 // s : 20 pas de serveur par seconde
const TAILLE_RAPIDE = 6;           // course rapide : complétée par des bots jusqu'à 6 bateaux
const ATTENTE_RAPIDE = 20;         // s avant le départ d'une course rapide (le temps que d'autres arrivent)
const DELAI_JURY = 2.5;            // s entre une réclamation et le verdict du jury automatique
const DECO_DNF = 60;               // s : joueur déconnecté plus longtemps → abandon (bateau arrêté en attendant)
const VERSION = 2;                 // version du protocole (le jeu et le serveur doivent avoir la même)

const CFG_DEFAUT = { lieu: "marseille", heure: 15, journee: null, vent: "lieu", force: 12, dir: 250, parcours: "trapeze", tours: 1, longueur: 250, procedure: 3, serie: "ILCA 6", bots: 4, niveau: "club", manchesEau: 1, pauseManches: 120, equipes: 0, jeu: "", duo: false };
const salons = new Map();          // code → salon
const parJeton = new Map();        // jeton → membre (reconnexion)
let nId = 1;

const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const r1 = x => Math.round(x * 10) / 10, r2 = x => Math.round(x * 100) / 100, r3 = x => Math.round(x * 1000) / 1000;
function envoyer(m, msg) { if (m && m.ws && m.ws.readyState === 1) { try { m.ws.send(JSON.stringify(msg)); } catch (e) {} } }
function diffuser(salon, msg) { const s = JSON.stringify(msg); for (const m of salon.membres.values()) if (m.ws && m.ws.readyState === 1) { try { m.ws.send(s); } catch (e) {} } }
function code4() { const A = "ABCDEFGHJKMNPQRSTUVWXYZ"; let c; do { c = Array.from({ length: 4 }, () => A[Math.floor(Math.random() * A.length)]).join(""); } while (salons.has(c)); return c; }
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// bateaux en équipage (Charles) : postes des équipiers dans l'ordre d'arrivée (le 1er barre) ; s'il manque du monde, les postes sont fusionnés
// AC40 / AC75 (Charles 21/12 « je veux aussi un mode équipage ») : régleur de grand-voile (choquer), régleur de foc,
// cyclistes qui font la pression hydraulique (« Pomper » = pédaler : aide à décoller) ; postes fusionnés s'il manque du monde
const EQUIPAGES = { "470": ["equipier"], "Nacra 17": ["equipier"], "J70": ["n1", "regleur", "gv"], "J80": ["n1", "regleur", "gv", "n2"],
  AC40: ["gvAC", "cycliste", "focAC"], AC75: ["gvAC", "cycliste", "focAC", "cycliste", "cycliste", "cycliste", "barreur2"],
  F50: ["aileF50", "volF50", "grinder", "grinder", "strat"] };
const ACTIONS_ROLE = { equipier: ["spi", "pompe", "surf"], n1: ["spi"], n2: ["spi"], regleur: ["surf", "spi"], gv: ["choquer", "pompe"],
  gvAC: ["choquer"], focAC: ["choquer"], cycliste: ["pompe"], barreur2: ["pompe"],
  aileF50: ["choquer"], volF50: ["pompe"], grinder: ["pompe"], strat: ["pompe"] };
function nettoyerCfg(c) {
  const o = Object.assign({}, CFG_DEFAUT);
  if (c && typeof c === "object") for (const k in CFG_DEFAUT) if (c[k] != null) o[k] = c[k];
  if (!ILCA.lieux[o.lieu]) o.lieu = CFG_DEFAUT.lieu;
  o.bots = Math.max(0, Math.min(9, o.bots | 0)); o.procedure = Math.max(1, Math.min(5, +o.procedure || 3));
  o.longueur = Math.max(150, Math.min(1500, +o.longueur || 250)); o.tours = Math.max(1, Math.min(4, o.tours | 0));
  o.equipes = [0, 2, 3, 4].includes(o.equipes | 0) ? o.equipes | 0 : 0;
  o.jeu = ["elim", "survie", "libre", "chat", "zod"].includes(o.jeu) ? o.jeu : "";   // formats drôles en multi : élimination, survie, balade libre, chat et souris
  if (o.jeu) o.manchesEau = 1;
  o.serie = ["ILCA 4", "ILCA 6", "ILCA 7", "iQFoil", "Formula Kite", "470", "Nacra 17", "J70", "J80", "AC40", "AC75", "F50"].includes(o.serie) ? o.serie : "ILCA 6";   // salon = même bateau pour tous
  o.duo = !!o.duo && !!EQUIPAGES[o.serie];   // en équipage (barreur + équipiers)
  o.manchesEau = Math.max(1, Math.min(5, o.manchesEau | 0)); o.pauseManches = Math.max(60, Math.min(300, +o.pauseManches || 120));
  return o;
}

// ---------------------------------------------------------------- salons
function nouveauSalon(prive, cfg) {
  const code = prive ? code4() : "R" + code4();
  const s = { code, prive, cfg: nettoyerCfg(cfg), membres: new Map(), createur: null, phase: "attente", tLancement: null, partie: null, tVide: null };
  salons.set(code, s); log("salon", code, prive ? "privé" : "rapide");
  return s;
}
// garage du zod : on ne garde que les clés connues (le client revérifie tout avec normaliserZod)
function zodPropre(t) {
  if (typeof t !== "string" || !t || t.length > 1500) return "";
  let o; try { o = JSON.parse(t); } catch (e) { return ""; }
  if (!o || typeof o !== "object") return "";
  return JSON.stringify(ILCA.semirigide.normaliserZod(o));
}
function infoSalon(s) {
  return { t: "salon", code: s.code, prive: s.prive, createur: s.createur, phase: s.phase, cfg: s.cfg,
    compte: s.tLancement ? Math.max(0, Math.ceil((s.tLancement - Date.now()) / 1000)) : null,
    spect: [...s.membres.values()].filter(m => m.spect).length,   // spectateurs venus par le lien « regarder »
    joueurs: [...s.membres.values()].filter(m => !m.spect).map(m => ({ id: m.id, pseudo: m.pseudo, numero: m.numero, nation: m.nation, jury: m.jury, connecte: !!m.ws, equipe: m.equipeChoix || null, elo: eloDe(m.pseudo), zod: m.jury ? m.zod || "" : "" })) };
}
function entrer(s, m, spect) {
  if (m.salon && m.salon !== s) sortir(m);
  m.salon = s; s.membres.set(m.id, m); m.jury = false; m.spect = !!spect; s.tVide = null;
  if (!spect && (!s.createur || !s.membres.has(s.createur) || s.membres.get(s.createur).spect)) s.createur = m.id;
  if (!spect && !s.prive && s.phase === "attente" && !s.tLancement) s.tLancement = Date.now() + ATTENTE_RAPIDE * 1000;
  diffuser(s, infoSalon(s));
  if (s.partie) envoyerDepart(s, m);   // arrive pendant la course : il regarde (et court au prochain départ)
}
function sortir(m) {
  const s = m.salon; if (!s) return;
  s.membres.delete(m.id); m.salon = null;
  const b = s.partie && s.partie.bateaux.get(m.id);
  if (b && b.P.statut === "course") { b.P.statut = "DNF"; b.s.v = 0; }
  if (s.createur === m.id) { const c = [...s.membres.values()].find(x => !x.spect); s.createur = c ? c.id : null; }
  if (!s.membres.size) s.tVide = Date.now();
  diffuser(s, infoSalon(s));
}

// ---------------------------------------------------------------- partie
function lancer(s) {
  const cfg = s.cfg, base = ILCA.lieux[cfg.lieu], lieu = Object.assign({}, base);
  const graine = (Math.random() * 1e9) | 0, rnd = mulberry(graine * 7 + 3);
  const sansRegime = !lieu.regimes && !lieu.journees, impose = cfg.vent === "impose" || sansRegime;
  const vent = ILCA.vent.creer(lieu, { heure: cfg.heure, graine, journee: cfg.journee, forceImposee: impose ? cfg.force : null, dirImposee: impose ? cfg.dir : null });
  // course de zod : tout le monde pilote son zod (garage), pas de voilier, pas de bot
  const zodC = cfg.jeu === "zod";
  if (zodC) for (const m of s.membres.values()) if (!m.spect) { m.jury = true; m.semi = null; }
  let coureurs = [...s.membres.values()].filter(m => !m.jury && !m.spect);
  // à deux par bateau (Charles) : les joueurs vont par paires dans l'ordre d'arrivée ; le premier barre, le second est équipier
  // (nombre impair : le dernier navigue seul, postes fusionnés)
  const equipiers = {}, duoNoms = {};
  for (const m of s.membres.values()) { m.equipierDe = null; m.duoCle = null; m.roles = null; m.actions = null; }
  if (cfg.duo) {
    const roles = EQUIPAGES[cfg.serie], n = roles.length + 1, barreurs = [];
    for (let i = 0; i < coureurs.length; i += n) {
      const b = coureurs[i], eq = coureurs.slice(i + 1, i + n);
      barreurs.push(b);
      if (!eq.length) continue;
      b.duoCle = "d" + b.id; duoNoms[b.id] = { pseudo2: eq.map(m => m.pseudo).join(" / "), gilet2: eq[0].gilet, nEq: eq.length };
      eq.forEach(m => { equipiers[m.id] = b.id; m.equipierDe = b.id; m.duoCle = b.duoCle; m.roles = []; });
      roles.forEach((r, k) => eq[k % eq.length].roles.push(r));   // postes fusionnés s'il manque des équipiers
      eq.forEach(m => { m.actions = [...new Set(m.roles.flatMap(r => ACTIONS_ROLE[r] || []))]; });
    }
    coureurs = barreurs;
  }
  // team race : deux équipes de n (choix de chacun s'il y a de la place, sinon équilibré), complétées par des bots
  const nEq = s.prive && cfg.equipes ? Math.max(cfg.equipes, Math.ceil(coureurs.length / 2)) : 0;
  for (const m of s.membres.values()) m.equipe = null;
  const eqBots = [];
  if (nEq) {
    const cpt = { A: 0, B: 0 };
    for (const m of coureurs) if (m.equipeChoix && cpt[m.equipeChoix] < nEq) { m.equipe = m.equipeChoix; cpt[m.equipe]++; }
    for (const m of coureurs) if (!m.equipe) { m.equipe = cpt.A <= cpt.B ? "A" : "B"; cpt[m.equipe]++; }
    for (const k of ["A", "B"]) for (let i = cpt[k]; i < nEq; i++) eqBots.push(k);
  }
  const nBots = zodC ? 0 : nEq ? eqBots.length : s.prive ? cfg.bots : Math.max(0, TAILLE_RAPIDE - coureurs.length);
  const o = ILCA.moteur.placerCourse(vent, vent.lieu || lieu, cfg, Math.max(zodC ? 6 : 0, coureurs.length + nBots));
  const C = ILCA.course.creer(Object.assign({}, o));
  C.elim = cfg.jeu === "elim";
  C.libre = ["survie", "libre", "chat"].includes(cfg.jeu);   // pas de parcours : on navigue autour du centre
  if (C.libre) { C.t = 0; C.etat = "course"; }
  const estEau = (x, z) => ILCA.vent.estEau(vent.R, x, z);
  C.okPos = q => estEau(q.x, q.z) && ILCA.vent.distCote(vent.R, q.x, q.z) > 60;   // changement de parcours : bouée dans l'eau
  const p = { graine, cfg, o, vent, C, A: ILCA.regles.creerArbitre(), mer: S.composerMer(vent.vagues()), rnd, estEau,
    bateaux: new Map(), t: 0, protets: [], juryTxt: [], fini: false, n: 0, flotte: [] };
  const Q = ILCA.iaParams, niv = Q.niveaux[cfg.niveau] != null ? Q.niveaux[cfg.niveau] : 0.5, noms = Q.noms.slice().sort(() => rnd() - 0.5);
  const ajouter = (id, meta, bot, i) => {
    const pl = ILCA.moteur.placeDepart(C, i, estEau);
    const sb = S.nouveauBateau({ serie: cfg.serie, x: pl.x, z: pl.z, cap: pl.cap + (bot ? (rnd() - 0.5) * 40 : 0), v: 2 });
    sb.id = id; sb.rappelMax = 1; sb.t = 0;
    const P = ILCA.course.inscrire(C, id, meta.pseudo); sb.fiche = P;
    const b = { id, s: sb, P, bot, meta, poids: ILCA.physique.poidsMarin || 72 };
    if (bot) b.I = ILCA.ia.creer(sb, Math.max(0, Math.min(1, niv + (rnd() - 0.5) * 2 * Q.dispersion)), rnd);
    p.bateaux.set(id, b); p.flotte.push(Object.assign({ id, bot, place: pl }, meta));
  };
  const CE = ILCA.couleursEquipes || { A: { gilet: "#1d58b0" }, B: { gilet: "#d8342b" } };
  coureurs.forEach((m, i) => ajouter(m.id, Object.assign({ pseudo: m.pseudo + (duoNoms[m.id] ? " / " + duoNoms[m.id].pseudo2 : ""), numero: m.numero, nation: m.nation, gilet: m.equipe ? CE[m.equipe].gilet : m.gilet, skin: m.skin || "" }, m.equipe ? { equipe: m.equipe } : {}, duoNoms[m.id] ? { equipage: true, gilet2: duoNoms[m.id].gilet2, nEquipiers: duoNoms[m.id].nEq } : {}), false, i));
  // les bots gardent leur nom et leur numéro d'une manche à l'autre d'une même régate
  const metasBots = (s.serie && s.serie.bots) || [];
  for (let k = 0; k < nBots; k++) {
    const meta = metasBots[k] || { pseudo: noms[k % noms.length], numero: String(100 + Math.floor(rnd() * 219800)), nation: Q.nations[Math.floor(rnd() * Q.nations.length)], gilet: Q.gilets[k % Q.gilets.length] };
    metasBots[k] = meta;
    ajouter("bot" + (k + 1), nEq ? Object.assign({}, meta, { equipe: eqBots[k], gilet: CE[eqBots[k]].gilet }) : meta, true, coureurs.length + k);
  }
  p.metasBots = metasBots; p.equipiers = equipiers;
  p.etats = [...p.bateaux.values()].map(b => b.s); p.equipes = nEq;
  if (C.libre) butsLibres(p);
  if (cfg.jeu === "survie") initSurvie(p);
  if (cfg.jeu === "chat") initChat(p);
  if (zodC) p.zod = { circuit: ILCA.course.circuitZod(C), res: new Map([...s.membres.values()].filter(m => m.jury).map(m => [m.id, { n: 0, tFin: null, pseudo: m.pseudo }])), tPremier: null };
  s.partie = p; s.phase = "course"; s.tLancement = null;
  log("départ", s.code, coureurs.length, "joueur(s) +", nBots, "bot(s),", cfg.lieu, "vent", vent.typeVent);
  diffuser(s, infoSalon(s));
  for (const m of s.membres.values()) envoyerDepart(s, m);
}
function envoyerDepart(s, m) {
  const p = s.partie;
  envoyer(m, { t: "depart", v: VERSION, graine: p.graine, cfg: p.cfg, o: p.o, flotte: p.flotte, vent: p.vent.exporter(), cT: p.C.t, parcours: p.C.histoParcours || [], toi: m.id, jury: m.jury, spect: !!m.spect, equipes: p.equipes || 0, equipierDe: (p.equipiers || {})[m.id] || null, roles: m.roles || null, actions: m.actions || null, chat: p.chat ? etatChat(p) : null });
  if (s.sono) envoyer(m, Object.assign({ t: "sono" }, s.sono, { age: (Date.now() - s.sono.t0) / 1000 }));
}

function pasPartie(s) {
  const p = s.partie, C = p.C, vent = p.vent, dt = TICK;
  vent.avance(dt, p.o.centre.x, p.o.centre.z);
  const b0 = vent.base();
  ILCA.course.maj(C, dt, { dir: b0.dir, force: b0.force });
  while (C.evts.length) {
    const e = C.evts.shift();
    if (e.k === "parcours") diffuser(s, { t: "parcours", k: e.kL, ang: e.ang, txt: e.txt });   // le client déplace la bouée et annonce
    else if (e.k !== "fin" && e.txt) diffuser(s, { t: "evt", k: e.k, txt: e.txt });
  }
  const now = Date.now();
  // bateaux en remorque derrière un semi-rigide du jury : les bots suivent ici (les joueurs suivent chez eux)
  const enRemorque = new Map(), R0 = ILCA.semirigideData.remorque || {};
  for (const m of s.membres.values()) if (m.jury && m.semi && m.remorque && m.remorque.length) {
    let chef = { x: m.semi[0], z: m.semi[1], cap: m.semi[2], v: m.semi[3] }, arr = R0.accrocheSemi || 3.3;
    for (const id of m.remorque) { const b = p.bateaux.get(id); if (!b) continue; enRemorque.set(id, { chef, arr }); chef = b.s; arr = R0.accrocheVoilier || 2.1; }
  }
  for (const b of p.bateaux.values()) {
    const sb = b.s, P = b.P;
    const rq = enRemorque.get(b.id);
    if (rq && b.bot) { ILCA.semirigide.remorquer(sb, rq.chef, dt, rq.arr, R0.corde || 8); sb.evts.length = 0; ILCA.course.majBateau(C, P, sb, dt); }
    else if (b.bot) {
      for (let k = 0; k < 3; k++) {   // bots : 3 sous-pas de 1/60 s (même pas que dans le jeu)
        const d2 = dt / 3, we = ventBateau(p, sb);
        const inp = ILCA.ia.piloter(b.I, sb, { C, P, vent: we, flotte: p.etats, t: p.t, dt: d2, estEau: p.estEau, modele: vent });
        inp.courant = vent.courant(sb.x, sb.z);
        const sx = sb.x, sz = sb.z;
        S.pas(sb, d2, inp, we, p.mer, { poids: b.poids });
        if (!p.estEau(sb.x + Math.sin(sb.cap) * 2, sb.z - Math.cos(sb.cap) * 2)) { sb.x = sx; sb.z = sz; sb.v *= 0.5; sb.barre = sb.coteBome < 0 ? 0.8 : -0.8; }
        if (sb.chavire && !sb.redresse && !b.horsJeu) { b.tChav = (b.tChav || 0) + d2; if (b.tChav > 4) { sb.redresse = 3.5; b.tChav = 0; } }
        sb.evts.length = 0;
        ILCA.course.majBateau(C, P, sb, d2);
      }
    } else {
      const m = s.membres.get(b.id);
      if (!m || !m.ws) { sb.v = 0; sb.vx = sb.vz = 0; if (P.statut === "course" && (!m || now - (m.deco || now) > DECO_DNF * 1000)) { P.statut = "DNF"; P.evts.push({ k: "dnf", txt: "Déconnecté : abandon" }); } }
      sb.t = p.t;
      ILCA.course.majBateau(C, P, sb, dt);
    }
    sb.fini = P.statut !== "course";
    while (P.evts.length) { const e = P.evts.shift(); if (!b.bot && e.txt) { const msgE = { t: "evt", k: e.k, txt: e.txt, moi: true }; envoyer(s.membres.get(b.id), msgE); for (const cId in (p.equipiers || {})) if (p.equipiers[cId] === b.id) envoyer(s.membres.get(cId), msgE); } }
  }
  // arbitrage : incidents, réclamations, jury (humain s'il y en a un de connecté, sinon automatique)
  if (p.surv) majSurvie(s);
  if (p.chat) majChat(s);
  if (p.zod) majCourseZod(s);
  if (C.etat !== "procedure" && !C.libre) for (const inc of ILCA.regles.majArbitre(p.A, p.etats, C, b0.dir, p.t)) traiterIncident(s, inc);
  majJury(s);
  p.t += dt; p.n++;
  if (p.n % 2 === 0) diffuser(s, { t: "etats", cT: r2(C.t), b: p.etats.map(e => [e.id, r2(e.x), r2(e.z), r3(e.cap), r2(e.v), r3(e.th || 0), e.coteBome || 1, r2(e.ecoute || 0), r2(e.barre || 0), e.chavire ? 1 : 0, r2(e.surf || 0), r2(e.vx || 0), r2(e.vz || 0), r1(e.TWA || 0), r1(e.AWA || 0), r2(e.vol || 0), e.spi ? 1 : 0]),
    j: [...s.membres.values()].filter(m => m.jury && m.semi && m.ws).map(m => [m.id].concat(m.semi)) });   // semi-rigides du jury
  if (p.n % 10 === 0) diffuser(s, { t: "fiches", f: [...p.bateaux.values()].map(b => [b.id, b.P.statut, b.P.i, b.P.penalite, b.P.arriveeT, b.P.ocs && !b.P.retourFait ? 1 : 0, b.P.dsq ? 1 : 0, r1(b.P.progres || 0)]), premierT: C.premierT });
  if (p.n % 40 === 0) diffuser(s, { t: "vent", e: vent.exporter() });
  if (C.etat === "fini" && !p.fini && !p.zod) finPartie(s);
}
// Course de zod : le serveur suit les points de passage à partir des positions envoyées (message "semi"), à partir du coup de canon
function majCourseZod(s) {
  const p = s.partie, Z = p.zod, CZ = ILCA.courseZod || {}, N = Z.circuit.length;
  if (p.fini || p.C.t < 0) { if (p.n % 10 === 0) diffuser(s, { t: "zods", r: zodsEtat(Z) }); return; }
  for (const [id, r] of Z.res) {
    const m = s.membres.get(id); if (r.tFin != null || !m || !m.semi) continue;
    const q = Z.circuit[r.n]; if (!q) continue;
    if (Math.hypot(m.semi[0] - q.x, m.semi[1] - q.z) < q.r) {
      r.n++;
      if (r.n >= N) { r.tFin = p.C.t; if (Z.tPremier == null) Z.tPremier = p.C.t; envoyer(m, { t: "evt", k: "info", txt: "Arrivée : " + r.tFin.toFixed(1) + " s", moi: true }); }
    }
  }
  if (p.n % 10 === 0) diffuser(s, { t: "zods", r: zodsEtat(Z) });
  const tous = [...Z.res.values()].every(r => r.tFin != null);
  if (tous || (Z.tPremier != null && p.C.t - Z.tPremier > (CZ.delaiFin || 45)) || p.C.t > (CZ.dureeMax || 480)) finCourseZod(s);
}
function zodsEtat(Z) { return [...Z.res.entries()].map(([id, r]) => [id, r.n, r.tFin]); }
function finCourseZod(s) {
  const p = s.partie; p.fini = true;
  const L = [...p.zod.res.entries()].map(([id, r]) => ({ id, nom: r.pseudo, n: r.n, tFin: r.tFin }))
    .sort((a, b) => (a.tFin != null ? 0 : 1) - (b.tFin != null ? 0 : 1) || (a.tFin || 0) - (b.tFin || 0) || b.n - a.n);
  diffuser(s, { t: "resultats", zod: true, lignes: L.map((l, i) => ({ id: l.id, nom: l.nom, statut: l.tFin != null ? "arrive" : "DNF", arriveeT: l.tFin, n: l.n, pts: { place: i + 1, pts: i + 1 } })), total: p.zod.circuit.length, jury: [], flotte: p.flotte });
  s.serie = null; s.phase = "fini"; log("course de zod finie", s.code);
  diffuser(s, infoSalon(s));
}
// Survie (Charles) : le vent monte de 1 nd toutes les 20 s ; dessaler ou sortir de la zone = éliminé ; le dernier debout gagne.
// Réglages : ILCA.modesFun.survie (data/physique.js), mêmes que le solo.
function initSurvie(p) {
  const M = ILCA.modesFun.survie, c = p.o.centre;
  p.surv = { centre: { x: c.x, z: c.z }, force: M.depart, n: 0 };
  p.vent.forceImposee = M.depart;
}
// balade et survie : les bots tournent autour du centre, sur 3 points à 120° (toutes les allures, virements et empannages)
function butsLibres(p) {
  const M = ILCA.modesFun.survie, c = p.o.centre;
  for (const b of p.bateaux.values()) if (b.bot) {
    let a = p.rnd() * 6.28; const sg = p.rnd() < 0.5 ? 1 : -1, R = M.zone * 0.6;
    b.I.but = () => {
      if (b.horsJeu) return c;
      let pt = { x: c.x + Math.sin(a) * R, z: c.z - Math.cos(a) * R };
      if (Math.hypot(pt.x - b.s.x, pt.z - b.s.z) < 50) { a += sg * 2.1; pt = { x: c.x + Math.sin(a) * R, z: c.z - Math.cos(a) * R }; }
      return pt;
    };
  }
}
function majSurvie(s) {
  const p = s.partie, v = p.surv, M = ILCA.modesFun.survie, C = p.C; if (C.etat === "fini") return;
  const f = Math.min(M.max, M.depart + Math.floor(p.t / M.intervalle) * M.pas);
  if (f !== v.force) { v.force = f; p.vent.forceImposee = f; diffuser(s, { t: "vent", e: p.vent.exporter() }); if (f % 5 === 0) diffuser(s, { t: "evt", k: "info", txt: "Vent " + f + " nds" }); }
  const enJeu = [...p.bateaux.values()].filter(b => b.P.statut === "course");
  for (const b of enJeu) {
    const d = Math.hypot(b.s.x - v.centre.x, b.s.z - v.centre.z);
    b.hors = d > M.zone ? (b.hors || 0) + TICK : 0;
    const pourquoi = b.s.chavire ? "chavire" : b.hors > M.sortie ? "zone" : null;
    if (!pourquoi) continue;
    b.P.statut = "ELIM"; b.P.elimOrdre = ++v.n; b.P.elimT = p.t; b.P.elimForce = v.force; b.horsJeu = true;
    diffuser(s, { t: "evt", k: "info", txt: b.meta.pseudo + (pourquoi === "zone" ? " sort de la zone" : " dessale") + " à " + v.force + " nds" });
    if (!b.bot) envoyer(s.membres.get(b.id), { t: "evt", k: "elim", txt: pourquoi === "zone" ? "Sorti de la zone : éliminé" : "Dessalé : éliminé", moi: true });
  }
  const restants = [...p.bateaux.values()].filter(b => b.P.statut === "course");
  if (restants.length > (p.bateaux.size > 1 ? 1 : 0)) return;
  if (restants[0]) { const P = restants[0].P; P.statut = "arrive"; P.arriveeT = p.t; diffuser(s, { t: "evt", k: "info", txt: restants[0].meta.pseudo + " gagne la Survie" }); }
  C.etat = "fini";
}
// Chat et souris (Charles) : moitié chats, moitié souris ; une souris qui tient `duree` s gagne pour son camp ;
// un chat attrape à moins de `rayonPrise` m ; une souris plus de 5 s hors de la zone est prise ; puis on inverse les rôles.
// Chaque joueur du camp gagnant marque un point. Réglages : ILCA.modesFun.chat (comme en solo). Pas de fin : on enchaîne les manches.
function etatChat(p) { const c = p.chat; return { roles: c.roles, pris: c.pris, manche: c.manche, t0: c.t0, fin: c.fin, score: c.score, gagnant: c.gagnant }; }
function initChat(p) {
  const M = ILCA.modesFun.chat, ctr = p.o.centre, ids = [...p.bateaux.keys()].sort(() => p.rnd() - 0.5), nChats = Math.max(1, Math.floor(ids.length / 2));
  p.chat = { centre: { x: ctr.x, z: ctr.z }, manche: 1, roles: {}, pris: {}, hors: {}, t0: 0, fin: null, score: {}, gagnant: null };
  ids.forEach((id, i) => { p.chat.roles[id] = i < nChats ? "chat" : "souris"; p.chat.score[id] = 0; });
  const proche = (b, role) => { let best = null, bd = 1e9; for (const o of p.bateaux.values()) { if (o === b || p.chat.roles[o.id] !== role || (role === "souris" && p.chat.pris[o.id])) continue; const d = Math.hypot(o.s.x - b.s.x, o.s.z - b.s.z); if (d < bd) { bd = d; best = o; } } return best ? { b: best, d: bd } : null; };
  p.chat.proche = proche;
  for (const b of p.bateaux.values()) if (b.bot) b.I.but = () => {
    const c = p.chat, r = c.roles[b.id];
    if (c.fin != null || c.pris[b.id]) return c.centre;
    if (r === "chat") {
      if (p.t - c.t0 < M.avance) return c.centre;
      const q = proche(b, "souris"); if (!q) return c.centre;
      const lead = Math.min(6, q.d / 4); return { x: q.b.s.x + (q.b.s.vx || 0) * lead, z: q.b.s.z + (q.b.s.vz || 0) * lead };
    }
    const q = proche(b, "chat"); if (!q) return c.centre;
    let dx = b.s.x - q.b.s.x, dz = b.s.z - q.b.s.z; const n = Math.hypot(dx, dz) || 1; dx /= n; dz /= n;
    let pt = { x: b.s.x + dx * 140, z: b.s.z + dz * 140 };
    const dc = Math.hypot(pt.x - c.centre.x, pt.z - c.centre.z);
    if (dc > M.zone * 0.8) { const k = (dc - M.zone * 0.8) / dc; pt = { x: pt.x + (c.centre.x - pt.x) * k, z: pt.z + (c.centre.z - pt.z) * k }; }
    return pt;
  };
}
function majChat(s) {
  const p = s.partie, c = p.chat, M = ILCA.modesFun.chat;
  let change = false;
  if (c.fin != null) {
    if (p.t > c.fin + M.pause) {   // nouvelle manche : on inverse les rôles
      for (const id in c.roles) c.roles[id] = c.roles[id] === "chat" ? "souris" : "chat";
      c.manche++; c.pris = {}; c.hors = {}; c.t0 = p.t; c.fin = null; c.gagnant = null; change = true;
    }
  } else {
    const ec = p.t - c.t0;
    for (const b of p.bateaux.values()) {
      const d = Math.hypot(b.s.x - c.centre.x, b.s.z - c.centre.z);
      c.hors[b.id] = d > M.zone ? (c.hors[b.id] || 0) + TICK : 0;
      if (c.roles[b.id] === "souris" && !c.pris[b.id] && c.hors[b.id] > 5) { c.pris[b.id] = "zone"; change = true; }
    }
    if (ec > M.avance) for (const ch of p.bateaux.values()) {
      if (c.roles[ch.id] !== "chat") continue;
      for (const so of p.bateaux.values()) if (c.roles[so.id] === "souris" && !c.pris[so.id] && Math.hypot(so.s.x - ch.s.x, so.s.z - ch.s.z) < M.rayonPrise) { c.pris[so.id] = ch.id; change = true; }
    }
    const restantes = [...p.bateaux.values()].filter(b => c.roles[b.id] === "souris" && !c.pris[b.id]);
    const gagnant = !restantes.length ? "chat" : ec >= M.avance + M.duree ? "souris" : null;
    if (gagnant) { c.fin = p.t; c.gagnant = gagnant; for (const id in c.roles) if (c.roles[id] === gagnant) c.score[id] = (c.score[id] || 0) + 1; change = true; }
  }
  if (change || p.n % 40 === 0) diffuser(s, Object.assign({ t: "chat" }, etatChat(p)));
}
function ventBateau(p, b) {
  const w = p.vent.a(b.x, b.z);
  const d = ILCA.regles.devent(b, p.etats, w.dir);
  return d.perte > 0 ? { dir: w.dir + d.refus, force: w.force * (1 - d.perte), rafale: w.rafale, devent: d.perte } : w;
}
function nomB(p, id) { const b = p.bateaux.get(id); return b ? b.meta.nation + " " + b.meta.numero : id; }
function deposer(p, par, contre) {
  if (p.protets.some(q => q.par === par && q.contre === contre && !q.jugee)) return false;
  p.protets.push({ par, contre, t: p.t, n: p.protets.length + 1 }); return true;
}
function traiterIncident(s, inc) {
  const p = s.partie, f = p.bateaux.get(inc.fautif), a = p.bateaux.get(inc.autre); if (!f || !a) return;
  if (f.bot) {
    if (p.rnd() < f.I.tours) { f.P.penalite += 1; f.P.cumCap = 0; inc.tours = true; if (!a.bot) envoyer(s.membres.get(a.id), { t: "hail", txt: f.meta.numero + " : Désolé, je fais mon 360°" }); }
    else if (a.bot && p.rnd() < a.I.proteste) deposer(p, a.id, f.id);
    if (!a.bot && !inc.tours) envoyer(s.membres.get(a.id), { t: "incident", role: "victime", autre: f.id, regle: inc.regle });
  } else {
    envoyer(s.membres.get(f.id), { t: "incident", role: "fautif", autre: a.id, regle: inc.regle });
    if (a.bot && p.rnd() < a.I.proteste) { deposer(p, a.id, f.id); envoyer(s.membres.get(f.id), { t: "hail", txt: a.meta.numero + " : Protest !" }); }
    if (!a.bot) envoyer(s.membres.get(a.id), { t: "incident", role: "victime", autre: f.id, regle: inc.regle });
  }
}
function juryHumain(s) { for (const m of s.membres.values()) if (m.jury && m.ws) return m; return null; }
function majJury(s) {
  const p = s.partie;
  for (const pr of p.protets) {
    if (pr.jugee || pr.envoye || p.t - pr.t < DELAI_JURY) continue;
    const v = ILCA.regles.juger(p.A, pr.par, pr.contre), J = juryHumain(s);
    if (J) { pr.envoye = true; pr.v = v; envoyer(J, { t: "aJuger", n: pr.n, par: nomB(p, pr.par), contre: nomB(p, pr.contre), avis: v.txt, sanctionConseillee: v.verdict === "dsq" }); continue; }
    rendreVerdict(s, pr, v.verdict === "dsq", v.txt);
  }
}
function rendreVerdict(s, pr, sanction, txt) {
  const p = s.partie; if (pr.jugee) return; pr.jugee = true;
  const Q = p.bateaux.get(pr.contre);
  if (sanction && Q && Q.P.statut === "course") { Q.P.penalite += 1; Q.P.cumCap = 0; if (pr.v && pr.v.inc) pr.v.inc.tours = true; if (!Q.bot) envoyer(s.membres.get(Q.id), { t: "penalite", n: 1, txt: "Le jury t'impose un 360°" }); }
  const ligne = nomB(p, pr.par) + " contre " + nomB(p, pr.contre) + " : " + (txt || (sanction ? "360° imposé." : "pas de sanction."));
  p.juryTxt.push(ligne); diffuser(s, { t: "jury", txt: ligne, par: pr.par, contre: pr.contre, sanction });
}
function finPartie(s) {
  const p = s.partie; p.fini = true;
  for (const pr of p.protets) if (!pr.jugee) { const v = pr.v || ILCA.regles.juger(p.A, pr.par, pr.contre); rendreVerdict(s, pr, v.verdict === "dsq", v.txt); }
  const pts = ILCA.course.points(p.C);
  const lignes = ILCA.course.classement(p.C).map(q => ({ id: q.id, nom: q.nom, statut: q.statut, arriveeT: q.arriveeT, dsq: q.dsq, pts: pts[q.id], force: q.elimForce != null ? q.elimForce : p.surv ? p.surv.force : undefined, elimT: q.elimT }));
  // régate en plusieurs manches (salon privé) : classement général, entracte puis départ suivant automatique
  const nbM = s.prive ? s.cfg.manchesEau : 1;
  let extra = {};
  if (nbM > 1) {
    s.serie = s.serie || { manches: [], noms: {}, bots: p.metasBots };
    for (const f of p.flotte) s.serie.noms[f.id] = f.pseudo;
    s.serie.manches.push(Object.fromEntries(Object.entries(pts).map(([k, v]) => [k, { pts: v.pts, code: v.code || "" }])));
    const M = s.serie.manches, ret = M.length >= 4 ? 1 : 0, ids = Object.keys(s.serie.noms);
    const general = ids.map(id => {
      const pp = M.map(m => m[id] ? m[id].pts : p.flotte.length + 1), codes = M.map(m => m[id] ? m[id].code : "DNC");
      const net = pp.reduce((a, b) => a + b, 0) - pp.slice().sort((a, b) => b - a).slice(0, ret).reduce((a, b) => a + b, 0);
      return { id, p: pp, codes, net };
    }).sort((a, b) => a.net - b.net || a.p[a.p.length - 1] - b.p[b.p.length - 1]);
    general.forEach((l, i) => l.rang = i + 1);
    extra = { general, nM: M.length };
    if (M.length < nbM) extra.entracte = { n: M.length + 1, nbM, dans: s.cfg.pauseManches };
  }
  const el = majElo(s, lignes); if (el) extra.elo = el;
  diffuser(s, Object.assign({ t: "resultats", lignes, jury: p.juryTxt, flotte: p.flotte }, extra));
  if (el) diffuser(s, infoSalon(s));   // Elo à jour dans la liste du salon
  if (extra.entracte) {
    s.phase = "entracte"; log("entracte", s.code, extra.nM + "/" + nbM);
    diffuser(s, infoSalon(s));
    const serie = s.serie;
    setTimeout(() => { if (salons.get(s.code) === s && s.phase === "entracte" && s.serie === serie && s.membres.size) lancer(s); }, s.cfg.pauseManches * 1000);
    return;
  }
  s.serie = null;
  s.phase = "fini"; log("arrivée", s.code);
  diffuser(s, infoSalon(s));
  if (!s.prive) setTimeout(() => { if (salons.get(s.code) === s && s.phase === "fini") { s.phase = "attente"; s.partie = null; s.tLancement = [...s.membres.values()].some(x => !x.spect) ? Date.now() + ATTENTE_RAPIDE * 1000 : null; diffuser(s, infoSalon(s)); } }, 30000);
}

// ---------------------------------------------------------------- messages des joueurs
function recevoir(m, msg) {
  const s = m.salon, p = s && s.partie;
  switch (msg.t) {
    case "creer": { const n = nouveauSalon(true, msg.cfg); entrer(n, m); n.createur = m.id; diffuser(n, infoSalon(n)); break; }
    case "rejoindre": { const n = salons.get(String(msg.code || "").toUpperCase().trim()); if (!n || (!n.prive && !msg.spect)) envoyer(m, { t: "erreur", txt: "Salon introuvable : vérifie le code." }); else entrer(n, m, !!msg.spect); break; }   // spect : regarder en direct par lien (aussi les courses rapides)
    case "rapide": {
      let n = [...salons.values()].find(x => !x.prive && x.phase === "attente" && x.membres.size < TAILLE_RAPIDE);
      if (!n) n = nouveauSalon(false, Object.assign({}, CFG_DEFAUT, { lieu: ["marseille", "garda", "quiberon", "hyeres", "le-havre"][Math.floor(Math.random() * 5)] }));
      entrer(n, m); break;
    }
    case "cfg": if (s && s.createur === m.id && s.phase !== "course") { s.cfg = nettoyerCfg(Object.assign({}, s.cfg, msg.cfg)); diffuser(s, infoSalon(s)); } break;
    case "jury": if (s && s.phase !== "course" && (s.createur === m.id || msg.id === m.id || msg.id == null)) { const c = s.membres.get(msg.id || m.id); if (c && !c.spect) { c.jury = !!msg.on; diffuser(s, infoSalon(s)); } } break;
    case "lancer": if (s && s.createur === m.id && s.phase !== "course") { if (s.phase !== "entracte") s.serie = null; lancer(s); } break;
    case "relancer": if (s && s.prive && s.createur === m.id && (s.phase === "fini" || s.phase === "entracte")) { if (s.phase !== "entracte") s.serie = null; lancer(s); } break;
    case "etat": {
      const b = p && p.bateaux.get(m.id); if (!b || !msg.s) break;
      const e = msg.s, sb = b.s;
      for (const k of ["x", "z", "cap", "v", "vx", "vz", "TWA", "AWA", "coteBome", "th", "ecoute", "barre", "surf", "vol", "spi"]) if (typeof e[k] === "number" && isFinite(e[k])) sb[k] = e[k];
      sb.chavire = !!e.chavire;
      sb.tVirement = typeof e.vire === "number" && e.vire >= 0 ? p.t - e.vire : null;
      break;
    }
    case "proteste": if (p && p.bateaux.has(msg.contre) && deposer(p, m.id, msg.contre)) envoyer(m, { t: "evt", k: "info", txt: "Réclamation déposée contre " + nomB(p, msg.contre) }); break;
    case "tours": {   // le joueur fautif fait son 360° de lui-même : le jury n'aura plus à le sanctionner
      const b = p && p.bateaux.get(m.id); if (!b || b.P.statut !== "course") break;
      const inc = p.A.incidents.slice().reverse().find(i => i.fautif === m.id && !i.tours);
      if (inc) { inc.tours = true; b.P.penalite += 1; b.P.cumCap = 0; }
      break;
    }
    case "penalite42": { const b = p && p.bateaux.get(m.id); if (b && b.P.statut === "course") b.P.penalite += 1; break; }
    case "zod": m.zod = zodPropre(msg.zod); if (m.salon) diffuser(m.salon, infoSalon(m.salon)); break;   // garage modifié en cours de connexion
    case "semi": if (p && m.jury && Array.isArray(msg.e)) { const e = msg.e.slice(0, 13).map(Number); if (e.every(isFinite)) m.semi = e; } break;
    case "drapeau": {   // drapeau rouge (pénalité, un 360°) ou vert (pas de pénalité) montré par le jury à un bateau, avec un coup de sifflet
      const b = p && m.jury && p.bateaux.get(msg.cible); if (!b) break;
      const now = Date.now(); if (now - (m.tDrapeau || 0) < 800) break; m.tDrapeau = now;
      const rouge = msg.c === "rouge";
      const pr = p.protets.find(q => !q.jugee && (q.contre === b.id || (!rouge && q.par === b.id)));
      if (pr) rendreVerdict(s, pr, rouge, rouge ? "drapeau rouge du jury, 360°." : "drapeau vert du jury, pas de sanction.");
      else if (rouge && b.P.statut === "course") {
        b.P.penalite += 1; b.P.cumCap = 0;
        if (!b.bot) envoyer(s.membres.get(b.id), { t: "penalite", n: 1, txt: "Drapeau rouge du jury : fais un 360°" });
        p.juryTxt.push("Drapeau rouge du jury pour " + nomB(p, b.id) + " : 360°.");
      } else if (!rouge && !b.bot) envoyer(s.membres.get(b.id), { t: "evt", k: "info", txt: "Drapeau vert du jury : pas de pénalité" });
      diffuser(s, { t: "drapeau", c: rouge ? "rouge" : "vert", cible: b.id, par: m.id });
      break;
    }
    case "remorque": {   // le jury prend en remorque un ou plusieurs bateaux (ids dans l'ordre du train), ou largue tout (ids vide)
      if (!p || !m.jury || !Array.isArray(msg.ids)) break;
      const ids = [], R0 = ILCA.semirigideData.remorque || {};
      for (const id of msg.ids.slice(0, R0.max || 6)) { const b = p.bateaux.get(id); if (b && !ids.includes(id)) ids.push(id); }
      m.remorque = ids;
      diffuser(s, { t: "remorque", par: m.id, ids });
      break;
    }
    case "sono": {   // sono du jury : { url, titre, radio } ou url vide = couper ; diffusée à tout le salon
      if (!m.jury) break;
      const url = typeof msg.url === "string" && /^https:\/\//.test(msg.url) ? msg.url.slice(0, 400) : null;
      s.sono = url ? { url, titre: String(msg.titre || "").slice(0, 80), radio: !!msg.radio, par: m.id, t0: Date.now() } : null;
      diffuser(s, Object.assign({ t: "sono" }, s.sono || { url: null, par: m.id }, { age: 0 }));
      break;
    }
    case "verdict": if (p && m.jury) { const pr = p.protets.find(q => q.n === msg.n); if (pr) rendreVerdict(s, pr, !!msg.sanction, msg.sanction ? "360° imposé par le jury." : "Pas de sanction (jury)."); } break;
    case "equipe": if (s && s.prive && s.phase !== "course" && (msg.e === "A" || msg.e === "B" || msg.e == null)) { m.equipeChoix = msg.e || null; diffuser(s, infoSalon(s)); } break;
    case "emote": {   // roue d'emotes : relayée à tout le salon (1 par seconde au plus)
      const K = m.spect ? ["allez", "bravo", "waouh", "ouille", "haha", "trop", "virer", "bouee"] : ["tribord", "eau", "lofe", "protest", "merci", "bravo", "facile", "oups"], now = Date.now();
      if (s && K.includes(msg.k) && now - (m.tEmote || 0) > 900) { m.tEmote = now; diffuser(s, { t: "emote", id: m.id, k: msg.k, spect: m.spect ? m.pseudo : undefined }); }
      break;
    }
    case "talkie": {   // message vocal de 5 s au plus : à tout le salon, ou seulement à son équipe en team race / équipage
      const now = Date.now();
      if (!s || typeof msg.a !== "string" || msg.a.length > 60000 || !/^data:audio\//.test(msg.a) || now - (m.tTalkie || 0) < 3000) break;
      m.tTalkie = now;
      const txt = JSON.stringify({ t: "talkie", id: m.id, a: msg.a });
      for (const c of s.membres.values()) if (c !== m && c.ws && c.ws.readyState === 1 && (m.duoCle ? c.duoCle === m.duoCle || c.jury : m.equipe == null || c.equipe === m.equipe || c.jury)) { try { c.ws.send(txt); } catch (e) {} }
      break;
    }
    case "equipier": {   // équipier → barreur : pompe, surf, spi (c'est le client du barreur qui fait avancer le bateau)
      const hId = p && p.equipiers && p.equipiers[m.id], h = hId && s.membres.get(hId);
      if (h && (m.actions || []).includes(msg.k)) envoyer(h, { t: "equipier", k: msg.k, v: msg.v, de: m.id });
      break;
    }
    case "finirTest": if (process.env.ILCA_TEST && p && !p.fini) { if (p.zod) finCourseZod(s); else finPartie(s); } break;   // tests automatiques seulement
    case "testCourse": if (process.env.ILCA_TEST && p) { p.C.t = Math.max(p.C.t, 5); p.C.etat = "course"; if (msg.axe) { ILCA.physique.changementParcours.duree = 1; p.C.axeVent -= msg.axe; } for (const [id, i] of Object.entries(msg.i || {})) { const b = p.bateaux.get(id === "moi" ? m.id : id); if (b) b.P.i = i; }
      if (msg.pt != null) p.t = +msg.pt; for (const [id, xz] of Object.entries(msg.pos || {})) { const b = p.bateaux.get(id); if (b) { b.s.x = xz[0]; b.s.z = xz[1]; } } for (const id of msg.chav || []) { const b = p.bateaux.get(id); if (b) b.s.chavire = 1; } } break;
    case "quitter": sortir(m); envoyer(m, { t: "sorti" }); break;
    case "ping": envoyer(m, { t: "pong", c: msg.c, s: Date.now() }); break;
  }
}

// ---------------------------------------------------------------- réseau
// le serveur sert aussi le jeu lui-même : un seul lien pour jouer (https://ton-adresse/) et pour le multijoueur (wss://ton-adresse)
const zlib = require("zlib");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json" };
const INTERDIT = /^(serveur|node_modules|\.git)(\/|$)|^package(-lock)?\.json$|(^|\/)\./;
const cacheFichiers = new Map();   // fichier → { brut, gz } (les fichiers ne changent qu'au redéploiement)
// quand le jeu est servi d'ici, il se connecte au serveur qui l'a servi
const RESEAU_JS = 'window.ILCA = window.ILCA || {};\nILCA.serveurMulti = (location.protocol === "https:" ? "wss://" : "ws://") + location.host;\n';
// recherche Deezer pour la sono du jury : le navigateur ne peut pas appeler api.deezer.com directement (CORS),
// le serveur relaie et ne garde que titre, artiste et adresse de l'extrait de 30 s
let tDeezer = 0;
async function chercherDeezer(req, res) {
  const q = (new URL(req.url, "http://x").searchParams.get("q") || "").slice(0, 80).trim();
  const fin = (code, o) => { res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }); res.end(JSON.stringify(o)); };
  if (!q) return fin(400, { erreur: "q" });
  const now = Date.now(); if (now - tDeezer < 250) return fin(429, { erreur: "trop vite" }); tDeezer = now;
  try {
    const r = await fetch("https://api.deezer.com/search?limit=8&q=" + encodeURIComponent(q), { signal: AbortSignal.timeout(6000) });
    const j = await r.json();
    fin(200, { titres: (j.data || []).filter(d => d.preview).map(d => ({ titre: d.title, artiste: d.artist && d.artist.name, url: d.preview })) });
  } catch (e) { fin(502, { erreur: "deezer injoignable" }); }
}
// ---------------- Comptes joueurs (facultatifs) : pseudo + code secret, profil gardé sur le serveur ----------------
// Fichier JSON dans le volume Railway (RAILWAY_VOLUME_MOUNT_PATH) s'il existe, sinon serveur/donnees (effacé à chaque mise à jour).
const DOSSIER_DONNEES = process.env.RAILWAY_VOLUME_MOUNT_PATH || process.env.DONNEES || path.join(__dirname, "donnees");
const FICHIER_COMPTES = path.join(DOSSIER_DONNEES, "comptes.json");
let comptes = {};                  // pseudo en minuscules → { nom, h (hash pseudo + code), profil, cree, vu }
try { comptes = JSON.parse(fs.readFileSync(FICHIER_COMPTES, "utf8")); } catch (e) {}
for (const k in comptes) if (!comptes[k].h) delete comptes[k];   // ancien format (code à 6 caractères donné par le serveur)
let tSauveComptes = null;
function sauverComptes() {
  if (tSauveComptes) return;
  tSauveComptes = setTimeout(() => {
    tSauveComptes = null;
    try { fs.mkdirSync(DOSSIER_DONNEES, { recursive: true }); fs.writeFileSync(FICHIER_COMPTES + ".tmp", JSON.stringify(comptes)); fs.renameSync(FICHIER_COMPTES + ".tmp", FICHIER_COMPTES); }
    catch (e) { log("comptes : sauvegarde impossible", e.message); }
  }, 500);
}
// code à 4 chiffres choisi par le joueur (Charles) : haché avec le pseudo, jamais gardé en clair
const hashCode = (min, c) => crypto.createHash("sha256").update("ilca:" + min + ":" + String(c).trim()).digest("hex");
const codeOk = c => /^\d{4}$/.test(String(c || "").trim());
const ratesNom = new Map();        // pseudo → { n, t } : 10 mauvais codes par quart d'heure au plus (4 chiffres = 10 000 essais possibles)
function bloque(min) { const r = ratesNom.get(min); return r && Date.now() - r.t < 15 * 60000 && r.n >= 10; }
function rate(min) { const now = Date.now(), r = ratesNom.get(min) || { n: 0, t: now }; if (now - r.t > 15 * 60000) { r.n = 0; r.t = now; } r.n++; ratesNom.set(min, r); }
function profilPropre(p) {
  p = p || {}; const o = {};
  if (typeof p.numero === "string") o.numero = p.numero.replace(/\D/g, "").slice(0, 6);
  if (typeof p.nation === "string") o.nation = p.nation.slice(0, 3);
  if (typeof p.gilet === "string" && /^#[0-9a-f]{6}$/i.test(p.gilet)) o.gilet = p.gilet;
  if (isFinite(p.poids)) o.poids = Math.max(40, Math.min(95, Math.round(+p.poids)));
  if (["ILCA 4", "ILCA 6", "ILCA 7", "iQFoil", "Formula Kite", "470", "Nacra 17", "J70", "J80", "AC40", "AC75", "F50"].includes(p.serie)) o.serie = p.serie;
  return o;
}
const nomPropre = n => String(n || "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 16);
const essaisCompte = new Map();    // ip → { n, t } : 30 requêtes par minute au plus
function routeCompte(req, res) {
  const fin = (code, o) => { res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type" }); res.end(JSON.stringify(o)); };
  if (req.method === "OPTIONS") return fin(204, {});
  if (req.method !== "POST") return fin(405, { erreur: "POST" });
  const ip = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim(), now = Date.now();
  const e = essaisCompte.get(ip) || { n: 0, t: now }; if (now - e.t > 60000) { e.n = 0; e.t = now; } e.n++; essaisCompte.set(ip, e);
  if (e.n > 30) return fin(429, { erreur: "Trop d'essais, réessaie dans une minute." });
  let corps = "";
  req.on("data", d => { corps += d; if (corps.length > 4096) req.destroy(); });
  req.on("end", () => {
    let q; try { q = JSON.parse(corps); } catch (err) { return fin(400, { erreur: "JSON" }); }
    const nom = nomPropre(q.nom), min = nom.toLowerCase();
    if (q.a === "creer") {
      if (nom.length < 2) return fin(400, { erreur: "Pseudo trop court." });
      if (min === "admin") return fin(409, { erreur: "Ce pseudo est réservé." });
      if (!codeOk(q.code)) return fin(400, { erreur: "Le code a 4 chiffres." });
      if (comptes[min]) return fin(409, { erreur: "Ce pseudo est déjà pris." });
      comptes[min] = { nom, h: hashCode(min, q.code), profil: profilPropre(q.profil), cree: now, vu: now }; sauverComptes();
      log("compte créé", nom); return fin(200, { nom });
    }
    // ouvrir / maj : le compte est retrouvé par son pseudo (pour maj : le pseudo actuel du compte, « ancien »)
    const cle = q.a === "maj" ? nomPropre(q.ancien || q.nom).toLowerCase() : min, c = comptes[cle];
    if (bloque(cle)) return fin(429, { erreur: "Trop d'essais, réessaie dans une minute." });
    if (!c || c.h !== hashCode(cle, q.code)) { rate(cle); return fin(403, { erreur: q.a === "maj" ? "Code incorrect." : "Pseudo ou code incorrect." }); }
    if (q.a === "ouvrir") { c.vu = now; sauverComptes(); return fin(200, { nom: c.nom, profil: c.profil }); }
    if (q.a === "maj") {
      if (nom && min !== cle) {   // changement de pseudo : il doit être libre
        if (nom.length < 2) return fin(400, { erreur: "Pseudo trop court." });
        if (min === "admin") return fin(409, { erreur: "Ce pseudo est réservé." });
        if (comptes[min]) return fin(409, { erreur: "Ce pseudo est déjà pris." });
        delete comptes[cle]; c.nom = nom; c.h = hashCode(min, q.code); comptes[min] = c;
      }
      if (codeOk(q.nouveauCode)) c.h = hashCode(c.nom.toLowerCase(), q.nouveauCode);   // changer de code
      Object.assign(c.profil, profilPropre(q.profil)); c.vu = now; sauverComptes(); return fin(200, { nom: c.nom });
    }
    fin(400, { erreur: "action" });
  });
}
// ---------- Classement Elo (multi) et records en ligne (contre-la-montre) ----------
// Fichier classement.json à côté des comptes. Elo : clé = pseudo en minuscules (pas de compte obligatoire, Charles).
// Bots : cote fixe selon leur niveau, comptent moitié. Équipiers : même variation que leur barreur.
const FICHIER_CLASSEMENT = path.join(DOSSIER_DONNEES, "classement.json");
let CL = { joueurs: {}, records: {} };
try { CL = Object.assign(CL, JSON.parse(fs.readFileSync(FICHIER_CLASSEMENT, "utf8"))); } catch (e) {}
let tSauveCL = null;
function sauverCL() {
  if (tSauveCL) return;
  tSauveCL = setTimeout(() => {
    tSauveCL = null;
    try { fs.mkdirSync(DOSSIER_DONNEES, { recursive: true }); fs.writeFileSync(FICHIER_CLASSEMENT + ".tmp", JSON.stringify(CL)); fs.renameSync(FICHIER_CLASSEMENT + ".tmp", FICHIER_CLASSEMENT); }
    catch (e) { log("classement : sauvegarde impossible", e.message); }
  }, 800);
}
const nomClub = c => String(c || "").replace(/[\u0000-\u001f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 24);
const ELO = { depart: 1000, K: 32, bots: { debutant: 850, club: 1050, regatier: 1300 }, poidsBot: 0.5 };
const fiche = nom => { const k = nomPropre(nom).toLowerCase(); if (!k) return null; return CL.joueurs[k] || (CL.joueurs[k] = { nom: nomPropre(nom), elo: ELO.depart, n: 0, v: 0 }); };
const eloDe = nom => { const k = nomPropre(nom).toLowerCase(), f = CL.joueurs[k]; return f && f.n ? Math.round(f.elo) : null; };
// lignes = classement de la course (meilleur en premier). Renvoie { id: { avant, apres } } pour les humains.
function majElo(s, lignes) {
  const p = s.partie, cfg = s.cfg || {};
  if (!p || ["libre", "chat"].includes(cfg.jeu)) return null;
  const parId = new Map(p.flotte.map(f => [f.id, f]));
  const L = lignes.map((l, i) => { const f = parId.get(l.id) || {}; const m = !f.bot && s.membres.get(l.id);
    if (m) { const fi = fiche(m.pseudo); if (fi) fi.club = m.club || fi.club || ""; }
    return { id: l.id, rang: l.pts && l.pts.pts != null ? l.pts.pts : i, gagne: !!(l.pts && l.pts.place === 1), bot: !!f.bot, fiche: m ? fiche(m.pseudo) : null, cote: f.bot ? (ELO.bots[cfg.niveau] || 1050) : null }; })
    .filter(x => x.bot || x.fiche);
  const humains = L.filter(x => x.fiche);
  if (!humains.length || L.length < 2) return null;
  const out = {};
  for (const a of humains) {
    let d = 0, w = 0;
    for (const b of L) {
      if (b === a) continue;
      const rb = b.fiche ? b.fiche.elo : b.cote, wb = b.bot ? ELO.poidsBot : 1;
      const E = 1 / (1 + Math.pow(10, (rb - a.fiche.elo) / 400)), S = a.rang < b.rang ? 1 : a.rang > b.rang ? 0 : 0.5;
      d += wb * (S - E); w += wb;
    }
    a.delta = w ? ELO.K * d / Math.max(1, w) * Math.min(3, Math.sqrt(w)) : 0;
  }
  for (const a of humains) {
    const avant = Math.round(a.fiche.elo); a.fiche.elo += a.delta; a.fiche.n++; if (a.gagne) a.fiche.v++; a.fiche.vu = Date.now();
    out[a.id] = { avant, apres: Math.round(a.fiche.elo) };
  }
  for (const cId in (p.equipiers || {})) {   // équipiers : comme leur barreur
    const bar = out[p.equipiers[cId]], m = s.membres.get(cId), f = m && fiche(m.pseudo);
    if (bar && f) { const avant = Math.round(f.elo); f.elo += bar.apres - bar.avant; f.n++; f.vu = Date.now(); out[cId] = { avant, apres: Math.round(f.elo) }; }
  }
  sauverCL(); return out;
}
function routeClassement(req, res, url) {
  const fin = (code, o) => { res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type" }); res.end(JSON.stringify(o)); };
  if (req.method === "OPTIONS") return fin(204, {});
  const q = new URL(url, "http://x").searchParams;
  if (req.method === "GET" && q.get("cle") != null) {   // records d'un parcours
    return fin(200, { cle: q.get("cle"), records: (CL.records[String(q.get("cle")).slice(0, 160)] || []).slice(0, 10) });
  }
  if (req.method === "GET") {   // classement : les noms demandés (copains) + les 20 meilleurs
    const noms = String(q.get("noms") || "").split(",").map(n => nomPropre(n).toLowerCase()).filter(Boolean).slice(0, 60);
    const vue = f => ({ nom: f.nom, elo: Math.round(f.elo), n: f.n, v: f.v });
    const tous = Object.values(CL.joueurs).filter(f => f.n > 0).sort((a, b) => b.elo - a.elo);
    // clubs : Elo moyen des 5 meilleurs membres
    const parClub = new Map();
    for (const f of tous) if (f.club) { const k = f.club.toLowerCase(); if (!parClub.has(k)) parClub.set(k, { club: f.club, elos: [], membres: 0, v: 0 }); const c = parClub.get(k); c.membres++; c.v += f.v || 0; if (c.elos.length < 5) c.elos.push(f.elo); }
    const clubs = [...parClub.values()].map(c => ({ club: c.club, elo: Math.round(c.elos.reduce((a, b) => a + b, 0) / c.elos.length), membres: c.membres, v: c.v })).sort((a, b) => b.elo - a.elo).slice(0, 15);
    return fin(200, { copains: noms.map(k => CL.joueurs[k]).filter(f => f && f.n).map(vue), top: tous.slice(0, 20).map(vue), total: tous.length, clubs });
  }
  if (req.method !== "POST") return fin(405, { erreur: "GET ou POST" });
  let corps = "";
  req.on("data", d => { corps += d; if (corps.length > 2048) req.destroy(); });
  req.on("end", () => {
    let o; try { o = JSON.parse(corps); } catch (e) { return fin(400, { erreur: "JSON" }); }
    const cle = String(o.cle || "").slice(0, 160), nom = nomPropre(o.nom), t = +o.t;
    if (!cle || nom.length < 2 || !isFinite(t) || t < 20 || t > 7200) return fin(400, { erreur: "record" });
    const L = CL.records[cle] = CL.records[cle] || [], k = nom.toLowerCase(), i = L.findIndex(r => r.nom.toLowerCase() === k);
    if (i >= 0 && L[i].t <= t) return fin(200, { records: L.slice(0, 10), rang: i + 1, ameliore: false });
    if (i >= 0) L.splice(i, 1);
    L.push({ nom, t: Math.round(t * 10) / 10, d: Date.now() }); L.sort((a, b) => a.t - b.t); L.length = Math.min(L.length, 50);
    sauverCL(); return fin(200, { records: L.slice(0, 10), rang: L.findIndex(r => r.nom.toLowerCase() === k) + 1, ameliore: true });
  });
}
// ---------- Club-house sur l'eau (Charles 21/12) : chaque joueur expose son bateau (série + skins) ----------
// POST /club { nom, club, code?, vit: { serie, skin, gilet, numero, nation }, coupes: { o, a, b } } ; un pseudo avec compte doit donner son code.
// GET /club?nom=<club> : les bateaux des membres du club ; GET /club?noms=a,b : ceux des copains (joueur sans club).
const SERIES_OK = ["ILCA 4", "ILCA 6", "ILCA 7", "iQFoil", "Formula Kite", "470", "Nacra 17", "J70", "J80", "AC40", "AC75", "F50"];
function vitrinePropre(v) {
  v = v || {}; const o = {};
  o.serie = SERIES_OK.includes(v.serie) ? v.serie : "ILCA 6";
  o.skin = String(v.skin || "").split(",").filter(id => /^[a-z0-9-]{2,40}$/.test(id)).slice(0, 8).join(",");
  if (typeof v.gilet === "string" && /^#[0-9a-f]{6}$/i.test(v.gilet)) o.gilet = v.gilet;
  o.numero = String(v.numero || "").replace(/\D/g, "").slice(0, 6); o.nation = String(v.nation || "").replace(/[^A-Z]/g, "").slice(0, 3);
  return o;
}
function routeClub(req, res, url) {
  const fin = (code, o) => { res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type" }); res.end(JSON.stringify(o)); };
  if (req.method === "OPTIONS") return fin(204, {});
  const vue = f => ({ nom: f.nom, elo: f.n ? Math.round(f.elo) : null, n: f.n || 0, v: f.v || 0, club: f.club || "", vit: f.vit, coupes: f.coupes || null });
  if (req.method === "GET") {
    const q = new URL(url, "http://x").searchParams, club = nomClub(q.get("nom")).toLowerCase();
    let L;
    if (club) L = Object.values(CL.joueurs).filter(f => f.vit && (f.club || "").toLowerCase() === club);
    else { const noms = String(q.get("noms") || "").split(",").map(n => nomPropre(n).toLowerCase()).filter(Boolean).slice(0, 40); L = noms.map(k => CL.joueurs[k]).filter(f => f && f.vit); }
    L.sort((a, b) => (b.n ? b.elo : 0) - (a.n ? a.elo : 0) || (b.vu || 0) - (a.vu || 0));
    return fin(200, { membres: L.slice(0, 16).map(vue), total: L.length });
  }
  if (req.method !== "POST") return fin(405, { erreur: "GET ou POST" });
  let corps = "";
  req.on("data", d => { corps += d; if (corps.length > 2048) req.destroy(); });
  req.on("end", () => {
    let o; try { o = JSON.parse(corps); } catch (e) { return fin(400, { erreur: "JSON" }); }
    const nom = nomPropre(o.nom), k = nom.toLowerCase();
    if (nom.length < 2) return fin(400, { erreur: "pseudo" });
    const c = comptes[k]; if (c && c.h !== hashCode(k, o.code)) return fin(403, { erreur: "code" });   // pseudo protégé par un compte
    const f = fiche(nom); f.club = nomClub(o.club); f.vit = vitrinePropre(o.vit); f.vu = Date.now();
    const cp = o.coupes || {}; f.coupes = { o: Math.max(0, Math.min(999, cp.o | 0)), a: Math.max(0, Math.min(999, cp.a | 0)), b: Math.max(0, Math.min(999, cp.b | 0)) };
    sauverCL(); return fin(200, { ok: true });
  });
}
// idées des joueurs, présence et compte admin (serveur/admin.js)
const ADMIN = require("./admin.js")({ dossier: DOSSIER_DONNEES, log, hashCode, codeOk, bloque, rate, nomPropre, series: SERIES_OK, salons, comptes: () => comptes, classement: () => CL });
const serveurHttp = http.createServer((req, res) => {
  let p = decodeURIComponent((req.url || "/").split("?")[0]);
  if (ADMIN.routes[p]) { ADMIN.routes[p](req, res, req.url || "/"); return; }
  if (p === "/compte") { routeCompte(req, res); return; }
  if (p === "/classement") { routeClassement(req, res, req.url || "/"); return; }
  if (p === "/club") { routeClub(req, res, req.url || "/"); return; }
  if (p === "/etat") { res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8", "Access-Control-Allow-Origin": "*" }); res.end("Régate ILCA : serveur multijoueur en marche. Salons : " + salons.size + "\n"); return; }
  if (p === "/deezer") { chercherDeezer(req, res); return; }   // sono du jury : recherche de titres (extraits officiels de 30 s)
  if (p.endsWith("/")) p += "index.html";
  const rel = path.posix.normalize(p).replace(/^\/+/, "");
  const fichier = path.join(RACINE, rel);
  const ext = path.extname(rel).toLowerCase();
  if (!fichier.startsWith(RACINE + path.sep) || INTERDIT.test(rel) || !TYPES[ext]) { res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }); res.end("introuvable\n"); return; }
  let c = cacheFichiers.get(rel);
  if (!c) {
    let brut;
    if (rel === "data/reseau.js") brut = Buffer.from(RESEAU_JS);
    else { try { brut = fs.readFileSync(fichier); } catch (e) { res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }); res.end("introuvable\n"); return; } }
    c = { brut, gz: /\.(png|jpg|ico)$/.test(ext) ? null : zlib.gzipSync(brut) };
    cacheFichiers.set(rel, c);
  }
  const gz = c.gz && /\bgzip\b/.test(req.headers["accept-encoding"] || "");
  const corps = gz ? c.gz : c.brut;
  const h = { "Content-Type": TYPES[ext], "Content-Length": corps.length, "Cache-Control": "no-cache", "Vary": "Accept-Encoding" };
  if (gz) h["Content-Encoding"] = "gzip";
  res.writeHead(200, h); res.end(req.method === "HEAD" ? undefined : corps);
});
const wss = new WebSocketServer({ server: serveurHttp, maxPayload: 64 * 1024 });
wss.on("connection", ws => {
  let m = null;
  ws.on("message", data => {
    let msg; try { msg = JSON.parse(data); } catch (e) { return; }
    if (!msg || typeof msg.t !== "string") return;
    if (!m) {
      if (msg.t !== "bonjour") return;
      if (msg.v !== VERSION) { ws.send(JSON.stringify({ t: "erreur", txt: "Version du jeu différente de celle du serveur : recharge la page." })); return; }
      const ancien = msg.jeton && parJeton.get(msg.jeton);
      if (ancien) { m = ancien; if (m.ws && m.ws !== ws) try { m.ws.close(); } catch (e) {} m.ws = ws; m.deco = null; }
      else {
        m = { id: "j" + (nId++), jeton: crypto.randomBytes(12).toString("hex"), ws, salon: null, jury: false, deco: null };
        parJeton.set(m.jeton, m);
      }
      m.pseudo = String(msg.pseudo || "Marin").replace(/[<>]/g, "").slice(0, 16) || "Marin";
      m.numero = String(msg.numero || "1").replace(/\D/g, "").slice(0, 6) || "1";
      m.nation = String(msg.nation || "FRA").replace(/[^A-Z]/g, "").slice(0, 3) || "FRA";
      m.gilet = typeof msg.gilet === "string" ? msg.gilet.slice(0, 9) : "#2E6BD6";
      m.club = typeof msg.club === "string" ? nomClub(msg.club) : "";
      m.skin = typeof msg.skin === "string" ? msg.skin.replace(/[^a-z0-9,-]/g, "").slice(0, 170) : "";   // skins des boîtes (data/skins.js)
      m.zod = zodPropre(msg.zod);   // garage du zod (v1.64) : moteurs, couleurs, accessoires, nom
      envoyer(m, { t: "bienvenue", id: m.id, jeton: m.jeton });
      if (m.salon) { diffuser(m.salon, infoSalon(m.salon)); if (m.salon.partie) envoyerDepart(m.salon, m); }
      return;
    }
    recevoir(m, msg);
  });
  ws.on("close", () => { if (m && m.ws === ws) { m.ws = null; m.deco = Date.now(); if (m.salon) diffuser(m.salon, infoSalon(m.salon)); } });
  ws.on("error", () => {});
});

// boucle : 20 pas par seconde pour les courses, ménage des salons et des joueurs partis
let dernier = Date.now(), reste = 0;
setInterval(() => {
  const now = Date.now(); reste += Math.min(0.5, (now - dernier) / 1000); dernier = now;
  while (reste >= TICK) {
    reste -= TICK;
    for (const s of salons.values()) if (s.phase === "course" && s.partie && !s.partie.fini) { try { pasPartie(s); } catch (e) { log("erreur", s.code, e.stack); s.phase = "fini"; } }
  }
  for (const s of salons.values()) {
    if (!s.prive && s.phase === "attente" && s.tLancement && now >= s.tLancement && [...s.membres.values()].some(m => m.ws)) lancer(s);
    if (s.tLancement && s.phase === "attente" && (now / 1000 | 0) !== ((now - 25) / 1000 | 0)) diffuser(s, infoSalon(s));
    for (const m of s.membres.values()) if (!m.ws && m.deco && now - m.deco > (s.phase === "course" ? DECO_DNF : 30) * 1000) sortir(m);
    if (!s.membres.size && s.tVide && now - s.tVide > 60000) { salons.delete(s.code); log("salon fermé", s.code); }
  }
  for (const [j, m] of parJeton) if (!m.ws && !m.salon && m.deco && now - m.deco > 600000) parJeton.delete(j);
}, 25);

serveurHttp.listen(PORT, () => log("Régate ILCA : serveur multijoueur sur le port", PORT));
