// =====================================================================
// ÉCURIES EN LIGNE : les écuries F50 de plusieurs joueurs courent un Grand Prix entre elles (2 à 6, complété par les rivales du jeu).
// Le serveur fait autorité : météo, situations, chances, hasard, classement. Les joueurs envoient la fiche de leur écurie, leurs réglages et leurs choix.
// Mêmes règles que la carrière en solo : js/carriere.js et data/carriere.js. Réglages : ILCA.carriereData.ligne.
// =====================================================================
"use strict";
module.exports = function ({ envoyer, log, codeLibre }) {
  const ILCA = globalThis.ILCA, A = ILCA.carriere, D = ILCA.carriereData, G = Object.assign({}, D.ligne, process.env.ILCA_TEST_VITE ? { coup: 0.8, nav: 0.7 } : null), salles = new Map();   // ILCA_TEST_VITE : essais automatiques seulement
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), num = (x, a, b, d) => { x = +x; return isFinite(x) ? clamp(x, a, b) : d; }, gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15, coul = (c, d) => /^#[0-9A-Fa-f]{6}$/.test(c) ? c : d, un = L => L[Math.floor(Math.random() * L.length)];

  // la fiche reçue est toujours recalculée et bornée : une écurie trafiquée ne dépasse jamais ce que le jeu permet
  function fiche(f) {
    f = f && typeof f === "object" ? f : {}; const g = Array.isArray(f.gens) ? f.gens : [], K = { nom: String(f.nom || "").replace(/[<>]/g, "").trim().slice(0, 18) || "Écurie", coul: coul(f.coul, D.couleurs[0]), coul2: coul(f.coul2, "#FFFFFF"), motif: D.motifs[f.motif] ? f.motif : "bandes", numero: String(f.numero || "1").replace(/\D/g, "").slice(0, 6) || "1", nation: String(f.nation || "FRA").replace(/[^A-Z]/g, "").slice(0, 3) || "FRA", gens: [], places: {}, bateau: {}, rech: {}, prep: null, reg: { aile: "M", foils: "brise" } };
    D.places.forEach((pl, i) => { const p = g[i] || {}; K.gens.push({ id: i + 1, poste: D.postes[p.poste] ? p.poste : A.famille(pl), t: num(p.t, 30, 98, 50), p: num(p.p, 30, 98, 50), m: num(p.m, 30, 98, 50), forme: num(p.forme, 20, 100, 80), moral: num(p.moral, 10, 100, 60), abs: 0, tr: D.traits[p.tr] ? p.tr : "", ge: num(p.ge, 0, D.entente.max, 4), av: { [A.famille(pl)]: num(p.av, 0, D.secondPoste.max, 0) } }); K.places[pl] = i + 1; });
    for (const p in D.pieces) K.bateau[p] = Math.round(num(f.bateau && f.bateau[p], 1, 6, 1)); const R = Array.isArray(f.rech) ? f.rech : []; for (const b in D.recherche) for (const n of D.recherche[b]) if (R.includes(n.id)) K.rech[n.id] = 1; const cap = g.findIndex(p => p && p.cap === true); K.cap = cap >= 0 && cap < D.places.length ? cap + 1 : null; K.cont = Math.round(num(f.cont, 0, D.continu.max, 0)); return K;
  }
  // « à égalité » : même niveau moyen et même bateau pour tous, seuls les points forts, les réglages et les choix comptent
  function egaliser(K) { const E = JSON.parse(JSON.stringify(K)); for (const p of E.gens) { p.forme = 90; p.moral = 65; p.poste = A.famille(D.places[p.id - 1]); p.ge = 4; } E.cont = 0; const d = 70 - A.forceEquipage(E); for (const p of E.gens) for (const k of ["t", "p", "m"]) p[k] = clamp(p[k] + d, 30, 98); for (const p in E.bateau) E.bateau[p] = 3; E.rech = {}; return E; }

  const humains = s => s.eq.filter(e => !e.bot), ici = e => e.bot || !!(e.m && e.m.ws);
  const forceDe = (s, e, ph) => e.bot ? e.f + (e.profil ? e.profil[["depart", "pres", "portant"].indexOf(ph)] : 0) : A.forcePhase(e.J, ph, s.v), chanceDe = (e, o) => e.bot ? clamp(o.p + (e.f - 70) / 85, 0.08, 0.95) : A.chance(e.J, o);
  function vue(s, e) {
    const S = s.phase === "choix" ? D.situations[s.q] : null, t = Date.now();
    return { t: "ecu", k: "etat", code: s.code, rapide: s.rapide, hote: s.hote, moi: e.id, phase: s.phase, reste: s.tFin ? Math.max(0, s.tFin - t) : null, manche: s.manche, manches: D.manches, lieu: s.lieu, prev: s.prev, v: s.phase === "salon" || s.phase === "reglage" ? null : s.v, eau: s.phase === "reglage" ? s.eau : null, egal: s.egal, bots: s.bots, i: s.i, s: s.s, pts: s.pts, ordre: s.ordre, ptsM: s.ptsM, coups: s.coups, couvre: s.couvre, q: S ? s.q : null, chances: S ? S.o.map(o => +chanceDe(e, o).toFixed(2)) : null, choisi: e.choix, joker: e.joker, reg: e.K && e.K.reg,
      eq: s.eq.map(x => ({ id: x.id, bot: !!x.bot, nom: x.nom, coul: x.coul, coul2: x.coul2, motif: x.motif, numero: x.numero, nation: x.nation, force: Math.round(x.bot ? x.f || x.f0 : A.force(s.phase === "salon" ? x.K : x.J || x.K)), pret: !!x.pret || (s.phase === "choix" && x.choix != null), ici: ici(x), pseudo: x.m ? x.m.pseudo : "" })) };
  }
  const dire = s => { for (const e of humains(s)) envoyer(e.m, vue(s, e)); };
  function phase(s, p, sec) { s.phase = p; s.tFin = sec ? Date.now() + sec * 1000 : null; for (const e of s.eq) e.pret = !!e.bot; dire(s); }

  function creer(m, o, rapide) { const s = { code: codeLibre(c => salles.has(c)), hote: m.id, rapide: !!rapide, egal: rapide ? true : !(o && o.egal === false), bots: true, eq: [], phase: "salon", tFin: rapide ? Date.now() + G.attente * 1000 : null, manche: 0, pts: {}, s: {}, i: 0 }; salles.set(s.code, s); log("écuries", s.code, "ouvert"); return s; }
  // deux écuries n'ont jamais la même couleur
  function entrer(s, m, f) { sortir(m); if (!salles.has(s.code)) salles.set(s.code, s); if (s.phase === "fin") { s.phase = "salon"; s.eq = s.eq.filter(e => !e.bot); } const K = fiche(f); let c = K.coul; const pris = s.eq.map(e => e.coul), libre = x => !pris.some(y => A.proches(x, y)); if (!libre(c)) c = D.couleurs.find(libre) || c; s.eq.push({ id: m.id, m, K, nom: K.nom, coul: c, coul2: K.coul2, motif: K.motif, numero: K.numero, nation: K.nation }); m.ecurie = s; dire(s); }
  function sortir(m) {
    const s = m.ecurie; if (!s) return; m.ecurie = null; const e = s.eq.find(x => x.id === m.id); if (!e) return;
    if (s.phase === "salon" || s.phase === "fin") s.eq = s.eq.filter(x => x !== e); else { e.m = null; e.parti = true; e.bot = true; e.f = A.force(e.J); e.pret = true; }   // en course : le bateau continue avec un pilote du jeu
    const H = humains(s); if (!H.length) { salles.delete(s.code); log("écuries", s.code, "fermé"); return; } if (s.hote === m.id) s.hote = H[0].id; dire(s); avancerSiPret(s);
  }
  function lancer(s) {
    s.eq = s.eq.filter(e => !e.bot || e.parti).filter(e => !e.parti); for (const e of s.eq) { e.J = s.egal ? egaliser(e.K) : JSON.parse(JSON.stringify(e.K)); e.J.prep = null; }
    const H = s.eq, moy = H.reduce((a, e) => a + A.force(e.J), 0) / H.length, haut = Math.max(...H.map(e => A.force(e.J)));
    if (s.bots || H.length < 2) for (const r of [...D.rivaux].sort(() => Math.random() - 0.5)) { if (s.eq.length >= G.max) break; const c = s.eq.some(e => A.proches(e.coul, r.coul)) ? r.coulB : r.coul; s.eq.push({ id: r.id, bot: true, nom: r.nom, coul: c, coul2: "#FFFFFF", motif: "uni", numero: r.numero, nation: r.nation, profil: r.profil, f: clamp((moy + haut) / 2 + G.bots[s.eq.length - 1] , 50, 95) }); }
    s.lieu = un(G.lieux); const c = 8 + Math.random() * 14; s.prev = [Math.round(c - 3.5), Math.round(c + 3.5)]; s.manche = 0; s.pts = {}; for (const e of s.eq) s.pts[e.id] = 0; log("écuries", s.code, "départ", H.length); preparer(s);
  }
  function preparer(s) { s.manche++; s.v = Math.round(s.prev[0] + Math.random() * (s.prev[1] - s.prev[0])); const a = Math.round(s.v / 2) * 2; s.eau = [a - 1, a + 2]; s.s = {}; for (const e of s.eq) { s.s[e.id] = 0; e.joker = 1; e.choix = null; } s.i = 0; s.coups = {}; s.couvre = []; s.ordre = null; s.choixAux = [0, Math.random() < 0.5 ? 1 : 2, Math.random() < 0.5 ? 3 : 4]; s.vues = new Set(); phase(s, "reglage", G.reglage); }
  function etape(s) {   // au début d'un bout de course : un choix, ou on navigue
    if (s.i >= D.segments.length) return finManche(s);
    if (s.choixAux.includes(s.i)) { const L = D.situations.map((x, i) => i).filter(i => D.situations[i].ph === D.segments[s.i] && !s.vues.has(i)); s.q = un(L); s.vues.add(s.q); s.coups = {}; for (const e of s.eq) { e.choix = null; if (e.bot) e.choix = choixBot(e, D.situations[s.q]); } phase(s, "choix", G.choix); } else naviguer(s);
  }
  function choixBot(e, S) { let k = 0, b = -99; S.o.forEach((o, i) => { const p = chanceDe(e, o), x = p * o.g - (1 - p) * (o.l + (o.chute || 0) * 6) + Math.random() * 1.6; if (x > b) { b = x; k = i; } }); return k; }
  function reveler(s) {   // tout le monde a choisi, ou le temps est écoulé (alors l'option la plus sûre)
    const S = D.situations[s.q]; s.coups = {};
    for (const e of s.eq) { if (e.choix == null) e.choix = S.o.reduce((a, o, i) => o.p > S.o[a].p ? i : a, 0); const o = S.o[e.choix], ok = Math.random() < chanceDe(e, o), note = e.bot ? e.f : D.notePiece[e.J.bateau.elec - 1]; let d = ok ? o.g : -o.l, chute = false; if (!ok && o.chute && Math.random() < o.chute * (1.5 - note / 100) * 1.6) { chute = true; d -= 5; } s.s[e.id] += d; s.coups[e.id] = { k: e.choix, ok, chute }; }
    phase(s, "coup", G.coup);
  }
  function naviguer(s) {
    const ph = D.segments[s.i]; for (const e of s.eq) if (e.bot && e.joker && s.i > 1 && Math.random() < 0.18) { const O = ordre(s), k = O.indexOf(e.id), c = O[k - 1]; if (c) couvrir(s, e, c); }
    for (const e of s.eq) s.s[e.id] += (forceDe(s, e, ph) - 70) * D.poidsForce + gauss() * D.hasard;
    for (const c of s.couvre) if (c.i == null) { c.i = s.i; s.s[c.b] -= G.couvre.perte; s.s[c.a] -= G.couvre.cout; }
    s.i++; s.ordre = ordre(s); phase(s, "nav", G.nav);
  }
  function couvrir(s, e, b) { if (!e.joker || b === e.id || s.i < 1 || !s.eq.some(x => x.id === b)) return; e.joker = 0; s.couvre.push({ a: e.id, b, i: null }); }
  const ordre = s => s.eq.map(e => e.id).sort((a, b) => s.s[b] - s.s[a]);
  function finManche(s) { s.ordre = ordre(s); s.ptsM = {}; s.ordre.forEach((id, i) => { s.ptsM[id] = D.points[i] || 0; s.pts[id] += s.ptsM[id]; }); s.eq.forEach(e => { e.derniere = s.ordre.indexOf(e.id); }); phase(s, "manche", G.manche); }
  function suite(s) {
    if (s.phase === "reglage") return etape(s); if (s.phase === "choix") return reveler(s); if (s.phase === "coup") return naviguer(s); if (s.phase === "nav") return etape(s);
    if (s.phase === "manche") { if (s.manche < D.manches) return preparer(s); s.ordre = s.eq.map(e => e.id).sort((a, b) => s.pts[b] - s.pts[a] || s.eq.find(e => e.id === a).derniere - s.eq.find(e => e.id === b).derniere); s.fini = (s.fini || 0) + 1; return phase(s, "fin", 0); }
    if (s.phase === "salon" && s.rapide) return lancer(s);
  }
  function avancerSiPret(s) { if (!["reglage", "choix", "manche"].includes(s.phase)) return; const A2 = s.eq.filter(ici); if (A2.every(e => e.bot || (s.phase === "choix" ? e.choix != null : e.pret))) suite(s); }

  function recevoir(m, q) {
    const s = m.ecurie, e = s && s.eq.find(x => x.id === m.id && !x.bot);
    switch (q.k) {
      case "creer": { const n = creer(m, q.o); entrer(n, m, q.f); break; }
      case "rejoindre": { const n = salles.get(String(q.code || "").toUpperCase().trim()); if (n && n === s) return envoyer(m, vue(s, e)); if (!n) return envoyer(m, { t: "ecu", k: "erreur", e: "code" }); if (n.phase !== "salon" && n.phase !== "fin") return envoyer(m, { t: "ecu", k: "erreur", e: "course" }); if (humains(n).length >= G.max) return envoyer(m, { t: "ecu", k: "erreur", e: "plein" }); entrer(n, m, q.f); break; }
      case "rapide": { const n = [...salles.values()].find(x => x.rapide && x.phase === "salon" && humains(x).length < G.max && x !== s) || creer(m, null, true); entrer(n, m, q.f); break; }
      case "options": if (e && s.hote === m.id && s.phase === "salon" && !s.rapide) { if (typeof q.egal === "boolean") s.egal = q.egal; if (typeof q.bots === "boolean") s.bots = q.bots; dire(s); } break;
      case "lancer": if (e && s.hote === m.id && (s.phase === "salon" || s.phase === "fin")) lancer(s); break;
      case "regler": if (e && s.phase === "reglage") { if (D.ailes.some(x => x.id === q.aile)) e.J.reg.aile = e.K.reg.aile = q.aile; if (D.foilsJour.some(x => x.id === q.foils)) e.J.reg.foils = e.K.reg.foils = q.foils; envoyer(m, vue(s, e)); } break;
      case "pret": if (e && (s.phase === "reglage" || s.phase === "manche") && !e.pret) { e.pret = true; dire(s); avancerSiPret(s); } break;
      case "choix": if (e && s.phase === "choix" && e.choix == null && D.situations[s.q].o[q.n]) { e.choix = q.n | 0; dire(s); avancerSiPret(s); } break;
      case "couvrir": if (e && ["choix", "coup", "nav"].includes(s.phase) && s.i < D.segments.length) { couvrir(s, e, String(q.id)); dire(s); } break;
      case "quitter": sortir(m); break;
    }
  }
  const revient = m => { const s = m.ecurie, e = s && s.eq.find(x => x.id === m.id && !x.bot); if (e) { e.m = m; dire(s); } };
  const parti = m => { if (m.ecurie) { dire(m.ecurie); avancerSiPret(m.ecurie); } };
  const tic = () => { const t = Date.now(); for (const s of [...salles.values()]) { try { if (s.tFin && t >= s.tFin) suite(s); for (const e of humains(s)) if (e.m && !e.m.ws && e.m.deco && t - e.m.deco > G.absent * 1000) sortir(e.m); } catch (x) { log("écuries erreur", s.code, x.stack); salles.delete(s.code); for (const e of s.eq) if (e.m) { envoyer(e.m, { t: "ecu", k: "erreur", e: "serveur" }); e.m.ecurie = null; } } } };
  setInterval(tic, 200).unref();
  return { recevoir, revient, parti, tic, salles, fiche, egaliser };
};
