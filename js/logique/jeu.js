/* LOGIQUE : les règles et la physique du jeu (aucun affichage ici).
   Ce fichier ne connaît ni Three.js ni la page web : c'est lui qu'il faudra
   traduire pour Unity ou Cocos Creator.

   États : 'pret' -> 'vise' -> 'vol' -> 'fini' -> 'pret'
   Le jeu prévient l'affichage par des événements : lancer, rebond, choc, piece, anneau, eclair, orage, decor, fin. */

window.SZ = window.SZ || {};

SZ.PAS = 1 / 120;            // la physique avance toujours par petits pas égaux
SZ.RAYON_AVION = 0.95;       // l'avion est traité comme une boule

SZ.Jeu = class {
  // capacites : la force de la corde, des ailes, du moteur... (voir progression.js)
  constructor(config, monde, capacites, prevenir) {
    this.config = config;
    this.capacites = capacites;
    this.monde = monde;
    this.prevenir = prevenir || (() => {});
    this.recommencer();
  }

  recommencer() {
    this.etat = 'pret';
    this.puissance = 0;      // 0 à 1
    this.visee = 0;          // angle en radians, positif = vers la droite
    this.commandeX = 0;      // doigt en vol, -1 à 1
    this.commandeY = 0;
    this.moteurDemande = false;   // vrai quand le doigt est posé en vol
    this.moteurActif = false;
    this.carburant = this.capacites.poussee > 0 ? this.capacites.dureeMoteur : 0;
    this.pieces = 0;
    this.piecesPrises = new Set();
    this.distance = 0;
    this.temps = 0;
    this.tempsArret = 0;
    this.decor = 0;
    this.repere = { x: 0, z: 0, temps: 0 };
    this.avion = {
      x: 0, y: SZ.RAYON_AVION, z: 0,
      vx: 0, vy: 0, vz: 0,
      cap: 0, tangage: 0, roulis: 0,   // orientation, en radians
      auSol: true,
    };
  }

  /* ---------- Lancement ---------- */

  // tirerX : -1 (doigt à gauche) à 1 (droite) ; tirerBas : 0 à 1
  viser(tirerX, tirerBas) {
    if (this.etat !== 'pret' && this.etat !== 'vise') return;
    const L = this.config.lancement;
    this.etat = 'vise';
    this.puissance = SZ.borner(tirerBas, 0, 1);
    const sens = L.viseeInversee ? 1 : -1;
    this.visee = SZ.borner(tirerX, -1, 1) * sens * SZ.radians(L.angleViseeMax);
    this._placerSurCorde();
  }

  annulerVisee() {
    if (this.etat === 'vise') this.recommencer();
  }

  relacher() {
    if (this.etat !== 'vise') return;
    if (this.puissance < this.config.lancement.puissanceMini) { this.recommencer(); return; }
    Object.assign(this.avion, this._vitesseDepart());
    this.avion.auSol = false;
    this.etat = 'vol';
    this.prevenir('lancer', { puissance: this.puissance });
  }

  _placerSurCorde() {
    const recul = this.puissance * this.config.lancement.recul, a = this.avion;
    a.x = -Math.sin(this.visee) * recul;
    a.z = -Math.cos(this.visee) * recul;
    a.y = SZ.RAYON_AVION;
    a.cap = this.visee;
    a.tangage = this.puissance * 0.5;
  }

  _vitesseDepart() {
    const L = this.config.lancement;
    const v = L.vitesseMin + (this.capacites.vitesseLancement - L.vitesseMin) * this.puissance;
    const m = SZ.radians(L.angleMontee);
    return {
      vx: Math.sin(this.visee) * Math.cos(m) * v,
      vy: Math.sin(m) * v,
      vz: Math.cos(this.visee) * Math.cos(m) * v,
    };
  }

  // Points de la ligne pointillée, jusqu'à la route ou au premier toit
  // (ou seulement le début si le vol est très long). atterri = vrai si on voit l'arrivée.
  trajectoire(nombre) {
    let atterri = false;
    const a = Object.assign({}, this.avion, this._vitesseDepart());
    const tous = [];
    for (let n = 0; n < 660; n++) {
      this._voler(a, SZ.PAS, 0, 0);
      tous.push({ x: a.x, y: a.y, z: a.z });
      if (n % 3 === 0 && a.vy < 0 && a.y - SZ.RAYON_AVION <= this.monde.hauteurSous(a.x, a.y, a.z)) { atterri = true; break; }
    }
    const points = [];
    for (let n = 1; n <= nombre; n++) points.push(tous[Math.round((n / nombre) * (tous.length - 1))]);
    return { points, atterri };
  }

  /* ---------- Vol ---------- */

  commander(x, y) {
    this.commandeX = SZ.borner(x, -1, 1);
    this.commandeY = SZ.borner(y, -1, 1);
  }

  // Avance le jeu d'un petit pas de temps
  avancer(dt) {
    if (this.etat !== 'vol') return;
    const a = this.avion;
    this.temps += dt;
    const etaitAuSol = a.auSol;
    a.auSol = false;
    this._pousser(a, dt, etaitAuSol);
    this._voler(a, dt, etaitAuSol ? 0 : this.commandeX, etaitAuSol ? 0 : this.commandeY);

    // Contact avec la route
    if (a.y < SZ.RAYON_AVION) { a.y = SZ.RAYON_AVION; this._toucherDessus(dt); }
    // Contact avec les immeubles et les voitures
    this.monde.pourChaqueBoite(a.x, a.x, a.z, a.z, (b) => this._toucherBoite(b, dt));

    this.monde.pourChaqueCone(a.x, a.z, (c) => this._toucherCone(c, dt));
    this._attraperPieces();
    this._attraperBonus(dt);
    this._orienter(dt);
    this.distance = Math.max(this.distance, a.z);
    const decor = this.monde.decorA(this.distance).n;
    if (decor > this.decor) { this.decor = decor; this.prevenir('decor', this.config.decors[decor]); }

    // Sécurité : un avion coincé quelque part termine aussi son vol
    let coince = false;
    if (Math.hypot(a.x - this.repere.x, a.z - this.repere.z) > 1.5) this.repere = { x: a.x, z: a.z, temps: this.temps };
    else coince = this.temps - this.repere.temps > 3 && a.vy < 2 && a.vy > -8;

    // Arrêt
    const vitesse = Math.hypot(a.vx, a.vz);
    this.tempsArret = a.auSol && vitesse < 0.3 ? this.tempsArret + dt : 0;
    if (this.tempsArret > 0.5 || coince || this.temps > 600) {
      this.etat = 'fini';
      this.moteurActif = false;
      this.prevenir('fin', { distance: this.distance, pieces: this.pieces });
    }
  }

  // Le moteur marche en l'air, tant que le doigt est posé et qu'il reste du carburant
  _pousser(a, dt, auSol) {
    this.moteurActif = this.moteurDemande && !auSol && this.carburant > 0 && this.capacites.poussee > 0;
    if (!this.moteurActif) return;
    this.carburant = Math.max(0, this.carburant - dt);
    const v = Math.hypot(a.vx, a.vy, a.vz);
    if (v < 0.5) return;
    const force = this.capacites.poussee * Math.max(0, 1 - v / this.config.vol.vitesseMoteurMax);
    const gain = (v + force * dt) / v;
    a.vx *= gain; a.vy *= gain; a.vz *= gain;
  }

  // Les ailes font tourner la direction du vol vers le haut ou le bas.
  // Elles ne créent pas de vitesse : monter ralentit, descendre accélère.
  _porter(a, dt, cy) {
    const V = this.config.vol, vh = Math.hypot(a.vx, a.vz), v = Math.hypot(vh, a.vy);
    if (!this.capacites.portance || v < 1 || vh < 0.5) return;
    const angle = Math.atan2(a.vy, vh);
    let voulu = SZ.radians(cy * V.angleCommande - V.planeNaturel * (1 - Math.abs(cy)));
    if (a.y > V.plafond) voulu = Math.min(voulu, SZ.radians(-V.planeNaturel));
    // Doigt au repos, l'avion garde son élan vers le haut et retombe naturellement
    if (angle > voulu && cy > -0.1 && a.y < V.plafond) return;
    const force = Math.min(V.forceAilesMax, this.capacites.portance * v * v);
    const besoin = (voulu - angle) * v * 3 + V.gravite * Math.cos(angle);
    const tour = (SZ.borner(besoin, -force, force) * dt) / v;
    const angle2 = angle + tour, vh2 = Math.cos(angle2) * v;
    a.vx *= vh2 / vh; a.vz *= vh2 / vh; a.vy = Math.sin(angle2) * v;
  }

  _attraperPieces() {
    const a = this.avion, P = this.config.pieces, M = SZ.Monde;
    const i = Math.round(a.x / M.CELLULE_X), k = this.monde.rangee(a.z);
    for (const p of this.monde.bloc(i, k).pieces) {
      const dx = p.x - a.x, dy = p.y - a.y, dz = p.z - a.z;
      if (dx * dx + dy * dy + dz * dz > P.rayon * P.rayon || this.piecesPrises.has(p.cle)) continue;
      this.piecesPrises.add(p.cle);
      this.pieces += P.valeur;
      this.prevenir('piece', p);
    }
  }

  // Air, gravité et commandes du joueur
  _voler(a, dt, cx, cy) {
    const V = this.config.vol;
    const vitesse = Math.hypot(a.vx, a.vy, a.vz);
    const frein = Math.max(0, 1 - this.capacites.frottement * vitesse * dt);
    a.vx *= frein; a.vy *= frein; a.vz *= frein;
    this._porter(a, dt, cy);
    a.vy += (cy * V.montee - V.gravite) * dt;
    const cap = Math.atan2(a.vx, a.vz), limite = SZ.radians(V.capMax);
    if (cx && !(cap * cx > 0 && Math.abs(cap) > limite)) {
      const t = SZ.radians(this.capacites.virage) * cx * dt, c = Math.cos(t), s = Math.sin(t);
      const vx = a.vx * c + a.vz * s;
      a.vz = a.vz * c - a.vx * s;
      a.vx = vx;
    }
    a.x += a.vx * dt; a.y += a.vy * dt; a.z += a.vz * dt;
  }

  // L'avion touche une surface par le dessus : il rebondit, puis il glisse
  _toucherDessus(dt) {
    const a = this.avion, S = this.config.sol;
    if (a.vy < -1.6) {
      const force = -a.vy;
      a.vy *= -S.rebond;
      a.vx *= S.vitesseGardee; a.vz *= S.vitesseGardee;
      this.prevenir('rebond', { force, x: a.x, y: a.y - SZ.RAYON_AVION, z: a.z });
    } else if (a.vy <= 0) {
      a.vy = 0;
      a.auSol = true;
      const v = Math.hypot(a.vx, a.vz);
      const garde = v > 0 ? Math.max(0, v - S.glisse * dt) / v : 0;
      a.vx *= garde; a.vz *= garde;
    }
  }

  // Traverser un anneau, toucher un éclair, passer dans un orage
  _attraperBonus(dt) {
    const a = this.avion, B = this.config.bonus;
    const i = Math.round(a.x / SZ.Monde.CELLULE_X), k = this.monde.rangee(a.z);
    for (const b of this.monde.bloc(i, k).bonus) {
      const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, pris = this.piecesPrises.has(b.cle);
      if (b.type === 'orage') {
        if (dx * dx + dy * dy + dz * dz > 42) continue;
        const f = Math.exp(-B.freinOrage * dt);
        a.vx *= f; a.vz *= f;
      } else if (pris) continue;
      else if (b.type === 'anneau') {
        if (Math.abs(dz) > 0.8 || dx * dx + dy * dy > 14) continue;
        this.pieces += B.piecesAnneau;
      } else {
        if (dx * dx + dy * dy + dz * dz > 12) continue;
        const v = Math.hypot(a.vx, a.vy, a.vz), g = Math.max(1, Math.min(v + B.vitesseEclair, B.vitesseEclairMax) / Math.max(v, 1));
        a.vx *= g; a.vy *= g; a.vz *= g;
      }
      if (!pris) { this.piecesPrises.add(b.cle); this.prevenir(b.type, b); }
    }
  }

  // Une montagne : on glisse et on rebondit sur sa pente
  _toucherCone(c, dt) {
    const a = this.avion, dx = a.x - c.x, dz = a.z - c.z, d = Math.hypot(dx, dz) || 0.001;
    const pente = Math.hypot(c.h, c.r);
    const ecart = ((d - c.r * (1 - a.y / c.h)) * c.h) / pente;
    if (a.y > c.h + 0.5 || ecart >= SZ.RAYON_AVION) return;
    const nx = (dx / d) * (c.h / pente), ny = c.r / pente, nz = (dz / d) * (c.h / pente), sortie = SZ.RAYON_AVION - ecart;
    a.x += nx * sortie; a.y += ny * sortie; a.z += nz * sortie;
    this._rebondir(nx, ny, nz, a.x - nx, a.y - ny, a.z - nz);
  }

  _toucherBoite(b, dt) {
    const a = this.avion, R = SZ.RAYON_AVION, S = this.config.sol;
    const px = SZ.borner(a.x, b.x - b.dx, b.x + b.dx);
    const bas = b.bas || 0, py = SZ.borner(a.y, bas, b.h);
    const pz = SZ.borner(a.z, b.z - b.dz, b.z + b.dz);
    let nx = a.x - px, ny = a.y - py, nz = a.z - pz;
    let d = Math.hypot(nx, ny, nz);
    if (d >= R) return;
    if (d < 1e-5) {
      // Le centre est dans la boîte : on sort par le côté le plus proche
      const cotes = [
        [b.dx - (a.x - b.x), 1, 0, 0], [b.dx + (a.x - b.x), -1, 0, 0],
        [b.dz - (a.z - b.z), 0, 0, 1], [b.dz + (a.z - b.z), 0, 0, -1],
        [b.h - a.y, 0, 1, 0],
        [bas ? a.y - bas : Infinity, 0, -1, 0],
      ].sort((u, v) => u[0] - v[0]);
      d = -cotes[0][0]; nx = cotes[0][1]; ny = cotes[0][2]; nz = cotes[0][3];
    } else { nx /= d; ny /= d; nz /= d; }
    a.x += nx * (R - d); a.y += ny * (R - d); a.z += nz * (R - d);

    if (ny > 0.75) { this._toucherDessus(dt); return; }
    this._rebondir(nx, ny, nz, px, py, pz);
  }

  // Rebond contre un mur ou une pente
  _rebondir(nx, ny, nz, px, py, pz) {
    const a = this.avion, S = this.config.sol;
    const vn = a.vx * nx + a.vy * ny + a.vz * nz;
    if (vn >= 0) return;
    a.vx -= (1 + S.rebondMur) * vn * nx;
    a.vy -= (1 + S.rebondMur) * vn * ny;
    a.vz -= (1 + S.rebondMur) * vn * nz;
    if (vn < -1) {
      a.vx *= S.vitesseGardeeMur; a.vy *= S.vitesseGardeeMur; a.vz *= S.vitesseGardeeMur;
      this.prevenir('choc', { force: -vn, x: px, y: py, z: pz });
    }
  }

  // Le nez suit doucement la direction du vol
  _orienter(dt) {
    const a = this.avion, vh = Math.hypot(a.vx, a.vz);
    const suivre = (de, vers, vitesse) => de + (vers - de) * (1 - Math.exp(-vitesse * dt));
    if (vh > 1.5) {
      let ecart = Math.atan2(a.vx, a.vz) - a.cap;
      ecart = Math.atan2(Math.sin(ecart), Math.cos(ecart));
      a.cap += ecart * (1 - Math.exp(-6 * dt));
    }
    a.tangage = suivre(a.tangage, a.auSol ? 0 : Math.atan2(a.vy, Math.max(vh, 4)) * 0.85, a.auSol ? 12 : 6);
    a.roulis = suivre(a.roulis, a.auSol ? 0 : this.commandeX * 0.6, 7);
  }
};

SZ.borner = (v, min, max) => Math.min(max, Math.max(min, v));
SZ.radians = (degres) => (degres * Math.PI) / 180;
