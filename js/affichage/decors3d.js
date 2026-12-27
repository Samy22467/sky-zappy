/* AFFICHAGE : les modèles de la banlieue, de la campagne, des montagnes,
   de la mer et des îles. Chaque modèle a une partie « fixe » (couleurs
   définies ici) et parfois une partie « teinte » (couleur au choix).
   max = nombre le plus grand affiché par pâté. */

window.SZ = window.SZ || {};

// Couleur du sol de chaque décor (la campagne et la montagne en ont plusieurs)
SZ.SOLS = {
  ville: [0x5B6796], banlieue: [0x5B6796],
  campagne: [0x86D36B, 0xA3DB6C, 0x74C765],
  montagnes: [0x8DC27C, 0x7FB57A, 0x9AC98A],
  mer: [0x2B9DEB], iles: [0xEAF1FF],
};

SZ.creerModeles = function () {
  const F = SZ.Formes, C = SZ.COULEURS, M = SZ.Monde;
  const M_ = {};

  // Toit à deux pentes, posé à la hauteur y, faîte dans le sens de z
  const toit = (l, h, p, y) => F.plaque([[-l / 2, 0], [l / 2, 0], [0, h]], p).translate(0, y, 0);
  const vitre = (l, h, x, y, z, angle, couleur) => ({ geo: new THREE.PlaneGeometry(l, h).rotateY(angle).translate(x, y, z), couleur });

  /* --- Banlieue --- */
  const fenetres = [];
  for (const s of [1, -1]) {
    for (const z of s > 0 ? [-2.4] : [-2.2, 2.2]) {
      fenetres.push(vitre(1.7, 1.5, s * 3.56, 2, z, s * Math.PI / 2, C.blanc), vitre(1.3, 1.1, s * 3.6, 2, z, s * Math.PI / 2, 0x5B8DEB));
    }
    fenetres.push(vitre(1.7, 1.5, 0, 2, s * 4.06, s > 0 ? 0 : Math.PI, C.blanc), vitre(1.3, 1.1, 0, 2, s * 4.1, s > 0 ? 0 : Math.PI, 0x5B8DEB));
  }
  M_.maison = {
    max: 4, ombre: true,
    teinte: F.fusion([{ geo: F.boite(7, 3.6, 8, 0, 1.9, 0), couleur: 0xFFFFFF }, { geo: toit(6.9, 2.3, 7.9, 3.6), couleur: 0xFFFFFF }]),
    fixe: F.fusion([
      ...fenetres,
      { geo: F.boite(4.9, 0.3, 9, 0, 0, 0).rotateZ(-0.6).translate(2.05, 4.75, 0), couleur: C.orange },
      { geo: F.boite(4.9, 0.3, 9, 0, 0, 0).rotateZ(0.6).translate(-2.05, 4.75, 0), couleur: 0xE84A2E },
      { geo: F.boite(0.9, 2, 0.9, -1.6, 5.9, 2.4), couleur: C.creme },
      { geo: F.boite(0.16, 2.3, 1.4, 3.55, 1.25, 1.2), couleur: C.nuit },
      { geo: F.boite(4.4, 0.05, 1.6, 6, 0.2, 1.2), couleur: C.creme },
    ]),
  };
  M_.piscine = {
    max: 4,
    fixe: F.fusion([
      { geo: F.blocRond(3.6, 0.1, 5.4, 1.2, 0.14), couleur: C.blanc },
      { geo: F.blocRond(2.9, 0.06, 4.7, 1, 0.2), couleur: 0x3CC4F5 },
    ]),
  };

  /* --- Campagne --- */
  const rangs = (fond, plante, haut) => {
    const m = [{ geo: F.blocRond(34, 0.1, 40, 2, 0), couleur: fond }];
    for (let x = -14; x <= 14; x += 4) m.push({ geo: F.boite(1.9, haut, 36, x, haut / 2, 0), couleur: plante });
    return F.fusion(m);
  };
  M_.champ = { max: 1, fixe: rangs(0xA9774A, 0x4FAE52, 0.6) };
  M_.ble = { max: 1, fixe: rangs(0xD9A93E, 0xFFD763, 0.9) };
  M_.foin = {
    max: 3, ombre: true,
    fixe: F.fusion([
      { geo: new THREE.CylinderGeometry(1.1, 1.1, 1.9, 14).rotateZ(Math.PI / 2).translate(0, 1.1, 0), couleur: 0xF2C14E },
      { geo: new THREE.CylinderGeometry(0.7, 0.7, 1.94, 12).rotateZ(Math.PI / 2).translate(0, 1.1, 0), couleur: 0xD79B2C },
    ]),
  };
  M_.grange = {
    max: 1, ombre: true,
    fixe: F.fusion([
      { geo: F.boite(8, 4.6, 10, 0, 2.3, 0), couleur: C.orange },
      { geo: toit(8, 2.8, 9.9, 4.6), couleur: C.orange },
      { geo: F.boite(5.6, 0.3, 11, 0, 0, 0).rotateZ(-0.61).translate(2.25, 6.15, 0), couleur: 0x4A5688 },
      { geo: F.boite(5.6, 0.3, 11, 0, 0, 0).rotateZ(0.61).translate(-2.25, 6.15, 0), couleur: 0x5B6796 },
      vitre(3.6, 3.4, 0, 1.75, 5.05, 0, C.blanc), vitre(3, 3, 0, 1.6, 5.1, 0, 0xA83420),
      vitre(1.3, 1.3, 0, 5.4, 5.05, 0, C.blanc),
    ]),
  };
  const ailesMoulin = [];
  for (let i = 0; i < 4; i++) {
    ailesMoulin.push({ geo: F.boite(1.1, 4.6, 0.08, 0.5, 2.7, 0).rotateZ(0.4 + i * Math.PI / 2).translate(0, 8.6, 2.4), couleur: C.blanc });
    ailesMoulin.push({ geo: F.boite(0.18, 5, 0.16, 0, 2.5, 0).rotateZ(0.4 + i * Math.PI / 2).translate(0, 8.6, 2.45), couleur: 0x8A5228 });
  }
  M_.moulin = {
    max: 1, ombre: true,
    fixe: F.fusion([
      { geo: F.cylindre(1.5, 2.2, 8, 0, 4, 0, 10), couleur: C.creme },
      { geo: new THREE.ConeGeometry(2, 2.4, 10).translate(0, 9.2, 0), couleur: C.bleu },
      { geo: new THREE.CylinderGeometry(0.25, 0.25, 1.4, 8).rotateX(Math.PI / 2).translate(0, 8.6, 1.9), couleur: C.nuit },
      vitre(1, 1.8, 0, 0.9, 2.2, 0, 0x8A5228), ...ailesMoulin,
    ]),
  };
  const buissons = [];
  for (let z = -18; z <= 18; z += 3) buissons.push({ geo: F.boule(1.25, 0, 0.7, z, 1), couleur: z % 2 ? 0x4DB85E : 0x3FA656 });
  M_.haie = { max: 2, facettes: true, fixe: F.fusion(buissons) };

  /* --- Montagnes (cône de taille 1, agrandi ensuite) --- */
  M_.montagne = {
    max: 1, ombre: true, facettes: true,
    fixe: F.fusion([{
      geo: new THREE.ConeGeometry(1, 1, 9, 6).translate(0, 0.5, 0),
      couleur: (x, y, z) => {
        const vague = Math.sin(Math.atan2(z, x) * 4.5) * 0.06;
        return y > 0.66 + vague ? C.blanc : y > 0.36 + vague ? 0x93A0C8 : y > 0.18 + vague ? 0x7F8CB4 : 0x6FAE74;
      },
    }]),
  };
  M_.sapin = {
    max: 7, ombre: true, facettes: true,
    fixe: F.fusion([
      { geo: F.cylindre(0.25, 0.35, 1.2, 0, 0.6, 0, 6), couleur: C.tronc },
      { geo: new THREE.ConeGeometry(1.7, 2.6, 7).translate(0, 2.3, 0), couleur: 0x2F9A64 },
      { geo: new THREE.ConeGeometry(1.25, 2.3, 7).translate(0, 3.8, 0), couleur: 0x3BAE70 },
      { geo: new THREE.ConeGeometry(0.75, 1.8, 7).translate(0, 5.1, 0), couleur: 0x55C785 },
    ]),
  };
  M_.rocher = { max: 2, ombre: true, facettes: true, fixe: F.fusion([{ geo: F.boule(1, 0, 0.5, 0, 0), couleur: 0x9AA6CB }, { geo: F.boule(0.6, 0.9, 0.3, 0.4, 0), couleur: 0x8592BC }]) };

  /* --- Mer --- */
  const coque = (l, y1, y2, p) => F.plaque([[-p * 0.5, 0], [-p * 0.42, y1 - y2], [p * 0.42, y1 - y2], [p * 0.62, 0]], l).rotateY(Math.PI / 2).translate(0, y1, 0);
  M_.voilier = {
    max: 1, ombre: true,
    teinte: F.fusion([
      { geo: coque(1.9, 1.3, 0.1, 4.6).translate(0, 0, 0), couleur: 0xFFFFFF },
      { geo: F.plaque([[0.15, 1.9], [2.5, 1.9], [0.15, 7]], 0.08).rotateY(-Math.PI / 2), couleur: 0xFFFFFF },
    ]),
    fixe: F.fusion([
      { geo: F.cylindre(0.1, 0.13, 6.4, 0, 4.2, 0, 6), couleur: C.tronc },
      { geo: F.plaque([[-0.2, 1.9], [-2, 1.9], [-0.2, 5.8]], 0.08).rotateY(-Math.PI / 2), couleur: C.blanc },
      { geo: F.boite(1.5, 0.12, 3.6, 0, 1.36, 0), couleur: 0xE8B878 },
    ]),
  };
  const palmes = [];
  for (let i = 0; i < 6; i++) {
    palmes.push({
      geo: F.plaque([[0, -0.1], [1.2, -0.45], [2.6, 0], [1.2, 0.45], [0, 0.1]], 0.08).rotateX(-Math.PI / 2).rotateZ(-0.35).rotateY(i * Math.PI / 3).translate(0.9, 5.2, 0),
      couleur: i % 2 ? 0x3BB568 : 0x55C97A,
    });
  }
  M_.ilot = {
    max: 1, facettes: true,
    fixe: F.fusion([
      { geo: F.cylindre(5, 6.4, 0.7, 0, 0.2, 0, 14), couleur: 0xFFE2A0 },
      { geo: F.cylindre(2.6, 3.6, 0.5, 0, 0.75, 0, 10), couleur: C.herbe },
      { geo: F.cylindre(0.2, 0.32, 4.6, 0, 0, 0, 6).rotateZ(-0.18).translate(0.45, 3, 0), couleur: C.tronc },
      { geo: F.boule(0.28, 0.7, 5, 0.3, 0), couleur: 0x8A5228 }, ...palmes,
    ]),
  };
  M_.phare = {
    max: 1, ombre: true,
    fixe: F.fusion([
      { geo: F.cylindre(3.6, 4.6, 1.2, 0, 0.4, 0, 9), couleur: 0x8592BC },
      ...[0, 1, 2, 3, 4].map((i) => ({ geo: F.cylindre(1.5 - i * 0.1, 1.6 - i * 0.1, 2.1, 0, 2 + i * 2.1, 0, 16), couleur: i % 2 ? C.blanc : C.orange })),
      { geo: F.cylindre(1.5, 1.5, 0.25, 0, 11.6, 0, 16), couleur: C.nuit },
      { geo: F.cylindre(0.8, 0.8, 1.5, 0, 12.4, 0, 12), couleur: 0xFFF0A0 },
      { geo: new THREE.ConeGeometry(1.3, 1.1, 14).translate(0, 13.6, 0), couleur: C.bleu },
    ]),
  };
  M_.vague = { max: 4, fixe: F.fusion([
    { geo: F.boite(3.4, 0.05, 0.35, 0, 0.05, 0), couleur: 0xBCE9FF }, { geo: F.boite(1.8, 0.05, 0.3, 1.8, 0.05, 1.1), couleur: 0xBCE9FF },
  ]) };

  /* --- Îles dans les nuages (y = 0 est le dessus de l'île) --- */
  M_.nuage = {
    max: 4, facettes: false,
    fixe: F.fusion([[5, 0, 0, 0], [4, 5, -0.5, 1], [3.8, -5, -0.6, -1], [3.4, 1, 0.2, 4.5], [3.2, -1, 0, -4.4]]
      .map(([r, x, y, z]) => ({ geo: new THREE.SphereGeometry(r, 9, 7).translate(x, y, z), couleur: C.blanc }))),
  };
  M_.ile = {
    max: 1, ombre: true, facettes: true,
    fixe: F.fusion([
      { geo: F.cylindre(6.4, 6, 1, 0, -0.5, 0, 12), couleur: C.herbe },
      { geo: F.cylindre(6, 3.6, 2.6, 0, -2.3, 0, 10), couleur: 0xB98A62 },
      { geo: F.cylindre(3.6, 0.6, 3.6, 0, -5.4, 0, 8), couleur: 0x9A7050 },
      { geo: F.cylindre(0.2, 0.3, 2, -2.5, 1, -1.5, 6), couleur: C.tronc },
      { geo: F.boule(1.7, -2.5, 2.9, -1.5), couleur: 0xFF9DBB },
      { geo: F.boule(1.1, -1.5, 2.5, -0.8), couleur: 0xFFB7CD },
      { geo: F.cylindre(1.5, 1.5, 0.12, 2.4, 0.02, 1.2, 12), couleur: 0x4CC8F5 },
      { geo: F.boule(0.7, 3.4, 0.2, -2.6, 0), couleur: 0x9AA6CB },
    ]),
  };
  M_.arc = {
    max: 1,
    fixe: F.fusion([C.orange, 0xFFA13C, C.jaune, 0x6FD66B, 0x4C9BFF, 0x8C6BFF].map((couleur, i) => (
      { geo: new THREE.TorusGeometry(21 - i * 0.9, 0.46, 5, 26, Math.PI).translate(0, -2, 0), couleur }))),
  };
  return M_;
};

/* --- Les bonus en l'air --- */
SZ.creerBonus = function () {
  const F = SZ.Formes, C = SZ.COULEURS;
  const anneau = [];
  for (let i = 0; i < 10; i++) {
    anneau.push({ geo: new THREE.TorusGeometry(3.5, 0.42, 7, 5, Math.PI / 5).rotateZ(i * Math.PI / 5), couleur: i % 2 ? C.blanc : C.orange });
  }
  const sombre = [[2.6, 0, 0, 0], [2.1, 2.6, -0.4, 0.3], [2, -2.6, -0.3, -0.2], [1.8, 0.8, 1.5, 0.2], [1.6, -1.2, 1.2, 0]]
    .map(([r, x, y, z]) => ({ geo: F.boule(r, x, y, z, 1), couleur: y > 1 ? 0x6472A8 : 0x4A5688 }));
  sombre.push({ geo: F.plaque(F.ECLAIR, 0.3).scale(1.5, 1.5, 1).translate(0, -3.4, 0.6), couleur: C.jaune });
  return {
    anneau: F.fusion(anneau),
    eclair: F.fusion([
      { geo: F.plaque(F.ECLAIR, 0.7, 0.05).scale(2, 2, 1), couleur: C.jaune },
      { geo: F.plaque(F.ECLAIR, 0.05, 0.14).scale(2, 2, 1), couleur: C.orange },
      { geo: new THREE.TorusGeometry(2.7, 0.14, 6, 26), couleur: C.blanc },
    ]),
    orage: F.fusion(sombre),
  };
};
