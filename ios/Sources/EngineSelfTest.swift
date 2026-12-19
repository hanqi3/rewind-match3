import Foundation
import SwiftUI

struct SelfTestResult: Identifiable {
    let id = UUID()
    let name: String
    let passed: Bool
    let detail: String
}

/// On-device regression suite for the real gameplay engine. It is only
/// triggered by `-demo selftest`, never by normal play, and writes its report
/// to Documents/selftest.txt so CI can archive the raw result.
@MainActor
enum EngineSelfTest {
    static func run() async -> [SelfTestResult] {
        let savedScale = GameEngine.animationScale
        GameEngine.animationScale = 0.01
        defer { GameEngine.animationScale = savedScale }
        var out: [SelfTestResult] = []
        func add(_ name: String, _ ok: Bool, _ detail: String) {
            out.append(SelfTestResult(name: name, passed: ok, detail: detail))
        }

        // A. Every shipped level builds a fair, solvable starting board.
        var badBoards: [String] = []
        for id in 1...15 {
            guard let lv = Levels.all.first(where: { $0.id == id }) else { badBoards.append("L\(id)?"); continue }
            let diff = AdaptiveDifficulty.adjusted(lv, state: AdaptiveState(), enabled: false)
            let e = GameEngine(level: lv, difficulty: diff)
            let gems = e.cells.compactMap { $0 }.count
            if gems != 64 || GameEngine.hasMatch(e.cells) || !GameEngine.hasValidMove(e.cells) || e.lockCount != lv.locks.count {
                badBoards.append("L\(id)")
            }
            e.cleanup()
        }
        add("15 关棋盘生成", badBoards.isEmpty, badBoards.isEmpty ? "64 格完整 · 无初始三消 · 必有可消步 · 锁数与配置一致" : "异常关卡: \(badBoards.joined(separator: ","))")

        // B–D. Valid swap, exact rewind, and locked-gem rejection.
        let locks = [LockPlacement(cell: Pos(3, 3), hp: 2, timer: nil), LockPlacement(cell: Pos(4, 5), hp: 1, timer: nil)]
        let lvA = makeLevel(id: 900, target: 1_000_000, moves: 30, sand: 3, locks: locks)
        let e = GameEngine(level: lvA, difficulty: makeDiff(lvA))
        let initialIDs = e.cells.map { $0?.id }
        let m0 = findMove(e.cells)
        if let m = m0 {
            e.swipe(from: m.0, to: m.1)
            await settle(e)
        }
        add("相邻交换与消除计分", m0 != nil && e.movesLeft == 29 && e.score > 0 && e.stats.matches > 0 && !e.busy,
            "步数 29 · 得分 \(e.score) · 消除波次 \(e.stats.matches)")

        e.rewind()
        await settle(e)
        let restored = e.cells.map { $0?.id } == initialIDs && e.score == 0 && e.movesLeft == 30
        let cracks = e.cells.compactMap { $0 }.filter { $0.cracked }.count
        add("倒带完整回退并留下裂缝", restored && e.stats.rewinds == 1 && e.rewindChain == 1 && cracks > 0 && e.timeSand == 2,
            "棋盘/分数/步数逐格一致 · 时砂 3→\(e.timeSand) · 裂缝 \(cracks) 个")

        let beforeReject = e.cells.map { $0?.id }
        e.swipe(from: Pos(3, 3), to: Pos(2, 3))
        try? await Task.sleep(nanoseconds: 25_000_000)
        add("锁定宝石不可交换", e.cells.map { $0?.id } == beforeReject && e.movesLeft == 30 && e.score == 0,
            "被锁格拒绝交换 · 不扣步数 · 不扣分")

        // E. Two real moves, then a consecutive double rewind on a fresh board.
        let e2 = GameEngine(level: lvA, difficulty: makeDiff(lvA))
        let baseIDs = e2.cells.map { $0?.id }
        if let m = findMove(e2.cells) { e2.swipe(from: m.0, to: m.1); await settle(e2) }
        let after1IDs = e2.cells.map { $0?.id }
        let after1Score = e2.score
        let after1Moves = e2.movesLeft
        if let m = findMove(e2.cells) { e2.swipe(from: m.0, to: m.1); await settle(e2) }
        let sandBeforeDouble = e2.timeSand
        e2.rewind(); await settle(e2)
        let oneOK = e2.cells.map { $0?.id } == after1IDs && e2.score == after1Score && e2.movesLeft == after1Moves && e2.rewindChain == 1
        let cracksAfterOne = e2.cells.compactMap { $0 }.filter { $0.cracked }.count
        e2.rewind(); await settle(e2)
        let twoOK = e2.cells.map { $0?.id } == baseIDs && e2.score == 0 && e2.movesLeft == 30 && e2.rewindChain == 2 && e2.stats.rewinds == 2 && e2.timeSand == sandBeforeDouble - 2
        let cracksAfterTwo = e2.cells.compactMap { $0 }.filter { $0.cracked }.count
        add("连续倒带分支与裂缝叠加", oneOK && twoOK && cracksAfterOne >= 1 && cracksAfterTwo > cracksAfterOne,
            "第一步回退 ✓ · 第二步回退 ✓ · 裂缝 \(cracksAfterOne)→\(cracksAfterTwo) · 时砂 \(sandBeforeDouble)→\(e2.timeSand)")

        // F. Clearing a cracked gem freezes time; swaps during freeze are free.
        let frozenStart = Date()
        let crackedPos = e2.cells.enumerated().first(where: { $0.element?.cracked == true && $0.element?.locked != true }).map { Pos($0.offset / 8, $0.offset % 8) }
        let toolsBefore = e2.toolsLeft[1]
        var started = false
        if let cp = crackedPos {
            e2.selectTool(.col)
            if e2.toolMode == .col { e2.tap(cp) }
            await settle(e2)
            started = e2.isFrozen && e2.freezeSecondsLeft > 0 && e2.stats.freezes >= 1 && e2.toolsLeft[1] == toolsBefore - 1
        }
        var freeSwap = false
        if started, let m = findMove(e2.cells) {
            let mv = e2.movesLeft
            let hc = e2.historyCount
            let sc = e2.score
            e2.swipe(from: m.0, to: m.1)
            await settle(e2)
            freeSwap = e2.movesLeft == mv && e2.historyCount == hc && e2.score > sc
        }
        add("消裂缝触发冻结 · 冻结交换不耗步", started && freeSwap,
            "冻结 \(String(format: "%.1f", e2.freezeSecondsLeft))s · 清列触发 ✓ · 冻结中交换不计步/不进历史")

        let deadline = Date().addingTimeInterval(4.2)
        while e2.isFrozen && Date() < deadline { try? await Task.sleep(nanoseconds: 50_000_000) }
        add("冻结倒计时自动解冻", !e2.isFrozen && Date().timeIntervalSince(frozenStart) < 4.5,
            "约 \(String(format: "%.2f", Date().timeIntervalSince(frozenStart)))s 后恢复常速")

        // G. Shuffle refunds nothing and costs no move; row cannon costs one move.
        let mvShuffle = e2.movesLeft
        e2.selectTool(.shuffle)
        let shuffleOK = e2.toolsLeft[0] == 0 && e2.movesLeft == mvShuffle && !GameEngine.hasMatch(e2.cells) && GameEngine.hasValidMove(e2.cells)
        let mvRow = e2.movesLeft
        let scRow = e2.score
        e2.selectTool(.row)
        e2.tap(Pos(0, 0))
        await settle(e2)
        let rowOK = e2.toolsLeft[2] == 0 && e2.movesLeft == mvRow - 1 && e2.score > scRow
        add("三种有限工具", shuffleOK && rowOK,
            "洗牌免费且棋盘合法 ✓ · 清行消耗 1 步并得分 ✓ · 工具次数各扣 1")

        // H. An L/T crossing collapses a 3×3 area.
        let lvC = makeLevel(id: 901, target: 1_000_000, moves: 30, sand: 3, locks: [])
        let e3 = GameEngine(level: lvC, difficulty: makeDiff(lvC))
        var board: [Gem?] = Array(repeating: nil, count: 64)
        for r in 0..<8 { for c in 0..<8 { board[r * 8 + c] = Gem(type: (r * 2 + c) % 6) } }
        for c in 3...5 { board[4 * 8 + c] = Gem(type: 0) }
        for r in 3...5 { board[r * 8 + 4] = Gem(type: 0) }
        e3.cells = board
        e3.selectTool(.row)
        e3.tap(Pos(0, 0))
        await settle(e3)
        add("L/T 交叉触发时间塌缩", e3.stats.collapses >= 1 && e3.stats.matches >= 2 && e3.score > 0,
            "塌缩 \(e3.stats.collapses) 次 · 消除波次 \(e3.stats.matches) · 得分 \(e3.score)")

        // I. Clearing a time crystal collects it and returns one unit of sand.
        let lvD = makeLevel(id: 902, target: 1_000_000, moves: 30, sand: 3, locks: [])
        let e4 = GameEngine(level: lvD, difficulty: makeDiff(lvD))
        e4.cells[3]?.special = true
        e4.selectTool(.row)
        e4.tap(Pos(0, 0))
        await settle(e4)
        add("消除时间晶体回收时砂", e4.crystals >= 1 && e4.stats.specialsCleared >= 1 && e4.timeSand == 4,
            "晶体 \(e4.crystals) 颗 · 时砂 3→\(e4.timeSand)")

        // J. A timed lock expires on step tick, reducing lock count and adding cracks.
        let timedLocks = [LockPlacement(cell: Pos(3, 3), hp: 1, timer: 1)]
        let lvE = makeLevel(id: 903, target: 1_000_000, moves: 30, sand: 3, locks: timedLocks)
        let e5 = GameEngine(level: lvE, difficulty: makeDiff(lvE))
        if let m = findMove(e5.cells) { e5.swipe(from: m.0, to: m.1); await settle(e5) }
        let timedCracks = e5.cells.compactMap { $0 }.filter { $0.cracked }.count
        let leftoverLocks = e5.cells.compactMap { $0 }.filter { $0.locked }.count
        add("倒计时锁归零崩解", e5.lockCount == 0 && leftoverLocks == 0 && timedCracks >= 2,
            "锁 1→0 · 留下裂缝 \(timedCracks) 个")

        // K. A normal win, and a full auto-played attempt reaching a terminal state.
        let lvW = makeLevel(id: 904, target: 50, moves: 30, sand: 3, locks: [])
        let e6 = GameEngine(level: lvW, difficulty: makeDiff(lvW))
        if let m = findMove(e6.cells) { e6.swipe(from: m.0, to: m.1); await settle(e6) }
        add("达标自动结算胜利", e6.phase == .won && e6.stars >= 1 && e6.coinsEarned >= lvW.rewardCoins,
            "阶段 won · 星 \(e6.stars) · 金币 \(e6.coinsEarned) · 剩余步数 \(e6.movesLeft)")

        if let lv2 = Levels.all.first(where: { $0.id == 2 }) {
            let diff2 = AdaptiveDifficulty.adjusted(lv2, state: AdaptiveState(), enabled: false)
            let e7 = GameEngine(level: lv2, difficulty: diff2)
            var steps = 0
            while e7.phase == .playing && steps < 34 {
                guard let m = findMove(e7.cells) else { break }
                e7.swipe(from: m.0, to: m.1)
                await settle(e7)
                steps += 1
            }
            add("自动试玩至结算", e7.phase != .playing && e7.stats.matches > 0 && !e7.busy,
                "\(steps) 次交换 · 结局 \(e7.phase == .won ? "胜利" : "失败") · 得分 \(e7.score) · 链 \(e7.stats.matches)")
            e7.cleanup()
        }

        // L. Tutorial gates the first win until the player has rewound once.
        let lvT = makeLevel(id: 905, target: 50, moves: 16, sand: 3, locks: [], tutorial: true)
        let e8 = GameEngine(level: lvT, difficulty: makeDiff(lvT))
        let coach0 = e8.coach != nil && e8.tutorialStep == 0
        if let m = findMove(e8.cells) { e8.swipe(from: m.0, to: m.1); await settle(e8) }
        let gated = e8.phase == .playing && e8.tutorialStep == 1 && e8.score >= 50
        e8.rewind(); await settle(e8)
        let step2 = e8.tutorialStep >= 2 && e8.stats.rewinds == 1
        if let m = findMove(e8.cells) { e8.swipe(from: m.0, to: m.1); await settle(e8) }
        add("新手引导强制体验一次倒带", coach0 && gated && step2 && e8.phase == .won,
            "教练卡 ✓ · 未倒带前不结算 ✓ · 倒带后正常通关 ✓")

        // M. On-device adaptive difficulty moves in the right direction and honors its bounds.
        if let lv8 = Levels.all.first(where: { $0.id == 8 }) {
            let standard = AdaptiveDifficulty.adjusted(lv8, state: AdaptiveState(), enabled: false)
            let now = Date()
            let loss = AttemptSummary(date: now, levelID: 8, won: false, score: 3000, target: 7200, movesLeft: 0, movesTotal: 26, rewinds: 1, stars: 0)
            let win = AttemptSummary(date: now, levelID: 8, won: true, score: 8500, target: 7560, movesLeft: 8, movesTotal: 25, rewinds: 0, stars: 3)
            let easy = AdaptiveDifficulty.adjusted(lv8, state: AdaptiveState(skill: 0.5, history: [loss, loss]), enabled: true)
            let hard = AdaptiveDifficulty.adjusted(lv8, state: AdaptiveState(skill: 0.5, history: [win, win, win]), enabled: true)
            let off = AdaptiveDifficulty.adjusted(lv8, state: AdaptiveState(skill: 0.5, history: [win, win, win]), enabled: false)
            let nextWin = AdaptiveDifficulty.record(win, state: AdaptiveState())
            let nextLoss = AdaptiveDifficulty.record(loss, state: AdaptiveState())
            let dirOK = easy.target < standard.target && easy.moves > standard.moves && hard.target > standard.target && hard.moves < standard.moves
            let boundsOK = off.target == standard.target && nextWin.skill > 0.5 && nextLoss.skill < 0.5 && (0.12...0.95).contains(hard.mastery)
            add("智能节奏 AURA 方向与边界", dirOK && boundsOK,
                "连败: \(easy.label) 目标 \(easy.target)/步 \(easy.moves) · 连胜: \(hard.label) 目标 \(hard.target)/步 \(hard.moves) · 关闭时恢复标准")
        }

        writeReport(out)
        return out
    }

    // MARK: - Helpers

    private static func makeLevel(id: Int, target: Int, moves: Int, sand: Int, locks: [LockPlacement], tutorial: Bool = false) -> LevelDefinition {
        LevelDefinition(id: id, name: "自检关卡", chapter: 1, chapterName: "测试", blurb: "引擎回归测试", target: target, moves: moves, timeSand: sand, crystalRequired: 0, locks: locks, tutorial: tutorial, digits: id)
    }

    private static func makeDiff(_ lv: LevelDefinition) -> DifficultyProfile {
        DifficultyProfile(target: lv.target, moves: lv.moves, timeSand: lv.timeSand, crystalRequired: lv.crystalRequired, locks: lv.locks, label: "自检", icon: "checkmark", detail: "回归测试", mastery: 0.5, isAdaptive: false)
    }

    private static func findMove(_ cells: [Gem?]) -> (Pos, Pos)? {
        for i in 0..<64 {
            guard let a = cells[i], !a.locked else { continue }
            let r = i / 8, c = i % 8
            for (nr, nc) in [(r, c + 1), (r + 1, c)] where nr < 8 && nc < 8 {
                let j = nr * 8 + nc
                guard let b = cells[j], !b.locked, a.type != b.type else { continue }
                var trial = cells
                trial.swapAt(i, j)
                if GameEngine.hasMatch(trial) { return (Pos(r, c), Pos(nr, nc)) }
            }
        }
        return nil
    }

    private static func settle(_ e: GameEngine, limit: Double = 2.5) async {
        let deadline = Date().addingTimeInterval(limit)
        while (e.busy || e.isRewinding) && Date() < deadline {
            try? await Task.sleep(nanoseconds: 4_000_000)
        }
    }

    private static func writeReport(_ results: [SelfTestResult]) {
        let text = results.map { "\($0.passed ? "PASS" : "FAIL") | \($0.name) | \($0.detail)" }.joined(separator: "\n")
        if let dir = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first {
            try? text.write(to: dir.appendingPathComponent("selftest.txt"), atomically: true, encoding: .utf8)
        }
        print(text)
    }
}
