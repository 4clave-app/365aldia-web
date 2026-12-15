// Pagina /demo/ (demo-web, decisione di Stefano 13/12/2026): selettore es/it/en e cornice di telefono.
// La build web della app (ramo demo-web di 365AlDia, M) va in demo/app/ e riceve la lingua come ?idioma=xx.
// Finché demo/app/index.html non esiste la pagina mostra «muy pronto». Nessun dato esce dal navegador:
// nessuna richiesta fuori da questo sito (CSP connect-src/frame-src 'self').
(function () {
  'use strict';
  var TESTI = {
    es: {
      titulo: 'Prueba 365AlDia sin instalar nada',
      lema: 'Una demo con datos inventados. Lo que cambies se queda solo en este navegador.',
      pronto: 'La demo estará disponible muy pronto.',
      nota: 'En tu teléfono, la app funciona en Android y iPhone, también sin internet.',
      privacidad: 'Política de Privacidad',
      terminos: 'Términos y Condiciones',
      pagina: 'Demo de 365AlDia — 365AlDia'
    },
    it: {
      titulo: 'Prova 365AlDia senza installare niente',
      lema: 'Una demo con dati inventati. Quello che cambi resta solo in questo browser.',
      pronto: 'La demo sarà disponibile molto presto.',
      nota: "Sul tuo telefono, l'app funziona su Android e iPhone, anche senza internet.",
      privacidad: 'Informativa sulla privacy',
      terminos: 'Termini e condizioni',
      pagina: 'Demo di 365AlDia — 365AlDia'
    },
    en: {
      titulo: 'Try 365AlDia without installing anything',
      lema: 'A demo with made-up data. Whatever you change stays only in this browser.',
      pronto: 'The demo will be available very soon.',
      nota: 'On your phone, the app works on Android and iPhone, even without internet.',
      privacidad: 'Privacy Policy',
      terminos: 'Terms and Conditions',
      pagina: '365AlDia demo — 365AlDia'
    }
  };
  var APP = 'app/index.html';
  var disponibile = false;

  function idiomaIniziale() {
    var q = new URLSearchParams(location.search).get('idioma');
    if (q && TESTI[q]) return q;
    var n = (navigator.language || 'es').slice(0, 2).toLowerCase();
    return TESTI[n] ? n : 'es';
  }

  function metti(id, testo) {
    var el = document.getElementById(id);
    if (el) el.textContent = testo;
  }

  function usa(idioma) {
    var t = TESTI[idioma];
    document.documentElement.lang = idioma;
    document.title = t.pagina;
    metti('titulo', t.titulo);
    metti('lema', t.lema);
    metti('pronto', t.pronto);
    metti('nota', t.nota);
    metti('pie-privacidad', t.privacidad);
    metti('pie-terminos', t.terminos);
    // Le pagine legali seguono la lingua scelta (lo spagnolo è la versione valida).
    var suffisso = idioma === 'es' ? '/' : '/' + idioma + '/';
    var pp = document.getElementById('pie-privacidad'), pt = document.getElementById('pie-terminos');
    if (pp) pp.href = '/privacidad' + suffisso;
    if (pt) pt.href = '/terminos' + suffisso;
    var bottoni = document.querySelectorAll('.idiomas button');
    for (var i = 0; i < bottoni.length; i++) {
      bottoni[i].setAttribute('aria-pressed', bottoni[i].getAttribute('data-idioma') === idioma ? 'true' : 'false');
    }
    if (disponibile) document.getElementById('app').src = 'app/?b=388aab95&idioma=' + idioma;
    var u = new URL(location.href);
    u.searchParams.set('idioma', idioma);
    history.replaceState(null, '', u);
  }

  var attuale = idiomaIniziale();
  var bottoni = document.querySelectorAll('.idiomas button');
  for (var i = 0; i < bottoni.length; i++) {
    bottoni[i].addEventListener('click', function (e) {
      attuale = e.currentTarget.getAttribute('data-idioma');
      usa(attuale);
    });
  }
  usa(attuale);

  fetch(APP, { method: 'HEAD', cache: 'no-store' })
    .then(function (r) {
      if (!r.ok) return;
      disponibile = true;
      document.getElementById('pronto').hidden = true;
      var f = document.getElementById('app');
      f.hidden = false;
      f.src = 'app/?b=388aab95&idioma=' + attuale;
    })
    .catch(function () { /* resta «muy pronto» */ });
})();

// Scala: la cornice è sempre 421×880 (schermo 393×852 come l'iPhone); sui telefoni e finestre piccole si rimpicciolisce tutta.
(function () {
  function adatta() {
    var t = document.getElementById('telefono'), c = document.getElementById('contenitore');
    if (!t || !c) return;
    var cs = getComputedStyle(c.parentElement); var dentro = c.parentElement.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); var w = Math.min(dentro, document.documentElement.clientWidth - 24, 421);
    var s = Math.min(1, w / 421);
    t.style.transform = 'scale(' + s + ')';
    c.style.width = (421 * s) + 'px';
    c.style.height = (880 * s + 40) + 'px';
  }
  window.addEventListener('resize', adatta);
  document.addEventListener('DOMContentLoaded', adatta);
  adatta();
})();
