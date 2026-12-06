"""Reconstruit les données du site à partir du registre tenu par Apps Script.

- écrit site/data/pieces.json (pièces disponibles, réservées ou vendues ; jamais les retirées) ;
- télécharge les photos de présentation manquantes, les redimensionne et
  supprime toutes les métadonnées (EXIF, dont la position GPS de l'atelier) ;
- supprime les photos des pièces qui ne sont plus en ligne.
Ne touche jamais aux photos de mesure : Apps Script ne les fournit pas au catalogue.
"""
from __future__ import annotations

import hashlib
import io
import json
import os
import shutil
import sys
from pathlib import Path

import yaml
from PIL import Image, ImageOps

try:  # photos HEIC des iPhone
    from pillow_heif import register_heif_opener
    register_heif_opener()
except ImportError:
    pass

sys.path.insert(0, str(Path(__file__).parent))
import webapp  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
SITE = Path(os.environ.get("RESPIRE_SITE_DIR", ROOT / "site"))  # le simulateur écrit ailleurs
PUBLIC_FIELDS = ("id", "type", "nom", "statut", "hauteur_mm", "diametre_mm", "longueur_mm", "largeur_mm",
                 "prix", "description", "publieLe", "quantite", "dispo")


def img_name(file_id: str) -> str:
    return hashlib.sha1(file_id.encode()).hexdigest()[:12]


def save_resized(data: bytes, dest: Path, side: int) -> None:
    im = ImageOps.exif_transpose(Image.open(io.BytesIO(data))).convert("RGB")
    im.thumbnail((side, side), Image.LANCZOS)
    dest.parent.mkdir(parents=True, exist_ok=True)
    im.save(dest, "JPEG", quality=84, optimize=True, progressive=True)  # sans exif=


def main() -> int:
    cfg = yaml.safe_load((ROOT / "config/settings.yaml").read_text())["site"]
    catalogue = webapp.call("catalogue")["pieces"]
    online = [p for p in catalogue if p.get("statut") in ("publiee", "reservee", "vendue")]
    out = []
    keep_dirs = set()
    for p in online:
        d = SITE / "images" / p["id"]
        keep_dirs.add(d.name)
        photos = []
        for fid in p.get("photos", []):
            n = img_name(fid)
            full, thumb = d / f"{n}.jpg", d / f"{n}_v.jpg"
            if not (full.exists() and thumb.exists()):
                _, data = webapp.download(fid)
                save_resized(data, full, cfg["photo_cote_px"])
                save_resized(data, thumb, cfg["vignette_cote_px"])
                print("photo", full.name)
            photos.append({"src": f"images/{p['id']}/{n}.jpg", "vignette": f"images/{p['id']}/{n}_v.jpg"})
        # retirer les photos que Yara a écartées lors d'une correction
        wanted = {Path(x["src"]).name for x in photos} | {Path(x["vignette"]).name for x in photos}
        for f in d.glob("*.jpg") if d.exists() else []:
            if f.name not in wanted:
                f.unlink()
        out.append({**{k: p.get(k) for k in PUBLIC_FIELDS}, "photos": photos})
    for d in (SITE / "images").glob("*"):
        if d.is_dir() and d.name not in keep_dirs:
            shutil.rmtree(d)
            print("retirée", d.name)
    out.sort(key=lambda x: x.get("publieLe") or "", reverse=True)
    (SITE / "data").mkdir(parents=True, exist_ok=True)
    (SITE / "data/pieces.json").write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n")
    print(f"{len(out)} pièce(s) en ligne")
    return 0


if __name__ == "__main__":
    sys.exit(main())
