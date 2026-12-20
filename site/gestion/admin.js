/* Back-office de Yara : page statique du site, données et actions via Apps Script (jeton signé dans l'ancre #t=…).
   Menu latéral, accueil « Aujourd'hui », écrans par sujet, mode d'emploi intégré (planche du 7 déc. 2026). */
(function () {
  // un autre lien ouvert dans le même onglet ne change que l'ancre : on recharge pour l'appliquer
  window.addEventListener("hashchange", function () { location.reload(); });
  // Jeton : celui du lien (mail) ou celui gardé dans ce téléphone / cet ordinateur (icône d'écran d'accueil)
  var CLE = "respire-atelier", lienT = decodeURIComponent((location.hash.match(/[#&]t=([^&]+)/) || [])[1] || "");
  function garde(v) { try { if (v) localStorage.setItem(CLE, v); else localStorage.removeItem(CLE); } catch (x) { /* navigation privée */ } }
  function garde0() { try { var v = localStorage.getItem(CLE) || ""; return v.length > 20 ? v : ""; } catch (x) { return ""; } }  // « 1 » = ancien repère des statistiques, pas un jeton
  var T = lienT || garde0(), D = null, view = (location.hash.match(/[#&]v=([a-z]+)/) || [])[1] || "jour", filtre = "toutes", typeF = "tout", piecesTab = "", query = "", guideCible = "", GUIDE = null;
  var LIB = { publiee: "en vente", reservee: "réservée", vendue: "vendue", proposee: "à valider" };
  var FILTRES = [["toutes", "Toutes"], ["publiee", "En vente"], ["reservee", "Réservées"], ["vendue", "Vendues"]];
  var ICO = {
    outlook: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    drive: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    insta: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".6"/>',
    jour: '<path d="M3 11 12 4l9 7v9H5z"/>', resa: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    valider: '<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/>',
    pieces: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>',
    depots: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>', stats: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', comptes: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M16 15h2"/>', guide: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.7M12 17h.01"/>',
    todo: '<path d="M10 6h10M10 12h10M10 18h10"/><path d="m3 6 1.5 1.5L7 5M3 12l1.5 1.5L7 11M3 18l1.5 1.5L7 17"/>', postit: '<path d="M4 4h16v10l-6 6H4z"/><path d="M14 20v-6h6"/>',
    plus: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
    site: '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>',
    photo: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    galerie: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="m21 16-5-5-9 9"/>',
    recette: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>', depense: '<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>',
    importer: '<path d="M12 15V4M7 9l5-5 5 5M5 20h14"/>',
    magie: '<path d="m4 20 11-11M13 7l2 2"/><path d="M18 3v4M16 5h4M19 12v3M17.5 13.5h3M9 3v2M8 4h2"/>',
    nuage: '<path d="M7 18a4 4 0 0 1-.7-7.95A6 6 0 0 1 17.8 9 4.5 4.5 0 0 1 17.5 18z"/>',
    exporter: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    appli: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/>',
    maj: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6"/>',
    liens: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    mails: '<rect x="3" y="5" width="18" height="14" rx="1"/><path d="m3 7 9 6 9-6"/>',
    pj: '<path d="M20 12.5 12.5 20a5 5 0 0 1-7-7L13 5.5a3.3 3.3 0 0 1 4.7 4.7l-7.5 7.5a1.7 1.7 0 0 1-2.4-2.4l6.8-6.8"/>'
  };
  // Menu latéral repliable (petites flèches), réglage gardé dans ce navigateur
  function mini(on) { document.body.classList.toggle("side-mini", on); var b = $("side-toggle"); if (b) { b.setAttribute("aria-label", on ? "Déplier le menu" : "Replier le menu"); b.title = b.getAttribute("aria-label"); } try { localStorage.setItem("respire-menu-mini", on ? "1" : ""); } catch (x) { /* navigation privée */ } }
  try { if (localStorage.getItem("respire-menu-mini")) mini(true); } catch (x) { /* navigation privée */ }
  function svg(k) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICO[k] + "</svg>"; }

  function e(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function $(id) { return document.getElementById(id); }
  /** Bouton cliqué, réponse attendue : il le montre tout de suite (roue + texte), pour qu'on ne reclique pas. */
  function enCours(b, txt) { b.disabled = true; b.classList.add("encours"); b.textContent = txt; }
  function finCours(b, txt) { b.disabled = false; b.classList.remove("encours"); b.textContent = txt; }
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
  // Ouverture rapide : on affiche tout de suite les dernières données gardées dans ce navigateur,
  // puis on les remplace par les données fraîches du serveur (quelques secondes plus tard).
  var CLE_D = "respire-atelier-donnees", frais = false, modifs = {};
  function gardeD(d) { try { localStorage.setItem(CLE_D, JSON.stringify(d)); } catch (x) { /* plein ou navigation privée */ } }
  function lisD() { try { return JSON.parse(localStorage.getItem(CLE_D) || "null"); } catch (x) { return null; } }
  function redessine() {
    if (!D) return;
    var a = document.activeElement, id = a && a.id && $("m").contains(a) ? a.id : "";
    if (id) drawFocus(id); else draw();
  }
  function catalogue() {
    fetch("../data/pieces.json?t=" + Date.now(), { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (l) {
      CAT = {};
      (l || []).forEach(function (p) { CAT[p.id] = p; if (p.photos && p.photos[0]) VIGN[p.id] = "../" + p.photos[0].vignette; });
      redessine();
    }, function () { /* sans catalogue : pas de vignette pour les pièces en ligne */ });
  }
  function load() {
    var cache = !D && lisD();
    if (cache && T) { D = cache; D.notes = D.notes || []; draw(); splashOff(); veilleMaj(true); }
    run("adminData", [T], function (d) {
      d.notes = d.notes || [];
      // tâches et post-it modifiés ici pendant le chargement : on garde la version locale
      Object.keys(modifs).forEach(function (id) { d.notes = d.notes.filter(function (n) { return n.id !== id; }); if (modifs[id]) d.notes.push(modifs[id]); });
      modifs = {}; D = d; frais = true;
      if (d.jeton) T = d.jeton;  // jeton renouvelé par le serveur : l'icône ne périme jamais
      garde(T); gardeD(d);
      if (lienT) history.replaceState(null, "", location.pathname + location.hash.replace(/([#&])t=[^&]*&?/, "$1").replace(/[#&]$/, ""));
      redessine(); splashOff(); veilleMaj(false);
      chargerMails("boite");
    }, function (er) {
      if (!lienT && /invalide|expiré/i.test(er.message)) { garde(""); try { localStorage.removeItem(CLE_D); } catch (x) { /* navigation privée */ } oublieSession(); }
      if ($("splash")) { $("splash-msg").innerHTML = "L'atelier n'a pas pu s'ouvrir.<div class=err>" + e(er.message) + "</div>"; return; }
      veilleMaj(false); toast(er.message, true);
    });
  }
  /* ---------- Mails : la vraie boîte Respire (Amen), par le service mail (IMAP/SMTP) ----------
     Lu / non lu, envoyés : tout est sur le serveur de mail, donc identique à Outlook. Code à 4 chiffres une fois par appareil. */
  var CLE_MS = "respire-mail-session", CLE_M = "respire-atelier-boite", MS = "", LISTES = { boite: null, envoyes: null }, mailsDossier = "boite", mailsErr = "", mailCourant = null;
  try { MS = localStorage.getItem(CLE_MS) || ""; var cm = JSON.parse(localStorage.getItem(CLE_M) || "null"); if (cm && Array.isArray(cm.messages)) LISTES.boite = cm; localStorage.removeItem("respire-atelier-mails"); } catch (x) { /* navigation privée */ }
  var MOIS_C = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  function mailBranche() { return !!(window.RESPIRE && window.RESPIRE.mail); }
  function oublieSession() { MS = ""; try { localStorage.removeItem(CLE_MS); localStorage.removeItem(CLE_M); } catch (x) { /* navigation privée */ } LISTES = { boite: null, envoyes: null }; }
  function mailApi(chemin, data, ok, ko, brut) {
    ko = ko || function (er) { toast(er.message, true); };
    if (!mailBranche()) return ko(new Error("La boîte mail n'est pas encore branchée."));
    fetch(window.RESPIRE.mail + chemin, { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + MS }, body: JSON.stringify(data || {}) })
      .then(function (r) { return brut && r.ok ? r.blob().then(function (bl) { return { bl: bl }; }) : r.json(); })
      .then(function (j) {
        if (j.bl) return ok(j.bl);
        if (j.ok) return ok(j);
        if (j.session === false) { oublieSession(); redessine(); }
        ko(new Error(j.error || "Erreur du service mail."));
      }, function () { ko(new Error("Le service mail ne répond pas : vérifie ta connexion et réessaie.")); });
  }
  function nonLus() { return LISTES.boite ? LISTES.boite.nonLus || 0 : 0; }
  function chargerMails(dossier, plus) {
    if (!MS || !mailBranche()) return;
    dossier = dossier || "boite";
    var l = LISTES[dossier];
    mailApi("/liste", { dossier: dossier, decalage: plus && l ? l.messages.length : 0 }, function (r) {
      mailsErr = "";
      if (plus && l) { l.messages = l.messages.concat(r.messages); l.suite = r.suite ? r.suite : 0; l.nonLus = r.nonLus; } else LISTES[dossier] = r;
      if (LISTES.boite) LISTES.boite.nonLus = r.nonLus;
      if (dossier === "boite") { try { localStorage.setItem(CLE_M, JSON.stringify({ nonLus: r.nonLus, messages: LISTES.boite.messages.slice(0, 30), suite: LISTES.boite.suite })); } catch (x) { /* plein */ } }
      redessine();
    }, function (er) { mailsErr = er.message; redessine(); });
  }
  function quandMail(iso, long) {
    if (!iso) return "";
    var d = new Date(iso), hm = d.getHours() + " h " + ("0" + d.getMinutes()).slice(-2);
    var j = Math.round((new Date(new Date().toDateString()) - new Date(d.toDateString())) / 86400000);
    if (j <= 0) return hm;
    if (j === 1) return "hier" + (long ? " à " + hm : "");
    return d.getDate() + " " + MOIS_C[d.getMonth()] + (d.getFullYear() !== new Date().getFullYear() ? " " + d.getFullYear() : "") + (long ? " à " + hm : "");
  }
  function resaDe(email) {
    email = String(email || "").toLowerCase();
    return email ? D.reservations.filter(function (r) { return String(r.contact).trim().toLowerCase() === email; })[0] || null : null;
  }
  function mailLigne(m, dossier) {
    var neuf = dossier === "boite" && !m.lu, r = dossier === "boite" ? resaDe(m.email) : resaDe(m.aEmail);
    return '<button type="button" class="mrow' + (neuf ? " neuf" : "") + '" data-mail="' + m.uid + '" data-dossier="' + dossier + '"><span class="mde">' + (neuf ? '<i title="Non lu"></i>' : "") +
      e(dossier === "envoyes" ? "À " + (m.a || m.aEmail) : m.de || m.email) + "</span>" +
      '<span class="mdate">' + (m.repondu ? '<span class="mrep" title="Répondu">↩</span>' : "") + quandMail(m.date) + "</span>" +
      '<span class="msuj">' + (m.pj ? svg("pj") : "") + e(m.sujet) + (r ? ' <span class="pill">réservation · ' + e(r.prenom) + "</span>" : "") + "</span></button>";
  }
  function carteMails() {
    if (!MS || !LISTES.boite || !LISTES.boite.messages.length) return "";
    var n = nonLus();
    return '<section class="card cmails"><div class="card-h"><h2>Mails<span class="sub">' + (n ? n + " non lu" + (n > 1 ? "s" : "") : "tout est lu") + '</span></h2><button class="lnk" data-view="mails">Tout voir ›</button></div>' +
      LISTES.boite.messages.slice(0, 3).map(function (m) { return mailLigne(m, "boite"); }).join("") + "</section>";
  }
  function vMails() {
    var L = D.liens || {}, tete = hello("Mails", "La boîte Respire, la même que dans Outlook.");
    if (!mailBranche()) return tete + '<section class="card"><p class="empty">La boîte mail n\'est pas encore branchée sur l\'atelier.</p><p><a class="b2" href="' + e(L.mail) + '">Ouvrir Outlook</a></p></section>';
    if (!MS) return tete + '<form id="mcodef" class="card mcode" onsubmit="return false"><h2>Code de la boîte mail</h2><p>Demandé une seule fois sur cet appareil, pour protéger tes mails.</p>' +
      '<div class="row1"><input id="mcode" type="password" inputmode="numeric" autocomplete="off" maxlength="8" aria-label="Code à 4 chiffres" placeholder="••••"><button type="submit" class="b1">Ouvrir</button></div></form>';
    var l = LISTES[mailsDossier], n = nonLus();
    var onglets = '<div class="ptabs mtabs" role="tablist">' + [["boite", "Reçus", n], ["envoyes", "Envoyés", 0]].map(function (x) {
      return '<button type="button" role="tab" data-mdos="' + x[0] + '" class="' + (mailsDossier === x[0] ? "on" : "") + '" aria-selected="' + (mailsDossier === x[0]) + '">' + x[1] + (x[2] ? '<b class="hot">' + x[2] + "</b>" : "") + "</button>";
    }).join("") + '<span class="mtools"><button type="button" class="b2" data-mact="actualiser">Actualiser</button><button type="button" class="b1" data-mact="ecrire">Écrire</button></span></div>';
    var err = mailsErr ? '<p class="warn2">' + e(mailsErr) + "</p>" : "";
    if (!l) return tete + onglets + '<section class="card">' + err + '<p class="empty">' + (mailsErr ? "" : "Chargement des mails…") + "</p></section>";
    return tete + onglets + '<section class="card mails">' + err + (l.messages.length ? l.messages.map(function (m) { return mailLigne(m, mailsDossier); }).join("") : '<p class="empty">Aucun mail.</p>') + "</section>" +
      (l.suite ? '<p class="msuite"><button type="button" class="b2" data-mact="plus">Mails plus anciens</button></p>' : "");
  }
  function htmlSur(h) {
    return '<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src https: data:; style-src \'unsafe-inline\'; font-src https: data:">' +
      '<base target="_blank"><style>body{font:14px/1.5 -apple-system,Helvetica,Arial,sans-serif;color:#222;margin:12px;overflow-wrap:anywhere}img{max-width:100%;height:auto}table{max-width:100%}</style>' + h;
  }
  function ouvrirMail(uid, dossier) {
    openPanel('<header><h2>Mail</h2><button class="x" data-close aria-label="Fermer">×</button></header><p class="empty">Chargement…</p>');
    var cle = dossier + ":" + uid; $("panel").dataset.mcle = cle;
    mailApi("/lire", { dossier: dossier, uid: uid }, function (f) {
      if ($("panel").dataset.mcle !== cle || !document.body.classList.contains("open")) return;
      f.dossier = dossier; mailCourant = f;
      var l = LISTES[dossier], m = l && l.messages.filter(function (x) { return x.uid === uid; })[0];
      if (m && !m.lu) { m.lu = true; if (dossier === "boite" && LISTES.boite) LISTES.boite.nonLus = Math.max(0, nonLus() - 1); draw(); }
      dessineMail(f, false);
    }, function (er) { closePanel(); toast(er.message, true); });
  }
  function dessineMail(f, ecrire) {
    var r = resaDe(f.dossier === "envoyes" ? f.a[0] : f.email), L = D.liens || {};
    var corps = f.html ? '<iframe class="mhtml" sandbox="allow-popups allow-popups-to-escape-sandbox" title="Contenu du mail" srcdoc="' + e(htmlSur(f.html)) + '"></iframe>' : '<div class="mtxt">' + e(f.texte || "(message vide)") + "</div>";
    openPanel('<header><h2>' + e(f.sujet) + '</h2><button class="x" data-close aria-label="Fermer">×</button></header>' +
      '<div class="mh"><b>' + e(f.de || f.email) + "</b>" + (f.de && f.de !== f.email ? "<span>" + e(f.email) + "</span>" : "") + "<time>" + quandMail(f.date, true) + "</time></div>" +
      '<div class="ma">À ' + e(f.a.join(", ")) + (f.cc.length ? " · Cc " + e(f.cc.join(", ")) : "") + "</div>" + corps +
      (f.pj.length ? '<div class="mpjs">' + f.pj.map(function (p) { return '<button type="button" data-mpj="' + p.i + '">' + svg("pj") + e(p.nom) + " <small>" + Math.max(1, Math.round(p.taille / 1024)) + " Ko</small></button>"; }).join("") + "</div>" : "") +
      (ecrire ? formMail(f) : '<div class="save mact"><button type="button" class="go" data-mact="repondre">Répondre</button>' + (f.dossier === "boite" ? '<button type="button" data-mact="nonlu">Marquer non lu</button><button type="button" data-mact="archive">Archiver</button>' : "") +
        '<button type="button" data-mact="corbeille">Supprimer</button>' + (r ? '<button type="button" data-view="resa">Réservation de ' + e(r.prenom) + "</button>" : "") + '<a href="' + e(L.mail) + '">Ouvrir Outlook</a></div>'));
    $("panel").dataset.mcle = f.dossier + ":" + f.uid;
  }
  function formMail(f) {
    var a = f ? (f.dossier === "envoyes" ? f.a[0] : f.repondreA) : "", sujet = f ? (/^(re|tr|fwd?)\s*:/i.test(f.sujet) ? f.sujet : "Re: " + f.sujet) : "";
    return '<form id="menvf" class="menv" onsubmit="return false"><label>À<input id="mena" type="email" value="' + e(a) + '" autocomplete="email" required></label>' +
      '<label>Objet<input id="menobj" value="' + e(sujet) + '" maxlength="300" required></label><label>Message<textarea id="mentxt" rows="9" required></textarea></label>' +
      '<div class="msig" aria-label="Ta signature, ajoutée automatiquement"><img src="../assets/img/signature-logo.png" width="52" height="52" alt=""><div><b>Yara</b><span>Céramiques faites à la main, à Saint-Didier-au-Mont-d\'Or</span>' +
      '<span class="msl">respire-ceramique.fr<i>●</i><img src="../assets/img/signature-instagram.png" width="12" height="12" alt=""> respire.ceramique</span></div><small>Ta signature, ajoutée toute seule</small></div>' +
      (f ? '<p class="mnote">Puis le message d\'origine en dessous, comme dans Outlook.</p>' : "") +
      '<div class="save"><button type="button" data-close>Annuler</button><button type="submit" class="go" id="menbtn">Envoyer</button></div></form>';
  }
  function envoyerMail() {
    var a = $("mena").value.trim(), sujet = $("menobj").value.trim(), texte = $("mentxt").value, f = mailCourant && $("panel").dataset.mcle === "rep" ? mailCourant : null;
    if (!a || !sujet || !texte.trim()) { toast("Il manque le destinataire, l'objet ou le message.", true); return; }
    $("menbtn").disabled = true; $("menbtn").textContent = "Envoi…";
    mailApi("/envoyer", { a: a, sujet: sujet, texte: texte, reponse: f ? { dossier: f.dossier, uid: f.uid } : null }, function () {
      closePanel(); toast("Mail envoyé à " + a + ".");
      LISTES.envoyes = null; chargerMails("boite"); if (mailsDossier === "envoyes") chargerMails("envoyes");
    }, function (er) { $("menbtn").disabled = false; $("menbtn").textContent = "Envoyer"; toast(er.message, true); });
  }
  function veilleMaj(on) { var v = $("veille"); if (v) v.classList.toggle("maj", on); document.body.classList.toggle("maj", on); }

  function stock(p) { return p.total < 2 ? "" : " · " + p.total + " ex. : " + p.dispo + " dispo, " + p.reserves + " réservé(s), " + p.vendus + " vendu(s)"; }
  function btn(op, id, label, cls, confirm) { return '<button class="' + (cls || "b2") + '" data-op="' + op + '" data-id="' + e(id) + '" data-label="' + e(label) + '"' + (confirm ? ' data-confirm="' + e(confirm) + '"' : "") + ">" + e(label) + "</button>"; }
  // Vignette : celle du site public pour les pièces en ligne (rapide), sinon la miniature envoyée par le serveur
  var VIGN = {}, CAT = null;
  // Contrôle des pièces en vente : la fiche (serveur) et ce que montre vraiment le site (catalogue public).
  // Le site se met à jour toutes les 10 min environ : on ne compare qu'au-delà de 30 min après la mise en ligne.
  function defauts(p) {
    var d = (p.defauts || []).slice();
    if (CAT && (p.statut === "publiee" || p.statut === "reservee") && p.publieLe && D && new Date(D.maintenant).getTime() - p.publieLe > 30 * 60000) {
      var c = CAT[p.id];
      if (!c) d.push("Absente du site");
      else if (!(c.photos || []).length && !d.some(function (x) { return /^Pas de photo/.test(x); })) d.push("Pas de photo sur le site");
    }
    return d;
  }
  function src(p) { return p.photo || VIGN[p.id] || ""; }
  function photo(p) { return src(p) ? '<img src="' + src(p) + '" alt="">' : '<img alt="">'; }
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
  function norm(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  // Fiches du mode d'emploi (guide.html, même site), lues une fois pour la recherche
  function chargerGuide(cb) {
    if (GUIDE) return cb();
    fetch("guide.html", { cache: "no-cache" }).then(function (r) { return r.text(); }).then(function (h) {
      var doc = new DOMParser().parseFromString(h, "text/html");
      GUIDE = [].slice.call(doc.querySelectorAll(".fiche")).map(function (f) {
        return { id: f.id, titre: f.dataset.titre || "", texte: (function () { var d = document.createElement("textarea"); d.innerHTML = f.innerHTML.replace(/<[^>]+>/g, " "); return d.value; })().replace(/\s+/g, " ").replace(/\s+([.,;:!?»)])/g, "$1").trim() };
      });
      cb();
    }, function () { GUIDE = []; cb(); });
  }
  function extrait(texte, q) {
    var i = norm(texte).indexOf(q); if (i < 0) return "";
    var a = Math.max(0, i - 60), b = Math.min(texte.length, i + q.length + 90);
    return (a ? "…" : "") + e(texte.slice(a, i)) + "<mark>" + e(texte.slice(i, i + q.length)) + "</mark>" + e(texte.slice(i + q.length, b)) + (b < texte.length ? "…" : "");
  }
  function lower(t) { return /^[A-ZÀ-Ý][a-zà-ÿ]/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t; }
  var JOURS = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"], MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

  /* ---------- Menu ---------- */
  // Liens vers l'extérieur, rangés sous « Voir le site » (barre de gauche et menu Plus)
  function liensExt(lbl) {
    var L = D.liens || {}, w = function (t) { return lbl ? '<span class="lbl">' + t + "</span>" : t; };
    return (L.mail ? '<a href="' + e(L.mail) + '" title="Ouvre l\'application Outlook">' + svg("outlook") + w("Outlook") + "</a>" : "") +
      (L.drive ? '<a href="' + e(L.drive) + '" target="_blank" rel="noopener" title="Dossier Drive">' + svg("drive") + w("Dossier Drive") + "</a>" : "") +
      (L.instagram ? '<a href="' + e(L.instagram) + '" target="_blank" rel="noopener" title="Instagram">' + svg("insta") + w("Instagram") + "</a>" : "");
  }
  // « À jour » : un clic lance tout de suite la vérification du Drive, puis recharge les données
  var SCAN_EN_COURS = false;
  document.addEventListener("click", function (ev) {
    if (!ev.target.closest || !ev.target.closest("[data-scan]") || SCAN_EN_COURS) return;
    SCAN_EN_COURS = true; veilleMaj(true); drawNav();
    if (document.body.classList.contains("sheet-open")) { closePanel(); toast("Mise à jour…"); }
    var fin = function () { SCAN_EN_COURS = false; majTout(); nouvelleVersion(); };
    run("adminScanNow", [T], function (m) { toast(m); fin(); }, function (er) { toast(er.message, true); fin(); });
  });
  // Tout recharger, y compris les écrans qui ont leurs propres données (comptes, statistiques, fournée)
  function majTout() { load(); catalogue(); if (CPT) chargerComptes(); if (ST) chargerStats(); if (FN) chargerFournee(); }
  // Retour sur l'onglet après plus d'une minute ailleurs (un ticket scanné sur le téléphone…) : mise à jour toute seule
  var cacheLe = 0;
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) { cacheLe = Date.now(); return; }
    if (cacheLe && Date.now() - cacheLe > 60000 && D && !SCAN_EN_COURS) majTout();
    nouvelleVersion();
  });
  // Nouvelle version du back-office en ligne ? (l'appli de l'écran d'accueil de l'iPhone n'a pas de « tirer pour rafraîchir »)
  // On relit la page sans cache et on compare le numéro de version des fichiers. Rien d'ouvert : rechargement direct,
  // sinon un bandeau « Recharger » pour ne pas perdre une saisie.
  var MA_VERSION = ((document.querySelector('script[src*="admin.js"]') || {}).src || "").replace(/^.*admin\.js/, "") + "|" + ((document.querySelector('link[href*="gestion.css"]') || {}).href || "").replace(/^.*gestion\.css/, "");
  var versionVueLe = 0;
  function nouvelleVersion() {
    if (Date.now() - versionVueLe < 30000 || !window.fetch) return;
    versionVueLe = Date.now();
    fetch(location.pathname + "?nv=" + Date.now(), { cache: "no-store" }).then(function (r) { return r.ok ? r.text() : ""; }).then(function (html) {
      var js = (html.match(/admin\.js(\?v=\d+)/) || [])[1], css = (html.match(/gestion\.css(\?v=\d+)/) || [])[1];
      if (!js || !css || js + "|" + css === MA_VERSION) return;
      var occupe = document.body.classList.contains("open") || document.body.classList.contains("sheet-open") ||
        [].some.call(document.querySelectorAll("input:not([type=checkbox]):not([type=radio]):not([type=file]), textarea"), function (x) { return x.value && x.defaultValue !== x.value; });
      if (!occupe) { recharger(); return; }
      if ($("nv_bar")) return;
      var b = document.createElement("div"); b.id = "nv_bar"; b.setAttribute("role", "status");
      b.innerHTML = "<span>Nouvelle version du back-office</span><button type=\"button\" data-recharger>Recharger</button>";
      document.body.appendChild(b);
    }).catch(function () { /* hors ligne : on réessaiera */ });
  }
  function recharger() { history.replaceState(null, "", location.pathname + "#v=" + view); location.reload(); }
  document.addEventListener("click", function (ev) { if (ev.target.closest && ev.target.closest("[data-recharger]")) recharger(); });
  setInterval(function () { if (!document.hidden) nouvelleVersion(); }, 30 * 60000);
  // Menu « Plus » du téléphone ; les liens vers l'extérieur sont repliés sous « Liens », comme dans la barre de gauche
  function menuPlus() {
    return '<header><h2>Plus</h2><button class="x" data-close aria-label="Fermer">×</button></header><div class="plusmenu">' +
      [["mails", "Mails", nonLus()], ["postit", "Post-it", notes("postit").length], ["stats", "Statistiques", ""], ["comptes", "Comptes", CPT ? CPT.aVerifier : 0], ["guide", "Mode d'emploi", ""]].map(function (x) {
        return '<button type="button" data-view="' + x[0] + '">' + svg(x[0]) + e(x[1]) + (x[2] ? "<b>" + x[2] + "</b>" : "") + "</button>";
      }).join("") +
      (D.lastScan ? '<button type="button" data-scan>' + svg("maj") + "Mettre à jour<small>à jour " + depuis(D.lastScan, D.maintenant) + "</small></button>" : "") +
      (!APPLI ? '<button type="button" data-codeappli>' + svg("appli") + "Connecter l'appli</button>" : "") +
      '<button type="button" data-liens class="liens-t' + (LIENS_OUV ? " ouv" : "") + '" aria-expanded="' + LIENS_OUV + '">' + svg("liens") + 'Liens<i class="chev" aria-hidden="true"></i></button>' +
      (LIENS_OUV ? '<div class="sous"><a href="' + e(D.site) + '" target="_blank" rel="noopener">' + svg("site") + "Voir le site</a>" + liensExt(false) + "</div>" : "") + "</div>";
  }
  // « Connecter l'appli » : code à 6 chiffres à taper dans l'appli de l'écran d'accueil (iPhone)
  document.addEventListener("click", function (ev) {
    if (!ev.target.closest || !ev.target.closest("[data-codeappli]")) return;
    openPanel('<header><h2>Connecter l\'appli</h2><button class="x" data-close aria-label="Fermer">×</button></header><p class="q">Création du code…</p>');
    run("adminCodeAppli", [T], function (code) {
      openPanel('<header><h2>Connecter l\'appli</h2><button class="x" data-close aria-label="Fermer">×</button></header>' +
        '<p>Sur iPhone, l\'icône de l\'écran d\'accueil ne voit pas Safari : elle a besoin de ce code une fois.</p>' +
        '<ol class="codeappli"><li>Si l\'icône n\'existe pas encore : dans Safari, bouton <b>Partager</b> (carré avec une flèche), puis <b>« Sur l\'écran d\'accueil »</b>.</li>' +
        "<li>Ouvre l'icône <b>Atelier</b>.</li><li>Tape ce code :</li></ol>" +
        '<p class="codebig">' + code.slice(0, 3) + " " + code.slice(3) + '</p><p class="q">Valable 10 minutes, une seule fois.</p>');
    }, function (er) { closePanel(); toast(er.message, true); });
  });
  var LIENS_OUV = false;  // sous-menu « Liens » de la barre de gauche (son état est gardé dans ce navigateur)
  try { LIENS_OUV = localStorage.getItem("respire-liens") === "1"; } catch (x) { /* stockage refusé */ }
  document.addEventListener("click", function (ev) {
    if (!ev.target.closest || !ev.target.closest("[data-liens]")) return;
    LIENS_OUV = !LIENS_OUV; try { localStorage.setItem("respire-liens", LIENS_OUV ? "1" : "0"); } catch (x) { /* stockage refusé */ }
    drawNav();
    if (document.body.classList.contains("sheet-open") && document.querySelector(".plusmenu")) $("panel").querySelector(".plusmenu").outerHTML = menuPlus().replace(/^<header>.*?<\/header>/, "");
  });
  function drawNav() {
    var items = [
      ["jour", "Aujourd'hui", ""], ["resa", "Réservations", D.reservations.length, true], ["mails", "Mails", nonLus(), true],
      ["pieces", "Mes pièces", D.aValider.length, true], null, ["todo", "Todo", todoCompte().retard || todoCompte().ouvertes, todoCompte().retard > 0], ["postit", "Post-it", notes("postit").length], ["stats", "Statistiques", ""], ["comptes", "Comptes", CPT ? CPT.aVerifier : 0, true], null, ["guide", "Mode d'emploi", ""]
    ];
    $("nav").innerHTML = items.map(function (x) {
      if (!x) return "<hr>";
      return '<button type="button" data-view="' + x[0] + '" title="' + e(x[1]) + '" class="' + (view === x[0] ? "on" : "") + '"' + (view === x[0] ? ' aria-current="page"' : "") + ">" + svg(x[0]) + '<span class="lbl">' + e(x[1]) + "</span>" +
        (x[2] ? '<span class="n' + (x[3] ? "" : " soft") + '">' + x[2] + "</span>" : "") + "</button>";
    }).join("") + '<button type="button" data-liens class="liens-t' + (LIENS_OUV ? " ouv" : "") + '" aria-expanded="' + LIENS_OUV + '" title="Liens">' + svg("liens") + '<span class="lbl">Liens</span><i class="chev" aria-hidden="true"></i></button>' +
      (LIENS_OUV ? '<div class="sous">' + '<a href="' + e(D.site) + '" target="_blank" rel="noopener" title="Voir le site">' + svg("site") + '<span class="lbl">Voir le site</span></a>' + liensExt(true) + "</div>" : "");
    // téléphone : barre d'onglets en bas, comme une appli ; le reste dans « Plus »
    var tc = todoCompte(), plusVues = ["mails", "postit", "stats", "comptes", "guide"], nm = nonLus();
    var tabs = [["jour", "Aujourd'hui", 0], ["resa", "Réservations", D.reservations.length], ["pieces", "Mes pièces", D.aValider.length], ["todo", "Todo", tc.retard, true]];
    $("tabbar").innerHTML = tabs.map(function (x) {
      return '<button type="button" data-view="' + x[0] + '" class="' + (view === x[0] ? "on" : "") + '"' + (view === x[0] ? ' aria-current="page"' : "") + ">" + svg(x[0]) + "<span>" + e(x[1]) + "</span>" + (x[2] ? '<b class="' + (x[3] ? "late" : "") + '">' + x[2] + "</b>" : "") + "</button>";
    }).join("") + '<button type="button" data-plus class="' + (plusVues.indexOf(view) >= 0 ? "on" : "") + '">' + svg("plus") + "<span>Plus</span>" + (nm ? "<b>" + nm + "</b>" : "") + "</button>";
    $("veille").innerHTML = D.lastScan ? '<button type="button" data-scan title="Mettre à jour maintenant">' + (SCAN_EN_COURS ? "<i></i><span class=\"lbl\">Mise à jour…</span>" : "<i></i><span class=\"lbl\">À jour · " + depuis(D.lastScan, D.maintenant) + "</span>") + svg("maj") + "</button>" : "";
  }
  function hello(titre, sous) {
    // « Ajouter une pièce » seulement là où l'on parle des pièces : Aujourd'hui et Mes pièces
    var ajout = view === "jour" || view === "pieces";
    return '<div class="hello"><div><h1>' + titre + "</h1>" + (sous ? "<p>" + sous + "</p>" : "") + "</div>" + (!ajout ? "</div>" :
      '<div class="addbar"><span class="plus" aria-hidden="true">+</span><button type="button" class="lbl" id="add">Ajouter une pièce…</button>' +
      (matchMedia("(pointer: coarse)").matches
        ? '<button type="button" class="src ico" data-add="cam" title="Photographier la pièce">' + svg("photo") + 'Photo</button><button type="button" class="src ico" data-add="pc" title="Choisir des photos déjà prises">' + svg("galerie") + 'Importer</button><button type="button" class="src ico" data-add="photos" title="Choisir dans Google Photos">' + svg("nuage") + "Google Photos</button>"
        : '<button type="button" class="src" data-add="photos">Google Photos</button><button type="button" class="src" data-add="pc">Ordinateur</button>') + "</div></div>");
  }

  /* ---------- Lignes réutilisées ---------- */
  function resaLine(r) {
    var p = r.piece;
    return '<div class="ln">' + photo(p) + '<div class="txt"><div class="t1">' + e(r.prenom) + " a eu un coup de cœur pour <em>" + e(lower(p.titre)) + "</em>" + (r.nb > 1 ? ' <span class="pill">' + r.nb + " exemplaires</span>" : "") + "</div>" +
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
    var aVoir = D.enLigne.filter(function (p) { return defauts(p).length || (p.fautes || []).length; }), nv = aVoir.length;
    var sous = "Bonjour Yara" + (n || v || nv ? " · " + [n ? n + " réservation" + (n > 1 ? "s" : "") : "", v ? v + " pièce" + (v > 1 ? "s" : "") + " à valider" : "", nv ? nv + " pièce" + (nv > 1 ? "s" : "") + " en ligne à corriger" : ""].filter(Boolean).join(", ").replace(/, ([^,]*)$/, " et $1") : " · rien d'urgent, tout est à jour");
    var vieilles = D.reservations.filter(function (r) { return r.jours >= 7; }), recentes = D.reservations.filter(function (r) { return r.jours < 7; });
    var todo = "";
    if (!CPT && !cptCharge) { cptCharge = true; chargerComptes(); }
    if (CPT && CPT.aVerifier) {
      var avR = CPT.lignes.filter(function (l) { return l.statut === "a_verifier" && l.sens === "recette"; }).length, avD = CPT.aVerifier - avR;
      var quoi = [avR ? avR + " vente" + (avR > 1 ? "s" : "") : "", avD ? avD + " dépense" + (avD > 1 ? "s" : "") : ""].filter(Boolean).join(" et ");
      todo += '<div class="lab">Comptes · ' + quoi + ' à valider</div><div class="ln"><div class="txt"><div class="t2">' +
        (avR && avD ? "Les ventes du site et les tickets photographiés arrivent dans tes comptes : confirme chaque montant (ou corrige-le)." : avR ? "Les ventes du site arrivent toutes seules dans tes comptes : confirme le montant encaissé (ou corrige-le)." : "Tes tickets photographiés ont été lus : vérifie les montants et les catégories.") +
        '</div></div><button class="b1" data-view="comptes">Valider</button></div>';
    }
    if (vieilles.length) todo += '<div class="lab late">En attente depuis longtemps · ' + vieilles.length + "</div>" + vieilles.map(resaLine).join("");
    if (recentes.length) todo += '<div class="lab">Réservations récentes · ' + recentes.length + "</div>" + recentes.map(resaLine).join("");
    if (aVoir.length) todo += '<div class="lab late">En ligne, à corriger · ' + aVoir.length + "</div>" + aVoir.map(function (p) {
      var d = defauts(p);
      return '<div class="ln top">' + photo(p) + '<div class="txt"><div class="t1">' + e(p.titre) + "</div>" + (d.length ? '<div class="t2 warn2">' + e(d.join(" · ")) + "</div>" : "") +
        (p.fautes || []).map(function (f) {
          if (f.alerte) return '<div class="faute"><span class="warn2">' + e(f.alerte) + '</span><div class="acts2">' + btn("relecture-non", f.cle, "C'est voulu", "b2", "ne plus le signaler") + "</div></div>";
          return '<div class="faute"><span class="q">' + (f.champ === "nom" ? "Titre" : "Texte") + " :</span> <del>" + e(f.avant) + "</del> → <ins>" + e(f.apres) + "</ins>" + (f.raison ? ' <span class="q">(' + e(f.raison) + ")</span>" : "") +
            '<div class="acts2">' + btn("relecture-ok", f.cle, "Appliquer", "b1", "corriger le texte en ligne") + btn("relecture-non", f.cle, "Ignorer", "b2", "ne plus le proposer") + "</div></div>";
        }).join("") + "</div>" + (d.length || (p.fautes || []).some(function (f) { return f.alerte; }) ? edit(p, "Corriger") : "") + "</div>";
    }).join("");
    if (!FN && !fnCharge) { fnCharge = true; chargerFournee(); }
    var fnNv = FN ? FN.pieces.filter(function (p) { return p.nouvelle; }).length : 0;
    if (FN && FN.inscrits && fnNv) todo += '<div class="lab">Prochaine fournée</div><div class="ln"><div class="txt"><div class="t1">' + fnNv + " nouvelle" + (fnNv > 1 ? "s pièces" : " pièce") + " en ligne depuis " + (FN.derniere ? "ta dernière annonce" : "le début") + '</div><div class="t2">' +
      FN.inscrits + " personne" + (FN.inscrits > 1 ? "s attendent" : " attend") + ' la prochaine fournée : préviens-les par mail ?</div></div><div class="acts2"><button type="button" class="b1" data-fournee>Annoncer la fournée</button><button type="button" class="b2" data-inscrits>Voir les inscrits</button></div></div>';
    if (v) todo += '<div class="lab">À valider · ' + v + "</div>" + D.aValider.slice(0, 5).map(validerLine).join("") + (v > 5 ? '<p><button class="lnk b2" data-view="valider">Voir les ' + v + " pièces à valider</button></p>" : "");
    var dep = D.enCours.length ? D.enCours.map(depLine).join("") : '<p class="empty">Aucune pièce en préparation.</p>';
    return hello(JOURS[now.getDay()] + " " + now.getDate() + " " + MOIS[now.getMonth()], sous) +
      '<div class="cards"><div class="col">' +
      (todo ? '<section class="card"><div class="card-h"><h2>À faire<span class="sub">les plus urgentes d\'abord</span></h2></div>' + todo + "</section>" : "") + carteTodo() +
      '</div><div class="col">' + carteMails() +
      '<section class="card"><div class="card-h"><h2>La boutique</h2><button class="lnk" data-view="enligne">Mes pièces ›</button></div>' +
      '<div class="stats"><button type="button" data-stat="publiee"><b>' + D.stats.enVente + "</b><span>en vente</span></button>" +
      '<button type="button" data-stat="resa"><b>' + D.stats.reservees + "</b><span>réservation" + (D.stats.reservees > 1 ? "s" : "") + " en cours</span></button>" +
      '<button type="button" data-stat="vendue"><b>' + D.stats.vendusMois + "</b><span>vendue" + (D.stats.vendusMois > 1 ? "s" : "") + " ce mois\u2011ci</span></button></div>" +
      "</section>" + '<section class="card"><div class="card-h"><h2>En préparation<span class="sub">photos en cours d\'analyse</span></h2><button class="lnk" data-view="depots">Tout voir ›</button></div>' + dep + "</section></div></div>";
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
      var chips = !p.prix && p.choix && p.choix.length ? '<div class="chips">' + p.choix.map(function (c) { return btn("price", p.id + "@" + c.prix, c.label + " · " + c.prix + " €", "chip", "publier à " + c.prix + " €"); }).join("") + "</div>" : "";
      return '<article class="vcard">' + photo(p) + '<div class="vbody">' +
        '<div class="vtop"><h3>' + e(p.titre) + "</h3>" + (p.prix ? '<span class="prix">' + p.prix + " €</span>" : '<span class="tag t-proposee">' + (p.choix && p.choix.length ? "prix à choisir" : "prix à saisir") + "</span>") + "</div>" +
        '<div class="meta">' + e([p.dims, p.total > 1 ? p.total + " exemplaires" : ""].filter(Boolean).join(" · ")) + "</div>" +
        '<blockquote class="msg">' + e(p.description || "Pas encore de texte.") + "</blockquote>" +
        p.alertes.map(function (a) { return '<div class="alerte">' + e(a) + "</div>"; }).join("") + chips +
        '<div class="acts2">' + (p.prix ? btn("publish", p.id, "Publier à " + p.prix + " €", "b1") : "") + edit(p, "Corriger") + btn("reanalyse", p.id, "Réanalyser", "b2", "réanalyser les photos") + "</div></div></article>";
    }).join("") : '<section class="card"><p class="empty">Rien à valider. Dépose un dossier dans « À publier » ou ajoute une pièce.</p></section>';
    return '<p class="intro">Rien ne part en ligne sans ton clic.</p><div class="vlist">' + h + "</div>";
  }
  function piecesHtml(liste) {
    return liste.length ? '<div class="gal">' + liste.map(function (p) {
      var on = p.statut !== "vendue";
      var stockTxt = p.total > 1 ? p.dispo + " dispo sur " + p.total + (p.reserves ? " · " + p.reserves + " réservé" + (p.reserves > 1 ? "s" : "") : "") : "";
      return '<article class="tile' + (on ? "" : " sold") + '"><div class="ph0">' + (src(p) ? '<img src="' + src(p) + '" alt="" loading="lazy">' : defauts(p).some(function (x) { return /photo/.test(x); }) ? '<span class="nophoto">Pas de photo :<br>elle apparaît vide sur le site</span>' : "") +
        '<span class="tag t-' + p.statut + '">' + LIB[p.statut] + "</span></div>" +
        '<div class="tb"><h3>' + e(p.titre) + '</h3><div class="meta">' + (p.prix ? "<b>" + p.prix + " €</b> · " : "") + e(p.dims) + "</div>" +
        (stockTxt ? '<div class="meta">' + e(stockTxt) + "</div>" : "") +
        defauts(p).concat((p.fautes || []).length ? ["Faute possible dans le texte (voir « Aujourd'hui »)"] : []).map(function (a) { return '<div class="alerte">' + e(a) + "</div>"; }).join("") +
        '<div class="acts2">' + edit(p) +
        '<details class="more"><summary aria-label="Autres actions pour ' + e(p.titre) + '">⋯</summary><div class="menu">' +
        (on ? '<button type="button" data-lien="' + e(p.id) + '">Copier le lien</button><button type="button" data-insta="' + e(p.id) + '">Partager · Instagram</button>' : "") +
        (on && p.dispo > 0 ? btn("offline", p.id, p.total > 1 ? "Vendu hors site (1 ex.)" : "Vendu hors site", "") : "") +
        btn("retire", p.id, "Retirer du site", "no") + "</div></details></div></div></article>";
    }).join("") + "</div>" : '<section class="card"><p class="empty">Aucune pièce dans cette catégorie.</p></section>';
  }
  function vEnLigne() {
    var tp = function (p) { return String(p.type || "").trim().toLowerCase(); };
    var parStatut = D.enLigne.filter(function (p) { return filtre === "toutes" || p.statut === filtre; });
    var counts = {}; parStatut.forEach(function (p) { if (tp(p)) counts[tp(p)] = (counts[tp(p)] || 0) + 1; });
    var types = Object.keys(counts).sort();
    if (typeF !== "tout" && !counts[typeF]) typeF = "tout";
    var liste = parStatut.filter(function (p) { return typeF === "tout" || tp(p) === typeF; });
    var pluriel = function (t) { if (t === "deco") return "Décos"; var w = t.charAt(0).toUpperCase() + t.slice(1); return /[sx]$/.test(w) ? w : w + "s"; };
    var typeHtml = types.length < 2 ? "" : '<label class="fstatut' + (typeF !== "tout" ? " on" : "") + '"><span class="sr">Type de pièce</span><select id="ftype">' +
      [["tout", "Tous les types", parStatut.length]].concat(types.map(function (t) { return [t, pluriel(t), counts[t]]; })).map(function (x) {
        return '<option value="' + e(x[0]) + '"' + (typeF === x[0] ? " selected" : "") + ">" + e(x[1]) + " (" + x[2] + ")</option>";
      }).join("") + "</select></label>";
    return carteFournee() + '<div class="filtrebar"><div class="filters">' + FILTRES.map(function (f) {
      var n = f[0] === "toutes" ? D.enLigne.length : D.enLigne.filter(function (p) { return p.statut === f[0]; }).length;
      return '<button class="' + (filtre === f[0] ? "on" : "") + '" data-filtre="' + f[0] + '">' + f[1] + " (" + n + ")</button>";
    }).join("") + "</div>" + typeHtml + "</div>" + piecesHtml(liste);
  }
  // Mes pièces : à valider, en ligne et en préparation, en trois sous-onglets
  function vPieces() {
    if (!piecesTab) piecesTab = D.aValider.length ? "valider" : "enligne";
    var T3 = [["valider", "À valider", D.aValider.length], ["enligne", "En ligne", D.enLigne.length], ["depots", "En préparation", D.enCours.length]];
    var corps = piecesTab === "valider" ? vValider() : piecesTab === "depots" ? vDepots() : vEnLigne();
    return hello("Mes pièces", "Des photos déposées aux pièces vendues.") +
      '<div class="ptabs" role="tablist">' + T3.map(function (x) {
        return '<button type="button" role="tab" data-ptab="' + x[0] + '" class="' + (piecesTab === x[0] ? "on" : "") + '" aria-selected="' + (piecesTab === x[0]) + '">' + (x[0] === "depots" ? '<span class="lg">En préparation</span><span class="sh">En prépa</span>' : x[1]) + (x[2] ? "<b" + (x[0] === "valider" ? ' class="hot"' : "") + ">" + x[2] + "</b>" : "") + "</button>";
      }).join("") + "</div>" + corps;
  }
  function vDepots() {
    return '<p class="intro">Après ton dépôt : 10 minutes sans changement dans le dossier, quelques minutes d\'analyse, puis le mail « à valider ». Fini plus tôt ? « Analyser maintenant ».</p>' +
      '<section class="card">' + (D.enCours.length ? D.enCours.map(depLine).join("") : '<p class="empty">Aucune pièce en préparation. Pour en ajouter une : « Ajouter une pièce », ou un dossier de photos dans « À publier » sur ton Drive.</p>') + "</section>";
  }
  function vGuide() {
    return '<div class="hello"><div><h1>Mode d\'emploi</h1><p>Toujours à jour. <a href="../guide.pdf" target="_blank" rel="noopener">Version imprimable (PDF)</a></p></div></div>' +
      '<iframe class="guide-frame" src="guide.html' + (guideCible ? e(guideCible) : "") + '" title="Mode d\'emploi du site Respire"></iframe>';
  }
  function vRecherche() {
    var q = norm(query);
    var pcs = D.enLigne.concat(D.aValider).filter(function (p) { return norm(p.titre + " " + p.type + " " + (p.description || "")).indexOf(q) >= 0; });
    var rs = D.reservations.filter(function (r) { return norm(r.prenom + " " + r.contact + " " + r.piece.titre).indexOf(q) >= 0; });
    var ts = (D.notes || []).filter(function (n) { return norm(n.titre + " " + n.texte + " " + (n.items || []).map(function (i) { return i.t; }).join(" ")).indexOf(q) >= 0; });
    var gs = (GUIDE || []).filter(function (g) { return norm(g.titre + " " + g.texte).indexOf(q) >= 0; });
    var ms = [];
    ["boite", "envoyes"].forEach(function (k) { (LISTES[k] ? LISTES[k].messages : []).forEach(function (m) { if (norm(m.de + " " + m.email + " " + (m.a || "") + " " + (m.aEmail || "") + " " + m.sujet).indexOf(q) >= 0) ms.push([m, k]); }); });
    var n = pcs.length + rs.length + ts.length + gs.length + ms.length;
    return hello("Recherche", "« " + e(query) + " » · " + (GUIDE ? n + " résultat" + (n > 1 ? "s" : "") : "recherche en cours…")) +
      (rs.length ? '<section class="card" style="margin-bottom:18px"><div class="lab" style="margin-top:0">Réservations</div>' + rs.map(resaLine).join("") + "</section>" : "") +
      (ms.length ? '<section class="card mails" style="margin-bottom:18px"><div class="lab" style="margin-top:0">Mails</div>' + ms.map(function (x) { return mailLigne(x[0], x[1]); }).join("") + "</section>" : "") +
      (ts.length ? '<section class="card" style="margin-bottom:18px"><div class="lab" style="margin-top:0">Todo et Post-it</div>' + ts.map(function (t) {
        return '<button type="button" class="hit" data-view="' + (t.genre === "postit" ? "postit" : "todo") + '"><b>' + (t.genre === "postit" ? "Post-it" : t.fait ? "Tâche faite" : "Tâche") + "</b><span>" + (extrait(t.titre, q) || extrait(t.texte + " " + (t.items || []).map(function (i) { return i.t; }).join(" "), q) || e(t.titre)) + "</span></button>";
      }).join("") + "</section>" : "") +
      (pcs.length ? '<div class="lab">Pièces</div><div style="margin-bottom:18px">' + piecesHtml(pcs) + "</div>" : "") +
      (gs.length ? '<section class="card"><div class="lab" style="margin-top:0">Dans le mode d\'emploi</div>' + gs.map(function (g) {
        return '<button type="button" class="hit" data-guide="' + e(g.id) + '"><b>' + e(g.titre) + "</b><span>" + (extrait(g.texte, q) || "") + "</span></button>";
      }).join("") + "</section>" : "") +
      (GUIDE && !n ? '<p class="empty">Aucun résultat, ni dans tes pièces ni dans le mode d\'emploi.</p>' : "");
  }
  function draw() {
    if (view === "valider" || view === "depots" || view === "enligne") { piecesTab = view; view = "pieces"; }
    drawNav();
    var V = { mails: vMails, jour: vJour, resa: vResa, pieces: vPieces, guide: vGuide, recherche: vRecherche, todo: vTodo, postit: vPostit, stats: vStats, comptes: vComptes };
    var html;
    try { html = (V[view] || vJour)(); } catch (er) {  // un écran en panne ne bloque pas tout l'atelier
      if (window.console) console.error(er);
      html = hello("Oups", "") + '<section class="card"><p class="empty">Cet écran n\'a pas pu s\'afficher (' + e(er.message) + '). Les autres onglets marchent.</p></section>';
    }
    $("m").innerHTML = html;
    document.title = "Respire · " + ({ jour: "aujourd'hui", resa: "réservations", valider: "à valider", pieces: "mes pièces", depots: "en préparation", guide: "mode d'emploi", recherche: "recherche", todo: "todo", postit: "post-it", mails: "mails", stats: "statistiques", comptes: "comptes" }[view] || "back-office");
  }
  function go(v) { if (v === "mails" && D) chargerMails(mailsDossier); if (v === "stats") chargerStats(); if (v === "comptes") chargerComptes(); view = v; if (v !== "guide") guideCible = ""; if (v !== "recherche") { query = ""; $("q").value = ""; } closePanel(); draw(); window.scrollTo(0, 0); }

  /* ---------- Statistiques : visites (service Cloudflare, compteurs anonymes) + ventes (registre) ---------- */
  var ST = null, VS = null, stPeriode = 30, stErr = "", stCharge = false;
  var SRC_LIB = [["instagram", "Instagram", "#e0508f"], ["google", "Google", "#2442ce"], ["direct", "Direct", "#d99a00"], ["autre", "Autres sites", "#3aa37a"]];
  function chargerStats() {
    stErr = "";
    run("adminStats", [T], function (r) { ST = r; if (view === "stats") draw(); }, function (er) { stErr = er.message; if (view === "stats") draw(); });
    if (!mailBranche()) { VS = { lignes: [] }; return; }
    fetch(window.RESPIRE.mail + "/stats", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ t: T, jours: 400 }) })
      .then(function (r) { return r.json(); }).then(function (r) { VS = r.ok ? r : { lignes: [], err: r.error }; if (view === "stats") draw(); }, function () { VS = { lignes: [], err: "Service des visites injoignable." }; if (view === "stats") draw(); });
  }
  function jourISO(t) { return new Date(t).toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }); }
  function euros(n) { return Math.round(n).toLocaleString("fr-FR") + " €"; }
  function evol(a, b) { if (!b) return ""; var d = Math.round((a - b) / b * 100); return '<i class="' + (d >= 0 ? "up" : "down") + '">' + (d >= 0 ? "+" : "") + d + " %</i>"; }
  function vStats() {
    if (!ST && !stErr && !stCharge) { stCharge = true; chargerStats(); }
    if (!ST || !VS) return hello("Statistiques", "Chargement…") + (stErr ? '<section class="card"><p class="empty">' + e(stErr) + "</p></section>" : "");
    var now = ST.maintenant, N = stPeriode, debut = jourISO(now - (N - 1) * 864e5), avant = jourISO(now - (2 * N - 1) * 864e5);
    var L = VS.lignes || [], dans = L.filter(function (r) { return r.jour >= debut; }), prec = L.filter(function (r) { return r.jour >= avant && r.jour < debut; });
    var somme = function (rs, ev) { return rs.reduce(function (n, r) { return n + (r.evt === ev ? r.n : 0); }, 0); };
    var vSt = ST.ventes.filter(function (v) { return v.le && v.le >= now - N * 864e5; }), vPr = ST.ventes.filter(function (v) { return v.le && v.le >= now - 2 * N * 864e5 && v.le < now - N * 864e5; });
    var ca = function (vs) { return vs.reduce(function (n, v) { return n + v.nb * v.prix; }, 0); }, nbv = function (vs) { return vs.reduce(function (n, v) { return n + v.nb; }, 0); };
    var resaP = ST.resas.filter(function (r) { return r.creeLe && r.creeLe >= now - N * 864e5; });
    var premier = L.length ? L[0].jour : null;
    var tiles = [["Visites", somme(dans, "visite"), evol(somme(dans, "visite"), somme(prec, "visite"))], ["Pièces regardées", somme(dans, "piece"), evol(somme(dans, "piece"), somme(prec, "piece"))],
      ["« Je la veux »", somme(dans, "veux"), ""], ["Réservations", resaP.length, ""], ["Exemplaires vendus", nbv(vSt), evol(nbv(vSt), nbv(vPr))], ["Chiffre d'affaires", euros(ca(vSt)), evol(ca(vSt), ca(vPr))]];
    var h = hello("Statistiques", "Ce qui se passe sur le site et ce qui se vend.") +
      '<div class="stper" role="group" aria-label="Période">' + [[7, "7 jours"], [30, "30 jours"], [90, "3 mois"], [365, "12 mois"]].map(function (x) { return '<button type="button" data-stper="' + x[0] + '" class="' + (N === x[0] ? "on" : "") + '">' + x[1] + "</button>"; }).join("") +
      (premier ? '<span class="q">Visites comptées depuis le ' + fmtD(premier, { day: "numeric", month: "long", year: "numeric" }) + "</span>" : '<span class="q">Les visites sont comptées à partir d\'aujourd\'hui.</span>') + "</div>" +
      '<div class="kpis">' + tiles.map(function (t) { return '<div class="kpi"><span>' + e(t[0]) + "</span><b>" + e(t[1]) + "</b>" + t[2] + "</div>"; }).join("") + "</div>" +
      '<div class="cards"><div class="col">' + carteVisites(dans, debut, N) + carteEntonnoir(dans, resaP, vSt) + carteTop(dans) + '</div><div class="col">' + carteCA(now) + carteSources(dans) + carteTypes() + carteResas() + "</div></div>";
    if (VS.err) h += '<p class="q">' + e(VS.err) + "</p>";
    return h;
  }
  // Visites par jour (ou par semaine au-delà de 3 mois), empilées par provenance
  function carteVisites(rs, debut, N) {
    var pas = N > 90 ? 7 : 1, nb = Math.ceil(N / pas), t0 = parseISO(debut).getTime(), seaux = [];
    for (var i = 0; i < nb; i++) seaux.push({ t: t0 + i * pas * 864e5, s: { instagram: 0, google: 0, direct: 0, autre: 0 }, n: 0 });
    rs.forEach(function (r) { if (r.evt !== "visite") return; var k = Math.floor(dayDiff(r.jour, debut) / pas); if (seaux[k]) { seaux[k].s[r.src] = (seaux[k].s[r.src] || 0) + r.n; seaux[k].n += r.n; } });
    var max = Math.max(1, Math.max.apply(null, seaux.map(function (b) { return b.n; }))), W = 640, H = 180, bw = W / nb, g = Math.min(2, bw * 0.2);
    var bars = seaux.map(function (b, i) {
      var y = H, d = new Date(b.t), lab = d.toLocaleDateString("fr-FR", { weekday: pas === 1 ? "short" : undefined, day: "numeric", month: "short" });
      var segs = SRC_LIB.map(function (sx) { var v = b.s[sx[0]], hh = v / max * (H - 8); if (!v) return ""; y -= hh; return '<rect x="' + (i * bw + g / 2).toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + Math.max(1, bw - g).toFixed(1) + '" height="' + Math.max(0, hh - 1).toFixed(1) + '" rx="2" fill="' + sx[2] + '"/>'; }).join("");
      var tip = (pas === 1 ? lab : "semaine du " + lab) + " : " + b.n + " visite" + (b.n > 1 ? "s" : "") + (b.n ? " (" + SRC_LIB.filter(function (sx) { return b.s[sx[0]]; }).map(function (sx) { return sx[1] + " " + b.s[sx[0]]; }).join(", ") + ")" : "");
      return '<g class="hov"><title>' + e(tip) + '</title><rect x="' + (i * bw) + '" y="0" width="' + bw + '" height="' + H + '" fill="transparent"/>' + segs + "</g>";
    }).join("");
    var axe = [0, Math.floor(nb / 2), nb - 1].map(function (i) { var d = new Date(seaux[i].t); return '<text x="' + (i * bw + bw / 2) + '" y="' + (H + 16) + '" text-anchor="' + (i === 0 ? "start" : i === nb - 1 ? "end" : "middle") + '">' + d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) + "</text>"; }).join("");
    return '<section class="card"><div class="card-h"><h2>Visites<span class="sub">par ' + (pas === 1 ? "jour" : "semaine") + ", selon d'où elles viennent</span></h2></div>" + legende() +
      '<svg class="ch" viewBox="0 0 ' + W + " " + (H + 22) + '" role="img" aria-label="Visites par jour, par provenance"><line x1="0" x2="' + W + '" y1="' + H + '" y2="' + H + '" class="ax"/><text x="0" y="10" class="mx">' + max + "</text>" + bars + axe + "</svg></section>";
  }
  function legende() { return '<div class="leg">' + SRC_LIB.map(function (sx) { return '<span><i style="background:' + sx[2] + '"></i>' + sx[1] + "</span>"; }).join("") + "</div>"; }
  // Du regard à la vente : chaque étape, sa largeur relative à la première, et la part qui continue
  function carteEntonnoir(rs, resaP, vSt) {
    var som = function (ev) { return rs.reduce(function (n, r) { return n + (r.evt === ev ? r.n : 0); }, 0); };
    var et = [["Visites", som("visite")], ["Ont ouvert une pièce", som("piece")], ["Ont cliqué « Je la veux »", som("veux")], ["Ont réservé", resaP.length], ["Ventes (site et hors site)", vSt.length]];
    var max = Math.max(1, et[0][1]);
    return '<section class="card"><div class="card-h"><h2>Du regard à la vente<span class="sub">sur la période</span></h2></div><div class="funnel">' + et.map(function (x, i) {
      var pc = i && et[i - 1][1] && x[1] <= et[i - 1][1] ? Math.round(x[1] / et[i - 1][1] * 100) + " % de l'étape d'avant" : "";
      return '<div class="fn"><div class="fl"><b>' + x[1] + "</b> " + e(x[0]) + (pc ? ' <span class="q">· ' + pc + "</span>" : "") + '</div><div class="fb"><i style="width:' + Math.max(0.6, x[1] / max * 100).toFixed(1) + '%"></i></div></div>';
    }).join("") + '</div><p class="q">Les réservations et ventes comptent aussi les clients venus par Instagram ou en direct.</p></section>';
  }
  // Chiffre d'affaires des 12 derniers mois
  function carteCA(now) {
    var d = new Date(now), mois = [];
    for (var i = 11; i >= 0; i--) { var m = new Date(d.getFullYear(), d.getMonth() - i, 1); mois.push({ y: m.getFullYear(), m: m.getMonth(), ca: 0, nb: 0 }); }
    ST.ventes.forEach(function (v) { if (!v.le) return; var x = new Date(v.le); mois.forEach(function (m) { if (m.y === x.getFullYear() && m.m === x.getMonth()) { m.ca += v.nb * v.prix; m.nb += v.nb; } }); });
    var max = Math.max(1, Math.max.apply(null, mois.map(function (m) { return m.ca; }))), W = 640, H = 160, bw = W / 12, an = mois.filter(function (m) { return m.y === d.getFullYear(); }).reduce(function (n, m) { return n + m.ca; }, 0);
    var MC = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
    var bars = mois.map(function (m, i) {
      var hh = m.ca / max * (H - 20), x = i * bw + 6, last = i === 11;
      return '<g class="hov"><title>' + e(MC[m.m] + " " + m.y + " : " + euros(m.ca) + " · " + m.nb + " exemplaire" + (m.nb > 1 ? "s" : "")) + '</title><rect x="' + (i * bw) + '" y="0" width="' + bw + '" height="' + H + '" fill="transparent"/>' +
        (m.ca ? '<rect x="' + x + '" y="' + (H - hh) + '" width="' + (bw - 12) + '" height="' + hh + '" rx="3" fill="' + (last ? "#2442ce" : "#9aa8e8") + '"/>' : "") +
        ((m.ca === max && m.ca) || (last && m.ca) ? '<text x="' + (x + (bw - 12) / 2) + '" y="' + (H - hh - 5) + '" text-anchor="middle" class="vl">' + euros(m.ca) + "</text>" : "") +
        '<text x="' + (i * bw + bw / 2) + '" y="' + (H + 16) + '" text-anchor="middle">' + MC[m.m] + "</text></g>";
    }).join("");
    return '<section class="card"><div class="card-h"><h2>Chiffre d\'affaires<span class="sub">par mois · ' + euros(an) + " depuis janvier</span></h2></div>" +
      '<svg class="ch" viewBox="0 0 ' + W + " " + (H + 22) + '" role="img" aria-label="Chiffre d\'affaires par mois"><line x1="0" x2="' + W + '" y1="' + H + '" y2="' + H + '" class="ax"/>' + bars + "</svg>" +
      '<p class="q">Ventes notées par « C\'est vendu » et « Vendu hors site », au prix affiché.</p></section>';
  }
  function carteSources(rs) {
    var parSrc = {}, parApp = { mobile: 0, ordi: 0 }, tot = 0;
    rs.forEach(function (r) { if (r.evt !== "visite") return; parSrc[r.src] = (parSrc[r.src] || 0) + r.n; parApp[r.app] = (parApp[r.app] || 0) + r.n; tot += r.n; });
    if (!tot) return '<section class="card"><h2>D\'où viennent les visiteurs</h2><p class="empty">Pas encore de visite comptée sur la période.</p></section>';
    var barre = function (parts) { return '<div class="part">' + parts.map(function (p) { return p[1] ? '<i style="flex:' + p[1] + ";background:" + p[2] + '" title="' + e(p[0] + " : " + Math.round(p[1] / tot * 100) + " %") + '"></i>' : ""; }).join("") + "</div>"; };
    var lignes = function (parts) { return '<div class="partl">' + parts.map(function (p) { return '<span><i style="background:' + p[2] + '"></i>' + e(p[0]) + " <b>" + Math.round(p[1] / tot * 100) + " %</b></span>"; }).join("") + "</div>"; };
    var src = SRC_LIB.map(function (sx) { return [sx[1], parSrc[sx[0]] || 0, sx[2]]; }), app = [["Téléphone", parApp.mobile, "#2442ce"], ["Ordinateur", parApp.ordi, "#d99a00"]];
    return '<section class="card"><h2>D\'où viennent les visiteurs</h2>' + barre(src) + lignes(src) + '<div class="lab">Sur quel appareil</div>' + barre(app) + lignes(app) + "</section>";
  }
  // Les pièces les plus regardées, avec les clics « Je la veux »
  function carteTop(rs) {
    var vues = {}, veux = {};
    rs.forEach(function (r) { if (!r.piece) return; if (r.evt === "piece") vues[r.piece] = (vues[r.piece] || 0) + r.n; if (r.evt === "veux") veux[r.piece] = (veux[r.piece] || 0) + r.n; });
    var noms = {}; ST.pieces.forEach(function (p) { noms[p.id] = p; });
    var top = Object.keys(vues).filter(function (id) { return noms[id]; }).sort(function (a, b) { return vues[b] - vues[a]; }).slice(0, 8);
    if (!top.length) return '<section class="card"><h2>Les pièces les plus regardées</h2><p class="empty">Rien encore sur la période.</p></section>';
    var max = vues[top[0]];
    return '<section class="card"><div class="card-h"><h2>Les pièces les plus regardées<span class="sub">ouvertures · « Je la veux »</span></h2></div>' + top.map(function (id) {
      var p = noms[id];
      return '<div class="tp">' + (VIGN[id] ? '<img src="' + VIGN[id] + '" alt="">' : "<span></span>") + '<div class="tpx"><div class="t1">' + e(p.titre) + (p.statut === "vendue" ? ' <span class="pill">vendue</span>' : "") + '</div><div class="fb"><i style="width:' + (vues[id] / max * 100).toFixed(1) + '%"></i></div></div><b>' + vues[id] + '</b><span class="q">' + (veux[id] || 0) + "</span></div>";
    }).join("") + "</section>";
  }
  // Ce qui se vend : par type, exemplaires vendus sur mis en ligne, et délai moyen avant la première vente
  function carteTypes() {
    var T2 = {};
    ST.pieces.forEach(function (p) { var t = T2[p.type] = T2[p.type] || { total: 0, vendus: 0, delais: [] }; t.total += p.total; t.vendus += Math.min(p.vendus, p.total); });
    var prem = {}; ST.ventes.forEach(function (v) { if (v.le && (!prem[v.pieceId] || v.le < prem[v.pieceId])) prem[v.pieceId] = v.le; });
    ST.pieces.forEach(function (p) { if (prem[p.id] && p.publieLe && T2[p.type]) T2[p.type].delais.push((prem[p.id] - p.publieLe) / 864e5); });
    var types = Object.keys(T2).sort(function (a, b) { return T2[b].total - T2[a].total; });
    if (!types.length) return "";
    var piv = function (t) { if (t === "deco") return "Décos"; var w = t.charAt(0).toUpperCase() + t.slice(1); return /[sx]$/.test(w) ? w : w + "s"; };
    return '<section class="card"><div class="card-h"><h2>Ce qui se vend<span class="sub">exemplaires vendus sur mis en ligne</span></h2></div>' + types.map(function (t) {
      var x = T2[t], dl = x.delais.length ? Math.max(0, Math.round(x.delais.reduce(function (a, b) { return a + b; }, 0) / x.delais.length)) : null;
      return '<div class="tp ty"><div class="tpx"><div class="t1">' + e(piv(t)) + '</div><div class="fb vend"><i style="width:' + (x.total ? x.vendus / x.total * 100 : 0).toFixed(1) + '%"></i></div></div><b>' + x.vendus + " / " + x.total + '</b><span class="q">' + (dl != null ? "vendu en " + dl + " j" : "") + "</span></div>";
    }).join("") + '<p class="q">« vendu en » : temps moyen entre la mise en ligne et la première vente.</p></section>';
  }
  function carteResas() {
    var c = { vendue: 0, annulee: 0, ouverte: 0 }, dl = [];
    ST.resas.forEach(function (r) { c[r.statut] = (c[r.statut] || 0) + 1; if (r.statut === "vendue" && r.closLe && r.creeLe) dl.push((r.closLe - r.creeLe) / 864e5); });
    var tot = c.vendue + c.annulee + c.ouverte; if (!tot) return "";
    var parts = [["Devenues des ventes", c.vendue, "#2442ce"], ["Annulées", c.annulee, "#e0508f"], ["En cours", c.ouverte, "#d99a00"]];
    return '<section class="card"><h2>Que deviennent les réservations</h2><div class="part">' + parts.map(function (p) { return p[1] ? '<i style="flex:' + p[1] + ";background:" + p[2] + '"></i>' : ""; }).join("") + "</div>" +
      '<div class="partl">' + parts.map(function (p) { return '<span><i style="background:' + p[2] + '"></i>' + e(p[0]) + " <b>" + p[1] + "</b></span>"; }).join("") + "</div>" +
      (dl.length ? '<p class="q">Entre la réservation et la vente : ' + Math.round(dl.reduce(function (a, b) { return a + b; }, 0) / dl.length * 10) / 10 + " jours en moyenne. " + (ST.alertes ? ST.alertes + " personne" + (ST.alertes > 1 ? "s attendent" : " attend") + " qu'une pièce réservée se libère." : "") + "</p>" : "") + "</section>";
  }

  /* ---------- Todo et Post-it (repris de l'appli Pilotage, enregistrés dans le registre) ---------- */
  var TSTAT = ["À faire", "En cours", "Terminé"], PRIO = ["Haute", "Moyenne", "Basse"];
  var PCOL = [["", "Blanc"], ["y", "Jaune"], ["c", "Corail"], ["t", "Turquoise"], ["g", "Vert"], ["b", "Bleu"]];
  var todoVue = "echeances", todoFiltre = "", todoFaites = false, pq = "", PNEW = { titre: "", texte: "", couleur: "" };
  function pad(n) { return String(n).padStart(2, "0"); }
  function isoOf(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function todayISO() { return isoOf(new Date()); }
  function parseISO(s) { var m = String(s || "").match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? new Date(+m[1], m[2] - 1, +m[3]) : null; }
  function addDays(iso, n) { var d = parseISO(iso); d.setDate(d.getDate() + n); return isoOf(d); }
  function dayDiff(a, b) { return Math.round((parseISO(a) - parseISO(b)) / 864e5); }
  function fmtD(iso, o) { var d = parseISO(iso); return d ? d.toLocaleDateString("fr-FR", o || { weekday: "short", day: "numeric", month: "short" }) : ""; }
  function newId() { return (window.crypto && crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()).replace(/-/g, ""); }
  function notes(g) { return (D.notes || []).filter(function (n) { return n.genre === g; }); }
  function note(id) { return (D.notes || []).filter(function (n) { return n.id === id; })[0]; }
  function isDone(t) { return t.statut === "Terminé"; }
  function dueKind(t) { if (!t.echeance || isDone(t)) return ""; var d = dayDiff(t.echeance, todayISO()); return d < 0 ? "late" : d === 0 ? "today" : d <= 7 ? "soon" : ""; }
  function dueLabel(t) {
    if (!t.echeance) return ""; var d = dayDiff(t.echeance, todayISO());
    if (isDone(t)) return fmtD(t.echeance);
    if (d < 0) return d === -1 ? "Hier" : "En retard de " + -d + " j";
    return d === 0 ? "Aujourd'hui" : d === 1 ? "Demain" : fmtD(t.echeance);
  }
  function dueShort(t) {
    if (!t.echeance) return ""; var d = dayDiff(t.echeance, todayISO());
    if (!isDone(t)) { if (d < 0) return "−" + -d + " j"; if (d === 0) return "Auj."; if (d === 1) return "Dem."; }
    return fmtD(t.echeance, { day: "numeric", month: "short" });
  }
  function byDue(a, b) { return (a.echeance || "9999").localeCompare(b.echeance || "9999") || ((PRIO.indexOf(a.priorite) + 1) || 9) - ((PRIO.indexOf(b.priorite) + 1) || 9); }
  var WD = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
  // Saisie rapide : « Émailler les bols vendredi !h » -> échéance vendredi, priorité haute
  function parseQuick(str) {
    var s = " " + str + " ", pr = null, due = null;
    s = s.replace(/\s!(haute|h|moyenne|moy|m|basse|b)(?=\s)/i, function (m, p) { pr = { h: "Haute", m: "Moyenne", b: "Basse" }[p[0].toLowerCase()]; return " "; });
    s = s.replace(/\s(\d{1,2})[\/.](\d{1,2})(?:[\/.](\d{2,4}))?(?=\s)/, function (m, d, mo, y) {
      var t = new Date(), yy = y ? (+y < 100 ? 2000 + +y : +y) : t.getFullYear(), dt = new Date(yy, mo - 1, +d);
      if (!y && dt < new Date(t.getFullYear(), t.getMonth(), t.getDate())) dt = new Date(yy + 1, mo - 1, +d);
      due = isoOf(dt); return " ";
    });
    s = s.replace(/\s(demain|aujourd'hui|auj|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)(?=\s)/i, function (m, w) {
      w = norm(w); var t = todayISO();
      if (w === "demain") due = addDays(t, 1); else if (w.indexOf("auj") === 0) due = t;
      else { var k = WD.indexOf(w); due = addDays(t, ((k - new Date().getDay() + 7) % 7) || 7); }
      return " ";
    });
    return { titre: s.trim().replace(/\s+/g, " "), priorite: pr, echeance: due };
  }
  // Enregistrement : l'écran change tout de suite, le registre suit dans l'ordre (une écriture à la fois)
  var file = Promise.resolve();
  function envoi(fn, args, ok) {
    file = file.then(function () {
      return new Promise(function (res) { run(fn, args, function (r) { if (ok) ok(r); res(); }, function (er) { toast("Pas enregistré : " + er.message, true); res(); }); });
    });
  }
  function saveNote(n, sansDessin) {
    n.majLe = Date.now(); modifs[n.id] = n;
    if (!note(n.id)) D.notes.push(n);
    envoi("noteSave", [T, n]);
    if (!sansDessin) draw();
  }
  function removeNote(id, label) {
    var old = note(id); if (!old) return;
    D.notes = D.notes.filter(function (n) { return n.id !== id; }); modifs[id] = null;
    envoi("noteDelete", [T, id]); closePanel(); draw();
    toastUndo(label + " supprimé" + (label === "Tâche" ? "e" : ""), function () { D.notes.push(old); saveNote(old); });
  }
  function toastUndo(m, undo) {
    var x = $("toast"); x.innerHTML = e(m) + ' <button type="button" class="undo">Annuler</button>'; x.className = "toast"; x.style.display = "block";
    x.querySelector(".undo").onclick = function () { x.style.display = "none"; undo(); };
    clearTimeout(x._t); x._t = setTimeout(function () { x.style.display = "none"; }, 6000);
  }
  function newTask(q) {
    var t = { id: newId(), genre: "todo", titre: q.titre || "Nouvelle tâche", texte: q.texte || "", statut: "À faire", priorite: q.priorite || null, echeance: q.echeance || null, creeLe: Date.now() };
    saveNote(t, true); return t;
  }
  function setStatut(t, st) { t.statut = st; t.faitLe = st === "Terminé" ? Date.now() : null; saveNote(t); }
  function quickBar(id) {
    return '<form class="quick" data-quick="' + id + '"><span class="plus" aria-hidden="true">+</span><input id="' + id + '" autocomplete="off" placeholder="Ajouter une tâche…" aria-label="Ajouter une tâche" ' +
      'title="Astuces : « demain », « vendredi », « 15/12 » pour l\'échéance ; « !h », « !m », « !b » pour la priorité. Raccourci : touche n"><button class="b1" type="submit">Ajouter</button></form><div class="qprev" id="' + id + '-prev"></div>';
  }
  function taskRow(t, court) {
    var dk = dueKind(t);
    return '<div class="trow' + (isDone(t) ? " fait" : "") + '" data-task="' + e(t.id) + '"><button type="button" class="chk" data-tact="done" data-id="' + e(t.id) + '" aria-label="' + (isDone(t) ? "Rouvrir" : "Marquer comme faite") + '"></button>' +
      '<span class="ttl" title="' + e(t.titre) + '">' + e(t.titre) + "</span>" + (t.texte ? '<span class="tnote" title="Une note">✎</span>' : "") + '<span class="tmeta">' +
      (t.priorite ? '<span class="dot p-' + e(t.priorite) + '" title="Priorité ' + e(t.priorite) + '"></span>' : "") +
      (t.echeance ? '<span class="due ' + dk + '">' + e(court ? dueShort(t) : dueLabel(t)) + "</span>" : "") +
      (court ? "" : '<button type="button" class="pill st-' + norm(t.statut).replace(/[^a-z]/g, "") + '" data-tact="cycle" data-id="' + e(t.id) + '" title="Changer le statut">' + e(t.statut) + "</button>") +
      "</span></div>";
  }
  function todoCompte() {
    var o = notes("todo").filter(function (t) { return !isDone(t); });
    return { ouvertes: o.length, retard: o.filter(function (t) { return dueKind(t) === "late"; }).length };
  }
  function carteTodo() {
    var o = notes("todo").filter(function (t) { return !isDone(t); }).sort(byDue);
    var g = function (k) { return o.filter(function (t) { return dueKind(t) === k; }); };
    var late = g("late"), tod = g("today"), soon = g("soon");
    var h = "";
    if (late.length) h += '<div class="lab late">En retard · ' + late.length + "</div>" + late.map(function (t) { return taskRow(t, true); }).join("");
    h += '<div class="lab">Aujourd\'hui · ' + tod.length + "</div>" + (tod.length ? tod.map(function (t) { return taskRow(t, true); }).join("") : '<p class="q0">Rien à échéance aujourd\'hui.</p>');
    if (soon.length) h += '<div class="lab">Dans les 7 jours · ' + soon.length + "</div>" + soon.map(function (t) { return taskRow(t, true); }).join("");
    var tard = o.filter(function (t) { return t.echeance && !dueKind(t); }), sans = o.filter(function (t) { return !t.echeance; });
    if (tard.length) h += '<div class="lab">Plus tard · ' + tard.length + "</div>" + tard.map(function (t) { return taskRow(t, true); }).join("");
    if (sans.length) h += '<div class="lab">Sans échéance · ' + sans.length + "</div>" + sans.map(function (t) { return taskRow(t, true); }).join("");
    return '<section class="card"><div class="card-h"><h2>Ma todo<span class="sub">' + o.length + " ouverte" + (o.length > 1 ? "s" : "") + '</span></h2><button class="lnk" data-view="todo">Tout voir ›</button></div>' + quickBar("qj") + h + "</section>";
  }
  function vTodo() {
    var f = norm(todoFiltre), all = notes("todo").filter(function (t) { return !f || norm(t.titre + " " + t.texte).indexOf(f) >= 0; }).sort(byDue);
    var vis = all.filter(function (t) { return todoFaites || !isDone(t); });
    var outils = '<div class="ttools"><div class="seg">' + [["echeances", "Échéances"], ["kanban", "Kanban"]].map(function (v) { return '<button type="button" data-tvue="' + v[0] + '" class="' + (todoVue === v[0] ? "on" : "") + '">' + v[1] + "</button>"; }).join("") + "</div>" +
      '<input id="tq" type="search" placeholder="Filtrer…" value="' + e(todoFiltre) + '" aria-label="Filtrer les tâches">' +
      '<label class="tcb"><input type="checkbox" id="tfaites"' + (todoFaites ? " checked" : "") + "> Terminées</label><span class=\"q0\">" + vis.length + " affichée" + (vis.length > 1 ? "s" : "") + "</span></div>";
    var corps;
    if (todoVue === "kanban") {
      corps = '<div class="kan">' + TSTAT.map(function (st) {
        var l = all.filter(function (t) { return t.statut === st; });
        if (st === "Terminé" && !todoFaites) l = l.sort(function (a, b) { return (b.faitLe || 0) - (a.faitLe || 0); }).slice(0, 15);
        return '<div class="kcol" data-drop="' + st + '"><div class="kh">' + st + " · " + l.length + "</div>" + l.map(function (t) {
          return '<div class="kcard' + (isDone(t) ? " fait" : "") + '" draggable="true" data-drag="' + e(t.id) + '" data-task="' + e(t.id) + '"><div class="ttl">' + e(t.titre) + '</div><div class="tmeta">' +
            (t.priorite ? '<span class="dot p-' + e(t.priorite) + '"></span>' : "") + (t.echeance ? '<span class="due ' + dueKind(t) + '">' + e(dueShort(t)) + "</span>" : "") + "</div></div>";
        }).join("") + "</div>";
      }).join("") + "</div>";
    } else {
      var G = [["En retard", function (t) { return dueKind(t) === "late"; }, "late"], ["Aujourd'hui", function (t) { return dueKind(t) === "today"; }], ["Dans les 7 jours", function (t) { return dueKind(t) === "soon"; }],
        ["Plus tard", function (t) { return !isDone(t) && t.echeance && !dueKind(t); }], ["Sans échéance", function (t) { return !isDone(t) && !t.echeance; }], ["Terminées", isDone]];
      corps = G.map(function (g) {
        var l = vis.filter(g[1]); if (g[0] === "Terminées") l.sort(function (a, b) { return (b.faitLe || 0) - (a.faitLe || 0); });
        return l.length ? '<div class="lab' + (g[2] ? " late" : "") + '">' + g[0] + " · " + l.length + "</div>" + l.map(function (t) { return taskRow(t); }).join("") : "";
      }).join("") || '<p class="empty">' + (f ? "Aucune tâche ne correspond." : "Rien dans ta todo. Ajoute une tâche ci-dessus.") + "</p>";
      corps = '<section class="card">' + corps + "</section>";
    }
    return '<div class="hello"><div><h1>Todo</h1><p>Ce que tu as à faire, à l\'atelier ou ailleurs. Clique une tâche pour l\'ouvrir.</p></div><div class="qwrap">' + quickBar("qt") + "</div></div>" + outils + corps;
  }
  function panelTask(t) {
    var td = todayISO(), ven = addDays(td, ((5 - new Date().getDay() + 7) % 7) || 7), x = new Date(), fin = isoOf(new Date(x.getFullYear(), x.getMonth() + 1, 0));
    openPanel('<header><button type="button" class="dt-check' + (isDone(t) ? " on" : "") + '" data-tact="done" data-id="' + e(t.id) + '" aria-label="Marquer comme faite"></button>' +
      '<textarea class="dtitle' + (isDone(t) ? " isdone" : "") + '" data-tf="titre" rows="1" aria-label="Titre">' + e(t.titre) + '</textarea><button class="x" data-close aria-label="Fermer">×</button></header>' +
      '<p class="hint">Créée le ' + (t.creeLe ? new Date(t.creeLe).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) : "?") + (t.faitLe && isDone(t) ? " · terminée le " + new Date(t.faitLe).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) : "") + "</p>" +
      '<div class="props"><span>Statut</span><div class="seg">' + TSTAT.map(function (s) { return '<button type="button" data-tset="statut" data-v="' + s + '" class="' + (t.statut === s ? "on" : "") + '">' + s + "</button>"; }).join("") + "</div>" +
      '<span>Priorité</span><div class="seg">' + PRIO.map(function (p) { return '<button type="button" data-tset="priorite" data-v="' + p + '" class="' + (t.priorite === p ? "on" : "") + '"><span class="dot p-' + p + '"></span>' + p + "</button>"; }).join("") + "</div>" +
      '<span>Échéance</span><div><input type="date" data-tf="echeance" value="' + e(t.echeance || "") + '"><div class="qlinks">' +
      [[td, "Auj."], [addDays(td, 1), "Demain"], [ven, "Vendredi"], [addDays(td, 7), "+1 sem."], [fin, "Fin de mois"], ["", "✕"]].map(function (q) { return '<button type="button" data-tset="echeance" data-v="' + q[0] + '">' + q[1] + "</button>"; }).join("") + "</div></div></div>" +
      '<label for="t_notes">Notes</label><textarea id="t_notes" data-tf="texte" rows="7" placeholder="Détails, idées, liens…">' + e(t.texte || "") + "</textarea>" +
      '<p style="margin-top:22px"><button type="button" class="b2 danger" data-tdel="' + e(t.id) + '">Supprimer la tâche</button></p>');
    $("panel").dataset.note = t.id;
  }
  // Post-it
  function pcls(c) { return "pc-" + (c || "w"); }
  // Les post-it sont du texte : les anciennes listes à cocher s'affichent en lignes (✓ pour ce qui était coché)
  function texteDe(o) { return o.items ? o.items.map(function (i) { return (i.done ? "✓ " : "– ") + i.t; }).join("\n") : o.texte || ""; }
  function postitCard(o) {
    return '<div class="pcard ' + pcls(o.couleur) + '"><button type="button" class="pin' + (o.epingle ? " on" : "") + '" data-pact="pin" data-id="' + e(o.id) + '" title="' + (o.epingle ? "Désépingler" : "Épingler") + '">📌</button>' +
      (o.titre ? '<div class="pt">' + e(o.titre) + "</div>" : "") +
      '<div class="ptx">' + e(texteDe(o)) + "</div>" +
      '<div class="pft"><span>' + (o.majLe ? new Date(o.majLe).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) : "") + '</span><span class="pfr">' +
      PCOL.map(function (c) { return '<button type="button" class="pdot ' + pcls(c[0]) + '" data-pact="color" data-id="' + e(o.id) + '" data-c="' + c[0] + '" title="' + c[1] + '"></button>'; }).join("") +
      '<button type="button" class="pbt" data-pact="edit" data-id="' + e(o.id) + '" title="Modifier">✎</button><button type="button" class="pbt" data-pact="task" data-id="' + e(o.id) + '" title="Transformer en tâche">→✓</button><button type="button" class="pbt" data-pact="del" data-id="' + e(o.id) + '" title="Supprimer">🗑</button></span></div></div>';
  }
  function vPostit() {
    var q = norm(pq), all = notes("postit").filter(function (o) { return !q || norm(o.titre + " " + o.texte + " " + (o.items || []).map(function (i) { return i.t; }).join(" ")).indexOf(q) >= 0; })
      .sort(function (a, b) { return (b.majLe || b.creeLe || 0) - (a.majLe || a.creeLe || 0); });
    var pin = all.filter(function (o) { return o.epingle; }), oth = all.filter(function (o) { return !o.epingle; }), n = PNEW;
    return '<div class="hello"><div><h1>Post-it</h1><p>Tes pense-bêtes : idées d\'émaux, recettes, adresses, notes… Ce qui est à faire va dans la Todo.</p></div><input id="pq" type="search" class="pq" placeholder="Rechercher…" value="' + e(pq) + '" aria-label="Rechercher dans les post-it"></div>' +
      '<form class="pnew ' + pcls(n.couleur) + '" id="pnewf"><input id="pn-titre" placeholder="Titre" value="' + e(n.titre) + '" autocomplete="off"><textarea id="pn-texte" rows="' + (n.texte ? 4 : 2) + '" placeholder="Créer un post-it… (Ctrl+Entrée pour ajouter)">' + e(n.texte) + "</textarea>" +
      '<div class="pnbar">' + PCOL.map(function (c) { return '<button type="button" class="pdot ' + pcls(c[0]) + (n.couleur === c[0] ? " sel" : "") + '" data-pact="ncolor" data-c="' + c[0] + '" title="' + c[1] + '"></button>'; }).join("") +
      '<button class="b1 sm" type="submit" style="margin-left:auto">Ajouter</button></div></form>' +
      (pin.length ? '<div class="lab">📌 Épinglés</div><div class="pgrid">' + pin.map(postitCard).join("") + "</div>" : "") +
      (oth.length ? (pin.length ? '<div class="lab">Autres</div>' : '<div style="height:18px"></div>') + '<div class="pgrid">' + oth.map(postitCard).join("") + "</div>" : "") +
      (all.length ? "" : '<p class="empty" style="text-align:center">' + (q ? "Aucun post-it ne correspond." : "Tes pense-bêtes apparaîtront ici.") + "</p>");
  }
  function panelPostit(o) {
    openPanel('<header><h2>Post-it</h2><button class="x" data-close aria-label="Fermer">×</button></header><form id="pedf" class="pedit ' + pcls(o.couleur) + '" onsubmit="return false">' +
      '<input id="pe-titre" placeholder="Titre" value="' + e(o.titre) + '"><textarea id="pe-texte" rows="9" placeholder="Texte">' + e(texteDe(o)) + "</textarea></form>" +
      '<div class="save"><button type="button" data-close>Annuler</button><button type="button" class="go" data-pact="esave" data-id="' + e(o.id) + '">Enregistrer</button></div>');
  }
  function postitTexte(o, t) {
    o.texte = t; o.items = null;
  }
  function postitAction(a) {
    var id = a.dataset.id, o = note(id), k = a.dataset.pact;
    if (k === "ncolor") { PNEW.titre = $("pn-titre").value; PNEW.texte = $("pn-texte").value; PNEW.couleur = a.dataset.c; draw(); return; }
    if (!o) return;
    if (k === "pin") { o.epingle = !o.epingle; saveNote(o); }
    else if (k === "color") { o.couleur = a.dataset.c; saveNote(o); }
    else if (k === "edit") panelPostit(o);
    else if (k === "del") removeNote(id, "Post-it");
    else if (k === "esave") { o.titre = $("pe-titre").value.trim(); postitTexte(o, $("pe-texte").value); saveNote(o); closePanel(); }
    else if (k === "task") {
      var tx = texteDe(o), q = parseQuick(o.titre || tx.split("\n")[0] || "Pense-bête");
      q.texte = (o.titre ? tx : tx.split("\n").slice(1).join("\n")).trim();
      var tk = newTask(q); draw(); panelTask(tk); toast("Tâche créée depuis le post-it.");
    }
  }
  function nouveauPostit() {
    var titre = $("pn-titre").value.trim(), texte = $("pn-texte").value.trim();
    if (!titre && !texte) return;
    saveNote({ id: newId(), genre: "postit", titre: titre, texte: texte, items: null, couleur: PNEW.couleur, epingle: false, creeLe: Date.now() });
    PNEW = { titre: "", texte: "", couleur: PNEW.couleur }; draw(); $("pn-texte").focus(); toast("Post-it ajouté.");
  }
  // redessine en gardant le curseur dans le champ en cours de frappe
  function drawFocus(id) { var el = $(id), pos = el ? el.selectionStart : 0; draw(); el = $(id); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (x) { /* champ sans curseur */ } } }

  /* ---------- Panneau latéral ---------- */
  /* ---------- Comptes : recettes (ventes du site à vérifier + saisies) et dépenses ---------- */
  var TACTILE = matchMedia("(pointer: coarse)").matches;  // téléphone / tablette : appareil photo direct
  var APPLI = navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;  // ouvert depuis l'icône de l'écran d'accueil
  var CPT = null, cptCharge = false, cptAn = null, cptFiltre = "tout";
  var MOIS_C = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  var tkTimer = null;
  function chargerComptes() {
    run("adminComptes", [T, cptAn], function (r) {
      if (cptAn && r.an !== cptAn) return;  // réponse d'une autre année, arrivée après un changement d'année
      r.aVerifier = r.lignes.filter(function (l) { return l.statut === "a_verifier"; }).length;
      CPT = r; if (view === "comptes" || view === "jour") draw(); else drawNav();
      // un ticket en cours de lecture : on regarde à nouveau dans 15 s, tant que l'onglet est ouvert
      clearTimeout(tkTimer);
      if ((r.tickets || []).some(function (k) { return k.statut === "attente" && Date.now() - k.creeLe < 15 * 60000; })) tkTimer = setTimeout(function () { if (view === "comptes") chargerComptes(); }, 15000);
    }, function (er) { if (view === "comptes") toast(er.message, true); });
  }
  // « Les lignes » : tableau triable (clic sur un titre de colonne) et filtrable (type, catégorie, statut, recherche)
  var cptTri = { col: "date", dir: -1 }, cptCat = "", cptStat = "", cptQ = "", cptMois = {};
  var moisLong = function (k) { var x = k.split("-"); return new Date(Number(x[0]), Number(x[1]) - 1, 1).toLocaleDateString("fr-FR", { month: "long", year: "numeric" }); };
  var cleMois = function (t) { var d = new Date(t); return d.getFullYear() + "-" + pad(d.getMonth() + 1); };
  function tableLignes(duAn) {
    var q = norm(cptQ);
    var ls = duAn.filter(function (l) {
      return (cptFiltre === "tout" || l.sens === cptFiltre) && (!cptCat || l.categorie === cptCat) &&
        (!cptStat || (cptStat === "a_verifier") === (l.statut === "a_verifier")) && (!q || norm([l.libelle, l.note, l.categorie, l.acheteur, l.paiement, l.canal, l.evenement].join(" ")).indexOf(q) >= 0);
    });
    var cle = { date: function (l) { return l.date; }, libelle: function (l) { return norm(l.libelle); }, categorie: function (l) { return norm(l.categorie); },
      statut: function (l) { return l.statut === "a_verifier" ? 0 : 1; }, montant: function (l) { return l.sens === "depense" ? -l.montant : l.montant; } }[cptTri.col];
    ls.sort(function (a, b) { var x = cle(a), y = cle(b); return (x < y ? -1 : x > y ? 1 : b.date - a.date) * cptTri.dir; });
    var cats = []; duAn.forEach(function (l) { if (cats.indexOf(l.categorie) < 0) cats.push(l.categorie); }); cats.sort();
    var tot = ls.reduce(function (n, l) { return n + (l.sens === "depense" ? -l.montant : l.montant); }, 0);
    // tri par date : une ligne de titre par mois, repliable (le mois le plus récent ouvert ; tout ouvert pendant une recherche ou un filtre)
    var parMois = cptTri.col === "date", cherche = !!(q || cptCat || cptStat), recent = "";
    ls.forEach(function (l) { var k = cleMois(l.date); if (k > recent) recent = k; });
    var ouvert = function (k) { return cherche || (k in cptMois ? cptMois[k] : k === recent); };
    var groupes = [];
    ls.forEach(function (l) { var k = parMois ? cleMois(l.date) : ""; var g = groupes[groupes.length - 1]; if (!g || g.k !== k) groupes.push(g = { k: k, ls: [] }); g.ls.push(l); });
    var ligne = function (l) {
      return '<tr data-cptedit="' + e(l.id) + '"><td class="d">' + fmtD(isoJour(l.date), { day: "numeric", month: "short", year: "2-digit" }) + "</td>" +
        '<td class="t"><b>' + e(l.libelle) + "</b>" + (infosLigne(l) ? "<small>" + e(infosLigne(l)) + "</small>" : "") + "</td>" +
        '<td class="c"><span class="cat c-' + catCls(l.categorie) + '">' + e(l.categorie) + "</span></td>" +
        '<td class="s">' + (l.statut === "a_verifier" ? '<i class="avf">à valider</i>' : '<i class="okv">✓ validée</i>') + "</td>" +
        '<td class="num"><b class="' + (l.sens === "depense" ? "neg" : "pos") + '">' + (l.sens === "depense" ? "− " : "+ ") + eur(l.montant) + "</b></td></tr>";
    };
    var corps = groupes.map(function (g) {
      if (!g.k) return "<tbody>" + g.ls.map(ligne).join("") + "</tbody>";
      var o = ouvert(g.k), r = 0, d = 0; g.ls.forEach(function (l) { if (l.sens === "depense") d += l.montant; else r += l.montant; });
      return '<tbody class="mois' + (o ? " ouv" : "") + '" id="cm_' + g.k + '"><tr class="mh"><td colspan="5"><button type="button" data-cptmois="' + g.k + '" aria-expanded="' + o + '">' +
        '<span class="mh-t"><i class="chev" aria-hidden="true"></i>' + moisLong(g.k) + '</span><span class="mh-n">' + g.ls.length + " ligne" + (g.ls.length > 1 ? "s" : "") + "</span>" +
        '<span class="mh-s">' + (r ? '<b class="pos">+ ' + eur(r) + "</b>" : "") + (d ? '<b class="neg">− ' + eur(d) + "</b>" : "") + "</span></button></td></tr>" +
        (o ? g.ls.map(ligne).join("") : "") + "</tbody>";
    }).join("");
    var nbMois = groupes.filter(function (g) { return g.k; }).length, tousOuv = groupes.every(function (g) { return !g.k || ouvert(g.k); });
    var th = function (col, lib, cls) { var on = cptTri.col === col; return '<th class="' + (cls || "") + '"><button type="button" data-cpttri="' + col + '" class="' + (on ? "on" : "") + '">' + lib + (on ? (cptTri.dir > 0 ? " ▲" : " ▼") : "") + "</button></th>"; };
    return '<section class="card"><div class="card-h"><h2>Les lignes<span class="sub">' + ls.length + " sur " + duAn.length + "</span></h2>" +
      (nbMois > 1 && !cherche ? '<button type="button" class="lnk" data-cptmoistous="' + (tousOuv ? "0" : "1") + '">' + (tousOuv ? "Tout replier" : "Tout déplier") + "</button>" : "") + "</div>" +
      '<div class="cpt-filtres"><div class="filters">' + [["tout", "Tout"], ["recette", "Recettes"], ["depense", "Dépenses"]].map(function (f) { return '<button type="button" data-cptf="' + f[0] + '" class="' + (cptFiltre === f[0] ? "on" : "") + '">' + f[1] + "</button>"; }).join("") + "</div>" +
      '<select id="cpt_cat" aria-label="Catégorie"><option value="">Toutes catégories</option>' + cats.map(function (c) { return "<option" + (c === cptCat ? " selected" : "") + ">" + e(c) + "</option>"; }).join("") + "</select>" +
      '<select id="cpt_stat" aria-label="Statut"><option value="">Validées ou non</option><option value="a_verifier"' + (cptStat === "a_verifier" ? " selected" : "") + '>À valider</option><option value="ok"' + (cptStat === "ok" ? " selected" : "") + ">Validées</option></select>" +
      '<input type="search" id="cpt_q" placeholder="Chercher (libellé, magasin…)" value="' + e(cptQ) + '">' + "</div>" +
      (ls.length ? '<table class="cpt-t"><thead><tr>' + th("date", "Date") + th("libelle", "Libellé") + th("categorie", "Catégorie") + th("statut", "Statut") + th("montant", "Montant", "num") + "</tr></thead>" + corps + '<tfoot><tr><td colspan="4">Total des lignes affichées</td><td class="num"><b class="' + (tot < 0 ? "neg" : "pos") + '">' + (tot < 0 ? "− " : "+ ") + eur(Math.abs(tot)) + "</b></td></tr></tfoot></table>"
        : '<p class="empty">Aucune ligne ne correspond.</p>') + "</section>";
  }
  function infosLigne(l) {
    var ev = l.evenement && norm(l.evenement).indexOf(norm(l.libelle)) === 0 ? "" : l.evenement, canal = l.canal && l.canal !== "Site" && norm(l.canal) !== norm(l.libelle) ? l.canal : "";
    return [ev || (l.evenement ? "" : canal), l.paiement ? l.paiement.toLowerCase() : "", l.acheteur ? "à " + l.acheteur : "", l.note].filter(Boolean).join(" · ");
  }
  // « À valider » : les ventes du site ensemble, puis un groupe par ticket photographié
  function groupesAVerifier(aver) {
    var ventes = aver.filter(function (l) { return l.sens === "recette"; }), parTicket = {}, ordre = [];
    aver.filter(function (l) { return l.sens === "depense"; }).forEach(function (l) {
      var k = l.justificatif || "sans";
      if (!parTicket[k]) { parTicket[k] = []; ordre.push(k); }
      parTicket[k].push(l);
    });
    // un ticket reste entier tant qu'il n'est pas fini : ses lignes déjà validées restent affichées (cochées)
    ordre.forEach(function (k) {
      if (k === "sans") return;
      CPT.lignes.forEach(function (l) { if (l.justificatif === k && l.statut !== "a_verifier") parTicket[k].push(l); });
      parTicket[k].sort(function (a, b) { return (a.creeLe || 0) - (b.creeLe || 0); });
    });
    var g = [];
    if (ventes.length) g.push({ titre: "Ventes", sous: "à confirmer : ventes du site, ventes hors site, encaissements à pointer", lignes: ventes, datesParLigne: true });
    ordre.forEach(function (k) {
      var ls = parTicket[k], l0 = ls[0], mag = (l0.note.match(/^Ticket\s*([^·]*)/) || [])[1];
      var morceaux = []; ls.forEach(function (l) { l.note.split("·").slice(1).forEach(function (x) { x = x.trim(); if (morceaux.indexOf(x) < 0) morceaux.push(x); }); });
      var dbl = morceaux.filter(function (x) { return /^DOUBLON/.test(x); })[0], ecartT = morceaux.filter(function (x) { return /total du ticket/.test(x); })[0];
      g.push({ titre: k === "sans" ? "Dépenses" : "Ticket" + (mag ? " " + mag.trim() : ""), sous: fmtD(isoJour(l0.date), { day: "numeric", month: "long", year: "numeric" }) + (ecartT ? " · " + ecartT : ""),
        doublon: dbl ? dbl.replace(/^DOUBLON possible : /, "") : "", lignes: ls, photo: k === "sans" ? "" : l0.justificatif, datesParLigne: k === "sans" });
    });
    return g;
  }
  var OK_ICI = {};
  function validerIci(items) {
    var avant = [];
    items.forEach(function (x) {
      var l = CPT.lignes.filter(function (y) { return y.id === x.id; })[0]; if (!l || l.statut !== "a_verifier") return;
      avant.push({ l: l, statut: l.statut, montant: l.montant });
      l.statut = "ok"; if (x.montant !== "") l.montant = num(x.montant); OK_ICI[l.id] = 1;
    });
    CPT.aVerifier = Math.max(0, CPT.aVerifier - avant.length);
    return avant;
  }
  function catCls(c) { return String(c || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, ""); }
  function eur(n) { return (Math.round(n * 100) / 100).toLocaleString("fr-FR", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }) + " €"; }
  function isoJour(t) { var d = new Date(t); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function ca(cls, attr, ico, txt, titre) { return '<button type="button" class="ca ' + cls + '" ' + attr + ' title="' + e(titre || txt) + '">' + svg(ico) + "<span>" + e(txt) + "</span></button>"; }
  function vComptes() {
    if (!CPT) { if (!cptCharge) { cptCharge = true; chargerComptes(); } return hello("Comptes", "Chargement…"); }
    var ans = {}; (CPT.ans || []).forEach(function (a) { ans[a] = 1; });
    var an0 = new Date(CPT.maintenant).getFullYear(); ans[an0] = 1;
    if (!cptAn) cptAn = CPT.an || an0;
    var duAn = CPT.lignes.filter(function (l) { return l.date && new Date(l.date).getFullYear() === cptAn; });
    var som = function (ls, sens) { return ls.reduce(function (n, l) { return n + (l.sens === sens ? l.montant : 0); }, 0); };
    var rec = som(duAn, "recette"), dep = som(duAn, "depense");
    // les lignes validées pendant cette visite restent affichées (cochées) jusqu'au prochain chargement : on voit que c'est fait
    var aver = CPT.lignes.filter(function (l) { return l.statut === "a_verifier" || OK_ICI[l.id]; }).sort(function (a, b) { return b.date - a.date; });
    // plusieurs années : le choix de l'année se met à côté du titre
    var anH = Object.keys(ans).length > 1 ? '<span class="h-an" role="group" aria-label="Année">' + Object.keys(ans).sort().reverse().map(function (a) { return '<button type="button" data-cptan="' + a + '" class="' + (Number(a) === cptAn ? "on" : "") + (Number(a) === cptAn && CPT.an !== cptAn ? " encours" : "") + '">' + a + "</button>"; }).join("") + "</span>" : "";
    if (CPT.an && CPT.an !== cptAn) return hello("Comptes" + anH, "Chargement de " + cptAn + "…");
    var h = hello("Comptes" + anH, "Tes recettes et tes dépenses, au même endroit.") +
      // Actions : une rangée d'icônes avec un mot dessous (téléphone), des boutons icône + texte (ordinateur)
      '<div class="cpt-acts">' + (TACTILE ? ca("tk", 'data-ticket="photo"', "photo", "Ticket", "Photographier un ticket") + ca("gal", 'data-ticket="galerie"', "galerie", "Importer", "Importer une photo de ticket déjà prise") : ca("tk", 'data-ticket="galerie"', "importer", "Ticket de caisse", "Importer la photo d'un ticket de caisse")) +
      ca("rec", 'data-cptnew="recette"', "recette", "Recette") + ca("dep", 'data-cptnew="depense"', "depense", "Dépense") + ca("csv", "data-cptcsv", "exporter", "Exporter", "Exporter l'année (tableur)") +
      '<input type="file" id="f_ticket" accept="image/*" capture="environment" hidden><input type="file" id="f_ticket2" accept="image/*" hidden></div>' +
      '<div class="kpis cpt3"><div class="kpi"><span>Recettes<i class="an"> ' + cptAn + "</i></span><b>" + eur(rec) + '</b></div><div class="kpi"><span>Dépenses<i class="an"> ' + cptAn + '</i></span><b class="neg">' + eur(dep) + '</b></div><div class="kpi"><span>Solde</span><b class="' + (rec - dep < 0 ? "neg" : "") + '">' + eur(rec - dep) + '</b></div></div><div class="cpt-pile">';
    var tks = CPT.tickets || [];
    if (aver.length || tks.length) h += '<section class="card"><div class="card-h"><h2>À valider<span class="sub">' + (function (n) { return n ? n + " ligne" + (n > 1 ? "s" : "") : "tout est validé"; })(aver.filter(function (l) { return l.statut === "a_verifier"; }).length) + "</span></h2></div>" +
      tks.map(function (k) {
        return k.statut === "attente" ? '<div class="cpt-v tkw"><div class="txt"><b>Ticket en cours de lecture…</b><span class="q">Envoyé à ' + heure(k.creeLe) + " : les dépenses arrivent ici dans une minute environ.</span></div></div>"
          : '<div class="cpt-v tke"><div class="txt"><b>Ticket illisible</b><span class="q">' + e(k.erreur) + ' · <a href="https://drive.google.com/file/d/' + e(k.fichierId) + '/view" target="_blank" rel="noopener">voir la photo</a></span></div><button type="button" class="b2" data-tkmain="' + e(k.id) + '">Saisir à la main</button></div>';
      }).join("") +
      (aver.length ? '<p class="q">Confirme chaque montant, ou corrige-le (remise, prix négocié, ticket mal lu…). Clique une ligne pour changer sa catégorie.</p>' : "") +
      groupesAVerifier(aver).map(function (g) {
        var tot = g.lignes.reduce(function (n, l) { return n + l.montant; }, 0);
        return '<div class="cpt-g"><div class="cpt-gh"><div><b>' + e(g.titre) + '</b><span class="q">' + e(g.sous) + (g.lignes.length > 1 ? " · total " + eur(tot) : "") +
          (g.photo ? ' · <a class="tkl" href="' + e(g.photo) + '" target="_blank" rel="noopener">voir le ticket</a>' : "") + "</span></div>" +
          (g.lignes.filter(function (l) { return l.statut === "a_verifier"; }).length > 1 ? '<button type="button" class="b2" data-cptokall="' + e(g.lignes.filter(function (l) { return l.statut === "a_verifier"; }).map(function (l) { return l.id; }).join(",")) + '">Tout est bon</button>' : "") +
          (g.photo ? '<button type="button" class="b2 no" data-tksuppr="' + e(g.photo) + '">Supprimer le ticket</button>' : "") + "</div>" +
          (g.doublon ? '<p class="dbl">⚠ Ce ticket a sans doute déjà été scanné (' + e(g.doublon) + "). Si c'est un doublon, clique « Supprimer le ticket ».</p>" : "") +
          g.lignes.map(function (l) {
            if (l.statut !== "a_verifier") return '<div class="cpt-v fait"><span class="cat c-' + catCls(l.categorie) + '">' + e(l.categorie) + '</span>' +
              '<button type="button" class="txt lnkt" data-cptedit="' + e(l.id) + '"><b>' + e(l.libelle) + '</b></button><span class="cpt-m">' + eur(l.montant) + '</span><span class="okd">✓ validée</span></div>';
            return '<div class="cpt-v"><span class="cat c-' + catCls(l.categorie) + '">' + e(l.categorie) + '</span>' +
              '<button type="button" class="txt lnkt" data-cptedit="' + e(l.id) + '"><b>' + e(l.libelle) + "</b>" + (g.datesParLigne ? '<span class="q">' + e([fmtD(isoJour(l.date), { day: "numeric", month: "long", year: new Date(l.date).getFullYear() !== new Date(CPT.maintenant).getFullYear() ? "numeric" : undefined }), infosLigne(l)].filter(Boolean).join(" · ")) + "</span>" : "") + "</button>" +
              '<label class="cpt-m"><input type="text" inputmode="decimal" id="m_' + e(l.id) + '" value="' + (l.montant % 1 ? l.montant.toFixed(2) : String(l.montant)).replace(".", ",") + '"> €</label>' +
              '<button type="button" class="b1" data-cptok="' + e(l.id) + '" aria-label="C\'est bon">C\'est bon</button></div>';
          }).join("") + "</div>";
      }).join("") + "</section>";
    // par mois
    var mois = []; for (var i = 0; i < 12; i++) mois.push({ r: 0, d: 0 });
    duAn.forEach(function (l) { var m = new Date(l.date).getMonth(); if (l.sens === "recette") mois[m].r += l.montant; else mois[m].d += l.montant; });
    var maxM = Math.max(1, Math.max.apply(null, mois.map(function (m) { return Math.max(m.r, m.d); })));
    var cMois = '<section class="card"><h2>Mois par mois</h2><table class="cpt-mois"><thead><tr><th></th><th>Recettes</th><th>Dépenses</th><th>Solde</th></tr></thead><tbody>' +
      mois.map(function (m, i) {
        if (!m.r && !m.d) return "";
        return '<tr data-cptmoisgo="' + cptAn + "-" + pad(i + 1) + '" title="Voir les lignes de ce mois"><td>' + MOIS_C[i] + '</td><td><i class="bar r" style="width:' + (m.r / maxM * 60).toFixed(0) + 'px"></i>' + eur(m.r) + '</td><td><i class="bar d" style="width:' + (m.d / maxM * 60).toFixed(0) + 'px"></i>' + eur(m.d) + '</td><td class="' + (m.r - m.d < 0 ? "neg" : "") + '">' + eur(m.r - m.d) + "</td></tr>";
      }).join("") + "</tbody></table>" + (duAn.length ? "" : '<p class="empty">Rien de noté en ' + cptAn + ".</p>") + "</section>";
    // toutes les lignes
    var cLignes = tableLignes(duAn);
    return h + cLignes + cMois + "</div>";
  }
  // Recette : les pièces du site à cocher (en vente d'abord), avec recherche quand la liste est longue
  function piecesRecette(l) {
    var deja = l.pieceIds && l.pieceIds.length ? l.pieceIds : l.pieceId ? [l.pieceId] : [];
    var ordre = { publiee: 0, reservee: 1, vendue: 2 };
    var ps = CPT.pieces.slice().sort(function (a, b) { return (deja.indexOf(b.id) >= 0) - (deja.indexOf(a.id) >= 0) || (ordre[a.statut] || 0) - (ordre[b.statut] || 0) || norm(a.titre).localeCompare(norm(b.titre)); });
    return '<div class="pc-h"><label for="c_pcq">Pièces vendues (facultatif)</label><span id="c_pcn" class="pc-n">' + (deja.length + (l.autres || []).length ? (deja.length + (l.autres || []).length) + " pièce" + (deja.length + (l.autres || []).length > 1 ? "s" : "") : "") + "</span></div>" +
      (ps.length > 8 ? '<input id="c_pcq" type="search" placeholder="Chercher une pièce…" autocomplete="off">' : "") +
      '<div class="pc-l" id="c_pcl">' + ps.map(function (p) {
        return '<label class="pc" data-t="' + e(p.titre) + '"><input type="checkbox" name="c_pc" value="' + e(p.id) + '"' + (deja.indexOf(p.id) >= 0 ? " checked" : "") + ">" +
          (VIGN[p.id] ? '<img src="' + e(VIGN[p.id]) + '" alt="">' : '<span class="noimg"></span>') +
          "<span>" + e(p.titre) + (p.statut === "vendue" ? ' <i class="pc-s">vendue</i>' : p.statut === "reservee" ? ' <i class="pc-s">réservée</i>' : "") + "</span>" +
          '<input class="pc-p" inputmode="decimal" aria-label="Prix de vente de ' + e(p.titre) + '" data-id="' + e(p.id) + '" data-def="' + (p.prix || "") + '" value="' + String((l.prixPieces || {})[p.id] != null ? l.prixPieces[p.id] : p.prix || "").replace(".", ",") + '"><span class="hs-e">€</span></label>';
      }).join("") + "</div>" +
      '<p class="hint" id="c_rem"></p><div id="c_hors">' + (l.autres || []).map(ligneHors).join("") + '</div><button type="button" class="lnk" data-horsplus>+ Une pièce qui n\'est pas sur le site</button>';
  }
  function ligneHors(x) {
    x = x || {};
    return '<div class="hs"><input class="hs-t" maxlength="80" placeholder="Pièce (ex. bol vert)" value="' + e(x.t || "") + '">' +
      '<input class="hs-p" inputmode="decimal" placeholder="Prix" value="' + (x.p ? String(x.p).replace(".", ",") : "") + '"><span class="hs-e">€</span>' +
      '<button type="button" class="hs-x" data-horsx aria-label="Retirer cette pièce">×</button></div>';
  }
  function piecesHors() {
    return [].slice.call(document.querySelectorAll("#c_hors .hs")).map(function (r) { return { t: r.querySelector(".hs-t").value.trim(), p: r.querySelector(".hs-p").value }; }).filter(function (x) { return x.t; });
  }
  // Libellé et total recalculés à partir des pièces cochées et des pièces hors site (sauf s'ils ont été retouchés à la main)
  function majVente() {
    if (!CPT || !$("c_lib")) return;
    var ids = piecesCochees(), ps = CPT.pieces.filter(function (x) { return ids.indexOf(x.id) >= 0; }), hs = piecesHors();
    var lib = $("c_lib"), m = $("c_m"), n = $("c_pcn"), nb = ids.length + hs.length;
    if (n) n.textContent = nb ? nb + " pièce" + (nb > 1 ? "s" : "") : "";
    if (!lib.dataset.main) lib.value = ps.map(function (x) { return x.titre; }).concat(hs.map(function (x) { return x.t; })).join(" + ").slice(0, 120);
    var pp = prixPieces(), vendu = ids.reduce(function (t, id) { return t + (pp[id] || 0); }, 0);
    var tot = vendu + hs.reduce(function (t, x) { return t + num(x.p); }, 0);
    if (!m.dataset.main) m.value = tot ? String(Math.round(tot * 100) / 100).replace(".", ",") : "";
    majRemise();
  }
  // « Prix affichés : 52 € · remise : 7 € » sous la liste, dès qu'un prix de vente diffère de celui du site
  function majRemise() {
    var r = $("c_rem"); if (!r || !CPT) return;
    var ids = piecesCochees(), pp = prixPieces(), affiche = 0, vendu = 0;
    CPT.pieces.forEach(function (x) { if (ids.indexOf(x.id) >= 0) { affiche += x.prix || 0; vendu += pp[x.id] || 0; } });
    var ecart = Math.round((affiche - vendu) * 100) / 100;
    r.textContent = ids.length && ecart > 0 ? "Prix affichés : " + eur(affiche) + " · remise : " + eur(ecart) : ids.length && ecart < 0 ? "Prix affichés : " + eur(affiche) + " · " + eur(-ecart) + " de plus" : "";
  }
  // prix de vente des pièces cochées (par défaut celui du site ; modifiable pour une remise)
  function prixPieces() {
    var o = {};
    document.querySelectorAll("#c_pcl .pc").forEach(function (lb) {
      var c = lb.querySelector('input[name="c_pc"]'), p = lb.querySelector(".pc-p");
      if (c && c.checked && p) o[c.value] = num(p.value);
    });
    return o;
  }
  function piecesCochees() { return [].slice.call(document.querySelectorAll('input[name="c_pc"]:checked')).map(function (x) { return x.value; }); }
  function panneauCompte(l, sens) {
    l = l || { sens: sens, date: CPT.maintenant, libelle: "", categorie: sens === "depense" ? "Terre" : "Vente", montant: "", note: "" };
    var nouv = !l.id, cats = CPT.categories[l.sens];
    return '<header><h2>' + (nouv ? (l.sens === "depense" ? "Nouvelle dépense" : "Nouvelle recette") : (l.sens === "depense" ? "Dépense" : "Recette")) + '</h2><button class="x" data-close aria-label="Fermer">×</button></header>' +
      '<form id="cptf" data-id="' + e(l.id || "") + '" data-sens="' + l.sens + '">' +
      (l.sens === "recette" && !l.auto ? piecesRecette(l) : "") +
      '<label for="c_lib">Libellé</label><input id="c_lib" maxlength="120" value="' + e(l.libelle) + '" placeholder="' + (l.sens === "depense" ? "ex. Terre blanche 10 kg" : "ex. Marché de Noël de Saint-Didier") + '"' + (l.auto ? " readonly" : "") + ">" +
      '<div class="two"><div><label for="c_date">Date</label><input id="c_date" type="date" value="' + isoJour(l.date) + '"></div><div><label for="c_m">Montant (€)</label><input id="c_m" inputmode="decimal" value="' + (l.montant === "" ? "" : (l.montant % 1 ? Number(l.montant).toFixed(2) : String(l.montant)).replace(".", ",")) + '" placeholder="0,00"></div></div>' +
      (l.auto ? "" : '<div id="c_cat_bloc"><label for="c_cat">Catégorie</label><select id="c_cat">' + cats.map(function (c) { return "<option" + (c === l.categorie ? " selected" : "") + ">" + e(c) + "</option>"; }).join("") + "</select>" +
        '<button type="button" class="lnk rep-go" data-repartir>Répartir entre plusieurs catégories</button></div><div id="rep" class="rep" hidden></div>') +
      (l.sens === "recette" ? '<label for="c_ach">Acheteur (facultatif)</label><input id="c_ach" maxlength="80" autocomplete="off" value="' + e(l.acheteur || "") + '" placeholder="ex. Claire, la voisine de Maman">' +
        '<div class="two"><div><label for="c_pay">Paiement (facultatif)</label><select id="c_pay"><option value="">—</option>' + (CPT.paiements || []).map(function (x) { return "<option" + (x === l.paiement ? " selected" : "") + ">" + e(x) + "</option>"; }).join("") + "</select></div>" +
        '<div><label for="c_can">Canal (facultatif)</label><select id="c_can"><option value="">—</option>' + (CPT.canaux || []).map(function (x) { return "<option" + (x === l.canal ? " selected" : "") + ">" + e(x) + "</option>"; }).join("") + "</select></div></div>" +
        '<label for="c_evt">Événement (facultatif)</label><input id="c_evt" maxlength="100" autocomplete="off" list="c_evts" value="' + e(l.evenement || "") + '" placeholder="ex. Marché des créateurs de Saint-Didier, 5/12/2026">' +
        '<datalist id="c_evts">' + (CPT.evenements || []).map(function (x) { return '<option value="' + e(x) + '">'; }).join("") + "</datalist>" : "") +
      '<label for="c_note">Note (facultatif)</label><input id="c_note" maxlength="300" value="' + e(l.note) + '" placeholder="' + (l.sens === "depense" ? "ex. payé par carte" : "ex. 6 pièces vendues, espèces") + '">' +
      (l.auto ? '<p class="hint">Vente enregistrée par le site (' + e(l.note) + ") : tu peux corriger le montant, la date ou ajouter une note.</p>" : "") +
      (nouv ? "" : l.statut === "a_verifier"
        ? '<p class="cpt-st avf">À valider <button type="button" class="b2" data-cptok="' + e(l.id) + '">C\'est bon</button></p>'
        : '<p class="cpt-st okv">✓ Validée <button type="button" class="lnk" data-cptrav="' + e(l.id) + '">Remettre à valider</button></p>') +
      '<div class="pick"><button type="submit" class="b1">Enregistrer</button>' + (nouv ? "" : '<button type="button" class="b2 no" data-cptdel="' + e(l.id) + '">Supprimer</button>') + "</div></form>" +
      (l.justificatif ? '<label>Le ticket</label><div class="tkimg" id="tkimg"><p class="q">Chargement de la photo…</p></div>' : "");
  }
  // « Répartir » : la 1re part prend le reste du total, les autres se saisissent
  function ligneRepart(cat, montant, lib, premiere) {
    var cats = CPT.categories[$("cptf").dataset.sens];
    return '<div class="rep-l"><select class="rep-c">' + cats.map(function (c) { return "<option" + (c === cat ? " selected" : "") + ">" + e(c) + "</option>"; }).join("") + "</select>" +
      '<input class="rep-lib" maxlength="120" placeholder="Libellé (facultatif)" value="' + e(lib || "") + '">' +
      '<input class="rep-m" inputmode="decimal" placeholder="0,00" value="' + e(montant) + '"' + (premiere ? ' readonly title="Calculé : le total moins les autres parts"' : "") + ">" +
      (premiere ? '<span class="rep-x"></span>' : '<button type="button" class="rep-x" data-repsuppr aria-label="Retirer cette part">×</button>') + "</div>";
  }
  function num(v) { var n = Number(String(v || "").replace(",", ".").replace(/[^\d.\-]/g, "")); return isFinite(n) ? n : 0; }
  function majRepart() {
    var r = $("rep"); if (!r || r.hidden) return;
    var ls = r.querySelectorAll(".rep-l"), autres = 0;
    for (var i = 1; i < ls.length; i++) autres += num(ls[i].querySelector(".rep-m").value);
    var reste = Math.round((num($("c_m").value) - autres) * 100) / 100;
    ls[0].querySelector(".rep-m").value = String(reste).replace(".", ",");
    ls[0].classList.toggle("neg", reste <= 0);
  }
  function exportComptes() {
    var lignes = CPT.lignes.filter(function (l) { return l.date && new Date(l.date).getFullYear() === cptAn; }).sort(function (a, b) { return a.date - b.date; });
    var q = function (v) { return '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"'; };
    var csv = "\ufeff" + ["Date", "Type", "Libellé", "Catégorie", "Montant (€)", "Paiement", "Canal", "Événement", "Acheteur", "Note", "Validée"].join(";") + "\r\n" + lignes.map(function (l) {
      return [isoJour(l.date), l.sens === "depense" ? "Dépense" : "Recette", q(l.libelle), q(l.categorie), (l.sens === "depense" ? -l.montant : l.montant).toFixed(2).replace(".", ","), q(l.paiement), q(l.canal), q(l.evenement), q(l.acheteur), q(l.note), l.statut === "a_verifier" ? "non" : "oui"].join(";");
    }).join("\r\n");
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" })); a.download = "respire-comptes-" + cptAn + ".csv";
    document.body.appendChild(a); a.click(); a.remove();
  }

  /* ---------- Prochaine fournée : inscrits et annonce ---------- */
  var FN = null, fnCharge = false;
  function chargerFournee() { run("adminFournee", [T], function (r) { FN = r; if (view === "jour" || view === "pieces") draw(); }, function () { /* carte masquée */ }); }
  function carteFournee() {
    if (!FN) { if (!fnCharge) { fnCharge = true; chargerFournee(); } return ""; }
    var n = FN.inscrits, nv = FN.pieces.filter(function (p) { return p.nouvelle; }).length;
    return '<div class="fn-bar"><div><b>La prochaine fournée</b> · ' + n + " inscrit" + (n > 1 ? "s" : "") + '<span class="q"> · ' + (FN.derniere ? "dernière annonce le " + new Date(FN.derniere).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) : "aucune annonce envoyée") +
      (nv ? " · " + nv + " pièce" + (nv > 1 ? "s" : "") + " en ligne depuis" : "") + "</span></div>" +
      '<div class="pick"><button type="button" class="b1" data-fournee' + (n ? "" : " disabled") + '>Annoncer la fournée</button>' + (n ? '<button type="button" class="b2" data-inscrits>Voir les inscrits</button>' : "") + "</div></div>";
  }
  function panneauFournee() {
    var choix = FN.pieces.filter(function (p) { return p.nouvelle; }), n = choix.length || FN.pieces.length;
    return '<header><h2>Annoncer la fournée</h2><button class="x" data-close aria-label="Fermer">×</button></header>' +
      '<div class="fn-h"><label>Les pièces à montrer</label><span id="fn_n" class="fn-n">' + n + " cochée" + (n > 1 ? "s" : "") + " sur " + FN.pieces.length + '</span><button type="button" class="lnk" id="fn_tout">' + (n === FN.pieces.length ? "Tout décocher" : "Tout cocher") + '</button></div><div class="fn-list">' + FN.pieces.map(function (p) {
        return '<label class="fn-p"><input type="checkbox" name="fn" value="' + e(p.id) + '"' + (p.nouvelle || !choix.length ? " checked" : "") + '>' +
          (VIGN[p.id] || p.vignette ? '<img src="' + e(VIGN[p.id] || p.vignette) + '" alt="">' : '<span class="noimg"></span>') +
          "<span><span class=\"fn-t\">" + e(p.titre) + (p.prix ? " · " + p.prix + " €" : "") + (p.nouvelle ? ' <i class="vtag">nouvelle</i>' : "") + "</span>" +
          '<small class="fn-d">' + (p.publieLe ? "en ligne depuis le " + new Date(p.publieLe).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) + (p.statut === "reservee" ? " · réservée" : "") : "date de mise en ligne inconnue") + "</small></span></label>";
      }).join("") + "</div>" +
      '<label for="fn_objet">Objet du mail</label><input id="fn_objet" maxlength="120" value="' + e("Nouvelle fournée chez Respire : " + n + " pièce" + (n > 1 ? "s" : "") + " en ligne") + '">' +
      '<label for="fn_msg">Ton message</label><textarea id="fn_msg" rows="6" maxlength="2000">Bonjour !\n\nLa nouvelle fournée vient de sortir du four, et elle est en ligne. Voici les pièces : premier arrivé, premier servi !\n\nÀ très vite,</textarea>' +
      '<p class="hint">Sous ton message : les photos des pièces cochées (un clic ouvre la pièce sur le site), puis ta signature. Chaque inscrit reçoit son propre mail : personne ne voit les autres adresses, et chacun peut se désinscrire en un clic.</p>' +
      '<div class="pick"><button type="button" class="b2" id="fn_apercu">M\'envoyer un aperçu</button><button type="button" class="b1" id="fn_go">Envoyer à ' + FN.inscrits + " personne" + (FN.inscrits > 1 ? "s" : "") + "</button></div>";
  }
  function panneauInscrits(liste) {
    var src = { encart: "sur le site", reservation: "après une réservation", site: "sur le site" };
    return '<header><h2>Les inscrits · ' + liste.length + '</h2><button class="x" data-close aria-label="Fermer">×</button></header>' +
      '<p class="hint">Les personnes qui recevront l\'annonce de la prochaine fournée. Chacune peut se désinscrire elle-même en un clic ; tu peux aussi retirer quelqu\'un qui te le demande.</p>' +
      (liste.length ? liste.map(function (a) {
        return '<div class="ins"><div><b>' + e(a.email) + '</b><span class="q">' + (a.creeLe ? "depuis le " + new Date(a.creeLe).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : "") + " · " + e(src[a.source] || a.source) + "</span></div>" +
          '<button type="button" class="b2 no" data-retirer="' + e(a.id) + '">Retirer</button></div>';
      }).join("") : '<p class="empty">Personne pour l\'instant.</p>') +
      '<div class="pick"><button type="button" class="b2" data-inscsv>Copier les adresses</button></div>';
  }
  var INSCRITS = [];
  function majFn(tout) {
    var cs = [].slice.call(document.querySelectorAll('input[name="fn"]'));
    if (tout) { var cocher = cs.some(function (c) { return !c.checked; }); cs.forEach(function (c) { c.checked = cocher; }); }
    var k = cs.filter(function (c) { return c.checked; }).length, n = $("fn_n"), b = $("fn_tout"), o = $("fn_objet");
    if (n) n.textContent = (k ? k + " cochée" + (k > 1 ? "s" : "") : "aucune cochée") + " sur " + cs.length;
    if (b) b.textContent = k === cs.length ? "Tout décocher" : "Tout cocher";
    if (o && /^Nouvelle fournée chez Respire : \d+ pièces? en ligne$/.test(o.value) && k) o.value = "Nouvelle fournée chez Respire : " + k + " pièce" + (k > 1 ? "s" : "") + " en ligne";
  }
  document.addEventListener("change", function (ev) { if (ev.target.name === "fn") majFn(); });
  function donneesFournee(apercu) {
    return { ids: [].slice.call(document.querySelectorAll('input[name="fn"]:checked')).map(function (x) { return x.value; }), objet: $("fn_objet").value, message: $("fn_msg").value, apercu: !!apercu };
  }

  /* ---------- Partager · Instagram : lien de la pièce, image à poster, légende ---------- */
  function slug(p) {  // même découpage que pipeline/pages.py et le site
    var t = String(p.nom || p.type || "piece").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
      .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50).replace(/-+$/g, "") || "piece";
    return t + "-" + p.id.slice(-5);
  }
  function legendeInsta(p, c) {
    var ex = p.total > 1 && p.dispo > 1 ? " · " + p.dispo + " exemplaires" : "";
    return p.titre + "\n\n" + (c.description || p.description || "").trim() + "\n\n" +
      [c.dims || p.dims, p.prix ? p.prix + " €" : ""].filter(Boolean).join(" · ") + ex + "\n" +
      "À découvrir sur respire-ceramique.fr (lien en story)\n\n#ceramique #faitmain #poterie #respireceramique";
  }
  function panneauInsta(p) {
    var c = CAT && CAT[p.id];
    if (!c || !(c.photos || []).length) return '<header><h2>Partager</h2><button class="x" data-close aria-label="Fermer">×</button></header><p class="empty">La pièce n\'est pas encore sur le site, ou n\'a pas de photo. Réessaie quelques minutes après la publication.</p>';
    var url = "https://respire-ceramique.fr/p/" + slug(c) + "/";
    return '<header><h2>Partager · ' + e(p.titre) + '</h2><button class="x" data-close aria-label="Fermer">×</button></header>' +
      '<label for="ig_lien">Le lien de la pièce</label><div class="pick"><input id="ig_lien" readonly value="' + e(url) + '"><button type="button" class="b2" data-copie="ig_lien">Copier le lien</button></div>' +
      '<p class="hint">Pour le sticker « Lien » d\'une story, ou à envoyer par message : il ouvre le site directement sur la pièce.</p>' +
      '<label>L\'image à poster</label><canvas id="ig_img" width="1080" height="1350" class="igimg" aria-label="Image à poster"></canvas>' +
      '<div class="pick">' + (navigator.share ? '<button type="button" class="b1" id="ig_partage">Partager l\'image</button>' : "") + '<button type="button" class="b2" id="ig_dl">Enregistrer l\'image</button></div>' +
      '<label for="ig_leg">La légende</label><textarea id="ig_leg" rows="9">' + e(legendeInsta(p, c)) + '</textarea>' +
      '<div class="pick"><button type="button" class="b2" data-copie="ig_leg">Copier la légende</button></div>' +
      '<p class="hint">Elle reprend ton texte : retouche-la à ta façon avant de la coller dans Instagram.</p>';
  }
  // Format portrait Instagram (4:5) : photo principale recadrée au-dessus du bandeau crème (nom, prix, logo), sans que le bandeau la cache
  function dessineInsta(p) {
    var c = CAT[p.id], cv = $("ig_img"); if (!cv) return;
    var g = cv.getContext("2d"), photo = new Image(), logo = new Image(), police = getComputedStyle(document.body).fontFamily, n = 0;
    var fini = function () {
      if (++n < 2) return;
      var H = 1126, r = 1080 / H, sw = photo.width, sh = sw / r;
      if (sh > photo.height) { sh = photo.height; sw = sh * r; }
      g.drawImage(photo, (photo.width - sw) / 2, (photo.height - sh) / 2, sw, sh, 0, 0, 1080, H);
      g.fillStyle = "#f6f1e8"; g.fillRect(0, H, 1080, 1350 - H);
      g.translate(0, 270);
      g.fillStyle = "#2442ce"; g.font = "700 58px " + police;
      var t = p.titre; while (g.measureText(t).width > 760 && t.length > 4) t = t.slice(0, -2).trim() + "…";
      g.fillText(t, 60, 950);
      g.fillStyle = "#1d2346"; g.font = "500 36px " + police;
      g.fillText([p.prix ? p.prix + " €" : "", "respire-ceramique.fr"].filter(Boolean).join("  ·  "), 60, 1012);
      g.save(); g.beginPath(); g.arc(964, 968, 86, 0, Math.PI * 2); g.clip();
      g.drawImage(logo, 878, 882, 172, 172); g.restore(); g.setTransform(1, 0, 0, 1, 0, 0);
    };
    photo.onload = logo.onload = fini;
    photo.onerror = function () { toast("Photo introuvable sur le site.", true); };
    photo.src = "../" + c.photos[0].src; logo.src = "../assets/img/logo-respire.jpg";
  }
  function imageInsta(cb) { $("ig_img").toBlob(function (b) { cb(b); }, "image/jpeg", 0.92); }
  function openPanel(html) { $("panel").innerHTML = html; document.body.classList.add("open"); $("panel").setAttribute("aria-hidden", "false"); }
  function closePanel() { document.body.classList.remove("open", "sheet-open"); $("panel").setAttribute("aria-hidden", "true"); }
  function field(name, label, val, extra) { return "<div><label for=f_" + name + ">" + label + "</label><input id=f_" + name + ' name="' + name + '" value="' + e(val) + '" ' + (extra || "") + "></div>"; }
  function form(p, isNew) {
    var GPLAB = TACTILE ? "+ Google Photos" : "+ Depuis Google Photos";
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
        ? '<label for="f_photos">Photos</label><div class="pick ph3">' + (TACTILE ? '<input id="f_cam" type="file" accept="image/*" capture="environment" hidden><button type="button" class="b1" data-cam="f_cam">' + svg("photo") + " Photo</button>" : "") + '<input id="f_photos" type="file" accept="image/*" multiple hidden><button type="button" class="b2" data-cam="f_photos">' + svg(TACTILE ? "galerie" : "importer") + (TACTILE ? " Importer" : " Depuis l\'ordinateur") + '</button><button type="button" class="b2" id="gphotos" data-lab="Google Photos">' + svg("nuage") + ' Google Photos</button></div><p class="hint" id="pickhint">' + (TACTILE ? "Tu peux prendre plusieurs photos à la suite. " : "") + 'La première photo est la principale. Jusqu\'à 12 photos et 3 vidéos (vidéos : depuis Google Photos) ; clique sur une miniature pour la retirer.</p><div class="ph" id="prev"></div>'
        : '<label>Photos publiées (cochées)</label><div class="ph" id="phs">' + p.photos.map(function (f) { return '<label' + (f.nouvelle ? ' class="neuve" title="Nouvelle photo du dossier Drive"' : "") + '><input type="checkbox" name="photo" value="' + e(f.id) + '"' + (f.garde ? " checked" : "") + '><img src="' + f.src + '" alt="">' + (f.nouvelle ? '<span class="vtag">nouvelle</span>' : "") + "</label>"; }).join("") + '<span id="ajouts"></span></div>' +
          '<div class="pick' + (TACTILE ? " ph3" : "") + '"><input id="f_ajout" type="file" accept="image/*" multiple hidden>' + (TACTILE ? '<input id="f_ajoutcam" type="file" accept="image/*" capture="environment" hidden><button type="button" data-cam="f_ajoutcam">+ Photo</button>' : "") + '<button type="button" id="gphotos" data-lab="' + GPLAB + '">' + GPLAB + '</button><button type="button" data-ajout>+ ' + (TACTILE ? "Importer" : "Depuis l\'ordinateur") + "</button></div>" +
          '<p class="hint" id="ajhint">Coche les photos à montrer sur le site ; la première cochée est la principale. Tu peux aussi déposer des photos dans le dossier Drive de la pièce : elles apparaissent ici, déjà cochées.</p>' +
          (p.videos && p.videos.length ? '<label>Vidéos publiées (cochées)</label><div class="ph">' + p.videos.map(function (f) { return '<label><input type="checkbox" name="video" value="' + e(f.id) + '"' + (f.garde ? " checked" : "") + '>' + (f.src ? '<img src="' + f.src + '" alt="">' : '<span class="noimg">vidéo</span>') + '<span class="vtag">vidéo</span></label>'; }).join("") + "</div>" : "")) +
      '<div class="save' + (isNew ? " save3" : "") + '">' +
      (isNew ? '<button class="go" data-create="1">Ajouter et publier</button><button data-create="0">Ajouter sans publier</button><button class="magie" data-create="2"><span>' + svg("magie") + "Envoyer pour analyse</span></button>" +
        '<p class="hint">« Envoyer pour analyse » : mets seulement les photos (et, si tu veux, un titre ou des consignes dans le texte). Titre, texte, dimensions et prix se remplissent tout seuls ; la pièce arrive dans « À valider » d\'ici 2 à 5 minutes.</p>'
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
    d.ajouts = [].slice.call(f.querySelectorAll('input[name="ajout"]:checked')).map(function (x) { var u = ajouts[Number(x.value)]; return { data: u.split(",")[1], mime: (u.match(/^data:([^;]+)/) || [])[1] || "image/jpeg" }; });
    if (f.querySelector('input[name="video"]')) d.videos = [].slice.call(f.querySelectorAll('input[name="video"]:checked')).map(function (x) { return x.value; });
    return d;
  }
  // Photos choisies : réduites dans le navigateur (2000 px) avant l'envoi
  var picked = [], pickedVideos = [], ajouts = [];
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
  // « Corriger » : photos ajoutées (ordinateur ou Google Photos), cochées d'office
  function addAjout(u) {
    if (ajouts.length >= 12 || !$("ajouts")) return;
    ajouts.push(u);
    $("ajouts").insertAdjacentHTML("beforeend", '<label class="neuve"><input type="checkbox" name="ajout" value="' + (ajouts.length - 1) + '" checked><img src="' + u + '" alt=""><span class="vtag">ajoutée</span></label>');
  }
  document.addEventListener("change", function (ev) {
    if (ev.target.id !== "f_ajout" && ev.target.id !== "f_ajoutcam") return;
    var files = [].slice.call(ev.target.files).slice(0, 12 - ajouts.length);
    Promise.all(files.map(shrink)).then(function (urls) {
      urls.forEach(addAjout);
      ev.target.value = "";
    }, function (er) { toast(er.message, true); });
  });
  document.addEventListener("change", function (ev) {
    if (ev.target.id !== "f_photos" && ev.target.id !== "f_cam") return;
    var files = [].slice.call(ev.target.files).slice(0, 12);
    Promise.all(files.map(shrink)).then(function (urls) { addPicked(urls); ev.target.value = ""; }, function (er) { toast(er.message, true); });
  });
  // Google Photos : onglet du sélecteur officiel, puis on interroge le serveur jusqu'à ce que Yara ait fini
  var gpTimer = null;
  function googlePhotos(btn) {
    var win = window.open("about:blank", "_blank");  // ouvert tout de suite, sinon le navigateur bloque l'onglet
    var corr = !$("prev"), hint = function () { return $("pickhint") || $("ajhint"); }, aide = $("ajhint") && $("ajhint").innerHTML, labGp = btn.innerHTML;
    var reset = function () {
      clearTimeout(gpTimer); btn.disabled = false; btn.innerHTML = labGp;
      if (aide && $("ajhint")) $("ajhint").innerHTML = aide;
      if ($("pickhint")) $("pickhint").textContent = "La première photo est la principale. Jusqu'à 12 photos et 3 vidéos (vidéos : depuis Google Photos) ; clique sur une miniature pour la retirer.";
    };
    btn.disabled = true; btn.textContent = "Ouverture de Google Photos…";
    run("adminPhotosStart", [T], function (s) {
      if (win) win.location.href = s.uri; else { hint().innerHTML = 'Onglet bloqué : <a href="' + e(s.uri) + '" target="_blank">ouvrir Google Photos</a>'; }
      btn.textContent = "Choisis tes photos (ou vidéos) dans Google Photos, puis clique « OK »… (une vidéo met un peu plus de temps à arriver)";
      var started = Date.now();
      (function poll() {
        gpTimer = setTimeout(function () {
          if (!$("gphotos")) return;  // panneau fermé
          if (Date.now() - started > 20 * 60000) { reset(); toast("Sélection Google Photos abandonnée.", true); return; }
          run("adminPhotosPoll", [T, s.id], function (r) {
            if (!r.done) { poll(); return; }
            reset();
            var nv = (r.videos || []).length;
            if (corr) {
              r.photos.forEach(addAjout);
              toast(r.photos.length ? r.photos.length + " photo(s) ajoutée(s) depuis Google Photos" + (nv ? " (les vidéos ne s'ajoutent qu'à une nouvelle pièce)." : ".") : "Rien n'a été choisi.", !r.photos.length);
              return;
            }
            pickedVideos = pickedVideos.concat(r.videos || []).slice(0, 3);
            addPicked(r.photos);
            toast(r.photos.length || nv ? r.photos.length + " photo(s)" + (nv ? " et " + nv + " vidéo(s)" : "") + " ajoutée(s) depuis Google Photos." : "Rien n'a été choisi.", !(r.photos.length || nv));
          }, function (er) { reset(); toast(er.message, true); });
        }, 3000);
      })();
    }, function (er) { if (win) win.close(); reset(); toast(er.message, true); });
  }
  document.addEventListener("keydown", function (ev) { if (ev.key === "Escape") closePanel(); });
  // Menu ⋯ : s'ouvre vers le haut près du bas de l'écran (barre d'onglets du téléphone), vers la droite s'il déborde à gauche
  document.addEventListener("toggle", function (ev) {
    var d = ev.target; if (!d.classList || !d.classList.contains("more") || !d.open) return;
    var m = d.querySelector(".menu"); if (!m) return;
    m.classList.remove("up", "gauche");
    var tb = $("tabbar"), bas = window.innerHeight - (tb && tb.offsetHeight && getComputedStyle(tb).display !== "none" ? tb.offsetHeight : 0) - 8;
    var r = m.getBoundingClientRect();
    if (r.bottom > bas && d.getBoundingClientRect().top - r.height - 8 > 0) m.classList.add("up");
    if (r.left < 8) m.classList.add("gauche");
    r = m.getBoundingClientRect();
    if (r.bottom > bas) window.scrollBy({ top: r.bottom - bas + 8, behavior: "smooth" });
    document.querySelectorAll("details.more[open]").forEach(function (x) { if (x !== d) x.open = false; });
  }, true);
  document.addEventListener("dragstart", function (ev) { var c = ev.target.closest && ev.target.closest("[data-drag]"); if (c) ev.dataTransfer.setData("text/plain", c.dataset.drag); });
  document.addEventListener("dragover", function (ev) { var c = ev.target.closest && ev.target.closest("[data-drop]"); if (c) { ev.preventDefault(); c.classList.add("over"); } });
  document.addEventListener("dragleave", function (ev) { var c = ev.target.closest && ev.target.closest("[data-drop]"); if (c) c.classList.remove("over"); });
  document.addEventListener("drop", function (ev) { var c = ev.target.closest && ev.target.closest("[data-drop]"); if (!c) return; ev.preventDefault(); var tk = note(ev.dataTransfer.getData("text/plain")); if (tk && tk.statut !== c.dataset.drop) setStatut(tk, c.dataset.drop); else draw(); });
  document.addEventListener("change", function (ev) {  // Comptes : photo d'un ticket de caisse
    if ((ev.target.id !== "f_ticket" && ev.target.id !== "f_ticket2") || !ev.target.files[0]) return;
    var f = ev.target.files[0]; ev.target.value = "";
    tkCours(1);
    shrink(f).then(function (u) {
      var envoi = function (essai) {
        run("adminTicket", [T, { data: u.split(",")[1], mime: "image/jpeg" }], function (r) { tkCours(-1); toast(r.msg); chargerComptes(); },
          function (er) { if (essai < 2 && /Connexion/.test(er.message)) setTimeout(function () { envoi(essai + 1); }, 1500); else { tkCours(-1); toast(er.message, true); } });
      };
      envoi(1);
    }, function (er) { tkCours(-1); toast(er.message, true); });
  });
  // Tickets en cours de lecture : une pastille reste affichée tant qu'il en reste (on peut en photographier d'autres pendant ce temps)
  var TK_N = 0;
  function tkCours(d) {
    TK_N = Math.max(0, TK_N + d);
    var x = $("tk_cours");
    if (!TK_N) { if (x) x.remove(); return; }
    if (!x) { x = document.createElement("div"); x.id = "tk_cours"; x.setAttribute("role", "status"); document.body.appendChild(x); }
    x.innerHTML = "<b>" + (TK_N > 1 ? TK_N + " tickets en cours de lecture…" : "Ticket en cours de lecture…") + "</b><span>Tu peux déjà photographier le suivant.</span>";
  }
  document.addEventListener("input", function (ev) { if (ev.target.id === "cpt_q") { cptQ = ev.target.value; var pos = ev.target.selectionStart; draw(); var qi = $("cpt_q"); if (qi) { qi.focus(); qi.setSelectionRange(pos, pos); } } });
  document.addEventListener("change", function (ev) { if (ev.target.id === "cpt_cat") { cptCat = ev.target.value; draw(); } else if (ev.target.id === "cpt_stat") { cptStat = ev.target.value; draw(); } });
  document.addEventListener("input", function (ev) { if (ev.target.classList && (ev.target.classList.contains("rep-m") || ev.target.id === "c_m")) majRepart(); });
  // Comptes : cocher une ou plusieurs pièces pré-remplit le libellé et le total (tant qu'on ne les a pas retouchés soi-même)
  document.addEventListener("change", function (ev) {
    if (ev.target.name === "c_pc") majVente();
  });
  document.addEventListener("input", function (ev) {
    if (ev.target.id === "c_lib" || ev.target.id === "c_m") ev.target.dataset.main = ev.target.value ? "1" : "";
    if (ev.target.classList && ev.target.classList.contains("pc-p")) { var cb = ev.target.closest(".pc").querySelector('input[name="c_pc"]'); if (cb && !cb.checked && ev.target.value) cb.checked = true; majVente(); }
    if (ev.target.classList && (ev.target.classList.contains("hs-t") || ev.target.classList.contains("hs-p"))) majVente();
    if (ev.target.id === "c_pcq") { var q = norm(ev.target.value); document.querySelectorAll("#c_pcl .pc").forEach(function (x) { x.hidden = !!q && norm(x.dataset.t).indexOf(q) < 0; }); }
  });
  document.addEventListener("submit", function (ev) {
    var f = ev.target;
    if (f.id === "cptf" && $("rep") && !$("rep").hidden) {
      ev.preventDefault();
      majRepart();
      var bR = f.querySelector('button[type="submit"]'); bR.disabled = true;
      var parts = [].slice.call($("rep").querySelectorAll(".rep-l")).map(function (x) { return { categorie: x.querySelector(".rep-c").value, montant: x.querySelector(".rep-m").value, libelle: x.querySelector(".rep-lib").value }; });
      run("adminCompteRepartir", [T, { id: f.dataset.id, sens: f.dataset.sens, libelle: $("c_lib").value, date: $("c_date").value, note: $("c_note").value, parts: parts }],
        function (m) { toast(m); closePanel(); chargerComptes(); }, function (er) { bR.disabled = false; toast(er.message, true); });
      return;
    }
    if (f.id === "cptf") {
      ev.preventDefault();
      var b = f.querySelector('button[type="submit"]'); b.disabled = true;
      run("adminCompteSave", [T, { id: f.dataset.id, sens: f.dataset.sens, pieceIds: piecesCochees(), prixPieces: prixPieces(), autres: piecesHors(), acheteur: $("c_ach") ? $("c_ach").value : "", paiement: $("c_pay") ? $("c_pay").value : "", canal: $("c_can") ? $("c_can").value : "", evenement: $("c_evt") ? $("c_evt").value : "", libelle: $("c_lib").value, date: $("c_date").value, montant: $("c_m").value, categorie: $("c_cat") ? $("c_cat").value : "", note: $("c_note").value }],
        function (m) { toast(m); closePanel(); chargerComptes(); }, function (er) { b.disabled = false; toast(er.message, true); });
      return;
    }
    if (f.dataset.quick) {
      ev.preventDefault(); var inp = $(f.dataset.quick), q = parseQuick(inp.value); if (!q.titre) return;
      newTask(q); toast("Tâche ajoutée."); inp.value = ""; drawFocus(f.dataset.quick); return;
    }
    if (f.id === "pnewf") { ev.preventDefault(); nouveauPostit(); }
    if (f.id === "menvf") { ev.preventDefault(); envoyerMail(); }
    if (f.id === "mcodef") {
      ev.preventDefault(); var code = $("mcode").value.trim(), bt = f.querySelector("button"); if (!code) return; bt.disabled = true;
      mailApi("/session", { t: T, code: code }, function (r) { MS = r.session; try { localStorage.setItem(CLE_MS, MS); } catch (x) { /* navigation privée */ } mailsErr = ""; draw(); chargerMails("boite"); },
        function (er) { bt.disabled = false; $("mcode").value = ""; $("mcode").focus(); toast(er.message, true); });
    }
  });
  document.addEventListener("change", function (ev) {
    var el = ev.target;
    if (el.id === "tfaites") { todoFaites = el.checked; draw(); return; }
    if (el.id === "ftype") { typeF = el.value; draw(); var f2 = $("ftype"); if (f2) f2.focus(); return; }
    var tf = el.dataset.tf, t = tf && note($("panel").dataset.note);
    if (t) { t[tf] = tf === "echeance" ? el.value || null : tf === "titre" ? el.value.trim() || t.titre : el.value; saveNote(t); }
  });
  document.addEventListener("keydown", function (ev) {
    var tag = (ev.target.tagName || "").toLowerCase(), champ = tag === "input" || tag === "textarea" || ev.target.isContentEditable;
    if (ev.target.id === "pn-texte" && ev.key === "Enter" && (ev.metaKey || ev.ctrlKey)) { ev.preventDefault(); nouveauPostit(); return; }
    if (ev.target.classList && ev.target.classList.contains("dtitle") && ev.key === "Enter") { ev.preventDefault(); ev.target.blur(); return; }
    if (!champ && ev.key === "n" && !ev.metaKey && !ev.ctrlKey && !ev.altKey) { var qb = $("qt") || $("qj"); if (qb) { ev.preventDefault(); qb.focus(); } }
  });
  document.addEventListener("input", function (ev) {
    var el = ev.target;
    if (el.closest && el.closest("[data-quick]")) {
      var pv = $(el.id + "-prev"), q = parseQuick(el.value);
      if (pv) pv.innerHTML = el.value.trim() ? "<span>→ <b>" + e(q.titre || "…") + "</b></span>" + (q.echeance ? "<span>📅 <b>" + e(fmtD(q.echeance)) + "</b></span>" : "") + (q.priorite ? '<span><span class="dot p-' + q.priorite + '"></span> <b>' + q.priorite + "</b></span>" : "") : "";
      return;
    }
    if (el.id === "tq") { todoFiltre = el.value; drawFocus("tq"); return; }
    if (el.id === "pq") { pq = el.value; drawFocus("pq"); return; }
    if (el.id !== "q") return;
    query = ev.target.value.trim();
    if (query.length >= 2) { view = "recherche"; draw(); if (!GUIDE) chargerGuide(function () { if (view === "recherche") draw(); }); } else if (view === "recherche") { view = "jour"; draw(); }
  });
  document.addEventListener("click", function (ev) {
    var t = ev.target;
    if (!t.closest(".more")) document.querySelectorAll("details.more[open]").forEach(function (d) { d.open = false; });
    if (t.id === "veil" || t.closest("[data-close]")) { closePanel(); return; }
    if (t.closest("[data-plus]")) {
      openPanel(menuPlus());
      document.body.classList.add("sheet-open"); return;
    }
    var ta = t.closest("[data-tact]");
    if (ta) { var tk = note(ta.dataset.id); if (tk) { if (ta.dataset.tact === "done") setStatut(tk, isDone(tk) ? "À faire" : "Terminé"); else setStatut(tk, TSTAT[(TSTAT.indexOf(tk.statut) + 1) % 3]); if ($("panel").dataset.note === tk.id && document.body.classList.contains("open")) panelTask(tk); } return; }
    var ts2 = t.closest("[data-tset]");
    if (ts2) { var tn = note($("panel").dataset.note); if (tn) { var k2 = ts2.dataset.tset, v2 = ts2.dataset.v;
      if (k2 === "statut") { setStatut(tn, v2); } else { tn[k2] = k2 === "priorite" && tn.priorite === v2 ? null : v2 || null; saveNote(tn); } panelTask(tn); } return; }
    var tdl = t.closest("[data-tdel]"); if (tdl) { removeNote(tdl.dataset.tdel, "Tâche"); return; }
    if (t.closest("#side-toggle")) { mini(!document.body.classList.contains("side-mini")); return; }
    if (t.closest(".search") && document.body.classList.contains("side-mini")) { mini(false); $("q").focus(); return; }
    var st = t.closest("[data-stat]");
    if (st) { if (st.dataset.stat === "resa") go("resa"); else { filtre = st.dataset.stat; go("enligne"); } return; }
    var pt = t.closest("[data-ptab]"); if (pt) { piecesTab = pt.dataset.ptab; draw(); return; }
    var tv = t.closest("[data-tvue]"); if (tv) { todoVue = tv.dataset.tvue; draw(); return; }
    var pa = t.closest("[data-pact]"); if (pa) { postitAction(pa); return; }
    var row = t.closest("[data-task]"); if (row && !t.closest("button")) { var rt = note(row.dataset.task); if (rt) panelTask(rt); return; }
    var gd = t.closest("[data-guide]"); if (gd) { guideCible = "?q=" + encodeURIComponent(query) + "#" + gd.dataset.guide; go("guide"); return; }
    var ml = t.closest("[data-mail]"); if (ml) { ouvrirMail(Number(ml.dataset.mail), ml.dataset.dossier); return; }
    var md = t.closest("[data-mdos]"); if (md) { mailsDossier = md.dataset.mdos; draw(); if (!LISTES[mailsDossier]) chargerMails(mailsDossier); return; }
    var mpj = t.closest("[data-mpj]"); if (mpj && mailCourant) {
      var pj = mailCourant.pj[Number(mpj.dataset.mpj)]; mpj.disabled = true;
      mailApi("/pj", { dossier: mailCourant.dossier, uid: mailCourant.uid, i: pj.i }, function (bl) {
        mpj.disabled = false; var u = URL.createObjectURL(bl), lien = document.createElement("a"); lien.href = u; lien.download = pj.nom; document.body.appendChild(lien); lien.click(); lien.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 60000);
      }, function (er) { mpj.disabled = false; toast(er.message, true); }, true);
      return;
    }
    var ma = t.closest("[data-mact]"); if (ma) {
      var act = ma.dataset.mact;
      if (act === "actualiser") { chargerMails(mailsDossier); toast("Mise à jour des mails…"); }
      else if (act === "plus") chargerMails(mailsDossier, true);
      else if (act === "ecrire") { mailCourant = null; openPanel('<header><h2>Nouveau mail</h2><button class="x" data-close aria-label="Fermer">×</button></header>' + formMail(null)); $("panel").dataset.mcle = "nouveau"; $("mena").focus(); }
      else if (act === "repondre" && mailCourant) { dessineMail(mailCourant, true); $("panel").dataset.mcle = "rep"; $("mentxt").focus(); }
      else if (act === "nonlu" && mailCourant) {
        var mc = mailCourant;
        mailApi("/lu", { dossier: mc.dossier, uid: mc.uid, lu: false }, function (r) {
          var x = LISTES.boite && LISTES.boite.messages.filter(function (y) { return y.uid === mc.uid; })[0]; if (x) x.lu = false;
          if (LISTES.boite) LISTES.boite.nonLus = r.nonLus; closePanel(); draw(); toast("Marqué non lu (dans Outlook aussi).");
        });
      }
      else if ((act === "archive" || act === "corbeille") && mailCourant) {
        var mr = mailCourant; ma.disabled = true;
        mailApi("/ranger", { dossier: mr.dossier, uid: mr.uid, ou: act }, function (r) {
          var l = LISTES[mr.dossier]; if (l) { l.messages = l.messages.filter(function (y) { return y.uid !== mr.uid; }); if (l.total) l.total--; }
          if (LISTES.boite) LISTES.boite.nonLus = r.nonLus; mailCourant = null; closePanel(); draw();
          toast(act === "archive" ? "Archivé (dans Outlook aussi : dossier Archive)." : "Mis à la corbeille (récupérable dans Outlook, dossier Éléments supprimés).");
        }, function (er) { ma.disabled = false; toast(er.message, true); });
      }
      return;
    }
    var ca = t.closest("[data-cptan]"); if (ca) { var an1 = Number(ca.dataset.cptan); if (an1 !== cptAn) { cptAn = an1; cptMois = {}; if (CPT.an !== cptAn) chargerComptes(); draw(); } return; }
    var cmo = t.closest("[data-cptmois]"); if (cmo) { var km = cmo.dataset.cptmois; cptMois[km] = cmo.getAttribute("aria-expanded") !== "true"; draw(); return; }
    var cmt = t.closest("[data-cptmoistous]"); if (cmt) { var ouv = cmt.dataset.cptmoistous === "1"; document.querySelectorAll("[data-cptmois]").forEach(function (b) { cptMois[b.dataset.cptmois] = ouv; }); draw(); return; }
    var cmg = t.closest("[data-cptmoisgo]"); if (cmg) { var kg = cmg.dataset.cptmoisgo; cptMois[kg] = true; cptTri = { col: "date", dir: -1 }; draw(); var el = $("cm_" + kg); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
    var cf = t.closest("[data-cptf]"); if (cf) { cptFiltre = cf.dataset.cptf; draw(); return; }
    var ctr = t.closest("[data-cpttri]"); if (ctr) { var col = ctr.dataset.cpttri; cptTri = { col: col, dir: cptTri.col === col ? -cptTri.dir : (col === "date" || col === "montant" ? -1 : 1) }; draw(); return; }
    var cn = t.closest("[data-cptnew]"); if (cn) { openPanel(panneauCompte(null, cn.dataset.cptnew)); return; }
    if (t.closest("[data-cptcsv]")) { exportComptes(); return; }
    if (t.closest("[data-repartir]")) {
      var cs = CPT.categories[$("cptf").dataset.sens], c0 = $("c_cat").value, c1 = cs.filter(function (c) { return c !== c0; })[0];
      $("c_cat_bloc").hidden = true;
      $("rep").hidden = false;
      $("rep").innerHTML = '<label>Répartition (le total reste le montant ci-dessus)</label>' + ligneRepart(c0, "", $("c_lib").value, true) + ligneRepart(c1, "", "", false) +
        '<button type="button" class="lnk" data-repplus>+ une catégorie</button>';
      majRepart(); $("rep").querySelectorAll(".rep-m")[1].focus(); return;
    }
    if (t.closest("[data-repplus]")) { t.closest("[data-repplus]").insertAdjacentHTML("beforebegin", ligneRepart(CPT.categories[$("cptf").dataset.sens].slice(-1)[0], "", "", false)); majRepart(); return; }
    if (t.closest("[data-repsuppr]")) { t.closest(".rep-l").remove(); if ($("rep").querySelectorAll(".rep-l").length < 2) { $("rep").hidden = true; $("c_cat_bloc").hidden = false; } majRepart(); return; }
    var tb = t.closest("[data-ticket]"); if (tb) { $(tb.dataset.ticket === "photo" ? "f_ticket" : "f_ticket2").click(); return; }
    var tm = t.closest("[data-tkmain]"); if (tm) { run("adminTicketOublier", [T, tm.dataset.tkmain], function () { chargerComptes(); }, function () {}); openPanel(panneauCompte(null, "depense")); return; }
    var ce = t.closest("[data-cptedit]");
    if (ce) {
      var lc = CPT.lignes.filter(function (l) { return l.id === ce.dataset.cptedit; })[0];
      openPanel(panneauCompte(lc)); majRemise();
      if (lc && lc.justificatif) run("adminJustificatif", [T, lc.id], function (u) { if ($("tkimg")) $("tkimg").innerHTML = '<a href="' + e(lc.justificatif) + '" target="_blank" rel="noopener" title="Ouvrir en grand"><img src="' + u + '" alt="Photo du ticket"></a>'; }, function (er) { if ($("tkimg")) $("tkimg").innerHTML = '<p class="q">' + e(er.message) + "</p>"; });
      return;
    }
    var tks = t.closest("[data-tksuppr]");
    if (tks) {
      if (!tks.classList.contains("sure")) { tks.classList.add("sure"); var nTk = CPT.lignes.filter(function (l) { return l.justificatif === tks.dataset.tksuppr; }).length; tks.textContent = "Confirmer : supprimer " + (nTk > 1 ? "ses " + nTk + " dépenses" : "sa dépense") + " et la photo"; return; }
      var lbTk = tks.textContent; enCours(tks, "Suppression en cours…"); run("adminTicketSupprimer", [T, tks.dataset.tksuppr], function (m) { toast(m); chargerComptes(); }, function (er) { finCours(tks, lbTk); toast(er.message, true); });
      return;
    }
    // « C'est bon » / « Tout est bon » : la ligne passe tout de suite en « validée » ; l'enregistrement suit en arrière-plan (retour arrière en cas d'erreur)
    // un doute après coup : la ligne repasse dans « À valider »
    var rav = t.closest("[data-cptrav]");
    if (rav) {
      var lr = CPT.lignes.filter(function (y) { return y.id === rav.dataset.cptrav; })[0]; if (!lr) return;
      lr.statut = "a_verifier"; delete OK_ICI[lr.id]; CPT.aVerifier++; closePanel(); draw();
      run("adminCompteStatut", [T, lr.id, true], function (m) { toast(m); drawNav(); }, function (er) { lr.statut = "ok"; CPT.aVerifier = Math.max(0, CPT.aVerifier - 1); draw(); toast("Pas enregistré : " + er.message, true); });
      return;
    }
    var cka = t.closest("[data-cptokall]"), ck = !cka && t.closest("[data-cptok]");
    if (cka || ck) {
      var ids = cka ? cka.dataset.cptokall.split(",") : [ck.dataset.cptok];
      var items = ids.map(function (id) { return { id: id, montant: $("m_" + id) ? $("m_" + id).value : "" }; });
      var avant = validerIci(items);
      if (t.closest("#panel")) closePanel();
      draw();
      run(items.length > 1 ? "adminCompteOkPlusieurs" : "adminCompteOk", items.length > 1 ? [T, items] : [T, items[0].id, items[0].montant],
        function (m) { toast(items.length > 1 ? m : m === "Validé." ? "Validé et enregistré." : m); drawNav(); },
        function (er) { avant.forEach(function (a) { a.l.statut = a.statut; a.l.montant = a.montant; delete OK_ICI[a.l.id]; }); CPT.aVerifier += avant.length; draw(); toast("Pas enregistré : " + er.message, true); });
      return;
    }
    var cd = t.closest("[data-cptdel]");
    if (cd) { if (!cd.classList.contains("sure")) { cd.classList.add("sure"); cd.textContent = "Confirmer la suppression"; return; } enCours(cd, "Suppression en cours…"); run("adminCompteDelete", [T, cd.dataset.cptdel], function (m) { toast(m); closePanel(); chargerComptes(); }, function (er) { finCours(cd, "Confirmer la suppression"); toast(er.message, true); }); return; }
    if (t.closest("[data-fournee]")) { if (FN) openPanel(panneauFournee()); return; }
    if (t.closest("[data-inscrits]")) { openPanel('<header><h2>Les inscrits</h2><button class="x" data-close aria-label="Fermer">×</button></header><p class="empty">Chargement…</p>'); run("adminAbonnes", [T], function (l) { INSCRITS = l; openPanel(panneauInscrits(l)); }, function (er) { closePanel(); toast(er.message, true); }); return; }
    var rt = t.closest("[data-retirer]");
    if (rt) { if (!rt.classList.contains("sure")) { rt.classList.add("sure"); rt.textContent = "Confirmer"; return; } enCours(rt, "En cours…"); run("adminAbonneRetirer", [T, rt.dataset.retirer], function (m) { toast(m); INSCRITS = INSCRITS.filter(function (a) { return a.id !== rt.dataset.retirer; }); openPanel(panneauInscrits(INSCRITS)); chargerFournee(); }, function (er) { rt.disabled = false; toast(er.message, true); }); return; }
    if (t.closest("[data-inscsv]")) { var adr = INSCRITS.map(function (a) { return a.email; }).join(", "); (navigator.clipboard ? navigator.clipboard.writeText(adr) : Promise.reject()).then(function () { toast(INSCRITS.length + " adresse" + (INSCRITS.length > 1 ? "s copiées" : " copiée") + "."); }, function () { toast(adr); }); return; }
    if (t.id === "fn_tout") { majFn(true); return; }
    if (t.id === "fn_apercu" || t.id === "fn_go") {
      if (t.id === "fn_go" && !t.classList.contains("sure")) { t.classList.add("sure"); t.dataset.lab = t.textContent; t.textContent = "Confirmer l'envoi à " + FN.inscrits + " personne" + (FN.inscrits > 1 ? "s" : ""); return; }
      var lab = t.dataset.lab || t.textContent; t.disabled = true; t.textContent = "Envoi…";
      run("adminFourneeEnvoi", [T, donneesFournee(t.id === "fn_apercu")], function (m) { toast(m); t.disabled = false; t.classList.remove("sure"); t.textContent = lab; if (t.id === "fn_go") { closePanel(); chargerFournee(); } }, function (er) { toast(er.message, true); t.disabled = false; t.classList.remove("sure"); t.textContent = lab; });
      return;
    }
    var li = t.closest("[data-lien]");
    if (li) {
      li.closest("details").open = false;
      var cl = CAT && CAT[li.dataset.lien];
      if (!cl) { toast("La pièce n'est pas encore sur le site : réessaie quelques minutes après la publication.", true); return; }
      var u = "https://respire-ceramique.fr/p/" + slug(cl) + "/";
      (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(function () { toast("Lien copié : colle-le où tu veux."); }, function () { var pi2 = D.enLigne.filter(function (x) { return x.id === li.dataset.lien; })[0]; if (pi2) { openPanel(panneauInsta(pi2)); dessineInsta(pi2); var f = $("ig_lien"); if (f) f.select(); } toast("Copie impossible ici : le lien est sélectionné, copie-le avec le menu.", true); });
      return;
    }
    var ig = t.closest("[data-insta]");
    if (ig) { var pi = D.enLigne.filter(function (x) { return x.id === ig.dataset.insta; })[0]; ig.closest("details").open = false; if (pi) { openPanel(panneauInsta(pi)); if (CAT && CAT[pi.id]) dessineInsta(pi); } return; }
    var cp = t.closest("[data-copie]");
    if (cp) { var v = $(cp.dataset.copie).value; (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).then(function () { toast(cp.dataset.copie === "ig_lien" ? "Lien copié." : "Légende copiée."); }, function () { $(cp.dataset.copie).select(); toast("Sélectionné : copie-le avec le menu de ton téléphone."); }); return; }
    if (t.id === "ig_dl") { imageInsta(function (b) { var a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "respire-" + ($("ig_lien").value.split("/p/")[1] || "piece").replace(/\/$/, "") + ".jpg"; document.body.appendChild(a); a.click(); a.remove(); }); return; }
    if (t.id === "ig_partage") { imageInsta(function (b) { var f = new File([b], "respire.jpg", { type: "image/jpeg" }); var d = { files: [f] }; if (navigator.canShare && !navigator.canShare(d)) { toast("Ce navigateur ne sait pas partager une image : utilise « Enregistrer l'image ».", true); return; } navigator.share(d).catch(function () { /* partage annulé */ }); }); return; }
    var sp = t.closest("[data-stper]"); if (sp) { stPeriode = Number(sp.dataset.stper); draw(); return; }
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
      if (ad && ad.dataset.add === "cam") $("f_cam").click();
      return;
    }
    if (t.id === "gphotos") { googlePhotos(t); return; }
    var up = t.closest("[data-unpick]"); if (up) { picked.splice(Number(up.dataset.unpick), 1); drawPicked(); return; }
    var cp2 = t.closest("[data-prix]"); if (cp2) { $("pf").prix.value = cp2.dataset.prix; return; }
    var uv = t.closest("[data-unvid]"); if (uv) { pickedVideos.splice(Number(uv.dataset.unvid), 1); drawPicked(); return; }
    var ed = t.closest("[data-edit]");
    if (ed) {
      openPanel('<header><h2>Corriger</h2><button class="x" data-close aria-label="Fermer">×</button></header><p class="empty">Chargement…</p>');
      ajouts = []; clearTimeout(gpTimer);
      run("adminPiece", [T, ed.dataset.edit], function (p) { openPanel(form(p, false)); $("panel").dataset.id = p.id; }, function (er) { closePanel(); toast(er.message, true); });
      return;
    }
    if (t.closest("[data-ajout]")) { $("f_ajout").click(); return; }
    if (t.closest("[data-horsplus]")) { $("c_hors").insertAdjacentHTML("beforeend", ligneHors()); var hl = $("c_hors").lastElementChild; hl.querySelector(".hs-t").focus(); return; }
    if (t.closest("[data-horsx]")) { t.closest(".hs").remove(); majVente(); return; }
    var cam = t.closest("[data-cam]"); if (cam) { $(cam.dataset.cam).click(); return; }
    var sv = t.closest("[data-save]");
    if (sv) {
      sv.disabled = true; if (ajouts.length) sv.textContent = "Envoi des photos…";
      run("adminSave", [T, $("panel").dataset.id, values(), sv.dataset.save === "1"], function (m) { toast(m); closePanel(); load(); }, function (er) { sv.disabled = false; sv.textContent = sv.dataset.save === "1" ? "Enregistrer et publier" : "Enregistrer"; toast(er.message, true); });
      return;
    }
    var cr = t.closest("[data-create]");
    if (cr) {
      var d = values();
      delete d.photos;
      d.publish = cr.dataset.create === "1";
      d.analyse = cr.dataset.create === "2";
      d.videos = pickedVideos.map(function (v) { return v.id; });
      d.photos = picked.map(function (u) { return { data: u.split(",")[1], mime: (u.match(/^data:([^;]+)/) || [])[1] || "image/jpeg" }; });
      var labCr = cr.innerHTML; cr.disabled = true; cr.textContent = "Envoi des photos…";
      run("adminCreate", [T, d], function (m) { toast(m); closePanel(); view = d.publish ? "enligne" : d.analyse ? "depots" : "valider"; load(); }, function (er) { cr.disabled = false; cr.innerHTML = labCr; toast(er.message, true); });
      return;
    }
    var b = t.closest("button[data-op]");
    if (!b) return;
    if (!b.classList.contains("sure")) {
      document.querySelectorAll("button.sure").forEach(function (x) { x.classList.remove("sure"); x.textContent = x.dataset.label; });
      b.classList.add("sure"); b.textContent = "Confirmer : " + (b.dataset.confirm || b.dataset.label); return;
    }
    enCours(b, "En cours…");
    var nt = document.querySelector('[data-notify="' + CSS.escape(b.dataset.id) + '"]');
    run("adminAction", [T, b.dataset.op, b.dataset.id, { notify: !!(nt && nt.checked) }], function (m) { toast(m); load(); }, function (er) { toast(er.message, true); load(); });
  });
  try { localStorage.setItem("respire-stats-off", "1"); } catch (x) { /* stockage refusé */ }  // tes visites du site ne comptent plus dans les statistiques (clé à part : « respire-atelier » garde le jeton)
  if (!T) {
    // Sans clé : lien d'un mail, ou (appli de l'écran d'accueil de l'iPhone, qui ne voit pas Safari) code à 6 chiffres
    $("splash-msg").innerHTML = (APPLI ? "Pour connecter cette appli, ouvre le back-office dans Safari (lien « Ouvrir le back-office Respire » d'un mail Respire), puis <b>Plus › Connecter l'appli</b>, et tape ici le code affiché."
      : "Ouvre le back-office depuis le lien « Ouvrir le back-office Respire », en bas d'un mail Respire.<br>Tu as un code pour connecter l'appli ? Tape-le ici.") +
      '<form id="codef" class="codef"><input id="codei" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="123 456" aria-label="Code à 6 chiffres"><button type="submit">Ouvrir</button></form><p id="codem" class="codem"></p>';
    $("codef").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var b = this.querySelector("button"), m = $("codem"); b.disabled = true; m.textContent = "Vérification…";
      run("appliCode", [$("codei").value], function (r) { T = r.jeton; garde(T); m.textContent = "C'est bon, ouverture…"; load(); },
        function (er) { b.disabled = false; m.textContent = er.message; });
    });
  }
  else { load(); catalogue(); }
})();
