// Brand Gazeau (Charles 21/12) : le garage où chacun équipe et peint son zod.
// Pièce par pièce (v1.73) : coque (forme, longueur), boudins, moteurs (marque libre), foils, console, sièges, toit, avant, accessoires.
// Moteurs (nombre et puissance, ils changent vraiment la vitesse : js/semirigide.js parametres), couleurs de chaque partie,
// accessoires (arceau, gyrophare, enceintes, néons), nom sur les boudins. Gardé dans ST.zod (localStorage ilca-zod),
// envoyé au serveur (bonjour.zod, message "zod") : les autres voient ton zod quand tu es jury.
// « Essayer » lance une régate de bots où tu pilotes ton zod (jury en solo).
// Réglages : data/semirigide.js ILCA.garageZod ; nuancier : data/palette.js ILCA.nuancierZod.
(function () {
  const ILCA = window.ILCA, T = window.THREE, ST = ILCA.stock, $ = id => document.getElementById(id);
  const tr = s => (ILCA.t ? ILCA.t(s) : s);
  const en = () => ST.profil.langue === "en";
  // Une pièce par onglet (Charles 22/12 : « mettre pièce par pièce les modules du bateau ») : k = champ de ST.zod,
  // g = groupe 3D (rendu.js pieces) qui descend du pont roulant quand on le change, c = partie à peindre.
  const PIECES = [
    { id: "coque", nom: ["Coque", "Hull"], g: "coque", c: "coque", choix: [
      { k: "forme", t: ["Forme", "Shape"], o: { v: ["En V", "V hull"], grandv: ["V profond", "Deep V"], redans: ["À redans", "Stepped"], cata: ["Catamaran", "Catamaran"] },
        n: { v: ["Équilibrée partout.", "Balanced everywhere."], grandv: ["Tape beaucoup moins dans les vagues, accroche en virage, un peu moins rapide.", "Far softer in waves, grips in turns, slightly slower."],
          redans: ["Deux marches sous la coque : plus rapide, mais ça glisse en virage.", "Two steps under the hull: faster, but it slides in turns."], cata: ["La plus rapide, vire à plat, tape dans les vagues.", "The fastest, turns flat, slams in waves."] } },
      { k: "long", t: ["Longueur", "Length"], o: { 5.5: ["5,5 m", "5.5 m"], 6.5: ["6,5 m", "6.5 m"], 8: ["8 m", "8 m"], 10: ["10 m", "10 m"], 12: ["12 m", "12 m"] }, num: true, n: ["Plus long : passe mieux dans les vagues, mais plus lourd et tourne moins vite.", "Longer: better in waves, but heavier and slower to turn."] }] },
    { id: "boudins", nom: ["Boudins", "Tubes"], g: "boudins", c: "boudin", texte: { k: "nom", t: ["Nom sur les flancs", "Name on the sides"], max: 14 }, choix: [{ k: "boud", o: { gros: ["Gros", "Large"], fins: ["Fins", "Slim"], sans: ["Sans (coque rigide)", "None (rigid hull)"] } }] },
    { id: "moteurs", nom: ["Moteurs", "Engines"], g: "moteurs", c: "moteur", texte: { k: "marque", t: ["Marque sur les capots (écris ce que tu veux)", "Brand on the cowlings (type anything)"], max: 10 }, choix: [
      { k: "n", num: true, o: { 1: ["1", "1"], 2: ["2", "2"], 3: ["3", "3"], 4: ["4", "4"] }, t: ["Nombre", "Count"] }, { k: "ch", num: true, o: { 115: ["115 ch", "115 hp"], 150: ["150 ch", "150 hp"], 200: ["200 ch", "200 hp"], 300: ["300 ch", "300 hp"], 400: ["400 ch", "400 hp"] }, t: ["Puissance de chacun", "Power of each"] }] },
    { id: "foils", nom: ["Foils", "Foils"], g: "foils", c: "foils", choix: [{ k: "foils", o: { "": ["Sans", "None"], v: ["En V", "V foils"], t: ["En T", "T foils"] },
      n: { "": ["La coque reste sur l'eau.", "The hull stays on the water."], v: ["Décolle vers 20 nds et reste stable tout seul.", "Takes off around 20 kn, self-stable."], t: ["Vole plus haut et plus vite, mais décroche si tu tournes trop fort.", "Flies higher and faster, but stalls if you turn too hard."] } }] },
    { id: "console", nom: ["Console", "Console"], g: "console", c: "console", choix: [{ k: "cons", o: { centrale: ["Centrale", "Centre"], course: ["Course", "Racing"], cabine: ["Cabine", "Cabin"] } }] },
    { id: "sieges", nom: ["Sièges", "Seats"], g: "sieges", c: "siege", choix: [{ k: "sieg", o: { jockey: ["Jockey", "Jockey"], quatre: ["4 jockeys", "4 jockeys"], baquets: ["Baquets", "Bucket seats"], banquette: ["Banquettes", "Benches"] } }] },
    { id: "arceau", nom: ["Toit", "Top"], g: "arc", c: "toit", choix: [{ k: "arc", o: { "": ["Sans", "None"], ttop: ["T-top", "T-top"], targa: ["Arceau arrière", "Rear arch"] } }] },
    { id: "avant", nom: ["Avant", "Bow"], g: "avant", choix: [{ k: "avant", o: { "": ["Vide", "Empty"], bain: ["Bain de soleil", "Sun pad"], canon: ["Canon à eau", "Water cannon"], mouillage: ["Ancre", "Anchor"] } }] },
    { id: "acc", nom: ["Accessoires", "Extras"], g: "acc", c: "neons", tc: ["Couleur des néons", "Neon colour"], acc: { gyro: ["Gyrophare", "Beacon"], sono: ["Enceintes", "Speakers"], neons: ["Néons", "Neons"], phares: ["Phares", "Light bar"], radar: ["Radar", "Radar"] } },
    { id: "pilote", nom: ["Pilote", "Driver"], c: "pilote" }
  ];
  const nom = (L) => L[en() ? 1 : 0];
  let G = null, piece = "coque", eclate = false;
  const stats = {};

  const cfg = () => ILCA.semirigide.normaliserZod(ST.zod);
  function sauver(z) {
    ST.zod = z; ST.sauverZod();
    const N = ILCA.reseau; if (N && N.connecte && N.connecte()) try { N.envoyer({ t: "zod", zod: JSON.stringify(z) }); } catch (e) {}
  }
  // vitesse de pointe et 0-40 nds en eau plate, calculées avec le vrai moteur physique
  function mesurer(z) {
    const k = [z.n, z.ch, z.long, z.forme, z.foils].join("x"); if (stats[k]) return stats[k];
    const SR = ILCA.semirigide, Z = SR.creer({ zod: z }), env = { surface: () => 0, t: 0, mer: 0 }, KN = 0.5144;
    let t40 = null;
    for (let t = 0; t < 30; t += 1 / 60) { env.t = t; SR.pas(Z, { gaz: 1, volant: 0 }, 1 / 60, env); if (t40 == null && Z.v / KN >= 40) t40 = t; }
    return (stats[k] = { v: Z.v / KN, t40 });
  }

  function panneau() {
    const z = cfg(), m = mesurer(z), P = PIECES.find(p => p.id === piece) || PIECES[0], cp = $("gzPiece");
    $("gzStat").textContent = z.long.toString().replace(".", en() ? "." : ",") + " m · " + (z.n * z.ch) + (en() ? " hp · " : " ch · ") + Math.round(m.v) + (en() ? " kn top speed" : " nds en pointe") + (m.t40 != null ? " · 0-40 " + (en() ? "kn in " : "nds en ") + m.t40.toFixed(1).replace(".", en() ? "." : ",") + " s" : "");
    const on = $("gzOnglets"); on.innerHTML = "";
    for (const p of PIECES) { const b = document.createElement("button"); b.textContent = nom(p.nom); if (p === P) b.classList.add("on"); b.onclick = () => { piece = p.id; panneau(); }; on.appendChild(b); }
    const act = on.querySelector(".on"); if (act) on.scrollLeft = act.offsetLeft - on.clientWidth / 2 + act.offsetWidth / 2;
    if (cp.dataset.piece === P.id && cp.contains(document.activeElement) && document.activeElement.tagName === "INPUT") return;   // on est en train d'écrire
    cp.innerHTML = ""; cp.dataset.piece = P.id;
    const el = (tag, cl, txt) => { const e = document.createElement(tag); if (cl) e.className = cl; if (txt) e.textContent = txt; cp.appendChild(e); return e; };
    for (const q of P.choix || []) {
      if (q.t) el("div", "sT", nom(q.t));
      const g = el("div", "gzCh");
      for (const v of Object.keys(q.o)) {
        const b = document.createElement("button"), val = q.num ? +v : v; b.textContent = nom(q.o[v]); if (z[q.k] === val) b.classList.add("on");
        b.onclick = () => { if (z[q.k] === val) return; z[q.k] = val; changer(z, P.g); }; g.appendChild(b);
      }
      if (q.num) [...g.children].sort((a, b) => parseFloat(a.textContent.replace(",", ".")) - parseFloat(b.textContent.replace(",", "."))).forEach(b => g.appendChild(b));
      const note = q.n && (Array.isArray(q.n) ? q.n : q.n[z[q.k]]); if (note) el("div", "gzNote", nom(note));
    }
    if (P.acc) { const g = el("div", "gzCh"); for (const k of Object.keys(P.acc)) { const b = document.createElement("button"); b.textContent = nom(P.acc[k]); if (z.acc[k]) b.classList.add("on"); b.onclick = () => { z.acc[k] = !z.acc[k]; changer(z, P.g); }; g.appendChild(b); } }
    if (P.texte) {
      el("div", "sT", nom(P.texte.t)); const i = el("input"); i.type = "text"; i.maxLength = P.texte.max; i.autocomplete = "off"; i.spellcheck = false; i.value = z[P.texte.k]; i.id = "gz_" + P.texte.k;
      i.oninput = () => { const q = cfg(); q[P.texte.k] = i.value.replace(/[<>"\\]/g, "").slice(0, P.texte.max); sauver(q); modele(); }; i.onkeydown = e => e.stopPropagation();
    }
    if (P.c) {
      el("div", "sT", P.tc ? nom(P.tc) : en() ? "Colour" : "Couleur"); const nu = el("div", "gzNu");
      for (const c of ILCA.nuancierZod || []) {
        const b = document.createElement("button"); b.style.background = c; b.setAttribute("aria-label", c);
        if (z.c[P.c].toLowerCase() === c.toLowerCase()) b.classList.add("on");
        b.onclick = () => { const q = cfg(); q.c[P.c] = c; if (P.c === "neons") q.acc.neons = true; changer(q); }; nu.appendChild(b);
      }
    }
  }
  function changer(z, g) { sauver(z); modele(g); panneau(); }

  // ---------------------------------------------------------------- scène : le zod sur un plateau tournant, dans un hangar
  function modele(nouvelle) {   // nouvelle = pièce qu'on vient de poser : elle descend du pont roulant
    if (!G) return;
    const z = cfg();
    if (G.V) { G.plateau.remove(G.V.root); G.V.root.traverse(q => { if (q.geometry && !q.userData.partage) q.geometry.dispose(); }); }
    G.V = ILCA.rendu.modeleZod(z); G.haut = z.foils ? 0.72 : 0; G.long = z.long;
    G.V.root.position.y = 0.05 + G.haut; G.plateau.add(G.V.root);
    if (G.ber) G.ber.scale.y = (0.73 + G.haut) / 0.73;
    if (nouvelle && G.V.pieces[nouvelle]) { G.pose = { n: nouvelle, t: 0 }; G.V.pieces[nouvelle].position.y = 3.2; }
    else if (G.pose) G.pose = null;
  }
  // texture de tôle ondulée (bardage du hangar) ou de panneau perforé (mur d'outils)
  function texTole(coul, clair) {
    const c = document.createElement("canvas"); c.width = 128; c.height = 32; const x = c.getContext("2d");
    for (let i = 0; i < 128; i++) { const k = 0.5 + 0.5 * Math.sin(i / 128 * Math.PI * 2 * 8); x.fillStyle = k > 0.5 ? clair : coul; x.globalAlpha = 0.8 + 0.2 * k; x.fillRect(i, 0, 1, 32); }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.encoding = T.sRGBEncoding; TEXS.push(t); return t;
  }
  let TEXS = [];
  // ---------------------------------------------------------------- scène : chantier naval (Charles : « mets-le dans un chantier naval »)
  // hangar en tôle ouvert sur le port, pont roulant jaune, zod posé sur son ber, établi, fûts, bouteilles, extincteur.
  function chantier(sc, P) {
    const M = (c, r, m) => new T.MeshStandardMaterial({ color: c, roughness: r == null ? 0.8 : r, metalness: m || 0 });
    const box = (w, h, d, m, x, y, z, par) => { const q = new T.Mesh(new T.BoxGeometry(w, h, d), m); q.position.set(x, y, z); (par || sc).add(q); return q; };
    const W = 26, Dp = 22, H = 9;   // hangar : largeur (x), profondeur (z), hauteur
    // dalle béton + bandes de sécurité jaunes autour de l'aire de travail
    box(60, 0.2, 60, M(P.beton || "#8C8F92", 0.95), 0, -0.1, 0);
    const jaune = new T.MeshBasicMaterial({ color: P.jaune || "#F2C200" });
    for (const [w, d, x, z] of [[11, 0.12, 0, -4.6], [11, 0.12, 0, 4.6], [0.12, 9.3, -5.5, 0], [0.12, 9.3, 5.5, 0]]) box(w, 0.01, d, jaune, x, 0.006, z);
    // bardage en tôle : fond et deux côtés ; grande porte ouverte sur le port dans le mur du fond
    const tole = M(P.tole || "#5B6F80", 0.6, 0.35); tole.map = texTole("#3E4E5C", "#9FB2C2"); tole.map.repeat.set(10, 1);
    const toleC = tole.clone(); toleC.map = tole.map.clone(); toleC.map.needsUpdate = true; toleC.map.repeat.set(8, 1); TEXS.push(toleC.map);
    const zF = -Dp / 2, porteX0 = -2, porteX1 = 9, porteH = 6.5;
    box(porteX0 + W / 2, H, 0.2, tole, (-W / 2 + porteX0) / 2, H / 2, zF);
    box(W / 2 - porteX1, H, 0.2, tole, (porteX1 + W / 2) / 2, H / 2, zF);
    box(porteX1 - porteX0, H - porteH, 0.2, tole, (porteX0 + porteX1) / 2, porteH + (H - porteH) / 2, zF);
    for (const sx of [-1, 1]) box(0.2, H, Dp, toleC, sx * W / 2, H / 2, 0);
    // dehors par la porte : quai, eau du port, digue et collines
    box(14, 0.2, 5, M(P.beton || "#8C8F92", 0.95), (porteX0 + porteX1) / 2, -0.1, zF - 2.5);
    const eau = new T.Mesh(new T.PlaneGeometry(120, 60), new T.MeshStandardMaterial({ color: P.eau || "#2D5E78", roughness: 0.15, metalness: 0.2 })); eau.rotation.x = -Math.PI / 2; eau.position.set(0, -0.9, zF - 35); sc.add(eau);
    box(40, 1.2, 3, M("#7B7E80", 1), 6, -0.3, zF - 26);
    const coll = M(P.collines || "#6F8F7A", 1); coll.flatShading = true;
    [[-10, 18, 9], [8, 22, 12], [24, 16, 8]].forEach(([x, r, h]) => { const c = new T.Mesh(new T.ConeGeometry(r, h, 7), coll); c.position.set(x, h / 2 - 1, zF - 55); sc.add(c); });
    // un voilier au ponton, dehors
    const mat = box(0.08, 7, 0.08, M("#D8DCE0", 0.3, 0.5), 9, 2.6, zF - 12);
    // toit : charpente métallique (fermes) et tubes néon
    const acier = M(P.charpente || "#3A4048", 0.5, 0.5);
    box(W, 0.15, Dp, M("#2A2F35", 0.9), 0, H + 0.1, 0);
    for (let z = -Dp / 2 + 2; z < Dp / 2; z += 4) {
      box(W, 0.35, 0.18, acier, 0, H - 0.25, z);
      for (let x = -W / 2 + 3; x < W / 2 - 1; x += 6) box(0.12, 0.12, 0.12, acier, x, H - 0.6, z);
      const neon = box(3.2, 0.08, 0.16, new T.MeshBasicMaterial({ color: "#F4F7FF" }), z % 8 === 0 ? -5 : 5, H - 0.6, z);
    }
    // pont roulant jaune au-dessus du zod : deux poutres, chariot, palan, sangles
    const jauneM = M(P.pontRoulant || "#E8B100", 0.5, 0.2);
    for (const sx of [-1, 1]) box(0.35, 0.45, Dp - 1, jauneM, sx * 5.5, H - 1.3, 0);
    box(11.4, 0.5, 0.5, jauneM, 0, H - 1.0, 0.4);
    box(0.7, 0.5, 0.7, M("#2B2F33", 0.6, 0.4), 0, H - 1.55, 0.4);
    const cable = M("#1C1E20", 0.6); box(0.03, 3.6, 0.03, cable, 0, H - 3.5, 0.4);
    const crochet = new T.Mesh(new T.TorusGeometry(0.14, 0.04, 6, 12, Math.PI * 1.4), M("#C8102E", 0.5, 0.3)); crochet.position.set(0, H - 5.4, 0.4); sc.add(crochet);
    // ber : deux traverses bois sur chevalets acier, le zod repose dessus
    const bois = M(P.bois || "#8A6440", 0.85);
    const ber = new T.Group(); sc.add(ber); if (G) G.ber = ber;
    for (const z of [-1.6, 1.8]) { box(2.6, 0.22, 0.3, bois, 0, 0.62, z, ber); for (const sx of [-1, 1]) box(0.14, 0.55, 0.14, acier, sx * 1.1, 0.27, z, ber); }
    // établi et panneau d'outils, fûts, bouteilles de gaz, extincteur, palette
    box(4, 0.08, 1, M("#6B4A2B", 0.7), -9.5, 1.0, zF + 1.2);
    for (const sx of [-1, 1]) box(0.08, 1, 0.9, acier, -9.5 + sx * 1.9, 0.5, zF + 1.2);
    const panneau = M("#B8A67F", 0.9); box(4, 2, 0.06, panneau, -9.5, 2.3, zF + 0.2);
    for (let i = 0; i < 9; i++) box(0.05, 0.3 + (i % 3) * 0.12, 0.05, M(["#C8102E", "#1D58B0", "#2B2F33"][i % 3], 0.4, 0.4), -11.1 + i * 0.4, 2.4, zF + 0.27);
    const fut = new T.CylinderGeometry(0.3, 0.3, 0.9, 16);
    [["#1D58B0", -11.5, -2], ["#C8102E", -10.9, -2.5], ["#1D58B0", -11.6, -3.1]].forEach(([c, x, z]) => { const q = new T.Mesh(fut, M(c, 0.5, 0.3)); q.position.set(x, 0.45, z); sc.add(q); });
    const bout = new T.CylinderGeometry(0.15, 0.15, 1.3, 12);
    [-0.5, -0.1, 0.3].forEach(dz => { const q = new T.Mesh(bout, M("#E4570B", 0.45, 0.3)); q.position.set(11.6, 0.65, 3 + dz); sc.add(q); });
    const ext = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 0.55, 12), M("#D7261E", 0.4, 0.2)); ext.position.set(W / 2 - 0.25, 1.0, -6); sc.add(ext);
    box(1.2, 0.15, 1.0, bois, 10.5, 0.08, -3); box(1.1, 0.7, 0.9, M("#D9D2C0", 0.9), 10.5, 0.5, -3);   // palette et carton
    // pneus empilés (pare-battages de chantier)
    const pneu = new T.TorusGeometry(0.34, 0.14, 8, 16);
    for (let i = 0; i < 4; i++) { const q = new T.Mesh(pneu, M("#1A1B1D", 0.95)); q.rotation.x = Math.PI / 2; q.position.set(9.8, 0.14 + i * 0.27, 5.5); sc.add(q); }
  }
  function ouvrir() {
    if (G) fermer();
    $("m_garage").hidden = false;
    const P = ILCA.garageCouleurs || {}, cv = $("garCanvas"), W = cv.clientWidth || 600, H = cv.clientHeight || 300;
    const rd = new T.WebGLRenderer({ canvas: cv, antialias: true });
    rd.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); rd.setSize(W, H, false);
    rd.outputEncoding = T.sRGBEncoding; rd.toneMapping = T.ACESFilmicToneMapping; rd.toneMappingExposure = 0.95;
    const sc = new T.Scene(); sc.background = new T.Color(P.ciel || "#A9C7DC"); sc.fog = new T.Fog(P.ciel || "#A9C7DC", 40, 110);
    const cam = new T.PerspectiveCamera(46, W / H, 0.1, 200);
    sc.add(new T.HemisphereLight(P.lumiereHaut || "#F4F7FF", P.lumiereBas || "#6E6A62", 0.6));
    const l1 = new T.DirectionalLight(P.lumiere || "#FFF1D9", 0.9); l1.position.set(5, 8, -14); sc.add(l1);   // le jour entre par la porte
    const l2 = new T.PointLight("#F4F7FF", 0.7, 20); l2.position.set(0, 7.5, 2); sc.add(l2);               // néons au-dessus du zod
    const plateau = new T.Group(); plateau.position.y = 0.52; plateau.rotation.y = 0.35; sc.add(plateau);   // le zod sur son ber
    G = { rd, sc, cam, plateau, V: null, actif: true };
    chantier(sc, P);
    modele(); panneau();
    // glisser pour tourner autour du zod
    let glisse = null, ang = 0.75, vAng = 0.12;
    cv.onpointerdown = e => { glisse = { x: e.clientX, a: ang }; cv.setPointerCapture(e.pointerId); };
    cv.onpointermove = e => { if (glisse) { ang = glisse.a - (e.clientX - glisse.x) * 0.01; } };
    cv.onpointerup = cv.onpointercancel = () => { glisse = null; };
    const t0 = performance.now(); let tp = t0;
    const boucle = now => {
      if (!G || !G.actif) return;
      const t = (now - t0) / 1000, dt = Math.min(0.05, (now - tp) / 1000); tp = now;
      const Wc = cv.clientWidth, Hc = cv.clientHeight; if (Wc && Hc && Math.abs(cam.aspect - Wc / Hc) > 0.01) { rd.setSize(Wc, Hc, false); cam.aspect = Wc / Hc; cam.updateProjectionMatrix(); }
      if (!glisse) ang += vAng * dt;
      const V = G.V; if (V) { if (V.gyro) V.gyro.rotation.y = t * 9; V.rotH = (V.rotH || 0) + dt * 12; for (const h of V.helices) h.rotation.z = V.rotH; for (const m of V.moteurs) m.trim.rotation.x = z0Foil() ? 0 : -0.25; }
      animerPieces(dt);
      const d = (Hc > Wc ? 11 : 8.4) * Math.min(1.24, Math.max(1, (G.long || 6.5) / 7.6)); cam.position.set(Math.sin(ang) * d, 2.9 + (G.haut || 0) * 0.4, Math.cos(ang) * d); cam.lookAt(0, 1.3 + (G.haut || 0) * 0.5 + (G.ecl || 0) * 0.5, 0);
      rd.render(sc, cam); requestAnimationFrame(boucle);
    };
    requestAnimationFrame(boucle);
  }
  const z0Foil = () => G && G.haut > 0;
  // vue éclatée (chaque pièce flotte au-dessus de la coque) et pose de la nouvelle pièce, avec un petit rebond
  const ECART = { coque: 0, foils: -0.45, boudins: 0.35, avant: 0.8, sieges: 0.8, console: 1.1, moteurs: 0.5, arc: 1.7, acc: 2.1 };
  function animerPieces(dt) {
    G.ecl = (G.ecl || 0) + ((eclate ? 1 : 0) - (G.ecl || 0)) * Math.min(1, dt * 5);
    if (G.pose) { G.pose.t += dt / 0.7; if (G.pose.t >= 1) G.pose = null; }
    for (const n of Object.keys(G.V.pieces)) {
      const p = G.pose && G.pose.n === n ? G.pose.t : 1, u = 1 - p, chute = p >= 1 ? 0 : 3.2 * u * u * (1 - 0.35 * Math.sin(p * Math.PI));
      G.V.pieces[n].position.y = (ECART[n] || 0) * G.ecl + chute;
    }
  }
  function fermer() {
    if (!G) return;
    G.actif = false;
    G.sc.traverse(q => { if (q.geometry) q.geometry.dispose(); });
    TEXS.forEach(t => t.dispose()); TEXS = [];
    G.rd.dispose(); G = null;
    $("m_garage").hidden = true;
  }
  $("bAccGarage").onclick = ouvrir;
  $("bGarFermer").onclick = async () => { const r = ILCA.garageRetour; ILCA.garageRetour = null; await fermer(); if (r) r(); };   // ouvert depuis l'équipe technique : on y revient
  $("bGarOrigine").onclick = () => { ST.zod = null; ST.sauverZod(); sauver(cfg()); panneau(); modele(); };
  $("bGarEclate").onclick = () => { eclate = !eclate; $("bGarEclate").classList.toggle("on", eclate); };
  $("bGarEssai").onclick = () => {
    fermer();
    const C = ST.course || {};
    ILCA.ui.lancer(Object.assign({}, C, { mode: "regate", serie: "ILCA 6", zodSolo: true, flotte: Math.max(5, Math.min(8, C.flotte || 6)), format: "flotte", jeu: "", manchesEau: 1, equipes: 0 }));
    setTimeout(() => ILCA.partie && ILCA.partie.bandeau && ILCA.partie.bandeau(tr("Ton zod : suis la régate, siffle les bots, fais des figures en l'air."), "info"), 1500);
  };
  ILCA.garage = { ouvrir, fermer };
})();
