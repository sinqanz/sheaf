// Draws the README banner: the app icon and the word "Sheaf", in a dark and a light version.
//   swift tools/make_banner.swift <icon-1024.png> <out-folder>
import AppKit

let icon = NSImage(contentsOfFile: CommandLine.arguments[1])!
let out = CommandLine.arguments[2]
for (name, color) in [("banner.png", NSColor(srgbRed: 0.11, green: 0.12, blue: 0.14, alpha: 1)), ("banner-dark.png", NSColor(srgbRed: 0.93, green: 0.94, blue: 0.95, alpha: 1))] {
    let word = NSAttributedString(string: "Sheaf", attributes: [.font: NSFont.systemFont(ofSize: 220, weight: .bold), .foregroundColor: color, .kern: -6])
    let size = word.size()
    let iconSize: CGFloat = 340
    let w = Int(iconSize + 10 + size.width + 10), h = 340
    let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: w, pixelsHigh: h, bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
    icon.draw(in: CGRect(x: -20, y: 0, width: iconSize, height: iconSize))
    word.draw(at: CGPoint(x: iconSize + 6, y: (CGFloat(h) - size.height) / 2 + 4))
    NSGraphicsContext.restoreGraphicsState()
    try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: "\(out)/\(name)"))
    print("✓ \(name)")
}
