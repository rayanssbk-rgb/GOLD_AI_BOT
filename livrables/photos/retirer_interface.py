"""Retire l'interface d'une capture de story (bandes noires + textes/stickers blancs à contour noir)
en reconstruisant le décor derrière (inpainting), puis améliore la qualité (débruitage, contraste local,
couleurs, netteté). Usage : python retirer_interface.py capture.png sortie.jpg y0 y1 x0,y0,x1,y1 [x0,y0,x1,y1 ...]
(y0/y1 = lignes de l'image utile ; boîtes = zones des stickers à effacer, en pixels de la capture)
Option : patch=x0,y0,x1,y1  zone(s) de sol propre (répétable) dont la texture reconstruit le sol.
Option : ligne=x1,y1,x2,y2,ep  sépare deux zones (ex. sol / mur) : chaque côté est rempli avec ses propres
couleurs, puis la ligne (plinthe, arête) est redessinée avec la couleur relevée hors du masque."""
import sys, cv2, numpy as np

src, out, Y0, Y1 = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
boxes = [tuple(map(int, b.split(','))) for b in sys.argv[5:] if not b.startswith(('ligne=', 'patch='))]
lines = [tuple(map(float, b[6:].split(','))) for b in sys.argv[5:] if b.startswith('ligne=')]
PATCH = [tuple(map(int, b[6:].split(','))) for b in sys.argv[5:] if b.startswith('patch=')]
im = cv2.imread(src)
H, W = im.shape[:2]
# 1. masque : lettres blanches + leur contour noir (dans les boîtes des stickers uniquement)
mask = np.zeros((H, W), np.uint8)
for x0, y0, x1, y1 in boxes:
    roi = im[y0:y1, x0:x1].astype(int)
    white = ((roi.min(axis=2) > 222) & (np.ptp(roi, axis=2) < 28)).astype(np.uint8) * 255
    white = cv2.morphologyEx(white, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
    near = cv2.dilate(white, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (71, 71)))   # zone du contour épais
    dark = (roi.max(axis=2) < 80).astype(np.uint8) * 255
    m = cv2.bitwise_or(cv2.bitwise_and(near, dark), cv2.dilate(white, np.ones((5, 5), np.uint8)))
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (41, 41)))
    m = cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (45, 45)))     # + ombre portée du sticker
    sh = np.zeros_like(m); sh[14:, 10:] = m[:-14, :-10]                           # ombre décalée vers le bas-droite
    m = np.maximum(m, sh)
    mask[y0:y1, x0:x1] = np.maximum(mask[y0:y1, x0:x1], m)
# 2. reconstruction du décor
img = im[Y0:Y1].copy(); mk = mask[Y0:Y1].copy()
# remplissage par zones : moyenne pondérée des pixels valides du même côté de chaque ligne
hh, ww = img.shape[:2]
yy, xx = np.mgrid[0:hh, 0:ww].astype(np.float32)
side = np.zeros((hh, ww), np.int32)
for i, (x1, y1, x2, y2, ep) in enumerate(lines):
    y1 -= Y0; y2 -= Y0
    side += ((xx - x1) * (y2 - y1) - (yy - y1) * (x2 - x1) > 0).astype(np.int32) << i
lum = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
valid = (mk == 0) & (lum > 95)                       # pas les zones sombres (chaussures, restes de contour)
res = img.astype(np.float32).copy()
for sd in np.unique(side[mk > 0]):
    w = (valid & (side == sd)).astype(np.float32)
    acc = np.zeros_like(res)
    wsum = np.zeros((hh, ww), np.float32)
    for sig, k in ((12, 1.0), (40, 0.35), (110, 0.12)):      # plusieurs échelles : détails proches + fond
        wsum += k * cv2.GaussianBlur(w, (0, 0), sig)
        acc += k * cv2.GaussianBlur(res * w[..., None], (0, 0), sig)
    fill = acc / (wsum[..., None] + 1e-6)
    sel = (mk > 0) & (side == sd)
    res[sel] = fill[sel]
# lignes redessinées (plinthe / arête) avec la couleur relevée juste hors du masque
for (x1, y1, x2, y2, ep) in lines:
    y1 -= Y0; y2 -= Y0
    n = int(np.hypot(x2 - x1, y2 - y1))
    pts = [(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t) for t in np.linspace(0, 1, n)]
    cols = [img[int(py), int(px)] for px, py in pts if 0 <= int(py) < hh and 0 <= int(px) < ww and mk[int(py), int(px)] == 0 and lum[int(py), int(px)] < 150]
    if not cols: continue
    col = np.median(np.array(cols), axis=0).astype(float)
    layer = np.zeros((hh, ww), np.float32)
    cv2.line(layer, (int(x1), int(y1)), (int(x2), int(y2)), 1.0, max(1, int(ep)), cv2.LINE_AA)
    layer = cv2.GaussianBlur(layer, (0, 0), 1.0) * (mk > 0)
    res = res * (1 - layer[..., None]) + col * layer[..., None]
# texture : marbre (veines allongées dans le sens des dalles) côté sol, grain fin côté mur
rng = np.random.default_rng(5)
def streaks(angle, amp, sig_long, sig_short):
    n = rng.normal(0, 1, (hh, ww)).astype(np.float32)
    k = np.zeros((61, 61), np.float32)
    c, s_ = np.cos(angle), np.sin(angle)
    for t in np.linspace(-30, 30, 121):
        k[int(30 + t * s_), int(30 + t * c)] += np.exp(-(t / sig_long) ** 2)
    k /= k.sum()
    n = cv2.filter2D(cv2.GaussianBlur(n, (0, 0), sig_short), -1, k)
    return n / (n.std() + 1e-6) * amp
lum_f = cv2.cvtColor(res.astype(np.uint8), cv2.COLOR_BGR2GRAY)
floor_side = side == side[int(2200 - Y0), 300] if len(lines) else np.ones((hh, ww), bool)
tex_f = streaks(np.deg2rad(112), 3.2, 22, 1.6) + streaks(np.deg2rad(112), 1.6, 10, 0.7) + rng.normal(0, 1.4, (hh, ww)).astype(np.float32)
tex_w = cv2.GaussianBlur(rng.normal(0, 1, (hh, ww)).astype(np.float32), (0, 0), 0.8) * 2.2
tex = np.where(floor_side, tex_f, tex_w)
res = res + tex[..., None] * (mk > 0)[..., None]
# sol : vrai marbre recopié (zone propre de la photo) puis fondu (Poisson) pour raccorder la lumière
if len(lines) and PATCH:
    # plusieurs zones de marbre propres, morceaux posés au hasard (sans miroir) avec raccords fondus
    srcs = [img[q[1] - Y0:q[3] - Y0, q[0]:q[2]].astype(np.float32) for q in PATCH]
    py0 = min(q[1] for q in PATCH) - Y0
    T, OV = 120, 32                                          # taille d'un morceau, recouvrement fondu
    acc = np.zeros((hh, ww, 3), np.float32); wacc = np.zeros((hh, ww), np.float32)
    ramp = np.minimum(np.minimum(np.arange(T) + 1, T - np.arange(T)) / OV, 1).astype(np.float32)
    wt = np.outer(ramp, ramp)
    r2 = np.random.default_rng(9)
    for ty in range(-OV, hh, T - OV):
        for tx in range(-OV, ww, T - OV):
            sp = srcs[r2.integers(len(srcs))]
            oy, ox = r2.integers(0, sp.shape[0] - T + 1), r2.integers(0, sp.shape[1] - T + 1)
            tile = sp[oy:oy + T, ox:ox + T]
            y0_, x0_ = max(ty, 0), max(tx, 0); y1_, x1_ = min(ty + T, hh), min(tx + T, ww)
            if y1_ <= y0_ or x1_ <= x0_: continue
            tt = tile[y0_ - ty:y1_ - ty, x0_ - tx:x1_ - tx]
            # chaque morceau ramené à sa propre moyenne -> on ne garde que le détail
            tt = tt - tt.mean(axis=(0, 1))
            ww_ = wt[y0_ - ty:y1_ - ty, x0_ - tx:x1_ - tx]
            acc[y0_:y1_, x0_:x1_] += tt * ww_[..., None]; wacc[y0_:y1_, x0_:x1_] += ww_
    canvas = acc / (wacc[..., None] + 1e-6)
    near_patch = np.zeros((hh, ww), bool); near_patch[max(0, py0 - 400):, :] = True   # seulement le sticker du bas (sol)
    fm = (((mk > 0) & floor_side & near_patch) * 255).astype(np.uint8)
    fm = cv2.dilate(fm, np.ones((5, 5), np.uint8))
    # détail du vrai marbre (hautes fréquences) posé sur la lumière du remplissage lisse (basses fréquences)
    cf = canvas.astype(np.float32)
    smooth = res - tex[..., None] * (mk > 0)[..., None]                 # remplissage lisse, sans la fausse texture
    detail = (cf - cv2.GaussianBlur(cf, (0, 0), 18)) * 1.1
    marble = cv2.GaussianBlur(smooth, (0, 0), 6) + detail
    res = np.where((fm > 0)[..., None], marble, res)
# raccord fondu : la retouche se mélange à l'original sur ~14 px en bord de zone
a = np.clip(cv2.distanceTransform((mk > 0).astype(np.uint8), cv2.DIST_L2, 5) / 14, 0, 1)[..., None]
res = img * (1 - a) + res * a
res = np.clip(res, 0, 255).astype(np.uint8)
cv2.imwrite(out.replace('.jpg', '_masque.png'), mk)
# 3. amélioration qualité
f = cv2.fastNlMeansDenoisingColored(res, None, 3, 3, 7, 21)
lab = cv2.cvtColor(f, cv2.COLOR_BGR2LAB)
L = lab[..., 0]
lab[..., 0] = cv2.addWeighted(L, 0.6, cv2.createCLAHE(clipLimit=1.5, tileGridSize=(6, 10)).apply(L), 0.4, 0)
f = cv2.cvtColor(lab, cv2.COLOR_LAB2BGR).astype(np.float32) / 255
hsv = cv2.cvtColor(f, cv2.COLOR_BGR2HSV); s = hsv[..., 1]
hsv[..., 1] = np.clip(s + 0.12 * s * (1 - s) * 2, 0, 1)
f = cv2.cvtColor(hsv, cv2.COLOR_HSV2BGR)
f = np.clip(f - 0.02 * np.sin(2 * np.pi * f), 0, 1)                               # un peu de profondeur
g = cv2.GaussianBlur(f, (0, 0), 1.1)
e = cv2.Canny((f * 255).astype(np.uint8), 30, 90).astype(np.float32) / 255
e = np.clip(cv2.GaussianBlur(e, (0, 0), 1.5) * 2.5, 0, 1)[..., None]
f = np.clip(f + (f - g) * (0.3 + 0.7 * e), 0, 1)
cv2.imwrite(out, (f * 255 + 0.5).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 96])
