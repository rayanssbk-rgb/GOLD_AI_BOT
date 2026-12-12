"""Bande son : voix de Mark + ambiances naturelles discrètes, toutes synthétisées (aucune musique).
Les ambiances baissent automatiquement sous la voix. Sortie : audio/son_final.wav (45 s, 48 kHz, stéréo).
Usage : python son.py prise.mp3"""
import subprocess, sys, os
import numpy as np
SR = 48000; DUR = 45.0; OFF = 0.3
N = int(SR * DUR); rng = np.random.default_rng(5)
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def lp(x, fc):                      # passe-bas 1er ordre (appliqué 2x)
    a = np.exp(-2 * np.pi * fc / SR)
    from scipy.signal import lfilter
    return lfilter([1 - a], [1, -a], lfilter([1 - a], [1, -a], x))
def hp(x, fc): return x - lp(x, fc)
def bp(x, f1, f2): return hp(lp(x, f2), f1)
def env(a, b, fi=0.4, fo=0.4):
    t = np.arange(N) / SR
    return np.clip((t - a) / fi, 0, 1) * np.clip((b - t) / fo, 0, 1)
def noise(): return rng.standard_normal(N)
def at(t): return int(t * SR)
def place(buf, snd, t, g=1.0):
    i = at(t); j = min(N, i + len(snd)); buf[i:j] += snd[:j - i] * g

mix = np.zeros(N)
T = np.arange(N) / SR
brown = np.cumsum(noise()); brown = hp(brown / np.abs(brown).max(), 20)

# 1. ville la nuit, métro, téléphone, clavier
mix += lp(brown, 300) * 0.9 * env(0, 1.7, 0.6, 0.3)
mix += (lp(noise(), 180) * 2.5 + bp(noise(), 300, 900) * 0.15 * (1 + 0.5 * np.sin(T * 7))) * env(1.5, 2.8, 0.2, 0.3)
def tap(): n = int(0.025 * SR); return bp(rng.standard_normal(n), 2000, 6000) * np.exp(-np.arange(n) / (0.004 * SR)) * 0.5
for k in range(5): place(mix, tap(), 2.7 + k * 0.17 + rng.uniform(0, 0.05))
def key(): n = int(0.04 * SR); return (bp(rng.standard_normal(n), 1500, 5000) * 0.6 + lp(rng.standard_normal(n), 400)) * np.exp(-np.arange(n) / (0.006 * SR))
def typing(a, b, rate=11):
    t = a
    while t < b: place(mix, key(), t, rng.uniform(0.25, 0.45)); t += rng.exponential(1 / rate) + 0.03
typing(3.5, 4.6)
# 2. réveil (tic-tac + sonnerie douce), gare, foule, train
for k in range(6): place(mix, tap() * 0.8, 4.5 + k * 0.5)
for k in range(3):
    n = int(0.12 * SR); tt = np.arange(n) / SR; place(mix, np.sin(2 * np.pi * 2400 * tt) * np.exp(-tt * 25) * 0.08, 4.85 + k * 0.18)
crowd = bp(noise(), 250, 2500) * (0.6 + 0.4 * lp(np.abs(noise()), 3) * 3)
mix += crowd * 0.10 * env(5.6, 8.3, 0.3, 0.3)
mix += lp(brown, 500) * 0.5 * env(5.6, 9.7, 0.3, 0.4)
mix += bp(noise(), 200, 3000) * 0.35 * np.exp(-((T - 8.9) / 0.5) ** 2)
# 3. construire : pièce calme, stylo, clavier, ruban adhésif, papier froissé, vent et pas
mix += lp(noise(), 120) * 0.25 * env(9.6, 18.7)
for k in range(10):
    n = int(0.09 * SR); place(mix, bp(rng.standard_normal(n), 3000, 8000) * np.hanning(n) * 0.08, 9.9 + k * 0.2)
typing(12.0, 14.6, 9)
n = int(0.7 * SR); tt = np.arange(n) / SR
place(mix, bp(rng.standard_normal(n), 800, 6000) * (0.6 + 0.4 * np.sin(tt * 90)) * np.minimum(1, tt * 20) * np.exp(-tt * 2.5) * 0.35, 14.9)
for k in range(14):
    m = int(rng.uniform(0.02, 0.06) * SR); place(mix, bp(rng.standard_normal(m), 1500, 9000) * np.exp(-np.arange(m) / (0.01 * SR)) * 0.3, 16.2 + rng.uniform(0, 0.8))
typing(17.3, 18.6, 13)
mix += bp(noise(), 150, 900) * 0.18 * (0.7 + 0.3 * np.sin(T * 1.3)) * env(18.6, 20.1)
for k in range(4):
    m = int(0.12 * SR); place(mix, lp(rng.standard_normal(m), 900) * np.exp(-np.arange(m) / (0.03 * SR)) * 0.6, 18.8 + k * 0.32)
# 4. sacrifices : fête lointaine étouffée, pluie, foule dehors, quai
mix += lp(crowd, 400) * 0.35 * env(20.0, 22.5, 0.3, 0.4)
rain = hp(noise(), 1200) * (lp(np.abs(noise()), 40) * 4) * 0.09 + lp(noise(), 300) * 0.06
for k in range(60):
    m = int(0.01 * SR); place(rain, bp(rng.standard_normal(m), 2000, 7000) * 0.25, 22.4 + rng.uniform(0, 3.5))
mix += rain * env(22.4, 26.0, 0.3, 0.4)
mix += crowd * 0.08 * env(25.9, 28.1, 0.3, 0.3)
mix += (lp(brown, 400) * 0.6 + crowd * 0.05) * env(28.0, 30.1, 0.3, 0.3)
# 5. dix ans plus tard : cabine d'avion, gare étouffée, vent, oiseaux
mix += (lp(noise(), 250) * 1.6 + bp(noise(), 400, 1200) * 0.05) * env(30.0, 31.6, 0.3, 0.3)
mix += lp(crowd, 600) * 0.12 * env(31.5, 34.0, 0.3, 0.3)
def bird(t0, f0):
    m = int(rng.uniform(0.08, 0.18) * SR); tt = np.arange(m) / SR
    f = f0 + 900 * np.sin(2 * np.pi * rng.uniform(8, 18) * tt)
    place(mix, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.hanning(m) * 0.035, t0)
mix += bp(noise(), 200, 1200) * 0.12 * (0.7 + 0.3 * np.sin(T * 0.9)) * env(33.9, 40.4, 0.4, 0.8)
for k in range(16): bird(34.0 + rng.uniform(0, 6.0), rng.uniform(2800, 4200))
# 6. écran noir : quasi-silence
mix += lp(noise(), 100) * 0.05 * env(40.3, 45.0, 0.5, 1.0)

# voix
v = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', sys.argv[1], '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(float)
voice = np.zeros(N); place(voice, v, OFF)
voice = voice / (np.sqrt(np.mean(voice[np.abs(voice) > 0.01] ** 2)) + 1e-9) * 0.16
# ambiances : niveau discret, baissées sous la voix
ve = lp(np.abs(voice), 6); duck = 1 - 0.55 * np.clip(ve / 0.06, 0, 1)
mix = mix / (np.sqrt(np.mean(mix ** 2)) + 1e-9) * 0.035 * duck
out = voice + mix
out = np.tanh(out * 1.4) / 1.4
st = np.stack([out, out], 1).astype(np.float32)
tmp = os.path.join(ROOT, 'audio', 'son_brut.f32')
st.tofile(tmp)
subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', tmp, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', str(SR),
                os.path.join(ROOT, 'audio', 'son_final.wav')], check=True)
os.remove(tmp); print('ok')
