"""Copie la grille de prix (config/pricing.yaml) pour Apps Script : apps-script/Grille.js.

Le back-office s'en sert pour proposer les prix d'un clic quand la mesure manque,
et pour recalculer le prix quand Yara corrige le type ou les dimensions.
Usage : python pipeline/export_grid.py  (après chaque modification de la grille)
"""
import json
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
grid = yaml.safe_load((ROOT / "config/pricing.yaml").read_text())
out = ROOT / "apps-script/Grille.js"
out.write_text("/** Grille de prix : copie générée de config/pricing.yaml (python pipeline/export_grid.py). Ne pas modifier ici. */\n"
               "var GRILLE = " + json.dumps(grid, ensure_ascii=False, indent=1) + ";\n")
print(out)
