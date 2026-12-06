"""Reconstruit les données du site à partir du registre tenu par Apps Script.

- écrit site/data/pieces.json (pièces disponibles, réservées ou vendues ; jamais les retirées) ;
- télécharge les photos de présentation manquantes, les redimensionne et
  supprime toutes les métadonnées (EXIF, dont la position GPS de l'atelier) ;
- compresse les vidéos (720p au plus, 30 s au plus, sans le son) avec une image d'aperçu ;
- supprime les photos et vidéos des pièces qui ne sont plus en ligne.
Ne touche jamais aux photos de mesure : Apps Script ne les fournit pas au catalogue.
"""
from __future__ import annotations

import hashlib
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile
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


VIDEO_MAX_S = 30


def ffmpeg() -> str:
    import imageio_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()


def save_video(src: Path, dest: Path, poster: Path, side: int) -> None:
    """Vidéo légère pour le web : H.264, 720p au plus, sans le son (lecture muette en boucle),
    métadonnées retirées (position GPS), démarrage immédiat (faststart)."""
    dest.parent.mkdir(parents=True, exist_ok=True)
    scale = "scale='min(1280,iw)':'min(1280,ih)':force_original_aspect_ratio=decrease,scale=trunc(iw/2)*2:trunc(ih/2)*2"
    subprocess.run([ffmpeg(), "-v", "error", "-y", "-i", str(src), "-t", str(VIDEO_MAX_S), "-vf", scale,
                    "-c:v", "libx264", "-preset", "slow", "-crf", "27", "-pix_fmt", "yuv420p", "-an",
                    "-map_metadata", "-1", "-movflags", "+faststart", str(dest)], check=True)
    tmp = poster.with_suffix(".png")
    subprocess.run([ffmpeg(), "-v", "error", "-y", "-ss", "0.3", "-i", str(dest), "-frames:v", "1", str(tmp)], check=True)
    save_resized(tmp.read_bytes(), poster, side)
    tmp.unlink()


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
        videos = []
        for fid in p.get("videos", []):
            n = img_name(fid)
            mp4, poster = d / f"{n}.mp4", d / f"{n}_p.jpg"
            if not (mp4.exists() and poster.exists()):
                try:
                    with tempfile.TemporaryDirectory() as tmp:
                        raw = Path(tmp) / "source"
                        webapp.download_large(fid, raw)
                        save_video(raw, mp4, poster, cfg["photo_cote_px"])
                    print("vidéo", mp4.name, f"{mp4.stat().st_size / 1e6:.1f} Mo")
                except Exception as e:  # une vidéo illisible ne bloque pas le reste du site
                    print("vidéo ignorée", fid, type(e).__name__, e)
                    mp4.unlink(missing_ok=True)
                    poster.unlink(missing_ok=True)
                    continue
            videos.append({"src": f"images/{p['id']}/{n}.mp4", "poster": f"images/{p['id']}/{n}_p.jpg"})
        # retirer les photos et vidéos que Yara a écartées lors d'une correction
        wanted = {Path(x[k]).name for x in photos for k in ("src", "vignette")} | {Path(x[k]).name for x in videos for k in ("src", "poster")}
        for f in d.glob("*") if d.exists() else []:
            if f.is_file() and f.name not in wanted:
                f.unlink()
        out.append({**{k: p.get(k) for k in PUBLIC_FIELDS}, "photos": photos, "videos": videos})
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
