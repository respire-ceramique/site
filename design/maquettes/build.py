"""Génère 5 maquettes HTML (directions graphiques) pour Respire.

Usage : python design/maquettes/build.py   -> design/maquettes/1-galerie.html, etc.
Photos : design/maquettes/img/ (photos Instagram de Yara, hors git).
Prix et dimensions : FICTIFS, pour la maquette seulement.
Polices : celles du Mac pour la maquette ; en production, équivalents libres auto-hébergés.
"""
from pathlib import Path

OUT = Path(__file__).parent
P = [  # fichier, nom, prix, dimensions, texte, réservée
    ("vase", "Petit vase bleu constellation", 45, "H 14 cm", "Un tout petit vase, émail bleu constellé, pied laissé brut.", False),
    ("pichet", "Mini pichet bleu nuit", 38, "H 11 cm", "Passion mini pichet. Émail bleu nuit très brillant.", False),
    ("bol", "Tout petit bol moucheté", 22, "Ø 9 cm", "Un tout petit bol avec cette nouvelle terre mouchetée.", True),
    ("porte-savon", "Porte-savon quadrillé", 18, "12 × 9 cm", "Le porte-savon du dimanche, quadrillage bleu au pinceau.", False),
    ("suspension", "Suspension peinte", 30, "Ø 11 cm", "Des formes un peu bizarres, colorées, à suspendre.", False),
    ("trio", "Trio émail paon", 85, "pichet H 22 cm", "Petit pichet, mini bol et tasse (taille normale !).", False),
]
TAG = "Des céramiques faites à la main. De la couleur, mais pas que. De la joie et du kiff."


def page(title, css, body):
    return f"""<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>{title}</title>
<style>*{{box-sizing:border-box}}html,body{{margin:0}}img{{display:block;max-width:100%}}a{{color:inherit}}{css}</style>
</head><body>{body}</body></html>"""


# ---------------------------------------------------------------- 1. GALERIE
def galerie():
    css = """
body{background:#fbfaf6;color:#161514;font:15px/1.6 'Avenir Next',sans-serif}
.w{max-width:1360px;margin:0 auto;padding:0 56px}
header{display:flex;justify-content:space-between;align-items:baseline;padding:36px 0 0}
.mark{font:italic 400 30px/1 Didot,serif;letter-spacing:.01em}
nav a{margin-left:36px;text-decoration:none;font-size:13px;letter-spacing:.14em;text-transform:uppercase}
.hero{display:grid;grid-template-columns:5fr 6fr;gap:72px;align-items:end;padding:96px 0 120px}
h1{font:400 76px/1.02 Didot,serif;letter-spacing:-.01em;margin:0}
h1 em{font-style:italic}
.hero p{max-width:420px;color:#5c5852;margin:32px 0 0}
.hero img{aspect-ratio:4/5;object-fit:cover;width:100%}
.lab{font-size:11px;letter-spacing:.2em;text-transform:uppercase;color:#8a847b}
.sec{display:flex;justify-content:space-between;border-top:1px solid #161514;padding:18px 0 48px}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:80px 56px;padding-bottom:120px}
.it:nth-child(3n+2){margin-top:120px}
.it img{aspect-ratio:3/4;object-fit:cover;width:100%;background:#eee}
.cap{display:flex;justify-content:space-between;align-items:baseline;margin-top:16px;border-bottom:1px solid #d9d4cb;padding-bottom:12px}
.cap h3{font:400 22px/1.2 Didot,serif;margin:0}
.cap span{font-variant-numeric:tabular-nums}
.meta{display:flex;justify-content:space-between;margin-top:10px;font-size:13px;color:#6f6a62}
.meta a{color:#161514;text-underline-offset:4px}
.res .meta a{color:#9a948a;text-decoration:line-through}
footer{border-top:1px solid #161514;padding:28px 0 48px;display:flex;justify-content:space-between;font-size:12px;letter-spacing:.12em;text-transform:uppercase}
@media(max-width:600px){.w{padding:0 22px}nav{display:none}.hero{grid-template-columns:1fr;gap:36px;padding:48px 0 64px}h1{font-size:44px}
.grid{grid-template-columns:1fr;gap:56px}.it:nth-child(3n+2){margin-top:0}}"""
    items = "".join(f"""<article class="it{' res' if r else ''}"><img src="img/{f}.jpg" alt="">
<div class="cap"><h3>{n}</h3><span>{p} €</span></div>
<div class="meta"><span>N° {i+1:02d} · {d}</span>{'<span>Réservée — <a href="#">me prévenir</a></span>' if r else '<a href="#">Je la veux</a>'}</div></article>"""
                    for i, (f, n, p, d, t, r) in enumerate(P))
    body = f"""<div class="w"><header><div class="mark">Respire</div><nav><a href="#">Pièces</a><a href="#">L'atelier</a><a href="#">Contact</a></nav></header>
<section class="hero"><div><div class="lab">Céramiques · Saint-Didier-au-Mont-d'Or</div>
<h1 style="margin-top:28px">Des pièces <em>uniques</em>, faites à la main.</h1>
<p>{TAG} Chaque pièce n'existe qu'une fois : réservez-la, Yara vous recontacte.</p></div>
<img src="img/vase.jpg" alt=""></section>
<div class="sec"><span class="lab">Disponibles maintenant</span><span class="lab">6 pièces</span></div>
<section class="grid">{items}</section>
<footer><span>Respire — Yara Blanc</span><span>Instagram @respire.ceramique</span></footer></div>"""
    return page("Galerie", css, body)


# ---------------------------------------------------------------- 2. CARNET D'ATELIER
def carnet():
    css = """
body{background:#e8dcc7;color:#2a241c;font:16px/1.55 'American Typewriter',serif;
background-image:radial-gradient(#0000000a 1px,transparent 1.4px),radial-gradient(#ffffff26 1px,transparent 1.6px);background-size:7px 7px,11px 11px}
.w{max-width:1280px;margin:0 auto;padding:40px 48px 80px}
header{display:flex;align-items:center;gap:28px}
header img{width:104px;height:104px;border-radius:50%;transform:rotate(-8deg);box-shadow:0 2px 0 #00000022}
.hand{font:400 30px/1.15 'Bradley Hand',cursive;color:#2442ce}
.intro{display:grid;grid-template-columns:1fr 1fr;gap:56px;margin:56px 0 72px;align-items:center}
.intro h1{font:400 44px/1.15 'American Typewriter',serif;margin:0}
.note{background:#fffdf3;padding:26px 28px;transform:rotate(1.2deg);box-shadow:0 10px 24px #00000018;position:relative}
.note:before{content:"";position:absolute;top:-14px;left:40%;width:110px;height:28px;background:#f3d9a5cc;transform:rotate(-3deg)}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:64px 48px}
.pol{background:#fff;padding:14px 14px 18px;box-shadow:0 12px 26px #00000022;position:relative}
.pol:nth-child(odd){transform:rotate(-1.4deg)}.pol:nth-child(even){transform:rotate(1.1deg)}
.pol:before{content:"";position:absolute;top:-12px;left:50%;margin-left:-45px;width:90px;height:24px;background:#cfe0c8b3;transform:rotate(2deg)}
.pol img{aspect-ratio:1/1;object-fit:cover;width:100%}
.pol h3{font:400 26px/1.1 'Bradley Hand',cursive;margin:14px 0 4px;color:#1d1a15}
.row{display:flex;justify-content:space-between;font-size:14px;color:#5b5246}
.stamp{display:inline-block;margin-top:12px;border:2px solid #b8332a;color:#b8332a;padding:4px 12px;font-size:13px;letter-spacing:.18em;text-transform:uppercase;transform:rotate(-2deg)}
.stamp.ok{border-color:#2442ce;color:#2442ce}
footer{margin-top:80px;text-align:center}
@media(max-width:600px){.w{padding:24px 20px}.intro{grid-template-columns:1fr;gap:28px}.intro h1{font-size:30px}.grid{grid-template-columns:1fr}}"""
    items = "".join(f"""<div class="pol"><img src="img/{f}.jpg" alt=""><h3>{n}</h3>
<div class="row"><span>{d}</span><span>{p} €</span></div>
<span class="stamp{'' if r else ' ok'}">{'Réservée' if r else 'Je la veux'}</span></div>""" for f, n, p, d, t, r in P)
    body = f"""<div class="w"><header><img src="img/logo.jpg" alt="Respire"><div class="hand">le carnet de l'atelier</div></header>
<section class="intro"><h1>Ce qui sort du four cette semaine.</h1>
<div class="note">De la couleur, mais pas que. Chaque pièce est unique : si elle vous plaît, cliquez « je la veux », je vous recontacte pour qu'on s'organise. <span class="hand" style="font-size:24px">— Yara</span></div></section>
<section class="grid">{items}</section>
<footer class="hand">à bientôt à l'atelier ✿ @respire.ceramique</footer></div>"""
    return page("Carnet d'atelier", css, body)


# ---------------------------------------------------------------- 3. COULEUR FRANCHE
def couleur():
    css = """
body{background:#fff4e6;color:#111;font:16px/1.5 'Avenir Next',sans-serif}
.top{background:#2442ce;color:#ffbed6;position:relative;overflow:hidden;padding:44px 56px 64px}
.top nav{display:flex;justify-content:space-between;font:600 14px/1 'Avenir Next';letter-spacing:.08em;text-transform:uppercase;color:#fff}
.big{font:800 220px/.85 'Futura',sans-serif;letter-spacing:-.04em;margin:56px 0 0;text-transform:uppercase;font-stretch:condensed}
.top p{color:#fff;font:500 22px/1.35 'Avenir Next';max-width:560px;margin:28px 0 0}
.blob{position:absolute}.top nav,.big,.top p{position:relative;z-index:1}
.grid{display:grid;grid-template-columns:repeat(3,1fr)}
.c{padding:40px;position:relative}
.c:nth-child(6n+1){background:#ffbed6}.c:nth-child(6n+2){background:#f6c744}.c:nth-child(6n+3){background:#a9c4a2}
.c:nth-child(6n+4){background:#f26b3a}.c:nth-child(6n+5){background:#fff4e6}.c:nth-child(6n){background:#1b2a6b;color:#fff}
.c img{aspect-ratio:1/1;object-fit:cover;width:100%}
.c h3{font:700 30px/1.05 'Futura',sans-serif;margin:22px 0 6px;text-transform:uppercase;letter-spacing:-.01em}
.c .r{display:flex;justify-content:space-between;align-items:center;margin-top:16px}
.price{font:700 40px/1 'Futura'}
.btn{background:#111;color:#fff;padding:14px 20px;font:700 13px/1 'Avenir Next';letter-spacing:.14em;text-transform:uppercase;text-decoration:none}
.c:nth-child(6n) .btn{background:#ffbed6;color:#111}
.res{position:absolute;top:58px;left:58px;background:#111;color:#f6c744;font:700 14px/1 'Avenir Next';letter-spacing:.14em;padding:10px 14px;text-transform:uppercase}
footer{background:#111;color:#fff4e6;padding:40px 56px;display:flex;justify-content:space-between;font-weight:600}
@media(max-width:600px){.top{padding:28px 22px 44px}.top nav span:last-child{display:none}.blob{transform:scale(.4);transform-origin:top right;opacity:.95}.blob:nth-of-type(n+2){display:none}.big{font-size:96px}.grid{grid-template-columns:1fr}.c{padding:24px}}"""
    blobs = """<svg class="blob" style="right:-60px;top:40px;width:520px" viewBox="0 0 200 200"><path fill="#f26b3a" d="M40 20c30-20 70 10 60 40s30 30 50 60-40 70-70 50S0 140 10 100 10 40 40 20z"/></svg>
<svg class="blob" style="right:260px;top:300px;width:220px" viewBox="0 0 200 200"><path fill="#a9c4a2" d="M30 100c0-50 60-90 110-60s50 100 0 120S30 150 30 100z"/></svg>
<svg class="blob" style="right:80px;bottom:-40px;width:300px" viewBox="0 0 200 120"><path fill="#f6c744" d="M10 20h180v20c-20 0-20 70-40 70s-15-60-35-60-15 70-35 70-20-70-40-70-15 60-30 60V20z"/></svg>"""
    items = "".join(f"""<div class="c">{'<span class="res">Réservée</span>' if r else ''}<img src="img/{f}.jpg" alt="">
<h3>{n}</h3><div>{d}</div><div class="r"><span class="price">{p}€</span><a class="btn" href="#">{'Me prévenir' if r else 'Je la veux'}</a></div></div>""" for f, n, p, d, t, r in P)
    body = f"""<section class="top">{blobs}<nav><span>Respire céramique</span><span>Pièces · Atelier · Contact</span></nav>
<div class="big">Res<br>pire</div><p>{TAG}</p></section>
<section class="grid">{items}</section><footer><span>Par Yara, à Saint-Didier-au-Mont-d'Or</span><span>@respire.ceramique</span></footer>"""
    return page("Couleur franche", css, body)


# ---------------------------------------------------------------- 4. TERRE & ÉMAIL
def terre():
    css = """
body{background:#191714;color:#efe6d6;font:16px/1.7 'Avenir Next',sans-serif}
.w{max-width:1300px;margin:0 auto;padding:0 64px}
header{display:flex;justify-content:space-between;align-items:center;padding:32px 0;border-bottom:1px solid #3a352d}
.mark{font:italic 400 34px/1 Cochin,serif;color:#f1e7d6}
header span{font-size:12px;letter-spacing:.24em;text-transform:uppercase;color:#a99f8e}
.hero{padding:120px 0 100px;text-align:left}
.hero h1{font:italic 400 92px/1 Cochin,serif;margin:0;max-width:900px}
.hero p{color:#b8ad9b;max-width:520px;margin:36px 0 0;font-size:17px}
.it{display:grid;grid-template-columns:7fr 5fr;gap:80px;align-items:center;padding:72px 0;border-top:1px solid #3a352d}
.it:nth-child(even){grid-template-columns:5fr 7fr}.it:nth-child(even) .ph{order:2}
.ph img{width:100%;aspect-ratio:4/3;object-fit:cover;filter:saturate(1.05) contrast(1.03)}
.n{font:400 14px/1 'Avenir Next';letter-spacing:.24em;color:#8f8676}
.it h3{font:italic 400 50px/1.05 Cochin,serif;margin:18px 0 18px}
.it p{color:#b8ad9b;margin:0 0 30px}
.line{display:flex;gap:28px;align-items:center;border-top:1px solid #3a352d;padding-top:22px}
.price{font:400 30px/1 Cochin,serif}
.cta{margin-left:auto;color:#191714;background:#e9dcc6;padding:14px 26px;text-decoration:none;font-size:13px;letter-spacing:.18em;text-transform:uppercase}
.res .cta{background:transparent;color:#e9dcc6;border:1px solid #6e665a}
footer{border-top:1px solid #3a352d;padding:40px 0 60px;color:#8f8676;font-size:13px;letter-spacing:.14em;text-transform:uppercase;display:flex;justify-content:space-between}
@media(max-width:600px){.w{padding:0 22px}header span{display:none}.price{white-space:nowrap}.cta{white-space:nowrap;padding:12px 16px}.hero{padding:56px 0}.hero h1{font-size:48px}.it,.it:nth-child(even){grid-template-columns:1fr;gap:28px;padding:44px 0}.it:nth-child(even) .ph{order:0}.it h3{font-size:36px}}"""
    items = "".join(f"""<article class="it{' res' if r else ''}"><div class="ph"><img src="img/{f}.jpg" alt=""></div><div>
<div class="n">N° {i+1:02d} — {d}</div><h3>{n}</h3><p>{t}</p>
<div class="line"><span class="price">{p} €</span><span class="n">{'Réservée' if r else 'Disponible'}</span><a class="cta" href="#">{'Me prévenir' if r else 'Je la veux'}</a></div></div></article>"""
                    for i, (f, n, p, d, t, r) in enumerate(P[:4]))
    body = f"""<div class="w"><header><div class="mark">Respire</div><span>Céramiques faites main · Saint-Didier-au-Mont-d'Or</span></header>
<section class="hero"><h1>La terre, l'émail, et un peu de joie.</h1><p>{TAG}</p></section>
<section>{items}</section><footer><span>Yara Blanc</span><span>@respire.ceramique</span></footer></div>"""
    return page("Terre et émail", css, body)


# ---------------------------------------------------------------- 5. QUADRILLAGE
def quadrillage():
    css = """
body{background:#fff;color:#14215e;font:15px/1.5 'Avenir Next',sans-serif;
background-image:linear-gradient(90deg,#2442ce1f 1px,transparent 1px),linear-gradient(#2442ce1f 1px,transparent 1px);background-size:40px 40px}
.w{max-width:1320px;margin:0 auto;padding:0 40px}
.bar{display:flex;justify-content:space-between;padding:20px 0;border-bottom:2px solid #2442ce;font:500 13px/1 Menlo,monospace;letter-spacing:.04em;text-transform:uppercase}
.hero{display:grid;grid-template-columns:repeat(12,1fr);gap:0 40px;padding:80px 0}
.hero h1{grid-column:1/9;font:600 120px/.9 'Avenir Next Condensed',sans-serif;letter-spacing:-.02em;margin:0;color:#2442ce;text-transform:uppercase}
.hero .t{grid-column:9/13;align-self:end;font-size:17px;border-left:2px solid #2442ce;padding-left:20px;background:#fff}
.grid{display:grid;grid-template-columns:repeat(3,1fr);border-top:2px solid #2442ce;border-left:2px solid #2442ce;background:#fff}
.f{border-right:2px solid #2442ce;border-bottom:2px solid #2442ce;padding:20px}
.f img{aspect-ratio:1/1;object-fit:cover;width:100%;border:2px solid #2442ce}
.hd{display:flex;justify-content:space-between;font:500 13px/1 Menlo,monospace;margin-bottom:16px}
.f h3{font:600 30px/1 'Avenir Next Condensed';text-transform:uppercase;margin:18px 0 12px}
table{width:100%;border-collapse:collapse;font:13px/1.3 Menlo,monospace}
td{border-top:1px solid #2442ce55;padding:7px 0}td:last-child{text-align:right}
.go{display:block;margin-top:16px;background:#2442ce;color:#fff;text-align:center;padding:14px;font:600 14px/1 'Avenir Next';letter-spacing:.12em;text-transform:uppercase;text-decoration:none}
.res .go{background:#fff;color:#2442ce;border:2px solid #2442ce}
.tag{background:#f6c744;color:#14215e;padding:3px 8px}
footer{display:flex;justify-content:space-between;padding:32px 0 56px;font:13px Menlo,monospace;text-transform:uppercase}
@media(max-width:600px){.w{padding:0 16px}.bar span:nth-child(2){display:none}.hero{display:block;padding:40px 0}.hero h1{font-size:64px}.hero .t{margin-top:24px}.grid{grid-template-columns:1fr}}"""
    items = "".join(f"""<div class="f{' res' if r else ''}"><div class="hd"><span>N°{i+1:03d}</span>{'<span class="tag">RÉSERVÉE</span>' if r else '<span>DISPO</span>'}</div>
<img src="img/{f}.jpg" alt=""><h3>{n}</h3><table><tr><td>Dimensions</td><td>{d}</td></tr><tr><td>Pièce</td><td>unique</td></tr><tr><td>Prix</td><td>{p},00 €</td></tr></table>
<a class="go" href="#">{'Me prévenir' if r else 'Je la veux →'}</a></div>""" for i, (f, n, p, d, t, r) in enumerate(P))
    body = f"""<div class="w"><div class="bar"><span>Respire / céramique</span><span>Saint-Didier-au-Mont-d'Or</span><span>6 pièces disponibles</span></div>
<section class="hero"><h1>Pièces uniques, faites main.</h1><div class="t">{TAG}<br><br>Réservez en un clic : Yara vous recontacte.</div></section>
<section class="grid">{items}</section><footer><span>© Respire — Yara Blanc</span><span>@respire.ceramique</span></footer></div>"""
    return page("Quadrillage", css, body)


for name, fn in [("1-galerie", galerie), ("2-carnet", carnet), ("3-couleur", couleur), ("4-terre", terre), ("5-quadrillage", quadrillage)]:
    (OUT / f"{name}.html").write_text(fn())
    print("écrit", name)
