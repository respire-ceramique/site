/**
 * Onglet « Statistiques » du back-office : ventes, réservations et pièces (les visites viennent du
 * service Cloudflare). Aucune donnée d'acheteur ne sort : ni prénom, ni contact, ni message.
 */

/** Une vente au registre (appelée par « C'est vendu » et « Vendu hors site »). */
function noteVente_(p, nb, canal, resaId) {
  try {
    venteInit_();
    insert_('Ventes', { id: newId_('vente'), pieceId: p.id, nb: nb, prix: Number(p.prix) || 0, le: now_(), canal: canal, resaId: resaId || '' });
  } catch (e) { console.warn('Registre des ventes : ' + e); }  // la vente elle-même ne doit jamais échouer pour ça
}

/** Premier passage : le registre est rempli avec les ventes passées (réservations vendues, puis ventes hors site). */
function venteInit_() {
  if (prop_('VENTES_INIT')) return;
  setProp_('VENTES_INIT', '1');
  var resas = all_('Reservations'), parPiece = {};
  all_('Pieces').forEach(function (p) { parPiece[p.id] = p; });
  var viaSite = {};
  resas.filter(function (r) { return r.statut === 'vendue'; }).forEach(function (r) {
    var p = parPiece[r.pieceId]; if (!p) return;
    var nb = nbResa_(r); viaSite[p.id] = (viaSite[p.id] || 0) + nb;
    insert_('Ventes', { id: newId_('vente'), pieceId: p.id, nb: nb, prix: Number(p.prix) || 0, le: r.closLe || r.creeLe, canal: 'site', resaId: r.id });
  });
  Object.keys(parPiece).forEach(function (id) {
    var p = parPiece[id], reste = (Number(p.vendus) || 0) - (viaSite[id] || 0);
    if (reste > 0) insert_('Ventes', { id: newId_('vente'), pieceId: id, nb: reste, prix: Number(p.prix) || 0, le: p.majLe || p.publieLe || p.creeLe, canal: 'hors-site', resaId: '' });
  });
}

function adminStats(t) {
  checkAdmin_(t);
  venteInit_();
  purgeResasTest_();
  var ms = function (d) { return d ? date_(d).getTime() : null; };
  var pieces = all_('Pieces').filter(function (p) { return ['publiee', 'reservee', 'vendue', 'retiree'].indexOf(p.statut) >= 0 && p.publieLe; })
    .map(function (p) { return { id: p.id, titre: title_(p), type: p.type, statut: p.statut, prix: Number(p.prix) || 0, publieLe: ms(p.publieLe), total: qty_(p), vendus: Number(p.vendus) || 0 }; });
  var ventes = all_('Ventes').map(function (v) { return { pieceId: v.pieceId, nb: Number(v.nb) || 1, prix: Number(v.prix) || 0, le: ms(v.le), canal: v.canal }; });
  var resas = all_('Reservations').map(function (r) { return { pieceId: r.pieceId, nb: nbResa_(r), statut: r.statut, creeLe: ms(r.creeLe), closLe: ms(r.closLe) }; });
  return { maintenant: now_().getTime(), pieces: pieces, ventes: ventes, resas: resas, alertes: all_('Alertes').length };
}


/** Une seule fois : les réservations faites pendant les essais (toutes annulées, avant le 10/12/2026) sortent des stats. */
function purgeResasTest_() {
  if (prop_('PURGE_RESAS_TEST')) return;
  var limite = new Date(2026, 11, 10).getTime();
  all_('Reservations').filter(function (r) { return r.statut === 'annulee' && r.creeLe && date_(r.creeLe).getTime() < limite; })
    .reverse().forEach(function (r) { erase_('Reservations', r); });
  setProp_('PURGE_RESAS_TEST', '1');
}
