"""Ricambi in 3D per i social di MioPiazzale: foto ferma ad alta risoluzione e giro a 360° per i reel.

Riusa i modelli procedurali del catalogo (assets-src/blender/<pezzo>.py, funzione build()) senza toccarli
e senza scrivere in public/renders: tutto finisce nella cartella indicata.

Foto ferma (PNG trasparente):
  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python scripts/social/giro3d.py -- \
      foto faro social/piano/3d/faro.png 1600 256
Giro a 360° (un PNG trasparente per fotogramma, il primo e l'ultimo si chiudono ad anello):
  ... -- giro faro <cartella-fotogrammi> 1080 120 48
Montaggio del reel: prima python3 scripts/social/ritaglia.py reel ... compone i fotogrammi sullo sfondo 1080×1920,
poi l'encoder interno di Blender ne fa un MP4 H.264 a 30 fps (ffmpeg non serve):
  ... -- monta <cartella-fotogrammi-composti> <uscita.mp4> [giri]
"""
import sys, os, math, importlib.util

sys.dont_write_bytecode = True  # niente __pycache__ dentro assets-src
RADICE = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
MODELLI = os.path.join(RADICE, "assets-src", "blender")
sys.path.insert(0, MODELLI)

import bpy
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view
import common as C

# Inquadratura di ogni pezzo: angolo e riempimento come nei render del catalogo
VISTE = {
    "faro": dict(az=34, el=17, lens=70, fill=0.80),
    "alternatore": dict(az=35, el=20, lens=60, fill=0.78),
    "cerchio": dict(az=30, el=12, lens=60, fill=0.80),
    "motorino": dict(az=35, el=20, lens=60, fill=0.78),
    "specchietto": dict(az=35, el=18, lens=60, fill=0.78),
}


def carica(pezzo):
    spec = importlib.util.spec_from_file_location("parte_" + pezzo.replace("-", "_"), os.path.join(MODELLI, pezzo + ".py"))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    C.clear()
    return mod.build()


def prepara(pezzo, res, samples, giro):
    """Luci e camera come C.shoot; per il giro l'inquadratura tiene conto di tutte le rotazioni."""
    objs = carica(pezzo)
    v = VISTE.get(pezzo, dict(az=35, el=20, lens=60, fill=0.78))
    sc = bpy.context.scene
    C.setup_render(res, res, samples)
    C.setup_world(0.35)
    pts = C._points(objs, maxn=20000)
    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    Cn = (mn + mx) / 2
    # perno al centro del pezzo: tutti gli oggetti figli di un vuoto che ruota su Z
    perno = C.link(bpy.data.objects.new("Perno", None))
    perno.location = Cn
    bpy.context.view_layer.update()
    for o in objs:
        mw = o.matrix_world.copy()
        o.parent = perno
        o.matrix_world = mw
    if giro:
        tutti = []
        for k in range(12):
            R = Matrix.Translation(Cn) @ Matrix.Rotation(math.tau * k / 12, 4, "Z") @ Matrix.Translation(-Cn)
            tutti += [R @ p for p in pts]
        pts = tutti
        mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
        mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    Rr = (mx - mn).length / 2
    bpy.ops.mesh.primitive_plane_add(size=Rr * 40, location=(Cn.x, Cn.y, mn.z))
    pl = bpy.context.active_object
    pl.name = "ShadowCatcher"
    pl.is_shadow_catcher = True
    E = 290.0 * Rr * Rr
    C._area("Key", Cn + Rr * Vector((-2.4, -2.6, 3.4)), Cn, 3.6 * Rr, E)
    C._area("Fill", Cn + Rr * Vector((3.4, -2.2, 1.2)), Cn, 4.2 * Rr, E * 0.38)
    C._area("Top", Cn + Rr * Vector((0.4, 0.8, 4.6)), Cn, 5.0 * Rr, E * 0.55)
    C._area("Rim", Cn + Rr * Vector((1.8, 3.6, 2.0)), Cn, 3.0 * Rr, E * 0.55)
    C._area("Front", Cn + Rr * Vector((0.2, -4.6, 0.6)), Cn, 3.0 * Rr, E * 0.18, size_y=1.2 * Rr)
    cd = bpy.data.cameras.new("Cam")
    cd.lens = v["lens"]
    cam = C.link(bpy.data.objects.new("Cam", cd))
    sc.camera = cam
    a, e = math.radians(v["az"]), math.radians(v["el"])
    d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    dist = Rr / math.tan(math.atan(18.0 / v["lens"])) / v["fill"]
    for _ in range(8):
        cam.location = Cn + d * dist
        C._look(cam, Cn)
        bpy.context.view_layer.update()
        ndc = [world_to_camera_view(sc, cam, p) for p in pts]
        xs, ys = [p.x for p in ndc], [p.y for p in ndc]
        s = max((max(xs) - min(xs)) / v["fill"], (max(ys) - min(ys)) / v["fill"])
        cd.shift_x += ((max(xs) + min(xs)) / 2 - 0.5)
        cd.shift_y += ((max(ys) + min(ys)) / 2 - 0.5)
        dist *= s
    cam.location = Cn + d * dist
    C._look(cam, Cn)
    return perno


def foto(pezzo, uscita, res=1600, samples=256):
    prepara(pezzo, res, samples, giro=False)
    sc = bpy.context.scene
    sc.render.filepath = os.path.abspath(uscita)
    os.makedirs(os.path.dirname(sc.render.filepath), exist_ok=True)
    bpy.ops.render.render(write_still=True)
    print("FOTO", sc.render.filepath)


def giro(pezzo, cartella, res=1080, fotogrammi=120, samples=48):
    perno = prepara(pezzo, res, samples, giro=True)
    sc = bpy.context.scene
    cartella = os.path.abspath(cartella)
    os.makedirs(cartella, exist_ok=True)
    for f in range(fotogrammi):
        perno.rotation_euler = (0, 0, math.tau * f / fotogrammi)
        sc.render.filepath = os.path.join(cartella, "%04d.png" % f)
        if os.path.exists(sc.render.filepath):
            continue  # si può riprendere un giro interrotto
        bpy.ops.render.render(write_still=True)
        print("FOTOGRAMMA %d/%d" % (f + 1, fotogrammi), flush=True)


def monta(cartella, uscita, giri=2):
    """Fotogrammi già composti sullo sfondo (ritaglia.py reel) -> MP4 H.264 1080×1920 a 30 fps, ripetuti «giri» volte."""
    cartella = os.path.abspath(cartella)
    files = sorted(f for f in os.listdir(cartella) if f.endswith(".png"))
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = 1080, 1920, 100
    sc.render.fps = 30
    n = len(files) * giri
    sc.frame_start, sc.frame_end = 1, n
    se = sc.sequence_editor_create()
    strips = se.strips if hasattr(se, "strips") else se.sequences  # Blender 5: strips
    for g in range(giri):
        st = strips.new_image("Giro%d" % g, os.path.join(cartella, files[0]), channel=1 + g, frame_start=1 + g * len(files))
        for f in files[1:]:
            st.elements.append(f)
    sc.view_settings.view_transform = "Standard"
    r = sc.render
    if hasattr(r.image_settings, "media_type"):
        r.image_settings.media_type = "VIDEO"  # Blender 5: prima si sceglie il video, poi il formato
    r.image_settings.file_format = "FFMPEG"
    r.ffmpeg.format = "MPEG4"
    r.ffmpeg.codec = "H264"
    r.ffmpeg.constant_rate_factor = "HIGH"
    r.ffmpeg.ffmpeg_preset = "GOOD"
    r.filepath = os.path.abspath(uscita)
    os.makedirs(os.path.dirname(r.filepath), exist_ok=True)
    bpy.ops.render.render(animation=True)
    print("REEL", r.filepath)


if __name__ == "__main__":
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    if not a:
        raise SystemExit(__doc__)
    if a[0] == "foto":
        foto(a[1], a[2], *(int(x) for x in a[3:5]))
    elif a[0] == "giro":
        giro(a[1], a[2], *(int(x) for x in a[3:6]))
    elif a[0] == "monta":
        monta(a[1], a[2], *(int(x) for x in a[3:4]))
    else:
        raise SystemExit(__doc__)
