"""Codifica in MP4 H.264 i fotogrammi già composti sul grigio (scripts/video-etichetta-componi.py).

    Blender -b --factory-startup --python assets-src/blender/video-codifica.py
    MP4=/percorso/anteprima.mp4 Blender -b ...     (altro file di uscita, es. per un'anteprima)

Usa il sequencer con view transform Standard, così i colori dei PNG passano senza cambiare; prova la qualità
da MEDIUM in giù finché il file sta sotto i 2 MB. 24 fps, un fotogramma chiave al secondo, niente audio.
"""
import os, json, bpy

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "video-out", "rgb")
OUT = os.environ.get("MP4") or os.path.join(HERE, "..", "..", "public", "renders", "video-etichetta.mp4")
LIMITE = 2_000_000
QUALITA = ("MEDIUM", "LOW", "VERYLOW", "LOWEST")


def prepara():
    sc = bpy.context.scene
    nomi = sorted(f for f in os.listdir(SRC) if f.endswith(".png"))
    img = bpy.data.images.load(os.path.join(SRC, nomi[0]))
    w, h = img.size
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = w, h, 100
    sc.render.fps = 24
    sc.frame_start, sc.frame_end = 1, len(nomi)
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "None"
    sc.view_settings.exposure = 0.0
    sc.view_settings.gamma = 1.0
    sc.sequencer_colorspace_settings.name = "sRGB"
    ed = sc.sequence_editor_create()
    strips = ed.strips if hasattr(ed, "strips") else ed.sequences
    st = strips.new_image("fotogrammi", os.path.join(SRC, nomi[0]), channel=1, frame_start=1)
    for n in nomi[1:]:
        st.elements.append(n)
    sc.render.use_sequencer = True
    sc.render.use_compositing = False
    ims = sc.render.image_settings
    if hasattr(ims, "media_type"):
        ims.media_type = "VIDEO"
    ims.file_format = "FFMPEG"
    ff = sc.render.ffmpeg
    ff.format = "MPEG4"
    ff.codec = "H264"
    ff.gopsize = 24
    ff.ffmpeg_preset = "BEST"
    ff.audio_codec = "NONE"
    return sc, len(nomi)


def main():
    sc, n = prepara()
    for q in QUALITA:
        sc.render.ffmpeg.constant_rate_factor = q
        sc.render.filepath = OUT
        if os.path.exists(OUT):
            os.remove(OUT)
        bpy.ops.render.render(animation=True)
        dim = os.path.getsize(OUT)
        print("CODIFICA %s: %d fotogrammi, %.2f MB" % (q, n, dim / 1e6))
        if dim < LIMITE:
            break
    else:
        raise SystemExit("MP4 sopra i 2 MB anche a LOWEST")
    if not os.environ.get("MP4"):
        with open(OUT + ".json", "w") as f:
            json.dump({"origin": "rendered with Blender 5.3 from assets-src/blender/video-etichetta.py, "
                       "composited by scripts/video-etichetta-componi.py, encoded by video-codifica.py (H.264 %s)" % q,
                       "generator": "procedural",
                       "object": "Piazzale label sticking onto a rear shock absorber, a front door and an alloy wheel on a warehouse shelf that then fills with labelled spare parts"},
                      f, indent=2)
    print("SCRITTO", OUT)


main()
