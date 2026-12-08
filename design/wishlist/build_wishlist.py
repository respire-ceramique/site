"""Wish-list du site Respire, à partager avec Yara (HTML -> PDF via Chrome headless, même style que le guide).

Usage : python design/wishlist/build_wishlist.py  ->  design/wishlist/Respire-wish-list.pdf
Images : design/wishlist/img/ (maquettes du document « Respire · la wish-list » et captures du simulateur)
"""
import subprocess
from pathlib import Path

W = Path(__file__).parent
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
BLEU, ROSE, CREME, ENCRE = "#2442ce", "#ffbed6", "#f6f1e9", "#1f1e1c"
VERSION = "8 décembre 2026"

CSS = f"""
@page{{size:A4;margin:16mm 17mm 18mm;
  @bottom-left{{content:"Respire · la wish-list · {VERSION}";font:8pt 'Avenir Next',sans-serif;color:#8b857c}}
  @bottom-right{{content:counter(page);font:8pt 'Avenir Next',sans-serif;color:#8b857c}}}}
@page:first{{margin:0;@bottom-left{{content:none}}@bottom-right{{content:none}}}}
*{{box-sizing:border-box}}
body{{margin:0;font:10.5pt/1.5 'Avenir Next',sans-serif;color:{ENCRE};-webkit-print-color-adjust:exact;print-color-adjust:exact}}
h1{{font:400 40pt/1.02 Didot,serif;margin:0}}
h2{{font:400 26pt/1.05 Didot,serif;margin:0 0 2mm;color:{BLEU}}}
h3{{font:600 14pt/1.25 'Avenir Next';margin:0 0 1.5mm}}
p{{margin:0 0 2.5mm}}
ul{{margin:0 0 3mm;padding-left:5mm}} li{{margin:0 0 1.2mm}}
.kick{{font-size:8pt;letter-spacing:.22em;text-transform:uppercase;color:{BLEU};font-weight:600;margin-bottom:1.5mm}}
.lead{{font:italic 13pt/1.4 Didot,serif;color:#55514b;margin:1mm 0 6mm}}
.cover{{height:297mm;padding:16mm 17mm 14mm;background:{CREME};display:flex;flex-direction:column;justify-content:space-between;page-break-after:always}}
.part{{page-break-before:always;margin-bottom:7mm}}
.part .bar{{height:1.6mm;width:24mm;background:{ROSE};border-radius:1mm;margin-bottom:5mm}}
.card{{break-inside:avoid;page-break-inside:avoid;margin:0 0 9mm;padding:6mm 6mm 4mm;border-radius:3mm;background:#fff;border:.3mm solid #e2dccf}}
.card.idee{{border-top:1.6mm solid {BLEU}}}
.card.fait{{border-top:1.6mm solid #2f7d4a}}
.num{{display:inline-flex;align-items:center;justify-content:center;width:8mm;height:8mm;border-radius:50%;background:{BLEU};color:#fff;font:600 11pt/1 'Avenir Next';margin-right:2.5mm;vertical-align:-1mm}}
.fait .num{{background:#2f7d4a}}
.shot{{display:table;max-width:100%;border:.3mm solid #d9d3c9;border-radius:2mm;overflow:hidden;background:#fff;margin:3mm auto 1.5mm}}
.shot img{{display:block;max-width:100%;max-height:72mm;width:auto;height:auto}}
.shot.small img{{max-height:60mm}}
.part.first{{page-break-before:auto;margin-bottom:5mm}}
.page{{page-break-before:always}}
.page.first{{page-break-before:auto}}
.compact .shot img{{max-height:64mm}}
.dense .shot img{{max-height:54mm}}
.dense .shot{{margin-top:2mm}}
.fait .shot img{{max-height:92mm}}
.cap{{font-size:8.5pt;color:#6a655d;margin:0 0 3mm;text-align:center}}
.ask{{background:{CREME};border-left:1.2mm solid {BLEU};padding:3mm 4.5mm;border-radius:1.5mm;margin:3mm 0 1mm;font-size:10pt}}
.toc{{display:grid;grid-template-columns:1fr 1fr;gap:6mm;margin-top:6mm}}
.toc div{{background:#fff;border-radius:3mm;padding:5mm}}
.toc b{{display:block;font-size:11pt;margin-bottom:1.5mm}}
.toc ol{{margin:0;padding-left:5mm;font-size:10pt}}
"""


def img(name, cap="", small=False):
    return (f'<div class="shot{" small" if small else ""}"><img src="img/{name}"></div>'
            + (f'<p class="cap">{cap}</p>' if cap else ""))


IDEES = [
    ("Prévenez-moi de la prochaine fournée", "Site et back-office",
     """<p>Une liste d'e-mails pour annoncer chaque fournée <b>dès sa mise en ligne</b>. Les petits ateliers fonctionnent souvent
     ainsi : les pièces partent en 24 h auprès des abonnés prévenus. Aujourd'hui, le site ne propose que « Me prévenir si elle se
     libère » pour une pièce précise.</p>""",
     img("fournee.png", "Sur le site, un encart sous les pièces ; dans ton back-office, le nombre d'inscrits et un bouton pour annoncer la fournée.")
     + img("fournee-mail.png", "Le mail de confirmation de réservation propose aussi l'inscription : un clic suffit, l'adresse est déjà connue."),
     "Le jour et l'heure habituels de mise en ligne, et si Instagram annonce la même chose."),
    ("L'entretien des pièces", "Site",
     """<p>Pour une tasse ou une assiette, la première question est « ça passe au lave-vaisselle ? ». Trois cases par pièce et une
     courte page « Entretien » y répondent avant même qu'on t'écrive. Une décoration n'affiche rien.</p>""",
     img("entretien-cases.png", "Les trois cases sous la pièce, et dans « Corriger » pour les régler.")
     + img("entretien-page.png", "La page « Entretien » en trois blocs. Les textes sont des exemples."),
     "Ce que tes terres et tes émaux supportent vraiment : c'est la seule partie que je ne peux pas deviner."),
    ("Le livre des recettes", "Back-office",
     """<p>En micro-entreprise, il faut tenir un registre de tes encaissements : date, pièce, montant, mode de règlement. Le
     back-office peut le remplir tout seul quand tu cliques « C'est vendu » : une seule question en plus, « réglé comment ? ».</p>
     <ul><li>Le total du mois et de l'année, et un export en tableur pour ta déclaration Urssaf.</li>
     <li>Un bouton « Ajouter une vente » pour les marchés.</li></ul>""",
     img("recettes.png", "À la vente, le mode de règlement ; le livre se remplit et s'exporte."),
     "Ton statut exact, et ce que ton comptable ou l'Urssaf te demandent."),
    ("Partager une pièce, et Instagram", "Site et back-office",
     """<p>Chaque pièce aurait son propre lien, qui ouvre le site <b>directement sur elle, dans le carrousel actuel</b> : rien ne
     change pour le visiteur. Partagé sur WhatsApp ou par mail, le lien montre la photo de la pièce au lieu du logo. Bonus :
     Google verrait une page par pièce.</p>""",
     img("lien.png")
     + img("story.png", "Dans une story, le sticker « Lien » mène droit au vase, avec « Je le veux » sous la main.")
     + img("instagram.png", "Pour chaque nouvelle pièce, le back-office prépare l'image carrée et la légende, prêtes à poster."),
     "Si tu veux la préparation des posts Instagram tout de suite, ou seulement le lien par pièce."),
]

FAIT = [
    ("L'onglet Statistiques", "Dans le menu du back-office, « Statistiques » montre ce qui se passe sur le site et ce qui se vend : les visites par jour et leur provenance (Instagram, Google…), le chemin du regard à la vente, le chiffre d'affaires par mois, les pièces les plus regardées et ce qui se vend par type. Les visites sont comptées sans cookie ni donnée personnelle, et les tiennes ne comptent pas.",
     img("stats.png", "Avec des visites de démonstration.")),
    ("La relecture de chaque matin", "Chaque matin, les textes en ligne sont relus. Une faute arrive dans « À faire » avec l'avant et l'après : « Appliquer » corrige le site, « Ignorer » l'écarte. Une incohérence entre photo, texte, exemplaires et prix arrive aussi : « Corriger » pour régler la fiche, « C'est voulu » pour ne plus la voir.",
     img("relecture.png", "Exemple du simulateur.")),
    ("Les pièces en ligne à revoir", "Une pièce en ligne sans photo, sans prix, sans texte, sans dimensions ou absente du site apparaît dans « À faire », avec ce qui manque écrit sous son nom et un bouton « Corriger ».",
     img("arevoir.png")),
    ("Les photos dans « Corriger »", "« Corriger » montre les photos du dossier Drive de la pièce : coche celles à montrer, la première cochée est la principale. Deux boutons en ajoutent depuis Google Photos ou depuis l'ordinateur. Une pièce en ligne ne peut plus être enregistrée sans photo.",
     img("corriger.png", small=True)),
    ("« Je le veux » ou « Je la veux »", "Le bouton s'accorde avec la pièce : « Je le veux » pour un vase ou un soliflore, « Je la veux » pour une tasse ou une coupelle. Le filtre « Décos » a retrouvé son accent, et les fautes des textes en ligne ont été corrigées (accords, « toucher mat », « Saint-Jacques », « Étoile »…).",
     img("leveux.png")),
    ("Prêt pour Google", "Le site a un plan et une fiche de l'atelier pour Google. Il reste à l'inscrire dans Google Search Console, avec ton téléphone pour valider la connexion.", ""),
]

h = [f"""<section class="cover">
<img src="../maquettes/img/logo.jpg" style="width:30mm;height:30mm;border-radius:50%">
<div><div class="kick">respire-ceramique.fr</div><h1 style="margin-top:5mm">La wish-list<br><i>du site</i></h1>
<p class="lead" style="max-width:140mm">Quatre idées gardées pour plus tard, et ce qui vient d'arriver dans ton site et ton back-office. Pour chaque idée : à quoi ça ressemblerait, et ce qu'il faut décider ensemble.</p>
<div class="toc"><div><b>Pour plus tard</b><ol>{"".join(f"<li>{t}</li>" for t, *_ in IDEES)}</ol></div>
<div><b>Déjà en place</b><ol>{"".join(f"<li>{t}</li>" for t, *_ in FAIT)}</ol></div></div></div>
<div style="font-size:9pt;color:#55514b">Version du {VERSION}. Les maquettes sont des illustrations : textes, prix et chiffres y sont fictifs.</div></section>"""]

PART1 = '<section class="part first"><div class="bar"></div><div class="kick">Partie 1</div><h2>Pour plus tard</h2><p class="lead">Rien n\'est encore fait : dis ce qui te plaît, ce qui manque, ou ce qu\'on oublie.</p></section>'
for i, (t, ou, txt, ill, ask) in enumerate(IDEES, 1):
    compact = " dense" if ill.count("<img") >= 3 else " compact" if ill.count("<img") == 2 else ""
    h.append(f'<div class="page{" first" if i == 1 else ""}">{PART1 if i == 1 else ""}<article class="card idee{compact}"><div class="kick">{ou}</div><h3><span class="num">{i}</span>{t}</h3>{txt}{ill}'
             f'<div class="ask"><b>À décider :</b> {ask}</div></article></div>')

h.append('<section class="part"><div class="bar" style="background:#2f7d4a"></div><div class="kick">Partie 2</div><h2>Déjà en place</h2><p class="lead">En ligne depuis le 8 décembre 2026.</p></section>')
for i, (t, txt, ill) in enumerate(FAIT, 1):
    h.append(f'<article class="card fait"><h3><span class="num">{i}</span>{t}</h3><p>{txt}</p>{ill}</article>')

src = W / "_wishlist.html"
src.write_text(f'<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><style>{CSS}</style></head><body>{"".join(h)}</body></html>', encoding="utf-8")
out = W / "Respire-wish-list.pdf"
subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--no-pdf-header-footer",
                "--user-data-dir=/private/tmp/claude-504/s/796373451203/scratchpad/chrome-wl",
                f"--print-to-pdf={out}", src.as_uri()], check=True, capture_output=True)
print(out, out.stat().st_size // 1024, "Ko")
