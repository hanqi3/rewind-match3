import SwiftUI

// MARK: - Dynamic adventure catalog
//
// Every chapter / total / progress range shown in the UI is derived from
// `Levels.all` so the views automatically adapt when the engine ships more
// chapters or levels (currently ~45 levels / 5 chapters).

enum LevelGuide {
    /// All levels exactly as the engine defines them (tutorial + chapters).
    static var all: [LevelDefinition] { Levels.all }

    /// Levels that belong to the adventure chapters (tutorial excluded).
    static var playable: [LevelDefinition] { Levels.all.filter { !$0.tutorial } }

    /// Chapters that actually contain playable levels, ascending.
    static var chapterNumbers: [Int] {
        Array(Set(playable.map { $0.chapter })).sorted()
    }

    static var chapterCount: Int { chapterNumbers.count }

    static var totalPossibleStars: Int { max(1, playable.count * 3) }

    static var finalPlayableID: Int { playable.map { $0.id }.max() ?? 0 }

    static var tutorialLevel: LevelDefinition? {
        Levels.all.first { $0.tutorial } ?? Levels.all.first
    }

    static func level(_ id: Int) -> LevelDefinition? {
        Levels.all.first { $0.id == id }
    }

    static func levels(in chapter: Int) -> [LevelDefinition] {
        Levels.all.filter { !$0.tutorial && $0.chapter == chapter }.sorted { $0.id < $1.id }
    }

    static func chapterName(_ chapter: Int) -> String {
        levels(in: chapter).first?.chapterName ?? (chapter == 0 ? "序章" : "第 \(chapter) 章")
    }

    static func chapterTitle(for level: LevelDefinition) -> String {
        if level.chapter == 0 { return "序章 · \(level.name)" }
        return "第 \(level.chapter) 章 · \(level.chapterName)"
    }

    static func isCompleted(_ level: LevelDefinition, _ profile: PlayerProfile) -> Bool {
        (profile.progress[level.id]?.wins ?? 0) > 0
    }

    static func completedCount(_ profile: PlayerProfile) -> Int {
        playable.filter { isCompleted($0, profile) }.count
    }

    static var allCompleted: (PlayerProfile) -> Bool {
        { profile in
            let list = playable
            return !list.isEmpty && list.allSatisfy { isCompleted($0, profile) }
        }
    }

    /// The next level the player should play. Prefers the model's `nextLevelID`
    /// when it still points at an unfinished level, otherwise falls back to the
    /// first unfinished playable level, then to the last playable level.
    static func recommended(for profile: PlayerProfile) -> LevelDefinition {
        let list = Levels.all
        let cur = list.first { $0.id == profile.nextLevelID && !$0.tutorial }
        if let c = cur, !isCompleted(c, profile) { return c }
        if let pending = playable.first(where: { !isCompleted($0, profile) }) { return pending }
        if let c = cur { return c }
        if let last = playable.last { return last }
        return list.last ?? list[0]
    }

    /// Next playable level after `id` (by level number), or nil at the end.
    static func nextLevel(after id: Int) -> LevelDefinition? {
        playable.filter { $0.id > id }.sorted { $0.id < $1.id }.first
    }

    static func isUnlocked(_ level: LevelDefinition, _ profile: PlayerProfile) -> Bool {
        if level.tutorial { return true }
        if isCompleted(level, profile) { return true }
        // `unlockedMax` is derived from `Levels.lastID`, so it scales with the engine.
        // Also honour the recommendation so an out-of-order profile never locks the CTA target.
        return level.id <= max(profile.unlockedMax, recommended(for: profile).id)
    }

    /// (completed, total, stars, maxStars) for one chapter.
    static func chapterProgress(_ chapter: Int, _ profile: PlayerProfile) -> (done: Int, total: Int, stars: Int, maxStars: Int) {
        let list = levels(in: chapter)
        let done = list.filter { isCompleted($0, profile) }.count
        let stars = list.reduce(0) { $0 + (profile.progress[$1.id]?.stars ?? 0) }
        return (done, list.count, stars, list.count * 3)
    }
}

struct MainView: View {
    @EnvironmentObject private var app: AppModel
    @Namespace private var tabSpace

    var body: some View {
        ZStack(alignment: .bottom) {
            Group {
                switch app.tab {
                case .home: HomeView()
                case .map: MapView()
                case .profile: ProfileView()
                }
            }
            .transition(.asymmetric(insertion: .opacity.combined(with: .offset(y: 10)), removal: .opacity))
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .animation(.easeInOut(duration: 0.22), value: app.tab)

            TabBar(namespace: tabSpace)
                .padding(.horizontal, 14)
                .padding(.bottom, 2)
                .zIndex(20)

            if app.pendingTutorialPrompt {
                TutorialPromptOverlay()
                    .zIndex(45)
                    .transition(.opacity.combined(with: .scale(scale: 1.03)))
            }
        }
    }
}

struct TabBar: View {
    @EnvironmentObject private var app: AppModel
    var namespace: Namespace.ID? = nil

    var body: some View {
        HStack(spacing: 2) {
            ForEach(MainTab.allCases) { tab in
                tabButton(tab)
            }
        }
        .padding(6)
        .background(
            RoundedRectangle(cornerRadius: 27, style: .continuous)
                .fill(LinearGradient(colors: [Color(hex: 0xFFFFFF).opacity(0.98), Color(hex: 0xFFF6E8).opacity(0.97)], startPoint: .top, endPoint: .bottom))
                .overlay(RoundedRectangle(cornerRadius: 27, style: .continuous).stroke(LinearGradient(colors: [.white, Color(hex: 0xFFE29A)], startPoint: .top, endPoint: .bottom), lineWidth: 1.8))
                .shadow(color: Color(hex: 0x101D62).opacity(0.28), radius: 12, y: 6)
        )
    }

    @ViewBuilder
    private func tabButton(_ tab: MainTab) -> some View {
        let selected = app.tab == tab
        Button(action: {
            Haptics.tap()
            withAnimation(.spring(response: 0.32, dampingFraction: 0.78)) { app.tab = tab }
        }) {
            VStack(spacing: 2) {
                Image(systemName: tab.icon)
                    .font(.system(size: 18, weight: .black))
                    .scaleEffect(selected ? 1.08 : 1)
                Text(tab.title)
                    .font(.game(10.5, .heavy))
            }
            .foregroundStyle(selected ? Color.white : Color(hex: 0x736B9A))
            .frame(maxWidth: .infinity)
            .frame(height: 50)
            .background(
                Group {
                    if selected {
                        RoundedRectangle(cornerRadius: 19, style: .continuous)
                            .fill(LinearGradient(colors: [Color(hex: 0x8A6BFF), Color(hex: 0x5541DB)], startPoint: .top, endPoint: .bottom))
                            .overlay(RoundedRectangle(cornerRadius: 19, style: .continuous).stroke(.white.opacity(0.55), lineWidth: 1.2))
                            .overlay(alignment: .top) {
                                Capsule().fill(.white.opacity(0.3)).frame(height: 1.5).padding(.horizontal, 26).padding(.top, 3)
                            }
                            .shadow(color: Color(hex: 0x3D2AB8).opacity(0.38), radius: 4, y: 3)
                    }
                }
            )
        }
        .buttonStyle(PressableButtonStyle())
    }
}

struct HomeView: View {
    @EnvironmentObject private var app: AppModel
    @State private var float = false
    @State private var shine = false

    private var profile: PlayerProfile { app.profile ?? PlayerProfile(name: "时之旅人", email: "") }
    private var level: LevelDefinition { LevelGuide.recommended(for: profile) }
    private var diff: DifficultyProfile {
        AdaptiveDifficulty.adjusted(level, state: profile.adaptive, enabled: profile.settings.adaptiveOn)
    }

    private var chapterStat: (done: Int, total: Int, stars: Int, maxStars: Int) {
        LevelGuide.chapterProgress(level.chapter, profile)
    }

    private var allDone: Bool { LevelGuide.allCompleted(profile) }

    private var ctaTitle: String {
        if level.tutorial { return "开始校准" }
        if profile.progress.isEmpty && level.id == 1 { return "开始第一关" }
        if allDone { return "重温第 \(level.id) 关" }
        return "继续第 \(level.id) 关"
    }

    private var statusLine: String {
        if allDone { return "全部通关 · 自由重温" }
        if profile.progress.values.contains(where: { $0.wins > 0 }) { return "继续冒险" }
        return "新的时间旅程"
    }

    var body: some View {
        ZStack {
            TimeBackdrop(bright: true)
            LinearGradient(colors: [Color(hex: 0xFFE9A8).opacity(0.12), .clear, Color(hex: 0x9BF3FF).opacity(0.24)], startPoint: .top, endPoint: .bottom)
                .ignoresSafeArea()
            ScrollView(showsIndicators: false) {
                VStack(spacing: 8) {
                    homeHUD
                    heroScene
                    progressCard
                    quickActions
                    Spacer(minLength: 92)
                }
                .padding(.horizontal, 12)
                .padding(.top, 4)
            }
        }
        .onAppear {
            withAnimation(.easeInOut(duration: 2.4).repeatForever(autoreverses: true)) { float = true }
            withAnimation(.easeInOut(duration: 3.2).repeatForever(autoreverses: false)) { shine = true }
        }
    }

    private var homeHUD: some View {
        HStack(spacing: 7) {
            ZStack {
                Circle()
                    .fill(LinearGradient(colors: [Color(hex: 0xFFE982), Color(hex: 0xFFB62E)], startPoint: .topLeading, endPoint: .bottomTrailing))
                    .overlay(Circle().stroke(.white, lineWidth: 2))
                Text(String(profile.name.prefix(1)))
                    .font(.game(19, .black))
                    .foregroundStyle(Color(hex: 0x7A3E00))
            }
            .frame(width: 40, height: 40)
            .shadow(color: Color(hex: 0x5D2A00).opacity(0.3), radius: 3, y: 2)
            VStack(alignment: .leading, spacing: 1) {
                Text(profile.name)
                    .font(.game(15, .black))
                    .foregroundStyle(.white)
                    .shadow(color: Color(hex: 0x0B2670).opacity(0.6), radius: 1.5, y: 1.5)
                    .lineLimit(1)
                HStack(spacing: 3) {
                    Image(systemName: "star.fill")
                        .font(.system(size: 9, weight: .black))
                        .foregroundStyle(Color(hex: 0xFFE36E))
                    Text("\(profile.totalStars) 星 · \(level.tutorial ? "序章" : "第 \(level.chapter) 章")")
                        .font(.game(10.5, .heavy))
                        .foregroundStyle(.white.opacity(0.92))
                }
                .shadow(color: .black.opacity(0.4), radius: 1, y: 1)
            }
            Spacer(minLength: 2)
            CoinBadge(amount: profile.coins)
            RoundIconButton(icon: "questionmark", size: 35, bg: [Color(hex: 0x7C97FF), Color(hex: 0x4B5FE0)], depth: Color(hex: 0x26338F)) {
                app.showHelp = true
            }
            RoundIconButton(icon: "gearshape.fill", size: 35, bg: [Color(hex: 0x8FA0FF), Color(hex: 0x5163E6)], depth: Color(hex: 0x26338F)) {
                app.showSettings = true
            }
        }
        .frame(height: 46)
    }

    private var heroScene: some View {
        // 所有装饰层都挂在卡片（RoundedRectangle）的 overlay 上，
        // 不参与父级尺寸计算：否则 300pt 高的扫光、270pt 的光晕会把 252pt 的 ZStack
        // 撑高到 300pt 并在槽位里上下溢出，覆盖首页顶栏。
        RoundedRectangle(cornerRadius: 30, style: .continuous)
            .fill(
                LinearGradient(colors: [Color(hex: 0x6FE1FF).opacity(0.55), Color(hex: 0xD7F6FF).opacity(0.32), Color(hex: 0xFFE6F5).opacity(0.35)], startPoint: .top, endPoint: .bottom)
            )
            .overlay(alignment: .topLeading) {
                // soft sun glint in the corner
                Circle()
                    .fill(RadialGradient(colors: [Color.white.opacity(0.65), .clear], center: .center, startRadius: 2, endRadius: 90))
                    .frame(width: 180, height: 180)
                    .offset(x: -40, y: -70)
                    .allowsHitTesting(false)
            }
            .overlay {
                // radial sun burst behind palace
                Circle()
                    .fill(RadialGradient(colors: [Color.white.opacity(float ? 0.66 : 0.48), .clear], center: .center, startRadius: 4, endRadius: 135))
                    .frame(width: 270, height: 270)
                    .offset(y: -12)
                    .animation(.easeInOut(duration: 2.4).repeatForever(autoreverses: true), value: float)
                    .allowsHitTesting(false)
            }
            .overlay {
                PalaceScene()
                    .frame(width: 335)
                    .offset(y: 4)
                    .shadow(color: Color(hex: 0x1A3D96).opacity(0.22), radius: 12, y: 8)
            }
            .overlay {
                // foreground gems
                Image(uiImage: GemPainter.shared.image(type: 2))
                    .resizable().interpolation(.high)
                    .frame(width: 40, height: 40)
                    .rotationEffect(.degrees(-14))
                    .offset(x: -146, y: float ? 62 : 74)
                    .shadow(color: .black.opacity(0.2), radius: 4, y: 3)
            }
            .overlay {
                Image(uiImage: GemPainter.shared.image(type: 0))
                    .resizable().interpolation(.high)
                    .frame(width: 34, height: 34)
                    .rotationEffect(.degrees(12))
                    .offset(x: 152, y: float ? 70 : 58)
                    .shadow(color: .black.opacity(0.2), radius: 4, y: 3)
            }
            .overlay {
                // moving light sweep across the hero card
                LinearGradient(colors: [.clear, .white.opacity(0.32), .clear], startPoint: .leading, endPoint: .trailing)
                    .frame(width: 110, height: 300)
                    .rotationEffect(.degrees(18))
                    .offset(x: shine ? 240 : -240)
                    .blendMode(.plusLighter)
                    .allowsHitTesting(false)
            }
            .clipShape(RoundedRectangle(cornerRadius: 30, style: .continuous))
            .shadow(color: Color(hex: 0x0B256D).opacity(0.26), radius: 14, y: 8)
            .overlay {
                RoundedRectangle(cornerRadius: 30, style: .continuous)
                    .stroke(LinearGradient(colors: [Color(hex: 0xFFF3B0), Color(hex: 0xFFC43C), Color(hex: 0xE98B11)], startPoint: .topLeading, endPoint: .bottomTrailing), lineWidth: 3)
            }
            .overlay {
                RoundedRectangle(cornerRadius: 26, style: .continuous)
                    .stroke(.white.opacity(0.45), lineWidth: 1.2)
                    .padding(5)
            }
            .overlay {
                VStack {
                    HStack(alignment: .top) {
                        HStack(spacing: 4) {
                            Image(systemName: "bookmark.fill")
                                .font(.system(size: 9, weight: .black))
                                .foregroundStyle(Color(hex: 0xFFE36E))
                            Text(LevelGuide.chapterTitle(for: level))
                                .font(.game(11, .heavy))
                                .foregroundStyle(.white)
                                .lineLimit(1)
                                .minimumScaleFactor(0.8)
                        }
                        .padding(.horizontal, 10)
                        .frame(height: 27)
                        .background(Capsule().fill(Color(hex: 0x1E2A86).opacity(0.86)).overlay(Capsule().stroke(.white.opacity(0.35), lineWidth: 1)))
                        Spacer(minLength: 4)
                        HStack(spacing: 4) {
                            Image(systemName: "star.fill")
                                .font(.system(size: 10, weight: .black))
                                .foregroundStyle(Color(hex: 0xFFE36E))
                            Text("\(profile.totalStars) / \(LevelGuide.totalPossibleStars)")
                                .font(.game(11.5, .black))
                                .foregroundStyle(.white)
                                .contentTransition(.numericText())
                        }
                        .padding(.horizontal, 10)
                        .frame(height: 27)
                        .background(Capsule().fill(Color(hex: 0x1E2A86).opacity(0.86)).overlay(Capsule().stroke(.white.opacity(0.35), lineWidth: 1)))
                    }
                    Spacer(minLength: 0)
                    HStack(spacing: 5) {
                        SparkleShape().fill(Color(hex: 0xFFE36E)).frame(width: 11, height: 11)
                        Text("时砂王庭 · 让每一步都闪闪发光")
                            .font(.game(11.5, .heavy))
                            .foregroundStyle(Color(hex: 0x263270))
                            .lineLimit(1)
                            .minimumScaleFactor(0.8)
                        SparkleShape().fill(Color(hex: 0xFFE36E)).frame(width: 11, height: 11)
                    }
                    .padding(.horizontal, 14)
                    .frame(height: 29)
                    .background(Capsule().fill(.white.opacity(0.88)).overlay(Capsule().stroke(Color(hex: 0xFFE184), lineWidth: 1.2)))
                    .shadow(color: Color(hex: 0x1A2D7A).opacity(0.18), radius: 5, y: 3)
                }
                .padding(11)
            }
            .frame(height: 252)
    }

    private var progressCard: some View {
        FrostedCard(padding: 12, radius: 26) {
            VStack(spacing: 10) {
                HStack(spacing: 11) {
                    ZStack {
                        Circle()
                            .fill(LinearGradient(colors: [Color(hex: 0x8D73FF), Color(hex: 0x4B3AD6)], startPoint: .topLeading, endPoint: .bottomTrailing))
                            .overlay(Circle().stroke(LinearGradient(colors: [Color(hex: 0xFFF0A1), Color(hex: 0xFFB62E)], startPoint: .top, endPoint: .bottom), lineWidth: 3))
                            .shadow(color: Color(hex: 0x36258F).opacity(0.35), radius: 3, y: 3)
                        VStack(spacing: -2) {
                            Text(level.tutorial ? "序" : "第").font(.game(10, .heavy)).foregroundStyle(.white.opacity(0.85))
                            Text(level.tutorial ? "章" : "\(level.id)").font(.game(22, .black)).foregroundStyle(.white)
                                .lineLimit(1)
                                .minimumScaleFactor(0.6)
                        }
                    }
                    .frame(width: 57, height: 57)
                    VStack(alignment: .leading, spacing: 2) {
                        Text(statusLine)
                            .font(.game(11, .heavy))
                            .foregroundStyle(Color(hex: 0x7A70A8))
                        Text("\(level.name)")
                            .font(.game(20, .black))
                            .foregroundStyle(Color.ink)
                            .lineLimit(1)
                            .minimumScaleFactor(0.8)
                        HStack(spacing: 3) {
                            ForEach(1...3, id: \.self) { s in
                                Image(systemName: "star.fill")
                                    .font(.system(size: 11, weight: .bold))
                                    .foregroundStyle(s <= profile.stars(for: level.id) ? Color(hex: 0xFFB82E) : Color(hex: 0xD8D0E8))
                            }
                            Text("目标 \(diff.target)")
                                .font(.game(10.5, .heavy))
                                .foregroundStyle(Color.inkSoft)
                                .padding(.leading, 3)
                        }
                    }
                    Spacer(minLength: 0)
                    VStack(alignment: .trailing, spacing: 3) {
                        HStack(spacing: 3) {
                            Image(systemName: diff.isAdaptive ? diff.icon : "equal.circle.fill")
                                .font(.system(size: 9, weight: .black))
                            Text(diff.isAdaptive ? "智能节奏" : "标准节奏")
                                .font(.game(9.5, .heavy))
                        }
                        .foregroundStyle(Color(hex: 0x5B45D8))
                        .padding(.horizontal, 7)
                        .padding(.vertical, 4)
                        .background(Capsule().fill(Color(hex: 0xEEE8FF)))
                        Text(diff.label)
                            .font(.game(11, .black))
                            .foregroundStyle(Color(hex: 0x42338F))
                    }
                }
                // chapter + overall progress
                VStack(spacing: 5) {
                    HStack(spacing: 6) {
                        Text(level.chapter == 0 ? "序章" : "第 \(level.chapter) 章 · \(LevelGuide.chapterName(level.chapter))")
                            .font(.game(10.5, .heavy))
                            .foregroundStyle(Color(hex: 0x5B45D8))
                            .lineLimit(1)
                        Spacer(minLength: 4)
                        Text("本章 \(chapterStat.done)/\(chapterStat.total) · 全 \(LevelGuide.completedCount(profile))/\(LevelGuide.playable.count)")
                            .font(.game(10, .heavy))
                            .foregroundStyle(Color(hex: 0x6B5EBA))
                            .lineLimit(1)
                            .minimumScaleFactor(0.8)
                    }
                    GeometryReader { g in
                        ZStack(alignment: .leading) {
                            Capsule().fill(Color(hex: 0xE9E2FA))
                            Capsule()
                                .fill(LinearGradient(colors: [Color(hex: 0x6EE7FF), Color(hex: 0x7C63F5), Color(hex: 0xFF7ABC)], startPoint: .leading, endPoint: .trailing))
                                .frame(width: max(8, g.size.width * chapterRatio))
                                .animation(.spring(response: 0.5, dampingFraction: 0.82), value: chapterStat.done)
                        }
                    }
                    .frame(height: 7)
                }
                GoldButton(title: ctaTitle, icon: "play.fill", height: 53, fontSize: 20) {
                    app.continueAdventure()
                }
            }
        }
    }

    private var chapterRatio: CGFloat {
        guard chapterStat.total > 0 else { return 0 }
        return CGFloat(chapterStat.done) / CGFloat(chapterStat.total)
    }

    private var quickActions: some View {
        HStack(spacing: 8) {
            ActionTile(icon: "graduationcap.fill", title: "新手教学", subtitle: "30 秒跟嘀嗒学会倒带", colors: [Color(hex: 0x55E6C1), Color(hex: 0x14B89A)], deep: Color(hex: 0x087C6A)) {
                app.startTutorial()
            }
            ActionTile(icon: "book.closed.fill", title: "玩法 & 道具", subtitle: "特殊棋子、连招与操作说明", colors: [Color(hex: 0xB39CFF), Color(hex: 0x6E58F0)], deep: Color(hex: 0x3C2BA8)) {
                app.showHelp = true
            }
        }
    }
}

struct ActionTile: View {
    let icon: String
    let title: String
    let subtitle: String
    let colors: [Color]
    let deep: Color
    let action: () -> Void
    var body: some View {
        Button(action: {
            Haptics.tap()
            action()
        }) {
            HStack(spacing: 8) {
                ZStack {
                    Circle()
                        .fill(LinearGradient(colors: colors, startPoint: .topLeading, endPoint: .bottomTrailing))
                        .overlay(Circle().stroke(.white.opacity(0.8), lineWidth: 1.4))
                    Image(systemName: icon)
                        .font(.system(size: 16, weight: .black))
                        .foregroundStyle(.white)
                }
                .frame(width: 36, height: 36)
                VStack(alignment: .leading, spacing: 1) {
                    Text(title)
                        .font(.game(13.5, .black))
                        .foregroundStyle(Color.ink)
                        .lineLimit(1)
                    Text(subtitle)
                        .font(.game(9.2, .heavy))
                        .foregroundStyle(Color.inkSoft)
                        .lineLimit(1)
                        .minimumScaleFactor(0.75)
                }
                Spacer(minLength: 0)
            }
            .padding(.horizontal, 9)
            .frame(maxWidth: .infinity)
            .frame(height: 58)
            .background(
                RoundedRectangle(cornerRadius: 20, style: .continuous)
                    .fill(LinearGradient(colors: [.white.opacity(0.97), Color(hex: 0xFFF7E9).opacity(0.96)], startPoint: .top, endPoint: .bottom))
                    .overlay(RoundedRectangle(cornerRadius: 20, style: .continuous).stroke(.white, lineWidth: 1.4))
                    .shadow(color: Color(hex: 0x102A70).opacity(0.18), radius: 6, y: 4)
            )
            .overlay(alignment: .bottom) {
                Capsule().fill(LinearGradient(colors: colors, startPoint: .leading, endPoint: .trailing)).frame(height: 3).padding(.horizontal, 16).padding(.bottom, 2).opacity(0.85)
            }
        }
        .buttonStyle(PressableButtonStyle())
    }
}

struct TutorialPromptOverlay: View {
    @EnvironmentObject private var app: AppModel
    @State private var appear = false
    var body: some View {
        ZStack {
            Color(hex: 0x121048).opacity(0.66).ignoresSafeArea()
            ScrollView(showsIndicators: false) {
                VStack(spacing: 10) {
                    ZStack {
                        Circle().fill(RadialGradient(colors: [Color(hex: 0xFFE88A).opacity(0.55), .clear], center: .center, startRadius: 6, endRadius: 80))
                            .frame(width: 132, height: 132)
                        ClockMascot(size: 92, mood: .happy)
                    }
                    .offset(y: -4)
                    Text("让嘀嗒带你熟悉时间魔法")
                        .font(.game(23, .black))
                        .foregroundStyle(Color.ink)
                        .multilineTextAlignment(.center)
                    Text("只要 30 秒，学会交换消除、倒带分支、裂缝冻结，再认识四种特殊棋子。")
                        .font(.game(12.8, .semibold))
                        .foregroundStyle(Color.inkSoft)
                        .multilineTextAlignment(.center)
                        .lineSpacing(2)
                    VStack(spacing: 7) {
                        promptStep(icon: "hand.draw.fill", title: "交换消除", detail: "滑动相邻宝石，凑齐三个同色", tint: Color(hex: 0x6B54E8))
                        promptStep(icon: "arrow.uturn.backward.circle.fill", title: "倒带分支", detail: "花 1 枚时砂回到上一步", tint: Color(hex: 0xE88A12))
                        promptStep(icon: "snowflake", title: "裂缝 & 时间锁", detail: "消裂缝冻结时间，震碎时间锁过关", tint: Color(hex: 0x159FE0))
                        promptStep(icon: "sparkles", title: "特殊棋子", detail: "四连火箭 · L/T 出 TNT · 2×2 螺旋桨 · 五连光球", tint: Color(hex: 0xE054A6))
                    }
                    .padding(.top, 2)
                    GoldButton(title: "先学 30 秒 · 开始校准", icon: "sparkles", height: 53, fontSize: 19) {
                        app.startTutorial()
                    }
                    .padding(.top, 4)
                    Button(action: {
                        Haptics.tap()
                        withAnimation(.spring(response: 0.3, dampingFraction: 0.84)) { app.pendingTutorialPrompt = false }
                    }) {
                        Text("不用了，直接闯关")
                            .font(.game(13.5, .heavy))
                            .foregroundStyle(Color(hex: 0x6255C8))
                            .frame(maxWidth: .infinity)
                            .frame(height: 34)
                    }
                    .buttonStyle(PressableButtonStyle())
                }
                .padding(20)
                .background(
                    RoundedRectangle(cornerRadius: 32, style: .continuous)
                        .fill(LinearGradient(colors: [.white, Color(hex: 0xFFF5E4)], startPoint: .top, endPoint: .bottom))
                        .overlay(RoundedRectangle(cornerRadius: 32, style: .continuous).stroke(LinearGradient(colors: [.white, Color(hex: 0xFFD76A)], startPoint: .top, endPoint: .bottom), lineWidth: 2.5))
                        .shadow(color: .black.opacity(0.35), radius: 24, y: 14)
                )
                .padding(.horizontal, 22)
                .padding(.vertical, 20)
                .scaleEffect(appear ? 1 : 0.9)
                .opacity(appear ? 1 : 0)
            }
        }
        .onAppear { withAnimation(.spring(response: 0.45, dampingFraction: 0.8)) { appear = true } }
    }

    private func promptStep(icon: String, title: String, detail: String, tint: Color) -> some View {
        HStack(spacing: 9) {
            ZStack {
                Circle().fill(tint.opacity(0.14))
                Image(systemName: icon)
                    .font(.system(size: 14, weight: .black))
                    .foregroundStyle(tint)
            }
            .frame(width: 32, height: 32)
            VStack(alignment: .leading, spacing: 0) {
                Text(title).font(.game(13.5, .black)).foregroundStyle(Color.ink)
                Text(detail)
                    .font(.game(10.8, .heavy))
                    .foregroundStyle(Color.inkSoft)
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
            }
            Spacer(minLength: 0)
            Image(systemName: "checkmark.circle.fill")
                .foregroundStyle(tint.opacity(0.5))
        }
        .padding(.horizontal, 10)
        .frame(height: 46)
        .background(RoundedRectangle(cornerRadius: 15, style: .continuous).fill(Color(hex: 0xF5F0FF)).overlay(RoundedRectangle(cornerRadius: 15, style: .continuous).stroke(Color(hex: 0xE8E0FA), lineWidth: 1)))
    }
}
