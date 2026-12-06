"""Document « 5 pistes graphiques » pour Respire, version 2 (HTML -> PDF via Chrome headless).

Usage : python design/maquettes/build.py && zsh design/maquettes/capture.sh && python design/document.py
Sortie : design/Respire-5-pistes-graphiques.pdf
"""
import subprocess
from pathlib import Path
from PIL import Image

D = Path(__file__).parent
CAP, DOC = D / "captures", D / "captures/doc"
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
BLEU, ROSE, INK = "#2442ce", "#ffbed6", "#1d2346"

DIRS = [
    ("1-rond", "Le rond", "Tout est rond, comme ton logo.",
     "Les photos sont présentées dans des cercles, et la mention « réservée » devient une pastille rose. Le reste est blanc et calme.",
     "Très cohérent avec le logo, doux, immédiatement reconnaissable.",
     "Le cercle coupe un peu les pièces hautes (vases, pichets)."),
    ("2-mouchete", "Moucheté", "Le fond de ta terre, et un trait de pinceau.",
     "Un fond crème moucheté comme ta terre, et un seul coup de pinceau bleu sous le mot « couleur ». C'est tout.",
     "Chaleureux et artisanal, sans en faire trop.",
     "La texture du fond se voit moins sur un petit écran."),
    ("3-lisere", "Le liseré", "Le bord coloré de tes bols.",
     "Un bandeau rose dans lequel ton logo se fond, et sous chaque photo un liseré de couleur, comme le bord émaillé de tes bols.",
     "Très net. La couleur arrive par petites touches.",
     "Le bandeau rose est très présent en haut de page."),
    ("4-etiquette", "L'étiquette", "Comme sur ton stand.",
     "Le prix est une petite étiquette rose posée sur la photo, comme celles que tu mets sur tes pièces au marché.",
     "Ludique, et parle tout de suite de vente en vrai.",
     "L'étiquette cache un petit coin de la photo."),
    ("5-quadrillage", "Le quadrillage", "Ton quadrillage au pinceau.",
     "Le motif de tes porte-savons, tracé à la main, en bandeau derrière le logo. En dessous, tout est blanc.",
     "Le twist le plus graphique, une vraie signature.",
     "Le bandeau prend de la hauteur, surtout sur téléphone."),
]


def prep():
    DOC.mkdir(parents=True, exist_ok=True)
    for f, *_ in DIRS:
        d = Image.open(CAP / f"{f}-desktop.png").convert("RGB")
        H = int(1440 * 172 / 152)  # proportion du cadre de la page
        if d.height < H:
            c = Image.new("RGB", (1440, H), d.getpixel((5, d.height - 3)))
            c.paste(d, (0, 0))
            d = c
        d = d.crop((0, 0, 1440, H))
        d.thumbnail((1250, 1500))
        d.save(DOC / f"{f}-d.jpg", quality=86)
        m = Image.open(CAP / f"{f}-mobile.png").convert("RGB")
        Hm = int(780 * 172 / 46)
        m = m.crop((0, 0, 780, min(m.height, Hm)))
        m.thumbnail((420, 2000))
        m.save(DOC / f"{f}-m.jpg", quality=86)


CSS = f"""
@page{{size:A4 landscape;margin:0}}
*{{box-sizing:border-box}}
body{{margin:0;font:10.5pt/1.55 'Avenir Next',sans-serif;color:{INK};-webkit-print-color-adjust:exact;print-color-adjust:exact}}
.pg{{width:297mm;height:210mm;padding:15mm 16mm;position:relative;overflow:hidden;page-break-after:always}}
.pg:last-child{{page-break-after:auto}}
h1{{font:500 30pt/1.15 'Avenir Next';color:{BLEU};margin:0}}
h2{{font:600 20pt/1.15 'Avenir Next';color:{BLEU};margin:0 0 1mm}}
.k{{font-size:8pt;letter-spacing:.18em;text-transform:uppercase;color:#7a7f95;font-weight:600}}
.cols{{display:grid;grid-template-columns:152mm 46mm 1fr;gap:7mm;height:100%}}
.shot{{border:.3mm solid #dcdde5;overflow:hidden;height:172mm}}.shot img{{width:100%;display:block}}
.mob{{border:.3mm solid #dcdde5;border-radius:4mm;overflow:hidden;height:172mm}}.mob img{{width:100%;display:block}}
.sub{{font-weight:500;font-size:12pt;color:{INK};margin:0 0 5mm}}
.txt p{{margin:0 0 3.5mm;font-size:10pt}}
.pm{{display:flex;gap:2mm}}.pm b{{color:{BLEU};width:4mm;flex:none}}
.num{{position:absolute;right:16mm;bottom:8mm;font-size:8.5pt;color:#7a7f95}}
.cover{{display:flex;flex-direction:column;justify-content:space-between}}
.cover img.lg{{width:40mm;height:40mm;border-radius:50%}}
.same{{display:grid;grid-template-columns:repeat(3,1fr);gap:6mm;margin-top:7mm}}
.same div{{border-top:.6mm solid {BLEU};padding-top:2.5mm;font-size:9.5pt}}
.same b{{display:block;color:{BLEU};margin-bottom:.5mm}}
.thumbs{{display:grid;grid-template-columns:repeat(5,1fr);gap:4mm;margin-top:6mm}}
.thumbs img{{width:100%;height:34mm;object-fit:cover;object-position:top;border:.3mm solid #dcdde5;display:block}}
.thumbs span{{display:block;font-size:9pt;margin-top:1.5mm;color:{BLEU};font-weight:600}}
.end ul{{margin:2mm 0 0;padding-left:5mm}}.end li{{margin-bottom:2.2mm}}
"""


def build():
    thumbs = "".join(f'<div><img src="captures/doc/{f}-d.jpg"><span>{i}. {n}</span></div>' for i, (f, n, *_r) in enumerate(DIRS, 1))
    pages = [f"""<section class="pg cover"><img class="lg" src="maquettes/img/logo.jpg">
<div><div class="k">respire-ceramique.fr · cinq pistes graphiques</div>
<h1 style="margin-top:4mm">Simple et sobre, avec un twist.</h1>
<p style="max-width:200mm;margin:4mm 0 0">Cinq pistes qui partent toutes de ton logo et de tes couleurs. Elles ont la même base, et chacune ajoute <b>un seul détail</b>, pris dans ton univers : le rond de ton logo, ta terre mouchetée, le liseré de tes bols, tes étiquettes de marché, ton quadrillage au pinceau.</p>
<div class="same">
<div><b>Ton logo, partout</b>En tête de page et en bas, tel quel.</div>
<div><b>Tes couleurs</b>Le bleu et le rose du logo. Les autres couleurs viennent des pièces elles-mêmes.</div>
<div><b>Rien de superflu</b>Une seule police simple, de grandes photos, «\u00a0Je\u00a0la\u00a0veux\u00a0» souligné. Ni ombre, ni dégradé, ni effet.</div></div>
<div class="thumbs">{thumbs}</div></div>
<div style="font-size:8.5pt;color:#7a7f95">Maquettes : photos tirées d'Instagram, prix et dimensions inventés.</div></section>"""]
    for i, (f, n, sub, txt, plus, minus) in enumerate(DIRS, 1):
        pages.append(f"""<section class="pg"><div class="cols">
<div class="shot"><img src="captures/doc/{f}-d.jpg"></div><div class="mob"><img src="captures/doc/{f}-m.jpg"></div>
<div class="txt"><div class="k">Piste {i}</div><h2>{n}</h2><p class="sub">{sub}</p><p>{txt}</p>
<p class="pm"><b>+</b><span>{plus}</span></p><p class="pm"><b>−</b><span>{minus}</span></p></div></div>
<div class="num">{i} / 5</div></section>""")
    pages.append("""<section class="pg end"><div class="k">Et maintenant</div><h2 style="margin-top:2mm">Pour choisir</h2>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:14mm;margin-top:6mm">
<div><p><b>Le plus simple :</b> le numéro de la piste préférée.</p>
<p><b>Les twists se combinent :</b> « le moucheté avec les étiquettes », « le rond avec le liseré »…</p>
<p>Et dire ce qui ne plaît pas aide tout autant.</p></div>
<div><p><b>Bon à savoir</b></p><ul>
<li>Le logo vient de la photo de profil Instagram, en petite taille : avec ton fichier d'origine, il sera net partout.</li>
<li>La police des maquettes est installée sur Mac. Sur le site, on prendra une police libre très proche, hébergée sur le site, gratuite et sans traçage des visiteurs.</li>
<li>Des photos sur fond uni rendront toutes les pistes encore plus belles.</li>
<li>Prix et dimensions sont inventés pour la maquette.</li></ul></div></div></section>""")
    html = f'<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><style>{CSS}</style></head><body>{"".join(pages)}</body></html>'
    src = D / "_document.html"
    src.write_text(html)
    out = D / "Respire-5-pistes-graphiques.pdf"
    subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--no-pdf-header-footer",
                    "--user-data-dir=/private/tmp/claude-504/s/796373451203/scratchpad/chrome",
                    f"--print-to-pdf={out}", src.as_uri()], check=True, capture_output=True)
    print(out, out.stat().st_size // 1024, "Ko")


prep()
build()
