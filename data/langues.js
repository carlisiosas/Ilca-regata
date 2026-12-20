// =====================================================================
// LANGUES — le jeu est écrit en français ; ici la traduction anglaise.
// Pour corriger une traduction : changer le texte à droite.
// Les messages du comité et du jury (moteur) sont traduits par motifs.
// =====================================================================
window.ILCA = window.ILCA || {};
(function () {
  const EN = {
    "Régater": "Race", "VMG : meilleur angle": "VMG: best angle", "VMG arrêté": "VMG off", "VMG : meilleur angle automatique (V)": "VMG: automatic best angle (V)", "Plein écran sur iPhone": "Full screen on iPhone", "Sur iPhone, aucun navigateur ne peut mettre une page en plein écran (Apple ne le permet pas). La solution : installer le jeu comme une app, il s'ouvre alors en plein écran, sans barre d'adresse.": "On iPhone, no browser can put a web page in full screen (Apple does not allow it). The fix: install the game as an app, it then opens full screen, without the address bar.", "1. Ouvre ce lien dans Safari. 2. Touche le bouton Partager (carré avec une flèche). 3. Choisis « Sur l'écran d'accueil », puis Ajouter. 4. Lance le jeu depuis sa nouvelle icône.": "1. Open this link in Safari. 2. Tap the Share button (square with an arrow). 3. Choose \"Add to Home Screen\", then Add. 4. Launch the game from its new icon.", "Bots en plus des joueurs": "Bots besides players", "Plein écran": "Full screen", "Quitter le plein écran": "Exit full screen", "Plein écran refusé par le navigateur.": "Full screen refused by the browser.", "Sur iPhone, Safari ne permet pas le plein écran d'une page. Installe le jeu : bouton Partager, puis « Sur l'écran d'accueil ». Il s'ouvrira en plein écran.": "On iPhone, Safari does not allow full screen for a web page. Install the game: Share button, then \"Add to Home Screen\". It will then open full screen.", "Compétition": "Race", "Multijoueur : la course continue pendant que ce menu est ouvert.": "Multiplayer: the race goes on while this menu is open.", "serveur pas encore installé": "server not set up yet", "Créer un salon privé": "Create a private room", "Tu choisis le plan d'eau et les conditions, tes amis entrent avec le code": "You pick the venue and conditions, your friends join with the code", "Rejoindre avec un code": "Join with a code", "Un ami t'a donné un code à 4 lettres": "A friend gave you a 4-letter code", "Rejoindre un salon": "Join a room", "Rejoindre": "Join", "Lancer la course": "Start the race", "Salon": "Room", "Salon privé": "Private room", "Code à donner à tes amis": "Code for your friends", "Départ dans": "Start in", "complétée par des bots": "filled with bots", "Course en cours : tu pars à la prochaine.": "Race under way: you start in the next one.", "Le créateur du salon lance la course.": "The room creator starts the race.", "vent du lieu": "local wind", "bots": "bots", "Lien direct": "Direct link", "toi": "you", "créateur": "creator", "Jury": "Jury", "Ce joueur ne court pas : il juge les réclamations depuis le zodiac": "This player does not race: they judge protests from the RIB", "Multijoueur": "Multiplayer", "Connexion au serveur…": "Connecting to the server…", "Serveur injoignable": "Server unreachable", "Tu es le jury : tu regardes la course et tu juges les réclamations.": "You are the jury: watch the race and judge the protests.", "Le code a 4 lettres.": "The code has 4 letters.", "Réclamation": "Protest", "Avis des traces": "What the tracks say", "360° imposé": "360° penalty", "Pas de sanction": "No penalty", "Retour au salon": "Back to the room", "Connexion perdue : reconnexion…": "Connection lost: reconnecting…", "Reconnecté": "Reconnected", "Salon introuvable : vérifie le code.": "Room not found: check the code.", "Le jury t'impose un 360°": "The jury gives you a 360°", "Entraînement": "Training", "Multijoueur": "Multiplayer", "Réglages": "Settings", "Reprendre": "Resume", "Quitter la course": "Leave the race", "Relancer": "Race again", "Quitter": "Leave", "Course rapide": "Quick race", "Salon privé": "Private room", "bientôt": "coming soon", "Rejoindre une course, complétée par des bots": "Join a race, filled up with bots", "Créer ou rejoindre un salon avec un code": "Create or join a room with a code", "Arrivée fermée dans": "Finish closes in", "Regarder": "Watching", "Regarder les autres": "Watch the others", "S'entraîner": "Train", "Autres modes": "More modes", "Matin": "Morning", "Après-midi": "Afternoon", "Coucher": "Sunset",
    "Moment": "Time of day", "Heure précise": "Exact time", "Apparence": "Appearance", "Auto": "Auto", "Clair": "Light", "Sombre": "Dark", "Plan d'eau": "Venue",
    "Icônes en haut à droite : vue, carte, réglages de voile (si manuels dans les options), menu. Glisser sur l'eau : tourner la caméra. Double appui : recentrer.": "Icons top right: view, map, sail trim (if manual in options), menu. Drag on the water: turn the camera. Double tap: recentre.",
    "10 derniers": "last 10", "Abandonner (DNF)": "Retire (DNF)", "Adversaires": "Opponents", "Affichage": "Display",
    "Aide (vitesse, girouette, laylines)": "Help (speed, wind vane, laylines)", "Aperçu": "Postponed", "Arrive avec la mise en ligne": "Comes when the game is online",
    "Arrivé": "Finished", "Arrivé !": "Finished!", "Attention !": "Watch out!", "Au-dessus de la ligne de": "Over the line by",
    "Aucune course pour l'instant.": "No race yet.", "Automatiques (conseillé)": "Automatic (recommended)", "Banane": "Windward-leeward",
    "Banane (1, 1a, porte)": "Windward-leeward (1, 1a, gate)", "Barre": "Helm", "Bateau et parcours": "Boat and course", "Bord": "Leg",
    "Bord de près": "Beat length", "Border": "Sheet in",
    "Border / Choquer : l'écoute. Appui bref = un cran, appui tenu = ça file. Tu peux glisser le doigt sur la jauge.": "Sheet in / Ease: the mainsheet. Short tap = one notch, hold = it runs. You can also slide on the gauge.",
    "Bordure": "Outhaul", "Bouée": "Mark", "Bouée touchée": "Mark touched",
    "Bâbord laisse la place à tribord, au vent s'écarte de sous le vent, route libre derrière s'écarte, en virement s'écarte, place à la marque dans les 3 longueurs. Après un incident où tu étais en tort : Tours (deux tours). Sinon un adversaire peut réclamer, et le jury tranche à l'arrivée d'après les traces. Bouée touchée : un tour. Pomper sans pavillon O : pavillon jaune possible.": "Port keeps clear of starboard, windward keeps clear of leeward, clear astern keeps clear, a tacking boat keeps clear, mark-room inside 3 lengths. After an incident where you were wrong: Turns (two turns). Otherwise an opponent may protest and the jury decides at the finish from the tracks. Mark touched: one turn. Pumping without flag O: possible yellow flag.",
    "Bôme": "Boom", "Carte (nord en haut)": "Map (north up)", "Championnat": "Championship", "Championnat terminé": "Championship over",
    "Chargement du plan d'eau…": "Loading the racing area…", "Chavirage": "Capsize", "Choquer": "Ease", "Classement en direct": "Live ranking",
    "Club": "Club", "Commandes et règles": "Controls and rules", "Comment ça avance": "How the boat goes", "Conditions réelles": "Real conditions",
    "Conditions réelles du moment sur le lieu (vent, vagues, houle, courant, marée), sans plafond. Disponible une fois le jeu en ligne.": "Current real conditions at the venue (wind, waves, swell, current, tide), uncapped. Available once the game is online.",
    "Contact avec": "Contact with", "Continuer": "Continue", "Continuer à naviguer": "Keep sailing", "Contre une flotte d'adversaires IA": "Against a fleet of AI opponents",
    "Contre-la-montre": "Time trial", "Courir la manche suivante": "Sail the next race", "Cumul": "Total", "Cunningham": "Cunningham",
    "Curseur en bas à gauche : la barre. Au-dessus : Virer, Tours (pénalité), Pomper, Proteste, messages.": "Slider bottom left: the helm. Above: Tack, Turns (penalty), Pump, Protest, hails.",
    "De l'eau !": "Room!", "Dernières courses": "Recent races", "Derrière": "Behind", "Derrière haut": "Behind, high", "Dessus (nord en haut)": "Above (north up)",
    "Direction": "Direction", "Données de calibrage à l'écran": "Calibration data on screen", "Du lieu": "Venue", "Débutant": "Beginner",
    "Départ retardé": "Start delayed", "Fausse panne": "By the lee", "Empanner": "Gybe", "Dérive": "Daggerboard", "Désolé, je fais mes tours": "Sorry, doing my turns", "Désolé, je fais mon 360°": "Sorry, doing my 360°", "Fais ton 360° (T).": "Do your 360° (T).", "Faire mon 360°": "Take my 360°", "360° de pénalité": "360° penalty", "CONTACT": "CONTACT", "Empannage": "Gybe", "Empannage !": "Gybe!", "Empannage involontaire !": "Accidental gybe!", "SURF": "SURF", "By the lee": "By the lee", "Roulis : borde un peu": "Rolling: sheet in a bit",
    "Entraînement : bouées": "Training: marks", "Entraînement : départs": "Training: starts", "Entraînement : virements": "Training: tacks",
    "Expert (penons et compas)": "Expert (telltales and compass)", "Fais tes deux tours (T).": "Do your two turns (T).", "Fermer": "Close",
    "Flèches : barre et écoute. Espace : virer / empanner. T : tours de pénalité. Q : pomper. X : proteste.": "Arrows: helm and sheet. Space: tack / gybe. T: penalty turns. Q: pump. X: protest.",
    "Force": "Strength", "Forme": "Energy", "Gilet": "Vest", "Gîte": "Heel", "Hale-bas": "Vang", "Heure": "Time", "Vagues": "Waves", "Mer FFT réaliste (conseillé)": "Realistic FFT sea (recommended)", "Classiques (plus léger)": "Classic (lighter)", "Qualité": "Quality", "Auto (conseillé)": "Auto (recommended)", "Basse (plus fluide)": "Low (smoother)", "Moyenne": "Medium", "Haute": "High", "Plus de réglages (série, parcours, procédure…)": "More settings (class, course, start sequence…)", "Hypothèses à valider": "Assumptions to check",
    "I (pas au-dessus en dernière minute)": "I (not over in the last minute)", "Imposé": "Set", "Incident avec": "Incident with", "Installer sur l'iPhone": "Install on iPhone",
    "Jamais": "Never", "Jury": "Jury", "Langue": "Language", "Le bateau est couché sur l'eau.": "The boat is on its side.",
    "Le fantôme rejoue ton meilleur temps.": "The ghost replays your best time.",
    "Le profil, les records, les fantômes et les championnats sont gardés sur cet appareil. Le compte en ligne arrivera avec le serveur multijoueur.": "Profile, records, ghosts and championships are kept on this device. The online account will come with the multiplayer server.",
    "Lieu": "Venue", "Lieu et conditions": "Venue and conditions", "Ligne à": "Line in", "Lofe ! Lofe !": "Up! Up!", "Léger courant": "Slight current",
    "Manche": "Race", "Manches": "Races", "Manuels (cunningham, bordure…)": "Manual (cunningham, outhaul…)", "Marin av./arr.": "Sailor fore/aft", "Marée": "Tide",
    "Menu principal": "Main menu", "Merci": "Thanks", "Mesures au coup de canon : distance à la ligne, vitesse, place sur la ligne.": "Measured at the gun: distance to line, speed, position on the line.",
    "Mon compte": "My account", "Multijoueur": "Multiplayer",
    "Météo réelle indisponible ici (elle marchera une fois le jeu en ligne) : vent du lieu à la place.": "Real weather unavailable here (it will work once the game is online): venue wind instead.",
    "Nation": "Nation", "Navigation libre": "Free sailing", "Net": "Net", "Niveau": "Level", "Niveaux et erreurs des IA : dans data/ia.js.": "AI levels and mistakes: in data/ia.js.",
    "Noir": "Black", "Nom": "Name", "Nouveau championnat": "New championship", "Nouveau record sur ce parcours !": "New record on this course!", "Nouvelle course": "New race", "Course suivante": "Next race", "Bascule parfaite !": "Perfect roll!", "Bascule à contretemps": "Mistimed roll", "Marche arrière : barre inversée": "Going backwards: helm reversed", "Régulation auto": "Auto trim", "Régulation auto activée": "Auto trim on", "Écoute en manuel": "Manual sheet",
    "Numéro de voile": "Sail number", "OCS : repasse la ligne": "OCS: go back over the line", "OCS de": "OCS by", "OK": "OK", "Options": "Options", "Parcours": "Course",
    "Parcours court, passages chronométrés": "Short course, timed roundings", "Partez !": "Go!", "Partir": "Start", "Pas de réclamation.": "No protest.",
    "Pas encore de record sur ce parcours.": "No record on this course yet.", "Passage": "Rounding", "Passages de bouées chronométrés dans le rayon de 25 m.": "Mark roundings timed within 25 m.",
    "Pause": "Pause", "Pavillon": "Flag", "Pavillon O": "Flag O", "Plusieurs manches, avec retrait": "Several races, with discards", "Poids": "Weight", "Points": "Points",
    "Polaire": "Polar", "Polaire de ta série à 12 nds.": "Polar of your rig at 8, 12, 20 kn.", "Polaires ILCA 4 et 7 dérivées de l'ILCA 6.": "ILCA 4 and 7 polars derived from the ILCA 6.",
    "Pomper": "Pump", "Procédure": "Sequence", "Procédure d'une minute en boucle": "One-minute sequence on a loop", "Profil": "Profile", "Protest !": "Protest!", "Proteste": "Protest",
    "Prévision": "Forecast", "Puiss.": "Power", "Pénalité effectuée": "Penalty done", "Rappel !": "Recall!",
    "Rappel et réglages de voile automatiques : tu gères la barre et l'écoute. Tant que les deux penons filent, le bateau avance à fond. Bordé à bloc, il avance quand même (un peu moins vite si la voile est trop bordée pour l'allure). Au-delà de 25-30 nds il faut choquer ou ça dessale.": "Hiking and sail controls are automatic: you handle helm and mainsheet. As long as both telltales stream, the boat goes full speed. Sheeted block-to-block it still goes (a bit slower if over-sheeted for the point of sail). Above 25-30 kn you must ease or you capsize.",
    "Rappel général": "General recall", "Recommencer": "Restart", "Record": "Record", "Record sur ce parcours": "Record on this course", "Redresser": "Right the boat",
    "Regard au vent": "Look to windward", "Regard sous le vent": "Look to leeward", "Replay": "Replay", "Reprendre": "Resume", "Retour": "Back",
    "Retrait : 1 manche à partir de 4 courues, 2 à partir de 8.": "Discards: 1 from 4 races sailed, 2 from 8.", "Règles": "Rules",
    "Réclamation notée : le jury tranchera à l'arrivée.": "Protest lodged: the jury will decide after the finish.", "Réel": "Real", "Régate": "Race", "Régatier": "Racer",
    "Réglages": "Settings", "Réglages : au top": "Trim: spot on", "Réglages de voile": "Sail controls", "Résultats": "Results", "Sans course, pour régler": "No race, to practise trim",
    "Selon le vent (10 nds)": "By wind strength (10 kn)", "Seul contre ton fantôme": "Alone against your ghost", "Son": "Sound", "Surface": "Water speed", "Série": "Rig",
    "Série préférée": "Preferred rig", "Temps": "Time", "Toi": "You", "Total": "Total", "Toujours": "Always", "Tourne l'iPhone en paysage": "Turn the iPhone to landscape",
    "Tours": "Turns", "Tours de pénalité": "Penalty turns", "Traces": "Tracks", "Trapèze": "Trapezoid", "Trapèze ILCA (1, 2, 3)": "ILCA trapezoid (1, 2, 3)", "Tribord !": "Starboard!",
    "Tu es classé": "You are scored", "Tu finis": "You finish", "Tu peux protester.": "You can protest.", "Type de journée": "Type of day", "U (triangle interdit)": "U (triangle forbidden)",
    "Une fois le jeu en ligne : Safari, bouton Partager, « Sur l'écran d'accueil ». Il s'ouvre alors en plein écran et marche hors ligne en solo.": "Once the game is online: Safari, Share button, “Add to Home Screen”. It then opens full screen and works offline in solo.",
    "V : voile. C : vue. M : carte. S : son. Échap : menu.": "V: sail. C: view. M: map. S: sound. Esc: menu.", "Vent": "Wind", "Vent imposé": "Set wind",
    "Vents, marées et courants des lieux : dans data/lieux.js, à corriger avec ton expérience.": "Venue winds, tides and currents: in data/lieux.js, to correct from your experience.",
    "Vibrations (téléphone)": "Vibration (phone)", "Vire ou empanne : le jeu mesure la vitesse perdue et les mètres perdus.": "Tack or gybe: the game measures speed and metres lost.",
    "Virement": "Tack", "Virer": "Tack", "Vitesse perdue et mètres perdus": "Speed and metres lost", "Voile": "Sail", "arr": "aft", "arrivée des autres": "others finishing",
    "au vent": "windward", "av": "fwd", "bateaux": "boats", "bâb": "port", "c'est lui qui devait s'écarter": "they had to keep clear", "clapot": "chop", "contre": "vs",
    "courant": "current", "courant jusqu'à": "current up to", "dans les 25 m": "within 25 m", "de la ligne": "from the line", "de vitesse": "of speed", "e": "th", "er": "st",
    "fantôme": "ghost", "flot": "flood", "houle": "swell", "jusant": "ebb", "manches courues": "races sailed", "marnage": "range", "meilleur": "best",
    "meilleur des 10 derniers": "best of last 10", "moyenne": "average", "nds": "kn", "nds du": "kn from", "pavillon O": "flag O", "perdus": "lost", "place": "position",
    "pleine mer à": "high water at", "relance": "back to speed in", "retrait": "discards", "règle": "rule", "sous le vent": "leeward", "toi": "you",
    "touche la bouée": "hits the mark", "tour(s)": "lap(s)", "tours à faire": "turns to do", "tri": "stbd", "tu devais t'écarter": "you had to keep clear", "tu finis": "you finish",
    "vagues": "waves", "vent": "wind", "viseur": "pin", "À": "At", "À bord": "On board", "Écart": "Gap", "Échoué ! Abats ou vire pour repartir": "Aground! Bear away or tack to get off",
    "Écoute": "Sheet", "🎥 : vues. 🗺 : carte. ⛵ : réglages de voile (si manuels dans les options). Glisser sur l'eau : tourner la caméra.": "🎥: views. 🗺: map. ⛵: sail controls (if manual in options). Drag on the water: rotate the camera.",
    "Classement final": "Final standings", "Classement et manche suivante": "Standings and next race", "Commandes": "Controls", "Mesures": "Measures",
    "Calme / transition": "Calm / transition", "Brise de mer": "Sea breeze", "Thermique": "Sea breeze", "Sud-ouest à ouest": "South-west to west", "Nord-ouest": "North-west", "Mistral": "Mistral"
  };
  // Messages du moteur (comité, jury, passages) : [motif, remplacement]
  const MOTIFS = [
    [/^Parcours remouillé au (\d+)°$/, "Course re-laid at $1°"], [/^Aperçu affalé : attention dans une minute$/, "Postponement down: warning in one minute"],
    [/^Signal d'attention$/, "Warning signal"], [/^Pavillon O : pompage autorisé$/, "Flag O: pumping allowed"], [/^Préparatoire : pavillon (.+)$/, "Preparatory: flag $1"],
    [/^Une minute$/, "One minute"], [/^Rappel général ! Nouveau départ sous pavillon (.+)$/, "General recall! New start under flag $1"],
    [/^Rappel individuel \(pavillon X\)$/, "Individual recall (flag X)"], [/^Hors temps limite \(DNF\)$/, "Outside time limit (DNF)"], [/^Retour fait : repars$/, "Returned: go!"],
    [/^Mauvais côté : la bouée (.+) se laisse à bâbord$/, "Wrong side: leave mark $1 to port"], [/^Mauvais côté : la bouée (.+) se laisse à tribord$/, "Wrong side: leave mark $1 to starboard"],
    [/^Arrivée avec un 360° non fait : disqualifié$/, "Finished with a 360° not taken: disqualified"],
    [/^Aperçu : pas assez de vent, départ retardé$/, "Postponed: not enough wind"], [/^Aperçu : le vent a tourné de (\d+)°, on remouille$/, "Postponed: wind shifted $1°, re-laying the course"],
    [/^Rappel individuel : repasse par une extrémité de la ligne$/, "Individual recall: return around an end of the line"], [/^Rappel individuel : repasse la ligne$/, "Individual recall: go back over the line"],
    [/^UFD : dans le triangle pendant la dernière minute sous pavillon U$/, "UFD: inside the triangle in the last minute under flag U"],
    [/^BFD : dans le triangle pendant la dernière minute sous pavillon noir$/, "BFD: inside the triangle in the last minute under black flag"],
    [/^(.+) arrive en tête$/, "$1 finishes first"], [/^Départ pris$/, "Started"], [/^Bouée (.+) passée$/, "Mark $1 rounded"], [/^Porte passée$/, "Gate passed"], [/^Arrivée !$/, "Finished!"],
    [/^Bateau comité touché : 360° de pénalité$/, "Committee boat touched: 360° penalty"], [/^Bouée (.+) touché : 360° de pénalité$/, "Mark $1 touched: 360° penalty"], [/^360° fait, encore (\d+)$/, "360° done, $1 to go"],
    [/^Un tour fait, encore (\d+)$/, "One turn done, $1 to go"], [/^Pénalité effectuée$/, "Penalty done"],
    [/^Ligne de départ$/, "Start line"], [/^Retour sous la ligne$/, "Return below the line"], [/^Bouée (.+) \(bâbord\)$/, "Mark $1 (to port)"], [/^Bouée (.+) \(tribord\)$/, "Mark $1 (to starboard)"],
    [/^Porte 4s \/ 4p$/, "Gate 4s / 4p"], [/^Arrivée$/, "Finish"], [/^Départ$/, "Start"], [/^Porte$/, "Gate"], [/^Bouée (.+)$/, "Mark $1"],
    [/^Aucun incident trouvé entre ces deux bateaux dans les traces : réclamation rejetée\.$/, "No incident between these boats in the tracks: protest dismissed."],
    [/^D'après les traces, c'est toi qui devais t'écarter \((.+)\)\.$/, "From the tracks, you were the one who had to keep clear ($1)."],
    [/^D'après les traces, c'est le réclamant qui devait s'écarter\.$/, "From the tracks, the protestor had to keep clear."],
    [/^Infraction à la (.+), mais le 360° a été fait : pas de sanction\.$/, "Breach of $1, but the 360° was taken: no penalty."],
    [/^Infraction à la (.+) : le jury impose un 360°\.$/, "Breach of $1: the jury imposes a 360°."],
    [/^Pavillon jaune \(règle 42, pompage\) : fais un 360°$/, "Yellow flag (rule 42, pumping): do a 360°"],
    [/^Deuxième pavillon jaune \(règle 42\) : disqualifié$/, "Second yellow flag (rule 42): disqualified"]
  ];
  const REGLES = [["règle 10 (bâbord / tribord)", "rule 10 (port / starboard)"], ["règle 11 (au vent / sous le vent)", "rule 11 (windward / leeward)"], ["règle 12 (route libre derrière)", "rule 12 (clear astern)"], ["règle 13 (en train de virer)", "rule 13 (while tacking)"], ["règle 18 (place à la marque)", "rule 18 (mark-room)"],
    ["10 (bâbord / tribord)", "10 (port / starboard)"], ["11 (au vent / sous le vent)", "11 (windward / leeward)"], ["12 (route libre derrière)", "12 (clear astern)"], ["13 (virement)", "13 (tacking)"], ["18 (place à la marque)", "18 (mark-room)"]];
  ILCA.langue = "fr";
  ILCA.setLangue = l => { ILCA.langue = l === "en" ? "en" : "fr"; };
  ILCA.t = s => (ILCA.langue === "en" && EN[s] != null) ? EN[s] : s;
  ILCA.tr = s => {
    if (ILCA.langue !== "en" || !s) return s;
    if (EN[s] != null) return EN[s];
    let o = s; for (const [a, b] of REGLES) o = o.split(a).join(b);
    for (const [re, rep] of MOTIFS) if (re.test(o)) return o.replace(re, rep);
    return o;
  };
})();
