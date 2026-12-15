#!/usr/bin/env python3
"""Controllo del testo visibile: prima (commit di riferimento) e dopo (i file della cartella).

Per ogni pagina HTML del sito (escluse le app in demo/app/ e ayuda/app/) estrae:
  - il testo di tutto il <body> (anche dentro gli SVG) e il <title>, senza <script> e <style>;
  - gli attributi letti o mostrati alle persone: alt, aria-label, title, placeholder, la meta description.

Confronto: le parole devono essere le stesse, nello stesso ordine, con le stesse maiuscole e la stessa
punteggiatura. Non contano gli spazi e gli a capo, né il punto in cui un tag divide il testo
(«<span>31 maggio</span>.» e «31 maggio.» sono uguali): si confrontano i caratteri senza spazi.
Le sole differenze ammesse sono le ECCEZIONI APPROVATE qui sotto, ognuna con data e motivo:
si applicano al testo di prima, e poi il confronto deve dare zero differenze.

Uso:  python3 scripts/testo-visibile.py [COMMIT_PRIMA]      (predefinito 2228e60)
      python3 scripts/testo-visibile.py --eccezioni           (elenca le eccezioni approvate)
Uscita vuota e codice 0 = testo identico (a parte le eccezioni approvate). Codice 1 = differenze.
"""
import difflib
import re
import os
import subprocess
import sys
from html.parser import HTMLParser

# Cartella del sito: variabile SITO, altrimenti la cartella che contiene scripts/ (così gira anche dal ramo
# «strumenti-sito» su qualunque worktree del sito: SITO=~/365AlDia/365aldia-web python3 .../questo.py)
RADICE = os.path.abspath(os.path.expanduser(os.environ.get("SITO") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
ESCLUSE = ("demo/app/", "ayuda/app/", "scripts/", ".git/")
ATTRIBUTI = ("alt", "aria-label", "title", "placeholder")
VUOTI = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}

# ---------------------------------------------------------------------------------------------
# ECCEZIONI APPROVATE: (pagina, "testo prima", "testo dopo", data, chi, motivo[, tipo, volte]).
# tipo «testo» (predefinito): parole separate da uno spazio, ogni tag separa.
# tipo «attributi»: righe «nome=valore» separate da \n.
# «testo prima» deve comparire esattamente «volte» volte (predefinito 1), se no il controllo fallisce.
# ---------------------------------------------------------------------------------------------
_ILLUSTRAZIONE = {
    "it": "POLIZZA N. 7730/B Assicurazione R.C. Ufficio attività produttive Licenza di esercizio N. 0365 / 2024 Titolare Trattoria da Lucia s.r.l. Attività Somministrazione alimenti Rilasciata 30/06/2024 Valida fino al 30/06/2027 Il responsabile UFFICIO ATTIVITÀ PRODUTTIVE ★ VISTO ★ VISTO 2024 Promemoria ✓ 31/05 · 30 giorni ☐ 23/06 · 7 giorni ☐ 30/06 · oggi",
    "es": "PÓLIZA N.º 7730/B Seguro de resp. civil Municipio Dirección de Comercio Licencia de funcionamiento N.º 0365 / 2024 Titular Fonda Doña Lucía S.A. Giro Venta de alimentos Expedida 30/06/2024 Válida hasta 30/06/2027 El director MUNICIPIO ★ DIR. DE COMERCIO ★ VISTO BUENO Recordatorio ✓ 31/05 · 30 días ☐ 23/06 · 7 días ☐ 30/06 · hoy",
    "en": "POLICY NO. 7730/B Liability Insurance Business licensing office Business License No. 0365 / 2024 Holder Lucy's Kitchen LLC Activity Food service Issued 06/30/2024 Valid until 06/30/2027 Authorized officer LICENSING OFFICE ★ APPROVED ★ APPROVED 2024 Reminders ✓ 05/31 · 30 days ☐ 06/23 · 7 days ☐ 06/30 · today",
}
_TIMBRO = {"it": "AVVISATO 30 GIORNI PRIMA 365ALDIA", "es": "AVISADO 30 DÍAS ANTES 365ALDIA", "en": "ALERTED 30 DAYS BEFORE 365ALDIA"}
_SALTA = {"it": "Vai al contenuto", "es": "Ir al contenido", "en": "Skip to content"}
_DUBBI = {"it": "Dubbi? Scrivici", "es": "¿Dudas? Escríbenos", "en": "Questions? Write to us"}
_INIZIO = {"it": "aria-label=365AlDia, inizio", "es": "aria-label=365AlDia, inicio", "en": "aria-label=365AlDia, home"}
_PRONTO = {"it": "Presto disponibile Menu", "es": "Muy pronto Menú", "en": "Coming soon Menu"}
_NOTA = {
    "it": ("Per professionisti, attività e famiglie. Gratis per iniziare, senza carta di credito, su Android e iPhone. Funziona senza internet.",
           "Professionisti, attività e famiglie Gratis per iniziare Android e iPhone Funziona senza internet"),
    "es": ("Para profesionales, empresas y familias. Gratis para empezar, sin tarjeta, en Android y iPhone. Funciona sin internet.",
           "Profesionales, empresas y familias Gratis para empezar Android y iPhone Funciona sin internet"),
    "en": ("For professionals, businesses and families. Free to start, no card needed, on Android and iPhone. Works offline.",
           "Professionals, businesses and families Free to start Android and iPhone Works offline"),
}
_PASSO2 = {"it": "Ti avvisiamo alle 8 del mattino.", "es": "Te avisamos a las 8 de la mañana.", "en": "We remind you at 8 in the morning."}
_PASSO3 = {"it": "30 giorni prima, 7 giorni prima e il giorno stesso", "es": "30 días antes, 7 días antes y el mismo día",
           "en": "30 days before, 7 days before and on the day"}

# Pagine tolte con approvazione: (pagina, data, chi, motivo)
PAGINE_TOLTE_ELENCO = [
    ("%s/prova-c/index.html" % _l, "15/12/2026", "assistente", "bozze di stile del 14/12, superate dal restyling")
    for _l in ("it", "es", "en")
]
PAGINE_TOLTE = {x[0] for x in PAGINE_TOLTE_ELENCO}

ECCEZIONI = []
for _l in ("it", "es", "en"):
    _p = "%s/index.html" % _l
    ECCEZIONI += [
        (_p, _SALTA[_l] + " " + _TIMBRO[_l], _SALTA[_l], "15/12/2026", "assistente",
         "via il timbro rosso decorativo (sprite SVG, nascosto ai lettori di schermo)"),
        (_p, _SALTA[_l] + " 365AlDia", _SALTA[_l], "15/12/2026", "assistente",
         "logo: l'icona dell'app al posto di cerchio e scritta nell'header, come nella bozza (alt «365AlDia»)"),
        (_p, _DUBBI[_l] + " 365AlDia", _DUBBI[_l], "15/12/2026", "assistente",
         "logo: l'icona dell'app al posto di cerchio e scritta nel footer (alt «365AlDia»)"),
        (_p, _INIZIO[_l], _INIZIO[_l] + "\nalt=365AlDia", "15/12/2026", "assistente",
         "logo: alt dell'icona dell'app uguale al nome di oggi, header e footer", "attributi", 2),
        (_p, _PRONTO[_l], _PRONTO[_l].replace(" Men", " Demo Men"), "15/12/2026", "assistente",
         "pulsante verde «Demo» nell'header, uguale nelle tre lingue"),
        (_p, _NOTA[_l][0] + " " + _ILLUSTRAZIONE[_l], _NOTA[_l][1], "15/12/2026", "assistente",
         "le 4 icone della bozza (variante B) al posto della riga «nota-hero»; via l'illustrazione decorativa "
         "della licenza di carta, al suo posto le schermate vere (il «senza carta» resta nel piano Gratis)"),
        (_p, _PASSO2[_l], _PASSO2[_l] + " " + _PASSO3[_l], "15/12/2026", "assistente",
         "terzo dei tre passaggi numerati: la frase in grassetto della prima schermata, ripetuta"),
    ]


def riordino_casi(vecchio_html, testo):
    """Eccezione approvata dall'assistente il 15/12/2026 (proposta dal revisore, accessibilità): in «Cosa devi tenere in regola?» ogni etichetta
    del caso (prima: le 4 linguette in fila) sta ora subito prima del suo blocco. Stesse parole, altro ordine.
    Restituisce (prima, dopo) calcolati dalla pagina di prima: etichette L0..L3 e blocchi P0..P3 (ognuno inizia col suo h3)."""
    import re
    sez = re.search(r'<section id="para-quien".*?</section>', vecchio_html, re.S)
    if not sez:
        return None
    etichette = [" ".join(estrai("<body>%s</body>" % x)[0].split()) for x in re.findall(r'role="tab"[^>]*>([^<]*)</button>', sez.group(0))]
    titoli = [" ".join(estrai("<body>%s</body>" % x)[0].split()) for x in re.findall(r"<h3>(.*?)</h3>", sez.group(0), re.S)]
    if len(etichette) != 4 or len(titoli) != 4:
        return None
    inizio = " ".join(etichette) + " " + titoli[0]
    i = testo.find(inizio)
    if i < 0:
        return None
    j = i + len(" ".join(etichette)) + 1
    pos = [testo.find(t, j) for t in titoli]
    if min(pos) < 0 or pos != sorted(pos) or pos[0] != j:
        return None
    # fine dell'ultimo blocco: inizio del titolo della sezione dopo (privacy)
    dopo_sez = re.search(r'id="h-priv">([^<]*)<', vecchio_html)
    fine = testo.find(" ".join(dopo_sez.group(1).split()), pos[3]) if dopo_sez else -1
    if fine < 0:
        return None
    blocchi = [testo[pos[k]:(pos[k + 1] if k < 3 else fine)].strip() for k in range(4)]
    prima = testo[i:fine].strip()
    dopo = " ".join(e + " " + b for e, b in zip(etichette, blocchi))
    return prima, dopo


def invito_finale(vecchio_html, testo):
    """Eccezione approvata dall'assistente il 15/12/2026 (§16): nell'invito finale, dopo la sua frase, il pulsante verde
    della prima schermata ripetuto («Provala qui, senza installare» / «Pruébala aquí, sin instalar» / «Try it here,
    no install»). Calcolata dalla pagina di prima: frase dell'invito + testo del pulsante della prima schermata."""
    import re
    frase = re.search(r'<h2 id="h-cierre">[^<]*</h2>\s*<p>([^<]*)</p>', vecchio_html)
    bott = re.search(r'class="btn btn-primario pulsante" href="#demo">([^<]*)<', vecchio_html)
    if not frase or not bott:
        return None
    f = " ".join(estrai("<body><p>%s</p></body>" % frase.group(1))[0].split())
    b = " ".join(estrai("<body><p>%s</p></body>" % bott.group(1))[0].split())
    return f, f + " " + b


class Estrattore(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.pila = []
        self.parole = []      # testo del body e del <title>
        self.attributi = []   # "nome=valore" in ordine

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        for nome in ATTRIBUTI:
            if a.get(nome):
                self.attributi.append("%s=%s" % (nome, " ".join(a[nome].split())))
        if tag == "meta" and a.get("name") == "description":
            self.attributi.append("description=" + " ".join((a.get("content") or "").split()))
        if tag not in VUOTI:
            self.pila.append(tag)

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in VUOTI and self.pila and self.pila[-1] == tag:
            self.pila.pop()

    def handle_endtag(self, tag):
        if tag in VUOTI:
            return
        for i in range(len(self.pila) - 1, -1, -1):
            if self.pila[i] == tag:
                del self.pila[i:]
                return

    def handle_data(self, data):
        if "script" in self.pila or "style" in self.pila:
            return
        if "body" not in self.pila and "title" not in self.pila:
            return
        self.parole.extend(data.split())


def estrai(testo):
    e = Estrattore()
    e.feed(testo)
    e.close()
    return " ".join(e.parole), e.attributi


def pagine():
    trovate = []
    for cartella, sotto, file in os.walk(RADICE):
        rel = os.path.relpath(cartella, RADICE)
        rel = "" if rel == "." else rel + "/"
        if any(rel.startswith(x) for x in ESCLUSE):
            sotto[:] = []
            continue
        trovate += [rel + f for f in file if f.endswith(".html")]
    return sorted(trovate)


def git_show(commit, percorso):
    r = subprocess.run(["git", "-C", RADICE, "show", "%s:%s" % (commit, percorso)], capture_output=True)
    return r.stdout.decode("utf-8") if r.returncode == 0 else None


def senza_spazi(s):
    return "".join(s.split())


def confronta(nome, prima, dopo, uscita):
    """prima/dopo: liste di parole. Uguali se i caratteri (senza spazi) sono uguali."""
    if senza_spazi(" ".join(prima)) == senza_spazi(" ".join(dopo)):
        return
    for op, i1, i2, j1, j2 in difflib.SequenceMatcher(a=prima, b=dopo, autojunk=False).get_opcodes():
        if op == "equal":
            continue
        a, b = " ".join(prima[i1:i2]), " ".join(dopo[j1:j2])
        if senza_spazi(a) == senza_spazi(b):
            continue
        uscita.append("%s  [%s] ...%s\n    - %s\n    + %s" % (
            nome, op, " ".join(prima[max(0, i1 - 6):i1]), a or "(niente)", b or "(niente)"))


def main():
    if "--eccezioni" in sys.argv:
        for pag, data, chi, motivo in PAGINE_TOLTE_ELENCO:
            print("%s · %s · %s: pagina tolta (%s)" % (pag, data, chi, motivo))
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        import correzioni_testi
        for c in correzioni_testi.controlla():
            print("%s · %s · %s: correzione %s\n    - %s\n    + %s%s" % (correzioni_testi.pagina(c), c["data"], c["chi"], c["rif"],
                  c["vecchio"], c["nuovo"], "".join("\n    attributo: %s → %s" % x for x in c["attr"])))
        print("it/es/en index.html · 15/12/2026 · assistente: invito finale, il pulsante verde della prima schermata ripetuto (§16)")
        print("it/es/en index.html · 15/12/2026 · assistente (proposta del revisore): «Cosa devi tenere in regola?», "
              "ogni etichetta del caso subito prima del suo blocco (stesse parole, altro ordine; calcolato dalla pagina di prima)")
        for ecc in ECCEZIONI:
            p, a, b, data, chi, motivo = ecc[:6]
            print("%s · %s · %s: %s\n    - %s\n    + %s" % (p, data, chi, motivo, a.replace("\n", " | "), b.replace("\n", " | ") or "(niente)"))
        return
    commit = next((x for x in sys.argv[1:] if not x.startswith("-")), "2228e60")
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import correzioni_testi
    correzioni, pagina_corr = correzioni_testi.controlla(), correzioni_testi.pagina
    uscita = []
    for p in pagine():
        vecchio = git_show(commit, p)
        if vecchio is None:
            continue  # pagina nuova (es. la prova del sistema grafico): non fa parte del sito di prima
        with open(os.path.join(RADICE, p), encoding="utf-8") as f:
            nuovo = f.read()
        tv, av = estrai(vecchio)
        tn, an = estrai(nuovo)
        if p in ("it/index.html", "es/index.html", "en/index.html"):
            r = riordino_casi(vecchio, tv)
            if r is None or tv.count(r[0]) != 1:
                uscita.append("%s  [eccezione «riordino dei casi» non applicabile]" % p)
            else:
                tv = tv.replace(r[0], r[1])
            r = invito_finale(vecchio, tv)
            if r is None or tv.count(r[0]) != 1:
                uscita.append("%s  [eccezione «pulsante dell'invito finale» non applicabile]" % p)
            else:
                tv = tv.replace(r[0], r[1])
        av = "\n".join(av)
        for ecc in ECCEZIONI:
            pag, a, b = ecc[:3]
            tipo = ecc[6] if len(ecc) > 6 else "testo"
            volte = ecc[7] if len(ecc) > 7 else 1
            if pag != p:
                continue
            n = (tv if tipo == "testo" else av).count(a)
            if n != volte:
                uscita.append("%s  [eccezione non applicabile: trovata %d volte invece di %d] %s" % (p, n, volte, a[:70]))
                continue
            if tipo == "testo":
                tv = tv.replace(a, b)
            else:
                av = av.replace(a, b)
        # correzioni dei testi approvate (scripts/correzioni_testi.py), dopo le eccezioni del restyling
        for c in correzioni:
            if pagina_corr(c) != p:
                continue
            vv = c["vecchio"] if isinstance(c["vecchio"], list) else [c["vecchio"]]
            nn = c["nuovo"] if isinstance(c["nuovo"], list) else [c["nuovo"]]
            for v, n_ in zip(vv, nn):
                if not v:
                    continue
                v, n_ = " ".join(v.split()), " ".join(n_.split())
                volte = 1 if isinstance(c["vecchio"], list) else c["volte"]
                # gli spazi non contano (un tag fra «video» e «:» separa le parole): fra un carattere e l'altro
                # può esserci uno spazio o no
                modello = re.compile(r"\s?".join(re.escape(ch) for ch in v.replace(" ", "")))
                trovate = len(modello.findall(tv))
                if trovate != volte:
                    uscita.append("%s  [correzione %s non applicabile: «%s» trovata %d volte invece di %d]" % (p, c["rif"], v[:60], trovate, volte))
                else:
                    tv = modello.sub(lambda m: n_, tv)
            for a_v, a_n in c["attr"]:
                righe = av.split("\n")
                if righe.count(a_v) != 1:
                    uscita.append("%s  [correzione %s non applicabile all'attributo «%s»]" % (p, c["rif"], a_v[:60]))
                    continue
                k = righe.index(a_v)
                righe[k:k + 1] = [a_n] if a_n else []
                av = "\n".join(righe)
        av = av.split("\n") if av else []
        confronta(p + " (testo)", tv.split(), tn.split(), uscita)
        confronta(p + " (attributi)", av, an, uscita)
    r = subprocess.run(["git", "-C", RADICE, "ls-tree", "-r", "--name-only", commit], capture_output=True, text=True)
    for p in r.stdout.split():
        if p in PAGINE_TOLTE:
            continue
        if p.endswith(".html") and not any(p.startswith(x) for x in ESCLUSE) and not os.path.exists(os.path.join(RADICE, p)):
            uscita.append("%s  [pagina sparita]" % p)
    if uscita:
        print("\n".join(uscita))
        sys.exit(1)


if __name__ == "__main__":
    main()
