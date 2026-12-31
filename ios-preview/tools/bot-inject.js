/* 倒带三消 · 自动化验收用 1-ply 贪心机器人（仅测试注入，不参与线上运行）
 * 由 tools/cdp-check.mjs 通过 CDP Runtime.evaluate 注入到页面，与 tools/sim.mjs 的
 * enumerateMoves / playSwap / playDetonate / evalCandidate 逻辑一致，但使用页面内
 * window.__rw.C（同一份 levels.js 核心）做无动画推演，再通过真实 attemptSwap / detonateAt 落子。
 */
(function () {
  const R = window.__rw, C = R.C;

  function cloneState(s) {
    return { cells: s.cells.map(c => (c ? { ...c } : null)), score: s.score, sand: s.sand, movesLeft: s.movesLeft,
      crystalMask: new Set(s.crystalMask), stats: { ...s.stats } };
  }
  const adjacent = (a, b) => { const ar = Math.floor(a / 8), ac = a % 8, br = Math.floor(b / 8), bc = b % 8; return Math.abs(ar - br) + Math.abs(ac - bc) === 1; };
  const locksLeft = s => s.cells.reduce((n, c) => n + (c && c.lockHP > 0 ? 1 : 0), 0);
  const lockHp = s => s.cells.reduce((n, c) => n + (c && c.lockHP > 0 ? c.lockHP : 0), 0);
  const specialsCount = s => s.cells.reduce((n, c) => n + (c && c.special && c.lockHP <= 0 ? 1 : 0), 0);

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
  }
  function applyMove(state, m, rand) {
    if (m.type === 'detonate') {
      const c = state.cells[m.i];
      if (!c || !c.special || c.lockHP > 0) return false;
      state.movesLeft = Math.max(0, state.movesLeft - 1);
      C.tickTimedLocks(state);
      const res = C.expandBlast(state, [m.i], {}, rand);
      C.applyWave(state, null, res, 1, null, rand);
      resolveLoop(state, rand);
      return true;
    }
    const a = m.a, b = m.b;
    if (!adjacent(a, b) || !state.cells[a] || !state.cells[b]) return false;
    if (state.cells[a].lockHP > 0 || state.cells[b].lockHP > 0) return false;
    [state.cells[a], state.cells[b]] = [state.cells[b], state.cells[a]];
    const ca = state.cells[a], cb = state.cells[b], sa = ca.special, sb = cb.special;
    const both = !!sa && !!sb;
    const lightOrd = (sa === 'light' && !sb && cb.type != null) || (sb === 'light' && !sa && ca.type != null);
    const info = C.analyze(state.cells, b);
    if (!both && !lightOrd && !info) { [state.cells[a], state.cells[b]] = [state.cells[b], state.cells[a]]; return false; }
    state.movesLeft = Math.max(0, state.movesLeft - 1);
    C.tickTimedLocks(state);
    if (both) { fireCombo(state, a, b, rand); return true; }
    if (lightOrd) {
      const lightIdx = sa === 'light' ? a : b, ordIdx = sa === 'light' ? b : a;
      const color = state.cells[ordIdx].type;
      const seeds = [lightIdx];
      for (let j = 0; j < 64; j++) { const x = state.cells[j]; if (x && x.lockHP <= 0 && !x.special && x.type === color) seeds.push(j); }
      const res = C.expandBlast(state, seeds, { lightColor: color }, rand);
      C.applyWave(state, null, res, 1, { bonus: 80 }, rand);
      resolveLoop(state, rand);
      return true;
    }
    resolveLoop(state, rand);
    return true;
  }

  function enumerateMoves(state) {
    const moves = [], cs = state.cells;
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      const i = r * 8 + c, a = cs[i]; if (!a || a.lockHP > 0) continue;
      for (const [dr, dc] of [[0, 1], [1, 0]]) {
        const rr = r + dr, cc = c + dc; if (rr > 7 || cc > 7) continue;
        const j = rr * 8 + cc, b = cs[j]; if (!b || b.lockHP > 0) continue;
        [cs[i], cs[j]] = [cs[j], cs[i]];
        const both = !!a.special && !!b.special;
        const lightOrd = (a.special === 'light' && !b.special && b.type != null) || (b.special === 'light' && !a.special && a.type != null);
        const ok = both || lightOrd || !!C.analyze(cs, j);
        [cs[i], cs[j]] = [cs[j], cs[i]];
        if (ok) moves.push({ type: 'swap', a: i, b: j });
      }
      if (a.special) moves.push({ type: 'detonate', i });
    }
    return moves;
  }

  // 返回当前最优的一步（不改变 G 本体）；由 cdp-check 通过真实 attemptSwap / detonateAt 落子
  window.__botMove = function () {
    const G = R.G; if (!G || !G.cells) return null;
    const rand = Math.random;
    const target = (G.level && G.level.target) || Infinity;
    const moves = enumerateMoves(G);
    if (!moves.length) return null;
    const objDone = locksLeft(G) === 0 && G.crystalMask.size === 0;
    let best = null, bestV = -Infinity;
    for (const m of moves) {
      const next = cloneState(G);
      if (!applyMove(next, m, rand)) continue;
      const ds = next.score - G.score;
      const dc = G.crystalMask.size - next.crystalMask.size;
      const dl = lockHp(G) - lockHp(next);
      let v = ds + (objDone ? 0 : dc * 420 + dl * 420);
      if (G.crystalMask.size > 0 || locksLeft(G) > 0) v += dc * 60 + dl * 60;
      v += (specialsCount(next) - specialsCount(G)) * 25;
      if (next.score >= target && locksLeft(next) === 0 && next.crystalMask.size === 0) v += 1e7;
      v += rand() * 4;
      if (v > bestV) { bestV = v; best = m; }
    }
    return best;
  };
  // 仅用于“一次真实交换 / 冻结交换”等需要任意普通可行交换的步骤：优先返回不含特殊棋子的三消交换
  window.__botSimpleSwap = function () {
    const G = R.G; if (!G || !G.cells) return null;
    const ms = enumerateMoves(G).filter(m => m.type === 'swap');
    const plain = ms.filter(m => !G.cells[m.a].special && !G.cells[m.b].special);
    const pick = plain.length ? plain : ms;
    return pick.length ? pick[Math.floor(Math.random() * pick.length)] : null;
  };
  // 供离线单测（tools/bot-selftest.mjs）直接推演用；页面里不会被业务代码调用
  window.__botApply = applyMove;
  window.__botInfo = { moves: enumerateMoves(R.G || { cells: [] }).length };
})();
