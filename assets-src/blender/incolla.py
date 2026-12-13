"""Calcolo dell'incollaggio dell'etichetta, senza Blender (testato da test_incolla.py).

u: posizione lungo l'etichetta, 0 = bordo che tocca per primo, 1 = bordo opposto.
t: tempo della fase di incollaggio, 0..1.
"""


def _smoothstep(x):
    x = min(1.0, max(0.0, x))
    return x * x * (3 - 2 * x)


def avanzamento(u, t, fronte=0.25):
    """Quanto è incollato (0..1) il punto u al tempo t: un fronte morbido largo `fronte` che attraversa l'etichetta."""
    return _smoothstep((t * (1 + fronte) - u) / fronte)


def mescola(piatta, incollata, a):
    """Punto 3D tra la posa piatta (a=0) e quella incollata (a=1)."""
    return tuple(p + (q - p) * a for p, q in zip(piatta, incollata))
