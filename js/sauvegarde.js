/* La sauvegarde dans le navigateur (localStorage).
   Si elle est interdite (navigation privée...), le jeu continue sans elle. */

window.SZ = window.SZ || {};

SZ.sauvegarde = {
  CLE: 'sky-zappy-sauvegarde',
  lire() {
    try { return JSON.parse(localStorage.getItem(this.CLE)); } catch (_) { return null; }
  },
  ecrire(donnees) {
    try { localStorage.setItem(this.CLE, JSON.stringify(donnees)); } catch (_) { /* tant pis, on joue quand même */ }
  },
};
