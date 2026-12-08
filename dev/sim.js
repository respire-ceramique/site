#!/usr/bin/env node
/*
 * Simulateur local de toute la mécanique Respire, SANS aucun compte.
 * Exécute le VRAI code Apps Script (apps-script/*.js) dans Node, avec des
 * doublures de Google : Drive = dossier dev/drive, Gmail = boîte d'envoi
 * consultable, Sheets = tableaux en mémoire, GitHub Actions = scripts Python
 * du dossier pipeline/ lancés localement.
 *
 *   node dev/sim.js            puis ouvrir http://localhost:8787/ (site)
 *                              et http://localhost:8787/admin (coulisses)
 */
"use strict";
const fs = require("fs");
const path = require("path");
const http = require("http");
const vm = require("vm");
const crypto = require("crypto");
const { spawn, spawnSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const PORT = Number(process.env.PORT || 8787);
const BASE = `http://localhost:${PORT}`;
const DRIVE = path.join(ROOT, "dev/drive");
const STATE_DIR = path.join(ROOT, "dev/state");
const SITE_OUT = path.join(STATE_DIR, "site");      // sortie de pipeline/sync.py en simulation
const PY = fs.existsSync(path.join(ROOT, ".venv/bin/python")) ? path.join(ROOT, ".venv/bin/python") : "python3";
const API_KEY = "cle-de-simulation";

let S; // état persistant
function freshState() {
  return { props: {}, sheets: {}, ids: {}, nextId: 1, outbox: [], offsetMs: 0, cache: {}, jobs: [] };
}
function load() {
  try { S = JSON.parse(fs.readFileSync(path.join(STATE_DIR, "state.json"), "utf8")); } catch (e) { S = freshState(); }
}
function save() {
  fs.mkdirSync(STATE_DIR, { recursive: true });
  // écriture atomique : les tests lisent ce fichier pendant que le simulateur tourne
  const f = path.join(STATE_DIR, "state.json"), tmp = f + "." + process.pid + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(S, null, 1));
  fs.renameSync(tmp, f);
}
const now = () => new Date(Date.now() + S.offsetMs);

/* ---------- Doublure de Drive (sur le dossier dev/drive) ---------- */
function idFor(rel) {
  for (const [id, p] of Object.entries(S.ids)) if (p === rel) return id;
  const id = "f" + S.nextId++;
  S.ids[id] = rel;
  return id;
}
function relOf(id) {
  let rel = S.ids[id];
  if (rel !== undefined && !fs.existsSync(path.join(DRIVE, rel))) {
    // Déplacé à la main (Finder) : Drive garderait le même identifiant, on le retrouve par son nom
    const base = path.basename(rel);
    const found = ["À publier", "En ligne", "Vendues"].map((d) => path.join("Respire", d, base))
      .find((r) => fs.existsSync(path.join(DRIVE, r)));
    if (found) { for (const [k, p] of Object.entries(S.ids)) if (p === rel || p.startsWith(rel + path.sep)) S.ids[k] = found + p.slice(rel.length); rel = found; }
  }
  if (rel === undefined || !fs.existsSync(path.join(DRIVE, rel))) throw new Error("Introuvable : " + id);
  return rel;
}
function iter(arr) { let i = 0; return { hasNext: () => i < arr.length, next: () => arr[i++] }; }
function mimeOf(name) { return /\.png$/i.test(name) ? "image/png" : /\.jpe?g$/i.test(name) ? "image/jpeg" : /\.(mp4|mov|m4v)$/i.test(name) ? "video/mp4" : "application/octet-stream"; }
function Blob(bytes, mime, name) {
  return { getBytes: () => Array.from(bytes), _buf: Buffer.from(bytes), getContentType: () => mime, getName: () => name };
}
function thumbnail(abs) {
  const out = path.join(STATE_DIR, "thumbs", crypto.createHash("sha1").update(abs).digest("hex") + ".jpg");
  if (!fs.existsSync(out)) {
    fs.mkdirSync(path.dirname(out), { recursive: true });
    spawnSync(PY, ["-c", "import sys;from PIL import Image,ImageOps;im=ImageOps.exif_transpose(Image.open(sys.argv[1])).convert('RGB');im.thumbnail((220,220));im.save(sys.argv[2],quality=80)", abs, out]);
  }
  return fs.existsSync(out) ? Blob(fs.readFileSync(out), "image/jpeg", "thumb.jpg") : null;
}
function Folder(rel) {
  const abs = () => path.join(DRIVE, rel);
  const children = (dirs) => fs.readdirSync(abs(), { withFileTypes: true })
    .filter((d) => !d.name.startsWith(".") && d.isDirectory() === dirs)
    .map((d) => (dirs ? Folder : File)(path.join(rel, d.name)));
  return {
    getId: () => idFor(rel), getName: () => path.basename(rel) || "Mon Drive",
    getFolders: () => iter(children(true)), getFiles: () => iter(children(false)),
    getFoldersByName: (n) => iter(children(true).filter((f) => f.getName() === n)),
    createFolder: (n) => { fs.mkdirSync(path.join(abs(), n), { recursive: true }); return Folder(path.join(rel, n)); },
    createFile: (blob) => { fs.writeFileSync(path.join(abs(), blob.getName()), blob._buf); return File(path.join(rel, blob.getName())); },
    getParents: () => iter(rel ? [Folder(path.dirname(rel) === "." ? "" : path.dirname(rel))] : []),
    isTrashed: () => false, setTrashed: () => {},
    moveTo: (dest) => {
      const destRel = S.ids[dest.getId()];
      const newRel = path.join(destRel, path.basename(rel));
      fs.renameSync(abs(), path.join(DRIVE, newRel));
      for (const [id, p] of Object.entries(S.ids)) {
        if (p === rel || p.startsWith(rel + path.sep)) S.ids[id] = newRel + p.slice(rel.length);
      }
      rel = newRel;
    },
  };
}
function File(rel) {
  const abs = () => path.join(DRIVE, rel);
  return {
    getId: () => idFor(rel), getName: () => path.basename(rel), getMimeType: () => mimeOf(rel),
    getBlob: () => Blob(fs.readFileSync(abs()), mimeOf(rel), path.basename(rel)),
    getThumbnail: () => thumbnail(abs()),
    getParents: () => iter([Folder(path.dirname(rel))]),
    getLastUpdated: () => fs.statSync(abs()).mtime,
    isTrashed: () => false, setTrashed: () => {},
    getSize: () => fs.statSync(abs()).size,
    moveTo: (dest) => {
      const newRel = path.join(S.ids[dest.getId()], path.basename(rel));
      fs.renameSync(abs(), path.join(DRIVE, newRel));
      for (const [id, p] of Object.entries(S.ids)) if (p === rel) S.ids[id] = newRel;
      rel = newRel;
    },
  };
}
const DriveApp = {
  getRootFolder: () => Folder(""),
  getFolderById: (id) => Folder(relOf(id)),
  getFileById: (id) => {
    if (S.sheets[id]) return { moveTo: () => {} }; // le registre lui-même
    return File(relOf(id));
  },
};

/* ---------- Doublure de Sheets ---------- */
function Sheet(ssId, name) {
  const rows = () => S.sheets[ssId][name];
  const read = (v) => (typeof v === "string" && v.startsWith("'") ? v.slice(1) : v);
  return {
    getDataRange: () => ({ getValues: () => rows().map((r) => r.map(read)) }),
    getLastColumn: () => Math.max(0, ...rows().map((r) => r.length)),
    getRange: (r, c, nr = 1, nc = 1) => ({
      getValue: () => read((rows()[r - 1] || [])[c - 1] ?? ""),
      setValues: (vals) => {
        for (let i = 0; i < nr; i++) {
          while (rows().length < r + i) rows().push([]);
          for (let j = 0; j < nc; j++) rows()[r - 1 + i][c - 1 + j] = vals[i][j];
        }
      },
    }),
    appendRow: (arr) => rows().push(arr.slice()),
  };
}
const SpreadsheetApp = {
  create: () => { const id = "sheet" + S.nextId++; S.sheets[id] = {}; return { getId: () => id }; },
  openById: (id) => ({
    getSheetByName: (n) => (S.sheets[id][n] ? Sheet(id, n) : null),
    insertSheet: (n) => { S.sheets[id][n] = []; return Sheet(id, n); },
  }),
};

/* ---------- Doublure de Gmail ---------- */
const GmailApp = {
  sendEmail: (to, subject, body, opts) => {
    const n = S.outbox.length + 1;
    let html = opts.htmlBody;
    for (const [cid, blob] of Object.entries(opts.inlineImages || {})) {
      const f = `mail${n}_${cid}.jpg`;
      fs.mkdirSync(path.join(STATE_DIR, "mailimg"), { recursive: true });
      fs.writeFileSync(path.join(STATE_DIR, "mailimg", f), blob._buf);
      html = html.split(`cid:${cid}`).join(`/mailimg/${f}`);
    }
    S.outbox.push({ n, to, subject, html, replyTo: opts.replyTo || "", date: now().toISOString() });
    log(`mail -> ${to} : ${subject}`);
  },
};

/* ---------- Doublure de GitHub Actions ---------- */
let queue = Promise.resolve();
function runPipeline(kind) {
  queue = queue.then(() => new Promise((resolve) => {
    const script = { analyse: "pipeline/analyse.py", ticket: "pipeline/ticket.py", relecture: "pipeline/relecture.py" }[kind] || "pipeline/sync.py";
    log(`GitHub Actions (simulé) : ${kind} démarre`);
    const child = spawn(PY, [script], {
      cwd: ROOT,
      env: { ...process.env, RESPIRE_WEBAPP_URL: BASE + "/exec", RESPIRE_KEY: API_KEY, RESPIRE_SITE_DIR: SITE_OUT, RESPIRE_DEMO_TEXTS: path.join(ROOT, "dev/demo_texts.json") },
    });
    let out = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (out += d));
    child.on("close", (code) => {
      log(`GitHub Actions (simulé) : ${kind} terminé (code ${code})\n${out.trim()}`);
      save();
      resolve();
    });
  }));
}
// Faux Google Photos (Photos Picker API) : la sélection est « terminée » au 2e coup d'œil,
// avec deux photos du dossier dev/photos-reelles (ou du site).
const fakePicker = {}, fakeUploads = {};
function fakePhotos() {
  const dirs = [path.join(__dirname, "photos-reelles"), path.join(__dirname, "..", "site", "images")];
  const out = [];
  for (const d of dirs) {
    if (!fs.existsSync(d)) continue;
    for (const sub of fs.readdirSync(d)) {
      const sd = path.join(d, sub);
      if (!fs.statSync(sd).isDirectory()) continue;
      for (const f of fs.readdirSync(sd)) if (/\.jpe?g$/i.test(f) && !/_v\./.test(f)) out.push(path.join(sd, f));
    }
  }
  return out.slice(0, 2);
}
const pickerResp = (obj, code = 200) => ({ getResponseCode: () => code, getContentText: () => JSON.stringify(obj) });
const UrlFetchApp = {
  fetch: (url, opts) => {
    const pk = url.match(/^https:\/\/photospicker\.googleapis\.com\/v1\/(sessions|mediaItems)(?:\/([\w-]+))?/);
    if (pk) {
      const method = (opts.method || "get").toLowerCase();
      if (pk[1] === "sessions" && method === "post") {
        const id = crypto.randomUUID();
        fakePicker[id] = { polls: 0 };
        return pickerResp({ id, pickerUri: BASE + "/fake-photos", mediaItemsSet: false });
      }
      if (pk[1] === "sessions" && method === "delete") { delete fakePicker[pk[2]]; return pickerResp({}); }
      if (pk[1] === "sessions") {
        const ss = fakePicker[pk[2]];
        if (!ss) return pickerResp({ error: { status: "NOT_FOUND" } }, 404);
        ss.polls++;
        return pickerResp({ id: pk[2], mediaItemsSet: ss.polls >= 2 });
      }
      const vid = path.join(__dirname, "videos-test", "test.mov");
      const items = fakePhotos().map((f, i) => ({ id: "m" + i, mediaFile: { baseUrl: "file://" + f, mimeType: "image/jpeg" } }));
      if (fs.existsSync(vid)) items.push({ id: "v0", mediaFile: { baseUrl: "file://" + vid, mimeType: "video/mp4", mediaFileMetadata: { videoMetadata: { processingStatus: "READY" } } } });
      return pickerResp({ mediaItems: items });
    }
    const rangeOf = (h) => { const m = /bytes=(\d+)-(\d+)/.exec((h && (h.Range || h.range)) || ""); return m ? [Number(m[1]), Number(m[2])] : null; };
    const partial = (buf, h) => {
      const r = rangeOf(h);
      if (!r) return { getResponseCode: () => 200, getContent: () => Array.from(buf), getHeaders: () => ({}), getBlob: () => Blob(buf, "image/jpeg", "x") };
      const part = buf.subarray(r[0], Math.min(buf.length, r[1] + 1));
      return { getResponseCode: () => 206, getContent: () => Array.from(part), getHeaders: () => ({ "Content-Range": `bytes ${r[0]}-${r[0] + part.length - 1}/${buf.length}` }) };
    };
    if (url.startsWith("file://")) {  // faux Google Photos : vignette (=w..-h..) ou vidéo (=dv)
      const f = url.replace(/^file:\/\//, "").replace(/=(dv|w\d+-h\d+(-no)?)$/, "");
      if (/=w\d+/.test(url) && /\.(mov|mp4)$/i.test(f)) {  // aperçu d'une vidéo : une photo quelconque
        const ph = fakePhotos()[0];
        return { getResponseCode: () => (ph ? 200 : 404), getContent: () => (ph ? Array.from(fs.readFileSync(ph)) : []), getHeaders: () => ({}) };
      }
      return partial(fs.readFileSync(f), opts.headers);
    }
    const dm = url.match(/^https:\/\/www\.googleapis\.com\/drive\/v3\/files\/([^?]+)\?alt=media/);
    if (dm) return partial(fs.readFileSync(path.join(DRIVE, relOf(decodeURIComponent(dm[1])))), opts.headers);
    if (url.startsWith("https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable")) {
      const meta = JSON.parse(opts.payload);
      const up = "up" + S.nextId++;
      fakeUploads[up] = { meta, bufs: [] };
      return { getResponseCode: () => 200, getHeaders: () => ({ Location: BASE + "/fake-upload/" + up }), getContentText: () => "" };
    }
    const um = url.match(/\/fake-upload\/(\w+)$/);
    if (um) {
      const u = fakeUploads[um[1]];
      u.bufs.push(Buffer.from(opts.payload));
      const [, last, total] = /bytes \d+-(\d+)\/(\d+)/.exec(opts.headers["Content-Range"]).map(Number);
      if (last + 1 < total) return { getResponseCode: () => 308, getHeaders: () => ({}), getContentText: () => "" };
      const file = Folder(relOf(u.meta.parents[0])).createFile(Blob(Buffer.concat(u.bufs), "video/mp4", u.meta.name));
      delete fakeUploads[um[1]];
      return { getResponseCode: () => 200, getHeaders: () => ({}), getContentText: () => JSON.stringify({ id: file.getId() }) };
    }
    const m = /\/dispatches$/.test(url) && JSON.parse(opts.payload);
    if (m) setTimeout(() => runPipeline(m.event_type), 50);
    return { getResponseCode: () => 204, getContentText: () => "" };
  },
  fetchAll: (reqs) => reqs.map((r) => {
    const f = r.url.replace(/^file:\/\//, "").replace(/=w\d+-h\d+$/, "");
    const ok = fs.existsSync(f);
    return { getResponseCode: () => (ok ? 200 : 404), getBlob: () => Blob(ok ? fs.readFileSync(f) : Buffer.alloc(0), "image/jpeg", path.basename(f)) };
  }),
};

/* ---------- Autres services ---------- */
function log(msg) { S.jobs.push({ t: now().toISOString(), msg }); console.log(msg); }
const sandbox = {
  console: { log: (...a) => log(a.join(" ")), warn: (...a) => log("warn " + a.join(" ")), error: (...a) => log("ERREUR " + a.join(" ")) },
  DriveApp, SpreadsheetApp, GmailApp, UrlFetchApp,
  PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => S.props[k] ?? null, setProperty: (k, v) => { S.props[k] = String(v); } }) },
  LockService: { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) },
  CacheService: { getScriptCache: () => ({
    get: (k) => { const c = S.cache[k]; return c && c.exp > now().getTime() ? c.v : null; },
    put: (k, v, ttl) => { S.cache[k] = { v, exp: now().getTime() + ttl * 1000 }; },
    remove: (k) => { delete S.cache[k]; },
  }) },
  Utilities: {
    computeHmacSha256Signature: (v, k) => Array.from(crypto.createHmac("sha256", k).update(v).digest()),
    computeDigest: (alg, v) => Array.from(crypto.createHash(String(alg).toLowerCase().replace("_", "")).update(String(v)).digest()).map((x) => (x > 127 ? x - 256 : x)),
    DigestAlgorithm: { SHA_1: "SHA_1", SHA_256: "SHA_256", MD5: "MD5" }, Charset: { UTF_8: "UTF_8" },
    base64EncodeWebSafe: (b) => Buffer.from(b).toString("base64").replace(/\+/g, "-").replace(/\//g, "_"),
    base64Encode: (b) => Buffer.from(b).toString("base64"),
    base64Decode: (s) => Array.from(Buffer.from(s, "base64")),
    newBlob: (bytes, mime, name) => Blob(Buffer.from(bytes), mime, name),
    getUuid: () => crypto.randomUUID(),
    formatDate: (d, tz, f) => { const i = d.toISOString(); const m = { yyyy: i.slice(0, 4), MM: i.slice(5, 7), dd: i.slice(8, 10), HH: i.slice(11, 13), mm: i.slice(14, 16) }; return f ? f.replace(/yyyy|MM|dd|HH|mm/g, (k) => m[k]) : i.slice(0, 10).replace(/-/g, ""); },
  },
  Session: { getEffectiveUser: () => ({ getEmail: () => "yara@exemple.test" }) },
  ScriptApp: {
    getService: () => ({ getUrl: () => BASE + "/exec" }),
    getOAuthToken: () => "jeton-simule",
    getProjectTriggers: () => [], deleteTrigger: () => {},
    newTrigger: () => { const t = { timeBased: () => t, everyMinutes: () => t, everyDays: () => t, atHour: () => t, inTimezone: () => t, create: () => t }; return t; },
  },
  ContentService: { MimeType: { JSON: "application/json" }, createTextOutput: (s) => { const o = { _text: s, setMimeType: () => o }; return o; } },
  HtmlService: {
    createHtmlOutput: (h) => { const o = { _html: h, setTitle: () => o, addMetaTag: () => o, setFaviconUrl: () => o }; return o; },
    createTemplateFromFile: (name) => {
      const tpl = { evaluate: () => {
        const src = fs.readFileSync(path.join(ROOT, "apps-script", name + ".html"), "utf8")
          .replace(/<\?!?=\s*(\w+)\s*\?>/g, (m, k) => (m.startsWith("<?!=") ? String(tpl[k]) : String(tpl[k]).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c])));
        const o = { _html: src, setTitle: () => o, addMetaTag: () => o, setFaviconUrl: () => o }; return o;
      } };
      return tpl;
    },
  },
};
vm.createContext(sandbox);
for (const f of fs.readdirSync(path.join(ROOT, "apps-script")).filter((f) => f.endsWith(".js")).sort()) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, "apps-script", f), "utf8"), sandbox, { filename: f });
}
vm.runInContext("CFG.SITE_URL = " + JSON.stringify(BASE), sandbox);  // liens des mails vers le site simulé
const SandboxDate = vm.runInContext("Date", sandbox);
// horloge simulée (pour tester les relances à J+7), avec le Date du bac à sable
sandbox.now_ = () => new SandboxDate(now().getTime());

function setup() {
  sandbox.setup();
  S.props.API_KEY = API_KEY;
  S.props.GITHUB_REPO = "simulation/respire";
  S.props.GITHUB_TOKEN = "jeton-simulation";
  S.props.WEBAPP_URL = BASE + "/exec";
  save();
}

function reset() {
  fs.rmSync(DRIVE, { recursive: true, force: true });
  fs.rmSync(STATE_DIR, { recursive: true, force: true });
  S = freshState();
  fs.mkdirSync(DRIVE, { recursive: true });
  setup(); // crée « Respire/À publier », « En ligne », « Vendues »
  const r = spawnSync(PY, [path.join(ROOT, "dev/make_fake_pieces.py"), path.join(DRIVE, "Respire", "À publier")], { encoding: "utf8" });
  log("Pièces fictives créées dans Drive/Respire/À publier\n" + (r.stdout || "") + (r.stderr || ""));
  save();
}

/** Déclencheur 10 min : 2 passages espacés de 11 min (le dépôt est considéré terminé s'il ne bouge plus). */
function scan() { sandbox.scanJob(); S.offsetMs += 11 * 60000; sandbox.scanJob(); save(); }
function daily(days) { S.offsetMs += days * 86400000; sandbox.dailyJob(); save(); }

/* ---------- Serveur HTTP ---------- */
const SHIM = `<script>window.google={script:{run:(function mk(s,f){return new Proxy({},{get:function(_,n){
if(n==="withSuccessHandler")return function(h){return mk(h,f)};if(n==="withFailureHandler")return function(h){return mk(s,h)};
return function(){var a=[].slice.call(arguments);fetch("/run",{method:"POST",body:JSON.stringify({fn:n,args:a})}).then(function(r){return r.json()})
.then(function(r){r.ok?(s&&s(r.result)):(f&&f(new Error(r.error)))})}}})})()}};</script>`;
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".jpg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml" };

function serveFile(res, file) {
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); return res.end("404"); }
  res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-store" });
  fs.createReadStream(file).pipe(res);
}
function body(req) { return new Promise((ok) => { let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => ok(b)); }); }
function send(res, out) {
  if (out && out._html !== undefined) { res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }); return res.end(out._html.replace("<head>", "<head>" + SHIM)); }
  res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*" });
  res.end(out && out._text !== undefined ? out._text : JSON.stringify(out));
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

function adminPage() {
  const tables = Object.values(S.sheets)[0] || {};
  const tableHtml = Object.entries(tables).map(([name, rows]) => `<h3>${name}</h3><div class="scroll"><table>${rows.map((r, i) =>
    `<tr>${r.map((c) => `<${i ? "td" : "th"}>${esc(String(c ?? "").replace(/^'/, "").slice(0, 60))}</${i ? "td" : "th"}>`).join("")}</tr>`).join("")}</table></div>`).join("");
  const mails = S.outbox.slice().reverse().map((m) => `<details ${m.n === S.outbox.length ? "open" : ""}><summary><b>#${m.n}</b> ${esc(m.date.slice(0, 16).replace("T", " "))} · à ${esc(m.to)} · ${esc(m.subject)}</summary>
    <iframe srcdoc="${esc(m.html)}" onload="this.style.height=this.contentDocument.body.scrollHeight+30+'px'"></iframe></details>`).join("");
  const jobs = S.jobs.slice(-25).reverse().map((j) => `<pre>${esc(j.t.slice(0, 16).replace("T", " "))}  ${esc(j.msg)}</pre>`).join("");
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>Coulisses Respire (simulation)</title><style>
  body{font-family:Helvetica,Arial,sans-serif;margin:0;background:#f4f4f4;color:#222}header{background:#2f4aa0;color:#fff;padding:14px 24px}
  main{display:grid;grid-template-columns:1fr 1fr;gap:20px;padding:20px}section{background:#fff;border-radius:10px;padding:16px;min-width:0}
  button{font:inherit;padding:8px 14px;border-radius:18px;border:0;background:#2f4aa0;color:#fff;cursor:pointer;margin:4px 6px 4px 0}
  iframe{width:100%;border:1px solid #ddd;border-radius:8px;background:#fff;margin:8px 0}details{border-bottom:1px solid #eee;padding:6px 0}
  table{border-collapse:collapse;font-size:12px}td,th{border:1px solid #ddd;padding:3px 6px;white-space:nowrap}.scroll{overflow:auto}
  pre{white-space:pre-wrap;font-size:12px;margin:4px 0;background:#fafafa;padding:4px}</style></head><body>
  <header><b>Coulisses Respire</b> · simulation locale · date simulée : ${now().toLocaleString("fr-FR")} · <a style="color:#fff" href="/" target="_blank">ouvrir le site</a></header>
  <main><section><h2>Actions</h2>
  <form method="post" action="/admin/scan" style="display:inline"><button>1. Scanner Drive (déclencheur 10 min)</button></form>
  <form method="post" action="/admin/daily" style="display:inline"><input type="hidden" name="days" value="7"><button>Avancer de 7 jours + tâche quotidienne</button></form>
  <form method="post" action="/admin/reset" style="display:inline" onsubmit="return confirm('Tout remettre à zéro ?')"><button style="background:#a33b3b">Remettre à zéro</button></form>
  <p style="font-size:13px;color:#666">Drive simulé : <code>dev/drive/Respire/</code>. Ajoutez-y un dossier dans « À publier » pour tester un dépôt, ou déplacez un dossier « En ligne » vers « Vendues ».</p>
  <h2>Journal</h2>${jobs}<h2>Registre (Google Sheet)</h2>${tableHtml}</section>
  <section><h2>Boîte d'envoi Gmail (${S.outbox.length})</h2>${mails || "<p>Aucun mail.</p>"}</section></main>
  <script>setTimeout(function(){location.reload()},8000)</script></body></html>`;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, BASE);
  try {
    if (url.pathname.startsWith("/mail/")) return await routeMail(req, res, url);
    if (url.pathname === "/exec" && req.method === "GET") {
      const out = sandbox.doGet({ parameter: Object.fromEntries(url.searchParams) }); save(); return send(res, out);
    }
    if (url.pathname === "/exec" && req.method === "POST") {
      const out = sandbox.doPost({ postData: { contents: await body(req) } }); save(); return send(res, out);
    }
    if (url.pathname === "/admin/call" && req.method === "POST") {  // tests uniquement : fonctions internes
      const { fn, args } = JSON.parse(await body(req));
      if (typeof sandbox[fn] !== "function") throw new Error("Fonction inconnue");
      return send(res, { ok: true, result: sandbox[fn](...args) });
    }
    if (url.pathname === "/run" && req.method === "POST") {
      const { fn, args } = JSON.parse(await body(req));
      // Comme google.script.run : seules les fonctions publiques (sans « _ » final) sont appelables
      if (typeof sandbox[fn] !== "function" || fn.endsWith("_")) throw new Error("Fonction inconnue");
      try { const result = sandbox[fn](...args); save(); return send(res, { ok: true, result }); }
      catch (e) { save(); return send(res, { ok: false, error: e.message }); }
    }
    if (url.pathname.startsWith("/fake-photos")) {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      return res.end("<!doctype html><meta charset=utf-8><title>Faux Google Photos</title><p style='font:16px sans-serif;padding:40px'>Faux Google Photos (simulateur) : deux photos sont « choisies ». Tu peux fermer cet onglet.</p>");
    }
    if (url.pathname === "/admin") { res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }); return res.end(adminPage()); }
    if (url.pathname.startsWith("/admin/") && req.method === "POST") {
      const action = url.pathname.slice(7);
      if (action === "scan") scan();
      if (action === "daily") daily(Number(new URLSearchParams(await body(req)).get("days") || 7));
      if (action === "reset") reset();
      res.writeHead(303, { Location: "/admin" }); return res.end();
    }
    if (url.pathname.startsWith("/mailimg/")) return serveFile(res, path.join(STATE_DIR, "mailimg", path.basename(url.pathname)));
    if (url.pathname === "/assets/config.js") {
      res.writeHead(200, { "Content-Type": "text/javascript" }); return res.end(`window.RESPIRE={api:${JSON.stringify(BASE + "/exec")},mail:${JSON.stringify(BASE + "/mail")}};`);
    }
    // Site : données et photos produites par sync.py (simulé), le reste depuis site/
    const rel = decodeURIComponent(url.pathname.endsWith("/") ? url.pathname + "index.html" : url.pathname);
    if (rel.startsWith("/data/") || rel.startsWith("/images/")) {
      const f = path.join(SITE_OUT, path.normalize(rel));
      if (fs.existsSync(f)) return serveFile(res, f);
      if (rel === "/data/pieces.json") { res.writeHead(200, { "Content-Type": "application/json" }); return res.end("[]"); }
    }
    return serveFile(res, path.join(ROOT, "site", path.normalize(rel)));
  } catch (e) {
    console.error(e);
    res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" }); res.end(String(e.stack || e));
  }
});

/* ---------- Boîte mail simulée : le vrai service (worker/src/app.js) contre de faux IMAP/SMTP ---------- */
const fauxMail = require("./imap_fake.js");
const IMAP_PORT = PORT + 206, SMTP_PORT = PORT + 212, SMTP_RECUS = [];
let BOITE = fauxMail.demo(Date.now()), mailApp = null;
const MAIL_ENV = { IMAP_HOST: "127.0.0.1", IMAP_PORT: String(IMAP_PORT), IMAP_TLS: "off", SMTP_HOST: "127.0.0.1", SMTP_PORT: String(SMTP_PORT), SMTP_TLS: "off",
  MAIL_USER: "yara@respire-ceramique.fr", MAIL_PASS: "mdp-simulation", MAIL_NOM: "Yara · Respire", MAIL_CODE: "1234", SESSION_KEY: "cle-session-simulation", ORIGINES: BASE };
const kvMem = new Map(), STATS_MEM = new Map();
const MAIL_DEPS = {
  connect: ({ hostname, port }) => { const { Readable, Writable } = require("stream"); const s = require("net").connect(port, hostname); s.on("error", () => {}); return { readable: Readable.toWeb(s), writable: Writable.toWeb(s), close: () => { s.end(); return Promise.resolve(); } }; },
  kv: { get: async (k) => { const v = kvMem.get(k); return v && v.exp > Date.now() ? v.v : null; }, put: async (k, v, o) => { kvMem.set(k, { v, exp: Date.now() + ((o && o.expirationTtl) || 86400) * 1000 }); }, delete: async (k) => { kvMem.delete(k); } },
  db: {  // statistiques de visite : la même table que D1, en mémoire (+ sandbox.simStats pour les tests)
    ajoute: async (jour, evt, piece, src, app) => { const k = [jour, evt, piece, src, app].join("|"); STATS_MEM.set(k, (STATS_MEM.get(k) || 0) + 1); },
    lit: async (depuis) => [...STATS_MEM].map(([k, n]) => { const [jour, evt, piece, src, app] = k.split("|"); return { jour, evt, piece, src, app, n }; }).filter((r) => r.jour >= depuis).sort((a, b) => a.jour.localeCompare(b.jour)),
  },
  verifAdmin: async (t) => { try { sandbox.checkAdmin_(t); return true; } catch (e) { return false; } },
};
// tests : boîte de démo remise à zéro, mails partis par le faux SMTP
sandbox.simMailReset = () => { BOITE = fauxMail.demo(Date.now()); SMTP_RECUS.length = 0; kvMem.clear(); return true; };
sandbox.simSmtp = () => SMTP_RECUS;
// statistiques de démo : 60 jours de visites inventées (simulateur et captures du guide uniquement)
sandbox.simStatsDemo = (ids) => {
  STATS_MEM.clear();
  const src = ["instagram", "instagram", "instagram", "google", "direct", "direct", "autre"];
  let g = 7; const rnd = () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
  for (let j = 59; j >= 0; j--) {
    const jour = new Date(sandbox.now_().getTime() - j * 864e5).toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
    const visites = Math.round(6 + 14 * rnd() + (j < 20 ? 10 : 0) + (j % 7 === 3 ? 18 : 0));
    for (let v = 0; v < visites; v++) {
      const s = src[Math.floor(rnd() * src.length)], a = rnd() < 0.72 ? "mobile" : "ordi";
      const add = (e, p) => { const k = [jour, e, p || "", s, a].join("|"); STATS_MEM.set(k, (STATS_MEM.get(k) || 0) + 1); };
      add("visite");
      if (rnd() < 0.7) { const p = ids[Math.floor(Math.pow(rnd(), 1.8) * ids.length)]; add("piece", p); if (rnd() < 0.12) { add("veux", p); if (rnd() < 0.6) add("reserve", p); } }
      if (rnd() < 0.05) add("insta");
    }
  }
  return STATS_MEM.size;
};
async function routeMail(req, res, url) {
  if (!mailApp) mailApp = await import(require("url").pathToFileURL(path.join(ROOT, "worker/src/app.js")).href);
  const b = req.method === "POST" ? await body(req) : undefined;
  const r = await mailApp.handle(new Request(BASE + url.pathname, { method: req.method, headers: Object.entries(req.headers).filter(([, v]) => typeof v === "string"), body: b }), MAIL_ENV, MAIL_DEPS, "/mail");
  const h = {}; r.headers.forEach((v, k) => { h[k] = v; });
  res.writeHead(r.status, h); res.end(Buffer.from(await r.arrayBuffer()));
}

load();
if (!S.props.SHEET_ID) reset();
// Commandes en ligne (tests automatiques) : node dev/sim.js --reset | --scan | --daily N
const cli = process.argv.slice(2);
if (cli.length) {
  if (cli.includes("--reset")) reset();
  if (cli.includes("--scan")) scan();
  const i = cli.indexOf("--daily"); if (i >= 0) daily(Number(cli[i + 1] || 7));
  save();
}
if (!cli.includes("--no-server")) {
  server.listen(PORT, () => console.log(`Site : ${BASE}/   Coulisses : ${BASE}/admin`));
  fauxMail.serveurImap(IMAP_PORT, () => BOITE, MAIL_ENV.MAIL_USER, MAIL_ENV.MAIL_PASS);
  fauxMail.serveurSmtp(SMTP_PORT, MAIL_ENV.MAIL_USER, MAIL_ENV.MAIL_PASS, (m) => { SMTP_RECUS.push(m); log("mail SMTP -> " + m.a); });
}
module.exports = { sandbox, scan, daily, reset, state: () => S };
