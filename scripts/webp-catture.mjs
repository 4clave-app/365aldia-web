// Da PNG 786×1704 (2x, già ritagliati e in sRGB da metti-catture.sh) a WebP 2x (786×1704) e 1x (393×852),
// con Chrome headless (canvas.toDataURL «image/webp»): niente cwebp né magick.
// Derivato da strumenti/catture-demo/webp.mjs (ramo strumenti-sito), con l'elenco dei file preso dalla cartella.
// Gira SOLO sul MacBook, dentro ~/365AlDia-test/fila.sh (lo lancia metti-catture.sh). Un solo Chrome,
// profilo temporaneo, chiuso sempre alla fine; si ferma da solo dopo 10 minuti.
// Uso: node webp-catture.mjs <cartella PNG> <cartella uscita> [qualità 0-1, predefinita 0.8]
// Per ogni <nome>.png scrive <uscita>/<nome>.webp (786×1704) e <uscita>/<nome>-1x.webp (393×852).
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [entrata, uscita, q = '0.8'] = process.argv.slice(2);
if (!entrata || !uscita) { console.error('uso: webp-catture.mjs <cartella PNG> <cartella uscita> [qualità]'); process.exit(2); }
const QUALITA = +q;
const png = readdirSync(entrata).filter((f) => f.endsWith('.png')).sort();
if (!png.length) { console.error(`nessun PNG in ${entrata}`); process.exit(2); }
mkdirSync(uscita, { recursive: true });

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const profilo = mkdtempSync(join(tmpdir(), 'webp-catture-'));
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  '--disable-extensions', '--remote-debugging-port=0', `--user-data-dir=${profilo}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const chiudi = () => { try { chrome.kill('SIGTERM'); } catch {} try { rmSync(profilo, { recursive: true, force: true }); } catch {} };
process.on('exit', chiudi);
for (const s of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(s, () => process.exit(143));
setTimeout(() => { console.error('FALLITO: più di 10 minuti'); process.exit(1); }, 600000).unref();

const wsBrowser = await new Promise((ok, ko) => {
  let buf = '';
  const t = setTimeout(() => ko(new Error('Chrome non risponde')), 15000);
  chrome.stderr.on('data', (d) => { buf += d; const m = /DevTools listening on (ws:\S+)/.exec(buf); if (m) { clearTimeout(t); ok(m[1]); } });
});
const porta = new URL(wsBrowser).port;
const lista = await (await fetch(`http://127.0.0.1:${porta}/json/list`)).json();
const ws = new WebSocket(lista.find((x) => x.type === 'page').webSocketDebuggerUrl);
await new Promise((ok) => ws.addEventListener('open', ok, { once: true }));
let id = 0; const attese = new Map();
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id && attese.has(m.id)) { const { ok, ko } = attese.get(m.id); attese.delete(m.id); m.error ? ko(new Error(m.error.message)) : ok(m.result); }
});
const cdp = (method, params = {}) => new Promise((ok, ko) => { const n = ++id; attese.set(n, { ok, ko }); ws.send(JSON.stringify({ id: n, method, params })); });

let fallo = 0;
try {
  for (const f of png) {
    const nome = f.replace(/\.png$/, '');
    const dati = readFileSync(join(entrata, f)).toString('base64');
    for (const [scala, suffisso, attesa] of [[1, '', '786x1704'], [0.5, '-1x', '393x852']]) {
      const expr = `(async () => {
        const img = new Image(); img.src = 'data:image/png;base64,${dati}'; await img.decode();
        const c = document.createElement('canvas');
        c.width = Math.round(img.naturalWidth * ${scala}); c.height = Math.round(img.naturalHeight * ${scala});
        const g = c.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
        g.drawImage(img, 0, 0, c.width, c.height);
        return JSON.stringify({ w: c.width, h: c.height, u: c.toDataURL('image/webp', ${QUALITA}) });
      })()`;
      const r = await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(`${f}: ${r.exceptionDetails.text}`);
      const { w, h, u } = JSON.parse(r.result.value);
      if (`${w}x${h}` !== attesa) throw new Error(`${f}: misura ${w}x${h}, attesa ${attesa}`);
      if (!u.startsWith('data:image/webp;base64,')) throw new Error(`${f}: Chrome non ha prodotto un webp`);
      const buf = Buffer.from(u.split(',')[1], 'base64');
      writeFileSync(join(uscita, `${nome}${suffisso}.webp`), buf);
      console.log(`${nome}${suffisso}.webp  ${w}×${h}  ${buf.length} byte`);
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
