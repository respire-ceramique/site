/** Registre (Google Sheet) : une feuille par table, une ligne par enregistrement. */
var SCHEMA = {
  Pieces: ['id', 'dossierId', 'type', 'statut', 'nbFichiers', 'vuLe', 'hauteur_mm', 'diametre_mm',
    'longueur_mm', 'largeur_mm', 'prix', 'description', 'photos', 'photosMesure', 'analyse',
    'creeLe', 'analyseLe', 'publieLe', 'majLe', 'nom', 'consignes', 'quantite', 'vendus', 'videos'],
  Reservations: ['id', 'pieceId', 'prenom', 'contact', 'message', 'creeLe', 'statut',
    'derniereRelance', 'nbRelances', 'closLe', 'nb'],
  Alertes: ['id', 'pieceId', 'email', 'creeLe'],
  // Inscrits à la prochaine fournée (statut : actif | desinscrit)
  Abonnes: ['id', 'email', 'creeLe', 'statut', 'source', 'desinscritLe'],
  // Registre des ventes (statistiques, futur livre des recettes) : canal = site | hors-site
  Ventes: ['id', 'pieceId', 'nb', 'prix', 'le', 'canal', 'resaId'],
  // Comptes : recettes (dont ventes du site, « a_verifier » puis « ok ») et dépenses
  Compta: ['id', 'sens', 'date', 'libelle', 'categorie', 'montant', 'pieceId', 'nb', 'venteId', 'statut', 'note', 'creeLe', 'majLe', 'justificatif', 'acheteur', 'pieceIds', 'autres', 'paiement', 'canal', 'evenement', 'importId', 'prixPieces'],
  // Tickets de caisse photographiés (statut : attente | fait | erreur | abandonne)
  Tickets: ['id', 'fichierId', 'statut', 'creeLe', 'resultat', 'erreur'],
  // Todo et Post-it du back-office (genre : todo | postit)
  Notes: ['id', 'genre', 'titre', 'texte', 'items', 'couleur', 'epingle', 'statut', 'priorite', 'echeance',
    'creeLe', 'majLe', 'faitLe']
};
// Statuts d'une pièce : depot -> analyse -> proposee -> publiee <-> reservee -> vendue (visible, pastille « vendue ») -> retiree (ou retiree directement)

var HEADERS_OK_ = {};

function sheet_(name) {
  var ss = SpreadsheetApp.openById(prop_('SHEET_ID'));
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, SCHEMA[name].length).setValues([SCHEMA[name]]);
  } else if (!HEADERS_OK_[name]) {  // colonnes ajoutées au schéma après coup : on complète l'en-tête
    var n = SCHEMA[name].length;
    if (sh.getLastColumn() < n || sh.getRange(1, n).getValue() !== SCHEMA[name][n - 1]) sh.getRange(1, 1, 1, n).setValues([SCHEMA[name]]);
  }
  HEADERS_OK_[name] = true;
  return sh;
}

/** Valeur écrite : texte forcé pour ce que Sheets convertirait (téléphones, dates ISO). */
function cell_(v) {
  if (v === undefined || v === null) return '';
  if (v instanceof Date) return "'" + v.toISOString();
  if (typeof v === 'object') return JSON.stringify(v);
  if (typeof v === 'string' && /^[+=\-@0-9]/.test(v)) return "'" + v;
  return v;
}

function all_(name) {
  var cols = SCHEMA[name];
  var values = sheet_(name).getDataRange().getValues();
  var out = [];
  for (var i = 1; i < values.length; i++) {
    var o = { _row: i + 1 };
    cols.forEach(function (c, j) { o[c] = values[i][j]; });
    if (o.id !== '') out.push(o);
  }
  return out;
}

function find_(name, pred) { return all_(name).filter(pred)[0] || null; }
function get_(name, id) { return find_(name, function (o) { return o.id === id; }); }

function insert_(name, obj) {
  sheet_(name).appendRow(SCHEMA[name].map(function (c) { return cell_(obj[c]); }));
  return obj;
}

function update_(name, obj, patch) {
  Object.keys(patch).forEach(function (k) { obj[k] = patch[k]; });
  if (name === 'Pieces') obj.majLe = now_();
  var row = SCHEMA[name].map(function (c) { return cell_(obj[c]); });
  sheet_(name).getRange(obj._row, 1, 1, row.length).setValues([row]);
  return obj;
}

/** Efface une ligne sans décaler les autres (les numéros de ligne restent valides). */
function erase_(name, obj) {
  var n = SCHEMA[name].length;
  sheet_(name).getRange(obj._row, 1, 1, n).setValues([SCHEMA[name].map(function () { return ''; })]);
}

function json_(v, dflt) {
  if (v === '' || v === null || v === undefined) return dflt;
  if (typeof v === 'object') return v;  // déjà décodé (objet tout juste mis à jour)
  try { return JSON.parse(v); } catch (e) { return dflt; }
}
function date_(v) { return v instanceof Date ? v : (v ? new Date(v) : null); }
function daysSince_(v) { var d = date_(v); return d ? (now_() - d) / 86400000 : Infinity; }
