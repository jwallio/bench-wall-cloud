import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import numpy as np

from pipeline.bench import crps_sample, covered, event_scores, fit_offset, update_obs, window_indices
from pipeline.matching import matched_sets, minimum_counts, pairs, registry, skills


class VerificationTests(unittest.TestCase):
    def test_upgrade_observation_cache_and_reuse_earliest_year(self):
        with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ, BENCH_OFFLINE=''):
            root = Path(tmp)
            (root / 'meta.json').write_text(json.dumps({
                'stations': [{'id': 'RDU'}], 'period_end': '2026-12-20', 'windows': [7, 180],
            }))
            obs = root / 'obs'
            obs.mkdir()
            # Simulate the restored cache from before prior-window training.
            for year in range(2016, 2027):
                (obs / f'{year}.npz').touch()

            def fetch(year, ids, cache):
                (cache / 'obs' / f'{year}.npz').touch()

            with patch('pipeline.bench.obs_year', side_effect=fetch) as fetch_year:
                update_obs(root, root)
                self.assertEqual([c.args[0] for c in fetch_year.call_args_list], [2015, 2026])
                fetch_year.reset_mock()
                update_obs(root, root)
                fetch_year.assert_called_once_with(2026, ['RDU'], root)
                self.assertTrue((obs / '2015.npz').exists())

    def test_point_distribution_crps_is_absolute_error(self):
        x = np.array([[-6.25], [10.5], [0], [np.nan]])
        y = np.array([-1., 10.5, 4., 5.])
        self.assertTrue(np.isnan(crps_sample(x, y)).all())  # climatology still requires 10
        scores = crps_sample(x, y, min_members=1)
        self.assertTrue(np.isnan(scores[-1]))
        np.testing.assert_array_equal(np.rint(scores[:3]*100), np.abs(x[:3, 0]-y[:3])*100)

    def test_valid_window_is_lead_independent(self):
        end = 10000
        for w in (7, 14, 30, 90, 180):
            hours = window_indices(end, w)
            bins = window_indices(end, w, 6)
            self.assertEqual((hours[0], hours[-1], len(hours)), (end-w*24+1, end, w*24))
            self.assertEqual((bins[0], bins[-1], len(bins)), (end-w*24, end-6, w*4))
            for d in (0, 1, 5, 6, 9):
                lagged = hours - 24*(d+1)
                self.assertEqual(len(lagged), w*24)
                self.assertLess(lagged[-1], end-d*24)

    def test_coverage_threshold(self):
        for expected in (168, 28):
            boundary = 3*expected//4
            self.assertTrue(covered(boundary, expected))
            self.assertFalse(covered(boundary-1, expected))

    def test_matched_ranks_and_partial(self):
        finite = np.ones((10, 4, 1), bool)
        finite[0, 0] = finite[1, 1] = False
        finite[2:4, 2] = False
        finite[4, 3] = False
        _, valid, eligible, chosen = matched_sets(finite, np.full(finite.shape, 10),
                                                   np.array([True, True, True, False]))
        self.assertEqual(eligible.ravel().tolist(), [True, True, False, False])
        self.assertEqual(chosen.sum(0).ravel().tolist(), [8, 8, 8, 9])
        np.testing.assert_array_equal(chosen[:, 0], chosen[:, 1])
        np.testing.assert_array_equal(chosen[:, 2], finite[:, 2])
        self.assertEqual((valid[:, 0] & valid[:, 2]).sum(), 7)
        self.assertFalse(registry(['Google WeatherNext 3, 15 day'])['Google WeatherNext 3, 15 day']['enabled'])

    def test_forecast_classes_have_independent_intersections(self):
        names = ['NOAA GFS', 'ECMWF AIFS Single',
                 'Google WeatherNext 3, 15 day, 0.1 degree, virtual',
                 'Google WeatherNext 3, 48 hour, 0.05 degree, station-trained, virtual',
                 'Climatology']
        catalog = registry(names)
        tiers = [catalog[m]['tier'] for m in names]
        self.assertEqual(tiers, ['raw', 'raw', 'ensemble', 'station', 'reference'])
        finite = np.ones((10, len(names), 1), bool)
        for i in range(len(names)):
            finite[i, i] = False
        enabled = np.array([catalog[m]['enabled'] for m in names])
        _, valid, eligible, chosen = matched_sets(finite, np.full(finite.shape, 15), enabled, tiers)
        self.assertEqual(eligible.ravel().tolist(), [True, True, True, True, False])
        self.assertEqual(chosen.sum(0).ravel().tolist(), [8, 8, 9, 9, 9])
        np.testing.assert_array_equal(chosen[:, 0], chosen[:, 1])
        np.testing.assert_array_equal(chosen[:, 2:], valid[:, 2:])

    def test_count_threshold_preserves_equality_and_odd_median(self):
        counts = np.array([4, 5, 10, 10, 11, 12, -1])[:, None, None]
        floor, valid, _, _ = matched_sets(counts >= 0, counts, np.array([True]))
        self.assertEqual(floor.item(), 5)
        self.assertEqual(valid.ravel().tolist(), [False, True, True, True, True, True, False])
        self.assertEqual(minimum_counts(np.array([10, 11])).item(), 6)
        self.assertEqual(minimum_counts(np.array([-1, -1])).item(), 1)

    def test_skill_squares_before_averaging_and_matches(self):
        q = np.array([[[1, 1, 1], [2, 2, 0]], [[3, 3, 3], [2, 2, 0]],
                      [[90, 90, 90], [0, 0, 0]]])
        valid = np.ones_like(q, bool)
        valid[2, 1] = False
        s, n = skills(q, valid, 1, np.array([2, 1, 1]))
        self.assertAlmostEqual(s[0, 0], 1-10/8)
        self.assertAlmostEqual(s[0, 1], 0)
        self.assertTrue(np.isnan(s[0, 2]))
        self.assertEqual(n[0].tolist(), [2, 2, 2])

    def test_paired_totals_and_integer_ties(self):
        q = np.array([[i, i+1] for i in range(8)])[:, :, None]
        valid = np.ones_like(q, bool)
        valid[0, 0] = valid[1, 1] = False
        _, rows = next(pairs(q, valid, np.ones_like(q), np.array([-1]), np.array([False]), [[i] for i in range(8)]))
        self.assertEqual([int(a[0]) for a in rows], [6, 27, 33, 6, 0, -1, 6, 6])
        q[:, 1] = q[:, 0]
        _, rows = next(pairs(q, valid, np.ones_like(q), np.array([-1]), np.array([False]), [[i] for i in range(8)]))
        self.assertEqual([int(a[0]) for a in rows[3:6]], [0, 0, 0])

    def test_offset_cutoff_and_pooling(self):
        raw = np.arange(128, dtype=float)[None, :]
        clim = raw[:, 48:]+3
        before = fit_offset(raw, clim, [0, 1], 48, True, 48)
        self.assertAlmostEqual(before.item(), -36)
        raw[:, 96:] = 9000
        clim[:, 48:] = 8000
        self.assertAlmostEqual(fit_offset(raw, clim, [0, 1], 48, True, 48).item(), -36)
        self.assertAlmostEqual(fit_offset(raw, clim, [0, 1], 48, False, 48).item(), 3)
        raw[:, 48:96] = np.nan
        self.assertTrue(np.isnan(fit_offset(raw, clim, [0, 1], 48, False, 48)).all())

    def test_no_events_distinct_from_missing_perfect_and_all_wet(self):
        obs = np.array([[0, 0], [0, 0], [0, .1], [.2, .2], [0, 0]])
        fc = obs.copy()
        fc[-1, -1] = .1
        valid = np.ones_like(obs, bool)
        valid[1] = False
        scores, dry = event_scores(fc, obs, valid)
        self.assertEqual(dry.tolist(), [True, False, False, False, False])
        for metric in ('ETS', 'HSS'):
            self.assertTrue(np.isnan(scores[metric][[0, 1, 3]]).all())
            self.assertAlmostEqual(scores[metric][2], 1)
            self.assertAlmostEqual(scores[metric][4], 0)
