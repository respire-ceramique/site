/**
 * Back-office de Yara : la même gestion que les boutons des mails, sur une seule page.
 * Accès : lien signé (HMAC) et daté, envoyé uniquement à l'adresse de Yara (ADMIN_EMAIL).
 * Révocation de tous les liens : exécuter adminRevoke() depuis l'éditeur.
 */
var ADMIN_DAYS = 180;

function adminToken_() {
  var exp = String(Date.now() + ADMIN_DAYS * 86400000);
  return exp + '.' + sign_('admin', (prop_('ADMIN_GEN') || '0') + ':' + exp);
}
function checkAdmin_(t) {
  var parts = String(t || '').split('.');
  if (parts.length !== 2) throw new Error('Lien du back-office invalide.');
  checkSig_('admin', (prop_('ADMIN_GEN') || '0') + ':' + parts[0], parts[1]);
  if (Number(parts[0]) < Date.now()) throw new Error('Ce lien du back-office a expiré : ouvre celui du dernier mail Respire.');
}
/** Lien du back-office : page du site, jeton dans l'ancre (jamais envoyé à un serveur ni à un autre site). */
function adminUrl_() { return CFG.SITE_URL + '/gestion/#t=' + adminToken_(); }

/** Pied des mails envoyés à Yara : lien vers le back-office. */
function adminFooter_() {
  return '<p style="margin-top:18px"><a href="' + esc_(adminUrl_()) + '" style="color:#2442ce">Ouvrir le back-office Respire</a></p>';
}

/** À lancer depuis l'éditeur : envoie à Yara un lien vers son back-office. */
function sendAdminLink() {
  send_(adminEmail_(), 'Respire · ton back-office', mShell_({
    preheader: 'Réservations, pièces à valider, dépôts : tout sur une seule page.',
    label: 'Ton back-office', fond: 'bleu', titre: 'Ton back-office Respire',
    intro: 'Toutes les réservations, les pièces à valider et le stock sur une seule page, avec le mode d\'emploi intégré.',
    corps: '<div style="text-align:center;padding:18px 0 0">' + mBtn_('Ouvrir le back-office', adminUrl_()) + '</div>' +
      '<p style="text-align:center;color:' + M_.gris + ';font-size:13px;margin:14px 0 0">Ce lien est personnel : ne le transfère pas. Un lien à jour figure aussi en bas de chaque mail Respire.</p>'
  }));
  return 'Lien envoyé à ' + adminEmail_();
}

/** À lancer depuis l'éditeur en cas de doute : tous les liens du back-office cessent de fonctionner. */
function adminRevoke() {
  setProp_('ADMIN_GEN', String(Number(prop_('ADMIN_GEN') || 0) + 1));
  return 'Anciens liens du back-office révoqués.';
}

/** Contrôle d'une pièce en vente : ce qui manque ou cloche sur sa fiche (affiché dans « À faire »). */
function defauts_(p) {
  if (p.statut !== 'publiee' && p.statut !== 'reservee') return [];
  var d = [];
  if (!json_(p.photos, []).length) d.push('Pas de photo : elle apparaît vide sur le site');
  if (!(Number(p.prix) > 0)) d.push('Pas de prix');
  if (!String(p.nom || '').trim()) d.push('Pas de titre');
  if (!String(p.type || '').trim()) d.push('Pas de type : elle n\'apparaît dans aucun filtre');
  if (!String(p.description || '').trim()) d.push('Pas de texte');
  if (!p.hauteur_mm && !p.diametre_mm && !p.longueur_mm && !p.largeur_mm) d.push('Pas de dimensions');
  return d;
}

/** Données de la page (appelée par google.script.run). */
function adminData(t) {
  checkAdmin_(t);
  var pieces = all_('Pieces'), resas = all_('Reservations'), byId = {};
  pieces.forEach(function (p) { byId[p.id] = p; });
  var thumbs = {};
  // Les pièces déjà sur le site ont leur vignette publique (le back-office la prend sur le site) :
  // seules les pièces pas encore publiées demandent une miniature à Drive, l'étape lente de l'ouverture.
  var SUR_SITE = { publiee: 1, reservee: 1, vendue: 1 };
  var thumb = function (p) {
    if (SUR_SITE[p.statut]) return '';
    if (!(p.id in thumbs)) { var ph = json_(p.photos, []); thumbs[p.id] = ph.length ? dataUri_(ph[0]) : ''; }
    return thumbs[p.id];
  };
  var days = function (d) { return d ? Math.floor(daysSince_(d)) : null; };
  var info = function (p) {
    var s = stock_(p, resas);
    return { id: p.id, titre: title_(p), type: p.type, statut: p.statut, prix: Number(p.prix) || null, dims: dimsText_(p),
      description: p.description || '', total: s.total, vendus: s.vendus, reserves: s.reserves, dispo: s.dispo,
      corriger: actionUrl_('correct', p.id), photo: thumb(p),
      publieLe: p.publieLe ? date_(p.publieLe).getTime() : null, defauts: defauts_(p), fautes: fautes_(p), choix: Number(p.prix) > 0 ? [] : choixPrix_(p.type) };
  };
  var reservations = resas.filter(function (r) { return r.statut === 'ouverte' && byId[r.pieceId]; })
    .sort(function (a, b) { return date_(a.creeLe) - date_(b.creeLe); })
    .map(function (r) {
      var p = byId[r.pieceId];
      return { id: r.id, prenom: r.prenom, contact: r.contact, message: r.message, jours: days(r.creeLe), nb: nbResa_(r),
        relances: Number(r.nbRelances || 0), repondre: replyUrl_(p, r), email: isEmail_(r.contact), piece: info(p) };
    });
  var aValider = pieces.filter(function (p) { return p.statut === 'proposee'; }).map(function (p) {
    var a = json_(p.analyse, {});
    return Object.assign(info(p), { alertes: a.alertes || [] });
  });
  var enLigne = pieces.filter(function (p) { return ['publiee', 'reservee', 'vendue'].indexOf(p.statut) >= 0; })
    .sort(function (a, b) { return String(b.publieLe).localeCompare(String(a.publieLe)); }).map(info);
  // Dépôts : heure estimée de l'analyse puis du mail (délais mesurés sur les vrais passages GitHub)
  var MIN = 60000, NOW = now_().getTime(), lastScan = Number(prop_('LAST_SCAN')) || NOW;
  var nextScanAfter = function (t) { var k = Math.max(1, Math.ceil((t - lastScan) / (10 * MIN))); return lastScan + k * 10 * MIN; };
  var inAnalyse = pieces.filter(function (p) { return p.statut === 'analyse'; });
  var batchEnd = function (start, n) { return start + MIN + n * 35000 + 2 * MIN; };  // GitHub : ~1 min de mise en route, ~35 s par pièce, ~2 min de marge
  var enCours = pieces.filter(function (p) { return p.statut === 'depot' || p.statut === 'analyse'; }).map(function (p) {
    var nom = '', photo = '', nImg = 0, nVid = 0;
    try {
      var f = DriveApp.getFolderById(p.dossierId), imgs = listImages_(f);
      nom = f.getName(); nImg = imgs.length; nVid = listVideos_(f).length;
      if (imgs.length) photo = dataUri_(imgs[0].getId());
    } catch (e) { /* dossier supprimé */ }
    var o = { id: p.id, dossier: nom, statut: p.statut, photo: photo, nImg: nImg, nVid: nVid, maintenant: NOW };
    if (p.statut === 'depot') {
      // des fichiers sont arrivés depuis le dernier passage : le prochain passage le verra, puis 10 minutes de calme
      o.bouge = nImg + nVid !== Number(p.nbFichiers);
      var stable = o.bouge ? nextScanAfter(NOW) + CFG.STABLE_MINUTES * MIN : date_(p.vuLe).getTime() + CFG.STABLE_MINUTES * MIN;
      o.analyse = nImg >= CFG.MIN_PHOTOS ? nextScanAfter(stable) : null;
      o.mail = o.analyse ? batchEnd(o.analyse, inAnalyse.length + 1) : null;
    } else {
      var start = Math.min.apply(null, inAnalyse.map(function (x) { return date_(x.analyseLe).getTime(); }));
      o.depuisMin = Math.floor((NOW - date_(p.analyseLe).getTime()) / MIN);
      o.mail = batchEnd(start, inAnalyse.length);
      o.lot = inAnalyse.length;
    }
    return o;
  });
  // Accueil : chiffres de la boutique et dernières nouvelles (7 derniers jours)
  var debutMois = new Date(NOW); debutMois.setDate(1); debutMois.setHours(0, 0, 0, 0);
  var stats = { enVente: enLigne.filter(function (p) { return p.statut === 'publiee'; }).length,
    reservees: reservations.length,
    vendusMois: resas.filter(function (r) { return r.statut === 'vendue' && r.closLe && date_(r.closLe) >= debutMois; }).length +
      pieces.filter(function (p) { return p.statut === 'vendue' && p.majLe && date_(p.majLe) >= debutMois && !resas.some(function (r) { return r.pieceId === p.id && r.statut === 'vendue'; }); }).length };
  var semaine = NOW - 7 * 86400000, activite = [];
  resas.forEach(function (r) {
    var p = byId[r.pieceId]; if (!p) return;
    if (r.creeLe && date_(r.creeLe) >= semaine) activite.push({ t: date_(r.creeLe).getTime(), qui: r.prenom, quoi: 'a eu un coup de cœur pour ' + titrePhrase_(p) + (nbResa_(r) > 1 ? ' (' + nbResa_(r) + ' exemplaires)' : '') });
    if (r.statut === 'vendue' && r.closLe && date_(r.closLe) >= semaine) activite.push({ t: date_(r.closLe).getTime(), qui: title_(p), quoi: 'vendue à ' + r.prenom });
  });
  pieces.forEach(function (p) {
    if (p.publieLe && date_(p.publieLe) >= semaine && ['publiee', 'reservee', 'vendue'].indexOf(p.statut) >= 0) activite.push({ t: date_(p.publieLe).getTime(), qui: title_(p), quoi: 'mise en ligne' });
  });
  all_('Alertes').forEach(function (a) {
    var p = byId[a.pieceId]; if (p && a.creeLe && date_(a.creeLe) >= semaine) activite.push({ t: date_(a.creeLe).getTime(), qui: 'Quelqu\'un', quoi: 'attend que ' + titrePhrase_(p) + ' se libère' });
  });
  activite.sort(function (a, b) { return b.t - a.t; });
  var drive = prop_('DRIVE_URL') || '';  // adresse du dossier Respire, cherchée une seule fois
  if (!drive) { try { drive = DriveApp.getFolderById(prop_('INBOX_ID')).getParents().next().getUrl(); PropertiesService.getScriptProperties().setProperty('DRIVE_URL', drive); } catch (e) { /* hors Drive */ } }
  if (!drive && prop_('INBOX_ID')) drive = 'https://drive.google.com/drive/folders/' + prop_('INBOX_ID');  // dossier parent inaccessible : on ouvre « À publier »
  return { reservations: reservations, aValider: aValider, enLigne: enLigne, enCours: enCours, site: CFG.SITE_URL,
    stats: stats, activite: activite.slice(0, 6), maintenant: NOW, lastScan: Number(prop_('LAST_SCAN')) || null,
    liens: { drive: drive, mail: 'ms-outlook://', instagram: 'https://www.instagram.com/respire.ceramique/' },
    notes: all_('Notes').map(noteOut_),
    // jeton de plus d'un mois : on en donne un neuf (l'icône d'écran d'accueil reste valable tant qu'elle sert)
    jeton: Number(String(t).split('.')[0]) - Date.now() < (ADMIN_DAYS - 30) * 86400000 ? adminToken_() : null };
}

/* ---------- Todo et Post-it (onglets du back-office) ---------- */
var NOTE_STATUTS_ = ['À faire', 'En cours', 'Terminé'], NOTE_PRIOS_ = ['Haute', 'Moyenne', 'Basse'], NOTE_COULEURS_ = ['', 'y', 'c', 't', 'g', 'b'];
function noteOut_(n) {
  return { id: n.id, genre: n.genre, titre: String(n.titre || ''), texte: String(n.texte || ''), items: json_(n.items, null),
    couleur: String(n.couleur || ''), epingle: n.epingle === true || n.epingle === 'TRUE' || n.epingle === 'true',
    statut: n.statut || 'À faire', priorite: n.priorite || null, echeance: n.echeance ? String(n.echeance).slice(0, 10) : null,
    creeLe: date_(n.creeLe) ? date_(n.creeLe).getTime() : null, majLe: date_(n.majLe) ? date_(n.majLe).getTime() : null,
    faitLe: date_(n.faitLe) ? date_(n.faitLe).getTime() : null };
}
/** Crée ou met à jour une tâche ou un post-it (champs contrôlés, textes bornés). */
function noteSave(t, d) {
  checkAdmin_(t);
  if (!d || !/^[a-z0-9]{6,40}$/i.test(String(d.id || ''))) throw new Error('Note invalide.');
  if (d.genre !== 'todo' && d.genre !== 'postit') throw new Error('Note invalide.');
  var cut = function (v, n) { return String(v == null ? '' : v).slice(0, n); };
  var items = Array.isArray(d.items) ? d.items.slice(0, 100).map(function (i) { return { t: cut(i && i.t, 300), done: !!(i && i.done) }; }) : null;
  var statut = NOTE_STATUTS_.indexOf(d.statut) >= 0 ? d.statut : 'À faire';
  var rec = { genre: d.genre, titre: cut(d.titre, 300), texte: cut(d.texte, 5000), items: items ? JSON.stringify(items) : '',
    couleur: NOTE_COULEURS_.indexOf(d.couleur) >= 0 ? d.couleur : '', epingle: !!d.epingle, statut: statut,
    priorite: NOTE_PRIOS_.indexOf(d.priorite) >= 0 ? d.priorite : '', echeance: /^\d{4}-\d{2}-\d{2}$/.test(d.echeance || '') ? d.echeance : '',
    majLe: now_() };
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var o = get_('Notes', d.id);
    if (o) {
      if (statut === 'Terminé' && o.statut !== 'Terminé') rec.faitLe = now_();
      if (statut !== 'Terminé') rec.faitLe = '';
      update_('Notes', o, rec);
    } else {
      rec.id = d.id; rec.creeLe = d.creeLe ? new Date(Number(d.creeLe)) : now_(); rec.faitLe = statut === 'Terminé' ? now_() : '';
      o = insert_('Notes', rec);
    }
    return noteOut_(o);
  } finally { lock.releaseLock(); }
}
function noteDelete(t, id) {
  checkAdmin_(t);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { var o = get_('Notes', String(id || '')); if (o) erase_('Notes', o); return true; } finally { lock.releaseLock(); }
}

/** Actions du back-office : les mêmes fonctions que les boutons des mails. */
function adminAction(t, op, id, opts) {
  checkAdmin_(t);
  switch (op) {
    case 'publish': return publish_(id);
    case 'sold': return sold_(id);
    case 'cancel': return cancel_(id, opts && opts.notify);
    case 'offline': return soldOffline_(id);
    case 'retire': return retire_(id);
    case 'analyse': return analyseNow_(id);
    case 'reanalyse': return reanalyse_(id);
    case 'price': return publishAtPrice_(id);
    case 'relecture-ok': return relectureAction_(id, true);
    case 'relecture-non': return relectureAction_(id, false);
  }
  throw new Error('Action inconnue.');
}

/** Fiche complète d'une pièce pour le panneau « Corriger » du back-office. */
function adminPiece(t, id) {
  checkAdmin_(t);
  return pieceData_(id);
}
function pieceData_(id) {
  var p = get_('Pieces', id);
  if (!p) throw new Error('Pièce inconnue.');
  var cm = function (mm) { return mm ? String(Number(mm) / 10).replace('.', ',') : ''; };
  return { id: p.id, statut: p.statut, nom: p.nom || '', type: p.type, prix: p.prix || '', quantite: qty_(p), choix: choixPrix_(p.type),
    hauteur_cm: cm(p.hauteur_mm), diametre_cm: cm(p.diametre_mm), longueur_cm: cm(p.longueur_mm), largeur_cm: cm(p.largeur_mm),
    description: p.description || '',
    photos: photosPiece_(p).map(function (x) { x.src = dataUri_(x.id); return x; }),
    videos: folderVideos_(p.dossierId).map(function (f) { return { id: f, garde: json_(p.videos, []).indexOf(f) >= 0, src: dataUri_(f) }; }) };
}

/** Enregistre le panneau « Corriger » (publish : publier dans la foulée si la pièce attend). */
function adminSave(t, id, data, publish) {
  checkAdmin_(t);
  return saveCorrection_(id, data || {}, !!publish);
}

/** Saisie manuelle d'une pièce depuis le back-office (photos envoyées depuis le navigateur). */
function adminCreate(t, d) {
  checkAdmin_(t);
  d = d || {};
  var analyse = !!d.analyse;  // « Envoyer pour analyse » : la fiche se remplit comme pour un dépôt Drive
  var type = slug_(d.type || '') || (analyse ? 'pièce' : '');
  if (!type) throw new Error('Indique le type de pièce (vase, bol…), ou clique « Envoyer pour analyse » pour qu\'il soit deviné.');
  var photos = (d.photos || []).filter(function (x) { return x && x.data; });
  if (!photos.length) throw new Error('Ajoute au moins une photo.');
  if (analyse) d.publish = false;
  var prix = Number(String(d.prix || '').replace(',', '.')) || '';
  if (d.publish && !(prix > 0)) throw new Error('Indique un prix pour publier.');
  var num = function (v) { v = String(v || '').replace(',', '.'); return v === '' ? '' : Math.round(Number(v) * 10); };
  var nom = String(d.nom || '').trim().slice(0, 80);
  var folder = DriveApp.getFolderById(prop_('ONLINE_ID')).createFolder((nom || type) + ' (saisie manuelle)');
  var tmp = tmpFolder_().getId();
  var videos = (d.videos || []).slice(0, VIDEO_MAX).filter(function (v) {  // seulement des vidéos copiées depuis Google Photos
    try { var it = DriveApp.getFileById(v).getParents(); while (it.hasNext()) if (it.next().getId() === tmp) return true; } catch (e) { /* inconnue */ }
    return false;
  });
  videos.forEach(function (v) { DriveApp.getFileById(v).moveTo(folder); });
  var ids = photos.slice(0, 12).map(function (x, i) {
    var blob = Utilities.newBlob(Utilities.base64Decode(x.data), x.mime || 'image/jpeg', ('0' + (i + 1)).slice(-2) + '.jpg');
    return folder.createFile(blob).getId();
  });
  var p = withLock_(function () {
    return insert_('Pieces', { id: newId_(type), dossierId: folder.getId(), type: type, nom: nom,
      statut: analyse ? 'analyse' : d.publish ? 'publiee' : 'proposee', analyseLe: analyse ? now_() : '', nbFichiers: ids.length, vuLe: now_(), creeLe: now_(),
      consignes: analyse ? String(d.description || '').slice(0, 600) : '',
      quantite: Math.min(99, Math.max(1, Number(d.quantite) || 1)), vendus: 0, prix: prix,
      hauteur_mm: num(d.hauteur_cm), diametre_mm: num(d.diametre_cm), longueur_mm: num(d.longueur_cm), largeur_mm: num(d.largeur_cm),
      description: analyse ? '' : String(d.description || '').slice(0, 600), photos: ids, photosMesure: [], videos: videos,
      analyse: analyse ? '' : { alertes: [], manuel: true }, publieLe: d.publish ? now_() : '' });
  });
  if (analyse) { dispatch_('analyse'); return 'Envoyée pour analyse : la fiche remplie (titre, texte, dimensions, prix) arrive dans « À valider » d\'ici 2 à 5 minutes, avec le mail habituel.'; }
  if (d.publish) { dispatch_('sync'); return 'Pièce ajoutée et publiée : elle sera en ligne d\'ici quelques minutes.'; }
  return 'Pièce ajoutée dans « À valider ».';
}

/** « Analyser maintenant » : Yara a fini son dépôt, inutile d'attendre que le dossier reste 10 minutes sans bouger. */
function analyseNow_(pieceId) {
  return withLock_(function () {
    var p = get_('Pieces', pieceId);
    if (!p || p.statut !== 'depot') throw new Error('Ce dépôt est déjà en cours d\'analyse.');
    var f = DriveApp.getFolderById(p.dossierId);
    var nImg = listImages_(f).length;
    if (nImg < CFG.MIN_PHOTOS) throw new Error('Aucune photo dans ce dossier pour l\'instant.');
    update_('Pieces', p, { statut: 'analyse', analyseLe: now_(), nbFichiers: nImg + listVideos_(f).length, vuLe: now_() });
    dispatch_('analyse');
    return 'C\'est parti : le mail « à valider » arrivera d\'ici 2 à 5 minutes.';
  });
}

/** « Réanalyser » une pièce à valider (photos ajoutées, mesure à refaire) : nouveau mail « à valider » d'ici quelques minutes. */
function reanalyse_(pieceId) {
  return withLock_(function () {
    var p = get_('Pieces', pieceId);
    if (!p || p.statut !== 'proposee') throw new Error('Seule une pièce « à valider » peut être réanalysée.');
    var f = DriveApp.getFolderById(p.dossierId);
    update_('Pieces', p, { statut: 'analyse', analyseLe: now_(), nbFichiers: listImages_(f).length + listVideos_(f).length });
    dispatch_('analyse');
    return 'Réanalyse lancée : un nouveau mail « à valider » arrivera d\'ici 2 à 5 minutes.';
  });
}

/** À lancer depuis l'éditeur : réanalyse les pièces « à valider » restées sans aucune dimension. */
function reanalyserSansMesure() {
  var ids = all_('Pieces').filter(function (p) {
    return p.statut === 'proposee' && !p.hauteur_mm && !p.diametre_mm && !p.longueur_mm && !p.largeur_mm;
  }).map(function (p) { return p.id; });
  ids.forEach(function (id) { reanalyse_(id); });
  console.log(ids.join('\n'));
  return ids.length + ' pièce(s) relancée(s).';
}

/** Vente faite hors du site (marché, Instagram…) : un exemplaire de moins. */
function soldOffline_(pieceId) {
  return withLock_(function () {
    var p = get_('Pieces', pieceId);
    if (!p || ['publiee', 'reservee'].indexOf(p.statut) < 0) throw new Error('Cette pièce n\'est pas en vente.');
    var s = stock_(p);
    if (s.dispo <= 0) throw new Error('Aucun exemplaire libre : clique plutôt « Vendue » sur la réservation concernée.');
    var vendus = s.vendus + 1;
    update_('Pieces', p, { vendus: vendus });
    noteVente_(p, 1, 'hors-site', '');
    if (vendus >= s.total) {
      markSold_(p, 'vendue');
      try { DriveApp.getFolderById(p.dossierId).moveTo(DriveApp.getFolderById(prop_('SOLD_ID'))); } catch (e) { console.warn(e); }
      return 'Noté : la pièce est vendue (marquée « vendue » sur le site).';
    }
    refreshStatut_(p);
    dispatch_('sync');
    return 'Noté : un exemplaire vendu, il en reste ' + stock_(p).dispo + ' disponible(s).';
  });
}

/** Retirer une pièce du site sans la vendre (réservations en cours annulées). */
function retire_(pieceId) {
  return withLock_(function () {
    var p = get_('Pieces', pieceId);
    if (!p || ['publiee', 'reservee', 'vendue'].indexOf(p.statut) < 0) throw new Error('Cette pièce n\'est pas sur le site.');
    update_('Pieces', p, { statut: 'retiree' });
    all_('Reservations').forEach(function (r) {
      if (r.pieceId === p.id && r.statut === 'ouverte') update_('Reservations', r, { statut: 'annulee', closLe: now_() });
    });
    all_('Alertes').forEach(function (a) { if (a.pieceId === p.id) erase_('Alertes', a); });
    dispatch_('sync');
    return 'Pièce retirée du site.';
  });
}

/** Anciens liens (mails reçus avant le passage sur respire-ceramique.fr) : renvoi vers la nouvelle adresse. */
function adminPage_(t) {
  checkAdmin_(t);
  var url = CFG.SITE_URL + '/gestion/#t=' + encodeURIComponent(t);
  return page_('Le back-office a déménagé', '<p>Il est maintenant sur le site Respire. Ajoute la nouvelle adresse à tes favoris.</p>' +
    '<p><a href="' + esc_(url) + '" target="_top" style="display:inline-block;background:#2442ce;color:#fff;padding:12px 22px;text-decoration:none;font-weight:600">Ouvrir le back-office</a></p>');
}


/**
 * Connecter l'appli de l'écran d'accueil (iPhone) : elle ne partage pas la mémoire de Safari, donc pas la clé d'accès.
 * Dans le back-office ouvert dans Safari, un code à 6 chiffres (10 minutes, une seule fois) ; tapé dans l'appli, il lui donne une clé neuve.
 */
function adminCodeAppli(t) {
  checkAdmin_(t);
  var cache = CacheService.getScriptCache(), code;
  do { code = String(Math.floor(100000 + Math.random() * 900000)); } while (cache.get('appli_' + code));
  cache.put('appli_' + code, '1', 600);
  return code;
}
function appliCode(code) {
  var cache = CacheService.getScriptCache();
  var essais = Number(cache.get('appli_essais') || 0);
  if (essais >= 20) throw new Error('Trop d\'essais : attends quelques minutes, puis demande un nouveau code.');
  cache.put('appli_essais', String(essais + 1), 600);
  code = String(code || '').replace(/\D/g, '');
  if (code.length !== 6 || !cache.get('appli_' + code)) throw new Error('Code inconnu ou expiré : demande-en un nouveau dans le back-office ouvert dans Safari.');
  cache.remove('appli_' + code);
  return { jeton: adminToken_() };
}
