/**
 * Back-office de Yara : la même gestion que les boutons des mails, sur une seule page.
 * Accès : lien signé (HMAC) et daté, envoyé uniquement à l'adresse de Yara (ADMIN_EMAIL).
 * Révocation de tous les liens : exécuter adminRevoke() depuis l'éditeur.
 */
var ADMIN_DAYS = 180;

function adminToken_() {
  var exp = String(Date.now() + ADMIN_DAYS * 86400000);
  return exp + '.' + sign_('admin', (prop_('ADMIN_GEN') || '0') + ':' + exp);
}
function checkAdmin_(t) {
  var parts = String(t || '').split('.');
  if (parts.length !== 2) throw new Error('Lien du back-office invalide.');
  checkSig_('admin', (prop_('ADMIN_GEN') || '0') + ':' + parts[0], parts[1]);
  if (Number(parts[0]) < Date.now()) throw new Error('Ce lien du back-office a expiré : ouvre celui du dernier mail Respire.');
}
function adminUrl_() { return webappUrl_() + '?action=admin&t=' + adminToken_(); }

/** Pied des mails envoyés à Yara : lien vers le back-office. */
function adminFooter_() {
  return '<p style="margin-top:18px"><a href="' + esc_(adminUrl_()) + '" style="color:#2442ce">Ouvrir le back-office Respire</a></p>';
}

/** À lancer depuis l'éditeur : envoie à Yara un lien vers son back-office. */
function sendAdminLink() {
  send_(adminEmail_(), 'Respire · ton back-office', layout_(
    '<h2 style="margin:0 0 12px">Ton back-office Respire</h2>' +
    '<p>Toutes les réservations, les pièces à valider et le stock sur une seule page. Les mêmes actions que dans les mails (Publier, Vendue, Annuler…), en plus pratique quand il y a beaucoup à faire.</p>' +
    button_('Ouvrir le back-office', adminUrl_(), '#2442ce') +
    '<p style="color:#888;font-size:13px">Ce lien est personnel : ne le transfère pas. Un lien à jour figure aussi en bas de chaque mail Respire.</p>'));
  return 'Lien envoyé à ' + adminEmail_();
}

/** À lancer depuis l'éditeur en cas de doute : tous les liens du back-office cessent de fonctionner. */
function adminRevoke() {
  setProp_('ADMIN_GEN', String(Number(prop_('ADMIN_GEN') || 0) + 1));
  return 'Anciens liens du back-office révoqués.';
}

/** Données de la page (appelée par google.script.run). */
function adminData(t) {
  checkAdmin_(t);
  var pieces = all_('Pieces'), resas = all_('Reservations'), byId = {};
  pieces.forEach(function (p) { byId[p.id] = p; });
  var thumbs = {};
  var thumb = function (p) {
    if (!(p.id in thumbs)) { var ph = json_(p.photos, []); thumbs[p.id] = ph.length ? dataUri_(ph[0]) : ''; }
    return thumbs[p.id];
  };
  var days = function (d) { return d ? Math.floor(daysSince_(d)) : null; };
  var info = function (p) {
    var s = stock_(p, resas);
    return { id: p.id, titre: title_(p), type: p.type, statut: p.statut, prix: Number(p.prix) || null, dims: dimsText_(p),
      description: p.description || '', total: s.total, vendus: s.vendus, reserves: s.reserves, dispo: s.dispo,
      corriger: actionUrl_('correct', p.id), photo: thumb(p) };
  };
  var reservations = resas.filter(function (r) { return r.statut === 'ouverte' && byId[r.pieceId]; })
    .sort(function (a, b) { return date_(a.creeLe) - date_(b.creeLe); })
    .map(function (r) {
      var p = byId[r.pieceId];
      return { id: r.id, prenom: r.prenom, contact: r.contact, message: r.message, jours: days(r.creeLe),
        relances: Number(r.nbRelances || 0), repondre: replyUrl_(p, r), piece: info(p) };
    });
  var aValider = pieces.filter(function (p) { return p.statut === 'proposee'; }).map(function (p) {
    var a = json_(p.analyse, {});
    return Object.assign(info(p), { alertes: a.alertes || [] });
  });
  var enLigne = pieces.filter(function (p) { return ['publiee', 'reservee', 'vendue'].indexOf(p.statut) >= 0; })
    .sort(function (a, b) { return String(b.publieLe).localeCompare(String(a.publieLe)); }).map(info);
  var enCours = pieces.filter(function (p) { return p.statut === 'depot' || p.statut === 'analyse'; }).map(function (p) {
    var nom = ''; try { nom = DriveApp.getFolderById(p.dossierId).getName(); } catch (e) { /* dossier supprimé */ }
    return { id: p.id, dossier: nom, statut: p.statut, depuis: days(p.statut === 'analyse' ? p.analyseLe : p.vuLe) };
  });
  return { reservations: reservations, aValider: aValider, enLigne: enLigne, enCours: enCours, site: CFG.SITE_URL };
}

/** Actions du back-office : les mêmes fonctions que les boutons des mails. */
function adminAction(t, op, id) {
  checkAdmin_(t);
  switch (op) {
    case 'publish': return publish_(id);
    case 'sold': return sold_(id);
    case 'cancel': return cancel_(id);
    case 'offline': return soldOffline_(id);
    case 'retire': return retire_(id);
  }
  throw new Error('Action inconnue.');
}

/** Vente faite hors du site (marché, Instagram…) : un exemplaire de moins. */
function soldOffline_(pieceId) {
  return withLock_(function () {
    var p = get_('Pieces', pieceId);
    if (!p || ['publiee', 'reservee'].indexOf(p.statut) < 0) throw new Error('Cette pièce n\'est pas en vente.');
    var s = stock_(p);
    if (s.dispo <= 0) throw new Error('Aucun exemplaire libre : clique plutôt « Vendue » sur la réservation concernée.');
    var vendus = s.vendus + 1;
    update_('Pieces', p, { vendus: vendus });
    if (vendus >= s.total) {
      markSold_(p, 'vendue');
      try { DriveApp.getFolderById(p.dossierId).moveTo(DriveApp.getFolderById(prop_('SOLD_ID'))); } catch (e) { console.warn(e); }
      return 'Noté : la pièce est vendue (grisée sur le site).';
    }
    refreshStatut_(p);
    dispatch_('sync');
    return 'Noté : un exemplaire vendu, il en reste ' + stock_(p).dispo + ' disponible(s).';
  });
}

/** Retirer une pièce du site sans la vendre (réservations en cours annulées). */
function retire_(pieceId) {
  return withLock_(function () {
    var p = get_('Pieces', pieceId);
    if (!p || ['publiee', 'reservee', 'vendue'].indexOf(p.statut) < 0) throw new Error('Cette pièce n\'est pas sur le site.');
    update_('Pieces', p, { statut: 'retiree' });
    all_('Reservations').forEach(function (r) {
      if (r.pieceId === p.id && r.statut === 'ouverte') update_('Reservations', r, { statut: 'annulee', closLe: now_() });
    });
    all_('Alertes').forEach(function (a) { if (a.pieceId === p.id) erase_('Alertes', a); });
    dispatch_('sync');
    return 'Pièce retirée du site.';
  });
}

function adminPage_(t) {
  checkAdmin_(t);
  var html = '<!DOCTYPE html><html lang="fr"><head><base target="_top"><meta charset="utf-8">' +
  '<style>' +
  ':root{--b:#2442ce;--r:#ffbed6;--c:#f6f1e8;--i:#1d2346;--g:#6a6f86}' +
  '*{box-sizing:border-box}body{margin:0;background:var(--c);color:var(--i);font:15px/1.5 "Avenir Next",Helvetica,Arial,sans-serif}' +
  'header{background:#fff;border-bottom:1px solid #e3ddd1;padding:14px 20px;display:flex;align-items:center;gap:14px;position:sticky;top:0;z-index:2}' +
  'header img{width:40px;height:40px;border-radius:50%}header h1{font-size:18px;font-weight:600;color:var(--b);margin:0;flex:1}' +
  'header a{color:var(--b);font-size:14px}' +
  'nav{display:flex;gap:6px;flex-wrap:wrap;padding:12px 20px 0;max-width:1000px;margin:0 auto}' +
  'nav button{font-family:inherit;font-size:15px;border:0;background:none;color:var(--g);padding:8px 2px;margin-right:18px;border-bottom:3px solid transparent;cursor:pointer}' +
  'nav button.on{color:var(--b);font-weight:600;border-color:var(--r)}nav b{font-size:12px;background:var(--b);color:#fff;border-radius:9px;padding:0 7px;margin-left:5px}' +
  'main{max-width:1000px;margin:0 auto;padding:16px 20px 60px}' +
  '.it{background:#fff;padding:14px;margin:0 0 12px;display:grid;grid-template-columns:72px 1fr;gap:14px;align-items:start}' +
  '.it img{width:72px;height:72px;object-fit:cover;background:#eee}' +
  '.it h3{margin:0;font-size:16px;color:var(--b)}.meta{color:var(--g);font-size:13px;margin:2px 0}' +
  '.msg{background:var(--c);padding:6px 10px;margin:6px 0;font-size:14px;white-space:pre-wrap}' +
  '.warn{color:#9a5a00;font-size:13px;margin:4px 0}' +
  '.acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}' +
  '.acts button,.acts a{font-family:inherit;font-size:13px;font-weight:600;line-height:1;border:2px solid var(--b);background:#fff;color:var(--b);padding:8px 12px;cursor:pointer;text-decoration:none}' +
  '.acts .go{background:var(--b);color:#fff}.acts .no{border-color:#a33b3b;color:#a33b3b}.acts .sure{background:#1d2346;border-color:#1d2346;color:#fff}' +
  '.tag{display:inline-block;font-size:12px;padding:1px 8px;margin-left:6px;vertical-align:2px}' +
  '.t-publiee{background:#e3f1e6;color:#2f7d4a}.t-reservee{background:var(--r);color:var(--b)}.t-vendue{background:var(--b);color:#fff}' +
  '.empty{color:var(--g);padding:20px 0}.toast{position:fixed;left:50%;bottom:20px;transform:translateX(-50%);background:var(--i);color:#fff;padding:10px 16px;max-width:90vw;display:none}' +
  '.err{background:#a33b3b}' +
  '@media(max-width:600px){.it{grid-template-columns:56px 1fr}.it img{width:56px;height:56px}}' +
  '</style></head><body>' +
  '<header><img src="' + CFG.SITE_URL + '/assets/img/logo-respire.jpg" alt=""><h1>Back-office</h1><a href="' + CFG.SITE_URL + '" target="_blank">Voir le site</a></header>' +
  '<nav id="tabs"></nav><main id="m"><p class="empty">Chargement…</p></main><div class="toast" id="toast"></div>' +
  '<script>' +
  'var T=' + JSON.stringify(t) + ',D=null,tab="resa";' +
  'var TABS=[["resa","Réservations","reservations"],["valider","À valider","aValider"],["ligne","En ligne","enLigne"],["cours","Dépôts en cours","enCours"]];' +
  'function e(s){return String(s==null?"":s).replace(/[&<>"\']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;","\\"":"&quot;","\'":"&#39;"}[c]})}' +
  'function toast(m,err){var x=document.getElementById("toast");x.textContent=m;x.className="toast"+(err?" err":"");x.style.display="block";clearTimeout(x._t);x._t=setTimeout(function(){x.style.display="none"},5000)}' +
  'function load(){google.script.run.withSuccessHandler(function(d){D=d;draw()}).withFailureHandler(function(er){document.getElementById("m").innerHTML="<p class=empty>"+e(er.message)+"</p>"}).adminData(T)}' +
  'function stock(p){if(p.total<2)return "";return " · "+p.total+" ex. : "+p.dispo+" dispo, "+p.reserves+" réservé(s), "+p.vendus+" vendu(s)"}' +
  'function btn(op,id,label,cls){return "<button class=\\""+(cls||"")+"\\" data-op=\\""+op+"\\" data-id=\\""+e(id)+"\\" data-label=\\""+e(label)+"\\">"+e(label)+"</button>"}' +
  'function photo(p){return p.photo?"<img src=\\""+p.photo+"\\" alt=\\"\\">":"<img alt=\\"\\">"}' +
  'function draw(){' +
  ' document.getElementById("tabs").innerHTML=TABS.map(function(x){var n=(D[x[2]]||[]).length;return "<button class=\\""+(tab===x[0]?"on":"")+"\\" data-tab=\\""+x[0]+"\\">"+x[1]+(n?"<b>"+n+"</b>":"")+"</button>"}).join("");' +
  ' var h="";' +
  ' if(tab==="resa"){h=D.reservations.length?D.reservations.map(function(r){var p=r.piece;return "<div class=it>"+photo(p)+"<div><h3>"+e(r.prenom)+" · "+e(p.titre)+"</h3><div class=meta>"+e(r.contact)+" · "+(r.jours<1?"aujourd\'hui":r.jours<2?"hier":"il y a "+r.jours+" jours")+(r.relances?" · "+r.relances+" rappel(s)":"")+(p.prix?" · "+p.prix+" €":"")+e(stock(p))+"</div>"+(r.message?"<div class=msg>"+e(r.message)+"</div>":"")+"<div class=acts><a class=go href=\\""+e(r.repondre)+"\\">Répondre</a>"+btn("sold",r.id,"Vendue")+btn("cancel",r.id,"Annuler la réservation","no")+"</div></div></div>"}).join(""):"<p class=empty>Aucune réservation en cours.</p>"}' +
  ' if(tab==="valider"){h=D.aValider.length?D.aValider.map(function(p){return "<div class=it>"+photo(p)+"<div><h3>"+e(p.titre)+"</h3><div class=meta>"+e(p.dims)+(p.prix?" · "+p.prix+" €":" · prix à saisir")+(p.total>1?" · "+p.total+" exemplaires":"")+"</div><div class=msg>"+e(p.description||"(pas de texte)")+"</div>"+p.alertes.map(function(a){return "<div class=warn>"+e(a)+"</div>"}).join("")+"<div class=acts>"+btn("publish",p.id,"Publier","go")+"<a href=\\""+e(p.corriger)+"\\" target=\\"_blank\\">Corriger</a></div></div></div>"}).join(""):"<p class=empty>Rien à valider.</p>"}' +
  ' if(tab==="ligne"){h=D.enLigne.length?D.enLigne.map(function(p){var on=p.statut!=="vendue";return "<div class=it>"+photo(p)+"<div><h3>"+e(p.titre)+"<span class=\\"tag t-"+p.statut+"\\">"+({publiee:"en vente",reservee:"réservée",vendue:"vendue"})[p.statut]+"</span></h3><div class=meta>"+e(p.dims)+(p.prix?" · "+p.prix+" €":"")+e(stock(p))+"</div><div class=acts><a href=\\""+e(p.corriger)+"\\" target=\\"_blank\\">Corriger</a>"+(on&&p.dispo>0?btn("offline",p.id,p.total>1?"Vendu hors site (1 ex.)":"Vendu hors site"):"")+btn("retire",p.id,"Retirer du site","no")+"</div></div></div>"}).join(""):"<p class=empty>Aucune pièce en ligne.</p>"}' +
  ' if(tab==="cours"){h=D.enCours.length?D.enCours.map(function(p){return "<div class=it><img alt=\\"\\"><div><h3>"+e(p.dossier||p.id)+"</h3><div class=meta>"+(p.statut==="depot"?"Dépôt détecté, en attente que le dossier ne bouge plus":"Analyse en cours")+(p.depuis!=null?" · depuis "+p.depuis+" jour(s)":"")+"</div></div></div>"}).join(""):"<p class=empty>Aucun dépôt en cours. Dépose un dossier dans « À publier » sur ton Drive.</p>"}' +
  ' document.getElementById("m").innerHTML=h;' +
  '}' +
  'document.addEventListener("click",function(ev){' +
  ' var tb=ev.target.closest("[data-tab]");if(tb){tab=tb.dataset.tab;draw();return}' +
  ' var b=ev.target.closest("button[data-op]");if(!b)return;' +
  ' if(!b.classList.contains("sure")){document.querySelectorAll("button.sure").forEach(function(x){x.classList.remove("sure");x.textContent=x.dataset.label});b.classList.add("sure");b.textContent="Confirmer : "+b.dataset.label;return}' +
  ' b.disabled=true;b.textContent="…";' +
  ' google.script.run.withSuccessHandler(function(m){toast(m);load()}).withFailureHandler(function(er){toast(er.message,true);load()}).adminAction(T,b.dataset.op,b.dataset.id);' +
  '});' +
  'load();' +
  '</script></body></html>';
  return HtmlService.createHtmlOutput(html).setTitle('Respire · back-office')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
