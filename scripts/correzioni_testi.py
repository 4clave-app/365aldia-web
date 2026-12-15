"""Correzioni dei TESTI approvate (Stefano e assistente), una riga per frase e per lingua.

Rapporto: ~/365AlDia/Documenti/restyling/REVISIONE_TESTI.md (punti A, M, B). Ogni riga è un dizionario:
  dove     «it», «es», «en» (la homepage di quella lingua) oppure il percorso di un'altra pagina («it/curso/index.html»);
  vecchio  la frase come si LEGGE nella pagina (apostrofi veri, niente &#x27;), dopo il restyling e le eccezioni;
           anche una lista di frasi, quando la stessa correzione va in più punti (ognuna deve comparire una volta);
  nuovo    la frase nuova (o la lista, nello stesso ordine);
  rif      il punto del rapporto;
  facoltativi:
  html     (html_vecchio, html_nuovo): quando la correzione cambia anche tag o link, nell'HTML si sostituisce
           questo pezzo esatto invece della frase;
  attr     [(«nome=valore» di prima, «nome=valore» nuovo o «» se tolto)]: alt, aria-label…;
  volte    quante volte deve comparire (predefinito 1).
Le pagine che non sono homepage si ricostruiscono dalla versione di 2228e60 più queste correzioni.
scripts/restyling-html.py applica le righe all'HTML; scripts/testo-visibile.py le usa come eccezioni approvate.
Se una frase non c'è, o c'è un numero di volte diverso da «volte», tutti e due si fermano.
"""

DATA = "15/12/2026"
CHI = "assistente 15/12"

_R = []


def r(dove, vecchio, nuovo, rif, html=None, attr=None, volte=1, chi=CHI):
    _R.append({"dove": dove, "vecchio": vecchio, "nuovo": nuovo, "rif": rif, "html": html, "attr": attr or [],
               "volte": volte, "data": DATA, "chi": chi})


# ---- A1: l'elenco dei mestieri diventa «Per avvocati, …» (e in es «¿Qué necesitas…?»)
for l, eti, vecchi, nuova in [
    ("it", "Chi la usa", ["Avvocati", "Commercialisti", "Medici", "Architetti", "Ristoranti", "Negozi", "Officine", "Famiglie"],
     "Per avvocati, commercialisti, medici, architetti, ristoranti, negozi, officine e famiglie."),
    ("es", "Quién la usa", ["Abogados", "Contadores", "Médicos", "Arquitectos", "Restaurantes", "Tiendas", "Talleres", "Familias"],
     "Para abogados, contadores, médicos, arquitectos, restaurantes, tiendas, talleres y familias."),
    ("en", "Who uses it", ["Lawyers", "Accountants", "Doctors", "Architects", "Restaurants", "Shops", "Workshops", "Families"],
     "For lawyers, accountants, doctors, architects, restaurants, shops, workshops and families."),
]:
    r(l, " ".join(vecchi), nuova, "A1",
      html=('<ul class="mestieri" aria-label="%s">%s</ul>' % (eti, "".join("<li>%s</li>" % v for v in vecchi)),
            '<p class="mestieri">%s</p>' % nuova),
      attr=[("aria-label=" + eti, "")])
r("es", "¿Qué tienes que tener al día?", "¿Qué necesitas tener al día?", "A1")

# ---- A3: WhatsApp nel Gratis è un messaggio già scritto
r("it", "Avviso su WhatsApp al tuo dipendente", "Messaggio WhatsApp già scritto da mandare al dipendente", "A3")
r("es", "Aviso por WhatsApp a tu empleado", "Mensaje de WhatsApp listo para enviar a tu empleado", "A3")
r("en", "WhatsApp reminder to your employee", "Ready-to-send WhatsApp message for your employee", "A3")

# ---- A4 + M4: prima voce del Plus «Tutto quello del Gratis»; «voci salvate / Salvati» detti per esteso
for l, gratis_v, gratis_n, plus_v, plus_n, tutto in [
    ("it", "Fino a 10 scadenze e voci salvate", "Fino a 10 fra scadenze e documenti senza scadenza",
     "Scadenze e Salvati senza limite", "Scadenze e documenti senza scadenza, senza limiti", "Tutto quello del Gratis"),
    ("es", "Hasta 10 vencimientos y guardados", "Hasta 10 entre vencimientos y documentos sin vencimiento",
     "Vencimientos y Guardados sin límite", "Vencimientos y documentos sin vencimiento, sin límite", "Todo lo del Gratis"),
    ("en", "Up to 10 deadlines and saved items", "Up to 10 deadlines and non-expiring documents in total",
     "Unlimited deadlines and Saved items", "Unlimited deadlines and non-expiring documents", "Everything in Free"),
]:
    r(l, gratis_v, gratis_n, "M4")
    r(l, plus_v, tutto + " " + plus_n, "A4 + M4", html=("<li>%s</li>" % plus_v, "<li>%s</li><li>%s</li>" % (tutto, plus_n)))

# ---- A5: «E se perdo il telefono?» (testo corretto da L sul codice, approvato dall'assistente)
r("it", "Installa l'app su quello nuovo ed entra con la tua email. Recuperi tutto dalla copia sul tuo Google Drive.",
  "Installa l'app sul nuovo telefono ed entra con la tua email. Se hai attivato la copia sul tuo Google Drive, recuperi tutto. "
  "Senza copia recuperi le scadenze con le loro date, ma non foto, file, numeri, importi e note.", "A5")
r("es", "Instala la app en el nuevo y entra con tu correo. Recuperas todo desde la copia en tu Google Drive.",
  "Instala la app en el nuevo y entra con tu correo. Si activaste la copia en tu Google Drive, recuperas todo. "
  "Sin la copia, recuperas tus vencimientos con sus fechas, pero no las fotos, los archivos, los números, los montos ni las notas.", "A5")
r("en", "Install the app on the new one and sign in with your email. You get everything back from the backup in your Google Drive.",
  "Install the app on the new phone and sign in with your email. If you turned on the backup in your Google Drive, you get everything back. "
  "Without it, you get your deadlines and dates back, but not photos, files, numbers, amounts or notes.", "A5")

# ---- A6: schema della privacy
r("it", "solo cosa scade e quando", "solo ciò che serve per gli avvisi: cosa scade, quando e di chi", "A6")
r("es", "solo qué vence y cuándo", "solo lo necesario para avisarte: qué vence, cuándo y de quién", "A6")
r("en", "only what expires and when", "only what reminders need: what expires, when and whose", "A6")

# ---- A8: corso in video. FAQ: frase nuova; in it ed en il link porta alla presentazione finché mancano i video
r("it", "Corso in video: un video breve per ogni schermata dell'app.", "Corso in video: video brevi per iniziare a usare l'app.", "A8",
  html=('<a href="/it/curso/">Corso in video</a>: un video breve per ogni schermata dell&#x27;app.',
        '<a href="#presentazione">Corso in video</a>: video brevi per iniziare a usare l&#x27;app.'))
r("es", "Curso en video: un video corto para cada pantalla de la app.", "Curso en video: videos cortos para empezar a usar la app.", "A8",
  html=('<a href="/es/curso/">Curso en video</a>: un video corto para cada pantalla de la app.',
        '<a href="/es/curso/">Curso en video</a>: videos cortos para empezar a usar la app.'))
r("en", "Video course: a short video for each screen of the app.", "Video course: short videos to get started with the app.", "A8",
  html=('<a href="/en/curso/">Video course</a>: a short video for each screen of the app.',
        '<a href="#presentazione">Video course</a>: short videos to get started with the app.'))
for pag, cap, vecchi in [
    ("it/curso/index.html", "Capitolo", ["3 · Attiva l'app", "4 · Le tue scadenze", "6 · Il tuo team", "7 · Avvisi"]),
    ("es/curso/index.html", "Capítulo", ["3 · Activa la app", "4 · Tus vencimientos", "6 · Tu equipo", "7 · Avisos"]),
    ("en/curso/index.html", "Chapter", ["3 · Get started", "4 · Your due dates", "6 · Your team", "7 · Reminders"]),
]:
    for k, v in enumerate(vecchi):
        nuovo = "%d%s" % (k + 2, v[1:])
        nuovo = nuovo.replace("Il tuo team", "La tua squadra").replace("Your due dates", "Your deadlines")  # B8
        r(pag, "%s %s" % (cap, v), "%s %s" % (cap, nuovo), "A8" + (" + B8" if nuovo[1:] != v[1:] else ""))

# ---- A9: eliminar-cuenta it/en, la frase dei 12 mesi che c'era solo in spagnolo
r("eliminar-cuenta/it/index.html", "Eliminare l'account non annulla",
  "I tuoi dati possono restare, cifrati, nelle nostre copie di sicurezza fino a 12 mesi e un giorno. Poi si cancellano da soli. "
  "Eliminare l'account non annulla", "A9",
  html=("</ul>\n<p>Eliminare l'account <strong>non annulla</strong>",
        "</ul>\n<p>I tuoi dati possono restare, cifrati, nelle nostre copie di sicurezza fino a 12 mesi e un giorno. "
        "Poi si cancellano da soli.</p>\n<p>Eliminare l'account <strong>non annulla</strong>"))
r("eliminar-cuenta/en/index.html", "Deleting the account does not cancel",
  "Your data may remain, encrypted, in our backups for up to 12 months and one day. After that they are deleted automatically. "
  "Deleting the account does not cancel", "A9",
  html=("</ul>\n<p>Deleting the account <strong>does not cancel</strong>",
        "</ul>\n<p>Your data may remain, encrypted, in our backups for up to 12 months and one day. "
        "After that they are deleted automatically.</p>\n<p>Deleting the account <strong>does not cancel</strong>"))

# ---- A10: in alto via «Presto disponibile» (resta «Demo»); i pulsanti dei piani portano alla demo
for l, pronto, prova in [("it", "Presto disponibile", "Provalo nella demo"), ("es", "Muy pronto", "Pruébalo en la demo"),
                         ("en", "Coming soon", "Try it in the demo")]:
    r(l, pronto + " Demo", "Demo", "A10", html=('<a class="btn btn-secundario btn-pronto" href="#descargar">%s</a>' % pronto, ""))
    dopo = {"it": ["Plus", "Per la tua squadra", "Prezzi in dollari"], "es": ["Plus", "Para tu equipo", "Precios en dólares"],
            "en": ["Plus", "For your team", "Prices in US"]}[l]
    r(l, ["%s %s" % (pronto, d) for d in dopo], ["%s %s" % (prova, d) for d in dopo], "A10", volte=3,
      html=('href="#descargar">%s</a>' % pronto, 'href="#demo">%s</a>' % prova))

# ---- M1: «Funziona senza internet» detto con i suoi limiti (fascia della prima schermata e FAQ)
for l, v, n in [("it", "Funziona senza internet", "Avvisi anche senza internet"), ("es", "Funciona sin internet", "Avisos también sin internet"),
                ("en", "Works offline", "Reminders work offline")]:
    r(l, "iPhone " + v, "iPhone " + n, "M1", html=("</svg>%s</span></p>" % v, "</svg>%s</span></p>" % n))
# M1 anche nella sezione Privacy (decisione dell'assistente 15/12)
for l, prima, v, n in [("it", "Niente pubblicità né cookie", "Funziona senza internet", "Avvisi anche senza internet"),
                       ("es", "Sin publicidad ni cookies", "Funciona sin internet", "Avisos también sin internet"),
                       ("en", "No ads, no cookies", "Works offline", "Reminders work offline")]:
    r(l, prima + " " + v, prima + " " + n, "M1 (Privacy)",
      html=("<li>%s</li><li>%s</li></ul>" % (prima, v), "<li>%s</li><li>%s</li></ul>" % (prima, n)))
r("it", "No. L'app funziona senza internet. Gli avvisi arrivano lo stesso sul telefono.",
  "Per l'uso di tutti i giorni no: vedi e aggiungi le scadenze senza internet e gli avvisi arrivano lo stesso. "
  "Per entrare la prima volta, condividere e fare la copia su Google Drive sì.", "M1")
r("es", "No. La app funciona sin internet. Los avisos llegan igual a tu teléfono.",
  "Para el día a día, no: ves y agregas tus vencimientos sin internet y los avisos llegan igual a tu teléfono. "
  "Para entrar la primera vez, compartir y hacer la copia en Google Drive, sí.", "M1")
r("en", "No. The app works offline. Alerts still reach your phone.",
  "Not day to day: you see and add deadlines offline and reminders still reach your phone. "
  "You need it to sign in the first time, to share and to back up to Google Drive.", "M1")

# ---- M3: «Chi riceve non paga» (scheda Condividere e FAQ); en già va bene
r("it", "Chi riceve non paga", "Le persone che inviti non pagano", "M3", volte=2)
r("es", "Quien recibe no paga", "Las personas que invitas no pagan", "M3", volte=2)

# ---- M5: «Fornitori e referenti»
r("it", "Fornitori e referenti", "Elenco dei fornitori e chi si occupa di ogni scadenza", "M5")
r("es", "Proveedores y responsables", "Tu lista de proveedores y quién se encarga de cada vencimiento", "M5")
r("en", "Suppliers and people in charge", "Your suppliers list and who handles each deadline", "M5")

# ---- M6: «equipo» in spagnolo
r("es", "Cada equipo de tus clientes, en el mapa.", "Los equipos y las instalaciones de cada cliente, en el mapa.", "M6")

# ---- M7 (+ M11 in es): «1 sede + la tua casa gratis»
r("it", "1 sede + la tua casa gratis · Ogni sede in più: 9,99 $ al mese",
  "Comprende 1 sede e, senza costi in più, i documenti di casa tua · Ogni sede in più: 9,99 $ al mese", "M7")
r("es", "1 sucursal + tu hogar gratis · Cada sucursal más: 9,99 $ al mes",
  "Incluye 1 sucursal y, sin costo extra, los documentos de tu casa · Cada sucursal adicional: US$9.99 al mes", "M7 + M11")
r("en", "1 branch + your home free · Each extra branch: $9.99 a month",
  "Includes 1 branch, plus your home documents at no extra cost · Each extra branch: $9.99 a month", "M7")

# ---- M8: badge degli store non cliccabili; il pulsante dell'invito finale dice «Prova la demo»
for l, vecchio_btn, nuovo_btn in [("it", "Provala qui, senza installare", "Prova la demo"),
                                  ("es", "Pruébala aquí, sin instalar", "Prueba la demo"),
                                  ("en", "Try it here, no install", "Try the demo")]:
    r(l, "", "", "M8 (badge senza link)", volte=2, html=('<a class="tienda" href="#demo">', '<span class="tienda">'))
    r(l, "", "", "M8 (badge senza link)", volte=2, html=('</b></span></a>', '</b></span></span>'))
    # il pulsante ripetuto dell'invito finale è l'ultima comparsa della frase: la si riconosce dal testo che segue
    r(l, vecchio_btn + " " + {"it": "Presto su", "es": "Muy pronto en", "en": "Coming soon to"}[l],
      nuovo_btn + " " + {"it": "Presto su", "es": "Muy pronto en", "en": "Coming soon to"}[l], "M8",
      html=('<p class="cierre-azione"><a class="btn btn-primario" href="#demo">%s' % vecchio_btn,
            '<p class="cierre-azione"><a class="btn btn-primario" href="#demo">%s' % nuovo_btn))

# ---- M10: dispositivi
r("it", "Su telefoni e tablet Android e iPhone.", "Su telefoni e tablet Android, iPhone e iPad.", "M10")
r("es", "En teléfonos y tablets Android y iPhone.", "En teléfonos y tablets Android, iPhone y iPad.", "M10")
r("en", "Android and iPhone phones and tablets.", "On Android phones and tablets, iPhone and iPad.", "M10")

# ---- M11: prezzi in es nel formato dell'America Latina
r("es", "0 $", "US$0", "M11", html=('<p class="monto">0 $</p>', '<p class="monto">US$0</p>'))
for v, n in [("4,99 $", "US$4.99"), ("4,42 $", "US$4.42"), ("17,99 $", "US$17.99"), ("16,17 $", "US$16.17")]:
    r("es", v + " al mes", n + " al mes", "M11", html=(v + " <small>", n + " <small>"))
for v, n in [("o 52,99 $ al año", "o US$52.99 al año"), ("52,99 $ al año, en un solo pago", "US$52.99 al año, en un solo pago"),
             ("Ahorras 6,89 $ al año", "Ahorras US$6.89 al año"), ("o 193,99 $ al año", "o US$193.99 al año"),
             ("193,99 $ al año, en un solo pago", "US$193.99 al año, en un solo pago"), ("Ahorras 21,89 $ al año", "Ahorras US$21.89 al año")]:
    r("es", v, n, "M11", html=(">%s<" % v, ">%s<" % n))

# ---- M14: hero inglese
r("en", "You know on May 31.", "You'll know on May 31.", "M14", html=("<br>You know on", "<br>You&#x27;ll know on"))

# ---- M15: esempio italiano (anche in recursos/avvisi.js, TESTI.it.cosa)
r("it", "Il permesso di agibilità", "Il certificato antincendio", "M15", volte=4)

# ---- M17: colori della mappa
r("it", "Rosso, arancione o verde", "Rosso scaduto, arancione in scadenza, verde in regola", "M17")
r("es", "Rojo, naranja o verde", "Rojo vencido, naranja por vencer, verde al día", "M17")
r("en", "Red, orange or green", "Red expired, orange due soon, green up to date", "M17")

# ---- BASSA
r("es", "no en nuestra casa.", "no en nuestros servidores.", "B1")
r("it", "ogni settimana, se scaduta", "ogni settimana, se è scaduto", "B2")
r("it", "Tutto il Plus", "Tutto quello del Plus", "B3")
r("it", "Sul tuo telefono e Drive", "Sul tuo telefono e sul tuo Drive", "B4")
r("it", "Con il Pro avvisiamo anche i tuoi responsabili", "Con il Pro avvisiamo pure i tuoi responsabili", "B5")
r("it", "E in più: documenti, squadra e mappa.", "E in più: documenti, condivisione e mappa.", "B6")
r("it", "Condividere", "Condivisione", "B6", volte=2, html=(">Condividere<", ">Condivisione<"))
r("it/curso/index.html", "Condividere", "Condivisione", "B6", volte=3, html=(">Condividere<", ">Condivisione<"))
r("es", "Y además: documentos, equipo y mapa.", "Y además: documentos, compartir y mapa.", "B6")
r("en", "And more: documents, team and map.", "And more: documents, sharing and map.", "B6")
r("it", "Perché?", "Cosa cambia?", "B7")
r("es", "¿Por qué?", "¿Qué cambia?", "B7")
r("en", "Why?", "What changes?", "B7")
r("it", "Video", "Corso in video", "B8", volte=2, html=('<a href="/it/curso/">Video</a>', '<a href="/it/curso/">Corso in video</a>'))
r("es", "Videos", "Curso en video", "B8", volte=2, html=('<a href="/es/curso/">Videos</a>', '<a href="/es/curso/">Curso en video</a>'))
r("en", "Questions Video ES EN IT", "Questions Video course ES EN IT", "B8",
  html=('<a href="/en/curso/">Video</a></nav>\n    <nav class="lingue"', '<a href="/en/curso/">Video course</a></nav>\n    <nav class="lingue"'))
r("en", "Questions Video Your license", "Questions Video course Your license", "B8",
  html=('<a href="/en/curso/">Video</a></nav>\n  </div>', '<a href="/en/curso/">Video course</a></nav>\n  </div>'))
r("en", "Alerts on your phone", "Reminders on your phone", "B8", volte=3)
r("en", "What changes in alerts with Pro?", "What changes in reminders with Pro?", "B8")
r("en", "With Free and Plus, your phone alerts you, even offline. With Pro, we also alert your managers",
  "With Free and Plus, your phone reminds you, even offline. With Pro, we also remind your managers", "B8")
r("en", "Alerts arrive at 8 a.m. your local time.", "Reminders arrive at 8 a.m. your local time.", "B8")
for v, n in [("Choose which due dates you track", "Choose which deadlines you track"), ("Add a due date", "Add a deadline"),
             ("Renew a due date", "Renew a deadline")]:
    r("en/curso/index.html", v, n, "B8")
r("en", "Coming soon to App Store", "Coming soon to the App Store", "B9",
  html=("<small>Coming soon to</small><b>App Store", "<small>Coming soon to the</small><b>App Store"))
r("it", "Libretto sanitario · Anna Rizzo", "Attestato HACCP · Anna Rizzo", "B10")
r("it", "Abilitazione professionale", "Iscrizione all'albo", "B10")
r("en", "", "", "B11", attr=[(
    "alt=The Shared tab in the demo: Anne's home, Frost Express and Parker & Associates share with you, each with its expired, coming up and up to date.",
    "alt=The Shared tab in the demo: Anne's home, Frost Express and Parker & Associates share with you, each showing its expired, upcoming and up-to-date items.")],
  html=("each with its expired, coming up and up to date.", "each showing its expired, upcoming and up-to-date items."))
r("demo/index.html", "La app de verdad funciona en Android y iPhone, también sin internet.",
  "En tu teléfono, la app funciona en Android y iPhone, también sin internet.", "B12 (anche in demo/demo.js)")
r("ayuda/index.html", "Corso in video", "Corso in video Preguntas frecuentes · Domande frequenti · Questions Escríbenos · Scrivici · Write to us", "B13",
  html=('data-idioma="it">Corso in video</a></li></ul>',
        'data-idioma="it">Corso in video</a></li></ul>\n    <p class="aiuto-altro"><a href="/es/#preguntas" hreflang="es" lang="es">Preguntas frecuentes</a> · '
        '<a href="/it/#preguntas" hreflang="it" lang="it">Domande frequenti</a> · <a href="/en/#preguntas" hreflang="en" lang="en">Questions</a></p>\n'
        '    <p class="aiuto-altro"><a href="/es/#contacto" hreflang="es" lang="es">Escríbenos</a> · <a href="/it/#contacto" hreflang="it" lang="it">Scrivici</a> · '
        '<a href="/en/#contacto" hreflang="en" lang="en">Write to us</a></p>'))
for pag, v, n in [("it/curso/index.html", "In questa pagina", "Nel sito"), ("es/curso/index.html", "En esta página", "En el sitio"),
                  ("en/curso/index.html", "On this page", "On the site")]:
    r(pag, "", "", "B14", attr=[("aria-label=" + v, "aria-label=" + n)], html=('aria-label="%s"' % v, 'aria-label="%s"' % n))

# ---- intestazioni dei corsi: «Demo» verso la demo, come nell'header della homepage (decisione dell'assistente 15/12)
for l, v, men in [("it", "Presto disponibile", "Menu"), ("es", "Muy pronto", "Menú"), ("en", "Coming soon", "Menu")]:
    r("%s/curso/index.html" % l, "ES EN IT %s %s" % (v, men), "ES EN IT Demo %s" % men, "A10 (corsi)",
      html=('<a class="btn btn-primario btn-chico" href="/%s/#descargar">%s</a>' % (l, v),
            '<a class="btn btn-primario btn-chico" href="/%s/#demo">Demo</a>' % l))

# ---- M2: paesi (decisione di Stefano 15/12, «Centro e Sud America»)
r("it", "In tutta l'America Latina. In arrivo in Europa nel 2027.", "Nei paesi del Centro e Sud America. Presto in altri paesi.", "M2", chi="Stefano 15/12")
r("es", "En toda América Latina. Llega a Europa en 2027.", "En los países de Centroamérica y Sudamérica. Pronto en más países.", "M2", chi="Stefano 15/12")
r("en", "All of Latin America. Coming to Europe in 2027.", "Across Central and South America. More countries coming soon.", "M2", chi="Stefano 15/12")

# ---- A2: offerta di lancio (decisione di Stefano 15/12)
for l, eti, v, n in [
    ("it", "Offerta di lancio",
     " · fino al 31 marzo 2027, una delle due: Pro gratis per 14 giorni, senza pagare niente, oppure −30% per tutto il primo anno se ti abboni subito (Plus o Pro).",
     ", fino al 31 marzo 2027: prova il Pro 14 giorni gratis e poi decidi. Oppure abbonati senza la prova e paghi il 30% in meno per tutto il primo anno di Plus o Pro. Poi, prezzi normali."),
    ("es", "Oferta de lanzamiento",
     " · hasta el 31 de marzo de 2027, una de las dos: el Pro gratis 14 días, sin pagar nada, o 30 % menos durante todo el primer año si te suscribes ya (Plus o Pro).",
     ", hasta el 31 de marzo de 2027: prueba el Pro 14 días gratis y luego decides. O suscríbete sin la prueba y paga un 30 % menos todo el primer año del Plus o del Pro. Después, precios normales."),
    ("en", "Launch offer",
     " · until March 31, 2027, one of the two: Pro free for 14 days, without paying anything, or −30% for your whole first year if you subscribe now (Plus or Pro).",
     ", until March 31, 2027: try Pro free for 14 days, then decide. Or subscribe without the trial and pay 30% less for your whole first year of Plus or Pro. After that, regular prices."),
]:
    r(l, eti + v, eti + n, "A2", chi="Stefano 15/12",
      html=("<p><b>%s</b>%s</p>" % (eti, v), "<p><b>%s</b>%s</p>" % (eti, n)))

# ---- EMAIL: l'indirizzo di supporto non più in chiaro (contro i robot che raccolgono indirizzi email; forma decisa il
#      15/12/2026, opzione 1 di NOTE_DEPLOY del modulo di contatto): «soporte [arroba] 365aldia.com» (it «[chiocciola]»,
#      en «[at]»), senza mailto, più il link al modulo di contatto /xx/#contacto. Pagine legali: NON qui (dopo il giro
#      dei testi legali; le spagnole le genera web/construir.py del repository dell'app).
_EMAIL = '<a href="mailto:soporte@365aldia.com">soporte@365aldia.com</a>'
_AT = {"it": "[chiocciola]", "es": "[arroba]", "en": "[at]"}
_SCRIVI = {"it": "Scrivici", "es": "Escríbenos", "en": "Write to us"}


def _partito(l):
    return 'soporte<span class="at"> %s </span>365aldia.com' % _AT[l]


for l in ("it", "es", "en"):
    r("%s/curso/index.html" % l, "soporte@365aldia.com", "soporte %s 365aldia.com %s" % (_AT[l], _SCRIVI[l]), "EMAIL",
      html=("      " + _EMAIL, '      <span>%s</span>\n      <a href="/%s/#contacto">%s</a>' % (_partito(l), l, _SCRIVI[l])))
for pag in ("descargar/index.html", "demo/index.html"):
    r(pag, "soporte@365aldia.com", "soporte [arroba] 365aldia.com · Escríbenos", "EMAIL",
      html=(" · " + _EMAIL + "\n</footer>", ' · %s · <a href="/es/#contacto">Escríbenos</a>\n</footer>' % _partito("es")))

CORREZIONI = _R


def controlla():
    """Ogni riga deve avere i campi giusti e una pagina valida; se no, si ferma."""
    import sys
    for i, c in enumerate(CORREZIONI, 1):
        if set(c) != {"dove", "vecchio", "nuovo", "rif", "html", "attr", "volte", "data", "chi"}:
            sys.exit("correzioni_testi.py, riga %d: campi sbagliati" % i)
        if c["dove"] not in ("it", "es", "en") and not c["dove"].endswith(".html"):
            sys.exit("correzioni_testi.py, riga %d: «dove» deve essere it, es, en o una pagina .html" % i)
        if not c["vecchio"] and not c["html"] and not c["attr"]:
            sys.exit("correzioni_testi.py, riga %d: niente da correggere" % i)
        if c["html"] is not None and (not isinstance(c["html"], tuple) or len(c["html"]) != 2 or not c["html"][0]):
            sys.exit("correzioni_testi.py, riga %d: «html» deve essere (vecchio, nuovo)" % i)
        if not isinstance(c["volte"], int) or c["volte"] < 1:
            sys.exit("correzioni_testi.py, riga %d: «volte» deve essere un numero ≥ 1" % i)
    return CORREZIONI


def pagina(c):
    return "%s/index.html" % c["dove"] if c["dove"] in ("it", "es", "en") else c["dove"]
