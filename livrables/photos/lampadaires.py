"""Renforce l'éclairage des lampadaires sur une photo déjà améliorée : halos de lumière au sol autour de chaque
lampadaire, sol du parc éclairé (lumière chaude), petite diffusion autour des têtes de lampadaires.
Les arbres restent sombres (la lumière vient d'en bas), le ciel n'est pas touché.
Usage : python lampadaires.py entree.jpg sortie.jpg x1,y1 [x2,y2 ...]   (positions des têtes de lampadaires)
"""
import sys, cv2, numpy as np

src, out = sys.argv[1], sys.argv[2]
lamps = [tuple(map(int, p.split(','))) for p in sys.argv[3:]]
f = cv2.imread(src).astype(np.float32) / 255
H, W = f.shape[:2]
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
warm = np.array([0.62, 0.86, 1.0], np.float32)  # BGR : lumière chaude ~3000 K

# 1. sol du parc : zones basses, plutôt claires et chaudes par rapport aux alentours (pas les feuillages)
Y = cv2.cvtColor(f, cv2.COLOR_BGR2GRAY)
hsv = cv2.cvtColor(f, cv2.COLOR_BGR2HSV)
ground = ((hsv[..., 0] > 25) & (hsv[..., 0] < 75)).astype(np.float32)          # jaune / ocre
ground *= np.clip((yy - 1380) / 60, 0, 1)                                       # bas de l'image
rel = Y / (cv2.GaussianBlur(Y, (0, 0), 25) + 1e-3)
ground *= np.clip((rel - 0.7) / 0.5, 0, 1)
ground = cv2.GaussianBlur(ground, (0, 0), 3)

# 2. flaques de lumière sous chaque lampadaire (ellipse aplatie au sol, décroissance douce)
pool = np.zeros((H, W), np.float32)
for x, y in lamps:
    gy = y + 120                                                                # pied du lampadaire / sol
    d = ((xx - x) / 420) ** 2 + ((yy - gy) / 110) ** 2
    pool += np.exp(-d * 1.6) * (yy > y)
light = np.clip(0.55 * ground + 0.9 * pool * np.clip(ground * 1.5 + 0.35, 0, 1), 0, 1.6)[..., None]
f = f * (1 + 1.35 * light * warm)

# 3. diffusion douce autour des têtes de lampadaires
glow = np.zeros((H, W), np.float32)
for x, y in lamps:
    glow += np.exp(-(((xx - x) ** 2 + (yy - y) ** 2) / (2 * 9 ** 2))) * 0.9 + np.exp(-(((xx - x) ** 2 + (yy - y) ** 2) / (2 * 40 ** 2))) * 0.12
f = f + glow[..., None] * warm * 0.55

# compression douce des hautes lumières pour ne rien brûler
f = np.where(f > 0.85, 0.85 + (1 - np.exp(-(f - 0.85) / 0.15)) * 0.15, f)
cv2.imwrite(out, (np.clip(f, 0, 1) * 255 + 0.5).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 97])
