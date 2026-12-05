"""Construit le document « 5 directions graphiques » (HTML -> PDF via Chrome headless).

Usage : python design/document.py   -> design/Respire-5-directions-graphiques.pdf
"""
import subprocess
from pathlib import Path

D = Path(__file__).parent
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

DIRS = [
    ("1-galerie", "Galerie", "Comme une exposition",
     "Les pièces au centre de tout. Beaucoup de blanc, une typographie de magazine, des prix discrets et des liens écrits plutôt que des boutons. Les photos s'alignent en quinconce, comme accrochées au mur.",
     [("#fbfaf6", "blanc cassé"), ("#161514", "encre"), ("#8a847b", "gris chaud"), ("#d9d4cb", "filets")],
     "Didot (titres) · Avenir Next (texte)",
     "Intemporel, haut de gamme, met les photos en valeur.",
     "Plus sage que l'Instagram. Demande des photos soignées et homogènes."),
    ("2-carnet", "Carnet d'atelier", "Comme le carnet de Yara",
     "Des tirages façon polaroïd scotchés sur papier kraft, des tampons « je la veux », quelques mots écrits à la main. On entre dans l'atelier plutôt que dans une boutique.",
     [("#e8dcc7", "kraft"), ("#fffdf3", "papier"), ("#2442ce", "bleu du logo"), ("#b8332a", "tampon")],
     "American Typewriter · écriture manuscrite",
     "Chaleureux, très personnel, assume pleinement le fait main.",
     "Peut vite faire « déco ». Idéalement, l'écriture manuscrite serait celle de Yara (scannée)."),
    ("3-couleur", "Couleur franche", "De la joie et du kiff",
     "Les aplats de couleur de ses émaux et les formes de ses suspensions peintes, avec des titres énormes. Chaque pièce a sa couleur de fond : c'est la direction la plus proche de sa bio.",
     [("#2442ce", "cobalt"), ("#ffbed6", "rose"), ("#f6c744", "jaune"), ("#a9c4a2", "sauge"), ("#f26b3a", "orange"), ("#1b2a6b", "marine")],
     "Futura Extra Bold (titres) · Avenir Next (texte)",
     "La plus fidèle à son ton. Mémorable, joyeuse, immédiatement reconnaissable.",
     "Peut écraser les pièces sobres (terre mouchetée). Demande de la rigueur pour ne pas déborder."),
    ("4-terre", "Terre & émail", "Comme un lookbook",
     "Un fond sombre et chaud, de grandes photos qui alternent à gauche et à droite, un titre en italique. Chaque pièce a son moment, avec un court texte, comme dans un catalogue de créatrice.",
     [("#191714", "terre sombre"), ("#efe6d8", "crème"), ("#e9dcc6", "sable"), ("#3a352d", "filets")],
     "Cochin italique (titres) · Avenir Next (texte)",
     "Élégant, fait briller les émaux, très bon sur grand écran.",
     "Moins « joyeux » que sa marque. Les photos prises en plein jour y sont un peu moins à l'aise."),
    ("5-quadrillage", "Quadrillage", "Comme une fiche technique",
     "Son motif quadrillé bleu, celui de ses porte-savons, devient la grille de la page. Chaque pièce est une fiche numérotée, avec ses dimensions et son prix en tableau. Graphique et net.",
     [("#ffffff", "blanc"), ("#2442ce", "cobalt"), ("#14215e", "marine"), ("#f6c744", "jaune")],
     "Avenir Next Condensed (titres) · Menlo (fiches)",
     "Original, signature immédiate, très lisible. Les infos utiles sont en avant.",
     "Plus froid. L'aspect catalogue peut sembler technique pour des pièces sensibles."),
]

CSS = """
@page{size:A4 landscape;margin:0}
*{box-sizing:border-box}body{margin:0;font:11pt/1.5 'Avenir Next',sans-serif;color:#1c1b19;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.pg{width:297mm;height:210mm;page-break-after:always;position:relative;overflow:hidden;padding:14mm 16mm}
.pg:last-child{page-break-after:auto}
.cover{background:#f4efe6;display:flex;flex-direction:column;justify-content:space-between}
.cover img{width:34mm;height:34mm;border-radius:50%}
.cover h1{font:400 46pt/1.02 Didot,serif;margin:0;max-width:200mm}
.cover h1 em{font-style:italic}
.cover p{max-width:150mm;color:#5b564e;margin:6mm 0 0}
.lab{font-size:8pt;letter-spacing:.2em;text-transform:uppercase;color:#8a847b}
.cols{display:grid;grid-template-columns:150mm 44mm 1fr;gap:8mm;height:100%}
.shot{border:.3mm solid #d8d2c7;overflow:hidden;height:181mm;background:#fff}
.shot img{width:100%;display:block}
.mob{border:.3mm solid #d8d2c7;border-radius:5mm;overflow:hidden;height:181mm}
.mob img{width:100%;display:block}
.txt h2{font:400 30pt/1 Didot,serif;margin:2mm 0 1mm}
.txt .sub{font:italic 13pt/1.3 Didot,serif;color:#5b564e;margin:0 0 5mm}
.txt p{margin:0 0 4mm;font-size:10pt}
.sw{display:flex;flex-wrap:wrap;gap:2.5mm;margin:1.5mm 0 4mm}
.sw div{font-size:7pt;color:#5b564e;width:16mm}
.sw span{display:block;height:10mm;border-radius:1.5mm;border:.2mm solid #0002;margin-bottom:1mm}
.pm{font-size:9.5pt;margin:0 0 2.5mm}.pm b{display:inline-block;width:5mm}
.num{position:absolute;right:16mm;bottom:9mm;font:400 9pt Didot,serif;color:#8a847b}
.end h2{font:400 32pt/1.1 Didot,serif;margin:0 0 8mm}
.end .g{display:grid;grid-template-columns:1fr 1fr;gap:12mm}
.end ul{margin:0;padding-left:5mm}.end li{margin-bottom:2.5mm}
.small{font-size:8.5pt;color:#6f6a62}
"""


def swatches(p):
    return "".join(f'<div><span style="background:{c}"></span>{n}</div>' for c, n in p)


pages = [f"""<section class="pg cover"><div><img src="maquettes/img/logo.jpg"></div>
<div><div class="lab">Respire · site respire-ceramique.fr · décembre 2026</div>
<h1 style="margin-top:6mm">Cinq directions <em>graphiques</em> pour le site</h1>
<p>Cinq façons très différentes de présenter les pièces, toutes construites avec les vraies photos d'Instagram. Pour chacune : la page d'accueil sur ordinateur et sur téléphone, les couleurs, les polices, et ce qu'on y gagne ou perd. Le fonctionnement reste identique quelle que soit la direction : dépôt des photos, mail de validation, réservation.</p></div>
<div class="small">Maquettes : photos tirées d'Instagram, prix et dimensions fictifs.</div></section>"""]

for i, (f, name, sub, intent, pal, typo, plus, minus) in enumerate(DIRS, 1):
    pages.append(f"""<section class="pg"><div class="cols">
<div class="shot"><img src="captures/doc/{f}-d.jpg"></div>
<div class="mob"><img src="captures/doc/{f}-m.jpg"></div>
<div class="txt"><div class="lab">Direction {i}</div><h2>{name}</h2><p class="sub">{sub}</p>
<p>{intent}</p>
<div class="lab">Couleurs</div><div class="sw">{swatches(pal)}</div>
<div class="lab">Polices</div><p>{typo}</p>
<p class="pm"><b>+</b>{plus}</p><p class="pm"><b>−</b>{minus}</p></div></div>
<div class="num">{i} / 5</div></section>""")

pages.append("""<section class="pg end" style="background:#f4efe6"><h2>Pour choisir</h2><div class="g">
<div><div class="lab">La réponse la plus simple</div>
<p>Le numéro de la direction préférée, par exemple « la 3 ».</p>
<div class="lab" style="margin-top:6mm">On peut aussi mélanger</div>
<ul><li>« Le papier kraft du 2 avec les fiches du 5 »</li><li>« Les couleurs du 3, mais plus calme, avec le blanc du 1 »</li><li>« Le 4, mais sur fond clair »</li></ul>
<p>Ou rejeter ce qui ne plaît pas : c'est tout aussi utile.</p></div>
<div><div class="lab">Bon à savoir</div>
<ul><li>Les maquettes utilisent des polices installées sur Mac. Sur le site, on prendra des équivalents libres hébergés sur le site lui-même, gratuits et sans traçage des visiteurs : par exemple Bodoni Moda pour Didot, Jost pour Futura, Cormorant pour Cochin, Special Elite pour la machine à écrire, Caveat pour l'écriture manuscrite.</li>
<li>Les photos viennent d'Instagram. Pour le site, des photos sur fond uni et lumière douce rendront toutes les directions plus belles.</li>
<li>Prix et dimensions sont inventés pour la maquette.</li>
<li>Le logo est repris de la photo de profil Instagram : le fichier d'origine serait le bienvenu.</li></ul></div></div></section>""")

html = f'<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><style>{CSS}</style></head><body>{"".join(pages)}</body></html>'
src = D / "_document.html"
src.write_text(html)
out = D / "Respire-5-directions-graphiques.pdf"
subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--no-pdf-header-footer",
                "--user-data-dir=/private/tmp/claude-504/s/796373451203/scratchpad/chrome",
                f"--print-to-pdf={out}", src.as_uri()], check=True, capture_output=True)
# src.unlink()  (gardé pour relecture)
print(out, out.stat().st_size // 1024, "Ko")
