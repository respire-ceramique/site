"""Client de l'application web Apps Script de Yara (appels protégés par une clé partagée)."""
from __future__ import annotations

import base64
import json
import os
import urllib.request


def call(action: str, **payload) -> dict:
    url = os.environ["RESPIRE_WEBAPP_URL"]
    body = json.dumps({"action": action, "key": os.environ["RESPIRE_KEY"].strip(), **payload}).encode()
    # text/plain : Apps Script lit le corps tel quel ; la redirection 302 de Google
    # est suivie automatiquement (en GET, comme attendu).
    req = urllib.request.Request(url, data=body, method="POST", headers={"Content-Type": "text/plain"})
    with urllib.request.urlopen(req, timeout=120) as r:
        out = json.load(r)
    if not out.get("ok"):
        raise RuntimeError(f"{action} : {out.get('error') or out}")
    return out


def download(file_id: str) -> tuple[str, bytes]:
    out = call("file", id=file_id)
    return out["name"], base64.b64decode(out["data"])
