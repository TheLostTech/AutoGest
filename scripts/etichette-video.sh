#!/bin/sh
# Fotografa le etichette dei pezzi del video dell'apertura dal componente vero del sito (EtichettaStampata),
# a 2× e su fondo trasparente, per le texture di assets-src/blender/video-etichetta.py.
#
#   PORTA=3245 sh scripts/etichette-video.sh      (con next dev acceso su quella porta)
set -e
cd "$(dirname "$0")/.."
PORTA="${PORTA:-3000}"
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
OUT=assets-src/blender/etichette
mkdir -p "$OUT"
TMP=$(mktemp -d)
for P in ammortizzatore-post porta cerchio; do
  "$CHROME" --headless --disable-gpu --hide-scrollbars --force-device-scale-factor=2 \
    --default-background-color=00000000 --virtual-time-budget=4000 --window-size=500,320 \
    --user-data-dir="$TMP/profilo" --screenshot="$OUT/$P.png" \
    "http://localhost:$PORTA/gestionale-autodemolizioni/etichetta-video/$P" 2>/dev/null
  # Ritaglia sull'etichetta: tiene solo i pixel non trasparenti
  python3 -c "
from PIL import Image; import sys
im = Image.open(sys.argv[1]).convert('RGBA'); b = im.getchannel('A').getbbox()
im.crop(b).save(sys.argv[1]); print(sys.argv[1], im.crop(b).size)" "$OUT/$P.png"
done
rm -rf "$TMP"
