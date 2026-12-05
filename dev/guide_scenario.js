// Joue un scénario dans le simulateur et prépare les écrans du guide utilisateur.
// (node dev/guide_scenario.js, simulateur lancé) -> design/guide/ecrans/*.html + urls.json
const fs = require("fs"), path = require("path");
const B = "http://localhost:" + (process.env.PORT || 8787);
const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "design/guide/ecrans");
const st = () => JSON.parse(fs.readFileSync(path.join(ROOT, "dev/state/state.json"), "utf8"));
const post = (u, b) => fetch(B + u, { method: "POST", body: typeof b === "string" ? b : JSON.stringify(b), redirect: "manual" });
const links = (m) => [...m.html.matchAll(/href="([^"]+)"/g)].map((x) => x[1].replace(/&amp;/g, "&"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const mailFile = (m, name) => {
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>body{margin:0;padding:28px;background:#fff}</style></head><body>${m.html.replace(/src="\/mailimg/g, `src="${B}/mailimg`)}</body></html>`;
  fs.writeFileSync(path.join(OUT, name + ".html"), html);
};
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  await post("/admin/reset", ""); await post("/admin/scan", "");
  while (st().outbox.length < 5) await sleep(500);
  const urls = {};
  const vase = st().outbox.find((m) => /Vase/.test(m.subject));
  mailFile(vase, "mail-validation");
  urls.corriger = links(vase).find((l) => /action=correct/.test(l));
  urls.publier = links(vase).find((l) => /op=publish/.test(l));
  for (const m of st().outbox) {
    const u = new URL(links(m).find((l) => /op=publish/.test(l)));
    await post("/run", { fn: "runAction", args: ["publish", u.searchParams.get("id"), u.searchParams.get("sig")] });
  }
  const ids = Object.keys((await (await fetch(B + "/exec?action=status")).json()).pieces);
  const tasse = ids.find((k) => k.startsWith("tasse"));
  await post("/exec", { action: "reserve", pieceId: tasse, prenom: "Léa", contact: "lea@exemple.fr", message: "Bonjour ! Je peux passer la chercher samedi matin ?" });
  await post("/exec", { action: "notify", pieceId: tasse, email: "marc@exemple.fr" });
  const resa = st().outbox.find((m) => /Réservation de Léa : Tasse/.test(m.subject));
  mailFile(resa, "mail-reservation");
  urls.vendue = links(resa).find((l) => /op=sold/.test(l));
  urls.annuler = links(resa).find((l) => /op=cancel/.test(l));
  await post("/admin/daily", "days=7");
  mailFile(st().outbox.find((m) => /Rappel/.test(m.subject)), "mail-rappel");
  await sleep(9000); // laisser la synchronisation du site se faire
  fs.writeFileSync(path.join(OUT, "urls.json"), JSON.stringify(urls, null, 1));
  console.log("ok", Object.keys(urls));
})();
