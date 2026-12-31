import SwiftUI

@main
struct RewindMatch3App: App {
    @StateObject private var app = AppModel()

    var body: some Scene {
        WindowGroup {
            RootView()
                .environmentObject(app)
                .preferredColorScheme(.light)
        }
    }
}

struct RootView: View {
    @EnvironmentObject private var app: AppModel
    @State private var selfTestResults: [SelfTestResult]?
    @State private var selfTestRunning = false

    var body: some View {
        ZStack {
            if app.screen == .login {
                LoginView()
                    .transition(.opacity.combined(with: .scale(scale: 1.02)))
            } else {
                MainView()
                    .transition(.opacity)
            }
            if let pre = app.pregame {
                PreGameView(ctx: pre)
                    .environmentObject(app)
                    .zIndex(60)
                    .transition(.opacity.combined(with: .scale(scale: 1.03)))
            }
            if let toast = app.toastText {
                Text(toast)
                    .font(.game(12.5, .heavy))
                    .foregroundStyle(.white)
                    .multilineTextAlignment(.center)
                    .padding(.horizontal, 16)
                    .padding(.vertical, 9)
                    .background(
                        Capsule()
                            .fill(Color(hex: 0x211A5E).opacity(0.95))
                            .overlay(Capsule().stroke(.white.opacity(0.35), lineWidth: 1))
                            .shadow(color: .black.opacity(0.3), radius: 8, y: 4)
                    )
                    .padding(.horizontal, 24)
                    .frame(maxHeight: .infinity, alignment: .top)
                    .padding(.top, 74)
                    .transition(.asymmetric(
                        insertion: .opacity.combined(with: .scale(scale: 0.92)).combined(with: .move(edge: .top)),
                        removal: .opacity.combined(with: .move(edge: .top))
                    ))
                    .zIndex(80)
                    .allowsHitTesting(false)
            }
            if app.demoScreen == "selftest" {
                SelfTestPanel(results: selfTestResults)
                    .zIndex(100)
            }
        }
        .animation(.easeInOut(duration: 0.25), value: app.screen)
        .animation(.spring(response: 0.38, dampingFraction: 0.86), value: app.pregame?.id)
        .animation(.easeOut(duration: 0.2), value: app.toastText)
        .fullScreenCover(item: $app.session) { session in
            GameContainer(session: session)
                .environmentObject(app)
        }
        .sheet(isPresented: $app.showSettings) {
            SettingsView()
                .environmentObject(app)
        }
        .sheet(isPresented: $app.showHelp) {
            HelpView()
                .environmentObject(app)
        }
        .task(id: app.demoScreen) {
            await launchSelfTestsIfNeeded()
        }
    }

    @MainActor
    private func launchSelfTestsIfNeeded() async {
        guard app.demoScreen == "selftest", !selfTestRunning else { return }
        selfTestRunning = true
        let results = await EngineSelfTest.run()
        selfTestResults = results
    }
}

struct SelfTestPanel: View {
    let results: [SelfTestResult]?

    var body: some View {
        ZStack {
            LinearGradient(colors: [Color(hex: 0x11143F), Color(hex: 0x2B1E6E), Color(hex: 0x1B1747)], startPoint: .topLeading, endPoint: .bottomTrailing)
                .ignoresSafeArea()
            if let results {
                let passed = results.filter { $0.passed }.count
                let all = passed == results.count
                VStack(alignment: .leading, spacing: 0) {
                    HStack(spacing: 10) {
                        Image(systemName: all ? "checkmark.seal.fill" : "exclamationmark.triangle.fill")
                            .font(.system(size: 28, weight: .black))
                            .foregroundStyle(all ? Color(hex: 0x6EF0B0) : Color(hex: 0xFFD166))
                        VStack(alignment: .leading, spacing: 1) {
                            Text("iOS 引擎自检")
                                .font(.system(size: 23, weight: .black, design: .rounded))
                                .foregroundStyle(.white)
                            Text("真实引擎回归 · \(passed)/\(results.count) 通过")
                                .font(.system(size: 12.5, weight: .bold, design: .rounded))
                                .foregroundStyle(.white.opacity(0.78))
                        }
                        Spacer(minLength: 4)
                        Text(all ? "ALL PASS" : "CHECK")
                            .font(.system(size: 11, weight: .black, design: .monospaced))
                            .foregroundStyle(all ? Color(hex: 0x052B22) : .black)
                            .padding(.horizontal, 10)
                            .padding(.vertical, 6)
                            .background(Capsule().fill(all ? Color(hex: 0x6EF0B0) : Color(hex: 0xFFD166)))
                    }
                    .padding(.bottom, 12)
                    ScrollView(showsIndicators: false) {
                        VStack(spacing: 5) {
                            ForEach(results) { r in
                                HStack(alignment: .center, spacing: 7) {
                                    Image(systemName: r.passed ? "checkmark.circle.fill" : "xmark.octagon.fill")
                                        .font(.system(size: 13, weight: .black))
                                        .foregroundStyle(r.passed ? Color(hex: 0x6EF0B0) : Color(hex: 0xFF7B8E))
                                    VStack(alignment: .leading, spacing: 0) {
                                        Text(r.name)
                                            .font(.system(size: 12, weight: .heavy, design: .rounded))
                                            .foregroundStyle(.white)
                                            .lineLimit(1)
                                        Text(r.detail)
                                            .font(.system(size: 9.5, weight: .medium, design: .rounded))
                                            .foregroundStyle(.white.opacity(0.68))
                                            .lineLimit(1)
                                            .minimumScaleFactor(0.78)
                                    }
                                    Spacer(minLength: 0)
                                }
                                .padding(.horizontal, 9)
                                .padding(.vertical, 5)
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .background(
                                    RoundedRectangle(cornerRadius: 10, style: .continuous)
                                        .fill(.white.opacity(r.passed ? 0.07 : 0.15))
                                        .overlay(RoundedRectangle(cornerRadius: 10, style: .continuous).stroke(.white.opacity(0.1), lineWidth: 1))
                                )
                            }
                        }
                    }
                    Text("仅 -demo selftest 运行 · 正常游玩不会触发")
                        .font(.system(size: 9.5, weight: .semibold, design: .rounded))
                        .foregroundStyle(.white.opacity(0.45))
                        .frame(maxWidth: .infinity)
                        .padding(.top, 7)
                }
                .padding(.horizontal, 14)
                .padding(.top, 16)
                .padding(.bottom, 6)
            } else {
                VStack(spacing: 14) {
                    ZStack {
                        Circle()
                            .fill(Color(hex: 0x6C57E8).opacity(0.35))
                            .frame(width: 74, height: 74)
                        Circle()
                            .stroke(LinearGradient(colors: [Color(hex: 0xFFD36E), Color(hex: 0xFF8FB8), Color(hex: 0x8FC7FF)], startPoint: .topLeading, endPoint: .bottomTrailing), lineWidth: 3)
                            .frame(width: 74, height: 74)
                        ProgressView().tint(.white).scaleEffect(1.25)
                    }
                    Text("正在运行 iOS 引擎自检…")
                        .font(.game(16, .black))
                        .foregroundStyle(.white)
                    Text("交换 · 倒带 · 裂缝冻结 · 特殊棋子 · 组合技 · AURA")
                        .font(.system(size: 11, weight: .semibold, design: .rounded))
                        .foregroundStyle(.white.opacity(0.65))
                        .multilineTextAlignment(.center)
                        .padding(.horizontal, 24)
                    Text("第 \(LevelGuide.finalPlayableID) 关 · \(LevelGuide.chapterCount) 章冒险已装载")
                        .font(.system(size: 10, weight: .heavy, design: .rounded))
                        .foregroundStyle(Color(hex: 0xFFD36E).opacity(0.9))
                }
            }
        }
        .statusBarHidden(true)
        .animation(.easeInOut(duration: 0.32), value: results?.count)
    }
}
