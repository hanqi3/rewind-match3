import SwiftUI
import Combine
import UIKit

enum ToolKind: Int, CaseIterable, Identifiable {
    case shuffle = 0, col = 1, row = 2
    var id: Int { rawValue }
    var title: String {
        switch self { case .shuffle: return "洗牌"; case .col: return "清列"; case .row: return "清行" }
    }
    var caption: String {
        switch self { case .shuffle: return "重排 · 不耗步数"; case .col: return "清除整列 · 1 步"; case .row: return "清除整行 · 1 步" }
    }
    var icon: String {
        switch self { case .shuffle: return "shuffle"; case .col: return "rectangle.split.3x1"; case .row: return "rectangle.split.1x2" }
    }
}

enum GamePhase: Equatable { case playing, won, lost }

struct Snapshot {
    let cells: [Gem?]
    let score: Int
    let movesLeft: Int
}

struct CoachMessage: Identifiable, Equatable {
    let id = UUID()
    let title: String
    let text: String
    let icon: String
    init(title: String, text: String, icon: String) {
        self.title = title
        self.text = text
        self.icon = icon
    }
}

struct BannerMessage: Identifiable {
    enum Tint { case cyan, gold, purple, pink, emerald }
    let id = UUID()
    let title: String
    let subtitle: String
    let icon: String
    let tint: Tint
    init(title: String, subtitle: String, icon: String, tint: Tint) {
        self.title = title
        self.subtitle = subtitle
        self.icon = icon
        self.tint = tint
    }
}

struct ScorePop: Identifiable {
    let id = UUID()
    let pos: Pos
    let text: String
    let color: Color
    init(pos: Pos, text: String, color: Color) {
        self.pos = pos
        self.text = text
        self.color = color
    }
}

struct Burst: Identifiable {
    let id = UUID()
    let pos: Pos
    let type: Int
    let born: Date
    let seed: Int
    init(pos: Pos, type: Int, born: Date, seed: Int) {
        self.pos = pos
        self.type = type
        self.born = born
        self.seed = seed
    }
}

struct GameStats: Equatable {
    var matches: Int = 0
    var cascades: Int = 0
    var bestChain: Int = 0
    var rewinds: Int = 0
    var freezes: Int = 0
    var locksBroken: Int = 0
    var specialsMade: Int = 0
    var specialsCleared: Int = 0
    var collapses: Int = 0
}

struct MatchRun {
    let cells: [Pos]
    let horizontal: Bool
    let type: Int
}

struct MatchInfo {
    var runs: [MatchRun] = []
    var clear: Set<Pos> = []
    var crossings: Set<Pos> = []
}

@MainActor
final class GameEngine: ObservableObject {
    /// Global pause multiplier. Production stays at 1.0; the automated
    /// self-test lowers it so the real async pipeline can run quickly.
    static var animationScale: Double = 1.0

    let level: LevelDefinition
    let difficulty: DifficultyProfile
    let isDemo: Bool

    @Published var cells: [Gem?] = Array(repeating: nil, count: 64)
    @Published var score: Int = 0
    @Published var movesLeft: Int
    @Published var target: Int
    @Published var timeSand: Int
    @Published var crystals: Int = 0
    @Published var lockCount: Int = 0
    @Published var phase: GamePhase = .playing
    @Published var busy: Bool = false
    @Published var selected: Pos? = nil
    @Published var toolMode: ToolKind? = nil
    @Published var toolsLeft: [Int] = [1, 1, 1]
    @Published var rewindChain: Int = 0
    @Published var historyCount: Int = 0
    @Published var isFrozen: Bool = false
    @Published var freezeSecondsLeft: Double = 0
    @Published var isRewinding: Bool = false
    @Published var stars: Int = 0
    @Published var coinsEarned: Int = 0
    @Published var stats = GameStats()
    @Published var tutorialStep: Int = 0
    @Published var coach: CoachMessage? = nil
    @Published var banner: BannerMessage? = nil
    @Published var toastText: String? = nil
    @Published var scorePops: [ScorePop] = []
    @Published var bursts: [Burst] = []
    @Published var vanish: [VanishGem] = []
    @Published var hintCells: [Pos] = []

    let movesTotal: Int
    private var history: [Snapshot] = []
    private var freezeTask: Task<Void, Never>?
    private var bannerTask: Task<Void, Never>?
    private var toastTask: Task<Void, Never>?

    struct VanishGem: Identifiable {
        let id = UUID()
        let pos: Pos
        let gem: Gem
        init(pos: Pos, gem: Gem) {
            self.pos = pos
            self.gem = gem
        }
    }

    init(level: LevelDefinition, difficulty: DifficultyProfile, demo: Bool = false, preset: String = "") {
        self.level = level
        self.difficulty = difficulty
        self.isDemo = demo
        self.target = difficulty.target
        self.movesLeft = difficulty.moves
        self.movesTotal = difficulty.moves
        self.timeSand = difficulty.timeSand
        buildInitialBoard()
        if level.tutorial {
            tutorialStep = 0
            coach = CoachMessage(title: "欢迎来到时砂王庭", text: "我是时钟精灵「嘀嗒」。滑动两颗相邻宝石，让三颗同色连成一线；我带你把时间握在手里。", icon: "sparkles")
        }
        applyDemoPreset(preset)
    }

    /// Visual fixtures for simulator QA/screenshots only. Never reached in a
    /// normal session because `preset` is empty unless `-demo` was passed.
    private func applyDemoPreset(_ preset: String) {
        switch preset {
        case "win":
            score = target + Int(Double(target) * 0.17)
            movesLeft = max(2, movesTotal - 9)
            crystals = difficulty.crystalRequired
            lockCount = 0
            for i in cells.indices where cells[i]?.locked == true {
                cells[i]?.lockHP = 0
                cells[i]?.lockTimer = nil
            }
            phase = .won
            stars = 3
            coinsEarned = level.rewardCoins + stars * 15
        case "lose":
            score = max(0, target - 700)
            movesLeft = 0
            historyCount = 1
            timeSand = max(1, timeSand - 1)
            phase = .lost
        case "freeze":
            isFrozen = true
            freezeSecondsLeft = 3.0
            for p in [Pos(2, 2), Pos(4, 4), Pos(6, 1)] where cells[p.index]?.locked != true {
                cells[p.index]?.cracked = true
            }
        case "rewind":
            isRewinding = true
            busy = true
            historyCount = 1
            timeSand = max(1, timeSand - 1)
        default:
            break
        }
    }

    // MARK: - Board creation

    private func buildInitialBoard() {
        for _ in 0..<120 {
            var fresh = Array<Gem?>(repeating: nil, count: 64)
            for r in 0..<8 {
                for c in 0..<8 {
                    var options = Array(0..<6)
                    if c >= 2, let g1 = fresh[r * 8 + c - 1]?.type, let g2 = fresh[r * 8 + c - 2]?.type, g1 == g2 {
                        options.removeAll { $0 == g1 }
                    }
                    if r >= 2, let g1 = fresh[(r - 1) * 8 + c]?.type, let g2 = fresh[(r - 2) * 8 + c]?.type, g1 == g2 {
                        options.removeAll { $0 == g1 }
                    }
                    let type = options.randomElement() ?? Int.random(in: 0..<6)
                    fresh[r * 8 + c] = Gem(type: type)
                }
            }
            for lock in difficulty.locks {
                let i = lock.cell.index
                fresh[i]?.lockHP = lock.hp
                fresh[i]?.lockTimer = lock.timer
            }
            if Self.hasValidMove(fresh) && !Self.hasMatch(fresh) {
                cells = fresh
                lockCount = difficulty.locks.count
                return
            }
        }
        // Extremely unlikely fallback: make a couple of forced matches by hand.
        var fresh = Array<Gem?>(repeating: nil, count: 64)
        for r in 0..<8 { for c in 0..<8 { fresh[r * 8 + c] = Gem(type: (r * 2 + c) % 6) } }
        for lock in difficulty.locks {
            let i = lock.cell.index
            fresh[i]?.lockHP = lock.hp
            fresh[i]?.lockTimer = lock.timer
        }
        cells = fresh
        lockCount = difficulty.locks.count
    }

    static func hasMatch(_ arr: [Gem?]) -> Bool {
        for r in 0..<8 {
            for c in 0..<6 {
                let a = arr[r * 8 + c], b = arr[r * 8 + c + 1], d = arr[r * 8 + c + 2]
                if let a, let b, let d, !a.locked, !b.locked, !d.locked, a.type == b.type, b.type == d.type { return true }
            }
        }
        for c in 0..<8 {
            for r in 0..<6 {
                let a = arr[r * 8 + c], b = arr[(r + 1) * 8 + c], d = arr[(r + 3 - 1 + 0) * 8 + c]
                if let a, let b, let d, !a.locked, !b.locked, !d.locked, a.type == b.type, b.type == d.type { return true }
            }
        }
        return false
    }

    static func hasValidMove(_ arr: [Gem?]) -> Bool {
        var copy = arr
        for i in 0..<64 {
            guard let g = copy[i], !g.locked else { continue }
            let r = i / 8, c = i % 8
            if c < 7, let other = copy[i + 1], !other.locked, other.type != g.type {
                copy.swapAt(i, i + 1)
                let ok = hasMatch(copy)
                copy.swapAt(i, i + 1)
                if ok { return true }
            }
            if r < 7, let other = copy[i + 8], !other.locked, other.type != g.type {
                copy.swapAt(i, i + 8)
                let ok = hasMatch(copy)
                copy.swapAt(i, i + 8)
                if ok { return true }
            }
        }
        return false
    }

    private func hasValidMove() -> Bool { Self.hasValidMove(cells) }

    // MARK: - Derived UI state

    var canRewind: Bool {
        timeSand > 0 && historyCount > 0 && !busy && !isRewinding && !isFrozen && (phase == .playing || phase == .lost)
    }
    var progressToTarget: Double { min(1, Double(score) / Double(max(1, target))) }
    var goalText: String {
        if score < target { return "还差 \(target - score) 分" }
        if lockCount > 0 { return "还差 \(lockCount) 把时间锁" }
        let need = max(0, difficulty.crystalRequired - crystals)
        if need > 0 { return "还差 \(need) 颗时间晶体" }
        if level.tutorial && tutorialStep < 2 { return "试试倒带一次" }
        return "目标已达成！"
    }
    var tutorialGated: Bool { level.tutorial && tutorialStep < 2 }
    var activeToolInstruction: String? {
        switch toolMode {
        case .col: return "点击棋盘任意一格，清除它所在的整列 · 消耗 1 步"
        case .row: return "点击棋盘任意一格，清除它所在的整行 · 消耗 1 步"
        default: return nil
        }
    }

    // MARK: - Input

    func tap(_ p: Pos) {
        guard phase == .playing, !busy, !isRewinding else { return }
        guard (0..<8).contains(p.r), (0..<8).contains(p.c) else { return }
        if let mode = toolMode {
            if mode == .shuffle { return }
            useLineTool(mode, at: p)
            return
        }
        guard let gem = cells[p.index] else { return }
        if gem.locked {
            showToast("时间锁固定着这颗宝石 · 先消除它旁边的宝石")
            Haptics.error()
            return
        }
        Haptics.tap()
        SoundBox.shared.play("tap", volume: 0.45)
        if let sel = selected {
            if sel == p {
                selected = nil
            } else if Self.adjacent(sel, p) {
                selected = nil
                beginSwap(sel, p)
            } else {
                selected = p
            }
        } else {
            selected = p
        }
    }

    func swipe(from a: Pos, to b: Pos) {
        guard phase == .playing, !busy, !isRewinding, toolMode == nil else { return }
        guard Self.adjacent(a, b) else { selected = nil; return }
        selected = nil
        beginSwap(a, b)
    }

    private static func adjacent(_ a: Pos, _ b: Pos) -> Bool {
        abs(a.r - b.r) + abs(a.c - b.c) == 1
    }

    private func beginSwap(_ a: Pos, _ b: Pos) {
        Task { await trySwap(a, b) }
    }

    private func trySwap(_ a: Pos, _ b: Pos) async {
        guard phase == .playing, !busy, !isRewinding else { return }
        guard let ga = cells[a.index], let gb = cells[b.index], !ga.locked, !gb.locked else {
            showToast("被锁住的宝石不能交换")
            Haptics.error()
            return
        }
        busy = true
        toolMode = nil
        selected = nil
        hintCells = []
        let before = Snapshot(cells: cells, score: score, movesLeft: movesLeft)
        withAnimation(.spring(response: 0.22, dampingFraction: 0.8)) {
            cells.swapAt(a.index, b.index)
        }
        await pause(0.22)
        guard !findMatches().runs.isEmpty else {
            withAnimation(.spring(response: 0.22, dampingFraction: 0.8)) {
                cells.swapAt(a.index, b.index)
            }
            Haptics.error()
            SoundBox.shared.play("tap", volume: 0.35)
            await pause(0.2)
            busy = false
            return
        }
        let freeMove = isFrozen
        if freeMove {
            rewindChain = 0
        } else {
            history.append(before)
            if history.count > 16 { history.removeFirst(history.count - 16) }
            historyCount = history.count
            movesLeft -= 1
            rewindChain = 0
            tickTimedLocks()
        }
        if level.tutorial && tutorialStep == 0 {
            tutorialStep = 1
            coach = CoachMessage(title: "时间留下了残影", text: "看到右上角的「倒带」了吗？点它，花 1 枚时砂回到你刚交换之前——分数、步数、棋盘都会复原。", icon: "arrow.uturn.backward.circle.fill")
        }
        await runCascade(chainStart: 1, presetClear: nil)
        settleAfterCascade()
    }

    // MARK: - Matching

    func findMatches() -> MatchInfo {
        var info = MatchInfo()
        // horizontal runs
        for r in 0..<8 {
            var c = 0
            while c < 8 {
                guard let first = cells[r * 8 + c], !first.locked else { c += 1; continue }
                var end = c
                while end + 1 < 8, let next = cells[r * 8 + end + 1], !next.locked, next.type == first.type { end += 1 }
                let len = end - c + 1
                if len >= 3 {
                    let positions = (c...end).map { Pos(r, $0) }
                    info.runs.append(MatchRun(cells: positions, horizontal: true, type: first.type))
                    info.clear.formUnion(positions)
                }
                c = end + 1
            }
        }
        // vertical runs
        for c in 0..<8 {
            var r = 0
            while r < 8 {
                guard let first = cells[r * 8 + c], !first.locked else { r += 1; continue }
                var end = r
                while end + 1 < 8, let next = cells[(end + 1) * 8 + c], !next.locked, next.type == first.type { end += 1 }
                let len = end - r + 1
                if len >= 3 {
                    let positions = (r...end).map { Pos($0, c) }
                    info.runs.append(MatchRun(cells: positions, horizontal: false, type: first.type))
                    info.clear.formUnion(positions)
                }
                r = end + 1
            }
        }
        let hs = Set(info.runs.filter { $0.horizontal }.flatMap { $0.cells })
        let vs = Set(info.runs.filter { !$0.horizontal }.flatMap { $0.cells })
        info.crossings = hs.intersection(vs)
        return info
    }

    private func preferredSpawn(_ run: MatchRun, _ info: MatchInfo, swapA: Pos?, swapB: Pos?) -> Pos? {
        let candidates = [swapB, swapA].compactMap { $0 }
        for p in candidates where run.cells.contains(p) {
            if let g = cells[p.index], !g.locked { return p }
        }
        let middle = run.cells[run.cells.count / 2]
        if let g = cells[middle.index], !g.locked { return middle }
        return run.cells.first { cells[$0.index]?.locked == false }
    }

    // MARK: - Cascade pipeline

    private func runCascade(chainStart: Int, presetClear: Set<Pos>?) async {
        var chain = chainStart
        var preset = presetClear
        var safety = 0
        while safety < 40 {
            safety += 1
            var clear: Set<Pos>
            var spawns: [Pos: Int] = [:]
            var crossings: Set<Pos> = []
            if let p = preset {
                clear = p.filter { cells[$0.index]?.locked != true }
                preset = nil
            } else {
                let info = findMatches()
                guard !info.runs.isEmpty else { break }
                clear = info.clear
                crossings = info.crossings
                for run in info.runs where run.cells.count >= 4 {
                    if let p = preferredSpawn(run, info, swapA: nil, swapB: nil) {
                        spawns[p] = run.type
                    }
                }
                if !crossings.isEmpty {
                    for center in crossings {
                        for rr in max(0, center.r - 1)...min(7, center.r + 1) {
                            for cc in max(0, center.c - 1)...min(7, center.c + 1) {
                                let q = Pos(rr, cc)
                                if let g = cells[q.index], !g.locked { clear.insert(q) }
                            }
                        }
                    }
                }
                for p in spawns.keys { clear.remove(p) }
            }
            guard !clear.isEmpty || !spawns.isEmpty || !crossings.isEmpty else { break }
            await resolveWave(clear: clear, spawns: spawns, crossings: crossings, chain: chain)
            await collapseAndRefill()
            chain += 1
            if chain > 32 { break }
            if isWonState() { break }
        }
    }

    private func resolveWave(clear: Set<Pos>, spawns: [Pos: Int], crossings: Set<Pos>, chain: Int) async -> Bool {
        let multiplier = min(chain, 5)
        var gained = 100 * 0 + clear.count * 30 * multiplier
        var triggeredFreeze = false
        stats.matches += 1
        stats.bestChain = max(stats.bestChain, chain)
        if chain >= 2 { stats.cascades += 1 }
        let clearList = Array(clear)
        var damagePositions = Set<Pos>()
        for p in clearList {
            let neighbors = [Pos(p.r - 1, p.c), Pos(p.r + 1, p.c), Pos(p.r, p.c - 1), Pos(p.r, p.c + 1)]
            for n in neighbors where (0..<8).contains(n.r) && (0..<8).contains(n.c) {
                if let g = cells[n.index], g.locked { damagePositions.insert(n) }
            }
        }
        var brokenLocks = 0
        for p in damagePositions {
            guard var g = cells[p.index], g.locked else { continue }
            g.lockHP -= 1
            if g.lockHP <= 0 {
                g.lockHP = 0
                g.lockTimer = nil
                lockCount = max(0, lockCount - 1)
                gained += 80
                brokenLocks += 1
                stats.locksBroken += 1
                addPop("+80", at: p, color: .gold)
                SoundBox.shared.play("lock", volume: 0.65)
            } else {
                addPop("锁 -1", at: p, color: .white)
            }
            cells[p.index] = g
        }
        if brokenLocks > 0 { Haptics.heavy() }
        // Convert 4+ runs into crystal gems (hourglass jewels).
        for (p, type) in spawns {
            guard var g = cells[p.index], !g.locked else { continue }
            g.special = true
            g.type = type
            cells[p.index] = g
            stats.specialsMade += 1
        }
        var clearedTypes: [Pos: Int] = [:]
        for p in clearList {
            if spawns[p] != nil { continue }
            guard var g = cells[p.index], !g.locked else { continue }
            if g.special {
                crystals += 1
                stats.specialsCleared += 1
                gained += 60
                if timeSand < 9 {
                    timeSand += 1
                    addPop("时砂 +1", at: p, color: Color(hex: 0x8FF5FF))
                }
                SoundBox.shared.play("crystal", volume: 0.7)
            }
            if g.cracked {
                triggeredFreeze = true
                g.cracked = false
            }
            clearedTypes[p] = g.type
            let snapshot = Gem(id: g.id, type: g.type, special: g.special, cracked: g.cracked)
            withAnimation(.easeOut(duration: 0.13)) {
                vanish.append(VanishGem(pos: p, gem: snapshot))
                cells[p.index] = nil
            }
            addBurst(at: p, type: g.type)
        }
        if !crossings.isEmpty {
            gained += 120
            stats.collapses += 1
            showBanner(title: "时间塌缩！", subtitle: "L / T 形交叉 · 周围 3×3 清除", icon: "sparkles.rectangle.stack.fill", tint: .purple)
        } else if triggeredFreeze {
            showBanner(title: "时间冻结！", subtitle: "自由交换 · 不计步数", icon: "snowflake", tint: .cyan)
        } else if chain >= 2 {
            showBanner(title: "连锁 ×\(chain)", subtitle: "节奏正好，继续保持", icon: "bolt.fill", tint: .gold)
        }
        if gained > 0 {
            score += gained
            if let center = averagePos(Array(clearList)) {
                addPop("+\(gained)", at: center, color: .white, big: true)
            }
        }
        SoundBox.shared.play(chain > 1 ? "cascade" : "match", volume: 0.65)
        Haptics.match()
        if triggeredFreeze {
            stats.freezes += 1
            startFreeze(seconds: 3.0)
        }
        await pause(0.18)
        withAnimation(.easeOut(duration: 0.10)) { vanish.removeAll() }
        return triggeredFreeze
    }

    private func averagePos(_ list: [Pos]) -> Pos? {
        guard !list.isEmpty else { return nil }
        let r = list.reduce(0) { $0 + $1.r } / list.count
        let c = list.reduce(0) { $0 + $1.c } / list.count
        return Pos(r, c)
    }

    private func collapseAndRefill() async {
        withAnimation(.easeIn(duration: 0.26)) {
            var guardCount = 0
            var moved = true
            while moved && guardCount < 12 {
                moved = false
                guardCount += 1
                for c in 0..<8 {
                    for r in stride(from: 6, through: 0, by: -1) {
                        let i = r * 8 + c
                        guard let g = cells[i], !g.locked else { continue }
                        var dest = r
                        var rr = r + 1
                        while rr < 8 {
                            if cells[rr * 8 + c]?.locked == true { break }
                            if cells[rr * 8 + c] == nil { dest = rr }
                            rr += 1
                        }
                        if dest != r {
                            cells[dest * 8 + c] = g
                            cells[i] = nil
                            moved = true
                        }
                    }
                }
            }
            for c in 0..<8 {
                for r in 0..<8 where cells[r * 8 + c] == nil {
                    cells[r * 8 + c] = Gem(type: Int.random(in: 0..<6))
                }
            }
        }
        await pause(0.28)
    }

    private func settleAfterCascade() {
        vanish.removeAll()
        selected = nil
        toolMode = nil
        if goalsMet() {
            win()
        } else if movesLeft <= 0 {
            lose()
        } else if !hasValidMove() {
            withAnimation(.spring(response: 0.3, dampingFraction: 0.8)) { shuffleUnlocked() }
            showToast("没有可消的步了 · 时间帮你重排了棋盘")
            busy = false
        } else {
            if level.tutorial && tutorialStep == 1 && score >= target && lockCount == 0 {
                showToast("先点「倒带」回到上一步，感受时间回溯")
            }
            busy = false
        }
    }

    private func isWonState() -> Bool { goalsMet() }

    func goalsMet() -> Bool {
        guard phase == .playing else { return false }
        if score < target { return false }
        if lockCount > 0 { return false }
        if crystals < difficulty.crystalRequired { return false }
        if level.tutorial && tutorialStep < 2 { return false }
        return true
    }

    private func win() {
        guard phase == .playing else { return }
        phase = .won
        busy = false
        stars = computeStars()
        coinsEarned = level.rewardCoins + stars * 15
        SoundBox.shared.play("win", volume: 0.8)
        Haptics.success()
    }

    private func lose() {
        guard phase == .playing else { return }
        phase = .lost
        busy = false
        SoundBox.shared.play("lose", volume: 0.7)
        Haptics.error()
    }

    private func computeStars() -> Int {
        var s = 1
        if score >= Int(Double(target) * 1.22) || movesLeft >= max(2, movesTotal / 4) { s = 2 }
        if score >= Int(Double(target) * 1.45) || movesLeft >= max(4, movesTotal * 2 / 5) { s = 3 }
        return s
    }

    // MARK: - Timed locks

    private func tickTimedLocks() {
        var expired = 0
        for i in 0..<64 {
            guard var g = cells[i], g.locked, let timer = g.lockTimer else { continue }
            let next = timer - 1
            if next <= 0 {
                g.lockHP = 0
                g.lockTimer = nil
                lockCount = max(0, lockCount - 1)
                expired += 1
                addPop("倒计时归零", at: Pos(i / 8, i % 8), color: Color(hex: 0xFF6A7A))
                SoundBox.shared.play("lock", volume: 0.7)
            } else {
                g.lockTimer = next
            }
            cells[i] = g
        }
        if expired > 0 {
            Haptics.heavy()
            addCracks(count: expired * 2)
            showToast("倒计时锁崩解 · 留下 \(expired * 2) 道时间裂缝")
        }
    }

    // MARK: - Freeze

    private func startFreeze(seconds: Double) {
        let wasFrozen = isFrozen
        isFrozen = true
        freezeSecondsLeft = min(6.0, (wasFrozen ? freezeSecondsLeft : 0) + seconds)
        if !wasFrozen {
            SoundBox.shared.play("freeze", volume: 0.75)
            Haptics.heavy()
            freezeTask?.cancel()
            freezeTask = Task { [weak self] in
                while !Task.isCancelled {
                    try? await Task.sleep(nanoseconds: 50_000_000)
                    guard let self else { return }
                    guard self.phase == .playing else { self.isFrozen = false; self.freezeSecondsLeft = 0; return }
                    self.freezeSecondsLeft -= 0.05
                    if self.freezeSecondsLeft <= 0 {
                        self.freezeSecondsLeft = 0
                        self.isFrozen = false
                        self.showToast("冻结结束 · 继续你的时间旅程")
                        return
                    }
                }
            }
        }
    }

    // MARK: - Rewind

    private func addCracks(count: Int) {
        var candidates = (0..<64).filter { i in
            guard let g = cells[i] else { return false }
            return !g.locked && !g.cracked
        }
        candidates.shuffle()
        for i in candidates.prefix(max(0, count)) {
            cells[i]?.cracked = true
        }
    }

    func rewind() {
        guard phase == .playing || phase == .lost else { return }
        guard !busy, !isRewinding else { return }
        guard !isFrozen else {
            showToast("时间冻结中，无法继续倒带")
            return
        }
        guard timeSand > 0 else {
            showToast("时砂不足 · 倒带需要 1 枚时砂")
            Haptics.error()
            return
        }
        guard let snap = history.popLast() else {
            showToast("还没有可以倒回的步骤")
            Haptics.error()
            return
        }
        historyCount = history.count
        isRewinding = true
        busy = true
        selected = nil
        toolMode = nil
        hintCells = []
        phase = .playing
        timeSand -= 1
        stats.rewinds += 1
        SoundBox.shared.play("rewind", volume: 0.85)
        Haptics.heavy()
        Task { @MainActor in
            await pause(0.22)
            let crackedNow = Set(cells.compactMap { $0 }.filter { $0.cracked }.map { $0.id })
            var restored = snap.cells
            for i in restored.indices {
                if let g = restored[i], g.cracked == false, crackedNow.contains(g.id) {
                    restored[i]?.cracked = true
                }
            }
            withAnimation(.spring(response: 0.3, dampingFraction: 0.82)) {
                cells = restored
            }
            score = snap.score
            movesLeft = snap.movesLeft
            rewindChain += 1
            addCracks(count: min(3, rewindChain))
            if level.tutorial {
                tutorialStep = max(tutorialStep, 2)
                coach = CoachMessage(title: "时间被改写了", text: "倒带让棋盘、分数和步数全部回到上一步，但连续倒带会留下裂缝。消除带粉色裂缝的宝石，就能冻结时间 3 秒！", icon: "clock.arrow.circlepath")
            }
            await pause(0.42)
            isRewinding = false
            busy = false
            if goalsMet() { win() } else if movesLeft <= 0 { lose() }
        }
    }

    // MARK: - Boosters

    func selectTool(_ kind: ToolKind) {
        guard phase == .playing, !busy, !isRewinding else { return }
        guard !isFrozen else { showToast("冻结中只能用交换，抓紧时间！"); return }
        guard (toolsLeft[safe: kind.rawValue] ?? 0) > 0 else {
            showToast("「\(kind.title)」本关已经用完")
            Haptics.error()
            return
        }
        guard movesLeft > 0 || kind == .shuffle else { return }
        Haptics.tap()
        selected = nil
        hintCells = []
        switch kind {
        case .shuffle:
            toolMode = nil
            toolsLeft[kind.rawValue] -= 1
            withAnimation(.spring(response: 0.35, dampingFraction: 0.8)) { shuffleUnlocked() }
            SoundBox.shared.play("cascade", volume: 0.55)
            showToast("洗牌完成 · 不消耗步数")
        case .col, .row:
            if toolMode == kind {
                toolMode = nil
                showToast("已取消\(kind.title)")
            } else {
                toolMode = kind
            }
        }
    }

    func cancelTool() {
        if toolMode != nil { toolMode = nil }
    }

    private func useLineTool(_ kind: ToolKind, at p: Pos) {
        guard phase == .playing, !busy, !isRewinding else { return }
        guard !isFrozen else { showToast("冻结中只能用交换，抓紧时间！"); return }
        guard (toolsLeft[safe: kind.rawValue] ?? 0) > 0 else { toolMode = nil; return }
        guard movesLeft > 0 else { return }
        let line = kind == .row ? p.r : p.c
        toolMode = nil
        selected = nil
        toolsLeft[kind.rawValue] -= 1
        history.append(Snapshot(cells: cells, score: score, movesLeft: movesLeft))
        if history.count > 16 { history.removeFirst(history.count - 16) }
        historyCount = history.count
        movesLeft -= 1
        rewindChain = 0
        SoundBox.shared.play("tap", volume: 0.6)
        Haptics.medium()
        Task { @MainActor in
            busy = true
            tickTimedLocks()
            var clear = Set<Pos>()
            for i in 0..<8 {
                let q = kind == .row ? Pos(line, i) : Pos(i, line)
                if let g = cells[q.index], !g.locked { clear.insert(q) }
            }
            showBanner(title: kind == .row ? "清行！" : "清列！", subtitle: "整条线路清除 · 消耗 1 步", icon: kind.icon, tint: .emerald)
            await runCascade(chainStart: 1, presetClear: clear)
            settleAfterCascade()
        }
    }

    private func shuffleUnlocked() {
        var indices: [Int] = []
        var types: [Int] = []
        for i in 0..<64 {
            if let g = cells[i], !g.locked {
                indices.append(i)
                types.append(g.type)
            }
        }
        guard indices.count > 2 else { return }
        var best: [Int]? = nil
        for _ in 0..<80 {
            var perm = types
            perm.shuffle()
            var trial = cells
            for (k, i) in indices.enumerated() { trial[i]?.type = perm[k] }
            best = perm
            if !Self.hasMatch(trial) && Self.hasValidMove(trial) {
                best = perm
                break
            }
        }
        guard let final = best else { return }
        for (k, i) in indices.enumerated() { cells[i]?.type = final[k] }
    }

    func dismissCoach() {
        coach = nil
    }

    // MARK: - Feedback helpers

    func showToast(_ text: String) {
        toastText = text
        toastTask?.cancel()
        toastTask = Task { [weak self] in
            try? await Task.sleep(nanoseconds: 2_100_000_000)
            guard let self, !Task.isCancelled else { return }
            if self.toastText == text { self.toastText = nil }
        }
    }

    func showBanner(title: String, subtitle: String, icon: String, tint: BannerMessage.Tint) {
        let b = BannerMessage(title: title, subtitle: subtitle, icon: icon, tint: tint)
        withAnimation(.spring(response: 0.32, dampingFraction: 0.72)) { banner = b }
        bannerTask?.cancel()
        bannerTask = Task { [weak self] in
            try? await Task.sleep(nanoseconds: 1_350_000_000)
            guard let self, !Task.isCancelled else { return }
            if self.banner?.id == b.id {
                withAnimation(.easeOut(duration: 0.22)) { self.banner = nil }
            }
        }
    }

    private func addPop(_ text: String, at p: Pos, color: Color, big: Bool = false) {
        let pop = ScorePop(pos: p, text: text, color: color)
        if scorePops.count > 24 { scorePops.removeFirst(scorePops.count - 24) }
        scorePops.append(pop)
        Task { [weak self] in
            try? await Task.sleep(nanoseconds: big ? 1_000_000_000 : 850_000_000)
            self?.scorePops.removeAll { $0.id == pop.id }
        }
    }

    private func addBurst(at p: Pos, type: Int) {
        if bursts.count > 40 { bursts.removeFirst(bursts.count - 40) }
        let b = Burst(pos: p, type: type, born: Date(), seed: Int.random(in: 0..<9999))
        bursts.append(b)
        Task { [weak self] in
            try? await Task.sleep(nanoseconds: 800_000_000)
            self?.bursts.removeAll { $0.id == b.id }
        }
    }

    private func pause(_ seconds: Double) async {
        try? await Task.sleep(nanoseconds: UInt64(max(0, seconds * Self.animationScale) * 1_000_000_000))
    }

    func cleanup() {
        freezeTask?.cancel()
        bannerTask?.cancel()
        toastTask?.cancel()
    }
}

extension Haptics {
    static func medium() {
        guard enabled else { return }
        UIImpactFeedbackGenerator(style: .medium).impactOccurred()
    }
}

private extension Array {
    subscript(safe index: Int) -> Element? {
        indices.contains(index) ? self[index] : nil
    }
}
