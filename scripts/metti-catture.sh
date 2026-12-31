#!/bin/bash
# Immagini dell'app sul sito 365aldia.com, es/it/en, dalle catture iPhone 6,9" dei negozi (0.1.35), in WebP.
# Sull'iMac: swift (ritaglio esatto, scripts/ritaglia.swift), sips (colori sRGB, misure), perl (alt, ANTEPRIMA.md), swift + Vision (lettura del testo).
# Sul MacBook (ssh macbook-365, SEMPRE dentro ~/365AlDia-test/fila.sh): Chrome headless per il WebP
# (scripts/webp-catture.mjs) e per le anteprime delle pagine (scripts/anteprima-pagine.mjs). Sull'iMac niente browser.
# Niente pubblicazione, niente push. Piano: ~/365AlDia/Documenti/sito-uscita/PIANO_IMMAGINI_SITO_3_LINGUE.md
#
# Uso (dalla radice del sito):
#   scripts/metti-catture.sh immagini [--catture DIR] [--qualita N] [--solo L/NOME ...]
#       DIR = cartella che contiene catture_0135_{es,it,en}/iphone/ (predefinita ~/365AlDia/Documenti)
#       N   = qualità WebP 1-100 (predefinita 80, come strumenti/catture-demo/webp.mjs)
#       --solo es/mapa = rifà solo quell'immagine (L = es|it|en, NOME = inicio|mapa|compartir|notas), ripetibile
#   scripts/metti-catture.sh alt [--anteprima]
#       mette nelle pagine i testi alternativi APPROVATO di scripts/alt-sito.tsv
#   scripts/metti-catture.sh controlla [--vietate FILE]
#       file, misure, peso, alt, e testo dentro le immagini (niente «Prueba», email solo @example.com,
#       lingua giusta). FILE = parole vietate in più, una per riga, tenuto FUORI dal repository.
#   scripts/metti-catture.sh anteprima [--uscita DIR] [--prima REF]
#       screenshot a pagina intera di es/it/en a 390 px (scala 2) e 1280 px, peso della pagina prima (REF,
#       predefinito: il punto di partenza da main) e dopo (questa cartella), e DIR/ANTEPRIMA.md.
#       DIR predefinita ~/365AlDia/Documenti/sito-uscita/anteprima_immagini_3_lingue
#   scripts/metti-catture.sh rifai L/NOME [...]
#       per una cattura rifatta (es. la 03 spagnola): immagini --solo, controlla, anteprima e commit LOCALE.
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
# MacBook: si prende SUBITO il biglietto di fila.sh con le soglie standard del freno (nessuna variabile ALDIA_FRENO_*):
# il lavoro è leggero (decisione dell'assistente, 25/12). Con ALDIA_SITO_ASPETTA_FUORI=1 si aspetta prima FUORI dalla
# fila, senza biglietto, finché swap < 18432 MB e carico a 1 minuto < 25. Un turno dura al massimo 20 minuti.
MB=macbook-365
MB_DIR='~/365AlDia-test/sito-img3'
MB_NODE='~/365AlDia-test/node22/bin/node'
MB_SWAP_MAX=18432; MB_CARICO_MAX=25; MB_TURNO_S=1200

errore() { echo "ERRORE: $*" >&2; exit 1; }
misura() { sips -g pixelWidth -g pixelHeight "$1" 2>/dev/null | awk '/pixelWidth/{w=$2}/pixelHeight/{h=$2}END{print w"x"h}'; }
formato() { sips -g format "$1" 2>/dev/null | awk '/format:/{print $2}'; }
peso() { stat -f%z "$1"; }

# --- MacBook -------------------------------------------------------------------------------------------------
mb_aspetta_fuori() {
  [ "${ALDIA_SITO_ASPETTA_FUORI:-0}" = 1 ] || return 0
  local n=0 riga swap carico
  while :; do
    riga="$(ssh -o BatchMode=yes -o ConnectTimeout=10 "$MB" 'sysctl -n vm.swapusage; sysctl -n vm.loadavg')" || errore "MacBook non raggiungibile"
    swap="$(printf '%s\n' "$riga" | sed -nE 's/.*used = ([0-9.]+)M.*/\1/p')"
    carico="$(printf '%s\n' "$riga" | sed -nE 's/^\{ ([0-9.]+) .*/\1/p')"
    if awk -v s="$swap" -v c="$carico" -v S="$MB_SWAP_MAX" -v C="$MB_CARICO_MAX" 'BEGIN{exit !(s!="" && c!="" && s+0<S && c+0<C)}'; then
      echo "MacBook: swap $swap MB, carico $carico: entro nella fila"; return 0
    fi
    n=$((n + 1)); [ "$n" -le 360 ] || errore "MacBook occupato da 6 ore: niente fatto"
    echo "$(date +%H:%M) MacBook occupato (swap ${swap:-?} MB, carico ${carico:-?}): aspetto fuori dalla fila"
    sleep 60
  done
}

# mb_lavoro CARTELLA_LOCALE COMANDI RITORNO: manda CARTELLA_LOCALE in ~/365AlDia-test/sito-img3/<lavoro>/, esegue
# COMANDI (zsh, nella cartella del lavoro, risultati in ./risultati) dentro fila.sh, riporta ./risultati in RITORNO
# e cancella la cartella del lavoro sul MacBook.
mb_lavoro() {
  local locale="$1" comandi="$2" ritorno="$3" lavoro r=0
  lavoro="lavoro-$(date +%Y%m%d-%H%M%S)-$$"
  cat > "$locale/lavoro.sh" <<EOF
#!/bin/zsh
# Turno di metti-catture.sh: al massimo $MB_TURNO_S secondi; ferma solo i PID suoi.
cd "\${0:A:h}" || exit 1
mkdir -p risultati
(
$comandi
) &
P=\$!
# guardiano staccato da stdout/stderr (altrimenti il suo sleep tiene aperta la sessione ssh fino alla scadenza)
( sleep $MB_TURNO_S; echo "\$(date) TURNO SCADUTO: fermo il lavoro \$P" >> turno-scaduto.log; kill -TERM \$P ) </dev/null >/dev/null 2>&1 & W=\$!
wait \$P; r=\$?
pkill -P \$W 2>/dev/null; kill \$W 2>/dev/null
[ -f turno-scaduto.log ] && cat turno-scaduto.log >&2
exit \$r
EOF
  mb_aspetta_fuori
  ssh -o BatchMode=yes "$MB" "mkdir -p $MB_DIR/$lavoro" || errore "MacBook: cartella non creata"
  tar -C "$locale" -cf - . | ssh -o BatchMode=yes "$MB" "tar -C $MB_DIR/$lavoro -xf -" || r=1
  if [ "$r" = 0 ]; then
    ssh -o BatchMode=yes "$MB" "~/365AlDia-test/fila.sh /bin/zsh $MB_DIR/$lavoro/lavoro.sh" || r=1
  fi
  if [ "$r" = 0 ]; then
    mkdir -p "$ritorno"
    ssh -o BatchMode=yes "$MB" "tar -C $MB_DIR/$lavoro/risultati -cf - ." | tar -C "$ritorno" -xf - || r=1
  fi
  ssh -o BatchMode=yes "$MB" "rm -rf $MB_DIR/$lavoro; rmdir $MB_DIR 2>/dev/null; true" || true
  [ "$r" = 0 ] || errore "lavoro sul MacBook non riuscito"
}

# --- immagini --------------------------------------------------------------------------------------------------
cmd_immagini() {
  local catture="$HOME/365AlDia/Documenti" q=80 solo=""
  while [ $# -gt 0 ]; do
    case "$1" in
      --catture) catture="$2"; shift 2 ;;
      --qualita) q="$2"; shift 2 ;;
      --solo) solo="$solo $2"; shift 2 ;;
      *) errore "opzione sconosciuta: $1" ;;
    esac
  done
  case "$catture" in *365AlDia-private*) errore "la cartella dei dati veri non si usa" ;; esac
  case "$q" in ''|*[!0-9]*) errore "--qualita: un numero da 1 a 100" ;; esac
  [ "$q" -ge 1 ] && [ "$q" -le 100 ] || errore "--qualita: un numero da 1 a 100"
  [ -f "$SRGB" ] || errore "profilo sRGB non trovato: $SRGB"

  # 0. Quali immagini (tutte, o solo quelle di --solo)
  local voci="" l c n coppia s trovata
  for s in $solo; do
    trovata=0
    for l in $LINGUE; do for coppia in $COPPIE; do [ "$s" = "$l/${coppia##*:}" ] && trovata=1; done; done
    [ "$trovata" = 1 ] || errore "--solo $s: si scrive lingua/nome, es. es/mapa (nomi: inicio mapa compartir notas)"
  done
  for l in $LINGUE; do
    for coppia in $COPPIE; do
      n="${coppia##*:}"
      if [ -z "$solo" ] || [[ " $solo " == *" $l/$n "* ]]; then voci="$voci $l:$coppia"; fi
    done
  done

  # 1. Le catture devono esserci, con la misura giusta. Se ne manca una, non si scrive niente.
  local mancano=0 src m v
  for v in $voci; do
    l="${v%%:*}"; c="$(echo "$v" | cut -d: -f2)"; src="$catture/catture_0135_$l/iphone/$c.png"
    if [ ! -f "$src" ]; then echo "manca: $src"; mancano=1; continue; fi
    m="$(misura "$src")"
    [ "$m" = "${SRC_W}x${SRC_H}" ] || { echo "misura sbagliata ($m, attesa ${SRC_W}x${SRC_H}): $src"; mancano=1; }
  done
  [ "$mancano" = 0 ] || errore "catture mancanti o sbagliate: niente copiato"

  # 2. Sull'iMac: ritaglio, sRGB, PNG 786x1704 (senza perdita) in una cartella temporanea.
  tmp="$(mktemp -d "${TMPDIR:-/tmp}/metti-catture.XXXXXX")"
  trap 'rm -rf "$tmp"' EXIT
  mkdir -p "$tmp/invio/png" "$tmp/webp"
  for v in $voci; do
    l="${v%%:*}"; c="$(echo "$v" | cut -d: -f2)"; n="${v##*:}"; src="$catture/catture_0135_$l/iphone/$c.png"
    # via le ultime 6 righe, con scripts/ritaglia.swift: sips con --cropOffset 0 0 ritaglia AL CENTRO (3 righe sopra
    # e 3 sotto) e con un offset che arriva al bordo non ritaglia affatto.
    swift "$RADICE/scripts/ritaglia.swift" "$src" "$tmp/taglio.png" "$SRC_W" "$CROP_H" || errore "ritaglio non riuscito: $src"
    [ "$(misura "$tmp/taglio.png")" = "${SRC_W}x${CROP_H}" ] || errore "ritaglio sbagliato: $src"
    sips -m "$SRGB" "$tmp/taglio.png" >/dev/null
    sips -z "$H2" "$W2" "$tmp/taglio.png" --out "$tmp/invio/png/${l}_$n.png" >/dev/null
    rm "$tmp/taglio.png"
    echo "$l/$n: $c.png -> ${W2}x${H2} PNG ($(misura "$tmp/invio/png/${l}_$n.png"))"
  done

  # 3. Sul MacBook, nella fila: WebP 2x e 1x con Chrome headless.
  cp "$RADICE/scripts/webp-catture.mjs" "$tmp/invio/"
  local qq; qq="$(awk -v q="$q" 'BEGIN{printf "%.2f", q/100}')"
  mb_lavoro "$tmp/invio" "nice -n 19 $MB_NODE webp-catture.mjs png risultati $qq" "$tmp/webp"

  # 4. Controllo dei file arrivati, poi nel sito.
  local attesi=0 f
  for v in $voci; do
    l="${v%%:*}"; n="${v##*:}"
    for f in "${l}_$n.webp:${W2}x${H2}" "${l}_$n-1x.webp:${W1}x${H1}"; do
      attesi=$((attesi + 1))
      [ -f "$tmp/webp/${f%%:*}" ] || errore "dal MacBook manca ${f%%:*}: niente copiato"
      [ "$(misura "$tmp/webp/${f%%:*}")" = "${f##*:}" ] || errore "${f%%:*}: misura sbagliata: niente copiato"
    done
  done
  for v in $voci; do
    l="${v%%:*}"; n="${v##*:}"
    mkdir -p "$RADICE/recursos/img/app/$l"
    cp "$tmp/webp/${l}_$n.webp" "$RADICE/recursos/img/app/$l/$n.webp"
    cp "$tmp/webp/${l}_$n-1x.webp" "$RADICE/recursos/img/app/$l/$n-1x.webp"
    rm -f "$RADICE/recursos/img/app/$l/.gitkeep" "$RADICE/recursos/img/app/$l/$n.jpg" "$RADICE/recursos/img/app/$l/$n-1x.jpg"
    echo "$l/$n.webp ($(peso "$RADICE/recursos/img/app/$l/$n.webp") B), $n-1x.webp ($(peso "$RADICE/recursos/img/app/$l/$n-1x.webp") B)"
    # provenienza: da quale cattura (impronta sha256) viene ogni immagine
    c="$(echo "$v" | cut -d: -f2)"
    prov="$RADICE/scripts/provenienza-catture.tsv"
    touch "$prov"
    grep -v "^$l/$n	" "$prov" > "$tmp/prov" || true
    printf '%s\t%s\t%s\n' "$l/$n" "catture_0135_$l/iphone/$c.png" "$(shasum -a 256 "$catture/catture_0135_$l/iphone/$c.png" | cut -d' ' -f1)" >> "$tmp/prov"
    sort "$tmp/prov" > "$prov"
  done
  echo "Fatto: $attesi file in recursos/img/app/ (WebP qualità $q). Ora: scripts/metti-catture.sh controlla"
}

# --- alt -------------------------------------------------------------------------------------------------------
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

# --- controlla -------------------------------------------------------------------------------------------------
cmd_controlla() {
  local vietate=""
  while [ $# -gt 0 ]; do
    case "$1" in
      --vietate) vietate="$2"; shift 2 ;;
      *) errore "opzione sconosciuta: $1" ;;
    esac
  done
  local ko=0 l p rif f m fm w testo n coppia
  cd "$RADICE"

  echo "== 1. File citati dalle pagine (src, srcset, og:image)"
  for l in $LINGUE; do
    p="$l/index.html"
    for rif in $(perl -ne 'while (m{(?:https://365aldia\.com)?(/recursos/img/[^"\s,]+)}g) { print "$1\n" }' "$p" | sort -u); do
      [ -f ".$rif" ] || { echo "  KO $p: manca .$rif"; ko=1; }
    done
    if grep -q '/recursos/img/app/[a-z]*/[a-z0-9-]*\.jpg' "$p"; then echo "  KO $p: cita ancora file .jpg in recursos/img/app"; ko=1; fi
    # nelle pagine di una lingua solo le immagini dell'app e della demo di quella lingua
    for w in $LINGUE; do
      [ "$w" = "$l" ] && continue
      if grep -q "/recursos/img/app/$w/" "$p"; then echo "  KO $p: usa immagini di recursos/img/app/$w/"; ko=1; fi
      if grep -q "demo-frio-$w" "$p"; then echo "  KO $p: usa l'anteprima della demo in $w"; ko=1; fi
    done
  done

  echo "== 2. Misure e formato"
  for l in $LINGUE; do
    for coppia in $COPPIE; do
      n="${coppia##*:}"
      for f in "recursos/img/app/$l/$n.webp:${W2}x${H2}" "recursos/img/app/$l/$n-1x.webp:${W1}x${H1}"; do
        fm="${f%%:*}"; w="${f##*:}"
        [ -f "$fm" ] || { echo "  KO manca $fm"; ko=1; continue; }
        m="$(misura "$fm")"
        [ "$m" = "$w" ] || { echo "  KO $fm: $m invece di $w"; ko=1; }
        [ "$(formato "$fm")" = "webp" ] || { echo "  KO $fm: non è WebP"; ko=1; }
        if sips -g all "$fm" 2>/dev/null | grep -qi gps; then echo "  KO $fm: contiene dati GPS"; ko=1; fi
      done
    done
  done
  if ls recursos/img/app/*/*.jpg >/dev/null 2>&1; then echo "  KO restano file .jpg in recursos/img/app"; ko=1; fi

  echo "== 3. Peso (byte)"
  for l in $LINGUE; do
    local tot2=0 tot1=0
    for coppia in $COPPIE; do
      n="${coppia##*:}"
      [ -f "recursos/img/app/$l/$n.webp" ] && [ -f "recursos/img/app/$l/$n-1x.webp" ] || continue
      w=$(peso "recursos/img/app/$l/$n.webp"); m=$(peso "recursos/img/app/$l/$n-1x.webp")
      [ "$w" -le "$MAX_2X" ] || { echo "  KO $l/$n.webp: $w > $MAX_2X"; ko=1; }
      [ "$m" -le "$MAX_1X" ] || { echo "  KO $l/$n-1x.webp: $m > $MAX_1X"; ko=1; }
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
  for l in $LINGUE; do for coppia in $COPPIE; do f="recursos/img/app/$l/${coppia##*:}.webp"; [ -f "$f" ] && files="$files $f"; done; done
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
      grep -F "recursos/img/app/$l/inicio.webp" "$testo" | grep -qF "$giusto" || { echo "  KO $l/inicio.webp: non trovo «${giusto}»"; ko=1; }
      if grep -F "recursos/img/app/$l/" "$testo" | grep -E "$altri"; then echo "  KO $l: nomi di un'altra lingua (sopra)"; ko=1; fi
    done
    # avviso (non errore): le catture it/en del foglio Condividi/Share usano gli indirizzi della lingua es
    if grep -E '^recursos/img/app/(it|en)/' "$testo" | grep -Ei 'ana\.rios|carmen\.diaz|jorge\.vega|luis\.perez'; then
      echo "  AVVISO: nelle immagini it/en ci sono email con nomi spagnoli (sopra): @example.com, ma della lingua es"
    fi
    echo "  testo letto: $testo (da guardare a occhio insieme alle immagini)"
  fi

  echo "== 6. Promemoria: la cartella scripts/ non va pubblicata su main."
  if [ "$ko" = 0 ]; then echo "CONTROLLO OK"; else echo "CONTROLLO KO"; return 1; fi
}

# --- anteprima -------------------------------------------------------------------------------------------------
cmd_anteprima() {
  local uscita="$HOME/365AlDia/Documenti/sito-uscita/anteprima_immagini_3_lingue" prima=""
  while [ $# -gt 0 ]; do
    case "$1" in
      --uscita) uscita="$2"; shift 2 ;;
      --prima) prima="$2"; shift 2 ;;
      *) errore "opzione sconosciuta: $1" ;;
    esac
  done
  cd "$RADICE"
  [ -n "$prima" ] || prima="$(git merge-base HEAD main)"
  git rev-parse --verify -q "$prima^{commit}" >/dev/null || errore "--prima $prima: commit sconosciuto"
  if grep -l '{{alt:' es/index.html it/index.html en/index.html; then errore "pagine con alt ancora da mettere (sopra)"; fi
  tmpa="$(mktemp -d "${TMPDIR:-/tmp}/anteprima.XXXXXX")"
  trap 'rm -rf "$tmpa"' EXIT
  mkdir -p "$tmpa/invio/prima" "$tmpa/invio/dopo" "$tmpa/ritorno"
  # solo quello che serve alle 3 home: le pagine, recursos/ e l'icona
  git archive "$prima" es/index.html it/index.html en/index.html recursos favicon.png | tar -x -C "$tmpa/invio/prima"
  tar -cf - --exclude .gitkeep es/index.html it/index.html en/index.html recursos favicon.png | tar -x -C "$tmpa/invio/dopo"
  cp scripts/anteprima-pagine.mjs "$tmpa/invio/"
  mb_lavoro "$tmpa/invio" "python3 -m http.server 8861 --bind 127.0.0.1 -d prima >/dev/null 2>&1 & S1=\$!
python3 -m http.server 8862 --bind 127.0.0.1 -d dopo >/dev/null 2>&1 & S2=\$!
trap 'kill \$S1 \$S2 2>/dev/null' EXIT
sleep 2
mkdir -p risultati/prima
nice -n 19 $MB_NODE anteprima-pagine.mjs http://127.0.0.1:8861 risultati/prima prima 390:844:2 1280:800:1 > risultati/pesi_prima.jsonl || exit 1
nice -n 19 $MB_NODE anteprima-pagine.mjs http://127.0.0.1:8862 risultati dopo 390:844:2 1280:800:1 > risultati/pesi_dopo.jsonl || exit 1" "$tmpa/ritorno"
  for f in es it en; do for w in 390 1280; do
    [ -f "$tmpa/ritorno/${f}_${w}_dopo.png" ] || errore "manca lo screenshot ${f}_${w}_dopo.png"
  done; done
  mkdir -p "$uscita/prima"
  # si sostituiscono solo i file fatti da questo comando
  rm -f "$uscita"/*_390_dopo.png "$uscita"/*_1280_dopo.png "$uscita"/prima/*_prima.png "$uscita"/pesi_*.jsonl "$uscita/ANTEPRIMA.md"
  cp "$tmpa/ritorno/"*_dopo.png "$tmpa/ritorno/"pesi_*.jsonl "$uscita/"
  cp "$tmpa/ritorno/prima/"*_prima.png "$uscita/prima/"
  perl "$RADICE/scripts/scrivi-anteprima.pl" "$RADICE" "$uscita" "$prima" > "$uscita/ANTEPRIMA.md"
  echo "Anteprima: $uscita (ANTEPRIMA.md, screenshot *_390_dopo.png e *_1280_dopo.png, prima/ per il confronto)"
}

# --- rifai -----------------------------------------------------------------------------------------------------
cmd_rifai() {
  [ $# -ge 1 ] || errore "uso: scripts/metti-catture.sh rifai es/mapa [...]"
  cd "$RADICE"
  [ -z "$(git status --porcelain)" ] || errore "la cartella ha modifiche non salvate: prima un commit"
  local args="" s
  for s in "$@"; do args="$args --solo $s"; done
  # shellcheck disable=SC2086
  "$0" immagini $args
  "$0" controlla
  "$0" anteprima
  git add -A recursos/img/app scripts/provenienza-catture.tsv
  git commit -q -m "Immagini 3 lingue: rifatte $* dalla cattura nuova (metti-catture.sh rifai). NON pubblicare, NON pushare.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
  echo "Commit LOCALE: $(git log -1 --format='%h %s'). Niente push."
}

case "${1:-}" in
  immagini) shift; cmd_immagini "$@" ;;
  alt) shift; cmd_alt "$@" ;;
  controlla) shift; cmd_controlla "$@" ;;
  anteprima) shift; cmd_anteprima "$@" ;;
  rifai) shift; cmd_rifai "$@" ;;
  *) sed -n '2,25p' "$0"; exit 2 ;;
esac
