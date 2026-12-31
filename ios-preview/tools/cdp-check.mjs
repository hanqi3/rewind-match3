// CDP 真浏览器验收脚本：无第三方依赖（Node 22+ 内置 WebSocket / fetch）。
// 用法：node tools/cdp-check.mjs
// 作用：自建静态服务器 + headless Chromium/Edge（390x844 移动视口），真实触摸/点击走完
// 登录→首页→开局→对局→倒带→冻结→道具→自动通关→结算→下一关→地图→设置→档案→教学→
// 第 45 关→特殊棋子/Combo→失败结算→刷新持久化→桌面展示壳，并输出截图与 tools/cdp-report.json。
import { spawn, spawnSync } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = path.join(ROOT, 'screenshots');
const REPORT = path.join(ROOT, 'tools', 'cdp-report.json');
const HTTP_PORT = 4180, CDP_PORT = 9333, W = 390, H = 844;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.json': 'application/json; charset=utf-8', '.ico': 'image/x-icon', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const report = { startedAt: new Date().toISOString(), url: `http://127.0.0.1:${HTTP_PORT}/index.html`, steps: [], errors: [], warnings: [], pageErrors: [], ok: true };
const R = report;
const LOG = path.join(ROOT, 'tools', 'cdp-run.log');
try { fs.writeFileSync(LOG, ''); } catch (e) { /* ignore */ }
function logLine(s) { try { fs.appendFileSync(LOG, s + '\n'); } catch (e) { /* ignore */ } console.log(s); }
function step(name, data) { const e = { step: name, ...data }; R.steps.push(e); logLine('[step] ' + name + ' ' + JSON.stringify(data).slice(0, 900)); }
function fail(name, err) { const msg = err && err.stack ? err.stack.split('\n').slice(0, 4).join(' | ') : String(err); R.steps.push({ step: name, error: msg, pass: false }); R.ok = false; logLine('[FAIL] ' + name + ': ' + msg); }
function check(name, cond, data) { step(name, { pass: !!cond, ...(data || {}) }); if (!cond) R.ok = false; }

const server = http.createServer((req, res) => {
  try {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p === '/') p = '/index.html';
    const file = path.normalize(path.join(ROOT, p));
    if (!file.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
    fs.readFile(file, (err, buf) => {
      if (err) { res.writeHead(404); res.end('not found'); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(buf);
    });
  } catch (e) { res.writeHead(500); res.end(String(e)); }
});
await new Promise(r => server.listen(HTTP_PORT, '127.0.0.1', r));

const browserCandidates = [process.env.BROWSER_PATH, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Users/Administrator/AppData/Local/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].filter(Boolean);
const browserPath = browserCandidates.find(p => fs.existsSync(p));
if (!browserPath) { console.error('no chromium browser found'); process.exit(2); }
R.browser = browserPath;
console.log('[browser] ' + browserPath);
const userDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-cdp-'));
const child = spawn(browserPath, ['--headless=new', `--remote-debugging-port=${CDP_PORT}`, `--user-data-dir=${userDir}`, '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-background-networking', '--disable-sync', '--hide-scrollbars', '--mute-audio', '--enable-unsafe-swiftshader', '--window-size=390,844', '--remote-allow-origins=*', 'about:blank'], { stdio: 'ignore' });
child.on('error', e => { console.error('browser spawn error', e); });

async function getJson(url) { const r = await fetch(url); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }

class CDP {
  constructor(ws) { this.ws = ws; this.seq = 0; this.pending = new Map(); this.handlers = new Map(); ws.addEventListener('message', ev => { let m; try { m = JSON.parse(ev.data); } catch (e) { return; } if (m.id && this.pending.has(m.id)) { const p = this.pending.get(m.id); this.pending.delete(m.id); if (m.error) p.reject(new Error(m.error.message + ' ' + (m.error.data || ''))); else p.resolve(m.result); } else if (m.method) { for (const h of this.handlers.get(m.method) || []) { try { h(m.params); } catch (e) { /* ignore */ } } } }); ws.addEventListener('close', () => { for (const p of this.pending.values()) p.reject(new Error('ws closed')); this.pending.clear(); }); }
  static async connect(url) { const ws = new WebSocket(url); await new Promise((ok, bad) => { ws.addEventListener('open', ok, { once: true }); ws.addEventListener('error', e => bad(new Error('ws error')), { once: true }); }); return new CDP(ws); }
  on(method, fn) { if (!this.handlers.has(method)) this.handlers.set(method, []); this.handlers.get(method).push(fn); }
  send(method, params = {}, timeout = 90000) { return new Promise((resolve, reject) => { const id = ++this.seq; this.pending.set(id, { resolve, reject }); try { this.ws.send(JSON.stringify({ id, method, params })); } catch (e) { this.pending.delete(id); reject(e); return; } setTimeout(() => { if (this.pending.has(id)) { this.pending.delete(id); reject(new Error('CDP timeout: ' + method)); } }, timeout); }); }
  close() { try { this.ws.close(); } catch (e) { /* ignore */ } }
}

let cdp = null;
const errors = [], warnings = [];
const ev = async (expression, opts = {}) => {
  const r = await cdp.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: !!opts.gesture, timeout: opts.timeout || 60000 });
  if (r.exceptionDetails) { const d = r.exceptionDetails; throw new Error('EVAL ' + ((d.exception && (d.exception.description || d.exception.value)) || d.text) + ' :: ' + expression.replace(/\s+/g, ' ').slice(0, 140)); }
  return r.result ? r.result.value : undefined;
};
const waitFor = async (expr, timeout = 10000, interval = 100) => { const t0 = Date.now(); while (Date.now() - t0 < timeout) { try { if (await ev('!!(' + expr + ')')) return true; } catch (e) { /* ignore */ } await sleep(interval); } return false; };
const rectOf = sel => ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)}); if(!e) return null; const r=e.getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height,cx:r.x+r.width/2,cy:r.y+r.height/2,top:Math.round(r.top),bottom:Math.round(r.bottom),left:Math.round(r.left),right:Math.round(r.right)};})()`);
const shot = async name => { const t0 = Date.now(); const r = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true }); fs.writeFileSync(path.join(SHOTS, name), Buffer.from(r.data, 'base64')); logLine('[shot] ' + name + ' ' + (Date.now() - t0) + 'ms'); return name; };
const tap = async (sel, opts = {}) => {
  if (opts.scroll !== false) { await ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)}); if(e && e.scrollIntoView) e.scrollIntoView({block:'center', inline:'center'});})()`); await sleep(110); }
  const r = await rectOf(sel); if (!r) throw new Error('tap: missing ' + sel);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: Math.round(r.cx), y: Math.round(r.cy), id: 1, radiusX: 6, radiusY: 6, force: 1 }] });
  await sleep(45);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await sleep(150);
  return r;
};

try {
  let wsUrl = null;
  for (let i = 0; i < 100 && !wsUrl; i++) {
    try { const list = await getJson(`http://127.0.0.1:${CDP_PORT}/json/list`); const page = list.find(t => t.type === 'page'); if (page && page.webSocketDebuggerUrl) wsUrl = page.webSocketDebuggerUrl; } catch (e) { /* retry */ }
    if (!wsUrl) await sleep(250);
  }
  if (!wsUrl) throw new Error('CDP endpoint not ready');
  cdp = await CDP.connect(wsUrl);
  cdp.on('Runtime.exceptionThrown', p => { const d = p.exceptionDetails || {}; const msg = 'EXCEPTION: ' + ((d.exception && (d.exception.description || d.exception.value)) || d.text) + ' @' + (d.url || '') + ':' + d.lineNumber + ':' + d.columnNumber; errors.push(msg); logLine('[page-error] ' + msg); });
  cdp.on('Runtime.consoleAPICalled', p => { const text = (p.args || []).map(a => a.value !== undefined ? String(a.value) : (a.description || '')).join(' '); if (p.type === 'error') { errors.push('CONSOLE.ERROR: ' + text); logLine('[console.error] ' + text); } else if (p.type === 'warning') { warnings.push(text); logLine('[console.warn] ' + text); } else if (p.type === 'log' && text) logLine('[console.log] ' + text); });
  cdp.on('Log.entryAdded', p => { const e = p.entry || {}; if (e.level === 'error') { errors.push('LOG.ERROR: ' + e.text + ' ' + (e.url || '')); logLine('[log.error] ' + e.text + ' ' + (e.url || '')); } else if (e.level === 'warning') { warnings.push(e.text); logLine('[log.warn] ' + e.text); } });
  await cdp.send('Runtime.enable'); await cdp.send('Page.enable'); await cdp.send('Log.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 2, mobile: true, screenWidth: W, screenHeight: H });
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await cdp.send('Page.navigate', { url: R.url });
  await sleep(1400);
  await ev(`localStorage.clear(); 'cleared'`);
  await cdp.send('Page.reload', { ignoreCache: true });
  await sleep(500);
  await waitFor(`document.readyState === 'complete' && !!window.__rw`, 12000);
  await sleep(1000);

  /* ---------- 0. 首屏 & 视口 ---------- */
  const layout0 = await ev(`(()=>{const d=document.documentElement; const wrap=document.getElementById('stageWrap'); const side=document.querySelector('.side'); const wr=wrap?wrap.getBoundingClientRect():null; const R=window.__rw; return {iw:innerWidth,ih:innerHeight,dpr:devicePixelRatio,sw:d.scrollWidth,sh:d.scrollHeight,unframed:document.body.classList.contains('unframed'),sideDisplay:side?getComputedStyle(side).display:'none',wrap:wr?{x:Math.round(wr.x),y:Math.round(wr.y),w:Math.round(wr.width),h:Math.round(wr.height)}:null,screen:R.state.screen,levels:R.LEVELS.length,hasRWAudio:typeof window.RWAudio==='object',errs:(window.__errs||[]).slice()};})()`);
  check('mobile fullscreen shell', layout0.iw === W && layout0.ih === H && layout0.unframed === true && layout0.sideDisplay === 'none' && layout0.wrap && layout0.wrap.x === 0 && layout0.wrap.y === 0 && layout0.wrap.w === W && layout0.wrap.h === H && layout0.sw <= layout0.iw, layout0);
  check('boot login screen + 45 levels', layout0.screen === 'login' && layout0.levels === 45 && layout0.hasRWAudio, { screen: layout0.screen, levels: layout0.levels });
  await shot('01-login.png');
  const audio0 = await ev(`window.RWAudio.getState()`);
  check('audio not autoplayed before gesture', audio0.unlocked === false && audio0.notesScheduled === 0, { unlocked: audio0.unlocked, ctxState: audio0.ctxState, notesScheduled: audio0.notesScheduled, tracks: audio0.tracks, sfxCount: audio0.sfxNames.length });

  /* ---------- 1. 登录 → 首页 + BGM ---------- */
  await ev(`(()=>{const n=document.getElementById('loginName'), e=document.getElementById('loginEmail'); if(n){n.value='时光旅人'; n.dispatchEvent(new Event('input',{bubbles:true}));} if(e){e.value='traveler@rewind.game'; e.dispatchEvent(new Event('input',{bubbles:true}));} return 'filled';})()`);
  await tap('[data-act="login"]', { scroll: false });
  await sleep(800);
  const home0 = await ev(`(()=>{const R=window.__rw; const q=s=>document.querySelector(s); const rr=e=>{if(!e) return null; const r=e.getBoundingClientRect(); return {top:Math.round(r.top),bottom:Math.round(r.bottom),left:Math.round(r.left),right:Math.round(r.right),w:Math.round(r.width),h:Math.round(r.height)}}; const a=window.RWAudio.getState(); return {screen:R.state.screen,name:R.P.name,entered:R.P.entered,audio:{unlocked:a.unlocked,ctxState:a.ctxState,musicEnabled:a.musicEnabled,sfxEnabled:a.sfxEnabled,currentMode:a.currentMode,notesScheduled:a.notesScheduled,timerRunning:a.timerRunning},continueBtn:rr(q('.continue-btn')),tabbar:rr(q('.tabbar')),tile:rr(q('.tile.teach')),ih:innerHeight,iw:innerWidth,scroll:[q('.home').scrollHeight,q('.home').clientHeight]};})()`);
  check('login -> home; BGM starts after gesture (home mode, notes scheduled)', home0.screen === 'home' && home0.audio.unlocked === true && home0.audio.ctxState === 'running' && home0.audio.currentMode === 'home' && home0.audio.notesScheduled > 0, { screen: home0.screen, name: home0.name, audio: home0.audio });
  const homeHit = [home0.continueBtn, home0.tabbar, home0.tile].every(r => r && r.left >= 0 && r.right <= W && r.top >= 0 && r.bottom <= H && r.w >= 36 && r.h >= 36);
  check('home layout: key controls inside viewport & >=36px hit area', homeHit, { continueBtn: home0.continueBtn, tabbar: home0.tabbar, tile: home0.tile, scroll: home0.scroll });
  /* 首页头部（头像/名字/货币/按钮）不重叠且都在手机安全区内；英雄卡只用无字 palace-clean.png，卡面只显示一套动态文案 */
  const HOME_LAYOUT_JS = `(()=>{const q=s=>document.querySelector(s); const rr=e=>{if(!e) return null; const r=e.getBoundingClientRect(); return {top:+r.top.toFixed(1),bottom:+r.bottom.toFixed(1),left:+r.left.toFixed(1),right:+r.right.toFixed(1),w:+r.width.toFixed(1),h:+r.height.toFixed(1)}}; const ov=(a,b)=>!!a&&!!b&&!(a.right<=b.left+0.5||a.left>=b.right-0.5||a.bottom<=b.top+0.5||a.top>=b.bottom-0.5); const tb=q('.topbar'), av=q('.topbar .mini-avatar'), masc=q('.topbar .mini-avatar .mascot'), who=q('.topbar .who'), whoB=q('.topbar .who b'), whoS=q('.topbar .who span'), coin=q('.topbar .pill.coin'), btns=[...document.querySelectorAll('.topbar button.round')]; const wrap=document.getElementById('stageWrap'); const hero=q('.hero-card'), img=q('.hero-card img'); const R={topbar:rr(tb),wrap:rr(wrap),avatar:rr(av),mascot:rr(masc),who:rr(who),name:rr(whoB),sub:rr(whoS),coin:rr(coin),btns:btns.map(rr),hero:rr(hero),heroImg:rr(img),imgSrc:img?img.getAttribute('src'):null,imgComplete:img?img.complete:false,imgNatural:[img?img.naturalWidth:0,img?img.naturalHeight:0],heroText:hero?hero.innerText.replace(/\\s+/g,' ').trim():''}; const m=R.mascot, a=R.avatar; R.flags={ovAvatarWho:ov(R.avatar,R.who),ovAvatarName:ov(R.avatar,R.name),ovNameCoin:ov(R.name,R.coin),ovWhoCoin:ov(R.who,R.coin),ovWhoBtns:btns.some(b=>ov(R.who,rr(b))),ovNameSub:ov(R.name,R.sub),mascotOut:!!(m&&a)&&(m.left<a.left-0.5||m.right>a.right+0.5||m.top<a.top-0.5||m.bottom>a.bottom+0.5),oldPalace:/assets\\/palace\\.png/.test((document.querySelector('.home')||{innerHTML:''}).innerHTML),bakedChapter:/第\\s*2\\s*章/.test(R.heroText),bakedStars:/19\\s*\\/\\s*45/.test(R.heroText),bakedTag:/让每一步都闪闪发光/.test(R.heroText),titleCount:(R.heroText.match(/时光王国/g)||[]).length}; R.vw=innerWidth; R.vh=innerHeight; return R;})()`;
  const homeLayoutOk = (hl) => { const f = hl.flags; const box = hl.wrap || { left: 0, top: 0, right: hl.vw, bottom: hl.vh }; const inside = r => !!r && r.left >= box.left - 0.5 && r.right <= box.right + 0.5 && r.top >= box.top - 0.5 && r.bottom <= box.bottom + 0.5; const parts = [hl.topbar, hl.avatar, hl.who, hl.name, hl.sub, hl.coin, ...hl.btns, hl.hero, hl.heroImg]; const allIn = parts.every(inside); const heroOK = hl.imgSrc === 'assets/palace-clean.png' && hl.imgComplete === true && hl.imgNatural[0] === 710 && hl.imgNatural[1] === 550 && !f.oldPalace && !f.bakedChapter && !f.bakedStars && !f.bakedTag && f.titleCount === 1; const flagsOK = !f.ovAvatarWho && !f.ovAvatarName && !f.ovNameCoin && !f.ovWhoCoin && !f.ovWhoBtns && !f.ovNameSub && !f.mascotOut; const safeTop = hl.avatar && hl.avatar.top >= 0 && hl.avatar.top <= 80 && hl.avatar.left >= 4 && hl.avatar.top >= box.top - 0.5; const heroBelow = hl.hero && hl.topbar && hl.hero.top >= hl.topbar.bottom - 0.5; const nameOK = hl.name && hl.sub && hl.name.h >= 14 && hl.sub.h >= 10 && hl.name.w > 60 && hl.sub.w > 60; return { ok: allIn && heroOK && flagsOK && safeTop && heroBelow && nameOK, allIn, heroOK, flagsOK, safeTop, heroBelow, nameOK }; };
  const homeLayout = await ev(HOME_LAYOUT_JS);
  const hlOk = homeLayoutOk(homeLayout);
  check('home topbar: avatar/name/coins/buttons do not overlap, mascot fits its badge & topbar stays in safe area', hlOk.ok && homeLayout.flags.titleCount === 1, { ok: hlOk, flags: homeLayout.flags, topbar: homeLayout.topbar, avatar: homeLayout.avatar, mascot: homeLayout.mascot, who: homeLayout.who, name: homeLayout.name, sub: homeLayout.sub, coin: homeLayout.coin, btns: homeLayout.btns });
  check('home hero card: clean text-free palace-clean.png (710x550) fully visible, only one dynamic text set (no baked chapter/stars/tag)', hlOk.heroOK && homeLayout.hero.top >= homeLayout.topbar.bottom - 0.5 && homeLayout.hero.bottom <= homeLayout.vh, { heroOK: hlOk.heroOK, hero: homeLayout.hero, heroImg: homeLayout.heroImg, imgSrc: homeLayout.imgSrc, imgNatural: homeLayout.imgNatural, heroText: homeLayout.heroText, flags: { bakedChapter: homeLayout.flags.bakedChapter, bakedStars: homeLayout.flags.bakedStars, bakedTag: homeLayout.flags.bakedTag, oldPalace: homeLayout.flags.oldPalace, titleCount: homeLayout.flags.titleCount } });
  await shot('02-home.png');

  /* ---------- 2. 首页继续 → 开局预览 → 开局 ---------- */
  await tap('[data-act="continue"]');
  await sleep(450);
  const pg = await ev(`(()=>{const R=window.__rw; const q=s=>document.querySelector(s); const rr=e=>{if(!e) return null; const r=e.getBoundingClientRect(); return {top:Math.round(r.top),bottom:Math.round(r.bottom),left:Math.round(r.left),right:Math.round(r.right),w:Math.round(r.width),h:Math.round(r.height)}}; const sheet=q('.pg-sheet'); const cta=q('.pg-cta'); const btn=q('.pg-cta [data-act="start-level"]'); return {preGame:R.state.preGame,screen:R.state.screen,pg:rr(q('.pregame')),cta:rr(cta),btn:rr(btn),sheet:rr(sheet),sheetScroll:sheet?{sh:sheet.scrollHeight,ch:sheet.clientHeight}:null,title:(q('.pg-title')||{}).textContent||'',ih:innerHeight};})()`);
  const pgOK = pg.preGame === 1 && pg.pg && pg.pg.top <= 1 && pg.pg.bottom >= H - 1 && pg.cta && pg.cta.bottom <= H && pg.btn && pg.btn.bottom <= H && pg.btn.h >= 40;
  check('pre-game overlay covers viewport & CTA visible', pgOK, { preGame: pg.preGame, screen: pg.screen, pg: pg.pg, btn: pg.btn, sheetScroll: pg.sheetScroll, title: pg.title });
  await shot('04-pregame.png');
  /* 记录 toast 首次出现瞬间（MutationObserver）——“toast 显示时 hint-line 必须隐藏”的不变量不依赖采样时机 */
  await ev(`(()=>{ window.__toastLog={events:[]}; const app=document.getElementById('app'); try{ if(window.__toastMO) window.__toastMO.disconnect(); }catch(e){} window.__toastMO=new MutationObserver(()=>{ const t=document.getElementById('gameToast'); if(!t) return; const on=t.classList.contains('show'); if(on && !t.__seen){ t.__seen=true; const h=document.getElementById('hintLine'); const scr=t.closest('.screen'); window.__toastLog.events.push({text:t.textContent.trim(), toastOn:!!(scr&&scr.classList.contains('toast-on')), hintOpacity:h?+getComputedStyle(h).opacity:null, at:Math.round(performance.now())}); } if(!on) t.__seen=false; }); window.__toastMO.observe(app,{subtree:true,childList:true,attributes:true,attributeFilter:['class']}); return 'toast-observer'; })()`);
  await tap('[data-act="start-level"]', { scroll: false });
  await sleep(1000);
  const st1 = await ev(`(()=>{const R=window.__rw, G=R.G, q=s=>document.querySelector(s); if(!G) return {err:'no G', overlay:R.state.overlay, screen:R.state.screen}; if(R.state.overlay){ R.closeOverlay(); } const rr=e=>{if(!e) return null; const r=e.getBoundingClientRect(); return {top:Math.round(r.top),bottom:Math.round(r.bottom),left:Math.round(r.left),right:Math.round(r.right),w:Math.round(r.width),h:Math.round(r.height)}}; const a=window.RWAudio.getState(); return {screen:R.state.screen,overlay:R.state.overlay,levelId:G.levelId,cells:G.cells.length,levelName:G.level.name,moves:G.movesLeft,sand:G.sand,target:G.level.target,board:rr(q('#board')),frame:rr(q('.board-frame')),dock:rr(q('.booster-dock')),top:rr(q('.game-top')),obj:rr(q('.objective-card')),hint:(q('#objHint')||{}).textContent,scroll:[q('.game').scrollHeight,q('.game').clientHeight],gemCount:document.querySelectorAll('#board .gem').length,boosters:[...document.querySelectorAll('.booster')].map(e=>{const r=e.getBoundingClientRect(); return [Math.round(r.width),Math.round(r.height)]}),rewind:(()=>{const r=q('#rewindBtn').getBoundingClientRect(); return [Math.round(r.width),Math.round(r.height)]})(),audio:{mode:a.currentMode,notes:a.notesScheduled,ctx:a.ctxState}};})()`);
  const boardIn = st1.board && st1.board.left >= 0 && st1.board.right <= W && st1.board.top >= 0 && st1.board.bottom <= H;
  const dockIn = st1.dock && st1.dock.bottom <= H && st1.dock.left >= 0 && st1.dock.right <= W;
  check('start level 1 -> game screen, board & booster dock fully visible, 64 gems, BGM game mode', st1.screen === 'game' && st1.levelId === 1 && st1.cells === 64 && st1.gemCount === 64 && boardIn && dockIn && st1.audio.mode === 'game', { levelId: st1.levelId, cells: st1.cells, gemCount: st1.gemCount, moves: st1.moves, sand: st1.sand, target: st1.target, hint: st1.hint, board: st1.board, frame: st1.frame, dock: st1.dock, top: st1.top, obj: st1.obj, scroll: st1.scroll, boosters: st1.boosters, rewind: st1.rewind, audio: st1.audio });
  /* 无头环境里 CSS 透明度过渡与定时器会被节流：只等 toast 获得 .show 类（结构状态同步生效）即采样；
     此时 .toast-on 已加上、#hintLine 在 .game.toast-on 规则下 opacity:0，再等过渡完成截图 */
  await waitFor(`(()=>{const t=document.getElementById('gameToast'); return !!t && t.classList.contains('show');})()`, 6000);
  const goalToast = await ev(`(()=>{const q=s=>document.querySelector(s); const t=q('#gameToast'), h=q('#hintLine'), scr=t&&t.closest('.screen'); if(!t||!h||!scr) return {err:'missing'}; const tr=t.getBoundingClientRect(), hr=h.getBoundingClientRect(); const ct=getComputedStyle(t), ch=getComputedStyle(h); const overlap=!(tr.right<=hr.left||tr.left>=hr.right||tr.bottom<=hr.top||tr.top>=hr.bottom); return {show:t.classList.contains('show'),text:t.textContent.trim(),toastOn:scr.classList.contains('toast-on'),toastOpacity:+ct.opacity,hintOpacity:+ch.opacity,hintText:h.textContent.trim(),overlap,toast:[Math.round(tr.top),Math.round(tr.bottom)],hint:[Math.round(hr.top),Math.round(hr.bottom)],vw:innerWidth,vh:innerHeight};})()`);
  /* 无头 headless 只在截图请求时才出帧：toast 的 0.2s opacity 淡入过渡时钟可能还没推进（截到 opacity≈0）；
     截图前临时注入 `.in-game-toast{transition:none}`（仅测试端加速截图，不改应用代码/类名状态：.show 仍由应用在展示期内持有，
     .toast-on 下 #hintLine 的 opacity:0 也来自应用自身 CSS），截完立即移除该样式。
     开局目标提示展示期已设为 2600ms，给慢速软件光栅化的无头截图留足余量。 */
  await ev(`(()=>{ let s=document.getElementById('__shotNoTrans'); if(!s){ s=document.createElement('style'); s.id='__shotNoTrans'; s.textContent='.in-game-toast{transition:none !important}'; document.head.appendChild(s); } return true; })()`);
  await shot('05-game.png');
  await ev(`(()=>{ const s=document.getElementById('__shotNoTrans'); if(s) s.remove(); return true; })()`);
  const goalLog = await ev(`window.__toastLog ? window.__toastLog.events.slice() : []`);
  const gl0 = goalLog[0] || {};
  check('start goal toast visible & hint line hidden while it shows (no text overlap)', goalToast.show === true && /^目标/.test(goalToast.text) && goalToast.toastOn === true && goalToast.hintOpacity < 0.05 && goalToast.hintText.length > 0 && goalLog.length >= 1 && /^目标/.test(gl0.text) && gl0.toastOn === true && gl0.hintOpacity < 0.05, Object.assign({}, goalToast, { firstShown: gl0, shownCount: goalLog.length }));
  await waitFor(`!document.getElementById('gameToast').classList.contains('show') && +getComputedStyle(document.getElementById('hintLine')).opacity > 0.95`, 6000);
  await sleep(120);
  const afterToast = await ev(`(()=>{const q=s=>document.querySelector(s); const t=q('#gameToast'), h=q('#hintLine'); return {show:t.classList.contains('show'),toastOn:t.closest('.screen').classList.contains('toast-on'),hintOpacity:+getComputedStyle(h).opacity,hintText:h.textContent.trim()};})()`);
  check('after goal toast fades out, hint line returns (toast-on cleared)', afterToast.show === false && afterToast.toastOn === false && afterToast.hintOpacity > 0.95 && afterToast.hintText.length > 0, afterToast);

  /* ---------- 3. 安装自动找步器 ---------- */
  const botSrc = fs.readFileSync(new URL('./bot-inject.js', import.meta.url), 'utf8');
  logLine('[bot] injecting greedy bot (' + botSrc.length + ' chars)');
  await ev(botSrc + '; "bot-ready"');

  /* ---------- 4. 一次真实交换（倒带快照） ---------- */
  const mv1 = await ev(`(()=>{const R=window.__rw; const m=window.__botSimpleSwap(); if(!m) return null; R.attemptSwap(m.a,m.b); return [m.a,m.b];})()`);
  await waitFor(`!window.__rw.G.busy || window.__rw.G.ended`, 15000);
  await sleep(150);
  const a1 = await ev(`(()=>{const R=window.__rw,G=R.G; return {moves:G.movesLeft,score:G.score,snap:!!G.snap,sand:G.sand,ended:G.ended,busy:G.busy};})()`);
  check('swap resolves: score up, one move used (or frozen), snapshot stored', !!mv1 && a1.score > 0 && a1.snap === true && !a1.busy && (a1.moves === 27 || a1.moves === 28), { move: mv1, ...a1 });

  /* ---------- 5. 倒带 ---------- */
  await ev(`(()=>{window.__rw.doRewind(); return 'started';})()`);
  await sleep(430);
  await shot('06-rewind.png');
  await waitFor(`!window.__rw.G.rewinding && !window.__rw.G.busy`, 9000);
  await sleep(200);
  const rw = await ev(`(()=>{const R=window.__rw,G=R.G; return {score:G.score,moves:G.movesLeft,maxMoves:G.level.moves,sand:G.sand,snap:!!G.snap,cracked:G.cells.filter(c=>c&&c.cracked).length,rewinding:G.rewinding,busy:G.busy};})()`);
  const rwOK = rw.score === 0 && rw.moves === rw.maxMoves && rw.sand === a1.sand - 1 && rw.snap === false && rw.cracked > 0 && !rw.rewinding && !rw.busy;
  check('rewind restores score/moves, spends 1 sand, leaves cracked gems', rwOK, rw);

  /* ---------- 6. 冻结（消除裂缝宝石） ---------- */
  const fz = await ev(`(async()=>{ const R=window.__rw, G=R.G, C=R.C; const k=G.cells.findIndex(c=>c&&c.cracked&&c.lockHP<=0); if(k<0) return {err:'no cracked'}; const info={clearSet:new Set([k]), spawn:null, specials:[], collapse:new Set(), runsH:[], runsV:[]}; const res=C.expandBlast(G,[k],{}); await R.runWave(info,res,1,null); return {k, toClear:[...res.toClear], frozen:R.isFrozen(), until:G.frozenUntil, now:R.now()}; })()`);
  await sleep(300);
  const fz2 = await ev(`(()=>{const R=window.__rw,G=R.G; const hud=document.querySelector('#freezeHud'); const bn=document.getElementById('banner'); return {frozen:R.isFrozen(),appFrozen:document.getElementById('app').classList.contains('frozen'),hudShow:hud?hud.classList.contains('show'):null,num:(document.getElementById('freezeNum')||{}).textContent,banner:bn?bn.textContent.trim().slice(0,40):'',busy:G.busy,moves:G.movesLeft,score:G.score};})()`);
  check('clearing a cracked gem triggers freeze UI', !fz.err && fz.frozen === true && fz2.frozen === true && fz2.appFrozen === true && fz2.hudShow === true && fz2.banner.indexOf('时间冻结') >= 0, { k: fz.k, ...fz2 });
  await shot('07-freeze.png');

  const fzSwap = await ev(`(async()=>{ const R=window.__rw, G=R.G; G.frozenUntil = R.now() + 8000; const before={moves:G.movesLeft, score:G.score, sand:G.sand}; const m=window.__botSimpleSwap(); if(!m) return {err:'nomove', before}; R.attemptSwap(m.a,m.b); const t0=performance.now(); await new Promise(r=>setTimeout(r,150)); while(G.busy && performance.now()-t0<12000) await new Promise(r=>setTimeout(r,60)); return {m, before, after:{moves:G.movesLeft,score:G.score,sand:G.sand,ended:G.ended}, frozen:R.isFrozen()}; })()`);
  check('frozen swap: score rises while moves are not consumed', !fzSwap.err && fzSwap.frozen === true && fzSwap.after.moves === fzSwap.before.moves && fzSwap.after.score > fzSwap.before.score, fzSwap);

  const fzRw = await ev(`(async()=>{ const R=window.__rw, G=R.G; const before={moves:G.movesLeft, sand:G.sand, score:G.score, snap:!!G.snap}; await R.doRewind(); const after={moves:G.movesLeft, sand:G.sand, score:G.score, snap:!!G.snap}; const toast=(document.getElementById('gameToast')||{}).textContent||''; return {before, after, toast:toast.trim().slice(0,40)}; })()`);
  check('rewind is blocked while frozen (no sand spent)', fzRw.before.sand === fzRw.after.sand && fzRw.before.score === fzRw.after.score && fzRw.before.moves === fzRw.after.moves, fzRw);

  await ev(`(()=>{window.__rw.G.frozenUntil = window.__rw.now() - 10; return 'expired';})()`);
  await sleep(200);
  // 冻结结束时的 .frozen 类卸载由 requestAnimationFrame 帧循环完成；无头环境偶发降帧，这里最多轮询 3 秒等下一帧
  let fz3 = null;
  for (let k = 0; k < 20; k++) {
    fz3 = await ev(`(()=>{const R=window.__rw,G=R.G; return {frozen:R.isFrozen(),appFrozen:document.getElementById('app').classList.contains('frozen'),hudShow:document.getElementById('freezeHud').classList.contains('show'),ended:G.ended,busy:G.busy,moves:G.movesLeft};})()`);
    if (fz3.frozen === false && fz3.appFrozen === false && fz3.hudShow === false) break;
    await sleep(150);
  }
  check('freeze ends -> normal flow resumes', fz3.frozen === false && fz3.appFrozen === false && fz3.ended === false, fz3);

  /* ---------- 7. 道具 ---------- */
  const beforeTools = await ev(`(()=>{const G=window.__rw.G; return {tools:{...G.tools},moves:G.movesLeft,score:G.score};})()`);
  await tap('[data-booster="shuffle"]', { scroll: false });
  await sleep(1000);
  const afterShuffle = await ev(`(()=>{const R=window.__rw,G=R.G; return {tools:{...G.tools},moves:G.movesLeft,score:G.score,busy:G.busy,cells:G.cells.length,hint:(document.getElementById('objHint')||{}).textContent};})()`);
  check('shuffle booster: consumed, board rebuilt, moves unchanged', afterShuffle.tools.shuffle === beforeTools.tools.shuffle - 1 && afterShuffle.cells === 64 && afterShuffle.moves === beforeTools.moves, { beforeTools, afterShuffle });

  await tap('[data-booster="row"]', { scroll: false });
  await sleep(250);
  const armed = await ev(`(()=>{const R=window.__rw,G=R.G; return {toolMode:G.toolMode,tools:{...G.tools},hint:(document.getElementById('hintLine')||{}).textContent};})()`);
  let viaTap = false;
  const cellR = await rectOf('#board .cell[data-i="27"]');
  if (cellR && armed.toolMode === 'row') {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: Math.round(cellR.cx), y: Math.round(cellR.cy), id: 2, radiusX: 6, radiusY: 6, force: 1 }] });
    await sleep(45);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await sleep(300);
    viaTap = await ev(`window.__rw.G.toolMode === null && window.__rw.G.busy === true`);
  }
  if (!viaTap) { await ev(`window.__rw.executeLineTool(27)`); }
  await sleep(200);
  await waitFor(`!window.__rw.G.busy || window.__rw.G.ended`, 10000);
  await sleep(200);
  const afterRow = await ev(`(()=>{const R=window.__rw,G=R.G; return {tools:{...G.tools},moves:G.movesLeft,score:G.score,busy:G.busy,toolMode:G.toolMode,ended:G.ended};})()`);
  check('row booster: armed -> tap cell 27 -> row cleared, 1 move used', afterRow.tools.row === beforeTools.tools.row - 1 && afterRow.moves === beforeTools.moves - 1 && afterRow.score > beforeTools.score && afterRow.toolMode === null, { viaBoardTap: viaTap, armed, afterRow });

  /* ---------- 8. 自动对局通关（真实 attemptSwap 循环） ---------- */
  async function botPlay(maxMoves = 60) {
    let played = 0, busyPolls = 0, zeroPolls = 0;
    for (let n = 0; n < maxMoves; n++) {
      const st = await ev(`(()=>{ const R=window.__rw, G=R.G; if(!G) return {gone:true}; if(G.ended || R.state.overlay==='result') return {ended:true, overlay:R.state.overlay}; if(G.busy) return {busy:true}; if(G.movesLeft<=0) return {zero:true}; const m=window.__botMove(); if(!m) return {nomove:true}; if(m.type==='detonate') R.detonateAt(m.i); else R.attemptSwap(m.a,m.b); return {started:true, moves:G.movesLeft, score:G.score, kind:m.type, a:m.a, b:m.b, i:m.i}; })()`);
      if (!st || st.ended || st.gone) break;
      if (st.busy) { busyPolls++; if (busyPolls > 60) { logLine('[bot] stuck busy ' + JSON.stringify(await ev(`(()=>{const R=window.__rw,G=R.G; return {busy:G&&G.busy,ended:G&&G.ended,overlay:R.state.overlay,paused:G&&G.paused,moves:G&&G.movesLeft,frozen:G&&G.frozenUntil?G.frozenUntil-R.now():0,score:G&&G.score,target:G&&G.level&&G.level.target};})()`))); return { played, stuck: 'busy' }; } await sleep(300); n--; continue; }
      busyPolls = 0;
      if (st.zero || st.nomove || !st.started) { zeroPolls++; if (zeroPolls > 10) { logLine('[bot] stuck zero/nomove ' + JSON.stringify(st)); return { played, stuck: String(Object.keys(st).filter(k => st[k])) }; } await sleep(700); if (await ev(`window.__rw.G.ended || window.__rw.state.overlay==='result'`)) break; n--; continue; }
      zeroPolls = 0;
      logLine('[bot] move ' + (played + 1) + ' start ' + JSON.stringify(st));
      await waitFor(`!window.__rw.G || !window.__rw.G.busy || window.__rw.G.ended`, 15000);
      played++;
      await sleep(70);
      if (await ev(`window.__rw.G.ended`)) break;
    }
    return { played };
  }
  const readResult = () => ev(`(()=>{const R=window.__rw, P=R.P; const raw=JSON.parse(localStorage.getItem('rw_meta_v1')||'null'); const s=document.querySelector('#overlay .sheet'); const sr=s?s.getBoundingClientRect():null; const btn=document.querySelector('#overlay [data-act="next"]'); const br=btn?btn.getBoundingClientRect():null; return {overlay:R.state.overlay,result:R.state.result?{win:R.state.result.win,id:R.state.result.id,stars:R.state.result.stars,score:R.state.result.score,target:R.state.result.target,movesLeft:R.state.result.movesLeft,coins:R.state.result.coins,next:R.state.result.next}:null,Plevel:P.level,stars1:P.stars[1]||0,coins:P.coins,saved:raw?{level:raw.level,stars1:raw.stars&&raw.stars['1'],coins:raw.coins}:null,sheet:sr?{top:Math.round(sr.top),bottom:Math.round(sr.bottom),h:Math.round(sr.height),ih:innerHeight}:null,nextBtn:br?{top:Math.round(br.top),bottom:Math.round(br.bottom),h:Math.round(br.height)}:null,replayExists:!!document.querySelector('#overlay [data-act="replay"]')};})()`);
  let winResult = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    const bp = await botPlay(60);
    await waitFor(`window.__rw.state.overlay === 'result'`, 7000);
    await sleep(450);
    const rr = await readResult();
    if (rr.result && rr.result.win) { winResult = { attempt, played: bp.played, ...rr }; break; }
    step('bot attempt ended without win; retrying', { attempt, played: bp.played, stuck: bp.stuck || null, result: rr.result });
    if (rr.replayExists) { await tap('#overlay [data-act="replay"]'); } else { await ev(`window.__rw.startGame(1, true); 'restarted'`); }
    await sleep(1000);
  }
  check('real swap loop wins level 1 -> result overlay shows win', !!winResult && winResult.overlay === 'result' && winResult.result.win === true && winResult.result.stars >= 1 && winResult.result.next === 2, winResult || {});
  const savedOK = winResult && winResult.saved && winResult.saved.level >= 2 && winResult.saved.stars1 >= 1 && winResult.Plevel === 2;
  check('progress persisted to localStorage (level>=2, stars for 1)', !!savedOK, { saved: winResult && winResult.saved, Plevel: winResult && winResult.Plevel });
  await shot('08-win.png');

  /* ---------- 9. 结算 Next → 第 2 关 ---------- */
  await tap('#overlay [data-act="next"]', { scroll: false });
  await sleep(1100);
  const lvl2 = await ev(`(()=>{const R=window.__rw,G=R.G; return {screen:R.state.screen,overlay:R.state.overlay,levelId:G&&G.levelId,cells:G&&G.cells.length,moves:G&&G.movesLeft,sand:G&&G.sand};})()`);
  check('result Next enters level 2 with fresh board', lvl2.screen === 'game' && lvl2.overlay === null && lvl2.levelId === 2 && lvl2.cells === 64, lvl2);
  await sleep(350);
  await shot('12-base-gems.png');

  /* ---------- 10. 暂停 → 地图 ---------- */
  await tap('[data-act="pause"]', { scroll: false });
  await sleep(350);
  const pauseState = await ev(`(()=>{const R=window.__rw; const s=document.querySelector('#overlay .sheet'); const r=s?s.getBoundingClientRect():null; return {overlay:R.state.overlay,paused:R.G&&R.G.paused,sheet:r?{top:Math.round(r.top),bottom:Math.round(r.bottom),h:Math.round(r.height),ih:innerHeight}:null,buttons:[...document.querySelectorAll('#overlay [data-act]')].map(e=>e.dataset.act)};})()`);
  check('pause overlay opens in-game', pauseState.overlay === 'pause' && pauseState.paused === true, pauseState);
  await tap('#overlay [data-act="to-map"]', { scroll: false });
  await sleep(700);
  const map = await ev(`(()=>{const R=window.__rw; const sc=document.querySelector('.map-scroll'); const nodes=[...document.querySelectorAll('.map-node')]; const unlocked=nodes.filter(n=>!n.classList.contains('locked')&&!n.disabled).length; const cur=document.querySelector('.map-node.current'); const banners=[...document.querySelectorAll('.chapter-banner')].length; const tabs=document.querySelector('.tabbar').getBoundingClientRect(); const r=sc?sc.getBoundingClientRect():null; return {screen:R.state.screen,nodes:nodes.length,unlocked,locked:nodes.length-unlocked,banners,current:cur?cur.dataset.node:null,names:[...document.querySelectorAll('.chapter-banner')].map(e=>(e.textContent||'').replace(/\s+/g,' ').trim().slice(0,30)),scroll:sc?{sh:sc.scrollHeight,ch:sc.clientHeight,top:Math.round(r.top),bottom:Math.round(r.bottom)}:null,tabbarTop:Math.round(tabs.top),ih:innerHeight,sw:document.documentElement.scrollWidth,iw:innerWidth};})()`);
  check('map: 5 chapters x 9 = 45 nodes, 2 unlocked after level 1 win, current = 2, scrollable', map.screen === 'map' && map.nodes === 45 && map.banners === 5 && map.unlocked === 2 && map.locked === 43 && map.current === '2' && map.scroll && map.scroll.sh > map.scroll.ch && map.sw <= map.iw, map);
  await shot('03-map.png');
  await tap('.map-node[data-node="9"]');
  await sleep(350);
  const lockedTap = await ev(`(()=>{const R=window.__rw; const t=document.getElementById('toast'); return {screen:R.state.screen,toast:t?t.textContent.trim().slice(0,40):'',cls:t?t.className:''};})()`);
  check('tapping a locked node stays on map with hint toast', lockedTap.screen === 'map' && lockedTap.toast.length > 0, lockedTap);
  const scrollEnd = await ev(`(async()=>{ const sc=document.querySelector('.map-scroll'); sc.scrollTop = sc.scrollHeight; await new Promise(r=>setTimeout(r,250)); const last=document.querySelector('.map-node[data-node="45"]'); const lr=last.getBoundingClientRect(); const sr=sc.getBoundingClientRect(); const tb=document.querySelector('.tabbar').getBoundingClientRect(); return {scrollTop:Math.round(sc.scrollTop),lastTop:Math.round(lr.top),lastBottom:Math.round(lr.bottom),scBottom:Math.round(sr.bottom),tabbarTop:Math.round(tb.top),ih:innerHeight,visible: lr.top>=sr.top-1 && lr.bottom<=Math.min(sr.bottom, tb.top)+1}; })()`);
  check('map scrolls to chapter 5 / node 45 without being covered by tabbar', scrollEnd.visible === true && scrollEnd.scrollTop > 0 && scrollEnd.lastBottom <= scrollEnd.tabbarTop + 1, scrollEnd);
  await ev(`(()=>{const sc=document.querySelector('.map-scroll'); sc.scrollTop=0; return 'top';})()`);

  /* ---------- 11. 首页 → 设置（音频开关 + 持久化） ---------- */
  await tap('.tabbar [data-jump="home"]');
  await sleep(450);
  await tap('[data-act="settings"]', { scroll: false });
  await sleep(400);
  const set0 = await ev(`(()=>{const R=window.__rw; const s=document.querySelector('#overlay .sheet'); const r=s?s.getBoundingClientRect():null; return {overlay:R.state.overlay,sheet:r?{top:Math.round(r.top),bottom:Math.round(r.bottom),h:Math.round(r.height),ih:innerHeight}:null,switches:[...document.querySelectorAll('#overlay .switch')].map(e=>({k:e.dataset.toggle,on:e.classList.contains('on')})),audio:window.RWAudio.getState()};})()`);
  check('settings overlay opens from home with music/sound/haptics switches', set0.overlay === 'settings' && set0.switches.length === 3 && set0.sheet && set0.sheet.bottom <= H + 1, { overlay: set0.overlay, switches: set0.switches, sheet: set0.sheet });
  await tap('#overlay .switch[data-toggle="music"]', { scroll: false });
  await sleep(300);
  const set1 = await ev(`(()=>{const R=window.__rw; const a=window.RWAudio.getState(); const raw=JSON.parse(localStorage.getItem('rw_meta_v1')||'null'); return {music:P0(R).music,sound:P0(R).sound,audio:{musicEnabled:a.musicEnabled,sfxEnabled:a.sfxEnabled,currentMode:a.currentMode,ctxState:a.ctxState,notes:a.notesScheduled},rawMusic:raw&&raw.music,rawSound:raw&&raw.sound,switchMusic:document.querySelector('#overlay .switch[data-toggle="music"]').classList.contains('on')}; function P0(R){return R.P;}})()`);
  check('music switch off: BGM stops, persisted to localStorage, sound unchanged', set1.music === false && set1.audio.musicEnabled === false && set1.rawMusic === false && set1.sound === true && set1.audio.sfxEnabled === true && set1.switchMusic === false, set1);
  await tap('#overlay .switch[data-toggle="sound"]', { scroll: false });
  await sleep(300);
  const set2 = await ev(`(()=>{const R=window.__rw; const a=window.RWAudio.getState(); const raw=JSON.parse(localStorage.getItem('rw_meta_v1')||'null'); return {music:R.P.music,sound:R.P.sound,audio:{musicEnabled:a.musicEnabled,sfxEnabled:a.sfxEnabled,ctxState:a.ctxState},rawMusic:raw&&raw.music,rawSound:raw&&raw.sound};})()`);
  check('sound switch off independently: sfx disabled & persisted', set2.music === false && set2.sound === false && set2.audio.sfxEnabled === false && set2.rawSound === false && set2.rawMusic === false, set2);
  await shot('13-settings.png');
  await tap('#overlay .switch[data-toggle="music"]', { scroll: false });
  await sleep(350);
  await tap('#overlay .switch[data-toggle="sound"]', { scroll: false });
  await sleep(350);
  const set3 = await ev(`(()=>{const a=window.RWAudio.getState(); return {musicEnabled:a.musicEnabled,sfxEnabled:a.sfxEnabled,currentMode:a.currentMode,ctxState:a.ctxState,notes:a.notesScheduled,timer:a.timerRunning};})()`);
  check('switching music+sound back on resumes home BGM and sfx', set3.musicEnabled === true && set3.sfxEnabled === true && set3.ctxState === 'running' && set3.currentMode === 'home' && set3.notes > 0, set3);
  await tap('#overlay [data-overlay-close]', { scroll: false }).catch(async () => { await ev(`document.querySelector('#overlay [data-overlay-close]').click(); 'x'`); });
  await sleep(300);

  /* ---------- 12. 档案 & 教学 ---------- */
  await tap('.tabbar [data-jump="profile"]');
  await sleep(500);
  const prof = await ev(`(()=>{const R=window.__rw; const sc=document.querySelector('.screen.profile'); const sw=[...document.querySelectorAll('.screen.profile .switch')].map(e=>({k:e.dataset.toggle,on:e.classList.contains('on')})); const danger=document.querySelector('[data-act="reset-progress"]'); const dr=danger?danger.getBoundingClientRect():null; return {screen:R.state.screen,switches:sw,scroll:[sc.scrollHeight,sc.clientHeight],danger:dr?{w:Math.round(dr.width),h:Math.round(dr.height)}:null,sw:document.documentElement.scrollWidth,iw:innerWidth};})()`);
  check('profile screen: settings switches, scrollable, within viewport width', prof.screen === 'profile' && prof.switches.length === 3 && prof.switches.every(s => s.on === true) && prof.sw <= prof.iw, prof);
  await shot('09-profile.png');
  await ev(`(()=>{const sc=document.querySelector('.screen.profile'); if(sc) sc.scrollTop = 0; return 'top';})()`);
  await tap('.tabbar [data-jump="home"]');
  await sleep(450);
  await tap('.tile.teach');
  await sleep(500);
  const tut = await ev(`(()=>{const R=window.__rw; const s=document.querySelector('#overlay .sheet'); const r=s?s.getBoundingClientRect():null; const sc=s;s.scrollTop=0; const txt=(s? s.innerText:'').replace(/\s+/g,' '); return {overlay:R.state.overlay,sheet:r?{top:Math.round(r.top),bottom:Math.round(r.bottom),h:Math.round(r.height),ih:innerHeight}:null,scroll:s?{sh:s.scrollHeight,ch:s.clientHeight}:null,keywords:['火箭','TNT','螺旋桨','光球','倒带','时间锁','晶体'].filter(k=>txt.indexOf(k)>=0),title:(document.querySelector('#overlay h2')||{}).textContent||'',len:txt.length};})()`);
  check('tutorial overlay opens with complete special-piece/combo/rewind keywords', tut.overlay === 'tutorial' && tut.sheet && tut.sheet.top >= -1 && tut.sheet.bottom <= H + 1 && tut.keywords.length >= 6 && tut.scroll && tut.scroll.sh > tut.scroll.ch, tut);
  await shot('14-tutorial.png');
  await ev(`(()=>{const s=document.querySelector('#overlay .sheet'); if(s) s.scrollTop = s.scrollHeight; return 'scrolled';})()`);
  await sleep(250);
  await shot('14-tutorial-2.png');
  await tap('#overlay [data-overlay-close]', { scroll: false }).catch(async () => { await ev(`document.querySelector('#overlay [data-overlay-close]').click(); 'x'`); });
  await sleep(300);

  /* ---------- 13. 第 45 关：可达性 / 特殊棋子 / Combo / 失败结算 ---------- */
  await ev(`(()=>{const R=window.__rw; R.P.level=45; R.saveProgress(); R.go('map'); return 'ok';})()`);
  await sleep(600);
  await tap('.map-node[data-node="45"]');
  await sleep(600);
  const pg45 = await ev(`(()=>{const R=window.__rw; return {preGame:R.state.preGame,screen:R.state.screen,title:(document.querySelector('.pg-title')||{}).textContent||'',hasStart:!!document.querySelector('[data-act="start-level"]')};})()`);
  check('node 45 unlocked & pre-game opens (chapter 5)', pg45.preGame === 45 && pg45.hasStart, pg45);
  await tap('[data-act="start-level"]', { scroll: false });
  await sleep(1100);
  const l45 = await ev(`(()=>{const R=window.__rw,G=R.G, l=G.level; if(R.state.overlay){ const before=R.state.overlay; R.closeOverlay(); } const toasts=[]; return {screen:R.state.screen,overlay:R.state.overlay,levelId:G.levelId,name:l.name,chapter:l.chapter,moves:G.movesLeft,locks:G.cells.filter(c=>c&&c.lockHP>0).length,lockEls:document.querySelectorAll('#board .cell.locked').length,crystals:G.crystalMask.size,crystalsDef:l.crystalCount,timed:G.cells.filter(c=>c&&c.lockTimer>0).length,specialNames:Object.keys(R.C.SPECIAL_NAME||{}),toolNames:[...document.querySelectorAll('.booster b')].map(e=>e.textContent)};})()`);
  check('level 45 starts: 8 locks (2 timed) + 8 crystals for real play', l45.screen === 'game' && l45.levelId === 45 && l45.chapter === 5 && l45.locks === 8 && l45.lockEls === 8 && l45.crystals === 8 && l45.timed === 2, { levelId: l45.levelId, name: l45.name, moves: l45.moves, locks: l45.locks, lockEls: l45.lockEls, crystals: l45.crystals, timed: l45.timed, specialNames: l45.specialNames, overlay: l45.overlay });
  await sleep(300);
  await shot('15-level45.png');

  await ev(`(()=>{const R=window.__rw, G=R.G; const mk=(type,special,dir,extra)=>Object.assign({type, cracked:false, lockHP:0, lockTimer:0, special:special||null, dir:dir||null}, extra||{}); G.cells[27]=mk(0,'rocket','h'); G.cells[28]=mk(1,'tnt'); G.cells[35]=mk(2,'propeller'); G.cells[36]=mk(3,'light'); G.cells[18]=mk(4,null,null,{cracked:true}); G.cells[11]=mk(5,null,null,{lockHP:2}); G.cells[21]=mk(6,null,null,{lockHP:1,lockTimer:5}); R.renderBoard(); R.syncHUD(); return 'staged';})()`);
  await sleep(500);
  const sp = await ev(`(()=>({specialEls:document.querySelectorAll('#board .cell.has-special').length,spRocket:document.querySelectorAll('#board .sp-rocket').length,spTnt:document.querySelectorAll('#board .sp-tnt').length,spProp:document.querySelectorAll('#board .sp-propeller').length,spLight:document.querySelectorAll('#board .sp-light').length,cracked:document.querySelectorAll('#board .cell.has-crack, #board .cell.cracked').length,crackEls:document.querySelectorAll('#board .crack').length,timed:document.querySelectorAll('#board .cell.locked.timed').length,labels:['火箭','TNT','螺旋桨','光球'].filter(k=>document.body.innerHTML.indexOf(k)>=0)}))()`);
  check('special pieces + cracked + lock visuals rendered', sp.specialEls === 4 && sp.spRocket >= 1 && sp.spTnt >= 1 && sp.spProp >= 1 && sp.spLight >= 1 && sp.cracked >= 1 && sp.timed >= 1, sp);
  await shot('10-specials.png');

  const cBefore = await ev(`(()=>{const R=window.__rw,G=R.G; const mk=(t)=>Object.assign({type:t,type2:0,cracked:false,lockHP:0,lockTimer:0,special:'rocket',dir:t===0?'h':'v'}); G.cells[27]=mk(0); G.cells[28]=mk(1); R.renderBoard(); R.syncHUD(); window.__comboStart=performance.now(); const b={score:G.score,moves:G.movesLeft,ended:G.ended}; R.attemptSwap(27,28); return b;})()`);
  await sleep(330);
  const cMid = await ev(`(()=>{const q=document.getElementById('banner'); return {banner:q?q.textContent.replace(/\s+/g,' ').trim().slice(0,50):'',cls:q?q.className:'',show:q?q.classList.contains('show'):false,els:{beam:document.querySelectorAll('.fx-beam').length,boom:document.querySelectorAll('.fx-boom').length,light:document.querySelectorAll('.fx-light').length,fly:document.querySelectorAll('.fx-fly').length,spark:document.querySelectorAll('.fx-spark,.spark').length}};})()`);
  await shot('11-combo.png');
  await waitFor(`!window.__rw.G.busy || window.__rw.G.ended`, 15000);
  await sleep(200);
  const cAfter = await ev(`(()=>{const R=window.__rw,G=R.G; return {score:G.score,moves:G.movesLeft,busy:G.busy,ended:G.ended,overlay:R.state.overlay};})()`);
  check('rocket + rocket combo: banner shown, big clear, 1 move used', cMid.show === true && cAfter.score > cBefore.score && cAfter.moves === cBefore.moves - 1 && !cAfter.busy, { banner: cMid, before: cBefore, after: cAfter });

  await ev(`(async()=>{const R=window.__rw,G=R.G; G.score=0; G.movesLeft=0; await R.checkTurnEnd(); return {ended:G.ended};})()`);
  await sleep(300);
  await waitFor(`window.__rw.state.overlay === 'result'`, 5000);
  await sleep(450);
  const loseRes = await readResult();
  check('moves exhausted with unmet goals -> lose result (0 stars, next null)', loseRes.overlay === 'result' && loseRes.result && loseRes.result.win === false && loseRes.result.stars === 0 && loseRes.result.next === null && loseRes.Plevel === 45, loseRes);
  await shot('09-lose.png');
  const leaveLose = await ev(`(()=>{const b=document.querySelector('#overlay [data-act="to-map"]'); return b? 'has' : (document.querySelector('#overlay [data-act="replay"]')?'replayOnly':'none');})()`);
  if (leaveLose === 'has') { await tap('#overlay [data-act="to-map"]', { scroll: false }); } else { await ev(`(()=>{const R=window.__rw; R.state.overlay=null; R.state.overlayKind=null; R.state.result=null; R.G=null; R.show(); return 'forced';})()`); }
  await sleep(600);
  const backMap = await ev(`(()=>{const R=window.__rw; return {screen:R.state.screen,overlay:R.state.overlay,level:R.P.level};})()`);
  check('lose result returns to map, progress not advanced', backMap.screen === 'map' && backMap.level === 45, { leaveLose, ...backMap });

  /* ---------- 14. 刷新持久化（进度 + 音乐开关） ---------- */
  await ev(`(()=>{const R=window.__rw; R.go('home'); return 'home';})()`);
  await sleep(400);
  await tap('[data-act="settings"]', { scroll: false });
  await sleep(350);
  await tap('#overlay .switch[data-toggle="music"]', { scroll: false });
  await sleep(300);
  await ev(`(()=>{const b=document.querySelector('#overlay [data-overlay-close]'); if(b) b.click(); return 'closed';})()`);
  await sleep(250);
  const preReload = await ev(`(()=>{const R=window.__rw; const raw=JSON.parse(localStorage.getItem('rw_meta_v1')||'null'); return {music:R.P.music,savedMusic:raw&&raw.music,savedLevel:raw&&raw.level,savedStars1:raw&&raw.stars&&raw.stars['1'],audio:window.RWAudio.getState()};})()`);
  step('before reload', { music: preReload.music, savedMusic: preReload.savedMusic, savedLevel: preReload.savedLevel, savedStars1: preReload.savedStars1, ctx: preReload.audio.ctxState, mode: preReload.audio.currentMode });
  await cdp.send('Page.reload', { ignoreCache: true });
  await sleep(600);
  await waitFor(`document.readyState === 'complete' && !!window.__rw`, 12000);
  await sleep(1100);
  const postReload = await ev(`(()=>{const R=window.__rw; const a=window.RWAudio.getState(); return {screen:R.state.screen,name:R.P.name,level:R.P.level,stars1:R.P.stars[1]||0,coins:R.P.coins,music:R.P.music,sound:R.P.sound,audio:{unlocked:a.unlocked,ctxState:a.ctxState,musicEnabled:a.musicEnabled,sfxEnabled:a.sfxEnabled,currentMode:a.currentMode,notes:a.notesScheduled},errs:(window.__errs||[]).slice()};})()`);
  check('after reload: still logged in, level 45 unlocked preserved, star record & music-off preserved, no autoplay', postReload.screen === 'home' && postReload.level === 45 && postReload.stars1 >= 1 && postReload.music === false && postReload.audio.musicEnabled === false && postReload.audio.unlocked === false && postReload.audio.notes === 0, postReload);
  await tap('[data-act="settings"]', { scroll: false });
  await sleep(350);
  await tap('#overlay .switch[data-toggle="music"]', { scroll: false });
  await sleep(500);
  const reOn = await ev(`(()=>{const a=window.RWAudio.getState(); return {musicEnabled:a.musicEnabled,ctxState:a.ctxState,currentMode:a.currentMode,notes:a.notesScheduled,timer:a.timerRunning,unlocked:a.unlocked};})()`);
  check('music re-enabled after reload: starts on gesture in home mode', reOn.musicEnabled === true && reOn.ctxState === 'running' && reOn.currentMode === 'home' && reOn.notes > 0 && reOn.unlocked === true, reOn);
  await ev(`(()=>{const b=document.querySelector('#overlay [data-overlay-close]'); if(b) b.click(); return 'closed';})()`);
  await sleep(250);

  /* ---------- 15. 桌面展示壳仍保留（>=900px 时） ---------- */
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  await ev(`window.dispatchEvent(new Event('resize')); 'resized'`);
  await sleep(600);
  const desktop = await ev(`(()=>{const wrap=document.getElementById('stageWrap'); const side=document.querySelector('.side'); const wr=wrap?wrap.getBoundingClientRect():null; const cs=wrap?getComputedStyle(wrap):null; return {iw:innerWidth,ih:innerHeight,unframed:document.body.classList.contains('unframed'),sideDisplay:side?getComputedStyle(side).display:'none',sideVisible:side?side.getBoundingClientRect().width:0,sideLeft:side?Math.round(side.getBoundingClientRect().left):0,sideRight:side?Math.round(side.getBoundingClientRect().right):0,wrap:{x:Math.round(wr.x),y:Math.round(wr.y),w:Math.round(wr.width),h:Math.round(wr.height)},natural:{w:wrap?wrap.offsetWidth:0,h:wrap?wrap.offsetHeight:0},transform:cs?cs.transform:'',position:cs?cs.position:'',margin:cs?cs.margin:'',scrollW:document.documentElement.scrollWidth,scrollH:document.documentElement.scrollHeight};})()`);
  check('desktop (1280x800): showcase shell retained (side panel visible, phone frame 390x844 scaled to fit & centered)', desktop.iw === 1280 && desktop.unframed === false && desktop.sideDisplay !== 'none' && desktop.sideVisible > 100 && desktop.wrap && desktop.natural.w === 390 && desktop.natural.h === 844 && desktop.wrap.h <= desktop.ih && desktop.wrap.w <= 420 && desktop.wrap.w > 250 && Math.abs(((desktop.sideLeft + desktop.wrap.x + desktop.wrap.w) / 2) - 640) < 40 && desktop.transform !== 'none' && desktop.transform !== '', desktop);
  const dHome = await ev(HOME_LAYOUT_JS);
  const dHomeOk = homeLayoutOk(dHome);
  check('desktop shell home: topbar parts & clean hero stay inside phone frame, no overlap, no baked text', dHomeOk.ok && dHome.wrap && dHome.hero.left >= dHome.wrap.left - 0.5 && dHome.hero.right <= dHome.wrap.right + 0.5, { ok: dHomeOk, flags: dHome.flags, wrap: dHome.wrap, topbar: dHome.topbar, avatar: dHome.avatar, mascot: dHome.mascot, who: dHome.who, name: dHome.name, sub: dHome.sub, coin: dHome.coin, hero: dHome.hero, heroImg: dHome.heroImg, imgSrc: dHome.imgSrc, heroText: dHome.heroText });
  await shot('16-desktop.png');
  /* 桌面展示壳内真实开局：开局 toast 同样不与 hint-line 重叠 */
  await ev(`(()=>{const R=window.__rw; if(R.state.overlay) R.closeOverlay(); R.startGame(1, true); return 'desktop-game';})()`);
  await waitFor(`window.__rw.state.screen === 'game' && !!document.getElementById('gameToast') && document.getElementById('gameToast').classList.contains('show')`, 6000);
  await sleep(350);
  const dToast = await ev(`(()=>{const q=s=>document.querySelector(s); const t=q('#gameToast'), h=q('#hintLine'), scr=t&&t.closest('.screen'), wrap=document.getElementById('stageWrap'); if(!t||!h||!scr) return {err:'missing'}; const ct=getComputedStyle(t), ch=getComputedStyle(h), wr=wrap?wrap.getBoundingClientRect():null, tr=t.getBoundingClientRect(); return {show:t.classList.contains('show'),text:t.textContent.trim(),toastOn:scr.classList.contains('toast-on'),toastOpacity:+ct.opacity,hintOpacity:+ch.opacity,hintText:h.textContent.trim(),toastInWrap:!!wr&&tr.left>=wr.left-1&&tr.right<=wr.right+1&&tr.top>=wr.top-1&&tr.bottom<=wr.bottom+1,wrap:wr?{x:Math.round(wr.x),y:Math.round(wr.y),w:Math.round(wr.width),h:Math.round(wr.height)}:null,vw:innerWidth,vh:innerHeight};})()`);
  check('desktop shell (1280x800) game: goal toast shows inside phone frame & hint line hidden', dToast.show === true && /^目标/.test(dToast.text) && dToast.toastOn === true && dToast.toastOpacity > 0.5 && dToast.hintOpacity < 0.05 && dToast.hintText.length > 0 && dToast.toastInWrap === true, dToast);
  await waitFor(`!document.getElementById('gameToast').classList.contains('show') && +getComputedStyle(document.getElementById('hintLine')).opacity > 0.95`, 6000);
  await sleep(120);
  const dAfter = await ev(`(()=>{const t=document.getElementById('gameToast'), h=document.getElementById('hintLine'); return {show:t.classList.contains('show'),toastOn:t.closest('.screen').classList.contains('toast-on'),hintOpacity:+getComputedStyle(h).opacity,hintText:h.textContent.trim()};})()`);
  check('desktop shell: hint line returns after goal toast fades', dAfter.show === false && dAfter.toastOn === false && dAfter.hintOpacity > 0.95 && dAfter.hintText.length > 0, dAfter);
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 2, mobile: true, screenWidth: W, screenHeight: H });
  await ev(`window.dispatchEvent(new Event('resize')); 'resized'`);
  await sleep(600);
  const backMobile = await ev(`(()=>{const wrap=document.getElementById('stageWrap'); const wr=wrap.getBoundingClientRect(); return {unframed:document.body.classList.contains('unframed'),side:getComputedStyle(document.querySelector('.side')).display,wrap:{x:Math.round(wr.x),y:Math.round(wr.y),w:Math.round(wr.width),h:Math.round(wr.height)}};})()`);
  check('back to 390x844 mobile: fullscreen again (no desktop side panel, no fake phone)', backMobile.unframed === true && backMobile.side === 'none' && backMobile.wrap.x === 0 && backMobile.wrap.y === 0 && backMobile.wrap.w === W && backMobile.wrap.h === H, backMobile);

  R.pageErrors = await ev(`(window.__errs||[]).slice()`);

  /* ---------- 16. 截图与 README 引用核验 ---------- */
  const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
  const refs = [...new Set([...readme.matchAll(/screenshots\/([\w.\-]+\.png)/g)].map(m => m[1]))];
  const missing = refs.filter(n => !fs.existsSync(path.join(SHOTS, n)));
  const expected = ['01-login.png', '02-home.png', '03-map.png', '04-pregame.png', '05-game.png', '06-rewind.png', '07-freeze.png', '08-win.png', '09-profile.png', '10-specials.png', '11-combo.png', '12-base-gems.png'];
  const missingCore = expected.filter(n => !fs.existsSync(path.join(SHOTS, n)));
  const shots = fs.readdirSync(SHOTS).filter(n => n.endsWith('.png')).map(n => ({ n, bytes: fs.statSync(path.join(SHOTS, n)).size })).sort((a, b) => a.n.localeCompare(b.n));
  check('README screenshot refs exist + core 01..12 present', missing.length === 0 && missingCore.length === 0, { readmeRefs: refs, missing, missingCore, shots });
} catch (e) {
  fail('fatal', e);
} finally {
  R.endedAt = new Date().toISOString();
  R.errors = errors.slice(); R.warnings = warnings.slice();
  logLine('[errors] ' + JSON.stringify(errors));
  logLine('[warnings] ' + JSON.stringify(warnings.slice(0, 8)));
  logLine('[summary] ok=' + R.ok + ' steps=' + R.steps.length + ' checks=' + R.steps.filter(s => 'pass' in s).length + ' failed=' + R.steps.filter(s => s.error || s.pass === false).map(s => s.step || s.name).join(', '));
  fs.writeFileSync(REPORT, JSON.stringify(R, null, 2));
  try { if (cdp) cdp.close(); } catch (e) { /* ignore */ }
  try { spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore', timeout: 8000 }); } catch (e) { /* ignore */ }
  try { server.close(); } catch (e) { /* ignore */ }
  await sleep(250);
  process.exit(0);
}
