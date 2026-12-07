"""Bande son de l'histoire (34,5 s) : voix ElevenLabs posée par parties sur les plans,
Version TikTok : sans musique (piano et nappe retirés), voix plus forte, ambiance et moteur conservés.
Les parties de la voix sont repérées automatiquement dans l'alignement ElevenLabs (mots de début de partie)
puis posées sur les plans ; une partie trop longue pour son plan est légèrement accélérée (sans changer la hauteur).
Usage : python audio.py voix.mp3 alignement.json sortie.wav"""
import sys, subprocess, numpy as np, soundfile as sf
SR, DUR = 48000, 34.5
# (début source, fin source, début dans la vidéo)
# (premiers mots de la partie, début du plan dans la vidéo, fin max dans la vidéo)
PARTIES = [('', 0.3, 12.7), ('Chaque matin', 13.3, 20.4), ("Parce qu'un", 20.7, 25.2), ("Ce n'est", 25.4, 29.3), ('Alors', 29.5, 33.9)]
import json
src, ALIGN, OUTF = sys.argv[1], sys.argv[2], sys.argv[3]
al = json.load(open(ALIGN, encoding='utf-8'))
chars, cs, ce = al['characters'], al['character_start_times_seconds'], al['character_end_times_seconds']
txt = ''.join(chars)
starts = [0.0] + [cs[txt.index(w)] - 0.05 for w, _, _ in PARTIES[1:]]
ends = [cs[txt.index(w)] - 0.05 for w, _, _ in PARTIES[1:]] + [ce[-1] + 0.15]
VOIX = [(a, b, p[1], p[2]) for a, b, p in zip(starts, ends, PARTIES)]
def load(a, b, tempo=1.0):
    af = f'atrim={a:.3f}:{b:.3f},asetpts=PTS-STARTPTS,highpass=f=70,acompressor=threshold=-20dB:ratio=2.2:attack=8:release=150:makeup=2'
    if tempo != 1.0: af += f',atempo={tempo:.4f}'
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-af', af, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(float)
n = int(SR * DUR); t = np.arange(n) / SR
voice = np.zeros(n); rng = np.random.default_rng(4)
for a, b, at, fin in VOIX:
    tempo = max(1.0, min(1.12, (b - a) / (fin - at)))
    seg = load(max(0, a), b, tempo)
    print(f'partie {a:.2f}-{b:.2f}s -> {at:.1f}s, tempo x{tempo:.2f}, fin {at + len(seg) / SR:.2f}s (max {fin})')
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
duck = 1 - 0.35 * np.clip(env / (env.max() * 0.25), 0, 1)
mix = music * duck[:, None] + voice[:, None] * 1.4          # voix légèrement plus forte
mix *= np.clip(t / 0.15, 0, 1)[:, None] * np.clip((DUR - t) / 1.2, 0, 1)[:, None]
mix /= np.abs(mix).max() / 0.92
sf.write(OUTF, mix.astype(np.float32), SR)
print('ok')
