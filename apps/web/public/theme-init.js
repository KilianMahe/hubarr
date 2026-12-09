// SPDX-License-Identifier: AGPL-3.0-or-later
// Avant le premier rendu : reporte sur <html> la variante clair/sombre à
// afficher, pour que `/api/theme.css` pose le bon fond sans attendre la SPA.
// Le mode « auto » est résolu ici d'après `prefers-color-scheme` : l'attribut
// porte toujours la variante affichée. Script classique et synchrone, servi
// comme fichier (la CSP refuse les scripts inline). La clé reprend
// THEME_MODE_STORAGE_KEY (@hubarr/shared).
(function () {
  try {
    var mode = window.localStorage.getItem('hubarr.theme-mode');
    if (mode === 'auto') {
      var light =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-color-scheme: light)').matches;
      mode = light ? 'light' : 'dark';
    }
    if (mode === 'dark' || mode === 'light') {
      document.documentElement.setAttribute('data-theme-mode', mode);
    }
  } catch {
    // Stockage indisponible : variante sombre par défaut.
  }
})();
