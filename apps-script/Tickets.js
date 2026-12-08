/**
 * Ticket de caisse photographié dans « Comptes » : la photo est rangée dans le Drive (dossier « Tickets »),
 * le workflow GitHub « Tickets » la fait lire par Gemini (date, magasin, montants par catégorie), puis les
 * dépenses arrivent dans les comptes « à vérifier ». Rien n'est compté sans le « C'est bon » de Yara.
 */
var TICKETS_MAX_ATTENTE = 5;

function ticketsDossier_() {
  var id = prop_('TICKETS_ID');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) { /* supprimé : on le recrée */ } }
  var root = DriveApp.getFolderById(prop_('INBOX_ID')).getParents().next();
  var f = root.createFolder('Tickets de caisse');
  setProp_('TICKETS_ID', f.getId());
  return f;
}

/** Back-office : envoi de la photo (déjà réduite par le navigateur). */
function adminTicket(t, d) {
  checkAdmin_(t);
  d = d || {};
  if (!d.data || !/^image\//.test(String(d.mime))) throw new Error('Envoie une photo du ticket.');
  var bytes = Utilities.base64Decode(String(d.data));
  if (bytes.length > 6 * 1048576) throw new Error('Photo trop lourde.');
  var jour = Utilities.formatDate(now_(), 'Europe/Paris', 'yyyy-MM-dd-HHmm');
  var tkId = newId_('tk');
  var f = ticketsDossier_().createFile(Utilities.newBlob(bytes, d.mime, 'ticket-' + jour + '-' + tkId.slice(-5) + '.jpg'));
  var tk = insert_('Tickets', { id: tkId, fichierId: f.getId(), statut: 'attente', creeLe: now_(), resultat: '', erreur: '' });
  dispatch_('ticket');
  return { id: tk.id, msg: 'Ticket envoyé : il est en cours de lecture (une minute environ).' };
}

/** GitHub : tickets à lire, avec leur photo. */
function ticketsAttente_() {
  return all_('Tickets').filter(function (k) { return k.statut === 'attente'; }).slice(0, TICKETS_MAX_ATTENTE).map(function (k) {
    var f = DriveApp.getFileById(k.fichierId);
    return { id: k.id, mime: f.getMimeType(), data: Utilities.base64Encode(f.getBlob().getBytes()) };
  });
}

/** GitHub : résultat de la lecture. r = { date, magasin, lignes: [{ libelle, categorie, montant }], total } ou { erreur }. */
function ticketResultat_(id, r) {
  r = r || {};
  return withLock_(function () {
    var k = get_('Tickets', String(id));
    if (!k || k.statut !== 'attente') return 0;
    var lignes = (Array.isArray(r.lignes) ? r.lignes : []).map(function (l) {
      return { libelle: clean_(l.libelle, 120), categorie: COMPTES_CATEGORIES.depense.indexOf(l.categorie) >= 0 ? l.categorie : 'Autre', montant: montant_(l.montant) };
    }).filter(function (l) { return l.montant > 0 && l.montant < 100000; });
    if (r.erreur || !lignes.length) {
      update_('Tickets', k, { statut: 'erreur', erreur: clean_(r.erreur || 'Aucun montant lisible sur la photo.', 200), resultat: JSON.stringify(r).slice(0, 4000) });
      return 0;
    }
    var jour = /^\d{4}-\d{2}-\d{2}$/.test(String(r.date)) ? new Date(r.date + 'T12:00:00') : date_(k.creeLe);
    var magasin = clean_(r.magasin, 60), somme = lignes.reduce(function (n, l) { return n + l.montant; }, 0), total = montant_(r.total);
    var ecart = total > 0 && Math.abs(total - somme) > 0.05 ? ' · total du ticket ' + String(total).replace('.', ',') + ' €, à contrôler' : '';
    var doublon = ticketDoublon_(k.id, r, total || somme);
    if (doublon) ecart += ' · DOUBLON possible : déjà scanné le ' + Utilities.formatDate(date_(doublon.creeLe), 'Europe/Paris', 'dd/MM/yyyy');
    lignes.forEach(function (l) {
      insert_('Compta', { id: newId_('cpt'), sens: 'depense', date: jour, libelle: l.libelle || magasin || 'Ticket de caisse', categorie: l.categorie,
        montant: l.montant, pieceId: '', nb: 1, venteId: '', statut: 'a_verifier', note: 'Ticket' + (magasin ? ' ' + magasin : '') + ecart,
        creeLe: now_(), majLe: now_(), justificatif: k.fichierId });
    });
    update_('Tickets', k, { statut: 'fait', resultat: JSON.stringify(r).slice(0, 4000) });
    return lignes.length;
  });
}

/** Ticket déjà scanné ? Même numéro (et même magasin), ou même magasin + même date + même total. */
function ticketDoublon_(id, r, total) {
  var norme = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, ''); };
  var mag = norme(r.magasin), num = norme(r.numero), date = String(r.date || '');
  return all_('Tickets').filter(function (k) { return k.id !== id && k.statut === 'fait'; }).filter(function (k) {
    var p = json_(k.resultat, {}), pm = norme(p.magasin), pn = norme(p.numero);
    var memeMag = !mag || !pm || mag === pm || mag.indexOf(pm) >= 0 || pm.indexOf(mag) >= 0;
    if (num && pn && num === pn && memeMag) return true;
    var pt = montant_(p.total) || (p.lignes || []).reduce(function (n, l) { return n + (montant_(l.montant) || 0); }, 0);
    return memeMag && mag && date && String(p.date || '') === date && Math.abs(pt - total) < 0.05;
  })[0] || null;
}

/** Pour l'onglet Comptes : tickets en cours de lecture et tickets illisibles (récents). */
function ticketsEtat_() {
  var limite = now_().getTime() - 3 * 864e5;
  return all_('Tickets').filter(function (k) { return k.statut === 'attente' || (k.statut === 'erreur' && date_(k.creeLe).getTime() > limite); })
    .map(function (k) { return { id: k.id, statut: k.statut, erreur: k.erreur || '', fichierId: k.fichierId, creeLe: date_(k.creeLe).getTime() }; });
}

/** « Saisir à la main » sur un ticket illisible : il disparaît de la liste. */
function adminTicketOublier(t, id) {
  checkAdmin_(t);
  var k = get_('Tickets', String(id));
  if (k) update_('Tickets', k, { statut: 'abandonne' });
  return 'D\'accord.';
}

/** Back-office : la photo du ticket d'une ligne de comptes (affichée en bas du volet). */
function adminJustificatif(t, cptId) {
  checkAdmin_(t);
  var c = get_('Compta', String(cptId));
  if (!c || !c.justificatif) throw new Error('Pas de photo pour cette ligne.');
  var f = DriveApp.getFileById(c.justificatif), ok = false, ps = f.getParents();
  while (ps.hasNext()) if (ps.next().getId() === prop_('TICKETS_ID')) ok = true;
  if (!ok) throw new Error('Photo introuvable.');
  return 'data:' + f.getMimeType() + ';base64,' + Utilities.base64Encode(f.getBlob().getBytes());
}

/** « Supprimer le ticket » : ses dépenses, sa ligne dans « Tickets » et sa photo (mise à la corbeille du Drive). */
function adminTicketSupprimer(t, url) {
  checkAdmin_(t);
  var fid = (String(url || '').match(/\/d\/([\w-]+)/) || [])[1] || String(url || '');
  if (!/^[\w-]{10,}$/.test(fid) && !/^f\d+$/.test(fid)) throw new Error('Ticket inconnu.');
  return withLock_(function () {
    var lignes = all_('Compta').filter(function (c) { return c.justificatif === fid; });
    lignes.slice().reverse().forEach(function (c) { erase_('Compta', c); });
    all_('Tickets').filter(function (k) { return k.fichierId === fid; }).forEach(function (k) { update_('Tickets', k, { statut: 'supprime' }); });
    try {
      var f = DriveApp.getFileById(fid), ok = false, ps = f.getParents();
      while (ps.hasNext()) if (ps.next().getId() === prop_('TICKETS_ID')) ok = true;
      if (ok) f.setTrashed(true);
    } catch (e) { console.warn('Photo du ticket : ' + e); }
    return 'Ticket supprimé (' + lignes.length + ' dépense' + (lignes.length > 1 ? 's' : '') + ' et sa photo).';
  });
}
