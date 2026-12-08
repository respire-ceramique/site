/** Point d'entrée Cloudflare : sockets TCP de Cloudflare, vérification de la clé par Apps Script, compteur d'essais en KV. */
import { connect } from "cloudflare:sockets";
import { handle } from "./app.js";

let TABLE_OK = false;
async function table(env) {
  if (TABLE_OK) return;
  await env.STATS.prepare("CREATE TABLE IF NOT EXISTS stats (jour TEXT NOT NULL, evt TEXT NOT NULL, piece TEXT NOT NULL, src TEXT NOT NULL, app TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (jour, evt, piece, src, app))").run();
  TABLE_OK = true;
}

export default {
  async fetch(req, env) {
    return handle(req, env, {
      connect,
      kv: env.ESSAIS,
      db: env.STATS ? {
        async ajoute(jour, evt, piece, src, app) {
          await table(env);
          await env.STATS.prepare("INSERT INTO stats (jour, evt, piece, src, app, n) VALUES (?1, ?2, ?3, ?4, ?5, 1) ON CONFLICT (jour, evt, piece, src, app) DO UPDATE SET n = n + 1")
            .bind(jour, evt, piece, src, app).run();
        },
        async lit(depuis) {
          await table(env);
          const r = await env.STATS.prepare("SELECT jour, evt, piece, src, app, n FROM stats WHERE jour >= ?1 ORDER BY jour").bind(depuis).all();
          return r.results || [];
        },
      } : null,
      async verifAdmin(t) {
        const r = await fetch(env.APPS_SCRIPT_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action: "rpc", fn: "adminVerif", args: [String(t)] }) });
        try { return (await r.json()).ok === true; } catch (e) { return false; }
      },
    });
  },
};
