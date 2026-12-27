/* Le chef d'orchestre : il relie le doigt, la logique, la 3D et les textes. */

(function () {
  const $ = (id) => document.getElementById(id);
  const cadre = $('cadre');

  function messageErreur(texte) {
    $('erreur-texte').textContent = texte;
    cadre.dataset.etat = 'erreur';
  }

  /* ---------- Vérifier que la 3D marche ---------- */
  if (!window.THREE) {
    messageErreur('A game file is missing: lib/three.min.js. Check that the whole folder was copied.');
    return;
  }
  const monde = new SZ.Monde(CONFIG);
  const progression = new SZ.Progression(CONFIG, SZ.sauvegarde);
  const sons = new SZ.Sons(CONFIG.son.volume, progression.sonCoupe);
  let scene, garage;
  try {
    scene = new SZ.Scene3D($('vue'), CONFIG, monde);
    scene.equiper(progression.niveaux);
    garage = new SZ.Garage3D(scene.rendu);
  } catch (e) {
    console.error(e);
    messageErreur('Your device or browser does not support 3D (WebGL). Try a recent version of Chrome, Safari, Edge or Firefox.');
    return;
  }
  $('vue').addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    messageErreur('The 3D display has stopped. Reload the page to continue.');
  });

  const jeu = new SZ.Jeu(CONFIG, monde, progression.capacites(), (nom, donnees) => {
    scene.evenement(nom, donnees);
    if (nom !== 'fin') sons.jouer(nom, donnees);
    if (nom === 'anneau') annoncer('+' + CONFIG.bonus.piecesAnneau + ' coins');
    if (nom === 'eclair') annoncer('Turbo!');
    if (nom === 'orage') annoncer('Storm: slowing down');
    if (nom === 'decor') annoncer(donnees.nom, true);
    if (nom === 'fin') montrerResultat(progression.terminerVol(donnees.distance, donnees.pieces), jeu.puissance);
  });

  /* ---------- Son ---------- */
  function majBoutonSon() {
    $('son').setAttribute('aria-pressed', !sons.coupe);
    $('son').setAttribute('aria-label', sons.coupe ? 'Turn sound on' : 'Turn sound off');
  }
  $('son').addEventListener('click', () => {
    sons.couper(!sons.coupe);
    progression.sonCoupe = sons.coupe;
    progression.sauver();
    majBoutonSon();
  });
  majBoutonSon();
  for (const e of ['pointerdown', 'pointerup', 'keydown']) window.addEventListener(e, () => sons.reveiller(), true);
  document.addEventListener('visibilitychange', () => sons.pause(document.hidden));

  /* ---------- Textes à l'écran ---------- */
  // Petit message en vol ; un nom de décor passe avant les autres messages
  let finAnnonce = 0;
  function annoncer(texte, important) {
    const e = $('annonce');
    if (!important && e.classList.contains('decor') && performance.now() < finAnnonce) return;
    finAnnonce = performance.now() + (important ? 2200 : 1100);
    e.textContent = texte;
    e.classList.toggle('decor', !!important);
    e.style.animation = 'none'; void e.offsetWidth; e.style.animation = '';
  }

  const nombre = (n) => n.toLocaleString('en-US');
  const ecrire = (id, texte) => { const e = $(id); if (e.textContent !== texte) e.textContent = texte; };
  let etatAffiche = '', distanceAffichee = -1;
  function majTextes() {
    const etat = dansGarage ? 'garage' : jeu.etat;
    if (etat !== etatAffiche) { etatAffiche = etat; cadre.dataset.etat = etat; }
    ecrire('argent', nombre(progression.argent));
    if (jeu.etat === 'pret') {
      ecrire('record', progression.record ? 'Record ' + nombre(progression.record) + ' m' : '');
      $('ouvrir-garage').classList.toggle('achat', SZ.AMELIORATIONS.some((id) => progression.achatPossible(id) === 'ok'));
    }
    if (jeu.etat === 'vol') {
      ecrire('pieces-vol', '+' + jeu.pieces);
      if (performance.now() > finAnnonce) ecrire('annonce', '');
      const moteur = jeu.capacites.poussee > 0;
      $('conseil').hidden = moteur || progression.record > 0;
      $('moteur').hidden = !moteur;
      if (moteur) {
        $('carburant').style.transform = 'scaleX(' + jeu.carburant / jeu.capacites.dureeMoteur + ')';
        ecrire('moteur-texte', jeu.carburant <= 0 ? 'Out of fuel' : jeu.moteurActif ? 'Engine on' : 'Hold for engine');
      }
    }
    if (jeu.etat === 'vise') {
      const p = Math.round(jeu.puissance * 100);
      $('jauge').style.transform = 'scaleX(' + jeu.puissance + ')';
      $('puissance').textContent = jeu.puissance < CONFIG.lancement.puissanceMini ? 'Pull down' : 'Power ' + p + '%';
    }
    const d = Math.floor(jeu.distance);
    if (d !== distanceAffichee) { distanceAffichee = d; $('distance').textContent = nombre(d); }
  }

  function montrerResultat(g, puissance) {
    sons.jouer(g.nouveauRecord ? 'record' : 'fin');
    ecrire('resultat-distance', nombre(g.distance));
    $('nouveau-record').hidden = !g.nouveauRecord;
    ecrire('gain-distance', '+' + nombre(g.gainDistance));
    ecrire('gain-pieces', '+' + nombre(g.pieces));
    $('ligne-bonus').hidden = !g.bonus;
    ecrire('gain-bonus', '+' + nombre(g.bonus));
    ecrire('gain-total', '+' + nombre(g.total));
    ecrire('resultat-phrase', puissance < 0.9 && g.distance < 100 ? 'Pull the rope all the way to go further.'
      : g.nouveauRecord ? '' : 'Your record: ' + nombre(g.record) + ' m');
  }

  function rejouer() {
    dansGarage = false;
    finAnnonce = 0;
    ecrire('annonce', '');
    jeu.capacites = progression.capacites();
    jeu.recommencer();
    scene.recommencer();
    copierPosition();
    reste = 0;
  }
  $('rejouer').addEventListener('click', rejouer);

  /* ---------- Le garage ---------- */
  let dansGarage = false, choix = 'corde';
  const kmh = (v) => Math.round(v * 3.6) + ' km/h', secondes = (v) => v.toFixed(1) + ' s';
  const FICHES = {
    corde: { nom: 'Rope', texte: 'Launches the plane harder.', mesure: 'Launch', valeur: (n) => kmh(progression.valeur('corde', 'vitesse', n)) },
    ailes: { nom: 'Wings', texte: 'Glide and turn better.', mesure: '', valeur: (n) => SZ.TYPES_AILES[SZ.typeAiles(n)] },
    moteur: { nom: 'Engine', texte: 'Pushes the plane while you hold your finger down.', mesure: 'Thrust', valeur: (n) => Math.round(progression.valeur('moteur', 'poussee', n) * 10) },
    carburant: { nom: 'Fuel', texte: 'The engine runs for longer.', mesure: 'Time', valeur: (n) => (progression.niveaux.moteur || n ? secondes(progression.valeur('carburant', 'duree', n)) : '0 s') },
    forme: { nom: 'Shape', texte: 'The air slows the plane down less.', mesure: 'Drag', valeur: (n) => Math.round(100 * progression.valeur('forme', 'frottement', n) / progression.valeur('forme', 'frottement', 0)) + '%' },
  };
  for (const id of SZ.AMELIORATIONS) {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.id = id;
    b.innerHTML = '<span></span><small></small>';
    b.firstChild.textContent = FICHES[id].nom;
    b.addEventListener('click', () => { choix = id; sons.jouer('bouton'); majGarage(); });
    $('onglets').appendChild(b);
  }
  for (let i = 0; i < CONFIG.argent.niveauMax; i++) $('crans').appendChild(document.createElement('i'));

  function majGarage() {
    const n = progression.niveaux[choix], fiche = FICHES[choix], etat = progression.achatPossible(choix), max = etat === 'max';
    for (const b of $('onglets').children) {
      const id = b.dataset.id;
      b.setAttribute('aria-pressed', id === choix);
      b.classList.toggle('achat', progression.achatPossible(id) === 'ok');
      b.lastChild.textContent = progression.niveaux[id] + '/' + CONFIG.argent.niveauMax;
    }
    [...$('crans').children].forEach((c, i) => { c.className = i < n ? 'plein' : i === n ? 'suivant' : ''; });
    ecrire('fiche-texte', fiche.texte);
    const avantAchat = fiche.valeur(n), apres = max ? avantAchat : fiche.valeur(n + 1);
    ecrire('fiche-effet', (fiche.mesure ? fiche.mesure + ': ' : '') +
      (avantAchat === apres ? avantAchat + (max ? '' : ', bigger') : avantAchat + ' → ' + apres));
    ecrire('apercu', max ? 'Max level' : 'Preview of level ' + (n + 1));
    const prix = progression.prix(choix);
    $('acheter').disabled = etat !== 'ok';
    ecrire('acheter-texte', max ? 'Max level' : etat === 'moteur' ? 'Buy an engine first'
      : etat === 'cher' ? nombre(prix - progression.argent) + ' more needed' : 'Buy for ' + nombre(prix));
    $('acheter').classList.toggle('avec-piece', etat === 'ok' || etat === 'cher');
    // On montre l'avion comme il sera après l'achat
    garage.montrer({ ...progression.niveaux, [choix]: max ? n : n + 1 }, choix);
  }

  function ouvrirGarage() {
    dansGarage = true;
    // On présente d'abord une amélioration qu'on peut acheter
    if (progression.achatPossible(choix) !== 'ok') choix = SZ.AMELIORATIONS.find((id) => progression.achatPossible(id) === 'ok') || choix;
    majGarage();
  }
  $('ouvrir-garage').addEventListener('click', ouvrirGarage);
  $('ameliorer').addEventListener('click', ouvrirGarage);
  $('jouer').addEventListener('click', rejouer);
  $('acheter').addEventListener('click', () => {
    if (!progression.acheter(choix)) return;
    scene.equiper(progression.niveaux);
    garage.feter();
    sons.jouer('achat');
    majGarage();
  });
  /* ---------- Le doigt (ou la souris) ---------- */
  const zone = $('vue');
  let doigt = null;   // { id, x, y } : endroit où le doigt s'est posé

  zone.addEventListener('pointerdown', (e) => {
    if (doigt || e.button > 0) return;
    e.preventDefault();
    doigt = { id: e.pointerId, x: e.clientX, y: e.clientY };
    try { zone.setPointerCapture(e.pointerId); } catch (_) { /* sans gravité */ }
    if (dansGarage) return;
    if (jeu.etat === 'pret') jeu.viser(0, 0);
    if (jeu.etat === 'vol') jeu.moteurDemande = true;
  });
  zone.addEventListener('pointermove', (e) => {
    if (!doigt || e.pointerId !== doigt.id) return;
    if (dansGarage) { garage.tourner(e.clientX - doigt.x); doigt.x = e.clientX; return; }
    const D = CONFIG.doigt, dx = e.clientX - doigt.x, dy = e.clientY - doigt.y;
    const l = cadre.clientWidth, h = cadre.clientHeight;
    if (jeu.etat === 'vise') jeu.viser(dx / (l * D.glisseVisee), dy / (h * D.glissePuissance));
    else if (jeu.etat === 'vol') jeu.commander(dx / (l * D.glisseVol), -dy / (l * D.glisseVol));
  });
  const lever = (e, annule) => {
    if (!doigt || e.pointerId !== doigt.id) return;
    doigt = null;
    if (jeu.etat === 'vise') { if (annule) jeu.annulerVisee(); else jeu.relacher(); }
    jeu.commander(0, 0);
    jeu.moteurDemande = false;
  };
  zone.addEventListener('pointerup', (e) => lever(e, false));
  zone.addEventListener('pointercancel', (e) => lever(e, true));
  zone.addEventListener('contextmenu', (e) => e.preventDefault());

  /* ---------- Taille et qualité ---------- */
  const Q = CONFIG.qualite;
  let niveau = 0;
  function redimensionner() {
    scene.reglerQualite(Q.niveaux[niveau]);
    scene.redimensionner(cadre.clientWidth, cadre.clientHeight);
  }
  window.addEventListener('resize', redimensionner);

  // Si le jeu est lent pendant 2 mesures de suite, on allège l'image
  let images = 0, duree = 0, mesuresLentes = 0;
  function surveillerVitesse(dt) {
    if (dt > 0.25) { images = 0; duree = 0; return; }   // onglet caché : on ne compte pas
    images++; duree += dt;
    if (duree < 1) return;
    const ips = images / duree;
    images = 0; duree = 0;
    mesuresLentes = ips < Q.imagesParSecondeMini ? mesuresLentes + 1 : 0;
    if (mesuresLentes >= 2 && niveau < Q.niveaux.length - 1) {
      niveau++; mesuresLentes = 0;
      redimensionner();
    }
  }

  /* ---------- La boucle : physique à pas fixes, image lissée ---------- */
  const avant = { x: 0, y: 0, z: 0 }, lisse = { x: 0, y: 0, z: 0 };
  let reste = 0, dernier = 0;
  function copierPosition() { avant.x = jeu.avion.x; avant.y = jeu.avion.y; avant.z = jeu.avion.z; }

  function image(maintenant) {
    requestAnimationFrame(image);
    const vrai = dernier ? (maintenant - dernier) / 1000 : 1 / 60;
    dernier = maintenant;
    surveillerVitesse(vrai);
    const dt = Math.min(vrai, 0.1);

    if (dansGarage) {
      garage.dessiner(dt, cadre.clientWidth, cadre.clientHeight);
      majTextes();
      return;
    }
    reste += dt;
    while (reste >= SZ.PAS) { copierPosition(); jeu.avancer(SZ.PAS); reste -= SZ.PAS; }
    if (jeu.etat !== 'vol') copierPosition();
    const t = reste / SZ.PAS;
    for (const axe of ['x', 'y', 'z']) lisse[axe] = avant[axe] + (jeu.avion[axe] - avant[axe]) * t;

    scene.dessiner(jeu, lisse, dt);
    sons.suivre(jeu);
    majTextes();
  }

  redimensionner();
  copierPosition();
  requestAnimationFrame(image);

  // Pour les tests, dans la console du navigateur
  SZ.partie = { jeu, scene, monde, progression, garage, sons, niveau: () => niveau };
})();
