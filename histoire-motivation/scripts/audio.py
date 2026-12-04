"""Bande son de l'histoire (34,5 s) : voix ElevenLabs découpée par phrases avec des respirations entre les parties,
piano + nappe synthétisés, démarrage et montée du moteur sur le passage de la voiture, ambiance du matin.
Usage : python audio.py voix.mp3 sortie.wav"""
import sys, subprocess, numpy as np, soundfile as sf
SR, DUR = 48000, 34.5
# (début source, fin source, début dans la vidéo)
VOIX = [(0.0, 11.40, 1.2), (11.40, 17.70, 13.4), (17.70, 21.10, 20.6), (21.10, 24.65, 25.3), (24.65, 27.3, 29.5)]
src = sys.argv[1]
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-af', 'highpass=f=70,acompressor=threshold=-20dB:ratio=2.2:attack=8:release=150:makeup=2',
                      '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
v = np.frombuffer(raw, np.float32)
n = int(SR * DUR); t = np.arange(n) / SR
voice = np.zeros(n); rng = np.random.default_rng(4)
for a, b, at in VOIX:
    seg = v[int(a * SR):int(b * SR)].astype(float)
    f = int(0.02 * SR); seg[:f] *= np.linspace(0, 1, f); seg[-f:] *= np.linspace(1, 0, f)
    i = int(at * SR); voice[i:i + len(seg)] += seg[:n - i]
def lp(x, fc):
    a = np.exp(-2 * np.pi * fc / SR); y = np.zeros_like(x); acc = 0.0
    for i in range(len(x)): acc = (1 - a) * x[i] + a * acc; y[i] = acc
    return y
music = np.zeros((n, 2))
def add(sig, at, g=1.0, pan=0.0):
    i = int(at * SR); j = min(n, i + len(sig))
    if j <= i: return
    s = sig[:j - i] * g; music[i:j, 0] += s * (1 - max(0, pan)); music[i:j, 1] += s * (1 + min(0, pan))
# piano doux (La mineur – Fa – Do – Sol), 2 s par accord
def note(f, L=2.6):
    x = np.arange(int(L * SR)) / SR
    s = sum(np.sin(2 * np.pi * f * k * x) * (0.6 ** (k - 1)) for k in (1, 2, 3, 4))
    return s * np.exp(-x * 1.6) * np.minimum(1, x / 0.004)
CH = [(220, 261.6, 329.6), (174.6, 220, 261.6), (261.6, 329.6, 392), (196, 246.9, 293.7)]
for i, tt in enumerate(np.arange(1.0, DUR - 2, 2.0)):
    c = CH[i % 4]
    if 19.6 <= tt < 25.2: continue                     # passage voiture : place au moteur
    add(note(c[0] / 2, 3), tt, 0.10)
    for k, f in enumerate(c): add(note(f), tt + 0.25 * k + (0.5 if i % 2 else 0), 0.05, pan=(k - 1) * 0.4)
# nappe
pad = sum(np.sin(2 * np.pi * f * t + np.sin(2 * np.pi * 0.13 * t) * 0.4) for f in (110, 164.8, 220, 261.6))
padenv = np.clip(t / 3, 0, 1) * np.clip((DUR - t) / 3, 0, 1) * (0.5 + 0.5 * ((t > 25.3) & (t < 33)))
music += (lp(pad, 900) * padenv * 0.035)[:, None]
# moteur : démarrage (phares), montée en régime, accélération, passages
def rev(L, fa, fb, c=1.5):
    x = np.linspace(0, 1, L); f = fa + (fb - fa) * x ** c; ph = 2 * np.pi * np.cumsum(f) / SR
    return lp(np.tanh(2.5 * (np.sin(ph) + 0.6 * np.sin(2 * ph) + 0.3 * np.sin(4 * ph))), 1600)
add(rng.normal(0, 1, 2400) * np.exp(-np.arange(2400) / 500) * 0.3, 19.95)                   # clac des phares
L = int(1.4 * SR); x = np.arange(L) / SR
add(rev(L, 40, 75, 0.6) * np.minimum(1, x / 0.05) * (1 + 1.5 * np.exp(-((x - 0.35) / 0.15) ** 2)) * 0.18, 20.1)
L = int(2.9 * SR); add(rev(L, 60, 150) * np.linspace(0.6, 1, L) * 0.20, 21.2)
L = int(1.4 * SR); add(rev(L, 120, 340, 1.1) * np.linspace(0.7, 1.2, L) * 0.30, 24.05)
for k, at in enumerate((24.3, 24.8)):
    L = int(0.7 * SR); w = lp(rng.normal(0, 1, L), 1100) * np.sin(np.linspace(0, np.pi, L)) ** 3
    add(w * 0.22, at, pan=(0.7 if k else -0.7))
# impact grave à l'apparition de la voiture et au retour dans l'allée
for at, g in ((19.7, 0.45), (25.3, 0.3)):
    L = int(1.6 * SR); x = np.arange(L) / SR
    add(np.sin(2 * np.pi * (32 + 50 * np.exp(-x * 8)) * x) * np.exp(-x * 2.5) * g, at)
# ambiance matin : vent + oiseaux sur les plans extérieurs
wind = lp(rng.normal(0, 1, n), 500) * 0.05 * (1 - ((t > 19.6) & (t < 25.3)))
music += wind[:, None]
for _ in range(10):
    s = rng.choice([rng.uniform(2, 12), rng.uniform(13, 19), rng.uniform(26, 33)])
    L = int(rng.uniform(0.06, 0.14) * SR); x = np.arange(L) / SR
    f = rng.uniform(3000, 4600) + 300 * np.sin(2 * np.pi * rng.uniform(20, 40) * x)
    add(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * x / x[-1]) ** 2 * 0.03, s, pan=rng.uniform(-0.6, 0.6))
# mix : la musique s'efface sous la voix (ducking)
env = np.convolve(np.abs(voice), np.ones(int(0.12 * SR)) / int(0.12 * SR), 'same')
duck = 1 - 0.45 * np.clip(env / (env.max() * 0.25), 0, 1)
mix = music * duck[:, None] + voice[:, None] * 1.0
mix *= np.clip(t / 0.6, 0, 1)[:, None] * np.clip((DUR - t) / 1.2, 0, 1)[:, None]
mix /= np.abs(mix).max() / 0.92
sf.write(sys.argv[2], mix.astype(np.float32), SR)
print('ok')
