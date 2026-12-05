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
function actionUrl_(op, id) {
  return webappUrl_() + '?action=' + (op === 'correct' ? 'correct' : 'confirm') +
    '&op=' + op + '&id=' + encodeURIComponent(id) + '&sig=' + sign_(op, id);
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
