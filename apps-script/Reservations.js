/** Réservations, alertes « Me prévenir », relances et purge. */

function clean_(v, max) { return String(v || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max); }
function isEmail_(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v); }
function isPhone_(v) { return /^[+0-9][0-9 .\-]{7,18}$/.test(v); }

/** Remet à zéro la limite de réservations par heure (tests, ou après un pic légitime). */
function resetReserveLimit_() { CacheService.getScriptCache().remove('reserve_count'); }

/** Formulaire « Je la veux » du site. */
function reserve_(d) {
  if (d.website) return { ok: true };  // champ piège rempli : robot, on ignore en silence
  var prenom = clean_(d.prenom, 60), contact = clean_(d.contact, 120), message = clean_(d.message, 1500);
  var nb = Math.floor(Number(d.nb || 1));
  if (!prenom) return { ok: false, code: 'champ', error: 'Merci d\'indiquer votre prénom.' };
  if (!isEmail_(contact) && !isPhone_(contact)) return { ok: false, code: 'champ', error: 'Merci d\'indiquer un e-mail ou un téléphone valide.' };
  if (!(nb >= 1 && nb <= 50)) return { ok: false, code: 'champ', error: 'Merci d\'indiquer un nombre d\'exemplaires valide.' };

  var cache = CacheService.getScriptCache();
  var count = Number(cache.get('reserve_count') || 0);
  if (count >= CFG.RESERVE_PER_HOUR) return { ok: false, code: 'limite', error: 'Trop de demandes en ce moment, réessayez un peu plus tard.' };

  var res = withLock_(function () {
    var p = get_('Pieces', d.pieceId);
    if (!p || (p.statut !== 'publiee' && p.statut !== 'reservee')) return { ok: false, code: 'indisponible', error: 'Cette pièce n\'est plus disponible.' };
    var resas = all_('Reservations'), s = stock_(p, resas);
    if (s.dispo <= 0) return { ok: false, code: 'deja_reservee', error: s.total > 1 ? 'Quelqu\'un vient de réserver le dernier exemplaire.' : 'Quelqu\'un vient de la réserver.' };
    if (nb > s.dispo) return { ok: false, code: 'quantite', dispo: s.dispo, error: s.dispo > 1 ? 'Il ne reste que ' + s.dispo + ' exemplaires disponibles.' : 'Il ne reste qu\'un exemplaire disponible.' };
    var r = insert_('Reservations', { id: newId_('r'), pieceId: p.id, prenom: prenom, contact: contact,
      message: message, creeLe: now_(), statut: 'ouverte', nbRelances: 0, nb: nb });
    resas.push(r);
    refreshStatut_(p, resas);
    return { ok: true, piece: p, resa: r, dispo: s.dispo - nb };
  });
  if (!res.ok) return res;
  cache.put('reserve_count', String(count + 1), 3600);
  sendReservationMail_(res.piece, res.resa, false);
  dispatch_('sync');
  return { ok: true, dispo: res.dispo, resa: res.resa.id };
}

/** Formulaire de contact du site : un mail à Yara, rien n'est conservé. */
function contact_(d) {
  if (d.website) return { ok: true };  // champ piège rempli : robot, on ignore en silence
  var prenom = clean_(d.prenom, 60), contact = clean_(d.contact, 120);
  var message = String(d.message || '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ' ').trim().slice(0, 3000);
  if (!prenom) return { ok: false, code: 'champ', error: 'Merci d\'indiquer votre prénom.' };
  if (!isEmail_(contact) && !isPhone_(contact)) return { ok: false, code: 'champ', error: 'Merci d\'indiquer un e-mail ou un téléphone valide.' };
  if (message.length < 2) return { ok: false, code: 'champ', error: 'Votre message est vide.' };
  var cache = CacheService.getScriptCache();
  var count = Number(cache.get('contact_count') || 0);
  if (count >= CFG.CONTACT_PER_HOUR) return { ok: false, code: 'limite', error: 'Trop de messages en ce moment, réessayez un peu plus tard.' };
  cache.put('contact_count', String(count + 1), 3600);
  sendContactMail_(prenom, contact, message);
  return { ok: true };
}

/** Bouton « Me prévenir si elle se libère ». */
function notify_(d) {
  if (d.website) return { ok: true };
  var email = clean_(d.email, 120).toLowerCase();
  if (!isEmail_(email)) return { ok: false, code: 'champ', error: 'Merci d\'indiquer un e-mail valide.' };
  return withLock_(function () {
    var p = get_('Pieces', d.pieceId);
    if (!p || p.statut === 'vendue' || p.statut === 'retiree') return { ok: false, code: 'indisponible', error: 'Cette pièce n\'est plus disponible.' };
    var dup = find_('Alertes', function (a) { return a.pieceId === p.id && a.email === email; });
    if (!dup) insert_('Alertes', { id: newId_('a'), pieceId: p.id, email: email, creeLe: now_() });
    return { ok: true };
  });
}

/** Bouton « Annuler la réservation » : la pièce redevient disponible, on prévient les personnes en attente. */
/** notifyBuyer : prévenir l'acheteur par mail (s'il a laissé un e-mail). */
function cancel_(resaId, notifyBuyer) {
  var out = withLock_(function () {
    var r = get_('Reservations', resaId);
    if (!r) throw new Error('Réservation inconnue.');
    if (r.statut !== 'ouverte') return { msg: 'Cette réservation est déjà close (' + r.statut + ').' };
    var p = get_('Pieces', r.pieceId);
    var avant = p ? stock_(p).dispo : 0;
    update_('Reservations', r, { statut: 'annulee', closLe: now_() });
    var alerts = [];
    if (p) refreshStatut_(p);
    if (p && avant === 0 && p.statut === 'publiee') {
      alerts = all_('Alertes').filter(function (a) { return a.pieceId === p.id; });
      alerts.forEach(function (a) { erase_('Alertes', a); });  // e-mail supprimé une fois utilisé
    }
    var reste = p ? stock_(p).dispo : 0;
    var msg = qty_(p || {}) > 1 ? 'Réservation annulée : ' + reste + ' exemplaire(s) disponible(s).' : 'Réservation annulée : la pièce est de nouveau disponible.';
    var buyer = notifyBuyer && isEmail_(r.contact) ? r : null;
    return { msg: msg + (buyer ? ' ' + r.prenom + ' a été prévenu(e) par mail.' : '') + (alerts.length ? ' ' + alerts.length + ' personne(s) en attente prévenue(s).' : ''), piece: p, alerts: alerts, buyer: buyer };
  });
  if (out.buyer && out.piece) sendCancelMail_(out.piece, out.buyer);
  if (out.piece) {
    out.alerts.forEach(function (a) { sendAvailableMail_(out.piece, a.email); });
    dispatch_('sync');
  }
  return out.msg;
}

/** Bouton « Vendue » : la pièce reste sur le site avec la pastille « vendue », et son dossier passe dans « Vendues ». */
function sold_(resaId) {
  return withLock_(function () {
    var r = get_('Reservations', resaId);
    if (!r) throw new Error('Réservation inconnue.');
    var p = get_('Pieces', r.pieceId);
    if (r.statut === 'vendue' || (p && p.statut === 'vendue')) return 'Déjà notée comme vendue.';
    if (r.statut !== 'ouverte') throw new Error('Cette réservation a été annulée : la pièce n\'est pas réservée par cette personne.');
    update_('Reservations', r, { statut: 'vendue', closLe: now_() });
    var nb = nbResa_(r), total = qty_(p), vendus = Math.min(total, (Number(p.vendus) || 0) + nb);
    update_('Pieces', p, { vendus: vendus });
    noteVente_(p, nb, 'site', r.id);
    if (vendus < total) {
      refreshStatut_(p);
      dispatch_('sync');
      return 'Bravo ! ' + (nb > 1 ? nb + ' exemplaires notés comme vendus' : 'Exemplaire noté comme vendu') + ' (' + vendus + ' sur ' + total + '). Il en reste ' + stock_(p).dispo + ' disponible(s) sur le site.';
    }
    markSold_(p, 'vendue');
    try { DriveApp.getFolderById(p.dossierId).moveTo(DriveApp.getFolderById(prop_('SOLD_ID'))); } catch (e) { console.warn(e); }
    return 'Bravo ! ' + (total > 1 ? (nb > 1 ? 'Les derniers exemplaires sont vendus. ' : 'Le dernier exemplaire est vendu. ') : 'La pièce est notée comme vendue. ') + 'Elle reste sur le site avec la pastille « vendue ». Pour l\'enlever : « Retirer du site » dans ton back-office.';
  });
}

/** Déclencheur quotidien : relances, purge des données personnelles. */
function dailyJob() {
  var toRemind = withLock_(function () {
    var list = [];
    all_('Reservations').forEach(function (r) {
      if (r.statut !== 'ouverte') return;
      if (daysSince_(r.creeLe) >= CFG.REMIND_DAYS && daysSince_(r.derniereRelance) >= CFG.REMIND_DAYS - 0.1) {
        update_('Reservations', r, { derniereRelance: now_(), nbRelances: Number(r.nbRelances || 0) + 1 });
        list.push(r);
      }
    });
    // Purge : réservations closes depuis plus de PURGE_MONTHS mois
    all_('Reservations').forEach(function (r) {
      if (r.statut !== 'ouverte' && daysSince_(r.closLe) > CFG.PURGE_MONTHS * 30.5) erase_('Reservations', r);
    });
    return list;
  });
  toRemind.forEach(function (r) {
    var p = get_('Pieces', r.pieceId);
    if (p) sendReservationMail_(p, r, true);
  });
}
