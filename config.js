/* =====================================================================
   SKY ZAPPY : TOUS LES RÉGLAGES DU JEU
   Change un nombre, enregistre le fichier, puis recharge la page.
   Unités : mètres, secondes, degrés.
   ===================================================================== */

const CONFIG = {

  /* --- La corde et le lancement --- */
  lancement: {
    vitesseMin: 9,          // vitesse de départ si on tire à peine
                            // (à fond : voir « corde » dans les améliorations)
    angleMontee: 46,        // inclinaison du départ (0 = à plat, 90 = tout droit en haut)
    angleViseeMax: 28,      // jusqu'où on peut viser à gauche ou à droite
    recul: 6,               // de combien de mètres l'avion recule quand on tire à fond
    puissanceMini: 0.08,    // en dessous, relâcher annule le tir
    viseeInversee: false,   // false = lance-pierre (tirer à gauche envoie à droite)
                            // true  = tirer à gauche envoie à gauche
  },

  /* --- Le vol --- */
  vol: {
    gravite: 9,             // plus c'est grand, plus l'avion retombe vite
    montee: 1.3,            // petite force pour monter ou descendre, même sans ailes
    planeNaturel: 5,        // avec des ailes, l'avion descend de cet angle quand on ne touche à rien
    angleCommande: 32,      // angle de montée ou de descente demandé par le doigt
    forceAilesMax: 28,      // limite de la force des ailes
    capMax: 42,             // l'avion ne peut pas tourner plus que cet angle (il doit avancer !)
    plafond: 75,            // altitude à partir de laquelle l'avion est doucement ramené
    vitesseMoteurMax: 65,   // le moteur ne pousse plus au-dessus de cette vitesse
  },

  /* --- L'argent --- */
  argent: {
    metresParPiece: 10,     // 1 pièce tous les 10 mètres
    bonusRecord: 0.5,       // 0.5 = 50 % de plus si le record est battu
    hausseDesPrix: 1.6,     // chaque niveau coûte 1,6 fois plus cher que le précédent
    niveauMax: 10,
  },

  /* --- Les améliorations ---
     prix     : prix du premier niveau
     sans     : valeur sans amélioration (niveau 0)
     niveau1  : valeur au niveau 1, niveau10 : valeur au niveau 10
     (les niveaux entre les deux sont calculés tout seuls) */
  ameliorations: {
    corde: {
      prix: 10,
      vitesse:    { sans: 25, niveau1: 27, niveau10: 50 },              // vitesse de départ à fond
    },
    ailes: {
      prix: 14,
      portance:   { sans: 0, niveau1: 0.012, niveau10: 0.03 },          // force qui porte l'avion
      virage:     { sans: 9, niveau1: 16, niveau10: 55 },               // degrés par seconde
    },
    moteur: {
      prix: 30,
      poussee:    { sans: 0, niveau1: 5, niveau10: 24 },                // force qui pousse vers l'avant
    },
    carburant: {
      prix: 20,
      duree:      { sans: 2, niveau1: 3, niveau10: 24 },                // secondes de moteur
    },
    forme: {
      prix: 12,
      frottement: { sans: 0.0022, niveau1: 0.00205, niveau10: 0.0012 }, // l'air freine l'avion
    },
  },

  /* --- Les pièces à attraper --- */
  pieces: {
    valeur: 1,              // argent gagné par pièce attrapée
    chanceGroupe: 0.5,      // chance d'avoir un groupe de pièces dans chaque rue
    rayon: 3,               // distance à laquelle l'avion attrape une pièce
  },

  /* --- L'atterrissage et les chocs --- */
  sol: {
    rebond: 0.42,           // 0 = ne rebondit pas, 1 = rebondit autant qu'il est tombé
    vitesseGardee: 0.78,    // part de la vitesse gardée à chaque rebond
    glisse: 8,              // freinage quand l'avion glisse (plus grand = s'arrête plus tôt)
    rebondMur: 0.5,         // force du rebond contre un immeuble
    vitesseGardeeMur: 0.7,  // part de la vitesse gardée après un choc
  },

  /* --- Les bonus en l'air --- */
  bonus: {
    chanceAnneau: 0.18,     // chance d'avoir un anneau dans chaque rue
    chanceEclair: 0.12,     // chance d'avoir un éclair qui accélère
    chanceOrage: 0.12,      // chance d'avoir un nuage d'orage qui ralentit
    piecesAnneau: 3,        // pièces gagnées en traversant un anneau
    vitesseEclair: 9,       // vitesse ajoutée par un éclair
    vitesseEclairMax: 70,   // un éclair ne fait jamais dépasser cette vitesse
    freinOrage: 0.9,        // freinage dans l'orage (plus grand = freine plus)
  },

  /* --- Les décors ---
     debut : distance où le décor commence, en mètres
     horizon et ciel : couleurs du ciel, en bas et en haut */
  transition: 130,          // longueur du mélange entre deux décors
  decors: [
    { id: 'ville',     nom: 'City',               debut: 0,    horizon: 0xD3EBFF, ciel: 0x3F8BFF },
    { id: 'banlieue',  nom: 'Suburbs',            debut: 300,  horizon: 0xE2F3FF, ciel: 0x52A4FF },
    { id: 'campagne',  nom: 'Countryside',            debut: 650,  horizon: 0xFFF2CF, ciel: 0x5FB4FF },
    { id: 'montagnes', nom: 'Mountains',           debut: 1150, horizon: 0xDCE4FA, ciel: 0x4A74D8 },
    { id: 'mer',       nom: 'Sea',                 debut: 1700, horizon: 0xCDF6FF, ciel: 0x1E90FF },
    { id: 'iles',      nom: 'Cloud Islands', debut: 2300, horizon: 0xFFE0EA, ciel: 0x7C7BFF },
  ],

  /* --- Le son --- */
  son: {
    volume: 0.5,            // de 0 (muet) à 1 (fort)
  },

  /* --- La ville --- */
  ville: {
    graine: 2024,           // change ce nombre pour obtenir une autre ville
    chanceParc: 0.14,       // chance d'avoir un petit parc à la place d'un immeuble
    chanceVoiture: 0.45,    // chance d'avoir une voiture garée à chaque place
  },

  /* --- La caméra --- */
  camera: {
    distance: 10.5,         // distance derrière l'avion
    hauteur: 4.2,           // hauteur au-dessus de l'avion
    douceur: 5,             // plus petit = caméra plus molle
    champ: 62,              // largeur de vue
  },

  /* --- Le doigt --- */
  doigt: {
    glissePuissance: 0.30,  // part de la hauteur d'écran à glisser pour tirer à fond
    glisseVisee: 0.38,      // part de la largeur d'écran à glisser pour viser à fond
    glisseVol: 0.22,        // part de la largeur d'écran pour tourner à fond en vol
  },

  /* --- La qualité d'image (elle baisse toute seule si le jeu ralentit) --- */
  qualite: {      // vue : distance visible (1 = normale)
    imagesParSecondeMini: 45,  // en dessous, on passe au niveau suivant
    niveaux: [
      { resolution: 2,    ombres: true,  vue: 1 },   // belle
      { resolution: 1.5,  ombres: true,  vue: 1 },   // normale
      { resolution: 1.25, ombres: false, vue: 0.85 },   // légère
      { resolution: 0.9,  ombres: false, vue: 0.65 },   // très légère
    ],
  },
};
