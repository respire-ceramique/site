/**
 * « Prévenez-moi de la prochaine fournée » : liste d'e-mails, inscription depuis le site, désinscription en un
 * clic, et annonce envoyée par Yara depuis son back-office (un mail par personne, jamais d'adresses visibles).
 */
var FOURNEE_MAX_ENVOIS = 90;  // marge sous la limite quotidienne d'envois du compte Gmail

/** Lien d'une pièce sur le site (même découpage que pipeline/pages.py et le site). */
function slugPiece_(p) {
  var t = String(p.nom || p.type || 'piece').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50).replace(/-+$/g, '') || 'piece';
  return t + '-' + String(p.id).slice(-5);
}
function lienPiece_(p) { return CFG.SITE_URL + '/p/' + slugPiece_(p) + "/"; }
/** Vignette publiée sur le site (nom calculé comme pipeline/sync.py : sha1 de l'id Drive, 12 caractères). */
function vignettePiece_(p) {
  var ph = json_(p.photos, []);
  if (!ph.length) return '';
  var h = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_1, String(ph[0]), Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('').slice(0, 12);
  return CFG.SITE_URL + '/images/' + p.id + '/' + h + '_v.jpg';
}
function desaboUrl_(a) { return webappUrl_() + '?action=desabo&id=' + encodeURIComponent(a.id) + '&sig=' + sign_('desabo', a.id); }

/** Inscription depuis le site (encart sous les pièces, ou après une réservation). */
function fournee_(d) {
  if (d.website) return { ok: true };
  var email = clean_(d.email, 120).toLowerCase();
  if (!isEmail_(email)) return { ok: false, code: 'champ', error: 'Merci d\'indiquer un e-mail valide.' };
  var a = withLock_(function () {
    var x = find_('Abonnes', function (r) { return String(r.email).toLowerCase() === email; });
    if (x && x.statut === 'actif') return null;  // déjà inscrit : pas de second mail
    if (x) return update_('Abonnes', x, { statut: 'actif', creeLe: now_(), desinscritLe: '' });
    return insert_('Abonnes', { id: newId_('ab'), email: email, creeLe: now_(), statut: 'actif', source: clean_(d.source, 20) || 'site' });
  });
  if (a) {
    try {
      send_(email, 'Respire · C\'est noté pour la prochaine fournée', mPublic_({
        preheader: 'Vous recevrez un mail dès que la prochaine fournée sera en ligne.',
        titre: 'C\'est noté !',
        intro: 'Vous recevrez un mail dès que la prochaine fournée sera en ligne. Un seul mail par fournée, promis.',
        corps: mBtnC_('Voir les pièces en ligne', CFG.SITE_URL),
        pied: piedFournee_(a) }));
    } catch (e) { console.warn('Mail de bienvenue : ' + e); }
  }
  return { ok: true };
}

function piedFournee_(a) {
  return 'Vous recevez ce message parce que vous avez demandé à être prévenu(e) des fournées de Respire.<br>' +
    '<a href="' + esc_(desaboUrl_(a)) + '" style="color:' + M_.gris + ';text-decoration:underline">Ne plus recevoir ces mails</a>';
}

/** Lien « Ne plus recevoir ces mails » : désinscription immédiate. */
function desaboPage_(id, sig) {
  checkSig_('desabo', id, sig);
  var a = get_('Abonnes', id);
  if (a && a.statut === 'actif') update_('Abonnes', a, { statut: 'desinscrit', desinscritLe: now_() });
  return page_('C\'est fait', '<p>Vous ne recevrez plus les annonces des fournées de Respire.</p>' +
    '<p>Les pièces restent à découvrir sur <a href="' + CFG.SITE_URL + '">respire-ceramique.fr</a>.</p>');
}

function abonnesActifs_() { return all_('Abonnes').filter(function (a) { return a.statut === 'actif' && isEmail_(String(a.email)); }); }

/** Back-office : nombre d'inscrits et pièces mises en ligne depuis la dernière annonce. */
function adminFournee(t) {
  checkAdmin_(t);
  var derniere = Number(prop_('FOURNEE_DERNIERE')) || 0;
  var depuis = derniere || now_().getTime() - 14 * 864e5;
  var pieces = all_('Pieces').filter(function (p) { return p.statut === 'publiee' || p.statut === 'reservee'; })
    .map(function (p) { return { id: p.id, titre: title_(p), prix: Number(p.prix) || null, publieLe: p.publieLe ? date_(p.publieLe).getTime() : 0, vignette: vignettePiece_(p), statut: p.statut }; })
    .sort(function (a, b) { return b.publieLe - a.publieLe; });
  pieces.forEach(function (p) { p.nouvelle = p.publieLe > depuis; });
  return { inscrits: abonnesActifs_().length, derniere: derniere || null, pieces: pieces, max: FOURNEE_MAX_ENVOIS };
}

function mailFournee_(pieces, message, a) {
  // Cartes des pièces, deux par ligne : photo carrée, nom, prix (et « réservée » en pastille rose)
  var cartes = pieces.map(function (p) {
    var url = lienPiece_(p), v = vignettePiece_(p), resa = p.statut === 'reservee';
    return '<td width="50%" style="width:50%;padding:8px;vertical-align:top"><a href="' + esc_(url) + '" style="text-decoration:none;color:' + M_.encre + ';display:block">' +
      (v ? '<img src="' + esc_(v) + '" width="262" alt="' + esc_(title_(p)) + '" style="display:block;width:100%;height:auto;border:0">' : '') +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr><td style="background:#ffffff;padding:12px 14px">' +
      '<div style="font-size:15px;font-weight:bold;line-height:1.35;color:' + M_.encre + '">' + esc_(title_(p)) + '</div>' +
      '<div style="font-size:15px;margin-top:4px;color:' + M_.bleu + ';font-weight:bold">' + (Number(p.prix) ? esc_(p.prix) + ' €' : '') +
      (resa ? '<span style="display:inline-block;margin-left:8px;padding:2px 9px;background:' + M_.rose + ';color:' + M_.bleu + ';font-size:12px;border-radius:12px;font-weight:bold">réservée</span>' : '') + '</div>' +
      '</td></tr></table></a></td>';
  });
  var lignes = '';
  for (var i = 0; i < cartes.length; i += 2) lignes += '<tr>' + cartes[i] + (cartes[i + 1] || '<td width="50%" style="width:50%;padding:8px"></td>') + '</tr>';
  var n = pieces.length;
  return mPublic_({
    preheader: message ? String(message).split('\n')[0] : n + ' nouvelle' + (n > 1 ? 's' : '') + ' pièce' + (n > 1 ? 's' : '') + ' en ligne',
    titre: 'La nouvelle fournée est en ligne',
    intro: message ? esc_(message).replace(/\n/g, '<br>') : '',
    corps: '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">' + lignes + '</table>' +
      mBtnC_('Voir toutes les pièces', CFG.SITE_URL) +
      '<p style="margin:6px 0 0;text-align:center;font-size:13px;color:' + M_.gris + '">Une pièce vous plaît ? Ouvrez-la et réservez-la : je vous la mets de côté.</p>',
    pied: piedFournee_(a) });
}

/** Annonce : un mail par inscrit, avec les pièces choisies. Aperçu possible (envoi à Yara seule). */
function adminFourneeEnvoi(t, d) {
  checkAdmin_(t);
  d = d || {};
  var ids = (d.ids || []).map(String), objet = clean_(d.objet, 120), message = String(d.message || '').replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').trim().slice(0, 2000);
  if (!ids.length) throw new Error('Choisis au moins une pièce à annoncer.');
  if (!objet) throw new Error('Il manque l\'objet du mail.');
  var pieces = ids.map(function (id) { return get_('Pieces', id); }).filter(function (p) { return p && (p.statut === 'publiee' || p.statut === 'reservee'); });
  if (!pieces.length) throw new Error('Ces pièces ne sont plus en ligne.');
  if (d.apercu) {
    send_(adminEmail_(), '[Aperçu] ' + objet, mailFournee_(pieces, message, { id: 'apercu' }));
    return 'Aperçu envoyé à ' + adminEmail_() + '.';
  }
  var liste = abonnesActifs_();
  if (!liste.length) throw new Error('Personne n\'est encore inscrit à la prochaine fournée.');
  if (liste.length > FOURNEE_MAX_ENVOIS) throw new Error(liste.length + ' inscrits : au-delà de ' + FOURNEE_MAX_ENVOIS + ', il faudra envoyer en deux fois (dis-le à Cyril).');
  var envoyes = 0, ko = 0;
  liste.forEach(function (a) {
    try { send_(a.email, objet, mailFournee_(pieces, message, a)); envoyes++; } catch (e) { ko++; console.warn('Fournée → ' + a.email + ' : ' + e); }
  });
  setProp_('FOURNEE_DERNIERE', String(now_().getTime()));
  return 'Annonce envoyée à ' + envoyes + ' personne' + (envoyes > 1 ? 's' : '') + (ko ? ' (' + ko + ' échec' + (ko > 1 ? 's' : '') + ')' : '') + '.';
}

/** Back-office : la liste des inscrits (les plus récents d'abord). */
function adminAbonnes(t) {
  checkAdmin_(t);
  return abonnesActifs_().map(function (a) { return { id: a.id, email: String(a.email), creeLe: a.creeLe ? date_(a.creeLe).getTime() : null, source: a.source || 'site' }; })
    .sort(function (a, b) { return (b.creeLe || 0) - (a.creeLe || 0); });
}

/** Back-office : retirer quelqu'un de la liste (à sa demande, par exemple). */
function adminAbonneRetirer(t, id) {
  checkAdmin_(t);
  return withLock_(function () {
    var a = get_('Abonnes', String(id));
    if (!a || a.statut !== 'actif') return 'Déjà retiré(e).';
    update_('Abonnes', a, { statut: 'desinscrit', desinscritLe: now_() });
    return String(a.email) + ' ne recevra plus les annonces.';
  });
}
