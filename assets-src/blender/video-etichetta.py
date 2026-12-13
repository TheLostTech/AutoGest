"""Video dell'apertura di /gestionale-autodemolizioni: un'etichetta Piazzale che si incolla su tre pezzi.

Tre scene da 64 fotogrammi (24 fps, 8 s in tutto): ammortizzatore posteriore (per lungo sul corpo), porta (sulla
lamiera sotto la maniglia), cerchio in lega (sul canale, attorno alla circonferenza). In ogni scena il pezzo entra
da destra, l'etichetta arriva dall'alto, si stende da un bordo all'altro come un nastro, il pezzo esce a sinistra. Il primo e
l'ultimo fotogramma sono vuoti, così il loop non ha stacchi.

Le etichette sono le foto del componente del sito (scripts/etichette-video.sh -> etichette/<pezzo>.png).
Scrive fotogrammi RGBA in assets-src/blender/video-out/f_####.png; poi scripts/video-etichetta-componi.py
li mette sul grigio della pagina e video-codifica.py fa l'MP4.

    Blender -b --factory-startup --python assets-src/blender/video-etichetta.py
    QUICK=1 FRAMES=44 Blender -b ...      (prova veloce, 480x360, un fotogramma; FRAMES="1-192" o "44,108")
"""
import sys, os, math, importlib.util
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
from bpy_extras.object_utils import world_to_camera_view
import common as C
from incolla import sezione_rotolo, rotolo_piano

QUICK = bool(os.environ.get("QUICK"))
RES = (480, 360) if QUICK else (960, 720)
SAMPLES = 16 if QUICK else 64
SCENA = 64                      # fotogrammi per pezzo
FPS = 24
OUT = os.path.join(C.HERE, "video-out")
NU, NV = 48, 24                 # suddivisioni dell'etichetta (lungo, corto)

# fotogrammi locali della scena
ENTRA, SCENDE, INCOLLA, FINE_INCOLLA, ESCE = 0, 12, 20, 40, 52


def carica(nome):
    spec = importlib.util.spec_from_file_location(nome.replace("-", "_"), os.path.join(C.HERE, nome + ".py"))
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


def materiale_etichetta(pezzo):
    im = bpy.data.images.load(os.path.join(C.HERE, "etichette", pezzo + ".png"))
    m = C.mat_label(im, "Etichetta_" + pezzo, rough=0.32)
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    tx = next(n for n in nt.nodes if n.type == "TEX_IMAGE")
    nt.links.new(tx.outputs["Alpha"], b.inputs["Alpha"])  # angoli fustellati trasparenti
    # il retro è carta bianca: senza, in volo si vedrebbe la stampa a specchio
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    nt.links.new(geo.outputs["Backfacing"], mix.inputs["Factor"])
    nt.links.new(tx.outputs["Color"], mix.inputs[6])
    mix.inputs[7].default_value = (0.93, 0.93, 0.92, 1)
    nt.links.new(mix.outputs[2], b.inputs["Base Color"])
    return m, im.size[0] / im.size[1]


def griglia(nome, mat):
    """Maglia (NU+1)x(NV+1) con UV 0..1; i vertici si spostano poi con le shape key. Indice = i*(NV+1)+j."""
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    vs = [[bm.verts.new((i / NU, j / NV, 0)) for j in range(NV + 1)] for i in range(NU + 1)]
    for i in range(NU):
        for j in range(NV):
            f = bm.faces.new((vs[i][j], vs[i + 1][j], vs[i + 1][j + 1], vs[i][j + 1]))
            for l, (a, b) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))):
                l[uv].uv = (a / NU, b / NV)
            f.smooth = True
    return C.mesh_obj(nome, bm, [mat])


def bvh_mondo(objs):
    """BVH dei pezzi in coordinate del mondo (dopo i modificatori)."""
    dg = bpy.context.evaluated_depsgraph_get()
    verts, polys = [], []
    for o in objs:
        if o.type != "MESH":
            continue
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        base = len(verts)
        verts += [o.matrix_world @ v.co for v in me.vertices]
        polys += [[base + k for k in p.vertices] for p in me.polygons]
        ev.to_mesh_clear()
    return BVHTree.FromPolygons(verts, polys)


ALZATA = math.radians(45)     # di quanto si solleva dal pezzo la parte non ancora incollata


def _avanza(t):
    return t * t * (3 - 2 * t)


def rotolo_cilindro(A, D, N0, r, L, H, off, lungo_su_asse, inverti=False):
    """vertici(t): l'etichetta che si avvolge sul cilindro (asse D per A, raggio r) da un bordo all'altro,
    centrata dalla parte di N0. lungo_su_asse: il lato lungo va lungo l'asse (ammortizzatore) o attorno (cerchio).
    inverti: parte dal bordo opposto (quello che la camera vede, se l'altro sta sotto il pezzo)."""
    B = N0.cross(D)          # tangente attorno al cilindro: lato lungo su D -> normale D x (N0 x D) = N0, fuori
    R = r + off
    W = H if lungo_su_asse else L

    def vertici(t):
        fronte = -W / 2 + W * _avanza(t)
        out = []
        for i in range(NU + 1):
            for j in range(NV + 1):
                s, w = (i / NU - 0.5) * L, (j / NV - 0.5) * H
                ax, c = (s, w) if lungo_su_asse else (w, -s)
                x, y = sezione_rotolo(-c if inverti else c, fronte, R, ALZATA)
                out.append(A + D * ax + N0 * x + B * (-y if inverti else y))
        return out
    return vertici


def rotolo_superficie(bvh, P, n, X, L, H, off, alzata=math.radians(70)):
    """vertici(t): l'etichetta che si stende sulla lamiera (quasi piana) in P, lato lungo X, dal bordo sinistro;
    la parte incollata va sul punto più vicino della lamiera."""
    Y = n.cross(X)

    def vertici(t):
        fronte = -L / 2 + L * _avanza(t)
        out = []
        for i in range(NU + 1):
            for j in range(NV + 1):
                s, w = (i / NU - 0.5) * L, (j / NV - 0.5) * H
                a, h = rotolo_piano(s, fronte, alzata)
                q = P + X * a + Y * w + n * off
                if h == 0.0:
                    loc, nrm, _, _ = bvh.find_nearest(q)
                    q = loc + (nrm if nrm.dot(n) > 0 else -nrm) * off
                else:
                    q = q + n * h
                out.append(q)
        return out
    return vertici


def anima_incollaggio(ob, vertici, f0):
    """Basis = vertici(0), tutta staccata; una shape key ogni 2 fotogrammi fino a f0+20, valori a tenda (lineari)."""
    me = ob.data
    for v, p in zip(me.vertices, vertici(0.0)):
        v.co = p
    ob.shape_key_add(name="Basis", from_mix=False)
    K = (FINE_INCOLLA - INCOLLA) // 2
    keys = []
    for k in range(1, K + 1):
        sk = ob.shape_key_add(name="t%02d" % k, from_mix=False)
        for d, p in zip(sk.data, vertici(k / K)):
            d.co = p
        keys.append(sk)
    for k, sk in enumerate(keys, start=1):
        f = f0 + 2 * k
        for ff, val in ((f - 2, 0.0), (f, 1.0)) + (((f + 2, 0.0),) if k < K else ()):
            sk.value = val
            sk.keyframe_insert("value", frame=ff)
    _lineari(me.shape_keys)


def _lineari(idb):
    """Interpolazione lineare su tutte le curve di un datablock (anche con le action a strati di Blender 5)."""
    ad = idb.animation_data
    if not ad or not ad.action:
        return
    act = ad.action
    curves = list(getattr(act, "fcurves", []) or [])
    if not curves and hasattr(act, "layers"):
        for layer in act.layers:
            for strip in layer.strips:
                for bag in strip.channelbags:
                    curves += list(bag.fcurves)
    for fc in curves:
        for kp in fc.keyframe_points:
            kp.interpolation = "LINEAR"


def _costanti(idb):
    ad = idb.animation_data
    if not ad or not ad.action:
        return
    act = ad.action
    curves = list(getattr(act, "fcurves", []) or [])
    if not curves and hasattr(act, "layers"):
        for layer in act.layers:
            for strip in layer.strips:
                for bag in strip.channelbags:
                    curves += list(bag.fcurves)
    for fc in curves:
        if fc.data_path == "hide_render":
            for kp in fc.keyframe_points:
                kp.interpolation = "CONSTANT"


def fuori_schermo(objs, cam, verso):
    """Spostamento lungo `verso` (orizzontale) che porta tutti i pezzi fuori dall'inquadratura."""
    sc = bpy.context.scene
    pts = C._points(objs, maxn=4000)
    R = C._bounds(objs)[4]
    a_destra = (cam.matrix_world.to_3x3() @ Vector((1, 0, 0))).dot(verso) > 0
    d = 0.0
    while d < 50 * R:
        d += 0.05 * R
        xs = [world_to_camera_view(sc, cam, p + verso * d).x for p in pts]
        # margine di un'inquadratura intera: anche l'ombra a terra, larga e morbida, deve uscire
        if (min(xs) > 2.0) if a_destra else (max(xs) < -1.0):
            return d
    raise RuntimeError("pezzo mai fuori schermo")


def visibile_solo(ob, inizio, fine):
    """hide_render animato: l'oggetto si rende solo tra i fotogrammi globali inizio..fine."""
    for f, h in ((1, inizio > 1), (inizio, False), (fine + 1, True)):
        ob.hide_render = h
        ob.keyframe_insert("hide_render", frame=f)
    _costanti(ob)


def scena(k, pezzo, objs, cam_kw, posa):
    """Monta la scena k (0..2): luci, camera, etichetta, animazioni. posa(cam) -> (vertici(t), N0, L)."""
    sc = bpy.context.scene
    inizio = 1 + SCENA * k
    fine = inizio + SCENA - 1
    luci = C.studio_lights(objs)
    inquadra = cam_kw.pop("inquadra", objs)
    cam = C.frame_camera(inquadra, res=RES, **cam_kw)
    cam.name = "Cam_" + pezzo
    sc.timeline_markers.new("s%d" % k, frame=inizio).camera = cam

    mat, _ = materiale_etichetta(pezzo)
    et = griglia("Etichetta_" + pezzo, mat)
    vertici, N0, L = posa(cam)
    anima_incollaggio(et, vertici, inizio + INCOLLA)

    # l'etichetta arriva dall'alto e un po' verso la camera, piatta
    su = cam.matrix_world.to_3x3() @ Vector((0, 1, 0))
    arrivo = (su * 1.0 + N0 * 0.35).normalized() * (2.2 * L)
    for f, d in ((inizio + SCENDE, arrivo), (inizio + INCOLLA, Vector())):
        et.location = d
        et.keyframe_insert("location", frame=f)

    # pezzo + etichetta su una radice che scorre: entra da destra, esce a sinistra
    radice = bpy.data.objects.new("Radice_" + pezzo, None)
    C.link(radice)
    for o in objs + [et]:
        o.parent = radice
    destra = cam.matrix_world.to_3x3() @ Vector((1, 0, 0))
    destra.z = 0
    destra.normalize()
    dx = fuori_schermo(objs, cam, destra)
    sx = fuori_schermo(objs, cam, -destra)
    for f, p in ((inizio + ENTRA, destra * dx), (inizio + SCENDE, Vector()), (inizio + ESCE, Vector()), (fine, -destra * sx)):
        radice.location = p
        radice.keyframe_insert("location", frame=f)

    for o in objs + luci:
        visibile_solo(o, inizio, fine)
    visibile_solo(et, inizio + SCENDE, fine)
    print("SCENA", k, pezzo, "fotogrammi", inizio, fine, "fuori schermo", round(dx, 2), round(sx, 2))


def verso_camera(A, D, cam):
    v = cam.location - A
    v -= D * v.dot(D)
    return v.normalized()


def monta():
    C.clear()
    sc = bpy.context.scene
    C.setup_render(RES[0], RES[1], SAMPLES)
    C.setup_world(0.35)
    sc.render.fps = FPS
    sc.frame_start, sc.frame_end = 1, 3 * SCENA

    # 1. Ammortizzatore posteriore: per lungo sul corpo (raggio 0.25, 1 unità = 10 cm)
    am = carica("ammortizzatore-post")
    objs = am.build(label=False)
    M = (Matrix.Rotation(math.radians(40), 4, "Z") @ Matrix.Rotation(math.radians(90), 4, "Y")
         @ Matrix.Rotation(math.radians(-70), 4, "Z"))
    D = (M.to_3x3() @ Vector((0, 0, 1))).normalized()
    A = M @ Vector((0, 0, 1.45))

    def posa_am(cam, A=A, D=D):
        N0 = verso_camera(A, D, cam)
        L = 1.0
        return rotolo_cilindro(A, D, N0, am.RB, L, L / aspetto("ammortizzatore-post"), 0.0015, True, inverti=True), N0, L
    scena(0, "ammortizzatore-post", objs, dict(az=12, el=30, lens=70, fill=0.70), posa_am)

    # 2. Porta: sulla lamiera esterna sotto la maniglia, verso il bordo posteriore (1 unità ~ 1 m)
    po = carica("porta")
    objs = po.build()
    pelle = next(o for o in objs if o.name.startswith("DoorSkin"))
    bvh = bvh_mondo([pelle])
    hit, nrm, _, _ = bvh.ray_cast(Vector((0.80, -1.0, 0.30)), Vector((0, 1, 0)))
    assert hit is not None, "il raggio non trova la lamiera della porta"
    if nrm.y > 0:
        nrm = -nrm
    X = (Vector((1, 0, 0)) - nrm * nrm.x).normalized()
    # inquadratura stretta sulla zona dell'etichetta: un cubo invisibile di 70x50 cm attorno al punto
    zona = bpy.data.objects.new("Zona", bpy.data.meshes.new("Zona"))
    bm = bmesh.new()
    C.box_bm(bm, 0.70, 0.10, 0.50, center=tuple(hit))
    bm.to_mesh(zona.data)
    C.link(zona)

    def posa_po(cam, hit=hit, nrm=nrm, X=X):
        L = 0.10
        return rotolo_superficie(bvh, hit, nrm, X, L, L / aspetto("porta"), 0.0005), nrm, L
    scena(1, "porta", objs, dict(az=-45, el=12, lens=70, fill=0.95, inquadra=[zona]), posa_po)
    bpy.data.objects.remove(zona)

    # 3. Cerchio in lega: sul canale (raggio 0.838 tra y -0.52 e -0.30), attorno alla circonferenza
    ce = carica("cerchio")
    objs = ce.build()
    A3, D3 = Vector((0, -0.41, 0)), Vector((0, 1, 0))

    def posa_ce(cam):
        # sul canale in alto verso la camera: lì la circonferenza corre orizzontale e il testo si legge dritto
        N0 = verso_camera(A3, D3, cam) + Vector((0, 0, 0.35))
        N0 = (N0 - D3 * N0.dot(D3)).normalized()
        L = 0.40
        return rotolo_cilindro(A3, D3, N0, 0.838, L, L / aspetto("cerchio"), 0.0007, False), N0, L
    scena(2, "cerchio", objs, dict(az=25, el=35, lens=70, fill=0.95), posa_ce)
    sc.frame_set(1)


_ASPETTO = {}


def aspetto(pezzo):
    """Larghezza/altezza della foto dell'etichetta (920x499 -> 1.84)."""
    if pezzo not in _ASPETTO:
        im = bpy.data.images.load(os.path.join(C.HERE, "etichette", pezzo + ".png"), check_existing=True)
        _ASPETTO[pezzo] = im.size[0] / im.size[1]
    return _ASPETTO[pezzo]


def fotogrammi():
    spec = os.environ.get("FRAMES", "1-%d" % (3 * SCENA))
    out = []
    for parte in spec.split(","):
        if "-" in parte:
            a, b = parte.split("-")
            out += list(range(int(a), int(b) + 1))
        else:
            out.append(int(parte))
    return out


if __name__ == "__main__":
    monta()
    sc = bpy.context.scene
    os.makedirs(OUT, exist_ok=True)
    for f in fotogrammi():
        sc.frame_set(f)
        sc.render.filepath = os.path.join(OUT, "f_%04d.png" % f)
        bpy.ops.render.render(write_still=True)
        print("FOTOGRAMMA", f)
