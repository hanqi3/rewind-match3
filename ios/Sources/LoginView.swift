import SwiftUI

struct LogoBadge: View {
    var size: CGFloat = 108
    var body: some View {
        let s = size
        ZStack {
            RoundedRectangle(cornerRadius: s * 0.27, style: .continuous)
                .fill(LinearGradient(colors: [Color(hex: 0x3436B8), Color(hex: 0x181D78), Color(hex: 0x0D42A5)], startPoint: .topLeading, endPoint: .bottomTrailing))
                .overlay(
                    RoundedRectangle(cornerRadius: s * 0.27, style: .continuous)
                        .stroke(LinearGradient(colors: [Color(hex: 0xFFF5B8), Color(hex: 0xFFC83D), Color(hex: 0xD57A08)], startPoint: .topLeading, endPoint: .bottomTrailing), lineWidth: s * 0.06)
                )
                .overlay(
                    RoundedRectangle(cornerRadius: s * 0.205, style: .continuous)
                        .stroke(.white.opacity(0.28), lineWidth: s * 0.02)
                        .padding(s * 0.085)
                )
                .overlay(
                    Circle()
                        .fill(RadialGradient(colors: [Color(hex: 0x66E6FF).opacity(0.55), .clear], center: .center, startRadius: 2, endRadius: s * 0.5))
                        .padding(s * 0.05)
                )
            // clock rim
            Circle()
                .stroke(LinearGradient(colors: [Color(hex: 0xFFF1A4), Color(hex: 0xFFC43C)], startPoint: .top, endPoint: .bottom), lineWidth: s * 0.055)
                .frame(width: s * 0.60, height: s * 0.60)
                .offset(y: -s * 0.08)
            Image(systemName: "clock.fill")
                .font(.system(size: s * 0.50, weight: .regular))
                .foregroundStyle(LinearGradient(colors: [Color(hex: 0xFFF9D8), Color(hex: 0xFFD65A)], startPoint: .top, endPoint: .bottom))
                .offset(y: -s * 0.08)
            Image(uiImage: GemPainter.shared.image(type: 0))
                .resizable().interpolation(.high)
                .frame(width: s * 0.34, height: s * 0.34)
                .offset(x: -s * 0.26, y: s * 0.20)
            Image(uiImage: GemPainter.shared.image(type: 2))
                .resizable().interpolation(.high)
                .frame(width: s * 0.34, height: s * 0.34)
                .offset(x: s * 0.27, y: s * 0.20)
            Image(uiImage: GemPainter.shared.image(type: 1))
                .resizable().interpolation(.high)
                .frame(width: s * 0.42, height: s * 0.42)
                .offset(y: s * 0.23)
        }
        .frame(width: s, height: s)
        .shadow(color: Color(hex: 0x0A083F).opacity(0.55), radius: 16, y: 10)
    }
}

struct LoginView: View {
    @EnvironmentObject private var app: AppModel
    @State private var name = ""
    @State private var email = ""
    @State private var appear = false
    @State private var float = false
    @FocusState private var focusedField: Field?

    enum Field { case name, email }

    private var emailOK: Bool {
        let e = email.trimmingCharacters(in: .whitespacesAndNewlines)
        if e.isEmpty { return true }
        guard let at = e.firstIndex(of: "@"), at != e.startIndex, e.lastIndex(of: "@") == at else { return false }
        let domain = e[e.index(after: at)...]
        return domain.contains(".") && !domain.hasSuffix(".") && !e.contains(" ")
    }

    var body: some View {
        ZStack {
            TimeBackdrop(bright: false)
            // bokeh glows
            GeometryReader { g in
                Circle().fill(RadialGradient(colors: [Color(hex: 0xFFD65A).opacity(0.32), .clear], center: .center, startRadius: 4, endRadius: 180))
                    .frame(width: 340, height: 340)
                    .position(x: g.size.width * 0.86, y: g.size.height * 0.12)
                Circle().fill(RadialGradient(colors: [Color(hex: 0x5BE7FF).opacity(0.32), .clear], center: .center, startRadius: 4, endRadius: 200))
                    .frame(width: 360, height: 360)
                    .position(x: g.size.width * 0.08, y: g.size.height * 0.30)
                ForEach(0..<9, id: \.self) { i in
                    SparkleShape()
                        .fill(Color.white.opacity(0.7))
                        .frame(width: CGFloat(7 + (i % 3) * 4), height: CGFloat(7 + (i % 3) * 4))
                        .position(x: g.size.width * CGFloat([0.1, 0.9, 0.22, 0.8, 0.06, 0.94, 0.5, 0.33, 0.7][i]),
                                  y: g.size.height * CGFloat([0.08, 0.16, 0.25, 0.31, 0.55, 0.48, 0.04, 0.72, 0.64][i]))
                        .opacity(float ? 0.25 : 0.9)
                        .animation(.easeInOut(duration: 1.6 + Double(i) * 0.24).repeatForever(autoreverses: true), value: float)
                }
            }
            ScrollView(showsIndicators: false) {
                VStack(spacing: 0) {
                    Spacer(minLength: 26)
                    LogoBadge(size: 106)
                        .offset(y: float ? -6 : 6)
                        .animation(.easeInOut(duration: 2.2).repeatForever(autoreverses: true), value: float)
                    Text("倒带三消")
                        .font(.game(46, .black))
                        .foregroundStyle(LinearGradient(colors: [.white, Color(hex: 0xFFF2B0), Color(hex: 0xFFC53D)], startPoint: .top, endPoint: .bottom))
                        .shadow(color: Color(hex: 0x1A0F55).opacity(0.65), radius: 0, x: 0, y: 4)
                        .shadow(color: Color(hex: 0xFFB62E).opacity(0.3), radius: 12)
                        .padding(.top, 12)
                    Text("拨回一刻 · 改写结局")
                        .font(.game(14, .heavy))
                        .foregroundStyle(.white.opacity(0.9))
                        .kerning(2.5)
                        .padding(.top, 2)
                    HStack(spacing: 5) {
                        featureChip(icon: "arrow.uturn.backward", text: "倒带改写", tint: Color(hex: 0xFFE36E))
                        featureChip(icon: "sparkles", text: "特殊棋子连招", tint: Color(hex: 0xFF9ED2))
                        featureChip(icon: "map.fill", text: "\(LevelGuide.playable.count) 关 · \(LevelGuide.chapterCount) 章", tint: Color(hex: 0x8EF2FF))
                    }
                    .padding(.top, 10)
                    .padding(.horizontal, 14)
                    Spacer(minLength: 20)
                    FrostedCard(padding: 18, radius: 30) {
                        VStack(alignment: .leading, spacing: 12) {
                            HStack(alignment: .center, spacing: 9) {
                                ClockMascot(size: 46, mood: .happy)
                                VStack(alignment: .leading, spacing: 1) {
                                    Text("欢迎来到时砂王庭")
                                        .font(.game(19, .black))
                                        .foregroundStyle(Color.ink)
                                    Text("创建你的本机档案，和嘀嗒一起冒险")
                                        .font(.game(11.5, .semibold))
                                        .foregroundStyle(Color.inkSoft)
                                }
                                Spacer(minLength: 0)
                            }
                            InputField(icon: "person.fill", placeholder: "给自己起个名字（默认：时之旅人）", text: $name, focused: $focusedField, equals: .name)
                                .onSubmit { focusedField = .email }
                            InputField(icon: "envelope.fill", placeholder: "邮箱（选填，仅保存在本机）", text: $email, focused: $focusedField, equals: .email, keyboard: .emailAddress)
                                .onSubmit { attemptLogin() }
                            if !emailOK {
                                HStack(spacing: 5) {
                                    Image(systemName: "exclamationmark.circle.fill")
                                    Text("邮箱格式好像不太对，检查一下 @ 和域名吧")
                                }
                                .font(.game(10.5, .heavy))
                                .foregroundStyle(Color.danger)
                                .padding(.horizontal, 4)
                            }
                            GoldButton(title: "开启时间旅程", icon: "arrow.right.circle.fill", height: 56, fontSize: 21) {
                                attemptLogin()
                            }
                            .disabled(!emailOK)
                            .opacity(emailOK ? 1 : 0.55)
                            Button(action: {
                                Haptics.tap()
                                app.login(name: "", email: "")
                            }) {
                                HStack(spacing: 5) {
                                    Text("以旅人身份快速开始")
                                        .font(.game(13.5, .heavy))
                                    Image(systemName: "arrow.right")
                                        .font(.system(size: 11, weight: .black))
                                }
                                .foregroundStyle(Color(hex: 0x5A49D8))
                                .frame(maxWidth: .infinity)
                                .frame(height: 32)
                            }
                            .buttonStyle(PressableButtonStyle())
                            HStack(spacing: 6) {
                                Label("离线畅玩", systemImage: "wifi.slash")
                                Text("·")
                                Label("进度仅保存在本机", systemImage: "lock.shield.fill")
                            }
                            .font(.game(10, .bold))
                            .foregroundStyle(Color.inkSoft.opacity(0.85))
                            .frame(maxWidth: .infinity)
                        }
                    }
                    .padding(.horizontal, 22)
                    .opacity(appear ? 1 : 0)
                    .offset(y: appear ? 0 : 26)
                    Spacer(minLength: 18)
                    Text("单机离线版 · \(LevelGuide.playable.count) 关 \(LevelGuide.chapterCount) 章冒险 · 登录即创建本机档案")
                        .font(.game(10.5, .semibold))
                        .foregroundStyle(.white.opacity(0.62))
                        .padding(.bottom, 12)
                }
                .frame(minHeight: 0)
            }
            .scrollDismissesKeyboard(.interactively)
        }
        .onAppear {
            withAnimation(.spring(response: 0.55, dampingFraction: 0.86)) { appear = true }
            float = true
        }
        .onTapGesture { focusedField = nil }
        .statusBarHidden(true)
    }

    private func attemptLogin() {
        guard emailOK else { Haptics.error(); return }
        focusedField = nil
        app.login(name: name, email: email)
    }

    private func featureChip(icon: String, text: String, tint: Color) -> some View {
        HStack(spacing: 3) {
            Image(systemName: icon)
                .font(.system(size: 8.5, weight: .black))
                .foregroundStyle(tint)
            Text(text)
                .font(.game(9.5, .heavy))
                .foregroundStyle(.white.opacity(0.96))
                .lineLimit(1)
                .minimumScaleFactor(0.75)
        }
        .padding(.horizontal, 8)
        .frame(height: 25)
        .background(
            Capsule()
                .fill(Color(hex: 0x1B1B6A).opacity(0.6))
                .overlay(Capsule().stroke(.white.opacity(0.28), lineWidth: 1))
        )
    }
}

struct InputField: View {
    let icon: String
    let placeholder: String
    @Binding var text: String
    var focused: FocusState<LoginView.Field?>.Binding
    let equals: LoginView.Field
    var keyboard: UIKeyboardType = .default

    var body: some View {
        HStack(spacing: 9) {
            ZStack {
                Circle().fill(LinearGradient(colors: [Color(hex: 0x8F84FF), Color(hex: 0x6551EA)], startPoint: .top, endPoint: .bottom))
                Image(systemName: icon)
                    .font(.system(size: 12, weight: .black))
                    .foregroundStyle(.white)
            }
            .frame(width: 28, height: 28)
            TextField(placeholder, text: $text)
                .font(.game(14, .heavy))
                .foregroundStyle(Color.ink)
                .focused(focused, equals: equals)
                .keyboardType(keyboard)
                .textInputAutocapitalization(keyboard == .emailAddress ? .never : .words)
                .autocorrectionDisabled(true)
                .submitLabel(equals == .name ? .next : .go)
        }
        .padding(.horizontal, 10)
        .frame(height: 48)
        .background(
            RoundedRectangle(cornerRadius: 16, style: .continuous)
                .fill(Color(hex: 0xF4F0FF))
                .overlay(RoundedRectangle(cornerRadius: 16, style: .continuous).stroke(focused.wrappedValue == equals ? Color(hex: 0x7A63F2) : Color(hex: 0xE2DAF8), lineWidth: focused.wrappedValue == equals ? 1.8 : 1.2))
        )
    }
}
