/** Mail texte simple (UTF-8, base64), avec les en-têtes de réponse pour rester dans le fil. */
import { b64, enc } from "./flux.js";

export function motEncode(s) {
  s = String(s || "");
  if (/^[\x20-\x7e]*$/.test(s)) return s;
  const morceaux = [], cars = Array.from(s);
  for (let i = 0; i < cars.length; i += 11) morceaux.push("=?UTF-8?B?" + b64(enc.encode(cars.slice(i, i + 11).join(""))) + "?=");
  return morceaux.join("\r\n ");
}

export function construire({ deNom, de, a, sujet, texte, enReponseA, references }) {
  const id = "<" + crypto.randomUUID() + "@respire-ceramique.fr>";
  const h = [
    "From: " + motEncode(deNom) + " <" + de + ">",
    "To: <" + a + ">",
    "Subject: " + motEncode(sujet),
    "Date: " + new Date().toUTCString().replace("GMT", "+0000"),
    "Message-ID: " + id,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=utf-8",
    "Content-Transfer-Encoding: base64",
  ];
  if (enReponseA) { h.push("In-Reply-To: " + enReponseA); h.push("References: " + ((references ? references + " " : "") + enReponseA).slice(-900)); }
  const corps = b64(enc.encode(String(texte).replace(/\r?\n/g, "\r\n"))).replace(/.{76}/g, "$&\r\n");
  return { id, octets: enc.encode(h.join("\r\n") + "\r\n\r\n" + corps + "\r\n") };
}
