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
  var isVideo = function (m) { return m.mediaFile && /^video\//.test(m.mediaFile.mimeType || ''); };
  var images = items.filter(function (m) { return m.mediaFile && /^image\//.test(m.mediaFile.mimeType || ''); }).slice(0, PICKER_MAX);
  var vids = items.filter(isVideo).slice(0, VIDEO_MAX);
  // Google Photos prépare la vidéo quelques secondes après la sélection : on réessaie au prochain passage
  if (vids.some(function (m) { var vm = (m.mediaFile.mediaFileMetadata || {}).videoMetadata || {}; return vm.processingStatus && vm.processingStatus !== 'READY'; })) return { done: false };
  var auth = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() };
  var reqs = images.map(function (m) { return { url: m.mediaFile.baseUrl + '=w2000-h2000', headers: auth, muteHttpExceptions: true }; });
  var photos = UrlFetchApp.fetchAll(reqs).filter(function (r) { return r.getResponseCode() === 200; }).map(function (r) {
    var b = r.getBlob();
    return 'data:' + (b.getContentType() || 'image/jpeg') + ';base64,' + Utilities.base64Encode(b.getBytes());
  });
  var videos = vids.map(function (m, i) {
    var poster = UrlFetchApp.fetch(m.mediaFile.baseUrl + '=w600-h600-no', { headers: auth, muteHttpExceptions: true });
    return { id: copyVideo_(m.mediaFile.baseUrl + '=dv', 'video-' + (i + 1) + '.mp4', tmpFolder_().getId()),
      poster: poster.getResponseCode() === 200 ? 'data:image/jpeg;base64,' + Utilities.base64Encode(poster.getContent()) : '' };
  });
  try { picker_('delete', 'sessions/' + id); } catch (e) { console.warn(e); }
  return { done: true, photos: photos, videos: videos };
}

var VIDEO_MAX = 3;
var VIDEO_MAX_MB = 250;

/** Dossier d'attente des vidéos venues de Google Photos (déplacées dans le dossier de la pièce à l'ajout). */
function tmpFolder_() {
  var id = prop_('GPHOTOS_TMP_ID');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) { /* supprimé : on le recrée */ } }
  var root = DriveApp.getFolderById(prop_('INBOX_ID')).getParents().next();
  var f = root.createFolder('(vidéos Google Photos en attente)');
  setProp_('GPHOTOS_TMP_ID', f.getId());
  return f;
}

/** Copie une vidéo de Google Photos vers Drive par morceaux de 8 Mo (envoi « reprenable » de l'API Drive). */
function copyVideo_(url, name, folderId) {
  var token = ScriptApp.getOAuthToken();
  var init = UrlFetchApp.fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable', {
    method: 'post', contentType: 'application/json; charset=UTF-8', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + token, 'X-Upload-Content-Type': 'video/mp4' },
    payload: JSON.stringify({ name: name, parents: [folderId], mimeType: 'video/mp4' })
  });
  var h = init.getHeaders(), session = h.Location || h.location;
  if (!session) throw new Error('Copie de la vidéo impossible (Drive ' + init.getResponseCode() + ').');
  var start = 0, total = null;
  for (var guard = 0; guard < 100; guard++) {
    var end = start + CHUNK - 1;
    var r = UrlFetchApp.fetch(url, { headers: { Authorization: 'Bearer ' + token, Range: 'bytes=' + start + '-' + end }, muteHttpExceptions: true });
    var code = r.getResponseCode();
    if (code !== 200 && code !== 206) throw new Error('Google Photos refuse la vidéo (' + code + ') : réessaie dans un instant.');
    var bytes = r.getContent();
    var cr = String(r.getHeaders()['Content-Range'] || r.getHeaders()['content-range'] || '');
    total = code === 200 ? bytes.length : Number(cr.split('/')[1]) || null;
    if (!total) throw new Error('Taille de la vidéo inconnue.');
    if (total > VIDEO_MAX_MB * 1048576) throw new Error('Vidéo trop lourde (plus de ' + VIDEO_MAX_MB + ' Mo) : raccourcis-la dans Google Photos.');
    if (code === 200) start = 0;
    var last = start + bytes.length - 1;
    var put = UrlFetchApp.fetch(session, { method: 'put', payload: bytes, muteHttpExceptions: true,
      headers: { 'Content-Range': 'bytes ' + start + '-' + last + '/' + total } });
    var pc = put.getResponseCode();
    if (pc === 200 || pc === 201) return JSON.parse(put.getContentText()).id;
    if (pc !== 308) throw new Error('Copie de la vidéo interrompue (Drive ' + pc + ').');
    start = last + 1;
  }
  throw new Error('Copie de la vidéo interrompue.');
}

/** À lancer une fois depuis l'éditeur après l'ajout d'une autorisation : fait apparaître l'écran d'accord Google. */
function autoriser() {
  ScriptApp.getOAuthToken();
  DriveApp.getRootFolder();
  return 'Autorisations à jour.';
}
