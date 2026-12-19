import SwiftUI

struct PreGameView: View {
    let ctx: PregameContext
    @EnvironmentObject private var app: AppModel
    @State private var appear = false

    private var level: LevelDefinition { ctx.level }
    private var diff: DifficultyProfile { ctx.difficulty }

    var body: some View {
        ZStack {
            GameSkyBackground(level: level)
            LinearGradient(colors: [Color(hex: 0x11104E).opacity(0.55), Color(hex: 0x231A86).opacity(0.42), Color(hex: 0x1A1654).opacity(0.62)], startPoint: .top, endPoint: .bottom)
                .ignoresSafeArea()
            VStack(spacing: 8) {
                HStack {
                    RoundIconButton(icon: "xmark", size: 42, bg: [Color(hex: 0x8796FF), Color(hex: 0x4B5BE0)], depth: Color(hex: 0x27318B)) {
                        withAnimation(.spring(response: 0.32, dampingFraction: 0.86)) { app.pregame = nil }
                    }
                    Spacer()
                    VStack(spacing: 0) {
                        Text(level.tutorial ? "第一次循环 · 新手教学" : "第 \(String(format: "%02d", level.id)) 关 / 共 15 关")
                            .font(.game(12, .heavy))
                            .foregroundStyle(.white.opacity(0.8))
                        Text(level.chapter == 0 ? "序章 · 校准" : "第 \(level.chapter) 章 · \(level.chapterName)")
                            .font(.game(19, .black))
                            .foregroundStyle(.white)
                            .shadow(color: .black.opacity(0.35), radius: 2, y: 1.5)
                    }
                    Spacer()
                    CoinBadge(amount: app.profile?.coins ?? 0)
                }
                .padding(.horizontal, 14)
                Spacer(minLength: 2)
                ScrollView(showsIndicators: false) {
                    VStack(spacing: 10) {
                        FrostedCard(padding: 16, radius: 32) {
                            VStack(alignment: .leading, spacing: 13) {
                                // title
                                HStack(spacing: 12) {
                                    ZStack {
                                        Circle()
                                            .fill(LinearGradient(colors: [level.accent, level.accentDeep], startPoint: .topLeading, endPoint: .bottomTrailing))
                                            .overlay(Circle().stroke(LinearGradient(colors: [.white, Color(hex: 0xFFE88A)], startPoint: .top, endPoint: .bottom), lineWidth: 3))
                                            .overlay(Circle().stroke(.white.opacity(0.3), lineWidth: 1.2).padding(5))
                                            .shadow(color: level.accentDeep.opacity(0.35), radius: 5, y: 4)
                                        VStack(spacing: -3) {
                                            Text(level.tutorial ? "教" : "第").font(.game(11, .heavy)).foregroundStyle(.white.opacity(0.85))
                                            Text(level.tutorial ? "学" : "\(level.id)").font(.game(30, .black)).foregroundStyle(.white)
                                            Text(level.tutorial ? "习" : "关").font(.game(10, .black)).foregroundStyle(.white.opacity(0.85))
                                        }
                                    }
                                    .frame(width: 70, height: 78)
                                    VStack(alignment: .leading, spacing: 2) {
                                        Text(level.name)
                                            .font(.game(28, .black))
                                            .foregroundStyle(Color.ink)
                                        Text(level.blurb)
                                            .font(.game(12.2, .semibold))
                                            .foregroundStyle(Color(hex: 0x554D7E))
                                            .lineSpacing(2)
                                            .fixedSize(horizontal: false, vertical: true)
                                    }
                                    Spacer(minLength: 0)
                                }
                                // objective tiles
                                HStack(spacing: 6) {
                                    PregameTile(icon: "trophy.fill", label: "目标分", value: fmt(diff.target), tint: Color(hex: 0xE88D12))
                                    PregameTile(icon: "shoeprints.fill", label: "步数", value: "\(diff.moves)", tint: Color(hex: 0x5C62DF))
                                    PregameTile(icon: "lock.fill", label: "时间锁", value: "\(diff.locks.count)", tint: Color(hex: 0x7C55E8))
                                    if diff.crystalRequired > 0 {
                                        PregameTile(icon: "hourglass", label: "时间晶体", value: "\(diff.crystalRequired)", tint: Color(hex: 0xD58A14))
                                    } else {
                                        PregameTile(icon: "hourglass", label: "初始时砂", value: "\(diff.timeSand)", tint: Color(hex: 0x169CCB))
                                    }
                                }
                                if diff.crystalRequired > 0 {
                                    HStack(spacing: 5) {
                                        Image(systemName: "hourglass").font(.system(size: 10, weight: .black)).foregroundStyle(Color(hex: 0xD58A14))
                                        Text("四连生成时间晶体 · 消除晶体收集，并补充 1 枚时砂 · 本关初始时砂 ×\(diff.timeSand)")
                                            .font(.game(10.5, .heavy))
                                            .foregroundStyle(Color(hex: 0x6C5C30))
                                        Spacer(minLength: 0)
                                    }
                                    .padding(.horizontal, 10)
                                    .frame(height: 28)
                                    .background(Capsule().fill(Color(hex: 0xFFF3D2)))
                                }
                                // adaptive card
                                VStack(alignment: .leading, spacing: 7) {
                                    HStack(spacing: 8) {
                                        ZStack {
                                            Circle().fill(LinearGradient(colors: [Color(hex: 0x9C87FF), Color(hex: 0x5D49E3)], startPoint: .topLeading, endPoint: .bottomTrailing))
                                            Image(systemName: diff.isAdaptive ? diff.icon : "equal.circle.fill")
                                                .font(.system(size: 14, weight: .black))
                                                .foregroundStyle(.white)
                                        }
                                        .frame(width: 34, height: 34)
                                        VStack(alignment: .leading, spacing: 0) {
                                            Text(diff.isAdaptive ? "智能节奏 · \(diff.label)" : "标准节奏")
                                                .font(.game(14.5, .black))
                                                .foregroundStyle(Color(hex: 0x3D2F98))
                                            Text(diff.isAdaptive ? "AURA 已根据你的最近 \(max(1, app.profile?.adaptive.history.count ?? 0)) 局表现微调" : "智能节奏已关闭")
                                                .font(.game(10, .heavy))
                                                .foregroundStyle(Color(hex: 0x6B5EBA))
                                        }
                                        Spacer()
                                        Text("把握度 \(Int(diff.mastery * 100))%")
                                            .font(.game(10, .heavy))
                                            .foregroundStyle(Color(hex: 0x6B5EBA))
                                    }
                                    GeometryReader { g in
                                        ZStack(alignment: .leading) {
                                            Capsule().fill(.white.opacity(0.85))
                                            Capsule()
                                                .fill(LinearGradient(colors: [Color(hex: 0x6EE7FF), Color(hex: 0x7C63F5), Color(hex: 0xFF7ABC)], startPoint: .leading, endPoint: .trailing))
                                                .frame(width: max(8, g.size.width * CGFloat(diff.mastery)))
                                        }
                                    }
                                    .frame(height: 8)
                                    Text(diff.detail)
                                        .font(.game(11, .semibold))
                                        .foregroundStyle(Color(hex: 0x4C4380))
                                        .lineSpacing(2)
                                        .fixedSize(horizontal: false, vertical: true)
                                }
                                .padding(11)
                                .background(
                                    RoundedRectangle(cornerRadius: 20, style: .continuous)
                                        .fill(LinearGradient(colors: [Color(hex: 0xF0EAFF), Color(hex: 0xE7DFFF)], startPoint: .top, endPoint: .bottom))
                                        .overlay(RoundedRectangle(cornerRadius: 20, style: .continuous).stroke(Color(hex: 0xD5C8FF), lineWidth: 1.2))
                                )
                                // tools
                                VStack(alignment: .leading, spacing: 7) {
                                    HStack {
                                        Text("携带道具")
                                            .font(.game(14, .black))
                                            .foregroundStyle(Color.ink)
                                        Text("每关各 1 次")
                                            .font(.game(10, .heavy))
                                            .foregroundStyle(Color.inkSoft)
                                        Spacer()
                                        Image(systemName: "sparkles")
                                            .font(.system(size: 11, weight: .black))
                                            .foregroundStyle(Color(hex: 0xFFB52E))
                                    }
                                    HStack(alignment: .top, spacing: 6) {
                                        ForEach(ToolKind.allCases) { kind in
                                            PregameToolCard(kind: kind)
                                        }
                                    }
                                }
                                HStack(spacing: 6) {
                                    Image(systemName: "gift.fill")
                                        .font(.system(size: 11, weight: .black))
                                        .foregroundStyle(Color(hex: 0xC16A07))
                                    Text("通关奖励 +\(level.rewardCoins) 金币起 · 每颗星额外 +15")
                                        .font(.game(10.5, .heavy))
                                        .foregroundStyle(Color(hex: 0x7C5522))
                                    Spacer()
                                    if let pr = app.profile?.progress[level.id], pr.wins > 0 {
                                        HStack(spacing: 1) {
                                            ForEach(1...3, id: \.self) { s in
                                                Image(systemName: "star.fill")
                                                    .font(.system(size: 10, weight: .bold))
                                                    .foregroundStyle(s <= pr.stars ? Color(hex: 0xFFB82E) : Color(hex: 0xE2D6C4))
                                            }
                                        }
                                    }
                                }
                                .padding(.horizontal, 11)
                                .frame(height: 31)
                                .background(Capsule().fill(Color(hex: 0xFFF2DC)))
                            }
                        }
                        .padding(.horizontal, 13)
                        .scaleEffect(appear ? 1 : 0.94)
                        .opacity(appear ? 1 : 0)
                        GoldButton(title: level.tutorial ? "开始校准 · 30 秒" : "开始挑战", icon: level.tutorial ? "sparkles" : "play.fill", height: 56, fontSize: 21) {
                            app.startSession(from: ctx)
                        }
                        .padding(.horizontal, 22)
                        .padding(.top, 2)
                        Button(action: {
                            Haptics.tap()
                            withAnimation(.spring(response: 0.3, dampingFraction: 0.86)) { app.pregame = nil }
                        }) {
                            Text("返回，再准备一下")
                                .font(.game(13, .heavy))
                                .foregroundStyle(.white.opacity(0.88))
                                .padding(.vertical, 5)
                                .frame(maxWidth: .infinity)
                        }
                        .buttonStyle(PressableButtonStyle())
                        Spacer(minLength: 12)
                    }
                }
            }
            .padding(.top, 4)
        }
        .onAppear { withAnimation(.spring(response: 0.42, dampingFraction: 0.86)) { appear = true } }
        .statusBarHidden(true)
    }

    private func fmt(_ n: Int) -> String {
        let f = NumberFormatter()
        f.numberStyle = .decimal
        return f.string(from: NSNumber(value: n)) ?? "\(n)"
    }
}

struct PregameTile: View {
    let icon: String
    let label: String
    let value: String
    let tint: Color
    var body: some View {
        VStack(spacing: 3) {
            Image(systemName: icon)
                .font(.system(size: 14, weight: .black))
                .foregroundStyle(tint)
            Text(value)
                .font(.game(16, .black))
                .foregroundStyle(Color.ink)
                .lineLimit(1)
                .minimumScaleFactor(0.75)
            Text(label)
                .font(.game(9.3, .heavy))
                .foregroundStyle(Color.inkSoft)
                .lineLimit(1)
        }
        .frame(maxWidth: .infinity)
        .frame(height: 66)
        .background(
            RoundedRectangle(cornerRadius: 16, style: .continuous)
                .fill(tint.opacity(0.08))
                .overlay(RoundedRectangle(cornerRadius: 16, style: .continuous).stroke(tint.opacity(0.22), lineWidth: 1))
        )
    }
}

struct PregameToolCard: View {
    let kind: ToolKind
    private var colors: [Color] {
        switch kind {
        case .shuffle: return [Color(hex: 0x9E8DFF), Color(hex: 0x5F4AE8), Color(hex: 0x3A2AB2)]
        case .col: return [Color(hex: 0x81F4FF), Color(hex: 0x29BDEB), Color(hex: 0x1775C9)]
        case .row: return [Color(hex: 0xFFD286), Color(hex: 0xFF9A45), Color(hex: 0xE8593A)]
        }
    }
    private var detail: String {
        switch kind {
        case .shuffle: return "重排全部棋子\n不消耗步数"
        case .col: return "点选一列清除\n消耗 1 步"
        case .row: return "点选一行清除\n消耗 1 步"
        }
    }
    var body: some View {
        VStack(spacing: 4) {
            ZStack(alignment: .topTrailing) {
                ZStack {
                    Circle().fill(Color(hex: 0x1A165C).opacity(0.4)).offset(y: 3)
                    Circle()
                        .fill(LinearGradient(colors: colors, startPoint: .topLeading, endPoint: .bottomTrailing))
                        .overlay(Circle().stroke(.white.opacity(0.85), lineWidth: 1.5).padding(1))
                    Image(systemName: kind.icon)
                        .font(.system(size: 19, weight: .black))
                        .foregroundStyle(.white)
                }
                .frame(width: 46, height: 46)
                Text("×1")
                    .font(.game(9.5, .black))
                    .foregroundStyle(Color(hex: 0x3B2500))
                    .padding(.horizontal, 5)
                    .padding(.vertical, 1.5)
                    .background(Capsule().fill(LinearGradient(colors: [Color(hex: 0xFFF3A5), Color(hex: 0xFFC43A)], startPoint: .top, endPoint: .bottom)))
                    .overlay(Capsule().stroke(.white, lineWidth: 0.8))
                    .offset(x: 6, y: -2)
            }
            .frame(height: 48)
            Text(kind.title)
                .font(.game(13.5, .black))
                .foregroundStyle(Color.ink)
            Text(detail)
                .font(.game(9.5, .heavy))
                .foregroundStyle(Color(hex: 0x5F5782))
                .multilineTextAlignment(.center)
                .lineSpacing(1.5)
                .fixedSize(horizontal: false, vertical: true)
        }
        .padding(.vertical, 9)
        .padding(.horizontal, 4)
        .frame(maxWidth: .infinity)
        .background(
            RoundedRectangle(cornerRadius: 18, style: .continuous)
                .fill(LinearGradient(colors: [Color(hex: 0xF7F3FF), Color(hex: 0xFFF9EE)], startPoint: .top, endPoint: .bottom))
                .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).stroke(Color(hex: 0xE9E0FF), lineWidth: 1.2))
        )
    }
}
