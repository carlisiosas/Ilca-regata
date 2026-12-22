// =====================================================================
// ÉQUIPE TECHNIQUE — le mode à l'écran : lancement, commandes (joystick, gaz, action), balises, indications,
// étoiles et choix du RIB. Les calculs sont dans js/equipe.js, les réglages dans data/equipe.js.
// js/jeu.js appelle demarrer / pas / image / hud ; la partie est J.eq.
// =====================================================================
(function () {
  const ILCA = window.ILCA, T3 = window.THREE, ST = ILCA.stock, S = ILCA.sim, R = ILCA.rendu, EQ = ILCA.equipe, D = ILCA.equipeData;
  const $ = id => document.getElementById(id), en = () => ST.profil.langue === "en", L2 = (fr, an) => en() ? an : fr, nom = L => L[en() ? 1 : 0];
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), KN = S.KN, tactileEcran = !!(window.matchMedia && matchMedia("(pointer: coarse)").matches);
  const ETOILE = '<svg class="etoile" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.8 5.9 6.4.9-4.7 4.5 1.2 6.4L12 17.4l-5.7 3.1 1.2-6.4L2.8 9.6l6.4-.9z"/></svg>';
  const etoiles = n => '<span class="etoiles" role="img" aria-label="' + n + ' / 3">' + [1, 2, 3].map(i => '<i class="' + (i <= n ? "on" : "") + '">' + ETOILE + "</i>").join("") + "</span>";
  const chrono = t => { const m = Math.floor(t / 60), s = t - m * 60; return m + ":" + (s < 10 ? "0" : "") + s.toFixed(1); };
  let gaz = 0, joy = null, action = false, scene = null;

  // RIB choisi : un des trois prêts, ou le zod du Brand Gazeau
  const listeRibs = () => Object.keys(D.ribs).concat("moi");
  function ribChoisi(k) {
    k = k || ST.equipe.rib; const r = D.ribs[k]; if (r) return { k, nom: nom(r.nom), sous: nom(r.sous), zod: r.zod, charges: r.charges };
    return { k: "moi", nom: "Brand Gazeau", sous: L2("Ton zod du garage", "Your RIB from the garage"), zod: ILCA.semirigide.normaliserZod(ST.zod), charges: [] };
  }

  // ---------------------------------------------------------------- début de partie (appelé par construire)
  // o = { x, z, cap, estEau } : position de base (près du comité, ou zone de départ du lieu)
  function demarrer(j, o) {
    const id = D.epreuves[j.cfg.epreuve] ? j.cfg.epreuve : "libre", rib = ribChoisi(j.cfg.rib), V = ILCA.vent;
    const libre = (x, z) => o.estEau(x, z) && V.distCote(j.vent.R, x, z) > 45;
    let cap = o.cap;
    if (!j.C) {   // pas de régate : cap vers l'eau la plus dégagée
      let best = -1; for (let a = 0; a < 24; a++) { const b = a * Math.PI / 12, m = Math.min(...[200, 400, 650].map(d => { const x = o.x + Math.sin(b) * d, z = o.z - Math.cos(b) * d; return o.estEau(x, z) ? Math.min(600, V.distCote(j.vent.R, x, z)) : 0; })) + 20 * Math.cos(b - o.cap); if (m > best) { best = m; cap = b; } }
    }
    const E = EQ.creerEpreuve(id, { x: o.x, z: o.z, cap, libre, rnd: j.rnd, marques: j.C ? tourDeFlotte(j.C) : [] });
    const Z = EQ.creerRib({ x: o.x, z: o.z, cap: E.depart.cap, zod: rib.zod, charges: rib.charges });
    j.semi = { Z, V: R.ajouterSemi({ zod: ILCA.semirigide.normaliserZod(rib.zod), sansJury: true }) };
    j.eq = { E, W: EQ.creerSillage(), rib, sec: 0, tAide: 0, laboure: 0, contacts: {} };
    if (id === "approche") E.cibles.forEach((c, i) => ajouterPanne(j, c, i));
    gaz = 0; joy = null; action = false; placerGaz(); viderScene();
    if (E.portes.length) scene = creerPortes(E.portes);
    $("eqRes").hidden = true;
  }
  // patrouille : un tour qui passe dehors, puis traverse le milieu de la flotte, puis revient derrière le comité
  function tourDeFlotte(C) {
    const M = C.mk, u = C.u, p = C.p, m = M["1"] || Object.values(M)[0], c = M.C, l = (m.x - c.x) * u.x + (m.z - c.z) * u.z, lat = (m.x - c.x) * p.x + (m.z - c.z) * p.z;
    const pt = (a, b) => ({ x: c.x + u.x * a * l + p.x * (lat * a + b), z: c.z + u.z * a * l + p.z * (lat * a + b) });
    return [pt(0.35, 110), pt(1, 90), pt(1.12, -60), pt(0.5, -25), pt(-0.12, -130)];
  }
  // ILCA arrêté : voile qui faseye, il dérive doucement
  function ajouterPanne(j, c, i) {
    const w = j.vent.a(c.x, c.z), s = S.nouveauBateau({ serie: "ILCA 6", x: c.x, z: c.z, cap: w.dir + (i % 2 ? 62 : -62), v: 0.2 }); s.id = "panne" + i; s.rappelMax = 0.4; s.coteBome = i % 2 ? 1 : -1;
    const n = ["FRA", "ITA", "GBR", "ESP"][i % 4], num = String(180000 + Math.floor(j.rnd() * 39000)), e = { s, id: s.id, nom: num, numero: num, nation: n, gilet: ST.GILETS[(i * 2 + 1) % ST.GILETS.length], poids: ILCA.physique.poidsMarin, panne: { cap: s.cap, t: i * 2 } };
    e.V = R.ajouterBateau(Object.assign({ serie: "ILCA 6", numero: num, nation: n, gilet: e.gilet, id: i + 1 }, ST.drapeau(n))); j.flotte.push(e);
  }
  function pasPanne(e, dt, w, mer) {
    const s = e.s, p = e.panne, x = s.x, z = s.z; p.t += dt;
    S.pas(s, dt, { barre: 0, ecoute: 0, assiste: false }, w, mer, { poids: e.poids });
    const d = w.dir * Math.PI / 180, v = 0.014 * w.force * KN + 0.08;
    const c = ILCA.jeu.partie.vent.courant(x, z);   // le courant emmène l'ILCA comme le RIB
    s.vx = -Math.sin(d) * v + c.x; s.vz = Math.cos(d) * v + c.z; s.x = x + s.vx * dt; s.z = z + s.vz * dt; s.v = 0.15; s.sog = v; s.omega = 0; s.cap = p.cap + 0.14 * Math.sin(p.t * 0.35); s.ecoute = 0;
    if (s.chavire) { s.chavire = 0; s.th = 0; s.thd = 0; } s.evts.length = 0;
  }

  // ---------------------------------------------------------------- un pas de calcul (120 Hz)
  // c = { keys, barre, estEau, vibrer, hail }
  function pas(j, dt, c) {
    const q = j.eq, Z = j.semi.Z, E = q.E, vent = j.vent, SR = ILCA.semirigide, k = c.keys;
    if (k.ArrowUp || k.ArrowDown) { let n = clamp(gaz + (k.ArrowUp ? 1 : -1) * dt * 1.1, -1, 1); if (gaz * n < 0 || (gaz && Math.abs(n) < 0.004)) { n = 0; q.cran = 0.25; } if (!(q.cran > 0) || n * gaz !== 0) gaz = n; else gaz = 0; }
    q.cran = Math.max(0, (q.cran || 0) - dt);
    if (Math.abs(gaz) > 0.1) aideVue("gaz"); const vol = joy != null ? Math.sign(joy) * Math.pow(Math.abs(joy), 1.3) : c.barre; if (Math.abs(vol) > 0.3 && Z.v > 2) aideVue("barre");
    if (!j.tMerF || j.t - j.tMerF > 1) { j.merF = SR.merFormee(j.mer); j.tMerF = j.t; }
    const w = vent.a(Z.x, Z.z), wd = w.dir * Math.PI / 180, wv = w.force * KN; Z.TWS = w.force; Z.TWA = S.wrap180(w.dir - Z.cap * 180 / Math.PI); j.ventLocal = w;
    const px = Z.x, pz = Z.z, nez = Z.P.long / 2;
    SR.pas(Z, { gaz, volant: vol }, dt, { surface: R.surface, t: j.t + dt, mer: j.merF, courant: vent.courant(Z.x, Z.z), vent: { x: -Math.sin(wd) * wv, z: Math.cos(wd) * wv } });
    if (!c.estEau(Z.x + Math.sin(Z.cap) * nez, Z.z - Math.cos(Z.cap) * nez)) { if (Math.abs(Z.v) > 2) { Z.evts.push({ k: "touche" }); } Z.x = px; Z.z = pz; Z.v = Math.min(Z.v, 0) * 0.5; Z.lat = 0; }
    j.moi.s.x = Z.x; j.moi.s.z = Z.z;   // les risées naissent autour du bateau du joueur (invisible ici)
    // voiliers : on se touche par les bordés ; doucement ça glisse, trop vite c'est un choc
    const flotte = j.flotte.filter(e => !e.joueur);
    for (const e of flotte) {
      const dx = e.s.x - Z.x, dz = e.s.z - Z.z; if (dx * dx + dz * dz > 100) continue;
      const g = EQ.ecartCoques(Z, e.s); if (g.d >= 0) continue;
      const evx = e.s.vx || 0, evz = e.s.vz || 0, vn = (Z.vx - evx) * g.nx + (Z.vz - evz) * g.nz, fx = Math.sin(Z.cap), fz = -Math.cos(Z.cap);
      Z.x += g.nx * g.d * 0.75; Z.z += g.nz * g.d * 0.75; e.s.x -= g.nx * g.d * 0.25; e.s.z -= g.nz * g.d * 0.25;
      if (vn > 0) { Z.v -= vn * (g.nx * fx + g.nz * fz) * 0.9; Z.lat -= vn * (-g.nx * fz + g.nz * fx) * 0.9; }
      if (vn > D.epreuves.approche.choc && !(j.t - (q.contacts[e.id] || -9) < 2)) {
        q.contacts[e.id] = j.t; E.chocs++; Z.evts.push({ k: "touche" }); EQ.secouer(e.s, Math.min(1.3, vn / 3)); c.hail(e.numero + " : " + L2("Hé, doucement !", "Hey, easy!"));
      }
    }
    if (j.C) for (const id in j.C.mk) { const m = j.C.mk[id], dx = Z.x - m.x, dz = Z.z - m.z, d = Math.hypot(dx, dz), rr = (id === "C" ? 6 : 2.2) + 1.6; if (d < rr && d > 0.01) { Z.x = m.x + dx / d * rr; Z.z = m.z + dz / d * rr; if (!Z.touche) { Z.v *= 0.5; Z.evts.push({ k: "touche" }); } Z.touche = 0.6; } }
    if (Z.touche) Z.touche = Math.max(0, Z.touche - dt);
    // sillage (15 fois par seconde suffisent)
    q.tS = (q.tS || 0) + dt;
    if (q.tS > 0.066) {
      q.tS = 0;
      for (const h of EQ.majSillage(q.W, Z, j.t, flotte)) { EQ.secouer(h.s, h.force); if (E.etat !== "fini") E.secoues++; const e = j.parId[h.id]; if (e && Math.hypot(h.s.x - Z.x, h.s.z - Z.z) < 160) c.hail(e.numero + " : " + (h.force > 0.6 ? L2("Ta vague m'a arrêté !", "Your wake stopped me!") : L2("Ralentis, tu fais des vagues", "Slow down, mind your wake"))); }
    }
    q.laboure = EQ.creuxSillage(Z) > D.sillage.creux * 0.55 && gaz > 0.15 ? q.laboure + dt : 0;
    EQ.majEpreuve(E, Z, dt, { bateaux: flotte.filter(e => e.panne), action: action || !!k.Space });
    while (E.evts.length) evenement(j, E, E.evts.shift(), c);
  }
  function evenement(j, E, e, c) {
    const t = ILCA.partie.toast, son = ILCA.son;
    if (e.k === "porte" || e.k === "point") { son.ding(e.n % 3 === 0 ? 1 : 0); c.vibrer(25); }
    if (e.k === "rate") { t(L2("Porte manquée, + 5 s", "Missed gate, + 5 s")); c.vibrer([60, 40, 60]); }
    if (e.k === "bouee") { son.contact(0.4); c.vibrer(60); }
    if (e.k === "tenu") { t(L2("Bien accosté", "Nicely done") + " · " + e.n + " / " + E.cibles.length); son.ding(1); c.vibrer([30, 40, 30]); }
    if (e.k === "fini") { son.ding(2); c.vibrer([60, 60, 120]); setTimeout(() => { if (ILCA.partie.J === j) resultat(j); }, 1300); }
  }
  // bouton d'action : tenir l'ILCA à couple, sinon coup de corne
  function appui(v) {
    const j = ILCA.partie.J; action = v; if (!v || !j || !j.eq || j.pause) return;
    if (!j.eq.E.prise && j.t - (j.eq.tCorne || -9) > 1.2) { j.eq.tCorne = j.t; ILCA.son.corne(1); }
  }
  const pointMort = () => { gaz = 0; placerGaz(); };

  // ---------------------------------------------------------------- balises : rouge (cylindre) à gauche, verte (cône) à droite
  function viderScene() { if (scene) { R.scene.remove(scene.g); scene.g.traverse(q => { if (q.isMesh) { q.geometry.dispose(); q.material.dispose(); if (q.dispose) q.dispose(); } }); scene = null; } }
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
  // à chaque image, avant le rendu
  function image(j, t) {
    if (scene) majPortes(t);
    const v = EQ.viseeEpreuve(j.eq.E, j.semi.Z); R.marquerCible(v);
    if (v && R.cibleG) { const d = Math.hypot(v.x - j.semi.Z.x, v.z - j.semi.Z.z); R.cibleG.scale.setScalar(clamp(d / 70, 0.85, 2.6)); }
  }
  function apres(j) { for (const e of j.semi.Z.evts) if (e.k === "ventilation" && j.t - (j.eq.tVent || -99) > 8) { j.eq.tVent = j.t; ILCA.partie.toast(L2("L'hélice aspire de l'air", "The prop is sucking air")); } }

  // ---------------------------------------------------------------- affichage (10 fois par seconde)
  const aides = ST.equipe.aides;
  function aideVue(k) { if (!aides[k]) { aides[k] = 1; ST.sauverEquipe(); } }
  function texteAide(j) {
    const q = j.eq, E = q.E, Z = j.semi.Z, v = EQ.viseeEpreuve(E, Z), d = v ? Math.hypot(v.x - Z.x, v.z - Z.z) : 1e9;
    if (E.etat === "fini") return "";
    if (!aides.gaz) return tactileEcran ? L2("Monte la manette à droite pour avancer", "Push the lever on the right to go") : L2("Flèche haut pour avancer, X pour le point mort", "Up arrow to go, X for neutral");
    if (!aides.barre && Z.v > 1.5) return tactileEcran ? L2("Glisse le pouce à gauche pour tourner", "Slide your left thumb to steer") : L2("Flèches gauche et droite pour tourner", "Left and right arrows to steer");
    if (E.id === "approche") {
      if (E.prise) return E.prise.pret ? (tactileEcran ? L2("Garde le doigt sur Tenir", "Keep holding the button") : L2("Garde Espace appuyé pour tenir le bateau", "Hold Space to grab the boat")) : L2("Encore trop vite pour l'attraper", "Still too fast to grab it");
      if (d < 45 && Z.v > 3.5) return L2("Ralentis, arrive presque arrêté", "Slow down, come in almost stopped");
      if (d < 14) return L2("Mets-toi bord à bord", "Come alongside");
    }
    if (q.laboure > 3 && j.flotte.some(e => !e.joueur && Math.hypot(e.s.x - Z.x, e.s.z - Z.z) < 90)) return L2("Grosse vague à cette vitesse : ralentis, ou plane franchement", "Big wake at this speed: slow right down, or get on the plane");
    if (gaz < 0.05 && Math.abs(joy || 0) > 0.6 && Z.v > 4 && !aides.sansGaz) { q.sg = (q.sg || 0) + 1; if (q.sg > 40) aideVue("sansGaz"); return L2("Sans gaz, un hors-bord ne tourne presque pas", "Off the throttle, an outboard barely steers"); }
    if (E.id === "slalom" && E.etat === "attente") return L2("Le chrono part à la première porte", "The clock starts at the first gate");
    return "";
  }
  function hud(j) {
    const q = j.eq, E = q.E, Z = j.semi.Z, v = EQ.viseeEpreuve(E, Z);
    $("spd").innerHTML = (Z.sog / KN).toFixed(1).replace(".", en() ? "." : ",") + " <small>" + ILCA.t("nds") + "</small>";
    $("info").textContent = q.rib.nom + " · " + ILCA.t("vent") + " " + Math.round(j.ventLocal.force) + " " + ILCA.t("nds");
    const n = E.id === "slalom" ? E.portes.length : E.id === "approche" ? E.cibles.length : E.points.length;
    let txt = E.id === "libre" ? "" : (E.id === "slalom" ? L2("Porte", "Gate") : E.id === "approche" ? L2("Bateau", "Boat") : L2("Point", "Point")) + " " + Math.min(n, E.i + 1) + " / " + n;
    if (E.etat === "fini") txt = L2("Terminé", "Done"); else if (v) txt += " · " + Math.round(Math.hypot(v.x - Z.x, v.z - Z.z)) + " m";
    ecrire("eqTxt", txt); ecrire("eqChr", E.id === "libre" ? "" : chrono(E.t)); $("eqChr").classList.toggle("tard", E.t > (E.o.temps || 1e9)); $("eqTop").hidden = E.id === "libre";
    const f = $("eqFl"); f.style.display = v ? "" : "none"; if (v) f.style.transform = "rotate(" + S.wrap180((Math.atan2(v.x - Z.x, -(v.z - Z.z)) - Z.cap) * 180 / Math.PI).toFixed(0) + "deg)";
    const a = texteAide(j); ecrire("eqAide", a); $("eqAide").hidden = !a;
    const b = $("eqAct"), pr = E.prise; ecrire("eqActT", pr ? L2("Tenir", "Hold") : L2("Corne", "Horn")); b.classList.toggle("pret", !!(pr && pr.pret)); b.classList.toggle("on", action);
    $("eqActA").style.strokeDashoffset = String(100 - 100 * clamp(E.tenue / (E.o.tenue || 1), 0, 1));
    placerGaz();
  }
  function ecrire(id, t) { const e = $(id); if (e.textContent !== t) e.textContent = t; }
  // carte : balises et point visé. X, Z : mètres -> pixels
  function carte(j, g, X, Z) {
    const E = j.eq.E, C = D.couleurs, rond = (p, c, r) => { g.fillStyle = c; g.beginPath(); g.arc(X(p.x), Z(p.z), r, 0, 7); g.fill(); };
    for (const p of E.portes) if (!p.fait) { rond(p.b, C.babord, 2); rond(p.t, C.tribord, 2); }
    const v = EQ.viseeEpreuve(E, j.semi.Z); if (v) { g.strokeStyle = C.cible; g.lineWidth = 2; g.beginPath(); g.arc(X(v.x), Z(v.z), 7, 0, 7); g.stroke(); }
  }
  const pointsCarte = j => { const E = j.eq.E; return E.portes.length ? [E.portes[0], E.portes[E.portes.length - 1]] : E.cibles.concat(E.points); };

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

  // ---------------------------------------------------------------- écran du mode : choix du RIB et des épreuves
  const cfgDe = ep => Object.assign({}, ST.course, { mode: "equipe", epreuve: ep, rib: ST.equipe.rib, serie: "ILCA 6", format: "flotte", equipes: 0, jeu: "", manchesEau: 1, tours: 2, procedure: 1, parcours: "trapeze", longueur: 300, flotte: D.epreuves[ep].flotte || 0, adversaires: null });
  const partir = ep => ILCA.ui.lancer(cfgDe(ep));
  function barre(t, k, v) { return '<div class="eqSt"><span>' + t + '</span><i><b style="width:' + Math.round(clamp(k, 0.05, 1) * 100) + '%"></b></i><em>' + v + "</em></div>"; }
  function ecran() {
    const r = ribChoisi(), m = EQ.mesurer(r.zod, r.charges), vg = x => en() ? x : x.replace(".", ",");
    $("eqNom").textContent = r.nom; $("eqSous").textContent = r.sous;
    $("eqImg").style.backgroundImage = R.portraitZod ? "url(" + R.portraitZod(ILCA.semirigide.normaliserZod(r.zod), 560, 300) + ")" : "";
    $("eqStats").innerHTML = barre(L2("Vitesse", "Speed"), m.pointe / 62, Math.round(m.pointe) + " " + ILCA.t("nds")) + barre(L2("Départ", "Launch"), 1.15 - m.tPlane / 8, m.tPlane > 40 ? L2("ne plane pas", "won't plane") : L2("plane en ", "planes in ") + vg(m.tPlane.toFixed(1)) + " s") + barre(L2("Virage", "Turning"), 1.1 - m.rayon / 32, L2("rayon ", "radius ") + Math.round(m.rayon) + " m") + barre(L2("Poids", "Weight"), m.masse / 2600, Math.round(m.masse) + " kg");
    const L = $("eqListe"); L.innerHTML = "";
    for (const k of D.ordre) {
      const e = D.epreuves[k], b = document.createElement("button"), n = ST.equipe.etoiles[k] || 0, t = ST.equipe.temps[k];
      b.innerHTML = '<span class="tx"><b></b><small></small></span>' + (k === "libre" ? "" : etoiles(n)); b.querySelector("b").textContent = nom(e.nom); b.querySelector("small").textContent = nom(e.sous) + (t ? " · " + chrono(t) : ""); b.onclick = () => partir(k); L.appendChild(b);
    }
  }
  function changerRib(d) { const L = listeRibs(), i = Math.max(0, L.indexOf(ST.equipe.rib)); ST.equipe.rib = L[(i + d + L.length) % L.length]; ST.sauverEquipe(); ecran(); }
  function ouvrir() { ILCA.ui.montrer("m_equipe"); for (const [id, t] of [["eqTitre", L2("Équipe technique", "Support crew")], ["eqRetour", ILCA.t("Retour")]]) $(id).textContent = t; ecran(); }

  // résultat : une étoile par critère (rapidité, douceur, zéro dégât)
  function resultat(j) {
    const E = j.eq.E, Q = ST.equipe, id = E.id, best = Q.temps[id], rec = !best || E.t < best;
    Q.etoiles[id] = Math.max(Q.etoiles[id] || 0, E.etoiles); if (rec) Q.temps[id] = +E.t.toFixed(1); ST.sauverEquipe();
    $("eqRNom").textContent = nom(E.o.nom); $("eqREt").innerHTML = etoiles(E.etoiles); $("eqRT").textContent = chrono(E.t); $("eqRB").textContent = rec ? L2("Ton meilleur temps", "Your best time") : L2("Record ", "Best ") + chrono(best);
    const tx = { temps: c => L2("Moins de ", "Under ") + chrono(E.o.temps).replace(/\.0$/, ""), portes: c => c.ok ? L2("Toutes les portes", "Every gate") : c.n + " " + L2(c.n > 1 ? "portes manquées" : "porte manquée", c.n > 1 ? "missed gates" : "missed gate"), bouees: c => c.ok ? L2("Aucune bouée touchée", "No buoy hit") : c.n + " " + L2(c.n > 1 ? "bouées touchées" : "bouée touchée", c.n > 1 ? "buoys hit" : "buoy hit"),
      secousses: c => c.ok ? L2("Aucun voilier secoué", "No sailboat shaken") : c.n + " " + L2(c.n > 1 ? "voiliers secoués par ta vague" : "voilier secoué par ta vague", c.n > 1 ? "boats shaken by your wake" : "boat shaken by your wake"), chocs: c => c.ok ? L2("Aucun choc", "No bump") : c.n + " " + L2(c.n > 1 ? "chocs" : "choc", c.n > 1 ? "bumps" : "bump") };
    $("eqRC").innerHTML = E.criteres.map(c => '<li class="' + (c.ok ? "ok" : "") + '">' + ETOILE + "<span>" + tx[c.k](c) + "</span></li>").join("");
    const i = D.ordre.indexOf(id), suiv = D.ordre[i + 1]; $("eqRSuiv").hidden = !suiv; if (suiv) { $("eqRSuiv").textContent = nom(D.epreuves[suiv].nom); $("eqRSuiv").onclick = () => partir(suiv); }
    $("eqRRe").textContent = L2("Rejouer", "Replay"); $("eqRRe").onclick = () => partir(id); $("eqRRet").textContent = L2("Autre RIB", "Other RIB"); $("eqRRet").onclick = async () => { await ILCA.ui.quitter(); ouvrir(); };
    ILCA.ui.montrer("eqRes");
  }
  $("bEquipe").onclick = ouvrir; $("eqRetour").onclick = () => ILCA.ui.accueil(); $("eqPrec").onclick = () => changerRib(-1); $("eqSuiv").onclick = () => changerRib(1);

  ILCA.equipeJeu = { demarrer, pas, pasPanne, image, apres, hud, carte, pointsCarte, appui, pointMort, viderScene, ouvrir, resultat, get gaz() { return gaz; }, commander(g, v) { gaz = g; joy = v; }, tenir(v) { action = v; } };
})();
