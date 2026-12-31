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
    private struct ComboCase {
        let name: String
        let title: String
        let a: SpecialKind
        let ad: Int
        let b: SpecialKind
        let bd: Int
    }

    static func run() async -> [SelfTestResult] {
        let savedScale = GameEngine.animationScale
        GameEngine.animationScale = 0.01
        defer { GameEngine.animationScale = savedScale }
        var out: [SelfTestResult] = []
        func add(_ name: String, _ ok: Bool, _ detail: String) {
            out.append(SelfTestResult(name: name, passed: ok, detail: detail))
        }

        // A. Level catalogue: prologue + 45 regular levels across 5 chapters.
        let all = Levels.all
        var catalogIssues: [String] = []
        if all.count != 46 { catalogIssues.append("count=\(all.count)") }
        if all.first?.id != 0 || all.first?.tutorial != true { catalogIssues.append("prologue") }
        var lastTarget = -1
        for id in 0...45 {
            guard let lv = Levels.level(id) else { catalogIssues.append("L\(id)?"); continue }
            if id == 0 { lastTarget = lv.target; continue }
            if lv.tutorial { catalogIssues.append("L\(id) tutorial") }
            if lv.chapter != Levels.chapter(of: id) || lv.chapter != (id - 1) / 9 + 1 { catalogIssues.append("L\(id) chapter") }
            if lv.chapterName != Levels.chapterName(lv.chapter) || lv.chapterName.isEmpty { catalogIssues.append("L\(id) name") }
            if lv.target <= lastTarget { catalogIssues.append("L\(id) target") }
            lastTarget = lv.target
            if lv.moves < 16 || lv.moves > 34 { catalogIssues.append("L\(id) moves") }
            if lv.timeSand < 3 || lv.timeSand > 8 { catalogIssues.append("L\(id) sand") }
            if lv.crystalRequired < 0 || lv.crystalRequired > 4 { catalogIssues.append("L\(id) crystals") }
            if lv.locks.isEmpty || lv.locks.count > 12 { catalogIssues.append("L\(id) locks") }
            for lock in lv.locks {
                if lock.hp < 1 || lock.hp > 2 || !(0..<8).contains(lock.cell.r) || !(0..<8).contains(lock.cell.c) || lock.cell.r == 0 {
                    catalogIssues.append("L\(id) lockSpec")
                }
                if let timer = lock.timer, timer < 1 { catalogIssues.append("L\(id) timer") }
            }
        }
        for ch in 1...5 where Levels.levels(inChapter: ch).count != 9 {
            catalogIssues.append("chapter\(ch)=\(Levels.levels(inChapter: ch).count)")
        }
        if Levels.lastID != 45 || Levels.chapterCount != 5 || Levels.levelsPerChapter != 9 { catalogIssues.append("constants") }
        if Levels.level(46) != nil || Levels.regular.count != 45 { catalogIssues.append("regular") }
        add("关卡目录：序章 + 45 关 × 5 章", catalogIssues.isEmpty,
            catalogIssues.isEmpty ? "46 个关卡定义 · 每章 9 关 · 章节/章名/目标递增/步数/时砂/晶体/锁配置均合法" : "问题: \(catalogIssues.prefix(10).joined(separator: ","))")

        // A2. Every shipped level (prologue included) builds a fair, solvable starting board.
        var badBoards: [String] = []
        for id in 0...45 {
            guard let lv = Levels.level(id) else { badBoards.append("L\(id)?"); continue }
            let diff = AdaptiveDifficulty.adjusted(lv, state: AdaptiveState(), enabled: false)
            let e = GameEngine(level: lv, difficulty: diff)
            let gems = e.cells.compactMap { $0 }.count
            if gems != 64 || GameEngine.hasMatch(e.cells) || GameEngine.hasBlock(e.cells) || !GameEngine.hasValidMove(e.cells) || e.lockCount != diff.locks.count {
                badBoards.append("L\(id)")
            }
            e.cleanup()
        }
        add("46 关棋盘生成", badBoards.isEmpty,
            badBoards.isEmpty ? "64 格完整 · 无初始三消/2×2 · 必有可消步 · 锁数与配置一致（序章 0 号 + 正式 1–45）" : "异常关卡: \(badBoards.joined(separator: ","))")

        // A3. The simulator demo preset exposes all four special kinds on the board.
        let lvC = makeLevel(id: 901, target: 1_000_000, moves: 30, sand: 3, locks: [])
        do {
            let eDemo = GameEngine(level: lvC, difficulty: makeDiff(lvC), preset: "specials")
            let kinds = Set(eDemo.cells.compactMap { $0?.specialKind })
            add("演示预设覆盖四种特殊棋子", kinds == Set(SpecialKind.allCases),
                "棋盘特殊棋子种类: \(kinds.map { $0.displayName }.sorted().joined(separator: "/"))")
            eDemo.cleanup()
        }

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

        let sandBeforeRewind = e.timeSand
        e.rewind()
        await settle(e)
        let restored = e.cells.map { $0?.id } == initialIDs && e.score == 0 && e.movesLeft == 30
        let cracks = e.cells.compactMap { $0 }.filter { $0.cracked }.count
        add("倒带完整回退并留下裂缝", restored && e.stats.rewinds == 1 && e.rewindChain == 1 && cracks > 0 && e.timeSand == sandBeforeRewind - 1,
            "棋盘/分数/步数逐格一致 · 时砂 \(sandBeforeRewind)→\(e.timeSand) · 裂缝 \(cracks) 个")

        let beforeReject = e.cells.map { $0?.id }
        e.swipe(from: Pos(3, 3), to: Pos(2, 3))
        try? await Task.sleep(nanoseconds: 25_000_000)
        add("锁定宝石不可交换", e.cells.map { $0?.id } == beforeReject && e.movesLeft == 30 && e.score == 0,
            "被锁格拒绝交换 · 不扣步数 · 不扣分")
        e.cleanup()

        // E. Two real moves, then a consecutive double rewind on a fresh board.
        let e2 = GameEngine(level: lvA, difficulty: makeDiff(lvA))
        let baseIDs = e2.cells.map { $0?.id }
        await playOneMove(e2)
        let after1IDs = e2.cells.map { $0?.id }
        let after1Score = e2.score
        let after1Moves = e2.movesLeft
        await playOneMove(e2)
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
        if started {
            let mv = e2.movesLeft
            let hc = e2.historyCount
            let sc = e2.score
            let moved = await playOneMove(e2)
            freeSwap = moved && e2.movesLeft == mv && e2.historyCount == hc && e2.score > sc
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
        let shuffleOK = e2.toolsLeft[0] == 0 && e2.movesLeft == mvShuffle && !GameEngine.hasMatch(e2.cells) && !GameEngine.hasBlock(e2.cells) && GameEngine.hasValidMove(e2.cells)
        let mvRow = e2.movesLeft
        let scRow = e2.score
        e2.selectTool(.row)
        e2.tap(Pos(0, 0))
        await settle(e2)
        let rowOK = e2.toolsLeft[2] == 0 && e2.movesLeft == mvRow - 1 && e2.score > scRow
        add("三种有限工具", shuffleOK && rowOK,
            "洗牌免费且棋盘合法 ✓ · 清行消耗 1 步并得分 ✓ · 工具次数各扣 1")
        e2.cleanup()

        // H. An L/T crossing collapses a 3×3 area.
        let e3 = GameEngine(level: lvC, difficulty: makeDiff(lvC))
        var board: [Gem?] = Array(repeating: nil, count: 64)
        for r in 0..<8 { for c in 0..<8 { board[r * 8 + c] = Gem(type: (r * 2 + c) % 6) } }
        for c in 3...5 { board[4 * 8 + c] = Gem(type: 0) }
        for r in 3...5 { board[r * 8 + 4] = Gem(type: 0) }
        e3.cells = board
        e3.selectTool(.row)
        e3.tap(Pos(0, 0))
        await settle(e3)
        add("L/T 交叉触发时间塌缩", e3.stats.collapses >= 1 && e3.stats.matches >= 2 && e3.score > 0 && e3.stats.specialsMade >= 1,
            "塌缩 \(e3.stats.collapses) 次 · 消除波次 \(e3.stats.matches) · 得分 \(e3.score)")
        e3.cleanup()

        // I. Clearing a time crystal (a special piece hit by the row tool) collects it and returns one unit of sand.
        let lvD = makeLevel(id: 902, target: 1_000_000, moves: 30, sand: 3, locks: [])
        let e4 = GameEngine(level: lvD, difficulty: makeDiff(lvD))
        e4.cells[0 * 8 + 3]?.specialKind = .tnt
        e4.selectTool(.row)
        e4.tap(Pos(0, 0))
        await settle(e4)
        add("消除时间晶体回收时砂", e4.crystals >= 1 && e4.stats.specialsCleared >= 1 && e4.timeSand >= 4,
            "晶体 \(e4.crystals) 颗 · 时砂 3→\(e4.timeSand) · 工具命中 TNT 并引爆")
        e4.cleanup()

        // J. A timed lock expires on step tick, reducing lock count and adding cracks.
        let timedLocks = [LockPlacement(cell: Pos(3, 3), hp: 1, timer: 1)]
        let lvE = makeLevel(id: 903, target: 1_000_000, moves: 30, sand: 3, locks: timedLocks)
        let e5 = GameEngine(level: lvE, difficulty: makeDiff(lvE))
        await playOneMove(e5)
        let timedCracks = e5.cells.compactMap { $0 }.filter { $0.cracked }.count
        let leftoverLocks = e5.cells.compactMap { $0 }.filter { $0.locked }.count
        // The two cracks dropped by the expired lock are random; this move may
        // legitimately clear them again (which costs a crystal and freezes).
        // Accept either the visible cracks or the recorded freeze.
        let expiredFreeze = e5.stats.freezes >= 1
        add("倒计时锁归零崩解", e5.lockCount == 0 && leftoverLocks == 0 && (timedCracks >= 2 || expiredFreeze),
            "锁 1→0 · 留下裂缝 \(timedCracks) 个 · 触发冻结 \(expiredFreeze)")
        e5.cleanup()

        // K. A normal win, and a full auto-played attempt reaching a terminal state.
        let lvW = makeLevel(id: 904, target: 50, moves: 30, sand: 3, locks: [])
        let e6 = GameEngine(level: lvW, difficulty: makeDiff(lvW))
        await playOneMove(e6)
        add("达标自动结算胜利", e6.phase == .won && e6.stars >= 1 && e6.coinsEarned >= lvW.rewardCoins,
            "阶段 won · 星 \(e6.stars) · 金币 \(e6.coinsEarned) · 剩余步数 \(e6.movesLeft)")
        e6.cleanup()

        if let lv2 = Levels.all.first(where: { $0.id == 2 }) {
            let diff2 = AdaptiveDifficulty.adjusted(lv2, state: AdaptiveState(), enabled: false)
            let e7 = GameEngine(level: lv2, difficulty: diff2)
            var steps = 0
            while e7.phase == .playing && steps < 40 {
                let moved = await playOneMove(e7)
                if !moved { break }
                steps += 1
            }
            add("自动试玩至结算", e7.phase != .playing && e7.stats.matches > 0 && !e7.busy,
                "\(steps) 次操作 · 结局 \(e7.phase == .won ? "胜利" : "失败") · 得分 \(e7.score) · 波次 \(e7.stats.matches)")
            e7.cleanup()
        }

        // L. Tutorial gates the first win until the player has rewound once.
        let lvT = makeLevel(id: 905, target: 50, moves: 16, sand: 3, locks: [], tutorial: true)
        let e8 = GameEngine(level: lvT, difficulty: makeDiff(lvT))
        let coach0 = e8.coach != nil && e8.tutorialStep == 0
        await playOneMove(e8)
        let gated = e8.phase == .playing && e8.tutorialStep == 1 && e8.score >= 50
        e8.rewind(); await settle(e8)
        let step2 = e8.tutorialStep >= 2 && e8.stats.rewinds == 1
        await playOneMove(e8)
        add("新手引导强制体验一次倒带", coach0 && gated && step2 && e8.phase == .won,
            "教练卡 ✓ · 未倒带前不结算 ✓ · 倒带后正常通关 ✓")
        e8.cleanup()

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

        // N. Match analysis (creation rules) on hand-built clean boards.
        do {
            var failsN: [String] = []
            var b = cleanBoard()
            var cells4 = [Pos(4, 2), Pos(4, 3), Pos(4, 4), Pos(4, 5)]
            paint(&b, cells4, type: 4)
            var info = GameEngine.analyze(b, spawnHint: Pos(4, 5))
            var sp = info.spawns.first
            if info.spawns.count != 1 || sp?.kind != .rocket || sp?.dir != 0 || sp?.type != 4 || sp?.pos != Pos(4, 5) || info.runs.count != 1 || !info.runs[0].horizontal || info.runs[0].cells.count != 4 || info.clear != Set(cells4) || !info.blocks.isEmpty || !info.crossings.isEmpty {
                failsN.append("横四连 spawns=\(info.spawns.count) kind=\(String(describing: sp?.kind)) dir=\(String(describing: sp?.dir)) pos=\(String(describing: sp?.pos)) runs=\(info.runs.count) clear=\(info.clear.count)")
            }

            b = cleanBoard()
            cells4 = [Pos(0, 0), Pos(1, 0), Pos(2, 0), Pos(3, 0)]
            paint(&b, cells4, type: 3)
            info = GameEngine.analyze(b, spawnHint: Pos(2, 0))
            sp = info.spawns.first
            if info.spawns.count != 1 || sp?.kind != .rocket || sp?.dir != 1 || sp?.type != 3 || sp?.pos != Pos(2, 0) || info.runs.count != 1 || info.runs[0].horizontal || info.runs[0].cells.count != 4 || info.clear != Set(cells4) || !info.crossings.isEmpty {
                failsN.append("竖四连 spawns=\(info.spawns.count) kind=\(String(describing: sp?.kind)) dir=\(String(describing: sp?.dir)) pos=\(String(describing: sp?.pos)) runs=\(info.runs.count) clear=\(info.clear.count)")
            }

            b = cleanBoard()
            let cellsS = [Pos(0, 0), Pos(0, 1), Pos(1, 0), Pos(1, 1)]
            paint(&b, cellsS, type: 3)
            info = GameEngine.analyze(b, spawnHint: Pos(1, 1))
            sp = info.spawns.first
            if info.spawns.count != 1 || sp?.kind != .propeller || sp?.pos != Pos(1, 1) || sp?.type != 3 || info.blocks.count != 1 || !info.runs.isEmpty || info.clear != Set(cellsS) || !info.crossings.isEmpty {
                failsN.append("2×2 spawns=\(info.spawns.count) kind=\(String(describing: sp?.kind)) pos=\(String(describing: sp?.pos)) blocks=\(info.blocks.count) runs=\(info.runs.count)")
            }

            b = cleanBoard()
            let cellsT = [Pos(4, 3), Pos(4, 4), Pos(4, 5), Pos(3, 4), Pos(5, 4)]
            paint(&b, cellsT, type: 5)
            info = GameEngine.analyze(b, spawnHint: Pos(4, 5))
            sp = info.spawns.first
            let squareT = Set(GameEngine.square(Pos(4, 4), radius: 1))
            if info.spawns.count != 1 || sp?.kind != .tnt || sp?.pos != Pos(4, 4) || sp?.type != 5 || info.runs.count != 2 || info.crossings != Set([Pos(4, 4)]) || info.collapse != squareT || info.clear != squareT || squareT.count != 9 || !info.blocks.isEmpty {
                failsN.append("L/T spawns=\(info.spawns.count) kind=\(String(describing: sp?.kind)) pos=\(String(describing: sp?.pos)) runs=\(info.runs.count) clear=\(info.clear.count) crossings=\(info.crossings.count)")
            }

            b = cleanBoard()
            let cells5 = [Pos(6, 1), Pos(6, 2), Pos(6, 3), Pos(6, 4), Pos(6, 5)]
            paint(&b, cells5, type: 2)
            info = GameEngine.analyze(b, spawnHint: Pos(6, 5))
            sp = info.spawns.first
            if info.spawns.count != 1 || sp?.kind != .light || sp?.pos != Pos(6, 5) || sp?.type != 2 || info.runs.count != 1 || info.runs[0].cells.count != 5 || info.clear != Set(cells5) || !info.blocks.isEmpty {
                failsN.append("五连 spawns=\(info.spawns.count) kind=\(String(describing: sp?.kind)) pos=\(String(describing: sp?.pos)) runs=\(info.runs.count) clear=\(info.clear.count)")
            }

            // A five-run whose hint cell is an existing special: the light never lands on the special.
            b[6 * 8 + 5]?.specialKind = .rocket
            info = GameEngine.analyze(b, spawnHint: Pos(6, 5))
            sp = info.spawns.first
            if info.spawns.count != 1 || sp?.kind != .light || sp?.pos != Pos(6, 3) || sp?.type != 2 || info.clear != Set(cells5) {
                failsN.append("五连特殊落点 kind=\(String(describing: sp?.kind)) pos=\(String(describing: sp?.pos)) spawns=\(info.spawns.count)")
            }

            // A four-run whose hint cell is an existing special: fall back to a mid ordinary cell.
            b = cleanBoard()
            cells4 = [Pos(4, 2), Pos(4, 3), Pos(4, 4), Pos(4, 5)]
            paint(&b, cells4, type: 4)
            b[4 * 8 + 5]?.specialKind = .tnt
            info = GameEngine.analyze(b, spawnHint: Pos(4, 5))
            sp = info.spawns.first
            if info.spawns.count != 1 || sp?.kind != .rocket || sp?.dir != 0 || sp?.pos == Pos(4, 5) || sp?.pos != Pos(4, 4) || sp?.type != 4 || info.clear != Set(cells4) {
                failsN.append("四连特殊落点 kind=\(String(describing: sp?.kind)) pos=\(String(describing: sp?.pos)) spawns=\(info.spawns.count)")
            }
            add("合成规则：四连/2×2/L·T/五连（静态）", failsN.isEmpty,
                failsN.isEmpty ? "横四→横火箭(连线方向) · 竖四→竖火箭 · 2×2→螺旋桨 · L/T→TNT(交叉点塌缩 3×3) · 五连→光球 · 已有特殊不作为新特殊落点" : "问题: \(failsN.joined(separator: " | "))")
        }

        // O. Static blast expansion: rockets, TNT, propeller, light, chained specials and lock damage.
        do {
            var failsO: [String] = []
            var b = cleanBoard()
            put(&b, 3, 3, type: 1, kind: .rocket, dir: 0)
            var r = GameEngine.expandBlast(seeds: [Pos(3, 3)], arr: b)
            var expect = Set((0..<8).map { Pos(3, $0) })
            var a0 = r.activated.first
            if r.toClear != expect || r.activated.count != 1 || a0?.kind != .rocket || a0?.dir != 0 || a0?.from != Pos(3, 3) || a0?.to != Pos(3, 3) || a0?.type != 1 {
                failsO.append("横火箭 toClear=\(r.toClear.count) act=\(r.activated.count)")
            }

            b = cleanBoard()
            put(&b, 3, 3, type: 1, kind: .rocket, dir: 1)
            r = GameEngine.expandBlast(seeds: [Pos(3, 3)], arr: b)
            expect = Set((0..<8).map { Pos($0, 3) })
            a0 = r.activated.first
            if r.toClear != expect || r.activated.count != 1 || a0?.dir != 1 {
                failsO.append("竖火箭 toClear=\(r.toClear.count) dir=\(String(describing: a0?.dir))")
            }

            b = cleanBoard()
            put(&b, 3, 3, type: 2, kind: .tnt)
            r = GameEngine.expandBlast(seeds: [Pos(3, 3)], arr: b)
            expect = Set(GameEngine.square(Pos(3, 3), radius: 2))
            a0 = r.activated.first
            if r.toClear != expect || expect.count != 25 || a0?.kind != .tnt || a0?.type != 2 || a0?.dir != 0 {
                failsO.append("TNT toClear=\(r.toClear.count)")
            }

            b = cleanBoard()
            put(&b, 0, 0, type: 2, kind: .tnt)
            r = GameEngine.expandBlast(seeds: [Pos(0, 0)], arr: b)
            expect = Set(GameEngine.square(Pos(0, 0), radius: 2))
            if r.toClear != expect || expect.count != 9 {
                failsO.append("TNT 角落 toClear=\(r.toClear.count)")
            }

            // Rocket row hits a locked gem: it is not cleared and takes 2 damage.
            b = cleanBoard()
            put(&b, 3, 3, type: 1, kind: .rocket, dir: 0)
            b[3 * 8 + 6]?.lockHP = 1
            r = GameEngine.expandBlast(seeds: [Pos(3, 3)], arr: b)
            if r.toClear.contains(Pos(3, 6)) || r.toClear.count != 7 || r.lockDamage[Pos(3, 6)] != 2 {
                failsO.append("火箭打锁 toClear=\(r.toClear.count) dmg=\(String(describing: r.lockDamage[Pos(3, 6)]))")
            }

            // Propeller with an explicit target (carry combo) flies there and clears 3×3.
            b = cleanBoard()
            put(&b, 3, 3, type: 4, kind: .propeller)
            r = GameEngine.expandBlast(seeds: [Pos(3, 3)], arr: b, propellerTargets: [Pos(5, 5)])
            expect = Set(GameEngine.square(Pos(5, 5), radius: 1))
            expect.insert(Pos(3, 3))
            a0 = r.activated.first
            if r.toClear != expect || a0?.kind != .propeller || a0?.to != Pos(5, 5) || a0?.from != Pos(3, 3) {
                failsO.append("螺旋桨 toClear=\(r.toClear.count) to=\(String(describing: a0?.to))")
            }

            // Propeller without a target picks its own ordinary destination.
            b = cleanBoard()
            put(&b, 3, 3, type: 4, kind: .propeller)
            r = GameEngine.expandBlast(seeds: [Pos(3, 3)], arr: b)
            a0 = r.activated.first
            let tg = a0?.to ?? Pos(-1, -1)
            expect = Set(GameEngine.square(tg, radius: 1))
            expect.insert(Pos(3, 3))
            if r.toClear != expect || a0?.kind != .propeller || tg == Pos(3, 3) || !(0..<8).contains(tg.r) || !(0..<8).contains(tg.c) {
                failsO.append("螺旋桨自动目标 to=\(String(describing: a0?.to)) toClear=\(r.toClear.count)")
            }

            // Light with an explicit color: clears ordinary gems of that color; same-color lock only takes damage.
            b = cleanBoard()
            put(&b, 3, 3, type: 4, kind: .light)
            b[0 * 8 + 0]?.type = 2
            b[0 * 8 + 0]?.lockHP = 1
            r = GameEngine.expandBlast(seeds: [Pos(3, 3)], arr: b, lightColor: 2)
            var expectL = Set<Pos>([Pos(3, 3)])
            for i in 0..<64 {
                guard let g = b[i], !g.locked, g.specialKind == nil, g.type == 2 else { continue }
                expectL.insert(Pos(i / 8, i % 8))
            }
            a0 = r.activated.first
            if r.toClear != expectL || a0?.kind != .light || a0?.type != 2 || r.toClear.contains(Pos(0, 0)) || r.lockDamage[Pos(0, 0)] == nil || expectL.count < 6 {
                failsO.append("光球定向 toClear=\(r.toClear.count)/\(expectL.count) actType=\(String(describing: a0?.type))")
            }

            // Light without an explicit color takes the most common ordinary color.
            b = cleanBoard()
            put(&b, 3, 3, type: 4, kind: .light)
            r = GameEngine.expandBlast(seeds: [Pos(3, 3)], arr: b)
            let mc = GameEngine.mostCommonColor(b) ?? -1
            expectL = Set<Pos>([Pos(3, 3)])
            for i in 0..<64 {
                guard let g = b[i], !g.locked, g.specialKind == nil, g.type == mc else { continue }
                expectL.insert(Pos(i / 8, i % 8))
            }
            a0 = r.activated.first
            if mc < 0 || a0?.kind != .light || a0?.type != mc || r.toClear != expectL {
                failsO.append("光球默认 toClear=\(r.toClear.count)/\(expectL.count) actType=\(String(describing: a0?.type)) mc=\(mc)")
            }

            // Chain: a rocket crossing a TNT detonates both.
            b = cleanBoard()
            put(&b, 3, 3, type: 1, kind: .rocket, dir: 0)
            put(&b, 3, 6, type: 0, kind: .tnt)
            r = GameEngine.expandBlast(seeds: [Pos(3, 3)], arr: b)
            expect = Set((0..<8).map { Pos(3, $0) })
            expect.formUnion(GameEngine.square(Pos(3, 6), radius: 2))
            let kinds = Set(r.activated.map { $0.kind })
            if r.activated.count != 2 || kinds != Set([SpecialKind.rocket, SpecialKind.tnt]) || r.toClear != expect || r.activated.first?.kind != .rocket {
                failsO.append("火箭→TNT 连锁 act=\(r.activated.count) kinds=\(kinds.count) toClear=\(r.toClear.count)/\(expect.count)")
            }
            add("特殊棋子爆炸范围与连锁（静态）", failsO.isEmpty,
                failsO.isEmpty ? "横/竖火箭贯穿整行整列 · TNT 25 格与角落 9 格 · 火箭打锁 2 点伤害且不消除 · 螺旋桨 3×3 飞向目标 · 光球定向/默认最多颜色并伤害同色锁 · 火箭命中 TNT 连锁激活" : "问题: \(failsO.joined(separator: " | "))")
        }

        // P. Double-tap detonates a selected special piece; it costs one move, pushes history and scores.
        do {
            let eD = GameEngine(level: lvC, difficulty: makeDiff(lvC))
            var db = cleanBoard()
            put(&db, 4, 4, type: 2, kind: .tnt)
            eD.cells = db
            eD.tap(Pos(4, 4))
            let selOK = eD.selected == Pos(4, 4) && eD.movesLeft == 30 && !eD.busy && eD.score == 0
            eD.tap(Pos(4, 4))
            await settle(eD)
            let ok = selOK && eD.selected == nil && eD.movesLeft == 29 && eD.historyCount == 1 && eD.score >= 1100 && eD.stats.specialsCleared >= 1 && eD.crystals >= 1 && eD.bannerLog.contains("引爆 · TNT") && eD.phase == .playing && !eD.busy
            add("选中特殊棋子再点引爆", ok,
                "首次点击仅选中 ✓ · 再点引爆 TNT 5×5 · 步 30→\(eD.movesLeft) · 得分 \(eD.score) · 晶体 \(eD.crystals) · 历史 \(eD.historyCount)")
            eD.cleanup()
        }

        // Q. All special-pair combinations. Titles are read back from `bannerLog`.
        let combos: [ComboCase] = [
            ComboCase(name: "火箭+火箭", title: "十字爆破", a: .rocket, ad: 0, b: .rocket, bd: 1),
            ComboCase(name: "火箭+TNT", title: "轨道轰炸", a: .rocket, ad: 0, b: .tnt, bd: 0),
            ComboCase(name: "TNT+火箭", title: "轨道轰炸", a: .tnt, ad: 0, b: .rocket, bd: 1),
            ComboCase(name: "TNT+TNT", title: "双重震爆", a: .tnt, ad: 0, b: .tnt, bd: 0),
            ComboCase(name: "螺旋桨+螺旋桨", title: "双旋风暴", a: .propeller, ad: 0, b: .propeller, bd: 0),
            ComboCase(name: "螺旋桨+火箭", title: "搭载火箭 · 十字风暴", a: .propeller, ad: 0, b: .rocket, bd: 1),
            ComboCase(name: "TNT+螺旋桨", title: "搭载 TNT · 轰炸风暴", a: .tnt, ad: 0, b: .propeller, bd: 0),
            ComboCase(name: "光球+火箭", title: "光能共鸣 · 火箭", a: .rocket, ad: 0, b: .light, bd: 0),
            ComboCase(name: "光球+TNT", title: "光能共鸣 · TNT", a: .tnt, ad: 0, b: .light, bd: 0),
            ComboCase(name: "光球+螺旋桨", title: "光能共鸣 · 螺旋桨", a: .propeller, ad: 0, b: .light, bd: 0),
            ComboCase(name: "光球+光球", title: "时空奇点", a: .light, ad: 0, b: .light, bd: 0)
        ]
        var comboFails: [String] = []
        for cc in combos {
            let eC = GameEngine(level: lvC, difficulty: makeDiff(lvC))
            var cb = cleanBoard()
            let ta = cb[4 * 8 + 2]?.type ?? 0
            put(&cb, 4, 2, type: ta, kind: cc.a, dir: cc.ad)
            put(&cb, 4, 3, type: (ta + 1) % 6, kind: cc.b, dir: cc.bd)
            eC.cells = cb
            eC.swipe(from: Pos(4, 2), to: Pos(4, 3))
            await settle(eC)
            var ok = eC.bannerLog.contains(cc.title) && eC.movesLeft == 29 && eC.score > 0 && eC.crystals >= 2 && eC.stats.specialsCleared >= 2 && eC.phase == .playing && !eC.busy
            if cc.title.hasPrefix("光能共鸣") { ok = ok && eC.crystals >= 8 }
            if cc.title == "时空奇点" { ok = ok && eC.score >= 3120 && eC.crystals >= 2 }
            if !ok {
                comboFails.append("\(cc.name)→\(cc.title)[步\(eC.movesLeft) 分\(eC.score) 晶\(eC.crystals) 引爆\(eC.stats.specialsCleared) 旗\(eC.bannerLog.joined(separator: "/"))]")
            }
            eC.cleanup()
        }
        add("特殊棋子九类组合交换（11 组）", comboFails.isEmpty,
            comboFails.isEmpty ? "火箭+火箭十字爆破 · 火箭+TNT 轨道轰炸 · TNT+TNT 双重震爆 · 螺旋桨+螺旋桨双 3×3 · 螺旋桨携带火箭十字/携带 TNT 5×5 · 光球+火箭/TNT/螺旋桨同色大转化连锁（各回收 8+ 晶体）· 光球+光球全清（≥3120 分）" : "失败: \(comboFails.joined(separator: " | "))")

        // W. Light + ordinary gem enriches that color only.
        do {
            let eL = GameEngine(level: lvC, difficulty: makeDiff(lvC))
            var lb = cleanBoard()
            let lightType = lb[4 * 8 + 2]?.type ?? 4
            put(&lb, 4, 2, type: lightType, kind: .light)
            let tCol = 1
            put(&lb, 4, 3, type: tCol)
            let nT = lb.compactMap { $0 }.filter { $0.specialKind == nil && $0.type == tCol }.count
            eL.cells = lb
            eL.swipe(from: Pos(4, 2), to: Pos(4, 3))
            await settle(eL)
            let need = (1 + nT) * 40 + 180
            let ok = nT >= 3 && eL.bannerLog.contains("光能汲取") && eL.movesLeft == 29 && eL.crystals >= 1 && eL.score >= need && eL.stats.specialsCleared >= 1 && eL.phase == .playing
            add("光球 + 普通宝石：清除同色", ok,
                "同色普通宝石 \(nT) 颗 · 首波最低得分 \(need) · 实际 \(eL.score) · 晶体 \(eL.crystals)")
            eL.cleanup()
        }

        // R. An existing special keeps its color and takes part in a run: it fires, and the new special never lands on it.
        do {
            let eS = GameEngine(level: lvC, difficulty: makeDiff(lvC))
            var sb = cleanBoard()
            put(&sb, 3, 4, type: 0, kind: .rocket, dir: 0)
            sb[4 * 8 + 3] = Gem(type: 0)
            sb[4 * 8 + 5] = Gem(type: 0)
            eS.cells = sb
            eS.swipe(from: Pos(3, 4), to: Pos(4, 4))
            await settle(eS)
            let ok = eS.movesLeft == 29 && eS.stats.matches >= 1 && eS.stats.specialsMade >= 1 && eS.stats.specialsCleared >= 1 && eS.crystals >= 1 && eS.score >= 380 && eS.bannerLog.contains("火箭就绪") && eS.phase == .playing && !eS.busy
            add("特殊棋子参与三消并触发", ok,
                "火箭保留颜色参与四连 · 步 29 · 新特殊 \(eS.stats.specialsMade) · 被引爆 \(eS.stats.specialsCleared) · 晶体 \(eS.crystals) · 得分 \(eS.score) · 横幅 \(eS.bannerLog.joined(separator: "/"))")
            eS.cleanup()
        }

        // S. Rewind snapshots carry special pieces (kind, direction, color) exactly.
        do {
            let eR = GameEngine(level: lvC, difficulty: makeDiff(lvC))
            var rb = cleanBoard()
            put(&rb, 2, 2, type: 0, kind: .rocket, dir: 0)
            put(&rb, 5, 5, type: 1, kind: .tnt)
            put(&rb, 6, 6, type: 2, kind: .propeller)
            put(&rb, 7, 1, type: 3, kind: .light)
            eR.cells = rb
            let sigBefore = signature(eR.cells)
            eR.tap(Pos(2, 2))
            eR.tap(Pos(2, 2))
            await settle(eR)
            let sandBeforeR = eR.timeSand
            let firedOK = eR.movesLeft == 29 && eR.historyCount == 1 && eR.score >= 380 && eR.crystals >= 1 && eR.cells.compactMap { $0 }.count == 64 && signature(eR.cells) != sigBefore
            eR.rewind()
            await settle(eR)
            // Rewind spends exactly one sand (the crystal picked up during the
            // detonation is not reverted), so compare relative to the pre-rewind value.
            let restoredOK = signature(eR.cells) == sigBefore && eR.score == 0 && eR.movesLeft == 30 && eR.timeSand == sandBeforeR - 1 && eR.stats.rewinds == 1 && eR.rewindChain == 1 && eR.historyCount == 0 && eR.cells[2 * 8 + 2]?.specialKind == .rocket && eR.cells[2 * 8 + 2]?.specialDir == 0 && eR.cells[5 * 8 + 5]?.specialKind == .tnt && eR.cells[6 * 8 + 6]?.specialKind == .propeller && eR.cells[7 * 8 + 1]?.specialKind == .light
            add("倒带快照完整恢复特殊棋子", firedOK && restoredOK,
                firedOK ? "引爆后火箭消失、其余特殊仍在 · 倒带后 64 格签名逐格一致（类型/颜色/方向/锁）· 步/分回到 30/0 · 时砂 \(sandBeforeR)→\(eR.timeSand)" : "引爆阶段异常: 步 \(eR.movesLeft) 分 \(eR.score) 晶体 \(eR.crystals) 历史 \(eR.historyCount)")
            eR.cleanup()
        }

        // T. Shuffle moves special pieces with their state intact and never leaves a ready-made match.
        do {
            let eSh = GameEngine(level: lvC, difficulty: makeDiff(lvC))
            var shb = cleanBoard()
            put(&shb, 2, 2, type: 0, kind: .rocket, dir: 1)
            put(&shb, 6, 6, type: 2, kind: .light)
            let rocketID = shb[2 * 8 + 2]?.id
            let lightID = shb[6 * 8 + 6]?.id
            eSh.cells = shb
            eSh.selectTool(.shuffle)
            let rocket = eSh.cells.compactMap { $0 }.first { $0.id == rocketID }
            let light = eSh.cells.compactMap { $0 }.first { $0.id == lightID }
            let ok = eSh.toolsLeft[0] == 0 && eSh.movesLeft == 30 && eSh.cells.compactMap { $0 }.count == 64 && !GameEngine.hasMatch(eSh.cells) && !GameEngine.hasBlock(eSh.cells) && GameEngine.hasValidMove(eSh.cells) && rocket?.specialKind == .rocket && rocket?.specialDir == 1 && rocket?.type == 0 && light?.specialKind == .light && light?.type == 2
            add("洗牌保留特殊棋子状态", ok,
                "火箭(竖/色 0)与光球(色 2)洗牌后按 ID 仍在且状态完整 · 棋盘无现成三消/2×2 · 不耗步数")
            eSh.cleanup()
        }

        // U. Line tools route through blast expansion: a special on the line detonates.
        do {
            let eU = GameEngine(level: lvC, difficulty: makeDiff(lvC))
            var ub = cleanBoard()
            put(&ub, 4, 4, type: 1, kind: .rocket, dir: 1)
            eU.cells = ub
            eU.selectTool(.row)
            eU.tap(Pos(4, 0))
            await settle(eU)
            let ok = eU.bannerLog.contains("清行！") && eU.movesLeft == 29 && eU.crystals >= 1 && eU.stats.specialsCleared >= 1 && eU.toolsLeft[2] == 0 && eU.score > 0 && eU.phase == .playing && !eU.busy
            add("清行工具引爆线路上的特殊棋子", ok,
                "清行 1 步 · 竖火箭被引爆并贯穿整列 · 晶体 \(eU.crystals) · 得分 \(eU.score) · 剩余次数 \(eU.toolsLeft[2])")
            eU.cleanup()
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

    /// A deterministic 8×8 reference board with no runs and no 2×2 blocks.
    private static func cleanBoard(base: Int = 0) -> [Gem?] {
        var board: [Gem?] = Array(repeating: nil, count: 64)
        for r in 0..<8 {
            for c in 0..<8 {
                board[r * 8 + c] = Gem(type: (r * 3 + c * 2 + base) % 6)
            }
        }
        return board
    }

    private static func put(_ board: inout [Gem?], _ r: Int, _ c: Int, type: Int, kind: SpecialKind? = nil, dir: Int = 0) {
        var g = Gem(type: type)
        g.specialKind = kind
        g.specialDir = dir
        board[r * 8 + c] = g
    }

    /// Paints the given shape with one flat color. Callers pick `type` so the
    /// shape never merges with its neighbours on the clean reference board.
    private static func paint(_ board: inout [Gem?], _ cells: [Pos], type: Int) {
        for p in cells { board[p.index] = Gem(type: type) }
    }

    /// Stable textual snapshot of every game-relevant gem field (cracks excluded).
    private static func signature(_ cells: [Gem?]) -> [String] {
        cells.map { g in
            guard let g else { return "-" }
            let timer = g.lockTimer.map { String($0) } ?? "-"
            return "\(g.id.uuidString)|\(g.type)|\(g.specialKind?.rawValue ?? "none")|\(g.specialDir)|\(g.lockHP)|\(timer)"
        }
    }

    private static func specialPosition(_ cells: [Gem?]) -> Pos? {
        for i in 0..<64 {
            if let g = cells[i], !g.locked, g.specialKind != nil { return Pos(i / 8, i % 8) }
        }
        return nil
    }

    /// Plays one real move: prefers a swap that makes a match / 2×2, then a
    /// special-pair or light+ordinary swap, and otherwise detonates a special.
    @discardableResult
    private static func playOneMove(_ e: GameEngine) async -> Bool {
        if let m = findMove(e.cells) {
            e.swipe(from: m.0, to: m.1)
            await settle(e)
            return true
        }
        if let sp = specialPosition(e.cells) {
            e.tap(sp)
            e.tap(sp)
            await settle(e)
            return true
        }
        return false
    }

    private static func findMove(_ cells: [Gem?]) -> (Pos, Pos)? {
        var fallback: (Pos, Pos)? = nil
        for i in 0..<64 {
            guard let a = cells[i], !a.locked else { continue }
            let r = i / 8, c = i % 8
            for (nr, nc) in [(r, c + 1), (r + 1, c)] where nr < 8 && nc < 8 {
                let j = nr * 8 + nc
                guard let b = cells[j], !b.locked else { continue }
                let pair = (Pos(r, c), Pos(nr, nc))
                let pairSpecials = a.specialKind != nil && b.specialKind != nil
                let lightOrd = (a.specialKind == .light && b.specialKind == nil) || (b.specialKind == .light && a.specialKind == nil)
                if pairSpecials || lightOrd {
                    if fallback == nil { fallback = pair }
                    continue
                }
                if a.type == b.type { continue }
                var trial = cells
                trial.swapAt(i, j)
                if GameEngine.hasMatch(trial) || GameEngine.hasBlock(trial) { return pair }
            }
        }
        return fallback
    }

    /// Waits for a move to start (the engine begins swaps in a Task) and then
    /// for the whole cascade / rewind to settle.
    private static func settle(_ e: GameEngine, limit: Double = 4.0) async {
        let start = Date()
        let graceDeadline = start.addingTimeInterval(0.4)
        while !(e.busy || e.isRewinding) && Date() < graceDeadline {
            try? await Task.sleep(nanoseconds: 3_000_000)
        }
        let deadline = start.addingTimeInterval(limit)
        while (e.busy || e.isRewinding) && Date() < deadline {
            try? await Task.sleep(nanoseconds: 4_000_000)
        }
        try? await Task.sleep(nanoseconds: 2_000_000)
    }

    private static func writeReport(_ results: [SelfTestResult]) {
        let text = results.map { "\($0.passed ? "PASS" : "FAIL") | \($0.name) | \($0.detail)" }.joined(separator: "\n")
        if let dir = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first {
            try? text.write(to: dir.appendingPathComponent("selftest.txt"), atomically: true, encoding: .utf8)
        }
        print(text)
    }
}
