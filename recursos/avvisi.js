// 365aldia.com — «Prova tu: scegli la data». Nessuna libreria, nessuna richiesta di rete, nessun cookie.
// Legge la lingua da <html lang> (it, es, en). Senza JavaScript resta l'esempio fisso scritto nell'HTML.
(function () {
  'use strict';

  var TESTI = {
    it: {
      cosa: 'Il certificato antincendio',
      tra: function (n) { return 'scade tra ' + n + ' giorni'; },
      oggi: 'scade oggi',
      da: function (n) { return 'è scaduto da ' + n + ' giorni'; },
      annuncio: function (a, b, c) { return 'Avvisi: ' + a + ', ' + b + ' e ' + c + ', poi ogni settimana.'; }
    },
    es: {
      cosa: 'Licencia de funcionamiento',
      tra: function (n) { return 'vence en ' + n + ' días'; },
      oggi: 'vence hoy',
      da: function (n) { return 'venció hace ' + n + ' días'; },
      annuncio: function (a, b, c) { return 'Avisos: ' + a + ', ' + b + ' y ' + c + ', luego cada semana.'; }
    },
    en: {
      cosa: 'Business license',
      tra: function (n) { return 'expires in ' + n + ' days'; },
      oggi: 'expires today',
      da: function (n) { return 'expired ' + n + ' days ago'; },
      annuncio: function (a, b, c) { return 'Reminders: ' + a + ', ' + b + ' and ' + c + ', then every week.'; }
    }
  };

  // «AAAA-MM-GG» -> Date locale a mezzanotte (niente fusi orari). null se non valida.
  function leggiData(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
    if (!m) return null;
    var a = +m[1], me = +m[2] - 1, g = +m[3];
    if (a < 1900 || a > 2200) return null;
    var d = new Date(a, me, g);
    return d.getFullYear() === a && d.getMonth() === me && d.getDate() === g ? d : null;
  }
  function piuGiorni(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function iso(d) {
    var m = d.getMonth() + 1, g = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (g < 10 ? '0' : '') + g;
  }
  function testoAvviso(t, n) {
    var corpo = n < 0 ? t.tra(-n) : n === 0 ? t.oggi : t.da(n);
    return t.cosa + ' ' + corpo;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { leggiData: leggiData, piuGiorni: piuGiorni, iso: iso, testoAvviso: testoAvviso, TESTI: TESTI };
    return;
  }

  var radice = document.querySelector('[data-av]');
  if (!radice) return;
  var campo = radice.querySelector('.av-campo');
  var annuncio = radice.querySelector('.av-annuncio');
  var schermo = radice.querySelector('.av-schermo');
  if (!campo || !annuncio || !schermo) return;

  var lingua = (document.documentElement.lang || 'es').slice(0, 2).toLowerCase();
  var t = TESTI[lingua] || TESTI.es;
  var fmt = function (opz) {
    try { return new Intl.DateTimeFormat(lingua, opz); } catch (e) { return new Intl.DateTimeFormat('es', opz); }
  };
  var corta = fmt({ day: 'numeric', month: 'short' });
  var lunga = fmt({ day: 'numeric', month: 'short', year: 'numeric' });
  var notifica = fmt({ weekday: 'short', day: 'numeric', month: 'short', hour: lingua === 'en' ? 'numeric' : '2-digit', minute: '2-digit' });

  var timerAnnuncio = null;

  function aggiorna(annuncia) {
    var scad = leggiData(campo.value);
    if (!scad) return; // data incompleta o non valida: resta l'ultima mostrata

    radice.querySelectorAll('time[data-av-giorni]').forEach(function (el) {
      var n = +el.getAttribute('data-av-giorni');
      var d = piuGiorni(scad, n);
      if (el.closest('.av-notifica')) {
        var ore8 = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 8, 0);
        el.setAttribute('datetime', iso(d) + 'T08:00');
        el.textContent = notifica.format(ore8);
      } else {
        el.setAttribute('datetime', iso(d));
        el.textContent = corta.format(d);
      }
    });
    radice.querySelectorAll('[data-av-testo]').forEach(function (el) {
      el.textContent = testoAvviso(t, +el.getAttribute('data-av-testo'));
    });

    // Le notifiche «arrivano» di nuovo solo quando si cambia la data (ferme con movimento ridotto, vedi CSS).
    if (annuncia) {
      schermo.classList.remove('av-nuovo');
      void schermo.offsetWidth;
      schermo.classList.add('av-nuovo');
    }

    var frase = t.annuncio(corta.format(piuGiorni(scad, -30)), corta.format(piuGiorni(scad, -7)), lunga.format(scad));
    clearTimeout(timerAnnuncio);
    if (annuncia) {
      // Piccola attesa: chi scrive la data a tastiera sente solo la frase finale.
      timerAnnuncio = setTimeout(function () { annuncio.textContent = frase; }, 500);
    } else {
      annuncio.textContent = frase;
    }
  }

  radice.classList.add('av-attivo');
  aggiorna(false);
  campo.addEventListener('input', function () { aggiorna(true); });
  campo.addEventListener('change', function () { aggiorna(true); });
})();
