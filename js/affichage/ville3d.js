/* AFFICHAGE : dessine le monde décrit par monde.js.
   Tous les objets identiques sont regroupés (InstancedMesh) : la carte
   graphique les dessine d'un seul coup, ce qui garde le jeu fluide. */

window.SZ = window.SZ || {};

SZ.Ville3D = class {
  static COLONNES = 3;           // pâtés visibles de chaque côté
  static DEVANT = 5;             // rangées visibles devant
  static DERRIERE = 1;

  constructor(scene, monde) {
    this.monde = monde;
    this.cle = '';
    this.devant = SZ.Ville3D.DEVANT;
    const V = SZ.Ville3D, C = SZ.COULEURS;
    const blocs = V.COLONNES * 2 * (V.DEVANT + V.DERRIERE + 1);

    const lisse = new THREE.MeshLambertMaterial({ vertexColors: true });
    const facettes = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    const groupe = (geo, matiere, max, ombre) => {
      const m = new THREE.InstancedMesh(geo, matiere, max);
      m.frustumCulled = false; m.castShadow = ombre; m.receiveShadow = true; m.count = 0;
      scene.add(m);
      return m;
    };

    this.route = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2),
      new THREE.MeshLambertMaterial({ color: C.route }));
    this.route.position.y = -0.3;
    scene.add(this.route);

    this.sols = groupe(new THREE.PlaneGeometry(SZ.Monde.CELLULE_X, SZ.Monde.CELLULE_Z).rotateX(-Math.PI / 2),
      new THREE.MeshLambertMaterial(), blocs, false);
    this.trottoirs = groupe(this._formeTrottoir(C.trottoir), lisse, blocs, false);
    this.pelouses = groupe(this._formeTrottoir(C.herbe), lisse, blocs, false);
    this.modeles = {};
    const modeles = SZ.creerModeles();
    for (const nom in modeles) {
      const m = modeles[nom], matiere = m.facettes ? facettes : lisse;
      this.modeles[nom] = {
        teinte: m.teinte && groupe(m.teinte, matiere, blocs * m.max, !!m.ombre),
        fixe: groupe(m.fixe, matiere, blocs * m.max, !!m.ombre),
      };
    }
    this.murs = []; this.details = [];
    for (const type of SZ.Monde.TYPES) {
      this.murs.push(groupe(this._formeMurs(type), lisse, blocs * 6, true));
      this.details.push(groupe(this._formeDetails(type), lisse, blocs * 6, false));
    }
    this.arbres = groupe(this._formeArbre(), facettes, blocs * 30, true);
    this.parcs = groupe(this._formeParc(), lisse, blocs * 6, false);
    this.lampadaires = groupe(this._formeLampadaire(), lisse, blocs * 6, false);
    this.carrosseries = groupe(this._formeCarrosserie(), lisse, blocs * 10, true);
    this.vitres = groupe(this._formeVitres(), lisse, blocs * 10, false);

    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion();
    this._p = new THREE.Vector3(); this._e = new THREE.Vector3();
    this._haut = new THREE.Vector3(0, 1, 0);
    this._c = new THREE.Color();
  }

  /* ---------- Modèles ---------- */

  _formeTrottoir(dessus) {
    const F = SZ.Formes, C = SZ.COULEURS, M = SZ.Monde, m = [];
    m.push({ geo: F.blocRond(M.BLOC_X, 0.16, M.BLOC_Z, 3), couleur: C.trottoir });
    if (dessus !== C.trottoir) m.push({ geo: F.blocRond(M.BLOC_X - 3, 0.05, M.BLOC_Z - 3, 2.5, 0.15), couleur: dessus });
    const trait = (l, p, x, z) => m.push({
      geo: new THREE.PlaneGeometry(l, p).rotateX(-Math.PI / 2).translate(x, 0.04, z), couleur: 0xF3F5FF,
    });
    const rueX = -M.CELLULE_X / 2, rueZ = -M.CELLULE_Z / 2;
    for (let z = -14; z <= 14; z += 7) trait(0.35, 3.2, rueX, z);             // rue vers l'avant
    for (let x = -13; x <= 13; x += 6.5) trait(3.2, 0.35, x, rueZ);           // rue de travers
    for (const s of [-1, 1]) {
      for (let x = -5.4; x <= 5.5; x += 1.8) trait(0.9, 2.4, rueX + x, s * 17.4);   // passages piétons
    }
    return F.fusion(m);
  }

  _formeMurs(t) {
    const F = SZ.Formes;
    return F.fusion([{ geo: F.blocRond(t.l, t.h - 0.6, t.p, 1), couleur: 0xFFFFFF }]);
  }

  // Fenêtres, porte, store et toit. La façade regarde vers +x.
  _formeDetails(t) {
    const F = SZ.Formes, C = SZ.COULEURS, m = [];
    const vitres = [0x5B8DEB, 0x7FB4FA, 0x4A78D8, 0xFFE59A];
    let n = 0;
    const panneau = (l, h, face, u, y, ecart, couleur) => {
      const large = face % 2 ? t.l : t.p;                // faces 0 et 2 : x ; 1 et 3 : z
      const loin = (face % 2 ? t.p : t.l) / 2 + ecart;
      if (Math.abs(u) > large / 2) return;
      m.push({ geo: new THREE.PlaneGeometry(l, h).translate(u, y, loin).rotateY(Math.PI / 2 * (1 - face)), couleur });
    };
    const etages = Math.floor((t.h - 1.2) / 3);
    for (let face = 0; face < 4; face++) {
      for (let e = 0; e < etages; e++) {
        if (e === 0 && face === 0) continue;             // rez-de-chaussée : boutique
        for (const u of [-3, 0, 3]) {
          const y = 2.1 + e * 3;
          panneau(1.75, 1.95, face, u, y, 0.05, C.blanc);
          panneau(1.35, 1.55, face, u, y, 0.1, vitres[(n * 7 + e * 3 + face) % (n % 5 === 0 ? 4 : 3)]);
          n++;
        }
      }
    }
    panneau(4.6, 1.9, 0, -1.6, 1.35, 0.06, C.bleuClair);
    panneau(1.6, 2.3, 0, 2.6, 1.25, 0.06, C.nuit);
    for (let i = 0; i < 8; i++) {                        // store rayé
      m.push({
        geo: new THREE.BoxGeometry(1.5, 0.14, 0.95).rotateZ(-0.32).translate(t.l / 2 + 0.65, 2.75, -3.33 + i * 0.95),
        couleur: i % 2 ? C.blanc : (t.h % 2 ? C.orange : C.bleu),
      });
    }
    m.push({ geo: F.blocRond(t.l + 0.5, 0.6, t.p + 0.5, 1.2, t.h - 0.6), couleur: C.creme });
    m.push({ geo: F.blocRond(t.l - 0.7, 0.04, t.p - 0.7, 0.8, t.h), couleur: t.h === 10 ? C.herbe : 0xC9D6F2 });
    m.push({ geo: F.boite(2, 0.8, 1.6, 2.4, t.h + 0.4, 2.2), couleur: C.blanc });
    m.push({ geo: F.cylindre(0.55, 0.55, 0.16, 2.4, t.h + 0.86, 2.2), couleur: 0x7C8BC0 });
    if (t.h > 15) {
      m.push({ geo: F.cylindre(0.07, 0.1, 4, -3, t.h + 2, -3, 6), couleur: C.nuit });
      m.push({ geo: F.boule(0.35, -3, t.h + 4.1, -3), couleur: C.orange });
    }
    return F.fusion(m);
  }

  _formeArbre() {
    const F = SZ.Formes, C = SZ.COULEURS;
    return F.fusion([
      { geo: F.cylindre(0.2, 0.32, 2.2, 0, 1.1, 0, 6), couleur: C.tronc },
      { geo: F.boule(1.6, 0, 3.4, 0), couleur: C.feuillage },
      { geo: F.boule(1.15, 0.5, 4.4, 0.2), couleur: 0x6CD97F },
    ]);
  }

  _formeParc() {
    const F = SZ.Formes, C = SZ.COULEURS;
    return F.fusion([
      { geo: F.blocRond(11.5, 0.12, 11.2, 2.5, 0.16), couleur: C.herbe },
      { geo: F.cylindre(1.6, 1.8, 0.5, 0, 0.45, 0, 14), couleur: C.creme },
      { geo: F.cylindre(1.35, 1.35, 0.06, 0, 0.72, 0, 14), couleur: C.bleuClair },
    ]);
  }

  _formeLampadaire() {
    const F = SZ.Formes, C = SZ.COULEURS;
    return F.fusion([
      { geo: F.cylindre(0.09, 0.14, 4.4, 0, 2.2, 0, 6), couleur: C.nuit },
      { geo: F.boite(1, 0.12, 0.12, 0.45, 4.4, 0), couleur: C.nuit },
      { geo: F.boule(0.34, 0.9, 4.2, 0, 0), couleur: 0xFFE88A },
    ]);
  }

  _formeCarrosserie() {
    const F = SZ.Formes;
    return F.fusion([
      { geo: F.blocRond(1.8, 0.7, 4, 0.6, 0.3), couleur: 0xFFFFFF },
      { geo: F.blocRond(1.5, 0.12, 1.9, 0.4, 1.45), couleur: 0xFFFFFF },
    ]);
  }

  _formeVitres() {
    const F = SZ.Formes, C = SZ.COULEURS, m = [{ geo: F.blocRond(1.52, 0.5, 2, 0.4, 0.98), couleur: 0x7FB4FA }];
    for (const x of [-0.8, 0.8]) for (const z of [-1.2, 1.2]) {
      m.push({ geo: new THREE.CylinderGeometry(0.36, 0.36, 0.28, 10).rotateZ(Math.PI / 2).translate(x, 0.36, z), couleur: C.nuit });
    }
    for (const x of [-0.55, 0.55]) {
      m.push({ geo: F.boite(0.36, 0.22, 0.06, x, 0.72, -2), couleur: 0xFFF3B8 });
      m.push({ geo: F.boite(0.36, 0.2, 0.06, x, 0.72, 2), couleur: C.orange });
    }
    return F.fusion(m);
  }

  /* ---------- Mise à jour ---------- */

  _poser(maille, x, z, angle, taille, couleur) {
    const n = maille.count++;
    this._m.compose(this._p.set(x, 0, -z), this._q.setFromAxisAngle(this._haut, angle), this._e.setScalar(taille));
    maille.setMatrixAt(n, this._m);
    if (couleur !== undefined) maille.setColorAt(n, this._c.set(couleur));
  }

  _poserObjet(o) {
    const M = this.modeles[o.modele];
    this._m.compose(this._p.set(o.x, o.y, -o.z), this._q.setFromAxisAngle(this._haut, o.angle), this._e.set(o.l, o.h, o.l));
    M.fixe.setMatrixAt(M.fixe.count++, this._m);
    if (M.teinte) {
      M.teinte.setMatrixAt(M.teinte.count, this._m);
      M.teinte.setColorAt(M.teinte.count++, this._c.set(o.modele === 'maison' ? SZ.COULEURS.murs[o.couleur] : SZ.COULEURS.voitures[o.couleur]));
    }
  }

  // Redessine les pâtés autour de l'avion, seulement quand il change de pâté
  suivre(x, z) {
    this.route.position.set(x, -0.3, -z);
    const i0 = Math.round(x / SZ.Monde.CELLULE_X), k0 = this.monde.rangee(z);
    const cle = i0 + ',' + k0 + ',' + this.devant;
    if (cle === this.cle) return;
    this.cle = cle;

    const V = SZ.Ville3D, C = SZ.COULEURS;
    const toutes = [this.sols, this.pelouses, this.trottoirs, this.arbres, this.parcs, this.lampadaires, this.carrosseries, this.vitres,
      ...this.murs, ...this.details];
    for (const nom in this.modeles) {
      const m = this.modeles[nom];
      toutes.push(m.fixe);
      if (m.teinte) toutes.push(m.teinte);
    }
    for (const m of toutes) m.count = 0;
    // Au-delà du brouillard, le sol prend la couleur du décor qui arrive
    const ici = this.monde.decorA(z + 60), sols = SZ.SOLS[this.monde.config.decors[ici.n].id];
    this.route.material.color.set(sols[0]);

    for (let k = k0 - V.DERRIERE; k <= k0 + this.devant; k++) {
      for (let i = i0 - V.COLONNES; i < i0 + V.COLONNES; i++) {
        const b = this.monde.bloc(i, k);
        const sol = SZ.SOLS[b.decor];
        this._poser(this.sols, b.x, b.z, 0, 1, sol[(b.teinte || 0) % sol.length]);
        if (b.decor === 'ville') this._poser(this.trottoirs, b.x, b.z, 0, 1);
        else if (b.decor === 'banlieue') this._poser(this.pelouses, b.x, b.z, 0, 1);
        for (const o of b.objets) this._poserObjet(o);
        for (const o of b.immeubles) {
          const angle = o.cote > 0 ? 0 : Math.PI;
          this._poser(this.murs[o.type], o.x, o.z, angle, 1, C.murs[o.couleur]);
          this._poser(this.details[o.type], o.x, o.z, angle, 1);
        }
        for (const o of b.parcs) this._poser(this.parcs, o.x, o.z, 0, 1);
        for (const o of b.arbres) this._poser(this.arbres, o.x, o.z, (o.x * 7 + o.z) % 6, o.taille);
        for (const o of b.lampadaires) this._poser(this.lampadaires, o.x, o.z, o.cote > 0 ? 0 : Math.PI, 1);
        for (const o of b.voitures) {
          const angle = o.sens > 0 ? Math.PI : 0;
          this._poser(this.carrosseries, o.x, o.z, angle, 1, C.voitures[o.couleur]);
          this._poser(this.vitres, o.x, o.z, angle, 1);
        }
      }
    }
    for (const m of toutes) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    this.monde.nettoyer(z);
  }
};
