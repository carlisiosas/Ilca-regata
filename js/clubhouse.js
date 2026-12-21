// Club-house sur l'eau (Charles 21/12) : un ponton où sont amarrés les bateaux de tous les membres du club,
// chacun avec sa série et ses skins ; au bout du ponton, le club-house avec sa vitrine de coupes et sa plaque.
// Sans club : ton bateau et ceux de tes copains. Serveur : POST /club (ton bateau), GET /club?nom= (les bateaux du club).
// Une petite scène à part, créée à l'ouverture et libérée à la fermeture (rien ne tourne en course).
// Couleurs : data/palette.js ILCA.clubHouse.
(function () {
  const ILCA = window.ILCA, T = window.THREE, ST = ILCA.stock, $ = id => document.getElementById(id);
  let CH = null, TEXS = [];
  const en = () => ST.profil.langue === "en";
  const LONGUEURS = { "Nacra 17": 5.25, J70: 6.9, J80: 8, iQFoil: 2.5, "Formula Kite": 1.6, "470": 4.7, AC40: 12.1, AC75: 20.7, F50: 15 };
  const LARGEURS = { "Nacra 17": 2.6, J70: 2.3, J80: 2.5, iQFoil: 0.9, "Formula Kite": 0.6, "470": 1.7, AC40: 3.4, AC75: 5, F50: 8.8 };

  function coupe(mat, h) {
    // profil d'une coupe (tourné) : socle, pied, vasque, lèvre
    const p = [[0, 0], [0.16, 0], [0.16, 0.05], [0.1, 0.07], [0.1, 0.1], [0.035, 0.13], [0.03, 0.3], [0.06, 0.34], [0.13, 0.4], [0.17, 0.5], [0.18, 0.6], [0.165, 0.61], [0, 0.6]]
      .map(([x, y]) => new T.Vector2(x, y * h));
    const g = new T.Group(), m = new T.Mesh(new T.LatheGeometry(p, 20), mat); g.add(m);
    for (const sx of [-1, 1]) {   // anses
      const a = new T.Mesh(new T.TorusGeometry(0.075 * h, 0.012, 6, 14, Math.PI * 1.2), mat);
      a.position.set(sx * 0.19, 0.47 * h, 0); a.rotation.z = sx > 0 ? -Math.PI * 0.6 : Math.PI * 1.6; g.add(a);
    }
    return g;
  }
  // plaque (fond plein) ou étiquette (pastille sombre arrondie) : une ou deux lignes
  function texte(lignes, o) {
    o = o || {}; const W = o.w || 1024, H = o.h || 220, c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d"), P = ILCA.clubHouse || {};
    if (o.fond !== false) { x.fillStyle = o.fond || P.plaque || "#1F3A2E"; x.fillRect(0, 0, W, H); x.strokeStyle = o.encre || P.plaqueTexte || "#E6C36A"; x.lineWidth = 8; x.strokeRect(14, 14, W - 28, H - 28); }
    else { x.fillStyle = P.etiquette || "rgba(15,20,26,.62)"; const r = H / 2; x.beginPath(); x.moveTo(r, 0); x.arcTo(W, 0, W, H, r); x.arcTo(W, H, 0, H, r); x.arcTo(0, H, 0, 0, r); x.arcTo(0, 0, W, 0, r); x.fill(); }
    x.fillStyle = o.encre || P.plaqueTexte || "#E6C36A"; x.textAlign = "center";
    x.font = "600 " + Math.round(H * 0.34) + "px -apple-system, system-ui, sans-serif"; x.fillText(lignes[0], W / 2, H * (lignes[1] ? 0.48 : 0.62));
    if (lignes[1]) { x.font = Math.round(H * 0.2) + "px -apple-system, system-ui, sans-serif"; x.globalAlpha = 0.85; x.fillText(lignes[1], W / 2, H * 0.8); }
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; TEXS.push(t); return t;
  }
  // mer de la marina : petites vagues (somme de sinus) dans le shader, reflet du ciel selon l'angle, reflet du soleil
  const ONDES = [[0.07, 9, 0.3, 1.1], [0.05, 6.5, 1.9, 1.4], [0.035, 4.2, 4.0, 1.9], [0.02, 2.6, 2.6, 2.6]];   // amplitude (m), longueur (m), direction (rad), vitesse
  function hauteurEau(x, z, t) { let y = 0; for (const [a, L, d, w] of ONDES) y += a * Math.sin((x * Math.cos(d) + z * Math.sin(d)) * 2 * Math.PI / L + t * w); return y; }
  function mer(P) {
    const g = new T.PlaneGeometry(260, 260, 160, 160); g.rotateX(-Math.PI / 2);
    const u = { uT: { value: 0 }, uProf: { value: new T.Color(P.merProfond || "#0E3B52") }, uCiel: { value: new T.Color(P.merCiel || "#9CC7E0") },
      uSol: { value: new T.Vector3(0.5, 0.55, -0.65).normalize() }, uCam: { value: new T.Vector3() }, uBrume: { value: new T.Color(P.brume || "#CFE2EE") } };
    const f3 = v => v.toFixed(3), decl = ONDES.map(o => "vec4(" + o.map(f3).join(",") + ")");
    const m = new T.ShaderMaterial({ uniforms: u,
      vertexShader: "uniform float uT;varying vec3 vP;varying vec3 vN;\n" +
        "void main(){vec4 O[4];O[0]=" + decl[0] + ";O[1]=" + decl[1] + ";O[2]=" + decl[2] + ";O[3]=" + decl[3] + ";\n" +
        "vec3 p=(modelMatrix*vec4(position,1.)).xyz;float y=0.,dx=0.,dz=0.;for(int i=0;i<4;i++){vec4 o=O[i];vec2 d=vec2(cos(o.z),sin(o.z));float k=6.2832/o.y;float ph=dot(p.xz,d)*k+uT*o.w;y+=o.x*sin(ph);float c=o.x*k*cos(ph);dx+=c*d.x;dz+=c*d.y;}\n" +
        "p.y+=y;vP=p;vN=normalize(vec3(-dx,1.,-dz));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}",
      fragmentShader: "uniform vec3 uProf,uCiel,uCam,uSol,uBrume;varying vec3 vP;varying vec3 vN;\n" +
        "void main(){vec3 n=normalize(vN+vec3(.05*sin(vP.x*3.1+vP.z*1.7),0.,.05*cos(vP.z*2.9-vP.x*1.3)));vec3 v=normalize(uCam-vP);float f=.04+.96*pow(1.-max(dot(n,v),0.),5.);\n" +
        "vec3 c=mix(uProf,uCiel,clamp(f*1.4,0.,1.));vec3 r=reflect(-v,n);c+=vec3(1.,.95,.85)*pow(max(dot(r,uSol),0.),220.)*2.2;\n" +
        "float d=length(vP.xz-uCam.xz);c=mix(c,uBrume,smoothstep(40.,125.,d));gl_FragColor=vec4(c,1.);}" });
    return { me: new T.Mesh(g, m), u };
  }

  // bateaux du club (serveur) ; hors ligne : seulement le mien
  const urlClub = q => ILCA.partie && ILCA.partie.urlHttp ? ILCA.partie.urlHttp("/club" + (q || "")) : null;
  function maVitrine() {
    const p = ST.profil, tr = ST.trophees || [], v = ST.visuelJoueur();
    return { nom: p.nom, club: p.club || "", code: p.compte && p.compte.code, vit: { serie: (ST.course && ST.course.serie) || p.serie || "ILCA 6", skin: v.skin, gilet: p.gilet, numero: p.numero, nation: p.nation },
      coupes: { o: tr.filter(q => q.p === 1).length, a: tr.filter(q => q.p === 2).length, b: tr.filter(q => q.p === 3).length } };
  }
  function envoyerVitrine() {
    const u = urlClub(), p = ST.profil; if (!u || !p.pseudoChoisi || !p.nom || p.nom === "Moi") return Promise.resolve();
    return fetch(u, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(maVitrine()) }).catch(() => {});
  }
  async function chargerMembres() {
    const p = ST.profil, copains = ILCA.partie && ILCA.partie.copains ? ILCA.partie.copains() : [];
    let L = [];
    const u = urlClub(p.club ? "?nom=" + encodeURIComponent(p.club) : "?noms=" + encodeURIComponent([p.nom].concat(copains).join(",")));
    if (u) try {
      await envoyerVitrine();
      const r = await fetch(u, { signal: AbortSignal.timeout ? AbortSignal.timeout(6000) : undefined }); const j = await r.json(); L = (j.membres || []).filter(m => m && m.vit);
    } catch (e) { L = []; }
    return L;
  }

  function ouvrir() {
    if (CH) fermer();
    const P = ILCA.clubHouse || {}, cv = $("clubCanvas"), p = ST.profil;
    $("m_club").hidden = false;
    const W = cv.clientWidth || 600, H = cv.clientHeight || 300;
    const rd = new T.WebGLRenderer({ canvas: cv, antialias: true });
    rd.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); rd.setSize(W, H, false);
    rd.outputEncoding = T.sRGBEncoding; rd.toneMapping = T.ACESFilmicToneMapping; rd.toneMappingExposure = 0.95;
    const sc = new T.Scene(); sc.background = new T.Color(P.ciel || "#B9D7EA"); sc.fog = new T.Fog(P.brume || "#CFE2EE", 60, 150);
    const cam = new T.PerspectiveCamera(46, W / H, 0.1, 400);
    sc.add(new T.HemisphereLight(P.cielHaut || "#DDEBFA", P.cielBas || "#4E6B5C", 0.75));
    const sol = new T.DirectionalLight(P.soleil || "#FFF1D9", 1.05); sol.position.set(30, 40, 35); sc.add(sol);
    const M = mer(P); sc.add(M.me);
    // collines au loin et rive sous le club-house
    const colline = new T.MeshStandardMaterial({ color: P.collines || "#6F8F7A", roughness: 1, flatShading: true });
    [[-70, -95, 26, 14], [-30, -110, 34, 20], [25, -105, 30, 15], [70, -95, 24, 11], [-110, -60, 22, 10], [115, -70, 26, 12]].forEach(([x, z, r, h]) => { const c = new T.Mesh(new T.ConeGeometry(r, h, 7), colline); c.position.set(x, h / 2 - 1, z); sc.add(c); });
    const rive = new T.Mesh(new T.BoxGeometry(40, 1.2, 14), new T.MeshStandardMaterial({ color: P.rive || "#B9A98A", roughness: 1 })); rive.position.set(-30, 0.2, -18); sc.add(rive);
    const herbe = new T.Mesh(new T.BoxGeometry(40, 0.1, 12), new T.MeshStandardMaterial({ color: P.herbe || "#7D9A5E", roughness: 1 })); herbe.position.set(-30, 0.85, -19); sc.add(herbe);

    // club-house : bardage blanc, grandes baies, toit sombre, terrasse avec la vitrine de coupes
    const bois = new T.MeshStandardMaterial({ color: P.ponton || "#9C7A55", roughness: 0.85 });
    const bard = new T.MeshStandardMaterial({ color: P.bardage || "#F1EEE6", roughness: 0.8 });
    const toitM = new T.MeshStandardMaterial({ color: P.toit || "#3C434B", roughness: 0.7 });
    const vitreM = new T.MeshStandardMaterial({ color: P.vitre || "#2C4A5E", roughness: 0.1, metalness: 0.3, emissive: P.vitreLueur || "#1A2C38", emissiveIntensity: 0.6 });
    const bat = new T.Group(); bat.position.set(-19, 0.8, -14); sc.add(bat);
    const corps = new T.Mesh(new T.BoxGeometry(14, 4.2, 8), bard); corps.position.y = 2.1; bat.add(corps);
    const toitG = new T.CylinderGeometry(1, 1, 15, 3); toitG.rotateZ(Math.PI / 2); const toit = new T.Mesh(toitG, toitM); toit.rotation.x = Math.PI / 6; toit.scale.set(1, 1.15, 4.9); toit.position.y = 4.2 + 0.55; bat.add(toit);
    for (let i = 0; i < 3; i++) { const b = new T.Mesh(new T.PlaneGeometry(3.2, 2.4), vitreM); b.position.set(-4.4 + i * 4.4, 1.6, 4.01); bat.add(b); }
    const titre = p.club || ((en() ? "Club house of " : "Club-house de ") + (p.nom || ""));
    const plq = new T.Mesh(new T.PlaneGeometry(6, 1.1), new T.MeshStandardMaterial({ map: texte([titre, (p.nation || "") + " " + (p.numero || "")]), roughness: 0.5 })); plq.position.set(0, 3.5, 4.02); bat.add(plq);
    const terr = new T.Mesh(new T.BoxGeometry(14, 0.2, 5), bois); terr.position.set(0, 0.1, 6.5); bat.add(terr);
    for (const px of [-6.6, -2.2, 2.2, 6.6]) for (const pz of [4.4, 8.8]) { const pi = new T.Mesh(new T.CylinderGeometry(0.12, 0.14, 2, 8), bois); pi.position.set(px, -0.9, pz); bat.add(pi); }   // pilotis : la terrasse avance sur l'eau
    // mât de pavillon du club
    const mt = new T.Mesh(new T.CylinderGeometry(0.05, 0.07, 9, 8), bard); mt.position.set(8, 4.5, 6); bat.add(mt);
    const pav = new T.Mesh(new T.PlaneGeometry(2, 1.2), new T.MeshStandardMaterial({ map: texte([(p.club || "ILCA").slice(0, 12)], { w: 512, h: 300, fond: P.pavillon || "#1F4FB8", encre: "#FFFFFF" }), side: T.DoubleSide, roughness: 0.8 }));
    pav.geometry.translate(1, 0, 0); pav.position.set(8.05, 8.3, 6); bat.add(pav);
    // vitrine sur la terrasse : coupes sur trois étagères derrière une vitre
    const vit = new T.Group(); vit.position.set(0, 0.2, 7.4); bat.add(vit);
    const meuble = new T.MeshStandardMaterial({ color: P.etagere || "#4A2F1B", roughness: 0.55 });
    const fondV = new T.Mesh(new T.BoxGeometry(6.6, 2.6, 0.1), meuble); fondV.position.set(0, 1.3, -0.45); vit.add(fondV);
    for (const y of [0.05, 0.95, 1.8]) { const e = new T.Mesh(new T.BoxGeometry(6.6, 0.08, 0.9), meuble); e.position.set(0, y, 0); vit.add(e); }
    const chapeau = new T.Mesh(new T.BoxGeometry(6.8, 0.12, 1.05), meuble); chapeau.position.y = 2.66; vit.add(chapeau);
    const verre = new T.Mesh(new T.BoxGeometry(6.7, 2.6, 0.95), new T.MeshStandardMaterial({ color: "#DDEEF6", transparent: true, opacity: 0.12, roughness: 0.05, depthWrite: false })); verre.position.y = 1.3; vit.add(verre);
    const mats = { 1: new T.MeshStandardMaterial({ color: P.or || "#D9A93A", metalness: 0.45, roughness: 0.28, emissive: P.or || "#D9A93A", emissiveIntensity: 0.1 }),
      2: new T.MeshStandardMaterial({ color: P.argent || "#C9CED3", metalness: 0.45, roughness: 0.25, emissive: P.argent || "#C9CED3", emissiveIntensity: 0.08 }),
      3: new T.MeshStandardMaterial({ color: P.bronze || "#A8693A", metalness: 0.45, roughness: 0.3, emissive: P.bronze || "#A8693A", emissiveIntensity: 0.08 }) };
    const tr = (ST.trophees || []).slice().sort((a, b) => a.p - b.p).slice(0, 27), parEt = 9;
    tr.forEach((q, i) => {
      const k = Math.floor(i / parEt), n = i % parEt, y = [1.84, 0.99, 0.09][k];
      const x = (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 0.7;
      const c = coupe(mats[q.p], (q.p === 1 ? 1.25 : q.p === 2 ? 1.05 : 0.9) * 1.1); c.position.set(x, y, 0); c.rotation.y = (i * 0.7) % 1 - 0.5; vit.add(c);
    });

    // ponton flottant, un catway par bateau ; les bateaux sont amarrés côté large, bien visibles de profil
    const pontonG = new T.Group(); sc.add(pontonG);
    const BATEAUX = []; let xCur = 0;
    const vues = [{ type: "club", x: -19, cible: new T.Vector3(-19, 2.6, -8), dist: 15 }];
    function amarrer(m, i) {
      const serie = m.vit.serie || "ILCA 6", lg = LONGUEURS[serie] || 4.2, la = LARGEURS[serie] || 1.4;
      const x = xCur + lg / 2; xCur += lg + 2.4;
      const z = 1.4 + la / 2 + 0.35;
      const o = Object.assign({}, m.moi ? ST.visuelJoueur() : Object.assign({ skin: m.vit.skin, gilet: m.vit.gilet, numero: m.vit.numero, nation: m.vit.nation }, ST.drapeau(m.vit.nation || "FRA")), { serie, id: 100 + i });
      let V; try { V = ILCA.rendu.modeleVitrine(sc, o); } catch (e) { return; }
      const s = ILCA.sim.nouveauBateau({ serie, x: 0, z: 0, cap: Math.PI / 2, v: 0 });
      s.TWA = 50; s.AWA = 35; s.coteBome = 1; s.bome = 0.35;
      try { ILCA.rendu.poserVitrine(V, s, 0); } catch (e) {}
      const g = new T.Group(); g.add(V.root); V.root.position.set(0, 0, 0); g.position.set(x, 0, z); sc.add(g);
      // nom et série au-dessus du bateau
      const elo = m.elo != null ? "Elo " + m.elo + " · " : "";
      const sp = new T.Sprite(new T.SpriteMaterial({ map: texte([m.moi ? (m.nom || "Moi") + (en() ? " (you)" : " (toi)") : m.nom, elo + serie], { w: 640, h: 170, fond: false, encre: "#FFFFFF" }), depthTest: false, transparent: true }));
      sp.scale.set(3.4, 0.9, 1); sp.position.set(0, serie === "Formula Kite" ? 2.4 : 3.1, 0); sp.renderOrder = 5; g.add(sp);
      BATEAUX.push({ g, V, x, z, lg, ph: i * 1.7 });
      vues.push({ type: "bateau", m, x, cible: new T.Vector3(x, 2.2, z - 0.5), dist: Math.max(7.5, lg * 1.15 + 4.5) });
    }
    function construirePonton() {
      const L = Math.max(14, xCur + 2), pl = new T.Mesh(new T.BoxGeometry(L + 14, 0.28, 2.6), bois); pl.position.set(L / 2 - 7, 0.25, 0); pontonG.add(pl);
      const flot = new T.MeshStandardMaterial({ color: P.flotteur || "#5D646B", roughness: 0.9 });
      for (let x = -13; x < L + 4; x += 4) { const f = new T.Mesh(new T.BoxGeometry(1.2, 0.4, 2.4), flot); f.position.set(x, 0.02, 0); pontonG.add(f); }
      for (const b of BATEAUX) {
        const lz = b.z + 0.9; const cw = new T.Mesh(new T.BoxGeometry(0.7, 0.22, lz), bois); cw.position.set(b.x - b.lg / 2 - 1.1, 0.22, lz / 2 + 0.6); pontonG.add(cw);
        const bitte = new T.Mesh(new T.CylinderGeometry(0.08, 0.1, 0.35, 8), flot); bitte.position.set(b.x, 0.5, 1.15); pontonG.add(bitte);
      }
      const passerelle = new T.Mesh(new T.BoxGeometry(2, 0.2, 9.5), bois); passerelle.position.set(-12, 0.55, -5.5); pontonG.add(passerelle);
    }

    let iVue = 0, camX = vues[0].x, glisse = null, aGlisse = false;
    const legende = () => {
      const v = vues[iVue], n = BATEAUX.length;
      $("clubTitre").textContent = titre;
      if (v.type === "club") {
        const nbOr = tr.filter(q => q.p === 1).length;
        $("clubTxt").textContent = (tr.length ? tr.length + " " + (en() ? "trophies" : "coupes") + " · " + nbOr + " " + (en() ? "wins" : "victoires") : (en() ? "Win podiums to fill the trophy case" : "Gagne des podiums pour remplir la vitrine"))
          + " · " + n + " " + (en() ? (n > 1 ? "boats" : "boat") : (n > 1 ? "bateaux" : "bateau")) + (p.club ? "" : " · " + (en() ? "join a club in your Profile to moor your boats together" : "rejoins un club dans le Profil pour amarrer vos bateaux ensemble"));
      } else {
        const m = v.m, nbS = String(m.vit.skin || "").split(",").filter(Boolean).length, c = m.coupes || {};
        $("clubTxt").textContent = m.nom + " · " + m.vit.serie + (m.elo != null ? " · Elo " + m.elo : "") + " · " + nbS + " skin" + (nbS > 1 ? "s" : "")
          + ((c.o || c.a || c.b) ? " · " + (en() ? "podiums " : "podiums ") + (c.o || 0) + "/" + (c.a || 0) + "/" + (c.b || 0) : "");
      }
      $("bClubPrec").disabled = iVue === 0; $("bClubSuiv").disabled = iVue >= vues.length - 1;
    };
    const aller = d => { iVue = Math.max(0, Math.min(vues.length - 1, iVue + d)); legende(); };
    $("bClubPrec").onclick = () => aller(-1); $("bClubSuiv").onclick = () => aller(1);
    // glisser au doigt : on longe le ponton ; au lâcher on se cale sur le bateau le plus proche
    cv.onpointerdown = e => { glisse = { x: e.clientX, cx: camX }; aGlisse = false; cv.setPointerCapture && cv.setPointerCapture(e.pointerId); };
    cv.onpointermove = e => { if (!glisse) return; const d = e.clientX - glisse.x; if (Math.abs(d) > 6) aGlisse = true; camX = glisse.cx - d * 0.05; };
    cv.onpointerup = cv.onpointercancel = () => { if (!glisse) return; glisse = null; if (aGlisse) { let b = 0; vues.forEach((v, i) => { if (Math.abs(v.x - camX) < Math.abs(vues[b].x - camX)) b = i; }); iVue = b; legende(); } };

    let actif = true; const t0 = performance.now(); let tPrec = t0;
    const cibleCam = new T.Vector3(), posCam = new T.Vector3(), regard = new T.Vector3().copy(vues[0].cible);
    cam.position.set(vues[0].x + 2, 3.4, vues[0].cible.z + vues[0].dist);
    const boucle = now => {
      if (!actif) return;
      const t = (now - t0) / 1000, dt = Math.min(0.05, (now - tPrec) / 1000); tPrec = now;
      const Wc = cv.clientWidth, Hc = cv.clientHeight; if (Wc && Hc && Math.abs(cam.aspect - Wc / Hc) > 0.01) { rd.setSize(Wc, Hc, false); cam.aspect = Wc / Hc; cam.updateProjectionMatrix(); }
      const v = vues[iVue]; if (!glisse) camX += (v.x - camX) * Math.min(1, dt * 3);
      const dist = glisse ? 15 : v.dist;
      cibleCam.set(camX, v.cible.y, glisse ? 0.5 : v.cible.z);
      posCam.set(camX + Math.sin(t * 0.12) * 1.6 + 2.2, 3.4 + Math.sin(t * 0.17) * 0.3, cibleCam.z + dist);
      cam.position.lerp(posCam, Math.min(1, dt * 3)); regard.lerp(cibleCam, Math.min(1, dt * 4)); cam.lookAt(regard);
      M.u.uT.value = t; M.u.uCam.value.copy(cam.position);
      for (const b of BATEAUX) {   // amarrés, ils bougent avec les petites vagues
        const y = hauteurEau(b.x, b.z, t), yA = hauteurEau(b.x + 1.2, b.z, t), yL = hauteurEau(b.x, b.z + 0.6, t);
        b.g.position.y = y + 0.02; b.g.rotation.z = Math.atan2(yA - y, 1.2) * 0.8; b.g.rotation.x = -Math.atan2(yL - y, 0.6) * 0.5 + Math.sin(t * 0.7 + b.ph) * 0.015;
      }
      pav.rotation.y = Math.sin(t * 1.3) * 0.18;
      rd.render(sc, cam); requestAnimationFrame(boucle);
    };
    CH = { rd, sc, BATEAUX, stop: () => { actif = false; } };
    requestAnimationFrame(boucle);
    // mon bateau tout de suite, puis ceux du club quand le serveur répond
    amarrer(Object.assign({ moi: true, elo: null }, maVitrine()), 0); construirePonton(); legende();
    $("clubTxt").textContent = en() ? "Loading the club boats…" : "Chargement des bateaux du club…";
    const ici = CH;
    chargerMembres().then(L => {
      if (CH !== ici) return;
      const k = (p.nom || "").toLowerCase(), moi = L.find(m => m.nom.toLowerCase() === k), autres = L.filter(m => m.nom.toLowerCase() !== k).slice(0, 15);
      if (moi && moi.elo != null) vues[1].m.elo = moi.elo;
      if (autres.length) {
        pontonG.children.slice().forEach(q => { pontonG.remove(q); q.geometry && q.geometry.dispose(); });
        autres.forEach((m, i) => amarrer(m, i + 1)); construirePonton();
      }
      legende();
    });
  }
  function fermer() {
    if (!CH) return;
    CH.stop();
    for (const b of CH.BATEAUX) if (ILCA.rendu.retirerFeux) ILCA.rendu.retirerFeux(b.V.root);
    CH.sc.traverse(q => { if (q.geometry) q.geometry.dispose(); });
    TEXS.forEach(t => t.dispose()); TEXS = [];
    CH.rd.dispose(); CH = null;
    $("m_club").hidden = true;
  }
  ILCA.clubHouse$ = { ouvrir, fermer, envoyerVitrine };
  for (const id of ["bClubHouse", "bAccClub"]) if ($(id)) $(id).onclick = ouvrir;
  $("bClubFermer") && ($("bClubFermer").onclick = fermer);
})();
