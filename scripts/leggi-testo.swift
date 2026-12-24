// Legge il testo dentro le immagini con Vision (macOS), per il controllo delle catture del sito.
// Uso: swift scripts/leggi-testo.swift immagine1.jpg [immagine2.jpg ...]
// Stampa una riga per ogni testo trovato: <file><TAB><testo>. Niente rete, niente file scritti.
import AppKit
import Foundation
import Vision

var errori = 0
for percorso in CommandLine.arguments.dropFirst() {
  guard let img = NSImage(contentsOfFile: percorso),
        let cg = img.cgImage(forProposedRect: nil, context: nil, hints: nil) else {
    print("\(percorso)\tERRORE: immagine non leggibile")
    errori += 1
    continue
  }
  let richiesta = VNRecognizeTextRequest()
  richiesta.recognitionLevel = .accurate
  richiesta.recognitionLanguages = ["es-ES", "it-IT", "en-US"]
  richiesta.usesLanguageCorrection = false
  do {
    try VNImageRequestHandler(cgImage: cg).perform([richiesta])
  } catch {
    print("\(percorso)\tERRORE: \(error)")
    errori += 1
    continue
  }
  for o in richiesta.results ?? [] {
    if let t = o.topCandidates(1).first?.string { print("\(percorso)\t\(t)") }
  }
}
exit(errori == 0 ? 0 : 1)
