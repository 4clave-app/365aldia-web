// Strumento del sito (strumenti/catture-demo/). Confronto vecchia | nuova | differenze (rosso) con Chrome headless. Uso: node confronto.mjs <old root> <new root> <out dir> file...
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const [oldR, newR, outD, ...files] = process.argv.slice(2);
mkdirSync(outD, { recursive: true });
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const profilo = mkdtempSync(join(tmpdir(), 'conf-cdp-'));
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--remote-debugging-port=0', `--user-data-dir=${profilo}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const chiudi = () => { try { chrome.kill('SIGTERM'); } catch {} try { rmSync(profilo, { recursive: true, force: true }); } catch {} };
process.on('exit', chiudi);
const wsB = await new Promise((ok) => { let b = ''; chrome.stderr.on('data', (d) => { b += d; const m = /DevTools listening on (ws:\S+)/.exec(b); if (m) ok(m[1]); }); });
const lista = await (await fetch(`http://127.0.0.1:${new URL(wsB).port}/json/list`)).json();
const ws = new WebSocket(lista.find((x) => x.type === 'page').webSocketDebuggerUrl);
await new Promise((ok) => ws.addEventListener('open', ok, { once: true }));
let id = 0; const att = new Map();
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && att.has(m.id)) { att.get(m.id)(m); att.delete(m.id); } });
const cdp = (method, params) => new Promise((ok) => { const n = ++id; att.set(n, ok); ws.send(JSON.stringify({ id: n, method, params })); });
try {
  for (const f of files) {
    const a = readFileSync(join(oldR, f)).toString('base64'); const b = readFileSync(join(newR, f)).toString('base64');
    const expr = `(async () => {
      const load = async (s) => { const i = new Image(); i.src = 'data:image/webp;base64,' + s; await i.decode(); return i; };
      const A = await load('${a}'), B = await load('${b}'); const w = A.naturalWidth, h = A.naturalHeight;
      const px = (I) => { const c = new OffscreenCanvas(w, h); const g = c.getContext('2d'); g.drawImage(I, 0, 0); return g.getImageData(0, 0, w, h); };
      const da = px(A), db = px(B); const diff = new ImageData(w, h);
      let x0 = w, y0 = h, x1 = -1, y1 = -1, n = 0;
      for (let i = 0; i < w * h; i++) {
        const d = Math.max(Math.abs(da.data[4*i]-db.data[4*i]), Math.abs(da.data[4*i+1]-db.data[4*i+1]), Math.abs(da.data[4*i+2]-db.data[4*i+2]));
        const v = da.data[4*i] * 0.3 + 200 * 0.7;
        if (d > 40) { n++; const x = i % w, y = (i / w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; diff.data.set([255, 0, 0, 255], 4*i); }
        else diff.data.set([v, v, v, 255], 4*i);
      }
      const gap = Math.round(w / 20), top = Math.round(w / 10);
      const c = document.createElement('canvas'); c.width = w * 3 + gap * 4; c.height = h + top + gap;
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      g.fillStyle = '#000'; g.font = 'bold ' + Math.round(w / 22) + 'px system-ui';
      ['PRIMA (a7bca01)', 'DOPO (senza bolle)', 'DIFFERENZE (rosso)'].forEach((t, k) => g.fillText(t, gap + k * (w + gap), top * 0.7));
      g.drawImage(A, gap, top); g.drawImage(B, gap * 2 + w, top);
      const d2 = new OffscreenCanvas(w, h); d2.getContext('2d').putImageData(diff, 0, 0); g.drawImage(d2, gap * 3 + 2 * w, top);
      if (x1 >= 0) { g.strokeStyle = '#00f'; g.lineWidth = Math.max(2, w / 200); g.strokeRect(gap * 3 + 2 * w + x0 - 4, top + y0 - 4, x1 - x0 + 8, y1 - y0 + 8); }
      return JSON.stringify({ w, h, wb: B.naturalWidth, hb: B.naturalHeight, n, box: x1 >= 0 ? [x0, y0, x1, y1] : null, png: c.toDataURL('image/png') });
    })()`;
    const r = await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.result.exceptionDetails) throw new Error(f + ' ' + JSON.stringify(r.result.exceptionDetails));
    const o = JSON.parse(r.result.result.value);
    const nome = f.replace(/^recursos\/img\//, '').replace(/\//g, '_').replace('.webp', '.png');
    writeFileSync(join(outD, nome), Buffer.from(o.png.split(',')[1], 'base64'));
    console.log(`${f}  ${o.w}x${o.h} -> ${o.wb}x${o.hb}  pixel diversi ${o.n}  riquadro ${JSON.stringify(o.box)}`);
  }
} finally { ws.close(); chiudi(); }
process.exit(0);
