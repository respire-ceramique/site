"""Diagnostic Gemini (lancé à la main depuis GitHub) : modèles accessibles et appel texte minimal.

N'affiche jamais la clé ; n'envoie aucune photo.
"""
import json
import os
import urllib.error
import urllib.request
from pathlib import Path

import yaml

key = os.environ.get("GEMINI_API_KEY", "").strip()
cfg = yaml.safe_load((Path(__file__).resolve().parents[1] / "config/settings.yaml").read_text())["gemini"]
if not key:
    raise SystemExit("GEMINI_API_KEY absente")
H = {"x-goog-api-key": key, "Content-Type": "application/json"}
try:
    with urllib.request.urlopen(urllib.request.Request("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", headers=H), timeout=30) as r:
        names = [m["name"].split("/")[-1] for m in json.load(r).get("models", [])
                 if "generateContent" in m.get("supportedGenerationMethods", [])]
    print("Modèles « flash » accessibles :", ", ".join(n for n in names if "flash" in n))
except urllib.error.HTTPError as e:
    print("Liste des modèles : HTTP", e.code, e.read().decode()[:300])
for model in [cfg["modele"]] + cfg.get("modeles_secours", []):
    body = {"contents": [{"parts": [{"text": "Réponds juste : ok"}]}]}
    req = urllib.request.Request(f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
                                 data=json.dumps(body).encode(), headers=H, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            print(model, ": OK ->", json.load(r)["candidates"][0]["content"]["parts"][0]["text"].strip()[:40])
    except urllib.error.HTTPError as e:
        print(model, ": HTTP", e.code, e.read().decode()[:300].replace("\n", " "))
