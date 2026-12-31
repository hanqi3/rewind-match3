import SwiftUI
import UIKit

struct BoardView: View {
    @ObservedObject var engine: GameEngine
    @State private var dragStart: Pos?

    private var gemItems: [(pos: Pos, gem: Gem)] {
        engine.cells.enumerated().compactMap { i, g in
            guard let g else { return nil }
            return (Pos(i / 8, i % 8), g)
        }
    }

    var body: some View {
        GeometryReader { geo in
            let side = min(geo.size.width, geo.size.height)
            let pad: CGFloat = 11
            let cell = (side - pad * 2) / 8
            ZStack {
                // frame layers
                RoundedRectangle(cornerRadius: 30, style: .continuous)
                    .fill(Color(hex: 0x1B175B).opacity(0.55))
                    .offset(y: 7)
                RoundedRectangle(cornerRadius: 30, style: .continuous)
                    .fill(LinearGradient(colors: [Color(hex: 0xFFE87A), Color(hex: 0xFFC33A), Color(hex: 0xEB8A13), Color(hex: 0xB95B08)], startPoint: .topLeading, endPoint: .bottomTrailing))
                    .overlay(
                        RoundedRectangle(cornerRadius: 28, style: .continuous)
                            .stroke(LinearGradient(colors: [.white.opacity(0.95), .white.opacity(0.15), Color(hex: 0x7C3600).opacity(0.5)], startPoint: .top, endPoint: .bottom), lineWidth: 2)
                            .padding(2)
                    )
                    .overlay(
                        RoundedRectangle(cornerRadius: 25, style: .continuous)
                            .fill(LinearGradient(colors: [Color(hex: 0x4D45C6), Color(hex: 0x2A2B7D)], startPoint: .top, endPoint: .bottom))
                            .padding(7)
                    )
                    .overlay(
                        RoundedRectangle(cornerRadius: 23, style: .continuous)
                            .fill(LinearGradient(colors: [Color(hex: 0xFFFDF4), Color(hex: 0xF4ECFF), Color(hex: 0xE6E2FF)], startPoint: .top, endPoint: .bottom))
                            .padding(10)
                    )
                // tile backgrounds
                ForEach(0..<64, id: \.self) { i in
                    let r = i / 8, c = i % 8
                    let locked = engine.cells[i]?.locked == true
                    RoundedRectangle(cornerRadius: cell * 0.20, style: .continuous)
                        .fill(
                            locked
                                ? LinearGradient(colors: [Color(hex: 0xB9B9DF), Color(hex: 0x9998CC)], startPoint: .top, endPoint: .bottom)
                                : LinearGradient(colors: [Color(hex: 0xF3EEFF), Color(hex: 0xE5DEFA)], startPoint: .top, endPoint: .bottom)
                        )
                        .overlay(RoundedRectangle(cornerRadius: cell * 0.20, style: .continuous).stroke(Color.white.opacity(locked ? 0.25 : 0.55), lineWidth: 1).padding(0.6))
                        .frame(width: cell - 2.6, height: cell - 2.6)
                        .position(x: pad + (CGFloat(c) + 0.5) * cell, y: pad + (CGFloat(r) + 0.5) * cell)
                }
                // target guide when a line booster is armed
                if let mode = engine.toolMode {
                    ToolGuideOverlay(mode: mode, pad: pad, cell: cell)
                        .allowsHitTesting(false)
                }
                // hint highlight
                if !engine.hintCells.isEmpty {
                    ForEach(engine.hintCells, id: \.self) { p in
                        RoundedRectangle(cornerRadius: cell * 0.24, style: .continuous)
                            .stroke(Color(hex: 0xFFE36E), lineWidth: 3)
                            .background(RoundedRectangle(cornerRadius: cell * 0.24, style: .continuous).fill(Color(hex: 0xFFE36E).opacity(0.18)))
                            .frame(width: cell - 1.5, height: cell - 1.5)
                            .position(x: pad + (CGFloat(p.c) + 0.5) * cell, y: pad + (CGFloat(p.r) + 0.5) * cell)
                            .shadow(color: Color(hex: 0xFFE36E).opacity(0.7), radius: 5)
                    }
                    .allowsHitTesting(false)
                }
                // selection highlight
                if let sel = engine.selected {
                    let specialSel = engine.cells[sel.index]?.specialKind != nil
                    RoundedRectangle(cornerRadius: cell * 0.24, style: .continuous)
                        .stroke(specialSel ? Color(hex: 0xFFE36E) : Color.white, lineWidth: 3.2)
                        .background(RoundedRectangle(cornerRadius: cell * 0.24, style: .continuous).fill((specialSel ? Color(hex: 0xFFE36E) : Color.white).opacity(0.20)))
                        .frame(width: cell - 1.5, height: cell - 1.5)
                        .position(x: pad + (CGFloat(sel.c) + 0.5) * cell, y: pad + (CGFloat(sel.r) + 0.5) * cell)
                        .shadow(color: (specialSel ? Color(hex: 0xFFE36E) : Color.white).opacity(0.85), radius: 6)
                        .transition(.scale.combined(with: .opacity))
                }
                // settled gems
                ForEach(gemItems, id: \.gem.id) { item in
                    ZStack {
                        GemPiece(gem: item.gem, cell: cell, selected: engine.selected == item.pos)
                    }
                    .frame(width: cell * 1.04, height: cell * 1.04)
                    .position(x: pad + (CGFloat(item.pos.c) + 0.5) * cell, y: pad + (CGFloat(item.pos.r) + 0.5) * cell)
                    .transition(.scale(scale: 0.35).combined(with: .opacity))
                    .zIndex(item.gem.locked ? 3 : 2)
                }
                // fading cleared gems (special snapshots keep their plate + glyph)
                ForEach(engine.vanish) { v in
                    Image(uiImage: GemPainter.shared.image(type: v.gem.type, specialKind: v.gem.specialKind, dir: v.gem.specialDir))
                        .resizable().interpolation(.high)
                        .frame(width: cell * 1.02, height: cell * 1.02)
                        .scaleEffect(1.22).opacity(0.55)
                        .position(x: pad + (CGFloat(v.pos.c) + 0.5) * cell, y: pad + (CGFloat(v.pos.r) + 0.5) * cell)
                        .transition(.scale(scale: 0.4).combined(with: .opacity))
                        .allowsHitTesting(false)
                }
                BurstCanvas(bursts: engine.bursts, pad: pad, cell: cell)
                BlastCanvas(blasts: engine.blasts, pad: pad, cell: cell)
                // floating scores
                ForEach(engine.scorePops) { pop in
                    ScorePopView(pop: pop, cell: cell)
                        .position(x: pad + (CGFloat(pop.pos.c) + 0.5) * cell, y: pad + (CGFloat(pop.pos.r) + 0.5) * cell)
                        .allowsHitTesting(false)
                }
                // board soft vignette / sparkle rim
                RoundedRectangle(cornerRadius: 23, style: .continuous)
                    .stroke(LinearGradient(colors: [.white.opacity(0.8), .clear, Color(hex: 0xFFE58A).opacity(0.45)], startPoint: .topLeading, endPoint: .bottomTrailing), lineWidth: 1.2)
                    .padding(11)
                    .allowsHitTesting(false)
            }
            .frame(width: side, height: side)
            .contentShape(RoundedRectangle(cornerRadius: 28))
            .gesture(
                DragGesture(minimumDistance: 0, coordinateSpace: .local)
                    .onChanged { value in
                        if dragStart == nil {
                            dragStart = cellAt(value.startLocation, side: side, pad: pad)
                        }
                    }
                    .onEnded { value in
                        let start = dragStart ?? cellAt(value.startLocation, side: side, pad: pad)
                        let end = cellAt(value.location, side: side, pad: pad)
                        dragStart = nil
                        guard let a = start else { return }
                        if let b = end, b != a, engine.toolMode == nil {
                            engine.swipe(from: a, to: b)
                        } else {
                            engine.tap(a)
                        }
                    }
            )
        }
        .aspectRatio(1, contentMode: .fit)
    }

    private func cellAt(_ p: CGPoint, side: CGFloat, pad: CGFloat) -> Pos? {
        let cell = (side - pad * 2) / 8
        let c = Int(floor((p.x - pad) / cell))
        let r = Int(floor((p.y - pad) / cell))
        guard (0..<8).contains(r), (0..<8).contains(c) else { return nil }
        return Pos(r, c)
    }
}

// MARK: - Gems

struct GemPiece: View {
    let gem: Gem
    let cell: CGFloat
    let selected: Bool
    var body: some View {
        ZStack {
            if let kind = gem.specialKind {
                SpecialGemView(kind: kind, dir: gem.specialDir, type: gem.type, cell: cell)
                    .opacity(gem.lockHP > 0 ? 0.55 : 1)
            } else {
                Image(uiImage: GemPainter.shared.image(type: gem.type))
                    .resizable()
                    .interpolation(.high)
                    .frame(width: cell * 1.03, height: cell * 1.03)
                    .opacity(gem.lockHP > 0 ? 0.55 : 1)
            }
            if gem.cracked {
                CrackView(cell: cell)
            }
            if gem.lockHP > 0 {
                LockView(gem: gem, cell: cell)
            }
        }
        .scaleEffect(selected ? 1.10 : 1)
        .rotationEffect(.degrees(selected ? -4 : 0))
        .animation(.spring(response: 0.26, dampingFraction: 0.62), value: selected)
        .animation(.spring(response: 0.32, dampingFraction: 0.6), value: gem.specialKind)
    }
}

// MARK: - Special piece art (SwiftUI Canvas)

/// Vector art for the four special pieces, drawn with SwiftUI `Canvas` so the
/// plate, gem-color ring and glyph stay crisp at every board size.
struct SpecialGemView: View {
    let kind: SpecialKind
    let dir: Int
    let type: Int
    let cell: CGFloat

    var body: some View {
        Canvas { ctx, size in
            SpecialArt.draw(kind: kind, dir: dir, type: type, in: ctx, size: size)
        }
        .frame(width: cell * 1.03, height: cell * 1.03)
        .allowsHitTesting(false)
    }
}

enum SpecialArt {
    static func sparklePath(center c: CGPoint, outer: CGFloat, inner: CGFloat) -> Path {
        var path = Path()
        for i in 0..<8 {
            let a = -Double.pi / 2 + Double(i) * Double.pi / 4
            let rad = i % 2 == 0 ? outer : inner
            let pt = CGPoint(x: c.x + CGFloat(cos(a)) * rad, y: c.y + CGFloat(sin(a)) * rad)
            if i == 0 { path.move(to: pt) } else { path.addLine(to: pt) }
        }
        path.closeSubpath()
        return path
    }

    static func draw(kind: SpecialKind, dir: Int, type: Int, in ctx: GraphicsContext, size: CGSize) {
        let s = min(size.width, size.height)
        guard s > 1 else { return }
        let cx = s * 0.5
        let cy = s * 0.5
        let pal = GemPainter.specialPalette(kind)
        let colorPal = GemPainter.palette(for: type)
        let lightC = Color(uiColor: pal.light)
        let baseC = Color(uiColor: pal.base)
        let darkC = Color(uiColor: pal.dark)
        let gemC = Color(uiColor: colorPal.base)
        let gemDark = Color(uiColor: colorPal.dark)
        let gemLight = Color(uiColor: colorPal.light)

        // soft aura behind the plate
        let glowR = s * 0.56
        ctx.fill(Path(ellipseIn: CGRect(x: cx - glowR, y: cy - glowR, width: glowR * 2, height: glowR * 2)),
                 with: .radialGradient(Gradient(colors: [baseC.opacity(0.55), baseC.opacity(0.0)]), center: CGPoint(x: cx, y: cy), startRadius: s * 0.08, endRadius: glowR))

        // plate
        let plateRect = CGRect(x: s * 0.10, y: s * 0.11, width: s * 0.80, height: s * 0.78)
        let plate = Path(roundedRect: plateRect, cornerRadius: s * 0.24)
        // drop shadow layer
        var shadowCtx = ctx
        shadowCtx.addFilter(.shadow(color: darkC.opacity(0.55), radius: s * 0.035, x: 0, y: s * 0.03))
        shadowCtx.fill(plate, with: .color(darkC))
        // gradient body
        ctx.fill(plate, with: .linearGradient(Gradient(colors: [lightC, baseC, darkC]),
                                              startPoint: CGPoint(x: plateRect.minX, y: plateRect.minY),
                                              endPoint: CGPoint(x: plateRect.maxX, y: plateRect.maxY)))
        // top glass sheen
        ctx.fill(plate, with: .linearGradient(Gradient(colors: [Color.white.opacity(0.55), Color.white.opacity(0.0)]),
                                              startPoint: CGPoint(x: cx, y: plateRect.minY),
                                              endPoint: CGPoint(x: cx, y: plateRect.midY + s * 0.03)))
        // crisp white rim
        ctx.stroke(plate, with: .color(Color.white.opacity(0.94)), style: StrokeStyle(lineWidth: s * 0.04, lineJoin: .round))

        // gem-color ring: keeps the underlying color readable
        let ringRect = plateRect.insetBy(dx: s * 0.095, dy: s * 0.095)
        let ring = Path(roundedRect: ringRect, cornerRadius: s * 0.155)
        ctx.stroke(ring, with: .color(gemC), style: StrokeStyle(lineWidth: s * 0.05, lineJoin: .round))
        ctx.stroke(ring, with: .color(Color.white.opacity(0.85)), style: StrokeStyle(lineWidth: s * 0.015, lineJoin: .round))

        switch kind {
        case .rocket:
            var c = ctx
            if dir == 1 {
                c.translateBy(x: cx, y: cy)
                c.rotate(by: .radians(-Double.pi / 2))
                c.translateBy(x: -cx, y: -cy)
            }
            // flame trail
            let flame = trianglePath([CGPoint(x: s * 0.345, y: s * 0.450), CGPoint(x: s * 0.245, y: s * 0.500), CGPoint(x: s * 0.345, y: s * 0.550)])
            c.fill(flame, with: .color(Color(red: 1.0, green: 0.86, blue: 0.35, opacity: 0.96)))
            // body
            let body = Path(roundedRect: CGRect(x: s * 0.33, y: s * 0.405, width: s * 0.34, height: s * 0.19), cornerRadius: s * 0.095)
            c.fill(body, with: .color(.white))
            // nose cone
            let nose = trianglePath([CGPoint(x: s * 0.64, y: s * 0.395), CGPoint(x: s * 0.87, y: s * 0.500), CGPoint(x: s * 0.64, y: s * 0.605)])
            c.fill(nose, with: .color(.white))
            // fins
            let topFin = trianglePath([CGPoint(x: s * 0.36, y: s * 0.415), CGPoint(x: s * 0.365, y: s * 0.300), CGPoint(x: s * 0.50, y: s * 0.405)])
            c.fill(topFin, with: .color(Color.white.opacity(0.9)))
            let bottomFin = trianglePath([CGPoint(x: s * 0.36, y: s * 0.585), CGPoint(x: s * 0.365, y: s * 0.700), CGPoint(x: s * 0.50, y: s * 0.595)])
            c.fill(bottomFin, with: .color(Color.white.opacity(0.9)))
            // porthole
            let window = Path(ellipseIn: CGRect(x: s * 0.50, y: s * 0.455, width: s * 0.09, height: s * 0.09))
            c.fill(window, with: .color(gemDark))
            let shine = Path(ellipseIn: CGRect(x: s * 0.515, y: s * 0.465, width: s * 0.035, height: s * 0.035))
            c.fill(shine, with: .color(Color.white.opacity(0.85)))

        case .tnt:
            let bombCenter = CGPoint(x: cx, y: cy + s * 0.005)
            let r = s * 0.205
            let bombRect = CGRect(x: bombCenter.x - r, y: bombCenter.y - r, width: r * 2, height: r * 2)
            let bomb = Path(ellipseIn: bombRect)
            var shadowCtx = ctx
            shadowCtx.addFilter(.shadow(color: Color.black.opacity(0.35), radius: s * 0.02, x: 0, y: s * 0.015))
            shadowCtx.fill(bomb, with: .color(Color(red: 0.49, green: 0.09, blue: 0.08)))
            ctx.fill(bomb, with: .linearGradient(Gradient(colors: [Color(red: 0.96, green: 0.30, blue: 0.20), Color(red: 0.49, green: 0.09, blue: 0.08)]),
                                                 startPoint: CGPoint(x: bombCenter.x - s * 0.15, y: bombCenter.y - s * 0.20),
                                                 endPoint: CGPoint(x: bombCenter.x + s * 0.12, y: bombCenter.y + s * 0.22)))
            ctx.stroke(bomb, with: .color(Color.white.opacity(0.9)), style: StrokeStyle(lineWidth: s * 0.022))
            // fuse
            var fuse = Path()
            fuse.move(to: CGPoint(x: cx + s * 0.07, y: cy - s * 0.19))
            fuse.addCurve(to: CGPoint(x: cx + s * 0.195, y: cy - s * 0.305),
                          control1: CGPoint(x: cx + s * 0.13, y: cy - s * 0.255),
                          control2: CGPoint(x: cx + s * 0.13, y: cy - s * 0.31))
            ctx.stroke(fuse, with: .color(Color(red: 1.0, green: 0.88, blue: 0.46)), style: StrokeStyle(lineWidth: s * 0.04, lineCap: .round))
            // spark
            let spark = sparklePath(center: CGPoint(x: cx + s * 0.20, y: cy - s * 0.305), outer: s * 0.08, inner: s * 0.026)
            ctx.fill(spark, with: .color(Color(red: 1.0, green: 0.95, blue: 0.60)))
            // label
            let label = Text("TNT").font(.system(size: s * 0.155, weight: .black)).foregroundStyle(Color.white)
            ctx.draw(label, at: CGPoint(x: cx, y: cy + s * 0.005), anchor: .center)

        case .propeller:
            for i in 0..<4 {
                var c = ctx
                c.translateBy(x: cx, y: cy)
                c.rotate(by: .radians(Double(i) * Double.pi / 2 + 0.35))
                let blade = Path(ellipseIn: CGRect(x: -s * 0.062, y: -s * 0.295, width: s * 0.124, height: s * 0.25))
                c.fill(blade, with: .color(Color.white.opacity(0.96)))
                let inner = Path(ellipseIn: CGRect(x: -s * 0.028, y: -s * 0.255, width: s * 0.056, height: s * 0.15))
                c.fill(inner, with: .color(gemLight.opacity(0.85)))
            }
            // wind swirl
            var swirl = Path()
            swirl.addArc(center: CGPoint(x: cx, y: cy), radius: s * 0.245, startAngle: .radians(0.5), endAngle: .radians(2.1), clockwise: false)
            ctx.stroke(swirl, with: .color(Color.white.opacity(0.72)), style: StrokeStyle(lineWidth: s * 0.026, lineCap: .round))
            // hub in the gem color
            let hubRect = CGRect(x: cx - s * 0.085, y: cy - s * 0.085, width: s * 0.17, height: s * 0.17)
            let hub = Path(ellipseIn: hubRect)
            ctx.fill(hub, with: .color(gemC))
            ctx.stroke(hub, with: .color(.white), style: StrokeStyle(lineWidth: s * 0.028))
            let dot = Path(ellipseIn: CGRect(x: cx - s * 0.030, y: cy - s * 0.030, width: s * 0.06, height: s * 0.06))
            ctx.fill(dot, with: .color(Color.white.opacity(0.95)))

        case .light:
            // rainbow orbit
            let colors = GemPainter.rainbowColors
            let orbitR = s * 0.225
            for (i, col) in colors.enumerated() {
                let start = Double(i) * (Double.pi * 2 / Double(colors.count)) + 0.10
                let end = start + (Double.pi * 2 / Double(colors.count)) - 0.22
                var arc = Path()
                arc.addArc(center: CGPoint(x: cx, y: cy), radius: orbitR, startAngle: .radians(start), endAngle: .radians(end), clockwise: false)
                ctx.stroke(arc, with: .color(Color(uiColor: col)), style: StrokeStyle(lineWidth: s * 0.05, lineCap: .round))
            }
            // inner glow disc
            let disc = Path(ellipseIn: CGRect(x: cx - s * 0.135, y: cy - s * 0.135, width: s * 0.27, height: s * 0.27))
            ctx.fill(disc, with: .color(Color.white.opacity(0.22)))
            // central star
            let star = sparklePath(center: CGPoint(x: cx, y: cy), outer: s * 0.185, inner: s * 0.062)
            ctx.fill(star, with: .color(.white))
            let core = Path(ellipseIn: CGRect(x: cx - s * 0.035, y: cy - s * 0.035, width: s * 0.07, height: s * 0.07))
            ctx.fill(core, with: .color(gemLight.opacity(0.95)))
            // twinkles
            for (dx, dy, rr) in [(-0.26, -0.22, 0.045), (0.25, 0.20, 0.038), (0.23, -0.24, 0.03)] {
                let tw = sparklePath(center: CGPoint(x: cx + s * CGFloat(dx), y: cy + s * CGFloat(dy)), outer: s * CGFloat(rr), inner: s * CGFloat(rr) * 0.35)
                ctx.fill(tw, with: .color(Color.white.opacity(0.92)))
            }
        }
    }

    private static func trianglePath(_ pts: [CGPoint]) -> Path {
        var p = Path()
        guard let first = pts.first else { return p }
        p.move(to: first)
        for pt in pts.dropFirst() { p.addLine(to: pt) }
        p.closeSubpath()
        return p
    }
}

struct CrackView: View {
    let cell: CGFloat
    var body: some View {
        Canvas { ctx, size in
            let w = size.width, h = size.height
            func stroke(_ pts: [CGPoint], _ color: Color, _ width: CGFloat) {
                var p = Path()
                p.move(to: pts[0])
                for pt in pts.dropFirst() { p.addLine(to: pt) }
                ctx.stroke(p, with: .color(color), style: StrokeStyle(lineWidth: width, lineCap: .round, lineJoin: .round))
            }
            let a: [CGPoint] = [CGPoint(x: w * 0.24, y: h * 0.10), CGPoint(x: w * 0.42, y: h * 0.32), CGPoint(x: w * 0.36, y: h * 0.48), CGPoint(x: w * 0.58, y: h * 0.66), CGPoint(x: w * 0.70, y: h * 0.92)]
            let b: [CGPoint] = [CGPoint(x: w * 0.42, y: h * 0.32), CGPoint(x: w * 0.68, y: h * 0.28), CGPoint(x: w * 0.88, y: h * 0.36)]
            let c: [CGPoint] = [CGPoint(x: w * 0.36, y: h * 0.48), CGPoint(x: w * 0.18, y: h * 0.62), CGPoint(x: w * 0.12, y: h * 0.80)]
            for pts in [a, b, c] {
                stroke(pts, Color(hex: 0xFF3FA4).opacity(0.6), cell * 0.11)
                stroke(pts, Color(hex: 0xFFE1F4), cell * 0.045)
            }
            // tiny shards
            let shards: [(CGFloat, CGFloat)] = [(0.72, 0.52), (0.22, 0.30), (0.82, 0.70)]
            for (x, y) in shards {
                let r = cell * 0.035
                ctx.fill(Path(ellipseIn: CGRect(x: w * x - r, y: h * y - r, width: r * 2, height: r * 2)), with: .color(.white.opacity(0.9)))
            }
        }
        .allowsHitTesting(false)
    }
}

struct LockView: View {
    let gem: Gem
    let cell: CGFloat
    var body: some View {
        ZStack {
            RoundedRectangle(cornerRadius: cell * 0.22, style: .continuous)
                .fill(
                    LinearGradient(colors: [Color(hex: 0x27307B).opacity(0.82), Color(hex: 0x121744).opacity(0.9)], startPoint: .topLeading, endPoint: .bottomTrailing)
                )
                .overlay(
                    RoundedRectangle(cornerRadius: cell * 0.22, style: .continuous)
                        .stroke(LinearGradient(colors: [Color(hex: 0xD6F6FF), Color(hex: 0x6B8CFF), Color(hex: 0x2635A0)], startPoint: .topLeading, endPoint: .bottomTrailing), lineWidth: max(1.8, cell * 0.055))
                )
                .overlay(
                    RoundedRectangle(cornerRadius: cell * 0.17, style: .continuous)
                        .stroke(Color.white.opacity(0.2), lineWidth: 1)
                        .padding(cell * 0.085)
                )
            // chain links
            Canvas { ctx, size in
                let w = size.width, h = size.height
                for i in 0..<4 {
                    let t = CGFloat(i) / 3.0
                    let cx = w * (0.18 + 0.64 * t), cy = h * (0.84 - 0.68 * t)
                    let r = w * 0.055
                    let rect = CGRect(x: cx - r * 1.5, y: cy - r * 0.75, width: r * 3, height: r * 1.5)
                    ctx.stroke(Path(roundedRect: rect, cornerRadius: r * 0.75), with: .color(Color(hex: 0x92C6FF).opacity(0.42)), style: StrokeStyle(lineWidth: w * 0.035))
                }
            }
            .clipShape(RoundedRectangle(cornerRadius: cell * 0.22))
            Image(systemName: "lock.fill")
                .font(.system(size: cell * 0.32, weight: .black))
                .foregroundStyle(
                    LinearGradient(colors: [.white, Color(hex: 0xC6E9FF), Color(hex: 0x83AFFF)], startPoint: .top, endPoint: .bottom)
                )
                .shadow(color: Color(hex: 0x0B1348).opacity(0.8), radius: 1.5, y: 2)
            if let timer = gem.lockTimer {
                ZStack {
                    Circle().stroke(Color(hex: 0xFF3B52).opacity(0.35), lineWidth: max(2, cell * 0.07))
                    Circle()
                        .trim(from: 0, to: CGFloat(max(1, timer)) / 5.0)
                        .stroke(LinearGradient(colors: [Color(hex: 0xFF7A6B), Color(hex: 0xFF264B)], startPoint: .top, endPoint: .bottom), style: StrokeStyle(lineWidth: max(2.4, cell * 0.085), lineCap: .round))
                        .rotationEffect(.degrees(-90))
                        .animation(.easeInOut(duration: 0.2), value: timer)
                }
                .padding(-cell * 0.04)
                ZStack {
                    Circle().fill(LinearGradient(colors: [Color(hex: 0xFF5B65), Color(hex: 0xC71439)], startPoint: .top, endPoint: .bottom))
                    Circle().stroke(.white.opacity(0.85), lineWidth: 1.2)
                    Text("\(timer)")
                        .font(.game(cell * 0.21, .black))
                        .foregroundStyle(.white)
                }
                .frame(width: cell * 0.36, height: cell * 0.36)
                .offset(x: cell * 0.29, y: -cell * 0.29)
                .shadow(color: .black.opacity(0.35), radius: 1.5, y: 1.5)
            } else {
                HStack(spacing: 2.5) {
                    ForEach(0..<min(2, max(1, gem.lockHP)), id: \.self) { _ in
                        Circle().fill(Color(hex: 0xFFE26A)).frame(width: max(4, cell * 0.095), height: max(4, cell * 0.095))
                            .overlay(Circle().stroke(Color(hex: 0x7A4300), lineWidth: 0.8))
                    }
                }
                .offset(y: cell * 0.285)
            }
        }
        .frame(width: cell * 0.88, height: cell * 0.88)
        .shadow(color: Color(hex: 0x0C0F3A).opacity(0.45), radius: 3, y: 2)
        .allowsHitTesting(false)
    }
}

struct ToolGuideOverlay: View {
    let mode: ToolKind
    let pad: CGFloat
    let cell: CGFloat
    @State private var pulse = false
    var body: some View {
        ZStack {
            if mode == .row {
                ForEach(0..<8, id: \.self) { r in
                    RoundedRectangle(cornerRadius: cell * 0.18)
                        .stroke(Color(hex: 0xFFE36E).opacity(pulse ? 0.85 : 0.25), lineWidth: 2)
                        .frame(width: cell * 7.8, height: cell - 4)
                        .position(x: pad + cell * 4, y: pad + (CGFloat(r) + 0.5) * cell)
                }
            } else if mode == .col {
                ForEach(0..<8, id: \.self) { c in
                    RoundedRectangle(cornerRadius: cell * 0.18)
                        .stroke(Color(hex: 0x78F5FF).opacity(pulse ? 0.85 : 0.25), lineWidth: 2)
                        .frame(width: cell - 4, height: cell * 7.8)
                        .position(x: pad + (CGFloat(c) + 0.5) * cell, y: pad + cell * 4)
                }
            }
        }
        .animation(.easeInOut(duration: 0.7).repeatForever(autoreverses: true), value: pulse)
        .onAppear { pulse = true }
    }
}

// MARK: - Effects

/// Renders the four special-piece activations on top of the board:
/// rocket beams, TNT shockwaves, propeller flights and rainbow light waves.
struct BlastCanvas: View {
    let blasts: [BlastEffect]
    let pad: CGFloat
    let cell: CGFloat
    private let duration: Double = 0.46

    var body: some View {
        if blasts.isEmpty {
            EmptyView()
        } else {
            TimelineView(.animation(minimumInterval: 1.0 / 60.0)) { timeline in
                Canvas { ctx, _ in
                    let now = timeline.date
                    for b in blasts {
                        let t = now.timeIntervalSince(b.born) / duration
                        guard t >= 0, t < 1 else { continue }
                        drawBlast(b, t: CGFloat(t), ctx: ctx)
                    }
                }
            }
            .allowsHitTesting(false)
        }
    }

    private func point(_ p: Pos) -> CGPoint {
        CGPoint(x: pad + (CGFloat(p.c) + 0.5) * cell, y: pad + (CGFloat(p.r) + 0.5) * cell)
    }

    private func drawBlast(_ b: BlastEffect, t: CGFloat, ctx: GraphicsContext) {
        let c0 = point(b.from)
        let pal = GemPainter.specialPalette(b.kind)
        let lightC = Color(uiColor: pal.light)
        let baseC = Color(uiColor: pal.base)
        let darkC = Color(uiColor: pal.dark)
        let fade: CGFloat = max(0, 1 - t)

        switch b.kind {
        case .rocket:
            let grow = min(1, t / 0.32)
            let board = cell * 8
            let horizontal = b.dir != 1
            let maxLen = horizontal ? max(c0.x - pad, pad + board - c0.x) : max(c0.y - pad, pad + board - c0.y)
            let len = maxLen * grow
            let lo = horizontal ? max(pad, c0.x - len) : max(pad, c0.y - len)
            let hi = horizontal ? min(pad + board, c0.x + len) : min(pad + board, c0.y + len)
            // outer colored glow
            let thick = cell * 0.72
            let outer = horizontal
                ? CGRect(x: lo, y: c0.y - thick / 2, width: hi - lo, height: thick)
                : CGRect(x: c0.x - thick / 2, y: lo, width: thick, height: hi - lo)
            ctx.fill(Path(roundedRect: outer, cornerRadius: thick / 2), with: .color(baseC.opacity(0.5 * fade)))
            // bright mid beam sweeping across its width
            let midT = cell * 0.32
            let mid = horizontal
                ? CGRect(x: lo, y: c0.y - midT / 2, width: hi - lo, height: midT)
                : CGRect(x: c0.x - midT / 2, y: lo, width: midT, height: hi - lo)
            let gStart = horizontal ? CGPoint(x: lo, y: c0.y - midT / 2) : CGPoint(x: c0.x - midT / 2, y: lo)
            let gEnd = horizontal ? CGPoint(x: lo, y: c0.y + midT / 2) : CGPoint(x: c0.x + midT / 2, y: lo)
            ctx.fill(Path(roundedRect: mid, cornerRadius: midT / 2),
                     with: .linearGradient(Gradient(colors: [lightC, Color.white, lightC]), startPoint: gStart, endPoint: gEnd))
            // white core
            let coreT = cell * 0.12
            let core = horizontal
                ? CGRect(x: lo, y: c0.y - coreT / 2, width: hi - lo, height: coreT)
                : CGRect(x: c0.x - coreT / 2, y: lo, width: coreT, height: hi - lo)
            ctx.fill(Path(roundedRect: core, cornerRadius: coreT / 2), with: .color(Color.white.opacity(min(1, 0.45 + fade))))
            // muzzle glow at the rocket cell
            let hr = cell * (0.45 + 0.35 * (1 - fade))
            ctx.fill(Path(ellipseIn: CGRect(x: c0.x - hr, y: c0.y - hr, width: hr * 2, height: hr * 2)),
                     with: .radialGradient(Gradient(colors: [Color.white.opacity(0.9 * fade), lightC.opacity(0.0)]), center: c0, startRadius: 0, endRadius: hr))

        case .tnt:
            let p = min(1, t / 0.5)
            let rr = cell * (0.4 + 3.0 * p)
            let flash = max(0, 1 - t / 0.62)
            ctx.fill(Path(ellipseIn: CGRect(x: c0.x - rr, y: c0.y - rr, width: rr * 2, height: rr * 2)),
                     with: .radialGradient(Gradient(colors: [Color.white.opacity(0.95 * flash), lightC.opacity(0.78 * fade), baseC.opacity(0.36 * fade), baseC.opacity(0.0)]),
                                           center: c0, startRadius: 0, endRadius: rr))
            // 5×5 square flash
            let half = cell * 2.5
            let box = CGRect(x: c0.x - half, y: c0.y - half, width: half * 2, height: half * 2)
            ctx.stroke(Path(roundedRect: box, cornerRadius: cell * 0.35), with: .color(lightC.opacity(0.55 * flash)), style: StrokeStyle(lineWidth: cell * 0.09))
            // expanding shockwave rings
            for (k, mul) in [(0, CGFloat(1.0)), (1, CGFloat(0.7))] {
                let radius = cell * (0.5 + 2.9 * p) * mul
                let lw = cell * 0.17 * (1 - p) * (k == 0 ? 1.0 : 0.7) + 0.6
                let col = k == 0 ? Color.white.opacity(0.88 * fade) : darkC.opacity(0.55 * fade)
                ctx.stroke(Path(ellipseIn: CGRect(x: c0.x - radius, y: c0.y - radius, width: radius * 2, height: radius * 2)),
                           with: .color(col), style: StrokeStyle(lineWidth: lw, lineCap: .round))
            }
            // hot core
            let cr = cell * (0.7 + 0.6 * (1 - flash))
            ctx.fill(Path(ellipseIn: CGRect(x: c0.x - cr, y: c0.y - cr, width: cr * 2, height: cr * 2)),
                     with: .radialGradient(Gradient(colors: [Color.white.opacity(0.92 * flash), Color(red: 1.0, green: 0.92, blue: 0.55).opacity(0.6 * flash), Color.clear]), center: c0, startRadius: 0, endRadius: cr))

        case .propeller:
            let target = point(b.to)
            let fly = min(1, t / 0.45)
            let ease = 1 - (1 - fly) * (1 - fly)
            let pos = CGPoint(x: c0.x + (target.x - c0.x) * ease,
                              y: c0.y + (target.y - c0.y) * ease - sin(ease * .pi) * cell * 0.55)
            // trail
            var trail = Path()
            trail.move(to: c0)
            trail.addLine(to: pos)
            ctx.stroke(trail, with: .color(lightC.opacity(0.45 * fade)), style: StrokeStyle(lineWidth: cell * 0.12 * (1 - fly * 0.5), lineCap: .round))
            // 3×3 burst at the destination
            if fly >= 0.98 {
                let bt = min(1, max(0, (t - 0.45) / 0.55))
                let half = cell * (0.5 + 1.0 * bt)
                let box = CGRect(x: target.x - half, y: target.y - half, width: half * 2, height: half * 2)
                ctx.fill(Path(roundedRect: box, cornerRadius: cell * 0.3), with: .color(lightC.opacity(0.32 * (1 - bt))))
                ctx.stroke(Path(roundedRect: box, cornerRadius: cell * 0.3), with: .color(Color.white.opacity(0.85 * (1 - bt))), style: StrokeStyle(lineWidth: cell * 0.13 * (1 - bt) + 0.8))
            }
            // spinning blades at the current position
            let bladeR = cell * 0.44
            let spin = Double(t) * 14.0 + 0.4
            for i in 0..<4 {
                let a = spin + Double(i) * Double.pi / 2
                let tip = CGPoint(x: pos.x + CGFloat(cos(a)) * bladeR, y: pos.y + CGFloat(sin(a)) * bladeR)
                let ctrl = CGPoint(x: pos.x + CGFloat(cos(a + 0.55)) * bladeR * 0.72, y: pos.y + CGFloat(sin(a + 0.55)) * bladeR * 0.72)
                var blade = Path()
                blade.move(to: pos)
                blade.addQuadCurve(to: tip, control: ctrl)
                ctx.stroke(blade, with: .color(Color.white.opacity(0.75 * fade)), style: StrokeStyle(lineWidth: cell * 0.10, lineCap: .round))
            }
            let hubR = cell * 0.15
            ctx.fill(Path(ellipseIn: CGRect(x: pos.x - hubR, y: pos.y - hubR, width: hubR * 2, height: hubR * 2)), with: .color(baseC.opacity(fade)))
            ctx.fill(Path(ellipseIn: CGRect(x: pos.x - hubR * 0.5, y: pos.y - hubR * 0.5, width: hubR, height: hubR)), with: .color(Color.white.opacity(fade)))

        case .light:
            let wave = min(1, t * 1.5)
            let rr = cell * (0.4 + 5.2 * wave)
            ctx.fill(Path(ellipseIn: CGRect(x: c0.x - rr, y: c0.y - rr, width: rr * 2, height: rr * 2)),
                     with: .radialGradient(Gradient(colors: [Color.white.opacity(0.55 * fade), lightC.opacity(0.28 * fade), Color.clear]), center: c0, startRadius: 0.1, endRadius: rr))
            let colors = GemPainter.rainbowColors
            for i in 0..<3 {
                let radius = cell * (0.35 + CGFloat(i) * 0.55 + 4.8 * t)
                let lw = cell * 0.17 * (1 - t) + 0.8
                let col = Color(uiColor: colors[(Int(t * 12) + i * 2) % colors.count]).opacity(0.85 * fade)
                ctx.stroke(Path(ellipseIn: CGRect(x: c0.x - radius, y: c0.y - radius, width: radius * 2, height: radius * 2)),
                           with: .color(col), style: StrokeStyle(lineWidth: lw, lineCap: .round))
            }
            let sr = cell * (0.35 + 0.6 * (1 - fade))
            ctx.fill(SpecialArt.sparklePath(center: c0, outer: sr, inner: sr * 0.3), with: .color(Color.white.opacity(0.92 * fade)))
        }
    }
}

struct BurstCanvas: View {
    let bursts: [Burst]
    let pad: CGFloat
    let cell: CGFloat
    var body: some View {
        TimelineView(.animation(minimumInterval: 1.0 / 45.0)) { timeline in
            Canvas { ctx, _ in
                for b in bursts {
                    let elapsed = timeline.date.timeIntervalSince(b.born)
                    let t = elapsed / 0.62
                    guard t >= 0 && t < 1 else { continue }
                    let center = CGPoint(x: pad + (CGFloat(b.pos.c) + 0.5) * cell, y: pad + (CGFloat(b.pos.r) + 0.5) * cell)
                    let pal = GemPainter.palettes[((b.type % 6) + 6) % 6]
                    // soft flash
                    let flashR = cell * (0.2 + t * 0.65)
                    ctx.fill(Path(ellipseIn: CGRect(x: center.x - flashR, y: center.y - flashR, width: flashR * 2, height: flashR * 2)), with: .color(Color.white.opacity((1 - t) * 0.28)))
                    for k in 0..<9 {
                        let a = Double(k) / 9.0 * Double.pi * 2 + Double(b.seed % 360) * .pi / 180
                        let speed = 0.9 + Double((b.seed + k * 37) % 50) / 80.0
                        let dist = cell * (0.12 + CGFloat(t * t * speed) * 1.15)
                        let x = center.x + CGFloat(cos(a)) * dist
                        let y = center.y + CGFloat(sin(a)) * dist + CGFloat(t * t) * cell * 0.55
                        let rad = cell * (0.115 * (1 - t) + 0.018)
                        let c = Color(k % 3 == 0 ? pal.light : (k % 3 == 1 ? pal.base : pal.bounce)).opacity(Double(1 - t) * 0.95)
                        if k % 3 == 0 {
                            var star = Path()
                            star.move(to: CGPoint(x: x, y: y - rad * 1.7))
                            star.addLine(to: CGPoint(x: x + rad * 0.55, y: y - rad * 0.55))
                            star.addLine(to: CGPoint(x: x + rad * 1.7, y: y))
                            star.addLine(to: CGPoint(x: x + rad * 0.55, y: y + rad * 0.55))
                            star.addLine(to: CGPoint(x: x, y: y + rad * 1.7))
                            star.addLine(to: CGPoint(x: x - rad * 0.55, y: y + rad * 0.55))
                            star.addLine(to: CGPoint(x: x - rad * 1.7, y: y))
                            star.addLine(to: CGPoint(x: x - rad * 0.55, y: y - rad * 0.55))
                            star.closeSubpath()
                            ctx.fill(star, with: .color(c))
                        } else {
                            ctx.fill(Path(ellipseIn: CGRect(x: x - rad, y: y - rad, width: rad * 2, height: rad * 2)), with: .color(c))
                        }
                    }
                    // expanding ring
                    let ringR = cell * (0.18 + CGFloat(t) * 0.72)
                    ctx.stroke(Path(ellipseIn: CGRect(x: center.x - ringR, y: center.y - ringR, width: ringR * 2, height: ringR * 2)), with: .color(Color.white.opacity((1 - t) * 0.55)), style: StrokeStyle(lineWidth: max(1, cell * 0.035 * (1 - t))))
                }
            }
        }
        .allowsHitTesting(false)
    }
}

struct ScorePopView: View {
    let pop: ScorePop
    let cell: CGFloat
    @State private var go = false
    var body: some View {
        let big = pop.text.count > 3 && pop.text.hasPrefix("+") && !pop.text.contains("锁") && !pop.text.contains("时砂")
        Text(pop.text)
            .font(.game(cell * (big ? 0.34 : 0.24), .black))
            .foregroundStyle(pop.color)
            .shadow(color: Color(hex: 0x1A144D).opacity(0.8), radius: 0, x: 0, y: 2)
            .shadow(color: Color(hex: 0x1A144D).opacity(0.35), radius: 3, y: 2)
            .lineLimit(1)
            .fixedSize()
            .scaleEffect(go ? 1.12 : 0.55)
            .offset(y: go ? -cell * (big ? 1.05 : 0.75) : cell * 0.15)
            .opacity(go ? 0 : 1)
            .onAppear {
                withAnimation(.easeOut(duration: big ? 0.95 : 0.8)) { go = true }
            }
            .allowsHitTesting(false)
    }
}
