/**
 * Lecture ligne à ligne (et octets bruts) sur une socket TCP : socket Cloudflare
 * (cloudflare:sockets) en production, adaptateur Node dans le simulateur.
 */
export const enc = new TextEncoder();
const dec = new TextDecoder();

export class Flux {
  constructor(sock) {
    this.sock = sock;
    this.r = sock.readable.getReader();
    this.w = sock.writable.getWriter();
    this.buf = new Uint8Array(0);
    this.p = 0;
  }
  async lire() {
    const { value, done } = await this.r.read();
    if (done) throw new Error("Le serveur de mail a coupé la connexion.");
    return value;
  }
  async remplir() {
    const v = await this.lire();
    if (this.p >= this.buf.length) { this.buf = v; this.p = 0; return; }
    const reste = this.buf.subarray(this.p), b = new Uint8Array(reste.length + v.length);
    b.set(reste); b.set(v, reste.length); this.buf = b; this.p = 0;
  }
  /** Une ligne (sans CRLF), décodée en UTF-8. */
  async ligne() {
    for (;;) {
      for (let i = this.p; i < this.buf.length - 1; i++) {
        if (this.buf[i] === 13 && this.buf[i + 1] === 10) {
          const l = dec.decode(this.buf.subarray(this.p, i));
          this.p = i + 2;
          return l;
        }
      }
      await this.remplir();
    }
  }
  /** Exactement n octets (littéral IMAP), sans recopier le tampon à chaque morceau reçu. */
  async octets(n) {
    const out = new Uint8Array(n);
    let k = 0;
    while (k < n) {
      if (this.p >= this.buf.length) { this.buf = await this.lire(); this.p = 0; }
      const m = Math.min(n - k, this.buf.length - this.p);
      out.set(this.buf.subarray(this.p, this.p + m), k);
      k += m; this.p += m;
    }
    return out;
  }
  async ecrire(x) { await this.w.write(typeof x === "string" ? enc.encode(x) : x); }
  async fermer() {
    try { this.r.releaseLock(); } catch (e) { /* déjà libéré */ }
    try { this.w.releaseLock(); } catch (e) { /* déjà libéré */ }
    try { await this.sock.close(); } catch (e) { /* déjà fermée */ }
  }
}

export function b64(u8) {
  let s = "";
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(s);
}
