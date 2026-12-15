// 365aldia.com — landing. Nessun cookie, nessuna richiesta a terzi. localStorage solo per ricordare la lingua scelta.
(function () {
  'use strict';

  // Data locale del visitatore come «AAAA-MM-GG».
  function fechaLocal(d) {
    var m = d.getMonth() + 1, g = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (g < 10 ? '0' : '') + g;
  }
  // L'offerta vale fino al giorno «hasta» compreso.
  function ofertaVigente(hoy, hasta) { return hoy <= hasta; }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { fechaLocal: fechaLocal, ofertaVigente: ofertaVigente };
    return;
  }

  var doc = document;
  doc.documentElement.classList.add('js');

  // 1. Offerta di lancio: sparisce da sola con la data del visitatore.
  var hoy = fechaLocal(new Date());
  doc.querySelectorAll('[data-hasta]').forEach(function (el) {
    if (!ofertaVigente(hoy, el.getAttribute('data-hasta'))) el.remove();
  });

  // 2. Lingua scelta: ricordata solo in questo browser.
  doc.querySelectorAll('[data-idioma]').forEach(function (a) {
    a.addEventListener('click', function () {
      try { localStorage.setItem('idioma', a.getAttribute('data-idioma')); } catch (e) { /* niente */ }
    });
  });

  // 3. Schede per persona (ARIA tabs), solo quelle di «Per chi». Senza JavaScript i pannelli restano tutti visibili.
  //    Le altre liste di schede della pagina (es. «In più») le accende /recursos/schede.js.
  var lista = doc.querySelector('#para-quien [role="tablist"]');
  if (lista) {
    var tabs = Array.prototype.slice.call(lista.querySelectorAll('[role="tab"]'));
    var elegir = function (i, foco) {
      tabs.forEach(function (t, j) {
        var sel = i === j;
        t.setAttribute('aria-selected', sel ? 'true' : 'false');
        t.tabIndex = sel ? 0 : -1;
        doc.getElementById(t.getAttribute('aria-controls')).hidden = !sel;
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
  }

  // 4. Mensile / annuale: un solo interruttore per tutti i piani, predefinito «mensile».
  var periodo = doc.querySelector('.periodo');
  if (periodo) {
    var zona = periodo.closest('section');
    var botones = periodo.querySelectorAll('button');
    var usar = function (p) {
      botones.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-periodo') === p ? 'true' : 'false'); });
      zona.querySelectorAll('.v-mes').forEach(function (el) { el.hidden = p !== 'mes'; });
      zona.querySelectorAll('.v-anio').forEach(function (el) { el.hidden = p !== 'anio'; });
    };
    botones.forEach(function (b) { b.addEventListener('click', function () { usar(b.getAttribute('data-periodo')); }); });
    periodo.hidden = false;
    usar('mes');
  }

  // 4b. «▶ Ver la presentación»: avvia il video dell'hero (senza JavaScript il link porta al video).
  var vp = doc.getElementById('video-pres');
  doc.querySelectorAll('[data-ver-presentacion]').forEach(function (a) {
    a.addEventListener('click', function (ev) {
      if (!vp) return;
      ev.preventDefault();
      var r = vp.getBoundingClientRect();
      if (r.top < 0 || r.bottom > innerHeight) vp.scrollIntoView({ block: 'center' });
      var p = vp.play(); if (p && p.catch) p.catch(function () { /* la persona toccherà play */ });
    });
  });

  // 4c. Le due notifiche d'esempio spariscono al primo tocco sulla demo (dentro l'iframe: la pagina perde il fuoco).
  var zonaDemo = doc.querySelector('.zona-demo');
  if (zonaDemo) {
    var quitar = function () { zonaDemo.classList.add('tocada'); };
    zonaDemo.addEventListener('pointerdown', quitar, { once: true });
    window.addEventListener('blur', function () {
      setTimeout(function () { if (doc.activeElement && doc.activeElement.tagName === 'IFRAME') quitar(); }, 0);
    });
  }

  // 4d. Link verso una domanda <details> (es. «Perché?» del Pro): la apre. Al tocco, all'hashchange e all'arrivo con #id.
  var apriDomanda = function (id) {
    var d = id ? doc.getElementById(id) : null;
    if (d && d.tagName === 'DETAILS') d.open = true;
  };
  doc.querySelectorAll('a[href*="#"]').forEach(function (a) {
    a.addEventListener('click', function () {
      if (a.pathname === location.pathname && a.hash) apriDomanda(decodeURIComponent(a.hash.slice(1)));
    });
  });
  window.addEventListener('hashchange', function () { apriDomanda(decodeURIComponent(location.hash.slice(1))); });
  if (location.hash) apriDomanda(decodeURIComponent(location.hash.slice(1)));

  // 4e. Menu del telefono e del tablet (pulsante a tre righe): apre e chiude il pannello dell'header, con voci,
  //     lingue e pulsanti. Si chiude al tocco di un link dell'header e con Esc (il fuoco torna al pulsante).
  //     Senza JavaScript il pulsante resta nascosto e le lingue restano visibili nell'header.
  doc.querySelectorAll('.menu-btn').forEach(function (b) {
    var barra = b.closest('.barra');
    var apri = function (si) { barra.classList.toggle('aperto', si); b.setAttribute('aria-expanded', si ? 'true' : 'false'); };
    b.hidden = false;
    b.addEventListener('click', function () { apri(b.getAttribute('aria-expanded') !== 'true'); });
    barra.querySelectorAll('a').forEach(function (a) { a.addEventListener('click', function () { apri(false); }); });
    doc.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && barra.classList.contains('aperto')) { apri(false); b.focus(); }
    });
    // finestra allargata oltre il menu a tre righe (es. tablet girato): il pannello si chiude
    if (window.matchMedia) {
      var largo = window.matchMedia('(min-width: 1280px)');
      var seLargo = function () { if (largo.matches) apri(false); };
      if (largo.addEventListener) largo.addEventListener('change', seLargo); else if (largo.addListener) largo.addListener(seLargo);
    }
  });

  // 5. Demo vera: parte da sola DOPO il primo disegno (load + momento libero). Prima si vede il segnaposto
  //    statico identico (stesse misure 393×852: nessuno spostamento). L'iframe appare solo quando è pronto.
  var pantalla = doc.querySelector('.pantalla[data-demo-src]');
  var pantallaEl = pantalla;
  if (pantalla) {
    var iframe = null;
    // Larghezza logica sempre 393 (come /demo/); altezza logica = quella che c'è, così in orizzontale l'app
    // si adatta a uno schermo più basso invece di essere schiacciata.
    var escalar = function () {
      if (!iframe) return;
      var k = pantalla.clientWidth / 393;
      iframe.style.height = Math.round(pantalla.clientHeight / k) + 'px';
      iframe.style.transform = 'scale(' + k + ')';
    };
    // pantalla: una delle schermate che la demo accetta dalla sua radice (?pantalla=compartido…)
    var PANTALLAS = ['inicio', 'compartido', 'guardados', 'mapa', 'empleados', 'ajustes', 'curso-video'];
    var srcCon = function (pantalla) {
      var src = pantallaEl.getAttribute('data-demo-src');
      return PANTALLAS.indexOf(pantalla) >= 0 ? src + '&pantalla=' + pantalla : src;
    };
    var cargar = function (pant) {
      var p = typeof pant === 'string' ? pant : '';
      if (iframe) { if (p) { pantallaEl.classList.remove('lista'); iframe.src = srcCon(p); } return; }
      iframe = doc.createElement('iframe');
      iframe.title = pantalla.getAttribute('data-demo-titulo');
      iframe.setAttribute('loading', 'eager');
      iframe.addEventListener('load', function () { pantalla.classList.add('lista'); });
      iframe.src = srcCon(p);
      pantalla.appendChild(iframe);
      escalar();
      if (window.ResizeObserver) new ResizeObserver(escalar).observe(pantalla);
      else window.addEventListener('resize', escalar);
    };
    var cuandoLibre = function () {
      if (window.requestIdleCallback) window.requestIdleCallback(cargar, { timeout: 3000 });
      else setTimeout(cargar, 1);
    };
    var modo = pantalla.getAttribute('data-demo-carga') || 'auto';
    var cuandoVisible = function (fn) {
      if (!window.IntersectionObserver) return fn();
      var io = new IntersectionObserver(function (es) {
        if (es.some(function (x) { return x.isIntersecting; })) { io.disconnect(); fn(); }
      });
      io.observe(pantalla);
    };
    var alPrimerGesto = function (fn) {
      var evs = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'scroll'];
      var una = function () { evs.forEach(function (n) { window.removeEventListener(n, una, true); }); fn(); };
      evs.forEach(function (n) { window.addEventListener(n, una, { capture: true, passive: true }); });
    };
    var empezar = function () {
      if (modo === 'nunca') return;
      if (modo === 'visible') return cuandoVisible(cuandoLibre);
      if (modo === 'gesto') return alPrimerGesto(cuandoLibre);
      cuandoLibre();
    };
    // Chi tocca «Pruébala aquí» o «Verlo en la demo» la vuole subito.
    doc.querySelectorAll('a[href="#demo"]').forEach(function (a) {
      a.addEventListener('click', function () { cargar(a.getAttribute('data-demo-pantalla') || ''); });
    });
    if (doc.readyState === 'complete') empezar();
    else window.addEventListener('load', empezar);
  }
})();
