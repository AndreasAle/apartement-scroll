// Memecah 7 klip video menjadi rangkaian gambar untuk website.
// Taruh klip/1.mp4 ... klip/7.mp4, lalu dari folder proyek jalankan:
//   swift klip/siapkan.swift
import AVFoundation
import AppKit

let perClip = 90        // jumlah gambar tiap klip
let maxWidth = 1920.0
let fm = FileManager.default
func source(_ i: Int) -> URL? {
  for ext in ["mp4", "mov", "m4v"] where fm.fileExists(atPath: "klip/\(i).\(ext)") {
    return URL(fileURLWithPath: "klip/\(i).\(ext)")
  }
  return nil
}
let missing = (1...7).filter { source($0) == nil }
if !missing.isEmpty {
  print("Belum lengkap. Klip yang belum ada: \(missing.map(String.init).joined(separator: ", "))")
  exit(1)
}
for i in 1...7 {
  let asset = AVURLAsset(url: source(i)!)
  let duration = CMTimeGetSeconds(asset.duration)
  let gen = AVAssetImageGenerator(asset: asset)
  gen.appliesPreferredTrackTransform = true
  gen.maximumSize = CGSize(width: maxWidth, height: maxWidth)
  gen.requestedTimeToleranceBefore = .zero
  gen.requestedTimeToleranceAfter = CMTime(value: 1, timescale: 60)
  let dir = "klip/frames/\(i)"
  try! fm.createDirectory(atPath: dir, withIntermediateDirectories: true)
  for n in 0..<perClip {
    let t = max(0, duration - 0.04) * Double(n) / Double(perClip - 1)
    guard let cg = try? gen.copyCGImage(at: CMTime(seconds: t, preferredTimescale: 600), actualTime: nil) else {
      print("Gagal membaca klip \(i) di detik \(t)"); exit(1)
    }
    let data = NSBitmapImageRep(cgImage: cg).representation(using: .jpeg, properties: [.compressionFactor: 0.82])!
    try! data.write(to: URL(fileURLWithPath: String(format: "%@/%03d.jpg", dir, n)))
  }
  print("Klip \(i) siap")
}
try! "window.CLIPS = { frames: \(perClip) };\n".write(toFile: "klip/manifest.js", atomically: true, encoding: .utf8)
print("Selesai. Muat ulang website.")
