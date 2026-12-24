#!/bin/bash
# Immagini dell'app sul sito 365aldia.com, es/it/en, dalle catture iPhone 6,9" dei negozi (0.1.35).
# Solo strumenti del Mac: sips (ritaglio, colori sRGB, misure, JPEG), perl (alt), swift + Vision (lettura del testo).
# Niente rete, niente pubblicazione, niente push. Piano: ~/365AlDia/Documenti/sito-uscita/PIANO_IMMAGINI_SITO_3_LINGUE.md
#
# Uso (dalla radice del sito):
#   scripts/metti-catture.sh immagini [--catture DIR] [--qualita N]
#       DIR = cartella che contiene catture_0135_{es,it,en}/iphone/ (predefinita ~/365AlDia/Documenti)
#       N   = qualità JPEG 0-100 (predefinita 70)
#   scripts/metti-catture.sh alt [--anteprima]
#       mette nelle pagine i testi alternativi APPROVATO di scripts/alt-sito.tsv
#       (--anteprima: anche i DA_APPROVARE, solo per le anteprime per Stefano: poi git checkout delle pagine)
#   scripts/metti-catture.sh controlla [--vietate FILE]
#       file, misure, peso, alt, e testo dentro le immagini (niente «Prueba», email solo @example.com,
#       lingua giusta). FILE = parole vietate in più, una per riga (per esempio nomi veri), tenuto FUORI dal repository.
#
# Prima di pubblicare: la cartella scripts/ NON va su main (il sito pubblica tutto il repository).

set -euo pipefail
export LC_ALL=en_US.UTF-8

RADICE="$(cd "$(dirname "$0")/.." && pwd)"
LINGUE="es it en"
# cattura (senza .png) -> nome sul sito
COPPIE="01_inicio:inicio 03_mapa_colores:mapa 04_compartir:compartir 08_notas:notas"
SRGB="/System/Library/ColorSync/Profiles/sRGB Profile.icc"
# iPhone 6,9": 1320x2868. Il sito usa 393:852 -> 1320x2862 (6 px tolti in basso, fascia vuota dell'indicatore Home).
SRC_W=1320; SRC_H=2868; CROP_H=2862
W2=786; H2=1704; W1=393; H1=852
# Pesi massimi (byte)
MAX_2X=260000; MAX_1X=90000; MAX_PAGINA=900000

errore() { echo "ERRORE: $*" >&2; exit 1; }
misura() { sips -g pixelWidth -g pixelHeight "$1" 2>/dev/null | awk '/pixelWidth/{w=$2}/pixelHeight/{h=$2}END{print w"x"h}'; }
formato() { sips -g format "$1" 2>/dev/null | awk '/format:/{print $2}'; }
peso() { stat -f%z "$1"; }

cmd_immagini() {
  local catture="$HOME/365AlDia/Documenti" q=70
  while [ $# -gt 0 ]; do
    case "$1" in
      --catture) catture="$2"; shift 2 ;;
      --qualita) q="$2"; shift 2 ;;
      *) errore "opzione sconosciuta: $1" ;;
    esac
  done
  case "$catture" in *365AlDia-private*) errore "la cartella dei dati veri non si usa" ;; esac
  [ -f "$SRGB" ] || errore "profilo sRGB non trovato: $SRGB"

  # 1. Tutte le 12 catture devono esserci, con la misura giusta. Se ne manca una, non si scrive niente.
  local mancano=0 l c n src m
  for l in $LINGUE; do
    for coppia in $COPPIE; do
      c="${coppia%%:*}"; src="$catture/catture_0135_$l/iphone/$c.png"
      if [ ! -f "$src" ]; then echo "manca: $src"; mancano=1; continue; fi
      m="$(misura "$src")"
      [ "$m" = "${SRC_W}x${SRC_H}" ] || { echo "misura sbagliata ($m, attesa ${SRC_W}x${SRC_H}): $src"; mancano=1; }
    done
  done
  [ "$mancano" = 0 ] || errore "catture mancanti o sbagliate: niente copiato"

  # 2. Ritaglio, sRGB, JPEG 2x e 1x in una cartella temporanea; poi spostamento nel sito.
  tmp="$(mktemp -d "${TMPDIR:-/tmp}/metti-catture.XXXXXX")"
  trap 'rm -rf "$tmp"' EXIT
  for l in $LINGUE; do
    mkdir -p "$tmp/$l"
    for coppia in $COPPIE; do
      c="${coppia%%:*}"; n="${coppia##*:}"; src="$catture/catture_0135_$l/iphone/$c.png"
      sips -c "$CROP_H" "$SRC_W" --cropOffset 0 0 "$src" --out "$tmp/$l/$n.png" >/dev/null
      sips -m "$SRGB" "$tmp/$l/$n.png" >/dev/null
      sips -z "$H2" "$W2" -s format jpeg -s formatOptions "$q" "$tmp/$l/$n.png" --out "$tmp/$l/$n.jpg" >/dev/null
      sips -z "$H1" "$W1" -s format jpeg -s formatOptions "$q" "$tmp/$l/$n.png" --out "$tmp/$l/$n-1x.jpg" >/dev/null
      rm "$tmp/$l/$n.png"
      echo "$l/$n: $c.png -> $n.jpg ($(peso "$tmp/$l/$n.jpg") B), $n-1x.jpg ($(peso "$tmp/$l/$n-1x.jpg") B)"
    done
  done
  for l in $LINGUE; do
    mkdir -p "$RADICE/recursos/img/app/$l"
    cp "$tmp/$l/"*.jpg "$RADICE/recursos/img/app/$l/"
    rm -f "$RADICE/recursos/img/app/$l/.gitkeep"
  done
  echo "Fatto: 24 file in recursos/img/app/{es,it,en}/ (qualità $q). Ora: scripts/metti-catture.sh controlla"
}

cmd_alt() {
  local anteprima=0
  [ "${1:-}" = "--anteprima" ] && anteprima=1
  local tsv="$RADICE/scripts/alt-sito.tsv"
  [ -f "$tsv" ] || errore "manca $tsv"
  ANTEPRIMA=$anteprima perl -CSD -Mutf8 -e '
    use strict; use warnings;
    my ($tsv, $radice) = @ARGV; my %alt; my $saltati = 0;
    open my $f, "<:encoding(UTF-8)", $tsv or die "tsv: $!";
    while (<$f>) {
      chomp; next if /^#/ || !/\S/;
      my ($l, $k, $stato, $testo) = split /\t/, $_, 4;
      die "riga sbagliata: $_\n" unless defined $testo && $stato =~ /^(APPROVATO|DA_APPROVARE)$/;
      if ($stato ne "APPROVATO" && !$ENV{ANTEPRIMA}) { $saltati++; next; }
      $testo =~ s/&/&amp;/g; $testo =~ s/"/&quot;/g; $testo =~ s/\x27/&#x27;/g; $testo =~ s/</&lt;/g; $testo =~ s/>/&gt;/g;
      $alt{$l}{$k} = $testo;
    }
    for my $l (sort keys %alt) {
      my $p = "$radice/$l/index.html";
      open my $h, "<:encoding(UTF-8)", $p or die "$p: $!"; local $/; my $html = <$h>; close $h;
      my $n = 0;
      for my $k (sort keys %{$alt{$l}}) { $n += ($html =~ s/\{\{alt:\Q$k\E\}\}/$alt{$l}{$k}/g); }
      open $h, ">:encoding(UTF-8)", $p or die "$p: $!"; print $h $html; close $h;
      print "$l: $n testi alternativi messi\n";
    }
    print "$saltati testi DA_APPROVARE non messi\n" if $saltati;
  ' "$tsv" "$RADICE"
  [ "$anteprima" = 1 ] && echo "ATTENZIONE: pagine con testi NON approvati. Solo per le anteprime; poi: git checkout -- es/index.html it/index.html en/index.html"
  return 0
}

cmd_controlla() {
  local vietate=""
  while [ $# -gt 0 ]; do
    case "$1" in
      --vietate) vietate="$2"; shift 2 ;;
      *) errore "opzione sconosciuta: $1" ;;
    esac
  done
  local ko=0 l p rif f m fm w testo
  cd "$RADICE"

  echo "== 1. File citati dalle pagine (src, srcset, og:image)"
  for l in $LINGUE; do
    p="$l/index.html"
    for rif in $(perl -ne 'while (m{(?:https://365aldia\.com)?(/recursos/img/[^"\s,]+)}g) { print "$1\n" }' "$p" | sort -u); do
      [ -f ".$rif" ] || { echo "  KO $p: manca .$rif"; ko=1; }
    done
  done

  echo "== 2. Misure e formato"
  for l in $LINGUE; do
    for coppia in $COPPIE; do
      n="${coppia##*:}"
      for f in "recursos/img/app/$l/$n.jpg:${W2}x${H2}" "recursos/img/app/$l/$n-1x.jpg:${W1}x${H1}"; do
        fm="${f%%:*}"; w="${f##*:}"
        [ -f "$fm" ] || { echo "  KO manca $fm"; ko=1; continue; }
        m="$(misura "$fm")"
        [ "$m" = "$w" ] || { echo "  KO $fm: $m invece di $w"; ko=1; }
        [ "$(formato "$fm")" = "jpeg" ] || { echo "  KO $fm: non è JPEG"; ko=1; }
        if sips -g all "$fm" 2>/dev/null | grep -qi gps; then echo "  KO $fm: contiene dati GPS"; ko=1; fi
      done
    done
  done

  echo "== 3. Peso (byte)"
  for l in $LINGUE; do
    local tot2=0 tot1=0
    for coppia in $COPPIE; do
      n="${coppia##*:}"
      [ -f "recursos/img/app/$l/$n.jpg" ] || continue
      w=$(peso "recursos/img/app/$l/$n.jpg"); m=$(peso "recursos/img/app/$l/$n-1x.jpg")
      [ "$w" -le "$MAX_2X" ] || { echo "  KO $l/$n.jpg: $w > $MAX_2X"; ko=1; }
      [ "$m" -le "$MAX_1X" ] || { echo "  KO $l/$n-1x.jpg: $m > $MAX_1X"; ko=1; }
      tot2=$((tot2 + w)); tot1=$((tot1 + m))
    done
    # anteprima della demo (resta finché non arriva la demo nuova)
    for f in "recursos/img/demo-frio-$l.webp:2" "recursos/img/demo-frio-$l-1x.webp:1"; do
      fm="${f%%:*}"; [ -f "$fm" ] || continue
      if [ "${f##*:}" = 2 ]; then tot2=$((tot2 + $(peso "$fm"))); else tot1=$((tot1 + $(peso "$fm"))); fi
    done
    echo "  $l: immagini della pagina su schermo 2x = $tot2, su schermo 1x = $tot1 (massimo $MAX_PAGINA)"
    [ "$tot2" -le "$MAX_PAGINA" ] || { echo "  KO $l: pagina troppo pesante"; ko=1; }
  done

  echo "== 4. Testi alternativi"
  for l in $LINGUE; do
    p="$l/index.html"
    if grep -q '{{alt:' "$p"; then echo "  KO $p: testi alternativi ancora da mettere: $(grep -o '{{alt:[a-z]*}}' "$p" | tr '\n' ' ')"; ko=1; fi
    w=$(perl -ne 'while (/<img\b(?![^>]*\balt=)[^>]*>/g) { print "x\n" }' "$p" | wc -l | tr -d ' ')
    [ "$w" = 0 ] || { echo "  KO $p: $w immagini senza alt"; ko=1; }
  done

  echo "== 5. Testo dentro le immagini (Vision)"
  local files=""
  for l in $LINGUE; do for coppia in $COPPIE; do f="recursos/img/app/$l/${coppia##*:}.jpg"; [ -f "$f" ] && files="$files $f"; done; done
  if [ -z "$files" ]; then
    echo "  KO nessuna immagine da leggere"; ko=1
  else
    testo="$(mktemp "${TMPDIR:-/tmp}/testo-catture.XXXXXX")"
    # shellcheck disable=SC2086
    swift "$RADICE/scripts/leggi-testo.swift" $files > "$testo" 2>/dev/null || { echo "  KO lettura del testo non riuscita"; ko=1; }
    if grep -Ei '(^|[^[:alpha:]])(prueba|prova|test)([^[:alpha:]]|$)|gmail|hotmail|outlook|icloud|yahoo' "$testo"; then echo "  KO parole vietate (sopra)"; ko=1; fi
    if grep -Eo '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+' "$testo" | grep -v '@example\.com$'; then echo "  KO email non @example.com (sopra)"; ko=1; fi
    if [ -n "$vietate" ]; then
      [ -f "$vietate" ] || errore "manca $vietate"
      if grep -iF -f <(grep -v '^[[:space:]]*$' "$vietate") "$testo"; then echo "  KO parole del file vietate (sopra)"; ko=1; fi
    fi
    # lingua giusta: l'Inicio di ogni lingua ha il nome dell'impresa in quella lingua, e non quello delle altre
    for l in $LINGUE; do
      local giusto altri
      case $l in
        es) giusto="La Fonda de Mari"; altri="Trattoria da Maria|Mary's Diner" ;;
        it) giusto="Trattoria da Maria"; altri="La Fonda de Mari|Mary's Diner" ;;
        en) giusto="Mary's Diner"; altri="La Fonda de Mari|Trattoria da Maria" ;;
      esac
      grep -F "recursos/img/app/$l/inicio.jpg" "$testo" | grep -qF "$giusto" || { echo "  KO $l/inicio.jpg: non trovo «${giusto}»"; ko=1; }
      if grep -F "recursos/img/app/$l/" "$testo" | grep -E "$altri"; then echo "  KO $l: nomi di un'altra lingua (sopra)"; ko=1; fi
    done
    echo "  testo letto: $testo (da guardare a occhio insieme alle immagini)"
  fi

  echo "== 6. Promemoria: la cartella scripts/ non va pubblicata su main."
  if [ "$ko" = 0 ]; then echo "CONTROLLO OK"; else echo "CONTROLLO KO"; exit 1; fi
}

case "${1:-}" in
  immagini) shift; cmd_immagini "$@" ;;
  alt) shift; cmd_alt "$@" ;;
  controlla) shift; cmd_controlla "$@" ;;
  *) sed -n '2,18p' "$0"; exit 2 ;;
esac
