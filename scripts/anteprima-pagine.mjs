// Anteprime delle home es/it/en e peso della pagina, con Chrome headless (derivato da cattura.mjs di immagini-24).
// Gira SOLO sul MacBook, dentro ~/365AlDia-test/fila.sh (lo lancia metti-catture.sh anteprima).
// Uso: node anteprima-pagine.mjs <URL base, es. http://127.0.0.1:8861> <cartella uscita> <etichetta> L:A:S [...]
//   L:A:S = larghezza, altezza dello schermo, scala (es. 390:844:2 telefono, 1280:800:1 computer).
// Per ogni lingua e misura: <uscita>/<lingua>_<L>_<etichetta>.png a pagina intera, e una riga JSON su stdout
// {lingua, larghezza, scala, totale, immagini, richieste} con i byte trasferiti (cache spenta, immagini «lazy»
// caricate tutte, come chi scorre tutta la pagina). Le richieste fuori dal server locale (demo su 365aldia.com,
// statistiche Cloudflare) sono BLOCCATE: niente rete esterna e pesi solo del sito.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [base, uscita, etichetta, ...misure] = process.argv.slice(2);
if (!base || !uscita || !etichetta || !misure.length) { console.error('uso: URL_BASE USCITA ETICHETTA L:A:S ...'); process.exit(2); }
mkdirSync(uscita, { recursive: true });

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const profilo = mkdtempSync(join(tmpdir(), 'anteprima-cdp-'));
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
  '--no-default-browser-check', '--disable-extensions', '--remote-debugging-port=0', `--user-data-dir=${profilo}`,
  'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const chiudi = () => { try { chrome.kill('SIGTERM'); } catch {} try { rmSync(profilo, { recursive: true, force: true }); } catch {} };
process.on('exit', chiudi);
for (const s of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(s, () => process.exit(143));
setTimeout(() => { console.error('FALLITO: più di 15 minuti'); process.exit(1); }, 900000).unref();

const wsBrowser = await new Promise((ok, ko) => {
  let buf = '';
  const t = setTimeout(() => ko(new Error('Chrome non risponde')), 15000);
  chrome.stderr.on('data', (d) => { buf += d; const m = /DevTools listening on (ws:\S+)/.exec(buf); if (m) { clearTimeout(t); ok(m[1]); } });
});
const porta = new URL(wsBrowser).port;
const lista = await (await fetch(`http://127.0.0.1:${porta}/json/list`)).json();
const ws = new WebSocket(lista.find((x) => x.type === 'page').webSocketDebuggerUrl);
await new Promise((ok) => ws.addEventListener('open', ok, { once: true }));
let id = 0; const attese = new Map(); const eventi = [];
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id && attese.has(m.id)) { const { ok, ko } = attese.get(m.id); attese.delete(m.id); m.error ? ko(new Error(m.error.message)) : ok(m.result); }
  else if (m.method) eventi.push(m);
});
const cdp = (method, params = {}) => new Promise((ok, ko) => { const n = ++id; attese.set(n, { ok, ko }); ws.send(JSON.stringify({ id: n, method, params })); });
const aspetta = (ms) => new Promise((r) => setTimeout(r, ms));

await cdp('Page.enable');
await cdp('Runtime.enable');
await cdp('Network.enable');
await cdp('Network.setCacheDisabled', { cacheDisabled: true });
// solo il server locale passa; tutto il resto (365aldia.com, Cloudflare) fallisce
await cdp('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.method !== 'Fetch.requestPaused') return;
  const u = m.params.request.url;
  if (u.startsWith(base) || u.startsWith('data:')) cdp('Fetch.continueRequest', { requestId: m.params.requestId }).catch(() => {});
  else cdp('Fetch.failRequest', { requestId: m.params.requestId, errorReason: 'BlockedByClient' }).catch(() => {});
});

let fallo = 0;
try {
  for (const lingua of ['es', 'it', 'en']) {
    for (const misura of misure) {
      const [W, H, S] = misura.split(':').map(Number);
      await cdp('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: S, mobile: W < 768 });
      await cdp('Emulation.setTouchEmulationEnabled', W < 768 ? { enabled: true, maxTouchPoints: 5 } : { enabled: false });
      await cdp('Page.navigate', { url: 'about:blank' });
      await aspetta(300);
      eventi.length = 0;
      await cdp('Page.navigate', { url: `${base}/${lingua}/` });
      for (let i = 0; i < 150 && !eventi.some((e) => e.method === 'Page.loadEventFired'); i++) await aspetta(100);
      await cdp('Runtime.evaluate', { expression: 'document.fonts.ready.then(()=>1)', awaitPromise: true });
      // immagini «lazy»: caricate tutte (pagina intera)
      await cdp('Runtime.evaluate', { expression: 'Promise.all([...document.images].map(i=>{i.loading="eager";return i.decode().catch(()=>0)}))', awaitPromise: true });
      // rete ferma da 1 secondo
      let ultimo = eventi.length;
      for (let i = 0; i < 20; i++) { await aspetta(500); if (eventi.length === ultimo) break; ultimo = eventi.length; }
      const tipi = new Map();
      for (const e of eventi) if (e.method === 'Network.responseReceived') tipi.set(e.params.requestId, { tipo: e.params.type, url: e.params.response.url });
      let totale = 0, immagini = 0, richieste = 0; const fileImg = [];
      for (const e of eventi) {
        if (e.method !== 'Network.loadingFinished') continue;
        const t = tipi.get(e.params.requestId); if (!t || !t.url.startsWith(base)) continue;
        richieste++; totale += e.params.encodedDataLength;
        if (t.tipo === 'Image') { immagini += e.params.encodedDataLength; fileImg.push(t.url.slice(base.length)); }
      }
      const alt = (await cdp('Runtime.evaluate', { expression: 'document.documentElement.scrollHeight', returnByValue: true })).result.value;
      const larg = (await cdp('Runtime.evaluate', { expression: 'document.documentElement.scrollWidth', returnByValue: true })).result.value;
      await aspetta(400);
      const { data } = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: W, height: alt, scale: 1 } });
      const file = join(uscita, `${lingua}_${W}_${etichetta}.png`);
      writeFileSync(file, Buffer.from(data, 'base64'));
      console.log(JSON.stringify({ lingua, larghezza: W, scala: S, etichetta, totale, immagini, richieste, altezza: alt, scorreLato: larg > W, file: `${lingua}_${W}_${etichetta}.png`, fileImg: fileImg.sort() }));
    }
  }
} catch (e) {
  console.error(`FALLITO: ${e.message}`);
  fallo = 1;
} finally {
  ws.close();
  chiudi();
}
process.exit(fallo);
