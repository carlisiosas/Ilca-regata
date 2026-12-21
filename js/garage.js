// Brand Gazeau (Charles 21/12) : le garage où chacun équipe et peint son zod.
// Moteurs (nombre et puissance, ils changent vraiment la vitesse : js/semirigide.js parametres), couleurs de chaque partie,
// accessoires (arceau, gyrophare, enceintes, néons), nom sur les boudins. Gardé dans ST.zod (localStorage ilca-zod),
// envoyé au serveur (bonjour.zod, message "zod") : les autres voient ton zod quand tu es jury.
// « Essayer » lance une régate de bots où tu pilotes ton zod (jury en solo).
// Réglages : data/semirigide.js ILCA.garageZod ; nuancier : data/palette.js ILCA.nuancierZod.
(function () {
  const ILCA = window.ILCA, T = window.THREE, ST = ILCA.stock, $ = id => document.getElementById(id);
  const tr = s => (ILCA.t ? ILCA.t(s) : s);
  const en = () => ST.profil.langue === "en";
  const NOMS_PARTIES = { coque: ["Coque", "Hull"], boudin: ["Boudins", "Tubes"], console: ["Console", "Console"], moteur: ["Moteurs", "Engines"], toit: ["Toit", "Top"], neons: ["Néons", "Neons"], pilote: ["Pilote", "Driver"] };
  const NOMS_ACC = { arceau: ["Arceau", "T-top"], gyro: ["Gyrophare", "Beacon"], sono: ["Enceintes", "Speakers"], neons: ["Néons", "Neons"] };
  const nom = (L) => L[en() ? 1 : 0];
  let G = null, partie = "coque";
  const stats = {};

  const cfg = () => ILCA.semirigide.normaliserZod(ST.zod);
  function sauver(z) {
    ST.zod = z; ST.sauverZod();
    const N = ILCA.reseau; if (N && N.connecte && N.connecte()) try { N.envoyer({ t: "zod", zod: JSON.stringify(z) }); } catch (e) {}
  }
  // vitesse de pointe et 0-40 nds en eau plate, calculées avec le vrai moteur physique
  function mesurer(n, ch) {
    const k = n + "x" + ch; if (stats[k]) return stats[k];
    const SR = ILCA.semirigide, Z = SR.creer({ zod: { n, ch } }), env = { surface: () => 0, t: 0, mer: 0 }, KN = 0.5144;
    let t40 = null;
    for (let t = 0; t < 30; t += 1 / 60) { env.t = t; SR.pas(Z, { gaz: 1, volant: 0 }, 1 / 60, env); if (t40 == null && Z.v / KN >= 40) t40 = t; }
    return (stats[k] = { v: Z.v / KN, t40 });
  }

  function panneau() {
    const z = cfg(), GZ = ILCA.garageZod;
    const seg = (el, vals, cur, txt, f) => {
      el.innerHTML = "";
      for (const v of vals) { const b = document.createElement("button"); b.textContent = txt(v); if (v === cur) b.classList.add("on"); b.onclick = () => f(v); el.appendChild(b); }
    };
    seg($("gzN"), GZ.nombres, z.n, v => v + (en() ? (v > 1 ? " engines" : " engine") : (v > 1 ? " moteurs" : " moteur")), v => { z.n = v; changer(z); });
    seg($("gzCh"), GZ.puissances, z.ch, v => v + " ch", v => { z.ch = v; changer(z); });
    const m = mesurer(z.n, z.ch);
    $("gzStat").textContent = (z.n * z.ch) + " ch · " + Math.round(m.v) + (en() ? " kn top speed" : " nds en pointe") + (m.t40 != null ? " · 0-40 " + (en() ? "kn in " : "nds en ") + m.t40.toFixed(1).replace(".", en() ? "." : ",") + " s" : "");
    seg($("gzPart"), GZ.parties, partie, v => nom(NOMS_PARTIES[v]), v => { partie = v; panneau(); });
    const nu = $("gzNuancier"); nu.innerHTML = "";
    for (const c of ILCA.nuancierZod || []) {
      const b = document.createElement("button"); b.style.background = c; b.setAttribute("aria-label", c);
      if (z.c[partie].toLowerCase() === c.toLowerCase()) b.classList.add("on");
      b.onclick = () => { z.c[partie] = c; if (partie === "neons") z.acc.neons = true; if (partie === "toit") z.acc.arceau = true; changer(z); };
      nu.appendChild(b);
    }
    const ac = $("gzAcc"); ac.innerHTML = "";
    for (const k of Object.keys(NOMS_ACC)) {
      const b = document.createElement("button"); b.textContent = nom(NOMS_ACC[k]); if (z.acc[k]) b.classList.add("on");
      b.onclick = () => { z.acc[k] = !z.acc[k]; changer(z); }; ac.appendChild(b);
    }
    if (document.activeElement !== $("gzNom")) $("gzNom").value = z.nom;
  }
  function changer(z) { sauver(z); panneau(); modele(); }

  // ---------------------------------------------------------------- scène : le zod sur un plateau tournant, dans un hangar
  function modele() {
    if (!G) return;
    if (G.V) { G.plateau.remove(G.V.root); G.V.root.traverse(q => { if (q.geometry) q.geometry.dispose(); }); }
    G.V = ILCA.rendu.modeleZod(cfg());
    G.V.root.position.y = 0.05; G.plateau.add(G.V.root);
  }
  function ouvrir() {
    if (G) fermer();
    $("m_garage").hidden = false;
    const P = ILCA.garageCouleurs || {}, cv = $("garCanvas"), W = cv.clientWidth || 600, H = cv.clientHeight || 300;
    const rd = new T.WebGLRenderer({ canvas: cv, antialias: true });
    rd.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); rd.setSize(W, H, false);
    rd.outputEncoding = T.sRGBEncoding; rd.toneMapping = T.ACESFilmicToneMapping; rd.toneMappingExposure = 1.0;
    const sc = new T.Scene(); sc.background = new T.Color(P.fond || "#1E2329"); sc.fog = new T.Fog(P.fond || "#1E2329", 18, 40);
    const cam = new T.PerspectiveCamera(40, W / H, 0.1, 100);
    sc.add(new T.HemisphereLight(P.ciel || "#9CB4C6", P.sol || "#2B3138", 0.8));
    const l1 = new T.DirectionalLight(P.lumiere || "#FFF1D9", 1.1); l1.position.set(6, 10, 7); sc.add(l1);
    const l2 = new T.DirectionalLight("#BFD6FF", 0.45); l2.position.set(-7, 5, -6); sc.add(l2);
    const sol = new T.Mesh(new T.CircleGeometry(30, 48), new T.MeshStandardMaterial({ color: P.sol || "#2B3138", roughness: 0.9 })); sol.rotation.x = -Math.PI / 2; sc.add(sol);
    const plateau = new T.Group(); sc.add(plateau);
    const disque = new T.Mesh(new T.CylinderGeometry(4.6, 4.8, 0.1, 64), new T.MeshStandardMaterial({ color: "#3A424B", roughness: 0.4, metalness: 0.3 })); disque.position.y = 0.0; plateau.add(disque);
    const anneau = new T.Mesh(new T.TorusGeometry(4.7, 0.03, 6, 80), new T.MeshBasicMaterial({ color: "#E4570B" })); anneau.rotation.x = Math.PI / 2; anneau.position.y = 0.06; plateau.add(anneau);
    G = { rd, sc, cam, plateau, V: null, actif: true };
    modele(); panneau();
    // glisser pour tourner le zod
    let glisse = null, ang = 0.9, vAng = 0.25;
    cv.onpointerdown = e => { glisse = { x: e.clientX, a: ang }; cv.setPointerCapture(e.pointerId); };
    cv.onpointermove = e => { if (glisse) { ang = glisse.a + (e.clientX - glisse.x) * 0.01; } };
    cv.onpointerup = cv.onpointercancel = () => { glisse = null; };
    const t0 = performance.now(); let tp = t0;
    const boucle = now => {
      if (!G || !G.actif) return;
      const t = (now - t0) / 1000, dt = Math.min(0.05, (now - tp) / 1000); tp = now;
      const Wc = cv.clientWidth, Hc = cv.clientHeight; if (Wc && Hc && Math.abs(cam.aspect - Wc / Hc) > 0.01) { rd.setSize(Wc, Hc, false); cam.aspect = Wc / Hc; cam.updateProjectionMatrix(); }
      if (!glisse) ang += vAng * dt;
      plateau.rotation.y = ang;
      const V = G.V; if (V) { if (V.gyro) V.gyro.rotation.y = t * 9; V.rotH = (V.rotH || 0) + dt * 12; for (const h of V.helices) h.rotation.z = V.rotH; for (const m of V.moteurs) m.trim.rotation.x = -0.25; }
      const d = Hc > Wc ? 12 : 8.6; cam.position.set(0, 3.0, d); cam.lookAt(0, 0.8, 0);
      rd.render(sc, cam); requestAnimationFrame(boucle);
    };
    requestAnimationFrame(boucle);
  }
  function fermer() {
    if (!G) return;
    G.actif = false;
    G.sc.traverse(q => { if (q.geometry) q.geometry.dispose(); });
    G.rd.dispose(); G = null;
    $("m_garage").hidden = true;
  }
  $("bAccGarage").onclick = ouvrir;
  $("bGarFermer").onclick = fermer;
  $("bGarOrigine").onclick = () => { ST.zod = null; ST.sauverZod(); sauver(cfg()); panneau(); modele(); };
  $("gzNom").oninput = () => { const z = cfg(); z.nom = $("gzNom").value.replace(/[<>"\\]/g, "").slice(0, 14); sauver(z); modele(); };
  $("gzNom").onkeydown = e => e.stopPropagation();
  $("bGarEssai").onclick = () => {
    fermer();
    const C = ST.course || {};
    ILCA.ui.lancer(Object.assign({}, C, { mode: "regate", serie: "ILCA 6", zodSolo: true, flotte: Math.max(5, Math.min(8, C.flotte || 6)), format: "flotte", jeu: "", manchesEau: 1, equipes: 0 }));
    setTimeout(() => ILCA.partie && ILCA.partie.bandeau && ILCA.partie.bandeau(tr("Ton zod : suis la régate, siffle les bots, fais des figures en l'air."), "info"), 1500);
  };
  ILCA.garage = { ouvrir, fermer };
})();
