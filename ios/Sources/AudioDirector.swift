import Foundation
import AVFoundation
import UIKit

/// Background music director for the native app.
///
/// Owns the two procedurally synthesized, seamlessly looping WAV beds
/// (`bgm_lobby.wav`, `bgm_game.wav`). Uses `AVAudioPlayer` with
/// `numberOfLoops = -1`, fades between tracks on a main-runloop timer, and
/// keeps behaving correctly across foreground/background transitions,
/// audio-session interruptions (calls, Siri, other apps), route changes
/// (headphones, Bluetooth, …) and media-services resets.
///
/// Music is completely independent from SFX (`SoundBox`): the music toggle,
/// the SFX (`GameSettings.soundOn`) switch and the system silent switch never
/// silence each other by accident.
///
/// Threading: all members are meant to be used from the main thread (AppModel
/// is `@MainActor`; the notification selectors and the fade timer fire on the
/// main thread / main run loop).
final class AudioDirector: NSObject {
    static let shared = AudioDirector()

    enum Track: String, Equatable {
        case lobby = "bgm_lobby"
        case game = "bgm_game"
    }

    /// UserDefaults key for the music preference. Lives outside `PlayerProfile`
    /// on purpose: the Codable model schema stays untouched, so old saves keep
    /// decoding and simply default to music ON.
    static let musicDefaultsKey = "rw_ios_music_enabled"

    /// On/off state of the music bed (persisted in UserDefaults, default ON).
    private(set) var isMusicEnabled: Bool
    /// The track the director wants to be audible right now (nil = silence).
    private(set) var currentTrack: Track?
    /// True while the app is inactive/backgrounded (willResignActive / didEnterBackground).
    private(set) var isSuspended = false
    /// True while an AV audio-session interruption is active.
    private(set) var isInterrupted = false
    /// True while a temporary duck request is active.
    private(set) var isDucked = false

    /// Full-volume gain for the music bed. The beds are RMS-normalised
    /// (≈ -17.8 / -17.2 dBFS) and then played at this gain so short SFX peaks
    /// stay clearly on top of the music.
    var baseVolume: Float = 0.60 {
        didSet { applyVolume() }
    }

    /// Multiplier applied while `setDucked(true)` is active.
    private(set) var duckLevel: Float = 1.0 {
        didSet { applyVolume() }
    }

    private var players: [Track: AVAudioPlayer] = [:]
    private var fadeTimer: Timer?
    private var fadeStep: Float = 0
    private var fadeTarget: Float = 1
    private var fadeCompletion: (() -> Void)?
    private var currentGain: Float = 1
    private var configured = false

    private override init() {
        let defaults = UserDefaults.standard
        if defaults.object(forKey: AudioDirector.musicDefaultsKey) == nil {
            isMusicEnabled = true
        } else {
            isMusicEnabled = defaults.bool(forKey: AudioDirector.musicDefaultsKey)
        }
        super.init()
    }

    deinit {
        fadeTimer?.invalidate()
        NotificationCenter.default.removeObserver(self)
    }

    // MARK: - Setup

    /// Call once at app start (`AppModel.init`). Safe to call repeatedly.
    func configure() {
        guard !configured else { return }
        configured = true
        let session = AVAudioSession.sharedInstance()
        // .ambient: mixes politely with other audio and honours the silent
        // switch — right for a casual game's music + SFX.
        try? session.setCategory(.ambient, mode: .default, options: [.mixWithOthers])
        let center = NotificationCenter.default
        center.addObserver(self, selector: #selector(handleInterruption(_:)),
                           name: AVAudioSession.interruptionNotification, object: nil)
        center.addObserver(self, selector: #selector(handleRouteChange(_:)),
                           name: AVAudioSession.routeChangeNotification, object: nil)
        center.addObserver(self, selector: #selector(handleMediaServicesReset),
                           name: AVAudioSession.mediaServicesWereResetNotification, object: nil)
        center.addObserver(self, selector: #selector(handleAppInactive),
                           name: UIApplication.willResignActiveNotification, object: nil)
        center.addObserver(self, selector: #selector(handleAppInactive),
                           name: UIApplication.didEnterBackgroundNotification, object: nil)
        center.addObserver(self, selector: #selector(handleAppActive),
                           name: UIApplication.didBecomeActiveNotification, object: nil)
    }

    // MARK: - Public controls

    /// Enable or disable the music bed. Persists the preference, fades out and
    /// stops the current player when disabled, fades back in when re-enabled.
    func setMusicEnabled(_ enabled: Bool) {
        UserDefaults.standard.set(enabled, forKey: AudioDirector.musicDefaultsKey)
        guard isMusicEnabled != enabled else {
            if enabled { resumeIfAllowed() }
            return
        }
        isMusicEnabled = enabled
        if enabled {
            currentGain = 0
            applyVolume()
            resumeIfAllowed()
        } else if let track = currentTrack, let player = players[track], player.isPlaying {
            startFade(to: 0, duration: 0.32) { [weak self] in
                guard let self else { return }
                if let t = self.currentTrack, let p = self.players[t] {
                    p.stop()
                    p.currentTime = 0
                }
                self.currentGain = 0
            }
        } else {
            cancelFade()
            currentGain = 0
            applyVolume()
        }
    }

    /// Switch the music bed (`.lobby` outside a level, `.game` while playing).
    /// Passing the current track again only makes sure the bed is running
    /// (e.g. re-checks after an interruption) and never restarts it.
    func setTrack(_ track: Track?) {
        guard track != currentTrack else {
            if track != nil { resumeIfAllowed() }
            return
        }
        cancelFade()
        for (key, player) in players where key != track {
            player.stop()
            player.currentTime = 0
            player.volume = 0
        }
        currentTrack = track
        guard let track else {
            currentGain = 0
            return
        }
        guard let player = player(for: track) else {
            // Asset missing from the bundle: stay silent instead of crashing.
            currentGain = 0
            return
        }
        player.stop()
        player.currentTime = 0
        player.numberOfLoops = -1
        if isMusicEnabled && !isSuspended && !isInterrupted {
            activateSession()
            currentGain = 0
            _ = player.prepareToPlay()
            player.volume = 0
            _ = player.play()
            startFade(to: 1, duration: 0.7)
        } else {
            currentGain = 1
            applyVolume()
        }
    }

    /// Stop all music immediately and deactivate the audio session.
    /// The normal flow never needs this (the lobby bed simply takes over).
    func stopMusic() {
        cancelFade()
        setTrack(nil)
        try? AVAudioSession.sharedInstance().setActive(false, options: [.notifyOthersOnDeactivation])
    }

    /// Temporarily lower the music (0…1 multiplier) e.g. for a cinematic beat.
    func setDucked(_ ducked: Bool, level: Float = 0.45) {
        isDucked = ducked
        duckLevel = ducked ? max(0, min(1, level)) : 1.0
    }

    // MARK: - Player management

    private func player(for track: Track) -> AVAudioPlayer? {
        if let existing = players[track] { return existing }
        guard let url = Bundle.main.url(forResource: track.rawValue, withExtension: "wav"),
              let player = try? AVAudioPlayer(contentsOf: url) else { return nil }
        player.numberOfLoops = -1
        _ = player.prepareToPlay()
        players[track] = player
        return player
    }

    private func activateSession() {
        let session = AVAudioSession.sharedInstance()
        try? session.setCategory(.ambient, mode: .default, options: [.mixWithOthers])
        try? session.setActive(true)
    }

    private func applyVolume() {
        guard let track = currentTrack, let player = players[track] else { return }
        let duck: Float = isDucked ? duckLevel : 1.0
        player.volume = max(0, min(1, baseVolume * currentGain * duck))
    }

    // MARK: - Fades (non-blocking, 30 ms timer on the main run loop)

    private func cancelFade() {
        fadeTimer?.invalidate()
        fadeTimer = nil
        fadeCompletion = nil
    }

    private func startFade(to target: Float, duration: TimeInterval, completion: (() -> Void)? = nil) {
        cancelFade()
        fadeTarget = max(0, min(1, target))
        fadeCompletion = completion
        let ticks = max(1, Int((duration / 0.03).rounded()))
        if ticks <= 1 || abs(fadeTarget - currentGain) < 0.001 {
            currentGain = fadeTarget
            applyVolume()
            let done = fadeCompletion
            fadeCompletion = nil
            done?()
            return
        }
        fadeStep = (fadeTarget - currentGain) / Float(ticks)
        let timer = Timer(timeInterval: 0.03, target: self, selector: #selector(tickFade),
                          userInfo: nil, repeats: true)
        RunLoop.main.add(timer, forMode: .common)
        fadeTimer = timer
    }

    @objc private func tickFade() {
        currentGain += fadeStep
        let reached = fadeStep >= 0 ? currentGain >= fadeTarget : currentGain <= fadeTarget
        if reached {
            currentGain = fadeTarget
            let timer = fadeTimer
            fadeTimer = nil
            timer?.invalidate()
            applyVolume()
            let done = fadeCompletion
            fadeCompletion = nil
            done?()
        } else {
            applyVolume()
        }
    }

    // MARK: - Resume / suspend

    private var shouldPlay: Bool {
        isMusicEnabled && !isSuspended && !isInterrupted && currentTrack != nil
    }

    private func resumeIfAllowed() {
        guard shouldPlay, let track = currentTrack else { return }
        guard let player = player(for: track) else { return }
        activateSession()
        player.numberOfLoops = -1
        if !player.isPlaying {
            if player.currentTime >= max(0, player.duration - 0.05) { player.currentTime = 0 }
            _ = player.prepareToPlay()
            _ = player.play()
        }
        applyVolume()
        startFade(to: 1, duration: 0.45)
    }

    private func suspendPlayback(deactivate: Bool) {
        cancelFade()
        if let track = currentTrack, let player = players[track], player.isPlaying {
            // Pause (not stop) so playback continues seamlessly where it left off.
            player.pause()
        }
        if deactivate {
            try? AVAudioSession.sharedInstance().setActive(false, options: [.notifyOthersOnDeactivation])
        }
    }

    // MARK: - Notifications

    @objc private func handleAppInactive() {
        guard !isSuspended else { return }
        isSuspended = true
        suspendPlayback(deactivate: true)
    }

    @objc private func handleAppActive() {
        if isSuspended { isSuspended = false }
        resumeIfAllowed()
    }

    @objc private func handleInterruption(_ note: Notification) {
        guard let raw = note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt,
              let type = AVAudioSession.InterruptionType(rawValue: raw) else { return }
        switch type {
        case .began:
            isInterrupted = true
            suspendPlayback(deactivate: false)
        case .ended:
            isInterrupted = false
            resumeIfAllowed()
        @unknown default:
            break
        }
    }

    @objc private func handleRouteChange(_ note: Notification) {
        guard let raw = note.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt,
              let reason = AVAudioSession.RouteChangeReason(rawValue: raw) else { return }
        switch reason {
        case .newDeviceAvailable, .oldDeviceUnavailable, .categoryChange,
             .override, .wakeFromSleep, .routeConfigurationChange:
            // Headphones unplugged / Bluetooth connected etc.: re-activate the
            // session and keep the bed going through the new route.
            resumeIfAllowed()
        default:
            break
        }
    }

    @objc private func handleMediaServicesReset() {
        // Existing AVAudioPlayer instances are invalid after a media-services reset.
        cancelFade()
        players.removeAll()
        currentGain = 1
        if let track = currentTrack { _ = player(for: track) }
        resumeIfAllowed()
    }
}
