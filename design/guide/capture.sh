#!/bin/zsh
# Capture les écrans du guide (simulateur lancé, après node dev/guide_scenario.js)
cd "$(dirname "$0")/../.."
E=design/guide/ecrans; C="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
P=${TMPDIR:-/tmp}/respire-chrome
shot(){ "$C" --headless=new --disable-gpu --hide-scrollbars --user-data-dir=$P --force-device-scale-factor=2 --window-size=$2 --virtual-time-budget=5000 --screenshot="$PWD/$E/$1.png" "$3" >/dev/null 2>&1; }
url(){ python3 -c "import json;print(json.load(open('$E/urls.json'))['$1'])"; }
for m in mail-validation mail-reservation mail-rappel; do shot $m 720,1500 "file://$PWD/$E/$m.html"; done
shot corriger 640,1300 "$(url corriger)"
shot publier 640,500 "$(url publier)"
shot vendue 640,500 "$(url vendue)"
shot annuler 640,500 "$(url annuler)"
shot site 1280,1500 "http://localhost:8787/"
for mode in want notify; do
  if [ $mode = want ]; then BTN="Je la veux"; FILL="var f=d.getElementById('want-form');f.prenom.value='Léa';f.contact.value='lea@exemple.fr';f.message.value='Je peux passer samedi ?';"; else BTN="Me prévenir"; FILL=""; fi
  cat > site/_g.html <<EOF
<!DOCTYPE html><html><body style="margin:0"><iframe id="f" src="/" style="width:390px;height:844px;border:0"></iframe>
<script>document.getElementById('f').onload=function(){var d=this.contentDocument;setTimeout(function(){var b=[].slice.call(d.querySelectorAll('.piece .btn')).find(function(x){return /$BTN/.test(x.textContent)});b.click();$FILL},1500)}</script></body></html>
EOF
  shot site-$mode 390,844 "http://localhost:8787/_g.html"
done
rm -f site/_g.html
.venv/bin/python -I - <<'EOF'
from PIL import Image, ImageChops
E='design/guide/ecrans/'
for n in ['mail-validation','mail-reservation','mail-rappel','corriger','publier','vendue','annuler']:
    im=Image.open(E+n+'.png').convert('RGB'); bg=Image.new('RGB',im.size,im.getpixel((im.width-3,im.height-3)))
    bb=ImageChops.difference(im,bg).getbbox()
    if bb: im=im.crop((0,0,im.width,min(im.height,bb[3]+40)))
    im.save(E+n+'.png')
print('captures ok')
EOF
