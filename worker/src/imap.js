/**
 * Client IMAP minimal (RFC 3501) : juste ce que le back-office utilise.
 * Connexion TLS directe (port 993), une connexion par requête.
 */
import { Flux, enc } from "./flux.js";

/** Chaîne IMAP entre guillemets (ou littéral si elle contient des caractères non ASCII). */
export function q(s) { return '"' + String(s).replace(/(["\\])/g, "\\$1") + '"'; }

/** Découpe une réponse (morceaux texte + littéraux) en jetons : listes imbriquées, chaînes, null pour NIL. */
export function jetons(parts) {
  const racine = [], pile = [racine];
  const haut = () => pile[pile.length - 1];
  for (const part of parts) {
    if (part instanceof Uint8Array) { haut().push(part); continue; }
    const s = part;
    let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (c === " ") { i++; continue; }
      if (c === "(") { const l = []; haut().push(l); pile.push(l); i++; continue; }
      if (c === ")") { if (pile.length > 1) pile.pop(); i++; continue; }
      if (c === '"') {
        let j = i + 1, v = "";
        while (j < s.length && s[j] !== '"') { if (s[j] === "\\") j++; v += s[j]; j++; }
        haut().push(v); i = j + 1; continue;
      }
      let j = i, prof = 0;
      while (j < s.length) {
        const d = s[j];
        if (d === "[") prof++;
        else if (d === "]") prof--;
        else if (prof === 0 && (d === " " || d === "(" || d === ")")) break;
        j++;
      }
      const a = s.slice(i, j);
      haut().push(a === "NIL" ? null : a);
      i = j;
    }
  }
  return racine;
}

/** « * 12 FETCH (UID 34 FLAGS (...) ...) » -> { seq: 12, UID: "34", FLAGS: [...], "BODY[...]": Uint8Array } */
export function fetchObjet(t) {
  const o = { seq: Number(t[1]) }, l = t[3] || [];
  for (let i = 0; i + 1 < l.length; i += 2) o[String(l[i]).toUpperCase().replace(/^BODY\.PEEK/, "BODY")] = l[i + 1];
  return o;
}

export class Imap {
  constructor(sock) { this.f = new Flux(sock); this.n = 0; }

  /** Une réponse complète : une ligne, plus les littéraux {n} et la suite de la ligne. */
  async reponse() {
    const parts = [];
    for (;;) {
      const l = await this.f.ligne();
      const m = l.match(/\{(\d+)\}$/);
      if (m) { parts.push(l.slice(0, -m[0].length)); parts.push(await this.f.octets(Number(m[1]))); continue; }
      parts.push(l);
      return parts;
    }
  }
  async accueil() {
    const r = await this.reponse();
    if (!/^\* (OK|PREAUTH)/i.test(r[0])) throw new Error("Serveur de mail indisponible.");
  }
  /** Envoie une commande ; `litteraux` : octets envoyés à chaque invitation « + ». Renvoie les réponses non étiquetées, en jetons. */
  async cmd(c, ...litteraux) {
    const tag = "R" + (++this.n);
    await this.f.ecrire(tag + " " + c + "\r\n");
    const out = [];
    for (;;) {
      const parts = await this.reponse();
      const l0 = typeof parts[0] === "string" ? parts[0] : "";
      if (l0.startsWith("+")) {
        if (!litteraux.length) throw new Error("Réponse inattendue du serveur de mail.");
        const lit = litteraux.shift();
        await this.f.ecrire(lit);
        await this.f.ecrire(litteraux.length ? "" : "\r\n");
        continue;
      }
      if (l0.startsWith(tag + " ")) {
        const st = l0.slice(tag.length + 1);
        if (!/^OK/i.test(st)) {
          const e = new Error("Le serveur de mail a refusé « " + c.split(" ")[0] + " » : " + st.replace(/^(NO|BAD)\s*(\[[^\]]*\])?\s*/i, ""));
          e.imap = st;
          throw e;
        }
        return out;
      }
      out.push(jetons(parts));
    }
  }
  async connexion(user, pass) {
    const p = enc.encode(pass);
    try {
      await this.cmd("LOGIN " + q(user) + " {" + p.length + "}", p);
    } catch (e) {
      if (e.imap) throw new Error("La boîte mail a refusé l'identifiant ou le mot de passe.");
      throw e;
    }
  }
  async fin() {
    try { await this.cmd("LOGOUT"); } catch (e) { /* tant pis */ }
    await this.f.fermer();
  }

  /** Dossiers : { boite, envoyes, corbeille, archive } (attributs spéciaux d'abord, sinon les noms courants ; null si absent). */
  async dossiers() {
    if (this._dos) return this._dos;
    const l = await this.cmd('LIST "" "*"');
    const spe = {}, noms = [];
    for (const t of l) {
      if (t[1] !== "LIST") continue;
      const attrs = (t[2] || []).map((x) => String(x).toLowerCase()), nom = t[4];
      if (typeof nom !== "string") continue;
      noms.push(nom);
      for (const k of ["sent", "trash", "archive"]) if (attrs.includes("\\" + k) && !spe[k]) spe[k] = nom;
    }
    const parNom = (re) => noms.find((n) => re.test(n.split(/[./]/).pop())) || null;
    this._dos = {
      boite: "INBOX",
      envoyes: spe.sent || parNom(/^(sent|sent items|sent messages|envoy|&AMk-l&AOk-ments envoy)/i) || "Sent",
      corbeille: spe.trash || parNom(/^(trash|deleted items|deleted messages|corbeille|&AMk-l&AOk-ments supprim)/i),
      archive: spe.archive || parNom(/^(archive|archives)$/i),
    };
    return this._dos;
  }
  async capacites() {
    if (!this._cap) {
      const l = await this.cmd("CAPABILITY");
      this._cap = new Set();
      for (const t of l) if (t[1] === "CAPABILITY") t.slice(2).forEach((x) => this._cap.add(String(x).toUpperCase()));
    }
    return this._cap;
  }
  async creer(nom) { await this.cmd("CREATE " + q(nom)); this._dos = null; }
  /** Déplace un mail du dossier ouvert (en écriture) vers `dest` : MOVE si possible, sinon copie + effacement. */
  async deplacer(uid, dest) {
    const u = Number(uid), cap = await this.capacites();
    if (cap.has("MOVE")) return void (await this.cmd("UID MOVE " + u + " " + q(dest)));
    await this.cmd("UID COPY " + u + " " + q(dest));
    await this.drapeau(u, true, "\\Deleted");
    await this.cmd(cap.has("UIDPLUS") ? "UID EXPUNGE " + u : "EXPUNGE");
  }
  /** Ouvre un dossier ; renvoie le nombre de messages. */
  async ouvrir(nom, ecriture) {
    const l = await this.cmd((ecriture ? "SELECT " : "EXAMINE ") + q(nom));
    for (const t of l) if (t[2] === "EXISTS") return Number(t[1]);
    return 0;
  }
  async nonLus(nom) {
    const l = await this.cmd("STATUS " + q(nom) + " (UNSEEN)");
    for (const t of l) if (t[1] === "STATUS") { const v = t[3] || []; for (let i = 0; i + 1 < v.length; i += 2) if (String(v[i]).toUpperCase() === "UNSEEN") return Number(v[i + 1]); }
    return 0;
  }
  async fetch(c) {
    return (await this.cmd(c)).filter((t) => t[2] === "FETCH").map(fetchObjet);
  }
  async uidFetch(uid, items) {
    const l = await this.fetch("UID FETCH " + Number(uid) + " (" + items + ")");
    const o = l.find((x) => String(x.UID) === String(Number(uid)));
    if (!o) throw new Error("Ce mail n'existe plus : il a peut-être été déplacé ou supprimé.");
    return o;
  }
  async drapeau(uid, ajout, drapeaux) {
    await this.cmd("UID STORE " + Number(uid) + (ajout ? " +" : " -") + "FLAGS.SILENT (" + drapeaux + ")");
  }
  async ajouter(nom, drapeaux, octets) {
    await this.cmd("APPEND " + q(nom) + " (" + drapeaux + ") {" + octets.length + "}", octets);
  }
}
