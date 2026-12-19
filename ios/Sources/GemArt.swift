import UIKit

/// Original glossy jewel renderer. Every gem is drawn procedurally with Core Graphics,
/// so the app ships with no third-party art assets.
final class GemPainter {
    static let shared = GemPainter()

    struct Palette {
        let light: UIColor
        let base: UIColor
        let dark: UIColor
        let edge: UIColor
        let bounce: UIColor
        let shadow: UIColor
    }

    static let palettes: [Palette] = [
        Palette(light: rgb(0xFFF3A6), base: rgb(0xFFC226), dark: rgb(0xE07B00), edge: rgb(0xFFF8D6), bounce: rgb(0xFFE36B), shadow: rgb(0x914000)),
        Palette(light: rgb(0xBDFBFF), base: rgb(0x2BCBFF), dark: rgb(0x1362E8), edge: rgb(0xE2FDFF), bounce: rgb(0x8AEFFF), shadow: rgb(0x0A2D86)),
        Palette(light: rgb(0xFFD9F4), base: rgb(0xFF5FBD), dark: rgb(0xC51F8D), edge: rgb(0xFFECFA), bounce: rgb(0xFF9BDB), shadow: rgb(0x781050)),
        Palette(light: rgb(0xDFFFC4), base: rgb(0x4DE068), dark: rgb(0x0B9F55), edge: rgb(0xEEFFE4), bounce: rgb(0x9AF58B), shadow: rgb(0x075A32)),
        Palette(light: rgb(0xF2DAFF), base: rgb(0xA66BFF), dark: rgb(0x5931CC), edge: rgb(0xFAEDFF), bounce: rgb(0xCDA4FF), shadow: rgb(0x2B177C)),
        Palette(light: rgb(0xFFE7B0), base: rgb(0xFF7B3A), dark: rgb(0xDE3434), edge: rgb(0xFFF3DA), bounce: rgb(0xFFB36A), shadow: rgb(0x8D1A16))
    ]

    private static func rgb(_ hex: UInt32) -> UIColor {
        UIColor(red: CGFloat((hex >> 16) & 0xFF) / 255, green: CGFloat((hex >> 8) & 0xFF) / 255, blue: CGFloat(hex & 0xFF) / 255, alpha: 1)
    }

    private var cache: [String: UIImage] = [:]

    func image(type: Int, size: CGFloat = 112) -> UIImage {
        let t = ((type % GemPainter.palettes.count) + GemPainter.palettes.count) % GemPainter.palettes.count
        let key = "\(t)-\(Int(size))"
        if let hit = cache[key] { return hit }
        let img = render(type: t, size: size)
        cache[key] = img
        return img
    }

    private func path(for type: Int, in rect: CGRect) -> UIBezierPath {
        let x = rect.minX, y = rect.minY, w = rect.width, h = rect.height
        func p(_ px: CGFloat, _ py: CGFloat) -> CGPoint { CGPoint(x: x + px * w, y: y + py * h) }
        func polygon(_ pts: [CGPoint]) -> UIBezierPath {
            let path = UIBezierPath()
            path.move(to: pts[0])
            for pt in pts.dropFirst() { path.addLine(to: pt) }
            path.close()
            return path
        }
        switch type {
        case 0: // amber diamond
            return polygon([p(0.5, 0.06), p(0.92, 0.5), p(0.5, 0.94), p(0.08, 0.5)])
        case 1: // ocean orb
            return UIBezierPath(ovalIn: CGRect(x: x + w * 0.07, y: y + h * 0.07, width: w * 0.86, height: h * 0.86))
        case 2: // rose hexagon
            return polygon((0..<6).map { i in
                let a = -CGFloat.pi / 2 + CGFloat(i) * .pi / 3
                return p(0.5 + cos(a) * 0.44, 0.5 + sin(a) * 0.44)
            })
        case 3: // emerald cushion
            let r = CGRect(x: x + w * 0.12, y: y + h * 0.12, width: w * 0.76, height: h * 0.76)
            return UIBezierPath(roundedRect: r, cornerRadius: w * 0.21)
        case 4: // violet star
            let pts = (0..<10).map { i -> CGPoint in
                let a = -CGFloat.pi / 2 + CGFloat(i) * .pi / 5
                let rad: CGFloat = i % 2 == 0 ? 0.45 : 0.225
                return p(0.5 + cos(a) * rad, 0.52 + sin(a) * rad)
            }
            let path = polygon(pts)
            path.lineJoinStyle = .round
            return path
        default: // ember drop
            let path = UIBezierPath()
            path.move(to: p(0.5, 0.05))
            path.addCurve(to: p(0.90, 0.60), controlPoint1: p(0.62, 0.20), controlPoint2: p(0.90, 0.38))
            path.addCurve(to: p(0.5, 0.95), controlPoint1: p(0.90, 0.82), controlPoint2: p(0.72, 0.95))
            path.addCurve(to: p(0.10, 0.60), controlPoint1: p(0.28, 0.95), controlPoint2: p(0.10, 0.82))
            path.addCurve(to: p(0.5, 0.05), controlPoint1: p(0.10, 0.38), controlPoint2: p(0.38, 0.20))
            path.close()
            return path
        }
    }

    private func scaled(_ path: UIBezierPath, around c: CGPoint, by s: CGFloat) -> UIBezierPath {
        var t = CGAffineTransform(translationX: c.x, y: c.y).scaledBy(x: s, y: s).translatedBy(x: -c.x, y: -c.y)
        if let copied = path.cgPath.copy(using: &t) {
            return UIBezierPath(cgPath: copied)
        }
        return path
    }

    private func render(type: Int, size: CGFloat) -> UIImage {
        let format = UIGraphicsImageRendererFormat()
        format.opaque = false
        format.scale = 3
        let renderer = UIGraphicsImageRenderer(size: CGSize(width: size, height: size), format: format)
        let pal = GemPainter.palettes[type]
        return renderer.image { ctx in
            let cg = ctx.cgContext
            let inset = size * 0.085
            let rect = CGRect(x: inset, y: inset * 0.75, width: size - inset * 2, height: size - inset * 1.9)
            let shape = path(for: type, in: rect)
            let center = CGPoint(x: rect.midX, y: rect.midY)
            let cs = CGColorSpaceCreateDeviceRGB()

            // soft contact shadow
            cg.saveGState()
            cg.setShadow(offset: CGSize(width: 0, height: size * 0.045), blur: size * 0.075, color: pal.shadow.withAlphaComponent(0.6).cgColor)
            pal.dark.setFill()
            shape.fill()
            cg.restoreGState()

            // dark under-rim
            pal.dark.setFill()
            shape.fill()

            // base gradient clipped inside
            cg.saveGState()
            shape.addClip()
            let cs2 = [pal.light.cgColor, pal.base.cgColor, pal.dark.cgColor] as CFArray
            if let g = CGGradient(colorsSpace: cs, colors: cs2, locations: [0, 0.46, 1]) {
                cg.drawLinearGradient(g, start: CGPoint(x: rect.minX, y: rect.minY), end: CGPoint(x: rect.maxY, y: rect.maxY), options: [])
            }
            // inner shadow at bottom
            let shade = CGGradient(colorsSpace: cs, colors: [UIColor.clear.cgColor, pal.shadow.withAlphaComponent(0.42).cgColor] as CFArray, locations: [0.45, 1])!
            cg.drawLinearGradient(shade, start: CGPoint(x: center.x, y: center.y - rect.height * 0.12), end: CGPoint(x: center.x, y: rect.maxY + rect.height * 0.1), options: [])

            // bevel face
            let face = scaled(shape, around: center, by: 0.80)
            cg.saveGState()
            face.addClip()
            let faceGradient = CGGradient(colorsSpace: cs, colors: [pal.light.withAlphaComponent(0.95).cgColor, pal.base.withAlphaComponent(0.20).cgColor, pal.dark.withAlphaComponent(0.38).cgColor] as CFArray, locations: [0, 0.5, 1])!
            cg.drawLinearGradient(faceGradient, start: CGPoint(x: rect.minX, y: rect.minY), end: CGPoint(x: rect.maxX, y: rect.maxY), options: [.drawsBeforeStartLocation, .drawsAfterEndLocation])
            cg.restoreGState()
            // bevel line
            face.lineWidth = size * 0.022
            UIColor.white.withAlphaComponent(0.48).setStroke()
            face.stroke()
            let faceDark = scaled(shape, around: center, by: 0.90)
            pal.shadow.withAlphaComponent(0.25).setStroke()
            faceDark.lineWidth = size * 0.018
            faceDark.stroke()

            // inner gem emblem (subtle embossed facet)
            let core = scaled(shape, around: center, by: 0.42)
            cg.saveGState()
            core.addClip()
            let coreColors = [pal.bounce.withAlphaComponent(0.85).cgColor, pal.base.withAlphaComponent(0.10).cgColor, pal.shadow.withAlphaComponent(0.35).cgColor] as CFArray
            if let cgrd = CGGradient(colorsSpace: cs, colors: coreColors, locations: [0, 0.55, 1]) {
                cg.drawLinearGradient(cgrd, start: CGPoint(x: rect.minX + rect.width * 0.2, y: rect.minY + rect.height * 0.15), end: CGPoint(x: rect.maxX - rect.width * 0.15, y: rect.maxY - rect.height * 0.1), options: [])
            }
            cg.restoreGState()
            core.lineWidth = size * 0.016
            UIColor.white.withAlphaComponent(0.34).setStroke()
            core.stroke()

            // top glass sheen
            let sheen = CGGradient(colorsSpace: cs, colors: [UIColor.white.withAlphaComponent(0.58).cgColor, UIColor.white.withAlphaComponent(0.10).cgColor, UIColor.clear.cgColor] as CFArray, locations: [0, 0.55, 1])!
            cg.drawLinearGradient(sheen, start: CGPoint(x: center.x, y: rect.minY), end: CGPoint(x: center.x, y: center.y + rect.height * 0.05), options: [])
            // lower bounce light
            let bounceRect = CGRect(x: center.x - rect.width * 0.32, y: rect.maxY - rect.height * 0.24, width: rect.width * 0.64, height: rect.height * 0.16)
            let bounce = CGGradient(colorsSpace: cs, colors: [pal.bounce.withAlphaComponent(0.0).cgColor, pal.bounce.withAlphaComponent(0.55).cgColor, pal.bounce.withAlphaComponent(0.0).cgColor] as CFArray, locations: [0, 0.5, 1])!
            cg.saveGState()
            cg.addPath(UIBezierPath(ovalIn: bounceRect).cgPath)
            cg.clip()
            cg.drawLinearGradient(bounce, start: CGPoint(x: bounceRect.minX, y: bounceRect.midY), end: CGPoint(x: bounceRect.maxX, y: bounceRect.midY), options: [])
            cg.restoreGState()

            // specular highlights
            let hiRect = CGRect(x: rect.minX + rect.width * 0.21, y: rect.minY + rect.height * 0.15, width: rect.width * 0.34, height: rect.height * 0.16)
            cg.saveGState()
            cg.translateBy(x: hiRect.midX, y: hiRect.midY)
            cg.rotate(by: -0.42)
            cg.setFillColor(UIColor.white.withAlphaComponent(0.88).cgColor)
            cg.fillEllipse(in: CGRect(x: -hiRect.width / 2, y: -hiRect.height / 2, width: hiRect.width, height: hiRect.height))
            cg.restoreGState()
            cg.setFillColor(UIColor.white.withAlphaComponent(0.7).cgColor)
            cg.fillEllipse(in: CGRect(x: rect.minX + rect.width * 0.58, y: rect.minY + rect.height * 0.18, width: rect.width * 0.075, height: rect.height * 0.06))
            cg.setFillColor(UIColor.white.withAlphaComponent(0.35).cgColor)
            cg.fillEllipse(in: CGRect(x: rect.minX + rect.width * 0.70, y: rect.minY + rect.height * 0.10, width: rect.width * 0.16, height: rect.height * 0.05))
            cg.restoreGState()

            // bright polished rim
            cg.saveGState()
            shape.addClip()
            shape.lineWidth = size * 0.055
            UIColor.white.withAlphaComponent(0.72).setStroke()
            shape.stroke()
            cg.restoreGState()
            // remove rim spill outside for a crisp contour
            cg.saveGState()
            cg.setBlendMode(.clear)
            cg.setLineWidth(size * 0.03)
            cg.addPath(shape.cgPath)
            cg.strokePath()
            cg.restoreGState()
            // redraw crisp inner rim
            cg.saveGState()
            shape.addClip()
            let rim = scaled(shape, around: center, by: 0.985)
            rim.lineWidth = size * 0.026
            pal.edge.withAlphaComponent(0.85).setStroke()
            rim.stroke()
            cg.restoreGState()
            // outer thin outline
            shape.lineWidth = size * 0.017
            pal.shadow.withAlphaComponent(0.55).setStroke()
            shape.stroke()
        }
    }
}
