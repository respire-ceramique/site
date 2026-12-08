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

/** Mail « à valider » après analyse : liste de contrôle, publier en un clic (au prix suggéré ou à un autre de la grille). */
function sendProposalMail_(p) {
  var inline = {};
  var a = json_(p.analyse, {});
  var photos = json_(p.photos, []), mesure = json_(p.photosMesure, []), videos = json_(p.videos, []);
  var prix = Number(p.prix) || 0, choix = choixPrix_(p.type);
  // photos retenues : la principale en grand, les suivantes en vignettes ; les vidéos signalées
  var big = photos.length ? mImg_(photos[0], inline, 'p0', 300, 300) : '';
  var smalls = photos.slice(1, 4).map(function (f, i) { return mImg_(f, inline, 'p' + (i + 1), 140, 140, 'margin:0 0 8px 0'); }).join('');
  var vids = videos.slice(0, 2).map(function (f, i) {
    var im = mImg_(f, inline, 'v' + i, 140, 100);
    return '<div style="margin:0 0 8px 0">' + im + '<div style="background:' + M_.encre + ';color:' + M_.rose + ';font-size:12px;font-weight:bold;padding:4px 8px">▶ vidéo</div></div>';
  }).join('');
  var galerie = photos.length ? mLabel_('Photos retenues pour le site · ' + photos.length + ' photo' + (photos.length > 1 ? 's' : '') + (videos.length ? ' et ' + videos.length + ' vidéo' + (videos.length > 1 ? 's' : '') : '')) +
    '<table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr><td style="vertical-align:top;padding-right:8px">' + big + '</td><td style="vertical-align:top">' + smalls + vids + '</td></tr></table>'
    : mCard_('<b style="color:' + M_.orange + '">Aucune photo retenue</b> : coche-en une dans « Modifier ».');
  var ecartees = mesure.length ? '<table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-top:14px"><tr>' +
    '<td style="vertical-align:middle;padding-right:12px;white-space:nowrap">' + mesure.slice(0, 4).map(function (f, i) { return '<span style="display:inline-block;margin-right:4px">' + mImg_(f, inline, 'm' + i, 56, 56, 'opacity:.5;filter:grayscale(1)') + '</span>'; }).join('') + '</td>' +
    '<td style="vertical-align:middle;font-size:14px;line-height:1.5;color:' + M_.texte + '"><b>Photos de mesure écartées</b> · ' + mesure.length + ' photo' + (mesure.length > 1 ? 's' : '') + ' avec la carte, jamais publiée' + (mesure.length > 1 ? 's' : '') +
    '<br><span style="color:' + M_.gris + '">Une belle photo écartée par erreur ? Coche-la dans « Modifier ».</span></td></tr></table>' : '';
  // liste de contrôle
  var dims = dimsText_(p), dimsOk = dims !== 'dimensions non mesurées';
  var lignes = [
    [true, 'Titre', esc_(title_(p)) + (p.nom ? '' : ' <span style="color:' + M_.gris + '">(type seul : un titre plus parlant ?)</span>')],
    [true, 'Type', esc_(p.type) + ', pour le tri du site · <b>' + qty_(p) + ' exemplaire' + (qty_(p) > 1 ? 's' : '') + '</b>'],
    [dimsOk, 'Dimensions', dimsOk ? esc_(dims) : 'non mesurées : à saisir dans « Modifier », ou choisis une taille ci-dessous'],
    [prix > 0, 'Prix', prix > 0 ? '<b>' + prix + ' €</b>' + (a.prix_explication ? ' <span style="color:' + M_.gris + '">(' + esc_(prixExplication_(a.prix_explication)) + ')</span>' : '') : 'à choisir ci-dessous'],
    [!!p.description, 'Texte', p.description ? '<i>« ' + esc_(p.description) + ' »</i>' : 'à écrire dans « Modifier »']
  ];
  (a.alertes || []).filter(function (x) { return !/^Prix non calculé|^Gemini voit plutôt/.test(x); }).forEach(function (x) { lignes.push([false, 'À vérifier', esc_(x)]); });
  var liste = mCard_('<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">' +
    lignes.map(function (l, i) { return mCheck_(l[0], l[1], l[2], i === lignes.length - 1); }).join('') + '</table>', '4px 18px');
  // publier : au prix suggéré, ou directement à un autre prix de la grille
  var autres = choix.filter(function (c) { return c.prix !== prix; });
  var chips = autres.map(function (c) { return mChip_(c.label + ' · ' + c.prix + ' €', actionUrl_('price', p.id + '@' + c.prix)); }).join('');
  var action = prix > 0
    ? mBtn_('Publier à ' + prix + ' €', actionUrl_('publish', p.id)) + (chips ? '<div style="font-size:14px;color:' + M_.texte + ';margin:14px 0 6px">Un autre prix ? Publie directement à :</div>' + chips : '')
    : (chips ? '<div style="font-size:15px;color:' + M_.encre + ';margin:0 0 8px"><b>Choisis un prix pour publier :</b></div>' + chips : mBtn_('Saisir le prix', actionUrl_('correct', p.id)));
  var nb = all_('Pieces').filter(function (x) { return x.statut === 'proposee' && x.id !== p.id; }).length;
  var html = mShell_({
    preheader: (dimsOk ? 'Mesuré ' + dims : 'Dimensions à saisir') + ' · ' + (prix ? 'prix suggéré ' + prix + ' €' : 'prix à choisir') + ' · un clic pour le mettre en ligne',
    label: 'À valider', fond: 'bleu', titre: title_(p) + ' est prêt à publier',
    intro: 'Voici ce que le site a préparé. Rien ne part en ligne sans ton clic.',
    corps: galerie + ecartees + '<div style="height:16px"></div>' + liste +
      '<div style="text-align:center;padding:24px 0 4px">' + action + '</div>' +
      '<p style="text-align:center;margin:16px 0 0;font-size:15px"><a href="' + esc_(actionUrl_('correct', p.id)) + '" style="color:' + M_.bleu + ';font-weight:bold">Modifier le titre, le texte ou les photos</a></p>',
    pied: nb ? nb + ' autre' + (nb > 1 ? 's' : '') + ' pièce' + (nb > 1 ? 's' : '') + ' à valider' : ''
  });
  send_(adminEmail_(), 'Respire · ' + title_(p) + ' est prêt à publier' + (prix ? ' (' + prix + ' €)' : ''), html, inline);
}

/** Message du formulaire de contact : « Répondre » écrit directement au visiteur. */
function sendContactMail_(prenom, contact, message) {
  var email = isEmail_(contact);
  var reply = email ? 'mailto:' + contact + '?subject=' + encodeURIComponent('Votre message à Respire') + '&body=' + encodeURIComponent('Bonjour ' + prenom + ',\n\n')
    : 'sms:' + String(contact).replace(/[^+0-9]/g, '');
  var html = mShell_({
    preheader: message.slice(0, 140), label: 'Message du site', fond: 'rose', titre: prenom + ' t\'a écrit',
    intro: 'Via le formulaire « Écrire à Yara » du site.',
    corps: mCard_('<div style="font-size:14px;color:' + M_.gris + ';margin-bottom:8px">' + esc_(prenom) + ' · ' + esc_(contact) + '</div>' +
      '<div style="background:' + M_.creme + ';padding:12px 14px;font-size:16px;line-height:1.6;white-space:pre-wrap">' + esc_(message) + '</div>', '16px 18px') +
      '<div style="text-align:center;padding:24px 0 0">' + mBtn_(email ? 'Répondre à ' + prenom : 'Envoyer un SMS à ' + prenom, reply) + '</div>'
  });
  send_(adminEmail_(), 'Respire · ' + prenom + ' t\'a écrit', html, null, email ? { replyTo: contact } : null);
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
  var s = stock_(p), nb = nbResa_(r), ex = nb > 1 ? nb + ' exemplaires' : '';
  var stock = qty_(p) > 1 ? (s.dispo > 0 ? 'Encore ' + s.dispo + ' exemplaire' + (s.dispo > 1 ? 's' : '') + ' disponible' + (s.dispo > 1 ? 's' : '') + ' sur ' + s.total : 'Tous les exemplaires sont pris : la pièce affiche « Réservée »')
    : 'La pièce affiche « Réservée » sur le site';
  var img = photos.length ? mImg_(photos[0], inline, 'p0', 150, 150) : '';
  var fiche = mCard_('<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr>' +
    (img ? '<td width="166" style="vertical-align:top;padding-right:16px">' + img + '</td>' : '') +
    '<td style="vertical-align:top;font-size:15px;line-height:1.7"><div style="font-weight:bold;font-size:18px">' + esc_(title_(p)) + '</div>' +
    '<div>' + (p.prix ? esc_(p.prix) + ' € · ' : '') + esc_(dimsText_(p)) + '</div><div style="color:' + M_.gris + '">' + esc_(stock) + '</div>' +
    '<a href="' + esc_(CFG.SITE_URL + '/#' + encodeURIComponent(p.id)) + '" style="font-size:14px;font-weight:bold;color:' + M_.bleu + '">Voir la fiche sur le site</a></td></tr></table>', '16px');
  var row = function (k, v) { return '<tr><td width="90" style="padding:3px 12px 3px 0;color:' + M_.gris + ';vertical-align:top;font-size:15px">' + k + '</td><td style="padding:3px 0;font-size:15px;vertical-align:top">' + v + '</td></tr>'; };
  var qui = mCard_('<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">' +
    row('Prénom', '<b>' + esc_(r.prenom) + '</b>') + row('Contact', esc_(r.contact)) + (ex ? row('Quantité', '<b>' + ex + '</b>') : '') +
    row('Son mot', r.message ? '<div style="background:' + M_.creme + ';padding:8px 12px;font-style:italic">« ' + esc_(r.message).replace(/\n/g, '<br>') + ' »</div>' : '<span style="color:' + M_.gris + '">(pas de message)</span>') +
    '</table>', '14px 18px');
  var prochain = dateFr_(new Date(now_().getTime() + CFG.REMIND_DAYS * 86400000));
  var nb = all_('Reservations').filter(function (x) { return x.statut === 'ouverte' && x.id !== r.id; }).length;
  var html = mShell_({
    preheader: (isReminder ? 'Réservée depuis ' + days + ' jours · ' : 'Réponds-lui pour fixer le rendez-vous · ') + r.contact + (r.message ? ' · « ' + String(r.message).slice(0, 80) + ' »' : ''),
    label: isReminder ? 'Rappel · réservée depuis ' + days + ' jours' : 'Nouvelle réservation', fond: 'rose',
    titre: r.prenom + ' a eu un coup de cœur pour ' + titrePhrase_(p) + (ex ? ' (' + ex + ')' : ''),
    intro: isReminder ? 'Toujours en attente de ta réponse. Où en es-tu ? Un clic suffit pour clore.' : (ex ? ex.charAt(0).toUpperCase() + ex.slice(1) + ' sont réservés' : 'La pièce est réservée') + ' pour ' + esc_(r.prenom) + ' sur le site. Réponds-lui pour fixer le rendez-vous.',
    corps: fiche + '<div style="height:12px"></div>' + qui +
      '<div style="text-align:center;padding:24px 0 0">' + mBtn_(isEmail_(r.contact) ? 'Répondre à ' + r.prenom : 'Envoyer un SMS à ' + r.prenom, replyUrl_(p, r)) +
      '<div style="font-size:13px;color:' + M_.gris + ';margin-top:8px">' + (isEmail_(r.contact) ? 'Ouvre un mail déjà adressé à ' + esc_(r.prenom) : 'Ouvre un SMS déjà adressé') + '</div></div>' +
      '<div style="text-align:center;border-top:1px solid #ddd5c6;margin-top:20px;padding-top:14px">' + mBtn2_('C\'est vendu', actionUrl_('sold', r.id)) + mBtn2_('Annuler la réservation', actionUrl_('cancel', r.id), M_.rouge) + '</div>' +
      '<p style="text-align:center;margin:12px 0 0;font-size:14px;color:' + M_.texte + '">Sans nouvelles de toi, je te le rappelle <b>' + esc_(prochain) + '</b>.</p>',
    pied: nb ? nb + ' autre' + (nb > 1 ? 's' : '') + ' réservation' + (nb > 1 ? 's' : '') + ' en cours' : ''
  });
  var opts = isEmail_(r.contact) ? { replyTo: r.contact } : {};
  send_(adminEmail_(), 'Respire · ' + (isReminder ? 'Rappel : ' : '') + r.prenom + ' a eu un coup de cœur pour ' + titrePhrase_(p) + (ex ? ' (' + ex + ')' : ''), html, inline, opts);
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
