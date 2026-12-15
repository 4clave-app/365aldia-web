// 365AlDia — Worker del modulo di contatto del sito.
// Riceve {nome, email, messaggio, lingua, token} in JSON da https://365aldia.com,
// verifica Turnstile, limita dimensione e frequenza e inoltra il messaggio a
// soporte@365aldia.com con l'API transazionale di Brevo (reply-to = chi scrive).
// Non salva niente e non scrive nei log né il contenuto né l'indirizzo IP.

const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const BREVO = 'https://api.brevo.com/v3/smtp/email';

export const LIMITI = {
  corpo: 8 * 1024, // byte massimi della richiesta
  nome: 100,
  email: 254,
  messaggio: 4000,
  token: 2048,
  // limite in memoria (per istanza): N richieste per finestra, per IP (cifrato)
  richieste: 5,
  finestraMs: 10 * 60 * 1000
};

const LINGUE = ['es', 'it', 'en'];
const OGGETTO = {
  es: (n) => `[365AlDia web · es] Mensaje de ${n}`,
  it: (n) => `[365AlDia web · it] Messaggio da ${n}`,
  en: (n) => `[365AlDia web · en] Message from ${n}`
};
const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:"]{2,}$/;

function intestazioni(origine, consentita) {
  const h = {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    vary: 'Origin'
  };
  if (origine && origine === consentita) {
    h['access-control-allow-origin'] = consentita;
  }
  return h;
}

function risposta(stato, corpo, origine, consentita, extra) {
  return new Response(JSON.stringify(corpo), {
    status: stato,
    headers: Object.assign(intestazioni(origine, consentita), extra || {})
  });
}

// Testo pulito: niente caratteri di controllo (tranne a capo nel messaggio), spazi ai bordi tolti.
function pulisci(v, aCapo) {
  if (typeof v !== 'string') return '';
  let s = v.replace(/\r\n?/g, '\n');
  s = aCapo ? s.replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, '') : s.replace(/[\u0000-\u001F\u007F]/g, ' ');
  return s.trim();
}

export function valida(dati) {
  const sbagliati = [];
  const nome = pulisci(dati.nome, false).replace(/\s+/g, ' ');
  const email = pulisci(dati.email, false);
  const messaggio = pulisci(dati.messaggio, true);
  const lingua = LINGUE.includes(dati.lingua) ? dati.lingua : 'es';
  const token = typeof dati.token === 'string' ? dati.token : '';
  if (!nome || nome.length > LIMITI.nome) sbagliati.push('nome');
  if (!email || email.length > LIMITI.email || !EMAIL_RE.test(email)) sbagliati.push('email');
  if (!messaggio || messaggio.length > LIMITI.messaggio) sbagliati.push('messaggio');
  if (!token || token.length > LIMITI.token) sbagliati.push('token');
  return { sbagliati, nome, email, messaggio, lingua, token };
}

async function impronta(testo) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(testo));
  return Array.from(new Uint8Array(buf).slice(0, 12), (b) => b.toString(16).padStart(2, '0')).join('');
}

// Limite di frequenza in memoria: solo impronte dell'IP con l'ora, svanisce con l'istanza.
export function creaLimitatore(ora) {
  const visti = new Map();
  return function consenti(chiave) {
    const adesso = ora();
    const lista = (visti.get(chiave) || []).filter((t) => adesso - t < LIMITI.finestraMs);
    if (visti.size > 5000) visti.clear();
    if (lista.length >= LIMITI.richieste) {
      visti.set(chiave, lista);
      return false;
    }
    lista.push(adesso);
    visti.set(chiave, lista);
    return true;
  };
}

export function creaGestore(deps) {
  const fetchFn = deps.fetch;
  const consenti = creaLimitatore(deps.ora || Date.now);

  return async function gestisci(request, env) {
    const consentita = env.ALLOWED_ORIGIN || 'https://365aldia.com';
    const origine = request.headers.get('origin') || '';
    const url = new URL(request.url);

    if (url.pathname !== '/') return risposta(404, { ok: false, errore: 'percorso' }, origine, consentita);
    if (origine !== consentita) return risposta(403, { ok: false, errore: 'origine' }, origine, consentita);

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: Object.assign(intestazioni(origine, consentita), {
          'access-control-allow-methods': 'POST, OPTIONS',
          'access-control-allow-headers': 'content-type',
          'access-control-max-age': '86400'
        })
      });
    }
    if (request.method !== 'POST') {
      return risposta(405, { ok: false, errore: 'metodo' }, origine, consentita, { allow: 'POST, OPTIONS' });
    }
    if (!/^application\/json\b/i.test(request.headers.get('content-type') || '')) {
      return risposta(415, { ok: false, errore: 'formato' }, origine, consentita);
    }
    const dichiarata = Number(request.headers.get('content-length') || 0);
    if (dichiarata > LIMITI.corpo) return risposta(413, { ok: false, errore: 'troppo_grande' }, origine, consentita);

    // Frequenza: prima il limitatore di Cloudflare (se configurato), poi quello in memoria.
    const ip = request.headers.get('cf-connecting-ip') || 'sconosciuto';
    const chiave = await impronta(ip + '|' + (env.RATE_SALT || '365aldia'));
    if (env.LIMITE && typeof env.LIMITE.limit === 'function') {
      const { success } = await env.LIMITE.limit({ key: chiave });
      if (!success) return risposta(429, { ok: false, errore: 'troppe_richieste' }, origine, consentita, { 'retry-after': '60' });
    }
    if (!consenti(chiave)) {
      return risposta(429, { ok: false, errore: 'troppe_richieste' }, origine, consentita, { 'retry-after': '600' });
    }

    const testo = await request.text();
    if (new TextEncoder().encode(testo).length > LIMITI.corpo) {
      return risposta(413, { ok: false, errore: 'troppo_grande' }, origine, consentita);
    }
    let dati;
    try {
      dati = JSON.parse(testo);
    } catch (e) {
      return risposta(400, { ok: false, errore: 'json' }, origine, consentita);
    }
    if (!dati || typeof dati !== 'object' || Array.isArray(dati)) {
      return risposta(400, { ok: false, errore: 'json' }, origine, consentita);
    }

    // Campo trappola per i robot: se è pieno fingiamo un invio riuscito e non mandiamo niente.
    if (typeof dati.sitio === 'string' && dati.sitio.trim() !== '') {
      return risposta(200, { ok: true }, origine, consentita);
    }

    const v = valida(dati);
    if (v.sbagliati.length) {
      return risposta(400, { ok: false, errore: 'campi', campi: v.sbagliati }, origine, consentita);
    }

    if (!env.TURNSTILE_SECRET || !env.BREVO_API_KEY) {
      return risposta(500, { ok: false, errore: 'configurazione' }, origine, consentita);
    }

    // 1) Turnstile
    let esito;
    try {
      const r = await fetchFn(SITEVERIFY, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ secret: env.TURNSTILE_SECRET, response: v.token, remoteip: ip === 'sconosciuto' ? undefined : ip })
      });
      esito = await r.json();
    } catch (e) {
      return risposta(502, { ok: false, errore: 'verifica_non_disponibile' }, origine, consentita);
    }
    const hostAtteso = env.TURNSTILE_HOSTNAME || new URL(consentita).hostname;
    if (!esito || esito.success !== true || (esito.hostname && esito.hostname !== hostAtteso) || (esito.action && esito.action !== 'contatto')) {
      return risposta(403, { ok: false, errore: 'verifica' }, origine, consentita);
    }

    // 2) Brevo
    const corpoEmail = [
      `Nome: ${v.nome}`,
      `Email: ${v.email}`,
      `Lingua: ${v.lingua}`,
      '',
      v.messaggio,
      '',
      '—',
      'Inviato dal modulo di contatto di 365aldia.com. Rispondi a questa email per scrivere a chi ha inviato il messaggio.'
    ].join('\n');
    let invio;
    try {
      invio = await fetchFn(BREVO, {
        method: 'POST',
        headers: { 'api-key': env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({
          sender: { name: env.MAIL_FROM_NAME || '365AlDia · sito web', email: env.MAIL_FROM || 'web@365aldia.com' },
          to: [{ email: env.MAIL_TO || 'soporte@365aldia.com', name: '365AlDia' }],
          replyTo: { email: v.email, name: v.nome },
          subject: OGGETTO[v.lingua](v.nome),
          textContent: corpoEmail,
          tags: ['sito-contatto']
        })
      });
    } catch (e) {
      return risposta(502, { ok: false, errore: 'invio' }, origine, consentita);
    }
    if (!invio.ok) {
      // Solo il codice di stato, mai il contenuto.
      console.error('brevo: stato ' + invio.status);
      return risposta(502, { ok: false, errore: 'invio' }, origine, consentita);
    }
    return risposta(200, { ok: true }, origine, consentita);
  };
}

const gestore = creaGestore({ fetch: (...a) => fetch(...a) });

export default {
  fetch(request, env) {
    return gestore(request, env);
  }
};
