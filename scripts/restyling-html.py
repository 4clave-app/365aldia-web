#!/usr/bin/env python3
"""Restyling 15/12/2026: costruisce it/es/en/index.html dalla versione di partenza (commit 2228e60)
cambiando SOLO struttura e classi. I testi restano quelli della pagina di partenza; gli unici testi
nuovi sono quelli approvati dall'assistente il 15/12/2026 (vedi ECCEZIONI in scripts/testo-visibile.py).

Uso: python3 scripts/restyling-html.py   (riscrive it/, es/, en/index.html)
"""
import os
import re
import subprocess
import sys

# Cartella del sito: variabile SITO, altrimenti la cartella che contiene scripts/ (così gira anche dal ramo
# «strumenti-sito» su qualunque worktree del sito: SITO=~/365AlDia/365aldia-web python3 .../questo.py)
RADICE = os.path.abspath(os.path.expanduser(os.environ.get("SITO") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
BASE = "2228e60"

# Testi nuovi approvati il 15/12/2026 (etichette delle 4 icone, variante B).
ETICHETTE = {
    "it": ["Professionisti, attività e famiglie", "Gratis per iniziare", "Android e iPhone", "Funziona senza internet"],
    "es": ["Profesionales, empresas y familias", "Gratis para empezar", "Android y iPhone", "Funciona sin internet"],
    "en": ["Professionals, businesses and families", "Free to start", "Android and iPhone", "Works offline"],
}


def svg(corpo, cls="ico"):
    return '<svg class="%s" viewBox="0 0 24 24" aria-hidden="true" focusable="false">%s</svg>' % (cls, corpo)


ICO = {
    "valigetta": '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5.5A1.5 1.5 0 0110.5 4h3A1.5 1.5 0 0115 5.5V7M3 12.5h18"/>',
    "stella": '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
    "telefono": '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M11 18h2"/>',
    "offline": '<path d="M2.5 8.8a14 14 0 0119 0M5.5 12.2a9.5 9.5 0 0113 0M8.8 15.5a5 5 0 016.4 0M3 3l18 18"/><path d="M12 19h.01"/>',
    "campana": '<path d="M6 16.5V11a6 6 0 0112 0v5.5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 004 0"/><path class="v" d="M19.5 5.5L21 4M20.5 9H22M3.5 5.5L2 4M3.5 9H2"/>',
    "calendario": '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M9 15l2 2 4-4"/>',
    "orologio": '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    "avvisi": '<path d="M6 16.5V11a6 6 0 0112 0v5.5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 004 0"/>',
    "negozio": '<path d="M4 9.5V20h16V9.5M3 9.5l1.5-5h15l1.5 5zM3 9.5a3 3 0 006 0 3 3 0 006 0 3 3 0 006 0"/><path d="M10 20v-5h4v5"/>',
    "chiave": '<path d="M14.5 6.5a4 4 0 015.2 5.2l-1.6-1.6-2.4.6-.6 2.4 1.6 1.6a4 4 0 01-5.2-5.2L5 15.9a1.9 1.9 0 002.7 2.7l6.6-6.6"/>',
    "casa": '<path d="M3.5 11L12 4l8.5 7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5.5h4V20"/>',
    "nuvola": '<path d="M7 18.5h10a4 4 0 00.6-7.95A5.5 5.5 0 006.9 9.3 4.6 4.6 0 007 18.5z"/>',
    "scudo": '<path d="M12 3l7.5 3v5.5c0 4.5-3.2 8.2-7.5 9.5-4.3-1.3-7.5-5-7.5-9.5V6z"/><path d="M9 12l2 2 4-4"/>',
    "ripeti": '<path d="M20 11a8 8 0 10-2.3 5.7"/><path d="M20 4.5V11h-6.5"/>',
    "tre": '<path d="M4 7h16M4 12h16M4 17h16"/>',
    "x": '<path d="M6 6l12 12M18 6L6 18"/>',
}


def sostituisci(s, vecchio, nuovo, n=1, flags=re.S):
    s2, k = re.subn(vecchio, nuovo, s, count=n, flags=flags)
    if k != n:
        sys.exit("restyling-html: modello non trovato %d volte (trovato %d): %s" % (n, k, vecchio[:80]))
    return s2


def trasforma(s, lingua):
    # ---- testa: un solo foglio di stile esterno, Inter servito da noi, CSP senza stili in linea
    s = sostituisci(s, r'<link rel="preload" href="/recursos/fuentes/archivo-800\.woff2"[^>]*>\n', "")
    s = sostituisci(s, r'<link rel="preload" href="/recursos/stile-c/courier-prime-400\.woff2"[^>]*>\n',
                    '<link rel="preload" href="/recursos/fuentes/InterVariable.woff2" as="font" type="font/woff2" crossorigin>\n'
                    '<link rel="stylesheet" href="/recursos/sito.css">\n')
    s = sostituisci(s, r"<style>.*?</style>\n", "")
    s = sostituisci(s, r"style-src 'sha256-[^']+'", "style-src 'self'")

    # ---- via lo sprite SVG (timbro e filtri dell'illustrazione decorativa, approvato 15/12/2026)
    s = sostituisci(s, r'<svg class="sprite".*?</defs>\n</svg>\n', "")

    # ---- la pagina es usava un altro nome di classe per le lingue: lo stesso nelle tre lingue
    s = s.replace('<nav class="idiomas"', '<nav class="lingue"')

    # ---- header: Presto disponibile secondario + Demo verde (approvato), menu a tre righe
    s = sostituisci(s, r'(</nav>\n    )<a class="btn btn-primario" href="#descargar">([^<]*)</a>',
                    r'\1<a class="btn btn-secundario btn-pronto" href="#descargar">\2</a>'
                    r'<a class="btn btn-primario btn-ir-demo" href="#demo">Demo</a>')
    # menu a tre righe: un pulsante (lo accende landing.js) e le voci subito dopo, stesso ordine del testo di prima.
    # Aperto, il pannello dell'header mostra voci, lingue e pulsanti (decisione dell'assistente 15/12/2026, §18.1).
    s = sostituisci(s, r'<details class="menu-movil"><summary>([^<]*)</summary><nav aria-label="([^"]*)">(.*?)</nav></details>',
                    lambda m: '<button class="menu-btn" type="button" aria-expanded="false" aria-controls="menu-voci" hidden>'
                    '<span class="sr">%s</span>%s%s</button><nav class="menu-voci" id="menu-voci" aria-label="%s">%s</nav>'
                    % (m.group(1), svg(ICO["tre"], "tre"), svg(ICO["x"], "x"), m.group(2), m.group(3)))

    # ---- logo: l'icona dell'app (quadrata, angoli arrotondati) al posto di cerchio e scritta (approvato 15/12/2026)
    s = sostituisci(s, r'(<a class="marca" href="[^"]*" aria-label="[^"]*">)<svg viewBox="0 0 30 30".*?</svg>365AlDia</a>',
                    r'\1<img src="/recursos/img/icono-64.png" srcset="/recursos/img/icono-64.png 1x, /recursos/img/icono-128.png 2x" width="40" height="40" alt="365AlDia"></a>', n=2)

    # ---- prima schermata
    s = sostituisci(s, r'<section class="hero"', '<section class="hero alterna"')
    s = sostituisci(s, r'(<span class="data">[^<]*)<svg.*?</svg>(</span>)', r"\1\2")
    s = sostituisci(s, r"(31&nbsp;maggio|31&nbsp;de&nbsp;mayo|May&nbsp;31)", r'<span class="verde">\1</span>')
    s = sostituisci(s, r'(</span>\.)<br>', r'\1 <br>')  # spazio prima dell'a capo: sul telefono il <br> non c'è
    s = sostituisci(s, r'<a class="link-video" href="#presentazione">',
                    '<a class="btn btn-secundario link-video" href="#presentazione">')
    nota = ''.join('<span>%s%s</span>' % (svg(ICO[i]), t)
                   for i, t in zip(["valigetta", "stella", "telefono", "offline"], ETICHETTE[lingua]))
    s = sostituisci(s, r'<p class="nota-hero">[^<]*</p>', '<p class="nota-hero">%s</p>' % nota)
    schermi = ('    <div class="hero-schermi" aria-hidden="true">\n'
               '      <div class="cornice"><img src="/recursos/img/demo-frio-{l}-1x.webp" srcset="/recursos/img/demo-frio-{l}-1x.webp 393w, /recursos/img/demo-frio-{l}.webp 786w" sizes="(min-width: 1024px) 250px, 45vw" width="393" height="852" alt="" fetchpriority="high"></div>\n'
               '      <div class="cornice"><img src="/recursos/img/mapa/frio-{l}-1x.webp" srcset="/recursos/img/mapa/frio-{l}-1x.webp 393w, /recursos/img/mapa/frio-{l}.webp 786w" sizes="(min-width: 1024px) 250px, 45vw" width="393" height="852" alt=""></div>\n'
               '    </div>\n').format(l=lingua)
    s = sostituisci(s, r'    <div class="tavolo" aria-hidden="true">.*?\n     </div>\n    </div>\n', schermi)

    # ---- avvisi: icona della sezione e tre passaggi (approvati 15/12/2026)
    forte = re.search(r'<p class="frase">.*?<strong>([^<]*)</strong>', s, re.S).group(1)
    m = re.search(r'<div class="cabeza"><h2 id="h-cambio">([^<]*)</h2><p>([^<]*)</p></div>', s)
    frase1, frase2 = m.group(2).split(". ", 1)
    passi = ''.join('<li class="passo"><span class="passo-num" aria-hidden="true"></span><span class="passo-testo">%s<span>%s</span></span></li>'
                    % (svg(ICO[i]), t) for i, t in zip(["calendario", "orologio", "avvisi"], [frase1 + ".", frase2, forte]))
    s = s.replace(m.group(0),
                  '<div class="cabeza cabeza-ico"><h2 id="h-cambio">%s</h2><span class="ico-sez" aria-hidden="true">%s</span></div>\n'
                  '    <ol class="passi">%s</ol>' % (m.group(1), svg(ICO["campana"], "c"), passi))
    s = sostituisci(s, r'<section id="cambio" class="av"', '<section id="cambio" class="av alterna"')
    for cls, ico in [("av-ok", "calendario"), ("av-am", "calendario"), ("av-oggi", "avvisi"), ("av-ro", "ripeti")]:
        s = sostituisci(s, r'(<li class="av-tappa %s">)' % cls, r'\1<span class="av-ico" aria-hidden="true">%s</span>' % svg(ICO[ico]).replace("\\", "\\\\"))

    # ---- in più: tre card sempre visibili; le linguette diventano salti alle card (solo telefono e tablet)
    def salti(mm):
        voci = re.findall(r'aria-controls="([^"]+)"[^>]*>([^<]*)</button>', mm.group(2))
        return '<nav class="salti" aria-label="%s">%s</nav>' % (mm.group(1), "".join('<a href="#%s">%s</a>' % v for v in voci))
    s = sostituisci(s, r'<div class="linguette" role="tablist" aria-label="([^"]*)" data-schede hidden>(.*?)</div>', salti)
    s = sostituisci(s, r'<div class="cartella">', '<div class="carte">')
    s = sostituisci(s, r' role="tabpanel" aria-labelledby="sch-tab-\d" tabindex="0"', "", n=3)

    # ---- per chi: 4 blocchi uniformi, l'etichetta di ogni caso in testa al suo blocco
    icone_casi = ["valigetta", "negozio", "chiave", "casa"]

    def casi(mm):
        bott = re.findall(r'<button[^>]*id="(tab-\d)"[^>]*>([^<]*)</button>', mm.group(2))
        casi.etichette = ['<p class="caso" id="%s"><span class="ico-caso" aria-hidden="true">%s</span>%s</p>'
                          % (i, svg(ICO[icone_casi[k]]), t) for k, (i, t) in enumerate(bott)]
        return '\n    </div>\n    <div class="casi" role="group" aria-label="%s">' % mm.group(1)
    s = sostituisci(s, r'<div class="env chi">\n    <div>', '<div class="env">\n    <div class="chi-cabeza">')
    s = sostituisci(s, r'\n      <div class="scegli" role="tablist" aria-label="([^"]*)" hidden>(.*?)</div>\n    </div>\n    <div>', casi)
    s = sostituisci(s, r'(<div class="panel" id="panel-\d") role="tabpanel"', r'\1 role="group"', n=4)
    for k in range(4):  # ogni etichetta subito prima del suo blocco (approvato dall'assistente il 15/12/2026: stesso testo, altro ordine)
        s = sostituisci(s, r'(\n    )(<div class="panel" id="panel-%d")' % k, lambda m, k=k: m.group(1) + casi.etichette[k] + m.group(1) + m.group(2))
    s = sostituisci(s, r'<section id="para-quien"', '<section id="para-quien" class="alterna"')

    # ---- privacy: icone lineari nei tre nodi
    for ico in ["telefono", "nuvola"]:
        s = sostituisci(s, r'<div class="sp-box"><b>', '<div class="sp-box"><span class="ico-nodo" aria-hidden="true">%s</span><b>' % svg(ICO[ico]))
    s = sostituisci(s, r'<div class="sp-box sp-noi"><b>', '<div class="sp-box sp-noi"><span class="ico-nodo" aria-hidden="true">%s</span><b>' % svg(ICO["scudo"]))

    # ---- prezzi: il Plus con il pulsante verde (specifiche §13), il Gratis resta secondario
    s = sostituisci(s, r'(<h3>Plus</h3>.*?)<a class="btn btn-secundario" href="#descargar">', r'\1<a class="btn btn-primario" href="#descargar">')

    # ---- prezzi su sfondo alterno
    s = sostituisci(s, r'<section id="precios"', '<section id="precios" class="alterna"')

    # ---- invito finale: via il timbro rosso (approvato 15/12/2026)
    s = sostituisci(s, r'    <div class="timbro" aria-hidden="true"><svg viewBox="0 0 330 150"><use href="#s-timbro"/></svg></div>\n', "")
    s = sostituisci(s, r'<section class="cierre"', '<section class="cierre alterna"')
    # invito finale: il pulsante verde della prima schermata, ripetuto (decisione dell'assistente 15/12/2026, §16)
    prova = re.search(r'(<a class="btn btn-primario pulsante" href="#demo">[^<]*<svg.*?</svg></a>)', s, re.S).group(1)
    s = sostituisci(s, r'(<h2 id="h-cierre">[^<]*</h2>\n    <p>[^<]*</p>\n)',
                    lambda m: m.group(1) + '    <p class="cierre-azione">%s</p>\n' % prova.replace("btn btn-primario pulsante", "btn btn-primario"))
    return s


def carica_correzioni():
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import correzioni_testi
    return correzioni_testi.controlla(), correzioni_testi.pagina


def correggi_testi(s, pag):
    """Le correzioni dei testi approvate (scripts/correzioni_testi.py) per la pagina «pag».
    Con «html» si sostituisce quel pezzo esatto; senza, la frase (com'è, oppure con &#x27; e &amp; come nell'HTML).
    Il numero di comparse deve essere esattamente «volte», se no si ferma."""
    import html as h
    correzioni, pagina = carica_correzioni()
    forma = lambda t: h.escape(t, quote=False).replace("'", "&#x27;")
    for c in correzioni:
        if pagina(c) != pag:
            continue
        if c["html"]:
            coppie = [c["html"]]
        else:
            vv = c["vecchio"] if isinstance(c["vecchio"], list) else [c["vecchio"]]
            nn = c["nuovo"] if isinstance(c["nuovo"], list) else [c["nuovo"]]
            coppie = list(zip(vv, nn))
        for v0, n0 in coppie:
            for v, n in ((v0, n0), (forma(v0), forma(n0))):
                k = s.count(v)
                if k == c["volte"]:
                    s = s.replace(v, n)
                    break
                if k > 0:
                    sys.exit("correzione %s (%s): «%s» compare %d volte invece di %d" % (pag, c["rif"], v0[:60], k, c["volte"]))
            else:
                sys.exit("correzione %s (%s): «%s» non trovata nell'HTML" % (pag, c["rif"], v0[:60]))
    return s


def main():
    for lingua in ("it", "es", "en"):
        percorso = "%s/index.html" % lingua
        orig = subprocess.run(["git", "-C", RADICE, "show", "%s:%s" % (BASE, percorso)],
                              capture_output=True, check=True).stdout.decode("utf-8")
        nuovo = correggi_testi(trasforma(orig, lingua), percorso)  # prima tutto il lavoro, poi la scrittura
        with open(os.path.join(RADICE, percorso), "w", encoding="utf-8") as f:
            f.write(nuovo)
        print("scritto", percorso)
    # le altre pagine con correzioni dei testi: dalla versione di partenza più le correzioni
    correzioni, pagina = carica_correzioni()
    for percorso in sorted({pagina(c) for c in correzioni} - {"it/index.html", "es/index.html", "en/index.html"}):
        orig = subprocess.run(["git", "-C", RADICE, "show", "%s:%s" % (BASE, percorso)],
                              capture_output=True, check=True).stdout.decode("utf-8")
        nuovo = correggi_testi(orig, percorso)
        with open(os.path.join(RADICE, percorso), "w", encoding="utf-8") as f:
            f.write(nuovo)
        print("scritto", percorso)


if __name__ == "__main__":
    main()
