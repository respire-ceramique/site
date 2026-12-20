/** Cycle de vie d'une pièce : dépôt dans Drive -> analyse -> validation -> en ligne -> vendue. */

var IMAGE_RE = /\.(jpe?g|png|heic|webp)$/i;
var VIDEO_RE = /\.(mp4|mov|m4v|webm|3gp)$/i;

function listImages_(folder) {
  var out = [], it = folder.getFiles();
  while (it.hasNext()) {
    var f = it.next();
    if ((IMAGE_RE.test(f.getName()) || /^image\//.test(f.getMimeType())) && !f.isTrashed()) out.push(f);
  }
  out.sort(function (a, b) { return a.getName() < b.getName() ? -1 : 1; });
  return out;
}

/** Vidéos d'un dossier de pièce (jamais analysées : publiées telles quelles, compressées par GitHub). */
function listVideos_(folder) {
  var out = [], it = folder.getFiles();
  while (it.hasNext()) {
    var f = it.next();
    if (VIDEO_RE.test(f.getName()) || /^video\//.test(f.getMimeType())) out.push(f);
  }
  out.sort(function (a, b) { return a.getName() < b.getName() ? -1 : 1; });
  return out;
}

/** Nom du dossier -> { nom, consignes } : avant le tiret, le titre ; après, les indications pour Gemini.
 *  « vase » seul : pas de titre (Gemini en propose un). */
function parseFolder_(name) {
  var s = String(name).normalize('NFC').trim(), m = s.match(/^(.*?)\s+[-–—]\s+(.*)$/);
  var titre = (m ? m[1] : s).trim(), consignes = m ? m[2].trim() : '';
  var q = titre.match(/\s+(?:x|×)\s*(\d{1,2})$/i) || titre.match(/\s+\(?(\d{1,2})\s*(?:ex|exemplaires?)\.?\)?$/i);
  var quantite = q ? Math.max(1, Number(q[1])) : 1;
  if (q) titre = titre.slice(0, q.index).trim();  // « vase bleu x3 » : 3 exemplaires
  titre = titre.replace(/\s*\(?\d+\)?$/, '');  // « bol 2 » : simple numéro
  var nom = titre.split(/\s+/).length > 1 ? titre.charAt(0).toUpperCase() + titre.slice(1) : '';
  return { nom: nom.slice(0, 80), consignes: consignes.slice(0, 400), quantite: quantite };
}

/** Types de pièces reconnus dans le nom du dossier (sans accents ; affichage avec accents ci-dessous). */
var TYPES = ['vase', 'soliflore', 'pichet', 'carafe', 'bol', 'tasse', 'mug', 'gobelet', 'assiette', 'plat', 'plateau',
  'coupe', 'coupelle', 'saladier', 'pot', 'theiere', 'bougeoir', 'beurrier', 'deco', 'decoration', 'medaillon', 'peinture',
  'suspension', 'ex-voto', 'porte-savon', 'porte-couteau', 'porte-carte', 'porte-photo', 'porte-encens', 'cendrier'];
var TYPE_AFFICHE = { deco: 'déco', decoration: 'déco', medaillon: 'médaillon', theiere: 'théière' };

function typeFromFolder_(name) {
  // Le type peut être n'importe où : « Mini vase pop bleu » -> vase, « Petite tasse crayonnée » -> tasse,
  // « Coupelle coquille porte savon » -> porte-savon (un « porte-… » est le plus précis). Sinon : le premier mot.
  var raw = String(name).normalize('NFC').trim().toLowerCase().split(/\s+[-–—]\s+/)[0];
  var words = raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9-]+/).filter(Boolean)
    .map(function (w) { return w.length > 3 ? w.replace(/[sx]$/, '') : w; });
  var found = [];
  words.forEach(function (w, i) {
    if (words[i + 1]) { var c = (w + '-' + words[i + 1]).replace(/[sx]$/, ''); if (TYPES.indexOf(c) >= 0) found.push(c); }
    if (TYPES.indexOf(w) >= 0) found.push(w);
  });
  var t = found.filter(function (x) { return /^porte-/.test(x); })[0] || found[0];
  if (t) return TYPE_AFFICHE[t] || t;
  var first = raw.split(/[\s_(]+/)[0].replace(/[0-9]+$/, '');
  return first.replace(/s$/, '') || 'pièce';
}

/** Déclencheur toutes les 10 minutes : détecte les dépôts et les ventes faites à la main. */
function scanJob() {
  setProp_('LAST_SCAN', String(now_().getTime()));  // pour l'heure estimée affichée au back-office
  try { importHistoriqueEnAttente_(); migrerLibellesHistorique_(); } catch (e) { console.warn('Import historique : ' + e); }
  withLock_(function () {
    var inbox = DriveApp.getFolderById(prop_('INBOX_ID'));
    var pieces = all_('Pieces');
    var byFolder = {};
    pieces.forEach(function (p) { byFolder[p.dossierId] = p; });
    var needAnalysis = false;

    // Dossier supprimé avant publication : la pièce est oubliée (plus de mail ni de ligne au back-office)
    pieces.forEach(function (p) {
      if (['depot', 'analyse', 'proposee'].indexOf(p.statut) < 0) return;
      var f;
      try { f = DriveApp.getFolderById(p.dossierId); } catch (e) { f = null; }
      if (!f || f.isTrashed()) update_('Pieces', p, { statut: 'retiree' });
    });

    var it = inbox.getFolders(), inboxIds = {};
    while (it.hasNext()) {
      var folder = it.next();
      inboxIds[folder.getId()] = true;
      var nImg = listImages_(folder).length, n = nImg + listVideos_(folder).length;  // une vidéo en cours d'envoi retarde l'analyse
      var p = byFolder[folder.getId()];
      if (!p) {
        var pf = parseFolder_(folder.getName());
        insert_('Pieces', { id: newId_(typeFromFolder_(folder.getName())), dossierId: folder.getId(),
          type: typeFromFolder_(folder.getName()), statut: 'depot', nbFichiers: n, vuLe: now_(), creeLe: now_(),
          nom: pf.nom, consignes: pf.consignes, quantite: pf.quantite, vendus: 0 });
        continue;
      }
      if (p.statut === 'depot') {
        if (Number(p.nbFichiers) !== n) {
          update_('Pieces', p, { nbFichiers: n, vuLe: now_() });          // dépôt en cours
        } else if (nImg >= CFG.MIN_PHOTOS && daysSince_(p.vuLe) * 1440 >= CFG.STABLE_MINUTES) {
          update_('Pieces', p, { statut: 'analyse', analyseLe: now_() });  // dépôt terminé
          needAnalysis = true;
        }
      } else if (p.statut === 'proposee' && Number(p.nbFichiers) !== n) {
        // Yara a ajouté ou retiré des photos après le mail : on recommence
        update_('Pieces', p, { statut: 'depot', nbFichiers: n, vuLe: now_() });
      } else if (p.statut === 'analyse' && daysSince_(p.analyseLe) * 1440 > CFG.ANALYSE_RETRY_MINUTES) {
        update_('Pieces', p, { analyseLe: now_() });
        needAnalysis = true;                                               // GitHub n'a pas répondu
      }
    }

    // Vente faite en déplaçant le dossier dans « Vendues » à la main ;
    // pièce vendue retirée du site : dossier mis à la corbeille ou sorti de « Vendues »
    var soldId = prop_('SOLD_ID'), onlineId = prop_('ONLINE_ID');
    pieces.forEach(function (p) {
      if (p.statut === 'vendue') {
        var f;
        try { f = DriveApp.getFolderById(p.dossierId); } catch (e) { f = null; }
        if (!f || f.isTrashed()) { markSold_(p, 'retiree'); return; }
        var inSold = false, inOnline = false, it = f.getParents();
        while (it.hasNext()) { var id = it.next().getId(); inSold = inSold || id === soldId; inOnline = inOnline || id === onlineId; }
        if (!inSold && !inOnline) markSold_(p, 'retiree');  // « En ligne » : déplacement vers « Vendues » pas encore fait
        return;
      }
      if (p.statut !== 'publiee' && p.statut !== 'reservee') return;
      var folder;
      try { folder = DriveApp.getFolderById(p.dossierId); } catch (e) { folder = null; }
      if (!folder || folder.isTrashed()) { markSold_(p, 'retiree'); return; }
      var parents = folder.getParents();
      while (parents.hasNext()) if (parents.next().getId() === soldId) { markSold_(p, 'vendue'); return; }
    });

    // Pièce envoyée pour analyse depuis le back-office (son dossier n'est pas dans le dépôt) : on relance si GitHub n'a pas répondu
    pieces.forEach(function (p) {
      if (p.statut !== 'analyse' || inboxIds[p.dossierId]) return;
      if (daysSince_(p.analyseLe) * 1440 > CFG.ANALYSE_RETRY_MINUTES) { update_('Pieces', p, { analyseLe: now_() }); needAnalysis = true; }
    });

    if (needAnalysis) dispatch_('analyse');
  });
}

/** Pour GitHub : pièces à analyser, avec la liste de leurs photos. */
function pendingForAnalysis_() {
  return all_('Pieces').filter(function (p) { return p.statut === 'analyse'; }).map(function (p) {
    var files = listImages_(DriveApp.getFolderById(p.dossierId)).map(function (f) {
      return { id: f.getId(), name: f.getName(), mime: f.getMimeType() };
    });
    return { id: p.id, type: p.type, nom: p.nom || '', consignes: p.consignes || '', files: files };
  });
}

/** Pour GitHub : contenu d'une photo d'une pièce suivie (et seulement celles-là). */
function checkPerimeter_(fileId) {
  var f = DriveApp.getFileById(fileId);
  var parents = f.getParents(), ok = false;
  var known = {};
  all_('Pieces').forEach(function (p) { known[p.dossierId] = true; });
  while (parents.hasNext()) if (known[parents.next().getId()]) ok = true;
  if (!ok) throw new Error('Fichier hors du périmètre Respire.');
  return f;
}
function fileData_(fileId) {
  var f = checkPerimeter_(fileId);
  return { name: f.getName(), mime: f.getMimeType(), data: Utilities.base64Encode(f.getBlob().getBytes()) };
}

/** Résultat d'analyse renvoyé par GitHub : on enregistre et on écrit à Yara. */
function receiveAnalysis_(id, r) {
  var p = withLock_(function () {
    var p = get_('Pieces', id);
    if (!p || p.statut !== 'analyse') return null;
    // type inconnu (pièce ajoutée sans type, « Envoyer pour analyse ») : on prend celui que voit l'analyse, et le prix de la grille
    var devine = /^(pi[eè]ce)?$/.test(String(p.type || '')) && r.type_suggere ? typeFromFolder_(String(r.type_suggere)) : '';
    var q = update_('Pieces', p, {
      type: devine || p.type,
      statut: 'proposee', hauteur_mm: r.hauteur_mm || '', diametre_mm: r.diametre_mm || '',
      longueur_mm: r.longueur_mm || '', largeur_mm: r.largeur_mm || '',
      prix: r.prix_suggere || '', description: r.description || '', nom: p.nom || r.titre || '',
      photos: r.photos || [], photosMesure: r.photos_mesure || [],
      videos: folderVideos_(p.dossierId),
      analyse: { alertes: r.alertes || [], type_suggere: r.type_suggere, prix_explication: r.prix_explication }
    });
    if (devine) { rafraichirAnalyse_(q); q = get_('Pieces', id); }
    return q;
  });
  if (p) sendProposalMail_(p);
  return !!p;
}

/** Photos proposées dans « Corriger » : celles encore dans le dossier Drive de la pièce.
 *  garde : publiée ; nouvelle : déposée dans le dossier après coup (proposée cochée).
 *  Une photo supprimée du Drive disparaît de la liste (et donc du site à l'enregistrement). */
function photosPiece_(p) {
  var kept = json_(p.photos, []), mesure = json_(p.photosMesure, []), known = kept.concat(mesure), dans;
  try { dans = listImages_(DriveApp.getFolderById(p.dossierId)).map(function (f) { return f.getId(); }); } catch (e) { dans = null; }
  if (!dans) return known.map(function (f) { return { id: f, garde: kept.indexOf(f) >= 0, nouvelle: false }; });
  return known.filter(function (f) { return dans.indexOf(f) >= 0; }).map(function (f) { return { id: f, garde: kept.indexOf(f) >= 0, nouvelle: false }; })
    .concat(dans.filter(function (f) { return known.indexOf(f) < 0; }).map(function (f) { return { id: f, garde: true, nouvelle: true }; }));
}

function folderVideos_(folderId) {
  try { return listVideos_(DriveApp.getFolderById(folderId)).map(function (f) { return f.getId(); }); } catch (e) { return []; }
}

/** Pour GitHub : un morceau d'une vidéo (Apps Script ne lit pas d'un bloc un fichier de plus de 50 Mo). */
var CHUNK = 8 * 1024 * 1024;
function fileChunk_(fileId, start) {
  var f = checkPerimeter_(fileId);
  var size = f.getSize(), a = Math.max(0, Number(start) || 0);
  if (a >= size) return { size: size, data: '' };
  var b = Math.min(size, a + CHUNK) - 1;
  var r = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(fileId) + '?alt=media',
    { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), Range: 'bytes=' + a + '-' + b }, muteHttpExceptions: true });
  if (r.getResponseCode() >= 300) throw new Error('Lecture de la vidéo impossible (' + r.getResponseCode() + ').');
  return { name: f.getName(), mime: f.getMimeType(), size: size, data: Utilities.base64Encode(r.getContent()) };
}

function missingForPublish_(p) {
  var miss = [];
  if (!json_(p.photos, []).length) miss.push('au moins une photo');
  if (!(Number(p.prix) > 0)) miss.push('un prix');
  return miss;
}

/** Bouton « Publier ». */
function publish_(id) {
  return withLock_(function () {
    var p = get_('Pieces', id);
    if (!p) throw new Error('Pièce inconnue.');
    if (p.statut === 'publiee' || p.statut === 'reservee') return 'Cette pièce est déjà en ligne.';
    if (p.statut !== 'proposee') throw new Error('Cette pièce ne peut pas être publiée (statut : ' + p.statut + ').');
    var miss = missingForPublish_(p);
    if (miss.length) throw new Error('Il manque ' + miss.join(' et ') + ' : utilisez « Corriger ».');
    update_('Pieces', p, { statut: 'publiee', publieLe: now_() });
    try { DriveApp.getFolderById(p.dossierId).moveTo(DriveApp.getFolderById(prop_('ONLINE_ID'))); } catch (e) { console.warn(e); }
    dispatch_('sync');
    return 'C\'est parti : la pièce sera en ligne d\'ici quelques minutes.';
  });
}

/** Formulaire « Corriger ». data : champs modifiés ; publish : publier dans la foulée. */
function saveCorrection(id, sig, data, publish) {
  checkSig_('correct', id, sig);
  return saveCorrection_(id, data, publish);
}

/** Enregistre une correction (formulaire « Corriger » des mails ou panneau du back-office). */
function saveCorrection_(id, data, publish) {
  var msg = withLock_(function () {
    var p = get_('Pieces', id);
    if (!p) throw new Error('Pièce inconnue.');
    if (p.statut === 'retiree') throw new Error('Pièce retirée du site.');
    var num = function (v) { v = String(v || '').replace(',', '.'); return v === '' ? '' : Math.round(Number(v) * 10); };
    var all = photosPiece_(p).map(function (x) { return x.id; });
    var keep = (data.photos || []).filter(function (f) { return all.indexOf(f) >= 0; });
    // photos envoyées depuis le back-office : rangées dans le dossier Drive de la pièce
    var ajouts = (data.ajouts || []).filter(function (x) { return x && x.data; }).slice(0, 12);
    if (ajouts.length) {
      var dossier = DriveApp.getFolderById(p.dossierId), stamp = Utilities.formatDate(now_(), 'Europe/Paris', 'yyyyMMdd-HHmm');
      ajouts.forEach(function (x, i) {
        var id = dossier.createFile(Utilities.newBlob(Utilities.base64Decode(x.data), x.mime || 'image/jpeg', 'ajout-' + stamp + '-' + (i + 1) + '.jpg')).getId();
        all.push(id); keep.push(id);
      });
    }
    var enLigne = ['publiee', 'reservee', 'vendue'].indexOf(p.statut) >= 0;
    if ((publish || enLigne) && !keep.length) throw new Error(enLigne ? 'Garde au moins une photo : sans photo, la pièce apparaîtrait vide sur le site.' : 'Cochez au moins une photo à publier.');
    update_('Pieces', p, {
      type: slug_(data.type || p.type),
      nom: String(data.nom || '').trim().slice(0, 80),
      quantite: Math.min(99, Math.max(1, Number(data.quantite) || qty_(p))),
      hauteur_mm: num(data.hauteur_cm), diametre_mm: num(data.diametre_cm),
      longueur_mm: num(data.longueur_cm), largeur_mm: num(data.largeur_cm),
      prix: Number(String(data.prix).replace(',', '.')) || '',
      description: String(data.description || '').slice(0, 600),
      photos: keep, photosMesure: all.filter(function (f) { return keep.indexOf(f) < 0; })
    });
    rafraichirAnalyse_(p);  // type ou dimensions changés : alertes périmées retirées, prix calculé s'il manquait
    if (data.videos) {  // panneau du back-office : vidéos cochées parmi celles du dossier
      var vAll = folderVideos_(p.dossierId);
      update_('Pieces', p, { videos: data.videos.filter(function (v) { return vAll.indexOf(v) >= 0; }) });
    }
    if (['publiee', 'reservee', 'vendue'].indexOf(p.statut) >= 0) { refreshStatut_(p); dispatch_('sync'); dispatch_('relecture'); return 'Modifications enregistrées ; le site se met à jour.'; }
    return 'Modifications enregistrées.';
  });
  return publish && get_('Pieces', id).statut === 'proposee' ? publish_(id) : msg;
}

/** Exemplaires d'une pièce : total, vendus, réservés (réservations ouvertes) et disponibles. */
function qty_(p) { return Math.max(1, Number(p.quantite) || 1); }
/** Nombre d'exemplaires d'une réservation (1 pour les anciennes). */
function nbResa_(r) { return Math.max(1, Math.floor(Number(r.nb)) || 1); }
function stock_(p, resas) {
  resas = resas || all_('Reservations');
  var total = qty_(p), vendus = Math.min(total, Number(p.vendus) || 0);
  var reserves = resas.filter(function (r) { return r.pieceId === p.id && r.statut === 'ouverte'; }).reduce(function (n, r) { return n + nbResa_(r); }, 0);
  return { total: total, vendus: vendus, reserves: reserves, dispo: Math.max(0, total - vendus - reserves) };
}
/** Recalcule le statut d'une pièce en ligne d'après ses exemplaires. */
function refreshStatut_(p, resas) {
  if (['publiee', 'reservee', 'vendue'].indexOf(p.statut) < 0) return p.statut;
  var s = stock_(p, resas);
  var st = s.vendus >= s.total ? 'vendue' : (s.dispo > 0 ? 'publiee' : 'reservee');
  if (st !== p.statut) update_('Pieces', p, { statut: st });
  return st;
}

function markSold_(p, statut) {
  update_('Pieces', p, statut === 'vendue' ? { statut: statut, vendus: qty_(p) } : { statut: statut });
  all_('Reservations').forEach(function (r) {
    if (r.pieceId === p.id && r.statut === 'ouverte') update_('Reservations', r, { statut: 'vendue', closLe: now_() });
  });
  all_('Alertes').forEach(function (a) { if (a.pieceId === p.id) erase_('Alertes', a); });
  dispatch_('sync');
}

/** Pour GitHub : catalogue public (sans aucune donnée d'acheteur ni photo de mesure). */
function catalogue_() {
  var resas = all_('Reservations');
  return all_('Pieces').filter(function (p) {
    return ['publiee', 'reservee', 'vendue'].indexOf(p.statut) >= 0;
  }).map(function (p) {
    var s = stock_(p, resas);
    return { id: p.id, type: p.type, nom: p.nom || '', statut: p.statut, quantite: s.total, dispo: p.statut === 'vendue' ? 0 : s.dispo, hauteur_mm: p.hauteur_mm || null,
      diametre_mm: p.diametre_mm || null, longueur_mm: p.longueur_mm || null, largeur_mm: p.largeur_mm || null,
      prix: Number(p.prix) || null, description: p.description, photos: json_(p.photos, []), videos: json_(p.videos, []),
      publieLe: p.publieLe ? date_(p.publieLe).toISOString() : null };
  });
}

/** Pour le site : statut en direct de chaque pièce (« Réservée » s'affiche sans attendre GitHub). */
/** Pour le site : identifiants des réservations encore en cours (« Réservée pour vous »).
 *  Ces identifiants seuls ne permettent aucune action (les boutons exigent une signature). */
function openResaIds_() {
  return all_('Reservations').filter(function (r) { return r.statut === 'ouverte'; }).map(function (r) { return r.id; });
}

/** Pour le site : exemplaires encore disponibles, en direct. */
function dispoMap_() {
  var out = {}, resas = all_('Reservations');
  all_('Pieces').forEach(function (p) {
    if (['publiee', 'reservee'].indexOf(p.statut) >= 0) out[p.id] = stock_(p, resas).dispo;
  });
  return out;
}

function statusMap_() {
  var out = {};
  all_('Pieces').forEach(function (p) {
    if (['publiee', 'reservee', 'vendue', 'retiree'].indexOf(p.statut) >= 0) out[p.id] = p.statut;
  });
  return out;
}

function dispatch_(type) {
  var repo = githubRepo_(), token = prop_('GITHUB_TOKEN');
  if (!repo || !token) { console.warn('GitHub non configuré : ' + type + ' non envoyé.'); return; }
  var res = UrlFetchApp.fetch('https://api.github.com/repos/' + repo + '/dispatches', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' },
    payload: JSON.stringify({ event_type: type })
  });
  if (res.getResponseCode() >= 300) console.error('GitHub ' + type + ' : ' + res.getResponseCode() + ' ' + res.getContentText());
}

/** À lancer une fois depuis l'éditeur : recalcule le type des pièces d'après le nom de leur dossier
 *  (avant le 6 déc. 2026, seul le premier mot comptait : « Mini vase… » donnait « mini »).
 *  Pièce « à valider » jamais retouchée : réanalysée (bon prix, nouveau mail). Retouchée : seul le type change. */
function corrigerTypes() {
  var log = [], relance = false;
  withLock_(function () {
    all_('Pieces').forEach(function (p) {
      if (['depot', 'analyse', 'proposee', 'publiee', 'reservee', 'vendue'].indexOf(p.statut) < 0) return;
      var nom; try { nom = DriveApp.getFolderById(p.dossierId).getName(); } catch (e) { return; }
      if (/\(saisie manuelle\)$/.test(nom)) return;
      var t = typeFromFolder_(nom);
      if (t === p.type) return;
      var avant = p.type, patch = { type: t };
      var retouchee = p.majLe && p.analyseLe && date_(p.majLe) - date_(p.analyseLe) > 5 * 60000;
      if (p.statut === 'proposee' && !retouchee) { patch.statut = 'analyse'; patch.analyseLe = now_(); relance = true; }
      update_('Pieces', p, patch);
      if (p.statut === 'proposee') rafraichirAnalyse_(p);
      log.push(nom + ' : ' + avant + ' -> ' + t + (patch.statut ? ' (réanalyse)' : ''));
    });
  });
  if (relance) dispatch_('analyse');
  dispatch_('sync');
  console.log(log.join('\n') || 'Rien à corriger.');
  return log.length + ' pièce(s) corrigée(s).';
}


/** Bouton « À jour » du back-office : même passage que le déclencheur, tout de suite. */
function adminScanNow(t) {
  checkAdmin_(t);
  scanJob();
  return 'C\'est à jour.';
}
