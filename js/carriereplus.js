// =====================================================================
// CARRIÈRE F50, LA SUITE : règles sans affichage, branchées dans js/carriere.js (les « crochets » X().…).
// Manager et talents, missions, caractères, capitaine, entente, plans d'entraînement, négociation, recruteur, usure, essais libres,
// partenaires, boutique, emprunts, record de vitesse, duels, relations. Réglages et textes : data/carriereplus.js.
// RÈGLE : tout champ nouveau de K a une valeur par défaut dans completer(). Une ancienne écurie ne perd jamais rien.
// Le serveur (serveur/ecuries.js) se sert de bonusPhase et noteBord sur des fiches incomplètes : un champ absent = aucun effet.
// =====================================================================
(function (g) {
  const ILCA = g.ILCA, A = ILCA.carriere, D = ILCA.carriereData, { rnd, entre, ent, un, gauss, clamp, r5, personne, peutDepenser, progresser, retirer, famille, nomLibre } = A.outils;
  const boni = (p, d) => { p.moral = clamp(p.moral + d, 10, 100); }, rival = (K, id) => K.rivaux.find(r => r.id === id), relation = (r, d) => { r.rel = clamp(r.rel + d, -100, 100); }, supporters = (K, d) => { K.fans = clamp(K.fans + d, 1, D.supporters.max); };

  // ---------------------------------------------------------------- anciennes écuries : on ajoute ce qui manque, on ne touche à rien d'autre
  function completer(K) {
    const neuf = !K.man, faits = (K.saison - 1) * 6 + (K.gp || 0), def = (o, k, v) => { if (o[k] === undefined) o[k] = v; };
    for (const b in D.base) def(K.base, b, 0); for (const s in D.staff) def(K.staff, s, null);
    if (neuf) { const p = D.manager.passe, x = faits * p.gpCouru + K.palmares.manches * p.manche + K.palmares.podiums * p.podium + K.palmares.gp * p.gp + K.palmares.saisons * p.titre; K.man = { xp: 0, niv: 1, pts: 0, tal: {} }; if (faits) gagnerXP(K, x); }
    def(K, "mis", {}); def(K, "cap", null); def(K, "usure", {}); for (const p in D.pieces) def(K.usure, p, 100); def(K, "entretien", true); def(K, "cons", "normal"); def(K, "ess", null); def(K, "cont", 0);
    def(K, "part", []); def(K, "partOff", []); def(K, "prixB", "normal"); def(K, "cpt", []); def(K, "miss", null); def(K, "nego", null); def(K, "epr", {}); def(K, "relF", {}); def(K, "espion", {}); def(K, "rec", { v: 0, lieu: "", s: 0, monde: D.vitesse.monde }); def(K, "spots", {}); def(K, "leg", []); def(K, "longue", D.grandsPrix); def(K, "serie", 0);
    def(K, "st", { gps: faits, travaux: 0, essais: 0, parfaits: 0, duels: 0, duelsP: 0, objectifs: 0, recrues: 0, partenaires: 0, missions: 0, chavirages: 0, gains: 0 });
    for (const P of K.gens) { def(P, "ge", neuf && faits ? Math.min(D.entente.max, Math.round(4 + faits * 0.4)) : 4); def(P, "nb", 0); }
    if (neuf && K.cal && K.phase !== "sponsor") preparer(K); if (neuf) remplirPartenaires(K);
    if (neuf && faits) { for (const r of K.gpRes) if (r.rang === 1) K.spots[r.lieu] = 1; A.mail(K, "dir", ["L'écurie passe la vitesse supérieure", "The team steps up a gear"], ["Rien ne change dans ton équipage ni dans la caisse. Tes saisons passées te donnent déjà le niveau " + K.man.niv + " de manager et " + K.man.pts + " points de talent à placer. Nouveaux : missions, capitaine, essais libres, partenaires, recruteur, record de vitesse, duels et quatre bâtiments.", "Nothing changes in your crew or your budget. Your past seasons already make you a level " + K.man.niv + " manager with " + K.man.pts + " talent points to spend. New: missions, captain, free practice, partners, scout, speed record, duels and four buildings."]); }
    return K;
  }

  // ---------------------------------------------------------------- manager
  const palier = n => D.manager.palier[0] + D.manager.palier[1] * (n - 1), talent = (K, id) => !!(K.man && K.man.tal[id]);
  function gagnerXP(K, x) { const M = K.man; M.xp += Math.round(x); while (M.niv < D.manager.niveauMax && M.xp >= palier(M.niv)) { M.xp -= palier(M.niv); M.niv++; M.pts++; M.neuf = 1; } if (M.niv >= 10) A.trophee(K, "niveau10"); }
  function prendreTalent(K, b, i) { const t = D.talents[b].l[i]; if (!t || K.man.tal[t.id]) return "absent"; if (i && !K.man.tal[D.talents[b].l[i - 1].id]) return "ferme"; if (!K.man.pts) return "talent"; K.man.pts--; K.man.tal[t.id] = K.saison; if (t.id === "m4") K.jours++; if (t.id === "t5" && K.ess) K.ess.n++; return null; }

  // ---------------------------------------------------------------- missions
  const somme = o => Object.values(o).reduce((a, x) => a + x, 0);
  function compteur(K, k) {
    switch (k) {
      case "manches": case "podiums": case "gp": case "saisons": return K.palmares[k];
      case "bateau": return somme(K.bateau); case "base": return somme(K.base); case "staff": return Object.values(K.staff).filter(Boolean).length; case "rech": return Object.keys(K.rech).length + K.cont;
      case "note": return Math.max(...K.gens.map(P => A.note(P))); case "fans": return Math.floor(K.fans); case "entente": return Math.round(entente(K) * 100); case "capitaine": return K.cap ? 1 : 0; case "record": return K.rec.v; case "spots": return Object.keys(K.spots).length;
      default: return K.st[k] || 0;
    }
  }
  const missions = K => D.missions.filter(m => !K.mis[m.id]).slice(0, 3).map(m => { const v = compteur(K, m.k); return { m, v: Math.min(v, m.n), ok: v >= m.n }; });
  function reclamer(K, id) { const q = missions(K).find(x => x.m.id === id); if (!q || !q.ok) return "absent"; K.mis[id] = K.saison; K.st.missions++; K.budget += q.m.x; K.pr += q.m.pr || 0; gagnerXP(K, q.m.xp); if (K.st.missions >= 15) A.trophee(K, "missions"); return null; }

  // ---------------------------------------------------------------- équipage : caractère, capitaine, entente
  const TR = Object.keys(D.traits), traitDe = P => D.traits[P.tr] ? P.tr : P.look == null ? null : TR[((P.look * 2654435761) >>> 0) % TR.length], a = (P, t) => !!P && traitDe(P) === t;
  const capitaine = K => { const P = K.cap && A.de(K, K.cap); return P && !P.abs && D.places.some(pl => K.places[pl] === P.id) ? P : null; };
  const bonusCapitaine = P => clamp((P.m - D.capitaine.note) * D.capitaine.pente + (a(P, "meneur") ? D.capitaine.meneur : 0), -0.5, D.capitaine.max);
  function nommer(K, id) { const P = A.de(K, id); if (!P || K.cap === id) return "absent"; const v = K.cap && A.de(K, K.cap); if (v) boni(v, -D.capitaine.changer); K.cap = id; boni(P, 6); return null; }
  function entente(K) { let s = 0, n = 0; for (const pl of D.places) { const P = A.aBord(K, pl); if (P) { s += Math.min(P.ge == null ? 4 : P.ge, D.entente.max); } n++; } return s / n / D.entente.max; }
  // points ajoutés à la note de l'équipier P, à la place pl, dans ce bout de course et ce vent
  function noteBord(K, P, ph, vent) { const T = D.traits[traitDe(P)]; if (!T) return 0; let x = (T.phase && T.phase[ph]) || 0; if (vent != null && T.vent) x += T.vent[A.meteo(vent)] || 0; if (T.finale && K.manches && K.phase === "gp" && K.manches.length === D.manches - 1) x += T.finale; return x; }
  // force ajoutée à toute l'écurie dans ce bout de course
  function bonusPhase(K, ph) {
    const c = capitaine(K); let x = c ? bonusCapitaine(c) : 0; x += (entente(K) - D.entente.neutre) * D.entente.force; if (K.cont) x += Math.min(K.cont, D.continu.max) * D.continu.gain;
    if (K.ess) x += bonusEssais(K, ph); if (K.phase === "gp" && D.consignes[K.cons]) x += D.consignes[K.cons].f; return x;
  }
  const perteUsure = (K, p) => K.usure ? (100 - K.usure[p]) * D.usure.effet : 0;

  // ---------------------------------------------------------------- entraînement : plan de chacun, deuxième poste, prêt
  function planifier(K, id, plan) { const P = A.de(K, id); if (!P) return "absent"; if (plan === "auto") delete P.plan; else P.plan = plan; return null; }
  // points à placer après un progrès : renvoie true si le plan s'en occupe
  function placerPoint(K, P) { if (!P.plan) return false; if (P.plan.startsWith("poste:")) { const f = P.plan.slice(6), S = D.secondPoste; if (!D.postes[f] || f === P.poste) return false; P.av = P.av || {}; if ((P.av[f] || 0) >= S.max || rnd(K) > 0.7) return false; P.av[f] = Math.min(S.max, (P.av[f] || 0) + S.pas); return true; } if (rnd(K) < 0.75 && P[P.plan] < 98 && A.note(P) < P.pot) { P[P.plan]++; return true; } return false; }
  function foisProgres(K, P) { let x = 1; if (a(P, "bosseur")) x *= 1.3; if (talent(K, "m2")) x *= 1.12; if (P.age < 24 && K.gens.some(Q => Q !== P && a(Q, "mentor"))) x *= 1.15; return x * A.rechFois(K, "xp"); }
  function preter(K, id) { const P = A.de(K, id); if (!P) return "absent"; if (P.age > D.pret.age) return "age"; if (P.abs) return "absent"; if (D.places.some(pl => K.places[pl] === id)) return "bord"; P.pret = P.abs = D.pret.gps; return null; }
  const salaireDu = P => P.pret ? 0 : P.sal;

  // ---------------------------------------------------------------- négociation d'un contrat (marché ou prolongation)
  function demande(K, P, marche) { const S = Math.max(A.salaire(A.note(P)), marche ? 0 : P.sal * 0.9); let x = 1 + (P.moral < 50 ? 0.1 : 0) - (marche ? 0 : (P.moral - 60) * 0.002) - K.renom * 0.01; if (a(P, "fidele") && !marche) x -= 0.15; if (talent(K, "n4")) x -= 0.08; return { sal: Math.max(20, r5(S * x)), c: P.age < 24 ? 2 : P.age > 31 ? 3 : 2 + (P.id % 2) }; }
  function ouvrirNego(K, id, marche) { const P = marche ? K.marche.find(x => x.id === id) : A.de(K, id); if (!P) return "absent"; const m = K.saison * 100 + K.gp; if (P.nb === m) return "nego"; if (marche && K.gens.length >= D.gensMax) return "plein"; K.nego = { id, marche: !!marche, tours: D.nego.tours, d: demande(K, P, marche), marge: +entre(K, D.nego.marge[0], D.nego.marge[1]).toFixed(3), dit: null }; return null; }
  const primeNego = (K, P, N, sal, c) => N.marche ? A.prixSigner(K, P) : r5(sal * D.nego.primeProlonger * c * 0.5);
  // offre : { sal, c, titulaire } ; renvoie "oui", "non" (le joueur s'en va ou se ferme), "encore", ou une raison
  function proposer(K, o) {
    const N = K.nego, P = N && (N.marche ? K.marche.find(x => x.id === N.id) : A.de(K, N.id)); if (!P) { K.nego = null; return "absent"; } const x = primeNego(K, P, N, o.sal, o.c), e = peutDepenser(K, x); if (e) return e;
    const s = (o.sal / N.d.sal - 1) * 1.6, d = -0.05 * Math.abs(o.c - N.d.c), t = o.titulaire ? D.nego.titulaire : 0;
    if (s + d + t >= N.marge) { K.budget -= x; P.sal = o.sal; P.c = o.c; P.prom = o.titulaire ? 0 : undefined; if (N.marche) { K.marche.splice(K.marche.indexOf(P), 1); embaucher(K, P); } else boni(P, 6); K.nego = null; return "oui"; }
    N.tours--; N.dit = s < -0.08 ? "salaire" : d < -0.04 ? "duree" : "presque"; if (N.tours > 0) return "encore"; P.nb = K.saison * 100 + K.gp; if (N.marche) K.marche.splice(K.marche.indexOf(P), 1); else boni(P, -8); K.nego = null; return "non";
  }
  function embaucher(K, P) { P.ge = 1; P.nb = 0; if (P.rep) { K.st.recrues++; delete P.rep; } K.gens.push(P); const vide = D.places.find(pl => !A.aBord(K, pl) && famille(pl) === P.poste); if (vide) K.places[vide] = P.id; }

  // ---------------------------------------------------------------- recruteur
  function envoyerRecruteur(K, poste, age) { if (!K.staff.scout) return "recruteur"; if (K.miss) return "enmission"; const e = peutDepenser(K, D.recruteur.prix); if (e) return e; K.budget -= D.recruteur.prix; K.miss = { poste, age, r: K.staff.scout.e >= 4 ? D.recruteur.duree[1] : D.recruteur.duree[0] }; return null; }
  function retourRecruteur(K) {
    if (!K.miss || --K.miss.r > 0) return; const e = Math.max(1, A.etoilesStaff(K, "scout")), n = 2 + (e >= 3 ? 1 : 0), J = K.miss.age === "jeune", cible = 60 + 2.2 * K.renom + 1.5 * (K.saison - 1) + D.recruteur.base + e * D.recruteur.force, L = [];
    for (let i = 0; i < n; i++) { const P = personne(K, K.miss.poste, clamp(cible + (J ? -9 : 1) + gauss(K) * 3, 50, 93), J ? ent(K, 18, 21) : ent(K, 24, 32)); if (J) P.pot = clamp(ent(K, 80, 88) + e * 2, A.note(P), 97); P.sal = A.salaire(A.note(P)); P.rep = 2; K.marche.push(P); L.push(P.pre + " " + P.nom); }
    K.miss = null; A.mail(K, "scout", ["Rapport du recruteur", "Scout report"], ["J'ai trouvé " + L.join(", ") + ". Ils t'attendent au marché pendant deux Grands Prix.", "I found " + L.join(", ") + ". They're on the market for you for two Grands Prix."]);
  }

  // ---------------------------------------------------------------- bateau : révision, développement continu, essais libres
  const tarifUsure = (K, p) => D.usure.tarif[0] + D.usure.tarif[1] * K.bateau[p], prixRevision = (K, p) => Math.max(0, r5((100 - K.usure[p]) * tarifUsure(K, p)));
  function reviser(K, p) { if (K.usure[p] >= 99.5) return "max"; const x = prixRevision(K, p), e = peutDepenser(K, x); if (e) return e; K.budget -= x; K.usure[p] = 100; return null; }
  function user(K, vent) { const C = D.consignes[K.cons] || D.consignes.normal, f = C.usure * (vent > 18 ? D.usure.brise : 1) * (1 - 0.06 * K.base.atelier) * A.rechFois(K, "usure"); for (const p in D.pieces) K.usure[p] = clamp(Math.round(K.usure[p] - entre(K, D.usure.base[0], D.usure.base[1]) * f - D.usure.chavirage * K.couches), 0, 100); }
  function risquePanne(K) { return K.usure ? Math.max(0, (D.usure.panne - Math.min(...Object.values(K.usure))) / 90) : 0; }
  const prixContinu = K => D.continu.pr[0] + D.continu.pr[1] * K.cont;
  function developper(K) { if (Object.keys(K.rech).length < D.continu.ouvre) return "ferme"; if (K.cont >= D.continu.max) return "max"; if (K.pr < prixContinu(K)) return "points"; K.pr -= prixContinu(K); K.cont++; return null; }

  const REG = Object.keys(D.essais.reglages);
  function preparer(K) {   // avant chaque Grand Prix (appelé par preparerGP)
    K.ess = { id: REG.map(() => ent(K, 0, D.essais.crans)), val: REG.map(() => D.essais.crans / 2), n: D.essais.essais + (talent(K, "t5") ? 1 : 0) + (K.base.souff >= 3 ? 1 : 0), fb: null, h: 0 }; K.epr = {}; K.relF = {}; K.espion = {};
    for (const r of K.rivaux) if (r.rel <= -40 && K.saison > 1 && rnd(K) < 0.35) { r.prep = (r.prep || 0) + 1; A.mail(K, r.id, ["On t'attend", "We're waiting for you"], ["Toute mon équipe a étudié ton bateau cette semaine. Bon courage.", "My whole team studied your boat this week. Good luck."]); }
  }
  const justesse = (K, i) => clamp(1 - Math.abs(K.ess.val[i] - K.ess.id[i]) / D.essais.large, 0, 1);
  function bonusEssais(K, ph) { let s = 0, n = 0; REG.forEach((r, i) => { if (D.essais.reglages[r].ph === ph) { s += justesse(K, i); n++; } }); return n ? D.essais.bonus * s / n : 0; }
  const qualiteEssais = K => REG.reduce((s, r, i) => s + justesse(K, i), 0) / REG.length;
  // un essai sur l'eau : pour chaque réglage, -2 beaucoup trop bas, -1 un peu bas, 0 parfait, 1 un peu haut, 2 beaucoup trop haut
  function essayer(K) { const E = K.ess; if (!E || E.n <= 0 || (K.manches && K.manches.length)) return "essais"; E.n--; if (!E.h) K.st.essais++; E.h++; E.fb = E.val.map((v, i) => { const d = v - E.id[i]; return d === 0 ? 0 : Math.sign(d) * (Math.abs(d) <= 2 ? 1 : 2); }); if (E.fb.every(x => !x)) { if (!E.parfait) K.st.parfaits++; E.parfait = 1; A.trophee(K, "parfait"); } return null; }
  function reglerEssai(K, i, v) { if (K.ess && !(K.manches && K.manches.length)) { K.ess.val[i] = clamp(v, 0, D.essais.crans); if (K.ess.fb) K.ess.fb[i] = null; } }
  // confier les réglages à l'ingénieur : d'autant plus juste qu'il a d'étoiles, mais jamais parfait partout
  function confierEssais(K) { const E = K.ess; if (!E || !E.n || (K.manches && K.manches.length)) return "essais"; const e = A.etoilesStaff(K, "inge"); E.val = E.id.map(x => clamp(x + (rnd(K) < 0.5 ? -1 : 1) * Math.round(entre(K, 0.6, 3.4 - e * 0.45)), 0, D.essais.crans)); E.n = 0; E.fb = null; E.auto = 1; return null; }

  // ---------------------------------------------------------------- argent : partenaires, boutique, emprunts, comptes
  const ouvertEmpl = (K, s) => { const E = D.emplacements[s]; return K.renom >= E.renom || K.fans >= E.fans; };
  function remplirPartenaires(K) {
    const Q = D.partenaires; K.partOff = []; for (const s in D.emplacements) if (ouvertEmpl(K, s) && !K.part.some(p => p.s === s)) for (let i = 0; i < 2; i++) { const libre = Q.noms.map((x, j) => j).filter(j => !K.part.some(p => p.nom === j) && !K.partOff.some(p => p.nom === j)), k = un(K, Object.keys(Q.objectifs)), o = Q.objectifs[k], dur = ent(K, Q.duree[0], Q.duree[1]), fixe = r5(entre(K, Q.fixe[0], Q.fixe[1]) * (1 + Q.parRenom * K.renom) * (i ? 0.8 : 1)); let n = ent(K, o.n[0], o.n[1]); if (k !== "fans") n = Math.min(n, dur - 1); K.partOff.push({ i: ++K.n, s, nom: un(K, libre), fixe, dur, k, n, bonus: r5(fixe * entre(K, Q.bonus[0], Q.bonus[1]) * (i ? 1.8 : 1)) }); }
  }
  const foisPartenaire = K => (1 + D.effetsBase.quai * K.base.quai) * (talent(K, "n2") ? 1.06 : 1);
  function signerPartenaire(K, i) { const o = K.partOff.find(x => x.i === i); if (!o) return "absent"; if (K.part.some(p => p.s === o.s)) return "pris"; K.part.push(Object.assign({ r: o.dur, f: 0 }, o)); K.partOff = K.partOff.filter(x => x.s !== o.s); K.st.partenaires++; if (K.part.length >= 3) A.trophee(K, "partenaires"); return null; }
  function emprunter(K, x) { if (K.dette > 0) return "dette"; K.budget += x; K.dette = Math.round(x * D.emprunts.interet); return null; }
  // lignes de comptes en plus à la fin d'un Grand Prix
  function comptes(K, c, rang, fansPlus) {
    c.boutique = r5(c.boutique * (1 + D.effetsBase.boutique * K.base.boutique) * D.boutique[K.prixB].x); c.partenaires = 0; c.objectifs = 0; if (talent(K, "n5")) c.actionnaires = 60;
    const M = K.manches.filter(m => m.ordre[0] === "moi").length, v = { podiums: rang <= 3 ? 1 : 0, manches: M, top4: rang <= 4 ? 1 : 0, propre: K.couches ? 0 : 1, fans: Math.max(0, fansPlus) };
    for (const p of K.part) { c.partenaires += r5(p.fixe * foisPartenaire(K)); if (p.f < p.n) { p.f = +(p.f + v[p.k]).toFixed(1); if (p.f >= p.n) { c.objectifs += p.bonus; K.st.objectifs++; A.mail(K, "com", ["Objectif rempli", "Objective met"], [D.partenaires.noms[p.nom] + " est ravi et verse " + p.bonus + " k€ de bonus.", D.partenaires.noms[p.nom] + " are delighted and pay a €" + p.bonus + "k bonus."]); } } p.r--; }
    for (const p of K.part.filter(p => p.r <= 0)) A.mail(K, "com", ["Fin de contrat", "Contract over"], [D.partenaires.noms[p.nom] + (p.f >= p.n ? " serait heureux de recommencer." : " s'en va, l'objectif n'a pas été tenu.") + " L'emplacement est libre.", D.partenaires.noms[p.nom] + (p.f >= p.n ? " would gladly do it again." : " leave, the objective was missed.") + " The slot is free."]); K.part = K.part.filter(p => p.r > 0);
    user(K, K.cal[K.gp].force); if (K.entretien) { let x = 0; for (const p in D.pieces) x += prixRevision(K, p) * D.usure.auto; c.entretien = -r5(x); for (const p in D.pieces) K.usure[p] = 100; }
  }
  // après le Grand Prix : expérience, entente, promesses, recruteur, archives. b = K.bilan
  function apresGP(K, rang, b) {
    const g = K.cal[K.gp], M = D.manager, gagnees = K.manches.filter(m => m.ordre[0] === "moi").length, n0 = K.man.niv; gagnerXP(K, M.gp[rang - 1] + M.manche * gagnees + (b.defi ? M.defi : 0)); b.xp = M.gp[rang - 1] + M.manche * gagnees + (b.defi ? M.defi : 0); b.niv = K.man.niv > n0 ? K.man.niv : 0;
    K.st.gps++; K.st.chavirages += K.couches; K.st.gains += Math.max(0, b.c.prime); if (K.st.gps >= 50) A.trophee(K, "marathon"); K.serie = rang === 1 ? K.serie + 1 : 0; if (K.serie >= 3) A.trophee(K, "invincible"); if (rang === 1) { K.spots[g.lieu] = 1; if (Object.keys(K.spots).length >= 6) A.trophee(K, "voyageur"); }
    const pas = (talent(K, "m5") ? 2 : 1) * A.rechFois(K, "entente");
    for (const P of K.gens) { const bord = D.places.some(pl => K.places[pl] === P.id); if (bord) { P.ge = Math.min(D.entente.max, (P.ge || 0) + pas); P.gt = (P.gt || 0) + 1; if (a(P, "vedette")) supporters(K, 1.2); } else P.ge = Math.max(0, (P.ge || 0) - 0.5); if (P.pret) { progresser(K, P, D.pret.progres); if (!P.abs) { delete P.pret; A.mail(K, "ecole", ["Retour de prêt", "Back from loan"], [P.pre + " " + P.nom + " revient, noté " + A.note(P) + ".", P.pre + " " + P.nom + " is back, rated " + A.note(P) + "."]); } } else if (P.prom != null && !P.abs) { if (bord) P.prom = 0; else if (++P.prom >= 2) { boni(P, -10); A.mail(K, "dir", ["Promesse oubliée", "Broken promise"], [P.pre + " " + P.nom + " devait être titulaire et le fait savoir à tout le monde.", P.pre + " " + P.nom + " was promised a starting place and is telling everyone."]); } } }
    if (entente(K) >= 0.999) A.trophee(K, "entente"); supporters(K, D.boutique[K.prixB].fans);
    K.cpt.push({ s: K.saison, l: g.lieu, r: rang, t: b.c.total, b: K.budget }); if (K.cpt.length > 40) K.cpt.shift(); retourRecruteur(K); remplirPartenaires(K);
  }
  // un équipier s'en va : s'il a assez couru pour l'écurie, il entre au tableau des légendes
  function depart(K, P) { if (K.cap === P.id) K.cap = null; if ((P.gt || 0) >= D.legendes) { K.leg.push({ nom: P.pre + " " + P.nom, nat: P.nat, poste: P.poste, note: A.note(P), gt: P.gt, s: K.saison, look: P.look, pre: P.pre, age: P.age }); if (K.leg.length > 20) K.leg.shift(); A.trophee(K, "legende"); } }

  // ---------------------------------------------------------------- épreuves : une journée chacune, une fois par Grand Prix
  function commencer(K, k) { const E = D.epreuves[k]; if (!E) return "absent"; if (K.epr[k]) return "deja"; if (K.jours <= 0) return "jours"; if (k !== "gala" && !A.equipageComplet(K)) return "equipage"; const e = peutDepenser(K, E.prix); if (e) return e; K.budget -= E.prix; K.jours--; K.epr[k] = 1; for (const P of K.gens) if (!P.pret) P.forme = clamp(P.forme + E.forme, 20, 100); if (k === "gala") { supporters(K, E.fans * (1 + D.effetsBase.media * K.base.media)); for (const r of K.rivaux) relation(r, E.rel); } if (k === "record") K.epr.run = { n: 3, l: [] }; return null; }
  function risqueRun(K, q) { return clamp(D.vitesse.runs[q].chute * (1.7 - D.notePiece[K.bateau.elec - 1] / 100) * A.rechFois(K, "chute"), 0.01, 0.9); }
  function passer(K, q) {
    const R = K.epr.run, V = D.vitesse, T = V.runs[q]; if (!R || R.n <= 0 || !T) return null; R.n--; const chute = rnd(K) < risqueRun(K, q), v = chute ? 0 : +(V.base + (A.forcePhase(K, "portant", 19) - 50) * V.pente + T.v + gauss(K) * 0.9).toFixed(1), s = { q, v, chute }; R.l.push(s);
    if (chute) { K.usure.foils = clamp(K.usure.foils - 9, 0, 100); K.usure.aile = clamp(K.usure.aile - 6, 0, 100); }
    if (v > K.rec.v) { K.rec.v = v; K.rec.lieu = K.cal[Math.min(K.gp, K.cal.length - 1)].lieu; K.rec.s = K.saison; s.perso = 1; K.budget += V.prime; supporters(K, 1); gagnerXP(K, 8); if (v >= 50) A.trophee(K, "record"); if (v > K.rec.monde) { K.rec.monde = v; if (!K.rec.moi) { K.budget += V.primeMonde; supporters(K, 15); } K.rec.moi = 1; s.monde = 1; A.trophee(K, "monde"); } }
    return s;
  }
  function lancerDuel(K, rid, mise) { const r = rival(K, rid); if (!r || !D.duels.mises.includes(mise)) return "absent"; const e = peutDepenser(K, mise); if (e) return e; const q = commencer(K, "duel"); if (q) return q; K.epr.d = { r: rid, mise, moi: 0, lui: 0, l: [] }; return null; }
  // un échange : mon coup contre le sien (selon ses habitudes), l'écart de force compte aussi
  function echanger(K, coup) {
    const X = K.epr.d, U = D.duels; if (!X || X.fini || !U.coups[coup]) return null; const r = rival(K, X.r), H = U.habitudes[A.infoRival(X.r).c], t = rnd(K), lui = t < H[0] ? "attaque" : t < H[0] + H[1] ? "controle" : "marque", sens = coup === lui ? 0 : U.bat[coup] === lui ? 1 : -1, p = clamp(0.5 + sens * U.avantage + (A.force(K) - r.force) / 110, 0.07, 0.93), ok = rnd(K) < p; X[ok ? "moi" : "lui"]++; X.l.push({ coup, lui, ok, sens });
    if (X.moi >= 2 || X.lui >= 2) { X.fini = X.moi >= 2 ? 1 : -1; K.budget += X.fini * X.mise; if (X.fini > 0) { K.st.duels++; supporters(K, 3); gagnerXP(K, 14); if (K.st.duels >= 5) A.trophee(K, "duel"); } else K.st.duelsP++; relation(r, X.fini > 0 ? -4 : 5); } return X.l[X.l.length - 1];
  }

  // ---------------------------------------------------------------- relations avec les rivaux : une action par écurie et par Grand Prix
  function traiter(K, rid, k) {
    const r = rival(K, rid), T = D.relations[k]; if (!r || !T) return "absent"; if (K.relF[rid]) return "deja"; if (T.min != null && r.rel < T.min) return "froid"; if (k === "commun" && K.jours <= 0) return "jours"; const e = peutDepenser(K, T.prix); if (e) return e; K.budget -= T.prix; K.relF[rid] = k;
    if (k === "observer") { K.espion[rid] = 1; r.prep = (r.prep || 0) - 1; if (rnd(K) < 0.25 * (r.rel < 0 ? 1.4 : 1)) { relation(r, -10); return "vu"; } } else { relation(r, T.rel); if (k === "commun") { K.jours--; const ph = Object.keys(K.prep).sort((x, y) => A.forcePhase(K, x) - A.forcePhase(K, y))[0]; K.prep[ph] += T.bonus; for (const P of K.gens) if (!P.pret) P.forme = clamp(P.forme - 3, 20, 100); } } return null;
  }

  // ---------------------------------------------------------------- événements écrits dans data/carriereplus.js
  function tirerEvenement(K) { const L = Object.keys(D.evenements).filter(k => k !== K.dernierEvt), k = un(K, L), E = D.evenements[k], bord = D.places.map(pl => A.aBord(K, pl)).filter(P => P && !P.abs); if (!bord.length) return null; K.dernierEvt = k; return { k, id: un(K, bord).id, r: un(K, K.rivaux).id, x: E.x ? r5(entre(K, E.x[0], E.x[1])) : 0 }; }
  function repondreEvenement(K, e, oui) {
    const E = D.evenements[e.k]; if (E.paie && oui && K.budget < e.x) oui = false; const f = E[oui ? "a" : "b"].e, P = A.de(K, e.id), r = rival(K, e.r);
    if (f.x) K.budget += f.x * e.x; if (f.fans) supporters(K, f.fans); if (f.pr) K.pr += f.pr; if (f.moral) for (const q of K.gens) boni(q, f.moral); if (f.forme) for (const q of K.gens) q.forme = clamp(q.forme + f.forme, 20, 100); if (f.usure) for (const p in K.usure) K.usure[p] = clamp(K.usure[p] + f.usure, 0, 100);
    if (P) { if (f.mP) boni(P, f.mP); if (f.formeP) P.forme = clamp(P.forme + f.formeP, 20, 100); if (f.xp) progresser(K, P, f.xp); } if (r) { if (f.rel) relation(r, f.rel); if (f.prepR) r.prep = (r.prep || 0) + f.prepR; } if (f.jours) K.jours = Math.max(0, K.jours + f.jours); if (f.prep) for (const ph in K.prep) K.prep[ph] += f.prep;
  }
  // nombre de Grands Prix de la saison : à choisir avec le sponsor
  function choisirCalendrier(K, n) { if (K.phase !== "sponsor" || !D.calendriers[n]) return "absent"; K.longue = +n; A.remplirCalendrier(K); preparer(K); return null; }

  Object.assign(A, { completer, palier, talent, gagnerXP, prendreTalent, missions, reclamer, compteur, traitDe, capitaine, bonusCapitaine, nommer, entente, noteBord, bonusPhase, planifier, preter, demande, ouvrirNego, primeNego, proposer, embaucher, envoyerRecruteur, prixRevision, reviser, risquePanne, prixContinu, developper, essayer, reglerEssai, confierEssais, qualiteEssais, justesse, ouvertEmpl, signerPartenaire, foisPartenaire, emprunter, commencer, risqueRun, passer, lancerDuel, echanger, traiter, choisirCalendrier });
  ILCA.carrierePlus = { completer, talent, gagnerXP, capitaine, noteBord, bonusPhase, perteUsure, placerPoint, foisProgres, salaireDu, preparer, comptes, apresGP, depart, a, tirerEvenement, repondreEvenement, risquePanne, embaucher, foisPartenaire, REG };
})(typeof window !== "undefined" ? window : globalThis);
