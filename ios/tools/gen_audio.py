#!/usr/bin/env python3
"""Original procedural audio for Rewind Match-3 (native iOS).

Every sample is synthesized from scratch with numpy: no samples, no external
assets, no network. Output: 44.1 kHz / 16-bit PCM mono WAV files in
../Resources/Sounds.

  bgm_lobby.wav  64.0 s   seamless loop   75 BPM, 20 bars, D major   warm / dreamy
  bgm_game.wav   68.6 s   seamless loop  112 BPM, 32 bars, G major   bright / bouncy
  + 23 short SFX (tap, match x4, cascade x3, crystal, rocket, tnt, light,
    propeller, combo, shuffle, rowClear, colClear, freeze, rewind, lock, win, lose)

Seamless loops: every note tail, reverb tail and noise bed is generated
circularly over the loop length, so the last sample flows into the first one.
Nothing is faded in or out on the music beds.

Usage:  python gen_audio.py [--only bgm|sfx|all]
Requires numpy (tested with Python 3.12 / numpy 1.26).
"""
from __future__ import annotations

import sys
import time
import wave
from pathlib import Path

import numpy as np

SR = 44100
TAU = 2.0 * np.pi
HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "Resources" / "Sounds"
OUT.mkdir(parents=True, exist_ok=True)

# ----------------------------------------------------------------------------
# basic helpers
# ----------------------------------------------------------------------------

def midi_hz(m: float) -> float:
    return 440.0 * (2.0 ** ((m - 69) / 12.0))


def _attack(n: int, attack: float) -> np.ndarray:
    """Raised-cosine fade-in over `attack` seconds (0 if attack <= 0)."""
    env = np.ones(n)
    k = int(attack * SR)
    if k > 1:
        k = min(k, n)
        env[:k] = 0.5 - 0.5 * np.cos(np.linspace(0.0, np.pi, k))
    return env


def _tail(sig: np.ndarray, fade: float) -> np.ndarray:
    """Cosine fade-out over the last `fade` seconds to guarantee a clean end."""
    out = sig.copy()
    n = len(out)
    k = int(fade * SR)
    if k > 1:
        k = min(k, n)
        out[n - k:] *= 0.5 + 0.5 * np.cos(np.linspace(0.0, np.pi, k))
    return out


def place(buf: np.ndarray, start_sec: float, sig: np.ndarray, gain: float = 1.0) -> None:
    s = int(round(start_sec * SR))
    e = min(len(buf), s + len(sig))
    if e > s:
        buf[s:e] += sig[:e - s] * gain


def band_noise(n: int, f_lo, f_hi, rng, order: int = 2) -> np.ndarray:
    """White noise filtered in the frequency domain with smooth Butterworth-
    style magnitude masks. f_lo/f_hi may be scalars or sequences (masks summed);
    f_hi may be None (low-pass only). Returns unit-std noise."""
    if n <= 1:
        return np.zeros(n)
    white = rng.standard_normal(n)
    spec = np.fft.rfft(white)
    f = np.fft.rfftfreq(n, 1.0 / SR)
    mask = np.zeros_like(f)
    lo_list = f_lo if isinstance(f_lo, (list, tuple, np.ndarray)) else [f_lo]
    hi_list = f_hi if isinstance(f_hi, (list, tuple, np.ndarray)) else [f_hi]
    for k in range(max(len(lo_list), len(hi_list))):
        lo = lo_list[min(k, len(lo_list) - 1)]
        hi = hi_list[min(k, len(hi_list) - 1)]
        if lo is None or lo <= 0:
            m = np.ones_like(f)
        else:
            m = 1.0 / np.sqrt(1.0 + (lo / np.maximum(f, 1e-6)) ** (2 * order))
        if hi is not None:
            m = m * (1.0 / np.sqrt(1.0 + (f / hi) ** (2 * order)))
        mask += m
    mask /= max(1, max(len(lo_list), len(hi_list)))
    out = np.fft.irfft(spec * mask, n)
    std = np.std(out)
    return out / std if std > 1e-12 else out


def whoosh(n: int, centers, rng, width: float = 0.8) -> np.ndarray:
    """Airy noise built from stacked log-Gaussian bands around `centers`."""
    white = rng.standard_normal(n)
    spec = np.fft.rfft(white)
    f = np.fft.rfftfreq(n, 1.0 / SR)
    mask = np.zeros_like(f)
    for c in centers:
        mask += np.exp(-0.5 * (np.log2(np.maximum(f, 1e-3) / c) / (width / 2.2)) ** 2)
    out = np.fft.irfft(spec * mask, n)
    std = np.std(out)
    return out / std if std > 1e-12 else out


# ----------------------------------------------------------------------------
# instrument partial tables:  (ratio, amplitude, decay_multiplier)
# ----------------------------------------------------------------------------

P_GLOCK = [(1.0, 1.0, 1.0), (2.76, 0.34, 2.2), (5.40, 0.14, 3.6), (8.93, 0.06, 5.0)]
P_MARIMBA = [(1.0, 1.0, 1.0), (4.0, 0.24, 2.4), (9.2, 0.07, 4.5)]
P_BELL = [(1.0, 1.0, 1.0), (2.0, 0.45, 1.5), (3.0, 0.20, 2.4), (4.2, 0.10, 3.2), (5.4, 0.05, 4.2)]
P_GLASS = [(1.0, 1.0, 1.0), (2.0, 0.26, 1.9), (3.01, 0.13, 2.9), (4.07, 0.07, 3.8)]
P_PLUCK = [(1.0, 1.0, 1.0), (2.0, 0.55, 1.5), (3.0, 0.30, 2.2), (4.0, 0.16, 3.1), (5.0, 0.08, 4.0)]
P_LEAD = [(1.0, 1.0, 1.0), (2.0, 0.30, 1.6), (3.0, 0.16, 2.2), (4.0, 0.07, 3.0), (5.0, 0.04, 3.6)]


def tone(f: float, dur: float, partials, decay: float = 4.0, attack: float = 0.004,
         tail: float = 0.05) -> np.ndarray:
    """Additive decaying (inharmonic) tone."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    out = np.zeros(n)
    for ratio, amp, dm in partials:
        fr = f * ratio
        if fr > 0.45 * SR or fr <= 0:
            continue
        out += amp * np.sin(TAU * fr * t) * np.exp(-t * decay * dm)
    out *= _attack(n, attack)
    return _tail(out, tail)


def epiano_tone(f: float, dur: float, decay: float = 2.5, tine: float = 0.22,
                attack: float = 0.008, tail: float = 0.08) -> np.ndarray:
    """Warm FM-ish electric piano: body + decaying tine brightness."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    path = 0.55 * np.exp(-t * decay * 5.0) + 0.45
    mod = tine * path * np.sin(TAU * f * 2.0 * t)
    car = np.sin(TAU * f * t + mod)
    car += 0.25 * np.sin(TAU * f * 2.0 * t + 0.5 * mod) * np.exp(-t * decay * 1.3)
    car += 0.055 * np.sin(TAU * f * 3.0 * t) * np.exp(-t * decay * 2.2)
    car *= np.exp(-t * decay) * _attack(n, attack)
    return _tail(car, tail)


def pad_tone(f: float, dur: float, attack: float = 0.8, release: float = 1.3,
             detune: float = 0.004, harmonics: int = 6, decay: float = 0.0,
             phase: float = 0.0) -> np.ndarray:
    """Soft triple-detuned pad voice with slow attack and cosine release."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    out = np.zeros(n)
    for vi, v in enumerate((1.0 - detune, 1.0, 1.0 + detune)):
        for k in range(1, harmonics + 1):
            fr = f * k * v
            if fr > 0.42 * SR:
                break
            amp = 1.0 / (k ** 1.75)
            out += amp * np.sin(TAU * fr * t + k * 0.7 + phase + vi * 2.1)
    out /= 3.0
    if decay > 0:
        out *= np.exp(-t * decay)
    env = np.ones(n)
    a = int(attack * SR)
    if a > 0:
        a = min(a, n)
        env[:a] = 0.5 - 0.5 * np.cos(np.linspace(0.0, np.pi, a))
    r = int(release * SR)
    if r > 0:
        r = min(r, n)
        env[n - r:] *= 0.5 + 0.5 * np.cos(np.linspace(0.0, np.pi, r))
    return out * env


def bass_tone(f: float, dur: float, decay: float = 4.0, attack: float = 0.004,
              tail: float = 0.08, drive: float = 1.0) -> np.ndarray:
    """Round bass: fundamental + light harmonics, soft saturation."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    env = np.exp(-t * decay) * _attack(n, attack)
    x = np.sin(TAU * f * t) + 0.38 * np.sin(TAU * f * 2.0 * t) * np.exp(-t * decay * 1.4)
    x += 0.14 * np.sin(TAU * f * 3.0 * t) * np.exp(-t * decay * 2.0)
    if drive > 1.0:
        x = np.tanh(x * drive) / drive
    return _tail(x * env, tail)


def glock_note(f: float, dur: float, decay: float = 4.6, tail: float = 0.1) -> np.ndarray:
    sig = 0.65 * tone(f, dur, P_GLOCK, decay=decay, attack=0.004, tail=tail)
    sig += 0.35 * tone(f, dur, P_GLASS, decay=decay * 0.85, attack=0.004, tail=tail)
    return sig


# ----------------------------------------------------------------------------
# circular helpers for seamless loops
# ----------------------------------------------------------------------------

def add_wrap(buf: np.ndarray, start: int, sig: np.ndarray, gain: float = 1.0) -> None:
    """Add sig into buf at sample `start`, wrapping around the loop end."""
    n = len(buf)
    idx = (start + np.arange(len(sig))) % n
    np.add.at(buf, idx, sig * gain)


def conv_wrap(x: np.ndarray, ir: np.ndarray) -> np.ndarray:
    """Circular convolution of x with ir over the exact loop length."""
    n = len(x)
    return np.fft.irfft(np.fft.rfft(x) * np.fft.rfft(ir, n), n)


def make_ir(seconds: float, decay: float, seed: int, lo: float = 180.0,
            hi: float = 5600.0, predelay: float = 0.015) -> np.ndarray:
    """Synthetic reverb impulse response: noise with exponential decay, unit energy."""
    n = int(seconds * SR)
    rng = np.random.default_rng(seed)
    t = np.arange(n) / SR
    dark = band_noise(n, lo, hi * 0.5, rng, order=2)
    bright = band_noise(n, lo, hi, rng, order=2)
    mixw = np.exp(-t * 2.2)
    ir = dark * (0.5 + 0.5 * mixw) + bright * 0.5 * (1.0 - mixw * 0.6)
    ir *= np.exp(-t * decay) * (1.0 - np.exp(-t * 180.0))
    pre = int(predelay * SR)
    ir = np.concatenate([np.zeros(pre), ir])
    ir /= np.sqrt(np.sum(ir * ir)) + 1e-12
    return ir


# ----------------------------------------------------------------------------
# WAV output
# ----------------------------------------------------------------------------

MANIFEST = {}


def write_wav(name: str, x: np.ndarray, peak_db: float = -1.0, fade_in: float = 0.0,
              fade_out: float = 0.0, peak_ceiling: float = 0.89, rms_db=None) -> None:
    x = np.asarray(x, dtype=np.float64)
    x = x - np.mean(x)
    if fade_in > 0:
        k = min(int(fade_in * SR), len(x))
        x[:k] *= np.linspace(0.0, 1.0, k)
    if fade_out > 0:
        k = min(int(fade_out * SR), len(x))
        x[-k:] *= np.linspace(1.0, 0.0, k)
    peak = float(np.max(np.abs(x))) + 1e-12
    if rms_db is not None:
        rms0 = float(np.sqrt(np.mean(x * x))) + 1e-12
        x = x * ((10.0 ** (rms_db / 20.0)) / rms0)
        pk = float(np.max(np.abs(x)))
        if pk > peak_ceiling:
            x = x * (peak_ceiling / pk)
    else:
        x = x * ((10.0 ** (peak_db / 20.0)) / peak)
    pcm = np.clip(np.round(x * 32767.0), -32768, 32767).astype("<i2")
    path = OUT / (name + ".wav")
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    rms = float(np.sqrt(np.mean(x * x)))
    info = {
        "file": name + ".wav",
        "seconds": round(len(x) / SR, 3),
        "samples": int(len(x)),
        "peak_dbfs": round(20.0 * np.log10(float(np.max(np.abs(x))) + 1e-12), 2),
        "rms_dbfs": round(20.0 * np.log10(rms + 1e-12), 2),
        "bytes": path.stat().st_size,
    }
    MANIFEST[name] = info
    print(f"  {name:<16} {info['seconds']:>6.2f}s  peak {info['peak_dbfs']:>6.1f} dBFS  "
          f"rms {info['rms_dbfs']:>6.1f} dBFS  {info['bytes'] / 1024:>7.0f} KB")


def _report_buses(tag: str, total: np.ndarray, **buses) -> None:
    tot = float(np.sqrt(np.mean(total ** 2))) + 1e-12
    parts = []
    for k, v in buses.items():
        r = float(np.sqrt(np.mean(v ** 2)))
        parts.append(f"{k}={r:.3f}({r / tot * 100:.0f}%)")
    pk = float(np.max(np.abs(total)))
    print(f"   [{tag}] total rms={tot:.3f} peak={pk:.3f} crest={pk / tot:.1f} | " + " ".join(parts))


# ============================================================================
# BGM 1 : LOBBY  — 75 BPM, 20 bars, D major, 64.0 s exactly
# ============================================================================

LOBBY_CHORDS = {
    "Dmaj9": ([50, 57, 61, 64, 66], 38),
    "Gmaj7": ([55, 59, 62, 66], 43),
    "Bm9":   ([54, 57, 61, 62, 66], 47),
    "A69":   ([57, 61, 64, 66, 71], 45),
    "F#m7":  ([54, 61, 64, 69], 42),
    "Em9":   ([52, 55, 59, 62, 66], 40),
}
LOBBY_PROG = ["Dmaj9", "Dmaj9", "Gmaj7", "Gmaj7", "Bm9", "Bm9", "A69", "A69",
              "F#m7", "F#m7", "Bm9", "Bm9", "Em9", "Em9", "A69", "A69",
              "Bm9", "Gmaj7", "Em9", "A69"]
LOBBY_SECTION = ["A"] * 8 + ["B"] * 8 + ["C"] * 4

LOBBY_MELODY = [
    # A (bars 0-7)
    (0, 1.5, 78, 0.5, .85), (0, 2.0, 81, 1.0, 1.0), (0, 3.0, 76, 0.75, .85),
    (1, 0.0, 78, 1.0, .9), (1, 1.5, 74, 0.5, .8), (1, 2.0, 76, 1.5, .95),
    (2, 1.5, 74, 0.5, .8), (2, 2.0, 78, 1.0, .95), (2, 3.0, 83, 0.75, .9),
    (3, 0.0, 81, 1.0, .95), (3, 1.5, 78, 0.5, .8), (3, 2.0, 76, 1.5, .9),
    (4, 1.0, 78, 0.5, .85), (4, 1.5, 81, 0.5, .9), (4, 2.0, 86, 1.0, 1.0),
    (4, 3.0, 83, 0.5, .9), (4, 3.5, 81, 0.5, .85),
    (5, 0.0, 78, 1.0, .95), (5, 1.5, 76, 0.5, .8), (5, 2.0, 74, 1.5, .9),
    (6, 1.0, 76, 0.5, .85), (6, 1.5, 78, 0.5, .9), (6, 2.0, 81, 1.0, .95),
    (6, 3.0, 88, 0.75, 1.0),
    (7, 0.0, 86, 1.0, .95), (7, 1.5, 83, 0.5, .85), (7, 2.0, 81, 1.0, .9),
    (7, 3.0, 78, 0.75, .8),
    # B (bars 8-15)
    (8, 0.5, 81, 0.5, .85), (8, 1.0, 85, 1.0, .95), (8, 2.0, 81, 0.75, .9),
    (8, 3.0, 78, 0.75, .8),
    (9, 0.0, 76, 1.0, .9), (9, 1.0, 78, 0.5, .8), (9, 1.5, 81, 1.5, .95),
    (10, 0.5, 83, 0.5, .85), (10, 1.0, 86, 1.0, 1.0), (10, 2.0, 83, 0.75, .9),
    (10, 3.0, 81, 0.75, .8),
    (11, 0.0, 78, 1.0, .9), (11, 1.5, 81, 0.5, .8), (11, 2.0, 83, 1.5, .95),
    (12, 0.5, 79, 0.5, .85), (12, 1.0, 81, 0.5, .85), (12, 1.5, 83, 0.5, .9),
    (12, 2.0, 86, 1.0, 1.0), (12, 3.0, 83, 0.75, .9),
    (13, 0.0, 81, 1.0, .9), (13, 1.5, 79, 0.5, .8), (13, 2.0, 78, 1.0, .9),
    (13, 3.0, 76, 0.75, .8),
    (14, 0.5, 78, 0.5, .85), (14, 1.0, 81, 0.5, .85), (14, 1.5, 85, 0.5, .9),
    (14, 2.0, 88, 1.0, 1.0), (14, 3.0, 86, 0.75, .9),
    (15, 0.0, 85, 1.0, .95), (15, 1.5, 83, 0.5, .85), (15, 2.0, 81, 1.5, .9),
    # C (bars 16-19) — thinner, leaves air before the loop restarts
    (16, 1.0, 83, 0.75, .9), (16, 2.0, 78, 1.0, .9), (16, 3.5, 74, 0.5, .75),
    (17, 0.0, 78, 1.5, .9), (17, 2.0, 81, 0.75, .85), (17, 3.0, 83, 0.75, .85),
    (18, 0.5, 86, 0.75, .95), (18, 1.5, 83, 0.75, .9), (18, 2.5, 81, 1.0, .9),
    (19, 0.0, 78, 1.0, .9), (19, 1.5, 76, 0.5, .8), (19, 2.0, 74, 0.75, .85),
    (19, 3.0, 76, 0.75, .85),
]

EP_PATTERNS = {
    "A": [(0.0, 0), (0.5, 1), (1.5, 2), (2.0, 3), (2.75, 4), (3.5, 2)],
    "B": [(0.0, 0), (0.5, 1), (1.0, 2), (1.5, 1), (2.0, 3), (2.5, 2), (3.0, 4), (3.5, 3)],
    "C": [(0.0, 0), (1.0, 2), (1.5, 3), (2.5, 4), (3.0, 2)],
}


def render_lobby() -> None:
    print("Rendering bgm_lobby.wav ...")
    bpm = 75.0
    spb = SR * 60.0 / bpm            # 35280.0 samples per beat
    bars = 20
    N = int(round(bars * 4 * spb))   # 2,822,400 samples = 64.0 s
    rng = np.random.default_rng(101)

    pad = np.zeros(N)
    ep = np.zeros(N)
    bell = np.zeros(N)
    bass = np.zeros(N)
    air = np.zeros(N)

    for bi, name in enumerate(LOBBY_PROG):
        notes, bass_m = LOBBY_CHORDS[name]
        sec = LOBBY_SECTION[bi]
        bar_s = bi * 4 * spb

        # --- pad: warm detuned chord, overlapping the bar line
        pad_level = {"A": 0.27, "B": 0.31, "C": 0.23}[sec]
        for k, m in enumerate(notes):
            f = midi_hz(m)
            dur = (4 * spb / SR) + 2.2
            for vi, off in enumerate((-9.0, 0.0, 9.0)):
                sig = pad_tone(f, dur, attack=0.9, release=1.5, detune=0.0045,
                               harmonics=6, decay=1.0, phase=k * 0.9 + vi * 0.5)
                add_wrap(pad, int(round(bar_s + off)), sig, pad_level * 0.5)
        # low pad root (one octave above the bass)
        sig = pad_tone(midi_hz(bass_m + 12), 4 * spb / SR + 2.0, attack=0.8, release=1.4,
                       detune=0.003, harmonics=4, decay=0.9)
        add_wrap(pad, int(round(bar_s)), sig, 0.16)

        # --- electric piano arpeggio
        tones = [notes[1], notes[2], notes[3],
                 notes[4] if len(notes) > 4 else notes[2] + 12,
                 notes[3] + 12, notes[1] + 12]
        pattern = EP_PATTERNS[sec]
        if bi == 0:
            pattern = pattern[:4]
        elif bi == 1:
            pattern = pattern[:5]
        for (beat, ti) in pattern:
            f = midi_hz(tones[ti])
            accent = 1.0 if beat in (0.0, 2.0) else 0.82
            if sec == "C":
                accent *= 0.92
            vel = accent * rng.uniform(0.9, 1.06)
            dur = rng.uniform(2.4, 3.4)
            sig = epiano_tone(f, dur, decay=rng.uniform(1.9, 2.5), tine=rng.uniform(0.16, 0.28))
            add_wrap(ep, int(round(bar_s + beat * spb)), sig, 0.165 * vel)

        # --- bass: soft sustained root
        f = midi_hz(bass_m)
        dur = 4 * spb / SR
        sig = bass_tone(f, dur + 0.6, decay=0.9, attack=0.02, tail=0.4)
        sig += 0.28 * bass_tone(f * 2, dur + 0.6, decay=1.2, attack=0.03, tail=0.4)
        add_wrap(bass, int(round(bar_s)), sig, 0.18)

    # --- glass melody (bell bus -> hall reverb)
    for (bi, beat, m, dbeats, vel) in LOBBY_MELODY:
        start = bi * 4 * spb + beat * spb
        f = midi_hz(m)
        dur = dbeats * spb / SR + 1.7
        decay = 0.95 + 0.5 / (dbeats + 0.6)
        sig = tone(f, dur, P_GLOCK, decay=decay, attack=0.005, tail=0.25)
        sig += 0.30 * tone(f * 2.0, dur, P_GLOCK, decay=decay * 1.6, attack=0.004, tail=0.2)
        add_wrap(bell, int(round(start)), sig, 0.158 * vel)

    # --- sparse high sparkles (D major pentatonic) with long tails
    sparkle_notes = [86, 88, 90, 93, 95, 98]
    for bi in range(bars):
        k = int(rng.integers(1, 3)) if (bi % 4) != 3 else 1
        for _ in range(k):
            beat = float(rng.choice([0.5, 0.75, 1.5, 2.25, 2.5, 3.25, 3.5, 3.75]))
            m = int(rng.choice(sparkle_notes))
            sig = tone(midi_hz(m), 1.6, P_GLASS, decay=2.4, attack=0.012, tail=0.3)
            add_wrap(bell, int(round((bi * 4 + beat) * spb)), sig,
                     0.050 * rng.uniform(0.55, 1.0))

    # --- airy bed (periodic over the loop: integer number of LFO cycles)
    wind = band_noise(N, 260, 1500, np.random.default_rng(11), order=1)
    tt = np.arange(N) / SR
    wind *= (0.6 + 0.4 * np.sin(TAU * tt / 16.0 + 0.3)) * (0.7 + 0.3 * np.sin(TAU * tt / 32.0 + 1.1))
    air += wind * 0.040

    hall = make_ir(3.4, 0.9, seed=7, lo=170, hi=5200, predelay=0.02)
    mix = pad + 0.52 * conv_wrap(pad, hall) \
        + ep + 0.30 * conv_wrap(ep, hall) \
        + bell + 0.58 * conv_wrap(bell, hall) \
        + bass + 0.05 * conv_wrap(bass, hall) \
        + air
    _report_buses("lobby", mix, pad=pad, ep=ep, bell=bell, bass=bass, air=air)
    write_wav("bgm_lobby", mix, rms_db=-17.8, peak_ceiling=0.89)


# ============================================================================
# BGM 2 : GAME  — 112 BPM, 32 bars, G major, 68.57 s exactly
# ============================================================================

GAME_CHORDS = {
    "G":  ([55, 59, 62, 67], 43),
    "D":  ([54, 57, 62, 66], 38),
    "Em": ([52, 55, 59, 64], 40),
    "C":  ([48, 55, 60, 64], 36),
    "Am": ([52, 57, 60, 64], 45),
}
GAME_PROG_A = ["G", "D", "Em", "C", "G", "D", "C", "D"]
GAME_PROG_B = ["Em", "C", "G", "D", "Em", "C", "Am", "D"]
GAME_PROG = GAME_PROG_A + GAME_PROG_A + GAME_PROG_B + GAME_PROG_A
GAME_SECTION = ["A1"] * 8 + ["A2"] * 8 + ["B"] * 8 + ["A3"] * 8

# (beat within the 8-bar phrase, midi, dur_beats, velocity)
GAME_A_MELODY = [
    (0.5, 79, 0.5, .92), (1.0, 83, 0.5, .9), (1.5, 86, 0.75, 1.0), (2.5, 83, 0.5, .88), (3.0, 79, 0.5, .85),
    (4.5, 81, 0.5, .92), (5.0, 86, 0.5, .9), (5.5, 90, 0.75, 1.0), (6.5, 86, 0.5, .88), (7.0, 81, 0.5, .85),
    (8.5, 83, 0.5, .92), (9.0, 88, 0.5, .9), (9.5, 91, 0.75, 1.0), (10.5, 88, 0.5, .88), (11.0, 83, 0.5, .85),
    (12.5, 86, 0.5, .92), (13.0, 84, 0.5, .9), (13.5, 83, 0.5, .9), (14.0, 79, 1.25, .95),
    (16.5, 79, 0.5, .92), (17.0, 83, 0.5, .9), (17.5, 86, 0.75, 1.0), (18.5, 83, 0.5, .88), (19.0, 88, 0.5, .9),
    (20.5, 90, 0.5, .95), (21.0, 86, 0.5, .9), (21.5, 81, 0.5, .88), (22.0, 86, 0.75, .95), (23.0, 81, 0.5, .85),
    (24.5, 79, 0.5, .9), (25.0, 84, 0.5, .9), (25.5, 88, 0.75, 1.0), (26.5, 86, 0.5, .9), (27.0, 84, 0.5, .85),
    (28.5, 90, 0.5, .95), (29.0, 86, 0.5, .9), (29.5, 81, 0.5, .88), (30.0, 86, 1.25, .95),
]
GAME_B_MELODY = [
    (0.5, 83, 0.5, .92), (1.0, 88, 0.75, 1.0), (1.75, 86, 0.25, .85), (2.0, 83, 0.5, .9), (2.5, 79, 0.75, .9), (3.25, 83, 0.25, .82), (3.5, 86, 0.5, .9),
    (4.5, 84, 0.5, .95), (5.0, 88, 0.5, .92), (5.5, 86, 0.5, .9), (6.0, 84, 0.5, .88), (6.5, 79, 0.75, .9), (7.25, 83, 0.25, .82), (7.5, 86, 0.5, .9),
    (8.5, 79, 0.5, .9), (9.0, 83, 0.5, .9), (9.5, 86, 0.75, 1.0), (10.25, 83, 0.25, .82), (10.5, 86, 0.5, .9), (11.0, 88, 0.5, .95), (11.5, 86, 0.5, .9),
    (12.5, 81, 0.5, .92), (13.0, 86, 0.5, .9), (13.5, 88, 0.75, 1.0), (14.25, 86, 0.25, .85), (14.5, 81, 0.5, .88), (15.0, 86, 0.75, .92),
    (16.5, 83, 0.5, .92), (17.0, 88, 0.75, 1.0), (17.75, 86, 0.25, .85), (18.0, 88, 0.5, .95), (18.5, 86, 0.5, .9), (19.0, 83, 0.5, .88), (19.5, 79, 0.5, .85),
    (20.5, 84, 0.5, .95), (21.0, 88, 0.5, .92), (21.5, 86, 0.5, .9), (22.0, 84, 0.5, .88), (22.5, 79, 0.5, .85), (23.0, 83, 0.5, .85), (23.5, 86, 0.5, .9),
    (24.5, 81, 0.5, .92), (25.0, 84, 0.5, .9), (25.5, 88, 0.75, 1.0), (26.25, 86, 0.25, .85), (26.5, 84, 0.5, .88), (27.0, 81, 0.5, .85), (27.5, 79, 0.5, .82),
    (28.5, 78, 0.5, .9), (29.0, 81, 0.5, .9), (29.5, 86, 0.5, .9), (30.0, 90, 0.75, 1.0), (30.75, 85, 0.25, .88), (31.0, 90, 0.75, .95),
]


def game_kick() -> np.ndarray:
    n = int(0.34 * SR)
    t = np.arange(n) / SR
    f = 50.0 + 105.0 * np.exp(-t * 30.0)
    body = np.sin(TAU * np.cumsum(f) / SR) * np.exp(-t * 15.0)
    rng = np.random.default_rng(5)
    clk = band_noise(n, 1800, 4500, rng, order=2) * np.exp(-t * 260.0) * 0.11
    out = np.tanh(1.5 * (body + clk)) / 1.5
    return _tail(out * _attack(n, 0.002), 0.02)


def game_shaker(seed: int, dur: float = 0.085, decay: float = 52.0, attack: float = 0.004) -> np.ndarray:
    rng = np.random.default_rng(seed)
    n = int(dur * SR)
    t = np.arange(n) / SR
    nz = band_noise(n, 5200, 11000, rng, order=2)
    nz = nz / (np.std(nz) + 1e-9)
    return _tail(nz * np.exp(-t * decay) * _attack(n, attack), 0.015)


def game_snap(seed: int = 41, dur: float = 0.17) -> np.ndarray:
    rng = np.random.default_rng(seed)
    n = int(dur * SR)
    t = np.arange(n) / SR
    nz = band_noise(n, 900, 3600, rng, order=2)
    env = np.zeros(n)
    for d, a in [(0.0, 1.0), (0.011, 0.8), (0.024, 0.65)]:
        k = int(d * SR)
        env[k:] += a * np.exp(-t[:n - k] * 70.0)
    return _tail(nz * env * _attack(n, 0.001), 0.02)


def game_bass_note(f: float, dur: float, decay: float, drive: float = 1.0) -> np.ndarray:
    sig = bass_tone(f, dur, decay=decay, attack=0.004, tail=0.05, drive=drive)
    sig += 0.34 * bass_tone(f * 2, dur, decay=decay * 1.35, attack=0.004, tail=0.05)
    return sig


def game_comp_stab(notes, dur: float = 0.42, decay: float = 11.5, strum: float = 0.006) -> np.ndarray:
    length = int(0.86 * SR)
    buf = np.zeros(length)
    for k, m in enumerate(notes):
        f = midi_hz(m)
        g = 1.0 - 0.11 * k
        sig = 0.72 * tone(f, dur + 0.3, P_MARIMBA, decay=decay, attack=0.0025, tail=0.05)
        sig += 0.28 * tone(f, dur + 0.3, P_PLUCK, decay=decay * 1.1, attack=0.003, tail=0.05)
        s = int(k * strum * SR)
        e = min(length, s + len(sig))
        buf[s:e] += sig[:e - s] * g
    return buf


def game_arp_note(m: float, gate: float = 0.30) -> np.ndarray:
    f = midi_hz(m)
    sig = tone(f, gate, P_MARIMBA, decay=12.0, attack=0.0025, tail=0.04)
    sig += 0.35 * tone(f, gate, P_PLUCK, decay=10.0, attack=0.003, tail=0.04)
    return sig


def render_game() -> None:
    print("Rendering bgm_game.wav ...")
    bpm = 112.0
    spb = SR * 60.0 / bpm            # 23625.0 samples per beat
    bars = 32
    N = int(round(bars * 4 * spb))   # 3,024,000 samples = 68.571 s
    rng = np.random.default_rng(202)

    bass_bus = np.zeros(N)
    perc_bus = np.zeros(N)
    comp_bus = np.zeros(N)
    lead_bus = np.zeros(N)
    glock_bus = np.zeros(N)
    pad_bus = np.zeros(N)
    arp_bus = np.zeros(N)
    fx_bus = np.zeros(N)

    kick_s = game_kick()
    snap_s = game_snap()
    shakers = [game_shaker(50 + i) for i in range(6)]

    for bi, name in enumerate(GAME_PROG):
        notes, bass_m = GAME_CHORDS[name]
        sec = GAME_SECTION[bi]
        bar_s = bi * 4 * spb

        # ---------- bass
        if sec == "B":
            pat = [(0.0, 0, 1.0, 0.95, 4.2), (1.0, 0, 0.42, 0.62, 7.0), (1.5, 12, 0.38, 0.58, 7.0),
                   (2.5, 7, 0.42, 0.68, 6.0), (3.0, 0, 0.7, 0.82, 4.6), (3.5, 12, 0.32, 0.55, 8.0)]
        elif sec == "A3":
            pat = [(0.0, 0, 1.0, 0.98, 4.0), (1.5, 0, 0.42, 0.66, 6.5), (2.0, 7, 0.7, 0.82, 4.6),
                   (2.75, 12, 0.3, 0.5, 8.0), (3.5, 7, 0.36, 0.6, 7.0)]
        else:
            pat = [(0.0, 0, 1.0, 0.95, 4.2), (1.5, 0, 0.4, 0.62, 7.0), (2.0, 0, 0.72, 0.8, 4.8),
                   (3.5, 12, 0.34, 0.56, 7.5)]
        drive = 1.25 if sec == "A3" else (1.0 if sec in ("A1", "B") else 1.1)
        for (beat, semi, dbeats, g, dec) in pat:
            f = midi_hz(bass_m + semi)
            dur = dbeats * spb / SR + 0.25
            sig = game_bass_note(f, dur, decay=dec * 0.85, drive=drive)
            add_wrap(bass_bus, int(round(bar_s + beat * spb)), sig, 0.38 * g)

        # ---------- pad (B softer, A3 light)
        if sec in ("B", "A3"):
            lvl = 0.50 if sec == "B" else 0.30
            for k, m in enumerate(notes):
                f = midi_hz(m)
                sig = pad_tone(f, 4 * spb / SR + 0.9, attack=0.22, release=0.65, detune=0.003,
                               harmonics=5, decay=1.6, phase=k * 0.8)
                add_wrap(pad_bus, int(round(bar_s)), sig, lvl / len(notes) * 2.2)

        # ---------- off-beat marimba chord comp
        if sec == "A1":
            beats, lvl = [1.5, 3.5], 0.270
        elif sec == "A2":
            beats, lvl = [0.5, 1.5, 2.5, 3.5], 0.248
        elif sec == "B":
            beats, lvl = [1.5, 3.5], 0.207
        else:
            beats, lvl = [0.5, 1.5, 2.5, 3.5], 0.297
        for beat in beats:
            accent = 1.0 if beat in (1.5, 3.5) else 0.76
            sig = game_comp_stab(notes)
            add_wrap(comp_bus, int(round(bar_s + beat * spb)), sig, lvl * accent)

        # ---------- 16th arpeggio (B quiet, A3 brighter)
        if sec in ("B", "A3"):
            alvl = 0.098 if sec == "B" else 0.137
            seq = [notes[0], notes[1], notes[2], notes[3], notes[0] + 12, notes[1] + 12,
                   notes[2] + 12, notes[3] + 12, notes[2] + 12, notes[1] + 12]
            for st in range(16):
                a = 1.0 if st % 4 == 0 else (0.72 if st % 2 == 0 else 0.6)
                sig = game_arp_note(seq[st % len(seq)])
                add_wrap(arp_bus, int(round(bar_s + st * 0.25 * spb)), sig, alvl * a)

        # ---------- percussion: kick
        kg = {"A1": 0.60, "A2": 0.69, "B": 0.645, "A3": 0.75}[sec]
        for beat in (0.0, 2.0):
            add_wrap(perc_bus, int(round(bar_s + beat * spb)), kick_s, kg)
        if sec == "A2" and bi % 2 == 1:
            add_wrap(perc_bus, int(round(bar_s + 3.5 * spb)), kick_s, 0.39)
        if sec == "A3":
            add_wrap(perc_bus, int(round(bar_s + 2.5 * spb)), kick_s, 0.45)
            if bi % 2 == 0:
                add_wrap(perc_bus, int(round(bar_s + 3.5 * spb)), kick_s, 0.40)
        if sec == "B" and bi % 2 == 1:
            add_wrap(perc_bus, int(round(bar_s + 3.0 * spb)), kick_s, 0.36)

        # ---------- percussion: shaker on 8th off-beats + quiet 16th ghosts
        sh_lvl = {"A1": 0.081, "A2": 0.112, "B": 0.108, "A3": 0.130}[sec]
        sh_steps = [0.5, 1.5, 2.5, 3.5]
        if sec == "A1" and bi < 4:
            sh_steps = [1.5, 3.5]
        for st in sh_steps:
            s = shakers[int(rng.integers(0, len(shakers)))]
            add_wrap(perc_bus, int(round(bar_s + st * spb)), s, sh_lvl * rng.uniform(0.8, 1.05))
        if sec in ("A2", "B", "A3"):
            for st in (0.75, 1.25, 1.75, 2.25, 3.25, 3.75):
                s = shakers[int(rng.integers(0, len(shakers)))]
                add_wrap(perc_bus, int(round(bar_s + st * spb)), s,
                         sh_lvl * 0.42 * rng.uniform(0.8, 1.0))

        # ---------- percussion: snap / clap on beats 2 and 4 from bar 4 on
        if bi >= 4:
            sn_g = {"A1": 0.20, "A2": 0.27, "B": 0.255, "A3": 0.30}[sec]
            for st in (1.0, 3.0):
                add_wrap(perc_bus, int(round(bar_s + st * spb)), snap_s, sn_g)

    # ---------- lead melody + glock doubling
    lead_notes = []
    for (bb, m, db, v) in GAME_A_MELODY:
        lead_notes.append((bb, m, db, v))
    for (bb, m, db, v) in GAME_A_MELODY:
        lead_notes.append((8 * 4 + bb, m, db, v))
    for (bb, m, db, v) in GAME_B_MELODY:
        lead_notes.append((16 * 4 + bb, m, db, v))
    for (bb, m, db, v) in GAME_A_MELODY:
        lead_notes.append((24 * 4 + bb, m, db, v))

    for (beat, m, db, v) in lead_notes:
        f = midi_hz(m)
        bi = int(beat // 4)
        sec = GAME_SECTION[bi]
        dur = db * spb / SR + 0.42
        dec = 2.9
        sig = 0.55 * tone(f, dur, P_MARIMBA, decay=dec * 1.15, attack=0.003, tail=0.07)
        sig += 0.42 * tone(f, dur, P_PLUCK, decay=dec, attack=0.004, tail=0.07)
        sig += 0.20 * tone(f * 0.5, dur, P_MARIMBA, decay=dec * 1.5, attack=0.004, tail=0.07)
        lvl = {"A1": 0.198, "A2": 0.221, "B": 0.228, "A3": 0.238}[sec]
        add_wrap(lead_bus, int(round(beat * spb)), sig, lvl * v)

        if sec == "A1":
            continue
        if sec == "A2" and db < 0.75:
            continue
        gsig = glock_note(f * 2.0, dur + 0.35, decay=4.4)
        add_wrap(glock_bus, int(round(beat * spb)), gsig, 0.19 * v)

    # ---------- soft noise riser into A3 + tiny cymbal swell on the downbeat
    bar_s = 23 * 4 * spb
    rn = int(1.1 * SR)
    r = np.sin(np.pi * np.linspace(0.0, 1.0, rn)) ** 1.5
    riser = whoosh(rn, [600, 1000, 1600, 2600, 4200], rng, width=0.9) * r
    add_wrap(fx_bus, int(round(bar_s + 2.0 * spb)), riser, 0.115)
    cn = int(1.4 * SR)
    ct = np.arange(cn) / SR
    cym = band_noise(cn, 5000, 12000, rng, order=1) * np.exp(-ct * 3.6) * _attack(cn, 0.004)
    cym = cym / (np.std(cym) + 1e-9) * 0.25
    add_wrap(fx_bus, int(round(24 * 4 * spb)), cym, 0.055)

    # ---------- mix with small circular room reverb
    room = make_ir(1.5, 3.6, seed=17, lo=240, hi=6500, predelay=0.008)
    mix = bass_bus + 0.04 * conv_wrap(bass_bus, room) \
        + perc_bus + 0.10 * conv_wrap(perc_bus, room) \
        + comp_bus + 0.22 * conv_wrap(comp_bus, room) \
        + lead_bus + 0.30 * conv_wrap(lead_bus, room) \
        + glock_bus + 0.42 * conv_wrap(glock_bus, room) \
        + pad_bus + 0.30 * conv_wrap(pad_bus, room) \
        + arp_bus + 0.24 * conv_wrap(arp_bus, room) \
        + fx_bus + 0.20 * conv_wrap(fx_bus, room)
    _report_buses("game", mix, bass=bass_bus, perc=perc_bus, comp=comp_bus, lead=lead_bus,
                  glock=glock_bus, pad=pad_bus, arp=arp_bus, fx=fx_bus)
    write_wav("bgm_game", mix, rms_db=-17.2, peak_ceiling=0.89)


# ============================================================================
# SFX  (all original, synthesized; ~-1 dBFS peak, clean fades)
# ============================================================================

def sfx_tap() -> None:
    n = int(0.16 * SR)
    buf = np.zeros(n)
    sig = 0.75 * tone(1318.5, 0.14, P_MARIMBA, decay=32.0, attack=0.0015, tail=0.025)
    sig += 0.42 * tone(2637.0, 0.14, P_GLOCK, decay=48.0, attack=0.0015, tail=0.02)
    rng = np.random.default_rng(1)
    kc = int(0.02 * SR)
    click = band_noise(kc, 1800, 7000, rng) * np.exp(-np.arange(kc) / SR * 230) * _attack(kc, 0.0008)
    place(buf, 0.0, sig, 0.9)
    place(buf, 0.0, click, 0.16)
    write_wav("tap", buf, fade_out=0.01, rms_db=-17.8)


def _match_variant(notes, seed: int) -> np.ndarray:
    rng = np.random.default_rng(seed)
    n = int(0.5 * SR)
    buf = np.zeros(n)
    for (m, off, g) in notes:
        f = midi_hz(m)
        sig = 0.62 * tone(f, 0.42, P_MARIMBA, decay=9.0, attack=0.0025, tail=0.04)
        sig += 0.55 * tone(f, 0.42, P_BELL, decay=6.5, attack=0.003, tail=0.04)
        place(buf, off, sig, g)
    sp = whoosh(int(0.25 * SR), [5000, 6500, 8500, 10500], rng, width=0.7)
    sp *= np.exp(-np.arange(int(0.25 * SR)) / SR * 14) * _attack(int(0.25 * SR), 0.01)
    place(buf, 0.07, sp, 0.05)
    return buf


def sfx_match() -> None:
    variants = [
        ("match", [(84, 0.0, 0.9), (88, 0.07, 1.0)]),
        ("match_2", [(86, 0.0, 0.9), (90, 0.07, 1.0)]),
        ("match_3", [(88, 0.0, 0.9), (92, 0.07, 1.0)]),
        ("match_4", [(81, 0.0, 0.9), (84, 0.07, 1.0)]),
    ]
    for i, (name, notes) in enumerate(variants):
        write_wav(name, _match_variant(notes, 10 + i), fade_out=0.02, rms_db=-15.0)


def _cascade_variant(notes, sparkles, seed: int) -> np.ndarray:
    rng = np.random.default_rng(seed)
    n = int(0.86 * SR)
    buf = np.zeros(n)
    offs = [0.0, 0.055, 0.11, 0.165]
    gains = [0.68, 0.8, 0.9, 1.0]
    for (m, off, g) in zip(notes, offs, gains):
        f = midi_hz(m)
        sig = 0.6 * tone(f, 0.62, P_MARIMBA, decay=7.5, attack=0.0025, tail=0.05)
        sig += 0.6 * tone(f, 0.62, P_BELL, decay=5.8, attack=0.003, tail=0.05)
        place(buf, off, sig, g)
    for i, m in enumerate(sparkles):
        place(buf, 0.2 + 0.05 * i, tone(midi_hz(m), 0.5, P_GLASS, decay=6.0, attack=0.003, tail=0.05),
              0.42 - 0.08 * i)
    m_n = int(0.55 * SR)
    tt = np.arange(m_n) / SR
    wh = whoosh(m_n, [2500, 3500, 5000, 6800, 9000], rng, width=0.8)
    wh *= np.sin(np.pi * np.clip(tt / 0.55, 0, 1)) ** 1.5
    place(buf, 0.0, wh, 0.055)
    return buf


def sfx_cascade() -> None:
    variants = [
        ("cascade", [84, 88, 91, 96], [98, 103]),
        ("cascade_2", [86, 90, 93, 98], [100, 105]),
        ("cascade_3", [88, 91, 95, 100], [102, 107]),
    ]
    for i, (name, notes, sparks) in enumerate(variants):
        write_wav(name, _cascade_variant(notes, sparks, 20 + i), fade_out=0.02, rms_db=-15.2)


def sfx_crystal() -> None:
    dur = 1.2
    n = int(dur * SR)
    buf = np.zeros(n)
    rng = np.random.default_rng(31)
    for i, m in enumerate([91, 95, 98, 100, 103]):
        f = midi_hz(m)
        sig = tone(f, 0.95, P_GLASS, decay=5.0, attack=0.003, tail=0.08)
        sig += 0.35 * tone(f, 0.95, P_BELL, decay=6.0, attack=0.003, tail=0.08)
        place(buf, 0.05 * i, sig, 0.72 + 0.06 * i)
    air = band_noise(n, 4000, 11000, rng, order=2)
    tt = np.arange(n) / SR
    air *= np.sin(np.pi * np.clip(tt / dur, 0, 1)) ** 1.4
    buf += air * 0.035
    write_wav("crystal", buf, fade_out=0.03, rms_db=-16.5)


def sfx_rocket() -> None:
    dur = 1.0
    n = int(dur * SR)
    t = np.arange(n) / SR
    rng = np.random.default_rng(21)
    launch_env = np.where(t < 0.40, np.clip(t / 0.40, 0, 1) ** 1.5, np.exp(-(t - 0.40) * 20.0))
    launch_env *= _attack(n, 0.015)
    wh = whoosh(n, [320, 520, 850, 1400, 2300, 3600, 5200], rng, width=1.0) * launch_env
    f = 150.0 * (1700.0 / 150.0) ** np.clip(t / 0.40, 0, 1)
    chirp = np.sin(TAU * np.cumsum(f) / SR) * launch_env * 0.55
    ign = band_noise(n, 900, 5000, rng) * np.exp(-t * 55.0) * 0.5 * _attack(n, 0.003)
    pt = t - 0.40
    pop_env = np.where(pt >= 0, np.exp(-np.clip(pt, 0, None) * 13.0), 0.0)
    pop_f = 55.0 + 110.0 * np.exp(-np.clip(pt, 0, None) * 32.0)
    pop = np.sin(TAU * np.cumsum(pop_f) / SR)
    pop += band_noise(n, 180, 2500, rng) * 0.75
    pop += band_noise(n, 2000, 7000, rng) * 0.3 * np.exp(-np.clip(pt, 0, None) * 26.0)
    pop *= pop_env
    out = wh * 0.62 + chirp + ign + pop * 0.95
    write_wav("rocket", out, fade_in=0.0, fade_out=0.08, rms_db=-15.5)


def sfx_tnt() -> None:
    dur = 1.1
    n = int(dur * SR)
    t = np.arange(n) / SR
    rng = np.random.default_rng(22)
    sub_f = 33.0 + 82.0 * np.exp(-t * 10.0)
    sub = np.sin(TAU * np.cumsum(sub_f) / SR) * np.exp(-t * 3.8)
    body = band_noise(n, 45, 700, rng) * np.exp(-t * 7.0)
    mid = band_noise(n, 300, 2600, rng) * np.exp(-t * 13.0)
    crack = band_noise(n, 1800, 7000, rng) * np.exp(-t * 26.0)
    transient = band_noise(n, 2000, 9000, rng) * np.exp(-t * 160.0)
    x = np.tanh(1.7 * (sub * 1.1 + body * 0.8 + mid * 0.62 + crack * 0.34 + transient * 0.35))
    x *= _attack(n, 0.002)
    write_wav("tnt", x, fade_out=0.1, rms_db=-13.2)


def sfx_light() -> None:
    dur = 0.55
    n = int(dur * SR)
    t = np.arange(n) / SR
    rng = np.random.default_rng(23)
    f = 620.0 + (3300.0 - 620.0) * (1.0 - np.exp(-t * 26.0))
    f *= 1.0 + 0.018 * np.sin(TAU * 42.0 * t)
    ph = TAU * np.cumsum(f) / SR
    car = np.sin(ph) + 0.34 * np.sin(2 * ph) * np.exp(-t * 5.0) + 0.16 * np.sin(3 * ph) * np.exp(-t * 9.0)
    env = _attack(n, 0.003) * np.exp(-t * 6.5)
    shimmer = band_noise(n, 3500, 10000, rng) * np.exp(-t * 10.0) * 0.14 * _attack(n, 0.004)
    out = car * env + shimmer
    place(out, 0.16, tone(midi_hz(100), 0.35, P_GLASS, decay=8.0, attack=0.002, tail=0.04), 0.28)
    write_wav("light", out, fade_out=0.04, rms_db=-15.2)


def sfx_propeller() -> None:
    dur = 0.78
    n = int(dur * SR)
    t = np.arange(n) / SR
    rng = np.random.default_rng(24)
    spin = 12.0 + 17.0 * np.clip(t / (dur - 0.12), 0, 1)   # blade passes per second
    ph = TAU * np.cumsum(spin) / SR
    chop = np.abs(np.sin(ph * 0.5)) ** 1.5
    air = band_noise(n, 160, 2400, rng)
    ft = 88.0 + 46.0 * t / dur
    tone1 = np.sin(TAU * np.cumsum(ft) / SR) + 0.5 * np.sin(TAU * np.cumsum(2.0 * ft) / SR)
    env = _attack(n, 0.05) * np.clip((dur - t) / 0.14, 0, 1)
    out = (air * 0.85 + tone1 * 0.34) * chop * env
    write_wav("propeller", out, fade_out=0.03, rms_db=-15.8)


def sfx_combo() -> None:
    dur = 0.98
    n = int(dur * SR)
    buf = np.zeros(n)
    rng = np.random.default_rng(25)
    for (m, off, g) in [(84, 0.0, 0.8), (88, 0.065, 0.86), (91, 0.13, 0.92)]:
        f = midi_hz(m)
        sig = 0.6 * tone(f, 0.45, P_MARIMBA, decay=8.0, attack=0.0025, tail=0.04)
        sig += 0.5 * tone(f, 0.45, P_BELL, decay=6.5, attack=0.003, tail=0.04)
        sig += 0.3 * tone(f, 0.45, P_LEAD, decay=7.0, attack=0.003, tail=0.04)
        place(buf, off, sig, g)
    for (m, off, g) in [(84, 0.2, 0.7), (88, 0.2, 0.7), (91, 0.2, 0.7), (96, 0.2, 0.8)]:
        f = midi_hz(m)
        sig = 0.6 * tone(f, 0.72, P_BELL, decay=4.2, attack=0.003, tail=0.06)
        sig += 0.35 * tone(f, 0.72, P_MARIMBA, decay=6.0, attack=0.0025, tail=0.06)
        place(buf, off, sig, g * 0.8)
    for i, m in enumerate([96, 100, 103]):
        place(buf, 0.24 + 0.055 * i, tone(midi_hz(m), 0.5, P_GLASS, decay=6.5, attack=0.003, tail=0.05),
              0.38 - 0.06 * i)
    wm = int(0.5 * SR)
    wh = whoosh(wm, [2500, 4000, 6000, 8500], rng, width=0.8) * np.sin(np.pi * np.linspace(0.0, 1.0, wm)) ** 1.6
    place(buf, 0.0, wh, 0.05)
    write_wav("combo", buf, fade_out=0.04, rms_db=-15.2)


def sfx_shuffle() -> None:
    dur = 0.66
    n = int(dur * SR)
    t = np.arange(n) / SR
    buf = np.zeros(n)
    rng = np.random.default_rng(26)
    times = np.sort(rng.uniform(0.035, 0.52, 16))
    for tt in times:
        k = int(0.016 * SR)
        tk = np.arange(k) / SR
        lo = rng.uniform(1700, 3000)
        hi = lo * rng.uniform(1.8, 2.8)
        nz = band_noise(k, lo, hi, rng, order=2) * np.exp(-tk * rng.uniform(75, 120)) * _attack(k, 0.0008)
        blip = np.sin(TAU * rng.uniform(1400, 3200) * tk) * np.exp(-tk * 160.0) * 0.35
        place(buf, tt, nz + blip, rng.uniform(0.45, 1.0))
    sw = whoosh(n, [250, 420, 700, 1200, 2000], rng, width=1.2) * np.sin(np.pi * t / dur) ** 2
    buf += sw * 0.16
    buf *= _attack(n, 0.004)
    write_wav("shuffle", buf, fade_out=0.05, rms_db=-17.0)


def sfx_rowClear() -> None:
    dur = 0.68
    n = int(dur * SR)
    t = np.arange(n) / SR
    rng = np.random.default_rng(27)
    w = whoosh(n, [420, 650, 1000, 1600, 2500, 3800, 5200], rng, width=1.2)
    e = np.where(t < 0.46, np.sin(np.pi * 0.5 * np.clip(t / 0.46, 0, 1)) ** 1.6, np.exp(-(t - 0.46) * 22.0))
    e *= _attack(n, 0.008)
    f = 240.0 + 620.0 * np.clip(t / 0.46, 0, 1) ** 1.2
    gl = np.sin(TAU * np.cumsum(f) / SR) * 0.34 + 0.12 * np.sin(2 * TAU * np.cumsum(f) / SR)
    out = w * e * 0.8 + gl * e
    for i, m in enumerate([96, 100]):
        place(out, 0.40 + 0.03 * i, tone(midi_hz(m), 0.28, P_GLASS, decay=10.0, attack=0.003, tail=0.03),
              0.32 - 0.06 * i)
    write_wav("rowClear", out, fade_out=0.04, rms_db=-15.8)


def sfx_colClear() -> None:
    dur = 0.72
    n = int(dur * SR)
    t = np.arange(n) / SR
    rng = np.random.default_rng(28)
    prog = np.clip(t / 0.30, 0, 1)
    f = 360.0 * (2600.0 / 360.0) ** (prog ** 1.15)
    ph = TAU * np.cumsum(f) / SR
    e = _attack(n, 0.006) * np.where(t < 0.30, 1.0, np.exp(-(t - 0.30) * 13.0))
    gl = np.sin(ph) + 0.32 * np.sin(2 * ph) * np.exp(-t * 4.0) + 0.14 * np.sin(3 * ph) * np.exp(-t * 7.0)
    out = gl * e * 0.6
    for i, m in enumerate([79, 83, 86, 91, 95]):
        place(out, 0.015 + 0.06 * i, tone(midi_hz(m), 0.45, P_GLASS, decay=8.0, attack=0.003, tail=0.05), 0.38)
    wh = whoosh(n, [1500, 2400, 3800, 6000, 9000], rng, width=0.9) * e
    out += wh * 0.16
    write_wav("colClear", out, fade_out=0.04, rms_db=-15.4)


def sfx_freeze() -> None:
    dur = 1.42
    n = int(dur * SR)
    t = np.arange(n) / SR
    buf = np.zeros(n)
    rng = np.random.default_rng(29)
    for i, m in enumerate([96, 93, 91, 88, 86, 83]):
        f = midi_hz(m)
        sig = 0.6 * tone(f, 0.85, P_GLASS, decay=4.6, attack=0.003, tail=0.08)
        sig += 0.3 * tone(f, 0.85, P_BELL, decay=5.5, attack=0.003, tail=0.08)
        place(buf, 0.04 + 0.065 * i, sig, 0.55 + 0.07 * i)
    air = band_noise(n, 3500, 11000, rng, order=2)
    e = np.clip(t / 0.25, 0, 1) * np.exp(-np.clip(t - 0.25, 0, None) * 2.4)
    buf += air * e * 0.045
    fs = 48.0 + 45.0 * np.exp(-t * 20.0)
    sub = np.sin(TAU * np.cumsum(fs) / SR) * np.exp(-t * 7.5) * _attack(n, 0.01)
    buf += sub * 0.45
    for i, m in enumerate([100, 103, 107]):
        place(buf, 0.42 + 0.07 * i, tone(midi_hz(m), 0.6, P_GLASS, decay=5.0, attack=0.004, tail=0.06),
              0.28 - 0.04 * i)
    write_wav("freeze", buf, fade_out=0.08, rms_db=-16.2)


def sfx_rewind() -> None:
    dur = 1.02
    n = int(dur * SR)
    t = np.arange(n) / SR
    rng = np.random.default_rng(30)
    prog = t / dur
    f = 170.0 * (2.0 ** (3.25 * prog ** 1.15))
    wob = 1.0 + 0.05 * np.sin(TAU * (17.0 + 20.0 * prog) * t)
    ph = TAU * np.cumsum(f * wob) / SR
    tone_sig = np.sin(ph) + 0.34 * np.sin(2 * ph + 0.4) + 0.16 * np.sin(3 * ph + 0.8)
    flutter = 0.72 + 0.28 * np.sin(TAU * 27.0 * t + 0.5)
    env = np.sin(np.pi * np.clip(prog, 0, 1)) ** 0.5
    w = whoosh(n, [450, 750, 1250, 2100, 3500, 5800, 8500], rng, width=1.0) * env
    out = tone_sig * flutter * env * 0.6 + w * 0.5
    for m in (96, 100):
        place(out, 0.80, tone(midi_hz(m), 0.2, P_GLASS, decay=9.0, attack=0.003, tail=0.03), 0.30)
    out *= _attack(n, 0.01)
    write_wav("rewind", out, fade_out=0.03, rms_db=-15.4)


def sfx_lock() -> None:
    dur = 0.5
    n = int(dur * SR)
    t = np.arange(n) / SR
    rng = np.random.default_rng(31)
    clank = np.zeros(n)
    for f, a, d in [(286.0, 1.0, 20.0), (517.0, 0.78, 24.0), (842.0, 0.6, 30.0),
                    (1390.0, 0.42, 40.0), (2280.0, 0.26, 55.0)]:
        clank += a * np.sin(TAU * f * t + 0.3) * np.exp(-t * d)
    thud_f = 60.0 + 100.0 * np.exp(-t * 28.0)
    thud = np.sin(TAU * np.cumsum(thud_f) / SR) * np.exp(-t * 24.0)
    crack = band_noise(n, 600, 6500, rng) * np.exp(-t * 36.0) + 0.5 * band_noise(n, 1500, 8000, rng) * np.exp(-t * 70.0)
    out = clank * 0.42 + thud * 0.75 + crack * 0.62
    out *= _attack(n, 0.0015)
    write_wav("lock", out, fade_out=0.06, rms_db=-16.5)


def sfx_win() -> None:
    dur = 2.15
    n = int(dur * SR)
    buf = np.zeros(n)
    rng = np.random.default_rng(32)
    for (off, m, g) in [(0.0, 72, 0.8), (0.10, 76, 0.85), (0.20, 79, 0.9), (0.30, 84, 1.0)]:
        f = midi_hz(m)
        sig = 0.55 * tone(f, 0.75, P_BELL, decay=4.5, attack=0.003, tail=0.06)
        sig += 0.5 * tone(f, 0.75, P_MARIMBA, decay=5.0, attack=0.0025, tail=0.06)
        sig += 0.4 * tone(f, 0.75, P_LEAD, decay=4.2, attack=0.004, tail=0.06)
        place(buf, off, sig, g)
    for (off, m, g) in [(0.42, 72, 0.7), (0.42, 76, 0.7), (0.42, 79, 0.75), (0.42, 84, 0.85),
                        (0.42, 88, 0.7), (0.42, 91, 0.55)]:
        f = midi_hz(m)
        sig = 0.6 * tone(f, 1.55, P_BELL, decay=2.3, attack=0.004, tail=0.12)
        sig += 0.32 * tone(f, 1.55, P_LEAD, decay=2.0, attack=0.005, tail=0.12)
        place(buf, off, sig, g * 0.72)
    place(buf, 0.42, bass_tone(midi_hz(48), 1.4, decay=2.4, attack=0.01, tail=0.1, drive=1.1), 0.55)
    for i, m in enumerate([96, 100, 103, 108, 103, 108]):
        place(buf, 0.52 + 0.06 * i, tone(midi_hz(m), 0.6, P_GLASS, decay=5.5, attack=0.003, tail=0.06),
              0.26 - 0.025 * i)
    wm = int(0.9 * SR)
    wh = whoosh(wm, [2000, 3200, 5000, 7500, 10000], rng, width=0.8) * np.sin(np.pi * np.linspace(0.0, 1.0, wm)) ** 1.3
    place(buf, 0.38, wh, 0.05)
    write_wav("win", buf, fade_out=0.12, rms_db=-15.5)


def sfx_lose() -> None:
    dur = 2.35
    n = int(dur * SR)
    buf = np.zeros(n)
    for (off, m, g) in [(0.0, 67, 0.9), (0.20, 64, 0.9), (0.40, 60, 0.9), (0.62, 57, 1.0)]:
        f = midi_hz(m)
        d = 0.5 if off < 0.6 else 1.5
        dec = 3.4 if off < 0.6 else 2.4
        sig = 0.9 * epiano_tone(f, d, decay=dec, tine=0.28, attack=0.006, tail=0.08)
        sig += 0.28 * tone(f, d, P_LEAD, decay=2.6, attack=0.006, tail=0.08)
        place(buf, off, sig, g * 0.55)
    for m, g in [(45, 0.6), (52, 0.5), (57, 0.42), (60, 0.4), (64, 0.32)]:
        sig = pad_tone(midi_hz(m), 1.7, attack=0.35, release=0.95, detune=0.0025, harmonics=5)
        place(buf, 0.62, sig, g * 0.10)
    place(buf, 0.62, bass_tone(midi_hz(45), 1.2, decay=2.2, attack=0.012, tail=0.1), 0.35)
    write_wav("lose", buf, fade_out=0.15, rms_db=-15.5)


def render_sfx() -> None:
    print("Rendering SFX ...")
    sfx_tap()
    sfx_match()
    sfx_cascade()
    sfx_crystal()
    sfx_rocket()
    sfx_tnt()
    sfx_light()
    sfx_propeller()
    sfx_combo()
    sfx_shuffle()
    sfx_rowClear()
    sfx_colClear()
    sfx_freeze()
    sfx_rewind()
    sfx_lock()
    sfx_win()
    sfx_lose()


def main() -> None:
    args = sys.argv[1:]
    only = None
    if "--only" in args:
        i = args.index("--only")
        only = args[i + 1] if i + 1 < len(args) else "all"
    t0 = time.time()
    if only in (None, "all", "bgm"):
        render_lobby()
        render_game()
    if only in (None, "all", "sfx"):
        render_sfx()
    total_dir = sum(p.stat().st_size for p in OUT.glob("*.wav"))
    print(f"Done in {time.time() - t0:.1f}s. Sounds directory: {total_dir / (1024 * 1024):.2f} MB "
          f"in {len(list(OUT.glob('*.wav')))} files.")


if __name__ == "__main__":
    main()
