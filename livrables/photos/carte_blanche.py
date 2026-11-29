"""Version artistique « rêve d'aube » (assumée non réaliste) :
étalonnage cinéma, rayons de soleil, étoiles qui s'effacent vers l'horizon, étoile filante,
vol d'oiseaux face au soleil, bloom sur les lumières, vignettage et grain argentique.
(La grande lune est ajoutée ensuite avec croissant_lune.py.)
Usage : python carte_blanche.py entree.jpg sortie.jpg soleil_x soleil_y
"""
import sys, cv2, numpy as np

src, out = sys.argv[1], sys.argv[2]
SX, SY = float(sys.argv[3]), float(sys.argv[4])
f = cv2.imread(src).astype(np.float32) / 255
H, W = f.shape[:2]
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
rng = np.random.default_rng(2026)
Y = cv2.cvtColor(f.astype(np.float32), cv2.COLOR_BGR2GRAY)
sky = np.clip((cv2.GaussianBlur(Y, (0, 0), 8) - 0.18) / 0.12, 0, 1) * np.clip((985 - yy) / 40, 0, 1)  # ciel, pas les toits

# 1. étalonnage cinéma : ciel haut bleu nuit profond, nuages magenta, horizon or
hsv = cv2.cvtColor(f.astype(np.float32), cv2.COLOR_BGR2HSV)
h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
top = np.clip(1 - yy / 620, 0, 1)
blue = np.exp(-((h - 215) / 30) ** 2)
s = s + 0.35 * s * (1 - s) * 2 + 0.18 * blue * top
v = v * (1 - 0.38 * top ** 1.3 * blue)
warm = np.exp(-((h - 25) / 20) ** 2); pink = np.exp(-(((h - 335 + 180) % 360 - 180) / 28) ** 2)
s = s + 0.12 * (warm + pink) * (1 - s)
h = h + 10 * pink * np.clip(1 - s, 0, 1)                    # roses tirés vers le magenta
hsv[..., 0], hsv[..., 1], hsv[..., 2] = h % 360, np.clip(s, 0, 1), np.clip(v, 0, 1)
f = cv2.cvtColor(hsv, cv2.COLOR_HSV2BGR)

# 2. étoiles : nombreuses en haut, disparaissent vers l'horizon, cachées par les nuages
lum = cv2.cvtColor(f.astype(np.float32), cv2.COLOR_BGR2GRAY)
starmask = np.clip(1 - yy / 560, 0, 1) ** 1.6 * sky * np.clip((0.42 - cv2.GaussianBlur(lum, (0, 0), 3)) / 0.15, 0, 1)
stars = np.zeros((H, W), np.float32)
for _ in range(1400):
    x, y = rng.integers(0, W), rng.integers(0, 640)
    stars[y, x] = rng.power(5) * 1.2 if rng.random() < 0.95 else 2.5
stars = cv2.GaussianBlur(stars, (0, 0), 0.7) * 3.2
big = np.zeros((H, W), np.float32)
for _ in range(10):                                         # quelques étoiles plus brillantes avec aigrettes
    x, y = rng.integers(80, W - 80), rng.integers(30, 420)
    cv2.line(big, (x - 14, y), (x + 14, y), 0.35, 1, cv2.LINE_AA); cv2.line(big, (x, y - 14), (x, y + 14), 0.35, 1, cv2.LINE_AA)
    cv2.circle(big, (x, y), 2, 1.0, -1, cv2.LINE_AA)
big = cv2.GaussianBlur(big, (0, 0), 1.0) * 1.6
f = f + ((stars + big) * starmask)[..., None] * np.array([1.0, 0.97, 0.92])

# 3. étoile filante
sf = np.zeros((H, W), np.float32)
x0, y0, x1, y1 = 360, 120, 690, 300
for t in np.linspace(0, 1, 400):
    cv2.circle(sf, (int(x0 + (x1 - x0) * t), int(y0 + (y1 - y0) * t)), 1, float(t ** 2.2), -1, cv2.LINE_AA)
sf = cv2.GaussianBlur(sf, (0, 0), 1.2) * 2.2 + cv2.GaussianBlur(sf, (0, 0), 6) * 1.5
f = f + sf[..., None] * np.array([1.0, 0.95, 0.85]) * starmask.clip(0.5, 1)[..., None]

# 4. rayons de soleil : flou radial des zones brillantes près de l'horizon
bright = np.clip((cv2.cvtColor(f.astype(np.float32), cv2.COLOR_BGR2GRAY) - 0.55) / 0.35, 0, 1) * (yy < 990) * (yy > 600)
acc = np.zeros_like(bright)
for k in range(1, 48):
    sc = 1 + k * 0.022
    M = np.float32([[sc, 0, SX * (1 - sc)], [0, sc, SY * (1 - sc)]])
    acc += cv2.warpAffine(bright, M, (W, H)) * (1 - k / 48)
rays = acc / 24
rays *= (yy < 985)
f = f + (rays ** 1.2 * 0.55)[..., None] * np.array([0.35, 0.72, 1.0])

# 5. soleil qui perce à l'horizon + flare discret
d = np.hypot(xx - SX, (yy - SY) * 1.6)
f = f + (np.exp(-(d / 60) ** 2) * 0.9 + np.exp(-(d / 260) ** 2) * 0.25)[..., None] * np.array([0.45, 0.8, 1.0]) * (yy < 990)[..., None]
for k, (t, r, a) in enumerate([(0.35, 26, 0.10), (0.6, 14, 0.12), (0.9, 40, 0.06)]):   # reflets d'objectif
    cx, cy = SX + (W / 2 - SX) * 2 * t, SY + (H / 2 - SY) * 2 * t
    blob = np.exp(-((xx - cx) ** 2 + (yy - cy) ** 2) / (2 * r ** 2))
    f = f + (blob * a)[..., None] * np.array([1.0, 0.7, 0.4])

# 6. vol d'oiseaux en silhouette, face au soleil
birds = np.zeros((H, W), np.float32)
for i in range(11):
    bx = 980 + i * 52 + rng.integers(-20, 20); by = 690 - i * 18 + rng.integers(-25, 25)
    sz = rng.uniform(7, 13); flap = rng.uniform(0.2, 0.9)
    pts = np.array([[bx - sz, by - sz * flap], [bx - sz * 0.45, by - sz * 0.1], [bx, by + sz * 0.15],
                    [bx + sz * 0.45, by - sz * 0.1], [bx + sz, by - sz * flap]], np.int32)
    cv2.polylines(birds, [pts], False, 1.0, 2, cv2.LINE_AA)
f = f * (1 - cv2.GaussianBlur(birds, (0, 0), 0.6)[..., None] * 0.85)

# 7. lampadaires plus magiques (halo + aigrettes)
for lx, ly in [(1160, 1362), (368, 1446)]:
    g = np.exp(-((xx - lx) ** 2 + (yy - ly) ** 2) / (2 * 30 ** 2)) * 0.5 + np.exp(-((xx - lx) ** 2 + (yy - ly) ** 2) / (2 * 120 ** 2)) * 0.12
    st = np.zeros((H, W), np.float32)
    cv2.line(st, (lx - 70, ly), (lx + 70, ly), 0.5, 1, cv2.LINE_AA); cv2.line(st, (lx, ly - 70), (lx, ly + 70), 0.5, 1, cv2.LINE_AA)
    f = f + (g + cv2.GaussianBlur(st, (0, 0), 1.2) * np.exp(-np.hypot(xx - lx, yy - ly) / 40))[..., None] * np.array([0.55, 0.85, 1.0])

# 8. bloom général, vignettage, grain argentique
L = cv2.cvtColor(np.clip(f, 0, 1).astype(np.float32), cv2.COLOR_BGR2GRAY)
bl = cv2.GaussianBlur((np.clip(f, 0, 1) * np.clip((L - 0.6) / 0.4, 0, 1)[..., None]).astype(np.float32), (0, 0), 18)
f = f + bl * 0.45
vig = 1 - 0.38 * (np.hypot((xx - W / 2) / (W / 2), (yy - H / 2) / (H / 2)) / 1.414) ** 2.2
f = f * vig[..., None]
f = np.where(f > 0.9, 0.9 + (1 - np.exp(-(f - 0.9) / 0.1)) * 0.1, f)
f = f + rng.normal(0, 0.012, (H, W)).astype(np.float32)[..., None]
cv2.imwrite(out, (np.clip(f, 0, 1) * 255 + 0.5).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 97])
