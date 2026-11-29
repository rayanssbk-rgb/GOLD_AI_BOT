"""Étalonnage couleur réaliste « lever de soleil » : vibrance, bleu du ciel plus profond en haut,
oranges/roses du lever un peu plus riches près de l'horizon, ombres légèrement teal, hautes lumières dorées.
Usage : python couleurs.py entree.jpg sortie.jpg [force=1.0]
"""
import sys, cv2, numpy as np

src, out = sys.argv[1], sys.argv[2]
k = float(sys.argv[3]) if len(sys.argv) > 3 else 1.0
f = cv2.imread(src).astype(np.float32) / 255
H, W = f.shape[:2]
yy = np.mgrid[0:H, 0:W][0].astype(np.float32) / H

hsv = cv2.cvtColor(f, cv2.COLOR_BGR2HSV)
h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
blue = np.exp(-((h - 215) / 28) ** 2)
orange = np.exp(-((h - 25) / 16) ** 2)
pink = np.exp(-(((h - 340 + 180) % 360 - 180) / 22) ** 2)
s = s + k * 0.16 * s * (1 - s) * 2                         # vibrance douce
top = np.clip(1 - yy / 0.45, 0, 1)                           # haut du ciel
s = s + k * 0.07 * blue * top * s                            # bleu plus profond en haut
v = v - k * 0.03 * blue * top * v
s = s + k * 0.06 * (orange + pink) * s * (1 - s)             # oranges / roses du lever
v = v + k * 0.03 * (orange + 0.6 * pink) * v * (yy < 0.7)
hsv[..., 1], hsv[..., 2] = np.clip(s, 0, 1), np.clip(v, 0, 1)
f = cv2.cvtColor(hsv, cv2.COLOR_HSV2BGR)

# split-toning discret : ombres teal, hautes lumières dorées
y = f.mean(axis=2, keepdims=True)
sh, hi = np.clip(1 - y / 0.35, 0, 1) ** 1.5, np.clip((y - 0.55) / 0.45, 0, 1)
f += k * (sh * np.array([0.018, 0.010, -0.010]) + hi * np.array([-0.020, 0.004, 0.018]))
# lueur dorée très légère au-dessus de l'horizon
band = np.exp(-((yy - 0.6) / 0.08) ** 2)[..., None]
f = f + k * 0.03 * band * np.array([0.0, 0.35, 0.9]) * np.clip(y * 1.6, 0, 1)

cv2.imwrite(out, (np.clip(f, 0, 1) * 255 + 0.5).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 97])
