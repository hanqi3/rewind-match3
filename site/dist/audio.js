/* 倒带三消 · 原创程序化音频引擎（纯 WebAudio，无任何外部素材）
 * - BGM：两套原创循环曲（home 主页 / game 对局），八分音符前瞻调度器实时合成
 * - SFX：交换、连锁升调消除、冻结、倒带、火箭/TNT/螺旋桨/光球/Combo/道具/胜负/UI
 * - 首次用户手势后由 RWAudio.unlock() 启动，不自动播放；音乐/音效可独立开关
 */
(function (global) {
  'use strict';

  var ctx = null, master = null, comp = null, musicBus = null, sfxBus = null, noiseBuf = null;
  var unlocked = false, musicEnabled = true, sfxEnabled = true;
  var MUSIC_LEVEL = 0.62, SFX_LEVEL = 0.9;
  var requestedMode = null, currentMode = null, timer = null, nextTime = 0, step = 0, notesScheduled = 0;
  var lastPlay = {};

  /* ---------------- 曲目数据（MIDI 音高，C 大调 / F 大调，原创旋律） ---------------- */
  var TRACKS = {
    /* 主页：F 大调 76 BPM，温暖八音盒 + 柔和铺底，八小节循环 */
    home: {
      bpm: 76, style: 'musicbox',
      chords: [
        [53, 57, 60, 64], [48, 55, 60, 64], [50, 57, 60, 65], [46, 53, 58, 62],
        [53, 57, 60, 67], [45, 52, 57, 60], [46, 53, 58, 62], [48, 55, 58, 65]
      ],
      lead: [
        [[0, 72], [3, 69], [4, 65], [6, 67]],
        [[0, 64], [2, 67], [4, 72], [6, 71]],
        [[0, 74], [3, 72], [4, 69], [6, 65]],
        [[0, 67], [2, 74], [4, 72], [6, 70]],
        [[0, 69], [3, 72], [4, 74], [6, 72]],
        [[0, 67], [2, 64], [4, 60], [6, 64]],
        [[0, 70], [3, 69], [4, 67], [6, 65]],
        [[0, 64], [2, 67], [4, 65], [6, 60]]
      ]
    },
    /* 对局：C 大调 108 BPM，木质拨弦 + 轻沙锤，八小节循环，轻快不抢戏 */
    game: {
      bpm: 108, style: 'pluck',
      chords: [
        [57, 64, 69, 72], [53, 60, 65, 69], [48, 55, 60, 64], [55, 62, 67, 71],
        [57, 64, 69, 72], [53, 60, 65, 69], [48, 55, 60, 64], [55, 62, 67, 71]
      ],
      lead: [
        [[0, 76], [2, 72], [3, 69], [5, 72], [6, 74]],
        [[0, 72], [2, 69], [3, 65], [5, 69], [6, 72]],
        [[0, 76], [2, 72], [3, 67], [5, 72], [6, 76]],
        [[0, 74], [2, 71], [3, 67], [5, 71], [6, 74]],
        [[0, 76], [2, 79], [3, 76], [5, 72], [6, 69]],
        [[0, 72], [2, 74], [3, 72], [5, 69], [6, 65]],
        [[0, 67], [2, 72], [3, 76], [5, 72], [6, 67]],
        [[0, 71], [2, 74], [3, 79], [5, 76], [6, 74]]
      ]
    }
  };

  function midi(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  /* ---------------- 基础设施 ---------------- */
  function ensureCtx() {
    if (ctx) return ctx;
    var AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
    } catch (e) { ctx = null; return null; }
    master = ctx.createGain(); master.gain.value = 1;
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 18; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.22;
    master.connect(comp); comp.connect(ctx.destination);
    musicBus = ctx.createGain(); musicBus.gain.value = musicEnabled ? MUSIC_LEVEL : 0; musicBus.connect(master);
    sfxBus = ctx.createGain(); sfxBus.gain.value = sfxEnabled ? SFX_LEVEL : 0; sfxBus.connect(master);
    // 白噪声缓冲（1 秒）
    noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 1.0), ctx.sampleRate);
    var d = noiseBuf.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  }

  function ramp(param, v, dur) {
    try {
      var t = ctx.currentTime;
      param.cancelScheduledValues(t);
      param.setValueAtTime(Math.max(0.0001, param.value), t);
      param.exponentialRampToValueAtTime(Math.max(0.0001, v), t + (dur || 0.2));
    } catch (e) { try { param.value = v; } catch (e2) {} }
  }

  /* 振荡器 + 包络（可带滑音/滤波） */
  function tone(kind, f, t, dur, peak, dest, o) {
    o = o || {};
    var osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = kind || 'sine';
    osc.frequency.setValueAtTime(Math.max(20, f), t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + dur * (o.slide || 1));
    if (o.detune) osc.detune.setValueAtTime(o.detune, t);
    var a = Math.min(o.a || 0.008, dur * 0.5);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    if (o.hold) g.gain.setValueAtTime(Math.max(0.0002, peak), t + Math.min(dur * 0.55, a + o.hold));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (o.filter) {
      var flt = ctx.createBiquadFilter();
      flt.type = o.filter; flt.Q.value = o.q == null ? 0.9 : o.q;
      flt.frequency.setValueAtTime(o.ff || 1200, t);
      if (o.ffTo) flt.frequency.exponentialRampToValueAtTime(o.ffTo, t + dur);
      osc.connect(flt); flt.connect(g);
    } else osc.connect(g);
    g.connect(dest);
    osc.start(t); osc.stop(t + dur + 0.04);
    return osc;
  }

  /* 噪声（带通/高通/低通 + 扫频） */
  function noise(t, dur, peak, dest, o) {
    o = o || {};
    if (!noiseBuf) return;
    var src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    var flt = ctx.createBiquadFilter();
    flt.type = o.type || 'bandpass';
    flt.frequency.setValueAtTime(o.f || 1200, t);
    if (o.fTo) flt.frequency.exponentialRampToValueAtTime(Math.max(30, o.fTo), t + dur);
    flt.Q.value = o.q == null ? 0.8 : o.q;
    var g = ctx.createGain();
    var a = Math.min(o.a || 0.006, dur * 0.4);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt); flt.connect(g); g.connect(dest);
    src.start(t, Math.random() * 0.4); src.stop(t + dur + 0.04);
  }

  /* 钟琴音色：基频 + 不谐和金属泛音 */
  function bell(t, f, peak, dur, dest) {
    tone('sine', f, t, dur, peak, dest, { a: 0.005 });
    tone('sine', f * 2.01, t, dur * 0.55, peak * 0.28, dest, { a: 0.004 });
    tone('sine', f * 3.98, t, dur * 0.28, peak * 0.1, dest, { a: 0.003 });
  }
  /* 木质拨弦 / 马林巴 */
  function plank(t, f, peak, dur, dest) {
    tone('triangle', f, t, dur, peak, dest, { a: 0.004, filter: 'lowpass', ff: Math.min(5200, f * 5), ffTo: Math.max(300, f * 1.4) });
    tone('sine', f * 2, t, dur * 0.5, peak * 0.32, dest, { a: 0.003 });
    tone('sine', f * 4.02, t, dur * 0.18, peak * 0.1, dest, { a: 0.002 });
  }

  /* ---------------- BGM 调度器 ---------------- */
  function scheduleStep(tr, st, t, stepDur) {
    var bar = Math.floor(st / 8) % tr.chords.length, pos = st % 8;
    var chord = tr.chords[bar], lead = tr.lead[bar];
    var i, k;
    if (tr.style === 'musicbox') {
      // 八音盒琶音
      var arp = [0, 1, 2, 3, 2, 1, 2, 3];
      var note = chord[arp[pos]];
      bell(t, midi(note + (pos === 3 || pos === 6 ? 12 : 0)), 0.085, 0.85, musicBus);
      if (pos === 0) {
        // 低音 + 柔和铺底
        tone('sine', midi(chord[0] - 12), t, 2.4, 0.11, musicBus, { a: 0.09, hold: 0.8 });
        tone('triangle', midi(chord[1]), t, 2.8, 0.035, musicBus, { a: 0.5, detune: 4 });
        tone('triangle', midi(chord[3]), t + 0.05, 2.8, 0.03, musicBus, { a: 0.55, detune: -5 });
      }
      if (pos === 4) tone('sine', midi(chord[0]), t, 1.5, 0.06, musicBus, { a: 0.04 });
      for (i = 0; i < lead.length; i++) if (lead[i][0] === pos) bell(t + 0.01, midi(lead[i][1]), 0.1, 1.25, musicBus);
    } else {
      // 对局：拨弦分解和弦 + 贝斯 + 沙锤 + 马林巴旋律
      var arp2 = [0, 2, 1, 3, 2, 0, 3, 1];
      plank(t, midi(chord[arp2[pos]] + (pos === 1 || pos === 6 ? 12 : 0)), 0.08, 0.34, musicBus);
      if (pos === 0 || pos === 4) {
        tone('sine', midi(chord[0] - 12), t, 0.55, 0.15, musicBus, { a: 0.012, hold: 0.12 });
        noise(t, 0.05, 0.022, musicBus, { type: 'highpass', f: 6000 });
      }
      if (pos % 2 === 1) noise(t, 0.045, 0.018, musicBus, { type: 'highpass', f: 7200 });
      for (i = 0; i < lead.length; i++) if (lead[i][0] === pos) plank(t + 0.005, midi(lead[i][1]), 0.085, 0.5, musicBus);
    }
    notesScheduled++;
  }

  function schedulerTick() {
    if (!ctx || !currentMode || !musicEnabled) return;
    var tr = TRACKS[currentMode];
    if (!tr) return;
    var stepDur = 60 / tr.bpm / 2;
    if (nextTime < ctx.currentTime - 0.25) nextTime = ctx.currentTime + 0.06;
    var guard = 0;
    while (nextTime < ctx.currentTime + 0.42 && guard++ < 16) {
      scheduleStep(tr, step, nextTime, stepDur);
      nextTime += stepDur; step++;
    }
  }

  function stopScheduler() {
    if (timer) { clearInterval(timer); timer = null; }
  }
  function startScheduler() {
    if (timer) return;
    timer = setInterval(schedulerTick, 80);
    schedulerTick();
  }

  /* ---------------- 音效表 ---------------- */
  var SFX = {
    click: function (t, bus) {
      tone('sine', 880, t, 0.07, 0.12, bus, { to: 1320 });
      tone('triangle', 1760, t + 0.012, 0.05, 0.045, bus);
    },
    open: function (t, bus) {
      tone('sine', 520, t, 0.11, 0.11, bus, { to: 820 });
      tone('sine', 780, t + 0.055, 0.1, 0.07, bus, { to: 1040 });
    },
    close: function (t, bus) {
      tone('sine', 820, t, 0.09, 0.09, bus, { to: 520 });
      tone('sine', 520, t + 0.045, 0.09, 0.06, bus);
    },
    swap: function (t, bus) {
      tone('triangle', 400, t, 0.1, 0.11, bus, { to: 660 });
      noise(t, 0.08, 0.028, bus, { type: 'highpass', f: 2600 });
    },
    bad: function (t, bus) {
      tone('square', 190, t, 0.17, 0.06, bus, { to: 120, filter: 'lowpass', ff: 700 });
    },
    /* 消除：连锁越高音越高（每链升 2 个半音，上限 6 链），并叠加上行泛音 */
    match: function (t, bus, o) {
      var c = Math.max(1, Math.min(6, o.chain || 1));
      var base = 523.25 * Math.pow(2, (c - 1) * 2 / 12);
      tone('triangle', base, t, 0.26 + c * 0.035, 0.15, bus, { to: base * 1.5, a: 0.005 });
      tone('sine', base * 2, t + 0.015, 0.2, 0.06 + c * 0.012, bus);
      var extra = Math.min(3, c - 1);
      for (var k = 1; k <= extra; k++) {
        tone('sine', base * Math.pow(2, k * 4 / 12) * 2, t + k * 0.045, 0.22, 0.075, bus, { a: 0.004 });
      }
      if (c >= 3) bell(t + 0.05, base * 4, 0.05, 0.5, bus);
    },
    crystal: function (t, bus) {
      bell(t, 1568, 0.085, 0.34, bus);
      bell(t + 0.07, 2093, 0.075, 0.4, bus);
    },
    lockHit: function (t, bus) {
      tone('square', 230, t, 0.07, 0.07, bus, { to: 170, filter: 'lowpass', ff: 1100 });
      noise(t, 0.06, 0.06, bus, { type: 'bandpass', f: 700, q: 1.6 });
    },
    lock: function (t, bus) {
      noise(t, 0.22, 0.18, bus, { type: 'bandpass', f: 480, fTo: 160, q: 1.0 });
      tone('square', 130, t, 0.24, 0.14, bus, { to: 58, filter: 'lowpass', ff: 600 });
      bell(t + 0.03, 1180, 0.05, 0.35, bus);
    },
    freeze: function (t, bus) {
      var seq = [1760, 1568, 1318, 1046, 880, 698];
      for (var k = 0; k < seq.length; k++) bell(t + k * 0.048, seq[k], 0.085 - k * 0.006, 0.65, bus);
      noise(t, 0.6, 0.05, bus, { type: 'highpass', f: 5200, fTo: 1800, a: 0.05 });
      tone('sine', 1760, t, 0.8, 0.035, bus, { a: 0.05, to: 1318 });
    },
    freezeEnd: function (t, bus) {
      bell(t, 1318, 0.07, 0.3, bus);
      bell(t + 0.07, 880, 0.06, 0.4, bus);
    },
    rewind: function (t, bus) {
      tone('sawtooth', 170, t, 0.62, 0.065, bus, { to: 1500, filter: 'lowpass', ff: 500, ffTo: 3400, q: 2 });
      noise(t, 0.62, 0.065, bus, { type: 'bandpass', f: 650, fTo: 3600, q: 1.4, a: 0.04 });
      for (var k = 0; k < 4; k++) tone('square', 440 * Math.pow(2, k * 5 / 12), t + 0.1 + k * 0.1, 0.07, 0.028, bus, { filter: 'lowpass', ff: 1800 });
      tone('sine', 70, t, 0.5, 0.1, bus, { a: 0.04 });
    },
    rewindEnd: function (t, bus) {
      tone('triangle', 1300, t, 0.3, 0.1, bus, { to: 280 });
      tone('sine', 660, t + 0.02, 0.32, 0.06, bus, { to: 180 });
      noise(t, 0.2, 0.04, bus, { type: 'highpass', f: 2500, fTo: 600 });
    },
    rocket: function (t, bus) {
      noise(t, 0.42, 0.14, bus, { type: 'bandpass', f: 1900, fTo: 280, q: 1.1 });
      tone('sawtooth', 640, t, 0.4, 0.085, bus, { to: 130, filter: 'lowpass', ff: 1900, ffTo: 420 });
    },
    tnt: function (t, bus) {
      tone('sine', 135, t, 0.58, 0.34, bus, { to: 32, a: 0.004 });
      tone('triangle', 74, t + 0.02, 0.42, 0.16, bus, { to: 30 });
      noise(t, 0.52, 0.25, bus, { type: 'lowpass', f: 1100, fTo: 100, q: 0.6 });
    },
    propeller: function (t, bus) {
      var seq = [360, 520, 420, 600, 470, 540];
      for (var k = 0; k < seq.length; k++) tone('triangle', seq[k], t + k * 0.058, 0.09, 0.1, bus, { a: 0.004, filter: 'lowpass', ff: 2600 });
      noise(t, 0.46, 0.035, bus, { type: 'bandpass', f: 1500, fTo: 700, q: 2.2, a: 0.03 });
      tone('sine', 150, t, 0.45, 0.08, bus, { to: 260, a: 0.03 });
    },
    light: function (t, bus) {
      var seq = [1046.5, 1318.5, 1568, 2093, 2637, 3136];
      for (var k = 0; k < seq.length; k++) bell(t + k * 0.052, seq[k], 0.09 - k * 0.007, 0.55, bus);
      tone('sine', 261.6, t, 0.6, 0.06, bus, { a: 0.03 });
      noise(t, 0.5, 0.035, bus, { type: 'highpass', f: 5200, a: 0.03 });
    },
    combo: function (t, bus, o) {
      var lv = Math.max(1, Math.min(3, o.level || 1));
      var root = 523.25 * (lv >= 2 ? 1 : 0.75);
      var scale = [0, 4, 7, 12, 16, 19, 24];
      for (var k = 0; k < 4 + lv; k++) {
        bell(t + k * 0.032, root * Math.pow(2, scale[Math.min(scale.length - 1, k)] / 12), 0.1, 0.55, bus);
      }
      tone('sine', 140 + lv * 20, t, 0.55, 0.22, bus, { to: 48, a: 0.005 });
      noise(t, 0.55, 0.09, bus, { type: 'bandpass', f: 2600, fTo: 500, q: 1.0 });
      if (lv >= 2) tone('triangle', root * 2, t + 0.2, 0.5, 0.06, bus, { a: 0.02 });
    },
    win: function (t, bus) {
      var seq = [[0, 72], [0.13, 76], [0.26, 79], [0.42, 84], [0.62, 79], [0.76, 84], [0.9, 88]];
      for (var k = 0; k < seq.length; k++) {
        var f = midi(seq[k][1]);
        bell(t + seq[k][0], f, 0.15, k === seq.length - 1 ? 1.4 : 0.75, bus);
        plank(t + seq[k][0], f / 2, 0.09, 0.5, bus);
      }
      [60, 64, 67, 72].forEach(function (m) { tone('triangle', midi(m), t + 0.3, 1.6, 0.05, bus, { a: 0.08 }); });
      tone('sine', midi(36), t + 0.42, 1.2, 0.16, bus, { a: 0.02 });
      noise(t + 0.9, 0.5, 0.04, bus, { type: 'highpass', f: 5600, a: 0.05 });
    },
    lose: function (t, bus) {
      var seq = [67, 64, 60, 57];
      for (var k = 0; k < seq.length; k++) {
        tone('triangle', midi(seq[k]), t + k * 0.22, 0.5, 0.12, bus, { a: 0.02, filter: 'lowpass', ff: 1400 });
        tone('sine', midi(seq[k] - 12), t + k * 0.22, 0.55, 0.06, bus, { a: 0.03 });
      }
      tone('sine', midi(45), t + 0.66, 1.3, 0.12, bus, { a: 0.08 });
      noise(t + 0.66, 1.0, 0.025, bus, { type: 'lowpass', f: 400, a: 0.1 });
    },
    star: function (t, bus, o) {
      var f = 523.25 * Math.pow(2, ((o.index || 0) * 3 + 4) / 12);
      bell(t, f, 0.13, 0.9, bus);
      bell(t + 0.07, f * 1.5, 0.09, 0.8, bus);
      noise(t, 0.3, 0.03, bus, { type: 'highpass', f: 6400, a: 0.03 });
    },
    hint: function (t, bus) {
      bell(t, 1046.5, 0.07, 0.35, bus);
      bell(t + 0.13, 1318.5, 0.07, 0.45, bus);
    },
    boosterShuffle: function (t, bus) {
      var seq = [72, 74, 76, 79, 81, 84, 88];
      for (var k = 0; k < seq.length; k++) plank(t + k * 0.052, midi(seq[k]), 0.11, 0.28, bus);
      noise(t, 0.42, 0.05, bus, { type: 'bandpass', f: 900, fTo: 3200, q: 2.2, a: 0.05 });
      tone('sine', 140, t, 0.4, 0.1, bus, { to: 280 });
    },
    /* 消除列道具：上行滑音 + 能量充能 */
    boosterCol: function (t, bus) {
      tone('sawtooth', 240, t, 0.34, 0.08, bus, { to: 1700, filter: 'lowpass', ff: 600, ffTo: 3800, q: 2 });
      for (var k = 0; k < 5; k++) bell(t + 0.05 + k * 0.055, midi(72 + k * 4), 0.075, 0.4, bus);
      noise(t, 0.36, 0.06, bus, { type: 'bandpass', f: 1200, fTo: 4800, q: 1.2 });
    },
    /* 消除行道具：横向扫频收束 + 低频冲击 */
    boosterRow: function (t, bus) {
      noise(t, 0.4, 0.11, bus, { type: 'bandpass', f: 3800, fTo: 260, q: 1.1 });
      tone('triangle', 900, t, 0.36, 0.09, bus, { to: 220, filter: 'lowpass', ff: 2600, ffTo: 500 });
      tone('sine', 120, t + 0.2, 0.3, 0.18, bus, { to: 46 });
    },
    propsBurst: function (t, bus) {
      bell(t, 1174.7, 0.07, 0.3, bus);
      bell(t + 0.05, 1568, 0.07, 0.35, bus);
    }
  };

  /* ---------------- 对外接口 ---------------- */
  function unlock() {
    if (!ensureCtx()) return false;
    if (ctx.state === 'suspended') { try { ctx.resume().catch(function () {}); } catch (e) {} }
    if (!unlocked) { unlocked = true; nextTime = ctx.currentTime + 0.12; }
    if (requestedMode) {
      startScheduler();
      // 首次启动或模式切换时从头排期
      if (currentMode !== requestedMode) { currentMode = requestedMode; step = 0; nextTime = ctx.currentTime + 0.12; }
    }
    return true;
  }

  function sfx(name, opts) {
    if (!sfxEnabled || !ctx || !unlocked || ctx.state !== 'running') return false;
    var fn = SFX[name];
    if (!fn) return false;
    var t = ctx.currentTime + 0.004;
    var gap = opts && opts.minGap != null ? opts.minGap : 0.026;
    if (lastPlay[name] && t - lastPlay[name] < gap && !(opts && opts.force)) return false;
    lastPlay[name] = t;
    try { fn(t, sfxBus, opts || {}); return true; } catch (e) { return false; }
  }

  function startMusic(mode) {
    requestedMode = mode === 'game' ? 'game' : (mode ? 'home' : null);
    if (!ctx || !requestedMode) return;
    if (currentMode !== requestedMode || !timer) {
      currentMode = requestedMode; step = 0; nextTime = ctx.currentTime + 0.12;
    }
    if (ctx.state === 'suspended') { try { ctx.resume().catch(function () {}); } catch (e) {} }
    if (musicEnabled) startScheduler();
  }
  function stopMusic() { requestedMode = null; currentMode = null; stopScheduler(); }

  function setMusic(on) {
    musicEnabled = !!on;
    if (!ctx) return;
    ramp(musicBus.gain, musicEnabled ? MUSIC_LEVEL : 0, 0.25);
    if (musicEnabled) {
      if (requestedMode) { nextTime = ctx.currentTime + 0.08; startScheduler(); }
    }
  }
  function setSfx(on) {
    sfxEnabled = !!on;
    if (!ctx) return;
    ramp(sfxBus.gain, sfxEnabled ? SFX_LEVEL : 0, 0.08);
  }

  // 页签隐藏时挂起音频，返回时恢复（避免后台堆积排期）
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', function () {
      if (!ctx) return;
      try {
        if (document.hidden) { ctx.suspend().catch(function () {}); }
        else if (unlocked) { ctx.resume().then(function () { nextTime = ctx.currentTime + 0.1; }).catch(function () {}); }
      } catch (e) {}
    });
  }

  var API = { effectsBus:function(){return sfxBus},
    unlock: unlock,
    sfx: sfx,
    play: sfx,
    startMusic: startMusic,
    setMusicMode: startMusic,
    stopMusic: stopMusic,
    setMusic: setMusic,
    setSfx: setSfx,
    getState: function () {
      return {
        supported: !!(global.AudioContext || global.webkitAudioContext),
        unlocked: unlocked, ctxState: ctx ? ctx.state : 'none',
        musicEnabled: musicEnabled, sfxEnabled: sfxEnabled,
        requestedMode: requestedMode, currentMode: currentMode,
        musicGain: musicBus ? +musicBus.gain.value.toFixed(3) : 0, sfxGain: sfxBus ? +sfxBus.gain.value.toFixed(3) : 0,
        notesScheduled: notesScheduled, timerRunning: !!timer, tracks: Object.keys(TRACKS), sfxNames: Object.keys(SFX)
      };
    }
  };
  global.RWAudio = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);

