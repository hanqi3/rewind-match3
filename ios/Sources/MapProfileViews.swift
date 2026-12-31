import SwiftUI

struct MapView: View {
    @EnvironmentObject private var app: AppModel
    @State private var pulse = false

    private var profile: PlayerProfile { app.profile ?? PlayerProfile(name: "时之旅人", email: "") }

    var body: some View {
        ZStack {
            TimeBackdrop(bright: true)
            LinearGradient(colors: [Color(hex: 0xFFE9A0).opacity(0.10), .clear, Color(hex: 0xA7F7E1).opacity(0.20)], startPoint: .top, endPoint: .bottom)
                .ignoresSafeArea()
            VStack(spacing: 4) {
                mapHeader
                    .padding(.horizontal, 14)
                ScrollViewReader { proxy in
                    ScrollView(showsIndicators: false) {
                        VStack(spacing: 8) {
                            tutorialCard
                            ForEach(LevelGuide.chapterNumbers, id: \.self) { chapter in
                                chapterHeader(chapter)
                                    .id("chapter-\(chapter)")
                                ZStack {
                                    DashedTrail()
                                        .frame(width: 30)
                                        .padding(.vertical, 14)
                                    VStack(spacing: 2) {
                                        ForEach(levels(in: chapter)) { level in
                                            MapNodeRow(level: level,
                                                       progress: profile.progress[level.id] ?? LevelProgress(),
                                                       unlocked: LevelGuide.isUnlocked(level, profile),
                                                       current: level.id == currentLevel.id,
                                                       pulse: pulse) {
                                                app.openPregame(level)
                                            }
                                            .frame(height: 122)
                                            .id("level-\(level.id)")
                                        }
                                    }
                                }
                            }
                            mapFooter
                            Spacer(minLength: 96)
                        }
                        .padding(.horizontal, 10)
                        .padding(.top, 4)
                    }
                    .onAppear {
                        pulse = true
                        let first = LevelGuide.chapterNumbers.first
                        let target = currentLevel.chapter
                        if first != target {
                            DispatchQueue.main.asyncAfter(deadline: .now() + 0.45) {
                                withAnimation(.easeInOut(duration: 0.45)) {
                                    proxy.scrollTo("chapter-\(target)", anchor: .top)
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    private var currentLevel: LevelDefinition { LevelGuide.recommended(for: profile) }

    private func levels(in chapter: Int) -> [LevelDefinition] {
        LevelGuide.levels(in: chapter)
    }

    private var mapFooter: some View {
        let allDone = LevelGuide.allCompleted(profile)
        return HStack(spacing: 8) {
            ClockMascot(size: 44, mood: .happy)
            VStack(alignment: .leading, spacing: 1) {
                Text(allDone ? "时间线已全部稳定" : "旅程仍在继续")
                    .font(.game(13.5, .black))
                    .foregroundStyle(Color.ink)
                Text("\(LevelGuide.playable.count) 关 · \(LevelGuide.chapterCount) 章 · 已收集 \(profile.totalStars)/\(LevelGuide.totalPossibleStars) 星")
                    .font(.game(10.3, .heavy))
                    .foregroundStyle(Color.inkSoft)
                    .lineLimit(1)
                    .minimumScaleFactor(0.72)
            }
            Spacer(minLength: 0)
        }
        .padding(.horizontal, 12)
        .frame(height: 60)
        .background(
            RoundedRectangle(cornerRadius: 22, style: .continuous)
                .fill(LinearGradient(colors: [Color(hex: 0xFFFDF5), Color(hex: 0xFFF0C9)], startPoint: .top, endPoint: .bottom))
                .overlay(RoundedRectangle(cornerRadius: 22, style: .continuous).stroke(LinearGradient(colors: [.white, Color(hex: 0xFFD77A)], startPoint: .top, endPoint: .bottom), lineWidth: 1.6))
                .shadow(color: Color(hex: 0x0E2A73).opacity(0.18), radius: 8, y: 5)
        )
        .padding(.top, 8)
    }

    private var mapHeader: some View {
        HStack(spacing: 8) {
            VStack(alignment: .leading, spacing: 0) {
                Text("冒险地图")
                    .font(.game(25, .black))
                    .foregroundStyle(.white)
                    .shadow(color: Color(hex: 0x0B2670).opacity(0.6), radius: 1.5, y: 2)
                Text("每一关，都可以被改写")
                    .font(.game(10.5, .heavy))
                    .foregroundStyle(.white.opacity(0.9))
                    .shadow(color: .black.opacity(0.35), radius: 1, y: 1)
                    .lineLimit(1)
                    .minimumScaleFactor(0.85)
                    .layoutPriority(1)
            }
            Spacer(minLength: 2)
            StatPill(icon: "star.fill", value: "\(profile.totalStars)", tint: Color(hex: 0xFFE36E))
            CoinBadge(amount: profile.coins)
        }
        .frame(height: 48)
    }

    private var tutorialCard: some View {
        Button(action: {
            Haptics.tap()
            if let lv = LevelGuide.tutorialLevel { app.openPregame(lv) }
        }) {
            HStack(spacing: 10) {
                ClockMascot(size: 48, mood: .happy)
                VStack(alignment: .leading, spacing: 1) {
                    HStack(spacing: 5) {
                        Text("序章 · 校准")
                            .font(.game(14.5, .black))
                            .foregroundStyle(Color.ink)
                        if profile.tutorialSeen {
                            Label("已完成", systemImage: "checkmark.circle.fill")
                                .font(.game(9.5, .heavy))
                                .foregroundStyle(Color.emerald)
                        }
                    }
                    Text("跟嘀嗒学：交换消除 → 倒带 → 裂缝冻结 → 特殊棋子")
                        .font(.game(10.3, .heavy))
                        .foregroundStyle(Color.inkSoft)
                        .lineLimit(1)
                        .minimumScaleFactor(0.72)
                }
                Spacer(minLength: 0)
                ZStack {
                    Circle().fill(LinearGradient(colors: [Color(hex: 0x8C73FF), Color(hex: 0x5843E0)], startPoint: .top, endPoint: .bottom))
                    Image(systemName: "play.fill")
                        .font(.system(size: 12, weight: .black))
                        .foregroundStyle(.white)
                }
                .frame(width: 34, height: 34)
                .overlay(Circle().stroke(.white.opacity(0.7), lineWidth: 1.2))
            }
            .padding(.horizontal, 12)
            .frame(height: 62)
            .background(
                RoundedRectangle(cornerRadius: 22, style: .continuous)
                    .fill(LinearGradient(colors: [Color(hex: 0xFFFDF5), Color(hex: 0xFFF0C9)], startPoint: .top, endPoint: .bottom))
                    .overlay(RoundedRectangle(cornerRadius: 22, style: .continuous).stroke(LinearGradient(colors: [.white, Color(hex: 0xFFD77A)], startPoint: .top, endPoint: .bottom), lineWidth: 1.8))
                    .shadow(color: Color(hex: 0x0E2A73).opacity(0.2), radius: 8, y: 5)
            )
        }
        .buttonStyle(PressableButtonStyle())
    }

    private func chapterHeader(_ chapter: Int) -> some View {
        let name = LevelGuide.chapterName(chapter)
        let accent = Levels.all.first { $0.chapter == chapter }?.accentDeep ?? Color(hex: 0x3B2FB0)
        let stat = LevelGuide.chapterProgress(chapter, profile)
        let ratio: CGFloat = stat.total > 0 ? CGFloat(stat.done) / CGFloat(stat.total) : 0
        let done = stat.total > 0 && stat.done >= stat.total
        return VStack(spacing: 5) {
            HStack(spacing: 7) {
                HStack(spacing: 5) {
                    if done {
                        Image(systemName: "checkmark.seal.fill")
                            .font(.system(size: 12, weight: .black))
                            .foregroundStyle(Color(hex: 0xFFE36E))
                    }
                    Text("第 \(chapter) 章 · \(name)")
                        .font(.game(15, .black))
                        .foregroundStyle(.white)
                        .lineLimit(1)
                        .minimumScaleFactor(0.78)
                        .shadow(color: .black.opacity(0.3), radius: 1, y: 1)
                }
                .padding(.horizontal, 14)
                .frame(height: 34)
                .background(
                    Capsule()
                        .fill(LinearGradient(colors: [accent.opacity(0.92), accent], startPoint: .top, endPoint: .bottom))
                        .overlay(Capsule().stroke(.white.opacity(0.55), lineWidth: 1.2))
                )
                Spacer(minLength: 4)
                HStack(spacing: 4) {
                    Image(systemName: "flag.checkered")
                        .font(.system(size: 9, weight: .black))
                        .foregroundStyle(accent)
                    Text("\(stat.done)/\(stat.total) 关")
                        .font(.game(11, .black))
                        .foregroundStyle(accent)
                    Image(systemName: "star.fill")
                        .font(.system(size: 8.5, weight: .black))
                        .foregroundStyle(Color(hex: 0xF5A400))
                    Text("\(stat.stars)")
                        .font(.game(10.5, .black))
                        .foregroundStyle(Color(hex: 0x8A5A00))
                }
                .padding(.horizontal, 9)
                .frame(height: 27)
                .background(
                    Capsule()
                        .fill(.white.opacity(0.95))
                        .overlay(Capsule().stroke(.white, lineWidth: 1))
                        .shadow(color: .black.opacity(0.15), radius: 3, y: 2)
                )
            }
            GeometryReader { g in
                ZStack(alignment: .leading) {
                    Capsule().fill(.white.opacity(0.32))
                    Capsule()
                        .fill(LinearGradient(colors: [Color(hex: 0xFFE85A), Color(hex: 0xFFB02E)], startPoint: .leading, endPoint: .trailing))
                        .frame(width: max(6, g.size.width * ratio))
                        .animation(.spring(response: 0.5, dampingFraction: 0.82), value: stat.done)
                }
            }
            .frame(height: 5)
            .padding(.horizontal, 6)
        }
        .padding(.top, 12)
        .padding(.bottom, 2)
    }
}

struct DashedTrail: View {
    var body: some View {
        Canvas { ctx, size in
            var p = Path()
            p.move(to: CGPoint(x: size.width / 2, y: 0))
            p.addLine(to: CGPoint(x: size.width / 2, y: size.height))
            ctx.stroke(p, with: .color(.white.opacity(0.78)), style: StrokeStyle(lineWidth: 4.5, lineCap: .round, dash: [1, 13]))
        }
    }
}

struct MapNodeRow: View {
    let level: LevelDefinition
    let progress: LevelProgress
    let unlocked: Bool
    let current: Bool
    let pulse: Bool
    let action: () -> Void

    private var completed: Bool { progress.wins > 0 }

    var body: some View {
        let side: CGFloat = level.id % 2 == 0 ? 78 : -78
        Button(action: {
            Haptics.tap()
            action()
        }) {
            ZStack {
                if current {
                    Circle()
                        .fill(Color(hex: 0xFFE36E).opacity(0.34))
                        .frame(width: 96, height: 96)
                        .scaleEffect(pulse ? 1.12 : 0.86)
                        .opacity(pulse ? 0.35 : 0.85)
                        .animation(.easeInOut(duration: 1.1).repeatForever(autoreverses: true), value: pulse)
                }
                ZStack {
                    Circle()
                        .fill(Color(hex: 0x17235F).opacity(0.35))
                        .offset(y: 5)
                    Circle()
                        .fill(nodeFill)
                        .overlay(Circle().stroke(nodeStroke, lineWidth: current ? 4 : 3.2))
                        .overlay(Circle().stroke(.white.opacity(0.35), lineWidth: 1.2).padding(4))
                        .overlay(Circle().fill(LinearGradient(colors: [.white.opacity(0.4), .clear], startPoint: .top, endPoint: .center)).padding(7))
                    if unlocked {
                        VStack(spacing: -2) {
                            Text("\(level.id)")
                                .font(.game(27, .black))
                                .foregroundStyle(.white)
                                .shadow(color: Color(hex: 0x1C0D55).opacity(0.55), radius: 0, y: 2)
                            Text("关").font(.game(8.5, .black)).foregroundStyle(.white.opacity(0.86))
                        }
                    } else {
                        Image(systemName: "lock.fill")
                            .font(.system(size: 23, weight: .black))
                            .foregroundStyle(.white.opacity(0.75))
                    }
                    if completed {
                        ZStack {
                            Circle().fill(Color.emerald)
                            Circle().stroke(.white, lineWidth: 1.4)
                            Image(systemName: "checkmark")
                                .font(.system(size: 10, weight: .black))
                                .foregroundStyle(.white)
                        }
                        .frame(width: 21, height: 21)
                        .offset(x: 25, y: -25)
                    }
                }
                .frame(width: current ? 76 : 70, height: current ? 76 : 70)
            }
            .frame(width: 104, height: 100)
            .overlay(alignment: .bottom) {
                VStack(spacing: 2) {
                    Text(level.name)
                        .font(.game(12.5, .black))
                        .foregroundStyle(unlocked ? Color.ink : Color(hex: 0x66628A))
                        .lineLimit(1)
                        .minimumScaleFactor(0.75)
                        .padding(.horizontal, 10)
                        .frame(height: 24)
                        .background(Capsule().fill(.white.opacity(0.95)).overlay(Capsule().stroke(Color(hex: 0xFFE199).opacity(unlocked ? 0.9 : 0.3), lineWidth: 1.2)).shadow(color: .black.opacity(0.18), radius: 3, y: 2))
                    HStack(spacing: 1) {
                        ForEach(1...3, id: \.self) { s in
                            Image(systemName: "star.fill")
                                .font(.system(size: 10.5, weight: .black))
                                .foregroundStyle(s <= progress.stars ? Color(hex: 0xFFC43C) : Color(hex: 0x7D78A8).opacity(0.55))
                                .shadow(color: s <= progress.stars ? Color(hex: 0x8F4A00).opacity(0.5) : .clear, radius: 0, y: 1)
                        }
                    }
                }
                .offset(y: 12)
            }
        }
        .buttonStyle(PressableButtonStyle())
        .disabled(!unlocked)
        .offset(x: side)
        .opacity(unlocked ? 1 : 0.9)
    }

    private var nodeFill: LinearGradient {
        if !unlocked {
            return LinearGradient(colors: [Color(hex: 0xA8A6CC), Color(hex: 0x7776AB)], startPoint: .top, endPoint: .bottom)
        }
        if current {
            return LinearGradient(colors: [Color(hex: 0x7AF5B0), Color(hex: 0x1ECB8B), Color(hex: 0x0A9E78)], startPoint: .topLeading, endPoint: .bottomTrailing)
        }
        if completed {
            return LinearGradient(colors: [Color(hex: 0xFFE97A), Color(hex: 0xFFBE2E), Color(hex: 0xEC8612)], startPoint: .topLeading, endPoint: .bottomTrailing)
        }
        return LinearGradient(colors: [Color(hex: 0x8CA2FF), Color(hex: 0x5068E8)], startPoint: .topLeading, endPoint: .bottomTrailing)
    }

    private var nodeStroke: LinearGradient {
        LinearGradient(colors: current ? [.white, Color(hex: 0xFFF1A0)] : [.white.opacity(0.95), Color(hex: 0xFFE9A4)], startPoint: .top, endPoint: .bottom)
    }
}

// MARK: - Profile

struct ProfileView: View {
    @EnvironmentObject private var app: AppModel
    @State private var confirmLogout = false

    private var profile: PlayerProfile { app.profile ?? PlayerProfile(name: "时之旅人", email: "") }
    private var nextLevel: LevelDefinition { LevelGuide.recommended(for: profile) }
    private var diff: DifficultyProfile { AdaptiveDifficulty.adjusted(nextLevel, state: profile.adaptive, enabled: profile.settings.adaptiveOn) }

    var body: some View {
        ZStack {
            TimeBackdrop(bright: true)
            LinearGradient(colors: [Color(hex: 0x7A55E8).opacity(0.16), .clear, Color(hex: 0xFFA8D8).opacity(0.2)], startPoint: .top, endPoint: .bottom)
                .ignoresSafeArea()
            ScrollView(showsIndicators: false) {
                VStack(spacing: 10) {
                    profileHeader
                    statsRow
                    adaptiveCard
                    settingsQuickCard
                    Spacer(minLength: 96)
                }
                .padding(.horizontal, 13)
                .padding(.top, 8)
            }
        }
        .alert("退出当前本机档案？", isPresented: $confirmLogout) {
            Button("取消", role: .cancel) {}
            Button("退出并清除本机进度", role: .destructive) { app.logout() }
        } message: {
            Text("本版本没有云端账号，退出会清除这台设备上的档案与关卡进度。")
        }
    }

    private var profileHeader: some View {
        HStack(spacing: 12) {
            ZStack {
                Circle()
                    .fill(LinearGradient(colors: [Color(hex: 0xFFE982), Color(hex: 0xFFB62E)], startPoint: .topLeading, endPoint: .bottomTrailing))
                    .overlay(Circle().stroke(.white, lineWidth: 3))
                    .shadow(color: Color(hex: 0x5D2A00).opacity(0.3), radius: 5, y: 4)
                Text(String(profile.name.prefix(1)))
                    .font(.game(32, .black))
                    .foregroundStyle(Color(hex: 0x7A3E00))
            }
            .frame(width: 70, height: 70)
            VStack(alignment: .leading, spacing: 2) {
                Text(profile.name)
                    .font(.game(23, .black))
                    .foregroundStyle(.white)
                    .shadow(color: Color(hex: 0x0B2670).opacity(0.6), radius: 1.5, y: 2)
                if !profile.email.isEmpty {
                    Text(profile.email)
                        .font(.game(11, .heavy))
                        .foregroundStyle(.white.opacity(0.86))
                }
                Text(nextLevel.tutorial ? "时砂王庭 · 序章 · 校准" : "时砂王庭 · 第 \(nextLevel.chapter) 章旅人 · 第 \(nextLevel.id) 关")
                    .font(.game(11.5, .heavy))
                    .foregroundStyle(.white.opacity(0.9))
                    .lineLimit(1)
                    .minimumScaleFactor(0.8)
            }
            Spacer(minLength: 0)
            CoinBadge(amount: profile.coins)
        }
    }

    private var statsRow: some View {
        let completed = LevelGuide.completedCount(profile)
        let attempts = profile.progress.values.reduce(0) { $0 + $1.attempts }
        let wins = profile.progress.values.reduce(0) { $0 + $1.wins }
        let rate = attempts > 0 ? Int(Double(wins) / Double(attempts) * 100) : 0
        return HStack(spacing: 8) {
            ProfileStat(icon: "star.fill", value: "\(profile.totalStars)/\(LevelGuide.totalPossibleStars)", label: "收集星星", tint: Color(hex: 0xF1A012))
            ProfileStat(icon: "flag.checkered", value: "\(completed)/\(LevelGuide.playable.count)", label: "通关数", tint: Color(hex: 0x19B884))
            ProfileStat(icon: "chart.line.uptrend.xyaxis", value: "\(rate)%", label: "通关率", tint: Color(hex: 0x6C57E8))
        }
    }

    private var adaptiveCard: some View {
        FrostedCard(padding: 15, radius: 28) {
            VStack(alignment: .leading, spacing: 10) {
                HStack(spacing: 8) {
                    ZStack {
                        Circle()
                            .fill(LinearGradient(colors: [Color(hex: 0x9C87FF), Color(hex: 0x5D49E3)], startPoint: .topLeading, endPoint: .bottomTrailing))
                        Image(systemName: "sparkles")
                            .font(.system(size: 15, weight: .black))
                            .foregroundStyle(.white)
                    }
                    .frame(width: 34, height: 34)
                    VStack(alignment: .leading, spacing: 0) {
                        Text("嘀嗒的节奏笔记")
                            .font(.game(17, .black))
                            .foregroundStyle(Color.ink)
                        Text("AURA 端侧自适应节奏 · 只在你的设备上计算")
                            .font(.game(9.8, .heavy))
                            .foregroundStyle(Color.inkSoft)
                    }
                    Spacer()
                }
                HStack(spacing: 8) {
                    Image(systemName: diff.icon)
                        .font(.system(size: 14, weight: .black))
                        .foregroundStyle(Color(hex: 0x5B45D8))
                    Text("下一关：\(diff.label)")
                        .font(.game(14.5, .black))
                        .foregroundStyle(Color(hex: 0x3E2F99))
                    Text("第 \(nextLevel.id) 关")
                        .font(.game(10.5, .heavy))
                        .foregroundStyle(Color(hex: 0x6B5EBA))
                        .lineLimit(1)
                    Spacer()
                    Text("把握度 \(Int(diff.mastery * 100))%")
                        .font(.game(10.5, .heavy))
                        .foregroundStyle(Color.inkSoft)
                }
                GeometryReader { g in
                    ZStack(alignment: .leading) {
                        Capsule().fill(Color(hex: 0xE8E0FB))
                        Capsule()
                            .fill(LinearGradient(colors: [Color(hex: 0x7BE6FF), Color(hex: 0x7B63F5), Color(hex: 0xFF74B7)], startPoint: .leading, endPoint: .trailing))
                            .frame(width: max(10, g.size.width * CGFloat(diff.mastery)))
                    }
                }
                .frame(height: 10)
                Text(diff.isAdaptive ? diff.detail : "智能节奏已关闭，使用标准关卡参数。可在设置中重新开启。")
                    .font(.game(11.5, .semibold))
                    .foregroundStyle(Color(hex: 0x4A4275))
                    .lineSpacing(2)
                    .fixedSize(horizontal: false, vertical: true)
                Divider().overlay(Color(hex: 0xE6DEF4))
                VStack(alignment: .leading, spacing: 6) {
                    Text("最近的节奏记录")
                        .font(.game(11, .heavy))
                        .foregroundStyle(Color.inkSoft)
                    let recent = Array(profile.adaptive.history.suffix(4).reversed())
                    if recent.isEmpty {
                        Text("完成第一局后，这里会出现你的表现记录。")
                            .font(.game(11, .semibold))
                            .foregroundStyle(Color.inkSoft)
                    } else {
                        ForEach(Array(recent.enumerated()), id: \.offset) { _, item in
                            historyRow(item)
                        }
                    }
                }
                Text("调整范围有限：目标分 ±14%、步数 ±3、倒计时锁 ±2 秒，最多强化一把锁的耐久。")
                    .font(.game(9.5, .bold))
                    .foregroundStyle(Color.inkSoft.opacity(0.9))
            }
        }
    }

    private func historyRow(_ item: AttemptSummary) -> some View {
        let name = Levels.all.first { $0.id == item.levelID }?.name ?? "未知关卡"
        return HStack(spacing: 7) {
            Image(systemName: item.won ? "checkmark.circle.fill" : "xmark.circle.fill")
                .font(.system(size: 13, weight: .bold))
                .foregroundStyle(item.won ? Color.emerald : Color.danger)
            Text("\(item.levelID == 0 ? "序章" : "第 \(item.levelID) 关") · \(name)")
                .font(.game(11.5, .heavy))
                .foregroundStyle(Color.ink)
                .lineLimit(1)
            Spacer(minLength: 2)
            Text("\(item.score)/\(item.target)")
                .font(.game(10.5, .heavy))
                .foregroundStyle(Color.inkSoft)
            if item.won {
                HStack(spacing: 1) {
                    ForEach(1...3, id: \.self) { s in
                        Image(systemName: "star.fill")
                            .font(.system(size: 8.5, weight: .bold))
                            .foregroundStyle(s <= item.stars ? Color(hex: 0xFFB82E) : Color(hex: 0xD8D0E8))
                    }
                }
            }
        }
        .padding(.horizontal, 9)
        .frame(height: 30)
        .background(RoundedRectangle(cornerRadius: 10, style: .continuous).fill(Color(hex: 0xF6F2FF)))
    }

    private var settingsQuickCard: some View {
        FrostedCard(padding: 8, radius: 24) {
            VStack(spacing: 2) {
                SettingsLinkRow(icon: "gearshape.fill", title: "设置", subtitle: "音效、触感、智能节奏与账号", tint: Color(hex: 0x6C57E8)) {
                    app.showSettings = true
                }
                Divider().overlay(Color(hex: 0xECE5FA)).padding(.horizontal, 10)
                SettingsLinkRow(icon: "book.closed.fill", title: "玩法 & 道具说明", subtitle: "倒带、四种特殊棋子与组合技", tint: Color(hex: 0x18A88E)) {
                    app.showHelp = true
                }
                Divider().overlay(Color(hex: 0xECE5FA)).padding(.horizontal, 10)
                SettingsLinkRow(icon: "rectangle.portrait.and.arrow.right", title: "退出本机档案", subtitle: "清除本机进度并回到登录页", tint: Color(hex: 0xE05272)) {
                    confirmLogout = true
                }
            }
        }
    }
}

struct ProfileStat: View {
    let icon: String
    let value: String
    let label: String
    let tint: Color
    var body: some View {
        VStack(spacing: 3) {
            Image(systemName: icon)
                .font(.system(size: 16, weight: .black))
                .foregroundStyle(tint)
            Text(value)
                .font(.game(20, .black))
                .foregroundStyle(Color.ink)
                .lineLimit(1)
                .minimumScaleFactor(0.62)
                .padding(.horizontal, 4)
            Text(label)
                .font(.game(10, .heavy))
                .foregroundStyle(Color.inkSoft)
        }
        .frame(maxWidth: .infinity)
        .frame(height: 82)
        .background(
            RoundedRectangle(cornerRadius: 22, style: .continuous)
                .fill(LinearGradient(colors: [.white.opacity(0.97), Color(hex: 0xFFF7EA).opacity(0.96)], startPoint: .top, endPoint: .bottom))
                .overlay(RoundedRectangle(cornerRadius: 22, style: .continuous).stroke(.white, lineWidth: 1.3))
                .shadow(color: Color(hex: 0x102A70).opacity(0.2), radius: 7, y: 5)
        )
    }
}

struct SettingsLinkRow: View {
    let icon: String
    let title: String
    let subtitle: String
    let tint: Color
    let action: () -> Void
    var body: some View {
        Button(action: {
            Haptics.tap()
            action()
        }) {
            HStack(spacing: 10) {
                ZStack {
                    Circle().fill(tint.opacity(0.14))
                    Image(systemName: icon)
                        .font(.system(size: 14, weight: .black))
                        .foregroundStyle(tint)
                }
                .frame(width: 34, height: 34)
                VStack(alignment: .leading, spacing: 0) {
                    Text(title).font(.game(14, .black)).foregroundStyle(Color.ink)
                    Text(subtitle).font(.game(10.5, .heavy)).foregroundStyle(Color.inkSoft)
                }
                Spacer()
                Image(systemName: "chevron.right")
                    .font(.system(size: 12, weight: .black))
                    .foregroundStyle(Color(hex: 0xB8B0D4))
            }
            .padding(.horizontal, 6)
            .frame(height: 50)
            .contentShape(Rectangle())
        }
        .buttonStyle(PressableButtonStyle())
    }
}

// MARK: - Settings

struct SettingsView: View {
    @EnvironmentObject private var app: AppModel
    @Environment(\.dismiss) private var dismiss
    @State private var confirmLogout = false

    var body: some View {
        ZStack {
            ZStack {
                TimeBackdrop(bright: false)
                Color(hex: 0xFFF6EA).opacity(0.94).ignoresSafeArea()
            }
            VStack(spacing: 0) {
                HStack {
                    VStack(alignment: .leading, spacing: 1) {
                        Text("设置")
                            .font(.game(28, .black))
                            .foregroundStyle(Color.ink)
                        Text("把时砂王庭调成你喜欢的样子")
                            .font(.game(11.5, .heavy))
                            .foregroundStyle(Color.inkSoft)
                    }
                    Spacer()
                    RoundIconButton(icon: "xmark", size: 40, bg: [Color(hex: 0xFFD7A2), Color(hex: 0xFFB16B)], depth: Color(hex: 0xB76118), tint: Color(hex: 0x6B2A00)) { dismiss() }
                }
                .padding(.horizontal, 20)
                .padding(.top, 18)
                .padding(.bottom, 10)
                ScrollView(showsIndicators: false) {
                    VStack(spacing: 12) {
                        FrostedCard(padding: 12, radius: 26) {
                            VStack(spacing: 2) {
                                ToggleRow(icon: "music.note", title: "音乐", subtitle: "原创合成配乐 · 大厅与对局自动切换", tint: Color(hex: 0xD84F9A), isOn: Binding(
                                    get: { app.musicEnabled },
                                    set: { v in app.setMusicEnabled(v); if v { Haptics.tap() } }
                                ))
                                Divider().overlay(Color(hex: 0xEEE7FA)).padding(.horizontal, 8)
                                ToggleRow(icon: "speaker.wave.2.fill", title: "音效", subtitle: "消除、特殊棋子、倒带、冻结与结算的合成音效", tint: Color(hex: 0x6C57E8), isOn: Binding(
                                    get: { app.profile?.settings.soundOn ?? true },
                                    set: { v in app.updateSetting(sound: v); if v { Haptics.tap() } }
                                ))
                                Divider().overlay(Color(hex: 0xEEE7FA)).padding(.horizontal, 8)
                                ToggleRow(icon: "iphone.radiowaves.left.and.right", title: "触感反馈", subtitle: "交换、破锁、倒带和结算的震动", tint: Color(hex: 0xE38B12), isOn: Binding(
                                    get: { app.profile?.settings.hapticsOn ?? true },
                                    set: { v in app.updateSetting(haptics: v) }
                                ))
                                Divider().overlay(Color(hex: 0xEEE7FA)).padding(.horizontal, 8)
                                ToggleRow(icon: "sparkles", title: "智能节奏 AURA", subtitle: "根据最近战绩在有限范围内调整目标分、步数、倒计时与锁耐久", tint: Color(hex: 0x0FAE9D), isOn: Binding(
                                    get: { app.profile?.settings.adaptiveOn ?? true },
                                    set: { v in app.updateSetting(adaptive: v) }
                                ))
                            }
                        }
                        FrostedCard(padding: 16, radius: 26) {
                            VStack(alignment: .leading, spacing: 10) {
                                HStack(spacing: 8) {
                                    Image(systemName: "person.crop.circle.fill")
                                        .font(.system(size: 22, weight: .bold))
                                        .foregroundStyle(Color(hex: 0x6C57E8))
                                    VStack(alignment: .leading, spacing: 1) {
                                        Text("本机档案")
                                            .font(.game(15, .black))
                                            .foregroundStyle(Color.ink)
                                        Text("\(app.profile?.name ?? "时之旅人") · \(app.profile?.email ?? "未填写邮箱")")
                                            .font(.game(10.5, .heavy))
                                            .foregroundStyle(Color.inkSoft)
                                    }
                                    Spacer()
                                }
                                Text("当前为离线单机版：没有云端账号或真实登录服务器，档案、进度与节奏记录仅保存在本机。卸载应用或退出档案会清除这些数据。")
                                    .font(.game(11.2, .semibold))
                                    .foregroundStyle(Color(hex: 0x574E80))
                                    .lineSpacing(2.5)
                                Button(action: {
                                    Haptics.tap()
                                    confirmLogout = true
                                }) {
                                    HStack(spacing: 5) {
                                        Image(systemName: "rectangle.portrait.and.arrow.right")
                                        Text("退出并清除本机档案")
                                    }
                                    .font(.game(13, .heavy))
                                    .foregroundStyle(Color(hex: 0xC33755))
                                    .frame(maxWidth: .infinity)
                                    .frame(height: 40)
                                    .background(RoundedRectangle(cornerRadius: 14).fill(Color(hex: 0xFFECF1)).overlay(RoundedRectangle(cornerRadius: 14).stroke(Color(hex: 0xFFD0DC), lineWidth: 1)))
                                }
                                .buttonStyle(PressableButtonStyle())
                            }
                        }
                        FrostedCard(padding: 16, radius: 26) {
                            VStack(alignment: .leading, spacing: 7) {
                                Text("关于《倒带三消》")
                                    .font(.game(15, .black))
                                    .foregroundStyle(Color.ink)
                                Text("版本 2.0.0 · 原生 iOS 重制版 · \(LevelGuide.playable.count) 关 / \(LevelGuide.chapterCount) 章")
                                    .font(.game(11.5, .heavy))
                                    .foregroundStyle(Color(hex: 0x5D4CC6))
                                Text("玩法原创：时间倒带、裂缝冻结、时间锁、时间晶体、四种特殊棋子（火箭、TNT、螺旋桨、光球）与两两组合技。画面宝石、宫殿、时钟精灵均为程序化原创绘制，音效为实时合成，不含第三方美术素材。本作与 Royal Match 官方无关，仅以同类高品质休闲体验为设计目标。")
                                    .font(.game(11, .semibold))
                                    .foregroundStyle(Color(hex: 0x574E80))
                                    .lineSpacing(2.5)
                            }
                        }
                        Spacer(minLength: 30)
                    }
                    .padding(.horizontal, 16)
                    .padding(.top, 4)
                }
            }
        }
        .alert("退出当前本机档案？", isPresented: $confirmLogout) {
            Button("取消", role: .cancel) {}
            Button("退出并清除进度", role: .destructive) {
                dismiss()
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) { app.logout() }
            }
        } message: {
            Text("本版本没有云端存档，退出将清除本机进度与节奏记录。")
        }
    }
}

struct ToggleRow: View {
    let icon: String
    let title: String
    let subtitle: String
    let tint: Color
    @Binding var isOn: Bool
    var body: some View {
        HStack(spacing: 10) {
            ZStack {
                Circle().fill(tint.opacity(0.14))
                Image(systemName: icon)
                    .font(.system(size: 14, weight: .black))
                    .foregroundStyle(tint)
            }
            .frame(width: 36, height: 36)
            VStack(alignment: .leading, spacing: 1) {
                Text(title).font(.game(14.5, .black)).foregroundStyle(Color.ink)
                Text(subtitle)
                    .font(.game(10.2, .heavy))
                    .foregroundStyle(Color.inkSoft)
                    .fixedSize(horizontal: false, vertical: true)
            }
            Spacer(minLength: 4)
            Toggle("", isOn: $isOn)
                .labelsHidden()
                .tint(Color(hex: 0x6D55EE))
                .scaleEffect(0.86)
        }
        .padding(.horizontal, 4)
        .padding(.vertical, 7)
        .frame(minHeight: 58)
    }
}

// MARK: - Help

struct HelpView: View {
    @Environment(\.dismiss) private var dismiss
    private let entries: [(String, String, String, Color)] = [
        ("hand.draw.fill", "交换与消除", "拖动或点击两颗相邻宝石交换。横向或纵向三颗同色即可消除；连锁会提高倍率。", Color(hex: 0x6C57E8)),
        ("arrow.uturn.backward.circle.fill", "倒带 · 分支", "花 1 枚时砂回到上一步：棋盘（包括特殊棋子）、分数、步数一起回退。倒带不是免费撤销——它是资源，也是改写时间线的机会。", Color(hex: 0xE38B12)),
        ("bolt.fill", "连续倒带 · 时间裂缝", "连续倒带会在棋盘上叠加裂缝：第 1 次 1 道、第 2 次 2 道、第 3 次 3 道。走出一手有效交换后连倒计数重置；裂缝不会自己消失。", Color(hex: 0xE054A6)),
        ("snowflake", "裂缝 · 时间冻结", "消除带裂缝的宝石，时间立即冻结 3 秒。倒计时内可以自由交换、不消耗步数、不进入历史快照；冻结期间手动触发的特殊棋子也不扣步。抓紧时间制造连锁。", Color(hex: 0x189FDD)),
        ("lock.fill", "时间锁", "锁住的宝石不能交换、不参与消除，还会把连线截断。消除它上下左右相邻的宝石会震裂锁；1–2 层后锁碎掉并 +80 分。分数达标还不够，必须清除全部时间锁。", Color(hex: 0x5B54D8)),
        ("timer", "倒计时锁", "红色倒计时锁每走一步数字减 1；归零时锁自行崩解并留下 2 道裂缝。可以等它归零，也可以主动震碎它。开局前留意「本关机制」里的提示。", Color(hex: 0xE64E5E)),
        ("hourglass", "时间晶体 · 时砂补给", "有的关卡要求收集时间晶体，数量见开局目标与顶部 HUD 的晶体计数。每生成 1 枚特殊棋子（四连、2×2、L/T 交叉、五连）都会补充 1 枚时砂，上限 9；倒带需要消耗时砂。", Color(hex: 0xD58A14)),
        ("sparkles", "特殊棋子 · 生成", "凑出更大的形状：四连 → 火箭，2×2 → 螺旋桨，L/T 交叉 → TNT，五连 → 光球。特殊棋子保留颜色，仍可参与同色三消；再点一次即可引爆（消耗 1 步）。", Color(hex: 0xE8457A)),
        ("arrow.right.circle.fill", "火箭 · 清除整行 / 整列", "横向四连生成横向火箭，竖向四连生成竖向火箭；引爆时清除整个横行或纵列，箭头朝向就是发射方向。", Color(hex: 0xE8457A)),
        ("flame.fill", "TNT · 5×5 爆破", "同色的 L 形或 T 形交叉生成 TNT；在自身位置引爆，清除周围 5×5 范围，被其他特效波及也会连锁引爆。", Color(hex: 0xE08A12)),
        ("wind", "螺旋桨 · 定向 3×3", "同色 2×2 方块生成螺旋桨；飞向棋盘上的一个目标，清除目标周围 3×3，优先选择时间锁附近的目标。", Color(hex: 0x1C9FE0)),
        ("sun.max.fill", "光球 · 全色汲取", "五连或更长直线生成光球。引爆时清除盘面上数量最多的普通颜色；与普通宝石交换则清除该颜色的所有普通宝石。", Color(hex: 0x8A5CF0)),
        ("link", "两两组合 · 组合技", "把两枚相邻的特殊棋子互换即可触发组合技：火箭+火箭 十字爆破、TNT+TNT 双重震爆、火箭+TNT 轨道轰炸、螺旋桨+螺旋桨 双旋风暴、螺旋桨+火箭 搭载火箭·十字风暴、螺旋桨+TNT 搭载 TNT·轰炸风暴、光球+特殊棋子 光能共鸣、光球+光球 时空奇点、光球+普通宝石 光能汲取。正常消耗 1 步，冻结期间不扣步。", Color(hex: 0x5B35C8)),
        ("shuffle", "道具：洗牌 / 清列 / 清行", "每关各 1 次。洗牌：重排所有未锁宝石，不耗步数。清列 / 清行：点道具，再点棋盘任意一格，清除它所在的整列 / 整行，消耗 1 步并震裂线上的锁。再次点道具可取消。", Color(hex: 0x159C85)),
        ("chart.line.uptrend.xyaxis", "智能节奏 AURA", "端侧原生自适应难度：根据最近战绩动态调整目标分（±14%）、步数（±3）、倒计时锁（±2 秒），大师档最多强化一把锁的耐久；两连败会主动松绑，三连胜会小幅加码。所有计算仅在设备上进行，可在设置中关闭。", Color(hex: 0x4468D8))
    ]

    var body: some View {
        ZStack {
            ZStack {
                TimeBackdrop(bright: true)
                Color(hex: 0xFFF7EC).opacity(0.93).ignoresSafeArea()
            }
            VStack(spacing: 0) {
                HStack(spacing: 8) {
                    ClockMascot(size: 56, mood: .happy)
                    VStack(alignment: .leading, spacing: 1) {
                        Text("玩法 / 机制")
                            .font(.game(26, .black))
                            .foregroundStyle(Color.ink)
                        Text("跟嘀嗒把每一段时间都玩明白")
                            .font(.game(11.5, .heavy))
                            .foregroundStyle(Color.inkSoft)
                    }
                    Spacer()
                    RoundIconButton(icon: "xmark", size: 40, bg: [Color(hex: 0xFFD7A2), Color(hex: 0xFFB16B)], depth: Color(hex: 0xB76118), tint: Color(hex: 0x6B2A00)) { dismiss() }
                }
                .padding(.horizontal, 18)
                .padding(.top, 16)
                .padding(.bottom, 10)
                ScrollView(showsIndicators: false) {
                    VStack(spacing: 8) {
                        specialGuideCard
                        ForEach(Array(entries.enumerated()), id: \.offset) { idx, entry in
                            HStack(alignment: .top, spacing: 10) {
                                ZStack {
                                    RoundedRectangle(cornerRadius: 12, style: .continuous)
                                        .fill(entry.3.opacity(0.13))
                                    Image(systemName: entry.0)
                                        .font(.system(size: 15, weight: .black))
                                        .foregroundStyle(entry.3)
                                }
                                .frame(width: 36, height: 36)
                                VStack(alignment: .leading, spacing: 3) {
                                    HStack(spacing: 5) {
                                        Text(String(format: "%02d", idx + 1))
                                            .font(.game(10, .black))
                                            .foregroundStyle(entry.3)
                                        Text(entry.1)
                                            .font(.game(14.5, .black))
                                            .foregroundStyle(Color.ink)
                                    }
                                    Text(entry.2)
                                        .font(.game(11.5, .semibold))
                                        .foregroundStyle(Color(hex: 0x4D4577))
                                        .lineSpacing(2.4)
                                        .fixedSize(horizontal: false, vertical: true)
                                }
                                Spacer(minLength: 0)
                            }
                            .padding(12)
                            .background(
                                RoundedRectangle(cornerRadius: 21, style: .continuous)
                                    .fill(LinearGradient(colors: [.white, Color(hex: 0xFFF8EE)], startPoint: .top, endPoint: .bottom))
                                    .overlay(RoundedRectangle(cornerRadius: 21, style: .continuous).stroke(.white, lineWidth: 1.3))
                                    .shadow(color: Color(hex: 0x1B2260).opacity(0.12), radius: 7, y: 4)
                            )
                        }
                        Spacer(minLength: 26)
                    }
                    .padding(.horizontal, 14)
                }
                .safeAreaInset(edge: .bottom) {
                    GoldButton(title: "回到时间线", icon: "arrow.left.circle.fill", height: 50, fontSize: 18) { dismiss() }
                        .padding(.horizontal, 22)
                        .padding(.vertical, 8)
                        .background(LinearGradient(colors: [Color(hex: 0xFFF7EC).opacity(0), Color(hex: 0xFFF7EC), Color(hex: 0xFFF7EC)], startPoint: .top, endPoint: .bottom))
                }
            }
        }
    }

    // MARK: - Special pieces quick reference

    private var specialGuideCard: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(spacing: 6) {
                ZStack {
                    RoundedRectangle(cornerRadius: 8, style: .continuous)
                        .fill(LinearGradient(colors: [Color(hex: 0xFFB55C), Color(hex: 0xF07B2C)], startPoint: .top, endPoint: .bottom))
                    Image(systemName: "sparkles")
                        .font(.system(size: 11, weight: .black))
                        .foregroundStyle(.white)
                }
                .frame(width: 24, height: 24)
                Text("四种特殊棋子")
                    .font(.game(15, .black))
                    .foregroundStyle(Color.ink)
                Spacer(minLength: 4)
                Text("特殊棋子可参与同色三消")
                    .font(.game(9.3, .heavy))
                    .foregroundStyle(Color(hex: 0x8A6A32))
                    .lineLimit(1)
                    .minimumScaleFactor(0.75)
            }
            HStack(alignment: .top, spacing: 6) {
                ForEach(SpecialGuide.items) { item in
                    VStack(spacing: 4) {
                        SpecialBadge(item: item, size: 40)
                        Text(item.name)
                            .font(.game(12, .black))
                            .foregroundStyle(Color.ink)
                        Text(item.rule)
                            .font(.game(9.2, .heavy))
                            .foregroundStyle(item.color)
                            .lineLimit(1)
                            .minimumScaleFactor(0.7)
                    }
                    .padding(.vertical, 8)
                    .padding(.horizontal, 2)
                    .frame(maxWidth: .infinity)
                    .background(
                        RoundedRectangle(cornerRadius: 15, style: .continuous)
                            .fill(item.color.opacity(0.08))
                            .overlay(RoundedRectangle(cornerRadius: 15, style: .continuous).stroke(item.color.opacity(0.22), lineWidth: 1))
                    )
                }
            }
            Text(SpecialGuide.useTip)
                .font(.game(10.3, .heavy))
                .foregroundStyle(Color(hex: 0x6A5A3A))
                .lineSpacing(1.8)
                .fixedSize(horizontal: false, vertical: true)
        }
        .padding(12)
        .background(
            RoundedRectangle(cornerRadius: 22, style: .continuous)
                .fill(LinearGradient(colors: [Color(hex: 0xFFF9EC), Color(hex: 0xFFF0D6)], startPoint: .top, endPoint: .bottom))
                .overlay(RoundedRectangle(cornerRadius: 22, style: .continuous).stroke(Color(hex: 0xFFE0AE), lineWidth: 1.3))
                .shadow(color: Color(hex: 0x1B2260).opacity(0.12), radius: 7, y: 4)
        )
    }
}
