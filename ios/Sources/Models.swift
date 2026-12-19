import Foundation
import SwiftUI

struct Pos: Hashable, Codable {
    var r: Int
    var c: Int
    var index: Int { r * 8 + c }
    init(_ r: Int, _ c: Int) { self.r = r; self.c = c }
}

struct Gem: Identifiable, Equatable {
    let id: UUID
    var type: Int
    var special: Bool = false
    var lockHP: Int = 0
    var lockTimer: Int? = nil
    var cracked: Bool = false

    init(id: UUID = UUID(), type: Int, special: Bool = false, lockHP: Int = 0, lockTimer: Int? = nil, cracked: Bool = false) {
        self.id = id
        self.type = type
        self.special = special
        self.lockHP = lockHP
        self.lockTimer = lockTimer
        self.cracked = cracked
    }
    var locked: Bool { lockHP > 0 }
}

struct LockPlacement: Equatable {
    let cell: Pos
    let hp: Int
    let timer: Int?
}

enum LevelTheme: String, Codable {
    case dawn, garden, twilight, cosmos
}

struct LevelDefinition: Identifiable {
    let id: Int
    let name: String
    let chapter: Int
    let chapterName: String
    let blurb: String
    let target: Int
    let moves: Int
    let timeSand: Int
    let crystalRequired: Int
    let locks: [LockPlacement]
    let tutorial: Bool
    let digits: Int

    var accent: Color {
        switch chapter {
        case 1: return Color(hex: 0x20C997)
        case 2: return Color(hex: 0x8A6BFF)
        default: return Color(hex: 0xFF6EB8)
        }
    }
    var accentDeep: Color {
        switch chapter {
        case 1: return Color(hex: 0x0B8A83)
        case 2: return Color(hex: 0x4730AE)
        default: return Color(hex: 0xC12D7D)
        }
    }
    var rewardCoins: Int { 40 + id * 12 }
}

enum Levels {
    static let all: [LevelDefinition] = build()

    private static let names: [(String, String)] = [
        ("晨露花园", "露珠在花瓣上滚动，把三颗同色宝石连在一起。"),
        ("风铃回廊", "风铃响起时，时间锁会从中间裂开一道缝。"),
        ("时砂喷泉", "喷泉每一滴水都藏着一粒时砂。"),
        ("裂痕温室", "玻璃罩下，时间裂缝正在悄悄生长。"),
        ("倒影之桥", "桥下的倒影比你慢半拍。"),
        ("钟楼的秘密", "午夜的钟声落进棋盘，变成红色的倒计时。"),
        ("暮色集市", "灯笼亮起，商人的时间锁格外坚固。"),
        ("星屑阶梯", "踩着星屑往上走，记得留意步数。"),
        ("月影戏台", "影子会替你记住每一步。"),
        ("群星观象台", "星图指向一颗时间晶体。"),
        ("云端港湾", "云海之上，棋盘的边框闪着金光。"),
        ("流火悬桥", "火光亮起，倒计时锁开始加速。"),
        ("星穹回廊", "星星排列成一条回家的路。"),
        ("黎明之塔", "塔顶的光，需要两颗晶体才能点亮。"),
        ("永恒钟心", "在时间的心脏里，把每一步走成永恒。")
    ]
    private static let targets = [2800, 3500, 4200, 4800, 5400, 6000, 6600, 7200, 7800, 8400, 9000, 9600, 10200, 10800, 11400]
    private static let moves = [28, 28, 28, 28, 28, 28, 28, 27, 27, 27, 27, 27, 26, 26, 26]
    private static let sands = [3, 3, 3, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5]
    private static let crystals = [0, 0, 0, 0, 1, 0, 1, 1, 1, 1, 1, 2, 1, 2, 2]
    private static let lockCounts = [3, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7, 7, 8, 8, 8]
    private static let hp2Counts = [0, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 4, 5, 5]
    private static let timedCounts = [0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 4]
    private static let lockCells: [Pos] = [
        Pos(1, 2), Pos(1, 5), Pos(2, 3), Pos(2, 6), Pos(3, 1), Pos(3, 4), Pos(3, 6),
        Pos(4, 2), Pos(4, 5), Pos(5, 1), Pos(5, 3), Pos(5, 6), Pos(6, 2), Pos(6, 5)
    ]

    private static func chapterName(_ chapter: Int) -> String {
        switch chapter {
        case 0: return "序章"
        case 1: return "翡翠序曲"
        case 2: return "暮色钟楼"
        default: return "星穹之巅"
        }
    }

    private static func build() -> [LevelDefinition] {
        var out: [LevelDefinition] = []
        out.append(LevelDefinition(
            id: 0, name: "校准", chapter: 0, chapterName: chapterName(0),
            blurb: "第一次拨动时间，先学会交换、消除和倒带。",
            target: 600, moves: 16, timeSand: 3, crystalRequired: 0,
            locks: [LockPlacement(cell: Pos(3, 3), hp: 1, timer: nil)], tutorial: true, digits: 0
        ))
        for i in 0..<names.count {
            let id = i + 1
            let chapter = (id - 1) / 5 + 1
            let count = lockCounts[i]
            let timed = timedCounts[i]
            let hp2 = hp2Counts[i]
            let start = (id * 5) % lockCells.count
            var chosen: [Pos] = []
            for k in 0..<count {
                let p = lockCells[(start + k * 3) % lockCells.count]
                if !chosen.contains(p) { chosen.append(p) }
            }
            // Ensure enough distinct cells even if the stride collides.
            var fallback = 0
            while chosen.count < count && fallback < lockCells.count {
                let p = lockCells[fallback]
                if !chosen.contains(p) { chosen.append(p) }
                fallback += 1
            }
            var locks: [LockPlacement] = []
            for (k, p) in chosen.prefix(count).enumerated() {
                if k < timed {
                    locks.append(LockPlacement(cell: p, hp: 1, timer: 5))
                } else if k < timed + hp2 {
                    locks.append(LockPlacement(cell: p, hp: 2, timer: nil))
                } else {
                    locks.append(LockPlacement(cell: p, hp: 1, timer: nil))
                }
            }
            out.append(LevelDefinition(
                id: id, name: names[i].0, chapter: chapter, chapterName: chapterName(chapter),
                blurb: names[i].1, target: targets[i], moves: moves[i], timeSand: sands[i],
                crystalRequired: crystals[i], locks: locks, tutorial: false, digits: id
            ))
        }
        return out
    }
}

// MARK: - On-device adaptive difficulty

struct AttemptSummary: Codable, Equatable {
    let date: Date
    let levelID: Int
    let won: Bool
    let score: Int
    let target: Int
    let movesLeft: Int
    let movesTotal: Int
    let rewinds: Int
    let stars: Int
}

struct AdaptiveState: Codable, Equatable {
    var skill: Double = 0.5
    var history: [AttemptSummary] = []
}

struct DifficultyProfile: Equatable {
    let target: Int
    let moves: Int
    let timeSand: Int
    let crystalRequired: Int
    let locks: [LockPlacement]
    let label: String
    let icon: String
    let detail: String
    let mastery: Double
    let isAdaptive: Bool
}

/// "AURA" — Adaptive Unwind Rhythm Assistant.
/// A tiny on-device contextual-bandit style controller. It never changes the core rules:
/// it only nudges score target, moves, timed-lock countdown and at most one lock's durability
/// within tight bounds, based on recency-weighted outcomes.
enum AdaptiveDifficulty {
    static func adjusted(_ level: LevelDefinition, state: AdaptiveState, enabled: Bool) -> DifficultyProfile {
        guard enabled && !level.tutorial else {
            return DifficultyProfile(target: level.target, moves: level.moves, timeSand: level.timeSand,
                                     crystalRequired: level.crystalRequired, locks: level.locks,
                                     label: level.tutorial ? "新手引导" : "标准节奏", icon: "equal.circle.fill",
                                     detail: level.tutorial ? "按提示交换、倒带、破锁" : "已关闭智能节奏，使用标准关卡参数",
                                     mastery: 0.5, isAdaptive: false)
        }
        var skill = min(1, max(0, state.skill))
        let recent = Array(state.history.suffix(3))
        if recent.count >= 2, recent.suffix(2).allSatisfy({ !$0.won }) {
            skill = min(skill, 0.40) // two losses in a row: gently release pressure
        }
        if recent.count >= 3, recent.suffix(3).allSatisfy({ $0.won }) {
            skill = max(skill, 0.62) // three wins in a row: offer a little more bite
        }
        let label: String, icon: String, detail: String
        let targetMul: Double, moveDelta: Int, timedDelta: Int, extraHP: Bool
        switch skill {
        case ..<0.33:
            label = "轻风节奏"; icon = "wind"; detail = "最近有些吃力？目标分和倒计时锁已经放宽，步数也更宽裕。"
            targetMul = 0.86; moveDelta = 3; timedDelta = 2; extraHP = false
        case ..<0.46:
            label = "舒缓节奏"; icon = "leaf.fill"; detail = "为你保留更多容错：目标分小幅下调，多给几步慢慢想。"
            targetMul = 0.93; moveDelta = 2; timedDelta = 1; extraHP = false
        case ..<0.60:
            label = "均衡节奏"; icon = "equal.circle.fill"; detail = "状态正合适：关卡保持标准参数，专注自己的节奏。"
            targetMul = 1.0; moveDelta = 0; timedDelta = 0; extraHP = false
        case ..<0.73:
            label = "进阶挑战"; icon = "bolt.fill"; detail = "最近很顺手？目标分提高一点，步数收紧一步，试试更高效的路线。"
            targetMul = 1.05; moveDelta = -1; timedDelta = -1; extraHP = false
        default:
            label = "大师试炼"; icon = "crown.fill"; detail = "你已掌握节奏：更高目标分、更少步数，并有一把时间锁变得更坚固。"
            targetMul = 1.10; moveDelta = -1; timedDelta = -1; extraHP = true
        }
        let target = Int((Double(level.target) * targetMul / 10).rounded() * 10)
        let moves = max(12, level.moves + moveDelta)
        var newLocks = level.locks
        if timedDelta != 0 {
            newLocks = newLocks.map { lock in
                if let t = lock.timer, lock.hp == 1 {
                    return LockPlacement(cell: lock.cell, hp: lock.hp, timer: max(3, min(9, t + timedDelta)))
                }
                return lock
            }
        }
        if extraHP {
            // Add durability to the first non-timed lock that is not already at 2 HP.
            if let idx = newLocks.firstIndex(where: { $0.timer == nil && $0.hp < 2 }) {
                let l = newLocks[idx]
                newLocks[idx] = LockPlacement(cell: l.cell, hp: l.hp + 1, timer: nil)
            }
        }
        return DifficultyProfile(target: target, moves: moves, timeSand: level.timeSand,
                                 crystalRequired: level.crystalRequired, locks: newLocks,
                                 label: label, icon: icon, detail: detail, mastery: skill, isAdaptive: true)
    }

    static func record(_ result: AttemptSummary, state: AdaptiveState) -> AdaptiveState {
        let ratioLeft = Double(result.movesLeft) / Double(max(1, result.movesTotal))
        let scoreRatio = Double(result.score) / Double(max(1, result.target))
        let performance: Double
        if result.won {
            performance = min(1, max(0.55, 0.58 + 0.30 * ratioLeft + (result.stars >= 3 ? 0.10 : 0) - 0.05 * Double(result.rewinds)))
        } else {
            performance = min(0.5, max(0.05, 0.10 + 0.30 * scoreRatio))
        }
        var skill = state.skill * 0.72 + performance * 0.28
        if result.won { skill += 0.025 } else { skill -= 0.05 }
        var history = state.history
        history.append(result)
        if history.count > 24 { history.removeFirst(history.count - 24) }
        let recent = Array(history.suffix(3))
        if recent.count >= 2, recent.suffix(2).allSatisfy({ !$0.won }) { skill = min(skill, 0.40) }
        if recent.count >= 3, recent.suffix(3).allSatisfy({ $0.won }) { skill = max(skill, 0.62) }
        return AdaptiveState(skill: min(0.95, max(0.12, skill)), history: history)
    }
}

// MARK: - Persistence models

struct LevelProgress: Codable, Equatable {
    var stars: Int = 0
    var bestScore: Int = 0
    var wins: Int = 0
    var attempts: Int = 0
}

struct GameSettings: Codable, Equatable {
    var soundOn: Bool = true
    var hapticsOn: Bool = true
    var adaptiveOn: Bool = true
}

struct PlayerProfile: Codable, Equatable {
    var name: String
    var email: String
    var coins: Int = 120
    var created: Date = Date()
    var progress: [Int: LevelProgress] = [:]
    var adaptive: AdaptiveState = AdaptiveState()
    var settings: GameSettings = GameSettings()
    var tutorialSeen: Bool = false

    init(name: String, email: String) {
        self.name = name
        self.email = email
    }
    var totalStars: Int { progress.values.reduce(0) { $0 + $1.stars } }
    func stars(for id: Int) -> Int { progress[id]?.stars ?? 0 }
    var unlockedMax: Int {
        var maxUnlocked = 1
        for id in 1...15 where (progress[id]?.wins ?? 0) > 0 { maxUnlocked = max(maxUnlocked, min(15, id + 1)) }
        if progress[1]?.wins ?? 0 == 0 { return 1 }
        return maxUnlocked
    }
    var nextLevelID: Int {
        for id in 1...15 {
            if id > unlockedMax { break }
            if (progress[id]?.wins ?? 0) == 0 { return id }
        }
        return 15
    }
}

enum HapticsSettings {
    static let defaultOn = true
}
