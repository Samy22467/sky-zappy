/* Les sons : tous fabriqués par le code, aucun fichier audio.
   Si le navigateur ne gère pas le son, le jeu reste simplement muet. */

window.SZ = window.SZ || {};

SZ.Sons = class {
  constructor(volume, coupe) {
    this.volume = volume;
    this.coupe = coupe;
    this.ctx = null;
    this.suite = 0; this.dernierePiece = 0;
  }

  // Les navigateurs n'autorisent le son qu'après un premier toucher
  reveiller() {
    try {
      if (!this.ctx) this._demarrer();
      if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume().catch(() => {});
    } catch (_) { this.ctx = null; }
  }

  _demarrer() {
    const ctx = this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.sortie = ctx.createGain();
    this.sortie.gain.value = this.coupe ? 0 : this.volume;
    const limite = ctx.createDynamicsCompressor();
    this.sortie.connect(limite); limite.connect(ctx.destination);

    this.bruit = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = this.bruit.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    // Le vent et le moteur tournent en continu, on règle seulement leur force
    const boucle = (source, type, freq) => {
      const f = ctx.createBiquadFilter(), g = ctx.createGain();
      f.type = type; f.frequency.value = freq; g.gain.value = 0;
      source.connect(f); f.connect(g); g.connect(this.sortie); source.start();
      return { source, f, g };
    };
    const air = ctx.createBufferSource(); air.buffer = this.bruit; air.loop = true;
    this.vent = boucle(air, 'bandpass', 500);
    const osc = ctx.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = 70;
    this.moteur = boucle(osc, 'lowpass', 420);
    const corde = ctx.createOscillator(); corde.type = 'triangle'; corde.frequency.value = 90;
    this.corde = boucle(corde, 'lowpass', 900);
  }

  couper(oui) {
    this.coupe = oui;
    if (this.ctx) this.sortie.gain.setTargetAtTime(oui ? 0 : this.volume, this.ctx.currentTime, 0.02);
  }

  pause(oui) {
    if (this.ctx) (oui ? this.ctx.suspend() : this.ctx.resume()).catch(() => {});
  }

  // Une note qui glisse d'une hauteur à une autre
  _note(type, de, vers, duree, force, retard = 0) {
    const t = this.ctx.currentTime + retard, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(de, t);
    o.frequency.exponentialRampToValueAtTime(vers, t + duree);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(force, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
    o.connect(g); g.connect(this.sortie);
    o.start(t); o.stop(t + duree + 0.02);
  }

  _souffle(de, vers, duree, force) {
    const t = this.ctx.currentTime, s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.bruit; s.loop = true;
    f.type = 'lowpass';
    f.frequency.setValueAtTime(de, t); f.frequency.exponentialRampToValueAtTime(vers, t + duree);
    g.gain.setValueAtTime(force, t); g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
    s.connect(f); f.connect(g); g.connect(this.sortie);
    s.start(t); s.stop(t + duree + 0.02);
  }

  jouer(nom, d = {}) {
    if (!this.ctx || this.coupe || this.ctx.state !== 'running') return;
    const force = SZ.borner((d.force || 5) / 14, 0.2, 1);
    switch (nom) {
      case 'lancer': this._note('triangle', 160, 780, 0.28, 0.5); this._souffle(3200, 300, 0.55, 0.45); break;
      case 'rebond': this._note('sine', 170, 60, 0.18, 0.7 * force); this._souffle(700, 150, 0.16, 0.3 * force); break;
      case 'choc': this._note('triangle', 420, 130, 0.22, 0.5 * force); this._note('sine', 900, 1500, 0.16, 0.16, 0.05); break;
      case 'piece': {
        // Les pièces attrapées à la suite montent la gamme
        const t = this.ctx.currentTime;
        this.suite = t - this.dernierePiece < 0.8 ? Math.min(this.suite + 1, 9) : 0;
        this.dernierePiece = t;
        const f = 880 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16, 19, 21][this.suite] / 12);
        this._note('sine', f, f, 0.09, 0.28); this._note('sine', f * 1.5, f * 1.5, 0.2, 0.24, 0.06);
        break;
      }
      case 'anneau': [523, 659, 784, 1047].forEach((f, i) => this._note('triangle', f, f, 0.22, 0.26, i * 0.055)); break;
      case 'eclair': this._note('sawtooth', 220, 1500, 0.4, 0.2); this._souffle(600, 5000, 0.4, 0.3); break;
      case 'orage': this._souffle(420, 60, 1.1, 0.9); this._note('sawtooth', 75, 40, 0.8, 0.25); break;
      case 'decor': [392, 587].forEach((f, i) => this._note('sine', f, f, 0.4, 0.2, i * 0.14)); break;
      case 'achat': [523, 784, 1047, 1568].forEach((f, i) => this._note('square', f, f, 0.14, 0.1, i * 0.07)); break;
      case 'record': [523, 523, 659, 784, 1047].forEach((f, i) => this._note('triangle', f, f, i === 4 ? 0.6 : 0.16, 0.3, i * 0.12)); break;
      case 'fin': [392, 330, 392].forEach((f, i) => this._note('triangle', f, f, 0.24, 0.24, i * 0.13)); break;
      case 'bouton': this._note('sine', 520, 700, 0.07, 0.2); break;
    }
  }

  // Appelé à chaque image : vent selon la vitesse, moteur, corde qui se tend
  suivre(jeu) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, a = jeu.avion, vol = jeu.etat === 'vol';
    const v = vol ? Math.hypot(a.vx, a.vy, a.vz) : 0;
    this.vent.g.gain.setTargetAtTime(vol && !a.auSol ? Math.min(0.3, v * 0.006) : 0, t, 0.1);
    this.vent.f.frequency.setTargetAtTime(300 + v * 22, t, 0.1);
    this.moteur.g.gain.setTargetAtTime(vol && jeu.moteurActif ? 0.13 : 0, t, 0.06);
    this.moteur.source.frequency.setTargetAtTime(60 + v * 1.4, t, 0.1);
    this.corde.g.gain.setTargetAtTime(jeu.etat === 'vise' && jeu.puissance > 0.05 ? 0.1 : 0, t, 0.05);
    this.corde.source.frequency.setTargetAtTime(80 + jeu.puissance * 150, t, 0.04);
  }
};
