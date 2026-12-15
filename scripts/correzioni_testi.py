"""Correzioni dei TESTI approvate (Stefano e assistente), una riga per frase e per lingua.

Ogni riga: (lingua, "frase vecchia", "frase nuova", "data", "chi ha approvato", "motivo").
- La frase vecchia va scritta come si LEGGE nella pagina (apostrofi e accenti veri, niente &#x27;), e deve
  comparire UNA volta sola nella homepage di quella lingua (it/, es/, en/index.html).
- scripts/restyling-html.py la sostituisce nell'HTML; scripts/testo-visibile.py la tratta come eccezione
  approvata: il controllo fallisce se la frase vecchia non c'è o c'è più volte.
Esempio (finto, NON attivo):
    ("it", "Cosa devi tenere in regola?", "Che cosa devi tenere in regola?", "15/12/2026", "Stefano e assistente", "chiarezza"),
"""

CORREZIONI = [
]


def controlla():
    """Ogni riga: 6 campi di testo non vuoti (salvo il motivo), lingua it/es/en. Se no, si ferma."""
    import sys
    for i, r in enumerate(CORREZIONI, 1):
        if not isinstance(r, tuple) or len(r) != 6 or not all(isinstance(x, str) for x in r):
            sys.exit("correzioni_testi.py, riga %d: servono 6 campi di testo" % i)
        if r[0] not in ("it", "es", "en"):
            sys.exit("correzioni_testi.py, riga %d: lingua «%s» (deve essere it, es o en)" % (i, r[0]))
        if not r[1].strip() or not r[2].strip() or not r[3].strip() or not r[4].strip():
            sys.exit("correzioni_testi.py, riga %d: frase vecchia, frase nuova, data e chi non possono essere vuoti" % i)
    return CORREZIONI
