"""Guide utilisateur de Yara (HTML -> PDF via Chrome headless).

Usage : python design/guide/build_guide.py  ->  design/guide/Respire-guide-utilisateur.pdf
Captures : design/guide/ecrans/ (simulateur : node dev/guide_scenario.js puis zsh design/guide/capture.sh)
"""
import subprocess
from pathlib import Path

G = Path(__file__).parent
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
BLEU, ROSE, CREME, ENCRE = "#2442ce", "#ffbed6", "#f6f1e9", "#1f1e1c"

CSS = f"""
@page{{size:A4;margin:0}}
*{{box-sizing:border-box}}
body{{margin:0;font:10.5pt/1.5 'Avenir Next',sans-serif;color:{ENCRE};-webkit-print-color-adjust:exact;print-color-adjust:exact}}
.pg{{width:210mm;height:297mm;padding:16mm 17mm 14mm;position:relative;overflow:hidden;page-break-after:always}}
.pg:last-child{{page-break-after:auto}}
h1{{font:400 40pt/1.02 Didot,serif;margin:0}}
h2{{font:400 25pt/1.05 Didot,serif;margin:0 0 2mm}}
h3{{font:600 12pt/1.3 'Avenir Next';margin:5mm 0 1.5mm}}
p{{margin:0 0 2.5mm}}
.kick{{font-size:8pt;letter-spacing:.22em;text-transform:uppercase;color:{BLEU};font-weight:600}}
.lead{{font:italic 13pt/1.4 Didot,serif;color:#55514b;margin:1mm 0 6mm}}
.step{{display:inline-flex;align-items:center;justify-content:center;width:9mm;height:9mm;border-radius:50%;background:{BLEU};color:#fff;font:600 13pt/1 'Avenir Next';margin-right:3mm;vertical-align:middle}}
.b{{position:absolute;width:7mm;height:7mm;margin:-3.5mm 0 0 -3.5mm;border-radius:50%;background:#e8401c;color:#fff;font:700 9.5pt/7mm 'Avenir Next';text-align:center;box-shadow:0 0 0 .7mm #fff}}
.shot{{position:relative;border:.3mm solid #d9d3c9;border-radius:2mm;overflow:visible;background:#fff}}
.shot img{{width:100%;display:block;border-radius:2mm}}
.legend{{list-style:none;padding:0;margin:0}}
.legend li{{display:flex;gap:3mm;margin:0 0 2.6mm;align-items:flex-start}}
.legend .n{{flex:none;width:6mm;height:6mm;border-radius:50%;background:#e8401c;color:#fff;font:700 8.5pt/6mm 'Avenir Next';text-align:center;margin-top:.5mm}}
.two{{display:grid;grid-template-columns:1fr 1fr;gap:9mm}}
.tip{{background:{CREME};border-left:1.2mm solid {BLEU};padding:3.5mm 4.5mm;border-radius:1.5mm;margin:4mm 0;font-size:10pt}}
.warn{{background:#fff1e8;border-left:1.2mm solid #e8401c;padding:3.5mm 4.5mm;border-radius:1.5mm;margin:4mm 0;font-size:10pt}}
.foot{{position:absolute;left:17mm;right:17mm;bottom:9mm;display:flex;justify-content:space-between;font-size:8pt;color:#8b857c}}
.btn{{display:inline-block;padding:.6mm 3mm;border-radius:3mm;color:#fff;font-weight:600;font-size:9pt}}
.g{{background:#2f7d4a}}.m{{background:#8a6d3b}}.r{{background:#a33b3b}}.bl{{background:{BLEU}}}
.flow{{display:grid;grid-template-columns:repeat(4,1fr);gap:4mm;margin:6mm 0 4mm}}
.flow div{{background:{CREME};border-radius:3mm;padding:5mm 4mm;position:relative}}
.flow .ic{{font-size:20pt;line-height:1;margin-bottom:2mm}}
.flow b{{display:block;font-size:11pt;margin-bottom:1mm}}
.flow small{{display:block;color:#55514b;font-size:9pt;line-height:1.35}}
.tree{{font:10pt/1.9 Menlo,monospace;background:{CREME};border-radius:3mm;padding:4mm 5mm}}
.tree .f{{color:{BLEU};font-weight:600}}
.phone{{width:46mm;border:1.6mm solid #1f1e1c;border-radius:6mm;padding:3mm 2.6mm;background:#fff;font-size:8pt}}
.phone .t{{font-weight:600;font-size:8.5pt;margin-bottom:2mm}}
.phone .row{{display:flex;align-items:center;gap:2mm;padding:1.6mm 0;border-bottom:.2mm solid #eee}}
.phone .dir{{width:4mm;height:3.2mm;background:#9aa6b8;border-radius:.6mm}}
.phone .hl{{background:#eef1ff;border-radius:1mm;padding-left:1mm}}
.phone .fab{{margin:3mm 0 0 auto;width:9mm;height:9mm;border-radius:3mm;background:{ROSE};color:#1f1e1c;font:600 13pt/9mm 'Avenir Next';text-align:center}}
.phones{{display:flex;gap:6mm;align-items:flex-start;margin:4mm 0}}
.cap{{font-size:8.5pt;color:#55514b;margin-top:1.5mm;text-align:center}}
table.faq td{{vertical-align:top;padding:2.2mm 0;border-top:.2mm solid #e2dccf;font-size:9.8pt}}
table.faq td:first-child{{width:62mm;font-weight:600;padding-right:5mm}}
"""


def badges(items):
    return "".join(f'<span class="b" style="left:{x}%;top:{y}%">{n}</span>' for n, x, y in items)


def foot(n):
    return f'<div class="foot"><span>Respire · mode d\'emploi du site</span><span>{n}</span></div>'


TOP = """<svg viewBox="0 0 260 170" width="100%"><rect width="260" height="170" rx="10" fill="#3a4250"/>
<ellipse cx="110" cy="80" rx="52" ry="52" fill="#2442ce"/><ellipse cx="110" cy="80" rx="44" ry="44" fill="#ece5d8"/>
<rect x="178" y="98" width="62" height="40" rx="3" fill="#ffbed6"/><text x="209" y="122" font-family="Snell Roundhand,cursive" font-size="15" fill="#2442ce" text-anchor="middle">Respire</text>
<text x="130" y="160" font-family="Avenir Next" font-size="10" fill="#fff" text-anchor="middle">vue de dessus · carte posée à plat, au niveau du pied</text></svg>"""
SIDE = """<svg viewBox="0 0 260 170" width="100%"><rect width="260" height="170" rx="10" fill="#3a4250"/>
<path d="M60 40 h100 l-22 82 h-56 z" fill="#ece5d8"/><rect x="60" y="36" width="100" height="6" fill="#2442ce"/>
<rect x="184" y="62" width="40" height="62" rx="3" fill="#ffbed6"/><text x="204" y="97" font-family="Snell Roundhand,cursive" font-size="11" fill="#2442ce" text-anchor="middle">Respire</text>
<line x1="20" y1="124" x2="240" y2="124" stroke="#9aa3b2" stroke-width="2"/>
<text x="130" y="152" font-family="Avenir Next" font-size="10" fill="#fff" text-anchor="middle">vue de profil · carte debout, à côté de la pièce</text></svg>"""

pages = []

# 1 — Couverture
pages.append(f"""<section class="pg" style="background:{CREME};display:flex;flex-direction:column;justify-content:space-between">
<img src="../maquettes/img/logo.jpg" style="width:30mm;height:30mm;border-radius:50%">
<div><div class="kick">respire-ceramique.fr</div><h1 style="margin-top:5mm">Ton site,<br><i>mode d'emploi</i></h1>
<p class="lead" style="max-width:130mm">Tout se passe dans ton Google Drive et dans ta boîte mail. Pas de mot de passe, pas de logiciel, pas d'écran d'administration : tu déposes des photos, tu cliques sur des boutons.</p></div>
<div style="font-size:9pt;color:#55514b">Les captures viennent d'une version d'essai : les textes et l'apparence du site peuvent légèrement différer.</div></section>""")

# 2 — En un coup d'œil
pages.append(f"""<section class="pg"><div class="kick">En un coup d'œil</div><h2>Quatre gestes, c'est tout</h2>
<p class="lead">Le site se met à jour tout seul. Toi, tu n'interviens qu'à ces quatre moments.</p>
<div class="flow">
<div><div class="ic">📷</div><b>1. Photographier</b><small>2 photos avec ta carte rose pour les mesures, et tes plus belles photos.</small></div>
<div><div class="ic">📁</div><b>2. Déposer</b><small>Un dossier par pièce dans « À publier », sur ton Drive.</small></div>
<div><div class="ic">✉️</div><b>3. Valider</b><small>Tu reçois un mail : « Publier » et la pièce est en ligne.</small></div>
<div><div class="ic">🤝</div><b>4. Vendre</b><small>Quelqu'un réserve : tu réponds, puis tu cliques « Vendue ».</small></div></div>
<h3>Ce qui se fait tout seul</h3>
<ul><li>Les <b>dimensions</b> sont mesurées sur les photos grâce à ta carte de visite.</li>
<li>Un <b>prix</b> est suggéré, et une petite <b>phrase</b> est écrite dans ton style. Tu peux tout changer.</li>
<li>Une pièce réservée affiche <b>« Réservée »</b> sur le site immédiatement.</li>
<li>Une pièce vendue <b>reste visible</b>, grisée avec la mention « vendue », jusqu'à ce que tu la retires.</li>
<li>Si tu oublies une réservation, tu reçois un <b>rappel</b> chaque semaine.</li>
<li>Les visiteurs qui attendent une pièce sont <b>prévenus</b> si elle se libère.</li></ul>
<div class="tip"><b>La règle d'or :</b> rien ne part en ligne sans ton clic. Tant que tu n'as pas cliqué « Publier », personne ne voit la pièce.</div>
<h3>Ton Drive, une fois pour toutes</h3>
<div class="tree"><span class="f">Respire</span><br>├── <span class="f">À publier</span>   ← tu déposes ici<br>├── <span class="f">En ligne</span>    ← les pièces publiées y vont toutes seules<br>├── <span class="f">Vendues</span>     ← les pièces vendues y vont toutes seules (grisées sur le site)<br>└── Respire – registre  ← le carnet du site, <b>n'y touche pas</b></div>
{foot(2)}</section>""")

# 3 — Photographier
pages.append(f"""<section class="pg"><div class="kick"><span class="step">1</span>Photographier</div><h2 style="margin-top:3mm">Deux photos pour les mesures</h2>
<p class="lead">Ta carte rose sert de règle : le site connaît sa taille et en déduit celle de ta pièce. Ces deux photos ne sont jamais publiées.</p>
<div class="two"><div>{TOP}<p class="cap">Photo 1 : <b>de dessus</b>, carte à plat posée au niveau du pied</p></div>
<div>{SIDE}<p class="cap">Photo 2 : <b>de profil</b>, carte debout à la même distance que la pièce</p></div></div>
<h3>Pour des mesures justes</h3>
<ul><li>Un <b>fond uni</b> qui contraste avec la pièce (une feuille, un mur clair ou foncé).</li>
<li>Le téléphone en <b>zoom « 1× »</b>, jamais en grand-angle (0,5×).</li>
<li>Environ <b>40 à 50 cm</b> de recul. Pour le profil, le téléphone à mi-hauteur de la pièce.</li>
<li>La carte <b>entière</b> et bien visible, sans la tenir à la main.</li></ul>
<p><b>Pièce plate</b> (déco, médaillon, porte-couteau…) : <b>la photo de dessus suffit</b>, pièce et carte posées à plat côte à côte, sur un fond uni.</p>
<h2 style="margin-top:7mm">Puis tes photos à montrer</h2>
<p>Autant que tu veux, comme pour Instagram. Ce sont elles qui apparaîtront sur le site. Lumière douce, pièce bien nette, et si possible un décor qui lui ressemble.</p>
<div class="tip"><b>Pas le temps pour les photos de mesure ?</b> Dépose seulement tes belles photos : ça marche aussi. Il faudra simplement taper les dimensions toi-même au moment de valider.</div>
{foot(3)}</section>""")

# 4 — Déposer
ph = lambda title, rows, fab=False: f'<div><div class="phone"><div class="t">{title}</div>{rows}{"<div class=fab>+</div>" if fab else ""}</div></div>'
row = lambda txt, hl=False, d=True: f'<div class="row{" hl" if hl else ""}">{"<span class=dir></span>" if d else "🖼"} {txt}</div>'
pages.append(f"""<section class="pg"><div class="kick"><span class="step">2</span>Déposer</div><h2 style="margin-top:3mm">Un dossier par pièce</h2>
<p class="lead">Depuis l'appli Google Drive de ton téléphone, en quatre gestes.</p>
<div class="phones">
<div>{ph("Respire", row("À publier", True)+row("En ligne")+row("Vendues"))}<p class="cap">① Ouvre <b>Respire</b>, puis <b>À publier</b></p></div>
<div>{ph("À publier", row("vase bleu nuit")+row("bol"), True)}<p class="cap">② Touche <b>+</b> → <b>Dossier</b></p></div>
<div>{ph("Nouveau dossier", '<div style="border:.3mm solid #2442ce;border-radius:1mm;padding:2mm;margin:3mm 0;font-size:7pt">bol rayé jaune - pour le petit-déj</div><div style="text-align:right;color:#2442ce;font-weight:600">Créer</div>')}<p class="cap">③ Nomme-le : le <b>type</b> d'abord (bol, vase…), puis un titre si tu veux</p></div></div>
<div class="phones"><div>{ph("bol rayé jaune", row("IMG_1201.jpg", d=False)+row("IMG_1202.jpg", d=False)+row("IMG_1205.jpg", d=False), True)}<p class="cap">④ Entre dans le dossier, <b>+</b> → <b>Importer</b> tes photos</p></div>
<div style="flex:1"><h3 style="margin-top:0">Les petites règles</h3>
<ul><li>Le nom du dossier <b>commence par le type</b> (bol, vase, tasse…) : il sert au tri sur le site.</li>
<li>La suite devient le <b>titre</b> : « vase bleu nuit » → « Vase bleu nuit ». Juste « vase » ? Gemini propose un titre.</li>
<li>Après un <b>tiret</b>, tes indications pour le texte : « bol rayé jaune - pour le petit-déj, émail tout doux ».</li>
<li>Toutes les photos d'une même pièce vont dans <b>le même dossier</b>, mesures comprises : le site les reconnaît.</li>
<li>Prends ton temps : le site attend que le dossier ne bouge plus pendant 10 minutes avant de s'y mettre.</li>
<li>Tu as oublié une photo après avoir reçu le mail ? Ajoute-la dans le dossier : un nouveau mail arrivera.</li></ul></div></div>
<div class="tip"><b>Combien de temps ?</b> Compte <b>15 à 30 minutes</b> entre le dépôt et le mail de validation.</div>
{foot(4)}</section>""")

# 5 — Le mail de validation
pages.append(f"""<section class="pg"><div class="kick"><span class="step">3</span>Valider</div><h2 style="margin-top:3mm">Le mail « à valider »</h2>
<p class="lead">Il arrive dans ta boîte, de ta propre adresse, avec l'objet « Respire · Vase à valider ».</p>
<div style="display:grid;grid-template-columns:96mm 1fr;gap:8mm">
<div class="shot"><img src="ecrans/mail-validation.png">{badges([(1,52,22),(2,52,52),(3,97,71),(4,48,85.5)])}</div>
<ol class="legend">
<li><span class="n">1</span><span><b>Les photos qui seront publiées.</b></span></li>
<li><span class="n">2</span><span><b>Les photos de mesure</b>, reconnues grâce à ta carte. Elles restent privées.</span></li>
<li><span class="n">3</span><span><b>Les dimensions</b> mesurées sur les photos, <b>le prix suggéré</b> d'après ta grille, et <b>la petite phrase</b> qui accompagnera la pièce.</span></li>
<li><span class="n">4</span><span><b>Deux boutons :</b><br><span class="btn g">Publier</span> si tout te va ;<br><span class="btn m">Corriger</span> pour changer quelque chose.</span></li></ol></div>
<div class="tip">Un encadré orange <b>« À vérifier »</b> peut apparaître : photo de mesure introuvable, prix non calculé… Lis-le, puis passe par <b>Corriger</b>.</div>
<div class="two" style="margin-top:3mm"><div><div class="shot"><img src="ecrans/publier.png"></div></div>
<div><h3 style="margin-top:0">Pourquoi un clic de plus ?</h3><p>« Publier » ouvre cette petite page, et c'est son bouton qui met la pièce en ligne. Cela évite qu'un antivirus de messagerie, qui « visite » parfois les liens, publie à ta place.</p><p>Le site se met à jour en <b>2 à 5 minutes</b>.</p></div></div>
{foot(5)}</section>""")

# 6 — Corriger
pages.append(f"""<section class="pg"><div class="kick"><span class="step">3</span>Valider</div><h2 style="margin-top:3mm">Corriger avant de publier</h2>
<p class="lead">Le bouton « Corriger » ouvre un formulaire déjà rempli. Tu changes ce que tu veux.</p>
<div style="display:grid;grid-template-columns:92mm 1fr;gap:8mm">
<div class="shot"><img src="ecrans/corriger.png">{badges([(1,-2.5,17),(2,102.5,24.5),(3,-2.5,33),(4,-2.5,52),(5,-2.5,72),(6,-2.5,86.7)])}</div>
<ol class="legend">
<li><span class="n">1</span><span><b>Titre</b> affiché sur le site, et <b>type</b> de pièce (bol, vase…) pour le tri.</span></li>
<li><span class="n">2</span><span><b>Prix</b> en euros. C'est le seul champ obligatoire pour publier.</span></li>
<li><span class="n">3</span><span><b>Dimensions</b> en centimètres. Laisse vide ce qui ne s'applique pas.</span></li>
<li><span class="n">4</span><span><b>Le texte</b> affiché sous la pièce.</span></li>
<li><span class="n">5</span><span><b>Les photos :</b> coche celles à publier, décoche les autres. Au moins une doit être cochée.</span></li>
<li><span class="n">6</span><span><span class="btn g">Enregistrer et publier</span> met la pièce en ligne.<br><span class="btn m">Enregistrer seulement</span> garde tes changements sans publier.</span></li></ol></div>
<div class="tip"><b>Après la publication aussi :</b> retrouve le mail d'origine de la pièce et clique à nouveau « Corriger » pour changer le prix ou le texte. Le site se met à jour tout seul.</div>
{foot(6)}</section>""")

# 7 — Réservation
pages.append(f"""<section class="pg"><div class="kick"><span class="step">4</span>Vendre</div><h2 style="margin-top:3mm">Quelqu'un a craqué</h2>
<p class="lead">Un visiteur clique « Je la veux » et laisse son prénom, un moyen de le joindre et un petit mot.</p>
<div style="display:grid;grid-template-columns:44mm 1fr;gap:8mm;align-items:start">
<div><div class="shot" style="border-radius:5mm"><img src="ecrans/site-want.png" style="border-radius:5mm"></div><p class="cap">Ce que voit le visiteur</p></div>
<div><div class="shot"><img src="ecrans/mail-reservation.png">{badges([("A",18,90),("B",40,90),("C",63,90)])}</div><p class="cap">Le mail que tu reçois aussitôt</p>
<ol class="legend" style="margin-top:3mm">
<li><span class="n">A</span><span><span class="btn bl">Répondre à l'acheteur</span> ouvre un mail (ou un SMS) déjà adressé. Vous vous organisez : paiement, retrait.</span></li>
<li><span class="n">B</span><span><span class="btn g">Vendue</span> une fois la vente faite : la pièce reste sur le site, grisée avec la mention « vendue », et son dossier passe dans « Vendues ».</span></li>
<li><span class="n">C</span><span><span class="btn r">Annuler la réservation</span> si ça ne se fait pas : la pièce redevient disponible.</span></li></ol></div></div>
<div class="tip">Dès la réservation, la pièce affiche <b>« Réservée »</b> sur le site : personne d'autre ne peut la réserver. Une réservation <b>n'expire jamais</b> : c'est toi qui décides.</div>
{foot(7)}</section>""")

# 8 — Rappels et alertes
pages.append(f"""<section class="pg"><div class="kick"><span class="step">4</span>Vendre</div><h2 style="margin-top:3mm">Les rappels et les alertes</h2>
<p class="lead">Deux automatismes qui travaillent pour toi.</p>
<div style="display:grid;grid-template-columns:1fr 44mm;gap:8mm;align-items:start">
<div><h3 style="margin-top:0">Le rappel du lundi… ou de n'importe quel jour</h3>
<p>Une réservation sans réponse ? Tu reçois un rappel <b>7 jours après</b>, puis <b>chaque semaine</b>, avec les mêmes trois boutons, jusqu'à ce que tu cliques « Vendue » ou « Annuler ».</p>
<div class="shot"><img src="ecrans/mail-rappel.png"></div>
<h3>« Me prévenir si elle se libère »</h3>
<p>Sur une pièce réservée, les visiteurs peuvent laisser leur e-mail. Si tu annules la réservation, ils reçoivent automatiquement un seul message : « la pièce est de nouveau disponible ». Tu n'as rien à faire.</p></div>
<div><div class="shot" style="border-radius:5mm"><img src="ecrans/site-notify.png" style="border-radius:5mm"></div><p class="cap">Sur une pièce réservée</p></div></div>
{foot(8)}</section>""")

# 9 — Les autres situations
pages.append(f"""<section class="pg"><div class="kick">Les autres situations</div><h2 style="margin-top:3mm">Et si…</h2>
<h3>… je vends une pièce au marché, ou par Instagram ?</h3>
<p>Dans ton Drive, déplace son dossier de <b>« En ligne »</b> vers <b>« Vendues »</b>. Dans les 10 minutes, la pièce apparaît comme vendue sur le site.</p>
<div style="display:grid;grid-template-columns:1fr 38mm;gap:7mm;align-items:start">
<div><h3 style="margin-top:2mm">… je veux retirer du site une pièce vendue ?</h3>
<p>Les pièces vendues restent sur le site, grisées, pour montrer ce que tu as déjà fait. Quand tu veux en enlever une, mets son dossier <b>à la corbeille</b>, dans « Vendues ». Dans les 10 minutes, elle disparaît du site, photos comprises. Tu veux garder ses photos ? Télécharge-les avant.</p>
<h3>… je veux retirer une pièce sans la vendre ?</h3>
<p>Mets son dossier à la corbeille, dans « En ligne » : elle disparaît du site sans passer par « vendue ». Pour la remettre en vente plus tard, redépose ses photos dans un nouveau dossier de « À publier ».</p></div>
<div><div class="shot"><img src="ecrans/site-vendue.png"></div><p class="cap">Une pièce vendue sur le site</p></div></div>
<h3>… je veux changer un prix ou un texte ?</h3>
<p>Retrouve le mail « à valider » de la pièce (cherche son nom dans ta boîte) et clique « Corriger ».</p>
<h3>… quelqu'un m'écrit via le site ?</h3>
<p>L'adresse <b>contact@respire-ceramique.fr</b>, affichée sur le site, arrive directement dans ta boîte Gmail.</p>
<div class="warn"><b>À ne pas faire</b><br>
• Renommer ou supprimer les dossiers <b>Respire</b>, <b>À publier</b>, <b>En ligne</b> et <b>Vendues</b> eux-mêmes (les dossiers de pièces à l'intérieur, oui).<br>
• Modifier le fichier <b>« Respire – registre »</b> : c'est le carnet du site.<br>
• Transférer les mails de validation : leurs boutons agissent sur le site, pour qui les reçoit.</div>
{foot(9)}</section>""")

# 10 — En cas de souci
pages.append(f"""<section class="pg"><div class="kick">En cas de souci</div><h2 style="margin-top:3mm">Petites questions, vite résolues</h2>
<table class="faq" style="width:100%;border-collapse:collapse;margin-top:4mm">
<tr><td>Je n'ai pas reçu de mail après 30 minutes</td><td>Vérifie que le dossier est bien <b>dans</b> « À publier » et qu'il contient des photos. Regarde aussi dans les spams. Sinon, préviens Cyril.</td></tr>
<tr><td>Les dimensions sont fausses ou absentes</td><td>La carte n'a pas été reconnue (coupée, à l'ombre, tenue à la main…). Corrige les chiffres dans « Corriger ». La prochaine fois, une photo plus nette avec un fond uni.</td></tr>
<tr><td>Une photo de mesure est dans les photos retenues</td><td>Dans « Corriger », décoche-la : elle ne sera pas publiée.</td></tr>
<tr><td>Le prix suggéré ne me va pas</td><td>Change-le dans « Corriger ». La grille de prix pourra être ajustée.</td></tr>
<tr><td>J'ai cliqué « Vendue » par erreur</td><td>Préviens Cyril : il remettra la pièce en ligne.</td></tr>
<tr><td>Un bouton affiche « Lien invalide »</td><td>Le mail a peut-être été transféré ou abîmé. Utilise le mail d'origine.</td></tr>
<tr><td>Le site n'est pas encore à jour</td><td>Attends quelques minutes et recharge la page : la mise à jour prend 2 à 5 minutes.</td></tr>
<tr><td>Que deviennent les coordonnées des acheteurs ?</td><td>Elles restent dans ton compte Google et sont effacées automatiquement 12 mois après la fin de la réservation.</td></tr></table>
<div class="tip" style="margin-top:8mm"><b>Le plus important :</b> tant que tu ne cliques pas, rien ne bouge. En cas de doute, ne clique pas et demande à Cyril.</div>
{foot(10)}</section>""")

html = f'<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><style>{CSS}</style></head><body>{"".join(pages)}</body></html>'
src = G / "_guide.html"
src.write_text(html)
out = G / "Respire-guide-utilisateur.pdf"
subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--no-pdf-header-footer",
                "--user-data-dir=/private/tmp/claude-504/s/796373451203/scratchpad/chrome",
                f"--print-to-pdf={out}", src.as_uri()], check=True, capture_output=True)
print(out, out.stat().st_size // 1024, "Ko")
