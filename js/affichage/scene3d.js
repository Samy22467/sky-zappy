/* AFFICHAGE : la scène 3D (ciel, lumière, corde, caméra, poussière, étoiles).
   Elle lit l'état du jeu et le dessine, mais ne décide jamais des règles. */

window.SZ = window.SZ || {};

SZ.Scene3D = class {
  constructor(canvas, config, monde) {
    this.config = config;
    this.monde = monde;
    const C = SZ.COULEURS;

    this.rendu = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.rendu.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(C.horizon, 95, 238);
    this.camera = new THREE.PerspectiveCamera(config.camera.champ, 0.5, 0.5, 900);

    this._creerCiel();
    this.scene.add(new THREE.HemisphereLight(0xE8F3FF, 0xC9B9A0, 1.9));
    this.soleil = new THREE.DirectionalLight(0xFFF2D8, 2.3);
    this.soleil.shadow.mapSize.set(1024, 1024);
    const o = this.soleil.shadow.camera;
    o.left = -55; o.right = 55; o.top = 55; o.bottom = -55; o.near = 1; o.far = 220;
    this.soleil.shadow.normalBias = 0.35;
    this.scene.add(this.soleil, this.soleil.target);

    this.ville = new SZ.Ville3D(this.scene, monde);
    this._creerOmbreRonde();
    this._creerCorde();
    this._creerPointilles();
    this._creerPieces();
    this._creerParticules();

    this.camPos = new THREE.Vector3(); this.camVise = new THREE.Vector3();
    this.capCamera = 0; this.secousse = 0; this.leveeCamera = 0;
    this._v = new THREE.Vector3(); this._v2 = new THREE.Vector3();
    this.recommencer();
  }

  reglerQualite(niveau) {
    this.rendu.setPixelRatio(Math.min(window.devicePixelRatio || 1, niveau.resolution));
    this.rendu.shadowMap.enabled = niveau.ombres;
    this.soleil.castShadow = niveau.ombres;
    this.scene.fog.near = 95 * niveau.vue;
    this.scene.fog.far = 238 * niveau.vue;
    this.ville.devant = Math.ceil(SZ.Ville3D.DEVANT * niveau.vue);
  }

  redimensionner(l, h) {
    this.rendu.setSize(l, h, false);
    this.camera.aspect = l / h;
    this.camera.updateProjectionMatrix();
  }

  recommencer() {
    this.premiereImage = true;
    this.cordeLibre = false;
    this.capCamera = 0; this.leveeCamera = 0; this.secousse = 0;
    for (const p of this.particules) p.vie = 0;
    this.turbo = 0;
  }

  /* ---------- Fabrication ---------- */

  _creerCiel() {
    const C = SZ.COULEURS;
    const geo = new THREE.SphereGeometry(700, 24, 16);
    geo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3));
    this.dome = geo;
    this.cielActuel = '';
    this.bas = new THREE.Color(); this.haut = new THREE.Color(); this._c1 = new THREE.Color();
    this.ciel = new THREE.Group();
    const dome = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
    dome.renderOrder = -2;
    this.ciel.add(dome);

    const nuage = SZ.Formes.fusion([
      [16, 0, 0, 0], [12, 17, -3, 2], [11, -17, -3, 0], [9, 29, -6, 0], [8, -28, -6, 3], [11, 6, 8, -2],
    ].map(([r, x, y, z]) => ({ geo: SZ.Formes.boule(r, x, y, z, 2), couleur: 0xFFFFFF })));
    const nuages = new THREE.InstancedMesh(nuage, new THREE.MeshBasicMaterial({ color: 0xF7FBFF, fog: false }), 9);
    nuages.frustumCulled = false;
    const m = new THREE.Matrix4();
    [[-130, 150, 1], [60, 210, 0.8], [190, 120, 1.1], [-40, 290, 1.2], [-260, 200, 1.3], [300, 230, 1.2], [-15, 105, 0.5], [120, 320, 1], [-330, 110, 1]]
      .forEach(([x, y, t], i) => nuages.setMatrixAt(i, m.compose(new THREE.Vector3(x, y, -520), new THREE.Quaternion(), new THREE.Vector3(t, t * 0.62, t))));
    this.ciel.add(nuages);
    this.scene.add(this.ciel);
  }

  // Le ciel et le brouillard glissent d'un décor à l'autre
  _majCiel(z) {
    const { n, melange } = this.monde.decorA(z), D = this.config.decors;
    const cle = n + ':' + Math.round(melange * 60);
    if (cle === this.cielActuel) return;
    this.cielActuel = cle;
    const suite = D[Math.min(n + 1, D.length - 1)], c = this._c1;
    this.bas.set(D[n].horizon).lerp(c.set(suite.horizon), melange);
    this.haut.set(D[n].ciel).lerp(c.set(suite.ciel), melange);
    this.scene.fog.color.copy(this.bas);
    const p = this.dome.attributes.position, couleurs = this.dome.attributes.color;
    for (let i = 0; i < p.count; i++) {
      c.copy(this.bas).lerp(this.haut, SZ.borner((p.getY(i) / 700 - 0.03) * 1.7, 0, 1));
      couleurs.setXYZ(i, c.r, c.g, c.b);
    }
    couleurs.needsUpdate = true;
  }

  // Ombre toute simple sous l'avion : elle aide à juger la hauteur
  _creerOmbreRonde() {
    this.ombre = new THREE.Mesh(new THREE.CircleGeometry(1.25, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: SZ.COULEURS.nuit, transparent: true, opacity: 0.35, depthWrite: false }));
    this.scene.add(this.ombre);
  }

  _creerCorde() {
    this.poteaux = [new THREE.Vector3(-4, 3, -2.4), new THREE.Vector3(4, 3, -2.4)];
    const socle = new THREE.Mesh(SZ.formePoteaux(this.poteaux), new THREE.MeshLambertMaterial({ vertexColors: true }));
    socle.castShadow = true;
    this.scene.add(socle);

    const brin = new THREE.CylinderGeometry(1, 1, 1, 8);
    this.matiereCorde = new THREE.MeshLambertMaterial();
    this.brins = [0, 1].map(() => {
      const b = new THREE.Mesh(brin, this.matiereCorde);
      b.castShadow = true; this.scene.add(b);
      return b;
    });
    this.attache = new THREE.Vector3();
    this.elan = new THREE.Vector3();
    this.repos = new THREE.Vector3(0, 1.6, -1.2);
  }

  // Refait l'avion et la corde après un achat
  equiper(niveaux) {
    if (this.avion) { this.scene.remove(this.avion); this.avion.userData.liberer(); }
    this.avion = SZ.creerAvion3D(niveaux);
    this.scene.add(this.avion);
    const style = SZ.styleCorde(niveaux.corde);
    this.matiereCorde.color.copy(style.couleur);
    this.epaisseurCorde = style.epaisseur;
  }

  _creerPieces() {
    const F = SZ.Formes, C = SZ.COULEURS;
    const forme = F.fusion([
      { geo: new THREE.CylinderGeometry(0.85, 0.85, 0.2, 20).rotateX(Math.PI / 2), couleur: C.jaune },
      { geo: new THREE.TorusGeometry(0.85, 0.13, 6, 22), couleur: 0xFFA51F },
      { geo: F.plaque(F.ECLAIR, 0.3).scale(0.5, 0.5, 1), couleur: C.blanc },
    ]);
    this.maxPieces = 120;
    this.pieces = new THREE.InstancedMesh(forme, new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x7a5200, emissiveIntensity: 0.6 }), this.maxPieces);
    this.pieces.frustumCulled = false;
    this.scene.add(this.pieces);
    this.tourPieces = 0;

    const matiere = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x333333 });
    this.bonus = {};
    const formes = SZ.creerBonus();
    for (const type in formes) {
      const m = this.bonus[type] = new THREE.InstancedMesh(formes[type], matiere, 30);
      m.frustumCulled = false;
      this.scene.add(m);
    }
  }

  // Les pièces tournent ; celles déjà attrapées disparaissent
  _majPieces(jeu, p, dt) {
    this.tourPieces += dt * 3;
    const m = this._m3 || (this._m3 = new THREE.Matrix4()), M = SZ.Monde;
    const i0 = Math.round(p.x / M.CELLULE_X), k0 = this.monde.rangee(p.z);
    let n = 0;
    m.makeRotationY(this.tourPieces);
    for (let k = k0; k <= k0 + 4; k++) for (let i = i0 - 2; i <= i0 + 2; i++) {
      for (const o of this.monde.bloc(i, k).pieces) {
        if (n >= this.maxPieces || jeu.piecesPrises.has(o.cle)) continue;
        this.pieces.setMatrixAt(n++, m.setPosition(o.x, o.y, -o.z));
      }
    }
    this.pieces.count = n;
    this.pieces.instanceMatrix.needsUpdate = true;

    for (const type in this.bonus) this.bonus[type].count = 0;
    for (let k = k0; k <= k0 + 4; k++) for (let i = i0 - 2; i <= i0 + 2; i++) {
      for (const o of this.monde.bloc(i, k).bonus) {
        if (o.type !== 'orage' && jeu.piecesPrises.has(o.cle)) continue;
        const maille = this.bonus[o.type];
        if (o.type === 'eclair') m.makeRotationY(Math.sin(this.tourPieces * 0.6) * 0.7);
        else m.makeRotationZ(o.type === 'anneau' ? this.tourPieces * 0.2 : 0);
        maille.setMatrixAt(maille.count++, m.setPosition(o.x, o.y + Math.sin(this.tourPieces * 0.7 + o.z) * 0.4, -o.z));
      }
    }
    for (const type in this.bonus) this.bonus[type].instanceMatrix.needsUpdate = true;
  }
  _creerPointilles() {
    this.nbPoints = 26;
    this.pointilles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xFFFFFF, fog: false }), this.nbPoints);
    this.pointilles.frustumCulled = false;
    this.cible = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.5, 28),
      new THREE.MeshBasicMaterial({ color: SZ.COULEURS.jaune, fog: false, depthTest: false, transparent: true }));
    this.scene.add(this.pointilles, this.cible);
  }

  _creerParticules() {
    this.particules = [];
    const creer = (geo, matiere, max) => {
      const m = new THREE.InstancedMesh(geo, matiere, max);
      m.frustumCulled = false; this.scene.add(m);
      const reserve = { m, liste: [], suivant: 0 };
      for (let i = 0; i < max; i++) {
        const p = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, vie: 0, duree: 1, taille: 1, poids: 0, tour: 0 };
        reserve.liste.push(p); this.particules.push(p);
      }
      return reserve;
    };
    this.poussiere = creer(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ color: 0xFFF4E0, emissive: 0x8a8272, emissiveIntensity: 0.5 }), 90);
    // Écume bleue sur la mer, poussière claire ailleurs
    this.couleurPoussiere = new THREE.Color(0xFFFFFF); this.couleurEcume = new THREE.Color(0x9FDCFF);
    for (let i = 0; i < 90; i++) this.poussiere.m.setColorAt(i, this.couleurPoussiere);
    this.etoiles = creer(SZ.Formes.etoile(1), new THREE.MeshBasicMaterial({ color: SZ.COULEURS.jaune }), 40);
  }

  _lancerParticule(reserve, reglage) {
    Object.assign(reserve.liste[reserve.suivant], reglage, { vie: reglage.duree });
    reserve.suivant = (reserve.suivant + 1) % reserve.liste.length;
  }

  nuageDePoussiere(x, y, z, nombre, force, echelle = 1) {
    const mer = y < 0.5 && this.config.decors[this.monde.decorA(z).n].id === 'mer';
    for (let i = 0; i < nombre; i++) {
      this.poussiere.m.setColorAt(this.poussiere.suivant, mer ? this.couleurEcume : this.couleurPoussiere);
      this.poussiere.m.instanceColor.needsUpdate = true;
      const a = Math.random() * Math.PI * 2, v = (0.4 + Math.random()) * force;
      this._lancerParticule(this.poussiere, {
        x, y: y + 0.2, z, vx: Math.cos(a) * v, vy: Math.random() * force * 0.6, vz: Math.sin(a) * v,
        duree: (0.45 + Math.random() * 0.4) * Math.min(1, echelle * 1.2), taille: (0.3 + Math.random() * 0.45) * echelle, poids: 0, tour: 0,
      });
    }
  }

  pluieEtoiles(x, y, z, nombre) {
    for (let i = 0; i < nombre; i++) {
      const a = Math.random() * Math.PI * 2, v = 3 + Math.random() * 5;
      this._lancerParticule(this.etoiles, {
        x, y, z, vx: Math.cos(a) * v, vy: 3 + Math.random() * 6, vz: Math.sin(a) * v,
        duree: 0.7 + Math.random() * 0.5, taille: 0.3 + Math.random() * 0.3, poids: 13, tour: (Math.random() - 0.5) * 14,
      });
    }
  }

  // Réactions aux événements envoyés par la logique
  evenement(nom, d) {
    const a = this.avion.position;
    if (nom === 'lancer') {
      this.cordeLibre = true;
      this.elan.set(0, 8, -45 * d.puissance - 8);
      this.nuageDePoussiere(a.x, 0, -a.z, 14, 4);
      this.secousse = 0.25 * d.puissance;
    } else if (nom === 'rebond') {
      this.nuageDePoussiere(d.x, d.y, d.z, Math.min(16, 5 + d.force), Math.min(6, 1.5 + d.force * 0.3));
      this.secousse = Math.min(0.35, d.force * 0.025);
    } else if (nom === 'choc') {
      this.pluieEtoiles(d.x, d.y, d.z, Math.min(14, 5 + d.force));
      this.nuageDePoussiere(d.x, d.y, d.z, 6, 3);
      this.secousse = Math.min(0.5, d.force * 0.04);
    } else if (nom === 'piece') {
      this.pluieEtoiles(d.x, d.y, d.z, 3);
    } else if (nom === 'anneau') {
      this.pluieEtoiles(d.x, d.y, d.z, 14);
    } else if (nom === 'eclair') {
      this.turbo = 1;
      this.pluieEtoiles(d.x, d.y, d.z, 10);
    } else if (nom === 'orage') {
      this.secousse = 0.4;
    }
  }

  /* ---------- Une image ---------- */

  // position : l'avion lissé entre deux pas de physique (coordonnées de la logique)
  dessiner(jeu, position, dt) {
    const a = jeu.avion;
    this.avion.position.set(position.x, position.y, -position.z);
    this.avion.rotation.set(a.tangage, -a.cap, -a.roulis);

    this._majCorde(jeu, dt);
    this._majPointilles(jeu);
    this._majCamera(jeu, position, dt);
    this._majParticules(jeu, position, dt);
    this._majPieces(jeu, position, dt);
    if (this.avion.userData.helice) this.avion.userData.helice.rotation.z += dt * (jeu.moteurActif ? 38 : jeu.etat === 'vol' ? 6 : 1.5);
    this.ville.suivre(position.x, position.z);

    const sol = this.monde.hauteurSous(position.x, position.y, position.z);
    const altitude = Math.max(0, position.y - SZ.RAYON_AVION - sol);
    this.ombre.position.set(position.x, sol + 0.2, -position.z);
    this.ombre.scale.setScalar(1 + altitude * 0.03);
    this.ombre.material.opacity = 0.4 / (1 + altitude * 0.05);

    // Le soleil suit l'avion par petits bonds pour que les ombres ne tremblent pas
    const px = Math.round(position.x / 4) * 4, pz = Math.round((position.z + 22) / 4) * 4;
    this.soleil.target.position.set(px, 0, -pz);
    this.soleil.position.set(px + 38, 85, -pz + 42);
    this._majCiel(position.z);
    this.ciel.position.set(this.camera.position.x, 0, this.camera.position.z);

    this.rendu.render(this.scene, this.camera);
  }

  _majCorde(jeu, dt) {
    if (!this.cordeLibre) {
      // La corde est accrochée derrière l'avion
      this.attache.set(0, 0.15, this.avion.userData.queue).applyEuler(this.avion.rotation).add(this.avion.position);
    } else {
      // Après le départ, elle claque vers l'avant puis se calme
      const pas = Math.min(dt, 1 / 30);
      for (const axe of ['x', 'y', 'z']) {
        this.elan[axe] += ((this.repos[axe] - this.attache[axe]) * 260 - this.elan[axe] * 7) * pas;
        this.attache[axe] += this.elan[axe] * pas;
      }
    }
    const long = this.attache.distanceTo(this.poteaux[0]);
    const epais = Math.max(this.epaisseurCorde * 0.5, this.epaisseurCorde - (long - 5) * 0.012);   // plus tendue = plus fine
    this.brins.forEach((brin, i) => SZ.tendre(brin, this.poteaux[i], this.attache, epais));
  }
  _majPointilles(jeu) {
    const visible = jeu.etat === 'vise' && jeu.puissance >= this.config.lancement.puissanceMini;
    this.pointilles.visible = this.cible.visible = visible;
    if (!visible) return;
    const m = this._m || (this._m = new THREE.Matrix4());
    const { points, atterri } = jeu.trajectoire(this.nbPoints);
    this.cible.visible = atterri;
    points.forEach((p, i) => {
      const loin = Math.hypot(p.x - jeu.avion.x, p.y, p.z - jeu.avion.z);
      const t = 0.13 + loin * 0.006;
      this.pointilles.setMatrixAt(i, m.makeScale(t, t, t).setPosition(p.x, p.y, -p.z));
    });
    this.pointilles.instanceMatrix.needsUpdate = true;
    const fin = points[points.length - 1];
    this.cible.position.set(fin.x, fin.y, -fin.z);
    this.cible.quaternion.copy(this.camera.quaternion);   // la cible fait toujours face au joueur
  }

  _majCamera(jeu, p, dt) {
    const K = this.config.camera, a = jeu.avion;
    const lisser = (v) => 1 - Math.exp(-v * dt);
    const vitesse = Math.hypot(a.vx, a.vy, a.vz);

    // La caméra tourne avec l'avion, mais ne fait jamais demi-tour après un choc
    if (Math.abs(a.cap) < 1.4) this.capCamera += (SZ.borner(a.cap * 0.85, -0.7, 0.7) - this.capCamera) * lisser(3);
    const dx = Math.sin(this.capCamera), dz = Math.cos(this.capCamera);
    const vol = jeu.etat === 'vol' || jeu.etat === 'fini';
    const recul = K.distance + (vol ? vitesse * 0.06 : 4 - jeu.puissance * 1.5);

    const place = (levee) => ({
      x: p.x - dx * recul * (1 - levee * 0.45),
      y: p.y + K.hauteur + levee * 17,
      z: p.z - dz * recul * (1 - levee * 0.45),
    });
    // Si un immeuble cache l'avion, on regarde de plus haut
    let levee = 0;
    if (vol) while (levee < 1 && !this.monde.vueLibre(place(levee), p, 0.6)) levee += 0.125;
    this.leveeCamera += (levee - this.leveeCamera) * lisser(levee > this.leveeCamera ? 9 : 2);

    // À la fin, on vise plus bas : l'avion reste visible au-dessus du résultat
    const fini = jeu.etat === 'fini';
    const but = place(this.leveeCamera), avant = fini ? 1 : vol ? 9 : 14;
    const suivi = this.premiereImage ? 1 : lisser(K.douceur * (vol ? 1.6 : 1));
    this.camPos.lerp(this._v.set(but.x, but.y, -but.z), suivi);
    this.camVise.lerp(this._v.set(p.x + dx * avant, p.y + (fini ? -3.6 : vol ? 0.6 : -0.8 + jeu.puissance * 4.9), -(p.z + dz * avant)), this.premiereImage ? 1 : lisser(K.douceur * 1.8));
    this.premiereImage = false;

    this.camera.position.copy(this.camPos);
    if (this.secousse > 0.005) {
      this.camera.position.x += (Math.random() - 0.5) * this.secousse;
      this.camera.position.y += (Math.random() - 0.5) * this.secousse;
      this.secousse *= Math.exp(-7 * dt);
    }
    this.camera.lookAt(this.camVise);

    const champ = K.champ + (vol ? Math.min(12, vitesse * 0.4) : 0) + this.turbo * 14;
    this.turbo *= Math.exp(-1.6 * dt);
    if (Math.abs(champ - this.camera.fov) > 0.05) {
      this.camera.fov += (champ - this.camera.fov) * lisser(4);
      this.camera.updateProjectionMatrix();
    }
  }

  _majParticules(jeu, p, dt) {
    // Le moteur laisse de petits nuages derrière lui
    if (jeu.moteurActif && Math.random() < dt * 30) {
      const a = jeu.avion;
      this.nuageDePoussiere(p.x - Math.sin(a.cap) * 2.2, p.y - 0.3, p.z - Math.cos(a.cap) * 2.2, 1, 0.5, 0.32);
    }
    // Petite traînée de poussière quand l'avion glisse
    if (jeu.etat === 'vol' && jeu.avion.auSol && Math.random() < dt * 40) {
      this.nuageDePoussiere(p.x, p.y - SZ.RAYON_AVION, p.z, 1, 1.2);
    }
    const m = this._m2 || (this._m2 = new THREE.Matrix4()), q = this._q || (this._q = new THREE.Quaternion());
    const axe = this._axe || (this._axe = new THREE.Vector3(0, 0, 1));
    for (const { m: maille, liste } of [this.poussiere, this.etoiles]) {
      liste.forEach((o, i) => {
        let t = 0;
        if (o.vie > 0) {
          o.vie -= dt;
          o.vy -= o.poids * dt;
          o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt;
          if (!o.poids) { const f = Math.exp(-3 * dt); o.vx *= f; o.vy *= f; o.vz *= f; }
          const r = Math.max(0, o.vie / o.duree);
          t = o.taille * Math.min(1, r * 1.8) * (o.poids ? 1 : 1.5 - r * 0.5);
        }
        m.compose(this._v.set(o.x, o.y, -o.z), q.setFromAxisAngle(axe, o.tour * o.vie), this._v2.setScalar(t));
        maille.setMatrixAt(i, m);
      });
      maille.instanceMatrix.needsUpdate = true;
    }
  }
};
