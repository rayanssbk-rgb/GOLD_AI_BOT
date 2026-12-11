"""Bande son « l'océan disparaît » (64,5 s, sans musique) : voix ElevenLabs + ambiances synthétisées calées sur les plans.
Usage : python son.py voix.mp3 sortie.wav"""
import sys, subprocess, numpy as np, soundfile as sf
SR, DUR, OFF = 48000, 64.5, 0.3
n = int(SR * DUR); t = np.arange(n) / SR; rng = np.random.default_rng(5)
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', sys.argv[1], '-af', 'highpass=f=70,acompressor=threshold=-20dB:ratio=2.2:attack=8:release=150:makeup=2',
                      '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
v = np.frombuffer(raw, np.float32).astype(float)
voice = np.zeros(n); i0 = int(OFF * SR); voice[i0:i0 + len(v)] = v[:n - i0]
fx = np.zeros((n, 2))
def lp(x, fc):
    a = np.exp(-2 * np.pi * np.asarray(fc, float) / SR) * np.ones(len(x)); y = np.zeros_like(x); acc = 0.0
    for i in range(len(x)): acc = (1 - a[i]) * x[i] + a[i] * acc; y[i] = acc
    return y
def lp1(x, fc):                                   # filtre fixe, rapide (FFT)
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(X / np.sqrt(1 + (f / fc) ** 4), len(x))
def bp(x, lo, hi):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(X * ((f > lo) & (f < hi)), len(x))
def add(sig, at, g=1.0, pan=0.0):
    i = int(at * SR); j = min(n, i + len(sig))
    if j <= i: return
    s = sig[:j - i] * g; fx[i:j, 0] += s * (1 - max(0, pan)); fx[i:j, 1] += s * (1 + min(0, pan))
def seg(a, b): L = int((b - a) * SR); return L, np.arange(L) / SR
def env(L, a, r): x = np.arange(L) / SR; return np.minimum(1, x / max(a, 1e-3)) * np.minimum(1, (L / SR - x) / max(r, 1e-3))
noise = lambda L: rng.normal(0, 1, L)
def gull(at, pan, g=0.12):
    for k in range(2 + int(rng.integers(0, 3))):
        L = int(0.22 * SR); x = np.arange(L) / SR; f0 = 1500 + 300 * rng.random()
        f = f0 * (1 + 0.35 * np.sin(np.pi * x / x[-1])) - 500 * x / x[-1]
        s = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.4 * np.sin(4 * np.pi * np.cumsum(f) / SR)
        add(s * np.sin(np.pi * x / x[-1]) ** 0.7, at + k * 0.27, g, pan)
def whoosh(at, d=0.7, g=0.25):
    L, x = seg(0, d); w = noise(L); add(bp(w, 300, 4000) * np.sin(np.pi * x / d) ** 2, at - d / 2, g)
def waves(a, b, g, recede=0.0):
    L, x = seg(a, b); sw = 0.5 + 0.5 * np.sin(2 * np.pi * x / 4.5) ** 3
    w = lp1(noise(L), 900) * 2.5 * (0.35 + 0.65 * np.clip(sw, 0, 1)) * (1 - recede * x / x[-1] * 0.7)
    add(w * env(L, 0.4, 0.4), a, g, -0.2); add(lp1(noise(L), 1400) * 1.2 * (0.3 + 0.7 * np.roll(sw, 9000)) * env(L, 0.4, 0.4), a, g * 0.7, 0.3)
def wind(a, b, g, fc=500):
    L, x = seg(a, b); add(lp1(noise(L), fc) * 2.2 * (0.6 + 0.4 * np.sin(2 * np.pi * 0.21 * x + 1)) * env(L, 0.6, 0.6), a, g)
def rumble(a, b, g, grow=True):
    L, x = seg(a, b); add(lp1(noise(L), 70) * 7 * ((x / x[-1]) ** 1.5 if grow else 1) * env(L, 0.3, 0.4), a, g)
# espace
L, x = seg(0, 5.6); add(lp1(noise(L), 120) * 2 * env(L, 1.2, 0.4) + 0.05 * np.sin(2 * np.pi * 48 * x), 0, 0.35)
# plage : vagues qui s'éloignent, mouettes, eau qui se retire, bois qui grince
waves(5.6, 12.2, 0.5, recede=1.0)
for at in [6.1, 7.4, 8.9, 10.3, 11.4]: gull(at, rng.uniform(-0.8, 0.8))
L, x = seg(7.5, 12.2); add(bp(noise(L), 150, 900) * 2 * (0.5 + 0.5 * np.sin(2 * np.pi * 6 * x) ** 8) * env(L, 1, 0.3), 7.5, 0.18)   # gargouillis
for k in range(6): L2 = int(0.5 * SR); x2 = np.arange(L2) / SR; add(np.sin(2 * np.pi * np.cumsum(180 + 60 * np.sin(x2 * 9) + 40 * rng.random()) / SR) * np.sin(np.pi * x2 / x2[-1]) * 0.5, 8.6 + k * 0.6, 0.06, rng.uniform(-0.6, 0.6))
# globe Béring / Manche : souffle + vidange qui gronde
whoosh(12.2); whoosh(17.1)
L, x = seg(12.2, 20.3); add(lp1(noise(L), 220) * 2.5 * (0.4 + 0.6 * x / x[-1]) * env(L, 0.5, 0.3), 12.2, 0.3)
# à pied dans la Manche : vent, pas dans le sable mouillé, mouettes
whoosh(20.3); wind(20.3, 23.8, 0.25, 700)
for k in range(12):
    L2 = int(0.12 * SR); x2 = np.arange(L2) / SR; add(bp(noise(L2), 300, 3000) * np.exp(-x2 * 35), 20.5 + k * 0.28, 0.16, (-0.3 if k % 2 else 0.3))
gull(21.2, -0.6); gull(22.6, 0.7)
# dorsale : grand grondement de vidange qui accélère, puis vent d'altitude
whoosh(23.8, 0.9, 0.3); rumble(23.8, 27.6, 0.55)
L, x = seg(23.8, 27.6); add(bp(noise(L), 200, 1500) * 2 * (x / x[-1]) ** 2 * env(L, 0.2, 0.2), 23.8, 0.25)
whoosh(27.6); wind(27.6, 31.0, 0.3, 450)
# Mauna Kea : impact sourd de révélation + vent
L, x = seg(0, 3.0); add(np.tanh(1.3 * (np.sin(2 * np.pi * (32 + 40 * np.exp(-x * 3)) * x) * np.exp(-x * 1.1) + lp1(noise(L), 160) * 1.4 * np.exp(-x * 1.4))), 31.0, 0.5)
wind(31.0, 37.4, 0.28, 380)
# fosse : grondement profond, éboulements
whoosh(37.4); rumble(37.4, 42.8, 0.4, grow=False)
for k in range(7):
    at = 38 + k * 0.7 + rng.random() * 0.3; L2 = int(0.8 * SR); x2 = np.arange(L2) / SR
    add(lp1(noise(L2), 600) * 3 * np.exp(-x2 * 4) + (rng.random(L2) < 0.003) * rng.normal(0, 4, L2) * np.exp(-x2 * 3), at, 0.12, rng.uniform(-0.7, 0.7))
# globe à sec : souffle sec
whoosh(42.8); L, x = seg(42.8, 47.0); add(bp(noise(L), 1500, 6000) * 0.8 * env(L, 1, 0.3) + lp1(noise(L), 100) * 1.5 * env(L, 1, 0.3), 42.8, 0.25)
# désert : vent chaud, sable qui crépite
whoosh(47.0); wind(47.0, 51.4, 0.35, 650)
L, x = seg(47.0, 51.4); add((rng.random(L) < 0.02) * rng.normal(0, 1, L) * 0.8 * env(L, 0.5, 0.3), 47.0, 0.25)
# plancton : ambiance sous-marine, bulles, puis l'eau s'en va
whoosh(51.4)
L, x = seg(51.4, 58.1); dr = np.clip((x - 2.2) / 3.8, 0, 1); add(lp1(noise(L), 260) * 3 * (1 - 0.8 * dr) * env(L, 0.4, 0.4), 51.4, 0.35)
for k in range(30):
    at = 51.6 + rng.random() * 4.2; L2 = int(0.08 * SR); x2 = np.arange(L2) / SR; f0 = 500 + 900 * rng.random()
    add(np.sin(2 * np.pi * np.cumsum(f0 * (1 + 2.5 * x2 / x2[-1])) / SR) * np.exp(-x2 * 40), at, 0.08, rng.uniform(-0.8, 0.8))
L, x = seg(54.0, 57.6); add(bp(noise(L), 100, 900) * 2.5 * np.sin(np.pi * x / x[-1]) * (1 + np.sin(2 * np.pi * 5 * x) ** 6), 54.0, 0.18)   # vidange
# retour de l'eau : grande vague qui remplit, puis mer calme et mouettes
whoosh(58.1, 0.9, 0.3)
L, x = seg(58.3, 63.4); add(lp1(noise(L), 900) * 3 * np.sin(np.pi * np.clip(x / x[-1], 0, 1)) ** 1.5, 58.3, 0.45); rumble(58.3, 62, 0.3)
waves(61.5, 64.5, 0.4); gull(62.6, 0.5, 0.1)
# mixage
envv = np.convolve(np.abs(voice), np.ones(int(0.1 * SR)) / int(0.1 * SR), 'same')
duck = 1 - 0.5 * np.clip(envv / (envv.max() * 0.25), 0, 1)
mix = fx * duck[:, None] * 0.8 + voice[:, None] * 1.55
mix *= np.clip(t / 0.15, 0, 1)[:, None] * np.clip((DUR - t) / 1.0, 0, 1)[:, None]
mix = np.tanh(mix * 1.1) / 1.1; mix /= np.abs(mix).max() / 0.92
sf.write(sys.argv[2], mix.astype(np.float32), SR); print('ok')
