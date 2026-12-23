// =====================================================================
// CARRIÈRE F50 — les règles, sans affichage : écurie, équipiers, argent, saison, course en accéléré.
// L'état K est un simple objet (gardé sur l'appareil, js/stockage.js). Réglages : data/carriere.js. Écrans : js/carrierejeu.js.
// phases de K : "sponsor" (choisir), "atelier" (entre deux courses), "gp" (les manches), "bilan" (fin du Grand Prix), "saison" (fin de saison)
// =====================================================================
(function (g) {
  const ILCA = g.ILCA, D = () => ILCA.carriereData, X = () => ILCA.carrierePlus;   // X : js/carriereplus.js (manager, caractères, usure, essais, partenaires…)
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), r5 = x => Math.round(x / 5) * 5;
  // hasard rangé dans la partie : même partie, même suite
  function rnd(K) { K.g = (K.g + 0x6D2B79F5) | 0; let t = Math.imul(K.g ^ K.g >>> 15, 1 | K.g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  const entre = (K, a, b) => a + rnd(K) * (b - a), ent = (K, a, b) => Math.floor(entre(K, a, b + 1)), un = (K, L) => L[Math.floor(rnd(K) * L.length)];
  const gauss = K => (rnd(K) + rnd(K) + rnd(K) + rnd(K) - 2) * 1.73;   // écart-type 1
  const famille = place => place.replace(/\d$/, ""), nv = n => n <= 3 ? n : 3 + (n - 3) * 0.5;   // au-delà du niveau 3, un bâtiment rapporte moitié moins

  // ---------------------------------------------------------------- équipiers : { id, pre, nom, nat, age, poste, t, p, m, pot, forme, moral, sal, c (saisons de contrat), xp, abs, look }
  function note(P, poste) {
    const f = famille(poste || P.poste), w = D().postes[f].poids;
    return Math.round(P.t * w.t + P.p * w.p + P.m * w.m - (f !== P.poste ? D().horsPoste - ((P.av && P.av[f]) || 0) : 0));
  }
  const effective = (P, poste) => note(P, poste) * (1 - D().forme.effet * (1 - P.forme / 100)) + (P.moral - 60) * 0.05;
  const salaire = n => { const s = D().salaire; return r5(s.base * Math.exp((n - s.note) / s.pente)); };
  function personne(K, poste, cible, age, nat) {
    cible = Math.round(cible); const N = Object.keys(D().noms), w = D().postes[poste].poids; nat = nat || un(K, N); age = age || ent(K, 19, 35);
    const a = {}; for (const k of ["t", "p", "m"]) a[k] = clamp(Math.round(cible + (w[k] > 0.3 ? 2 : -5) + gauss(K) * 5), 35, 97);
    const P = { id: ++K.n, pre: un(K, D().prenoms[nat]), nom: nomLibre(K, nat), nat, age, poste, t: a.t, p: a.p, m: a.m, pot: 0, forme: ent(K, 78, 98), moral: ent(K, 58, 78), sal: 0, c: ent(K, 1, 2), xp: 0, abs: 0, look: ent(K, 0, 9999) };
    const d = cible - note(P); for (const k of ["t", "p", "m"]) P[k] = clamp(P[k] + d, 30, 98);
    P.pot = clamp(note(P) + Math.round(Math.max(0, 31 - age) * entre(K, 0.4, 1.7)) + ent(K, 0, 3), note(P), 96); P.sal = salaire(note(P)); return P;
  }
  const prime = P => r5(P.sal * D().primeSignature * (1 + (P.pot - note(P)) / 40)), valeur = P => r5(P.sal * 6 * (1 + Math.max(0, P.pot - note(P)) / 30));
  const de = (K, id) => K.gens.find(P => P.id === id) || null, aBord = (K, place) => de(K, K.places[place]);
  const potentiel = P => clamp(Math.round((P.pot - 55) / 8), 1, 5);   // 1 à 5 étoiles

  // ---------------------------------------------------------------- nouvelle partie
  // o = { nom, nation, numero, coul, coul2, motif, diff, graine }
  // un nom de famille que personne d'autre ne porte dans l'écurie, au marché ou dans le staff
  function nomLibre(K, nat) { const pris = new Set([].concat(K.gens || [], K.marche || [], K.marcheStaff || [], K.jeunes || [], Object.values(K.staff || {}).filter(Boolean), (K.rivaux || []).map(r => r.vedette).filter(Boolean)).map(P => P.nom)), L = D().noms[nat].filter(n => !pris.has(n)); return un(K, L.length ? L : D().noms[nat]); }
  function creer(o) {
    const d = D().depart, K = { v: 1, g: (o.graine || Date.now()) | 0, n: 0, nom: String(o.nom || "Mon écurie").slice(0, 18), nation: o.nation || "FRA", numero: String(o.numero || "1"), coul: o.coul || D().couleurs[0], saison: 1, budget: d.budget, dette: 0, renom: 0, gens: [], places: {}, marche: [], bateau: { foils: 1, aile: 1, coque: 1, elec: 1 }, base: { simu: 0, atelier: 0, medical: 0, academie: 0 }, hist: [], palmares: { gp: 0, saisons: 0, podiums: 0, manches: 0 }, dep: Date.now(),
      coul2: o.coul2 || "#FFFFFF", motif: o.motif || "bandes", diff: D().difficultes[o.diff] ? o.diff : "normal", staff: { coach: null, inge: null, prepa: null, com: null }, marcheStaff: [], rech: {}, pr: 4, fans: D().supporters.depart, jeunes: [], mails: [], trophees: {}, reg: { aile: "M", foils: "brise" }, attente: 0, longue: D().grandsPrix };
    K.rivaux = D().rivaux.map(r => ({ id: r.id, force: r.force + D().difficultes[K.diff].d, rel: 0, prep: 0, vedette: personne(K, un(K, Object.keys(D().postes)), clamp(r.force + 5, 60, 88), ent(K, 23, 30), r.nation) }));
    for (const pl of D().places) { const f = famille(pl), P = personne(K, f, d.notes[f] + ent(K, -2, 2), f === "barreur" ? 27 : null, rnd(K) < 0.6 ? K.nation in D().noms ? K.nation : null : null); K.gens.push(P); K.places[pl] = P.id; }
    K.gens.push(personne(K, "strat", d.remplacant, 20)); for (const P of K.gens) P.c = 2; X().completer(K);
    remplirMarche(K); remplirStaff(K); ouvrirSaison(K);
    mail(K, "dir", ["Bienvenue à la tête de l'écurie", "Welcome to the team"], ["Six équipiers, un bateau modeste et une caisse à remplir. Choisis d'abord ton sponsor, puis prépare le premier Grand Prix. On te demande la " + K.objectif + "e place cette saison.", "Six sailors, a modest boat and a budget to grow. Pick your sponsor first, then prepare the first Grand Prix. This season we ask for " + K.objectif + "th place."]); return K;
  }
  function remplirCalendrier(K) {   // K.longue Grands Prix, tous sur des plans d'eau différents
    const L = Object.keys(ILCA.lieux || {}).filter(l => l !== "eau-libre"), pool = L.length ? L : ["marseille"], N = K.longue || D().grandsPrix; K.cal = (K.cal || []).slice(0, N);
    while (K.cal.length < N) { let l = un(K, pool); if (pool.length >= N) while (K.cal.some(x => x.lieu === l)) l = un(K, pool); K.cal.push({ lieu: l, force: ent(K, 9, 22), dir: ILCA.lieux && ILCA.lieux[l] ? ventLieu(K, l) : 250, heure: ent(K, 12, 17) }); }
  }
  function ouvrirSaison(K) {
    K.cal = []; remplirCalendrier(K); K.gp = 0; K.pts = { moi: 0 }; for (const r of K.rivaux) K.pts[r.id] = 0;
    K.gpRes = []; K.manches = []; K.evt = null; K.duel = un(K, K.rivaux).id; K.sponsor = null; K.phase = "sponsor"; K.objectif = D().objectifs[Math.min(K.saison - 1, D().objectifs.length - 1)]; nouveauxJours(K);
    const m = 1 + D().renommee * K.renom; preparerGP(K); const mc = (1 + D().staff.com.effet * etoilesStaff(K, "com")) * (X().talent(K, "n2") ? 1.06 : 1); K.offres = D().sponsors.map(s => ({ id: s.id, fixe: r5(s.fixe * m * mc * entre(K, 0.95, 1.05)), bonus: r5(s.bonus * m * mc), rang: s.rang }));
  }
  // courrier : de = "dir" (direction), "tech", "presse", identifiant d'une écurie rivale…
  function mail(K, de, tit, txt) { K.mails.unshift({ i: ++K.n, s: K.saison, gp: K.gp, de, tit, txt, neuf: 1 }); if (K.mails.length > 40) K.mails.length = 40; }
  const place = n => n === 1 ? ["1re", "1st"] : [n + "e", n === 2 ? "2nd" : n === 3 ? "3rd" : n + "th"];
  function trophee(K, id) { if (K.trophees[id]) return; K.trophees[id] = K.saison; K.neufTrophee = (K.neufTrophee || []).concat(id); }
  function verifier(K) {   // trophées qui dépendent de l'état
    if (K.gens.some(P => note(P) >= 90)) trophee(K, "star"); if (K.gens.some(P => P.ecole && note(P) >= 80)) trophee(K, "formation"); if (Object.values(K.bateau).includes(6)) trophee(K, "bateau"); if (K.fans >= 100) trophee(K, "foule"); if (K.budget >= 5000) trophee(K, "riche");
    if (Object.keys(D().recherche).some(b => D().recherche[b].every(n => K.rech[n.id]))) trophee(K, "recherche");
  }
  // ---------------------------------------------------------------- staff : { id, pre, nom, nat, role, e (étoiles), sal }
  const etoilesStaff = (K, r) => K.staff[r] ? K.staff[r].e : 0;
  function remplirStaff(K) { K.marcheStaff = K.marcheStaff.filter(() => rnd(K) < 0.4); for (const role in D().staff) while (K.marcheStaff.filter(x => x.role === role).length < 2) { const nat = un(K, Object.keys(D().noms)), e = clamp(Math.round(1.6 + K.renom * 0.45 + gauss(K) * 0.9), 1, 5); K.marcheStaff.push({ id: ++K.n, pre: un(K, D().prenoms[nat]), nom: nomLibre(K, nat), nat, role, e, sal: D().salaireStaff[e - 1], look: ent(K, 0, 9999) }); } }
  function engager(K, id) { const i = K.marcheStaff.findIndex(x => x.id === id), x = K.marcheStaff[i]; if (!x) return "absent"; const c = x.sal * D().signatureStaff, e = peutDepenser(K, c); if (e) return e; K.budget -= c; K.marcheStaff.splice(i, 1); K.staff[x.role] = x; return null; }
  function renvoyer(K, role) { if (!K.staff[role]) return "absent"; K.staff[role] = null; return null; }
  // ---------------------------------------------------------------- recherche
  const noeud = id => { for (const b in D().recherche) { const i = D().recherche[b].findIndex(n => n.id === id); if (i >= 0) return { b, i, n: D().recherche[b][i] }; } return null; };
  const ouvert = (K, id) => { const q = noeud(id); return !K.rech[id] && (q.i === 0 || !!K.rech[D().recherche[q.b][q.i - 1].id]); };
  function chercher(K, id) { if (!ouvert(K, id)) return "ferme"; const n = noeud(id).n; if (K.pr < n.pr) return "points"; K.pr -= n.pr; K.rech[id] = K.saison; verifier(K); return null; }
  function rechBonus(K, ph, vent) { let x = 0; for (const b in D().recherche) for (const n of D().recherche[b]) if (K.rech[n.id]) { x += (n.b && n.b[ph]) || 0; if (vent != null) x += meteo(vent) === "leger" ? n.leger || 0 : meteo(vent) === "fort" ? n.fort || 0 : 0; } return x; }
  const rechPlus = (K, k) => { let x = 0; for (const b in D().recherche) for (const n of D().recherche[b]) if (K.rech[n.id] && n[k]) x += n[k]; return x; };
  const rechFois = (K, k) => { let x = 1; for (const b in D().recherche) for (const n of D().recherche[b]) if (K.rech[n.id] && n[k]) x *= n[k]; return x; }, lecture = K => { let x = 0; for (const b in D().recherche) for (const n of D().recherche[b]) if (K.rech[n.id] && n.lecture) x += n.lecture; return x; };
  // ---------------------------------------------------------------- réglage du jour
  const aileIdeale = v => v > 19 ? "S" : v < 12 ? "L" : "M", foilsIdeaux = v => v > 15 ? "brise" : "leger";
  function bonusReglage(K, v) { if (v == null) return 0; const R = D().reglage, o = ["S", "M", "L"], e = Math.abs(o.indexOf(K.reg.aile) - o.indexOf(aileIdeale(v))), f = K.reg.foils === foilsIdeaux(v) || Math.abs(v - 15) < 1; return -e * R.aileFausse - (f ? 0 : R.foilsFaux) + (!e && f ? R.juste : 0); }
  function regler(K, q, v) { K.reg[q] = v; }
  const prevision = K => { const f = K.cal[Math.min(K.gp, K.cal.length - 1)].force, i = D().reglage.incertitude * rechFois(K, "prevision") * (X().talent(K, "t2") ? 0.65 : 1); return [Math.max(7, Math.round(f - i)), Math.round(f + i)]; };
  // vent de la manche qui vient : tiré une seule fois
  function ventManche(K) { if (K.vm == null) { const [a, b] = prevision(K); K.vm = Math.round(entre(K, a, b)); } return K.vm; }
  // ---------------------------------------------------------------- académie
  const placesEcole = K => K.base.academie;
  function rentree(K) { if (K.jeunes.length < placesEcole(K) && rnd(K) < D().academie.chance) { const P = personne(K, un(K, Object.keys(D().postes)), ent(K, 50, 56) + 2 * K.base.academie, ent(K, 17, 18)); P.pot = clamp(ent(K, 76, 88) + 3 * K.base.academie, 70, 97); P.ecole = 1; P.sal = 0; K.jeunes.push(P); mail(K, "ecole", ["Un jeune arrive à l'académie", "A trainee joins the academy"], [P.pre + " " + P.nom + ", " + P.age + " ans, " + D().postes[P.poste].nom[0].toLowerCase() + ". À suivre de près.", P.pre + " " + P.nom + ", " + P.age + ", " + D().postes[P.poste].nom[1].toLowerCase() + ". One to watch."]); } }
  function promouvoir(K, id) { const i = K.jeunes.findIndex(P => P.id === id); if (i < 0) return "absent"; if (K.gens.length >= D().gensMax) return "plein"; const P = K.jeunes[i]; K.jeunes.splice(i, 1); P.sal = Math.max(20, r5(salaire(note(P)) * 0.6)); P.c = 3; P.moral = 85; P.ge = 2; P.nb = 0; K.st.jeunes = (K.st.jeunes || 0) + 1; K.gens.push(P); return null; }
  // ---------------------------------------------------------------- débaucher la vedette d'une écurie rivale
  const prixVedette = (r, K) => r5(valeur(r.vedette) * (1.25 - r.rel / 400) * (K && X().talent(K, "n1") ? 0.9 : 1));
  function debaucher(K, rid) { const r = K.rivaux.find(x => x.id === rid); if (!r || !r.vedette) return "absent"; if (K.gens.length >= D().gensMax) return "plein"; const x = prixVedette(r, K), e = peutDepenser(K, x); if (e) return e; K.budget -= x; const P = r.vedette; P.c = 2; P.moral = 75; X().embaucher(K, P); r.vedette = null; r.force -= 1.5; r.rel = clamp(r.rel - 30, -100, 100); mail(K, r.id, ["Tu m'as pris mon équipier", "You took my sailor"], ["Tu viens de signer " + P.pre + " " + P.nom + ". Je m'en souviendrai sur la ligne de départ.", "You just signed " + P.pre + " " + P.nom + ". I'll remember it on the start line."]); return null; }
  // ---------------------------------------------------------------- presse et défi du Grand Prix
  function preparerGP(K) {
    if (K.gp >= K.cal.length) return; const L = classer(K.pts), i = L.indexOf("moi"), c = L[Math.max(0, i - 1)] === "moi" ? L[i + 1] : L[i - 1];
    K.presse = { q: ent(K, 0, D().presse.length - 1), r: rnd(K) < 0.5 ? c : un(K, K.rivaux).id, ton: null }; const d = un(K, D().defis); K.defi = { k: d.k, r: c, x: d.x, pr: d.pr }; K.vm = null; K.attente = 0; X().preparer(K);
  }
  function parler(K, ton) { const T = D().tons[ton]; if (!K.presse || K.presse.ton || !T) return "fait"; K.presse.ton = ton; for (const P of K.gens) P.moral = clamp(P.moral + T.moral, 10, 100); if (T.fans) K.fans = clamp(K.fans + T.fans, 1, D().supporters.max); if (T.argent) K.budget += T.argent; if (T.attente) K.attente = 1; if (T.rel) { const r = K.rivaux.find(x => x.id === K.presse.r); r.rel = clamp(r.rel + T.rel, -100, 100); r.prep = T.cible; } return null; }
  function defiOk(K) { const M = K.manches.map(m => m.ordre.indexOf("moi") + 1), L = classementGP(K), n = K.rivaux.length + 1; return { bat: L.indexOf("moi") < L.indexOf(K.defi.r), manche: M.includes(1), podium: L.indexOf("moi") < 3, droit: K.couches === 0, top4: M.every(x => x <= 4), dernier: M.every(x => x < n), deux: M.filter(x => x < 4).length >= 2, mieux: L.indexOf("moi") + 1 <= (K.gpRes.length ? K.gpRes[K.gpRes.length - 1].rang : 4) }[K.defi.k]; }

  function ventLieu(K, l) { const j = ILCA.lieux[l].journees; if (j) { const v = Object.values(j).map(x => x && (x.dir != null ? x.dir : x.vent && x.vent.dir)).filter(x => typeof x === "number"); if (v.length) return Math.round(un(K, v)); } return ILCA.lieux[l].dir != null ? ILCA.lieux[l].dir : 250; }
  function nouveauxJours(K) { K.jours = D().jours + (X().talent(K, "m4") ? 1 : 0); K.prep = { depart: 0, pres: 0, portant: 0 }; K.faits = []; K.chantiers = 0; }
  function remplirMarche(K) {
    K.marche = K.marche.filter(P => P.rep ? P.rep-- > 0 : rnd(K) < 0.45);   // rep : trouvé par le recruteur, il attend deux Grands Prix
    const F = Object.keys(D().postes), moy = 60 + 2.2 * K.renom + 1.5 * (K.saison - 1);
    while (K.marche.length < 8) { const manque = F.filter(f => !K.marche.some(P => P.poste === f)), jeune = rnd(K) < 0.35; K.marche.push(personne(K, manque.length ? un(K, manque) : un(K, F), clamp(moy + (jeune ? -4 : 4) + gauss(K) * 6, 48, 91), jeune ? ent(K, 18, 22) : null)); }
  }
  function choisirSponsor(K, id) { const s = K.offres.find(x => x.id === id); if (K.phase !== "sponsor" || !s) return false; K.sponsor = Object.assign({}, s); K.phase = "atelier"; return true; }

  // ---------------------------------------------------------------- force de l'écurie
  function meteo(v) { return v < 12 ? "leger" : v > 18 ? "fort" : "moyen"; }
  function forcePhase(K, ph, vent) {
    const F = D().phases[ph]; let e = 0, b = 0;
    for (const pl in F.equipage) { const P = aBord(K, pl); let n = P && !P.abs ? effective(P, pl) + X().noteBord(K, P, ph, vent) : 38; if (P && vent != null) n += meteo(vent) === "fort" ? (P.p - note(P)) * 0.12 : meteo(vent) === "leger" ? (P.t - note(P)) * 0.12 : 0; e += n * F.equipage[pl]; }
    const w = Object.assign({}, F.bateau); if (vent != null && meteo(vent) === "leger") { w.coque += 0.2; w.foils -= 0.1; w.elec -= 0.1; } else if (vent != null && meteo(vent) === "fort") { w.elec += 0.2; w.coque -= 0.1; w.aile -= 0.1; }
    for (const p in w) b += (D().notePiece[K.bateau[p] - 1] - X().perteUsure(K, p)) * w[p];
    return D().partEquipage * e + (1 - D().partEquipage) * b + (K.prep ? K.prep[ph] : 0) + rechBonus(K, ph, vent) + bonusReglage(K, vent) + X().bonusPhase(K, ph);
  }
  const force = (K, vent) => (forcePhase(K, "depart", vent) + 2 * forcePhase(K, "pres", vent) + 2 * forcePhase(K, "portant", vent)) / 5;
  const forceEquipage = K => D().places.reduce((a, pl) => { const P = aBord(K, pl); return a + (P ? effective(P, pl) : 38); }, 0) / D().places.length;
  const forceBateau = K => Object.keys(D().pieces).reduce((a, p) => a + D().notePiece[K.bateau[p] - 1] - X().perteUsure(K, p), 0) / 4;
  const infoRival = id => D().rivaux.find(r => r.id === id), forceRival = (K, id, ph) => { const r = K.rivaux.find(x => x.id === id), i = ["depart", "pres", "portant"].indexOf(ph); return r.force + (r.prep || 0) + (i < 0 ? 0 : infoRival(id).profil[i]); };
  const nomDe = (K, id) => id === "moi" ? K.nom : infoRival(id).nom, proches = (a, b) => { const v = (h, i) => parseInt(h.substr(i, 2), 16); return Math.hypot(v(a, 1) - v(b, 1), v(a, 3) - v(b, 3), v(a, 5) - v(b, 5)) < 75; },
    coulDe = (K, id) => { if (id === "moi") return K.coul; const r = infoRival(id); return proches(r.coul, K.coul) ? r.coulB : r.coul; };   // un rival change de couleur si tu as pris la sienne

  // ---------------------------------------------------------------- atelier : tout renvoie null si c'est fait, sinon la raison
  function peutDepenser(K, x) { return K.budget >= x ? null : "argent"; }
  const prixSigner = (K, P) => r5(prime(P) * (X().talent(K, "n1") ? 0.9 : 1));
  function signer(K, id) { const i = K.marche.findIndex(P => P.id === id), P = K.marche[i]; if (!P) return "absent"; if (K.gens.length >= D().gensMax) return "plein"; const x = prixSigner(K, P), e = peutDepenser(K, x); if (e) return e; K.budget -= x; K.marche.splice(i, 1); P.c = 2; X().embaucher(K, P); return null; }
  function liberer(K, id) { const P = de(K, id); if (!P) return "absent"; if (D().places.some(pl => K.places[pl] === id)) return "bord"; const e = peutDepenser(K, P.sal); if (e) return e; K.budget -= P.sal; retirer(K, id); return null; }
  function retirer(K, id) { const Q = de(K, id); if (Q) X().depart(K, Q); K.gens = K.gens.filter(P => P.id !== id); for (const pl of D().places) if (K.places[pl] === id) K.places[pl] = null; }
  function placer(K, place, id) { const P = de(K, id); if (!P) return; const avant = K.places[place], ou = D().places.find(pl => K.places[pl] === id); if (ou) K.places[ou] = avant || null; K.places[place] = id; }
  // meilleur équipage possible en ce moment (forme comprise)
  function meilleur(K) { const L = [...D().places], pris = new Set(); for (const pl of L) K.places[pl] = null; const C = []; for (const pl of L) for (const P of K.gens) if (!P.abs) C.push({ pl, P, n: effective(P, pl) }); C.sort((a, b) => b.n - a.n); for (const c of C) if (!K.places[c.pl] && !pris.has(c.P.id)) { K.places[c.pl] = c.P.id; pris.add(c.P.id); } }
  const prixPiece = (K, p) => K.bateau[p] >= 6 ? null : r5(D().prixPiece[K.bateau[p] - 1] * (1 - 0.12 * nv(K.base.atelier)) * (X().talent(K, "n3") ? 0.92 : 1)), chantiersMax = K => K.base.atelier >= 2 ? 2 : 1;
  function ameliorer(K, p) { const x = prixPiece(K, p); if (x == null) return "max"; if (K.chantiers >= chantiersMax(K)) return "chantier"; const e = peutDepenser(K, x); if (e) return e; K.budget -= x; K.bateau[p]++; K.chantiers++; verifier(K); return null; }
  const prixBase = (K, b) => { const x = D().base[b].prix[K.base[b] || 0]; return x ? r5(x * (X().talent(K, "n3") ? 0.92 : 1)) : null; };
  function construire(K, b) { const x = prixBase(K, b); if (x == null) return "max"; const e = peutDepenser(K, x); if (e) return e; K.budget -= x; K.base[b]++; if (K.base[b] >= 5) trophee(K, "batisseur"); if (b === "academie") rentree(K); return null; }
  function progresser(K, P, x) { P.xp += x * (P.pot > note(P) ? clamp((P.pot - note(P)) / 12, 0.25, 1.4) : 0) * (P.age < 24 ? 1.25 : P.age > 30 ? 0.6 : 1) * (1 + D().progres.simu * nv(K.base.simu) + D().staff.coach.effet * etoilesStaff(K, "coach")) * X().foisProgres(K, P); let n = 0; while (P.xp >= 1) { P.xp--; if (X().placerPoint(K, P)) { n++; continue; } const w = D().postes[P.poste].poids, k = rnd(K) < w.t ? "t" : rnd(K) < 0.6 ? (w.p > w.m ? "p" : "m") : "t"; if (P[k] < 98) { P[k]++; n++; } } return n; }
  function travailler(K, t) {
    const T = D().travaux[t]; if (!T) return "absent"; if (K.jours <= 0) return "jours"; if (T.prix > 0) { const e = peutDepenser(K, T.prix); if (e) return e; }
    K.budget -= T.prix; K.jours--; K.st.travaux++; K.faits.push(t); const deja = K.faits.filter(x => x === t).length;
    for (const P of K.gens) if (!P.pret) { P.forme = clamp(P.forme + (T.forme || 0), 20, 100); if (T.moral) P.moral = clamp(P.moral + T.moral, 10, 100); }
    if (T.bonus) for (const ph in T.bonus) K.prep[ph] += T.bonus[ph] / deja;   // refaire le même stage rapporte moins
    if (T.qui) for (const pl of T.qui) { const P = aBord(K, pl); if (P) progresser(K, P, D().progres.stage); }
    return null;
  }

  // ---------------------------------------------------------------- Grand Prix
  function equipageComplet(K) { return D().places.every(pl => { const P = aBord(K, pl); return P && !P.abs; }); }
  function partirGP(K) { if (K.phase !== "atelier") return "phase"; if (!equipageComplet(K)) return "equipage"; K.phase = "gp"; K.manches = []; K.couches = 0; K.vm = null; return null; }
  const finale = K => D().doubleFinale && K.gp === K.cal.length - 1 && K.manches.length === D().manches - 1;
  // ordre = identifiants du premier au dernier ("moi" compris) ; couches = chavirages de la manche
  function finManche(K, ordre, couches) {
    const x = finale(K) ? 2 : 1, pts = {}; ordre.forEach((id, i) => { pts[id] = (D().points[i] || 0) * x; }); K.manches.push({ ordre: ordre.slice(), pts, v: ventManche(K) }); K.couches += couches || 0; K.vm = null; if (ordre[0] === "moi") { K.palmares.manches++; trophee(K, "manche"); }
    if (K.manches.length >= D().manches) finGP(K); return pts;
  }
  const classer = pts => Object.keys(pts).sort((a, b) => pts[b] - pts[a] || (a === "moi" ? -1 : b === "moi" ? 1 : a < b ? -1 : 1));
  function totalGP(K) { const t = { moi: 0 }; for (const r of K.rivaux) t[r.id] = 0; for (const m of K.manches) for (const id in m.pts) t[id] += m.pts[id]; return t; }
  function classementGP(K) { const t = totalGP(K), der = K.manches.length ? K.manches[K.manches.length - 1].ordre : []; return Object.keys(t).sort((a, b) => t[b] - t[a] || der.indexOf(a) - der.indexOf(b)); }
  function finGP(K) {
    const L = classementGP(K), t = totalGP(K), rang = L.indexOf("moi") + 1, c = { prime: D().primesGP[rang - 1], sponsor: K.sponsor.fixe, bonus: K.sponsor.rang && rang <= K.sponsor.rang ? K.sponsor.bonus : 0, salaires: -K.gens.reduce((a, P) => a + X().salaireDu(P), 0) - Object.values(K.staff).reduce((a, x) => a + (x ? x.sal : 0), 0), boutique: r5((Math.min(K.fans, D().supporters.palier) + Math.max(0, K.fans - D().supporters.palier) * D().supporters.auDela) * D().supporters.boutique), defi: 0, voyage: -D().voyage, reparations: -D().reparation * K.couches, dette: 0 };
    for (const id in t) K.pts[id] += t[id];
    if (K.dette > 0) { c.dette = -Math.min(120, K.dette); K.dette += c.dette; }
    const defi = defiOk(K); if (defi) c.defi = K.defi.x;
    const plusFans = D().supporters.parRang[rang - 1] * (1 + 0.1 * etoilesStaff(K, "com")) * (D().supporters.parRang[rang - 1] > 0 ? 1 + D().effetsBase.media * K.base.media : 1);
    X().comptes(K, c, rang, plusFans); c.total = Object.values(c).reduce((a, x) => a + x, 0); K.budget += c.total;
    if (rang === 1) { K.palmares.gp++; trophee(K, "gp"); } if (rang <= 3) { K.palmares.podiums++; trophee(K, "podium"); } if (K.manches.every(m => m.ordre[0] === "moi")) trophee(K, "triple");
    const fans0 = K.fans, pr = D().pointsRecherche.base + D().pointsRecherche.rang[rang - 1] + D().staff.inge.effet * etoilesStaff(K, "inge") + D().effetsBase.souff * K.base.souff + (defi ? K.defi.pr : 0); K.pr = +(K.pr + pr).toFixed(1);
    K.fans = clamp(K.fans + plusFans, 1, D().supporters.max);
    // attente créée devant la presse : tenue, le moral monte ; ratée, il tombe
    const tenue = K.attente ? rang <= Math.max(3, K.objectif) : null; if (tenue != null) for (const P of K.gens) P.moral += tenue ? 5 : -7;
    const prog = [], cons = D().consignes[K.cons], douleur = X().talent(K, "m1") ? 0.5 : 1;
    for (const P of K.gens) {
      const place = D().places.find(pl => K.places[pl] === P.id), n0 = note(P); if (P.abs) P.abs--; if (P.pret) { P.forme = 90; continue; }
      if (place) { P.forme -= entre(K, D().forme.course[0], D().forme.course[1]) * (1.25 - P.p / 200) * cons.forme * (X().a(P, "endurant") ? 0.75 : X().a(P, "fragile") ? 1.3 : 1); progresser(K, P, D().progres.course * (rang <= 3 ? 1.2 : 1)); P.moral += rang <= 2 ? 6 : rang <= 4 ? 1 : -4 * douleur; } else P.moral -= 3 * douleur;
      P.forme = clamp(Math.round(P.forme + D().forme.recup + D().forme.medical * nv(K.base.medical) + (X().talent(K, "m3") ? 3 : 0) + rechPlus(K, "recup") + D().staff.prepa.effet * etoilesStaff(K, "prepa")), 20, 100); P.moral = clamp(Math.round(P.moral), 10, 100); if (note(P) > n0) prog.push({ id: P.id, d: note(P) - n0 });
    }
    for (const P of K.jeunes) { let x = D().academie.progres * (1 + 0.25 * K.base.academie); while (rnd(K) < x) { x--; const k = un(K, ["t", "p", "m"]); if (note(P) < P.pot) P[k] = Math.min(98, P[k] + 2); } }
    K.gpRes.push({ lieu: K.cal[K.gp].lieu, rang, L, t }); K.bilan = { rang, L, t, c, prog, pr, fans: Math.round(K.fans - fans0), defi, defiK: K.defi, tenue }; nouvelles(K, rang, L); X().apresGP(K, rang, K.bilan); K.gp++; K.phase = "bilan";
    if (K.budget < 0) { const p = 500 + r5(-K.budget); K.budget += p; K.dette += p; K.bilan.pret = p; }   // la banque avance, remboursé 120 k€ par Grand Prix
    const moi = force(K); [...K.rivaux].sort((a, b) => b.force - a.force).forEach((r, i) => { r.force += Math.max(0, moi - r.force) * D().suivre[i] * (K.diff === "facile" ? 0.5 : 1); });   // les rivaux travaillent aussi
    for (const r of K.rivaux) { r.force = clamp(r.force + entre(K, -0.5, 0.6), 50, D().forceMax); r.prep = 0; r.rel += r.rel < 0 ? 3 : r.rel > 0 ? -1 : 0; if (!r.vedette && rnd(K) < 0.4) r.vedette = personne(K, un(K, Object.keys(D().postes)), clamp(r.force + 4, 60, 90), ent(K, 22, 30), infoRival(r.id).nation); }
    remplirMarche(K); remplirStaff(K); rentree(K); nouveauxJours(K); preparerGP(K); verifier(K);
  }
  // courrier après la course : la direction et une écurie rivale
  function nouvelles(K, rang, L) {
    const lieu = ILCA.lieux && ILCA.lieux[K.cal[K.gp].lieu] ? ILCA.lieux[K.cal[K.gp].lieu].nom : K.cal[K.gp].lieu, ln = typeof lieu === "string" ? lieu : lieu[0], g = L[0], gn = nomDe(K, g), p = place(rang);
    mail(K, "presse", g === "moi" ? [K.nom + " gagne à " + ln, K.nom + " win in " + ln] : [gn + " gagne à " + ln, gn + " win in " + ln], [K.nom + " termine à la " + p[0] + " place du Grand Prix" + (rang <= 3 && rang > 1 ? " et monte sur le podium." : "."), K.nom + " finish " + p[1] + " in the Grand Prix" + (rang <= 3 && rang > 1 ? " and make the podium." : ".")]);
    const i = L.indexOf("moi"), v = rnd(K) < 0.65 ? (rnd(K) < 0.5 && i > 0 ? L[i - 1] : L[i + 1] || L[i - 1]) : null; if (v) { const m = D().mots[infoRival(v).c][L.indexOf(v) < i ? "gagne" : "perd"]; mail(K, v, [infoRival(v).patron, infoRival(v).patron], m); }
  }
  function suite(K) {   // après le bilan : événement éventuel, puis atelier ou fin de saison
    if (K.phase !== "bilan") return; if (K.gp >= K.cal.length) { finSaison(K); return; }
    K.phase = "atelier"; K.evt = rnd(K) < D().chanceEvenement ? evenement(K) : null;
  }

  // ---------------------------------------------------------------- événements entre deux Grands Prix : { k, id, id2, x, r (écurie) }
  function evenement(K) {
    if (rnd(K) < 0.6) return X().tirerEvenement(K);   // événements écrits dans data/carriereplus.js
    const E = un(K, ["offre", "offre", "blessure", "invites", "jeune", "dispute", "fissure", "tele"]), bord = D().places.map(pl => aBord(K, pl)).filter(P => P && !P.abs); if (!bord.length) return null;
    if (E === "offre") { const P = [...K.gens].filter(P => !P.pret && !X().a(P, "fidele")).sort((a, b) => note(b) - note(a))[ent(K, 0, 2)]; if (!P) return null; return { k: E, id: P.id, x: r5(valeur(P) * entre(K, 0.8, 1.25)), r: un(K, K.rivaux).id }; }
    if (E === "blessure") return { k: E, id: un(K, bord).id, x: 90 };
    if (E === "invites") return { k: E, x: r5(entre(K, 150, 230)) };
    if (E === "jeune") { if (K.gens.length >= D().gensMax) return null; const P = personne(K, un(K, Object.keys(D().postes)), ent(K, 55, 61), ent(K, 18, 19)); P.pot = ent(K, 84, 94); return { k: E, P, x: 60 }; }
    if (E === "dispute") { const a = un(K, bord), b = bord.filter(P => P !== a); return { k: E, id: a.id, id2: un(K, b).id, x: 35 }; }
    if (E === "fissure") return { k: E, x: r5(entre(K, 110, 170)) };
    return { k: E, id: K.places.barreur, x: 90 };
  }
  function repondre(K, oui) {
    const e = K.evt; if (!e) return; const P = de(K, e.id), Q = de(K, e.id2), m = (p, d) => { if (p) p.moral = clamp(p.moral + d, 10, 100); }; K.evt = null;
    if (D().evenements[e.k]) return X().repondreEvenement(K, e, oui);
    if (e.k === "offre") { if (oui) { K.budget += e.x; retirer(K, e.id); const r = K.rivaux.find(x => x.id === e.r); r.force = Math.min(D().forceMax, r.force + 0.8); } else m(P, P && P.m < 65 ? -8 : 3); }
    else if (e.k === "blessure") { if (oui && K.budget >= e.x) K.budget -= e.x; else if (P) P.abs = 1; }
    else if (e.k === "invites") { if (oui) { K.budget += e.x; for (const p of K.gens) p.forme = clamp(p.forme - 8, 20, 100); } else for (const p of K.gens) m(p, 3); }
    else if (e.k === "jeune") { if (oui && K.budget >= e.x) { K.budget -= e.x; e.P.c = 3; e.P.ge = 1; e.P.nb = 0; K.gens.push(e.P); } }
    else if (e.k === "dispute") { if (oui && K.budget >= e.x) { K.budget -= e.x; m(P, 8); m(Q, 8); } else { m(P, -12); m(Q, -12); } }
    else if (e.k === "fissure") { if (oui && K.budget >= e.x) K.budget -= e.x; else for (const ph in K.prep) K.prep[ph] -= 4; }
    else if (e.k === "tele") { if (oui) { K.budget += e.x; m(P, 8); if (P) P.forme = clamp(P.forme - 10, 20, 100); } else m(P, -2); }
  }

  // ---------------------------------------------------------------- fin de saison
  function finSaison(K) {
    const L = classer(K.pts), rang = L.indexOf("moi") + 1, prime = D().primesSaison[rang - 1], ok = rang <= K.objectif, renom = K.renom;
    K.renom = clamp(K.renom + (rang === 1 ? 2 : ok ? 1 : rang >= 5 && K.saison > 1 ? -1 : 0), 0, 6); const duel = rang <= L.indexOf(K.duel); K.budget += prime + (ok ? D().primeObjectif : 0) + (duel ? 300 : 0); if (rang === 1) { K.palmares.saisons++; trophee(K, "titre"); if (X().capitaine(K)) trophee(K, "capitaine"); const h = K.hist[K.hist.length - 1]; if (h && h.rang === 1) trophee(K, "double"); }
    const vieux = []; for (const P of K.gens) { P.age++; P.c--; P.forme = 95; P.abs = 0; delete P.pret; if (P.age > 33) { P.p = Math.max(35, P.p - ent(K, 1, 4)); if (P.age > 35) P.t = Math.max(35, P.t - ent(K, 0, 2)); vieux.push(P.id); } P.pot = Math.max(P.pot, note(P)); }
    K.fin = { L, pts: Object.assign({}, K.pts), rang, prime, ok, objectif: K.objectif, bonus: ok ? D().primeObjectif : 0, duel, duelR: K.duel, renom: K.renom - renom, contrats: K.gens.filter(P => P.c <= 0).map(P => P.id) };
    K.hist.push({ s: K.saison, rang, pts: K.pts.moi }); K.phase = "saison"; X().gagnerXP(K, (rang === 1 ? D().manager.titre : 0) + (ok ? D().manager.objectif : 0));
  }
  // prolonger : nouveau salaire selon la note, prime d'un salaire ; sinon l'équipier s'en va à la reprise
  const nouveauSalaire = (P, K) => r5(Math.max(P.sal, salaire(note(P))) * (X().a(P, "fidele") ? 0.85 : 1) * (K && X().talent(K, "n4") ? 0.92 : 1));
  function prolonger(K, id) { const P = de(K, id); if (!P || P.c > 0) return "absent"; const s = nouveauSalaire(P, K), e = peutDepenser(K, s); if (e) return e; K.budget -= s; P.sal = s; P.c = 2; P.moral = clamp(P.moral + 6, 10, 100); return null; }
  function nouvelleSaison(K) {
    if (K.phase !== "saison") return; for (const P of K.gens.filter(P => P.c <= 0)) retirer(K, P.id);
    K.saison++; const moi = force(K); [...K.rivaux].sort((a, b) => b.force - a.force).forEach((r, i) => { r.force = clamp(r.force + entre(K, D().progresRivaux[0], D().progresRivaux[1]) * (r.force > 84 ? 0.5 : 1) * (r.force > moi + 2 ? 0.15 : 1) + Math.max(0, moi - r.force) * D().copie[i] * 0.9 * (K.diff === "facile" ? 0.6 : 1), 50, D().forceMax); });
    remplirMarche(K); K.fin = null; K.bilan = null;
    // jamais bloqué : des volontaires bon marché prennent les places vides
    for (const pl of D().places) if (!aBord(K, pl)) { const libre = K.gens.find(P => P.poste === famille(pl) && !D().places.some(q => K.places[q] === P.id)); if (libre) K.places[pl] = libre.id; }
    ouvrirSaison(K);
  }
  // place vide et personne pour la prendre : un volontaire du club pour le prochain Grand Prix
  function volontaire(K, place) { if (K.gens.length >= D().gensMax + 2) return null; const P = personne(K, famille(place), 50, 20); P.c = 1; P.sal = 20; P.ge = 1; P.nb = 0; K.gens.push(P); K.places[place] = P.id; return P; }

  // ---------------------------------------------------------------- manche en accéléré : cinq bouts de course, trois choix du manager
  function creerCourse(K) {
    const v = ventManche(K), seg = D().segments, choix = [0, rnd(K) < 0.5 ? 1 : 2, rnd(K) < 0.5 ? 3 : 4], ids = ["moi"].concat(K.rivaux.map(r => r.id)), deja = new Set();
    const C = { v, i: 0, s: {}, couches: 0, coup: null, h: [], choix: choix.map(i => tirer(i)) };
    function tirer(i) { let q; do q = ent(K, 0, D().situations.length - 1); while (D().situations[q].ph !== seg[i] || deja.has(q)); deja.add(q); return { i, q }; }
    if (X().talent(K, "t4")) C.choix.push(tirer([1, 2, 3, 4].find(i => !choix.includes(i)))); if (rnd(K) < X().risquePanne(K)) C.choix.push({ i: 3, panne: 1 });   // quatrième choix ; pièce usée qui lâche
    for (const id of ids) C.s[id] = 0; return C;
  }
  const situation = C => { const c = C.choix.find(x => x.i === C.i && !x.fait); return c ? c.panne ? D().panne : D().situations[c.q] : null; };
  const chance = (K, o) => { const pl = o.poste === "puis" ? ["puis1", "puis2"] : [o.poste], n = pl.reduce((a, p) => { const P = aBord(K, p); return a + (P ? effective(P, p) : 40); }, 0) / pl.length; return clamp(o.p + (n - 70) / 85 + (o.poste === "strat" ? lecture(K) : 0) + (X().talent(K, "t1") ? 0.03 : 0) + (X().talent(K, "t5") ? 0.03 : 0) + (o.p < 0.56 && pl.some(p => X().a(aBord(K, p), "tete")) ? 0.06 : 0), 0.08, 0.95); };
  const foisChute = (K, o) => { const P = aBord(K, o.poste === "puis" ? "puis1" : o.poste); return X().a(P, "sang") ? 0.5 : X().a(P, "tete") ? 1.3 : 1; };
  function decider(K, C, k) { const S = situation(C); if (!S) return null; const o = S.o[k], ok = rnd(K) < chance(K, o), c = C.choix.find(x => x.i === C.i && !x.fait); c.fait = true; let d = ok ? o.g : -o.l, chute = false; if (!ok && o.chute && rnd(K) < o.chute * (1.5 - D().notePiece[K.bateau.elec - 1] / 100) * 1.6 * rechFois(K, "chute") * (D().consignes[K.cons] || D().consignes.normal).chute * foisChute(K, o)) { chute = true; d -= 5; C.couches++; } if (!ok && !C.amorti && X().talent(K, "t3")) { C.amorti = 1; d /= 2; } C.s.moi += d; C.coup = { ok, chute, d, k }; return C.coup; }
  function avancer(K, C) {   // joue le bout de course en cours pour tout le monde
    const ph = D().segments[C.i]; for (const id in C.s) { const f = id === "moi" ? forcePhase(K, ph, C.v) : forceRival(K, id, ph); C.s[id] += (f - 70) * D().poidsForce + gauss(K) * D().hasard + (id === "moi" ? 0 : Math.max(0, f - D().coupsRivaux.seuil) * D().coupsRivaux.gain); }   // une grande écurie rivale réussit aussi ses coups
    C.i++; C.h.push(ordreDe(C)); C.fini = C.i >= D().segments.length; return C.h[C.h.length - 1];
  }
  const ordreDe = C => Object.keys(C.s).sort((a, b) => C.s[b] - C.s[a]);

  // ---------------------------------------------------------------- manche en 3D : vent du moment, vitesse et niveau des rivaux
  function direct(K) {
    const d = D().direct, v = ventManche(K), moi = force(K, v);
    return { v, rivaux: K.rivaux.map(r => { const f = forceRival(K, r.id); return { id: r.id, perf: clamp(d.perfBase + (f - moi) * d.perfPente + Math.log(rechFois(K, "derive")) * d.perfRecherche, d.perfMin, d.perfMax), niveau: clamp((f - 45) / 48, 0.3, 0.97) }; }) };
  }

  ILCA.carriere = { proches, trophee, mail, place, engager, renvoyer, etoilesStaff, noeud, ouvert, chercher, regler, prevision, ventManche, bonusReglage, placesEcole, promouvoir, debaucher, prixVedette, parler, preparerGP, creer, note, effective, salaire, prime, valeur, potentiel, famille, de, aBord, meteo, force, forcePhase, forceEquipage, forceBateau, forceRival, infoRival, nomDe, coulDe, choisirSponsor, signer, liberer, placer, meilleur, prixPiece, chantiersMax, ameliorer, prixBase, construire, travailler, equipageComplet, volontaire, partirGP, finale, finManche, totalGP, classementGP, classer, suite, repondre, nouveauSalaire, prolonger, nouvelleSaison, creerCourse, situation, chance, decider, avancer, ordreDe, direct, personne, prixSigner, remplirCalendrier, rechFois,
    outils: { rnd, entre, ent, un, gauss, clamp, r5, personne, peutDepenser, progresser, retirer, famille, nomLibre } };   // pour js/carriereplus.js
})(typeof window !== "undefined" ? window : globalThis);
