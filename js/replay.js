// =====================================================================
// REPLAY, TRACES ET FANTÔMES
// Enregistre toute la flotte à 5 Hz pendant la course, puis permet de
// revoir la course en 3D (suivre n'importe quel bateau, ralenti / accéléré)
// ou les traces vues du dessus. Le fantôme du contre-la-montre est la
// trace du meilleur temps (2 Hz), rejouée sur le temps de course.
// =====================================================================
(function () {
  const ILCA = window.ILCA, R = ILCA.rendu, S = ILCA.sim, ST = ILCA.stock;
  const $ = id => document.getElementById(id);
  const K = 17;   // valeurs par bateau et par image
  const lerp = (a, b, t) => a + (b - a) * t;
  const lerpA = (a, b, t) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * t; };

  function creer(j) { return { images: [], prochain: 0, n: j.flotte.length }; }
  function noter(j) {
    const r = j.rec; if (!r || j.t < r.prochain) return;
    r.prochain = j.t + 0.2;
    const d = new Float32Array(r.n * K);
    j.flotte.forEach((e, i) => {
      const s = e.s, o = i * K, f = s.forme || { depth: 0.1, twist: 8 };
      d[o] = s.x; d[o + 1] = s.z; d[o + 2] = s.cap; d[o + 3] = s.th; d[o + 4] = s.coteBome; d[o + 5] = s.bomeVis; d[o + 6] = s.barre;
      d[o + 7] = s.AWA || 0; d[o + 8] = s.v; d[o + 9] = s.chavire ? 1 : 0; d[o + 10] = s.ecoute; d[o + 11] = s.bras;
      d[o + 12] = f.depth; d[o + 13] = f.twist; d[o + 14] = s.incidence || 0; d[o + 15] = s.pente || 0; d[o + 16] = s.TWS || 0;
    });
    const C = j.C;
    r.images.push({ t: j.t, ct: C ? C.t : null, pav: C ? C.pavillons.slice() : [], etat: C ? C.etat : "", legs: j.flotte.map(e => e.P ? e.P.i : 0), d });
    if (r.images.length > 30000) r.images.splice(0, 5000);   // garde ~1 h 40
  }
  function deballer(d, o, reg, s) {
    s = s || { forme: { draft: 0.45 } };
    s.x = d[o]; s.z = d[o + 1]; s.cap = d[o + 2]; s.th = d[o + 3]; s.coteBome = d[o + 4]; s.bomeVis = d[o + 5]; s.barre = d[o + 6];
    s.AWA = d[o + 7]; s.v = d[o + 8]; s.chavire = d[o + 9] ? 1 : 0; s.ecoute = d[o + 10]; s.bras = d[o + 11];
    s.forme.depth = d[o + 12]; s.forme.twist = d[o + 13]; s.incidence = d[o + 14]; s.pente = d[o + 15]; s.TWS = d[o + 16];
    s.reg = reg; s.position = reg.position; s.choc = 0; s.vx = Math.sin(s.cap) * s.v; s.vz = -Math.cos(s.cap) * s.v; s.sog = s.v;
    return s;
  }
  function interpoler(a, b, t, i, reg, s) {
    s = deballer(a.d, i * K, reg, s);
    if (!b || b.t === a.t) return s;
    const u = (t - a.t) / (b.t - a.t), o = i * K, d = b.d;
    s.x = lerp(s.x, d[o], u); s.z = lerp(s.z, d[o + 1], u); s.cap = lerpA(s.cap, d[o + 2], u); s.th = lerp(s.th, d[o + 3], u);
    s.bomeVis = lerp(s.bomeVis, d[o + 5], u); s.barre = lerp(s.barre, d[o + 6], u); s.AWA = lerp(s.AWA, d[o + 7], u); s.v = lerp(s.v, d[o + 8], u);
    if (Math.sign(d[o + 4]) !== Math.sign(s.coteBome) && u > 0.5) s.coteBome = d[o + 4];
    return s;
  }

  // Fantôme : trace [t, x, z, cap, gîte, côté bôme, bôme, v, écoute] à 2 Hz, sur le temps de course
  function etatFantome(tr, ct, s) {
    if (!tr || ct < tr[0][0] || ct > tr[tr.length - 1][0]) return null;
    let lo = 0, hi = tr.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (tr[m][0] <= ct) lo = m; else hi = m; }
    const a = tr[lo], b = tr[hi], u = b[0] > a[0] ? (ct - a[0]) / (b[0] - a[0]) : 0;
    s = s || { forme: { depth: 0.1, twist: 8, draft: 0.45 }, reg: { cunningham: 0.3, bordure: 0.5, halebas: 0.5, derive: 1, position: 0 }, bras: 0.8, incidence: 22, barre: 0, AWA: 0, pente: 0, choc: 0, chavire: 0, TWS: 12 };
    s.x = lerp(a[1], b[1], u); s.z = lerp(a[2], b[2], u); s.cap = lerpA(a[3], b[3], u); s.th = lerp(a[4], b[4], u);
    s.coteBome = u < 0.5 ? a[5] : b[5]; s.bomeVis = lerp(a[6], b[6], u); s.v = lerp(a[7], b[7], u); s.ecoute = lerp(a[8], b[8], u);
    s.vx = Math.sin(s.cap) * s.v; s.vz = -Math.cos(s.cap) * s.v; s.position = 0;
    return s;
  }

  // ---------------- Lecture ----------------
  let L = null;   // lecture en cours
  function ouvrir(j) {
    const r = j.rec; if (!r || r.images.length < 2) return false;
    const imgs = r.images;
    L = { j, imgs, t: imgs[0].t, lect: true, vit: 1, suivi: 0, traces: false, etats: j.flotte.map(() => null), Cx: Object.create(j.C || {}) };
    // on démarre au signal d'attention ou 30 s avant le départ
    const i0 = imgs.findIndex(im => im.ct != null && im.ct > -30);
    if (i0 > 0) L.t = imgs[i0].t;
    document.body.classList.add("replay"); document.body.classList.remove("menu");
    $("rep").hidden = false;
    const sel = $("rSuivi"); sel.innerHTML = "";
    j.flotte.forEach((e, i) => { const o = document.createElement("option"); o.value = i; o.textContent = (e.joueur ? "★ " : "") + e.nation + " " + e.numero; sel.appendChild(o); });
    sel.value = 0;
    majBoutons();
    return true;
  }
  function fermer() {
    if (!L) return;
    L = null; document.body.classList.remove("replay"); $("rep").hidden = true; $("traces").hidden = true;
    ILCA.ui.apresReplay();
  }
  function majBoutons() {
    $("rPlay").textContent = L.lect ? "⏸" : "▶"; $("rVit").textContent = "×" + L.vit;
    $("rTraces").classList.toggle("on", L.traces); $("traces").hidden = !L.traces;
    $("rDrone").classList.toggle("on", !!L.drone);
  }
  $("rPlay").onclick = () => { if (L) { L.lect = !L.lect; majBoutons(); } };
  $("rVit").onclick = () => { if (L) { L.vit = { 1: 2, 2: 4, 4: 8, 8: 16, 16: 0.5, 0.5: 1 }[L.vit] || 1; majBoutons(); } };
  $("rSuivi").onchange = e => { if (L) L.suivi = +e.target.value; };
  $("rTraces").onclick = () => { if (L) { L.traces = !L.traces; majBoutons(); } };
  // caméra drone (Charles série 13) : tourne lentement autour du bateau suivi, monte et descend, toujours cadrée sur lui
  $("rDrone").onclick = () => { if (L) { L.drone = !L.drone; L.dYaw = null; majBoutons(); } };
  function cameraDrone(sv, dtR) {
    const D = ILCA.droneReplay || { rayon: [28, 60], hauteur: [9, 32], vitesse: 0.09, fov: 48 };
    if (L.dYaw == null) { L.dYaw = (sv.cap || 0) + Math.PI * 0.75; L.dT = 0; }
    L.dT += dtR; L.dYaw += D.vitesse * dtR;
    const k = 0.5 + 0.5 * Math.sin(L.dT * 0.11), r = D.rayon[0] + (D.rayon[1] - D.rayon[0]) * k, h = D.hauteur[0] + (D.hauteur[1] - D.hauteur[0]) * (0.5 + 0.5 * Math.sin(L.dT * 0.07 + 1));
    return { pos: { x: sv.x + Math.sin(L.dYaw) * r, y: h, z: sv.z - Math.cos(L.dYaw) * r }, look: { x: sv.x, y: 1.5, z: sv.z }, fov: D.fov, plan: "drone" };
  }
  $("rQuit").onclick = fermer;
  $("rPos").addEventListener("input", e => { if (!L) return; const a = L.imgs[0].t, b = L.imgs[L.imgs.length - 1].t; L.t = a + (b - a) * e.target.value / 1000; });

  function image(dt) {
    const j = L.j, imgs = L.imgs, t0 = imgs[0].t, t1 = imgs[imgs.length - 1].t;
    if (L.lect) { L.t += dt * L.vit; if (L.t >= t1) { L.t = t1; L.lect = false; majBoutons(); } }
    let lo = 0, hi = imgs.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (imgs[m].t <= L.t) lo = m; else hi = m; }
    const a = imgs[lo], b = imgs[hi];
    j.flotte.forEach((e, i) => { L.etats[i] = interpoler(a, b, L.t, i, e.s.reg, L.etats[i]); });
    const Cx = L.Cx; Cx.pavillons = a.pav; Cx.etat = a.etat; Cx.t = a.ct;
    const sv = L.etats[L.suivi];
    const autres = j.flotte.map((e, i) => ({ V: e.joueur ? null : e.V, s: L.etats[i] })).filter(x => x.V);
    const moi = L.etats[0];
    R.maj(sv, L.t, L.lect ? dt * L.vit : 0, { aide: false, vue: L.drone ? 3 : ST.options.vue, tv: L.drone ? cameraDrone(sv, dt) : null, mer: ST.options.mer, orbite: ILCA.partie.orbite, course: j.C ? Cx : null, fiche: { i: a.legs[L.suivi] || 0 }, joueur: moi, autres, visuelCible: L.suivi === 0 ? null : j.flotte[L.suivi].V, ventA: j.vent.a });
    $("rPos").value = Math.round((L.t - t0) / Math.max(1, t1 - t0) * 1000);
    $("repT").textContent = a.ct != null ? ILCA.partie.fmtT(a.ct) : ILCA.partie.fmtT(L.t - t0);
    if (L.traces) dessinerTraces(lo);
  }

  // Traces vues du dessus jusqu'à l'instant du replay
  function dessinerTraces(iMax) {
    const cv = $("traces"), x = cv.getContext("2d"), j = L.j, imgs = L.imgs;
    const W = cv.width = cv.clientWidth * (window.devicePixelRatio || 1), H = cv.height = cv.clientHeight * (window.devicePixelRatio || 1);
    const pts = [];
    if (j.C) for (const k in j.C.mk) pts.push(j.C.mk[k]);
    for (let i = 0; i < imgs.length; i += 10) for (let b = 0; b < j.flotte.length; b++) pts.push({ x: imgs[i].d[b * K], z: imgs[i].d[b * K + 1] });
    const x0 = Math.min(...pts.map(p => p.x)), x1 = Math.max(...pts.map(p => p.x)), z0 = Math.min(...pts.map(p => p.z)), z1 = Math.max(...pts.map(p => p.z));
    const sc = Math.min(W / (x1 - x0 + 80), H / (z1 - z0 + 80)), X = v => W / 2 + (v - (x0 + x1) / 2) * sc, Z = v => H / 2 + (v - (z0 + z1) / 2) * sc;
    x.fillStyle = "#0c2e42"; x.fillRect(0, 0, W, H);
    if (j.C) {
      const C = j.C;
      x.setLineDash([6, 4]); x.strokeStyle = "rgba(255,255,255,.6)"; x.lineWidth = 2;
      x.beginPath(); x.moveTo(X(C.mk.C.x), Z(C.mk.C.z)); x.lineTo(X(C.mk.V.x), Z(C.mk.V.z)); x.stroke(); x.setLineDash([]);
      for (const k in C.mk) { const m = C.mk[k]; x.fillStyle = m.type === "bouee" ? "#ffd21a" : "#fff"; x.beginPath(); x.arc(X(m.x), Z(m.z), 5, 0, 7); x.fill(); x.fillStyle = "#fff"; x.font = (12 * (window.devicePixelRatio || 1)) + "px system-ui"; x.fillText(m.nom, X(m.x) + 7, Z(m.z) - 6); }
    }
    j.flotte.forEach((e, b) => {
      x.strokeStyle = e.joueur ? "#ffd08a" : ILCA.partie.hex(e.gilet); x.globalAlpha = e.joueur || b === L.suivi ? 1 : 0.55; x.lineWidth = e.joueur ? 3 : 1.5;
      x.beginPath();
      for (let i = 0; i <= iMax; i += 2) { const d = imgs[i].d; const px = X(d[b * K]), pz = Z(d[b * K + 1]); i ? x.lineTo(px, pz) : x.moveTo(px, pz); }
      x.stroke();
      const s = L.etats[b]; x.fillStyle = x.strokeStyle; x.beginPath(); x.arc(X(s.x), Z(s.z), e.joueur ? 5 : 3.5, 0, 7); x.fill();
      x.globalAlpha = 1;
      if (e.joueur || b === L.suivi) { x.fillStyle = "#fff"; x.font = (11 * (window.devicePixelRatio || 1)) + "px system-ui"; x.fillText(e.numero, X(s.x) + 6, Z(s.z) + 4); }
    });
    // vent moyen
    const wd = (j.C ? j.C.axeVent : j.vent.base().dir) * Math.PI / 180;
    x.save(); x.translate(W - 40, 50); x.rotate(wd + Math.PI); x.strokeStyle = "#ff9a4a"; x.lineWidth = 4;
    x.beginPath(); x.moveTo(0, -22); x.lineTo(0, 22); x.moveTo(-9, 10); x.lineTo(0, 22); x.lineTo(9, 10); x.stroke(); x.restore();
  }

  ILCA.replay = { creer, noter, ouvrir, fermer, image, etatFantome, interpoler, actif: () => !!L, lecture: () => L };
})();
