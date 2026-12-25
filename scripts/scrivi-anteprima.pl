#!/usr/bin/perl
# Scrive ANTEPRIMA.md (su stdout) per scripts/metti-catture.sh anteprima.
# Uso: perl scripts/scrivi-anteprima.pl <radice del sito> <cartella anteprima> <commit «prima»>
# Legge le 3 home (es/it/en) della radice, i pesi dei file in recursos/img e i pesi misurati da Chrome
# (pesi_prima.jsonl e pesi_dopo.jsonl nella cartella dell'anteprima).
use strict; use warnings; use utf8;
use JSON::PP;
binmode STDOUT, ':encoding(UTF-8)';

my ($radice, $dir, $prima) = @ARGV;
die "uso: scrivi-anteprima.pl RADICE CARTELLA PRIMA\n" unless $prima;
my $commit = `git -C '$radice' log -1 --format='%h' HEAD`; chomp $commit;
my $sporco = `git -C '$radice' status --porcelain -- es it en recursos`; my $nota_sporco = $sporco ? ' + modifiche non salvate' : '';
my $prima_breve = `git -C '$radice' log -1 --format='%h' '$prima'`; chomp $prima_breve;

sub kb { my $b = shift; return sprintf('%.1f KB', $b / 1000); }
sub peso { my $f = "$radice" . shift; return -f $f ? -s $f : undef; }
sub dec { my $s = shift; $s =~ s/&quot;/"/g; $s =~ s/&#x27;/'/g; $s =~ s/&lt;/</g; $s =~ s/&gt;/>/g; $s =~ s/&amp;/&/g; $s =~ s/\|/\\|/g; return $s; }

my %pesi;
for my $quando (qw(prima dopo)) {
  open my $f, '<:encoding(UTF-8)', "$dir/pesi_$quando.jsonl" or die "pesi_$quando.jsonl: $!";
  while (<$f>) { next unless /\S/; my $r = decode_json($_ =~ s/\s+$//r =~ s/^\s+//r); $pesi{$quando}{$r->{lingua}}{$r->{larghezza}} = $r; }
}

my %nome_lingua = (es => 'Spagnolo', it => 'Italiano', en => 'Inglese');
print "# Anteprima: immagini del sito in es, it ed en (catture iPhone 0.1.35, WebP)\n\n";
print "Fatta da `scripts/metti-catture.sh anteprima` · ramo `immagini-3-lingue` (solo locale) · commit `$commit`$nota_sporco · «prima» = `$prima_breve` (main).\n";
print "**Niente pubblicato, niente pushato.** Screenshot fatti sul MacBook (Chrome headless, nella fila), pagine servite in locale.\n\n";
print "Screenshot a pagina intera in questa cartella: `<lingua>_390_dopo.png` (telefono, 390 px, schermo 2x) e `<lingua>_1280_dopo.png` (computer, 1280 px). In `prima/` le stesse pagine prima di questo ramo, per il confronto.\n";
print "Nelle anteprime la demo dal vivo (365aldia.com) e le statistiche di Cloudflare sono **bloccate**: il riquadro della demo può restare vuoto, e i pesi sono solo quelli del sito.\n\n";
print "Testi alternativi delle 3 card: **decisi dall'assistente il 24/12** (proposta di L, `scripts/alt-sito.tsv`). Telefoni della prima schermata: alt vuoto, decorativi (come oggi). Anteprima della demo: invariata in questo ramo.\n\n";

for my $l (qw(es it en)) {
  open my $h, '<:encoding(UTF-8)', "$radice/$l/index.html" or die "$l/index.html: $!";
  local $/; my $html = <$h>; close $h;
  print "## $nome_lingua{$l} — /$l/\n\n";
  print "| Posizione | Immagine (2x / 1x) | Peso 2x | Peso 1x | Testo alternativo |\n|---|---|---|---|---|\n";
  if ($html =~ m{<meta property="og:image" content="https://365aldia\.com(/recursos/img/[^"]+)"}) {
    my $p = peso($1);
    print "| Anteprima social (og:image) | `$1` | " . (defined $p ? kb($p) : 'MANCA') . " | — | — |\n";
  }
  my $tit = '';
  while ($html =~ m{(<h3 class="sch-tit">([^<]+)</h3>)|(<img\b[^>]*>)}g) {
    if ($1) { $tit = $2; next; }
    my $img = $3; my $pos = pos($html);
    my ($src) = $img =~ /\bsrc="([^"]+)"/; next unless $src && $src =~ m{^/recursos/img/} && $src !~ /icono/;
    my ($alt) = $img =~ /\balt="([^"]*)"/;
    my ($srcset) = $img =~ /\bsrcset="([^"]+)"/;
    my @file = $srcset ? map { (split ' ', $_)[0] } split /,\s*/, $srcset : ($src);
    my ($f1) = grep { /-1x\./ } @file; my ($f2) = grep { !/-1x\./ } @file;
    my $prima_parte = substr($html, 0, $pos);
    my $dove = $prima_parte =~ /class="cornice"><img\b[^>]*>\z/ ? 'Prima schermata, telefono ' . (($src =~ /inicio/) ? '1 (Inicio)' : '2 (Mapa)')
             : $prima_parte =~ /class="mini-tel"><img\b[^>]*>\z/ ? "Card «$tit»"
             : ($src =~ /demo-frio/ ? 'Sezione demo (invariata)' : 'Altro');
    my ($p2, $p1) = (defined $f2 ? peso($f2) : undef, defined $f1 ? peso($f1) : undef);
    my $alt_t = !defined $alt ? 'MANCA' : $alt eq '' ? '(vuoto: decorativa)' : dec($alt);
    my $nomi = join(' / ', map { "`$_`" } grep { defined } ($f2, $f1));
    print "| $dove | $nomi | " . (defined $p2 ? kb($p2) : '—') . ' | ' . (defined $p1 ? kb($p1) : '—') . " | $alt_t |\n";
  }
  print "\n**Peso della pagina** (byte trasferiti con la cache spenta, tutte le immagini caricate come chi scorre fino in fondo):\n\n";
  print "| Schermo | Prima: totale | Prima: immagini | Dopo: totale | Dopo: immagini | Differenza totale |\n|---|---|---|---|---|---|\n";
  for my $w (390, 1280) {
    my ($a, $b) = ($pesi{prima}{$l}{$w}, $pesi{dopo}{$l}{$w});
    next unless $a && $b;
    my $etich = $w == 390 ? 'Telefono 390 px (2x)' : 'Computer 1280 px (1x)';
    my $d = $b->{totale} - $a->{totale};
    printf "| %s | %s | %s | %s | %s | %s%s |\n", $etich, kb($a->{totale}), kb($a->{immagini}), kb($b->{totale}), kb($b->{immagini}), ($d >= 0 ? '+' : '−'), kb(abs $d);
  }
  my @scorre = grep { $_->{scorreLato} } map { $pesi{dopo}{$l}{$_} } grep { $pesi{dopo}{$l}{$_} } (390, 1280);
  print "\nATTENZIONE: la pagina scorre di lato a " . join(', ', map { "$_->{larghezza} px" } @scorre) . ".\n" if @scorre;
  print "\nScreenshot: `${l}_390_dopo.png`, `${l}_1280_dopo.png` (prima: `prima/${l}_390_prima.png`, `prima/${l}_1280_prima.png`).\n\n";
}

# peso di tutti i file nuovi
my $tutti = 0; my $n = 0;
for my $f (glob("$radice/recursos/img/app/*/*.webp")) { $tutti += -s $f; $n++; }
print "## File nuovi in `recursos/img/app/`\n\n$n file WebP, " . kb($tutti) . " in tutto (2x 786×1704 e 1x 393×852, qualità 80).\n\n";
print "## Da sapere\n\n";
# la 03 spagnola vecchia (un punto tocca «Extintor cocina»): impronta della cattura del 24/12 10:56
my $VECCHIA_03_ES = '355a05a4e4a9a75aa01c8c6c94732d620ab04170098e321d85e44f00d0882412';
my %prov;
if (open my $pv, '<', "$radice/scripts/provenienza-catture.tsv") { while (<$pv>) { chomp; my ($k, $c, $sha) = split /\t/; $prov{$k} = $sha; } }
if (($prov{'es/mapa'} // '') eq $VECCHIA_03_ES) {
  print "- La 03 Mapa **spagnola** (`es/mapa.webp`: prima schermata e card «Mapa» di /es/) è ancora quella vecchia e **va sostituita**: un punto tocca il nome «Extintor cocina». Con la cattura nuova al suo posto: `scripts/metti-catture.sh rifai es/mapa` (immagine, controllo, questa anteprima e commit locale).\n";
}
print "- Provenienza di ogni immagine (cattura e impronta sha256): `scripts/provenienza-catture.tsv`.\n";
print "- Nelle catture **it** ed **en** del foglio Condividi/Share le email sotto i nomi sono quelle della lingua spagnola (ana.rios\@, carmen.diaz\@, jorge.vega\@, luis.perez\@, tutte \@example.com): `controlla` lo segnala come AVVISO finché le catture restano così.\n";
