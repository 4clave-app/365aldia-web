// 365aldia.com/<lingua>/curso/ — lettore unico e indice per capitoli.
// L'indice arriva già scritto nella pagina (si vede anche senza JavaScript); qui:
//  1. un tocco su un video lo mette nel lettore (senza JavaScript il link apre il file);
//  2. l'elenco si rilegge dal sito (lo stesso dell'app): i video pubblicati dopo la build compaiono da soli.
//     Un elenco che non si capisce si ignora: la pagina resta com'è, mai errori.
(function () {
  'use strict';

  function costruirCapitulos(man, idioma) {
    var base = typeof man.base === 'string' ? man.base : '';
    if (base && base.indexOf('https://365aldia.com/') !== 0) return null;
    var caps = {};
    (Array.isArray(man.capitulos) ? man.capitulos : []).forEach(function (c) { if (c && c.n != null) caps[c.n] = c; });
    var grupos = {};
    (Array.isArray(man.videos) ? man.videos : []).forEach(function (v) {
      if (!v || !v.id) return;
      var t = v.titulo || {};
      var f = (v.fuentes || {})[idioma] || {};
      var disp = v.estado === 'disponible' && typeof f.video === 'string';
      var sub = (v.subtitulos || {})[idioma];
      var n = v.capitulo || 0;
      (grupos[n] = grupos[n] || []).push({ id: v.id, n: v.n || 0, titulo: t[idioma] || t.es || v.id, dur: v.duracion || 0, disp: disp,
        mp4: disp ? base + f.video : '', vtt: disp && sub ? base + sub : '', portada: disp && f.portada ? base + f.portada : '' });
    });
    return Object.keys(grupos).map(Number).sort(function (a, b) { return a - b; }).map(function (n) {
      var t = (caps[n] && caps[n].titulo) || {};
      return { n: n, titulo: t[idioma] || t.es || '', videos: grupos[n].sort(function (a, b) { return a.n - b.n; }) };
    });
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { costruirCapitulos: costruirCapitulos }; return; }

  var indice = document.querySelector('.indice');
  var lector = document.getElementById('lector');
  var titulo = document.getElementById('lector-titulo');
  if (!indice) return;
  var d = indice.dataset;

  function dur(s) {
    s = Math.round(s || 0);
    return s >= 60 ? d.min.replace('{m}', Math.floor(s / 60)).replace('{s}', s % 60) : d.seg.replace('{s}', s);
  }

  function poner(a) {
    if (!lector) return;
    lector.pause();
    while (lector.firstChild) lector.removeChild(lector.firstChild);
    var src = document.createElement('source');
    src.src = a.getAttribute('data-mp4'); src.type = 'video/mp4';
    lector.appendChild(src);
    var vtt = a.getAttribute('data-vtt');
    if (vtt) {
      var tr = document.createElement('track');
      tr.kind = 'subtitles'; tr.src = vtt; tr.srclang = d.idioma; tr.label = d.subtitulos; tr.default = true;
      lector.appendChild(tr);
    }
    lector.poster = a.getAttribute('data-poster') || d.poster;
    lector.load();
    var p = lector.play(); if (p && p.catch) p.catch(function () { /* il tocco su play lo farà la persona */ });
    if (titulo) titulo.textContent = a.getAttribute('data-titulo');
    indice.querySelectorAll('a.item').forEach(function (x) { x.removeAttribute('aria-current'); });
    a.setAttribute('aria-current', 'true');
    if (lector.getBoundingClientRect().top < 0 || lector.getBoundingClientRect().bottom > innerHeight) lector.scrollIntoView({ block: 'center' });
  }

  indice.addEventListener('click', function (ev) {
    var a = ev.target.closest('a.item');
    if (!a || !lector) return;
    ev.preventDefault();
    poner(a);
  });

  function pintar(capitulos) {
    var actual = (indice.querySelector('a.item[aria-current="true"]') || {}).dataset;
    var frag = document.createDocumentFragment();
    capitulos.forEach(function (c) {
      var sec = document.createElement('section'); sec.className = 'capitulo';
      var h = document.createElement('h2');
      h.textContent = d.capitulo.replace('{n}', c.n) + (c.titulo ? ' · ' + c.titulo : '');
      var ol = document.createElement('ol');
      c.videos.forEach(function (v) {
        var li = document.createElement('li');
        var it = document.createElement(v.disp ? 'a' : 'span');
        it.className = v.disp ? 'item' : 'item pronto';
        var t = document.createElement('span'); t.className = 't'; t.textContent = v.titulo;
        var du = document.createElement('span'); du.className = 'dur'; du.textContent = v.disp ? dur(v.dur) : d.pronto;
        it.appendChild(t); it.appendChild(du);
        if (v.disp) {
          it.href = v.mp4;
          it.setAttribute('data-mp4', v.mp4); it.setAttribute('data-vtt', v.vtt); it.setAttribute('data-titulo', v.titulo);
          it.setAttribute('data-poster', v.id === 'presentacion' ? d.posterPres : (v.portada || d.poster));
          if (actual && actual.mp4 === v.mp4) it.setAttribute('aria-current', 'true');
        }
        li.appendChild(it); ol.appendChild(li);
      });
      sec.appendChild(h); sec.appendChild(ol); frag.appendChild(sec);
    });
    indice.textContent = '';
    indice.appendChild(frag);
  }

  if (window.fetch && d.manifest) {
    fetch(d.manifest, { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (man) {
      if (!man || man.formato !== 1 || man.generado === d.generado) return;
      var caps = costruirCapitulos(man, d.idioma);
      if (caps && caps.length) { pintar(caps); d.generado = man.generado; }
    }).catch(function () { /* senza rete o elenco rotto: resta l'indice della pagina */ });
  }
})();
