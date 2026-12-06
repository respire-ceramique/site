"""Fabrique des pièces FICTIVES (images de synthèse) pour tester la mécanique.

Chaque pièce a des dimensions connues ; on dessine :
- une vue de dessus avec la carte rose posée au niveau de la base,
  en simulant la perspective (le bord, plus haut, paraît plus grand) ;
- une vue de profil avec la carte debout à la même distance ;
- deux photos « de présentation » sans carte.
Une focale EXIF (équivalent 35 mm) est inscrite, comme sur un téléphone.

Usage : python dev/make_fake_pieces.py [dossier_sortie]
"""
from __future__ import annotations

import json
import math
import random
import shutil
import sys
from pathlib import Path

import numpy as np
import yaml
from PIL import Image, ImageDraw, ImageFilter

W, H = 3000, 4000            # photo de téléphone, portrait
F35 = 26                     # focale équivalente 35 mm d'un objectif « 1x »
F_PX = F35 * math.hypot(W, H) / 43.27
_C = yaml.safe_load((Path(__file__).resolve().parents[1] / "config/settings.yaml").read_text())["carte"]
CARD = (_C["longueur_mm"], _C["largeur_mm"])  # mm, comme la vraie carte
PINK = (242, 196, 214)
LOGO = (40, 60, 170)

PIECES = [
    # dossier, type, hauteur, diamètre ou (longueur, largeur), couleur émail, liseré
    ("bol", "bol", 70, 130, (236, 228, 214), (38, 72, 160)),
    ("vase", "vase", 210, 110, (40, 110, 130), (230, 220, 200)),
    ("tasse", "tasse", 85, 80, (238, 232, 220), (230, 180, 40)),
    ("assiette", "assiette", 25, 220, (240, 236, 226), (220, 120, 60)),
    ("porte-savon", "porte-savon", 20, (120, 85), (238, 232, 220), (38, 72, 160)),
]


def noise_bg(color, size, amp=6, seed=0):
    rng = np.random.default_rng(seed)
    arr = np.ones((size[1], size[0], 3)) * np.array(color)
    arr += rng.normal(0, amp, arr.shape)
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))


def speckle(draw, box, n, rng):
    x0, y0, x1, y1 = box
    for _ in range(n):
        x, y = rng.uniform(x0, x1), rng.uniform(y0, y1)
        r = rng.uniform(1, 4)
        draw.ellipse([x - r, y - r, x + r, y + r], fill=(90, 80, 70))


def card(img, center, ppm, vertical=False):
    lw, sw = CARD[0] * ppm, CARD[1] * ppm
    w, h = (sw, lw) if vertical else (lw, sw)
    cx, cy = center
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2], radius=int(2 * ppm), fill=PINK)
    # « logo » manuscrit approximatif
    for i in range(5):
        x = cx - w * 0.3 + i * w * 0.12
        d.arc([x, cy - h * 0.15, x + w * 0.12, cy + h * 0.1], 200, 340, fill=LOGO, width=max(2, int(ppm * 0.8)))


def save(img, path):
    exif = Image.Exif()
    exif.get_ifd(0x8769)[0xA405] = F35
    img.filter(ImageFilter.GaussianBlur(1.2)).save(path, quality=90, exif=exif)


def top_view(p, out, rng):
    _, ptype, hmm, dim, glaze, rim = p
    dist = 450.0                        # mm, objectif -> plan de la base
    ppm_base = F_PX / dist
    ppm_rim = F_PX / (dist - hmm)       # le bord est plus près : plus grand
    img = noise_bg((52, 58, 70), (W, H), seed=rng.integers(1e6))
    d = ImageDraw.Draw(img)
    if isinstance(dim, tuple):
        a, b = dim[0] / 2 * ppm_rim, dim[1] / 2 * ppm_rim
    else:
        a = b = dim / 2 * ppm_rim
    cx, cy = W / 2, H * 0.42
    d.ellipse([cx - a, cy - b, cx + a, cy + b], fill=rim)
    t = 4 * ppm_rim
    d.ellipse([cx - a + t, cy - b + t, cx + a - t, cy + b - t], fill=glaze)
    d.ellipse([cx - a * 0.55, cy - b * 0.55, cx + a * 0.55, cy + b * 0.55], fill=tuple(int(c * 0.95) for c in glaze))
    speckle(d, (cx - a * 0.7, cy - b * 0.7, cx + a * 0.7, cy + b * 0.7), 300, rng)
    card(img, (W / 2, H * 0.42 + b + CARD[1] * ppm_base * 0.9), ppm_base)
    save(img, out)


def profile_view(p, out, rng):
    _, ptype, hmm, dim, glaze, rim = p
    dist = 450.0
    ppm = F_PX / dist
    img = noise_bg((52, 58, 70), (W, H), seed=rng.integers(1e6))
    d = ImageDraw.Draw(img)
    width = (dim[0] if isinstance(dim, tuple) else dim) * ppm
    hp = hmm * ppm
    base_y = H * 0.62
    cx = W * 0.42
    if ptype == "bol":
        poly = [(cx - width / 2, base_y - hp), (cx + width / 2, base_y - hp),
                (cx + width * 0.27, base_y), (cx - width * 0.27, base_y)]
    elif ptype == "vase":
        poly = [(cx - width * 0.3, base_y - hp), (cx + width * 0.3, base_y - hp),
                (cx + width / 2, base_y - hp * 0.45), (cx + width * 0.4, base_y),
                (cx - width * 0.4, base_y), (cx - width / 2, base_y - hp * 0.45)]
    else:
        poly = [(cx - width / 2, base_y - hp), (cx + width / 2, base_y - hp),
                (cx + width * 0.45, base_y), (cx - width * 0.45, base_y)]
    d.polygon(poly, fill=glaze)
    lw = max(3, int(3 * ppm))
    d.line([(poly[0][0] + lw, poly[0][1] + lw / 2), (poly[1][0] - lw, poly[1][1] + lw / 2)], fill=rim, width=lw)
    speckle(d, (cx - width * 0.4, base_y - hp * 0.9, cx + width * 0.4, base_y - hp * 0.1), 200, rng)
    card(img, (cx + width / 2 + CARD[1] * ppm, base_y - CARD[0] * ppm / 2), ppm, vertical=True)
    save(img, out)


def presentation(p, out, rng, variant):
    _, ptype, hmm, dim, glaze, rim = p
    img = noise_bg((214, 190, 160) if variant == 0 else (232, 226, 216), (W, H), amp=10, seed=rng.integers(1e6))
    d = ImageDraw.Draw(img)
    for i in range(0, H, 140):  # veinage de bois
        d.line([(0, i + rng.uniform(-20, 20)), (W, i + rng.uniform(-20, 20))], fill=(196, 170, 140), width=6)
    width = 1500 if not isinstance(dim, tuple) else 1700
    hp = max(260, min(2200, width * hmm / (dim[0] if isinstance(dim, tuple) else dim)))
    cx, base = W / 2, H * 0.7
    d.ellipse([cx - width / 2, base - 120, cx + width / 2, base + 120], fill=(150, 130, 110))
    d.rectangle([cx - width / 2, base - hp, cx + width / 2, base], fill=glaze)
    d.ellipse([cx - width / 2, base - hp - 140, cx + width / 2, base - hp + 140], fill=rim)
    d.ellipse([cx - width / 2 + 40, base - hp - 110, cx + width / 2 - 40, base - hp + 110], fill=glaze)
    speckle(d, (cx - width / 2, base - hp, cx + width / 2, base), 500, rng)
    save(img, out)


def main():
    root = Path(sys.argv[1] if len(sys.argv) > 1 else "dev/drive/À publier")
    rng = np.random.default_rng(42)
    truth = {}
    for p in PIECES:
        folder = root / p[0]
        folder.mkdir(parents=True, exist_ok=True)
        top_view(p, folder / "IMG_0001.jpg", rng)
        profile_view(p, folder / "IMG_0002.jpg", rng)
        # Photos de présentation : vraies photos de Yara si disponibles
        # (dev/photos-instagram/<type>-N.jpg, hors git), sinon des dessins.
        real = sorted((Path(__file__).parent / "photos-instagram").glob(f"{p[0]}-*.jpg"))
        if real:
            for i, src in enumerate(real):
                shutil.copy(src, folder / f"IMG_{i + 3:04d}.jpg")
        else:
            presentation(p, folder / "IMG_0003.jpg", rng, 0)
            presentation(p, folder / "IMG_0004.jpg", rng, 1)
        dim = p[3]
        truth[p[0]] = {"hauteur_mm": p[2], **({"longueur_mm": dim[0], "largeur_mm": dim[1]} if isinstance(dim, tuple) else {"diametre_mm": dim})}
        print("créé", folder)
    (root.parent / "verite_terrain.json").write_text(json.dumps(truth, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
