// 贪心机器人离线自测：用与 CDP 注入完全相同的 tools/bot-inject.js 在 Node 里跑模拟对局，
// 确认“自动通关”步骤不是靠运气（cdp-check 通过真实 attemptSwap 落子，这里只验证选步质量）。
// 用法：node tools/bot-selftest.mjs [levelId=1] [runs=60]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const RW = require('../levels.js');
const C = RW.core;
const levelId = Number(process.argv[2] || 1), runs = Number(process.argv[3] || 60);
const level = RW.levels.find(l => l.id === levelId) || RW.levels[0];

globalThis.window = {};
let G = null;
Object.defineProperty(globalThis, '__rw', { value: { C, get G() { return G; } }, configurable: true });
// window.__rw is read from `window` inside the injected script
globalThis.window.__rw = { C, get G() { return G; } };
// 注入脚本内部引用裸全局 R = window.__rw，这里保持一致
new Function(fs.readFileSync(path.join(here, 'bot-inject.js'), 'utf8'))();

const locksLeft = s => s.cells.reduce((n, c) => n + (c && c.lockHP > 0 ? 1 : 0), 0);
let wins = 0, stars3 = 0, minScore = Infinity, sumScore = 0, totalMoves = 0;
for (let k = 0; k < runs; k++) {
  G = { level, cells: C.generateCells(level, Math.random), score: 0, sand: level.sand, movesLeft: level.moves,
    crystalMask: new Set(level.crystals.map(p => p.r * 8 + p.c)), stats: { maxChain: 0 } };
  let guard = 0;
  while (G.movesLeft > 0 && guard++ < 200) {
    const m = globalThis.window.__botMove();
    if (!m) break;
    if (!globalThis.window.__botApply(G, m, Math.random)) break;
  }
  const win = G.score >= level.target && locksLeft(G) === 0 && G.crystalMask.size === 0;
  if (win) { wins++; const st = RW.starsFor(level, G.movesLeft); if (st === 3) stars3++; }
  sumScore += G.score; minScore = Math.min(minScore, G.score); totalMoves += (level.moves - G.movesLeft);
}
console.log(JSON.stringify({ level: level.id, name: level.name, runs, wins, winRate: +(wins / runs).toFixed(3), stars3, avgScore: Math.round(sumScore / runs), minScore, avgMovesUsed: +(totalMoves / runs).toFixed(1), target: level.target }));
// 至少 55% 才认为注入机器人可靠（3 次尝试通关概率 > 90%）
if (wins / runs < 0.55) { console.error('BOT SELFTEST FAILED: win rate too low for reliable E2E'); process.exit(1); }
console.log('BOT SELFTEST OK');
