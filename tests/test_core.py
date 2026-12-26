"""python -m unittest discover tests"""
import unittest
from datetime import datetime

import numpy as np

from solarhist import archive, core

DAY = """:Date: 2001 04 02
#Event    Begin    Max       End  Obs  Q  Type  Loc/Frq   Particulars       Reg#
7490 +     0014   0028      0040  GO8  5   XRA  1-8A      M3.2    3.8E-02   9393
7490 +     0017   0019      0021  PAL  G   RBR  2695      190               9393
7560       2132   2151      2203  G08  5   XRA  1-8A      X20     1.4E+00   9393
7570       2350   0004      0010  G10  5   XRA  1-8A      C6,2    1.0E-03
"""
TWICE = """:Date: 2026 12 13
 100       1820   1831      1853  G18  5   XRA  1-8A      C3.8    1.0E-03
 100       1821   1832      1853  G19  5   XRA  1-8A      C3.7    1.0E-03   4583
 110       1900   1910      1920  G18  5   XRA  1-8A      C1.0    1.0E-03
"""


class Events(unittest.TestCase):
    def test_letter_o_satellites_and_typos(self):
        rows = core.parse_events(DAY)
        self.assertEqual([r["cls"] for r in rows], ["M3.2", "X20.0", "C6.2"])
        self.assertEqual(rows[0]["obs"], "G08")
        self.assertAlmostEqual(rows[1]["peak_flux"], 2e-3)
        self.assertEqual(rows[2]["peak"], datetime(2001, 4, 3, 0, 4))      # past midnight

    def test_same_flare_from_two_satellites(self):
        d = core.dedupe_flares(core._events_frame(core.parse_events(TWICE)))
        self.assertEqual(list(d["cls"]), ["C3.8", "C1.0"])
        self.assertEqual(d["region"][0], "4583")


class Archive(unittest.TestCase):
    def test_flux_codes(self):
        codes = archive.encode(np.array([1e-4, np.nan, 0, 2.5e-3]))
        self.assertEqual(list(codes[1:3]), [0, 0])
        self.assertAlmostEqual(10 ** (codes[3] / 8000 - 10) / 2.5e-3, 1, places=3)
        self.assertEqual(list(archive.buckets(np.array([0, 5, 3, 0, 0], dtype="<u2"), 3, np.min)), [3, 0])


if __name__ == "__main__":
    unittest.main()
