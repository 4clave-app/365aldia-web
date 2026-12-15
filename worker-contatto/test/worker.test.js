// Prove del Worker senza rete: fetch finto per Turnstile e Brevo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { creaGestore, LIMITI } from '../src/index.js';

const ENV = {
  ALLOWED_ORIGIN: 'https://365aldia.com',
  TURNSTILE_HOSTNAME: '365aldia.com',
  MAIL_TO: 'soporte@365aldia.com',
  MAIL_FROM: 'web@365aldia.com',
  MAIL_FROM_NAME: '365AlDia · sito web',
  TURNSTILE_SECRET: 'segreto-finto',
  BREVO_API_KEY: 'chiave-finta'
};
const BUONO = { nome: 'Ana Pérez', email: 'ana@example.com', messaggio: 'Hola,\n¿cuándo sale la app?', lingua: 'es', token: 'tok-ok' };

function fetchFinto(opz = {}) {
  const chiamate = [];
  const f = async (url, init) => {
    chiamate.push({ url, init, corpo: init && init.body ? JSON.parse(init.body) : null });
    if (url.includes('siteverify')) {
      if (opz.turnstileGiu) throw new Error('rete');
      return new Response(JSON.stringify(opz.turnstile || { success: true, hostname: '365aldia.com', action: 'contatto' }));
    }
    if (url.includes('brevo')) {
      if (opz.brevoGiu) throw new Error('rete');
      return new Response(JSON.stringify({ messageId: '<x>' }), { status: opz.brevoStato || 201 });
    }
    throw new Error('url inattesa ' + url);
  };
  f.chiamate = chiamate;
  return f;
}

function richiesta(corpo, opz = {}) {
  const testo = typeof corpo === 'string' ? corpo : JSON.stringify(corpo);
  return new Request('https://contatto.365aldia.workers.dev' + (opz.percorso || '/'), {
    method: opz.metodo || 'POST',
    headers: Object.assign(
      { origin: 'origin' in opz ? opz.origin : 'https://365aldia.com', 'content-type': 'application/json', 'cf-connecting-ip': opz.ip || '203.0.113.7' },
      opz.headers || {}
    ),
    body: (opz.metodo || 'POST') === 'POST' ? testo : undefined
  });
}

async function json(r) {
  return { stato: r.status, corpo: await r.json(), h: r.headers };
}

test('invio riuscito: verifica Turnstile e manda a Brevo con reply-to', async () => {
  const f = fetchFinto();
  const g = creaGestore({ fetch: f });
  const r = await json(await g(richiesta(BUONO), ENV));
  assert.equal(r.stato, 200);
  assert.deepEqual(r.corpo, { ok: true });
  assert.equal(r.h.get('access-control-allow-origin'), 'https://365aldia.com');
  assert.equal(r.h.get('cache-control'), 'no-store');
  assert.equal(f.chiamate.length, 2);
  const tv = f.chiamate[0];
  assert.match(tv.url, /turnstile\/v0\/siteverify$/);
  assert.equal(tv.corpo.secret, 'segreto-finto');
  assert.equal(tv.corpo.response, 'tok-ok');
  assert.equal(tv.corpo.remoteip, '203.0.113.7');
  const b = f.chiamate[1];
  assert.equal(b.url, 'https://api.brevo.com/v3/smtp/email');
  assert.equal(b.init.headers['api-key'], 'chiave-finta');
  assert.deepEqual(b.corpo.sender, { name: '365AlDia · sito web', email: 'web@365aldia.com' });
  assert.deepEqual(b.corpo.to, [{ email: 'soporte@365aldia.com', name: '365AlDia' }]);
  assert.deepEqual(b.corpo.replyTo, { email: 'ana@example.com', name: 'Ana Pérez' });
  assert.equal(b.corpo.subject, '[365AlDia web · es] Mensaje de Ana Pérez');
  assert.ok(b.corpo.textContent.includes('¿cuándo sale la app?'));
  assert.equal(b.corpo.htmlContent, undefined, 'solo testo, niente HTML');
});

test('preflight CORS solo per https://365aldia.com', async () => {
  const g = creaGestore({ fetch: fetchFinto() });
  const ok = await g(richiesta(null, { metodo: 'OPTIONS' }), ENV);
  assert.equal(ok.status, 204);
  assert.equal(ok.headers.get('access-control-allow-origin'), 'https://365aldia.com');
  assert.match(ok.headers.get('access-control-allow-methods'), /POST/);
  assert.equal(ok.headers.get('access-control-allow-headers'), 'content-type');
  const no = await g(richiesta(null, { metodo: 'OPTIONS', origin: 'https://cattivo.example' }), ENV);
  assert.equal(no.status, 403);
  assert.equal(no.headers.get('access-control-allow-origin'), null);
});

test('origine sbagliata o assente: 403 senza chiamare nessuno', async () => {
  for (const origin of ['https://www.365aldia.com', 'http://365aldia.com', 'null', '']) {
    const f = fetchFinto();
    const g = creaGestore({ fetch: f });
    const r = await g(richiesta(BUONO, { origin }), ENV);
    assert.equal(r.status, 403, origin);
    assert.equal(f.chiamate.length, 0);
  }
});

test('metodo, percorso e formato', async () => {
  const g = creaGestore({ fetch: fetchFinto() });
  assert.equal((await g(richiesta(null, { metodo: 'GET' }), ENV)).status, 405);
  assert.equal((await g(richiesta(BUONO, { percorso: '/altro' }), ENV)).status, 404);
  assert.equal((await g(richiesta(BUONO, { headers: { 'content-type': 'text/plain' } }), ENV)).status, 415);
  const r = await json(await g(richiesta('{non json', { ip: '1.1.1.1' }), ENV));
  assert.equal(r.stato, 400);
  assert.equal(r.corpo.errore, 'json');
  assert.equal((await g(richiesta('[1,2]', { ip: '1.1.1.2' }), ENV)).status, 400);
});

test('corpo troppo grande: 413', async () => {
  const f = fetchFinto();
  const g = creaGestore({ fetch: f });
  const grande = Object.assign({}, BUONO, { messaggio: 'x'.repeat(LIMITI.corpo + 10) });
  const r = await json(await g(richiesta(grande), ENV));
  assert.equal(r.stato, 413);
  assert.equal(r.corpo.errore, 'troppo_grande');
  assert.equal(f.chiamate.length, 0);
});

test('campi vuoti o non validi: 400 con l\'elenco', async () => {
  const f = fetchFinto();
  const g = creaGestore({ fetch: f });
  const r = await json(await g(richiesta({ nome: '  ', email: 'non-email', messaggio: '', lingua: 'xx', token: '' }), ENV));
  assert.equal(r.stato, 400);
  assert.equal(r.corpo.errore, 'campi');
  assert.deepEqual(r.corpo.campi, ['nome', 'email', 'messaggio', 'token']);
  const lungo = await json(await g(richiesta(Object.assign({}, BUONO, { nome: 'a'.repeat(101) }), { ip: '9.9.9.9' }), ENV));
  assert.deepEqual(lungo.corpo.campi, ['nome']);
  assert.equal(f.chiamate.length, 0);
});

test('nome con a capo o caratteri di controllo: ripulito prima dell\'oggetto', async () => {
  const f = fetchFinto();
  const g = creaGestore({ fetch: f });
  await g(richiesta(Object.assign({}, BUONO, { nome: 'Ana\r\nBcc: x@y.z\u0000', lingua: 'it' })), ENV);
  const b = f.chiamate[1].corpo;
  assert.equal(b.subject, '[365AlDia web · it] Messaggio da Ana Bcc: x@y.z');
  assert.ok(!/[\r\n]/.test(b.replyTo.name));
});

test('lingua sconosciuta: spagnolo', async () => {
  const f = fetchFinto();
  const g = creaGestore({ fetch: f });
  await g(richiesta(Object.assign({}, BUONO, { lingua: 'fr' })), ENV);
  assert.match(f.chiamate[1].corpo.subject, /· es\]/);
});

test('Turnstile rifiuta, host o azione sbagliati: 403 e niente email', async () => {
  for (const t of [
    { success: false, 'error-codes': ['invalid-input-response'] },
    { success: true, hostname: 'altro.example', action: 'contatto' },
    { success: true, hostname: '365aldia.com', action: 'login' }
  ]) {
    const f = fetchFinto({ turnstile: t });
    const g = creaGestore({ fetch: f });
    const r = await json(await g(richiesta(BUONO), ENV));
    assert.equal(r.stato, 403);
    assert.equal(r.corpo.errore, 'verifica');
    assert.equal(f.chiamate.length, 1);
  }
});

test('Turnstile o Brevo irraggiungibili, Brevo in errore: 502', async () => {
  let r = await json(await creaGestore({ fetch: fetchFinto({ turnstileGiu: true }) })(richiesta(BUONO), ENV));
  assert.equal(r.stato, 502);
  assert.equal(r.corpo.errore, 'verifica_non_disponibile');
  r = await json(await creaGestore({ fetch: fetchFinto({ brevoGiu: true }) })(richiesta(BUONO), ENV));
  assert.equal(r.corpo.errore, 'invio');
  const origErr = console.error;
  const log = [];
  console.error = (...a) => log.push(a.join(' '));
  try {
    r = await json(await creaGestore({ fetch: fetchFinto({ brevoStato: 401 }) })(richiesta(BUONO), ENV));
  } finally {
    console.error = origErr;
  }
  assert.equal(r.stato, 502);
  assert.equal(r.corpo.errore, 'invio');
  assert.deepEqual(log, ['brevo: stato 401']);
});

test('segreti mancanti: 500 configurazione, niente chiamate', async () => {
  const f = fetchFinto();
  const r = await json(await creaGestore({ fetch: f })(richiesta(BUONO), Object.assign({}, ENV, { BREVO_API_KEY: '' })));
  assert.equal(r.stato, 500);
  assert.equal(r.corpo.errore, 'configurazione');
  assert.equal(f.chiamate.length, 0);
});

test('campo trappola pieno: risposta ok ma nessun invio', async () => {
  const f = fetchFinto();
  const r = await json(await creaGestore({ fetch: f })(richiesta(Object.assign({}, BUONO, { sitio: 'http://spam' })), ENV));
  assert.equal(r.stato, 200);
  assert.equal(f.chiamate.length, 0);
});

test('limite di frequenza in memoria: 5 ogni 10 minuti per IP', async () => {
  let adesso = 1_000_000;
  const f = fetchFinto();
  const g = creaGestore({ fetch: f, ora: () => adesso });
  for (let i = 0; i < LIMITI.richieste; i++) assert.equal((await g(richiesta(BUONO), ENV)).status, 200);
  const r = await g(richiesta(BUONO), ENV);
  assert.equal(r.status, 429);
  assert.equal(r.headers.get('retry-after'), '600');
  assert.equal((await g(richiesta(BUONO, { ip: '198.51.100.1' }), ENV)).status, 200, 'altro IP passa');
  adesso += LIMITI.finestraMs + 1;
  assert.equal((await g(richiesta(BUONO), ENV)).status, 200, 'dopo la finestra si riapre');
});

test('limite di Cloudflare (binding LIMITE) rispettato, con chiave cifrata', async () => {
  const chiavi = [];
  const env = Object.assign({}, ENV, { LIMITE: { limit: async ({ key }) => { chiavi.push(key); return { success: false }; } } });
  const f = fetchFinto();
  const r = await json(await creaGestore({ fetch: f })(richiesta(BUONO), env));
  assert.equal(r.stato, 429);
  assert.equal(r.corpo.errore, 'troppe_richieste');
  assert.equal(f.chiamate.length, 0);
  assert.ok(!chiavi[0].includes('203.0.113.7'), 'l\'IP non viene passato in chiaro');
});

test('nessun log del contenuto in un invio riuscito', async () => {
  const orig = { log: console.log, error: console.error, warn: console.warn, info: console.info };
  const log = [];
  for (const k of Object.keys(orig)) console[k] = (...a) => log.push(a.join(' '));
  try {
    await creaGestore({ fetch: fetchFinto() })(richiesta(BUONO), ENV);
  } finally {
    Object.assign(console, orig);
  }
  assert.deepEqual(log, []);
});
