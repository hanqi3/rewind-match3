/* ================= 倒带三消 · 关卡数据 & 纯逻辑核心 =================
 * 浏览器：window.RWLevels（关卡/章节数据）、window.RWCore（纯逻辑核心）
 * Node  ：module.exports = { levels, chapters, core, ... }
 * 说明：本文件不依赖 DOM，app.js 的棋盘生成与消除结算、以及 tools/ 下的
 *       自动通关模拟器共用同一份 RWCore，保证「模拟校验」与线上玩法一致。
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.RWLevels = api.levels;
  root.RWCore = api.core;
  root.RWLevelMeta = { chapters: api.chapters, levelCount: api.levelCount, starsFor: api.starsFor, starBonus: api.starBonus, replayReward: api.replayReward };
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const idxAt = (r, c) => r * 8 + c;
  const inside = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
  const randType = rand => Math.floor(rand() * 6);

  /* ---------------- 纯逻辑核心（与 DOM 无关） ---------------- */
  function makeCell(type, opts = {}, rand = Math.random) {
    return { type: type ?? randType(rand), cracked: !!opts.cracked, lockHP: opts.lockHP || 0, lockTimer: opts.lockTimer || 0, special: opts.special || null, dir: opts.dir || null };
  }
  const isColor = c => !!(c && c.lockHP <= 0 && c.type != null && !c.special);
  const isTile = isColor; // 独立道具没有隐含颜色。

  function analyze(cells, spawnHint = null) {
    const runsH = [], runsV = [];
    for (let r = 0; r < 8; r++) {
      let c = 0;
      while (c < 8) {
        const cc = cells[idxAt(r, c)];
        if (!isTile(cc)) { c++; continue; }
        let e = c + 1;
        while (e < 8) { const nx = cells[idxAt(r, e)]; if (!isTile(nx) || nx.type !== cc.type) break; e++; }
        if (e - c >= 3) { const run = []; for (let k = c; k < e; k++) run.push(idxAt(r, k)); runsH.push(run); }
        c = e;
      }
    }
    for (let c = 0; c < 8; c++) {
      let r = 0;
      while (r < 8) {
        const cc = cells[idxAt(r, c)];
        if (!isTile(cc)) { r++; continue; }
        let e = r + 1;
        while (e < 8) { const nx = cells[idxAt(e, c)]; if (!isTile(nx) || nx.type !== cc.type) break; e++; }
        if (e - r >= 3) { const run = []; for (let k = r; k < e; k++) run.push(idxAt(k, c)); runsV.push(run); }
        r = e;
      }
    }
    // 2×2 同色方块 → 螺旋桨
    const blocks = [];
    for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
      const a = cells[idxAt(r, c)];
      if (!isTile(a) || a.lockTimer > 0) continue;
      if (isTile(cells[idxAt(r, c + 1)]) && cells[idxAt(r, c + 1)].type === a.type && isTile(cells[idxAt(r + 1, c)]) && cells[idxAt(r + 1, c)].type === a.type && isTile(cells[idxAt(r + 1, c + 1)]) && cells[idxAt(r + 1, c + 1)].type === a.type) blocks.push([idxAt(r, c), idxAt(r, c + 1), idxAt(r + 1, c), idxAt(r + 1, c + 1)]);
    }
    if (!runsH.length && !runsV.length && !blocks.length) return null;
    const H = new Set(), V = new Set(), all = new Set();
    runsH.forEach(run => run.forEach(i => { H.add(i); all.add(i); }));
    runsV.forEach(run => run.forEach(i => { V.add(i); all.add(i); }));
    blocks.forEach(b => b.forEach(i => all.add(i)));
    const intersections = [...H].filter(i => V.has(i));
    const collapse = new Set();
    const clearSet = new Set([...all, ...collapse]);

    const specials = [], used = new Set();
    const pickIn = list => {
      if (spawnHint != null && list.includes(spawnHint) && !used.has(spawnHint) && isColor(cells[spawnHint])) return spawnHint;
      const mid = list[Math.floor(list.length / 2)];
      if (!used.has(mid) && isColor(cells[mid])) return mid;
      return list.find(i => !used.has(i) && isColor(cells[i])) ?? null;
    };
    const pushSpecial = (idx, special, dir, sources) => { if (idx == null || used.has(idx)) return; const src = cells[idx]; if (!isColor(src)) return; used.add(idx); specials.push({ idx, special, dir, sources: [...new Set(sources)], type: src.type }); };
    const longRunsAll = [...runsH, ...runsV].filter(r => r.length >= 4);

    // 1) 五连（或更长）→ 光球
    [...runsH, ...runsV].filter(r => r.length >= 5).forEach(run => { const idx = pickIn(run); pushSpecial(idx, 'light', null, run); run.forEach(i => used.add(i)); });
    // 2) L / T 交叉 → TNT
    intersections.forEach(idx => {
      const hr = runsH.find(r => r.includes(idx)), vr = runsV.find(r => r.includes(idx));
      if (!hr || !vr) return;
      if (hr.length >= 5 || vr.length >= 5) { hr.forEach(i => used.add(i)); vr.forEach(i => used.add(i)); return; }
      if (!used.has(idx)) pushSpecial(idx, 'tnt', null, [...hr,...vr]);
      hr.forEach(i => used.add(i)); vr.forEach(i => used.add(i));
    });
    // 3) 2×2 方块 → 螺旋桨
    blocks.forEach(block => { if (block.some(i => used.has(i))) return; const idx = pickIn(block); pushSpecial(idx, 'propeller', null, block); block.forEach(i => used.add(i)); });
    // 4) 四连直线 → 火箭（横向四连清整行，竖向四连清整列）
    longRunsAll.filter(r => r.length === 4).forEach(run => {
      if (run.some(i => used.has(i))) return;
      const idx = pickIn(run); const dir = runsH.includes(run) ? 'h' : 'v';
      pushSpecial(idx, 'rocket', dir, run);
      run.forEach(i => used.add(i));
    });
    return { all, H, V, intersections, collapse, clearSet, spawn: specials[0]?.idx ?? null, specials, longRuns: longRunsAll, runsH, runsV };
  }

  function quickMatch(cells) {
    for (let r = 0; r < 8; r++) for (let c = 0; c < 6; c++) {
      const a = cells[idxAt(r, c)], b = cells[idxAt(r, c + 1)], d = cells[idxAt(r, c + 2)];
      if (isTile(a) && isTile(b) && isTile(d) && a.type === b.type && b.type === d.type) return true;
    }
    for (let c = 0; c < 8; c++) for (let r = 0; r < 6; r++) {
      const a = cells[idxAt(r, c)], b = cells[idxAt(r + 1, c)], d = cells[idxAt(r + 2, c)];
      if (isTile(a) && isTile(b) && isTile(d) && a.type === b.type && b.type === d.type) return true;
    }
    return false;
  }
  function has2x2(cells) {
    for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
      const a = cells[idxAt(r, c)];
      if (isTile(a) && isTile(cells[idxAt(r, c + 1)]) && cells[idxAt(r, c + 1)].type === a.type && isTile(cells[idxAt(r + 1, c)]) && cells[idxAt(r + 1, c)].type === a.type && isTile(cells[idxAt(r + 1, c + 1)]) && cells[idxAt(r + 1, c + 1)].type === a.type) return true;
    }
    return false;
  }
  function hasMove(cells) {
    if (cells.some(c => c && c.lockHP <= 0 && c.special)) return true; // 任意特殊棋子都可以再点一次引爆
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      const i = idxAt(r, c), a = cells[i];
      if (!a || a.lockHP > 0) continue;
      for (const [dr, dc] of [[0, 1], [1, 0]]) {
        const rr = r + dr, cc = c + dc; if (rr > 7 || cc > 7) continue;
        const j = idxAt(rr, cc), b = cells[j]; if (!b || b.lockHP > 0) continue;
        cells[i] = b; cells[j] = a; const ok = quickMatch(cells) || has2x2(cells); cells[i] = a; cells[j] = b; if (ok) return true;
      }
    }
    return false;
  }

  // 依据关卡布局生成棋盘：无初始三连/2×2、保证有可行交换，并写入时间锁（hp 1-2，timer>0 为红环倒计时锁）
  function generateCells(level, rand = Math.random) {
    const locks = (level && level.locks) || [];
    for (let attempt = 0; attempt < 200; attempt++) {
      const cells = new Array(64);
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
        let t, guard = 0;
        do { t = randType(rand); guard++; } while (guard < 40 && ((c >= 2 && cells[idxAt(r, c - 1)]?.type === t && cells[idxAt(r, c - 2)]?.type === t) || (r >= 2 && cells[idxAt(r - 1, c)]?.type === t && cells[idxAt(r - 2, c)]?.type === t)));
        cells[idxAt(r, c)] = makeCell(t, {}, rand);
      }
      locks.forEach(l => { const c = cells[idxAt(l.r, l.c)]; if (!c) return; c.lockHP = l.hp; c.lockTimer = l.timer || 0; });
      if (!quickMatch(cells) && !has2x2(cells) && hasMove(cells)) return cells;
    }
    return generateCells(level, Math.random);
  }

  function mostCommonColor(cells) {
    const cnt = new Array(6).fill(0);
    for (let i = 0; i < 64; i++) { const c = cells[i]; if (isColor(c)) cnt[c.type]++; }
    let best = 0; for (let k = 1; k < 6; k++) if (cnt[k] > cnt[best]) best = k;
    return cnt[best] > 0 ? best : null;
  }

  function pickPropellerTarget(state, self, rand = Math.random) {
    const targets = [];
    state.cells.forEach((c,i)=>{
      if(i===self || !c || c.special) return;
      const value = (state.crystalMask?.has(i)?6:0) + (c.lockHP?4:0) + (state.need?.[c.type]>0?1:0);
      targets.push({i,score:value+rand()});
    });
    return targets.sort((a,b)=>b.score-a.score)[0]?.i ?? self;
  }

  function expandBlast(state, seeds, opts = {}, rand = Math.random) {
    const cells = state.cells;
    const toClear = new Set(), activated = new Set(), effects = opts.fx || [], lockDamage = new Map(), queue = [];
    const addLock = (j, amt) => { const c = cells[j]; if (!c || c.lockHP <= 0) return; lockDamage.set(j, Math.min(2, (lockDamage.get(j) || 0) + amt)); };
    (seeds || []).forEach(i => { if (i >= 0 && i < 64) queue.push(i); });
    while (queue.length) {
      const i = queue.shift(); const c = cells[i]; if (!c) continue;
      if (c.lockHP > 0) { addLock(i, 2); continue; }
      if (c.special) {
        if (activated.has(i)) continue;
        activated.add(i); toClear.add(i);
        if (opts.merged?.includes(i)) continue;
        const t = c.special;
        if (t === 'rocket') {
          const dir = c.dir === 'v' ? 'v' : 'h';
          effects.push({ kind: 'rocket', idx: i, dir });
          for (let k = 0; k < 8; k++) queue.push(dir === 'h' ? idxAt(Math.floor(i / 8), k) : idxAt(k, i % 8));
        } else if (t === 'tnt') {
          effects.push({ kind: 'tnt', idx: i });
          const r0 = Math.floor(i / 8), c0 = i % 8;
          for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) { const r = r0 + dr, cc = c0 + dc; if (inside(r, cc)) queue.push(idxAt(r, cc)); }
        } else if (t === 'light') {
          const col = opts.lightColor ?? mostCommonColor(cells);
          effects.push({ kind: 'light', idx: i, color: col });
          if (col != null) for (let j = 0; j < 64; j++) {
            const x = cells[j];
            if (!x) continue;
            if (x.lockHP > 0) { if (x.type === col) addLock(j, 1); }
            else if (!x.special && x.type === col) queue.push(j);
          }
        } else if (t === 'propeller') {
          const target = (opts.propellerTargets && opts.propellerTargets.length) ? opts.propellerTargets.shift() : pickPropellerTarget(state, i, rand);
          effects.push({ kind: 'propeller', idx: i, target });
          if (target != null) {
            const r0 = Math.floor(target / 8), c0 = target % 8;
            for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const r = r0 + dr, cc = c0 + dc; if (inside(r, cc)) queue.push(idxAt(r, cc)); }
          }
        }
        continue;
      }
      toClear.add(i);
    }
    // 被清除的普通棋子会震裂上下左右相邻的时间锁
    toClear.forEach(i => {
      const r = Math.floor(i / 8), c = i % 8;
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dr, dc]) => {
        const rr = r + dr, cc = c + dc; if (!inside(rr, cc)) return;
        const j = idxAt(rr, cc), lc = cells[j]; if (lc && lc.lockHP > 0) addLock(j, 1);
      });
    });
    return { toClear, activated, effects, lockDamage };
  }

  // 两颗特殊棋子互换的连携方案（火箭/TNT/螺旋桨/光球共 10 种组合）
  function comboPlan(state, a, b, rand = Math.random) {
    const ca = state.cells[a], cb = state.cells[b]; const sa = ca.special, sb = cb.special;
    const has = t => sa === t || sb === t;
    let seeds = [a, b], opts = {}, title = '组合技', sub = '', bonus = 120, kind = 'combo';
    if (sa === 'light' && sb === 'light') {
      seeds = []; for (let i = 0; i < 64; i++) if (state.cells[i] && state.cells[i].lockHP <= 0) seeds.push(i);
      seeds = Array.from({length:64},(_,i)=>i);
      title = '时空奇点'; sub = '双光球 · 全盘清除，时间锁受创'; bonus = 360; kind = 'light2';
    } else if (has('light')) {
      const other = sa === 'light' ? sb : sa; const col = mostCommonColor(state.cells) ?? 0;
      let n = 0;
      for (let i = 0; i < 64; i++) {
        const c = state.cells[i]; if (!c || c.lockHP > 0 || c.special || c.type !== col) continue;
        c.special = other; c.dir = other === 'rocket' ? (n % 2 ? 'v' : 'h') : null;
        seeds.push(i); n++;
      }
      title = '光球共鸣 · ' + SPECIAL_NAME[other]; sub = `${n} 枚${COLOR_NAME[col]}宝石变成${SPECIAL_NAME[other]}并连锁引爆`; bonus = 260; kind = 'lightOther';
    } else if (sa === 'rocket' && sb === 'rocket') {
      title = '十字爆破'; sub = '火箭 + 火箭 · 整行 + 整列同时清扫'; bonus = 140; kind = 'rocket2';
    } else if (sa === 'tnt' && sb === 'tnt') {
      title = '双重震爆'; sub = 'TNT + TNT · 两轮 5×5 大范围爆破'; bonus = 200; kind = 'tnt2';
    } else if (sa === 'propeller' && sb === 'propeller') {
      title = '双旋风暴'; sub = '螺旋桨 + 螺旋桨 · 两枚旋翼各横扫 3×3'; bonus = 200; kind = 'propeller2';
      opts.propellerTargets = [pickPropellerTarget(state, a, rand), pickPropellerTarget(state, b, rand)];
    } else if (has('rocket') && has('tnt')) {
      title = '轨道轰炸'; sub = '火箭 + TNT · 轨道火力与范围爆破叠加'; bonus = 200; kind = 'rocketTnt';
    } else if (has('propeller') && (has('rocket') || has('tnt'))) {
      const other = sa === 'propeller' ? sb : sa; const propIdx = sa === 'propeller' ? a : b;
      const target = pickPropellerTarget(state, propIdx, rand);
      opts.propellerTargets = [target];
      if (other === 'rocket') {
        for (let k = 0; k < 8; k++) { seeds.push(idxAt(Math.floor(target / 8), k), idxAt(k, target % 8)); }
        title = '搭载火箭 · 十字风暴'; sub = '螺旋桨携带火箭飞向目标 · 在目标处绽放十字光束'; bonus = 220; kind = 'propellerRocket';
      } else {
        const r0 = Math.floor(target / 8), c0 = target % 8;
        for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) { const r = r0 + dr, cc = c0 + dc; if (inside(r, cc)) seeds.push(idxAt(r, cc)); }
        title = '搭载 TNT · 轰炸风暴'; sub = '螺旋桨携带 TNT 飞向目标 · 在目标处引爆 5×5'; bonus = 220; kind = 'propellerTnt';
      }
    }
    // 合并后的道具只触发组合效果，被击中的其他道具仍能接力。
    opts.merged=[a,b]; opts.fx=[];
    function line(i,dir) {
      opts.fx.push({kind:'rocket',idx:i,dir});
      for(let k=0;k<8;k++) seeds.push(dir==='h'?i-i%8+k:i%8+8*k);
    }
    function blast(i,radius) {
      opts.fx.push({kind:'tnt',idx:i,radius});
      for(let j=0;j<64;j++) if(Math.max(Math.abs(j%8-i%8),Math.abs((j>>3)-(i>>3)))<=radius)seeds.push(j);
    }
    if(kind==='rocket2'){line(b,'h');line(b,'v')}
    if(kind==='rocketTnt'){
      sub='三行三列同时清扫';
      for(let k=-1;k<=1;k++){
        if(b+8*k>=0&&b+8*k<64)line(b+8*k,'h');
        if(b%8+k>=0&&b%8+k<8)line(b+k,'v');
      }
    }
    if(kind==='tnt2'){blast(b,3);sub='7×7 爆破'}
    if(kind.startsWith('propeller')){
      const targets=opts.propellerTargets; delete opts.propellerTargets;
      if(targets.length===2&&targets[0]===targets[1]) targets[1]=(targets[0]+36)%64;
      for(const target of targets) {
        opts.fx.push({idx:b,kind:'propeller',target});
        if(kind==='propellerRocket'){line(target,'h');line(target,'v')}
        else blast(target,kind==='propeller2'?1:2);
      }
    }
    if(has('light'))opts.fx.push({kind:'light',idx:b,targets:[...seeds],dual:kind==='light2'});
    return { seeds, opts, title, sub, bonus, kind };
  }
  const SPECIAL_NAME = { rocket: '火箭', tnt: 'TNT', light: '光球', propeller: '螺旋桨' };
  const COLOR_NAME = ['红心', '蓝宝石', '星星', '四叶草', '紫钻', '橙糖'];

  // 结算一波消除：计分、破锁、收集晶体、生成特殊棋子、重力补位。返回本波的结算细节供 UI 播放特效。
  function applyWave(state, info, res, chain, label = null, rand = Math.random) {
    const cells = state.cells;
    const { toClear, activated, lockDamage } = res;
    const removable = [...toClear].filter(i => cells[i] && cells[i].lockHP <= 0);
    const crystalsHit = removable.filter(i => state.crystalMask && state.crystalMask.has(i));
    crystalsHit.forEach(i => state.crystalMask.delete(i));
    let broken = 0; const brokenAt = [];
    lockDamage.forEach((dmg, j) => {
      const lc = cells[j]; if (!lc || lc.lockHP <= 0) return;
      lc.lockHP = Math.max(0, lc.lockHP - dmg); if(!lc.lockHP) lc.lockTimer = 0;
      if (lc.lockHP <= 0) { broken++; brokenAt.push(j); }
    });
    const spawns = info && info.specials ? info.specials.map(s => ({ ...s })) : [];
    let gain = removable.length * 55 * chain + activated.size * 100 + broken * 80 + (info && info.collapse.size ? 60 : 0) + spawns.length * 120 + crystalsHit.length * 60 + ((label && label.bonus) || 0);
    if (chain > 1) gain += 20 * chain;
    state.score += gain;
    if (state.stats) state.stats.maxChain = Math.max(state.stats.maxChain || 0, chain);
    removable.forEach(i=>{
      const c=cells[i];
      if(!c.special && state.need?.[c.type]) state.need[c.type]--;
      cells[i]=null;
    });
    const newborn=spawns.map(sp=>cells[sp.idx]=makeCell(sp.type,sp));
    // 固定锁的位置，分段压实。先生成道具再下落，避免覆盖已有道具。
    for(let x=0;x<8;x++){
      let write=56+x;
      for(let j=write;j>=x;j-=8){
        if(cells[j]?.lockHP){
          while(write>j){cells[write]=makeCell(undefined,{},rand);write-=8}
          write=j-8;
        } else if(cells[j]){
          const tile=cells[j];cells[j]=null;cells[write]=tile;write-=8;
        }
      }
      for(;write>=x;write-=8)cells[write]=makeCell(undefined,{},rand);
    }
    spawns.forEach((sp,k)=>sp.landed=cells.indexOf(newborn[k]));
    const sandGain = spawns.length;
    if (spawns.length) state.sand = Math.min(9, (state.sand || 0) + spawns.length);
    return { gain, removable, crystalsHit, broken, brokenAt, spawns, sandGain, collapse: !!(info && info.collapse.size) };
  }

  // 有效交换后红环倒计时锁 -1，归零化为带裂缝的普通宝石（与原实现一致）
  function tickTimedLocks(state) {
    const expired = [];
    for (let i = 0; i < 64; i++) {
      const c = state.cells[i]; if (!c || c.lockHP <= 0 || c.lockTimer <= 0) continue;
      c.lockTimer--;
      if (c.lockTimer <= 0) { c.lockTimer = 0; c.lockHP = 0; c.cracked = true; expired.push(i); }
    }
    return expired;
  }

  const core = { idxAt, inside, makeCell, isColor, isTile, analyze, quickMatch, has2x2, hasMove, generateCells, mostCommonColor, pickPropellerTarget, expandBlast, comboPlan, applyWave, tickTimedLocks, SPECIAL_NAME, COLOR_NAME };

  /* ---------------- 章节 & 45 关关卡表 ---------------- */
  const chapters = [
    { id: 1, short: '序章', name: '晨光庭院', title: '序章 · 晨光庭院', sub: '跟嘀嗒学会交换、倒带与破锁', color: '#2fc4a2', dark: '#0a6d69', from: 1, to: 9 },
    { id: 2, short: '第 2 章', name: '暮色钟楼', title: '第 2 章 · 暮色钟楼', sub: '在钟声里拆解第一把时间锁', color: '#f08a3c', dark: '#a04a12', from: 10, to: 18 },
    { id: 3, short: '第 3 章', name: '星夜回廊', title: '第 3 章 · 星夜回廊', sub: '星图与晶体铺成的夜路', color: '#6c63f5', dark: '#3528b0', from: 19, to: 27 },
    { id: 4, short: '第 4 章', name: '极光钟塔', title: '第 4 章 · 极光钟塔', sub: '霜雪与极光中的双重倒计时', color: '#1f9fd0', dark: '#0c5a9e', from: 28, to: 36 },
    { id: 5, short: '第 5 章', name: '时砂王庭', title: '第 5 章 · 时砂王庭', sub: '时间尽头的最终王座', color: '#b565e8', dark: '#5b2a9e', from: 37, to: 45 },
  ];

  // 关卡原始数据：[名称, 步数, 目标分, 初始时砂, 时间锁 'r,c,hp,timer|…'（timer>0 为红环倒计时锁）, 晶体 'r,c|…', 关卡提示]
  // 保留旧版步数和分数供对照。实际目标见 buildLevels。
  const RAW = [
    // ---------- 序章 · 晨光庭院（1-9） ----------
    ['晨露初醒', 28, 23760, 3, '', '', '教学 · 交换三颗同色宝石完成第一次消除，留意右上角的步数。'],
    ['露台花园', 28, 24230, 3, '', '', '教学 · 四连生成火箭，2×2 生成螺旋桨；特殊棋子会补 1 枚时砂。'],
    ['喷泉广场', 27, 22920, 3, '', '2,2|2,5|5,2', '教学 · 蓝白晶体镶在棋盘上，消除晶体所在位置的宝石即可收集。'],
    ['石阶回廊', 27, 24010, 3, '3,3,1,0|4,4,1,0', '', '教学 · 时间锁不能交换，消除它上下左右的宝石可以震裂它。'],
    ['蔷薇花墙', 26, 21310, 3, '3,3,1,0|4,4,1,0', '2,2|2,5|5,2|5,5', '收集晶体，同时震碎两把时间锁。'],
    ['白鸽钟亭', 26, 21590, 3, '2,4,2,0|5,3,2,0', '2,2|2,5|5,5', '两把锁需要各命中两次；火箭或 TNT 能一次震碎它们。'],
    ['暖风回廊', 26, 22470, 3, '1,5,2,4|4,3,2,0', '2,2|5,5', '红环是倒计时锁：每走一有效步 -1，归零会化成带裂缝的宝石。'],
    ['柑橘庭院', 25, 20450, 3, '2,3,2,0|5,4,2,0|1,5,2,4', '2,2|2,5|5,2|5,5', '消除带裂缝的宝石会冻结时间 3 秒——冻结期间交换不耗步数。'],
    ['晨光门扉', 25, 22170, 3, '1,5,2,4|4,3,2,0|5,5,1,0', '2,2|2,5|5,2', '序章结业 · 把分数、时间锁和晶体全部处理干净。'],
    // ---------- 第 2 章 · 暮色钟楼（10-18） ----------
    ['暮色钟楼', 24, 20970, 3, '1,5,2,4|4,3,2,0|6,6,1,0', '2,2|2,5|5,2|5,5', '暮色降临，时钟开始加速。'],
    ['薄暮回廊', 24, 21880, 3, '2,2,1,0|2,5,1,0|5,3,2,0', '3,3|4,4|3,4', '三颗晶体挤在棋盘中央，一次爆破就能全部带走。'],
    ['钟摆高台', 24, 22210, 3, '1,3,2,4|3,6,2,0|6,2,2,0', '2,5|5,5|4,2', '倒计时锁只剩 4 步，优先处理红环。'],
    ['星屑阶梯', 24, 21220, 3, '2,3,2,0|5,4,2,0|1,5,2,4|6,1,1,0', '2,6|5,1|4,4|6,6', '四把锁 + 四颗晶体，规划好每一步的落点。'],
    ['碎光栈桥', 23, 21650, 3, '2,2,2,0|5,5,2,0|2,5,2,4|5,2,1,0', '1,4|3,3|4,4|6,4', '棋盘两侧都有锁，别让中间的晶体挡住连消路线。'],
    ['晚霞风车', 23, 21890, 3, '1,1,1,0|6,6,1,0|3,4,2,4|4,3,2,0', '2,3|5,3|2,5|5,5', 'TNT 的 5×5 爆破可以同时照顾两把锁和中央晶体。'],
    ['齿轮阁楼', 23, 19440, 4, '2,3,2,0|5,4,2,0|2,5,2,4|5,2,2,0', '1,4|3,3|4,4|6,4', '初始时砂 +1：多一次倒带，也多一条时间线。'],
    ['铜钟回响', 22, 18870, 4, '1,4,2,4|3,2,2,0|4,5,2,0|6,3,1,0|2,6,1,0', '2,3|5,4|4,1|3,6', '五把锁的耐久各不相同，把范围伤害留给 2 耐久的锁。'],
    ['午夜齿轮', 22, 19530, 4, '1,5,2,4|4,3,2,0|2,2,2,0|5,5,2,0|6,1,1,0', '2,4|5,2|3,3|4,4|6,6', '午夜钟声敲响 · 五颗晶体与五把时间锁等你收束。'],
    // ---------- 第 3 章 · 星夜回廊（19-27） ----------
    ['银河渡口', 24, 23010, 4, '2,3,2,0|5,4,2,0|1,5,2,4', '2,2|2,5|5,2|5,5|0,3', '星河照亮棋盘，五颗晶体分布在外圈与四角。'],
    ['月影长廊', 23, 24450, 4, '1,3,2,4|3,6,2,0|6,2,2,0|4,4,1,0', '2,2|2,5|5,2|5,5', '红环锁 + 3 把普通锁，优先破红环避免它变成裂缝打乱节奏。'],
    ['星图密室', 23, 22370, 4, '2,2,2,4|2,5,2,0|5,2,2,0|5,5,2,4', '3,3|3,4|4,3|4,4', '四把锁把四颗晶体围在中央，爆破要从外向内打。'],
    ['流光拱桥', 23, 21120, 4, '1,4,2,4|3,2,2,0|4,5,2,0|6,3,2,0', '0,4|2,3|5,4|7,4|3,6', '拱桥两侧的晶体需要纵向消除，多留竖向火箭。'],
    ['萤火温室', 22, 22400, 4, '2,3,2,0|5,4,2,0|1,5,2,4|6,2,2,0|3,6,1,0', '2,2|2,5|5,2|5,5|0,6', '萤火点点 · 五把锁，其中只有一把红环。'],
    ['霜月露台', 22, 21700, 4, '1,4,2,4|3,2,2,0|4,5,2,0|6,3,2,0|2,6,1,0', '2,3|5,4|4,1|3,6|6,6', '露台风大，先清掉边角的锁，再用中央爆破收尾。'],
    ['极光回廊', 22, 20740, 4, '1,5,2,4|4,3,2,0|2,2,2,4|5,5,2,0|6,1,1,0', '2,4|5,2|3,3|4,4|6,6', '两道红环锁同时倒计时，别让它们都拖到归零。'],
    ['星轨齿轮', 21, 21200, 4, '2,2,2,0|2,5,2,4|5,2,2,4|5,5,2,0|1,4,1,0|6,4,1,0', '3,3|3,4|4,3|4,4|0,2', '六把锁环绕中央四颗晶体，组合技是破局关键。'],
    ['观星高塔', 21, 17960, 4, '1,4,2,4|3,2,2,0|4,5,2,0|6,3,2,0|2,6,2,0|5,1,1,0', '2,3|5,4|4,1|3,6|6,6', '第三章终章 · 三把锁与五颗晶体，21 步内完成。'],
    // ---------- 第 4 章 · 极光钟塔（28-36） ----------
    ['极光钟塔', 23, 24850, 4, '1,5,2,4|4,3,2,0|2,2,2,0|5,5,2,0', '2,4|5,2|3,3|4,4|6,6|0,1', '极光钟塔开启 · 六颗晶体，四把时间锁。'],
    ['冰晶大厅', 22, 23880, 4, '2,2,2,4|2,5,2,0|5,2,2,0|5,5,2,4|0,4,1,0', '3,3|3,4|4,3|4,4|7,4', '冰晶大厅 · 两把红环锁夹着四颗中央晶体。'],
    ['霜风回廊', 22, 23290, 4, '1,4,2,4|3,2,2,0|4,5,2,0|6,3,2,0|2,6,2,0|5,1,1,0', '2,3|5,4|4,1|3,6|6,6|0,6', '霜风呼啸 · 六把锁、六颗晶体，步数要花在刀刃上。'],
    ['雪绒花园', 22, 22710, 4, '1,3,2,4|2,6,2,0|4,4,2,0|6,2,2,0|5,5,1,0', '2,2|2,5|5,2|6,6|0,4|7,3', '花园里的晶体对四角分布，多制造螺旋桨自动追踪。'],
    ['冰川涌泉', 21, 18380, 4, '2,3,2,0|5,4,2,0|1,5,2,4|6,2,2,0|3,6,2,0|4,1,1,0', '2,2|2,5|5,2|5,5|0,6|7,1', '21 步 · 六把锁与六颗晶体，留意中心的两把 2 耐久锁。'],
    ['寒星阁楼', 21, 19400, 4, '1,4,2,4|3,2,2,0|4,5,2,0|6,3,2,4|2,6,2,0|5,1,2,0', '2,3|5,4|4,1|3,6|6,6|0,0', '两把红环锁分别在首行与第 6 行，别让它们同时归零。'],
    ['光棱高台', 21, 22830, 4, '2,2,2,0|2,5,2,4|5,2,2,4|5,5,2,0|1,4,2,0|6,4,2,0', '3,3|3,4|4,3|4,4|0,2|7,5', '光棱折射 · 中央晶体被六把锁围住，范围爆破价值极高。'],
    ['永夜长廊', 20, 18920, 4, '1,3,2,4|2,6,2,0|4,4,2,0|6,2,2,0|5,5,2,0|3,1,1,0', '2,2|2,5|5,2|6,6|0,4|7,3|6,7', '永夜之中只有 20 步 · 七颗晶体等待点亮。'],
    ['极光之心', 20, 10900, 5, '1,5,2,4|4,3,2,0|2,2,2,4|5,5,2,0|6,1,2,0|3,6,1,0', '2,4|5,2|3,3|4,4|6,6|0,1|7,7', '第四章终章 · 初始时砂 5，用倒带改写极光之心的结局。'],
    // ---------- 第 5 章 · 时砂王庭（37-45） ----------
    ['时砂王庭', 22, 14990, 4, '1,4,2,4|3,2,2,0|4,5,2,0|6,3,2,0|2,6,2,4|5,1,2,0', '2,3|5,4|4,1|3,6|6,6|0,0|7,7', '踏入时砂王庭 · 七颗晶体与六把时间锁。'],
    ['沙漏之门', 22, 23400, 4, '2,2,2,4|2,5,2,0|5,2,2,0|5,5,2,4|0,4,2,0|7,4,2,0', '3,3|3,4|4,3|4,4|0,2|7,5|1,7', '沙漏倒置 · 中央四颗晶体，两侧各有一把红环锁。'],
    ['倒带圣殿', 21, 19630, 5, '1,5,2,4|4,3,2,0|2,2,2,4|5,5,2,0|6,1,2,0|3,6,2,0', '2,4|5,2|3,3|4,4|6,6|0,1|7,7|1,3', '倒带圣殿 · 八颗晶体，试着用一次倒带换来更顺的局面。'],
    ['时序回廊', 21, 18010, 5, '2,3,2,0|5,4,2,0|1,5,2,4|6,2,2,4|3,6,2,0|4,1,2,0|0,3,1,0', '2,2|2,5|5,2|5,5|0,6|7,1|6,7', '七把锁 · 其中两把红环，注意倒计时。'],
    ['命运钟楼', 21, 12950, 4, '1,4,2,4|3,2,2,0|4,5,2,0|6,3,2,4|2,6,2,0|5,1,2,0|0,7,1,0', '2,3|5,4|4,1|3,6|6,6|0,0|7,7', '命运钟楼的指针开始逆行 · 七把锁与七颗晶体。'],
    ['碎时星海', 20, 20650, 5, '2,2,2,4|2,5,2,0|5,2,2,0|5,5,2,4|1,4,2,0|6,4,2,4|0,0,1,0', '3,3|3,4|4,3|4,4|0,2|7,5|1,7|6,0', '20 步 · 八颗晶体与七把锁，组合技决定成败。'],
    ['王座前厅', 20, 16920, 5, '1,5,2,4|4,3,2,0|2,2,2,4|5,5,2,0|6,1,2,4|3,6,2,0|0,3,2,0', '2,4|5,2|3,3|4,4|6,6|0,1|7,7|1,3', '王座前厅 · 三把红环锁同时滴答作响。'],
    ['永恒齿轮', 20, 10210, 5, '2,3,2,0|5,4,2,0|1,5,2,4|6,2,2,4|3,6,2,0|4,1,2,0|0,3,2,4|7,3,1,0', '2,2|2,5|5,2|5,5|0,6|7,1|6,7|1,0', '八把锁 · 八颗晶体 · 20 步，齿轮咬合的每一步都要精确。'],
    ['时间尽头', 19, 17660, 5, '1,4,2,4|3,2,2,0|4,5,2,0|6,3,2,4|2,6,2,0|5,1,2,0|0,0,2,0|7,7,2,0', '2,3|5,4|4,1|3,6|6,6|0,3|7,4|1,7', '最终关 · 19 步内完成八把时间锁与八颗晶体的收集。'],
  ];

  function parseLocks(s) {
    return (s || '').split('|').filter(Boolean).map(part => {
      const [r, c, hp, timer] = part.split(',').map(Number);
      return { r, c, hp, timer: timer || 0 };
    });
  }
  function parseCrystals(s) {
    return (s || '').split('|').filter(Boolean).map(part => { const [r, c] = part.split(',').map(Number); return { r, c }; });
  }

  function buildLevels() {
    return RAW.map((row, i) => {
      const id = i + 1;
      const chapter = Math.ceil(id / 9);
      const ch = chapters[chapter - 1];
      const [name, oldMoves, oldTarget, sand, lockStr, crystalStr, desc] = row;
      const pos=(id-1)%9+1;
      const moves=[18,19,20,20,21,21,22,23,22][pos-1]+[0,1,1,1,2][chapter-1]-(pos===9?2:0)+(id===1?2:0)+(id===37?3:0);
      const need={};
      if(id<=2){
        if(id===1)need[0]=4;else {need[1]=6;need[3]=6}
      } else if(pos%3!==0) need[(id+2)%6]=10+chapter*2+(pos===8?3:0);
      const target=pos%3===0 ? Math.round((3500+chapter*950+pos*480)/100)*100 : 0;
      // A time goal counts the recorded cells struck AGAIN, not ordinary matches.
      const echoGoal = id<=6 ? [8,15,6,6,20,0][id-1] :
        pos===9 ? 9+chapter*4 : [1,3,5,7,8].includes(pos) ? chapter*2+(pos===8?6:3) : 0;
      const locks = parseLocks(lockStr);
      const crystals = parseCrystals(crystalStr);
      const star3 = Math.max(3, Math.round(moves * 0.22));
      const star2 = Math.max(1, Math.round(moves * 0.07));
      const reward = Math.round((60 + chapter * 15 + (id - (chapter - 1) * 9) * 2) / 5) * 5;
      return {
        id, chapter, pos: id - (chapter - 1) * 9, chapterTitle: ch.title, chapterShort: ch.short, chapterName: ch.name,
        name, desc, moves, target, need, echoGoal, sand:id===1?1:sand, locks, crystals, crystalCount: crystals.length, lockCount: locks.length,
        timedLocks: locks.filter(l => l.timer > 0).length, star3, star2, reward, tools: { shuffle: 1, col: 1, row: 1 },
      };
    });
  }
  const levels = buildLevels();

  const levelsById = new Map(levels.map(l => [l.id, l]));
  const levelCount = levels.length;
  const getLevel = id => levelsById.get(+id) || null;
  const getChapter = id => chapters.find(c => c.id === +id) || null;
  function starsFor(level, movesLeft) { if (movesLeft >= level.star3) return 3; if (movesLeft >= level.star2) return 2; return 1; }
  const starBonus = 15;
  const replayReward = stars => 15 + stars * 5;

  return { levels, chapters, core, levelCount, getLevel, getChapter, starsFor, starBonus, replayReward };
});

