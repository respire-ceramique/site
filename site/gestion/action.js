/* Pages des boutons des mails de Yara (Publier, Vendue, Annuler, Corriger) : paramètres signés dans l'ancre. */
(function () {
  // un autre lien ouvert dans le même onglet ne change que l'ancre : on recharge pour l'appliquer
  window.addEventListener("hashchange", function () { location.reload(); });
  var P = new URLSearchParams(location.hash.slice(1));
  var op = P.get("op"), id = P.get("id"), sig = P.get("sig");
  var S = document.getElementById("s");
  function e(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function run(fn, args, ok, ko) {
    fetch(window.RESPIRE.api, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action: "rpc", fn: fn, args: args }) })
      .then(function (r) { return r.json(); })
      .then(function (r) { if (r.ok) ok(r.result); else ko(new Error(r.error || "Erreur inconnue.")); },
            function () { ko(new Error("Connexion impossible : vérifie ta connexion internet et réessaie.")); });
  }
  function fail(er) { S.innerHTML = '<h2>Oups</h2><p class="fail">' + e(er.message) + "</p>"; }
  function note(cls, m) { var n = document.getElementById("note"); n.className = cls; n.textContent = m; n.hidden = false; }
  if (!op || !id || !sig) { fail(new Error("Lien incomplet : utilise le bouton du mail Respire.")); return; }

  if (op === "correct") {
    run("correctData", [id, sig], drawForm, fail);
  } else {
    run("actionInfo", [op, id, sig], function (o) {
      document.title = "Respire · " + o.titre;
      S.innerHTML = "<h2>" + e(o.titre) + "</h2>" +
        '<div class="it">' + (o.photo ? '<img src="' + o.photo + '" alt="">' : '<img alt="">') + "<div><h3>" + e(o.piece) + '</h3><div class="meta">' + e(o.details) + "</div>" +
        (o.texte ? '<div class="msg">' + e(o.texte) + "</div>" : "") + (o.statut && o.statut !== "ouverte" ? '<div class="warn">Statut actuel de la réservation : ' + e(o.statut) + "</div>" : "") + "</div></div>" +
        (o.peutPrevenir ? '<label class="nt" style="margin-top:12px"><input type="checkbox" id="notify" checked> prévenir ' + e(o.prenom) + " par mail</label>" : "") +
        '<div class="save"><button class="go" id="go">' + e(o.label) + "</button></div><p id=\"note\" hidden></p>";
      document.getElementById("go").onclick = function () {
        var b = this; b.disabled = true;
        run("runAction", [op, id, sig, { notify: !!(document.getElementById("notify") || {}).checked }],
          function (m) { b.hidden = true; note("done", m); }, function (er) { b.disabled = false; note("fail", er.message); });
      };
    }, fail);
  }

  function field(name, label, val, extra) { return '<div><label for="f_' + name + '">' + label + '</label><input id="f_' + name + '" name="' + name + '" value="' + e(val) + '" ' + (extra || "") + "></div>"; }
  function drawForm(p) {
    document.title = "Respire · corriger";
    var vids = p.videos || [];
    S.innerHTML = "<h2>Corriger · " + e(p.nom || p.type) + "</h2>" +
      '<form id="pf" onsubmit="return false">' +
      field("nom", "Titre affiché sur le site", p.nom, 'placeholder="ex. Vase bleu nuit"') +
      '<div class="row">' + field("type", "Type (pour le tri)", p.type) + field("prix", "Prix (€)", p.prix, 'inputmode="decimal"') + "</div>" +
      (p.choix && p.choix.length ? '<div class="choix"><span class="hint">Grille :</span> ' + p.choix.map(function (x) { return '<button type="button" data-prix="' + x.prix + '">' + e(x.label) + " · " + x.prix + " €</button>"; }).join("") + "</div>" : "") +
      '<div class="row">' + field("quantite", "Exemplaires", p.quantite || 1, 'inputmode="numeric"') + "<div></div></div>" +
      '<div class="row">' + field("hauteur_cm", "Hauteur (cm)", p.hauteur_cm, 'inputmode="decimal"') + field("diametre_cm", "Diamètre (cm)", p.diametre_cm, 'inputmode="decimal"') + "</div>" +
      '<div class="row">' + field("longueur_cm", "Longueur (cm)", p.longueur_cm, 'inputmode="decimal"') + field("largeur_cm", "Largeur (cm)", p.largeur_cm, 'inputmode="decimal"') + "</div>" +
      '<label for="f_description">Texte</label><textarea id="f_description" name="description" rows="4">' + e(p.description) + "</textarea>" +
      '<label>Photos publiées (cochées)</label><div class="ph">' + p.photos.map(function (f) { return '<label><input type="checkbox" name="photo" value="' + e(f.id) + '"' + (f.garde ? " checked" : "") + '><img src="' + f.src + '" alt=""></label>'; }).join("") + "</div>" +
      (vids.length ? '<label>Vidéos publiées (cochées)</label><div class="ph">' + vids.map(function (f) { return '<label><input type="checkbox" name="video" value="' + e(f.id) + '"' + (f.garde ? " checked" : "") + ">" + (f.src ? '<img src="' + f.src + '" alt="">' : '<span class="noimg">vidéo</span>') + '<span class="vtag">vidéo</span></label>'; }).join("") + "</div>" : "") +
      '<div class="save">' + (p.statut === "proposee" ? '<button class="go" data-pub="1">Enregistrer et publier</button><button data-pub="0">Enregistrer seulement</button>' : '<button class="go" data-pub="0">Enregistrer</button>') + "</div>" +
      '<p id="note" hidden></p></form>';
    var f = document.getElementById("pf");
    f.addEventListener("click", function (ev) {
      var c = ev.target.closest("[data-prix]"); if (c) { f.prix.value = c.dataset.prix; return; }
      var b = ev.target.closest("[data-pub]"); if (!b) return;
      var d = {};
      ["nom", "type", "prix", "quantite", "hauteur_cm", "diametre_cm", "longueur_cm", "largeur_cm", "description"].forEach(function (k) { d[k] = f[k].value; });
      d.photos = [].slice.call(f.querySelectorAll('input[name="photo"]:checked')).map(function (x) { return x.value; });
      if (vids.length) d.videos = [].slice.call(f.querySelectorAll('input[name="video"]:checked')).map(function (x) { return x.value; });
      var all = f.querySelectorAll("[data-pub]"); all.forEach(function (x) { x.disabled = true; });
      run("saveCorrection", [id, sig, d, b.dataset.pub === "1"], function (m) { all.forEach(function (x) { x.disabled = false; }); note("done", m); },
        function (er) { all.forEach(function (x) { x.disabled = false; }); note("fail", er.message); });
    });
  }
})();
