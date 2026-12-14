// 365aldia.com/ (e /ayuda/) — sceglie la lingua: prima quella ricordata (localStorage, nessun cookie), poi la prima
// lingua del browser fra quelle attive (data-idiomas), ALTRIMENTI L'INGLESE (decisione di Stefano 14/12/2026).
// Il portoghese spento cade sullo spagnolo; acceso, porta al portoghese.
(function () {
  'use strict';

  function elegirIdioma(activos, guardado, prefs) {
    if (activos.indexOf(guardado) >= 0) return guardado;
    for (var i = 0; i < prefs.length; i++) {
      var c = String(prefs[i]).slice(0, 2).toLowerCase();
      if (activos.indexOf(c) >= 0) return c;
      if (c === 'pt' && activos.indexOf('es') >= 0) return 'es'; // portoghese spento: spagnolo, non la lingua dopo
    }
    return activos.indexOf('en') >= 0 ? 'en' : activos[0];
  }

  if (typeof module !== 'undefined' && module.exports) { module.exports = { elegirIdioma: elegirIdioma }; return; }

  var activos = (document.documentElement.getAttribute('data-idiomas') || 'en').split(',');
  var guardado = null;
  try { guardado = localStorage.getItem('idioma'); } catch (e) { /* niente */ }
  var prefs = navigator.languages || [navigator.language || 'en'];
  var sufijo = document.documentElement.getAttribute('data-sufijo') || ''; // /ayuda/ → curso/
  location.replace('/' + elegirIdioma(activos, guardado, prefs) + '/' + sufijo);
})();
