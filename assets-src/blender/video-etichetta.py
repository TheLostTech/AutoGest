"""Video dell'apertura di /gestionale-autodemolizioni: un'etichetta Piazzale che si incolla su tre pezzi.

Un solo set, uno scaffale da magazzino ricambi (montanti blu Piazzale, ripiani zincati, scatole del marchio), con i
pezzi in scala vera: ammortizzatore posteriore sul ripiano, porta appoggiata davanti, cerchio in lega sul ripiano
basso. La camera si ferma su ogni pezzo con una lenta spinta in avanti: l'etichetta arriva di scatto da fuori quadro,
si stende come un nastro e il pezzo fa un piccolo sobbalzo; poi una panoramica veloce (con il mosso) porta al pezzo
dopo. Alla fine si allarga sullo scaffale e gli altri ricambi ci cadono sopra velocissimi, già etichettati: il
video non ricomincia, si ferma sullo scaffale pieno.

Le etichette sono le foto del componente del sito (scripts/etichette-video.sh -> etichette/<pezzo>.png).
Scrive i fotogrammi in assets-src/blender/video-out/f_####.png; poi scripts/video-etichetta-componi.py e
video-codifica.py fanno l'MP4.

    Blender -b --factory-startup --python assets-src/blender/video-etichetta.py
    QUICK=1 FRAMES=30 Blender -b ...      (prova veloce, 480x360; FRAMES="1-220" o "30,94")
"""
import sys, os, math, importlib.util
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
import common as C
from incolla import sezione_rotolo, rotolo_piano

QUICK = bool(os.environ.get("QUICK"))
RES = (480, 360) if QUICK else (960, 720)
SAMPLES = 16 if QUICK else 64
FPS = 24
TOTALE = 220                    # 9 s e poco più; l'ultimo fotogramma (scaffale pieno) resta fermo sulla pagina
STAZIONE = 56                   # fotogrammi per pezzo, panoramica compresa
CORSA = 10                      # panoramica veloce da un pezzo al successivo
LARGA = 178                     # la camera è larga sullo scaffale
RIEMPI, PASSO = 180, 1          # da qui gli altri ricambi spuntano sullo scaffale, uno ogni PASSO fotogrammi

# Gli altri ricambi del finale, negli spazi liberi: (script, misura reale del lato più lungo in m, x, y, quota, rot. z).
# Ripiani a 0,45 / 1,05 / 1,65 m, pavimento a 0 davanti allo scaffale; l'ordine è quello in cui spuntano.
ALTRI = (
    ("faro", 0.38, 0.00, 0.30, 1.05, 0), ("pneumatico", 0.62, -1.72, -0.40, 0.0, 20),
    ("fanale", 0.34, 1.00, 0.30, 0.45, 0), ("alternatore", 0.22, -1.00, 0.30, 1.05, 20),
    ("batteria", 0.30, 1.30, -0.30, 0.0, -10), ("centralina", 0.22, 0.20, 0.30, 1.65, 10),
    ("disco-freno", 0.30, -1.40, 0.30, 0.45, 0), ("specchietto", 0.26, 0.40, 0.30, 1.05, -15),
    ("cambio", 0.50, 1.76, -0.40, 0.0, -25), ("volante", 0.38, 1.40, 0.30, 0.45, 0),
    ("turbina", 0.28, -0.40, 0.30, 1.05, 25), ("motorino", 0.24, -1.00, 0.30, 0.45, 15),
    ("cerchio-ferro", 0.42, -1.30, -0.35, 0.0, 15), ("pinza", 0.20, 1.00, 0.30, 1.05, 30),
    ("autoradio", 0.20, 0.45, 0.30, 1.65, -5), ("tamburo", 0.26, 1.80, 0.30, 0.45, 0),
    ("elettroventola", 0.38, 0.75, -0.30, 0.0, -10), ("compressore", 0.22, 1.82, 0.30, 1.05, -10),
    ("fendinebbia", 0.20, -1.80, 0.30, 0.45, 5), ("pompa-acqua", 0.20, 0.45, 0.30, 0.45, 0),
)
ARRIVA, VOLO, STENDE = 6, 6, 10 # l'etichetta compare, vola per VOLO fotogrammi, si stende in STENDE
OUT = os.path.join(C.HERE, "video-out")
NU, NV = 48, 24                 # suddivisioni dell'etichetta (lungo, corto)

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
    """Veloce all'inizio, si posa alla fine (cubica in uscita)."""
    return 1 - (1 - t) ** 3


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


def anima_incollaggio(ob, vertici, f0, durata):
    """Basis = vertici(0), tutta staccata; una shape key per fotogramma da f0 a f0+durata, valori a tenda."""
    me = ob.data
    for v, p in zip(me.vertices, vertici(0.0)):
        v.co = p
    ob.shape_key_add(name="Basis", from_mix=False)
    keys = []
    for k in range(1, durata + 1):
        sk = ob.shape_key_add(name="t%02d" % k, from_mix=False)
        for d, p in zip(sk.data, vertici(k / durata)):
            d.co = p
        keys.append(sk)
    for k, sk in enumerate(keys, start=1):
        f = f0 + k
        for ff, val in ((f - 1, 0.0), (f, 1.0)) + (((f + 1, 0.0),) if k < durata else ()):
            sk.value = val
            sk.keyframe_insert("value", frame=ff)
    for fc in _curve(me.shape_keys):
        for kp in fc.keyframe_points:
            kp.interpolation = "LINEAR"


def _curve(idb):
    ad = idb.animation_data
    if not ad or not ad.action:
        return []
    act = ad.action
    curves = list(getattr(act, "fcurves", []) or [])
    if not curves and hasattr(act, "layers"):
        for layer in act.layers:
            for strip in layer.strips:
                for bag in strip.channelbags:
                    curves += list(bag.fcurves)
    return curves


def interpola(idb, data_path, interp, easing="AUTO", da=None, a=None):
    """Imposta l'interpolazione dei keyframe di data_path (tra i fotogrammi da..a, se dati)."""
    for fc in _curve(idb):
        if fc.data_path != data_path:
            continue
        for kp in fc.keyframe_points:
            if (da is None or kp.co.x >= da) and (a is None or kp.co.x <= a):
                kp.interpolation = interp
                kp.easing = easing


def chiave(ob, attr, frame, valore):
    setattr(ob, attr, valore)
    ob.keyframe_insert(attr, frame=frame)


# ----------------------------------------------------------------- il magazzino
def magazzino():
    """Scaffale da magazzino ricambi: 3 campate da 1,4 m, montanti blu Piazzale, ripiani zincati a 0,45 / 1,05 /
    1,65 m, scatole del marchio in alto; pavimento in cemento e parete chiara. Il fronte dello scaffale è y=0, la
    camera guarda da -Y. Restituisce (scaffale e scatole, pavimento e parete)."""
    blu = C.mat_paint("MontanteBlu", C.srgb("#1240A8"), rough=0.42, coat=0.25)
    zinco = C.principled("Zincato", (0.62, 0.64, 0.65), metallic=1.0, rough=0.34)
    C.add_noise_bump(zinco, scale=300, strength=0.05, distance=0.0008, rough_var=0.08)
    cemento = C.principled("Cemento", (0.40, 0.40, 0.385), rough=0.82)
    C.add_noise_bump(cemento, scale=40, strength=0.08, distance=0.002, rough_var=0.12)
    parete = C.principled("Parete", (0.80, 0.81, 0.79), rough=0.92)
    out, fondo = [], []
    bm = bmesh.new()
    C.box_bm(bm, 14, 10, 0.02, center=(0, 2, -0.01))
    fondo.append(C.mesh_obj("Pavimento", bm, [cemento]))
    bm = bmesh.new()
    C.box_bm(bm, 14, 0.05, 5, center=(0, 0.95, 2.5))
    fondo.append(C.mesh_obj("Parete", bm, [parete]))
    bm = bmesh.new()
    for x in (-2.1, -0.7, 0.7, 2.1):
        for y in (0.03, 0.57):
            C.box_bm(bm, 0.07, 0.05, 2.25, center=(x, y, 1.125))
    out.append(C.finalize(C.mesh_obj("Montanti", bm, [blu]), angle=40))
    bm = bmesh.new()
    for z in (0.45, 1.05, 1.65):
        for xc in (-1.4, 0.0, 1.4):
            for y in (0.0, 0.6):
                C.box_bm(bm, 1.33, 0.04, 0.09, center=(xc, y, z - 0.045))
            C.box_bm(bm, 1.33, 0.56, 0.02, center=(xc, 0.3, z - 0.01))
    out.append(C.finalize(C.mesh_obj("Ripiani", bm, [zinco]), angle=40))
    scaffale = list(out)
    sca = carica("scatola")
    for k, (x, rz) in enumerate(((-1.75, 2), (-1.25, -3), (-0.25, 1), (0.95, -2), (1.55, 4))):
        objs = sca.build()
        C.transform_all(objs, Matrix.Translation((x, 0.32, 1.65)) @ Matrix.Rotation(math.radians(rz), 4, "Z")
                        @ Matrix.Scale(0.2, 4))
        out += objs
    return out, fondo, scaffale


def stazione(objs, loc, rz=0.0, rx=0.0, scala=1.0):
    """Mette i pezzi (in coordinate native) su una radice: posizione, rotazione e scala nel magazzino."""
    radice = C.link(bpy.data.objects.new("Radice", None))
    radice.location = loc
    radice.rotation_euler = (math.radians(rx), 0, math.radians(rz))
    radice.scale = (scala, scala, scala)
    bpy.context.view_layer.update()
    for o in objs:
        o.parent = radice
    return radice


def in_locale(radice, p):
    return radice.matrix_world.inverted() @ p


def posa_camera(objs, **kw):
    """Inquadratura (matrice, lente, shift) di frame_camera, senza lasciare la camera nella scena."""
    bpy.context.view_layer.update()
    cam = C.frame_camera(objs, res=RES, **kw)
    posa = (cam.matrix_world.copy(), cam.data.lens, cam.data.shift_x, cam.data.shift_y)
    bpy.data.objects.remove(cam)
    return posa


def camera_in(cam, frame, posa, zoom=1.0):
    M, lens, sx, sy = posa
    loc, rot, _ = M.decompose()
    chiave(cam, "location", frame, loc)
    chiave(cam, "rotation_quaternion", frame, rot)
    for attr, v in (("lens", lens * zoom), ("shift_x", sx), ("shift_y", sy)):
        setattr(cam.data, attr, v)
        cam.data.keyframe_insert(attr, frame=frame)


def etichetta_su(pezzo, radice, vertici, N0_locale, L, f0, cam_posa):
    """L'etichetta arriva di scatto da fuori quadro (alto a destra) in VOLO fotogrammi, si stende in STENDE, il
    pezzo fa un piccolo sobbalzo. Restituisce l'oggetto etichetta."""
    mat, _ = materiale_etichetta(pezzo)
    et = griglia("Etichetta_" + pezzo, mat)
    anima_incollaggio(et, vertici, f0 + VOLO, STENDE)
    et.parent = radice
    M = cam_posa[0].to_3x3()
    su, destra = M @ Vector((0, 1, 0)), M @ Vector((1, 0, 0))
    N0 = (radice.matrix_world.to_3x3() @ N0_locale).normalized()
    via = (su * 1.0 + destra * 0.7 + N0 * 0.5).normalized() * (7 * L)
    via_loc = radice.matrix_world.inverted().to_3x3() @ via
    chiave(et, "location", f0, via_loc)
    chiave(et, "location", f0 + VOLO, Vector())
    interpola(et, "location", "EXPO", "EASE_OUT")
    for f, h in ((1, True), (f0, False)):
        chiave(et, "hide_render", f, h)
    interpola(et, "hide_render", "CONSTANT")
    # sobbalzo: il pezzo «prende» l'etichetta
    s = radice.scale[0]
    fb = f0 + VOLO + STENDE
    for f, k in ((fb - 1, 1.0), (fb + 2, 1.035), (fb + 6, 1.0)):
        chiave(radice, "scale", f, Vector((s * k,) * 3))
    return et


def riempi():
    """Finale: gli ALTRI ricambi spuntano nei loro posti uno ogni PASSO fotogrammi, con un piccolo salto e un
    rimbalzo, ognuno con un'etichetta appoggiata sul davanti; l'ultimo si posa qualche fotogramma prima della fine."""
    pezzi_et = ("ammortizzatore-post", "porta", "cerchio")
    materiali = {}
    for k, (nome, misura, x, y, z, rz) in enumerate(ALTRI):
        objs = carica(nome).build()
        _, mn, mx, Cn, _ = C._bounds(objs)
        C.transform_all(objs, Matrix.Translation((-Cn.x, -Cn.y, -mn.z)))
        est = mx - mn
        s = misura / max(est)
        # etichetta appoggiata dove un raggio dal davanti incontra il pezzo, girata verso la camera (-Y)
        bvh = bvh_mondo(objs)
        hit = None
        for fz in (0.5, 0.4, 0.6, 0.3, 0.7):
            for fx in (0.0, -0.15, 0.15):
                hit = bvh.ray_cast(Vector((est.x * fx, -est.y - 1.0, est.z * fz)), Vector((0, 1, 0)))[0]
                if hit is not None:
                    break
            if hit is not None:
                break
        punto = hit if hit is not None else Vector((0, -est.y / 2, est.z * 0.5))
        lato = min(0.10, 0.45 * misura) / s
        pezzo = pezzi_et[k % 3]
        if pezzo not in materiali:
            materiali[pezzo] = materiale_etichetta(pezzo)
        mat, asp = materiali[pezzo]
        et = C.label_plane("Etichetta_" + nome, mat, lato, lato / asp,
                           Matrix.Translation(punto + Vector((0, -0.003 / s, 0))))
        radice = stazione(objs + [et], (x, y, z), rz=rz, scala=s)
        f = RIEMPI + PASSO * k
        for o in objs + [et]:
            for ff, h in ((1, True), (f, False)):
                chiave(o, "hide_render", ff, h)
            interpola(o, "hide_render", "CONSTANT")
        # spunta piccolo e sollevato, si posa più grande del vero e torna alla sua misura
        for ff, alza, k2 in ((f, 0.15, 0.2), (f + 3, 0.0, 1.12), (f + 6, 0.0, 1.0)):
            chiave(radice, "location", ff, Vector((x, y, z + alza)))
            chiave(radice, "scale", ff, Vector((s * k2,) * 3))
    ultimo = RIEMPI + PASSO * (len(ALTRI) - 1) + 6
    assert ultimo <= TOTALE - 4, "l'ultimo ricambio si posa a %d, il video finisce a %d" % (ultimo, TOTALE)


def verso_camera(A, D, cam_loc):
    v = cam_loc - A
    v -= D * v.dot(D)
    return v.normalized()


def monta():
    C.clear()
    sc = bpy.context.scene
    C.setup_render(RES[0], RES[1], SAMPLES)
    C.setup_world(0.35)
    sc.render.film_transparent = False
    sc.render.fps = FPS
    sc.frame_start, sc.frame_end = 1, TOTALE
    sc.render.use_motion_blur = True
    sc.render.motion_blur_shutter = 0.5
    set_, fondo, scaffale = magazzino()

    # 1. Ammortizzatore posteriore sul ripiano di mezzo della prima campata (1 unità nativa = 10 cm)
    am = carica("ammortizzatore-post")
    o_am = am.build(label=False)
    r_am = stazione(o_am, (-1.40 - 0.168, 0.30 - 0.141, 1.05 + 0.026), rz=-8, scala=0.1)
    # 2. Porta appoggiata davanti alla seconda campata, un filo inclinata verso lo scaffale
    po = carica("porta")
    o_po = po.build()
    pelle = next(o for o in o_po if o.name.startswith("DoorSkin"))
    bvh = bvh_mondo([pelle])  # coordinate native, prima di metterla sulla radice
    hit, nrm, _, _ = bvh.ray_cast(Vector((0.80, -1.0, 0.30)), Vector((0, 1, 0)))
    assert hit is not None, "il raggio non trova la lamiera della porta"
    if nrm.y > 0:
        nrm = -nrm
    r_po = stazione(o_po, (-0.47, -0.32, 0.0), rz=6, rx=-5, scala=1.0)
    # 3. Cerchio in piedi sul ripiano di mezzo della terza campata (1 unità nativa ~ 22 cm)
    ce = carica("cerchio")
    o_ce = ce.build()
    r_ce = stazione(o_ce, (1.40, 0.28, 1.05 + 0.222), rz=-28, scala=0.218)
    bpy.context.view_layer.update()

    # luci da studio scalate sullo scaffale e i pezzi (non su pavimento e parete, che le renderebbero enormi e piatte)
    C.studio_lights(set_ + o_am + o_po + o_ce, key=0.9, ground=False)

    # inquadrature: una per pezzo e una larga finale
    zona = C.link(bpy.data.objects.new("Zona", bpy.data.meshes.new("Zona")))
    bm = bmesh.new()
    C.box_bm(bm, 0.55, 0.10, 0.40, center=tuple(r_po.matrix_world @ hit))
    bm.to_mesh(zona.data)
    p_am = posa_camera(o_am, az=32, el=16, lens=50, fill=0.55)
    p_po = posa_camera([zona], az=-30, el=12, lens=50, fill=0.95)
    p_ce = posa_camera(o_ce, az=22, el=18, lens=50, fill=0.55)
    p_tutto = posa_camera(scaffale + o_po, az=0, el=8, lens=50, fill=0.98)
    bpy.data.objects.remove(zona)

    cd = bpy.data.cameras.new("Cam")
    cam = C.link(bpy.data.objects.new("Cam", cd))
    cam.rotation_mode = "QUATERNION"
    sc.camera = cam
    # tre stazioni da STAZIONE fotogrammi: ferma con una lenta spinta in avanti, poi panoramica veloce alla prossima
    pose = (p_am, p_po, p_ce)
    for k, p in enumerate(pose):
        f0 = 1 + STAZIONE * k
        camera_in(cam, f0, p)
        camera_in(cam, f0 + STAZIONE - CORSA, p, zoom=1.08)
    camera_in(cam, LARGA, p_tutto)
    camera_in(cam, TOTALE, p_tutto, zoom=0.92)  # arretra piano mentre lo scaffale si riempie
    for dp in ("location", "rotation_quaternion"):
        interpola(cam, dp, "BEZIER")
    interpola(cd, "lens", "BEZIER")

    # etichette
    cam_loc = lambda p: p[0].to_translation()  # noqa: E731
    D_am = (Matrix.Rotation(math.radians(40), 3, "Z") @ Matrix.Rotation(math.radians(90), 3, "Y")
            @ Matrix.Rotation(math.radians(-70), 3, "Z")) @ Vector((0, 0, 1))
    A_am = (Matrix.Rotation(math.radians(40), 4, "Z") @ Matrix.Rotation(math.radians(90), 4, "Y")
            @ Matrix.Rotation(math.radians(-70), 4, "Z")) @ Vector((0, 0, 1.45))
    N_am = verso_camera(A_am, D_am, in_locale(r_am, cam_loc(p_am)))
    v_am = rotolo_cilindro(A_am, D_am, N_am, am.RB, 1.0, 1.0 / aspetto("ammortizzatore-post"), 0.0015, True, inverti=True)
    etichetta_su("ammortizzatore-post", r_am, v_am, N_am, 0.1, 1 + ARRIVA, p_am)

    X = (Vector((1, 0, 0)) - nrm * nrm.x).normalized()
    v_po = rotolo_superficie(bvh, hit, nrm, X, 0.10, 0.10 / aspetto("porta"), 0.0005)
    etichetta_su("porta", r_po, v_po, nrm, 0.1, 1 + STAZIONE + ARRIVA, p_po)

    A_ce, D_ce = Vector((0, -0.41, 0)), Vector((0, 1, 0))
    N_ce = verso_camera(A_ce, D_ce, in_locale(r_ce, cam_loc(p_ce))) + Vector((0, 0, 0.35))
    N_ce = (N_ce - D_ce * N_ce.dot(D_ce)).normalized()
    v_ce = rotolo_cilindro(A_ce, D_ce, N_ce, 0.838, 0.40, 0.40 / aspetto("cerchio"), 0.0007, False)
    etichetta_su("cerchio", r_ce, v_ce, N_ce, 0.087, 1 + 2 * STAZIONE + ARRIVA, p_ce)
    riempi()
    sc.frame_set(1)


_ASPETTO = {}


def aspetto(pezzo):
    """Larghezza/altezza della foto dell'etichetta (920x499 -> 1.84)."""
    if pezzo not in _ASPETTO:
        im = bpy.data.images.load(os.path.join(C.HERE, "etichette", pezzo + ".png"), check_existing=True)
        _ASPETTO[pezzo] = im.size[0] / im.size[1]
    return _ASPETTO[pezzo]


def fotogrammi():
    spec = os.environ.get("FRAMES", "1-%d" % TOTALE)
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
