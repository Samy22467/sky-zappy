/* AFFICHAGE : le modèle 3D de l'avion. Il change avec les améliorations :
   - ailes     : carton (1 à 3), bois (4 à 6), métal (7 à 9), éclair jaune (10)
   - moteur    : capot et hélice de plus en plus grands
   - carburant : deux réservoirs qui grossissent
   - forme     : avion plus long, plus fin, avec des bandes jaunes */

window.SZ = window.SZ || {};

SZ.TYPES_AILES = ['No wings', 'Cardboard wings', 'Wooden wings', 'Metal wings', 'Lightning wings'];
SZ.typeAiles = (niveau) => (niveau === 0 ? 0 : niveau <= 3 ? 1 : niveau <= 6 ? 2 : niveau <= 9 ? 3 : 4);

SZ.creerAvion3D = function (niveaux) {
  const F = SZ.Formes, C = SZ.COULEURS;
  const fin = 1 - 0.013 * niveaux.forme, long = 1 + 0.028 * niveaux.forme;   // forme de l'avion
  const morceaux = [];
  const corps = (geo, couleur) => morceaux.push({ geo: geo.scale(fin, fin, long), couleur });
  const ajouter = (geo, couleur) => morceaux.push({ geo, couleur });

  /* --- Fuselage : un profil qu'on fait tourner, comme un potier --- */
  const profil = new THREE.SplineCurve([
    [0.001, -1.75], [0.5, -1.62], [0.85, -1.15], [0.97, -0.4], [0.88, 0.35],
    [0.62, 1.05], [0.38, 1.6], [0.2, 1.9], [0.001, 1.98],
  ].map(([x, y]) => new THREE.Vector2(x, y))).getPoints(22);
  corps(new THREE.LatheGeometry(profil, 20).rotateX(Math.PI / 2),
    (x, y, z) => (z < -1.45 * long ? C.orange : Math.atan2(y, Math.abs(x)) < -0.32 ? C.bleu : C.blanc));
  corps(new THREE.SphereGeometry(1, 18, 12).scale(0.56, 0.5, 0.8).translate(0, 0.72, -0.35), C.bleuClair);
  corps(new THREE.TorusGeometry(1, 0.09, 6, 24).rotateX(Math.PI / 2).scale(0.55, 0.7, 0.78).translate(0, 0.78, -0.35), C.bleu);
  corps(F.plaque([[-0.5, 0], [0.55, 0], [0.8, 1.25], [0.3, 1.3]], 0.12, 0.05).rotateY(-Math.PI / 2).translate(0, 0.42, 1.25), C.orange);
  corps(F.plaque([[-1.05, 0.25], [-0.95, -0.2], [0, -0.45], [0.95, -0.2], [1.05, 0.25], [0, 0.35]], 0.08, 0.04)
    .rotateX(-Math.PI / 2).translate(0, 0.3, 1.5), C.orange);
  for (const x of [0.13, -0.13]) {
    corps(F.plaque(F.ECLAIR, 0.04).scale(0.42, 0.42, 1).rotateY(Math.PI / 2).translate(x, 1.12, 1.68), C.jaune);
  }
  for (const x of [0.62, -0.62]) {
    ajouter(new THREE.CylinderGeometry(0.3, 0.3, 0.2, 14).rotateZ(Math.PI / 2).translate(x, -0.65, -0.55), C.nuit);
    ajouter(new THREE.CylinderGeometry(0.13, 0.13, 0.24, 10).rotateZ(Math.PI / 2).translate(x, -0.65, -0.55), C.jaune);
  }
  // Forme : une bande jaune de vitesse par groupe de 2 niveaux, autour de la queue
  for (let i = 0; i < Math.ceil(niveaux.forme / 2); i++) {
    const z = 0.55 + i * 0.2, r = 0.86 - i * 0.075;
    corps(new THREE.TorusGeometry(r, 0.05, 6, 24).translate(0, 0, z), C.jaune);
  }

  /* --- Ailes --- */
  const type = SZ.typeAiles(niveaux.ailes);
  if (type) {
    const envergure = 1.9 + niveaux.ailes * 0.21;     // du milieu de l'avion au bout de l'aile
    for (const s of [1, -1]) {
      // points : [vers le bout de l'aile (0 à 1), vers l'avant en mètres]
      const aile = (points, epais, y, couleur, biseau = 0.03) => ajouter(
        F.plaque(points.map(([u, v]) => [s * u * envergure, v]), epais, biseau)
          .rotateX(-Math.PI / 2).rotateZ(s * 0.07).translate(0, y, -0.15), couleur);
      if (type === 1) {                               // carton plié et scotché
        aile([[0.2, -0.6], [0.2, 0.62], [0.96, 0.5], [1, -0.52]], 0.1, 0.02, 0xD6A468, 0);
        for (const u of [0.42, 0.62, 0.82]) aile([[u, -0.5], [u, 0.5], [u + 0.02, 0.5], [u + 0.02, -0.5]], 0.13, 0.02, 0xA87842, 0);
        aile([[0.86, -0.2], [0.86, 0.1], [1.04, 0.14], [1.04, -0.16]], 0.14, 0.02, 0xF3F0E4, 0);
      } else if (type === 2) {                        // planches de bois arrondies
        aile([[0.2, -0.65], [0.2, 0.7], [0.85, 0.62], [0.97, 0.4], [1, 0], [0.97, -0.35], [0.85, -0.55]], 0.13, 0.02, 0xC07A3E);
        for (const v of [-0.3, 0.05, 0.4]) aile([[0.22, v], [0.22, v + 0.05], [0.93, v + 0.03], [0.93, v]], 0.21, 0.02, 0x8A5228, 0);
        for (const u of [0.5, 0.78]) aile([[u, -0.56], [u, 0.64], [u + 0.035, 0.64], [u + 0.035, -0.56]], 0.22, 0.02, 0xE8B878, 0);
      } else if (type === 3) {                        // métal en flèche, bout bleu
        aile([[0.2, -0.7], [0.2, 0.85], [0.8, 0.2], [0.8, -0.72]], 0.13, 0.02, 0xC9D5EC);
        aile([[0.8, -0.72], [0.8, 0.2], [1, -0.1], [1, -0.78]], 0.13, 0.02, C.bleu);
        aile([[0.26, -0.7], [0.26, -0.5], [0.78, -0.53], [0.78, -0.72]], 0.2, 0.02, C.orange, 0);
        for (const u of [0.35, 0.5, 0.65]) aile([[u, -0.4], [u, 0.3], [u + 0.012, 0.3], [u + 0.012, -0.4]], 0.2, 0.02, 0x8F9FC4, 0);
      } else {                                        // éclair jaune, bord orange
        const eclair = [[0.18, 0.75], [0.62, 0.62], [0.55, 0.2], [1.08, -0.25], [0.5, -0.42], [0.57, -0.02], [0.18, -0.7]];
        aile(eclair, 0.12, 0.05, C.jaune);
        aile(eclair, 0.04, -0.04, C.orange, 0.1);
      }
    }
  }

  /* --- Réservoirs de carburant --- */
  if (niveaux.carburant) {
    const r = 0.17 + niveaux.carburant * 0.014, l = 0.7 + niveaux.carburant * 0.075;
    for (const s of [1, -1]) {
      const x = s * 0.88 * fin, y = -0.42, z = 0.5;
      ajouter(new THREE.CapsuleGeometry(r, l, 4, 12).rotateX(Math.PI / 2).translate(x, y, z), C.orange);
      ajouter(new THREE.CylinderGeometry(r + 0.02, r + 0.02, 0.12, 14).rotateX(Math.PI / 2).translate(x, y, z), C.blanc);
    }
  }

  const matiere = SZ._matiereAvion || (SZ._matiereAvion = new THREE.MeshLambertMaterial({
    vertexColors: true, side: THREE.DoubleSide, emissive: 0x24304f, emissiveIntensity: 0.5,
  }));
  const groupe = new THREE.Group();
  groupe.rotation.order = 'YXZ';

  /* --- Moteur et hélice --- */
  if (niveaux.moteur) {
    const n = niveaux.moteur, nez = -1.72 * long, r = 0.36 + n * 0.018;
    ajouter(new THREE.CylinderGeometry(r, r + 0.12, 0.5, 16).rotateX(-Math.PI / 2).translate(0, 0, nez + 0.1), 0x3A4A86);
    ajouter(new THREE.TorusGeometry(r, 0.06, 6, 18).translate(0, 0, nez - 0.15), C.blanc);
    const pales = n < 4 ? 2 : n < 8 ? 3 : 4, taille = 0.85 + n * 0.06, m = [];
    for (let i = 0; i < pales; i++) {
      m.push({
        geo: F.plaque([[-0.09, 0], [-0.2, taille * 0.7], [-0.1, taille], [0.1, taille], [0.2, taille * 0.7], [0.09, 0]], 0.05, 0.02)
          .rotateY(0.35).rotateZ((i / pales) * Math.PI * 2),
        couleur: C.jaune,
      });
    }
    m.push({ geo: new THREE.SphereGeometry(0.2, 12, 8).scale(1, 1, 1.5), couleur: C.orange });
    const helice = new THREE.Mesh(F.fusion(m), matiere);
    helice.position.z = nez - 0.32;
    helice.castShadow = true;
    groupe.add(helice);
    groupe.userData.helice = helice;
  }

  const maille = new THREE.Mesh(F.fusion(morceaux), matiere);
  maille.castShadow = true;
  groupe.add(maille);
  groupe.userData.queue = 1.95 * long;                // là où s'accroche la corde
  groupe.userData.liberer = () => groupe.children.forEach((o) => o.geometry.dispose());
  return groupe;
};

// La corde change de couleur et devient plus épaisse
SZ.styleCorde = function (niveau) {
  const c = new THREE.Color(SZ.COULEURS.jaune);
  if (niveau <= 5) c.lerp(new THREE.Color(SZ.COULEURS.orange), niveau / 5);
  else c.set(SZ.COULEURS.orange).lerp(new THREE.Color(0x35C8FF), (niveau - 5) / 5);
  return { couleur: c, epaisseur: 0.14 + niveau * 0.016 };
};

// Les deux poteaux du lance-pierre
SZ.formePoteaux = function (positions) {
  const F = SZ.Formes, C = SZ.COULEURS, m = [];
  for (const p of positions) {
    m.push({ geo: F.cylindre(0.26, 0.36, 3.2, p.x, 1.6, p.z, 12), couleur: C.orange });
    m.push({ geo: F.cylindre(0.31, 0.33, 0.5, p.x, 1.7, p.z, 12), couleur: C.blanc });
    m.push({ geo: F.boule(0.44, p.x, 3.3, p.z, 2), couleur: C.jaune });
    m.push({ geo: F.cylindre(0.75, 0.9, 0.35, p.x, 0.17, p.z, 14), couleur: C.nuit });
  }
  return F.fusion(m);
};

// Tend un cylindre entre deux points
SZ.tendre = (function () {
  const d = new THREE.Vector3(), haut = new THREE.Vector3(0, 1, 0);
  return (brin, a, b, epaisseur) => {
    d.subVectors(b, a);
    const long = d.length();
    brin.position.copy(a).addScaledVector(d, 0.5);
    brin.quaternion.setFromUnitVectors(haut, d.divideScalar(long));
    brin.scale.set(epaisseur, long, epaisseur);
  };
})();
