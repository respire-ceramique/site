"""Type de pièce et phrase descriptive via l'API Gemini (offre gratuite).

Seules des photos de présentation de poteries sont envoyées : jamais de
donnée d'acheteur, jamais les photos de mesure (la carte porte des coordonnées).
Sans clé GEMINI_API_KEY, renvoie un texte de démonstration (mode développement).
"""
from __future__ import annotations

import base64
import io
import json
import os
import time
import urllib.error
import urllib.request

from PIL import Image, ImageOps

# Légendes réelles de Yara (Instagram @respire.ceramique, lues le 2026-12-05),
# données comme exemples de ton.
STYLE = [
    "Un tout petit bol avec cette nouvelle terre mouchetée.",
    "Le porte savon du dimanche.",
    "Des petits porte photo ou porte carte.",
    "Petit pichet, mini bol et tasse (taille normale !) en émail paon.",
    "Tout petit vase bleu constellation.",
    "Nouvelle terre, nouvelle forme de bols, un petit coup de pinceau.",
    "C'est une terre dite « chamotée » : une terre avec de minuscules petits bouts de terre "
    "qui ressortent uniquement à la cuisson. J'adore le rendu un peu brut. Et je l'adore encore "
    "plus avec le trait de couleur pour rehausser le tout !",
]

PROMPT = """Tu aides Yara, céramiste (atelier Respire, Saint-Didier-au-Mont-d'Or), à présenter une pièce sur son site.
Regarde les photos d'UNE pièce.
Type annoncé par Yara (nom du dossier) : « {type} ». Dimensions mesurées : {dims}.{yara}

Réponds en JSON : {{"type": "...", "titre": "...", "phrase": "...", "doute": "..."}}
- type : un mot en minuscules (bol, tasse, vase, assiette, pichet, porte-savon...). Garde celui de Yara sauf erreur manifeste.
- titre : {titre_regle}
- phrase : 1 ou 2 phrases courtes, à la première personne, ton simple, chaleureux et un peu familier,
  comme ces légendes de Yara : {style}
  Décris seulement ce qui se voit (forme, couleur, émail, motif, aspect de la terre). N'invente ni technique,
  ni usage particulier, ni nom de terre ou d'émail que tu ne peux pas voir. Pas d'emoji, pas de hashtag.
- doute : vide, ou ce qui te semble incertain (type différent, photo floue...).
"""


def _jpeg_b64(path: str, side: int = 1024) -> str:
    im = ImageOps.exif_transpose(Image.open(path)).convert("RGB")
    im.thumbnail((side, side))
    buf = io.BytesIO()
    im.save(buf, "JPEG", quality=85)  # ré-encodage : aucune métadonnée EXIF (GPS) n'est envoyée
    return base64.b64encode(buf.getvalue()).decode()


def _call(model: str, body: dict, key: str) -> dict:
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    req = urllib.request.Request(url, data=json.dumps(body).encode(), method="POST",
                                 headers={"Content-Type": "application/json", "x-goog-api-key": key})
    with urllib.request.urlopen(req, timeout=90) as r:
        return json.load(r)


def describe(piece_type: str, dims_text: str, photos: list[str], cfg: dict, nom: str = "", consignes: str = "") -> dict:
    key = os.environ.get("GEMINI_API_KEY")
    if not key:  # mode démo / simulateur uniquement
        demo = os.environ.get("RESPIRE_DEMO_TEXTS")
        if demo and os.path.exists(demo):
            texts = json.load(open(demo, encoding="utf-8"))
            if piece_type in texts:
                return {"type": piece_type, "titre": nom, "phrase": texts[piece_type], "doute": ""}
        return {"type": piece_type, "titre": nom, "phrase": f"[Démo, sans Gemini] Un joli {piece_type} fait main.",
                "doute": "Texte de démonstration : clé Gemini absente."}
    yara = ""
    if nom:
        yara += f"\nTitre choisi par Yara : « {nom} »."
    if consignes:
        yara += f"\nIndications de Yara pour le texte (à suivre, sans les recopier mot à mot) : « {consignes} »."
    regle = ("reprends exactement le titre choisi par Yara." if nom else
             "un titre court de 2 à 5 mots qui commence par le type (ex. « Petit vase bleu nuit »), "
             "fondé sur ce qui se voit, sans majuscules inutiles.")
    parts = [{"text": PROMPT.format(type=piece_type, dims=dims_text, style=" / ".join(STYLE), yara=yara, titre_regle=regle)}]
    for p in photos[: cfg["gemini"]["max_photos"]]:
        parts.append({"inline_data": {"mime_type": "image/jpeg", "data": _jpeg_b64(p)}})
    body = {"contents": [{"parts": parts}],
            "generationConfig": {"responseMimeType": "application/json", "temperature": 0.6}}
    models = [cfg["gemini"]["modele"]] + list(cfg["gemini"].get("modeles_secours", []))
    err = "?"
    for model in models:
        for attempt in range(3):
            try:
                data = _call(model, body, key)
                text = data["candidates"][0]["content"]["parts"][0]["text"]
                out = json.loads(text)
                return {"type": (out.get("type") or piece_type).strip().lower(),
                        "titre": nom or (out.get("titre") or "").strip()[:80],
                        "phrase": (out.get("phrase") or "").strip(),
                        "doute": (out.get("doute") or "").strip()}
            except urllib.error.HTTPError as e:
                detail = e.read().decode("utf-8", "replace")[:300].replace("\n", " ")
                err = f"HTTP {e.code} sur {model}"
                print(f"   Gemini {model} : HTTP {e.code} {detail}")
                if e.code in (429, 500, 503) and attempt < 2:
                    time.sleep(15 * (attempt + 1))  # quota par minute ou service saturé : on patiente
                    continue
                break  # modèle inconnu ou refus : modèle suivant
            except Exception as e:  # réponse illisible, réseau...
                err = f"{type(e).__name__} sur {model}"
                print(f"   Gemini {model} : {err}")
                break
    # le mail de validation signalera l'absence de phrase
    return {"type": piece_type, "titre": nom, "phrase": "", "doute": f"Gemini indisponible ({err}) : phrase à écrire."}
