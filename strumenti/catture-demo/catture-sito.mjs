#!/usr/bin/env node
/**
 * COPIA per il sito (strumenti/catture-demo/, fuori dalle pagine): l'originale è nel repository dell'app,
 * scripts/demo/catture-sito.mjs al commit e453b19e (ramo demo-nomi-it-en). Unica differenza: prima di ogni cattura
 * il selettore della lingua della demo (nav#demo-idioma, le bolle ES/EN/IT, fixed a metà del bordo destro) viene nascosto con
 * style.display="none" SOLO nella pagina catturata; il codice della demo non cambia. Poi webp.mjs fa i .webp.
 * Come sono state fatte le catture del 15/12/2026 (uguali a quelle di a7bca01, al pixel, salvo le bolle): sull'iMac
 * (macOS 14), Playwright 1.49.1 (Apache 2.0, installato in una cartella temporanea, mai nel repository) col WebKit
 * webkit-2104 della cache, SENZA_CSP=1:
 *   SENZA_CSP=1 node strumenti/catture-demo/catture-sito.mjs --playwright <cartella con playwright@1.49.1> demo/app --catture <cartella>
 *   node strumenti/catture-demo/webp.mjs <cartella> .          (qualità 0.8, come i file di a7bca01)
 *   node strumenti/catture-demo/confronto.mjs <vecchie> <nuove> <uscita> recursos/img/...   (prima | dopo | differenze)
 * Un WebKit più nuovo (macOS 26, webkit-2405) sposta di 1 pixel alcune righe di testo: non usarlo per queste catture.
 * Orologio (solo Date, spostato e non fermo) all'ora delle catture di a7bca01, 14/12/2026 22:45 a Panamá (DATA_CATTURE per cambiarla):
 * la demo calcola le scadenze da «oggi», e con l'ora vera i mesi mostrati cambierebbero.
 *
 * Le catture della demo per le pagine del sito (365aldia.com/es/, /it/, /en/), in WebKit come l'iPhone, browser scuro
 * (la demo resta chiara), 393×852 punti a 2x: 786×1704 pixel. Stessi passi delle prove (prova-mapa.mjs,
 * prova-guardados.mjs, prova-compartido.mjs) e i file della build serviti al posto di https://365aldia.com/demo/app/
 * (si può fare PRIMA di pubblicare la demo). Ogni cattura controlla che ci sia il nome giusto della lingua e
 * nessun nome di un'altra lingua.
 * Playwright fuori dal repository:
 *   node scripts/demo/catture-sito.mjs --playwright <cartella con playwright> <build> --catture <cartella>
 * Esce in <cartella>/<idioma>/{inicio-frio,mapa-frio,guardados,compartido}.png (IDIOMI=es,it,en per sceglierne).
 */
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

const args = process.argv.slice(2);
const opt = (n) => {
  const i = args.indexOf(n);
  return i >= 0 ? args.splice(i, 2)[1] : null;
};
const pwDir = opt('--playwright');
const catture = opt('--catture');
const build = resolve(args[0] ?? '');
if (!pwDir || !catture || !existsSync(join(build, 'index.html'))) {
  console.error('uso: catture-sito.mjs --playwright <cartella con playwright> <build> --catture <cartella>');
  process.exit(2);
}
const pw = createRequire(join(resolve(pwDir), 'package.json'))('playwright');
const TIPI = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.json': 'application/json', '.png': 'image/png', '.ttf': 'font/ttf' };

/** I nomi propri per lingua (src/demo/semilla.ts: TEXTOS_SEMILLA). */
const NOMI = {
  es: { fonda: 'La Fonda de Mari', frio: 'Frío Express', estudio: 'Estudio Pérez & Asociados', casa: 'Casa de Ana' },
  it: { fonda: 'Trattoria da Maria', frio: 'Freddo Express', estudio: 'Studio Rossi & Associati', casa: 'Casa di Anna' },
  en: { fonda: "Mary's Diner", frio: 'Frost Express', estudio: 'Parker & Associates', casa: "Anne's home" },
};
const SCHEDA = { es: 'Compartido contigo', it: 'Condiviso con te', en: 'Shared with you' };
const SOLO = { es: 'Solo Guardados', it: 'Solo Salvati', en: 'Only Saved' };
/** Parole che in it/en non devono comparire (nomi spagnoli e luoghi tolti). */
const VIETATE_IT_EN = /Fonda de Mari|Frío Express|Pérez|Ríos|Casco Viejo|Albrook|El Cangrejo|Obarrio/;

const browser = await pw.webkit.launch();
let fallo = 0;
for (const idioma of (process.env.IDIOMI ?? 'es,it,en').split(',')) {
  const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, colorScheme: 'dark', deviceScaleFactor: 2, hasTouch: true, isMobile: true, timezoneId: 'America/Panama',
 });
  await ctx.route('**/*', (route) => {
    const u = new URL(route.request().url());
    if (u.protocol === 'blob:' || u.protocol === 'data:') return route.continue();
    if (u.hostname === 'tiles.openfreemap.org') return route.continue();
    if (u.hostname !== '365aldia.com' || !u.pathname.startsWith('/demo/app/')) return route.abort();
    let f = join(build, decodeURIComponent(u.pathname.slice('/demo/app/'.length)));
    if (!existsSync(f) || statSync(f).isDirectory()) f = join(build, 'index.html');
    let body = readFileSync(f);
    // SENZA_CSP=1: le versioni vecchie di Playwright (il WebKit «congelato» di macOS 14) valutano le attese come testo
    // e la CSP della demo (meta in index.html) lo vieta. Solo in questa prova: la build e la pagina pubblicata la tengono.
    if (process.env.SENZA_CSP === '1' && f.endsWith('index.html')) body = Buffer.from(body.toString('utf8').replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, ''));
    return route.fulfill({ status: 200, contentType: TIPI[extname(f)] ?? 'application/octet-stream', body });
  });
  const n = NOMI[idioma];
  const dir = join(catture, idioma);
  mkdirSync(dir, { recursive: true });
  const p = await ctx.newPage();
  // Date spostata (non ferma: le animazioni e la mappa devono andare avanti come sempre)
  const spostamento = new Date(process.env.DATA_CATTURE ?? '2026-12-14T22:45:00-05:00').getTime() - Date.now();
  await p.addInitScript((off) => {
    const D = Date;
    class DataCatture extends D {
      constructor(...a) { if (a.length) super(...a); else super(D.now() + off); }
      static now() { return D.now() + off; }
    }
    globalThis.Date = DataCatture;
  }, spostamento);
  const errori = [];
  p.on('pageerror', (e) => errori.push(e.message));
  const testo = () => p.evaluate(() => document.body.innerText);
  const aspetta = (t, ms = 30000) => p.waitForFunction((x) => document.body.innerText.includes(x), t, { timeout: ms });
  const tocca = async (sel) => {
    // solo un elemento visibile: le schede già aperte restano nel DOM (per esempio il filtro della Mapa)
    const box = await p.locator(`${sel} >> visible=true`).first().boundingBox();
    if (!box) throw new Error(`non trovato: ${sel}`);
    await p.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  };
  /** Tocca finché compare `poi` (WebKit a volte perde il primo tocco mentre la schermata si ridisegna). */
  const toccaFinche = async (sel, poi) => {
    for (let i = 0; i < 6; i++) {
      await p.waitForTimeout(600);
      await tocca(sel);
      if (await p.waitForSelector(`${poi} >> visible=true`, { timeout: 2500 }).then(() => true, () => false)) return;
    }
    throw new Error(`dopo ${sel} non compare ${poi}`);
  };
  const controlla = async (cosa, devono) => {
    const t = await testo();
    for (const d of devono) if (!t.includes(d)) throw new Error(`${cosa}: manca «${d}»`);
    if (idioma !== 'es' && VIETATE_IT_EN.test(t)) throw new Error(`${cosa}: nome spagnolo «${t.match(VIETATE_IT_EN)[0]}»`);
  };
  const scatta = async (nome) => {
    await p.waitForTimeout(1200);
    // le bolle della lingua non vanno nelle catture del sito
    const nascoste = await p.evaluate(() => {
      const el = [...document.querySelectorAll('#demo-idioma')];
      for (const x of el) x.style.display = 'none';
      return el.length;
    });
    if (!nascoste) throw new Error(`${nome}: selettore della lingua non trovato`);
    await p.waitForTimeout(200);
    await p.screenshot({ path: join(dir, `${nome}.png`) });
  };
  try {
    // 1. la Mapa della manutenzione (Frío Express aperta), come prova-mapa.mjs
    await p.goto(`https://365aldia.com/demo/app/?idioma=${idioma}&pantalla=mapa`);
    await p.waitForFunction(() => { const m = globalThis.__mapaDemo; return m && m.loaded() && m.getLayer('documentos-puntos') && m.areTilesLoaded(); }, null, { timeout: 45000 });
    await controlla('mapa', [n.frio]);
    // come la cattura pubblicata: un tocco sul punto rosso (la sede del proveedor) apre la sua lista
    const punto = await p.evaluate(() => {
      const m = globalThis.__mapaDemo;
      const f = m.querySourceFeatures('documentos').find((x) => String(x.properties.id).startsWith('demo-c-'));
      if (!f) return null;
      const q = m.project(f.geometry.coordinates);
      const r = m.getCanvas().getBoundingClientRect();
      return { x: r.left + q.x, y: r.top + q.y };
    });
    if (punto) await p.touchscreen.tap(punto.x, punto.y);
    await scatta('mapa-frio');
    // 2. Inicio di Frío Express (scheda Inicio con l'impresa già aperta)
    await tocca('[data-testid="tab-inicio"]');
    await aspetta(n.frio);
    // solo la sede del proveedor (Taller / Officina / Workshop), come la cattura di prima dei 10 clienti: i contatori
    // tornano 1 · 2 · 2 e l'alt e la bolla «3 scadenze da controllare» delle pagine restano veri
    await toccaFinche('[data-testid="boton-filtros"]', '[data-testid="filtro-sede"]');
    await toccaFinche('[data-testid="filtro-sede"]', '[data-testid="opcion-demo-s-frio"]');
    await tocca('[data-testid="opcion-demo-s-frio"]');
    await p.waitForTimeout(600);
    if (await p.locator('[data-testid="filtros-listo"] >> visible=true').count()) await tocca('[data-testid="filtros-listo"]');
    await p.waitForTimeout(800);
    await controlla('inicio-frio', [n.frio]);
    await scatta('inicio-frio');
    // 3. Inicio della trattoria con «Solo Guardados», come prova-guardados.mjs
    await p.goto(`https://365aldia.com/demo/app/?idioma=${idioma}&pantalla=guardados`);
    await aspetta(SOLO[idioma]);
    await controlla('guardados', [n.fonda, SOLO[idioma]]);
    await scatta('guardados');
    // 4. la scheda «Compartido», come prova-compartido.mjs
    await p.goto(`https://365aldia.com/demo/app/?idioma=${idioma}`);
    await aspetta(n.fonda);
    await p.waitForSelector('[data-testid="tab-compartido"]', { state: 'visible', timeout: 15000 });
    let aperta = false;
    for (let i = 0; i < 5 && !aperta; i++) {
      await p.waitForTimeout(500);
      await tocca('[data-testid="tab-compartido"]');
      aperta = await aspetta(SCHEDA[idioma], 3000).then(() => true, () => false);
    }
    if (!aperta) throw new Error('la scheda Compartido non si apre');
    await controlla('compartido', [n.frio, n.estudio, n.casa]);
    await scatta('compartido');
    if (errori.length) throw new Error(`errore JavaScript: ${errori[0]}`);
    console.log(`ok   ${idioma}: 4 catture in ${dir}`);
  } catch (e) {
    console.error(`FALLITO ${idioma}: ${e.message.split('\n')[0]}`);
    await p.screenshot({ path: join(dir, 'errore.png') }).catch(() => undefined);
    const ids = await p.evaluate(() => [...document.querySelectorAll('[data-testid]')].map((x) => x.getAttribute('data-testid')).filter((x) => /filtro|opcion|sede/.test(x)).slice(0, 40)).catch(() => []);
    console.error(`  testid visibili: ${ids.join(' ')}`);
    fallo = 1;
  }
  await ctx.close();
}
await browser.close();
process.exit(fallo);
