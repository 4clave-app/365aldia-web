# Worker «contatto» — modulo di contatto di 365aldia.com

Riceve `POST /` in JSON `{nome, email, messaggio, lingua, token, sitio}` da `https://365aldia.com`,
verifica Turnstile, limita dimensione (8 KB) e frequenza, e manda il messaggio a `soporte@365aldia.com`
con l'API transazionale di Brevo, con *reply-to* uguale all'email di chi scrive.
Non salva niente; nei log finisce al massimo «brevo: stato NNN», mai il contenuto. Osservabilità spenta in `wrangler.toml`.

Risposte: `{"ok":true}` oppure `{"ok":false,"errore":"<codice>"}` con codici
`origine` (403), `metodo` (405), `formato` (415), `troppo_grande` (413), `json` / `campi` (400, con `campi:[...]`),
`troppe_richieste` (429), `verifica` (403), `verifica_non_disponibile` / `invio` (502), `configurazione` (500).
`sitio` è un campo trappola: se è pieno la risposta è `ok` ma non parte niente.

## Prove (senza rete)

    cd worker-contatto
    npm test        # = node --test test/*.test.js  (Node 20+)

## Deploy

    npx wrangler login
    npx wrangler secret put TURNSTILE_SECRET     # chiave segreta del widget Turnstile
    npx wrangler secret put BREVO_API_KEY        # chiave API v3 di Brevo
    npx wrangler deploy

`wrangler deploy` stampa l'URL vero, del tipo `https://contatto.<sottodominio-account>.workers.dev`.
Quell'URL va messo in due posti del sito, al posto del segnaposto `https://contatto.365aldia.workers.dev`:

1. `recursos/contatto.js` → `ENDPOINT` (con la `/` finale);
2. CSP `connect-src` in `it/index.html`, `es/index.html`, `en/index.html` (senza `/` finale).

In `recursos/contatto.js` va messa anche la chiave pubblica del widget (`SITEKEY`).

## Variabili (`[vars]` in wrangler.toml, non segrete)

| Nome | Valore |
|---|---|
| `ALLOWED_ORIGIN` | `https://365aldia.com` (unica origine CORS ammessa) |
| `TURNSTILE_HOSTNAME` | `365aldia.com` (host atteso nella risposta di siteverify) |
| `MAIL_TO` | `soporte@365aldia.com` |
| `MAIL_FROM` / `MAIL_FROM_NAME` | mittente, deve essere un mittente verificato in Brevo sul dominio 365aldia.com |

Limiti di frequenza: binding `LIMITE` di Cloudflare (3 ogni 60 s) più un limite in memoria del Worker
(5 ogni 10 minuti). Entrambi usano un'impronta SHA-256 dell'IP, mai l'IP in chiaro, e non scrivono su disco.
