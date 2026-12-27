/* AFFICHAGE : l'avion qui tourne sur son plateau, dans le garage. */

window.SZ = window.SZ || {};

SZ.Garage3D = class {
  constructor(rendu) {
    const F = SZ.Formes, C = SZ.COULEURS;
    this.rendu = rendu;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(C.bleu);
    this.scene.add(new THREE.HemisphereLight(0xFFFFFF, 0xB9C8FF, 2.2));
    const lampe = new THREE.DirectionalLight(0xFFF2D8, 2.2);
    lampe.position.set(5, 9, 7);
    this.scene.add(lampe);
    this.camera = new THREE.PerspectiveCamera(38, 0.5, 0.5, 100);

    this.plateau = new THREE.Group();
    this.plateau.add(new THREE.Mesh(F.fusion([
      { geo: F.cylindre(4.6, 4.8, 0.4, 0, -0.2, 0, 48), couleur: C.nuit },
      { geo: F.cylindre(4.3, 4.3, 0.06, 0, 0.02, 0, 48), couleur: C.jaune },
      { geo: F.cylindre(4.05, 4.05, 0.08, 0, 0.04, 0, 48), couleur: 0x4C79FA },
    ]), new THREE.MeshLambertMaterial({ vertexColors: true })));
    const ombre = new THREE.Mesh(new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2).scale(1.1, 1, 2),
      new THREE.MeshBasicMaterial({ color: C.nuit, transparent: true, opacity: 0.3 }));
    ombre.position.y = 0.1;
    this.plateau.add(ombre);

    // Le lance-pierre n'apparaît que lorsqu'on regarde la corde
    this.corde = new THREE.Group();
    this.poteaux = [new THREE.Vector3(-2.6, 3.2, 0.2), new THREE.Vector3(2.6, 3.2, 0.2)];
    this.corde.add(new THREE.Mesh(SZ.formePoteaux(this.poteaux), new THREE.MeshLambertMaterial({ vertexColors: true })));
    this.matiereCorde = new THREE.MeshLambertMaterial();
    this.brins = [0, 1].map(() => {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 10), this.matiereCorde);
      this.corde.add(b);
      return b;
    });
    this.plateau.add(this.corde);
    this.scene.add(this.plateau);
    this.angle = 2.5;
    this.saut = 0;
  }

  montrer(niveaux, choix) {
    if (this.avion) { this.plateau.remove(this.avion); this.avion.userData.liberer(); }
    this.avion = SZ.creerAvion3D(niveaux);
    this.plateau.add(this.avion);
    this.corde.visible = choix === 'corde';
    const style = SZ.styleCorde(niveaux.corde), queue = new THREE.Vector3(0, 1.3, this.avion.userData.queue);
    this.matiereCorde.color.copy(style.couleur);
    this.brins.forEach((b, i) => SZ.tendre(b, this.poteaux[i], queue, style.epaisseur));
  }

  feter() { this.saut = 1; }

  // Le doigt peut faire tourner l'avion
  tourner(dx) { this.angle += dx * 0.012; }

  dessiner(dt, largeur, hauteur) {
    this.angle += dt * 0.55;
    this.saut = Math.max(0, this.saut - dt * 1.8);
    this.plateau.rotation.y = this.angle;
    this.avion.position.y = 1.05 + Math.abs(Math.sin(this.saut * Math.PI * 2)) * this.saut * 0.9;
    if (this.avion.userData.helice) this.avion.userData.helice.rotation.z += dt * 7;

    // L'avion est dessiné dans la partie haute, au-dessus du panneau
    this.camera.aspect = largeur / hauteur;
    this.camera.fov = 38;
    const recul = Math.max(17, 11.5 / this.camera.aspect);
    this.camera.position.set(0, 1.4 + recul * 0.36, recul);
    this.camera.setViewOffset(largeur, hauteur, 0, hauteur * 0.215, largeur, hauteur);
    this.camera.lookAt(0, 1.1, 0);
    this.rendu.render(this.scene, this.camera);
  }
};
