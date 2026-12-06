"""Analyse les pièces déposées : mesure, prix suggéré, type et phrase.

Lancé par GitHub Actions (événement « analyse » envoyé par Apps Script).
Récupère la liste des pièces en attente, analyse chacune, renvoie le résultat
à Apps Script, qui envoie alors le mail de validation à Yara.
Rien n'est publié ici.
"""
from __future__ import annotations

import sys
import tempfile
import traceback
from pathlib import Path

import yaml

sys.path.insert(0, str(Path(__file__).parent))
import webapp  # noqa: E402
from describe import describe, locate_piece  # noqa: E402
from measure import measure_piece  # noqa: E402
from pricing import suggest_price  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
IMAGE_EXT = (".jpg", ".jpeg", ".png", ".heic", ".webp")


def dims_text(d: dict) -> str:
    names = {"hauteur_mm": "hauteur", "diametre_mm": "diamètre", "longueur_mm": "longueur", "largeur_mm": "largeur"}
    parts = [f"{names[k]} {v / 10:g} cm" for k, v in d.items() if v]
    return ", ".join(parts) or "inconnues"


def analyse_one(piece: dict, cfg: dict, grid: dict) -> dict:
    with tempfile.TemporaryDirectory() as tmp:
        local = {}
        for f in piece["files"]:
            if not f["name"].lower().endswith(IMAGE_EXT):
                continue
            name, data = webapp.download(f["id"])
            p = Path(tmp) / f"{len(local):02d}_{Path(name).name}"
            p.write_bytes(data)
            local[str(p)] = f["id"]
        if not local:
            return {"alertes": ["Aucune photo exploitable dans le dossier."], "photos": [], "photos_mesure": []}
        m, presentation = measure_piece(sorted(local), cfg, piece["type"],
                                        locate=lambda img, card: locate_piece(img, card, cfg))
        dims = {k: getattr(m, k) for k in ("hauteur_mm", "diametre_mm", "longueur_mm", "largeur_mm")}
        prix, why = suggest_price(piece["type"], dims, grid)
        txt = describe(piece["type"], dims_text(dims), presentation, cfg,
                       nom=piece.get("nom", ""), consignes=piece.get("consignes", ""))
        alertes = list(m.alertes)
        if txt["doute"]:
            alertes.append("Texte : " + txt["doute"])
        if txt["type"] != piece["type"]:
            alertes.append(f"Gemini voit plutôt un(e) « {txt['type']} » (dossier : « {piece['type']} »).")
        if prix is None:
            alertes.append("Prix non calculé : " + why)
        return {
            **dims,
            "type_suggere": txt["type"],
            "prix_suggere": prix,
            "prix_explication": why,
            "description": txt["phrase"],
            "titre": txt.get("titre", ""),
            "photos": [local[p] for p in presentation],
            "photos_mesure": [local[p] for p in m.photos_mesure],
            "alertes": alertes,
        }


def main() -> int:
    cfg = yaml.safe_load((ROOT / "config/settings.yaml").read_text())
    grid = yaml.safe_load((ROOT / "config/pricing.yaml").read_text())
    pending = webapp.call("pending")["pieces"]
    print(f"{len(pending)} pièce(s) à analyser")
    failures = 0
    for piece in pending:
        try:
            result = analyse_one(piece, cfg, grid)
        except Exception as e:
            traceback.print_exc()
            failures += 1
            result = {"alertes": [f"Analyse impossible : {type(e).__name__}"], "photos": [], "photos_mesure": []}
        webapp.call("analysis", id=piece["id"], result=result)
        print(" -", piece["id"], "ok" if not result.get("alertes") else result["alertes"])
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
