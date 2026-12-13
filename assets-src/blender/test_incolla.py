"""Test del calcolo dell'incollaggio (niente Blender):  python3 -m unittest assets-src/blender/test_incolla.py"""
import os, sys, unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import math
from incolla import sezione_rotolo, rotolo_piano


class SezioneRotolo(unittest.TestCase):
    """Sezione di un cilindro di raggio R: x verso la camera (angolo 0), y attorno. c = ascissa sull'etichetta."""

    def test_parte_incollata_sta_sul_cilindro_senza_stirarsi(self):
        x, y = sezione_rotolo(c=0.2, fronte=0.3, R=0.25, phi=0.5)
        self.assertAlmostEqual(math.hypot(x, y), 0.25)
        self.assertAlmostEqual(math.atan2(y, x), 0.2 / 0.25)

    def test_parte_staccata_resta_lunga_quanto_l_etichetta(self):
        fx, fy = sezione_rotolo(c=0.3, fronte=0.3, R=0.25, phi=0.5)
        x, y = sezione_rotolo(c=0.5, fronte=0.3, R=0.25, phi=0.5)
        self.assertAlmostEqual(math.hypot(x - fx, y - fy), 0.2)

    def test_parte_staccata_non_entra_nel_pezzo(self):
        for c in (0.31, 0.4, 0.6):
            x, y = sezione_rotolo(c=c, fronte=0.3, R=0.25, phi=0.0)
            self.assertGreater(math.hypot(x, y), 0.25)


class RotoloPiano(unittest.TestCase):
    def test_incollata_resta_sul_piano(self):
        self.assertEqual(rotolo_piano(c=0.1, fronte=0.2, phi=0.5), (0.1, 0.0))

    def test_staccata_si_alza_dal_fronte(self):
        a, n = rotolo_piano(c=0.3, fronte=0.2, phi=math.pi / 2)
        self.assertAlmostEqual(a, 0.2)
        self.assertAlmostEqual(n, 0.1)


if __name__ == "__main__":
    unittest.main()
