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
      if (!a || a.hole || a.lockHP > 0) continue;
      for (const [dr, dc] of [[0, 1], [1, 0]]) {
        const rr = r + dr, cc = c + dc; if (rr > 7 || cc > 7) continue;
        const j = idxAt(rr, cc), b = cells[j]; if (!b || b.hole || b.lockHP > 0) continue;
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
      for(const i of level.holes||[])cells[i]={type:null,hole:true,lockHP:0};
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
      if(i===self || !c || c.hole || c.special) return;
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
      const i = queue.shift(); const c = cells[i]; if (!c||c.hole) continue;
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
        const c = state.cells[i]; if (!c || c.hole || c.lockHP > 0 || c.special || c.type !== col) continue;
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
    // Each track runs upstream to downstream. The two portal tracks cross at mid-board.
    const transit=[];
    for(let x=0;x<8;x++){
      const linked=state.level?.ports?.length && (x===2||x===5);
      let run=[];
      const fall=()=>{
        const items=run.filter(j=>cells[j]).map(j=>[j,cells[j]]);
        for(let k=run.length-1;k>=0;k--){
          const dst=run[k],entry=items.pop();
          cells[dst]=entry?entry[1]:makeCell(undefined,{},rand);
          if(entry&&entry[0]%8!==dst%8)transit.push([entry[0],dst])
        }
        run=[];
      };
      for(let r=0;r<8;r++){
        const j=r*8+(linked&&r>=4?7-x:x);
        if(cells[j]?.hole||cells[j]?.lockHP)fall();else run.push(j)
      }
      fall();
    }
    spawns.forEach((sp,k)=>sp.landed=cells.indexOf(newborn[k]));
    const beforeSand=state.sand||0;
    const earned=spawns.reduce((n,sp)=>n+(sp.special==='light'?2:1),label?1:0);
    state.sand=Math.min(6,beforeSand+earned);
    const sandGain=state.sand-beforeSand;
    return { gain, transit, removable, crystalsHit, broken, brokenAt, spawns, sandGain, collapse: !!(info && info.collapse.size) };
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
  const RAW = [
    // ---------- 序章 · 晨光庭院（1-9） ----------
    ['晨露初醒', 28, 23760, 3, '', '', '教学 · 交换三颗同色宝石完成第一次消除，留意右上角的步数。'],
    ['露台花园', 28, 24230, 3, '', '', '教学 · 四连生成火箭，2×2 生成螺旋桨；特殊棋子会补 1 枚时砂。'],
    ['喷泉广场', 27, 22920, 3, '', '2,2|2,5|5,2', '教学 · 蓝白晶体镶在棋盘上，消除晶体所在位置的宝石即可收集。'],
    ['石阶回廊', 27, 24010, 3, '3,3,1,0|4,4,1,0', '', '教学 · 时间锁不能交换，消除它上下左右的宝石可以震裂它。'],
    ['蔷薇花墙', 26, 21310, 3, '3,3,1,0|4,4,1,0', '2,2|2,5|5,2|5,5', '收集晶体，同时震碎两把时间锁。'],
    ['白鸽钟亭', 26, 21590, 3, '2,4,2,0|5,3,2,0', '2,2|2,5|5,5', '两把锁需要各命中两次；火箭或 TNT 能一次震碎它们。'],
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

  const titles=['晨光庭院','暮色钟楼','星夜回廊','极光钟塔','时砂王庭','沉睡花园','镜像之城','永夜车站','破碎时空','时间尽头'];
  const themes=['初遇 火花 追光 换色 共鸣 凝霜 石径 桔树 露台 晨钟','裂隙 橱窗 晚风 落日 灯影 余晖 夜幕 廊道 剪影 报时','双生 星海 银桥 北辰 星河 织梦 起航 星尘 返航 同步','定锚 白夜 试航 浮冰 冰湖 雾凇 航标 雪岭 寒潮 永昼','沙海 古堡 密室 石门 书房 纹章 迷宫 王冠 灯塔 王座','逆流 藤蔓 温室 蜂巢 鸢尾 花架 水池 玫瑰 紫藤 花期','双城 倒影 分岔 水镜 浮岛 斜塔 交界 双桥 反射 重逢','传送 月台 车票 隧道 远行 道岔 车窗 星空 末班 终点','封印 碎片 缺口 断崖 回旋 失落 深渊 幻影 彼岸 修复','起源 轨迹 交错 循环 前夜 余音 回首 重叠 归途 新纪元'];
  const chapters=titles.map((name,i)=>({id:i+1,name,from:i*10+1,to:i*10+10,title:'第 '+(i+1)+' 章 · '+name}));
  const shapes={
    整盘:[],镂空:[18,21,42,45],上下:[24,25,26,27,28,29,30,31],
    双区:[3,11,19,27,35,43,51,59],沙漏:[16,23,24,25,30,31,32,33,38,39,40,47],
    回旋:[9,10,11,12,13,21,29,37,45,44,43,42,34,26],断桥:[24,25,26,27,36,37,38,39],
    车站:[24,27,28,31,32,35,36,39]
  };
  function buildLevels(){
    return Array.from({length:100},(_,i)=>{
      const id=i+1,c=Math.floor(i/10)+1,p=i%10+1,ch=chapters[c-1];
      let seed=id*7831+137;
      const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
      const lesson=id<=6||[11,21,31,51,61,71,81].includes(id);
      const tier=lesson?0:[1,2,2,3,1,2,2,4,1,5][p-1];
      const diff=['教学','轻松','普通','困难','超难','章末'][tier];
      const shape=id<8?'整盘':c===7?['双区','上下','断桥','双区','镂空'][i%5]:c===8?'车站':
        (c>=9?['沙漏','双区','镂空','回旋','整盘','上下','断桥','车站','镂空','沙漏']:['整盘','整盘','镂空','整盘','整盘','沙漏','整盘','镂空','整盘','沙漏'])[p-1];
      const holes=shapes[shape],portal=c===8||shape==='车站'||id===100;
      const ports=portal?[26,37,29,34]:[];
      const candidates=Array.from({length:64},(_,j)=>j).filter(j=>!holes.includes(j)&&!ports.includes(j));
      function pick(){return candidates.splice(Math.floor(rand()*candidates.length),1)[0]}
      const marks=[],boosts=[];
      const mark=(kind,j=pick(),hp=1)=>{const ix=candidates.indexOf(j);if(ix>=0)candidates.splice(ix,1);marks.push({kind,i:j,hp})};
      const booster=(j,kind='rocket',dir='h')=>{boosts.push({i:j,kind,dir});candidates.splice(candidates.indexOf(j),1)};
      // Chapter puzzles always have a deterministic opening. A line tool is a second route.
      const twins=c>=3&&([1,4,8,10].includes(p)||c===3&&p===3);
      if(twins||c===2&&[1,2,3,4,6,8,10].includes(p)||c>3&&[3,6,7].includes(p)){
        const rows=Array.from({length:6},(_,j)=>j+1).filter(y=>[y-1,y,y+1].every(r=>candidates.filter(i=>(i>>3)===r).length>=3));
        const y=rows[Math.floor(rand()*rows.length)]??1;
        const center=[3,4,2,5,1,6].find(x=>[y-1,y,y+1].every(r=>candidates.includes(r*8+x)));
        const row=r=>candidates.filter(i=>(i>>3)===r);
        if(center!=null){
          const j=y*8+center;
          booster(j);
          for(const z of [j-8,j+8])candidates.splice(candidates.indexOf(z),1);
          const a=row(y-1),b=row(y+1);
          mark(twins?'past':'rift',a[0]);
          if(twins)mark('now',b.at(-1));
        }else{
          const x=[1,2,5,6].find(x=>[0,1,2].every(r=>candidates.includes(r*8+x)));
          booster(x+8);for(const z of [x,x+16])candidates.splice(candidates.indexOf(z),1);mark(twins?'past':'rift',row(0).at(-1));if(twins)mark('now',row(2)[0]);
        }
      }
      if(![64,94].includes(id)&&c>=6&&(p%2===0||c===6&&p===1)&&!(c>=9&&[4,8].includes(p))){
        const j=pick();mark('pump',j,2);
        const line=candidates.find(v=>v%8===j%8);
        if(line!=null)booster(line,'rocket','v');
      }
      if(c>=9&&[1,2,4,6,8,10].includes(p)){
        const row=marks.find(m=>m.kind==='past')?.i;
        const j=candidates.find(v=>row!=null&&(v>>3)===(row>>3))??pick();
        mark('seal',j,2);
        const src=candidates.find(v=>v%8===j%8);
        if(src!=null)booster(src,'rocket','v')
      }
      if(id===94)booster(candidates.find(i=>i%8===marks.find(m=>m.kind==='seal').i%8)??candidates[0],'rocket','v');
      if(id>=31&&p===7&&!boosts.length)booster(candidates[0],'tnt');
      const point=j=>({r:j>>3,c:j%8});
      // 时之苔：藤蔓缠住的格子，在其上完成消除即割除。首见于「沉睡花园」章节。
      const vines=[];
      if([[6,2],[6,9],[9,9],[10,3]].some(([cc,pp])=>cc===c&&pp===p)){
        for(let k=0;k<(holes.length?3:5);k++)vines.push(point(pick()));
      }
      const locks=[],crystals=[],need={};
      let target=0;
      if(id<=6){
        const old=RAW[i];
        locks.push(...parseLocks(old[4]));crystals.push(...parseCrystals(old[5]));
        const first=[{}, {0:6,2:6},{1:11,3:10,4:15},{},{0:12,5:6},{1:12},{}];
        Object.assign(need,first[id]);target=id===3?4300:id===6?4800:0;
      }else{
        const n=Math.max(0,Math.min(7,Math.floor((c+tier)/2)-(holes.length>=8?2:0)-(marks.length>1?1:0)));
        for(let k=0;k<n;k++)locks.push({...point(pick()),hp:k%3===0&&c>1?2:1,timer:k%3===1&&id>=9?5+k:0});
        for(let k=0;k<Math.min(8,1+Math.floor(c/3)+Math.floor(tier*.7));k++)crystals.push(point(pick()));
        if([3,6,10].includes(p))target=3200+c*530+650*tier+(p===10?3800:0);
        else need[(p+c)%6]=7+c+Math.round(tier*1.5);
      }
      const echoGoal=id<=6?[8,15,6,6,20,0][i]:[2,5,9].includes(p)?0:Math.min(20,3+Math.floor(c*.7)+tier*2);
      // Vary the opening independently of the random drop stream.
      let route='classic';
      const first=marks.find(m=>m.kind==='past'||m.kind==='rift'), second=marks.find(m=>m.kind==='now');
      const paradox=twins&&[34,48,64,71,84,98].includes(id);
      const anchorGoal=[32,42,55,65,75,95].includes(id);
      if(first&&id>12&&id!==21){
        const r=boosts[0], y=r.i>>3;
        if(!second&&[13,16,33,37,43,56,67,77,87,97].includes(id)){
          route='craft';boosts.shift()
        }else if(!second){
          route='column';r.dir='v';
          const k=candidates.find(i=>Math.abs(i%8-r.i%8)===1&&candidates.includes(r.i+(i%8-r.i%8)))??candidates.find(i=>i%8===r.i%8);
          if(k!=null)first.i=k;else r.dir='h'
        }else if(paradox||p===8||[80,100].includes(id)){
          route='split';
          const k=candidates.find(i=>i%8===second.i%8&&(i>>3)!==y-1);
          if(k!=null){booster(k,'rocket','v');const dest=candidates.find(i=>i%8===k%8&&(i>>3)!==y+1&&(i>>3)!==y-1);if(dest!=null)second.i=dest}
          else [first.i,second.i]=[second.i,first.i]
        }else if(p===10||p===1){
          route='reverse';[first.i,second.i]=[second.i,first.i]
        }else{
          route='cross';r.dir='v';
          first.i=r.i-8;second.i=r.i+8;
          // Arrange the clocks on two separate columns for a sideways swap.
          const left=candidates.find(i=>i%8===r.i%8-1),right=candidates.find(i=>i%8===r.i%8+1);
          if(left!=null&&right!=null&&[r.i-1,r.i+1].every(j=>candidates.includes(j))){
            first.i=left;second.i=right
          }else{r.dir='h';[first.i,second.i]=[second.i,first.i];route='reverse'}
        }
      }
      if(id===7){booster(candidates.find(j=>candidates.includes(j+2)&&j%8===2&&j>15),'rocket','v');booster(boosts[0].i+2,'rocket','h')}
      if(id===62)for(const cell of crystals)if(cell.c===7){cell.c--;cell.r+=cell.r===0?1:-1}
      const moves=id<=6?[11,12,14,13,14,16][i]:[23,23,20,17,15,17][tier]+Math.floor(c*.52)+(marks.length?2:0)+(holes.length>=7?2:0)+(c>=9?3:0)-(c<=5&&[4,10].includes(p)?5:0)-(p===8?(c>=8?6:2):0)-(p===10&&c>=8?5:0)+([64,94].includes(id)?3:0)+(vines.length?3:0)+(id===8?2:0)-([48,64,78,98].includes(id)?3:0)+(anchorGoal?2:0)+(route==='craft'?2:0)+(paradox?2:0)+([80,90,100].includes(id)?3:0);
      const sand=id===1?1:anchorGoal?4:tier>=3||marks.length?3:2;
      const star3=Math.max(2,Math.round(moves*.24));
      const task=twins?'同步双钟且不用工具':echoGoal?'单次回响至少 '+Math.min(8,echoGoal)+' 格':'不用辅助工具';
      return {route,paradox,anchorGoal,id,chapter:c,pos:p,name:themes[c-1].split(' ')[p-1],chapterName:ch.name,chapterTitle:ch.title,shape,holes,ports,marks,boosts,
        locks,crystals,vines,vineCount:vines.length,need,sand,echoGoal,moves,task,star3,star2:star3,tier,diff,target,
        difficulty:Math.round(100*(.25*Math.min(1,(30-moves+2*c)/24)+.20*Math.min(1,(locks.length+marks.length*2)/10)+.15*Math.min(1,(crystals.length+(target/2000||Object.values(need)[0]/5||0))/12)+.15*holes.length/14+.15*Math.min(1,(marks.length*4+echoGoal)/20)+.1*Math.min(1,(6+tier+c/2)/16))),
        crystalCount:crystals.length,lockCount:locks.length,timedLocks:locks.filter(l=>l.timer).length,
        reward:60+c*7+tier*5,tools:{shuffle:1,col:1,row:1}};
    });
  }
  const levels=buildLevels();
  const levelCount=levels.length;
  const getLevel=id=>levels[id-1]||null,getChapter=id=>chapters[id-1]||null;
  function starsFor(level,movesLeft,g){
    const special=level.task==='同步双钟且不用工具'?g?.synced&&!g?.toolsUsed:level.echoGoal?g?.bestEcho>=Math.min(8,level.echoGoal):!g?.toolsUsed;
    return 1+Number(movesLeft>=level.star3)+Number(!!special)
  }
  const starBonus=15;
  const replayReward = stars => 15 + stars * 5;

  return { levels, chapters, core, levelCount, getLevel, getChapter, starsFor, starBonus, replayReward };
});

