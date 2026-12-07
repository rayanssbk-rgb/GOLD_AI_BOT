"""Casting de voix off françaises (bibliothèque ElevenLabs) sur le texte complet de l'histoire.
Mesures : justesse (Whisper), expressivité (écart-type de la hauteur en demi-tons), durée.
Sorties : audio/casting/<nom>.mp3 + _alignement.json, audio/casting/resultats.json. Usage : python casting_voix.py [texte.txt|texte_v2.txt]"""
import base64, json, os, re, subprocess, unicodedata, difflib, requests
import numpy as np, soundfile as sf
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'audio', 'casting'); os.makedirs(OUT, exist_ok=True)
import sys
FICHIER = sys.argv[1] if len(sys.argv) > 1 else 'texte.txt'
TEXT = open(os.path.join(ROOT, FICHIER), encoding='utf-8').read().strip().replace('\n', ' ')
OUT = os.path.join(ROOT, 'audio', 'casting' if FICHIER == 'texte.txt' else 'final_v2'); os.makedirs(OUT, exist_ok=True)
H = {'xi-api-key': os.environ.get('ELEVENLABS_API_KEY', 'proxy'), 'Content-Type': 'application/json'}
VOIX_TOUTES = {'PaulK_trailer': 'ecxPjiGTvAfpGEams6ec', 'PaulK_storyteller': 'MBIQRZjHPU6xEjGuB3b8', 'Hugo': '6DEjyaHWnTHsvXM5Byys',
        'Bass': 'wQjKP9DkO6pDLKdaqFn6', 'MartinDupont_thriller': 'wyZnrAs18zdIj8UgFSV8', 'Kevan_cinematique': 'AYfOkr1hDQYbhigmRZ16',
        'Emilio': 'FmOMKTYDTzzmpxukR0kC', 'Felix_motivation': '0YAFqapSOPJpeGNDJ7hX'}
VOIX = VOIX_TOUTES if FICHIER == 'texte.txt' else {f'{n}_s{sd}': (VOIX_TOUTES[n], sd) for n in ('Felix_motivation', 'MartinDupont_thriller') for sd in (42, 7)}
def norm(s):
    s = re.sub(r'\[[^\]]*\]', ' ', s); s = unicodedata.normalize('NFD', s.lower().replace('’', "'"))
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn'); return re.sub(r"[^a-z ]", ' ', s.replace("'", ' ')).split()
def f0sd(x, sr=16000):
    hop, win = 160, 640; out = []
    for i in range(0, len(x) - win, hop):
        fr = x[i:i + win] * np.hanning(win)
        if np.sqrt(np.mean(fr ** 2)) < 0.02: continue
        ac = np.correlate(fr, fr, 'full')[win - 1:]; lo, hi = sr // 300, sr // 65; k = lo + np.argmax(ac[lo:hi])
        if ac[k] / (ac[0] + 1e-9) > 0.45: out.append(sr / k)
    p = np.array(out); st = 12 * np.log2(p / np.median(p)); st = st[np.abs(st) < 12]
    return float(np.median(p)), float(st.std())
from faster_whisper import WhisperModel
asr = WhisperModel('small', device='cpu', compute_type='int8')
res = []
for nom, vid in VOIX.items():
    vid, seed = vid if isinstance(vid, tuple) else (vid, 42)
    mp3 = os.path.join(OUT, nom + '.mp3')
    if not os.path.exists(mp3):
        r = requests.post(f'https://api.elevenlabs.io/v1/text-to-speech/{vid}/with-timestamps', params={'output_format': 'mp3_44100_192'}, headers=H,
                          json={'text': TEXT, 'model_id': 'eleven_v3', 'language_code': 'fr', 'seed': seed,
                                'voice_settings': {'stability': 0.5, 'similarity_boost': 0.8}}, timeout=300)
        if r.status_code != 200: print(nom, r.status_code, r.text[:200]); continue
        d = r.json(); open(mp3, 'wb').write(base64.b64decode(d['audio_base64']))
        json.dump(d.get('alignment'), open(mp3[:-4] + '_alignement.json', 'w'), ensure_ascii=False)
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', mp3, '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32)
    segs, _ = asr.transcribe(x, language='fr')
    j = difflib.SequenceMatcher(None, norm(TEXT), norm(' '.join(s.text for s in segs))).ratio()
    med, sd = f0sd(x.astype(np.float64))
    res.append({'nom': nom, 'voice_id': vid, 'justesse': round(j, 3), 'expressivite_demitons': round(sd, 2), 'hauteur_hz': round(med), 'duree': round(len(x) / 16000, 1)})
    print(res[-1], flush=True)
json.dump(res, open(os.path.join(OUT, 'resultats.json'), 'w'), indent=1, ensure_ascii=False)
