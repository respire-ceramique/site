"""Piste retenue (6 déc. 2026) : le quadrillage en tête, logo en grand,
fond crème uni (celui du moucheté, sans mouchetis), pastille ronde « réservée »
reprise de la piste 1, et un petit texte qui explique le fonctionnement.

Usage : python design/maquettes/build.py && python design/maquettes/retenue.py
Sortie : design/maquettes/6-retenue.html. Prix et dimensions : FICTIFS.
"""
from pathlib import Path

OUT = Path(__file__).parent
# build.py écrit les 5 pistes à l'import : on ne garde que ses briques
src = (OUT / "build.py").read_text().split("\nfor old in OUT.glob")[0]
b = {"__file__": str(OUT / "build.py")}
exec(compile(src, "build.py", "exec"), b)
BLEU, ROSE, INK, P, page, wobble, footer = (b[k] for k in ("BLEU", "ROSE", "INK", "P", "page", "wobble", "footer"))
CREME = "#f6f1e8"

W, H, s = 1400, 420, 50
lines = "".join(f'<path d="{wobble(W, 0, 28, 100 + k, amp=1.6)}" transform="translate(0 {k})"/>' for k in range(s // 2, H, s))
lines += "".join(f'<path d="{wobble(0, H, 10, 300 + k, vertical=True, amp=1.6)}" transform="translate({k} 0)"/>' for k in range(s // 2, W, s))
grid = f'<svg class="gr" viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g fill="none" stroke="{BLEU}" stroke-width="2.2" stroke-linecap="round" opacity=".5">{lines}</g></svg>'

css = f"""
body{{background:{CREME}}}
.top{{position:relative;height:420px;overflow:hidden;border-bottom:2px solid {BLEU}}}
.gr{{position:absolute;inset:0;width:100%;height:100%}}
.halo{{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);background:{CREME};border-radius:50%;padding:22px}}
.halo .logo{{width:280px;height:280px}}
.intro{{max-width:760px;padding:56px 0 64px}}
.intro h2{{font:500 30px/1.3 'Avenir Next';color:{BLEU};margin:0 0 18px}}
.intro p{{margin:0 0 26px;font-size:17px;color:#3d4260}}
.steps{{display:grid;grid-template-columns:repeat(3,1fr);gap:28px;margin:0;padding:0;list-style:none;counter-reset:s}}
.steps li{{counter-increment:s;font-size:15px;color:#555a72;line-height:1.5}}
.steps li:before{{content:counter(s);display:block;font-size:26px;font-weight:600;color:{BLEU};line-height:1;margin-bottom:8px}}
.steps b{{display:block;color:{INK};font-weight:600}}
.ph{{position:relative}}.ph img{{aspect-ratio:1/1;object-fit:cover;width:100%}}
.sticker{{position:absolute;right:-14px;top:-14px;width:88px;height:88px;border-radius:50%;background:{ROSE};color:{BLEU};
font-weight:600;font-size:14px;display:flex;align-items:center;justify-content:center;transform:rotate(-12deg)}}
@media(max-width:600px){{.top{{height:270px}}.halo{{padding:14px}}.halo .logo{{width:180px;height:180px}}
.intro{{padding:36px 0 40px}}.intro h2{{font-size:22px}}.intro p{{font-size:15px}}
.steps{{grid-template-columns:1fr;gap:16px}}.steps li{{display:grid;grid-template-columns:32px 1fr}}.steps li:before{{grid-row:span 2;font-size:22px}}
.sticker{{width:58px;height:58px;font-size:11px;right:-6px;top:-8px}}}}"""


def card(f, n, p, d, r):
    st = '<span class="sticker">réservée</span>' if r else ""
    link = '<a class="want off" href="#">Me prévenir</a>' if r else '<a class="want" href="#">Je la veux</a>'
    return f'<div class="it"><div class="ph"><img src="img/{f}.jpg" alt="">{st}</div><div class="name">{n}</div><div class="meta">{d} · {p} €</div>{link}</div>'


body = f"""<div class="top">{grid}<div class="halo"><img class="logo" src="img/logo.jpg" alt="Respire céramique"></div></div>
<div class="w"><section class="intro"><h2>Des céramiques faites à la main.<br>De la couleur, mais pas que.</h2>
<p>Chaque pièce est unique, façonnée par Yara à Saint-Didier-au-Mont-d'Or. Rien ne s'achète en ligne : le site sert à les découvrir et à réserver celle qui vous plaît.</p>
<ol class="steps"><li><b>Vous craquez</b>Cliquez sur « Je la veux » et laissez un moyen de vous joindre. La pièce est aussitôt réservée pour vous.</li>
<li><b>Je vous recontacte</b>Par e-mail ou par téléphone, très vite, pour répondre à vos questions.</li>
<li><b>On s'organise</b>On convient ensemble du paiement et du retrait. Déjà réservée ? « Me prévenir » et je vous écris si elle se libère.</li></ol></section>
<section class="grid">{"".join(card(*x) for x in P)}</section>{footer()}</div>"""

(OUT / "6-retenue.html").write_text(page("Respire – piste retenue", css, body))
print("écrit 6-retenue")
