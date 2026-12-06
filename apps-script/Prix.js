/** Prix suggérés côté back-office, d'après la grille (Grille.js, copie de config/pricing.yaml). */

function gridType_(type) {
  var t = String(type || '').normalize('NFC').toLowerCase();
  return (GRILLE.alias || {})[t] || t;
}

/** Boutons de prix d'un type : [{ label, prix }] (prix unique, ou un bouton par taille). */
function choixPrix_(type) {
  var r = GRILLE.types[gridType_(type)];
  if (!r) return [];
  if (r.prix) return [{ label: 'Prix unique', prix: Number(r.prix) }];
  var noms = r.tailles || [];
  var out = r.paliers.map(function (pl, i) { return { label: noms[i] || ('jusqu\'à ' + pl[0] / 10 + ' cm'), prix: Number(pl[1]) }; });
  out.push({ label: noms[r.paliers.length] || 'Au-delà', prix: Number(r.au_dela) });
  return out;
}

/** Prix suggéré d'après le type et les dimensions de la pièce ; null si incalculable. */
function prixSuggere_(type, p) {
  var r = GRILLE.types[gridType_(type)];
  if (!r) return null;
  if (r.prix) return Number(r.prix);
  var dims = { hauteur_mm: Number(p.hauteur_mm) || null, diametre_mm: Number(p.diametre_mm) || null,
    longueur_mm: Number(p.longueur_mm) || null, largeur_mm: Number(p.largeur_mm) || null };
  var d = r.dimension === 'plus_grande' ? Math.max(0, dims.hauteur_mm, dims.diametre_mm, dims.longueur_mm, dims.largeur_mm) || null
    : dims[r.dimension] || (r.dimension === 'diametre_mm' ? dims.longueur_mm : r.dimension === 'longueur_mm' ? dims.diametre_mm : null);
  if (!d) return null;
  for (var i = 0; i < r.paliers.length; i++) if (d <= r.paliers[i][0]) return Number(r.paliers[i][1]);
  return Number(r.au_dela);
}

/** Après un changement de type ou de dimensions : alertes périmées retirées, prix calculé s'il manquait. */
function rafraichirAnalyse_(p) {
  var a = json_(p.analyse, {}), patch = {};
  var avantTxt = JSON.stringify(a.alertes || []);
  a.alertes = (a.alertes || []).filter(function (x) {
    if (/^Gemini voit plutôt/.test(x)) return gridType_(a.type_suggere) !== gridType_(p.type);
    if (/^Prix non calculé/.test(x)) return !(Number(p.prix) > 0) && prixSuggere_(p.type, p) === null;
    return true;
  }).map(function (x) {  // raison à jour (l'ancienne citait parfois un type mal lu dans le nom du dossier)
    if (!/^Prix non calculé/.test(x)) return x;
    return choixPrix_(p.type).length ? 'Prix non calculé : dimensions manquantes. Choisis une taille avec les boutons de prix de « Corriger ».'
      : 'Prix non calculé : type « ' + p.type + ' » absent de la grille, prix à saisir.';
  });
  if (!(Number(p.prix) > 0)) {
    var s = prixSuggere_(p.type, p);
    if (s) { patch.prix = s; a.prix_explication = 'grille, d\'après le type et les dimensions'; }
  }
  if (JSON.stringify(a.alertes) !== avantTxt || patch.prix) { patch.analyse = a; update_('Pieces', p, patch); }
}

/** À lancer une fois depuis l'éditeur : remet d'aplomb les pièces « à valider » (type corrigé après analyse). */
function rafraichirAValider() {
  var n = 0;
  withLock_(function () {
    all_('Pieces').forEach(function (p) {
      if (p.statut !== 'proposee') return;
      var avant = JSON.stringify([p.prix, p.analyse]);
      rafraichirAnalyse_(p);
      if (JSON.stringify([p.prix, p.analyse]) !== avant) n++;
    });
  });
  return n + ' pièce(s) remise(s) à jour.';
}
