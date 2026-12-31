// Ritaglio esatto dall'angolo in alto a sinistra (CoreGraphics), per metti-catture.sh.
// sips non basta: con --cropOffset 0 0 ritaglia AL CENTRO, e con un offset che arriva al bordo non ritaglia.
// Uso: swift scripts/ritaglia.swift ENTRATA.png USCITA.png LARGHEZZA ALTEZZA
// Tiene i pixel e il profilo colore dell'originale; niente rete.
import Foundation
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

let a = CommandLine.arguments
guard a.count == 5, let w = Int(a[3]), let h = Int(a[4]) else {
  FileHandle.standardError.write("uso: ritaglia.swift ENTRATA USCITA LARGHEZZA ALTEZZA\n".data(using: .utf8)!); exit(2)
}
guard let src = CGImageSourceCreateWithURL(URL(fileURLWithPath: a[1]) as CFURL, nil),
      let img = CGImageSourceCreateImageAtIndex(src, 0, nil) else {
  FileHandle.standardError.write("immagine non leggibile: \(a[1])\n".data(using: .utf8)!); exit(1)
}
guard w <= img.width, h <= img.height, let pezzo = img.cropping(to: CGRect(x: 0, y: 0, width: w, height: h)),
      pezzo.width == w, pezzo.height == h else {
  FileHandle.standardError.write("ritaglio \(w)x\(h) impossibile da \(img.width)x\(img.height)\n".data(using: .utf8)!); exit(1)
}
guard let dest = CGImageDestinationCreateWithURL(URL(fileURLWithPath: a[2]) as CFURL, UTType.png.identifier as CFString, 1, nil) else { exit(1) }
CGImageDestinationAddImage(dest, pezzo, nil)
exit(CGImageDestinationFinalize(dest) ? 0 : 1)
