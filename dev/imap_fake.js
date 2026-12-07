/*
 * Faux serveurs IMAP et SMTP (sans TLS) pour le simulateur et les tests :
 * le vrai code du service mail (worker/src) tourne contre eux, comme contre la boîte Amen.
 */
"use strict";
const net = require("net");

function enTete(raw) { const i = raw.indexOf("\r\n\r\n"); return i < 0 ? raw : raw.slice(0, i); }
function champs(raw, noms) {
  const lignes = enTete(raw.toString("utf8")).split("\r\n"), out = [];
  let garde = false;
  for (const l of lignes) {
    if (/^[ \t]/.test(l)) { if (garde) out.push(l); continue; }
    garde = noms.includes(l.split(":")[0].trim().toUpperCase());
    if (garde) out.push(l);
  }
  return Buffer.from(out.join("\r\n") + "\r\n\r\n", "utf8");
}
const mois = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function internal(d) { const p = (n) => String(n).padStart(2, "0"); return `${p(d.getUTCDate())}-${mois[d.getUTCMonth()]}-${d.getUTCFullYear()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())} +0000`; }

function creerBoite() {
  const b = { INBOX: { next: 1, msgs: [] }, Sent: { next: 1, msgs: [], attr: "\\Sent" }, Corbeille: { next: 1, msgs: [], attr: "\\Trash" } };
  b.ajouter = (dossier, raw, flags, date) => { const f = b[dossier]; f.msgs.push({ uid: f.next++, flags: new Set(flags || []), raw: Buffer.from(raw), date: date || new Date() }); };
  return b;
}

function serveurImap(port, boite, user, pass) {
  const B = typeof boite === "function" ? boite : () => boite;
  const srv = net.createServer((sock) => {
    let buf = Buffer.alloc(0), cur = [], besoin = 0, sel = null;
    const w = (s) => sock.write(s);
    sock.on("error", () => {});
    w("* OK Faux IMAP pret\r\n");
    const dossier = (n) => B()[String(n).replace(/"/g, "")] || null;
    function sortie(m, seq, items) {
      const morceaux = [];
      let txt = `* ${seq} FETCH (`;
      const add = (s) => { txt += s; };
      const parts = [];
      if (/\bUID\b/.test(items)) parts.push(`UID ${m.uid}`);
      if (/\bBODY\[\]/.test(items) && !/BODY\.PEEK\[\]/.test(items)) m.flags.add("\\Seen");
      if (/\bFLAGS\b/.test(items)) parts.push(`FLAGS (${[...m.flags].join(" ")})`);
      if (/INTERNALDATE/.test(items)) parts.push(`INTERNALDATE "${internal(m.date)}"`);
      if (/RFC822\.SIZE/.test(items)) parts.push(`RFC822.SIZE ${m.raw.length}`);
      add(parts.join(" "));
      const hf = items.match(/BODY(?:\.PEEK)?\[HEADER\.FIELDS \(([^)]*)\)\]/);
      let corps = null, cle = null;
      if (hf) { corps = champs(m.raw, hf[1].toUpperCase().split(/\s+/)); cle = `BODY[HEADER.FIELDS (${hf[1].toUpperCase()})]`; }
      else if (/BODY(?:\.PEEK)?\[\]/.test(items)) { corps = m.raw; cle = "BODY[]"; }
      if (corps) { add(` ${cle} {${corps.length}}\r\n`); morceaux.push(Buffer.from(txt), corps); txt = ""; }
      txt += ")\r\n";
      morceaux.push(Buffer.from(txt));
      sock.write(Buffer.concat(morceaux));
    }
    function exec(parts) {
      const l0 = parts[0], m = l0.match(/^(\S+)\s+(UID\s+)?(\S+)\s*(.*)$/);
      if (!m) return w("* BAD\r\n");
      const tag = m[1], uid = !!m[2], cmd = m[3].toUpperCase(), args = m[4];
      const ok = (s) => w(`${tag} OK ${s || "fait"}\r\n`), no = (s) => w(`${tag} NO ${s}\r\n`);
      if (cmd === "LOGIN") {
        const u = (args.match(/^"([^"]*)"/) || [])[1], p = Buffer.isBuffer(parts[1]) ? parts[1].toString("utf8") : "";
        return u === user && p === pass ? ok("connecte") : no("[AUTHENTICATIONFAILED] identifiants invalides");
      }
      if (cmd === "LOGOUT") { w("* BYE au revoir\r\n"); ok(); return sock.end(); }
      if (cmd === "LIST") { for (const [n, f] of Object.entries(B())) if (f && f.msgs) w(`* LIST (\\HasNoChildren${f.attr ? " " + f.attr : ""}) "/" "${n}"\r\n`); return ok(); }
      if (cmd === "CAPABILITY") { w("* CAPABILITY IMAP4rev1 MOVE UIDPLUS\r\n"); return ok(); }
      if (cmd === "CREATE") { const n = args.replace(/"/g, ""); if (B()[n]) return no("existe deja"); B()[n] = { next: 1, msgs: [] }; return ok(); }
      if (cmd === "MOVE" && uid) {
        const mm = args.match(/^(\d+)\s+"?([^"]+)"?$/), f = mm && dossier(mm[2]), x = sel && mm ? sel.msgs.findIndex((y) => String(y.uid) === mm[1]) : -1;
        if (!f || x < 0) return no("deplacement impossible");
        const [m] = sel.msgs.splice(x, 1); f.msgs.push({ ...m, uid: f.next++ }); w(`* ${x + 1} EXPUNGE\r\n`); return ok();
      }
      if (cmd === "STATUS") {
        const n = (args.match(/^"?([^"\s]+)"?/) || [])[1], f = dossier(n);
        if (!f) return no("dossier inconnu");
        w(`* STATUS "${n}" (UNSEEN ${f.msgs.filter((x) => !x.flags.has("\\Seen")).length})\r\n`); return ok();
      }
      if (cmd === "SELECT" || cmd === "EXAMINE") {
        const f = dossier(args); if (!f) return no("dossier inconnu");
        sel = f; w(`* ${f.msgs.length} EXISTS\r\n* OK [UIDVALIDITY 1] ok\r\n`); return ok();
      }
      if (cmd === "FETCH") {
        if (!sel) return no("aucun dossier");
        const mm = args.match(/^(\S+)\s+\((.*)\)$/); if (!mm) return w(`${tag} BAD\r\n`);
        if (uid) { const x = sel.msgs.findIndex((y) => String(y.uid) === mm[1]); if (x >= 0) sortie(sel.msgs[x], x + 1, mm[2]); return ok(); }
        const [a, b] = mm[1].split(":").map(Number);
        for (let s = a; s <= (b || a); s++) if (sel.msgs[s - 1]) sortie(sel.msgs[s - 1], s, mm[2]);
        return ok();
      }
      if (cmd === "STORE") {
        const mm = args.match(/^(\d+)\s+([+-])FLAGS(?:\.SILENT)?\s+\(([^)]*)\)/), x = sel && mm && sel.msgs.find((y) => String(y.uid) === mm[1]);
        if (x) mm[3].split(/\s+/).filter(Boolean).forEach((f) => (mm[2] === "+" ? x.flags.add(f) : x.flags.delete(f)));
        return ok();
      }
      if (cmd === "APPEND") {
        const n = (args.match(/^"?([^"\s]+)"?/) || [])[1], f = dossier(n), raw = parts.find((p) => Buffer.isBuffer(p));
        if (!f || !raw) return no("ajout impossible");
        B().ajouter(n, raw, (args.match(/\(([^)]*)\)/) || ["", ""])[1].split(/\s+/).filter(Boolean)); return ok();
      }
      w(`${tag} BAD commande inconnue\r\n`);
    }
    sock.on("data", (d) => {
      buf = Buffer.concat([buf, d]);
      for (;;) {
        if (besoin) { if (buf.length < besoin) return; cur.push(buf.subarray(0, besoin)); buf = buf.subarray(besoin); besoin = 0; continue; }
        const i = buf.indexOf("\r\n"); if (i < 0) return;
        const l = buf.subarray(0, i).toString("utf8"); buf = buf.subarray(i + 2);
        const m = l.match(/\{(\d+)\}$/);
        if (m) { cur.push(l.slice(0, -m[0].length)); besoin = Number(m[1]); w("+ vas-y\r\n"); continue; }
        cur.push(l); const c = cur; cur = []; exec(c);
      }
    });
  });
  srv.listen(port, "127.0.0.1");
  return srv;
}

function serveurSmtp(port, user, pass, recu) {
  const srv = net.createServer((sock) => {
    let buf = "", data = false, corps = "", rcpt = "";
    sock.on("error", () => {});
    sock.write("220 Faux SMTP\r\n");
    sock.on("data", (d) => {
      buf += d.toString("utf8");
      for (;;) {
        if (data) {
          const i = buf.indexOf("\r\n.\r\n"); if (i < 0) return;
          corps = buf.slice(0, i).replace(/\r\n\.\./g, "\r\n."); buf = buf.slice(i + 5); data = false;
          recu({ a: rcpt, raw: corps + "\r\n" }); sock.write("250 accepte\r\n"); continue;
        }
        const i = buf.indexOf("\r\n"); if (i < 0) return;
        const l = buf.slice(0, i); buf = buf.slice(i + 2);
        if (/^EHLO/i.test(l)) sock.write("250-faux\r\n250 AUTH PLAIN\r\n");
        else if (/^AUTH PLAIN /i.test(l)) { const p = Buffer.from(l.slice(11), "base64").toString("utf8").split("\0"); sock.write(p[1] === user && p[2] === pass ? "235 ok\r\n" : "535 refuse\r\n"); }
        else if (/^MAIL FROM/i.test(l)) sock.write("250 ok\r\n");
        else if (/^RCPT TO:<(.*)>/i.test(l)) { rcpt = l.match(/<(.*)>/)[1]; sock.write("250 ok\r\n"); }
        else if (/^DATA/i.test(l)) { data = true; sock.write("354 vas-y\r\n"); }
        else if (/^QUIT/i.test(l)) { sock.write("221 bye\r\n"); sock.end(); }
        else sock.write("500 ?\r\n");
      }
    });
  });
  srv.listen(port, "127.0.0.1");
  return srv;
}

/** Boîte de démonstration (dates relatives à maintenant). */
function demo(now) {
  const b = creerBoite(), il = (h) => new Date(now - h * 3600000);
  const d = (x) => x.toUTCString().replace("GMT", "+0000");
  const mail = (o) => [`From: ${o.de}`, `To: ${o.a || "Yara <yara@respire-ceramique.fr>"}`, `Subject: ${o.sujet}`, `Date: ${d(o.date)}`, `Message-ID: <${o.id}@exemple.fr>`, "MIME-Version: 1.0"].concat(o.corps).join("\r\n");
  const texte = (t) => ["Content-Type: text/plain; charset=utf-8", "Content-Transfer-Encoding: 8bit", "", t];
  b.ajouter("INBOX", mail({ id: "m3", de: "Paul <paul@exemple.fr>", sujet: "Commande de bols", date: il(50), corps: texte("Bonjour Yara,\r\n\r\nFaites-vous des bols sur commande ? Il m'en faudrait 6, plutôt dans les bleus.\r\n\r\nPaul") }), ["\\Seen", "\\Answered"], il(50));
  b.ajouter("INBOX", mail({ id: "m4", de: "=?UTF-8?B?TWFyY2jDqSBkZXMgY3LDqWF0ZXVycw==?= <contact@marche-createurs.fr>", a: "contact@respire-ceramique.fr", sujet: "=?UTF-8?B?U3RhbmQgYXUgbWFyY2jDqSBkZSBOb8OrbA==?=", date: il(30),
    corps: ['Content-Type: multipart/mixed; boundary="xx"', "", "--xx", "Content-Type: text/html; charset=utf-8", "", "<p>Bonjour,</p><p>Il reste <b>deux stands</b> pour le march&eacute; du 20 d&eacute;cembre. Le dossier est en pi&egrave;ce jointe.</p><p><img src=\"cid:plan-stand@exemple\" alt=\"plan\"></p>",
      "--xx", "Content-Type: image/png", "Content-ID: <plan-stand@exemple>", "Content-Disposition: inline", "Content-Transfer-Encoding: base64", "", "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
      "--xx", 'Content-Type: application/pdf; name="dossier-stand.pdf"', 'Content-Disposition: attachment; filename="dossier-stand.pdf"', "Content-Transfer-Encoding: base64", "", Buffer.from("%PDF-1.4 faux dossier").toString("base64"), "--xx--"] }), [], il(30));
  b.ajouter("INBOX", mail({ id: "m5", de: "Léa Martin <lea@exemple.fr>", sujet: "Le vase bleu", date: il(2), corps: texte("Bonjour Yara,\r\n\r\nJe passe samedi vers 10 h pour le vase, ça vous va ?\r\n\r\nLéa") }), [], il(2));
  b.ajouter("Sent", mail({ id: "s1", de: "Yara <yara@respire-ceramique.fr>", a: "Paul <paul@exemple.fr>", sujet: "Re: Commande de bols", date: il(45), corps: texte("Oui, avec plaisir ! Je vous envoie des photos des bleus.") }), ["\\Seen"], il(45));
  return b;
}

module.exports = { serveurImap, serveurSmtp, demo, creerBoite };
