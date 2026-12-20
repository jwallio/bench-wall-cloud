import json
import unittest
from pathlib import Path

import numpy as np

from scripts.station_geography import distances, xyz


class GeographyTests(unittest.TestCase):
    def test_repeated_vertices_and_great_circle(self):
        a = xyz([[0., 0.], [0., 0.]])
        b = xyz([[0., 0.], [2., 0.]])
        result = distances(xyz([[1., 1.], [3., 0.], [1., 0.]]), a, b)
        np.testing.assert_allclose(result, [111.195, 111.195, 0], atol=.001)

    def test_known_sites(self):
        geo = json.loads((Path(__file__).resolve().parents[1]/'pipeline/geography.json').read_text())
        self.assertTrue(geo['RDU'][2].startswith('NC'))
        self.assertTrue(1500 < geo['RDU'][3] < 1800)
        self.assertTrue(0 < geo['HSE'][3] < 50)
        self.assertGreater(geo['DEN'][3], 10000)
