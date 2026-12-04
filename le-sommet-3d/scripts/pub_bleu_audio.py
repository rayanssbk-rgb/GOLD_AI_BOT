"""Musique + sons de la pub « BLEU GLACE » (12 s, 128 BPM), entièrement synthétisés :
intro sombre + montée, drop sur la 1re coupe (kick, sub, charleys, clap), impacts et whooshs sur chaque coupe,
démarrage moteur + montée en régime, accélération sur le plan arrière, accord final.
Usage : python pub_bleu_audio.py sortie.wav"""
import sys, numpy as np, soundfile as sf
SR, DUR, BEAT = 48000, 12.0, 60 / 128
CUTS = [b * BEAT for b in (0, 4, 7, 10, 13, 17, 21)]
n = int(SR * DUR); t = np.arange(n) / SR
out = np.zeros((n, 2)); rng = np.random.default_rng(3)

def add(sig, at, gain=1.0, pan=0.0):
    a = int(at * SR); b = min(n, a + len(sig))
    if b <= a: return
    s = sig[:b - a] * gain
    out[a:b, 0] += s * (1 - max(0, pan)); out[a:b, 1] += s * (1 + min(0, pan))
def env(L, att, dec):
    x = np.arange(L) / SR
    return np.minimum(1, x / max(att, 1e-4)) * np.exp(-x / dec)
def lp(x, fc):
    a = np.exp(-2 * np.pi * fc / SR); y = np.zeros_like(x); acc = 0.0
    for i in range(len(x)): acc = (1 - a) * x[i] + a * acc; y[i] = acc
    return y
def noise(L): return rng.normal(0, 1, L)

# --- intro : nappe sombre + montée
L = int(CUTS[1] * SR)
dr = sum(np.sin(2 * np.pi * f * t[:L] * (1 + 0.002 * np.sin(2 * np.pi * 0.3 * t[:L]))) for f in (55, 82.4, 110.2))
add(dr * np.minimum(1, t[:L] / 0.8) * 0.12, 0)
ris = noise(L) * np.linspace(0, 1, L) ** 2
ris = ris - lp(ris, 1500)  # bruit qui s'éclaircit
add(ris * 0.10, 0)
# « clac » des phares + démarrage moteur
add(noise(2400) * env(2400, 0.001, 0.01) * 0.5, 0.42)
st = int(0.9 * SR); x = np.arange(st) / SR
f0 = 38 + 90 * np.exp(-((x - 0.25) / 0.18) ** 2) + 20 * x
eng = np.sign(np.sin(2 * np.pi * np.cumsum(f0) / SR)) * 0.5 + np.sin(2 * np.pi * np.cumsum(f0 * 2) / SR) * 0.3
add(lp(eng, 900) * env(st, 0.02, 0.6) * 0.35, 0.75)

# --- batterie à partir du drop
def kick():
    L = int(0.35 * SR); x = np.arange(L) / SR
    f = 45 + 110 * np.exp(-x * 30)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x * 7) + noise(L) * np.exp(-x * 120) * 0.3
def hat():
    L = int(0.05 * SR); h = noise(L); h = h - lp(h, 6000); return h * env(L, 0.0005, 0.015)
def clap():
    L = int(0.25 * SR); c = noise(L); c = c - lp(c, 900)
    e = sum(env(L, 0.0005, 0.012) * (np.arange(L) >= int(d * SR)) for d in (0, 0.012, 0.024)) + env(L, 0.001, 0.08) * 0.6
    return c * e
end_beats = 21
for b in range(4, end_beats):
    tb = b * BEAT
    add(kick(), tb, 0.9)
    add(hat(), tb + BEAT / 2, 0.25, 0.3)
    if b % 2 == 1: add(clap(), tb, 0.35, -0.1)
    if b in (12, 16, 20): [add(hat(), tb + k * BEAT / 4, 0.18, -0.3) for k in range(4)]
# sub-basse
for b in range(4, end_beats):
    L = int(BEAT * SR); x = np.arange(L) / SR
    f = (41.2 if (b // 4) % 2 == 0 else 36.7)
    add(np.sin(2 * np.pi * f * x) * np.minimum(1, x / 0.01) * np.exp(-x * 2.5) * 0.45, b * BEAT + 0.02)
# --- impacts + whooshs sur chaque coupe
for c in CUTS[1:]:
    L = int(1.2 * SR); x = np.arange(L) / SR
    boom = np.sin(2 * np.pi * (35 + 60 * np.exp(-x * 9)) * x) * np.exp(-x * 3.5)
    add(boom * 0.55, c)
    Lw = int(0.45 * SR); w = noise(Lw); w = lp(w, 2500) * np.sin(np.linspace(0, np.pi, Lw)) ** 2
    add(w * 0.35, c - 0.32, pan=0.4)
# --- montée en régime (plan « LA PUISSANCE ») et accélération (plan arrière)
def rev(L, f_a, f_b, curve=1.5):
    x = np.linspace(0, 1, L); f = f_a + (f_b - f_a) * x ** curve
    ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.tanh(2.5 * (np.sin(ph) + 0.6 * np.sin(2 * ph) + 0.3 * np.sin(4 * ph + 0.3)))
    return lp(s, 1800) * (0.6 + 0.4 * x)
L = int((CUTS[4] - CUTS[3]) * SR); add(rev(L, 70, 210) * env(L, 0.05, 2.5) * 0.30, CUTS[3])
L = int((CUTS[6] - CUTS[5]) * SR); add(rev(L, 90, 330, 1.2) * env(L, 0.03, 3) * 0.34, CUTS[5])
# passages de voitures (traînées lumineuses)
for k, at in enumerate((CUTS[5] + 0.4, CUTS[5] + 1.0, CUTS[5] + 1.5)):
    L = int(0.7 * SR); w = lp(noise(L), 1200) * np.sin(np.linspace(0, np.pi, L)) ** 3
    add(w * 0.25, at, pan=(-0.7 if k % 2 else 0.7))
# --- final : accord + réverbération
L = int((DUR - CUTS[6]) * SR); x = np.arange(L) / SR
chord = sum(np.sin(2 * np.pi * f * x) * (0.5 + 0.5 * np.sin(2 * np.pi * 0.2 * x + i)) for i, f in enumerate((220, 277.2, 329.6, 415.3)))
add(chord * np.minimum(1, x / 0.3) * np.exp(-x * 0.5) * 0.06, CUTS[6])
# réverbération simple (échos diffus)
wet = np.zeros_like(out)
for d, g in ((0.031, 0.35), (0.047, 0.3), (0.071, 0.25), (0.113, 0.2), (0.17, 0.15)):
    k = int(d * SR); wet[k:] += out[:-k] * g
out = out + 0.35 * wet
out *= np.minimum(1, np.minimum(t / 0.05, (DUR - t) / 0.6))[:, None]
out = np.tanh(out * 1.3) / 1.3
out /= np.abs(out).max() / 0.9
sf.write(sys.argv[1], out.astype(np.float32), SR)
print('ok', DUR)
