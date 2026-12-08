"""Une page par pièce : respire-ceramique.fr/p/<nom-de-la-piece>-<5 car.>/

Chaque page est le site lui-même (même carrousel, mêmes filtres), ouvert directement sur la pièce, avec
son titre, sa description et sa photo pour Google et pour l'aperçu d'un lien partagé (WhatsApp, mail…).
Lancé par le workflow « Site » après la synchronisation du catalogue ; les pages ne sont pas enregistrées
dans le dépôt, seulement publiées. Écrit aussi site/sitemap.xml avec toutes les pièces.

Le même découpage du nom existe dans site/assets/app.js et site/gestion/admin.js (fonction slug).
"""
from __future__ import annotations

import html
import json
import re
import shutil
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "site"
BASE = "https://respire-ceramique.fr"


def slug(p: dict) -> str:
    t = unicodedata.normalize("NFD", str(p.get("nom") or p.get("type") or "piece"))
    t = "".join(c for c in t if unicodedata.category(c) != "Mn").lower()
    t = re.sub(r"[^a-z0-9]+", "-", t).strip("-")[:50].strip("-") or "piece"
    return f"{t}-{p['id'][-5:]}"


def dims(p: dict) -> str:
    cm = lambda mm: f"{mm / 10:g}".replace(".", ",") + " cm"
    if p.get("longueur_mm") and p.get("largeur_mm"):
        return f"{cm(p['longueur_mm'])[:-3]} × {cm(p['largeur_mm'])}"
    parts = []
    if p.get("diametre_mm"):
        parts.append("Ø " + cm(p["diametre_mm"]))
    if p.get("hauteur_mm"):
        parts.append("H " + cm(p["hauteur_mm"]))
    return " · ".join(parts)


def page(model: str, p: dict) -> str:
    nom = p.get("nom") or p.get("type", "").capitalize()
    url = f"{BASE}/p/{slug(p)}/"
    desc = " ".join(str(p.get("description") or "").split())
    resume = " · ".join(x for x in [dims(p), f"{p['prix']} €" if p.get("prix") else ""] if x)
    og_desc = (resume + (". " if resume and desc else "") + desc)[:300]
    img = f"{BASE}/{p['photos'][0]['src']}" if p.get("photos") else f"{BASE}/assets/img/apercu.jpg"
    dispo = {"publiee": "InStock", "reservee": "LimitedAvailability", "vendue": "SoldOut"}.get(p.get("statut"), "InStock")
    ld = {"@context": "https://schema.org", "@type": "Product", "name": nom, "description": desc or nom,
          "image": [f"{BASE}/{ph['src']}" for ph in p.get("photos", [])[:4]] or [img], "url": url,
          "brand": {"@type": "Brand", "name": "Respire céramique"}, "category": "Céramique faite main",
          "offers": {"@type": "Offer", "price": p.get("prix") or 0, "priceCurrency": "EUR", "url": url,
                     "availability": f"https://schema.org/{dispo}",
                     "seller": {"@type": "Organization", "name": "Respire céramique"}}}
    e = lambda s: html.escape(str(s), quote=True)
    tete = (f'<base href="/">\n<meta name="respire-piece" content="{e(p["id"])}">\n'
            f'<title>{e(nom)} · Respire céramique</title>\n'
            f'<meta name="description" content="{e(og_desc[:160])}">\n'
            f'<link rel="canonical" href="{url}">\n'
            f'<meta property="og:type" content="product">\n<meta property="og:site_name" content="Respire céramique">\n'
            f'<meta property="og:title" content="{e(nom)}">\n<meta property="og:description" content="{e(og_desc)}">\n'
            f'<meta property="og:url" content="{url}">\n<meta property="og:image" content="{e(img)}">\n'
            f'<meta property="og:locale" content="fr_FR">\n<meta name="twitter:card" content="summary_large_image">\n'
            f'<script type="application/ld+json">\n{json.dumps(ld, ensure_ascii=False)}\n</script>\n')
    h = model
    h = re.sub(r"<title>.*?</title>\n", "", h, count=1)
    h = re.sub(r'<meta name="description"[^>]*>\n', "", h, count=1)
    h = re.sub(r'<link rel="canonical"[^>]*>\n', "", h, count=1)
    h = re.sub(r'<meta property="og:[^>]*>\n', "", h)
    h = re.sub(r'<meta name="twitter:card"[^>]*>\n', "", h)
    h = re.sub(r'<script type="application/ld\+json">.*?</script>\n', "", h, count=1, flags=re.S)
    return h.replace('<meta charset="utf-8">\n', '<meta charset="utf-8">\n' + tete, 1)


def main() -> int:
    model = (SITE / "index.html").read_text(encoding="utf-8")
    pieces = [p for p in json.loads((SITE / "data/pieces.json").read_text(encoding="utf-8"))
              if p.get("statut") in ("publiee", "reservee", "vendue")]
    out = SITE / "p"
    shutil.rmtree(out, ignore_errors=True)
    for p in pieces:
        d = out / slug(p)
        d.mkdir(parents=True, exist_ok=True)
        (d / "index.html").write_text(page(model, p), encoding="utf-8")
    urls = [(f"{BASE}/", "daily", "1.0")] + [(f"{BASE}/p/{slug(p)}/", "weekly", "0.8") for p in pieces if p.get("statut") != "vendue"] \
        + [(f"{BASE}/mentions-legales.html", "yearly", "0.2"), (f"{BASE}/confidentialite.html", "yearly", "0.2")]
    (SITE / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                                      + "".join(f"  <url><loc>{u}</loc><changefreq>{c}</changefreq><priority>{pr}</priority></url>\n" for u, c, pr in urls)
                                      + "</urlset>\n", encoding="utf-8")
    print(f"{len(pieces)} pages de pièces écrites dans site/p/")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
