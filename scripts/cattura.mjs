// Catture del sito con Chrome headless e l'emulazione del dispositivo (larghezza vera, anche sotto i 500 px).
// Un solo Chrome alla volta, con un profilo temporaneo; si chiude sempre alla fine.
// Uso: node scripts/cattura.mjs URL USCITA_SENZA_ESTENSIONE LARGHEZZA:ALTEZZA:SCALA[:intera] [...altre misure]
//   es. node scripts/cattura.mjs http://127.0.0.1:8791/it/ ~/x/it 390:844:3 1440:900:1:intera
// Ogni misura produce USCITA-<larghezza>[-intera].png. Con «intera» cattura tutta la pagina.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const argv = process.argv.slice(2);
// --js "espressione": eseguita dopo il caricamento, prima della cattura (es. aprire il menu)
const iJs = argv.indexOf('--js');
const jsPrima = iJs >= 0 ? argv.splice(iJs, 2)[1] : null;
const [url, uscita, ...misure] = argv;
if (!url || !uscita || !misure.length) { console.error('uso: URL USCITA L:A:S[:intera] ...'); process.exit(2); }

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const profilo = mkdtempSync(join(tmpdir(), 'cattura-cdp-'));
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
  '--no-default-browser-check', '--disable-extensions', '--remote-debugging-port=0', `--user-data-dir=${profilo}`,
  'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const chiudi = () => { try { chrome.kill('SIGTERM'); } catch {} try { rmSync(profilo, { recursive: true, force: true }); } catch {} };
process.on('exit', chiudi);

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
await cdp('Log.enable');
// errori della console (anche le violazioni della CSP): stampati alla fine
const errori = new Set();
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.method === 'Log.entryAdded' && ['error', 'warning'].includes(m.params.entry.level)) errori.add(`${m.params.entry.level}: ${m.params.entry.text} ${m.params.entry.url || ''}`);
  if (m.method === 'Runtime.exceptionThrown') errori.add('eccezione: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errori.add('console.error: ' + m.params.args.map((a) => a.value ?? a.description).join(' '));
});
try {
  for (const misura of misure) {
    const [w, h, s, intera] = misura.split(':');
    const W = +w, H = +h, S = +(s || 1);
    await cdp('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: S, mobile: W < 768 });
    if (W < 768) await cdp('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    else await cdp('Emulation.setTouchEmulationEnabled', { enabled: false });
    eventi.length = 0;
    await cdp('Page.navigate', { url });
    for (let i = 0; i < 100 && !eventi.some((e) => e.method === 'Page.loadEventFired'); i++) await aspetta(100);
    await cdp('Runtime.evaluate', { expression: 'document.fonts.ready.then(()=>1)', awaitPromise: true });
    // le immagini «lazy» si caricano solo se visibili: per la pagina intera le forziamo
    if (intera) await cdp('Runtime.evaluate', { expression: 'Promise.all([...document.images].map(i=>{i.loading="eager";return i.decode().catch(()=>0)}))', awaitPromise: true });
    if (jsPrima) {
      const r = await cdp('Runtime.evaluate', { expression: jsPrima, awaitPromise: true, returnByValue: true });
      if (typeof r.result?.value === 'string' && r.result.value) console.log(`JS ${W}: ${r.result.value}`);
    }
    await aspetta(400);
    const larg = (await cdp('Runtime.evaluate', { expression: 'document.documentElement.scrollWidth', returnByValue: true })).result.value;
    const alt = (await cdp('Runtime.evaluate', { expression: 'document.documentElement.scrollHeight', returnByValue: true })).result.value;
    const clip = intera ? { x: 0, y: 0, width: W, height: alt, scale: 1 } : undefined;
    const { data } = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: !!intera, ...(clip ? { clip } : {}) });
    const file = `${uscita}-${W}${intera ? '-intera' : ''}.png`;
    writeFileSync(file, Buffer.from(data, 'base64'));
    // pagina intera: anche a pezzi alti quanto lo schermo, più comodi da guardare
    if (intera) {
      for (let y = 0, k = 1; y < alt; y += H, k++) {
        const pezzo = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y, width: W, height: Math.min(H, alt - y), scale: 1 } });
        writeFileSync(`${uscita}-${W}-pezzo${String(k).padStart(2, '0')}.png`, Buffer.from(pezzo.data, 'base64'));
      }
    }
    console.log(file + (larg > W ? `  ATTENZIONE: la pagina è larga ${larg}px (scorrimento orizzontale)` : ''));
  }
  for (const e of errori) console.log('CONSOLE ' + e);
} finally {
  ws.close();
  chiudi();
}
process.exit(0);
