/** Envoi SMTP minimal : TLS direct (465), AUTH PLAIN, un destinataire. */
import { Flux, b64, enc } from "./flux.js";

async function attendre(f, code) {
  let l;
  do { l = await f.ligne(); } while (l[3] === "-");
  if (!l.startsWith(String(code))) throw new Error("Le serveur d'envoi a refusé le mail : " + l.slice(4));
  return l;
}

export async function envoyerSmtp(sock, { user, pass, de, a, octets }) {
  const f = new Flux(sock);
  try {
    await attendre(f, 220);
    await f.ecrire("EHLO respire-ceramique.fr\r\n"); await attendre(f, 250);
    await f.ecrire("AUTH PLAIN " + b64(enc.encode("\0" + user + "\0" + pass)) + "\r\n");
    try { await attendre(f, 235); } catch (e) { throw new Error("Le serveur d'envoi a refusé l'identifiant ou le mot de passe."); }
    await f.ecrire("MAIL FROM:<" + de + ">\r\n"); await attendre(f, 250);
    await f.ecrire("RCPT TO:<" + a + ">\r\n"); await attendre(f, 25);
    await f.ecrire("DATA\r\n"); await attendre(f, 354);
    // points en début de ligne doublés (RFC 5321) ; le corps est en base64, l'en-tête n'en a pas
    const txt = new TextDecoder().decode(octets).replace(/\r\n\./g, "\r\n..");
    await f.ecrire(txt + (txt.endsWith("\r\n") ? "" : "\r\n") + ".\r\n"); await attendre(f, 250);
    await f.ecrire("QUIT\r\n");
  } finally {
    await f.fermer();
  }
}
