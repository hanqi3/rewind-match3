/* ================= 倒带三消 · 交互主程序 =================
 * 依赖：
 *   levels.js — window.RWLevels（45 关 / 5 章数据）与 window.RWCore（纯逻辑核心）
 *   audio.js  — window.RWAudio（原创程序化 WebAudio BGM 与音效）
 * 说明：
 *   - 棋盘生成、消除结算、特殊棋子与 combo、时间锁与晶体全部走同一份 RWCore，
 *     与 tools/sim.mjs 的自动通关模拟器保持 100% 一致。
 *   - 进度、音乐/音效开关、触感开关写入 localStorage；首次用户手势后才启动 BGM。
 */
(() => {
'use strict';

const LEVELS = window.RWLevels || [];
const C = window.RWCore;
const META = window.RWLevelMeta || {};
const CHAPTERS = META.chapters || [];
const STAR_BONUS = META.starBonus || 15;
const REPLAY_REWARD = META.replayReward || (stars => 15 + stars * 5);
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wait = ms => new Promise(res => setTimeout(res, ms));
const fmt = n => Math.round(Number(n) || 0).toLocaleString('en-US');
const now = () => performance.now();
const rnd = Math.random;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const app = $('#app');
const phone = $('#phone');

if (!app || !C || !LEVELS.length) {
  if (app) app.innerHTML = '<div style="padding:28px;color:#fff;font:600 14px/1.7 system-ui,sans-serif">资源加载失败：请确认 levels.js / audio.js 与 index.html 同目录可访问。</div>';
  return;
}

/* ---------- icons ---------- */
const I = {
  home: '<svg viewBox="0 0 24 24" class="ic"><path d="M3 11.2 12 4l9 7.2"/><path d="M5.5 9.8v9.7h13V9.8"/><path d="M10 19.5v-5h4v5"/></svg>',
  map: '<svg viewBox="0 0 24 24" class="ic"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2Z"/><path d="M9 4v14M15 6v14"/></svg>',
  user: '<svg viewBox="0 0 24 24" class="ic"><circle cx="12" cy="8" r="4"/><path d="M4.5 20c1-4 4-6 7.5-6s6.5 2 7.5 6"/></svg>',
  play: '<svg viewBox="0 0 24 24" class="ic fill"><path d="M7 4.5v15l13-7.5Z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" class="ic fill"><rect x="6" y="4" width="4.5" height="16" rx="1.5"/><rect x="13.5" y="4" width="4.5" height="16" rx="1.5"/></svg>',
  rewind: '<svg viewBox="0 0 24 24" class="ic fill"><path d="M11 6 4.5 12 11 18V6Z"/><path d="M20 6l-6.5 6L20 18V6Z"/></svg>',
  shuffle: '<svg viewBox="0 0 24 24" class="ic"><path d="M3 7h4l10 10h4"/><path d="M3 17h4L17 7h4"/><path d="M18 4l3 3-3 3M18 14l3 3-3 3"/></svg>',
  col: '<svg viewBox="0 0 24 24" class="ic"><rect x="4" y="4.5" width="16" height="15" rx="3"/><path d="M9 5v14M15 5v14"/></svg>',
  row: '<svg viewBox="0 0 24 24" class="ic"><rect x="4" y="4.5" width="16" height="15" rx="3"/><path d="M4 9.5h16M4 14.5h16"/></svg>',
  trophy: '<svg viewBox="0 0 24 24" class="ic fill"><path d="M7 3h10v3h3v2c0 2.6-1.8 4.4-4 4.8A5.6 5.6 0 0 1 13 16v2h3v3H8v-3h3v-2a5.6 5.6 0 0 1-3-3.2C5.8 12.4 4 10.6 4 8V6h3V3Zm0 5H6c0 1.4.9 2.4 2 2.7V8Zm10 0v2.7c1.1-.3 2-1.3 2-2.7h-2Z"/></svg>',
  ar: '<svg viewBox="0 0 24 24" class="ic"><path d="M5 12h14"/><path d="M13 6l6 6-6 6"/></svg>',
  grad: '<svg viewBox="0 0 24 24" class="ic"><path d="M3 9l9-5 9 5-9 5-9-5Z"/><path d="M7 11v5c0 1.6 2.2 3 5 3s5-1.4 5-3v-5"/></svg>',
  mail: '<svg viewBox="0 0 24 24" class="ic"><rect x="3.5" y="5.5" width="17" height="13" rx="3"/><path d="M4 7l8 6 8-6"/></svg>',
  help: '<svg viewBox="0 0 24 24" class="ic"><circle cx="12" cy="12" r="9"/><path d="M9.6 9.4a2.5 2.5 0 1 1 3.7 2.2c-.9.5-1.3 1-1.3 1.9"/><circle cx="12" cy="17" r=".6" fill="currentColor"/></svg>',
  gear: '<svg viewBox="0 0 24 24" class="ic fill"><path d="M19.14 12.94c.04-.3.06-.61.06-.94s-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.49.49 0 0 0-.59-.22l-2.39.96a7.1 7.1 0 0 0-1.62-.94l-.36-2.54a.48.48 0 0 0-.48-.41h-3.84a.48.48 0 0 0-.48.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96a.48.48 0 0 0-.59.22L2.74 8.87a.48.48 0 0 0 .12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.48-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32a.49.49 0 0 0-.12-.61l-2.01-1.58zM12 15.6A3.6 3.6 0 1 1 12 8.4a3.6 3.6 0 0 1 0 7.2z"/></svg>',
  sparkle: '<svg viewBox="0 0 24 24" class="ic fill"><path d="M12 2.5 14.4 9 21 12l-6.6 3L12 21.5 9.6 15 3 12l6.6-3L12 2.5Z"/></svg>',
  compass: '<svg viewBox="0 0 24 24" class="ic"><circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5 5-2Z"/></svg>',
  lock: '<svg viewBox="0 0 24 24" class="ic"><rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></svg>',
  next: '<svg viewBox="0 0 24 24" class="ic fill"><path d="M5 5.5v13l9-6.5Z"/><rect x="15.5" y="5" width="3.5" height="14" rx="1.4"/></svg>',
};
const icon = (name, cls = '') => `<svg viewBox="0 0 24 24" class="ic ${cls}"><use href="#ic-${name}"/></svg>`;

const mascotSVG = () => `<svg class="mascot" viewBox="0 0 110 110" aria-hidden="true">
<defs><radialGradient id="mg" cx="38%" cy="30%" r="80%"><stop offset="0" stop-color="#fff4b8"/><stop offset=".55" stop-color="#ffd15c"/><stop offset="1" stop-color="#f29a1e"/></radialGradient><radialGradient id="mf" cx="45%" cy="38%" r="75%"><stop offset="0" stop-color="#fffef4"/><stop offset="1" stop-color="#ffedbe"/></radialGradient></defs>
<path d="M36 19 42 8l10 8 8-8 5 12Z" fill="#ffc533" stroke="#e58f12" stroke-width="2.2" stroke-linejoin="round"/>
<circle cx="55" cy="59" r="41" fill="#c8740e" opacity=".35"/>
<circle cx="55" cy="56" r="41" fill="url(#mg)" stroke="#f4a51f" stroke-width="2.5"/>
<circle cx="55" cy="56" r="33" fill="url(#mf)" stroke="#fff6d8" stroke-width="2"/>
<g stroke="#e3a14a" stroke-width="2.2" stroke-linecap="round"><path d="M55 27v5M55 80v5M26 56h5M79 56h5M35 36l3.5 3.5M71.5 72.5 75 76M75 36l-3.5 3.5M38.5 72.5 35 76"/></g>
<ellipse cx="38" cy="64" rx="6" ry="3.4" fill="#ffb39b" opacity=".7"/><ellipse cx="72" cy="64" rx="6" ry="3.4" fill="#ffb39b" opacity=".7"/>
<g fill="#3b2e70"><ellipse cx="43" cy="53" rx="4.2" ry="5.2"/><ellipse cx="67" cy="53" rx="4.2" ry="5.2"/></g>
<circle cx="44.5" cy="51" r="1.5" fill="#fff"/><circle cx="68.5" cy="51" r="1.5" fill="#fff"/>
<path d="M46 66c3 5 15 5 18 0" fill="none" stroke="#3b2e70" stroke-width="3.2" stroke-linecap="round"/>
<path d="M55 57 51 65h8Z" fill="#5a49e8" opacity=".85"/><circle cx="47" cy="64" r="2" fill="#5a49e8" opacity=".85"/><circle cx="63" cy="64" r="2" fill="#5a49e8" opacity=".85"/>
<path d="M10 24l3 6 6 3-6 3-3 6-3-6-6-3 6-3Z" fill="#fff" opacity=".85"/><circle cx="96" cy="40" r="3" fill="#fff" opacity=".8"/>
</svg>`;

const GEM_NAMES = ['红宝石', '黄水晶', '绿宝石', '蓝宝石', '紫水晶', '青玉'];
const SPECIAL_GLYPH = { rocket: 'sp-rocket', tnt: 'sp-tnt', light: 'sp-light', propeller: 'sp-propeller' };
const SPECIAL_LABEL = { rocket: '火箭', tnt: 'TNT', light: '光球', propeller: '螺旋桨' };
function specialSVG(kind, cls) {
  const id = { rocket: 'sp-rocket', tnt: 'sp-tnt', light: 'sp-light', propeller: 'sp-propeller' }[kind] || 'sp-rocket';
  return `<svg viewBox="0 0 100 100" class="${cls || ''}" aria-hidden="true"><use href="#${id}"/></svg>`;
}

/* ---------- 关卡 / 章节辅助 ---------- */
const levelAt = id => LEVELS[clamp(parseInt(id, 10) || 1, 1, LEVELS.length) - 1];
const chapterOf = id => CHAPTERS.find(ch => id >= ch.from && id <= ch.to) || CHAPTERS[CHAPTERS.length - 1] || { id: 1, short: '第 1 章', name: '', color: '#4f7df5', dark: '#263f9e', from: 1, to: LEVELS.length };
const chapterTitle = ch => `${ch.short || '第 ' + ch.id + ' 章'} · ${ch.name}`;

/* ---------- 进度存档（localStorage） ---------- */
const SAVE_KEY = 'rw_meta_v1';
const STAT_DEF = { games: 0, wins: 0, rewinds: 0, bestChain: 0, bestScore: 0, bestStars: 0, crystals: 0 };
const DEFAULT_PROGRESS = () => ({ name: '', email: '', sound: true, music: true, haptics: true, tutSeen: false, level: 1, stars: {}, coins: 60, stats: { ...STAT_DEF } });
function loadProgress() {
  try {
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (raw && typeof raw === 'object') {
      const d = DEFAULT_PROGRESS();
      const stars = {};
      if (raw.stars && typeof raw.stars === 'object') {
        for (const k of Object.keys(raw.stars)) {
          const id = parseInt(k, 10), v = clamp(parseInt(raw.stars[k], 10) || 0, 0, 3);
          if (id >= 1 && id <= LEVELS.length && v > 0) stars[id] = v;
        }
      }
      const lv = clamp(parseInt(raw.level, 10) || 1, 1, LEVELS.length);
      return {
        ...d, name: String(raw.name || '').slice(0, 16), email: String(raw.email || '').slice(0, 40),
        sound: raw.sound !== false, music: raw.music !== false, haptics: raw.haptics !== false,
        tutSeen: !!raw.tutSeen, level: lv, stars, coins: Math.max(0, Math.round(Number(raw.coins) || 0)),
        stats: { ...STAT_DEF, ...(raw.stats && typeof raw.stats === 'object' ? raw.stats : {}) },
      };
    }
  } catch (e) {}
  return DEFAULT_PROGRESS();
}
let P = loadProgress();
function saveProgress() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(P)); } catch (e) {} }
const starsOf = id => P.stars[id] || 0;
const totalStars = () => LEVELS.reduce((s, l) => s + starsOf(l.id), 0);
const MAX_STARS = LEVELS.length * 3;
const unlocked = id => id >= 1 && id <= P.level && id <= LEVELS.length;
const currentLevelId = () => clamp(P.level, 1, LEVELS.length);
const clearedCount = () => Object.keys(P.stars).length;
const selectedTool = { value: null };

/* ---------- 音频层：RWAudio 封装（手势解锁 / BGM 切歌 / 节流 / 开关持久化） ---------- */
const RWA = window.RWAudio || null;
let audioTouched = false;
function audioUnlock() {
  if (!RWA) return;
  audioTouched = true;
  try { RWA.unlock(); } catch (e) {}
  musicSync();
}
function musicSync() {
  if (!RWA) return;
  try { RWA.startMusic(state.screen === 'game' ? 'game' : 'home'); } catch (e) {}
}
function applyAudioSettings() {
  if (!RWA) return;
  try { RWA.setMusic(P.music); RWA.setSfx(P.sound); } catch (e) {}
}
const SFX_GAP = { click: 25, swap: 35, match: 40, crystal: 45, lockHit: 45, lock: 60, rocket: 55, tnt: 65, propeller: 55, light: 75, combo: 90, bad: 80, open: 40, close: 40, win: 200, lose: 200, freeze: 200, rewind: 200, rewindEnd: 120, star: 0 };
const lastSfx = {};
function sfx(name, opts = {}) {
  if (!P.sound || !RWA) return;
  const t = now(), gap = SFX_GAP[name] ?? 35;
  if (!opts.force && lastSfx[name] && t - lastSfx[name] < gap) return;
  lastSfx[name] = t;
  try { RWA.sfx(name, opts); } catch (e) {}
}
function setSoundSetting(key, on) {
  if (key === 'music') { P.music = !!on; if (RWA) { try { RWA.setMusic(P.music); } catch (e) {} } if (P.music) audioUnlock(); }
  if (key === 'sound') { P.sound = !!on; if (RWA) { try { RWA.setSfx(P.sound); } catch (e) {} } }
  if (P.sound) sfx('click', { force: true });
  saveProgress();
}
function buzz(ms = 14) {
  if (!P.haptics) return;
  try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {}
}

/* ---------- 全局状态 ---------- */
const state = {
  screen: 'home',    // login | home | map | profile | game
  preGame: null,     // 开局预览的关卡 id
  overlay: null,     // pause | help | tutorial | settings | result | null
  overlayKind: null,
  result: null,
  levelId: null,
  started: false,
  sideOpen: false,
};

/* ---------- 舞台适配：移动端真全屏 / 桌面保留展示壳 ---------- */
function fitStage() {
  const vw = window.innerWidth, vh = window.innerHeight;
  const wrap = $('#stageWrap');
  const desktop = vw >= 900 && vh >= 560;
  document.body.classList.toggle('unframed', !desktop);
  if (!wrap || !phone) return;
  if (desktop) {
    const sideW = vw >= 1100 ? 368 : 0;
    const sc = Math.min((vh - 34) / 844, (vw - sideW - 70) / 390, 1.02);
    wrap.style.transform = `scale(${sc})`;
    wrap.style.margin = `${Math.round((844 * (sc - 1)) / 2)}px ${Math.round((390 * (sc - 1)) / 2)}px`;
  } else {
    wrap.style.transform = '';
    wrap.style.margin = '0';
  }
  if (state.screen === 'game') setTimeout(() => { if (G && state.screen === 'game' && !G.reduced) syncHUD(); }, 40);
}

/* ---------- WebGL 天空（跟随实际舞台尺寸） ---------- */
(function initGL() {
  const canvas = $('#gl');
  let gl = null;
  try { gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' }) || canvas.getContext('experimental-webgl'); } catch (e) {}
  if (!gl) { document.documentElement.classList.add('nogl'); return; }
  const vs = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const fs = `
precision highp float;
uniform vec2 res; uniform float t;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p);vec2 f=fract(p);f=f*f*(3.0-2.0*f);
 return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float s=0.0,a=0.5;for(int i=0;i<4;i++){s+=a*noise(p);p=p*2.03+vec2(1.7,9.2);a*=0.5;}return s;}
void main(){
 vec2 uv=gl_FragCoord.xy/res;
 vec2 p=vec2(uv.x,1.0-uv.y);
 vec3 top=vec3(.22,.60,.96), mid=vec3(.52,.86,1.0), low=vec3(.93,.975,1.0);
 vec3 col=mix(top,mid,smoothstep(0.0,.62,p.y));
 col=mix(col,low,smoothstep(.55,1.0,p.y));
 vec2 sunp=(p-vec2(.90,.06))*vec2(1.0,1.4);
 float sun=exp(-dot(sunp,sunp)*6.5);
 col=mix(col,vec3(1.0,.97,.82),sun*.85);
 vec2 lp=(p-vec2(.05,.10))*vec2(1.1,1.5);
 col=mix(col,vec3(.70,.97,.92),exp(-dot(lp,lp)*5.0)*.55);
 float veil=smoothstep(.6,1.0,p.y)*smoothstep(.25,.9,abs(p.x-.5)*1.7);
 col=mix(col,vec3(.83,.80,1.0),veil*.45);
 vec2 rp=p-vec2(.86,.02); float ang=atan(rp.y,rp.x);
 float rays=pow(max(0.,sin(ang*22.0+t*.22)),6.0)*exp(-length(rp)*2.3);
 col+=vec3(1.0,.95,.78)*rays*.14;
 vec2 cp=vec2(p.x*2.6+p.y*.45+t*.008, p.y*5.0 - t*.012);
 float f=fbm(cp);
 float cl=smoothstep(.52,.74,f+.08*sin(p.x*5.0+t*.05));
 cl*=.38*smoothstep(.12,.95,p.y);
 col=mix(col,vec3(1.0,.995,.985),cl);
 vec2 wp=vec2(p.x*5.2 - t*.017 + p.y*.8, p.y*11.0 + 4.0 + p.x*.3);
 float w=fbm(wp);
 col=mix(col,vec3(1.0),smoothstep(.58,.8,w)*.24);
 for(int i=0;i<6;i++){
   float fi=float(i);
   vec2 c=vec2(fract(.13*fi+.17+sin(t*.06+fi*2.1)*.05), fract(.11*fi+.09+cos(t*.05+fi)*.04));
   vec2 dp=(p-c)*vec2(1.0,1.35); float d=dot(dp,dp);
   float r=.014+.008*fi;
   float orb=smoothstep(r,r*.3,d);
   col+=vec3(1.0,.97,.85)*orb*(.07+.03*sin(t*.8+fi));
 }
 for(int i=0;i<9;i++){
   float fi=float(i);
   vec2 s=vec2(hash(vec2(fi,7.3)),hash(vec2(fi,3.1))*.78+.06);
   float tw=pow(max(0.,sin(t*(.5+hash(vec2(fi,1.0)))+fi*1.7)),18.0);
   vec2 d=(p-s)*vec2(1.0,1.7); float gl=exp(-dot(d,d)*2400.0);
   col+=vec3(1.0,.98,.86)*gl*tw*1.3;
 }
 col+=(hash(uv*vec2(1200.,900.)+fract(t)*70.)-.5)*.012;
 gl_FragColor=vec4(col,1.0);
}`;
  function sh(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; } return s; }
  const v = sh(gl.VERTEX_SHADER, vs), f = sh(gl.FRAGMENT_SHADER, fs);
  if (!v || !f) return;
  const prog = gl.createProgram(); gl.attachShader(prog, v); gl.attachShader(prog, f); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(prog)); return; }
  gl.useProgram(prog);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const uRes = gl.getUniformLocation(prog, 'res'), uT = gl.getUniformLocation(prog, 't');
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const cw = Math.max(120, rect.width || phone.clientWidth || 390), chh = Math.max(240, rect.height || phone.clientHeight || 844);
    const w = Math.round(cw * dpr), h = Math.round(chh * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  resize(); addEventListener('resize', resize); setTimeout(resize, 60);
  const t0 = performance.now();
  function frame(n) {
    gl.uniform2f(uRes, canvas.width, canvas.height); gl.uniform1f(uT, (n - t0) / 1000);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();

/* ---------- toast / banner ---------- */
let toastTimer = null;
function toast(msg) {
  const t = $('#toast'); if (!t) return;
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 1900);
}
function gameToast(msg, ms = 1600) {
  const t = $('#gameToast'); if (!t) { toast(msg); return; }
  const scr = t.closest('.screen'); if (scr) scr.classList.add('toast-on');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(gameToast._t);
  /* 提示条显示期间 .toast-on 让 #hintLine 完全隐藏（不再两行文字叠压）；默认 1.6s，开局目标提示用 2.6s 便于读清目标 */
  gameToast._t = setTimeout(() => { t.classList.remove('show'); if (scr) scr.classList.remove('toast-on'); }, ms);
}
function banner(title, sub, cls = '', ms = 1500) {
  const b = $('#banner'); if (!b) return;
  b.className = 'banner ' + cls;
  b.innerHTML = `<b>${title}</b>${sub ? `<small>${sub}</small>` : ''}`;
  // 触发重排以重启动画
  void b.offsetWidth;
  b.classList.add('show');
  clearTimeout(banner._t);
  banner._t = setTimeout(() => b.classList.remove('show'), ms);
}

/* ================================================================
 *  界面渲染：登录 / 首页 / 冒险地图 / 我的 / 开局预览 / 各类弹层
 * ================================================================ */
const GEM_COLORS = ['#ffb01f', '#ff4f8a', '#35c97a', '#3f9bff', '#9a6bff', '#22c4d6'];

function topbar() {
  const id = currentLevelId(), ch = chapterOf(id);
  return `<header class="topbar">
    <div class="mini-avatar">${mascotSVG()}</div>
    <div class="who"><b>${esc(P.name || '时间旅人')}</b><span>★ ${totalStars()} / ${MAX_STARS} · ${esc(ch.short)} ${esc(ch.name)}</span></div>
    <div class="pill coin"><span class="star-coin">★</span><b>${fmt(P.coins)}</b></div>
    <button class="round-btn" data-act="help" aria-label="玩法手册">${I.help}</button>
    <button class="round-btn" data-act="settings" aria-label="声音与设置">${I.gear}</button>
  </header>`;
}
function tabbar(active) {
  const tabs = [['home', '王国', I.home], ['map', '冒险', I.map], ['profile', '我的', I.user]];
  return `<nav class="tabbar" aria-label="主导航">${tabs.map(([k, label, ic]) => `<button class="${active === k ? 'active' : ''}" data-jump="${k}"><span class="tb-ic">${ic}</span><span>${label}</span></button>`).join('')}</nav>`;
}

function renderLogin() {
  return `<section class="screen login">
    <div class="login-top">
      <img class="app-icon" src="assets/app-icon.png" alt="倒带三消" onerror="this.style.visibility='hidden'">
      <h1 class="game-title">倒带三消</h1>
      <div class="game-sub">REWIND MATCH</div>
    </div>
    <div class="login-card">
      <div class="login-welcome">${mascotSVG()}<div><h3>欢迎来到时光王国</h3><p>45 关冒险 · 5 大章节 · 倒带改写你的时间线</p></div></div>
      <label class="field"><span class="field-ic">${I.user}</span><input id="loginName" maxlength="16" placeholder="你的昵称（选填）" value="${esc(P.name)}" autocomplete="off"></label>
      <label class="field"><span class="field-ic">${I.mail}</span><input id="loginEmail" maxlength="40" inputmode="email" placeholder="邮箱（选填，仅保存在本机）" value="${esc(P.email)}" autocomplete="off"></label>
      <button class="btn-gold" data-act="login"><span>开始旅程</span><i class="tri"></i></button>
      <div class="login-foot">🔒 无需联网 · 进度只保存在本机浏览器</div>
    </div>
    <div class="login-tip">原创程序化 BGM · 首次点击后自动响起，可在设置中分别开关</div>
  </section>`;
}

function renderHome() {
  const id = currentLevelId(), info = levelAt(id), ch = chapterOf(id), st = starsOf(id);
  const cleared = clearedCount();
  return `<section class="screen home">
    ${topbar()}
    <div class="hero-card">
      <img src="assets/palace-clean.png" alt="时光王国">
      <div class="hero-veil">
        <span class="hero-tag">${esc(ch.short)} · ${esc(ch.name)}</span>
        <b>时光王国</b>
        <small>已通过 ${cleared} / ${LEVELS.length} 关 · ★ ${totalStars()} / ${MAX_STARS}</small>
      </div>
    </div>
    <div class="continue-card">
      <div class="lvl-badge"><small>第</small><b>${id}</b><small>关</small></div>
      <div class="continue-info">
        <div class="eyebrow">${cleared === 0 ? '从这里开始冒险' : (st ? `继续旅程 · 本关已获 ${st} 星` : '下一站等你挑战')}</div>
        <h2>${esc(info.name)}</h2>
        <div class="continue-meta">目标 ${fmt(info.target)} 分 · ${info.moves} 步 · 锁 ${info.lockCount} · 晶体 ${info.crystalCount}</div>
      </div>
      <div class="rhythm-mini"><b>${info.sand} 时砂</b><span>★★★</span></div>
      <button class="btn-gold continue-btn" data-act="continue"><span>继续 · 第 ${id} 关</span>${I.ar}</button>
    </div>
    <div class="home-tiles">
      <button class="tile teach" data-act="tutorial"><span class="tile-ic">${I.play}</span><div><b>新手教学</b><small>5 步学会特殊棋子与倒带</small></div></button>
      <button class="tile help" data-act="help"><span class="tile-ic">${I.help}</span><div><b>玩法手册</b><small>特殊棋子 · 9 种组合技 · 目标</small></div></button>
    </div>
    ${tabbar('home')}
  </section>`;
}

function mapNodeHTML(l) {
  const cur = currentLevelId(), ch = chapterOf(l.id), st = starsOf(l.id), lock = !unlocked(l.id), isCur = l.id === cur;
  const cls = `map-node${ch.id % 2 === 0 ? ' right' : ''}${isCur ? ' current' : ''}${lock ? ' locked' : ''}${st > 0 && !isCur ? ' done' : ''}`;
  return `<button class="${cls}" data-node="${l.id}" aria-label="第 ${l.id} 关 ${esc(l.name)}${lock ? ' 未解锁' : ''}">
    <span class="node-circle"><b>${lock ? '🔒' : (st > 0 && !isCur ? '✓' : l.id)}</b><small>${st > 0 && !isCur ? '★'.repeat(st) : esc(ch.short)}</small>${isCur ? `<i class="check">${I.play}</i>` : ''}</span>
    <span class="node-label">${esc(l.name)}</span>
    ${isCur ? '<em class="cur-tag">当前挑战</em>' : `<span class="node-stars">${'★'.repeat(st)}${st < 3 ? `<span class="off">${'★'.repeat(3 - st)}</span>` : ''}</span>`}
  </button>`;
}
function renderMap() {
  const cur = currentLevelId();
  const body = CHAPTERS.map(ch => {
    const list = LEVELS.filter(l => l.id >= ch.from && l.id <= ch.to);
    const starSum = list.reduce((s, l) => s + starsOf(l.id), 0);
    const open = P.level >= ch.from;
    return `<div class="chapter-banner" style="--c:${ch.color};--d:${ch.dark}">
        <div class="cb-main"><small>${open ? `第 ${ch.from}–${ch.to} 关` : '尚未解锁'}</small><b>${esc(ch.short)} · ${esc(ch.name)}</b><span>${esc(ch.sub || '')}</span></div>
        <div class="cb-stars">★ ${starSum} / ${list.length * 3}</div>
      </div>${list.map(mapNodeHTML).join('')}`;
  }).join('');
  return `<section class="screen map">
    <div class="map-head">
      <div><h2>冒险地图</h2><p>已通过 ${clearedCount()} / ${LEVELS.length} 关 · 第 ${cur} 关 · ★ ${totalStars()} / ${MAX_STARS}</p></div>
      <div class="pill coin"><span class="star-coin">★</span><b>${fmt(P.coins)}</b></div>
    </div>
    <button class="tutorial-bar" data-act="tutorial">${mascotSVG()}<div><b>新手教学<em>5 步</em></b><small>特殊棋子怎么生成 · 倒带怎么用 · 裂缝为何会冻结时间</small></div><span class="go">${I.ar}</span></button>
    <div class="map-scroll" id="mapScroll"><div class="map-list">${body}</div></div>
    ${tabbar('map')}
  </section>`;
}

function switchRow(key, title, desc) {
  const on = !!P[key];
  return `<div class="set-row"><div><b>${title}</b><small>${desc}</small></div><button class="switch ${on ? 'on' : ''}" data-toggle="${key}" role="switch" aria-checked="${on}" aria-label="${title}"></button></div>`;
}
function renderProfile() {
  const st = P.stats, winRate = st.games ? Math.round(st.wins / st.games * 100) : 0;
  const pct = Math.min(100, Math.round(totalStars() / MAX_STARS * 100));
  const rank = totalStars() >= MAX_STARS ? '时之领主' : pct >= 60 ? '时间掌控者' : pct >= 25 ? '时空旅人' : '见习旅人';
  return `<section class="screen profile">
    <header class="topbar">
      <div class="mini-avatar">${mascotSVG()}</div>
      <div class="who"><b>${esc(P.name || '时间旅人')}</b><span>时光档案 · 已通过 ${clearedCount()} / ${LEVELS.length} 关</span></div>
      <div class="pill coin"><span class="star-coin">★</span><b>${fmt(P.coins)}</b></div>
    </header>
    <div class="login-card profile-card">
      <div class="login-welcome">${mascotSVG()}<div><h3>${rank}</h3><p>“倒带不是后悔，而是把每一步走得更好。”</p></div></div>
      <div class="pg-stats">
        <div class="stat"><i>◎</i><b>${st.games}</b><span>对局次数</span></div>
        <div class="stat"><i>★</i><b>${winRate}%</b><span>通关率</span></div>
        <div class="stat"><i>◀◀</i><b>${st.rewinds}</b><span>倒带次数</span></div>
        <div class="stat"><i>✦</i><b>${st.bestChain}</b><span>最高连锁</span></div>
      </div>
    </div>
    <div class="aura-card profile-aura">
      <div class="aura-top"><span class="aura-ic">★</span><div><b>星光等级</b><small>已收集 ${totalStars()} / ${MAX_STARS} 颗星</small></div><span class="pct">${pct}%</span></div>
      <div class="aura-bar"><i style="width:${pct}%"></i></div>
      <p>历史最高分 ${fmt(st.bestScore)} · 最佳通关 ${st.bestStars || 0} 星${P.email ? ` · ${esc(P.email)}` : ''}</p>
    </div>
    <div class="login-card profile-card profile-settings">
      ${switchRow('music', '背景音乐', '首页与对局的原创程序化 BGM')}
      ${switchRow('sound', '音效', '消除、连锁、道具与 UI 音效')}
      ${switchRow('haptics', '触感反馈', '支持震动的设备上提供轻微震动')}
      <div class="sheet-actions profile-actions">
        <button class="btn-ghost" data-act="help">玩法手册</button>
        <button class="btn-ghost" data-act="tutorial">新手教学</button>
      </div>
      <button class="link-btn danger" data-act="reset-progress">清除存档并重置进度</button>
    </div>
    ${tabbar('profile')}
  </section>`;
}

function difficultyOf(l) {
  if (l.id <= 9) return l.id <= 3 ? '入门教学' : '启蒙';
  if (l.id <= 18) return '轻松';
  if (l.id <= 27) return '进阶';
  if (l.id <= 36) return '挑战';
  return '大师';
}
function renderPreGame(id) {
  const l = levelAt(id), ch = chapterOf(id), st = starsOf(id);
  const tip = l.desc || '滑动交换相邻宝石，连成三个同色即可消除。';
  const aura = Math.round(st / 3 * 100);
  return `<section class="screen pregame instant">
    <div class="pg-top">
      <button class="close-btn" data-act="close-pg" aria-label="返回">‹</button>
      <div class="pg-title"><small>第 ${id} 关 / 共 ${LEVELS.length} 关 · ${difficultyOf(l)}</small><b>${esc(ch.short)} · ${esc(ch.name)}</b></div>
      <div class="pill coin"><span class="star-coin">★</span><b>${fmt(P.coins)}</b></div>
    </div>
    <div class="pg-sheet">
      <div class="pg-scroll">
        <div class="pg-head">
          <div class="pg-badge"><small>第 ${id} 关</small><b>${id}</b></div>
          <div><h2>${esc(l.name)}</h2><p>${esc(ch.title || chapterTitle(ch))} · 难度 ${difficultyOf(l)}</p></div>
        </div>
        <div class="pg-stats">
          <div class="stat"><i>◎</i><b>${fmt(l.target)}</b><span>目标分</span></div>
          <div class="stat"><i>⇄</i><b>${l.moves}</b><span>可用步数</span></div>
          <div class="stat"><i>⧗</i><b>${l.lockCount}</b><span>时间锁</span></div>
          <div class="stat"><i>◈</i><b>${l.crystalCount}</b><span>晶体</span></div>
        </div>
        <div class="tip-strip"><i>✦</i><span>${esc(tip)}</span></div>
        <div class="aura-card">
          <div class="aura-top"><span class="aura-ic">★</span><div><b>本关星级</b><small>${st ? `已获 ${'★'.repeat(st)}${'☆'.repeat(3 - st)}` : '尚未通关，等你点亮'}</small></div><span class="pct">${aura}%</span></div>
          <div class="aura-bar"><i style="width:${aura}%"></i></div>
          <p>通关即 1 星；剩余步数 ≥ ${l.star2} 步得 2 星，≥ ${l.star3} 步得 3 星。结算同时检查目标分、时间锁与晶体。</p>
        </div>
        <div class="pg-tools-label"><span>本关道具</span><small>不消耗时砂 · 每关次数有限</small></div>
        <div class="pg-tools">
          <div class="pg-tool t-s"><span class="num">×${l.tools.shuffle}</span><span class="tk">${I.shuffle}</span><b>洗牌</b><small>重排棋子<br>不耗步数</small></div>
          <div class="pg-tool t-c"><span class="num">×${l.tools.col}</span><span class="tk">${I.col}</span><b>清列</b><small>清除整列<br>消耗 1 步</small></div>
          <div class="pg-tool t-r"><span class="num">×${l.tools.row}</span><span class="tk">${I.row}</span><b>清行</b><small>清除整行<br>消耗 1 步</small></div>
        </div>
        <div class="reward-strip">💰 首通奖励：最高 ${STAR_BONUS * 3} 金币（每星 +${STAR_BONUS}） · 重复挑战按星数返还 ${REPLAY_REWARD(1)}–${REPLAY_REWARD(3)} 金币</div>
      </div>
      <div class="pg-cta"><button class="btn-gold" data-act="start-level"><span>开始挑战</span><i class="tri"></i></button></div>
    </div>
  </section>`;
}

/* ---------- 弹层内容 ---------- */
function helpHTML() {
  const secs = [
    ['交换与消除', '滑动或点选相邻宝石完成交换，横竖连成 3 个及以上同色宝石即可消除。每次有效交换消耗 1 步；没有可消除的交换会轻微抖动并扣回。'],
    ['倒带 · 核心玩法', '点「倒带」消耗 1 枚时砂回到上一步：棋盘、分数、步数与晶体全部还原。倒带本身不消耗步数，但冻结期间与结算后不能倒带。'],
    ['时间裂缝', '倒带会在退回的棋子上留下裂缝；连续倒带次数越多一次新增的裂缝越多（最多 3 枚）。连倒后暂停一回合，连锁计数会重新开始。'],
    ['冻结时间', '消除带裂缝的宝石后，时间冻结 3 秒：期间任意交换相邻宝石都不消耗步数、不推进倒计时锁，但无法倒带、无法使用道具，也不能主动引爆特殊棋子或触发组合技（普通三消自然连锁仍会引爆）。冻结期间每再消除一波裂缝宝石，就再叠加 3 秒；冻结结束时统一判定胜负。'],
    ['时间锁 · 路障', '锁块占格且不能交换。消除它上下左右的棋子各震裂 1 点；被火箭、TNT、螺旋桨、光球或塌缩直接命中一次造成 2 点伤害。1 级锁需 2 点、2 级锁需 4 点伤害才会破碎。'],
    ['倒计时锁', '带红环与数字的锁每完成一次有效交换倒计时 −1，归零后化为带裂缝的普通宝石，消除它同样能触发时间冻结。'],
    ['特殊棋子 · 生成', '四连直线 → 火箭（横向四连清整行，竖向四连清整列）；L/T 形交叉 → TNT（炸 5×5）；2×2 方块 → 螺旋桨（飞向相邻目标炸 3×3，优先时间锁附近的棋子）；五连直线 → 光球。每生成一枚特殊棋子补 1 枚时砂（上限 9）。'],
    ['引爆与互换', '再点一次特殊棋子即可原地引爆（消耗 1 步）；把特殊棋子拖到相邻特殊棋子上触发组合技（消耗 1 步并额外补 1 枚时砂）；光球与普通宝石交换会清除该颜色全部普通宝石（消耗 1 步，额外 +80 组合奖励）。冻结期间以上主动操作都会被拦截，只能进行普通交换。'],
    ['9 种组合技', '① 光球+光球 → 时空奇点：清空全盘；② 光球+特殊棋子 → 光球共鸣：把最多的颜色变成该特殊棋子并连锁引爆；③ 火箭+火箭 → 十字爆破；④ TNT+TNT → 双重震爆；⑤ 螺旋桨+螺旋桨 → 双旋风暴；⑥ 火箭+TNT → 轨道轰炸；⑦ 螺旋桨+火箭 → 搭载火箭·十字风暴；⑧ 螺旋桨+TNT → 搭载 TNT·轰炸风暴；⑨ 光球+普通宝石 → 光能汲取：清除该颜色全部普通宝石（+80 分）。'],
    ['目标与星级', '每关需同时完成三件事：达到目标分、震碎全部时间锁、收集全部晶体。通关即得 1 星；剩余步数 ≥ 2 星阈值得 2 星，≥ 3 星阈值得 3 星。结算面板会逐项核对目标。'],
    ['时砂 · 倒带资源', '时砂是倒带的本钱：生成特殊棋子 +1，每收集 1 颗晶体额外 +1（上限 9）；倒带一次消耗 1。时砂不足或没有上一步时无法倒带。'],
    ['道具', '洗牌：重排全部棋子，不消耗步数；清列 / 清行：点选一列或一行整列清除，消耗 1 步。每个道具每关次数有限，用完后按钮变灰。'],
    ['晶体目标', '蓝白晶体镶在棋盘格上，消除它所在位置的宝石（含爆破、清列、清行覆盖）即可收集，每颗额外 +60 分并补充 1 枚时砂。全部收集才能通关。'],
    ['声音与进度', '原创 BGM 在首次点击 / 按键后启动：首页与地图是柔和的主题曲，对局切换为更轻快的节奏。音乐、音效、触感可在「我的」或暂停面板分别开关并自动保存；关卡进度、金币与最高纪录保存在本机。'],
  ];
  return `<button class="sheet-x" data-overlay-close aria-label="关闭">×</button>
    <div class="sheet"><div class="kicker">PLAYBOOK</div><h2>玩法手册</h2><p class="sub">从交换到倒带，从特殊棋子到 9 种组合技，一页看懂《倒带三消》。</p>
    ${secs.map(([t, d], k) => `<div class="info-sec"><span class="info-num">${k + 1}</span><div><b>${t}</b><p>${d}</p></div></div>`).join('')}
    <div class="sheet-actions"><button class="btn-gold" data-overlay-close><span>知道了</span></button></div></div>`;
}

function tutorialHTML() {
  const steps = [
    ['滑动交换，三个同色消除', '按住一颗宝石拖到相邻格（或先点它再点相邻格）。横竖三连即可消除并得分，每次有效交换消耗 1 步。'],
    ['特殊棋子 · 四连与 2×2', '横向四连生成清整行的火箭，纵向四连生成清整列的火箭；2×2 生成追踪目标的螺旋桨；L/T 交叉生成 5×5 的 TNT；五连生成光球。生成特殊棋子会补 1 枚时砂。'],
    ['倒带是资源，不是撤销键', '时砂就是你的“时间预算”：倒带一次消耗 1 枚，把棋盘、分数、步数、晶体一起退回上一步。特殊棋子生成与收集晶体会补充时砂，每关时砂有限，所以要想清楚再倒带。'],
    ['裂缝会让时间冻结', '倒带会在退回的宝石上留下裂缝。消除带裂缝的宝石 → 时间冻结 3 秒：这段时间交换不耗步数、倒计时锁也停摆。冻结中不能倒带，但继续消除裂缝可叠加冻结时长——这就是冲高分与三星的关键连招。'],
    ['引爆、组合技与目标', '再点一次特殊棋子可直接引爆；把两枚特殊棋子拖到一起可触发专属组合技（如火箭+火箭的十字爆破、双光球的时空奇点）。每关必须同时完成：目标分、震碎全部时间锁、收集全部晶体。'],
  ];
  return `<button class="sheet-x" data-overlay-close aria-label="关闭">×</button>
    <div class="sheet tutorial-sheet"><div class="kicker">HOW TO PLAY</div><h2>新手教学</h2><p class="sub">跟着嘀嗒用 5 步掌握《倒带三消》的时间玩法。</p>
    ${steps.map(([t, d], k) => `<div class="info-sec"><span class="info-num">${k + 1}</span><div><b>${t}</b><p>${d}</p></div></div>`).join('')}
    <div class="coach">${mascotSVG()}<div><b>嘀嗒的提醒</b><p>遇到时间锁别硬碰——在它旁边消除，或用火箭 / TNT / 螺旋桨的范围伤害一次打掉 2 点耐久。</p></div></div>
    <div class="sheet-actions"><button class="btn-ghost" data-overlay-close>稍后再看</button><button class="btn-gold" data-act="tutorial-go"><span>去冒险</span><i class="tri"></i></button></div></div>`;
}

function settingsHTML() {
  return `<button class="sheet-x" data-overlay-close aria-label="关闭">×</button>
    <div class="sheet"><div class="kicker">SETTINGS</div><h2>声音与设置</h2><p class="sub">音乐与音效独立开关，修改立即生效并自动保存到本机。</p>
      ${switchRow('music', '背景音乐', '原创程序化 WebAudio BGM：首页主题与对局氛围自动切换')}
      ${switchRow('sound', '音效', '交换、连锁升调消除、特殊棋子、道具、胜负与 UI 音效')}
      ${switchRow('haptics', '触感反馈', '支持的移动设备上提供轻微震动')}
      <div class="coach">${mascotSVG()}<div><b>嘀嗒的小贴士</b><p>浏览器不允许网页自动播放声音，所以 BGM 会在你第一次点击或按键后才响起；之后每次进入游戏都会按你的开关设置播放。</p></div></div>
      <div class="sheet-actions"><button class="btn-gold" data-overlay-close><span>完成</span></button></div>
    </div>`;
}

function pauseHTML() {
  const id = (G && G.levelId) || currentLevelId(), l = levelAt(id);
  return `<button class="sheet-x" data-overlay-close aria-label="继续游戏">×</button>
    <div class="sheet"><div class="kicker">PAUSED</div><h2>暂停一下</h2><p class="sub">第 ${id} 关 · ${esc(l.name)} — 倒带的每一次选择，都算数。</p>
      ${switchRow('music', '背景音乐', '原创程序化 BGM，可随时开关')}
      ${switchRow('sound', '音效', '消除、道具与 UI 音效')}
      ${switchRow('haptics', '触感反馈', '轻微震动反馈')}
      <div class="sheet-actions"><button class="btn-ghost" data-act="replay">重新开始</button><button class="btn-gold" data-act="resume"><span>继续挑战</span><i class="tri"></i></button></div>
      <div class="sheet-actions"><button class="btn-ghost" data-act="to-map">回到地图</button></div>
      <div class="result-tip">提示：暂停时计时与冻结时间都会停住；按 Esc 或点右上角 × 也可继续。</div>
    </div>`;
}

/* ================================================================
 *  对局引擎
 * ================================================================ */
const FREEZE_MS = 3000;      // 每裂开一次，时间冻结 3 秒（可叠加）
const REWIND_SAND_TIP = '每关时砂有限：生成特殊棋子 / 收集晶体可补充';
const SP_COLOR = { rocket: '#ff8a5c', tnt: '#ffb020', propeller: '#4fb7ff', light: '#b388ff' };

let G = null;                 // 当前对局；shape 由 levels.js 的 applyWave 决定

const idxAt = (r, c) => r * 8 + c;
const inside = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
const adjacent = (a, b) => (Math.abs(a - b) === 1 && Math.floor(a / 8) === Math.floor(b / 8)) || Math.abs(a - b) === 8;
const locksLeft = () => (G ? G.cells.reduce((n, c) => n + (c && c.lockHP > 0 ? 1 : 0), 0) : 0);
const isFrozen = () => !!(G && G.frozenUntil && now() < G.frozenUntil);
const freezeLeft = () => (G && G.frozenUntil ? Math.max(0, G.frozenUntil - now()) : 0);
const GEM_COLOR = ['#ffb01f', '#ff4f8a', '#35c97a', '#3f9bff', '#9a6bff', '#22c4d6'];

/* ---------- 棋盘渲染 ---------- */
function cellInner(c) {
  if (!c) return '';
  let h = '';
  if (c.lockHP > 0) {
    h += `<svg class="lock-svg" viewBox="0 0 100 100"><use href="#ic-lock"/></svg>`;
    if (c.lockTimer > 0) h += `<span class="lock-num">${c.lockTimer}</span>`;
    h += `<span class="lock-hp">${'<i></i>'.repeat(c.lockHP)}</span>`;
    return h;
  }
  if (c.special) h += `<span class="sp-aura"></span><span class="gem special-piece sp-${c.special}${c.special === 'rocket' && c.dir === 'v' ? ' vert' : ''}">${specialSVG(c.special)}</span>`;
  else h += `<span class="gem"><svg viewBox="0 0 100 100"><use href="#gem-${c.type}"/></svg></span>`;
  if (c.cracked) h += `<span class="crack"><i></i><i></i><i></i></span>`;
  return h;
}
function renderBoard(opts = {}) {
  const board = $('#board'); if (!board || !G) return;
  const drop = !!opts.drop;
  board.innerHTML = G.cells.map((c, i) => {
    const r = Math.floor(i / 8);
    let cls = 'cell';
    if (!c) cls += ' empty';
    else {
      if (c.lockHP > 0) cls += ' locked' + (c.lockTimer > 0 ? ' timed' : '');
      if (c.special && c.lockHP <= 0) cls += ' has-special sp-' + c.special;
      if (c.cracked) cls += ' has-crack';
    }
    if (i === G.selected) cls += ' selected';
    if (drop) cls += ' drop';
    const d = drop ? (r + ((i * 7) % 8) * 0.35) : 0;
    return `<div class="${cls}" data-i="${i}" style="--d:${d.toFixed(2)}">${cellInner(c)}</div>`;
  }).join('');
  const mode = G.toolMode || '';
  board.classList.toggle('tool-mode', !!mode);
  board.dataset.tool = mode;
}
function shakeCell(i) {
  const board = $('#board'); if (!board || !board.children[i]) return;
  const el = board.children[i];
  el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
  setTimeout(() => el && el.classList.remove('shake'), 300);
}
function floatAt(i, text, big = false) {
  const fx = $('#fx'); if (!fx || i == null) return;
  const r = Math.floor(i / 8), c = i % 8;
  const el = document.createElement('div');
  el.className = 'float-txt' + (big ? ' big' : '');
  el.textContent = text;
  el.style.left = ((c + 0.5) * 12.5) + '%';
  el.style.top = ((r + 0.32) * 12.5) + '%';
  fx.appendChild(el);
  setTimeout(() => el.remove(), 1100);
}

/* 清除位置上的彩色火花 */
function emitSparks(list, chain) {
  const fx = $('#fx'); if (!fx) return;
  const seen = new Set();
  list.forEach(i => {
    if (i == null || seen.has(i)) return; seen.add(i);
    const c = G && G.cells[i]; if (!c) return;
    const col = c.lockHP > 0 ? '#ffd97a' : (c.special ? SP_COLOR[c.special] : GEM_COLOR[c.type]);
    const r = Math.floor(i / 8), cc = i % 8;
    const n = Math.min(7, 3 + (chain || 1));
    for (let k = 0; k < n; k++) {
      const ang = Math.random() * Math.PI * 2, dist = 10 + Math.random() * 22;
      const el = document.createElement('i');
      el.className = 'spark';
      el.style.left = ((cc + 0.5) * 12.5) + '%';
      el.style.top = ((r + 0.5) * 12.5) + '%';
      el.style.background = col;
      el.style.setProperty('--dx', (Math.cos(ang) * dist).toFixed(1) + 'px');
      el.style.setProperty('--dy', (Math.sin(ang) * dist).toFixed(1) + 'px');
      el.style.width = el.style.height = (4 + Math.random() * 5).toFixed(1) + 'px';
      fx.appendChild(el);
      setTimeout(() => el.remove(), 720);
    }
  });
}

/* ---------- 输入：点击 / 滑动 ---------- */
let dragState = null;
function clearToolHover() {
  const board = $('#board'); if (!board) return;
  for (const el of board.children) el.classList.remove('tool-hover', 'tool-pick');
}
function highlightToolCells(i) {
  const board = $('#board'); if (!board || !G || !G.toolMode || !G.cells[i]) return;
  const r = Math.floor(i / 8), c = i % 8;
  for (let k = 0; k < 64; k++) {
    const el = board.children[k]; if (!el) continue;
    const kr = Math.floor(k / 8), kc = k % 8;
    const on = G.toolMode === 'row' ? kr === r : kc === c;
    el.classList.toggle('tool-hover', on);
    el.classList.toggle('tool-pick', k === i);
  }
}
function attachBoard() {
  const board = $('#board'); if (!board) return;
  board.onpointerdown = e => {
    if (!G || G.busy || G.ended || G.paused || G.rewinding || state.overlay) return;
    const cell = e.target.closest && e.target.closest('.cell'); if (!cell) return;
    const i = parseInt(cell.dataset.i, 10);
    if (!(i >= 0 && i < 64)) return;
    if (G.toolMode) { e.preventDefault(); executeLineTool(i); return; }
    const c = G.cells[i];
    if (!c || c.lockHP > 0) {
      dragState = null;
      shakeCell(i); sfx('bad');
      gameToast(c && c.lockHP > 0 ? '时间锁无法交换 · 在它旁边消除或用爆破震碎' : '这里没有棋子');
      return;
    }
    dragState = { i, x: e.clientX, y: e.clientY, moved: false };
    try { board.setPointerCapture && board.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  };
  board.onpointermove = e => {
    if (G && G.toolMode && !G.busy && !G.ended) {
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const target = el && el.closest ? el.closest('.cell') : null;
      if (target && target.dataset.i != null) highlightToolCells(parseInt(target.dataset.i, 10));
    }
    if (!dragState) return;
    const dx = e.clientX - dragState.x, dy = e.clientY - dragState.y;
    if (!dragState.moved && Math.hypot(dx, dy) > 12) {
      dragState.moved = true;
      const di = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : -1) : (dy > 0 ? 8 : -8);
      const a = dragState.i, b = a + di;
      const ok = Math.abs(di) === 1 ? Math.floor(a / 8) === Math.floor(b / 8) : (b >= 0 && b < 64);
      dragState = null;
      if (!ok || !G || G.busy || G.ended || G.paused) return;
      const cb = G.cells[b];
      if (!cb || cb.lockHP > 0) {
        shakeCell(a); sfx('bad');
        gameToast('时间锁挡路，换个方向试试');
        return;
      }
      G.selected = null;
      attemptSwap(a, b);
    }
  };
  const finish = e => {
    const d = dragState; dragState = null;
    if (!d || d.moved || e.type === 'pointercancel') return;
    handleTap(d.i);
  };
  board.onpointerup = finish;
  board.onpointercancel = finish;
  board.onpointerleave = e => { if (!dragState && G && G.toolMode) clearToolHover(); };
}
function handleTap(i) {
  if (!G || G.busy || G.ended || G.paused || G.rewinding || state.overlay) return;
  if (G.toolMode) { executeLineTool(i); return; }
  const c = G.cells[i]; if (!c) return;
  if (c.lockHP > 0) { shakeCell(i); sfx('bad'); gameToast('时间锁无法交换 · 在它旁边消除或用爆破震碎'); return; }
  if (G.selected == null) { G.selected = i; renderBoard(); sfx('swap'); return; }
  if (G.selected === i) {
    if (c.special) { G.selected = null; renderBoard(); detonateAt(i); }
    else { G.selected = null; renderBoard(); sfx('close'); }
    return;
  }
  const a = G.selected, b = i;
  if (adjacent(a, b)) { G.selected = null; attemptSwap(a, b); }
  else { G.selected = i; renderBoard(); sfx('swap'); }
}

/* ---------- 特效 ---------- */
function cellRect(i) {
  const fx = $('#fx'), board = $('#board');
  if (!fx || !board || !board.children[i]) return null;
  const f = fx.getBoundingClientRect(), r = board.children[i].getBoundingClientRect();
  const s = fx.offsetWidth ? f.width / fx.offsetWidth : 1;
  return { x: (r.left - f.left) / s, y: (r.top - f.top) / s, w: r.width / s, h: r.height / s, cx: (r.left - f.left + r.width / 2) / s, cy: (r.top - f.top + r.height / 2) / s };
}
function fxBeam(idx, dir) {
  const fx = $('#fx'), board = $('#board'); if (!fx || !board) return;
  const f = fx.getBoundingClientRect(), b = board.getBoundingClientRect();
  const s = fx.offsetWidth ? f.width / fx.offsetWidth : 1;
  const bx = (b.left - f.left) / s, by = (b.top - f.top) / s, bw = b.width / s, bh = b.height / s;
  const cr = cellRect(idx); if (!cr) return;
  const el = document.createElement('div'); el.className = 'fx-beam ' + (dir === 'v' ? 'v' : 'h');
  if (dir === 'v') { el.style.left = (cr.cx - 6) + 'px'; el.style.top = (by + 4) + 'px'; el.style.width = '12px'; el.style.height = (bh - 8) + 'px'; }
  else { el.style.left = (bx + 4) + 'px'; el.style.top = (cr.cy - 6) + 'px'; el.style.width = (bw - 8) + 'px'; el.style.height = '12px'; }
  fx.appendChild(el); setTimeout(() => el.remove(), 640);
}
function fxBurst(idx, kind = 'tnt') {
  const fx = $('#fx'); const cr = cellRect(idx); if (!fx || !cr) return;
  const size = cr.w * (kind === 'whirl' ? 2.1 : 2.9);
  const el = document.createElement('div'); el.className = 'fx-boom' + (kind === 'whirl' ? ' whirl' : '');
  el.style.left = (cr.cx - size / 2) + 'px'; el.style.top = (cr.cy - size / 2) + 'px';
  el.style.width = size + 'px'; el.style.height = size + 'px';
  fx.appendChild(el); setTimeout(() => el.remove(), 680);
}
function fxLightFx(idx) {
  const fx = $('#fx'); const cr = cellRect(idx); if (!fx || !cr) return;
  const size = cr.w * 2.5;
  const el = document.createElement('div'); el.className = 'fx-light';
  el.style.left = (cr.cx - size / 2) + 'px'; el.style.top = (cr.cy - size / 2) + 'px';
  el.style.width = size + 'px'; el.style.height = size + 'px';
  fx.appendChild(el); setTimeout(() => el.remove(), 780);
}
function fxFly(from, to) {
  const fx = $('#fx'); if (!fx || from == null) return;
  const a = cellRect(from), b = cellRect(to == null ? from : to); if (!a || !b) return;
  const el = document.createElement('div'); el.className = 'fx-fly';
  el.innerHTML = specialSVG('propeller');
  el.style.left = (a.cx - 21) + 'px'; el.style.top = (a.cy - 21) + 'px';
  fx.appendChild(el);
  const dx = b.cx - a.cx, dy = b.cy - a.cy;
  try {
    el.animate([{ transform: 'translate(0,0) rotate(0deg)', opacity: 1 }, { transform: `translate(${dx}px,${dy}px) rotate(560deg)`, opacity: .92 }], { duration: 320, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' });
  } catch (err) { el.style.transform = `translate(${dx}px,${dy}px)`; }
  setTimeout(() => el.remove(), 360);
}
function fxFlash() {
  const fx = $('#fx'); if (!fx) return;
  const el = document.createElement('div'); el.className = 'fx-flash';
  fx.appendChild(el); setTimeout(() => el.remove(), 520);
}

/* ---------- 时间冻结 ---------- */
function triggerFreeze(ms = FREEZE_MS, withBanner = true) {
  if (!G || G.ended) return;
  const base = (G.frozenUntil && G.frozenUntil > now()) ? G.frozenUntil : now();
  G.frozenUntil = base + ms;
  G.stats.freezes = (G.stats.freezes || 0) + 1;
  sfx('freeze'); buzz(24);
  if (withBanner) banner('时间冻结', '交换不耗步 · 倒计时锁停摆 · 消除裂缝可延时', 'freeze', 1500);
}

/* ---------- 一波消除的播放与结算 ---------- */
async function runWave(info, res, chain, label = null) {
  if (!G || !info) return null;
  const board = $('#board');
  const { toClear, activated, effects, lockDamage } = res;
  const removable = [...toClear].filter(i => G.cells[i] && G.cells[i].lockHP <= 0);
  const cracked = removable.filter(i => G.cells[i].cracked);
  const crystalsIn = removable.filter(i => G.crystalMask.has(i));
  const willBreak = []; let willHurt = false;
  lockDamage.forEach((dmg, j) => { const lc = G.cells[j]; if (lc && lc.lockHP > 0) { if (lc.lockHP - dmg <= 0) willBreak.push(j); else willHurt = true; } });

  /* 播放画面特效（在数据变化之前） */
  if (board) removable.forEach(i => { const el = board.children[i]; if (el && el.firstChild && G.cells[i].special) el.classList.add('pop'); });
  const kinds = [];
  effects.forEach((e, k) => {
    const delay = Math.min(360, k * 45);
    if (e.kind === 'rocket') { fxBeam(e.idx, e.dir); kinds.push('rocket'); }
    else if (e.kind === 'tnt') { setTimeout(() => fxBurst(e.idx, 'tnt'), delay); kinds.push('tnt'); }
    else if (e.kind === 'light') { setTimeout(() => { fxLightFx(e.idx); fxFlash(); }, delay); kinds.push('light'); }
    else if (e.kind === 'propeller') {
      fxFly(e.idx, e.target); kinds.push('propeller');
      if (e.target != null) setTimeout(() => fxBurst(e.target, 'whirl'), 300);
    }
  });
  const uniqKinds = [...new Set(kinds)];
  uniqKinds.forEach((k, i) => setTimeout(() => sfx(k), i * 70));
  if (label && label.cls === 'combo') { sfx('combo', { level: /光球|奇点/.test(label.title) ? 3 : 2 }); buzz(34); }
  else if (effects.length) buzz(16);
  emitSparks(removable.concat(effects.filter(e => e.kind === 'propeller' && e.target != null).map(e => e.target)), chain);
  if (removable.length) sfx('match', { chain });
  if (crystalsIn.length) setTimeout(() => sfx('crystal'), 90);
  if (willBreak.length) setTimeout(() => sfx('lock'), 140); else if (willHurt) setTimeout(() => sfx('lockHit'), 120);

  /* 应用结算（计分/破锁/晶体/生成特殊棋子/重力补位） */
  const out = C.applyWave(G, info, res, chain, label, rnd);
  // 两颗特殊棋子组合/光球吞噬普通宝石时，额外回复 1 枚时砂（与关卡数值模拟一致）
  if (label && label.cls === 'combo') { G.sand = Math.min(9, G.sand + 1); out.sandGain = (out.sandGain || 0) + 1; }
  if (out.crystalsHit.length) {
    G.sand = Math.min(9, G.sand + out.crystalsHit.length);
    G.stats.crystals = (G.stats.crystals || 0) + out.crystalsHit.length;
  }

  /* 浮字 */
  const anchor = removable[0] ?? effects[0]?.idx ?? out.spawns[0]?.idx ?? 0;
  if (out.gain > 0) floatAt(anchor, '+' + fmt(out.gain), out.gain >= 320 || chain > 1);
  out.brokenAt.forEach(j => floatAt(j, '破锁 +80', true));
  if (willHurt) lockDamage.forEach((dmg, j) => { const lc = G.cells[j]; if (lc && lc.lockHP > 0) floatAt(j, '锁 −' + Math.min(2, dmg)); });
  if (out.crystalsHit.length) floatAt(out.crystalsHit[0], `晶体 +${out.crystalsHit.length} 时砂`, true);
  out.spawns.forEach(sp => { if (sp.idx !== anchor) floatAt(sp.idx, '时砂 +1'); });

  /* 横幅（优先级：组合技 > 生成特殊棋子 > 时间冻结 > 破锁 > 连锁） */
  if (label && label.title) {
    banner(esc(label.title), esc(label.sub || '') + (label.bonus ? ` · 组合奖励 +${label.bonus}` : ''), 'combo', 1500);
  } else if (out.spawns.length) {
    const names = [...new Set(out.spawns.map(s => SPECIAL_LABEL[s.special] || '特殊棋子'))].join(' + ');
    banner(names + '就绪', `再点一次引爆 · 拖到相邻特殊棋子触发组合技 · 时砂 +${out.sandGain}`, 'gold', 1350);
    sfx('propsBurst');
  } else if (cracked.length) {
    banner('时间冻结', '交换不耗步 · 倒计时锁停摆 · 消除裂缝可叠加时长', 'freeze', 1500);
  } else if (out.broken) {
    banner('时间锁破碎', `+${out.broken * 80} 分 · 剩余 ${locksLeft()} 把`, 'gold', 1100);
  } else if (chain >= 2) {
    banner('连锁消除', `好运连连 ×${chain}`, 'pink', 1000);
  }

  if (cracked.length) triggerFreeze(FREEZE_MS, false);
  G.chain = chain;
  G.stats.maxChain = Math.max(G.stats.maxChain || 1, chain);

  renderBoard({ drop: true });
  syncHUD();
  updateHint();
  await wait(cracked.length ? 340 : 300);
  return out;
}

/* ---------- 回合收尾 / 结束判定 ---------- */
async function afterTurn(wasFrozen) {
  if (!G || G.ended) return;
  G.busy = true;
  if (!wasFrozen) {
    const expired = C.tickTimedLocks(G);
    if (expired.length) {
      sfx('freeze'); buzz(14);
      gameToast('倒计时锁到期 · 化为带裂缝的宝石（消除可冻结时间）');
      renderBoard(); syncHUD(); updateHint();
    }
  }
  await wait(60);
  if (!G || G.ended) return;
  await checkTurnEnd();
  if (G && !G.ended) { G.busy = false; updateHint(); syncHUD(); }
}
async function checkTurnEnd() {
  if (!G || G.ended) return;
  const scoreOK = G.score >= G.level.target, locksOK = locksLeft() === 0, crystalsOK = G.crystalMask.size === 0;
  if (scoreOK && locksOK && crystalsOK) { endGame(true); return; }
  if (isFrozen()) return;
  if (G.movesLeft <= 0) { endGame(false); return; }
  if (!C.hasMove(G.cells)) {
    G.busy = true;
    banner('没有可行交换', '时间沙漏自动洗牌，不消耗步数', 'freeze', 1100);
    sfx('boosterShuffle');
    await wait(600);
    if (!G || G.ended) return;
    shuffleCells();
    renderBoard({ drop: true }); syncHUD();
    await wait(280);
    if (G && !G.ended) G.busy = false;
  }
}

/* ---------- 交换 ---------- */
function snapshot() {
  return { cells: G.cells.map(c => (c ? { ...c } : null)), score: G.score, movesLeft: G.movesLeft, crystalMask: new Set(G.crystalMask), sand: G.sand };
}
function cascadeLoop() {
  // 返回 Promise：反复消除直到无自动匹配
  return (async () => {
    let chain = 1;
    while (G && !G.ended) {
      const next = C.analyze(G.cells, null);
      if (!next || !next.clearSet.size) break;
      chain++;
      const r2 = C.expandBlast(G, next.clearSet, {}, rnd);
      await runWave(next, r2, chain, null);
    }
  })();
}
async function attemptSwap(a, b) {
  if (!G || G.busy || G.ended || G.paused) return;
  const ca = G.cells[a], cb = G.cells[b];
  if (!ca || !cb || ca.lockHP > 0 || cb.lockHP > 0) return;
  const frozen = isFrozen();
  G.busy = true; G.selected = null; dragState = null;
  const twoSpecial = !!(ca.special && cb.special);
  const lightNormal = !twoSpecial && ((ca.special === 'light' && !cb.special) || (cb.special === 'light' && !ca.special));

  if (twoSpecial || lightNormal) {
    if (frozen) {
      G.busy = false; sfx('bad');
      gameToast('时间冻结中，无法主动引爆或使用组合技');
      return;
    }
    const pre = snapshot();
    [G.cells[a], G.cells[b]] = [G.cells[b], G.cells[a]];
    renderBoard(); sfx('swap');
    await wait(120);
    if (!G || G.ended) { if (G) G.busy = false; return; }
    G.snap = pre; G.rewindChain = 0;
    G.movesLeft = Math.max(0, G.movesLeft - 1);
    syncHUD();
    let info, res, label = null;
    if (twoSpecial) {
      const plan = C.comboPlan(G, a, b, rnd);
      label = { title: plan.title, sub: plan.sub, bonus: plan.bonus, cls: 'combo' };
      info = { clearSet: new Set(plan.seeds), specials: [], collapse: new Set(), spawn: null };
      res = C.expandBlast(G, plan.seeds, plan.opts, rnd);
    } else {
      // 光球 + 普通棋子：光球留在交换后的位置，清除与它交换的那枚宝石的同色棋子
      const lightIdx = ca.special === 'light' ? b : a;
      const normalColor = ca.special === 'light' ? cb.type : ca.type;
      const infoLight = { clearSet: new Set([lightIdx]), specials: [], collapse: new Set(), spawn: null };
      info = infoLight;
      res = C.expandBlast(G, [lightIdx], { lightColor: normalColor }, rnd);
      label = { title: null, sub: null, bonus: 80, cls: 'lightord' };
    }
    await runWave(info, res, 1, label);
    if (!G || G.ended) return;
    await cascadeLoop();
    if (!G || G.ended) return;
    await afterTurn(false);
    return;
  }

  const pre = snapshot();
  [G.cells[a], G.cells[b]] = [G.cells[b], G.cells[a]];
  renderBoard();
  const info = C.analyze(G.cells, b);
  if (!info || !info.clearSet.size) {
    [G.cells[a], G.cells[b]] = [G.cells[b], G.cells[a]];
    renderBoard(); shakeCell(a); shakeCell(b);
    G.busy = false; sfx('bad'); buzz(10);
    gameToast('这样交换无法消除 · 换个方向试试');
    return;
  }
  G.snap = pre; G.rewindChain = 0;
  sfx('swap');
  await wait(140);
  if (!G || G.ended) { if (G) G.busy = false; return; }
  if (!frozen) G.movesLeft = Math.max(0, G.movesLeft - 1);
  syncHUD();
  const res = C.expandBlast(G, info.clearSet, {}, rnd);
  await runWave(info, res, 1, null);
  if (!G || G.ended) return;
  await cascadeLoop();
  if (!G || G.ended) return;
  await afterTurn(frozen);
}

/* ---------- 原地引爆特殊棋子 ---------- */
async function detonateAt(i) {
  if (!G || G.busy || G.ended || G.paused) return;
  if (isFrozen()) { sfx('bad'); gameToast('时间冻结中，无法主动引爆或使用组合技'); return; }
  const c = G.cells[i]; if (!c || c.lockHP > 0 || !c.special) return;
  G.busy = true; G.selected = null;
  const pre = snapshot();
  G.snap = pre; G.rewindChain = 0;
  G.movesLeft = Math.max(0, G.movesLeft - 1);
  syncHUD(); sfx('swap');
  const info = { clearSet: new Set([i]), specials: [], collapse: new Set(), spawn: null };
  const res = C.expandBlast(G, [i], {}, rnd);
  await wait(90);
  if (!G || G.ended) { if (G) G.busy = false; return; }
  await runWave(info, res, 1, null);
  if (!G || G.ended) return;
  await cascadeLoop();
  if (!G || G.ended) return;
  await afterTurn(false);
}

/* ---------- 倒带 ---------- */
function canRewind() {
  return !!(G && G.snap && !G.ended && !G.busy && !G.rewinding && !G.paused && !isFrozen() && G.sand > 0 && !state.overlay && state.screen === 'game');
}
async function doRewind() {
  if (!G || G.rewinding || G.ended || state.overlay) return;
  if (G.busy) return;
  if (isFrozen()) { sfx('bad'); gameToast('时间冻结中无法倒带 · 等解冻后再用'); return; }
  if (!G.snap) { sfx('bad'); gameToast('这一步之前没有可倒带的记录'); return; }
  if (G.sand <= 0) { sfx('bad'); gameToast('时砂不足 · 生成特殊棋子或收集晶体可补充'); return; }
  G.rewinding = true; G.busy = true; G.selected = null; G.toolMode = null; dragState = null;
  if (banner._t) clearTimeout(banner._t); const bn = $('#banner'); if (bn) bn.classList.remove('show');
  clearToolHover();
  const snap = G.snap;
  const restored = snap.cells.map(c => (c ? { ...c } : null));
  // 在"被退回"的棋子上留下裂缝：优先普通宝石，其次特殊棋子
  const touched = [];
  for (let i = 0; i < 64; i++) {
    const n0 = restored[i], c = G.cells[i];
    if (!n0 || n0.lockHP > 0) continue;
    if (!c || c.type !== n0.type || c.lockHP > 0) touched.push(i);
  }
  const normalPool = touched.filter(i => !restored[i].special && !restored[i].cracked);
  const otherPool = touched.filter(i => restored[i].special && !restored[i].cracked).concat(touched.filter(i => !restored[i].special && restored[i].cracked));
  const n = Math.min(3, 1 + G.rewindChain, normalPool.length + otherPool.length);
  for (let k = 0; k < n; k++) {
    const pool = normalPool.length ? normalPool : otherPool;
    if (!pool.length) break;
    const j = Math.floor(rnd() * pool.length);
    restored[pool.splice(j, 1)[0]].cracked = true;
  }
  G.rewindChain++;
  app.classList.add('rewinding');
  const rfx = $('#rewindFx'); if (rfx) rfx.classList.add('on');
  sfx('rewind'); buzz(30);
  await wait(470);
  if (rfx) rfx.classList.remove('on');
  app.classList.remove('rewinding');
  if (!G) return;
  G.cells = restored;
  G.score = snap.score; G.movesLeft = snap.movesLeft; G.crystalMask = new Set(snap.crystalMask);
  G.sand = Math.max(0, G.sand - 1);
  G.snap = null;
  G.stats.rewinds = (G.stats.rewinds || 0) + 1;
  P.stats.rewinds = (P.stats.rewinds || 0) + 1;
  saveProgress();
  G.busy = false; G.rewinding = false;
  renderBoard({ drop: true });
  syncHUD(); updateHint();
  sfx('rewindEnd'); buzz(16);
  banner('时间回溯', n > 0 ? `退回的棋子出现裂缝 +${n} · 消除它可冻结时间` : '已回到上一步', 'freeze', 1400);
  gameToast('已倒带 · 消耗 1 枚时砂');
}

/* ---------- 道具 ---------- */
function shuffleCells() {
  const special = [], tiles = [];
  G.cells.forEach(c => { if (c && c.lockHP <= 0) { if (c.special) special.push(c); else tiles.push(c); } });
  if (tiles.length < 2) return;
  for (let tries = 0; tries < 80; tries++) {
    for (let k = tiles.length - 1; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)); [tiles[k], tiles[j]] = [tiles[j], tiles[k]]; }
    let k = 0;
    const next = G.cells.map(c => (c && c.lockHP <= 0) ? (c.special ? c : tiles[k++]) : c);
    if (!C.quickMatch(next) && !C.has2x2(next) && C.hasMove(next)) { G.cells = next; return; }
  }
  let k = 0; G.cells = G.cells.map(c => (c && c.lockHP <= 0) ? (c.special ? c : tiles[k++]) : c);
}
async function doShuffle() {
  if (!G || G.busy || G.ended || G.paused || state.overlay) return;
  if (G.tools.shuffle <= 0) { sfx('bad'); gameToast('本关洗牌次数已用完'); return; }
  G.busy = true; G.toolMode = null; G.selected = null; dragState = null; clearToolHover();
  G.tools.shuffle--;
  shuffleCells();
  sfx('boosterShuffle'); sfx('swap');
  renderBoard({ drop: true }); syncHUD(); updateHint();
  banner('洗牌完成', '不消耗步数 · 新的可行交换已就绪', 'gold', 950);
  await wait(380);
  if (G) G.busy = false;
}
function toggleTool(mode) {
  if (!G || G.busy || G.ended || G.paused || state.overlay) return;
  if (isFrozen()) { sfx('bad'); gameToast('时间冻结中无法使用道具'); return; }
  if (G.tools[mode] <= 0) { sfx('bad'); gameToast('本关该道具已用完'); return; }
  if (G.toolMode === mode) { G.toolMode = null; clearToolHover(); renderBoard(); sfx('close'); updateHint(); syncHUD(); return; }
  G.toolMode = mode; G.selected = null; dragState = null; clearToolHover();
  renderBoard(); sfx('open'); updateHint(); syncHUD();
}
async function executeLineTool(i) {
  const mode = G.toolMode; if (!mode || !G || G.busy || G.ended) return;
  if (G.tools[mode] <= 0) { G.toolMode = null; clearToolHover(); renderBoard(); syncHUD(); return; }
  if (isFrozen()) { sfx('bad'); gameToast('时间冻结中无法使用道具'); return; }
  const pre = snapshot();
  G.tools[mode]--; G.toolMode = null; G.selected = null; dragState = null; clearToolHover();
  G.busy = true;
  G.snap = pre; G.rewindChain = 0;
  G.movesLeft = Math.max(0, G.movesLeft - 1);
  const r0 = Math.floor(i / 8), c0 = i % 8, seeds = [];
  for (let k = 0; k < 8; k++) seeds.push(mode === 'row' ? idxAt(r0, k) : idxAt(k, c0));
  clearToolHover(); renderBoard(); sfx(mode === 'row' ? 'boosterRow' : 'boosterCol'); buzz(20);
  updateHint(); syncHUD();
  const info = { clearSet: new Set(seeds), specials: [], collapse: new Set(), spawn: null };
  const res = C.expandBlast(G, seeds, {}, rnd);
  await wait(90);
  if (!G || G.ended) { if (G) G.busy = false; return; }
  await runWave(info, res, 1, null);
  if (!G || G.ended) return;
  await cascadeLoop();
  if (!G || G.ended) return;
  await afterTurn(false);
}

/* ---------- HUD / 提示 ---------- */
let hintCache = '';
function updateHint() {
  const el = $('#hintLine'); if (!el || !G) return;
  const l = G.level; let t;
  if (G.toolMode === 'col') t = '清列模式：点选任意一列清除整列（消耗 1 步）· 再点道具可取消';
  else if (G.toolMode === 'row') t = '清行模式：点选任意一行清除整行（消耗 1 步）· 再点道具可取消';
  else if (G.ended) t = '本局已结束';
  else if (isFrozen()) t = '❄ 时间冻结中：交换不耗步数、倒计时锁停摆、无法倒带';
  else {
    const need = [];
    if (G.score < l.target) need.push(`还差 ${fmt(l.target - G.score)} 分`);
    if (locksLeft() > 0) need.push(`${locksLeft()} 把时间锁`);
    if (G.crystalMask.size > 0) need.push(`${G.crystalMask.size} 颗晶体`);
    t = need.length ? `目标：${need.join(' · ')}` : '目标达成！';
    if (G.sand <= 0) t += ' ｜ 时砂耗尽';
    else if (!G.snap) t += ' ｜ 有效交换后可倒带';
    if (G.movesLeft === 0 && need.length) t = '步数用尽 · 冻结结束前达成目标仍可通关';
  }
  if (hintCache !== t) { hintCache = t; el.textContent = t; }
}
function syncHUD() {
  if (!G || state.screen !== 'game') return;
  const l = G.level;
  const set = (id, v) => { const el = document.getElementById(id); if (el && el.textContent !== String(v)) el.textContent = v; };
  set('movesLeft', G.movesLeft);
  set('scoreNow', fmt(Math.min(G.score, 999999)));
  set('targetScore', fmt(l.target));
  set('sandLeft', G.sand);
  set('lockLeft', locksLeft());
  set('crystalLeft', G.crystalMask.size);
  const bar = $('#scoreBar'); if (bar) bar.style.width = Math.min(100, G.score / l.target * 100).toFixed(1) + '%';
  const hint = $('#objHint'); if (hint) { const pct = Math.ceil(G.score / l.target * 100); hint.textContent = pct >= 100 ? '已达标 ✓' : `还差 ${Math.max(0, 100 - pct)}%`; }
  const lockPill = $('#pillLock'), crPill = $('#pillCrystal');
  if (lockPill) lockPill.classList.toggle('done', locksLeft() === 0);
  if (crPill) crPill.classList.toggle('done', G.crystalMask.size === 0);
  const mp = $('.steps-pill'); if (mp) mp.classList.toggle('low', G.movesLeft <= 3 && !isFrozen());
  const cnt = { shuffle: 'cntShuffle', col: 'cntCol', row: 'cntRow' };
  Object.keys(cnt).forEach(k => {
    set(cnt[k], G.tools[k]);
    const btn = document.querySelector(`[data-booster="${k}"]`);
    if (btn) { btn.classList.toggle('empty', G.tools[k] <= 0); btn.classList.toggle('armed', G.toolMode === k); }
  });
}

/* ---------- 结束与结算 ---------- */
function endGame(win) {
  if (!G || G.ended) return;
  G.ended = true; G.busy = true; G.selected = null; G.toolMode = null; dragState = null;
  const l = G.level, id = l.id;
  const stars = win ? META.starsFor(l, G.movesLeft) : 0;
  const prevStars = starsOf(id);
  const first = win && prevStars === 0;
  const coins = win ? (first ? stars * STAR_BONUS : REPLAY_REWARD(stars)) : 0;
  if (win) {
    P.coins += coins;
    P.stars[id] = Math.max(prevStars, stars);
    P.level = Math.max(P.level, Math.min(LEVELS.length, id + 1));
    P.tutSeen = true;
  }
  P.stats.games++; if (win) P.stats.wins++;
  P.stats.bestScore = Math.max(P.stats.bestScore || 0, G.score);
  if (win) P.stats.bestStars = Math.max(P.stats.bestStars || 0, stars);
  P.stats.crystals = (P.stats.crystals || 0) + (G.stats.crystals || 0);
  if (win) P.stats.bestChain = Math.max(P.stats.bestChain || 0, G.stats.maxChain || 1);
  saveProgress();
  state.result = {
    win, id, level: l, stars, prevStars, first, coins, score: G.score, movesLeft: G.movesLeft, target: l.target,
    scoreOK: G.score >= l.target, locksOK: locksLeft() === 0, crystalsOK: G.crystalMask.size === 0,
    lockLeft: locksLeft(), crystalLeft: G.crystalMask.size,
    rewinds: G.stats.rewinds, chain: G.stats.maxChain, crystals: G.stats.crystals,
    next: id < LEVELS.length ? id + 1 : null, sand: G.sand
  };
  G.busy = false;
  clearToolHover();
  renderBoard(); syncHUD(); updateHint();
  sfx(win ? 'win' : 'lose'); buzz(win ? 40 : 25);
  if (win) {
    for (let k = 0; k < stars; k++) setTimeout(() => { if (state.screen === 'game') sfx('star', { index: k }); }, 420 + k * 190);
  }
  setTimeout(() => {
    if (state.screen === 'game' && G && !state.overlay && G.ended) { state.overlay = 'result'; state.overlayKind = 'result'; renderOverlay(); }
  }, win ? 980 : 720);
}
function resultHTML(r) {
  const win = r.win, ch = chapterOf(r.id);
  const chip = (ok, label) => `<span class="goal-chip${ok ? '' : ' miss'}">${ok ? '✓' : '✗'} ${label}</span>`;
  const missed = [];
  if (!r.scoreOK) missed.push(`还差 ${fmt(Math.max(0, r.target - r.score))} 分`);
  if (!r.locksOK) missed.push(`${r.lockLeft} 把时间锁未震碎`);
  if (!r.crystalsOK) missed.push(`${r.crystalLeft} 颗晶体未收集`);
  let tip = '';
  if (win) {
    if (r.stars < 3) tip = `本关 ${r.stars} 星：剩余步数 ≥ ${r.level.star2} 得 2 星、≥ ${r.level.star3} 得 3 星。倒带退回上一步、冻结时间连续消除裂缝，都能帮你留住更多步数。`;
    else tip = `三星通关！剩余 ${r.movesLeft} 步 · 最高连锁 ×${r.chain || 1}。继续下一段时光旅程吧。`;
    if (!r.next) tip = '你已抵达时间尽头 —— 全部 45 关通关！可随时回到冒险地图重复挑战刷新纪录。';
  } else {
    tip = missed.length ? `未达成：${missed.join('、')}。` : '步数已用尽。';
    tip += ' 试试：优先在时间锁旁边消除；把火箭 / TNT / 螺旋桨拖到一起触发组合技范围更广；消除带裂缝的宝石冻结时间，在冻结期间零步数连消冲分。';
  }
  const nextBtn = r.next
    ? `<button class="btn-gold" data-act="next"><span>下一关 · 第 ${r.next} 关</span>${I.ar}</button>`
    : (win ? `<button class="btn-gold" data-act="next"><span>回到冒险地图</span>${I.ar}</button>` : '');
  return `<div class="sheet result-sheet">
    <div class="result-badge${win ? '' : ' lose'}">${win ? '🏆' : '⏳'}</div>
    <h2>${win ? '关卡完成！' : '差一点点！'}</h2>
    <div class="result-level">第 ${r.id} 关 · ${esc(r.level.name)} · ${esc(ch.short)} ${esc(ch.name)}</div>
    <div class="result-stars" aria-label="${r.stars} 星">${[0, 1, 2].map(i => i < r.stars ? '★' : '<span class="off">★</span>').join('')}</div>
    <div class="result-grid">
      <div class="result-stat"><small>关卡得分</small><b>${fmt(r.score)}</b></div>
      <div class="result-stat"><small>剩余步数</small><b>${r.movesLeft}</b></div>
      <div class="result-stat"><small>倒带次数</small><b>${r.rewinds}</b></div>
    </div>
    <div class="goal-chips">
      ${chip(r.scoreOK, `目标分 ${fmt(r.target)}`)}
      ${chip(r.locksOK, r.locksOK ? '时间锁全破' : `时间锁剩 ${r.lockLeft}`)}
      ${chip(r.crystalsOK, r.crystalsOK ? '晶体全收集' : `晶体剩 ${r.crystalLeft}`)}
    </div>
    ${win ? `<div class="reward-line"><span class="star-coin">★</span><b>+${r.coins}</b><small>${r.first ? `首通奖励 · ${r.stars} 星 × ${STAR_BONUS}` : `重复挑战奖励 · ${r.stars} 星`}${r.stars > r.prevStars ? ' · 新纪录！' : ''}</small></div>`
      : '<div class="result-tip lose-tip">别灰心，时间可以重来 —— 用「重新挑战」再试一次。</div>'}
    <div class="result-tip">${tip}</div>
    <div class="sheet-actions">
      ${win ? nextBtn : `<button class="btn-gold" data-act="replay"><span>重新挑战</span>${I.ar}</button>`}
    </div>
    <div class="sheet-actions">
      ${win ? `<button class="btn-ghost" data-act="replay">再玩一次</button><button class="btn-ghost" data-act="to-map">回到地图</button>` : `<button class="btn-ghost" data-act="to-map">回到地图</button><button class="btn-ghost" data-act="help">查看玩法手册</button>`}
    </div>
  </div>`;
}

/* ---------- 弹层 ---------- */
function renderOverlay() {
  const host = $('#overlay'); if (!host) return;
  if (!state.overlay) { host.style.display = 'none'; host.innerHTML = ''; return; }
  host.style.display = 'flex';
  const name = state.overlay;
  host.innerHTML = name === 'result' ? resultHTML(state.result) : name === 'help' ? helpHTML() : name === 'tutorial' ? tutorialHTML() : name === 'settings' ? settingsHTML() : name === 'pause' ? pauseHTML() : '';
  const sheet = host.querySelector('.sheet'); if (sheet) sheet.scrollTop = 0;
}
function openOverlay(name) {
  if (name === 'pause' && !(G && !G.ended && state.screen === 'game')) return;
  if (state.overlay === 'result' && name === 'pause') return;
  if (state.overlay === 'result' && name === 'result') return;
  state.overlay = name; state.overlayKind = name;
  if (name === 'pause' && G) {
    G.paused = true; G.selected = null; G.toolMode = null; dragState = null;
    G._pauseAt = now();
    if (banner._t) clearTimeout(banner._t); const bn = $('#banner'); if (bn) bn.classList.remove('show');
    clearToolHover();
  }
  renderOverlay();
  sfx('open');
}
function closeOverlay() {
  const was = state.overlay; if (!was || was === 'result') return;
  state.overlay = null; state.overlayKind = null;
  if (was === 'pause' && G) {
    if (G._pauseAt && G.frozenUntil && G.frozenUntil > G._pauseAt) G.frozenUntil += now() - G._pauseAt;
    G._pauseAt = 0; G.paused = false;
    if (state.screen === 'game') { renderBoard(); syncHUD(); updateHint(); }
  }
  if (was === 'tutorial') { P.tutSeen = true; saveProgress(); }
  if (G && state.screen === 'game') {
    if (G.ended && state.result) { state.overlay = 'result'; state.overlayKind = 'result'; }
    else if (G.paused && was !== 'pause' && state.result == null) { state.overlay = 'pause'; state.overlayKind = 'pause'; }
  }
  renderOverlay();
  sfx('close');
}

/* ---------- 对局界面骨架 ---------- */
function gameScreenHTML() {
  return `<section class="screen game instant">
    <div class="game-top">
      <button class="round-btn pause" data-act="pause" aria-label="暂停游戏">${I.pause}</button>
      <div class="steps-pill"><span>剩余步数</span><b id="movesLeft">0</b></div>
      <button class="rewind-btn off" id="rewindBtn" data-act="rewind" aria-label="倒带一步">
        <span class="rwic">${I.rewind}</span>
        <span class="rwtxt"><b>倒带</b><small><i>◈</i>时砂 ×<span id="sandLeft">0</span></small></span>
      </button>
    </div>
    <div class="objective-card">
      <div class="trophy">${I.trophy}</div>
      <div class="obj-score"><b id="scoreNow">0</b><span>/ <span id="targetScore">0</span></span></div>
      <div class="obj-hint" id="objHint"></div>
      <div class="obj-pill lock done" id="pillLock"><svg viewBox="0 0 64 64" aria-hidden="true"><use href="#ic-lock"/></svg><b id="lockLeft">0</b><small>时间锁</small></div>
      <div class="obj-pill crystal done" id="pillCrystal"><svg viewBox="0 0 64 64" aria-hidden="true"><use href="#ic-crystal"/></svg><b id="crystalLeft">0</b><small>晶体</small></div>
      <div class="score-bar"><i id="scoreBar"></i></div>
    </div>
    <div class="board-area">
      <div class="board-frame"><div class="board" id="board"></div></div>
      <div class="freeze-hud" id="freezeHud" aria-live="off">
        <div class="fh-row"><b>❄ 时间冻结中 · 本次冻结与后续消除都不耗步</b><span id="freezeNum">3.0s</span></div>
        <div class="fh-bar"><i id="freezeBar"></i></div>
      </div>
    </div>
    <div class="hint-line" id="hintLine"></div>
    <div class="booster-dock" role="group" aria-label="本关道具">
      <button class="booster b-s" data-booster="shuffle" aria-label="洗牌：重排棋子，不消耗步数">
        <span class="bico">${I.shuffle}<span class="badge-n" id="cntShuffle">0</span></span><b>洗牌</b><small>不耗步数</small>
      </button>
      <button class="booster b-c" data-booster="col" aria-label="清列：清除整列，消耗一步">
        <span class="bico">${I.col}<span class="badge-n" id="cntCol">0</span></span><b>清列</b><small>清整列 · 1 步</small>
      </button>
      <button class="booster b-r" data-booster="row" aria-label="清行：清除整行，消耗一步">
        <span class="bico">${I.row}<span class="badge-n" id="cntRow">0</span></span><b>清行</b><small>清整行 · 1 步</small>
      </button>
    </div>
    <div class="fx-layer" id="fx" aria-hidden="true"></div>
    <div class="banner" id="banner" aria-live="polite"></div>
    <div class="in-game-toast" id="gameToast" role="status"></div>
    <div class="rewind-fx" id="rewindFx" aria-hidden="true"><div class="big">◀◀ REWIND</div><div class="tag">倒带中… 正在回溯时间线</div></div>
  </section>`;
}

/* ---------- 开局 ---------- */
function startGame(id, fresh = false) {
  const l = levelAt(id);
  const reuse = !fresh && G && G.levelId === l.id && !G.ended && state.screen === 'game';
  if (!reuse) {
    G = {
      levelId: l.id, level: l, target: l.target,
      cells: C.generateCells(l, rnd),
      crystalMask: new Set((l.crystals || []).map(p => p.r * 8 + p.c)),
      movesLeft: l.moves, sand: Math.min(9, l.sand), score: 0,
      rewindChain: 0, chain: 0, selected: null,
      busy: false, ended: false, paused: false, rewinding: false,
      toolMode: null, tools: { shuffle: l.tools.shuffle, col: l.tools.col, row: l.tools.row },
      snap: null, frozenUntil: 0, pausedAt: 0,
      stats: { rewinds: 0, maxChain: 1, freezes: 0, crystals: 0 },
    };
  }
  state.screen = 'game'; state.levelId = l.id; state.preGame = null;
  state.overlay = null; state.overlayKind = null; state.result = null;
  dragState = null; freezeWas = false; hintCache = '';
  show();
  musicSync();
  const msg = `目标 ${fmt(l.target)} 分 · ${l.moves} 步${l.lockCount ? ` · 时间锁 ${l.lockCount}` : ''}${l.crystalCount ? ` · 晶体 ${l.crystalCount}` : ''}${l.sand ? ` · 时砂 ${l.sand}` : ''}`;
  setTimeout(() => { if (G && G.levelId === l.id && state.screen === 'game' && !G.ended && !state.overlay) gameToast(msg, 2600); }, 280);
  buzz(8);
}

/* ---------- 界面切换 ---------- */
function show() {
  if (!app) return;
  let html = '';
  if (state.screen === 'login') html = renderLogin();
  else if (state.screen === 'home') html = renderHome();
  else if (state.screen === 'map') html = renderMap();
  else if (state.screen === 'profile') html = renderProfile();
  else if (state.screen === 'game') html = gameScreenHTML();
  if (state.preGame != null) html += renderPreGame(state.preGame);
  html += `<div class="overlay" id="overlay" style="display:none"></div>`;
  app.innerHTML = html;
  app.classList.remove('rewinding');
  app.classList.toggle('frozen', state.screen === 'game' && isFrozen());
  $$('#jump button').forEach(b => b.classList.toggle('active', b.dataset.jump === (state.preGame != null ? 'pregame' : state.screen)));
  if (state.screen === 'game') {
    attachBoard(); renderBoard(); syncHUD(); updateHint();
  }
  if (state.screen === 'map') {
    requestAnimationFrame(() => {
      const wrap = $('#mapScroll'), cur = $('.map-node.current');
      if (!wrap || !cur) return;
      const wr = wrap.getBoundingClientRect(), cr = cur.getBoundingClientRect();
      wrap.scrollTop = Math.max(0, wrap.scrollTop + (cr.top - wr.top) - wrap.clientHeight * 0.34);
    });
  }
  renderOverlay();
  fitStage();
  musicSync();
}

/* ---------- 帧循环：冻结倒计时 HUD ---------- */
let freezeWas = false;
function updateFreezeHud(fr) {
  if (app) app.classList.toggle('frozen', fr);
  const hud = $('#freezeHud'); if (!hud) return;
  hud.classList.toggle('show', fr);
  if (fr) {
    const left = freezeLeft();
    const num = $('#freezeNum'); if (num) num.textContent = (left / 1000).toFixed(1) + 's';
    const bar = $('#freezeBar'); if (bar) bar.style.width = Math.min(100, left / FREEZE_MS * 100).toFixed(1) + '%';
  }
}
function onFreezeEnded() {
  if (!G || G.ended || state.screen !== 'game') return;
  if (G.paused) return;
  sfx('freezeEnd');
  if (!G.busy) {
    if (locksLeft() === 0 && G.score >= G.target && G.crystalMask.size === 0) { checkTurnEnd(); return; }
    if (G.movesLeft <= 0) { checkTurnEnd(); return; }
    banner('时间恢复流动', '冻结结束 · 继续冲刺目标', 'freeze', 1100);
    updateHint(); syncHUD();
  }
}
function frame() {
  if (G && state.screen === 'game' && !G.ended) {
    const fr = isFrozen() && !G.paused;
    updateFreezeHud(fr);
    if (fr) freezeWas = true;
    else if (freezeWas) { freezeWas = false; onFreezeEnded(); }
    const rb = $('#rewindBtn'); if (rb) rb.classList.toggle('off', !canRewind());
    const sb = $('#sandLeft'); if (sb && sb.textContent !== String(G.sand)) sb.textContent = G.sand;
  } else if (freezeWas) {
    freezeWas = false;
    if (app) app.classList.remove('frozen');
  }
  requestAnimationFrame(frame);
}

/* ---------- 设置 / 导航 ---------- */
function toggleSetting(key) {
  if (key === 'music') setSoundSetting('music', !P.music);
  else if (key === 'sound') setSoundSetting('sound', !P.sound);
  else if (key === 'haptics') { P.haptics = !P.haptics; saveProgress(); if (P.haptics) buzz(16); }
  document.querySelectorAll(`[data-toggle="${key}"]`).forEach(b => {
    const on = !!P[key];
    b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on));
  });
}
function go(screen) {
  if (screen === 'game') { startGame(currentLevelId(), true); return; }
  if (state.screen === 'game' && G && !G.ended) G = null;
  state.screen = screen; state.preGame = null; state.overlay = null; state.overlayKind = null; state.result = null;
  show();
  sfx('click');
}
function handleJump(key) {
  if (key === 'login') { go('login'); return; }
  if (key === 'game') { startGame(currentLevelId(), true); return; }
  if (key === 'pregame') {
    if (state.screen === 'game' && G && !G.ended) G = null;
    state.screen = state.screen === 'game' || state.screen === 'login' ? 'map' : state.screen;
    state.overlay = null; state.overlayKind = null; state.result = null;
    state.preGame = currentLevelId();
    show(); sfx('open');
    return;
  }
  if (key === 'home' || key === 'map' || key === 'profile') go(key);
}
function submitLogin() {
  const nameEl = $('#loginName'), emailEl = $('#loginEmail');
  if (nameEl) P.name = nameEl.value.trim().slice(0, 16);
  if (emailEl) P.email = emailEl.value.trim().slice(0, 40);
  P.entered = true;
  saveProgress();
  state.screen = 'home'; state.preGame = null; state.overlay = null; state.result = null;
  show();
  audioUnlock();
  sfx('click'); sfx('win', { soft: true }); buzz(12);
}
function onAction(act, el) {
  switch (act) {
    case 'login': submitLogin(); break;
    case 'continue': audioUnlock(); state.preGame = currentLevelId(); sfx('open'); show(); break;
    case 'tutorial': openOverlay('tutorial'); break;
    case 'tutorial-go':
      P.tutSeen = true; saveProgress();
      if (state.screen === 'game' && G && !G.ended) G = null;
      state.overlay = null; state.overlayKind = null; state.preGame = null; state.result = null;
      state.screen = 'map';
      show(); sfx('click');
      break;
    case 'help': openOverlay('help'); break;
    case 'settings': openOverlay('settings'); break;
    case 'close-pg': state.preGame = null; show(); sfx('close'); break;
    case 'start-level': {
      const id = state.preGame != null ? state.preGame : currentLevelId();
      state.preGame = null; state.overlay = null;
      startGame(id, true);
      break;
    }
    case 'pause': openOverlay('pause'); break;
    case 'resume': closeOverlay(); break;
    case 'rewind': doRewind(); break;
    case 'replay': {
      const id = (state.result && state.result.id) || (G && G.levelId) || currentLevelId();
      state.overlay = null; state.overlayKind = null; state.result = null;
      startGame(id, true);
      break;
    }
    case 'to-map': {
      if (G && state.screen === 'game' && !G.ended) G = null;
      state.overlay = null; state.overlayKind = null; state.result = null; state.preGame = null;
      state.screen = 'map';
      show(); sfx('close');
      break;
    }
    case 'next': {
      const r = state.result;
      state.overlay = null; state.overlayKind = null; state.result = null;
      if (r && r.win && r.next) startGame(r.next, true);
      else { if (G && state.screen === 'game' && !G.ended) G = null; state.screen = 'map'; show(); sfx('click'); }
      break;
    }
    case 'reset-progress': {
      if (!el.dataset.armed) {
        el.dataset.armed = '1';
        el.textContent = '再点一次确认清除全部存档';
        sfx('bad');
        clearTimeout(onAction._resetT);
        onAction._resetT = setTimeout(() => { if (el.isConnected) { delete el.dataset.armed; el.textContent = '清除存档并重置进度'; } }, 3500);
        return;
      }
      clearTimeout(onAction._resetT);
      const fresh = DEFAULT_PROGRESS();
      Object.keys(P).forEach(k => { delete P[k]; });
      Object.assign(P, fresh);
      saveProgress();
      G = null; state.screen = 'login'; state.preGame = null; state.overlay = null; state.overlayKind = null; state.result = null; state.levelId = null;
      applyAudioSettings();
      show();
      toast('存档已清除 · 时间线重新开始');
      break;
    }
    default: break;
  }
}

/* ---------- 全局事件委托 ---------- */
function attachGlobal() {
  document.addEventListener('click', e => {
    const t = e.target && e.target.closest ? e.target.closest('[data-act],[data-jump],[data-node],[data-booster],[data-toggle],[data-overlay-close]') : null;
    if (!t) {
      if (e.target && e.target.id === 'overlay' && state.overlay && state.overlay !== 'result') closeOverlay();
      return;
    }
    audioUnlock();
    if (t.hasAttribute('data-overlay-close')) { closeOverlay(); return; }
    if (t.dataset.toggle) { toggleSetting(t.dataset.toggle); return; }
    if (t.dataset.jump) { handleJump(t.dataset.jump); return; }
    if (t.dataset.node) {
      const id = parseInt(t.dataset.node, 10);
      if (!(id >= 1)) return;
      if (!unlocked(id)) {
        sfx('bad'); buzz(10);
        const need = Math.max(1, id - P.level);
        toast(`完成第 ${P.level} 关后解锁第 ${id} 关（还差 ${need} 关）`);
        return;
      }
      state.preGame = id; state.overlay = null; state.overlayKind = null;
      sfx('open'); show();
      return;
    }
    if (t.dataset.booster) {
      const k = t.dataset.booster;
      if (k === 'shuffle') doShuffle(); else toggleTool(k);
      return;
    }
    if (t.dataset.act) onAction(t.dataset.act, t);
  });
  document.addEventListener('input', e => {
    const el = e.target;
    if (!el || !el.id) return;
    if (el.id === 'loginName') { P.name = el.value.slice(0, 16); saveProgress(); }
    else if (el.id === 'loginEmail') { P.email = el.value.slice(0, 40); saveProgress(); }
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (state.overlay && state.overlay !== 'result') closeOverlay();
    else if (!state.overlay && state.screen === 'game' && G && !G.ended) openOverlay('pause');
  });
  // 注意：触摸端的 pointerdown 尚不构成用户激活，若在此创建 AudioContext 会触发自动播放警告；
  // 统一在 pointerup / touchend（以及 click 业务回调内的 audioUnlock）之后解锁。
  window.addEventListener('pointerup', () => audioUnlock(), { capture: true, passive: true });
  window.addEventListener('touchend', () => audioUnlock(), { capture: true, passive: true });
  window.addEventListener('keydown', () => audioUnlock(), { capture: true });
  window.addEventListener('resize', fitStage);
  window.addEventListener('orientationchange', () => setTimeout(fitStage, 240));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.screen === 'game' && G && !G.ended && !state.overlay) openOverlay('pause');
  });
}

/* ---------- 调试 / 自动化验收钩子（只暴露引用，不改变玩法逻辑） ---------- */
window.__rw = {
  get state() { return state; }, get G() { return G; }, get P() { return P; },
  C, META, LEVELS, chapterOf, startGame, show, go, attemptSwap, detonateAt, doRewind, triggerFreeze, toggleTool,
  executeLineTool, runWave, checkTurnEnd, endGame, renderBoard, syncHUD, updateHint, saveProgress,
  isFrozen, now, closeOverlay
};

/* ---------- 启动 ---------- */
function boot() {
  state.screen = (P.entered || P.name || clearedCount() > 0) ? 'home' : 'login';
  attachGlobal();
  applyAudioSettings();
  show();
  requestAnimationFrame(frame);
}
boot();
})();
