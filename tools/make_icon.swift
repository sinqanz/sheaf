// Draws the Sheaf app icon as a 1024 × 1024 PNG: a few sheets of paper, fanned out, on a green tile.
// Flat and chunky on purpose: solid colours, thick round corners, no gradients or glow.
//
//   swift tools/make_icon.swift icon.png
import AppKit

let out = CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : "icon.png"
let size = 1024
let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: size, pixelsHigh: size, bitsPerSample: 8,
                           samplesPerPixel: 4, hasAlpha: true, isPlanar: false,
                           colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
NSGraphicsContext.saveGraphicsState()
NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
let ctx = NSGraphicsContext.current!.cgContext

func hex(_ v: UInt32) -> CGColor {
    CGColor(srgbRed: CGFloat((v >> 16) & 0xFF) / 255, green: CGFloat((v >> 8) & 0xFF) / 255, blue: CGFloat(v & 0xFF) / 255, alpha: 1)
}

let green = hex(0x1F9D62), darkGreen = hex(0x137A4A), mint = hex(0xA8E6C6), paper = hex(0xFFFFFF), fold = hex(0xD5F1E2)

// The tile, on the macOS icon grid (824 px with round corners).
let tile = CGRect(x: 100, y: 100, width: 824, height: 824)
ctx.addPath(CGPath(roundedRect: tile, cornerWidth: 184, cornerHeight: 184, transform: nil))
ctx.setFillColor(green)
ctx.fillPath()

/// A sheet with round corners and a folded top-right corner, rotated around its centre.
func sheet(center: CGPoint, width: CGFloat, height: CGFloat, angle: CGFloat, color: CGColor, folded: Bool, lines: Bool) {
    ctx.saveGState()
    ctx.translateBy(x: center.x, y: center.y)
    ctx.rotate(by: angle * .pi / 180)
    let r = CGRect(x: -width / 2, y: -height / 2, width: width, height: height)
    let corner: CGFloat = 34, dog: CGFloat = folded ? 120 : 0
    let p = CGMutablePath()
    p.move(to: CGPoint(x: r.minX + corner, y: r.minY))
    p.addLine(to: CGPoint(x: r.maxX - corner, y: r.minY))
    p.addArc(tangent1End: CGPoint(x: r.maxX, y: r.minY), tangent2End: CGPoint(x: r.maxX, y: r.minY + corner), radius: corner)
    p.addLine(to: CGPoint(x: r.maxX, y: r.maxY - dog))
    p.addLine(to: CGPoint(x: r.maxX - dog, y: r.maxY))
    p.addLine(to: CGPoint(x: r.minX + corner, y: r.maxY))
    p.addArc(tangent1End: CGPoint(x: r.minX, y: r.maxY), tangent2End: CGPoint(x: r.minX, y: r.maxY - corner), radius: corner)
    p.addLine(to: CGPoint(x: r.minX, y: r.minY + corner))
    p.addArc(tangent1End: CGPoint(x: r.minX, y: r.minY), tangent2End: CGPoint(x: r.minX + corner, y: r.minY), radius: corner)
    p.closeSubpath()
    ctx.addPath(p)
    ctx.setFillColor(color)
    ctx.fillPath()
    if folded {
        // The folded corner: a small triangle with a round inner corner.
        let f = CGMutablePath()
        f.move(to: CGPoint(x: r.maxX - dog, y: r.maxY))
        f.addLine(to: CGPoint(x: r.maxX - dog, y: r.maxY - dog + 26))
        f.addArc(tangent1End: CGPoint(x: r.maxX - dog, y: r.maxY - dog), tangent2End: CGPoint(x: r.maxX - dog + 26, y: r.maxY - dog), radius: 26)
        f.addLine(to: CGPoint(x: r.maxX, y: r.maxY - dog))
        f.closeSubpath()
        ctx.addPath(f)
        ctx.setFillColor(fold)
        ctx.fillPath()
    }
    if lines {
        // Three chunky lines of "text".
        ctx.setStrokeColor(green)
        ctx.setLineWidth(44)
        ctx.setLineCap(.round)
        let left = r.minX + 92
        for (i, length) in [0.78, 0.78, 0.5].enumerated() {
            let y = r.maxY - 250 - CGFloat(i) * 104
            ctx.move(to: CGPoint(x: left, y: y))
            ctx.addLine(to: CGPoint(x: left + (width - 184) * CGFloat(length), y: y))
        }
        ctx.strokePath()
    }
    ctx.restoreGState()
}

let c = CGPoint(x: 512, y: 500)
sheet(center: CGPoint(x: c.x - 70, y: c.y + 10), width: 420, height: 540, angle: 14, color: darkGreen, folded: false, lines: false)
sheet(center: CGPoint(x: c.x - 30, y: c.y + 4), width: 420, height: 540, angle: 6, color: mint, folded: false, lines: false)
sheet(center: CGPoint(x: c.x + 30, y: c.y - 6), width: 420, height: 540, angle: -4, color: paper, folded: true, lines: true)

NSGraphicsContext.restoreGraphicsState()
try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: out))
print("✓ \(out)")
