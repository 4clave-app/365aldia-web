#!/bin/bash
# Ricostruisce la cartella dell'anteprima pubblica di prova (Cloudflare Pages, progetto «365aldia-anteprima»)
# dal commit attuale del ramo. Il ramo resta pulito: le quattro aggiunte stanno SOLO nella cartella.
#   1. niente CNAME;
#   2. <meta name="robots" content="noindex, nofollow"> in testa a ogni pagina;
#   3. robots.txt con «User-agent: *» e «Disallow: /»;
#   4. via lo script di Cloudflare Web Analytics.
# In più: la pagina di prova del sistema grafico in /sistema-grafico/ e niente cartella scripts/.
# Uso: scripts/anteprima.sh [CARTELLA]   (predefinita ~/365AlDia/Documenti/restyling/anteprima)
set -euo pipefail
RADICE="${SITO:-$(cd "$(dirname "$0")/.." && pwd)}"  # SITO=<worktree del sito> per usarlo dal ramo strumenti-sito
DEST="${1:-$HOME/365AlDia/Documenti/restyling/anteprima}"
case "$DEST" in */anteprima) ;; *) echo "la cartella deve finire con /anteprima: $DEST" >&2; exit 2;; esac
TMP="$(mktemp -d "${TMPDIR:-/tmp}/anteprima.XXXXXX")"
trap 'rm -rf "$TMP"' EXIT

git -C "$RADICE" archive --format=tar HEAD | tar -x -C "$TMP"
COMMIT="$(git -C "$RADICE" rev-parse --short=8 HEAD)"
rm -f "$TMP/CNAME"
mkdir -p "$TMP/sistema-grafico"
QUI="$(cd "$(dirname "$0")" && pwd)"
cp "$QUI/anteprima/sistema-grafico.html" "$TMP/sistema-grafico/index.html"
cp "$QUI/anteprima/sistema-grafico.css" "$TMP/sistema-grafico/sistema-grafico.css"
rm -rf "$TMP/scripts"
printf 'User-agent: *\nDisallow: /\n' > "$TMP/robots.txt"

python3 - "$TMP" <<'EOF'
import os, re, sys
radice = sys.argv[1]
META = '<meta name="robots" content="noindex, nofollow">'
n = 0
for cartella, _, file in os.walk(radice):
    for f in file:
        if not f.endswith(".html"):
            continue
        p = os.path.join(cartella, f)
        s = open(p, encoding="utf-8").read()
        s = re.sub(r'[ \t]*<script[^>]*static\.cloudflareinsights\.com/beacon[^>]*></script>\n?', "", s)
        if META not in s:
            s, k = re.subn(r"(<meta charset=[^>]*>)", r"\1\n" + META, s, count=1, flags=re.I)
            if k != 1:
                s, k = re.subn(r"(<head[^>]*>)", r"\1\n" + META, s, count=1, flags=re.I)
            if k != 1:
                sys.exit("manca <head> in " + p)
        if "cloudflareinsights.com/beacon" in s:
            sys.exit("script di Web Analytics ancora presente in " + p)
        open(p, "w", encoding="utf-8").write(s)
        n += 1
print("pagine con noindex e senza Web Analytics:", n)
EOF

mkdir -p "$DEST"
rsync -a --delete "$TMP/" "$DEST/"
echo "$COMMIT" > "$DEST/.commit-anteprima"
echo "anteprima pronta in $DEST (commit $COMMIT)"
