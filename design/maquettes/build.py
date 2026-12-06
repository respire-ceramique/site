"""Génère 5 maquettes HTML pour Respire, version 2.

Brief : simple, sobre, coloré, avec un twist. Le logo est toujours affiché, tel quel.
Une même identité (rose et bleu du logo, une seule police, aucune ombre, aucun
dégradé, aucun bouton arrondi) ; chaque piste ne change qu'un détail, tiré de
l'univers de Yara.

Usage : python design/maquettes/build.py   puis   zsh design/maquettes/capture.sh
Photos : design/maquettes/img/ (hors git). Prix et dimensions : FICTIFS.
"""
import random
from pathlib import Path

OUT = Path(__file__).parent
BLEU, ROSE, INK = "#2442ce", "#ffbed6", "#1d2346"
GLAZE = ["#2442ce", "#e9b52c", "#a9c4a2", "#e8743b", "#1d2a6b", "#ffbed6"]
P = [  # fichier, nom, prix, dimensions, réservée
    ("vase", "Petit vase bleu constellation", 45, "H 14 cm", False),
    ("pichet", "Mini pichet bleu nuit", 38, "H 11 cm", False),
    ("bol", "Tout petit bol moucheté", 22, "Ø 9 cm", True),
    ("porte-savon", "Porte-savon quadrillé", 18, "12 × 9 cm", False),
    ("suspension", "Suspension peinte", 30, "Ø 11 cm", False),
    ("trio", "Trio émail paon", 85, "pichet H 22 cm", False),
]
TAG1 = "Des céramiques faites à la main."
TAG2 = "De la couleur, mais pas que."
INTRO = "Chaque pièce est unique. Un coup de cœur\u00a0? «\u00a0Je la veux\u00a0», et je vous recontacte."
LOGO = '<img class="logo" src="img/logo.jpg" alt="Respire céramique">'

BASE = f"""*{{box-sizing:border-box}}html,body{{margin:0}}img{{display:block;max-width:100%}}a{{color:inherit}}
body{{font:16px/1.6 'Avenir Next',sans-serif;color:{INK};background:#fff}}
.w{{max-width:1240px;margin:0 auto;padding:0 48px}}
.logo{{border-radius:50%}}
.nav{{display:flex;gap:28px;font-size:14px;color:{BLEU}}}.nav a{{text-decoration:none}}
.grid{{display:grid;grid-template-columns:repeat(3,1fr);gap:56px 40px}}
.name{{font-weight:600;color:{BLEU};font-size:17px;margin:14px 0 2px}}
.meta{{font-size:14px;color:#6a6f86}}
.want{{display:inline-block;margin-top:8px;font-size:15px;font-weight:600;color:{BLEU};text-decoration:none;border-bottom:2px solid {BLEU};padding-bottom:1px}}
.want.off{{color:#8a8fa5;border-color:#c9ccd8}}
footer{{display:flex;justify-content:space-between;align-items:center;font-size:14px;color:{BLEU};padding:40px 0 56px}}
footer img{{width:44px;height:44px;border-radius:50%}}
@media(max-width:600px){{.w{{padding:0 20px}}.grid{{grid-template-columns:1fr 1fr;gap:32px 16px}}.name{{font-size:15px}}.meta{{font-size:13px}}.nav{{display:none}}
footer{{flex-direction:column;gap:10px;text-align:center}}}}
"""


def page(title, css, body):
    return f"""<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>{title}</title>
<style>{BASE}{css}</style></head><body>{body}</body></html>"""


def wobble(w, h, n, seed, vertical=False, amp=2.2):
    """Trait « au pinceau » : une ligne légèrement irrégulière (chemin SVG)."""
    rnd = random.Random(seed)
    pts = [((rnd.uniform(-amp, amp), i / n * h) if vertical else (i / n * w, rnd.uniform(-amp, amp))) for i in range(n + 1)]
    return "M" + " L".join(f"{x:.1f} {y:.1f}" for x, y in pts)


def footer():
    return '<footer><img src="img/logo.jpg" alt=""><span>Par Yara, à Saint-Didier-au-Mont-d\'Or · @respire.ceramique</span></footer>'


def caption(n, p, d, r):
    return (f'<div class="name">{n}</div><div class="meta">{d} · {p} €</div>'
            f'<a class="want{" off" if r else ""}" href="#">{"Réservée · me prévenir" if r else "Je la veux"}</a>')


# 1 ------------------------------------------------------------ LE ROND
def rond():
    css = f"""
header{{text-align:center;padding:56px 0 24px}}header .logo{{width:132px;height:132px;margin:0 auto}}
.tag{{color:{BLEU};font-size:20px;font-weight:500;margin:22px 0 0;line-height:1.4}}
.intro{{max-width:560px;margin:36px auto 56px;text-align:center;color:#555a72}}
.ph{{position:relative}}.ph img{{aspect-ratio:1/1;object-fit:cover;width:100%;border-radius:50%}}
.it{{text-align:center}}
.sticker{{position:absolute;right:2%;top:2%;width:84px;height:84px;border-radius:50%;background:{ROSE};color:{BLEU};
font-weight:600;font-size:14px;display:flex;align-items:center;justify-content:center;transform:rotate(-12deg)}}
@media(max-width:600px){{header .logo{{width:104px;height:104px}}.tag{{font-size:17px}}.sticker{{width:56px;height:56px;font-size:11px}}}}"""
    items = "".join(f'<div class="it"><div class="ph"><img src="img/{f}.jpg" alt="">{"<span class=sticker>réservée</span>" if r else ""}</div>{caption(n,p,d,r)}</div>' for f, n, p, d, r in P)
    body = f"""<div class="w"><header>{LOGO}<p class="tag">{TAG1}<br>{TAG2}</p></header>
<p class="intro">{INTRO}</p><section class="grid">{items}</section>{footer()}</div>"""
    return page("Le rond", css, body)


# 2 ------------------------------------------------------------ MOUCHETÉ
def mouchete():
    stroke = wobble(330, 0, 14, 7, amp=2.5)
    css = f"""
body{{background-color:#f6f1e8;background-image:radial-gradient(circle at 20% 30%,#6b5a4a26 0 1px,transparent 1.6px),
radial-gradient(circle at 70% 80%,#6b5a4a1f 0 1.2px,transparent 1.8px),radial-gradient(circle at 45% 60%,#6b5a4a17 0 .8px,transparent 1.3px);
background-size:37px 41px,53px 47px,29px 31px}}
header{{display:flex;justify-content:space-between;align-items:center;padding:36px 0}}header .logo{{width:96px;height:96px}}
.hero{{padding:40px 0 64px;max-width:780px}}
.hero h1{{font:500 50px/1.15 'Avenir Next';color:{BLEU};margin:0;letter-spacing:-.01em}}
.u{{position:relative;white-space:nowrap}}.u svg{{position:absolute;left:-4px;bottom:-8px;width:calc(100% + 8px);height:14px;overflow:visible}}
.hero p{{color:#555a72;margin:28px 0 0;max-width:520px}}
.it img{{aspect-ratio:4/5;object-fit:cover;width:100%}}
@media(max-width:600px){{header .logo{{width:76px;height:76px}}.hero{{padding:8px 0 40px}}.hero h1{{font-size:31px}}}}"""
    items = "".join(f'<div class="it"><img src="img/{f}.jpg" alt="">{caption(n,p,d,r)}</div>' for f, n, p, d, r in P)
    body = f"""<div class="w"><header>{LOGO}<nav class="nav"><a href="#">Pièces</a><a href="#">L'atelier</a><a href="#">Contact</a></nav></header>
<section class="hero"><h1>{TAG1}<br>De la <span class="u">couleur<svg viewBox="0 -6 330 12" preserveAspectRatio="none"><path d="{stroke}" fill="none" stroke="{BLEU}" stroke-width="5" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg></span>, mais pas que.</h1>
<p>{INTRO}</p></section><section class="grid">{items}</section>{footer()}</div>"""
    return page("Moucheté", css, body)


# 3 ------------------------------------------------------------ LE LISERÉ
def lisere():
    css = f"""
.band{{background:{ROSE}}}.band .w{{display:flex;align-items:center;gap:36px;padding-top:28px;padding-bottom:28px}}
.band .logo{{width:150px;height:150px}}
.band p{{margin:0;color:{BLEU};font-size:22px;font-weight:500;line-height:1.35}}
.intro{{color:#555a72;margin:48px 0 40px;max-width:560px}}
.it img{{aspect-ratio:1/1;object-fit:cover;width:100%}}
.rim{{height:8px}}
@media(max-width:600px){{.band .w{{gap:18px}}.band .logo{{width:92px;height:92px}}.band p{{font-size:16px}}.rim{{height:6px}}}}"""
    items = "".join(f'<div class="it"><img src="img/{f}.jpg" alt=""><div class="rim" style="background:{GLAZE[i % 5]}"></div>{caption(n,p,d,r)}</div>' for i, (f, n, p, d, r) in enumerate(P))
    body = f"""<div class="band"><div class="w">{LOGO}<p>{TAG1}<br>{TAG2}</p></div></div>
<div class="w"><p class="intro">{INTRO}</p><section class="grid">{items}</section>{footer()}</div>"""
    return page("Le liseré", css, body)


# 4 ------------------------------------------------------------ L'ÉTIQUETTE
def etiquette():
    css = f"""
header{{display:flex;align-items:center;gap:28px;padding:40px 0 8px}}header .logo{{width:110px;height:110px}}
header p{{margin:0;color:{BLEU};font-size:18px;font-weight:500;line-height:1.4}}
.intro{{color:#555a72;margin:36px 0 48px;max-width:560px}}
.ph{{position:relative}}.ph img{{aspect-ratio:4/5;object-fit:cover;width:100%}}
.tag{{position:absolute;left:14px;bottom:18px;background:{ROSE};color:{BLEU};font-weight:600;font-size:16px;
padding:7px 14px 7px 26px;transform:rotate(-4deg);clip-path:polygon(12px 0,100% 0,100% 100%,12px 100%,0 50%)}}
.tag:before{{content:"";position:absolute;left:12px;top:50%;width:6px;height:6px;margin-top:-3px;border-radius:50%;background:#fff}}
.tag.res{{background:#fff;color:#8a8fa5}}
.it .meta{{margin-top:2px}}
@media(max-width:600px){{header{{gap:16px}}header .logo{{width:84px;height:84px}}header p{{font-size:15px}}.tag{{font-size:13px;left:8px;bottom:10px}}}}"""
    items = "".join(f'<div class="it"><div class="ph"><img src="img/{f}.jpg" alt=""><span class="tag{" res" if r else ""}">{"réservée" if r else f"{p} €"}</span></div>'
                    f'<div class="name">{n}</div><div class="meta">{d}</div><a class="want{" off" if r else ""}" href="#">{"Me prévenir" if r else "Je la veux"}</a></div>' for f, n, p, d, r in P)
    body = f"""<div class="w"><header>{LOGO}<p>{TAG1}<br>{TAG2}</p></header><p class="intro">{INTRO}</p>
<section class="grid">{items}</section>{footer()}</div>"""
    return page("L'étiquette", css, body)


# 5 ------------------------------------------------------------ LE QUADRILLAGE
def quadrillage():
    W, H, s = 1400, 300, 50
    lines = "".join(f'<path d="{wobble(W, 0, 28, 100 + k, amp=1.6)}" transform="translate(0 {k})"/>' for k in range(s // 2, H, s))
    lines += "".join(f'<path d="{wobble(0, H, 8, 300 + k, vertical=True, amp=1.6)}" transform="translate({k} 0)"/>' for k in range(s // 2, W, s))
    grid = f'<svg class="gr" viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMid slice"><g fill="none" stroke="{BLEU}" stroke-width="2.2" stroke-linecap="round" opacity=".55">{lines}</g></svg>'
    css = f"""
.top{{position:relative;height:300px;overflow:hidden;background:#fbf9f4}}
.gr{{position:absolute;inset:0;width:100%;height:100%}}
.top .logo{{position:absolute;left:50%;top:50%;width:160px;height:160px;margin:-80px 0 0 -80px}}
.head{{display:flex;justify-content:space-between;align-items:baseline;gap:40px;padding:40px 0 44px;border-bottom:2px solid {BLEU};margin-bottom:48px}}
.head p{{margin:0;color:{BLEU};font-size:22px;font-weight:500;line-height:1.35}}.head span{{color:#555a72;max-width:380px;font-size:15px}}
.it img{{aspect-ratio:1/1;object-fit:cover;width:100%}}
@media(max-width:600px){{.top{{height:190px}}.top .logo{{width:110px;height:110px;margin:-55px 0 0 -55px}}.head{{display:block}}.head p{{font-size:18px;margin-bottom:12px}}.head span{{display:block}}}}"""
    items = "".join(f'<div class="it"><img src="img/{f}.jpg" alt="">{caption(n,p,d,r)}</div>' for f, n, p, d, r in P)
    body = f"""<div class="top">{grid}{LOGO}</div><div class="w"><div class="head"><p>{TAG1}<br>{TAG2}</p><span>{INTRO}</span></div>
<section class="grid">{items}</section>{footer()}</div>"""
    return page("Le quadrillage", css, body)


for old in OUT.glob("[1-5]-*.html"):
    old.unlink()
for name, fn in [("1-rond", rond), ("2-mouchete", mouchete), ("3-lisere", lisere), ("4-etiquette", etiquette), ("5-quadrillage", quadrillage)]:
    (OUT / f"{name}.html").write_text(fn())
    print("écrit", name)
