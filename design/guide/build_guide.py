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


def foot(n=None):
    n = len(pages) + 1  # numéro de la page en cours de construction
    return f'<div class="foot"><span>Respire · mode d\'emploi du site · version du {VERSION}</span><span>{n}</span></div>'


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
VERSION = "7 décembre 2026"

# 1 — Couverture
pages.append(f"""<section class="pg" style="background:{CREME};display:flex;flex-direction:column;justify-content:space-between">
<img src="../maquettes/img/logo.jpg" style="width:30mm;height:30mm;border-radius:50%">
<div><div class="kick">respire-ceramique.fr</div><h1 style="margin-top:5mm">Ton site,<br><i>mode d'emploi</i></h1>
<p class="lead" style="max-width:130mm">Tout se passe dans ton Google Drive, ta boîte mail Respire et ton back-office, une page rien qu'à toi. Pas de mot de passe, pas de logiciel : tu déposes des photos, tu cliques sur des boutons.</p></div>
<div style="font-size:9pt;color:#55514b">Ce guide est tenu à jour : sa dernière version est toujours dans ton back-office, lien « Mode d'emploi ». Version du {VERSION}.<br>Les captures viennent d'une version d'essai : les textes et l'apparence peuvent légèrement différer.</div></section>""")

# 2 — En un coup d'œil
pages.append(f"""<section class="pg"><div class="kick">En un coup d'œil</div><h2>Quatre gestes, c'est tout</h2>
<p class="lead">Le site se met à jour tout seul. Toi, tu n'interviens qu'à ces quatre moments.</p>
<div class="flow">
<div><div class="ic">📷</div><b>1. Photographier</b><small>2 photos avec ta carte rose pour les mesures, tes plus belles photos, et une vidéo si tu veux.</small></div>
<div><div class="ic">📁</div><b>2. Déposer</b><small>Un dossier par pièce dans « À publier », sur ton Drive. Ou directement depuis ton back-office.</small></div>
<div><div class="ic">✉️</div><b>3. Valider</b><small>Tu reçois un mail : « Publier » et la pièce est en ligne.</small></div>
<div><div class="ic">🤝</div><b>4. Vendre</b><small>Quelqu'un réserve : tu réponds, puis tu cliques « C'est vendu ».</small></div></div>
<h3>Ce qui se fait tout seul</h3>
<ul><li>Les <b>dimensions</b> sont mesurées sur les photos grâce à ta carte de visite.</li>
<li>Un <b>prix</b> est suggéré, et une petite <b>phrase</b> est écrite dans ton style. Tu peux tout changer.</li>
<li>Une pièce réservée affiche <b>« Réservée »</b> sur le site immédiatement.</li>
<li>Une pièce vendue <b>reste visible</b>, sous un voile bleu avec la pastille « vendue », jusqu'à ce que tu la retires.</li>
<li>Une pièce en <b>plusieurs exemplaires</b> affiche « Plus que 2 », puis « Réservée » quand tout est pris. Le visiteur choisit combien il en veut dans « Je la veux ».</li>
<li>Si tu oublies une réservation, tu reçois un <b>rappel</b> chaque semaine.</li>
<li>Les visiteurs qui attendent une pièce sont <b>prévenus</b> si elle se libère.</li></ul>
<div class="tip"><b>La règle d'or :</b> rien ne part en ligne sans ton clic. Tant que tu n'as pas cliqué « Publier », personne ne voit la pièce.</div>
<h3>Ton Drive, une fois pour toutes</h3>
<div class="tree"><span class="f">Respire</span><br>├── <span class="f">À publier</span>   ← tu déposes ici<br>├── <span class="f">En ligne</span>    ← les pièces publiées y vont toutes seules<br>├── <span class="f">Vendues</span>     ← les pièces vendues y vont toutes seules<br>└── Respire – registre  ← le carnet du site, <b>n'y touche pas</b></div>
{foot()}</section>""")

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
<p><b>Une seule photo suffit souvent</b> : pour une pièce ronde (vase, tasse, bol…), la photo <b>de profil</b> donne la hauteur et le diamètre ; pour une pièce plate (déco, médaillon, porte-couteau…), la photo <b>de dessus</b>, pièce et carte posées à plat côte à côte. Le site repère la pièce même sur un fond clair.</p>
<h2 style="margin-top:7mm">Puis tes photos à montrer</h2>
<p>Autant que tu veux, comme pour Instagram. Ce sont elles qui apparaîtront sur le site. Lumière douce, pièce bien nette, et si possible un décor qui lui ressemble.</p>
<p><b>Une vidéo ?</b> Quelques secondes suffisent : la pièce qu'on tourne, la lumière sur l'émail. Elle passe sur le site juste après la photo principale, en boucle et sans le son (les 30 premières secondes au plus).</p>
<div class="tip"><b>Pas le temps pour les photos de mesure ?</b> Dépose seulement tes belles photos : ça marche aussi. Il faudra simplement taper les dimensions toi-même au moment de valider.</div>
{foot()}</section>""")

# 4 — Déposer
ph = lambda title, rows, fab=False: f'<div><div class="phone"><div class="t">{title}</div>{rows}{"<div class=fab>+</div>" if fab else ""}</div></div>'
row = lambda txt, hl=False, d=True: f'<div class="row{" hl" if hl else ""}">{"<span class=dir></span>" if d else "🖼"} {txt}</div>'
pages.append(f"""<section class="pg"><div class="kick"><span class="step">2</span>Déposer</div><h2 style="margin-top:3mm">Un dossier par pièce</h2>
<p class="lead">Depuis l'appli Google Drive de ton téléphone, en quatre gestes.</p>
<div class="phones">
<div>{ph("Respire", row("À publier", True)+row("En ligne")+row("Vendues"))}<p class="cap">① Ouvre <b>Respire</b>, puis <b>À publier</b></p></div>
<div>{ph("À publier", row("vase bleu nuit")+row("bol"), True)}<p class="cap">② Touche <b>+</b> → <b>Dossier</b></p></div>
<div>{ph("Nouveau dossier", '<div style="border:.3mm solid #2442ce;border-radius:1mm;padding:2mm;margin:3mm 0;font-size:7pt">bol rayé jaune - pour le petit-déj</div><div style="text-align:right;color:#2442ce;font-weight:600">Créer</div>')}<p class="cap">③ Nomme-le : son titre, avec le <b>type</b> dedans (bol, vase…)</p></div></div>
<div class="phones"><div>{ph("bol rayé jaune", row("IMG_1201.jpg", d=False)+row("IMG_1202.jpg", d=False)+row("IMG_1205.jpg", d=False), True)}<p class="cap">④ Entre dans le dossier, <b>+</b> → <b>Importer</b> tes photos</p></div>
<div style="flex:1"><h3 style="margin-top:0">Les petites règles</h3>
<ul><li>Le nom du dossier devient le <b>titre</b> : « mini vase bleu nuit » → « Mini vase bleu nuit ». Juste « vase » ? Gemini propose un titre.</li>
<li>Il doit contenir le <b>type</b> (vase, bol, tasse, assiette, porte-savon…), où tu veux : il sert au tri et au prix suggéré.</li>
<li>Après un <b>tiret</b>, tes indications pour le texte : « bol rayé jaune - pour le petit-déj, émail tout doux ».</li>
<li>Plusieurs <b>exemplaires</b> identiques ? Ajoute « x3 » au titre : « tasse bleue x3 ».</li>
<li>Une <b>vidéo</b> se dépose dans le même dossier que les photos.</li>
<li>Toutes les photos d'une même pièce vont dans <b>le même dossier</b>, mesures comprises : le site les reconnaît.</li>
<li>Prends ton temps : le site attend que le dossier ne bouge plus pendant 10 minutes avant de s'y mettre. Fini plus tôt ? « Analyser maintenant » dans ton back-office.</li>
<li>Tu as oublié une photo après avoir reçu le mail ? Ajoute-la dans le dossier : un nouveau mail arrivera.</li></ul></div></div>
<div class="tip"><b>Combien de temps ?</b> Compte <b>15 à 25 minutes</b> entre le dépôt et le mail de validation, ou <b>2 à 5 minutes</b> avec « Analyser maintenant ». L'onglet « En préparation » de ton back-office donne l'heure prévue pour chaque pièce.</div>
{foot()}</section>""")

# 5 — Le mail de validation
pages.append(f"""<section class="pg"><div class="kick"><span class="step">3</span>Valider</div><h2 style="margin-top:3mm">Le mail « à valider »</h2>
<p class="lead">Il arrive dans ta boîte Respire (yara@respire-ceramique.fr, dans Outlook), avec l'objet « Respire · Vase est prêt à publier (35 €) ».</p>
<div style="display:grid;grid-template-columns:96mm 1fr;gap:8mm">
<div class="shot"><img src="ecrans/mail-validation.png">{badges([(1,56,28),(2,26,50),(3,92,63),(4,64,78),(5,74.5,89.4)])}</div>
<ol class="legend">
<li><span class="n">1</span><span><b>Les photos qui seront publiées.</b></span></li>
<li><span class="n">2</span><span><b>Les photos de mesure</b>, reconnues grâce à ta carte, en gris : elles restent privées.</span></li>
<li><span class="n">3</span><span><b>Ce que le site a préparé</b>, point par point : titre, type et nombre d'exemplaires, dimensions mesurées, <b>prix</b> d'après ta grille (avec la raison), <b>la petite phrase</b>.</span></li>
<li><span class="n">4</span><span><span class="btn bl">Publier à 35 €</span> si tout te va. Le prix ne te va pas ? Les boutons du dessous publient directement à un <b>autre prix de ta grille</b>.</span></li>
<li><span class="n">5</span><span><b>Modifier le titre, le texte ou les photos</b> pour tout le reste.</span></li></ol></div>
<div class="tip">Un encadré orange <b>« À vérifier »</b> peut apparaître : photo de mesure introuvable, prix non calculé… Lis-le, puis passe par <b>Modifier</b>.</div>
<div class="two" style="margin-top:3mm"><div><div class="shot"><img src="ecrans/publier.png"></div></div>
<div><h3 style="margin-top:0">Pourquoi un clic de plus ?</h3><p>« Publier » (ou un autre prix) ouvre cette petite page de ton site, et c'est son bouton qui met la pièce en ligne. Cela évite qu'un antivirus de messagerie, qui « visite » parfois les liens, publie à ta place.</p><p>Le site se met à jour en <b>1 à 3 minutes</b>.</p></div></div>
{foot()}</section>""")

# 6 — Corriger
pages.append(f"""<section class="pg"><div class="kick"><span class="step">3</span>Valider</div><h2 style="margin-top:3mm">Corriger avant de publier</h2>
<p class="lead">Le lien « Modifier le titre, le texte ou les photos » du mail (ou « Corriger » dans le back-office) ouvre un formulaire déjà rempli. Tu changes ce que tu veux.</p>
<div style="display:grid;grid-template-columns:92mm 1fr;gap:8mm">
<div class="shot"><img src="ecrans/corriger.png">{badges([(1,-2.5,21.5),(2,102.5,29.6),(3,-2.5,49),(4,-2.5,68),(5,-2.5,84),(6,-2.5,93)])}</div>
<ol class="legend">
<li><span class="n">1</span><span><b>Titre</b> affiché sur le site, et <b>type</b> de pièce (bol, vase…) pour le tri.</span></li>
<li><span class="n">2</span><span><b>Prix</b> en euros. C'est le seul champ obligatoire pour publier. Dans le back-office, des boutons reprennent ta grille (par exemple « Mini 17 € · Petit 19 € · Moyen 35 € ») : un clic suffit, même quand la mesure a échoué.</span></li>
<li><span class="n">3</span><span><b>Dimensions</b> en centimètres. Laisse vide ce qui ne s'applique pas.</span></li>
<li><span class="n">4</span><span><b>Le texte</b> affiché sous la pièce.</span></li>
<li><span class="n">5</span><span><b>Les photos :</b> coche celles à publier, décoche les autres. Au moins une doit être cochée.</span></li>
<li><span class="n">6</span><span><span class="btn bl">Enregistrer et publier</span> met la pièce en ligne.<br><b>Enregistrer seulement</b> garde tes changements sans publier.</span></li></ol></div>
<div class="tip"><b>Après la publication aussi :</b> dans ton back-office, menu « Mes pièces », clique « Corriger » sur la pièce pour changer le prix, le texte, les photos ou les vidéos. Le site se met à jour tout seul.</div>
{foot()}</section>""")

# 7 — Réservation
pages.append(f"""<section class="pg"><div class="kick"><span class="step">4</span>Vendre</div><h2 style="margin-top:3mm">Quelqu'un a craqué</h2>
<p class="lead">Un visiteur clique « Je la veux » et laisse son prénom, un moyen de le joindre et un petit mot.</p>
<div style="display:grid;grid-template-columns:44mm 1fr;gap:8mm;align-items:start">
<div><div class="shot" style="border-radius:5mm"><img src="ecrans/site-want.png" style="border-radius:5mm"></div><p class="cap">Ce que voit le visiteur</p></div>
<div><div class="shot" style="max-width:96mm;margin:0 auto"><img src="ecrans/mail-reservation.png">{badges([("A",64,68.6),("B",24.5,81),("C",75.5,81)])}</div><p class="cap">Le mail que tu reçois aussitôt : « Léa a eu un coup de cœur pour… »</p>
<ol class="legend" style="margin-top:3mm">
<li><span class="n">A</span><span><span class="btn bl">Répondre à Léa</span> ouvre un mail (ou un SMS) déjà adressé. Vous vous organisez : paiement, retrait.</span></li>
<li><span class="n">B</span><span><span class="btn bl">C'est vendu</span> une fois la vente faite : la pièce reste sur le site avec la pastille « vendue », et son dossier passe dans « Vendues ».</span></li>
<li><span class="n">C</span><span><span class="btn r">Annuler la réservation</span> si ça ne se fait pas : la pièce redevient disponible. Une case te propose de <b>prévenir l'acheteur par mail</b>.</span></li></ol></div></div>
<div class="tip">Dès la réservation, la pièce affiche <b>« Réservée »</b> sur le site : personne d'autre ne peut la réserver. Une réservation <b>n'expire jamais</b> : c'est toi qui décides. Pour une pièce en plusieurs exemplaires, la personne choisit combien elle en veut : la réservation bloque ce nombre, il est indiqué dans le mail et le back-office (« 2 exemplaires »), et « C'est vendu » les compte tous comme vendus.</div>
{foot()}</section>""")

# 8 — Rappels et alertes
pages.append(f"""<section class="pg"><div class="kick"><span class="step">4</span>Vendre</div><h2 style="margin-top:3mm">Les rappels et les alertes</h2>
<p class="lead">Deux automatismes qui travaillent pour toi.</p>
<div style="display:grid;grid-template-columns:1fr 44mm;gap:8mm;align-items:start">
<div><h3 style="margin-top:0">Le rappel du lundi… ou de n'importe quel jour</h3>
<p>Une réservation sans réponse ? Tu reçois un rappel <b>7 jours après</b>, puis <b>chaque semaine</b>, avec les mêmes trois boutons, jusqu'à ce que tu cliques « C'est vendu » ou « Annuler ». Chaque mail te dit <b>la date du prochain rappel</b>.</p>
<div class="shot"><img src="ecrans/mail-rappel.png"></div>
<h3>« Me prévenir si elle se libère »</h3>
<p>Sur une pièce réservée, les visiteurs peuvent laisser leur e-mail. Si tu annules la réservation, ils reçoivent automatiquement un seul message : « la pièce est de nouveau disponible ». Tu n'as rien à faire.</p></div>
<div><div class="shot" style="border-radius:5mm"><img src="ecrans/site-notify.png" style="border-radius:5mm"></div><p class="cap">Sur une pièce réservée</p></div></div>
{foot()}</section>""")

# Back-office
pages.append(f"""<section class="pg"><div class="kick">Ton back-office</div><h2 style="margin-top:3mm">Ta journée en un coup d'œil</h2>
<p class="lead">En ouvrant, tu arrives sur « Aujourd'hui » : ce qui t'attend, le plus urgent d'abord.</p>
<div class="shot" style="width:81%;margin:0 auto"><img src="ecrans/backoffice.png">{badges([(1,2,25.8),(2,26,24),(3,26,37.7),(4,95,52.5),(5,33,89),(6,2,67)])}</div>
<ol class="legend" style="margin-top:3mm">
<li><span class="n">1</span><span><b>Le menu</b> : Aujourd'hui, Réservations, <b>Mails</b>, <b>Mes pièces</b> (trois onglets : à valider, en ligne, en préparation), puis ta <b>Todo</b> et tes <b>Post-it</b>. Les pastilles comptent ce qui t'attend.</span></li>
<li><span class="n">2</span><span><b>Ajouter une pièce</b> depuis Google Photos ou l'ordinateur, sans passer par Drive (page suivante).</span></li>
<li><span class="n">3</span><span><b>À faire</b> : les réservations qui attendent depuis 7 jours, les nouvelles, les comptes à valider, la prochaine fournée à annoncer, les pièces en ligne <b>à corriger</b> (il manque une photo, un prix, un texte…) (<span class="btn bl">Corriger</span>), une faute repérée par la relecture de chaque matin (<span class="btn bl">Appliquer</span> ou « Ignorer ») ou une incohérence entre photo, texte, exemplaires et prix (« C'est voulu » la fait taire), puis les pièces à valider. Quand il n'y a rien, la carte disparaît et « Ma todo » passe en haut. <span class="btn bl">Répondre</span> écrit à l'acheteur, <span class="btn bl">Publier</span> met en ligne.</span></li>
<li><span class="n">4</span><span><b>Le bouton ⋯</b> : copier l'adresse, « C'est vendu », « Annuler » (avec une case pour <b>prévenir l'acheteur par mail</b>).</span></li>
<li><span class="n">5</span><span><b>Mesure impossible ?</b> Un clic sur la taille publie au prix de ta grille, après confirmation.</span></li>
<li><span class="n">6</span><span><b>Mode d'emploi</b> (ce guide, toujours à jour). En haut du menu, la <b>recherche</b> trouve une pièce, un prénom, une tâche, un post-it… et les pages de ce mode d'emploi. Les petites flèches <b>«</b> replient le menu en une colonne d'icônes.</span></li></ol>
<p>Sous « À faire » : <b>Ma todo</b>. À droite : la carte <b>Mails</b> (les derniers reçus et combien ne sont pas lus), <b>la boutique</b> en trois chiffres, puis les pièces <b>en préparation</b> avec l'heure prévue. <b>« Liens »</b>, dans le menu, se déplie : le site, Outlook, ton Drive, Instagram. Tout en bas, un clic sur <b>« À jour »</b> remet l'écran à jour (téléphone : menu Plus). Il le fait aussi seul quand tu reviens sur l'onglet.</p>
<div class="tip"><b>Comment l'ouvrir ?</b> Par le lien <b>« Ouvrir le back-office Respire »</b>, en bas de chaque mail du site : il ouvre une page de ton site, à l'adresse <b>respire-ceramique.fr/gestion</b>. Mets-le en favori : il vaut 6 mois, et chaque mail en contient un neuf. Ce lien est <b>personnel</b> : ne le transfère pas.</div>
{foot()}</section>""")

pages.append(f"""<section class="pg"><div class="kick">Ton back-office</div><h2 style="margin-top:3mm">Ajouter une pièce en direct</h2>
<p class="lead">Sans dossier Drive : tes photos et vidéos de Google Photos, en quelques clics.</p>
<div style="display:grid;grid-template-columns:72mm 1fr;gap:8mm;align-items:start">
<div class="shot"><img src="ecrans/backoffice-ajout.png">{badges([(1,-3,9),(2,-3,26),(3,103,66),(4,-3,81),(5,-3,92)])}</div>
<ol class="legend">
<li><span class="n">1</span><span><b>Titre</b> affiché sur le site.</span></li>
<li><span class="n">2</span><span><b>Type, prix, exemplaires, dimensions, texte</b> : à remplir toi-même… ou laisse vide et clique « Envoyer pour analyse » (point 5).</span></li>
<li><span class="n">3</span><span><b>Choisir dans Google Photos</b> : un onglet Google Photos s'ouvre. Coche tes photos (et jusqu'à 3 vidéos), clique <b>« OK »</b> : l'onglet se ferme et elles arrivent ici en quelques secondes. <b>« Depuis l'ordinateur »</b> (sur le téléphone : <b>« Importer »</b>) prend des photos déjà enregistrées. Sur le téléphone, <b>« Prendre une photo »</b> ouvre l'appareil photo : recommence pour en ajouter d'autres.</span></li>
<li><span class="n">4</span><span><b>Les miniatures</b> : la première photo est la photo principale. Un clic sur une miniature la retire. Les vidéos portent l'étiquette « vidéo ».</span></li>
<li><span class="n">5</span><span><span class="btn bl">Ajouter et publier</span> met la pièce en ligne (il faut un prix).<br><b>Ajouter sans publier</b> la range dans « À valider ».<br><b>✨ Envoyer pour analyse</b> : mets juste les photos, l'analyse écrit titre, texte, dimensions et prix (comme un dépôt Drive) ; la pièce arrive dans « À valider » en 2 à 5 minutes.</span></li></ol></div>
<div class="tip"><b>La première fois</b>, Google demande l'autorisation de laisser Respire voir les photos que tu choisis : accepte. Respire ne voit <b>que les photos que tu coches</b>, jamais le reste de ta bibliothèque.</div>
<h3>Les vidéos</h3>
<p>Elles passent sur le site juste après la photo principale, en boucle et sans le son. Le site les allège tout seul (qualité web, 30 secondes au plus). Une vidéo très lourde (plus de 250 Mo) est refusée : raccourcis-la d'abord dans Google Photos.</p>
{foot()}</section>""")

# Todo et Post-it
pages.append(f"""<section class="pg"><div class="kick">Ton back-office</div><h2 style="margin-top:3mm">Ta todo et tes post-it</h2>
<p class="lead">Tes pense-bêtes, rangés avec le reste de l'atelier, sur ton téléphone comme sur ton Mac.</p>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:6mm;align-items:start"><div class="shot"><img src="ecrans/backoffice-todo.png"></div><div class="shot"><img src="ecrans/backoffice-postit.png"></div></div>
<h3>La todo</h3>
<p>Tape une tâche et appuie sur Entrée. Quelques mots sont compris : <b>« demain »</b>, <b>« vendredi »</b> ou <b>« 15/12 »</b> donnent l'échéance, <b>« !h »</b>, <b>« !m »</b> ou <b>« !b »</b> la priorité (haute, moyenne, basse). Exemple : « Émailler les bols vendredi !h ».</p>
<p>Coche la case quand c'est fait. Clique la tâche pour l'ouvrir : statut, priorité, échéance (avec des raccourcis « Demain », « Vendredi », « +1 sem. »), notes, ou « Supprimer ». La vue <b>Kanban</b> range les tâches en trois colonnes (À faire, En cours, Terminé) : fais-les glisser de l'une à l'autre. Sur « Aujourd'hui », la carte <b>Ma todo</b> montre toutes tes tâches ouvertes : en retard, pour aujourd'hui, pour la semaine, plus tard et sans échéance.</p>
<h3>Les post-it</h3>
<p>Un titre, un texte, une couleur : pour les idées et les notes (ce qui est à faire va dans la Todo). 📌 épingle un post-it en haut. Sous chaque post-it : changer la couleur, ✎ modifier, <b>→✓ en faire une tâche</b>, 🗑 supprimer. Supprimé par erreur ? « Annuler » apparaît quelques secondes en bas de l'écran.</p>
{foot()}</section>""")

# Partager et Instagram, prochaine fournée
pages.append(f"""<section class="pg"><div class="kick">Ton back-office</div><h2 style="margin-top:3mm">Partager une pièce, et Instagram</h2>
<p class="lead">Chaque pièce a son propre lien, qui ouvre le site directement sur elle. Partagé par message, il montre sa photo.</p>
<div style="display:grid;grid-template-columns:1.1fr 1fr;gap:6mm;align-items:start"><div class="shot"><img src="ecrans/backoffice-insta.png"></div><div>
<h3 style="margin-top:0">Depuis ton back-office</h3>
<p>Dans <b>Mes pièces › En ligne</b>, menu ⋯ d'une pièce : <b>« Copier le lien »</b> met l'adresse de la pièce dans le presse-papier en un clic. <b>« Partager · Instagram »</b> ouvre :</p>
<ul><li><b>Le lien de la pièce</b> : « Copier le lien », puis colle-le dans le sticker « Lien » d'une story, ou dans un message.</li>
<li><b>L'image à poster</b> : au format portrait d'Instagram, la photo principale entière en largeur, avec en dessous le nom, le prix et le logo. Sur ton téléphone, « Partager l'image » l'envoie directement dans Instagram ; sinon « Enregistrer l'image ».</li>
<li><b>La légende</b> : elle reprend ton texte, avec le prix et quelques hashtags. Retouche-la, puis « Copier la légende ».</li></ul>
<h3>Sur le site</h3>
<p>Dans la fiche d'une pièce, le bouton <b>« Partager »</b> permet aussi aux visiteurs d'envoyer la pièce à une amie.</p></div></div>
{foot()}</section>""")

pages.append(f"""<section class="pg"><div class="kick">Ton back-office</div><h2 style="margin-top:3mm">La prochaine fournée</h2>
<p class="lead">Les visiteurs laissent leur e-mail pour être prévenus. Quand tu mets de nouvelles pièces en ligne, tu leur écris en un clic.</p>
<div style="display:grid;grid-template-columns:1.1fr 1fr;gap:6mm;align-items:start"><div class="shot"><img src="ecrans/backoffice-fournee.png"></div><div>
<h3 style="margin-top:0">Qui s'inscrit</h3>
<p>Sur le site, une case rose parmi les pièces (la 7e), <b>« Être prévenu de la prochaine fournée »</b>. Après une réservation, le client peut aussi s'inscrire d'un clic. Chaque inscrit reçoit un petit mail de bienvenue.</p>
<h3>Annoncer la fournée</h3>
<p>Dès que de nouvelles pièces sont en ligne, « À faire » te propose de prévenir les inscrits. Le reste du temps, le bandeau rose en haut de <b>Mes pièces › En ligne</b> dit combien de personnes attendent ; <b>« Voir les inscrits »</b> donne la liste des e-mails (avec « Retirer » si quelqu'un te le demande). <b>« Annoncer la fournée »</b> : les pièces mises en ligne depuis la dernière annonce sont déjà cochées (chacune avec sa date de mise en ligne, et le compte des cochées en haut, avec « Tout cocher »), l'objet et ton message sont pré-remplis. <b>« M'envoyer un aperçu »</b> pour voir le mail, puis <b>« Envoyer »</b> (deux clics, pour éviter les erreurs).</p>
<div class="tip">Chacun reçoit son propre mail, avec les photos des pièces et un lien pour se désinscrire. Personne ne voit les autres adresses.</div></div></div>
{foot()}</section>""")

# Comptes
pages.append(f"""<section class="pg"><div class="kick">Ton back-office</div><h2 style="margin-top:3mm">Tes comptes</h2>
<p class="lead">Menu <b>Comptes</b> : ce que tu encaisses et ce que tu dépenses, année par année.</p>
<div class="shot"><img src="ecrans/backoffice-comptes.png"></div>
<h3>Les ventes du site arrivent toutes seules</h3>
<p>Chaque « C'est vendu » ou « Vendu hors site » crée une recette <b>à valider</b>, au prix affiché. Si tu as fait une remise, corrige le montant, puis <b>« C'est bon »</b>. Elles apparaissent aussi dans « À faire ».</p>
{foot()}</section>""")
pages.append(f"""<section class="pg"><div class="kick">Ton back-office</div><h2 style="margin-top:3mm">Tes comptes, suite</h2>
<h3>Un ticket de caisse en photo</h3>
<p>Sur ton téléphone, l'icône <b>« Ticket »</b> ouvre directement l'appareil photo : vise le ticket, valide, c'est tout (<b>« Importer »</b> pour une photo déjà prise). Une pastille « Ticket en cours de lecture » reste affichée le temps de la lecture : tu peux photographier le suivant sans attendre. Sur l'ordinateur, <b>« Ticket de caisse »</b> envoie une photo du ticket. Une minute plus tard, les dépenses arrivent <b>à valider</b>, rangées par catégorie (terre, émail, matériel…), avec un lien vers la photo. Elles sont regroupées par ticket, avec la catégorie en couleur. Vérifie les montants et la catégorie (clique une ligne pour la changer, la photo du ticket s'affiche en bas), puis « C'est bon », ou « Tout est bon » pour valider le ticket entier. Le ticket reste en entier à l'écran tant que toutes ses lignes ne sont pas validées : celles déjà faites sont grisées, avec ✓. Si le ticket est illisible, tu le vois aussi : « Saisir à la main ». Les photos restent dans ton Drive, dossier «&nbsp;Tickets de caisse&nbsp;».</p>
<p class="tip">Ticket scanné deux fois (même numéro, ou même magasin, même jour, même total) : un bandeau rouge te prévient. <b>« Supprimer le ticket »</b> efface ses dépenses et sa photo d'un coup.</p>
<h3>Ce que tu notes toi-même</h3>
<p><b>« Recette »</b> : une vente faite ailleurs ou le total d'un marché. Coche une ou plusieurs pièces (même acheteur, une seule ligne), ajoute celles qui ne sont pas sur le site avec <b>« + Une pièce qui n'est pas sur le site »</b> : libellé et total se remplissent. Une remise ? Change le prix de la pièce dans la liste : le total suit, et la remise s'affiche dessous. Facultatifs aussi : <b>Acheteur</b>, <b>Paiement</b> (espèces, carte, virement, chèque, offert), <b>Canal</b> (marché, vente privée, commande…) et <b>Événement</b> (le nom du marché, proposé dès qu'il a servi une fois) : ils s'affichent sous la ligne et la recherche les trouve. <b>« Dépense »</b> : terre, émail, matériel, cuisson, emballage, communication (cartes de visite…), stand… Dans <b>« Les lignes »</b>, les lignes sont rangées <b>par mois</b> (le plus récent ouvert, les autres repliés : un clic sur un mois l'ouvre, avec ses totaux ; un clic sur un mois de « Mois par mois » y mène). Clique un titre de colonne pour trier, filtre par type, catégorie ou statut, ou cherche un mot : tout se déplie et le total suit. Les boutons d'année, à côté de « Comptes », chargent l'année voulue. Clique une ligne pour la modifier ou la supprimer (un doute sur une ligne validée ? <b>« Remettre à valider »</b>) ; <b>« Répartir »</b> la découpe en plusieurs catégories (un ticket terre + émail, par exemple). <b>« Exporter »</b> télécharge l'année pour Excel ou Numbers.</p>
{foot()}</section>""")

# Statistiques
pages.append(f"""<section class="pg"><div class="kick">Ton back-office</div><h2 style="margin-top:3mm">Tes statistiques</h2>
<p class="lead">Menu <b>Statistiques</b> : ce qui se passe sur le site et ce qui se vend, sur 7 jours, 30 jours, 3 mois ou 12 mois.</p>
<div class="shot" style="height:150mm;overflow:hidden"><img src="ecrans/backoffice-stats.png"></div>
<p>En haut, les chiffres clés avec leur évolution par rapport à la période d'avant. Puis les <b>visites</b> jour par jour, selon d'où elles viennent (Instagram, Google, en direct, autres sites), le chemin <b>du regard à la vente</b> (visites, pièces ouvertes, « Je la veux », réservations, ventes), ton <b>chiffre d'affaires</b> mois par mois, les <b>pièces les plus regardées</b>, <b>ce qui se vend</b> par type et ce que deviennent les réservations. Passe la souris sur une barre pour voir le détail.</p>
<p class="tip">Les visites sont comptées sans cookie ni donnée personnelle, depuis le 8 décembre 2026. Tes propres visites ne comptent pas : un téléphone ou un ordinateur où tu as ouvert le back-office est reconnu comme celui de l'atelier. Les ventes viennent de « C'est vendu » et « Vendu hors site ».</p>
{foot()}</section>""")

# Mails
pages.append(f"""<section class="pg"><div class="kick">Ton back-office</div><h2 style="margin-top:3mm">Tes mails</h2>
<p class="lead">La boîte yara@respire-ceramique.fr, la même que dans Outlook (les mails envoyés à contact@ y arrivent aussi).</p>
<div style="display:grid;grid-template-columns:1.25fr 1fr;gap:6mm;align-items:start"><div class="shot"><img src="ecrans/backoffice-mails-liste.png"></div><div class="shot"><img src="ecrans/backoffice-mails-lire.png"></div></div>
<h3>La première fois</h3>
<p>Ouvre <b>Mails</b> dans le menu et tape le <b>code à 4 chiffres</b> que Cyril t'a donné. Il n'est demandé qu'une fois par appareil (une fois sur le Mac, une fois sur le téléphone). Après 8 codes faux, la boîte se bloque un quart d'heure.</p>
<h3>Lire et répondre</h3>
<p>Les mails <b>non lus</b> sont surlignés en rose. La pastille <b>Mails</b> du menu les compte. Ouvrir un mail le marque comme lu, <b>dans Outlook aussi</b> : c'est la même boîte. <b>« Marquer non lu »</b> le remet en gras pour y revenir plus tard. Un mail qui parle d'une de tes réservations porte une étiquette, et le bouton <b>« Réservation de Léa »</b> l'ouvre directement.</p>
<p><span class="btn bl">Répondre</span> ouvre un cadre de réponse : le message d'origine est cité dessous, et ta réponse part de yara@respire-ceramique.fr, <b>avec ta signature</b> (logo, site, Instagram), que tu vois en aperçu sous ton message pendant que tu écris. Elle est rangée dans <b>Envoyés</b>, ici comme dans Outlook. <b>Écrire</b> sert à un nouveau mail. La petite trombone 📎 signale une pièce jointe : clique dessus pour la télécharger.</p>
<p><b>Archiver</b> range le mail dans le dossier <b>Archive</b>, <b>Supprimer</b> le met à la <b>corbeille</b> : rien n'est effacé pour de bon, tu le retrouves dans Outlook si besoin.</p>
<div class="tip"><b>Pour le reste</b> (autres dossiers, transférer, signature…), garde Outlook : <b>« Ouvrir Outlook »</b> est là pour ça. <b>Actualiser</b> va chercher les mails arrivés depuis que tu as ouvert l'écran.</div>
{foot()}</section>""")

# Sur le téléphone
pages.append(f"""<section class="pg"><div class="kick">Ton back-office</div><h2 style="margin-top:3mm">Sur ton téléphone</h2>
<p class="lead">Le back-office s'installe comme une appli, avec son icône sur l'écran d'accueil.</p>
<div class="phones" style="display:flex;gap:8mm;justify-content:center;margin:4mm 0">
<div style="width:42mm"><div class="shot" style="border-radius:5mm"><img src="ecrans/backoffice-mobile.png" style="border-radius:5mm"></div><p class="cap">Aujourd'hui</p></div>
<div style="width:42mm"><div class="shot" style="border-radius:5mm"><img src="ecrans/backoffice-mobile-pieces.png" style="border-radius:5mm"></div><p class="cap">Mes pièces</p></div></div>
<h3>Installer l'icône (Android)</h3>
<ol class="legend">
<li><span class="n">1</span><span>Ouvre le lien <b>« Ouvrir le back-office »</b> d'un mail Respire, dans <b>Chrome</b>.</span></li>
<li><span class="n">2</span><span>Menu <b>⋮</b> en haut à droite, puis <b>« Installer l'appli »</b> (ou « Ajouter à l'écran d'accueil »).</span></li>
<li><span class="n">3</span><span>L'icône <b>Atelier</b> apparaît sur ton écran d'accueil. Elle s'ouvre en plein écran, avec les onglets en bas : Aujourd'hui, Réservations, Mes pièces, Todo, et « Plus » pour les mails, les post-it et ce mode d'emploi. La pastille de « Plus » compte tes mails non lus.</span></li></ol>
<h3>Sur iPhone</h3>
<p>Ouvre le lien du mail dans <b>Safari</b>, bouton <b>Partager</b>, puis <b>« Sur l'écran d'accueil »</b>. L'icône ne voit pas Safari : la première fois, dans Safari, va dans <b>Plus › Connecter l'appli</b>, puis tape le code à 6 chiffres dans l'icône. Pas besoin de rafraîchir : quand le back-office évolue, il se recharge tout seul en revenant dans l'appli (ou propose « Recharger » si tu es en train d'écrire).</p>
<div class="tip">L'icône <b>ne périme pas</b> : ton téléphone garde ta clé d'accès et la renouvelle tout seul à chaque ouverture. Il suffit de l'ouvrir au moins une fois tous les 6 mois. Sinon, rouvre simplement le lien d'un mail récent.</div>
<p>À l'ouverture, l'atelier affiche <b>aussitôt</b> ce que tu as vu la dernière fois, puis se met à jour en quelques secondes : un fin liseré rose et bleu passe en haut de l'écran pendant ce temps.</p>
<div class="warn">Ton téléphone donne accès à la gestion du site : garde-le verrouillé. En cas de perte, préviens Cyril : il coupe tous les accès en un clic.</div>
{foot()}</section>""")

# 9 — Les autres situations
pages.append(f"""<section class="pg"><div class="kick">Les autres situations</div><h2 style="margin-top:3mm">Et si…</h2>
<h3>… je vends une pièce au marché, ou par Instagram ?</h3>
<p>Dans ton back-office, menu « Mes pièces », clique <b>« Vendu hors site »</b> sur la pièce : un exemplaire de moins, et la pièce passe en « vendue » s'il n'en reste plus. Autre façon : dans ton Drive, déplace son dossier de « En ligne » vers « Vendues ».</p>
<div style="display:grid;grid-template-columns:1fr 38mm;gap:7mm;align-items:start">
<div><h3 style="margin-top:2mm">… je veux retirer du site une pièce vendue ?</h3>
<p>Les pièces vendues restent sur le site pour montrer ce que tu as déjà fait. Quand tu veux en enlever une, clique <b>« Retirer du site »</b> dans ton back-office (menu « Mes pièces », filtre « Vendues »). Ses photos restent dans ton Drive.</p>
<h3>… je veux retirer une pièce sans la vendre ?</h3>
<p>Même bouton, <b>« Retirer du site »</b> : elle disparaît du site sans passer par « vendue », et une réservation en cours est annulée. Pour la remettre en vente plus tard, redépose ses photos dans un nouveau dossier de « À publier ».</p></div>
<div><div class="shot"><img src="ecrans/site-vendue.png"></div><p class="cap">Une pièce vendue sur le site</p></div></div>
<h3>… je veux changer un prix, un texte ou une photo ?</h3>
<p>Dans ton back-office, menu « Mes pièces », clique <b>« Corriger »</b> sur la pièce. Pour les photos : coche celles à montrer (la première cochée est la principale), et ajoute-en de nouvelles avec <b>« + Depuis Google Photos »</b> ou <b>« + Depuis l’ordinateur »</b> (sur le téléphone : « + Prendre une photo » ou « + Importer »). Les photos déposées dans le dossier Drive de la pièce y apparaissent aussi, déjà cochées. Clique <b>« Enregistrer »</b> : le site se met à jour en quelques minutes.</p>
<h3>… quelqu'un m'écrit via le site ?</h3>
<p>Par le formulaire <b>« Écrire à Yara »</b>, en bas du site, ou par l'adresse <b>contact@respire-ceramique.fr</b> : les deux arrivent dans ta boîte Respire (Outlook, sur ton téléphone comme sur ton Mac), avec l'objet « Respire · message de… ». Le bouton <b>« Répondre »</b> du mail écrit directement à la personne. Quand tu réponds à un acheteur, c'est ton adresse Respire qu'il voit.</p>
<div class="warn"><b>À ne pas faire</b><br>
• Renommer ou supprimer les dossiers <b>Respire</b>, <b>À publier</b>, <b>En ligne</b> et <b>Vendues</b> eux-mêmes (les dossiers de pièces à l'intérieur, oui).<br>
• Modifier le fichier <b>« Respire – registre »</b> : c'est le carnet du site.<br>
• Transférer les mails de validation : leurs boutons agissent sur le site, pour qui les reçoit.</div>
{foot()}</section>""")

# 10 — En cas de souci
pages.append(f"""<section class="pg"><div class="kick">En cas de souci</div><h2 style="margin-top:3mm">Petites questions, vite résolues</h2>
<table class="faq" style="width:100%;border-collapse:collapse;margin-top:4mm">
<tr><td>Je n'ai pas reçu de mail après 30 minutes</td><td>Regarde « Mes pièces › En préparation » dans ton back-office : il donne l'heure prévue. Vérifie aussi que le dossier est bien <b>dans</b> « À publier » et qu'il contient des photos. Regarde aussi dans les courriers indésirables d'Outlook. Sinon, préviens Cyril.</td></tr>
<tr><td>Les dimensions sont fausses ou absentes</td><td>La carte n'a pas été reconnue (coupée, à l'ombre, tenue à la main…). Corrige les chiffres dans « Corriger ». La prochaine fois, une photo plus nette avec un fond uni.</td></tr>
<tr><td>Une photo de mesure est dans les photos retenues</td><td>Dans « Corriger », décoche-la : elle ne sera pas publiée.</td></tr>
<tr><td>Pas de prix suggéré</td><td>La mesure a échoué ou le type n'est pas dans ta grille. Dans « Corriger », clique un des boutons de prix, ou tape le tien. Si tu corriges le type ou les dimensions, le prix se recalcule.</td></tr>
<tr><td>Le prix suggéré ne me va pas</td><td>Change-le dans « Corriger ». La grille de prix pourra être ajustée.</td></tr>
<tr><td>J'ai cliqué « C'est vendu » par erreur</td><td>Préviens Cyril : il remettra la pièce en ligne.</td></tr>
<tr><td>Le back-office dit « lien expiré »</td><td>Ouvre le lien du dernier mail Respire reçu : il en contient toujours un neuf.</td></tr>
<tr><td>Ma vidéo n'apparaît pas sur le site</td><td>Attends quelques minutes : elle est allégée avant d'être publiée. Vérifie dans « Corriger » qu'elle est bien cochée.</td></tr>
<tr><td>Un bouton affiche « Lien invalide »</td><td>Le mail a peut-être été transféré ou abîmé. Utilise le mail d'origine.</td></tr>
<tr><td>Le site n'est pas encore à jour</td><td>Attends quelques minutes et recharge la page : la mise à jour prend 1 à 3 minutes.</td></tr>
<tr><td>Que deviennent les coordonnées des acheteurs ?</td><td>Elles restent dans ton compte Google et sont effacées automatiquement 12 mois après la fin de la réservation.</td></tr></table>
<div class="tip" style="margin-top:8mm"><b>Le plus important :</b> tant que tu ne cliques pas, rien ne bouge. En cas de doute, ne clique pas et demande à Cyril.</div>
{foot()}</section>""")

html = f'<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><style>{CSS}</style></head><body>{"".join(pages)}</body></html>'
src = G / "_guide.html"
src.write_text(html)
out = G / "Respire-guide-utilisateur.pdf"
subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--no-pdf-header-footer",
                "--user-data-dir=/private/tmp/claude-504/s/796373451203/scratchpad/chrome",
                f"--print-to-pdf={out}", src.as_uri()], check=True, capture_output=True)
print(out, out.stat().st_size // 1024, "Ko")
# version en ligne, liée depuis le back-office (« Mode d'emploi ») : respire-ceramique.fr/guide.pdf
import shutil
shutil.copy(out, G.parents[1] / "site" / "guide.pdf")

# ---------------------------------------------------------------------------
# Version écran, intégrée au back-office (onglet « Mode d'emploi ») : mêmes pages que le PDF,
# présentées comme des fiches avec un sommaire et une recherche. Images : site/gestion/guide-ecrans/.
import re
WEB = G.parents[1] / "site" / "gestion"
(WEB / "guide-ecrans").mkdir(exist_ok=True)
for f in (WEB / "guide-ecrans").glob("*.png"):
    f.unlink()
utilisees = set(re.findall(r'src="ecrans/([^"]+)"', "".join(pages)))
for name in utilisees:
    shutil.copy(G / "ecrans" / name, WEB / "guide-ecrans" / name)
fiches, toc = [], []
for n, pg in enumerate(pages[1:], start=1):  # la couverture n'a pas lieu d'être à l'écran
    body = re.sub(r'^<section class="pg"[^>]*>', '', pg)
    body = re.sub(r'</section>\s*$', '', body)
    body = re.sub(r'<div class="foot">.*?</div>\s*$', '', body.strip(), flags=re.S)
    body = body.replace('src="ecrans/', 'src="guide-ecrans/')
    kick = re.sub(r'<[^>]+>', ' ', (re.search(r'<div class="kick">(.*?)</div>', body, re.S) or [None, ''])[1])
    kick = re.sub(r'\s+', ' ', re.sub(r'^\s*\d+\s*', '', kick)).strip()
    h2 = re.sub(r'<[^>]+>', '', (re.search(r'<h2[^>]*>(.*?)</h2>', body, re.S) or [None, ''])[1]).strip()
    toc.append((n, kick, h2))
    fiches.append(f'<section class="fiche" id="p{n}" data-titre="{h2}">{body}</section>')
groupes, nav = [], ""
for n, kick, h2 in toc:
    if kick not in groupes:
        groupes.append(kick)
        nav += f'<div class="tg">{kick}</div>'
    nav += f'<a href="#p{n}" data-p="{n}">{h2}</a>'
WEB_CSS = CSS.replace("@page{size:A4;margin:0}", "") + f"""
body{{background:{CREME};font-size:16px}}
.wrap{{display:flex;flex-wrap:wrap;gap:24px;align-items:flex-start;padding:4px}}
.toc{{flex:1 1 220px;max-width:260px;background:#fff;padding:10px 14px 18px;position:sticky;top:8px}}
@media (min-width:800px){{.toc{{max-height:calc(100vh - 16px);overflow-y:auto;overscroll-behavior:contain}}}}
.toc input{{width:100%;box-sizing:border-box;font:inherit;font-size:15px;padding:10px 12px;border:1px solid #e3ddd1;margin:6px 0 4px}}
.toc .tg{{font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#6a6f86;margin:16px 0 4px}}
.toc a{{display:block;padding:7px 10px;color:{ENCRE};text-decoration:none;font-size:15px}}
.toc a.on{{background:{ROSE};color:{BLEU};font-weight:700}}
.fiches{{flex:999 1 560px;min-width:0}}
.fiche{{background:#fff;padding:28px 34px 30px;margin:0 0 20px}}
.fiche .phones{{flex-wrap:wrap}}
.fiche .two,.fiche [style*="grid-template-columns"]{{grid-template-columns:repeat(auto-fit,minmax(260px,1fr))!important}}
.vide{{background:#fff;padding:28px;color:#6a6f86}}
.fiche.flash{{box-shadow:0 0 0 3px {ROSE}}}
mark{{background:{ROSE};color:{BLEU};padding:0 2px}}
@media (max-width:700px){{.toc{{position:static;max-width:none}}.fiche{{padding:20px 16px}}}}
"""
WEB_JS = """
var q=document.getElementById('q'),fs=[].slice.call(document.querySelectorAll('.fiche')),as=[].slice.call(document.querySelectorAll('.toc a'));
function norm(s){return s.toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g,'');}
q.addEventListener('input',function(){var t=norm(q.value.trim()),n=0;fs.forEach(function(f){var ok=!t||norm(f.textContent).indexOf(t)>=0;f.hidden=!ok;if(ok)n++;});
as.forEach(function(a){a.hidden=!!t&&document.getElementById('p'+a.dataset.p).hidden;});document.getElementById('vide').hidden=n>0;});
var io=new IntersectionObserver(function(es){es.forEach(function(x){if(x.isIntersecting){as.forEach(function(a){a.classList.toggle('on',a.getAttribute('href')==='#'+x.target.id);});}});},{rootMargin:'0px 0px -70% 0px'});
fs.forEach(function(f){io.observe(f);});
// Arrivée depuis la recherche du back-office : guide.html?q=mot#p5 -> fiche mise en avant, mot surligné
(function(){var m=location.search.match(/[?&]q=([^&]+)/),f=location.hash&&document.getElementById(location.hash.slice(1));if(!f)return;
f.classList.add('flash');if(!m)return;var t=norm(decodeURIComponent(m[1]).trim());if(t.length<2)return;
var w=document.createTreeWalker(f,NodeFilter.SHOW_TEXT),ns=[],n,first=null;while((n=w.nextNode()))ns.push(n);
ns.forEach(function(x){var v=x.nodeValue,k=norm(v),i=k.indexOf(t);if(i<0||v.length!==k.length)return;var r=document.createRange();r.setStart(x,i);r.setEnd(x,i+t.length);var mk=document.createElement('mark');r.surroundContents(mk);if(!first)first=mk;});
if(first)setTimeout(function(){first.scrollIntoView({block:'center'});},50);})();
"""
web = (f'<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
       f'<meta name="robots" content="noindex, nofollow"><title>Respire · mode d\'emploi</title><style>{WEB_CSS}</style></head><body>'
       f'<div class="wrap"><nav class="toc" aria-label="Sommaire"><input id="q" type="search" placeholder="Chercher : vidéo, prix, carte rose…" aria-label="Chercher dans le mode d\'emploi">{nav}</nav>'
       f'<div class="fiches">{"".join(fiches)}<p class="vide" id="vide" hidden>Rien trouvé. Essaie un autre mot, ou demande à Cyril.</p>'
       f'<p style="color:#6a6f86;font-size:13px">Version du {VERSION} · <a href="../guide.pdf" target="_blank" rel="noopener">version imprimable (PDF)</a></p></div></div>'
       f'<script>{WEB_JS}</script></body></html>')
(WEB / "guide.html").write_text(web)
print(WEB / "guide.html")
