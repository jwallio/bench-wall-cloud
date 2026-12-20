"""Independent checks against the pinned, ignored archive and outputs."""
import statistics
import unittest

import numpy as np

from scripts.compare_before_after import FIXTURE, ROOT, cell, digest, read

DATA = ROOT/'.cache/verified'
CACHE = ROOT/'.cache/inputs'


@unittest.skipUnless((DATA/'states.json').exists(), 'requires the frozen full build')
class SnapshotTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.fixture = read(FIXTURE)
        cls.meta = read(DATA/'meta.json')
        cls.nc = read(DATA/'support/NC.bin')
        cls.scores = read(DATA/'states.json')['NC']
        cls.st = read(DATA/'st/NC.json')['s']
        cls.order = cls.meta['order']

    def test_inputs(self):
        self.assertEqual(digest(CACHE/'statistics.parquet'), self.fixture['statistics_sha256'])
        self.assertEqual(self.meta['statistics_sha256'], self.fixture['statistics_sha256'])
        self.assertEqual(digest(CACHE/'stations.csv'), self.fixture['stations_sha256'])
        for year, sha in self.fixture['obs_npz_sha256'].items():
            self.assertEqual(digest(CACHE/'obs'/f'{year}.npz'), sha)
        self.assertEqual(self.meta['baseline_offset'], 'prior_180d_pooled')
        self.assertEqual(self.nc['digest'], self.meta['statistics_sha256'])
        counts = self.nc['stations']['RDU'][str(self.order.index('NOAA GFS'))][0].split(',')
        i = cell(self.meta, 'MAE', 7, 0)
        self.assertEqual(list(map(int, counts[i:i+10])), self.fixture['rdu_gfs_counts'])

    def usable(self, name, k):
        j = str(self.order.index(name))
        counts = {s: rows[j][0].split(',')[k] for s, rows in self.nc['stations'].items() if j in rows}
        nums = {s: int(n) for s, n in counts.items() if n}
        if not nums:
            return {}
        twice_median = int(2*statistics.median(nums.values()))
        values = {s: self.st[s][name].split(',')[k] for s, n in nums.items() if n and n*4 >= twice_median}
        return {s: int(x) for s, x in values.items() if x}

    def test_climatology_across_leads(self):
        # Compare scaled station values, availability and counts. An aggregate
        # can change when other products change which stations are matched.
        width = len(self.meta['leads'])
        ref = str(self.order.index('Climatology'))
        violations = []
        stations = 0
        for path in sorted((DATA/'st').glob('*.json')):
            detail = read(DATA/'support'/f'{path.stem}.bin')['stations']
            for sid, rows in read(path)['s'].items():
                stations += 1
                counts, flags, _ = detail[sid][ref]
                for label, values in [('value', rows['Climatology'].split(',')),
                                      ('count', counts.split(',')),
                                      ('status', [flags.get(str(i), 0) for i in range(len(counts.split(',')))])]:
                    for k in range(0, len(values), width):
                        if len(set(values[k:k+width])) != 1:
                            violations.append((sid, label, k//width))
        self.assertEqual(stations, len(self.meta['stations']))
        self.assertFalse(violations, f'{len(violations)} changes: {violations[:10]}')

    def test_nc_intersection(self):
        for metric, day, label, scale in [('MAE', 6, 'mae6_milli', 100), ('ETS', 5, 'ets5_milli', 1000)]:
            k = cell(self.meta, metric, 7, day)
            data = {m: self.usable(m, k) for m in self.order}
            common = set.intersection(*(set(v) for m, v in data.items()
                                        if not m.startswith('Google WeatherNext 3') and
                                        len(v)*10 >= len(self.st)*9))
            for name, row in self.fixture['nc'].items():
                expected = round(sum(data[name][s] for s in common)*1000/(scale*len(common)))
                self.assertEqual([expected, len(common)], row[label])
                self.assertEqual(round(self.scores[name][k]*1000), expected)
                self.assertEqual(self.nc['n'][self.order.index(name)][k], len(common))

    def test_nc_skill(self):
        k = cell(self.meta, 'RMSE', 90, 1)
        a, b = (self.usable(m, k) for m in ['NOAA GFS', 'Climatology'])
        ids = set(a) & set(b)
        score = 1 - sum(a[i]**2 for i in ids)/sum(b[i]**2 for i in ids)
        j = self.order.index('NOAA GFS')
        self.assertEqual([round(score*10000), len(ids)], self.fixture['nc_skill_basis_points'])
        self.assertEqual(int(self.nc['skill'][j].split(',')[k]), round(score*10000))
        self.assertEqual(self.nc['skill_n'][j][k], len(ids))

    def test_day6_persistence_from_hourly_observations(self):
        # Recompute all NC scores independently using raw int16 observations.
        from datetime import datetime, timezone
        obs = np.load(CACHE/'obs/2026.npz')
        end = datetime.fromisoformat(self.fixture['end']).replace(tzinfo=timezone.utc)
        stop = int(end.timestamp()//3600) - int(obs['h0']) + 1
        ids = list(obs['ids'])
        t = obs['t']
        k = cell(self.meta, 'MAE', 7, 6)
        j = str(self.order.index('Persistence'))
        for sid in self.st:
            raw = t[ids.index(sid), stop-340:stop].astype(float)
            good = np.flatnonzero(raw != -32768)
            raw[raw == -32768] = np.nan
            for lo, hi in zip(good, good[1:]):
                if 1 < hi-lo <= 3:
                    raw[lo+1:hi] = np.linspace(raw[lo], raw[hi], hi-lo+1)[1:-1]
            errors = abs(raw[-168:] - raw[-336:-168])
            n = int(np.isfinite(errors).sum())
            self.assertEqual(int(self.nc['stations'][sid][j][0].split(',')[k]), n, sid)
            score = self.st[sid]['Persistence'].split(',')[k]
            if n >= 126:
                # Source tenths versus float32, tolerate one tick at a half-centidegree.
                self.assertLessEqual(abs(int(score)-round(np.nanmean(errors)*10)), 1, sid)
            else:
                self.assertEqual(score, '', sid)

    def test_no_event_flags_and_layout(self):
        size = len(self.meta['vm'])*len(self.meta['windows'])*len(self.meta['leads'])
        dry = 0
        for sid, rows in self.nc['stations'].items():
            for j, (counts, flags, skill) in rows.items():
                values = self.st[sid][self.order[int(j)]].split(',')
                self.assertEqual(len(values), size)
                self.assertEqual(len(counts.split(',')), size)
                self.assertEqual(len(skill.split(',')), size)
                for k, code in flags.items():
                    if code == 1:
                        dry += 1
                        self.assertEqual(values[int(k)], '')
                        self.assertGreater(int(counts.split(',')[int(k)]), 0)
        self.assertGreater(dry, 0)
