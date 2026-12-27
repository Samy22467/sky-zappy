/* AFFICHAGE : petites aides pour fabriquer les modèles 3D avec du code.
   Dans l'affichage, l'avant est vers -Z (habitude de Three.js) alors que
   la logique du jeu compte la distance vers +z. On inverse donc z ici. */

window.SZ = window.SZ || {};

SZ.COULEURS = {
  bleu: 0x2456F5, nuit: 0x0E1B4D, jaune: 0xFFC91F, orange: 0xFF5A3C, blanc: 0xFFFFFF,
  bleuClair: 0x8FD3FF, creme: 0xFFF6E3, route: 0x5B6796, trottoir: 0xEADFC8, herbe: 0x7ED36B,
  feuillage: 0x46B86A, tronc: 0x9A6240, horizon: 0xD3EBFF, ciel: 0x3F8BFF,
  murs: [0xFFF1D6, 0xFFD15C, 0xFF8A68, 0x82B4FF, 0x4C79FA, 0xFFB78E, 0xC5E4FF],
  voitures: [0xFF5A3C, 0xFFC91F, 0x2456F5, 0xFFFFFF, 0x6FD0C0, 0xFF8FA8, 0x33438C],
};

SZ.Formes = {
  /* Réunit plusieurs morceaux colorés en une seule forme, plus rapide à dessiner.
     morceaux : [{ geo, couleur }] ; couleur peut être une fonction (x, y, z) => couleur */
  fusion(morceaux) {
    const pos = [], nor = [], col = [], c = new THREE.Color();
    for (const { geo, couleur } of morceaux) {
      const g = geo.index ? geo.toNonIndexed() : geo;
      const p = g.attributes.position.array, n = g.attributes.normal.array;
      for (let i = 0; i < p.length; i += 9) {
        c.set(typeof couleur === 'function'
          ? couleur((p[i] + p[i + 3] + p[i + 6]) / 3, (p[i + 1] + p[i + 4] + p[i + 7]) / 3, (p[i + 2] + p[i + 5] + p[i + 8]) / 3)
          : couleur);
        for (let s = 0; s < 3; s++) col.push(c.r, c.g, c.b);
      }
      for (let i = 0; i < p.length; i++) { pos.push(p[i]); nor.push(n[i]); }
    }
    const f = new THREE.BufferGeometry();
    f.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    f.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    f.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return f;
  },

  boite(l, h, p, x, y, z) { return new THREE.BoxGeometry(l, h, p).translate(x, y, z); },

  boule(r, x, y, z, detail = 1) { return new THREE.IcosahedronGeometry(r, detail).translate(x, y, z); },

  cylindre(r1, r2, h, x, y, z, cotes = 10) { return new THREE.CylinderGeometry(r1, r2, h, cotes).translate(x, y, z); },

  // Bloc aux coins ronds, posé à la hauteur y
  blocRond(l, h, p, rayon, y = 0) {
    const s = new THREE.Shape(), a = l / 2, b = p / 2, r = rayon;
    s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.absarc(a - r, -b + r, r, -Math.PI / 2, 0);
    s.lineTo(a, b - r); s.absarc(a - r, b - r, r, 0, Math.PI / 2);
    s.lineTo(-a + r, b); s.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI);
    s.lineTo(-a, -b + r); s.absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5);
    return new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 3 })
      .rotateX(-Math.PI / 2).translate(0, y, 0);
  },

  // Forme plate épaissie à partir d'une liste de points [x, y]
  plaque(points, epaisseur, biseau = 0) {
    const s = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
    return new THREE.ExtrudeGeometry(s, {
      depth: epaisseur, bevelEnabled: biseau > 0, bevelSize: biseau, bevelThickness: biseau, bevelSegments: 2,
    }).translate(0, 0, -epaisseur / 2);
  },

  etoile(r) {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2, d = i % 2 ? r * 0.48 : r;
      pts.push([Math.cos(a) * d, Math.sin(a) * d]);
    }
    return SZ.Formes.plaque(pts, r * 0.3, r * 0.08);
  },

  ECLAIR: [[0.1, 1], [-0.5, -0.12], [-0.06, -0.12], [-0.22, -1], [0.5, 0.2], [0.06, 0.2], [0.34, 1]],
};
