// Petites notifications (Charles 22/12 22h47) : nouveautés à chaque mise à jour, messages de l'admin, « mise à jour prête ».
// Une seule carte à la fois, en haut de l'écran, dans les menus ; en course seulement si l'admin l'a demandé.
// La cloche de l'accueil garde tout. Textes : data/nouveautes.js et serveur/admin.js (messages reçus par le signe de vie /ping).
(function () {
  const ILCA = window.ILCA, ST = ILCA.stock, $ = id => document.getElementById(id), CLE = "ilca-notifs";
  const en = () => ST.profil.langue === "en", L = (fr, a) => en() ? a : fr, txt = p => p[en() ? 1 : 0];
  const el = (p, tag, cl, t) => { const e = document.createElement(tag); if (cl) e.className = cl; if (t != null) e.textContent = t; p.appendChild(e); return e; };
  const IC = { maj: '<path d="M12 3l2.2 5.6L20 11l-5.8 2.4L12 19l-2.2-5.6L4 11l5.8-2.4z"/>', msg: '<path d="M4 10v4h3l6 4V6L7 10z"/><path d="M17 9a4 4 0 0 1 0 6"/>', prete: '<path d="M20 12a8 8 0 1 1-2.5-5.8"/><path d="M20 3v5h-5"/>' };
  let S = null; try { S = JSON.parse(localStorage.getItem(CLE) || "null"); } catch (e) {}
  // nouveau joueur : rien à annoncer ; joueur d'avant la cloche : on annonce la mise à jour du jour
  if (!S || typeof S !== "object") { let ancien = false; try { ancien = !!localStorage.getItem("ilca-profil"); } catch (e) {} S = { v: ancien ? "1.83" : ILCA.version, lus: [], ouvert: ancien ? "1.83" : ILCA.version }; }
  if (!Array.isArray(S.lus)) S.lus = [];
  const sauver = () => { try { localStorage.setItem(CLE, JSON.stringify(S)); } catch (e) {} };
  sauver();

  const file = [], vus = []; let enCours = null, tim = 0, messages = [], prete = null, nonLus = 0;
  const visible = id => $(id) && !$(id).hidden;
  const enCourse = () => !document.body.classList.contains("menu");
  const calme = () => ["m_accueil", "m_modes", "m_salon", "m_res", "m_prep"].some(visible) && !["m_nouv", "m_admin", "m_idees", "m_garage", "m_bienv"].some(visible) && !(visible("charg"));
  const rang = ILCA.compareVersions;
  const recentes = v => ILCA.nouveautes.filter(n => rang(n.v, v) > 0);

  function pastille() {
    nonLus = recentes(S.ouvert || S.v).length + messages.filter(m => !S.lus.includes(m.id)).length + (prete ? 1 : 0);
    const b = $("bAccNouv"); b.classList.toggle("neuf", nonLus > 0); b.setAttribute("aria-label", L("Nouveautés", "News") + (nonLus ? " (" + nonLus + ")" : ""));
  }
  function recharger() { location.reload(); }
  function carte(n) {
    const c = $("notif"); enCours = n; c.innerHTML = ""; c.className = enCourse() ? "course" : "";
    const i = el(c, "span", "ic"); i.innerHTML = '<svg class="i" viewBox="0 0 24 24">' + IC[n.type] + "</svg>";
    const d = el(c, "div", "tx"); el(d, "b", "", n.titre); el(d, "span", "", n.texte);
    if (n.bouton) { const b = el(c, "button", "go", n.bouton); b.onclick = e => { e.stopPropagation(); n.action(); }; }
    if (c.className !== "course") { const x = el(c, "button", "fx"); x.setAttribute("aria-label", L("Fermer", "Close")); x.innerHTML = '<svg class="i" viewBox="0 0 24 24"><path d="M7 7l10 10M17 7L7 17"/></svg>'; x.onclick = e => { e.stopPropagation(); ranger(); }; }
    c.onclick = () => { if (c.className === "course") return; ranger(); if (n.type !== "prete") ouvrir(); };
    c.hidden = false; void c.offsetWidth; c.classList.add("on"); if (n.vu) n.vu();
    clearTimeout(tim); if (n.type !== "prete") tim = setTimeout(ranger, enCourse() ? 7000 : 12000);
  }
  function ranger() { const c = $("notif"); clearTimeout(tim); c.classList.remove("on"); enCours = null; tim = setTimeout(() => { if (!enCours) c.hidden = true; }, 350); }
  function suivante() {
    if (enCours) { if (enCourse() ? !enCours.course : !calme()) { if (!enCours.dejaVu) file.unshift(enCours); ranger(); } return; }   // un écran s'ouvre ou la course part : la carte s'efface
    if (!file.length || document.hidden) return;
    const k = file.findIndex(n => calme() || (n.course && enCourse())); if (k < 0) return;
    carte(file.splice(k, 1)[0]);
  }
  setInterval(suivante, 700);

  // ---------------- nouveautés de la version (automatique : dès que la version jouée est plus récente que la dernière annoncée)
  function annoncer() {
    const N = recentes(S.v); if (!N.length) return;
    const autres = N.length - 1;
    file.push({ type: "maj", titre: L("Nouveau dans le jeu", "New in the game"), dejaVu: true, texte: txt(N[0].points[0]) + (autres ? L(", et " + autres + (autres > 1 ? " autres mises à jour" : " autre mise à jour"), ", plus " + autres + (autres > 1 ? " other updates" : " other update")) : ""),
      bouton: L("Voir", "See"), action: () => { ranger(); ouvrir(); }, vu: () => { S.v = ILCA.version; sauver(); } });
  }
  // ---------------- réponse du serveur au signe de vie : version en ligne et messages de l'admin
  function recu(o) {
    if (!o) return;
    if (o.v && rang(o.v, ILCA.version) > 0 && prete !== o.v) { prete = o.v; file.push({ type: "prete", titre: L("Mise à jour prête", "Update ready"), texte: L("La version " + o.v + " est en ligne.", "Version " + o.v + " is live."), bouton: L("Recharger", "Reload"), action: recharger, dejaVu: false }); }
    if (Array.isArray(o.m)) {
      const neufs = o.m.filter(m => m && m.id && typeof m.txt === "string" && !messages.some(x => x.id === m.id)); messages = o.m.filter(m => m && m.id);
      for (let k = file.length - 1; k >= 0; k--) if (file[k].type === "msg" && !messages.some(m => m.id === file[k].id)) file.splice(k, 1);   // message retiré par l'admin
      if (enCours && enCours.type === "msg" && !messages.some(m => m.id === enCours.id)) ranger();
      for (const m of neufs) if (!S.lus.includes(m.id)) file.push({ type: "msg", id: m.id, titre: L("Message du jeu", "Message from the game"), texte: m.txt, course: !!m.c, dejaVu: true, vu: () => { lu(m.id); } });
    }
    pastille(); if (!$("m_nouv").hidden) liste();
  }
  function lu(id) { if (S.lus.includes(id)) return; S.lus.push(id); if (S.lus.length > 60) S.lus.splice(0, S.lus.length - 60); vus.push(id); sauver(); pastille(); if (ILCA.idees && ILCA.idees.ping) ILCA.idees.ping(); }

  // ---------------- la cloche
  const jour = d => { const [a, m, j] = d.split("-"); return new Date(+a, m - 1, +j).toLocaleDateString(en() ? "en-GB" : "fr-FR", { day: "numeric", month: "long" }); };
  const quand = t => { const m = Math.max(0, (Date.now() - t) / 60000); return m < 60 ? L("il y a " + Math.max(1, Math.round(m)) + " min", Math.max(1, Math.round(m)) + " min ago") : m < 1440 ? L("il y a " + Math.floor(m / 60) + " h", Math.floor(m / 60) + " h ago") : L("il y a " + Math.floor(m / 1440) + " j", Math.floor(m / 1440) + " d ago"); };
  let depuis = null;
  function liste() {
    const c = $("nouvListe"); c.innerHTML = "";
    if (prete) { const d = el(c, "div", "idee"), t = el(d, "div", "txt"); el(t, "p", "", L("La version " + prete + " est en ligne.", "Version " + prete + " is live.")); el(t, "small", "", L("Recharge pour jouer avec.", "Reload to play it.")); const b = el(d, "button", "go", L("Recharger", "Reload")); b.onclick = recharger; }
    if (messages.length) { el(c, "h2", "", L("Messages", "Messages")); for (const m of messages) { const d = el(c, "div", "idee"), t = el(d, "div", "txt"); el(t, "p", "", m.txt); el(t, "small", "", quand(m.t)); } }
    el(c, "h2", "", L("Mises à jour", "Updates"));
    for (const n of ILCA.nouveautes) { const d = el(c, "div", "nouvV" + (rang(n.v, depuis) > 0 ? " neuf" : "")), t = el(d, "div", "tete"); el(t, "b", "", "Version " + n.v); el(t, "small", "", jour(n.d)); const u = el(d, "ul"); n.points.forEach(p => el(u, "li", "", txt(p))); }
  }
  function ouvrir() {
    depuis = S.ouvert || S.v; $("m_nouv").hidden = false; $("nouvTitre").textContent = L("Nouveautés", "News"); $("bNouvFermer").textContent = L("Fermer", "Close"); liste();
    messages.forEach(m => lu(m.id)); for (let k = file.length - 1; k >= 0; k--) if (file[k].type !== "prete") file.splice(k, 1);
    S.v = S.ouvert = ILCA.version; sauver(); pastille(); $("m_nouv").querySelector(".card").scrollTop = 0;
  }
  $("bAccNouv").onclick = ouvrir; $("bNouvFermer").onclick = () => { $("m_nouv").hidden = true; };
  document.querySelector("#accBas h1 small").textContent = "v" + ILCA.version;
  annoncer(); pastille();
  ILCA.notifs = { recu, ouvrir, vus: () => vus.splice(0) };
})();
