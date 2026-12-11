"""Textures du globe pour « l'océan disparaît », dérivées de l'image ETOPO1 (relief + bathymétrie, NOAA) du paquet basemap-data
et de la Blue Marble (NASA) du même paquet.
Sorties (public/ocean) : profondeur.png (profondeur encodée en racine carrée, 0 = terre), fond.jpg (fond marin à sec, ombré), jour.jpg.
Usage : python textures.py dossier_basemap_data"""
import sys, os, numpy as np
from PIL import Image
SRC = sys.argv[1]; OUT = '/home/user/GOLD_AI_BOT/le-sommet-3d/public/ocean'; W, H = 4096, 2048
a = np.asarray(Image.open(os.path.join(SRC, 'etopo1.jpg')).convert('RGB').resize((W, H), Image.LANCZOS)).astype(float) + 0.5
R, G, B = a[..., 0], a[..., 1], a[..., 2]
ocean = (B - R > 35) & (B >= G - 5)
gb, rb = np.clip(G / B, 0, 1), np.clip(R / B, 0, 1)
d = np.interp(gb, [0, 0.08, 0.3, 0.45, 0.6, 0.72, 0.85, 1.0], [10800, 8000, 5700, 5000, 4200, 3000, 1500, 400])
shelf = np.interp(rb, [0.25, 0.45, 0.6, 0.8], [1500, 200, 90, 15])
d = np.where(rb > 0.25, np.minimum(d, shelf), d)
d = np.where(ocean, d, 0.0)
def blur(x, r):
    for ax in (0, 1):
        c = np.cumsum(np.pad(x, [(r + 1, r) if i == ax else (0, 0) for i in range(2)], mode='edge'), axis=ax)
        x = (np.take(c, range(2 * r + 1, c.shape[ax]), axis=ax) - np.take(c, range(0, c.shape[ax] - 2 * r - 1), axis=ax)) / (2 * r + 1)
    return x
d = np.where(ocean, blur(d, 2), 0); d = np.where(ocean, np.maximum(d, 2), 0)
Image.fromarray((np.sqrt(d / 11000) * 255).clip(0, 255).astype(np.uint8)).save(os.path.join(OUT, 'profondeur.png'))
# fond marin : couleur selon la profondeur x ombrage (relief calculé + détail de l'image d'origine)
h = -blur(d, 1)
gy, gx = np.gradient(h); sh = np.clip(0.75 + (gx * -0.7 + gy * -0.7) / 180, 0.35, 1.35)
L = a.mean(-1); det = np.clip(L / (blur(L, 6) + 1), 0.7, 1.3)
stops = [0, 150, 1500, 4000, 6500, 11000]
cols = np.array([[205, 186, 145], [178, 158, 120], [140, 120, 98], [112, 96, 84], [86, 74, 68], [52, 46, 44]], float)
fc = np.stack([np.interp(d, stops, cols[:, k]) for k in range(3)], -1) * (sh * det)[..., None]
bm = np.asarray(Image.open(os.path.join(SRC, 'bmng.jpg')).convert('RGB').resize((W, H), Image.LANCZOS)).astype(float)
fc = np.where(ocean[..., None], fc, bm)
Image.fromarray(fc.clip(0, 255).astype(np.uint8)).save(os.path.join(OUT, 'fond.jpg'), quality=92)
Image.fromarray(bm.astype(np.uint8)).save(os.path.join(OUT, 'jour.jpg'), quality=92)
np.save('/tmp/claude-0/-home-user-GOLD-AI-BOT/a1f23170-431e-500f-ba22-1623011a54a1/scratchpad/bathy/prof.npy', d.astype(np.float32))
print('ok', d.max(), (d > 0).mean())
