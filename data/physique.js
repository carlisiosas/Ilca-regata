// =====================================================================
// RÉGLAGES DE LA PHYSIQUE — tous les chiffres que Charles peut faire ajuster.
// Chaque ligne dit ce qu'elle change. [H] = hypothèse à valider sur l'eau.
// =====================================================================
window.ILCA = window.ILCA || {};
ILCA.physique = {
  // --- Bateau ---
  priseAuVent: 0.25,         // N par (m/s)² : arrêté face au vent, la voile qui faseye fait reculer le bateau (marche arrière, Charles) [H]
  marcheArriereMax: 1.0,     // m/s : vitesse maxi en marche arrière (~2 nds)
  facteurVitesse: 1,         // 1 = vitesses de la polaire ILCA (Charles 20/12 19h45 : « suis parfaitement les polaires », avant 1.5 pour le jeu FUN)
  masseCoque: 59,            // kg, coque gréée
  masseAjoutee: 30,          // kg, eau entraînée + matériel [H]
  inertie: { trainee2: 9.6, trainee1: 8 }, // relance/freinage : plus grand = réagit plus vite [H]

  // --- Voile et écoute ---
  bomeMin: 7,                // degrés de bôme écoute bordée à bloc (block to block) [H]
  bomeMax: 92,               // degrés de bôme écoute choquée en grand
  progressiviteEcoute: 1.4,  // >1 = écoute plus fine près de l'axe (bôme bouge peu par cran au près)
  vitesseEcoute: 0.30,       // fraction de course d'écoute par seconde quand on tient le bouton
  traineeCreux: 6,           // coût en traînée d'une voile creuse (plus grand = il faut plus aplatir) [H]
  incidenceOptimale: 22,     // degrés entre vent apparent et bôme pour la portance max [H]
  hauteurCentreVelique: 2.25,// m entre centre de poussée et centre de dérive [H]
  penonsFenetre: [12, 8],    // degrés (élargi v1.3 : conduite plus facile, Charles) d'incidence sous / au-dessus de l'optimum où les deux penons filent : vitesse pleine [H]
  penonsFaseye: 20,          // degrés sous la fenêtre où la voile faseye complètement (plus de puissance) [H]
  penonsDecroche: 0.008,     // perte par degré au-dessus de la fenêtre (penon sous le vent qui décroche) [H]
  penonsDecrocheMin: 0.85,   // puissance mini quand la voile est trop bordée : bordé à bloc ne doit jamais trop freiner (Charles) [H]
  penonsDecrocheMinPortant: 0.45, // même chose au largue / portant : voile trop bordée = le bateau ralentit nettement (Charles) [H]
  sensibiliteReglage: 0.38,  // exposant : vitesse = polaire × (puissance relative)^x — plus grand = écoute et gîte comptent plus [H]

  // --- Gîte et rappel ---
  raideurCoque: 900,         // N·m par radian de gîte, stabilité de forme seule [H]
  inertieRoulis: 160,        // kg·m² [H]
  amortissementRoulis: 330,  // [H]
  brasRappelMin: -0.25,      // m, marin assis sous le vent (petit temps)
  brasRappelAssis: 0.30,     // m, assis sur le bord
  brasRappelMax: 1.1,        // m, rappel complet jambes tendues [H]
  reactionMarin: 1.0,        // m/s, vitesse à laquelle le marin sort ou rentre (plus petit = la rafale fait gîter avant qu'on rappelle) [H]
  giteSansPerte: 5,          // degrés de gîte sans perte de vitesse [H]
  perteGite: 0.4,            // perte de puissance à 35° de gîte (0.6 = 60 %) [H]
  expGite: 1.0,              // poids de la gîte dans la vitesse (0.5 = indulgent ; 1 = ne pas choquer dans la risée coûte cher, Charles) [H]
  excesGite: 0.22,           // part de la surpuissance qui fait encore gîter (le reste s'ouvre en tête de mât) [H]
  limiteOuverture: 1.8,      // au-delà de 2,6 fois ce que tient le rappel, la voile ne s'ouvre plus : risque de dessaler [H]
  perteOuverture: 0.3,       // perte de puissance quand la voile s'ouvre toute seule [H]
  chavirageSousLeVent: 42,   // degrés
  chavirageAuVent: 40,       // degrés
  // quillards (J70, J80) : couple de la quille (N·m × sin gîte), inertie en roulis (× celle du dériveur), gîte où il se couche à plat, s couché, s pour se relever [H]
  quillard: { raideur: 600, inertie: 3, chavirage: 75, couche: 2, relevage: 2 },
  chavirageRotation: 8,      // °/s : dessalé, la coque pivote pour se mettre en travers, mât au vent [H]
  redressageRotation: 35,    // °/s : en se relevant, le bateau lofe vers redressageTwa [H]
  redressageTwa: 70,         // degrés de vent réel quand le bateau est relevé (bon plein / travers, voile qui faseye) [H]
  redressageReprise: 1.5,    // s : le marin remonte à bord avant de reborder (l'écoute reste larguée) [H]

  // --- Barre ---
  angleSafranMax: 30,        // degrés
  empattement: 2.6,          // m, longueur utile pour le rayon de giration [H]
  efficaciteSafran: 0.9,     // [H]
  ardeurGite: 0,             // tendance à lofer quand le bateau gîte sous le vent (abattre s'il gîte au vent) [H]
  ardeurGiteForte: 0,        // la tendance grandit vite avec la gîte : vers 25° le safran ne tient plus, ça part au lof [H]
  perteSafranGite: 0,        // part d'efficacité du safran perdue à 35° de gîte (il décroche / ventile) [H]
  traineeSafran: 0.45,       // perte de vitesse barre à fond
  barreExpo: 1.8,            // curseur de barre : >1 = plus fin près du centre (petites corrections faciles), 1 = linéaire

  // --- Dérive (côté) ---
  derivePres: 1.0,           // degrés de dérive au près à vitesse normale (Charles 2026-12-20 : trop de dérive au près, avant 2.2)
  deriveMax: 4,              // degrés de dérive maxi, même lent ou dérive relevée (avant 9)
  deriveVitesseMin: 2.0,     // m/s : en dessous, la dérive ne grandit plus (après un virement ou une vague, le bateau ne glisse plus de côté)

  // --- Dévent (jeu FUN, Charles) : zone de vent perturbé derrière / sous le vent de chaque voile, dans l'axe du vent apparent ---
  devent: { longueur: 20, perte: 0.42, largeur: 1.8, ouverture: 0.2, refus: 6 },   // m, part du vent perdue au cœur, m, m par m, degrés

  // --- Vagues ---
  fluxEau: 0.6,              // image seulement : les petites rides défilent 60 % plus vite que le bateau (sensation de vitesse ; 0 = réaliste)
  decelMaxPortant: 0.45,     // m/s² : au portant le bateau ne ralentit jamais plus vite que ça (fin de surf, bas de vague : il glisse au lieu de s'arrêter)
  ventCreteVague: 0.15,      // vent en plus par mètre au-dessus du niveau moyen (rafale en haut de vague) [H]
  roulisVague: 0.6,          // part de la pente latérale de la vague que la coque suit en gîte [H]
  byTheLeeMax: 38,           // degrés de fausse panne (vent apparent) avant l'empannage involontaire ; avant, on n'empanne que sur commande (Charles) [H]
  byTheLeeRoulis: 10,        // degrés de marge en moins quand le bateau roule fort (la bôme passe plus facilement) [H]
  byTheLeePerte: 0.01,       // perte de vitesse par degré au-delà de 22° de fausse panne (l'écoulement s'inverse) [H]
  empannageVolontaire: 4,    // degrés de fausse panne suffisants pour faire passer la bôme quand on demande l'empannage [H]
  bomeRetour: 0.5,           // image : la bôme revient vers l'axe de tant de degrés par degré de fausse panne apparente (max 24°) [H]

  // --- La coque dans les vagues (v1.91, Charles 23/12 : « il rebondit comme un ballon », il veut de l'inertie, l'étrave qui saute et qui tape) ---
  // bras (m) : distance de l'étrave et de l'arrière au centre ; enfonce (m) : enfoncement au repos (petit = suit sec, grand = suit mou) ;
  // inertie : répugnance à tanguer ; entraine : eau entraînée ; amortiBas / amortiHaut : freinage en s'enfonçant / en remontant (petit = rebondit) ;
  // coupMin / coupPlein (m/s) : vitesse d'impact de l'étrave où ça commence à taper / où ça tape au maximum ; arret : vitesse perdue par un coup maximum ;
  // colle : ce qui retient le bateau dans l'eau quand il saute (quille) ; sensible : effet des montées et descentes sur la vitesse
  coque: {
    defaut: { bras: 1.6, enfonce: 0.16, repart: 0.3, inertie: 1.4, entraine: 1.5, amortiBas: 9, amortiHaut: 6, coupMin: 0.45, coupPlein: 2.1, arret: 0.1, sensible: 1, colle: 0 },
    serie: {
      iQFoil: { bras: 1, enfonce: 0.1, arret: 0.08 }, "Formula Kite": { bras: 0.8, enfonce: 0.1, arret: 0.06 }, "470": { bras: 1.9, amortiBas: 10, amortiHaut: 8, colle: 0.25, arret: 0.08 }, "Nacra 17": { bras: 2.1, enfonce: 0.18, amortiBas: 11, amortiHaut: 9, colle: 0.4, arret: 0.07 },
      J70: { bras: 2.7, enfonce: 0.2, amortiBas: 13, amortiHaut: 12, inertie: 1.2, colle: 0.9, arret: 0.045, sensible: 0.6 }, J80: { bras: 3.1, enfonce: 0.22, amortiBas: 13, amortiHaut: 12, inertie: 1.2, colle: 1, arret: 0.04, sensible: 0.5 },
      AC40: { bras: 4.5, enfonce: 0.3, amortiBas: 14, amortiHaut: 13, inertie: 1.2, colle: 1.2, arret: 0.03, sensible: 0.4 }, F50: { bras: 5.5, enfonce: 0.3, amortiBas: 14, amortiHaut: 13, inertie: 1.2, colle: 1.2, arret: 0.03, sensible: 0.4 }, AC75: { bras: 8, enfonce: 0.4, amortiBas: 14, amortiHaut: 13, inertie: 1.2, colle: 1.2, arret: 0.025, sensible: 0.3 }
    }
  },
  // --- Barrer dans les vagues (v1.91, Charles 23/12 : la barre à la main doit battre le VMG) : lofer en montant, abattre en descendant ---
  // gain : vitesse en plus, bien barré dans de vraies vagues ; perte : à contretemps ; douceur : part des coups d'étrave évités ; pente : effet montée / descente ;
  // ecart (degrés) : écart de route pour le plein effet, plus petit quand les vagues viennent plus vite que toutes les perPleine secondes ; retard, fenetre (degrés de vague) : retard idéal de la route sur la vague, tolérance de part et d'autre ; penteMin / pentePleine (rad) : taille des vagues ; rythmeMax (rad/s) : vagues plus rapides ignorées ; bien : note d'une vague réussie
  barreVagues: { gain: 0.12, perte: 0.05, douceur: 0.75, pente: 0.5, ecart: 5, perPleine: 5, retard: 35, fenetre: 70, penteMin: 0.035, pentePleine: 0.13, rythmeMax: 4.2, bien: 0.22 },

  // --- Portant ---
  penaliteDelai: 6,          // s : une pénalité non lancée par le joueur part toute seule (360° obligatoire, Charles 20/12)
  polaireStricte: true,      // vitesse = polaire, quels que soient la gîte et le roulis ; les vagues jouent en plus : coque et barreVagues (Charles 23/12)
  surfVentApparent: 14,      // degrés dont le vent apparent remonte au surf à fond : l'écoute auto borde en partant au surf, choque à la sortie [H]
  surfTrainee: 0,            // (0.3 avant le 20/12 soir : moyenne au-dessus de la polaire) part de la traînée en moins au surf quand on va plus vite que la cible (planing) [H]
  byTheLeeBonus: 0.04,       // gain de vitesse vers 10° by the lee par rapport au vent arrière pur [H]
  roulisPortant: 1.0,        // roulis rythmique au vent arrière dans la brise, écoute choquée (0 = aucun) [H]
  roulisVentMin: 15,         // nds : en dessous, pas de roulis rythmique [H]

  // --- Mer ---
  clapotSousHoule: 0.45,     // part du clapot qui reste quand la houle domine (Charles : avec de la houle, le clapot doit s'effacer) [H]
  vaguelettes: 1.0,          // force des vaguelettes de vent de quelques cm (image seulement, 0 = aucune) [H]

  // --- Écoute assistée (option, par défaut) : le marin choque tout seul si ça gîte trop
  //     ou si la voile est trop bordée, et reborde si elle faseye. Le joueur garde la main avec les boutons.
  // Écoute AUTOMATIQUE selon l'allure (joueur et bots, Charles 22h54 : la voile se règle toute seule, un seul bouton Choquer) : [angle au vent réel, écoute] avec 1 = bordée à bloc,
  // 0 = choquée en grand ; interpolée entre les lignes. Calée sur la physique (tcal.js).
  ecouteAllure: [[0, 1], [45, 1], [52, 0.85], [60, 0.75], [70, 0.68], [80, 0.6], [90, 0.53], [100, 0.47], [110, 0.38], [120, 0.3], [135, 0.16], [150, 0.04], [165, 0.02], [180, 0.08]],
  surfEcouteTwa: 1.3,        // au surf, l'écoute se règle comme si on était plus lofé de 1,3 × le décalage du vent apparent (on borde)
  // Régulation de l'écoute automatique : choque quand ça gîte dans la risée (joueur et bots).
  freinChoquer: 2.5,         // bouton Choquer : le bateau ralentit 2,5 fois plus vite que sur son erre
  vitesseChoquer: 2,         // bouton Choquer : course d'écoute choquée par seconde (2 = la voile part en grand en une demi-seconde)
  regulation: { giteDebut: 7, choqueParDegre: 0.05, amortiGite: 0.012, choqueMax: 0.4, vitesseChoque: 3, vitesseBorde: 1.6, bordeSurf: 0.1, vitesse: 0.5 },   // Charles 23h50 : plus rapide, ne lâche plus tout (test /tmp/t/treg5.js : gîte max 26° → 14° à 20 nds)
  assistanceGite: 12,        // degrés de gîte au-delà desquels l'assistance choque [H]
  assistanceVitesse: 0.9,    // fraction de course d'écoute par seconde [H]

  // --- Pompage et roll (règle 42) ---
  // SURF, refait v1.82 (Charles 22/12 23h28 : « refaire fonctionner la mécanique du surf sur à peu près tous les bateaux, même les foils »).
  // Fonctionnement expliqué dans js/physique.js, surfer(). coque = bateau posé sur l'eau, foil = bateau en vol.
  surfV2: {
    twaMin: 95,              // degrés du vent : au-dessus, on peut surfer
    longueurMin: 6,          // m : les vagues plus courtes ne portent pas
    penteMin: 0.02, pentePleine: 0.13,   // pente des vagues (rad) : rien en dessous, pleine poussée au-dessus
    ideal: -0.55, tolerance: 0.75, parfait: 0.5,   // le bon moment : l'arrière se soulève (pente / pente de référence, négatif = descente)
    grace: 0.4,              // s : un appui juste après le bon moment compte encore
    rearme: 0.1,             // une vague = un coup : il faut que la suivante arrive pour recommencer
    comboMax: 5, comboDelai: 14,    // vagues enchaînées ; s sans vague avant de perdre le combo
    impulsion: 0.8,          // m/s gagnés d'un coup au départ
    sansVague: 0.15,         // effet du coup sans vague (mer plate)
    monte: 0.3, retombe: 1.0, chute: 1.6,   // s : la vague prend le bateau, le lâche, la poussée retombe
    dureeMax: 12,            // s : au plus sur la même vague
    // passif = vitesse en plus à chaque descente sans rien faire ; gainMin..gain = coup mal placé..parfait ; combo = en plus par vague
    // enchaînée ; tenue = s de poussée garanties (mal placé, parfait) ; intervalle = s mini entre deux coups ;
    // rythmeMax = rad/s : vagues qui défilent plus vite ignorées
    coque: { passif: 0.09, gainMin: 0.04, gain: 0.34, combo: 0.04, tenue: [0.8, 3.2], intervalle: 1.5, rythmeMax: 6 },
    foil: { passif: 0.05, gainMin: 0.015, gain: 0.13, combo: 0.015, tenue: [0.8, 2.6], intervalle: 2.8, rythmeMax: 3.8 },
    serie: { J70: 0.6, J80: 0.6, "470": 0.8 },   // bateaux plus lourds : la vague les pousse moins
    rythme: { AC40: 4.6, AC75: 5.2, F50: 5.2 }   // rythmeMax des très rapides (sinon aucune vague n'est assez lente pour eux sous 15 nds de vent)
  },
  // grosse brise : au-dessus de « des » nds la voile est de plus en plus ouverte (toile), le roulis amorti par la vitesse (amorti)
  // et la coque suit moins la pente de côté des grosses vagues (vague) : on navigue jusqu'à 40 nds sans se coucher toutes les 10 s [H]
  grosseBrise: { des: 23, toile: 1.7, amorti: 6, vague: 0.9 },
  pompageGain: 0.6,          // m/s gagnés par coup d'écoute (jeu FUN : effet énorme, surtout au portant et dans le petit temps) [H]
  pompageBoost: 0.12,        // vitesse cible en plus par coup (s'additionne si on martèle le bouton)
  pompageBoostMax: 0.5,      // au plus +50 % de vitesse cible en pompant sans arrêt
  pompageBoostBaisse: 0.2,   // le surplus retombe de 20 % par seconde quand on arrête
  jury42Base: 0.01,          // risque de pavillon jaune par coup de pompe...
  jury42ParCoup: 0.006,      // ...plus ça par coup donné dans les 15 dernières secondes (plus on pompe, plus c'est risqué)
  pompageIntervalle: 0.3,    // s mini entre deux coups (on martèle le bouton) [H]
  pompageEffort: 0.006,      // forme physique dépensée par coup [H]
  rollVentMax: 13.5,         // nds : en dessous, virements et empannages basculés (roll tack / roll gybe), au-dessus classiques (Charles)
  rollRecup: 0.98,           // vitesse de sortie d'une manœuvre basculée normale (fraction de la vitesse d'entrée) : pas de perte
  rollBonus: 0.08,           // ± : réappui pile au passage de bôme = +8 % ; à contretemps = -8 %
  rollGite: 4,               // force du coup de gîte au vent avant le passage de bôme (Charles : « beaucoup plus grosse bascule »)
  rollGiteBrise: 0.6,        // part de cette bascule dans la brise (virement classique)
  rollGiteMax: 38,           // ° de gîte au vent visés au petit temps (bascule)
  rollGiteMaxBrise: 22,      // ° visés dans la brise
  penonsPresMax: 62,         // ° de TWA au-delà desquels les penons disparaissent du HUD (seulement au près)
  rollGiteEmpannage: 0.5,    // à l'empannage la bascule est moitié moins forte (sinon dessalage après le passage de bôme)
  rollTenue: 0.3,            // s pendant lesquelles la gîte reste après le passage de bôme, avant la remise à plat
  // --- Fin de course ---
  biaisLigne: [2, 9],        // degrés : le comité ne mouille jamais une ligne parfaite (Charles) ; biais tiré au hasard dans [min, max], d'un côté ou de l'autre
  limiteArrivee: 120,        // s : après le premier arrivé, la ligne ferme au bout de 2 min (ensuite DNF) (Charles)
  accelSpectateur: 3,        // une fois arrivé : le temps passe ×3 pendant qu'on regarde les autres finir
  // --- Vent tactique (brief 23h37) ---
  typesVent: { tirage: ["oscillant", "persistant", "mixte"], ampMin: 15, ampMax: 40, dureeRef: 480 },   // type tiré au hasard à chaque course ; amplitude totale des bascules en ° ; persistant : rotation complète en dureeRef s [H]
  // côte : vent freiné tout près du bord, molle irrégulière sous le vent d'une terre haute, accélération quand le vent longe la côte
  cote: { frottement: 0.7, distFrottement: 200, deventParMetre: 8, deventMin: 250, deventMax: 1400, deventForce: 0.5, deventBascule: 14, acceleration: 0.16, accelPortee: 700, distParcours: 420 },   // distParcours : distance visée entre le centre du parcours et la côte (m) [H]
  grains: 0,                 // gros nuages noirs (pression + bascule dessous, molle derrière, pluie) ; Charles 20/12 21h22 : plus de grains (avant 2)
  // risées et molles (Charles 20/12 21h22 : « juste des adonnantes et parfois des risées, des baisses », plus rien lié aux nuages)
  risees: { facteur: 0.5, bascule: 10 },
  // course de nuit : la nuit les thermiques tombent (pétole sur presque tous les spots) ; pour jouer, le vent de la nuit
  // est celui de l'après-midi (heureVent), décalé du même temps écoulé. Choix « fun » (Charles : courses de nuit OUI).
  nuit: { debut: 21.0, heureVent: 15 },   // facteur : nombre de risées/molles (1 = avant) ; bascule : écart max de direction amené par une risée (°, avant 22)
  rollFenetre: 0.35,         // s : écart toléré entre le réappui et le passage de bôme pour un timing parfait
  rollGain: 0.35,            // m/s rendus par un roll tack bien placé en petit temps (0 au-dessus de 14 nds) [H]
  ventPavillonY: 16,          // nds : à partir de là le comité envoie Y (gilets obligatoires) au signal d'attention [H]
  rappelGeneralPart: 0.25,    // rappel général si plus d'un quart de la flotte est au-dessus au départ (Charles)
  changementParcours: { seuil: 25, duree: 45, pavillon: 180 },   // bascule tenue (°, s) avant de déplacer la bouée au vent ; durée du pavillon C (s) (Charles : dès 25°)
  ventPavillonO: 99,         // nds : au-dessus, le comité envoie le pavillon O (pompage libre). 99 = jamais : le pompage reste un pari risqué (Charles) [H]

  // --- Fatigue ---
  enduranceRappel: 900,      // secondes de plein rappel avant d'être vidé [H]
  recuperation: 90,          // secondes pour récupérer complètement assis [H]

  // --- Guide de réglage : réglages idéaux selon le vent (nds) ---
  // 0 = choqué / relâché, 1 = étarqué à bloc. Une ligne par force de vent, interpolée entre les lignes.
  // [cunningham, bordure, hale-bas]. Charles : corrige ces chiffres selon ce que tu fais sur l'eau.
  guideReglage: {
    pres:    { 5: [0, .35, .05], 8: [0, .45, .25], 11: [.15, .55, .5], 14: [.55, .75, .75], 18: [.9, .9, .95], 25: [1, 1, 1] },   // près (TWA ≤ 50°)
    travers: { 5: [0, .35, .1],  8: [0, .4, .2],   11: [0, .45, .35],  14: [.1, .55, .5],   18: [.3, .65, .65], 25: [.5, .75, .8] }, // travers (90°)
    portant: { 5: [0, .2, .05],  8: [0, .25, .15], 11: [0, .25, .3],   14: [0, .3, .4],     18: [0, .35, .5],   25: [.1, .4, .6] }  // portant (≥ 140°)
  },
  // perte de vitesse si le réglage est complètement à l'opposé de l'idéal (écart de 1) ; un écart de 0,3 coûte ~16 % de ça
  perteReglage: { cunningham: 0.06, bordure: 0.07, halebas: 0.08 }, // [H]
  perteReglageBrise: 0.3,    // pertes +30 % à 25 nds (les réglages comptent plus quand on est surtoilé) [H]
  pertePosition: 0.10,       // perte si le marin est à 1 m de la bonne position avant/arrière [H]
  perteDeriveBasseAuPortant: 0.07, // perte au vent arrière avec la dérive complètement descendue [H]

  // --- Poids du marin ---
  poidsMarin: 72,            // kg : même poids pour tous les marins et les bots en solitaire (Charles 21/12 : « tout le monde au même poids, 70-75 kg »)
  effetPoidsPetitTemps: 0.0035 // perte de vitesse par kg au-dessus du poids de référence, en petit temps [H]
};

// Hauteur des vagues de vent selon la force (nds) et le lieu (clapotParNoeud, data/lieux.js). Jusqu'à 20 nds : réglage de Charles
// (« 20 nds à Garde = environ 1 m »). Au-dessus la mer grossit bien plus vite (Charles 22/12 23h27 : « à 35 nœuds elles ne sont pas
// assez grandes, elles devraient être beaucoup plus grosses ») : × 1,2 à 25 nds, × 1,5 à 35 nds, × 1,65 à 40 nds (≈ 6 m puis 7,5 m de creux moyen des grosses vagues).
ILCA.grosseMer = { des: 20, plein: 40, gain: 0.65, forme: 0.85 };
ILCA.hauteurClapot = function (parNoeud, f) {
  const G = ILCA.grosseMer, x = Math.max(0, Math.min(1.25, (f - G.des) / (G.plein - G.des)));
  return parNoeud * f * Math.pow(f / 12, 0.4) * (1 + G.gain * Math.pow(x, G.forme));
};

// Caméra dans la grosse mer : à partir de « des » mètres de vagues elle suit de plus en plus le bateau (suit, regard : 1 = entièrement)
// et se rapproche de l'eau (baisse, part de la hauteur). Dans un creux on voit la vague suivante plus haute que l'horizon.
ILCA.cameraMer = { des: 1.7, plein: 4, suit: 0.97, regard: 0.85, baisse: 0.22 };

// Volumes des sons d'eau (0 = coupé). Charles 20/12 : le son de l'eau était horrible → doux et bas.
// iQFoil (Charles) : mêmes commandes que l'ILCA, hauteur de vol automatique ; pomper pour décoller sous ~10 nds ; chute = 5 s
// Formula Kite : mêmes règles de vol que l'iQFoil, avec ses valeurs (l'aile fait la puissance toute seule : « Pomper » = faire un « sine » avec l'aile)
ILCA.foils = {
  "Formula Kite": {
    mat: 1.2, hauteurVol: 0.75, aileAvant: 0.45, suiviVague: 0.06, margeAile: 0.04,   // foil : mât (m), hauteur de vol de la planche (m), aile en avant du mât (m), suivi des vagues (s), profondeur mini de l'aile (m)
    decollageAuto: 7, ventMin: 5, envolParPompe: 0.35, envolBaisse: 0.15, envolAuto: 1.0, montee: 1.5, descente: 0.5,
    decroche: 8, chute: 6, empannageVolMin: 9, chuteEmpannage: 0.03, catapulteVent: 22, catapulteTaux: 0.004,
    twaMin: 36, twaMax: 170, twaDecMin: 42, twaDecMax: 165,
    ligne: 22, envergure: 8.5, elevation: [62, 32]   // longueur des lignes (m), envergure de l'aile (m), hauteur dans la fenêtre (posé, en vol, en degrés)
  },
  // Nacra 17 : vole au près et au portant dès ~9 nds ; « chute » = chavirage du cata (redressage à deux, plus long)
  "Nacra 17": {
    mat: 1.35, hauteurVol: 0.9, aileAvant: 0.35, suiviVague: 0.08, margeAile: 0.04,   // foils en J : longueur sous la coque (m), hauteur de vol (m)
    decollageAuto: 9, ventMin: 7, envolParPompe: 0.25, envolBaisse: 0.15, envolAuto: 2.0, montee: 2.0, descente: 0.6,
    decroche: 10, chute: 14, empannageVolMin: 11, chuteEmpannage: 0.02, catapulteVent: 19, catapulteTaux: 0.003,
    twaMin: 38, twaMax: 165, twaDecMin: 45, twaDecMax: 160
  }
};
// AC75 et AC40 (Charles 21/12) : bras basculants à T-foils, ils virent et empannent en vol (virementVol) ; « chute » = gros
// plongeon (étrave qui enfourne), le bateau repart après chute s. mat = profondeur du T-foil sous la coque (m).
ILCA.foils.AC75 = {
  mat: 3.6, hauteurVol: 1.6, aileAvant: 0, suiviVague: 0.14, margeAile: 0.1, virementVol: true,
  decollageAuto: 6.5, ventMin: 5, envolParPompe: 0.2, envolBaisse: 0.1, envolAuto: 3, montee: 3, descente: 1.2,
  decroche: 16, chute: 12, empannageVolMin: 7, chuteEmpannage: 0.005, catapulteVent: 30, catapulteTaux: 0.002,
  twaMin: 34, twaMax: 165, twaDecMin: 45, twaDecMax: 160, camEch: 2.0, camHaut: 1.4
};
ILCA.foils.AC40 = {
  mat: 2.3, hauteurVol: 1.2, aileAvant: 0, suiviVague: 0.12, margeAile: 0.08, virementVol: true,
  decollageAuto: 7.5, ventMin: 5.5, envolParPompe: 0.25, envolBaisse: 0.12, envolAuto: 2.5, montee: 2.5, descente: 1.0,
  decroche: 13, chute: 10, empannageVolMin: 8, chuteEmpannage: 0.01, catapulteVent: 28, catapulteTaux: 0.002,
  twaMin: 35, twaMax: 165, twaDecMin: 45, twaDecMax: 160, camEch: 1.5, camHaut: 0.8
};
// Bateaux lourds (Charles 21/12 16h59 : « physique plus lourde, l'AC75 peu manœuvrable car gros et lourd » ; 19h42 : « un tout petit peu trop lourds » → allégés).
// masse = inertie en vitesse (× la masse de l'ILCA : accélère et ralentit plus lentement), giration = vitesse de rotation
// à barre égale (1 = ILCA ; 0,4 = cercle de giration 2,5 fois plus grand), lacetTau = temps de réponse du lacet (s),
// barreTau = temps que met la barre (vérins hydrauliques) à suivre la commande (s), perteVirement = part de la vitesse
// perdue en virant / empannant en vol (le bateau retombe sur ses foils et doit relancer), decelMax = décélération maxi
// (m/s², il garde son erre en traversant le vent).
ILCA.physique.lourd = {
  AC75: { masse: 2.6, giration: 0.19, lacetTau: 1.15, barreTau: 0.42, perteVirement: 0.04, decelMax: 1.4 },
  AC40: { masse: 1.7, giration: 0.3, lacetTau: 0.75, barreTau: 0.28, perteVirement: 0.04, decelMax: 1.7 },
  F50: { masse: 1.9, giration: 0.27, lacetTau: 0.8, barreTau: 0.3, perteVirement: 0.04, decelMax: 1.6 },
  J80: { masse: 1.35, giration: 0.9, lacetTau: 0.47, barreTau: 0.08 },
  J70: { masse: 1.25, giration: 0.93, lacetTau: 0.42, barreTau: 0.06 }
};
// F50 (SailGP) : catamaran à T-foils et safrans en T, aile rigide ; vire et empanne en vol, un peu moins lourd que l'AC75
ILCA.foils.F50 = {
  mat: 2.6, hauteurVol: 1.5, aileAvant: 0, suiviVague: 0.12, margeAile: 0.08, virementVol: true,
  decollageAuto: 7, ventMin: 5, envolParPompe: 0.25, envolBaisse: 0.12, envolAuto: 2.2, montee: 2.2, descente: 1.0,
  decroche: 14, chute: 11, empannageVolMin: 7, chuteEmpannage: 0.008, catapulteVent: 28, catapulteTaux: 0.002,
  twaMin: 35, twaMax: 165, twaDecMin: 45, twaDecMax: 160, camEch: 1.8, camHaut: 1.5
};
// Slalom (iQFoil) : départ au travers (twaDepart), puis `marques` empannages en zigzag au grand largue (twaBords),
// bords = bord × longueur du parcours, arrivée à arrivee × longueur sous la dernière marque
ILCA.physique.slalom = { twaDepart: 100, twaBords: 125, marques: 5, bord: 0.9, arrivee: 0.6 };
ILCA.iqfoil = {
  decollageAuto: 10.5,     // nds de vent : au-dessus, la planche décolle seule dès qu'elle a de la vitesse (sinon, pomper)
  ventMin: 6,              // nds : en dessous, impossible de voler, même en pompant
  envolParPompe: 0.3,      // un coup de pompe remplit 30 % de la jauge d'envol
  envolBaisse: 0.18,       // la jauge se vide (par s) si on arrête de pomper
  envolAuto: 1.5,          // s pour décoller seul (vent ≥ decollageAuto, entre 50 et 160° du vent)
  montee: 2.0,             // s pour passer de « posé » à « en vol » (accélération)
  descente: 0.7,           // s pour retomber sur l'eau
  decroche: 7,             // nds de vitesse : en dessous, le foil décroche
  chute: 5,                // s à l'eau après une chute (Charles)
  empannageVolMin: 12,     // nds de vent : au-dessus, un empannage chronométré reste en vol
  chuteEmpannage: 0.04,    // risque de chute à l'empannage dans la brise (≥ 16 nds), doublé sans le bouton
  catapulteVent: 20,       // nds : au-dessus, catapulte possible au portant en vol
  catapulteTaux: 0.006,    // par s, au portant en vol, × (vent - catapulteVent) / 5
  // Charles 21/12 : en vol la planche suit parfaitement les vagues.
  // Mât rallongé (95 → 115 cm) pour garder de la marge sous la surface.
  mat: 1.15,               // m : longueur du mât de foil sous la planche
  hauteurVol: 0.72,        // m : hauteur de la planche au-dessus de l'eau en plein vol
  aileAvant: 0.5,          // m : l'aile avant est un peu devant le mât (elle sent la vague avant la planche)
  suiviVague: 0.06,        // s : temps de réponse de la hauteur de vol aux vagues (petit = suit parfaitement)
  margeAile: 0.04,         // m : l'aile doit rester au moins à cette profondeur
  sortieMax: 0.12,         // s : aile hors de l'eau plus longtemps que ça → décrochage et chute
  sortieVague: { twaMax: 75, crete: 2.5, marge: 0.09, duree: 0.05 }   // Charles 23/12 : le foil ne sort de l'eau qu'au près (° du vent), sur une crête plus haute que ça (m), quand l'aile est à moins de marge (m) de la surface pendant duree (s) ; sans cette ligne, jamais
};

// Bateaux à moteur qui passent (Charles : rares, types selon le spot ; leur sillage secoue le bateau, sans le ralentir)
ILCA.decorMoteurs = {
  intervalle: 210,          // s : temps moyen entre deux passages (un seul à la fois)
  premier: [40, 120],       // s : premier passage possible après le début
  ecart: [70, 240],         // m : distance de passage au joueur (jamais plus près)
  longueur: 1500,           // m : longueur de la traversée
  clapot: { force: 0.32, coups: 3, ecart: 0.7, portee: 140 },   // secousses au passage du sillage (choc 0..1), portée max (m)
  types: {
    semi: { gaz: 0.45, echelle: 1, sansJury: true, couleurs: { coque: "#F2F2F0", boudin: "#2B2F36", pilote: "#2B2F36" } },
    vedette: { gaz: 0.34, echelle: 1.45, sansJury: true, cabine: true, couleurs: { coque: "#F4F4F2", boudin: "#1D3F73", pilote: "#C8102E", cabine: "#E8ECEF" } },
    peche: { gaz: 0.27, echelle: 1.7, sansJury: true, cabine: true, couleurs: { coque: "#B3261E", boudin: "#1E2A38", pilote: "#F2B705", cabine: "#F1EFEA", pont: "#3A4048" } },
    pilote: { gaz: 0.42, echelle: 1.5, sansJury: true, cabine: true, couleurs: { coque: "#1E2A38", boudin: "#E3262F", pilote: "#F2B705", cabine: "#F2F2F0" } }
  },
  // par spot (sinon "semi")
  parLieu: {
    "le-havre": ["pilote", "vedette", "peche"], garda: ["semi", "vedette"], marseille: ["semi", "vedette", "peche"], quiberon: ["peche", "semi", "vedette"],
    hyeres: ["semi", "vedette"], carnac: ["peche", "semi"], "la-rochelle": ["vedette", "peche", "semi"], brest: ["peche", "pilote", "vedette"],
    palma: ["semi", "vedette"], kiel: ["vedette", "pilote", "semi"], weymouth: ["semi", "peche", "vedette"]
  }
};
ILCA.volumesSon = { eau: 0.07, surf: 0.12, choc: 0.35, port: 0.5, vhf: 0.25, fanfare: 0.16, foil: 0.05, deferlante: 0.12 };   // port : ambiance des menus (clapot, drisses, mouettes)
// Modes drôles (Charles 20/12) :
// chat et souris : la souris gagne si elle tient `duree` s ; le chat attrape à moins de `rayonPrise` m ;
//   on reste dans un cercle de `zone` m autour du départ ; les souris ont `avance` s d'avance ; puis on inverse les rôles.
// élimination : à chaque bouée, le dernier qui passe est éliminé.
// survie : le vent part de `depart` nds et monte de `pas` nd toutes les `intervalle` s (jusqu'à `max`) ; le dernier non dessalé gagne.
//   On reste dans un cercle de `zone` m (plus de `sortie` s dehors = éliminé) : il faut tourner, donc virer et empanner dans la brise.
ILCA.modesFun = {
  chat: { bots: 3, duree: 180, rayonPrise: 7, zone: 400, avance: 10, pause: 7 },
  elim: { minRestants: 1 },
  survie: { depart: 14, pas: 1, intervalle: 20, max: 50, zone: 350, sortie: 10 }
};

// Règles selon la série (Charles 21/12 : « fais attention aux règles selon les classes »). RRS 2025-2028 :
// - annexe B (planches, iQFoil) : la règle 31 est supprimée, on peut toucher les bouées et le bateau comité ; pomper est permis ;
// - annexe F (kite) : règle 31 = seulement ne pas toucher une bouée AU VENT ; pomper permis ; zone de la règle 18 = 30 m,
//   et la règle 18 ne s'applique pas entre kites sur des bords opposés ;
// - dériveurs et quillards : règle 31 (toucher une marque = un tour), règle 42 (pompage sous pavillon O seulement).
// toucherBouee : "penalite" | "libre" | "auVent" ; zone : en longueurs de coque, ou zoneM en mètres ; resume : affiché au départ.
ILCA.reglesSeries = {   // demiLargeur (m) : demi-largeur du bateau pour les contacts, coques et échelles comprises
  defaut: { demiLargeur: 0.62, toucherBouee: "penalite", pompage: "regle42", longueur: 4.06, zone: 3, r18BordsOpposes: true, resume: "" },
  "470": { longueur: 4.7, demiLargeur: 0.8 }, "Nacra 17": { longueur: 5.25, demiLargeur: 1.3 }, J70: { longueur: 6.9, demiLargeur: 1.1 }, J80: { longueur: 8, demiLargeur: 1.2 },
  AC75: { longueur: 20.7, demiLargeur: 2.4, pompage: "libre", resume: "AC75 : vire et empanne en vol, 3 longueurs de zone = 60 m" },
  F50: { longueur: 15, demiLargeur: 4.2, pompage: "libre", resume: "F50 : vire et empanne en vol, 3 longueurs de zone = 45 m" },
  AC40: { longueur: 12.1, demiLargeur: 1.6, pompage: "libre", resume: "AC40 : vire et empanne en vol, 3 longueurs de zone = 36 m" },
  iQFoil: { annexe: "B", toucherBouee: "libre", pompage: "libre", longueur: 2.5, demiLargeur: 0.45, resume: "Règles iQFoil (annexe B) : toucher une bouée est permis, pompage libre" },
  "Formula Kite": { annexe: "F", toucherBouee: "auVent", pompage: "libre", longueur: 1.6, demiLargeur: 0.35, zoneM: 30, r18BordsOpposes: false, resume: "Règles Formula Kite (annexe F) : seule la bouée au vent ne se touche pas, pompage libre, zone de 30 m" }
};
ILCA.regleSerie = serie => Object.assign({}, ILCA.reglesSeries.defaut, ILCA.reglesSeries[serie] || {});

// ---------------------------------------------------------------- vue « À bord » (Charles 23/12 : cassée sur plusieurs bateaux) : les yeux du barreur
// x : décalage vers le vent (m), y : hauteur, z : vers l'arrière ; serre : ramène la tête vers l'axe ; devant / bas : point regardé (m devant, m sous les yeux)
ILCA.vueBord = {
  defaut: { x: 0, y: 0.05, z: 0, devant: 4.5, bas: 0.55 }, "470": { x: 0, y: 0.05, z: 0, devant: 5, bas: 0.6 }, "Nacra 17": { x: 0, y: 0.1, z: 0, devant: 6, bas: 0.7 },
  J70: { x: 0.1, y: 0.22, z: 0.1, devant: 8, bas: 0.9 }, J80: { x: 0.1, y: 0.22, z: 0.1, devant: 9, bas: 0.9 },
  iQFoil: { x: 0, y: 0.05, z: 0.1, devant: 3.2, bas: 0.95 }, "Formula Kite": { x: 0, y: 0.05, z: 0.1, devant: 3.2, bas: 0.85 },
  AC40: { x: 0.35, y: 0.55, z: 0.2, devant: 14, bas: 1.6 }, AC75: { x: 0.5, y: 0.75, z: 0.3, devant: 20, bas: 2.2 }, F50: { x: 0.4, y: 0.6, z: 0.3, devant: 13, bas: 1.7 }
};
