"""Balayage blond blanc / beige / champagne en retouche LOCALE : seuls les pixels des cheveux sont modifiés.
Masque = zone des cheveux (polygone) ∩ pixels sombres de la chevelure, visage/cou/mains/téléphone exclus.
Couleur : racines foncées fondues (root shadow) -> longueurs blond ivoire / beige froid / champagne en mèches,
mèches très claires autour du visage ; la texture et l'ombrage d'origine des cheveux sont conservés.
Tout pixel hors masque est recopié tel quel depuis l'original (vérifié à la fin).
Usage : python balayage.py photo.png sortie.png [masque_debug.png]"""
import sys, cv2, numpy as np

src, out = sys.argv[1], sys.argv[2]
im = cv2.imread(src)
H, W = im.shape[:2]
lab = cv2.cvtColor(im, cv2.COLOR_BGR2LAB).astype(np.float32)
L = lab[..., 0]
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)

# ---------- 1. masque des cheveux ----------
roi = np.zeros((H, W), np.uint8)
hair_poly = np.array([[598, 440], [640, 405], [700, 388], [784, 405], [844, 462], [872, 560], [884, 700], [888, 860], [898, 1010],
                      [893, 1150], [888, 1268], [470, 1268], [470, 1075], [560, 1000], [565, 860], [563, 740],
                      [566, 620], [572, 520]], np.int32)
cv2.fillPoly(roi, [hair_poly], 255)
excl = np.zeros((H, W), np.uint8)
face = np.array([[645, 476], [735, 472], [760, 505], [763, 560], [758, 640], [740, 672], [700, 692], [668, 692],
                 [630, 662], [610, 620], [604, 560], [612, 505]], np.int32)
cv2.fillPoly(excl, [face], 255)
cv2.rectangle(excl, (418, 722), (562, 1008), 255, -1)                                                            # téléphone
cv2.rectangle(excl, (550, 1010), (650, 1070), 255, -1)                                                            # bracelet / poignet
excl = cv2.dilate(excl, np.ones((5, 5), np.uint8))
dark = np.clip((95 - L) / 30, 0, 1)                                       # cheveux bruns foncés vs mur / peau
gy = cv2.GaussianBlur(np.abs(cv2.Sobel(L, cv2.CV_32F, 0, 1, ksize=3)), (0, 0), 4)
smooth = np.clip((30 - gy) / 20, 0, 1)                                       # mèches lisses verticales ≠ carreaux de la chemise
hair = cv2.morphologyEx(dark * smooth, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_RECT, (5, 61)))
hair = np.maximum(hair, dark * (yy < 700))                                  # haut de tête : tout le sombre est cheveu
# pointes à gauche, sous la main : mèches sombres sur la manche claire
ends = cv2.morphologyEx(np.clip((80 - L) / 30, 0, 1), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_RECT, (3, 41)))
hair = np.maximum(hair, ends * (xx < 600) * (yy > 1000))
# grande masse de cheveux à droite : sombre continu (les fines lignes du carreau sont retirées par ouverture)
mass = np.zeros((H, W), np.uint8)
cv2.fillPoly(mass, [np.array([[740, 760], [830, 760], [875, 860], [890, 1010], [888, 1262], [700, 1262], [698, 1000], [712, 880]], np.int32)], 255)
Lv = cv2.GaussianBlur(L, (1, 0), sigmaX=0.1, sigmaY=9)                       # flou vertical : efface les lignes horizontales du carreau
inner = cv2.morphologyEx(np.clip((80 - Lv) / 25, 0, 1), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
inner = cv2.morphologyEx(inner, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_RECT, (3, 31)))
hair = np.maximum(hair, inner * (mass > 0))
# mèches qui descendent devant le cou et derrière la main (sombre lissé verticalement, fondu en bas)
Lv2 = cv2.GaussianBlur(L, (1, 0), sigmaX=0.1, sigmaY=9)
front = cv2.morphologyEx(np.clip((78 - Lv2) / 25, 0, 1), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
hair = np.maximum(hair, front * (xx > 562) * (xx < 760) * np.clip((980 - yy) / 90, 0, 1))
mask = hair * (roi > 0) * (excl == 0)
mask = cv2.GaussianBlur(mask, (0, 0), 1.0) * (roi > 0) * (excl == 0)
if len(sys.argv) > 3: cv2.imwrite(sys.argv[3], (mask * 255).astype(np.uint8))

# ---------- 2. couleur cible ----------
rng = np.random.default_rng(7)
def strands(sx, sy, amp):
    n = rng.normal(0, 1, (H // sy + 2, W // sx + 2)).astype(np.float32)
    n = cv2.resize(n, (W, H), interpolation=cv2.INTER_CUBIC)
    return n / (n.std() + 1e-6) * amp
ribbon = strands(16, 240, 1.0) * 0.7 + strands(7, 160, 1.0) * 0.3             # mèches fines, étirées dans le sens des cheveux
root = np.clip((yy - 465) / 330, 0, 1) ** 1.1                                # 0 = racine, 1 = longueurs (fondu progressif)
root = np.clip(root + 0.18 * np.clip(ribbon, -1, 1) * root * (1 - root) * 4, 0, 1)
# face framing : mèches très claires le long du visage
ff = np.exp(-((xx - 615) / 32) ** 2) + np.exp(-((xx - 790) / 38) ** 2) * (yy > 470)
ff = np.clip(ff, 0, 1) * np.clip((yy - 470) / 120, 0, 1)
shade = cv2.GaussianBlur(L, (0, 0), 25)
shade = np.clip((shade / (np.median(L[mask > 0.5]) + 1e-3)) ** 0.45, 0.72, 1.25)   # ombrage d'origine conservé
detail = L - cv2.GaussianBlur(L, (0, 0), 2.5)
L_len = (166 + 22 * np.clip(ribbon, -1.8, 1.4) + 26 * ff) * shade            # longueurs : mèches de ~150 à ~235
L_root = 58 * shade
# texture des mèches conservée en relatif (les cheveux d'origine sont très sombres : on amplifie leurs variations)
Lt = cv2.GaussianBlur(L, (1, 0), sigmaX=0.1, sigmaY=5)                       # texture le long des mèches uniquement
ratio_v = np.clip(((Lt + 12) / (cv2.GaussianBlur(Lt, (0, 0), 3) + 12)), 0.75, 1.3)
ratio_o = np.clip(((L + 12) / (cv2.GaussianBlur(L, (0, 0), 3) + 12)), 0.75, 1.3)       # texture d'origine (sommet du crâne)
top = np.clip((620 - yy) / 120, 0, 1)
ratio = ratio_o * top + ratio_v * (1 - top)
L_root = np.clip(L * 1.2 + 12, 0, 120)                                       # racines : brun naturel d'origine, reflets conservés
newL = L_root * (1 - root) + L_len * ratio * root
newL = np.clip(newL, 0, 246)
# teintes : mélange ivoire / beige froid / champagne selon les mèches, racines brun chaud
mix = np.clip(0.5 + 0.5 * strands(7, 140, 1.0), 0, 1)
a_len = 128 + 4.0 * mix + 7.0 * (1 - mix) - 1.5 * ff                       # beige froid (a≈+2) <-> champagne (a≈+5)
b_len = 128 + 13.0 * mix + 22.0 * (1 - mix) - 5.0 * ff                     # ivoire (b≈+11) <-> champagne (b≈+19)
a_root, b_root = 128 + 10.0, 128 + 12.0
newA = a_root * (1 - root) + a_len * root
newB = b_root * (1 - root) + b_len * root
# très clair -> moins saturé (évite le jaune poussin)
light = np.clip((newL - 200) / 46, 0, 1)
newB = newB + 7.0 * np.clip((185 - newL) / 50, 0, 1) * root                  # mèches plus foncées : beige doré, pas gris
newA = 128 + (newA - 128) * (1 - 0.5 * light); newB = 128 + (newB - 128) * (1 - 0.45 * light)
res = lab.copy()
m = mask[..., None]
res[..., 0:1] = lab[..., 0:1] * (1 - m) + newL[..., None] * m
res[..., 1:2] = lab[..., 1:2] * (1 - m) + newA[..., None] * m
res[..., 2:3] = lab[..., 2:3] * (1 - m) + newB[..., None] * m
outim = cv2.cvtColor(np.clip(res, 0, 255).astype(np.uint8), cv2.COLOR_LAB2BGR)
# garantie : hors masque, pixels strictement identiques à l'original
outside = mask <= 0
outim[outside] = im[outside]
cv2.imwrite(out, outim)
diff = np.any(outim != im, axis=2)
print('pixels modifiés :', int(diff.sum()), '— dont hors zone cheveux :', int((diff & (roi == 0)).sum()), '— dans le visage :', int((diff & (excl > 0)).sum()))
