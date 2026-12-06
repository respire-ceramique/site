#!/bin/zsh
# Capture ordinateur (1440) et téléphone (390, dans un cadre) de chaque maquette
cd "$(dirname "$0")/../.."
C="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"; P=${TMPDIR:-/tmp}/respire-chrome; M=design/maquettes; O=design/captures
for f in $M/[1-5]-*.html; do n=$(basename $f .html)
  "$C" --headless=new --disable-gpu --hide-scrollbars --user-data-dir=$P --force-device-scale-factor=1 --window-size=1440,2400 --screenshot="$PWD/$O/$n-desktop.png" "file://$PWD/$f" >/dev/null 2>&1
  printf '<!DOCTYPE html><html><body style="margin:0"><iframe src="%s.html" style="width:390px;height:2600px;border:0;display:block"></iframe></body></html>' $n > $M/_m.html
  "$C" --headless=new --disable-gpu --hide-scrollbars --user-data-dir=$P --force-device-scale-factor=2 --window-size=600,2600 --virtual-time-budget=4000 --screenshot="$PWD/$O/$n-mobile.png" "file://$PWD/$M/_m.html" >/dev/null 2>&1
done; rm -f $M/_m.html
.venv/bin/python -I - <<'PY'
from PIL import Image, ImageChops
import glob
for f in sorted(glob.glob('design/captures/*.png')):
    im=Image.open(f).convert('RGB')
    if f.endswith('-mobile.png'): im=im.crop((0,0,780,im.height))
    w,h=im.size; ref=im.getpixel((w//2,h-2)); y=h-1
    while y>300:
        row=im.crop((0,y,w,y+1)); d=ImageChops.difference(row,Image.new('RGB',(w,1),ref)).getextrema()
        if max(c[1] for c in d)>40: break
        y-=4
    im.crop((0,0,w,min(h,y+24))).save(f)
print('ok')
PY
