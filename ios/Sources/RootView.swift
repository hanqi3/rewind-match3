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
                    .transition(.opacity.combined(with: .move(edge: .top)))
                    .zIndex(80)
                    .allowsHitTesting(false)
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
    }
}
