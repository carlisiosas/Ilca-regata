// =====================================================================
// ÉQUIPE TECHNIQUE — la journée du F50 à l'écran : lancement, commandes (joystick, gaz, action, radio), corde, ponton,
// indications, bilan et choix du RIB. Les calculs sont dans js/equipe.js, les réglages dans data/equipe.js.
// js/jeu.js appelle demarrer / pas / voile / image / hud ; la partie est J.eq.
// =====================================================================
(function () {
  const ILCA = window.ILCA, T3 = window.THREE, ST = ILCA.stock, S = ILCA.sim, R = ILCA.rendu, EQ = ILCA.equipe, D = ILCA.equipeData;
  const $ = id => document.getElementById(id), en = () => ST.profil.langue === "en", L2 = (fr, an) => en() ? an : fr, nom = L => L[en() ? 1 : 0];
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), KN = S.KN, tactileEcran = !!(window.matchMedia && matchMedia("(pointer: coarse)").matches);
  const ETOILE = '<svg class="etoile" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.8 5.9 6.4.9-4.7 4.5 1.2 6.4L12 17.4l-5.7 3.1 1.2-6.4L2.8 9.6l6.4-.9z"/></svg>';
  const etoiles = n => '<span class="etoiles" role="img" aria-label="' + n + ' / 3">' + [1, 2, 3].map(i => '<i class="' + (i <= n ? "on" : "") + '">' + ETOILE + "</i>").join("") + "</span>";
  const AV = a => ({ x: Math.sin(a), z: -Math.cos(a) });
  const chrono = t => { const m = Math.floor(t / 60), s = t - m * 60; return m + ":" + (s < 10 ? "0" : "") + s.toFixed(1); };
  let gaz = 0, joy = null, action = false, appuiNeuf = false, scene = null, decor = null;

  // RIB choisi : un des trois prêts, ou le zod du Brand Gazeau
  const listeRibs = () => Object.keys(D.ribs).concat("moi");
  function ribChoisi(k) {
    k = k || ST.equipe.rib; const r = D.ribs[k]; if (r) return { k, nom: nom(r.nom), sous: nom(r.sous), zod: r.zod, charges: r.charges };
    return { k: "moi", nom: "Brand Gazeau", sous: L2("Ton zod du garage", "Your RIB from the garage"), zod: ILCA.semirigide.normaliserZod(ST.zod), charges: [] };
  }

  // ---------------------------------------------------------------- début de partie (appelé par construire)
  // o = { x, z, cap, estEau } : position de base (près du comité)
  function demarrer(j, o) {
    const rib = ribChoisi(j.cfg.rib), e = j.flotte.find(x => !x.joueur), s = e.s, id = D.chapitres[j.cfg.epreuve] ? j.cfg.epreuve : "journee", C = j.C;
    const M = C ? { x: (C.mk.C.x + C.mk.V.x) / 2, z: (C.mk.C.z + C.mk.V.z) / 2 } : { x: o.x, z: o.z }, u = C ? C.u : AV(o.cap);
    const P = placerPort(j, M, o.estEau), f = AV(P.cap), E = EQ.creerJournee(id, { port: P, largage: P.largage, ligne: { x: M.x - u.x * 130, z: M.z - u.z * 130 }, rnd: j.rnd });
    // place du F50 et du RIB selon le chapitre
    const poser = (x, z, cap) => { s.x = x; s.z = z; s.cap = cap; s.v = 0; s.vx = s.vz = 0; s.omega = 0; s.lat = 0; };
    let r = { x: o.x, z: o.z, cap: o.cap }; const e0 = E.etape;
    if (e0 === "prendre") { poser(P.x, P.z, P.cap); r = { x: P.x + f.x * 34 - f.z * 12, z: P.z + f.z * 34 + f.x * 12, cap: P.cap + Math.PI + 0.35 }; }
    else if (e0 === "reprendre") { poser(P.largage.x, P.largage.z, P.cap + Math.PI); r = { x: s.x + f.x * 26 - f.z * 16, z: s.z + f.z * 26 + f.x * 16, cap: P.cap + Math.PI }; }
    else if (e0 === "redresser") { const q = { x: E.ligne.x, z: E.ligne.z }, w = j.vent.a(q.x, q.z); poser(q.x, q.z, (w.dir + 70) * Math.PI / 180); EQ.coucher(E, s, j.rnd() < 0.5 ? 1 : -1, "depart"); s.phi = 1.571; s.phid = 0; E.tombe = false; E.evts.length = 0; const m = EQ.coteAile(s); r = { x: q.x + m.x * 55 - u.x * 60, z: q.z + m.z * 55 - u.z * 60, cap: 0 }; r.cap = Math.atan2(q.x - r.x, -(q.z - r.z)); }
    if (!o.estEau(r.x, r.z)) { r.x = o.x; r.z = o.z; }
    const Z = EQ.creerRib({ x: r.x, z: r.z, cap: r.cap, zod: rib.zod, charges: rib.charges });
    j.semi = { Z, V: R.ajouterSemi({ zod: ILCA.semirigide.normaliserZod(rib.zod), sansJury: true }) };
    e.f50 = true; j.eq = { E, W: EQ.creerSillage(), rib, f50: e, laboure: 0, gel: E.etape !== "course" };
    const Ca = j.cfg.carriere; if (Ca) { E.derive = Ca.derive; E.carriere = true; rythme = "normal"; E.rythme = ILCA.carriereData.direct.rythme.normal; }   // carrière : l'équipage tient plus ou moins bien le vol
    j.heureEq = Ca ? j.cfg.heure : D.chapitres[id].heure; if (C && j.eq.gel) C.t = -90;
    gaz = 0; joy = null; action = appuiNeuf = false; placerGaz(); viderScene();
    decor = creerPonton(E.ponton); const g = { x: P.x + f.x * 95, z: P.z + f.z * 95 };   // le chenal : en sortant, rouge à droite et verte à gauche
    scene = creerPortes([{ b: { x: g.x - f.z * 17, z: g.z + f.x * 17 }, t: { x: g.x + f.z * 17, z: g.z - f.x * 17 } }]);
    if (!j.eq.gel) lancerCourse(j);
    annoncer(E.etape, j); $("eqRes").hidden = true; if (R.recadrer) R.recadrer();
  }
  // le port : un ponton près de la côte, à un petit kilomètre du parcours (ni collé, ni trop loin), avec de l'eau libre devant
  function placerPort(j, M, estEau) {
    const V = ILCA.vent, H = j.vent.R, d = (x, z) => V.distCote(H, x, z); let best = null, bs = 1e9;
    const degage = (x, z, n) => { for (const k of [60, 120, 190, 260]) if (!estEau(x + n.x * k, z + n.z * k) || d(x + n.x * k, z + n.z * k) < 110) return false; const L = { x: x + n.x * 250, z: z + n.z * 250 }; for (let k = 1; k < 24; k++) if (!estEau(L.x + (M.x - L.x) * k / 24, L.z + (M.z - L.z) * k / 24)) return false; return true; };
    if (H) for (let r = 500; r <= 1900; r += 50) for (let a = 0; a < 360; a += 6) {
      const f = AV(a * Math.PI / 180), x = M.x + f.x * r, z = M.z + f.z * r; if (!estEau(x, z)) continue; const c = d(x, z); if (c < 95 || c > 150) continue;
      const e = 40, gx = d(x + e, z) - d(x - e, z), gz = d(x, z + e) - d(x, z - e), l = Math.hypot(gx, gz) || 1, n = { x: gx / l, z: gz / l }, sc = Math.abs(r - 950) + Math.abs(c - 115);
      if (sc < bs && degage(x, z, n)) { bs = sc; best = { x, z, cap: Math.atan2(n.x, -n.z), n }; }
    }
    if (!best) {   // côte trop loin : une barge d'assistance mouillée au large, sous le vent du parcours si possible
      const w = j.C ? j.C.u : { x: 0, z: -1 }, a0 = Math.atan2(-w.x, w.z);
      for (let k = 0; k < 24 && !best; k++) { const a = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 12, f = AV(a), x = M.x + f.x * 800, z = M.z + f.z * 800, n = { x: -f.x, z: -f.z }; if (estEau(x, z) && (degage(x, z, n) || k === 23)) best = { x, z, cap: Math.atan2(n.x, -n.z), n, repli: true }; }
      if (!best) best = { x: M.x - w.x * 800, z: M.z - w.z * 800, cap: Math.atan2(w.x, -w.z), n: w, repli: true };
    }
    best.largage = { x: best.x + best.n.x * 250, z: best.z + best.n.z * 250 }; return best;
  }
  function lancerCourse(j) {
    const C = j.C; j.eq.gel = false; if (!C) return; const d = j.vent.base().dir;
    if (Math.abs(S.wrap180(d - C.axeVent)) > 12) { C.ap = true; C.tAP = C.t; C.nouvelAxe = d; ILCA.course.maj(C, 0, j.vent.base()); C.evts.length = 0; }   // le vent a tourné depuis ce matin : le comité a remouillé
    C.ap = false; C.etat = "procedure"; C.t = -28; C.pavillonDepart = "P"; C.o.limite = 300; for (const e of j.flotte) if (e.P && e.P.statut !== "jury") e.P.capPrec = null;
  }

  // pas de rappel ni de disqualification au départ : ici on regarde le vol, pas le chrono de la ligne
  function avantCourse(j) { const C = j.C; if (C.etat === "procedure" && C.t > -2) for (const P of C.flotte) P.auDessus = P.iFaute = P.ufd = P.bfd = false; }

  // ---------------------------------------------------------------- un pas de calcul (120 Hz)
  // c = { keys, barre, estEau, vibrer, hail }
  function pas(j, dt, c) {
    const q = j.eq, Z = j.semi.Z, E = q.E, vent = j.vent, SR = ILCA.semirigide, k = c.keys, e = q.f50, s = e.s;
    if (k.ArrowUp || k.ArrowDown) { let n = clamp(gaz + (k.ArrowUp ? 1 : -1) * dt * 1.1, -1, 1); if (gaz * n < 0 || (gaz && Math.abs(n) < 0.004)) { n = 0; q.cran = 0.25; } if (!(q.cran > 0) || n * gaz !== 0) gaz = n; else gaz = 0; }
    q.cran = Math.max(0, (q.cran || 0) - dt);
    if (Math.abs(gaz) > 0.1) aideVue("gaz"); const vol = joy != null ? Math.sign(joy) * Math.pow(Math.abs(joy), 1.3) : c.barre; if (Math.abs(vol) > 0.3 && Z.v > 2) aideVue("barre");
    if (!j.tMerF || j.t - j.tMerF > 1) { j.merF = SR.merFormee(j.mer); j.tMerF = j.t; }
    const w = vent.a(Z.x, Z.z), wd = w.dir * Math.PI / 180, wv = w.force * KN; Z.TWS = w.force; Z.TWA = S.wrap180(w.dir - Z.cap * 180 / Math.PI); j.ventLocal = w;
    const px = Z.x, pz = Z.z, nez = Z.P.long / 2;
    SR.pas(Z, { gaz, volant: vol }, dt, { surface: R.surface, t: j.t + dt, mer: j.merF, courant: vent.courant(Z.x, Z.z), vent: { x: -Math.sin(wd) * wv, z: Math.cos(wd) * wv } });
    if (!c.estEau(Z.x + Math.sin(Z.cap) * nez, Z.z - Math.cos(Z.cap) * nez)) { if (Math.abs(Z.v) > 2) { Z.evts.push({ k: "touche" }); } Z.x = px; Z.z = pz; Z.v = Math.min(Z.v, 0) * 0.5; Z.lat = 0; }
    j.moi.s.x = Z.x; j.moi.s.z = Z.z;   // les risées naissent autour du bateau du joueur (invisible ici)
    // les autres F50 : on ne les touche pas, on s'écarte
    for (const a of j.flotte) { if (a.joueur || a === e) continue; const dx = Z.x - a.s.x, dz = Z.z - a.s.z, d = Math.hypot(dx, dz); if (d < 9 && d > 0.01) { Z.x = a.s.x + dx / d * 9; Z.z = a.s.z + dz / d * 9; Z.v *= 0.7; if (!(j.t - (q.tAutre || -9) < 3)) { q.tAutre = j.t; E.note.chocs++; Z.evts.push({ k: "touche" }); c.hail(a.numero + " : " + L2("Hé, attention !", "Hey, watch out!")); } } }
    if (j.C) for (const id in j.C.mk) { const m = j.C.mk[id], dx = Z.x - m.x, dz = Z.z - m.z, d = Math.hypot(dx, dz), rr = (id === "C" ? 6 : 2.2) + 1.6; if (d < rr && d > 0.01) { Z.x = m.x + dx / d * rr; Z.z = m.z + dz / d * rr; if (!Z.touche) { Z.v *= 0.5; Z.evts.push({ k: "touche" }); } Z.touche = 0.6; } }
    if (Z.touche) Z.touche = Math.max(0, Z.touche - dt);
    // sillage (15 fois par seconde suffisent) : il ne gêne que les F50 posés sur leurs coques
    q.tS = (q.tS || 0) + dt;
    if (q.tS > 0.066) { q.tS = 0; for (const h of EQ.majSillage(q.W, Z, j.t, j.flotte.filter(a => !a.joueur && a !== e && !a.s.volOn))) { EQ.secouer(h.s, h.force * 0.5); const a = j.parId[h.id]; if (a && Math.hypot(h.s.x - Z.x, h.s.z - Z.z) < 120) c.hail(a.numero + " : " + L2("Ralentis, tu fais des vagues", "Slow down, mind your wake")); } }
    // la journée
    const ws = vent.a(s.x, s.z), P = e.P, C = j.C; if (!EQ.enVoile(E, s)) { s.t += dt; s.TWS = ws.force; s.TWA = S.wrap180(ws.dir - s.cap * 180 / Math.PI); s.AWA = s.TWA; s.AWS = ws.force; if (!s.couche && Math.abs(s.TWA) > 8) s.coteBome = s.TWA > 0 ? -1 : 1; }
    if (E.note.place == null && P && P.statut === "arrive") E.note.place = placeDe(j);   // avant pasJournee : le bilan et le changement d'étape en dépendent
    EQ.pasJournee(E, Z, s, dt, { vent: ws, courant: vent.courant(s.x, s.z), ventA: vent.a, I: e.I, action: appuiNeuf, course: C ? { t: C.t, etat: C.etat, fini: C.etat !== "procedure" && P && P.statut !== "course" } : null }); appuiNeuf = false;
    if (!c.estEau(s.x, s.z)) { s.x -= (s.vx || 0) * dt * 2; s.z -= (s.vz || 0) * dt * 2; s.v *= 0.9; }
    if (e.I) e.I.but = E.etape === "convoi" ? () => E.ligne : E.etape === "rentrer" ? () => E.largage : null;
    if (E.carriere) for (const a of j.flotte) if (a.perf && a.s.volOn) { a.s.x += (a.s.vx || 0) * (a.perf - 1) * dt; a.s.z += (a.s.vz || 0) * (a.perf - 1) * dt; }
    while (E.evts.length) evenement(j, E, E.evts.shift(), c);
    // l'heure avance avec la journée
    const hv = E.id === "journee" ? D.heures[E.etape] : null; if (hv && j.heureEq < hv) j.heureEq = Math.min(hv, j.heureEq + dt * 0.08);
  }
  // le F50 navigue-t-il tout seul (pilote IA) ? sinon ses mouvements viennent de la corde, du ponton ou du redressement
  const voile = (j, e) => !e.f50 || EQ.enVoile(j.eq.E, e.s);
  function placeDe(j) {
    const C = j.C, moi = j.eq.f50.P; if (!C || !moi) return null; const L = C.flotte.filter(p => p.statut !== "jury");
    const cle = p => p.statut === "arrive" ? 1e6 - p.arriveeT : p.statut !== "course" ? -1 : (() => { const b = j.parId[p.id], t = ILCA.course.cible(C, p); return p.i * 1e4 - (b && t ? Math.hypot(t.x - b.s.x, t.z - b.s.z) : 0); })();
    return 1 + L.filter(p => p !== moi && cle(p) > cle(moi)).length;
  }
  const radio = (fr, an) => { if (ILCA.son.vhf) ILCA.son.vhf(L2(fr, an), en() ? "en" : "fr"); };
  function annoncer(e, j) {
    const t = ILCA.partie.bandeau, B = { prendre: L2("Bonjour ! Ton F50 attend au ponton", "Good morning! Your F50 is waiting at the dock"), convoi: L2("Il décolle : suis-le jusqu'au parcours", "It's flying: follow it to the race course"), course: L2("C'est la course : guide-le à la radio", "Race time: guide it on the radio"),
      rentrer: L2("Fin de la course : on rentre au port", "Race over: heading home"), redresser: L2("Ton F50 est couché !", "Your F50 has capsized!"), reprendre: L2("Le soir tombe : ramène ton F50 au ponton", "Dusk is falling: bring your F50 home") }[e];
    if (B) t(B, "info");
  }
  function evenement(j, E, e, c) {
    const t = ILCA.partie.toast, son = ILCA.son, V = c.vibrer;
    if (e.k === "etape") { if (E.etat === "fini") return; if (E.etape === "course") lancerCourse(j); annoncer(E.etape, j); if (e.de !== "prendre" && e.de !== "reprendre") { son.ding(1); V([30, 40, 30]); } }
    if (e.k === "lance") son.tic && son.tic();
    if (e.k === "accroche") { t(e.haut ? L2("Bout sur la coque haute : tire doucement", "Line on the high hull: pull gently") : L2("Bout attaché : pars tout doucement", "Line secured: ease away")); son.ding(0); V(40); }
    if (e.k === "rate") t(L2("Raté, le bout est tombé à l'eau", "Missed, the line fell in the water"));
    if (e.k === "largue") t(e.ok ? L2("Largué !", "Line released!") : L2("Bout largué", "Line released"));
    if (e.k === "casse") { t(L2("Le bout a cassé !", "The line snapped!")); son.contact(1); V([200, 60, 120]); }
    if (e.k === "acoup") { t(L2("Gros à-coup : plus doucement sur les gaz", "Hard jerk: easier on the throttle")); V(70); }
    if (e.k === "rafale") { ILCA.partie.bandeau(L2("Grosse rafale !", "Big gust!")); V([60, 40, 60]); }
    if (e.k === "decroche") { t(L2("Trop haut : le foil est sorti de l'eau", "Too high: the foil came out")); V(80); }
    if (e.k === "couche") { ILCA.partie.bandeau(e.pourquoi === "vitesse" ? L2("Trop vite en remorque : il se couche !", "Towed too fast: it capsized!") : L2("Ton F50 se retourne ! Va l'aider", "Your F50 has capsized! Go and help")); son.contact(0.9); V([250, 80, 250]); setTimeout(() => { if (ILCA.partie.J === j) { radio("On est couchés ! Les six équipiers vont bien.", "We're over! All six crew are fine."); c.hail(L2("Équipage : tout le monde va bien", "Crew: everyone is fine")); } }, 2600); }
    if (e.k === "autreCote") { ILCA.partie.bandeau(L2("Tiré trop fort : il retombe de l'autre côté !", "Pulled too hard: it fell over the other way!")); son.contact(1); V([200, 80, 200]); }
    if (e.k === "droit") { ILCA.partie.bandeau(e.doux ? L2("Bien droit, tout en douceur !", "Upright, nice and gentle!") : L2("Il est droit, mais ça a tapé fort", "It's up, but it landed hard"), "info"); son.ding(2); V([60, 60, 120]); radio("Merci ! On repart.", "Thanks! We're off again."); }
    if (e.k === "choc") { t(e.aile ? L2("Attention, tu es sur l'aile !", "Careful, you're on the wing!") : e.ponton ? L2("Ça tape contre le ponton", "Bumped the dock") : L2("Tu as touché le F50", "You hit the F50")); son.contact(clamp(e.f / 4, 0.4, 1)); V(120); }
    if (e.k === "fini") { gaz = 0; placerGaz(); son.ding(3); V([60, 60, 120]); if (E.id === "journee" || E.id === "retour") t(L2("Amarré. Belle journée !", "Tied up. What a day!")); setTimeout(() => { if (ILCA.partie.J === j) resultat(j); }, 1700); }
  }
  // bouton d'action : lancer le bout, larguer, faire virer le F50 ; sinon coup de corne
  function appui(v) {
    const j = ILCA.partie.J; action = v; if (!v || !j || !j.eq || j.pause) return; const q = j.eq, E = q.E;
    if (E.lance || (E.prise && !E.prise.pret)) return;
    if (E.prise || E.corde) { appuiNeuf = true; return; }
    if (E.etape === "course" && EQ.enVoile(E, q.f50.s) && j.C && j.C.etat === "course") { ordre("virer"); return; }
    if (j.t - (q.tCorne || -9) > 1.2) { q.tCorne = j.t; ILCA.son.corne(1); }
  }
  // ordre du coach, à la radio : 1 = plus haut, -1 = plus bas, "virer"
  function ordre(o) {
    const j = ILCA.partie.J; if (!j || !j.eq || j.pause) return; const q = j.eq, E = q.E, e = q.f50, s = e.s; if (!EQ.enVoile(E, s) || j.t - (q.tOrd || -9) < (o === "virer" ? 1.5 : 0.35)) return;
    const presV = Math.abs(s.TWA || 0) < 90;
    if (o === "virer" && (e.I.virage || j.t - e.I.dernierVirement < 9)) { ILCA.partie.toast(L2("Il vient de virer, laisse-le relancer", "It just turned, let it build speed")); return; }
    q.tOrd = j.t; const r = EQ.ordonner(E, s, o); aideVue(o === "virer" ? "virer" : "vol");
    if (r === "loin") { ILCA.partie.toast(L2("Trop loin, la radio ne passe plus", "Too far, the radio is out of range")); return; }
    if (o === "virer") { e.I.virage = { cible: -s.TWA, t0: j.t }; e.I.dernierVirement = j.t; e.I.dirMoy = null; q.rep = { t: j.t, x: r === "bon" ? L2("Bien vu, on vire !", "Good call, turning!") : L2("Ok, on vire…", "Ok, turning…") }; if (!presV) q.rep.x = r === "bon" ? L2("Bien vu, on empanne !", "Good call, gybing!") : L2("Ok, on empanne…", "Ok, gybing…"); if (r === "bon") s.v *= 1.03; }
    else q.rep = { t: j.t, x: r === "bon" ? L2("Reçu !", "Copy!") : L2("Reçu… tu es sûr ?", "Copy… are you sure?") };
    ILCA.son.ding(r === "bon" ? 1 : 0);
  }
  // carrière : consigne de rythme à l'équipage (calme, normal, attaque)
  let rythme = "normal"; const RY = { calme: ["Calme", "Calm"], normal: ["Normal", "Normal"], attaque: ["Attaque", "Attack"] };
  function changerRythme() { const j = ILCA.partie.J; if (!j || !j.eq || !j.eq.E.carriere || j.pause) return; const L = Object.keys(RY); rythme = L[(L.indexOf(rythme) + 1) % 3]; j.eq.E.rythme = ILCA.carriereData.direct.rythme[rythme]; j.eq.rep = { t: j.t, x: { calme: L2("Compris, on assure", "Copy, playing it safe"), normal: L2("Compris, rythme normal", "Copy, normal pace"), attaque: L2("Compris, on attaque !", "Copy, attacking!") }[rythme] }; ILCA.son.ding(rythme === "attaque" ? 1 : 0); }
  const ordreCourse = j => { const C = j.C, cle = p => p.statut === "arrive" ? 1e6 - p.arriveeT : p.statut !== "course" ? -1 : (() => { const b = j.parId[p.id], t = ILCA.course.cible(C, p); return p.i * 1e4 - (b && t ? Math.hypot(t.x - b.s.x, t.z - b.s.z) : 0); })(); return C.flotte.filter(p => p.statut !== "jury").sort((a, b) => cle(b) - cle(a)).map(p => p.id); };
  const pointMort = () => { gaz = 0; placerGaz(); };

  // ---------------------------------------------------------------- balises : rouge (cylindre) à gauche, verte (cône) à droite
  function viderScene() { viderDecor(); if (scene) { R.scene.remove(scene.g); scene.g.traverse(q => { if (q.isMesh) { q.geometry.dispose(); q.material.dispose(); if (q.dispose) q.dispose(); } }); scene = null; } }
  function creerPortes(P) {
    const g = new T3.Group(), n = P.length, C = D.couleurs, mat = c => new T3.MeshStandardMaterial({ color: new T3.Color(c).convertSRGBToLinear(), emissive: new T3.Color(c).convertSRGBToLinear(), emissiveIntensity: 0.28, roughness: 0.5 });
    const lot = (geo, c, k) => { const m = new T3.InstancedMesh(geo, mat(c), k); m.castShadow = true; m.frustumCulled = false; g.add(m); return m; };
    const cyl = new T3.CylinderGeometry(0.55, 0.6, 1.9, 20); cyl.translate(0, 0.75, 0); const con = new T3.ConeGeometry(0.72, 2.2, 20); con.translate(0, 0.9, 0);
    const ba = new T3.CylinderGeometry(0.567, 0.577, 0.3, 20, 1, true); ba.translate(0, 1.0, 0); const bc = new T3.CylinderGeometry(0.31, 0.43, 0.34, 20, 1, true); bc.translate(0, 1.0, 0);
    const o = { g, P, rouges: lot(cyl, C.babord, n), verts: lot(con, C.tribord, n), b1: lot(ba, C.bande, n), b2: lot(bc, C.bande, n), q: new T3.Object3D() }; R.scene.add(g); return o;
  }
  function majPortes(t) {
    const q = scene.q;
    scene.P.forEach((p, i) => { for (const [m, A, B, ph] of [[p.b, scene.rouges, scene.b1, 0], [p.t, scene.verts, scene.b2, 2]]) {
      const y = R.surface(m.x, m.z, t), e = 0.6; q.position.set(m.x, y - 0.1, m.z); q.rotation.set((R.surface(m.x, m.z + e, t) - y) * 0.8, 0, -(R.surface(m.x + e, m.z, t) - y) * 0.8 + 0.06 * Math.sin(t * 1.7 + i + ph));
      m.ech = m.ech == null ? 1 : m.ech + ((p.fait ? 0.55 : 1) - m.ech) * 0.08; q.scale.setScalar(m.ech); q.updateMatrix(); A.setMatrixAt(i, q.matrix); B.setMatrixAt(i, q.matrix); } });
    for (const m of [scene.rouges, scene.verts, scene.b1, scene.b2]) m.instanceMatrix.needsUpdate = true;
  }
  // ---------------------------------------------------------------- ponton, corde
  const lin = c => new T3.Color(c).convertSRGBToLinear();
  function creerPonton(P) {
    const g = new T3.Group(), C = D.couleurs, mat = (c, r) => new T3.MeshStandardMaterial({ color: lin(c), roughness: r || 0.8 }), L = P.L * 2, l = P.l * 2;
    const lot = (geo, c, pos, r) => { const m = new T3.InstancedMesh(geo, mat(c, r), pos.length), q = new T3.Object3D(); pos.forEach((p, i) => { q.position.set(p[0], p[1], p[2]); q.updateMatrix(); m.setMatrixAt(i, q.matrix); }); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m); return m; };
    const lames = [], flot = [], n = Math.round(L / 0.5); for (let i = 0; i < n; i++) lames.push([0, 0.62, -L / 2 + (i + 0.5) * L / n]); for (let i = 0; i < 7; i++) for (const s of [-1, 1]) flot.push([s * l * 0.3, 0.2, -L / 2 + 2.6 + i * (L - 5.2) / 6]);
    lot(new T3.BoxGeometry(l, 0.09, L / n - 0.05), C.ponton, lames); lot(new T3.BoxGeometry(l * 0.34, 0.7, 3.4), C.flotteur, flot, 0.5);
    lot(new T3.CylinderGeometry(0.2, 0.2, 7.5, 14), C.pieu, [-1, 0, 1].map(k => [-l / 2 - 0.22, 0.6, k * (L / 2 - 1.5)]), 0.6); lot(new T3.ConeGeometry(0.26, 0.4, 14), C.flotteur, [-1, 0, 1].map(k => [-l / 2 - 0.22, 4.5, k * (L / 2 - 1.5)]), 0.5);
    lot(new T3.CylinderGeometry(0.09, 0.13, 0.34, 10), C.bollard, [-3, -1, 1, 3].map(k => [l / 2 - 0.25, 0.83, k * L / 8]), 0.4);
    // cabane de l'équipe, toit et mât de pavillon, au bout côté terre
    lot(new T3.BoxGeometry(2.3, 2.2, 3.4), C.cabine, [[0, 1.76, L / 2 - 2.4]], 0.6); lot(new T3.BoxGeometry(2.8, 0.14, 4), C.cible, [[0, 2.95, L / 2 - 2.4]], 0.6); lot(new T3.BoxGeometry(2.34, 0.7, 1.7), C.bollard, [[0, 2.0, L / 2 - 2.9]], 0.2);
    lot(new T3.CylinderGeometry(0.05, 0.06, 5.6, 8), C.flotteur, [[l / 2 - 0.4, 3.4, L / 2 - 0.6]], 0.4);
    const dg = new T3.PlaneGeometry(1.7, 1.05, 10, 1); dg.translate(0.88, 0, 0); const dr = new T3.Mesh(dg, new T3.MeshStandardMaterial({ color: lin(C.cible), side: T3.DoubleSide, roughness: 0.8 })); dr.position.set(l / 2 - 0.4, 5.6, L / 2 - 0.6); g.add(dr);
    g.position.set(P.x, 0, P.z); g.rotation.y = -P.cap; R.scene.add(g); return { g, dr, P, ps: dg.attributes.position };
  }
  function majPonton(t, j) {
    const P = decor.P, y = R.surface(P.x, P.z, t) * 0.35, w = j.ventLocal || { dir: 0, force: 10 }; decor.g.position.y = y; decor.g.rotation.z = 0.012 * Math.sin(t * 0.9); decor.g.rotation.x = 0.006 * Math.sin(t * 0.7 + 1);
    const p = decor.ps; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.sin(x * 4 - t * 7) * 0.13 * x); } p.needsUpdate = true; decor.dr.rotation.y = -(w.dir + 180) * Math.PI / 180 + Math.PI / 2 + P.cap;
  }
  function viderDecor() { for (const o of [decor && decor.g, bout]) if (o) { R.scene.remove(o); o.traverse(q => { if (q.isMesh) { q.geometry.dispose(); q.material.dispose(); if (q.dispose) q.dispose(); } }); } decor = null; bout = null; }
  // le bout : un tube souple qui pend quand il est mou, se tend et change de couleur avec l'effort
  const NB = 26, COTES = 5; let bout = null; const cB = [0, 1, 2].map(i => lin(D.corde.couleurs[i])), vA = new T3.Vector3();
  function creerBout() {
    const g = new T3.BufferGeometry(), id = []; g.setAttribute("position", new T3.BufferAttribute(new Float32Array(NB * COTES * 3), 3)); g.setAttribute("normal", new T3.BufferAttribute(new Float32Array(NB * COTES * 3), 3));
    for (let i = 0; i < NB - 1; i++) for (let k = 0; k < COTES; k++) { const a = i * COTES + k, b = i * COTES + (k + 1) % COTES; id.push(a, b, a + COTES, b, b + COTES, a + COTES); } g.setIndex(id);
    bout = new T3.Mesh(g, new T3.MeshStandardMaterial({ roughness: 0.75, side: T3.DoubleSide })); bout.frustumCulled = false; bout.castShadow = true; R.scene.add(bout);
  }
  function majBout(j, t) {
    const q = j.eq, E = q.E, c = E.corde, la = E.lance; if (!c && !la) { if (bout) bout.visible = false; return; }
    if (!bout) creerBout(); bout.visible = true;
    const Z = j.semi.Z, s = q.f50.s, A = EQ.crochet(Z), B0 = EQ.attacheF50(s), ya = R.surface(A.x, A.z, t) + A.y, yb = R.surface(B0.x, B0.z, t) + B0.y, p = la ? clamp(la.t / 0.75, 0, 1) : 1;
    const B = { x: A.x + (B0.x - A.x) * p, y: ya + (yb - ya) * p + (la ? Math.sin(p * Math.PI) * 3.2 : 0), z: A.z + (B0.z - A.z) * p }, d = Math.hypot(B.x - A.x, B.z - A.z, B.y - ya), k = c ? clamp(c.vis || 0, 0, 1) : 0, mou = c ? Math.max(0, c.L - d) : 0, fle = la ? 0.4 : Math.min(2.4, Math.sqrt(mou * d) * 0.4 + 0.25 * (1 - k)), r = 0.045 + 0.012 * (1 - k), pos = bout.geometry.attributes.position, nor = bout.geometry.attributes.normal, vib = k > 0.45 ? (k - 0.45) * 0.12 : 0;
    const dx = (B.x - A.x) / (d || 1), dz = (B.z - A.z) / (d || 1), sx = -dz, sz = dx;
    for (let i = 0; i < NB; i++) {
      const u = i / (NB - 1), x = A.x + (B.x - A.x) * u, z = A.z + (B.z - A.z) * u; let y = ya + (B.y - ya) * u - 4 * fle * u * (1 - u) + vib * Math.sin(u * Math.PI) * Math.sin(t * 90);
      y = Math.max(y, R.surface(x, z, t) + 0.03);   // le bout mou flotte
      for (let m = 0; m < COTES; m++) { const a = m / COTES * 6.283, ca = Math.cos(a), sa = Math.sin(a), o = i * COTES + m; pos.setXYZ(o, x + sx * ca * r, y + sa * r, z + sz * ca * r); nor.setXYZ(o, sx * ca, sa, sz * ca); }
    }
    pos.needsUpdate = nor.needsUpdate = true; const col = bout.material.color; if (k < 0.45) col.copy(cB[0]).lerp(cB[1], k / 0.45); else col.copy(cB[1]).lerp(cB[2], clamp((k - 0.45) / 0.4, 0, 1)); bout.material.emissive.copy(col).multiplyScalar(0.25);
  }
  // à chaque image, avant le rendu
  function image(j, t) {
    if (scene) majPortes(t); if (decor) majPonton(t, j); majBout(j, t);
    const E = j.eq.E, Z = j.semi.Z, s = j.eq.f50.s, v = EQ.visee(E, Z, s); R.marquerCible(v && !v.bateau ? v : null);
    if (v && R.cibleG) { const d = Math.hypot(v.x - Z.x, v.z - Z.z); R.cibleG.scale.setScalar(clamp(d / 70, 0.85, 2.6)); }
  }
  // caméra : avec le bout (ou tout près du F50 à l'arrêt), les deux bateaux dans l'image ; en course, le regard suit le F50
  function camera(j, dt) {
    const q = j.eq, E = q.E, Z = j.semi.Z, s = q.f50.s, d = Math.hypot(s.x - Z.x, s.z - Z.z), c = q.cam || (q.cam = { k: 0, lacet: 0, cote: 1, angle: 0.95 });
    const duo = E.etat !== "fini" && (E.corde || E.lance || (!EQ.enVoile(E, s) && d < (c.k > 0.5 ? 60 : 45)));
    if (duo && c.k < 0.02) { const a = S.wrap180((Math.atan2(s.x - Z.x, -(s.z - Z.z)) - Z.cap) * 180 / Math.PI); c.cote = a > 0 ? -1 : 1; }
    c.k = clamp(c.k + (duo ? 1 : -1) * dt / 1.6, 0, 1); if (!q.camVue) { q.camVue = true; c.k = duo ? 1 : 0; }
    c.angle += ((s.couche ? 1.7 : 0.95) - c.angle) * Math.min(1, dt * 1.2);   // couché : vu dans l'axe des coques, l'aile ne cache rien
    let v = 0; if (!duo) { const a = S.wrap180((Math.atan2(s.x - Z.x, -(s.z - Z.z)) - Z.cap) * 180 / Math.PI) * Math.PI / 180; if (Math.abs(a) < 2.3) v = clamp(a, -1, 1) * 0.72; }
    c.lacet += (v - c.lacet) * Math.min(1, dt * 1.6); c.x = s.x; c.z = s.z; return c;
  }
  function apres(j) { for (const e of j.semi.Z.evts) if (e.k === "ventilation" && j.t - (j.eq.tVent || -99) > 8) { j.eq.tVent = j.t; ILCA.partie.toast(L2("L'hélice aspire de l'air", "The prop is sucking air")); } }

  // ---------------------------------------------------------------- affichage (10 fois par seconde)
  const aides = ST.equipe.aides;
  function aideVue(k) { if (!aides[k]) { aides[k] = 1; ST.sauverEquipe(); } }
  function texteAide(j) {
    const q = j.eq, E = q.E, Z = j.semi.Z, s = q.f50.s, d = Math.hypot(s.x - Z.x, s.z - Z.z), C = E.coach;
    if (E.etat === "fini") return "";
    if (q.rep && j.t - q.rep.t < 1.8) return L2("Équipage : ", "Crew: ") + q.rep.x;
    if (!aides.gaz) return tactileEcran ? L2("Monte la manette à droite pour avancer", "Push the lever on the right to go") : L2("Flèche haut pour avancer, X pour le point mort", "Up arrow to go, X for neutral");
    if (!aides.barre && Z.v > 1.5) return tactileEcran ? L2("Glisse le pouce à gauche pour tourner", "Slide your left thumb to steer") : L2("Flèches gauche et droite pour tourner", "Left and right arrows to steer");
    if (s.couche) {
      if (E.corde) {
        if (E.axe != null && E.axe < 0.5 && E.corde.k > 0.08) return L2("Tire de l'autre côté, à l'opposé de l'aile", "Pull the other way, away from the wing");
        if (s.phi < 0.95) return L2("Il revient : relâche les gaz, laisse-le se poser", "It's coming: ease off and let it settle");
        return E.corde.k < 0.12 ? L2("Tends le bout, puis tire franchement", "Take up the slack, then pull firmly") : L2("Continue, tire bien droit", "Keep going, pull straight");
      }
      const m = EQ.coteAile(s), cote = (Z.x - s.x) * m.x + (Z.z - s.z) * m.z; if (d < 60 && cote > 6) return L2("Passe côté coques, pas côté aile", "Go to the hull side, not the wing side");
      if (E.prise) return E.prise.pret ? L2("Lance le bout !", "Throw the line!") : E.prise.vite ? L2("Ralentis pour lancer le bout", "Slow down to throw the line") : L2("Encore un peu plus près", "A bit closer");
      return "";
    }
    if (EQ.enVoile(E, s)) {
      if (C.loin) return L2("Rapproche-toi, la radio ne passe plus", "Get closer, the radio is out of range");
      if (s.volOn && C.h > 0.85) return L2("Trop haut ! Demande-lui de descendre", "Too high! Tell it to go lower");
      if (s.volOn && C.h < 0.2) return L2("Il touche l'eau : fais-le monter", "It's touching: tell it to go higher");
      if (s.volOn && C.risee > 1.8 && C.h > 0.42) return L2("Risée devant : fais-le descendre avant", "Gust ahead: tell it to go lower first");
      if (E.etape === "course" && C.refus > D.coach.bascule && j.C.etat === "course") return C.pres ? L2("Le vent refuse : c'est le moment de virer", "Header: now is the time to tack") : L2("Le vent adonne : c'est le moment d'empanner", "Lift: now is the time to gybe");
      if (!aides.vol && s.volOn) return L2("Garde le point au milieu avec les deux flèches", "Keep the dot centred with the two arrows");
      return "";
    }
    if (E.prise) return E.prise.pret ? L2("Lance le bout !", "Throw the line!") : E.prise.vite ? L2("Ralentis pour lancer le bout", "Slow down to throw the line") : L2("Encore un peu plus près de l'étrave", "A bit closer to the bow");
    if (E.corde) {
      if (E.embarde > 0.25) return L2("Il embarde : ralentis avant qu'il se couche", "It's yawing: slow down before it capsizes");
      if (E.etape === "sortir" && Math.hypot(E.largage.x - s.x, E.largage.z - s.z) < 40) return L2("Tu es au large : largue le bout", "You're clear: release the line");
      if (E.etape === "accoster" && Math.hypot(E.port.x - s.x, E.port.z - s.z) < 75) return s.sog > 2.4 ? L2("Ralentis, il a beaucoup d'élan", "Slow down, it carries a lot of way") : L2("Amène-le le long du ponton, presque arrêté", "Bring it alongside the dock, almost stopped");
    } else if (E.etape === "sortir" || E.etape === "accoster") return L2("Reviens près de l'étrave pour relancer le bout", "Get back to the bow and throw the line again");
    return "";
  }
  const nd = v => (v / KN).toFixed(0);
  function hud(j) {
    const q = j.eq, E = q.E, Z = j.semi.Z, s = q.f50.s, v = EQ.visee(E, Z, s), Cc = E.coach, C = j.C, voi = EQ.enVoile(E, s), d = Math.round(Math.hypot(s.x - Z.x, s.z - Z.z));
    $("spd").innerHTML = (Z.sog / KN).toFixed(1).replace(".", en() ? "." : ",") + " <small>" + ILCA.t("nds") + "</small>";
    $("info").textContent = q.rib.nom + " · " + ILCA.t("vent") + " " + Math.round(j.ventLocal.force) + " " + ILCA.t("nds");
    const e = E.etape; let txt = "", chr = "";
    if (E.etat === "fini") txt = L2("Terminé", "Done");
    else if (s.couche) { txt = E.corde ? L2("Redressement ", "Righting ") + Math.round(clamp(1 - s.phi / 1.571, 0, 1) * 100) + " %" : L2("Va redresser ton F50", "Go and right your F50") + " · " + d + " m"; chr = chrono(E.tCouche).replace(/\.\d$/, ""); }
    else if (e === "prendre" || e === "reprendre" || ((e === "sortir" || e === "accoster") && !E.corde)) txt = (E.repos > 0 ? L2("Parfait, il se prépare", "Great, it's getting ready") : L2("Va à l'étrave du F50", "Go to the F50's bow")) + " · " + d + " m";
    else if (e === "sortir") txt = L2("Sors-le du port", "Tow it out") + " · " + Math.round(Math.hypot(E.largage.x - s.x, E.largage.z - s.z)) + " m";
    else if (e === "accoster") txt = L2("Ponton à ", "Dock ") + Math.round(Math.hypot(E.port.x - s.x, E.port.z - s.z)) + " m · " + nd(s.sog) + " " + ILCA.t("nds");
    else if (e === "convoi" || e === "rentrer") txt = L2("Suis ton F50", "Follow your F50") + " · " + d + " m";
    else if (e === "course") { const n = C.flotte.filter(p => p.statut !== "jury").length, p = placeDe(j); txt = C.etat === "procedure" ? L2("Départ dans", "Start in") : (en() ? ["", "1st", "2nd", "3rd"][p] || p + "th" : p === 1 ? "1er" : p + "e") + " / " + n + " · " + d + " m"; chr = C.etat === "procedure" ? Math.max(0, Math.ceil(-C.t)) + " s" : chrono(C.t).replace(/\.\d$/, ""); if (E.repos > 0) txt = L2("L'équipage se remet en place", "The crew is getting set"); }
    else if (e === "redresser") txt = L2("Il est droit !", "It's upright!");
    ecrire("eqTxt", txt); ecrire("eqChr", chr); $("eqChr").hidden = !chr; $("eqTop").hidden = false;
    const f = $("eqFl"); f.style.display = v ? "" : "none"; if (v) f.style.transform = "rotate(" + S.wrap180((Math.atan2(v.x - Z.x, -(v.z - Z.z)) - Z.cap) * 180 / Math.PI).toFixed(0) + "deg)";
    const a = texteAide(j); ecrire("eqAide", a); $("eqAide").hidden = !a;
    { const ry = $("eqRyt"); ry.hidden = !E.carriere || e !== "course" || E.etat === "fini"; if (!ry.hidden) { ecrire("eqRyt", nom(RY[rythme])); ry.dataset.r = rythme; } }
    // jauge de vol du F50 (radio) ou tension du bout
    const jv = $("eqVol"), vol = voi && !Cc.loin && (e !== "course" || C.etat === "course" || s.volOn); jv.hidden = !vol;
    if (vol) { $("eqPt").style.bottom = (4 + 92 * clamp(Cc.h, 0, 1)).toFixed(1) + "%"; $("eqPt").classList.toggle("ok", !!Cc.vert && !!s.volOn); jv.classList.toggle("pose", !s.volOn); ecrire("eqVv", nd(s.sog || s.v || 0)); $("eqMoins").classList.toggle("pret", !!s.volOn && (Cc.h > 0.72 || (Cc.risee > 1.8 && Cc.h > 0.42))); $("eqPlus").classList.toggle("pret", !!s.volOn && Cc.h < 0.28); }
    const te = $("eqTen"); te.hidden = !E.corde; if (E.corde) { const k = clamp(E.corde.vis || 0, 0, 1); $("eqTenB").style.width = (k * 100).toFixed(0) + "%"; $("eqTenB").style.background = D.corde.couleurs[k > 0.7 ? 2 : k > 0.3 ? 1 : 0]; }
    const b = $("eqAct"), pr = E.prise, vi = e === "course" && voi && C.etat === "course", lg = E.corde && e === "sortir" && Math.hypot(E.largage.x - s.x, E.largage.z - s.z) < 40;
    ecrire("eqActT", pr || E.lance ? L2("Lancer", "Throw") : E.corde ? L2("Larguer", "Release") : vi ? (Math.abs(s.TWA || 0) < 90 ? L2("Virer", "Tack") : L2("Empanner", "Gybe")) : L2("Corne", "Horn"));
    b.classList.toggle("pret", !!((pr && pr.pret) || lg || (vi && Cc.refus > D.coach.bascule))); b.classList.toggle("on", action); $("eqActA").style.strokeDashoffset = "100";
    placerGaz();
  }
  function ecrire(id, t) { const e = $(id); if (e.textContent !== t) e.textContent = t; }
  // carte : ponton et point visé. P : mètres -> pixels, o : pixels par point d'écran
  function carte(j, g, P, o) {
    const E = j.eq.E, C = D.couleurs, Q = E.ponton, f = AV(Q.cap), v = EQ.visee(E, j.semi.Z, j.eq.f50.s), a = P(Q.x - f.x * 30, Q.z - f.z * 30), b = P(Q.x + f.x * 30, Q.z + f.z * 30);
    g.strokeStyle = C.ponton; g.lineWidth = 3.5 * o; g.lineCap = "round"; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
    if (v) { const q = P(v.x, v.z); g.strokeStyle = C.cible; g.lineWidth = 2.2 * o; g.beginPath(); g.arc(q[0], q[1], (7 + Math.sin(performance.now() / 260) * 1.2) * o, 0, 7); g.stroke(); }
  }
  const pointsCarte = j => { const E = j.eq.E, L = [j.eq.f50.s]; if (["prendre", "sortir", "rentrer", "reprendre", "accoster", "convoi"].includes(E.etape)) L.push(E.port, E.largage); return L; };
  // pendant la sortie et le retour, la carte se resserre sur le port
  const cartePort = j => ["prendre", "sortir", "reprendre", "accoster"].includes(j.eq.E.etape);

  // ---------------------------------------------------------------- commandes tactiles
  const COURSE = 0.62, NEUTRE = 0.7;   // manette : point mort à 70 % de la hauteur, marche arrière en dessous
  function placerGaz() {
    const p = $("eqPoi"); if (!p) return; const y = gaz >= 0 ? NEUTRE - gaz * COURSE : NEUTRE - gaz * (0.94 - NEUTRE);
    p.style.top = (y * 100).toFixed(1) + "%"; const r = $("eqRemp"); r.style.top = (Math.min(y, NEUTRE) * 100).toFixed(1) + "%"; r.style.height = (Math.abs(y - NEUTRE) * 100).toFixed(1) + "%";
    ecrire("eqGazV", Math.abs(gaz) < 0.02 ? "N" : (gaz < 0 ? L2("AR ", "R ") : "") + Math.round(Math.abs(gaz) * 100));
  }
  {
    const el = $("eqGaz"); let id = null;
    const lire = e => { const r = $("eqRail").getBoundingClientRect(), y = (e.clientY - r.top) / r.height; let g = y <= NEUTRE ? (NEUTRE - y) / COURSE : -(y - NEUTRE) / (0.94 - NEUTRE); g = clamp(g, -1, 1); gaz = Math.abs(g) < 0.07 ? 0 : g; placerGaz(); };
    el.addEventListener("pointerdown", e => { if (id !== null) return; id = e.pointerId; el.setPointerCapture(id); lire(e); e.preventDefault(); });
    el.addEventListener("pointermove", e => { if (e.pointerId === id) lire(e); });
    const fin = e => { if (e.pointerId === id) id = null; };   // la manette reste où on l'a laissée, comme en vrai
    el.addEventListener("pointerup", fin); el.addEventListener("pointercancel", fin);
    const b = $("eqAct"); let ib = null;
    b.addEventListener("pointerdown", e => { ib = e.pointerId; b.setPointerCapture(ib); appui(true); e.preventDefault(); });
    const fb = e => { if (e.pointerId === ib) { ib = null; appui(false); } };
    b.addEventListener("pointerup", fb); b.addEventListener("pointercancel", fb); b.addEventListener("lostpointercapture", fb);
    // joystick : il se place sous le pouce, n'importe où sur la moitié gauche
    const zone = $("zoneBarre"), J0 = $("eqJoy"), B = $("eqBoule"), Rj = 52; let ij = null, x0 = 0, y0 = 0;
    const actif = () => document.body.classList.contains("equipeT");
    const bouger = e => { let dx = e.clientX - x0, dy = e.clientY - y0; const l = Math.hypot(dx, dy); if (l > Rj) { dx *= Rj / l; dy *= Rj / l; } joy = clamp(dx / (Rj * 0.94), -1, 1); if (Math.abs(joy) < 0.06) joy = 0; B.style.transform = "translate(" + dx.toFixed(0) + "px," + dy.toFixed(0) + "px)"; };
    zone.addEventListener("pointerdown", e => { if (!actif() || ij !== null) return; ij = e.pointerId; x0 = e.clientX; y0 = e.clientY; J0.style.left = (x0 - 62) + "px"; J0.style.top = (y0 - 62) + "px"; J0.style.bottom = "auto"; J0.classList.add("on"); bouger(e); });
    zone.addEventListener("pointermove", e => { if (e.pointerId === ij) bouger(e); });
    const fj = e => { if (e.pointerId !== ij) return; ij = null; joy = null; B.style.transform = ""; J0.classList.remove("on"); J0.style.left = J0.style.top = J0.style.bottom = ""; };
    zone.addEventListener("pointerup", fj); zone.addEventListener("pointercancel", fj); zone.addEventListener("lostpointercapture", fj);
  }

  for (const [id, o] of [["eqPlus", 1], ["eqMoins", -1]]) $(id).addEventListener("pointerdown", e => { ordre(o); e.preventDefault(); });

  // ---------------------------------------------------------------- écran du mode : choix du RIB et du moment de la journée
  function cfgDe(ep) {
    const v = D.vent, c = D.chapitres[ep], P = ST.profil;
    return Object.assign({}, ST.course, { mode: "equipe", epreuve: ep, rib: ST.equipe.rib, serie: "F50", format: "flotte", equipes: 0, jeu: "", manchesEau: 1, tours: 1, procedure: 1, parcours: "banane", longueur: 300, flotte: c.flotte, adversaires: null, niveau: "club",
      vent: "impose", force: clamp(+ST.course.force || 14, v.min, v.max), dir: ST.course.dir != null ? ST.course.dir : 250, heure: c.heure, pavillon: "P" });
  }
  const partir = ep => ILCA.ui.lancer(cfgDe(ep));
  function barre(t, k, v) { return '<div class="eqSt"><span>' + t + '</span><i><b style="width:' + Math.round(clamp(k, 0.05, 1) * 100) + '%"></b></i><em>' + v + "</em></div>"; }
  function ecran() {
    const r = ribChoisi(), m = EQ.mesurer(r.zod, r.charges), vg = x => en() ? x : x.replace(".", ","), tr = EQ.parametres(r.zod, r.charges).pousseeMax / 9.81;
    $("eqNom").textContent = r.nom; $("eqSous").textContent = r.sous;
    $("eqImg").style.backgroundImage = R.portraitZod ? "url(" + R.portraitZod(ILCA.semirigide.normaliserZod(r.zod), 560, 300) + ")" : "";
    $("eqStats").innerHTML = barre(L2("Vitesse", "Speed"), m.pointe / 95, Math.round(m.pointe) + " " + ILCA.t("nds")) + barre(L2("Traction", "Pull"), tr / 2400, Math.round(tr / 10) * 10 + " kg") + barre(L2("Départ", "Launch"), 1.15 - m.tPlane / 8, m.tPlane > 40 ? L2("ne plane pas", "won't plane") : L2("plane en ", "planes in ") + vg(m.tPlane.toFixed(1)) + " s") + barre(L2("Virage", "Turning"), 1.1 - m.rayon / 32, L2("rayon ", "radius ") + Math.round(m.rayon) + " m");
    $("eqBatir").textContent = L2("Construire mon bateau", "Build my own boat");
    const L = $("eqListe"); L.innerHTML = "";
    { const b = document.createElement("button"), q = ILCA.carriereJeu.resume(); b.className = "grand carr"; b.innerHTML = '<span class="tx"><b></b><small></small></span><svg class="i" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>'; b.querySelector("b").textContent = L2("Carrière de manager", "Manager career"); b.querySelector("small").textContent = q ? q.nom + " · " + L2("saison ", "season ") + q.saison : L2("Fonde ton écurie de F50 et gagne le championnat", "Found your F50 team and win the championship"); b.onclick = () => ILCA.carriereJeu.ouvrir(true); L.appendChild(b); }
    for (const k of D.ordre) {
      const e = D.chapitres[k], b = document.createElement("button"), n = ST.equipe.etoiles[k] || 0;
      b.innerHTML = '<span class="tx"><b></b><small></small></span>' + etoiles(n); b.querySelector("b").textContent = nom(e.nom); b.querySelector("small").textContent = nom(e.sous); if (k === "journee") b.classList.add("grand"); b.onclick = () => partir(k); L.appendChild(b);
    }
  }
  function changerRib(d) { const L = listeRibs(), i = Math.max(0, L.indexOf(ST.equipe.rib)); ST.equipe.rib = L[(i + d + L.length) % L.length]; ST.sauverEquipe(); ecran(); }
  function ouvrir() { ILCA.ui.montrer("m_equipe"); for (const [id, t] of [["eqTitre", L2("Équipe technique", "Support crew")], ["eqRetour", ILCA.t("Retour")]]) $(id).textContent = t; ecran(); }

  // bilan : une étoile par critère
  function resultat(j) {
    if (j.cfg.carriere) { ILCA.carriereJeu.finDirect(j, ordreCourse(j), j.eq.E.note); return; }
    const E = j.eq.E, n = E.note, Q = ST.equipe, id = E.id, best = Q.temps[id], tps = !!E.o.temps, rec = tps && (!best || E.t < best), pl = (n, a, b) => n + " " + (n > 1 ? b : a);
    Q.etoiles[id] = Math.max(Q.etoiles[id] || 0, E.etoiles); if (rec) Q.temps[id] = +E.t.toFixed(1); ST.sauverEquipe();
    const place = p => en() ? (["", "1st", "2nd", "3rd"][p] || p + "th") : p === 1 ? "1er" : p + "e", nb = j.C ? j.C.flotte.filter(p => p.statut !== "jury").length : 0;
    $("eqRNom").textContent = nom(E.o.nom); $("eqREt").innerHTML = etoiles(E.etoiles);
    const course = id === "journee" || id === "coaching"; $("eqRT").textContent = course ? (n.place ? place(n.place) + " / " + nb : L2("Hors délai", "Did not finish")) : chrono(E.t); $("eqRB").textContent = course ? L2("La course de ton F50", "Your F50's race") : rec ? L2("Ton meilleur temps", "Your best time") : L2("Record ", "Best ") + chrono(best);
    const tx = { temps: c => L2("Moins de ", "Under ") + chrono(E.o.temps).replace(/\.0$/, ""), douceur: c => c.ok ? L2("Reposé en douceur", "Set down gently") : L2("Il est retombé trop fort", "It came down too hard"), acoups: c => c.n <= 1 ? L2("Remorquage tout en douceur", "Smooth towing") : pl(c.n, "à-coup dans le bout", L2("à-coups dans le bout", "hard jerks on the line")),
      casse: c => c.ok ? L2("Rien de cassé", "Nothing broken") : [c.r ? pl(c.r, L2("bout cassé", "line snapped"), L2("bouts cassés", "lines snapped")) : "", c.c ? pl(c.c, L2("choc", "bump"), L2("chocs", "bumps")) : ""].filter(Boolean).join(", "), coach: c => L2("Vol parfait ", "Perfect flight ") + c.n + " % " + L2("du temps", "of the time") + (c.ok ? "" : " (" + D.etoiles.coaching + " %)"),
      droit: c => L2("Redressé en ", "Righted in ") + Math.round(c.t) + " s" + (c.r ? L2(", mais brutalement", ", but roughly") : ""), debout: c => c.ok ? L2("Jamais couché", "Never capsized") : L2("Il s'est couché", "It capsized"), place: c => c.n ? L2("Finir dans les deux premiers", "Finish in the top two") : L2("Finir la course", "Finish the race") };
    $("eqRC").innerHTML = E.criteres.map(c => '<li class="' + (c.ok ? "ok" : "") + '">' + ETOILE + "<span>" + tx[c.k](c) + "</span></li>").join("");
    const i = D.ordre.indexOf(id), suiv = i > 0 ? D.ordre[i + 1] || "journee" : null; $("eqRSuiv").hidden = !suiv; if (suiv) { $("eqRSuiv").textContent = nom(D.chapitres[suiv].nom); $("eqRSuiv").onclick = () => partir(suiv); }
    $("eqRRe").textContent = L2("Rejouer", "Replay"); $("eqRRe").onclick = () => partir(id); $("eqRRet").textContent = L2("Autre RIB", "Other RIB"); $("eqRRet").onclick = async () => { await ILCA.ui.quitter(); ouvrir(); };
    ILCA.ui.montrer("eqRes");
  }
  $("eqRyt").addEventListener("pointerdown", e => { changerRythme(); e.preventDefault(); });
  $("bEquipe").onclick = ouvrir; $("eqRetour").onclick = () => ILCA.ui.accueil(); $("eqPrec").onclick = () => changerRib(-1); $("eqSuiv").onclick = () => changerRib(1);
  $("eqBatir").onclick = () => { ST.equipe.rib = "moi"; ST.sauverEquipe(); ILCA.garageRetour = ouvrir; $("bAccGarage").click(); };

  ILCA.equipeJeu = { cfgDe, changerRythme, camera, demarrer, avantCourse, pas, voile, image, apres, hud, carte, pointsCarte, cartePort, appui, ordre, pointMort, viderScene, ouvrir, resultat, placeDe, get gaz() { return gaz; }, commander(g, v) { gaz = g; joy = v; }, agir() { appuiNeuf = true; } };
})();
