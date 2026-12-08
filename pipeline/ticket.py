"""Lecture des tickets de caisse photographiés dans l'onglet « Comptes » du back-office.

Gemini lit la date, le magasin et les montants, regroupés par catégorie de dépense ; le résultat repart
vers Apps Script, qui crée les dépenses « à vérifier ». Seule la photo du ticket est envoyée à Gemini.
Sans clé GEMINI_API_KEY (simulateur), un résultat de démonstration est renvoyé.
"""
from __future__ import annotations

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
CATEGORIES = ["Terre", "Émail", "Matériel", "Cuisson", "Emballage", "Communication", "Marché / stand", "Transport", "Autre"]

PROMPT = """Voici la photo d'un ticket de caisse ou d'une facture, pour les comptes d'une céramiste.
Lis la date d'achat, le nom du magasin et le montant total payé (TTC).
Regroupe les articles par catégorie, parmi exactement : {cats}.
Repères : terre, argile, grès, porcelaine → « Terre » ; émaux et engobes (en pot ou en poudre, souvent « EG », « émail »,
« engobe ») → « Émail » ; crayons d'oxyde, crayons et feutres de décor, outils, estèques, pinceaux, éponges, tournassins,
bacs, étagères, plaques de four → « Matériel » ;
électricité du four, cuisson chez un tiers → « Cuisson » ; papier de soie, papier bulle, cartons, sacs → « Emballage » ;
cartes de visite, flyers, impression, étiquettes, publicité → « Communication » ; emplacement de marché, stand → « Marché / stand » ;
carburant, péage, parking, train → « Transport ». Dans le doute → « Autre ».
Pour chaque catégorie présente, une ligne : un libellé court et clair en français (ex. « Grès chamotté 10 kg »,
« Estèques et éponges »), et le montant TTC de cette catégorie (remises déduites ; si la facture est en HT, ajoute la TVA
au taux indiqué). Un article offert (remise 100 %, montant 0) ne compte pas. La somme des lignes doit faire le total TTC payé.
Réponds en JSON : {{"date": "AAAA-MM-JJ" ou "", "magasin": "...", "numero": "numéro du ticket ou de la facture, ou \"\"", "total": nombre, "lignes": [{{"libelle": "...", "categorie": "...", "montant": nombre}}]}}.
Si la photo n'est pas un ticket ou est illisible : {{"erreur": "explication courte"}}."""


def lire(t: dict, cfg: dict, key: str) -> dict:
    body = {"contents": [{"parts": [{"text": PROMPT.format(cats=", ".join(CATEGORIES))},
                                    {"inline_data": {"mime_type": t.get("mime") or "image/jpeg", "data": t["data"]}}]}],
            "generationConfig": {"responseMimeType": "application/json", "temperature": 0}}
    for model in [cfg["gemini"]["modele"]] + list(cfg["gemini"].get("modeles_secours", [])):
        for attempt in range(3):
            try:
                data = _call(model, body, key)
                return json.loads(data["candidates"][0]["content"]["parts"][0]["text"])
            except urllib.error.HTTPError as e:
                print(f"Gemini {model} : HTTP {e.code}")
                if e.code in (429, 500, 503) and attempt < 2:
                    time.sleep(15 * (attempt + 1))
                    continue
                break
            except Exception as e:  # réponse illisible, réseau…
                print(f"Gemini {model} : {type(e).__name__}")
                break
    return {"erreur": "Lecture impossible pour l'instant : saisis ce ticket à la main."}


def main() -> int:
    key = os.environ.get("GEMINI_API_KEY", "").strip()
    cfg = yaml.safe_load((ROOT / "config/settings.yaml").read_text())
    tickets = webapp.call("tickets")["tickets"]
    for t in tickets:
        if key:
            r = lire(t, cfg, key)
        else:  # simulateur : résultat de démonstration
            r = {"date": "2026-12-01", "magasin": "Céramique & Co", "numero": "T-0001", "total": 61.4, "lignes": [
                {"libelle": "Grès chamotté 10 kg", "categorie": "Terre", "montant": 38.9},
                {"libelle": "Éponges et estèque", "categorie": "Matériel", "montant": 22.5}]}
        n = webapp.call("ticket_resultat", id=t["id"], resultat=r)["lignes"]
        print(f"Ticket {t['id']} : {n} dépense(s)" + (f" — {r.get('erreur')}" if r.get("erreur") else ""))
    if not tickets:
        print("Aucun ticket en attente.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
