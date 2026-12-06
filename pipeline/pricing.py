"""Prix suggéré à partir de la grille config/pricing.yaml (règles, pas d'IA)."""
from __future__ import annotations

import unicodedata


def main_dimension(dims: dict, key: str) -> float | None:
    if key == "plus_grande":
        vals = [v for v in dims.values() if v]
        return max(vals) if vals else None
    v = dims.get(key)
    if v is None and key == "diametre_mm":  # pièce ovale : on prend la longueur
        v = dims.get("longueur_mm")
    if v is None and key == "longueur_mm":
        v = dims.get("diametre_mm")
    return v


def suggest_price(piece_type: str, dims: dict, grid: dict) -> tuple[int | None, str]:
    """Renvoie (prix en euros, explication) ; (None, raison) si pas de prix suggéré."""
    piece_type = unicodedata.normalize("NFC", piece_type or "").lower()  # « é » décomposé (Mac, iPhone)
    t = grid.get("alias", {}).get(piece_type, piece_type)
    rule = grid["types"].get(t)
    if rule is None:
        return None, f"type « {piece_type} » sans prix dans la grille : à saisir"
    if "prix" in rule:
        return int(rule["prix"]), "prix unique"
    d = main_dimension(dims, rule["dimension"])
    if d is None:
        return None, "dimension manquante"
    price = next((p for upto, p in rule["paliers"] if d <= upto), rule["au_dela"])
    step = grid.get("arrondi_euros", 1)
    return int(round(price / step) * step), f"{rule['dimension']} = {d:.0f} mm"
