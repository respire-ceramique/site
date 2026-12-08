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
  urls.corriger = links(vase).find((l) => /op=correct/.test(l));
  urls.publier = links(vase).find((l) => /op=publish/.test(l));
  for (const m of st().outbox) {
    if (m.subject === vase.subject) continue;  // le vase reste « à valider » : captures de « Corriger » et « Publier » avec leurs deux boutons
    const u0 = new URL(links(m).find((l) => /op=publish/.test(l)));
    const u = { searchParams: new URLSearchParams(u0.hash ? u0.hash.slice(1) : u0.search) };  // paramètres dans l'ancre (#op=…)
    await post("/run", { fn: "runAction", args: ["publish", u.searchParams.get("id"), u.searchParams.get("sig")] });
  }
  const ids = Object.keys((await (await fetch(B + "/exec?action=status")).json()).pieces);
  const tasse = ids.find((k) => k.startsWith("tasse"));
  await post("/exec", { action: "reserve", pieceId: tasse, prenom: "Léa", contact: "lea@exemple.fr", message: "Bonjour ! Je peux passer la chercher samedi matin ?" });
  await post("/exec", { action: "notify", pieceId: tasse, email: "marc@exemple.fr" });
  const resa = st().outbox.find((m) => /Léa a eu un coup de cœur pour .*Tasse/i.test(m.subject));
  mailFile(resa, "mail-reservation");
  urls.vendue = links(resa).find((l) => /op=sold/.test(l));
  urls.annuler = links(resa).find((l) => /op=cancel/.test(l));
  await post("/admin/daily", "days=7");
  mailFile(st().outbox.find((m) => /Rappel/.test(m.subject)), "mail-rappel");
  // back-office : une pièce saisie à la main laissée « à valider », et le lien signé
  const call = async (fn, args) => (await (await post("/admin/call", { fn, args })).json()).result;
  const T = await call("adminToken_", []);
  const dir = path.join(ROOT, "dev/drive/Respire/En ligne");
  const jpg = fs.readdirSync(dir, { recursive: true }).find((f) => /\.jpe?g$/i.test(f) && !/IMG_000[12]/.test(f));
  const data = fs.readFileSync(path.join(dir, jpg)).toString("base64");
  await post("/run", { fn: "adminCreate", args: [T, { type: "bol", nom: "Bol moucheté vert", prix: "", quantite: "1", description: "", publish: false, photos: [{ data, mime: "image/jpeg" }] }] });
  urls.admin = B + "/gestion/#t=" + T;
  // Todo et Post-it de démonstration (échéances relatives au jour de la capture)
  const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  const id = (k) => "demo" + k + "x".repeat(4);
  const todos = [["Commander de la terre blanche", -2, "Haute"], ["Émailler les bols du marché", 0, "Haute"], ["Photos des tasses pour Instagram", 0, null],
    ["Rappeler la galerie de Lyon", 1, "Moyenne"], ["Préparer le stand du marché de Noël", 5, "Moyenne"], ["Nettoyer le four", null, "Basse"]];
  for (const [i, [titre, j, prio]] of todos.entries()) await call("noteSave", [T, { id: id("t" + i), genre: "todo", titre, statut: i === 1 ? "En cours" : "À faire", priorite: prio, echeance: j === null ? null : iso(j) }]);
  await call("noteSave", [T, { id: id("t9"), genre: "todo", titre: "Envoyer la facture à Léa", statut: "Terminé" }]);
  const postits = [["Courses atelier", "", [{ t: "terre blanche 10 kg", done: true }, { t: "engobe bleu", done: false }, { t: "éponges", done: false }], "y", true],
    ["Émail céladon", "Tester sur les tasses, cuisson 1240°. Deux couches au trempé, pas plus.", null, "t", true],
    ["Idées de formes", "Coupe ondulée plus grande\nPichet à bec pincé\nSuspension avec motif carreaux", null, "c", false],
    ["", "Demander à Cyril pour les étiquettes du marché", null, "", false], ["Marché de Noël", "Samedi 19, 9 h – 18 h\nPrévoir la caisse et le papier de soie", null, "b", false]];
  for (const [i, [titre, texte, items, couleur, epingle]] of postits.entries()) await call("noteSave", [T, { id: id("p" + i), genre: "postit", titre, texte, items, couleur, epingle }]);
  // statistiques de démo (visites inventées) pour la capture de l'onglet Statistiques
  const tout = await (await fetch(B + "/admin/call", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fn: "all_", args: ["Pieces"] }) })).json();
  await fetch(B + "/admin/call", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fn: "simStatsDemo", args: [tout.result.filter((p) => ["publiee", "reservee", "vendue"].includes(p.statut)).map((p) => p.id)] }) });
  // quelques lignes de comptes (dépenses et un marché)
  for (const l of [{ sens: "depense", libelle: "Terre blanche 10 kg", montant: "23,90", categorie: "Terre" }, { sens: "depense", libelle: "Émail bleu nuit", montant: "18,50", categorie: "Émail" },
    { sens: "recette", libelle: "Marché de Noël de Saint-Didier", montant: "185", categorie: "Marché", note: "7 pièces, espèces et carte" }]) await call("adminCompteSave", [T, l]);
  // deux inscrits à la prochaine fournée (carte et panneau « Annoncer la fournée »)
  for (const email of ["zoe@exemple.test", "marc@exemple.test"]) await fetch(B + "/exec", { method: "POST", body: JSON.stringify({ action: "fournee", email }) });
  await sleep(9000); // laisser la synchronisation du site se faire
  fs.writeFileSync(path.join(OUT, "urls.json"), JSON.stringify(urls, null, 1));
  console.log("ok", Object.keys(urls));
})();
