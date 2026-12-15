// Da eseguire nella pagina (scripts/cattura.mjs --js "$(cat scripts/contrasto.js)"): elenca i testi visibili
// con contrasto sotto AA (4,5:1; 3:1 per il testo grande: ≥24 px, o ≥18,66 px dal peso 700). Restituisce una stringa.
(() => {
  const rgb = (s) => { const m = s.match(/[\d.]+/g); return m ? m.map(Number) : [0, 0, 0, 0]; };
  const lum = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const sfondo = (el) => {
    for (let e = el; e; e = e.parentElement) {
      const c = rgb(getComputedStyle(e).backgroundColor);
      if ((c[3] ?? 1) > 0.5 && getComputedStyle(e).backgroundImage === 'none') return c;
      if (getComputedStyle(e).backgroundImage !== 'none' && e.tagName !== 'HTML') return null; // immagine: non misurabile
    }
    return [255, 255, 255, 1];
  };
  const fuori = new Set();
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) {
    const el = n.parentElement;
    if (!n.textContent.trim() || !el || el.closest('svg,script,style,[hidden],.sr,iframe,video')) continue;
    const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
    if (!r.width || !r.height || cs.visibility === 'hidden' || +cs.opacity === 0) continue;
    const bg = sfondo(el); if (!bg) continue;
    const c = rgb(cs.color); const a = lum(c), b = lum(bg);
    const k = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    const px = parseFloat(cs.fontSize), peso = +cs.fontWeight;
    const grande = px >= 24 || (px >= 18.66 && peso >= 700);
    if (k < (grande ? 3 : 4.5)) fuori.add(`${k.toFixed(2)} «${n.textContent.trim().slice(0, 40)}» ${cs.color} su rgb(${bg.slice(0, 3)}) ${px}px/${peso}`);
  }
  return fuori.size ? [...fuori].join('\n') : 'contrasto AA: nessun testo sotto soglia';
})()
