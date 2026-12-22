// =====================================================================
// PARTIE : monde (lieu, vent, mer), course, flotte IA, joueur, arbitrage,
// commandes, affichage tête haute, boucle. Les menus sont dans ui.js.
// =====================================================================
{
  const ILCA = window.ILCA, S = ILCA.sim, R = ILCA.rendu, ST = ILCA.stock;
  const $ = id => document.getElementById(id);
  const T = s => ILCA.t(s), TR = s => ILCA.tr(s);
  const { clamp, D2R, R2D } = S;
  const vibrer = ms => { if (ILCA.haptique) ILCA.haptique(ms); else if (ST.options.vibrations && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) {} };

  let J = null;            // partie en cours
  let lieuRendu = null;    // lieu affiché par le rendu

  // ---------------------------------------------------------------
  // Création d'une partie
  // cfg = copie de ST.course + mode ; reel = conditions réelles (ou null)
  // ---------------------------------------------------------------
  function construire(cfg, reel) {
    { const en = document.getElementById("entracte"); if (en) en.hidden = true; }   // entracte de la régate précédente
    const base = ILCA.lieux[cfg.lieu] || ILCA.lieux.garda;
    const lieu = Object.assign({}, base);
    if (reel && reel.maree && base.maree) lieu.maree = Object.assign({}, base.maree, reel.maree, { courantMax: base.maree.courantMax * Math.min(2, reel.maree.marnage / base.maree.marnage) });
    if (lieuRendu !== cfg.lieu) { R.setLieu(lieu); lieuRendu = cfg.lieu; }
    const serie = cfg.serie || ST.profil.serie || "ILCA 6";
    R.setModele(serie);   // planche iQFoil ou ILCA pour le joueur
    { const RS = ILCA.regleSerie(serie); if (RS.resume && cfg.mode !== "equipe") setTimeout(() => { if (J && J.cfg === cfg) bandeau(T(RS.resume)); }, 3000); }   // règles propres à la série (annexe B, F)
    R.lieuCle = cfg.lieu;   // bouées selon le spot
    const heure = reel && reel.heure != null ? reel.heure : cfg.heure;
    const sansRegime = !lieu.regimes && !lieu.journees;
    const vent = ILCA.vent.creer(lieu, {
      heure, graine: cfg.graine || ((Math.random() * 1e9) | 0), journee: cfg.journee,
      forceImposee: !reel && (cfg.vent === "impose" || sansRegime) ? cfg.force : null,
      dirImposee: !reel && (cfg.vent === "impose" || sansRegime) ? cfg.dir : null, reel
    });
    const j = {
      cfg, mode: cfg.mode, lieu, vent, serie, mer: [], merCle: "", C: null, A: ILCA.regles.creerArbitre(),
      flotte: [], t: 0, pause: false, protets: [], juryTxt: [], incJoueur: null, tProtestable: -99, autreProt: null,
      auto: null, toursAuto: false, ventLocal: { dir: 0, force: 10 }, echoue: false, fini: false, accel: 1, tFin: 0,
      hails: {}, stats: { vHist: [], virement: null, zone: null }, rnd: mulberry(((cfg.graine || Math.random() * 1e9) | 0) * 7 + 3), reel
    };
    // multijoueur : même vent que le serveur (même graine, puis ses risées et grains), parcours envoyé par le serveur
    const net = cfg.net || null;
    if (net) { j.multi = true; j.net = net; j.jury = !!net.jury; j.spectateur = !!net.spect && !net.jury; vent.appliquer(net.vent); ILCA.reseau.vider(); }
    if (cfg.mode === "equipe") j.jury = j.equipeT = true;   // Équipe technique (js/equipejeu.js) : on pilote le RIB d'assistance
    if (ILCA.equipeJeu) ILCA.equipeJeu.viderScene();
    if (cfg.zodSolo && !net) j.jury = true;   // Brand Gazeau > Essayer : je pilote mon zod pendant une régate de bots
    J = j;
    { const bv = document.getElementById("bVmg"); if (bv) bv.classList.remove("on"); }
    majMer(true);
    R.setHeure(vent.heure());
    const jr = lieu.journees && (lieu.journees[cfg.journee] || Object.values(lieu.journees)[0]);
    R.setCiel(reel && reel.ciel != null ? reel.ciel : jr && jr.ciel != null ? jr.ciel : lieu.ciel != null ? lieu.ciel : ILCA.palette(lieu.ambiance).nuages,
      (reel && reel.nuages) || (jr && jr.nuages) || null);   // couches de nuages : météo réelle, sinon la journée (lieux.js), sinon déduites
    R.setBrouillard(reel && reel.visibilite != null && reel.visibilite < 8000 ? reel.visibilite : null);   // brouillard : météo réelle seulement
    // course
    if (!["libre", "entr-virement", "chat", "survie"].includes(j.mode) && !(j.equipeT && !cfg.flotte)) { creerCourse(); if (j.equipeT) j.C.t = -6; }
    else { j.C = null; R.viderCourse(); }
    // joueur
    const wdir = vent.base().dir, u = j.C ? j.C.u : { x: Math.sin(wdir * D2R), z: -Math.cos(wdir * D2R) };
    const c0 = j.centre || lieu.depart || { x: 0, z: 0 };
    // départ : on démarre assez près de la ligne pour ne pas attendre (procédure courte = plus près)
    // départ : on démarre à 10-15 m du bateau comité, juste avant le signal d'attention (Charles)
    const dDep = j.C ? 40 : 220;
    let x0 = c0.x - u.x * dDep, z0 = c0.z - u.z * dDep;
    if (j.C && j.C.mk.C) { const mc = j.C.mk.C, pp = j.C.p; x0 = mc.x - u.x * 11 - pp.x * 7; z0 = mc.z - u.z * 11 - pp.z * 7; if (!estEau(x0, z0)) { x0 = c0.x - u.x * dDep; z0 = c0.z - u.z * dDep; } }
    const monId = net ? net.equipierDe || net.toi : null;   // équipier : on est à bord du bateau de son barreur
    const maPlace = net && (net.flotte.find(f => f.id === monId) || {}).place;
    if (maPlace) { x0 = maPlace.x; z0 = maPlace.z; }
    const B = S.nouveauBateau({ serie, x: x0, z: z0, cap: maPlace ? maPlace.cap : wdir - 45, v: 2.2 });
    B.id = "moi"; B.rappelMax = 1; B.ecoute = 0.9;
    if (ST.options.regl === "manuel" && ST.options.voile) Object.assign(B.reg, ST.options.voile);
    const moi = { s: B, id: "moi", nom: ST.profil.nom, numero: ST.profil.numero, nation: ST.profil.nation, gilet: ST.profil.gilet, joueur: true };
    if (j.C) { moi.P = ILCA.course.inscrire(j.C, "moi", ST.profil.nom); B.fiche = moi.P; if (j.jury) moi.P.statut = "jury"; if (j.spectateur) moi.P.statut = "spect"; }
    j.moi = moi; j.flotte.push(moi);
    // jury : semi-rigide piloté, mouillé sous le vent du comité
    R.viderSemis(); j.semisD = {}; if (SONO.m) jouerSono(null);
    document.body.classList.toggle("jury", !!j.jury); $("juryHud").hidden = !j.jury || !!j.equipeT; document.body.classList.toggle("equipeT", !!j.equipeT); $("eqHud").hidden = !j.equipeT;
    document.body.classList.toggle("spectateur", !!j.spectateur); majRoue(!!j.spectateur);   // spectateur venu par le lien « regarder » : pas de bateau, il suit la course et réagit
    if (j.jury) {
      const mc = j.C ? j.C.mk.C : { x: x0, z: z0 }, pp = j.C ? j.C.p : { x: -u.z, z: u.x };
      let xs = mc.x - u.x * 40 - pp.x * 15, zs = mc.z - u.z * 40 - pp.z * 15;
      if (!estEau(xs, zs)) { xs = x0; zs = z0; }
      if (j.cfg.jeu === "zod" && j.C && j.net) {   // course de zod : grille derrière la ligne, dans l'ordre du salon
        const N = ILCA.reseau, ids = ((N && N.salon && N.salon.joueurs) || []).filter(x => x.jury).map(x => x.id), k = Math.max(0, ids.indexOf(j.net.toi));
        const A = j.C.mk.C, B = j.C.mk.V, nL = j.C.nL, f = (k + 1) / (ids.length + 1);
        xs = B.x + (A.x - B.x) * f - nL.x * 30; zs = B.z + (A.z - B.z) * f - nL.z * 30;
        if (!estEau(xs, zs)) { xs = x0; zs = z0; }
        j.zodCourse = { circuit: ILCA.course.circuitZod(j.C), r: {} };
      }
      if (j.equipeT) j.semi0 = { x: xs, z: zs, cap: wdir * D2R, estEau };   // le RIB est posé plus bas, une fois la flotte construite
      else {
      const zc = ILCA.semirigide.normaliserZod(ST.zod);   // mon zod du garage
      j.semi = { Z: ILCA.semirigide.creer({ x: xs, z: zs, cap: j.zodCourse ? Math.atan2(j.C.nL.x, -j.C.nL.z) : wdir * D2R, zod: zc }), V: R.ajouterSemi({ zod: zc }) };
      document.body.classList.toggle("zodCourse", !!j.zodCourse);
      j.gazB = j.gazT = 0; j.cible = null; placerGaz(0, 0);
      }
    }
    j.ralenti = null; j.tRalenti = -99; if ($("ralLab")) $("ralLab").hidden = true;
    j.podium = null; if (R.retirerPodium) R.retirerPodium(); if ($("podium")) { $("podium").hidden = true; document.body.classList.remove("podiumOn"); }
    j.com = j.mode === "vitrine" || j.equipeT || j.mode.startsWith("entr") ? null : { tDernier: -99, etat: {}, legLeader: 1, leader: null, tLeader: -99, premierFait: false };
    j.tv = null;
    // bateaux à moteur qui passent (décor, chacun les siens en multi)
    j.moteurs = j.mode === "vitrine" || j.jury ? null : [];
    j.tMoteur = j.t + (ILCA.decorMoteurs ? ILCA.decorMoteurs.premier[0] + Math.random() * (ILCA.decorMoteurs.premier[1] - ILCA.decorMoteurs.premier[0]) : 1e9);
    j.clapot = null;
    // jury IA (Charles) : en solo, un semi-rigide du jury suit la course et siffle (drapeau rouge = 360° obligatoire)
    j.juryIA = null; j.aSiffler = [];
    if (!j.jury && !j.multi && j.C && j.mode !== "vitrine" && !j.mode.startsWith("entr")) {
      const mc = j.C.mk.C, pp = j.C.p;
      let xs = mc.x - u.x * 40 + pp.x * 25, zs = mc.z - u.z * 40 + pp.z * 25;
      if (!estEau(xs, zs)) { xs = x0; zs = z0; }
      j.juryIA = { Z: ILCA.semirigide.creer({ x: xs, z: zs, cap: wdir * D2R }), V: R.ajouterSemi(), ia: true };
    }
    R.setProfil(ST.visuelJoueur());
    // flotte IA
    R.viderFlotte(); if (R.viderSillage) R.viderSillage();
    // team race (solo) : toi + (n-1) équipiers bots contre n bots
    const nEq = j.mode === "regate" && !net ? (cfg.equipes | 0) : 0;
    const nIA = nEq ? 2 * nEq - 1 : j.mode === "chat" ? ILCA.modesFun.chat.bots : ["regate", "champ", "entr-depart", "survie", "equipe"].includes(j.mode) ? clamp(cfg.flotte | 0, 0, 19) : 0;
    const ids = cfg.adversaires || genererAdversaires(nIA, j.rnd);
    if (j.equipeT && ids[0]) Object.assign(ids[0], { nom: ST.profil.nom, numero: ST.profil.numero, nation: ST.profil.nation, gilet: ST.profil.gilet, niveau: 0.72 });   // le premier F50, c'est le tien
    const CE = ILCA.couleursEquipes;
    if (nEq) { j.equipes = nEq; j.moi.equipe = "A"; ids.slice(0, nIA).forEach((a, i) => { a.equipe = i < nEq - 1 ? "A" : "B"; a.gilet = CE[a.equipe].gilet; }); R.setProfil(Object.assign(ST.visuelJoueur(), { gilet: CE.A.gilet })); }
    const niv = ILCA.iaParams.niveaux[cfg.niveau] != null ? ILCA.iaParams.niveaux[cfg.niveau] : 0.5;
    ids.slice(0, nIA).forEach((a, i) => {
      const lat = (j.rnd() - 0.5) * ((j.C ? j.C.o.ligne : 150) + 160), bas = j.C ? 15 + j.rnd() * 55 : 90 + j.rnd() * 220;
      const p = j.C ? j.C.p : { x: -u.z, z: u.x };
      let x = c0.x - u.x * bas + p.x * lat, z = c0.z - u.z * bas + p.z * lat;
      if (!estEau(x, z)) { x = c0.x - u.x * bas; z = c0.z - u.z * bas; }
      const s = S.nouveauBateau({ serie, x, z, cap: wdir - 45 + (j.rnd() - 0.5) * 60, v: 1.8 });
      s.id = a.id; s.rappelMax = 1;
      const e = { s, id: a.id, nom: a.nom, numero: a.numero, nation: a.nation, gilet: a.gilet, equipe: a.equipe, poids: ILCA.physique.poidsMarin };
      e.I = ILCA.ia.creer(s, a.niveau != null ? a.niveau : niv, j.rnd);
      if (a.niveau == null) a.niveau = e.I.niv;
      if (j.C) { e.P = ILCA.course.inscrire(j.C, a.id, a.nom); s.fiche = e.P; }
      // bots : un sur trois a des skins (coque, liston, casquette, surtout communs)
      let sk = ""; if (ILCA.skins && j.rnd() < 0.35) { const Ls = ILCA.skins.liste.filter(x => ["coque", "liston", "casquette", "voile"].includes(x.cat) && (x.rar === "c" || x.rar === "r" || (x.rar === "e" && j.rnd() < 0.3))); sk = [0, 1].map(() => Ls[Math.floor(j.rnd() * Ls.length)].id).join(","); }
      e.V = R.ajouterBateau(Object.assign({ serie, numero: a.numero, nation: a.nation, gilet: a.gilet, skin: sk, id: i + 1 }, ST.drapeau(a.nation)));
      j.flotte.push(e);
    });
    j.adversaires = ids;
    if (j.equipeT) ILCA.equipeJeu.demarrer(j, j.semi0);
    // multijoueur : les autres bateaux (joueurs et bots du serveur), positions reçues du réseau
    if (net) net.flotte.forEach((f, i) => {
      if (f.id === net.toi || f.id === net.equipierDe) return;
      const s = S.nouveauBateau({ serie, x: f.place.x, z: f.place.z, cap: f.place.cap, v: 1.5 }); s.id = f.id; s.rappelMax = 1;
      const e = { s, id: f.id, nom: f.pseudo, numero: f.numero, nation: f.nation, gilet: f.gilet, distant: true, bot: f.bot, equipe: f.equipe };
      if (j.C) { e.P = ILCA.course.inscrire(j.C, f.id, f.pseudo); s.fiche = e.P; }
      e.V = R.ajouterBateau(Object.assign({ serie, numero: f.numero, nation: f.nation, gilet: f.gilet, gilet2: f.gilet2, skin: f.skin, id: i + 1 }, ST.drapeau(f.nation)));
      j.flotte.push(e);
    });
    if (net && net.equipes) {   // team race en multi
      j.equipes = net.equipes; const moiF = net.flotte.find(f => f.id === net.toi);
      if (moiF) { j.moi.equipe = moiF.equipe; R.setProfil(Object.assign(ST.visuelJoueur(), { gilet: ILCA.couleursEquipes[moiF.equipe].gilet })); }
    }
    if (j.mode === "chat") initChat(j, c0);
    else if (net && net.cfg && net.cfg.jeu === "chat") initChatMulti(j, net);
    if (j.mode === "survie" || (net && net.cfg && net.cfg.jeu === "survie")) initSurvie(j, net ? net.o.centre : c0);
    j.equipeDe = id => { const e = id === "moi" ? j.moi : j.parId && j.parId[id]; return e && e.equipe; };
    j.idServeur = id => id === "moi" && net ? net.equipierDe || net.toi : id;
    j.idLocal = id => net && (id === net.toi || id === net.equipierDe) ? "moi" : id;
    // à deux par bateau : j.equipier = id du barreur (on est équipier) ; j.duo = on barre avec un équipier (spi manuel)
    if (net) {
      j.equipier = net.equipierDe || null; j.actions = j.equipier ? net.actions || [] : null;   // postes de l'équipier (spi, pompe, surf, choquer)
      const fM = net.flotte.find(f => f.id === (net.equipierDe || net.toi)) || {};
      j.duo = !!fM.equipage && !j.equipier;
      if (fM.equipage && !j.equipier) R.setProfil(Object.assign(ST.visuelJoueur(), { gilet2: fM.gilet2 }));
      if (j.equipier) R.setProfil(Object.assign(ST.visuelJoueur(), ST.drapeau(fM.nation), { numero: fM.numero, nation: fM.nation, gilet: fM.gilet, gilet2: ST.profil.gilet }));   // à bord du bateau du barreur
      j.moi.s.spiManuel = !!fM.equipage;
      document.body.classList.toggle("equipier", !!j.equipier);
      document.body.classList.toggle("eqChoquer", !!(j.actions && j.actions.includes("choquer")));
      $("bSpi").hidden = !(j.equipier && j.actions.includes("spi") && ILCA.polaires[serie] && ILCA.polaires[serie].spi);
      const NR = { equipier: "Équipier", n1: "N1 (avant)", n2: "N2 (piano)", regleur: "Régleur spi", gv: "Grand-voile", gvAC: "Régleur de grand-voile", focAC: "Régleur de foc", cycliste: "Cycliste", barreur2: "Barreur bâbord", aileF50: "Régleur d'aile", volF50: "Contrôle du vol", grinder: "Grinder", strat: "Stratège" };
      if (fM.equipage) bandeau(j.equipier ? T("Ton poste") + " : " + (net.roles || []).map(r => T(NR[r] || r)).join(" + ") + " · " + T("le barreur pilote") : T(/^AC|^F50/.test(serie) ? "Tu barres, ton équipage règle les voiles et pédale pour le vol" : "Tu barres, ton équipage envoie le spi et règle"), "info");
    } else { document.body.classList.remove("equipier", "eqChoquer"); $("bSpi").hidden = true; j.actions = null; }
    j.parId = {}; j.flotte.forEach(e => j.parId[e.id] = e);
    j.etats = j.flotte.filter(e => !((j.jury || j.spectateur) && e.joueur)).map(e => e.s);   // le jury ne court pas : pas de voilier à lui sur l'eau
    // fantôme (contre-la-montre)
    j.cle = ST.cleParcours(Object.assign({}, cfg, { serie, longueur: j.C ? j.C.longueurReelle : cfg.longueur }));
    if (j.mode === "chrono") {
      const rec = ST.record(j.cle);
      if (rec && rec.trace && rec.trace.length > 4) j.fantome = { trace: rec.trace, t: rec.t, V: R.ajouterBateau({ serie, fantome: true, numero: "REC", nation: ST.profil.nation, gilet: 0xffffff, id: 99 }), s: null };
    }
    j.rec = ILCA.replay.creer(j);
    j.tracePerso = [];
    // affichage
    document.body.classList.toggle("manuel", ST.options.regl === "manuel");
    $("quick").hidden = true; $("bQuick").classList.remove("on");
    $("race").hidden = (!j.C || j.C.libre) && !j.chat && !j.surv; $("rNextT").textContent = ""; $("rFl").style.display = "none"; $("rNext").classList.remove("alerte"); $("rRang").innerHTML = ""; $("band").hidden = true; $("cap").hidden = true;
    $("classt").hidden = !(j.flotte.length > 1 && ST.options.classementVisible) || !!j.chat || !!j.surv || !!(j.C && j.C.libre);
    $("entrS").hidden = !j.mode.startsWith("entr");
    $("entrS").innerHTML = j.mode.startsWith("entr") ? T(j.mode === "entr-depart" ? "Mesures au coup de canon : distance à la ligne, vitesse, place sur la ligne." : j.mode === "entr-virement" ? "Vire ou empanne : le jeu mesure la vitesse perdue et les mètres perdus." : "Passages de bouées chronométrés dans le rayon de 25 m.") : "";
    $("bTours").hidden = true; $("bProt").hidden = true; $("hails").hidden = true; $("bSpect").hidden = true;
    $("bTalkie").hidden = !(cfg.mode === "multi" && window.MediaRecorder && navigator.mediaDevices);
    majQuick(); cBarre.place(0);
    fondCle = "";
    // faune du spot (mouettes, dauphins, pêcheur au mouillage) et bulletin météo du comité
    if (R.setFaune) R.setFaune(fauneDe(cfg.lieu, lieu), pecheurPos(j));
    if (j.C && !j.C.libre && cfg.mode !== "vitrine" && !j.equipeT && !j.equipier) setTimeout(() => { if (J === j && !j.fini) bulletinMeteo(j); }, 1800);
    return j;
  }
  function fauneDe(cle, lieu) {
    const F = ILCA.faune || {}; return Object.assign({}, F.defaut, (F.parType || {})[lieu.ambiance] || {}, (F.parLieu || {})[cle] || {});
  }
  // barque de pêche : au mouillage, à côté du parcours, sur l'eau
  function pecheurPos(j) {
    const c = j.C ? { x: (j.C.mk.C.x + j.C.mk.V.x) / 2, z: (j.C.mk.C.z + j.C.mk.V.z) / 2 } : j.centre || j.lieu.depart || { x: 0, z: 0 };
    const u = j.C ? j.C.u : { x: 0, z: -1 };
    for (const [k, sg] of [[380, 1], [380, -1], [520, 1], [250, -1]]) { const x = c.x - u.z * sg * k + u.x * 200, z = c.z + u.x * sg * k + u.z * 200; if (estEau(x, z)) return { x, z }; }
    return null;
  }
  // bulletin météo drôle du comité, à la VHF, avant le départ (Charles série 12)
  function bulletinMeteo(j) {
    const en = ST.profil.langue === "en", Cm = ILCA.commentateur && ILCA.commentateur[en ? "en" : "fr"]; if (!Cm || !Cm.bulletin) return;
    const b = j.vent.base(), f = Math.round(b.force), r = Math.round(b.force * (1 + 0.9 * ((b.rg && b.rg.rafales) || 0.15)));
    const noms = en ? ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"] : ["nord", "nord-est", "est", "sud-est", "sud", "sud-ouest", "ouest", "nord-ouest"];
    const d = noms[Math.round((((b.dir % 360) + 360) % 360) / 45) % 8];
    const mer = Cm.bulletinMer[f < 8 ? 0 : f < 14 ? 1 : f < 21 ? 2 : 3], tend = (Cm.bulletinTend || {})[j.vent.typeVent] || "";
    const fin = Cm.bulletinFin[Math.floor(Math.random() * Cm.bulletinFin.length)];
    const Sa = ILCA.saisonActive && ILCA.saisonActive(), txtS = Sa ? (en ? Sa.bulletinEn : Sa.bulletin) || "" : "";
    const txt = (txtS ? txtS + " " : "") + Cm.bulletin.replace("{d}", d).replace("{f}", f).replace("{r}", r).replace("{mer}", mer).replace("{tend}", tend) + " " + ((R.nuitN || 0) > 0.5 && Cm.bulletinNuit ? Cm.bulletinNuit + " " : "") + fin;
    if (ILCA.son.vhf) ILCA.son.vhf(txt, en ? "en" : "fr");
    if (ST.options.vhf !== false) bandeau(txt, "info");
  }

  function genererAdversaires(n, rnd) {
    const Q = ILCA.iaParams, noms = Q.noms.slice().sort(() => rnd() - 0.5), out = [];
    for (let i = 0; i < n; i++) {
      const nation = Q.nations[Math.floor(rnd() * Q.nations.length)];
      out.push({ id: "b" + (i + 1), nom: noms[i % noms.length], numero: String(100 + Math.floor(rnd() * 219800)), nation, gilet: Q.gilets[i % Q.gilets.length] });
    }
    return out;
  }
  function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  // Parcours mouillé face au vent moyen. Si une marque tombe à terre ou trop près du bord,
  // le comité raccourcit le parcours (comme en vrai).
  function creerCourse(garderCentre) {
    const j = J, cfg = j.cfg, vent = j.vent;
    if (j.net) {
      const C = ILCA.course.creer(Object.assign({}, j.net.o)); C.t = j.net.cT; C.longueurReelle = j.net.o.longueurReelle;
      C.libre = ["survie", "libre", "chat"].includes(j.net.cfg && j.net.cfg.jeu);   // balade / survie : pas de parcours
      if (C.libre) C.etat = "course";
      C.distant = true;   // changements de parcours décidés par le serveur (message "parcours")
      for (const h of j.net.parcours || []) ILCA.course.changerParcours(C, h.k, h.ang);
      j.centre = j.net.o.centre; j.C = C; if (C.libre) R.viderCourse(); else R.setCourse(C); j.versionRendue = C.version; return C;
    }
    const wdir = vent.base().dir, ok = p => ILCA.vent.estEau(vent.R, p.x, p.z) && ILCA.vent.distCote(vent.R, p.x, p.z) > 60;
    let type = cfg.parcours, tours = +cfg.tours, L = +cfg.longueur, proc = +cfg.procedure, pav = cfg.pavillon;
    if (j.mode === "entr-bouee") { type = "banane"; tours = 3; L = 260; proc = 1; pav = "P"; }
    if (j.mode === "entr-depart") { type = "banane"; tours = 1; L = 500; proc = 1; }
    // parcours assez près de la côte pour qu'elle compte dans la tactique (Charles) : on cherche, autour de la zone
    // de départ du lieu, un centre à ~distParcours m de la terre, de préférence avec la côte sur le côté du parcours
    let centre = j.lieu.depart || { x: 0, z: 0 };
    const CT = ILCA.physique.cote || {}, dVise = CT.distParcours || 520;
    if (garderCentre && j.centre) centre = j.centre;   // manche suivante : même zone de course (le comité remouille face au vent)
    else if (vent.R && dVise > 0 && j.mode !== "entr-bouee") {
      const D = ILCA.vent.distCote, wr = wdir * Math.PI / 180, ux = Math.sin(wr), uz = -Math.cos(wr);
      let best = null, bs = 1e9;
      for (let r = 0; r <= 5400; r += 150) for (let a = 0; a < 360; a += r ? 15 : 360) {
        const c = { x: centre.x + Math.sin(a * Math.PI / 180) * r, z: centre.z - Math.cos(a * Math.PI / 180) * r };
        if (!ILCA.vent.estEau(vent.R, c.x, c.z)) continue;
        const dc = D(vent.R, c.x, c.z);
        // la terre au vent ou sous le vent du parcours (marques trop près) : pénalité ; sur le côté : bonus
        const e = 60, gx = D(vent.R, c.x + e, c.z) - D(vent.R, c.x - e, c.z), gz = D(vent.R, c.x, c.z + e) - D(vent.R, c.x, c.z - e), gl = Math.hypot(gx, gz) || 1;
        const axe = Math.abs((gx * ux + gz * uz) / gl);   // 1 = côte au vent ou sous le vent, 0 = sur le côté
        const sc = Math.abs(dc - dVise) + axe * 250 + r * 0.05;
        if (sc < bs) { bs = sc; best = c; }
      }
      if (best) centre = best;
      // AC75 / AC40 / F50 : le parcours entier (3 fois plus long) doit tenir dans l'eau libre (js/moteur.js, partagé avec le serveur)
      centre = ILCA.moteur.centreLibre(vent.R, j.lieu.depart || { x: 0, z: 0 }, centre, { type, tours, longueur: L, procedure: proc, pavillon: pav, ventDir: wdir, serie: j.serie,
        nbBateaux: 1 + (["regate", "champ", "entr-depart"].includes(j.mode) ? +cfg.flotte : 0) });
    }
    j.centre = centre;
    let C;
    const BL = ILCA.physique.biaisLigne || [0, 0], biaisLigne = j.mode.startsWith("entr") ? 0 : +((j.rnd() < 0.5 ? -1 : 1) * (BL[0] + j.rnd() * (BL[1] - BL[0]))).toFixed(1);   // comité jamais parfait
    for (let k = 0; k < 14; k++) {
      C = ILCA.course.creer({ type, tours, longueur: L, procedure: proc, pavillon: pav, ventDir: wdir, centre, limite: ILCA.physique.limiteArrivee || 120,
        nbBateaux: 1 + (["regate", "champ", "entr-depart"].includes(j.mode) ? +cfg.flotte : 0), serie: j.serie,
        O: cfg.O === "oui" ? true : cfg.O === "non" ? false : "auto", biais: biaisLigne });
      if (Object.values(C.mk).every(ok)) break;
      L = Math.max(200, L * 0.85);
    }
    C.longueurReelle = Math.round(L);
    C.elim = cfg.jeu === "elim";   // élimination : le dernier à chaque bouée sort (en multi, c'est le serveur qui élimine)
    C.okPos = ok;   // changement de parcours : la bouée déplacée doit rester dans l'eau
    if (j.mode.startsWith("entr")) C.distant = true;   // pas de changement de parcours à l'entraînement
    j.C = C; R.setCourse(C); j.versionRendue = C.version;
    return C;
  }
  // Nouvelle procédure (entraînement aux départs) : même flotte, nouveau parcours face au vent
  function nouvelleProcedure(garderCentre) {
    const j = J;
    creerCourse(garderCentre);
    for (const e of j.flotte) { e.P = ILCA.course.inscrire(j.C, e.id, e.nom); e.s.fiche = e.P; e.s.fini = false; }
    if (j.jury && j.moi && j.moi.P) j.moi.P.statut = "jury";   // le pilote du semi-rigide ne court pas
    j.A = ILCA.regles.creerArbitre(); j.incJoueur = null; j.protets = []; j.juryTxt = []; j.autreProt = null;
    j.stats.departMesure = false;
  }

  // Mer : longueurs, directions et phases des vagues FIGÉES ; seule la hauteur suit le vent, en douceur.
  // (Recomposer la mer change toutes les phases d'un coup : les vagues et le bateau « se téléportaient ».)
  // On ne recompose que si le vent tourne de plus de 40° (bascule de régime, ex. Pelèr → Ora).
  function majMer(force) {
    const j = J; if (!j) return;
    const e = j.vent.vagues();
    const ecart = (a, b) => { let d = (a - b) % 360; if (d > 180) d -= 360; if (d < -180) d += 360; return Math.abs(d); };
    if (force || !j.merBase || ecart(e.ventDir || 0, j.merBase.ventDir || 0) > 40) {
      j.merBase = Object.assign({}, e);
      j.mer = S.composerMer(e);
      j.mer.forEach(c => { c.a0 = c.a; });
      j.merK = { clapot: 1, houle: 1 };
      R.setMer(j.mer);
      return;
    }
    // hauteur : rapproche doucement les amplitudes de la cible (≈ 10 s pour la moitié du chemin)
    const b = j.merBase, cible = { clapot: b.vagues > 0.01 ? e.vagues / b.vagues : 1, houle: b.houle > 0.01 ? (e.houle || 0) / b.houle : 1 };
    let change = false;
    for (const k of ["clapot", "houle"]) {
      const v = j.merK[k] + (Math.min(1.7, Math.max(0.4, cible[k])) - j.merK[k]) * 0.07;   // borné : vagues pas trop raides
      if (Math.abs(v - j.merK[k]) > 1e-4) { j.merK[k] = v; change = true; }
    }
    if (!change) return;
    for (const c of j.mer) c.a = c.a0 * j.merK[c.type || "clapot"];
    R.setMer(j.mer);
  }

  // Vent ressenti par un bateau : vent du lieu + dévent des autres
  function ventBateau(b) {
    const w = J.vent.a(b.x, b.z);
    if (J.etats && J.etats.length > 1) { const d = ILCA.regles.devent(b, J.etats, w.dir); if (d.perte > 0) return { dir: w.dir + d.refus, force: w.force * (1 - d.perte), rafale: w.rafale, devent: d.perte }; }
    return w;
  }
  const estEau = (x, z) => ILCA.vent.estEau(J.vent.R, x, z);

  // ---------------------------------------------------------------
  // Commandes
  // ---------------------------------------------------------------
  const keys = {};
  let barreTouch = null, barreKey = 0, ecouteBtn = 0, ecouteT0 = 0, pompeDemande = false, surfDemande = false;
  addEventListener("keydown", e => {
    if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return;
    if (document.body.classList.contains("menu")) { if (e.code === "Escape") ILCA.ui.echap(); return; }
    keys[e.code] = true;
    const k = e.code;
    if (J && J.equipeT) {   // équipe technique : flèches = barre et gaz, Espace = action, X = point mort
      if (k === "KeyC") changerVue();
      if (k === "Escape" || k === "KeyP") ILCA.ui.pause();
      if (k === "KeyM") toggleCarte();
      if (k === "KeyS") toggleSon();
      if (k === "Space" && !e.repeat) ILCA.equipeJeu.appui(true);
      if (k === "KeyX") ILCA.equipeJeu.pointMort();
      if (k === "KeyE" || k === "PageUp") ILCA.equipeJeu.ordre(1);   // radio : plus haut / plus bas
      if (k === "KeyD" || k === "PageDown") ILCA.equipeJeu.ordre(-1);
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(k)) e.preventDefault();
      return;
    }
    if (J && J.jury) {   // jury : flèches = volant et gaz, Espace = point mort, E / D = trim, R / V = drapeau, N = bateau suivant
      if (k === "KeyC") changerVue();
      if (k === "Escape" || k === "KeyP") ILCA.ui.pause();
      if (k === "KeyM") toggleCarte();
      if (k === "KeyS") toggleSon();
      if (k === "Space" && !e.repeat) { J.gazB = J.gazT = 0; placerGaz(0, 0); }
      if (k === "KeyR" && !e.repeat) drapeauJury("rouge");
      if (k === "KeyV" && !e.repeat) drapeauJury("vert");
      if (k === "KeyN" && !e.repeat) cibleSuivante();
      if (k === "KeyG" && !e.repeat) remorqueJury();
      if (k === "KeyK" && !e.repeat) moteursJury();
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(k)) e.preventDefault();
      return;
    }
    if (k === "KeyC") changerVue();
    if (k === "Escape" || k === "KeyP") ILCA.ui.pause();
    if (k === "KeyM") toggleCarte();
    if (k === "KeyS") toggleSon();
    if ((k === "Space" || k === "Enter") && !e.repeat) virer();
    if (k === "KeyT" && !e.repeat) tours();
    if (k === "KeyQ" && !e.repeat) pompeDemande = true;
    if (k === "KeyF" && !e.repeat) surfDemande = true;
    if (k === "KeyX" && !e.repeat) protester();
    if (k === "KeyE" && !e.repeat) $("hails").hidden = !$("hails").hidden;
    if (!$("hails").hidden && /^Digit[1-8]$/.test(k)) { $("hails").hidden = true; emote((J && J.spectateur ? ROUE_S : ROUE_J)[+k.slice(5) - 1]); }
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "Enter"].includes(k)) e.preventDefault();
  });
  addEventListener("keyup", e => { keys[e.code] = false; if (e.code === "Space" && J && J.equipeT) ILCA.equipeJeu.appui(false); });
  addEventListener("blur", () => { for (const k in keys) keys[k] = false; });

  function curseur(el, onVal) {
    const th = el.querySelector(".th"), PAD = 24, TH = 15;
    let id = null;
    const place = v => { const r = el.getBoundingClientRect(), rr = r.width - PAD; th.style.left = (PAD + (v + 1) / 2 * (rr - PAD) - TH) + "px"; };
    const fromEv = e => { const r = el.getBoundingClientRect(), rr = r.width - PAD; return clamp(((e.clientX - r.left) - PAD) / (rr - PAD) * 2 - 1, -1, 1); };
    el.addEventListener("pointerdown", e => { id = e.pointerId; el.setPointerCapture(id); const v = fromEv(e); place(v); onVal(v); e.preventDefault(); });
    el.addEventListener("pointermove", e => { if (e.pointerId !== id) return; const v = fromEv(e); place(v); onVal(v); });
    const fin = e => { if (e.pointerId !== id) return; id = null; onVal(null); };
    el.addEventListener("pointerup", fin); el.addEventListener("pointercancel", fin); el.addEventListener("lostpointercapture", fin);
    return { place, get actif() { return id !== null; } };
  }
  const cBarre = curseur($("helm"), v => { barreTouch = v; if (v != null && J) { J.auto = null; J.toursAuto = false; vmgOff(); } });

  // Barre au pouce (Charles, jeu simple) : on pose le pouce n'importe où sur la moitié gauche et on glisse
  // à gauche / à droite ; on lâche = barre au centre. Marche aussi à la souris sur PC.
  const zoneB = { id: null, x0: 0, actif: false };
  {
    const el = $("zoneBarre"), tr = $("zbTrace");
    const course = () => Math.max(70, Math.min(150, innerWidth * 0.15));   // px pour la barre à fond
    const maj = e => {
      const W = course(); let d = e.clientX - zoneB.x0;
      if (d > W) { zoneB.x0 = e.clientX - W; d = W; } else if (d < -W) { zoneB.x0 = e.clientX + W; d = -W; }   // le zéro suit le pouce
      barreTouch = d / W; tr.style.left = e.clientX + "px"; tr.style.top = e.clientY + "px";
    };
    el.addEventListener("pointerdown", e => {
      if (zoneB.id !== null) return;
      zoneB.id = e.pointerId; el.setPointerCapture(e.pointerId); zoneB.x0 = e.clientX; zoneB.actif = true; el.classList.add("on");
      maj(e); if (J) { J.auto = null; J.toursAuto = false; vmgOff(); } e.preventDefault();
    });
    el.addEventListener("pointermove", e => { if (e.pointerId === zoneB.id) maj(e); });
    const fin = e => { if (e.pointerId !== zoneB.id) return; zoneB.id = null; zoneB.actif = false; barreTouch = null; el.classList.remove("on"); };
    el.addEventListener("pointerup", fin); el.addEventListener("pointercancel", fin); el.addEventListener("lostpointercapture", fin);
  }
  // Bouton « Choquer » (Charles 22h54) : on le tient pour ralentir ou s'arrêter ; sinon la voile se règle toute seule
  let choquerTenu = false;
  {
    const el = $("bChoq"); let id = null;
    el.addEventListener("pointerdown", e => { id = e.pointerId; el.setPointerCapture(id); choquerTenu = true; el.classList.add("on"); e.preventDefault(); });
    const fin = e => { if (e.pointerId !== id) return; id = null; choquerTenu = false; el.classList.remove("on"); };
    el.addEventListener("pointerup", fin); el.addEventListener("pointercancel", fin); el.addEventListener("lostpointercapture", fin);
  }
  document.addEventListener("contextmenu", e => e.preventDefault());

  // Caméra : glisser pour tourner, pincer / molette pour zoomer, double appui pour recentrer
  const orbite = { yaw: 0, pitch: 0, zoom: 1 };
  {
    const cv = $("c"), pts = new Map(); let d0 = 0, z0 = 1, lastTap = 0;
    cv.addEventListener("pointerdown", e => {
      cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2) { const [a, b] = [...pts.values()]; d0 = Math.hypot(a.x - b.x, a.y - b.y); z0 = orbite.zoom; }
      const now = performance.now(); if (now - lastTap < 300 && pts.size === 1) { orbite.yaw = 0; orbite.pitch = 0; orbite.zoom = 1; } lastTap = now;
      $("hails").hidden = true;
    });
    cv.addEventListener("pointermove", e => {
      const p = pts.get(e.pointerId); if (!p) return;
      if (pts.size === 1) { orbite.yaw -= (e.clientX - p.x) * 0.008; orbite.pitch = clamp(orbite.pitch + (e.clientY - p.y) * 0.004, -0.25, 1.2); }
      p.x = e.clientX; p.y = e.clientY;
      if (pts.size === 2) { const [a, b] = [...pts.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (d0 > 10) orbite.zoom = clamp(z0 * d0 / d, 0.4, 4); }
    });
    const fin = e => pts.delete(e.pointerId);
    cv.addEventListener("pointerup", fin); cv.addEventListener("pointercancel", fin);
    cv.addEventListener("wheel", e => { orbite.zoom = clamp(orbite.zoom * Math.exp(e.deltaY * 0.001), 0.4, 4); e.preventDefault(); }, { passive: false });
  }

  // Virer / empanner : le marin passe la barre et vise l'angle symétrique ; roll en petit temps
  function virer() {
    if (!J || J.pause || J.moi.s.chavire) return;
    const B = J.moi.s, P = ILCA.physique, fen = P.rollFenetre || 0.35;
    // réappui pendant une manœuvre basculée : timing de la contre-gîte (pile au passage de bôme = parfait)
    if (B.manEnCours && J.vent.base().force < (P.rollVentMax || 13.5)) {
      if (B.rollT != null) timingRoll(B.t - B.rollT <= fen ? 1 : -1);        // après le passage de bôme : vite = parfait, trop tard = contretemps
      else if (J.auto) J.auto.appui = B.t;                                         // avant : on jugera au passage
      return;
    }
    if (J.auto) return;
    const twa = B.TWA;
    J.auto = { cible: -twa, type: Math.abs(twa) < 90 ? "virement" : "empannage", t0: J.t };
    B.rollJuge = false;
    J.toursAuto = false;
  }
  function timingRoll(q) {
    const B = J.moi.s; if (B.rollJuge) return; B.rollJuge = true; B.rollQ = q;
    toast(T(q > 0 ? "Bascule parfaite !" : "Bascule à contretemps")); vibrer(q > 0 ? [20, 40, 20] : 60);
  }
  // Pénalités : toujours un 360° (incident, bouée touchée, pompage, verdict du jury) — Charles
  const FEN_PROT = 8, FEN_TOURS = 12, DELAI_JURY = 2.5;   // s : bouton Proteste, bouton 360°, temps de réaction du jury
  function tours() {
    if (!J || !J.C || !J.moi.P) return;
    const P = J.moi.P;
    if (J.incJoueur && !J.incJoueur.tours && J.incJoueur.fautif === "moi") { P.penalite += 1; P.cumCap = 0; J.incJoueur.tours = true; if (J.multi) ILCA.reseau.envoyer({ t: "tours" }); }
    if (P.penalite > 0) { J.toursAuto = true; J.toursSens = null; J.auto = null; toast(T("360° de pénalité")); }
  }
  function deposer(par, contre) {
    if (J.protets.some(p => p.par === par && p.contre === contre && !p.jugee)) return false;
    J.protets.push({ par, contre, t: J.t }); return true;
  }
  function protester() {
    if (!J || !J.C || J.t - J.tProtestable > FEN_PROT || !J.autreProt) return;
    if (J.multi) { ILCA.reseau.envoyer({ t: "proteste", contre: J.idServeur(J.autreProt) }); J.autreProt = null; toast(T("Protest !")); $("bProt").hidden = true; return; }
    if (!deposer("moi", J.autreProt)) return;
    toast(T("Protest !") + " → " + J.parId[J.autreProt].numero);
    $("bProt").hidden = true;
  }
  // Contact : rebond (regles.contacts), bruit, secousse caméra, « CONTACT », vibration. Pas de casse.
  function effetContact(choc) {
    const j = J; if (j.t - (j.tContact == null ? -9 : j.tContact) < 1.2) return; j.tContact = j.t;
    vibrer([70, 40, 110]); ILCA.son.contact(0.5 + choc); R.secousse = 1;
    const fx = $("contactFx"); fx.hidden = true; void fx.offsetWidth; fx.hidden = false;
    clearTimeout(effetContact.h); effetContact.h = setTimeout(() => fx.hidden = true, 1150);
  }
  // Jury automatique : verdict quelques secondes après la réclamation, d'après l'incident enregistré
  // (bâbord/tribord, au vent/sous le vent, route libre derrière, virement, place à la marque).
  function majJury() {
    const j = J;
    for (const pr of j.protets) {
      if (pr.jugee || j.t - pr.t < DELAI_JURY) continue;
      pr.jugee = true;
      const v = ILCA.regles.juger(j.A, pr.par, pr.contre);
      const qui = id => id === "moi" ? T("Toi") : j.parId[id].numero;
      let txt = TR(v.txt);
      if (v.verdict === "dsq") { const Q = j.parId[pr.contre].P; if (Q && Q.statut === "course") { Q.penalite += 1; Q.cumCap = 0; } v.inc.tours = true; }
      if (v.verdict === "contre" && pr.par !== "moi") txt = TR("D'après les traces, c'est le réclamant qui devait s'écarter.");
      j.juryTxt.push(`<div class="jury"><b>${qui(pr.par)} ${T("contre")} ${qui(pr.contre)}</b> : ${txt}</div>`);
      if (pr.par === "moi" || pr.contre === "moi") {
        ILCA.son.sifflet(v.verdict === "dsq" ? 2 : 1); vibrer(v.verdict === "dsq" && pr.contre === "moi" ? [40, 60, 40] : 40);
        bandeau(T("Jury") + " · " + qui(pr.par) + " " + T("contre") + " " + qui(pr.contre) + " : " + txt, v.verdict === "dsq" && pr.contre === "moi" ? "" : "info");
      }
    }
  }
  $("bTack").addEventListener("pointerdown", e => { e.preventDefault(); virer(); });
  $("bTours").addEventListener("pointerdown", e => { e.preventDefault(); tours(); });
  $("bPompe").addEventListener("pointerdown", e => { e.preventDefault(); pompeDemande = true; });
  $("bSurf").addEventListener("pointerdown", e => { e.preventDefault(); surfDemande = true; });
  $("bSpi").addEventListener("pointerdown", e => { e.preventDefault(); if (!J || !J.equipier) return; J.spiE = !J.spiE; ILCA.reseau.envoyer({ t: "equipier", k: "spi", v: J.spiE }); $("bSpi").classList.toggle("on", J.spiE); });
  // VMG (Charles, comme Virtual Regatta) : le bateau tient tout seul le meilleur angle de VMG (près ou portant selon l'allure),
  // il suit les bascules et les risées ; il reste actif après un virement ; toucher la barre l'arrête
  function vmgOff() { if (J && J.vmg) { J.vmg = false; $("bVmg").classList.remove("on"); } }
  function vmgBascule() { if (!J || J.mode === "vitrine") return; J.vmg = !J.vmg; $("bVmg").classList.toggle("on", J.vmg); if (J.vmg) { barreKey = 0; J.toursAuto = false; } toast(J.vmg ? T("VMG : meilleur angle") : T("VMG arrêté")); }
  $("bVmg").addEventListener("pointerdown", e => { e.preventDefault(); vmgBascule(); });
  addEventListener("keydown", e => { if ((e.key === "v" || e.key === "V") && !e.repeat && !(J && J.jury) && !/INPUT|SELECT|TEXTAREA/.test((e.target && e.target.tagName) || "")) vmgBascule(); });
  const cacheVmg = new Map();
  function angleVmg(serie, tws, auPres) {
    const k = serie + (auPres ? "p" : "a") + Math.round(tws * 2);
    if (cacheVmg.has(k)) return cacheVmg.get(k);
    let best = auPres ? 42 : 150, bv = -1;
    for (let a = auPres ? 28 : 110; a <= (auPres ? 70 : 180); a += 0.5) { const v = S.polaire(serie, a, tws) * Math.abs(Math.cos(a * S.D2R)); if (v > bv) { bv = v; best = a; } }
    cacheVmg.set(k, best); return best;
  }
  $("bProt").addEventListener("pointerdown", e => { e.preventDefault(); protester(); });
  // Roue de 8 emotes (voile + drôles) : bulle au-dessus du bateau, envoyée aux autres en multi
  const EMOTES = { tribord: "Tribord !", eau: "De l'eau !", lofe: "Lofe !", protest: "Protest !", merci: "Merci", bravo: "Bien joué", facile: "Trop facile", oups: "Oups…",
    allez: "Allez !", waouh: "Waouh", ouille: "Ouille", haha: "Haha", trop: "Trop fort", virer: "Vire !", bouee: "Belle bouée" };
  const ROUE_J = ["tribord", "eau", "lofe", "protest", "merci", "bravo", "facile", "oups"], ROUE_S = ["allez", "bravo", "waouh", "ouille", "haha", "trop", "virer", "bouee"];
  // spectateurs : leur roue a des réactions de supporters, affichées à gauche de l'écran de tout le monde
  function majRoue(sp) {
    const L = sp ? ROUE_S : ROUE_J;
    document.querySelectorAll("#hails button").forEach((b, i) => { if (!L[i]) return; b.dataset.h = L[i]; b.dataset.t = EMOTES[L[i]]; b.textContent = T(EMOTES[L[i]]); });
  }
  function reaction(qui, k) {
    const box = $("reactions"); if (!box || !EMOTES[k]) return;
    const d = document.createElement("div"); d.className = "r"; const b = document.createElement("b"); b.textContent = qui; d.appendChild(b); d.appendChild(document.createTextNode(" " + T(EMOTES[k])));
    box.appendChild(d); while (box.children.length > 5) box.firstChild.remove();
    void d.offsetWidth; d.classList.add("on");
    setTimeout(() => { d.classList.remove("on"); setTimeout(() => d.remove(), 400); }, 3500);
  }
  let tEmote = 0;
  function emote(k) {
    if (!J || !EMOTES[k]) return;
    const now = performance.now(); if (now - tEmote < 1200) return; tEmote = now;
    if (J.spectateur) { reaction(ST.profil.nom, k); if (ILCA.reseau) ILCA.reseau.envoyer({ t: "emote", k }); return; }
    bulle("moi", k);
    if (J.multi && ILCA.reseau) ILCA.reseau.envoyer({ t: "emote", k });
    if (k === "protest") protester();
  }
  const bulles = [];
  function bulle(id, k, sousTitre, o) {
    const j = J; if (!j) return;
    o = o || {};
    const e = id === "moi" ? j.moi : (j.parId && j.parId[id]) || j.flotte.find(x => x.id === id); if (!e || !e.s) return;
    const cle = o.cle || id;
    let b = bulles.find(x => x.cle === cle);
    if (!b) { const el = document.createElement("div"); $("bulles").appendChild(el); b = { id, cle, el }; bulles.push(b); }
    b.el.className = "b" + (o.classe ? " " + o.classe : ""); b.haut = o.haut || 0;
    b.el.innerHTML = ""; b.el.textContent = k === "…" ? "• • •" : T(EMOTES[k] || k);
    if (!o.sansNom && (id !== "moi" || sousTitre)) { const sm = document.createElement("small"); sm.textContent = sousTitre || ((e.numero || "") + " " + (e.nom || "")).trim(); b.el.appendChild(sm); }
    b.e = e; b.debut = performance.now(); b.fin = b.debut + (o.duree != null ? o.duree : window.__TEST ? 90000 : 2600);
    if (id !== "moi") vibrer(20);
  }
  const vB = new THREE.Vector3();
  function majBulles() {
    if (!bulles.length) return;
    const now = performance.now(), W = innerWidth, H = innerHeight;
    for (let i = bulles.length - 1; i >= 0; i--) {
      const b = bulles[i];
      if (now > b.fin || !J || (b.e !== J.moi && !J.flotte.includes(b.e))) { b.el.remove(); bulles.splice(i, 1); continue; }
      if (b.e === J.moi && ST.options.vue !== 2) vB.set(0.12, 0.42 - (b.haut ? 0.16 : 0), 0);   // ma bulle : à côté de mon bateau, sous le HUD du haut
      else vB.set(b.e.s.x, 5.5 + (b.haut || 0), b.e.s.z).project(R.cam);
      const vis = vB.z < 1 && Math.abs(vB.x) < 1.1;
      b.el.style.display = vis ? "" : "none";
      const y = Math.max(-0.9, Math.min(0.5, vB.y));   // caméra basse et proche : la bulle reste sous le HUD du haut
      if (vis) {
        b.el.style.left = ((vB.x * 0.5 + 0.5) * W).toFixed(1) + "px"; b.el.style.top = ((-y * 0.5 + 0.5) * H).toFixed(1) + "px";
        const a = now - b.debut, k = a < 350 ? 1 - Math.pow(1 - a / 350, 3) : 1;   // petite apparition, et fondu à la fin
        b.el.style.scale = (0.6 + 0.4 * k).toFixed(3); b.el.style.opacity = Math.min(1, (b.fin - now) / 300).toFixed(2);
      }
    }
  }
  // Talkie (multi) : maintenir le bouton pour parler, 5 s au plus ; en équipe, seulement aux équipiers
  const TK = { rec: null, morceaux: [], t0: 0, h: null };
  function talkieTypes() {
    const T2 = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm", "audio/ogg;codecs=opus"];
    return window.MediaRecorder ? T2.find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || "" : null;
  }
  async function talkieDebut() {
    if (!J || !J.multi || TK.rec || talkieTypes() === null) return;
    try {
      TK.flux = TK.flux || await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } });
    } catch (e) { toast(T("Micro refusé")); return; }
    const type = talkieTypes();
    const rec = new MediaRecorder(TK.flux, Object.assign({ audioBitsPerSecond: 16000 }, type ? { mimeType: type } : {}));
    TK.rec = rec; TK.morceaux = []; TK.t0 = performance.now();
    rec.ondataavailable = e => { if (e.data && e.data.size) TK.morceaux.push(e.data); };
    rec.onstop = () => {
      const blob = new Blob(TK.morceaux, { type: rec.mimeType || type || "audio/webm" }); TK.rec = null;
      $("bTalkie").classList.remove("on"); clearInterval(TK.h);
      if (performance.now() - TK.t0 < 350 || blob.size > 44000) return;   // appui trop court, ou trop lourd
      const fr = new FileReader();
      fr.onload = () => ILCA.reseau.envoyer({ t: "talkie", a: fr.result });
      fr.readAsDataURL(blob);
    };
    rec.start(); $("bTalkie").classList.add("on"); bulle("moi", "…");
    const maj = () => { const r = Math.max(0, 5 - (performance.now() - TK.t0) / 1000); $("bTalkie").dataset.reste = r.toFixed(0) + " s"; if (r <= 0) talkieFin(); };
    maj(); TK.h = setInterval(maj, 200);
  }
  function talkieFin() { if (TK.rec && TK.rec.state === "recording") TK.rec.stop(); }
  function talkieRecu(m) {
    if (!J || typeof m.a !== "string" || !/^data:audio\//.test(m.a)) return;
    const id = J.idLocal(m.id); bulle(id, "…", T("parle"));
    const a = new Audio(m.a); a.volume = 1; a.play().catch(() => {});
  }
  $("bTalkie").addEventListener("pointerdown", e => { e.preventDefault(); talkieDebut(); });
  ["pointerup", "pointercancel", "pointerleave"].forEach(ev => $("bTalkie").addEventListener(ev, talkieFin));
  $("bHail").onclick = () => { $("hails").hidden = !$("hails").hidden; };
  $("hails").addEventListener("pointerdown", e => { if (e.target === $("hails")) $("hails").hidden = true; });
  document.querySelectorAll("#hails button").forEach(b => b.onclick = () => { $("hails").hidden = true; emote(b.dataset.h); });

  // ---------------------------------------------------------------
  // Panneau Voile (réglages manuels)
  // ---------------------------------------------------------------
  const QK = ["cunningham", "bordure", "halebas", "derive", "position"];
  const fmtQ = (k, v) => k === "position" ? (v > 0.05 ? T("av") + " " : v < -0.05 ? T("arr") + " " : "") + Math.round(Math.abs(v) * 100) : Math.round(v * 100);
  function majQuick() {
    if (!J) return; const B = J.moi.s;
    QK.forEach(k => { const el = $("q_" + k); el.value = B.reg[k]; el.closest("label").querySelector("output").textContent = fmtQ(k, B.reg[k]); });
  }
  function majIdeal() {
    const B = J.moi.s;
    if (!B.ideal || $("quick").hidden) return;
    QK.forEach(k => {
      const el = $("q_" + k), m = el.parentNode.querySelector(".id"); if (!m) return;
      const lo = +el.min, hi = +el.max, f = (B.ideal[k] - lo) / (hi - lo);
      m.style.left = "calc(" + (f * 100) + "% - " + (f * 16) + "px)";
    });
    const q = Math.round((1 - B.qualite) * 100);
    $("qEff").textContent = q <= 0 ? T("Réglages : au top") : T("Réglages") + " : −" + q + " % " + T("de vitesse");
    $("qEff").style.color = q <= 2 ? "#7fe0a6" : q <= 7 ? "#ffd23f" : "#ff8a6a";
  }
  QK.forEach(k => $("q_" + k).addEventListener("input", e => {
    if (!J) return; const B = J.moi.s;
    B.reg[k] = +e.target.value; e.target.closest("label").querySelector("output").textContent = fmtQ(k, B.reg[k]);
    ST.options.voile = Object.assign({}, B.reg); ST.sauver();
  }));
  function toggleQuick() { $("quick").hidden = !$("quick").hidden; $("bQuick").classList.toggle("on", !$("quick").hidden); majQuick(); }
  $("bQuick").onclick = toggleQuick;

  // ---------------------------------------------------------------
  // Petits affichages
  // ---------------------------------------------------------------
  function toast(txt) { const t = $("toast"); t.textContent = txt; t.style.opacity = 1; clearTimeout(toast.h); toast.h = setTimeout(() => t.style.opacity = 0, 1500); }
  function bandeau(txt, cls) { const b = $("band"); b.textContent = txt; b.className = "hud jeu " + (cls || ""); b.hidden = false; clearTimeout(bandeau.h); bandeau.h = setTimeout(() => b.hidden = true, 7000); }
  function hailIn(txt) { const b = $("hailIn"); b.textContent = txt; b.hidden = false; clearTimeout(hailIn.h); hailIn.h = setTimeout(() => b.hidden = true, 2200); }
  function changerVue() { ST.options.vue = (ST.options.vue + 1) % R.VUES.length; ST.sauver(); toast(T(R.VUES[ST.options.vue].nom)); }
  function toggleCarte() { ST.options.carteVisible = !ST.options.carteVisible; ST.sauver(); $("carte").hidden = !ST.options.carteVisible; }
  function toggleSon() { ST.options.son = !ST.options.son; if (ST.options.son) ILCA.son.demarrer(); majSon(); ST.sauver(); }
  function majSon() { $("bSon").textContent = ST.options.son ? "🔊" : "🔇"; ILCA.son.couper(!ST.options.son); }
  $("bCam").onclick = changerVue; $("bCarte").onclick = toggleCarte; $("bSon").onclick = toggleSon;
  $("bPause").onclick = () => ILCA.ui.pause();
  $("bRight").onclick = () => { if (J && J.moi.s.chavire && !J.moi.s.redresse) J.moi.s.redresse = 3.5; };
  majSon(); $("carte").hidden = !ST.options.carteVisible;

  // Compas (bande en haut)
  const cc = $("compass"), cx = cc.getContext("2d");
  const PTS = ["N", "NE", "E", "SE", "S", "SO", "O", "NO"], PTS_EN = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  function dessineCompas(B) {
    const W = cc.width, H = cc.height, cap = (B.cap * R2D + 360) % 360, ppd = W / 100, pts = ILCA.langue === "en" ? PTS_EN : PTS;
    // bande de cap dans une pastille de verre : graduations fines, cap au centre, vent en couleur d'accent
    const U = ILCA.themeUI || {}, ink = U.texte || "#fff", ink2 = U.texte2 || "rgba(255,255,255,.6)", FT = "-apple-system,system-ui,sans-serif";
    cx.clearRect(0, 0, W, H);
    cx.textAlign = "center"; cx.textBaseline = "alphabetic"; cx.fillStyle = ink; cx.strokeStyle = ink;
    // compas tactique (comme un compas de régate) : au près, écart du vent avec sa moyenne des 3 dernières minutes,
    // compté pour le bord où l'on est : + = adonnante (on monte), − = refusante (penser à virer)
    let lift = null;
    { const now = J.t, wd = J.ventLocal.dir;
      if (J.twdMoy == null || now < (J.twdT || 0)) J.twdMoy = wd;
      const k = clamp((now - (J.twdT || now)) / 180, 0, 1); J.twdT = now;
      let e = wd - J.twdMoy; while (e > 180) e -= 360; while (e < -180) e += 360; J.twdMoy += e * k;
      if (Math.abs(B.TWA || 0) < (ILCA.physique.penonsPresMax || 62) && Math.abs(e) >= 3) lift = Math.round(e * (B.coteBome < 0 ? 1 : -1)); }
    for (let d = Math.ceil((cap - 52) / 5) * 5; d <= cap + 52; d += 5) {
      const x = W / 2 + (d - cap) * ppd, dd = ((d % 360) + 360) % 360, big = dd % 10 === 0, prox = Math.abs(d - cap) < (lift != null ? 25 : 13);
      const bord = clamp((52 - Math.abs(d - cap)) / 16, 0, 1);   // s'efface vers les bords
      cx.globalAlpha = (big ? 0.55 : 0.28) * bord; cx.lineWidth = 2;
      cx.beginPath(); cx.moveTo(x, H - 6); cx.lineTo(x, H - (big ? 18 : 12)); cx.stroke();
      if (prox) continue;
      if (dd % 45 === 0) { cx.globalAlpha = bord; cx.font = "600 22px " + FT; cx.fillText(pts[dd / 45], x, 36); }
      else if (dd % 30 === 0) { cx.globalAlpha = 0.6 * bord; cx.font = "500 19px " + FT; cx.fillStyle = ink2; cx.fillText(dd, x, 35); cx.fillStyle = ink; }
    }
    let dw = J.ventLocal.dir - cap; while (dw > 180) dw -= 360; while (dw < -180) dw += 360;
    cx.globalAlpha = 1;
    const xw = W / 2 + clamp(dw, -48, 48) * ppd;
    cx.fillStyle = U.accent || "#E4570B"; cx.beginPath(); cx.moveTo(xw - 9, 4); cx.lineTo(xw + 9, 4); cx.lineTo(xw, 17); cx.closePath(); cx.fill();
    cx.font = "700 28px " + FT; cx.fillStyle = ink; cx.textAlign = "center";
    cx.fillText(String(Math.round(cap) % 360).padStart(3, "0") + "°", W / 2, 40);
    if (lift != null) { cx.font = "700 19px " + FT; cx.textAlign = "left"; cx.fillStyle = lift > 0 ? ILCA.interface.adonne : ILCA.interface.refuse;
      cx.fillText((lift > 0 ? "+" : "−") + Math.abs(lift) + "°", W / 2 + 46, 38); cx.textAlign = "center"; cx.fillStyle = ink; }
    cx.fillRect(W / 2 - 1.5, H - 20, 3, 14);
  }
  // Penons
  const pc = $("penons"), px = pc.getContext("2d");
  function dessinePenons(B, t) {
    const W = pc.width, H = pc.height;
    px.clearRect(0, 0, W, H);
    const st = R.etatPenons(B);
    const U = ILCA.themeUI || {};
    px.strokeStyle = U.trait || "rgba(255,255,255,.3)"; px.lineWidth = 3; px.lineCap = "round";
    px.beginPath(); px.moveTo(30, 18); px.quadraticCurveTo(46, 50, 30, 84); px.stroke();   // la voile vue de profil
    const draw = (y0, ang, col) => {
      px.strokeStyle = col; px.lineWidth = 6;
      px.beginPath(); px.moveTo(40, y0);
      for (let i = 1; i <= 6; i++) { const w = Math.sin(t * 12 + i) * (Math.abs(ang) > 0.1 ? 8 : 2), a = -ang * (i / 6); px.lineTo(40 + i * 17 * Math.cos(a), y0 + i * 17 * Math.sin(a) * 0.6 + w * (i / 6)); }
      px.stroke();
    };
    draw(34, st.auVent, U.penonVent || "#FF453A"); draw(68, st.sousVent, U.penonSous || "#30D158");
  }
  // Carte : marques, bateaux, terre, vent (nord en haut)
  const kc = $("carte"), kx = kc.getContext("2d");
  let fondCarte = null, fondCle = "";
  const hex = c => typeof c === "number" ? "#" + c.toString(16).padStart(6, "0") : c || "#ccc";
  function dessineCarte() {
    const j = J, W = kc.width, H = kc.height, B = j.jury && j.semi ? j.semi.Z : j.moi.s;
    let pts = [{ x: B.x, z: B.z }];
    const zoneJeu = j.surv ? { c: j.surv.centre, r: MSURV().zone } : j.chat ? { c: j.chat.centre, r: MCHAT().zone } : null;   // modes sans parcours : la zone
    if (j.C && !j.C.libre && !(j.equipeT && ILCA.equipeJeu.cartePort(j))) pts = pts.concat(Object.values(j.C.mk));
    if (j.equipeT) pts = pts.concat(ILCA.equipeJeu.pointsCarte(j));
    if (zoneJeu) pts.push({ x: zoneJeu.c.x - zoneJeu.r, z: zoneJeu.c.z - zoneJeu.r }, { x: zoneJeu.c.x + zoneJeu.r, z: zoneJeu.c.z + zoneJeu.r });
    const x0 = Math.min(...pts.map(p => p.x)), x1 = Math.max(...pts.map(p => p.x)), z0 = Math.min(...pts.map(p => p.z)), z1 = Math.max(...pts.map(p => p.z));
    const ext = Math.max(x1 - x0, z1 - z0, 500) * 1.25, cxm = (x0 + x1) / 2, czm = (z0 + z1) / 2;
    const sc = W / ext, X = x => W / 2 + (x - cxm) * sc, Z = z => H / 2 + (z - czm) * sc;
    const cle = Math.round(cxm / 100) + "," + Math.round(czm / 100) + "," + Math.round(ext / 100);
    if (cle !== fondCle) {
      fondCle = cle; fondCarte = document.createElement("canvas"); fondCarte.width = 48; fondCarte.height = 48;
      const g = fondCarte.getContext("2d"), N = 48;
      for (let i = 0; i < N; i++) for (let k = 0; k < N; k++) {
        const x = cxm + ((i + 0.5) / N - 0.5) * ext, z = czm + ((k + 0.5) / N - 0.5) * ext;
        if (!estEau(x, z)) { g.fillStyle = (ILCA.themeUI || {}).carteTerre || "rgba(150,165,130,.85)"; g.fillRect(i, k, 1, 1); }
      }
    }
    kx.clearRect(0, 0, W, H);
    kx.drawImage(fondCarte, 0, 0, W, H);
    if (zoneJeu) { kx.strokeStyle = (ILCA.themeUI || {}).carteTrait || "rgba(255,255,255,.7)"; kx.lineWidth = 2; kx.setLineDash([4, 3]); kx.beginPath(); kx.arc(X(zoneJeu.c.x), Z(zoneJeu.c.z), zoneJeu.r * sc, 0, 6.2832); kx.stroke(); kx.setLineDash([]); }
    if (j.C && !j.C.libre) {
      const C = j.C;
      kx.strokeStyle = (ILCA.themeUI || {}).carteTrait || "rgba(255,255,255,.7)"; kx.lineWidth = 2; kx.setLineDash([4, 3]);
      kx.beginPath(); kx.moveTo(X(C.mk.C.x), Z(C.mk.C.z)); kx.lineTo(X(C.mk.V.x), Z(C.mk.V.z)); kx.stroke();
      kx.strokeStyle = "rgba(110,180,255,.8)"; kx.beginPath(); kx.moveTo(X(C.mk.A.x), Z(C.mk.A.z)); kx.lineTo(X(C.mk.A2.x), Z(C.mk.A2.z)); kx.stroke();
      kx.setLineDash([]);
      // parcours (Charles) : de la ligne de départ à l'arrivée, bouée après bouée, avec une flèche par bord ; bord en cours en couleur
      {
        const U = ILCA.themeUI || {}, mil = (a, b) => ({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 });
        const pt = L => L.type === "bouee" ? C.mk[L.m] : (L.a && L.b && C.mk[L.a] && C.mk[L.b]) ? mil(C.mk[L.a], C.mk[L.b]) : null;
        let prev = mil(C.mk.C, C.mk.V); const vus = {}, iCour = j.moi.P ? j.moi.P.i : -1;
        C.legs.forEach((L, i) => {
          const q = pt(L); if (!q || !prev) { prev = q || prev; return; }
          const cle = Math.round(prev.x) + "," + Math.round(prev.z) + ">" + Math.round(q.x) + "," + Math.round(q.z), cour = i === iCour;
          if (!vus[cle] || cour) {
            vus[cle] = 1;
            const ax = X(prev.x), az = Z(prev.z), bx = X(q.x), bz = Z(q.z), dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
            kx.strokeStyle = cour ? (U.accent || "#E4570B") : (U.carteParcours || U.texte2 || "rgba(255,255,255,.55)"); kx.lineWidth = cour ? 2.2 : 1.4;
            kx.beginPath(); kx.moveTo(ax + ux * 6, az + uz * 6); kx.lineTo(bx - ux * 6, bz - uz * 6); kx.stroke();
            const mx = ax + dx * 0.55, mz = az + dz * 0.55, f = 6;   // flèche au milieu du bord
            kx.fillStyle = kx.strokeStyle; kx.beginPath(); kx.moveTo(mx + ux * f, mz + uz * f); kx.lineTo(mx - ux * f * 0.6 - uz * f * 0.7, mz - uz * f * 0.6 + ux * f * 0.7); kx.lineTo(mx - ux * f * 0.6 + uz * f * 0.7, mz - uz * f * 0.6 - ux * f * 0.7); kx.closePath(); kx.fill();
          }
          prev = q;
        });
      }
      const cb = j.moi.P ? ILCA.course.cible(C, j.moi.P) : null;
      for (const id in C.mk) {
        const m = C.mk[id], bat = m.type === "comite" || m.type === "arrivee";
        const U = ILCA.themeUI || {};
        kx.fillStyle = bat ? (U.texte || "#fff") : m.type === "viseur" ? (U.accent || "#E4570B") : "#ffd21a";   // bouées jaunes comme en vrai
        kx.beginPath(); kx.arc(X(m.x), Z(m.z), bat ? 4 : 3.5, 0, 7); kx.fill();
        if (cb && cb.m === id) { kx.strokeStyle = U.accent || "#E4570B"; kx.lineWidth = 2; kx.beginPath(); kx.arc(X(m.x), Z(m.z), 8, 0, 7); kx.stroke(); }
      }
    }
    for (const e of j.flotte) {
      if (e.joueur) continue;
      kx.fillStyle = hex(e.gilet); kx.globalAlpha = e.P && e.P.statut !== "course" ? 0.4 : 0.95;
      kx.beginPath(); kx.arc(X(e.s.x), Z(e.s.z), 2.6, 0, 7); kx.fill(); kx.globalAlpha = 1;
    }
    if (j.equipeT) ILCA.equipeJeu.carte(j, kx, X, Z);
    if (j.fantome && j.fantome.s) { kx.fillStyle = "rgba(255,255,255,.6)"; kx.beginPath(); kx.arc(X(j.fantome.s.x), Z(j.fantome.s.z), 3, 0, 7); kx.fill(); }
    kx.save(); kx.translate(X(B.x), Z(B.z)); kx.rotate(B.cap);
    kx.fillStyle = (ILCA.themeUI || {}).accent || "#E4570B"; kx.beginPath(); kx.moveTo(0, -8); kx.lineTo(5, 6); kx.lineTo(-5, 6); kx.closePath(); kx.fill(); kx.restore();
    const wd = j.ventLocal.dir * D2R;
    kx.save(); kx.translate(W - 20, 20); kx.rotate(wd + Math.PI);
    kx.strokeStyle = (ILCA.themeUI || {}).texte2 || "#ccc"; kx.lineWidth = 3; kx.beginPath(); kx.moveTo(0, -12); kx.lineTo(0, 12); kx.moveTo(-6, 5); kx.lineTo(0, 12); kx.lineTo(6, 5); kx.stroke(); kx.restore();
    kx.fillStyle = (ILCA.themeUI || {}).texte || "#fff"; kx.font = "600 15px -apple-system,system-ui"; kx.fillText("N", 10, 20);
  }

  // ---------------------------------------------------------------
  // HUD texte
  // ---------------------------------------------------------------
  const fmt = (v, n = 0) => (Math.round(v * 10 ** n) / 10 ** n).toFixed(n);
  const fmtH = h => { h = ((h % 24) + 24) % 24; return Math.floor(h) + " h " + String(Math.floor((h % 1) * 60)).padStart(2, "0"); };
  const fmtT = s => { const a = Math.abs(s), m = Math.floor(a / 60), ss = Math.floor(a % 60); return (s < 0 ? "−" : "") + m + ":" + String(ss).padStart(2, "0"); };
  const fmtT1 = s => { const m = Math.floor(s / 60), ss = s % 60; return m + ":" + ss.toFixed(1).padStart(4, "0"); };
  const PAVC = { P: "P", I: "I", U: "U", noir: "N", X: "X", AP: "AP", "1S": "S1", O: "O", bleu: "B", C: "C", Y: "Y" };
  let pavPrec = "";
  function majTele() {
    const j = J, B = j.moi.s, mode = ST.options.mode;
    $("spd").innerHTML = fmt(B.sog / S.KN, 1) + " <small>" + T("nds") + "</small>";
    // portant : surf, by the lee (et risque d'empannage), roulis
    const bl = [], lim = ILCA.physique.byTheLeeMax || 38;
    if (B.surf > 0.6) bl.push('<span class="surf">' + T("SURF") + ((B.surfCombo || 0) > 1 ? " x" + B.surfCombo : "") + "</span>");   // combo : vagues enchaînées bien placées
    if (B.btl > 3 && Math.abs(B.TWA) > 140) bl.push('<span class="' + (B.btl > lim - 10 ? "alerte" : "btl") + '">' + T("Fausse panne") + " " + fmt(B.btl) + "°</span>");
    if (B.roulis > 0.35 && Math.abs(B.thd) > 0.25) majTele.tRoul = J.t;
    if (J.t - (majTele.tRoul || -9) < 2.5) bl.push('<span class="alerte">' + T("Roulis : borde un peu") + "</span>");
    // au portant le bouton propose d'empanner (sinon on reste en fausse panne aussi longtemps qu'on veut)
    const lbT = T(Math.abs(B.TWA) > 100 ? "Empanner" : "Virer");
    if (lbT !== majTele.lbT) { $("bTackT").textContent = lbT; majTele.lbT = lbT; }
    const blH = bl.join("");
    if (blH !== majTele.bl) { $("portant").innerHTML = blH; majTele.bl = blH; }
    const rg = j.vent.regime(), h = j.vent.heure();
    const c = j.vent.courant(B.x, B.z), cv = Math.hypot(c.x, c.z) / 0.514;
    let info = (rg.nom ? TR(rg.nom) + " · " : "") + fmtH(h);
    if (mode === "aide") info += " · " + T("vent") + " " + fmt(j.ventLocal.force) + " " + T("nds");
    if (cv > 0.1 && mode === "aide") info += " · " + T("courant") + " " + fmt(cv, 1);
    $("info").textContent = info;
    if (document.body.classList.contains("calib")) {
      const twa = B.TWA, vmg = (B.v / S.KN) * Math.cos(twa * D2R);
      const rows = [
        ["TWA", fmt(Math.abs(twa)) + "° " + (twa >= 0 ? T("tri") : T("bâb")), T("Polaire"), fmt(B.vPol, 2)],
        ["AWA", fmt(Math.abs(B.AWA)) + "°", T("Surface"), fmt(B.v / S.KN, 2)],
        ["VMG", fmt(Math.abs(vmg), 2), "% pol.", B.vPol > 0.3 ? fmt(100 * B.v / S.KN / B.vPol) + "%" : "–"],
        [T("Bôme"), fmt(B.bome) + "°", "Incid.", fmt(B.incidence) + "°"],
        [T("Gîte"), fmt(B.th * R2D) + "°", T("Dérive"), fmt(B.derive, 1) + "°"],
        [T("Puiss."), fmt(B.puissance * 100) + "%", T("Forme"), fmt(B.energie * 100) + "%"]
      ];
      $("tt").innerHTML = rows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td></tr>`).join("");
    }
    $("bPompe").classList.toggle("on", !!(j.C && j.C.pavO));
    $("bPompe").hidden = !!(j.actions && !j.actions.includes("pompe"));   // toujours là (sauf équipier sans ce poste) : énorme au portant et dans le petit temps
    { const SCw = ILCA.physique.surfCoup || {}, port = Math.abs(B.TWA || 0) > (SCw.twaMin || 100) && !B.chavire && !B.volOn;   // bouton Surf : seulement au portant, pas en vol
      $("bSurf").hidden = !port || !!(j.actions && !j.actions.includes("surf"));
      if (port) { $("bSurf").classList.toggle("on", B.t - (B.tSurfCoup || -9) < 0.6); $("bSurf").classList.toggle("pret", Math.max(B.surfInvite || 0, B.invRec || 0) >= (SCw.parfait || 0.5)); } }   // il s'allume quand l'arrière se soulève : c'est le moment
    $("bTours").hidden = !(j.C && j.moi.P && !j.toursAuto && (j.moi.P.penalite > 0 || (j.incJoueur && j.incJoueur.fautif === "moi" && !j.incJoueur.tours && j.t - j.incJoueur.tj < FEN_TOURS)));
    $("bProt").hidden = !(j.C && j.autreProt && j.t - j.tProtestable < FEN_PROT && !j.protets.some(p => p.par === "moi" && p.contre === j.autreProt && j.t - p.t < 30));
  }
  // après le premier arrivé, la ligne ferme au bout de 2 min (compte à rebours), ensuite DNF
  function fermeture(C) {
    if (C.etat !== "course" || C.premierT == null) return "";
    const r = Math.max(0, C.premierT + C.o.limite - C.t);
    return " · " + T("Arrivée fermée dans") + " " + Math.floor(r / 60) + ":" + String(Math.floor(r % 60)).padStart(2, "0");
  }
  // spectateur : une fois arrivé (ou abandonné), on peut suivre les bateaux encore en course
  function majSpect() {
    const j = J, P = j.moi.P, b = $("bSpect");
    if (j.jury) { b.hidden = true; j.spect = null; return; }
    if (j.spectateur) {   // spectateur : toujours sur un bateau, le premier au départ
      const tous = j.flotte.filter(e => !e.joueur);
      if (!j.spect || !j.parId[j.spect]) j.spect = tous.length ? (tous.find(e => e.P && e.P.statut === "course") || tous[0]).id : null;
      b.hidden = !tous.length; const e = j.spect && j.parId[j.spect];
      const t = e ? T("Regarder") + " : " + (e.nom || e.numero) : ""; if ($("bSpectT").textContent !== t) $("bSpectT").textContent = t;
      return;
    }
    const en = j.C && P && P.statut !== "course" && j.flotte.length > 1 && !j.fini ? j.flotte.filter(e => !e.joueur && e.P && e.P.statut === "course") : [];
    if (j.spect && !en.some(e => e.id === j.spect)) j.spect = null;
    b.hidden = !en.length;
    if (!b.hidden) { const e = j.spect && j.parId[j.spect]; const t = e ? T("Regarder") + " : " + e.nom : T("Regarder les autres"); if ($("bSpectT").textContent !== t) $("bSpectT").textContent = t; }
  }
  $("bSpect").addEventListener("click", () => {
    const j = J; if (!j) return;
    let en = j.flotte.filter(e => !e.joueur && e.P && e.P.statut === "course");
    if (j.spectateur) { if (!en.length) en = j.flotte.filter(e => !e.joueur); const i = en.findIndex(e => e.id === j.spect); if (en.length) j.spect = en[(i + 1) % en.length].id; return; }
    if (!en.length) { j.spect = null; return; }
    const i = en.findIndex(e => e.id === j.spect);
    j.spect = i + 1 < en.length ? en[i + 1].id : null;   // après le dernier : retour sur soi
  });
  function majCourseHud() {
    const j = J, C = j.C; if (!C || C.libre) return;
    const P = j.moi.P, B = j.moi.s, aide = ST.options.mode === "aide";
    const pv = C.pavillons.join(",");
    if (pv !== pavPrec) { pavPrec = pv; $("rFlags").innerHTML = C.pavillons.map(k => k === "classe" ? "<b class='pv cl'>" + j.serie.replace(" ", "") + "</b>" : PAVC[k] ? "<b class='pv " + PAVC[k] + "'></b>" : "").join(""); }
    if (C.ap) { $("rT").textContent = T("Aperçu"); $("rT").className = ""; $("rFl").style.display = "none"; $("rNextT").textContent = T("Départ retardé"); }
    else if (C.etat === "procedure") {
      $("rT").textContent = fmtT(C.t); $("rT").className = C.t > -10 ? "chaud" : "";
      const d = -ILCA.course.cote(C, { x: B.x + Math.sin(B.cap) * 2.1, z: B.z - Math.cos(B.cap) * 2.1 });
      $("rFl").style.display = "none"; $("rNextT").textContent = aide ? (d >= 0 ? T("Ligne à") + " " + Math.round(d) + " m" : T("Au-dessus de la ligne de") + " " + Math.round(-d) + " m") : "";
    } else if (P.statut === "course") {
      $("rT").textContent = fmtT(C.t); $("rT").className = "";
      const cb = ILCA.course.cible(C, P);
      let txt = cb ? TR(cb.nom) : "", rel = null;
      if (cb) {
        const dx = cb.x - B.x, dz = cb.z - B.z, d = Math.hypot(dx, dz);
        rel = S.wrap180(Math.atan2(dx, -dz) * R2D - B.cap * R2D);
        txt += " · " + (d > 999 ? (d / 1852).toFixed(2) + " M" : Math.round(d) + " m");
      }
      if (P.penalite > 0) txt += " · " + T("tours à faire") + " : " + P.penalite + " (" + Math.round(Math.abs(P.cumCap)) + "°)";
      if (P.ocs && !P.retourFait) txt = T("OCS : repasse la ligne") + " · " + txt;
      if (j.fantome && j.fantome.s && aide) { const g = j.fantome.s; const dv = ((g.x - B.x) * C.u.x + (g.z - B.z) * C.u.z); txt += " · " + T("fantôme") + " " + (Math.abs(dv) < 1000 ? Math.round(Math.hypot(g.x - B.x, g.z - B.z)) + " m" : ""); }
      // flèche qui montre la direction de la prochaine marque (par rapport à l'étrave)
      const fl = $("rFl"); fl.style.display = rel == null ? "none" : ""; if (rel != null) fl.style.transform = "rotate(" + rel.toFixed(0) + "deg)";
      $("rNextT").textContent = txt + fermeture(C); $("rNext").classList.toggle("alerte", !!(P.ocs && !P.retourFait));
    } else {
      $("rT").textContent = P.statut === "arrive" ? fmtT1(P.arriveeT || 0) : P.statut;
      $("rFl").style.display = "none"; $("rNext").classList.remove("alerte");
      $("rNextT").textContent = (P.statut === "arrive" ? (P.dsq ? "DSQ" : T("Arrivé")) : P.statut) + fermeture(C) + (j.accel > 1 ? " · ×" + j.accel : "");
    }
    // passages de chaque bateau (heure de course à chaque marque) : écart au premier, corne et applaudissements à l'arrivée
    const pas = C.passages || (C.passages = {});
    for (const q of C.flotte) {
      const a = pas[q.id] || (pas[q.id] = { n: q.i });
      while (a.n < q.i) { a.n++; a[a.n] = q.statut === "arrive" && q.arriveeT != null && a.n === q.i ? q.arriveeT : C.t; }
      if (q.statut === "arrive" && !a.applaudi) {
        a.applaudi = true;
        if (q.id === "moi") ILCA.son.applaudir(1);
        else if (!j.multi || C.t - (q.arriveeT || C.t) < 5) { ILCA.son.corne(1); ILCA.son.applaudir(0.4); }
      }
    }
    // place dans la flotte, à côté du temps (en haut à droite), et écart avec le premier (ou le deuxième si on mène) à la dernière marque
    let rang = "";
    if (j.flotte.length > 1 && C.etat !== "procedure" && P) {
      const cl = ILCA.course.classement(C), i = cl.findIndex(q => q.id === "moi"); if (i >= 0) rang = (i + 1) + "<small> / " + cl.length + "</small>";
      const k = P.i, moiT = pas.moi && pas.moi[k];
      if (k >= 2 && moiT != null && P.statut === "course") {
        const autres = C.flotte.filter(q => q.id !== "moi" && pas[q.id] && pas[q.id][k] != null).map(q => pas[q.id][k]);
        const t1 = autres.length ? Math.min(...autres) : null;
        if (t1 != null && t1 < moiT) rang += `<small class="ec">+${Math.round(moiT - t1)} s</small>`;
        else if (t1 != null) rang += `<small class="ec av">−${Math.round(t1 - moiT)} s</small>`;
      }
    }
    if (j.equipes && C.etat !== "procedure") {   // team race : total provisoire des deux équipes (le plus petit gagne)
      const sc = ILCA.course.scoreEquipes(C, ILCA.course.pointsProvisoires(C), j.equipeDe), CE = ILCA.couleursEquipes, me = j.moi.equipe || "A", lui = me === "A" ? "B" : "A";
      rang = `<b style="color:${CE[me].ui}">${sc[me].total}</b><small> – </small><b style="color:${CE[lui].ui}">${sc[lui].total}</b>`;
    }
    if (rang !== majCourseHud.rang) { $("rRang").innerHTML = rang; majCourseHud.rang = rang; }
    if (!$("classt").hidden && C.etat !== "procedure") {
      const cl = ILCA.course.classement(C), iMoi = cl.findIndex(q => q.id === "moi");
      const lignes = [];
      cl.forEach((q, i) => { if (i < 4 || Math.abs(i - iMoi) <= 1) lignes.push([i, q]); });
      $("classt").innerHTML = lignes.map(([i, q]) => {
        const e = j.parId[q.id];
        const st = q.statut === "arrive" ? (q.dsq ? "DSQ" : "✓") : q.statut !== "course" ? q.statut : q.ocs && !q.retourFait ? "OCS" : q.penalite > 0 ? "⟳" : "";
        const eq = j.equipes && e.equipe ? `<i class="eq" style="background:${ILCA.couleursEquipes[e.equipe].ui}"></i>` : "";
        return `<div class="${q.id === "moi" ? "moi" : ""}"><b>${i + 1}</b>${eq}<span>${e.nation} ${e.numero}</span><i>${st}</i></div>`;
      }).join("");
    } else if (!$("classt").hidden) $("classt").innerHTML = `<div><span>${j.flotte.length} ${T("bateaux")}</span></div>`;
  }

  // ---------------------------------------------------------------
  // Arbitrage : incidents, tours, réclamations, appels à la voix
  // ---------------------------------------------------------------
  const NOMREGLE = { "10": "10 (bâbord / tribord)", "11": "11 (au vent / sous le vent)", "12": "12 (route libre derrière)", "13": "13 (virement)", "18": "18 (place à la marque)" };
  function traiterIncident(inc) {
    const j = J, f = j.parId[inc.fautif], a = j.parId[inc.autre];
    if (!f || !a) return;
    if (inc.fautif === "moi" || inc.autre === "moi") vibrer(inc.contact ? 120 : 40);
    const regle = T("règle") + " " + TR(NOMREGLE[inc.regle]);
    if (f.I) {
      if (j.rnd() < f.I.tours && f.P) { f.P.penalite += 1; f.P.cumCap = 0; inc.tours = true; if (a.joueur) hailIn(f.numero + " : " + T("Désolé, je fais mon 360°")); }
      else if (a.I && j.rnd() < a.I.proteste) deposer(a.id, f.id);
      if (!inc.tours && j.juryIA) j.aSiffler.push({ id: f.id, inc, t: j.t + ((ILCA.semirigideData.juryIA || {}).delaiBot || 3) });
      if (a.joueur && !inc.tours) { j.autreProt = f.id; j.tProtestable = j.t; bandeau(T("Incident avec") + " " + f.numero + " : " + T("c'est lui qui devait s'écarter") + " (" + regle + "). " + T("Tu peux protester."), "info"); }
    } else if (f.joueur) {
      inc.tj = j.t; j.incJoueur = inc;
      if (j.juryIA) j.aSiffler.push({ id: "moi", inc, t: j.t + ((ILCA.semirigideData.juryIA || {}).delaiJoueur || 6) });   // pas fait de lui-même : drapeau rouge
      if (a.I && j.rnd() < a.I.proteste) { deposer(a.id, "moi"); hailIn(a.numero + " : " + T("Protest !")); }
      bandeau(T("Incident avec") + " " + a.numero + " : " + T("tu devais t'écarter") + " (" + regle + "). " + T("Fais ton 360° (T)."));
    }
  }
  // Les IA qui ont la priorité sur le joueur le hèlent
  function appelsIA() {
    const j = J, B = j.moi.s, wd = j.vent.base().dir;
    for (const e of j.flotte) {
      if (!e.I || (e.P && e.P.statut !== "course")) continue;
      const dx = e.s.x - B.x, dz = e.s.z - B.z, d = Math.hypot(dx, dz);
      if (d > 25 || (j.hails[e.id] && j.t - j.hails[e.id] < 12)) continue;
      const rvx = (e.s.vx || 0) - (B.vx || 0), rvz = (e.s.vz || 0) - (B.vz || 0), rv2 = rvx * rvx + rvz * rvz;
      const tc = rv2 > 1e-4 ? clamp(-(dx * rvx + dz * rvz) / rv2, 0, 8) : 0;
      if (Math.hypot(dx + rvx * tc, dz + rvz * tc) > 6 || tc > 6) continue;
      const p = ILCA.regles.priorite(e.s, B, wd, null);
      if (p.s !== B) continue;
      j.hails[e.id] = j.t;
      hailIn(e.numero + " : " + T(p.regle === "10" ? "Tribord !" : p.regle === "11" ? "Lofe ! Lofe !" : p.regle === "18" ? "De l'eau !" : "Attention !"));
      bulle(e.id, p.regle === "10" ? "tribord" : p.regle === "11" ? "lofe" : p.regle === "18" ? "eau" : "tribord");
    }
    chambrer(j);
  }
  // ---------------------------------------------------------------
  // Chat et souris (Charles) : moitié chats, moitié souris ; la souris gagne si elle tient 3 min ;
  // le chat attrape en passant à moins de 7 m ; puis on inverse les rôles. Réglages : ILCA.modesFun.chat
  // ---------------------------------------------------------------
  const MCHAT = () => ILCA.modesFun.chat;
  { const CE = ILCA.couleursEquipes, st = document.documentElement.style; st.setProperty("--eqA", CE.A.ui); st.setProperty("--eqB", CE.B.ui); }   // couleurs d'équipe (data/palette.js)
  function initChat(j, c0) {
    j.chat = { centre: { x: c0.x, z: c0.z }, manche: 0, score: { moi: 0, eux: 0 }, roles: {}, pris: {}, t0: 0, fin: null, hors: {} };
    const ids = j.flotte.map(e => e.id), bots = ids.filter(id => id !== "moi").sort(() => j.rnd() - 0.5), nChats = Math.max(1, Math.floor(ids.length / 2));
    j.chat.roles.moi = "souris";   // première manche : tu fuis
    bots.forEach((id, i) => j.chat.roles[id] = i < nChats ? "chat" : "souris");
    for (const e of j.flotte) if (e.I) e.I.but = () => butChat(j, e);
    majChatHud.r = null; setTimeout(() => { if (J === j) { $("rFlags").innerHTML = ""; mancheChat(j); } }, 50);   // après la mise en place du HUD
  }
  // multi : le serveur tient les rôles, les prises et le score ; on affiche
  function initChatMulti(j, net) {
    j.chat = { multi: true, centre: { x: net.o.centre.x, z: net.o.centre.z }, manche: 0, score: { moi: 0, eux: 0 }, roles: {}, pris: {}, t0: 0, fin: null, hors: {} };
    majChatHud.r = null; setTimeout(() => { if (J === j) { $("rFlags").innerHTML = ""; if (net.chat) appliquerChat(j, net.chat); } }, 50);
  }
  function appliquerChat(j, m) {
    const c = j.chat; if (!c || !c.multi) return;
    const L = o => { const r = {}; for (const k in o) r[j.idLocal(k)] = o[k]; return r; };
    const roles = L(m.roles), pris = L(m.pris), moiS = j.idServeur("moi");
    const nouvelle = m.manche !== c.manche;
    for (const id in pris) if (!c.pris[id] && !nouvelle) {   // nouvelle prise
      if (id === "moi") { vibrer(200); toast(T("Attrapé !")); }
      else if (pris[id] === moiS) { vibrer(80); const e = j.parId[id]; toast(T("Attrapé !") + " " + (e ? e.numero : "")); }
      ILCA.son.sifflet && ILCA.son.sifflet(1);
    }
    const finNouvelle = m.fin != null && c.fin == null && !nouvelle;
    c.roles = roles; c.pris = pris; c.t0 = m.t0; c.fin = m.fin; c.manche = m.manche;
    const sc = m.score || {}; c.score.moi = sc[moiS] || 0; c.score.eux = Math.max(0, ...Object.keys(sc).filter(k => k !== moiS).map(k => sc[k]));
    j.flotte.forEach(e => etiquetteChat(j, e));
    if (nouvelle) { majChatHud.r = null; bandeau(texteMancheChat(j), "info"); ILCA.son.corne(1); }
    if (finNouvelle) { const gagne = roles.moi === m.gagnant; bandeau((m.gagnant === "chat" ? T("Les chats gagnent !") : T("Les souris gagnent !")) + " · " + T("on inverse les rôles"), gagne ? "ok" : "info"); ILCA.son.corne(2); }
  }
  function texteMancheChat(j) {
    const c = j.chat, M = MCHAT(), r = c.roles.moi;
    return T("Manche") + " " + c.manche + " · " + (r === "chat" ? T("Tu es le chat : attrape les souris !") + " (" + T("départ dans") + " " + M.avance + " s)" : T("Tu es une souris : fuis et tiens 3 min !"));
  }
  function etiquetteChat(j, e) {
    const c = j.chat, r = c.roles[e.id];
    if (e.id === "moi") return;
    bulle(e.id, c.pris[e.id] ? "Attrapé" : r === "chat" ? "Chat" : "Souris", null, { cle: e.id + "#role", duree: 1e9, classe: "r " + (c.pris[e.id] ? "pris" : r), sansNom: true, haut: -1.2 });
  }
  function mancheChat(j) {
    const c = j.chat, M = MCHAT();
    c.manche++; c.pris = {}; c.hors = {}; c.t0 = j.t; c.fin = null;
    j.flotte.forEach(e => etiquetteChat(j, e));
    bandeau(texteMancheChat(j), "info");
    ILCA.son.corne(1);
  }
  function plusProche(j, e, role) {
    const c = j.chat; let best = null, bd = 1e9;
    for (const o of j.flotte) {
      if (o === e || c.roles[o.id] !== role || (role === "souris" && c.pris[o.id])) continue;
      const d = Math.hypot(o.s.x - e.s.x, o.s.z - e.s.z); if (d < bd) { bd = d; best = o; }
    }
    return best ? { e: best, d: bd } : null;
  }
  function butChat(j, e) {
    const c = j.chat, M = MCHAT(), r = c.roles[e.id], me = e.s, ctr = c.centre;
    if (c.fin || c.pris[e.id]) return ctr;
    if (r === "chat") {
      if (j.t - c.t0 < M.avance) return ctr;
      const q = plusProche(j, e, "souris"); if (!q) return ctr;
      const lead = Math.min(6, q.d / 4);   // vise un peu devant la souris
      return { x: q.e.s.x + (q.e.s.vx || 0) * lead, z: q.e.s.z + (q.e.s.vz || 0) * lead };
    }
    const q = plusProche(j, e, "chat"); if (!q) return ctr;
    let dx = me.x - q.e.s.x, dz = me.z - q.e.s.z; const n = Math.hypot(dx, dz) || 1; dx /= n; dz /= n;
    let pt = { x: me.x + dx * 140, z: me.z + dz * 140 };
    const dc = Math.hypot(pt.x - ctr.x, pt.z - ctr.z);
    if (dc > M.zone * 0.8) { const k = (dc - M.zone * 0.8) / dc; pt = { x: pt.x + (ctr.x - pt.x) * k, z: pt.z + (ctr.z - pt.z) * k }; }   // on reste dans la zone
    return pt;
  }
  function majChat(j, dt) {
    const c = j.chat, M = MCHAT(); if (!c || c.multi) return;
    if (c.fin) { if (j.t > c.fin + M.pause) { for (const id in c.roles) c.roles[id] = c.roles[id] === "chat" ? "souris" : "chat"; mancheChat(j); } return; }
    const ecoule = j.t - c.t0;
    for (const e of j.flotte) {   // hors zone plus de 5 s : une souris est prise, un chat est prévenu
      const d = Math.hypot(e.s.x - c.centre.x, e.s.z - c.centre.z);
      c.hors[e.id] = d > M.zone ? (c.hors[e.id] || 0) + dt : 0;
      if (c.roles[e.id] === "souris" && !c.pris[e.id] && c.hors[e.id] > 5) prendreChat(j, e, null);
    }
    if (ecoule > M.avance) for (const ch of j.flotte) {
      if (c.roles[ch.id] !== "chat") continue;
      for (const so of j.flotte) if (c.roles[so.id] === "souris" && !c.pris[so.id] && Math.hypot(so.s.x - ch.s.x, so.s.z - ch.s.z) < M.rayonPrise) prendreChat(j, so, ch);
    }
    const restantes = j.flotte.filter(e => c.roles[e.id] === "souris" && !c.pris[e.id]);
    if (!restantes.length) finChat(j, "chat");
    else if (ecoule >= M.avance + M.duree) finChat(j, "souris");
  }
  function prendreChat(j, so, ch) {
    const c = j.chat; c.pris[so.id] = true; etiquetteChat(j, so);
    if (so.id === "moi") { vibrer(200); toast(T("Attrapé !")); } else if (ch && ch.id === "moi") { vibrer(80); toast(T("Attrapé !") + " " + (so.numero || "")); }
    if (ch && ch.I) bulle(ch.id, j.rnd() < 0.5 ? "facile" : "Attrapé !", null, {});
    ILCA.son.sifflet && ILCA.son.sifflet(1);
  }
  function finChat(j, gagnant) {
    const c = j.chat; c.fin = j.t;
    const gagne = c.roles.moi === gagnant; c.score[gagne ? "moi" : "eux"]++;
    bandeau((gagnant === "chat" ? T("Les chats gagnent !") : T("Les souris gagnent !")) + " · " + c.score.moi + " – " + c.score.eux + " · " + T("on inverse les rôles"), gagne ? "ok" : "info");
    ILCA.son.corne(2);
  }
  function majChatHud() {
    const j = J, c = j.chat, M = MCHAT(), B = j.moi.s, r = c.roles.moi, tc = c.multi && j.C ? j.C.t : j.t, ec = tc - c.t0;   // multi : horloge du serveur
    const reste = c.fin != null ? Math.max(0, c.fin + M.pause - tc) : ec < M.avance ? M.avance - ec : M.avance + M.duree - ec;
    $("rT").textContent = fmtT(reste); $("rT").className = c.fin != null ? "" : ec < M.avance ? "avance" : "";
    const rang = `${c.score.moi}<small> – </small>${c.score.eux}`;
    if (rang !== majChatHud.r) { $("rRang").innerHTML = rang; majChatHud.r = rang; }
    const q = plusProche(j, j.moi, r === "chat" ? "souris" : "chat"), fl = $("rFl");
    let txt = c.fin != null ? T("Nouvelle manche dans") + " " + Math.ceil(reste) + " s" : r === "chat" ? T("Chat") + (ec < M.avance ? " · " + T("attends") : " · " + T("attrape les souris")) : c.pris.moi ? T("Attrapé") + " · " + T("encourage les autres") : T("Souris") + " · " + T("fuis !");
    if (q && c.fin == null) {
      txt += " · " + Math.round(q.d) + " m";
      const brg = Math.atan2(q.e.s.x - B.x, -(q.e.s.z - B.z)) * R2D, rel = ((brg - B.cap * R2D + 540) % 360) - 180;
      fl.style.display = ""; fl.style.transform = "rotate(" + rel.toFixed(0) + "deg)";
    } else fl.style.display = "none";
    const dz = Math.hypot(B.x - c.centre.x, B.z - c.centre.z);
    if (dz > M.zone * 0.85) txt += " · " + T("bord de zone") + " " + Math.round(M.zone - dz) + " m";
    $("rNextT").textContent = txt; $("rNext").classList.toggle("alerte", dz > M.zone || (r === "souris" && !!q && q.d < 25 && c.fin == null));
  }

  // Survie (Charles) : le vent monte de 1 nd toutes les 20 s ; dessaler = éliminé ; le dernier debout gagne.
  // On reste dans un cercle autour du départ, donc on vire et on empanne dans la brise. Réglages : ILCA.modesFun.survie
  // ---------------------------------------------------------------
  const MSURV = () => ILCA.modesFun.survie;
  function initSurvie(j, c0) {
    const M = MSURV();
    j.surv = { centre: { x: c0.x, z: c0.z }, t0: j.t, force: M.depart, out: {}, ordre: [], hors: {}, tPrec: j.t, fin: null };
    if (j.multi) { j.surv.multi = true; j.surv.force = j.vent.forceImposee != null ? j.vent.forceImposee : M.depart; }
    else j.vent.forceImposee = M.depart;
    j.flotte.forEach((e, i) => { if (e.I) { e.survA = j.rnd() * 6.28; e.survS = j.rnd() < 0.5 ? 1 : -1; e.I.but = () => butSurvie(j, e); } });
    majSurvieHud.r = null;
    setTimeout(() => { if (J === j) { $("rFlags").innerHTML = ""; bandeau(T("Survie : le vent monte, ne dessale pas !"), "info"); ILCA.son.corne(1); } }, 50);
  }
  function butSurvie(j, e) {   // les bots tournent dans la zone : bouées imaginaires à 120° les unes des autres
    const v = j.surv, R = MSURV().zone * 0.6;
    let pt = { x: v.centre.x + Math.sin(e.survA) * R, z: v.centre.z - Math.cos(e.survA) * R };
    if (Math.hypot(pt.x - e.s.x, pt.z - e.s.z) < 50) { e.survA += e.survS * 2.1; pt = { x: v.centre.x + Math.sin(e.survA) * R, z: v.centre.z - Math.cos(e.survA) * R }; }
    return pt;
  }
  function sortirSurvie(j, e, pourquoi) {
    const v = j.surv; if (v.out[e.id]) return;
    v.out[e.id] = { t: j.t - v.t0, force: v.force, pourquoi }; v.ordre.push(e.id);
    if (e.I) { e.horsJeu = true; e.I.but = () => v.centre; }
    if (e.id === "moi") {
      bandeau(T(pourquoi === "zone" ? "Sorti de la zone : éliminé" : "Dessalé : éliminé") + " · " + Math.round(v.force) + " " + T("nds"));
      vibrer([200, 100, 200]); if (j.flotte.length > 1) j.accel = ILCA.physique.accelSpectateur || 3;
    } else bulle(e.id, j.rnd() < 0.6 ? "oups" : "Dessalé", null, {});
  }
  function majSurvie(j) {
    const v = j.surv, M = MSURV(); if (!v || v.fin != null) return;
    if (v.multi) {   // multi : le serveur fait monter le vent et élimine ; on reprend son état (fiches)
      if (j.vent.forceImposee != null) v.force = j.vent.forceImposee;
      for (const e of j.flotte) if (e.P && e.P.statut === "ELIM" && !v.out[e.id]) { v.out[e.id] = { t: j.t - v.t0, force: v.force }; if (e.id !== "moi") bulle(e.id, j.rnd() < 0.6 ? "oups" : "Dessalé", null, {}); }
      return;
    }
    const dt = j.t - v.tPrec; v.tPrec = j.t;
    const f = Math.min(M.max, M.depart + Math.floor((j.t - v.t0) / M.intervalle) * M.pas);
    if (f !== v.force) { v.force = f; j.vent.forceImposee = f; if (f % 5 === 0) toast(T("Vent") + " " + f + " " + T("nds")); }
    for (const e of j.flotte) {
      if (v.out[e.id]) continue;
      if (e.s.chavire) { sortirSurvie(j, e, "chavire"); continue; }
      const d = Math.hypot(e.s.x - v.centre.x, e.s.z - v.centre.z);
      v.hors[e.id] = d > M.zone ? (v.hors[e.id] || 0) + dt : 0;
      if (v.hors[e.id] > M.sortie) sortirSurvie(j, e, "zone");
    }
    const restants = j.flotte.filter(e => !v.out[e.id]);
    if (restants.length > (j.flotte.length > 1 ? 1 : 0)) return;
    // fini : le dernier debout gagne (seul sur l'eau : on tient le plus longtemps possible)
    if (restants[0]) { v.out[restants[0].id] = { t: j.t - v.t0, force: v.force, gagne: true }; v.ordre.push(restants[0].id); }
    v.fin = j.t; j.accel = 1;
    const gagne = restants[0] && restants[0].id === "moi";
    bandeau(gagne ? T("Tu gagnes la Survie !") : (restants[0] ? restants[0].nom + " " + T("gagne la Survie") : T("Fin de la Survie")), gagne ? "ok" : "info");
    ILCA.son.corne(2);
    if (gagne && j.flotte.length > 1) { const e = j.flotte.find(x => x.I); if (e) bulle(e.id, "bravo"); }
    setTimeout(() => { if (J === j) finSurvie(j); }, 3000);
  }
  function finSurvie(j) {
    if (j.fini) return; j.fini = true; j.accel = 1;
    const v = j.surv, n = j.flotte.length, ordre = v.ordre.slice().reverse();
    j.survRes = ordre.map((id, i) => ({ id, place: i + 1, ...v.out[id] }));
    const m = j.survRes.find(r => r.id === "moi");
    ST.ajouterHisto({ d: Date.now(), mode: "survie", lieu: j.cfg.lieu, place: m ? m.place : null, code: m ? "" : "DNF", n, t: m ? m.t : null });
    ILCA.ui.resultats(j);
  }
  function majSurvieHud() {
    const j = J, v = j.surv, M = MSURV(), B = j.moi.s; if (!v) return;
    const ec = v.multi && j.C ? j.C.t : (v.fin != null ? v.fin : j.t) - v.t0;   // multi : l'horloge du serveur
    $("rT").textContent = fmtT(ec); $("rT").className = "";
    const reste = j.flotte.filter(e => !v.out[e.id] || v.out[e.id].gagne).length;
    const rang = j.flotte.length > 1 ? `${reste}<small> / ${j.flotte.length}</small>` : "";
    if (rang !== majSurvieHud.r) { $("rRang").innerHTML = rang; majSurvieHud.r = rang; }
    const prochain = v.force < M.max ? Math.ceil(M.intervalle - (ec % M.intervalle)) : null;
    let txt = T("Vent") + " " + v.force + " " + T("nds") + (prochain != null && v.fin == null ? " · +" + M.pas + " " + T("dans") + " " + prochain + " s" : "");
    if (v.out.moi && v.fin == null) txt = T("Éliminé") + " · " + txt;
    const dz = Math.hypot(B.x - v.centre.x, B.z - v.centre.z), fl = $("rFl");
    if (dz > M.zone * 0.8 && !v.out.moi) {
      txt += " · " + T("bord de zone") + " " + Math.round(M.zone - dz) + " m";
      const brg = Math.atan2(v.centre.x - B.x, -(v.centre.z - B.z)) * R2D, rel = ((brg - B.cap * R2D + 540) % 360) - 180;
      fl.style.display = ""; fl.style.transform = "rotate(" + rel.toFixed(0) + "deg)";
    } else fl.style.display = "none";
    $("rNextT").textContent = txt; $("rNext").classList.toggle("alerte", dz > M.zone || (prochain != null && prochain <= 3));
  }

  // Les bots chambrent (Charles) : un bot qui dessale, qui finit devant toi, ou qui te voit dessaler ou gagner
  function chambrer(j) {
    if (j.multi) return;
    const B = j.moi.s, P = j.moi.P, r = j.rnd;
    for (const e of j.flotte) {
      if (!e.I) continue;
      const d = Math.hypot(e.s.x - B.x, e.s.z - B.z), ch = !!e.s.chavire, fini = e.P && e.P.statut === "arrive";
      if (ch && !e._ch && d < 150 && r() < 0.5) bulle(e.id, "oups");
      if (fini && !e._fini && P && P.statut === "course" && d < 200 && r() < 0.35) bulle(e.id, "facile");
      e._ch = ch; e._fini = fini;
    }
    const proche = () => j.flotte.filter(e => e.I && Math.hypot(e.s.x - B.x, e.s.z - B.z) < 60).sort(() => r() - 0.5)[0];
    if (B.chavire && !j._chMoi && r() < 0.6) { const e = proche(); if (e) bulle(e.id, r() < 0.5 ? "facile" : "oups"); }
    j._chMoi = !!B.chavire;
    const gagne = P && P.statut === "arrive" && !P.dsq && j.flotte.every(e => e === j.moi || !e.P || e.P.statut !== "arrive" || e.P.arriveeT >= P.arriveeT);
    if (gagne && !j._gagneMoi) { const e = proche(); if (e) bulle(e.id, "bravo"); }
    j._gagneMoi = gagne;
  }

  // ---------------------------------------------------------------
  // Entraînement : mesures
  // ---------------------------------------------------------------
  function mesureDepart() {
    const j = J, C = j.C, B = j.moi.s;
    const proue = { x: B.x + Math.sin(B.cap) * 2.03, z: B.z - Math.cos(B.cap) * 2.03 };
    const d = -ILCA.course.cote(C, proue);
    const M = { x: (C.mk.C.x + C.mk.V.x) / 2, z: (C.mk.C.z + C.mk.V.z) / 2 };
    const lat = ((B.x - M.x) * C.p.x + (B.z - M.z) * C.p.z) / C.o.ligne + 0.5;   // 0 = viseur, 1 = comité
    const m = { d: Math.round(d * 10) / 10, v: Math.round(B.v / S.KN * 10) / 10, place: Math.round(clamp(lat, -0.5, 1.5) * 100), ocs: d < 0, date: Date.now() };
    ST.entr.departs.unshift(m); ST.entr.departs = ST.entr.departs.slice(0, 50); ST.sauverEntr();
    const der = ST.entr.departs.slice(0, 10), bons = der.filter(x => !x.ocs);
    $("entrS").innerHTML = `<b>${m.ocs ? T("OCS de") + " " + (-m.d) + " m" : T("À") + " " + m.d + " m " + T("de la ligne")}</b>, ${m.v} ${T("nds")}, ${T("place")} ${m.place} % (0 = ${T("viseur")})<br>` +
      `${T("10 derniers")} : ${bons.length ? T("moyenne") + " " + fmt(bons.reduce((s, x) => s + x.d, 0) / bons.length, 1) + " m, " : ""}${der.length - bons.length} OCS`;
    j.stats.departMesure = true; j.stats.tNouvelle = j.t + 20;
  }
  function suiviVirement(dt) {
    const j = J, B = j.moi.s, st = j.stats, wd = j.vent.base().dir * D2R;
    const vmg = Math.abs((B.vx || 0) * Math.sin(wd) - (B.vz || 0) * Math.cos(wd));   // m/s vers (ou sous) le vent
    st.vHist.push({ v: B.v, vmg, t: j.t }); while (st.vHist.length && st.vHist[0].t < j.t - 6) st.vHist.shift();
    const V = st.virement;
    if (V) {
      V.vMin = Math.min(V.vMin, B.v); V.perte += (V.vmg0 - vmg) * dt; V.duree += dt;
      if (!V.tRelance && V.vMin < V.v0 * 0.9 && B.v >= V.v0 * 0.9 && j.t - V.t0 > 2) V.tRelance = j.t - V.t0;
      if (V.duree > 15) {
        const m = { type: V.type, v0: +(V.v0 / S.KN).toFixed(1), vMin: +(V.vMin / S.KN).toFixed(1), relance: V.tRelance ? +V.tRelance.toFixed(1) : null, perdu: +V.perte.toFixed(1), date: Date.now() };
        ST.entr.virements.unshift(m); ST.entr.virements = ST.entr.virements.slice(0, 50); ST.sauverEntr();
        const memes = ST.entr.virements.filter(x => x.type === m.type).slice(0, 10), best = Math.min(...memes.map(x => x.perdu));
        $("entrS").innerHTML = `<b>${T(m.type === "virement" ? "Virement" : "Empannage")}</b> : ${m.v0} → ${m.vMin} ${T("nds")}, ${T("relance")} ${m.relance != null ? m.relance + " s" : "–"}, <b>${m.perdu} m ${T("perdus")}</b><br>${T("meilleur des 10 derniers")} : ${best} m`;
        st.virement = null;
      }
    }
  }
  function debutVirement(type) {
    const st = J.stats;
    const avant = st.vHist.filter(h => h.t < J.t - 1.5);
    if (!avant.length || st.virement) return;
    const v0 = avant.reduce((s, h) => s + h.v, 0) / avant.length, vmg0 = avant.reduce((s, h) => s + h.vmg, 0) / avant.length;
    st.virement = { type, v0, vmg0, vMin: v0, perte: 0, duree: 0, t0: J.t, tRelance: null };
  }
  function suiviBouee() {
    const j = J, P = j.moi.P, B = j.moi.s, st = j.stats; if (!j.C || !P || P.statut !== "course") return;
    const cb = ILCA.course.cible(j.C, P); if (!cb || !cb.m) return;
    const d = Math.hypot(cb.x - B.x, cb.z - B.z);
    if (d < 25 && (!st.zone || st.zone.cle !== cb.m + P.i)) st.zone = { cle: cb.m + P.i, nom: cb.m, t0: j.t, v0: B.v };
  }
  function finBouee() {
    const j = J, st = j.stats, Z = st.zone; if (!Z) return;
    const m = { nom: Z.nom, temps: +(j.t - Z.t0).toFixed(1), v0: +(Z.v0 / S.KN).toFixed(1), v1: +(j.moi.s.v / S.KN).toFixed(1), date: Date.now() };
    ST.entr.bouees.unshift(m); ST.entr.bouees = ST.entr.bouees.slice(0, 50); ST.sauverEntr();
    const memes = ST.entr.bouees.filter(x => x.nom === m.nom).slice(0, 10), best = Math.min(...memes.map(x => x.temps));
    $("entrS").innerHTML = `<b>${T("Bouée")} ${m.nom}</b> : ${m.temps} s ${T("dans les 25 m")}, ${m.v0} → ${m.v1} ${T("nds")}<br>${T("meilleur")} : ${best} s`;
    st.zone = null;
  }

  // ---------------------------------------------------------------
  // Fin de course, résultats, jury
  // ---------------------------------------------------------------
  // ---------------------------------------------------------------
  // Multijoueur : envoi de mon bateau, horloge du comité, messages du serveur
  // ---------------------------------------------------------------
  let tEnvoi = 0;
  function majReseau(j, dt) {
    const N = ILCA.reseau, B = j.moi.s;
    tEnvoi += dt;
    if (tEnvoi >= 0.1 && !j.jury && !j.equipier && !j.spectateur) {
      tEnvoi = 0;
      N.envoyer({ t: "etat", s: { x: +B.x.toFixed(2), z: +B.z.toFixed(2), cap: +B.cap.toFixed(4), v: +B.v.toFixed(2), vx: +(B.vx || 0).toFixed(2), vz: +(B.vz || 0).toFixed(2), TWA: +(B.TWA || 0).toFixed(1), AWA: +(B.AWA || 0).toFixed(1),
        coteBome: B.coteBome, th: +(B.th || 0).toFixed(3), ecoute: +(B.ecoute || 0).toFixed(2), barre: +(B.barre || 0).toFixed(2), surf: +(B.surf || 0).toFixed(2), vol: +(B.vol || 0).toFixed(2), spi: B.spi ? 1 : 0, chavire: !!B.chavire, vire: B.tVirement != null ? +(B.t - B.tVirement).toFixed(2) : -1 } });
    }
    // horloge du comité : on suit celle du serveur (petits rattrapages, pas de saut)
    if (N.cT != null && j.C) { const cible = N.cT + (performance.now() / 1000 - N.tCT) + (N.rtt || 0.1) / 2, e = cible - j.C.t; if (Math.abs(e) > 2) j.C.t = cible; else if (Math.abs(e) > 0.05) j.C.t += e * Math.min(1, dt * 2); }
    if (j.jury && j.semi && tEnvoi >= 0.1) {
      tEnvoi = 0; const Z = j.semi.Z;
      if (Z.drapeau && j.t - (j.tDrap || -9) > 6) Z.drapeau = 0;
      N.envoyer({ t: "semi", e: ILCA.semirigide.etatReseau(Z) });
    }
    if (!N.connecte() && !j.coupeVu) { j.coupeVu = true; bandeau(T("Connexion perdue : reconnexion…"), "info"); }
    else if (N.connecte() && j.coupeVu) { j.coupeVu = false; bandeau(T("Reconnecté"), "info"); }
  }
  (function ecouterReseau() {
    const N = ILCA.reseau; if (!N) return;
    const ok = () => J && J.multi;
    N.sur("vent", m => { if (ok()) J.vent.appliquer(m.e, (N.rtt || 0.1) / 2); });
    N.sur("fiches", m => {
      if (!ok() || !J.C) return;
      for (const f of m.f) {
        const id = J.idLocal(f[0]), e = J.parId[id]; if (!e || !e.P) continue;
        const P = e.P;
        if (id === "moi") {
          if ((f[1] === "DNF" || f[1] === "DSQ") && P.statut === "course") P.statut = f[1];
          if (f[1] === "ELIM" && P.statut === "course") { P.statut = "ELIM"; if (!j.surv) P.evts.push({ k: "elim", txt: "Éliminé : dernier à la bouée" }); }
          if (f[1] === "arrive" && P.statut === "course" && j.net && j.net.cfg && ["elim", "survie"].includes(j.net.cfg.jeu)) { P.statut = "arrive"; P.arriveeT = f[4]; P.evts.push({ k: "arrivee" }); }
          continue;
        }
        P.statut = f[1]; P.i = f[2]; P.penalite = f[3]; P.arriveeT = f[4]; P.ocs = !!f[5]; P.retourFait = !f[5]; P.dsq = !!f[6]; P.progres = f[7];
      }
      if (m.premierT != null && J.C.premierT == null) J.C.premierT = m.premierT;
    });
    N.sur("incident", m => {
      if (!ok()) return;
      const autre = J.idLocal(m.autre), e = J.parId[autre]; if (!e) return;
      const regle = T("règle") + " " + TR(NOMREGLE[m.regle] || m.regle);
      if (m.role === "fautif") { J.incJoueur = { fautif: "moi", autre, tj: J.t, tours: false, regle: m.regle }; vibrer(120); bandeau(T("Incident avec") + " " + e.numero + " : " + T("tu devais t'écarter") + " (" + regle + "). " + T("Fais ton 360° (T).")); }
      else { J.autreProt = autre; J.tProtestable = J.t; bandeau(T("Incident avec") + " " + e.numero + " : " + T("c'est lui qui devait s'écarter") + " (" + regle + "). " + T("Tu peux protester."), "info"); }
    });
    N.sur("penalite", m => { if (!ok() || !J.moi.P) return; J.moi.P.penalite += m.n; J.moi.P.cumCap = 0; ILCA.son.sifflet(2); vibrer([40, 60, 40]); bandeau(TR(m.txt)); });
    N.sur("jury", m => { if (!ok()) return; J.juryTxt.push(`<div class="jury">${TR(m.txt)}</div>`); if (J.idLocal(m.par) === "moi" || J.idLocal(m.contre) === "moi") { ILCA.son.sifflet(m.sanction ? 2 : 1); bandeau(T("Jury") + " · " + TR(m.txt), "info"); } });
    N.sur("hail", m => { if (ok()) hailIn(TR(m.txt)); });
    N.sur("emote", m => { if (ok() && m.id !== N.id) { if (m.spect) reaction(m.spect, m.k); else bulle(J.idLocal(m.id), m.k); } });
    N.sur("talkie", m => { if (ok() && m.id !== N.id) talkieRecu(m); });
    // à deux : l'équipier pompe, surfe et envoie/affale le spi sur notre bateau
    N.sur("equipier", m => { if (!ok() || !J.duo) return; if (m.k === "pompe") pompeDemande = true; else if (m.k === "surf") surfDemande = true; else if (m.k === "spi") { J.moi.s.spiHisse = !!m.v; toast(T(m.v ? "Spi envoyé" : "Spi affalé")); } else if (m.k === "choquer") J.choquerEq = !!m.v; });
    N.sur("chat", m => { if (ok() && J.chat) appliquerChat(J, m); });
    N.sur("parcours", m => {
      if (!ok() || !J.C) return;
      if (ILCA.course.changerParcours(J.C, m.k, m.ang)) J.C.evts.push({ k: "parcours", txt: m.txt, son: 2 });
    });
    N.sur("evt", m => { if (!ok()) return; if (m.k === "info" || m.k === "dnf") bandeau(TR(m.txt), "info"); else if (m.k === "elim") { bandeau(TR(m.txt)); toast(T("Éliminé")); vibrer([150, 80, 150]); } });
    N.sur("aJuger", m => { if (ok()) ILCA.ui.aJuger(m); });
    N.sur("sono", m => { if (ok()) jouerSono(m); });
    N.sur("remorque", m => { if (!ok()) return; J.remorques = J.remorques || {}; J.remorques[m.par] = m.ids || []; if (J.jury && m.par === J.idServeur("moi")) J.maRemorque = (m.ids || []).map(id => J.idLocal(id)); });
    N.sur("drapeau", m => {
      if (!ok()) return;
      const id = J.idLocal(m.cible), e = J.parId[id], rouge = m.c === "rouge";
      if (m.par !== N.id) {
        const q = J.semisD[m.par]; if (q) R.drapeauSemi(q.V, rouge ? 1 : 2);
        if (!(id === "moi" && rouge)) { if (rouge) ILCA.son.sifflet(2); else ILCA.son.siffletLong(); }   // (drapeau rouge pour moi : le sifflet vient avec la pénalité)
      }
      if (id === "moi" && !J.jury) { vibrer([60, 60, 60]); if (!rouge) bandeau(T("Drapeau vert du jury : pas de pénalité"), "info"); }
      else if (e && m.par !== N.id) hailIn(T("Jury") + " : " + T(rouge ? "drapeau rouge pour" : "drapeau vert pour") + " " + e.numero);
    });
    N.sur("resultats", m => { if (ok()) finMulti(m); });
    N.sur("zods", m => {   // course de zod : passages de chacun (le serveur les compte d'après les positions)
      if (!ok() || !J.zodCourse || !Array.isArray(m.r)) return;
      const K = J.zodCourse, avant = (K.r[N.id] || [0])[0];
      K.r = Object.fromEntries(m.r.map(x => [x[0], [x[1] | 0, x[2]]]));
      const apres = (K.r[N.id] || [0])[0];
      if (apres > avant) { ILCA.son.ding(apres >= K.circuit.length ? 2 : 0); vibrer(30); if (apres >= K.circuit.length) ILCA.son.corne(1); }
    });
  })();
  function finMulti(m) {
    const j = J; if (j.fini) return; j.fini = true; j.accel = 1;
    if (m.zod) {   // course de zod : résultats à part (pas de voiliers), une boîte pour chaque course
      j.zodRes = m.lignes; j.zodTotal = m.total; { const N = ILCA.reseau, l = m.lignes.find(x => x.id === (N && N.id)); gagnerCles(j, l && l.pts.place, m.lignes.length, !l || l.arriveeT == null); } ILCA.son.corne(1);
      setTimeout(() => { if (J === j) ILCA.ui.resultats(j); }, 2500); return;
    }
    const C = j.C, pts = {};
    for (const l of m.lignes) {
      const id = j.idLocal(l.id), e = j.parId[id]; pts[id] = l.pts;
      if (e && e.P) { e.P.statut = l.statut; e.P.arriveeT = l.arriveeT; e.P.dsq = l.dsq; }
    }
    for (const q of C.flotte) if (!pts[q.id]) pts[q.id] = { place: null, pts: C.flotte.length + 1, code: "DNC" };
    j.resultat = pts;
    if (j.surv) {
      j.surv.fin = j.surv.fin != null ? j.surv.fin : j.t;
      j.survRes = m.lignes.map((l, i) => ({ id: j.idLocal(l.id), place: i + 1, t: l.statut === "arrive" ? l.arriveeT : l.elimT != null ? l.elimT : null, force: l.force, gagne: l.statut === "arrive", pourquoi: l.statut === "ELIM" ? "chavire" : l.statut }));
    }
    { const N = ILCA.reseau; j.eloMoi = m.elo && N && m.elo[N.id] || null;   // Elo (serveur) et copains croisés
      const Pa = ILCA.partie; if (m.flotte && Pa && Pa.ajouterCopains) Pa.ajouterCopains(m.flotte.filter(f => !f.bot && f.pseudo).map(f => f.pseudo)); }
    const r = pts.moi || {};
    if (!j.jury && !j.spectateur) gagnerCles(j, r.place, C.flotte.length, ["DNF", "DNS", "DNC"].includes(j.moi.P && j.moi.P.statut));
    if (!j.jury && !j.spectateur && C.flotte.length >= 3) ST.ajouterTrophee(r.place, { lieu: j.cfg.lieu, mode: "multi" });
    if (!j.jury && !j.spectateur) ST.ajouterHisto({ d: Date.now(), mode: "multi", lieu: j.cfg.lieu, place: r.place, code: r.code, n: C.flotte.length, t: j.moi.P && j.moi.P.arriveeT });
    // régate en plusieurs manches : classement général envoyé par le serveur
    if (m.general) { j.general = m.general.map(l => Object.assign({}, l, { id: j.idLocal(l.id) })); j.serieM = Array.from({ length: m.nM }); }
    if (m.entracte) {   // le serveur relance tout seul : on reste sur l'eau avec le compte à rebours
      const E = m.entracte;
      j.entracte = { tDepart: j.t + E.dans, proc: 0, n: E.n, nbM: E.nbM, multi: true };
      ILCA.son.corne(1);
      bandeau(T("Manche") + " " + (E.n - 1) + " : " + (r.place ? r.place + (r.place === 1 ? T("er") : T("e")) : r.code || "–") + " · " + T("le comité relance bientôt"), "info");
      majEntracte(j); return;
    }
    podiumPuis(j);
  }
  // clés des boîtes (data/skins.js cles) : manche finie, abandon, podium ; le total de la manche est montré dans les résultats
  function gagnerCles(j, place, n, abandon) {
    const G = ILCA.skins.cles, K = ST.skins; let c = abandon ? G.abandon : G.finie;
    if (!abandon && n >= 3 && place) c += place === 1 ? G.victoire : place <= 3 ? G.podium : 0;
    K.cles = (K.cles || 0) + c; j.cles = (j.cles || 0) + c; ST.sauverSkins(); return c;
  }
  function finDeCourse() {
    const j = J; if (j.fini) return;
    if (j.equipeT) return;   // équipe technique : la journée continue, il faut rentrer au port
    j.fini = true; j.accel = 1;
    const C = j.C;
    for (const pr of j.protets) pr.t = -99;   // réclamations encore en attente : jugées tout de suite
    majJury();
    const pts = ILCA.course.points(C);
    j.resultat = pts;
    const P = j.moi.P, r = pts.moi;
    if (!j.mode.startsWith("entr")) gagnerCles(j, r.place, C.flotte.length, ["DNF", "DNS", "DNC"].includes(P.statut));
    if (j.mode === "chrono" && P.statut === "arrive" && !P.dsq) {
      const rec = ST.record(j.cle);
      j.nouveauRecord = !rec || P.arriveeT < rec.t; j.ancienRecord = rec ? rec.t : null;
      if (j.nouveauRecord) ST.poserRecord(j.cle, P.arriveeT, j.tracePerso);
    }
    if (!j.mode.startsWith("entr")) ST.ajouterHisto({ d: Date.now(), mode: j.mode, lieu: j.cfg.lieu, place: r.place, code: r.code, n: C.flotte.length, t: P.arriveeT });
    if (!j.mode.startsWith("entr") && j.mode !== "chrono" && C.flotte.length >= 3) ST.ajouterTrophee(r.place, { lieu: j.cfg.lieu, mode: j.mode });
    // régate en plusieurs manches enchaînées sur l'eau : entracte, le comité relance, classement général à la fin
    const nbM = j.mode === "regate" ? (+j.cfg.manchesEau || 1) : 1;
    if (nbM > 1) {
      j.serieM = j.serieM || [];
      j.serieM.push({ pts: Object.fromEntries(Object.entries(pts).map(([k, v]) => [k, { pts: v.pts, place: v.place, code: v.code }])), jury: j.juryTxt.slice() });
      j.general = classementGeneral(j);
      if (j.serieM.length < nbM) { entracte(j, nbM); return; }
    }
    if (j.mode === "champ" && ST.champ) {
      ST.champ.manches.push({ lieu: j.cfg.lieu, pts: Object.fromEntries(Object.entries(pts).map(([k, v]) => [k, { pts: v.pts, code: v.code }])) });
      ST.sauverChamp();
    }
    podiumPuis(j);
  }

  // Classement général des manches courues : somme des points, retrait de la plus mauvaise à partir de 4 manches
  function classementGeneral(j) {
    const M = j.serieM, ret = M.length >= 4 ? 1 : 0, ids = Object.keys(M[0].pts);
    const L = ids.map(id => {
      const p = M.map(m => (m.pts[id] || { pts: j.flotte.length + 1 }).pts), tri = p.slice().sort((a, b) => b - a);
      const net = p.reduce((a, b) => a + b, 0) - tri.slice(0, ret).reduce((a, b) => a + b, 0);
      return { id, p, net, codes: M.map(m => (m.pts[id] || {}).code || "") };
    }).sort((a, b) => a.net - b.net || a.p[a.p.length - 1] - b.p[b.p.length - 1]);
    L.forEach((l, i) => l.rang = i + 1); return L;
  }
  // Entre deux manches : le comité annonce la suivante ; on reste sur l'eau et on revient vers la ligne
  function entracte(j, nbM) {
    const pause = +j.cfg.pauseManches || 120, proc = (+j.cfg.procedure || 2) * 60;
    j.entracte = { tDepart: j.t + Math.max(pause, proc + 10), proc, n: j.serieM.length + 1, nbM };
    j.fini = false; j.attenteFin = true; j.accel = 1; j.tFin = 0;
    ILCA.son.corne(1);
    const r = j.serieM[j.serieM.length - 1].pts.moi || {};
    bandeau(T("Manche") + " " + j.serieM.length + " : " + (r.place ? r.place + (r.place === 1 ? T("er") : T("e")) : r.code || "–") + " · " + T("le comité relance bientôt"), "info");
    majEntracte(j);
  }
  function majEntracte(j) {
    const E = j.entracte, el = $("entracte");
    if (!E) { el.hidden = true; return; }
    const reste = Math.max(0, E.tDepart - j.t);
    if (!E.multi && reste <= E.proc + 0.5) {   // signal d'attention : nouvelle procédure, même zone, face au vent du moment
      j.entracte = null; j.attenteFin = false; el.hidden = true;
      nouvelleProcedure(true);
      bandeau(T("Manche") + " " + E.n + " / " + E.nbM + " : " + T("signal d'attention"), "info");
      return;
    }
    el.hidden = false;
    $("entT").textContent = T("Manche") + " " + E.n + " / " + E.nbM + " · " + T("départ dans");
    $("entC").textContent = Math.floor(reste / 60) + ":" + String(Math.floor(reste % 60)).padStart(2, "0");
    const G = j.general || [], moi = G.find(l => l.id === "moi"), top = G.slice(0, 5);
    if (moi && !top.includes(moi)) top.push(moi);
    $("entTab").innerHTML = top.map(l => { const e = j.parId[l.id] || {}; return `<tr class="${l.id === "moi" ? "moi" : ""}"><td>${l.rang}</td><td>${e.numero || ""}</td><td>${(e.nom || "").slice(0, 14)}</td><td>${l.p.join(" + ")} = ${l.net}</td></tr>`; }).join("");
  }

  // ---------------------------------------------------------------
  // Boucle
  // ---------------------------------------------------------------
  let last = performance.now(), acc = 0, tHud = 0, tCarte = 0, tAppels = 0, tRegl = 0, tTrace = 0;
  const DT = 1 / 120;
  // ---------------------------------------------------------------
  // Jury : semi-rigide (volant = pouce à gauche, manette des gaz et trim à droite, drapeaux rouge / vert)
  // ---------------------------------------------------------------
  let trimTenu = 0;
  function pasJury(dt) {
    if (J.equipeT) { ILCA.equipeJeu.pas(J, dt, { keys, barre: barreKey, estEau, vibrer, hail: hailIn }); return; }
    const j = J, Z = j.semi.Z, vent = j.vent, SR = ILCA.semirigide;
    const tactile = zoneB.actif && barreTouch != null;
    const vol = tactile ? Math.sign(barreTouch) * Math.pow(Math.abs(barreTouch), 1.25) : barreKey;
    if (keys.ArrowUp || keys.ArrowDown) {   // flèches : les deux manettes ensemble (on les ramène d'abord au même cran)
      const g = clamp(0.5 * (j.gazB + j.gazT) + (keys.ArrowUp ? 1 : -1) * dt * 0.8, -1, 1); j.gazB = j.gazT = g; placerGaz(g, g);
    }
    const trim = (trimTenu > 0 || keys.KeyE ? 1 : 0) - (trimTenu < 0 || keys.KeyD ? 1 : 0);
    if (!j.tMerF || j.t - j.tMerF > 1) { j.merF = SR.merFormee(j.mer); j.tMerF = j.t; }
    const px = Z.x, pz = Z.z;
    SR.pas(Z, { gazB: j.gazB, gazT: j.gazT, volant: vol, trim }, dt, { surface: R.surface, t: j.t + dt, mer: j.merF, courant: vent.courant(Z.x, Z.z) });
    // terre : on s'arrête
    if (!estEau(Z.x + Math.sin(Z.cap) * 3.4, Z.z - Math.cos(Z.cap) * 3.4)) { Z.x = px; Z.z = pz; Z.v = Math.min(Z.v, 0) * 0.5; }
    // voiliers, comité, bouées : le semi-rigide rebondit dessus, eux ne bougent pas
    const ob = [];
    for (const e of j.flotte) if (!e.joueur) ob.push(e.s.x, e.s.z, 3.0);
    if (j.C) for (const id in j.C.mk) { const m = j.C.mk[id]; ob.push(m.x, m.z, id === "C" ? 6 : 2.2); }
    for (let i = 0; i < ob.length; i += 3) {
      const dx = Z.x - ob[i], dz = Z.z - ob[i + 1], d = Math.hypot(dx, dz), rr = ob[i + 2] + 1.6;
      if (d < rr && d > 0.01) { Z.x = ob[i] + dx / d * rr; Z.z = ob[i + 1] + dz / d * rr; if (!Z.touche) { Z.v *= 0.5; Z.evts.push({ k: "touche" }); } Z.touche = 0.6; }
    }
    if (Z.touche) Z.touche = Math.max(0, Z.touche - dt);
    const w = vent.a(Z.x, Z.z); Z.TWS = w.force; Z.TWA = S.wrap180(w.dir - Z.cap * R2D); j.ventLocal = w;
  }
  // Jury IA : le semi-rigide reste derrière le joueur (un peu sur le côté), file vers un bateau fautif qui n'a pas fait
  // son 360°, montre le drapeau rouge avec un coup de sifflet : le 360° devient obligatoire (Charles)
  // ---------------- Commentateur (Charles : voix + texte, ton drôle) ----------------
  function phrase(cle, v) {
    const CM = ILCA.commentateur, L = (ST.profil.langue === "en" ? CM.en : CM.fr)[cle];
    if (!L || !L.length) return "";
    return L[Math.floor(Math.random() * L.length)].replace(/\{(\w)\}/g, (_, k) => v && v[k] != null ? v[k] : "");
  }
  function commenter(cle, v, force) {
    const j = J; if (!j || !j.com || ST.options.commentateur === false) return;
    const CM = ILCA.commentateur;
    if (!force && j.t - j.com.tDernier < CM.ecartMin) return;
    const txt = phrase(cle, v); if (!txt) return;
    j.com.tDernier = j.t;
    const c = $("comment"); c.textContent = txt; c.hidden = false; c.classList.remove("on"); void c.offsetWidth; c.classList.add("on");
    clearTimeout(commenter.h); commenter.h = setTimeout(() => { c.hidden = true; }, 5200);
    ILCA.son.commenter(txt, ST.profil.langue === "en" ? "en" : "fr", CM.voix);
  }
  const nomCom = e => e ? (e.joueur ? (ST.profil.nom || "toi") : (e.nom || e.numero)) : "";
  function majCommentaire() {
    const j = J, C = j.C; if (!j.com || !C || C.libre) return;
    const k = j.com, en = j.flotte.filter(e => e.P);
    for (const e of en) {
      const s = e.s, P = e.P, st = k.etat[e.id] || (k.etat[e.id] = { chav: false, pen: P.penalite || 0, statut: P.statut });
      if (s.chavire && !st.chav && C.etat === "course" && P.statut === "course") commenter(s.pourquoiChute === "catapulte" ? "catapulte" : !s.planche ? "chavire" : "chute", { n: nomCom(e) }, s.pourquoiChute === "catapulte");
      st.chav = !!s.chavire;
      if ((P.penalite || 0) > st.pen && C.etat === "course") commenter("penalite", { n: nomCom(e) });
      st.pen = P.penalite || 0;
      if (P.statut !== st.statut) {
        if (P.statut === "ELIM") commenter("elim", { n: nomCom(e) });
        if (P.statut === "arrive" && e.joueur && !k.premierFait) { /* gagné : annoncé par "premier" */ }
        else if (P.statut === "arrive" && e.joueur) {
          const cl = ILCA.course.classement(C), i = cl.findIndex(q => q.id === "moi") + 1, n = cl.length;
          commenter(i === n && n > 2 ? "moiDernier" : "moiArrive", { p: i }, true);
        }
        st.statut = P.statut;
      }
    }
    if (C.etat !== "course") return;
    // premier arrivé
    if (C.premierT != null && !k.premierFait) {
      const pr = en.find(e => e.P.statut === "arrive" && Math.abs((e.P.arriveeT || 0) - C.premierT) < 0.01) || en.filter(e => e.P.statut === "arrive").sort((a, b) => a.P.arriveeT - b.P.arriveeT)[0];
      if (pr) { k.premierFait = true; commenter("premier", { n: nomCom(pr) }, true); }
    }
    const cl = ILCA.course.classement(C).filter(q => q.statut === "course"), L = cl[0] && en.find(e => e.P === cl[0]);
    if (!L) return;
    // le premier enroule une bouée
    if (L.P.i > k.legLeader && L.P.i >= 2) {
      const leg = C.legs[L.P.i - 1];
      if (leg && (leg.type === "bouee" || leg.type === "porte")) {
        const m = leg.type === "bouee" ? C.mk[leg.m] : C.mk[leg.a], deux = cl[1] && en.find(e => e.P === cl[1]);
        let ec = 99; if (deux && m) ec = Math.round(Math.hypot(deux.s.x - m.x, deux.s.z - m.z) / Math.max(1.5, deux.s.v || 0));
        const nm = leg.type === "bouee" ? (m && m.nom) || leg.m : (ST.profil.langue === "en" ? "the gate" : "porte");
        commenter(ec < 5 ? "boueeSerre" : "bouee", { n: nomCom(L), m: nm, e: ec });
      }
      k.legLeader = L.P.i;
    }
    // changement de leader
    if (k.leader && L.id !== k.leader && L.P.i >= 2 && j.t - k.tLeader > ILCA.commentateur.changeLeader) { commenter("tete", { n: nomCom(L) }); k.tLeader = j.t; }
    if (L.id !== k.leader) k.leader = L.id;
  }

  // ---------------- Caméra TV (Charles : un plan toutes les 8 s) ----------------
  function realisateur(j, dt) {
    const C = j.C, SP = ILCA.spectacle, tv = j.tv || (j.tv = { t0: -99, plan: null });
    const enCourse = j.flotte.filter(e => e.P && e.P.statut === "course" && e.s);
    const cand = enCourse.length ? enCourse : j.flotte.filter(e => e.s);
    let coupe = false;
    if (!tv.cible || !cand.includes(tv.cible) || j.t - tv.t0 > SP.tvPlan) {
      coupe = true; tv.t0 = j.t;
      // qui filmer : une bagarre, le premier, toi, ou quelqu'un au hasard
      const cl = C ? ILCA.course.classement(C).filter(q => q.statut === "course") : [];
      const leader = cl[0] && cand.find(e => e.P === cl[0]);
      let bag = null;
      for (let a = 0; a < cand.length && !bag; a++) for (let b = a + 1; b < cand.length; b++) if (Math.hypot(cand[a].s.x - cand[b].s.x, cand[a].s.z - cand[b].s.z) < 22) { bag = Math.random() < 0.5 ? cand[a] : cand[b]; break; }
      const r = Math.random(), moi = cand.find(e => e.joueur);
      tv.cible = (r < 0.35 && bag) || (r < 0.7 && leader) || (r < 0.88 && moi) || cand[Math.floor(Math.random() * cand.length)];
      // quel plan
      const s = tv.cible.s, P = tv.cible.P, cb = C && P ? ILCA.course.cible(C, P) : null, dM = cb ? Math.hypot(cb.x - s.x, cb.z - s.z) : 1e9;
      let plans = C && C.etat === "procedure" ? ["ligne", "helico", "poursuite", "eau"] : dM < 170 ? ["bouee", "bouee", "helico", "travers"] : ["helico", "poursuite", "eau", "travers"];
      plans = plans.filter(p => p !== tv.plan || plans.length === 1);
      tv.plan = plans[Math.floor(Math.random() * plans.length)];
      tv.sg = Math.random() < 0.5 ? -1 : 1; tv.ang = 2.0 + Math.random() * 0.8;
      if (tv.plan === "bouee" && cb) {   // caméra posée derrière la bouée, un peu sur le côté, qui regarde arriver le bateau
        const dx = cb.x - s.x, dz = cb.z - s.z, d = Math.hypot(dx, dz) || 1;
        tv.fixe = { x: cb.x + dx / d * 24 - dz / d * 9 * tv.sg, z: cb.z + dz / d * 24 + dx / d * 9 * tv.sg, y: 3.2 };
      } else if (tv.plan === "ligne" && C) {
        const mc = C.mk.C, lx = C.mk.V.x - mc.x, lz = C.mk.V.z - mc.z, ll = Math.hypot(lx, lz) || 1;   // au bout du comité, côté ligne, au-dessus du pont
        tv.fixe = { x: mc.x + lx / ll * 5 - C.u.x * 2, z: mc.z + lz / ll * 5 - C.u.z * 2, y: 5.2 };
      } else tv.fixe = null;
      if ((tv.plan === "bouee" || tv.plan === "ligne") && !tv.fixe) tv.plan = "helico";
    }
    const s = tv.cible.s, fx = Math.sin(s.cap), fz = -Math.cos(s.cap), sx = Math.cos(s.cap), sz = Math.sin(s.cap), g = tv.sg;
    let pos, look = { x: s.x, y: 1.3, z: s.z }, fov = 50;
    if (tv.plan === "helico") {
      tv.ang += dt * 0.05; const a = s.cap + tv.ang * g;
      pos = { x: s.x + Math.sin(a) * 42, y: 24, z: s.z - Math.cos(a) * 42 }; look.y = 0.8; fov = 34;
    } else if (tv.plan === "poursuite") { pos = { x: s.x - fx * 11 + sx * g * 5, y: 2.6, z: s.z - fz * 11 + sz * g * 5 }; look = { x: s.x + fx * 4, y: 1.2, z: s.z + fz * 4 }; }
    else if (tv.plan === "travers") { pos = { x: s.x + sx * g * 15 + fx * 3, y: 1.8, z: s.z + sz * g * 15 + fz * 3 }; look.y = 1.5; fov = 42; }
    else if (tv.plan === "eau") { pos = { x: s.x + fx * 9 + sx * g * 3, y: 0.75, z: s.z + fz * 9 + sz * g * 3 }; look.y = 1.7; fov = 56; }
    else { pos = tv.fixe; fov = 38; }
    return { pos, look, fov, coupe, cible: tv.cible, plan: tv.plan };
  }

  // Ralenti à la bouée (Charles : automatique en caméra TV) : on revoit les dernières secondes au ralenti,
  // caméra posée près de la bouée, pendant que la course continue. Seulement quand on ne court plus soi-même.
  function guetterRalenti(j, tv) {
    const C = j.C, RL = ILCA.spectacle.ralenti, e = tv.cible, P = e && e.P;
    if (!P) return;
    if (tv.iPrec == null || tv.ciblePrec !== e) { tv.iPrec = P.i; tv.ciblePrec = e; return; }
    if (P.i > tv.iPrec && !j.ralenti && (j.moi.P ? j.moi.P.statut !== "course" : true) && j.t - (j.tRalenti || -99) > RL.ecart) {
      const leg = C.legs[P.i - 1], idx = j.flotte.indexOf(e);
      if (leg && (leg.type === "bouee" || leg.type === "porte") && idx >= 0 && j.rec && idx < j.rec.n) {
        const m = leg.type === "bouee" ? C.mk[leg.m] : C.mk[leg.a], dx = e.s.x - m.x, dz = e.s.z - m.z, d = Math.hypot(dx, dz) || 1, sg = Math.random() < 0.5 ? -1 : 1;
        j.ralenti = { tDeb: j.t + RL.delai, from: j.t - RL.avant, to: j.t + RL.apres, i: idx, nom: leg.type === "bouee" ? m.nom : "porte", premier: true,
          m: { x: m.x, z: m.z }, cam: { x: m.x - dz / d * 17 * sg + dx / d * 4, y: 2.6, z: m.z + dx / d * 17 * sg + dz / d * 4 } };
        j.tRalenti = j.t;
      }
    }
    tv.iPrec = P.i;
  }
  function ralentiImage(j, dtR, vue, autresVrais) {
    const rl = j.ralenti, imgs = j.rec && j.rec.images, RL = ILCA.spectacle.ralenti;
    if (!rl || j.t < rl.tDeb) return false;
    if (!imgs || imgs.length < 3) { j.ralenti = null; return false; }
    if (rl.lt == null) rl.lt = Math.max(rl.from, imgs[0].t);
    rl.lt += dtR * RL.vitesse;
    if (rl.lt >= rl.to || rl.lt >= imgs[imgs.length - 1].t) { j.ralenti = null; $("ralLab").hidden = true; return false; }
    let lo = 0, hi = imgs.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (imgs[m].t <= rl.lt) lo = m; else hi = m; }
    const a = imgs[lo], b = imgs[hi], n = Math.min(j.flotte.length, j.rec.n);
    rl.etats = rl.etats || [];
    for (let i = 0; i < n; i++) rl.etats[i] = ILCA.replay.interpoler(a, b, rl.lt, i, j.flotte[i].s.reg, rl.etats[i]);
    const Cx = rl.Cx || (rl.Cx = Object.create(j.C)); Cx.pavillons = a.pav; Cx.etat = a.etat; Cx.t = a.ct;
    const sv = rl.etats[rl.i], autres = [];
    for (let i = 0; i < n; i++) if (!j.flotte[i].joueur && j.flotte[i].V) autres.push({ V: j.flotte[i].V, s: rl.etats[i] });
    R.maj(sv, rl.lt, dtR * RL.vitesse, { aide: false, vue, mer: ST.options.mer, course: Cx, fiche: { i: a.legs[rl.i] || 0 }, joueur: rl.etats[0], autres, visuelCible: rl.i === 0 ? null : j.flotte[rl.i].V, ventA: j.vent.a,
      tv: { pos: rl.cam, look: { x: sv.x * 0.6 + rl.m.x * 0.4, y: 1.1, z: sv.z * 0.6 + rl.m.z * 0.4 }, fov: 34, coupe: rl.premier, plan: "bouee" } });
    rl.premier = false;
    const lab = $("ralLab"), t = T("Ralenti") + " · " + (rl.nom === "porte" ? T("porte") : T("bouée") + " " + rl.nom);
    if (lab.textContent !== t) lab.textContent = t; lab.hidden = false;
    return true;
  }

  // ---------------- Podium de fin de régate (Charles : seulement à la fin d'une régate en plusieurs manches) ----------------
  function podiumPuis(j) {
    const G = j.general, C = j.C;
    const finir = () => { if (!j.podium) return; j.podium = null; R.retirerPodium(); $("podium").hidden = true; document.body.classList.remove("podiumOn"); ILCA.ui.resultats(j); };
    if (!G || G.length < 2 || !j.serieM || j.serieM.length < 2 || !R.podium || !C || j.jury) { ILCA.ui.resultats(j); return; }
    const ent = id => id === "moi" ? j.moi : j.parId[id];
    const top = G.slice(0, 3).map(l => ent(l.id)).filter(Boolean);
    // à côté du bateau arrivée (ou du comité), dans l'eau
    const B = j.moi.s, a = C.mk.A || C.mk.C;
    let x = a.x + C.p.x * 30 - C.u.x * 10, z = a.z + C.p.z * 30 - C.u.z * 10;
    if (!estEau(x, z)) { x = B.x + 20; z = B.z; }
    const rot = Math.atan2(B.x - x, B.z - z);   // les marins regardent vers le joueur
    R.podium({ x, z, rot, marins: top.map(e => ({ gilet: e.gilet })) });
    j.podium = { tR: 0, x, z, rot, finir };
    const L = $("podL"); L.innerHTML = "";
    top.forEach((e, i) => { const li = document.createElement("li"); li.textContent = (i + 1) + ". " + (e.joueur ? (ST.profil.nom || T("Toi")) : (e.nom || "")) + " · " + (e.nation || "") + " " + (e.numero || ""); L.appendChild(li); });
    $("podium").hidden = false; document.body.classList.add("podiumOn");
    $("bPodium").onclick = finir;
    ILCA.son.fanfare(); ILCA.son.applaudir(1); setTimeout(() => ILCA.son.bouchon(), 1500);
    commenter("regate", { n: nomCom(top[0]) }, true);
  }
  function podiumImage(j, dtR, tR, autres, semis) {
    const P = j.podium, B = j.moi.s;
    P.tR += dtR;
    if (P.tR > ILCA.spectacle.podium) { P.finir(); return; }
    const ang = P.rot + (-0.45 + P.tR * 0.07), cam = { x: P.x + Math.sin(ang) * 11, y: 2.9, z: P.z + Math.cos(ang) * 11 };
    const sP = Object.assign({}, B, { x: P.x, z: P.z, v: 0 });
    R.maj(sP, tR, dtR, { aide: false, vue: 3, mer: ST.options.mer, risees: j.vent, ventA: j.vent.a, course: j.C, fiche: j.moi.P, joueur: B, autres, semis,
      tv: { pos: cam, look: { x: P.x, y: 2.1, z: P.z }, fov: 40, coupe: P.tR === dtR, plan: "podium" } });
    R.majPodium(tR, dtR);
  }

  // Bateaux à moteur qui passent (Charles) : rares, un à la fois, à bonne distance du joueur, types selon le spot.
  // Leur sillage arrive quelques secondes après leur passage : quelques secousses (vibration, caméra), jamais de perte de vitesse.
  function lancerMoteur() {
    const j = J, DM = ILCA.decorMoteurs, B = j.moi.s;
    const types = DM.parLieu[j.cfg.lieu] || ["semi"], type = types[Math.floor(Math.random() * types.length)], TY = DM.types[type] || DM.types.semi;
    for (let essai = 0; essai < 8; essai++) {
      const a = Math.random() * Math.PI * 2, dx = Math.sin(a), dz = -Math.cos(a), nx = -dz, nz = dx;
      const e = (DM.ecart[0] + Math.random() * (DM.ecart[1] - DM.ecart[0])) * (Math.random() < 0.5 ? -1 : 1), L = DM.longueur / 2;
      const cx = B.x + nx * e, cz = B.z + nz * e, x0 = cx - dx * L, z0 = cz - dz * L, x1 = cx + dx * L, z1 = cz + dz * L;
      let ok = true;
      for (let k = 0; k <= 12 && ok; k++) { const u = k / 12; if (!estEau(x0 + (x1 - x0) * u, z0 + (z1 - z0) * u)) ok = false; }
      if (!ok) continue;
      const Z = ILCA.semirigide.creer({ x: x0, z: z0, cap: a }); Z.v = 6;
      j.moteurs.push({ Z, V: R.ajouterSemi(TY), type, TY, fin: { x: x1, z: z1 }, dir: { x: dx, z: dz }, n: { x: nx, z: nz }, sillageVu: false, tN: 0 });
      if (Math.random() < 0.5) setTimeout(() => { if (J === j && !j.podium) commenter("moteur"); }, 4000);
      return true;
    }
    return false;
  }
  function pasMoteurs(dt) {
    const j = J, DM = ILCA.decorMoteurs, B = j.moi.s, SR = ILCA.semirigide;
    if (!DM) return;
    if (!j.moteurs.length && j.t >= j.tMoteur) {
      lancerMoteur();
      j.tMoteur = j.t + DM.intervalle * (0.6 + Math.random() * 0.8);
    }
    if (!j.tMerF || j.t - j.tMerF > 1) { j.merF = SR.merFormee(j.mer); j.tMerF = j.t; }
    for (const q of j.moteurs) {
      const Z = q.Z, dx = q.fin.x - Z.x, dz = q.fin.z - Z.z;
      let capV = Math.atan2(dx, -dz), gaz = q.TY.gaz;
      // évite les voiliers : un voilier devant à moins de 60 m → on s'écarte de son côté opposé (sans s'arrêter)
      const fx = Math.sin(Z.cap), fz = -Math.cos(Z.cap);
      for (const e of j.flotte.concat([j.moi])) {
        const ex = e.s.x - Z.x, ez = e.s.z - Z.z, d = Math.hypot(ex, ez), av = ex * fx + ez * fz;
        if (d < 60 && av > -5) { const cote = ex * -fz + ez * fx; capV += (cote > 0 ? -1 : 1) * 0.9 * (1 - d / 60); gaz = Math.max(Math.min(gaz, 0.4), 0.3); }
      }
      const vol = clamp(S.wrap180((capV - Z.cap) * R2D) / 35, -1, 1);
      const px = Z.x, pz = Z.z;
      SR.pas(Z, { gaz, volant: vol, trim: 0 }, dt, { surface: R.surface, t: j.t + dt, mer: j.merF, courant: j.vent.courant(Z.x, Z.z) });
      Z.evts.length = 0;
      for (const e of j.flotte.concat([j.moi])) { const ex = Z.x - e.s.x, ez = Z.z - e.s.z, de = Math.hypot(ex, ez); if (de < 9 && de > 0.01) { Z.x = e.s.x + ex / de * 9; Z.z = e.s.z + ez / de * 9; } }
      if (!estEau(Z.x + Math.sin(Z.cap) * 4, Z.z - Math.cos(Z.cap) * 4)) { Z.x = px; Z.z = pz; q.fini = true; }
      // sillage : il atteint le joueur quand le bateau est passé et que le V (≈ 19,5°) s'est ouvert jusqu'à lui
      if (!q.sillageVu) {
        const rx = B.x - Z.x, rz = B.z - Z.z, along = -(rx * q.dir.x + rz * q.dir.z), lat = Math.abs(rx * q.n.x + rz * q.n.z);
        if (along > 0 && lat < along * 0.354 && lat < DM.clapot.portee && Z.v > 3) {
          q.sillageVu = true;
          const k = 1 - lat / DM.clapot.portee * 0.6;
          j.clapot = { t0: j.t, k: k * Math.min(1, Z.v / 12), n: DM.clapot.coups };
        }
      }
      if (Math.hypot(dx, dz) < 30 || Math.hypot(Z.x - B.x, Z.z - B.z) > DM.longueur) q.fini = true;
    }
    j.moteurs = j.moteurs.filter(q => { if (q.fini) R.retirerSemi(q.V); return !q.fini; });
    // secousses du clapot : quelques coups espacés
    const c = j.clapot;
    if (c) {
      const a = j.t - c.t0, i = Math.floor(a / DM.clapot.ecart);
      if (i >= c.n) j.clapot = null;
      else {
        const ph = (a % DM.clapot.ecart) / DM.clapot.ecart, coup = Math.max(0, 1 - ph * 4) * c.k * DM.clapot.force * (1 - i * 0.2);
        B.choc = Math.max(B.choc || 0, coup);
        if (ph < 0.05 && c.iV !== i) { c.iV = i; vibrer(Math.round(25 + 50 * c.k)); }
      }
    }
  }

  function pasJuryIA(dt) {
    const j = J, q = j.juryIA, Z = q.Z, SR = ILCA.semirigide, D = ILCA.semirigideData.juryIA || {}, B = j.moi.s, C = j.C;
    // file d'attente des drapeaux : on oublie les fautes déjà réparées ou trop vieilles
    j.aSiffler = j.aSiffler.filter(a => !a.inc.tours && j.t - a.t < (D.abandon || 40) && j.parId[a.id] && j.parId[a.id].P && j.parId[a.id].P.statut === "course");
    const a = j.aSiffler.find(x => j.t >= x.t), cib = a ? j.parId[a.id] : null;
    let tx, tz, capSuivi = null, vSuivi = 0;
    if (cib) { tx = cib.s.x; tz = cib.s.z; vSuivi = cib.s.v || 0; }
    else if (C.etat === "procedure") { const mc = C.mk.C; tx = mc.x - C.u.x * 40 + C.p.x * 25; tz = mc.z - C.u.z * 40 + C.p.z * 25; }
    else {   // derrière le joueur, un peu sur le côté sous le vent
      const fx = Math.sin(B.cap), fz = -Math.cos(B.cap), sx = Math.cos(B.cap), sz = Math.sin(B.cap), cb = B.coteBome || 1;
      tx = B.x - fx * (D.distance || 45) + sx * cb * (D.cote || 22); tz = B.z - fz * (D.distance || 45) + sz * cb * (D.cote || 22);
      capSuivi = B.cap; vSuivi = B.v || 0;
    }
    const dx = tx - Z.x, dz = tz - Z.z, d = Math.hypot(dx, dz);
    const capV = d < 10 && capSuivi != null ? capSuivi : Math.atan2(dx, -dz);
    const vol = clamp(S.wrap180((capV - Z.cap) * R2D) / 35, -1, 1);
    const vDes = d < 10 && capSuivi != null ? vSuivi : vSuivi + clamp((d - 6) * 0.18, -2, 12);
    const gaz = clamp((vDes - Z.v) * 0.35 + vDes * 0.03, -0.5, 1);
    if (!j.tMerF || j.t - j.tMerF > 1) { j.merF = SR.merFormee(j.mer); j.tMerF = j.t; }
    const px = Z.x, pz = Z.z;
    SR.pas(Z, { gaz, volant: vol, trim: 0 }, dt, { surface: R.surface, t: j.t + dt, mer: j.merF, courant: j.vent.courant(Z.x, Z.z) });
    if (!estEau(Z.x + Math.sin(Z.cap) * 3.4, Z.z - Math.cos(Z.cap) * 3.4)) { Z.x = px; Z.z = pz; Z.v = Math.min(Z.v, 0) * 0.5; }
    for (const e of j.flotte) { const ex = Z.x - e.s.x, ez = Z.z - e.s.z, de = Math.hypot(ex, ez); if (de < 7 && de > 0.01) { Z.x = e.s.x + ex / de * 7; Z.z = e.s.z + ez / de * 7; } }   // ne touche jamais un voilier
    for (const id in C.mk) { const m = C.mk[id], ex = Z.x - m.x, ez = Z.z - m.z, de = Math.hypot(ex, ez), rr = id === "C" ? 9 : 5; if (de < rr && de > 0.01) { Z.x = m.x + ex / de * rr; Z.z = m.z + ez / de * rr; } }
    // drapeau
    if (cib && d < (D.porteeDrapeau || 60)) {
      const k = a.id; j.aSiffler = j.aSiffler.filter(x => x !== a); a.inc.tours = true;
      cib.P.penalite += 1; cib.P.cumCap = 0;
      Z.drapeau = 1; q.tDrap = j.t; R.drapeauSemi(q.V, 1);
      const dj = Math.hypot(Z.x - B.x, Z.z - B.z);
      if (k === "moi") { ILCA.son.sifflet(2); vibrer([40, 60, 40]); bandeau(T("Drapeau rouge du jury : fais un 360°")); }
      else { if (dj < 250) ILCA.son.sifflet(2); hailIn(T("Jury") + " : " + T("drapeau rouge pour") + " " + cib.numero); }
      j.juryTxt.push(`<div class="jury">${T("Drapeau rouge du jury")} : ${k === "moi" ? T("Toi") : cib.numero}</div>`);
    }
    if (Z.drapeau && j.t - (q.tDrap || -9) > 6) { Z.drapeau = 0; R.drapeauSemi(q.V, 0); }
  }
  // figures du zod : nP tours en tangage (+ = backflip, étrave qui monte), nR tours en roulis (tonneaux)
  function nomFigure(nP, nR) {
    const mult = n => n >= 3 ? T("Triple") + " " : n === 2 ? T("Double") + " " : "";
    const p = nP ? mult(Math.abs(nP)) + (nP > 0 ? "backflip" : "frontflip") : "", r = nR ? mult(Math.abs(nR)) + T("tonneau") : "";
    const t = p && r ? p + " + " + r : p || r; return t.charAt(0).toUpperCase() + t.slice(1) + " !";
  }
  // deux manettes de hors-bord (bâbord B, tribord T) vues de la barre : poussée vers le haut = marche avant, en bas = marche arrière,
  // cran du point mort au milieu. Un doigt par manette (multi-touch) ; un doigt entre les deux les prend ensemble.
  const COURSE_GAZ = 66, Y0_GAZ = 95;
  const txtGaz = g => g > 0.01 ? Math.round(g * 100) + " %" : g < -0.01 ? T("AR") + " " + Math.round(-g * 100) : T("N");
  function placerGaz(gB, gT) {
    const el = $("jGaz"); if (!el) return;
    for (const [id, g] of [["jLevB", gB], ["jLevT", gT]]) {
      const l = el.querySelector("#" + id); l.setAttribute("transform", "translate(0 " + (-g * COURSE_GAZ).toFixed(1) + ")");
      l.classList.toggle("ar", g < -0.01); l.classList.toggle("av", g > 0.01);
    }
    const t = el.querySelector("#jGazV");
    if (t) t.textContent = Math.abs(gB - gT) < 0.02 ? txtGaz(gB) : "B " + txtGaz(gB) + " · T " + txtGaz(gT);
  }
  {
    const el = $("jGaz"), svg = el.querySelector("svg"), doigts = new Map();
    const lire = e => {   // position du doigt dans le dessin : x choisit la manette, y donne les gaz
      const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
      const q = pt.matrixTransform(svg.getScreenCTM().inverse());
      let g = clamp((Y0_GAZ - q.y) / COURSE_GAZ, -1, 1); if (Math.abs(g) < 0.08) g = 0; return { x: q.x, g };
    };
    const appliquer = (m, g) => { if (!J) return; if (J.semi && J.semi.Z.P && J.semi.Z.P.nMoteurs === 1) m = "BT";   /* un seul moteur : une seule commande */ if (m !== "T") J.gazB = g; if (m !== "B") J.gazT = g; placerGaz(J.gazB, J.gazT); };
    el.addEventListener("pointerdown", e => {
      const { x, g } = lire(e), m = x < 50 ? "B" : x > 70 ? "T" : "BT";
      doigts.set(e.pointerId, m); el.setPointerCapture(e.pointerId); appliquer(m, g); e.preventDefault();
    });
    el.addEventListener("pointermove", e => { const m = doigts.get(e.pointerId); if (m) appliquer(m, lire(e).g); });
    const fin = e => doigts.delete(e.pointerId);   // les manettes restent où on les a laissées
    el.addEventListener("pointerup", fin); el.addEventListener("pointercancel", fin);
    for (const [bid, sg] of [["bTrimH", 1], ["bTrimB", -1]]) {
      const b = $(bid); let pid = null;
      b.addEventListener("pointerdown", e => { pid = e.pointerId; b.setPointerCapture(pid); trimTenu = sg; b.classList.add("on"); e.preventDefault(); });
      const f = e => { if (e.pointerId !== pid) return; pid = null; trimTenu = 0; b.classList.remove("on"); };
      b.addEventListener("pointerup", f); b.addEventListener("pointercancel", f); b.addEventListener("lostpointercapture", f);
    }
    $("bRouge").addEventListener("click", () => drapeauJury("rouge"));
    $("bVert").addEventListener("click", () => drapeauJury("vert"));
    $("jCible").addEventListener("click", () => listeCibles());
    $("bRemorque").addEventListener("click", () => remorqueJury());
    $("bMoteur").addEventListener("click", () => moteursJury());
    $("bSono").addEventListener("click", () => panneauSono());
    $("sChercher").addEventListener("click", () => { const q = $("sQ").value.trim(); if (q) chercherTitres(q); });
    $("sQ").addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Enter") { const q = $("sQ").value.trim(); if (q) chercherTitres(q); } });
    $("sCouper").addEventListener("click", () => envoyerSono({ url: null }));   // menu déroulant : choisir le bateau à siffler (Charles)
    const CJ = ILCA.couleursJury || {};
    document.documentElement.style.setProperty("--drRouge", CJ.drapeauRouge || "red");
    document.documentElement.style.setProperty("--drVert", CJ.drapeauVert || "green");
    document.documentElement.style.setProperty("--levier", CJ.levier || "grey");
    document.documentElement.style.setProperty("--boitierManette", CJ.boitierManette || "black");
    for (const k of ["poigneeGaz", "poigneeGazAv", "volantJante", "volantMoyeu", "tachyFond", "tachyGrad", "tachyRouge", "tachyAiguille"]) if (CJ[k]) document.documentElement.style.setProperty("--" + k, CJ[k]);
  }
  // bateau visé : le plus proche devant le semi-rigide (ou celui choisi avec la pastille, 10 s)
  function candidatsJury() { const j = J; return j.flotte.filter(e => !e.joueur && e.P && e.P.statut === "course"); }
  function majCible() {
    const j = J, Z = j.semi.Z;
    if (j.zodCourse) {   // course de zod : prochain point de passage, distance, place
      const K = j.zodCourse, N = ILCA.reseau, moi = K.r[N && N.id] || [0, null], q = K.circuit[moi[0]];
      const nom = !q ? "" : q.k === "depart" ? T("Ligne de départ") : q.k === "arrivee" ? T("Arrivée") : (q.k.includes("/") ? T("Porte") : T("Bouée")) + " " + q.k.split("/")[0].replace(/[sp]$/, "");
      const L = Object.values(K.r).sort((a, b) => (a[1] != null ? 0 : 1) - (b[1] != null ? 0 : 1) || (a[1] || 0) - (b[1] || 0) || b[0] - a[0]);
      const place = L.indexOf(moi) + 1;
      const txt = moi[1] != null ? T("Arrivé") + " · " + fmtT1(moi[1]) : (q ? nom + " · " + Math.round(Math.hypot(q.x - Z.x, q.z - Z.z)) + " m · " : "") + (moi[0]) + "/" + K.circuit.length + (place ? " · " + place + (place === 1 ? T("er") : T("e")) : "");
      if ($("jCibleT").textContent !== txt) $("jCibleT").textContent = txt;
      R.marquerCible(q && moi[1] == null ? { x: q.x, z: q.z } : null);
      return;
    }
    const en = candidatsJury();
    if (!(j.cibleMan && j.t < j.cibleManT && en.some(e => e.id === j.cible))) {
      let best = null, bs = 1e9; const fx = Math.sin(Z.cap), fz = -Math.cos(Z.cap);
      for (const e of en) { const dx = e.s.x - Z.x, dz = e.s.z - Z.z, d = Math.hypot(dx, dz); if (d > 300) continue; const sc = d * (1.6 - 0.6 * (dx * fx + dz * fz) / (d || 1)); if (sc < bs) { bs = sc; best = e.id; } }
      j.cible = best; j.cibleMan = false;
    }
    const e = j.cible && j.parId[j.cible];
    const txt = e ? e.numero + " · " + Math.round(Math.hypot(e.s.x - Z.x, e.s.z - Z.z)) + " m" : T("Aucun bateau proche");
    if ($("jCibleT").textContent !== txt) $("jCibleT").textContent = txt;
  }
  function cibleSuivante() {
    const j = J; if (!j || !j.jury || !j.semi) return;
    const Z = j.semi.Z, en = candidatsJury().sort((a, b) => Math.hypot(a.s.x - Z.x, a.s.z - Z.z) - Math.hypot(b.s.x - Z.x, b.s.z - Z.z));
    if (!en.length) return;
    const i = en.findIndex(e => e.id === j.cible);
    j.cible = en[(i + 1) % en.length].id; j.cibleMan = true; j.cibleManT = j.t + 10; majCible();
  }
  // remorquage (Charles) : le jury prend en remorque les bateaux tout près de son arrière (en train, le plus proche
  // en premier), ou largue tout. En multijoueur le serveur prévient chacun ; chez le bateau remorqué la barre ne répond plus.
  // contact (Charles) : couper / démarrer les deux hors-bord ; moteurs coupés = plus de poussée, le bateau dérive
  function moteursJury() {
    const j = J; if (!j || !j.jury || !j.semi) return;
    const Z = j.semi.Z; Z.eteint = !Z.eteint;
    if (!Z.eteint) ILCA.son.demarreur(); else { j.gazB = j.gazT = 0; placerGaz(0, 0); }
    $("bMoteurT").textContent = T(Z.eteint ? "Démarrer" : "Couper moteurs"); $("bMoteur").classList.toggle("on", !!Z.eteint);
    toast(T(Z.eteint ? "Moteurs coupés" : "Moteurs démarrés"));
  }
  function remorqueJury() {
    const j = J; if (!j || !j.jury || !j.semi) return;
    const Z = j.semi.Z, R0 = ILCA.semirigideData.remorque || {};
    let ids = [];
    if (!(j.maRemorque && j.maRemorque.length)) {
      const ax = Z.x - Math.sin(Z.cap) * 3.3, az = Z.z + Math.cos(Z.cap) * 3.3;
      ids = j.flotte.filter(e => !e.joueur && Math.hypot(e.s.x - ax, e.s.z - az) < (R0.portee || 25)).sort((a, b) => Math.hypot(a.s.x - ax, a.s.z - az) - Math.hypot(b.s.x - ax, b.s.z - az)).slice(0, R0.max || 6).map(e => e.id);
      if (!ids.length) { toast(T("Aucun bateau à moins de") + " " + (R0.portee || 25) + " m " + T("derrière le semi-rigide")); return; }
    }
    j.maRemorque = ids;
    if (j.multi) ILCA.reseau.envoyer({ t: "remorque", ids: ids.map(id => j.idServeur(id)) });
    $("bRemorqueT").textContent = T(ids.length ? "Larguer" : "Remorquer"); $("bRemorque").classList.toggle("on", ids.length > 0);
    toast(ids.length ? T("En remorque") + " : " + ids.map(id => j.parId[id].numero).join(", ") : T("Remorque larguée"));
  }
  // mon bateau est-il en remorque ? → chef (semi-rigide ou bateau devant) et accroche
  function chefRemorque(j) {
    const N = ILCA.reseau, R0 = ILCA.semirigideData.remorque || {};
    for (const par in (j.remorques || {})) {
      const ids = j.remorques[par], i = ids.indexOf(j.idServeur("moi")); if (i < 0) continue;
      if (i === 0) { const e = N.interpolerSemi(par); return e ? { chef: e, arr: R0.accrocheSemi || 3.3 } : null; }
      const prev = j.parId[j.idLocal(ids[i - 1])]; return prev ? { chef: prev.s, arr: R0.accrocheVoilier || 2.1 } : null;
    }
    return null;
  }
  // ---------------------------------------------------------------
  // SONO du ZOD (Charles) : le jury choisit une radio ou un titre (extrait de 30 s), tout le salon l'entend,
  // plus fort près du semi-rigide. Un seul lecteur audio, « déverrouillé » au premier toucher (iPhone).
  // ---------------------------------------------------------------
  const SONO = { a: null, m: null, t0: 0 };
  function lecteurSono() {
    if (!SONO.a) { SONO.a = new Audio(); SONO.a.preload = "none"; SONO.a.volume = 0; }
    return SONO.a;
  }
  document.addEventListener("pointerdown", function deverrouiller() {
    document.removeEventListener("pointerdown", deverrouiller, true);
    const a = lecteurSono(); a.src = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA="; a.play().catch(() => {});
  }, true);
  function jouerSono(m) {
    const a = lecteurSono(); SONO.m = m && m.url ? m : null;
    if (!SONO.m) { a.pause(); a.removeAttribute("src"); a.load(); majBoutonsSono(); return; }
    SONO.t0 = performance.now() / 1000 - (m.age || 0);
    a.src = m.url; a.loop = !m.radio;
    if (!m.radio) a.addEventListener("loadedmetadata", () => { try { a.currentTime = (performance.now() / 1000 - SONO.t0) % (a.duration || 30); } catch (e) {} }, { once: true });
    a.play().catch(() => { if (J && !J.jury) toast(T("Touche l'écran pour entendre la sono du jury")); });
    if (J && !J.jury && m.titre) hailIn(T("Sono du jury") + " : " + m.titre);
    majBoutonsSono();
  }
  function volumeSono(j) {
    if (!SONO.m || !SONO.a) return;
    const C = ILCA.sono || {}, N = ILCA.reseau, moiJury = j.jury && j.semi && SONO.m.par === j.idServeur("moi");
    let v = 0;
    if (moiJury) v = C.volumeJury != null ? C.volumeJury : 0.6;
    else {
      const z = N && N.interpolerSemi(SONO.m.par), B = j.jury && j.semi ? j.semi.Z : j.moi.s;
      if (z) v = Math.pow(clamp(1 - Math.hypot(z.x - B.x, z.z - B.z) / (C.portee || 400), 0, 1), 1.5) * (C.volume != null ? C.volume : 0.8);
    }
    if (ST.options.son === false) v = 0;
    SONO.a.volume = clamp(SONO.a.volume + (v - SONO.a.volume) * 0.2, 0, 1);
  }
  function envoyerSono(o) {
    const j = J; if (!j || !j.jury) return;
    if (j.multi) ILCA.reseau.envoyer(Object.assign({ t: "sono" }, o));
    else jouerSono(o.url ? Object.assign({ par: j.idServeur("moi"), age: 0 }, o) : null);
  }
  function majBoutonsSono() {
    const on = !!SONO.m; $("bSono").classList.toggle("on", on);
    for (const b of document.querySelectorAll("#jSono .sL button")) b.classList.toggle("on", !!SONO.m && b.dataset.url === SONO.m.url);
  }
  async function chercherTitres(q, auto) {
    const L = $("sTitres");
    try {
      const r = await fetch("deezer?q=" + encodeURIComponent(q)); const o = await r.json();
      const t = (o.titres || []);
      if (auto && t[0]) { envoyerSono({ url: t[0].url, titre: t[0].titre + " · " + t[0].artiste }); return; }
      L.innerHTML = ""; if (!t.length) { L.textContent = T("Rien trouvé"); return; }
      for (const d of t) { const b = document.createElement("button"); b.textContent = d.titre + " · " + d.artiste; b.dataset.url = d.url; b.addEventListener("click", () => envoyerSono({ url: d.url, titre: d.titre + " · " + d.artiste })); L.appendChild(b); }
      majBoutonsSono();
    } catch (e) { L.textContent = T("Recherche impossible ici : ouvre le jeu depuis son lien en ligne"); }
  }
  function panneauSono() {
    const P = $("jSono"); if (!P.hidden) { P.hidden = true; return; }
    const C = ILCA.sono || {}, R0 = $("sRadios"); R0.innerHTML = "";
    for (const r of (C.radios || [])) { const b = document.createElement("button"); b.textContent = r.nom; b.dataset.url = r.url; b.addEventListener("click", () => envoyerSono({ url: r.url, titre: r.nom, radio: true })); R0.appendChild(b); }
    const L = $("sTitres"); L.innerHTML = "";
    for (const q of (C.titres || [])) { const b = document.createElement("button"); b.textContent = q; b.addEventListener("click", () => chercherTitres(q, true)); L.appendChild(b); }
    majBoutonsSono(); P.hidden = false;
  }
  function listeCibles(fermer) {
    const j = J, L = $("jListe"); if (!L) return;
    if (fermer || !L.hidden || !j || !j.jury || !j.semi) { L.hidden = true; return; }
    const Z = j.semi.Z, en = candidatsJury().map(e => ({ e, d: Math.hypot(e.s.x - Z.x, e.s.z - Z.z) })).sort((a, b) => a.d - b.d);
    L.innerHTML = "";
    const ajout = (txt, d, on, f) => { const b = document.createElement("button"); b.className = on ? "on" : ""; b.innerHTML = "<span>" + txt + "</span>" + (d != null ? "<small>" + Math.round(d) + " m</small>" : ""); b.addEventListener("click", ev => { ev.stopPropagation(); f(); L.hidden = true; majCible(); }); L.appendChild(b); };
    ajout(T("Auto (le plus proche)"), null, !j.cibleMan, () => { j.cibleMan = false; });
    for (const { e, d } of en) ajout(e.numero + (e.nom && e.nom !== e.numero ? " · " + e.nom : ""), d, j.cibleMan && j.cible === e.id, () => { j.cible = e.id; j.cibleMan = true; j.cibleManT = Infinity; });
    L.hidden = false;
  }
  function drapeauJury(c) {
    const j = J; if (!j || !j.jury || !j.semi) return;
    const e = j.cible && j.parId[j.cible];
    if (!e) { toast(T("Aucun bateau visé")); return; }
    if (j.t - (j.tDrap || -9) < 1) return;
    j.tDrap = j.t; const k = c === "rouge" ? 1 : 2;
    j.semi.Z.drapeau = k; R.drapeauSemi(j.semi.V, k);
    if (k === 1) ILCA.son.sifflet(2); else ILCA.son.siffletLong();
    vibrer(40);
    if (j.multi) ILCA.reseau.envoyer({ t: "drapeau", c, cible: j.idServeur(e.id) });
    else if (k === 1 && e.P) { e.P.penalite += 1; e.P.cumCap = 0; j.juryTxt.push(`<div class="jury">${T("Drapeau rouge du jury")} : ${e.numero}</div>`); }   // solo : le bot fait son 360°
    toast(k === 1 ? T("Drapeau rouge") + " : " + e.numero + " " + T("doit faire un 360°") : T("Drapeau vert") + " : " + e.numero + ", " + T("pas de pénalité"));
  }
  // semi-rigides des autres jurys (multijoueur) : positions reçues, sauts recalculés ici
  function majSemisDistants(j, dt, t) {
    const out = [], N = ILCA.reseau;
    if (j.multi && N) {
      for (const id in N.tamponsJ) {
        if (id === N.id) continue;
        const e = N.interpolerSemi(id);
        let q = j.semisD[id];
        if (!e) { if (q) { R.retirerSemi(q.V); delete j.semisD[id]; } continue; }
        if (!q) {   // son zod du garage (couleurs, moteurs, accessoires), d'après la liste du salon
          const jo = N.salon && (N.salon.joueurs || []).find(x => x.id === id), zc = jo && jo.zod ? ILCA.semirigide.normaliserZod(jo.zod) : null;
          q = j.semisD[id] = { Z: ILCA.semirigide.creer(Object.assign({}, e, zc ? { zod: zc } : {})), V: R.ajouterSemi(zc ? { zod: zc } : null), dr: 0 };
        }
        if (e.drapeau && e.drapeau !== q.dr) R.drapeauSemi(q.V, e.drapeau);
        q.dr = e.drapeau; q.Z.eteint = !!e.eteint;   // moteurs coupés : les hélices s'arrêtent aussi chez les autres
        if (dt > 0) ILCA.semirigide.suivre(q.Z, e, dt, { surface: R.surface, t, mer: j.merF || ILCA.semirigide.merFormee(j.mer) });
        out.push(q);
      }
    }
    return out;
  }
  function majJuryHud() {
    const j = J, Z = j.semi.Z;
    $("spd").innerHTML = fmt(Z.sog / S.KN, 1) + " <small>" + T("nds") + "</small>";
    $("info").textContent = T("Jury") + " · " + fmtH(j.vent.heure());
    // compte-tours : 0 moteurs coupés, ~650 au ralenti, 6000 plein régime (zone rouge au-delà de 5500)
    const trMin = Z.eteint && Z.rpm < 0.03 ? 0 : 600 + Z.rpm * 5400;
    $("jAig").setAttribute("transform", "rotate(" + (-120 + 240 * Math.min(1, trMin / 6000)).toFixed(1) + " 50 50)");
    const tv = Math.round(trMin / 50) * 50; if ($("jTachyV").textContent !== String(tv)) $("jTachyV").textContent = tv;
    $("jTrimJ").firstElementChild.style.height = Math.round(Z.trim * 100) + "%";
    $("jTrimV").textContent = Math.round(Z.trim * 100) + " %";
    majCible();
  }

  function pasMonde(dt) {
    const j = J, B = j.moi.s, C = j.C, P = j.moi.P, vent = j.vent;
    vent.avance(dt, B.x, B.z);
    if (C) {
      const avant = C.etat, b = vent.base();
      if (j.equipeT) ILCA.equipeJeu.avantCourse(j);
      if (!(j.eq && j.eq.gel)) ILCA.course.maj(C, dt, { dir: b.dir, force: b.force });   // équipe technique : la course attend que le F50 sorte du port
      if (avant === "procedure" && C.etat === "course" && j.mode === "entr-depart") mesureDepart();
    }
    // joueur (le jury pilote le semi-rigide)
    if (j.jury && j.semi) pasJury(dt); else {
    const w = ventBateau(B); j.ventLocal = w;
    // 360° OBLIGATOIRE (Charles) : une pénalité en attente (drapeau rouge du jury, bouée, verdict) se fait toute seule
    // si le joueur ne l'a pas lancée lui-même au bout de penaliteDelai secondes (le temps de se dégager)
    if (P && P.penalite > 0 && P.statut === "course" && !j.toursAuto) {
      if (j.tPen == null) j.tPen = j.t;
      else if (j.t - j.tPen > (ILCA.physique.penaliteDelai || 6) && Math.abs(P.cumCap) < 45) { j.tPen = null; tours(); bandeau(T("360° obligatoire : le jury t'a pénalisé")); }
    } else if (!P || P.penalite === 0) j.tPen = null;
    const xB = ILCA.physique.barreExpo || 1;
    const tactile = (zoneB.actif || cBarre.actif) && barreTouch != null;
    let cible = tactile ? Math.sign(barreTouch) * Math.pow(Math.abs(barreTouch), xB) : barreKey, roll = 0;   // plus fin près du centre
    if (j.auto) {
      const err = S.wrap180(j.auto.cible - B.TWA), fort = vent.base().force >= (ILCA.physique.rollVentMax || 13.5);
      const kA = fort ? 0.06 : 0.045, am = B.omega * ILCA.sim.amortiLourd(B, kA);   // AC : il anticipe la fin du virage
      cible = fort ? clamp(-err * 0.06 - am, -0.95, 0.95) : clamp(-err * 0.045 - am, -0.85, 0.85);   // dans la brise : manœuvre classique, plus rapide
      if (Math.abs(err) < 4 || j.t - j.auto.t0 > 12) j.auto = null;
    } else if (j.vmg && !tactile) {
      const auPres = Math.abs(B.TWA) < 90, opt = angleVmg(j.serie || "ILCA 6", Math.max(3, B.TWS || 8), auPres);
      const sg = B.coteBome < 0 ? 1 : B.coteBome > 0 ? -1 : Math.sign(B.TWA || 1);   // côté de la bôme = amure (évite de changer de bord au vent arrière)
      const err = S.wrap180(sg * opt - B.TWA);
      // Charles 21/12 : le VMG zigzaguait (foils au portant surtout). L'amortissement était à l'envers (+omega) et le gain
      // trop fort à grande vitesse (un bateau rapide tourne plus vite à barre égale) : gain ramené à la vitesse, vrai amortissement
      const kv = Math.min(1, 4 / Math.max(1, B.v)), kp = 0.05 * kv;
      cible = clamp(-err * kp - B.omega * (0.35 * kv + ILCA.sim.amortiLourd(B, kp)), -0.6, 0.6);
    } else if (j.toursAuto) {
      // 360° (Charles 21/12) : on garde le même sens de rotation jusqu'au bout (lofer + virer + abattre + empanner).
      // Avant, le sens suivait le côté de la bôme : après l'empannage la barre s'inversait et on réempannait.
      if (j.toursSens == null) j.toursSens = B.coteBome < 0 ? -0.9 : 0.9;
      cible = j.toursSens;
      if (!P || P.penalite === 0) { j.toursAuto = false; toast(T("Pénalité effectuée")); }
    }
    j.barreCible = cible;
    B.barre += (cible - B.barre) * Math.min(1, dt * 12);
    const px = B.x, pz = B.z;
    // écoute automatique selon l'allure ; bouton Choquer (ou flèche bas) tenu = voile en grand
    if (j.equipier) {   // équipier : le bateau est celui du barreur (reçu du réseau) ; nos commandes partent chez lui
      if (pompeDemande) ILCA.reseau.envoyer({ t: "equipier", k: "pompe" });
      if (surfDemande) ILCA.reseau.envoyer({ t: "equipier", k: "surf" });
      if (j.actions.includes("choquer") && !!choquerTenu !== !!j.choqEnvoye) { j.choqEnvoye = !!choquerTenu; ILCA.reseau.envoyer({ t: "equipier", k: "choquer", v: j.choqEnvoye }); }
      pompeDemande = false; surfDemande = false;
      ILCA.reseau.interpoler(j.equipier, B);
      if (C && P) ILCA.course.majBateau(C, P, B, dt);
    } else {
    const rq = j.multi ? chefRemorque(j) : null;
    if (rq) { ILCA.semirigide.remorquer(B, rq.chef, dt, rq.arr, (ILCA.semirigideData.remorque || {}).corde || 8); if (!j.vuRemorque) { j.vuRemorque = true; bandeau(T("Le jury te remorque"), "info"); } }
    else { if (j.vuRemorque) { j.vuRemorque = false; B.remorque = false; bandeau(T("Remorque larguée"), "info"); }
    S.pas(B, dt, { assiste: true, choquer: choquerTenu || !!keys.ArrowDown || !!j.choquerEq, ecoute: 0, pompe: pompeDemande, surfer: surfDemande, manoeuvre: !!j.auto, empanner: !!(j.auto && j.auto.type === "empannage"), courant: vent.courant(B.x, B.z) }, w, j.mer, { poids: ILCA.physique.poidsMarin }); }
    pompeDemande = false; surfDemande = false;
    // vibrations (Charles) : l'étrave qui tape dans une vague, plus fort quand ça tape fort (B.choc : 0,1 à 0,2 au près dans la mer)
    { const ch = B.choc || 0; if (ch > 0.1 && !j.chocHaut && j.t - (j.tChocV == null ? -9 : j.tChocV) > 0.7) { vibrer(Math.round(18 + 250 * Math.min(0.12, ch - 0.1))); j.tChocV = j.t; } j.chocHaut = ch > 0.08; }
    if (C && P) ILCA.course.majBateau(C, P, B, dt);
    if (!estEau(B.x + Math.sin(B.cap) * 2, B.z - Math.cos(B.cap) * 2)) { B.x = px; B.z = pz; B.v = 0; if (!j.echoue) { j.echoue = true; toast(T("Échoué ! Abats ou vire pour repartir")); vibrer(200); } }
    else j.echoue = false;
    }
    }
    // IA (60 Hz)
    j.demi = !j.demi;
    if (j.demi && j.flotte.length > 1) {
      const dt2 = dt * 2;
      for (const e of j.flotte) {
        if (e.joueur) continue;
        if (e.distant) { ILCA.reseau.interpoler(e.id, e.s); e.s.fini = !e.P || e.P.statut !== "course"; continue; }
        const s = e.s, we = ventBateau(s);
        if (j.equipeT && !ILCA.equipeJeu.voile(j, e)) continue;   // mon F50 au ponton, en remorque ou couché : js/equipejeu.js
        const inp = ILCA.ia.piloter(e.I, s, { C, P: e.P, vent: we, flotte: j.etats, t: j.t, dt: dt2, estEau, modele: j.vent });
        inp.courant = vent.courant(s.x, s.z);
        const sx = s.x, sz = s.z;
        S.pas(s, dt2, inp, we, j.mer, { poids: e.poids });
        if (C && e.P) { ILCA.course.majBateau(C, e.P, s, dt2); s.fini = e.P.statut !== "course"; }
        if (!estEau(s.x + Math.sin(s.cap) * 2, s.z - Math.cos(s.cap) * 2)) { s.x = sx; s.z = sz; s.v *= 0.5; s.barre = s.coteBome < 0 ? 0.8 : -0.8; }
        if (s.chavire && !s.redresse && !e.horsJeu) { e.tChav = (e.tChav || 0) + dt2; if (e.tChav > 4) { s.redresse = 3.5; e.tChav = 0; } }
        s.evts.length = 0;
        if (e.P) while (e.P.evts.length) { const ev = e.P.evts.shift(); if (ev.k === "touche" && Math.hypot(s.x - B.x, s.z - B.z) < 60) hailIn(e.numero + " : " + T("touche la bouée")); }
      }
      for (const k of ILCA.regles.contacts(j.etats)) if (k.a === B || k.b === B) effetContact(k.choc);
      if (C && !j.multi) { for (const inc of ILCA.regles.majArbitre(j.A, j.etats, C, vent.base().dir, j.t)) traiterIncident(inc); majJury(); }
      if (j.juryIA) pasJuryIA(dt);
    }
    if (j.moteurs) pasMoteurs(dt);
    j.t += dt;
  }

  // Annonces VHF du comité (Charles) : les moments où un vrai comité parle à la radio
  function annonceVHF(e, C) {
    const en = ST.profil.langue === "en", V = ILCA.son.vhf, num = n => String(n).split("").join(" ");
    if (!V || J.mode === "vitrine") return;
    const dir = Math.round(((C.axeVent || 0) + 360) % 360);
    if (e.k === "signal" && /attention/i.test(e.txt || "")) V(en ? "Race committee. Warning signal. Course " + num(dir) + " degrees." : "Comité. Signal d'attention. Parcours au " + num(dir) + " degrés.", en ? "en" : "fr");
    else if (e.k === "rappelGeneral") V(en ? "General recall. General recall. New start under black flag." : "Rappel général, rappel général. Nouveau départ sous pavillon noir.", en ? "en" : "fr");
    else if (e.k === "rappel") {
      const nums = C.flotte.filter(Q => Q.ocs && !Q.retourFait).map(Q => { const f = Q.id === "moi" || (J.moi && Q === J.moi.P) ? J.moi : J.parId && J.parId[Q.id]; return f && f.numero; }).filter(Boolean).slice(0, 4);
      V((en ? "Individual recall. " : "Rappel individuel. ") + (nums.length ? (en ? "Sail numbers " : "Numéros ") + nums.map(num).join(", ") + "." : ""), en ? "en" : "fr");
    }
    else if (e.k === "parcours") V(en ? "Course change. New windward mark at " + num(dir) + " degrees." : "Changement de parcours. Nouvelle bouée au vent au " + num(dir) + " degrés.", en ? "en" : "fr");
    else if (e.k === "ap") V(en ? "Postponement. Answering pennant." : "Aperçu. On retarde le départ.", en ? "en" : "fr");
    else if (e.k === "premier") V(en ? "First boat finished." : "Premier bateau arrivé.", en ? "en" : "fr");
  }

  function evenements(dtR) {
    const j = J, C = j.C, B = j.moi.s, P = j.moi.P;
    while (C && C.evts.length) {
      const e = C.evts.shift(), txt = e.txt ? TR(e.txt) : "";
      if (e.son) ILCA.son.corne(e.son);
      annonceVHF(e, C);
      if (e.k === "signal") { toast(txt); vibrer(60); }
      else if (e.k === "depart") { vibrer(100); if (!P || (!P.auDessus && !P.iFaute && !P.ufd && !P.bfd)) toast(T("Partez !")); commenter("depart", {}, true); }
      else if (e.k === "rappel") { bandeau(txt, "info"); const o = j.flotte.find(f => f.P && f.P.ocs && !f.P.retourFait); if (o) setTimeout(() => { if (J === j && !j.fini && !j.podium) commenter("ocs", { n: nomCom(o) }, true); }, 3500); }
      else if (e.k === "rappelGeneral") { bandeau(txt); toast(T("Rappel général")); commenter("rappelGeneral", {}, true); if (j.mode === "entr-depart") j.stats.departMesure = false; }
      else if (e.k === "ap" || e.k === "remouille") bandeau(txt, "info");
      else if (e.k === "parcours") { bandeau(txt, "info"); toast(T("Changement de parcours")); vibrer([80, 60, 80]); }
      else if (e.k === "premier") bandeau(txt, "info");
      else if (e.k === "fin") { if (!j.mode.startsWith("entr") && !j.multi && !j.attenteFin) finDeCourse(); }
      else if (txt) toast(txt);
    }
    if (C && C.version !== j.versionRendue) { j.versionRendue = C.version; R.setCourse(C); fondCle = ""; }
    while (P && P.evts.length) {
      const e = P.evts.shift(), txt = e.txt ? TR(e.txt) : "";
      if (e.k === "ocs") { bandeau(txt); toast(T("Rappel individuel")); vibrer(200); }
      else if (e.k === "disq") bandeau(txt);
      else if (e.k === "elim") { bandeau(txt); toast(T("Éliminé")); vibrer([150, 80, 150]); if (j.flotte.length > 1 && !j.multi) j.accel = ILCA.physique.accelSpectateur || 3; }
      else if (e.k === "touche") { toast(T("Bouée touchée")); bandeau(txt + " (T)"); vibrer(150); }
      else if (e.k === "arrivee") {
        ILCA.son.corne(1); vibrer(100);
        if (j.mode === "entr-bouee") { finBouee(); setTimeout(() => { if (J === j) ILCA.ui.recommencer(); }, 4000); }
        else if (j.flotte.length > 1) { toast(T("Arrivé !")); j.accel = j.multi ? 1 : ILCA.physique.accelSpectateur || 3; }
      }
      else if (e.k === "passage") { if (j.mode === "entr-bouee" && /Bouée|Porte/.test(e.txt)) finBouee(); if (!/Départ/.test(e.txt)) { toast(txt); vibrer(40); } }
      else if (e.k === "tour") toast(txt);
      else if (txt) bandeau(txt, "info");
    }
    if (B.recule && !j.reculeVu) { j.reculeVu = true; toast(T("Marche arrière : barre inversée")); }
    else if (!B.recule && B.v > 0.5) j.reculeVu = false;
    while (B.evts.length) {
      const e = B.evts.shift();
      if (e === "empannage" && !j.auto) { toast(T(B.btl > 0 || Math.abs(B.TWA) > 150 ? "Empannage involontaire !" : "Empannage !")); vibrer(120); }
      if (e === "surf") vibrer(25);
      if (e === "surfCoup") {   // bouton Surf : dire si le coup était bien placé
        vibrer(B.surfMoment === "parfait" ? [30, 40, 60] : 30);   // Charles : pas de message sur le timing
        if (B.surfMoment === "parfait" && ILCA.son && ILCA.son.ding) ILCA.son.ding(Math.min(2, (B.surfCombo || 1) - 1));   // petit « ding », plus riche à chaque vague enchaînée
      }
      if ((e === "virement" || e === "empannage") && j.mode === "entr-virement") debutVirement(e);
      if ((e === "virement" || e === "empannage") && B.rollT != null) {
        B.rollJuge = false;
        if (j.auto && j.auto.appui != null) timingRoll(B.t - j.auto.appui <= (ILCA.physique.rollFenetre || 0.35) ? 1 : -1);
      }
      if (e === "chavirage") { j.auto = null; j.toursAuto = false; if (!B.foil) $("cap").hidden = false; vibrer([200, 100, 200]); }
      // iQFoil : décollage, retour dans l'eau, catapulte (la chute repart seule au bout de 5 s)
      if (e === "decollage") { toast(T("En vol !")); vibrer(40); }
      if (e === "amerrissage") vibrer(60);
      if (e === "catapulte") { toast(T("Catapulte !")); vibrer([300, 80, 300]); }
      if (e === "chavirage" && B.foil && B.pourquoiChute !== "catapulte") toast(T(B.pourquoiChute === "ventilation" ? "Le foil est sorti de l'eau : décroché !" : "À l'eau !"));
      if (e === "pompe" && C && P && C.etat === "course" && !C.pavO && P.statut === "course" && !B.planche) {   // planche et kite : pomper est permis
        const r = ILCA.regles.jury42(P, B, C.pavO, j.rnd);
        if (r) { bandeau(TR(r.txt)); ILCA.son.corne(1); vibrer(200); if (j.multi) ILCA.reseau.envoyer({ t: "penalite42" }); }
      }
    }
    if (!B.chavire) $("cap").hidden = true;
    // solo : la course finit à l'arrivée du joueur
    if (C && P && P.statut !== "course" && j.flotte.length === 1 && !j.fini && !j.mode.startsWith("entr") && !j.multi) { j.tFin += dtR; if (j.tFin > 1.5) finDeCourse(); }
    // les autres mettent trop longtemps : on arrête au bout de 2 min réelles accélérées
    if (j.accel > 1 && !j.fini && !j.multi && !j.attenteFin) { j.tFin += dtR; if (j.tFin > 90) finDeCourse(); }   // filet de sécurité : la ligne ferme 2 min après le premier (accéléré)
    if (j.entracte) majEntracte(j);
    if (j.chat) majChat(j, dtR);
    if (j.surv) majSurvie(j);
    // entraînement aux départs : nouvelle procédure 20 s après le coup de canon
    if (j.mode === "entr-depart" && j.stats.departMesure && j.t > j.stats.tNouvelle) nouvelleProcedure();
  }

  function frame(now) {
    const dtR = Math.min(0.05, (now - last) / 1000); last = now;
    const j = J;
    if (!j) { requestAnimationFrame(frame); return; }
    if (ILCA.replay.actif()) { ILCA.replay.image(dtR); requestAnimationFrame(frame); return; }
    const B = j.moi.s, dt = dtR;
    if (!j.pause) {
      const kd = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0);
      if (kd) { barreKey = clamp(barreKey + kd * 2.2 * dt, -1, 1); j.auto = null; j.toursAuto = false; vmgOff(); }
      else barreKey -= Math.sign(barreKey) * Math.min(Math.abs(barreKey), 3 * dt);
      acc += dt * j.accel;
      let n = 0;
      while (acc >= DT && n < 48) { pasMonde(DT); acc -= DT; n++; }
      if (acc > DT * 4) acc = 0;
      { const xB = ILCA.physique.barreExpo || 1, bc = j.barreCible || 0; cBarre.place(Math.sign(bc) * Math.pow(Math.abs(bc), 1 / xB)); }
      // réglages de voile automatiques : le marin suit le guide de réglage
      tRegl += dt;
      if (tRegl > 0.5 && ST.options.regl !== "manuel" && B.ideal) { tRegl = 0; for (const k of QK) B.reg[k] += (B.ideal[k] - B.reg[k]) * 0.5; }
      if (((j.t * 2) | 0) !== ((j.t * 2 - dt * 2) | 0)) majMer(false);
      R.setHeure(j.heureVitrine != null ? j.heureVitrine : j.heureEq != null ? j.heureEq : j.vent.heure());
      if (j.jury && j.semi) {
        const Z = j.semi.Z;
        ILCA.son.maj({ AWS: (Z.TWS || 0) + Math.abs(Z.v) / S.KN * 0.7, v: Z.v * 0.6, incidence: 30, surf: Z.plane * 0.7 * (Z.vol ? 0 : 1), choc: Z.choc > 1.6 ? Math.min(1.3, (Z.choc - 1.2) / 3) : 0 }, j.t);
        if (j.equipeT) { ILCA.son.moteur(Z.rpm, 1); if (ILCA.son.V10) ILCA.son.v10(0, 0, 0); }   // RIB d'assistance : hors-bord
        else ILCA.son.v10(Z.rpm, 1, Math.abs(Z.gaz)); if (!j.equipeT && ILCA.son.motG) ILCA.son.moteur(0, 0);   // mon zod : V10 biturbo
      } else ILCA.son.maj(B, j.t);
      evenements(dt);
      if (J !== j) { requestAnimationFrame(frame); return; }
      if (j.mode === "entr-virement") suiviVirement(dt);
      if (j.mode === "entr-bouee") suiviBouee();
      tAppels += dt; if (tAppels > 0.5) { tAppels = 0; if (j.flotte.length > 1 && !j.equipeT) appelsIA(); }
      // enregistrement (replay 5 Hz) et trace du joueur pour le fantôme (2 Hz)
      ILCA.replay.noter(j);
      if (j.multi) majReseau(j, dt);
      tTrace += dt;
      if (j.C && j.C.etat !== "procedure" && tTrace > 0.5 && j.moi.P && j.moi.P.statut === "course") {
        tTrace = 0;
        j.tracePerso.push([+j.C.t.toFixed(1), Math.round(B.x * 10) / 10, Math.round(B.z * 10) / 10, +B.cap.toFixed(3), +B.th.toFixed(3), B.coteBome, Math.round(B.bomeVis), +B.v.toFixed(2), +B.ecoute.toFixed(2)]);
      }
      if (j.fantome && j.C) j.fantome.s = ILCA.replay.etatFantome(j.fantome.trace, j.C.t, j.fantome.s);
    }
    const autres = j.flotte.filter(e => !e.joueur).map(e => ({ V: e.V, s: e.s }));
    if (j.fantome) autres.push({ V: j.fantome.V, s: j.fantome.s || B, cache: !j.fantome.s || j.C.etat === "procedure" });
    // accueil : le bateau danse sur l'eau, la caméra tourne lentement autour, le bateau décalé à droite du titre
    const vit = j.mode === "vitrine" && j.pause;
    let tR = j.t, dtV = j.pause ? 0 : dt, orb = orbite, vue = ST.options.vue;
    if (vit) {
      j.tVit = (j.tVit || 0) + dtR; tR = j.t + j.tVit; dtV = dtR; vue = 0;
      orb = { yaw: 2.2 + j.tVit * 0.045, pitch: 0.06, zoom: 1.25 };
      if (j.heureVitrine != null) R.setHeure(j.heureVitrine);
    }
    R.decalage(vit && !document.getElementById("m_accueil").hidden ? 0.17 : 0);
    if (j.C) majSpect();
    const suivi = j.spect && j.parId[j.spect] ? j.flotte.find(e => e.id === j.spect) : null;
    const semis = majSemisDistants(j, dtV, tR);
    if (j.juryIA) semis.push(j.juryIA);
    if (j.moteurs) for (const q of j.moteurs) semis.push(q);
    if (!j.jury && semis.length) {   // le moteur le plus proche (semi-rigide du jury ou bateau qui passe)
      let q = semis[0], d = 1e9; for (const x of semis) { const dx = Math.hypot(x.Z.x - B.x, x.Z.z - B.z); if (dx < d) { d = dx; q = x; } }
      if (q.TY) { ILCA.son.moteur(q.Z.rpm, 1 - d / 320); if (ILCA.son.V10) ILCA.son.v10(0, 0, 0); }   // bateau à moteur qui passe
      else { ILCA.son.v10(q.Z.rpm, 1 - d / 220, Math.abs(q.Z.gaz || 0)); if (ILCA.son.motG) ILCA.son.moteur(0, 0); }   // zod du jury : V10 biturbo
    }
    else if (!j.jury) { if (ILCA.son.motG) ILCA.son.moteur(0, 0); if (ILCA.son.V10) ILCA.son.v10(0, 0, 0); }
    if (j.jury && j.semi) {
      semis.push(j.semi); if (j.equipeT) ILCA.equipeJeu.image(j, tR);
      R.maj(j.semi.Z, tR, dtV, { aide: ST.options.mode === "aide", vue, mer: ST.options.mer, orbite: orb, risees: j.vent, ventA: j.vent.a, course: j.C, fiche: null, joueur: j.semi.Z, visuelCible: j.semi.V, cacherJoueur: true, camEch: 1.6 * Math.max(1, (j.semi.V.long || 6.5) / 7.5), duo: j.equipeT ? ILCA.equipeJeu.camera(j, dtV) : null, autres, semis });
      if (j.equipeT) ILCA.equipeJeu.apres(j);
      else if (!j.zodCourse) { const e = j.cible && j.parId[j.cible]; R.marquerCible(e ? e.s : null); }
      for (const ev of j.semi.Z.evts) { if (ev.k === "choc" && ev.f > 3) vibrer(Math.min(80, 15 + ev.f * 8)); if (ev.k === "touche") { vibrer(120); ILCA.son.contact(0.8); }
        if (ev.k === "retournement") { toast(T("Zod retourné !")); vibrer([250, 80, 250]); ILCA.son.contact(1); } if (ev.k === "remisEndroit") toast(T("Remis à l'endroit"));
        if (ev.k === "figure") { toast(nomFigure(ev.nP, ev.nR)); vibrer([30, 40, 60]); ILCA.son.ding(Math.min(3, Math.abs(ev.nP) + Math.abs(ev.nR))); }
        if (ev.k === "foilDecroche") { toast(T("Le foil décroche : tu tournes trop fort !")); vibrer([60]); }
        if (ev.k === "figureRatee") toast(T("Figure ratée : retourné !")); }
    } else if (j.podium) podiumImage(j, dtR, tR, autres, semis);
    else {
      const tv = R.VUES[vue] && R.VUES[vue].tv && j.C && !vit ? realisateur(j, dtV) : null;
      if (tv && !j.C.libre && !j.pause) guetterRalenti(j, j.tv);
      if (!tv && j.ralenti) { j.ralenti = null; $("ralLab").hidden = true; }
      if (!(tv && !j.pause && ralentiImage(j, dtR, vue)))
      R.maj(tv ? tv.cible.s : suivi ? suivi.s : B, tR, dtV, { aide: ST.options.mode === "aide", vue, mer: ST.options.mer, orbite: orb, risees: j.vent, ventA: j.vent.a, course: j.C, fiche: tv && tv.cible.P ? tv.cible.P : j.spectateur && suivi ? suivi.P : j.moi.P, joueur: B, autres, semis, tv, cacherJoueur: !!j.spectateur });
      if (R.cibleG) R.marquerCible(null);
      const lab = $("tvLab");
      if (tv) { const t = "TV · " + (tv.cible.joueur ? T("Toi") : (tv.cible.nation || "") + " " + tv.cible.numero + " " + (tv.cible.nom || "")); if (lab.textContent !== t) lab.textContent = t; lab.hidden = false; }
      else if (!lab.hidden) lab.hidden = true;
    }
    // remorques (multijoueur) : semi-rigide → 1er bateau → 2e…
    majBulles();
    if (j.multi && (j.remorques || R.cordeL)) {
      const L = [], N = ILCA.reseau;
      for (const par in (j.remorques || {})) {
        const ids = j.remorques[par]; if (!ids.length) continue;
        let c = par === j.idServeur("moi") && j.semi ? j.semi.Z : N.interpolerSemi(par), arr = 3.3;
        for (const id of ids) { const e = j.parId[j.idLocal(id)]; if (!c || !e) break; L.push([c.x - Math.sin(c.cap) * arr, c.z + Math.cos(c.cap) * arr, e.s.x + Math.sin(e.s.cap) * 2, e.s.z - Math.cos(e.s.cap) * 2]); c = e.s; arr = 2.1; }
      }
      R.cordes(L, tR);
    }
    volumeSono(j);
    for (const q of semis) q.Z.evts.length = 0;
    tHud += dt; tCarte += dt;
    if (tHud > 0.1) { tHud = 0; if (j.com && !j.pause) majCommentaire(); if (j.equipeT) { ILCA.equipeJeu.hud(j); dessineCompas(j.semi.Z); } else if (j.jury && j.semi) { majJuryHud(); majCourseHud(); dessineCompas(j.semi.Z); } else { majTele(); majCourseHud(); if (j.chat) majChatHud(); if (j.surv) majSurvieHud(); majIdeal(); dessineCompas(B); } }
    if (j.jury && j.semi) $("jVolSvg").style.transform = "rotate(" + (j.semi.Z.volant * 540).toFixed(1) + "deg)";   // comme un vrai volant : 1,5 tour de chaque côté
    if (tCarte > 0.25 && ST.options.carteVisible) { tCarte = 0; dessineCarte(); }
    // penons seulement au près : ailleurs la voile se règle seule, ils ne serviraient à rien (Charles)
    const aT = j.jury ? 999 : Math.abs(B.TWA), pres = pc.hidden ? aT < (ILCA.physique.penonsPresMax || 62) : aT < (ILCA.physique.penonsPresMax || 62) + 8;
    if (pc.hidden === pres) pc.hidden = !pres;
    if (pres) dessinePenons(B, j.t);
    requestAnimationFrame(frame);
  }

  // ---------------------------------------------------------------
  // API pour les menus
  // ---------------------------------------------------------------
  R.init($("c"), {});
  R.resize(); addEventListener("resize", R.resize);
  R.setQualite(ST.options.qualite || "auto");
  ILCA.partie = {
    construire, get J() { return J; }, orbite,
    pause(v) { if (J) J.pause = v && !J.multi; },
    abandonner() { if (J && J.moi.P && J.moi.P.statut === "course") { J.moi.P.statut = "DNF"; if (J.flotte.length > 1) J.accel = ILCA.physique.accelSpectateur || 3; else finDeCourse(); } },
    toast, bandeau, majSon, fmtT1, fmtT, fmtH, hex
  };
  // partie quittée avant la fin : une clé quand même, si on a vraiment couru un moment
  function clesAbandon() {
    const j = J; if (!j || j.fini || j.cleAbandon || j.jury || j.spectateur || j.equipier || j.mode.startsWith("entr") || !j.C || !(j.C.t > ILCA.skins.cles.abandonMin)) return 0;
    j.cleAbandon = true; return gagnerCles(j, null, 0, true);
  }
  window.ILCA.jeu = { clesAbandon, get course() { return J && J.C; }, get bateau() { return J && J.moi.s; }, get partie() { return J; }, avancer(n) { for (let i = 0; i < n && J; i++) pasMonde(DT); } };   // accès console (tests)
  requestAnimationFrame(frame);
}
