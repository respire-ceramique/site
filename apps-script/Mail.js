/** Mails envoyés depuis le Gmail de Yara. Des boutons (liens), jamais de formulaires dans le mail. */

function esc_(s) {
  return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function cm_(mm) { return mm ? String(Math.round(Number(mm)) / 10).replace('.', ',') + ' cm' : ''; }
function dimsText_(p) {
  var parts = [];
  if (p.hauteur_mm) parts.push('hauteur ' + cm_(p.hauteur_mm));
  if (p.diametre_mm) parts.push('diamètre ' + cm_(p.diametre_mm));
  if (p.longueur_mm) parts.push('longueur ' + cm_(p.longueur_mm));
  if (p.largeur_mm) parts.push('largeur ' + cm_(p.largeur_mm));
  return parts.join(' · ') || 'dimensions non mesurées';
}
function title_(p) { var t = String(p.nom || p.type || 'pièce'); return t.charAt(0).toUpperCase() + t.slice(1); }

function button_(label, url, color) {
  return '<a href="' + esc_(url) + '" style="display:inline-block;margin:6px 8px 6px 0;padding:12px 20px;' +
    'border-radius:24px;background:' + (color || '#2f4aa0') + ';color:#fff;text-decoration:none;font-weight:600">' +
    esc_(label) + '</a>';
}

function layout_(inner, signe) {
  return '<div style="font-family:Helvetica,Arial,sans-serif;color:#2b2b2b;max-width:620px;line-height:1.5">' +
    inner + (signe ? '' : '<p style="color:#888;font-size:12px;margin-top:28px">Respire · message automatique</p>') + '</div>';
}

/** Signature mail de Yara (design/signature/signature-yara.html), pour les mails envoyés aux acheteurs et visiteurs. */
function signature_() {
  var site = CFG.SITE_URL;
  return '<table cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;font-family:Helvetica,Arial,sans-serif;margin-top:24px"><tr>' +
    '<td style="padding:0 16px 0 0;vertical-align:middle"><a href="' + site + '" style="text-decoration:none"><img src="' + site + '/assets/img/signature-logo.png" width="72" height="72" alt="Respire céramique" style="display:block;width:72px;height:72px;border:0"></a></td>' +
    '<td style="padding:0;vertical-align:middle">' +
    '<div style="font-size:15px;font-weight:bold;color:#2442ce;line-height:22px">Yara</div>' +
    '<div style="font-size:13px;color:#1d2346;line-height:22px">Céramiques faites à la main, à Saint-Didier-au-Mont-d\'Or</div>' +
    '<div style="font-size:13px;line-height:22px"><a href="' + site + '" style="color:#2442ce;text-decoration:none">respire-ceramique.fr</a>' +
    '<span style="color:#ffbed6;font-size:12px;line-height:22px">&nbsp;&nbsp;●&nbsp;&nbsp;</span>' +
    '<a href="https://www.instagram.com/respire.ceramique/" style="color:#2442ce;text-decoration:none"><img src="' + site + '/assets/img/signature-instagram.png" width="13" height="13" alt="Instagram" style="width:13px;height:13px;border:0;vertical-align:-2px">&nbsp;respire.ceramique</a></div>' +
    '</td></tr></table>';
}

/** Vignette d'une photo Drive (null si Drive n'en a pas encore calculé). */
function thumb_(fileId) {
  try { return DriveApp.getFileById(fileId).getThumbnail(); } catch (e) { return null; }
}

function imagesHtml_(ids, inline, prefix, size, opacity) {
  return ids.map(function (id, i) {
    var b = thumb_(id);
    if (!b) return '<span style="font-size:12px;color:#888">[aperçu indisponible]</span> ';
    var cid = prefix + i;
    inline[cid] = b;
    return '<img src="cid:' + cid + '" style="width:' + size + 'px;height:' + size + 'px;object-fit:cover;' +
      'border-radius:8px;margin:0 6px 6px 0;opacity:' + (opacity || 1) + '">';
  }).join('');
}

function senderAlias_() {
  var want = String(prop_('ADMIN_EMAIL') || '').toLowerCase();
  if (!want) return '';
  try {
    return GmailApp.getAliases().some(function (a) { return a.toLowerCase() === want; }) ? want : '';
  } catch (e) { return ''; }
}

function send_(to, subject, html, inline, opts) {
  // Réponses vers l'adresse de Yara (ADMIN_EMAIL), sauf mail de réservation : réponse directe à l'acheteur
  var o = { htmlBody: html, name: CFG.SENDER_NAME, inlineImages: inline || {}, replyTo: adminEmail_() };
  if (opts) Object.keys(opts).forEach(function (k) { o[k] = opts[k]; });
  // Expéditeur yara@ (domaine Respire) si l'adresse est déclarée dans Gmail « Envoyer des e-mails en tant que » :
  // mails conformes au domaine, donc moins souvent classés en spam. Sinon : le compte Gmail.
  var from = senderAlias_();
  if (from) o.from = from;
  GmailApp.sendEmail(to, subject, html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '), o);
}

/** Mail récapitulatif après analyse : Publier / Corriger. */
function sendProposalMail_(p) {
  var inline = {};
  var a = json_(p.analyse, {});
  var photos = json_(p.photos, []), mesure = json_(p.photosMesure, []);
  var alertes = (a.alertes || []).map(function (x) { return '<li>' + esc_(x) + '</li>'; }).join('');
  var html = layout_(
    '<h2 style="margin:0 0 4px">' + esc_(title_(p)) + ' : prêt à publier ?</h2>' +
    '<p style="margin:0 0 16px;color:#666">Rien ne part en ligne sans ton clic.</p>' +
    '<p style="margin:0"><b>Photos retenues pour le site</b></p>' + imagesHtml_(photos, inline, 'p', 140) +
    '<p style="margin:12px 0 0"><b>Photos de mesure écartées</b> <span style="color:#888">(jamais publiées)</span></p>' +
    imagesHtml_(mesure, inline, 'm', 80, 0.6) +
    (json_(p.videos, []).length ? '<p style="margin:12px 0 0"><b>Vidéos</b></p>' + imagesHtml_(json_(p.videos, []), inline, 'v', 110) : '') +
    '<table style="margin:16px 0;border-collapse:collapse">' +
    '<tr><td style="padding:4px 16px 4px 0;color:#666">Dimensions</td><td>' + esc_(dimsText_(p)) + '</td></tr>' +
    '<tr><td style="padding:4px 16px 4px 0;color:#666">Prix suggéré</td><td><b>' + (p.prix ? esc_(p.prix) + ' €' : 'non calculé') + '</b>' +
    (a.prix_explication ? ' <span style="color:#888;font-size:12px">(' + esc_(a.prix_explication) + ')</span>' : '') + '</td></tr>' +
    '<tr><td style="padding:4px 16px 4px 0;color:#666;vertical-align:top">Texte</td><td><i>' + (esc_(p.description) || 'à écrire') + '</i></td></tr>' +
    '</table>' +
    (alertes ? '<div style="background:#fff4e0;border-radius:8px;padding:8px 14px;margin-bottom:12px"><b>À vérifier</b><ul style="margin:4px 0">' + alertes + '</ul></div>' : '') +
    button_('Publier', actionUrl_('publish', p.id), '#2f7d4a') + button_('Corriger', actionUrl_('correct', p.id), '#8a6d3b') + adminFooter_());
  send_(adminEmail_(), 'Respire · ' + title_(p) + ' à valider' + (p.prix ? ' (' + p.prix + ' €)' : ''), html, inline);
}

/** Message du formulaire de contact : « Répondre » écrit directement au visiteur. */
function sendContactMail_(prenom, contact, message) {
  var email = isEmail_(contact);
  var reply = email ? 'mailto:' + contact + '?subject=' + encodeURIComponent('Votre message à Respire') + '&body=' + encodeURIComponent('Bonjour ' + prenom + ',\n\n')
    : 'sms:' + String(contact).replace(/[^+0-9]/g, '');
  send_(adminEmail_(), 'Respire · message de ' + prenom, layout_(
    '<h2 style="margin:0 0 4px">Message de ' + esc_(prenom) + '</h2>' +
    '<p style="margin:0 0 14px;color:#666">' + esc_(contact) + ' · via le formulaire de contact du site</p>' +
    '<div style="background:#f6f1e9;padding:12px 16px;white-space:pre-wrap">' + esc_(message) + '</div>' +
    button_(email ? 'Répondre à ' + prenom : 'Envoyer un SMS à ' + prenom, reply, '#2442ce') + adminFooter_()),
    null, email ? { replyTo: contact } : null);
}

function replyUrl_(p, r) {
  if (isEmail_(r.contact)) {
    return 'mailto:' + r.contact + '?subject=' + encodeURIComponent('Votre réservation chez Respire : ' + title_(p)) +
      '&body=' + encodeURIComponent('Bonjour ' + r.prenom + ',\n\n');
  }
  return 'sms:' + String(r.contact).replace(/[^+0-9]/g, '');
}

/** Mail de réservation (et relances hebdomadaires). */
function sendReservationMail_(p, r, isReminder) {
  var inline = {};
  var photos = json_(p.photos, []);
  var days = Math.floor(daysSince_(r.creeLe));
  var html = layout_(
    '<h2 style="margin:0 0 12px">' + (isReminder ? 'Rappel – ' : '') + 'Réservation de ' + esc_(r.prenom) + ' : ' + esc_(title_(p)) + '</h2>' +
    (isReminder ? '<p>Réservé depuis ' + days + ' jours. Où en es-tu ? Un clic suffit pour clore.</p>' : '') +
    imagesHtml_(photos.slice(0, 1), inline, 'p', 160) +
    '<table style="margin:12px 0;border-collapse:collapse">' +
    '<tr><td style="padding:4px 16px 4px 0;color:#666">Prénom</td><td>' + esc_(r.prenom) + '</td></tr>' +
    '<tr><td style="padding:4px 16px 4px 0;color:#666">Contact</td><td>' + esc_(r.contact) + '</td></tr>' +
    '<tr><td style="padding:4px 16px 4px 0;color:#666;vertical-align:top">Message</td><td>' + (esc_(r.message).replace(/\n/g, '<br>') || '<span style="color:#888">(aucun)</span>') + '</td></tr>' +
    '<tr><td style="padding:4px 16px 4px 0;color:#666">Pièce</td><td>' + esc_(dimsText_(p)) + (p.prix ? ' · ' + esc_(p.prix) + ' €' : '') + '</td></tr>' +
    (qty_(p) > 1 ? (function (s) { return '<tr><td style="padding:4px 16px 4px 0;color:#666">Exemplaires</td><td>' + s.total + ' au total · ' + s.reserves + ' réservé(s) · ' + s.vendus + ' vendu(s) · <b>' + s.dispo + ' disponible(s)</b></td></tr>'; })(stock_(p)) : '') +
    '</table>' +
    button_('Répondre à l\'acheteur', replyUrl_(p, r), '#2f4aa0') +
    button_('Vendue', actionUrl_('sold', r.id), '#2f7d4a') +
    button_('Annuler la réservation', actionUrl_('cancel', r.id), '#a33b3b') + adminFooter_());
  var opts = isEmail_(r.contact) ? { replyTo: r.contact } : {};
  send_(adminEmail_(), 'Respire · ' + (isReminder ? 'Rappel – ' : '') + 'Réservation de ' + r.prenom + ' : ' + title_(p), html, inline, opts);
}

/** À l'acheteur, quand Yara annule sa réservation (case cochée au moment d'annuler). */
function sendCancelMail_(p, r) {
  var html = layout_(
    '<p>Bonjour ' + esc_(r.prenom) + ',</p>' +
    '<p>Votre réservation de la pièce « ' + esc_(title_(p)) + ' » a été annulée.</p>' +
    '<p>Merci de votre intérêt pour mes céramiques ! D\'autres pièces vous attendent sur le site, et les nouveautés arrivent régulièrement sur Instagram.</p>' +
    button_('Voir les pièces', CFG.SITE_URL, '#2442ce') +
    '<p style="margin-top:20px">Belle journée,</p>' + signature_(), true);
  send_(r.contact, 'Respire · Votre réservation de « ' + title_(p) + ' » est annulée', html);
}

/** Au visiteur qui avait demandé à être prévenu. */
function sendAvailableMail_(p, email) {
  var url = CFG.SITE_URL + '/#' + encodeURIComponent(p.id);
  var html = layout_(
    '<p>Bonjour,</p><p>Bonne nouvelle : la pièce que vous attendiez, « ' + esc_(title_(p)) + ' », est de nouveau disponible.</p>' +
    button_('Voir la pièce', url, '#2f4aa0') +
    '<p>Premier arrivé, premier servi !</p>' + signature_() +
    '<p style="color:#888;font-size:12px">Vous recevez ce message une seule fois, parce que vous l\'avez demandé sur ' +
    esc_(CFG.SITE_URL.replace(/^https?:\/\//, '')) + '. Votre adresse a été supprimée de nos listes.</p>', true);
  send_(email, 'Respire · « ' + title_(p) + ' » est de nouveau disponible', html);
}
