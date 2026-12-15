// Dai PNG di catture-sito.mjs (786×1704, 2x) ai .webp del sito, con Chrome headless (canvas.toDataURL «image/webp»):
// niente cwebp né magick. Il 1x (393×852) è il 2x ridotto nel canvas (imageSmoothingQuality «high»).
// Un solo Chrome, profilo temporaneo, chiuso sempre alla fine.
// Uso: node strumenti/catture-demo/webp.mjs <cartella catture> <radice del sito> [qualità 0-1, predefinita 0.8]
// Scrive, per es/it/en:
//   inicio-frio → recursos/img/demo-frio-<l>.webp (786×1704) e demo-frio-<l>-1x.webp (393×852)
//   mapa-frio   → recursos/img/mapa/frio-<l>.webp (786×1704) e frio-<l>-1x.webp (393×852)
//   guardados   → recursos/img/guardados/lista-<l>.webp (393×852)
//   compartido  → recursos/img/compartido/<l>/1_scheda.webp (393×852)
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const [catture, sito, q = '0.8'] = process.argv.slice(2);
if (!catture || !sito) { console.error('uso: webp.mjs <catture> <radice del sito> [qualità]'); process.exit(2); }
const QUALITA = +q;

const LAVORI = [];
for (const l of ['es', 'it', 'en']) {
  LAVORI.push({ png: `${l}/inicio-frio.png`, out: `recursos/img/demo-frio-${l}.webp`, scala: 1 });
  LAVORI.push({ png: `${l}/inicio-frio.png`, out: `recursos/img/demo-frio-${l}-1x.webp`, scala: 0.5 });
  LAVORI.push({ png: `${l}/mapa-frio.png`, out: `recursos/img/mapa/frio-${l}.webp`, scala: 1 });
  LAVORI.push({ png: `${l}/mapa-frio.png`, out: `recursos/img/mapa/frio-${l}-1x.webp`, scala: 0.5 });
  LAVORI.push({ png: `${l}/guardados.png`, out: `recursos/img/guardados/lista-${l}.webp`, scala: 0.5 });
  LAVORI.push({ png: `${l}/compartido.png`, out: `recursos/img/compartido/${l}/1_scheda.webp`, scala: 0.5 });
}

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const profilo = mkdtempSync(join(tmpdir(), 'webp-cdp-'));
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  '--disable-extensions', '--remote-debugging-port=0', `--user-data-dir=${profilo}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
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
let id = 0; const attese = new Map();
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id && attese.has(m.id)) { const { ok, ko } = attese.get(m.id); attese.delete(m.id); m.error ? ko(new Error(m.error.message)) : ok(m.result); }
});
const cdp = (method, params = {}) => new Promise((ok, ko) => { const n = ++id; attese.set(n, { ok, ko }); ws.send(JSON.stringify({ id: n, method, params })); });

let fallo = 0;
try {
  for (const { png, out, scala } of LAVORI) {
    const dati = readFileSync(join(catture, png)).toString('base64');
    const expr = `(async () => {
      const img = new Image(); img.src = 'data:image/png;base64,${dati}'; await img.decode();
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * ${scala}); c.height = Math.round(img.naturalHeight * ${scala});
      const g = c.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      g.drawImage(img, 0, 0, c.width, c.height);
      return JSON.stringify({ w: c.width, h: c.height, u: c.toDataURL('image/webp', ${QUALITA}) });
    })()`;
    const r = await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(`${png}: ${r.exceptionDetails.text}`);
    const { w, h, u } = JSON.parse(r.result.value);
    if (!u.startsWith('data:image/webp;base64,')) throw new Error(`${out}: Chrome non ha prodotto un webp`);
    const file = join(sito, out);
    mkdirSync(dirname(file), { recursive: true });
    const buf = Buffer.from(u.split(',')[1], 'base64');
    writeFileSync(file, buf);
    console.log(`${out}  ${w}×${h}  ${buf.length} byte`);
  }
} catch (e) {
  console.error(`FALLITO: ${e.message}`);
  fallo = 1;
} finally {
  ws.close();
  chiudi();
}
process.exit(fallo);
