/**
 * Mise en page des mails envoyés à Yara (planche « propositions d'ergonomie », 7 déc. 2026) :
 * bandeau de couleur avec le logo, un titre qui dit ce qu'on attend d'elle, une seule action principale,
 * les autres en boutons secondaires ou en liens, pied de page identique partout.
 * Tableaux et styles en ligne : c'est ce qu'Outlook affiche le mieux.
 */
var M_ = { bleu: '#2442ce', rose: '#ffbed6', creme: '#f6f1e8', encre: '#1d2346', gris: '#6a6f86', texte: '#3d4260', ligne: '#efe9de', rouge: '#a33b3b', vert: '#2e7d4f', orange: '#9a5a00' };
var M_FONT = "'Avenir Next','Segoe UI',Helvetica,Arial,sans-serif";

var JOURS_ = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
var MOIS_ = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
/** « lundi 14 décembre » (fuseau du script : Europe/Paris). */
function dateFr_(d) { return JOURS_[d.getDay()] + ' ' + d.getDate() + ' ' + MOIS_[d.getMonth()]; }
/** « lun. 7 déc., 9 h 12 » pour le bandeau. */
function dateCourte_(d) {
  var mois = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'][d.getMonth()];
  return JOURS_[d.getDay()].slice(0, 3) + '. ' + d.getDate() + ' ' + mois + ', ' + d.getHours() + ' h ' + ('0' + d.getMinutes()).slice(-2);
}
/** Explication du prix lisible : « hauteur_mm = 210 mm » devient « d'après la hauteur : 21 cm ». */
function prixExplication_(x) {
  var m = /^(\w+)_mm = (\d+) mm$/.exec(String(x || ''));
  if (!m) return String(x || '');
  var noms = { hauteur: 'la hauteur', diametre: 'le diamètre', longueur: 'la longueur', largeur: 'la largeur', plus_grande: 'la plus grande dimension' };
  return 'd\'après ' + (noms[m[1]] || m[1]) + ' : ' + String(Number(m[2]) / 10).replace('.', ',') + ' cm';
}

/** Titre de pièce au milieu d'une phrase : « la tasse paon », ou « « Vase » » sans titre. */
function titrePhrase_(p) {
  if (!p.nom) return '« ' + title_(p) + ' »';
  var t = String(p.nom);
  return /^[A-ZÀ-Ý][a-zà-ÿ]/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t;
}

function mBtn_(label, url) {
  return '<a href="' + esc_(url) + '" style="display:inline-block;background:' + M_.bleu + ';color:#ffffff;font-family:' + M_FONT +
    ';font-size:17px;font-weight:bold;text-decoration:none;padding:16px 30px">' + esc_(label) + '</a>';
}
function mBtn2_(label, url, color) {
  color = color || M_.bleu;
  return '<a href="' + esc_(url) + '" style="display:inline-block;border:2px solid ' + color + ';color:' + color + ';font-family:' + M_FONT +
    ';font-size:15px;font-weight:bold;text-decoration:none;padding:9px 16px;margin:4px">' + esc_(label) + '</a>';
}
function mChip_(label, url) {
  return '<a href="' + esc_(url) + '" style="display:inline-block;border:1px solid ' + M_.bleu + ';color:' + M_.bleu + ';font-family:' + M_FONT +
    ';font-size:14px;font-weight:bold;text-decoration:none;padding:7px 13px;margin:3px">' + esc_(label) + '</a>';
}
/** Ligne de la liste de contrôle : ✓ (vert) ou ! (orange). */
function mCheck_(ok, label, html, last) {
  return '<tr><td style="width:26px;padding:11px 0;vertical-align:top;font-weight:bold;font-size:16px;color:' + (ok ? M_.vert : M_.orange) + ';border-bottom:' + (last ? '0' : '1px solid ' + M_.ligne) + '">' + (ok ? '✓' : '!') + '</td>' +
    '<td style="padding:11px 0;font-size:15px;line-height:1.5;color:' + M_.encre + ';border-bottom:' + (last ? '0' : '1px solid ' + M_.ligne) + '"><b>' + esc_(label) + '</b> · ' + html + '</td></tr>';
}
function mLabel_(txt) {
  return '<div style="font-size:12px;font-weight:bold;letter-spacing:.12em;color:' + M_.bleu + ';margin:0 0 8px">' + esc_(txt).toUpperCase() + '</div>';
}
/** Bloc blanc à l'intérieur du mail. */
function mCard_(inner, pad) {
  return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr><td style="background:#ffffff;padding:' + (pad || '14px 18px') + '">' + inner + '</td></tr></table>';
}
/** Photo Drive en pièce jointe intégrée (cid) ; '' si Drive n'a pas encore de vignette. */
function mImg_(fileId, inline, cid, w, h, extra) {
  var b = thumb_(fileId);
  if (!b) return '';
  inline[cid] = b;
  return '<img src="cid:' + cid + '" width="' + w + '" height="' + h + '" alt="" style="display:block;width:' + w + 'px;height:' + h + 'px;object-fit:cover;border:0;' + (extra || '') + '">';
}

/**
 * Gabarit commun. o : { preheader, label, fond ('rose'|'bleu'), titre, intro, corps, pied (texte du bandeau bas) }.
 */
function mShell_(o) {
  var fond = o.fond === 'bleu' ? M_.bleu : M_.rose, ink = o.fond === 'bleu' ? M_.rose : M_.bleu;
  var logo = CFG.SITE_URL + '/assets/img/signature-logo.png';
  return '<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">' + esc_(o.preheader || '') + '&#8199;&#847;'.repeat(20) + '</div>' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;background:#ece6da"><tr><td align="center" style="padding:18px 8px">' +
    '<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="border-collapse:collapse;width:100%;max-width:600px;background:' + M_.creme + ';font-family:' + M_FONT + ';color:' + M_.encre + '">' +
    '<tr><td style="background:' + fond + ';padding:16px 28px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr>' +
    '<td width="56" style="vertical-align:middle"><img src="' + logo + '" width="44" height="44" alt="Respire" style="display:block;width:44px;height:44px;border:0;border-radius:50%"></td>' +
    '<td style="vertical-align:middle;font-size:12px;font-weight:bold;letter-spacing:.16em;color:' + ink + '">' + esc_(o.label).toUpperCase() + '</td>' +
    '<td align="right" style="vertical-align:middle;font-size:13px;color:' + ink + '">' + esc_(dateCourte_(now_())) + '</td></tr></table></td></tr>' +
    '<tr><td style="padding:28px 28px 6px"><h1 style="margin:0;font-size:28px;line-height:1.2;font-weight:bold;color:' + M_.bleu + ';font-family:' + M_FONT + '">' + esc_(o.titre) + '</h1>' +
    (o.intro ? '<p style="margin:10px 0 0;font-size:16px;line-height:1.5;color:' + M_.texte + '">' + o.intro + '</p>' : '') + '</td></tr>' +
    '<tr><td style="padding:12px 28px 4px">' + o.corps + '</td></tr>' +
    '<tr><td style="padding:24px 0 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr><td style="background:' + M_.bleu + ';padding:16px 28px;font-size:14px;color:' + M_.rose + '">' +
    '<a href="' + esc_(adminUrl_()) + '" style="color:#ffffff;font-weight:bold;text-decoration:underline">Ouvrir le back-office</a>&nbsp;&nbsp;&nbsp;' +
    '<a href="' + esc_(CFG.SITE_URL + '/gestion/guide.html') + '" style="color:' + M_.rose + ';text-decoration:underline">Mode d\'emploi</a>' +
    (o.pied ? '<span style="float:right;opacity:.9">' + esc_(o.pied) + '</span>' : '') + '</td></tr></table></td></tr>' +
    '</table></td></tr></table>';
}


/**
 * Gabarit des mails envoyés aux clients (fournées, inscription) : l'en-tête du site (quadrillage et logo),
 * fond crème, titre bleu centré, bouton carré, signature de Yara, lien de désinscription discret.
 * Jamais de lien vers le back-office ici. o : { preheader, titre, intro (html), corps (html), pied (html) }.
 */
function mPublic_(o) {
  var site = CFG.SITE_URL;
  return '<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">' + esc_(o.preheader || '') + '&#8199;&#847;'.repeat(20) + '</div>' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;background:#ece6da"><tr><td align="center" style="padding:18px 8px">' +
    '<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="border-collapse:collapse;width:100%;max-width:600px;background:' + M_.creme + ';font-family:' + M_FONT + ';color:' + M_.encre + '">' +
    '<tr><td style="padding:0;line-height:0"><a href="' + site + '"><img src="' + site + '/assets/img/mail-entete.png" width="600" alt="Respire céramique" style="display:block;width:100%;max-width:600px;height:auto;border:0"></a></td></tr>' +
    '<tr><td align="center" style="padding:34px 32px 8px"><h1 style="margin:0;font-size:28px;line-height:1.25;font-weight:500;color:' + M_.bleu + ';font-family:' + M_FONT + '">' + esc_(o.titre) + '</h1>' +
    (o.intro ? '<p style="margin:16px auto 0;max-width:470px;font-size:16px;line-height:1.6;color:' + M_.texte + '">' + o.intro + '</p>' : '') + '</td></tr>' +
    '<tr><td style="padding:18px 22px 6px">' + (o.corps || '') + '</td></tr>' +
    '<tr><td style="padding:6px 32px 30px">' + signature_() + '</td></tr>' +
    '<tr><td style="background:' + M_.bleu + ';padding:16px 32px;font-size:14px;text-align:center">' +
    '<span style="color:#ffffff;font-weight:bold">Une question&nbsp;?</span> <span style="color:' + M_.rose + '">Répondez simplement à ce mail.</span></td></tr>' +
    (o.pied ? '<tr><td style="padding:14px 32px 18px;font-size:12px;line-height:1.5;color:' + M_.gris + ';text-align:center">' + o.pied + '</td></tr>' : '') +
    '</table></td></tr></table>';
}
/** Bouton carré centré (charte : pas de bouton arrondi). */
function mBtnC_(label, url) {
  return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr><td align="center" style="padding:18px 0 8px">' + mBtn_(label, url) + '</td></tr></table>';
}
