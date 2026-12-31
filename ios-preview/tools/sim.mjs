/* 倒带三消 · 自动通关模拟器（仅开发/校验用，不参与线上运行）
 * 用法：node tools/sim.mjs calibrate [runs]   以「打满全部步数」估算目标分并输出 tools/calibration.json
 *       node tools/sim.mjs validate [runs]    用 levels.js 中已写入的目标分校验真实胜率/星级并输出 balance-report.json
 *       node tools/sim.mjs play 8 [runs]      单关快速试玩
 */
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const RW = require('../levels.js');
const { levels, core: C, starsFor } = RW;

/* ---------- 确定性随机数（mulberry32） ---------- */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const adjacent = (a, b) => { const ar = Math.floor(a / 8), ac = a % 8, br = Math.floor(b / 8), bc = b % 8; return Math.abs(ar - br) + Math.abs(ac - bc) === 1; };
const cloneState = s => ({ cells: s.cells.map(c => c ? { ...c } : null), score: s.score, sand: s.sand, movesLeft: s.movesLeft, crystalMask: new Set(s.crystalMask), stats: { ...s.stats } });
const locksLeft = s => s.cells.reduce((n, c) => n + (c && c.lockHP > 0 ? 1 : 0), 0);
const lockHp = s => s.cells.reduce((n, c) => n + (c && c.lockHP > 0 ? c.lockHP : 0), 0);
const specialsCount = s => s.cells.reduce((n, c) => n + (c && c.special && c.lockHP <= 0 ? 1 : 0), 0);
const winState = (s, target) => s.score >= target && locksLeft(s) === 0 && s.crystalMask.size === 0;

function newState(level, rand) {
  return {
    cells: C.generateCells(level, rand), score: 0, sand: level.sand, movesLeft: level.moves,
    crystalMask: new Set(level.crystals.map(p => p.r * 8 + p.c)), stats: { maxChain: 0 },
  };
}

/* ---------- 与 app.js 一致的回合结算（无动画、无实时冻结） ---------- */
function resolveLoop(state, rand) {
  let chain = 0;
  let info = C.analyze(state.cells, null);
  while (info) {
    chain++;
    const res = C.expandBlast(state, info.clearSet, {}, rand);
    C.applyWave(state, info, res, chain, null, rand);
    info = C.analyze(state.cells, null);
  }
  return chain;
}
function fireCombo(state, a, b, rand) {
  const plan = C.comboPlan(state, a, b, rand);
  const res = C.expandBlast(state, plan.seeds, plan.opts, rand);
  C.applyWave(state, null, res, 1, { bonus: plan.bonus }, rand);
  state.sand = Math.min(9, state.sand + 1);
  resolveLoop(state, rand);
  return plan.kind;
}
function playSwap(state, a, b, rand) {
  if (!adjacent(a, b) || !state.cells[a] || !state.cells[b]) return { ok: false };
  if (state.cells[a].lockHP > 0 || state.cells[b].lockHP > 0) return { ok: false };
  [state.cells[a], state.cells[b]] = [state.cells[b], state.cells[a]];
  const ca = state.cells[a], cb = state.cells[b], sa = ca.special, sb = cb.special;
  const both = !!sa && !!sb;
  const lightOrd = (sa === 'light' && !sb && cb.type != null) || (sb === 'light' && !sa && ca.type != null);
  const info = C.analyze(state.cells, b);
  if (!both && !lightOrd && !info) { [state.cells[a], state.cells[b]] = [state.cells[b], state.cells[a]]; return { ok: false }; }
  state.movesLeft = Math.max(0, state.movesLeft - 1);
  C.tickTimedLocks(state);
  if (both) { const kind = fireCombo(state, a, b, rand); return { ok: true, kind }; }
  if (lightOrd) {
    const lightIdx = sa === 'light' ? a : b, ordIdx = sa === 'light' ? b : a;
    const color = state.cells[ordIdx].type;
    const seeds = [lightIdx];
    for (let j = 0; j < 64; j++) { const x = state.cells[j]; if (x && x.lockHP <= 0 && !x.special && x.type === color) seeds.push(j); }
    const res = C.expandBlast(state, seeds, { lightColor: color }, rand);
    C.applyWave(state, null, res, 1, { bonus: 80 }, rand);
    resolveLoop(state, rand);
    return { ok: true, kind: 'lightOrd' };
  }
  resolveLoop(state, rand);
  return { ok: true, kind: 'match' };
}
function playDetonate(state, i, rand) {
  const c = state.cells[i]; if (!c || !c.special || c.lockHP > 0) return { ok: false };
  state.movesLeft = Math.max(0, state.movesLeft - 1);
  C.tickTimedLocks(state);
  const res = C.expandBlast(state, [i], {}, rand);
  C.applyWave(state, null, res, 1, null, rand);
  resolveLoop(state, rand);
  return { ok: true, kind: 'detonate:' + c.special };
}

function shuffleBoard(state, rand) {
  for (let attempt = 0; attempt < 200; attempt++) {
    const idxs = []; for (let i = 0; i < 64; i++) if (state.cells[i] && state.cells[i].lockHP <= 0) idxs.push(i);
    const pool = idxs.map(i => state.cells[i]);
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const backup = state.cells.map(c => c ? { ...c } : c);
    idxs.forEach((idx, k) => { state.cells[idx] = pool[k]; });
    if (!C.quickMatch(state.cells) && !C.has2x2(state.cells) && C.hasMove(state.cells)) return true;
    state.cells = backup;
  }
  return false;
}

function enumerateMoves(state) {
  const moves = [];
  const cells = state.cells;
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const i = r * 8 + c, a = cells[i]; if (!a || a.lockHP > 0) continue;
    for (const [dr, dc] of [[0, 1], [1, 0]]) {
      const rr = r + dr, cc = c + dc; if (rr > 7 || cc > 7) continue;
      const j = rr * 8 + cc, b = cells[j]; if (!b || b.lockHP > 0) continue;
      [cells[i], cells[j]] = [cells[j], cells[i]];
      const both = !!a.special && !!b.special;
      const lightOrd = (a.special === 'light' && !b.special && b.type != null) || (b.special === 'light' && !a.special && a.type != null);
      const ok = both || lightOrd || !!C.analyze(cells, j);
      [cells[i], cells[j]] = [cells[j], cells[i]];
      if (ok) moves.push({ type: 'swap', a: i, b: j });
    }
    if (a.special) moves.push({ type: 'detonate', i });
  }
  return moves;
}

function evalCandidate(state, next, target, objDone) {
  const ds = next.score - state.score;
  const dc = state.crystalMask.size - next.crystalMask.size;
  const dl = lockHp(state) - lockHp(next);
  let v = ds + (objDone ? 0 : dc * 420 + dl * 420);
  if (state.crystalMask.size > 0 || locksLeft(state) > 0) v += dc * 60 + dl * 60;
  v += (specialsCount(next) - specialsCount(state)) * 25;
  if (next.score >= target && locksLeft(next) === 0 && next.crystalMask.size === 0) v += 1e7;
  return v;
}

function playLevel(level, seed, opts = {}) {
  const rand = mulberry32(seed);
  const state = newState(level, rand);
  const target = opts.ignoreTarget ? Infinity : level.target;
  let guard = 0, deadlocks = 0;
  while (state.movesLeft > 0 && guard++ < 400) {
    if (!opts.ignoreTarget && winState(state, target)) break;
    const moves = enumerateMoves(state);
    if (!moves.length) { deadlocks++; if (!shuffleBoard(state, rand)) break; continue; }
    const objDone = locksLeft(state) === 0 && state.crystalMask.size === 0;
    let best = null, bestV = -Infinity;
    for (const m of moves) {
      const next = cloneState(state);
      const r = m.type === 'swap' ? playSwap(next, m.a, m.b, rand) : playDetonate(next, m.i, rand);
      if (!r.ok) continue;
      let v = evalCandidate(state, next, target, objDone) + rand() * 4;
      // 若这一手用尽最后一步却仍未达成分数/目标，略微降低评分，鼓励提前规划
      if (next.movesLeft === 0 && target !== Infinity && !winState(next, target) && movesLeftProxy(next) === 0) v -= 0;
      if (v > bestV) { bestV = v; best = m; }
    }
    if (!best) { deadlocks++; if (!shuffleBoard(state, rand)) break; continue; }
    if (best.type === 'swap') playSwap(state, best.a, best.b, rand); else playDetonate(state, best.i, rand);
  }
  const w = winState(state, target);
  return {
    score: state.score, movesLeft: state.movesLeft, locksLeft: locksLeft(state), crystalsLeft: state.crystalMask.size,
    objectives: locksLeft(state) === 0 && state.crystalMask.size === 0, won: w, stars: w ? starsFor(level, state.movesLeft) : 0,
    maxChain: state.stats.maxChain, deadlocks,
  };
}
function movesLeftProxy(s) { return s.movesLeft; }

/* ---------- 统计工具 ---------- */
const quantile = (arr, q) => { if (!arr.length) return 0; const a = [...arr].sort((x, y) => x - y); const p = Math.min(1, Math.max(0, q)) * (a.length - 1); const lo = Math.floor(p), hi = Math.ceil(p); return a[lo] + (a[hi] - a[lo]) * (p - lo); };
const mean = arr => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
const desiredWinRate = id => 0.94 - 0.46 * (id - 1) / (levels.length - 1);
const round10 = n => Math.max(500, Math.round(n / 10) * 10);

/* ---------- 校准：打满全部步数，按目标完成情况给出目标分建议 ---------- */
function calibrate(runs = 28) {
  const out = [];
  for (const level of levels) {
    const res = [];
    for (let k = 0; k < runs; k++) res.push(playLevel(level, 1000 + level.id * 131 + k * 7919, { ignoreTarget: true }));
    const obj = res.filter(r => r.objectives);
    const objRate = obj.length / res.length;
    const scoresObj = obj.map(r => r.score).sort((a, b) => a - b);
    const d = desiredWinRate(level.id);
    let target;
    if (!scoresObj.length) target = round10(quantile(res.map(r => r.score), 0.5) * 0.8);
    else if (objRate <= d) target = round10(Math.min(...scoresObj) * 0.82);
    else {
      const q = Math.max(0, 1 - d / objRate);
      const raw = quantile(scoresObj, Math.min(0.95, q));
      target = round10(raw);
    }
    out.push({
      id: level.id, name: level.name, oldTarget: level.target, suggested: target, objRate: +objRate.toFixed(3), desiredWinRate: +d.toFixed(3),
      objScoreP10: round10(quantile(scoresObj, 0.1)), objScoreP50: round10(quantile(scoresObj, 0.5)), objScoreP90: round10(quantile(scoresObj, 0.9)),
      allScoreP50: round10(quantile(res.map(r => r.score), 0.5)), avgLocksLeft: +mean(res.map(r => r.locksLeft)).toFixed(2), avgCrystalsLeft: +mean(res.map(r => r.crystalsLeft)).toFixed(2),
    });
    process.stdout.write(`calib ${String(level.id).padStart(2)} ${level.name} objRate=${objRate.toFixed(2)} P10/50/90=${out.at(-1).objScoreP10}/${out.at(-1).objScoreP50}/${out.at(-1).objScoreP90} -> target ${level.target} => ${target}\n`);
  }
  fs.writeFileSync(path.join(here, 'calibration.json'), JSON.stringify(out, null, 2));
  return out;
}

/* ---------- 校验：使用 levels.js 中真实目标分 & 真实胜利条件 ---------- */
function validate(runs = 40) {
  const out = [];
  for (const level of levels) {
    const res = [];
    for (let k = 0; k < runs; k++) res.push(playLevel(level, 5000 + level.id * 977 + k * 6151, {}));
    const wins = res.filter(r => r.won);
    const obj = res.filter(r => r.objectives);
    const row = {
      id: level.id, name: level.name, chapter: level.chapter, moves: level.moves, target: level.target, sand: level.sand, locks: level.lockCount, crystals: level.crystalCount,
      winRate: +(wins.length / res.length).toFixed(3), objRate: +(obj.length / res.length).toFixed(3), desiredWinRate: +desiredWinRate(level.id).toFixed(3),
      stars: { s3: wins.filter(r => r.stars >= 3).length, s2: wins.filter(r => r.stars === 2).length, s1: wins.filter(r => r.stars === 1).length },
      avgScore: Math.round(mean(res.map(r => r.score))), avgWinScore: Math.round(mean(wins.map(r => r.score))), avgMovesLeftOnWin: +mean(wins.map(r => r.movesLeft)).toFixed(2),
      avgCrystalsGot: +(level.crystalCount - mean(res.map(r => r.crystalsLeft))).toFixed(2), avgLocksLeft: +mean(res.map(r => r.locksLeft)).toFixed(2), deadlocks: res.reduce((n, r) => n + r.deadlocks, 0),
    };
    out.push(row);
    process.stdout.write(`valid ${String(level.id).padStart(2)} ${level.name} win=${(row.winRate * 100).toFixed(0)}% (want ${(row.desiredWinRate * 100).toFixed(0)}%) obj=${(row.objRate * 100).toFixed(0)}% target=${level.target} avgScore=${row.avgScore} stars3/2/1=${row.stars.s3}/${row.stars.s2}/${row.stars.s1} leftWin=${row.avgMovesLeftOnWin}\n`);
  }
  const report = {
    generatedAt: new Date().toISOString(), runsPerLevel: runs, engine: 'RWCore (shared with app.js)',
    summary: {
      levels: out.length, totalRuns: out.length * runs,
      avgWinRate: +(mean(out.map(r => r.winRate))).toFixed(3), minWinRate: Math.min(...out.map(r => r.winRate)), maxWinRate: Math.max(...out.map(r => r.winRate)),
      avgObjRate: +(mean(out.map(r => r.objRate))).toFixed(3), totalStars3: out.reduce((n, r) => n + r.stars.s3, 0), totalDeadlocks: out.reduce((n, r) => n + r.deadlocks, 0),
    },
    levels: out,
  };
  fs.writeFileSync(path.join(here, 'balance-report.json'), JSON.stringify(report, null, 2));
  console.log('SUMMARY', JSON.stringify(report.summary));
  return report;
}

function applyTargets() {
  const calib = JSON.parse(fs.readFileSync(path.join(here, 'calibration.json'), 'utf8'));
  const map = new Map(calib.map(c => [c.id, c.suggested ?? c.target]));
  const file = path.join(here, '..', 'levels.js');
  let src = fs.readFileSync(file, 'utf8');
  let n = 0;
  src = src.replace(/^(\s*\['[^']+',\s*\d+,\s*)(\d+)(,\s*\d+,\s*')/gm, (m, pre, target, post) => {
    n++;
    const next = map.get(n);
    return next == null ? m : `${pre}${next}${post}`;
  });
  fs.writeFileSync(file, src);
  console.log(`applied ${n} targets -> levels.js`);
}

/* ---------- 迭代调参：直接用真实胜利条件把每关胜率逼近期望曲线 ---------- */
function tune(runs = 120) {
  const out = [];
  for (const level of levels) {
    const d = desiredWinRate(level.id);
    let T = level.target;
    let best = { T, w: null, gap: 9 };
    for (let it = 0; it < 4; it++) {
      const lv = { ...level, target: T };
      const res = [];
      for (let k = 0; k < runs; k++) res.push(playLevel(lv, 77000 + level.id * 3331 + it * 555557 + k * 104729, {}));
      const w = res.filter(r => r.won).length / runs;
      const gap = Math.abs(w - d);
      if (gap < best.gap) best = { T, w: +w.toFixed(3), gap: +gap.toFixed(3) };
      if (gap <= 0.045) break;
      const f = w > d ? 1 + (w - d) * 1.15 + 0.02 : 1 - (d - w) * 1.15 - 0.02;
      T = round10(Math.max(500, T * Math.max(0.6, Math.min(1.5, f))));
    }
    out.push({ id: level.id, name: level.name, oldTarget: level.target, suggested: best.T, winRate: best.w, desiredWinRate: +d.toFixed(3), objRate: level.objectivesRate ?? null });
    process.stdout.write(`tune ${String(level.id).padStart(2)} ${level.name} target ${level.target} -> ${best.T} win=${best.w} want=${d.toFixed(2)}\n`);
  }
  fs.writeFileSync(path.join(here, 'calibration.json'), JSON.stringify(out, null, 2));
  return out;
}

/* ---------- CLI ---------- */
const [mode = 'validate', arg1] = process.argv.slice(2);
if (mode === 'calibrate') calibrate(+(arg1 || 28));
else if (mode === 'validate') validate(+(arg1 || 40));
else if (mode === 'apply') applyTargets();
else if (mode === 'tune') tune(+(arg1 || 120));
else if (mode === 'play') {
  const id = +(arg1 || 1), runs = +(process.argv[4] || 10);
  const level = levels.find(l => l.id === id);
  for (let k = 0; k < runs; k++) console.log(JSON.stringify(playLevel(level, 9000 + k * 37, {})));
} else { console.error('unknown mode', mode); process.exit(2); }
