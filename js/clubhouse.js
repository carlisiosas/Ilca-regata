// Club-house 3D (Charles 20/12, série 12) : étagères de coupes gagnées (podiums), ton bateau avec ses skins sur ses tréteaux,
// la plaque du club. Une petite scène à part, créée à l'ouverture et libérée à la fermeture (rien ne tourne en course).
// Couleurs : data/palette.js ILCA.clubHouse.
(function () {
  const ILCA = window.ILCA, T = window.THREE, ST = ILCA.stock, $ = id => document.getElementById(id);
  let CH = null;

  function coupe(mat, h) {
    // profil d'une coupe (tourné) : socle, pied, vasque, lèvre
    const p = [[0, 0], [0.16, 0], [0.16, 0.05], [0.1, 0.07], [0.1, 0.1], [0.035, 0.13], [0.03, 0.3], [0.06, 0.34], [0.13, 0.4], [0.17, 0.5], [0.18, 0.6], [0.165, 0.61], [0, 0.6]]
      .map(([x, y]) => new T.Vector2(x, y * h));
    const g = new T.Group(), m = new T.Mesh(new T.LatheGeometry(p, 28), mat); g.add(m);
    for (const sx of [-1, 1]) {   // anses
      const a = new T.Mesh(new T.TorusGeometry(0.075 * h, 0.012, 8, 18, Math.PI * 1.2), mat);
      a.position.set(sx * 0.19, 0.47 * h, 0); a.rotation.z = sx > 0 ? -Math.PI * 0.6 : Math.PI * 1.6; g.add(a);
    }
    return g;
  }
  function plaque(lignes) {
    const c = document.createElement("canvas"); c.width = 1024; c.height = 220; const x = c.getContext("2d"), P = ILCA.clubHouse || {};
    x.fillStyle = P.plaque || "#1F3A2E"; x.fillRect(0, 0, 1024, 220);
    x.strokeStyle = P.plaqueTexte || "#E6C36A"; x.lineWidth = 8; x.strokeRect(14, 14, 996, 192);
    x.fillStyle = P.plaqueTexte || "#E6C36A"; x.textAlign = "center"; x.font = "600 76px -apple-system, system-ui, sans-serif"; x.fillText(lignes[0], 512, 112);
    x.font = "40px -apple-system, system-ui, sans-serif"; x.fillText(lignes[1] || "", 512, 176);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t;
  }

  function ouvrir() {
    if (CH) fermer();
    const P = ILCA.clubHouse || {}, cv = $("clubCanvas"), p = ST.profil, en = p.langue === "en";
    $("m_club").hidden = false;
    const W = cv.clientWidth || 600, H = cv.clientHeight || 300;
    const rd = new T.WebGLRenderer({ canvas: cv, antialias: true });
    rd.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); rd.setSize(W, H, false);
    rd.outputEncoding = T.sRGBEncoding; rd.toneMapping = T.ACESFilmicToneMapping; rd.toneMappingExposure = 0.85;
    const sc = new T.Scene(); sc.background = new T.Color(P.fond || "#2A2420");
    const cam = new T.PerspectiveCamera(42, W / H, 0.1, 60);
    // lumière chaude d'intérieur + spots sur les étagères
    sc.add(new T.HemisphereLight(P.lumiereHaut || "#FFE9C7", P.lumiereBas || "#3A2A1E", 0.5));
    const sp = new T.DirectionalLight(P.spot || "#FFF2DC", 0.8); sp.position.set(3, 6, 6); sc.add(sp);
    const sp2 = new T.PointLight(P.spot || "#FFF2DC", 0.9, 14); sp2.position.set(-2.5, 3.5, 1.5); sc.add(sp2);
    // pièce : plancher, mur lambrissé, étagères
    const sol = new T.Mesh(new T.PlaneGeometry(14, 10), new T.MeshStandardMaterial({ color: P.plancher || "#7A5233", roughness: 0.7 })); sol.rotation.x = -Math.PI / 2; sc.add(sol);
    const mur = new T.Mesh(new T.PlaneGeometry(14, 6), new T.MeshStandardMaterial({ color: P.mur || "#E9E1D3", roughness: 0.9 })); mur.position.set(0, 3, -2.2); sc.add(mur);
    for (const sx of [-1, 1]) { const m2 = new T.Mesh(new T.PlaneGeometry(10, 6), new T.MeshStandardMaterial({ color: P.mur || "#CFC3AE", roughness: 0.9 })); m2.position.set(sx * 7, 3, 2.8); m2.rotation.y = -sx * Math.PI / 2; sc.add(m2);
      const l2 = new T.Mesh(new T.BoxGeometry(0.05, 1.0, 10), new T.MeshStandardMaterial({ color: P.lambris || "#5C3B22", roughness: 0.6 })); l2.position.set(sx * 6.97, 0.5, 2.8); sc.add(l2); }
    const lambris = new T.Mesh(new T.BoxGeometry(14, 1.0, 0.05), new T.MeshStandardMaterial({ color: P.lambris || "#5C3B22", roughness: 0.6 })); lambris.position.set(0, 0.5, -2.17); sc.add(lambris);
    const bois = new T.MeshStandardMaterial({ color: P.etagere || "#4A2F1B", roughness: 0.55 });
    const hauteurs = [1.45, 2.2, 2.95];
    for (const y of hauteurs) { const e = new T.Mesh(new T.BoxGeometry(7.2, 0.06, 0.42), bois); e.position.set(0, y, -1.98); sc.add(e); }
    // coupes : les plus récentes devant ; or au milieu des étagères
    const mats = { 1: new T.MeshStandardMaterial({ color: P.or || "#D9A93A", metalness: 0.45, roughness: 0.28, emissive: P.or || "#D9A93A", emissiveIntensity: 0.08 }),
      2: new T.MeshStandardMaterial({ color: P.argent || "#C9CED3", metalness: 0.45, roughness: 0.25, emissive: P.argent || "#C9CED3", emissiveIntensity: 0.06 }),
      3: new T.MeshStandardMaterial({ color: P.bronze || "#A8693A", metalness: 0.45, roughness: 0.3, emissive: P.bronze || "#A8693A", emissiveIntensity: 0.06 }) };
    const tr = (ST.trophees || []).slice().sort((a, b) => a.p - b.p).slice(0, 27), parEt = 9;
    tr.forEach((q, i) => {
      const k = Math.floor(i / parEt), n = i % parEt, y = hauteurs[2 - k] + 0.03;
      const x = (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 0.72;
      const c = coupe(mats[q.p], q.p === 1 ? 1.25 : q.p === 2 ? 1.05 : 0.9); c.position.set(x, y, -1.95); c.rotation.y = (i * 0.7) % 1 - 0.5; sc.add(c);
    });
    // plaque du club
    const nbC = tr.length, nbOr = tr.filter(q => q.p === 1).length, K = ST.skins || { owned: [] }, leg = (K.owned || []).filter(id => ILCA.skins && ILCA.skins.parId[id] && ILCA.skins.parId[id].rar === "l").length;
    const titre = p.club || ((en ? "Club house of " : "Club-house de ") + (p.nom || ""));
    const pl = new T.Mesh(new T.PlaneGeometry(3.4, 0.73), new T.MeshStandardMaterial({ map: plaque([titre, (ST.profil.nation || "") + " " + (ST.profil.numero || "")]), roughness: 0.5 }));
    pl.position.set(0, 3.75, -2.16); sc.add(pl);
    // ton bateau sur ses tréteaux, avec tes skins
    const serie = p.serie || "ILCA 6";
    const V = ILCA.rendu.modeleVitrine(sc, Object.assign({}, ST.visuelJoueur(), { serie, id: 0 }));
    const s = ILCA.sim.nouveauBateau({ serie, x: 0, z: 0, cap: 0, v: 0 });
    s.TWA = 50; s.AWA = 35; s.coteBome = 1; s.bome = 0.35;
    try { ILCA.rendu.poserVitrine(V, s, 0); } catch (e) {}
    const lg = { "Nacra 17": 5.25, J70: 6.9, J80: 8, iQFoil: 2.2, "Formula Kite": 1.5, "470": 4.7 }[serie] || 4.2, ech = Math.min(1, 4.6 / lg);
    // à gauche, étrave vers nous : la voile ne cache pas les étagères
    const bx = -3.1, bz = 0.9, ang = -0.35;
    V.root.position.set(bx, 0.55, bz); V.root.rotation.set(0, ang, 0); V.root.scale.setScalar(ech);
    for (const sx of [-1, 1]) { const t = new T.Mesh(new T.BoxGeometry(0.5, 0.55, 0.5), bois); t.position.set(bx - sx * 1.1 * ech * Math.sin(ang), 0.275, bz - sx * 1.1 * ech * Math.cos(ang)); sc.add(t); }
    $("clubTitre").textContent = titre;
    $("clubTxt").textContent = nbC ? nbC + " " + (en ? "trophies" : "coupes") + " · " + nbOr + " " + (en ? "wins" : "victoires") + " · " + (en ? "collection" : "collection") + " " + (K.owned || []).length + (leg ? " · " + leg + " " + (en ? "legendary" : "légendaires") : "")
      : (en ? "Win podiums to fill the shelves." : "Gagne des podiums pour remplir les étagères.");
    // caméra : tourne doucement, on peut la faire tourner au doigt
    let yaw = 0.1, cible = 0.1, actif = true, px = null;
    cv.onpointerdown = e => { px = e.clientX; cv.setPointerCapture && cv.setPointerCapture(e.pointerId); };
    cv.onpointermove = e => { if (px == null) return; cible = Math.max(-0.7, Math.min(0.7, cible - (e.clientX - px) * 0.005)); px = e.clientX; };
    cv.onpointerup = cv.onpointercancel = () => { px = null; };
    let t0 = performance.now();
    const boucle = now => {
      if (!actif) return;
      const t = (now - t0) / 1000; yaw += (cible + Math.sin(t * 0.15) * 0.12 - yaw) * 0.06;
      const Wc = cv.clientWidth, Hc = cv.clientHeight; if (Wc && (Wc !== W || Hc !== H)) { rd.setSize(Wc, Hc, false); cam.aspect = Wc / Hc; cam.updateProjectionMatrix(); }
      cam.position.set(-0.6 + Math.sin(yaw) * 7.6, 2.3, Math.cos(yaw) * 7.6); cam.lookAt(-0.6, 2.0, -0.8);
      rd.render(sc, cam); requestAnimationFrame(boucle);
    };
    CH = { rd, sc, V, stop: () => { actif = false; } };
    requestAnimationFrame(boucle);
  }
  function fermer() {
    if (!CH) return;
    CH.stop();
    if (CH.V && ILCA.rendu.retirerFeux) ILCA.rendu.retirerFeux(CH.V.root);
    CH.sc.traverse(q => { if (q.isMesh) { q.geometry.dispose(); if (q.material && q.material.map && q.material.map !== (ILCA.rendu.wMat && ILCA.rendu.wMat.map) && q.material.map.image && q.material.map.image.width === 1024) q.material.map.dispose(); } });
    CH.rd.dispose(); CH = null;
    $("m_club").hidden = true;
  }
  ILCA.clubHouse$ = { ouvrir, fermer };
  $("bClubHouse") && ($("bClubHouse").onclick = ouvrir);
  $("bClubFermer") && ($("bClubFermer").onclick = fermer);
})();
