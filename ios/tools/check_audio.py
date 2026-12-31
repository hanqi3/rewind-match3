import glob
import os
import sys
import wave

import numpy as np

root = sys.argv[1] if len(sys.argv) > 1 else "ios/Resources/Sounds"
tot = 0
files = sorted(glob.glob(os.path.join(root, "*.wav")))
for f in files:
    with wave.open(f, "rb") as w:
        ch, sw, sr, n = w.getnchannels(), w.getsampwidth(), w.getframerate(), w.getnframes()
        raw = w.readframes(n)
    x = np.frombuffer(raw, "<i2").astype(np.float64) / 32768.0
    tot += os.path.getsize(f)
    clipped = int(np.sum(np.abs(x) >= 0.999))
    peak = 20 * np.log10(np.abs(x).max() + 1e-12)
    rms = 20 * np.log10(np.sqrt(np.mean(x * x)) + 1e-12)
    name = os.path.basename(f)
    if "bgm" in name:
        d = np.abs(np.diff(x))
        seam = abs(x[0] - x[-1])
        mx = d.max()
        pct = float((d < seam).mean() * 100)
        # check several wrap positions: RMS in 50ms windows around the seam vs global
        k = int(0.05 * sr)
        seam_rms = np.sqrt(np.mean(np.concatenate([x[-k:], x[:k]]) ** 2))
        print("%-14s %dch %dbit %dHz frames=%d dur=%.3fs peak=%.2f rms=%.2f clipped=%d seamJump=%.5f maxStep=%.5f seamPct=%.1f%% seamRMS=%.4f first5=%s last5=%s" % (
            name, ch, sw * 8, sr, n, n / sr, peak, rms, clipped, seam, mx, pct, seam_rms,
            np.round(x[:5], 4), np.round(x[-5:], 4)))
    else:
        print("%-14s %dch %dbit %dHz frames=%d dur=%.3fs peak=%.2f rms=%.2f clipped=%d start=%.4f end=%.4f" % (
            name, ch, sw * 8, sr, n, n / sr, peak, rms, clipped, x[0], x[-1]))
print("TOTAL bytes", tot, "=", round(tot / 1048576, 2), "MiB, files", len(files))
