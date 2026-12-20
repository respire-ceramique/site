/**
 * Application web (déployée « exécuter en tant que : moi », « accès : tout le monde »).
 * GET  ?action=status                 statut en direct des pièces (site)
 * GET  ?action=confirm&op=…&id&sig    page de confirmation d'un bouton de mail
 * GET  ?action=correct&id&sig         formulaire de correction pré-rempli
 * GET  ?action=admin&t=…              back-office de Yara (lien signé et daté)
 * POST {action:'reserve'|'notify'|'contact'}    formulaires du site
 * POST {action:'rpc', fn, args}       pages de gestion de respire-ceramique.fr (back-office, boutons des mails) :
 *                                     liste fermée de fonctions, qui vérifient toutes le jeton ou la signature
 * POST {action:'pending'|'file'|'analysis'|'catalogue', key}   GitHub Actions
 */

function jsonOut_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  var q = e.parameter || {};
  try {
    if (q.action === 'status') return jsonOut_({ ok: true, pieces: statusMap_(), dispo: dispoMap_(), resas: openResaIds_() });
    if (q.action === 'confirm') return confirmPage_(q.op, q.id, q.sig);
    if (q.action === 'correct') return correctPage_(q.id, q.sig);
    if (q.action === 'admin') return adminPage_(q.t);
    if (q.action === 'desabo') return desaboPage_(q.id, q.sig);
    return jsonOut_({ ok: true, service: 'Respire' });
  } catch (err) {
    return page_('Oups', '<p>' + esc_(err.message) + '</p>');
  }
}

function doPost(e) {
  var d;
  try { d = JSON.parse(e.postData.contents); } catch (err) { return jsonOut_({ ok: false, error: 'Requête illisible.' }); }
  try {
    switch (d.action) {
      case 'reserve': return jsonOut_(reserve_(d));
      case 'notify': return jsonOut_(notify_(d));
      case 'fournee': return jsonOut_(fournee_(d));
      case 'contact': return jsonOut_(contact_(d));
      case 'rpc':
        if (!Object.prototype.hasOwnProperty.call(RPC, d.fn)) throw new Error('Action inconnue.');
        return jsonOut_({ ok: true, result: RPC[d.fn].apply(null, d.args || []) });
    }
    checkApiKey_(d.key);
    switch (d.action) {
      case 'pending': return jsonOut_({ ok: true, pieces: pendingForAnalysis_() });
      case 'file': return jsonOut_(Object.assign({ ok: true }, fileData_(d.id)));
      case 'chunk': return jsonOut_(Object.assign({ ok: true }, fileChunk_(d.id, d.start)));
      case 'analysis': return jsonOut_({ ok: true, stored: receiveAnalysis_(d.id, d.result || {}) });
      case 'catalogue': migrations_(); return jsonOut_({ ok: true, pieces: catalogue_() });
      case 'tickets': return jsonOut_({ ok: true, tickets: ticketsAttente_() });
      case 'ticket_resultat': return jsonOut_({ ok: true, lignes: ticketResultat_(d.id, d.resultat) });
      case 'relecture': return jsonOut_({ ok: true, stored: receiveRelecture_(d.suggestions, d.alertes) });
    }
    return jsonOut_({ ok: false, error: 'Action inconnue.' });
  } catch (err) {
    console.error(err);
    return jsonOut_({ ok: false, error: err.message });
  }
}

/** Fonctions appelables depuis les pages de gestion du site (chacune vérifie jeton ou signature). */
var RPC = {
  adminStats: function (t) { return adminStats(t); },
  adminScanNow: function (t) { return adminScanNow(t); },
  adminCodeAppli: function (t) { return adminCodeAppli(t); },
  appliCode: function (code) { return appliCode(code); },
  adminFournee: function (t) { return adminFournee(t); },
  adminAbonnes: function (t) { return adminAbonnes(t); },
  adminAbonneRetirer: function (t, id) { return adminAbonneRetirer(t, id); },
  adminComptes: function (t, an) { return adminComptes(t, an); },
  adminTicket: function (t, d) { return adminTicket(t, d); },
  adminJustificatif: function (t, id) { return adminJustificatif(t, id); },
  adminTicketSupprimer: function (t, url) { return adminTicketSupprimer(t, url); },
  adminTicketOublier: function (t, id) { return adminTicketOublier(t, id); },
  adminCompteSave: function (t, d) { return adminCompteSave(t, d); },
  adminCompteOkPlusieurs: function (t, l) { return adminCompteOkPlusieurs(t, l); },
  adminCompteStatut: function (t, id, a) { return adminCompteStatut(t, id, a); },
  adminCompteRepartir: function (t, d) { return adminCompteRepartir(t, d); },
  adminCompteOk: function (t, id, m) { return adminCompteOk(t, id, m); },
  adminCompteDelete: function (t, id) { return adminCompteDelete(t, id); },
  adminFourneeEnvoi: function (t, d) { return adminFourneeEnvoi(t, d); },
  adminData: function (t) { return adminData(t); },
  adminAction: function (t, op, id, o) { return adminAction(t, op, id, o); },
  adminPiece: function (t, id) { return adminPiece(t, id); },
  adminSave: function (t, id, d, pub) { return adminSave(t, id, d, pub); },
  adminCreate: function (t, d) { return adminCreate(t, d); },
  noteSave: function (t, d) { return noteSave(t, d); },
  noteDelete: function (t, id) { return noteDelete(t, id); },
  adminVerif: function (t) { checkAdmin_(t); return true; },
  adminPhotosStart: function (t) { return adminPhotosStart(t); },
  adminPhotosPoll: function (t, id) { return adminPhotosPoll(t, id); },
  actionInfo: function (op, id, sig) { return actionInfo(op, id, sig); },
  runAction: function (op, id, sig, o) { return runAction(op, id, sig, o); },
  correctData: function (id, sig) { return correctData(id, sig); },
  saveCorrection: function (id, sig, d, pub) { return saveCorrection(id, sig, d, pub); }
};

/** Page « bouton de mail » du site : de quoi afficher la confirmation. */
function actionInfo(op, id, sig) {
  if (!OPS[op]) throw new Error('Action inconnue.');
  checkSig_(op, id, sig);
  var o = { op: op, label: OPS[op].label, titre: op === 'publish' ? 'Publier ?' : (op === 'sold' ? 'Vendue ?' : 'Annuler la réservation ?') };
  if (op === 'publish' || op === 'price') {
    var at = op === 'price' ? splitPrice_(id) : null;
    var p = get_('Pieces', at ? at.id : id);
    if (!p) throw new Error('Pièce inconnue.');
    if (at) { o.titre = 'Publier à ' + at.prix + ' € ?'; o.label = 'Publier à ' + at.prix + ' €'; }
    o.piece = title_(p); o.details = [dimsText_(p), at ? at.prix + ' €' : (p.prix ? p.prix + ' €' : '')].filter(String).join(' · ');
    o.texte = p.description || ''; o.photo = json_(p.photos, []).length ? dataUri_(json_(p.photos, [])[0]) : '';
  } else {
    var r = get_('Reservations', id);
    if (!r) throw new Error('Réservation inconnue (peut-être supprimée après 12 mois).');
    var pp = get_('Pieces', r.pieceId) || {};
    o.piece = title_(pp); o.details = 'réservée par ' + r.prenom + ' (' + r.contact + ')';
    o.statut = r.statut; o.prenom = r.prenom;
    o.peutPrevenir = op === 'cancel' && isEmail_(r.contact) && r.statut === 'ouverte';
    o.photo = json_(pp.photos, []).length ? dataUri_(json_(pp.photos, [])[0]) : '';
  }
  return o;
}

/** Page « Corriger » du site (bouton des mails) : la fiche complète, comme au back-office. */
function correctData(id, sig) {
  checkSig_('correct', id, sig);
  return pieceData_(id);
}

var OPS = {
  publish: { label: 'Publier cette pièce', color: '#2f7d4a', run: function (id) { return publish_(id); } },
  // publier à un autre prix de la grille, depuis le mail « à valider » : id = « pièce@prix », le prix est donc signé
  price: { label: 'Publier', color: '#2f7d4a', run: function (id) { return publishAtPrice_(id); } },
  cancel: { label: 'Annuler la réservation', color: '#a33b3b', run: function (id, o) { return cancel_(id, o && o.notify); } },
  sold: { label: 'Confirmer : vendue', color: '#2f7d4a', run: function (id) { return sold_(id); } }
};

/** Appelée par le bouton de la page de confirmation (google.script.run). */
function runAction(op, id, sig, opts) {
  if (!OPS[op]) throw new Error('Action inconnue.');
  checkSig_(op, id, sig);
  return OPS[op].run(id, opts || {});
}

function page_(title, body) {
  var html = '<!DOCTYPE html><html><head><base target="_top"><meta charset="utf-8"><style>' +
    'body{font-family:Helvetica,Arial,sans-serif;background:#f6f1ea;color:#2b2b2b;margin:0;padding:24px}' +
    '.card{max-width:560px;margin:0 auto;background:#fff;border-radius:16px;padding:24px;box-shadow:0 2px 12px #0001}' +
    'h1{font-size:22px;margin:0 0 12px}button{font:inherit;font-weight:600;border:0;border-radius:24px;padding:12px 22px;color:#fff;cursor:pointer;margin:6px 8px 6px 0}' +
    'button[disabled]{opacity:.5}label{display:block;margin:12px 0 4px;color:#666;font-size:14px}' +
    'input,textarea{font:inherit;width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid #ccc;border-radius:8px}' +
    '.row{display:flex;gap:10px}.row>div{flex:1}.photos{display:flex;flex-wrap:wrap;gap:8px}' +
    '.photos label{margin:0;position:relative}.photos img{width:110px;height:110px;object-fit:cover;border-radius:8px;display:block}' +
    '.photos input{position:absolute;top:6px;left:6px;width:auto}.msg{margin-top:14px;font-weight:600}.err{color:#a33b3b}' +
    '</style></head><body><div class="card"><h1>' + esc_(title) + '</h1>' + body + '</div></body></html>';
  return HtmlService.createHtmlOutput(html).setTitle('Respire · ' + title).setFaviconUrl(CFG.SITE_URL + '/assets/img/favicon.png')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function confirmPage_(op, id, sig) {
  if (!OPS[op]) throw new Error('Action inconnue.');
  checkSig_(op, id, sig);
  var p, r, info = '';
  if (op === 'publish') {
    p = get_('Pieces', id);
    if (!p) throw new Error('Pièce inconnue.');
    info = '<p><b>' + esc_(title_(p)) + '</b> · ' + esc_(dimsText_(p)) + (p.prix ? ' · ' + esc_(p.prix) + ' €' : '') + '</p><p><i>' + esc_(p.description) + '</i></p>';
  } else {
    r = get_('Reservations', id);
    if (!r) throw new Error('Réservation inconnue (peut-être supprimée après 12 mois).');
    p = get_('Pieces', r.pieceId) || {};
    info = '<p><b>' + esc_(title_(p)) + '</b> réservé par ' + esc_(r.prenom) + ' (' + esc_(r.contact) + ')</p>' +
      '<p>Statut actuel : ' + esc_(r.statut) + '</p>';
  }
  var canMail = op === 'cancel' && r && isEmail_(r.contact) && r.statut === 'ouverte';
  var body = info + (canMail ? '<label style="display:flex;gap:8px;align-items:center;color:#2b2b2b;font-size:15px;margin:4px 0 10px"><input type="checkbox" id="notify" checked style="width:auto">Prévenir ' + esc_(r.prenom) + ' par mail</label>' : '') +
    '<button id="go" style="background:' + OPS[op].color + '">' + esc_(OPS[op].label) + '</button>' +
    '<div id="msg" class="msg"></div><script>' +
    'document.getElementById("go").onclick=function(){var b=this;b.disabled=true;' +
    'google.script.run.withSuccessHandler(function(m){document.getElementById("msg").textContent=m;b.style.display="none"})' +
    '.withFailureHandler(function(e){b.disabled=false;var el=document.getElementById("msg");el.className="msg err";el.textContent=e.message})' +
    '.runAction(' + JSON.stringify(op) + ',' + JSON.stringify(id) + ',' + JSON.stringify(sig) + ',{notify:!!(document.getElementById("notify")||{}).checked})};</script>';
  return page_(op === 'publish' ? 'Publier ?' : (op === 'sold' ? 'Vendue ?' : 'Annuler la réservation ?'), body);
}

function dataUri_(fileId) {
  var b = thumb_(fileId);
  return b ? 'data:' + b.getContentType() + ';base64,' + Utilities.base64Encode(b.getBytes()) : '';
}

function correctPage_(id, sig) {
  checkSig_('correct', id, sig);
  var p = get_('Pieces', id);
  if (!p) throw new Error('Pièce inconnue.');
  var cmv = function (mm) { return mm ? String(Number(mm) / 10).replace('.', ',') : ''; };
  var field = function (name, label, val) {
    return '<div><label for="' + name + '">' + label + '</label><input id="' + name + '" name="' + name + '" value="' + esc_(val) + '" inputmode="decimal"></div>';
  };
  var photos = photosPiece_(p).map(function (x) {
    return '<label title="' + (x.nouvelle ? 'nouvelle photo du dossier' : x.garde ? 'publiée' : 'photo de mesure') + '"><input type="checkbox" name="photo" value="' + esc_(x.id) + '"' +
      (x.garde ? ' checked' : '') + '><img src="' + dataUri_(x.id) + '" alt=""></label>';
  }).join('');
  var body =
    '<form id="f" onsubmit="return false">' +
    '<label for="nom">Titre affiché sur le site</label><input id="nom" name="nom" value="' + esc_(p.nom) + '" placeholder="ex. Vase bleu nuit">' +
    '<div class="row"><div><label for="type">Type (pour le tri : vase, bol…)</label><input id="type" name="type" value="' + esc_(p.type) + '"></div>' +
    field('prix', 'Prix (€)', p.prix) + field('quantite', 'Exemplaires', qty_(p)) + '</div>' +
    '<div class="row">' + field('hauteur_cm', 'Hauteur (cm)', cmv(p.hauteur_mm)) + field('diametre_cm', 'Diamètre (cm)', cmv(p.diametre_mm)) + '</div>' +
    '<div class="row">' + field('longueur_cm', 'Longueur (cm)', cmv(p.longueur_mm)) + field('largeur_cm', 'Largeur (cm)', cmv(p.largeur_mm)) + '</div>' +
    '<label for="description">Texte</label><textarea id="description" name="description" rows="4">' + esc_(p.description) + '</textarea>' +
    '<label>Photos à publier (cochées)</label><div class="photos">' + photos + '</div>' +
    '<div style="margin-top:16px"><button type="button" data-pub="1" style="background:#2f7d4a">Enregistrer et publier</button>' +
    '<button type="button" data-pub="0" style="background:#8a6d3b">Enregistrer seulement</button></div>' +
    '<div id="msg" class="msg"></div></form><script>' +
    'document.querySelectorAll("button[data-pub]").forEach(function(b){b.onclick=function(){' +
    'var f=document.getElementById("f"),d={};["nom","type","prix","quantite","hauteur_cm","diametre_cm","longueur_cm","largeur_cm","description"].forEach(function(k){d[k]=f[k].value});' +
    'd.photos=[].slice.call(f.querySelectorAll("input[name=photo]:checked")).map(function(x){return x.value});' +
    'var btns=document.querySelectorAll("button[data-pub]");btns.forEach(function(x){x.disabled=true});' +
    'google.script.run.withSuccessHandler(function(m){var el=document.getElementById("msg");el.className="msg";el.textContent=m;btns.forEach(function(x){x.disabled=false})})' +
    '.withFailureHandler(function(e){var el=document.getElementById("msg");el.className="msg err";el.textContent=e.message;btns.forEach(function(x){x.disabled=false})})' +
    '.saveCorrection(' + JSON.stringify(id) + ',' + JSON.stringify(sig) + ',d,b.getAttribute("data-pub")==="1")}});</script>';
  return page_('Corriger : ' + title_(p), body);
}

function splitPrice_(token) {
  var k = String(token).lastIndexOf('@');
  var prix = Number(String(token).slice(k + 1));
  if (k < 1 || !(prix > 0 && prix < 10000)) throw new Error('Prix invalide.');
  return { id: String(token).slice(0, k), prix: prix };
}
/** Bouton « Publier à 17 € » du mail « à valider » : le prix choisi, puis la publication. */
function publishAtPrice_(token) {
  var at = splitPrice_(token);
  withLock_(function () {
    var p = get_('Pieces', at.id);
    if (!p) throw new Error('Pièce inconnue.');
    if (p.statut !== 'proposee') return;
    var a = json_(p.analyse, {}); a.prix_explication = 'choisi dans le mail';
    update_('Pieces', p, { prix: at.prix, analyse: a });
  });
  return publish_(at.id);
}
