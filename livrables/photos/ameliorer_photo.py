import cv2, numpy as np, sys
src, out = sys.argv[1], sys.argv[2]  # usage : python ameliorer_photo.py entree.jpg sortie.jpg
im = cv2.imread(src)
# 1. débruitage doux (surtout ombres / arbres)
den = cv2.fastNlMeansDenoisingColored(im, None, 3, 3, 7, 21)
f = den.astype(np.float32) / 255
# 2. contraste local doux sur la luminance
lab = cv2.cvtColor(den, cv2.COLOR_BGR2LAB)
L = lab[..., 0]
cl = cv2.createCLAHE(clipLimit=1.6, tileGridSize=(8, 14)).apply(L)
lab[..., 0] = cv2.addWeighted(L, 0.55, cl, 0.45, 0)
f = cv2.cvtColor(lab, cv2.COLOR_LAB2BGR).astype(np.float32) / 255
# 3. ombres légèrement relevées, hautes lumières protégées
y = f.mean(axis=2, keepdims=True)
lift = 0.06 * (1 - y) ** 3 * (y > 0.04)
f = np.clip(f * (1 + lift / (y + 0.05)), 0, 1)
# légère courbe en S pour garder la profondeur du soir
f = np.clip(f + 0.04 * np.sin(2 * np.pi * f) * -0.5, 0, 1)
# 4. vibrance : renforce surtout les couleurs peu saturées
hsv = cv2.cvtColor((f * 255).astype(np.uint8), cv2.COLOR_BGR2HSV).astype(np.float32)
s = hsv[..., 1] / 255
hsv[..., 1] = np.clip(s + 0.18 * s * (1 - s) * 2, 0, 1) * 255
f = cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2BGR).astype(np.float32) / 255
# 4b. lumière du matin : ombres légèrement plus fraîches, hautes lumières chaudes et claires, un peu d'air
y = f.mean(axis=2, keepdims=True)
sh = (1 - y) ** 2
f[..., 0] += 0.025 * sh[..., 0]          # bleu dans les ombres
f[..., 2] -= 0.012 * sh[..., 0]          # moins de rouge dans les ombres
f = np.clip(f * 1.04 + 0.01, 0, 1)       # exposition +
# 5. netteté fine (masque de contours, sans accentuer le bruit)
g = cv2.GaussianBlur(f, (0, 0), 1.1)
edges = cv2.Canny((f * 255).astype(np.uint8), 40, 120).astype(np.float32) / 255
edges = cv2.GaussianBlur(edges, (0, 0), 2)[..., None].clip(0, 1) * 1.5
f = np.clip(f + (f - g) * (0.35 + 0.6 * edges.clip(0, 1)), 0, 1)
cv2.imwrite(out, (f * 255 + 0.5).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 96])
