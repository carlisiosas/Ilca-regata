// =====================================================================
// IDÉES DES JOUEURS, PRÉSENCE ET ADMINISTRATION (Charles 22/12)
//   /idees  GET ?qui=<appareil>            liste (votes, statut, réponse)
//           POST { a: "ajouter", nom, txt, qui } · { a: "vote", id, qui }
//   /ping   POST { qui, nom, ou, serie, evt }   un signe de vie par minute, sans adresse ni donnée personnelle
//           réponse { v: version en ligne, m: messages de l'admin encore affichés } (js/notifs.js)
//   /admin  POST { code, a: "etat" | "idee" | "effacer" | "code" | "message" | "retirer", ... }   compte « admin », code 0000 au départ, à changer dans l'écran
// Fichiers dans le dossier des comptes : idees.json, stats.json, admin.json (code haché), messages.json.
// =====================================================================
const fs = require("fs"), path = require("path");
const STATUTS = ["nouvelle", "prevue", "faite", "refusee"];
module.exports = function (K) {   // K : { dossier, log, hashCode, codeOk, bloque, rate, nomPropre, series, salons, joueurs, comptes, classement }
  const fichier = n => path.join(K.dossier, n + ".json");
  const lire = (n, d) => { try { return Object.assign(d, JSON.parse(fs.readFileSync(fichier(n), "utf8"))); } catch (e) { return d; } };
  const idees = lire("idees", { n: 0, L: [] }), stats = lire("stats", { jours: {}, vus: {} }), adm = lire("admin", { h: null }), messages = lire("messages", { n: 0, L: [] });
  const D = { idees, stats, admin: adm, messages }, attente = {};
  function sauver(n, delai) {
    if (attente[n]) return;
    attente[n] = setTimeout(() => {
      attente[n] = null;
      try { fs.mkdirSync(K.dossier, { recursive: true }); fs.writeFileSync(fichier(n) + ".tmp", JSON.stringify(D[n])); fs.renameSync(fichier(n) + ".tmp", fichier(n)); }
      catch (e) { K.log(n + " : sauvegarde impossible", e.message); }
    }, delai || 500);
  }
  const H = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type" };
  const fin = (res, code, o) => { res.writeHead(code, H); res.end(JSON.stringify(o)); };
  const essais = new Map();   // clé (route + ip) → { n, t }
  function trop(req, route, max, duree) {
    const ip = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim(), k = route + ip, now = Date.now();
    const e = essais.get(k) || { n: 0, t: now }; if (now - e.t > duree) { e.n = 0; e.t = now; } e.n++; essais.set(k, e);
    if (essais.size > 5000) for (const [q, v] of essais) if (now - v.t > 3600000) essais.delete(q);
    return e.n > max;
  }
  function corps(req, res, f) {
    let c = ""; req.on("data", d => { c += d; if (c.length > 4096) req.destroy(); });
    req.on("end", () => { let o; try { o = JSON.parse(c); } catch (e) { return fin(res, 400, { erreur: "JSON" }); } if (!o || typeof o !== "object") return fin(res, 400, { erreur: "JSON" }); try { f(o); } catch (e) { K.log("admin", e.stack); fin(res, 500, { erreur: "serveur" }); } });
  }
  const cleQui = q => /^[a-z0-9]{8,24}$/.test(String(q || "")) ? String(q) : null;
  const jour = t => new Date((t || Date.now()) + 3600000).toISOString().slice(0, 10);   // à une heure près : jour à l'heure de Paris
  const J = () => { const d = jour(), o = stats.jours[d] || (stats.jours[d] = { joueurs: 0, courses: 0, multi: 0, series: {} }); const L = Object.keys(stats.jours).sort(); while (L.length > 90) delete stats.jours[L.shift()]; return o; };

  // ---------------- idées
  const vue = (i, qui) => ({ id: i.id, nom: i.nom, txt: i.txt, t: i.t, votes: i.votes.length, mien: !!qui && i.votes.includes(qui), statut: i.statut, rep: i.rep || "" });
  function routeIdees(req, res, url) {
    if (req.method === "OPTIONS") return fin(res, 204, {});
    if (req.method === "GET") {
      const qui = cleQui(new URL(url, "http://x").searchParams.get("qui"));
      return fin(res, 200, { idees: idees.L.filter(i => i.statut !== "refusee").sort((a, b) => b.votes.length - a.votes.length || b.t - a.t).slice(0, 100).map(i => vue(i, qui)) });
    }
    if (req.method !== "POST") return fin(res, 405, { erreur: "GET ou POST" });
    corps(req, res, o => {
      const qui = cleQui(o.qui); if (!qui) return fin(res, 400, { erreur: "appareil" });
      if (o.a === "vote") {
        if (trop(req, "vote", 60, 3600000)) return fin(res, 429, { erreur: "Trop de votes, réessaie plus tard." });
        const i = idees.L.find(x => x.id === +o.id); if (!i) return fin(res, 404, { erreur: "Idée introuvable." });
        const k = i.votes.indexOf(qui); if (k >= 0) i.votes.splice(k, 1); else i.votes.push(qui);
        sauver("idees"); return fin(res, 200, { idee: vue(i, qui) });
      }
      if (o.a !== "ajouter") return fin(res, 400, { erreur: "action" });
      const txt = String(o.txt || "").replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 280);
      if (txt.length < 5) return fin(res, 400, { erreur: "Écris ton idée en quelques mots." });
      if (idees.L.some(i => i.txt.toLowerCase() === txt.toLowerCase())) return fin(res, 409, { erreur: "Cette idée est déjà dans la liste." });
      if (idees.L.length >= 1000) return fin(res, 429, { erreur: "La liste est pleine pour l'instant." });
      if (trop(req, "idee", 6, 3600000)) return fin(res, 429, { erreur: "Tu as déjà envoyé plusieurs idées, réessaie dans une heure." });
      const i = { id: ++idees.n, nom: K.nomPropre(o.nom) || "Marin", txt, t: Date.now(), votes: [qui], statut: "nouvelle", rep: "" };
      idees.L.push(i); sauver("idees"); K.log("idée", i.id); return fin(res, 200, { idee: vue(i, qui) });
    });
  }

  // ---------------- messages de l'admin à tous les joueurs : { id, txt, t, fin (0 = jusqu'à ce qu'il soit retiré), c (aussi en course), vus: [appareils] }
  const DUREES = { 1: 1, 24: 24, 168: 168, 0: 0 };   // heures
  const actifs = () => { const now = Date.now(), n = messages.L.length; messages.L = messages.L.filter(m => !m.fin || m.fin > now); if (messages.L.length !== n) sauver("messages"); return messages.L; };
  const nouvelles = () => ({ v: K.version, m: actifs().map(m => ({ id: m.id, txt: m.txt, t: m.t, c: m.c })) });

  // ---------------- présence (solo compris) et compteurs par jour
  const presents = new Map();   // appareil → { nom, ou, serie, t, t0 }
  function routePing(req, res) {
    if (req.method === "OPTIONS") return fin(res, 204, {});
    if (req.method !== "POST") return fin(res, 405, { erreur: "POST" });
    if (trop(req, "ping", 40, 60000)) return fin(res, 429, {});
    corps(req, res, o => {
      const qui = cleQui(o.qui); if (!qui) return fin(res, 400, {});
      const now = Date.now(), serie = K.series.includes(o.serie) ? o.serie : "", a = presents.get(qui), d = jour(now);
      if (!a && presents.size >= 2000) return fin(res, 200, {});
      presents.set(qui, { nom: K.nomPropre(o.nom) || "Marin", ou: ["menu", "solo", "multi"].includes(o.ou) ? o.ou : "menu", serie, t: now, t0: a && now - a.t < 150000 ? a.t0 : now });
      if (stats.vus[qui] !== d) {
        const neuf = !stats.vus[qui]; stats.vus[qui] = d; J().joueurs++; if (neuf) J().nouveaux = (J().nouveaux || 0) + 1; sauver("stats", 5000);
        const L = Object.keys(stats.vus); if (L.length > 20000) L.sort((x, y) => stats.vus[x] < stats.vus[y] ? -1 : 1).slice(0, 2000).forEach(x => delete stats.vus[x]);
      }
      if (o.evt === "course") { J().courses++; if (o.ou === "multi") J().multi++; if (serie) J().series[serie] = (J().series[serie] || 0) + 1; sauver("stats", 5000); }
      if (Array.isArray(o.vus)) for (const id of o.vus.slice(0, 10)) { const m = messages.L.find(x => x.id === id); if (m && m.vus.length < 5000 && !m.vus.includes(qui)) { m.vus.push(qui); sauver("messages", 3000); } }
      fin(res, 200, nouvelles());
    });
  }

  // ---------------- administration
  const hAdmin = () => adm.h || K.hashCode("admin", "0000");
  function etat() {
    const now = Date.now(); for (const [k, p] of presents) if (now - p.t > 150000) presents.delete(k);
    const salons = [...K.salons.values()].map(s => ({ code: s.code, prive: s.prive, phase: s.phase, serie: s.cfg.serie, lieu: s.cfg.lieu, joueurs: [...s.membres.values()].filter(m => m.ws).map(m => m.pseudo) })).filter(s => s.joueurs.length);
    const comptes = Object.values(K.comptes()), cl = Object.values(K.classement().joueurs || {}).filter(f => f.n).sort((a, b) => b.elo - a.elo).slice(0, 10).map(f => ({ nom: f.nom, elo: Math.round(f.elo), n: f.n }));
    return { presents: [...presents.values()].sort((a, b) => b.t0 - a.t0).slice(0, 200).map(p => ({ nom: p.nom, ou: p.ou, serie: p.serie, min: Math.round((now - p.t0) / 60000) })), salons,
      jours: Object.keys(stats.jours).sort().reverse().slice(0, 30).map(d => Object.assign({ d }, stats.jours[d])), comptes: comptes.length, appareils: Object.keys(stats.vus).length, elo: cl,
      idees: [...idees.L].sort((a, b) => b.votes.length - a.votes.length || b.t - a.t).map(i => vue(i)), messages: [...actifs()].reverse().map(m => ({ id: m.id, txt: m.txt, t: m.t, fin: m.fin, c: m.c, vus: m.vus.length })), codeDefaut: !adm.h, marche: Math.round(process.uptime() / 60) };
  }
  function routeAdmin(req, res) {
    if (req.method === "OPTIONS") return fin(res, 204, {});
    if (req.method !== "POST") return fin(res, 405, { erreur: "POST" });
    corps(req, res, o => {
      if (K.bloque("admin")) return fin(res, 429, { erreur: "Trop d'essais, réessaie dans un quart d'heure." });
      if (K.hashCode("admin", o.code) !== hAdmin()) { K.rate("admin"); return fin(res, 403, { erreur: "Code incorrect." }); }
      if (o.a === "idee" || o.a === "effacer") {
        const k = idees.L.findIndex(i => i.id === +o.id); if (k < 0) return fin(res, 404, { erreur: "Idée introuvable." });
        if (o.a === "effacer") idees.L.splice(k, 1);
        else { const i = idees.L[k]; if (STATUTS.includes(o.statut)) i.statut = o.statut; if (typeof o.rep === "string") i.rep = o.rep.replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, 200); }
        sauver("idees");
      } else if (o.a === "message") {
        if (!adm.h) return fin(res, 403, { erreur: "Change d'abord le code 0000 (onglet Code) : sinon n'importe qui pourrait écrire à tous les joueurs." });
        const txt = String(o.txt || "").replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 200), h = DUREES[+o.duree];
        if (txt.length < 2) return fin(res, 400, { erreur: "Écris ton message." });
        if (h == null) return fin(res, 400, { erreur: "durée" });
        if (actifs().length >= 5) return fin(res, 409, { erreur: "Cinq messages sont déjà affichés : retires-en un." });
        messages.L.push({ id: ++messages.n, txt, t: Date.now(), fin: h ? Date.now() + h * 3600000 : 0, c: o.course === true, vus: [] }); sauver("messages"); K.log("message admin", messages.n);
      } else if (o.a === "retirer") {
        const k = messages.L.findIndex(m => m.id === +o.id); if (k < 0) return fin(res, 404, { erreur: "Message introuvable." });
        messages.L.splice(k, 1); sauver("messages");
      } else if (o.a === "code") {
        if (!K.codeOk(o.nouveau)) return fin(res, 400, { erreur: "Le code a 4 chiffres." });
        adm.h = K.hashCode("admin", o.nouveau); sauver("admin"); K.log("code admin changé");
      } else if (o.a !== "etat") return fin(res, 400, { erreur: "action" });
      fin(res, 200, etat());
    });
  }
  return { routes: { "/idees": routeIdees, "/ping": routePing, "/admin": routeAdmin } };
};
