/* LOGIQUE : le plan du monde (aucun affichage ici).
   Axes : x = droite, y = haut, z = vers l'avant (la distance).
   Le monde est une grille de pâtés sans fin : ville, puis campagne, mer... Chaque pâté est
   fabriqué quand on s'en approche, puis oublié quand il est loin derrière.
   Le même pâté donne toujours le même dessin grâce à la « graine ». */

window.SZ = window.SZ || {};

SZ.Monde = class {
  // Tailles partagées avec l'affichage
  static CELLULE_X = 46;      // un pâté de maisons + une rue
  static CELLULE_Z = 50;
  static BLOC_X = 32;         // le trottoir et ses immeubles
  static BLOC_Z = 38;
  static TYPES = [            // l = largeur (x), p = profondeur (z), h = hauteur
    { l: 11,  p: 10.6, h: 7,  poids: 3 },
    { l: 11,  p: 10.6, h: 10, poids: 3 },
    { l: 10.5, p: 10,  h: 13, poids: 2.5 },
    { l: 10.5, p: 10,  h: 17, poids: 1.6 },
    { l: 9.5, p: 9.5,  h: 24, poids: 0.8 },
  ];
  static NB_COULEURS = 7;

  constructor(config) {
    this.config = config;
    this.reglages = config.ville;
    this.blocs = new Map();
  }

  // Petit générateur de hasard qui redonne toujours la même suite
  _hasard(i, k) {
    let a = (Math.imul(i, 73856093) ^ Math.imul(k, 19349663) ^ this.reglages.graine) >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  colonne(x) { return Math.floor(x / SZ.Monde.CELLULE_X); }
  rangee(z) { return Math.round(z / SZ.Monde.CELLULE_Z); }

  bloc(i, k) {
    const cle = i + ',' + k;
    let bloc = this.blocs.get(cle);
    if (!bloc) { bloc = this._fabriquer(i, k); this.blocs.set(cle, bloc); }
    return bloc;
  }

  _fabriquer(i, k) {
    const M = SZ.Monde, r = this._hasard(i, k);
    const cx = (i + 0.5) * M.CELLULE_X, cz = k * M.CELLULE_Z;
    const bloc = { i, k, x: cx, z: cz, immeubles: [], arbres: [], parcs: [], voitures: [], lampadaires: [], boites: [], pieces: [],
      objets: [], cones: [], bonus: [], decor: this._decorDuBloc(i, k, cz) };
    if (bloc.decor !== 'ville') {
      this['_' + bloc.decor](bloc, r);
      this._poserPieces(bloc, r);
      return bloc;
    }
    const total = M.TYPES.reduce((s, t) => s + t.poids, 0);

    for (const cote of [-1, 1]) {
      for (let rang = -1; rang <= 1; rang++) {
        const x = cx + cote * 8.2, z = cz + rang * 12.4;
        if (r() < this.reglages.chanceParc) {
          bloc.parcs.push({ x, z });
          for (let n = 0; n < 4; n++) {
            bloc.arbres.push({ x: x + (n % 2 ? 3 : -3) + r() - 0.5, z: z + (n < 2 ? 3 : -3) + r() - 0.5, taille: 0.9 + r() * 0.5 });
          }
          continue;
        }
        let tirage = r() * total, type = 0;
        while (type < M.TYPES.length - 1 && (tirage -= M.TYPES[type].poids) > 0) type++;
        const t = M.TYPES[type];
        bloc.immeubles.push({ x, z, type, cote, couleur: Math.floor(r() * M.NB_COULEURS) });
        bloc.boites.push({ x, z, dx: t.l / 2, dz: t.p / 2, h: t.h });
      }
      // Trottoir : arbres et lampadaires en alternance
      for (const dz of [-15.5, -3, 9.5]) {
        if (r() < 0.7) bloc.arbres.push({ x: cx + cote * 15, z: cz + dz, taille: 0.55 + r() * 0.25 });
      }
      for (const dz of [-9, 3.5, 16]) bloc.lampadaires.push({ x: cx + cote * 15.2, z: cz + dz, cote });
      // Voitures garées au bord de la rue (jamais près de la corde)
      for (const dz of [-14, -7, 0, 7, 14]) {
        const tirage = r(), couleur = Math.floor(r() * M.NB_COULEURS);
        const x = cx + cote * 17.4, z = cz + dz;
        if (tirage > this.reglages.chanceVoiture) continue;
        if (Math.abs(x) < 8 && Math.abs(z) < 22) continue;
        bloc.voitures.push({ x, z, couleur, sens: cote });
        bloc.boites.push({ x, z, dx: 0.95, dz: 2, h: 1.5 });
      }
    }
    this._poserPieces(bloc, r);
    return bloc;
  }

  /* ---------- Quel décor à quelle distance ? ---------- */

  // Numéro du décor, et mélange (0 à 1) avec le suivant pour la couleur du ciel
  decorA(z) {
    const D = this.config.decors, T = this.config.transition;
    let n = 0;
    while (n < D.length - 1 && z >= D[n + 1].debut) n++;
    const melange = n < D.length - 1 ? SZ.borner((z - D[n + 1].debut + T) / T, 0, 1) : 0;
    return { n, melange };
  }

  // Près d'une limite, les pâtés des deux décors se mélangent au hasard
  _decorDuBloc(i, k, z) {
    const h = this._hasard(i + 5000, k)();
    return this.config.decors[this.decorA(z + (h - 0.5) * this.config.transition).n].id;
  }

  /* ---------- Le contenu de chaque décor ---------- */

  _objet(bloc, modele, dx, dz, options) {
    const o = Object.assign({ modele, x: bloc.x + dx, y: 0, z: bloc.z + dz, angle: 0, l: 1, h: 1 }, options);
    bloc.objets.push(o);
    return o;
  }

  _boite(bloc, o, dx, dz, h, bas) {
    bloc.boites.push({ x: o.x, z: o.z, dx, dz, h, bas: bas || 0 });
  }

  _banlieue(bloc, r) {
    for (const cote of [-1, 1]) {
      for (const dz of [-9.5, 9.5]) {
        const angle = cote > 0 ? 0 : Math.PI;
        if (r() < 0.86) {
          const m = this._objet(bloc, 'maison', cote * 7.5, dz, { angle, couleur: Math.floor(r() * 7) });
          this._boite(bloc, m, 3.6, 4.2, 5.4);
        }
        if (r() < 0.35) this._objet(bloc, 'piscine', cote * 2, dz + (r() - 0.5) * 6, {});
        for (let n = 0; n < 2; n++) bloc.arbres.push({ x: bloc.x + cote * (12.5 + r() * 2), z: bloc.z + dz + (n ? 6 : -6) + r(), taille: 0.6 + r() * 0.4 });
      }
      bloc.lampadaires.push({ x: bloc.x + cote * 15.2, z: bloc.z, cote });
      if (r() < 0.6) {
        const v = { x: bloc.x + cote * 17.4, z: bloc.z + (r() - 0.5) * 24, couleur: Math.floor(r() * 7), sens: cote };
        bloc.voitures.push(v);
        this._boite(bloc, v, 0.95, 2, 1.5);
      }
    }
  }

  _campagne(bloc, r) {
    const ble = r() < 0.45;
    bloc.teinte = Math.floor(r() * 3);
    if (r() < 0.6) this._objet(bloc, ble ? 'ble' : 'champ', 0, 0, {});
    else for (let n = 0; n < 6; n++) bloc.arbres.push({ x: bloc.x + (r() - 0.5) * 30, z: bloc.z + (r() - 0.5) * 36, taille: 0.8 + r() * 0.7 });
    for (let n = 0; n < 3; n++) if (r() < 0.5) {
      const b = this._objet(bloc, 'foin', (r() - 0.5) * 30, (r() - 0.5) * 36, { angle: r() * 6 });
      this._boite(bloc, b, 1.2, 1.2, 2.2);
    }
    const tirage = r();
    if (tirage < 0.22) this._boite(bloc, this._objet(bloc, 'grange', (r() < 0.5 ? -1 : 1) * 10, 4, { angle: r() < 0.5 ? 0 : Math.PI }), 4, 5, 7);
    else if (tirage < 0.38) this._boite(bloc, this._objet(bloc, 'moulin', (r() - 0.5) * 20, (r() - 0.5) * 20, {}), 2, 2, 10.5);
    for (const cote of [-1, 1]) if (r() < 0.6) this._objet(bloc, 'haie', cote * 19, 0, {});
  }

  _montagnes(bloc, r) {
    bloc.teinte = Math.floor(r() * 3);
    const cone = (dx, dz, rayon, h) => {
      const o = this._objet(bloc, 'montagne', dx, dz, { angle: r() * 6, l: rayon, h });
      bloc.cones.push({ x: o.x, z: o.z, r: rayon, h });
    };
    // Les vallées, tous les 46 mètres, restent toujours libres
    if (r() < 0.8) cone((r() - 0.5) * 6, (r() - 0.5) * 8, 11 + r() * 5, 20 + r() * 26);
    else cone((r() - 0.5) * 20, (r() - 0.5) * 20, 6 + r() * 3, 8 + r() * 7);
    for (let n = 0; n < 7; n++) this._objet(bloc, 'sapin', (r() < 0.5 ? -1 : 1) * (14 + r() * 5), (r() - 0.5) * 44, { l: 0.7 + r() * 0.6, h: 0.8 + r() * 0.7 });
    for (let n = 0; n < 2; n++) this._objet(bloc, 'rocher', (r() < 0.5 ? -1 : 1) * (17 + r() * 3), (r() - 0.5) * 44, { angle: r() * 6, l: 0.7 + r(), h: 0.7 + r() });
  }

  _mer(bloc, r) {
    const tirage = r();
    if (tirage < 0.34) {
      this._boite(bloc, this._objet(bloc, 'voilier', (r() - 0.5) * 24, (r() - 0.5) * 30, { angle: (r() - 0.5) * 0.8, couleur: Math.floor(r() * 7) }), 1.2, 2.4, 1.6);
    } else if (tirage < 0.62) {
      this._objet(bloc, 'ilot', (r() - 0.5) * 18, (r() - 0.5) * 24, { angle: r() * 6, l: 0.8 + r() * 0.6, h: 0.9 + r() * 0.3 });
    } else if (tirage < 0.72) {
      this._boite(bloc, this._objet(bloc, 'phare', (r() - 0.5) * 20, (r() - 0.5) * 20, {}), 1.7, 1.7, 14);
    }
    for (let n = 0; n < 4; n++) this._objet(bloc, 'vague', (r() - 0.5) * 42, (r() - 0.5) * 46, { l: 0.7 + r() * 0.8 });
  }

  _iles(bloc, r) {
    for (let n = 0; n < 4; n++) this._objet(bloc, 'nuage', (r() - 0.5) * 40, (r() - 0.5) * 44, { y: -1.6, angle: r() * 6, l: 0.8 + r() * 0.9, h: 0.6 + r() * 0.5 });
    if (r() < 0.6) {
      const t = 0.75 + r() * 0.6, y = 9 + r() * 20;
      const o = this._objet(bloc, 'ile', (r() - 0.5) * 18, (r() - 0.5) * 24, { y, angle: r() * 6, l: t, h: t });
      this._boite(bloc, o, 5.4 * t, 5.4 * t, y, y - 4 * t);
    }
    if (r() < 0.1) this._objet(bloc, 'arc', 0, 0, { angle: (r() - 0.5) * 0.6 });
  }

  /* ---------- Pièces et bonus ---------- */

  // Un anneau, un éclair ou un nuage d'orage quand il n'y a pas de pièces
  _poserBonus(bloc, r, tirage, hauteur, decale) {
    const B = this.config.bonus;
    let type = '';
    if ((tirage -= B.chanceAnneau) < 0) type = 'anneau';
    else if ((tirage -= B.chanceEclair) < 0) type = 'eclair';
    else if ((tirage -= B.chanceOrage) < 0 && bloc.k > 3) type = 'orage';
    if (!type) return;
    bloc.bonus.push({
      cle: bloc.i + ',' + bloc.k + 'b', type,
      x: bloc.i * SZ.Monde.CELLULE_X + (decale - 0.5) * 12,
      y: 9 + hauteur * Math.min(36, 6 + bloc.k * 4),
      z: bloc.z + (r() - 0.5) * 20,
    });
  }

  // Un groupe de 6 pièces en arc au-dessus de la rue à gauche du pâté
  _poserPieces(bloc, r) {
    const chance = r(), depart = r(), hauteur = r(), decale = r();
    let y, x = bloc.i * SZ.Monde.CELLULE_X;
    if (bloc.k < 1 || bloc.i < -20 || bloc.i > 20) return;
    if (bloc.i === 0 && bloc.k === 1) y = 5;             // le premier groupe est facile à attraper
    else {
      if (chance > this.config.pieces.chanceGroupe) {
        this._poserBonus(bloc, r, chance - this.config.pieces.chanceGroupe, hauteur, decale);
        return;
      }
      y = 5 + hauteur * Math.min(38, 8 + bloc.k * 4);    // plus on va loin, plus elles montent
      x += (decale - 0.5) * 8;
    }
    const z = bloc.z - 14 + depart * 8;
    for (let n = 0; n < 6; n++) {
      bloc.pieces.push({ cle: bloc.i + ',' + bloc.k + ',' + n, x, y: y + Math.sin((n / 5) * Math.PI) * 2.2, z: z + n * 3.6 });
    }
  }

  // Appelle « action » pour chaque obstacle proche d'un rectangle au sol
  pourChaqueBoite(x1, x2, z1, z2, action) {
    const M = SZ.Monde;
    const i1 = this.colonne(Math.min(x1, x2) - 2), i2 = this.colonne(Math.max(x1, x2) + 2);
    const k1 = this.rangee(Math.min(z1, z2) - 2), k2 = this.rangee(Math.max(z1, z2) + 2);
    for (let i = i1; i <= i2; i++) {
      for (let k = k1; k <= k2; k++) {
        for (const b of this.bloc(i, k).boites) action(b);
      }
    }
  }

  pourChaqueCone(x, z, action) {
    for (const c of this.bloc(this.colonne(x), this.rangee(z)).cones) action(c);
  }

  // Hauteur de la surface juste sous un point (route, toit, voiture, montagne)
  hauteurSous(x, y, z) {
    let h = 0;
    this.pourChaqueBoite(x, x, z, z, (b) => {
      if (Math.abs(x - b.x) < b.dx && Math.abs(z - b.z) < b.dz && b.h <= y + 0.3 && b.h > h) h = b.h;
    });
    this.pourChaqueCone(x, z, (c) => { h = Math.max(h, c.h * (1 - Math.hypot(x - c.x, z - c.z) / c.r)); });
    return h;
  }

  // Vrai si aucun immeuble ne cache la ligne entre deux points
  vueLibre(a, b, marge) {
    let libre = true;
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    this.pourChaqueBoite(a.x, b.x, a.z, b.z, (o) => {
      if (!libre || o.h < 3) return;
      let t0 = 0, t1 = 1;
      const tranche = (p, d, min, max) => {
        if (Math.abs(d) < 1e-6) { if (p < min || p > max) t1 = -1; return; }
        const u = (min - p) / d, v = (max - p) / d;
        t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));
      };
      tranche(a.x, dx, o.x - o.dx - marge, o.x + o.dx + marge);
      tranche(a.y, dy, (o.bas || 0) - 1, o.h + marge);
      tranche(a.z, dz, o.z - o.dz - marge, o.z + o.dz + marge);
      if (t0 < t1) libre = false;
    });
    for (let n = 1; n < 10 && libre; n++) {
      const t = n / 10, x = a.x + dx * t, y = a.y + dy * t, z = a.z + dz * t;
      this.pourChaqueCone(x, z, (c) => {
        if (y < c.h * (1 - Math.hypot(x - c.x, z - c.z) / c.r) + marge) libre = false;
      });
    }
    return libre;
  }

  // Oublie les pâtés de maisons trop loin derrière
  nettoyer(z) {
    const limite = this.rangee(z) - 3;
    for (const [cle, bloc] of this.blocs) if (bloc.k < limite) this.blocs.delete(cle);
  }
};
