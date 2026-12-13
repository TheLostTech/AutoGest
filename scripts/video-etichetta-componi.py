"""Prepara i fotogrammi del video dell'apertura per la codifica, con poster e immagine ferma.

    python3 scripts/video-etichetta-componi.py              (poi Blender ... video-codifica.py)
    python3 scripts/video-etichetta-componi.py --anteprima  (solo i fotogrammi, niente file in public/)

Legge assets-src/blender/video-out/f_####.png (da video-etichetta.py) e scrive video-out/rgb/f_####.png. Senza
--anteprima scrive anche public/renders/video-etichetta.webp (poster, primo fotogramma) e video-etichetta-ferma.webp
(l'ultimo fotogramma, lo scaffale pieno: il video si ferma lì, e chi ha le animazioni ridotte vede solo questo).
"""
import os, sys
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
SRC = os.path.join(ROOT, "assets-src", "blender", "video-out")
DST = os.path.join(SRC, "rgb")
PUB = os.path.join(ROOT, "public", "renders")


def main():
    anteprima = "--anteprima" in sys.argv
    os.makedirs(DST, exist_ok=True)
    nomi = sorted(f for f in os.listdir(SRC) if f.startswith("f_") and f.endswith(".png"))
    if not nomi:
        sys.exit("nessun fotogramma in " + SRC)
    for nome in nomi:
        Image.open(os.path.join(SRC, nome)).convert("RGB").save(os.path.join(DST, nome), compress_level=1)
    print("%d fotogrammi in %s" % (len(nomi), DST))
    if anteprima:
        return
    for sorgente, nome in ((nomi[0], "video-etichetta.webp"), (nomi[-1], "video-etichetta-ferma.webp")):
        Image.open(os.path.join(DST, sorgente)).save(os.path.join(PUB, nome), "WEBP", quality=82, method=6)
        print("scritto", os.path.join(PUB, nome))


if __name__ == "__main__":
    main()
