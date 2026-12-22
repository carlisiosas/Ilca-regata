// =====================================================================
// MENUS : accueil, préparation de course, profil, options, pause,
// résultats (jury compris), championnat, langue.
// =====================================================================
(function () {
  const ILCA = window.ILCA, ST = ILCA.stock, Pt = ILCA.partie, S = ILCA.sim;
  const $ = id => document.getElementById(id);
  const T = s => ILCA.t(s), TR = s => ILCA.tr(s);
  const MENUS = ["m_accueil", "m_modes", "m_prep", "m_profil", "m_options", "m_aide", "m_pause", "m_res", "m_champ", "m_salon", "m_code", "m_bienv", "m_equipe", "eqRes"];
  const TITRES = { multi: "Salon privé", regate: "Compétition", chat: "Chat et souris", survie: "Survie", champ: "Championnat", chrono: "Entraînement", libre: "Navigation libre", "entr-depart": "Entraînement : départs", "entr-virement": "Entraînement : virements", "entr-bouee": "Entraînement : bouées" };
  let menuPrec = "m_accueil", modePrep = "regate", cfgCourant = null;
  const C = ST.course;
  const fmtDir = d => String(Math.round(((d % 360) + 360) % 360)).padStart(3, "0") + "°";

  function montrer(id) {
    MENUS.forEach(m => $(m).hidden = m !== id);
    document.body.classList.toggle("menu", !!id);
    if (id) Pt.pause(true);
    majCurseurs();
  }

  // ---------------- Thème (clair / sombre) : couleurs de data/palette.js ----------------
  const mqSombre = window.matchMedia ? matchMedia("(prefers-color-scheme: dark)") : null;
  function appliquerTheme() {
    const UI = ILCA.interface, mode = ST.options.theme || "auto";
    const sombre = mode === "sombre" || (mode === "auto" && !!(mqSombre && mqSombre.matches));
    const c = UI[sombre ? "sombre" : "clair"], st = document.documentElement.style;
    const v = { "--acc": UI.accent, "--acc-ink": UI.accentTexte, "--bad": UI.alerte, "--glass": c.verre, "--glass2": c.verreFort, "--ink": c.texte, "--ink2": c.texte2,
      "--line": c.trait, "--fill": c.remplissage, "--fill2": c.remplissageFort, "--knob": c.bouton, "--shadow": c.ombre, "--scrim": c.voile, "--grad": c.degrade, "--txtBtn": c.texte };
    for (const k in v) st.setProperty(k, v[k]);
    st.setProperty("--chev", `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='${c.texte2}' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'><path d='M6 9l6 6 6-6'/></svg>`)}")`);
    document.documentElement.dataset.theme = sombre ? "sombre" : "clair";
    ILCA.themeUI = Object.assign({ sombre, accent: UI.accent, alerte: UI.alerte, penonVent: UI.penonVent, penonSous: UI.penonSous }, c);
    const mt = document.querySelector('meta[name="theme-color"]'); if (mt) mt.content = sombre ? "#000000" : "#F2F2F7";
  }
  if (mqSombre && mqSombre.addEventListener) mqSombre.addEventListener("change", () => { if ((ST.options.theme || "auto") === "auto") appliquerTheme(); });

  // curseurs iOS : la partie à gauche du rond prend la couleur d'accent
  function majCurseur(el) { const a = +el.min || 0, b = +el.max || 1; el.style.setProperty("--p", ((+el.value - a) / ((b - a) || 1) * 100) + "%"); }
  function majCurseurs() { document.querySelectorAll('input[type=range]').forEach(majCurseur); }
  document.addEventListener("input", e => { if (e.target.type === "range") majCurseur(e.target); }, true);

  // retour haptique léger : vibration Android, et sur iPhone (iOS 18+) le petit « clic » d'un interrupteur système
  const hap = (() => {
    try {
      const i = document.createElement("input"); i.type = "checkbox"; i.setAttribute("switch", ""); i.id = "hapI";
      const l = document.createElement("label"); l.htmlFor = "hapI";
      const w = document.createElement("div"); w.style.cssText = "position:fixed;left:-99px;top:-99px;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none";
      w.append(i, l); document.body.appendChild(w); return l;
    } catch (e) { return null; }
  })();
  ILCA.haptique = function (ms) {
    if (!ST.options.vibrations) return;
    if (navigator.vibrate) { try { navigator.vibrate(ms || 8); } catch (e) {} }
    else if (hap) { try { hap.click(); } catch (e) {} }
  };
  document.addEventListener("pointerdown", e => { const b = e.target.closest && e.target.closest("button"); if (b && !b.disabled && b.id !== "bIn" && b.id !== "bOut") ILCA.haptique(6); }, true);
  // ambiance de port dans les menus : le son démarre au premier appui (règle des navigateurs)
  function majPort() { if (ST.options.son && ILCA.son.actif) ILCA.son.port(document.body.classList.contains("menu") && !(Pt.J && !Pt.J.fini && Pt.J.mode !== "vitrine" && $("m_pause") && !$("m_pause").hidden)); }
  document.addEventListener("pointerdown", () => { if (ST.options.son) { ILCA.son.demarrer(); setTimeout(majPort, 50); } }, { once: true });
  new MutationObserver(majPort).observe(document.body, { attributes: true, attributeFilter: ["class"] });
  function jouer() { MENUS.forEach(m => $(m).hidden = true); document.body.classList.remove("menu"); Pt.pause(false); if (ST.options.son) ILCA.son.demarrer(); }

  // ---------------- Langue ----------------
  function appliquerLangue() {
    ILCA.setLangue(ST.profil.langue);
    document.documentElement.lang = ST.profil.langue;
    document.querySelectorAll("[data-t]").forEach(el => { if (!el.dataset.fr) el.dataset.fr = el.dataset.t; el.textContent = T(el.dataset.fr); });
    $("bLang").textContent = ST.profil.langue === "fr" ? "English" : "Français";
    accueil(true);
  }
  $("bLang").onclick = () => { ST.profil.langue = ST.profil.langue === "fr" ? "en" : "fr"; ST.sauver(); appliquerLangue(); };

  // ---------------- Accueil ----------------
  const nomLieu = L => ST.profil.langue === "en" && L.nomEn ? L.nomEn : L.nom;
  const momentDe = h => { const M = ILCA.momentsJournee; let best = null, d = 99; for (const k in M) { const x = Math.abs(M[k].heure - h); if (x < d) { d = x; best = k; } } return d < 1.6 ? best : null; };
  function sousTitre() {
    const L = ILCA.lieux[C.lieu] || ILCA.lieux.garda, P = ILCA.palette(L.ambiance), en = ST.profil.langue === "en";
    let txt = en && P.nomEn ? P.nomEn : P.nom;
    { const Sa = ILCA.saisonActive && ILCA.saisonActive(); if (Sa) txt = (en ? Sa.nomEn : Sa.nom) + " · " + txt; }   // événement saisonnier
    try {
      if (C.vent === "impose" || (!L.regimes && !L.journees)) txt += " · " + C.force + " " + T("nds du") + " " + fmtDir(C.dir);
      else if (C.vent === "reel") txt += " · " + T("Conditions réelles");
      else { const V = ILCA.vent.creer(L, { heure: C.heure, graine: 1, journee: C.journee }), rg = V.regime(); txt += " · " + (rg.nom ? TR(rg.nom) + ", " : "") + Math.round(rg.force) + " " + T("nds du") + " " + fmtDir(rg.dir); }
    } catch (e) {}
    return txt;
  }
  function accueil(sansMontrer) {
    const p = ST.profil;
    // pseudo choisi directement à l'accueil (Charles 20/12 21h53) : pas besoin d'aller dans le profil
    const ch = p.pseudoChoisi || p.nom !== "Moi", inp = $("accNom");
    if (document.activeElement !== inp) inp.value = ch ? p.nom : "";
    inp.placeholder = T("Ton pseudo");
    inp.classList.toggle("vide", !inp.value.trim());
    $("accProfil").textContent = p.nation + " " + p.numero + " · " + p.serie;
    $("accLieuT").textContent = nomLieu(ILCA.lieux[C.lieu] || ILCA.lieux.garda);
    $("accSous").textContent = sousTitre();
    const mo = momentDe(C.heure);
    $("accMoment").querySelectorAll("button").forEach(b => { b.classList.toggle("on", b.dataset.v === mo); b.setAttribute("aria-checked", b.dataset.v === mo); });
    const J = Pt.J;
    $("bReprendre").hidden = true;   // l'accueil est à part : on n'y revient qu'en quittant la course
    $("bRegater").classList.toggle("go", $("bReprendre").hidden); $("bRegater").classList.toggle("sec", !$("bReprendre").hidden);
    if (!sansMontrer) montrer("m_accueil");
  }
  // le bateau du fond (vitrine) : refait quand on change de lieu, relit l'heure quand on change de moment
  // relief des spots chargé à la demande (les 5 premiers sont dans la page, les autres ~150 ko chacun)
  const reliefsEnCours = {};
  // scripts chargés à la demande (relief des plans d'eau, QR code du salon) : le premier chargement reste léger
  const scriptsEnCours = {};
  ILCA.chargerScript = src => scriptsEnCours[src] || (scriptsEnCours[src] = new Promise(ok => {
    const sc = document.createElement("script"); sc.src = src; sc.onload = () => ok(true); sc.onerror = () => { delete scriptsEnCours[src]; ok(false); };
    document.head.appendChild(sc);
  }));
  ILCA.assurerRelief = function (lieu) {
    const L = ILCA.lieux[lieu], nom = L && L.relief;
    if (!nom || (ILCA.reliefs && ILCA.reliefs[nom])) return Promise.resolve();
    return reliefsEnCours[nom] || (reliefsEnCours[nom] = new Promise(ok => {
      const sc = document.createElement("script"); sc.src = "data/relief-" + nom + ".js";
      sc.onload = () => ok(); sc.onerror = () => { delete reliefsEnCours[nom]; ok(); };
      document.head.appendChild(sc);
    }));
  };
  async function vitrine() {
    await ILCA.assurerRelief(ST.course.lieu);
    try { Pt.construire(Object.assign({}, ST.course, { mode: "libre", vent: ST.course.vent === "reel" ? "lieu" : ST.course.vent, serie: ST.course.serie || ST.profil.serie }), null); Pt.J.mode = "vitrine"; } catch (e) { console.error(e); }
  }
  $("accMoment").querySelectorAll("button").forEach(b => b.onclick = () => {
    C.heure = ILCA.momentsJournee[b.dataset.v].heure; ST.sauver();
    const J = Pt.J; if (J && J.mode === "vitrine") { if (J.vent.reglerHeure) J.vent.reglerHeure(C.heure); ILCA.rendu.setHeure(C.heure); J.heureVitrine = C.heure; }
    accueil(true);
  });
  // feuilles de choix : modes et lieux
  const IC = {
    regate: '<path d="M12 3v14M12 3c4 3 6 8 6 14h-6"/><path d="M4 20c2 1 4 1 6 0s4-1 6 0 4 1 4 0"/>',
    champ: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
    chrono: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/>',
    libre: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
    "entr-depart": '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    "entr-virement": '<path d="M4 12a8 8 0 0 1 14-5.3"/><path d="M18 3v4h-4"/><path d="M20 12a8 8 0 0 1-14 5.3"/><path d="M6 21v-4h4"/>',
    "entr-bouee": '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/>',
    multi: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c1-3.5 3.5-5 6.5-5s5.5 1.5 6.5 5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 15c2 .6 3 2.3 3.5 5"/>',
    rapide: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
    salon: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    lieu: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'
  };
  const SOUS = { regate: "Contre une flotte d'adversaires IA", champ: "Plusieurs manches, avec retrait", chrono: "Seul contre ton fantôme", libre: "Sans course, pour régler",
    "entr-depart": "Procédure d'une minute en boucle", "entr-virement": "Vitesse perdue et mètres perdus", "entr-bouee": "Parcours court, passages chronométrés", multi: "Arrive avec la mise en ligne",
    rapide: "Rejoindre une course, complétée par des bots", salon: "Créer ou rejoindre un salon avec un code" };
  const CHEV = '<svg class="i ch" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>';
  const svgI = k => '<svg class="i" viewBox="0 0 24 24">' + IC[k] + "</svg>";
  function feuille(titre, items) {
    $("modesTitre").textContent = titre;
    const ul = $("modesListe"); ul.innerHTML = "";
    items.forEach(it => {
      const b = document.createElement("button"); b.disabled = !!it.off; if (it.on) b.classList.add("on");
      b.innerHTML = `<span class="ic">${svgI(it.ic)}</span><span class="tx"><b></b><small></small></span>${it.on ? '<svg class="i ch" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>' : CHEV}`;
      b.querySelector("b").textContent = it.t; b.querySelector("small").textContent = it.s || "";
      b.onclick = it.f; ul.appendChild(b);
    });
    montrer("m_modes");
  }
  function lancerMode(m) {
    if (m === "champ" && ST.champ && ST.champ.manches.length < ST.champ.nb) { champ(); return; }
    prep(m);
  }
  const itemMode = m => ({ ic: m, t: T(TITRES[m] || "Multijoueur"), s: T(SOUS[m]), off: m === "multi", f: () => lancerMode(m) });
  // 3 modes seulement (Charles) : Compétition contre 5-10 bots, Entraînement seul (conditions au choix), Multijoueur
  // pseudo de l'accueil : enregistré à chaque frappe, demandé avant le multijoueur s'il est vide
  const pseudoAcc = () => $("accNom").value.trim().slice(0, 16);
  $("accNom").oninput = () => {
    const v = pseudoAcc(); $("accNom").classList.toggle("vide", !v);
    if (v) { ST.profil.nom = v; ST.profil.pseudoChoisi = true; ST.sauver(); }
  };
  $("accNom").onkeydown = e => { if (e.key === "Enter") $("accNom").blur(); e.stopPropagation(); };
  $("accNom").onblur = () => { if (!pseudoAcc()) $("accNom").value = ""; else if (ST.profil.compte && ST.profil.compte.nom !== ST.profil.nom) syncCompte(); };
  const exigerPseudo = () => {
    if (pseudoAcc() || ST.profil.pseudoChoisi) return true;
    const i = $("accNom"); i.classList.add("vide"); i.focus(); return false;
  };
  $("bRegater").onclick = () => prep("regate");
  $("bEntr").onclick = () => prep("chrono");
  $("bModes").onclick = () => {
    if (!exigerPseudo()) return;
    const N = ILCA.reseau, ok = N && N.disponible(), pas = ok ? "" : " · " + T("serveur pas encore installé");
    feuille(T("Multijoueur"), [
      { ic: "rapide", t: T("Course rapide"), s: T(SOUS.rapide) + pas, off: !ok, f: () => multi(m => N.envoyer({ t: "rapide" })) },
      { ic: "salon", t: T("Créer un salon privé"), s: T("Tu choisis le plan d'eau et les conditions, tes amis entrent avec le code") + pas, off: !ok, f: () => prep("multi") },
      { ic: "salon", t: T("Rejoindre avec un code"), s: T("Un ami t'a donné un code à 4 lettres") + pas, off: !ok, f: () => { $("codeErreur").textContent = ""; $("f_code").value = ""; montrer("m_code"); setTimeout(() => $("f_code").focus(), 50); } }]);
  };
  $("bReglages").onclick = () => { menuPrec = "m_accueil"; options(); };
  $("accLieu").onclick = () => feuille(T("Plan d'eau"), Object.keys(ILCA.lieux).sort((a, b) => (b === "le-havre") - (a === "le-havre")).map(k => {
    const L = ILCA.lieux[k], P = ILCA.palette(L.ambiance), en = ST.profil.langue === "en";
    return { ic: "lieu", t: nomLieu(L), s: (en && P.nomEn ? P.nomEn : P.nom) + (en ? "" : " · " + P.vent), on: k === C.lieu, f: async () => {
      if (k !== C.lieu) { C.lieu = k; C.journee = null; ST.sauver(); $("charg").hidden = false; MENUS.forEach(m => $(m).hidden = true); await new Promise(r => setTimeout(r, 30)); await vitrine(); $("charg").hidden = true; }
      accueil();
    } };
  }));
  $("bModesRetour").onclick = () => accueil();
  $("bReprendre").onclick = jouer;
  $("bProfil").onclick = () => { menuPrec = "m_accueil"; profil(); };
  $("bOptions").onclick = () => { menuPrec = "m_accueil"; options(); };
  $("bAide").onclick = () => montrer("m_aide");
  $("bAideOk").onclick = () => accueil();

  // ---------------- Préparation ----------------
  function remplirLieux() {
    const s = $("p_lieu"); s.innerHTML = "";
    for (const k in ILCA.lieux) { const o = document.createElement("option"); o.value = k; o.textContent = ST.profil.langue === "en" && ILCA.lieux[k].nomEn ? ILCA.lieux[k].nomEn : ILCA.lieux[k].nom; s.appendChild(o); }
    s.value = ILCA.lieux[C.lieu] ? C.lieu : "garda";
  }
  function remplirJournees() {
    const L = ILCA.lieux[C.lieu], s = $("p_journee"); s.innerHTML = "";
    const js = L.journees ? Object.keys(L.journees) : [];
    $("l_journee").hidden = js.length < 2;
    js.forEach(k => { const o = document.createElement("option"); o.value = k; o.textContent = ST.profil.langue === "en" && L.journees[k].nomEn ? L.journees[k].nomEn : L.journees[k].nom; s.appendChild(o); });
    if (!js.includes(C.journee)) C.journee = js[0] || null;
    if (C.journee) s.value = C.journee;
  }
  function seg(id, val, onc) {
    const el = $(id);
    el.querySelectorAll("button").forEach(b => { b.classList.toggle("on", b.dataset.v === val); b.onclick = e => { e.preventDefault(); onc(b.dataset.v); seg(id, b.dataset.v, onc); }; });
  }
  function prevision() {
    const L = ILCA.lieux[C.lieu], en = ST.profil.langue === "en";
    let txt = "";
    if (C.vent === "reel") txt = T("Conditions réelles du moment sur le lieu (vent, vagues, houle, courant, marée), sans plafond. Disponible une fois le jeu en ligne.");
    else if (C.vent === "impose" || (!L.regimes && !L.journees)) txt = T("Vent imposé") + " : " + C.force + " " + T("nds du") + " " + fmtDir(C.dir) + ".";
    else {
      const V = ILCA.vent.creer(L, { heure: C.heure, graine: 1, journee: C.journee });
      const rg = V.regime(), w = V.vagues();
      txt = T("À") + " " + Pt.fmtH(C.heure) + " : " + TR(rg.nom) + ", " + Math.round(rg.force) + " " + T("nds du") + " " + fmtDir(rg.dir) + ", " + T("clapot") + " " + w.vagues.toFixed(1) + " m" + (w.houle ? ", " + T("houle") + " " + w.houle.toFixed(1) + " m" : "") + ".";
      const m = V.maree && V.maree();
      if (m) { const Tm = V.lieu.maree; txt += " " + T("Marée") + " : " + T("pleine mer à") + " " + Pt.fmtH(Tm.heurePM) + ", " + T("marnage") + " " + Tm.marnage + " m, " + T("courant jusqu'à") + " " + Tm.courantMax + " " + T("nds") + " (" + T(m.monte ? "flot" : "jusant") + ")."; }
      else if (V.lieu.courantFixe) txt += " " + T("Léger courant") + " (" + V.lieu.courantFixe.vitesse + " " + T("nds") + ").";
    }
    $("prevision").innerHTML = "<b>" + T("Prévision") + "</b> · " + txt + "<br><span class='small'>" + ((en ? L.previsionEn : L.prevision) || "") + "</span>";
    const reel = C.vent === "reel", imp = C.vent === "impose" || (!L.regimes && !L.journees);
    $("l_heure").hidden = reel; $("l_moment").hidden = reel; $("l_force").hidden = !imp || reel; $("l_dir").hidden = !imp || reel;
  }
  function prep(mode) {
    modePrep = mode;
    $("prepTitre").textContent = T(TITRES[mode]);
    remplirLieux(); remplirJournees();
    const sv = () => { ST.sauver(); prevision(); };
    $("p_lieu").onchange = e => { C.lieu = e.target.value; remplirJournees(); sv(); ILCA.assurerRelief(C.lieu).then(() => { if (!$("m_prep").hidden) prevision(); }); };
    ILCA.assurerRelief(C.lieu).then(() => { if (!$("m_prep").hidden) prevision(); });   // relief du plan d'eau chargé à la demande
    $("p_journee").onchange = e => { C.journee = e.target.value; sv(); };
    seg("p_vent", C.vent, v => { C.vent = v; sv(); });
    const rng = (id, k, o, f) => { const el = $(id); el.value = C[k]; $(o).textContent = f(C[k]); el.oninput = e => { C[k] = +e.target.value; $(o).textContent = f(C[k]); sv(); }; };
    rng("p_heure", "heure", "o_heure", Pt.fmtH);
    const majMoment = () => seg("p_moment", momentDe(C.heure), v => { C.heure = ILCA.momentsJournee[v].heure; $("p_heure").value = C.heure; $("o_heure").textContent = Pt.fmtH(C.heure); majCurseur($("p_heure")); sv(); });
    majMoment(); $("p_heure").addEventListener("change", majMoment); rng("p_force", "force", "o_force", v => v + " " + T("nds")); rng("p_dir", "dir", "o_dir", fmtDir);
    // multi : de 0 à 9 bots en plus des joueurs (Charles) ; compétition : 5 à 10 adversaires
    { const el = $("p_flotte"), multiM = mode === "multi"; el.min = multiM ? 0 : 5; el.max = multiM ? 9 : 10;
      if (multiM && C.botsMulti == null) C.botsMulti = 3;
      const lab = el.parentNode.querySelector("span"); lab.dataset.fr = lab.dataset.t = multiM ? "Bots en plus des joueurs" : "Adversaires"; lab.textContent = T(lab.dataset.t);
      rng("p_flotte", multiM ? "botsMulti" : "flotte", "o_flotte", v => v); majCurseur(el); }
    // slalom : seulement en iQFoil (Charles : course ou slalom au choix)
    const majSlalom = () => { const iq = (C.serie || ST.profil.serie) === "iQFoil", op = $("p_parcours").querySelector('[value="slalom"]');
      op.hidden = !iq; if (!iq && C.parcours === "slalom") { C.parcours = "trapeze"; $("p_parcours").value = "trapeze"; } };
    // à deux par bateau (470, Nacra 17) : seulement en multi
    const majDuo = () => { const ok = mode === "multi" && ["470", "Nacra 17", "J70", "J80", "AC40", "AC75", "F50"].includes(C.serie || ST.profil.serie); $("blocDuo").hidden = !ok; if (!ok) C.duo = false; $("p_duo").value = C.duo ? "1" : "0"; };
    $("p_duo").onchange = e => { C.duo = e.target.value === "1"; ST.sauver(); };
    { const el = $("p_serie"); el.value = C.serie || ST.profil.serie; el.onchange = e => { C.serie = e.target.value; majSlalom(); majDuo(); ST.sauver(); }; }   // bateau : liste déroulante visible tout de suite (Charles)
    majDuo();
    seg("p_niveau", C.niveau, v => { C.niveau = v; ST.sauver(); });
    [["parcours", String], ["tours", Number], ["longueur", Number], ["procedure", Number], ["pavillon", String], ["O", String]].forEach(([k, f]) => {
      const el = $("p_" + k); el.value = String(C[k]); el.onchange = e => { C[k] = f(e.target.value); ST.sauver(); };
    });
    majSlalom();
    $("blocParcours").hidden = !["regate", "champ", "chrono", "multi"].includes(mode);
    $("blocFlotte").hidden = !["regate", "champ", "entr-depart", "multi"].includes(mode);
    $("blocChamp").hidden = mode !== "champ"; $("blocChampType").hidden = false;
    { const el = $("p_champType"); el.value = C.champType || "spot"; el.onchange = e => { C.champType = e.target.value; ST.sauver(); }; }
    // team race (Charles) : 2v2, 3v3 ou 4v4, somme des places ; en solo tes équipiers sont des bots
    // modes drôles (Charles) : chat et souris, élimination (le dernier à chaque bouée sort), survie (le vent monte)
    $("blocEquipes").hidden = mode !== "regate" && mode !== "multi";
    { const el = $("p_format"), opts = [...el.options];
      opts.forEach(o => o.hidden = (mode !== "multi" && (o.value === "libre" || o.value === "zod")) || (mode !== "regate" && o.value === "tour"));   // course de zod : multi seulement   // balade : multi seulement (en solo : Navigation libre) ; tour des spots : solo
      if (!C.format || (opts.find(o => o.value === C.format) || {}).hidden) C.format = "flotte";
      const maj = () => {
        C.equipes = /^team/.test(C.format) ? +C.format.slice(4) : 0;
        $("p_flotte").closest("label").hidden = mode === "regate" && (C.equipes > 0 || C.format === "chat");
        $("blocManches").hidden = (mode !== "regate" && mode !== "multi") || ["chat", "survie", "libre", "tour", "zod"].includes(C.format);
        // Tour des spots (championnat, une manche par spot) : choisi dans le format de la Compétition
        if (mode === "regate") { $("blocChamp").hidden = C.format !== "tour"; $("blocChampType").hidden = true; }
        ST.sauver();
      };
      el.value = C.format; el.onchange = e => { C.format = e.target.value; maj(); }; setTimeout(maj, 0); }
    // régate en plusieurs manches enchaînées sur l'eau (Charles : 3 manches, 2 min entre deux par défaut)
    $("blocManches").hidden = mode !== "regate" && mode !== "multi";
    [["manchesEau", 3], ["pauseManches", 120]].forEach(([k, d]) => { const el = $("p_" + k); if (C[k] == null) C[k] = d; el.value = String(C[k]); el.onchange = e => { C[k] = +e.target.value; ST.sauver(); }; });
    $("prepNote").textContent = mode === "chrono" ? (() => { const r = ST.record(ST.cleParcours(Object.assign({}, C, { serie: C.serie || ST.profil.serie }))); return r ? T("Record sur ce parcours") + " : " + Pt.fmtT1(r.t) : T("Pas encore de record sur ce parcours."); })() : "";
    prevision();
    montrer("m_prep");
  }
  $("bPrepRetour").onclick = () => accueil();
  $("bPartir2").onclick = () => $("bPartir").click();
  $("bPartir").onclick = () => {
    const cfg = Object.assign({}, C, { mode: modePrep, serie: C.serie || ST.profil.serie });
    if (modePrep === "regate" && (C.format === "chat" || C.format === "survie")) cfg.mode = C.format;
    if (["regate", "multi"].includes(modePrep)) { cfg.jeu = ["elim", "survie", "chat", "libre", "zod"].includes(C.format) ? C.format : ""; if (cfg.jeu) cfg.manchesEau = 1; }
    if (modePrep === "multi") { multi(() => ILCA.reseau.envoyer({ t: "creer", cfg: Object.assign({}, cfg, { bots: Math.max(0, Math.min(9, C.botsMulti != null ? C.botsMulti : 3)) }) })); return; }
    const tourSpots = modePrep === "regate" && C.format === "tour";
    if (tourSpots) { C.champType = "tour"; Object.assign(cfg, { mode: "champ", format: "flotte", equipes: 0, manchesEau: 1, jeu: "" }); }
    if (modePrep === "champ" || tourSpots) {
      if (!ST.champ || ST.champ.manches.length >= ST.champ.nb || (tourSpots && !ST.champ.tour)) nouveauChamp(+$("p_manches").value);
      cfg.adversaires = ST.champ.adversaires; cfg.flotte = ST.champ.adversaires.length; cfg.niveau = ST.champ.niveau;
      if (ST.champ.tour) { cfg.lieu = ST.champ.tour[ST.champ.manches.length] || cfg.lieu; cfg.journee = null; }
    }
    lancer(cfg);
  };

  // écran de chargement : nom du spot et vent prévu
  function ecranChargement(cfg) {
    const L = ILCA.lieux[cfg.lieu] || ILCA.lieux.garda; let v = "";
    try {
      if (cfg.vent === "impose" || (!L.regimes && !L.journees)) v = cfg.force + " " + T("nds du") + " " + fmtDir(cfg.dir);
      else if (cfg.vent === "reel") v = T("Conditions réelles");
      else { const V = ILCA.vent.creer(L, { heure: cfg.heure, graine: 1, journee: cfg.journee }), rg = V.regime(); v = (rg.nom ? TR(rg.nom) + " · " : "") + Math.round(rg.force) + " " + T("nds du") + " " + fmtDir(rg.dir); }
    } catch (e) {}
    $("chargLieu").textContent = cfg ? nomLieu(L) : ""; $("chargVent").textContent = v;
  }
  async function lancer(cfg) {
    cfgCourant = cfg;
    await ILCA.assurerRelief(cfg.lieu);
    ecranChargement(cfg);
    $("charg").hidden = false; MENUS.forEach(m => $(m).hidden = true);
    await new Promise(r => setTimeout(r, 350));   // court, le temps de lire le spot et le vent
    await new Promise(r => setTimeout(r, 30));
    let reel = null;
    if (cfg.vent === "reel") {
      try { reel = await Promise.race([ILCA.meteo.conditions(ILCA.lieux[cfg.lieu]), new Promise((_, k) => setTimeout(() => k(new Error("délai")), 8000))]); }
      catch (e) { reel = null; setTimeout(() => Pt.bandeau(T("Météo réelle indisponible ici (elle marchera une fois le jeu en ligne) : vent du lieu à la place."), "info"), 600); }
    }
    try { Pt.construire(Object.assign({}, cfg, { vent: reel ? "reel" : cfg.vent === "reel" ? "lieu" : cfg.vent }), reel); }
    catch (e) { console.error(e); $("charg").hidden = true; montrer("m_accueil"); Pt.toast("Erreur : " + e.message); return; }
    $("charg").hidden = true;
    jouer();
    if (reel) Pt.bandeau(T("Conditions réelles") + " : " + Math.round(reel.force) + " " + T("nds du") + " " + fmtDir(reel.dir) + (reel.vagues != null ? ", " + T("vagues") + " " + reel.vagues.toFixed(1) + " m" : ""), "info");
  }

  // ---------------- Pause ----------------
  function pause() { if (!Pt.J || Pt.J.mode === "vitrine") return; $("pauseNote").hidden = !Pt.J.multi; $("bPauseSpect").hidden = !(Pt.J.multi && ILCA.reseau && ILCA.reseau.salon); montrer("m_pause"); }
  $("bPauseSpect").onclick = () => Pt.inviterSpect();
  $("bContinuer").onclick = jouer;
  $("bRecommencer").onclick = () => lancer(cfgCourant);
  $("bAbandon").onclick = () => { Pt.abandonner(); jouer(); };
  $("bPauseOptions").onclick = () => { menuPrec = "m_pause"; options(); };
  // plein écran (Charles) : API Fullscreen sur PC, Android et iPad ; sur iPhone, Safari ne le permet pas pour une page :
  // seule l'app installée sur l'écran d'accueil s'ouvre en plein écran (manifest display fullscreen)
  const D = document, estPlein = () => !!(D.fullscreenElement || D.webkitFullscreenElement);
  const estApp = () => navigator.standalone === true || matchMedia("(display-mode: fullscreen), (display-mode: standalone)").matches;
  function majPlein() { document.querySelectorAll(".bPlein").forEach(b => { const k = estPlein() ? "Quitter le plein écran" : "Plein écran"; b.dataset.t = b.dataset.fr = k; b.textContent = T(k); b.hidden = estApp(); }); }
  function pleinEcran() {
    const el = D.documentElement;
    if (estPlein()) { (D.exitFullscreen || D.webkitExitFullscreen).call(D); return; }
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (req) {
      try { const r = req.call(el, { navigationUI: "hide" }); if (r && r.then) r.then(() => { try { screen.orientation.lock("landscape").catch(() => {}); } catch (e) {} }).catch(() => Pt.bandeau(T("Plein écran refusé par le navigateur."), "info")); }
      catch (e) { Pt.bandeau(T("Plein écran refusé par le navigateur."), "info"); }
      return;
    }
    $("m_plein").hidden = false;   // iPhone : pas d'API plein écran, on explique l'installation sur l'écran d'accueil
  }
  $("bPleinOk").onclick = () => { $("m_plein").hidden = true; };
  document.querySelectorAll(".bPlein").forEach(b => b.onclick = pleinEcran);
  D.addEventListener("fullscreenchange", majPlein); D.addEventListener("webkitfullscreenchange", majPlein); majPlein();
  // Quitter : la partie est libérée (scène, flotte, parcours) et l'accueil retrouve son bateau au calme
  async function quitter() {
    const cA = ILCA.jeu && ILCA.jeu.clesAbandon ? ILCA.jeu.clesAbandon() : 0; if (cA) Pt.toast("+" + nCles(cA));   // partie abandonnée en route
    if (ILCA.reseau && (ILCA.reseau.salon || ILCA.reseau.voulu)) { ILCA.reseau.envoyer({ t: "quitter" }); ILCA.reseau.deconnecter(); }
    $("juryPanel").hidden = true;
    $("chargLieu").textContent = ""; $("chargVent").textContent = "";
    $("charg").hidden = false; MENUS.forEach(m => $(m).hidden = true);
    await new Promise(r => setTimeout(r, 30));
    if (ILCA.son.arreter) ILCA.son.arreter();
    vitrine(); $("charg").hidden = true; accueil();
  }
  $("bMenu").onclick = quitter;
  function echap() {
    if (!$("m_pause").hidden) jouer();
    else if (!$("m_prep").hidden || !$("m_aide").hidden || !$("m_modes").hidden || !$("m_equipe").hidden) accueil();
    else if (!$("m_profil").hidden) $("bProfilOk").click();
    else if (!$("m_options").hidden) $("bOptionsOk").click();
  }

  // ---------------- Boîtes de skins (data/skins.js) : une boîte par manche, gratuit ----------------
  const SK = () => ILCA.skins, en = () => ST.profil.langue === "en";
  const nomSkin = x => en() ? x.nomEn : x.nom, nomCat = c => SK().nomsCats[c][en() ? 1 : 0], nomRar = r => SK().nomsRar[r][en() ? 1 : 0];
  const couleurSkin = x => typeof x.v === "string" ? x.v : x.v.c;
  const imageSkin = (el, x, t) => {   // tenue : portrait 3D du marin ; le reste : pastille de couleur
    const im = x.cat === "tenue" && ILCA.rendu.portrait ? ILCA.rendu.portrait(x.id, ST.profil.gilet, t) : null;
    el.style.background = im ? (t > 256 ? "center/contain" : "50% 4%/230%") + " no-repeat url(" + im + ")" : couleurSkin(x); el.classList.toggle("marin", !!im);
  };
  // boîtes en vente aujourd'hui (celle de saison seulement pendant l'événement)
  const boitesDispo = () => { const Sa = ILCA.saisonActive && ILCA.saisonActive(); return SK().boites.filter(b => !b.saison || Sa); };
  const objets = (b, rar) => { const Sa = ILCA.saisonActive && ILCA.saisonActive(); return SK().liste.filter(s => s.rar === rar && (rar !== "s" || (Sa && s.saison === Sa.id)) && (!b.cats || b.cats.includes(s.cat))); };
  const tirerRar = b => { let u = Math.random() * 100; for (const k of ["s", "l", "e", "r", "c"]) { const p = b.tirage[k] || 0; if (u < p) return k; u -= p; } return "r"; };
  // la rareté suit exactement les pourcentages affichés ; dans cette rareté, plutôt un objet pas encore gagné
  function tirerSkin(b) {
    const K = SK(), owned = new Set(ST.skins.owned), L = objets(b, tirerRar(b)), neufs = L.filter(s => !owned.has(s.id)), P = neufs.length && Math.random() < K.neufDabord ? neufs : L;
    const x = P[Math.floor(Math.random() * P.length)], nouveau = !owned.has(x.id), rendu = nouveau ? 0 : K.cles.doublon[x.rar] || 1;
    if (nouveau) ST.skins.owned.push(x.id);
    ST.skins.cles = Math.max(0, ST.skins.cles - b.prix) + rendu; ST.sauverSkins();
    return { x, nouveau, rendu };
  }
  function equiperSkin(x) {
    if (x.cat === "gilet") { ST.profil.gilet = x.v; ST.sauver(); }
    else { ST.skins.equip[x.cat] = x.rar === "d" ? null : x.id; ST.sauverSkins(); }
    ILCA.rendu.setProfil(ST.visuelJoueur());
    if (ILCA.clubHouse$) ILCA.clubHouse$.envoyerVitrine();   // le club voit tout de suite le nouveau skin
  }
  Pt.equiperSkin = equiperSkin;
  const CLE = '<svg class="i cle" viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="8" r="4.5"/><path d="M11.3 11.3L20 20M16 16l2.5-2.5M18.5 18.5l2-2"/></svg>';
  const nomL = L => L[en() ? 1 : 0], nCles = n => n + " " + (en() ? (n > 1 ? "keys" : "key") : (n > 1 ? "clés" : "clé"));
  let bxCour = null, bxEnCours = false;
  // vitrine des boîtes : prix en clés et chances de chaque rareté
  function ouvrirBoite() {
    const K = SK(), G = K.cles, CR = ILCA.couleursRarete || {}; bxCour = null;
    $("m_boite").hidden = false; $("boiteScene").hidden = true; $("boiteRow").hidden = true; $("boiteShop").hidden = false; $("bBoiteQuitter").hidden = false;
    $("boiteTitre").textContent = T("Boîtes"); $("boiteCles").innerHTML = CLE + "<b>" + (ST.skins.cles || 0) + "</b>";
    $("boiteAide").textContent = en() ? `Finish a race: ${G.finie} keys. Win: +${G.victoire}. Podium: +${G.podium}. Quit midway: ${G.abandon}. Keys are only earned by sailing, nothing is for sale.`
      : `Manche finie : ${G.finie} clés. Victoire : +${G.victoire}. Podium : +${G.podium}. Abandon en route : ${G.abandon}. Les clés se gagnent en naviguant, rien ne s'achète.`;
    const el = $("boiteListe"); el.innerHTML = "";
    for (const b of boitesDispo()) {
      const c = document.createElement("div"); c.className = "bxC"; const ok = (ST.skins.cles || 0) >= b.prix;
      c.innerHTML = `<div class="caisse bx-${b.id}" style="--b1:${b.coul[0]};--b2:${b.coul[1]};--b3:${b.coul[2]}"><i></i><b></b><u></u></div><strong></strong><small></small><div class="chances"></div><button></button>`;
      c.querySelector("strong").textContent = nomL(b.nom);
      const n = ["c", "r", "e", "l", "s"].reduce((a, r) => a + (b.tirage[r] ? objets(b, r).length : 0), 0);
      c.querySelector("small").textContent = b.sous ? nomL(b.sous) : n + (en() ? " possible items" : " objets possibles");
      for (const r of ["c", "r", "e", "l", "s"]) if (b.tirage[r]) { const l = document.createElement("div"); l.style.setProperty("--rar", CR[r]); l.innerHTML = "<span></span><em></em>"; l.firstChild.textContent = nomRar(r); l.lastChild.textContent = b.tirage[r] + " %"; c.querySelector(".chances").appendChild(l); }
      const bt = c.querySelector("button"); bt.innerHTML = CLE + "<b>" + b.prix + "</b>"; bt.className = ok ? "go" : ""; bt.disabled = !ok;
      bt.setAttribute("aria-label", T("Ouvrir") + " " + nomL(b.nom) + ", " + nCles(b.prix)); if (!ok) bt.title = (en() ? "Missing " : "Il manque ") + nCles(b.prix - (ST.skins.cles || 0));
      bt.onclick = () => ouvrirCaisse(b); el.appendChild(c);
    }
  }
  // roulette façon caisse (Charles 21/12, « un peu comme CSGO ») : l'objet est tiré d'abord, puis la bande défile et ralentit dessus
  function caseRoulette(x, b) {
    const CR = ILCA.couleursRarete || {};
    const auHasard = () => { const L = objets(b, tirerRar(b)); return L[Math.floor(Math.random() * L.length)] || x; };
    const N = 44, GAGNE = 36, bande = $("roulBande"); bande.innerHTML = "";
    const items = []; for (let i = 0; i < N; i++) items.push(i === GAGNE ? x : auHasard());
    items.forEach((q, i) => { const d = document.createElement("div"); d.className = "rc"; d.style.setProperty("--rar", CR[q.rar] || "#888");
      const p = document.createElement("span"); imageSkin(p, q, 256); d.appendChild(p); const n = document.createElement("div"); n.textContent = nomSkin(q); d.appendChild(n); bande.appendChild(d); });
    const pas = 94, larg = $("boiteScene").clientWidth || 380, x0 = larg / 2 - 43 - pas * 2;
    const xT = larg / 2 - (GAGNE * pas + 43) + (Math.random() - 0.5) * 60, dur = 5200, t0 = performance.now();
    let derniere = -1;
    bande.style.transform = "translate(" + x0 + "px,-50%)"; $("roul").hidden = false;
    return new Promise(fin => {
      const pasA = now => {
        const u = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - u, 4), xx = x0 + (xT - x0) * e;
        bande.style.transform = "translate(" + xx.toFixed(1) + "px,-50%)";
        const c = Math.floor((larg / 2 - xx) / pas); if (c !== derniere) { derniere = c; if (ILCA.son && ILCA.son.tic) ILCA.son.tic(); if (navigator.vibrate && u > 0.6) try { navigator.vibrate(6); } catch (e2) {} }
        if (u < 1) requestAnimationFrame(pasA);
        else { bande.children[GAGNE].classList.add("gagne"); if (ILCA.son && ILCA.son.ding) ILCA.son.ding({ c: 0, r: 1, e: 2, l: 2, s: 2 }[x.rar] || 0); setTimeout(fin, 900); }
      };
      requestAnimationFrame(pasA);
    });
  }
  function ouvrirCaisse(b) {
    if (bxEnCours || !((ST.skins.cles || 0) >= b.prix)) return; bxEnCours = true; bxCour = b;
    if (ILCA.son && ILCA.son.demarrer && !ILCA.son.actif) try { ILCA.son.demarrer(); } catch (e) {}
    const bx = $("boite"); bx.className = "caisse bx-" + b.id; b.coul.forEach((c, i) => bx.style.setProperty("--b" + (i + 1), c)); bx.innerHTML = "<i></i><b></b><u></u>"; bx.hidden = false;
    $("boiteShop").hidden = true; $("boiteScene").hidden = false; $("boiteRow").hidden = false; $("bBoiteQuitter").hidden = true; $("boiteObj").hidden = true; $("roul").hidden = true;
    for (const i of ["bBoiteOuvrir", "bBoiteEquiper", "bBoiteFermer"]) $(i).hidden = true;
    const { x, nouveau, rendu } = tirerSkin(b), CR = ILCA.couleursRarete || {};   // tiré et enregistré tout de suite : fermer le jeu pendant l'animation ne perd rien
    $("boiteTitre").textContent = nomL(b.nom); $("boiteCles").innerHTML = CLE + "<b>" + (ST.skins.cles - rendu) + "</b>";
    if (objets(b, "c").concat(objets(b, "r"), objets(b, "e"), objets(b, "l")).some(q => q.cat === "tenue")) for (const q of SK().liste) if (q.cat === "tenue" && b.tirage[q.rar]) { imageSkin(document.createElement("i"), q, 256); }   // portraits prêts avant que la bande défile
    setTimeout(() => bx.classList.add("secoue"), 60);
    setTimeout(() => { bx.classList.remove("secoue"); bx.classList.add("ouvre");
      setTimeout(() => { bx.hidden = true; caseRoulette(x, b).then(() => {
        $("roul").hidden = true; bxEnCours = false;
        if (navigator.vibrate) try { navigator.vibrate(x.rar === "l" ? [60, 40, 120] : 40); } catch (e) {}
        const o = $("boiteObj"); o.hidden = false; o.style.setProperty("--rar", CR[x.rar] || "#888"); o.classList.toggle("rare", x.rar !== "c");
        imageSkin(o.querySelector(".pastille"), x, 512);
        $("boiteCat").textContent = nomCat(x.cat); $("boiteNom").textContent = nomSkin(x); $("boiteRar").textContent = nomRar(x.rar);
        $("boiteTxt").textContent = nouveau ? T("Nouveau dans ta collection") + " (" + ST.skins.owned.length + " / " + nbSkins() + ")" : T("Déjà dans ta collection") + " : +" + nCles(rendu);
        $("boiteCles").innerHTML = CLE + "<b>" + ST.skins.cles + "</b>";
        $("bBoiteEquiper").hidden = false; $("bBoiteEquiper").onclick = () => { equiperSkin(x); $("bBoiteEquiper").hidden = true; Pt.toast(T("Équipé") + " : " + nomSkin(x)); };
        const re = $("bBoiteOuvrir"); re.hidden = !(ST.skins.cles >= b.prix); re.innerHTML = T("Encore une") + " " + CLE + b.prix; re.onclick = () => ouvrirCaisse(b);
        $("bBoiteFermer").hidden = false; majBoutonBoite(); if (!$("m_profil").hidden) collection();
      }); }, 350);
    }, 620);
  }
  const nbSkins = () => SK().liste.filter(x => x.rar !== "d").length;
  $("bBoiteFermer").onclick = ouvrirBoite;   // retour aux boîtes
  $("bBoiteQuitter").onclick = () => { $("m_boite").hidden = true; majBoutonBoite(); };
  function majBoutonBoite() {
    const n = ST.skins.cles || 0, b = $("bResBoite"), dispo = SK() && boitesDispo().some(q => n >= q.prix);
    if (b) { b.hidden = false; b.innerHTML = T("Boîtes") + " " + CLE + n; b.classList.toggle("boiteDispo", !!dispo); }
    const ba = $("bAccBoites"); if (ba) ba.innerHTML = T("Boîtes") + " " + CLE + n;
    const bp = $("bColBoite"); if (bp) bp.innerHTML = T("Ouvrir une boîte") + " " + CLE + n;
  }
  $("bResBoite").onclick = ouvrirBoite; $("bAccBoites").onclick = ouvrirBoite;
  // collection dans le profil : pastilles par catégorie, celles qu'on a sont cliquables (équiper)
  function collection() {
    const K = SK(), el = $("collection"); if (!K || !el) return;
    const owned = new Set(ST.skins.owned), CR = ILCA.couleursRarete || {};
    $("colCompte").textContent = owned.size + " / " + nbSkins();
    el.innerHTML = "";
    const bp = document.createElement("button"); bp.id = "bColBoite"; bp.className = "go"; bp.onclick = ouvrirBoite; el.appendChild(bp);
    for (const c of K.cats) {
      const d = document.createElement("div"); d.className = "cat"; d.innerHTML = "<span></span><div class='sw'></div>"; d.firstChild.textContent = nomCat(c);
      const eq = c === "gilet" ? null : (ST.skins.equip[c] || K.liste.find(x => x.cat === c && x.rar === "d").id);
      for (const x of K.liste.filter(x => x.cat === c)) {
        const b = document.createElement("button"), a = x.rar === "d" || owned.has(x.id);
        if (a) imageSkin(b, x, 256); else b.style.background = "var(--line)"; b.style.setProperty("--rar", a ? CR[x.rar] : "transparent");
        b.title = a ? nomSkin(x) + " · " + nomRar(x.rar) : nomRar(x.rar); b.disabled = !a;
        b.classList.toggle("on", c === "gilet" ? String(ST.profil.gilet).toLowerCase() === x.v.toLowerCase() : eq === x.id);
        b.onclick = () => { equiperSkin(x); collection(); };
        d.lastChild.appendChild(b);
      }
      el.appendChild(d);
    }
    majBoutonBoite();
  }

  // ---------------- Classement Elo des copains (multi) ----------------
  // Les copains = les joueurs croisés en salon (gardés sur l'appareil). Notifications dans le jeu seulement (pas de push) :
  // à l'ouverture, un copain qui est passé devant toi depuis la dernière fois → message.
  Pt.urlHttp = chemin => { const a = (ILCA.reseau && ILCA.reseau.adresse()) || ILCA.serveurMulti || ""; return a ? a.replace(/^ws/, "http").replace(/\/+$/, "") + chemin : null; };
  Pt.copains = () => { try { return JSON.parse(localStorage.getItem("ilca-copains") || "[]"); } catch (e) { return []; } };
  Pt.ajouterCopains = noms => { const c = Pt.copains(), moi = (ST.profil.nom || "").toLowerCase(); for (const n of noms) if (n && n.toLowerCase() !== moi && !c.some(x => x.toLowerCase() === n.toLowerCase())) c.push(n); try { localStorage.setItem("ilca-copains", JSON.stringify(c.slice(-60))); } catch (e) {} };
  async function classementCopains(afficher) {
    const u = Pt.urlHttp("/classement?noms=" + encodeURIComponent([ST.profil.nom].concat(Pt.copains()).join(","))), el = $("profClassement");
    if (afficher && el) el.innerHTML = "<p class='small'>" + T("Chargement…") + "</p>";
    if (!u) { if (afficher && el) el.innerHTML = ""; return; }
    let r; try { r = await (await fetch(u, { signal: AbortSignal.timeout ? AbortSignal.timeout(6000) : undefined })).json(); } catch (e) { if (afficher && el) el.innerHTML = "<p class='small'>" + T("Serveur injoignable") + "</p>"; return; }
    const moi = (ST.profil.nom || "").toLowerCase(), L = (r.copains || []).sort((a, b) => b.elo - a.elo);
    // notification : qui est passé devant moi depuis la dernière fois
    let avant = {}; try { avant = JSON.parse(localStorage.getItem("ilca-copains-vu") || "{}"); } catch (e) {}
    const me = L.find(x => x.nom.toLowerCase() === moi);
    if (me) { for (const x of L) { const k = x.nom.toLowerCase(); if (k !== moi && x.elo > me.elo && avant[k] != null && avant[k] <= (avant[moi] != null ? avant[moi] : me.elo)) Pt.toast(x.nom + " " + T("est passé devant toi au classement") + " (" + x.elo + ")"); } }
    try { localStorage.setItem("ilca-copains-vu", JSON.stringify(Object.fromEntries(L.map(x => [x.nom.toLowerCase(), x.elo])))); } catch (e) {}
    if (afficher && $("profClubs")) {
      const C2 = r.clubs || [], mc = (ST.profil.club || "").toLowerCase(), ec = $("profClubs");
      ec.innerHTML = C2.length ? "<table class='tl'><tr><th>#</th><th>" + T("Club") + "</th><th>Elo</th><th>" + T("Membres") + "</th><th>" + T("Victoires") + "</th></tr>" + C2.map((x, i) => `<tr class="${x.club.toLowerCase() === mc ? "moi" : ""}"><td>${i + 1}</td><td></td><td>${x.elo}</td><td>${x.membres}</td><td>${x.v}</td></tr>`).join("") + "</table>"
        : "<p class='small'>" + T("Indique ton club dans le profil : il entre au classement après une course en multijoueur.") + "</p>";
      ec.querySelectorAll("tr").forEach((tr, i) => { if (i) tr.children[1].textContent = C2[i - 1].club; });
    }
    if (!afficher || !el) return;
    el.innerHTML = L.length ? "<table class='tl'><tr><th>#</th><th>" + T("Nom") + "</th><th>Elo</th><th>" + T("Courses") + "</th><th>" + T("Victoires") + "</th></tr>" + L.map((x, i) => `<tr class="${x.nom.toLowerCase() === moi ? "moi" : ""}"><td>${i + 1}</td><td></td><td>${x.elo}</td><td>${x.n}</td><td>${x.v}</td></tr>`).join("") + "</table>"
      : "<p class='small'>" + T("Fais une course en multijoueur pour entrer au classement.") + "</p>";
    el.querySelectorAll("tr").forEach((tr, i) => { if (i) tr.children[1].textContent = L[i - 1].nom; });   // pseudos : texte brut
  }
  Pt.classementCopains = classementCopains;
  setTimeout(() => { if (Pt.copains().length) classementCopains(false); }, 4000);   // notifications au lancement

  // ---------------- Compte (facultatif) : pseudo + code secret, profil gardé sur le serveur ----------------
  // Au premier lancement : « Nouveau joueur » (juste un pseudo) ou « J'ai déjà un compte » (pseudo + code).
  const urlCompte = () => ILCA.serveurMulti ? ILCA.serveurMulti.replace(/^ws/, "http") + "/compte" : null;
  async function appelCompte(q) {
    const u = urlCompte(); if (!u) throw new Error(T("Serveur injoignable"));
    const r = await fetch(u, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(q), signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(TR(j.erreur || "Erreur"));
    return j;
  }
  const profilServeur = p => ({ numero: p.numero, nation: p.nation, gilet: p.gilet, poids: p.poids, serie: p.serie });
  function syncCompte() {   // après un changement de profil : on l'envoie au serveur (sans bloquer)
    const p = ST.profil; if (!p.compte || !urlCompte()) return;
    appelCompte({ a: "maj", ancien: p.compte.nom, code: p.compte.code, nom: p.nom, profil: profilServeur(p) }).then(r => { p.compte.nom = r.nom; ST.sauver(); }).catch(e => Pt.toast(e.message));
  }
  function premierLancement() {
    const p = ST.profil;
    if (p.pseudoChoisi || p.nom !== "Moi" || new URLSearchParams(location.search).get("salon")) return false;
    let mode = "nouveau";
    const vue = v => { $("bvChoix").hidden = v !== "choix"; $("bvForm").hidden = v !== "form"; $("bvFin").hidden = v !== "fin"; };
    vue("choix"); montrer("m_bienv");
    const form = m => { mode = m; $("bvMsg").textContent = ""; $("bvNom").value = ""; $("bvCode").value = ""; $("bvCode").hidden = false; $("bvNom").placeholder = T("Ton pseudo"); $("bvCode").placeholder = T(m === "compte" ? "Ton code à 4 chiffres" : "Choisis un code à 4 chiffres (facultatif)"); vue("form"); setTimeout(() => $("bvNom").focus(), 50); };
    $("bvNouveau").onclick = () => form("nouveau");
    $("bvCompte").onclick = () => form("compte");
    $("bvRetour").onclick = () => vue("choix");
    const fini = () => { accueil(); };
    $("bvFinOk").onclick = fini;
    $("bvOk").onclick = async () => {
      const nom = $("bvNom").value.trim().slice(0, 16), code = $("bvCode").value.trim();
      if (nom.length < 2) { $("bvMsg").textContent = T("Choisis ton pseudo."); $("bvNom").focus(); return; }
      $("bvOk").disabled = true; $("bvMsg").textContent = "";
      try {
        if (mode === "compte") {
          if (!/^\d{4}$/.test(code)) { $("bvMsg").textContent = T("Le code a 4 chiffres."); return; }
          if (nom.toLowerCase() === "admin") { ILCA.idees.admin(code); return; }   // compte admin : écran d'administration (js/idees.js)
          const r = await appelCompte({ a: "ouvrir", nom, code });
          Object.assign(p, r.profil || {}, { nom: r.nom, pseudoChoisi: true, compte: { nom: r.nom, code } }); ST.sauver(); vitrine(); fini();
        } else {
          if (code && !/^\d{4}$/.test(code)) { $("bvMsg").textContent = T("Le code a 4 chiffres."); return; }
          p.nom = nom; p.pseudoChoisi = true; ST.sauver();
          // code choisi : compte créé sur le serveur s'il répond ; sans code (ou serveur absent) on joue en invité, rien ne bloque
          let r = null; if (code) try { r = await appelCompte({ a: "creer", nom, code, profil: profilServeur(p) }); } catch (e) {
            if (/pris/.test(e.message)) { p.pseudoChoisi = false; p.nom = "Moi"; ST.sauver(); $("bvMsg").textContent = e.message; return; }
          }
          if (r) { p.compte = { nom: r.nom, code }; ST.sauver(); Pt.toast(T("Compte créé")); }
          fini();
        }
      } catch (e) { $("bvMsg").textContent = e.message; }
      finally { $("bvOk").disabled = false; }
    };
    [$("bvNom"), $("bvCode")].forEach(i => i.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Enter") $("bvOk").click(); }));
    return true;
  }

  // ---------------- Profil ----------------
  function profil() {
    const p = ST.profil;
    $("f_club").value = p.club || "";
    $("f_nom").value = p.nom; $("f_numero").value = p.numero; $("f_serie").value = p.serie;
    const sel = $("f_nation"); sel.innerHTML = "";
    Object.keys(ST.NATIONS).forEach(k => { const o = document.createElement("option"); o.value = o.textContent = k; sel.appendChild(o); });
    sel.value = p.nation;
    const pal = $("f_gilet"); pal.innerHTML = "";
    ST.GILETS.forEach(c => { const b = document.createElement("button"); b.style.background = c; b.classList.toggle("on", c === p.gilet); b.onclick = () => { p.gilet = c; pal.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); }; pal.appendChild(b); });
    $("profCompte").innerHTML = p.compte ? T("Ton code") + " : <b class='code'>" + p.compte.code + "</b> · " + T("avec ton pseudo, il te permet de retrouver ton profil sur un autre appareil.")
      : T("Profil invité : il reste sur cet appareil.") + " " + T("Choisis un code à 4 chiffres pour le retrouver sur un autre appareil.") + `<span class="row"><input id="profCode" inputmode="numeric" maxlength="4" pattern="[0-9]*" placeholder="1234" style="width:90px"> <button id="bProfCompte">${T("Créer mon compte")}</button></span>`;
    if (!p.compte) {
      $("profCode").addEventListener("keydown", e => e.stopPropagation());
      $("bProfCompte").onclick = async () => {
        const code = $("profCode").value.trim();
        if (!/^\d{4}$/.test(code)) { Pt.toast(T("Le code a 4 chiffres.")); return; }
        try { const r = await appelCompte({ a: "creer", nom: p.nom, code, profil: profilServeur(p) }); p.compte = { nom: r.nom, code }; ST.sauver(); Pt.toast(T("Compte créé")); profil(); }
        catch (e) { Pt.toast(e.message); }
      };
    }
    const h = ST.historique.slice(0, 12);
    classementCopains(true); collection();
    $("histo").innerHTML = h.length ? "<table class='tl'>" + h.map(r => `<tr><td>${new Date(r.d).toLocaleDateString()}</td><td>${T(TITRES[r.mode] || r.mode)}</td><td>${(ILCA.lieux[r.lieu] || {}).nom || r.lieu}</td><td>${r.code || (r.place + " / " + r.n)}</td></tr>`).join("") + "</table>" : "<p class='small'>" + T("Aucune course pour l'instant.") + "</p>";
    montrer("m_profil");
  }
  $("bProfilOk").onclick = () => {
    const p = ST.profil;
    p.nom = $("f_nom").value.trim().slice(0, 16) || "Moi"; if (p.nom !== "Moi") p.pseudoChoisi = true;
    p.numero = ($("f_numero").value.replace(/\D/g, "") || "206").slice(0, 6);
    p.nation = $("f_nation").value; p.serie = $("f_serie").value;
    p.club = $("f_club").value.replace(/[<>]/g, "").trim().slice(0, 24);
    ST.sauver(); ILCA.rendu.setProfil(ST.visuelJoueur()); syncCompte(); if (ILCA.clubHouse$) ILCA.clubHouse$.envoyerVitrine();
    if (menuPrec === "m_pause") montrer("m_pause"); else accueil();
  };

  // ---------------- Options ----------------
  function options() {
    const o = ST.options;
    $("o_regl").value = o.regl; $("o_mode").value = o.mode; $("o_son").checked = o.son; $("o_vib").checked = o.vibrations;
    $("o_classt").checked = o.classementVisible; $("o_calib").checked = o.calib; $("o_sansHud").checked = !!o.sansHud; $("o_vhf").checked = o.vhf !== false; $("o_comment").checked = o.commentateur !== false; $("o_langue").value = ST.profil.langue;
    seg("o_theme", o.theme || "auto", v => { o.theme = v; appliquerTheme(); ST.sauver(); });
    dessinePolaire();
    montrer("m_options");
  }
  function majModes() {
    document.body.classList.toggle("expert", ST.options.mode === "expert");
    document.body.classList.toggle("calib", !!ST.options.calib);
    document.body.classList.toggle("manuel", ST.options.regl === "manuel");
    document.body.classList.toggle("sansHud", !!ST.options.sansHud);   // compas et penons seulement (Charles)
  }
  $("bOptionsOk").onclick = () => {
    const o = ST.options;
    o.regl = $("o_regl").value; o.mode = $("o_mode").value; o.mer = "fft"; o.son = $("o_son").checked; o.vibrations = $("o_vib").checked;
    o.classementVisible = $("o_classt").checked; o.calib = $("o_calib").checked; o.sansHud = $("o_sansHud").checked; o.vhf = $("o_vhf").checked; o.commentateur = $("o_comment").checked; o.commentateurVoix = o.commentateur;
    const lg = $("o_langue").value, chg = lg !== ST.profil.langue; ST.profil.langue = lg;
    ST.sauver(); majModes(); Pt.majSon(); if (chg) appliquerLangue();
    const J = Pt.J; if (J) $("classt").hidden = !(J.flotte.length > 1 && o.classementVisible);
    if (menuPrec === "m_pause") montrer("m_pause"); else accueil();
  };
  function dessinePolaire() {
    const c = $("polar"), x = c.getContext("2d"), W = c.width, H = c.height, serie = ST.profil.serie, D2R = Math.PI / 180;
    x.clearRect(0, 0, W, H);
    const cx0 = 36, cy0 = H / 2, sc = (W - 56) / 10;
    const U = ILCA.themeUI || {};
    x.strokeStyle = U.trait || "rgba(255,255,255,.18)"; x.lineWidth = 2; x.fillStyle = U.texte2 || "rgba(255,255,255,.6)"; x.font = "17px system-ui";
    for (let v = 2; v <= 10; v += 2) { x.beginPath(); x.arc(cx0, cy0, v * sc, -Math.PI / 2, Math.PI / 2); x.stroke(); x.fillText(v, cx0 + 4, cy0 - v * sc + 17); }
    for (let a = 0; a <= 180; a += 30) { const r = a * D2R; x.beginPath(); x.moveTo(cx0, cy0); x.lineTo(cx0 + Math.sin(r) * 10 * sc, cy0 - Math.cos(r) * 10 * sc); x.stroke(); }
    [[8, U.texte2 || "#999"], [12, U.accent || "#E4570B"], [20, U.texte || "#fff"]].forEach(([tws, col]) => {
      x.strokeStyle = col; x.lineWidth = 3; x.beginPath();
      for (let a = 0; a <= 180; a += 2) { const v = S.polaire(serie, a, tws), r = a * D2R; const X = cx0 + Math.sin(r) * v * sc, Y = cy0 - Math.cos(r) * v * sc; a ? x.lineTo(X, Y) : x.moveTo(X, Y); }
      x.stroke(); x.fillStyle = col; x.fillText(tws + " " + T("nds"), W - 70, 30 + tws * 4);
    });
    x.fillStyle = U.texte || "#fff"; x.fillText(serie, cx0 + 6, 20);
  }

  // ---------------- Résultats ----------------
  function ligneBateau(j, id) { const e = j.parId[id]; return `${e.nation} ${e.numero}`; }
  // records en ligne du contre-la-montre (tous les joueurs) : envoi du temps puis les 10 meilleurs
  async function recordsEnLigne(j) {
    const P = j.moi.P, u = Pt.urlHttp("/classement"); if (!u || !j.cle) return;
    let r;
    try {
      r = P.statut === "arrive" && !P.dsq
        ? await (await fetch(u, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cle: j.cle, nom: ST.profil.nom, t: P.arriveeT }), signal: AbortSignal.timeout ? AbortSignal.timeout(6000) : undefined })).json()
        : await (await fetch(u + "?cle=" + encodeURIComponent(j.cle))).json();
    } catch (e) { return; }
    const el = $("resEnLigne"); if (!el || !r || !r.records) return;
    const moi = (ST.profil.nom || "").toLowerCase();
    el.innerHTML = "<h2>" + T("Records en ligne") + "</h2>" + (r.rang ? "<p class='small'>" + (r.rang === 1 ? T("Record du parcours !") : T("Tu es") + " " + r.rang + (r.rang === 1 ? T("er") : T("e")) + " " + T("sur ce parcours")) + "</p>" : "") +
      "<table class='tl'>" + r.records.map((x, i) => `<tr class="${x.nom.toLowerCase() === moi ? "moi" : ""}"><td>${i + 1}</td><td></td><td>${Pt.fmtT1(x.t)}</td></tr>`).join("") + "</table>";
    el.querySelectorAll("tr").forEach((tr, i) => tr.children[1].textContent = r.records[i].nom);
  }
  Pt.recordsEnLigne = recordsEnLigne;
  function resultats(j) {
    const C = j.C, pts = j.resultat || {}, P = j.moi.P, r = pts.moi;
    let h = "";
    if (j.zodRes) {   // course de zod : temps de chacun, ou nombre de passages pour ceux qui ne sont pas arrivés
      const R = j.zodRes, N = ILCA.reseau, moiL = R.find(x => x.id === (N && N.id));
      $("resTitre").textContent = T("Course de zod");
      if (moiL) h += `<p><b>${moiL.pts.place === 1 && R.length > 1 ? T("Tu gagnes la course de zod !") : T("Tu finis") + " " + moiL.pts.place + (moiL.pts.place === 1 ? T("er") : T("e")) + " / " + R.length}</b></p>`;
      h += `<table class="tl"><tr><th>#</th><th>${T("Nom")}</th><th>${T("Temps")}</th><th>${T("Passages")}</th></tr>` +
        R.map(x => `<tr class="${moiL && x.id === moiL.id ? "moi" : ""}"><td>${x.pts.place}</td><td>${Pt.esc ? Pt.esc(x.nom) : String(x.nom).replace(/[<>&]/g, "")}</td><td>${x.arriveeT != null ? Pt.fmtT1(x.arriveeT) : "DNF"}</td><td>${x.n} / ${j.zodTotal}</td></tr>`).join("") + "</table>";
    } else if (j.surv) {   // Survie : ordre inverse des dessalages, vent et temps tenus
      const R = j.survRes || [], m = R.find(x => x.id === "moi"), nom = id => { const e = id === "moi" ? j.moi : j.parId[id]; return e ? e.nom : id; };
      $("resTitre").textContent = T("Survie");
      if (m) h += `<p><b>${m.place === 1 && R.length > 1 ? T("Tu gagnes la Survie !") : T("Tu finis") + " " + m.place + (m.place === 1 ? T("er") : T("e")) + " / " + R.length}</b>${m.force != null ? " · " + T("tenu jusqu'à") + " " + m.force + " " + T("nds") + (m.t != null ? " (" + Pt.fmtT1(m.t) + ")" : "") : ""}</p>`;
      h += `<table class="tl"><tr><th>#</th><th>${T("Voile")}</th><th>${T("Nom")}</th><th>${T("Vent")}</th><th>${T("Temps")}</th><th></th></tr>` +
        R.map(x => `<tr class="${x.id === "moi" ? "moi" : ""}"><td>${x.place}</td><td>${j.parId[x.id] ? ligneBateau(j, x.id) : ""}</td><td>${nom(x.id)}</td><td>${x.force != null ? x.force + " " + T("nds") : ""}</td><td>${x.t != null ? Pt.fmtT1(x.t) : ""}</td><td>${x.gagne ? "" : T(x.pourquoi === "zone" ? "Hors zone" : x.pourquoi === "chavire" ? "Dessalé" : x.pourquoi || "")}</td></tr>`).join("") + "</table>";
    } else if (j.mode === "chrono") {
      $("resTitre").textContent = T("Contre-la-montre");
      if (P.statut === "arrive" && !P.dsq) {
        h += `<p><b>${T("Temps")} : ${Pt.fmtT1(P.arriveeT)}</b> · ${j.nouveauRecord ? T("Nouveau record sur ce parcours !") : T("Record") + " : " + Pt.fmtT1(j.ancienRecord) + " (+" + (P.arriveeT - j.ancienRecord).toFixed(1) + " s)"}</p>`;
      } else h += `<p><b>${r.code || P.statut}</b></p>`;
      h += `<div id="resEnLigne"></div>`;
      h += `<p class="small">${C.o.type === "trapeze" ? T("Trapèze") : C.o.type === "slalom" ? T("Slalom") : T("Banane")} ${C.o.tours} ${T("tour(s)")}, ${C.longueurReelle} m ${T("au vent")}. ${T("Le fantôme rejoue ton meilleur temps.")}</p>`;
      let prev = 0;
      h += `<table class="tl"><tr><th>${T("Passage")}</th><th>${T("Bord")}</th><th>${T("Cumul")}</th></tr>` + P.tours.filter(x => x.nom !== "Départ").map(x => { const s = `<tr><td>${TR(x.nom)}</td><td>${Pt.fmtT1(x.t - prev)}</td><td>${Pt.fmtT1(x.t)}</td></tr>`; prev = x.t; return s; }).join("") + "</table>";
    } else {
      $("resTitre").textContent = T(j.mode === "champ" ? "Manche" : "Résultats") + (j.mode === "champ" ? " " + ST.champ.manches.length + " / " + ST.champ.nb : "");
      const premier = Math.min(...C.flotte.filter(q => q.statut === "arrive" && !q.dsq).map(q => q.arriveeT));
      const rows = ILCA.course.classement(C).filter(q => !((j.spectateur || j.jury) && q.id === "moi")).map(q => ({ q, r: pts[q.id] })).sort((a, b) => a.r.pts - b.r.pts || (a.q.arriveeT || 1e9) - (b.q.arriveeT || 1e9));
      // régate en plusieurs manches sur l'eau : classement général d'abord, puis la dernière manche
      if (j.general && j.serieM && j.serieM.length > 1) {
        const G = j.general, nm = j.serieM.length, ret = nm >= 4 ? 1 : 0, gm = G.find(l => l.id === "moi");
        $("resTitre").textContent = T("Classement général") + " · " + nm + " " + T("Manches").toLowerCase();
        if (gm) h += `<p><b>${T("Tu finis") + " " + gm.rang + (gm.rang === 1 ? T("er") : T("e")) + " / " + G.length}</b> · ${gm.net} ${T("Points").toLowerCase()}</p>`;
        h += `<table class="tl"><tr><th>#</th><th>${T("Voile")}</th><th>${T("Nom")}</th>${j.serieM.map((_, i) => `<th>M${i + 1}</th>`).join("")}<th>${T("Net")}</th></tr>` +
          G.map(l => {
            const q = C.flotte.find(x => x.id === l.id) || { nom: l.id }, pire = ret ? Math.max(...l.p) : null; let barre = !!ret;
            return `<tr class="${l.id === "moi" ? "moi" : ""}"><td>${l.rang}</td><td>${ligneBateau(j, l.id)}</td><td>${q.nom}</td>` +
              l.p.map((v, i) => { const t = (l.codes[i] || v); if (barre && v === pire) { barre = false; return `<td>(${t})</td>`; } return `<td>${t}</td>`; }).join("") + `<td><b>${l.net}</b></td></tr>`;
          }).join("") + "</table>";
        h += `<h2>${T("Manche")} ${nm}</h2>`;
      }
      if (j.equipes) {   // team race : total de chaque équipe, la plus petite somme gagne
        const sc = ILCA.course.scoreEquipes(C, pts, j.equipeDe), CE = ILCA.couleursEquipes, en = ST.profil.langue === "en";
        const nomE = k => en ? CE[k].nomEn : CE[k].nom, me = j.moi.equipe || "A";
        h += `<p><b>${sc.gagnant ? (sc.gagnant === me ? T("Ton équipe gagne !") : T("Ton équipe perd.")) : T("Égalité")}</b></p><div class="eqRes">` +
          ["A", "B"].map(k => `<div class="${sc.gagnant === k ? "gagne" : ""}" style="background:${CE[k].ui}"><b>${sc[k].total}</b>${nomE(k)} · ${sc[k].places.join(" + ")}</div>`).join("") + "</div>";
      }
      if (!j.spectateur) h += `<p><b>${r.place ? T("Tu finis") + " " + r.place + (r.place === 1 ? T("er") : T("e")) + " / " + C.flotte.length : T("Tu es classé") + " " + r.code}</b>${C.pavO ? " · " + T("pavillon O") : ""}${j.eloMoi ? " · Elo " + j.eloMoi.avant + " → " + j.eloMoi.apres + " (" + (j.eloMoi.apres >= j.eloMoi.avant ? "+" : "") + (j.eloMoi.apres - j.eloMoi.avant) + ")" : ""}</p>`;
      h += `<table class="tl"><tr><th>#</th><th>${T("Voile")}</th><th>${T("Nom")}</th><th>${T("Temps")}</th><th>${T("Écart")}</th><th>${T("Points")}</th></tr>` +
        rows.map(({ q, r }) => `<tr class="${q.id === "moi" ? "moi" : ""}"><td>${r.place || ""}</td><td>${ligneBateau(j, q.id)}</td><td>${q.nom}</td><td>${q.statut === "arrive" ? Pt.fmtT1(q.arriveeT) : ""}</td><td>${q.statut === "arrive" && !q.dsq && isFinite(premier) ? "+" + (q.arriveeT - premier).toFixed(0) + " s" : ""}</td><td>${r.pts}${r.code ? " " + r.code : ""}</td></tr>`).join("") + "</table>";
    }
    if (j.juryTxt.length) h += `<h2>${T("Jury")}</h2>` + j.juryTxt.join("");
    else if (j.flotte.length > 1) h += `<p class="small">${T("Pas de réclamation.")}</p>`;
    if (j.cles) h = `<p class="clesGagnees">${CLE}<b>+${nCles(j.cles)}</b></p>` + h;
    $("resCorps").innerHTML = h;
    if (j.mode === "chrono") recordsEnLigne(j);
    majBoutonBoite();
    const champFini = j.mode === "champ" && ST.champ && ST.champ.manches.length >= ST.champ.nb;
    const Nr = ILCA.reseau, chef = j.multi && Nr.salon && Nr.salon.prive && Nr.salon.createur === Nr.id;
    $("bResSuite").textContent = T(j.mode === "champ" ? (champFini ? "Classement final" : "Classement et manche suivante") : j.multi && !chef ? "Retour au salon" : "Relancer");
    $("bResLibre").hidden = !!j.multi;
    // replay (caméra drone, clips à partager) dès qu'il y a de quoi revoir
    $("bResReplay").hidden = !(j.rec && j.rec.images.length > 10);
    if (ILCA.clip) ILCA.clip.majResultats(j);
    montrer("m_res");
  }
  $("bResSuite").onclick = () => {
    const J = Pt.J;
    if (J && J.multi) { const N = ILCA.reseau; if (N.salon && N.salon.prive && N.salon.createur === N.id) N.envoyer({ t: "relancer" }); else salon(N.salon); return; }
    if (J && J.mode === "champ") champ(); else lancer(cfgCourant);
  };
  $("bResReplay").onclick = () => { MENUS.forEach(m => $(m).hidden = true); if (!ILCA.replay.ouvrir(Pt.J)) montrer("m_res"); };
  $("bResLibre").onclick = jouer;
  $("bResMenu").onclick = quitter;
  function apresReplay() { montrer("m_res"); }

  // ---------------- Championnat ----------------
  function nouveauChamp(nb) {
    const Q = ILCA.iaParams, n = clamp(C.flotte, 1, 19), niv = Q.niveaux[C.niveau] != null ? Q.niveaux[C.niveau] : 0.5;
    const noms = Q.noms.slice().sort(() => Math.random() - 0.5), adv = [];
    for (let i = 0; i < n; i++) adv.push({ id: "b" + (i + 1), nom: noms[i % noms.length], numero: String(100 + Math.floor(Math.random() * 219800)), nation: Q.nations[Math.floor(Math.random() * Q.nations.length)], gilet: Q.gilets[i % Q.gilets.length], niveau: Math.max(0, Math.min(1, niv + (Math.random() - 0.5) * 2 * Q.dispersion)) });
    ST.champ = { nb, niveau: C.niveau, adversaires: adv, manches: [], d: Date.now() };
    // Tour des spots (Charles série 13) : chaque manche sur un spot différent, même flotte, classement général
    if (C.champType === "tour") { const sp = Object.keys(ILCA.lieux).filter(k => k !== "eau-libre").sort(() => Math.random() - 0.5); ST.champ.tour = Array.from({ length: nb }, (_, i) => sp[i % sp.length]); }
    ST.sauverChamp();
  }
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  function classementChamp() {
    const ch = ST.champ, n = ch.manches.length, retraits = n >= 8 ? 2 : n >= 4 ? 1 : 0;
    const ids = ["moi"].concat(ch.adversaires.map(a => a.id));
    const lignes = ids.map(id => {
      const sc = ch.manches.map(m => m.pts[id] || { pts: ids.length + 1, code: "DNC" });
      const tri = sc.map((s, i) => ({ p: s.pts, i })).sort((a, b) => b.p - a.p).slice(0, retraits).map(x => x.i);
      const total = sc.reduce((s, x) => s + x.pts, 0), net = total - tri.reduce((s, i) => s + sc[i].pts, 0);
      return { id, sc, tri, total, net };
    });
    lignes.sort((a, b) => a.net - b.net || a.total - b.total);
    return { lignes, retraits };
  }
  function champ() {
    const ch = ST.champ;
    if (!ch) { prep("champ"); return; }
    const { lignes, retraits } = classementChamp(), n = ch.manches.length;
    const nom = id => id === "moi" ? { nom: ST.profil.nom, voile: ST.profil.nation + " " + ST.profil.numero } : (a => ({ nom: a.nom, voile: a.nation + " " + a.numero }))(ch.adversaires.find(a => a.id === id));
    let h = `<p>${n} / ${ch.nb} ${T("manches courues")} · ${T("retrait")} : ${retraits}</p>`;
    if (ch.tour) h = `<p><b>${T("Tour des spots")}</b> : ${ch.tour.map((k, i) => (i === n ? "<b>" : "") + (i + 1) + ". " + ((ILCA.lieux[k] || {}).nom || k).split(" (")[0] + (i === n ? "</b>" : "")).join(" · ")}</p>` + h;
    h += `<table class="tl"><tr><th>#</th><th>${T("Voile")}</th><th>${T("Nom")}</th>${ch.manches.map((m, i) => `<th>M${i + 1}</th>`).join("")}<th>${T("Total")}</th><th>${T("Net")}</th></tr>` +
      lignes.map((l, k) => { const o = nom(l.id); return `<tr class="${l.id === "moi" ? "moi" : ""}"><td>${k + 1}</td><td>${o.voile}</td><td>${o.nom}</td>${l.sc.map((s, i) => `<td>${l.tri.includes(i) ? "(" : ""}${s.pts}${s.code ? " " + s.code : ""}${l.tri.includes(i) ? ")" : ""}</td>`).join("")}<td>${l.total}</td><td><b>${l.net}</b></td></tr>`; }).join("") + "</table>";
    if (n >= ch.nb) h = `<p><b>${T("Championnat terminé")} : ${T("tu finis")} ${lignes.findIndex(l => l.id === "moi") + 1} / ${lignes.length}</b></p>` + h;
    $("champCorps").innerHTML = h;
    $("bChampManche").hidden = n >= ch.nb;
    montrer("m_champ");
  }
  $("bChampManche").onclick = () => { const ch = ST.champ; if (ch && ch.tour && ch.tour[ch.manches.length]) { C.lieu = ch.tour[ch.manches.length]; C.journee = null; ST.sauver(); } prep(ch && ch.tour && C.format === "tour" ? "regate" : "champ"); };
  $("bChampNouveau").onclick = () => { ST.champ = null; ST.sauverChamp(); prep(C.format === "tour" ? "regate" : "champ"); };
  $("bChampRetour").onclick = () => accueil();

  // ---------------- Démarrage ----------------
  appliquerTheme();
  majModes();
  appliquerLangue();
  // fond animé derrière l'accueil : le lieu choisi, le bateau qui danse sur l'eau, la caméra qui tourne lentement
  vitrine();
  premierLancement() || accueil();
  // installation hors ligne (une fois en ligne ; refusé sans bruit dans l'aperçu)
  // copie hors ligne : enregistrée quelques secondes après l'ouverture, pour ne pas ralentir le premier chargement
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    const enr = () => setTimeout(() => navigator.serviceWorker.register("sw.js").catch(() => {}), 6000);
    if (document.readyState === "complete") enr(); else addEventListener("load", enr);
  }

  // ---------------- Multijoueur : connexion, salle d'attente, départ ----------------
  async function multi(apres) {
    const N = ILCA.reseau;
    $("chargLieu").textContent = T("Multijoueur"); $("chargVent").textContent = T("Connexion au serveur…");
    $("charg").hidden = false; MENUS.forEach(m => $(m).hidden = true);
    try { await N.connecter(ST.profil); apres(); }   // l'écran de chargement reste jusqu'à la réponse du serveur (salon ou erreur)
    catch (e) { $("charg").hidden = true; accueil(); Pt.toast(T("Serveur injoignable") + " : " + TR(e.message)); }
  }
  const lienSalon = code => location.origin + location.pathname + "?salon=" + code;
  const lienSpect = code => location.origin + location.pathname + "?regarder=" + code;   // spectateurs : regardent en direct, sans bateau
  async function partagerLien(url, txt) {
    try { if (navigator.share) { await navigator.share({ title: "Régate ILCA", text: txt, url }); return; } } catch (e) { if (e && e.name === "AbortError") return; }
    try { await navigator.clipboard.writeText(url); Pt.toast(T("Lien copié")); } catch (e) { Pt.toast(url); }
  }
  Pt.inviterSpect = () => { const N = ILCA.reseau; if (N && N.salon) partagerLien(lienSpect(N.salon.code), T("Regarde ma régate en direct")); };
  function salon(m) {
    const N = ILCA.reseau; if (!m) { accueil(); return; }
    const chef = m.createur === N.id, enCourse = m.phase === "course";
    $("salonTitre").textContent = m.prive ? T("Salon") + " " + m.code : T("Course rapide");
    let info = m.prive ? T("Code à donner à tes amis") + " : <b class='code'>" + m.code + "</b>" : "";
    if (!m.prive && m.compte != null) info = T("Départ dans") + " " + m.compte + " s · " + T("complétée par des bots");
    const moiSpect = !m.joueurs.some(p => p.id === N.id);
    if (moiSpect) info = T("Tu regardes en spectateur : la course s'affiche au départ.");
    else if (enCourse) info += (info ? "<br>" : "") + T("Course en cours : tu pars à la prochaine.");
    if (m.spect) info += "<br>" + m.spect + " " + T("spectateur" + (m.spect > 1 ? "s" : ""));
    else if (m.prive && !chef) info += "<br>" + T("Le créateur du salon lance la course.");
    $("salonInfo").innerHTML = info;
    const L = ILCA.lieux[m.cfg.lieu];
    $("salonAide").textContent = (L ? nomLieu(L) : "") + " · " + (m.cfg.vent === "impose" ? m.cfg.force + " " + T("nds") : T("vent du lieu")) + (m.prive && !m.cfg.equipes ? " · " + m.cfg.bots + " " + T("bots") : "") + (m.prive && m.cfg.equipes ? " · " + T("Team race " + m.cfg.equipes + " contre " + m.cfg.equipes) : "") + (m.cfg.jeu ? " · " + T({ elim: "Élimination", survie: "Survie", libre: "Balade libre", chat: "Chat et souris" }[m.cfg.jeu] || "") : "") + (m.prive && m.cfg.manchesEau > 1 ? " · " + m.cfg.manchesEau + " " + T("Manches").toLowerCase() : "") + (m.prive ? " · " + lienSalon(m.code) : "");
    // invitation : QR code + partage (feuille de partage de l'iPhone, sinon copie du lien)
    $("salonInvite").hidden = !m.prive || enCourse || moiSpect;
    $("bInviterSpect").onclick = () => partagerLien(lienSpect(m.code), T("Regarde ma régate en direct"));
    if (m.prive && !window.qrcode) ILCA.chargerScript("js/qrcode.js").then(ok => { if (ok && window.qrcode && !$("m_salon").hidden) salon(ILCA.reseau.salon || m); });
    else if (m.prive && $("salonQR").dataset.code !== m.code) {
      try { const q = qrcode(0, "M"); q.addData(lienSalon(m.code)); q.make(); $("salonQR").src = q.createDataURL(4, 0); $("salonQR").dataset.code = m.code; } catch (e) { console.error(e); }
    }
    $("bInviter").onclick = async () => {
      const url = lienSalon(m.code), txt = T("Viens régater avec moi") + " (" + T("Salon") + " " + m.code + ")";
      try { if (navigator.share) { await navigator.share({ title: "Régate ILCA", text: txt, url }); return; } } catch (e) { if (e && e.name === "AbortError") return; }
      try { await navigator.clipboard.writeText(url); Pt.toast(T("Lien copié")); } catch (e) { Pt.toast(url); }
    };
    const ul = $("salonListe"); ul.innerHTML = "";
    for (const p of m.joueurs) {
      const d = document.createElement("div"); d.className = "pl";
      d.innerHTML = `<span class="pt ${p.connecte ? "on" : ""}"></span><span class="n"><b></b> <small></small></span>`;
      d.querySelector("b").textContent = p.pseudo + (p.id === N.id ? " (" + T("toi") + ")" : "") + (p.id === m.createur && m.prive ? " · " + T("créateur") : "");
      d.querySelector("small").textContent = p.nation + " " + p.numero + " · Elo " + (p.elo != null ? p.elo : T("nouveau"));   // Elo : dans le salon seulement (Charles)
      if (m.prive && m.cfg.equipes) {   // team race : choix de l'équipe (auto, bleus, rouges)
        const CE = ILCA.couleursEquipes, en = ST.profil.langue === "en", eb = document.createElement("button");
        eb.textContent = p.equipe ? (en ? CE[p.equipe].nomEn : CE[p.equipe].nom) : T("Équipe") + " auto";
        if (p.equipe) { eb.style.background = CE[p.equipe].ui; eb.style.color = "#fff"; }
        eb.disabled = p.id !== N.id || enCourse;
        eb.onclick = () => N.envoyer({ t: "equipe", e: p.equipe == null ? "A" : p.equipe === "A" ? "B" : null });
        d.appendChild(eb);
      }
      if (m.prive && !enCourse && (chef || p.id === N.id)) {
        const b = document.createElement("button"); b.textContent = T("Jury"); b.classList.toggle("on", p.jury); b.title = T("Ce joueur ne court pas : il pilote le semi-rigide du jury, montre les drapeaux et juge les réclamations");
        b.onclick = () => N.envoyer({ t: "jury", id: p.id, on: !p.jury }); d.appendChild(b);
      } else if (p.jury) { const sp = document.createElement("small"); sp.textContent = T("Jury"); d.appendChild(sp); }
      ul.appendChild(d);
    }
    $("bSalonLancer").hidden = !(m.prive && chef && !enCourse) || moiSpect;
    $("charg").hidden = true; montrer("m_salon");
  }
  if (ILCA.reseau) {
    const N = ILCA.reseau;
    N.sur("salon", m => { const J = Pt.J; if (J && J.multi && !J.fini) return; if (!$("m_salon").hidden || !$("m_code").hidden || !$("charg").hidden) salon(m); });
    N.sur("depart", async m => {
      const cfg = Object.assign({}, m.cfg, { mode: "multi", net: m, graine: m.graine, flotte: 0 });
      cfgCourant = cfg; await ILCA.assurerRelief(cfg.lieu); ecranChargement(cfg); $("charg").hidden = false; MENUS.forEach(x => $(x).hidden = true); $("juryPanel").hidden = true;
      await new Promise(r => setTimeout(r, 30));
      try { Pt.construire(cfg, null); } catch (e) { console.error(e); $("charg").hidden = true; Pt.toast("Erreur : " + e.message); return; }
      $("charg").hidden = true; jouer();
      if (m.spect) Pt.bandeau(T("Tu regardes la course en direct. « Regarder » change de bateau, la bulle envoie une réaction."), "info");
      if (m.jury) Pt.bandeau(T("Tu es le jury : pouce à gauche = volant, manette des gaz et trim à droite. Vise un bateau et montre le drapeau rouge (360°) ou vert (pas de pénalité)."), "info");
      if (m.jury) setTimeout(() => Pt.bandeau(T("En l'air : trim haut ou bas = flip, volant à fond = tonneau. Deux manettes : un doigt sur chaque, ou entre les deux pour les deux."), "info"), 9000);
    });
    N.sur("erreur", m => { $("charg").hidden = true; if (!$("m_code").hidden || /code|Salon/.test(m.txt)) { montrer("m_code"); $("codeErreur").textContent = TR(m.txt); } else Pt.toast(TR(m.txt)); });
    $("bSalonQuitter").onclick = () => { N.envoyer({ t: "quitter" }); N.deconnecter(); quitter(); };
    $("bSalonLancer").onclick = () => N.envoyer({ t: "lancer" });
    $("bCodeRetour").onclick = () => accueil();
    $("bCodeOk").onclick = () => {
      const c = $("f_code").value.trim().toUpperCase();
      if (!$("f_codeNom").hidden) {   // arrivé par un lien sans pseudo : on le demande ici
        const n = $("f_codeNom").value.trim().slice(0, 16);
        if (!n) { $("codeErreur").textContent = T("Choisis ton pseudo."); $("f_codeNom").focus(); return; }
        ST.profil.nom = n; ST.profil.pseudoChoisi = true; ST.sauver(); $("f_codeNom").hidden = true;
      }
      if (c.length < 4) { $("codeErreur").textContent = T("Le code a 4 lettres."); return; }
      multi(() => N.envoyer({ t: "rejoindre", code: c }));
    };
    $("f_codeNom").addEventListener("keydown", e => { if (e.key === "Enter") $("bCodeOk").click(); });
    $("f_code").addEventListener("keydown", e => { if (e.key === "Enter") $("bCodeOk").click(); });
    // lien direct ?salon=ABCD
    const cSpect = new URLSearchParams(location.search).get("regarder");   // lien spectateur : on entre tout de suite, même sans pseudo
    if (cSpect && N.disponible()) setTimeout(() => {
      history.replaceState(null, "", location.pathname);
      if (!ST.profil.pseudoChoisi && ST.profil.nom === "Moi") ST.profil.nom = T("Spectateur") + " " + Math.floor(100 + Math.random() * 900);
      multi(() => N.envoyer({ t: "rejoindre", code: cSpect.toUpperCase(), spect: true }));
    }, 400);
    const cLien = new URLSearchParams(location.search).get("salon");
    if (cLien && N.disponible()) setTimeout(() => {
      $("f_code").value = cLien.toUpperCase();
      history.replaceState(null, "", location.pathname);   // pas de re-connexion au salon si on recharge plus tard
      if (!ST.profil.pseudoChoisi && ST.profil.nom === "Moi") {   // premier passage : pseudo d'abord, puis on entre
        $("codeErreur").textContent = ""; $("f_codeNom").value = ""; $("f_codeNom").hidden = false; montrer("m_code"); setTimeout(() => $("f_codeNom").focus(), 50); return;
      }
      multi(() => N.envoyer({ t: "rejoindre", code: cLien.toUpperCase() }));
    }, 400);
  }
  // jury humain : une réclamation à juger
  const filJury = [];
  function aJuger(m) { filJury.push(m); if ($("juryPanel").hidden) prochainJury(); }
  function prochainJury() {
    const m = filJury.shift(); if (!m) { $("juryPanel").hidden = true; return; }
    $("juryQ").innerHTML = "<b>" + T("Réclamation") + " · " + m.par + " " + T("contre") + " " + m.contre + "</b><br><span class='small'>" + T("Avis des traces") + " : " + TR(m.avis) + "</span>";
    $("juryPanel").hidden = false; ILCA.son.sifflet(1);
    $("bJurySanction").onclick = () => { ILCA.reseau.envoyer({ t: "verdict", n: m.n, sanction: true }); prochainJury(); };
    $("bJuryRien").onclick = () => { ILCA.reseau.envoyer({ t: "verdict", n: m.n, sanction: false }); prochainJury(); };
  }

  if (SK()) majBoutonBoite();   // nombre de clés dès l'accueil
  ILCA.ui = { montrer, accueil, quitter, pause, echap, resultats, recommencer: () => lancer(cfgCourant), apresReplay, aJuger, lancer };
})();
