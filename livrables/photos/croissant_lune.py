"""Ajoute un fin croissant de lune réaliste (lune décroissante du matin) dans le ciel.
Le côté éclairé est tourné vers le soleil (sous l'horizon), lumière cendrée très faible sur la partie sombre,
léger halo atmosphérique, grain assorti à la photo.
Usage : python croissant_lune.py entree.jpg sortie.jpg x y rayon soleil_x soleil_y [epaisseur=0.18] [lumiere_cendree=0.04] [rotation_taches=25]
"""
import sys, cv2, numpy as np

src, out = sys.argv[1], sys.argv[2]
cx, cy, R, sx, sy = map(float, sys.argv[3:8])
thick = float(sys.argv[8]) if len(sys.argv) > 8 else 0.18
EARTH = float(sys.argv[9]) if len(sys.argv) > 9 else 0.04
f = cv2.imread(src).astype(np.float32) / 255
SS = 8                                    # sur-échantillonnage pour des bords propres
pad = int(min(R * 6, cx, cy, f.shape[1] - cx, f.shape[0] - cy)) - 1
x0, y0 = int(cx) - pad, int(cy) - pad
n = 2 * pad
yy, xx = (np.mgrid[0:n * SS, 0:n * SS].astype(np.float32) + 0.5) / SS
xx += x0; yy += y0
d = np.array([sx - cx, sy - cy], np.float32); d /= np.linalg.norm(d)
r = np.hypot(xx - cx, yy - cy)
disc = (r <= R).astype(np.float32)
# disque d'ombre décalé à l'opposé du soleil -> croissant tourné vers le soleil
off = 2 * R * thick
shadow = (np.hypot(xx - (cx - d[0] * off), yy - (cy - d[1] * off)) <= R * 1.02).astype(np.float32)
lit = disc * (1 - shadow)
# taches de la lune (mers lunaires), placées comme sur la vraie face visible, légèrement tournées
ROT = np.deg2rad(float(sys.argv[10]) if len(sys.argv) > 10 else 25)
u0, v0 = (xx - cx) / R, -(yy - cy) / R
u = u0 * np.cos(ROT) - v0 * np.sin(ROT); v = u0 * np.sin(ROT) + v0 * np.cos(ROT)
MERS = [(0.68, 0.30, 0.12, 0.10), (0.38, 0.13, 0.19, 0.16), (0.27, 0.42, 0.14, 0.13), (-0.25, 0.55, 0.26, 0.19),
        (-0.62, 0.12, 0.28, 0.45), (-0.20, -0.35, 0.18, 0.15), (0.60, -0.08, 0.11, 0.18), (0.45, -0.27, 0.08, 0.08),
        (-0.55, -0.42, 0.09, 0.09), (0.05, 0.76, 0.42, 0.06), (0.05, 0.25, 0.10, 0.08)]
mare = np.zeros_like(u)
for mx, my, ax, ay in MERS:
    mare = np.maximum(mare, np.exp(-(((u - mx) / ax) ** 2 + ((v - my) / ay) ** 2) ** 1.6))
rng = np.random.default_rng(11)
tex = cv2.resize(rng.normal(0, 1, (48, 48)).astype(np.float32), u.shape[::-1], interpolation=cv2.INTER_CUBIC)
tex2 = cv2.resize(rng.normal(0, 1, (160, 160)).astype(np.float32), u.shape[::-1], interpolation=cv2.INTER_CUBIC)
mare = np.clip(mare * (0.85 + 0.25 * tex), 0, 1)
albedo = 1 - 0.62 * mare + 0.05 * tex2
albedo += 0.25 * np.exp(-(((u + 0.15) / 0.05) ** 2 + ((v + 0.70) / 0.05) ** 2))   # cratère Tycho, très clair
# assombrissement centre-bord (limbe) et légère texture
mu = np.sqrt(np.clip(1 - (r / R) ** 2, 0, 1))
lit *= (0.75 + 0.25 * mu) * albedo
earth = disc * shadow * EARTH * albedo            # lumière cendrée : partie sombre à peine visible
def down(a):
    return cv2.resize(a, (n, n), interpolation=cv2.INTER_AREA)
lit, earth, disc_s = down(lit), down(earth), down(disc)
# couleur : blanc légèrement chaud (lune basse, à l'aube)
moon = np.array([0.86, 0.95, 1.0], np.float32)
roi = f[y0:y0 + n, x0:x0 + n]
sky = roi.copy()
# la partie sombre masque un peu les étoiles/ciel derrière (le disque est opaque mais à peine plus clair que le ciel)
roi = roi + earth[..., None] * np.array([0.95, 0.93, 0.9], np.float32)  # gris légèrement bleuté
roi = roi + lit[..., None] * moon * 0.95
# halo atmosphérique doux
glow = cv2.GaussianBlur(lit, (0, 0), R * 0.9) * 0.35 + cv2.GaussianBlur(lit, (0, 0), R * 3) * 0.12
roi = roi + glow[..., None] * moon * 0.6
# léger flou optique + grain assorti à la photo
roi = cv2.GaussianBlur(roi, (0, 0), 0.6)
noise = np.random.default_rng(3).normal(0, 0.006, roi.shape[:2]).astype(np.float32)[..., None]
m = np.clip(cv2.GaussianBlur(lit, (0, 0), 2) * 3, 0, 1)[..., None]
roi = roi + noise * m
f[y0:y0 + n, x0:x0 + n] = np.clip(roi, 0, 1)
cv2.imwrite(out, (f * 255 + 0.5).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 97])
