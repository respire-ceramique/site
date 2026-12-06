/** Boutons des mails : liens signés (HMAC). Sans la signature, aucune action. */
function sign_(op, id) {
  var raw = Utilities.computeHmacSha256Signature(op + ':' + id, prop_('SECRET'));
  return Utilities.base64EncodeWebSafe(raw).replace(/=+$/, '').slice(0, 32);
}
function checkSig_(op, id, sig) {
  if (!sig || sign_(op, id) !== sig) throw new Error('Lien invalide ou modifié.');
}
/**
 * Un clic dans le mail ouvre une page de confirmation ; l'action n'a lieu qu'au
 * clic sur son bouton. Ainsi, les antivirus de messagerie qui « visitent » les
 * liens ne déclenchent rien par erreur.
 */
/** Liens des boutons des mails : page de gestion du site, paramètres dans l'ancre (non transmise aux serveurs).
 *  Les anciens liens (script.google.com, ?action=confirm|correct) restent valables. */
function actionUrl_(op, id) {
  return CFG.SITE_URL + '/gestion/action.html#op=' + op + '&id=' + encodeURIComponent(id) + '&sig=' + sign_(op, id);
}
function checkApiKey_(key) {
  // espaces et retours à la ligne ignorés : ils se glissent facilement lors d'un copier-coller
  var expected = String(prop_('API_KEY') || '').trim();
  if (!key || !expected || String(key).trim() !== expected) throw new Error('Clé invalide.');
}
function withLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return fn(); } finally { lock.releaseLock(); }
}
