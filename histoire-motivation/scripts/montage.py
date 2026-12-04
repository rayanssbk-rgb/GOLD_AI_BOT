"""Montage image de l'histoire (34,5 s, 1080x1920, 30 i/s), sans sous-titres.
Plans : allée PS2 à l'aube -> lever de soleil + lune -> les gens près du van -> la voiture bleu glace
(phares, roulage, roue, accélération) -> retour dans l'allée -> ciel du rêve. Fondus, lent zoom sur les photos,
grain et vignettage communs pour unifier les sources.
Usage : python montage.py marche.mp4 voiture.mp4 photo_lune.jpg photo_reve.jpg sortie_sans_son.mp4"""
import sys, subprocess, cv2, numpy as np

MARCHE, VOITURE, LUNE, REVE, OUT = sys.argv[1:6]
FPS, DUR, W, H = 30, 34.5, 1080, 1920


class Clip:
    def __init__(self, path):
        self.cap = cv2.VideoCapture(path); self.fps = self.cap.get(cv2.CAP_PROP_FPS); self.cache = {}
    def at(self, t):
        i = max(0, int(round(t * self.fps)))
        if i not in self.cache:
            self.cap.set(cv2.CAP_PROP_POS_FRAMES, i); ok, f = self.cap.read()
            if not ok: f = np.zeros((H, W, 3), np.uint8)
            if len(self.cache) > 90: self.cache.clear()
            self.cache[i] = cv2.resize(f, (W, H)) if f.shape[:2] != (H, W) else f
        return self.cache[i]


marche, voiture = Clip(MARCHE), Clip(VOITURE)
lune, reve = cv2.imread(LUNE), cv2.imread(REVE)


def zoom(img, cx, cy, z):
    """recadrage vertical 9:16 centré (cx, cy) en coordonnées photo, z = zoom (1 = hauteur entière)"""
    h, w = img.shape[:2]
    ch = h / z; cw = ch * W / H
    cx = min(max(cx, cw / 2), w - cw / 2); cy = min(max(cy, ch / 2), h - ch / 2)
    M = np.float32([[W / cw, 0, -(cx - cw / 2) * W / cw], [0, H / ch, -(cy - ch / 2) * H / ch]])
    return cv2.warpAffine(img, M, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)


def push(frame, z, cx=W / 2, cy=H / 2):
    M = np.float32([[z, 0, cx * (1 - z)], [0, z, cy * (1 - z)]])
    return cv2.warpAffine(frame, M, (W, H), flags=cv2.INTER_LINEAR)


def ease(x):
    x = min(1, max(0, x)); return x * x * (3 - 2 * x)


# (début, fin, fonction(t local, t global) -> image)
PLANS = [
    (0.0, 12.9, lambda lt, t: marche.at(lt)),                                                       # l'allée, la marche
    (12.4, 16.9, lambda lt, t: zoom(lune, 1150 + 300 * ease(lt / 4.5), 700 - 300 * ease(lt / 4.5), 1.0 + 0.35 * ease(lt / 4.5))),  # ciel + lune
    (16.6, 19.7, lambda lt, t: zoom(marche.at(0.9 + lt), 340, 1090, 1.9 + 0.3 * lt / 3.1)),       # « ils ont rigolé » : les gens
    (19.85, 21.2, lambda lt, t: voiture.at(0.25 + lt)),                                              # les phares s'allument
    (21.2, 22.7, lambda lt, t: voiture.at(1.9 + lt)),                                                # elle roule
    (22.7, 24.05, lambda lt, t: voiture.at(3.3 + lt)),                                               # la roue
    (24.05, 25.3, lambda lt, t: voiture.at(8.0 + lt)),                                               # accélération
    (25.3, 29.4, lambda lt, t: marche.at(10.4 + lt)),                                                # retour dans l'allée
    (28.9, DUR, lambda lt, t: zoom(reve, 900 + 380 * ease(lt / 5.6), 980 - 560 * ease(lt / 5.6), 1.15 + 0.2 * ease(lt / 5.6))),  # ciel du rêve
]
FONDU = {1: 0.5, 2: 0.3, 8: 0.5}           # fondus enchaînés à l'entrée de certains plans (s)

rng = np.random.default_rng(0)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
vig = (1 - 0.42 * (((xx - W / 2) / (W / 2)) ** 2 + ((yy - H / 2) / (H / 2)) ** 2) ** 1.1)[..., None]
grain = [rng.normal(0, 5, (H // 2, W // 2)).astype(np.float32) for _ in range(8)]

ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                       '-c:v', 'libx264', '-preset', 'slow', '-crf', '19', '-pix_fmt', 'yuv420p', OUT], stdin=subprocess.PIPE)
for k in range(int(DUR * FPS)):
    t = k / FPS
    act = [(i, p) for i, p in enumerate(PLANS) if p[0] <= t < p[1]]
    img = np.zeros((H, W, 3), np.float32)
    if act:
        i, (a, b, fn) = act[-1]
        img = fn(t - a, t).astype(np.float32)
        fd = FONDU.get(i, 0)
        if len(act) > 1 and fd and t - a < fd:                                  # fondu avec le plan précédent
            j, (a2, b2, fn2) = act[-2]
            x = ease((t - a) / fd)
            img = img * x + fn2(t - a2, t).astype(np.float32) * (1 - x)
    # noir au début (1,2 s puis fondu) et petit noir avant la voiture
    if t < 1.8: img *= ease((t - 0.9) / 0.9)
    if 19.7 <= t < 19.85: img *= 0
    # unification : léger contraste, vignettage, grain argentique
    img = img * vig
    g = cv2.resize(grain[k % 8], (W, H), interpolation=cv2.INTER_NEAREST)[..., None]
    img = np.clip(img + g, 0, 255)
    img *= ease((DUR - t) / 1.2)                                                # fondu au noir final
    ff.stdin.write(img.astype(np.uint8).tobytes())
ff.stdin.close(); ff.wait()
print('ok')
