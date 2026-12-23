// Hors ligne : garde une copie du jeu pour naviguer en solo sans réseau.
// Changer VERSION à chaque mise à jour pour que les téléphones la récupèrent.
const VERSION = "ilca-v1.95";
const FICHIERS = ["./", "index.html", "manifest.json", "icone-192.png", "icone-512.png",
  "data/langues.js", "data/nouveautes.js", "data/polaire.js", "data/physique.js", "data/manoeuvres.js", "data/ia.js", "data/lieux.js", "data/palette.js", "data/qualite.js", "data/semirigide.js", "data/carriere.js", "data/carriereplus.js", "data/bord.js", "data/bordvie.js", "data/bordobjets.js", "data/bordaide.js", "data/large.js", "data/cotes.js", "data/sono.js", "data/commentateur.js", "data/skins.js", "data/saisons.js", "data/reseau.js",
  "data/relief-garda.js", "data/relief-le-havre.js", "data/relief-marseille.js", "data/relief-quiberon.js", "data/relief-hyeres.js",
  "data/relief-carnac.js", "data/relief-la-rochelle.js", "data/relief-brest.js", "data/relief-palma.js", "data/relief-kiel.js", "data/relief-weymouth.js",
  "js/vent.js", "js/son.js", "js/physique.js", "js/manoeuvres.js", "js/semirigide.js", "js/carriere.js", "js/carriereplus.js", "js/carriereplusjeu.js", "js/carrierejeu.js", "js/ecuriesjeu.js", "js/large.js", "js/largejeu.js", "js/bordregles.js", "js/bordmodele.js", "js/bordvie.js", "js/bordpilote.js", "js/bordobjets.js", "js/bordboitiers.js", "js/bordaide.js", "js/bord.js", "js/course.js", "js/regles.js", "js/ia.js", "js/moteur.js", "js/idees.js", "js/notifs.js", "js/stockage.js", "js/meteo.js", "js/oceanFFT.js", "js/sillage.js", "js/qrcode.js", "js/reseau.js",
  "js/details.js", "js/rendu.js", "js/replay.js", "js/carte.js", "js/jeu.js", "js/ui.js", "js/garage.js", "js/gif.js", "js/clip.js",
  "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"];
self.addEventListener("install", e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FICHIERS)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || /open-meteo/.test(e.request.url)) return;   // météo : toujours en direct
  // réseau d'abord (toujours la dernière version du jeu), copie locale seulement hors ligne
  e.respondWith(fetch(e.request).then(r => {
    if (r && r.ok && (r.type === "basic" || r.type === "cors")) { const c = r.clone(); caches.open(VERSION).then(k => k.put(e.request, c)).catch(() => {}); }
    return r;
  }).catch(() => caches.match(e.request)));
});
