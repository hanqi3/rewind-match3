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

/// Visual description of one activated special piece (rocket beam / TNT ring /
/// light wave / propeller flight). Born timestamps drive `BlastCanvas`.
struct BlastEffect: Identifiable {
    let id = UUID()
    let kind: SpecialKind
    let from: Pos
    let to: Pos
    let dir: Int
    let type: Int
    let born: Date
    init(kind: SpecialKind, from: Pos, to: Pos, dir: Int, type: Int, born: Date) {
        self.kind = kind
        self.from = from
        self.to = to
        self.dir = dir
        self.type = type
        self.born = born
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

/// A special piece that will be created on the board by this match wave.
struct SpecialSpawn: Equatable {
    let pos: Pos
    let kind: SpecialKind
    let dir: Int
    let type: Int
}

struct MatchInfo {
    var runs: [MatchRun] = []
    /// 2×2 same-color squares (each is 4 positions).
    var blocks: [[Pos]] = []
    /// Every position taking part in a run or an L/T 3×3 collapse (specials included).
    var clear: Set<Pos> = []
    /// Horizontal/vertical run intersection cells (L/T corners).
    var crossings: Set<Pos> = []
    /// 3×3 cells around each crossing.
    var collapse: Set<Pos> = []
    /// Special pieces to create at the end of this wave.
    var spawns: [SpecialSpawn] = []
    var isEmpty: Bool { runs.isEmpty && blocks.isEmpty }
}

/// Pure-data effect spec emitted by `expandBlast` (no dates / UUIDs so the
/// blast expansion can be unit-tested deterministically).
struct BlastSpec: Equatable {
    let kind: SpecialKind
    let from: Pos
    let to: Pos
    let dir: Int
    let type: Int
}

struct BlastResult {
    /// Unlocked cells to clear (specials that were activated are included).
    var toClear: Set<Pos> = []
    /// Every special piece that went off, in activation order.
    var activated: [BlastSpec] = []
    /// Per-lock damage accumulated during this wave (capped at 2).
    var lockDamage: [Pos: Int] = [:]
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
    @Published var blasts: [BlastEffect] = []
    @Published var vanish: [VanishGem] = []
    @Published var hintCells: [Pos] = []
    /// Rolling record of every banner title shown this session (used by self-tests
    /// to verify combo names, and handy for debugging).
    var bannerLog: [String] = []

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

    /// Internal banner/label configuration for one resolved wave.
    private struct WaveLabel {
        let title: String
        let subtitle: String
        let icon: String
        let tint: BannerMessage.Tint
        let bonus: Int
        let combo: Bool
        let sound: String?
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
            coach = CoachMessage(title: "欢迎来到时砂王庭", text: "我是时钟精灵「嘀嗒」。滑动两颗相邻宝石，让三颗同色连成一线；四连、2×2、L/T 与五连还会诞生四种特殊棋子。", icon: "sparkles")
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
        case "specials":
            // One of each special kind on the board for screenshots / help pages.
            let spots: [(Pos, SpecialKind, Int)] = [
                (Pos(2, 2), .rocket, 0), (Pos(2, 5), .rocket, 1),
                (Pos(4, 2), .tnt, 0), (Pos(4, 5), .propeller, 0), (Pos(5, 3), .light, 0)
            ]
            for (p, kind, dir) in spots where cells[p.index]?.locked != true {
                cells[p.index]?.specialKind = kind
                cells[p.index]?.specialDir = dir
            }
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
            if Self.hasValidMove(fresh) && !Self.hasMatch(fresh) && !Self.hasBlock(fresh) {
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

    // MARK: - Static board helpers

    static func inBounds(_ p: Pos) -> Bool {
        p.r >= 0 && p.r < 8 && p.c >= 0 && p.c < 8
    }

    static func orthNeighbors(_ p: Pos) -> [Pos] {
        var out: [Pos] = []
        for (dr, dc) in [(-1, 0), (1, 0), (0, -1), (0, 1)] {
            let q = Pos(p.r + dr, p.c + dc)
            if inBounds(q) { out.append(q) }
        }
        return out
    }

    /// Every in-bounds cell within `radius` (Chebyshev) of `center`.
    static func square(_ center: Pos, radius: Int) -> [Pos] {
        let r0 = max(0, center.r - radius), r1 = min(7, center.r + radius)
        let c0 = max(0, center.c - radius), c1 = min(7, center.c + radius)
        var out: [Pos] = []
        for rr in r0...r1 {
            for cc in c0...c1 {
                out.append(Pos(rr, cc))
            }
        }
        return out
    }

    /// Most frequent ordinary color on the board (ties resolved by lowest type).
    static func mostCommonColor(_ arr: [Gem?]) -> Int? {
        var counts = [Int](repeating: 0, count: 6)
        for g in arr.compactMap({ $0 }) where g.isColor {
            let t = ((g.type % 6) + 6) % 6
            counts[t] += 1
        }
        var best: Int? = nil
        var bestCount = 0
        for t in 0..<6 where counts[t] > bestCount {
            bestCount = counts[t]
            best = t
        }
        return best
    }

    /// Propeller destination: an unlocked ordinary gem, preferring one in the
    /// 3×3 neighborhood of a time lock. Falls back to its own position.
    static func pickPropellerTarget(_ arr: [Gem?], from: Pos) -> Pos {
        let lockedPositions: [Pos] = (0..<64).compactMap { i in
            guard let g = arr[i], g.locked else { return nil }
            return Pos(i / 8, i % 8)
        }
        var candidates: [Pos] = []
        var nearLock: [Pos] = []
        for i in 0..<64 {
            guard let g = arr[i], !g.locked, g.specialKind == nil else { continue }
            let p = Pos(i / 8, i % 8)
            if p == from { continue }
            candidates.append(p)
            if lockedPositions.contains(where: { abs($0.r - p.r) <= 1 && abs($0.c - p.c) <= 1 }) {
                nearLock.append(p)
            }
        }
        let pool = nearLock.isEmpty ? candidates : nearLock
        return pool.randomElement() ?? from
    }

    static func hasMatch(_ arr: [Gem?]) -> Bool {
        for r in 0..<8 {
            for c in 0..<6 {
                let a = arr[r * 8 + c], b = arr[r * 8 + c + 1], d = arr[r * 8 + c + 2]
                if let a, let b, let d, a.isTile, b.isTile, d.isTile, a.type == b.type, b.type == d.type { return true }
            }
        }
        for c in 0..<8 {
            for r in 0..<6 {
                let a = arr[r * 8 + c], b = arr[(r + 1) * 8 + c], d = arr[(r + 2) * 8 + c]
                if let a, let b, let d, a.isTile, b.isTile, d.isTile, a.type == b.type, b.type == d.type { return true }
            }
        }
        return false
    }

    /// Any 2×2 square of same-colored ordinary unlocked gems.
    static func hasBlock(_ arr: [Gem?]) -> Bool {
        for r in 0..<7 {
            for c in 0..<7 {
                guard let a = arr[r * 8 + c], a.isColor else { continue }
                guard let b = arr[r * 8 + c + 1], b.isColor, b.type == a.type else { continue }
                guard let d = arr[(r + 1) * 8 + c], d.isColor, d.type == a.type else { continue }
                guard let e = arr[(r + 1) * 8 + c + 1], e.isColor, e.type == a.type else { continue }
                return true
            }
        }
        return false
    }

    static func hasValidMove(_ arr: [Gem?]) -> Bool {
        // Any unlocked special piece can be detonated by tapping it, so it is always a move.
        let hasSpecial = arr.contains { item -> Bool in
            guard let g = item else { return false }
            return g.specialKind != nil && !g.locked
        }
        if hasSpecial { return true }
        var copy = arr
        for i in 0..<64 {
            guard let g = copy[i], !g.locked else { continue }
            let r = i / 8, c = i % 8
            if c < 7, let other = copy[i + 1], !other.locked, other.type != g.type {
                copy.swapAt(i, i + 1)
                let ok = hasMatch(copy) || hasBlock(copy)
                copy.swapAt(i, i + 1)
                if ok { return true }
            }
            if r < 7, let other = copy[i + 8], !other.locked, other.type != g.type {
                copy.swapAt(i, i + 8)
                let ok = hasMatch(copy) || hasBlock(copy)
                copy.swapAt(i, i + 8)
                if ok { return true }
            }
        }
        return false
    }

    // MARK: - Match analysis (creation rules)

    private static func pickIn(_ list: [Pos], hint: Pos?, arr: [Gem?]) -> Pos? {
        if let h = hint, list.contains(h), isColor(arr[h.index]) { return h }
        if !list.isEmpty {
            let mid = list[list.count / 2]
            if isColor(arr[mid.index]) { return mid }
        }
        return list.first { isColor(arr[$0.index]) }
    }

    private static func isColor(_ g: Gem?) -> Bool { g?.isColor == true }
    private static func isTile(_ g: Gem?) -> Bool { g?.isTile == true }

    /// Port of the Web `analyze()`: finds runs, 2×2 blocks, L/T crossings and
    /// decides which special pieces to create (and where). Creation priority:
    /// 1) run of 5+ → light, 2) L/T crossing → TNT, 3) 2×2 → propeller,
    /// 4) straight run of 4 → rocket (horizontal run → horizontal rocket).
    /// Only ordinary unlocked gems (`isColor`) may host a new special.
    static func analyze(_ arr: [Gem?], spawnHint: Pos? = nil) -> MatchInfo {
        var info = MatchInfo()
        // horizontal runs
        for r in 0..<8 {
            var c = 0
            while c < 8 {
                guard let first = arr[r * 8 + c], first.isTile else { c += 1; continue }
                var end = c
                while end + 1 < 8, let next = arr[r * 8 + end + 1], next.isTile, next.type == first.type { end += 1 }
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
                guard let first = arr[r * 8 + c], first.isTile else { r += 1; continue }
                var end = r
                while end + 1 < 8, let next = arr[(end + 1) * 8 + c], next.isTile, next.type == first.type { end += 1 }
                let len = end - r + 1
                if len >= 3 {
                    let positions = (r...end).map { Pos($0, c) }
                    info.runs.append(MatchRun(cells: positions, horizontal: false, type: first.type))
                    info.clear.formUnion(positions)
                }
                r = end + 1
            }
        }
        // 2×2 blocks of ordinary unlocked gems
        for r in 0..<7 {
            for c in 0..<7 {
                guard let a = arr[r * 8 + c], a.isColor else { continue }
                let quad = [Pos(r, c), Pos(r, c + 1), Pos(r + 1, c), Pos(r + 1, c + 1)]
                let same = quad.allSatisfy { q in
                    guard let g = arr[q.index] else { return false }
                    return g.isColor && g.type == a.type
                }
                if same {
                    info.blocks.append(quad)
                    // A 2×2 block clears its four cells as well (the one chosen
                    // as the propeller spawn is kept by resolveWave).
                    info.clear.formUnion(quad)
                }
            }
        }
        guard !info.runs.isEmpty || !info.blocks.isEmpty else { return info }

        let runsH = info.runs.filter { $0.horizontal }
        let runsV = info.runs.filter { !$0.horizontal }
        let hs = Set(runsH.flatMap { $0.cells })
        let vs = Set(runsV.flatMap { $0.cells })
        info.crossings = hs.intersection(vs)
        var collapse = Set<Pos>()
        for center in info.crossings {
            for q in square(center, radius: 1) where isTile(arr[q.index]) {
                collapse.insert(q)
            }
        }
        info.collapse = collapse
        info.clear.formUnion(collapse)

        var used = Set<Pos>()
        var spawns: [SpecialSpawn] = []
        func push(_ pos: Pos?, _ kind: SpecialKind, _ dir: Int) {
            guard let pos, !used.contains(pos), let src = arr[pos.index], src.isColor else { return }
            used.insert(pos)
            spawns.append(SpecialSpawn(pos: pos, kind: kind, dir: dir, type: src.type))
        }

        // 1) five-in-a-row (or longer) → light; consumes every arm of the run
        for run in info.runs where run.cells.count >= 5 {
            let pos = pickIn(run.cells, hint: spawnHint, arr: arr)
            push(pos, .light, 0)
            used.formUnion(run.cells)
        }
        // 2) L/T crossings → TNT, unless an arm is a five-run (already promoted to light)
        for idx in info.crossings.sorted(by: { $0.index < $1.index }) {
            let hr = info.runs.first { $0.horizontal && $0.cells.contains(idx) }
            let vr = info.runs.first { !$0.horizontal && $0.cells.contains(idx) }
            let arms = [hr, vr].compactMap { $0 }
            if arms.contains(where: { $0.cells.count >= 5 }) {
                for arm in arms { used.formUnion(arm.cells) }
                continue
            }
            if !used.contains(idx) { push(idx, .tnt, 0) }
            for arm in arms { used.formUnion(arm.cells) }
        }
        // 3) 2×2 squares → propeller
        for block in info.blocks where !block.contains(where: { used.contains($0) }) {
            let pos = pickIn(block, hint: spawnHint, arr: arr)
            push(pos, .propeller, 0)
            used.formUnion(block)
        }
        // 4) straight four → rocket along the run direction (h → row, v → column)
        for run in info.runs where run.cells.count == 4 {
            if run.cells.contains(where: { used.contains($0) }) { continue }
            let pos = pickIn(run.cells, hint: spawnHint, arr: arr)
            push(pos, .rocket, run.horizontal ? 0 : 1)
            used.formUnion(run.cells)
        }
        info.spawns = spawns
        return info
    }

    // MARK: - Blast expansion

    /// Port of the Web `expandBlast()`: walks a BFS queue of positions. Plain
    /// gems are collected into `toClear`; unlocked specials fire their effect
    /// and enqueue more cells (rocket row/col, TNT 5×5, propeller target 3×3,
    /// light all plain gems of one color). Locked gems never clear here: they
    /// take up to 2 damage when hit directly and 1 damage from any cleared
    /// neighbour. Chained specials are activated in queue order (no duplicates).
    static func expandBlast(seeds: [Pos], arr: [Gem?], lightColor: Int? = nil, propellerTargets: [Pos] = []) -> BlastResult {
        var result = BlastResult()
        var queue = seeds
        var head = 0
        var activated = Set<Pos>()
        var targets = propellerTargets
        func damage(_ p: Pos, _ amount: Int) {
            result.lockDamage[p] = min(2, (result.lockDamage[p] ?? 0) + amount)
        }
        while head < queue.count {
            let p = queue[head]
            head += 1
            guard inBounds(p), let g = arr[p.index] else { continue }
            if g.lockHP > 0 {
                damage(p, 2)
                continue
            }
            guard let kind = g.specialKind else {
                result.toClear.insert(p)
                continue
            }
            guard activated.insert(p).inserted else { continue }
            result.toClear.insert(p)
            switch kind {
            case .rocket:
                let dir = g.specialDir == 1 ? 1 : 0
                result.activated.append(BlastSpec(kind: .rocket, from: p, to: p, dir: dir, type: g.type))
                if dir == 0 {
                    for c in 0..<8 { queue.append(Pos(p.r, c)) }
                } else {
                    for r in 0..<8 { queue.append(Pos(r, p.c)) }
                }
            case .tnt:
                result.activated.append(BlastSpec(kind: .tnt, from: p, to: p, dir: 0, type: g.type))
                queue.append(contentsOf: square(p, radius: 2))
            case .light:
                let col = lightColor ?? mostCommonColor(arr)
                result.activated.append(BlastSpec(kind: .light, from: p, to: p, dir: 0, type: col ?? g.type))
                if let col {
                    for i in 0..<64 {
                        guard let x = arr[i] else { continue }
                        let q = Pos(i / 8, i % 8)
                        if x.lockHP > 0 {
                            if x.type == col { damage(q, 1) }
                        } else if x.specialKind == nil && x.type == col {
                            queue.append(q)
                        }
                    }
                }
            case .propeller:
                let target: Pos
                if !targets.isEmpty {
                    target = targets.removeFirst()
                } else {
                    target = pickPropellerTarget(arr, from: p)
                }
                result.activated.append(BlastSpec(kind: .propeller, from: p, to: target, dir: 0, type: g.type))
                queue.append(contentsOf: square(target, radius: 1))
            }
        }
        // Plain cleared gems chip neighbouring locks by 1.
        let clearedNow = result.toClear
        for p in clearedNow {
            for n in orthNeighbors(p) {
                if let x = arr[n.index], x.lockHP > 0 {
                    damage(n, 1)
                }
            }
        }
        return result
    }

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

    private static func tint(for kind: SpecialKind) -> BannerMessage.Tint {
        switch kind {
        case .rocket: return .pink
        case .tnt: return .gold
        case .propeller: return .cyan
        case .light: return .purple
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
                // Tapping an already-selected special piece again detonates it.
                if gem.specialKind != nil {
                    detonate(p)
                }
            } else if Self.adjacent(sel, p) {
                selected = nil
                beginSwap(sel, p)
            } else {
                selected = p
                if gem.specialKind != nil {
                    showToast("\(gem.specialKind?.displayName ?? "特殊棋子")已选中 · 再点一次引爆，或拖到相邻特殊棋子上组合")
                }
            }
        } else {
            selected = p
            if gem.specialKind != nil {
                showToast("\(gem.specialKind?.displayName ?? "特殊棋子")已选中 · 再点一次引爆，或拖到相邻特殊棋子上组合")
            }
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
        let ca = cells[a.index]
        let cb = cells[b.index]
        let sa = ca?.specialKind
        let sb = cb?.specialKind
        let bothSpecial = sa != nil && sb != nil
        let lightOrd = (sa == SpecialKind.light && sb == nil && cb != nil)
            || (sb == SpecialKind.light && sa == nil && ca != nil)
        let info = Self.analyze(cells, spawnHint: b)
        guard bothSpecial || lightOrd || !info.isEmpty else {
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
        if bothSpecial, let sa, let sb {
            await fireCombo(a, b, sa: sa, sb: sb)
            // The combo wave cleared cells directly (not via runCascade), so
            // collapse & refill before looking for follow-up matches.
            await collapseAndRefill()
            await runCascade(chainStart: 2, initialSeeds: nil, initialLabel: nil, spawnHint: nil)
        } else if lightOrd {
            await activateLight(a: a, b: b, sa: sa, sb: sb)
            await collapseAndRefill()
            await runCascade(chainStart: 2, initialSeeds: nil, initialLabel: nil, spawnHint: nil)
        } else {
            await runCascade(chainStart: 1, initialSeeds: nil, initialLabel: nil, spawnHint: b)
        }
        settleAfterCascade()
    }

    // MARK: - Matching

    func findMatches() -> MatchInfo {
        Self.analyze(cells, spawnHint: nil)
    }

    // MARK: - Combos

    /// Two adjacent special pieces swapped into each other. Port of Web `fireCombo`.
    private func fireCombo(_ a: Pos, _ b: Pos, sa: SpecialKind, sb: SpecialKind) async {
        var seeds: [Pos] = [a, b]
        let lightColor: Int? = nil
        var propTargets: [Pos] = []
        var title = "组合技"
        var subtitle = "两枚特殊棋子同时引爆"
        var icon = "sparkles"
        var tint: BannerMessage.Tint = .gold
        var bonus = 120

        if sa == .light && sb == .light {
            // 光球 + 光球：全盘清除（时间锁只受直击 / 邻接伤害）
            seeds = (0..<64).compactMap { i in
                guard let g = cells[i], !g.locked else { return nil }
                return Pos(i / 8, i % 8)
            }
            title = "时空奇点"
            subtitle = "全盘清除 · 时间锁重创"
            icon = "sparkles"
            tint = .purple
            bonus = 360
        } else if sa == .light || sb == .light {
            // 光球 + 火箭 / TNT / 螺旋桨：盘面最多的普通颜色全部同化并连锁引爆
            let otherKind: SpecialKind = sa == .light ? sb : sa
            let col = Self.mostCommonColor(cells) ?? 0
            var n = 0
            for i in 0..<64 {
                guard var g = cells[i], g.lockHP <= 0, g.specialKind == nil, g.type == col else { continue }
                g.specialKind = otherKind
                g.specialDir = otherKind == .rocket ? (n % 2 == 1 ? 1 : 0) : 0
                cells[i] = g
                seeds.append(Pos(i / 8, i % 8))
                n += 1
            }
            switch otherKind {
            case .rocket:
                title = "光能共鸣 · 火箭"; subtitle = "同色宝石化为火箭并连锁发射"; icon = "paperplane.fill"; tint = .pink
            case .tnt:
                title = "光能共鸣 · TNT"; subtitle = "同色宝石化为 TNT 并连环爆破"; icon = "flame.fill"; tint = .gold
            case .propeller:
                title = "光能共鸣 · 螺旋桨"; subtitle = "同色宝石化为螺旋桨并齐飞"; icon = "wind"; tint = .cyan
            case .light:
                title = "光能共鸣"; subtitle = "同色宝石化为光球并连锁汲取"; icon = "sparkles"; tint = .purple
            }
            bonus = 260
        } else if sa == .rocket && sb == .rocket {
            // 横向与纵向火箭各自贯穿行列，自然形成十字
            title = "十字爆破"; subtitle = "两枚火箭贯穿行列"; icon = "plus"; tint = .pink; bonus = 140
        } else if sa == .tnt && sb == .tnt {
            title = "双重震爆"; subtitle = "连续两轮 5×5 大范围爆破"; icon = "flame.fill"; tint = .gold; bonus = 200
        } else if sa == .propeller && sb == .propeller {
            let ta = Self.pickPropellerTarget(cells, from: a)
            let tb = Self.pickPropellerTarget(cells, from: b)
            propTargets = [ta, tb]
            title = "双旋风暴"; subtitle = "两枚旋翼各自飞向目标 3×3"; icon = "wind"; tint = .cyan; bonus = 200
        } else if sa == .propeller || sb == .propeller {
            // 螺旋桨 + 火箭 / TNT：螺旋桨携带另一枚飞向目标，在目标处引爆十字 / 5×5
            let otherKind: SpecialKind = sa == .propeller ? sb : sa
            let propPos = sa == .propeller ? a : b
            let target = Self.pickPropellerTarget(cells, from: propPos)
            propTargets = [target]
            if otherKind == .rocket {
                for k in 0..<8 {
                    seeds.append(Pos(target.r, k))
                    seeds.append(Pos(k, target.c))
                }
                title = "搭载火箭 · 十字风暴"; subtitle = "螺旋桨携带火箭，在目标处引爆十字"; icon = "paperplane.fill"; tint = .pink
            } else if otherKind == .tnt {
                seeds.append(contentsOf: Self.square(target, radius: 2))
                title = "搭载 TNT · 轰炸风暴"; subtitle = "螺旋桨携带 TNT，在目标处引爆 5×5"; icon = "flame.fill"; tint = .gold
            }
            bonus = 220
        } else if (sa == .rocket && sb == .tnt) || (sa == .tnt && sb == .rocket) {
            title = "轨道轰炸"; subtitle = "火箭光束与 TNT 5×5 爆破叠加"; icon = "flame.fill"; tint = .gold; bonus = 240
        }

        let res = Self.expandBlast(seeds: seeds, arr: cells, lightColor: lightColor, propellerTargets: propTargets)
        let label = WaveLabel(title: title, subtitle: subtitle, icon: icon, tint: tint, bonus: bonus, combo: true, sound: nil)
        await resolveWave(info: nil, result: res, chain: 1, label: label)
        if timeSand < 9 { timeSand += 1 }
        Haptics.heavy()
    }

    /// 光球 + 普通宝石：清除盘面上该普通宝石颜色的全部普通棋子。
    private func activateLight(a: Pos, b: Pos, sa: SpecialKind?, sb: SpecialKind?) async {
        let lightPos = sa == SpecialKind.light ? a : b
        let ordPos = sa == SpecialKind.light ? b : a
        let color = cells[ordPos.index]?.type ?? 0
        var seeds: [Pos] = [lightPos]
        for i in 0..<64 {
            guard let g = cells[i], g.lockHP <= 0, g.specialKind == nil, g.type == color else { continue }
            seeds.append(Pos(i / 8, i % 8))
        }
        let res = Self.expandBlast(seeds: seeds, arr: cells, lightColor: color, propellerTargets: [])
        let label = WaveLabel(title: "光能汲取", subtitle: "清除全部同色宝石 · 消耗 1 步交换", icon: "sparkles", tint: .gold, bonus: 80, combo: true, sound: nil)
        await resolveWave(info: nil, result: res, chain: 1, label: label)
    }

    /// Tap-to-detonate for a single special piece (costs 1 move unless frozen).
    private func detonate(_ p: Pos) {
        guard phase == .playing, !busy, !isRewinding else { return }
        guard let g = cells[p.index], !g.locked, let kind = g.specialKind else { return }
        selected = nil
        toolMode = nil
        hintCells = []
        busy = true
        let freeMove = isFrozen
        if freeMove {
            rewindChain = 0
        } else {
            history.append(Snapshot(cells: cells, score: score, movesLeft: movesLeft))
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
        let label = WaveLabel(title: "引爆 · \(kind.displayName)", subtitle: kind.hint, icon: kind.icon, tint: Self.tint(for: kind), bonus: 0, combo: false, sound: nil)
        Task { @MainActor in
            let res = Self.expandBlast(seeds: [p], arr: self.cells)
            await self.resolveWave(info: nil, result: res, chain: 1, label: label)
            // The manual detonation cleared cells directly; collapse & refill
            // before the cascade loop looks for follow-up matches.
            await self.collapseAndRefill()
            await self.runCascade(chainStart: 2, initialSeeds: nil, initialLabel: nil, spawnHint: nil)
            self.settleAfterCascade()
        }
    }

    // MARK: - Cascade pipeline

    private func runCascade(chainStart: Int, initialSeeds: [Pos]?, initialLabel: WaveLabel?, spawnHint: Pos?) async {
        var chain = chainStart
        var seeds = initialSeeds
        var label = initialLabel
        var hint = spawnHint
        var safety = 0
        while safety < 40 {
            safety += 1
            if let list = seeds {
                let res = Self.expandBlast(seeds: list, arr: cells)
                await resolveWave(info: nil, result: res, chain: chain, label: label)
                seeds = nil
                label = nil
            } else {
                let info = Self.analyze(cells, spawnHint: hint)
                hint = nil
                guard !info.isEmpty else { break }
                let res = Self.expandBlast(seeds: Array(info.clear), arr: cells)
                await resolveWave(info: info, result: res, chain: chain, label: nil)
            }
            await collapseAndRefill()
            chain += 1
            if chain > 32 { break }
            if isWonState() { break }
        }
    }

    /// Applies one resolved wave to the board: lock damage, special creation,
    /// clearing, scoring, effects. Returns whether a time freeze was triggered.
    @discardableResult
    private func resolveWave(info: MatchInfo?, result: BlastResult, chain: Int, label: WaveLabel?) async -> Bool {
        let multiplier = min(chain, 5)
        let spawns = info?.spawns ?? []
        let spawnPositions = Set(spawns.map { $0.pos })
        var gained = 0
        var triggeredFreeze = false
        var brokenLocks = 0
        stats.matches += 1
        stats.bestChain = max(stats.bestChain, chain)
        if chain >= 2 { stats.cascades += 1 }

        // 1) Time lock damage (direct hit = up to 2, neighbour chip = 1, max 2 per wave).
        for (p, raw) in result.lockDamage {
            guard var g = cells[p.index], g.locked else { continue }
            let dmg = max(1, min(2, raw))
            g.lockHP -= dmg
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
                addPop("锁 -\(dmg)", at: p, color: .white)
            }
            cells[p.index] = g
        }
        if brokenLocks > 0 { Haptics.heavy() }

        // 2) Create special pieces on their spawn spots (gem stays where it is).
        for sp in spawns {
            guard var g = cells[sp.pos.index], !g.locked else { continue }
            g.type = sp.type
            g.specialKind = sp.kind
            g.specialDir = sp.kind == .rocket ? sp.dir : 0
            cells[sp.pos.index] = g
            stats.specialsMade += 1
            if sp.kind == .tnt { stats.collapses += 1 }
            if timeSand < 9 {
                timeSand += 1
                addPop("时砂 +1", at: sp.pos, color: Color(hex: 0x8FF5FF))
            }
        }
        gained += spawns.count * 120

        // 3) Clear everything blast expansion collected except fresh spawn spots.
        var clearedPositions: [Pos] = []
        var clearedCount = 0
        for p in result.toClear.sorted(by: { $0.index < $1.index }) {
            if spawnPositions.contains(p) { continue }
            guard var g = cells[p.index], !g.locked else { continue }
            if g.specialKind != nil {
                // Recovering a special piece yields a time crystal and one unit of sand.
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
            clearedPositions.append(p)
            clearedCount += 1
            let snapshot = Gem(id: g.id, type: g.type, specialKind: g.specialKind, specialDir: g.specialDir, cracked: g.cracked)
            withAnimation(.easeOut(duration: 0.13)) {
                vanish.append(VanishGem(pos: p, gem: snapshot))
                cells[p.index] = nil
            }
            addBurst(at: p, type: g.type)
        }

        // 4) Score.
        let collapsed = info?.collapse.isEmpty == false
        gained += clearedCount * 40 * multiplier
        if collapsed { gained += 60 }
        gained += result.activated.count * 100
        if let label { gained += label.bonus }
        if chain > 1 { gained += 20 * chain }

        // 5) Visual effects + per-kind sounds for every activated special.
        var newBlasts: [BlastEffect] = []
        for spec in result.activated {
            newBlasts.append(BlastEffect(kind: spec.kind, from: spec.from, to: spec.to, dir: spec.dir, type: spec.type, born: Date()))
            switch spec.kind {
            case .rocket: SoundBox.shared.play("rocket", volume: 0.65)
            case .tnt: SoundBox.shared.play("tnt", volume: 0.7)
            case .propeller: SoundBox.shared.play("propeller", volume: 0.6)
            case .light: SoundBox.shared.play("light", volume: 0.65)
            }
        }
        if !newBlasts.isEmpty {
            withAnimation(.easeOut(duration: 0.12)) { blasts = newBlasts }
        }
        if let label, label.combo {
            SoundBox.shared.play("combo", volume: 0.8)
        } else if let label, let sound = label.sound {
            SoundBox.shared.play(sound, volume: 0.7)
        }

        // 6) Banner (priority: explicit label > new special > freeze > broken lock > cascade).
        if let label {
            showBanner(title: label.title, subtitle: label.subtitle, icon: label.icon, tint: label.tint)
        } else if let sp = spawns.first {
            showBanner(title: "\(sp.kind.displayName)就绪",
                       subtitle: spawns.count > 1 ? "\(spawns.count) 枚特殊棋子 · 再点一次引爆，或与相邻特殊组合" : sp.kind.hint,
                       icon: sp.kind.icon, tint: Self.tint(for: sp.kind))
        } else if triggeredFreeze {
            showBanner(title: "时间冻结！", subtitle: "自由交换 · 不计步数", icon: "snowflake", tint: .cyan)
        } else if brokenLocks > 0 {
            showBanner(title: "破锁 ×\(brokenLocks)", subtitle: "时间锁松动了，继续消除", icon: "lock.open.fill", tint: .emerald)
        } else if chain >= 2 {
            showBanner(title: "连锁 ×\(chain)", subtitle: "节奏正好，继续保持", icon: "bolt.fill", tint: .gold)
        }

        if gained > 0 {
            score += gained
            let centers = clearedPositions + spawns.map { $0.pos }
            if let center = averagePos(centers) {
                addPop("+\(gained)", at: center, color: .white, big: true)
            }
        }
        if label == nil {
            SoundBox.shared.play(chain > 1 ? "cascade" : "match", volume: 0.65)
        }
        Haptics.match()
        if triggeredFreeze {
            stats.freezes += 1
            startFreeze(seconds: 3.0)
        }
        await pause(label != nil ? 0.26 : 0.18)
        withAnimation(.easeOut(duration: 0.10)) { vanish.removeAll() }
        if !newBlasts.isEmpty {
            // Keep the blasts around for the full Canvas animation, then prune them.
            let ids = Set(newBlasts.map { $0.id })
            Task { [weak self] in
                guard let self else { return }
                await self.pause(0.62)
                self.blasts.removeAll { ids.contains($0.id) }
            }
        }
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
        } else if !Self.hasValidMove(cells) {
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
            // Snapshot carries each Gem's specialKind / specialDir / locks, so the
            // restored board brings special pieces back exactly as they were.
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
            SoundBox.shared.play("shuffle", volume: 0.55)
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
        busy = true
        toolsLeft[kind.rawValue] -= 1
        history.append(Snapshot(cells: cells, score: score, movesLeft: movesLeft))
        if history.count > 16 { history.removeFirst(history.count - 16) }
        historyCount = history.count
        movesLeft -= 1
        rewindChain = 0
        SoundBox.shared.play(kind == .row ? "rowClear" : "colClear", volume: 0.6)
        Haptics.medium()
        tickTimedLocks()
        var seeds: [Pos] = []
        for i in 0..<8 {
            let q = kind == .row ? Pos(line, i) : Pos(i, line)
            if let g = cells[q.index], !g.locked { seeds.append(q) }
        }
        let label = WaveLabel(title: kind == .row ? "清行！" : "清列！", subtitle: "整条线路清除 · 消耗 1 步", icon: kind.icon, tint: .emerald, bonus: 0, combo: false, sound: nil)
        Task { @MainActor in
            // Seeds go through the blast expansion so a special piece hit by the
            // line tool detonates instead of simply vanishing.
            await self.runCascade(chainStart: 1, initialSeeds: seeds, initialLabel: label, spawnHint: nil)
            self.settleAfterCascade()
        }
    }

    /// Shuffles all unlocked gems (specials travel with their color + kind);
    /// locked gems stay put. Never leaves a ready-made match behind.
    private func shuffleUnlocked() {
        var indices: [Int] = []
        var gems: [Gem] = []
        for i in 0..<64 {
            if let g = cells[i], !g.locked {
                indices.append(i)
                gems.append(g)
            }
        }
        guard indices.count > 2 else { return }
        var best: [Gem]? = nil
        for _ in 0..<400 {
            var perm = gems
            perm.shuffle()
            var trial = cells
            for (k, i) in indices.enumerated() { trial[i] = perm[k] }
            if !Self.hasMatch(trial) && !Self.hasBlock(trial) {
                best = perm
                if Self.hasValidMove(trial) { break }
            }
        }
        guard let final = best else { return }
        for (k, i) in indices.enumerated() { cells[i] = final[k] }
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
        bannerLog.append(title)
        if bannerLog.count > 60 { bannerLog.removeFirst(bannerLog.count - 60) }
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
