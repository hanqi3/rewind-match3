import SwiftUI
import UIKit
import AVFoundation

extension Color {
    init(hex: UInt32, alpha: Double = 1) {
        self.init(
            .sRGB,
            red: Double((hex >> 16) & 0xFF) / 255,
            green: Double((hex >> 8) & 0xFF) / 255,
            blue: Double(hex & 0xFF) / 255,
            opacity: alpha
        )
    }

    static let skyTop = Color(hex: 0x168FEA)
    static let skyMid = Color(hex: 0x52CBFF)
    static let skyLow = Color(hex: 0xC4F4FF)
    static let ink = Color(hex: 0x2A2454)
    static let inkSoft = Color(hex: 0x6B6690)
    static let cream = Color(hex: 0xFFF9EC)
    static let creamDeep = Color(hex: 0xFFE9C4)
    static let goldLight = Color(hex: 0xFFF09A)
    static let gold = Color(hex: 0xFFC83D)
    static let goldDeep = Color(hex: 0xE78A12)
    static let amberShadow = Color(hex: 0x9C4A06)
    static let royal = Color(hex: 0x2548B8)
    static let royalDeep = Color(hex: 0x141B58)
    static let violet = Color(hex: 0x7557FF)
    static let mint = Color(hex: 0x2FE0B0)
    static let emerald = Color(hex: 0x0FAE6A)
    static let rose = Color(hex: 0xFF4F9A)
    static let danger = Color(hex: 0xFF5267)
}

extension Font {
    static func game(_ size: CGFloat, _ weight: Font.Weight = .bold) -> Font {
        .system(size: size, weight: weight, design: .rounded)
    }
}

extension View {
    func cardShadow(_ opacity: Double = 0.18) -> some View {
        shadow(color: Color(hex: 0x12184A).opacity(opacity), radius: 14, x: 0, y: 8)
    }
}

struct StarShape: Shape {
    var points: Int = 5
    func path(in rect: CGRect) -> Path {
        let c = CGPoint(x: rect.midX, y: rect.midY)
        let outer = min(rect.width, rect.height) / 2
        let inner = outer * 0.46
        var p = Path()
        for i in 0..<(points * 2) {
            let angle = -CGFloat.pi / 2 + CGFloat(i) * .pi / CGFloat(points)
            let r = i % 2 == 0 ? outer : inner
            let pt = CGPoint(x: c.x + cos(angle) * r, y: c.y + sin(angle) * r)
            if i == 0 { p.move(to: pt) } else { p.addLine(to: pt) }
        }
        p.closeSubpath()
        return p
    }
}

struct SparkleShape: Shape {
    func path(in rect: CGRect) -> Path {
        let c = CGPoint(x: rect.midX, y: rect.midY)
        let rx = rect.width / 2
        let ry = rect.height / 2
        let k: CGFloat = 0.18
        var p = Path()
        p.move(to: CGPoint(x: c.x, y: c.y - ry))
        p.addQuadCurve(to: CGPoint(x: c.x + rx, y: c.y), control: CGPoint(x: c.x + rx * k, y: c.y - ry * k))
        p.addQuadCurve(to: CGPoint(x: c.x, y: c.y + ry), control: CGPoint(x: c.x + rx * k, y: c.y + ry * k))
        p.addQuadCurve(to: CGPoint(x: c.x - rx, y: c.y), control: CGPoint(x: c.x - rx * k, y: c.y + ry * k))
        p.addQuadCurve(to: CGPoint(x: c.x, y: c.y - ry), control: CGPoint(x: c.x - rx * k, y: c.y - ry * k))
        p.closeSubpath()
        return p
    }
}

struct WaveShape: Shape {
    var amplitude: CGFloat = 20
    var phase: CGFloat = 0
    func path(in rect: CGRect) -> Path {
        var p = Path()
        p.move(to: CGPoint(x: rect.minX, y: rect.maxY))
        p.addLine(to: CGPoint(x: rect.minX, y: rect.midY + amplitude * sin(phase)))
        let steps = 40
        for i in 1...steps {
            let x = rect.minX + rect.width * CGFloat(i) / CGFloat(steps)
            let y = rect.midY + amplitude * sin(phase + CGFloat(i) / CGFloat(steps) * .pi * 2)
            p.addLine(to: CGPoint(x: x, y: y))
        }
        p.addLine(to: CGPoint(x: rect.maxX, y: rect.maxY))
        p.closeSubpath()
        return p
    }
}

// MARK: - Buttons

struct CandyButtonStyle: ButtonStyle {
    var colors: [Color] = [.goldLight, .gold, .goldDeep]
    var depth: Color = .amberShadow
    func makeBody(configuration: Configuration) -> some View {
        CandyButtonBody(configuration: configuration, colors: colors, depth: depth)
    }
}

private struct CandyButtonBody: View {
    let configuration: ButtonStyleConfiguration
    let colors: [Color]
    let depth: Color
    var body: some View {
        let pressed = configuration.isPressed
        ZStack {
            RoundedRectangle(cornerRadius: 22, style: .continuous)
                .fill(depth)
                .offset(y: pressed ? 2 : 5)
            RoundedRectangle(cornerRadius: 22, style: .continuous)
                .fill(LinearGradient(colors: colors, startPoint: .top, endPoint: .bottom))
                .overlay(
                    RoundedRectangle(cornerRadius: 22, style: .continuous)
                        .stroke(LinearGradient(colors: [.white.opacity(0.85), .white.opacity(0.12)], startPoint: .top, endPoint: .bottom), lineWidth: 1.6)
                        .padding(1.2)
                )
                .overlay(
                    Capsule()
                        .fill(LinearGradient(colors: [.white.opacity(0.55), .white.opacity(0)], startPoint: .top, endPoint: .bottom))
                        .frame(height: 16)
                        .padding(.horizontal, 18)
                        .padding(.top, 5),
                    alignment: .top
                )
                .offset(y: pressed ? 2 : 0)
            configuration.label
                .offset(y: pressed ? 2 : 0)
        }}
}

struct GoldButton: View {
    let title: String
    var icon: String? = nil
    var colors: [Color] = [.goldLight, .gold, .goldDeep]
    var depth: Color = .amberShadow
    var height: CGFloat = 58
    var fontSize: CGFloat = 21
    let action: () -> Void

    var body: some View {
        Button(action: {
            Haptics.tap()
            action()
        }) {
            HStack(spacing: 9) {
                if let icon {
                    Image(systemName: icon)
                        .font(.system(size: fontSize * 0.88, weight: .black))
                        .shadow(color: depth.opacity(0.7), radius: 0, x: 0, y: 1.5)
                }
                Text(title)
                    .font(.game(fontSize, .black))
                    .shadow(color: depth.opacity(0.85), radius: 0, x: 0, y: 2)
            }
            .foregroundStyle(.white)
            .frame(maxWidth: .infinity)
            .frame(height: height)
        }
        .buttonStyle(CandyButtonStyle(colors: colors, depth: depth))
    }
}

struct RoundIconButton: View {
    let icon: String
    var size: CGFloat = 44
    var bg: [Color] = [Color(hex: 0x7D8DFF), Color(hex: 0x4255D8)]
    var depth: Color = Color(hex: 0x27318B)
    var tint: Color = .white
    let action: () -> Void

    var body: some View {
        Button(action: {
            Haptics.tap()
            action()
        }) {
            ZStack {
                Circle().fill(depth).offset(y: 3)
                Circle()
                    .fill(LinearGradient(colors: bg, startPoint: .top, endPoint: .bottom))
                    .overlay(Circle().stroke(.white.opacity(0.5), lineWidth: 1.2).padding(1))
                Image(systemName: icon)
                    .font(.system(size: size * 0.42, weight: .black))
                    .foregroundStyle(tint)
                    .shadow(color: depth.opacity(0.75), radius: 0, x: 0, y: 1.3)
            }
            .frame(width: size, height: size)
        }
        .buttonStyle(.plain)
    }
}

struct PressableButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed ? 0.95 : 1)
            .animation(.spring(response: 0.22, dampingFraction: 0.72), value: configuration.isPressed)
    }
}

// MARK: - Panels and backdrop

struct TimeBackdrop: View {
    var bright: Bool = true
    @State private var drift = false
    var body: some View {
        GeometryReader { g in
            ZStack {
                LinearGradient(
                    colors: bright
                        ? [Color(hex: 0x1488E6), Color(hex: 0x4BC8FF), Color(hex: 0xA9EEFF), Color(hex: 0xFBE6FF)]
                        : [Color(hex: 0x161754), Color(hex: 0x35308C), Color(hex: 0x7C4DD8), Color(hex: 0xFFB2D5)],
                    startPoint: .top, endPoint: .bottom
                )
                // sun glow
                Circle()
                    .fill(RadialGradient(colors: [Color(hex: 0xFFF7B0).opacity(0.85), .clear], center: .center, startRadius: 4, endRadius: g.size.width * 0.46))
                    .frame(width: g.size.width * 0.9, height: g.size.width * 0.9)
                    .position(x: g.size.width * 0.8, y: g.size.height * 0.12)
                // drifting clouds
                CloudGroup()
                    .offset(x: drift ? -18 : 18, y: drift ? -6 : 6)
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
                    .padding(.top, g.size.height * 0.08)
                // bottom hills
                ZStack {
                    WaveShape(amplitude: 26, phase: 0.4)
                        .fill(LinearGradient(colors: [Color(hex: 0x7DE7B8), Color(hex: 0x27B58E)], startPoint: .top, endPoint: .bottom))
                        .frame(height: g.size.height * 0.36)
                        .offset(y: g.size.height * 0.80)
                    WaveShape(amplitude: 20, phase: 2.0)
                        .fill(LinearGradient(colors: [Color(hex: 0x4EDDA8), Color(hex: 0x118F78)], startPoint: .top, endPoint: .bottom))
                        .frame(height: g.size.height * 0.30)
                        .offset(y: g.size.height * 0.88)
                }
                // tiny sparkles
                ForEach(0..<7, id: \.self) { i in
                    SparkleShape()
                        .fill(Color.white.opacity(0.72))
                        .frame(width: CGFloat(8 + (i % 3) * 5), height: CGFloat(8 + (i % 3) * 5))
                        .position(x: g.size.width * CGFloat([0.12, 0.86, 0.24, 0.7, 0.9, 0.08, 0.55][i]),
                                  y: g.size.height * CGFloat([0.12, 0.2, 0.33, 0.09, 0.36, 0.46, 0.04][i]))
                        .opacity(drift ? 0.35 : 1)
                        .animation(.easeInOut(duration: 1.6 + Double(i) * 0.3).repeatForever(autoreverses: true), value: drift)
                }
            }
            .frame(width: g.size.width, height: g.size.height)
            .clipped()
        }
        .ignoresSafeArea()
        .onAppear { drift = true }
    }
}

struct CloudGroup: View {
    var body: some View {
        Canvas { ctx, size in
            let clouds: [(CGFloat, CGFloat, CGFloat)] = [(0.14, 0.08, 0.9), (0.72, 0.16, 1.15), (0.45, 0.03, 0.55), (0.9, 0.5, 0.75), (0.04, 0.58, 0.6)]
            for (fx, fy, s) in clouds {
                let x = size.width * fx
                let y = size.height * fy
                let w = 105 * s
                let h = 34 * s
                let base = CGRect(x: x - w / 2, y: y - h / 2, width: w, height: h)
                ctx.fill(Path(roundedRect: base, cornerRadius: h / 2), with: .color(.white.opacity(0.72)))
                ctx.fill(Path(ellipseIn: CGRect(x: x - w * 0.22, y: y - h * 0.95, width: w * 0.44, height: h * 1.45)), with: .color(.white.opacity(0.72)))
                ctx.fill(Path(ellipseIn: CGRect(x: x - w * 0.02, y: y - h * 0.7, width: w * 0.32, height: h * 1.1)), with: .color(.white.opacity(0.66)))
            }
        }
    }
}

struct FrostedCard<Content: View>: View {
    var padding: CGFloat = 16
    var radius: CGFloat = 26
    @ViewBuilder var content: () -> Content
    var body: some View {
        content()
            .padding(padding)
            .background(
                RoundedRectangle(cornerRadius: radius, style: .continuous)
                    .fill(.white.opacity(0.94))
                    .overlay(RoundedRectangle(cornerRadius: radius, style: .continuous).stroke(.white.opacity(0.9), lineWidth: 1.4))
                    .shadow(color: Color(hex: 0x0E2B78).opacity(0.22), radius: 18, x: 0, y: 10)
            )
    }
}

struct StatPill: View {
    let icon: String
    let value: String
    var tint: Color = .gold
    var bg: [Color] = [Color(hex: 0x4938B8), Color(hex: 0x28206F)]
    var body: some View {
        HStack(spacing: 6) {
            Image(systemName: icon)
                .font(.system(size: 15, weight: .black))
                .foregroundStyle(tint)
                .shadow(color: .black.opacity(0.25), radius: 1, y: 1)
            Text(value)
                .font(.game(15, .heavy))
                .foregroundStyle(.white)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
        }
        .padding(.horizontal, 11)
        .frame(height: 34)
        .background(
            Capsule()
                .fill(LinearGradient(colors: bg, startPoint: .top, endPoint: .bottom))
                .overlay(Capsule().stroke(.white.opacity(0.35), lineWidth: 1))
                .shadow(color: .black.opacity(0.22), radius: 2, y: 2)
        )
    }
}

struct CoinBadge: View {
    var amount: Int
    var body: some View {
        HStack(spacing: 5) {
            ZStack {
                Circle().fill(LinearGradient(colors: [.goldLight, .gold, .goldDeep], startPoint: .topLeading, endPoint: .bottomTrailing))
                Circle().stroke(Color(hex: 0xB96A08), lineWidth: 2)
                Image(systemName: "star.fill")
                    .font(.system(size: 9, weight: .black))
                    .foregroundStyle(Color(hex: 0xB86208))
            }
            .frame(width: 22, height: 22)
            Text("\(amount)")
                .font(.game(15, .heavy))
                .foregroundStyle(.white)
        }
        .padding(.leading, 5)
        .padding(.trailing, 12)
        .frame(height: 34)
        .background(
            Capsule()
                .fill(LinearGradient(colors: [Color(hex: 0x4334AC), Color(hex: 0x241C66)], startPoint: .top, endPoint: .bottom))
                .overlay(Capsule().stroke(.white.opacity(0.32), lineWidth: 1))
                .shadow(color: .black.opacity(0.25), radius: 2, y: 2)
        )
    }
}

// MARK: - Haptics & sound

enum Haptics {
    static var enabled: Bool = true
    static func tap() {
        guard enabled else { return }
        UIImpactFeedbackGenerator(style: .light).impactOccurred()
    }
    static func match() {
        guard enabled else { return }
        UIImpactFeedbackGenerator(style: .medium).impactOccurred()
    }
    static func success() {
        guard enabled else { return }
        UINotificationFeedbackGenerator().notificationOccurred(.success)
    }
    static func error() {
        guard enabled else { return }
        UINotificationFeedbackGenerator().notificationOccurred(.error)
    }
    static func heavy() {
        guard enabled else { return }
        UIImpactFeedbackGenerator(style: .heavy).impactOccurred()
    }
}

final class SoundBox {
    static let shared = SoundBox()
    private var players: [String: AVAudioPlayer] = [:]
    var enabled = true

    private init() {
        for name in ["tap", "match", "cascade", "crystal", "rewind", "freeze", "win", "lose", "lock"] {
            if let url = Bundle.main.url(forResource: name, withExtension: "wav") {
                let p = try? AVAudioPlayer(contentsOf: url)
                p?.prepareToPlay()
                players[name] = p
            }
        }
    }

    func play(_ name: String, volume: Float = 0.75) {
        guard enabled else { return }
        guard let p = players[name] else { return }
        p.volume = volume
        p.currentTime = 0
        p.play()
    }
}
