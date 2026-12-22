// =====================================================================
// SONS (Web Audio, synthétisés) : vent apparent, eau, faseyement, chocs.
// Démarre au premier appui (règle des navigateurs).
// =====================================================================
(function () {
  const ILCA = window.ILCA;
  const S = { actif: false, coupe: false };
  S.demarrer = function () {
    if (S.ctx) { if (S.ctx.state === "suspended") S.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      const ctx = new AC(); S.ctx = ctx;
      const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const bruit = () => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(0, Math.random() * 2); return s; };
      S.bufBruit = buf;
      S.master = ctx.createGain(); S.master.gain.value = 0.9; S.master.connect(ctx.destination);
      // vent
      S.ventF = ctx.createBiquadFilter(); S.ventF.type = "bandpass"; S.ventF.Q.value = 0.6; S.ventF.frequency.value = 500;
      S.ventG = ctx.createGain(); S.ventG.gain.value = 0;
      bruit().connect(S.ventF); S.ventF.connect(S.ventG); S.ventG.connect(S.master);
      // eau le long de la coque
      S.eauF = ctx.createBiquadFilter(); S.eauF.type = "highpass"; S.eauF.frequency.value = 150;
      S.eauF2 = ctx.createBiquadFilter(); S.eauF2.type = "lowpass"; S.eauF2.frequency.value = 800;
      S.eauG = ctx.createGain(); S.eauG.gain.value = 0;
      bruit().connect(S.eauF); S.eauF.connect(S.eauF2); S.eauF2.connect(S.eauG); S.eauG.connect(S.master);
      // faseyement
      S.fasF = ctx.createBiquadFilter(); S.fasF.type = "bandpass"; S.fasF.frequency.value = 700; S.fasF.Q.value = 1.2;
      S.fasG = ctx.createGain(); S.fasG.gain.value = 0;
      bruit().connect(S.fasF); S.fasF.connect(S.fasG); S.fasG.connect(S.master);
      // chocs dans la vague
      S.chocF = ctx.createBiquadFilter(); S.chocF.type = "lowpass"; S.chocF.frequency.value = 260;
      S.chocG = ctx.createGain(); S.chocG.gain.value = 0;
      bruit().connect(S.chocF); S.chocF.connect(S.chocG); S.chocG.connect(S.master);
      // surf : grondement d'eau qui file sous la coque
      S.surfF = ctx.createBiquadFilter(); S.surfF.type = "bandpass"; S.surfF.frequency.value = 1400; S.surfF.Q.value = 0.5;
      S.surfG = ctx.createGain(); S.surfG.gain.value = 0;
      bruit().connect(S.surfF); S.surfF.connect(S.surfG); S.surfG.connect(S.master);
      // crête qui casse tout près : « chhh » qui monte et retombe avec la déferlante (rendu.js R.deferle)
      S.defF = ctx.createBiquadFilter(); S.defF.type = "bandpass"; S.defF.frequency.value = 1100; S.defF.Q.value = 0.35;
      S.defG = ctx.createGain(); S.defG.gain.value = 0; bruit().connect(S.defF); S.defF.connect(S.defG); S.defG.connect(S.master);
      S.actif = true; S.dernierChoc = 0;
    } catch (e) { S.actif = false; }
  };
  S.couper = function (c) { S.coupe = c; if (S.master) S.master.gain.value = c ? 0 : 0.9; };
  S.maj = function (b, t) {
    if (!S.actif || S.coupe || !isFinite(b.AWS) || !isFinite(b.v)) return;   // jamais d'exception ici : elle arrêterait la boucle du jeu
    const now = S.ctx.currentTime, k = 0.08;
    const aws = b.AWS;                       // nœuds
    S.ventG.gain.setTargetAtTime(Math.min(0.5, (aws / 22) ** 2 * 0.5), now, 0.15);
    S.ventF.frequency.setTargetAtTime(300 + aws * 28, now, 0.2);
    const v = b.v / 0.514;
    // eau le long de la coque (Charles 20/12 : « horrible ») : souffle doux et grave qui ondule, bien plus bas qu'avant
    const dfl = (ILCA.rendu && ILCA.rendu.deferle) || 0; S.defG.gain.setTargetAtTime(dfl * (ILCA.volumesSon && ILCA.volumesSon.deferlante != null ? ILCA.volumesSon.deferlante : 0.12), now, dfl > (S.dflP || 0) ? 0.12 : 0.5); S.dflP = dfl; S.defF.frequency.setTargetAtTime(700 + 900 * dfl, now, 0.3);
    const VS = ILCA.volumesSon || {}, ond = 0.7 + 0.3 * Math.sin(t * 1.3) * Math.sin(t * 0.37 + 1);
    S.eauG.gain.setTargetAtTime(Math.min(1, (v / 7) ** 2) * (VS.eau != null ? VS.eau : 0.07) * ond, now, k);
    S.eauF2.frequency.setTargetAtTime(600 + v * 70, now, 0.3);
    const fas = Math.max(0, Math.min(1, (7 - b.incidence) / 7)) * Math.min(1, aws / 6);
    const flap = Math.pow(0.5 + 0.5 * Math.sin(t * 2 * Math.PI * (6 + aws * 0.25)), 3);
    S.fasG.gain.setTargetAtTime(fas * flap * 0.45, now, 0.02);
    if (S.surfG) { S.surfG.gain.setTargetAtTime(Math.min(1, b.surf || 0) * Math.min(1, v / 18) * (VS.surf != null ? VS.surf : 0.12), now, 0.12); S.surfF.frequency.setTargetAtTime(450 + v * 40, now, 0.2); }
    // iQFoil : sifflement du foil (aigu qui monte avec la vitesse), l'eau sur la coque disparaît en vol
    const vol = b.foil ? Math.max(0, Math.min(1, b.vol || 0)) : 0;
    if (vol > 0 && !S.foilO) {
      S.foilO = S.ctx.createOscillator(); S.foilO.type = "triangle"; S.foilG = S.ctx.createGain(); S.foilG.gain.value = 0;
      const bp = S.ctx.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = 6; bp.frequency.value = 900;
      S.foilO.connect(bp); bp.connect(S.foilG); S.foilG.connect(S.master); S.foilO.start(); S.foilBP = bp;
    }
    if (S.foilO) {
      const fq = 380 + v * 22 + 8 * Math.sin(t * 3.1);
      S.foilO.frequency.setTargetAtTime(fq, now, 0.2); S.foilBP.frequency.setTargetAtTime(fq * 1.5, now, 0.2);
      S.foilG.gain.setTargetAtTime(vol * Math.min(1, v / 14) * (VS.foil != null ? VS.foil : 0.05), now, 0.15);
      if (vol > 0) S.eauG.gain.setTargetAtTime(Math.min(1, (v / 7) ** 2) * (VS.eau != null ? VS.eau : 0.07) * ond * (1 - 0.85 * vol), now, k);
    }
    if (b.choc > 0.35 && t - S.dernierChoc > 0.35) {
      S.dernierChoc = t;
      const g = S.chocG.gain; g.cancelScheduledValues(now); g.setValueAtTime(Math.min(1, b.choc) * (VS.choc != null ? VS.choc : 0.35), now); g.exponentialRampToValueAtTime(0.0001, now + 0.25);
    }
  };
  // corne du comité : n coups
  // petits signaux : tic (bref), ding (réussite, plus aigu si n monte)
  S.tic = function (k) {
    if (!S.actif || S.coupe || !S.ctx) return;
    const c = S.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = "square"; o.frequency.value = 1500 + 400 * (k || 0); g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
    o.connect(g); g.connect(S.master); o.start(t); o.stop(t + 0.04);
  };
  S.ding = function (n) {
    if (!S.actif || S.coupe || !S.ctx) return;
    const c = S.ctx, t = c.currentTime;
    [0, 1, 2].slice(0, 1 + (n || 0)).forEach((i, j) => { const o = c.createOscillator(), g = c.createGain(); o.type = "sine"; o.frequency.value = [880, 1320, 1760][i];
      g.gain.setValueAtTime(0.0001, t + j * 0.09); g.gain.exponentialRampToValueAtTime(0.12, t + j * 0.09 + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + j * 0.09 + 0.6);
      o.connect(g); g.connect(S.master); o.start(t + j * 0.09); o.stop(t + j * 0.09 + 0.65); });
  };
  S.corne = function (n) {
    if (!S.actif || S.coupe) return;
    const ctx = S.ctx;
    for (let i = 0; i < (n || 1); i++) {
      const t0 = ctx.currentTime + i * 0.75, d = n > 1 ? 0.5 : 0.9;
      const g = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 1400;
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.35, t0 + 0.04);
      g.gain.setValueAtTime(0.35, t0 + d - 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
      [233, 349].forEach(fr => { const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = fr; o.connect(f); o.start(t0); o.stop(t0 + d + 0.05); });
      f.connect(g); g.connect(S.master);
    }
  };
  // Ambiance de port dans les menus (Charles : pas de musique) : clapot contre les coques, drisses qui tintent sur les mâts, mouettes.
  // Tout est synthétisé ; volume : ILCA.volumesSon.port.
  S.port = function (on) {
    if (!S.actif) return;
    const ctx = S.ctx, P = S.portE || (S.portE = {});
    if (!P.g) {
      P.g = ctx.createGain(); P.g.gain.value = 0; P.g.connect(S.master);
      // clapot : bruit grave modulé lentement
      const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 520; f.Q.value = 0.4;
      const cg = ctx.createGain(); cg.gain.value = 0.16;
      const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.37; lg.gain.value = 0.1; lfo.connect(lg); lg.connect(cg.gain);
      src.connect(f); f.connect(cg); cg.connect(P.g); src.start(); lfo.start();
    }
    const vol = (ILCA.volumesSon && ILCA.volumesSon.port != null ? ILCA.volumesSon.port : 0.5);
    P.g.gain.setTargetAtTime(on && !S.coupe ? vol : 0, ctx.currentTime, 0.6);
    if (on && !P.on) { P.on = true; tinter(); mouette(true); } else if (!on) P.on = false;
    function tinter() {   // drisse contre le mât : 1 à 3 « tink » métalliques
      if (!P.on) return;
      const t0 = ctx.currentTime, n = 1 + Math.floor(Math.random() * 3), f0 = 1900 + Math.random() * 1600;
      for (let i = 0; i < n; i++) {
        const ti = t0 + i * (0.09 + Math.random() * 0.12), a = 0.05 + Math.random() * 0.05;
        [1, 2.76, 5.4].forEach((h, k) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = "sine"; o.frequency.value = f0 * h; g.gain.setValueAtTime(0.0001, ti); g.gain.exponentialRampToValueAtTime(a / (k + 1), ti + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, ti + 0.35 / (k + 1)); o.connect(g); g.connect(P.g); o.start(ti); o.stop(ti + 0.4); });
      }
      setTimeout(tinter, 700 + Math.random() * 2600);
    }
    function mouette(premiere) {   // cri de mouette : glissando descendant, 2 à 4 fois
      if (!P.on) return;
      if (!premiere) {
        const t0 = ctx.currentTime, n = 2 + Math.floor(Math.random() * 3), f0 = 1250 + Math.random() * 350;
        for (let i = 0; i < n; i++) {
          const ti = t0 + i * (0.32 + Math.random() * 0.1), o = ctx.createOscillator(), fl = ctx.createBiquadFilter(), g = ctx.createGain(), vib = ctx.createOscillator(), vg = ctx.createGain();
          o.type = "sawtooth"; o.frequency.setValueAtTime(f0, ti); o.frequency.exponentialRampToValueAtTime(f0 * 0.62, ti + 0.26);
          vib.frequency.value = 24; vg.gain.value = 35; vib.connect(vg); vg.connect(o.frequency);
          fl.type = "bandpass"; fl.frequency.value = 1500; fl.Q.value = 1.2;
          g.gain.setValueAtTime(0.0001, ti); g.gain.exponentialRampToValueAtTime(0.05, ti + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, ti + 0.28);
          o.connect(fl); fl.connect(g); g.connect(P.g); o.start(ti); vib.start(ti); o.stop(ti + 0.3); vib.stop(ti + 0.3);
        }
      }
      setTimeout(() => mouette(false), 6000 + Math.random() * 14000);
    }
  };
  // Annonces VHF du comité (Charles) : grésillement + voix de synthèse du téléphone, une à la fois
  S.vhfFile = [];
  S.vhf = function (txt, langue) {
    if (!S.actif || S.coupe || !txt || !window.speechSynthesis || (ILCA.stock && ILCA.stock.options.vhf === false)) return;
    if (S.vhfFile.length > 2) S.vhfFile.shift();
    S.vhfFile.push({ txt, langue, radio: true }); if (!S.vhfEnCours) vhfSuivant();
  };
  // commentateur : même file que la VHF (une voix à la fois), sans grésillement ; abandonné si la file est pleine
  S.commenter = function (txt, langue, v) {
    if (!S.actif || S.coupe || !txt || !window.speechSynthesis || (ILCA.stock && ILCA.stock.options.commentateurVoix === false)) return false;
    if (S.vhfFile.length > 1) return false;
    S.vhfFile.push({ txt, langue, radio: false, pitch: v && v.pitch, rate: v && v.rate }); if (!S.vhfEnCours) vhfSuivant();
    return true;
  };
  function crepitement(d) {
    const ctx = S.ctx, sr = ctx.sampleRate, len = Math.floor(sr * d), b = ctx.createBuffer(1, len, sr), x = b.getChannelData(0);
    for (let i = 0; i < len; i++) x[i] = (Math.random() * 2 - 1) * (0.6 + 0.4 * Math.sin(i / sr * 90));
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = b; f.type = "bandpass"; f.frequency.value = 2200; f.Q.value = 0.9;
    g.gain.value = (ILCA.volumesSon && ILCA.volumesSon.vhf != null ? ILCA.volumesSon.vhf : 0.25);
    src.connect(f); f.connect(g); g.connect(S.master || ctx.destination); src.start();
  }
  function vhfSuivant() {
    const a = S.vhfFile.shift(); if (!a) { S.vhfEnCours = false; return; }
    S.vhfEnCours = true;
    if (a.radio) try { crepitement(0.22); } catch (e) {}
    const u = new SpeechSynthesisUtterance(a.txt);
    u.lang = a.langue === "en" ? "en-GB" : "fr-FR"; u.rate = a.rate || 1.08; u.pitch = a.pitch || 0.85; u.volume = 1;
    let fini = false; const fin = () => { if (fini) return; fini = true; if (a.radio) try { crepitement(0.12); } catch (e) {} setTimeout(vhfSuivant, 400); };
    u.onend = fin; u.onerror = fin; setTimeout(fin, 9000);
    setTimeout(() => { try { speechSynthesis.speak(u); } catch (e) { fin(); } }, a.radio ? 230 : 0);
  }

  // Fanfare drôle du podium (Charles) : petite marche au kazoo (dents de scie qui vibrent) + trombone qui glisse à la fin
  S.fanfare = function () {
    if (!S.actif || S.coupe) return;
    const ctx = S.ctx, t0 = ctx.currentTime + 0.05, vol = (ILCA.volumesSon && ILCA.volumesSon.fanfare) || 0.16;
    const f = n => 440 * Math.pow(2, (n - 69) / 12);
    // [note MIDI, début (temps), durée (temps)] ; 1 temps = 0,16 s
    const air = [[72, 0, 1], [72, 1, 1], [72, 2, 1], [77, 3, 3], [79, 6, 1], [81, 7, 2], [79, 9, 1], [81, 10, 1], [84, 11, 4], [83, 16, 1], [81, 17, 1], [79, 18, 1], [77, 19, 2], [76, 21, 1], [77, 22, 5]];
    const q = 0.16;
    const voix = (n, d, l, type, detune, g0) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain(), fl = ctx.createBiquadFilter();
      o.type = type; o.frequency.value = f(n); o.detune.value = detune;
      lfo.frequency.value = 6.5; lg.gain.value = f(n) * 0.012; lfo.connect(lg); lg.connect(o.frequency);
      fl.type = "bandpass"; fl.frequency.value = 1300; fl.Q.value = 0.8;
      const a = t0 + d * q, b = a + l * q;
      g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(g0, a + 0.02); g.gain.setValueAtTime(g0, b - 0.04); g.gain.linearRampToValueAtTime(0, b);
      o.connect(fl); fl.connect(g); g.connect(S.master); o.start(a); lfo.start(a); o.stop(b + 0.05); lfo.stop(b + 0.05);
    };
    for (const [n, d, l] of air) { voix(n, d, l, "sawtooth", 0, vol); voix(n - 12, d, l, "square", 7, vol * 0.35); }
    // trombone qui dégringole (« pouêt pouêt pouêêêt »)
    const tb = t0 + 28 * q;
    [[0, 0.22, 58], [0.3, 0.22, 57], [0.6, 0.9, 56]].forEach(([d, l, n]) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), fl = ctx.createBiquadFilter(); o.type = "sawtooth";
      o.frequency.setValueAtTime(f(n), tb + d); if (l > 0.5) o.frequency.linearRampToValueAtTime(f(n) * 0.8, tb + d + l);
      fl.type = "lowpass"; fl.frequency.value = 900;
      g.gain.setValueAtTime(0, tb + d); g.gain.linearRampToValueAtTime(vol * 1.2, tb + d + 0.03); g.gain.linearRampToValueAtTime(0, tb + d + l);
      o.connect(fl); fl.connect(g); g.connect(S.master); o.start(tb + d); o.stop(tb + d + l + 0.05);
    });
  };
  // bouchon de champagne
  S.bouchon = function () {
    if (!S.actif || S.coupe) return;
    const ctx = S.ctx, t0 = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine"; o.frequency.setValueAtTime(900, t0); o.frequency.exponentialRampToValueAtTime(180, t0 + 0.08);
    g.gain.setValueAtTime(0.5, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.12);
    o.connect(g); g.connect(S.master); o.start(t0); o.stop(t0 + 0.15);
  };

  // applaudissements à l'arrivée (Charles) : claquements de mains synthétisés une fois, rejoués ; k = 0..1 (force)
  S.applaudir = function (k) {
    if (!S.actif || S.coupe) return;
    const ctx = S.ctx, t0 = ctx.currentTime;
    if (S.tApplaus && t0 - S.tApplaus < 1.2) return;   // plusieurs arrivées serrées : un seul applaudissement
    S.tApplaus = t0;
    if (!S.bufApplaus) {
      const sr = ctx.sampleRate, len = Math.floor(sr * 2.8), b = ctx.createBuffer(1, len, sr), d = b.getChannelData(0);
      for (let c = 0; c < 70; c++) {   // ~70 claquements, de plus en plus rares
        const tc = Math.pow(Math.random(), 1.6) * 2.5, i0 = Math.floor(tc * sr), a = (0.5 + Math.random() * 0.5) * (1 - tc / 2.8), dur = Math.floor(sr * (0.012 + Math.random() * 0.012));
        for (let i = 0; i < dur && i0 + i < len; i++) d[i0 + i] += (Math.random() * 2 - 1) * a * Math.exp(-i / (dur * 0.3));
      }
      S.bufApplaus = b;
    }
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = S.bufApplaus; f.type = "bandpass"; f.frequency.value = 1700; f.Q.value = 0.7;
    g.gain.value = 0.5 * Math.max(0.1, Math.min(1, k == null ? 1 : k));
    src.connect(f); f.connect(g); g.connect(S.master); src.start(t0);
  };
  // contact entre deux coques : choc sourd (bruit grave) + « toc » de coque creuse
  S.contact = function (force) {
    if (!S.actif || S.coupe) return;
    const ctx = S.ctx, t0 = ctx.currentTime, k = Math.max(0.3, Math.min(1, force || 0.5));
    const g = S.chocG.gain; g.cancelScheduledValues(t0); g.setValueAtTime(0.9 * k, t0); g.exponentialRampToValueAtTime(0.0001, t0 + 0.35);
    const o = ctx.createOscillator(), og = ctx.createGain(); o.type = "triangle";
    o.frequency.setValueAtTime(190, t0); o.frequency.exponentialRampToValueAtTime(70, t0 + 0.18);
    og.gain.setValueAtTime(0.0001, t0); og.gain.exponentialRampToValueAtTime(0.5 * k, t0 + 0.01); og.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);
    o.connect(og); og.connect(S.master); o.start(t0); o.stop(t0 + 0.25);
  };
  // sifflet du jury : n coups brefs
  S.sifflet = function (n) {
    if (!S.actif || S.coupe) return;
    const ctx = S.ctx;
    for (let i = 0; i < (n || 1); i++) {
      const t0 = ctx.currentTime + i * 0.35, d = 0.25;
      const o = ctx.createOscillator(), lfo = ctx.createOscillator(), lg = ctx.createGain(), g = ctx.createGain();
      o.type = "sine"; o.frequency.value = 2800; lfo.frequency.value = 38; lg.gain.value = 140;
      lfo.connect(lg); lg.connect(o.frequency);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.18, t0 + 0.02); g.gain.setValueAtTime(0.18, t0 + d - 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
      o.connect(g); g.connect(S.master); o.start(t0); lfo.start(t0); o.stop(t0 + d + 0.02); lfo.stop(t0 + d + 0.02);
    }
  };
  // deux hors-bord : grondement grave qui monte avec le régime (rpm 0..1), plus fort quand l'hélice sort de l'eau.
  // vol : 0..1 (distance), coupe le son quand le semi-rigide est loin.
  S.moteur = function (rpm, vol) {
    if (!S.actif || S.coupe) return;
    const ctx = S.ctx, now = ctx.currentTime;
    if (!S.motG) {
      S.motF = ctx.createBiquadFilter(); S.motF.type = "lowpass"; S.motF.frequency.value = 500; S.motF.Q.value = 2;
      S.motG = ctx.createGain(); S.motG.gain.value = 0; S.motF.connect(S.motG); S.motG.connect(S.master);
      S.motO = [0, 1.013, 0.5].map((k, i) => { const o = ctx.createOscillator(); o.type = i === 2 ? "square" : "sawtooth"; o.frequency.value = 40; const g = ctx.createGain(); g.gain.value = i === 2 ? 0.25 : 0.5; o.connect(g); g.connect(S.motF); o.start(); return { o, k: k || 1 }; });
    }
    const f = 32 + 270 * rpm;   // V6 : 3 allumages par tour
    for (const m of S.motO) m.o.frequency.setTargetAtTime(f * m.k, now, 0.08);
    S.motF.frequency.setTargetAtTime(300 + 2200 * rpm, now, 0.1);
    S.motG.gain.setTargetAtTime(Math.max(0, Math.min(1, vol)) * (0.05 + 0.16 * rpm) * Math.min(1, rpm / 0.1), now, 0.1);   // moteurs coupés : silence
  };
  // ZOD : V10 biturbo (Charles 21/12). Régime 0..1 (ralenti 0,12 ≈ 900 tr/min, 1 ≈ 8 000 tr/min) ; un V10 4 temps
  // allume 5 fois par tour : fondamentale = tr/min / 12 (75 Hz au ralenti, 670 Hz au rupteur). Deux bancs légèrement
  // décalés (battement), sous-harmonique pour le grondement, saturation, filtre qui s'ouvre avec le régime.
  // Turbos : sifflement qui monte avec la pression (retard de 0,6 s), souffle ; gaz coupés en charge : « pschhh » de la
  // soupape de décharge et quelques pétarades à l'échappement. Réglages : ILCA.sonV10 (data/semirigide.js).
  S.v10 = function (rpm, vol, gaz) {
    if (!S.actif || S.coupe) return;
    const ctx = S.ctx, now = ctx.currentTime, C = ILCA.sonV10 || {}, V = S.V10 || (S.V10 = creerV10(ctx));
    vol = Math.max(0, Math.min(1, vol || 0)); gaz = Math.max(0, gaz || 0);
    const trMin = 650 + Math.max(0, rpm - 0.12) / 0.88 * ((C.rupteur || 8000) - 650), f = trMin / 12;
    V.o[0].frequency.setTargetAtTime(f, now, 0.05); V.o[1].frequency.setTargetAtTime(f * 1.006, now, 0.05);
    V.o[2].frequency.setTargetAtTime(f * 0.5, now, 0.05); V.o[3].frequency.setTargetAtTime(f * 2.01, now, 0.05);
    V.f.frequency.setTargetAtTime(380 + 4200 * rpm * rpm + 900 * gaz, now, 0.08);
    // pression des turbos : monte en charge avec du retard, retombe vite
    const tN = performance.now() / 1000, dt = Math.min(0.1, tN - (V.tP || tN)); V.tP = tN;
    const cible = gaz * Math.min(1, rpm * 1.3);
    V.boost += (cible - V.boost) * Math.min(1, dt / (cible > V.boost ? (C.retardTurbo || 0.6) : 0.25));
    V.tw.frequency.setTargetAtTime(1600 + 5600 * V.boost, now, 0.06);
    V.twG.gain.setTargetAtTime(vol * (C.sifflet || 0.03) * V.boost * V.boost, now, 0.08);
    V.wf.frequency.setTargetAtTime(2200 + 3800 * V.boost, now, 0.08);
    V.wG.gain.setTargetAtTime(vol * (C.souffle || 0.05) * V.boost, now, 0.08);
    const on = Math.min(1, rpm / 0.1);
    V.g.gain.setTargetAtTime(vol * on * (C.volume || 0.2) * (0.35 + 0.65 * rpm) * (0.8 + 0.2 * gaz), now, 0.06);
    // soupape de décharge + pétarades quand on coupe les gaz en pleine charge
    if (V.gazPrec - gaz > 0.35 && V.boost > 0.45 && tN - (V.tBov || 0) > 1) { V.tBov = tN; pschh(ctx, vol * V.boost); petarades(ctx, vol); }
    V.gazPrec = V.gazPrec == null ? gaz : V.gazPrec + (gaz - V.gazPrec) * Math.min(1, dt / 0.15);
  };
  function creerV10(ctx) {
    const V = { boost: 0, gazPrec: 0 };
    V.g = ctx.createGain(); V.g.gain.value = 0; V.g.connect(S.master);
    V.f = ctx.createBiquadFilter(); V.f.type = "lowpass"; V.f.Q.value = 3; V.f.frequency.value = 600; V.f.connect(V.g);
    const sat = ctx.createWaveShaper(), n = 1024, cu = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; cu[i] = Math.tanh(2.6 * x); }
    sat.curve = cu; sat.connect(V.f);
    V.o = [["sawtooth", 0.45], ["sawtooth", 0.4], ["square", 0.22], ["sine", 0.12]].map(([ty, gv]) => {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = ty; o.frequency.value = 75; g.gain.value = gv; o.connect(g); g.connect(sat); o.start(); return o;
    });
    // turbos : sifflement + souffle
    V.tw = ctx.createOscillator(); V.tw.type = "sine"; V.tw.frequency.value = 1600; V.twG = ctx.createGain(); V.twG.gain.value = 0; V.tw.connect(V.twG); V.twG.connect(S.master); V.tw.start();
    if (S.bufBruit) {
      const b = ctx.createBufferSource(); b.buffer = S.bufBruit; b.loop = true;
      V.wf = ctx.createBiquadFilter(); V.wf.type = "bandpass"; V.wf.Q.value = 6; V.wf.frequency.value = 2500;
      V.wG = ctx.createGain(); V.wG.gain.value = 0; b.connect(V.wf); V.wf.connect(V.wG); V.wG.connect(S.master); b.start();
    } else { V.wf = ctx.createBiquadFilter(); V.wG = ctx.createGain(); }
    return V;
  }
  function pschh(ctx, k) {
    if (!S.bufBruit) return;
    const t0 = ctx.currentTime, b = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    b.buffer = S.bufBruit; f.type = "bandpass"; f.Q.value = 1.2; f.frequency.setValueAtTime(3200, t0); f.frequency.exponentialRampToValueAtTime(1400, t0 + 0.5);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.32 * Math.max(0.2, k), t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.6);
    b.connect(f); f.connect(g); g.connect(S.master); b.start(t0, Math.random()); b.stop(t0 + 0.65);
  }
  function petarades(ctx, k) {
    const t0 = ctx.currentTime, nP = 3 + Math.floor(Math.random() * 4);
    for (let i = 0; i < nP; i++) {
      const ti = t0 + 0.12 + i * (0.06 + Math.random() * 0.1), o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
      o.type = "square"; o.frequency.setValueAtTime(90 + Math.random() * 60, ti); f.type = "lowpass"; f.frequency.value = 1800;
      g.gain.setValueAtTime(0.0001, ti); g.gain.exponentialRampToValueAtTime(0.28 * Math.max(0.2, k), ti + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, ti + 0.05);
      o.connect(f); f.connect(g); g.connect(S.master); o.start(ti); o.stop(ti + 0.06);
    }
  }
  // démarreur des hors-bord : le moteur tousse 3-4 fois puis prend (0,8 s)
  S.demarreur = function () {
    if (!S.actif || S.coupe) return;
    const ctx = S.ctx, t0 = ctx.currentTime;
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = "sawtooth"; o.frequency.setValueAtTime(14, t0); o.frequency.linearRampToValueAtTime(22, t0 + 0.6); o.frequency.linearRampToValueAtTime(60, t0 + 0.8);
    f.type = "lowpass"; f.frequency.value = 700;
    g.gain.setValueAtTime(0.0001, t0);
    for (let i = 0; i < 4; i++) { const ti = t0 + i * 0.16; g.gain.exponentialRampToValueAtTime(0.22, ti + 0.03); g.gain.exponentialRampToValueAtTime(0.04, ti + 0.13); }
    g.gain.exponentialRampToValueAtTime(0.2, t0 + 0.75); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.0);
    o.connect(f); f.connect(g); g.connect(S.master); o.start(t0); o.stop(t0 + 1.05);
  };
  // sifflet long (drapeau vert)
  S.siffletLong = function () {
    if (!S.actif || S.coupe) return;
    const ctx = S.ctx, t0 = ctx.currentTime, d = 0.9;
    const o = ctx.createOscillator(), lfo = ctx.createOscillator(), lg = ctx.createGain(), g = ctx.createGain();
    o.type = "sine"; o.frequency.value = 2800; lfo.frequency.value = 38; lg.gain.value = 140; lfo.connect(lg); lg.connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.18, t0 + 0.03); g.gain.setValueAtTime(0.18, t0 + d - 0.06); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    o.connect(g); g.connect(S.master); o.start(t0); lfo.start(t0); o.stop(t0 + d + 0.02); lfo.stop(t0 + d + 0.02);
  };
  ILCA.son = S;
})();
