// 365aldia.com — modulo di contatto. Nessuna libreria, nessun cookie.
// Turnstile (Cloudflare) si carica solo quando la persona inizia a usare il modulo.
// Lingua da <html lang> (it, es, en). Senza JavaScript il modulo resta nascosto e compare l'avviso .cnt-senza-js.
(function () {
  'use strict';

  // DA SOSTITUIRE al deploy (vedi NOTE.md): URL del Worker e chiave pubblica del widget Turnstile.
  var ENDPOINT = 'https://contatto.365aldia-worker-contatto.workers.dev/';
  var SITEKEY = '0x4AAAAAAGwxfEr6KCAbUQG9';
  var TURNSTILE_JS = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

  var TESTI = {
    it: {
      nome: 'Scrivi il tuo nome.',
      email: 'Scrivi un\'email valida, così possiamo risponderti.',
      messaggio: 'Scrivi il messaggio.',
      lungo: 'Il messaggio è troppo lungo (massimo 4000 caratteri).',
      invio: 'Invio in corso…',
      attesa: 'Un attimo: stiamo verificando che non sei un robot…',
      ok: 'Messaggio inviato. Ti rispondiamo a ',
      okTitolo: 'Ricevuto.',
      altro: 'Scrivi un altro messaggio',
      verifica: 'Non siamo riusciti a verificare che non sei un robot. Riprova.',
      frequenza: 'Hai inviato molti messaggi di seguito. Riprova tra qualche minuto.',
      rete: 'Il messaggio non è partito. Controlla la connessione e riprova.',
      generico: 'Il messaggio non è partito per un problema nostro. Riprova più tardi.'
    },
    es: {
      nome: 'Escribe tu nombre.',
      email: 'Escribe un correo válido para poder responderte.',
      messaggio: 'Escribe el mensaje.',
      lungo: 'El mensaje es demasiado largo (máximo 4000 caracteres).',
      invio: 'Enviando…',
      attesa: 'Un momento: estamos comprobando que no eres un robot…',
      ok: 'Mensaje enviado. Te respondemos a ',
      okTitolo: 'Recibido.',
      altro: 'Escribir otro mensaje',
      verifica: 'No pudimos comprobar que no eres un robot. Inténtalo de nuevo.',
      frequenza: 'Enviaste muchos mensajes seguidos. Inténtalo dentro de unos minutos.',
      rete: 'El mensaje no salió. Revisa la conexión e inténtalo de nuevo.',
      generico: 'El mensaje no salió por un problema nuestro. Inténtalo más tarde.'
    },
    en: {
      nome: 'Please enter your name.',
      email: 'Please enter a valid email so we can reply.',
      messaggio: 'Please write your message.',
      lungo: 'The message is too long (4000 characters max).',
      invio: 'Sending…',
      attesa: 'One moment: checking that you are not a robot…',
      ok: 'Message sent. We will reply to ',
      okTitolo: 'Received.',
      altro: 'Write another message',
      verifica: 'We could not check that you are not a robot. Please try again.',
      frequenza: 'You sent several messages in a row. Please try again in a few minutes.',
      rete: 'The message was not sent. Check your connection and try again.',
      generico: 'The message was not sent because of a problem on our side. Please try again later.'
    }
  };

  var form = document.getElementById('modulo-contatto');
  if (!form || !window.fetch || !window.Promise) return;
  var lingua = (document.documentElement.lang || 'es').slice(0, 2);
  var T = TESTI[lingua] || TESTI.es;
  if (!TESTI[lingua]) lingua = 'es';

  var campi = {
    nome: form.elements.nome,
    email: form.elements.email,
    messaggio: form.elements.messaggio
  };
  var trappola = form.elements.sitio;
  var bottone = form.querySelector('button[type="submit"]');
  var etichettaBottone = bottone.textContent;
  var esito = form.querySelector('.cnt-esito');
  var scatola = form.querySelector('.cnt-verifica');
  var ricevuta = document.getElementById('cnt-ricevuta');
  var senzaJs = document.querySelector('.cnt-senza-js');

  form.hidden = false;
  if (senzaJs) senzaJs.hidden = true;

  // ---- Turnstile, caricato al primo uso ----
  var token = '';
  var widget = null;
  var caricamento = null;
  var attesaToken = [];

  function consegna(t) {
    token = t || '';
    var lista = attesaToken;
    attesaToken = [];
    lista.forEach(function (fn) { fn(token); });
  }

  function caricaTurnstile() {
    if (caricamento) return caricamento;
    caricamento = new Promise(function (ok, ko) {
      if (window.turnstile) return ok(window.turnstile);
      var s = document.createElement('script');
      s.src = TURNSTILE_JS;
      s.async = true;
      s.onload = function () { window.turnstile ? ok(window.turnstile) : ko(new Error('turnstile')); };
      s.onerror = function () { ko(new Error('turnstile')); };
      document.head.appendChild(s);
    }).then(function (ts) {
      widget = ts.render(scatola, {
        sitekey: SITEKEY,
        action: 'contatto',
        language: lingua,
        theme: 'light',
        size: 'flexible',
        appearance: 'interaction-only',
        callback: function (t) { consegna(t); },
        'expired-callback': function () { token = ''; },
        'error-callback': function () { consegna(''); return true; }
      });
      return ts;
    });
    caricamento.catch(function () { caricamento = null; consegna(''); });
    return caricamento;
  }

  function aspettaToken(ms) {
    if (token) return Promise.resolve(token);
    return new Promise(function (ok) {
      var fatto = false;
      var timer = setTimeout(function () { if (!fatto) { fatto = true; ok(''); } }, ms);
      attesaToken.push(function (t) { if (!fatto) { fatto = true; clearTimeout(timer); ok(t); } });
    });
  }

  function primoUso() {
    form.removeEventListener('focusin', primoUso);
    caricaTurnstile().catch(function () {});
  }
  form.addEventListener('focusin', primoUso);

  // ---- Controllo dei campi ----
  function segnala(nome, testo) {
    var c = campi[nome];
    var err = document.getElementById(c.id + '-err');
    if (testo) {
      c.setAttribute('aria-invalid', 'true');
      err.textContent = testo;
      err.hidden = false;
    } else {
      c.removeAttribute('aria-invalid');
      err.textContent = '';
      err.hidden = true;
    }
  }

  function controlla() {
    var sbagliati = [];
    var n = campi.nome.value.trim();
    var e = campi.email.value.trim();
    var m = campi.messaggio.value.trim();
    segnala('nome', n ? '' : T.nome);
    if (!n) sbagliati.push('nome');
    var emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
    segnala('email', emailOk ? '' : T.email);
    if (!emailOk) sbagliati.push('email');
    segnala('messaggio', !m ? T.messaggio : (m.length > 4000 ? T.lungo : ''));
    if (!m || m.length > 4000) sbagliati.push('messaggio');
    return sbagliati;
  }

  Object.keys(campi).forEach(function (k) {
    campi[k].addEventListener('input', function () {
      if (campi[k].getAttribute('aria-invalid') === 'true') controlla();
    });
  });

  function mostraEsito(testo, tipo) {
    esito.textContent = testo;
    esito.className = 'cnt-esito' + (tipo ? ' cnt-' + tipo : '');
  }

  function occupato(si) {
    bottone.disabled = si;
    bottone.textContent = si ? T.invio : etichettaBottone;
    form.setAttribute('aria-busy', si ? 'true' : 'false');
  }

  function ricomincia() {
    token = '';
    if (widget !== null && window.turnstile) {
      try { window.turnstile.reset(widget); } catch (e) { /* niente */ }
    }
  }

  var MESSAGGI = {
    verifica: 'verifica',
    verifica_non_disponibile: 'verifica',
    troppe_richieste: 'frequenza'
  };

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    if (bottone.disabled) return;
    mostraEsito('', '');
    var sbagliati = controlla();
    if (sbagliati.length) {
      campi[sbagliati[0]].focus();
      return;
    }
    occupato(true);
    caricaTurnstile()
      .then(function () {
        if (!token) mostraEsito(T.attesa, '');
        return aspettaToken(60000);
      })
      .then(function (t) {
        if (!t) throw { codice: 'verifica' };
        mostraEsito('', '');
        return fetch(ENDPOINT, {
          method: 'POST',
          mode: 'cors',
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            nome: campi.nome.value.trim(),
            email: campi.email.value.trim(),
            messaggio: campi.messaggio.value.trim(),
            lingua: lingua,
            token: t,
            sitio: trappola ? trappola.value : ''
          })
        }).then(function (r) {
          return r.json().catch(function () { return {}; }).then(function (j) {
            if (r.ok && j.ok) return j;
            throw { codice: j.errore || 'generico', campi: j.campi };
          });
        }, function () { throw { codice: 'rete' }; });
      })
      .then(function () {
        var email = campi.email.value.trim();
        form.reset();
        ricomincia();
        occupato(false);
        form.hidden = true;
        ricevuta.querySelector('.cnt-ricevuta-testo').textContent = T.ok + email + '.';
        ricevuta.hidden = false;
        ricevuta.focus();
      })
      .catch(function (err) {
        var codice = (err && err.codice) || 'verifica';
        occupato(false);
        ricomincia();
        if (codice === 'campi' && err.campi) {
          var visibili = err.campi.filter(function (c) { return campi[c]; });
          if (visibili.length) {
            controlla();
            visibili.forEach(function (c) { segnala(c, T[c]); });
            campi[visibili[0]].focus();
            return;
          }
          codice = 'verifica';
        }
        mostraEsito(T[MESSAGGI[codice] || (codice === 'rete' ? 'rete' : 'generico')], 'errore');
      });
  });

  ricevuta.querySelector('button').addEventListener('click', function () {
    ricevuta.hidden = true;
    form.hidden = false;
    mostraEsito('', '');
    campi.nome.focus();
  });
})();
