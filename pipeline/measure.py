"""Mesure des pièces par traitement d'image classique (OpenCV, sans IA).

Principe :
- la carte Respire (rose, dimensions connues) donne l'échelle en pixels par mm ;
- vue de dessus : l'ellipse ajustée sur le contour donne le diamètre
  (ou longueur x largeur pour une pièce ovale) ;
- vue de profil : le rectangle englobant donne hauteur et largeur.

Sur la vue de dessus, la carte est posée au niveau de la base, mais le bord
de la pièce est plus haut, donc plus près de l'objectif : il paraît plus grand.
Si la photo indique la focale (EXIF « équivalent 35 mm ») et que la hauteur
est connue, on corrige cet effet. Sinon, la mesure est signalée comme non corrigée.
"""
from __future__ import annotations

import math
import unicodedata
from dataclasses import dataclass, field
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageOps

try:  # photos HEIC des iPhone
    from pillow_heif import register_heif_opener
    register_heif_opener()
except ImportError:
    pass

EXIF_IFD = 0x8769
FOCAL_35MM = 0xA405
DIAG_35MM = 43.27  # diagonale d'un capteur 24x36 en mm


@dataclass
class Photo:
    path: Path
    img: np.ndarray
    focal35: float | None
    card: dict | None = None
    contour: np.ndarray | None = None
    ellipse_fit: float | None = None  # 1.0 = contour parfaitement elliptique


@dataclass
class Mesure:
    hauteur_mm: float | None = None
    diametre_mm: float | None = None
    longueur_mm: float | None = None
    largeur_mm: float | None = None
    photo_dessus: str | None = None
    photo_profil: str | None = None
    photos_mesure: list[str] = field(default_factory=list)
    alertes: list[str] = field(default_factory=list)


def load(path: Path, max_side: int) -> Photo:
    pil = ImageOps.exif_transpose(Image.open(path))
    focal = None
    try:
        focal = pil.getexif().get_ifd(EXIF_IFD).get(FOCAL_35MM)
        focal = float(focal) if focal else None
    except Exception:
        focal = None
    pil = pil.convert("RGB")
    scale = max_side / max(pil.size)
    if scale < 1:
        pil = pil.resize((round(pil.width * scale), round(pil.height * scale)), Image.LANCZOS)
    img = cv2.cvtColor(np.asarray(pil), cv2.COLOR_RGB2BGR)
    return Photo(path=Path(path), img=img, focal35=focal)


def find_card(img: np.ndarray, cfg: dict) -> dict | None:
    """Repère la carte rose. Renvoie son contour et l'échelle en px/mm."""
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    mask = np.zeros(hsv.shape[:2], np.uint8)
    for lo, hi in cfg["hsv_roses"]:
        mask |= cv2.inRange(hsv, np.array(lo), np.array(hi))
    k = cv2.getStructuringElement(cv2.MORPH_RECT, (9, 9))
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, k, iterations=2)
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, k)
    contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    long_mm, short_mm = cfg["longueur_mm"], cfg["largeur_mm"]
    target = long_mm / short_mm
    min_area = img.shape[0] * img.shape[1] * 0.002
    best = None
    for c in contours:
        area = cv2.contourArea(c)
        if area < min_area:
            continue
        (cx, cy), (w, h), ang = cv2.minAreaRect(c)
        lo_, sh_ = max(w, h), min(w, h)
        if sh_ == 0:
            continue
        ratio_err = abs(lo_ / sh_ - target) / target
        rectangularity = area / (w * h)
        if ratio_err > cfg["tolerance_ratio"] or rectangularity < 0.8:
            continue
        if best is None or area > best["area"]:
            ppm = (lo_ / long_mm + sh_ / short_mm) / 2
            best = {
                "area": area,
                "box": cv2.boxPoints(((cx, cy), (w, h), ang)).astype(np.int32),
                "px_per_mm": ppm,
                "ratio_err": ratio_err,
                "vertical": h > w if abs(ang) < 45 else w > h,
            }
    return best


def segment_piece(img: np.ndarray, card_box: np.ndarray) -> np.ndarray | None:
    """Détoure la pièce sur un fond qui peut être composite (mur + table + objets) :
    1) repère grossier par écart aux couleurs du bord de l'image (plusieurs teintes de fond),
    2) affinage GrabCut à partir de ce repère. Repli sur l'ancienne méthode (fond uni) si besoin."""
    h, w = img.shape[:2]
    lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB).astype(np.float32)
    b = max(4, int(min(h, w) * 0.03))
    border = np.concatenate([lab[:b].reshape(-1, 3), lab[-b:].reshape(-1, 3),
                             lab[:, :b].reshape(-1, 3), lab[:, -b:].reshape(-1, 3)])
    crit = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 20, 1.0)
    _, _, centers = cv2.kmeans(border, 5, None, crit, 3, cv2.KMEANS_PP_CENTERS)
    d = np.min(np.linalg.norm(lab[:, :, None, :] - centers[None, None, :, :], axis=3), axis=2)
    bd = np.min(np.linalg.norm(border[:, None, :] - centers[None, :, :], axis=2), axis=1)
    thr = max(np.percentile(bd, 99) * 1.3, 8.0)
    coarse = (d > thr).astype(np.uint8)
    card = np.zeros((h, w), np.uint8)
    cv2.fillPoly(card, [card_box], 1)
    card = cv2.dilate(card, np.ones((25, 25), np.uint8))
    coarse[card > 0] = 0
    coarse = cv2.morphologyEx(coarse, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    n, lbl, st, _ = cv2.connectedComponentsWithStats(coarse)
    best = None
    for k in range(1, n):
        x, y, ww, hh, a = st[k]
        if a < h * w * 0.002:
            continue
        touch = (x <= 1) or (y <= 1) or (x + ww >= w - 1) or (y + hh >= h - 1)
        score = a * (0.2 if touch else 1.0)  # un objet coupé par le bord n'est sans doute pas la pièce
        if best is None or score > best[0]:
            best = (score, k)
    if best is None:
        return _segment_uniform(img, card_box)
    x, y, ww, hh, _ = st[best[1]]
    pad = int(0.25 * max(ww, hh))
    x0, y0, x1, y1 = max(0, x - pad), max(0, y - pad), min(w, x + ww + pad), min(h, y + hh + pad)
    gm = np.full((h, w), cv2.GC_BGD, np.uint8)
    gm[y0:y1, x0:x1] = cv2.GC_PR_BGD
    blob = (lbl == best[1]).astype(np.uint8)
    gm[blob > 0] = cv2.GC_PR_FGD
    gm[cv2.erode(blob, np.ones((9, 9), np.uint8)) > 0] = cv2.GC_FGD
    gm[card > 0] = cv2.GC_BGD
    try:
        cv2.grabCut(img, gm, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK)
    except cv2.error:
        return _segment_uniform(img, card_box)
    m = np.where((gm == cv2.GC_FGD) | (gm == cv2.GC_PR_FGD), 255, 0).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    if not cs:
        return _segment_uniform(img, card_box)
    c = max(cs, key=cv2.contourArea)
    return c if cv2.contourArea(c) >= h * w * 0.002 else _segment_uniform(img, card_box)


def segment_chroma(img: np.ndarray, card_box: np.ndarray) -> np.ndarray | None:
    """Dernier recours quand la pièce a presque la même clarté que le fond (terre claire sur bois
    clair) : on sépare sur la teinte seule (canaux a et b du Lab, seuil d'Otsu). Le bois tire vers
    le rouge-orangé, l'émail vers le gris ou le bleu. Retenu seulement si l'écart est net et que la
    forme trouvée ressemble à un objet (ni minuscule, ni immense, ni collée aux bords)."""
    h, w = img.shape[:2]
    lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB).astype(np.float32)
    cm = np.zeros((h, w), np.uint8)
    cv2.fillPoly(cm, [card_box], 1)
    cm = cv2.dilate(cm, np.ones((25, 25), np.uint8))
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))
    best = None
    for ch in (1, 2):
        x = cv2.GaussianBlur(lab[:, :, ch], (0, 0), 4)
        vals = x[cm == 0]
        lo, hi = float(np.percentile(vals, 0.5)), float(np.percentile(vals, 99.5))
        if hi - lo < 2:
            continue
        x8 = ((x - lo) / (hi - lo) * 255).clip(0, 255).astype(np.uint8)
        t, _ = cv2.threshold(x8[cm == 0].reshape(-1, 1), 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
        thr = lo + t / 255 * (hi - lo)
        for side in (x < thr, x >= thr):
            inside, outside = vals[side[cm == 0]], vals[~side[cm == 0]]
            if not len(inside) or not len(outside):
                continue
            sep = abs(float(np.median(inside)) - float(np.median(outside)))
            m = (side & (cm == 0)).astype(np.uint8) * 255
            m = cv2.morphologyEx(m, cv2.MORPH_OPEN, k)
            m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, k, iterations=2)
            cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
            for c in cs:
                area = cv2.contourArea(c)
                bx, by, bw, bh = cv2.boundingRect(c)
                if not (0.005 * h * w <= area <= 0.4 * h * w):
                    continue
                if bx <= 2 or by <= 2 or bx + bw >= w - 2 or by + bh >= h - 2:
                    continue
                solid = area / max(cv2.contourArea(cv2.convexHull(c)), 1)
                if sep < 1.5 or solid < 0.4:
                    continue
                score = sep * solid * math.sqrt(area)
                if best is None or score > best[0]:
                    best = (score, c)
    return None if best is None else best[1]


def segment_in_box(img: np.ndarray, card_box: np.ndarray, box: tuple[int, int, int, int]) -> np.ndarray | None:
    """Contour de la pièce dans un cadre approximatif (donné par Gemini) : GrabCut initialisé sur le cadre
    un peu élargi, puis limité au cadre lui-même (évite de déborder sur l'ombre ou le décor)."""
    h, w = img.shape[:2]
    x0, y0, x1, y1 = box
    mx, my = int(0.08 * (x1 - x0)), int(0.06 * (y1 - y0))
    rx0, ry0, rx1, ry1 = max(1, x0 - mx), max(1, y0 - my), min(w - 2, x1 + mx), min(h - 2, y1 + my)
    if rx1 - rx0 < 10 or ry1 - ry0 < 10:
        return None
    gm = np.zeros((h, w), np.uint8)
    try:
        cv2.grabCut(img, gm, (rx0, ry0, rx1 - rx0, ry1 - ry0), np.zeros((1, 65)), np.zeros((1, 65)), 8, cv2.GC_INIT_WITH_RECT)
    except cv2.error:
        return None
    m = np.where((gm == cv2.GC_FGD) | (gm == cv2.GC_PR_FGD), 255, 0).astype(np.uint8)
    keep = np.zeros_like(m)
    kx, ky = int(0.03 * (x1 - x0)), int(0.03 * (y1 - y0))
    keep[max(0, y0 - ky):min(h, y1 + ky), max(0, x0 - kx):min(w, x1 + kx)] = 255
    m = cv2.bitwise_and(m, keep)
    card = np.zeros_like(m)
    cv2.fillPoly(card, [card_box], 255)
    m[cv2.dilate(card, np.ones((15, 15), np.uint8)) > 0] = 0
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
    cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    if not cs:
        return None
    c = max(cs, key=cv2.contourArea)
    # la silhouette doit occuper l'essentiel du cadre, sinon GrabCut s'est trompé
    bx, by, bw, bh = cv2.boundingRect(c)
    if bh < 0.6 * (y1 - y0) or bw < 0.4 * (x1 - x0):
        return None
    return c


def foot_bottom(img: np.ndarray, contour: np.ndarray) -> int:
    """Bas réel de la pièce sur la vue de profil. Un pied en terre brute claire se confond
    souvent avec la table : on cherche, sous le contour, la ligne d'ombre de contact
    (plus fort contraste horizontal, dans la largeur de la pièce)."""
    x, y, w, h = cv2.boundingRect(contour)
    bottom = y + h
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(np.float32)
    gy = np.abs(cv2.Sobel(cv2.GaussianBlur(gray, (5, 5), 0), cv2.CV_32F, 0, 1, ksize=3))
    # colonnes : partie centrale de la base du contour
    pts = contour.reshape(-1, 2)
    base = pts[pts[:, 1] >= bottom - max(3, h // 20)]
    bx0, bx1 = (base[:, 0].min(), base[:, 0].max()) if len(base) else (x, x + w)
    cx0, cx1 = int(bx0 + 0.2 * (bx1 - bx0)), int(bx1 - 0.2 * (bx1 - bx0))
    if cx1 - cx0 < 5:
        return bottom
    r0, r1 = max(0, bottom - h // 30), min(img.shape[0] - 1, bottom + int(0.35 * h))
    prof = gy[r0:r1, cx0:cx1].mean(axis=1)
    if len(prof) < 3:
        return bottom
    k = int(np.argmax(prof))
    # n'étendre que si la ligne trouvée est nette (sinon : grain du bois, reflets…)
    return r0 + k if prof[k] > 2.0 * np.median(prof) and r0 + k > bottom else bottom


def _segment_uniform(img: np.ndarray, card_box: np.ndarray) -> np.ndarray | None:
    """Sépare la pièce du fond uni : distance de couleur au fond (bords de l'image)."""
    lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB).astype(np.float32)  # pas de flou : il élargirait les bords
    h, w = lab.shape[:2]
    b = max(4, int(min(h, w) * 0.03))
    border = np.concatenate([lab[:b].reshape(-1, 3), lab[-b:].reshape(-1, 3),
                             lab[:, :b].reshape(-1, 3), lab[:, -b:].reshape(-1, 3)])
    bg = np.median(border, axis=0)
    dist = np.linalg.norm(lab - bg, axis=2)
    # seuil calé sur le « bruit » du fond lui-même : tout ce qui s'en écarte
    # nettement est la pièce, même un liseré peu contrasté
    border_d = np.linalg.norm(border - bg, axis=1)
    thr = max(np.percentile(border_d, 99.5) * 1.5, 6.0)
    mask = (dist > thr).astype(np.uint8) * 255
    # retirer la carte (un peu élargie pour effacer son liseré)
    card_mask = np.zeros_like(mask)
    cv2.fillPoly(card_mask, [card_box], 255)
    card_mask = cv2.dilate(card_mask, np.ones((15, 15), np.uint8))
    mask[card_mask > 0] = 0
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, k)
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, k, iterations=3)
    contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    if not contours:
        return None
    c = max(contours, key=cv2.contourArea)
    if cv2.contourArea(c) < h * w * 0.002:
        return None
    return c


def ellipse_fit(contour: np.ndarray) -> float:
    """Rapport aire du contour / aire de l'ellipse ajustée (1.0 pour une ellipse)."""
    if len(contour) < 5:
        return 0.0
    (_, _), (a, b), _ = cv2.fitEllipse(contour)
    ea = math.pi * a * b / 4
    return cv2.contourArea(contour) / ea if ea else 0.0


def round_mm(v: float | None, step: int) -> float | None:
    return None if v is None else float(round(v / step) * step)


def _measure_flat(m: Mesure, with_card: list[Photo], usable: list[Photo], step: float) -> Mesure:
    """Pièce plate (déco, médaillon, porte-savon…) : une seule photo de dessus avec la carte suffit.

    Longueur x largeur = rectangle le plus serré autour de la pièce (forme libre : étoile, sapin…),
    sans correction de perspective : la pièce est presque au niveau de la carte.
    Une deuxième photo avec la carte, de profil, donne en plus l'épaisseur (porte-savon…).
    """
    if not with_card:
        m.alertes.append("Carte non trouvée sur les photos : dimensions à saisir.")
        return m
    if not usable:
        m.alertes.append("Pièce non détourée sur la photo avec la carte (fond trop proche de la pièce ?) : dimensions à saisir.")
        return m
    top = max(usable, key=lambda ph: cv2.contourArea(ph.contour) / ph.card["px_per_mm"] ** 2)
    (_, _), (a, b), _ = cv2.minAreaRect(top.contour)
    ppm = top.card["px_per_mm"]
    m.longueur_mm = round_mm(max(a, b) / ppm, step)
    m.largeur_mm = round_mm(min(a, b) / ppm, step)
    m.photo_dessus = str(top.path)
    side = next((ph for ph in usable if ph is not top), None)  # vue de profil facultative : épaisseur
    if side is not None:
        x, y, w, h = cv2.boundingRect(side.contour)
        m.hauteur_mm = round_mm((foot_bottom(side.img, side.contour) - y) / side.card["px_per_mm"], step)
        m.photo_profil = str(side.path)
    return m


def measure_piece(paths: list[Path], cfg: dict, piece_type: str | None = None, locate=None) -> tuple[Mesure, list[str]]:
    """Analyse toutes les photos d'une pièce.

    Renvoie la mesure et la liste des photos de présentation (sans carte).
    """
    carte, mcfg = cfg["carte"], cfg["mesure"]
    t = unicodedata.normalize("NFC", piece_type or "").lower()
    forme = "ronde" if t in mcfg.get("types_ronds", []) else "plate" if t in mcfg.get("types_plats", []) else None
    photos = [load(p, mcfg["cote_max_px"]) for p in paths]
    m = Mesure()
    with_card = []
    for ph in photos:
        ph.card = find_card(ph.img, carte)
        if ph.card:
            ph.contour = None
            box = locate(ph.img, ph.card["box"]) if locate else None  # cadre de la pièce situé par Gemini
            if box:
                ph.contour = segment_in_box(ph.img, ph.card["box"], box)
            if ph.contour is None:
                ph.contour = segment_piece(ph.img, ph.card["box"])
            if ph.contour is None:  # pièce de la même clarté que le fond : essai sur la teinte seule
                ph.contour = segment_chroma(ph.img, ph.card["box"])
            if ph.contour is not None:
                ph.ellipse_fit = ellipse_fit(ph.contour)
            with_card.append(ph)

    presentation = [str(ph.path) for ph in photos if ph.card is None]
    m.photos_mesure = [str(ph.path) for ph in with_card]

    usable = [ph for ph in with_card if ph.contour is not None]
    if forme == "plate":
        return _measure_flat(m, with_card, usable, mcfg["arrondi_mm"]), presentation
    if not with_card:
        m.alertes.append("Carte rose introuvable sur les photos : dimensions à saisir (ou choisis une taille avec les boutons de prix).")
        return m, presentation
    if len(with_card) < 2:
        m.alertes.append(f"{len(with_card)} photo(s) avec la carte trouvée(s) au lieu de 2 : mesure incomplète.")
    if len(with_card) > 2:
        m.alertes.append(f"La carte apparaît sur {len(with_card)} photos : vérifier lesquelles sont des photos de mesure.")
    if not usable:
        m.alertes.append("Pièce non détourée : fond pas assez contrasté ?")
        return m, presentation

    # vue de dessus = contour le plus proche d'une ellipse ; vue de profil = une autre
    usable.sort(key=lambda ph: abs(1 - ph.ellipse_fit))
    # vue de dessus : un contour presque elliptique, pas plus haut que large
    # (un vase bien rond vu de profil est elliptique lui aussi, mais plus haut que large)
    def flat_ellipse(ph):
        _, _, bw, bh = cv2.boundingRect(ph.contour)
        return abs(1 - ph.ellipse_fit) < 0.08 and bh <= 1.05 * bw
    top = next((ph for ph in usable if flat_ellipse(ph)), None)
    profile = next((ph for ph in usable if ph is not top), None)

    if profile is not None:
        x, y, w, h = cv2.boundingRect(profile.contour)
        bottom = foot_bottom(profile.img, profile.contour)
        h = bottom - y
        ppm = profile.card["px_per_mm"]
        # Carte et pièce posées sur la même table : celle qui est plus près du téléphone
        # touche la table plus bas dans l'image. On ramène la carte à la distance de la pièce
        # (horizon supposé au milieu de l'image, téléphone tenu droit).
        hz = profile.img.shape[0] / 2
        card_bottom = float(profile.card["box"][:, 1].max())
        if bottom > hz + 20 and card_bottom > hz + 20:
            ratio = (bottom - hz) / (card_bottom - hz)
            if 0.75 <= ratio <= 1.33:
                ppm *= ratio
                if abs(ratio - 1) > 0.05:
                    m.alertes.append("La carte n'était pas à la même distance que la pièce : mesure corrigée, à vérifier.")
            else:
                m.alertes.append("Carte trop en avant ou en arrière de la pièce : mesure peu fiable.")
        m.hauteur_mm = h / ppm
        m.largeur_mm = w / ppm
        m.photo_profil = str(profile.path)
    else:
        m.alertes.append("Vue de profil non identifiée : hauteur inconnue.")

    if top is not None:
        (_, _), (a, b), _ = cv2.fitEllipse(top.contour)
        ppm = top.card["px_per_mm"]
        major, minor = max(a, b) / ppm, min(a, b) / ppm
        factor = 1.0
        if top.focal35 and m.hauteur_mm:
            hh, ww = top.img.shape[:2]
            f_px = top.focal35 * math.hypot(hh, ww) / DIAG_35MM
            dist_base = f_px / ppm  # distance objectif-plan de la carte, en mm
            if dist_base > m.hauteur_mm * 1.5:
                factor = (dist_base - m.hauteur_mm) / dist_base
        else:
            m.alertes.append("Vue de dessus non corrigée de la perspective (focale EXIF ou hauteur manquante) : diamètre probablement surestimé.")
        major, minor = major * factor, minor * factor
        if forme == "plate":
            m.longueur_mm, m.largeur_mm = major, minor
        elif forme == "ronde":
            # cylindrique : un diamètre ; la vue de profil fait foi (pas de perspective)
            m.diametre_mm = m.largeur_mm if (m.largeur_mm and profile is not None) else (major + minor) / 2
            m.largeur_mm = None
        elif minor / major > 0.92:
            m.diametre_mm = (major + minor) / 2
            m.largeur_mm = None  # le diamètre suffit pour une pièce ronde
        else:
            m.longueur_mm, m.largeur_mm = major, minor
        m.photo_dessus = str(top.path)
    else:
        if forme == "ronde" and m.largeur_mm:
            m.diametre_mm, m.largeur_mm = m.largeur_mm, None  # largeur de profil = diamètre
        else:
            m.alertes.append("Vue de dessus non identifiée.")
    if forme == "ronde" and profile is not None and m.diametre_mm:
        # l'alerte de perspective ne concerne plus le diamètre, pris sur le profil
        m.alertes = [a for a in m.alertes if not a.startswith("Vue de dessus non corrigée")]

    if forme == "ronde" and m.hauteur_mm and m.diametre_mm:
        # pièce ronde : la vue de profil seule donne hauteur et diamètre, la seconde photo n'est pas indispensable
        m.alertes = [a for a in m.alertes if not a.startswith("1 photo(s) avec la carte")]
    step = mcfg["arrondi_mm"]
    for k in ("hauteur_mm", "diametre_mm", "longueur_mm", "largeur_mm"):
        setattr(m, k, round_mm(getattr(m, k), step))
    return m, presentation
