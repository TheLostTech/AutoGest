"""Calcolo dell'incollaggio dell'etichetta, senza Blender (testato da test_incolla.py).

L'etichetta si stende come un nastro: fino al fronte è incollata e segue il pezzo senza stirarsi, oltre il fronte
prosegue dritta, sollevata. Così non entra mai nel pezzo e, vista di fronte, si vede che si sta incollando.
"""
import math


def sezione_rotolo(c, fronte, R, phi):
    """Sezione del cilindro di raggio R (x verso la camera ad angolo 0, y attorno): dove sta il punto c
    dell'etichetta quando è incollata fino a `fronte`. Fino al fronte segue il cilindro senza stirarsi; oltre,
    prosegue dritta dal fronte come un nastro, sollevata di phi (radianti) dalla tangente."""
    if c <= fronte:
        a = c / R
        return (R * math.cos(a), R * math.sin(a))
    a = fronte / R
    d = c - fronte
    dx = -math.sin(a) * math.cos(phi) + math.cos(a) * math.sin(phi)
    dy = math.cos(a) * math.cos(phi) + math.sin(a) * math.sin(phi)
    return (R * math.cos(a) + dx * d, R * math.sin(a) + dy * d)


def rotolo_piano(c, fronte, phi):
    """Lo stesso su una superficie piana: (lungo il piano, altezza dal piano)."""
    if c <= fronte:
        return (c, 0.0)
    d = c - fronte
    return (fronte + math.cos(phi) * d, math.sin(phi) * d)
