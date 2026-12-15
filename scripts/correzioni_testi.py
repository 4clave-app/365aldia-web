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
