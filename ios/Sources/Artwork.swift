import SwiftUI

// MARK: - Clock spirit mascot (original character)

struct ClockMascot: View {
    enum Mood { case happy, wow, sad, sleep }
    var size: CGFloat = 120
    var mood: Mood = .happy
    var body: some View {
        let s = size
        ZStack {
            // crown
            CrownShape()
                .fill(LinearGradient(colors: [.goldLight, .gold, .goldDeep], startPoint: .top, endPoint: .bottom))
                .overlay(CrownShape().stroke(Color(hex: 0x9C5606), lineWidth: s * 0.022))
                .frame(width: s * 0.46, height: s * 0.25)
                .offset(y: -s * 0.46)
                .shadow(color: .black.opacity(0.2), radius: s * 0.02, y: s * 0.02)
            Circle()
                .fill(Color(hex: 0x8B5A05).opacity(0.35))
                .frame(width: s * 0.94, height: s * 0.94)
                .offset(y: s * 0.035)
            Circle()
                .fill(LinearGradient(colors: [Color(hex: 0xFFF3A8), Color(hex: 0xFFC94A), Color(hex: 0xE88F18)], startPoint: .topLeading, endPoint: .bottomTrailing))
                .frame(width: s * 0.94, height: s * 0.94)
                .overlay(Circle().stroke(Color(hex: 0xFFF4B2), lineWidth: s * 0.028).padding(s * 0.015))
            Circle()
                .fill(LinearGradient(colors: [Color(hex: 0xFFFFFF), Color(hex: 0xFFF3D0)], startPoint: .topLeading, endPoint: .bottomTrailing))
                .frame(width: s * 0.78, height: s * 0.78)
                .overlay(Circle().stroke(Color(hex: 0xD99A26).opacity(0.55), lineWidth: s * 0.018))
            // tick marks
            ForEach(0..<12, id: \.self) { i in
                Capsule()
                    .fill(Color(hex: 0x6D5B9E).opacity(i % 3 == 0 ? 0.75 : 0.35))
                    .frame(width: s * (i % 3 == 0 ? 0.03 : 0.018), height: s * (i % 3 == 0 ? 0.065 : 0.04))
                    .offset(y: -s * 0.325)
                    .rotationEffect(.degrees(Double(i) * 30))
            }
            // eyes
            HStack(spacing: s * 0.17) {
                eye(s)
                eye(s)
            }
            .offset(y: -s * 0.035)
            Circle().fill(Color(hex: 0xFF9CB6).opacity(0.55)).frame(width: s * 0.11, height: s * 0.07).offset(x: -s * 0.21, y: s * 0.085)
            Circle().fill(Color(hex: 0xFF9CB6).opacity(0.55)).frame(width: s * 0.11, height: s * 0.07).offset(x: s * 0.21, y: s * 0.085)
            // mouth
            Group {
                if mood == .sad {
                    Capsule().stroke(Color(hex: 0x513A78), style: StrokeStyle(lineWidth: s * 0.038, lineCap: .round))
                        .frame(width: s * 0.16, height: s * 0.07)
                        .offset(y: s * 0.15)
                } else if mood == .wow {
                    Ellipse().fill(Color(hex: 0x513A78)).frame(width: s * 0.13, height: s * 0.15).offset(y: s * 0.155)
                } else if mood == .sleep {
                    Capsule().fill(Color(hex: 0x513A78)).frame(width: s * 0.12, height: s * 0.03).offset(y: s * 0.155)
                } else {
                    SmileShape().stroke(Color(hex: 0x513A78), style: StrokeStyle(lineWidth: s * 0.04, lineCap: .round))
                        .frame(width: s * 0.23, height: s * 0.12)
                        .offset(y: s * 0.115)
                }
            }
            // cheeks gloss
            Ellipse().fill(.white.opacity(0.65)).frame(width: s * 0.14, height: s * 0.06).rotationEffect(.degrees(-28)).offset(x: -s * 0.24, y: -s * 0.25)
            // little hands
            Circle().fill(LinearGradient(colors: [.white, Color(hex: 0xFFE6A8)], startPoint: .top, endPoint: .bottom))
                .frame(width: s * 0.19, height: s * 0.19)
                .overlay(Circle().stroke(Color(hex: 0xD99A26).opacity(0.6), lineWidth: s * 0.022))
                .offset(x: -s * 0.47, y: s * 0.15)
            Circle().fill(LinearGradient(colors: [.white, Color(hex: 0xFFE6A8)], startPoint: .top, endPoint: .bottom))
                .frame(width: s * 0.19, height: s * 0.19)
                .overlay(Circle().stroke(Color(hex: 0xD99A26).opacity(0.6), lineWidth: s * 0.022))
                .offset(x: s * 0.47, y: s * 0.15)
            // gem pendant
            DiamondShape().fill(LinearGradient(colors: [Color(hex: 0xB7FAFF), Color(hex: 0x3DCBFF), Color(hex: 0x238DF5)], startPoint: .top, endPoint: .bottom))
                .frame(width: s * 0.12, height: s * 0.15)
                .overlay(DiamondShape().stroke(.white.opacity(0.8), lineWidth: s * 0.015))
                .offset(y: s * 0.40)
        }
        .frame(width: s, height: s)
    }

    @ViewBuilder
    private func eye(_ s: CGFloat) -> some View {
        if mood == .sleep {
            Capsule().fill(Color(hex: 0x35275A)).frame(width: s * 0.10, height: s * 0.035)
        } else {
            ZStack {
                Ellipse().fill(Color(hex: 0x35275A)).frame(width: s * 0.115, height: s * (mood == .wow ? 0.16 : 0.13))
                Circle().fill(.white).frame(width: s * 0.045, height: s * 0.045).offset(x: -s * 0.02, y: -s * 0.032)
                Circle().fill(.white.opacity(0.75)).frame(width: s * 0.022, height: s * 0.022).offset(x: s * 0.025, y: s * 0.025)
            }
        }
    }
}

struct CrownShape: Shape {
    func path(in rect: CGRect) -> Path {
        var p = Path()
        func pt(_ x: CGFloat, _ y: CGFloat) -> CGPoint {
            CGPoint(x: rect.minX + x * rect.width, y: rect.minY + y * rect.height)
        }
        p.move(to: pt(0.08, 0.86))
        p.addLine(to: pt(0.02, 0.28))
        p.addLine(to: pt(0.28, 0.52))
        p.addLine(to: pt(0.5, 0.06))
        p.addLine(to: pt(0.72, 0.52))
        p.addLine(to: pt(0.98, 0.28))
        p.addLine(to: pt(0.92, 0.86))
        p.closeSubpath()
        return p
    }
}

struct SmileShape: Shape {
    func path(in rect: CGRect) -> Path {
        var p = Path()
        p.move(to: CGPoint(x: rect.minX, y: rect.minY + rect.height * 0.15))
        p.addQuadCurve(to: CGPoint(x: rect.maxX, y: rect.minY + rect.height * 0.15), control: CGPoint(x: rect.midX, y: rect.maxY * 1.55))
        return p
    }
}

struct DiamondShape: Shape {
    func path(in rect: CGRect) -> Path {
        var p = Path()
        p.move(to: CGPoint(x: rect.midX, y: rect.minY))
        p.addLine(to: CGPoint(x: rect.maxX, y: rect.midY))
        p.addLine(to: CGPoint(x: rect.midX, y: rect.maxY))
        p.addLine(to: CGPoint(x: rect.minX, y: rect.midY))
        p.closeSubpath()
        return p
    }
}

// MARK: - Storybook palace illustration

struct PalaceScene: View {
    var body: some View {
        Canvas { ctx, size in
            let k = size.width / 360
            let h = size.height
            func R(_ x: CGFloat, _ y: CGFloat, _ w: CGFloat, _ hh: CGFloat) -> CGRect {
                CGRect(x: x * k, y: y * k + (h - 260 * k) / 2, width: w * k, height: hh * k)
            }
            func linear(_ a: UInt32, _ b: UInt32, _ c: UInt32) -> GraphicsContext.Shading {
                .linearGradient(Gradient(colors: [Color(hex: a), Color(hex: b), Color(hex: c)]), startPoint: CGPoint(x: 0.5 * size.width, y: 0), endPoint: CGPoint(x: 0.5 * size.width, y: h))
            }
            func col(_ hex: UInt32, _ op: Double = 1) -> GraphicsContext.Shading { .color(Color(hex: hex).opacity(op)) }

            // halo behind the palace
            let halo = R(70, 8, 220, 220)
            ctx.fill(Path(ellipseIn: halo), with: .radialGradient(Gradient(colors: [Color.white.opacity(0.78), Color(hex: 0xBDF6FF).opacity(0.35), .clear]), center: CGPoint(x: halo.midX, y: halo.midY), startRadius: 4, endRadius: halo.width * 0.55))

            // floating gems on the island
            let floatingGems: [(CGFloat, CGFloat, CGFloat, UInt32, UInt32)] = [
                (52, 112, 10, 0xFF7EC8, 0xD93A9B), (308, 96, 9, 0x8FE6FF, 0x2AA9F2),
                (74, 84, 6, 0xFFE58A, 0xF3A51C), (292, 148, 6.5, 0xE2BCFF, 0x9B5CFF)
            ]
            for (x, y, r, c1, c2) in floatingGems {
                let rect = R(x - r, y - r, r * 2, r * 2)
                ctx.fill(Path(roundedRect: rect, cornerRadius: r * 0.35 * k), with: .linearGradient(Gradient(colors: [Color(hex: c1), Color(hex: c2)]), startPoint: CGPoint(x: rect.minX, y: rect.minY), endPoint: CGPoint(x: rect.maxX, y: rect.maxY)))
                ctx.fill(Path(ellipseIn: CGRect(x: rect.minX + rect.width * 0.18, y: rect.minY + rect.height * 0.12, width: rect.width * 0.35, height: rect.height * 0.22)), with: col(0xFFFFFF, 0.7))
            }
            // small flanking clouds
            let flankClouds: [(CGFloat, CGFloat, CGFloat)] = [(62, 192, 64), (300, 184, 58), (118, 44, 52), (248, 38, 60)]
            for (x, y, w) in flankClouds {
                let c = R(x, y, w, 18)
                ctx.fill(Path(roundedRect: c, cornerRadius: 9 * k), with: col(0xFFFFFF, 0.86))
                ctx.fill(Path(ellipseIn: R(x + w * 0.24, y - 12, w * 0.36, 25)), with: col(0xFFFFFF, 0.9))
                ctx.fill(Path(ellipseIn: R(x + w * 0.46, y - 7, w * 0.30, 21)), with: col(0xF4FEFF, 0.88))
            }
            // floating rock / garden base
            ctx.fill(Path(ellipseIn: R(66, 214, 228, 30)), with: col(0x1C84C8, 0.28))
            var island = Path()
            island.move(to: CGPoint(x: 60 * k, y: 210 * k + (h - 260 * k) / 2))
            island.addQuadCurve(to: CGPoint(x: 300 * k, y: 210 * k + (h - 260 * k) / 2), control: CGPoint(x: 180 * k, y: 190 * k + (h - 260 * k) / 2))
            island.addQuadCurve(to: CGPoint(x: 265 * k, y: 236 * k + (h - 260 * k) / 2), control: CGPoint(x: 305 * k, y: 232 * k + (h - 260 * k) / 2))
            island.addQuadCurve(to: CGPoint(x: 180 * k, y: 247 * k + (h - 260 * k) / 2), control: CGPoint(x: 235 * k, y: 250 * k + (h - 260 * k) / 2))
            island.addQuadCurve(to: CGPoint(x: 95 * k, y: 236 * k + (h - 260 * k) / 2), control: CGPoint(x: 125 * k, y: 250 * k + (h - 260 * k) / 2))
            island.addQuadCurve(to: CGPoint(x: 60 * k, y: 210 * k + (h - 260 * k) / 2), control: CGPoint(x: 55 * k, y: 232 * k + (h - 260 * k) / 2))
            island.closeSubpath()
            ctx.fill(island, with: linear(0x9FF5C0, 0x35D29A, 0x119783))
            // lawn highlight
            ctx.fill(Path(ellipseIn: R(82, 201, 196, 24)), with: col(0xA4F7B8, 0.55))

            // outer wing towers
            let towers: [(CGFloat, CGFloat, CGFloat, UInt32, UInt32, UInt32)] = [
                (84, 42, 114, 0x6F5EF5, 0xFFF4D8, 0xFFD6C7),
                (234, 42, 110, 0xEC64B0, 0xFFF4D8, 0xFFCDE0)
            ]
            for (x, w, top, roof, bodyA, bodyB) in towers {
                let body = R(x, top, w, 208 - top)
                ctx.fill(Path(roundedRect: body, cornerRadius: 8 * k), with: .linearGradient(Gradient(colors: [Color(hex: bodyA), Color(hex: bodyB)]), startPoint: CGPoint(x: body.minX, y: body.minY), endPoint: CGPoint(x: body.maxX, y: body.midY)))
                // shading
                ctx.fill(Path(roundedRect: R(x + w * 0.62, top, w * 0.38, 208 - top), cornerRadius: 6 * k), with: col(0x5D41B4, 0.12))
                // windows
                for wy in [top + 26, top + 52] {
                    let win = R(x + w * 0.34, wy, w * 0.30, 14)
                    ctx.fill(Path(roundedRect: win, cornerRadius: 5 * k), with: linear(0xFFF6C2, 0xFFDD66, 0xFFB62E))
                    ctx.fill(Path(R(x + w * 0.49, wy, 1.2, 14)), with: col(0xAF7925, 0.55))
                }
                // conical roof
                var roofPath = Path()
                roofPath.move(to: CGPoint(x: (x - 7) * k, y: top * k + (h - 260 * k) / 2))
                let tip = CGPoint(x: (x + w / 2) * k, y: (top - 46) * k + (h - 260 * k) / 2)
                roofPath.addQuadCurve(to: tip, control: CGPoint(x: (x + w * 0.30) * k, y: (top - 16) * k + (h - 260 * k) / 2))
                roofPath.addQuadCurve(to: CGPoint(x: (x + w + 7) * k, y: top * k + (h - 260 * k) / 2), control: CGPoint(x: (x + w * 0.72) * k, y: (top - 20) * k + (h - 260 * k) / 2))
                roofPath.closeSubpath()
                ctx.fill(roofPath, with: .linearGradient(Gradient(colors: [Color(hex: roof), Color(hex: roof).opacity(0.72)]), startPoint: CGPoint(x: tip.x, y: tip.y), endPoint: CGPoint(x: tip.x, y: (top + 6) * k + (h - 260 * k) / 2)))
                // roof shine
                var shine = Path()
                shine.move(to: tip)
                shine.addQuadCurve(to: CGPoint(x: (x + w * 0.3) * k, y: top * k + (h - 260 * k) / 2), control: CGPoint(x: (x + w * 0.24) * k, y: (top - 12) * k + (h - 260 * k) / 2))
                ctx.stroke(shine, with: col(0xFFFFFF, 0.35), style: StrokeStyle(lineWidth: 3 * k, lineCap: .round))
                // golden finial
                ctx.fill(Path(ellipseIn: R(x + w / 2 - 4, top - 53, 8, 8)), with: linear(0xFFF2A8, 0xFFC43C, 0xE68B0B))
                // flag
                var flag = Path()
                flag.move(to: CGPoint(x: (x + w / 2 + 2) * k, y: (top - 51) * k + (h - 260 * k) / 2))
                flag.addLine(to: CGPoint(x: (x + w / 2 + 24) * k, y: (top - 43) * k + (h - 260 * k) / 2))
                flag.addLine(to: CGPoint(x: (x + w / 2 + 2) * k, y: (top - 34) * k + (h - 260 * k) / 2))
                flag.closeSubpath()
                ctx.fill(flag, with: linear(0xFFE77A, 0xFFB62E, 0xF59315))
            }

            // central wing hall
            let hall = R(116, 132, 128, 76)
            ctx.fill(Path(roundedRect: hall, cornerRadius: 10 * k), with: .linearGradient(Gradient(colors: [Color(hex: 0xFFF9E6), Color(hex: 0xFFE7C9), Color(hex: 0xFFC8C4)]), startPoint: CGPoint(x: hall.minX, y: hall.minY), endPoint: CGPoint(x: hall.maxX, y: hall.maxY)))
            // cornice
            ctx.fill(Path(roundedRect: R(113, 132, 134, 12), cornerRadius: 5 * k), with: linear(0xFFF2A8, 0xFFC43C, 0xE79516))
            // hall arches
            let archXs: [CGFloat] = [126, 150, 190, 214]
            for ax in archXs {
                let win = R(ax, 154, 16, 34)
                ctx.fill(Path(roundedRect: win, cornerRadius: 8 * k), with: .linearGradient(Gradient(colors: [Color(hex: 0xFFE889), Color(hex: 0xFFB52E)]), startPoint: CGPoint(x: win.midX, y: win.minY), endPoint: CGPoint(x: win.midX, y: win.maxY)))
                ctx.stroke(Path(roundedRect: win, cornerRadius: 8 * k), with: col(0xFFFFFF, 0.7), lineWidth: 1.4 * k)
            }
            // central keep
            let keep = R(150, 80, 60, 128)
            ctx.fill(Path(roundedRect: keep, cornerRadius: 9 * k), with: .linearGradient(Gradient(colors: [Color(hex: 0xFFFFFF), Color(hex: 0xFFEBCF), Color(hex: 0xFFB9D2)]), startPoint: CGPoint(x: keep.minX, y: keep.minY), endPoint: CGPoint(x: keep.maxX, y: keep.maxY)))
            // keep side shading
            ctx.fill(Path(roundedRect: R(188, 82, 21, 124), cornerRadius: 8 * k), with: col(0x6A42C8, 0.10))
            // vertical gold trims
            ctx.fill(Path(roundedRect: R(150, 80, 4, 128), cornerRadius: 2 * k), with: col(0xFFE083, 0.95))
            ctx.fill(Path(roundedRect: R(206, 80, 4, 128), cornerRadius: 2 * k), with: col(0xFFE083, 0.95))
            // central roof
            var keepRoof = Path()
            keepRoof.move(to: CGPoint(x: 138 * k, y: 88 * k + (h - 260 * k) / 2))
            keepRoof.addQuadCurve(to: CGPoint(x: 180 * k, y: 28 * k + (h - 260 * k) / 2), control: CGPoint(x: 152 * k, y: 48 * k + (h - 260 * k) / 2))
            keepRoof.addQuadCurve(to: CGPoint(x: 222 * k, y: 88 * k + (h - 260 * k) / 2), control: CGPoint(x: 208 * k, y: 48 * k + (h - 260 * k) / 2))
            keepRoof.closeSubpath()
            ctx.fill(keepRoof, with: .linearGradient(Gradient(colors: [Color(hex: 0x57E4EF), Color(hex: 0x2AAEEA), Color(hex: 0x2868D8)]), startPoint: CGPoint(x: 180 * k, y: 28 * k + (h - 260 * k) / 2), endPoint: CGPoint(x: 180 * k, y: 90 * k + (h - 260 * k) / 2)))
            var roofHighlight = Path()
            roofHighlight.move(to: CGPoint(x: 180 * k, y: 30 * k + (h - 260 * k) / 2))
            roofHighlight.addQuadCurve(to: CGPoint(x: 158 * k, y: 82 * k + (h - 260 * k) / 2), control: CGPoint(x: 160 * k, y: 46 * k + (h - 260 * k) / 2))
            ctx.stroke(roofHighlight, with: col(0xFFFFFF, 0.4), style: StrokeStyle(lineWidth: 4 * k, lineCap: .round))
            // clock face on the keep
            let clockC = CGPoint(x: 180 * k, y: 98 * k + (h - 260 * k) / 2)
            let cr = 21 * k
            ctx.fill(Path(ellipseIn: CGRect(x: clockC.x - cr - 3 * k, y: clockC.y - cr - 3 * k, width: (cr + 3 * k) * 2, height: (cr + 3 * k) * 2)), with: linear(0xFFF2A8, 0xFFC43C, 0xE79516))
            ctx.fill(Path(ellipseIn: CGRect(x: clockC.x - cr, y: clockC.y - cr, width: cr * 2, height: cr * 2)), with: col(0x252A67))
            ctx.stroke(Path(ellipseIn: CGRect(x: clockC.x - cr, y: clockC.y - cr, width: cr * 2, height: cr * 2)), with: col(0xFFFFFF, 0.35), lineWidth: 1.3 * k)
            for i in 0..<12 {
                let a = CGFloat(i) * .pi / 6
                let p1 = CGPoint(x: clockC.x + cos(a) * cr * 0.78, y: clockC.y + sin(a) * cr * 0.78)
                let p2 = CGPoint(x: clockC.x + cos(a) * cr * 0.9, y: clockC.y + sin(a) * cr * 0.9)
                var tick = Path(); tick.move(to: p1); tick.addLine(to: p2)
                ctx.stroke(tick, with: col(0xFFE68A, 0.9), style: StrokeStyle(lineWidth: (i % 3 == 0 ? 1.8 : 1.0) * k, lineCap: .round))
            }
            var hand1 = Path(); hand1.move(to: clockC); hand1.addLine(to: CGPoint(x: clockC.x, y: clockC.y - cr * 0.62))
            var hand2 = Path(); hand2.move(to: clockC); hand2.addLine(to: CGPoint(x: clockC.x + cr * 0.48, y: clockC.y + cr * 0.25))
            ctx.stroke(hand1, with: col(0xFFFFFF), style: StrokeStyle(lineWidth: 2.6 * k, lineCap: .round))
            ctx.stroke(hand2, with: col(0xFFD65A), style: StrokeStyle(lineWidth: 2.6 * k, lineCap: .round))
            ctx.fill(Path(ellipseIn: CGRect(x: clockC.x - 3 * k, y: clockC.y - 3 * k, width: 6 * k, height: 6 * k)), with: col(0xFFFFFF))
            // top finial & flag
            ctx.fill(Path(ellipseIn: R(175, 18, 10, 10)), with: linear(0xFFF2A8, 0xFFC43C, 0xE68B0B))
            var topFlag = Path()
            topFlag.move(to: CGPoint(x: 183 * k, y: 21 * k + (h - 260 * k) / 2))
            topFlag.addLine(to: CGPoint(x: 214 * k, y: 32 * k + (h - 260 * k) / 2))
            topFlag.addLine(to: CGPoint(x: 183 * k, y: 44 * k + (h - 260 * k) / 2))
            topFlag.closeSubpath()
            ctx.fill(topFlag, with: linear(0xFFB3DE, 0xFF53A6, 0xE2348D))
            // door
            let door = R(168, 168, 24, 40)
            ctx.fill(Path(roundedRect: door, cornerRadius: 12 * k), with: .linearGradient(Gradient(colors: [Color(hex: 0x4C45C4), Color(hex: 0x262269)]), startPoint: CGPoint(x: door.midX, y: door.minY), endPoint: CGPoint(x: door.midX, y: door.maxY)))
            ctx.stroke(Path(roundedRect: door, cornerRadius: 12 * k), with: col(0xFFE083), lineWidth: 2.4 * k)
            ctx.fill(Path(ellipseIn: R(178, 190, 4, 4)), with: col(0xFFE083))
            // stair
            let stepWidths: [CGFloat] = [38, 50, 62]
            for (i, w) in stepWidths.enumerated() {
                let step = R(180 - w / 2, 208 + CGFloat(i) * 3.5, w, 5)
                ctx.fill(Path(roundedRect: step, cornerRadius: 2.5 * k), with: linear(0xFFF7DE, 0xFFDDAA, 0xF8B78C))
            }
            // garden bushes
            let bushes: [(CGFloat, CGFloat, CGFloat, UInt32)] = [
                (128, 207, 14, 0x4EDFA0), (148, 211, 11, 0x2ABF8E),
                (214, 208, 13, 0x4EDFA0), (232, 212, 10, 0x2ABF8E)
            ]
            for (x, y, r, c) in bushes {
                ctx.fill(Path(ellipseIn: R(x - r, y - r, r * 2, r * 2)), with: col(c))
                ctx.fill(Path(ellipseIn: R(x - r * 0.6, y - r * 0.65, r * 0.9, r * 0.55)), with: col(0xFFFFFF, 0.22))
            }
            // sparkle crosses
            let crosses: [(CGFloat, CGFloat, CGFloat)] = [(112, 64, 6), (258, 76, 5), (83, 150, 4), (280, 172, 4.5), (180, 8, 4)]
            for (x, y, r) in crosses {
                var sp = Path()
                let c = CGPoint(x: x * k, y: y * k + (h - 260 * k) / 2)
                let rr = r * k
                sp.move(to: CGPoint(x: c.x, y: c.y - rr * 1.6))
                sp.addQuadCurve(to: CGPoint(x: c.x + rr * 1.3, y: c.y), control: c)
                sp.addQuadCurve(to: CGPoint(x: c.x, y: c.y + rr * 1.6), control: c)
                sp.addQuadCurve(to: CGPoint(x: c.x - rr * 1.3, y: c.y), control: c)
                sp.addQuadCurve(to: CGPoint(x: c.x, y: c.y - rr * 1.6), control: c)
                ctx.fill(sp, with: col(0xFFFFFF, 0.9))
            }
        }
        .aspectRatio(360.0 / 260.0, contentMode: .fit)
    }
}

// MARK: - Special piece guide (shared copy for Help / Pause / Overlays)

struct SpecialGuideItem: Identifiable {
    let id: String
    let name: String
    let icon: String
    let color: Color
    let rule: String
    let effect: String
}

struct SpecialCombo: Identifiable {
    let id: String
    let name: String
    let recipe: String
    let effect: String
}

enum SpecialGuide {
    static let items: [SpecialGuideItem] = [
        SpecialGuideItem(id: "rocket", name: "火箭", icon: "arrow.right.circle.fill", color: Color(hex: 0xE8457A),
                         rule: "四连", effect: "横向火箭清除整行、竖向火箭清除整列，箭头朝向就是发射方向。"),
        SpecialGuideItem(id: "tnt", name: "TNT", icon: "flame.fill", color: Color(hex: 0xE08A12),
                         rule: "L / T 交叉", effect: "在自身位置引爆，清除周围 5×5 范围；被其他特效波及也会连锁引爆。"),
        SpecialGuideItem(id: "propeller", name: "螺旋桨", icon: "wind", color: Color(hex: 0x1C9FE0),
                         rule: "2×2 方块", effect: "飞向一个目标并清除目标周围 3×3，优先选择时间锁附近的目标。"),
        SpecialGuideItem(id: "light", name: "光球", icon: "sun.max.fill", color: Color(hex: 0x8A5CF0),
                         rule: "五连", effect: "引爆时清除盘面上数量最多的普通颜色；与普通宝石交换则清除该颜色。")
    ]

    static let combos: [SpecialCombo] = [
        SpecialCombo(id: "c1", name: "十字爆破", recipe: "火箭 + 火箭", effect: "同时清除整行与整列，形成贯穿棋盘的大十字。"),
        SpecialCombo(id: "c2", name: "轨道轰炸", recipe: "火箭 + TNT", effect: "整行 / 整列光束与 5×5 范围爆破叠加。"),
        SpecialCombo(id: "c3", name: "双重震爆", recipe: "TNT + TNT", effect: "连续触发两轮 5×5 大范围爆破。"),
        SpecialCombo(id: "c4", name: "双旋风暴", recipe: "螺旋桨 + 螺旋桨", effect: "两枚旋翼各飞向一个目标，分别清除一次 3×3。"),
        SpecialCombo(id: "c5", name: "搭载火箭 · 十字风暴", recipe: "螺旋桨 + 火箭", effect: "螺旋桨携带火箭飞向目标，在目标位置引爆十字光束。"),
        SpecialCombo(id: "c6", name: "搭载 TNT · 轰炸风暴", recipe: "螺旋桨 + TNT", effect: "螺旋桨携带 TNT 飞向目标，在目标位置引爆 5×5。"),
        SpecialCombo(id: "c7", name: "光能共鸣", recipe: "光球 + 火箭 / TNT / 螺旋桨", effect: "把盘面上数量最多的同色普通宝石变成对应特殊棋子，再一起连锁引爆。"),
        SpecialCombo(id: "c8", name: "时空奇点", recipe: "光球 + 光球", effect: "清除全盘所有未锁宝石；时间锁仍按直击 / 邻接规则受损。"),
        SpecialCombo(id: "c9", name: "光能汲取", recipe: "光球 + 普通宝石", effect: "清除盘面上所有与该普通宝石同色的普通宝石。")
    ]

    static let spawnTip = "四连 → 火箭 · 2×2 → 螺旋桨 · L/T 交叉 → TNT · 五连 → 光球"
    static let useTip = "生成时补充 1 枚时砂（上限 9）；再点一次特殊棋子可引爆；把两枚相邻特殊棋子互换即可触发组合技。"
}

// MARK: - Special piece badge

struct SpecialBadge: View {
    let item: SpecialGuideItem
    var size: CGFloat = 38
    var body: some View {
        ZStack {
            RoundedRectangle(cornerRadius: size * 0.3, style: .continuous)
                .fill(LinearGradient(colors: [item.color.opacity(0.95), item.color.opacity(0.62)], startPoint: .topLeading, endPoint: .bottomTrailing))
                .overlay(RoundedRectangle(cornerRadius: size * 0.3, style: .continuous).stroke(LinearGradient(colors: [.white.opacity(0.9), item.color.opacity(0.35)], startPoint: .top, endPoint: .bottom), lineWidth: 1.4))
                .overlay(
                    RoundedRectangle(cornerRadius: size * 0.3, style: .continuous)
                        .fill(LinearGradient(colors: [.white.opacity(0.34), .clear], startPoint: .top, endPoint: .center))
                        .padding(1.5)
                )
                .shadow(color: item.color.opacity(0.4), radius: 4, y: 2)
            Image(systemName: item.icon)
                .font(.system(size: size * 0.46, weight: .black))
                .foregroundStyle(.white)
                .shadow(color: .black.opacity(0.25), radius: 0, y: 1)
        }
        .frame(width: size, height: size)
    }
}

// MARK: - Special piece & combo panel (used from the in-game pause overlay)

struct SpecialGuidePanel: View {
    let onClose: () -> Void

    var body: some View {
        ZStack {
            Color(hex: 0x0E0C3A).opacity(0.78).ignoresSafeArea()
            VStack(spacing: 8) {
                HStack(spacing: 8) {
                    ZStack {
                        Circle().fill(LinearGradient(colors: [Color(hex: 0xFFE982), Color(hex: 0xFFB62E)], startPoint: .topLeading, endPoint: .bottomTrailing))
                        Image(systemName: "sparkles")
                            .font(.system(size: 14, weight: .black))
                            .foregroundStyle(Color(hex: 0x6B3400))
                    }
                    .frame(width: 34, height: 34)
                    VStack(alignment: .leading, spacing: 0) {
                        Text("特殊棋子 & 连招")
                            .font(.game(20, .black))
                            .foregroundStyle(.white)
                        Text(SpecialGuide.useTip)
                            .font(.game(9.7, .heavy))
                            .foregroundStyle(.white.opacity(0.82))
                            .lineLimit(2)
                            .multilineTextAlignment(.leading)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                    Spacer(minLength: 4)
                    RoundIconButton(icon: "xmark", size: 36, bg: [Color(hex: 0xFFD7A2), Color(hex: 0xFFB16B)], depth: Color(hex: 0xB76118), tint: Color(hex: 0x6B2A00)) { onClose() }
                }
                .padding(.horizontal, 16)
                .padding(.top, 14)

                ScrollView(showsIndicators: false) {
                    VStack(spacing: 8) {
                        VStack(spacing: 7) {
                            ForEach(SpecialGuide.items) { item in
                                HStack(alignment: .top, spacing: 9) {
                                    SpecialBadge(item: item, size: 36)
                                    VStack(alignment: .leading, spacing: 2) {
                                        HStack(spacing: 5) {
                                            Text(item.name)
                                                .font(.game(14.5, .black))
                                                .foregroundStyle(Color.ink)
                                            Text(item.rule)
                                                .font(.game(9.3, .black))
                                                .foregroundStyle(item.color)
                                                .padding(.horizontal, 6)
                                                .padding(.vertical, 2)
                                                .background(Capsule().fill(item.color.opacity(0.12)))
                                        }
                                        Text(item.effect)
                                            .font(.game(10.8, .semibold))
                                            .foregroundStyle(Color(hex: 0x4D4577))
                                            .lineSpacing(1.8)
                                            .fixedSize(horizontal: false, vertical: true)
                                    }
                                    Spacer(minLength: 0)
                                }
                                .padding(.horizontal, 10)
                                .padding(.vertical, 8)
                                .background(
                                    RoundedRectangle(cornerRadius: 17, style: .continuous)
                                        .fill(LinearGradient(colors: [.white, Color(hex: 0xFFF8EE)], startPoint: .top, endPoint: .bottom))
                                        .overlay(RoundedRectangle(cornerRadius: 17, style: .continuous).stroke(item.color.opacity(0.2), lineWidth: 1))
                                )
                            }
                        }
                        VStack(alignment: .leading, spacing: 6) {
                            HStack(spacing: 5) {
                                Image(systemName: "link")
                                    .font(.system(size: 11, weight: .black))
                                    .foregroundStyle(Color(hex: 0xD2740A))
                                Text("两两组合 · 相邻互换触发（消耗 1 步）")
                                    .font(.game(12.5, .black))
                                    .foregroundStyle(Color.ink)
                            }
                            ForEach(SpecialGuide.combos) { combo in
                                HStack(alignment: .top, spacing: 7) {
                                    Text(combo.name)
                                        .font(.game(11, .black))
                                        .foregroundStyle(Color(hex: 0x5B35C9))
                                        .frame(width: 104, alignment: .leading)
                                        .fixedSize(horizontal: false, vertical: true)
                                    VStack(alignment: .leading, spacing: 1) {
                                        Text(combo.recipe)
                                            .font(.game(9.5, .black))
                                            .foregroundStyle(Color(hex: 0xC1680A))
                                        Text(combo.effect)
                                            .font(.game(10.2, .semibold))
                                            .foregroundStyle(Color(hex: 0x4D4577))
                                            .lineSpacing(1.6)
                                            .fixedSize(horizontal: false, vertical: true)
                                    }
                                    Spacer(minLength: 0)
                                }
                                .padding(.horizontal, 9)
                                .padding(.vertical, 6)
                                .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(Color(hex: 0xF7F2FF)))
                            }
                        }
                        .padding(11)
                        .background(
                            RoundedRectangle(cornerRadius: 20, style: .continuous)
                                .fill(LinearGradient(colors: [.white, Color(hex: 0xFFF8EE)], startPoint: .top, endPoint: .bottom))
                                .overlay(RoundedRectangle(cornerRadius: 20, style: .continuous).stroke(Color(hex: 0xFFE5B5), lineWidth: 1.2))
                        )
                    }
                    .padding(.horizontal, 14)
                    .padding(.bottom, 6)
                }
                GoldButton(title: "知道了", icon: "checkmark.circle.fill", height: 46, fontSize: 17) { onClose() }
                    .padding(.horizontal, 26)
                    .padding(.bottom, 10)
            }
            .frame(maxWidth: 390)
            .frame(maxHeight: 640)
            .background(
                RoundedRectangle(cornerRadius: 30, style: .continuous)
                    .fill(LinearGradient(colors: [Color(hex: 0xFFFDF7), Color(hex: 0xFFF1DA)], startPoint: .top, endPoint: .bottom))
                    .overlay(RoundedRectangle(cornerRadius: 30, style: .continuous).stroke(LinearGradient(colors: [.white, Color(hex: 0xFFD76A)], startPoint: .top, endPoint: .bottom), lineWidth: 2.2))
                    .shadow(color: .black.opacity(0.4), radius: 22, y: 12)
            )
            .padding(.horizontal, 14)
        }
    }
}
