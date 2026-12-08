"""Prepara i render 3D per i post: ritaglia il pezzo con un margine e sfuma l'ombra verso i bordi,
così sul fondo chiaro dei post non resta il quadrato del render.

Foto ferma:  python3 scripts/social/ritaglia.py foto <render.png> <uscita.png>
Reel:        python3 scripts/social/ritaglia.py reel <cartella-fotogrammi> <sfondo-1080x1920.png> <cartella-uscita> <y-centro> <larghezza>
             (compone ogni fotogramma sullo sfondo; poi giro3d.py «monta» ne fa l'MP4)
"""
import os
import sys

import numpy as np
from PIL import Image


def scatola(alpha, soglia=128):
    ys, xs = np.where(alpha > soglia)
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1


def margini(box, w, h):
    x0, y0, x1, y1 = box
    bw, bh = x1 - x0, y1 - y0
    m = int(max(bw, bh) * 0.10)
    return max(0, x0 - m), max(0, y0 - m // 2), min(w, x1 + m), min(h, y1 + int(m * 1.4))


def sfuma(im, larghezza):
    """Moltiplica l'alfa per una rampa morbida che va a zero sui quattro bordi."""
    a = np.asarray(im).astype(np.float32)
    h, w = a.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    d = np.minimum.reduce([xx, w - 1 - xx, yy, h - 1 - yy]) / max(1.0, larghezza)
    t = np.clip(d, 0, 1)
    t = t * t * (3 - 2 * t)
    ombra = a[..., 3] < 250  # il pezzo è opaco: si sfuma solo l'ombra
    a[..., 3] = np.where(ombra, a[..., 3] * t, a[..., 3])
    return Image.fromarray(a.astype(np.uint8), "RGBA")


def allarga(im):
    """Bordo trasparente attorno al render, così il margine c'è anche se il pezzo tocca il bordo."""
    im = sfuma(im, im.width * 0.06)
    m = im.width // 8
    out = Image.new("RGBA", (im.width + 2 * m, im.height + 2 * m), (0, 0, 0, 0))
    out.paste(im, (m, m))
    return out


def ellisse(im):
    """L'ombra si spegne a ellisse attorno al centro del ritaglio: niente bordi dritti."""
    a = np.asarray(im).astype(np.float32)
    h, w = a.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    r = np.sqrt(((xx - w / 2) / (w / 2)) ** 2 + ((yy - h / 2) / (h / 2)) ** 2)
    t = np.clip((1.0 - r) / 0.45, 0, 1)
    t = t * t * (3 - 2 * t)
    ombra = a[..., 3] < 250
    a[..., 3] = np.where(ombra, a[..., 3] * t, a[..., 3])
    return Image.fromarray(a.astype(np.uint8), "RGBA")


def prepara(im, box):
    return ellisse(im.crop(box))


def foto(src, out):
    im = allarga(Image.open(src).convert("RGBA"))
    box = margini(scatola(np.asarray(im)[..., 3]), *im.size)
    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    prepara(im, box).save(out)
    print("ok", out, box)


def reel(cartella, sfondo, uscita, y_centro, larghezza):
    files = sorted(f for f in os.listdir(cartella) if f.endswith(".png"))
    ims = [allarga(Image.open(os.path.join(cartella, f)).convert("RGBA")) for f in files]
    # stesso ritaglio per tutti i fotogrammi, se no il pezzo salta
    boxes = [scatola(np.asarray(i)[..., 3]) for i in ims]
    box = margini((min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes)), *ims[0].size)
    bg = Image.open(sfondo).convert("RGBA")
    os.makedirs(uscita, exist_ok=True)
    for f, im in zip(files, ims):
        p = prepara(im, box)
        s = larghezza / p.width
        p = p.resize((larghezza, round(p.height * s)), Image.LANCZOS)
        fr = bg.copy()
        fr.alpha_composite(p, ((bg.width - p.width) // 2, y_centro - p.height // 2))
        fr.convert("RGB").save(os.path.join(uscita, f))
    print("ok", len(files), "fotogrammi in", uscita, "ritaglio", box)


if __name__ == "__main__":
    a = sys.argv[1:]
    if a[:1] == ["foto"] and len(a) == 3:
        foto(a[1], a[2])
    elif a[:1] == ["reel"] and len(a) == 6:
        reel(a[1], a[2], a[3], int(a[4]), int(a[5]))
    else:
        raise SystemExit(__doc__)
