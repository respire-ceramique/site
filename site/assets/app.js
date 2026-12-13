(function () {
  "use strict";
  var API = (window.RESPIRE || {}).api;
  // « Comment ça marche ? » : déplié sur ordinateur, replié sur téléphone (les pièces d'abord)
  var HOW = document.querySelector("details.how");
  if (HOW && window.matchMedia("(min-width: 721px)").matches) HOW.open = true;
  // Statistiques de visite : compteurs anonymes (aucun cookie, aucune donnée personnelle), lus dans le back-office
  var STAT = (window.RESPIRE || {}).mail, SRC = (function () {
    var q = location.search + " " + document.referrer;
    if (/instagram|igshid|ig_/i.test(q)) return "instagram";
    if (/google\./i.test(document.referrer) || /utm_source=google/i.test(q)) return "google";
    if (!document.referrer || document.referrer.indexOf(location.host) >= 0) return "direct";
    return "autre";
  })(), APP = matchMedia("(pointer: coarse)").matches ? "mobile" : "ordi";
  // Appareils de l'atelier (le back-office y a été ouvert) : leurs visites ne sont pas comptées
  var ATELIER = false;
  try {
    ATELIER = localStorage.getItem("respire-stats-off") === "1" || !!localStorage.getItem("respire-atelier") || /[?&]atelier=1/.test(location.search);
    if (/[?&]atelier=1/.test(location.search)) localStorage.setItem("respire-stats-off", "1");
  } catch (x) { /* stockage refusé */ }
  function stat(e, p) {
    if (ATELIER) return;
    if (!STAT || /^(localhost|127\.)/.test(location.hostname) && !/\/mail$/.test(STAT)) return;
    try { navigator.sendBeacon(STAT + "/stat", JSON.stringify({ e: e, p: p ? p.id : "", s: SRC, a: APP })); } catch (x) { /* statistique perdue : sans gravité */ }
  }
  try { if (!sessionStorage.getItem("respire-v")) { sessionStorage.setItem("respire-v", "1"); stat("visite"); } } catch (x) { stat("visite"); }
  document.addEventListener("click", function (ev) { var a = ev.target.closest && ev.target.closest('a[href*="instagram.com"]'); if (a) stat("insta"); });
  var pieces = [];
  // Pièces réservées depuis ce navigateur (pour afficher « Réservée pour vous »)
  var mine = {};
  try { mine = JSON.parse(localStorage.getItem("respire_resas") || "{}"); } catch (e) { mine = {}; }
  function rememberMine(id, resaId) { mine[id] = resaId || Date.now(); try { localStorage.setItem("respire_resas", JSON.stringify(mine)); } catch (e) { /* navigation privée */ } }
  function qty(p) { return Math.max(1, Number(p.quantite) || 1); }
  function dispo(p) { return p.dispo == null ? (p.statut === "publiee" ? qty(p) : 0) : Number(p.dispo); }
  // « 3 exemplaires », « Plus que 2 », « Dernier exemplaire » (rien pour une pièce unique)
  function stockText(p) {
    if (qty(p) < 2 || p.statut === "vendue") return "";
    var d = dispo(p);
    if (d <= 0) return "";
    if (d === 1) return "Dernier exemplaire";
    return d >= qty(p) ? qty(p) + " exemplaires" : "Plus que " + d;
  }
  var current = null;
  var filter = "tout";
  var onlyAvailable = false;
  var ORDER = { publiee: 0, reservee: 0, vendue: 1 };  // les vendues en fin de liste

  // Le / la selon la pièce : « Je le veux » pour un vase, « Je la veux » pour une tasse.
  // On lit le titre (après « Déco de Noël - » s'il y en a un), sinon le type ; « la pièce » par défaut.
  var MASC = /^(vase|bol|soliflore|porte-savon|pot|mug|plat|pichet|sapin|bougeoir|photophore|saladier|gobelet|vide-poche|cache-pot|objet|ensemble|duo|lot|set|plateau|bougeoir|coquetier|beurrier|sucrier|cendrier|miroir|cadre|tableau|bijou|pendentif|santon|ange|cœur|coeur|oiseau|poisson)$/;
  var FEM = /^(tasse|assiette|coupe|coupelle|suspension|étoile|etoile|déco|deco|décoration|theiere|théière|carafe|boîte|boite|lampe|cuillère|cuillere|tirelire|pièce|piece|jarre|cruche|soucoupe|écuelle|ecuelle|gourde|bougie|boule|guirlande|planche|plaque|applique|statuette|figurine)$/;
  function genre(p) {
    var nom = String(p.nom || ""), i = nom.lastIndexOf(" - ");
    var mots = (i >= 0 ? nom.slice(i + 3) : nom).toLowerCase().split(/[\s']+/).concat(String(p.type || "").toLowerCase());
    for (var k = 0; k < mots.length; k++) {
      var m = mots[k].replace(/[^a-zàâçéèêëîïôûùüÿœ-]/g, ""), sg = m.replace(/[sx]$/, "");
      if (MASC.test(m) || MASC.test(sg)) return "m";
      if (FEM.test(m) || FEM.test(sg)) return "f";
    }
    return "f";
  }
  function jeVeux(p) { return genre(p) === "m" ? "Je le veux" : "Je la veux"; }
  function libere(p) { return genre(p) === "m" ? "s'il se libère" : "si elle se libère"; }
  function plural(t) {
    var LIB = { deco: "Décos" };
    if (LIB[t]) return LIB[t];
    var w = t.charAt(0).toUpperCase() + t.slice(1);
    return /[sx]$/.test(w) ? w : w + "s";
  }
  function renderFilters(visible) {
    var nav = document.getElementById("filters");
    var counts = {};
    visible.forEach(function (p) { counts[p.type] = (counts[p.type] || 0) + 1; });
    var types = Object.keys(counts).sort();
    nav.textContent = "";
    if (types.length < 2) { filter = "tout"; return; }
    if (filter !== "tout" && !counts[filter]) filter = "tout";
    [["tout", "Tout", visible.length]].concat(types.map(function (t) { return [t, plural(t), counts[t]]; }))
      .forEach(function (f) {
        var b = el("button", "", f[1]);
        b.type = "button";
        b.appendChild(el("span", "", f[2]));
        b.setAttribute("aria-pressed", String(filter === f[0]));
        b.onclick = function () { filter = f[0]; render(); };
        nav.appendChild(b);
      });
  }

  function cm(mm) { return mm ? String(Math.round(mm) / 10).replace(".", ",") : ""; }
  function dims(p) {
    var out = [];
    if (p.diametre_mm) out.push("Ø " + cm(p.diametre_mm) + " cm");
    if (p.longueur_mm) out.push(cm(p.longueur_mm) + " × " + cm(p.largeur_mm) + " cm");
    if (p.hauteur_mm) out.push("H " + cm(p.hauteur_mm) + " cm");
    return out.join(" · ");
  }
  function title(p) { var t = p.nom || p.type; return t.charAt(0).toUpperCase() + t.slice(1); }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  // La section « La prochaine fournée » devient une tuile de la grille (même nœud : le formulaire garde son état)
  var TUILE_FOURNEE = (function () {
    var s = document.querySelector("section.fournee"), a = document.createElement("article");
    a.className = "piece f-tuile"; a.setAttribute("aria-labelledby", "titre-fournee");
    while (s.firstChild) a.appendChild(s.firstChild);
    s.remove();
    return a;
  })();
  function render() {
    var grid = document.getElementById("grid");
    grid.textContent = "";
    var visible = pieces.filter(function (p) { return p.statut in ORDER && (!onlyAvailable || p.statut === "publiee"); })
      .sort(function (a, b) { return ORDER[a.statut] - ORDER[b.statut]; });  // tri stable : ordre de publication conservé
    var empty = document.getElementById("empty");
    if (!empty.dataset.base) empty.dataset.base = empty.innerHTML;
    var none = !visible.some(function (p) { return p.statut !== "vendue"; });
    var othersLeft = pieces.some(function (p) { return p.statut === "reservee"; });
    if (onlyAvailable && none && othersLeft) empty.textContent = "Aucune pièce disponible pour le moment : désactivez le filtre pour voir les pièces réservées.";
    else empty.innerHTML = empty.dataset.base;
    empty.hidden = !none;
    renderFilters(visible);
    visible.forEach(function (p) {
      var sold = p.statut === "vendue";
      var card = el("article", "piece" + (p.statut === "reservee" ? " is-reserved" : "") + (sold ? " is-sold" : ""));
      card.id = p.id;
      card.hidden = filter !== "tout" && p.type !== filter;
      var fig = el("button", "photo");
      fig.type = "button";
      fig.setAttribute("aria-label", "Voir les photos : " + title(p));
      if (p.photos[0]) {
        var img = el("img");
        img.src = p.photos[0].vignette;
        img.alt = title(p) + (p.description ? " : " + p.description : "");
        img.loading = "lazy";
        fig.appendChild(img);
      }
      var nv = (p.videos || []).length;
      if (p.photos.length > 1 || nv) fig.appendChild(el("span", "count", [p.photos.length > 1 ? p.photos.length + " photos" : "", nv ? nv + " vidéo" + (nv > 1 ? "s" : "") : ""].filter(Boolean).join(" · ")));
      if (p.statut === "reservee") fig.appendChild(el("span", "sticker", "réservée"));
      if (sold) fig.appendChild(el("span", "stamp", "vendue"));
      fig.onclick = function () { openViewer(p, 0); };
      card.appendChild(fig);
      var body = el("div", "body");
      body.appendChild(el("h3", "", title(p)));
      var meta = [dims(p), p.prix ? p.prix + " €" : ""].filter(Boolean).join(" · ");
      if (meta) body.appendChild(el("p", "dims", meta));
      if (stockText(p)) body.appendChild(el("p", "stock", stockText(p)));
      if (mine[p.id] && !sold) body.appendChild(el("p", "mine", genre(p) === "m" ? "Réservé pour vous" : "Réservée pour vous"));
      if (p.description) body.appendChild(el("p", "desc", p.description));
      if (sold) { card.appendChild(body); grid.appendChild(card); return; }
      var btn = el("button", "btn" + (p.statut === "reservee" ? " btn-ghost" : ""),
        p.statut === "reservee" ? "Me prévenir " + libere(p) : jeVeux(p));
      btn.type = "button";
      btn.onclick = function () { p.statut === "reservee" ? openForm("notify", p) : openForm("want", p); };
      body.appendChild(btn);
      card.appendChild(body);
      grid.appendChild(card);
    });
    // « La prochaine fournée » : une tuile parmi les pièces, en 7e position (à la fin s'il y en a moins)
    if (visible.length) grid.insertBefore(TUILE_FOURNEE, grid.children[6] || null);
    if (location.hash) {
      var target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (target) { target.scrollIntoView({ block: "center" }); target.classList.add("flash"); }
    }
  }

  document.getElementById("only-available").onchange = function () { onlyAvailable = this.checked; render(); };

  // Visionneuse
  var vIndex = 0, vPiece = null, vMedia = [];
  // Lien d'une pièce : /p/<nom>-<5 dernières lettres de l'id>/ (même découpage que pipeline/pages.py)
  function slug(p) {
    var t = String(p.nom || p.type || "piece").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
      .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50).replace(/-+$/g, "") || "piece";
    return t + "-" + p.id.slice(-5);
  }
  function lienPiece(p) { return "https://respire-ceramique.fr/p/" + slug(p) + "/"; }
  var EN_LIGNE = /(^|\.)respire-ceramique\.fr$/.test(location.hostname);
  // Photos et vidéos dans la même visionneuse : les vidéos juste après la photo principale
  function media(p) {
    var v = (p.videos || []).map(function (x) { return { video: x.src, poster: x.poster }; });
    return p.photos.slice(0, 1).concat(v, p.photos.slice(1));
  }
  function openViewer(p, i) {
    stat("piece", p);
    vPiece = p; vIndex = i; vMedia = media(p);
    document.getElementById("v-title").textContent = title(p);
    document.getElementById("v-meta").textContent = [dims(p), p.prix ? p.prix + " €" : "", stockText(p)].filter(Boolean).join(" · ");
    document.getElementById("v-desc").textContent = p.description || "";
    var sold = p.statut === "vendue", vb = document.getElementById("v-btn");
    vb.hidden = sold;
    document.getElementById("v-sold").hidden = !sold;
    vb.textContent = p.statut === "reservee" ? "Me prévenir " + libere(p) : jeVeux(p);
    vb.onclick = function () { document.getElementById("viewer").close(); openForm(p.statut === "reservee" ? "notify" : "want", p); };
    document.getElementById("v-envoi-msg").textContent = "";
    showPhoto();
    document.getElementById("viewer").showModal();
    if (EN_LIGNE && history.replaceState) history.replaceState(null, "", "/p/" + slug(p) + "/");  // l'adresse affichée = le lien de la pièce
  }
  function showPhoto() {
    var m = vMedia[vIndex], n = vMedia.length;
    var img = document.getElementById("viewer-img"), vid = document.getElementById("viewer-video");
    vid.pause();
    if (m.video) {
      img.hidden = true; vid.hidden = false;
      vid.poster = m.poster; vid.src = m.video;
      vid.setAttribute("aria-label", title(vPiece) + " (vidéo)");
      var pl = vid.play(); if (pl && pl.catch) pl.catch(function () { /* lecture automatique refusée : bouton lecture */ });
    } else {
      vid.hidden = true; vid.removeAttribute("src"); vid.load();
      img.hidden = false; img.src = m.src;
      img.alt = title(vPiece) + " (" + (vIndex + 1) + "/" + n + ")";
    }
    var many = n > 1;
    document.getElementById("prev").hidden = document.getElementById("next").hidden = !many;
    document.getElementById("v-count").textContent = many ? (vIndex + 1) + " / " + n : "";
    document.getElementById("v-count").hidden = !many;
  }
  document.getElementById("prev").onclick = function () { vIndex = (vIndex - 1 + vMedia.length) % vMedia.length; showPhoto(); };
  document.getElementById("next").onclick = function () { vIndex = (vIndex + 1) % vMedia.length; showPhoto(); };
  document.getElementById("viewer").addEventListener("close", function () {
    document.getElementById("viewer-video").pause();
    if (EN_LIGNE && history.replaceState && /^\/p\//.test(location.pathname)) history.replaceState(null, "", "/");
  });
  // « Partager » : la feuille de partage du téléphone, sinon le lien copié
  document.getElementById("v-envoi").onclick = function () {
    var p = vPiece, url = lienPiece(p), msg = document.getElementById("v-envoi-msg");
    stat("partage", p);
    if (navigator.share) { navigator.share({ title: title(p) + " · Respire", url: url }).catch(function () { /* partage annulé */ }); return; }
    var fin = function () { msg.textContent = "Lien copié : collez-le où vous voulez."; };
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(fin, function () { msg.textContent = url; });
    else msg.textContent = url;
  };
  // Pièce demandée par le lien (page /p/…, ou #p=… après un ancien lien) : on ouvre directement sa visionneuse
  function pieceDuLien() {
    var m = document.querySelector('meta[name="respire-piece"]'), h = (location.hash.match(/[#&]p=([\w-]+)/) || [])[1] || "";
    if (m) return m.content;
    return h;
  }

  // Formulaires
  function openForm(kind, p) {
    current = p;
    var dlg = document.getElementById(kind);
    var form = dlg.querySelector("form");
    form.reset();
    form.querySelector(".form-msg").textContent = "";
    form.querySelector("button[type=submit]").disabled = false;
    form.querySelector("button[type=submit]").hidden = false;
    var thumb = document.getElementById("want-thumb");
    if (thumb) thumb.src = p.photos[0] ? p.photos[0].vignette : "";
    var label = document.getElementById("want-piece");
    if (label) label.textContent = title(p) + (p.prix ? " · " + p.prix + " €" : "") + (dims(p) ? " · " + dims(p) : "");
    if (kind === "want") { choixNb(dispo(p)); stat("veux", p); }
    var h2 = dlg.querySelector("h2");
    if (h2) h2.textContent = kind === "want" ? jeVeux(p) : kind === "notify" ? "Me prévenir " + libere(p) : h2.textContent;
    dlg.showModal();
  }
  // Choix du nombre d'exemplaires, seulement s'il en reste plusieurs
  function choixNb(d) {
    var sel = document.getElementById("want-nb"), n = Math.max(1, Math.min(d, 20));
    sel.innerHTML = "";
    for (var i = 1; i <= n; i++) { var o = el("option", "", String(i)); o.value = String(i); sel.appendChild(o); }
    document.getElementById("want-nb-l").hidden = n < 2;
  }
  document.querySelectorAll("[data-close]").forEach(function (b) {
    b.onclick = function () { b.closest("dialog").close(); };
  });
  document.querySelectorAll("dialog").forEach(function (d) {
    d.addEventListener("click", function (e) { if (e.target === d) d.close(); });
  });

  function post(data) {
    if (!API) return Promise.reject(new Error("Réservations pas encore branchées."));
    return fetch(API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(data) })
      .then(function (r) { return r.json(); });
  }

  function handle(formId, action, onOk) {
    var form = document.getElementById(formId);
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var msg = form.querySelector(".form-msg"), btn = form.querySelector("button[type=submit]");
      var data = { action: action };
      if (action !== "contact") data.pieceId = current.id;
      new FormData(form).forEach(function (v, k) { data[k] = v; });
      btn.disabled = true;
      msg.className = "form-msg";
      msg.textContent = "Envoi…";
      post(data).then(function (res) {
        if (res.ok) {
          btn.hidden = true; msg.textContent = typeof onOk === "function" ? onOk() : onOk;
          stat(action === "reserve" ? "reserve" : action === "notify" ? "alerte" : "contact", action === "contact" ? null : current);
          // Après une réservation avec un e-mail : proposer la prochaine fournée en un clic
          if (action === "reserve" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(data.contact || "").trim())) {
            var fb = document.createElement("button"); fb.type = "button"; fb.className = "btn btn-ghost f-oui"; fb.textContent = "Me prévenir aussi de la prochaine fournée";
            fb.onclick = function () {
              fb.disabled = true;
              post({ action: "fournee", email: String(data.contact).trim(), source: "reservation" }).then(function (r) { fb.replaceWith(document.createTextNode(r.ok ? " C'est noté pour la prochaine fournée !" : " " + (r.error || ""))); }, function () { fb.disabled = false; });
            };
            msg.appendChild(document.createElement("br")); msg.appendChild(fb);
          }
          if (action === "reserve") {
            rememberMine(current.id, res.resa);
            current.dispo = res.dispo != null ? res.dispo : Math.max(0, dispo(current) - Number(data.nb || 1));
            if (current.dispo <= 0) current.statut = "reservee";
          }
          return;
        }
        msg.className = "form-msg err";
        msg.textContent = res.error || "Une erreur est survenue.";
        btn.disabled = false;
        if (res.code === "deja_reservee") { current.statut = "reservee"; current.dispo = 0; render(); }
        if (res.code === "indisponible") { current.statut = "vendue"; render(); }
        if (res.code === "quantite" && res.dispo != null) { current.dispo = res.dispo; choixNb(res.dispo); render(); }
      }).catch(function (err) {
        msg.className = "form-msg err";
        msg.textContent = (err && err.message) || "Connexion impossible. Vous pouvez aussi écrire à Yara sur Instagram.";
        btn.disabled = false;
      });
    });
  }
  handle("want-form", "reserve", "Merci ! C'est noté, je vous recontacte très vite. Yara");
  handle("notify-form", "notify", function () { return "C'est noté : vous serez prévenu(e) " + libere(current) + "."; });
  // Encart « Être prévenu de la prochaine fournée »
  TUILE_FOURNEE.querySelector("#fournee-form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var f = ev.target, m = TUILE_FOURNEE.querySelector("#fournee-msg"), b = f.querySelector("button");
    b.disabled = true; m.className = "form-msg"; m.textContent = "Envoi…";
    post({ action: "fournee", email: f.email.value, website: f.website.value, source: "encart" }).then(function (r) {
      if (r.ok) { f.hidden = true; m.textContent = "C'est noté ! Vous recevrez un mail dès que la prochaine fournée sera en ligne."; return; }
      m.className = "form-msg err"; m.textContent = r.error || "Une erreur est survenue."; b.disabled = false;
    }, function () { m.className = "form-msg err"; m.textContent = "Connexion impossible : réessayez dans un instant."; b.disabled = false; });
  });
  handle("contact-form", "contact", "Merci, votre message est bien parti ! Je vous réponds très vite. Yara");
  // Formulaire de contact (section en bas de page et lien du pied de page)
  document.querySelectorAll("[data-contact]").forEach(function (b) {
    b.addEventListener("click", function (e) {
      e.preventDefault();
      var form = document.getElementById("contact-form");
      if (form.querySelector("button[type=submit]").hidden) { form.reset(); form.querySelector(".form-msg").textContent = ""; }
      form.querySelector("button[type=submit]").hidden = false;
      form.querySelector("button[type=submit]").disabled = false;
      document.getElementById("contact").showModal();
    });
  });
  if (location.hash === "#contact") document.getElementById("contact").showModal();
  document.getElementById("want").addEventListener("close", function () {
    if (document.querySelector("#want-form button[type=submit]").hidden) render();
  });

  // Chargement : catalogue publié + statut en direct (« Réservée » sans attendre la mise à jour du site)
  fetch("data/pieces.json?t=" + Date.now()).then(function (r) { return r.json(); }).then(function (list) {
    pieces = list;
    render();
    var cible = pieceDuLien();
    if (cible) {
      var p = pieces.filter(function (x) { return x.id === cible || x.id.slice(-5) === cible.slice(-5); })[0];
      if (p) openViewer(p, 0);
      else if (EN_LIGNE && history.replaceState) history.replaceState(null, "", "/");
    }
    if (!API) return;
    fetch(API + "?action=status").then(function (r) { return r.json(); }).then(function (s) {
      if (!s.ok) return;
      pieces.forEach(function (p) {
        if (s.pieces[p.id]) p.statut = s.pieces[p.id];
        if (s.dispo && s.dispo[p.id] != null) p.dispo = s.dispo[p.id];
      });
      // « Réservée pour vous » seulement si la réservation est toujours en cours
      if (s.resas) {
        var open = {};
        s.resas.forEach(function (id) { open[id] = true; });
        Object.keys(mine).forEach(function (pid) { if (!open[mine[pid]]) delete mine[pid]; });
        try { localStorage.setItem("respire_resas", JSON.stringify(mine)); } catch (e) { /* navigation privée */ }
      }
      render();
    }).catch(function () { /* le catalogue publié suffit */ });
  });
})();
