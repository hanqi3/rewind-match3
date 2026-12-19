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
                // selection highlight
                if let sel = engine.selected {
                    RoundedRectangle(cornerRadius: cell * 0.24, style: .continuous)
                        .stroke(Color.white, lineWidth: 3)
                        .background(RoundedRectangle(cornerRadius: cell * 0.24, style: .continuous).fill(Color.white.opacity(0.18)))
                        .frame(width: cell - 1.5, height: cell - 1.5)
                        .position(x: pad + (CGFloat(sel.c) + 0.5) * cell, y: pad + (CGFloat(sel.r) + 0.5) * cell)
                        .shadow(color: .white.opacity(0.8), radius: 5)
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
                // fading cleared gems
                ForEach(engine.vanish) { v in
                    Image(uiImage: GemPainter.shared.image(type: v.gem.type))
                        .resizable().interpolation(.high)
                        .frame(width: cell * 1.02, height: cell * 1.02)
                        .scaleEffect(1.22).opacity(0.55)
                        .position(x: pad + (CGFloat(v.pos.c) + 0.5) * cell, y: pad + (CGFloat(v.pos.r) + 0.5) * cell)
                        .transition(.scale(scale: 0.4).combined(with: .opacity))
                        .allowsHitTesting(false)
                }
                BurstCanvas(bursts: engine.bursts, pad: pad, cell: cell)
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
            Image(uiImage: GemPainter.shared.image(type: gem.type))
                .resizable()
                .interpolation(.high)
                .frame(width: cell * 1.03, height: cell * 1.03)
                .opacity(gem.lockHP > 0 ? 0.55 : 1)
            if gem.special {
                ZStack {
                    Circle()
                        .fill(LinearGradient(colors: [Color(hex: 0xFFF3A8), Color(hex: 0xFFB22E)], startPoint: .top, endPoint: .bottom))
                        .shadow(color: Color(hex: 0xFFD65A).opacity(0.8), radius: 4)
                    Circle().stroke(.white.opacity(0.9), lineWidth: 1.4)
                    Image(systemName: "hourglass")
                        .font(.system(size: cell * 0.22, weight: .black))
                        .foregroundStyle(Color(hex: 0x6A3B00))
                }
                .frame(width: cell * 0.42, height: cell * 0.42)
                .offset(x: cell * 0.23, y: -cell * 0.25)
                .transition(.scale.combined(with: .opacity))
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
            for (x, y) in [(0.72, 0.52), (0.22, 0.30), (0.82, 0.70)] {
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
