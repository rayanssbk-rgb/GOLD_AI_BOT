"""Sous-titres mot à mot (style TikTok) à partir du minutage ElevenLabs.
Chiffres prononcés -> chiffres affichés, mots forts marqués pour être colorés.
Sortie : JSON [{a, b, words:[{t, a, b, hot}]}] pour Remotion + fichier .srt.
Usage : python sous_titres.py alignement.json decalage sortie.json sortie.srt"""
import json, re, sys
al = json.load(open(sys.argv[1], encoding='utf-8')); OFF = float(sys.argv[2])
ch, cs, ce = al['characters'], al['character_start_times_seconds'], al['character_end_times_seconds']
words, cur, a, tag = [], '', None, False
for k, c in enumerate(ch):
    if c == '[': tag = True
    if tag:
        if c == ']': tag = False
        if cur: words.append([cur, a, ce[k - 1]]); cur = ''
        continue
    if c.isspace():
        if cur: words.append([cur, a, ce[k - 1]]); cur = ''
    else:
        if not cur: a = cs[k]
        cur += c
if cur: words.append([cur, a, ce[-1]])
merged = []
for w in words:                      # « ? » ou « : » isolés -> collés au mot précédent
    if not re.search(r'\w', w[0]) and merged: merged[-1][0] += ('\u202f' if w[0][:1] in '?!:;' else '') + w[0]; merged[-1][2] = w[2]
    elif re.search(r'\w', w[0]): merged.append(w)
words = merged
REPL = [('trente-deux', '32')]
HOT = {'troisième', 'guerre', 'mondiale', 'fictif…', 'États-Unis', "l'OTAN", '32', 'défense', 'Russie', 'Chine,', "l'Ukraine", 'guerre.', 'Pologne',
       "l'Allemagne", 'France', 'Royaume-Uni,', 'nucléaires.', 'Taïwan.', 'Japon', 'Corée', 'Sud,', 'Washington…', "l'Inde,", 'chute', 'coupées,', 'sol…',
       'milliards', 'civils', 'Personne', 'gagnerait.', 'diplomatie'}
toks, i = [], 0
low = [w[0].lower() for w in words]
while i < len(words):
    for src, dst in REPL:
        n = len(src.split())
        if ' '.join(low[i:i + n]) == src.lower():
            toks.append([dst, words[i][1], words[i + n - 1][2]]); i += n; break
    else:
        toks.append(words[i]); i += 1
chunks, cur = [], []
for k, t in enumerate(toks):
    cur.append(t)
    nxt = toks[k + 1][0] if k + 1 < len(toks) else ''
    fin = re.search(r'[.?!…:,]$', t[0])
    if fin or (len(cur) >= 3 and not (len(cur) == 3 and re.search(r'[.?!…:,]$', nxt))) or len(cur) >= 4:
        chunks.append(cur); cur = []
if cur: chunks.append(cur)
out = []
for i, c in enumerate(chunks):
    a, b = c[0][1] + OFF, c[-1][2] + OFF
    nxt = chunks[i + 1][0][1] + OFF if i + 1 < len(chunks) else b + 0.6
    out.append({'a': round(a, 3), 'b': round(min(nxt, b + 0.5), 3),
                'words': [{'t': w[0], 'a': round(w[1] + OFF, 3), 'b': round(w[2] + OFF, 3), 'hot': w[0] in HOT or w[0].strip('.,…?:!\u202f').capitalize() in HOT or w[0].strip('.,…?:!\u202f') in HOT} for w in c]})
json.dump(out, open(sys.argv[3], 'w'), ensure_ascii=False, indent=0)
print(len(out), 'sous-titres ;', ' | '.join(' '.join(w['t'] for w in c['words']) for c in out[:12]))

def ts(x):
    ms = int(round(x * 1000)); return f'{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}'
with open(sys.argv[4], 'w', encoding='utf-8') as f:
    for i, c in enumerate(out, 1):
        f.write(f"{i}\n{ts(c['a'])} --> {ts(c['b'])}\n{' '.join(w['t'] for w in c['words'])}\n\n")
