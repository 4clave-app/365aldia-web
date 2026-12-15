# Modulo di contatto — note per il deploy (ramo `modulo-contatto`, NON pubblicato)

Cosa c'è nel ramo:
- `worker-contatto/`: Cloudflare Worker (Turnstile + Brevo, niente archivio, niente log dei contenuti) con 15 prove `node --test`.
- `recursos/contatto.js`: il modulo. Turnstile si carica solo al primo tocco sul modulo.
- `it/`, `es/`, `en/index.html`: modulo «carta e macchina da scrivere» nella sezione Domande (ancora `#contacto`),
  e i link «Scrivici / Escríbenos / Write to us» nelle Domande, nella chiusura e nel piè di pagina al posto dell'email.
  CSP aggiornata (Turnstile in script-src e frame-src, Worker in connect-src) e hash degli `<style>` ricalcolati.

Attenzione prima di unire in `main`: il sito è servito così com'è da GitHub Pages (`.nojekyll`), quindi questo
`NOTE.md` e la cartella `worker-contatto/` diventerebbero pubblici su 365aldia.com. Prima dell'unione spostarli
(per esempio in un repo privato `365aldia-worker-contatto`) oppure toglierli dal ramo.

## Gesti del titolare (domani)

1. **Brevo – dominio e mittente.** Nel pannello Brevo: *Senders, Domains & Dedicated IPs → Domains → Add domain* `365aldia.com`.
   Brevo mostra 2-3 record DNS (codice Brevo, DKIM, DMARC): vanno aggiunti nel DNS di Namecheap (il dominio non usa i DNS di Cloudflare).
   Poi *Senders → Add sender* `web@365aldia.com` (nome «365AlDia · sito web»).
2. **Brevo – chiave API.** *SMTP & API → API Keys → Generate a new API key*, nome «worker-contatto». Copiarla subito (si vede una volta sola).
3. **Cloudflare – widget Turnstile.** Pannello Cloudflare → *Turnstile → Add widget*: nome «365AlDia contatto»,
   hostname `365aldia.com`, modalità *Managed*. Copiare la **Site Key** (pubblica) e la **Secret Key**.
4. **Wrangler – accesso.** Nel Terminale, dentro `worker-contatto`: `npx wrangler login` (si apre il browser, si accetta).
5. **Segreti.** `npx wrangler secret put TURNSTILE_SECRET` (incollare la Secret Key di Turnstile), poi
   `npx wrangler secret put BREVO_API_KEY` (incollare la chiave Brevo).
6. **Deploy.** `npx wrangler deploy`. Il comando stampa l'URL vero del Worker (`https://contatto.<account>.workers.dev`).

Dopo i gesti, lavoro nostro (non del titolare): mettere l'URL vero e la Site Key in `recursos/contatto.js`
(`ENDPOINT`, `SITEKEY`), l'URL in `connect-src` delle tre pagine (gli hash degli stili non cambiano, cambia solo il meta CSP),
rilanciare le prove, mandare un messaggio vero e controllare che arrivi a soporte@ con «Rispondi» verso il mittente.

## Riga di privacy proposta sul modulo (già nella bozza, da approvare)

- es: «Usamos tu nombre, correo y mensaje solo para responderte: nos llegan por correo a soporte y no quedan en el sitio. Contra los robots usamos Cloudflare Turnstile.» + enlace a la Política de Privacidad.
- it: «Usiamo nome, email e messaggio solo per risponderti: arrivano per email al nostro supporto e non restano sul sito. Contro i robot usiamo Cloudflare Turnstile.» + link all'Informativa.
- en: «We use your name, email and message only to reply to you: they reach our support team by email and are not kept on the website. We use Cloudflare Turnstile to keep robots out.» + link to the Privacy Policy.

Da aggiungere anche nell'informativa vera (nel repo dell'app, che genera le pagine legali): il modulo di contatto,
Cloudflare (Turnstile e Worker) e Brevo come fornitori che trattano nome, email e testo del messaggio solo per l'inoltro;
Brevo conserva per un periodo limitato il registro tecnico degli invii.

## Email nelle pagine legali (NON toccate: sono generate dal repo dell'app)

Pagine: `privacidad/`, `terminos/`, `eliminar-cuenta/` e le versioni `it/`, `en/`. Il testo legale resta identico;
cambia solo come è scritto l'indirizzo. Proposta per il generatore nel repo dell'app, in ordine di preferenza:

1. **Testo spezzato senza `mailto:`**: `soporte<span class="at"> [arroba] </span>365aldia.com` → si legge
   «soporte [arroba] 365aldia.com» (it: «[chiocciola]», en: «[at]»), più accanto il link al modulo `/es/#contacto`.
   Ferma la quasi totalità dei raccoglitori automatici; un umano la capisce subito. Nessuno stile in linea, quindi niente modifiche alla CSP.
2. **Entità HTML** (`&#115;&#111;&#112;...&#64;...`): invisibile per chi legge, ma ormai quasi tutti i robot decodificano le entità; utile solo insieme alla 1.
3. Da evitare: indirizzo montato via JavaScript (le pagine legali devono funzionare anche senza JS) e immagini (non accessibili).

Restano email in chiaro anche fuori dalle pagine principali, non toccate in questo ramo: `it|es|en/curso/`, `it|es|en/prova-c/`,
`descargar/`, `demo/` (anche nel bundle JS della demo). Da decidere se seguono la stessa regola.
