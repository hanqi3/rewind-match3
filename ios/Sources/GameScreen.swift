import SwiftUI

struct GameContainer: View {
    let session: PlaySession
    @EnvironmentObject private var app: AppModel
    @StateObject private var engine: GameEngine

    init(session: PlaySession) {
        self.session = session
        _engine = StateObject(wrappedValue: GameEngine(level: session.level, difficulty: session.difficulty, demo: session.isTutorial, preset: session.demoPreset ?? ""))
    }

    var body: some View {
        GameScreen(session: session, engine: engine)
            .environmentObject(app)
    }
}

struct GameSkyBackground: View {
    let level: LevelDefinition
    var body: some View {
        ZStack {
            TimeBackdrop(bright: true)
            LinearGradient(colors: tintColors, startPoint: .top, endPoint: .bottom)
                .ignoresSafeArea()
            // top light bloom to frame the HUD
            RadialGradient(colors: [.white.opacity(0.28), .clear], center: .top, startRadius: 10, endRadius: 300)
                .ignoresSafeArea()
        }
    }
    /// Chapter palettes cycle so any number of chapters gets a distinct sky tint.
    private static let palettes: [[Color]] = [
        [Color(hex: 0x15A8E8), Color(hex: 0x9EF6D2), Color(hex: 0x59D9A8)],
        [Color(hex: 0x7646DC), Color(hex: 0xFF9E7A), Color(hex: 0xFFA8C9)],
        [Color(hex: 0x272080), Color(hex: 0x7C55FF), Color(hex: 0xFF93CF)],
        [Color(hex: 0xFFA23D), Color(hex: 0xFFD86E), Color(hex: 0xFF6E9E)],
        [Color(hex: 0x0D4F9E), Color(hex: 0x36B7FF), Color(hex: 0xA97BFF)]
    ]

    private var tintColors: [Color] {
        let idx = max(0, (level.chapter - 1) % GameSkyBackground.palettes.count)
        let p = GameSkyBackground.palettes[idx]
        return [p[0].opacity(0.16), p[1].opacity(0.13), p[2].opacity(0.20)]
    }
}

struct GameScreen: View {
    let session: PlaySession
    @ObservedObject var engine: GameEngine
    @EnvironmentObject private var app: AppModel
    @State private var showPause = false
    @State private var bannerGlow = false

    var body: some View {
        ZStack {
            GameSkyBackground(level: engine.level)
            VStack(spacing: 7) {
                topBar
                    .padding(.horizontal, 13)
                ObjectiveBar(engine: engine)
                    .padding(.horizontal, 13)
                Spacer(minLength: 1)
                BoardView(engine: engine)
                    .padding(.horizontal, 11)
                    .frame(maxWidth: 460)
                Spacer(minLength: 1)
                BoosterDock(engine: engine)
                    .padding(.horizontal, 12)
            }
            .padding(.top, 4)
            .padding(.bottom, 3)

            // transient banners
            if let banner = engine.banner {
                BannerBurstView(banner: banner)
                    .frame(maxHeight: .infinity, alignment: .top)
                    .padding(.top, 122)
                    .padding(.horizontal, 24)
                    .transition(.scale(scale: 0.62).combined(with: .opacity))
                    .zIndex(8)
                    .allowsHitTesting(false)
            }
            // toast
            if let toast = engine.toastText {
                Text(toast)
                    .font(.game(12.5, .heavy))
                    .foregroundStyle(.white)
                    .multilineTextAlignment(.center)
                    .padding(.horizontal, 15)
                    .padding(.vertical, 9)
                    .background(
                        Capsule()
                            .fill(Color(hex: 0x211A5E).opacity(0.94))
                            .overlay(Capsule().stroke(.white.opacity(0.35), lineWidth: 1))
                            .shadow(color: .black.opacity(0.28), radius: 8, y: 4)
                    )
                    .padding(.horizontal, 22)
                    .frame(maxHeight: .infinity, alignment: .top)
                    .padding(.top, bannerTopPadding)
                    .transition(.opacity.combined(with: .move(edge: .top)))
                    .zIndex(9)
                    .allowsHitTesting(false)
            }
            // freeze HUD
            if engine.isFrozen {
                FreezeHUD(engine: engine)
                    .zIndex(7)
            }
            // tutorial coach
            if let coach = engine.coach {
                CoachCard(coach: coach) { engine.dismissCoach() }
                    .padding(.horizontal, 12)
                    .padding(.bottom, 10)
                    .frame(maxHeight: .infinity, alignment: .bottom)
                    .transition(.move(edge: .bottom).combined(with: .opacity))
                    .zIndex(12)
            }
            if engine.isRewinding {
                RewindOverlay()
                    .transition(.opacity)
                    .zIndex(18)
            }
            if engine.phase == .won {
                WinOverlay(session: session, engine: engine,
                           onNext: { app.finishSession(session, engine: engine, goNext: true) },
                           onReplay: { app.replay(session) },
                           onHome: { app.session = nil; app.tab = .map })
                    .zIndex(22)
                    .transition(.opacity)
            }
            if engine.phase == .lost {
                LoseOverlay(session: session, engine: engine,
                            onRewind: { engine.rewind() },
                            onRetry: { app.replay(session) },
                            onHome: { app.session = nil; app.tab = .map })
                    .zIndex(21)
                    .transition(.opacity)
            }
            if showPause && engine.phase == .playing {
                PauseOverlay(engine: engine,
                             soundOn: app.profile?.settings.soundOn ?? true,
                             hapticsOn: app.profile?.settings.hapticsOn ?? true,
                             onResume: { showPause = false },
                             onRestart: { showPause = false; app.replay(session) },
                             onHome: { app.finishSession(session, engine: engine, goNext: false) },
                             onSound: { app.updateSetting(sound: !(app.profile?.settings.soundOn ?? true)) },
                             onHaptics: { app.updateSetting(haptics: !(app.profile?.settings.hapticsOn ?? true)) })
                    .zIndex(30)
                    .transition(.opacity)
            }
        }
        .animation(.spring(response: 0.32, dampingFraction: 0.78), value: engine.coach)
        .animation(.spring(response: 0.34, dampingFraction: 0.72), value: engine.banner?.id)
        .animation(.easeOut(duration: 0.2), value: engine.toastText)
        .animation(.easeInOut(duration: 0.22), value: engine.isFrozen)
        .animation(.easeInOut(duration: 0.16), value: engine.phase)
        .statusBarHidden(true)
        .onChange(of: engine.phase) { newPhase in
            if newPhase == .won || newPhase == .lost {
                showPause = false
                app.reportOutcome(session: session, engine: engine)
            }
        }
        .onAppear {
            if session.demoPreset == "paused" { showPause = true }
        }
        .onDisappear {
            engine.cleanup()
        }
    }

    private var bannerTopPadding: CGFloat {
        engine.banner == nil ? 152 : 190
    }

    private var topBar: some View {
        HStack(spacing: 8) {
            RoundIconButton(icon: "pause.fill", size: 43,
                            bg: [Color(hex: 0x8F9CFF), Color(hex: 0x4B5AE6)], depth: Color(hex: 0x27339A)) {
                showPause = true
            }
            Spacer(minLength: 2)
            MovesBadge(engine: engine)
            Spacer(minLength: 2)
            RewindButton(engine: engine)
        }
    }
}

// MARK: - Top widgets

struct MovesBadge: View {
    @ObservedObject var engine: GameEngine
    var body: some View {
        HStack(spacing: 8) {
            Text("步数")
                .font(.game(11, .heavy))
                .foregroundStyle(.white.opacity(0.72))
            Text("\(engine.movesLeft)")
                .font(.game(27, .black))
                .foregroundStyle(engine.movesLeft <= 5 ? Color(hex: 0xFFE45C) : .white)
                .animation(.spring(response: 0.3, dampingFraction: 0.6), value: engine.movesLeft)
        }
        .padding(.horizontal, 16)
        .frame(height: 46)
        .background(
            Capsule()
                .fill(LinearGradient(colors: [Color(hex: 0x3B46CC), Color(hex: 0x201F70)], startPoint: .top, endPoint: .bottom))
                .overlay(Capsule().stroke(LinearGradient(colors: [Color(hex: 0xFFF1A8), Color(hex: 0xFFC238), Color(hex: 0xD97C0B)], startPoint: .top, endPoint: .bottom), lineWidth: 2.4))
                .overlay(Capsule().fill(LinearGradient(colors: [.white.opacity(0.28), .clear], startPoint: .top, endPoint: .center)).padding(3))
                .shadow(color: Color(hex: 0x11104A).opacity(0.35), radius: 4, y: 4)
        )
        .frame(minWidth: 126)
    }
}

struct RewindButton: View {
    @ObservedObject var engine: GameEngine
    var body: some View {
        Button(action: { engine.rewind() }) {
            HStack(spacing: 6) {
                ZStack {
                    Circle()
                        .fill(engine.canRewind ? AnyShapeStyle(LinearGradient(colors: [Color(hex: 0xFFF2A3), Color(hex: 0xFFB62E)], startPoint: .top, endPoint: .bottom)) : AnyShapeStyle(Color(hex: 0x8B8FBE)))
                    Image(systemName: "arrow.uturn.backward")
                        .font(.system(size: 15, weight: .black))
                        .foregroundStyle(engine.canRewind ? Color(hex: 0x5A2D00) : Color(hex: 0xD9DBEF))
                }
                .frame(width: 29, height: 29)
                VStack(alignment: .leading, spacing: -1) {
                    Text("倒带")
                        .font(.game(12.5, .black))
                        .foregroundStyle(.white)
                    HStack(spacing: 3) {
                        Image(systemName: "hourglass")
                            .font(.system(size: 8, weight: .black))
                            .foregroundStyle(Color(hex: 0xFFE36E))
                        Text("时砂 ×\(engine.timeSand)")
                            .font(.game(10.5, .heavy))
                            .foregroundStyle(Color(hex: 0xFFF1C2))
                    }
                }
            }
            .padding(.leading, 7)
            .padding(.trailing, 10)
            .frame(height: 46)
            .background(
                Capsule()
                    .fill(engine.canRewind
                          ? LinearGradient(colors: [Color(hex: 0x8A5CFF), Color(hex: 0x4D27C9)], startPoint: .top, endPoint: .bottom)
                          : LinearGradient(colors: [Color(hex: 0x7073AA), Color(hex: 0x4B4E84)], startPoint: .top, endPoint: .bottom))
                    .overlay(Capsule().stroke(LinearGradient(colors: [.white.opacity(0.85), .white.opacity(0.15)], startPoint: .top, endPoint: .bottom), lineWidth: 1.8))
                    .shadow(color: Color(hex: 0x1A0F5A).opacity(0.42), radius: 4, y: 4)
            )
            .overlay(alignment: .topTrailing) {
                if engine.rewindChain > 0 && engine.canRewind {
                    Text("连倒 ×\(engine.rewindChain)")
                        .font(.game(8.5, .black))
                        .foregroundStyle(Color(hex: 0x4B1E00))
                        .padding(.horizontal, 5)
                        .padding(.vertical, 2)
                        .background(Capsule().fill(Color(hex: 0xFFE36E)))
                        .offset(x: -2, y: -7)
                }
            }
        }
        .buttonStyle(PressableButtonStyle())
        .disabled(!engine.canRewind)
        .opacity(engine.canRewind ? 1 : 0.86)
        .animation(.easeInOut(duration: 0.2), value: engine.canRewind)
    }
}

struct ObjectiveBar: View {
    @ObservedObject var engine: GameEngine
    var body: some View {
        HStack(spacing: 9) {
            ZStack {
                Circle()
                    .fill(LinearGradient(colors: [Color(hex: 0xFFF1A0), Color(hex: 0xFFC43C), Color(hex: 0xE98D13)], startPoint: .topLeading, endPoint: .bottomTrailing))
                    .shadow(color: Color(hex: 0xA45405).opacity(0.35), radius: 2, y: 2)
                Image(systemName: "trophy.fill")
                    .font(.system(size: 15, weight: .black))
                    .foregroundStyle(Color(hex: 0x9A4D00))
            }
            .frame(width: 33, height: 33)
            VStack(alignment: .leading, spacing: 4) {
                HStack(alignment: .firstTextBaseline, spacing: 4) {
                    Text("\(engine.score)")
                        .font(.game(16, .black))
                        .foregroundStyle(Color.ink)
                    Text("/ \(engine.target)")
                        .font(.game(11.5, .bold))
                        .foregroundStyle(Color.inkSoft)
                    Spacer(minLength: 2)
                    Text(engine.goalText)
                        .font(.game(10.5, .heavy))
                        .foregroundStyle(engine.score >= engine.target ? Color.emerald : Color(hex: 0x6754D8))
                        .lineLimit(1)
                        .minimumScaleFactor(0.75)
                }
                GeometryReader { g in
                    ZStack(alignment: .leading) {
                        Capsule().fill(Color(hex: 0xE4DDF4))
                        Capsule()
                            .fill(LinearGradient(colors: [Color(hex: 0xFFC93D), Color(hex: 0x3FE0A2)], startPoint: .leading, endPoint: .trailing))
                            .frame(width: max(8, g.size.width * engine.progressToTarget))
                            .animation(.spring(response: 0.4, dampingFraction: 0.8), value: engine.score)
                        HStack(spacing: 0) {
                            Spacer()
                            Image(systemName: "star.fill")
                                .font(.system(size: 8, weight: .bold))
                                .foregroundStyle(engine.progressToTarget >= 0.69 ? Color(hex: 0xF5A400) : Color(hex: 0xC0B9D8))
                                .padding(.trailing, g.size.width * 0.18)
                        }
                        .frame(height: 8)
                    }
                }
                .frame(height: 8)
            }
            ObjectiveChip(icon: "lock.fill", value: "\(engine.lockCount)", tint: engine.lockCount > 0 ? Color(hex: 0x6B54E8) : Color(hex: 0x17B879))
            if engine.difficulty.crystalRequired > 0 {
                ObjectiveChip(icon: "hourglass", value: "\(engine.crystals)/\(engine.difficulty.crystalRequired)", tint: Color(hex: 0xE08612))
            }
        }
        .padding(.horizontal, 11)
        .frame(height: 58)
        .background(
            RoundedRectangle(cornerRadius: 22, style: .continuous)
                .fill(LinearGradient(colors: [.white.opacity(0.97), Color(hex: 0xFFF7EA).opacity(0.96)], startPoint: .top, endPoint: .bottom))
                .overlay(RoundedRectangle(cornerRadius: 22, style: .continuous).stroke(.white, lineWidth: 1.2))
                .shadow(color: Color(hex: 0x122269).opacity(0.24), radius: 8, y: 5)
        )
    }
}

struct ObjectiveChip: View {
    let icon: String
    let value: String
    let tint: Color
    var body: some View {
        VStack(spacing: 1) {
            Image(systemName: icon)
                .font(.system(size: 12, weight: .black))
                .foregroundStyle(tint)
            Text(value)
                .font(.game(12, .black))
                .foregroundStyle(Color.ink)
                .lineLimit(1)
                .fixedSize()
        }
        .frame(minWidth: 35)
        .padding(.horizontal, 4)
        .frame(height: 40)
        .background(
            RoundedRectangle(cornerRadius: 12, style: .continuous)
                .fill(tint.opacity(0.11))
                .overlay(RoundedRectangle(cornerRadius: 12, style: .continuous).stroke(tint.opacity(0.25), lineWidth: 1))
        )
    }
}

// MARK: - Booster dock

struct BoosterDock: View {
    @ObservedObject var engine: GameEngine
    var body: some View {
        VStack(spacing: 5) {
            if let instruction = engine.activeToolInstruction {
                HStack(spacing: 6) {
                    Image(systemName: "hand.tap.fill")
                        .foregroundStyle(Color(hex: 0xFFE36E))
                    Text(instruction)
                        .font(.game(11.5, .black))
                        .foregroundStyle(.white)
                    Button(action: { engine.cancelTool() }) {
                        Image(systemName: "xmark.circle.fill")
                            .font(.system(size: 16, weight: .bold))
                            .foregroundStyle(.white.opacity(0.85))
                    }
                }
                .padding(.horizontal, 12)
                .frame(height: 31)
                .background(Capsule().fill(Color(hex: 0x211A5E).opacity(0.94)).overlay(Capsule().stroke(Color(hex: 0xFFE36E).opacity(0.75), lineWidth: 1.3)))
                .transition(.scale(scale: 0.85).combined(with: .opacity))
                .zIndex(2)
            }
            HStack(alignment: .top, spacing: 6) {
                ForEach(ToolKind.allCases) { kind in
                    BoosterButton(engine: engine, kind: kind)
                }
            }
            .padding(.horizontal, 7)
            .padding(.top, 7)
            .padding(.bottom, 5)
            .background(
                RoundedRectangle(cornerRadius: 26, style: .continuous)
                    .fill(LinearGradient(colors: [Color(hex: 0x3A3BA4).opacity(0.95), Color(hex: 0x211B68).opacity(0.96)], startPoint: .top, endPoint: .bottom))
                    .overlay(RoundedRectangle(cornerRadius: 26, style: .continuous).stroke(LinearGradient(colors: [.white.opacity(0.55), Color(hex: 0xFFD868).opacity(0.25)], startPoint: .top, endPoint: .bottom), lineWidth: 1.5))
                    .overlay(Capsule().fill(.white.opacity(0.12)).frame(height: 1).padding(.horizontal, 30).padding(.top, 3), alignment: .top)
                    .shadow(color: Color(hex: 0x15104F).opacity(0.42), radius: 8, y: 5)
            )
            .animation(.spring(response: 0.3, dampingFraction: 0.78), value: engine.toolMode)
        }
    }
}

struct BoosterButton: View {
    @ObservedObject var engine: GameEngine
    let kind: ToolKind
    private var count: Int { engine.toolsLeft[kind.rawValue] }
    private var active: Bool { engine.toolMode == kind }
    private var colors: [Color] {
        switch kind {
        case .shuffle: return [Color(hex: 0x9E8DFF), Color(hex: 0x5F4AE8), Color(hex: 0x3A2AB2)]
        case .col: return [Color(hex: 0x81F4FF), Color(hex: 0x29BDEB), Color(hex: 0x1775C9)]
        case .row: return [Color(hex: 0xFFD286), Color(hex: 0xFF9A45), Color(hex: 0xE8593A)]
        }
    }
    private var disabled: Bool {
        count <= 0 || engine.busy || engine.isFrozen || engine.isRewinding || engine.phase != .playing
    }
    var body: some View {
        Button(action: { engine.selectTool(kind) }) {
            VStack(spacing: 2) {
                ZStack(alignment: .topTrailing) {
                    ZStack {
                        Circle().fill(Color(hex: 0x17154F).opacity(0.55)).offset(y: 4)
                        Circle()
                            .fill(LinearGradient(colors: colors, startPoint: .topLeading, endPoint: .bottomTrailing))
                            .overlay(Circle().stroke(active ? Color(hex: 0xFFE45C) : .white.opacity(0.8), lineWidth: active ? 3 : 1.8).padding(1.5))
                            .overlay(Circle().fill(LinearGradient(colors: [.white.opacity(0.45), .clear], startPoint: .top, endPoint: .center)).padding(7))
                        Image(systemName: kind.icon)
                            .font(.system(size: 23, weight: .black))
                            .foregroundStyle(.white)
                            .shadow(color: colors.last!.opacity(0.8), radius: 0, y: 2)
                    }
                    .frame(width: 59, height: 59)
                    .shadow(color: active ? Color(hex: 0xFFE45C).opacity(0.6) : .clear, radius: 8)
                    Text("×\(count)")
                        .font(.game(11, .black))
                        .foregroundStyle(count > 0 ? Color(hex: 0x3B2500) : Color(hex: 0x6E6E86))
                        .padding(.horizontal, 6)
                        .padding(.vertical, 2.5)
                        .background(
                            Capsule().fill(count > 0 ? AnyShapeStyle(LinearGradient(colors: [Color(hex: 0xFFF3A5), Color(hex: 0xFFC43A)], startPoint: .top, endPoint: .bottom)) : AnyShapeStyle(Color(hex: 0xD5D4E2)))
                        )
                        .overlay(Capsule().stroke(.white, lineWidth: 1))
                        .offset(x: 6, y: -3)
                }
                .frame(height: 62)
                Text(kind.title)
                    .font(.game(14.5, .black))
                    .foregroundStyle(.white)
                    .shadow(color: .black.opacity(0.35), radius: 0, y: 1.5)
                Text(kind.caption)
                    .font(.game(9.5, .heavy))
                    .foregroundStyle(Color(hex: 0xE8E4FF).opacity(0.94))
                    .lineLimit(1)
                    .minimumScaleFactor(0.72)
                    .padding(.horizontal, 1)
            }
            .frame(maxWidth: .infinity)
            .opacity(disabled ? 0.48 : 1)
            .scaleEffect(active ? 1.05 : 1)
            .offset(y: active ? -3 : 0)
            .animation(.spring(response: 0.26, dampingFraction: 0.7), value: active)
        }
        .buttonStyle(PressableButtonStyle())
        .disabled(disabled)
    }
}

// MARK: - HUD overlays

struct BannerBurstView: View {
    let banner: BannerMessage
    @State private var shine = false
    private var tint: Color {
        switch banner.tint {
        case .cyan: return Color(hex: 0x45DFFF)
        case .gold: return Color(hex: 0xFFC83D)
        case .purple: return Color(hex: 0xB38BFF)
        case .pink: return Color(hex: 0xFF79BD)
        case .emerald: return Color(hex: 0x65F2B8)
        }
    }
    var body: some View {
        HStack(spacing: 10) {
            ZStack {
                Circle()
                    .fill(LinearGradient(colors: [.white.opacity(0.92), tint], startPoint: .top, endPoint: .bottom))
                    .shadow(color: tint.opacity(0.8), radius: 8)
                Image(systemName: banner.icon)
                    .font(.system(size: 17, weight: .black))
                    .foregroundStyle(Color(hex: 0x241A66))
            }
            .frame(width: 36, height: 36)
            VStack(alignment: .leading, spacing: 0) {
                Text(banner.title)
                    .font(.game(20, .black))
                    .foregroundStyle(.white)
                    .shadow(color: tint.opacity(0.65), radius: 5, y: 1)
                Text(banner.subtitle)
                    .font(.game(10.5, .heavy))
                    .foregroundStyle(.white.opacity(0.85))
            }
            Spacer(minLength: 0)
        }
        .padding(.horizontal, 13)
        .padding(.vertical, 8)
        .frame(width: 255)
        .background(
            RoundedRectangle(cornerRadius: 24, style: .continuous)
                .fill(LinearGradient(colors: [Color(hex: 0x2D2484).opacity(0.97), Color(hex: 0x191447).opacity(0.97)], startPoint: .topLeading, endPoint: .bottomTrailing))
                .overlay(RoundedRectangle(cornerRadius: 24, style: .continuous).stroke(LinearGradient(colors: [.white.opacity(0.8), tint.opacity(0.85), .white.opacity(0.2)], startPoint: .topLeading, endPoint: .bottomTrailing), lineWidth: 1.8))
                .shadow(color: tint.opacity(0.35), radius: 12, y: 6)
        )
        .overlay(alignment: .topLeading) {
            Capsule()
                .fill(.white.opacity(shine ? 0.55 : 0.1))
                .frame(width: 90, height: 3)
                .blur(radius: 1)
                .padding(.leading, 20)
                .padding(.top, 5)
        }
        .onAppear {
            withAnimation(.easeInOut(duration: 0.55).repeatForever(autoreverses: true)) { shine = true }
        }
    }
}

struct FreezeHUD: View {
    @ObservedObject var engine: GameEngine
    var body: some View {
        VStack {
            HStack(spacing: 9) {
                Image(systemName: "snowflake")
                    .font(.system(size: 18, weight: .black))
                    .foregroundStyle(Color(hex: 0x9BF5FF))
                    .rotationEffect(.degrees(engine.freezeSecondsLeft * 60))
                VStack(alignment: .leading, spacing: 2) {
                    HStack(spacing: 6) {
                        Text("时间冻结")
                            .font(.game(14, .black))
                            .foregroundStyle(.white)
                        Text(String(format: "%.1fs", engine.freezeSecondsLeft))
                            .font(.game(13, .black))
                            .foregroundStyle(Color(hex: 0x8CF5FF))
                        Spacer()
                        Text("自由交换 · 不计步数")
                            .font(.game(10, .heavy))
                            .foregroundStyle(.white.opacity(0.82))
                    }
                    GeometryReader { g in
                        ZStack(alignment: .leading) {
                            Capsule().fill(.white.opacity(0.16))
                            Capsule()
                                .fill(LinearGradient(colors: [Color(hex: 0x7EF4FF), Color(hex: 0x4D8BFF)], startPoint: .leading, endPoint: .trailing))
                                .frame(width: max(4, g.size.width * CGFloat(min(1, max(0, engine.freezeSecondsLeft / 3.0)))))
                        }
                    }
                    .frame(height: 5)
                }
            }
            .padding(.horizontal, 13)
            .padding(.vertical, 8)
            .background(
                RoundedRectangle(cornerRadius: 18, style: .continuous)
                    .fill(LinearGradient(colors: [Color(hex: 0x0D3885).opacity(0.95), Color(hex: 0x181659).opacity(0.96)], startPoint: .top, endPoint: .bottom))
                    .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).stroke(LinearGradient(colors: [Color(hex: 0xB4FAFF), Color(hex: 0x4C8DFF)], startPoint: .topLeading, endPoint: .bottomTrailing), lineWidth: 1.8))
                    .shadow(color: Color(hex: 0x4BCBFF).opacity(0.55), radius: 14)
            )
            .padding(.horizontal, 16)
            .padding(.top, 5)
            Spacer()
        }
        .overlay(
            RoundedRectangle(cornerRadius: 30, style: .continuous)
                .stroke(LinearGradient(colors: [Color(hex: 0xA8F8FF).opacity(0.8), Color(hex: 0x4A8DFF).opacity(0.35), Color(hex: 0xA8F8FF).opacity(0.6)], startPoint: .topLeading, endPoint: .bottomTrailing), lineWidth: 4)
                .padding(3)
                .allowsHitTesting(false)
        )
        .allowsHitTesting(false)
        .transition(.opacity)
    }
}

struct CoachCard: View {
    let coach: CoachMessage
    let onDismiss: () -> Void
    var body: some View {
        HStack(alignment: .top, spacing: 8) {
            ClockMascot(size: 68, mood: .happy)
                .offset(y: -6)
            VStack(alignment: .leading, spacing: 4) {
                HStack(spacing: 5) {
                    Image(systemName: coach.icon)
                        .font(.system(size: 12, weight: .black))
                        .foregroundStyle(Color(hex: 0xD77C10))
                    Text(coach.title)
                        .font(.game(15, .black))
                        .foregroundStyle(Color.ink)
                }
                Text(coach.text)
                    .font(.game(12.2, .semibold))
                    .foregroundStyle(Color(hex: 0x413B6A))
                    .lineSpacing(2)
                    .fixedSize(horizontal: false, vertical: true)
                Button(action: {
                    Haptics.tap()
                    onDismiss()
                }) {
                    HStack(spacing: 5) {
                        Text("知道了")
                            .font(.game(13, .black))
                        Image(systemName: "arrow.right")
                            .font(.system(size: 11, weight: .black))
                    }
                    .foregroundStyle(.white)
                    .padding(.horizontal, 16)
                    .frame(height: 33)
                    .background(
                        Capsule()
                            .fill(LinearGradient(colors: [Color(hex: 0xFFDE6A), Color(hex: 0xFFB32E)], startPoint: .top, endPoint: .bottom))
                            .overlay(Capsule().stroke(.white.opacity(0.8), lineWidth: 1.2))
                            .shadow(color: Color(hex: 0x9A5100).opacity(0.4), radius: 2, y: 2)
                    )
                }
                .buttonStyle(PressableButtonStyle())
                .padding(.top, 1)
            }
            Spacer(minLength: 0)
        }
        .padding(.horizontal, 10)
        .padding(.vertical, 10)
        .background(
            RoundedRectangle(cornerRadius: 25, style: .continuous)
                .fill(LinearGradient(colors: [Color(hex: 0xFFFFFF), Color(hex: 0xFFF4DC)], startPoint: .top, endPoint: .bottom))
                .overlay(RoundedRectangle(cornerRadius: 25, style: .continuous).stroke(LinearGradient(colors: [.white, Color(hex: 0xFFD76A)], startPoint: .top, endPoint: .bottom), lineWidth: 2.2))
                .shadow(color: Color(hex: 0x0C1555).opacity(0.38), radius: 16, y: 8)
        )
    }
}

struct RewindOverlay: View {
    var body: some View {
        TimelineView(.animation(minimumInterval: 1.0 / 30.0)) { timeline in
            let t = timeline.date.timeIntervalSinceReferenceDate
            GeometryReader { g in
                ZStack {
                    Color(hex: 0xA64CFF).opacity(0.10).ignoresSafeArea()
                    Canvas { ctx, size in
                        // scanlines
                        var y: CGFloat = 0
                        while y < size.height {
                            ctx.fill(Path(CGRect(x: 0, y: y, width: size.width, height: 1.4)), with: .color(.black.opacity(0.16)))
                            y += 4
                        }
                        // glitch strips
                        for i in 0..<6 {
                            let yy = (CGFloat((i * 97) % 100) / 100.0) * size.height
                            let offset = CGFloat(sin(t * 28 + Double(i))) * 22
                            let band = CGRect(x: offset, y: yy, width: size.width * CGFloat(0.35 + Double(i % 3) * 0.22), height: 5 + CGFloat(i % 3) * 4)
                            ctx.fill(Path(band), with: .color(i % 2 == 0 ? Color.white.opacity(0.14) : Color(hex: 0xFF73E0).opacity(0.16)))
                        }
                    }
                    .ignoresSafeArea()
                    VStack(spacing: 6) {
                        HStack(spacing: 8) {
                            Image(systemName: "backward.frame.fill")
                                .font(.system(size: 30, weight: .black))
                            Text("REWIND")
                                .font(.system(size: 42, weight: .black, design: .rounded))
                        }
                        .foregroundStyle(.white)
                        .shadow(color: Color(hex: 0xFF3FC0), radius: 0, x: 4, y: 3)
                        .shadow(color: Color(hex: 0x4CE5FF), radius: 0, x: -4, y: 2)
                        .rotationEffect(.degrees(-3))
                        Text("◀◀  时间正在倒放  ◀◀")
                            .font(.game(14, .black))
                            .foregroundStyle(.white)
                            .kerning(3)
                            .shadow(color: Color(hex: 0xFF3FC0).opacity(0.9), radius: 5)
                    }
                    .offset(x: CGFloat(sin(t * 43)) * 7)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                }
            }
        }
        .allowsHitTesting(true)
    }
}

struct PauseOverlay: View {
    @EnvironmentObject private var app: AppModel
    @ObservedObject var engine: GameEngine
    let soundOn: Bool
    let hapticsOn: Bool
    let onResume: () -> Void
    let onRestart: () -> Void
    let onHome: () -> Void
    let onSound: () -> Void
    let onHaptics: () -> Void
    @State private var showGuide = false

    var body: some View {
        ZStack {
            Color(hex: 0x11104A).opacity(0.62).ignoresSafeArea()
            VStack(spacing: 12) {
                ClockMascot(size: 86, mood: .happy)
                Text("时间暂停")
                    .font(.game(27, .black))
                    .foregroundStyle(Color.ink)
                Text("第 \(engine.level.digits) 关 · \(engine.level.name)")
                    .font(.game(13, .heavy))
                    .foregroundStyle(Color.inkSoft)
                GoldButton(title: "继续冒险", icon: "play.fill", height: 52, fontSize: 19) { onResume() }
                HStack(spacing: 6) {
                    TogglePill(icon: "music.note", title: "音乐", on: app.musicEnabled, action: { app.setMusicEnabled(!app.musicEnabled) })
                    TogglePill(icon: "speaker.wave.2.fill", title: "音效", on: soundOn, action: onSound)
                    TogglePill(icon: "waveform", title: "触感", on: hapticsOn, action: onHaptics)
                }
                Button(action: {
                    Haptics.tap()
                    withAnimation(.easeInOut(duration: 0.18)) { showGuide = true }
                }) {
                    HStack(spacing: 6) {
                        Image(systemName: "sparkles").font(.system(size: 11, weight: .black))
                        Text("特殊棋子 & 连招图鉴").font(.game(12.5, .black))
                        Spacer(minLength: 2)
                        Image(systemName: "chevron.right").font(.system(size: 10, weight: .black))
                    }
                    .foregroundStyle(Color(hex: 0x5A49D8))
                    .padding(.horizontal, 12)
                    .frame(height: 36)
                    .frame(maxWidth: .infinity)
                    .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(Color(hex: 0xFFF3D9)).overlay(RoundedRectangle(cornerRadius: 14, style: .continuous).stroke(Color(hex: 0xFFD98A), lineWidth: 1)))
                }
                .buttonStyle(PressableButtonStyle())
                HStack(spacing: 8) {
                    SecondaryButton(title: "重开本关", icon: "arrow.counterclockwise") { onRestart() }
                    SecondaryButton(title: "返回王国", icon: "house.fill") { onHome() }
                }
                Text("连续倒带会产生裂缝，消除裂缝宝石冻结 3 秒；四连造火箭、2×2 造螺旋桨、L/T 交叉造 TNT、五连造光球。")
                    .font(.game(10.5, .semibold))
                    .foregroundStyle(Color.inkSoft)
                    .multilineTextAlignment(.center)
                    .lineSpacing(1.6)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.top, 2)
            }
            .padding(22)
            .frame(maxWidth: 330)
            .background(
                RoundedRectangle(cornerRadius: 32, style: .continuous)
                    .fill(LinearGradient(colors: [.white, Color(hex: 0xFFF5E4)], startPoint: .top, endPoint: .bottom))
                    .overlay(RoundedRectangle(cornerRadius: 32, style: .continuous).stroke(LinearGradient(colors: [.white, Color(hex: 0xFFD76A)], startPoint: .top, endPoint: .bottom), lineWidth: 2.4))
                    .shadow(color: .black.opacity(0.35), radius: 24, y: 14)
            )
            .padding(.horizontal, 28)
            if showGuide {
                SpecialGuidePanel(onClose: {
                    withAnimation(.easeInOut(duration: 0.18)) { showGuide = false }
                })
                .transition(.opacity.combined(with: .scale(scale: 1.03)))
                .zIndex(3)
            }
        }
        .animation(.easeInOut(duration: 0.18), value: showGuide)
    }
}

struct TogglePill: View {
    let icon: String
    let title: String
    let on: Bool
    let action: () -> Void
    var body: some View {
        Button(action: {
            Haptics.tap()
            action()
        }) {
            HStack(spacing: 4) {
                Image(systemName: icon)
                    .font(.system(size: 11, weight: .bold))
                Text(title)
                    .font(.game(12, .heavy))
                    .lineLimit(1)
                    .minimumScaleFactor(0.8)
                Text(on ? "开" : "关")
                    .font(.game(9.5, .black))
                    .foregroundStyle(.white)
                    .padding(.horizontal, 5)
                    .padding(.vertical, 2.5)
                    .background(Capsule().fill(on ? Color.emerald : Color(hex: 0xA5A6BC)))
            }
            .foregroundStyle(Color.ink)
            .padding(.horizontal, 6)
            .frame(height: 38)
            .frame(maxWidth: .infinity)
            .background(RoundedRectangle(cornerRadius: 15, style: .continuous).fill(Color(hex: 0xF0E9FF)).overlay(RoundedRectangle(cornerRadius: 15, style: .continuous).stroke(Color(hex: 0xDDD2FF), lineWidth: 1)))
        }
        .buttonStyle(PressableButtonStyle())
    }
}

struct SecondaryButton: View {
    let title: String
    var icon: String? = nil
    let action: () -> Void
    var body: some View {
        Button(action: {
            Haptics.tap()
            action()
        }) {
            HStack(spacing: 5) {
                if let icon { Image(systemName: icon).font(.system(size: 12, weight: .black)) }
                Text(title).font(.game(13.5, .black))
            }
            .foregroundStyle(Color(hex: 0x4C42BD))
            .frame(maxWidth: .infinity)
            .frame(height: 44)
            .background(
                RoundedRectangle(cornerRadius: 16, style: .continuous)
                    .fill(LinearGradient(colors: [Color(hex: 0xF4F0FF), Color(hex: 0xE5DCFF)], startPoint: .top, endPoint: .bottom))
                    .overlay(RoundedRectangle(cornerRadius: 16, style: .continuous).stroke(Color.white, lineWidth: 1.4))
            )
        }
        .buttonStyle(PressableButtonStyle())
    }
}
