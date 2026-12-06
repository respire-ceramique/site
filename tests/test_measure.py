"""Compare la mesure OpenCV à la vérité terrain des pièces de synthèse.

Usage : python tests/test_measure.py [dossier]   (après dev/make_fake_pieces.py)
Attention : des images de synthèse valident la mécanique, pas la précision réelle.
"""
import json
import sys
from pathlib import Path

import yaml

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "pipeline"))
from measure import measure_piece  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
cfg = yaml.safe_load((ROOT / "config/settings.yaml").read_text())
drive = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "dev/drive/À publier"
truth = json.loads((drive.parent / "verite_terrain.json").read_text())

worst = 0.0
for name, t in truth.items():
    paths = sorted((drive / name).glob("*.jpg"))
    m, pres = measure_piece(paths, cfg, name)
    line = [name]
    for k, v in t.items():
        got = getattr(m, k)
        err = None if got is None else (got - v) / v * 100
        worst = max(worst, abs(err) if err is not None else 999)
        line.append(f"{k}={got} (réel {v}, {'?' if err is None else f'{err:+.0f} %'})")
    line.append(f"présentation={[Path(p).name for p in pres]}")
    print(" | ".join(line))
    for a in m.alertes:
        print("   alerte:", a)
print(f"écart max : {worst:.0f} %")
sys.exit(0 if worst <= 10 else 1)
