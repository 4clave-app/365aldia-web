// 365aldia.com/ — sceglie la lingua: prima quella ricordata (localStorage, nessun cookie), poi quella del browser,
// altrimenti l'inglese (decisione di Stefano 14/12/2026). Solo fra le lingue attive (data-idiomas): il portoghese spento cade sullo spagnolo.
(function () {
  'use strict';
  var activos = (document.documentElement.getAttribute('data-idiomas') || 'es').split(',');
  var elegido = null;
  try { elegido = localStorage.getItem('idioma'); } catch (e) { /* niente */ }
  if (activos.indexOf(elegido) < 0) {
    elegido = null;
    var prefs = navigator.languages || [navigator.language || 'es'];
    for (var i = 0; i < prefs.length && !elegido; i++) {
      var c = String(prefs[i]).slice(0, 2).toLowerCase();
      if (activos.indexOf(c) >= 0) elegido = c;
      else if (c === 'pt') elegido = 'es'; // portoghese spento: spagnolo, non la lingua dopo
    }
  }
  var sufijo = document.documentElement.getAttribute('data-sufijo') || ''; // /ayuda/ → curso/
  location.replace('/' + (elegido || (activos.indexOf('en') >= 0 ? 'en' : 'es')) + '/' + sufijo);
})();
