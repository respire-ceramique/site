/**
 * « Choisir dans Google Photos » (back-office) : sélecteur officiel de Google Photos (Photos Picker API).
 * Le site ne voit que les photos que Yara coche, jamais le reste de sa bibliothèque.
 * Prérequis (une fois) : projet Google Cloud standard relié au script, API « Photos Picker » activée.
 */
var PICKER_API = 'https://photospicker.googleapis.com/v1/';
var PICKER_MAX = 12;

function picker_(method, path, body) {
  var opts = { method: method, muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } };
  if (body) { opts.contentType = 'application/json'; opts.payload = JSON.stringify(body); }
  var r = UrlFetchApp.fetch(PICKER_API + path, opts), code = r.getResponseCode(), txt = r.getContentText();
  if (code >= 300) {
    console.warn('Photos Picker ' + code + ' ' + txt);
    if (code === 403 && /not been used|disabled|SERVICE_DISABLED/.test(txt)) throw new Error('Google Photos n\'est pas encore activé pour Respire (réglage à faire une fois dans Google Cloud).');
    if (/FAILED_PRECONDITION/.test(txt)) throw new Error('Aucun compte Google Photos actif sur ce compte Google.');
    if (/RESOURCE_EXHAUSTED/.test(txt)) throw new Error('Trop de sélections Google Photos ouvertes : réessaie dans quelques minutes.');
    throw new Error('Google Photos ne répond pas (' + code + ') : réessaie dans un instant.');
  }
  return txt ? JSON.parse(txt) : {};
}

/** Ouvre une sélection : renvoie l'adresse de Google Photos à ouvrir dans un nouvel onglet. */
function adminPhotosStart(t) {
  checkAdmin_(t);
  var s = picker_('post', 'sessions', { pickingConfig: { maxItemCount: String(PICKER_MAX) } });
  return { id: s.id, uri: s.pickerUri + '/autoclose' };
}

/** Interrogé toutes les quelques secondes par la page : renvoie les photos quand Yara a fini. */
function adminPhotosPoll(t, id) {
  checkAdmin_(t);
  if (!/^[\w-]+$/.test(String(id || ''))) throw new Error('Sélection inconnue.');
  var s = picker_('get', 'sessions/' + id);
  if (!s.mediaItemsSet) return { done: false };
  var items = [], token = '';
  do {
    var page = picker_('get', 'mediaItems?sessionId=' + encodeURIComponent(id) + '&pageSize=50' + (token ? '&pageToken=' + encodeURIComponent(token) : ''));
    items = items.concat(page.mediaItems || []);
    token = page.nextPageToken || '';
  } while (token && items.length < PICKER_MAX);
  var images = items.filter(function (m) { return m.mediaFile && /^image\//.test(m.mediaFile.mimeType || ''); }).slice(0, PICKER_MAX);
  var auth = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() };
  var reqs = images.map(function (m) { return { url: m.mediaFile.baseUrl + '=w2000-h2000', headers: auth, muteHttpExceptions: true }; });
  var photos = UrlFetchApp.fetchAll(reqs).filter(function (r) { return r.getResponseCode() === 200; }).map(function (r) {
    var b = r.getBlob();
    return 'data:' + (b.getContentType() || 'image/jpeg') + ';base64,' + Utilities.base64Encode(b.getBytes());
  });
  try { picker_('delete', 'sessions/' + id); } catch (e) { console.warn(e); }
  return { done: true, photos: photos, videos: items.length - images.length };
}

/** À lancer une fois depuis l'éditeur après l'ajout d'une autorisation : fait apparaître l'écran d'accord Google. */
function autoriser() {
  ScriptApp.getOAuthToken();
  DriveApp.getRootFolder();
  return 'Autorisations à jour.';
}
