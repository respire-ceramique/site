// Prépare un état de démonstration : 5 pièces publiées, la tasse réservée. (node dev/demo.js, simulateur lancé)
const fs = require("fs"), path = require("path");
const B = "http://localhost:" + (process.env.PORT || 8787);
const STATE = path.join(__dirname, "state/state.json");
const st = () => JSON.parse(fs.readFileSync(STATE, "utf8"));
const post = (u, b) => fetch(B + u, { method: "POST", body: typeof b === "string" ? b : JSON.stringify(b), redirect: "manual" });
(async () => {
  await post("/admin/reset", ""); await post("/admin/scan", "");
  while (st().outbox.length < 5) await new Promise((r) => setTimeout(r, 500));
  // Textes de démonstration repris des légendes Instagram de Yara (en production : Gemini)
  const TEXTES = {
    bol: "Un tout petit bol avec cette nouvelle terre mouchetée.",
    tasse: "Une tasse (taille normale !) en émail paon.",
    vase: "Tout petit vase bleu constellation.",
    "porte-savon": "Le porte-savon du dimanche.",
    assiette: "Pour les petites choses du quotidien, avec son trait de couleur.",
  };
  for (const m of st().outbox) {
    const u = new URL([...m.html.matchAll(/href="([^"]+)"/g)].map((x) => x[1].replace(/&amp;/g, "&")).find((l) => /action=correct/.test(l)));
    const id = u.searchParams.get("id");
    const s = st(), cols = s.sheets[s.props.SHEET_ID].Pieces[0];
    const row = s.sheets[s.props.SHEET_ID].Pieces.find((r) => r[0] === id);
    const v = (c) => row[cols.indexOf(c)];
    const cm = (mm) => (mm ? String(mm / 10) : "");
    await post("/run", { fn: "saveCorrection", args: [id, u.searchParams.get("sig"), {
      type: v("type"), prix: String(v("prix")), hauteur_cm: cm(v("hauteur_mm")), diametre_cm: cm(v("diametre_mm")),
      longueur_cm: cm(v("longueur_mm")), largeur_cm: cm(v("largeur_mm")), description: TEXTES[v("type")] || "",
      photos: JSON.parse(String(v("photos")).replace(/^'/, "")) }, true] });
  }
  const tasse = Object.keys((await (await fetch(B + "/exec?action=status")).json()).pieces).find((k) => k.startsWith("tasse"));
  await post("/exec", { action: "reserve", pieceId: tasse, prenom: "Léa", contact: "lea@exemple.test", message: "Je peux passer samedi ?" });
  await new Promise((r) => setTimeout(r, 8000));
  console.log("Démo prête : " + B + "/  et  " + B + "/admin");
})();
