// =====================================================================
// RÉSEAU (multijoueur) : connexion WebSocket au serveur, reconnexion automatique,
// tampon des états reçus pour faire glisser les autres bateaux en douceur (interpolation).
// Adresse du serveur : data/reseau.js (ILCA.serveurMulti), ou localStorage « ilca-serveur » pour tester.
// =====================================================================
(function () {
  const ILCA = window.ILCA;
  const VERSION = 2, RETARD = 0.15;   // s : on affiche les autres avec 150 ms de retard pour toujours avoir deux états entre lesquels glisser
  const N = { ws: null, id: null, jeton: null, salon: null, voulu: false, ecouteurs: {}, decalage: 0, essais: 0, tampons: {}, tamponsJ: {} };
  try { N.jeton = sessionStorage.getItem("ilca-jeton"); } catch (e) {}

  N.adresse = () => { try { const l = localStorage.getItem("ilca-serveur"); if (l) return l; } catch (e) {} return ILCA.serveurMulti || ""; };
  N.disponible = () => !!N.adresse();
  N.sur = (t, f) => { (N.ecouteurs[t] = N.ecouteurs[t] || []).push(f); };
  const emettre = (t, m) => (N.ecouteurs[t] || []).forEach(f => { try { f(m); } catch (e) { console.error(e); } });
  N.envoyer = msg => { if (N.ws && N.ws.readyState === 1) { N.ws.send(JSON.stringify(msg)); return true; } return false; };
  N.connecte = () => !!(N.ws && N.ws.readyState === 1 && N.id);

  // ouvre la connexion (et la rouvre toute seule si elle tombe, tant qu'on est en multijoueur)
  N.connecter = function (profil) {
    N.profil = profil || N.profil; N.voulu = true;
    return new Promise((ok, ko) => {
      if (N.connecte()) { ok(); return; }
      let fini = false;
      const url = N.adresse(); if (!url) { ko(new Error("Pas de serveur")); return; }
      let ws; try { ws = new WebSocket(url); } catch (e) { ko(e); return; }
      N.ws = ws;
      const delai = setTimeout(() => { if (!fini) { fini = true; try { ws.close(); } catch (e) {} ko(new Error("Le serveur ne répond pas")); } }, 8000);
      ws.onopen = () => { const p = N.profil || {}; ws.send(JSON.stringify({ t: "bonjour", v: VERSION, jeton: N.jeton, pseudo: p.nom, numero: p.numero, nation: p.nation, gilet: p.gilet, club: p.club || "", skin: ILCA.stock && ILCA.stock.skinIds ? ILCA.stock.skinIds() : "", zod: ILCA.stock && ILCA.stock.zod ? JSON.stringify(ILCA.stock.zod) : "" })); };
      ws.onmessage = ev => {
        let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
        if (m.t === "bienvenue") { N.id = m.id; N.jeton = m.jeton; N.essais = 0; try { sessionStorage.setItem("ilca-jeton", m.jeton); } catch (e) {} if (!fini) { fini = true; clearTimeout(delai); ok(); } emettre("connecte", m); N.ping(); return; }
        if (m.t === "erreur" && !fini) { fini = true; clearTimeout(delai); ko(new Error(m.txt)); }
        if (m.t === "pong") { const rtt = (performance.now() - m.c) / 1000; N.rtt = rtt; return; }
        if (m.t === "salon") N.salon = m;
        if (m.t === "sorti") N.salon = null;
        if (m.t === "etats") recevoirEtats(m);
        emettre(m.t, m);
      };
      ws.onclose = () => {
        if (N.ws !== ws) return;
        N.ws = null; N.id = null; emettre("coupe", {});
        if (!fini) { fini = true; clearTimeout(delai); ko(new Error("Connexion impossible")); return; }
        if (N.voulu) { N.essais++; setTimeout(() => { if (N.voulu && !N.ws) N.connecter().catch(() => {}); }, Math.min(8000, 1000 * N.essais)); }   // reconnexion auto
      };
      ws.onerror = () => {};
    });
  };
  N.deconnecter = () => { N.voulu = false; N.salon = null; if (N.ws) { try { N.ws.close(); } catch (e) {} } N.ws = null; N.id = null; };
  N.ping = () => N.envoyer({ t: "ping", c: performance.now() });

  // états de la flotte : on garde les 20 derniers par bateau, horodatés à la réception
  function recevoirEtats(m) {
    const t = performance.now() / 1000;
    for (const e of m.b) { const tb = N.tampons[e[0]] || (N.tampons[e[0]] = []); tb.push({ t, e }); if (tb.length > 20) tb.shift(); }
    for (const e of (m.j || [])) { const tb = N.tamponsJ[e[0]] || (N.tamponsJ[e[0]] = []); tb.push({ t, e }); if (tb.length > 20) tb.shift(); }   // semi-rigides du jury
    N.cT = m.cT; N.tCT = t;
  }
  N.vider = () => { N.tampons = {}; N.tamponsJ = {}; };
  // semi-rigide du jury id : { x, z, cap, v, trim, gaz, volant, drapeau } (null s'il n'a rien envoyé depuis 3 s)
  N.interpolerSemi = function (id) {
    const tb = N.tamponsJ[id]; if (!tb || !tb.length) return null;
    const t = performance.now() / 1000 - RETARD;
    if (t - tb[tb.length - 1].t > 3) return null;
    let a = tb[0], b = tb[tb.length - 1];
    for (let i = tb.length - 1; i > 0; i--) if (tb[i - 1].t <= t) { a = tb[i - 1]; b = tb[i]; break; }
    const k = b.t > a.t ? Math.max(0, Math.min(1.5, (t - a.t) / (b.t - a.t))) : 1, A = a.e, B = b.e, L = i => A[i] + (B[i] - A[i]) * k;
    return { x: L(1), z: L(2), cap: A[3] + wrap(B[3] - A[3]) * k, v: L(4), trim: L(5), gaz: L(6), volant: L(7), drapeau: B[8] | 0, eteint: !!(B[9] | 0) };
  };
  const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  // pose sur s l'état du bateau id à l'instant (maintenant - RETARD), en glissant entre les deux états qui l'entourent
  N.interpoler = function (id, s) {
    const tb = N.tampons[id]; if (!tb || !tb.length) return false;
    const t = performance.now() / 1000 - RETARD;
    let a = tb[0], b = tb[tb.length - 1];
    for (let i = tb.length - 1; i > 0; i--) if (tb[i - 1].t <= t) { a = tb[i - 1]; b = tb[i]; break; }
    const k = b.t > a.t ? Math.max(0, Math.min(1.5, (t - a.t) / (b.t - a.t))) : 1, A = a.e, B = b.e;
    const L = (i) => A[i] + (B[i] - A[i]) * k;
    s.x = L(1); s.z = L(2); s.cap = A[3] + wrap(B[3] - A[3]) * k; s.v = L(4); s.th = L(5); s.coteBome = B[6]; s.ecoute = L(7); s.barre = L(8);
    s.chavire = !!B[9]; s.surf = L(10); s.vx = L(11); s.vz = L(12); s.TWA = B[13]; s.AWA = B[14]; s.vol = B[15] != null ? L(15) : 0; s.spi = !!B[16];
    s.sog = Math.hypot(s.vx, s.vz);
    return true;
  };
  ILCA.reseau = N;
})();
