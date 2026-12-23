// =====================================================================
// À BORD, L'AIDE : Biscotte (la peluche) guide le premier tour, ses petits mots jaunes sont collés partout, et le bouton « ? » explique tout ce qu'on touche.
// AI = ILCA.bordAideCreer(S, H), appelé par js/bord.js à chaque montée à bord. Textes : data/bordaide.js. Rien n'est obligatoire : la croix arrête le tour, « ? » le relance.
// =====================================================================
(function () {
  const ILCA = window.ILCA, T = THREE, D = ILCA.bordAide, Q = ILCA.bordObjets, VI = ILCA.bordVie, ST = ILCA.stock, C = D.couleurs, CLES = Object.keys(D.mots), nom = x => ILCA.bordNom(x);
  const el = (p, tag, cl, t) => { const e = document.createElement(tag); if (cl) e.className = cl; if (t != null) e.textContent = t; if (p) p.appendChild(e); return e; };
  const OURS = '<svg viewBox="0 0 64 64" aria-hidden="true"><g fill="' + C.ours + '"><circle cx="15" cy="15" r="9"/><circle cx="49" cy="15" r="9"/><circle cx="32" cy="31" r="23"/></g><g fill="' + C.ours2 + '"><circle cx="15" cy="15" r="4.5"/><circle cx="49" cy="15" r="4.5"/><ellipse cx="32" cy="39" rx="11" ry="8.5"/></g><path d="M12 50q20 13 40 0l3 9q-23 11-46 0z" fill="' + C.echarpe + '"/><g fill="' + C.encre + '"><circle class="oe" cx="23" cy="28" r="3"/><circle class="oe" cx="41" cy="28" r="3"/><ellipse cx="32" cy="35" rx="3.6" ry="2.6"/></g><path class="bo" d="M27 41q5 5 10 0" fill="none" stroke="' + C.encre + '" stroke-width="2.2" stroke-linecap="round"/></svg>';

  // --- les petits mots : une seule image pour tous, deux maillages (dedans, dehors)
  const CW = 256, CH = 200;
  function planche(en) {
    const c = document.createElement("canvas"); c.width = 1024; c.height = 2048; const g = c.getContext("2d"), i = en ? 1 : 0; g.textAlign = "center"; g.textBaseline = "middle";
    const ecrit = (t, x, y, k, w) => { do g.font = "700 " + k + "px " + D.police; while (g.measureText(t).width > w && (k -= 2) > 10); g.fillText(t, x, y); };
    CLES.forEach((k, n) => { const m = D.mots[k], x = n % 4 * CW, y = Math.floor(n / 4) * CH, f = g.createLinearGradient(x, y, x, y + CH); f.addColorStop(0, C.papier2); f.addColorStop(0.18, C.papier); f.addColorStop(1, C.papier); g.fillStyle = f; g.fillRect(x, y, CW, CH); g.fillStyle = "rgba(255,255,255,.55)"; g.fillRect(x + 88, y, 80, 22); g.fillStyle = C.encre; ecrit(m.t[i], x + 128, y + 74, 66, 240); ecrit(m.s[i], x + 128, y + 132, 34, 238);
      g.fillStyle = C.ours; for (const [a, b, r] of [[218, 172, 13], [208, 161, 5], [228, 161, 5]]) { g.beginPath(); g.arc(x + a, y + b, r, 0, 7); g.fill(); } g.fillStyle = C.encre; for (const a of [213, 223]) { g.beginPath(); g.arc(x + a, y + 170, 1.8, 0, 7); g.fill(); } g.lineWidth = 3; g.strokeStyle = C.encre; g.globalAlpha = 0.5; g.beginPath(); g.moveTo(x + 34, y + 162); g.quadraticCurveTo(x + 110, y + 170 + n % 5 * 2, x + 188, y + 160); g.stroke(); g.globalAlpha = 1; });
    return c;
  }

  ILCA.bordAideCreer = function (S, H) {
    const L2 = H.L2, OB = H.OB, R = H.racine, PC = !H.tactile, AI = { evts: {} }, en = ST.profil.langue === "en", lus = new Set((ST.profil.bordMots || []).filter(k => D.mots[k])), vus = {}, dites = {}; let muet = false;
    // ---------------------------------------------------------------- petits mots en 3D
    const tex = new T.CanvasTexture(planche(en)); tex.encoding = T.sRGBEncoding; tex.anisotropy = 4; const mat = new T.MeshStandardMaterial({ map: tex, roughness: 0.95, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.16, side: T.DoubleSide });
    const lots = [0, 1].map(bas => {
      const pos = [], uv = [], ix = [], v = new T.Vector3(), q = new T.Quaternion(), e = new T.Euler(0, 0, 0, "YXZ");
      CLES.forEach((k, n) => { const m = D.mots[k]; if (!!m.bas !== !!bas) return; const l = m.l, h = l * 0.78, x = n % 4 * CW, y = Math.floor(n / 4) * CH, n0 = pos.length / 3; q.setFromEuler(e.set(m.plat ? -Math.PI / 2 : 0, m.o * Math.PI / 2, ((n * 37) % 11 - 5) * 0.014)); for (let i = 0; i < 4; i++) for (const s of [0, 1]) { const u = i / 3; v.set((s - 0.5) * l, (0.5 - u) * h, 0.003 + 0.014 * u * u).applyQuaternion(q); pos.push(v.x + m.p[0], v.y + m.p[1], v.z + m.p[2]); uv.push((x + 2 + s * (CW - 4)) / 1024, 1 - (y + 2 + u * (CH - 4)) / 2048); } for (let i = 0; i < 3; i++) { const a = n0 + i * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } });
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); const o = new T.Mesh(g, mat); o.receiveShadow = true; (bas ? OB.groupes.bas : OB.groupes.haut).add(o); return g;
    });

    // ---------------------------------------------------------------- Biscotte parle
    const ours = el(R, "div", "bdOurs v non"), tete = el(ours, "span", "tt"), corps = el(ours, "div", "co"), texte = el(corps, "p"), pied = el(corps, "div", "pi"), num = el(pied, "small"), passer = el(pied, "button", "", L2("Passer", "Skip")), stop = el(ours, "button", "rond x"); tete.innerHTML = OURS; stop.innerHTML = '<svg class="i" viewBox="0 0 24 24"><path d="M7 7l10 10M17 7L7 17"/></svg>'; stop.setAttribute("aria-label", L2("Faire taire Biscotte", "Hush Biscotte"));
    let finDit = 0; const babil = n => { for (let i = 0; i < Math.min(7, 2 + n / 22); i++) setTimeout(() => OB.bip(330 + Math.random() * 240, 0.07, 0.035, "triangle", 300 + Math.random() * 240), i * 95); };
    function dire(t, duree, classe) { texte.textContent = nom(t); ours.classList.toggle("joie", classe === "joie"); ours.classList.remove("non", "parle"); void ours.offsetWidth; ours.classList.add("parle"); H.parle(true); finDit = duree ? S.t + duree : 0; pied.style.display = tour && classe !== "joie" ? "" : "none"; babil(nom(t).length); }
    function chut() { ours.classList.add("non"); finDit = 0; H.parle(false); }
    // une remarque en passant : jamais pendant le tour, jamais deux de suite trop vite, une fois chacune
    AI.remarque = (k, force) => { if (tour || muet || !D.remarques[k] || dites[k] || !force && S.t - (AI.tR || -99) < 25) return; dites[k] = 1; AI.tR = S.t; dire(D.remarques[k], 5); };
    AI.boite = pan => { if (tour || vus["b" + pan] || !D.boites[pan]) return; vus["b" + pan] = 1; dire(D.boites[pan], 6); };

    // ---------------------------------------------------------------- la feuille jaune : petit mot, explication ou diplôme
    const feuille = el(R, "div", "bdMot non"); let quand = 0; feuille.addEventListener("click", e => { if (e.target.tagName !== "BUTTON") fermer(); });
    function montrer(cl, titre, lignes, bas, boutons) { feuille.className = "bdMot " + cl; feuille.innerHTML = ""; el(feuille, "b", "", titre); for (const l of lignes) if (l) el(feuille, "p", "", l); if (bas) el(feuille, "small", "", bas); if (boutons) { const r = el(feuille, "div", "row"); for (const [t, f, c] of boutons) el(r, "button", c || "", t).onclick = f; } quand = performance.now(); feuille.style.animation = "none"; void feuille.offsetWidth; feuille.style.animation = ""; }
    function fermer() { if (feuille.classList.contains("non") || performance.now() - quand < 250) return false; feuille.classList.add("non"); return true; }
    AI.fermer = () => !S.quoi && fermer(); AI.ouverte = () => !feuille.classList.contains("non");
    const rang = n => { let r = D.rangs[0]; for (const q of D.rangs) if (n >= q[0]) r = q; return r; };
    AI.lire = k => {
      const m = D.mots[k], av = rang(lus.size); if (!lus.has(k)) { lus.add(k); ST.profil.bordMots = [...lus]; ST.sauver(); } const r = rang(lus.size); AI.evts.lire = S.t; OB.bip(900, 0.06, 0.05, "triangle", 1300); montrer("", nom(m.t), [nom(m.d)], L2("Petit mot ", "Note ") + lus.size + L2(" sur ", " of ") + CLES.length + L2(". Grade : ", ". Rank: ") + nom(r[1]));
      if (r !== av && !tour) dire([r[1][0] + " ! Je t'ai cousu un galon. Imaginaire, mais cousu.", r[1][1] + "! I sewed you a stripe. Imaginary, but sewn."], 5);
    };

    // ---------------------------------------------------------------- « ? » : ce qu'on touche s'explique
    const barre = el(R, "div", "bdBas bdQuoiB non"); [[L2("Fini", "Done"), () => AI.quoi(false), "go"], [L2("Les commandes", "Controls"), () => { AI.quoi(false); H.commandes(); }], [S.src.reel ? L2("Tour avec Biscotte", "Tour with Biscotte") : L2("Refaire le tour", "Redo the tour"), () => { AI.quoi(false); S.src.reel ? inviter() : commencer(); }]].forEach(([t, f, c]) => { el(barre, "button", c || "", t).onclick = f; });
    AI.quoi = on => { S.quoi = on == null ? !S.quoi : on; R.classList.toggle("quoi", S.quoi); barre.classList.toggle("non", !S.quoi); if (S.quoi) { H.pret(); if (!tour) chut(); } else feuille.classList.add("non"); H.boutons(); };
    const explique = (titre, t, comment) => { if (!t) return; AI.evts.explique = S.t; H.vibre(6); montrer(S.mode === "pres" ? "mini cote" : "mini", titre, [nom(t), comment && nom(comment)]); };
    AI.objet = id => { const o = Q[id]; if (!o) return; explique(nom(o.n), o.t === "mot" ? D.faire.mot : D.objets[D.memes[id] || id], o.t === "mot" || id === "clewO" ? null : D.faire[o.t]); };
    AI.bouton = (pan, id, t) => explique(t, (D.boutons[pan] || {})[id]);
    const geste = A => { const t = A.k === "vie" ? D.taches[A.v] : D.gestes[A.k]; return t || null; };
    // les boutons de l'écran, en mode « ? » : on les explique au lieu de les faire marcher
    AI.capte = function (e) {
      if (!S.quoi) return; const q = e.target.closest(".bdHaut button,.bdHaut .v,.bdAct,.bdPad,.bdBas button,.bdJauge"); if (!q || barre.contains(q)) return; const k = H.cle(q); if (k === "quoi") return; e.preventDefault(); e.stopPropagation(); if (e.type !== "pointerdown") return;
      if (k && k.A) return explique(k.t, geste(k.A) || D.ecran.arreter[1]); const x = D.ecran[k]; if (x) explique(nom(x[0]), x[1]);
    };
    // sous un boîtier : ce que fait le bouton qu'on vient de presser, les deux premières fois
    const leg = el(R, "div", "bdLeg non"); let tLeg = 0; AI.presse = (pan, id, t) => { const k = pan + ":" + id, x = (D.boutons[pan] || {})[id]; AI.evts[k] = S.t; if (!x || (vus[k] = (vus[k] || 0) + 1) > 2) return; leg.textContent = ""; el(leg, "b", "", t + " "); leg.appendChild(document.createTextNode(nom(x))); leg.classList.remove("non"); tLeg = 4; };

    // ---------------------------------------------------------------- le tour : chaque étape attend que ce soit vraiment fait
    let tour = null; const enBas = () => S.P.y < 1.1 && S.P.z < 4.9, depuis = k => (AI.evts[k] || -1) >= tour.t0;
    const FAIT = {
      regard(c, dt) { const d = Math.abs(Math.atan2(Math.sin(S.yaw - c.y), Math.cos(S.yaw - c.y))); c.y = S.yaw; c.n = (c.n || 0) + d; return c.n > 1.3; }, marche: () => Math.hypot(S.P.x + 0.7, S.P.z - 7.9) < 0.95, seau: () => S.tient === "seauP", lancer: () => ["vol", "mer"].includes(OB.etat("seauP").ou), pilote: () => S.mode === "pres" && S.pres.id === "pPilote",
      cap: () => ["10", "-10", "1", "-1"].some(k => depuis("pilote:" + k)), veille: () => !S.pil.marche, roue: () => S.mode === "barre", barrer(c, dt) { if (S.mode === "barre" && (Math.abs(S.joy.x) > 0.2 || S.touches.ArrowLeft || S.touches.ArrowRight || S.touches.KeyA || S.touches.KeyD)) c.n = (c.n || 0) + dt; return c.n > 1.6; }, auto: () => S.pil.marche,
      descendre: enBas, boire: () => depuis("eau"), calin: () => depuis("peluche"), mot: () => depuis("lire"), quoi: () => depuis("explique"), liste: () => depuis("liste")
    };
    const DEBUT = { roue: () => { if (S.mode === "pres") H.reculer(); }, descendre: () => { if (S.mode === "pres" || S.mode === "barre") H.reculer(); }, liste: () => { if (S.quoi) AI.quoi(false); feuille.classList.add("non"); }, cap: () => {}, calin: () => {} };
    function commencer() { H.pret(); feuille.classList.add("non"); S.tache = S.rd = S.recette = S.guideLibre = null; S.enTour = true; tour = { i: -1, d0: S.src.now(), mer: 0 }; R.classList.add("tour"); document.body.classList.add("aTour"); suivante(); }
    function suivante() {
      tour.i++; const q = D.tour[tour.i]; if (!q) return finir(); tour.q = q; tour.t0 = S.t; tour.c = { y: S.yaw }; tour.b = 0; if (DEBUT[q.id]) DEBUT[q.id](); num.textContent = tour.i + 1 + " / " + D.tour.length; dire(PC && q.pc || q.t); H.guide();
    }
    function arreter() { S.enTour = false; tour = null; chut(); R.classList.remove("tour"); document.body.classList.remove("aTour"); ST.profil.bordTour = 1; ST.sauver(); H.guide(); }
    function finir() {
      const s = Math.round((S.src.now() - tour.d0) / 1000), n = tour.mer, d = D.diplome, x = Math.floor(s / 60) + " min " + String(s % 60).padStart(2, "0") + " s"; arreter(); H.pret(); if (S.mode === "pres") H.reculer(); [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => OB.bip(f, 0.32, 0.1, "triangle"), i * 130));
      montrer("dipl", nom(d.titre), [nom(d.t).replace("{nom}", S.src.nom || L2("toi", "you")).replace("{duree}", x), n ? nom(d.mer).replace("{n}", n) : nom(d.zero), nom(d.suite)], L2("Signé : Biscotte, ours", "Signed: Biscotte, bear"), [[nom(d.ok), () => { feuille.classList.add("non"); }, "go"]]); H.liberer();
    }
    passer.onclick = () => { if (tour) { tour.b ? suivante() : (suivante()); } }; stop.onclick = () => { if (tour) arreter(); else { muet = true; chut(); } }; ours.addEventListener("click", e => { if (tour && tour.b && !e.target.closest("button")) suivante(); });
    AI.commencer = commencer; AI.enTour = () => !!tour; AI.etape = () => tour && tour.q.id; AI.passer = () => passer.onclick(); AI.arreter = () => tour && arreter();
    // où mène la flèche pendant le tour
    AI.vers = function () {
      if (!tour || tour.b) return null; const q = tour.q; let v = q.vers; if (q.id === "lancer" && S.tient !== "seauP") v = "seauP"; if ((q.id === "cap" || q.id === "veille") && S.mode === "marche") v = "pPilote"; if (q.id === "boire" && S.tient === "gourde" || q.id === "calin" && S.tient === "peluche") v = null;
      if (v === "mot") { let m = null; for (const k of CLES) { const M = D.mots[k]; if (lus.has(k) || !!M.bas !== enBas()) continue; const d = Math.hypot(M.p[0] - S.P.x, M.p[2] - S.P.z); if (!m || d < m.d) m = { k, d }; } v = m ? "mot_" + m.k : null; } return v ? { k: "vie", poste: "obj:" + v, txt: "" } : { k: "vie", poste: null, txt: "" };
    };
    function inviter() { const d = D.invite; montrer("dipl", nom(d.titre), [nom(d.t)], null, [[nom(d.oui), () => { ST.profil.bordTour = 1; ST.sauver(); H.entrainement(); }, "go"], [nom(d.non), () => { ST.profil.bordTour = 1; ST.sauver(); feuille.classList.add("non"); }]]); H.liberer(); }
    AI.debut = () => { if (ST.profil.bordTour && !S.veutTour) return false; S.src.reel ? inviter() : commencer(); return true; };

    // ce qui vient de se passer à bord
    AI.evt = function (n, x) { AI.evts[n] = S.t; if (n === "mer") { if (tour) tour.mer++; AI.remarque(x === "peluche" ? "ours" : "mer"); } else AI.remarque(n); };
    AI.image = function (dt) {
      if (tLeg > 0 && ((tLeg -= dt) <= 0 || S.mode !== "pres")) { tLeg = 0; leg.classList.add("non"); } if (finDit && S.t > finDit) chut();
      if (!tour) return; if (tour.b) { if (S.t > tour.b) suivante(); return; } if (FAIT[tour.q.id](tour.c, dt)) { tour.b = S.t + 1.6 + nom(tour.q.bravo).length * 0.028; H.ding(); H.vibre(25); dire(tour.q.bravo, 0, "joie"); H.guide(); }
    };
    AI.jeter = () => { for (const e of [ours, feuille, barre, leg]) e.remove(); R.classList.remove("quoi", "tour"); document.body.classList.remove("aTour"); H.parle(false); tex.dispose(); mat.dispose(); lots.forEach(g => g.dispose()); };
    return AI;
  };
})();
