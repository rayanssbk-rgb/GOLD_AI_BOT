"""Sous-titres mot à mot (style TikTok) à partir du minutage ElevenLabs.
Chiffres prononcés -> chiffres affichés, mots forts marqués pour être colorés.
Sortie JSON : [{a, b, words:[{t, a, b, hot}]}] dans src/asteroide_captions.json. Usage : python sous_titres.py alignement.json decalage"""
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
REPL = [('soixante-dix mille kilomètres heure…', '70 000 KM/H…'), ('dix kilomètres', '10 KM'), ('deux cents kilomètres', '200 KM'),
        ('soixante-six millions', '66 MILLIONS'), ('trois espèces sur quatre', '3 ESPÈCES SUR 4')]
HOT = {'10 KM', '70 000 KM/H…', 'Impact.', 'Impact\u202f!', 'milliards', "d'Hiroshima.", '200 KM', 'cratère', 'tremble', 'vagues', 'centaines', 'incendies',
       'pire', 'Soleil', "s'effondrent.", 'meurent…', 'dinosaures,', '66 MILLIONS', '3 ESPÈCES SUR 4', 'bonne', 'nouvelle', 'siècle.', '2022,', 'dévier'}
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
for t in toks:
    cur.append(t)
    big = any(c.isdigit() for c in t[0])
    if len(cur) >= 3 or re.search(r'[.?!…:,]$', t[0]) or big:
        chunks.append(cur); cur = []
if cur: chunks.append(cur)
out = []
for i, c in enumerate(chunks):
    a, b = c[0][1] + OFF, c[-1][2] + OFF
    nxt = chunks[i + 1][0][1] + OFF if i + 1 < len(chunks) else b + 0.6
    out.append({'a': round(a, 3), 'b': round(min(nxt, b + 0.5), 3),
                'words': [{'t': w[0], 'a': round(w[1] + OFF, 3), 'b': round(w[2] + OFF, 3), 'hot': w[0] in HOT or w[0].strip('.,…?:!\u202f').capitalize() in HOT or w[0].strip('.,…?:!\u202f') in HOT} for w in c]})
json.dump(out, open('/home/user/GOLD_AI_BOT/le-sommet-3d/src/asteroide_captions.json', 'w'), ensure_ascii=False, indent=0)
print(len(out), 'sous-titres ;', ' | '.join(' '.join(w['t'] for w in c['words']) for c in out[:12]))
