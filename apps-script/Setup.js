/**
 * Installation, à lancer UNE fois depuis l'éditeur Apps Script, connecté au compte de Yara.
 * Crée : le dossier Drive « Respire » et ses sous-dossiers, le registre (Google Sheet),
 * les secrets, et les déclencheurs (analyse des dépôts toutes les 10 min, tâches quotidiennes à 9 h).
 * Ré-exécutable sans risque : ne recrée rien de ce qui existe déjà.
 */
function setup() {
  var root = folderIn_(DriveApp.getRootFolder(), CFG.ROOT_FOLDER);
  setProp_('INBOX_ID', folderIn_(root, CFG.INBOX).getId());
  setProp_('ONLINE_ID', folderIn_(root, CFG.ONLINE).getId());
  setProp_('SOLD_ID', folderIn_(root, CFG.SOLD).getId());
  if (!prop_('SHEET_ID')) {
    var ss = SpreadsheetApp.create(CFG.SHEET_NAME);
    DriveApp.getFileById(ss.getId()).moveTo(root);
    setProp_('SHEET_ID', ss.getId());
  }
  Object.keys(SCHEMA).forEach(sheet_);
  if (!prop_('SECRET')) setProp_('SECRET', Utilities.getUuid() + Utilities.getUuid());
  if (!prop_('API_KEY')) setProp_('API_KEY', Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, ''));
  installTriggers_();
  console.log('Installation terminée. Clé à copier dans le secret GitHub RESPIRE_KEY : ' + prop_('API_KEY'));
  console.log('Reste à faire : déployer en application web, puis renseigner WEBAPP_URL, GITHUB_REPO et GITHUB_TOKEN.');
}

function folderIn_(parent, name) {
  var it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}

function installTriggers_() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (['scanJob', 'dailyJob'].indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('scanJob').timeBased().everyMinutes(10).create();
  ScriptApp.newTrigger('dailyJob').timeBased().everyDays(1).atHour(9).inTimezone('Europe/Paris').create();
}
