/* 365aldia.com/descargar — sin cookies, sin analítica, sin servicios externos.
 * Lee window.DESCARGAR_CONFIG (config.js). No guarda nada en el navegador. */
(function () {
  'use strict';

  var TEXTOS = {
    es: {
      titulo: 'Descarga 365AlDia',
      lema: 'Todos tus vencimientos, siempre al día.',
      pronto: 'Muy pronto en Google Play y App Store.',
      prontoPlay: 'Muy pronto en Google Play.',
      prontoApple: 'Muy pronto en App Store.',
      elige: 'Descárgala en tu tienda:',
      yendoPlay: 'Te llevamos a Google Play…',
      yendoApple: 'Te llevamos a la App Store…',
      siNo: 'Si no se abre, toca la insignia.',
      altPlay: 'Disponible en Google Play',
      altApple: 'Descárgalo en el App Store',
      privacidad: 'Política de Privacidad',
      terminos: 'Términos y Condiciones',
      eliminar: 'Eliminar cuenta',
      pagina: 'Descarga 365AlDia — 365AlDia'
    },
    it: {
      titulo: 'Scarica 365AlDia',
      lema: 'Tutte le tue scadenze, sempre in regola.',
      pronto: 'Presto su Google Play e App Store.',
      prontoPlay: 'Presto su Google Play.',
      prontoApple: 'Presto su App Store.',
      elige: 'Scaricala dal tuo store:',
      yendoPlay: 'Ti stiamo portando su Google Play…',
      yendoApple: 'Ti stiamo portando su App Store…',
      siNo: 'Se non si apre, tocca il badge.',
      altPlay: 'Disponibile su Google Play',
      altApple: 'Scarica su App Store',
      privacidad: 'Informativa sulla privacy (in spagnolo)',
      terminos: 'Termini e condizioni (in spagnolo)',
      eliminar: 'Eliminare l’account (in spagnolo)',
      pagina: 'Scarica 365AlDia — 365AlDia'
    },
    en: {
      titulo: 'Download 365AlDia',
      lema: 'All your expiry dates, always up to date.',
      pronto: 'Coming soon to Google Play and the App Store.',
      prontoPlay: 'Coming soon to Google Play.',
      prontoApple: 'Coming soon to the App Store.',
      elige: 'Get it from your store:',
      yendoPlay: 'Taking you to Google Play…',
      yendoApple: 'Taking you to the App Store…',
      siNo: 'If nothing opens, tap the badge.',
      altPlay: 'Get it on Google Play',
      altApple: 'Download on the App Store',
      privacidad: 'Privacy Policy (in Spanish)',
      terminos: 'Terms and Conditions (in Spanish)',
      eliminar: 'Delete your account (in Spanish)',
      pagina: 'Download 365AlDia — 365AlDia'
    }
  };

  /* Primera lengua del navegador que conocemos; si ninguna, español. */
  function elegirIdioma(lenguas) {
    for (var i = 0; lenguas && i < lenguas.length; i++) {
      var p = String(lenguas[i] || '').toLowerCase().slice(0, 2);
      if (Object.prototype.hasOwnProperty.call(TEXTOS, p)) return p;
    }
    return 'es';
  }

  /* 'android', 'ios' u 'otro'. El iPad reciente dice ser un Mac: lo reconocemos por la pantalla táctil. */
  function elegirSistema(ua, plataforma, toques) {
    ua = String(ua || '');
    if (/Android/i.test(ua)) return 'android';
    if (/iPhone|iPad|iPod/.test(ua)) return 'ios';
    if ((plataforma === 'MacIntel' || /Macintosh/.test(ua)) && Number(toques) > 1) return 'ios';
    return 'otro';
  }

  function urlPlayValida(u) {
    return typeof u === 'string' && /^https:\/\/play\.google\.com\/store\/apps\/details\?id=[A-Za-z0-9._]+$/.test(u);
  }

  function urlAppleValida(u) {
    return typeof u === 'string' && /^https:\/\/apps\.apple\.com\/([a-z]{2}\/)?app\/([a-z0-9-]+\/)?id[0-9]+(\?[^\s]*)?$/.test(u);
  }

  /* Decide qué muestra la página. Función pura: se prueba sin navegador. */
  function decidir(config, sistema, sinRedireccion) {
    config = config || {};
    var publicada = config.publicada === true;
    var play = publicada && urlPlayValida(config.googlePlay) ? config.googlePlay : null;
    var apple = publicada && urlAppleValida(config.appStore) ? config.appStore : null;
    var ir = null;
    if (!sinRedireccion) {
      if (sistema === 'android' && play) ir = play;
      if (sistema === 'ios' && apple) ir = apple;
    }
    var tiendas = [];
    if (sistema === 'android') {
      if (play) tiendas.push('play');
    } else if (sistema === 'ios') {
      if (apple) tiendas.push('apple');
    } else {
      /* Apple pide la App Store en primer lugar en una fila de insignias. */
      if (apple) tiendas.push('apple');
      if (play) tiendas.push('play');
    }
    var pronto = null;
    if (!play && !apple) pronto = 'pronto';
    else if (!play && sistema !== 'ios') pronto = 'prontoPlay';
    else if (!apple && sistema !== 'android') pronto = 'prontoApple';
    return { play: play, apple: apple, ir: ir, pronto: pronto, tiendas: tiendas };
  }

  function insignia(tienda, idioma, d, t) {
    var a = document.createElement('a');
    var img = document.createElement('img');
    a.className = 'insignia';
    if (tienda === 'apple') {
      a.href = d.apple;
      img.src = 'insignias/app-store.' + idioma + '.svg';
      img.alt = t.altApple;
    } else {
      a.href = d.play;
      img.src = 'insignias/google-play.' + idioma + '.png';
      img.alt = t.altPlay;
    }
    a.appendChild(img);
    return a;
  }

  function texto(id, valor) {
    var el = document.getElementById(id);
    if (el) el.textContent = valor;
  }

  function iniciar() {
    var nav = window.navigator || {};
    var idioma = elegirIdioma(nav.languages && nav.languages.length ? nav.languages : [nav.language]);
    var sistema = elegirSistema(nav.userAgent, nav.platform, nav.maxTouchPoints);
    var sinRedireccion = /(^|[?&])todas(=|&|$)/.test(window.location.search);
    var d = decidir(window.DESCARGAR_CONFIG, sistema, sinRedireccion);
    var t = TEXTOS[idioma];

    document.documentElement.lang = idioma;
    document.title = t.pagina;
    texto('titulo', t.titulo);
    texto('lema', t.lema);
    texto('pie-privacidad', t.privacidad);
    texto('pie-terminos', t.terminos);
    texto('pie-eliminar', t.eliminar);
    texto('pronto', d.pronto ? t[d.pronto] : '');
    document.getElementById('pronto').hidden = !d.pronto;

    var caja = document.getElementById('insignias');
    while (caja.firstChild) caja.removeChild(caja.firstChild);
    for (var i = 0; i < d.tiendas.length; i++) caja.appendChild(insignia(d.tiendas[i], idioma, d, t));
    caja.hidden = d.tiendas.length === 0;
    texto('elige', d.tiendas.length ? (d.ir ? t.siNo : t.elige) : '');
    document.getElementById('elige').hidden = d.tiendas.length === 0;

    if (d.ir) {
      texto('yendo', d.ir === d.play ? t.yendoPlay : t.yendoApple);
      document.getElementById('yendo').hidden = false;
      window.location.replace(d.ir);
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { TEXTOS: TEXTOS, elegirIdioma: elegirIdioma, elegirSistema: elegirSistema, decidir: decidir, urlPlayValida: urlPlayValida, urlAppleValida: urlAppleValida };
  } else {
    iniciar();
  }
})();
