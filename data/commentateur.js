// =====================================================================
// COMMENTATEUR (Charles : voix de synthèse du téléphone + texte, ton drôle qui chambre)
// {n} = nom du bateau, {m} = bouée, {e} = écart en secondes, {p} = place.
// Plusieurs phrases par moment : une au hasard. Facile à compléter.
// =====================================================================
window.ILCA = window.ILCA || {};
ILCA.commentateur = {
  ecartMin: 7,          // s entre deux commentaires (sauf arrivée du premier)
  changeLeader: 20,     // s minimum entre deux annonces de changement de leader
  voix: { pitch: 1.12, rate: 1.12 },
  fr: {
    depart: ["Et c'est parti ! Que le meilleur gagne, et que les autres apprennent.", "Coup de canon ! La flotte s'élance.", "Départ donné ! Ça pousse sur la ligne."],
    ocs: ["{n} est parti trop tôt. Retour à la case départ, sans toucher vingt mille.", "{n} avait un rendez-vous, il est parti avant tout le monde. Rappel !", "Oh, {n} au-dessus de la ligne ! Le comité a de bons yeux."],
    rappelGeneral: ["Rappel général ! Tout le monde était trop pressé.", "Rappel général. Le comité sort le pavillon noir, fini de rigoler."],
    tete: ["{n} prend la tête !", "Changement en tête : {n} passe devant.", "{n} est devant. Les autres regardent son tableau arrière."],
    bouee: ["{n} enroule la bouée {m} en tête, {e} secondes d'avance.", "En tête à la {m} : {n}, avec {e} secondes.", "{n} passe la {m} le premier. {e} secondes, c'est confortable."],
    boueeSerre: ["{n} enroule la {m} en tête, mais ça colle derrière !", "Bagarre à la bouée {m} ! {n} passe devant d'un rien."],
    chavire: ["Dessalage de {n} ! Il vérifie la température de l'eau.", "{n} à l'eau ! On appelle ça une manœuvre de redressement.", "Oh, {n} se baigne. Pas le moment."],
    chute: ["{n} tombe du foil ! Plouf.", "{n} part à l'eau. Le foil, ça pardonne pas.", "Gros plongeon de {n} !"],
    catapulte: ["CATAPULTE de {n} ! Il a volé plus haut que sa voile !", "{n} vient d'inventer le saut de l'ange. Catapulte !", "Oh la catapulte de {n} ! Ça, ça va faire mal à l'ego."],
    penalite: ["{n} fait ses tours de pénalité. Ça tourne, ça tourne.", "360 pour {n}. Le jury était bien placé.", "{n} paie sa dette au jury."],
    premier: ["{n} gagne ! Sortez le champagne !", "Victoire de {n} ! Les autres, il faudra se lever plus tôt.", "{n} passe la ligne en premier. Chapeau !"],
    moiArrive: ["Tu termines {p}e.", "Arrivée : {p}e. Il y a eu pire."],
    moiDernier: ["Dernier... mais tu as vu tout le monde passer, c'est déjà ça.", "Lanterne rouge ! Au moins personne ne t'a doublé à la fin."],
    elim: ["{n} est éliminé ! Au revoir, et merci d'être venu.", "{n} sort ! Dernier à la bouée, c'est la règle."],
    moteur: ["Un bateau à moteur passe. Attention au clapot !", "Tiens, de la visite. Accrochez-vous, ça va secouer."],
    regate: ["{n} remporte la régate ! Champagne pour tout le monde, enfin surtout pour lui.", "Et le grand vainqueur est {n} ! Les autres paient la tournée."]
  },
  en: {
    depart: ["And they're off! May the best sailor win.", "Gun! The fleet is away.", "Start! Pushing hard on the line."],
    ocs: ["{n} jumped the gun. Back you go.", "{n} was in a hurry. Individual recall!", "Oh, {n} over the line! The committee saw that."],
    rappelGeneral: ["General recall! Everyone was too keen.", "General recall. Black flag now, no more jokes."],
    tete: ["{n} takes the lead!", "Change at the front: {n} goes ahead.", "{n} leads. The others are looking at their transom."],
    bouee: ["{n} rounds mark {m} first, {e} seconds clear.", "Leading at mark {m}: {n}, by {e} seconds.", "{n} first round mark {m}. {e} seconds, comfortable."],
    boueeSerre: ["{n} rounds {m} first, but it's tight behind!", "Battle at mark {m}! {n} just ahead."],
    chavire: ["{n} capsizes! Checking the water temperature.", "{n} is swimming! Not the moment."],
    chute: ["{n} falls off the foil! Splash.", "Big dive from {n}!"],
    catapulte: ["CATAPULT from {n}! Higher than the sail!", "{n} just invented the swan dive. Catapult!"],
    penalite: ["{n} doing penalty turns. Round and round.", "A 360 for {n}. The jury was well placed."],
    premier: ["{n} wins! Bring the champagne!", "Victory for {n}! The others will need to get up earlier.", "{n} crosses the line first. Well sailed!"],
    moiArrive: ["You finish {p}.", "Finish: {p}. Could be worse."],
    moiDernier: ["Last... but you had a great view of everyone.", "Last place! At least nobody passed you at the end."],
    elim: ["{n} is eliminated! Thanks for coming.", "{n} is out! Last at the mark, those are the rules."],
    moteur: ["A motorboat goes by. Watch the wash!", "Visitors. Hold on, it's going to be bumpy."],
    regate: ["{n} wins the regatta! Champagne for everyone, well, mostly for the winner.", "And the overall winner is {n}! The others buy the drinks."]
  }
};
// Caméra TV (Charles : change toutes les 8 s) et ralentis aux bouées
ILCA.spectacle = {
  tvPlan: 8,            // s par plan
  podium: 11,           // s de podium avant le classement (bouton Continuer pour passer)
  ralenti: { avant: 5, apres: 1.5, vitesse: 0.35, delai: 1.5, ecart: 40 }   // ralenti aux bouées : fenêtre (s), vitesse, délai, au moins 40 s entre deux
};
