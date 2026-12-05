"""Prix suggéré à partir de la grille config/pricing.yaml (règles, pas d'IA)."""
from __future__ import annotations

import math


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
    """Renvoie (prix en euros, explication)."""
    rule = grid["types"].get(piece_type, grid["par_defaut"])
    known = piece_type in grid["types"]
    d = main_dimension(dims, rule["dimension"])
    if d is None:
        return None, "dimension manquante"
    price = None
    for upto, p in rule["paliers"]:
        if d <= upto:
            price = p
            break
    if price is None:
        last_upto, last_p = rule["paliers"][-1]
        price = last_p + rule["increment_par_cm"] * math.ceil((d - last_upto) / 10)
    step = grid.get("arrondi_euros", 5)
    price = int(max(step, round(price / step) * step))
    why = f"{rule['dimension']} = {d:.0f} mm" + ("" if known else f" (type « {piece_type} » absent de la grille : règle par défaut)")
    return price, why
