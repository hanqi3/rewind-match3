import SwiftUI
import UIKit
import Combine
import AVFoundation

enum AppScreen { case login, main }
enum MainTab: String, CaseIterable, Identifiable {
    case home, map, profile
    var id: String { rawValue }
    var title: String {
        switch self { case .home: return "王国"; case .map: return "冒险"; case .profile: return "我的" }
    }
    var icon: String {
        switch self { case .home: return "house.fill"; case .map: return "map.fill"; case .profile: return "person.fill" }
    }
}

struct PregameContext: Identifiable {
    let id = UUID()
    let level: LevelDefinition
    let difficulty: DifficultyProfile
    let adaptiveEnabled: Bool
}

struct PlaySession: Identifiable {
    let id = UUID()
    let level: LevelDefinition
    let difficulty: DifficultyProfile
    let isTutorial: Bool
    var demoPreset: String? = nil
}

@MainActor
final class AppModel: ObservableObject {
    @Published var profile: PlayerProfile?
    @Published var screen: AppScreen = .login
    @Published var tab: MainTab = .home
    @Published var pregame: PregameContext?
    @Published var session: PlaySession?
    @Published var showSettings = false
    @Published var showHelp = false
    @Published var pendingTutorialPrompt = false
    @Published var toastText: String?
    @Published var showDailyReward = false
    /// Music bed switch. Stored in UserDefaults (not in PlayerProfile) so the
    /// Codable save schema stays untouched and old saves keep decoding.
    /// Setting it persists the preference and fades the music bed in/out.
    @Published var musicEnabled: Bool = AudioDirector.shared.isMusicEnabled {
        didSet {
            guard oldValue != musicEnabled else { return }
            audio.setMusicEnabled(musicEnabled)
        }
    }

    let demoScreen: String?
    var isDemo: Bool { demoScreen != nil }
    private let saveKey = "rw_ios_profile_v2"
    private let audio = AudioDirector.shared
    private var cancellables = Set<AnyCancellable>()
    private var reportedKeys: Set<String> = []
    private var toastTask: Task<Void, Never>?

    init() {
        let args = CommandLine.arguments
        if let i = args.firstIndex(of: "-demo"), i + 1 < args.count {
            demoScreen = args[i + 1]
        } else {
            demoScreen = nil
        }
        configureInitialState()
        audio.configure()
        audio.setMusicEnabled(musicEnabled)
        bindAudio()
    }

    /// Keeps the background music in sync with navigation: the game bed plays
    /// while a level session is on screen, the lobby bed everywhere else
    /// (login, home, map, profile, pregame, settings sheet…).
    private func bindAudio() {
        let loggedIn = $screen
            .map { $0 == .main }
            .removeDuplicates()
            .eraseToAnyPublisher()
        let inGame = $session
            .map { $0 != nil }
            .removeDuplicates()
            .eraseToAnyPublisher()
        Publishers.CombineLatest(loggedIn, inGame)
            .map { pair -> Bool in pair.0 && pair.1 }
            .removeDuplicates()
            .sink { [weak self] isGame in
                guard let self else { return }
                self.audio.setTrack(isGame ? .game : .lobby)
            }
            .store(in: &cancellables)
    }

    private func configureInitialState() {
        if let demo = demoScreen {
            configureDemo(demo)
            return
        }
        if let data = UserDefaults.standard.data(forKey: saveKey),
           let saved = try? JSONDecoder().decode(PlayerProfile.self, from: data) {
            profile = saved
            applySettings(saved.settings)
            screen = .main
        } else {
            profile = nil
            screen = .login
        }
    }

    private func applySettings(_ s: GameSettings) {
        SoundBox.shared.enabled = s.soundOn
        Haptics.enabled = s.hapticsOn
    }

    func save() {
        guard !isDemo, let profile else { return }
        if let data = try? JSONEncoder().encode(profile) {
            UserDefaults.standard.set(data, forKey: saveKey)
        }
    }

    // MARK: - Demo fixtures (simulator QA only; never persisted)

    private func configureDemo(_ demo: String) {
        var p = PlayerProfile(name: "时之旅人", email: "traveler@rewind.game")
        p.coins = 1680
        p.tutorialSeen = true
        p.adaptive = AdaptiveState(skill: 0.54, history: [
            AttemptSummary(date: Date().addingTimeInterval(-7200), levelID: 5, won: true, score: 5980, target: 5400, movesLeft: 4, movesTotal: 28, rewinds: 1, stars: 3),
            AttemptSummary(date: Date().addingTimeInterval(-3600), levelID: 6, won: true, score: 6280, target: 6000, movesLeft: 2, movesTotal: 28, rewinds: 2, stars: 2),
            AttemptSummary(date: Date().addingTimeInterval(-1200), levelID: 7, won: true, score: 6890, target: 6600, movesLeft: 5, movesTotal: 28, rewinds: 0, stars: 3)
        ])
        for id in 1...7 {
            let lv = Levels.all[id]
            let stars = [3, 3, 2, 3, 3, 2, 3][id - 1]
            p.progress[id] = LevelProgress(stars: stars, bestScore: Int(Double(lv.target) * (1.15 + Double(id) * 0.02)), wins: 1 + (id % 2), attempts: 3 + id % 2)
        }
        applySettings(p.settings)
        switch demo {
        case "login":
            profile = nil
            screen = .login
        case "home", "login_after":
            profile = p
            screen = .main
            tab = .home
        case "map":
            profile = p
            screen = .main
            tab = .map
        case "profile":
            profile = p
            screen = .main
            tab = .profile
        case "pregame":
            profile = p
            screen = .main
            tab = .map
            let lv = Levels.all[8]
            let diff = AdaptiveDifficulty.adjusted(lv, state: p.adaptive, enabled: true)
            pregame = PregameContext(level: lv, difficulty: diff, adaptiveEnabled: true)
        case "game":
            profile = p
            screen = .main
            let lv = Levels.all[8]
            let diff = AdaptiveDifficulty.adjusted(lv, state: p.adaptive, enabled: true)
            session = PlaySession(level: lv, difficulty: diff, isTutorial: false)
        case "tutorial":
            profile = p
            screen = .main
            let lv = Levels.all[0]
            let diff = AdaptiveDifficulty.adjusted(lv, state: p.adaptive, enabled: true)
            session = PlaySession(level: lv, difficulty: diff, isTutorial: true)
        case "settings":
            profile = p
            screen = .main
            tab = .home
            showSettings = true
        case "help":
            profile = p
            screen = .main
            tab = .home
            showHelp = true
        case "win", "lose", "freeze", "rewind", "paused":
            profile = p
            screen = .main
            tab = .map
            let lv = Levels.all[8]
            let diff = AdaptiveDifficulty.adjusted(lv, state: p.adaptive, enabled: true)
            session = PlaySession(level: lv, difficulty: diff, isTutorial: false, demoPreset: demo)
        case "selftest":
            profile = p
            screen = .main
            tab = .home
        default:
            profile = p
            screen = .main
            tab = .home
        }
    }

    // MARK: - Account

    func login(name: String, email: String) {
        let nm = name.trimmingCharacters(in: .whitespacesAndNewlines)
        let cleanName = nm.isEmpty ? "时之旅人" : String(nm.prefix(12))
        let em = email.trimmingCharacters(in: .whitespacesAndNewlines)
        let p = PlayerProfile(name: cleanName, email: em)
        profile = p
        pendingTutorialPrompt = true
        withAnimation(.spring(response: 0.5, dampingFraction: 0.86)) { screen = .main }
        save()
    }

    func logout() {
        profile = nil
        pendingTutorialPrompt = false
        showSettings = false
        withAnimation(.easeInOut(duration: 0.3)) { screen = .login }
        if !isDemo { UserDefaults.standard.removeObject(forKey: saveKey) }
    }

    // MARK: - Flow

    func makePregame(for level: LevelDefinition) -> PregameContext? {
        guard let p = profile else { return nil }
        let diff = AdaptiveDifficulty.adjusted(level, state: p.adaptive, enabled: p.settings.adaptiveOn)
        return PregameContext(level: level, difficulty: diff, adaptiveEnabled: p.settings.adaptiveOn)
    }

    func openPregame(_ level: LevelDefinition) {
        guard let ctx = makePregame(for: level) else { return }
        withAnimation(.spring(response: 0.38, dampingFraction: 0.86)) { pregame = ctx }
    }

    func startSession(from ctx: PregameContext) {
        Haptics.tap()
        let s = PlaySession(level: ctx.level, difficulty: ctx.difficulty, isTutorial: ctx.level.tutorial)
        withAnimation(.easeOut(duration: 0.2)) { pregame = nil }
        session = s
    }

    func startTutorial() {
        pendingTutorialPrompt = false
        guard let lv = Levels.all.first(where: { $0.tutorial }) else { return }
        if let ctx = makePregame(for: lv) { startSession(from: ctx) }
    }

    func continueAdventure() {
        guard let p = profile else { return }
        let id = p.nextLevelID
        if let lv = Levels.all.first(where: { $0.id == id }) { openPregame(lv) }
    }

    func enterMap() {
        withAnimation(.easeInOut(duration: 0.25)) { tab = .map }
    }

    /// Updates player settings. `music` is independent from the profile's
    /// legacy "sound" (SFX) switch and also works while logged out.
    func updateSetting(sound: Bool? = nil, haptics: Bool? = nil, adaptive: Bool? = nil, music: Bool? = nil) {
        if let music { setMusicEnabled(music) }
        guard var p = profile else { return }
        if let sound { p.settings.soundOn = sound }
        if let haptics { p.settings.hapticsOn = haptics }
        if let adaptive { p.settings.adaptiveOn = adaptive }
        profile = p
        applySettings(p.settings)
        save()
    }

    /// Explicit setter for the music bed toggle (persists + fades audio).
    func setMusicEnabled(_ enabled: Bool) {
        if musicEnabled != enabled {
            musicEnabled = enabled
        } else {
            audio.setMusicEnabled(enabled)
        }
    }

    /// Convenience for a header speaker button.
    func toggleMusic() {
        setMusicEnabled(!musicEnabled)
    }

    func showToast(_ text: String) {
        toastText = text
        toastTask?.cancel()
        toastTask = Task { [weak self] in
            try? await Task.sleep(nanoseconds: 1_800_000_000)
            guard let self, !Task.isCancelled else { return }
            if self.toastText == text { self.toastText = nil }
        }
    }

    // MARK: - Outcomes

    func reportOutcome(session: PlaySession, engine: GameEngine) {
        guard let p = profile else { return }
        let won = engine.phase == .won
        let key = "\(session.id.uuidString)-\(won)-\(engine.score)-\(engine.movesLeft)-\(engine.stats.rewinds)-\(engine.stats.matches)"
        guard !reportedKeys.contains(key) else { return }
        reportedKeys.insert(key)
        var np = p
        var prog = np.progress[session.level.id] ?? LevelProgress()
        prog.attempts += 1
        if won {
            prog.wins += 1
            prog.stars = max(prog.stars, engine.stars)
            prog.bestScore = max(prog.bestScore, engine.score)
            np.coins += engine.coinsEarned
            if !isDemo { np.coins = min(np.coins, 999_999) }
            if session.level.tutorial { np.tutorialSeen = true }
        }
        np.progress[session.level.id] = prog
        let summary = AttemptSummary(date: Date(), levelID: session.level.id, won: won, score: engine.score,
                                     target: engine.target, movesLeft: engine.movesLeft, movesTotal: engine.movesTotal,
                                     rewinds: engine.stats.rewinds, stars: engine.stars)
        np.adaptive = AdaptiveDifficulty.record(summary, state: np.adaptive)
        profile = np
        save()
    }

    func finishSession(_ session: PlaySession, engine: GameEngine, goNext: Bool) {
        self.session = nil
        guard goNext else { tab = .map; return }
        let nextID: Int
        if session.level.tutorial { nextID = 1 }
        else if session.level.id >= Levels.lastID { tab = .map; return }
        else { nextID = session.level.id + 1 }
        guard let p = profile, nextID <= p.unlockedMax, let lv = Levels.all.first(where: { $0.id == nextID }) else {
            tab = .map
            return
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.55) { [weak self] in
            self?.openPregame(lv)
        }
    }

    func replay(_ session: PlaySession) {
        guard let ctx = makePregame(for: session.level) else { return }
        self.session = nil
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.45) { [weak self] in
            self?.pregame = ctx
        }
    }
}
