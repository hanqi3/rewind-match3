import SwiftUI

struct MainView: View {
    @EnvironmentObject private var app: AppModel

    var body: some View {
        ZStack(alignment: .bottom) {
            Group {
                switch app.tab {
                case .home: HomeView()
                case .map: MapView()
                case .profile: ProfileView()
                }
            }
            .transition(.opacity)
            .frame(maxWidth: .infinity, maxHeight: .infinity)

            TabBar()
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
    var body: some View {
        HStack(spacing: 2) {
            ForEach(MainTab.allCases) { tab in
                let selected = app.tab == tab
                Button(action: {
                    Haptics.tap()
                    withAnimation(.spring(response: 0.3, dampingFraction: 0.78)) { app.tab = tab }
                }) {
                    VStack(spacing: 2) {
                        Image(systemName: tab.icon)
                            .font(.system(size: 18, weight: .black))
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
                                    .shadow(color: Color(hex: 0x3D2AB8).opacity(0.38), radius: 4, y: 3)
                            }
                        }
                    )
                }
                .buttonStyle(PressableButtonStyle())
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
}

struct HomeView: View {
    @EnvironmentObject private var app: AppModel
    @State private var float = false

    private var profile: PlayerProfile { app.profile ?? PlayerProfile(name: "时之旅人", email: "") }
    private var level: LevelDefinition { Levels.all[min(15, max(0, profile.nextLevelID))] }
    private var diff: DifficultyProfile {
        AdaptiveDifficulty.adjusted(level, state: profile.adaptive, enabled: profile.settings.adaptiveOn)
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
                    Text("\(profile.totalStars) 星 · 第 \(chapterOf(level)) 章")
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

    private func chapterOf(_ lv: LevelDefinition) -> Int { max(1, lv.chapter) }

    private var heroScene: some View {
        ZStack {
            RoundedRectangle(cornerRadius: 30, style: .continuous)
                .fill(
                    LinearGradient(colors: [Color(hex: 0x6FE1FF).opacity(0.55), Color(hex: 0xD7F6FF).opacity(0.32), Color(hex: 0xFFE6F5).opacity(0.35)], startPoint: .top, endPoint: .bottom)
                )
                .overlay(
                    RoundedRectangle(cornerRadius: 30, style: .continuous)
                        .stroke(LinearGradient(colors: [Color(hex: 0xFFF3B0), Color(hex: 0xFFC43C), Color(hex: 0xE98B11)], startPoint: .topLeading, endPoint: .bottomTrailing), lineWidth: 3)
                )
                .overlay(
                    RoundedRectangle(cornerRadius: 26, style: .continuous)
                        .stroke(.white.opacity(0.45), lineWidth: 1.2)
                        .padding(5)
                )
                .shadow(color: Color(hex: 0x0B256D).opacity(0.26), radius: 14, y: 8)
            // radial sun burst behind palace
            Circle()
                .fill(RadialGradient(colors: [Color.white.opacity(0.55), .clear], center: .center, startRadius: 4, endRadius: 135))
                .frame(width: 270, height: 270)
                .offset(y: -12)
            PalaceScene()
                .frame(width: 335)
                .offset(y: 4)
                .shadow(color: Color(hex: 0x1A3D96).opacity(0.22), radius: 12, y: 8)
            // foreground gems
            Image(uiImage: GemPainter.shared.image(type: 2))
                .resizable().interpolation(.high)
                .frame(width: 40, height: 40)
                .rotationEffect(.degrees(-14))
                .offset(x: -146, y: 68)
                .shadow(color: .black.opacity(0.2), radius: 4, y: 3)
            Image(uiImage: GemPainter.shared.image(type: 0))
                .resizable().interpolation(.high)
                .frame(width: 34, height: 34)
                .rotationEffect(.degrees(12))
                .offset(x: 152, y: 62)
                .shadow(color: .black.opacity(0.2), radius: 4, y: 3)
            VStack {
                HStack(alignment: .top) {
                    HStack(spacing: 4) {
                        Image(systemName: "bookmark.fill")
                            .font(.system(size: 9, weight: .black))
                            .foregroundStyle(Color(hex: 0xFFE36E))
                        Text(level.chapter == 0 ? "序章 · 校准" : "第 \(level.chapter) 章 · \(level.chapterName)")
                            .font(.game(11, .heavy))
                            .foregroundStyle(.white)
                    }
                    .padding(.horizontal, 10)
                    .frame(height: 27)
                    .background(Capsule().fill(Color(hex: 0x1E2A86).opacity(0.86)).overlay(Capsule().stroke(.white.opacity(0.35), lineWidth: 1)))
                    Spacer()
                    HStack(spacing: 4) {
                        Image(systemName: "star.fill")
                            .font(.system(size: 10, weight: .black))
                            .foregroundStyle(Color(hex: 0xFFE36E))
                        Text("\(profile.totalStars) / 45")
                            .font(.game(11.5, .black))
                            .foregroundStyle(.white)
                    }
                    .padding(.horizontal, 10)
                    .frame(height: 27)
                    .background(Capsule().fill(Color(hex: 0x1E2A86).opacity(0.86)).overlay(Capsule().stroke(.white.opacity(0.35), lineWidth: 1)))
                }
                Spacer()
                HStack(spacing: 5) {
                    SparkleShape().fill(Color(hex: 0xFFE36E)).frame(width: 11, height: 11)
                    Text("时砂王庭 · 让每一步都闪闪发光")
                        .font(.game(11.5, .heavy))
                        .foregroundStyle(Color(hex: 0x263270))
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
                            Text("第").font(.game(10, .heavy)).foregroundStyle(.white.opacity(0.85))
                            Text("\(level.id)").font(.game(24, .black)).foregroundStyle(.white)
                        }
                    }
                    .frame(width: 57, height: 57)
                    VStack(alignment: .leading, spacing: 2) {
                        Text(profile.progress.isEmpty ? "新的时间旅程" : "继续冒险")
                            .font(.game(11, .heavy))
                            .foregroundStyle(Color(hex: 0x7A70A8))
                        Text("\(level.name)")
                            .font(.game(20, .black))
                            .foregroundStyle(Color.ink)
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
                GoldButton(title: level.id == 1 && profile.progress.isEmpty ? "开始第一关" : "继续第 \(level.id) 关", icon: "play.fill", height: 53, fontSize: 20) {
                    app.continueAdventure()
                }
            }
        }
    }

    private var quickActions: some View {
        HStack(spacing: 8) {
            ActionTile(icon: "graduationcap.fill", title: "新手教学", subtitle: "30 秒跟嘀嗒学会倒带", colors: [Color(hex: 0x55E6C1), Color(hex: 0x14B89A)], deep: Color(hex: 0x087C6A)) {
                app.startTutorial()
            }
            ActionTile(icon: "book.closed.fill", title: "玩法 & 道具", subtitle: "机制、连招与操作说明", colors: [Color(hex: 0xB39CFF), Color(hex: 0x6E58F0)], deep: Color(hex: 0x3C2BA8)) {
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
            VStack(spacing: 10) {
                ZStack {
                    Circle().fill(RadialGradient(colors: [Color(hex: 0xFFE88A).opacity(0.55), .clear], center: .center, startRadius: 6, endRadius: 80))
                        .frame(width: 140, height: 140)
                    ClockMascot(size: 96, mood: .happy)
                }
                .offset(y: -4)
                Text("让嘀嗒带你熟悉时间魔法")
                    .font(.game(23, .black))
                    .foregroundStyle(Color.ink)
                    .multilineTextAlignment(.center)
                Text("只要 30 秒，学会交换消除、倒带分支、裂缝冻结，再震碎时间锁。")
                    .font(.game(12.8, .semibold))
                    .foregroundStyle(Color.inkSoft)
                    .multilineTextAlignment(.center)
                    .lineSpacing(2)
                VStack(spacing: 7) {
                    promptStep(icon: "hand.draw.fill", title: "交换消除", detail: "滑动相邻宝石，凑齐三个同色", tint: Color(hex: 0x6B54E8))
                    promptStep(icon: "arrow.uturn.backward.circle.fill", title: "倒带分支", detail: "花 1 枚时砂回到上一步", tint: Color(hex: 0xE88A12))
                    promptStep(icon: "snowflake", title: "裂缝 & 时间锁", detail: "消裂缝冻结时间，震碎时间锁过关", tint: Color(hex: 0x159FE0))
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
            .scaleEffect(appear ? 1 : 0.9)
            .opacity(appear ? 1 : 0)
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
                Text(detail).font(.game(10.8, .heavy)).foregroundStyle(Color.inkSoft)
            }
            Spacer()
            Image(systemName: "checkmark.circle.fill")
                .foregroundStyle(tint.opacity(0.5))
        }
        .padding(.horizontal, 10)
        .frame(height: 46)
        .background(RoundedRectangle(cornerRadius: 15, style: .continuous).fill(Color(hex: 0xF5F0FF)).overlay(RoundedRectangle(cornerRadius: 15, style: .continuous).stroke(Color(hex: 0xE8E0FA), lineWidth: 1)))
    }
}
