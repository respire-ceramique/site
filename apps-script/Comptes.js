/**
 * Onglet « Comptes » du back-office : recettes et dépenses de l'atelier.
 * - Recettes du site : créées toutes seules à chaque vente (registre « Ventes »), « à vérifier » :
 *   Yara confirme ou ajuste le montant (prix négocié, remise…).
 * - Saisie à la main : une pièce vendue ailleurs, le total d'un marché, une dépense (terre, émail…).
 */
var COMPTES_CATEGORIES = {
  recette: ['Vente', 'Marché', 'Commande', 'Atelier / cours', 'Autre'],
  depense: ['Terre', 'Émail', 'Engobe', 'Matériel', 'Cuisson', 'Emballage', 'Communication', 'Marché / stand', 'Transport', 'Frais bancaires', 'Autre']
};
// Recette : comment elle a été payée, par quel canal (facultatifs). « Lydia », « Paylib » : rangés dans Virement.
var COMPTES_PAIEMENTS = ['Espèces', 'Carte', 'Virement', 'Chèque', 'Offert'];
var COMPTES_CANAUX = ['Site', 'Marché', 'Vente privée', 'Commande', 'Instagram', 'SMS / WhatsApp', 'Atelier'];
function choix_(v, liste) { v = String(v || '').trim(); return liste.indexOf(v) >= 0 ? v : ''; }

function montant_(v) {
  var n = Math.round(Number(String(v == null ? '' : v).replace(',', '.').replace(/[^\d.\-]/g, '')) * 100) / 100;
  return isFinite(n) ? n : NaN;
}

/** Chaque vente du registre a sa ligne de recette (créée « à vérifier » la première fois qu'on ouvre les comptes). */
function comptesSync_() {
  venteInit_();
  var deja = {};
  all_('Compta').forEach(function (c) { if (c.venteId) deja[c.venteId] = true; });
  var pieces = {};
  all_('Pieces').forEach(function (p) { pieces[p.id] = p; });
  all_('Ventes').forEach(function (v) {
    if (deja[v.id]) return;
    var p = pieces[v.pieceId], nb = Number(v.nb) || 1;
    insert_('Compta', { id: newId_('cpt'), sens: 'recette', date: v.le || now_(), libelle: (p ? title_(p) : 'Pièce') + (nb > 1 ? ' (' + nb + ' ex.)' : ''),
      categorie: v.canal === 'hors-site' ? 'Vente' : 'Vente', montant: (Number(v.prix) || 0) * nb, pieceId: v.pieceId, nb: nb, venteId: v.id,
      statut: 'a_verifier', note: v.canal === 'hors-site' ? 'Vendue hors site' : 'Réservée sur le site', canal: v.canal === 'hors-site' ? '' : 'Site', creeLe: now_(), majLe: now_() });
  });
}

function ligneCompte_(c) {
  return { id: c.id, sens: c.sens, date: c.date ? date_(c.date).getTime() : null, libelle: c.libelle || '', categorie: c.categorie || '',
    montant: Number(c.montant) || 0, pieceId: c.pieceId || '', pieceIds: String(c.pieceIds || c.pieceId || '').split(',').filter(String), acheteur: c.acheteur || '', autres: json_(c.autres, []), paiement: c.paiement || '', canal: c.canal || '', evenement: c.evenement || '', prixPieces: json_(c.prixPieces, {}), nb: Number(c.nb) || 1, auto: !!c.venteId, statut: c.statut || 'ok', note: c.note || '', creeLe: c.creeLe ? date_(c.creeLe).getTime() : 0,
    justificatif: c.justificatif ? 'https://drive.google.com/file/d/' + c.justificatif + '/view' : '' };
}

/** Les lignes d'une année (par défaut l'année en cours), plus tout ce qui reste à valider (et les autres lignes de ces tickets),
 *  et la liste des années qui ont des lignes : l'historique importé ne ralentit pas l'ouverture des comptes. */
function adminComptes(t, an) {
  checkAdmin_(t);
  withLock_(comptesSync_);
  var pieces = all_('Pieces').filter(function (p) { return ['publiee', 'reservee', 'vendue'].indexOf(p.statut) >= 0; })
    .map(function (p) { return { id: p.id, titre: title_(p), prix: Number(p.prix) || null, statut: p.statut }; });
  var annee = function (ms) { return Number(Utilities.formatDate(new Date(ms), 'Europe/Paris', 'yyyy')); };
  var maintenant = now_().getTime(), anCourant = annee(maintenant);
  an = Number(an) || anCourant;
  var toutes = all_('Compta').filter(function (c) { return c.statut !== 'annulee'; }).map(ligneCompte_);
  var ans = {}, tk = {};
  ans[anCourant] = 1;
  toutes.forEach(function (l) {
    if (l.date) l.an = annee(l.date), ans[l.an] = 1;
    if (l.statut === 'a_verifier' && l.justificatif) tk[l.justificatif] = 1;
  });
  var lignes = toutes.filter(function (l) { return l.an === an || l.statut === 'a_verifier' || (l.justificatif && tk[l.justificatif]); });
  lignes.forEach(function (l) { delete l.an; });
  var evts = {};
  toutes.forEach(function (l) { if (l.evenement) evts[l.evenement] = Math.max(evts[l.evenement] || 0, l.date || 0); });
  return { evenements: Object.keys(evts).sort(function (x, y) { return evts[y] - evts[x]; }).slice(0, 40), paiements: COMPTES_PAIEMENTS, canaux: COMPTES_CANAUX, an: an, ans: Object.keys(ans).map(Number).sort(function (x, y) { return y - x; }), lignes: lignes, categories: COMPTES_CATEGORIES, pieces: pieces, tickets: ticketsEtat_(), maintenant: maintenant };
}

/** Ajout ou modification d'une ligne (d.id absent = nouvelle ligne). Une ligne vérifiée passe « ok ». */
function adminCompteSave(t, d) {
  checkAdmin_(t);
  d = d || {};
  var sens = d.sens === 'depense' ? 'depense' : 'recette';
  var m = montant_(d.montant);
  if (!(m > 0)) throw new Error('Indique un montant (en euros, plus grand que zéro).');
  if (m > 100000) throw new Error('Montant trop grand : vérifie la saisie.');
  var jour = d.date ? new Date(String(d.date) + 'T12:00:00') : now_();
  if (isNaN(jour.getTime())) throw new Error('Date invalide.');
  var cat = COMPTES_CATEGORIES[sens].indexOf(d.categorie) >= 0 ? d.categorie : 'Autre';
  // une vente peut regrouper plusieurs pièces (même acheteur) : une seule ligne, avec la liste des pièces
  var ids = (Array.isArray(d.pieceIds) ? d.pieceIds : d.pieceId ? [d.pieceId] : []).map(String).filter(String).slice(0, 40);
  var ps = sens === 'recette' ? ids.map(function (id) { return get_('Pieces', id); }).filter(Boolean) : [];
  var p = ps[0] || null;
  // pièces vendues qui ne sont pas sur le site (nom + prix), dans la même recette
  var autres = sens === 'recette' ? (Array.isArray(d.autres) ? d.autres : []).slice(0, 30).map(function (x) {
    return { t: clean_(x && x.t, 80), p: Math.max(0, montant_(x && x.p) || 0) };
  }).filter(function (x) { return x.t; }) : [];
  var lib = clean_(d.libelle, 120) || ps.map(function (x) { return title_(x); }).concat(autres.map(function (x) { return x.t; })).join(' + ').slice(0, 120);
  if (!lib) throw new Error('Ajoute un libellé (ex. « Terre blanche 10 kg » ou « Marché de Noël »).');
  return withLock_(function () {
    var o = { sens: sens, date: jour, libelle: lib, categorie: cat, montant: m, pieceId: p ? p.id : '', pieceIds: ps.map(function (x) { return x.id; }).join(','),
      nb: ps.length + autres.length > 1 ? ps.length + autres.length : Math.max(1, Math.floor(Number(d.nb)) || 1), autres: autres.length ? autres : '',
      acheteur: sens === 'recette' ? clean_(d.acheteur, 80) : '', note: clean_(d.note, 300), statut: 'ok', majLe: now_(),
      paiement: sens === 'recette' ? choix_(d.paiement, COMPTES_PAIEMENTS) : '', canal: sens === 'recette' ? choix_(d.canal, COMPTES_CANAUX) : '',
      evenement: sens === 'recette' ? clean_(d.evenement, 100) : '', prixPieces: '' };
    // prix réellement payé pour chaque pièce cochée (remise commerciale) ; vide si ce sont les prix du site
    if (ps.length && d.prixPieces && typeof d.prixPieces === 'object') {
      var pp = {}, diff = false;
      ps.forEach(function (x) { var v = montant_(d.prixPieces[x.id]); if (v >= 0) { pp[x.id] = v; if (v !== (Number(x.prix) || 0)) diff = true; } });
      if (diff) o.prixPieces = pp;
    }
    if (d.id) {
      var c = get_('Compta', String(d.id));
      if (!c) throw new Error('Ligne introuvable : recharge la page.');
      if (c.venteId) { o.sens = 'recette'; o.pieceId = c.pieceId; o.pieceIds = c.pieceIds || c.pieceId; o.nb = c.nb; }  // vente du site : seuls montant, date, libellé, note changent
      if (c.statut === 'a_verifier') o.statut = 'a_verifier';  // corriger n'est pas valider : la ligne reste dans « À valider »
      update_('Compta', c, o);
      return c.statut === 'a_verifier' ? 'Enregistré : reste à valider avec « C\'est bon ».' : 'Enregistré.';
    }
    o.id = newId_('cpt'); o.creeLe = now_(); o.venteId = '';
    insert_('Compta', o);
    return sens === 'depense' ? 'Dépense notée.' : 'Recette notée.';
  });
}

/** « C'est bon » sur une recette du site à vérifier, avec le montant éventuellement ajusté. */
/** Remettre une ligne validée « à valider » (un doute après coup), ou l'inverse. */
function adminCompteStatut(t, id, aValider) {
  checkAdmin_(t);
  return withLock_(function () {
    var c = get_('Compta', String(id));
    if (!c) throw new Error('Ligne introuvable : recharge la page.');
    update_('Compta', c, { statut: aValider ? 'a_verifier' : 'ok', majLe: now_() });
    return aValider ? 'Remise dans « À valider ».' : 'Validé.';
  });
}

/** « Tout est bon » : plusieurs lignes validées en un seul appel (au lieu d'un aller-retour par ligne). */
function adminCompteOkPlusieurs(t, items) {
  checkAdmin_(t);
  if (!Array.isArray(items) || !items.length) throw new Error('Rien à valider.');
  return withLock_(function () {
    var n = 0;
    items.slice(0, 500).forEach(function (x) {
      var c = get_('Compta', String(x && x.id)); if (!c) return;
      var m = x.montant == null || x.montant === '' ? Number(c.montant) : montant_(x.montant);
      if (!(m >= 0)) return;
      update_('Compta', c, { montant: m, statut: 'ok', majLe: now_() }); n++;
    });
    return n + ' ligne' + (n > 1 ? 's validées.' : ' validée.');
  });
}

function adminCompteOk(t, id, montant) {
  checkAdmin_(t);
  return withLock_(function () {
    var c = get_('Compta', String(id));
    if (!c) throw new Error('Ligne introuvable : recharge la page.');
    var m = montant == null || montant === '' ? Number(c.montant) : montant_(montant);
    if (!(m >= 0)) throw new Error('Montant invalide.');
    var avant = Number(c.montant);
    update_('Compta', c, { montant: m, statut: 'ok', majLe: now_() });
    return m === avant ? 'Validé.' : 'Montant corrigé : ' + String(m).replace('.', ',') + ' €.';
  });
}

function adminCompteDelete(t, id) {
  checkAdmin_(t);
  return withLock_(function () {
    var c = get_('Compta', String(id));
    if (!c) return 'Déjà supprimée.';
    if (c.venteId) update_('Compta', c, { statut: 'annulee', majLe: now_() });  // gardée cachée : sinon la vente la recréerait
    else erase_('Compta', c);
    return 'Ligne supprimée.';
  });
}

/**
 * « Répartir » : une ligne (ou une nouvelle saisie) partagée entre plusieurs catégories.
 * d = { id?, sens, date, libelle, note, parts: [{ categorie, montant, libelle? }] } ; la 1re part reprend la ligne
 * existante, les autres deviennent de nouvelles lignes (même date, même ticket, même note).
 */
function adminCompteRepartir(t, d) {
  checkAdmin_(t);
  d = d || {};
  var parts = (Array.isArray(d.parts) ? d.parts : []).map(function (x) { return { categorie: String(x.categorie || ''), montant: montant_(x.montant), libelle: clean_(x.libelle, 120) }; });
  if (parts.length < 2) throw new Error('Il faut au moins deux catégories pour répartir.');
  if (parts.some(function (x) { return !(x.montant > 0); })) throw new Error('Chaque part doit avoir un montant plus grand que zéro.');
  return withLock_(function () {
    var c = d.id ? get_('Compta', String(d.id)) : null;
    if (d.id && !c) throw new Error('Ligne introuvable : recharge la page.');
    if (c && c.venteId) throw new Error('Une vente du site ne se répartit pas.');
    var sens = c ? c.sens : (d.sens === 'depense' ? 'depense' : 'recette');
    var cats = COMPTES_CATEGORIES[sens];
    var jour = d.date ? new Date(String(d.date) + 'T12:00:00') : (c ? date_(c.date) : now_());
    if (isNaN(jour.getTime())) throw new Error('Date invalide.');
    var lib = clean_(d.libelle, 120) || (c && c.libelle) || '';
    if (!lib && parts.some(function (x) { return !x.libelle; })) throw new Error('Ajoute un libellé.');
    var note = d.note != null ? clean_(d.note, 300) : (c ? c.note : '');
    var base = { sens: sens, date: jour, note: note, statut: c && c.statut === 'a_verifier' ? 'a_verifier' : 'ok', majLe: now_(), pieceId: '', nb: 1, venteId: '', justificatif: c ? c.justificatif || '' : '' };
    parts.forEach(function (x, i) {
      var o = Object.assign({}, base, { libelle: x.libelle || lib, categorie: cats.indexOf(x.categorie) >= 0 ? x.categorie : 'Autre', montant: x.montant });
      if (i === 0 && c) update_('Compta', c, o);
      else { o.id = newId_('cpt'); o.creeLe = c && c.creeLe ? new Date(date_(c.creeLe).getTime() + i) : now_(); insert_('Compta', o); }  // juste après la ligne d'origine
    });
    return 'Réparti en ' + parts.length + ' lignes.';
  });
}

/** Import d'un historique (préparé à partir du suivi Excel et de SumUp) : une ligne par élément.
 *  Chaque ligne porte un importId : relancer l'import ne crée pas de doublon.
 *  Pas d'appel depuis le web : l'import passe par IMPORT_HISTORIQUE (fichier ImportHistorique.js poussé
 *  avec clasp, jamais dans le dépôt Git car il contient des noms de clients), lu par la tâche des 10 minutes. */
function importCompta_(lignes) {
  if (!Array.isArray(lignes) || !lignes.length) throw new Error('Fichier vide.');
  if (lignes.length > 2000) throw new Error('Trop de lignes dans un seul fichier.');
  return withLock_(function () {
    var deja = {};
    all_('Compta').forEach(function (c) { if (c.importId) deja[c.importId] = true; });
    var n = 0, doublons = 0, refus = [];
    lignes.forEach(function (d, i) {
      var id = clean_(d && d.importId, 80);
      if (!id) { refus.push(i + 1); return; }
      if (deja[id]) { doublons++; return; }
      var sens = d.sens === 'depense' ? 'depense' : 'recette';
      var m = montant_(d.montant), jour = new Date(String(d.date) + 'T12:00:00');
      if (!(m >= 0) || isNaN(jour.getTime()) || !clean_(d.libelle, 120)) { refus.push(i + 1); return; }
      insert_('Compta', { id: newId_('cpt'), sens: sens, date: jour, libelle: clean_(d.libelle, 120),
        categorie: COMPTES_CATEGORIES[sens].indexOf(d.categorie) >= 0 ? d.categorie : 'Autre', montant: m, pieceId: '', nb: Math.max(1, Math.floor(Number(d.nb)) || 1),
        venteId: '', statut: d.statut === 'a_verifier' ? 'a_verifier' : 'ok', note: clean_(d.note, 300), acheteur: sens === 'recette' ? clean_(d.acheteur, 80) : '',
        paiement: sens === 'recette' ? choix_(d.paiement, COMPTES_PAIEMENTS) : '', canal: sens === 'recette' ? choix_(d.canal, COMPTES_CANAUX) : '',
        evenement: sens === 'recette' ? clean_(d.evenement, 100) : '', importId: id, creeLe: now_(), majLe: now_() });
      deja[id] = true; n++;
    });
    return n + ' ligne' + (n > 1 ? 's' : '') + ' importée' + (n > 1 ? 's' : '') + (doublons ? ', ' + doublons + ' déjà présente' + (doublons > 1 ? 's' : '') : '') +
      (refus.length ? ', ' + refus.length + ' refusée' + (refus.length > 1 ? 's' : '') + ' (lignes ' + refus.slice(0, 10).join(', ') + ')' : '') + '.';
  });
}

function importHistoriqueEnAttente_() {
  if (typeof IMPORT_HISTORIQUE === 'undefined' || !IMPORT_HISTORIQUE || !IMPORT_HISTORIQUE.id) return '';
  if (prop_('IMPORT_HIST_FAIT') === IMPORT_HISTORIQUE.id) return '';
  var m = importCompta_(IMPORT_HISTORIQUE.lignes);
  setProp_('IMPORT_HIST_FAIT', IMPORT_HISTORIQUE.id);
  setProp_('IMPORT_HIST_RESULTAT', IMPORT_HISTORIQUE.id + ' : ' + m);
  console.log('Import historique ' + IMPORT_HISTORIQUE.id + ' : ' + m);
  return m;
}

/** Libellé lisible d'un encaissement SumUp sans détail : l'événement (sans sa date), sinon le canal. */
function libelleEncaissement_(evenement, canal) {
  var ev = String(evenement || '').replace(/,\s*\d{1,2}\/\d{1,2}\/\d{2,4}\s*$/, '').trim();
  return ev || (canal === 'Vente privée' ? 'Vente privée' : 'Vente');
}
/** Une fois : les lignes importées « Paiement carte » prennent le nom de leur événement (demande de Cyril, 20/12/2026). */
function migrerLibellesHistorique_() {
  if (prop_('MIGR_LIBELLES_HIST')) return;
  var n = withLock_(function () {
    var k = 0;
    all_('Compta').forEach(function (c) {
      if (String(c.importId || '').indexOf('hist:') === 0 && c.libelle === 'Paiement carte') {
        update_('Compta', c, { libelle: libelleEncaissement_(c.evenement, c.canal), majLe: now_() }); k++;
      }
    });
    return k;
  });
  setProp_('MIGR_LIBELLES_HIST', String(n));
}
