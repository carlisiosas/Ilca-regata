// =====================================================================
// CLIPS À PARTAGER (Charles série 9) : vidéo ou GIF, 9:16 (story) ou 16:9.
// - En course, le bouton rond ouvre un petit menu : « REC » filme l'écran
//   jusqu'au 2e appui, « 15 dernières s » garde ce passage pour après.
// - Après la course (Résultats > Clips) ou dans le replay (bouton Clip) :
//   le replay rejoue les 15 s à la taille exacte de la vidéo, sans rien
//   coûter pendant la course.
// Réglages : ILCA.clipCfg (data/qualite.js).
// =====================================================================
(function () {
  const ILCA = window.ILCA, R = ILCA.rendu, ST = ILCA.stock, Pt = ILCA.partie;
  const $ = id => document.getElementById(id), T = s => ILCA.t(s);
  const CF = () => ILCA.clipCfg || { duree: 15, gifDuree: 6, gifFps: 10, gifCote: 400, fps: 30, debit: 8e6, recMax: 60, gifRecMax: 10, video: { v: [720, 1280], h: [1280, 720] } };
  const MIMES = ["video/mp4;codecs=avc1.42E01E", "video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm"];
  const mime = () => window.MediaRecorder && MediaRecorder.isTypeSupported ? MIMES.find(m => MediaRecorder.isTypeSupported(m)) : null;
  const choix = () => ({ fmt: ST.options.clipFmt || "v", type: ST.options.clipType === "gif" || !mime() ? "gif" : "video" });

  let E = null;        // enregistrement en cours
  let dernier = null;  // dernier clip créé { blob, nom }

  // ---------- capture : appelée par le rendu juste après chaque image ----------
  R.apresRendu = function () {
    if (!E) return;
    if (E.fin && E.fin()) { arreter(); return; }
    if (E.debut && !E.debut()) {   // avant le début : l'aperçu montre déjà l'image, sans l'enregistrer
      if (E.type === "gif" || (E.piste && E.piste.requestFrame)) { const gl = R.renderer.domElement; E.ctx.drawImage(gl, 0, 0, E.cv.width, E.cv.height); }
      return;
    }
    const now = performance.now();
    if (E.t0 == null) E.t0 = now;
    const ecoule = (now - E.t0) / 1000;
    if (ecoule > E.max) { arreter(); return; }
    if (E.minuteur) E.minuteur(ecoule);
    const gl = R.renderer.domElement, W = gl.width, H = gl.height;
    // recadrage au centre au bon format
    const ar = E.cv.width / E.cv.height;
    let sw = W, sh = H; if (W / H > ar) sw = H * ar; else sh = W / ar;
    if (E.type === "gif") {
      if (now - (E.tg || 0) < 1000 / CF().gifFps - 4) return;
      E.tg = now;
      E.ctx.drawImage(gl, (W - sw) / 2, (H - sh) / 2, sw, sh, 0, 0, E.cv.width, E.cv.height);
      E.images.push(E.ctx.getImageData(0, 0, E.cv.width, E.cv.height));
    } else {
      if (now - (E.tv || 0) < 1000 / CF().fps - 4) return;
      E.tv = now;
      E.ctx.drawImage(gl, (W - sw) / 2, (H - sh) / 2, sw, sh, 0, 0, E.cv.width, E.cv.height);
      if (E.piste && E.piste.requestFrame) E.piste.requestFrame();
    }
  };

  // taille de sortie : depuis l'écran (REC en course) ou rendu forcé (replay)
  function tailleSortie(fmt, type, ecran) {
    const C = CF();
    if (type === "gif") { const k = C.gifCote, r = fmt === "v" ? 9 / 16 : 16 / 9; return r < 1 ? [Math.round(k * r), k] : [k, Math.round(k / r)]; }
    const [w, h] = C.video[fmt];
    if (!ecran) return [w, h];
    // en course : pas plus grand que ce que l'écran rend vraiment
    const gl = R.renderer.domElement, r = w / h, hs = Math.min(gl.height, gl.width / r);
    const k = Math.min(1, hs / h); return [Math.round(w * k / 2) * 2, Math.round(h * k / 2) * 2];
  }

  function demarrer(o) {
    if (E) return false;
    const [w, h] = tailleSortie(o.fmt, o.type, o.ecran);
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    const ctx = cv.getContext("2d", { willReadFrequently: o.type === "gif" });
    E = Object.assign({ cv, ctx, images: [], morceaux: [], max: o.type === "gif" ? CF().gifRecMax : CF().recMax }, o);
    if (o.type === "video") {
      const m = mime(); if (!m || !cv.captureStream) { E = null; Pt.toast(T("Vidéo impossible sur ce navigateur : choisis GIF")); return false; }
      let flux = cv.captureStream(0); E.piste = flux.getVideoTracks()[0];
      if (!E.piste.requestFrame) { flux = cv.captureStream(CF().fps); E.piste = flux.getVideoTracks()[0]; }
      // le son du jeu (vent, eau, VHF) dans la vidéo, s'il est allumé
      const S = ILCA.sim;
      try { if (S && S.ctx && S.ctx.state === "running" && S.master && S.ctx.createMediaStreamDestination && ST.options.son) { E.dest = S.ctx.createMediaStreamDestination(); S.master.connect(E.dest); E.dest.stream.getAudioTracks().forEach(t => flux.addTrack(t)); } } catch (e) { E.dest = null; }
      E.rec = new MediaRecorder(flux, { mimeType: m, videoBitsPerSecond: CF().debit });
      E.mime = m;
      const mx = E.morceaux; E.rec.ondataavailable = ev => { if (ev.data && ev.data.size) mx.push(ev.data); };
      E.rec.start(1000);
    }
    return true;
  }

  function arreter(annule) {
    if (!E) return;
    const e = E; E = null;
    if (e.apres) e.apres();
    if (e.dest) try { ILCA.sim.master.disconnect(e.dest); } catch (x) {}
    if (annule) { if (e.rec && e.rec.state !== "inactive") e.rec.stop(); return; }
    const nomF = "regate-ilca-" + new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");
    if (e.type === "gif") {
      if (e.images.length < 2) { Pt.toast(T("Clip trop court")); return; }
      montrerPanneau("calcul");
      ILCA.gif.encoder(e.images, Math.round(100 / CF().gifFps), p => { $("clipInfo").textContent = T("Création du GIF") + " " + Math.round(p * 100) + " %"; })
        .then(blob => resultat(blob, nomF + ".gif"));
    } else {
      montrerPanneau("calcul"); $("clipInfo").textContent = T("Création de la vidéo…");
      e.rec.onstop = () => {
        const type = e.mime.split(";")[0], blob = new Blob(e.morceaux, { type });
        if (blob.size < 1000) { $("m_clip").hidden = true; Pt.toast(T("Clip trop court")); return; }
        resultat(blob, nomF + (type === "video/mp4" ? ".mp4" : ".webm"));
      };
      e.rec.stop();
    }
  }

  // ---------- panneau : choix du format, puis aperçu et partage ----------
  function seg(id, val, onc) {
    $(id).querySelectorAll("button").forEach(b => { b.classList.toggle("on", b.dataset.v === val); b.onclick = ev => { ev.preventDefault(); onc(b.dataset.v); seg(id, b.dataset.v, onc); }; });
  }
  function segsChoix(prefixe) {
    const c = choix();
    seg(prefixe + "Fmt", c.fmt, v => { ST.options.clipFmt = v; ST.sauver(); });
    seg(prefixe + "Type", c.type, v => { ST.options.clipType = v; ST.sauver(); });
    $(prefixe + "Type").querySelector('[data-v="video"]').disabled = !mime();
  }
  function montrerPanneau(etat) {
    $("m_clip").hidden = false;
    $("clipChoix").hidden = etat !== "choix"; $("clipRes").hidden = etat !== "res"; $("clipCalc").hidden = etat !== "calcul";
    if (etat === "choix") segsChoix("c");
  }
  function resultat(blob, nom) {
    dernier = { blob, nom };
    if (dernier.url) URL.revokeObjectURL(dernier.url);
    const url = URL.createObjectURL(blob); dernier.url = url;
    const gif = /\.gif$/.test(nom), v = $("clipVid"), im = $("clipImg");
    v.hidden = gif; im.hidden = !gif;
    if (gif) { im.src = url; v.removeAttribute("src"); } else { v.src = url; v.play().catch(() => {}); }
    $("clipPoids").textContent = (blob.size / 1048576).toFixed(1) + " Mo · " + nom.split(".").pop().toUpperCase();
    const f = fichier(); $("bClipPartager").hidden = !(navigator.canShare && f && navigator.canShare({ files: [f] }));
    $("bClipSuivant").hidden = !(clipsAFaire.length);
    montrerPanneau("res");
  }
  const fichier = () => { try { return dernier && new File([dernier.blob], dernier.nom, { type: dernier.blob.type }); } catch (e) { return null; } };
  $("bClipPartager").onclick = () => { const f = fichier(); if (f) navigator.share({ files: [f], title: "Régate ILCA" }).catch(() => {}); };
  $("bClipSauver").onclick = () => { if (!dernier) return; const a = document.createElement("a"); a.href = dernier.url; a.download = dernier.nom; document.body.appendChild(a); a.click(); a.remove(); };
  $("bClipFermer").onclick = () => { $("m_clip").hidden = true; $("clipVid").pause(); if (clipsAFaire.length === 0 && enReplayAuto) { enReplayAuto = false; ILCA.replay.fermer(); } };

  // ---------- en course : bouton rond ----------
  const bRec = $("bRec");
  function majRec(t) {
    bRec.classList.toggle("rec", !!(E && E.ecran));
    $("recT").textContent = E && E.ecran && t != null ? Math.floor(t) + " s" : "";
  }
  bRec.onclick = e => {
    e.stopPropagation();
    if (E && E.ecran) { arreter(); majRec(); return; }
    const m = $("clipMenu"); m.hidden = !m.hidden; if (!m.hidden) segsChoix("m");
  };
  $("bClipRec").onclick = () => {
    $("clipMenu").hidden = true;
    const c = choix();
    if (demarrer({ fmt: c.fmt, type: c.type, ecran: true, minuteur: majRec, fin: () => !Pt.J || Pt.J.mode === "vitrine", apres: () => setTimeout(majRec, 0) })) majRec(0);
  };
  $("bClip15").onclick = () => {
    $("clipMenu").hidden = true;
    const j = Pt.J; if (!j || !j.rec) return;
    (j.clips = j.clips || []).push(j.t);
    Pt.toast(T("15 dernières s gardées : Clips, après la course"));
  };
  document.addEventListener("pointerdown", e => { const m = $("clipMenu"); if (!m.hidden && !m.contains(e.target) && e.target !== bRec && !bRec.contains(e.target)) m.hidden = true; }, true);

  // ---------- depuis le replay : rejoue les 15 s qui précèdent tFin ----------
  let clipsAFaire = [], enReplayAuto = false;
  function depuisReplay(tFin) {
    const L = ILCA.replay.lecture(); if (!L) return;
    const c = choix(), t0 = L.imgs[0].t, t1 = L.imgs[L.imgs.length - 1].t, D = c.type === "gif" ? CF().gifDuree : CF().duree;
    tFin = Math.min(t1, Math.max(tFin, t0 + D)); const tDeb = Math.max(t0, tFin - D);
    const [w, h] = tailleSortie(c.fmt, c.type, false);
    R.forcerTaille({ w, h });
    $("clipEnr").hidden = false; $("m_clip").hidden = true;
    L.t = Math.max(t0, tDeb - 1.2); L.lect = true; L.vit = 1;   // un peu avant : le sillage a le temps de se former
    const ok = demarrer({ fmt: c.fmt, type: c.type, ecran: false, debut: () => L.t >= tDeb, fin: () => !ILCA.replay.lecture() || L.t >= tFin || !L.lect,
      minuteur: s => { $("clipEnrT").textContent = T("Enregistrement du clip") + " · " + Math.max(0, Math.ceil(D - s)) + " s"; },
      apres: () => { R.forcerTaille(null); $("clipEnr").hidden = true; if (ILCA.replay.lecture()) L.lect = false; } });
    if (!ok) { R.forcerTaille(null); $("clipEnr").hidden = true; return; }
    const ap = $("clipApercu"); ap.innerHTML = ""; E.cv.className = "f" + c.fmt; ap.appendChild(E.cv);
    $("clipEnrT").textContent = T("Enregistrement du clip");
  }
  $("bClipAnnuler").onclick = () => { arreter(true); };
  $("bClipGo").onclick = () => { $("m_clip").hidden = true; const L = ILCA.replay.lecture(); if (L) depuisReplay(L.t); };
  $("rClip").onclick = () => { const L = ILCA.replay.lecture(); if (!L) return; L.lect = false; clipsAFaire = []; montrerPanneau("choix"); };
  // Résultats > Clips : les passages gardés en course, l'un après l'autre
  $("bResClips").onclick = () => {
    const j = Pt.J; if (!j || !j.clips || !j.clips.length) return;
    clipsAFaire = j.clips.slice(); suivant();
  };
  function suivant() {
    const j = Pt.J, t = clipsAFaire.shift(); if (t == null) return;
    if (!ILCA.replay.lecture()) { document.querySelectorAll(".ov").forEach(o => { if (o.id !== "m_clip") o.hidden = true; }); if (!ILCA.replay.ouvrir(j)) return; enReplayAuto = true; }
    depuisReplay(t);
  }
  $("bClipSuivant").onclick = () => { $("m_clip").hidden = true; suivant(); };

  ILCA.clip = { demarrer, arreter, depuisReplay, actif: () => !!E, majResultats: j => { $("bResClips").hidden = !(j && j.clips && j.clips.length && j.rec); $("bResClips").textContent = T("Clips") + (j && j.clips ? " (" + j.clips.length + ")" : ""); } };
})();
