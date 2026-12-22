// Idées des joueurs et compte admin (Charles 22/12) : serveur/admin.js.
// Écran « Idées » (accueil) : proposer une nouveauté, voter pour celles des autres, voir ce qui est prévu ou fait.
// Écran « Administration » (pseudo admin + code, ou bouton du Profil) : qui joue, statistiques, demandes, code à changer.
// Signe de vie toutes les minutes (/ping) : identifiant tiré au hasard sur l'appareil, pseudo, écran, série. Rien d'autre.
(function () {
  const ILCA = window.ILCA, ST = ILCA.stock, $ = id => document.getElementById(id);
  const en = () => ST.profil.langue === "en", L = (fr, a) => en() ? a : fr;
  const url = c => ILCA.partie && ILCA.partie.urlHttp ? ILCA.partie.urlHttp(c) : null;
  let qui; try { qui = localStorage.getItem("ilca-appareil"); } catch (e) {}
  if (!/^[a-z0-9]{8,24}$/.test(qui || "")) { qui = Array.from(crypto.getRandomValues(new Uint8Array(10)), b => (b % 36).toString(36)).join("") + "x0"; try { localStorage.setItem("ilca-appareil", qui); } catch (e) {} }
  async function appel(chemin, corps) {
    const u = url(chemin); if (!u) throw new Error(L("Pas de connexion au serveur.", "No connection to the server."));
    let r, o; try { r = await fetch(u, corps ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) } : undefined); o = await r.json(); }
    catch (e) { throw new Error(L("Le serveur ne répond pas.", "The server is not responding.")); }
    if (!r.ok) throw new Error(o.erreur || L("Erreur du serveur.", "Server error.")); return o;
  }
  const el = (p, tag, cl, txt) => { const e = document.createElement(tag); if (cl) e.className = cl; if (txt != null) e.textContent = txt; p.appendChild(e); return e; };
  const STAT = { nouvelle: ["Nouvelle", "New"], prevue: ["Prévue", "Planned"], faite: ["Dans le jeu", "In the game"], refusee: ["Refusée", "Declined"] };
  const st = k => STAT[k][en() ? 1 : 0];
  const quand = t => { const h = (Date.now() - t) / 3600000; return h < 1 ? L("à l'instant", "just now") : h < 24 ? L("il y a " + Math.floor(h) + " h", Math.floor(h) + " h ago") : L("il y a " + Math.floor(h / 24) + " j", Math.floor(h / 24) + " d ago"); };

  // ---------------------------------------------------------------- idées
  let idees = [];
  function listeIdees() {
    const c = $("ideesListe"); c.innerHTML = "";
    if (!idees.length) { el(c, "p", "small", L("Aucune idée pour l'instant. Propose la première.", "No ideas yet. Suggest the first one.")); return; }
    for (const i of idees) {
      const l = el(c, "div", "idee"), v = el(l, "button", i.mien ? "vote on" : "vote"); v.setAttribute("aria-label", L("Voter", "Vote"));
      v.innerHTML = '<svg class="i" viewBox="0 0 24 24"><path d="M6 14l6-6 6 6"/></svg>'; el(v, "b", "", i.votes);
      v.onclick = async () => { v.disabled = true; try { const r = await appel("/idees", { a: "vote", id: i.id, qui }); Object.assign(i, r.idee); listeIdees(); } catch (e) { $("ideesMsg").textContent = e.message; v.disabled = false; } };
      const d = el(l, "div", "txt"); el(d, "p", "", i.txt); el(d, "small", "", i.nom + " · " + quand(i.t) + (i.statut !== "nouvelle" ? " · " + st(i.statut) : "")); if (i.rep) el(d, "p", "rep", i.rep);
    }
  }
  async function ouvrir() {
    $("m_idees").hidden = false; $("ideesTitre").textContent = L("Idées des joueurs", "Player ideas"); $("bIdeesFermer").textContent = L("Fermer", "Close"); $("bIdeeEnvoi").textContent = L("Envoyer", "Send");
    $("ideeTxt").placeholder = L("Qu'est-ce que tu voudrais dans le jeu ?", "What would you like in the game?"); $("ideesMsg").textContent = L("Chargement…", "Loading…"); $("ideesListe").innerHTML = "";
    try { idees = (await appel("/idees?qui=" + qui)).idees; $("ideesMsg").textContent = L("Vote pour celles que tu préfères : les plus demandées passent en premier.", "Vote for your favourites: the most wanted come first."); listeIdees(); } catch (e) { $("ideesMsg").textContent = e.message; }
  }
  $("bAccIdees").onclick = ouvrir;
  $("bIdeesFermer").onclick = () => { $("m_idees").hidden = true; };
  $("ideeTxt").onkeydown = e => { e.stopPropagation(); if (e.key === "Enter") $("bIdeeEnvoi").click(); };
  $("bIdeeEnvoi").onclick = async () => {
    const txt = $("ideeTxt").value.trim(); if (!txt) return $("ideeTxt").focus();
    $("bIdeeEnvoi").disabled = true;
    try { const r = await appel("/idees", { a: "ajouter", nom: ST.profil.nom, txt, qui }); idees.unshift(r.idee); $("ideeTxt").value = ""; $("ideesMsg").textContent = L("Merci, ton idée est envoyée.", "Thanks, your idea has been sent."); listeIdees(); }
    catch (e) { $("ideesMsg").textContent = e.message; } finally { $("bIdeeEnvoi").disabled = false; }
  };

  // ---------------------------------------------------------------- administration
  let code = "", E = null, onglet = "live", tim = null;
  const ONG = { live: ["En ce moment", "Right now"], msg: ["Messages", "Messages"], stats: ["Statistiques", "Statistics"], idees: ["Demandes", "Requests"], code: ["Code", "Code"] };
  const OU = { menu: ["dans les menus", "in the menus"], solo: ["en solo", "solo"], multi: ["en multi", "multiplayer"] };
  async function charger(corps) { $("admMsg").textContent = ""; E = await appel("/admin", Object.assign({ a: "etat", code }, corps || {})); vueAdmin(); }
  function vueAdmin() {
    const c = $("admCorps"), haut = c.scrollTop; $("admEntree").hidden = !!E; $("admOnglets").hidden = !E; c.hidden = !E; if (!E) return;
    const o = $("admOnglets"); o.innerHTML = "";
    for (const k of Object.keys(ONG)) { const b = el(o, "button", k === onglet ? "on" : "", ONG[k][en() ? 1 : 0] + (k === "live" ? " (" + E.presents.length + ")" : k === "idees" ? " (" + E.idees.filter(i => i.statut === "nouvelle").length + ")" : "")); b.onclick = () => { onglet = k; vueAdmin(); c.scrollTop = 0; }; }
    c.innerHTML = "";
    if (E.codeDefaut) el(c, "p", "admAlerte", L("Le code est encore 0000 : n'importe qui peut entrer ici. Change-le dans l'onglet Code.", "The code is still 0000: anyone can get in. Change it in the Code tab."));
    const table = (tete, rangs) => { const t = el(c, "table", "admT"), h = el(el(t, "thead"), "tr"), b = el(t, "tbody"); tete.forEach(x => el(h, "th", "", x)); rangs.forEach(r => { const l = el(b, "tr"); r.forEach(x => el(l, "td", "", x)); }); };
    if (onglet === "live") {
      if (E.presents.length) table([L("Joueur", "Player"), L("Où", "Where"), L("Bateau", "Boat"), L("Depuis", "For")], E.presents.map(p => [p.nom, OU[p.ou][en() ? 1 : 0], p.serie || "", p.min + " min"])); else el(c, "p", "small", L("Personne ne joue en ce moment.", "Nobody is playing right now."));
      if (E.salons.length) { el(c, "h2", "", L("Salons ouverts", "Open rooms")); table([L("Salon", "Room"), L("Bateau", "Boat"), L("Lieu", "Place"), L("Joueurs", "Players")], E.salons.map(s => [s.code + (s.prive ? "" : L(" (rapide)", " (quick)")) + (s.phase === "course" ? L(", en course", ", racing") : ""), s.serie, s.lieu, s.joueurs.join(", ")])); }
    } else if (onglet === "msg") {
      vueMessages(c);
    } else if (onglet === "stats") {
      const T0 = E.jours.reduce((a, d) => { a.c += d.courses || 0; a.m += d.multi || 0; for (const k in d.series || {}) a.s[k] = (a.s[k] || 0) + d.series[k]; return a; }, { c: 0, m: 0, s: {} });
      const g = el(c, "div", "admG"); [[E.jours[0] ? E.jours[0].joueurs : 0, L("joueurs le dernier jour", "players on the last day")], [E.appareils, L("joueurs en tout", "players overall")], [T0.c, L("courses en 30 jours", "races in 30 days")], [T0.m, L("dont multi", "of which multiplayer")], [E.comptes, L("comptes créés", "accounts")]].forEach(([n, t]) => { const d = el(g, "div"); el(d, "b", "", n); el(d, "small", "", t); });
      el(c, "h2", "", L("Bateaux les plus joués", "Most played boats")); if (!T0.c) el(c, "p", "small", L("Pas encore de course comptée.", "No races counted yet.")); else table([L("Bateau", "Boat"), L("Courses", "Races")], Object.entries(T0.s).sort((a, b) => b[1] - a[1]));
      el(c, "h2", "", L("Jour par jour", "Day by day")); table([L("Jour", "Day"), L("Joueurs", "Players"), L("Nouveaux", "New"), L("Courses", "Races"), "Multi"], E.jours.map(d => [d.d.split("-").reverse().slice(0, 2).join("/"), d.joueurs, d.nouveaux || 0, d.courses, d.multi]));
      if (E.elo.length) { el(c, "h2", "", L("Meilleurs Elo", "Top Elo")); table([L("Joueur", "Player"), "Elo", L("Courses", "Races")], E.elo.map(f => [f.nom, f.elo, f.n])); }
    } else if (onglet === "idees") {
      if (!E.idees.length) return el(c, "p", "small", L("Aucune demande pour l'instant.", "No requests yet."));
      const cp = el(c, "button", "", L("Copier les nouvelles demandes", "Copy the new requests")); cp.onclick = async () => { const t = E.idees.filter(i => i.statut === "nouvelle").map(i => "- " + i.txt + " (" + i.votes + " votes, " + i.nom + ")").join("\n"); try { await navigator.clipboard.writeText(t); cp.textContent = L("Copié", "Copied"); } catch (e) { cp.textContent = L("Copie impossible", "Could not copy"); } };
      for (const i of E.idees) {
        const l = el(c, "div", "idee"), d = el(l, "div", "txt"); el(d, "p", "", i.txt); el(d, "small", "", i.votes + (i.votes > 1 ? " votes · " : " vote · ") + i.nom + " · " + quand(i.t));
        const r = el(d, "div", "admA"); for (const k of Object.keys(STAT)) { const b = el(r, "button", i.statut === k ? "on" : "", st(k)); b.onclick = () => charger({ a: "idee", id: i.id, statut: k }).catch(err); }
        const x = el(r, "button", "", L("Effacer", "Delete")); x.onclick = () => { if (x.dataset.sur) charger({ a: "effacer", id: i.id }).catch(err); else { x.dataset.sur = 1; x.textContent = L("Effacer pour de bon ?", "Delete for good?"); } };
      }
    } else {
      el(c, "p", "small", L("Nouveau code du compte admin (4 chiffres).", "New admin code (4 digits).")); const r = el(c, "div", "row"), i = el(r, "input"); i.inputMode = "numeric"; i.maxLength = 4; i.id = "admNouveau"; i.onkeydown = e => e.stopPropagation();
      const b = el(r, "button", "go", L("Changer le code", "Change the code")); b.onclick = async () => { const n = i.value.trim(); try { await appel("/admin", { a: "code", code, nouveau: n }); code = n; await charger(); $("admMsg").textContent = L("Code changé.", "Code changed."); } catch (e) { err(e); } };
    }
    c.scrollTop = haut;
  }
  // message à tous les joueurs : arrive dans la minute chez ceux qui jouent, à la prochaine ouverture chez les autres
  const brouillon = { txt: "", duree: 24, course: false };
  function vueMessages(c) {
    const t = el(c, "textarea"); t.maxLength = 200; t.value = brouillon.txt; t.placeholder = L("Écris à tous les joueurs (200 signes)", "Write to every player (200 characters)"); t.oninput = () => { brouillon.txt = t.value; }; t.onkeydown = e => e.stopPropagation();
    const l = el(c, "div", "admL"), D = [[1, "1 h", "1 h"], [24, "24 h", "24 h"], [168, "7 jours", "7 days"], [0, "Jusqu'à ce que je le retire", "Until I remove it"]], bs = el(l, "div", "admA"); bs.style.margin = 0;
    D.forEach(([h, fr, a]) => { const b = el(bs, "button", brouillon.duree === h ? "on" : "", L(fr, a)); b.onclick = () => { brouillon.duree = h; [...bs.children].forEach(x => x.classList.toggle("on", x === b)); }; });
    const la = el(l, "label"), k = el(la, "input"); k.type = "checkbox"; k.checked = brouillon.course; k.onchange = () => { brouillon.course = k.checked; }; el(la, "span", "", L("Afficher aussi pendant une course", "Also show during a race"));
    const r = el(c, "div", "row"), b = el(r, "button", "go", L("Envoyer à tout le monde", "Send to everyone")); b.id = "bAdmEnvoi";
    b.onclick = async () => {
      if (!brouillon.txt.trim()) return t.focus();
      if (!b.dataset.sur) { b.dataset.sur = 1; b.textContent = L("Confirmer l'envoi", "Confirm"); setTimeout(() => { delete b.dataset.sur; b.textContent = L("Envoyer à tout le monde", "Send to everyone"); }, 4000); return; }
      b.disabled = true; try { await charger({ a: "message", txt: brouillon.txt, duree: brouillon.duree, course: brouillon.course }); brouillon.txt = ""; vueAdmin(); $("admMsg").textContent = L("Message envoyé.", "Message sent."); } catch (e) { b.disabled = false; err(e); }
    };
    el(c, "h2", "", L("Affichés en ce moment", "Showing now")); if (!(E.messages || []).length) el(c, "p", "small", L("Aucun message affiché.", "No message showing."));
    for (const m of E.messages || []) {
      const d = el(el(c, "div", "idee"), "div", "txt"), h = m.fin ? (m.fin - Date.now()) / 3600000 : 0; el(d, "p", "", m.txt);
      el(d, "small", "", quand(m.t) + " · " + L("vu par " + m.vus + (m.vus > 1 ? " joueurs" : " joueur"), "seen by " + m.vus) + " · " + (m.fin ? L("encore ", "") + (h < 1 ? Math.max(1, Math.round(h * 60)) + " min" : h < 48 ? Math.round(h) + " h" : Math.round(h / 24) + L(" jours", " days")) + L("", " left") : L("jusqu'à ce que tu le retires", "until you remove it")));
      const x = el(el(d, "div", "admA"), "button", "", L("Retirer", "Remove")); x.onclick = () => charger({ a: "retirer", id: m.id }).catch(err);
    }
  }
  const err = e => { $("admMsg").textContent = e.message; };
  function fermerAdmin() { $("m_admin").hidden = true; E = null; code = ""; clearInterval(tim); }
  async function admin(c) {
    $("m_admin").hidden = false; $("admMsg").textContent = ""; $("admCode").value = ""; E = null; onglet = "live"; vueAdmin(); clearInterval(tim);
    $("bAdmEntrer").textContent = L("Entrer", "Enter"); $("bAdmFermer").textContent = L("Fermer", "Close"); $("admCode").placeholder = L("Code à 4 chiffres", "4-digit code");
    if (c) { code = c; try { await charger(); } catch (e) { code = ""; err(e); } }
    // liste des joueurs rafraîchie toutes les 20 s tant qu'on la regarde
    tim = setInterval(() => { if (E && onglet === "live" && !document.hidden) charger().catch(err); }, 20000);
  }
  $("bAdmFermer").onclick = fermerAdmin;
  $("bAdmEntrer").onclick = async () => { code = $("admCode").value.trim(); $("admMsg").textContent = ""; try { await charger(); } catch (e) { code = ""; err(e); } };
  $("admCode").onkeydown = e => { e.stopPropagation(); if (e.key === "Enter") $("bAdmEntrer").click(); };
  $("bProfAdmin").onclick = () => admin();

  // ---------------------------------------------------------------- signe de vie
  let derniere = null, tPing = 0;
  function ping(evt) {
    const u = ILCA.serveurMulti && url("/ping"); if (!u || document.hidden) return; tPing = Date.now();
    const j = ILCA.jeu && ILCA.jeu.partie, menu = !j || !$("m_accueil").hidden;
    fetch(u, { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ qui, nom: ST.profil.nom, ou: menu ? "menu" : j.multi ? "multi" : "solo", serie: menu ? "" : j.serie, evt, vus: ILCA.notifs ? ILCA.notifs.vus() : [] }) }).then(r => r.ok ? r.json() : null).then(o => { if (ILCA.notifs) ILCA.notifs.recu(o); }).catch(() => {});
  }
  setInterval(() => {
    const j = ILCA.jeu && ILCA.jeu.partie;
    if (j && j !== derniere && $("m_accueil").hidden) { derniere = j; ping(j.spectateur || String(j.mode).startsWith("entr") ? undefined : "course"); }
    else if (Date.now() - tPing > 60000) ping();
  }, 4000);
  ILCA.idees = { ouvrir, admin, ping: () => ping() };
})();
