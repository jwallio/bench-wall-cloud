"""Check the class-specific build against the frozen Phase 1 station data."""
import unittest

from scripts.compare_before_after import FIXTURE, ROOT, read

BUILD = ROOT / '.cache/phase2'
PRIOR = ROOT / '.cache/verified'


@unittest.skipUnless(all((p / 'states.json').exists() for p in (BUILD, PRIOR)),
                     'requires both pinned builds')
class ClassSnapshotTests(unittest.TestCase):
    def test_ranked_support_and_preserved_skill(self):
        meta = read(BUILD / 'meta.json')
        scores = read(BUILD / 'states.json')
        national = read(BUILD / 'support/US.bin')
        self.assertEqual(meta['statistics_sha256'], read(FIXTURE)['statistics_sha256'])
        self.assertEqual(set(scores), {'US'} | {s['state'] for s in meta['stations']})
        width = len(meta['vm']) * len(meta['windows']) * len(meta['leads'])
        for code, rows in scores.items():
            support = read(BUILD / 'support' / f'{code}.bin')
            prior = read(PRIOR / 'support' / f'{code}.bin')
            self.assertEqual(support['schema'], 3)
            self.assertEqual(support['digest'], meta['statistics_sha256'])
            self.assertEqual(support['order'], meta['order'])
            for key in ('skill', 'skill_n', 'excluded'):
                self.assertTrue(support[key] == prior[key], (code, key))
            if code != 'US':
                for key in ('n', 'samples'):
                    self.assertTrue(national['states'][code][key] == support[key], (code, key))
                path = f'st/{code}.json'
                self.assertTrue((BUILD/path).read_bytes() == (PRIOR/path).read_bytes(), code)
            for k in range(width):
                ranked = {}
                for j, name in enumerate(meta['order']):
                    tier = meta['registry'][name]['tier']
                    n = support['n'][j][k]
                    self.assertEqual(n > 0, rows[name][k] is not None, (code, k, name))
                    if support['eligible'][j][k]:
                        self.assertNotIn(tier, ('reference', 'unknown'))
                        self.assertEqual(ranked.setdefault(tier, n), n, (code, k, name))
                    else:
                        self.assertEqual(n, support['available'][j][k], (code, k, name))
