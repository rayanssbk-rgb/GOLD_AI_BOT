"""Voix off ElevenLabs (eleven_v3) avec minutage caractère par caractère.
3 prises (seeds différents) ; Whisper vérifie que chaque mot est bien dit ; on garde la prise la plus juste.
Clé lue dans ELEVENLABS_API_KEY (injectée par le proxy dans la session cloud). Usage : python voix.py"""
import base64, json, os, re, subprocess, sys, unicodedata, difflib, requests
import numpy as np, soundfile as sf
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'audio'); os.makedirs(OUT, exist_ok=True)
VOICE = 'MckrPTWwhRk9MdBsg8c4'
TEXT = open(os.path.join(ROOT, 'texte.txt'), encoding='utf-8').read().strip().replace('\n', ' ')
H = {'xi-api-key': os.environ.get('ELEVENLABS_API_KEY', 'proxy'), 'Content-Type': 'application/json'}
def norm(s):
    s = re.sub(r'\[[^\]]*\]', ' ', s); s = unicodedata.normalize('NFD', s.lower().replace('’', "'"))
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn'); return re.sub(r"[^a-z ]", ' ', s.replace("'", ' ')).split()
from faster_whisper import WhisperModel
asr = WhisperModel('small', device='cpu', compute_type='int8')
best = None
for take, seed in enumerate((21, 42, 77)):
    r = requests.post(f'https://api.elevenlabs.io/v1/text-to-speech/{VOICE}/with-timestamps', params={'output_format': 'mp3_44100_192'}, headers=H,
                      json={'text': TEXT, 'model_id': 'eleven_v3', 'language_code': 'fr', 'seed': seed,
                            'voice_settings': {'stability': 0.5, 'similarity_boost': 0.8}}, timeout=300)
    if r.status_code != 200: print(take, r.status_code, r.text[:300]); continue
    d = r.json(); mp3 = os.path.join(OUT, f'prise{take}.mp3'); open(mp3, 'wb').write(base64.b64decode(d['audio_base64']))
    wav = mp3[:-4] + '.wav'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', mp3, '-ac', '1', '-ar', '16000', wav], check=True)
    x, _ = sf.read(wav, dtype='float32')
    segs, _ = asr.transcribe(x, language='fr')
    hyp = ' '.join(s.text for s in segs)
    ratio = difflib.SequenceMatcher(None, norm(TEXT), norm(hyp)).ratio()
    dur = len(x) / 16000
    print(f'prise{take}: justesse {ratio:.2f}, durée {dur:.1f}s', flush=True)
    json.dump(d.get('alignment'), open(os.path.join(OUT, f'prise{take}_alignement.json'), 'w'), ensure_ascii=False)
    if best is None or ratio > best[0]: best = (ratio, take, dur, hyp)
print('retenue: prise', best[1], best[0], best[2]); print(best[3])
json.dump({'prise': best[1], 'justesse': best[0], 'duree': best[2]}, open(os.path.join(OUT, 'choix.json'), 'w'))
