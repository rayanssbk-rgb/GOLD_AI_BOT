"""Son de la vidéo PS2 première personne : pas sur le sable/gravier synchronisés avec la marche de la caméra
(même formule que PS2Marche.tsx), vent léger, oiseaux du matin, rumeur lointaine. Rendu un peu « lo-fi ».
Usage : python ps2_marche_sfx.py sortie.wav"""
import sys, numpy as np, soundfile as sf
SR, DUR = 44100, 15.0
WALK0, SPEED = 3.6, 1.35
rng = np.random.default_rng(7)
n = int(SR * DUR); t = np.arange(n) / SR
out = np.zeros(n)

def bp(x, lo, hi):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    X[(f < lo) | (f > hi)] = 0
    return np.fft.irfft(X, len(x))

# pas : phase = 2π·0.92·(tw − 0.45(1 − e^(−tw/0.45))) ; appui quand phase = π/2 + kπ
tw = np.clip(t - WALK0, 0, None)
phase = 2 * np.pi * 0.92 * (tw - 0.45 * (1 - np.exp(-tw / 0.45)))
k = np.floor((phase - np.pi / 2) / np.pi)
steps = t[1:][np.diff(k) > 0]
steps = steps[steps > WALK0 + 0.1]
for i, s in enumerate(steps):
    L = int(0.16 * SR); env = np.exp(-np.arange(L) / (0.035 * SR)) * (1 - np.exp(-np.arange(L) / (0.003 * SR)))
    crunch = bp(rng.normal(0, 1, L), 600, 5500) * env
    grains = (rng.random(L) < 0.02) * rng.normal(0, 1, L) * np.exp(-np.arange(L) / (0.06 * SR))
    thump = np.sin(2 * np.pi * 70 * np.arange(L) / SR) * np.exp(-np.arange(L) / (0.02 * SR))
    g = 0.5 * (0.85 + 0.3 * rng.random()) * (0.75 if i % 2 else 1.0)
    a = int(s * SR); b = min(n, a + L)
    out[a:b] += g * (0.6 * crunch + 0.35 * grains + 0.5 * thump)[:b - a]
# quelques pas de piétinement pendant qu'on regarde autour
for s in (1.9, 2.9):
    L = int(0.12 * SR); a = int(s * SR)
    out[a:a + L] += 0.18 * bp(rng.normal(0, 1, L), 500, 4000) * np.exp(-np.arange(L) / (0.03 * SR))
# vent / air du matin
wind = bp(rng.normal(0, 1, n), 80, 700)
wind *= 0.05 * (0.7 + 0.3 * np.sin(2 * np.pi * 0.11 * t + 1))
out += wind
# rumeur lointaine de la ville
out += 0.02 * bp(rng.normal(0, 1, n), 40, 160)
# oiseaux : petits gazouillis
for _ in range(14):
    s = rng.uniform(0.5, 14.3); L = int(rng.uniform(0.06, 0.16) * SR); tt = np.arange(L) / SR
    f0 = rng.uniform(2800, 4800); f = f0 + rng.uniform(-900, 900) * tt / tt[-1] + 300 * np.sin(2 * np.pi * rng.uniform(20, 45) * tt)
    ch = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * tt / tt[-1]) ** 2
    for r in range(rng.integers(1, 4)):
        a = int((s + r * 0.14) * SR)
        if a + L < n: out[a:a + L] += 0.05 * rng.uniform(0.4, 1) * ch
# fondu début/fin, normalisation
fade = np.minimum(1, np.minimum(t / 0.4, (DUR - t) / 0.5))
out *= fade
out /= np.abs(out).max() / 0.8
sf.write(sys.argv[1], np.stack([out, out], 1).astype(np.float32), SR)
print(len(steps), 'pas')
