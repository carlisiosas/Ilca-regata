// =====================================================================
// VENT DU LIEU — sans affichage, réutilisable par le serveur (graine fixe).
// Régimes horaires (ex. Pelèr / Ora), oscillations, bascules persistantes,
// risées et molles qui se déplacent avec le vent, effets de côte.
// =====================================================================
(function (G) {
  const ILCA = G.ILCA;
  const D2R = Math.PI / 180;
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const lerp = (a, b, t) => a + (b - a) * t;
  const wrap180 = a => ((a + 180) % 360 + 360) % 360 - 180;
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  // ---------- Relief : décodage + distance à la côte ----------
  function chargerRelief(nom) {
    const R = ILCA.reliefs && ILCA.reliefs[nom];
    if (!R) return null;
    if (R.h) return R;
    const bin = atob(R.donnees), n = R.nx * R.nz;
    const v = new Uint8Array(n); for (let i = 0; i < n; i++) v[i] = bin.charCodeAt(i);
    R.v = v;
    R.h = new Float32Array(n); for (let i = 0; i < n; i++) R.h[i] = v[i] === 0 ? -12 : (R.base + (v[i] - 1) * R.ech) - R.base + 1;
    // distance à la terre (chanfrein 2 passes), en mètres
    const d = new Float32Array(n), INF = 1e9, nx = R.nx, nz = R.nz, p = R.pas, dg = p * Math.SQRT2;
    for (let i = 0; i < n; i++) d[i] = v[i] === 0 ? INF : 0;
    for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
      const j = k * nx + i; if (!d[j]) continue;
      if (i > 0) d[j] = Math.min(d[j], d[j - 1] + p);
      if (k > 0) { d[j] = Math.min(d[j], d[j - nx] + p); if (i > 0) d[j] = Math.min(d[j], d[j - nx - 1] + dg); if (i < nx - 1) d[j] = Math.min(d[j], d[j - nx + 1] + dg); }
    }
    for (let k = nz - 1; k >= 0; k--) for (let i = nx - 1; i >= 0; i--) {
      const j = k * nx + i; if (!d[j]) continue;
      if (i < nx - 1) d[j] = Math.min(d[j], d[j + 1] + p);
      if (k < nz - 1) { d[j] = Math.min(d[j], d[j + nx] + p); if (i < nx - 1) d[j] = Math.min(d[j], d[j + nx + 1] + dg); if (i > 0) d[j] = Math.min(d[j], d[j + nx - 1] + dg); }
    }
    R.dist = d;
    return R;
  }
  function echant(R, arr, x, z) {
    const fx = (x - R.x0) / R.pas, fz = (z - R.z0) / R.pas;
    const i = clamp(Math.floor(fx), 0, R.nx - 2), k = clamp(Math.floor(fz), 0, R.nz - 2);
    const tx = clamp(fx - i, 0, 1), tz = clamp(fz - k, 0, 1), j = k * R.nx + i;
    return lerp(lerp(arr[j], arr[j + 1], tx), lerp(arr[j + R.nx], arr[j + R.nx + 1], tx), tz);
  }
  const altitude = (R, x, z) => R ? echant(R, R.h, x, z) : -12;
  const distCote = (R, x, z) => R ? echant(R, R.dist, x, z) : 1e6;
  const estEau = (R, x, z) => !R || altitude(R, x, z) < 0;

  // ---------- Régimes horaires ----------
  function envelope(rg, h) {
    if (h < rg.de || h > rg.a) return 0;
    const fin = rg.picFin != null ? rg.picFin : rg.pic;   // plateau entre pic et picFin
    const up = clamp((h - rg.de) / Math.max(0.3, rg.pic - rg.de), 0, 1), dn = clamp((rg.a - h) / Math.max(0.3, rg.a - fin), 0, 1);
    return Math.sin(Math.min(up, dn) * Math.PI / 2);
  }
  function regimeA(lieu, h) {
    if (!lieu.regimes) return { dir: lieu.ventDirection, force: lieu.ventForce, nom: lieu.rafalesReel != null ? "Conditions réelles" : "", oscill: { amp: 6, per: 300 }, rafales: lieu.rafalesReel != null ? lieu.rafalesReel : 0.15 };
    let best = null, bw = 0;
    for (const rg of lieu.regimes) { const e = envelope(rg, h); if (e > bw) { bw = e; best = rg; } }
    const calme = lieu.calme || { force: 3, dir: 90 };
    if (!best || bw < 0.05) return { dir: calme.dir, force: calme.force, nom: "Calme / transition", oscill: { amp: 35, per: 200 }, rafales: 0.35 };
    const f = lerp(calme.force, lerp(best.force[0], best.force[1], bw), clamp(bw * 1.6, 0, 1));
    return { dir: best.dir, force: f, nom: best.nom, oscill: best.oscill, rafales: best.rafales, coteFort: best.coteFort };
  }

  // ---------- Modèle ----------
  function creer(lieu, opts) {
    const o = Object.assign({ heure: 14, graine: 7, forceImposee: null, dirImposee: null, journee: null, reel: null }, opts);
    // type de journée (ex. mistral / thermique) : remplace régimes, calme et mer du lieu
    if (lieu.journees) { const j = lieu.journees[o.journee] || lieu.journees[Object.keys(lieu.journees)[0]]; lieu = Object.assign({}, lieu, j); }
    // conditions réelles : un seul régime constant, tel quel (pas de plafond)
    if (o.reel) lieu = Object.assign({}, lieu, { regimes: null, ventDirection: o.reel.dir, ventForce: o.reel.force, rafalesReel: o.reel.rafales });
    const R = lieu.relief ? chargerRelief(lieu.relief) : null;
    const r = rng(o.graine);
    const M = { lieu, R, heure0: o.heure, t: 0, puffs: [], derive: 0, deriveV: 0, phase: r() * 6.28, phase2: r() * 6.28, r, forceImposee: o.forceImposee, dirImposee: o.dirImposee, reel: o.reel };
    M.heure = () => M.heure0 + M.t / 3600;
    // TYPE DE VENT tiré au hasard à chaque course (Charles) : bascules marquées de 15 à 40°, côté favorable pas évident.
    // oscillant : gauche/droite régulier (virer sur les refusantes) ; persistant : le vent tourne d'un côté pendant
    // la course (aller du côté où il tourne) ; mixte : oscillations + rotation lente. Réglages : data/physique.js typesVent.
    {
      const TV = (ILCA.physique && ILCA.physique.typesVent) || {}, types = TV.tirage || ["oscillant", "persistant", "mixte"];
      const type = o.typeVent || types[Math.floor(r() * types.length)], amp = (TV.ampMin || 15) + r() * ((TV.ampMax || 40) - (TV.ampMin || 15));
      const sens = r() < 0.5 ? -1 : 1, dureeRef = TV.dureeRef || 480;
      M.typeVent = type;
      M.bascule = type === "oscillant" ? { osc: amp / 2, per: 200 + r() * 260, rot: 0 }
        : type === "persistant" ? { osc: 2.5, per: 300, rot: sens * amp / dureeRef, max: amp }
        : { osc: amp * 0.3, per: 220 + r() * 200, rot: sens * amp * 0.6 / dureeRef, max: amp * 0.6 };
      M.bascule.ph = r() * 6.28;
    }
    // nuages : dérive avec le vent en altitude (~1,6 × le vent de surface), partagée avec le rendu ;
    // grains : quelques gros nuages noirs qui apportent pression + bascule, puis une molle derrière (Charles)
    M.nuage = { x: 0, z: 0 }; M.grains = [];
    // course de nuit (data/physique.js nuit) : le vent est celui de l'après-midi
    const PN = ILCA.physique && ILCA.physique.nuit;
    M.heureVent = () => { const h = M.heure(); return PN && o.heure >= PN.debut ? PN.heureVent + (h - o.heure) : h; };
    M.regime = () => regimeA(lieu, M.heureVent());
    M.base = () => {
      const rg = M.regime();
      const f = M.forceImposee != null ? M.forceImposee : rg.force;
      const Bq = M.bascule, rot = Bq.rot ? clamp(Bq.rot * M.t, -Bq.max, Bq.max) : 0;
      const d = (M.dirImposee != null ? M.dirImposee : rg.dir) + Bq.osc * Math.sin(2 * Math.PI * M.t / Bq.per + Bq.ph) + Bq.osc * 0.25 * Math.sin(2 * Math.PI * M.t / (Bq.per * 0.37) + M.phase2) + rot + M.derive * 0.35;
      const fo = f * (1 + 0.06 * Math.sin(2 * Math.PI * M.t / 170 + M.phase2));
      return { dir: d, force: fo, rg };
    };
    // risées / molles
    M.avance = function (dt, cx, cz) {
      M.t += dt;
      // multijoueur : le serveur décide du vent (risées, grains, bascules) ; ici on fait seulement avancer ce qu'il a envoyé
      if (M.suiveur) {
        const b = M.base(), wd = b.dir * D2R, vx = -Math.sin(wd), vz = Math.cos(wd), spd = b.force * 0.514 * 0.85, vN = Math.max(2, b.force) * 0.5144 * 1.6;
        M.derive += M.deriveV * dt; M.nuage.x += vx * vN * dt; M.nuage.z += vz * vN * dt;
        for (const p of M.puffs) { p.age += dt; p.x += vx * spd * dt; p.z += vz * spd * dt; }
        return;
      }
      // bascule persistante : marche aléatoire lente, bornée
      M.deriveV += (r() - 0.5) * 0.02 * dt - M.derive * 0.0004 * dt;
      M.deriveV = clamp(M.deriveV, -0.04, 0.04);
      M.derive = clamp(M.derive + M.deriveV * dt, -12, 12);
      const b = M.base(), rg = b.rg;
      const wd = b.dir * D2R, vx = -Math.sin(wd), vz = Math.cos(wd), spd = b.force * 0.514 * 0.85;
      const RS = (ILCA.physique && ILCA.physique.risees) || {};
      const cible = Math.round((18 + 14 * (rg.rafales || 0.15) / 0.3) * (RS.facteur != null ? RS.facteur : 1));
      while (M.puffs.length < cible) {
        // apparaît au vent, à 0.3–2 km, réparti en travers
        const up = 300 + r() * 1700, lat = (r() - 0.5) * 3000;
        const molle = r() < 0.35;
        M.puffs.push({
          x: cx - vx * up + vz * lat, z: cz - vz * up - vx * lat,
          // risée ≈ +5 nds (Charles) qui peut amener une bascule ; molle nette
          r: 90 + r() * 200, I: molle ? -(0.14 + r() * 0.14) : Math.min(0.6, (4 + r() * 2.5) / Math.max(6, b.force) + r() * (rg.rafales || 0.15) * 0.4),
          dd: (r() - 0.5) * (RS.bascule != null ? RS.bascule : 22), age: 0, vie: 120 + r() * 160
        });
      }
      // dérive des nuages et grains
      const vN = Math.max(2, b.force) * 0.5144 * 1.6;
      M.nuage.x += vx * vN * dt; M.nuage.z += vz * vN * dt;
      const nG = (ILCA.physique && ILCA.physique.grains != null) ? ILCA.physique.grains : 2;
      while (M.grains.length < nG) {
        const up = (M.grains.length || M.t > 5 ? 2600 : 700) + r() * 2600, lat = (r() - 0.5) * 2600;   // on les voit arriver de loin (2,6-5 km : plusieurs minutes)
        M.grains.push({ x0: cx - vx * up + vz * lat - M.nuage.x, z0: cz - vz * up - vx * lat - M.nuage.z, r: 420 + r() * 380, I: 0.6 + r() * 0.4, dd: (r() < 0.5 ? -1 : 1) * (8 + r() * 10) });
      }
      for (let i = M.grains.length - 1; i >= 0; i--) {
        const g = M.grains[i], gx = g.x0 + M.nuage.x, gz = g.z0 + M.nuage.z, dx = gx - cx, dz = gz - cz;
        if ((dx * vx + dz * vz) > 2500 || dx * dx + dz * dz > 6500 * 6500) M.grains.splice(i, 1);   // passé loin sous le vent : un autre viendra
      }
      for (let i = M.puffs.length - 1; i >= 0; i--) {
        const p = M.puffs[i];
        p.age += dt; p.x += vx * spd * dt; p.z += vz * spd * dt;
        const dx = p.x - cx, dz = p.z - cz;
        if (p.age > p.vie || dx * dx + dz * dz > 3500 * 3500) M.puffs.splice(i, 1);
      }
    };
    M.fondu = p => Math.min(1, p.age / 25, (p.vie - p.age) / 25);
    // état du vent à partager (serveur → joueurs)
    M.exporter = () => ({ t: M.t, fi: M.forceImposee, derive: M.derive, deriveV: M.deriveV, nuage: M.nuage, grains: M.grains,
      puffs: M.puffs.map(p => ({ x: Math.round(p.x), z: Math.round(p.z), r: Math.round(p.r), I: +p.I.toFixed(3), dd: +p.dd.toFixed(1), age: +p.age.toFixed(1), vie: Math.round(p.vie) })) });
    M.appliquer = (e, retard) => {
      M.suiveur = true; const k = retard || 0; if (e.fi !== undefined) M.forceImposee = e.fi;
      M.t = e.t + k; M.derive = e.derive; M.deriveV = e.deriveV; M.nuage = Object.assign({}, e.nuage); M.grains = e.grains.map(g => Object.assign({}, g));
      M.puffs = e.puffs.map(p => Object.assign({}, p)); if (k > 0) { const t = M.t; M.t -= k; M.avance(k); M.t = t; }
    };
    // vent local (pour un bateau ou un point)
    M.a = function (x, z) {
      const b = M.base(); let dir = b.dir, f = b.force;
      let gi = 0, gd = 0;
      for (const p of M.puffs) {
        const dx = x - p.x, dz = z - p.z, q = (dx * dx + dz * dz) / (p.r * p.r);
        if (q > 6) continue;
        const w = Math.exp(-q) * M.fondu(p);
        gi += p.I * w; gd += p.dd * w;
      }
      // grains : sous le nuage et juste devant, pression (+35 %) et bascule ; derrière (déjà passé), molle
      { const wx = -Math.sin(b.dir * D2R), wz = Math.cos(b.dir * D2R);
        for (const g of M.grains) {
          const gx = g.x0 + M.nuage.x, gz = g.z0 + M.nuage.z, dx = x - gx, dz = z - gz;
          const al = dx * wx + dz * wz, la = dx * wz - dz * wx, rr = g.r;
          const dev = Math.exp(-((al - rr * 0.3) ** 2 + la * la) / (rr * rr));          // sous le nuage, un peu en avant
          const der = Math.exp(-((al + rr * 1.4) ** 2 + la * la) / (rr * rr * 1.4));   // traîne au vent du nuage = déjà passé
          gi += 0.35 * g.I * dev - 0.22 * g.I * der;
          // le vent tourne vers le nuage (Charles : nuage à droite → le vent prend de la droite) : face au vent, nuage à droite = vent qui adonne à droite
          gd += Math.abs(g.dd) * dev * Math.tanh(-la / (rr * 0.4));
        }
      }
      f *= 1 + clamp(gi, -0.4, 0.55); dir += gd;   // risée + grain qui se cumulent : pas plus de +55 %
      if (R) {
        const dc = distCote(R, x, z);
        // près de la côte : vent plus faible et qui longe la côte
        const k = clamp(dc / (lieu.effetCote || 450), 0, 1);
        const CT = (ILCA.physique && ILCA.physique.cote) || {};
        f *= lerp(CT.frottement != null ? CT.frottement : 0.7, 1, clamp(dc / (CT.distFrottement || 200), 0, 1));   // tout près du bord : vent freiné
        // dévent de la terre (vent qui vient de terre) : on cherche la terre au vent ; plus elle est haute, plus la molle
        // porte loin (falaise de 100 m ≈ 800 m), et le vent y est irrégulier en force et en direction (Charles)
        { const wx0 = Math.sin(dir * D2R), wz0 = -Math.cos(dir * D2R), pasD = 100, maxD = CT.deventMax || 1400;
          for (let du = pasD; du <= maxD; du += pasD) {
            const h = altitude(R, x + wx0 * du, z + wz0 * du);
            if (h > 0) {
              const L = clamp(Math.max(h, altitude(R, x + wx0 * (du + 150), z + wz0 * (du + 150))) * (CT.deventParMetre || 8), CT.deventMin || 250, maxD), q = clamp(du / L, 0, 1);
              if (q < 1) {
                const tt = M.t, irr = (Math.sin(x * 0.011 + tt * 0.21) + Math.sin(z * 0.013 - tt * 0.17) + Math.sin((x + z) * 0.007 + tt * 0.33)) / 3;
                f *= lerp(CT.deventForce || 0.5, 1, q * q) * (1 + (1 - q) * 0.3 * irr);
                dir += (1 - q) * (CT.deventBascule || 14) * Math.sin(x * 0.009 - z * 0.008 + tt * 0.12 + irr);
              }
              break;
            }
          } }
        if (dc < (CT.accelPortee || 700)) {
          const e = R.pas;
          const gx = distCote(R, x + e, z) - distCote(R, x - e, z), gz = distCote(R, x, z + e) - distCote(R, x, z - e);
          const gl = Math.hypot(gx, gz);
          if (gl > 1e-3) {
            // tangente à la côte la plus proche de la direction du vent
            const tx = -gz / gl, tz = gx / gl;
            const wx = -Math.sin(dir * D2R), wz = Math.cos(dir * D2R);
            const s = tx * wx + tz * wz >= 0 ? 1 : -1;
            const td = Math.atan2(-(s * tx), s * tz) / D2R;
            const parAvant = Math.abs(tx * wx + tz * wz);
            dir += wrap180(td - dir) * (1 - k) * 0.6;
            // vent qui longe la côte : il accélère (effet de côte / de pointe)
            // bande de vent plus fort à 150-500 m du bord, nulle tout près (frottement) et au large
            f *= 1 + (CT.acceleration != null ? CT.acceleration : 0.16) * Math.pow(parAvant, 2) * clamp((dc - 60) / 120, 0, 1) * clamp(((CT.accelPortee || 700) - dc) / 300, 0, 1);
          }
        }
        // côté du lac plus venté (rive ouest pour l'Ora, par ex.)
        if (b.rg.coteFort && lieu.axe != null) {
          const ax = lieu.axe * D2R, px = Math.cos(ax), pz = Math.sin(ax);          // perpendiculaire à l'axe, vers l'est
          const off = ((x - lieu.centre.x) * px + (z - lieu.centre.z) * pz) / 1500;
          f *= 1 + 0.12 * clamp(b.rg.coteFort === "ouest" ? -off : off, -1, 1);
        }
      }
      return { dir, force: Math.max(0, f), rafale: gi };
    };
    M.vagues = function () {   // clapot établi selon le vent du moment (+ vent contre courant), houle du lieu
      const b = M.base(), f = b.force, L = lieu.mer || {};
      let k = 1;
      const c = M.courant(lieu.centre ? lieu.centre.x : 0, lieu.centre ? lieu.centre.z : 0), cv = Math.hypot(c.x, c.z);
      if (cv > 0.05) { const wx = -Math.sin(b.dir * D2R), wz = Math.cos(b.dir * D2R); k += 0.3 * Math.max(0, -(wx * c.x + wz * c.z) / cv) * Math.min(2, cv / 0.514); }
      if (M.reel && M.reel.vagues != null) return { vagues: M.reel.vagues, houle: M.reel.houle || 0, houleLongueur: M.reel.houleLongueur || 60, houleDir: M.reel.houleDir, ventDir: b.dir };
      return { vagues: (L.clapotParNoeud || 0.022) * f * (f / 12) ** 0.4 * k, houle: L.houle || 0, houleLongueur: L.houleLongueur || 60, houleDir: L.houleDirection, ventDir: b.dir };
    };
    // Marée (onde M2, 12 h 25) : hauteur au-dessus des basses mers et courant (m/s) en un point
    M.maree = function () {
      const T = lieu.maree; if (!T) return null;
      const u = 2 * Math.PI * (M.heure() - T.heurePM) / 12.42;
      return { hauteur: T.marnage / 2 * (1 + Math.cos(u)), monte: Math.sin(u) < 0, force: -Math.sin(u) };
    };
    M.courant = function (x, z) {
      const T = lieu.maree, CF = lieu.courantFixe;
      let vx = 0, vz = 0;
      if (M.reel && M.reel.courant) { const c = M.reel.courant, d = c.dir * D2R; vx = Math.sin(d) * c.vitesse * 0.514; vz = -Math.cos(d) * c.vitesse * 0.514; }
      else if (T) {
        const m = M.maree(), sens = m.force >= 0 ? T.dirFlot : T.dirJusant, v = Math.abs(m.force) * T.courantMax * 0.514;
        const d = sens * D2R; vx = Math.sin(d) * v; vz = -Math.cos(d) * v;
      }
      if (CF) { const d = CF.dir * D2R; vx += Math.sin(d) * CF.vitesse * 0.514; vz += -Math.cos(d) * CF.vitesse * 0.514; }
      // zones : plus fort dans une passe, plus faible dans une anse ; et nul contre la côte
      let k = 1;
      for (const zn of ((T && T.zones) || [])) { const q = ((x - zn.x) ** 2 + (z - zn.z) ** 2) / (zn.r * zn.r); if (q < 4) k += (zn.k - 1) * Math.exp(-q); }
      if (R) k *= clamp(distCote(R, x, z) / 250, 0, 1);
      return { x: vx * k, z: vz * k };
    };
    return M;
  }

  ILCA.vent = { creer, chargerRelief, altitude, distCote, estEau };
})(typeof window !== "undefined" ? window : globalThis);
