// 365aldia.com — schede generiche (ARIA tabs). Nessuna libreria, nessuna richiesta di rete.
// Attiva ogni [role="tablist"] ancora nascosto (landing.js ne attiva solo il primo della pagina).
// Senza JavaScript la lista resta nascosta e i pannelli si vedono uno sotto l'altro.
(function () {
  'use strict';
  var doc = document;

  function attiva(lista) {
    var tabs = Array.prototype.slice.call(lista.querySelectorAll('[role="tab"]'));
    if (!tabs.length) return null;
    var elegir = function (i, foco) {
      tabs.forEach(function (t, j) {
        var sel = i === j;
        t.setAttribute('aria-selected', sel ? 'true' : 'false');
        t.tabIndex = sel ? 0 : -1;
        var p = doc.getElementById(t.getAttribute('aria-controls'));
        if (p) p.hidden = !sel;
      });
      if (foco) tabs[i].focus();
    };
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { elegir(i, false); });
      t.addEventListener('keydown', function (ev) {
        var n = tabs.length, k = ev.key;
        if (k === 'ArrowRight') elegir((i + 1) % n, true);
        else if (k === 'ArrowLeft') elegir((i - 1 + n) % n, true);
        else if (k === 'Home') elegir(0, true);
        else if (k === 'End') elegir(n - 1, true);
        else return;
        ev.preventDefault();
      });
    });
    lista.hidden = false;
    elegir(0, false);
    return elegir;
  }

  doc.querySelectorAll('[role="tablist"]').forEach(function (lista) {
    if (lista.hidden) attiva(lista);
  });

  // Schede della sezione «In più»: i link del menu (#documentos, #compartir, #mapa) aprono la scheda giusta.
  doc.querySelectorAll('[role="tablist"][data-schede]').forEach(function (lista) {
    var sez = lista.closest('section');
    if (sez) sez.classList.add('sch-attive');
    var tabs = Array.prototype.slice.call(lista.querySelectorAll('[role="tab"]'));
    var perId = function (id) {
      for (var i = 0; i < tabs.length; i++) if (tabs[i].getAttribute('aria-controls') === id) return tabs[i];
      return null;
    };
    // click() passa dal gestore che ha attivato la lista (questo file o landing.js): stesso risultato.
    var apri = function (id) { var t = perId(id); if (t && t.getAttribute('aria-selected') !== 'true') t.click(); return t; };
    doc.querySelectorAll('a[href^="#"]').forEach(function (a) {
      var id = a.getAttribute('href').slice(1);
      if (perId(id)) a.addEventListener('click', function () { apri(id); });
    });
    var daHash = function () {
      var id = decodeURIComponent(location.hash.slice(1));
      var t = id && apri(id);
      if (t) doc.getElementById(id).scrollIntoView();
    };
    window.addEventListener('hashchange', daHash);
    if (location.hash) daHash();
  });
})();
