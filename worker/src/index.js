/** Point d'entrée Cloudflare : sockets TCP de Cloudflare, vérification de la clé par Apps Script, compteur d'essais en KV. */
import { connect } from "cloudflare:sockets";
import { handle } from "./app.js";

export default {
  async fetch(req, env) {
    return handle(req, env, {
      connect,
      kv: env.ESSAIS,
      async verifAdmin(t) {
        const r = await fetch(env.APPS_SCRIPT_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action: "rpc", fn: "adminVerif", args: [String(t)] }) });
        try { return (await r.json()).ok === true; } catch (e) { return false; }
      },
    });
  },
};
