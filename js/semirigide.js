// =====================================================================
// SEMI-RIGIDE DU JURY — moteur de calcul sans affichage (réglages : data/semirigide.js).
// Deux hors-bord de 150 ch : manette des gaz (avant / point mort / arrière), volant, trim.
// La coque s'appuie sur l'eau en deux points (avant, arrière) : elle suit les vagues, décolle
// sur les crêtes quand elle va vite, et retombe (choc, gerbe, perte de vitesse si l'étrave pique).
// Repère comme les voiliers : x = est, z = sud, cap 0 = nord, sens horaire ; avant = (sin cap, -cos cap).
// =====================================================================
(function (G) {
  const ILCA = G.ILCA;
  const g = 9.81;
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const sst = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
  const wrapPi = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  const D = () => ILCA.semirigideData || {};
  // garage (v1.64) : réglages du zod selon ses moteurs ; cfg = { n, ch } (data/semirigide.js ILCA.garageZod)
  function parametres(cfg) {
    const P = D(), GZ = ILCA.garageZod; if (!cfg || !GZ) return P;
    const n = GZ.nombres.includes(+cfg.n) ? +cfg.n : 2, ch = GZ.puissances.includes(+cfg.ch) ? +cfg.ch : 150;
    const ref = GZ.reference.n * GZ.reference.ch, k = n * ch / ref, kF = Math.pow(k, 2 / 3);
    const masse = P.masse - GZ.reference.n * GZ.masseMoteur[GZ.reference.ch] + n * GZ.masseMoteur[ch];
    // coque : forme et longueur (plus long = plus lourd, tourne moins vite, passe mieux dans les vagues) ; foils
    const L = (GZ.longueurs || []).includes(+cfg.long) ? +cfg.long : 6.5, kL = L / 6.5, F = (GZ.formes || {})[cfg.forme] || { vitesse: 1, lacet: 1, derapage: 1, choc: 1, roulis: 1 }, fo = (GZ.foils || {})[cfg.foils] || null;
    const masseT = masse + (L - 6.5) * 260 + (fo ? fo.masse : 0), rL = Math.pow(kL, 0.8);
    const vMax = Math.min(GZ.vMaxPlafond || 52, P.vMax * Math.cbrt(k) * F.vitesse * (fo ? fo.vitesse : 1) * Math.pow(kL, -0.12));
    return Object.assign({}, P, { masse: masseT, long: L, foil: fo, levierAvant: P.levierAvant * kL, levierArriere: P.levierArriere * kL, giration2: P.giration2 * kL * kL, empreinte: P.empreinte * kL,
      lacetMax: P.lacetMax * F.lacet / rL, lacetVitesse: P.lacetVitesse * F.lacet / rL, lacetGaz: P.lacetGaz / rL, derapage: P.derapage * F.derapage, roulisVirage: P.roulisVirage * F.roulis, perteChoc: P.perteChoc * F.choc / kL, pousseeMax: P.pousseeMax * kF, pousseeArriere: P.pousseeArriere * Math.sqrt(kF), vMax,
      traineeQ: P.pousseeMax * kF * 0.5 / (vMax * vMax), lacetDiff: n === 1 ? 0 : P.lacetDiff, nMoteurs: n, ch });
  }

  // config du garage nettoyée (aussi celle reçue des autres joueurs) ; texte JSON ou objet ; null/vide = zod d'origine
  function normaliserZod(z) {
    const GZ = ILCA.garageZod; if (!GZ) return null;
    if (typeof z === "string") { try { z = z ? JSON.parse(z) : null; } catch (e) { z = null; } }
    const d = GZ.defaut, o = z && typeof z === "object" ? z : {}, col = c => typeof c === "string" && /^#[0-9a-fA-F]{6}$/.test(c);
    const c = {}; for (const k of GZ.parties) c[k] = o.c && col(o.c[k]) ? o.c[k] : d.c[k];
    const a = o.acc || {}, acc = {}; for (const k of Object.keys(d.acc)) acc[k] = !!a[k];
    const ch1 = (v, L, def) => (L || []).includes(v) ? v : def, txt = (t, n) => String(t || "").replace(/[<>"\\]/g, "").slice(0, n);
    return { long: ch1(+o.long, GZ.longueurs, d.long), forme: GZ.formes[o.forme] ? o.forme : d.forme, foils: GZ.foils[o.foils] ? o.foils : "", boud: ch1(o.boud, GZ.boudins, d.boud), cons: ch1(o.cons, GZ.consoles, d.cons),
      sieg: ch1(o.sieg, GZ.sieges, d.sieg), avant: ch1(o.avant, GZ.avants, ""), arc: ch1(o.arc != null ? o.arc : a.arceau ? "ttop" : "", GZ.arceaux, ""), marque: txt(o.marque, 10),
      n: GZ.nombres.includes(+o.n) ? +o.n : d.n, ch: GZ.puissances.includes(+o.ch) ? +o.ch : d.ch, nom: String(o.nom || "").replace(/[<>"\\]/g, "").slice(0, 14), acc, c };
  }
  function creer(o) {
    o = o || {};
    const P = parametres(o.zod);
    return {
      P: o.zod ? P : null, zod: o.zod || null,
      semi: true, x: o.x || 0, z: o.z || 0, cap: o.cap || 0,
      v: 0, omega: 0, beta: 0, vx: 0, vz: 0, sog: 0,
      gaz: 0, volant: 0, trim: P.trimDepart != null ? P.trimDepart : 0.3,
      y: 0, vy: 0, p: 0, vp: 0, th: 0, thV: 0,          // hauteur du fond de coque, tangage (+ = étrave haute), roulis (+ = tribord bas)
      plane: 0, dm: 0, ventil: 0, propOut: 0, marsouin: 0, phM: 0, rpm: 0.12,
      cb: false, cs: false, vol: false, tVol: 0, choc: 0,
      wb: 0, ws: 0, db: 0, ds: 0, init: false,
      coteBome: 1, fV: 1, t: 0, evts: [], drapeau: 0
    };
  }

  // Mer formée 0..1 (≈ 1 pour 1,4 m de vagues) : règle le trim idéal (on le lève dans les vagues).
  function merFormee(comps) {
    let s = 0;
    for (const c of comps || []) s += (c.a || 0) * (c.a || 0);
    return clamp(2 * Math.sqrt(s), 0, 1);
  }

  // ---------------------------------------------------------------- plan horizontal
  function pasHorizontal(Z, inp, dt, env) {
    const P = Z.P || D(), mer = env.mer || 0;
    Z.volant += (clamp(inp.volant || 0, -1, 1) - Z.volant) * Math.min(1, dt * (P.reponseVolant || 10));
    // deux hors-bord (Charles 21/12) : gaz bâbord et tribord séparés (inp.gazB / inp.gazT) ; sinon les deux ensemble (inp.gaz)
    const gB = inp.gazB != null ? inp.gazB : inp.gaz || 0, gT = inp.gazT != null ? inp.gazT : inp.gaz || 0, kG = Math.min(1, dt / (P.reponseGaz || 0.35));
    Z.gazB = (Z.gazB || 0) + ((Z.eteint ? 0 : clamp(gB, -1, 1)) - (Z.gazB || 0)) * kG;
    Z.gazT = (Z.gazT || 0) + ((Z.eteint ? 0 : clamp(gT, -1, 1)) - (Z.gazT || 0)) * kG;
    Z.gaz = 0.5 * (Z.gazB + Z.gazT);   // moteurs coupés : plus de poussée
    if (inp.trim && !Z.vol) Z.trim = clamp(Z.trim + inp.trim * (P.vitesseTrim || 0.45) * dt, 0, 1);
    const av = Math.abs(Z.v), plane = Z.plane = sst(P.vDejauge0, P.vDejauge1, av);
    const topt = clamp(P.trimOpt + P.trimOptVagues * mer, 0, 1), dm = Z.dm = Z.trim - topt;
    const air = Z.vol;
    const grip = (1 - Z.propOut) * (1 - 0.6 * Z.ventil);

    // poussée des hélices
    let F;
    if (Z.gaz >= 0) F = Z.gaz * P.pousseeMax * Math.max(0.15, 1 - 0.5 * Math.pow(Math.max(0, Z.v) / P.vMax, 2))
      * (1 + P.trimDecollage * (0.3 - Z.trim) * (1 - plane));                 // trim rentré : meilleur départ arrêté
    else F = Z.gaz * P.pousseeArriere * Math.max(0.3, 1 - Math.max(0, -Z.v) / 5);
    F *= grip;
    // traînée : coque (selon le trim), bosse avant de déjauger, virage serré
    const bosse = P.bosse * Math.exp(-Math.pow((av - P.vBosse) / P.largBosse, 2)) * (1 + 0.6 * (Z.trim - 0.3)) * Math.tanh(3 * av);
    const chute = (1 - clamp(Z.gaz / 0.3, 0, 1)) * sst(1, 6, av);   // gaz coupés : la coque s'assoit dans l'eau et freine
    const Fd = (P.foil ? 1.25 - 0.25 * (Z.foil || 0) : 1) * P.traineeQ * (1 + P.trimPerte * dm * dm + (P.traineeCoupure || 0) * chute) * Z.v * av + Math.sign(Z.v) * (bosse + chute * (P.freinCoupure || 0))
      + P.traineeVirage * Math.abs(Z.omega) * Z.v;
    Z.v += (F - Fd * (air ? 0.15 : 1)) / P.masse * dt;

    // lacet : la coque tourne d'autant mieux qu'elle avance ; à l'arrêt c'est le jet des hélices
    const sgn = av > 0.6 ? Math.sign(Z.v) : (Z.gaz < -0.05 ? -1 : 1);
    // poussée différentielle : bâbord en avant et tribord en arrière, l'étrave part à tribord ; sur place il pivote sur lui-même
    const diff = (Z.gazB - Z.gazT) * grip * (P.lacetDiff || 0.7) / (1 + av * (P.lacetDiffVitesse || 0.12));
    if (!air) {
      let wMax = Math.min(P.lacetMax, P.lacetVitesse * av + P.lacetGaz * Math.abs(Z.gaz) * grip, (P.accelLaterale || 0.9) * g / Math.max(av, 0.1));
      wMax *= 1 - 0.5 * Z.ventil;
      Z.omega += (Z.volant * wMax * sgn + diff - Z.omega) * Math.min(1, dt / (P.reponseLacet || 0.22));
    } else Z.omega *= 1 - dt * 0.5;   // en l'air : il continue de tourner sur sa lancée
    Z.cap = wrapPi(Z.cap + Z.omega * dt);

    // dérapage vers l'extérieur du virage (plus si le trim est trop sorti), gîte vers l'intérieur
    const bC = clamp(-Z.omega * av * P.derapage * (1 + 2 * Math.max(0, dm)), -0.45, 0.45);
    Z.beta += (bC - Z.beta) * Math.min(1, dt / 0.3);
    Z.thV = clamp(Z.omega * Z.v * P.roulisVirage, -0.32, 0.32);

    // ventilation : trim trop sorti + virage serré rapide → l'hélice aspire de l'air et décroche
    const vC = dm > P.ventilation && av > 9 && Math.abs(Z.omega) > 0.45 ? 1 : 0;
    if (vC && Z.ventil < 0.5 && Z.ventil + dt * 6 >= 0.5) Z.evts.push({ k: "ventilation" });
    Z.ventil += (vC - Z.ventil) * Math.min(1, dt * (vC ? 6 : 1.5));
    // marsouinage : trim trop sorti à grande vitesse, l'étrave rebondit
    const mC = dm > P.marsouinage && av > 14 && !air ? clamp((dm - P.marsouinage) / 0.15, 0.3, 1) : 0;
    Z.marsouin += (mC - Z.marsouin) * Math.min(1, dt * 1.5);
    Z.phM += dt * 2 * Math.PI * 1.7;

    const dir = Z.cap + Z.beta, cu = env.courant || { x: 0, z: 0 };
    Z.vx = Math.sin(dir) * Z.v + cu.x; Z.vz = -Math.cos(dir) * Z.v + cu.z;
    Z.sog = Math.hypot(Z.vx, Z.vz);
    Z.x += Z.vx * dt; Z.z += Z.vz * dt;
  }

  // ---------------------------------------------------------------- plan vertical (tangage, pilonnement, roulis, sauts)
  function pasVertical(Z, dt, env, t) {
    const P = Z.P || D(), surf = env.surface || (() => 0);
    const fx = Math.sin(Z.cap), fz = -Math.cos(Z.cap), sx = Math.cos(Z.cap), sz = Math.sin(Z.cap);
    const La = P.levierAvant, Lr = P.levierArriere, Lb = P.demiLargeur || 1.1, e = P.empreinte || 1.3;
    // chaque appui = moyenne de l'eau sur un bout de coque : les vaguelettes plus courtes que le bateau ne le font pas sauter
    const wb1 = surf(Z.x + fx * La, Z.z + fz * La, t), wb2 = surf(Z.x + fx * (La - e), Z.z + fz * (La - e), t); let wb = 0.5 * (wb1 + wb2);
    let ws = 0.5 * (surf(Z.x - fx * Lr, Z.z - fz * Lr, t) + surf(Z.x - fx * (Lr - e), Z.z - fz * (Lr - e), t));
    const wP = surf(Z.x - sx * Lb, Z.z - sz * Lb, t), wS = surf(Z.x + sx * Lb, Z.z + sz * Lb, t);
    // foils (Charles 22/12) : au-dessus de v0 la coque sort de l'eau, les vagues sont filtrées ; en T, un virage trop serré fait décrocher l'aile
    const fo = P.foil;
    if (fo) {
      Z.decroF = Math.max(0, (Z.decroF || 0) - dt);
      if (fo.decroche && !Z.decroF && (Z.foil || 0) > 0.7 && Math.abs(Z.omega * Z.v) > fo.decroche * g) { Z.decroF = 1.6; Z.evts.push({ k: "foilDecroche" }); }
      const cF = Z.decroF || Z.retourne ? 0 : sst(fo.v0, fo.v1, Z.v);
      Z.foil = (Z.foil || 0) + (cF - (Z.foil || 0)) * Math.min(1, dt / (cF < (Z.foil || 0) ? 0.35 : 0.7));
      const m = 0.5 * (wb + ws); Z.wMoy = Z.wMoy == null ? m : Z.wMoy + (m - Z.wMoy) * Math.min(1, dt / 1.2);
      const kf = fo.filtre * Z.foil; wb += (Z.wMoy - wb) * kf; ws += (Z.wMoy - ws) * kf;
    }
    const plane = Z.plane, K = P.raideur * (1 + P.raideurPlaning * plane), C = P.amorti, lift = P.portance * plane + (fo ? fo.haut * (Z.foil || 0) : 0);
    if (!Z.init) {
      Z.p = Math.atan2(wb - ws, La + Lr); Z.y = (wb + ws) / 2 - g / K + lift; Z.vy = 0; Z.vp = 0;
      Z.wb = wb; Z.ws = ws; Z.th = Math.atan2(wP - wS, 2 * Lb) * 0.8; Z.cb = Z.cs = true; Z.init = true;
    }
    const dwb = (wb - Z.wb) / dt, dws = (ws - Z.ws) / dt;
    Z.wb = wb; Z.ws = ws;
    // assiette voulue : étrave haute à la bosse (si on accélère), puis selon le trim au planing (+ marsouinage)
    const pC = (Z.v > 0 ? P.assietteBosse * Math.exp(-Math.pow((Z.v - P.vBosse) / P.largBosse, 2)) * Math.max(0.3, Z.gaz) : 0)
      + plane * (P.assietteBase + P.assietteTrim * Z.trim) + (P.marsouinageAmpl || 0.05) * Z.marsouin * Math.sin(Z.phM);
    const sp = Math.sin(Z.p), cp = Math.cos(Z.p), spc = Math.sin(pC);
    // enfoncement des deux points d'appui (forme de coque tournée de pC : la coque cherche cette assiette)
    const db = wb - (Z.y + La * sp) + lift + La * spc, ds = ws - (Z.y - Lr * sp) + lift - Lr * spc;
    const vyb = Z.vy + La * cp * Z.vp, vys = Z.vy - Lr * cp * Z.vp;
    const cb = db > 0, cs = ds > 0;
    // retombée : un point qui retouche l'eau en descendant vite = choc
    // (l'étrave pique si elle entre dans l'eau plus « tête en bas » que la pente de la vague)
    if (cb && !Z.cb) choc(Z, vyb - dwb, true, cs, Z.p - Math.atan2(wb1 - wb2, e), P);
    if (cs && !Z.cs) choc(Z, vys - dws, false, cb, 0, P);
    const fB = cb ? Math.max(0, K * db + C * (dwb - vyb)) : 0;
    const fS = cs ? Math.max(0, K * ds + C * (dws - vys)) : 0;
    Z.vy += (0.5 * (fB + fS) - g) * dt;
    Z.y += Z.vy * dt;
    let ap = 0.5 * (fB * La - fS * Lr) / P.giration2;
    if (cb || cs) ap -= (P.amortiAssiette || 0.8) * Z.vp;
    else ap -= (P.piqueVol || 0.4) * (1 - 0.8 * Z.trim);   // en l'air l'étrave retombe, moins si le trim est sorti
    Z.vp += ap * dt;
    Z.p = clamp(Z.p + Z.vp * dt, -0.5, 0.6);
    if ((Z.p === -0.5 && Z.vp < 0) || (Z.p === 0.6 && Z.vp > 0)) Z.vp = 0;
    // roulis : gîte du virage + pente de l'eau sous la coque
    const thW = Math.atan2(wP - wS, 2 * Lb) * 0.8;
    if (cb || cs) Z.th += (Z.thV + thW - Z.th) * Math.min(1, dt / 0.18);
    else Z.th *= 1 - dt * 0.3;
    // hélice hors de l'eau (stern en l'air) : le moteur s'emballe, plus de poussée
    // trim : jusqu'à trimRelevage le moteur s'incline (trim de route) ; au-delà il se RELÈVE (tilt) et l'hélice sort de l'eau
    const kTilt = clamp((Z.trim - (P.trimRelevage || 0.75)) / (1 - (P.trimRelevage || 0.75)), 0, 1);
    Z.tilt = kTilt;
    const prof = (fo ? 0.75 : 0) + (P.profondeurHelice || 0.45) - 0.1 * Z.trim - (P.relevageHelice || 0.7) * kTilt;
    const out = clamp(-(ws - (Z.y - Lr * sp) + prof) / 0.12, 0, 1);
    Z.propOut += (out - Z.propOut) * Math.min(1, dt * 20);
    // RETOURNEMENT (Charles 21/12 : « donne la possibilité de retourner tous les bateaux, aussi le zod ») :
    // en l'air, étrave qui monte encore à fond de tangage et à grande vitesse = le vent passe sous la coque, il part en arrière ;
    // virage serré et rapide dans une vague prise de travers = il se couche et passe sur le côté.
    if (!Z.retourne && !Z.eteint && !Z.figOn) {
      const R = P.retournement || {}, av2 = Math.abs(Z.v);
      if (!cb && !cs && Z.p >= (R.tangage || 0.17) && Z.trim >= (R.trimMin || 0.6) && Z.tVol > (R.volMin || 0.3) && av2 > (R.vitesseSaut || 15)) retourner(Z, "p", 1);   // trim trop sorti sur un gros saut : il décolle de l'avant et part sur le dos
      else if ((cb || cs) && Math.abs(Z.thV + thW) > (R.roulis || 0.55) && av2 > (R.vitesseRoulis || 9)) retourner(Z, "t", Math.sign(Z.thV + thW));
    }
    // en l'air
    const vol = !cb && !cs;
    if (vol && !Z.vol) Z.tVol = 0;
    if (vol) Z.tVol += dt;
    if (!vol && Z.vol && Z.tVol > 0.25) Z.evts.push({ k: "saut", d: Z.tVol });
    if (!vol && Z.vol) atterrir(Z);
    Z.vol = vol; Z.cb = cb; Z.cs = cs; Z.db = db; Z.ds = ds;
  }

  // FIGURES (Charles 21/12 : « pouvoir faire des figures en zod, backflip etc ») : en l'air, trim haut = backflip, trim bas = frontflip,
  // volant à fond = tonneau. Le premier appui donne un coup d'élan vers le haut (un vrai saut) ; il faut retomber à plat, sinon il se retourne.
  function pasFigure(Z, inp, h) {
    const F = D().figures || {};
    if (!Z.vol || Z.retourne || Z.decroF) return;   // chute de foil : pas une figure
    const ip = inp.trim || 0, ir = Math.abs(inp.volant || 0) > 0.6 ? Math.sign(inp.volant) : 0;
    if ((ip || ir) && !Z.figKick && Math.abs(Z.v) > (F.vitesseMin || 9)) { Z.figKick = true; Z.figOn = true; Z.vy += F.impulsion || 4.5; }
    if (Z.figOn) {
      const w = F.rotation || 7.5, T2 = 2 * Math.PI;
      // commande lâchée : la rotation se finit toute seule vers le tour complet le plus proche (plus facile, plus drôle)
      const finir = (a, i) => { if (i) return a + i * w * h; const c = T2 * Math.round(a / T2), d = c - a; return Math.abs(d) < w * h ? c : a + Math.sign(d) * w * h; };
      Z.figP = finir(Z.figP || 0, ip); Z.figR = finir(Z.figR || 0, ir);
    }
  }
  function atterrir(Z) {
    Z.figKick = false; if (!Z.figOn) return;
    const F = D().figures || {}, T2 = 2 * Math.PI, w = a => a - T2 * Math.round(a / T2);
    const rP = w(Z.figP || 0), rR = w(Z.figR || 0), nP = Math.round((Z.figP || 0) / T2), nR = Math.round((Z.figR || 0) / T2), tol = F.tolerance || 0.7;
    Z.figOn = false; Z.figP = 0; Z.figR = 0;
    if (Math.abs(rP) < tol && Math.abs(rR) < tol) { if (nP || nR) Z.evts.push({ k: "figure", nP, nR }); }
    else { const axe = Math.abs(rP) >= Math.abs(rR) ? "p" : "t", r = axe === "p" ? rP : -rR; retourner(Z, axe, Math.sign(r) || 1); Z.ret = Math.min(1, Math.abs(r) / Math.PI); Z.evts.push({ k: "figureRatee" }); }
  }
  function retourner(Z, axe, sens) { Z.retourne = true; Z.retAxe = axe; Z.retSens = sens || 1; Z.ret = Z.ret || 0; Z.tRet = 0; Z.evts.push({ k: "retournement", axe }); }
  // retourné : moteurs noyés, il dérive et s'arrête ; au bout de retournement.duree s on le remet à l'endroit (bascule inverse), moteurs relancés
  function pasRetourne(Z, dt) {
    const R = (D().retournement) || {};
    Z.tRet += dt;
    const dRet = R.duree || 4, tB = R.bascule || 0.7, tR = R.remise || 1.4;
    if (Z.tRet < tB + dRet) Z.ret = Math.min(1, Z.ret + dt / tB);
    else { Z.ret = Math.max(0, Z.ret - dt / tR); if (Z.ret === 0) { Z.retourne = false; Z.evts.push({ k: "remisEndroit" }); } }
    Z.v *= Math.exp(-dt * (Z.ret > 0.5 ? 2.5 : 0.8)); Z.omega *= Math.exp(-dt * 3); Z.gaz = 0; Z.rpm += (0 - Z.rpm) * Math.min(1, dt * 4);
  }
  function choc(Z, vr, avant, autreDedans, incid, P) {
    if (vr >= -P.chocMin) return;
    const f = -vr;
    const pique = avant && !autreDedans ? clamp((-incid - 0.02) * 6, 0, 1) : 0;   // l'étrave retombe la première, pointe vers l'eau : elle pique dans la vague
    const perte = Math.min(0.3, P.perteChoc * (f - P.chocMin) * (0.08 + 1.92 * pique * pique));
    Z.v *= 1 - perte;
    Z.choc = Math.max(Z.choc, f);
    Z.evts.push({ k: "choc", f, avant, pique, perte });
  }

  // régime moteur 0..1 (ralenti 0,12) : monte avec la vitesse, s'emballe hélice hors de l'eau ou qui ventile
  function regime(Z, dt) {
    const P = Z.P || D(), av = Math.abs(Z.v), ag = Math.abs(Z.gaz);
    const charge = 0.12 + 0.88 * ag * (0.6 + 0.4 * Math.min(1, av / P.vMax));
    const lib = Math.max(Z.propOut, Z.ventil), libre = 0.12 + 0.95 * ag;
    const cible = Z.eteint ? 0 : charge + (libre - charge) * lib;
    Z.rpm += (cible - Z.rpm) * Math.min(1, dt * (lib > 0.5 ? 9 : 3));
  }

  // Pas complet du bateau piloté. inp = { gaz -1..1, volant -1..1, trim -1/0/+1 } ;
  // env = { surface(x,z,t), t (temps à la FIN du pas, celui de l'image), mer 0..1, courant {x,z} }
  function pas(Z, inp, dt, env) {
    if (!(dt > 0)) return;
    const n = Math.max(1, Math.ceil(dt * 60 - 1e-6)), h = dt / n, t0 = (env.t != null ? env.t : Z.t + dt) - dt;
    const inpR = Z.retourne ? { gaz: 0, gazB: 0, gazT: 0, volant: 0, trim: 0 } : inp;   // retourné : plus de commandes
    const hor = (Z.P && Z.P.horizontal) || pasHorizontal;   // mode Équipe technique : autre plan horizontal (js/equipe.js)
    for (let i = 0; i < n; i++) { hor(Z, inpR, h, env); if (!(Z.P && Z.P.sansFigures)) pasFigure(Z, inpR, h); pasVertical(Z, h, env, t0 + (i + 1) * h); if (Z.retourne) pasRetourne(Z, h); }
    Z.t = t0 + dt;
    if (!Z.retourne) regime(Z, dt);
    Z.choc *= Math.exp(-dt * 8);
  }

  // Semi-rigide d'un autre joueur : position, cap, vitesse et commandes reçues du réseau (interpolées) ;
  // le pilonnement, le tangage, le roulis et les sauts sont recalculés ici sur les vagues de ce joueur.
  function suivre(Z, e, dt, env) {
    if (!(dt > 0)) return;
    const P = Z.P || D(), cap0 = Z.cap, x0 = Z.x, z0 = Z.z, prem = !Z.init;
    Z.x = e.x; Z.z = e.z; Z.cap = e.cap; Z.v = e.v; Z.trim = e.trim; Z.gaz = e.gaz; Z.volant = e.volant; Z.drapeau = e.drapeau || 0;
    Z.ret = Math.abs(e.ret || 0); Z.retSens = Math.sign(e.ret || 0) || 1; Z.retAxe = e.retAxe ? "t" : "p"; Z.retourne = Z.ret > 0; Z.figP = e.figP || 0; Z.figR = e.figR || 0;
    if (!prem) {
      Z.omega += (wrapPi(Z.cap - cap0) / dt - Z.omega) * Math.min(1, dt / 0.25);
      Z.vx += ((Z.x - x0) / dt - Z.vx) * Math.min(1, dt / 0.2); Z.vz += ((Z.z - z0) / dt - Z.vz) * Math.min(1, dt / 0.2);
    }
    Z.sog = Math.hypot(Z.vx, Z.vz);
    const av = Math.abs(Z.v);
    Z.plane = sst(P.vDejauge0, P.vDejauge1, av);
    Z.thV = clamp(Z.omega * Z.v * P.roulisVirage, -0.32, 0.32);
    Z.dm = Z.trim - clamp(P.trimOpt + P.trimOptVagues * (env.mer || 0), 0, 1);
    Z.marsouin += ((Z.dm > P.marsouinage && av > 14 ? 1 : 0) - Z.marsouin) * Math.min(1, dt * 1.5);
    Z.phM += dt * 2 * Math.PI * 1.7;
    const n = Math.max(1, Math.ceil(dt * 60 - 1e-6)), h = dt / n, t0 = env.t - dt, v = Z.v;
    for (let i = 0; i < n; i++) pasVertical(Z, h, env, t0 + (i + 1) * h);
    Z.v = v;   // la perte de vitesse d'un choc est déjà dans les positions reçues
    Z.t = env.t;
    regime(Z, dt);
    Z.choc *= Math.exp(-dt * 8);
  }

  const r2 = x => Math.round(x * 100) / 100, r3 = x => Math.round(x * 1000) / 1000;
  // état envoyé au serveur 10 fois par seconde
  // REMORQUAGE (Charles) : le bateau s est tiré par chef (le semi-rigide, ou le bateau devant lui dans le train),
  // au bout d'une remorque de longueur corde accrochée à arr mètres derrière le chef. Partagé jeu / serveur.
  function remorquer(s, chef, dt, arr, corde) {
    const ax = chef.x - Math.sin(chef.cap) * arr, az = chef.z + Math.cos(chef.cap) * arr;
    const capV = Math.atan2(ax - s.x, -(az - s.z));
    let dc = capV - s.cap; while (dc > Math.PI) dc -= 2 * Math.PI; while (dc < -Math.PI) dc += 2 * Math.PI;
    s.cap += dc * Math.min(1, dt * 2.5);
    const x0 = s.x, z0 = s.z, bx = s.x + Math.sin(s.cap) * 2, bz = s.z - Math.cos(s.cap) * 2, d = Math.hypot(ax - bx, az - bz);
    if (d > corde) { const k = (d - corde) / d; s.x += (ax - bx) * k; s.z += (az - bz) * k; }
    if (dt > 0) { s.vx = (s.x - x0) / dt; s.vz = (s.z - z0) / dt; s.v = Math.hypot(s.vx, s.vz); s.sog = s.v; }
    s.ecoute = 0; s.barre = 0; s.th = (s.th || 0) * 0.9; s.thd = 0; s.omega = 0; s.surf = 0; s.remorque = true;
  }
  function etatReseau(Z) { return [r2(Z.x), r2(Z.z), r3(Z.cap), r2(Z.v), r2(Z.trim), r2(Z.gaz), r2(Z.volant), Z.drapeau || 0, Z.eteint ? 1 : 0, Z.retourne ? r2(Z.ret * (Z.retSens || 1)) : 0, Z.retAxe === "t" ? 1 : 0, r2(Z.figP || 0), r2(Z.figR || 0)]; }
  function lireReseau(a) { return { x: +a[0] || 0, z: +a[1] || 0, cap: +a[2] || 0, v: +a[3] || 0, trim: clamp(+a[4] || 0, 0, 1), gaz: clamp(+a[5] || 0, -1, 1), volant: clamp(+a[6] || 0, -1, 1), drapeau: a[7] | 0, eteint: !!(a[8] | 0), ret: clamp(+a[9] || 0, -1, 1), retAxe: a[10] | 0, figP: +a[11] || 0, figR: +a[12] || 0 }; }

  ILCA.semirigide = { parametres, normaliserZod, creer, pas, suivre, merFormee, etatReseau, lireReseau, remorquer, retourner };
})(typeof window !== "undefined" ? window : globalThis);
