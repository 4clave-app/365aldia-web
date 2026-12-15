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
import os
import subprocess
import sys
from html.parser import HTMLParser

RADICE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ESCLUSE = ("demo/app/", "ayuda/app/", "scripts/", ".git/")
ATTRIBUTI = ("alt", "aria-label", "title", "placeholder")
VUOTI = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}

# ---------------------------------------------------------------------------------------------
# ECCEZIONI APPROVATE: (pagina, "testo prima", "testo dopo", data, chi, motivo).
# «testo prima» deve comparire UNA volta sola nel testo di prima della pagina (parole separate da
# uno spazio, ogni tag separa); se non c'è o c'è più volte, il controllo fallisce.
# ---------------------------------------------------------------------------------------------
_ILLUSTRAZIONE = {
    "it": "POLIZZA N. 7730/B Assicurazione R.C. Ufficio attività produttive Licenza di esercizio N. 0365 / 2024 Titolare Trattoria da Lucia s.r.l. Attività Somministrazione alimenti Rilasciata 30/06/2024 Valida fino al 30/06/2027 Il responsabile UFFICIO ATTIVITÀ PRODUTTIVE ★ VISTO ★ VISTO 2024 Promemoria ✓ 31/05 · 30 giorni ☐ 23/06 · 7 giorni ☐ 30/06 · oggi",
    "es": "PÓLIZA N.º 7730/B Seguro de resp. civil Municipio Dirección de Comercio Licencia de funcionamiento N.º 0365 / 2024 Titular Fonda Doña Lucía S.A. Giro Venta de alimentos Expedida 30/06/2024 Válida hasta 30/06/2027 El director MUNICIPIO ★ DIR. DE COMERCIO ★ VISTO BUENO Recordatorio ✓ 31/05 · 30 días ☐ 23/06 · 7 días ☐ 30/06 · hoy",
    "en": "POLICY NO. 7730/B Liability Insurance Business licensing office Business License No. 0365 / 2024 Holder Lucy's Kitchen LLC Activity Food service Issued 06/30/2024 Valid until 06/30/2027 Authorized officer LICENSING OFFICE ★ APPROVED ★ APPROVED 2024 Reminders ✓ 05/31 · 30 days ☐ 06/23 · 7 days ☐ 06/30 · today",
}
_TIMBRO = {"it": "AVVISATO 30 GIORNI PRIMA 365ALDIA", "es": "AVISADO 30 DÍAS ANTES 365ALDIA", "en": "ALERTED 30 DAYS BEFORE 365ALDIA"}
_SALTA = {"it": "Vai al contenuto", "es": "Ir al contenido", "en": "Skip to content"}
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

ECCEZIONI = []
for _l in ("it", "es", "en"):
    _p = "%s/index.html" % _l
    ECCEZIONI += [
        (_p, _SALTA[_l] + " " + _TIMBRO[_l], _SALTA[_l], "15/12/2026", "assistente",
         "via il timbro rosso decorativo (sprite SVG, nascosto ai lettori di schermo)"),
        (_p, _PRONTO[_l], _PRONTO[_l].replace(" Men", " Demo Men"), "15/12/2026", "assistente",
         "pulsante verde «Demo» nell'header, uguale nelle tre lingue"),
        (_p, _NOTA[_l][0] + " " + _ILLUSTRAZIONE[_l], _NOTA[_l][1], "15/12/2026", "assistente",
         "le 4 icone della bozza (variante B) al posto della riga «nota-hero»; via l'illustrazione decorativa "
         "della licenza di carta, al suo posto le schermate vere (il «senza carta» resta nel piano Gratis)"),
        (_p, _PASSO2[_l], _PASSO2[_l] + " " + _PASSO3[_l], "15/12/2026", "assistente",
         "terzo dei tre passaggi numerati: la frase in grassetto della prima schermata, ripetuta"),
    ]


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
        for p, a, b, data, chi, motivo in ECCEZIONI:
            print("%s · %s · %s: %s\n    - %s\n    + %s" % (p, data, chi, motivo, a, b or "(niente)"))
        return
    commit = next((x for x in sys.argv[1:] if not x.startswith("-")), "2228e60")
    uscita = []
    for p in pagine():
        vecchio = git_show(commit, p)
        if vecchio is None:
            continue  # pagina nuova (es. la prova del sistema grafico): non fa parte del sito di prima
        with open(os.path.join(RADICE, p), encoding="utf-8") as f:
            nuovo = f.read()
        tv, av = estrai(vecchio)
        tn, an = estrai(nuovo)
        for pag, a, b, data, chi, motivo in ECCEZIONI:
            if pag != p:
                continue
            n = tv.count(a)
            if n != 1:
                uscita.append("%s  [eccezione non applicabile: trovata %d volte] %s" % (p, n, a[:70]))
                continue
            tv = tv.replace(a, b)
        confronta(p + " (testo)", tv.split(), tn.split(), uscita)
        confronta(p + " (attributi)", av, an, uscita)
    r = subprocess.run(["git", "-C", RADICE, "ls-tree", "-r", "--name-only", commit], capture_output=True, text=True)
    for p in r.stdout.split():
        if p.endswith(".html") and not any(p.startswith(x) for x in ESCLUSE) and not os.path.exists(os.path.join(RADICE, p)):
            uscita.append("%s  [pagina sparita]" % p)
    if uscita:
        print("\n".join(uscita))
        sys.exit(1)


if __name__ == "__main__":
    main()
