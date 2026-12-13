"""Mette i fotogrammi del video dell'apertura sul grigio della pagina e prepara poster e immagine ferma.

    python3 scripts/video-etichetta-componi.py              (poi Blender ... video-codifica.py)
    python3 scripts/video-etichetta-componi.py --anteprima  (solo i fotogrammi, niente file in public/)

Legge assets-src/blender/video-out/f_####.png (RGBA, da video-etichetta.py), scrive video-out/rgb/f_####.png
composti su #eef0ee (--ground del sito) e, senza --anteprima, public/renders/video-etichetta.webp (poster,
fotogramma 1) e video-etichetta-ferma.webp (fotogramma 52: etichetta incollata sull'ammortizzatore).
"""
import os, sys
from PIL import Image

FONDO = (238, 240, 238)          # --ground #eef0ee
POSTER, FERMA = 1, 52
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
SRC = os.path.join(ROOT, "assets-src", "blender", "video-out")
DST = os.path.join(SRC, "rgb")
PUB = os.path.join(ROOT, "public", "renders")


RUMORE = 8                       # alpha sotto questa soglia = rumore dello shadow catcher, non ombra


def componi(path):
    im = Image.open(path).convert("RGBA")
    # toglie il velo di rumore del catcher senza scalini: alpha 0..RUMORE -> 0, poi lineare fino a 255
    a = im.getchannel("A").point(lambda v: max(0, round((v - RUMORE) * 255 / (255 - RUMORE))))
    im.putalpha(a)
    fondo = Image.new("RGBA", im.size, FONDO + (255,))
    fondo.alpha_composite(im)
    return fondo.convert("RGB")


def main():
    anteprima = "--anteprima" in sys.argv
    os.makedirs(DST, exist_ok=True)
    nomi = sorted(f for f in os.listdir(SRC) if f.startswith("f_") and f.endswith(".png"))
    if not nomi:
        sys.exit("nessun fotogramma in " + SRC)
    for n in nomi:
        rgb = componi(os.path.join(SRC, n))
        # il primo e l'ultimo fotogramma sono la scena vuota (il loop si chiude lì): grigio pieno, salvo
        # qualche pixel isolato del denoiser sui bordi (lì la pagina sfuma il video)
        if n in (nomi[0], nomi[-1]):
            pieni = dict((c, k) for k, c in rgb.getcolors(rgb.width * rgb.height)).get(FONDO, 0)
            if rgb.width * rgb.height - pieni > rgb.width * rgb.height // 2000:
                sys.exit("%s: la scena vuota non è grigio %s (%d pixel diversi)" % (n, FONDO, rgb.width * rgb.height - pieni))
        rgb.save(os.path.join(DST, n), compress_level=1)
    print("%d fotogrammi composti su %s in %s" % (len(nomi), FONDO, DST))
    if anteprima:
        return
    for numero, nome in ((POSTER, "video-etichetta.webp"), (FERMA, "video-etichetta-ferma.webp")):
        Image.open(os.path.join(DST, "f_%04d.png" % numero)).save(os.path.join(PUB, nome), "WEBP", quality=82, method=6)
        print("scritto", os.path.join(PUB, nome))


if __name__ == "__main__":
    main()
