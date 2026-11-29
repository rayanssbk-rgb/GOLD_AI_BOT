"""Amélioration réaliste d'une photo de ciel / lever de soleil (aucun élément ajouté) :
débruitage adaptatif (ombres > ciel), tone-mapping local sans halo (ombres récupérées, ciel préservé),
micro-contraste des nuages, couleurs (vibrance douce, ombres fraîches du matin), netteté sur les contours.
Usage : python ameliorer_photo_v2.py entree.jpg sortie.jpg [compression_ombres=0.78] [eclaircir_premier_plan=0]
"""
import sys, cv2, numpy as np

src, out = sys.argv[1], sys.argv[2]
COMP = float(sys.argv[3]) if len(sys.argv) > 3 else 0.78   # < 1 : ombres plus remontées (0.70 = premier plan plus visible)
im = cv2.imread(src).astype(np.float32) / 255
Y = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)

# 1. débruitage adaptatif : fort dans les ombres compressées, léger dans le ciel
u8 = (im * 255).astype(np.uint8)
strong = cv2.fastNlMeansDenoisingColored(u8, None, 7, 6, 7, 21).astype(np.float32) / 255
light = cv2.fastNlMeansDenoisingColored(u8, None, 2.5, 2.5, 7, 21).astype(np.float32) / 255
m = np.clip((0.35 - cv2.GaussianBlur(Y, (0, 0), 6)) / 0.3, 0, 1)[..., None]
f = strong * m + light * (1 - m)

# 2. tone-mapping local : base lissée (bords préservés) compressée, détails renforcés
Y = cv2.cvtColor(f, cv2.COLOR_BGR2GRAY)
L = np.log(Y + 1e-3)
base = cv2.bilateralFilter(L.astype(np.float32), 0, 0.4, 24)
detail = L - base
bmax = np.percentile(base, 99.5)
# ombres remontées (avec retenue), hautes lumières intactes
newbase = bmax + (base - bmax) * COMP
newL = newbase + detail * 1.22
Y2 = np.exp(newL) - 1e-3
gain = np.clip(Y2 / (Y + 1e-3), 0.6, 2.6)[..., None]
f = np.clip(f * gain, 0, 1)
# premier plan : éclaircissement ciblé des zones sombres (masque doux), le ciel ne bouge pas
SH = float(sys.argv[4]) if len(sys.argv) > 4 else 0.0
if SH > 0:
    yb = cv2.GaussianBlur(cv2.cvtColor(f, cv2.COLOR_BGR2GRAY), (0, 0), 12)
    mk = np.clip((0.22 - yb) / 0.18, 0, 1)[..., None]
    f = f * (1 - mk) + np.power(np.clip(f, 0, 1), 1 / (1 + SH)) * mk
# noirs préservés (pas de rendu « HDR » grisâtre)
f = np.clip((f - 0.012) / (1 - 0.012), 0, 1)

# 3. couleurs
hsv = cv2.cvtColor(f, cv2.COLOR_BGR2HSV)  # float : H 0-360, S 0-1, V 0-1
h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
s = s + 0.22 * s * (1 - s) * 2                                  # vibrance douce
blue = np.exp(-((h - 215) / 30) ** 2); orange = np.exp(-((h - 28) / 18) ** 2); pink = np.exp(-((h - 345) / 20) ** 2)
s = s + 0.05 * blue * s + 0.04 * pink * s
v = v + 0.035 * orange * s * v                                  # lueur du soleil un peu plus lumineuse
hsv[..., 1], hsv[..., 2] = np.clip(s, 0, 1), np.clip(v, 0, 1)
f = cv2.cvtColor(hsv, cv2.COLOR_HSV2BGR)
y = f.mean(axis=2, keepdims=True)
sh = np.clip(1 - y * 2.2, 0, 1) ** 2
f[..., 0:1] += 0.018 * sh; f[..., 2:3] -= 0.008 * sh            # ombres légèrement fraîches (matin)
# courbe douce : un peu de profondeur
f = np.clip(f - 0.025 * np.sin(2 * np.pi * np.clip(f, 0, 1)), 0, 1)

# 4. netteté sur les contours seulement (pas sur le bruit ni le ciel lisse)
g = cv2.GaussianBlur(f, (0, 0), 1.2)
e = cv2.Canny((f * 255).astype(np.uint8), 30, 90).astype(np.float32) / 255
e = np.clip(cv2.GaussianBlur(e, (0, 0), 1.8) * 2.5, 0, 1)[..., None]
f = np.clip(f + (f - g) * (0.25 + 0.75 * e), 0, 1)

cv2.imwrite(out, (f * 255 + 0.5).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 97])
