import SwiftUI

// MARK: - Win

struct WinOverlay: View {
    let session: PlaySession
    @ObservedObject var engine: GameEngine
    let onNext: () -> Void
    let onReplay: () -> Void
    let onHome: () -> Void

    @State private var shownStars = 0
    @State private var cardIn = false
    @State private var rewardPop = false

    var body: some View {
        ZStack {
            Color(hex: 0x120C4D).opacity(0.72).ignoresSafeArea()
            WinRaysBackground()
                .ignoresSafeArea()
            ConfettiCanvas()
                .ignoresSafeArea()
                .allowsHitTesting(false)
            VStack(spacing: 10) {
                // title block
                VStack(spacing: 2) {
                    Text("T I M E L I N E   R E S T O R E D")
                        .font(.game(10, .black))
                        .foregroundStyle(Color(hex: 0xFFF1B8))
                        .kerning(1.5)
                        .shadow(color: .black.opacity(0.4), radius: 2, y: 1)
                    Text(session.level.id == 0 ? "校准完成！" : "时间线稳定！")
                        .font(.game(38, .black))
                        .foregroundStyle(LinearGradient(colors: [.white, Color(hex: 0xFFF3B0), Color(hex: 0xFFC43D)], startPoint: .top, endPoint: .bottom))
                        .shadow(color: Color(hex: 0x3A1700).opacity(0.75), radius: 0, x: 0, y: 4)
                        .shadow(color: Color(hex: 0xFFB52E).opacity(0.35), radius: 12)
                    Text("第 \(session.level.id == 0 ? "0" : String(format: "%02d", session.level.id)) 关 · \(session.level.name)")
                        .font(.game(13.5, .heavy))
                        .foregroundStyle(.white.opacity(0.9))
                }
                .offset(y: cardIn ? 0 : -22)
                .opacity(cardIn ? 1 : 0)

                // stars
                HStack(alignment: .bottom, spacing: -4) {
                    winStar(index: 1, size: 58, offset: 8)
                    winStar(index: 2, size: 74, offset: 0)
                    winStar(index: 3, size: 58, offset: 8)
                }
                .frame(height: 82)
                .padding(.top, 2)

                FrostedCard(padding: 16, radius: 30) {
                    VStack(spacing: 12) {
                        // score + reward
                        HStack(spacing: 10) {
                            VStack(spacing: 1) {
                                Text("本关得分")
                                    .font(.game(11, .heavy))
                                    .foregroundStyle(Color.inkSoft)
                                Text("\(engine.score)")
                                    .font(.game(30, .black))
                                    .foregroundStyle(Color.ink)
                            }
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 9)
                            .background(RoundedRectangle(cornerRadius: 18, style: .continuous).fill(Color(hex: 0xF1ECFF)))
                            VStack(spacing: 1) {
                                Text("目标分")
                                    .font(.game(11, .heavy))
                                    .foregroundStyle(Color.inkSoft)
                                Text("\(engine.target)")
                                    .font(.game(22, .black))
                                    .foregroundStyle(Color(hex: 0x6A55E8))
                                    .frame(height: 36)
                            }
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 9)
                            .background(RoundedRectangle(cornerRadius: 18, style: .continuous).fill(Color(hex: 0xF1ECFF)))
                        }
                        HStack(spacing: 6) {
                            MiniStat(icon: "arrow.uturn.backward", title: "倒带", value: "\(engine.stats.rewinds)")
                            MiniStat(icon: "square.stack.3d.up.fill", title: "最高连锁", value: "×\(engine.stats.bestChain)")
                            MiniStat(icon: "snowflake", title: "冻结", value: "\(engine.stats.freezes)")
                            MiniStat(icon: "sparkles", title: "特殊棋子", value: "\(engine.stats.specialsMade)", tint: Color(hex: 0xD2740A))
                        }
                        // rewards
                        HStack(spacing: 10) {
                            ZStack {
                                Circle().fill(LinearGradient(colors: [Color(hex: 0xFFF2A3), Color(hex: 0xFFC43C), Color(hex: 0xE68B10)], startPoint: .topLeading, endPoint: .bottomTrailing))
                                Circle().stroke(Color(hex: 0xB86506), lineWidth: 2)
                                Image(systemName: "star.fill").font(.system(size: 13, weight: .black)).foregroundStyle(Color(hex: 0xA85800))
                            }
                            .frame(width: 30, height: 30)
                            Text("+\(engine.coinsEarned)")
                                .font(.game(23, .black))
                                .foregroundStyle(Color(hex: 0xB25A00))
                                .scaleEffect(rewardPop ? 1.08 : 1)
                            Spacer()
                            VStack(alignment: .trailing, spacing: 1) {
                                Text("奖励已入账")
                                    .font(.game(11, .heavy))
                                    .foregroundStyle(Color.emerald)
                                Text("智能节奏已记录本局")
                                    .font(.game(9.5, .bold))
                                    .foregroundStyle(Color.inkSoft)
                            }
                        }
                        .padding(.horizontal, 12)
                        .frame(height: 48)
                        .background(
                            RoundedRectangle(cornerRadius: 17, style: .continuous)
                                .fill(LinearGradient(colors: [Color(hex: 0xFFF5D6), Color(hex: 0xFFE7B4)], startPoint: .top, endPoint: .bottom))
                                .overlay(RoundedRectangle(cornerRadius: 17, style: .continuous).stroke(Color(hex: 0xFFD77C), lineWidth: 1.2))
                        )
                        GoldButton(title: nextTitle, icon: nextIcon, height: 54, fontSize: 20) {
                            onNext()
                        }
                        HStack(spacing: 8) {
                            SecondaryButton(title: "再玩一次", icon: "arrow.counterclockwise") { onReplay() }
                            SecondaryButton(title: "冒险地图", icon: "map.fill") { onHome() }
                        }
                    }
                }
                .padding(.horizontal, 24)
                .scaleEffect(cardIn ? 1 : 0.88)
                .opacity(cardIn ? 1 : 0)
                .offset(y: cardIn ? 0 : 30)
            }
            .padding(.top, 8)
            .padding(.bottom, 12)
            .frame(maxHeight: .infinity, alignment: .center)
        }
        .onAppear {
            Haptics.success()
            withAnimation(.spring(response: 0.5, dampingFraction: 0.78)) { cardIn = true }
            for i in 1...max(1, engine.stars) {
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.32 + Double(i - 1) * 0.22) {
                    withAnimation(.spring(response: 0.34, dampingFraction: 0.55)) { shownStars = i }
                    Haptics.tap()
                    SoundBox.shared.play("crystal", volume: 0.55)
                }
            }
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.95) {
                withAnimation(.easeInOut(duration: 0.45).repeatForever(autoreverses: true)) { rewardPop = true }
            }
        }
    }

    /// Dynamic next-step CTA: tutorial → first chapter level, last level of the
    /// whole adventure → back to map, everything else → continue to next level.
    private var nextLevel: LevelDefinition? {
        if session.level.tutorial { return LevelGuide.playable.first }
        return LevelGuide.nextLevel(after: session.level.id)
    }

    private var nextTitle: String {
        if let next = nextLevel {
            return session.level.tutorial ? "开始第一关" : "继续第 \(next.id) 关"
        }
        return "回到冒险地图"
    }

    private var nextIcon: String {
        nextLevel == nil ? "map.fill" : "arrow.right.circle.fill"
    }

    private func winStar(index: Int, size: CGFloat, offset: CGFloat) -> some View {
        let on = shownStars >= index
        return ZStack {
            Image(systemName: "star.fill")
                .font(.system(size: size, weight: .black))
                .foregroundStyle(
                    LinearGradient(colors: on ? [Color(hex: 0xFFF6B0), Color(hex: 0xFFD044), Color(hex: 0xF29410)] : [Color(hex: 0x8178A8), Color(hex: 0x5D5488)], startPoint: .top, endPoint: .bottom)
                )
                .overlay(
                    Image(systemName: "star.fill")
                        .font(.system(size: size * 0.78, weight: .black))
                        .foregroundStyle(LinearGradient(colors: on ? [Color(hex: 0xFFFBD0), Color(hex: 0xFFE26A)] : [Color(hex: 0x9A91BD)], startPoint: .top, endPoint: .bottom))
                        .offset(y: -size * 0.045)
                )
                .overlay(
                    Capsule()
                        .fill(.white.opacity(on ? 0.72 : 0))
                        .frame(width: size * 0.25, height: size * 0.06)
                        .rotationEffect(.degrees(-28))
                        .offset(x: -size * 0.16, y: -size * 0.24)
                )
                .shadow(color: on ? Color(hex: 0xFFB62E).opacity(0.85) : .clear, radius: on ? 14 : 0)
                .shadow(color: Color(hex: 0x42220A).opacity(0.55), radius: 0, x: 0, y: 4)
                .scaleEffect(on ? 1 : 0.55)
                .rotationEffect(.degrees(on ? 0 : -25))
                .opacity(on ? 1 : 0.55)
                .offset(y: offset)
        }
        .frame(width: size + 6, height: size + 6)
    }
}

struct MiniStat: View {
    let icon: String
    let title: String
    let value: String
    var tint: Color = Color(hex: 0x6D58E8)
    var body: some View {
        VStack(spacing: 1) {
            HStack(spacing: 3) {
                Image(systemName: icon)
                    .font(.system(size: 9, weight: .black))
                    .foregroundStyle(tint)
                Text(title)
                    .font(.game(9.5, .heavy))
                    .foregroundStyle(Color.inkSoft)
                    .lineLimit(1)
            }
            Text(value)
                .font(.game(15, .black))
                .foregroundStyle(Color.ink)
        }
        .frame(maxWidth: .infinity)
        .frame(height: 44)
        .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(Color(hex: 0xF1ECFF)))
    }
}

struct WinRaysBackground: View {
    @State private var spin = false
    var body: some View {
        GeometryReader { g in
            let side = max(g.size.width, g.size.height) * 1.35
            ZStack {
                RadialGradient(colors: [Color(hex: 0x8B6CFF).opacity(0.85), Color(hex: 0x4530B8).opacity(0.35), Color(hex: 0x120C4D).opacity(0)], center: .center, startRadius: 10, endRadius: side * 0.48)
                Canvas { ctx, size in
                    let c = CGPoint(x: size.width / 2, y: size.height / 2)
                    let r = max(size.width, size.height) * 0.9
                    let rays = 18
                    for i in 0..<rays {
                        let a0 = Double(i) / Double(rays) * Double.pi * 2
                        let a1 = a0 + (i % 2 == 0 ? 0.11 : 0.055)
                        var p = Path()
                        p.move(to: c)
                        p.addLine(to: CGPoint(x: c.x + CGFloat(cos(a0)) * r, y: c.y + CGFloat(sin(a0)) * r))
                        p.addLine(to: CGPoint(x: c.x + CGFloat(cos(a1)) * r, y: c.y + CGFloat(sin(a1)) * r))
                        p.closeSubpath()
                        ctx.fill(p, with: .color(i % 2 == 0 ? Color(hex: 0xFFE680).opacity(0.17) : Color(hex: 0xB69BFF).opacity(0.12)))
                    }
                }
                .frame(width: side, height: side)
                .rotationEffect(.degrees(spin ? 360 : 0))
                .animation(.linear(duration: 34).repeatForever(autoreverses: false), value: spin)
            }
            .frame(width: g.size.width, height: g.size.height)
        }
        .onAppear { spin = true }
    }
}

struct ConfettiCanvas: View {
    var body: some View {
        TimelineView(.animation(minimumInterval: 1.0 / 30.0)) { timeline in
            let t = timeline.date.timeIntervalSinceReferenceDate
            Canvas { ctx, size in
                let colors: [Color] = [Color(hex: 0xFFD84A), Color(hex: 0xFF6DB5), Color(hex: 0x69E8FF), Color(hex: 0xA98BFF), Color(hex: 0x72F0BA), Color.white]
                for i in 0..<38 {
                    let seed = Double(i * 137 % 100) / 100.0
                    let speed = 0.10 + Double(i % 5) * 0.025
                    let cycle = (t * speed + seed).truncatingRemainder(dividingBy: 1.0)
                    let y = CGFloat(cycle) * (size.height + 80) - 40
                    let sway = CGFloat(sin(t * 2.1 + Double(i) * 1.7)) * (18 + CGFloat(i % 4) * 8)
                    let x = size.width * CGFloat((i * 37) % 100) / 100.0 + sway
                    let w = CGFloat(5 + (i % 4) * 2)
                    let h = CGFloat(8 + (i % 3) * 3)
                    let angle = Angle.radians(t * (1.2 + Double(i % 3) * 0.7) + Double(i))
                    let rect = CGRect(x: -w / 2, y: -h / 2, width: w, height: h)
                    var transform = CGAffineTransform(translationX: x, y: y).rotated(by: CGFloat(angle.radians))
                    if let path = Path(roundedRect: rect, cornerRadius: 1.8).cgPath.copy(using: &transform) {
                        ctx.fill(Path(path), with: .color(colors[i % colors.count].opacity(0.9)))
                    }
                }
            }
        }
    }
}

// MARK: - Lose

struct LoseOverlay: View {
    let session: PlaySession
    @ObservedObject var engine: GameEngine
    let onRewind: () -> Void
    let onRetry: () -> Void
    let onHome: () -> Void
    @State private var appear = false

    var body: some View {
        ZStack {
            Color(hex: 0x0B0A38).opacity(0.76).ignoresSafeArea()
            // cold aurora
            RadialGradient(colors: [Color(hex: 0x7B58FF).opacity(0.5), .clear], center: .center, startRadius: 20, endRadius: 340)
                .ignoresSafeArea()
            VStack(spacing: 12) {
                ZStack {
                    Circle()
                        .fill(RadialGradient(colors: [Color(hex: 0x7E71FF).opacity(0.5), .clear], center: .center, startRadius: 5, endRadius: 80))
                        .frame(width: 140, height: 140)
                    ClockMascot(size: 100, mood: .sad)
                }
                Text("时间线崩塌")
                    .font(.game(34, .black))
                    .foregroundStyle(LinearGradient(colors: [.white, Color(hex: 0xE7DFFF), Color(hex: 0xB5A4FF)], startPoint: .top, endPoint: .bottom))
                    .shadow(color: Color(hex: 0x0A0738).opacity(0.7), radius: 0, y: 3)
                Text("步数用完了，但嘀嗒还在这里。回到上一步，换一条时间线试试。")
                    .font(.game(12.5, .semibold))
                    .foregroundStyle(.white.opacity(0.85))
                    .multilineTextAlignment(.center)
                    .lineSpacing(2)
                    .padding(.horizontal, 30)

                FrostedCard(padding: 16, radius: 28) {
                    VStack(spacing: 11) {
                        // progress toward target
                        VStack(spacing: 5) {
                            HStack {
                                Text("最终得分")
                                    .font(.game(12, .heavy))
                                    .foregroundStyle(Color.inkSoft)
                                Spacer()
                                Text("\(engine.score) / \(engine.target)")
                                    .font(.game(17, .black))
                                    .foregroundStyle(Color.ink)
                            }
                            GeometryReader { g in
                                ZStack(alignment: .leading) {
                                    Capsule().fill(Color(hex: 0xEAE3F6))
                                    Capsule()
                                        .fill(LinearGradient(colors: [Color(hex: 0xFFC43D), Color(hex: 0xFF8A6B)], startPoint: .leading, endPoint: .trailing))
                                        .frame(width: max(6, g.size.width * engine.progressToTarget))
                                }
                            }
                            .frame(height: 9)
                        }
                        VStack(spacing: 7) {
                            checklistRow(title: "目标分达到 \(engine.target)", ok: engine.score >= engine.target)
                            checklistRow(title: engine.lockCount == 0 ? "时间锁全部清除" : "还差 \(engine.lockCount) 把时间锁", ok: engine.lockCount == 0)
                            if engine.difficulty.crystalRequired > 0 {
                                checklistRow(title: "时间晶体 \(engine.crystals)/\(engine.difficulty.crystalRequired)", ok: engine.crystals >= engine.difficulty.crystalRequired)
                            }
                            if session.level.tutorial {
                                checklistRow(title: "完成一次时间倒带", ok: engine.tutorialStep >= 2)
                            }
                        }
                        if engine.canRewind {
                            Button(action: {
                                Haptics.heavy()
                                onRewind()
                            }) {
                                HStack(spacing: 8) {
                                    Image(systemName: "backward.fill").font(.system(size: 18, weight: .black))
                                    VStack(alignment: .leading, spacing: 0) {
                                        Text("倒带重来")
                                            .font(.game(19, .black))
                                        Text("回到上一步 · 改写这个失误")
                                            .font(.game(10.5, .heavy))
                                            .opacity(0.9)
                                    }
                                    Spacer(minLength: 2)
                                    HStack(spacing: 4) {
                                        Image(systemName: "hourglass").font(.system(size: 11, weight: .black))
                                        Text("×1").font(.game(15, .black))
                                    }
                                    .padding(.horizontal, 9)
                                    .frame(height: 30)
                                    .background(Capsule().fill(.black.opacity(0.2)))
                                }
                                .foregroundStyle(.white)
                                .padding(.horizontal, 14)
                                .frame(height: 56)
                            }
                            .buttonStyle(CandyButtonStyle(colors: [Color(hex: 0xC99BFF), Color(hex: 0x8B5CFF), Color(hex: 0x5B2ED6)], depth: Color(hex: 0x321A89)))
                        } else {
                            HStack(spacing: 8) {
                                Image(systemName: "hourglass")
                                    .foregroundStyle(Color.inkSoft)
                                Text(engine.timeSand <= 0 ? "时砂不足，无法倒带" : "没有可以倒回的步骤")
                                    .font(.game(12, .heavy))
                                    .foregroundStyle(Color.inkSoft)
                                Spacer()
                            }
                            .padding(.horizontal, 12)
                            .frame(height: 40)
                            .background(RoundedRectangle(cornerRadius: 14).fill(Color(hex: 0xF1ECFF)))
                        }
                        HStack(spacing: 8) {
                            SecondaryButton(title: "重新挑战", icon: "arrow.clockwise") { onRetry() }
                            SecondaryButton(title: "冒险地图", icon: "map.fill") { onHome() }
                        }
                        HStack(alignment: .top, spacing: 7) {
                            Image(systemName: "lightbulb.fill")
                                .font(.system(size: 11, weight: .black))
                                .foregroundStyle(Color(hex: 0xE0950F))
                            Text(loseTip)
                                .font(.game(10.5, .heavy))
                                .foregroundStyle(Color(hex: 0x6A5A3A))
                                .lineSpacing(1.8)
                                .fixedSize(horizontal: false, vertical: true)
                                .frame(maxWidth: .infinity, alignment: .leading)
                        }
                        .padding(.horizontal, 11)
                        .padding(.vertical, 8)
                        .background(
                            RoundedRectangle(cornerRadius: 13, style: .continuous)
                                .fill(Color(hex: 0xFFF6E2))
                                .overlay(RoundedRectangle(cornerRadius: 13, style: .continuous).stroke(Color(hex: 0xFFE3B0), lineWidth: 1))
                        )
                        Text("嘀嗒已记住本局表现，下一局会自动调得更适合你。")
                            .font(.game(10, .semibold))
                            .foregroundStyle(Color.inkSoft)
                            .multilineTextAlignment(.center)
                    }
                }
                .padding(.horizontal, 24)
            }
            .padding(.top, 6)
            .padding(.bottom, 10)
            .scaleEffect(appear ? 1 : 0.9)
            .opacity(appear ? 1 : 0)
        }
        .onAppear {
            Haptics.error()
            withAnimation(.spring(response: 0.48, dampingFraction: 0.8)) { appear = true }
        }
    }

    private var loseTip: String {
        if engine.canRewind {
            return "还有时砂：倒带回到上一步，换一条时间线再试一次。"
        }
        return "下一局试试：四连造火箭、2×2 造螺旋桨、L/T 交叉造 TNT、五连造光球；相邻两枚特殊棋子互换还能触发组合技。"
    }

    private func checklistRow(title: String, ok: Bool) -> some View {
        HStack(spacing: 8) {
            ZStack {
                Circle().fill(ok ? Color.emerald : Color(hex: 0xC6BEDF))
                Image(systemName: ok ? "checkmark" : "xmark")
                    .font(.system(size: 9, weight: .black))
                    .foregroundStyle(.white)
            }
            .frame(width: 19, height: 19)
            Text(title)
                .font(.game(12.5, .heavy))
                .foregroundStyle(ok ? Color(hex: 0x15825A) : Color.ink)
            Spacer()
            Image(systemName: ok ? "checkmark.seal.fill" : "circle.dashed")
                .font(.system(size: 13, weight: .bold))
                .foregroundStyle(ok ? Color.emerald : Color(hex: 0xB8B0D0))
        }
        .padding(.horizontal, 11)
        .frame(height: 35)
        .background(RoundedRectangle(cornerRadius: 12).fill(ok ? Color(hex: 0xECFBF3) : Color(hex: 0xF5F1FC)))
    }
}
