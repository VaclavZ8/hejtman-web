#!/usr/bin/env python3
"""Zvukové efekty k videu (tikání, švihy, cinknutí). Vše je syntetizované, bez cizích nahrávek a licencí.
Použití: python3 zvuky.py events.json efekty.wav [delka_s]
Hudbu ani trendový zvuk nepřidáváme: ten se do videa vkládá přímo v TikToku nebo Instagramu."""
import json, sys, wave
import numpy as np

SR = 44100
events = json.load(open(sys.argv[1]))
total = float(sys.argv[3]) if len(sys.argv) > 3 else 26.0
rng = np.random.default_rng(7)
out = np.zeros((int((total + 1) * SR), 2))

def tvec(d): return np.arange(int(d * SR)) / SR
def env_exp(t, k): return np.exp(-k * t)
def lowpass_sweep(x, f0, f1):
    y = np.zeros_like(x); s = 0.0; n = len(x)
    for i in range(n):
        f = f0 + (f1 - f0) * i / n
        a = 1 - np.exp(-2 * np.pi * f / SR)
        s += a * (x[i] - s); y[i] = s
    return y

def tick(hi):
    t = tvec(0.05); f = 2700 if hi else 1900
    return (np.sin(2 * np.pi * f * t) * env_exp(t, 90) * 0.55 + rng.standard_normal(len(t)) * env_exp(t, 400) * 0.25)
def thud():
    t = tvec(0.35); f = 40 + 90 * np.exp(-14 * t)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env_exp(t, 9) * 0.9
def whoosh():
    d = 0.45; t = tvec(d); n = rng.standard_normal(len(t))
    y = lowpass_sweep(n, 400, 5200)
    return y * np.sin(np.pi * np.clip(t / d, 0, 1)) ** 1.6 * 0.5
def swoosh():
    d = 0.35; t = tvec(d); n = rng.standard_normal(len(t))
    y = lowpass_sweep(n, 5200, 500)
    return y * np.sin(np.pi * np.clip(t / d, 0, 1)) ** 1.4 * 0.4
def pop():
    t = tvec(0.12); f = 520 + 520 * (1 - np.exp(-40 * t))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env_exp(t, 38) * 0.45
def ding():
    t = tvec(1.3); y = 0
    for f, a in [(880, 0.5), (1108.7, 0.35), (1318.5, 0.3), (1760, 0.12), (2637, 0.06)]:
        y = y + a * np.sin(2 * np.pi * f * t) * env_exp(t, 3.2 + f / 900)
    return y * 0.8
def boom():
    t = tvec(1.1); f = 34 + 110 * np.exp(-9 * t)
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * env_exp(t, 3.2)
    n = lowpass_sweep(rng.standard_normal(len(t)), 900, 120) * env_exp(t, 7)
    return (y * 0.9 + n * 0.5)
def shimmer():
    d = 0.9; t = tvec(d); y = 0
    for i, f in enumerate([2093, 2637, 3136, 3951, 4699]):
        y = y + np.sin(2 * np.pi * f * t + i) * (0.5 + 0.5 * np.sin(2 * np.pi * (6 + i) * t)) * np.exp(-3.2 * t) * 0.12
    return y
def riser(d):
    t = tvec(d); f = 170 + 360 * (t / d) ** 1.6
    tone = np.sin(2 * np.pi * np.cumsum(f) / SR) * (t / d) ** 2 * 0.1
    nz = lowpass_sweep(rng.standard_normal(len(t)), 300, 3500) * (t / d) ** 2.2 * 0.07
    fade = np.clip((d - t) / 0.04, 0, 1)
    return (tone + nz) * fade

def put(sig, t0, pan=0.0):
    i = int(t0 * SR); n = min(len(sig), len(out) - i)
    if n <= 0: return
    out[i:i + n, 0] += sig[:n] * (1 - max(0, pan)); out[i:i + n, 1] += sig[:n] * (1 + min(0, pan))

for e in events:
    k, t0 = e["type"], e["t"]
    if k == "tick": put(tick(False), t0)
    elif k == "tick2": put(tick(True), t0)
    elif k == "thud": put(thud(), t0)
    elif k == "whoosh": put(whoosh(), max(0, t0 - 0.1))
    elif k == "swoosh": put(swoosh(), t0)
    elif k == "pop": put(pop(), t0, pan=rng.uniform(-0.3, 0.3))
    elif k == "ding": put(ding(), t0)
    elif k == "boom": put(boom(), t0)
    elif k == "shimmer": put(shimmer(), t0)
    elif k == "riser": put(riser(e["len"]), t0)

out = out[:int(total * SR)]
peak = np.abs(out).max(); out = out / peak * 0.85
with wave.open(sys.argv[2], "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((out * 32767).astype(np.int16).tobytes())
print("hotovo", sys.argv[2], "špička před normalizací", round(float(peak), 2))
