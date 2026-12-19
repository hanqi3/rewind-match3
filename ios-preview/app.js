/* ================= 倒带三消 · iOS WebGL 交互预览 ================= */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const app = $('#app');
const fmt = n => Math.round(n).toLocaleString('en-US');
const wait = ms => new Promise(r => setTimeout(r, ms));
const randType = () => Math.floor(Math.random() * 6);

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
};

const mascotSVG = `<svg class="mascot" viewBox="0 0 110 110" aria-hidden="true">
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

/* ---------- data ---------- */
const NODES = [
  { id: 6, name: '薄暮回廊', stars: 3, state: 'done', desc: '让夕阳停在钟楼前。' },
  { id: 7, name: '钟摆高台', stars: 2, state: 'done', desc: '数清钟摆的每一步。' },
  { id: 8, name: '星屑阶梯', stars: 0, state: 'current', desc: '踩着星屑往上走，记得留意步数。' },
  { id: 9, name: '碎光栈桥', stars: 0, state: 'locked', desc: '通过上一关后解锁。' },
  { id: 10, name: '午夜齿轮', stars: 0, state: 'locked', desc: '通过上一关后解锁。' },
  { id: 11, name: '王庭钟楼', stars: 0, state: 'locked', desc: '通过上一关后解锁。' },
];
const TOOL_DEFS = [
  { key: 'shuffle', name: '洗牌', cls: 't-s', ic: I.shuffle, desc: '重排全部棋子<br>不消耗步数' },
  { key: 'col', name: '清列', cls: 't-c', ic: I.col, desc: '点选一列清除<br>消耗 1 步' },
  { key: 'row', name: '清行', cls: 't-r', ic: I.row, desc: '点选一行清除<br>消耗 1 步' },
];

const state = { screen: 'login', name: '时之旅人', stars: 19, coins: 1680, sound: true, haptic: true, pgReturn: 'home', pendingLevel: 8, result: null };
try {
  const prof = JSON.parse(localStorage.getItem('rw_preview_profile') || 'null');
  if (prof) { state.name = prof.name || state.name; state.sound = prof.sound !== false; state.haptic = prof.haptic !== false; }
} catch (e) {}

function saveProfile() {
  try { localStorage.setItem('rw_preview_profile', JSON.stringify({ name: state.name, sound: state.sound, haptic: state.haptic })); } catch (e) {}
}
function getStats() {
  try { return JSON.parse(localStorage.getItem('rw_preview_stats') || '{"games":0,"wins":0,"best":0,"bestChain":0,"rewinds":0}'); } catch (e) { return { games: 0, wins: 0, best: 0, bestChain: 0, rewinds: 0 }; }
}
function saveStats(s) { try { localStorage.setItem('rw_preview_stats', JSON.stringify(s)); } catch (e) {} }
function getAura() {
  let hist = [];
  try { hist = JSON.parse(localStorage.getItem('rw_preview_aura') || '[]'); } catch (e) {}
  const last2 = hist.slice(-2), last3 = hist.slice(-3);
  if (last2.length === 2 && last2.every(x => x === 'lose')) return { mode: '舒缓节奏', skill: 38, target: 1500, moves: 28, desc: '连续两局差一点？嘀嗒把目标分调低、还多给两步，陪你找回节奏。' };
  if (last3.length === 3 && last3.every(x => x === 'win')) return { mode: '进阶挑战', skill: 68, target: 2000, moves: 24, desc: '最近很顺手？目标分提高一点、步数收紧一步，试试更高效的路线。' };
  return { mode: '均衡节奏', skill: 54, target: 1800, moves: 26, desc: '节奏刚好。目标分与步数保持在均衡档，专心跳好每一步。' };
}
function recordOutcome(result) {
  try { let h = JSON.parse(localStorage.getItem('rw_preview_aura') || '[]'); h.push(result); h = h.slice(-5); localStorage.setItem('rw_preview_aura', JSON.stringify(h)); } catch (e) {}
}
function levelInfo(id) {
  const nd = NODES.find(n => n.id === id) || NODES[2];
  const aura = getAura();
  const offset = { 6: -420, 7: -240, 8: 0, 9: 160, 10: 320, 11: 480 }[nd.id] || 0;
  return { ...nd, target: Math.max(900, Math.round((aura.target + offset) / 10) * 10), moves: aura.moves + (nd.id === 8 ? 0 : (nd.id < 8 ? 2 : -1)), timedLocks: nd.id >= 8 ? 2 : 1 };
}

/* ---------- WebGL sky ---------- */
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
 vec2 p=vec2(uv.x,1.0-uv.y); // y: top 0 -> bottom 1
 vec3 top=vec3(.22,.60,.96), mid=vec3(.52,.86,1.0), low=vec3(.93,.975,1.0);
 vec3 col=mix(top,mid,smoothstep(0.0,.62,p.y));
 col=mix(col,low,smoothstep(.55,1.0,p.y));
 // warm sun glow, upper right
 vec2 sunp=(p-vec2(.90,.06))*vec2(1.0,1.4);
 float sun=exp(-dot(sunp,sunp)*6.5);
 col=mix(col,vec3(1.0,.97,.82),sun*.85);
 // sweet mint glow upper left
 vec2 lp=(p-vec2(.05,.10))*vec2(1.1,1.5);
 col=mix(col,vec3(.70,.97,.92),exp(-dot(lp,lp)*5.0)*.55);
 // lavender veil bottom corners
 float veil=smoothstep(.6,1.0,p.y)*smoothstep(.25,.9,abs(p.x-.5)*1.7);
 col=mix(col,vec3(.83,.80,1.0),veil*.45);
 // light rays
 vec2 rp=p-vec2(.86,.02); float ang=atan(rp.y,rp.x);
 float rays=pow(max(0.,sin(ang*22.0+t*.22)),6.0)*exp(-length(rp)*2.3);
 col+=vec3(1.0,.95,.78)*rays*.14;
 // soft cumulus bands
 vec2 cp=vec2(p.x*2.6+p.y*.45+t*.008, p.y*5.0 - t*.012);
 float f=fbm(cp);
 float cl=smoothstep(.52,.74,f+.08*sin(p.x*5.0+t*.05));
 cl*=.38*smoothstep(.12,.95,p.y);
 col=mix(col,vec3(1.0,.995,.985),cl);
 // fine wisps drifting sideways
 vec2 wp=vec2(p.x*5.2 - t*.017 + p.y*.8, p.y*11.0 + 4.0 + p.x*.3);
 float w=fbm(wp);
 col=mix(col,vec3(1.0),smoothstep(.58,.8,w)*.24);
 // far bokeh orbs
 for(int i=0;i<6;i++){
   float fi=float(i);
   vec2 c=vec2(fract(.13*fi+.17+sin(t*.06+fi*2.1)*.05), fract(.11*fi+.09+cos(t*.05+fi)*.04));
   vec2 dp=(p-c)*vec2(1.0,1.35); float d=dot(dp,dp);
   float r=.014+.008*fi;
   float orb=smoothstep(r,r*.3,d);
   col+=vec3(1.0,.97,.85)*orb*(.07+.03*sin(t*.8+fi));
 }
 // glints
 for(int i=0;i<9;i++){
   float fi=float(i);
   vec2 s=vec2(hash(vec2(fi,7.3)),hash(vec2(fi,3.1))*.78+.06);
   float tw=pow(max(0.,sin(t*(.5+hash(vec2(fi,1.0)))+fi*1.7)),18.0);
   vec2 d=(p-s)*vec2(1.0,1.7); float gl=exp(-dot(d,d)*2400.0);
   col+=vec3(1.0,.98,.86)*gl*tw*1.3;
 }
 // faint film grain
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
  const W = 390, H = 844;
  function resize() { const dpr = Math.min(window.devicePixelRatio || 1, 2); const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } gl.viewport(0, 0, w, h); }
  resize(); addEventListener('resize', resize);
  const t0 = performance.now();
  function frame(now) {
    gl.uniform2f(uRes, canvas.width, canvas.height); gl.uniform1f(uT, (now - t0) / 1000);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();

/* ---------- audio ---------- */
let ac = null;
function audio() { if (!state.sound) return null; try { if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); return ac; } catch (e) { return null; } }
function tone(freq, dur = .12, type = 'sine', vol = .07, delay = 0, slideTo = null) {
  const a = audio(); if (!a) return;
  try {
    const t = a.currentTime + delay; const o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + .03);
  } catch (e) {}
}
function sfx(kind, n = 1) {
  switch (kind) {
    case 'click': tone(660, .06, 'triangle', .04); break;
    case 'swap': tone(420, .07, 'sine', .05); tone(620, .08, 'sine', .04, .05); break;
    case 'bad': tone(160, .16, 'sawtooth', .045, 0, 110); break;
    case 'match': { const base = [523, 587, 659, 784, 880, 988][Math.min(5, n - 1)]; tone(base, .12, 'triangle', .06); tone(base * 1.5, .16, 'sine', .05, .06); break; }
    case 'freeze': [880, 1108, 1318, 1760].forEach((f, i) => tone(f, .22, 'sine', .05, i * .07)); break;
    case 'rewind': tone(620, .5, 'sawtooth', .035, 0, 120); tone(310, .5, 'square', .018, 0, 70); break;
    case 'rewindEnd': tone(330, .1, 'triangle', .05); tone(523, .16, 'triangle', .05, .09); break;
    case 'win': [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, .28, 'triangle', .065, i * .11)); break;
    case 'lose': [392, 330, 262, 196].forEach((f, i) => tone(f, .26, 'sine', .055, i * .14)); break;
    case 'lock': tone(220, .1, 'square', .04); tone(180, .14, 'square', .035, .06); break;
    case 'rocket': tone(900, .22, 'sawtooth', .04, 0, 180); tone(1200, .12, 'triangle', .04, .05, 300); break;
    case 'tnt': tone(120, .3, 'square', .06, 0, 42); tone(80, .35, 'sawtooth', .05, .03, 35); tone(520, .1, 'triangle', .04); break;
    case 'light': [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(f, .24, 'sine', .045, i * .045)); break;
    case 'propeller': tone(520, .08, 'triangle', .05, 0, 1040); tone(760, .1, 'triangle', .045, .08, 1280); break;
    case 'combo': [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, .22, 'triangle', .055, i * .055)); break;
  }
}
function buzz(ms = 12) { if (state.haptic && navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) {} } }

/* ---------- toast / banners ---------- */
let toastTimer = null;
function toast(msg) {
  const t = $('#toast'); if (!t) return; t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 1900);
}
let gameToastTimer = null;
function gameToast(msg, ms = 1700) {
  const t = $('#gameToast'); if (!t) { toast(msg); return; }
  t.textContent = msg; t.classList.add('show'); clearTimeout(gameToastTimer); gameToastTimer = setTimeout(() => t.classList.remove('show'), ms);
}
let bannerTimer = null;
function banner(title, sub = '', cls = '', ms = 1400) {
  const b = $('#banner'); if (!b) return;
  b.className = 'banner ' + cls; b.innerHTML = `<b>${title}</b>${sub ? `<small>${sub}</small>` : ''}`;
  requestAnimationFrame(() => b.classList.add('show'));
  clearTimeout(bannerTimer); bannerTimer = setTimeout(() => b.classList.remove('show'), ms);
}

/* ---------- shared pieces ---------- */
function mascot() { return `<div class="mascot">${mascotSVG.replace(/id="([a-z]+)"/g, (m, id) => `id="${id}"`)}</div>`; }
function topbar() {
  const initial = (state.name || '时').slice(0, 1);
  return `<header class="topbar">
    <div class="mini-avatar">${initial}</div>
    <div class="who"><b>${state.name}</b><span>★ ${state.stars} 星 · 第 2 章</span></div>
    <div class="pill coin"><span class="star-coin">★</span>${fmt(state.coins)}</div>
    <button class="round-btn" data-act="help" aria-label="玩法帮助">${I.help}</button>
    <button class="round-btn" data-act="settings" aria-label="设置">${I.gear}</button>
  </header>`;
}
function tabbar(active) {
  const tabs = [['home', '王国', I.home], ['map', '冒险', I.map], ['profile', '我的', I.user]];
  return `<nav class="tabbar">${tabs.map(([k, label, ic]) => `<button class="${active === k ? 'active' : ''}" data-jump="${k}">${ic}<span>${label}</span></button>`).join('')}</nav>`;
}

/* ---------- screens ---------- */
function renderLogin() {
  return `<section class="screen login">
    <div class="login-top">
      <img class="app-icon" src="assets/app-icon.png" alt="倒带三消">
      <h1 class="game-title">倒带三消</h1>
      <div class="game-sub">拨回一刻 · 改写结局</div>
    </div>
    <div class="login-card">
      <div class="login-welcome">${mascot()}<div><h3>欢迎来到时砂王庭</h3><p>创建你的本机档案，和嘀嗒一起冒险</p></div></div>
      <label class="field"><span class="field-ic">${I.user}</span><input id="loginName" maxlength="10" placeholder="给自己起个名字（默认：时之旅人）" value="${state.name === '时之旅人' ? '' : state.name.replace(/"/g, '&quot;')}" autocomplete="off"></label>
      <label class="field"><span class="field-ic">${I.mail}</span><input placeholder="邮箱（选填，仅保存在本机）" inputmode="email" autocomplete="off"></label>
      <button class="btn-gold" data-act="login"><span class="tri"></span>开启时间旅程</button>
      <button class="link-btn" data-act="login">以旅人身份快速开始 →</button>
      <div class="login-foot"><span>⌁ 离线畅玩</span>·<span>⛨ 进度仅保存在本机</span></div>
    </div>
    <div class="login-tip">单机离线版 · 登录为本机档案，不连接服务器</div>
  </section>`;
}
function renderHome() {
  const aura = getAura(), best = Math.max(1800, getStats().best || 0);
  return `<section class="screen home">
    ${topbar()}
    <div class="hero-card"><img src="assets/palace.png" alt="第 2 章 · 暮色钟楼"></div>
    <div class="continue-card">
      <div class="lvl-badge"><small>第</small><b>8</b><small>关</small></div>
      <div class="continue-info"><span class="eyebrow">继续冒险</span><h2>星屑阶梯</h2><div class="continue-meta"><span class="stars">★★★</span><span>目标 ${fmt(aura.target)}</span></div></div>
      <div class="rhythm-mini"><span>⚡ 智能节奏</span><b>${aura.mode}</b></div>
      <button class="btn-gold continue-btn" data-act="continue"><span class="tri"></span>继续第 8 关</button>
    </div>
    <div class="home-tiles">
      <button class="tile teach" data-act="tutorial"><span class="tile-ic">${I.grad}</span><span><b>新手教学</b><small>30 秒跟嘀嗒学会倒带</small></span></button>
      <button class="tile help" data-act="help"><span class="tile-ic">${I.sparkle}</span><span><b>玩法 &amp; 道具</b><small>机制、连招与操作说明</small></span></button>
    </div>
    ${tabbar('home')}
  </section>`;
}
function renderMap() {
  return `<section class="screen map">
    <div class="map-head">
      <div><h2>冒险地图</h2><p>每一关，都可以被改写</p></div>
      <div class="pill coin">★ ${state.stars}</div>
      <div class="pill coin"><span class="star-coin">★</span>${fmt(state.coins)}</div>
    </div>
    <button class="tutorial-bar" data-act="tutorial">${mascot()}<div style="min-width:0"><b>序章 · 校准<em>已完成</em></b><small>跟嘀嗒学：交换消除 → 倒带 → 裂缝冻结 → 破锁</small></div><span class="go">${I.play}</span></button>
    <div class="chapter-pill">第 2 章 · 暮色钟楼</div>
    <div class="map-scroll"><div class="map-list">
      ${NODES.map((n, i) => `<button class="map-node ${n.state === 'current' ? 'current' : ''} ${n.state === 'locked' ? 'locked' : ''} ${i % 2 ? 'right' : ''}" data-node="${n.id}">
        <span class="node-circle"><b>${n.id}</b><small>关</small>${n.state === 'done' ? '<span class="check">✓</span>' : ''}</span>
        <span class="node-label">${n.name}</span>
        ${n.state === 'current' ? '<span class="cur-tag">当前进度</span>' : `<span class="node-stars">${[1, 2, 3].map(k => `<span class="${k <= n.stars ? '' : 'off'}">★</span>`).join('')}</span>`}
      </button>`).join('')}
    </div></div>
    ${tabbar('map')}
  </section>`;
}
function renderProfile() {
  const aura = getAura(), s = getStats();
  const initial = (state.name || '时').slice(0, 1);
  return `<section class="screen" style="padding-bottom:84px;overflow-y:auto;scrollbar-width:none">
    <header class="topbar" style="margin-bottom:6px"><div class="who"><b style="font-size:27px;text-shadow:0 3px 0 rgba(30,40,120,.45)">我的</b><span>时光档案 · 仅保存在本机</span></div><div class="pill coin"><span class="star-coin">★</span>${fmt(state.coins)}</div></header>
    <div class="login-card" style="margin-top:6px;padding:16px">
      <div class="login-welcome" style="margin-bottom:10px"><div class="mini-avatar" style="width:62px;height:62px;font-size:27px">${initial}</div><div><h3 style="font-size:23px">${state.name}</h3><p>见习时间旅人 · 第 2 章进度</p></div><span style="margin-left:auto;color:#7b6cf0;font-size:22px">${I.sparkle}</span></div>
      <div class="pg-stats" style="margin-bottom:2px">
        <div class="stat"><b>${state.stars}</b><span>星章</span></div>
        <div class="stat"><b>${s.games}</b><span>对局</span></div>
        <div class="stat"><b>${s.wins}</b><span>胜利</span></div>
        <div class="stat"><b>${s.best ? fmt(s.best) : '—'}</b><span>最高分</span></div>
      </div>
    </div>
    <div class="aura-card" style="margin-top:11px">
      <div class="aura-top"><span class="aura-ic">⚡</span><div><b>智能节奏 · ${aura.mode}</b><small>本机自适应难度（示意）</small></div><span class="pct">把握度 ${aura.skill}%</span></div>
      <div class="aura-bar"><i style="width:${aura.skill}%"></i></div>
      <p>${aura.desc}</p>
    </div>
    <div class="login-card" style="margin-top:0;padding:6px 16px">
      <div class="set-row"><div><b>音效</b><small>合成音效 · 不需要下载资源</small></div><button class="switch ${state.sound ? 'on' : ''}" data-act="toggle-sound" aria-label="音效开关"></button></div>
      <div class="set-row"><div><b>触感反馈</b><small>支持振动的设备上轻震</small></div><button class="switch ${state.haptic ? 'on' : ''}" data-act="toggle-haptic" aria-label="触感开关"></button></div>
      <div class="set-row" style="border-bottom:0"><div><b>玩法 &amp; 道具</b><small>机制与操作说明</small></div><button class="btn-ghost" style="height:36px;padding:0 14px;font-size:12.5px" data-act="help">查看</button></div>
      <div class="set-row" style="border-bottom:0"><div><b>重置本机进度</b><small>清空档案、AURA 与统计</small></div><button class="btn-ghost" style="height:36px;padding:0 14px;font-size:12.5px;color:#c24761" data-act="reset-progress">重置</button></div>
    </div>
    ${tabbar('profile')}
  </section>`;
}

/* ---------- pregame ---------- */
function renderPreGame(id) {
  state.screen = 'pregame'; state.pendingLevel = id; syncSide();
  const info = levelInfo(id), aura = getAura();
  const toolCards = TOOL_DEFS.map(t => `<div class="pg-tool ${t.cls}"><span class="num">×1</span><span class="tk">${t.ic}</span><b>${t.name}</b><small>${t.desc}</small></div>`).join('');
  app.innerHTML = `<div class="pregame">
    <div class="pg-top"><button class="close-btn" data-act="close-pg" aria-label="返回">×</button><div class="pg-title"><small>第 ${String(id).padStart(2, '0')} 关 / 共 15 关</small><b>第 2 章 · 暮色钟楼</b></div><div class="pill coin"><span class="star-coin">★</span>${fmt(state.coins)}</div></div>
    <div class="pg-sheet">
      <div class="pg-scroll">
        <div class="pg-head"><div class="pg-badge"><small>第</small><b>${id}</b><small>关</small></div><div><h2>${info.name}</h2><p>${info.desc}</p></div></div>
        <div class="pg-stats">
          <div class="stat"><i>${I.trophy}</i><b>${fmt(info.target)}</b><span>目标分</span></div>
          <div class="stat"><i>👣</i><b>${info.moves}</b><span>步数</span></div>
          <div class="stat"><i>🔒</i><b>${info.timedLocks + 1}</b><span>时间锁</span></div>
          <div class="stat"><i>⏳</i><b>3</b><span>初始时砂</span></div>
        </div>
        <div class="tip-strip"><i>⏳</i><span>四连 → <b>火箭</b> · 2×2 → <b>螺旋桨</b> · L/T → <b>TNT</b> · 五连 → <b>光球</b> · 生成特殊棋子补 1 时砂</span></div>
        <div class="aura-card">
          <div class="aura-top"><span class="aura-ic">⚡</span><div><b>智能节奏 · ${aura.mode}</b><small>AURA 根据最近 5 局表现微调 · 示意</small></div><span class="pct">把握度 ${aura.skill}%</span></div>
          <div class="aura-bar"><i style="width:${aura.skill}%"></i></div>
          <p>${aura.desc}</p>
        </div>
        <div class="pg-tools-label"><span>携带道具</span><small>每关各 1 次</small></div>
        <div class="pg-tools">${toolCards}</div>
        <div class="reward-strip">🎁 通关奖励 +136 金币 · 每颗星额外 +15</div>
      </div>
      <div class="pg-cta"><button class="btn-gold" data-act="start-level"><span class="tri"></span>开始挑战</button></div>
    </div>
  </div>`;
}

/* ---------- game engine ---------- */
let G = null, rewinding = false;
const boardStaticListeners = { attached: false };
let dragStart = null;
const CELL_COUNT = 64;
const idxAt = (r, c) => r * 8 + c;
const inside = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
const adjacent = (a, b) => { const ar = Math.floor(a / 8), ac = a % 8, br = Math.floor(b / 8), bc = b % 8; return Math.abs(ar - br) + Math.abs(ac - bc) === 1; };
function makeCell(type, opts = {}) { return { type: type ?? randType(), cracked: !!opts.cracked, lockHP: opts.lockHP || 0, lockTimer: opts.lockTimer || 0, special: opts.special || null, dir: opts.dir || null }; }
const SPECIAL_NAME = { rocket: '火箭', tnt: 'TNT', light: '光球', propeller: '螺旋桨' };
const COLOR_NAME = ['金色', '玫红', '翠绿', '湛蓝', '星紫', '青色'];
const isColor = c => !!(c && c.lockHP <= 0 && c.type != null && !c.special);
const isTile = c => !!(c && c.lockHP <= 0 && c.type != null); // for colour runs: specials keep their gem colour
const isFrozen = () => !!(G && G.freezeUntil > performance.now());
function snapshot() { return { cells: G.cells.map(c => c ? { ...c } : null), score: G.score, movesLeft: G.movesLeft }; }
function restoreSnapshot(s) { G.cells = s.cells.map(c => c ? { ...c } : null); G.score = s.score; G.movesLeft = s.movesLeft; G.selected = null; G.toolMode = null; }
function locksLeft() { return G.cells.filter(c => c && c.lockHP > 0).length; }
function cracksCount() { return G.cells.filter(c => c && c.cracked).length; }

/* ================= match analysis & special-piece creation ================= */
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
  // 2x2 square of the same colour → propeller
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
  intersections.forEach(i => { const r = Math.floor(i / 8), c = i % 8; for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (inside(r + dr, c + dc)) collapse.add(idxAt(r + dr, c + dc)); });
  const clearSet = new Set([...all, ...collapse]);

  const specials = [], used = new Set();
  const pickIn = list => {
    if (spawnHint != null && list.includes(spawnHint) && !used.has(spawnHint) && isColor(cells[spawnHint])) return spawnHint;
    const mid = list[Math.floor(list.length / 2)];
    if (!used.has(mid) && isColor(cells[mid])) return mid;
    return list.find(i => !used.has(i) && isColor(cells[i])) ?? null;
  };
  const pushSpecial = (idx, special, dir = null) => { if (idx == null || used.has(idx)) return; const src = cells[idx]; if (!isColor(src)) return; used.add(idx); specials.push({ idx, special, dir, type: src.type }); };
  const longRunsAll = [...runsH, ...runsV].filter(r => r.length >= 4);

  // 1) five (or more) in a straight line → Light Ball
  [...runsH, ...runsV].filter(r => r.length >= 5).forEach(run => { const idx = pickIn(run); pushSpecial(idx, 'light'); run.forEach(i => used.add(i)); });
  // 2) L / T intersections → TNT (and its signature 3x3 collapse)
  intersections.forEach(idx => {
    const hr = runsH.find(r => r.includes(idx)), vr = runsV.find(r => r.includes(idx));
    if (!hr || !vr) return;
    if (hr.length >= 5 || vr.length >= 5) { hr.forEach(i => used.add(i)); vr.forEach(i => used.add(i)); return; }
    if (!used.has(idx)) pushSpecial(idx, 'tnt');
    hr.forEach(i => used.add(i)); vr.forEach(i => used.add(i));
  });
  // 3) 2x2 square → Propeller
  blocks.forEach(block => { if (block.some(i => used.has(i))) return; const idx = pickIn(block); pushSpecial(idx, 'propeller'); block.forEach(i => used.add(i)); });
  // 4) four in a line → Rocket (horizontal clears the row, vertical clears the column)
  longRunsAll.filter(r => r.length === 4).forEach(run => {
    if (run.some(i => used.has(i))) return;
    const idx = pickIn(run); const dir = runsH.includes(run) ? 'h' : 'v';
    pushSpecial(idx, 'rocket', dir);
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
  if (cells.some(c => c && c.lockHP <= 0 && c.special)) return true; // any special can be detonated by tapping it twice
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
function generateCells(info) {
  for (let attempt = 0; attempt < 120; attempt++) {
    const cells = new Array(CELL_COUNT);
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      let t, guard = 0;
      do { t = randType(); guard++; } while (guard < 40 && ((c >= 2 && cells[idxAt(r, c - 1)]?.type === t && cells[idxAt(r, c - 2)]?.type === t) || (r >= 2 && cells[idxAt(r - 1, c)]?.type === t && cells[idxAt(r - 2, c)]?.type === t)));
      cells[idxAt(r, c)] = makeCell(t);
    }
    // 2 时间锁：1 个倒计时锁（红环）+ 1 个普通锁，各 2 点耐久
    const TL = idxAt(1, 5), NL = idxAt(4, 3);
    cells[TL].lockHP = 2; cells[TL].lockTimer = 4;
    cells[NL].lockHP = 2;
    if (info.timedLocks <= 0) { cells[TL].lockTimer = 0; }
    if (!quickMatch(cells) && !has2x2(cells) && hasMove(cells)) return cells;
  }
  return new Array(CELL_COUNT).fill(0).map((_, i) => makeCell(i % 6));
}
function startGame(levelId = state.pendingLevel || 8) {
  closeOverlay();
  state.pgReturn = state.pgReturn || 'map';
  state.level = levelId; state.screen = 'game'; state.result = null; rewinding = false;
  const info = levelInfo(levelId);
  G = {
    level: levelId, info, target: info.target, movesLeft: info.moves, sand: 3, score: 0, cells: [], history: [],
    selected: null, busy: false, toolMode: null, tools: { shuffle: 1, col: 1, row: 1 },
    stats: { rewinds: 0, freezes: 0, maxChain: 0 }, freezeUntil: 0, rewindChain: 0, ended: false, paused: false, pauseStart: 0, result: null,
  };
  G.cells = generateCells(info);
  app.className = 'app';
  app.innerHTML = `<section class="screen game instant">
    <div class="game-top">
      <button class="round-btn pause" data-act="pause" aria-label="暂停">${I.pause}</button>
      <div class="steps-pill"><span>步数</span><b id="movesLeft">${G.movesLeft}</b></div>
      <button class="rewind-btn" id="rewindBtn" data-act="rewind" aria-label="倒带一步">${`<span class="rwic">${I.rewind}</span>`}<span class="rwtxt"><b>倒带</b><small>⧗ 时砂 ×<i id="sandLeft">${G.sand}</i></small></span></button>
    </div>
    <div class="objective-card">
      <div class="trophy">${I.trophy}</div>
      <div class="obj-score"><div><b id="scoreNow">0</b><span> / <i id="targetNow">${fmt(G.target)}</i></span></div><div class="obj-hint" id="objHint">还差 ${fmt(G.target)} 分</div></div>
      <div class="obj-pill lock"><svg viewBox="0 0 64 64"><use href="#ic-lock"/></svg><b id="locksLeft">2</b><small>时间锁</small></div>
      <div class="obj-pill crack"><i>✦</i><b id="cracksLeft">0</b><small>裂缝</small></div>
      <div class="score-bar"><i id="scoreBar"></i></div>
    </div>
    <div class="board-area">
      <div class="board-frame"><div class="board" id="board"></div></div>
      <div class="freeze-hud" id="freezeHud"><div class="fh-row"><span>❄ TIME FROZEN</span><b id="freezeSec">3.0s</b></div><div class="fh-bar"><i id="freezeBar"></i></div><div style="font-size:10px;font-weight:700;color:#cdd9ff;margin-top:4px">任意交换相邻宝石 · 不消耗步数 · 结束时结算</div></div>
    </div>
    <div class="hint-line" id="hintLine">滑动或点击相邻宝石交换 · 连成三个同色即可消除</div>
    <div class="booster-dock">
      <button class="booster b-s" data-tool="shuffle"><span class="bico">${I.shuffle}<span class="badge-n" id="n-shuffle">×1</span></span><b>洗牌</b><small>重排 · 不耗步数</small></button>
      <button class="booster b-c" data-tool="col"><span class="bico">${I.col}<span class="badge-n" id="n-col">×1</span></span><b>清列</b><small>清除整列 · 1 步</small></button>
      <button class="booster b-r" data-tool="row"><span class="bico">${I.row}<span class="badge-n" id="n-row">×1</span></span><b>清行</b><small>清除整行 · 1 步</small></button>
    </div>
    <div class="in-game-toast" id="gameToast"></div>
    <div class="banner" id="banner"></div>
    <div class="fx-layer" id="fx"></div>
    <div class="rewind-fx" id="rewindFx"><div class="big">◀◀ REWIND</div><div class="tag">时间正在倒放 · TAPE 08</div></div>
  </section>`;
  renderBoard();
  attachBoard();
  syncHUD();
  syncSide();
  requestAnimationFrame(freezeLoop);
  toast('点点看四连、2×2、L/T 和五连 · 会生成不同特殊棋子');
}
function cellInner(c) {
  if (!c) return '';
  if (c.lockHP > 0) {
    return `<svg class="lock-svg" viewBox="0 0 64 64"><use href="#ic-lock"/></svg>` +
      (c.lockTimer > 0 ? `<span class="lock-num">${c.lockTimer}</span>` : '') +
      (c.lockHP > 1 ? `<span class="lock-hp"><i></i><i></i></span>` : `<span class="lock-hp"><i></i></span>`);
  }
  const crack = c.cracked ? `<span class="crack"><i></i><i></i><i></i></span>` : '';
  if (c.special) {
    const sym = c.special === 'rocket' ? 'sp-rocket' : c.special === 'tnt' ? 'sp-tnt' : c.special === 'light' ? 'sp-light' : 'sp-propeller';
    return `<span class="sp-aura"></span><span class="gem special-piece sp-${c.special}${c.special === 'rocket' && c.dir === 'v' ? ' vert' : ''}"><svg viewBox="0 0 100 100"><use href="#${sym}"/></svg></span>` + crack;
  }
  return `<span class="gem"><svg viewBox="0 0 100 100"><use href="#gem-${c.type}"/></svg></span>` + crack;
}
function renderBoard(opts = {}) {
  const board = $('#board'); if (!board || !G) return;
  board.innerHTML = G.cells.map((c, i) => {
    let cls = 'cell';
    if (!c) return `<div class="${cls}" data-i="${i}"></div>`;
    if (c.lockHP > 0) cls += ' locked' + (c.lockTimer > 0 ? ' timed' : '');
    if (c.special) cls += ' has-special sp-' + c.special;
    if (G.selected === i) cls += ' selected';
    if (G.toolMode) cls += ' tool-hover';
    if (opts.drop) cls += ' drop';
    return `<div class="${cls}" data-i="${i}" style="--d:${opts.drop ? (i % 8) : 0}">${cellInner(c)}</div>`;
  }).join('');
  if (G.selected != null && board.children[G.selected]) board.children[G.selected].classList.add('selected');
}
function paintSelection() {
  const board = $('#board'); if (!board) return;
  [...board.children].forEach((el, i) => el.classList.toggle('selected', i === G.selected));
}
function attachBoard() {
  const board = $('#board'); if (!board) return;
  board.addEventListener('pointerdown', e => {
    if (!G || G.busy || G.ended || G.paused || rewinding) return;
    const cellEl = e.target.closest('.cell'); if (!cellEl) return;
    e.preventDefault();
    const i = +cellEl.dataset.i;
    if (G.toolMode) { executeLineTool(i); return; }
    if (!G.cells[i] || G.cells[i].lockHP > 0) { shakeCell(i); gameToast('时间锁固定住了方块 · 先消除它旁边的方块'); sfx('bad'); return; }
    dragStart = { i, x: e.clientX, y: e.clientY };
    try { cellEl.setPointerCapture(e.pointerId); } catch (err) {}
  });
  board.addEventListener('pointerup', e => {
    if (!G || !dragStart) return;
    const st = dragStart; dragStart = null;
    if (G.busy || G.ended || G.paused || rewinding || G.toolMode) return;
    let j = null;
    try { const el = document.elementFromPoint(e.clientX, e.clientY); const ce = el && el.closest('.cell'); j = ce && ce.closest('#board') ? +ce.dataset.i : null; } catch (err) {}
    const dx = e.clientX - st.x, dy = e.clientY - st.y;
    if (j === null && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) {
      let r = Math.floor(st.i / 8), c = st.i % 8;
      if (Math.abs(dx) > Math.abs(dy)) c += dx > 0 ? 1 : -1; else r += dy > 0 ? 1 : -1;
      if (inside(r, c)) j = idxAt(r, c);
    }
    if (j === null || j === st.i) handleTap(st.i);
    else if (adjacent(st.i, j)) { G.selected = null; attemptSwap(st.i, j); }
    else { G.selected = st.i; paintSelection(); }
  });
  board.addEventListener('pointercancel', () => { dragStart = null; });
}
function shakeCell(i) {
  const board = $('#board'); if (!board) return; const el = board.children[i]; if (!el) return;
  el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); setTimeout(() => el.classList.remove('shake'), 300);
}
function handleTap(i) {
  if (!G || G.busy || G.ended || G.paused || rewinding) return;
  if (!G.cells[i] || G.cells[i].lockHP > 0) { shakeCell(i); gameToast('时间锁固定住了方块 · 先消除它旁边的方块'); return; }
  if (G.selected === null) { G.selected = i; paintSelection(); sfx('click'); return; }
  if (G.selected === i) {
    G.selected = null; paintSelection();
    if (G.cells[i].special) detonateAt(i);
    return;
  }
  if (adjacent(G.selected, i)) { const a = G.selected; G.selected = null; attemptSwap(a, i); }
  else { G.selected = i; paintSelection(); sfx('click'); }
}
function syncHUD() {
  if (!G || state.screen !== 'game') return;
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  set('movesLeft', G.movesLeft); set('sandLeft', G.sand); set('scoreNow', fmt(G.score)); set('locksLeft', locksLeft()); set('cracksLeft', cracksCount());
  const bar = $('#scoreBar'); if (bar) bar.style.width = Math.min(100, G.score / G.target * 100) + '%';
  const hint = $('#objHint');
  if (hint) {
    if (G.score >= G.target && locksLeft() === 0) hint.textContent = '全部目标达成 ✓';
    else if (G.score >= G.target) hint.textContent = `还差 ${locksLeft()} 把时间锁`;
    else if (locksLeft() === 0) hint.textContent = `还差 ${fmt(Math.max(0, G.target - G.score))} 分`;
    else hint.textContent = `还差 ${fmt(Math.max(0, G.target - G.score))} 分`;
  }
  const rw = $('#rewindBtn'); if (rw) rw.classList.toggle('off', G.history.length === 0 || G.sand <= 0 || isFrozen());
  ['shuffle', 'col', 'row'].forEach(k => { const btn = document.querySelector(`.booster[data-tool="${k}"]`); if (!btn) return; set('n-' + k, '×' + G.tools[k]); btn.classList.toggle('empty', G.tools[k] <= 0); btn.classList.toggle('armed', G.toolMode === k); });
  const hl = $('#hintLine');
  if (hl) {
    if (G.freezeUntil > performance.now()) hl.textContent = '时间冻结中 · 任意交换相邻宝石，不消耗步数';
    else if (G.toolMode === 'col') hl.textContent = '清列已就绪 · 点击棋盘上的任意方块，清除那一整列';
    else if (G.toolMode === 'row') hl.textContent = '清行已就绪 · 点击棋盘上的任意方块，清除那一整行';
    else if (G.cells.some(c => c && c.lockHP <= 0 && c.special)) hl.textContent = '特殊棋子：再点一次引爆 · 拖到相邻特殊棋子上可组合';
    else hl.textContent = '滑动或点击相邻宝石交换 · 连成三个同色即可消除';
  }
  document.querySelectorAll('.booster').forEach(btn => btn.classList.toggle('armed', btn.dataset.tool === G.toolMode));
  app.classList.toggle('frozen', G.freezeUntil > performance.now());
}
function floatAt(i, text, big = false) {
  const board = $('#board'), fx = $('#fx'); if (!board || !fx) return;
  const r = Math.floor(i / 8), c = i % 8, br = board.getBoundingClientRect(), ar = app.getBoundingClientRect();
  const x = br.left - ar.left + (c + .5) / 8 * br.width, y = br.top - ar.top + (r + .3) / 8 * br.height;
  const d = document.createElement('div'); d.className = 'float-txt'; d.textContent = text; d.style.left = x + 'px'; d.style.top = y + 'px'; if (big) d.style.fontSize = '22px'; fx.appendChild(d); setTimeout(() => d.remove(), 900);
}
function emitSparks(indices, chain = 1) {
  const board = $('#board'), fx = $('#fx'); if (!board || !fx) return;
  const br = board.getBoundingClientRect(), ar = app.getBoundingClientRect();
  const colors = ['#ffd84d', '#ff7ac8', '#63e6a0', '#5fd4ff', '#b69bff', '#7ff1ff'];
  indices.forEach((i, k) => {
    const r = Math.floor(i / 8), c = i % 8;
    const x = br.left - ar.left + (c + .5) / 8 * br.width, y = br.top - ar.top + (r + .5) / 8 * br.height;
    for (let s = 0; s < 3; s++) {
      const p = document.createElement('span'); p.className = 'spark'; const sz = 4 + Math.random() * 5;
      p.style.cssText = `left:${x}px;top:${y}px;width:${sz}px;height:${sz}px;background:${colors[(G && G.cells[i] ? G.cells[i].type : k) % 6]};box-shadow:0 0 8px ${colors[k % 6]};`;
      fx.appendChild(p);
      const ang = Math.random() * Math.PI * 2, dist = 18 + Math.random() * 34;
      p.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(ang) * dist}px), calc(-50% + ${Math.sin(ang) * dist}px)) scale(.2)`, opacity: 0 }], { duration: 380 + Math.random() * 240, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' });
      setTimeout(() => p.remove(), 660);
    }
    if (k === Math.floor(indices.length / 2)) { const t = document.createElement('span'); t.className = 'twinkle'; t.textContent = '✦'; t.style.left = (x - 8) + 'px'; t.style.top = (y - 8) + 'px'; fx.appendChild(t); setTimeout(() => t.remove(), 850); }
  });
}

/* ---------- special-piece effects ---------- */
function metrics() {
  const board = $('#board'), br = board.getBoundingClientRect(), ar = app.getBoundingClientRect();
  return { left: br.left - ar.left, top: br.top - ar.top, w: br.width, h: br.height, cw: br.width / 8, ch: br.height / 8 };
}
function fxBeam(i, dir) {
  const fx = $('#fx'); if (!fx) return; const m = metrics(), r = Math.floor(i / 8), c = i % 8;
  const d = document.createElement('div'); d.className = 'fx-beam ' + (dir === 'v' ? 'v' : 'h');
  if (dir === 'v') d.style.cssText = `left:${m.left + c * m.cw + 2}px;top:${m.top}px;width:${m.cw - 4}px;height:${m.h}px;`;
  else d.style.cssText = `left:${m.left}px;top:${m.top + r * m.ch + 2}px;width:${m.w}px;height:${m.ch - 4}px;`;
  fx.appendChild(d); setTimeout(() => d.remove(), 600);
}
function fxBurst(i, kind) {
  const fx = $('#fx'); if (!fx) return; const m = metrics(), r = Math.floor(i / 8), c = i % 8;
  const span = kind === 'tnt' ? 4.4 : 3.2, size = span * m.cw;
  const x = m.left + (c + .5) * m.cw, y = m.top + (r + .5) * m.ch;
  const d = document.createElement('div'); d.className = 'fx-boom ' + kind;
  d.style.cssText = `left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px;`;
  fx.appendChild(d); setTimeout(() => d.remove(), 700);
}
function fxLightFx(i) {
  const fx = $('#fx'); if (!fx) return; const m = metrics(), r = Math.floor(i / 8), c = i % 8;
  const size = m.w * 1.5, x = m.left + (c + .5) * m.cw, y = m.top + (r + .5) * m.ch;
  const d = document.createElement('div'); d.className = 'fx-light';
  d.style.cssText = `left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px;`;
  fx.appendChild(d); setTimeout(() => d.remove(), 760);
}
function fxFly(from, to) {
  const fx = $('#fx'); if (!fx) return; if (to == null) to = from; const m = metrics();
  const x = m.left + ((from % 8) + .5) * m.cw, y = m.top + (Math.floor(from / 8) + .5) * m.ch;
  const tx = m.left + ((to % 8) + .5) * m.cw, ty = m.top + (Math.floor(to / 8) + .5) * m.ch;
  const d = document.createElement('div'); d.className = 'fx-fly';
  d.style.cssText = `left:${x - 21}px;top:${y - 21}px;`;
  d.innerHTML = `<svg viewBox="0 0 100 100"><use href="#sp-propeller"/></svg>`;
  fx.appendChild(d);
  try { d.animate([{ transform: 'translate(0,0) rotate(0deg) scale(.8)', opacity: 0 }, { opacity: 1, offset: .2 }, { transform: `translate(${tx - x}px,${ty - y}px) rotate(420deg) scale(1.08)`, opacity: 1, offset: .82 }, { transform: `translate(${tx - x}px,${ty - y}px) rotate(460deg) scale(.4)`, opacity: 0 }], { duration: 420, easing: 'ease-in-out', fill: 'forwards' }); } catch (e) {}
  setTimeout(() => d.remove(), 470);
}
function pickPropellerTarget(self) {
  const fx = $('#fx');
  const prefer = [];
  for (let i = 0; i < CELL_COUNT; i++) {
    const c = G.cells[i]; if (!c || c.lockHP > 0 || c.special || i === self) continue;
    const r = Math.floor(i / 8), col = i % 8; let nearLock = false;
    for (let dr = -1; dr <= 1 && !nearLock; dr++) for (let dc = -1; dc <= 1; dc++) {
      if (!inside(r + dr, col + dc)) continue; const n = G.cells[idxAt(r + dr, col + dc)];
      if (n && n.lockHP > 0) { nearLock = true; break; }
    }
    if (nearLock) prefer.push(i);
  }
  const pool = prefer.length ? prefer : G.cells.map((c, i) => (c && c.lockHP <= 0 && !c.special && i !== self) ? i : -1).filter(i => i >= 0);
  return pool.length ? pool[Math.floor(Math.random() * pool.length)] : self;
}
function expandBlast(seeds, opts = {}) {
  const toClear = new Set(), activated = new Set(), effects = [], lockDamage = new Map(), queue = [];
  const addLock = (j, amt) => { const c = G.cells[j]; if (!c || c.lockHP <= 0) return; lockDamage.set(j, Math.min(2, (lockDamage.get(j) || 0) + amt)); };
  seeds.forEach(i => { if (i >= 0 && i < CELL_COUNT) queue.push(i); });
  let guard = 0;
  while (queue.length && guard++ < 900) {
    const i = queue.shift(); const c = G.cells[i]; if (!c) continue;
    if (c.lockHP > 0) { addLock(i, 2); continue; }
    if (c.special) {
      if (activated.has(i)) continue;
      activated.add(i); toClear.add(i);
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
        const col = opts.lightColor ?? mostCommonColor();
        effects.push({ kind: 'light', idx: i, color: col });
        if (col != null) for (let j = 0; j < CELL_COUNT; j++) {
          const x = G.cells[j];
          if (!x) continue;
          if (x.lockHP > 0) { if (x.type === col) addLock(j, 1); }
          else if (!x.special && x.type === col) queue.push(j);
        }
      } else if (t === 'propeller') {
        const target = (opts.propellerTargets && opts.propellerTargets.length) ? opts.propellerTargets.shift() : pickPropellerTarget(i);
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
  // ordinary clears crack orthogonally adjacent locks
  toClear.forEach(i => {
    const r = Math.floor(i / 8), c = i % 8;
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dr, dc]) => {
      const rr = r + dr, cc = c + dc; if (!inside(rr, cc)) return;
      const j = idxAt(rr, cc), lc = G.cells[j]; if (lc && lc.lockHP > 0) addLock(j, 1);
    });
  });
  return { toClear, activated, effects, lockDamage };
}
function mostCommonColor() {
  const cnt = new Array(6).fill(0);
  for (let i = 0; i < CELL_COUNT; i++) { const c = G.cells[i]; if (isColor(c)) cnt[c.type]++; }
  let best = 0; for (let k = 1; k < 6; k++) if (cnt[k] > cnt[best]) best = k;
  return cnt[best] > 0 ? best : null;
}
async function runWave(info, res, chain, label = null) {
  if (!G) return 0;
  const { toClear, activated, effects, lockDamage } = res;
  const removable = [...toClear].filter(i => G.cells[i] && G.cells[i].lockHP <= 0);
  const board = $('#board');
  if (board) removable.forEach(i => { const el = board.children[i]; if (el) el.classList.add('pop'); });
  effects.forEach(e => {
    if (e.kind === 'rocket') { fxBeam(e.idx, e.dir); sfx('rocket'); }
    else if (e.kind === 'tnt') { fxBurst(e.idx, 'tnt'); sfx('tnt'); }
    else if (e.kind === 'light') { fxLightFx(e.idx); sfx('light'); }
    else if (e.kind === 'propeller') { fxFly(e.idx, e.target); fxBurst(e.target ?? e.idx, 'whirl'); sfx('propeller'); }
  });
  if (removable.length) emitSparks(removable, chain);
  buzz(removable.length ? 12 : 24);
  const crackedHit = removable.some(i => G.cells[i].cracked);
  let broken = 0;
  lockDamage.forEach((dmg, j) => {
    const lc = G.cells[j]; if (!lc || lc.lockHP <= 0) return;
    lc.lockHP = Math.max(0, lc.lockHP - dmg); lc.lockTimer = 0;
    if (lc.lockHP <= 0) { broken++; floatAt(j, '破锁 +80', true); } else floatAt(j, '锁 -' + dmg);
  });
  const spawns = info && info.specials ? info.specials.map(s => ({ ...s })) : [];
  let gain = removable.length * 55 * chain + activated.size * 100 + broken * 80 + (info && info.collapse.size ? 60 : 0) + spawns.length * 120 + (label && label.bonus || 0);
  if (chain > 1) gain += 20 * chain;
  G.score += gain; totalScoreAdd(gain); G.stats.maxChain = Math.max(G.stats.maxChain, chain);
  if (gain) floatAt(removable[0] ?? 0, '+' + fmt(gain), gain >= 320);
  removable.forEach(i => { if (G.cells[i]) G.cells[i] = null; });
  for (let c = 0; c < 8; c++) {
    let write = 7;
    for (let r = 7; r >= 0; r--) {
      const idx = idxAt(r, c);
      if (G.cells[idx]) { if (write !== r) { G.cells[idxAt(write, c)] = G.cells[idx]; G.cells[idx] = null; } write--; }
    }
    while (write >= 0) { G.cells[idxAt(write, c)] = makeCell(); write--; }
  }
  spawns.forEach(sp => {
    const c = G.cells[sp.idx]; if (c && c.lockHP <= 0) { c.special = sp.special; c.dir = sp.dir || null; if (sp.type != null) c.type = sp.type; c.lockTimer = 0; c.cracked = false; }
  });
  if (spawns.length) { G.sand = Math.min(9, G.sand + spawns.length); floatAt(spawns[0].idx, '时砂 +' + spawns.length, true); }
  if (label) { banner(label.title, label.sub || '', label.cls || 'combo', 1300); }
  else if (spawns.length) { const sp = spawns[0]; banner(SPECIAL_NAME[sp.special] + '就绪', (spawns.length > 1 ? spawns.length + ' 枚特殊棋子 · ' : '') + '再点一次引爆，或拖到相邻特殊棋子上组合', sp.special === 'light' ? 'gold' : 'combo', 1300); }
  else if (broken) { banner('时间锁破碎', `破除 ${broken} 把 · +${broken * 80} 分`, 'gold', 900); sfx('lock'); }
  else if (chain >= 2) { banner('连锁消除', `好运连连 ×${chain}`, '', 700); }
  if (crackedHit) triggerFreeze();
  renderBoard({ drop: true }); syncHUD();
  await wait(280);
  return gain;
}
function totalScoreAdd(_gain) { /* G.score already updated; hook kept for readability */ }

/* ================= timers & freeze ================= */
function triggerFreeze() {
  if (!G || G.ended) return;
  const now = performance.now();
  G.freezeUntil = Math.max(now, G.freezeUntil) + 3000;
  if (G._freezeStarted == null) G._freezeStarted = now;
  G.stats.freezes++;
  app.classList.add('frozen');
  const hud = $('#freezeHud'); if (hud) hud.classList.add('show');
  banner('时间冻结', '3.0 秒 · 在静止棋盘上随意交换', 'freeze', 1500);
  sfx('freeze'); buzz(30); syncHUD();
}
function endFreeze() {
  if (!G || G.freezeUntil === 0) return;
  const wasEnded = G.ended;
  G.freezeUntil = 0; G._freezeStarted = null;
  app.classList.remove('frozen');
  const hud = $('#freezeHud'); if (hud) hud.classList.remove('show');
  if (state.screen === 'game' && !wasEnded) {
    banner('时间恢复流动', '冻结期间的所有交换已结算', 'freeze', 1100);
    syncHUD();
    checkTurnEnd();
  }
}
function updateFreezeHud(now) {
  if (!G || state.screen !== 'game' || G.freezeUntil <= 0 || G.ended) return;
  if (G.paused) return;
  const left = G.freezeUntil - now;
  if (left <= 0) { endFreeze(); return; }
  const sec = document.getElementById('freezeSec'), bar = document.getElementById('freezeBar');
  if (sec) sec.textContent = (left / 1000).toFixed(1) + 's';
  if (bar) bar.style.width = Math.min(100, left / 3000 * 100) + '%';
}
let freezeRafRunning = false;
function freezeLoop(now) {
  if (!G) { freezeRafRunning = false; return; }
  freezeRafRunning = true;
  if (state.screen === 'game' && G.freezeUntil > 0 && !G.ended) updateFreezeHud(now || performance.now());
  requestAnimationFrame(freezeLoop);
}
function tickTimedLocks() {
  let changed = false;
  for (let i = 0; i < CELL_COUNT; i++) {
    const c = G.cells[i]; if (!c || c.lockHP <= 0 || c.lockTimer <= 0) continue;
    c.lockTimer--;
    if (c.lockTimer <= 0) { c.lockTimer = 0; c.lockHP = 0; c.cracked = true; changed = true; floatAt(i, '倒计时归零 · 化裂缝', true); }
  }
  return changed;
}
function checkTurnEnd() {
  if (!G || G.ended) return false;
  if (G.score >= G.target && locksLeft() === 0) { endGame('win'); return true; }
  if (isFrozen()) return false;
  if (G.movesLeft <= 0) { endGame('lose'); return true; }
  if (!hasMove(G.cells)) { autoShuffleAfterDeadlock(); return false; }
  return false;
}
async function autoShuffleAfterDeadlock() {
  if (G.busy || G.ended) return;
  G.busy = true; banner('没有可行交换', '嘀嗒帮你重排了宝石', '', 1200); await wait(520); shuffleCells(); renderBoard({ drop: true }); G.busy = false; syncHUD();
}

/* ================= cascade resolution ================= */
async function resolveLoop(spawnHint = null, initialInfo = null) {
  let chain = 0, total = 0, anyFreeze = false;
  let info = initialInfo || analyze(G.cells, spawnHint);
  while (info) {
    chain++;
    const res = expandBlast(info.clearSet, {});
    const gain = await runWave(info, res, chain, null);
    total += gain;
    if (G.freezeUntil > 0) anyFreeze = true;
    info = analyze(G.cells, null);
  }
  return { chain, total, anyFreeze };
}

/* ================= swapping, detonating, combos ================= */
async function fireCombo(a, b) {
  const ca = G.cells[a], cb = G.cells[b]; const sa = ca.special, sb = cb.special;
  const has = t => sa === t || sb === t;
  let seeds = [a, b], opts = {}, title = '组合技', sub = '', bonus = 120;
  if (sa === 'light' && sb === 'light') {
    seeds = []; for (let i = 0; i < CELL_COUNT; i++) if (G.cells[i] && G.cells[i].lockHP <= 0) seeds.push(i);
    title = '时空奇点'; sub = '双光球 · 全盘清除，时间锁受创'; bonus = 360;
  } else if (has('light')) {
    const other = sa === 'light' ? sb : sa; const col = mostCommonColor() ?? 0;
    let n = 0;
    for (let i = 0; i < CELL_COUNT; i++) {
      const c = G.cells[i]; if (!c || c.lockHP > 0 || c.special || c.type !== col) continue;
      c.special = other; c.dir = other === 'rocket' ? (n % 2 ? 'v' : 'h') : null;
      seeds.push(i); n++;
    }
    title = '光球共鸣 · ' + SPECIAL_NAME[other]; sub = `${n} 枚${COLOR_NAME[col]}宝石变成${SPECIAL_NAME[other]}并连锁引爆`; bonus = 260;
  } else if (sa === 'rocket' && sb === 'rocket') {
    title = '十字爆破'; sub = '火箭 + 火箭 · 整行 + 整列同时清扫'; bonus = 140;
  } else if (sa === 'tnt' && sb === 'tnt') {
    title = '双重震爆'; sub = 'TNT + TNT · 两轮 5×5 大范围爆破'; bonus = 200;
  } else if (sa === 'propeller' && sb === 'propeller') {
    title = '双旋风暴'; sub = '螺旋桨 + 螺旋桨 · 两枚旋翼各横扫 3×3'; bonus = 200;
    opts.propellerTargets = [pickPropellerTarget(a), pickPropellerTarget(b)];
  } else if (has('rocket') && has('tnt')) {
    title = '轨道轰炸'; sub = '火箭 + TNT · 轨道火力与范围爆破叠加'; bonus = 200;
  } else if (has('propeller') && (has('rocket') || has('tnt'))) {
    const other = sa === 'propeller' ? sb : sa; const propIdx = sa === 'propeller' ? a : b;
    const target = pickPropellerTarget(propIdx);
    opts.propellerTargets = [target];
    if (other === 'rocket') {
      for (let k = 0; k < 8; k++) { seeds.push(idxAt(Math.floor(target / 8), k), idxAt(k, target % 8)); }
      title = '搭载火箭 · 十字风暴'; sub = '螺旋桨携带火箭飞向目标 · 在目标处绽放十字光束'; bonus = 220;
    } else {
      const r0 = Math.floor(target / 8), c0 = target % 8;
      for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) { const r = r0 + dr, cc = c0 + dc; if (inside(r, cc)) seeds.push(idxAt(r, cc)); }
      title = '搭载 TNT · 轰炸风暴'; sub = '螺旋桨携带 TNT 飞向目标 · 在目标处引爆 5×5'; bonus = 220;
    }
  } else if (sa === 'rocket' && sb === 'tnt' || sa === 'tnt' && sb === 'rocket') {
    title = '轨道轰炸'; sub = '火箭 + TNT · 轨道火力与范围爆破叠加'; bonus = 200;
  }
  const res = expandBlast(seeds, opts);
  await runWave(null, res, 1, { title, sub, cls: 'combo', bonus });
  G.sand = Math.min(9, G.sand + 1);
  await resolveLoop(null);
}
async function attemptSwap(a, b) {
  if (!G || G.busy || G.ended || G.paused || rewinding) return;
  if (!adjacent(a, b) || !G.cells[a] || !G.cells[b]) return;
  if (G.cells[a].lockHP > 0 || G.cells[b].lockHP > 0) { shakeCell(a); gameToast('时间锁固定住了方块 · 先消除它旁边的方块'); return; }
  G.busy = true; G.selected = null; G.toolMode = null;
  const before = snapshot();
  const frozen = isFrozen();
  [G.cells[a], G.cells[b]] = [G.cells[b], G.cells[a]];
  renderBoard();
  sfx('swap'); buzz(6);
  const ca = G.cells[a], cb = G.cells[b], sa = ca.special, sb = cb.special;
  const both = !!sa && !!sb;
  const lightOrd = (sa === 'light' && !sb && cb.type != null) || (sb === 'light' && !sa && ca.type != null);
  const info = analyze(G.cells, b);
  if (!both && !lightOrd && !info) {
    await wait(130);
    [G.cells[a], G.cells[b]] = [G.cells[b], G.cells[a]];
    renderBoard(); shakeCell(a); shakeCell(b); sfx('bad');
    gameToast('这样换不出匹配 · 试试把特殊棋子拖到相邻特殊棋子上');
    G.busy = false; syncHUD(); return;
  }
  if (!frozen) {
    G.history.push(before); if (G.history.length > 24) G.history.shift();
    G.movesLeft = Math.max(0, G.movesLeft - 1);
    tickTimedLocks();
    syncHUD();
  }
  await wait(100);
  if (both) {
    await fireCombo(a, b);
  } else if (lightOrd) {
    const lightIdx = sa === 'light' ? a : b; const ordIdx = sa === 'light' ? b : a;
    const color = G.cells[ordIdx].type;
    const seeds = [lightIdx];
    for (let j = 0; j < CELL_COUNT; j++) { const x = G.cells[j]; if (x && x.lockHP <= 0 && !x.special && x.type === color) seeds.push(j); }
    const res = expandBlast(seeds, { lightColor: color });
    await runWave(null, res, 1, { title: '光能汲取', sub: `清除盘面全部 ${COLOR_NAME[color]} 宝石`, cls: 'combo', bonus: 80 });
    await resolveLoop(null);
  } else if (info) {
    await resolveLoop(b, info);
  }
  G.busy = false;
  syncHUD();
  if (!frozen) checkTurnEnd();
  else if (G.freezeUntil <= performance.now()) updateFreezeHud(performance.now());
}
async function detonateAt(i) {
  if (!G || G.busy || G.ended || G.paused || rewinding) return;
  const c = G.cells[i]; if (!c || !c.special || c.lockHP > 0) return;
  G.busy = true; G.selected = null; G.toolMode = null;
  const frozen = isFrozen();
  if (!frozen) {
    G.history.push(snapshot()); if (G.history.length > 24) G.history.shift();
    G.movesLeft = Math.max(0, G.movesLeft - 1); tickTimedLocks(); syncHUD();
  }
  const name = SPECIAL_NAME[c.special];
  const res = expandBlast([i], {});
  await runWave(null, res, 1, { title: '引爆 · ' + name, sub: c.special === 'light' ? '清空盘面数量最多的颜色' : (frozen ? '冻结中引爆 · 不消耗步数' : '消耗 1 步，触发特殊效果'), cls: 'combo', bonus: 0 });
  await resolveLoop(null);
  G.busy = false; syncHUD();
  if (!frozen) checkTurnEnd();
  else if (G.freezeUntil <= performance.now()) updateFreezeHud(performance.now());
}

/* ---------- tools ---------- */
function pickBooster(kind) {
  if (!G || G.busy || G.ended || G.paused || rewinding) return;
  if (isFrozen()) { gameToast('时间冻结中，等恢复流动后再用道具'); return; }
  if (G.tools[kind] <= 0) { gameToast('本关的这个道具已经用掉了'); return; }
  if (G.movesLeft <= 0) { gameToast('步数已经用完了'); return; }
  if (kind === 'shuffle') { doShuffleTool(); return; }
  G.toolMode = G.toolMode === kind ? null : kind; G.selected = null;
  syncHUD(); sfx('click');
  if (G.toolMode === 'col') gameToast('清列已就绪 · 点击棋盘上任意方块，清除那一整列');
  else if (G.toolMode === 'row') gameToast('清行已就绪 · 点击棋盘上任意方块，清除那一整行');
  if (G.toolMode) { banner(kind === 'col' ? '清列 · 选择一列' : '清行 · 选择一行', '点击棋盘 · 消耗 1 步', '', 1100); }
}
function shuffleCells() {
  for (let attempt = 0; attempt < 120; attempt++) {
    const idxs = []; for (let i = 0; i < CELL_COUNT; i++) if (G.cells[i] && G.cells[i].lockHP <= 0) idxs.push(i);
    const pool = idxs.map(i => G.cells[i]);
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const backup = G.cells.map(c => c ? { ...c } : c);
    idxs.forEach((idx, k) => { G.cells[idx] = pool[k]; });
    if (!quickMatch(G.cells) && !has2x2(G.cells) && hasMove(G.cells)) return true;
    G.cells = backup;
  }
  const idxs = []; for (let i = 0; i < CELL_COUNT; i++) if (G.cells[i] && G.cells[i].lockHP <= 0) idxs.push(i);
  const pool = idxs.map(i => G.cells[i]);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  idxs.forEach((idx, k) => { G.cells[idx] = pool[k]; });
  return false;
}
async function doShuffleTool() {
  if (G.busy || G.ended) return;
  G.busy = true; G.tools.shuffle--; G.selected = null; G.toolMode = null;
  const board = $('#board'); if (board) board.animate([{ transform: 'rotate(0) scale(1)', opacity: 1 }, { transform: 'rotate(6deg) scale(.94)', opacity: .55 }, { transform: 'rotate(-4deg) scale(.97)', opacity: .7 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'ease-in-out' });
  sfx('rewindEnd'); await wait(210); shuffleCells(); renderBoard({ drop: true }); syncHUD();
  await wait(260); G.busy = false;
  banner('洗牌', '重排全部棋子 · 保留特殊棋子与时间锁', '', 900);
  checkTurnEnd();
}
async function executeLineTool(clickedIdx) {
  if (!G || G.busy || G.ended || G.paused || rewinding || !G.toolMode) return;
  if (isFrozen()) { gameToast('时间冻结中，等恢复流动后再用道具'); return; }
  const kind = G.toolMode; if (G.tools[kind] <= 0 || G.movesLeft <= 0) { G.toolMode = null; syncHUD(); return; }
  G.busy = true; G.selected = null; G.toolMode = null;
  const before = snapshot();
  const r0 = Math.floor(clickedIdx / 8), c0 = clickedIdx % 8;
  const seeds = [];
  for (let k = 0; k < 8; k++) seeds.push(kind === 'col' ? idxAt(k, c0) : idxAt(r0, k));
  G.tools[kind]--; G.history.push(before); if (G.history.length > 24) G.history.shift();
  G.movesLeft = Math.max(0, G.movesLeft - 1);
  fxBeam(clickedIdx, kind === 'col' ? 'v' : 'h'); sfx(kind === 'col' ? 'freeze' : 'swap'); buzz(20);
  const res = expandBlast(seeds, {});
  await runWave(null, res, 1, null);
  await resolveLoop(null);
  G.busy = false; syncHUD();
  if (!isFrozen()) checkTurnEnd(); else if (G.freezeUntil <= performance.now()) updateFreezeHud(performance.now());
}

/* ---------- rewind ---------- */
function addCracks(n) {
  let added = 0;
  for (let k = 0; k < n; k++) {
    for (let tryN = 0; tryN < 120; tryN++) {
      const i = Math.floor(Math.random() * CELL_COUNT), c = G.cells[i];
      if (c && c.lockHP <= 0 && !c.cracked) { c.cracked = true; added++; break; }
    }
  }
  return added;
}
async function doRewind() {
  if (!G || rewinding) return;
  if (G.busy) { gameToast('等这一步结算完再倒带'); return; }
  if (isFrozen()) { gameToast('时间冻结中无法倒带 · 先享受这 3 秒'); return; }
  if (G.sand <= 0) { gameToast('时砂不够了 · 消除晶体或通关补充'); sfx('bad'); return; }
  if (!G.history.length) { gameToast('还没有可以倒带的这一步'); sfx('bad'); return; }
  closeOverlay(); state.result = null; G.result = null; G.paused = false;
  rewinding = true; G.busy = true; G.ended = false; G.selected = null; G.toolMode = null;
  G.sand = Math.max(0, G.sand - 1); G.stats.rewinds++; G.rewindChain = Math.min(3, G.rewindChain + 1);
  const fx = $('#rewindFx'); app.classList.add('rewinding'); if (fx) fx.classList.add('on');
  sfx('rewind'); buzz(35);
  await wait(580);
  const snap = G.history.pop(); if (snap) restoreSnapshot(snap);
  const added = addCracks(G.rewindChain);
  app.classList.remove('rewinding'); if (fx) fx.classList.remove('on');
  rewinding = false; G.busy = false;
  renderBoard({ drop: true }); syncHUD();
  banner('分支已改写', `连续倒带 ×${G.rewindChain} · 裂缝 +${added}`, 'pink', 1400);
  sfx('rewindEnd');
}

/* ---------- end / overlays ---------- */
function endGame(result) {
  if (!G || G.ended) return;
  G.ended = true; G.result = result; G.busy = false; state.result = result;
  document.querySelectorAll('.booster').forEach(b => b.classList.remove('armed'));
  const stats = getStats(); stats.games++; if (result === 'win') stats.wins++; stats.best = Math.max(stats.best || 0, G.score); stats.bestChain = Math.max(stats.bestChain || 0, G.stats.maxChain); stats.rewinds = (stats.rewinds || 0) + G.stats.rewinds; saveStats(stats);
  recordOutcome(result);
  if (result === 'win') { sfx('win'); buzz([20, 40, 30]); } else { sfx('lose'); }
  setTimeout(() => { if (state.screen === 'game' && !overlayOpen()) showResult(result); }, 520);
}
function overlayOpen() { return !!app.querySelector('.overlay'); }
function closeOverlay() { app.querySelectorAll('.overlay').forEach(el => el.remove()); }
function openOverlay(html, cls = '') { closeOverlay(); const wrap = document.createElement('div'); wrap.className = 'overlay ' + cls; wrap.innerHTML = html; app.appendChild(wrap); }
function goalChips() {
  const chips = [`<span class="goal-chip ${G.score >= G.target ? '' : 'miss'}">分数 ${fmt(G.score)} / ${fmt(G.target)}</span>`, `<span class="goal-chip ${locksLeft() === 0 ? '' : 'miss'}">时间锁 ${locksLeft() === 0 ? '已清空' : '剩 ' + locksLeft()}</span>`];
  return `<div class="goal-chips">${chips.join('')}</div>`;
}
function showResult(result) {
  if (!G) return;
  const win = result === 'win';
  if (win) {
    const left = G.movesLeft, stars = left >= 8 ? 3 : left >= 3 ? 2 : 1;
    openOverlay(`<div class="sheet result-sheet">
      <div class="result-badge">${win ? '🏆' : ''}</div>
      <div class="kicker">TIMELINE STABILIZED</div>
      <h2>时间线收束</h2>
      <div class="result-level">第 ${G.level} 关 · ${G.info.name} · 完成</div>
      <div class="result-stars">${[1, 2, 3].map(k => `<span class="${k <= stars ? '' : 'off'}">★</span>`).join('')}</div>
      <div class="result-grid">
        <div class="result-stat"><small>最终得分</small><b>${fmt(G.score)}</b></div>
        <div class="result-stat"><small>使用步数</small><b>${G.info.moves - G.movesLeft} / ${G.info.moves}</b></div>
        <div class="result-stat"><small>剩余时砂</small><b>${G.sand}</b></div>
        <div class="result-stat"><small>倒带次数</small><b>${G.stats.rewinds}</b></div>
        <div class="result-stat"><small>时停次数</small><b>${G.stats.freezes}</b></div>
        <div class="result-stat"><small>最高连锁</small><b>×${G.stats.maxChain || 1}</b></div>
      </div>
      ${goalChips()}
      <div class="sheet-actions"><button class="btn-gold" data-act="replay"><span class="tri"></span>再玩一次</button><button class="btn-ghost" data-act="to-map">回到地图</button></div>
      <div class="result-tip">下一关还在打造中 · 这次体验主要看界面与手感，欢迎多试几次倒带。</div>
    </div>`);
  } else {
    openOverlay(`<div class="sheet result-sheet">
      <div class="result-badge lose">⏳</div>
      <div class="kicker">TIMELINE COLLAPSED</div>
      <h2>步数用完了</h2>
      <div class="result-level">第 ${G.level} 关 · ${G.info.name} · 差一点点</div>
      <div class="result-grid">
        <div class="result-stat"><small>最终得分</small><b>${fmt(G.score)}</b></div>
        <div class="result-stat"><small>倒带次数</small><b>${G.stats.rewinds}</b></div>
        <div class="result-stat"><small>剩余时砂</small><b>${G.sand}</b></div>
      </div>
      ${goalChips()}
      <div class="sheet-actions">${G.history.length > 0 && G.sand > 0 ? `<button class="btn-gold" data-act="rewind-lose"><span class="rw">◀◀</span>倒带重来 · 1 时砂</button>` : `<button class="btn-gold" data-act="replay"><span class="tri"></span>再来一局</button>`}</div>
      <div class="sheet-actions">${G.history.length > 0 && G.sand > 0 ? '<button class="btn-ghost" data-act="replay">重新开始</button>' : ''}<button class="btn-ghost" data-act="to-map">回到地图</button></div>
      <div class="result-tip">${G.history.length > 0 && G.sand > 0 ? '离胜利只差一步？花 1 枚时砂回到上一步，换一种走法。' : '你已经看见了结局——倒带不是认输，是提前知道了答案。'}</div>
    </div>`);
  }
}

/* ---------- overlays: pause / help / tutorial / settings ---------- */
function openPause() {
  if (!G || G.ended || rewinding) return;
  G.paused = true; G.pauseStart = performance.now();
  openOverlay(`<div class="sheet">
    <div class="kicker">PAUSED</div><h2>时间暂停</h2><p class="sub">第 ${G.level} 关 · ${G.info.name} · 喘口气再继续</p>
    <div class="login-card" style="margin-top:0;padding:6px 14px;box-shadow:none;background:#faf8ff">
      <div class="set-row"><div><b>音效</b><small>合成音效 · 点击即时生效</small></div><button class="switch ${state.sound ? 'on' : ''}" data-act="toggle-sound"></button></div>
      <div class="set-row" style="border-bottom:0"><div><b>触感反馈</b><small>支持振动的设备上轻震</small></div><button class="switch ${state.haptic ? 'on' : ''}" data-act="toggle-haptic"></button></div>
    </div>
    <div class="sheet-actions"><button class="btn-gold" data-act="resume"><span class="tri"></span>继续挑战</button></div>
    <div class="sheet-actions"><button class="btn-ghost" data-act="replay">重新开始</button><button class="btn-ghost" data-act="to-map">回到地图</button></div>
  </div>`);
}
function resumeGame() {
  closeOverlay();
  if (G && G.paused) { if (G.freezeUntil > 0) G.freezeUntil += performance.now() - G.pauseStart; G.paused = false; }
}
function helpSheetHTML() {
  const items = [
    ['交换与消除', '拖动或点击两颗相邻宝石交换。横竖三个同色即可消除；连锁消除会提高倍率。'],
    ['倒带 = 花 1 时砂', '按右上角「倒带」（或 Z）回到上一步：分数、剩余步数、方块位置全部回退。倒带后换个走法，就是另一条时间线。'],
    ['时间裂缝', '每连续倒带一次，棋盘上叠加裂缝：第一次 1 个、第二次 2 个、第三次 3 个（最多 3 个）。裂缝不会自己消失。'],
    ['冻结时间 3 秒', '消除带裂缝的宝石，时间立刻冻结 3 秒。倒计时内任意交换相邻宝石、不消耗步数；归零后所有结算继续。'],
    ['时间锁 · 路障', '锁住的方块不能交换、也不参与消除。消除它上下左右的方块可以震裂它，耐久归零即破碎。带红圈倒计时的锁，每完成一次有效交换倒计时 -1，归零会变成带裂缝的普通宝石。'],
    ['特殊棋子 · 怎么生成', '四连同色（横 / 竖）→ 火箭，清除整行或整列（竖向指向）；同色 2×2 → 螺旋桨；L / T 交叉（同时 3×3 塌缩）→ TNT；五连直线 → 光球。每生成 1 枚特殊棋子，补充 1 枚时砂（上限 9）。'],
    ['引爆与互换', '生成的特殊棋子保留在棋盘上：<b>再点一次</b>即可消耗 1 步引爆；也可以把它拖到相邻的特殊棋子上触发组合。光球拖到任意普通宝石上，会清除该颜色并消耗光球。'],
    ['组合 · 火箭 / TNT / 螺旋桨', '火箭+火箭：整行+整列十字；火箭+TNT：轨道轰炸；TNT+TNT：双重 5×5；螺旋桨+螺旋桨：两轮 3×3；螺旋桨+火箭/TNT：携带到随机目标处引爆；光球+任意特殊：把盘面最多的颜色全部变成该特殊并连锁引爆；光球+光球：全盘清除并重创所有时间锁。'],
    ['道具 · 洗牌 / 清列 / 清行', '每关各 1 次。洗牌免费重排棋盘，不消耗步数；清列 / 清行消耗 1 步，直接清除整列 / 整行，也会震裂线上的锁。'],
  ];
  return items.map((it, i) => `<div class="info-sec"><span class="info-num">${String(i + 1).padStart(2, '0')}</span><div><b>${it[0]}</b><p>${it[1]}</p></div></div>`).join('');
}
function openHelp() {
  openOverlay(`<div class="sheet">
    <button class="sheet-x" data-overlay-close aria-label="关闭">×</button>
    <div class="kicker">HOW TO PLAY</div><h2>玩法 / 机制</h2><p class="sub">目标：在步数耗尽前达到目标分数，并清除所有时间锁。</p>
    ${helpSheetHTML()}
    <div class="sheet-actions"><button class="btn-gold" data-overlay-close>知道了，去试试 <span class="tri"></span></button></div>
  </div>`);
}
function openTutorial() {
  if (G && !G.ended) G.paused = true, G.pauseStart = performance.now();
  openOverlay(`<div class="sheet">
    <button class="sheet-x" data-overlay-close aria-label="关闭">×</button>
    <div class="coach" style="margin-top:4px">${mascot()}<div><b>我是时钟精灵「嘀嗒」</b><p>30 秒带你熟悉时砂王庭的三件事：交换、倒带、冻结。</p></div></div>
    <div class="info-sec"><span class="info-num">01</span><div><b>滑动两颗相邻宝石</b><p>三同色消除。四连生成火箭，2×2 生成螺旋桨，L / T 生成 TNT，五连生成光球——每种特殊棋子都有酷炫的连锁效果。</p></div></div>
    <div class="info-sec"><span class="info-num">02</span><div><b>倒带是资源，不是免费撤销</b><p>点右上角「倒带」消耗 1 枚时砂，回到上一步并可以换个走法。连续倒带会留下时间裂缝。</p></div></div>
    <div class="info-sec"><span class="info-num">03</span><div><b>消除裂缝宝石 → 冻结 3 秒</b><p>冻结期间任意交换相邻宝石，不消耗步数。用这个空档拆掉时间锁，分数达标就能收束时间线。</p></div></div>
    <div class="info-sec"><span class="info-num">04</span><div><b>引爆与组合技</b><p>再点一次特殊棋子即可引爆；把两枚相邻特殊棋子互换会触发连携：火箭×火箭是十字爆破，TNT×TNT 是双重震爆，光球×任意特殊会把整盘同色宝石变成特殊棋子一起炸开。</p></div></div>
    <div class="sheet-actions"><button class="btn-gold" data-act="tutorial-go"><span class="tri"></span>去地图试试</button></div>
  </div>`);
}
function openSettings() {
  openOverlay(`<div class="sheet">
    <button class="sheet-x" data-overlay-close aria-label="关闭">×</button>
    <div class="kicker">SETTINGS</div><h2>设置</h2><p class="sub">本机预览设置 · 不会上传任何数据</p>
    <div class="login-card" style="margin-top:0;padding:6px 14px;box-shadow:none;background:#faf8ff">
      <div class="set-row"><div><b>音效</b><small>合成音效 · 即时生效</small></div><button class="switch ${state.sound ? 'on' : ''}" data-act="toggle-sound"></button></div>
      <div class="set-row" style="border-bottom:0"><div><b>触感反馈</b><small>支持振动的设备上轻震</small></div><button class="switch ${state.haptic ? 'on' : ''}" data-act="toggle-haptic"></button></div>
    </div>
    <div class="sheet-actions"><button class="btn-gold" data-overlay-close>完成</button></div>
  </div>`);
}
function resetProgress() {
  try { localStorage.removeItem('rw_preview_aura'); localStorage.removeItem('rw_preview_stats'); localStorage.removeItem('rw_preview_profile'); } catch (e) {}
  state.name = '时之旅人'; state.sound = true; state.haptic = true; state.result = null;
  if (G) { G.ended = true; G = null; }
  closeOverlay(); toast('本机进度已重置'); go('login');
}

/* ---------- navigation ---------- */
function render() {
  closeOverlay(); app.className = 'app';
  if (state.screen === 'game' && G) { syncSide(); return; }
  if (state.screen === 'pregame') { renderPreGame(state.pendingLevel || 8); return; }
  let html = '';
  if (state.screen === 'login') html = renderLogin();
  else if (state.screen === 'home') html = renderHome();
  else if (state.screen === 'map') html = renderMap();
  else if (state.screen === 'profile') html = renderProfile();
  else html = renderHome();
  app.innerHTML = html; syncSide();
  if (state.screen === 'login') { const inp = $('#loginName'); if (inp) inp.addEventListener('input', () => { state.name = (inp.value.trim() || '时之旅人').slice(0, 10); }); }
}
function go(screen) {
  if (state.screen === 'game' && G && !G.ended) { /* leaving via sidebar ends the preview round silently */ G = null; }
  state.screen = screen; state.result = null; render();
}
function openPreGame(id) {
  state.pgReturn = state.screen === 'game' || state.screen === 'pregame' ? 'map' : state.screen;
  if (state.screen === 'game' && G && !G.ended) G = null;
  state.pendingLevel = id; renderPreGame(id);
  app.querySelector('.pregame').style.position = 'absolute';
  syncSide();
}
function closePreGame() { go(state.pgReturn || 'map'); }
function syncSide() {
  const active = state.screen === 'game' ? 'game' : state.screen === 'pregame' ? 'pregame' : state.screen;
  document.querySelectorAll('#jump button').forEach(b => b.classList.toggle('active', b.dataset.jump === active));
}
function startFromPreGame() { startGame(state.pendingLevel || 8); }
function replay() { const id = G ? G.level : (state.pendingLevel || 8); startGame(id); }
function toMap() { if (G) G = null; go('map'); }

/* ---------- events ---------- */
app.addEventListener('click', e => {
  const jump = e.target.closest('[data-jump]');
  if (jump) { sfx('click'); go(jump.dataset.jump); return; }
  const node = e.target.closest('[data-node]');
  if (node) {
    const n = NODES.find(x => x.id === +node.dataset.node); if (!n) return;
    if (n.state === 'locked') { sfx('bad'); toast('先通过上一关，才能改写这一段记忆'); return; }
    sfx('click'); openPreGame(n.id); return;
  }
  const tool = e.target.closest('[data-tool]');
  if (tool) { pickBooster(tool.dataset.tool); return; }
  const act = e.target.closest('[data-act]');
  if (act) {
    const a = act.dataset.act;
    if (a === 'login') {
      const inp = $('#loginName'); if (inp && inp.value.trim()) state.name = inp.value.trim().slice(0, 10);
      saveProfile(); sfx('click'); go('home'); return;
    }
    if (a === 'continue') { sfx('click'); openPreGame(8); return; }
    if (a === 'close-pg') { sfx('click'); closePreGame(); return; }
    if (a === 'start-level') { sfx('click'); startFromPreGame(); return; }
    if (a === 'help') { openHelp(); return; }
    if (a === 'tutorial') { openTutorial(); return; }
    if (a === 'tutorial-go') { closeOverlay(); if (G) G.paused = false; go('map'); return; }
    if (a === 'settings') { openSettings(); return; }
    if (a === 'pause') { openPause(); return; }
    if (a === 'resume') { resumeGame(); return; }
    if (a === 'rewind') { doRewind(); return; }
    if (a === 'replay') { sfx('click'); if (G) G.paused = false; replay(); return; }
    if (a === 'to-map') { closeOverlay(); if (G) G.ended = true; toMap(); return; }
    if (a === 'rewind-lose') { const snapOk = G && G.history.length > 0; G.ended = false; G.result = null; state.result = null; closeOverlay(); if (snapOk) { G.busy = false; doRewind(); } return; }
    if (a === 'toggle-sound') { state.sound = !state.sound; saveProfile(); const sw = act.closest('.set-row')?.querySelector('.switch'); if (sw) sw.classList.toggle('on', state.sound); if (state.sound) sfx('click'); return; }
    if (a === 'toggle-haptic') { state.haptic = !state.haptic; saveProfile(); act.classList.toggle('on', state.haptic); buzz(15); return; }
    if (a === 'reset-progress') { resetProgress(); return; }
  }
  const oc = e.target.closest('[data-overlay-close]');
  if (oc) {
    const wasPaused = G && G.paused && state.screen === 'game';
    if (wasPaused) { resumeGame(); } else { closeOverlay(); if (state.screen === 'pregame' && oc.classList.contains('sheet-x')) {} }
    return;
  }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    const ov = app.querySelector('.overlay');
    if (ov) { const wasPaused = G && G.paused && state.screen === 'game'; if (wasPaused) resumeGame(); else closeOverlay(); }
    else if (state.screen === 'pregame') closePreGame();
  }
  if ((e.key === 'z' || e.key === 'Z') && state.screen === 'game') doRewind();
  if ((e.key === 'p' || e.key === 'P') && state.screen === 'game' && G && !G.ended) { if (G.paused) resumeGame(); else openPause(); }
});
$('#jump').addEventListener('click', e => {
  const b = e.target.closest('[data-jump]'); if (!b) return;
  const k = b.dataset.jump; sfx('click');
  if (k === 'pregame') { if (state.screen === 'game' && G && !G.ended) G = null; state.pgReturn = 'home'; state.pendingLevel = 8; state.screen = 'pregame'; renderPreGame(8); syncSide(); return; }
  if (k === 'game') { startGame(8); return; }
  go(k);
});

/* ---------- responsive stage scaling ---------- */
function fitStage() {
  const wrap = $('#stageWrap');
  const w = window.innerWidth, h = window.innerHeight;
  const framed = w >= 560;
  document.body.classList.toggle('unframed', !framed);
  if (!framed) {
    wrap.style.transform = 'none'; wrap.style.width = '390px'; wrap.style.height = '844px';
    const sc = Math.min(w / 390, h / 844);
    document.documentElement.style.setProperty('--scale', '1');
    wrap.style.transform = `scale(${sc})`;
    wrap.style.width = '390px'; wrap.style.height = '844px';
    wrap.style.flex = 'none';
    // keep layout centered in small viewports
    document.querySelector('.desktop-layout').style.padding = '0';
    document.querySelector('.desktop-layout').style.width = (390 * sc) + 'px';
    document.querySelector('.desktop-layout').style.height = (844 * sc) + 'px';
    document.querySelector('.desktop-layout').style.margin = 'auto';
    document.querySelector('.desktop-layout').style.position = 'absolute';
    document.querySelector('.desktop-layout').style.left = '50%'; document.querySelector('.desktop-layout').style.top = '50%';
    document.querySelector('.desktop-layout').style.transform = 'translate(-50%,-50%)';
    wrap.style.transformOrigin = 'center center';
    wrap.style.position = 'absolute'; wrap.style.left = '50%'; wrap.style.top = '50%'; wrap.style.transform = `translate(-50%,-50%) scale(${sc})`;
    wrap.style.transformOrigin = 'center center';
  } else {
    const sideW = w >= 1100 ? 322 + 46 : 0;
    const availW = Math.min(880 - sideW, w - 60);
    const sc = Math.min((h - 34) / 844, (w - sideW - 70) / 390, 1.02);
    wrap.style.position = 'relative'; wrap.style.left = 'auto'; wrap.style.top = 'auto'; wrap.style.transform = `scale(${sc})`; wrap.style.transformOrigin = 'center center';
    // reserve layout space after transform
    wrap.style.margin = `${(844 * sc - 844) / 2}px ${(390 * sc - 390) / 2}px`;
    const dl = document.querySelector('.desktop-layout'); dl.style.cssText = '';
    wrap.style.transform = `scale(${sc})`;
  }
}
addEventListener('resize', fitStage);
const toastEl = document.getElementById('toast');
if (toastEl) document.querySelector('.phone-frame').appendChild(toastEl);

/* ---------- boot ---------- */
render();
fitStage();
window.__rw = {
  state, get game() { return G; },
  go, startGame, openPreGame, doRewind, attemptSwap, pickBooster, executeLineTool, analyze, hasMove, getAura, resetProgress,
  renderBoard, resolveLoop, expandBlast, syncHUD, handleTap,
  forceWin() { if (!G) return; G.score = G.target; G.cells.forEach(c => { if (c && c.lockHP > 0) { c.lockHP = 0; c.lockTimer = 0; } }); renderBoard(); syncHUD(); },
};
})();
