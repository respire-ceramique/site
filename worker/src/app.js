/**
 * Service mail du back-office Respire : la vraie boîte Amen (yara@respire-ceramique.fr) en IMAP/SMTP.
 *
 * Accès : clé du back-office (vérifiée par Apps Script) + code à 4 chiffres, une fois par appareil ;
 * le service rend alors une session signée (180 jours). Essais de code limités (8 par quart d'heure).
 * Le mot de passe de la boîte reste un secret chiffré chez Cloudflare : il ne passe jamais par le navigateur.
 *
 * `deps` : { connect(addr, opts), verifAdmin(t) -> bool, kv: { get, put, delete } }
 */
import PostalMime from "postal-mime";
import { Imap } from "./imap.js";
import { envoyerSmtp } from "./smtp.js";
import { construire } from "./mime.js";
import { b64, enc } from "./flux.js";

const LISTE = 30, JOURS_SESSION = 180, ESSAIS = 8;
const EMAIL = /^[^\s@<>"(),;:]+@[^\s@<>"(),;:]+\.[a-z]{2,}$/i;

class ErreurHttp extends Error { constructor(statut, msg, extra) { super(msg); this.statut = statut; this.extra = extra; } }

async function hmac(cle, msg) {
  const k = await crypto.subtle.importKey("raw", enc.encode(cle), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64(new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(msg)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function egal(a, b) {
  a = String(a); b = String(b);
  let d = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return d === 0;
}
async function nouvelleSession(env) {
  const exp = String(Date.now() + JOURS_SESSION * 86400000);
  return exp + "." + await hmac(env.SESSION_KEY, "mail:" + exp);
}
async function verifSession(env, req) {
  const s = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, ""), [exp, sig] = s.split(".");
  if (!exp || !sig || Number(exp) < Date.now() || !egal(sig, await hmac(env.SESSION_KEY, "mail:" + exp)))
    throw new ErreurHttp(401, "Tape le code de la boîte mail pour l'ouvrir sur cet appareil.", { session: false });
}

async function avecImap(env, deps, fn) {
  const im = new Imap(deps.connect({ hostname: env.IMAP_HOST, port: Number(env.IMAP_PORT || 993) }, { secureTransport: env.IMAP_TLS === "off" ? "off" : "on" }));
  try {
    await im.accueil();
    await im.connexion(env.MAIL_USER, env.MAIL_PASS);
    return await fn(im);
  } finally {
    await im.fin();
  }
}
const nomDossier = async (im, d) => (d === "envoyes" ? (await im.dossiers()).envoyes : "INBOX");
const drapeaux = (o) => (Array.isArray(o.FLAGS) ? o.FLAGS.map((x) => String(x).toLowerCase()) : []);
const adresse = (x) => (x && x.address ? { nom: x.name || x.address, email: String(x.address).toLowerCase() } : { nom: "", email: "" });
const corpsDe = (o) => { for (const k in o) if (k.startsWith("BODY[")) return o[k]; return null; };
const ENTITES = { nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", eacute: "é", egrave: "è", ecirc: "ê", euml: "ë", agrave: "à", acirc: "â", ccedil: "ç",
  icirc: "î", iuml: "ï", ocirc: "ô", ucirc: "û", ugrave: "ù", Eacute: "É", Agrave: "À", oelig: "œ", euro: "€", laquo: "«", raquo: "»", rsquo: "’", lsquo: "‘", hellip: "…", ndash: "–", mdash: "—" };
function texteVu(html) {
  return String(html || "").replace(/<(style|script)[\s\S]*?<\/\1>/gi, " ").replace(/<br\s*\/?>|<\/p>|<\/div>/gi, "\n").replace(/<[^>]+>/g, " ")
    .replace(/&#(\d+);/g, (m, c) => String.fromCodePoint(Number(c))).replace(/&#x([0-9a-f]+);/gi, (m, c) => String.fromCodePoint(parseInt(c, 16)))
    .replace(/&([a-z]+);/gi, (m, k) => (k in ENTITES ? ENTITES[k] : m))
    .replace(/[ \t]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}
async function analyser(octets) { return PostalMime.parse(octets, { attachmentEncoding: "arraybuffer" }); }
const pjsDe = (m) => (m.attachments || []).filter((a) => !(a.disposition === "inline" && a.contentId) || !a.mimeType || !/^image\//.test(a.mimeType));

/** Images intégrées au mail (« cid: ») -> images data: affichables, dans la limite de 6 Mo en tout. */
function avecImages(html, pieces) {
  let reste = 6e6;
  for (const p of pieces || []) {
    if (!p.contentId || !/^image\//i.test(p.mimeType || "") || !p.content) continue;
    const id = String(p.contentId).replace(/^<|>$/g, ""), taille = p.content.byteLength;
    if (!id || taille > reste) continue;
    const motif = new RegExp("cid:" + id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
    if (!motif.test(html)) continue;
    reste -= taille;
    const uri = "data:" + p.mimeType + ";base64," + b64(new Uint8Array(p.content));
    html = html.replace(motif, () => uri);
  }
  return html;
}

/* ---------- Actions ---------- */

async function session(env, deps, d) {
  const cle = "essais";
  const n = Number(await deps.kv.get(cle)) || 0;
  if (n >= ESSAIS) throw new ErreurHttp(429, "Trop d'essais : réessaie dans un quart d'heure.");
  if (!d.t || !(await deps.verifAdmin(d.t))) throw new ErreurHttp(403, "Lien du back-office invalide : ouvre celui du dernier mail Respire.");
  if (!env.MAIL_CODE || !egal(String(d.code || "").trim(), String(env.MAIL_CODE).trim())) {
    await deps.kv.put(cle, String(n + 1), { expirationTtl: 900 });
    throw new ErreurHttp(403, "Code incorrect." + (ESSAIS - n - 1 <= 3 ? " Encore " + (ESSAIS - n - 1) + " essai" + (ESSAIS - n - 1 > 1 ? "s" : "") + " avant une pause d'un quart d'heure." : ""));
  }
  await deps.kv.delete(cle);
  return { session: await nouvelleSession(env) };
}

async function liste(env, deps, d) {
  return avecImap(env, deps, async (im) => {
    const nom = await nomDossier(im, d.dossier), nonLus = await im.nonLus("INBOX");
    const total = await im.ouvrir(nom, false);
    if (!total) return { nonLus, total, messages: [] };
    const fin = Math.max(1, total - (Number(d.decalage) || 0)), debut = Math.max(1, fin - LISTE + 1);
    const l = await im.fetch("FETCH " + debut + ":" + fin + " (UID FLAGS INTERNALDATE RFC822.SIZE BODY.PEEK[HEADER.FIELDS (FROM TO SUBJECT DATE CONTENT-TYPE)])");
    const messages = [];
    for (const o of l) {
      const h = corpsDe(o), m = h ? await analyser(h) : {}, fl = drapeaux(o);
      const ct = ((m.headers || []).find((x) => x.key === "content-type") || {}).value || "";
      const de = adresse(m.from), a = adresse((m.to || [])[0]);
      messages.push({ uid: Number(o.UID), lu: fl.includes("\\seen"), repondu: fl.includes("\\answered"), de: de.nom, email: de.email,
        a: a.nom, aEmail: a.email, sujet: m.subject || "(sans objet)", date: m.date || null, pj: /multipart\/mixed/i.test(ct), taille: Number(o["RFC822.SIZE"]) || 0 });
    }
    messages.sort((x, y) => y.uid - x.uid);
    return { nonLus, total, suite: debut > 1 ? total - debut + 1 : 0, messages };
  });
}

async function lire(env, deps, d) {
  return avecImap(env, deps, async (im) => {
    await im.ouvrir(await nomDossier(im, d.dossier), true);
    const o = await im.uidFetch(d.uid, "UID FLAGS BODY[]");  // BODY[] (sans PEEK) : le serveur le marque lu, Outlook aussi
    const m = await analyser(corpsDe(o) || new Uint8Array(0)), de = adresse(m.from), rep = adresse(m.replyTo && m.replyTo[0]);
    const html = m.html && m.html.length < 600000 ? avecImages(m.html, m.attachments) : null;
    return {
      uid: Number(o.UID), de: de.nom, email: de.email, a: (m.to || []).map((x) => adresse(x).email), cc: (m.cc || []).map((x) => adresse(x).email),
      sujet: m.subject || "(sans objet)", date: m.date || null, texte: (m.text || texteVu(m.html)).slice(0, 100000), html,
      pj: pjsDe(m).map((p, i) => ({ i, nom: p.filename || "pièce jointe " + (i + 1), type: p.mimeType || "application/octet-stream", taille: p.content ? p.content.byteLength : 0 })),
      repondreA: rep.email || de.email, repondu: drapeaux(o).includes("\\answered"),
    };
  });
}

async function marquer(env, deps, d) {
  return avecImap(env, deps, async (im) => {
    await im.ouvrir(await nomDossier(im, d.dossier), true);
    await im.drapeau(d.uid, !!d.lu, "\\Seen");
    return { uid: Number(d.uid), lu: !!d.lu, nonLus: await im.nonLus("INBOX") };
  });
}

/** Archiver ou mettre à la corbeille (jamais d'effacement définitif). */
async function ranger(env, deps, d) {
  if (d.ou !== "archive" && d.ou !== "corbeille") throw new ErreurHttp(400, "Rangement inconnu.");
  return avecImap(env, deps, async (im) => {
    let dos = await im.dossiers();
    if (!dos[d.ou]) { await im.creer(d.ou === "archive" ? "Archive" : "Trash"); dos = await im.dossiers(); }
    const dest = dos[d.ou] || (d.ou === "archive" ? "Archive" : "Trash");
    await im.ouvrir(d.dossier === "envoyes" ? dos.envoyes : "INBOX", true);
    await im.uidFetch(d.uid, "UID");
    await im.deplacer(d.uid, dest);
    return { uid: Number(d.uid), ou: d.ou, nonLus: await im.nonLus("INBOX") };
  });
}

async function pieceJointe(env, deps, d) {
  const p = await avecImap(env, deps, async (im) => {
    await im.ouvrir(await nomDossier(im, d.dossier), false);
    const m = await analyser(corpsDe(await im.uidFetch(d.uid, "UID BODY.PEEK[]")) || new Uint8Array(0));
    const x = pjsDe(m)[Number(d.i)];
    if (!x) throw new ErreurHttp(404, "Pièce jointe introuvable.");
    return x;
  });
  const nom = p.filename || "piece-jointe";
  return new Response(p.content, { headers: { "Content-Type": p.mimeType || "application/octet-stream",
    "Content-Disposition": "attachment; filename=\"" + nom.replace(/[^\x20-\x7e]|["\\]/g, "_") + "\"; filename*=UTF-8''" + encodeURIComponent(nom) } });
}

async function envoyer(env, deps, d) {
  const a = String(d.a || "").trim(), sujet = String(d.sujet || "").trim(), texte = String(d.texte || "");
  if (!EMAIL.test(a)) throw new ErreurHttp(400, "Adresse du destinataire invalide.");
  if (!sujet || sujet.length > 300) throw new ErreurHttp(400, "Objet manquant ou trop long.");
  if (!texte.trim() || texte.length > 100000) throw new ErreurHttp(400, "Message vide ou trop long.");
  return avecImap(env, deps, async (im) => {
    const dos = await im.dossiers();
    let enReponseA = null, references = null, citation = null;
    if (d.reponse && d.reponse.uid) {
      await im.ouvrir(d.reponse.dossier === "envoyes" ? dos.envoyes : "INBOX", true);
      const m = await analyser(corpsDe(await im.uidFetch(d.reponse.uid, "UID BODY.PEEK[]")) || new Uint8Array(0));
      enReponseA = m.messageId || null;
      references = m.references || null;
      const de = adresse(m.from), quand = m.date ? new Date(m.date).toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "long", timeStyle: "short" }) : "";
      const orig = (m.text || texteVu(m.html)).slice(0, 20000).replace(/\r/g, "");
      citation = { tete: "Le " + quand + ", " + (de.nom && de.nom !== de.email ? de.nom + " <" + de.email + ">" : de.email) + " a écrit :", texte: orig };
    }
    const mail = construire({ deNom: env.MAIL_NOM || "Respire", de: env.MAIL_USER, a, sujet, texte, citation, enReponseA, references });
    await envoyerSmtp(deps.connect({ hostname: env.SMTP_HOST, port: Number(env.SMTP_PORT || 465) }, { secureTransport: env.SMTP_TLS === "off" ? "off" : "on" }),
      { user: env.MAIL_USER, pass: env.MAIL_PASS, de: env.MAIL_USER, a, octets: mail.octets });
    // copie dans « Envoyés » (Outlook la verra) et mail d'origine marqué « répondu »
    try { await im.ajouter(dos.envoyes, "\\Seen", mail.octets); } catch (e) { /* le mail est parti quand même */ }
    if (d.reponse && d.reponse.uid) { try { await im.drapeau(d.reponse.uid, true, "\\Answered"); } catch (e) { /* idem */ } }
    return { envoye: true };
  });
}

/* ---------- Statistiques de visite (sans cookie, sans adresse IP) ----------
 * Le site envoie un événement (visite, pièce ouverte, « Je la veux », réservation…) ; on ne garde que
 * des compteurs par jour × événement × pièce × provenance × appareil. Lecture : clé du back-office. */
const EVTS = ["visite", "piece", "veux", "reserve", "alerte", "contact", "insta", "partage"];
const SOURCES = ["instagram", "google", "direct", "autre"], APPAREILS = ["mobile", "ordi"];
const JOURS_STATS = 400;
function jourParis(t) { return new Date(t).toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }); }
async function stat(env, deps, d) {
  if (!deps.db) return {};
  const evt = EVTS.includes(d.e) ? d.e : null;
  if (!evt) throw new ErreurHttp(400, "Événement inconnu.");
  const piece = /^[a-z0-9-]{3,60}$/.test(String(d.p || "")) ? String(d.p) : "";
  const src = SOURCES.includes(d.s) ? d.s : "autre", app = APPAREILS.includes(d.a) ? d.a : "ordi";
  await deps.db.ajoute(jourParis(Date.now()), evt, piece, src, app);
  return {};
}
async function stats(env, deps, d) {
  if (!d.t || !(await deps.verifAdmin(d.t))) throw new ErreurHttp(401, "Clé du back-office refusée : rouvre-le depuis un mail Respire.");
  const jours = Math.min(JOURS_STATS, Math.max(7, Number(d.jours) || 120));
  const depuis = jourParis(Date.now() - jours * 86400000);
  return { depuis, lignes: deps.db ? await deps.db.lit(depuis) : [] };
}

const ACTIONS = { "/stat": [stat, false], "/stats": [stats, false], "/session": [session, false], "/liste": [liste, true], "/lire": [lire, true], "/lu": [marquer, true], "/pj": [pieceJointe, true], "/ranger": [ranger, true], "/envoyer": [envoyer, true] };

export async function handle(req, env, deps, base = "") {
  const origine = req.headers.get("Origin") || "";
  const permises = String(env.ORIGINES || "").split(",").map((x) => x.trim()).filter(Boolean);
  const cors = { "Access-Control-Allow-Origin": permises.includes(origine) ? origine : permises[0] || "*", "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Expose-Headers": "Content-Disposition", "Access-Control-Max-Age": "86400", Vary: "Origin" };
  const json = (o, statut) => new Response(JSON.stringify(o), { status: statut || 200, headers: Object.assign({ "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }, cors) });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  const chemin = new URL(req.url).pathname.slice(base.length) || "/";
  const a = ACTIONS[chemin];
  if (!a || req.method !== "POST") return json({ ok: false, error: "Introuvable." }, 404);
  try {
    if (a[1]) await verifSession(env, req);
    let d = {};
    try { d = await req.json(); } catch (e) { d = {}; }
    const r = await a[0](env, deps, d || {});
    if (r instanceof Response) { const h = new Headers(r.headers); for (const k in cors) h.set(k, cors[k]); return new Response(r.body, { status: r.status, headers: h }); }
    return json(Object.assign({ ok: true }, r));
  } catch (e) {
    return json(Object.assign({ ok: false, error: e.message || "Erreur du service mail." }, e.extra || {}), e.statut || 500);
  }
}
