/* Back-office de Yara : page statique du site, données et actions via Apps Script (jeton signé dans l'ancre #t=…).
   Menu latéral, accueil « Aujourd'hui », écrans par sujet, mode d'emploi intégré (planche du 7 déc. 2026). */
(function () {
  // un autre lien ouvert dans le même onglet ne change que l'ancre : on recharge pour l'appliquer
  window.addEventListener("hashchange", function () { location.reload(); });
  var T = decodeURIComponent((location.hash.match(/[#&]t=([^&]+)/) || [])[1] || ""), D = null, view = "jour", filtre = "toutes", query = "";
  var LIB = { publiee: "en vente", reservee: "réservée", vendue: "vendue", proposee: "à valider" };
  var FILTRES = [["toutes", "Toutes"], ["publiee", "En vente"], ["reservee", "Réservées"], ["vendue", "Vendues"]];
  var ICO = {
    jour: '<path d="M3 11 12 4l9 7v9H5z"/>', resa: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    valider: '<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/>',
    pieces: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>',
    depots: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>', guide: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.7M12 17h.01"/>',
    site: '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>'
  };
  function svg(k) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICO[k] + "</svg>"; }

  function e(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function $(id) { return document.getElementById(id); }
  function toast(m, err) { var x = $("toast"); x.textContent = m; x.className = "toast" + (err ? " err" : ""); x.style.display = "block"; clearTimeout(x._t); x._t = setTimeout(function () { x.style.display = "none"; }, 5000); }
  // Appels vers Apps Script (le « moteur » du site), comme les réservations du site public
  function run(fn, args, ok, ko) {
    ko = ko || function (er) { toast(er.message, true); };
    fetch(window.RESPIRE.api, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action: "rpc", fn: fn, args: args }) })
      .then(function (r) { return r.json(); })
      .then(function (r) { if (r.ok) ok(r.result); else ko(new Error(r.error || "Erreur inconnue.")); },
            function () { ko(new Error("Connexion impossible : vérifie ta connexion internet et réessaie.")); });
  }
  function splashOff() { var s = $("splash"); if (s) { s.classList.add("gone"); setTimeout(function () { s.remove(); }, 400); } }
  function load() {
    run("adminData", [T], function (d) { D = d; draw(); splashOff(); }, function (er) {
      if ($("splash")) { $("splash-msg").innerHTML = "L'atelier n'a pas pu s'ouvrir.<div class=err>" + e(er.message) + "</div>"; return; }
      toast(er.message, true);
    });
  }
  function stock(p) { return p.total < 2 ? "" : " · " + p.total + " ex. : " + p.dispo + " dispo, " + p.reserves + " réservé(s), " + p.vendus + " vendu(s)"; }
  function btn(op, id, label, cls, confirm) { return '<button class="' + (cls || "b2") + '" data-op="' + op + '" data-id="' + e(id) + '" data-label="' + e(label) + '"' + (confirm ? ' data-confirm="' + e(confirm) + '"' : "") + ">" + e(label) + "</button>"; }
  function photo(p) { return p.photo ? '<img src="' + p.photo + '" alt="">' : '<img alt="">'; }
  // « vers 21 h 50 » (heure estimée) ; « d'une minute à l'autre » si l'estimation est déjà passée
  function heure(t) { var d = new Date(t); return d.getHours() + " h " + ("0" + d.getMinutes()).slice(-2); }
  function vers(t, now) {
    if (!t) return "";
    var min = Math.round((t - now) / 60000);
    if (min <= 1) return "d'une minute à l'autre";
    return "vers " + heure(t) + " (dans " + (min < 60 ? min + " min" : "environ " + Math.round(min / 60) + " h") + ")";
  }
  function quand(j) { return j < 1 ? "aujourd'hui" : j < 2 ? "hier" : "il y a " + j + " jours"; }
  function depuis(t, now) { var m = Math.round((now - t) / 60000); return m < 1 ? "à l'instant" : m < 60 ? "il y a " + m + " min" : m < 1440 ? "à " + heure(t) : (m < 2880 ? "hier" : "il y a " + Math.floor(m / 1440) + " jours"); }
  function edit(p, label) { return '<button class="b2" data-edit="' + e(p.id) + '">' + (label || "Corriger") + "</button>"; }
  function lower(t) { return /^[A-ZÀ-Ý][a-zà-ÿ]/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t; }
  var JOURS = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"], MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

  /* ---------- Menu ---------- */
  function drawNav() {
    var items = [
      ["jour", "Aujourd'hui", ""], ["resa", "Réservations", D.reservations.length, true], ["valider", "À valider", D.aValider.length, true],
      ["pieces", "Mes pièces", D.enLigne.length], ["depots", "Dépôts", D.enCours.length], null, ["guide", "Mode d'emploi", ""]
    ];
    $("nav").innerHTML = items.map(function (x) {
      if (!x) return "<hr>";
      return '<button type="button" data-view="' + x[0] + '" class="' + (view === x[0] ? "on" : "") + '"' + (view === x[0] ? ' aria-current="page"' : "") + ">" + svg(x[0]) + e(x[1]) +
        (x[2] ? '<span class="n' + (x[3] ? "" : " soft") + '">' + x[2] + "</span>" : "") + "</button>";
    }).join("") + '<a href="' + e(D.site) + '" target="_blank" rel="noopener">' + svg("site") + "Voir le site</a>";
    $("veille").innerHTML = D.lastScan ? "<i></i>Dépôts surveillés · " + depuis(D.lastScan, D.maintenant) : "";
  }
  function hello(titre, sous) {
    return '<div class="hello"><div><h1>' + titre + "</h1>" + (sous ? "<p>" + sous + "</p>" : "") + "</div>" +
      '<div class="addbar"><span class="plus" aria-hidden="true">+</span><button type="button" class="lbl" id="add">Ajouter une pièce…</button>' +
      '<button type="button" class="src" data-add="photos">Google Photos</button><button type="button" class="src" data-add="pc">Ordinateur</button></div></div>';
  }

  /* ---------- Lignes réutilisées ---------- */
  function resaLine(r) {
    var p = r.piece;
    return '<div class="ln">' + photo(p) + '<div class="txt"><div class="t1">' + e(r.prenom) + " a eu un coup de cœur pour <em>" + e(lower(p.titre)) + "</em></div>" +
      '<div class="t2">' + e(r.contact) + " · " + quand(r.jours) + (r.relances ? " · " + r.relances + " rappel" + (r.relances > 1 ? "s" : "") + " envoyé" + (r.relances > 1 ? "s" : "") : "") +
      (r.message ? " · « " + e(r.message.length > 70 ? r.message.slice(0, 70) + "…" : r.message) + " »" : "") + "</div></div>" +
      (r.jours >= 7 ? '<span class="pill late">J+' + r.jours + "</span>" : "") +
      '<a class="b1" href="' + e(r.repondre) + '" target="_blank" rel="noopener">' + (r.email ? "Répondre" : "Envoyer un SMS") + "</a>" +
      '<details class="more"><summary aria-label="Autres actions pour la réservation de ' + e(r.prenom) + '">⋯</summary><div class="menu">' +
      '<button data-copy="' + e(r.contact) + '">Copier ' + (r.email ? "l'adresse" : "le numéro") + "</button>" +
      btn("sold", r.id, "C'est vendu", "") + btn("cancel", r.id, "Annuler la réservation", "no") +
      (r.email ? '<label><input type="checkbox" data-notify="' + e(r.id) + '" checked> prévenir ' + e(r.prenom) + " par mail</label>" : "") +
      "</div></details></div>";
  }
  function validerLine(p) {
    var prix = p.prix ? '<span class="prix">' + p.prix + " €</span>" : "";
    var chips = !p.prix && p.choix && p.choix.length ? '<div class="chips">' + p.choix.map(function (c) { return btn("price", p.id + "@" + c.prix, c.label + " · " + c.prix + " €", "chip", "publier à " + c.prix + " €"); }).join("") + "</div>" : "";
    var t2 = p.prix ? e([p.dims, p.description ? "texte prêt" : "texte à écrire"].join(" · ")) : '<span class="warn2">' + (p.choix && p.choix.length ? "Mesure impossible : choisis une taille" : "Prix à saisir") + "</span>";
    return '<div class="ln">' + photo(p) + '<div class="txt"><div class="t1">' + e(p.titre) + '</div><div class="t2' + (p.prix ? "" : " warn2") + '">' + t2 + "</div>" + chips + "</div>" + prix +
      (p.prix ? btn("publish", p.id, "Publier", "b1") : "") + edit(p, "Voir") + "</div>";
  }

  /* ---------- Écrans ---------- */
  function vJour() {
    var now = new Date(D.maintenant), n = D.reservations.length, v = D.aValider.length;
    var sous = "Bonjour Yara" + (n || v ? " · " + [n ? n + " réservation" + (n > 1 ? "s" : "") : "", v ? v + " pièce" + (v > 1 ? "s" : "") + " à valider" : ""].filter(Boolean).join(" et ") : " · rien d'urgent, tout est à jour");
    var vieilles = D.reservations.filter(function (r) { return r.jours >= 7; }), recentes = D.reservations.filter(function (r) { return r.jours < 7; });
    var todo = "";
    if (vieilles.length) todo += '<div class="lab late">En attente depuis longtemps · ' + vieilles.length + "</div>" + vieilles.map(resaLine).join("");
    if (recentes.length) todo += '<div class="lab">Réservations récentes · ' + recentes.length + "</div>" + recentes.map(resaLine).join("");
    if (v) todo += '<div class="lab">À valider · ' + v + "</div>" + D.aValider.slice(0, 5).map(validerLine).join("") + (v > 5 ? '<p><button class="lnk b2" data-view="valider">Voir les ' + v + " pièces à valider</button></p>" : "");
    if (!todo) todo = '<p class="empty">Rien à faire pour l\'instant. Profite de l\'atelier !</p>';
    var dep = D.enCours.length ? D.enCours.map(depLine).join("") : '<p class="empty">Aucun dépôt en cours.</p>';
    var news = D.activite.length ? D.activite.map(function (a) { return "<div><b>" + e(a.qui) + "</b> " + e(a.quoi) + ' <span class="q">· ' + depuis(a.t, D.maintenant) + "</span></div>"; }).join("") : '<div class="q">Pas de nouvelles cette semaine.</div>';
    var L = D.liens || {};
    return hello(JOURS[now.getDay()] + " " + now.getDate() + " " + MOIS[now.getMonth()], sous) +
      '<div class="cards">' +
      '<section class="card tall"><div class="card-h"><h2>À faire<span class="sub">les plus urgentes d\'abord</span></h2></div>' + todo + "</section>" +
      '<section class="card"><div class="card-h"><h2>Dépôts en cours<span class="sub">ce qui arrive</span></h2><button class="lnk" data-view="depots">Tout voir ›</button></div>' + dep + "</section>" +
      '<section class="card"><div class="card-h"><h2>La boutique</h2><button class="lnk" data-view="pieces">Mes pièces ›</button></div>' +
      '<div class="stats"><div><b>' + D.stats.enVente + "</b><span>en vente</span></div><div><b>" + D.stats.reservees + "</b><span>réservation" + (D.stats.reservees > 1 ? "s" : "") + " en cours</span></div><div><b>" + D.stats.vendusMois + "</b><span>vendue" + (D.stats.vendusMois > 1 ? "s" : "") + " ce mois-ci</span></div></div>" +
      '<div class="lab">Dernières nouvelles</div><div class="news">' + news + "</div></section>" +
      '<section class="card"><h2>Raccourcis</h2><div class="shortcuts">' +
      '<a href="' + e(L.mail) + '" target="_blank" rel="noopener">Boîte Respire</a>' + (L.drive ? '<a href="' + e(L.drive) + '" target="_blank" rel="noopener">Dossier Drive</a>' : "") +
      '<a href="' + e(L.instagram) + '" target="_blank" rel="noopener">Instagram</a><a href="' + e(D.site) + '" target="_blank" rel="noopener">Le site</a></div></section>' +
      "</div>";
  }
  function depLine(p) {
    var files = [p.nImg + " photo" + (p.nImg > 1 ? "s" : ""), p.nVid ? p.nVid + " vidéo" + (p.nVid > 1 ? "s" : "") : ""].filter(Boolean).join(" · ");
    var etape = p.statut === "depot" ? 1 : 2, eta, note;
    if (p.statut === "depot") { eta = p.analyse ? "mail " + vers(p.mail, p.maintenant) : "en attente d'une photo"; note = p.bouge ? "Des fichiers arrivent encore…" : files + " · le dossier doit rester 10 min sans bouger"; }
    else { eta = "mail " + vers(p.mail, p.maintenant); note = "Analyse en cours" + (p.lot > 1 ? " (" + p.lot + " pièces ensemble)" : ""); }
    return '<div class="dep"><div class="dep-h"><b>' + e(p.dossier || p.id) + "</b><span>" + e(eta) + "</span></div>" +
      '<div class="steps"><span class="on"></span><span class="' + (etape > 1 ? "on" : "") + '"></span><span></span></div>' +
      '<div class="steps-l"><span>Déposé</span><span>Analyse</span><span>Mail « à valider »</span></div>' +
      '<div class="dep-f"><span>' + e(note) + "</span>" + (p.statut === "depot" && p.nImg ? btn("analyse", p.id, "Analyser maintenant", "b2") : "") + "</div></div>";
  }
  function vResa() {
    return hello("Réservations", D.reservations.length ? "Les plus anciennes d'abord. Réponds, puis « C'est vendu » ou « Annuler » dans le menu ⋯." : "") +
      '<section class="card">' + (D.reservations.length ? D.reservations.map(resaLine).join("") : '<p class="empty">Aucune réservation en cours.</p>') + "</section>";
  }
  function vValider() {
    var h = D.aValider.length ? D.aValider.map(function (p) {
      return '<div class="it">' + photo(p) + "<div><h3>" + e(p.titre) + '</h3><div class="meta">' + e(p.dims) + (p.prix ? " · " + p.prix + " €" : p.choix && p.choix.length ? " · prix à choisir" : " · prix à saisir") + (p.total > 1 ? " · " + p.total + " exemplaires" : "") + "</div>" +
        (!p.prix && p.choix && p.choix.length ? '<div class="chips" style="display:flex;gap:6px;flex-wrap:wrap;margin:6px 0">' + p.choix.map(function (c) { return btn("price", p.id + "@" + c.prix, "Publier à " + c.prix + " € (" + c.label + ")", "chip"); }).join("") + "</div>" : "") +
        '<div class="msg">' + e(p.description || "(pas de texte)") + "</div>" +
        p.alertes.map(function (a) { return '<div class="warn">' + e(a) + "</div>"; }).join("") +
        '<div class="acts">' + (p.prix ? btn("publish", p.id, "Publier à " + p.prix + " €", "go") : "") + edit(p) + btn("reanalyse", p.id, "Réanalyser") + "</div></div></div>";
    }).join("") : '<p class="empty">Rien à valider.</p>';
    return hello("À valider", D.aValider.length ? "Rien ne part en ligne sans ton clic." : "") + '<div class="listing">' + h + "</div>";
  }
  function piecesHtml(liste) {
    return liste.length ? liste.map(function (p) {
      var on = p.statut !== "vendue";
      return '<div class="it">' + photo(p) + "<div><h3>" + e(p.titre) + '<span class="tag t-' + p.statut + '">' + LIB[p.statut] + "</span></h3>" +
        '<div class="meta">' + e(p.dims) + (p.prix ? " · " + p.prix + " €" : "") + e(stock(p)) + "</div>" +
        '<div class="acts">' + edit(p) + (on && p.dispo > 0 ? btn("offline", p.id, p.total > 1 ? "Vendu hors site (1 ex.)" : "Vendu hors site") : "") +
        btn("retire", p.id, "Retirer du site", "no") + "</div></div></div>";
    }).join("") : '<p class="empty">Aucune pièce dans cette catégorie.</p>';
  }
  function vPieces() {
    var liste = D.enLigne.filter(function (p) { return filtre === "toutes" || p.statut === filtre; });
    var h = '<div class="filters">' + FILTRES.map(function (f) {
      var n = f[0] === "toutes" ? D.enLigne.length : D.enLigne.filter(function (p) { return p.statut === f[0]; }).length;
      return '<button class="' + (filtre === f[0] ? "on" : "") + '" data-filtre="' + f[0] + '">' + f[1] + " (" + n + ")</button>";
    }).join("") + "</div>";
    return hello("Mes pièces", "Tout ce qui est sur le site, des pièces en vente aux pièces vendues.") + h + '<div class="listing">' + piecesHtml(liste) + "</div>";
  }
  function vDepots() {
    return hello("Dépôts", "Après ton dépôt : 10 minutes sans changement dans le dossier, quelques minutes d'analyse, puis le mail « à valider ». Fini plus tôt ? « Analyser maintenant ».") +
      '<section class="card">' + (D.enCours.length ? D.enCours.map(depLine).join("") : '<p class="empty">Aucun dépôt en cours. Dépose un dossier dans « À publier » sur ton Drive.</p>') + "</section>";
  }
  function vGuide() {
    return '<div class="hello"><div><h1>Mode d\'emploi</h1><p>Toujours à jour. <a href="../guide.pdf" target="_blank" rel="noopener">Version imprimable (PDF)</a></p></div></div>' +
      '<iframe class="guide-frame" src="guide.html" title="Mode d\'emploi du site Respire"></iframe>';
  }
  function vRecherche() {
    var q = query.toLowerCase();
    var pcs = D.enLigne.concat(D.aValider).filter(function (p) { return (p.titre + " " + p.type + " " + (p.description || "")).toLowerCase().indexOf(q) >= 0; });
    var rs = D.reservations.filter(function (r) { return (r.prenom + " " + r.contact + " " + r.piece.titre).toLowerCase().indexOf(q) >= 0; });
    return hello("Recherche", "« " + e(query) + " » · " + (pcs.length + rs.length) + " résultat" + (pcs.length + rs.length > 1 ? "s" : "")) +
      (rs.length ? '<section class="card" style="margin-bottom:18px"><div class="lab" style="margin-top:0">Réservations</div>' + rs.map(resaLine).join("") + "</section>" : "") +
      '<div class="listing">' + (pcs.length ? piecesHtml(pcs) : rs.length ? "" : '<p class="empty">Aucun résultat.</p>') + "</div>";
  }
  function draw() {
    drawNav();
    var V = { jour: vJour, resa: vResa, valider: vValider, pieces: vPieces, depots: vDepots, guide: vGuide, recherche: vRecherche };
    $("m").innerHTML = (V[view] || vJour)();
    document.title = "Respire · " + ({ jour: "aujourd'hui", resa: "réservations", valider: "à valider", pieces: "mes pièces", depots: "dépôts", guide: "mode d'emploi", recherche: "recherche" }[view] || "back-office");
  }
  function go(v) { view = v; if (v !== "recherche") { query = ""; $("q").value = ""; } closePanel(); draw(); window.scrollTo(0, 0); }

  /* ---------- Panneau latéral ---------- */
  function openPanel(html) { $("panel").innerHTML = html; document.body.classList.add("open"); $("panel").setAttribute("aria-hidden", "false"); }
  function closePanel() { document.body.classList.remove("open"); $("panel").setAttribute("aria-hidden", "true"); }
  function field(name, label, val, extra) { return "<div><label for=f_" + name + ">" + label + "</label><input id=f_" + name + ' name="' + name + '" value="' + e(val) + '" ' + (extra || "") + "></div>"; }
  function form(p, isNew) {
    return '<header><h2>' + (isNew ? "Ajouter une pièce" : "Corriger · " + e(p.nom || p.type)) + '</h2><button class="x" data-close aria-label="Fermer">×</button></header>' +
      '<form id="pf" onsubmit="return false">' +
      field("nom", "Titre affiché sur le site", p.nom, 'placeholder="ex. Vase bleu nuit"') +
      '<div class="row">' + field("type", "Type (pour le tri)", p.type, 'placeholder="vase, bol, tasse…"') + field("prix", "Prix (€)", p.prix, 'inputmode="decimal"') + "</div>" +
      '<div class="choix" id="choix">' + choixHtml(p.choix) + "</div>" +
      '<div class="row">' + field("quantite", "Exemplaires", p.quantite || 1, 'inputmode="numeric"') + "<div></div></div>" +
      '<div class="row">' + field("hauteur_cm", "Hauteur (cm)", p.hauteur_cm, 'inputmode="decimal"') + field("diametre_cm", "Diamètre (cm)", p.diametre_cm, 'inputmode="decimal"') + "</div>" +
      '<div class="row">' + field("longueur_cm", "Longueur (cm)", p.longueur_cm, 'inputmode="decimal"') + field("largeur_cm", "Largeur (cm)", p.largeur_cm, 'inputmode="decimal"') + "</div>" +
      '<label for="f_description">Texte</label><textarea id="f_description" name="description" rows="4">' + e(p.description) + "</textarea>" +
      (isNew
        ? '<label for="f_photos">Photos</label><div class="pick"><input id="f_photos" type="file" accept="image/*" multiple><button type="button" id="gphotos">Choisir dans Google Photos</button></div><p class="hint" id="pickhint">La première photo est la principale. Jusqu\'à 12 photos et 3 vidéos (vidéos : depuis Google Photos) ; clique sur une miniature pour la retirer.</p><div class="ph" id="prev"></div>'
        : '<label>Photos publiées (cochées)</label><div class="ph">' + p.photos.map(function (f) { return '<label><input type="checkbox" name="photo" value="' + e(f.id) + '"' + (f.garde ? " checked" : "") + '><img src="' + f.src + '" alt=""></label>'; }).join("") + "</div>" +
          (p.videos && p.videos.length ? '<label>Vidéos publiées (cochées)</label><div class="ph">' + p.videos.map(function (f) { return '<label><input type="checkbox" name="video" value="' + e(f.id) + '"' + (f.garde ? " checked" : "") + '>' + (f.src ? '<img src="' + f.src + '" alt="">' : '<span class="noimg">vidéo</span>') + '<span class="vtag">vidéo</span></label>'; }).join("") + "</div>" : "")) +
      '<div class="save">' +
      (isNew ? '<button class="go" data-create="1">Ajouter et publier</button><button data-create="0">Ajouter sans publier</button>'
             : (p.statut === "proposee" ? '<button class="go" data-save="1">Enregistrer et publier</button><button data-save="0">Enregistrer</button>' : '<button class="go" data-save="0">Enregistrer</button>')) +
      "</div></form>";
  }
  // Boutons de prix de la grille (un clic remplit le prix, utile quand la mesure manque)
  function choixHtml(c) {
    return c && c.length ? '<span class="hint">Grille :</span> ' + c.map(function (x) { return '<button type="button" data-prix="' + x.prix + '">' + e(x.label) + " · " + x.prix + " €</button>"; }).join("") : "";
  }
  function values() {
    var f = $("pf"), d = {};
    ["nom", "type", "prix", "quantite", "hauteur_cm", "diametre_cm", "longueur_cm", "largeur_cm", "description"].forEach(function (k) { d[k] = f[k].value; });
    d.photos = [].slice.call(f.querySelectorAll('input[name="photo"]:checked')).map(function (x) { return x.value; });
    if (f.querySelector('input[name="video"]')) d.videos = [].slice.call(f.querySelectorAll('input[name="video"]:checked')).map(function (x) { return x.value; });
    return d;
  }
  // Photos choisies : réduites dans le navigateur (2000 px) avant l'envoi
  var picked = [], pickedVideos = [];
  function shrink(file) {
    return new Promise(function (ok, ko) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var k = Math.min(1, 2000 / Math.max(img.width, img.height)), c = document.createElement("canvas");
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        ok(c.toDataURL("image/jpeg", 0.88));
      };
      img.onerror = function () { ko(new Error("Photo illisible : " + file.name)); };
      img.src = url;
    });
  }

  /* ---------- Clics ---------- */
  function addPicked(urls) {
    picked = picked.concat(urls).slice(0, 12);
    drawPicked();
  }
  function drawPicked() {
    $("prev").innerHTML = picked.map(function (u, i) { return '<label data-unpick="' + i + '" title="Retirer"><img src="' + u + '" alt="" style="opacity:1;border-color:var(--b)"></label>'; }).join("") +
      pickedVideos.map(function (v, i) { return '<label data-unvid="' + i + '" title="Retirer">' + (v.poster ? '<img src="' + v.poster + '" alt="" style="opacity:1;border-color:var(--b)">' : '<span class="noimg">vidéo</span>') + '<span class="vtag">vidéo</span></label>'; }).join("");
  }
  document.addEventListener("change", function (ev) {
    if (ev.target.id !== "f_photos") return;
    var files = [].slice.call(ev.target.files).slice(0, 12);
    Promise.all(files.map(shrink)).then(function (urls) { addPicked(urls); ev.target.value = ""; }, function (er) { toast(er.message, true); });
  });
  // Google Photos : onglet du sélecteur officiel, puis on interroge le serveur jusqu'à ce que Yara ait fini
  var gpTimer = null;
  function googlePhotos(btn) {
    var win = window.open("about:blank", "_blank");  // ouvert tout de suite, sinon le navigateur bloque l'onglet
    var reset = function () {
      clearTimeout(gpTimer); btn.disabled = false; btn.textContent = "Choisir dans Google Photos";
      if ($("pickhint")) $("pickhint").textContent = "La première photo est la principale. Jusqu'à 12 photos et 3 vidéos (vidéos : depuis Google Photos) ; clique sur une miniature pour la retirer.";
    };
    btn.disabled = true; btn.textContent = "Ouverture de Google Photos…";
    run("adminPhotosStart", [T], function (s) {
      if (win) win.location.href = s.uri; else { $("pickhint").innerHTML = 'Onglet bloqué : <a href="' + e(s.uri) + '" target="_blank">ouvrir Google Photos</a>'; }
      btn.textContent = "Choisis tes photos (ou vidéos) dans Google Photos, puis clique « OK »… (une vidéo met un peu plus de temps à arriver)";
      var started = Date.now();
      (function poll() {
        gpTimer = setTimeout(function () {
          if (!$("gphotos")) return;  // panneau fermé
          if (Date.now() - started > 20 * 60000) { reset(); toast("Sélection Google Photos abandonnée.", true); return; }
          run("adminPhotosPoll", [T, s.id], function (r) {
            if (!r.done) { poll(); return; }
            reset();
            pickedVideos = pickedVideos.concat(r.videos || []).slice(0, 3);
            addPicked(r.photos);
            var nv = (r.videos || []).length;
            toast(r.photos.length || nv ? r.photos.length + " photo(s)" + (nv ? " et " + nv + " vidéo(s)" : "") + " ajoutée(s) depuis Google Photos." : "Rien n'a été choisi.", !(r.photos.length || nv));
          }, function (er) { reset(); toast(er.message, true); });
        }, 3000);
      })();
    }, function (er) { if (win) win.close(); reset(); toast(er.message, true); });
  }
  document.addEventListener("keydown", function (ev) { if (ev.key === "Escape") closePanel(); });
  document.addEventListener("input", function (ev) {
    if (ev.target.id !== "q") return;
    query = ev.target.value.trim();
    if (query.length >= 2) { view = "recherche"; draw(); } else if (view === "recherche") { view = "jour"; draw(); }
  });
  document.addEventListener("click", function (ev) {
    var t = ev.target;
    if (!t.closest(".more")) document.querySelectorAll("details.more[open]").forEach(function (d) { d.open = false; });
    if (t.id === "veil" || t.closest("[data-close]")) { closePanel(); return; }
    var vw = t.closest("[data-view]"); if (vw) { ev.preventDefault(); go(vw.dataset.view); return; }
    var fl = t.closest("[data-filtre]"); if (fl) { filtre = fl.dataset.filtre; draw(); return; }
    var cp = t.closest("[data-copy]");
    if (cp) {
      var v = cp.dataset.copy, ta = document.createElement("textarea"), okc = false;
      ta.value = v; document.body.appendChild(ta); ta.select();
      try { okc = document.execCommand("copy"); } catch (x) { /* navigateur sans copie */ }
      ta.remove(); toast(okc ? "Copié : " + v : v); return;
    }
    var ad = t.closest("[data-add]");
    if (t.id === "add" || ad) {
      picked = []; pickedVideos = []; clearTimeout(gpTimer); openPanel(form({ quantite: 1 }, true));
      if (ad && ad.dataset.add === "photos") googlePhotos($("gphotos"));
      if (ad && ad.dataset.add === "pc") $("f_photos").click();
      return;
    }
    if (t.id === "gphotos") { googlePhotos(t); return; }
    var up = t.closest("[data-unpick]"); if (up) { picked.splice(Number(up.dataset.unpick), 1); drawPicked(); return; }
    var cp2 = t.closest("[data-prix]"); if (cp2) { $("pf").prix.value = cp2.dataset.prix; return; }
    var uv = t.closest("[data-unvid]"); if (uv) { pickedVideos.splice(Number(uv.dataset.unvid), 1); drawPicked(); return; }
    var ed = t.closest("[data-edit]");
    if (ed) {
      openPanel('<header><h2>Corriger</h2><button class="x" data-close aria-label="Fermer">×</button></header><p class="empty">Chargement…</p>');
      run("adminPiece", [T, ed.dataset.edit], function (p) { openPanel(form(p, false)); $("panel").dataset.id = p.id; }, function (er) { closePanel(); toast(er.message, true); });
      return;
    }
    var sv = t.closest("[data-save]");
    if (sv) {
      sv.disabled = true;
      run("adminSave", [T, $("panel").dataset.id, values(), sv.dataset.save === "1"], function (m) { toast(m); closePanel(); load(); }, function (er) { sv.disabled = false; toast(er.message, true); });
      return;
    }
    var cr = t.closest("[data-create]");
    if (cr) {
      var d = values();
      delete d.photos;
      d.publish = cr.dataset.create === "1";
      d.videos = pickedVideos.map(function (v) { return v.id; });
      d.photos = picked.map(function (u) { return { data: u.split(",")[1], mime: (u.match(/^data:([^;]+)/) || [])[1] || "image/jpeg" }; });
      cr.disabled = true; cr.textContent = "Envoi des photos…";
      run("adminCreate", [T, d], function (m) { toast(m); closePanel(); view = d.publish ? "pieces" : "valider"; load(); }, function (er) { cr.disabled = false; cr.textContent = d.publish ? "Ajouter et publier" : "Ajouter sans publier"; toast(er.message, true); });
      return;
    }
    var b = t.closest("button[data-op]");
    if (!b) return;
    if (!b.classList.contains("sure")) {
      document.querySelectorAll("button.sure").forEach(function (x) { x.classList.remove("sure"); x.textContent = x.dataset.label; });
      b.classList.add("sure"); b.textContent = "Confirmer : " + (b.dataset.confirm || b.dataset.label); return;
    }
    b.disabled = true; b.textContent = "…";
    var nt = document.querySelector('[data-notify="' + b.dataset.id + '"]');
    run("adminAction", [T, b.dataset.op, b.dataset.id, { notify: !!(nt && nt.checked) }], function (m) { toast(m); load(); }, function (er) { toast(er.message, true); load(); });
  });
  if (!T) { $("splash-msg").innerHTML = "Ouvre le back-office depuis le lien « Ouvrir le back-office Respire », en bas d'un mail Respire."; }
  else load();
})();
