"""Independent fixed-cohort checks using the original station arrays."""
import unittest

from scripts.compare_before_after import FIXTURE, ROOT, read

DATA = ROOT/'.cache/phase3-revised'
BEFORE = ROOT/'.cache/phase2'


@unittest.skipUnless((DATA/'states.json').exists() and (BEFORE/'states.json').exists(),
                     'requires frozen Phase 2 and 3 builds')
class ExperimentTests(unittest.TestCase):
    def test_station_intersection_and_skill(self):
        meta = read(DATA/'meta.json')
        self.assertEqual(meta['schema'], 4)
        self.assertEqual(meta['t975_micro'][8], 2364624)
        self.assertEqual(meta['t975_micro'][50], 2009575)
        self.assertEqual(meta['statistics_sha256'], read(FIXTURE)['statistics_sha256'])
        self.assertEqual(read(BEFORE/'states.json'), read(DATA/'states.json'))
        stats = read(BEFORE/'support/US.bin')
        raw = read(DATA/'lead/30.bin')
        self.assertEqual(raw['stations'], [s['id'] for s in meta['stations']])
        # Temperature RMSE, 90 days, all available days in the visible raw view.
        models = {'NOAA GFS': 10, 'NOAA HRRR': 2,
                  'NOAA RRFS, virtual': 3, 'ECMWF AIFS Single': 10,
                  'Climatology': 10, 'Persistence': 10}
        indices = {s: i for i, s in enumerate(raw['stations'])}
        common = set(indices)
        for path in (BEFORE/'st').glob('*.json'):
            counts = read(BEFORE/'support'/f'{path.stem}.bin')['stations']
            for sid, values in read(path)['s'].items():
                for name, length in models.items():
                    j = meta['order'].index(name)
                    if name not in values:
                        common.discard(sid)
                        break
                    v = values[name].split(',')[30:30+length]
                    c = counts[sid][str(j)][0].split(',')[30:30+length]
                    for d, x in enumerate(v):
                        i = indices[sid]*10+d
                        if not x or int(c[d]) < stats['minimum'][j][30+d]:
                            common.discard(sid)
                            break
                        self.assertEqual(raw['rows'][name][0][i], int(x))
                        self.assertEqual(raw['rows'][name][1][i], int(c[d]))
        self.assertEqual(len(common), 2211)
        def threshold(name):
            for d in range(10):
                def mse(id_):
                    return sum(raw['rows'][id_][0][indices[s]*10+d]**2 for s in common)
                if 2*mse(name) > mse('Climatology'):
                    return d-1
            return 9
        self.assertEqual(threshold('NOAA GFS'), 4)
        self.assertEqual(threshold('ECMWF AIFS Single'), 6)
