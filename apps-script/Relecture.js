/**
 * Relecture des textes en ligne (titres et descriptions des pièces en vente).
 * - Une fois par jour, le workflow GitHub « Relecture » fait relire les textes par Gemini et envoie
 *   ses propositions (action « relecture ») ; le back-office les montre dans « À faire », avec
 *   « Appliquer » ou « Ignorer ».
 * - migrations_() : corrections déjà validées, appliquées une seule fois au passage suivant du catalogue.
 */
var RELECTURE_MAX = 60;

// Relecture du 8 déc. 2026, validée par Cyril. « avant » est remplacé seulement s'il est encore là.
var CORRECTIONS_1 = [
  ['tasse-20261208-143fe', 'nom', 'Tasse Espresso blanc touché mat et texturé', 'Tasse espresso blanche au toucher mat et texturé'],
  ['coupelle-20261206-3c4ae', 'nom', 'Coupelle coquille Saint Jacques porte savon', 'Coupelle coquille Saint-Jacques porte-savon'],
  ['mini-20261206-6eee5', 'nom', 'Les minis vases aux trait jaunes', 'Les mini vases aux traits jaunes'],
  ['mini-20261206-6eee5', 'description', 'Achetés ensemble ou séparément.', 'À acheter ensemble ou séparément.'],
  ['petite-20261206-fa03e', 'nom', 'Petite tasse crayonné', 'Petite tasse crayonnée'],
  ['petite-20261206-fa03e', 'description', 'au touché mat n avec', 'au toucher mat, avec'],
  ['minuscule-20261206-9eecd', 'description', 'Deux tout minuscules vase au bel émail', 'Deux minuscules vases au bel émail'],
  ['minuscule-20261206-9eecd', 'description', 'Vendu ensemble ou séparément.', 'Vendus ensemble ou séparément.'],
  ['tasse-20261206-44be6', 'description', 'peuvent très légèrement variées', 'peuvent très légèrement varier'],
  ['tasse-20261206-17775', 'nom', 'La tasse bleue nuit', 'La tasse bleu nuit'],
  ['deco-20261206-db246', 'nom', 'Déco de Noël - Etoile', 'Déco de Noël - Étoile'],
  ['tasse-20261206-939c4', 'description', 'avec un touché lisse', 'avec un toucher lisse'],
  ['vase-20261206-285ee', 'description', 'une fleur seule ou ou un petit bouquet', 'une fleur seule ou un petit bouquet']
];

function migrations_() {
  if (prop_('MIGR_TEXTES_1')) return;
  withLock_(migrationTextes1_);
}
function migrationTextes1_() {
  if (prop_('MIGR_TEXTES_1')) return;
  var n = 0;
  CORRECTIONS_1.forEach(function (c) { if (remplaceTexte_(c[0], c[1], c[2], c[3])) n++; });
  // espaces et retours à la ligne laissés en fin de texte
  all_('Pieces').forEach(function (p) {
    var d = String(p.description || ''), t = d.replace(/\s+$/, '');
    if (t !== d) update_('Pieces', p, { description: t });
  });
  setProp_('MIGR_TEXTES_1', String(n));
  console.log('Relecture du 8 déc. : ' + n + ' corrections appliquées.');
}

/** Remplace « avant » par « apres » dans un champ (nom ou description) s'il y figure encore. */
function remplaceTexte_(id, champ, avant, apres) {
  if (champ !== 'nom' && champ !== 'description') throw new Error('Champ inconnu.');
  var p = get_('Pieces', id);
  if (!p) return false;
  var v = String(p[champ] || '');
  if (!avant || v.indexOf(avant) < 0) return false;
  var o = {}; o[champ] = v.replace(avant, apres);
  update_('Pieces', p, o);
  return true;
}

/** Empreinte de ce que la relecture regarde : si Yara corrige la fiche, l'alerte de cohérence tombe d'elle-même. */
function empreinte_(p) {
  var t = [p.nom, p.type, p.description, p.prix, qty_(p), p.photos, p.hauteur_mm, p.diametre_mm, p.longueur_mm, p.largeur_mm].join('|'), h = 5381;
  for (var i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

function relectureIgnorees_() { return json_(prop_('RELECTURE_IGN'), []); }
function cleRelecture_(s) { return s.id + '|' + s.champ + '|' + s.avant; }

/** Reçoit les propositions du workflow (remplace les précédentes) : corrections de texte et alertes de cohérence. */
function receiveRelecture_(list, alertes) {
  var ignA = relectureIgnorees_();
  var al = (Array.isArray(alertes) ? alertes : []).filter(function (a) { return a && a.id && a.message && ignA.indexOf('A|' + a.id + '|' + a.message) < 0; })
    .slice(0, RELECTURE_MAX).map(function (a) { var p = get_('Pieces', String(a.id)); return { id: String(a.id), message: String(a.message).slice(0, 300), e: p ? empreinte_(p) : '' }; });
  setProp_('RELECTURE_ALERTES', JSON.stringify(al));
  var ign = relectureIgnorees_();
  var ok = (Array.isArray(list) ? list : []).filter(function (s) {
    return s && s.id && (s.champ === 'nom' || s.champ === 'description') && s.avant && typeof s.apres === 'string' &&
      s.avant !== s.apres && ign.indexOf(cleRelecture_(s)) < 0;
  }).slice(0, RELECTURE_MAX).map(function (s) {
    return { id: String(s.id), champ: s.champ, avant: String(s.avant).slice(0, 200), apres: String(s.apres).slice(0, 200), raison: String(s.raison || '').slice(0, 120) };
  });
  setProp_('RELECTURE', JSON.stringify(ok));
  setProp_('RELECTURE_LE', String(now_().getTime()));
  return ok.length;
}

/** Propositions encore valables pour une pièce (le texte fautif est toujours là), puis alertes de cohérence. */
function fautes_(p) {
  if (p.statut !== 'publiee' && p.statut !== 'reservee') return [];
  var ign = relectureIgnorees_();
  var e = empreinte_(p);
  var al = json_(prop_('RELECTURE_ALERTES'), []).filter(function (a) { return a.id === p.id && (!a.e || a.e === e) && ign.indexOf('A|' + a.id + '|' + a.message) < 0; })
    .map(function (a) { return { alerte: a.message, cle: 'A|' + a.id + '|' + a.message }; });
  return al.concat(json_(prop_('RELECTURE'), []).map(function (s) { s.cle = cleRelecture_(s); return s; }).filter(function (s) {
    return s.id === p.id && String(p[s.champ] || '').indexOf(s.avant) >= 0 && ign.indexOf(s.cle) < 0;
  }));
}

/** « Appliquer » ou « Ignorer » une proposition (cle = pièce|champ|texte fautif). */
function relectureAction_(cle, appliquer) {
  if (/^A\|/.test(String(cle))) {  // alerte de cohérence : « C'est voulu » la fait taire
    var ignA = relectureIgnorees_(); ignA.push(String(cle));
    setProp_('RELECTURE_IGN', JSON.stringify(ignA.slice(-200)));
    return 'D\'accord, ce ne sera plus signalé.';
  }
  var s = json_(prop_('RELECTURE'), []).filter(function (x) { return cleRelecture_(x) === cle; })[0];
  if (!s) throw new Error('Proposition introuvable : recharge la page.');
  var faites = relectureIgnorees_();
  if (faites.indexOf(cle) >= 0) throw new Error('Déjà traité : recharge la page.');
  if (appliquer) {
    if (!remplaceTexte_(s.id, s.champ, s.avant, s.apres)) throw new Error('Le texte a déjà changé : rien à corriger.');
    faites.push(cle);  // une correction qui contient le texte d'origine ne doit pas repartir une 2e fois
    setProp_('RELECTURE_IGN', JSON.stringify(faites.slice(-200)));
    var p = get_('Pieces', s.id);
    if (p) refreshStatut_(p);
    dispatch_('sync');
    return 'Corrigé ; le site se met à jour.';
  }
  var ign = relectureIgnorees_();
  ign.push(cleRelecture_(s));
  setProp_('RELECTURE_IGN', JSON.stringify(ign.slice(-200)));
  return 'Proposition ignorée.';
}
