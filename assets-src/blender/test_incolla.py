"""Test del calcolo dell'incollaggio (niente Blender):  python3 -m unittest assets-src/blender/test_incolla.py"""
import os, sys, unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from incolla import avanzamento, mescola


class Avanzamento(unittest.TestCase):
    def test_all_inizio_niente_e_incollato(self):
        for u in (0, 0.5, 1):
            self.assertEqual(avanzamento(u, 0), 0)

    def test_alla_fine_tutto_e_incollato(self):
        for u in (0, 0.5, 1):
            self.assertEqual(avanzamento(u, 1), 1)

    def test_non_si_stacca_mai_andando_avanti(self):
        vals = [avanzamento(0.3, i / 10) for i in range(11)]
        self.assertEqual(vals, sorted(vals))

    def test_si_incolla_da_un_bordo_all_altro(self):
        self.assertGreater(avanzamento(0, 0.5), avanzamento(1, 0.5))


class Mescola(unittest.TestCase):
    def test_a_meta_strada(self):
        self.assertEqual(mescola((0, 0, 0), (2, 4, 6), 0.5), (1, 2, 3))


if __name__ == "__main__":
    unittest.main()
