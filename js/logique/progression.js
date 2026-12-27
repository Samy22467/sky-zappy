/* LOGIQUE : l'argent, le record et les améliorations (aucun affichage ici). */

window.SZ = window.SZ || {};

SZ.AMELIORATIONS = ['corde', 'ailes', 'moteur', 'carburant', 'forme'];

SZ.Progression = class {
  // stockage : { lire() -> objet ou null, ecrire(objet) }
  constructor(config, stockage) {
    this.config = config;
    this.stockage = stockage;
    // On vérifie tout ce qui vient de la sauvegarde, au cas où elle serait abîmée
    const s = stockage.lire() || {};
    const entier = (v, max) => (Number.isFinite(v) ? SZ.borner(Math.floor(v), 0, max) : 0);
    this.argent = entier(s.argent, 1e9);
    this.record = entier(s.record, 1e9);
    this.sonCoupe = s.sonCoupe === true;
    this.niveaux = {};
    for (const id of SZ.AMELIORATIONS) {
      this.niveaux[id] = entier(s.niveaux && s.niveaux[id], config.argent.niveauMax);
    }
  }

  sauver() {
    this.stockage.ecrire({ argent: this.argent, record: this.record, niveaux: this.niveaux, sonCoupe: this.sonCoupe });
  }

  /* ---------- Améliorations ---------- */

  prix(id) {
    return Math.round(this.config.ameliorations[id].prix * Math.pow(this.config.argent.hausseDesPrix, this.niveaux[id]));
  }

  // Réponse : 'ok', 'max', 'moteur' (il faut d'abord un moteur) ou 'cher'
  achatPossible(id) {
    if (this.niveaux[id] >= this.config.argent.niveauMax) return 'max';
    if (id === 'carburant' && this.niveaux.moteur === 0) return 'moteur';
    return this.argent >= this.prix(id) ? 'ok' : 'cher';
  }

  acheter(id) {
    if (this.achatPossible(id) !== 'ok') return false;
    this.argent -= this.prix(id);
    this.niveaux[id]++;
    this.sauver();
    return true;
  }

  // Valeur d'une amélioration : « sans » au niveau 0, puis de « niveau1 » à « niveau10 »
  valeur(id, champ, niveau) {
    const v = this.config.ameliorations[id][champ];
    if (niveau === 0) return v.sans;
    return v.niveau1 + (v.niveau10 - v.niveau1) * (niveau - 1) / (this.config.argent.niveauMax - 1);
  }

  // Les capacités de l'avion, données à la physique
  capacites() {
    const n = this.niveaux;
    return {
      vitesseLancement: this.valeur('corde', 'vitesse', n.corde),
      portance: this.valeur('ailes', 'portance', n.ailes),
      virage: this.valeur('ailes', 'virage', n.ailes),
      poussee: this.valeur('moteur', 'poussee', n.moteur),
      dureeMoteur: this.valeur('carburant', 'duree', n.carburant),
      frottement: this.valeur('forme', 'frottement', n.forme),
    };
  }

  /* ---------- Gains ---------- */

  // Compte l'argent d'un vol, l'ajoute et met le record à jour
  terminerVol(distance, pieces) {
    const A = this.config.argent, d = Math.floor(distance);
    const gainDistance = Math.floor(d / A.metresParPiece);
    const nouveauRecord = d > this.record;
    const bonus = nouveauRecord ? Math.round((gainDistance + pieces) * A.bonusRecord) : 0;
    const total = gainDistance + pieces + bonus;
    this.argent += total;
    if (nouveauRecord) this.record = d;
    this.sauver();
    return { distance: d, gainDistance, pieces, bonus, total, nouveauRecord, record: this.record };
  }
};
