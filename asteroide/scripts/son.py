"""Bande son (65 s, sans musique) : voix ElevenLabs + effets synthétisés calés sur les plans.
Usage : python son.py voix.mp3 sortie.wav"""
import sys, subprocess, numpy as np, soundfile as sf
SR, DUR, OFF = 48000, 58.0, 0.3
# effets placés sur la ligne de temps du premier montage (65 s), recalés sur la voix actuelle (voir warp() dans Asteroide.tsx)
NEW = [0, 0.37, 4.54, 10.2, 14.87, 18.08, 22.55, 27.02, 32.91, 34.72, 37.12, 42.24, 47.97, 48.86, 53.09, 56.34, 58.0]
OLD = [0, 0.44, 6.04, 12.46, 16.43, 20.43, 24.84, 29.6, 36.85, 38.27, 41.92, 46.9, 53.97, 55.1, 59.87, 63.42, 65.0]
W = lambda x: float(np.interp(x, OLD, NEW))
n = int(SR * DUR); t = np.arange(n) / SR; rng = np.random.default_rng(11)
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', sys.argv[1], '-af', 'highpass=f=70,acompressor=threshold=-20dB:ratio=2.2:attack=8:release=150:makeup=2',
                      '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
v = np.frombuffer(raw, np.float32).astype(float)
voice = np.zeros(n); i0 = int(OFF * SR); voice[i0:i0 + len(v)] = v[:n - i0]
fx = np.zeros((n, 2))
def lp(x, fc):
    a = np.exp(-2 * np.pi * np.asarray(fc, float) / SR) * np.ones(len(x)); y = np.zeros_like(x); acc = 0.0
    for i in range(len(x)): acc = (1 - a[i]) * x[i] + a[i] * acc; y[i] = acc
    return y
def add(sig, at, g=1.0, pan=0.0):
    i = int(W(at) * SR); j = min(n, i + len(sig))
    if j <= i: return
    s = sig[:j - i] * g; fx[i:j, 0] += s * (1 - max(0, pan)); fx[i:j, 1] += s * (1 + min(0, pan))
def seg(a, b): L = int((W(b) - W(a)) * SR); return L, np.arange(L) / SR
def env(L, a, r): x = np.arange(L) / SR; return np.minimum(1, x / a) * np.minimum(1, (L / SR - x) / r)
noise = lambda L: rng.normal(0, 1, L)
# espace : grondement sourd
L, x = seg(0, 6.0); add(lp(noise(L), 90) * 3 * env(L, 1, 0.5) + 0.05 * np.sin(2 * np.pi * 42 * x), 0, 0.5)
# poursuite : souffle qui monte
L, x = seg(6.0, 8.7); w = noise(L); add((w - lp(w, 400 + 3000 * (x / x[-1]) ** 2)) * (x / x[-1]) ** 2 * env(L, 0.1, 0.05), 6.0, 0.25)
# entrée atmosphérique : rugissement de plasma
L, x = seg(8.7, 12.45); add(lp(noise(L), 700) * 4 * (0.3 + (x / x[-1]) ** 1.5) * env(L, 0.3, 0.02), 8.7, 0.45)
# IMPACT
L, x = seg(0, 6.0); boom = np.sin(2 * np.pi * (28 + 70 * np.exp(-x * 5)) * x) * np.exp(-x * 0.7) + lp(noise(L), 300) * 3 * np.exp(-x * 0.9)
add(np.tanh(boom * 1.8), 12.45, 0.9)
L, x = seg(0, 0.4); add(noise(L) * np.exp(-x * 14), 12.45, 0.6)                 # craquement initial
# cratère : grondement + crépitements
L, x = seg(16.3, 20.4); add(lp(noise(L), 120) * 4 * env(L, 0.2, 0.4), 16.3, 0.45)
for k in range(30): add(noise(1500) * np.exp(-np.arange(1500) / 200), 16.3 + rng.uniform(0, 4), 0.12, rng.uniform(-0.8, 0.8))
# séisme dans le quartier : grondement fort, vitres et objets qui tremblent
L, x = seg(20.4, 24.75); q = lp(noise(L), 60) * 6 * (0.5 + 0.5 * np.abs(np.sin(x * 1.7))) * env(L, 0.3, 0.5); add(np.tanh(q), 20.4, 0.6)
for k in range(40): add(np.sin(2 * np.pi * rng.uniform(1800, 3500) * np.arange(800) / SR) * np.exp(-np.arange(800) / 150), 20.4 + rng.uniform(0, 4.2), 0.05, rng.uniform(-1, 1))
# tsunami : océan qui gronde et enfle
L, x = seg(24.75, 29.45); o = lp(noise(L), 500) * 3 * (0.2 + 0.8 * (x / x[-1]) ** 2) + lp(noise(L), 80) * 4 * (x / x[-1]) ** 2; add(o * env(L, 0.3, 0.15), 24.75, 0.5)
# pluie de débris : sifflements + impacts + feu
for k in range(22):
    at = 29.6 + rng.uniform(0, 6.5); Lw = int(0.7 * SR); xx = np.arange(Lw) / SR
    wh = np.sin(2 * np.pi * np.cumsum(1500 - 1100 * xx / xx[-1]) / SR) * (xx / xx[-1]) ** 2 * 0.3 + lp(noise(Lw), 2000) * (xx / xx[-1]) ** 2
    add(wh, at, 0.12, rng.uniform(-0.8, 0.8))
    Lb = int(0.8 * SR); xb = np.arange(Lb) / SR; add(np.sin(2 * np.pi * (40 + 60 * np.exp(-xb * 10)) * xb) * np.exp(-xb * 4), at + 0.7, 0.35)
L, x = seg(29.45, 36.6); crack = (rng.random(L) < 0.004) * rng.normal(0, 1, L); add(lp(crack, 3000) * 4 + lp(noise(L), 200) * 1.5, 29.45, 0.25)
# hiver : vent glacé
L, x = seg(36.6, 46.6); wind = lp(noise(L), 400) * 3 * (0.6 + 0.4 * np.sin(2 * np.pi * 0.15 * x)) * env(L, 1.0, 0.4); add(wind, 36.6, 0.35)
# dinosaures : vent chaud, appel lointain, puis flash et grondement
L, x = seg(46.6, 53.6); add(lp(noise(L), 300) * 2 * env(L, 0.5, 0.3), 46.6, 0.25)
Lg = int(1.4 * SR); xg = np.arange(Lg) / SR; growl = np.tanh(3 * np.sin(2 * np.pi * np.cumsum(90 - 30 * xg / xg[-1] + 6 * np.sin(2 * np.pi * 7 * xg)) / SR)) * np.sin(np.pi * xg / xg[-1])
add(lp(growl, 900), 47.6, 0.18, -0.4)
L, x = seg(0, 2.2); add(np.tanh(1.5 * (np.sin(2 * np.pi * (30 + 50 * np.exp(-x * 4)) * x) * np.exp(-x * 1.2) + lp(noise(L), 200) * 2 * np.exp(-x))), 51.4, 0.6)
# Terre bleue : souffle calme
L, x = seg(53.6, 60.0); add(lp(noise(L), 150) * env(L, 1.0, 1.0), 53.6, 0.15)
# sonde : impact
L, x = seg(0, 1.5); add(np.tanh(np.sin(2 * np.pi * (50 + 120 * np.exp(-x * 9)) * x) * np.exp(-x * 2.5) * 2 + noise(L) * np.exp(-x * 12) * 0.6), 62.3, 0.55)
# mixage : voix au premier plan, effets qui s'effacent sous la voix
envv = np.convolve(np.abs(voice), np.ones(int(0.1 * SR)) / int(0.1 * SR), 'same')
duck = 1 - 0.45 * np.clip(envv / (envv.max() * 0.25), 0, 1)
mix = fx * duck[:, None] * 0.8 + voice[:, None] * 1.5
mix *= np.clip(t / 0.1, 0, 1)[:, None] * np.clip((DUR - t) / 1.0, 0, 1)[:, None]
mix = np.tanh(mix * 1.1) / 1.1
mix /= np.abs(mix).max() / 0.92
sf.write(sys.argv[2], mix.astype(np.float32), SR); print('ok')
