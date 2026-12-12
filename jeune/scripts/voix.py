"""Voix off ElevenLabs (Mark) (eleven_v3, avec minutage) : 2 prises, Whisper vérifie le texte, on garde la plus juste
qui tient dans ~40 s. Usage : python voix.py"""
import base64, json, os, re, subprocess, unicodedata, difflib, requests
import numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'audio')
TEXT = open(os.path.join(ROOT, os.environ.get('TEXTE', 'texte.txt')), encoding='utf-8').read().strip().replace('\n', ' ')
H = {'xi-api-key': os.environ.get('ELEVENLABS_API_KEY', 'proxy'), 'Content-Type': 'application/json'}
VOICE = os.environ.get('VOIX', '1SM7GgM6IMuvQlz2BwM3')   # Mark (ElevenLabs)
TAG = os.environ.get('TAG', '')
def norm(s):
    s = re.sub(r'\[[^\]]*\]', ' ', s); s = unicodedata.normalize('NFD', s.lower().replace('’', "'"))
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn'); return re.sub(r"[^a-z0-9 ]", ' ', s.replace("'", ' ')).split()
from faster_whisper import WhisperModel
asr = WhisperModel('small', device='cpu', compute_type='int8')
res = []
for seed in [int(s) for s in os.environ.get('SEEDS', '7,42').split(',')]:
    r = requests.post(f'https://api.elevenlabs.io/v1/text-to-speech/{VOICE}/with-timestamps', params={'output_format': 'mp3_44100_192'}, headers=H,
                      json={'text': TEXT, 'model_id': 'eleven_v3', 'language_code': 'fr', 'seed': seed,
                            'voice_settings': {'stability': float(os.environ.get('STAB', '0.5')), 'similarity_boost': 0.8}}, timeout=300)
    if r.status_code != 200: print(seed, r.status_code, r.text[:200]); continue
    d = r.json(); mp3 = os.path.join(OUT, f'prise{TAG}_s{seed}.mp3'); open(mp3, 'wb').write(base64.b64decode(d['audio_base64']))
    json.dump(d['alignment'], open(mp3[:-4] + '_alignement.json', 'w'), ensure_ascii=False)
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', mp3, '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32)
    hyp = ' '.join(s.text for s in asr.transcribe(x, language='fr')[0])
    j = difflib.SequenceMatcher(None, norm(TEXT), norm(hyp)).ratio()
    res.append({'seed': seed, 'justesse': round(j, 3), 'duree': round(len(x) / 16000, 1)}); print(res[-1], flush=True); print(hyp)
json.dump(res, open(os.path.join(OUT, f'prises{TAG}.json'), 'w'), indent=1)
