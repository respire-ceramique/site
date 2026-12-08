"""Relecture quotidienne des textes en ligne (titres et descriptions des pièces en vente).

Gemini propose des corrections d'orthographe, de grammaire et de typographie, sans toucher au style
de Yara. Les propositions partent vers Apps Script (action « relecture ») : le back-office les montre
dans « À faire » avec « Appliquer » ou « Ignorer ». Rien n'est changé sans le clic de Yara.
Seuls les textes publics des pièces sont envoyés à Gemini : jamais de donnée d'acheteur.
"""
from __future__ import annotations

import base64
import json
import os
import sys
import time
import urllib.error
from pathlib import Path

import yaml

sys.path.insert(0, str(Path(__file__).parent))
import webapp  # noqa: E402
from describe import _call  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent

PROMPT = """Tu es correcteur ou correctrice pour la boutique en ligne d'une céramiste française, Yara.
Voici les titres et descriptions de ses pièces en vente, en JSON.
Relève UNIQUEMENT les vraies fautes : orthographe, accords, conjugaison, mots en double, mots manquants
ou coupés, majuscules et accents manquants (Étoile), traits d'union (Saint-Jacques, porte-savon),
coquilles. Ne touche PAS au style, au ton, au vocabulaire ni aux tournures familières : « bien rondelet »,
« un peu brut », les points d'exclamation et les phrases courtes sont voulus. Pas de reformulation.
Pour chaque faute, donne l'extrait fautif le plus court possible mais unique dans le champ (quelques mots),
recopié EXACTEMENT, et sa version corrigée.

DEUXIÈME TÂCHE, la cohérence de chaque fiche. Pour chaque pièce tu as aussi le type, le prix, les dimensions,
le nombre d'exemplaires en vente (quantite) et ses photos (vignettes, juste après la liste). Signale seulement
ce qu'un client remarquerait et qui peut le tromper ou le faire hésiter, par exemple :
- plusieurs objets sur la photo ou dans le texte (« deux vases », « ensemble ou séparément ») alors que le
  nombre d'exemplaires est 1, ou sans dire si le prix est pour une pièce ou pour le lot ;
- un titre, un type ou une couleur qui ne correspond pas à ce que montrent les photos ;
- des dimensions qui contredisent le texte (« tout petit » pour 30 cm) ;
- un texte qui annonce plusieurs exemplaires quand il n'y en a qu'un, ou l'inverse.
Comment marche le site, à connaître absolument : « quantite » est le nombre d'exemplaires identiques en vente,
et le prix affiché est TOUJOURS celui d'un exemplaire (le client choisit combien il en veut). Donc, quand
quantite vaut 2 ou plus, un titre au pluriel (« Les mini vases »), plusieurs exemplaires sur la photo ou
« ensemble ou séparément » sont normaux : ne les signale PAS, surtout si le texte précise le prix à l'unité.
De même, une photo d'ambiance avec d'autres pièces à côté n'est pas une anomalie si la pièce vendue se reconnaît.
N'invente rien : en cas de doute, ne signale pas. Écris chaque alerte en une ou deux phrases courtes, en
tutoyant Yara, en finissant par la question à trancher (ex. « Le texte parle de deux vases vendus ensemble
ou séparément, mais un seul exemplaire est en vente à 17 € : ce prix est-il pour un vase ou pour les
deux ? »).

Réponds en JSON : {"corrections": [{"id": "...", "champ": "nom" ou "description", "avant": "...",
"apres": "...", "raison": "accord, orthographe, typographie…"}], "alertes": [{"id": "...", "message": "..."}]}.
Listes vides s'il n'y a rien.

Pièces :
{pieces}"""


def vignettes(ids: set[str], max_par_piece: int = 2) -> list[dict]:
    """Vignettes des pièces, lues dans le catalogue publié (site/data, site/images) du dépôt."""
    parts = []
    try:
        cat = json.loads((ROOT / "site/data/pieces.json").read_text())
    except Exception:
        return parts
    for p in cat:
        if p.get("id") not in ids:
            continue
        imgs = []
        for ph in (p.get("photos") or [])[:max_par_piece]:
            f = ROOT / "site" / ph.get("vignette", "")
            if f.is_file():
                imgs.append({"inline_data": {"mime_type": "image/jpeg", "data": base64.b64encode(f.read_bytes()).decode()}})
        if imgs:
            parts.append({"text": f"Photos de la pièce {p['id']} :"})
            parts.extend(imgs)
    return parts


def main() -> int:
    key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not key:
        print("Pas de clé Gemini : relecture sautée.")
        return 0
    cfg = yaml.safe_load((ROOT / "config/settings.yaml").read_text())
    pieces = [p for p in webapp.call("catalogue")["pieces"] if p.get("statut") in ("publiee", "reservee")]
    textes = [{"id": p["id"], "nom": p.get("nom") or "", "description": p.get("description") or ""} for p in pieces]
    fiches = [dict(t, type=p.get("type"), prix=p.get("prix"), quantite=p.get("quantite") or 1,
                   hauteur_mm=p.get("hauteur_mm"), diametre_mm=p.get("diametre_mm"),
                   longueur_mm=p.get("longueur_mm"), largeur_mm=p.get("largeur_mm")) for t, p in zip(textes, pieces)]
    if not textes:
        webapp.call("relecture", suggestions=[], alertes=[])
        return 0
    parts = [{"text": PROMPT.replace("{pieces}", json.dumps(fiches, ensure_ascii=False, indent=1))}] + vignettes({t["id"] for t in textes})
    body = {"contents": [{"parts": parts}],
            "generationConfig": {"responseMimeType": "application/json", "temperature": 0}}
    models = [cfg["gemini"]["modele"]] + list(cfg["gemini"].get("modeles_secours", []))
    out = None
    for model in models:
        for attempt in range(3):
            try:
                data = _call(model, body, key)
                out = json.loads(data["candidates"][0]["content"]["parts"][0]["text"])
                break
            except urllib.error.HTTPError as e:
                print(f"Gemini {model} : HTTP {e.code}")
                if e.code in (429, 500, 503) and attempt < 2:
                    time.sleep(15 * (attempt + 1))
                    continue
                break
            except Exception as e:  # réponse illisible, réseau…
                print(f"Gemini {model} : {type(e).__name__}")
                break
        if out is not None:
            break
    if out is None:
        print("Gemini indisponible : relecture remise à demain (les propositions d'hier restent).")
        return 0
    par_id = {t["id"]: t for t in textes}
    garde = []
    for c in out.get("corrections") or []:
        t = par_id.get(c.get("id"))
        champ, avant, apres = c.get("champ"), c.get("avant") or "", c.get("apres")
        # l'extrait doit exister tel quel (sinon « Appliquer » ne trouverait rien) et changer quelque chose
        if t and champ in ("nom", "description") and avant and isinstance(apres, str) and avant != apres and avant in t[champ]:
            garde.append({"id": t["id"], "champ": champ, "avant": avant, "apres": apres, "raison": c.get("raison") or ""})
    alertes = [{"id": a["id"], "message": str(a.get("message") or "").strip()} for a in (out.get("alertes") or [])
               if isinstance(a, dict) and a.get("id") in par_id and str(a.get("message") or "").strip()]
    stored = webapp.call("relecture", suggestions=garde, alertes=alertes)["stored"]
    print(f"{len(textes)} pièces relues : {len(garde)} corrections proposées ({stored} gardées), {len(alertes)} alertes de cohérence.")
    for a in alertes:
        print(f"  - {a['id']} : {a['message']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
