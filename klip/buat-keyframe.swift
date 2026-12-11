// Membuat bingkai awal/akhir untuk 7 klip: isi tiap pintu = ruang berikutnya.
// Jalankan dari folder proyek:  swift klip/buat-keyframe.swift
import AppKit

// pintu [x0,y0,x1,y1] dalam pecahan, dari kiri atas. nil = ruang tanpa pintu.
let doors: [[CGFloat]?] = [
  [0.350, 0.195, 0.649, 0.772], [0.447, 0.262, 0.595, 0.494], [0.388, 0.205, 0.611, 0.580],
  [0.4745, 0.099, 0.600, 0.2235], nil, [0.614, 0.036, 0.811, 0.812], [0.394, 0.121, 0.617, 0.760], nil ]
// benda di depan bukaan tangga (pegangan tangga)
let rail: [[[CGFloat]]] = [
  [[0.4855, 0.2235], [0.5812, 0.099], [0.5848, 0.099], [0.4905, 0.2235]],
  [[0.600, 0.170], [0.600, 0.2235], [0.577, 0.2235]] ]

let W = 2720, H = 1536
func canvas() -> NSBitmapImageRep {
  NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: W, pixelsHigh: H, bitsPerSample: 8, samplesPerPixel: 4,
    hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
}
var out = [NSImage?](repeating: nil, count: 8)
let full = NSRect(x: 0, y: 0, width: W, height: H)
for i in stride(from: 7, through: 0, by: -1) {
  guard let img = NSImage(contentsOfFile: "assets/s\(i).jpg") else { fatalError("assets/s\(i).jpg tidak ada") }
  let rep = canvas()
  NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
  NSGraphicsContext.current!.imageInterpolation = .high
  img.draw(in: full)
  if let d = doors[i] {
    let k = max(d[2] - d[0], d[3] - d[1]), cx = (d[0] + d[2]) / 2, cy = (d[1] + d[3]) / 2
    NSGraphicsContext.saveGraphicsState()
    NSBezierPath(rect: NSRect(x: d[0] * CGFloat(W), y: (1 - d[3]) * CGFloat(H),
      width: (d[2] - d[0]) * CGFloat(W), height: (d[3] - d[1]) * CGFloat(H))).addClip()
    out[i + 1]!.draw(in: NSRect(x: (cx - k / 2) * CGFloat(W), y: (1 - cy - k / 2) * CGFloat(H),
      width: k * CGFloat(W), height: k * CGFloat(H)))
    if i == 3 {
      for poly in rail {
        NSGraphicsContext.saveGraphicsState()
        let p = NSBezierPath()
        for (n, pt) in poly.enumerated() {
          let q = NSPoint(x: pt[0] * CGFloat(W), y: (1 - pt[1]) * CGFloat(H))
          if n == 0 { p.move(to: q) } else { p.line(to: q) }
        }
        p.close(); p.addClip(); img.draw(in: full)
        NSGraphicsContext.restoreGraphicsState()
      }
    }
    NSGraphicsContext.restoreGraphicsState()
  }
  NSGraphicsContext.current!.flushGraphics()
  let composed = NSImage(size: NSSize(width: W, height: H)); composed.addRepresentation(rep)
  out[i] = composed
  try! rep.representation(using: .jpeg, properties: [.compressionFactor: 0.92])!
    .write(to: URL(fileURLWithPath: "klip/keyframes/K\(i + 1).jpg"))
}
print("Selesai: klip/keyframes/K1.jpg ... K8.jpg")
