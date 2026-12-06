/* Back-office de Yara : page statique du site, données et actions via Apps Script (jeton signé dans l'ancre #t=…). */
(function () {
  // un autre lien ouvert dans le même onglet ne change que l'ancre : on recharge pour l'appliquer
  window.addEventListener("hashchange", function () { location.reload(); });
  var T = decodeURIComponent((location.hash.match(/[#&]t=([^&]+)/) || [])[1] || ""), D = null, tab = "resa", filtre = "toutes";
  var TABS = [["resa", "Réservations", "reservations"], ["valider", "À valider", "aValider"], ["ligne", "En ligne", "enLigne"], ["cours", "Dépôts en cours", "enCours"]];
  var LIB = { publiee: "en vente", reservee: "réservée", vendue: "vendue", proposee: "à valider" };
  var FILTRES = [["toutes", "Toutes"], ["publiee", "En vente"], ["reservee", "Réservées"], ["vendue", "Vendues"]];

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
  function load() { run("adminData", [T], function (d) { D = d; draw(); }, function (er) { $("m").innerHTML = "<p class=empty>" + e(er.message) + "</p>"; }); }
  function stock(p) { return p.total < 2 ? "" : " · " + p.total + " ex. : " + p.dispo + " dispo, " + p.reserves + " réservé(s), " + p.vendus + " vendu(s)"; }
  function btn(op, id, label, cls) { return '<button class="' + (cls || "") + '" data-op="' + op + '" data-id="' + e(id) + '" data-label="' + e(label) + '">' + e(label) + "</button>"; }
  function photo(p) { return p.photo ? '<img src="' + p.photo + '" alt="">' : '<img alt="">'; }
  // « vers 21 h 50 » (heure estimée) ; « d'une minute à l'autre » si l'estimation est déjà passée
  function vers(t, now) {
    if (!t) return "";
    var d = new Date(t), min = Math.round((t - now) / 60000);
    if (min <= 1) return "d'une minute à l'autre";
    return "vers " + d.getHours() + " h " + ("0" + d.getMinutes()).slice(-2) + " (dans " + (min < 60 ? min + " min" : "environ " + Math.round(min / 60) + " h") + ")";
  }
  function quand(j) { return j < 1 ? "aujourd'hui" : j < 2 ? "hier" : "il y a " + j + " jours"; }
  function edit(p) { return '<button data-edit="' + e(p.id) + '">Corriger</button>'; }

  function draw() {
    $("tabs").innerHTML = TABS.map(function (x) { var n = (D[x[2]] || []).length; return '<button class="' + (tab === x[0] ? "on" : "") + '" data-tab="' + x[0] + '">' + x[1] + (n ? "<b>" + n + "</b>" : "") + "</button>"; }).join("");
    var h = "";
    if (tab === "resa") {
      h = D.reservations.length ? D.reservations.map(function (r) {
        var p = r.piece;
        return '<div class="it">' + photo(p) + "<div><h3>" + e(r.prenom) + " · " + e(p.titre) + '</h3><div class="meta">' + e(r.contact) + " · " + quand(r.jours) +
          (r.relances ? " · " + r.relances + " rappel(s)" : "") + (p.prix ? " · " + p.prix + " €" : "") + e(stock(p)) + "</div>" +
          (r.message ? '<div class="msg">' + e(r.message) + "</div>" : "") +
          '<div class="acts"><a class="go" href="' + e(r.repondre) + '" target="_blank" rel="noopener">Répondre</a>' +
          '<button data-copy="' + e(r.contact) + '">Copier ' + (r.email ? "l'adresse" : "le numéro") + "</button>" +
          btn("sold", r.id, "Vendue") + btn("cancel", r.id, "Annuler la réservation", "no") +
          (r.email ? '<label class="nt"><input type="checkbox" data-notify="' + e(r.id) + '" checked> prévenir ' + e(r.prenom) + " par mail</label>" : "") +
          "</div></div></div>";
      }).join("") : '<p class="empty">Aucune réservation en cours.</p>';
    }
    if (tab === "valider") {
      h = D.aValider.length ? D.aValider.map(function (p) {
        return '<div class="it">' + photo(p) + "<div><h3>" + e(p.titre) + '</h3><div class="meta">' + e(p.dims) + (p.prix ? " · " + p.prix + " €" : p.choix && p.choix.length ? " · prix à choisir : " + p.choix.map(function (c) { return c.label + " " + c.prix + " €"; }).join(", ") : " · prix à saisir") + (p.total > 1 ? " · " + p.total + " exemplaires" : "") + "</div>" +
          '<div class="msg">' + e(p.description || "(pas de texte)") + "</div>" +
          p.alertes.map(function (a) { return '<div class="warn">' + e(a) + "</div>"; }).join("") +
          '<div class="acts">' + btn("publish", p.id, "Publier", "go") + edit(p) + btn("reanalyse", p.id, "Réanalyser") + "</div></div></div>";
      }).join("") : '<p class="empty">Rien à valider.</p>';
    }
    if (tab === "ligne") {
      var liste = D.enLigne.filter(function (p) { return filtre === "toutes" || p.statut === filtre; });
      h = '<div class="filters">' + FILTRES.map(function (f) {
        var n = f[0] === "toutes" ? D.enLigne.length : D.enLigne.filter(function (p) { return p.statut === f[0]; }).length;
        return '<button class="' + (filtre === f[0] ? "on" : "") + '" data-filtre="' + f[0] + '">' + f[1] + " (" + n + ")</button>";
      }).join("") + "</div>";
      h += liste.length ? liste.map(function (p) {
        var on = p.statut !== "vendue";
        return '<div class="it">' + photo(p) + "<div><h3>" + e(p.titre) + '<span class="tag t-' + p.statut + '">' + LIB[p.statut] + "</span></h3>" +
          '<div class="meta">' + e(p.dims) + (p.prix ? " · " + p.prix + " €" : "") + e(stock(p)) + "</div>" +
          '<div class="acts">' + edit(p) + (on && p.dispo > 0 ? btn("offline", p.id, p.total > 1 ? "Vendu hors site (1 ex.)" : "Vendu hors site") : "") +
          btn("retire", p.id, "Retirer du site", "no") + "</div></div></div>";
      }).join("") : '<p class="empty">Aucune pièce dans cette catégorie.</p>';
    }
    if (tab === "cours") {
      h = D.enCours.length ? '<p class="intro">Après ton dépôt : le site attend que le dossier ne bouge plus pendant 10 minutes (pour ne pas partir avec la moitié des photos), puis l\'analyse prend quelques minutes et le mail « à valider » arrive. Tu as fini de déposer ? « Analyser maintenant » saute l\'attente. Ensuite, après ton « Publier », la pièce est sur le site en 1 à 3 minutes.</p>' + D.enCours.map(function (p) {
        var files = [p.nImg + " photo" + (p.nImg > 1 ? "s" : ""), p.nVid ? p.nVid + " vidéo" + (p.nVid > 1 ? "s" : "") : ""].filter(Boolean).join(" · ");
        var state, eta;
        if (p.statut === "depot") {
          state = p.bouge ? "Dépôt en cours : des fichiers arrivent encore" : "Dépôt détecté, en attente que le dossier ne bouge plus";
          eta = p.analyse ? "analyse " + vers(p.analyse, p.maintenant) + ", mail « à valider » " + vers(p.mail, p.maintenant) : "en attente d'une première photo";
        } else {
          state = "Analyse en cours" + (p.depuisMin ? " depuis " + p.depuisMin + " min" : "") + (p.lot > 1 ? " (" + p.lot + " pièces analysées ensemble)" : "");
          eta = "mail « à valider » " + vers(p.mail, p.maintenant);
        }
        return '<div class="it">' + (p.photo ? '<img src="' + p.photo + '" alt="">' : '<img alt="">') + "<div><h3>" + e(p.dossier || p.id) + '</h3><div class="meta">' + e(files) + " · " + e(state) + "</div>" +
          '<div class="eta">' + e(eta) + "</div>" +
          (p.statut === "depot" && p.nImg ? '<div class="acts">' + btn("analyse", p.id, "Analyser maintenant") + "</div>" : "") + "</div></div>";
      }).join("") : '<p class="empty">Aucun dépôt en cours. Dépose un dossier dans « À publier » sur ton Drive.</p>';
    }
    $("m").innerHTML = h;
  }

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
  document.addEventListener("click", function (ev) {
    var t = ev.target;
    if (t.id === "veil" || t.closest("[data-close]")) { closePanel(); return; }
    var tb = t.closest("[data-tab]"); if (tb) { tab = tb.dataset.tab; draw(); return; }
    var fl = t.closest("[data-filtre]"); if (fl) { filtre = fl.dataset.filtre; draw(); return; }
    var cp = t.closest("[data-copy]");
    if (cp) {
      var v = cp.dataset.copy, ta = document.createElement("textarea"), okc = false;
      ta.value = v; document.body.appendChild(ta); ta.select();
      try { okc = document.execCommand("copy"); } catch (x) { /* navigateur sans copie */ }
      ta.remove(); toast(okc ? "Copié : " + v : v); return;
    }
    if (t.id === "add") { picked = []; pickedVideos = []; clearTimeout(gpTimer); openPanel(form({ quantite: 1 }, true)); return; }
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
      run("adminCreate", [T, d], function (m) { toast(m); closePanel(); tab = d.publish ? "ligne" : "valider"; load(); }, function (er) { cr.disabled = false; cr.textContent = d.publish ? "Ajouter et publier" : "Ajouter sans publier"; toast(er.message, true); });
      return;
    }
    var b = t.closest("button[data-op]");
    if (!b) return;
    if (!b.classList.contains("sure")) {
      document.querySelectorAll("button.sure").forEach(function (x) { x.classList.remove("sure"); x.textContent = x.dataset.label; });
      b.classList.add("sure"); b.textContent = "Confirmer : " + b.dataset.label; return;
    }
    b.disabled = true; b.textContent = "…";
    var nt = document.querySelector('[data-notify="' + b.dataset.id + '"]');
    run("adminAction", [T, b.dataset.op, b.dataset.id, { notify: !!(nt && nt.checked) }], function (m) { toast(m); load(); }, function (er) { toast(er.message, true); load(); });
  });
  load();
})();
