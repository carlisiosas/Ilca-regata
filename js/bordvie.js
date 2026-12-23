// =====================================================================
// À BORD, LA VIE DU SKIPPER : état des gestes (faits, à refaire), imprévus, étapes pour le guide, objets 3D (outils, algues, poissons, cargo…).
// ILCA.bordVieCreer(S, H) est appelé par js/bord.js à chaque montée à bord ; S = séance, H = { fin(id), toast, info(id), outils() }. Contenu : data/bordvie.js.
// =====================================================================
(function () {
  const ILCA = window.ILCA, T = THREE, D = ILCA.bordData, Q = ILCA.bordVie, G = ILCA.bordRegles, TT = Q.taches, TX = Q.textes, C = Q.couleurs, Hh = 3600e3, clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  ILCA.bordVieCreer = function (S, H) {
    const Lot = ILCA.details.Lot, lin = ILCA.details.lin, root = S.M.root, CB = ILCA.couleursBord, W = { act: {}, pieces: {}, props: {} }, now = () => S.src.now(), fait = k => Math.max((S.e.vie || {})[k] || 0, (S.vieL || {})[k] || 0);
    S.vieL = {}; S.outil = null; S.porteM = null; S.harnais = false; S.mouille = 0; S.ligne = null; S.vuCargo = 0; S.tache = null; S.gvE = null; S.gvM = false;
    const sous = () => S.cote < 0 ? 0 : 1, vieux = k => now() >= fait(k) + TT[k].h * Hh;
    W.debut = () => { const l = sous(), v = vieux("foils"); S.foil = l ? [v ? 0.4 : 0, v ? 0.55 : 1] : [v ? 0.55 : 1, v ? 0.4 : 0]; S.matos = [0, 1, 2].map(i => (vieux("matos") ? 1 : -1) * S.cote * (i === 1 && vieux("matos") ? -1 : 1)); S.imp = {}; S.tImp = Q.entrainement.toutes; if (!S.src.reel) Q.entrainement.debut.forEach((k, i) => { S.imp[k] = { depuis: now() - 1000 * i, r: (i * 0.37 + 0.1) % 1 }; }); W.maj(); };

    // ---------------------------------------------------------------- ce qui est à faire
    W.maj = function () {
      for (const k in TT) if (TT[k].cat === "imprevu") { const a = S.src.reel ? G.imprevu(k, S.e.graine, now(), fait(k), S.e.ne) : S.imp[k] || null, av = W.act[k]; W.act[k] = a; if (a && !av && S.pret) H.toast(ILCA.bordNom(TT[k].nom)); if (!!a !== !!W.props[k]) a ? poserProp(k) : retirer(k); if (!a) { delete W.pieces[k]; if (k === "cargo") S.vuCargo = 0; } }
      S.pret = true;
    };
    W.dispo = k => { const q = TT[k]; if (q.cat === "imprevu") return !!W.act[k]; if (k === "foils") return vieux(k) || !foilsOk(); if (k === "matos") return S.porteM != null || (vieux(k) || S.tache === k) && S.matos.some(c => c !== -S.cote) || !vieux(k) && S.matos.some(c => c !== -S.cote); if (k === "gv") return vieux(k); return vieux(k); };
    const foilsOk = () => S.foil[sous()] > 0.97 && S.foil[1 - sous()] < 0.03;
    const lieux = k => { const q = TT[k], a = W.act[k]; if (!q.lieux || !a) return []; if (!q.tous) return [[0, q.lieux[Math.min(q.lieux.length - 1, Math.floor(a.r * q.lieux.length))]]]; const f = W.pieces[k] || {}; return q.lieux.map((p, i) => [i, p]).filter(x => !f[x[0]]); };
    W.jauge = k => { const j = Q.jauges[k], t = Math.max(S.e.ne || 0, ...[].concat(j.t).map(fait)); return t ? clamp(100 - (now() - t) / Hh * j.parH, 5, 100) : 45; };

    // ---------------------------------------------------------------- postes mobiles : imprévus, sacs de matériel, cargo
    W.postes = function (bas) { const l = []; for (const k in W.act) if (W.act[k] && !!TT[k].bas === bas) for (const [i] of lieux(k)) l.push("imp:" + k + ":" + i); if (!bas && S.porteM == null && !S.V.sac) S.matos.forEach((c, i) => { if (c !== -S.cote) l.push("matos:" + i); }); return l; };
    W.lieu = function (k) {
      if (k.startsWith("imp:")) { const [, id, i] = k.split(":"); return TT[id].lieux[+i]; } if (k.startsWith("matos:")) { const i = +k.slice(6), M = Q.matos; return [S.matos[i] * M.x, M.y, M.z[i]]; }
      if (k === "poseMatos") return [-S.cote * Q.matos.x, Q.matos.y, Q.matos.z[S.porteM || 0]]; if (k === "cargo") { const g = W.props.cargo; if (!g) return null; const v = root.worldToLocal(g.position.clone().setY(12)); return [v.x, v.y, v.z]; } return null;
    };
    W.debout = k => { if (k.startsWith("imp:")) return TT[k.split(":")[1]].a || null; return null; };
    W.enBas = k => k.startsWith("imp:") ? !!TT[k.split(":")[1]].bas : false;

    // ---------------------------------------------------------------- ce qu'on peut faire à un poste
    const geste = (id, x) => { const q = TT[id]; if (q.outil && S.outil !== q.outil && id !== "cargo") return { k: "manque", v: id, d: H.L2("Il faut : ", "You need: ") + ILCA.bordNom(Q.outils[q.outil]).toLowerCase(), tenir: 0.1 }; return Object.assign({ k: "vie", v: id, t: q.court || q.nom }, q.tape ? { moulin: q.tape } : { tenir: q.tenir || 0.5 }, x); };
    W.actions = function (k, libre) {
      const l = [], a = (k2, t, x) => l.push(Object.assign({ k: k2, t: TX[t], tenir: 0.5 }, x)); if (k.startsWith("imp:")) { const [, id, i] = k.split(":"); if (libre) l.push(geste(id, { i: +i })); return l; }
      if (k.startsWith("matos:")) { if (libre) a("matosP", "sac", { i: +k.slice(6), tenir: 0.7 }); return l; } if (k === "poseMatos") { if (S.porteM != null) a("matosD", "poser", { tenir: 0.7 }); return l; } if (!libre) return l;
      if (k === "foilB" || k === "foilT") { const i = k === "foilT" ? 1 : 0, f = S.foil[i], bas = i === sous(); if (bas ? f < 0.97 : f > 0.03) l.push({ k: "foil", i, sens: bas ? 1 : -1, t: bas ? TX.descendreFoil : TX.monterFoil, moulin: 9 }); }
      if (k === "ecouteGV") { const c = G.bonne(S.twa), e = S.gvE == null ? c : S.gvE; const b = { k: "gvB", t: TX.borderGV, moulin: 8 }, h = { k: "gvC", t: TX.choquerGV, tenir: 2.2 }; if (e > c + 0.09) l.push(h, b); else l.push(b, h); }
      if (k === "harnaisMat") a("mat", "monter", { tenir: 0.8 }); if (k === "cire") { if (S.mouille > 0.4) a("secher", "secher", { tenir: 2 }); a("harnais", S.harnais ? "harnaisOff" : "harnaisOn", { tenir: 1 }); } if (k === "elec") a("lampe", "lampe", { tenir: 0.15 });
      if (k === "caisse") { const q = S.tache && TT[S.tache].outil; if (q && S.outil !== q) l.push({ k: "outil", v: q, d: H.L2("Prendre : ", "Take: ") + ILCA.bordNom(Q.outils[q]).toLowerCase(), tenir: 0.4 }); a("caisse", "ouvrir", { tenir: 0.1 }); }
      if (k === "peche") { if (S.ligne && S.ligne.mord) l.push({ k: "remonter", t: TX.remonter, moulin: Q.peche.tape }); else if (!S.ligne && W.dispo("peche")) a("ligne", "ligne", { tenir: 1.2 }); } if (k === "vhf" && S.vuCargo && W.act.cargo) a("cargo", "cargo", { tenir: 2.5 });
      for (const id in TT) { const q = TT[id]; if (q.poste === k && id !== "cargo" && W.dispo(id)) q.cat === "imprevu" || id === S.tache ? l.unshift(geste(id)) : l.push(geste(id)); } return l;
    };
    // un geste vient de finir ; true si c'était un geste de ce module
    W.faire = function (A) {
      const k = A.k; if (k === "vie") { const q = TT[A.v]; if (q.tous) { const f = W.pieces[A.v] = W.pieces[A.v] || {}; f[A.i] = 1; const g = W.props[A.v]; if (g) g.children[A.i].visible = false; if (lieux(A.v).length) return true; } fin(A.v); return true; }
      if (k === "manque") { S.tache = A.v; S.rd = null; return true; } if (k === "outil") { S.outil = A.v; majOutil(); return true; } if (k === "caisse") { H.outils(); return true; }
      if (k === "foil") { S.foil[A.i] = A.sens > 0 ? 1 : 0; if (foilsOk()) fin("foils"); return true; } if (k === "matosP") { S.porteM = A.i; return true; } if (k === "matosD") { S.matos[S.porteM] = -S.cote; S.porteM = null; if (S.matos.every(c => c === -S.cote)) fin("matos"); return true; }
      if (k === "harnais") { S.harnais = !S.harnais; H.toast(S.harnais ? H.L2("Tu es attaché : les vagues ne t'emportent plus", "Clipped on: waves can't sweep you away") : H.L2("Harnais enlevé", "Harness off")); return true; } if (k === "secher") { S.mouille = 0; H.toast(H.L2("Au sec et au chaud", "Warm and dry")); return true; } if (k === "lampe") { S.eteint = !S.eteint; return true; }
      if (k === "ligne") { const a = Q.peche.attente; S.ligne = { t: a[0] + Math.random() * (a[1] - a[0]) }; H.toast(H.L2("La ligne traîne derrière, attends que ça morde", "The line is out, wait for a bite")); return true; } if (k === "remonter") { S.ligne = null; fin("peche"); return true; } if (k === "cargo") { fin("cargo"); return true; } return false;
    };
    function fin(id) { S.vieL[id] = now(); if (S.imp) delete S.imp[id]; if (S.tache === id) S.tache = null; if (TT[id].cat === "imprevu") { W.act[id] = null; retirer(id); delete W.pieces[id]; if (id === "cargo") S.vuCargo = 0; } H.fin(id); }
    W.fin = fin;

    // ---------------------------------------------------------------- prochaine étape d'un geste, pour la flèche : { poste, txt } ; null = c'est fait
    W.etape = function (id) {
      const q = TT[id]; if (!W.dispo(id)) return null; const nom = ILCA.bordNom, txt = nom(q.nom);
      if (q.outil && S.outil !== q.outil && !(id === "cargo" && S.vuCargo)) return { poste: "caisse", txt: nom(TX.prendre) + nom(Q.outils[q.outil]).toLowerCase() + nom(TX.caisse) };
      if (id === "foils") { const l = sous(); return S.foil[l] < 0.97 ? { poste: l ? "foilT" : "foilB", txt: H.L2("Descends le foil sous le vent", "Lower the leeward foil") } : S.foil[1 - l] > 0.03 ? { poste: l ? "foilB" : "foilT", txt: H.L2("Remonte le foil au vent", "Raise the windward foil") } : { poste: l ? "foilT" : "foilB", txt }; }
      if (id === "gv") return { poste: "ecouteGV", txt: H.L2("Règle l'écoute de grand-voile, jusqu'au vert", "Trim the mainsheet, into the green") }; if (id === "matos") { if (S.porteM != null) return { poste: "poseMatos", txt: H.L2("Pose le sac de l'autre côté, au vent", "Put the bag on the other side, to windward") }; const i = S.matos.findIndex(c => c !== -S.cote); return i < 0 ? null : { poste: "matos:" + i, txt: H.L2("Prends les sacs de matériel sous le vent, à l'arrière", "Pick up the leeward gear bags, at the stern") }; }
      if (id === "matHaut" || id === "drisse") return { poste: "harnaisMat", txt: H.L2("Au pied du mât, accroche-toi et monte", "At the mast foot, clip on and climb") }; if (id === "peche") return S.ligne && !S.ligne.mord ? { poste: null, txt: H.L2("La ligne est à l'eau, fais autre chose en attendant", "The line is out, do something else meanwhile") } : { poste: "peche", txt: S.ligne ? H.L2("Ça mord ! Remonte la ligne", "A bite! Reel it in") : txt };
      if (id === "cargo") return S.vuCargo ? { poste: "vhf", txt: H.L2("Appelle le cargo à la VHF", "Call the ship on VHF") } : { poste: "cargo", txt: H.L2("Sur le pont, cherche le cargo aux jumelles", "On deck, find the ship with the binoculars") }; if (q.lieux) { const l = lieux(id); return l.length ? { poste: "imp:" + id + ":" + l[0][0], txt } : null; } return { poste: q.poste, txt };
    };

    // ---------------------------------------------------------------- objets
    const mat = ILCA.details.matiere({ roughness: 0.7 }), eauM = new T.MeshStandardMaterial({ color: lin(C.eau), transparent: true, opacity: 0.72, roughness: 0.12 }), F = D.fond, mesh = (k, g) => { const m = new T.Mesh(k.geometrie(), mat); m.castShadow = m.receiveShadow = true; (g || root).add(m); return m; };
    { // installations fixes : caisse à outils, moteur, dessalinisateur, pompe, seau, pharmacie, tableau, panneaux solaires, hydrogénérateur, caméra, canne
      const k = new Lot(); k.boite(0.32, 0.55, 0.5, CB.interieur, { x: -1.06, y: F + 0.28, z: -0.3 }); k.boite(0.3, 0.2, 0.46, "#C2352B", { x: -1.04, y: 0.93, z: -0.3 }); k.boite(0.31, 0.03, 0.47, "#2A2F33", { x: -1.04, y: 1.04, z: -0.3 }); k.tige([-1.04, 1.12, -0.42], [-1.04, 1.12, -0.18], 0.012, CB.inox);
      k.boite(0.42, 0.42, 0.62, C.moteur, { x: 0.8, y: F + 0.25, z: -2.3 }); k.boite(0.3, 0.12, 0.5, "#2A2F33", { x: 0.8, y: F + 0.52, z: -2.3 }); for (let i = 0; i < 3; i++) k.cyl(0.045, 0.045, 0.1, CB.inox, { x: 0.8, y: F + 0.62, z: -2.48 + i * 0.18 }); k.tore(0.1, 0.018, "#15181A", { x: 0.58, y: F + 0.3, z: -2.3, ry: Math.PI / 2 }, 18);
      k.boite(0.3, 0.45, 0.42, "#D7DBDD", { x: 1.05, y: F + 0.24, z: -0.45 }); k.cyl(0.06, 0.06, 0.36, "#2D6FA3", { x: 1.0, y: F + 0.54, z: -0.45, rx: Math.PI / 2 }, 14); k.tige([0.93, F + 0.55, -0.55], [0.86, F + 0.72, -0.55], 0.012, CB.inox);
      k.cyl(0.07, 0.08, 0.34, "#2A2F33", { x: 0.8, y: F + 0.18, z: -7.75 }, 14); k.tige([0.8, F + 0.34, -7.75], [0.66, F + 0.72, -7.75], 0.014, CB.inox); k.bout([[0.8, F + 0.1, -7.6], [0.95, F + 0.05, -7.1], [1.05, F + 0.6, -6.95]], 0.022, "#3A3F44", 12); k.cyl(0.15, 0.115, 0.28, "#E9E4D6", { x: -0.82, y: F + 0.15, z: -3.55 }, 18); k.tore(0.14, 0.008, CB.inox, { x: -0.82, y: F + 0.3, z: -3.55 }, 18, Math.PI);
      k.boite(0.1, 0.3, 0.38, "#F2F2EE", { x: -1.2, y: 1.55, z: 4.5 }); k.boite(0.012, 0.16, 0.05, "#2E8B57", { x: -1.145, y: 1.55, z: 4.5 }); k.boite(0.012, 0.05, 0.16, "#2E8B57", { x: -1.145, y: 1.55, z: 4.5 }); k.boite(0.34, 0.42, 0.04, "#22282C", { x: 0.66, y: 1.75, z: 4.94 }); for (let i = 0; i < 12; i++) k.boite(0.03, 0.05, 0.02, i % 5 ? "#D8DDE0" : "#E4570B", { x: 0.55 + (i % 4) * 0.075, y: 1.62 + Math.floor(i / 4) * 0.12, z: 4.915 });
      k.boite(0.26, 0.02, 0.3, "#E9E0C4", { x: 0.85, y: 1.045, z: 2.92 }); k.boite(0.012, 0.025, 0.3, "#8A2F27", { x: 0.72, y: 1.047, z: 2.92 }); const y = D.toit.y + 0.045; for (const x of [-0.42, 0.42]) for (let i = 0; i < 3; i++) { k.boite(0.6, 0.012, 1.5, "#16263C", { x, y: y + 0.006, z: 1.7 + i * 1.62 }); for (let j = 1; j < 4; j++) k.boite(0.58, 0.004, 0.008, "#5B7390", { x, y: y + 0.014, z: 1.7 + i * 1.62 - 0.75 + j * 0.375 }); }
      k.boite(0.2, 0.12, 0.2, "#2A2F33", { x: -1.25, y: 2.3, z: 15.7 }); k.tige([1.55, 2.2, 14.4], [1.55, 2.9, 14.4], 0.02, CB.inox); k.boite(0.09, 0.09, 0.14, "#15181A", { x: 1.55, y: 2.95, z: 14.38 }); k.cyl(0.03, 0.03, 0.05, "#3A4A55", { x: 1.55, y: 2.95, z: 14.29, rx: Math.PI / 2 }, 12); k.tige([1.4, 2.25, 15.4], [1.6, 3.9, 17], 0.013, "#2A2F33"); k.cyl(0.05, 0.05, 0.07, "#B9A13A", { x: 1.42, y: 2.55, z: 15.62, rz: Math.PI / 2 }, 14); k.boite(0.42, 0.24, 0.3, "#C2352B", { x: 0, y: 2.33, z: 14.9 }); mesh(k);
    }
    { const k = new Lot(); k.tige([0, 0, 0], [0, -1.7, 0.5], 0.03, CB.inox); k.cyl(0.06, 0.03, 0.3, "#15181A", { y: -1.72, z: 0.5, rx: Math.PI / 2 }, 12); for (let i = 0; i < 3; i++) k.boite(0.04, 0.36, 0.015, "#2A2F33", { y: -1.72, z: 0.65, rz: i * Math.PI / 3 }); W.hydro = mesh(k); W.hydro.position.set(-1.25, 2.35, 15.82); }
    const sacs = [0, 1, 2].map(i => { const k = new Lot(); k.boite(0.4, 0.26, 0.5, C.matos, {}); k.sphere(0.2, C.matos, { y: 0.1, sx: 1, sy: 0.4, sz: 1.25 }, 14); for (const z of [-0.13, 0.13]) k.boite(0.41, 0.275, 0.03, "#E4570B", { z }); return mesh(k); });
    const ligne = new T.Mesh(ILCA.rendu.outils.unitCyl(0.004, 0.004, 5), mat); root.add(ligne);
    // l'outil dans la main droite
    const formes = {
      cle(k) { k.boite(0.03, 0.012, 0.26, CB.inox, {}); k.tore(0.03, 0.01, CB.inox, { z: -0.15, rx: Math.PI / 2 }, 12); }, graisse(k) { k.cyl(0.03, 0.03, 0.16, "#D9A441", {}, 12); k.cyl(0.012, 0.02, 0.05, "#2A2F33", { y: 0.1 }); }, aiguille(k) { k.cyl(0.028, 0.028, 0.06, "#ECEDEA", {}, 12); k.tige([0, 0.03, 0], [0.02, 0.05, -0.12], 0.003, CB.inox); }, toile(k) { k.tore(0.05, 0.022, "#ECEDEA", { rx: Math.PI / 2 }, 18); },
      gaffe(k) { k.tige([0, 0, 0.4], [0, 0, -1.1], 0.014, CB.carbone); k.tore(0.035, 0.009, "#E4570B", { z: -1.12, y: 0.02, ry: Math.PI / 2 }, 12, Math.PI * 1.3); }, brosse(k) { k.tige([0, 0, 0.25], [0, 0, -0.35], 0.013, CB.bois); k.boite(0.2, 0.03, 0.07, CB.bois, { z: -0.36 }); k.boite(0.19, 0.04, 0.06, "#ECE6D2", { z: -0.36, y: -0.03 }); }, jumelles(k) { for (const x of [-0.035, 0.035]) k.cyl(0.028, 0.022, 0.13, "#15181A", { x, rx: Math.PI / 2 }, 14); k.boite(0.05, 0.02, 0.05, "#15181A", { y: 0.015 }); }
    };
    W.outilM = null; function majOutil() { if (W.outilM) { root.remove(W.outilM); W.outilM.geometry.dispose(); W.outilM = null; } if (S.outil) { const k = new Lot(); formes[S.outil](k); W.outilM = mesh(k); } } W.majOutil = majOutil;

    // --- imprévus : un groupe par imprévu, un enfant par endroit
    function poserProp(id) {
      const g = new T.Group(), at = (p, f) => { const k = new Lot(); f(k); const m = mesh(k, g); m.position.set(p[0], p[1], p[2]); return m; }, algue = k => { for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 0.05 + (i % 4) * 0.05; k.bout([[Math.cos(a) * r * 0.4, 0.05, Math.sin(a) * r * 0.4], [Math.cos(a) * r, -0.12, Math.sin(a) * r + 0.05], [Math.cos(a) * r * 1.4, -0.35 - (i % 3) * 0.1, 0.2 + Math.sin(a) * r]], 0.014, i % 3 ? C.algue : "#6B8A35", 8); } };
      if (id === "algues") at(D.postes.safran.p, k => algue(k)); if (id === "alguesF") at(D.postes.foilT.p, k => algue(k)); const L3 = TT[id].lieux ? (TT[id].tous ? TT[id].lieux : lieux(id).map(x => x[1])) : [];
      if (id === "filet") for (const p of L3) at([p[0], p[1] - 0.08, p[2]], k => { k.sphere(0.34, C.trou, { sy: 0.02, sz: 1.3 }, 14); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; k.tige([Math.cos(a) * 0.34, 0.015, Math.sin(a) * 0.44], [Math.cos(a + 0.2) * 0.2, 0.02 - (i % 3) * 0.05, Math.sin(a + 0.2) * 0.26], 0.009, "#E8E8E2"); } });
      if (id === "accroc") for (const p of L3) at(p, k => { k.boite(0.02, 0.26, 0.04, C.trou, { rx: 0.5 }); k.boite(0.03, 0.12, 0.09, "#C9CED1", { x: 0.02, y: -0.04, z: 0.05, rx: 0.9, rz: 0.4 }); }); if (id === "hauban") for (const p of L3) at(p, k => { k.cyl(0.03, 0.03, 0.34, CB.inox, {}, 12); k.cyl(0.045, 0.045, 0.06, "#E4570B", { y: 0.05 }, 6); k.tige([0, -0.17, 0], [0, -0.3, 0], 0.012, CB.inox); });
      if (id === "bouts") for (const p of L3) at(p, k => { for (let i = 0; i < 9; i++) k.tore(0.12 + (i % 4) * 0.035, 0.011, CB.bout[i % 5], { x: Math.sin(i * 2.1) * 0.12, z: Math.cos(i * 1.7) * 0.12, y: 0.01 * i, rx: Math.PI / 2 + Math.sin(i) * 0.45, ry: Math.cos(i * 1.3) * 0.4 }, 18); });
      if (id === "poissons") L3.forEach((p, i) => { const m = at(p, k => { k.sphere(0.05, C.poisson, { sz: 3.2, sy: 1.1, sx: 0.8 }, 12); k.sphere(0.045, "#F2F4F5", { y: -0.015, sz: 3, sy: 0.8, sx: 0.75 }, 10); for (const x of [-1, 1]) { k.boite(0.17, 0.004, 0.06, "#6F97AD", { x: x * 0.1, y: 0.02, z: -0.03, ry: x * 0.5 }); k.sphere(0.008, "#0B0D0E", { x: x * 0.032, y: 0.02, z: -0.12 }, 6); } k.boite(0.006, 0.12, 0.05, "#6F97AD", { z: 0.18, rx: 0.4 }); }); m.rotation.y = i * 1.9; m.userData.saute = i; });
      if (id === "bazar") L3.forEach((p, i) => at(p, k => { if (i === 0) { k.boite(0.2, 0.05, 0.28, "#3B5C7A", { ry: 0.5 }); k.boite(0.18, 0.04, 0.24, "#D9D4C4", { y: 0.045, ry: 0.9 }); } else if (i === 1) { k.cyl(0.05, 0.05, 0.16, "#A3352C", { rz: Math.PI / 2 }, 12); k.cyl(0.04, 0.04, 0.12, CB.inox, { x: 0.15, z: 0.1, rx: Math.PI / 2 }, 12); } else { k.sphere(0.14, CB.cire, { sy: 0.35, sx: 1.4 }, 12); k.sphere(0.1, "#2E4A6B", { x: 0.12, y: 0.03, z: 0.08, sy: 0.4 }, 10); } }));
      if (id === "cale") { const m = new T.Mesh(new T.PlaneGeometry(2.1, 8, 1, 1).rotateX(-Math.PI / 2), eauM); m.position.set(0, F + 0.11, -5.4); g.add(m); }
      if (id === "cargo") { const k = new Lot(), cc = C.conteneurs; k.boite(30, 14, 190, C.cargo, { y: 5 }); k.boite(24, 13, 14, C.cargo, { y: 5.5, z: -100 }); k.boite(29, 26, 14, C.cargoHaut, { y: 24, z: 62 }); k.boite(8, 10, 8, "#2A2F33", { y: 40, z: 68 }); for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) for (let q = 0; q < 2 + (i * 3 + j) % 3; q++) k.boite(8.6, 5.2, 13, cc[(i + j * 2 + q) % 4], { x: (j - 1) * 9.2, y: 15 + q * 5.4, z: -82 + i * 15 }); const m = mesh(k, null); root.remove(m); m.castShadow = false; ILCA.rendu.scene.add(m); m.scale.setScalar(0.7); const a = (S.cap + (W.act.cargo.r < 0.5 ? -1 : 1) * (35 + 50 * W.act.cargo.r)) * Math.PI / 180; m.userData = { dx: Math.sin(a) * 1500, dz: -Math.cos(a) * 1500 }; m.rotation.y = -a + 1.2; W.props.cargo = m; return; }
      root.add(g); W.props[id] = g;
    }
    function retirer(id) { const g = W.props[id]; if (!g) return; delete W.props[id]; (g.parent || root).remove(g); g.traverse(q => { if (q.geometry) q.geometry.dispose(); }); }

    // ---------------------------------------------------------------- à chaque image
    const p1 = new T.Vector3(), p2 = new T.Vector3(); let hy = null;
    W.image = function (dt, porte) {
      if (S.imp && !S.src.reel) { S.tImp -= dt; if (S.tImp <= 0) { S.tImp = Q.entrainement.toutes; const l = Object.keys(TT).filter(k => TT[k].cat === "imprevu" && !S.imp[k]); if (l.length && Object.keys(S.imp).length < 4) S.imp[l[Math.floor(Math.random() * l.length)]] = { depuis: now(), r: Math.random() }; } }
      sacs.forEach((m, i) => { if (S.porteM === i) { m.position.copy(porte.p); m.quaternion.copy(porte.q); } else { const M = Q.matos; m.position.set(S.matos[i] * M.x, M.y, M.z[i]); m.rotation.set(0, 0.1 * (i - 1), 0); } });
      const h = now() < fait("hydro") + TT.hydro.h * Hh ? 0 : 1.9; hy = hy == null ? h : hy + clamp(h - hy, -dt, dt); W.hydro.rotation.x = -hy; ligne.visible = !!S.ligne; if (S.ligne) { if (S.ligne.t > 0) { S.ligne.t -= dt; if (S.ligne.t <= 0) { S.ligne.mord = true; H.toast(H.L2("Ça mord !", "A bite!")); H.ding(); } } ILCA.rendu.outils.lien(ligne, p1.set(1.6, 3.9, 17), p2.set(1.6 + (S.ligne.mord ? Math.sin(S.t * 7) * 1.5 : 0), 0.3 - S.y, 44)); }
      const po = W.props.poissons; if (po) po.children.forEach(m => { const f = Math.max(0, Math.sin(S.t * 9 + m.userData.saute * 2)) * (Math.sin(S.t * 0.9 + m.userData.saute) > 0.3 ? 1 : 0); m.position.y = TT.poissons.lieux[m.userData.saute][1] + f * 0.07; m.rotation.z = f * 0.7; }); const ca = W.props.cale; if (ca) { ca.position.y = S.A && S.A.v === "cale" ? -0.1 * S.a : 0; ca.rotation.z = -S.gi * 0.5; ca.rotation.x = -S.tg * 0.4; }
      const cg = W.props.cargo; if (cg) { const u = cg.userData; u.dx += Math.sin(-cg.rotation.y) * 4 * dt; u.dz -= Math.cos(cg.rotation.y) * 4 * dt; cg.position.set(S.x + u.dx, 0, S.z + u.dz); }
      if (W.outilM) W.outilM.visible = false;
    };
    // jumelles : le cargo est-il au milieu ?
    W.viser = function (cam, dt) { const g = W.props.cargo; if (!g || S.vuCargo) return; p1.copy(g.position).setY(12).sub(cam.p).normalize(); p2.set(0, 0, -1).applyQuaternion(cam.q); S.vise = p1.dot(p2) > 0.9945 ? (S.vise || 0) + dt : 0; if (S.vise > 1.2) { S.vuCargo = 1; H.toast(H.L2("Cargo repéré ! Préviens-le à la VHF", "Ship spotted! Call it on VHF")); H.ding(); } };
    W.jeter = () => { for (const k in W.props) retirer(k); mat.dispose(); eauM.dispose(); };
    return W;
  };
})();
