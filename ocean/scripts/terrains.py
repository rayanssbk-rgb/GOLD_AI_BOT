"""Terrains 3D (dorsale médio-atlantique, Hawaï, fosse des Mariannes) découpés dans la profondeur ETOPO1 calculée par textures.py,
suréchantillonnés + détail fractal. Sortie : src/ocean_terrains.json (hauteurs en mètres, grille N x N)."""
import json, sys, numpy as np
from PIL import Image
d = np.load(sys.argv[1]); H, W = d.shape; N = 200
rng = np.random.default_rng(3)
def crop(lat0, lat1, lon0, lon1):
    y0, y1 = (90 - lat1) / 180 * H, (90 - lat0) / 180 * H; x0, x1 = (lon0 + 180) / 360 * W, (lon1 + 180) / 360 * W
    sub = d[int(y0) - 2:int(y1) + 3, int(x0) - 2:int(x1) + 3]
    im = Image.fromarray(sub.astype(np.float32), 'F').resize((N, N), Image.BICUBIC, box=(2, 2, sub.shape[1] - 3, sub.shape[0] - 3))
    return -np.asarray(im, float)            # hauteur (négative sous le niveau de la mer)
def fbm(amp, oct=6, base=6):
    out = np.zeros((N, N))
    for o in range(oct):
        n = base * 2 ** o; g = rng.normal(0, 1, (n + 1, n + 1))
        out += np.asarray(Image.fromarray(g.astype(np.float32), 'F').resize((N, N), Image.BICUBIC)) * amp / 1.9 ** o
    return out
T = {}
# dorsale : vallée du rift et failles transformantes
h = crop(29, 35, -44, -37); T['dorsale'] = dict(h=h + fbm(160), km=640)
# Hawaï : fond marin + Grande Île (Mauna Kea 4 207 m, Mauna Loa 4 169 m au-dessus de la mer)
h = crop(17.4, 21.4, -157.4, -153.4); lat = np.linspace(21.4, 17.4, N)[:, None]; lon = np.linspace(-157.4, -153.4, N)[None, :]
# volcans boucliers : partent du fond (~ -5 400 m) ; rayon au niveau de la mer ~ 0,6 degré
for (la, lo, z, sg) in [(19.82, -155.47, 4207, 0.85), (19.48, -155.60, 4169, 0.95), (19.69, -155.87, 2521, 0.45), (20.05, -155.75, 1670, 0.4), (20.71, -156.25, 3055, 0.5), (21.1, -156.9, 1500, 0.35)]:
    r = np.sqrt((lat - la) ** 2 + ((lon - lo) * 0.94) ** 2)
    h = np.maximum(h, -5400 + (z + 5400) * np.exp(-(r / sg) ** 1.5))
T['hawaii'] = dict(h=h + fbm(120), km=420)
# fosse des Mariannes
h = crop(9.5, 13.5, 140.5, 144.5); T['fosse'] = dict(h=h + fbm(180), km=440)
for k, v in T.items():
    print(k, round(v['h'].min()), round(v['h'].max()))
    v['h'] = np.round(v['h']).astype(int).ravel().tolist(); v['n'] = N
json.dump(T, open('/home/user/GOLD_AI_BOT/le-sommet-3d/src/ocean_terrains.json', 'w'), separators=(',', ':'))
