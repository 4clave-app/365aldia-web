#!/usr/bin/env python3
"""Controllo dei link delle homepage (it, es, en): prima (commit di riferimento) e dopo.

1. Ogni link interno porta a qualcosa che esiste: file della cartella del sito, oppure #id della pagina.
2. Elenco dei link (href, src, srcset, data-demo-src, action) di prima e di dopo: stampa quelli tolti
   e quelli aggiunti, per controllarli a mano. I link ESTERNI devono restare identici.
Uso: python3 scripts/controlla-link.py [COMMIT_PRIMA]   (predefinito 2228e60). Codice 1 se un link è rotto
o se un link esterno è cambiato.
"""
import collections
import os
import subprocess
import sys
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote

# Cartella del sito: variabile SITO, altrimenti la cartella che contiene scripts/ (così gira anche dal ramo
# «strumenti-sito» su qualunque worktree del sito: SITO=~/365AlDia/365aldia-web python3 .../questo.py)
RADICE = os.path.abspath(os.path.expanduser(os.environ.get("SITO") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
PAGINE = ["it/index.html", "es/index.html", "en/index.html"]
ATTR = ("href", "src", "data-demo-src", "action", "poster")


class Link(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.link, self.id = [], set()

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if a.get("id"):
            self.id.add(a["id"])
        for n in ATTR:
            if a.get(n):
                self.link.append(a[n])
        if a.get("srcset"):
            self.link += [x.strip().split()[0] for x in a["srcset"].split(",") if x.strip()]

    handle_startendtag = handle_starttag


def leggi(testo):
    p = Link()
    p.feed(testo)
    return p


def main():
    commit = sys.argv[1] if len(sys.argv) > 1 else "2228e60"
    errori = 0
    for pag in PAGINE:
        nuovo = leggi(open(os.path.join(RADICE, pag), encoding="utf-8").read())
        vecchio = leggi(subprocess.run(["git", "-C", RADICE, "show", "%s:%s" % (commit, pag)],
                                       capture_output=True, check=True).stdout.decode("utf-8"))
        for l in nuovo.link:
            u = urlsplit(l)
            if u.scheme in ("http", "https") and u.netloc != "365aldia.com":
                continue
            if u.scheme in ("http", "https") and u.netloc == "365aldia.com":
                percorso = u.path
            elif u.scheme:
                continue
            else:
                percorso = u.path
            if not percorso and u.fragment:
                if u.fragment not in nuovo.id:
                    print("%s: ROTTO #%s (nessun id)" % (pag, u.fragment)); errori += 1
                continue
            if not percorso:
                continue
            if not percorso.startswith("/"):
                percorso = "/" + os.path.join(os.path.dirname(pag), percorso)
            f = os.path.join(RADICE, unquote(percorso).lstrip("/"))
            if os.path.isdir(f):
                f = os.path.join(f, "index.html")
            if not os.path.exists(f):
                print("%s: ROTTO %s" % (pag, l)); errori += 1
        cv, cn = collections.Counter(vecchio.link), collections.Counter(nuovo.link)
        tolti, aggiunti = cv - cn, cn - cv
        for l, n in sorted(tolti.items()):
            esterno = urlsplit(l).scheme in ("http", "https")
            print("%s: tolto    %s%s%s" % (pag, l, " ×%d" % n if n > 1 else "", "   <-- ESTERNO" if esterno else ""))
            errori += esterno
        for l, n in sorted(aggiunti.items()):
            esterno = urlsplit(l).scheme in ("http", "https")
            print("%s: aggiunto %s%s%s" % (pag, l, " ×%d" % n if n > 1 else "", "   <-- ESTERNO" if esterno else ""))
            errori += esterno
    sys.exit(1 if errori else 0)


if __name__ == "__main__":
    main()
