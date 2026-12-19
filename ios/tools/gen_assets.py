"""Generate the original app icon and synthesized UI sounds (no third-party art)."""
import math
import os
import random
import struct
import wave

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ICON_DIR = os.path.join(ROOT, "Resources", "Assets.xcassets", "AppIcon.appiconset")
SOUND_DIR = os.path.join(ROOT, "Resources", "Sounds")
os.makedirs(ICON_DIR, exist_ok=True)
os.makedirs(SOUND_DIR, exist_ok=True)


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def gradient(w, h, top, bottom):
    img = Image.new("RGB", (w, h))
    px = img.load()
    for y in range(h):
        c = lerp(top, bottom, y / max(1, h - 1))
        for x in range(w):
            px[x, y] = c
    return img


def gem(size, colors, sides):
    s = size * 4
    im = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    c = s / 2
    r = s * 0.40
    pts = []
    for i in range(sides):
        ang = -math.pi / 2 + i * 2 * math.pi / sides
        pts.append((c + math.cos(ang) * r, c + math.sin(ang) * r))
    dark, mid, light = colors
    d.polygon([(x + s * 0.015, y + s * 0.03) for x, y in pts], fill=(10, 15, 50, 95))
    d.polygon(pts, fill=dark)
    inner = [(c + (x - c) * 0.86, c + (y - c) * 0.86) for x, y in pts]
    d.polygon(inner, fill=mid)
    hi = [(c + (x - c) * 0.62, c + (y - c) * 0.62 - s * 0.02) for x, y in pts]
    d.polygon(hi, fill=light)
    # glass sheen
    sheen = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    sd = ImageDraw.Draw(sheen)
    sd.ellipse((s * 0.24, s * 0.12, s * 0.72, s * 0.46), fill=(255, 255, 255, 135))
    sheen = sheen.filter(ImageFilter.GaussianBlur(s * 0.035))
    im.alpha_composite(sheen)
    d = ImageDraw.Draw(im)
    d.ellipse((s * 0.31, s * 0.19, s * 0.49, s * 0.29), fill=(255, 255, 255, 225))
    d.ellipse((s * 0.53, s * 0.23, s * 0.57, s * 0.26), fill=(255, 255, 255, 190))
    d.line(pts + [pts[0]], fill=(255, 255, 255, 125), width=int(s * 0.015))
    return im.resize((size, size), Image.LANCZOS)


def make_icon():
    W = 1024
    im = gradient(W, W, (36, 30, 112), (17, 93, 190)).convert("RGBA")
    glow = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse((90, 60, 950, 920), fill=(94, 220, 255, 95))
    glow = glow.filter(ImageFilter.GaussianBlur(90))
    im.alpha_composite(glow)
    d = ImageDraw.Draw(im)
    # soft garden hills
    d.ellipse((-200, 700, 700, 1300), fill=(20, 148, 159, 255))
    d.ellipse((400, 700, 1300, 1350), fill=(29, 119, 170, 255))
    # gold rounded frame
    frame = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    fd = ImageDraw.Draw(frame)
    fd.rounded_rectangle((92, 92, 932, 932), radius=190, outline=(255, 206, 84, 255), width=44)
    fd.rounded_rectangle((120, 120, 904, 904), radius=165, outline=(255, 244, 176, 255), width=10)
    im.alpha_composite(frame.filter(ImageFilter.GaussianBlur(1)))
    # clock backplate
    clock = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    cd = ImageDraw.Draw(clock)
    cd.ellipse((222, 214, 802, 794), fill=(255, 220, 116, 255))
    cd.ellipse((246, 238, 778, 770), fill=(255, 248, 222, 255))
    cd.ellipse((300, 292, 724, 716), fill=(33, 39, 108, 255))
    cd.arc((312, 304, 712, 704), start=200, end=340, fill=(95, 232, 255, 255), width=18)
    cd.line((512, 504, 512, 366), fill=(255, 255, 255, 255), width=28)
    cd.line((512, 504, 628, 560), fill=(255, 213, 86, 255), width=28)
    cd.ellipse((490, 482, 534, 526), fill=(255, 255, 255, 255))
    for i in range(12):
        a = i * math.pi / 6
        x1 = 512 + math.cos(a) * 180
        y1 = 512 + math.sin(a) * 180
        x2 = 512 + math.cos(a) * 200
        y2 = 512 + math.sin(a) * 200
        cd.line((x1, y1, x2, y2), fill=(255, 236, 163, 255), width=12 if i % 3 == 0 else 6)
    im.alpha_composite(clock)
    # three glossy jewels
    g1 = gem(310, ((206, 48, 145), (255, 85, 190), (255, 186, 234)), 6)
    g2 = gem(270, ((18, 82, 205), (45, 190, 255), (199, 247, 255)), 24)
    g3 = gem(300, ((122, 57, 0), (255, 176, 26), (255, 240, 150)), 4)
    im.alpha_composite(g3, (69, 566))
    im.alpha_composite(g1, (624, 520))
    im.alpha_composite(g2, (370, 556))
    # small sparkles
    for (x, y, r) in [(185, 220, 22), (820, 190, 16), (760, 820, 20), (246, 808, 12)]:
        pts = [(x, y - r), (x + r * 0.25, y - r * 0.25), (x + r, y), (x + r * 0.25, y + r * 0.25),
               (x, y + r), (x - r * 0.25, y + r * 0.25), (x - r, y), (x - r * 0.25, y - r * 0.25)]
        d.polygon(pts, fill=(255, 252, 220, 240))
    im.convert("RGB").save(os.path.join(ICON_DIR, "app-icon-1024.png"), "PNG")
    with open(os.path.join(ICON_DIR, "Contents.json"), "w", encoding="utf-8") as f:
        f.write('{"images":[{"filename":"app-icon-1024.png","idiom":"universal","platform":"ios","size":"1024x1024"}],"info":{"author":"xcode","version":1}}')


def write_wav(name, samples, rate=44100):
    samples = np.asarray(samples, dtype=np.float64)
    peak = max(1e-9, float(np.max(np.abs(samples))))
    samples = samples / peak * 0.78
    data = (samples * 32767).astype(np.int16).tobytes()
    with wave.open(os.path.join(SOUND_DIR, name + ".wav"), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(data)


def env(n, attack=0.006, decay=6.0, rate=44100):
    t = np.arange(n) / rate
    return np.minimum(1.0, t / attack) * np.exp(-t * decay)


def bell(freq, dur, decay=6.0, harm=0.35):
    n = int(44100 * dur)
    t = np.arange(n) / 44100
    s = np.sin(2 * np.pi * freq * t) + harm * np.sin(2 * np.pi * freq * 2.01 * t) + 0.18 * np.sin(2 * np.pi * freq * 3.02 * t)
    return s * env(n, 0.004, decay)


def make_sounds():
    rng = np.random.default_rng(7)
    # tap
    n = int(44100 * 0.11)
    t = np.arange(n) / 44100
    f = 780 * np.exp(-t * 22) + 240
    tap = np.sin(2 * np.pi * np.cumsum(f) / 44100) * env(n, 0.002, 42)
    write_wav("tap", tap)
    # match chime
    write_wav("match", bell(880, 0.34, 7.5) + 0.5 * bell(1320, 0.34, 9))
    # cascade
    write_wav("cascade", bell(1100, 0.4, 6.5) + 0.6 * bell(1480, 0.4, 8) + 0.4 * bell(1760, 0.4, 10))
    # crystal sparkle
    c = np.zeros(int(44100 * 0.7))
    for i, f in enumerate([1320, 1660, 1980, 2640, 3300]):
        start = int(44100 * 0.05 * i)
        b = bell(f, 0.45, 8)
        c[start:start + len(b)] += b * (0.8 - 0.1 * i)
    write_wav("crystal", c)
    # rewind sweep
    n = int(44100 * 0.75)
    t = np.arange(n) / 44100
    f = 940 * np.exp(-t * 2.5) + 120
    tone = np.sin(2 * np.pi * np.cumsum(f) / 44100) * np.sin(np.pi * t / 0.75) ** 0.8
    noise = rng.normal(0, 0.12, n) * np.sin(np.pi * t / 0.75)
    write_wav("rewind", tone * 0.7 + noise)
    # freeze
    fr = np.zeros(int(44100 * 1.3))
    for i, f in enumerate([1568, 2093, 2637, 3136]):
        start = int(44100 * 0.04 * i)
        b = bell(f, 0.8, 5)
        fr[start:start + len(b)] += b * 0.55
    write_wav("freeze", fr)
    # win fanfare
    cadence = [523.25, 659.25, 783.99, 1046.5, 1318.5]
    w = np.zeros(int(44100 * 1.5))
    for i, f in enumerate(cadence):
        start = int(44100 * 0.12 * i)
        b = bell(f, 0.9, 4.2)
        w[start:start + len(b)] += b * (0.7 + 0.05 * i)
    write_wav("win", w)
    # lose
    l = np.zeros(int(44100 * 1.4))
    for i, f in enumerate([392.0, 349.2, 293.66, 220.0]):
        start = int(44100 * 0.16 * i)
        b = bell(f, 0.7, 4.5, 0.2)
        l[start:start + len(b)] += b * 0.8
    write_wav("lose", l)
    # lock crack
    n = int(44100 * 0.3)
    t = np.arange(n) / 44100
    noise = rng.normal(0, 1, n) * env(n, 0.001, 18)
    noise += 0.6 * np.sin(2 * np.pi * (180 * np.exp(-t * 14) + 70) * t) * env(n, 0.001, 14)
    write_wav("lock", noise)


if __name__ == "__main__":
    make_icon()
    make_sounds()
    print("assets generated")
