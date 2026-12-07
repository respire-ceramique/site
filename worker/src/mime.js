/** Mail texte + HTML (UTF-8, quoted-printable comme Outlook), signé, avec les en-têtes de réponse pour rester dans le fil. */
import { b64, enc } from "./flux.js";
import { SIGNATURE_TEXTE, SIGNATURE_HTML } from "./signature.js";

const html = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function motEncode(s) {
  s = String(s || "");
  if (/^[\x20-\x7e]*$/.test(s)) return s;
  const morceaux = [], cars = Array.from(s);
  for (let i = 0; i < cars.length; i += 11) morceaux.push("=?UTF-8?B?" + b64(enc.encode(cars.slice(i, i + 11).join(""))) + "?=");
  return morceaux.join("\r\n ");
}

/** Quoted-printable (RFC 2045) : lignes de 76 caractères au plus, accents en =XX. */
export function qp(texte) {
  return String(texte).replace(/\r?\n/g, "\n").split("\n").map((ligne) => {
    let out = "", cur = "";
    const o = enc.encode(ligne);
    for (let i = 0; i < o.length; i++) {
      const c = o[i], fin = i === o.length - 1;
      let t = (c >= 33 && c <= 126 && c !== 61) || ((c === 32 || c === 9) && !fin) ? String.fromCharCode(c) : "=" + c.toString(16).toUpperCase().padStart(2, "0");
      if (cur.length + t.length > 75) { out += cur + "=\r\n"; cur = ""; }
      cur += t;
    }
    return out + cur;
  }).join("\r\n");
}

/** `citation` (facultative) : { tete: "Le …, X a écrit :", texte: "message d'origine" } placée sous la signature. */
export function construire({ deNom, de, a, sujet, texte, citation, enReponseA, references }) {
  const id = "<" + crypto.randomUUID() + "@respire-ceramique.fr>", frontiere = "respire-" + crypto.randomUUID();
  const h = [
    "From: " + motEncode(deNom) + " <" + de + ">",
    "To: <" + a + ">",
    "Subject: " + motEncode(sujet),
    "Date: " + new Date().toUTCString().replace("GMT", "+0000"),
    "Message-ID: " + id,
    "MIME-Version: 1.0",
    'Content-Type: multipart/alternative; boundary="' + frontiere + '"',
  ];
  if (enReponseA) { h.push("In-Reply-To: " + enReponseA); h.push("References: " + ((references ? references + " " : "") + enReponseA).slice(-900)); }
  const brut = String(texte).replace(/\r/g, "").replace(/\s+$/, "");
  const txt = brut + "\n\n" + SIGNATURE_TEXTE + (citation ? "\n\n" + citation.tete + "\n" + citation.texte.split("\n").map((l) => "> " + l).join("\n") : "");
  const htm = '<!doctype html><html><head><meta charset="utf-8"></head><body>' +
    '<div style="font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.5;color:#1d2346;white-space:pre-wrap">' + html(brut) + "</div>" + SIGNATURE_HTML +
    (citation ? '<div style="font-family:Helvetica,Arial,sans-serif;font-size:13px;color:#6a6f86;margin-top:24px">' + html(citation.tete) + "</div>" +
      '<blockquote style="margin:6px 0 0;padding:0 0 0 12px;border-left:3px solid #ffbed6;font-family:Helvetica,Arial,sans-serif;font-size:13px;line-height:1.5;color:#6a6f86;white-space:pre-wrap">' + html(citation.texte) + "</blockquote>" : "") +
    "</body></html>";
  const partie = (type, corps) => ["--" + frontiere, "Content-Type: " + type + "; charset=utf-8", "Content-Transfer-Encoding: quoted-printable", "", qp(corps)].join("\r\n");
  const corps = [partie("text/plain", txt), partie("text/html", htm), "--" + frontiere + "--"].join("\r\n");
  return { id, octets: enc.encode(h.join("\r\n") + "\r\n\r\n" + corps + "\r\n") };
}
