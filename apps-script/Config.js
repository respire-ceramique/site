/**
 * Respire : automatisation sur le compte Google de Yara.
 * Réglages. Les secrets sont dans les « Propriétés du script » (jamais dans le code) :
 *   SHEET_ID, INBOX_ID, ONLINE_ID, SOLD_ID   : créés par setup()
 *   SECRET    : signe les boutons des mails (créé par setup())
 *   API_KEY   : clé partagée avec GitHub Actions (créée par setup())
 *   GITHUB_TOKEN : jeton à portée limitée au dépôt (seul secret à saisir à la main)
 *   GITHUB_REPO, WEBAPP_URL : facultatifs, remplacent les valeurs de CFG
 *   ADMIN_EMAIL  : adresse de Yara (yara@respire-ceramique.fr) : reçoit les mails de gestion,
 *                  et sert d'adresse de réponse aux mails envoyés aux visiteurs (par défaut : le compte Google)
 */
var CFG = {
  ROOT_FOLDER: 'Respire',
  INBOX: 'À publier',
  ONLINE: 'En ligne',
  SOLD: 'Vendues',
  SHEET_NAME: 'Respire – registre',
  SITE_URL: 'https://respire-ceramique.fr',
  // Valeurs publiques (non secrètes) ; une propriété du script du même nom les remplace.
  GITHUB_REPO: 'respire-ceramique/site',
  WEBAPP_URL: 'https://script.google.com/macros/s/AKfycbx5sY3tkEifk12lhe20Ggt-56_XnTZKuY0uX73SysPTlxPI9wpe9SapVWY0AAiyYSI/exec',
  SENDER_NAME: 'Respire',
  STABLE_MINUTES: 10,      // dossier inchangé depuis N minutes => dépôt terminé
  MIN_PHOTOS: 1,           // une pièce sans photo de mesure reste publiable (dimensions saisies à la main)
  REMIND_DAYS: 7,          // relance à J+7 puis chaque semaine
  RESERVE_PER_HOUR: 5,
  CONTACT_PER_HOUR: 10,    // garde-fou contre les messages en rafale (formulaire de contact)     // garde-fou contre les réservations en rafale
  PURGE_MONTHS: 12,        // A_VALIDER : durée de conservation des données d'acheteurs
  ANALYSE_RETRY_MINUTES: 60
};

function prop_(k) { return PropertiesService.getScriptProperties().getProperty(k); }
function setProp_(k, v) { PropertiesService.getScriptProperties().setProperty(k, v); }
function now_() { return new Date(); }
function adminEmail_() { return prop_('ADMIN_EMAIL') || Session.getEffectiveUser().getEmail(); }
function webappUrl_() { return prop_('WEBAPP_URL') || CFG.WEBAPP_URL || ScriptApp.getService().getUrl(); }
function githubRepo_() { return prop_('GITHUB_REPO') || CFG.GITHUB_REPO; }
function newId_(prefix) {
  var d = Utilities.formatDate(now_(), 'Europe/Paris', 'yyyyMMdd');
  return (prefix ? slug_(prefix) + '-' : '') + d + '-' + Utilities.getUuid().replace(/-/g, '').slice(0, 5);
}
function slug_(s) {
  return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'piece';
}
