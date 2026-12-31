import UIKit

/// Original glossy jewel renderer. Every gem is drawn procedurally with Core Graphics,
/// so the app ships with no third-party art assets. Special pieces keep their gem
/// color as an inner ring and get a dedicated glowing plate + glyph per kind.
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

    /// Plate palettes for the four special pieces.
    static let rocketPalette = Palette(light: rgb(0xFFC2E2), base: rgb(0xFF5FA2), dark: rgb(0xC81D6E), edge: rgb(0xFFFFFF), bounce: rgb(0xFFA6D0), shadow: rgb(0x7C1248))
    static let tntPalette = Palette(light: rgb(0xFFECAE), base: rgb(0xFFB02E), dark: rgb(0xD65A00), edge: rgb(0xFFFFFF), bounce: rgb(0xFFD27A), shadow: rgb(0x873200))
    static let propellerPalette = Palette(light: rgb(0xC8F5FF), base: rgb(0x53CBFF), dark: rgb(0x1479D6), edge: rgb(0xFFFFFF), bounce: rgb(0x9BE9FF), shadow: rgb(0x0B3F82))
    static let lightPalette = Palette(light: rgb(0x9F82FF), base: rgb(0x5B2FD0), dark: rgb(0x24105E), edge: rgb(0xFFFFFF), bounce: rgb(0xC9B4FF), shadow: rgb(0x140836))
    /// Rainbow accents of the light orb (pink, gold, yellow, green, sky, violet).
    static let rainbowColors: [UIColor] = [rgb(0xFF6B8B), rgb(0xFFC24D), rgb(0xFFF26B), rgb(0x7BE88A), rgb(0x63C7FF), rgb(0xB58CFF)]

    private static func rgb(_ hex: UInt32) -> UIColor {
        UIColor(red: CGFloat((hex >> 16) & 0xFF) / 255, green: CGFloat((hex >> 8) & 0xFF) / 255, blue: CGFloat(hex & 0xFF) / 255, alpha: 1)
    }

    static func palette(for type: Int) -> Palette {
        let count = palettes.count
        return palettes[((type % count) + count) % count]
    }

    static func specialPalette(_ kind: SpecialKind) -> Palette {
        switch kind {
        case .rocket: return rocketPalette
        case .tnt: return tntPalette
        case .propeller: return propellerPalette
        case .light: return lightPalette
        }
    }

    /// Primary `UIColor` of a gem color, handy for SwiftUI effects (`Color(uiColor:)`).
    static func color(for type: Int) -> UIColor { palette(for: type).base }
    static func lightColor(for type: Int) -> UIColor { palette(for: type).light }

    private var cache: [String: UIImage] = [:]

    func image(type: Int, size: CGFloat = 112) -> UIImage {
        image(type: type, specialKind: nil, dir: 0, size: size)
    }

    /// Renders a gem. Ordinary gems keep the classic faceted jewel look; special
    /// pieces receive a dedicated plate + glyph while their color ring keeps the
    /// underlying gem color readable at a glance.
    func image(type: Int, specialKind: SpecialKind?, dir: Int = 0, size: CGFloat = 112) -> UIImage {
        let t = ((type % GemPainter.palettes.count) + GemPainter.palettes.count) % GemPainter.palettes.count
        let kindKey = specialKind?.rawValue ?? "plain"
        let dirKey = specialKind == .rocket ? (dir == 1 ? "v" : "h") : "n"
        let key = "\(t)-\(kindKey)-\(dirKey)-\(Int(size))"
        if let hit = cache[key] { return hit }
        let img: UIImage
        if let kind = specialKind {
            img = renderSpecial(kind: kind, dir: dir, type: t, size: size)
        } else {
            img = render(type: t, size: size)
        }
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

    /// Four-point sparkle used for glass glints and the light orb glyph.
    private func sparklePath(center c: CGPoint, outer: CGFloat, inner: CGFloat) -> UIBezierPath {
        let path = UIBezierPath()
        for i in 0..<8 {
            let a = -CGFloat.pi / 2 + CGFloat(i) * .pi / 4
            let rad = i % 2 == 0 ? outer : inner
            let pt = CGPoint(x: c.x + cos(a) * rad, y: c.y + sin(a) * rad)
            if i == 0 { path.move(to: pt) } else { path.addLine(to: pt) }
        }
        path.close()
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

            // inner facet creases (subtle, per shape)
            cg.saveGState()
            shape.addClip()
            UIColor.white.withAlphaComponent(0.26).setStroke()
            let facet = UIBezierPath()
            facet.lineWidth = size * 0.014
            facet.lineCapStyle = .round
            switch type {
            case 0:
                facet.move(to: CGPoint(x: center.x - rect.width * 0.30, y: center.y - rect.height * 0.26))
                facet.addLine(to: CGPoint(x: center.x + rect.width * 0.30, y: center.y - rect.height * 0.26))
                facet.move(to: CGPoint(x: center.x - rect.width * 0.22, y: center.y + rect.height * 0.30))
                facet.addLine(to: CGPoint(x: center.x + rect.width * 0.22, y: center.y + rect.height * 0.30))
            case 1:
                facet.move(to: CGPoint(x: center.x - rect.width * 0.26, y: center.y + rect.height * 0.12))
                facet.addQuadCurve(to: CGPoint(x: center.x + rect.width * 0.26, y: center.y + rect.height * 0.12), controlPoint: CGPoint(x: center.x, y: center.y + rect.height * 0.34))
            case 2:
                for i in 0..<3 {
                    let a = -CGFloat.pi / 2 + CGFloat(i) * .pi / 3
                    facet.move(to: CGPoint(x: center.x + cos(a) * rect.width * 0.10, y: center.y + sin(a) * rect.height * 0.10))
                    facet.addLine(to: CGPoint(x: center.x + cos(a) * rect.width * 0.40, y: center.y + sin(a) * rect.height * 0.40))
                }
            case 3:
                facet.move(to: CGPoint(x: center.x - rect.width * 0.28, y: center.y - rect.height * 0.16))
                facet.addLine(to: CGPoint(x: center.x + rect.width * 0.28, y: center.y - rect.height * 0.16))
            case 4:
                facet.move(to: CGPoint(x: center.x, y: center.y - rect.height * 0.36))
                facet.addLine(to: CGPoint(x: center.x, y: center.y - rect.height * 0.08))
                facet.move(to: CGPoint(x: center.x - rect.width * 0.30, y: center.y + rect.height * 0.06))
                facet.addLine(to: CGPoint(x: center.x + rect.width * 0.30, y: center.y + rect.height * 0.06))
            default:
                facet.move(to: CGPoint(x: center.x - rect.width * 0.18, y: center.y + rect.height * 0.20))
                facet.addQuadCurve(to: CGPoint(x: center.x + rect.width * 0.18, y: center.y + rect.height * 0.20), controlPoint: CGPoint(x: center.x, y: center.y + rect.height * 0.34))
            }
            facet.stroke()
            cg.restoreGState()

            // specular highlights + crisp star glint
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
            let glint = sparklePath(center: CGPoint(x: rect.maxX - rect.width * 0.20, y: rect.minY + rect.height * 0.30), outer: size * 0.062, inner: size * 0.017)
            UIColor.white.withAlphaComponent(0.92).setFill()
            glint.fill()
            for (gx, gy, gr) in [(0.68, 0.80, 0.030), (0.26, 0.74, 0.022)] {
                cg.setFillColor(UIColor.white.withAlphaComponent(0.55).cgColor)
                cg.fillEllipse(in: CGRect(x: rect.minX + rect.width * CGFloat(gx) - size * CGFloat(gr) / 2, y: rect.minY + rect.height * CGFloat(gy) - size * CGFloat(gr) / 2, width: size * CGFloat(gr), height: size * CGFloat(gr)))
            }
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

    // MARK: - Special pieces

    private func renderSpecial(kind: SpecialKind, dir: Int, type: Int, size: CGFloat) -> UIImage {
        let format = UIGraphicsImageRendererFormat()
        format.opaque = false
        format.scale = 3
        let renderer = UIGraphicsImageRenderer(size: CGSize(width: size, height: size), format: format)
        return renderer.image { ctx in
            drawSpecial(kind: kind, dir: dir, type: type, size: size, in: ctx.cgContext)
        }
    }

    private func drawSpecial(kind: SpecialKind, dir: Int, type: Int, size: CGFloat, in cg: CGContext) {
        let pal = GemPainter.specialPalette(kind)
        let colorPal = GemPainter.palette(for: type)
        let cs = CGColorSpaceCreateDeviceRGB()
        let plateRect = CGRect(x: size * 0.105, y: size * 0.12, width: size * 0.79, height: size * 0.76)
        let plate = UIBezierPath(roundedRect: plateRect, cornerRadius: size * 0.235)
        let center = CGPoint(x: plateRect.midX, y: plateRect.midY)

        // soft colored glow / drop shadow
        cg.saveGState()
        cg.setShadow(offset: CGSize(width: 0, height: size * 0.035), blur: size * 0.08, color: pal.shadow.withAlphaComponent(0.6).cgColor)
        pal.dark.setFill()
        plate.fill()
        cg.restoreGState()

        // plate gradient
        cg.saveGState()
        plate.addClip()
        if let g = CGGradient(colorsSpace: cs, colors: [pal.light.cgColor, pal.base.cgColor, pal.dark.cgColor] as CFArray, locations: [0, 0.5, 1]) {
            cg.drawLinearGradient(g, start: CGPoint(x: plateRect.minX, y: plateRect.minY), end: CGPoint(x: plateRect.maxX, y: plateRect.maxY), options: [])
        }
        // glass sheen on the top half
        let sheenRect = CGRect(x: plateRect.minX, y: plateRect.minY, width: plateRect.width, height: plateRect.height * 0.52)
        cg.saveGState()
        cg.clip(to: sheenRect)
        let sheen = CGGradient(colorsSpace: cs, colors: [UIColor.white.withAlphaComponent(0.62).cgColor, UIColor.white.withAlphaComponent(0.06).cgColor, UIColor.clear.cgColor] as CFArray, locations: [0, 0.7, 1])!
        cg.drawLinearGradient(sheen, start: CGPoint(x: plateRect.midX, y: plateRect.minY), end: CGPoint(x: plateRect.midX, y: plateRect.midY + plateRect.height * 0.05), options: [])
        cg.restoreGState()
        cg.restoreGState()

        // crisp white rim
        cg.saveGState()
        plate.lineWidth = size * 0.04
        UIColor.white.withAlphaComponent(0.94).setStroke()
        plate.stroke()
        cg.restoreGState()

        // gem-color ring (keeps the underlying color readable)
        let ringRect = plateRect.insetBy(dx: size * 0.095, dy: size * 0.095)
        let ring = UIBezierPath(roundedRect: ringRect, cornerRadius: size * 0.155)
        ring.lineWidth = size * 0.05
        colorPal.base.setStroke()
        ring.stroke()
        ring.lineWidth = size * 0.016
        UIColor.white.withAlphaComponent(0.82).setStroke()
        ring.stroke()

        // glyphs
        switch kind {
        case .rocket:
            cg.saveGState()
            if dir == 1 {
                cg.translateBy(x: center.x, y: center.y)
                cg.rotate(by: -CGFloat.pi / 2)
                cg.translateBy(x: -center.x, y: -center.y)
            }
            // flame trail behind the body
            let flame = UIBezierPath()
            flame.move(to: CGPoint(x: size * 0.345, y: size * 0.445))
            flame.addLine(to: CGPoint(x: size * 0.245, y: size * 0.5))
            flame.addLine(to: CGPoint(x: size * 0.345, y: size * 0.555))
            flame.close()
            UIColor(red: 1, green: 0.86, blue: 0.35, alpha: 0.95).setFill()
            flame.fill()
            // body
            let body = UIBezierPath(roundedRect: CGRect(x: size * 0.33, y: size * 0.405, width: size * 0.34, height: size * 0.19), cornerRadius: size * 0.095)
            UIColor.white.setFill()
            body.fill()
            // nose cone
            let nose = UIBezierPath()
            nose.move(to: CGPoint(x: size * 0.64, y: size * 0.395))
            nose.addLine(to: CGPoint(x: size * 0.87, y: size * 0.5))
            nose.addLine(to: CGPoint(x: size * 0.64, y: size * 0.605))
            nose.close()
            UIColor.white.setFill()
            nose.fill()
            // fins
            let topFin = UIBezierPath()
            topFin.move(to: CGPoint(x: size * 0.36, y: size * 0.415))
            topFin.addLine(to: CGPoint(x: size * 0.365, y: size * 0.30))
            topFin.addLine(to: CGPoint(x: size * 0.50, y: size * 0.405))
            topFin.close()
            UIColor.white.withAlphaComponent(0.9).setFill()
            topFin.fill()
            let bottomFin = UIBezierPath()
            bottomFin.move(to: CGPoint(x: size * 0.36, y: size * 0.585))
            bottomFin.addLine(to: CGPoint(x: size * 0.365, y: size * 0.70))
            bottomFin.addLine(to: CGPoint(x: size * 0.50, y: size * 0.595))
            bottomFin.close()
            bottomFin.fill()
            // porthole in the gem color
            let window = UIBezierPath(ovalIn: CGRect(x: size * 0.50, y: size * 0.455, width: size * 0.09, height: size * 0.09))
            colorPal.dark.setFill()
            window.fill()
            let shine = UIBezierPath(ovalIn: CGRect(x: size * 0.515, y: size * 0.465, width: size * 0.035, height: size * 0.035))
            UIColor.white.withAlphaComponent(0.85).setFill()
            shine.fill()
            cg.restoreGState()

        case .tnt:
            // bomb body
            let bombRect = CGRect(x: center.x - size * 0.205, y: center.y - size * 0.145, width: size * 0.41, height: size * 0.41)
            let bomb = UIBezierPath(ovalIn: bombRect)
            cg.saveGState()
            cg.setShadow(offset: CGSize(width: 0, height: size * 0.015), blur: size * 0.03, color: UIColor.black.withAlphaComponent(0.35).cgColor)
            UIColor(red: 0.49, green: 0.09, blue: 0.08, alpha: 1).setFill()
            bomb.fill()
            cg.restoreGState()
            cg.saveGState()
            bomb.addClip()
            if let g = CGGradient(colorsSpace: cs, colors: [UIColor(red: 0.96, green: 0.30, blue: 0.20, alpha: 1).cgColor, UIColor(red: 0.49, green: 0.09, blue: 0.08, alpha: 1).cgColor] as CFArray, locations: [0, 1]) {
                cg.drawLinearGradient(g, start: CGPoint(x: bombRect.minX + size * 0.05, y: bombRect.minY), end: CGPoint(x: bombRect.midX, y: bombRect.maxY), options: [])
            }
            cg.restoreGState()
            bomb.lineWidth = size * 0.022
            UIColor.white.withAlphaComponent(0.9).setStroke()
            bomb.stroke()
            // fuse + spark
            let fuse = UIBezierPath()
            fuse.move(to: CGPoint(x: center.x + size * 0.075, y: center.y - size * 0.135))
            fuse.addCurve(to: CGPoint(x: center.x + size * 0.195, y: center.y - size * 0.245), controlPoint1: CGPoint(x: center.x + size * 0.13, y: center.y - size * 0.20), controlPoint2: CGPoint(x: center.x + size * 0.13, y: center.y - size * 0.25))
            fuse.lineWidth = size * 0.04
            fuse.lineCapStyle = .round
            UIColor(red: 1, green: 0.88, blue: 0.46, alpha: 1).setStroke()
            fuse.stroke()
            let spark = sparklePath(center: CGPoint(x: center.x + size * 0.20, y: center.y - size * 0.25), outer: size * 0.085, inner: size * 0.028)
            UIColor(red: 1, green: 0.95, blue: 0.60, alpha: 1).setFill()
            spark.fill()
            // TNT label
            let attrs: [NSAttributedString.Key: Any] = [
                .font: UIFont.systemFont(ofSize: size * 0.155, weight: .black),
                .foregroundColor: UIColor.white
            ]
            let text = "TNT" as NSString
            let textSize = text.size(withAttributes: attrs)
            text.draw(at: CGPoint(x: center.x - textSize.width / 2, y: center.y + size * 0.005 - textSize.height / 2), withAttributes: attrs)

        case .propeller:
            cg.saveGState()
            cg.translateBy(x: center.x, y: center.y)
            for i in 0..<4 {
                cg.saveGState()
                cg.rotate(by: CGFloat(i) * .pi / 2 + 0.35)
                let blade = UIBezierPath(ovalIn: CGRect(x: -size * 0.062, y: -size * 0.295, width: size * 0.124, height: size * 0.25))
                UIColor.white.withAlphaComponent(0.96).setFill()
                blade.fill()
                let inner = UIBezierPath(ovalIn: CGRect(x: -size * 0.028, y: -size * 0.255, width: size * 0.056, height: size * 0.15))
                colorPal.light.withAlphaComponent(0.85).setFill()
                inner.fill()
                cg.restoreGState()
            }
            // wind swirl hint around the hub
            let swirl = UIBezierPath(arcCenter: .zero, radius: size * 0.245, startAngle: 0.5, endAngle: 2.1, clockwise: true)
            swirl.lineWidth = size * 0.026
            swirl.lineCapStyle = .round
            UIColor.white.withAlphaComponent(0.75).setStroke()
            swirl.stroke()
            let hub = UIBezierPath(ovalIn: CGRect(x: -size * 0.082, y: -size * 0.082, width: size * 0.164, height: size * 0.164))
            colorPal.base.setFill()
            hub.fill()
            hub.lineWidth = size * 0.028
            UIColor.white.setStroke()
            hub.stroke()
            let hubDot = UIBezierPath(ovalIn: CGRect(x: -size * 0.03, y: -size * 0.03, width: size * 0.06, height: size * 0.06))
            UIColor.white.withAlphaComponent(0.95).setFill()
            hubDot.fill()
            cg.restoreGState()

        case .light:
            // rainbow orbit
            let orbitRadius = size * 0.225
            let colors = GemPainter.rainbowColors
            for (i, col) in colors.enumerated() {
                let start = CGFloat(i) * (.pi * 2 / CGFloat(colors.count)) + 0.10
                let end = start + (.pi * 2 / CGFloat(colors.count)) - 0.22
                let arc = UIBezierPath(arcCenter: center, radius: orbitRadius, startAngle: start, endAngle: end, clockwise: true)
                arc.lineWidth = size * 0.05
                arc.lineCapStyle = .round
                col.setStroke()
                arc.stroke()
            }
            // inner glow disc
            let disc = UIBezierPath(ovalIn: CGRect(x: center.x - size * 0.135, y: center.y - size * 0.135, width: size * 0.27, height: size * 0.27))
            UIColor.white.withAlphaComponent(0.22).setFill()
            disc.fill()
            // central four-point star
            let star = sparklePath(center: center, outer: size * 0.185, inner: size * 0.062)
            UIColor.white.setFill()
            star.fill()
            let dot = UIBezierPath(ovalIn: CGRect(x: center.x - size * 0.035, y: center.y - size * 0.035, width: size * 0.07, height: size * 0.07))
            colorPal.light.withAlphaComponent(0.95).setFill()
            dot.fill()
            // twinkles
            for (dx, dy, r) in [(-0.26, -0.22, 0.045), (0.25, 0.20, 0.038), (0.23, -0.24, 0.03)] {
                let tw = sparklePath(center: CGPoint(x: center.x + size * CGFloat(dx), y: center.y + size * CGFloat(dy)), outer: size * CGFloat(r), inner: size * CGFloat(r) * 0.35)
                UIColor.white.withAlphaComponent(0.92).setFill()
                tw.fill()
            }
        }
    }
}
