#!/bin/zsh
# Capture les écrans du guide (simulateur lancé, après node dev/guide_scenario.js)
cd "$(dirname "$0")/../.."
E=design/guide/ecrans; C="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
P=${TMPDIR:-/tmp}/respire-chrome
shot(){ "$C" --headless=new --disable-gpu --hide-scrollbars --user-data-dir=$P --force-device-scale-factor=2 --window-size=$2 --virtual-time-budget=${VTB:-5000} --screenshot="$PWD/$E/$1.png" "$3" >/dev/null 2>&1; }
url(){ python3 -c "import json;print(json.load(open('$E/urls.json'))['$1'])"; }
for m in mail-validation mail-reservation mail-rappel; do shot $m 720,1500 "file://$PWD/$E/$m.html"; done
shot corriger 640,1300 "$(url corriger)"
shot publier 640,500 "$(url publier)"
shot vendue 640,500 "$(url vendue)"
shot annuler 640,500 "$(url annuler)"
shot site 1280,1500 "http://localhost:8787/"
for mode in want notify; do
  if [ $mode = want ]; then BTN="Je l[ae] veux"; FILL="var f=d.getElementById('want-form');f.prenom.value='Léa';f.contact.value='lea@exemple.fr';f.message.value='Je peux passer samedi ?';"; else BTN="Me prévenir"; FILL=""; fi
  cat > site/_g.html <<EOF
<!DOCTYPE html><html><body style="margin:0"><iframe id="f" src="/" style="width:390px;height:844px;border:0"></iframe>
<script>document.getElementById('f').onload=function(){var d=this.contentDocument;setTimeout(function(){var b=[].slice.call(d.querySelectorAll('.piece .btn')).find(function(x){return /$BTN/.test(x.textContent)});b.click();$FILL},1500)}</script></body></html>
EOF
  shot site-$mode 390,844 "http://localhost:8787/_g.html"
done
shot backoffice 1100,1150 "$(url admin)"
shot backoffice-todo 1100,1000 "$(url admin)&v=todo"
shot backoffice-postit 1100,1100 "$(url admin)&v=postit"
VTB=9000 shot backoffice-stats 1100,1500 "$(url admin)&v=stats"
VTB=9000 shot backoffice-comptes 1100,1250 "$(url admin)&v=comptes"
# panneaux « Partager · Instagram » et « Annoncer la fournée »
for m in insta fournee; do
  if [ $m = insta ]; then GO="d.querySelector('[data-view=pieces]').click();setTimeout(function(){[].slice.call(d.querySelectorAll('button')).filter(function(x){return /En ligne/.test(x.textContent)})[0].click();setTimeout(function(){d.querySelectorAll('[data-insta]')[1].click()},800)},800)"; else GO="d.querySelector('[data-fournee]').click()"; fi
  cat > site/_g.html <<EOF
<!DOCTYPE html><html><body style="margin:0"><iframe id="f" src="$(url admin)" style="width:1100px;height:1300px;border:0"></iframe>
<script>document.getElementById('f').onload=function(){var d=this.contentDocument;setTimeout(function(){$GO},3000)}</script></body></html>
EOF
  VTB=12000 shot backoffice-$m 1100,1300 "http://localhost:8787/_g.html"
done
# téléphone : dans un cadre de 390 px (Chrome sans écran refuse une fenêtre aussi étroite)
for m in "mobile:" "mobile-pieces:&v=enligne"; do
  echo '<!DOCTYPE html><html><body style="margin:0"><iframe src="'"$(url admin)${m#*:}"'" style="width:390px;height:844px;border:0"></iframe></body></html>' > site/_g.html
  VTB=8000 shot backoffice-${m%%:*} 390,844 "http://localhost:8787/_g.html"
done
# panneau « Ajouter une pièce » rempli depuis le faux Google Photos du simulateur
cat > site/_g.html <<EOF
<!DOCTYPE html><html><body style="margin:0"><iframe id="f" src="$(url admin)" style="width:1100px;height:1300px;border:0"></iframe>
<script>document.getElementById('f').onload=function(){var d=this.contentDocument;setTimeout(function(){d.getElementById('add').click();
var f=d.getElementById('pf');f.nom.value='Vase bleu nuit';f.type.value='vase';f.prix.value='19';f.hauteur_cm.value='10,5';f.diametre_cm.value='9,5';
d.getElementById('gphotos').click();},1500)}</script></body></html>
EOF
VTB=20000 shot backoffice-ajout 1100,1450 "http://localhost:8787/_g.html"
# onglet Mails (code 1234 du simulateur), sans animation
U=$(python3 -c "import json;print(json.load(open('$E/urls.json'))['admin'])")
for mode in liste lire; do
  if [ $mode = lire ]; then OUV="setTimeout(function(){d.querySelector('[data-mail=\"3\"]').click()},2500);"; else OUV=""; fi
  cat > site/_g.html <<EOF
<!DOCTYPE html><html><body style="margin:0"><iframe id="f" src="$U&v=mails" style="width:1100px;height:1000px;border:0"></iframe>
<script>document.getElementById('f').onload=function(){var d=this.contentDocument;var st=d.createElement('style');st.textContent='*{transition:none!important;animation:none!important}';d.head.appendChild(st);setTimeout(function(){var c=d.getElementById('mcode');if(c){c.value='1234';d.getElementById('mcodef').querySelector('button').click();}$OUV},1500)}</script></body></html>
EOF
  VTB=12000 shot backoffice-mails-$mode 1100,1000 "http://localhost:8787/_g.html"
done
rm -f site/_g.html
.venv/bin/python -I - <<'EOF'
from PIL import Image, ImageChops
E='design/guide/ecrans/'
for n in ['mail-validation','mail-reservation','mail-rappel','corriger','publier','vendue','annuler','backoffice']:
    im=Image.open(E+n+'.png').convert('RGB'); bg=Image.new('RGB',im.size,im.getpixel((im.width-3,im.height-3)))
    bb=ImageChops.difference(im,bg).getbbox()
    if bb: im=im.crop((0,0,im.width,min(im.height,bb[3]+40)))
    im.save(E+n+'.png')
im=Image.open(E+'backoffice.png'); im.crop((0,0,im.width,min(im.height,1300))).save(E+'backoffice.png')
for n,h in [('backoffice-todo',1400),('backoffice-postit',1440)]:  # sans le menu, pour tenir côte à côte
    im=Image.open(E+n+'.png'); im.crop((540,0,im.width,min(im.height,h))).save(E+n+'.png')
im=Image.open(E+'backoffice-ajout.png'); im.crop((1160,0,im.width,2110)).save(E+'backoffice-ajout.png')
im=Image.open(E+'backoffice-mails-liste.png'); im.crop((540,0,im.width,1120)).save(E+'backoffice-mails-liste.png')
im=Image.open(E+'backoffice-mails-lire.png'); im.crop((1160,0,im.width,800)).save(E+'backoffice-mails-lire.png')
print('captures ok')
EOF
