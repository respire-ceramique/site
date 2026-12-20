#!/usr/bin/env node
/*
 * Test de bout en bout sur le simulateur (dev/sim.js doit tourner : node dev/sim.js).
 * Rejoue le parcours complet : dépôt -> analyse -> mail -> Publier / Corriger ->
 * réservation -> alerte -> relances J+7 -> annulation -> réservation -> vendue -> retrait ->
 * vente par déplacement manuel du dossier.
 * Usage : node tests/e2e.js
 */
"use strict";
const fs = require("fs");
const path = require("path");
const assert = require("assert");
const ROOT = path.resolve(__dirname, "..");
const B = "http://localhost:" + (process.env.PORT || 8787);
const STATE = path.join(ROOT, "dev/state/state.json");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const state = () => JSON.parse(fs.readFileSync(STATE, "utf8"));
const post = (url, body) => fetch(B + url, { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body), redirect: "manual" });
const api = async (d) => (await post("/exec", d)).json();
const status = async () => (await (await fetch(B + "/exec?action=status")).json()).pieces;
const links = (m) => [...m.html.matchAll(/href="([^"]+)"/g)].map((x) => x[1].replace(/&amp;/g, "&"));
const lastMail = (pred) => state().outbox.filter(pred).pop();
// Liens des mails : page de gestion du site, paramètres dans l'ancre (#op=…&id=…&sig=…)
const q = (url) => { const u = new URL(url); return new URLSearchParams(u.hash ? u.hash.slice(1) : u.search); };
const rpc = async (fn, args) => (await post("/exec", { action: "rpc", fn, args })).json();
async function click(url) {
  const u = q(url);
  const r = await rpc("runAction", [u.get("op"), u.get("id"), u.get("sig")]);
  return r.ok ? r.result : "ERREUR " + r.error;
}
async function until(fn, label, ms = 60000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { const v = await fn(); if (v) return v; await sleep(500); }
  throw new Error("Délai dépassé : " + label);
}
const site = () => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, "dev/state/site/data/pieces.json"), "utf8")); } catch (e) { return []; } };
let n = 0;
const ok = (msg) => console.log(`  ✓ ${++n}. ${msg}`);

(async () => {
  await post("/admin/reset", "");
  await post("/admin/scan", "");
  await until(() => state().outbox.length >= 5, "5 mails de validation", 300000);
  const proposals = state().outbox.filter((m) => /prêt à publier/.test(m.subject));
  assert.strictEqual(proposals.length, 5);
  ok("dépôt détecté, 5 pièces analysées, 5 mails « à valider »");
  const vaseMail = proposals.find((m) => /Vase/.test(m.subject));
  assert(/hauteur 21 cm · diamètre 11 cm/.test(vaseMail.html), "dimensions du vase");
  assert(/Photos de mesure écartées/.test(vaseMail.html) && /mail\d+_m1/.test(vaseMail.html), "photos de mesure listées");
  ok("mail : dimensions mesurées, photos retenues et photos de mesure écartées");

  const pub = (m) => links(m).find((l) => /op=publish/.test(l));
  const id = (m) => q(pub(m)).get("id");
  assert.match(await click(pub(vaseMail)), /C'est parti/);
  assert.match(await click(pub(vaseMail).replace(/sig=[^&]+/, "sig=faux")), /ERREUR Lien invalide/);
  ok("Publier fonctionne ; un lien à la signature modifiée est refusé");
  const assietteMail = proposals.find((m) => /Assiette/.test(m.subject));
  const priceLink = links(assietteMail).find((l) => /op=price/.test(l));
  assert(priceLink, "bouton « Publier à un autre prix » dans le mail");
  const [aid, aprix] = q(priceLink).get("id").split("@");
  assert.match(await click(priceLink.replace(/(%40|@)\d+/, "$11")), /ERREUR Lien invalide/);
  assert.match(await click(priceLink), /C'est parti/);
  const ap = (await (await post("/admin/call", { fn: "get_", args: ["Pieces", aid] })).json()).result;
  assert.strictEqual(Number(ap.prix), Number(aprix), "pièce publiée au prix choisi dans le mail");
  ok("mail « à valider » : publier directement à un autre prix de la grille (prix signé)");

  const bolMail = proposals.find((m) => /Bol/.test(m.subject));
  const corrUrl = links(bolMail).find((l) => /op=correct/.test(l));
  assert(/\/gestion\/action\.html#op=correct/.test(corrUrl), "bouton Corriger vers la page du site");
  const corr = { searchParams: q(corrUrl) };
  const r = await rpc("saveCorrection", [corr.searchParams.get("id"), corr.searchParams.get("sig"),
    { type: "bol", prix: "28", hauteur_cm: "7", diametre_cm: "13", description: "Texte corrigé.", photos: [] }, true]);
  assert(!r.ok && /au moins une photo/.test(r.error), "publication refusée sans photo");
  assert.strictEqual(JSON.parse(state().sheets[state().props.SHEET_ID].Pieces.find((x) => x[0] === corr.searchParams.get("id"))[12]).length, 2, "rien enregistré");
  ok("Corriger : refusé sans photo cochée, et rien n'est enregistré");

  const bolId = id(bolMail), vaseId = id(vaseMail);
  await until(async () => site().some((p) => p.id === vaseId), "vase sur le site");
  const photoFiles = fs.readdirSync(path.join(ROOT, "dev/state/site/images", vaseId));
  const vasePhotos = site().find((p) => p.id === vaseId).photos.length;
  const presentation = fs.readdirSync(path.join(ROOT, "dev/drive/Respire/En ligne/vase")).length - 2; // moins les 2 photos de mesure
  assert.strictEqual(vasePhotos, presentation, "toutes les photos de présentation, et elles seules");
  assert.strictEqual(photoFiles.length, 2 * vasePhotos, "grande image + vignette par photo");
  ok(`le site reçoit le vase avec ${vasePhotos} photo(s) de présentation ; les photos de mesure ne sont pas publiées`);

  assert.match(await click(pub(bolMail)), /C'est parti/);
  await until(async () => (await status())[bolId] === "publiee", "bol publié");
  const rLea = await api({ action: "reserve", pieceId: bolId, prenom: "Léa", contact: "lea@exemple.test", message: "Samedi ?" });
  assert(rLea.ok && rLea.dispo === 0 && /^r/.test(rLea.resa), "réservation : " + JSON.stringify(rLea));
  assert((await (await fetch(B + "/exec?action=status")).json()).resas.includes(rLea.resa), "réservation listée comme en cours");
  assert.strictEqual((await status())[bolId], "reservee");
  assert.strictEqual((await api({ action: "reserve", pieceId: bolId, prenom: "Zoé", contact: "0612345678" })).code, "deja_reservee");
  assert.deepStrictEqual(await api({ action: "notify", pieceId: bolId, email: "marc@exemple.test" }), { ok: true });
  ok("réservation : la pièce passe en « réservée », une 2e réservation est refusée, alerte enregistrée");

  const resaMail = lastMail((m) => /Léa a eu un coup de cœur pour .*Bol/i.test(m.subject));
  assert(resaMail && resaMail.replyTo === "lea@exemple.test" && links(resaMail).some((l) => l.startsWith("mailto:lea@")));
  ok("mail de réservation à Yara : Répondre, Vendue, Annuler");

  await post("/admin/daily", "days=6");
  assert(!lastMail((m) => /Rappel/.test(m.subject)), "pas de relance avant J+7");
  await post("/admin/daily", "days=1");
  assert(lastMail((m) => /Rappel : Léa a eu un coup de cœur pour .*Bol/i.test(m.subject)), "relance J+7");
  await post("/admin/daily", "days=3");
  assert.strictEqual(state().outbox.filter((m) => /Rappel/.test(m.subject)).length, 1, "pas de relance à J+10");
  await post("/admin/daily", "days=4");
  assert.strictEqual(state().outbox.filter((m) => /Rappel/.test(m.subject)).length, 2, "relance J+14");
  ok("relances : J+7 puis J+14, rien entre les deux");

  const cancel = links(resaMail).find((l) => /op=cancel/.test(l));
  assert.match(await click(cancel), /1 personne\(s\) en attente prévenue/);
  assert.strictEqual((await status())[bolId], "publiee");
  assert(lastMail((m) => m.to === "marc@exemple.test" && /disponible/.test(m.subject)));
  ok("annulation : la pièce redevient disponible et la personne en attente est prévenue");

  await api({ action: "reserve", pieceId: bolId, prenom: "Zoé", contact: "06 12 34 56 78" });
  const resa2 = lastMail((m) => /Zoé a eu un coup de cœur pour .*Bol/i.test(m.subject));
  assert(links(resa2).some((l) => l === "sms:0612345678"));
  assert.match(await click(links(resa2).find((l) => /op=sold/.test(l))), /Bravo/);
  assert.strictEqual((await status())[bolId], "vendue");
  assert(fs.existsSync(path.join(ROOT, "dev/drive/Respire/Vendues/bol")));
  await until(async () => site().some((p) => p.id === bolId && p.statut === "vendue"), "bol vendu, toujours sur le site");
  assert(fs.existsSync(path.join(ROOT, "dev/state/site/images", bolId)));
  ok("Vendue : reste sur le site (statut vendue, photos gardées), dossier déplacé dans « Vendues »");

  fs.renameSync(path.join(ROOT, "dev/drive/Respire/En ligne/vase"), path.join(ROOT, "dev/drive/Respire/Vendues/vase"));
  await post("/admin/scan", "");
  assert.strictEqual((await status())[vaseId], "vendue");
  ok("vente manuelle : dossier déplacé dans « Vendues » à la main => pièce vendue");

  fs.rmSync(path.join(ROOT, "dev/drive/Respire/Vendues/bol"), { recursive: true });
  await post("/admin/scan", "");
  assert.strictEqual((await status())[bolId], "retiree");
  await until(async () => !site().some((p) => p.id === bolId), "bol retiré du site");
  assert(!fs.existsSync(path.join(ROOT, "dev/state/site/images", bolId)));
  assert(site().some((p) => p.id === vaseId && p.statut === "vendue"), "le vase vendu reste");
  ok("retrait manuel : dossier d'une pièce vendue supprimé => retirée du site (photos comprises)");

  const pf = async (name) => (await (await post("/admin/call", { fn: "parseFolder_", args: [name] })).json()).result;
  assert.deepStrictEqual(await pf("vase bleu nuit - émail constellation, pour une fleur seule"), { nom: "Vase bleu nuit", consignes: "émail constellation, pour une fleur seule", quantite: 1 });
  assert.deepStrictEqual(await pf("vase"), { nom: "", consignes: "", quantite: 1 });
  assert.deepStrictEqual(await pf("Bol 2"), { nom: "", consignes: "", quantite: 1 });
  assert.deepStrictEqual(await pf("tasse rose poudré 3"), { nom: "Tasse rose poudré", consignes: "", quantite: 1 });
  assert.strictEqual((await (await post("/admin/call", { fn: "typeFromFolder_", args: ["vase bleu nuit - émail constellation"] })).json()).result, "vase");
  assert.strictEqual((await (await post("/admin/call", { fn: "typeFromFolder_", args: ["Mini vase pop bleu"] })).json()).result, "vase");
  ok("nom du dossier : titre avant le tiret, indications pour Gemini après, type reconnu dans le nom");

  // Plusieurs exemplaires : la tasse, publiée en 3 exemplaires
  const call = async (fn, ...args) => (await (await post("/admin/call", { fn, args })).json()).result;
  const tasseMail = proposals.find((m) => /Tasse/.test(m.subject));
  const tc = { searchParams: q(links(tasseMail).find((l) => /op=correct/.test(l))) };
  const tasseId = tc.searchParams.get("id");
  const tp = await call("get_", "Pieces", tasseId);
  const tphotos = JSON.parse(tp.photos);
  const rr = await (await post("/run", { fn: "saveCorrection", args: [tasseId, tc.searchParams.get("sig"),
    { type: "tasse", prix: "20", quantite: "3", hauteur_cm: "8", diametre_cm: "7", description: "Tasse.", photos: tphotos }, true] })).json();
  assert(rr.ok, "publication en 3 exemplaires : " + rr.error);
  const dispo = async () => (await (await fetch(B + "/exec?action=status")).json()).dispo[tasseId];
  assert.strictEqual(await dispo(), 3);
  const trop = await api({ action: "reserve", pieceId: tasseId, prenom: "Ana", contact: "ana@exemple.test", nb: "4" });
  assert(!trop.ok && trop.code === "quantite" && trop.dispo === 3, "4 exemplaires sur 3 refusés : " + JSON.stringify(trop));
  assert.strictEqual((await api({ action: "reserve", pieceId: tasseId, prenom: "Ana", contact: "ana@exemple.test", nb: "0" })).code, "champ");
  const r1 = await api({ action: "reserve", pieceId: tasseId, prenom: "Ana", contact: "ana@exemple.test", nb: "2" });
  assert.strictEqual(r1.dispo, 1);
  assert.strictEqual((await status())[tasseId], "publiee", "encore disponible après une réservation de 2");
  await api({ action: "reserve", pieceId: tasseId, prenom: "Bob", contact: "bob@exemple.test" });
  assert.strictEqual((await status())[tasseId], "reservee");
  const r4 = await api({ action: "reserve", pieceId: tasseId, prenom: "Dan", contact: "dan@exemple.test" });
  assert(!r4.ok && r4.code === "deja_reservee", "réservation refusée quand tout est pris");
  const mAna = lastMail((m) => /Ana a eu un coup de cœur pour .*Tasse.*\(2 exemplaires\)/i.test(m.subject));
  assert(/disponibles? sur 3/.test(mAna.html) && /Quantité/.test(mAna.html), "mail : nombre d'exemplaires");
  const resaAna = (await call("all_", "Reservations")).find((r) => r.prenom === "Ana" && r.statut === "ouverte");
  assert.strictEqual(Number(resaAna.nb), 2);
  assert.match(await click(links(mAna).find((l) => /op=sold/.test(l))), /2 exemplaires notés comme vendus \(2 sur 3\)/);
  assert.strictEqual((await status())[tasseId], "reservee", "2 vendus + 1 réservé : plus rien de disponible");
  const mBob = lastMail((m) => /Bob a eu un coup de cœur pour .*Tasse/i.test(m.subject));
  assert.match(await click(links(mBob).find((l) => /op=cancel/.test(l))), /1 exemplaire/);
  assert.strictEqual((await status())[tasseId], "publiee");
  assert.strictEqual(await dispo(), 1);
  await until(async () => site().some((p) => p.id === tasseId && p.quantite === 3 && p.dispo === 1), "catalogue : 3 exemplaires, 1 disponible");
  await api({ action: "reserve", pieceId: tasseId, prenom: "Eve", contact: "eve@exemple.test" });
  const mEve = lastMail((m) => /Eve a eu un coup de cœur pour .*Tasse/i.test(m.subject));
  assert.match(await click(links(mEve).find((l) => /op=sold/.test(l))), /dernier exemplaire/i);
  assert.strictEqual((await status())[tasseId], "vendue");
  assert.deepStrictEqual(await pf("vase bleu x3"), { nom: "Vase bleu", consignes: "", quantite: 3 });
  ok("plusieurs exemplaires : réservation de 2 d'un coup, trop demandé refusé, « plus que N », vente du dernier => vendue");

  // Back-office : lien signé, données, action « vendu hors site »
  const tok = await call("adminToken_");
  const bad = await (await post("/run", { fn: "adminData", args: ["123.faux"] })).json();
  assert(!bad.ok && /invalide/.test(bad.error), "lien du back-office falsifié refusé");
  const page = await (await fetch(B + "/gestion/")).text();
  assert(/back-office/i.test(page) && /admin\.js/.test(page), "page du back-office sur le site");
  const old = await (await fetch(B + "/exec?action=admin&t=" + encodeURIComponent(tok))).text();
  assert(/déménagé/.test(old) && /gestion\/#t=/.test(old), "ancien lien : renvoi vers le site");
  const viaRpc = await rpc("adminData", [tok]);
  assert(viaRpc.ok && Array.isArray(viaRpc.result.enLigne), "données du back-office par le point d'entrée du site");
  const interdit = await rpc("adminToken_", []);
  assert(!interdit.ok && /inconnue/.test(interdit.error), "fonction interne refusée par le point d'entrée");
  let data = (await (await post("/run", { fn: "adminData", args: [tok] })).json()).result;
  assert(Array.isArray(data.reservations) && Array.isArray(data.aValider) && Array.isArray(data.enLigne), "données du back-office");
  const aPub = data.aValider.find((x) => x.prix);
  assert(aPub, "une pièce à valider avec un prix");
  const pubA = await (await post("/run", { fn: "adminAction", args: [tok, "publish", aPub.id] })).json();
  assert(pubA.ok && /C.est parti/.test(pubA.result), "publier depuis le back-office : " + (pubA.error || pubA.result));
  data = (await (await post("/run", { fn: "adminData", args: [tok] })).json()).result;
  const enVente = data.enLigne.find((x) => x.id === aPub.id && x.dispo > 0);
  assert(enVente, "une pièce en vente dans le back-office");
  const off = await (await post("/run", { fn: "adminAction", args: [tok, "offline", enVente.id] })).json();
  assert(off.ok && /vendue/.test(off.result), "vendu hors site : " + (off.error || off.result));
  assert.strictEqual((await status())[enVente.id], "vendue");
  assert(/back-office/i.test(lastMail((m) => /coup de cœur/.test(m.subject)).html), "lien du back-office dans les mails");
  // Annulation avec « prévenir par mail » (et sans) : une pièce saisie à la main, à valider, avec un prix
  const logo = fs.readFileSync(path.join(ROOT, "site/assets/img/logo-respire.jpg")).toString("base64");
  await post("/run", { fn: "adminCreate", args: [tok, { type: "bol", nom: "Bol test annulation", prix: "26", quantite: "1", publish: false, photos: [{ data: logo, mime: "image/jpeg" }] }] });
  data = (await (await post("/run", { fn: "adminData", args: [tok] })).json()).result;
  const aPub2 = data.aValider.find((x) => x.prix && x.id !== aPub.id);
  assert(aPub2, "une deuxième pièce à valider avec un prix");
  const pub2 = await (await post("/run", { fn: "adminAction", args: [tok, "publish", aPub2.id] })).json();
  assert(pub2.ok, "publication 2 : " + pub2.error);
  await call("resetReserveLimit_");
  const rsv = await api({ action: "reserve", pieceId: aPub2.id, prenom: "Hugo", contact: "hugo@exemple.test" });
  assert(rsv.ok, "réservation de Hugo : " + JSON.stringify(rsv));
  let d2 = (await (await post("/run", { fn: "adminData", args: [tok] })).json()).result;
  const rh = d2.reservations.find((x) => x.prenom === "Hugo");
  assert(rh && rh.email, "réservation de Hugo au back-office");
  const cx = await (await post("/run", { fn: "adminAction", args: [tok, "cancel", rh.id, { notify: true }] })).json();
  assert(cx.ok && /prévenu/.test(cx.result), "annulation avec mail : " + (cx.error || cx.result));
  assert(lastMail((m) => m.to === "hugo@exemple.test" && /annulée/.test(m.subject)), "mail d'annulation à l'acheteur");
  await api({ action: "reserve", pieceId: aPub2.id, prenom: "Inès", contact: "ines@exemple.test" });
  d2 = (await (await post("/run", { fn: "adminData", args: [tok] })).json()).result;
  const ri = d2.reservations.find((x) => x.prenom === "Inès");
  await post("/run", { fn: "adminAction", args: [tok, "cancel", ri.id, { notify: false }] });
  assert(!lastMail((m) => m.to === "ines@exemple.test" && /annulée/.test(m.subject)), "pas de mail si la case est décochée");
  // Panneau « Corriger » et saisie manuelle
  const fiche = (await (await post("/run", { fn: "adminPiece", args: [tok, aPub2.id] })).json()).result;
  assert(fiche && fiche.photos.length, "fiche de la pièce");
  const sv = await (await post("/run", { fn: "adminSave", args: [tok, aPub2.id, Object.assign({}, fiche, { nom: "Titre corrigé", photos: fiche.photos.filter((f) => f.garde).map((f) => f.id) }), false] })).json();
  assert(sv.ok, "enregistrer depuis le panneau : " + sv.error);
  assert.strictEqual((await call("get_", "Pieces", aPub2.id)).nom, "Titre corrigé");
  const jpg = require("fs").readFileSync(require("path").join(ROOT, "site/assets/img/logo-respire.jpg")).toString("base64");
  const cr = await (await post("/run", { fn: "adminCreate", args: [tok, { nom: "Bol manuel", type: "bol", prix: "26", quantite: "2", diametre_cm: "16", description: "Saisi à la main.", publish: true, photos: [{ data: jpg, mime: "image/jpeg" }] }] })).json();
  assert(cr.ok && /publiée/.test(cr.result), "saisie manuelle : " + (cr.error || cr.result));
  await until(async () => site().some((x) => x.nom === "Bol manuel" && x.quantite === 2 && x.photos.length === 1), "pièce saisie à la main sur le site");
  // Photos changées dans le Drive après publication : l'ancienne disparaît, la nouvelle est proposée cochée ; ajout depuis le back-office
  const bm = site().find((x) => x.nom === "Bol manuel");
  const dBm = path.join(ROOT, "dev/drive/Respire/En ligne/Bol manuel (saisie manuelle)");
  for (const f of fs.readdirSync(dBm)) fs.rmSync(path.join(dBm, f));
  fs.copyFileSync(path.join(ROOT, "site/assets/img/logo-respire.jpg"), path.join(dBm, "nouvelle.jpg"));
  const fBm = (await (await post("/run", { fn: "adminPiece", args: [tok, bm.id] })).json()).result;
  assert(fBm.photos.length === 1 && fBm.photos[0].nouvelle && fBm.photos[0].garde, "photo du dossier proposée : " + JSON.stringify(fBm.photos.map((x) => [x.nouvelle, x.garde])));
  const vide0 = await (await post("/run", { fn: "adminSave", args: [tok, bm.id, Object.assign({}, fBm, { photos: [] }), false] })).json();
  assert(!vide0.ok && /au moins une photo/.test(vide0.error), "pièce en ligne sans photo refusée");
  const svBm = await (await post("/run", { fn: "adminSave", args: [tok, bm.id, Object.assign({}, fBm, { photos: [fBm.photos[0].id], ajouts: [{ data: jpg, mime: "image/jpeg" }] }), false] })).json();
  assert(svBm.ok, "photos changées : " + svBm.error);
  assert.strictEqual(JSON.parse((await call("get_", "Pieces", bm.id)).photos).length, 2);
  assert(fs.readdirSync(dBm).some((f) => /^ajout-/.test(f)), "photo ajoutée rangée dans le dossier Drive");
  await until(async () => site().some((x) => x.id === bm.id && x.photos.length === 2), "nouvelles photos sur le site");
  ok("back-office : lien signé obligatoire, réservations / à valider / en ligne, vente hors site, photos changées après publication");

  // Formulaire de contact : un mail à Yara, champs vérifiés, robot ignoré
  const vide = await api({ action: "contact", prenom: "Zoé", contact: "zoe@exemple.test", message: " " });
  assert(!vide.ok && /vide/.test(vide.error), "message vide refusé");
  const avant = state().outbox.length;
  const robot = await api({ action: "contact", prenom: "Bot", contact: "bot@exemple.test", message: "Achetez", website: "spam.test" });
  assert(robot.ok && state().outbox.length === avant, "robot (champ piège) ignoré sans mail");
  const envoi = await api({ action: "contact", prenom: "Zoé", contact: "zoe@exemple.test", message: "Bonjour,\nfaites-vous des commandes ?" });
  assert(envoi.ok, "message envoyé : " + JSON.stringify(envoi));
  const mc = lastMail((m) => /Zoé t'a écrit/.test(m.subject));
  assert(mc && /commandes/.test(mc.html) && /mailto:zoe@exemple\.test/.test(mc.html), "mail à Yara avec le message et « Répondre »");
  ok("formulaire de contact : mail à Yara, message vide refusé, robot ignoré");

  // Todo et Post-it : enregistrés dans le registre, jeton obligatoire, champs bornés, suppression
  const T2 = await call("adminToken_");
  const badNote = await rpc("noteSave", ["faux", { id: "abcdef123", genre: "todo", titre: "x" }]);
  assert(!badNote.ok, "noteSave refusé sans jeton valide");
  const s1 = await rpc("noteSave", [T2, { id: "todo0001aa", genre: "todo", titre: "Émailler les bols", statut: "En cours", priorite: "Haute", echeance: "2026-12-11", couleur: "<script>" }]);
  assert(s1.ok && s1.result.statut === "En cours" && s1.result.priorite === "Haute" && s1.result.echeance === "2026-12-11", "tâche enregistrée");
  const s2 = await rpc("noteSave", [T2, { id: "todo0001aa", genre: "todo", titre: "Émailler les bols", statut: "Terminé", priorite: "Nulle" }]);
  assert(s2.ok && s2.result.faitLe && s2.result.priorite === null, "tâche terminée datée, priorité inconnue ignorée");
  const p1 = await rpc("noteSave", [T2, { id: "post0001bb", genre: "postit", titre: "Courses", items: [{ t: "terre", done: true }, { t: "engobe" }], couleur: "y", epingle: true }]);
  assert(p1.ok && p1.result.items.length === 2 && p1.result.items[0].done === true && p1.result.couleur === "y" && p1.result.epingle === true, "post-it liste enregistré");
  assert(!(await rpc("noteSave", [T2, { id: "zz", genre: "todo" }])).ok && !(await rpc("noteSave", [T2, { id: "abcdef999", genre: "autre" }])).ok, "id ou genre invalide refusé");
  let dn = (await rpc("adminData", [T2])).result;
  assert(dn.notes.filter((x) => x.id === "todo0001aa" || x.id === "post0001bb").length === 2 && !dn.jeton, "notes renvoyées avec les données ; jeton récent non renouvelé");
  assert((await rpc("noteDelete", [T2, "post0001bb"])).ok && !(await rpc("adminData", [T2])).result.notes.some((x) => x.id === "post0001bb"), "post-it supprimé");
  // jeton de plus d'un mois : un neuf est renvoyé (icône d'écran d'accueil)
  const exp = String(Date.now() + 100 * 86400000), vieux = exp + "." + (await call("sign_", "admin", "0:" + exp));
  const dv = await rpc("adminData", [vieux]);
  assert(dv.ok && dv.result.jeton && dv.result.jeton !== vieux && (await rpc("adminData", [dv.result.jeton])).ok, "jeton renouvelé et valable");
  ok("todo et post-it : enregistrés, jeton obligatoire, champs contrôlés, suppression ; jeton renouvelé");

  // Boîte mail (vrai service worker/src contre de faux IMAP/SMTP) : clé + code, essais limités, lu/non lu, pièce jointe, envoi
  await call("simMailReset");
  const mp = async (ch, d, ses) => { const r = await fetch(B + "/mail" + ch, { method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, ses ? { Authorization: "Bearer " + ses } : {}), body: JSON.stringify(d || {}) }); return { status: r.status, j: /json/.test(r.headers.get("content-type") || "") ? await r.json() : null, r }; };
  assert((await mp("/liste", {})).status === 401, "mails refusés sans session");
  assert((await mp("/session", { t: "faux", code: "1234" })).status === 403, "session refusée sans clé du back-office valide");
  assert(/Code incorrect/.test((await mp("/session", { t: T2, code: "0000" })).j.error), "mauvais code refusé");
  const ses = (await mp("/session", { t: T2, code: "1234" })).j.session;
  assert(ses && ses.split(".").length === 2, "session ouverte avec la clé et le bon code");
  const l1 = (await mp("/liste", {}, ses)).j;
  assert(l1.ok && l1.messages.length === 3 && l1.nonLus === 2 && l1.messages[0].email === "lea@exemple.fr" && l1.messages[1].pj, "liste de la boîte, non lus du serveur");
  const lu2 = (await mp("/lire", { uid: 2 }, ses)).j;
  assert(lu2.ok && /deux stands/.test(lu2.html) && /marché du 20 décembre/.test(lu2.texte) && lu2.pj[0].nom === "dossier-stand.pdf" && lu2.pj.length === 1, "mail HTML lu, texte et pièce jointe");
  assert(/src="data:image\/png;base64,iVBOR/.test(lu2.html) && !/cid:/.test(lu2.html), "images intégrées (cid:) affichables");
  assert((await mp("/liste", {}, ses)).j.nonLus === 1, "ouvrir un mail le marque lu sur le serveur (donc dans Outlook)");
  assert((await mp("/lu", { uid: 2, lu: false }, ses)).j.nonLus === 2, "« marquer non lu » repasse sur le serveur");
  const pjr = await mp("/pj", { uid: 2, i: 0 }, ses);
  assert(pjr.status === 200 && /dossier-stand\.pdf/.test(pjr.r.headers.get("content-disposition")) && /%PDF/.test(await pjr.r.text()), "pièce jointe téléchargée");
  assert((await mp("/envoyer", { a: "pas-une-adresse", sujet: "x", texte: "y" }, ses)).status === 400, "adresse invalide refusée");
  const env1 = (await mp("/envoyer", { a: "lea@exemple.fr", sujet: "Re: Le vase bleu", texte: "Samedi c'est parfait.", reponse: { dossier: "boite", uid: 3 } }, ses)).j;
  const smtp = await call("simSmtp");
  assert(env1.ok && smtp.length === 1 && smtp[0].a === "lea@exemple.fr" && /In-Reply-To: <m5@exemple\.fr>/.test(smtp[0].raw), "réponse envoyée par SMTP, dans le fil");
  assert(/multipart\/alternative/.test(smtp[0].raw) && /signature-logo\.png/.test(smtp[0].raw) && /Saint-Didier/.test(smtp[0].raw.replace(/=\r\n/g, "")) && /> Je passe samedi/.test(smtp[0].raw.replace(/=\r\n/g, "")), "mail signé (texte + HTML), message d'origine cité");
  const envs = (await mp("/liste", { dossier: "envoyes" }, ses)).j, l3 = (await mp("/liste", {}, ses)).j;
  assert(envs.messages[0].sujet === "Re: Le vase bleu" && l3.messages[0].repondu, "copie dans Envoyés, mail d'origine marqué répondu");
  assert((await mp("/ranger", { uid: 1, ou: "effacer" }, ses)).status === 400, "rangement inconnu refusé");
  const ar = (await mp("/ranger", { uid: 1, ou: "archive" }, ses)).j, co = (await mp("/ranger", { uid: 2, ou: "corbeille" }, ses)).j;
  const l4 = (await mp("/liste", {}, ses)).j;
  assert(ar.ok && co.ok && l4.messages.length === 1 && l4.messages[0].uid === 3 && l4.nonLus === co.nonLus, "archiver / supprimer : le mail quitte la boîte de réception");
  assert(!(await mp("/lire", { uid: 2 }, ses)).j.ok, "mail déplacé introuvable dans la boîte");
  assert((await mp("/liste", {}, ses.split(".")[0] + ".signaturefausse")).status === 401, "session falsifiée refusée");
  for (let i = 0; i < 8; i++) await mp("/session", { t: T2, code: "9999" });
  assert(/Trop d'essais/.test((await mp("/session", { t: T2, code: "1234" })).j.error), "trop d'essais : même le bon code attend un quart d'heure");
  await call("simMailReset");
  ok("boîte mail : clé + code, essais limités, lu/non lu synchronisés, pièce jointe, images, réponse dans le fil, archiver / corbeille");

  // Relecture des textes, alertes de cohérence, statistiques et registre des ventes
  const rpcR = async (fn, ...args) => (await (await post("/exec", { action: "rpc", fn, args })).json());
  const enVente2 = (await call("all_", "Pieces")).filter((p) => p.statut === "publiee" && p.description);
  const cible = enVente2[0], extrait = cible.description.split(" ").slice(0, 2).join(" ");
  await call("receiveRelecture_", [{ id: cible.id, champ: "description", avant: extrait, apres: extrait + " (corrigé)", raison: "test" }, { id: cible.id, champ: "description", avant: "texte absent", apres: "x" }],
    [{ id: cible.id, message: "Deux pièces sur la photo, un seul exemplaire : prix pour une ou pour deux ?" }]);
  let dd = (await rpcR("adminData", T2)).result, pc = dd.enLigne.find((p) => p.id === cible.id);
  assert(pc.fautes.length === 2 && pc.fautes[0].alerte && pc.fautes[1].apres === extrait + " (corrigé)", "relecture : une alerte et une correction (l'extrait introuvable est écarté)");
  const okR = (await rpcR("adminAction", T2, "relecture-ok", pc.fautes[1].cle)).result;
  assert(/Corrigé/.test(okR) && (await call("get_", "Pieces", cible.id)).description.startsWith(extrait + " (corrigé)"), "« Appliquer » corrige le texte en ligne");
  assert(!(await rpcR("adminAction", T2, "relecture-ok", pc.fautes[1].cle)).ok, "une correction déjà faite ne s'applique pas deux fois");
  await rpcR("adminAction", T2, "relecture-non", pc.fautes[0].cle);
  dd = (await rpcR("adminData", T2)).result; pc = dd.enLigne.find((p) => p.id === cible.id);
  assert(!pc.fautes.length, "« C'est voulu » fait taire l'alerte");
  await call("receiveRelecture_", [], [{ id: cible.id, message: "Deux pièces sur la photo, un seul exemplaire : prix pour une ou pour deux ?" }]);
  assert(!(await rpcR("adminData", T2)).result.enLigne.find((p) => p.id === cible.id).fautes.length, "une alerte écartée ne revient pas à la relecture suivante");
  const autre = enVente2.find((p) => p.id !== cible.id) || cible;
  await call("receiveRelecture_", [], [{ id: autre.id, message: "Le titre parle de deux bols, un seul exemplaire en vente." }]);
  assert((await rpcR("adminData", T2)).result.enLigne.find((p) => p.id === autre.id).fautes.length === 1, "alerte de cohérence affichée");
  await call("update_", "Pieces", await call("get_", "Pieces", autre.id), { description: "Texte revu par Yara." });
  assert(!(await rpcR("adminData", T2)).result.enLigne.find((p) => p.id === autre.id).fautes.length, "une fois la fiche corrigée, l'alerte disparaît d'elle-même");
  assert((await rpcR("adminData", "faux")).ok === false && (await rpcR("adminStats", "faux")).ok === false, "statistiques refusées sans la clé");
  const avantV = (await rpcR("adminStats", T2)).result.ventes.length;
  await call("soldOffline_", cible.id);
  const stv = (await rpcR("adminStats", T2)).result;
  assert(stv.ventes.length === avantV + 1 && stv.ventes.at(-1).canal === "hors-site" && stv.ventes.at(-1).prix === Number(cible.prix), "vente hors site inscrite au registre, avec son prix");
  assert(!JSON.stringify(stv).match(/@|prenom|contact/), "les statistiques ne contiennent aucune donnée d'acheteur");
  assert((await mp("/stat", { e: "visite", s: "instagram", a: "mobile" })).j.ok && (await mp("/stat", { e: "piece", p: cible.id, s: "instagram", a: "mobile" })).j.ok, "compteurs de visite reçus");
  assert((await mp("/stat", { e: "pirate" })).status === 400, "événement inconnu refusé");
  assert((await mp("/stats", { t: "faux" })).status === 401, "compteurs illisibles sans la clé du back-office");
  const vs = (await mp("/stats", { t: T2 })).j;
  assert(vs.ok && vs.lignes.some((r) => r.evt === "visite" && r.src === "instagram" && r.n >= 1) && vs.lignes.some((r) => r.evt === "piece" && r.piece === cible.id), "compteurs lus par le back-office, par jour, provenance et pièce");
  ok("relecture (corriger, écarter), registre des ventes, statistiques de visite sans donnée personnelle");

  // Prochaine fournée : inscription, doublon, annonce, désinscription en un clic
  assert((await api({ action: "fournee", email: "pas-un-mail" })).code === "champ", "fournée : e-mail invalide refusé");
  assert((await api({ action: "fournee", email: "Zoe@Exemple.test", source: "encart" })).ok, "fournée : inscription");
  const bienvenue = state().outbox.filter((m) => m.to === "zoe@exemple.test").length;
  assert(bienvenue === 1 && (await api({ action: "fournee", email: "zoe@exemple.test" })).ok && state().outbox.filter((m) => m.to === "zoe@exemple.test").length === 1, "fournée : un seul mail de bienvenue, même inscrit deux fois");
  const fn = (await rpcR("adminFournee", T2)).result;
  assert(fn.inscrits === 1 && fn.pieces.length >= 1, "fournée : le back-office voit 1 inscrit et les pièces en ligne");
  assert((await rpcR("adminFournee", "faux")).ok === false, "fournée : liste illisible sans la clé");
  const idsF = fn.pieces.slice(0, 2).map((p) => p.id);
  await rpcR("adminFourneeEnvoi", T2, { ids: idsF, objet: "Nouvelle fournée", message: "Bonjour !\nVoici les pièces.", apercu: true });
  assert(lastMail((m) => /^\[Aperçu\] Nouvelle fournée/.test(m.subject)), "fournée : aperçu envoyé à Yara seule");
  const envoiF = (await rpcR("adminFourneeEnvoi", T2, { ids: idsF, objet: "Nouvelle fournée", message: "Bonjour !\nVoici les pièces." })).result;
  const annonce = lastMail((m) => m.to === "zoe@exemple.test" && m.subject === "Nouvelle fournée");
  assert(/1 personne/.test(envoiF) && annonce && /Bonjour !<br>Voici les pièces/.test(annonce.html) && /\/p\/[a-z0-9-]+-[a-z0-9]{5}\//.test(annonce.html), "fournée : annonce envoyée, message et liens vers les pièces");
  const desabo = (annonce.html.match(/href="([^"]*action=desabo[^"]*)"/) || [])[1].replace(/&amp;/g, "&");
  const u = new URL(desabo);
  const pg = await (await fetch(B + "/exec" + u.search)).text();
  assert(/plus les annonces/.test(pg) && (await rpcR("adminFournee", T2)).result.inscrits === 0, "fournée : désinscription en un clic");
  ok("prochaine fournée : inscription, aperçu, annonce, désinscription");

  // Comptes : ventes du site reprises « à vérifier », montant ajusté, saisies à la main, suppression
  let cpt = (await rpcR("adminComptes", T2)).result;
  const auto = cpt.lignes.filter((l) => l.auto);
  assert(auto.length >= 1 && auto.every((l) => l.sens === "recette" && l.statut === "a_verifier"), "comptes : chaque vente du site arrive « à vérifier »");
  assert(!JSON.stringify(cpt).match(/@exemple|prenom/), "comptes : aucune donnée d'acheteur");
  const ajuste = auto[0].montant + 1.5;
  const rOk = await rpcR("adminCompteOk", T2, auto[0].id, String(ajuste).replace(".", ","));
  assert(new RegExp("Montant corrigé : " + String(ajuste).replace(".", ",") + " €").test(rOk.result), "comptes : « C'est bon » avec le montant ajusté " + JSON.stringify(rOk) + " " + JSON.stringify(auto[0]));
  assert((await rpcR("adminCompteSave", T2, { sens: "depense", libelle: "Terre blanche 10 kg", montant: "23,90", categorie: "Terre", date: "2026-12-10" })).ok, "comptes : dépense saisie");
  assert((await rpcR("adminCompteSave", T2, { sens: "recette", libelle: "Marché de Noël", montant: "185", categorie: "Marché" })).ok, "comptes : total d'un marché saisi");
  assert((await rpcR("adminCompteSave", T2, { sens: "depense", libelle: "x", montant: "0" })).ok === false, "comptes : montant nul refusé");
  cpt = (await rpcR("adminComptes", T2)).result;
  // les comptes se chargent par année (l'horloge du simulateur peut avoir passé le 1er janvier)
  const terre = (await rpcR("adminComptes", T2, 2026)).result.lignes.find((l) => l.libelle === "Terre blanche 10 kg");
  assert(terre && terre.montant === 23.9 && terre.sens === "depense" && cpt.lignes.find((l) => l.id === auto[0].id).montant === ajuste && cpt.lignes.find((l) => l.id === auto[0].id).statut === "ok", "comptes : lignes relues avec les bons montants");
  await rpcR("adminCompteDelete", T2, auto[0].id);
  cpt = (await rpcR("adminComptes", T2)).result;
  assert(!cpt.lignes.find((l) => l.id === auto[0].id) && cpt.lignes.filter((l) => l.auto).length === auto.length - 1, "comptes : une vente du site supprimée ne revient pas");
  assert((await rpcR("adminComptes", "faux")).ok === false, "comptes : illisibles sans la clé");
  ok("comptes : ventes du site à vérifier, montant ajusté, dépenses et marché saisis, suppression");

  // Ticket de caisse : photo → lecture (simulée) → dépenses à vérifier ; ticket illisible signalé
  const photoTk = fs.readFileSync(path.join(__dirname, "..", "site", "assets", "img", "logo-respire.jpg")).toString("base64");
  const envoiTk = (await rpcR("adminTicket", T2, { data: photoTk, mime: "image/jpeg" })).result;
  assert(/en cours de lecture/.test(envoiTk.msg), "ticket : photo reçue");
  await until(async () => (await rpcR("adminComptes", T2)).result.lignes.some((l) => l.libelle === "Grès chamotté 10 kg"), "ticket lu", 120000);
  cpt = (await rpcR("adminComptes", T2)).result;
  const tkL = cpt.lignes.filter((l) => /Ticket Céramique & Co/.test(l.note));
  assert(tkL.length === 2 && tkL.every((l) => l.sens === "depense" && l.statut === "a_verifier" && /drive\.google\.com/.test(l.justificatif)) && tkL.find((l) => l.categorie === "Terre").montant === 38.9, "ticket : deux dépenses à vérifier, par catégorie, avec la photo");
  assert(!cpt.tickets.some((k) => k.statut === "attente"), "ticket : plus en attente une fois lu");
  const tk2 = (await rpcR("adminTicket", T2, { data: photoTk, mime: "image/jpeg" })).result;
  await call("ticketResultat_", tk2.id, { erreur: "Ce n'est pas un ticket." });
  assert((await rpcR("adminComptes", T2)).result.tickets.some((k) => k.id === tk2.id && k.statut === "erreur"), "ticket : illisible signalé");
  assert((await rpcR("adminTicket", "faux", { data: photoTk, mime: "image/jpeg" })).ok === false, "ticket : refusé sans la clé");
  // Le même ticket scanné une deuxième fois : signalé comme doublon
  await rpcR("adminTicket", T2, { data: photoTk, mime: "image/jpeg" });
  await until(async () => (await rpcR("adminComptes", T2)).result.lignes.some((l) => /DOUBLON possible/.test(l.note)), "doublon signalé", 120000);
  ok("ticket de caisse : lecture, dépenses par catégorie à vérifier, ticket illisible signalé, doublon repéré");

  // Répartir une ligne entre plusieurs catégories (ex. un ticket émaux + crayons d'oxyde)
  const aRep = (await rpcR("adminComptes", T2)).result.lignes.find((l) => l.libelle === "Éponges et estèque");
  assert((await rpcR("adminCompteRepartir", T2, { id: aRep.id, parts: [{ categorie: "Matériel", montant: "10" }] })).ok === false, "répartir : au moins deux parts");
  assert(/Réparti en 2 lignes/.test((await rpcR("adminCompteRepartir", T2, { id: aRep.id, libelle: aRep.libelle, parts: [{ categorie: "Matériel", montant: "15,5" }, { categorie: "Communication", montant: "7", libelle: "Cartes de visite" }] })).result), "répartir : deux lignes");
  cpt = (await rpcR("adminComptes", T2)).result;
  const rp1 = cpt.lignes.find((l) => l.id === aRep.id), rp2 = cpt.lignes.find((l) => l.libelle === "Cartes de visite");
  assert(rp1.montant === 15.5 && rp1.categorie === "Matériel" && rp1.statut === aRep.statut && rp2 && rp2.statut === aRep.statut && rp2.montant === 7 && rp2.categorie === "Communication" && rp2.justificatif === rp1.justificatif && rp2.date === rp1.date, "répartir : montants, catégories, même date, même photo, même statut (une ligne à vérifier le reste)");
  ok("répartir une ligne entre plusieurs catégories");

  // Supprimer un ticket entier : ses dépenses et sa ligne de ticket
  const photoT = rp1.justificatif;
  const nT = (await rpcR("adminComptes", T2)).result.lignes.filter((l) => l.justificatif === photoT).length;
  const supT = (await rpcR("adminTicketSupprimer", T2, photoT)).result;
  assert(nT >= 2 && new RegExp("Ticket supprimé \\(" + nT + " dépenses et sa photo\\)").test(supT), "ticket supprimé : ses dépenses " + nT + " " + supT);
  cpt = (await rpcR("adminComptes", T2)).result;
  assert(!cpt.lignes.some((l) => l.justificatif === photoT), "ticket supprimé : plus aucune dépense de ce ticket");
  assert((await rpcR("adminTicketSupprimer", "faux", photoT)).ok === false, "ticket : suppression refusée sans la clé");
  ok("supprimer un ticket entier");

  // Deux fonctions du même nom : la seconde écrase la première sans prévenir (c'est arrivé : « legende » cassait les statistiques)
  const doublons = (txt) => { const v = {}; (txt.match(/function [A-Za-z_$][\w$]*\s*\(/g) || []).forEach((m) => { v[m] = (v[m] || 0) + 1; }); return Object.keys(v).filter((k) => v[k] > 1); };
  for (const f of ["site/gestion/admin.js", "site/assets/app.js"]) assert(!doublons(fs.readFileSync(path.join(__dirname, "..", f), "utf8")).length, f + " : fonctions en double " + doublons(fs.readFileSync(path.join(__dirname, "..", f), "utf8")).join(", "));
  const gs = fs.readdirSync(path.join(__dirname, "..", "apps-script")).filter((f) => f.endsWith(".js")).map((f) => fs.readFileSync(path.join(__dirname, "..", "apps-script", f), "utf8")).join("\n");
  assert(!doublons(gs).length, "Apps Script : fonctions en double " + doublons(gs).join(", "));
  ok("aucune fonction en double (site, back-office, Apps Script)");

  console.log(`\n${n} vérifications réussies.`);
})().catch((e) => { console.error("\nÉCHEC :", e.message); process.exit(1); });
