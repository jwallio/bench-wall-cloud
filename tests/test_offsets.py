"""Summary-only offset tests, including an independent unrounded Parquet replay."""
import datetime as dt
import hashlib
import unittest

import numpy as np
import polars as pl

from pipeline.bench import prior_scores, add_prior_scores, VM, NO_PRIOR
from pipeline.matching import summarize
from scripts.compare_before_after import FIXTURE, ROOT, read


class OffsetTests(unittest.TestCase):
    def test_constant_shift_and_weighted_pool(self):
        # Earlier errors +2 (2 samples) and -1 (4 samples) pool to zero.
        # Scored errors are +1, +3 at each lead.
        n = np.array([[[2, 2]]])
        earlier = np.array([[[2, 4]]])
        bias = np.array([[[2., 2.]]])
        whole = (bias*n + np.array([[[4., -4.]]])) / (n+earlier)
        per, pool = prior_scores(np.sqrt(bias**2+1), bias, whole, n, n+earlier,
                                 n > 0, 90)
        np.testing.assert_array_equal(np.rint(per**2*1000), [[[1000, 10000]]])
        np.testing.assert_array_equal(np.rint(pool**2*1000), [[[5000, 5000]]])

    def test_four_window_lengths(self):
        for days in (7, 14, 30, 90):
            with self.subTest(days=days):
                n = np.full((1, 1, 2), days * 4)
                minimum = (180-days) * 2
                earlier = np.array([[[minimum, minimum-1]]])
                b = np.ones_like(n, dtype=float)
                for result in prior_scores(b, b, b, n, n+earlier, n > 0, days):
                    np.testing.assert_array_equal(np.isfinite(result), [[[True, False]]])

    def test_recent_nesting_and_floor(self):
        days = [7, 14, 30, 90, 180]
        shape = (1, 1, len(VM)*5)
        v, n, flags = np.full(shape, np.nan), np.full(shape, -1), np.zeros(shape, np.uint8)
        def cells(metric):
            i = VM.index(('temperature_2m', metric))*5
            return slice(i, i+5)
        # Day 1 is the newest observation. Recompute each shifted RMSE directly.
        errors = np.arange(1, 181, dtype=float)
        records = []
        for metric in ('RMSE', 'Bias'):
            sl = cells(metric)
            n[0,0,sl] = days
            v[0,0,sl] = [np.sqrt(np.mean(errors[:w]**2)) if metric=='RMSE'
                         else np.mean(errors[:w]) for w in days]
            records.extend(dict(variable='temperature_2m', metric=metric, cell=i,
                                sid=0, mid=0, max_valid=180) for i in range(sl.start, sl.stop))
        add_prior_scores(pl.DataFrame(records), v, n, flags, days, [0])
        recent = v[0,0,cells('RMSE_recent')]
        for j, (w, outer) in enumerate([(7,30), (14,90), (30,90), (90,180)]):
            expected = np.sqrt(np.mean((errors[:w]-np.mean(errors[w:outer]))**2))
            self.assertEqual(round(recent[j]*1000), round(expected*1000))
            earlier = np.array([[[outer-w-1, outer-w]]])
            counts = np.full_like(earlier, 2*w)
            b = np.ones_like(counts, dtype=float)
            score, _ = prior_scores(b, b, b, counts, counts+earlier, counts>0, w, outer)
            np.testing.assert_array_equal(np.isfinite(score), [[[False, True]]])
        self.assertTrue(np.isnan(recent[-1]))

    def test_prior_floor_and_missing_counts(self):
        # 30 days of 10 samples/day leave 150 days, at least 750 earlier samples.
        n = np.full((1, 1, 5), 300)
        prior = np.array([[[749, 750, 0, -1, 1500]]])
        b = np.ones_like(n, dtype=float)
        earlier = b.copy()
        earlier[0, 0, -1] = np.nan
        for score in prior_scores(b, b, earlier, n, n+prior, n > 0, 30):
            np.testing.assert_array_equal(np.isfinite(score), [[[False, True, False, False, False]]])
            self.assertEqual(round(score[0, 0, 1]*1000), 0)

    def test_unmatched_windows_and_counts(self):
        shape = (1, 1, len(VM)*2)
        v, n, flags = np.ones(shape), np.full(shape, 10), np.zeros(shape, np.uint8)
        r, b, out = [VM.index(('temperature_2m', m))*2 for m in ('RMSE','Bias','RMSE_prior')]
        n[0,0,b+1] = 20
        for ends, count in [([7, 7, 8], 10), ([8, 8, 8], 11)]:
            n[0,0,r] = count
            df = pl.DataFrame(dict(variable=['temperature_2m']*3, metric=['RMSE','Bias','Bias'],
                                   cell=[r,b,b+1], sid=[0]*3, mid=[0]*3, max_valid=ends))
            add_prior_scores(df, v, n, flags, [90,180], [0])
            self.assertTrue(np.isnan(v[0,0,out]))
            self.assertEqual(flags[0,0,out], NO_PRIOR)

    def test_root_of_mean_station_mse(self):
        q = np.array([[[3000]], [[4000]]])
        scores, stats = summarize(q, np.array([[[10]], [[15]]]), q > 0, ['x'],
                                  np.array([True]), np.array([2]), np.array([1000]))
        self.assertEqual(round(scores['x'][0]*1000), 3536)
        self.assertEqual(stats['n'], [[2]])


DATA = ROOT/'.cache/offset/data'
SOURCE = ROOT/'.cache/inputs/statistics.parquet'


@unittest.skipUnless(SOURCE.exists() and (DATA/'states.json').exists(), 'requires pinned offline build')
class OffsetReplay(unittest.TestCase):
    def test_nc_day_one(self):
        meta = read(DATA/'meta.json')
        with SOURCE.open('rb') as f:
            self.assertEqual(hashlib.file_digest(f, 'sha256').hexdigest(), read(FIXTURE)['statistics_sha256'])
        self.assertEqual(meta['schema'], 5)
        expected = {'NOAA GFS': (2419885, 2294605), 'ECMWF AIFS Single': (1824055, 1650884),
                    'NOAA HRRR': (2120525, 2206336)}
        ids = [s['id'] for s in meta['stations'] if s['state']=='NC']
        source = pl.scan_parquet(SOURCE).filter(
            pl.col('station_id').is_in(ids), pl.col('model').is_in(list(expected)),
            pl.col('variable')=='temperature_2m', pl.col('metric').is_in(['RMSE','Bias']),
            pl.col('lead_time')==dt.timedelta(days=1), pl.col('window').dt.total_days()>=90
        ).collect()
        rows = {(r['model'],r['station_id'],r['metric'],r['window'].days): r for r in source.to_dicts()}
        station = read(DATA/'st/NC.json')['s']
        index = meta['vm'].index(['temperature_2m','RMSE_prior'])*50
        for model, check in expected.items():
            raw, after = [], []
            for sid in ids:
                r, w, long = [rows[model,sid,m,d] for m,d in [('RMSE',90),('Bias',90),('Bias',180)]]
                self.assertEqual(w['max_valid'], long['max_valid'])
                self.assertEqual(w['count'], r['count'])
                c = (long['value']*long['count']-w['value']*w['count'])/(long['count']-w['count'])
                raw.append(r['value']**2)
                after.append(raw[-1] + c*(c-2*w['value']))
                cells = station[sid][model].split(',')
                self.assertEqual(int(cells[index+31]), round(np.sqrt(after[-1])*1000))
                self.assertEqual(cells[index+41], '')
            self.assertEqual(len(raw), 77)
            self.assertEqual(tuple(round(np.sqrt(np.mean(x))*1_000_000) for x in (raw,after)), check)
